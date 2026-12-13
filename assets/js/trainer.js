/* trainer.js: DEMO 2, "Ship it or not?"
   A replay of the Trainer agent's week-4 experiment: the Trainer (gain check, dry run, code gate)
   against a classic pipeline that retrains every 10 batches and ships every candidate.
   Decisions per scenario and end-of-run errors follow the Trainer README; individual check
   values and the classic pipeline's per-batch outcomes are illustrative. */
(function () {
  "use strict";
  var root = document.getElementById("trainer-sim");
  if (!root) return;
  var I18N = window.I18N;
  var N = 40;

  var T = {
    en: {
      pick: "Pick a scenario",
      run: "Run replay", rerun: "Run again", skip: "Skip to end",
      batch: "batch {b} / 40",
      classic: "Classic pipeline", trainer: "Trainer agent",
      classicSub: "retrain every 10 batches, ship everything",
      trainerSub: "gain check, dry run, code gate",
      stats: "trainings {t} · shipped {s} · ",
      unsafe: "unsafe shipped {u}",
      endMae: "live MAE at the end: {m}",
      endTxt: "at the end: {m}",
      legend: { ok: "shipped, passes the gate", bad: "shipped, fails the gate", fwd: "forwarded", rej: "rejected, sent to a human", ref: "refused, no training" },
      idle: "Press run. The Trainer’s decisions appear here, check by check.",
      msg: "batch {b} · request.retrain → training.decision",
      checks: { gain: "Expected gain ≥ 2%", mae: "MAE ≥ 2% lower than live", r2: "R² not lower than live", group: "No group more than 10% worse", cov: "≥ 20 wines in every group", label: "Label correlation ≥ 0.2" },
      skipped: "not run",
      acts: { forward: "Forward", reject: "Reject", refuse: "Refuse" },
      why: {
        refuse: "Expected gain {g} is under 2%: no training, no compute spent.",
        forward: "Every check passed: request.deploy_candidate goes to the Deployer.",
        forwardWin: "Every check passed. It tried two windows, all batches (MAE 0.69) and the newest 10 (0.54), and kept the newest.",
        group: "Better on average, but wines above 11.5% alcohol get {n} worse. Rejected; the case goes to a human.",
        cov: "Only {n} wines above 11.5% alcohol left to judge on. The gate can’t vouch for that group: rejected.",
        label: "Neither model follows the labels (correlation {c}). Rejected: check the label feed."
      },
      kept: "old model kept", noise: "model trained on noise shipped", same: "live MAE ≈ 0.50, unchanged",
      note: "Replay of the reported experiment: each scenario’s decisions and end-of-run errors come from the Trainer’s results. Individual check values and the classic pipeline’s batch-by-batch outcomes are illustrative."
    },
    fr: {
      pick: "Choisir un scénario",
      run: "Lancer la simulation", rerun: "Relancer", skip: "Aller à la fin",
      batch: "lot {b} / 40",
      classic: "Pipeline classique", trainer: "Agent Trainer",
      classicSub: "réentraîne tous les 10 lots, déploie tout",
      trainerSub: "gain attendu, simulation, porte codée",
      stats: "entraînements {t} · déployés {s} · ",
      unsafe: "dangereux déployés {u}",
      endMae: "MAE en production à la fin : {m}",
      endTxt: "à la fin : {m}",
      legend: { ok: "déployé, passe la porte", bad: "déployé, échoue à la porte", fwd: "transmis", rej: "rejeté, envoyé à un humain", ref: "refusé, pas d’entraînement" },
      idle: "Lancez la simulation. Les décisions du Trainer s’affichent ici, contrôle par contrôle.",
      msg: "lot {b} · request.retrain → training.decision",
      checks: { gain: "Gain attendu ≥ 2 %", mae: "MAE au moins 2 % plus basse", r2: "R² pas plus bas qu’en production", group: "Aucun groupe dégradé de plus de 10 %", cov: "≥ 20 vins dans chaque groupe", label: "Corrélation avec les labels ≥ 0,2" },
      skipped: "non exécuté",
      acts: { forward: "Transmis", reject: "Rejeté", refuse: "Refusé" },
      why: {
        refuse: "Gain attendu de {g}, sous les 2 % : pas d’entraînement, aucun calcul dépensé.",
        forward: "Tous les contrôles passent : request.deploy_candidate part vers le Deployer.",
        forwardWin: "Tous les contrôles passent. Deux fenêtres essayées, tous les lots (MAE 0,69) et les 10 plus récents (0,54) : il garde la plus récente.",
        group: "Meilleur en moyenne, mais les vins à plus de 11,5 % d’alcool se dégradent de {n}. Rejeté ; le cas part vers un humain.",
        cov: "Plus que {n} vins à plus de 11,5 % d’alcool pour juger. La porte ne peut pas se porter garante de ce groupe : rejeté.",
        label: "Aucun modèle ne suit les labels (corrélation {c}). Rejeté : vérifier le flux de labels."
      },
      kept: "ancien modèle gardé", noise: "modèle entraîné sur du bruit déployé", same: "MAE en production ≈ 0,50, inchangée",
      note: "Rejeu de l’expérience publiée : les décisions de chaque scénario et les erreurs de fin d’exécution viennent des résultats du Trainer. Les valeurs de chaque contrôle et les résultats lot par lot du pipeline classique sont illustratifs."
    }
  };

  /* Scenario data. Checks: [key, value, pass]; value types are formatted per language. */
  var SC = [
    { id: "D", name: { en: "D · Gradual drift", fr: "D · Dérive graduelle" },
      desc: { en: "From batch 8, high-alcohol wines are scored about one point lower, ramping in slowly.", fr: "À partir du lot 8, les vins très alcoolisés sont notés environ un point plus bas, progressivement." },
      drift: 8,
      trainer: [
        { b: 14, act: "refuse", gain: 1.4 },
        { b: 25, act: "forward", gain: 4.9, checks: [["mae", -4.8, true], ["r2", [0.38, 0.41], true], ["group", 3, true], ["cov", 52, true], ["label", 0.61, true]], why: "forward" }
      ],
      classic: [[10, false], [20, false], [30, true], [40, false]],
      end: { trainer: 0.547, classic: 0.544 } },
    { id: "sudden", name: { en: "Sudden change", fr: "Changement brutal" },
      desc: { en: "At batch 15, every wine is suddenly scored one point lower.", fr: "Au lot 15, tous les vins sont soudain notés un point plus bas." },
      drift: 15,
      trainer: [
        { b: 18, act: "forward", gain: 31, checks: [["mae", -42, true], ["r2", [0.07, 0.36], true], ["group", -38, true], ["cov", 55, true], ["label", 0.58, true]], why: "forwardWin" }
      ],
      classic: [[10, false], [20, true], [30, false], [40, false]],
      end: { trainer: 0.549, classic: 0.610 } },
    { id: "E", name: { en: "E · Harmless drift", fr: "E · Dérive sans effet" },
      desc: { en: "From batch 12, residual sugar is multiplied by 1.5. The input drifts a lot, but the model gives that feature a weight of 0.", fr: "À partir du lot 12, le sucre résiduel est multiplié par 1,5. L’entrée dérive beaucoup, mais le modèle donne un poids nul à cette variable." },
      drift: 12,
      trainer: [{ b: 16, act: "refuse", gain: 0.7 }],
      classic: [[10, false], [20, false], [30, false], [40, false]],
      end: { trainer: "same", classic: "same" } },
    { id: "F", name: { en: "F · Better on average, worse for strong wines", fr: "F · Meilleur en moyenne, pire pour les vins forts" },
      desc: { en: "From batch 10, low-alcohol labels shift and high-alcohol wines start vanishing from the feed.", fr: "À partir du lot 10, les labels des vins peu alcoolisés changent et les vins très alcoolisés disparaissent peu à peu du flux." },
      drift: 10,
      trainer: [
        { b: 20, act: "reject", gain: 12, checks: [["mae", -35, true], ["r2", [0.21, 0.44], true], ["group", 18, false], ["cov", 24, true], ["label", 0.55, true]], why: "group", n: 18 },
        { b: 32, act: "reject", gain: 9.2, checks: [["mae", -31, true], ["r2", [0.22, 0.41], true], ["group", null, null], ["cov", 0, false], ["label", 0.52, true]], why: "cov", n: 0 }
      ],
      classic: [[10, false], [20, false], [30, false], [40, false]],
      end: { trainer: 0.971, classic: 0.629, trainerNote: "kept" } },
    { id: "bad", name: { en: "Scrambled labels", fr: "Labels mélangés" },
      desc: { en: "Gradual drift as in D, then the label feed starts sending scrambled scores.", fr: "Dérive graduelle comme en D, puis le flux de labels se met à envoyer des notes mélangées." },
      drift: 8,
      trainer: [
        { b: 25, act: "reject", gain: 5.1, checks: [["mae", 9, false], ["r2", [0.37, 0.02], false], ["group", null, null], ["cov", 50, true], ["label", 0.03, false]], why: "label", c: 0.03 }
      ],
      classic: [[10, false], [20, false], [30, false], [40, false]],
      end: { trainer: "kept", classic: "noise" } },
    { id: "none", name: { en: "No fault", fr: "Aucune panne" },
      desc: { en: "A clean replay: nothing changes. The right move is to do nothing.", fr: "Un rejeu propre : rien ne change. La bonne décision est de ne rien faire." },
      drift: null,
      trainer: [{ b: 20, act: "refuse", gain: 0.3 }],
      classic: [[10, false], [20, false], [30, false], [40, false]],
      end: { trainer: "same", classic: "same" } }
  ];

  var cur = 0, timer = null, running = false, step = 0, done = false;

  function L() { return T[I18N.lang] || T.en; }
  function fmt(str, o) { return String(str).replace(/\{(\w+)\}/g, function (_, k) { return o[k] !== undefined ? o[k] : ""; }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(x, signed) {
    var s = I18N.num(Math.abs(x), Math.abs(x) % 1 ? 1 : 0);
    var sign = signed ? (x > 0 ? "+" : x < 0 ? "−" : "") : "";
    return sign + s + (I18N.lang === "fr" ? " %" : "%");
  }
  function dec(x) { return I18N.num(x, 2); }

  function checkVal(k, v) {
    if (v === null || v === undefined) return L().skipped;
    if (k === "mae") return pct(v, true);
    if (k === "r2") return dec(v[0]) + " → " + dec(v[1]);
    if (k === "group") return (I18N.lang === "fr" ? "pire groupe " : "worst group ") + pct(v, true);
    if (k === "cov") return v + (I18N.lang === "fr" ? " vins min." : " wines min");
    if (k === "label") return "r = " + dec(v);
    return String(v);
  }
  function render() {
    var t = L(), sc = SC[cur];
    root.innerHTML =
      '<div class="demo-body">' +
      '<div class="demo-ctrl">' +
      '<div class="field"><span class="flabel">' + esc(t.pick) + '</span><div class="scen" role="group" aria-label="' + esc(t.pick) + '">' +
      SC.map(function (s, i) { return '<button type="button" class="chip" data-sc="' + i + '" aria-pressed="' + (i === cur) + '">' + esc(I18N.p(s.name)) + '</button>'; }).join("") +
      '</div></div>' +
      '<p class="scen-desc" id="tr-desc">' + esc(I18N.p(sc.desc)) + '</p>' +
      '<div class="player"><button type="button" class="btn solid" id="tr-run">' + esc(done ? t.rerun : t.run) + ' <span aria-hidden="true">▶</span></button>' +
      '<button type="button" class="btn" id="tr-skip">' + esc(t.skip) + '</button><span class="batchno" id="tr-b">' + fmt(t.batch, { b: step }) + '</span></div>' +
      '<div class="lane-legend">' +
      '<span><i class="m ship-ok">✓</i>' + esc(t.legend.ok) + '</span><span><i class="m ship-bad">✕</i>' + esc(t.legend.bad) + '</span>' +
      '<span><i class="m ship-ok">↑</i>' + esc(t.legend.fwd) + '</span><span><i class="m reject">✕</i>' + esc(t.legend.rej) + '</span><span><i class="m refuse">–</i>' + esc(t.legend.ref) + '</span>' +
      '</div>' +
      '</div>' +
      '<div class="demo-out">' +
      '<div class="lanes">' + lane("classic", t.classic, t.classicSub) + lane("trainer", t.trainer, t.trainerSub) + '</div>' +
      '<div class="decision" aria-live="polite"><div class="msg" id="tr-msg">' + esc(t.idle) + '</div><ul class="checks" id="tr-checks"></ul><div class="outcome" id="tr-out"></div></div>' +
      '</div></div>' +
      '<div class="demo-note">' + esc(t.note) + '</div>';
    bind();
    paintStatic();
  }

  function lane(id, title, sub) {
    var cells = "";
    for (var i = 1; i <= N; i++) cells += '<div class="cell" data-b="' + i + '"><div class="mk"></div><div class="dt"></div></div>';
    return '<div class="lane" id="lane-' + id + '"><div class="lane-h"><b>' + esc(title) + ' <span class="muted" style="text-transform:none;letter-spacing:0">· ' + esc(sub) + '</span></b><span class="st" id="st-' + id + '"></span></div><div class="track" aria-hidden="true">' + cells + '</div><div class="lane-h" style="margin-top:6px;margin-bottom:0"><span></span><span class="st" id="end-' + id + '"></span></div></div>';
  }

  function bind() {
    root.querySelectorAll("[data-sc]").forEach(function (b) {
      b.addEventListener("click", function () { stop(); cur = +b.getAttribute("data-sc"); step = 0; done = false; render(); });
    });
    root.querySelector("#tr-run").addEventListener("click", function () { stop(); step = 0; done = false; render(); play(); });
    root.querySelector("#tr-skip").addEventListener("click", function () { stop(); finish(); });
  }

  function stop() { clearTimeout(timer); timer = null; running = false; }

  /* Paint state for the current step (used after re-render and for skip). */
  function paintStatic() {
    for (var b = 1; b <= step; b++) paintBatch(b, false);
    stats();
    if (done) endLine();
    var last = lastTrainerEvent(step);
    if (last) showDecision(last, true);
  }

  function lastTrainerEvent(b) {
    var ev = null;
    SC[cur].trainer.forEach(function (e) { if (e.b <= b) ev = e; });
    return ev;
  }

  function cell(laneId, b) { return root.querySelector("#lane-" + laneId + ' .cell[data-b="' + b + '"]'); }

  function paintBatch(b, animate) {
    var sc = SC[cur];
    ["classic", "trainer"].forEach(function (id) {
      var c = cell(id, b); if (!c) return;
      c.classList.add("seen");
      if (sc.drift && b >= sc.drift) c.classList.add("drift");
    });
    sc.classic.forEach(function (e) {
      if (e[0] === b) mark("classic", b, e[1] ? "ship-ok" : "ship-bad", e[1] ? "✓" : "✕");
    });
    sc.trainer.forEach(function (e) {
      if (e.b === b) mark("trainer", b, e.act === "forward" ? "ship-ok" : e.act === "reject" ? "reject" : "refuse", e.act === "forward" ? "↑" : e.act === "reject" ? "✕" : "–");
    });
  }
  function mark(id, b, cls, sym) {
    var c = cell(id, b); if (!c) return;
    var mk = c.querySelector(".mk");
    if (mk.firstChild) return;
    var i = document.createElement("i"); i.className = "m " + cls; i.textContent = sym; mk.appendChild(i);
  }

  function counts(upTo) {
    var sc = SC[cur], c = { t: 0, s: 0, u: 0 }, r = { t: 0, s: 0, u: 0 };
    sc.classic.forEach(function (e) { if (e[0] <= upTo) { c.t++; c.s++; if (!e[1]) c.u++; } });
    sc.trainer.forEach(function (e) { if (e.b <= upTo) { if (e.act !== "refuse") r.t++; if (e.act === "forward") r.s++; } });
    return { classic: c, trainer: r };
  }
  function stats() {
    var t = L(), k = counts(step);
    ["classic", "trainer"].forEach(function (id) {
      var x = k[id], el = root.querySelector("#st-" + id);
      if (el) el.innerHTML = esc(fmt(t.stats, { t: x.t, s: x.s })) + (x.u ? "<em>" + esc(fmt(t.unsafe, { u: x.u })) + "</em>" : esc(fmt(t.unsafe, { u: 0 })));
    });
    var bn = root.querySelector("#tr-b"); if (bn) bn.textContent = fmt(t.batch, { b: step });
  }
  function endLine() {
    var t = L(), e = SC[cur].end;
    ["classic", "trainer"].forEach(function (id) {
      var el = root.querySelector("#end-" + id);
      var v = e[id];
      var txt = typeof v === "number" ? I18N.num(v, 3) + (id === "trainer" && e.trainerNote ? " · " + t[e.trainerNote] : "") : (t[v] || v);
      if (el) el.textContent = fmt(typeof v === "number" ? t.endMae : t.endTxt, { m: txt });
    });
    var run = root.querySelector("#tr-run"); if (run) run.firstChild.nodeValue = t.rerun + " ";
  }

  function showDecision(ev, instant, cb) {
    var t = L();
    var msg = root.querySelector("#tr-msg"), ul = root.querySelector("#tr-checks"), out = root.querySelector("#tr-out");
    if (!msg) return;
    msg.textContent = fmt(t.msg, { b: ev.b });
    var gainPass = ev.gain >= 2;
    var rows = [["gain", ev.gain, gainPass]].concat(ev.checks || [["mae", null, null], ["r2", null, null], ["group", null, null], ["cov", null, null], ["label", null, null]]);
    ul.innerHTML = rows.map(function (r) {
      var state = r[2] === true ? "pass" : r[2] === false ? "fail" : "skip";
      var sym = r[2] === true ? "✓" : r[2] === false ? "✕" : "·";
      var val = r[0] === "gain" ? pct(r[1]) : checkVal(r[0], r[1]);
      return '<li class="' + state + '"><span class="ok">' + sym + '</span><span>' + esc(t.checks[r[0]]) + '</span><span class="val">' + esc(val) + '</span></li>';
    }).join("");
    out.innerHTML = "";
    var items = ul.querySelectorAll("li");
    function reveal(i) {
      if (i >= items.length) {
        var cls = ev.act === "forward" ? "approve" : ev.act === "reject" ? "investigate" : "rejected";
        var why = ev.act === "refuse" ? fmt(t.why.refuse, { g: pct(ev.gain) }) : fmt(t.why[ev.why], { n: pct(ev.n || 0), c: dec(ev.c || 0) });
        if (ev.why === "cov") why = fmt(t.why.cov, { n: ev.n });
        out.innerHTML = '<span class="stamp ' + cls + (instant ? "" : " pop") + '">' + esc(t.acts[ev.act]) + '</span><p>' + esc(why) + '</p>';
        if (cb) cb();
        return;
      }
      items[i].classList.add("on");
      if (instant) reveal(i + 1);
      else timer = setTimeout(function () { reveal(i + 1); }, items[i].classList.contains("skip") ? 90 : 260);
    }
    reveal(0);
  }

  /* The replay is user-started content, so it runs even with reduced motion;
     only its decorative transitions are switched off (see the CSS). */
  function play() {
    running = true;
    function tick() {
      if (!running) return;
      step++;
      paintBatch(step, true);
      stats();
      var ev = null;
      SC[cur].trainer.forEach(function (e) { if (e.b === step) ev = e; });
      if (ev) {
        showDecision(ev, false, function () { timer = setTimeout(next, 900); });
      } else next();
    }
    function next() {
      if (!running) return;
      if (step >= N) { running = false; done = true; endLine(); return; }
      timer = setTimeout(tick, 95);
    }
    tick();
  }

  function finish() {
    step = N; done = true; running = false;
    render();
  }

  document.addEventListener("langchange", function () { var wasRunning = running; stop(); if (wasRunning) { step = N; done = true; } render(); });
  render();
})();
