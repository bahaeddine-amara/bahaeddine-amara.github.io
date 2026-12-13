/* ledger.js: the filterable failure ledger. Every entry comes from a project report or README. */
(function () {
  "use strict";
  var root = document.getElementById("ledger-root");
  if (!root) return;
  var I18N = window.I18N;

  var PROJ = { cs: "ClaimShield AI", vg: "Vigil · Trainer", fx: "FX-AlphaLab", pq: "PromptIQ" };
  var KIND = {
    llm: { en: "Models", fr: "Modèles" },
    data: { en: "Data", fr: "Données" },
    eval: { en: "Evaluation", fr: "Évaluation" },
    eng: { en: "Engineering", fr: "Ingénierie" }
  };
  var U = {
    en: { project: "Project", kind: "Kind", all: "All", head: ["#", "Project", "What broke", "Why", "What changed"], count: "{n} of {t} failures shown · every one changed the design", empty: "No failure matches both filters.", more: "Show all {t} failures ↓" },
    fr: { project: "Projet", kind: "Type", all: "Tous", head: ["N°", "Projet", "Ce qui a cassé", "Pourquoi", "Ce qui a changé"], count: "{n} échecs affichés sur {t} · chacun a changé la conception", empty: "Aucun échec ne correspond aux deux filtres.", more: "Afficher les {t} échecs ↓" }
  };

  function e(en, fr) { return { en: en, fr: fr }; }
  var D = [
    ["cs", "eng", e("The RAG agent stopped with “Rate limit reached”.", "L’agent RAG s’arrêtait sur « Rate limit reached »."),
      e("Groq’s free tier allows 7,000 tokens a minute.", "L’offre gratuite de Groq limite à 7 000 tokens par minute."),
      e("Cut tokens first, then moved the RAG to a local gemma2: no rate limit, no cost, better privacy.", "Réduction des tokens d’abord, puis passage du RAG sur un gemma2 local : pas de limite, pas de coût, plus de confidentialité.")],
    ["cs", "llm", e("gemma2 couldn’t run the RAG agent.", "gemma2 ne pouvait pas faire tourner l’agent RAG."),
      e("The local model has no tool calling.", "Le modèle local ne sait pas appeler d’outils."),
      e("Retrieval moved into code, before one single prompt.", "La recherche est passée dans le code, avant un prompt unique.")],
    ["cs", "llm", e("The RAG agent asked follow-up questions.", "L’agent RAG posait des questions de relance."),
      e("Its prompt allowed questions that nobody inside a pipeline can answer.", "Son prompt autorisait des questions auxquelles personne ne peut répondre dans un pipeline."),
      e("A one-shot prompt with default assumptions and forbidden phrases.", "Un prompt en une passe, avec des hypothèses par défaut et des formules interdites.")],
    ["cs", "data", e("Parts seen in photos never matched invoice lines.", "Les pièces vues sur les photos ne correspondaient jamais aux lignes de facture."),
      e("The vision prompt answered in French free text.", "Le prompt de vision répondait en français, en texte libre."),
      e("English prompt, 29 shared part codes, and invoice lines mapped to the same codes. Comparing them became a set difference.", "Prompt en anglais, 29 codes de pièces partagés, lignes de facture traduites vers ces codes. La comparaison est devenue une différence d’ensembles.")],
    ["cs", "llm", e("JSON came back wrapped in “thinking” text or markdown fences.", "Le JSON revenait enrobé de texte de « réflexion » ou de balises markdown."),
      e("Reasoning-style model output.", "Sortie d’un modèle de type raisonnement."),
      e("The parser keeps the last JSON object and clamps it; JSON mode for gemma2.", "Le parseur garde le dernier objet JSON et le borne ; mode JSON pour gemma2.")],
    ["cs", "eval", e("Chunks were four times smaller than designed.", "Les fragments étaient quatre fois plus petits que prévu."),
      e("n8n’s splitter counts characters; the design said tokens.", "Le découpeur de n8n compte des caractères ; la conception parlait de tokens."),
      e("Measured it: clause-aligned chunks put the right clause in the top 4 for 11 of 18 questions, against 6.", "Mesuré : des fragments alignés sur les clauses placent la bonne clause dans le top 4 pour 11 questions sur 18, contre 6.")],
    ["cs", "data", e("Map and weather checks were silently skipped.", "Les contrôles carte et météo étaient sautés sans bruit."),
      e("OpenStreetMap found no match for the full address.", "OpenStreetMap ne trouvait pas l’adresse complète."),
      e("Four simpler address variants, then a draggable map pin on the claim page.", "Quatre variantes d’adresse plus simples, puis un point déplaçable sur la carte de la page de déclaration.")],
    ["cs", "eng", e("The plausibility agent was reading the invoice.", "L’agent de plausibilité lisait la facture."),
      e("A wiring mistake between workflows.", "Une erreur de câblage entre workflows."),
      e("Fed only from the form: date, time, address, pin and story.", "Alimenté uniquement par le formulaire : date, heure, adresse, point sur la carte et récit.")],
    ["cs", "llm", e("The 3B model ignored the output format: 20 of 80 answers were valid JSON.", "Le modèle 3B ignorait le format de sortie : 20 réponses sur 80 en JSON valide."),
      e("A long few-shot prompt filled a small model’s context on a CPU.", "Un long prompt few-shot remplissait le contexte d’un petit modèle sur CPU."),
      e("QLoRA fine-tune: 80 of 80 valid, with a three-line prompt.", "Fine-tuning QLoRA : 80 sur 80 valides, avec un prompt de trois lignes.")],
    ["vg", "eval", e("The group rule flagged 8 of 9 healthy candidates.", "La règle des groupes signalait 8 candidats sains sur 9."),
      e("A 5% bound sat inside normal noise for a 100-wine group.", "Une borne de 5 % se trouvait dans le bruit normal d’un groupe de 100 vins."),
      e("A group fails only when it’s more than 10% worse and the lower 95% bound is above zero.", "Un groupe n’échoue que s’il est dégradé de plus de 10 % et que la borne basse à 95 % est au-dessus de zéro.")],
    ["vg", "data", e("A model trained on scrambled labels was forwarded.", "Un modèle entraîné sur des labels mélangés était transmis."),
      e("Predicting the average lowers MAE on noise.", "Prédire la moyenne fait baisser la MAE sur du bruit."),
      e("Label-correlation check: below 0.2, the candidate fails with “check the label feed”.", "Contrôle de corrélation avec les labels : sous 0,2, le candidat échoue avec « vérifier le flux de labels ».")],
    ["vg", "eval", e("Scheduled retrains shipped without seeing strong wines.", "Des réentraînements planifiés étaient livrés sans avoir vu les vins forts."),
      e("The evaluation batches had lost every high-alcohol wine.", "Les lots d’évaluation avaient perdu tous les vins très alcoolisés."),
      e("Coverage check: at least 20 wines in every group, or no verdict.", "Contrôle de couverture : au moins 20 vins par groupe, sinon pas de verdict.")],
    ["vg", "eval", e("A good candidate was vetoed by the quality band.", "Un bon candidat était bloqué par la tranche de qualité."),
      e("That band is built from the label itself, so it moves when the scoring moves.", "Cette tranche est construite à partir du label lui-même : elle bouge quand la notation bouge."),
      e("Only input groups (alcohol, acidity) can block a candidate; label groups are reported.", "Seuls les groupes d’entrée (alcool, acidité) peuvent bloquer ; les groupes de labels sont seulement rapportés.")],
    ["vg", "eval", e("A no-fault replay sometimes triggered a retrain.", "Un rejeu sans panne déclenchait parfois un réentraînement."),
      e("A point estimate of the error rise on 500 rows read +5% by chance.", "Une estimation ponctuelle de la hausse d’erreur sur 500 lignes lisait +5 % par hasard."),
      e("Use the lower 95% bound of the rise, measured on the newest 15 batches.", "Utiliser la borne basse à 95 % de la hausse, mesurée sur les 15 lots les plus récents.")],
    ["vg", "data", e("After a sudden change the new model stayed at MAE 0.69.", "Après un changement brutal, le nouveau modèle restait à une MAE de 0,69."),
      e("Training on every batch taught it half the old scoring.", "S’entraîner sur tous les lots lui apprenait à moitié l’ancienne notation."),
      e("The dry run also tries the newest 10 batches and keeps the better window: 0.54.", "La simulation essaie aussi les 10 lots les plus récents et garde la meilleure fenêtre : 0,54.")],
    ["vg", "eng", e("The MCP chat crashed on Windows.", "Le chat MCP plantait sous Windows."),
      e("The pipe between the chat and the server process broke.", "Le tube entre le chat et le processus serveur se rompait."),
      e("The chat runs the server in-process, still over real MCP, and shows a one-line error instead of a traceback.", "Le chat lance le serveur dans son propre processus, toujours en vrai MCP, et affiche une erreur d’une ligne au lieu d’une trace.")],
    ["fx", "data", e("The macro HMM failed its green-light criteria on all three currency pairs.", "Le HMM macro échouait à ses critères de validation sur les trois paires de devises."),
      e("Central-bank features barely overlapped between train and test (PSI 1.0 to 3.9), and macro data moves daily while the HMM looked for hourly regimes.", "Les indicateurs de banques centrales ne se recouvraient presque pas entre entraînement et test (PSI de 1,0 à 3,9), et les données macro bougent chaque jour alors que le HMM cherchait des régimes horaires."),
      e("Per-bank z-scores before pair differencing, then a redesign for macro cadence: HSMM with duration priors and BOCPD change points.", "Scores z par banque avant la différence entre paires, puis une refonte adaptée à la cadence macro : HSMM avec durées a priori et ruptures BOCPD.")],
    ["fx", "eng", e("The model never trained from its own gradients.", "Le modèle ne s’entraînait jamais à partir de ses propres gradients."),
      e("An EMA “restore” reloaded the same state: EMA weights overwrote the live weights every epoch.", "Une « restauration » EMA rechargeait le même état : les poids EMA écrasaient les poids réels à chaque époque."),
      e("Save the live weights before EMA evaluation and restore them after.", "Sauvegarder les poids réels avant l’évaluation EMA et les restaurer ensuite.")],
    ["pq", "llm", e("Prompt analysis took more than 5 seconds.", "L’analyse d’un prompt prenait plus de 5 secondes."),
      e("A local LLM was doing a classification job.", "Un LLM local faisait un travail de classification."),
      e("DistilBERT and XGBoost: under 100 ms. The LLM kept only the rewrite.", "DistilBERT et XGBoost : moins de 100 ms. Le LLM ne garde que la réécriture.")]
  ];

  var fp = "all", fk = "all", expanded = false, LIMIT = 8;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function render(animate) {
    var u = U[I18N.lang] || U.en;
    var shown = D.map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return (fp === "all" || x.d[0] === fp) && (fk === "all" || x.d[1] === fk); });
    var total = shown.length, clipped = !expanded && fp === "all" && fk === "all" && total > LIMIT;
    if (clipped) shown = shown.slice(0, LIMIT);
    function count(key, val) { return D.filter(function (d) { return d[key] === val; }).length; }

    var html = '<div class="filters">' +
      '<div class="grp" role="group" aria-label="' + esc(u.project) + '"><span>' + esc(u.project) + '</span>' +
      chip("p", "all", u.all, D.length, fp) +
      Object.keys(PROJ).map(function (k) { return chip("p", k, PROJ[k], count(0, k), fp); }).join("") + '</div>' +
      '<div class="grp" role="group" aria-label="' + esc(u.kind) + '"><span>' + esc(u.kind) + '</span>' +
      chip("k", "all", u.all, D.length, fk) +
      Object.keys(KIND).map(function (k) { return chip("k", k, I18N.p(KIND[k]), count(1, k), fk); }).join("") + '</div>' +
      '</div>' +
      '<p class="ledger-count" aria-live="polite">' + esc(u.count.replace("{n}", shown.length).replace("{t}", D.length)) + '</p>' +
      '<ol class="ledger"><li class="head" aria-hidden="true">' + u.head.map(function (h) { return "<span>" + esc(h) + "</span>"; }).join("") + '</li>' +
      shown.map(function (x, j) {
        var d = x.d;
        return '<li class="' + (animate ? "enter" : "") + '" style="animation-delay:' + (animate ? j * 30 : 0) + 'ms">' +
          '<span class="no">' + String(x.i + 1).padStart(2, "0") + '</span>' +
          '<span class="proj">' + esc(PROJ[d[0]]) + '<small>' + esc(I18N.p(KIND[d[1]])) + '</small></span>' +
          '<span class="fail">' + esc(I18N.p(d[2])) + '</span>' +
          '<span class="cause">' + esc(I18N.p(d[3])) + '</span>' +
          '<span class="fix">' + esc(I18N.p(d[4])) + '</span></li>';
      }).join("") + '</ol>' +
      (clipped ? '<p class="ledger-more"><button type="button" class="btn" id="ledger-more">' + esc(u.more.replace("{t}", total)) + '</button></p>' : "") +
      (shown.length ? "" : '<p class="ledger-empty">' + esc(u.empty) + '</p>');
    root.innerHTML = html;
    var more = root.querySelector("#ledger-more");
    if (more) more.addEventListener("click", function () {
      expanded = true; render(false);
      var rows = root.querySelectorAll(".ledger li:not(.head)");
      if (rows[LIMIT]) { rows[LIMIT].setAttribute("tabindex", "-1"); rows[LIMIT].focus({ preventScroll: true }); }
    });
    root.querySelectorAll("[data-f]").forEach(function (b) {
      b.addEventListener("click", function () {
        var t = b.getAttribute("data-f"), v = b.getAttribute("data-v");
        if (t === "p") fp = v; else fk = v;
        render(true);
        var again = root.querySelector('[data-f="' + t + '"][data-v="' + v + '"]');
        if (again) again.focus();
      });
    });
  }

  function chip(type, val, label, n, cur) {
    return '<button type="button" class="chip" data-f="' + type + '" data-v="' + val + '" aria-pressed="' + (cur === val) + '">' + esc(label) + ' <span class="n">' + n + '</span></button>';
  }

  document.addEventListener("langchange", function () { render(false); });
  render(false);
})();
