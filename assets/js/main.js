/* main.js: the core. Language, the chaos dial, one frame loop, scene colours,
   chapter label, cursor, intro, reveals, magnetic buttons, sources, toast, email. */
(function () {
  "use strict";
  var I18N = window.I18N;
  var doc = document.documentElement, body = document.body;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  var seed = 20262027;
  var BA = window.BA = {
    $: $, $$: $$, store: store, clamp: clamp,
    lerp: function (a, b, t) { return a + (b - a) * t; },
    rand: function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; },
    chaos: (+doc.getAttribute("data-chaos") || 0) / 100,
    vw: window.innerWidth, vh: window.innerHeight, y: window.scrollY, vel: 0, t: 0, dt: 16,
    fine: !!(window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches),
    reduced: !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches),
    mouse: { x: -9999, y: -9999, at: 0 },
    introAt: null,
    ease: {
      outCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
      inOutCubic: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
      outBack: function (t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
      outExpo: function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }
    }
  };

  doc.classList.toggle("touch", !BA.fine);

  /* ------------------------------------------------------------ one frame loop for everything */
  var frames = [];
  BA.onFrame = function (fn) { frames.push(fn); };
  var lastY = window.scrollY, lastT = 0;
  function loop() {
    /* One clock for everything: frame timestamps and performance.now() can disagree. */
    var t = performance.now(), y = window.scrollY;
    BA.dt = lastT ? Math.min(50, t - lastT) : 16; lastT = t;
    BA.vel += ((y - lastY) - BA.vel) * 0.16;
    if (Math.abs(BA.vel) < 0.02) BA.vel = 0;
    lastY = y; BA.y = y; BA.t = t;
    for (var i = 0; i < frames.length; i++) {
      try { frames[i](t, BA.dt); } catch (e) { if (window.console) console.error(e); }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ------------------------------------------------------------ layout cache */
  var layoutFns = [];
  BA.onLayout = function (fn) { layoutFns.push(fn); };
  BA.pageTop = function (el) { return el.getBoundingClientRect().top + window.scrollY; };
  /* Progress through a tall section whose child is sticky: 0 at the top, 1 when it unpins. */
  BA.pin = function (el) {
    var top = el._top, h = el._h;
    if (top === undefined) return 0;
    return clamp((BA.y - top) / Math.max(1, h - (el._ph || BA.vh)), 0, 1);
  };
  BA.cache = function (el) {
    var pc = el.querySelector(".pin, .work-pin, .off-pin");
    el._top = BA.pageTop(el); el._h = el.offsetHeight; el._ph = pc ? pc.offsetHeight : window.innerHeight;
  };
  BA.layout = function () {
    BA.vw = window.innerWidth; BA.vh = window.innerHeight;
    layoutFns.forEach(function (fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } });
  };
  var lastW = window.innerWidth;
  window.addEventListener("resize", debounce(function () {
    /* Phones fire resize when the URL bar hides; only width changes need a full relayout. */
    if (!BA.fine && window.innerWidth === lastW) { BA.vh = window.innerHeight; return; }
    lastW = window.innerWidth;
    if (!BA.fine) doc.style.setProperty("--vh", (window.innerHeight / 100) + "px");
    BA.layout();
  }, 140));
  if (window.ResizeObserver) {
    var lastH = 0;
    new ResizeObserver(debounce(function () {
      var h = document.body.scrollHeight;
      if (Math.abs(h - lastH) > 2) { lastH = h; BA.layout(); }
    }, 160)).observe(document.body);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { BA.layout(); });
  window.addEventListener("load", function () { BA.layout(); });

  /* ------------------------------------------------------------ toast */
  var toastEl = $("#toast"), toastTimer;
  function toast(msg, ms, action) {
    toastEl.innerHTML = "";
    var s = document.createElement("span"); s.textContent = msg; toastEl.appendChild(s);
    if (action) {
      var a = document.createElement("button"); a.type = "button"; a.className = "primary"; a.textContent = action.label;
      a.addEventListener("click", function () { action.fn(); toastEl.classList.remove("show"); });
      toastEl.appendChild(a);
    }
    var b = document.createElement("button"); b.type = "button"; b.textContent = I18N.t("dismiss");
    b.addEventListener("click", function () { toastEl.classList.remove("show"); });
    toastEl.appendChild(b);
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, ms || 5200);
  }
  BA.toast = toast;

  /* ------------------------------------------------------------ text helpers */
  BA.splitLetters = function (el) {
    var text = el.textContent;
    el.textContent = "";
    var out = [];
    Array.from(text).forEach(function (ch) {
      var s = document.createElement("span");
      s.className = "ch";
      s.textContent = ch === " " ? " " : ch;
      el.appendChild(s); out.push(s);
    });
    return out;
  };
  var GLYPHS = "!<>-_/[]{}=+*^?#ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  BA.scramble = function (el, text, dur) {
    dur = dur || 520;
    var start = performance.now();
    cancelAnimationFrame(el._scr);
    (function step(now) {
      var p = clamp((now - start) / dur, 0, 1), n = Math.floor(p * text.length), out = text.slice(0, n);
      for (var i = n; i < text.length; i++) out += text[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (p < 1) el._scr = requestAnimationFrame(step);
    })(start);
  };

  /* ------------------------------------------------------------ chaos dial */
  var chaosIn = $("#chaos"), chaosOut = $("#chaos-v");
  function setChaos(v, opts) {
    v = clamp(Math.round(v), 0, 100);
    BA.chaos = v / 100;
    doc.style.setProperty("--chaos", BA.chaos.toFixed(2));
    doc.setAttribute("data-chaos", v);
    chaosIn.value = v;
    chaosOut.textContent = v;
    chaosIn.setAttribute("aria-valuetext", v + " / 100");
    if (opts && opts.save) store("ba-chaos", v);
    document.dispatchEvent(new CustomEvent("chaoschange", { detail: { v: v } }));
  }
  BA.setChaos = setChaos;
  chaosIn.addEventListener("input", function () { setChaos(+chaosIn.value, { save: true }); });
  chaosIn.addEventListener("change", function () {
    var v = +chaosIn.value;
    if (v === 100) toast(I18N.t("chaos_max"), 4200);
    else if (v === 0) toast(I18N.t("chaos_zero"), 4200);
  });

  /* ------------------------------------------------------------ language */
  var enCache = new Map(), enAttr = new Map();
  var enMeta = { title: document.title, desc: ($('meta[name="description"]') || {}).content };
  function applyLang(lang, opts) {
    opts = opts || {};
    I18N.lang = lang === "fr" ? "fr" : "en";
    doc.setAttribute("lang", I18N.lang);
    $$("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      if (!enCache.has(el)) enCache.set(el, el.innerHTML);
      var html = I18N.lang === "fr" ? I18N.fr[k] : enCache.get(el);
      if (html !== undefined && el.innerHTML !== html) el.innerHTML = html;
    });
    $$("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var p = pair.split(":"), attr = p[0], key = p[1], id = attr + "|" + key;
        if (!enAttr.has(el)) enAttr.set(el, {});
        var cache = enAttr.get(el);
        if (!(id in cache)) cache[id] = el.getAttribute(attr);
        el.setAttribute(attr, I18N.lang === "fr" && I18N.fr[key] ? I18N.fr[key] : cache[id]);
      });
    });
    document.title = I18N.lang === "fr" ? I18N.fr.doc_title : enMeta.title;
    var md = $('meta[name="description"]');
    if (md) md.content = I18N.lang === "fr" ? I18N.fr.doc_desc : enMeta.desc;
    $$(".seg [data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === I18N.lang)); });
    var cv = I18N.lang === "fr" ? "cv/fr.html" : "cv/en.html";
    $("#nav-cv").setAttribute("href", cv);
    $$('[data-cv="view"]').forEach(function (a) { a.setAttribute("href", cv); });
    if (opts.save) store("ba-lang", I18N.lang);
    if (opts.url) {
      var u = new URL(location.href);
      if (I18N.lang === "fr") u.searchParams.set("lang", "fr"); else u.searchParams.delete("lang");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
    numberEvidence();
    setChap(current, true);
    assembleMail();
    document.dispatchEvent(new CustomEvent("langchange", { detail: { lang: I18N.lang } }));
  }
  $$(".seg [data-lang]").forEach(function (b) {
    b.addEventListener("click", function () { applyLang(b.getAttribute("data-lang"), { save: true, url: true }); });
  });

  /* ------------------------------------------------------------ scenes + chapter label */
  var THEME = { ink: "#1a1c20", paper: "#f1ede4", volt: "#d3df8f", red: "#d4673f", violet: "#2f3b68", gold: "#d9b25e" };
  var metaTheme = $('meta[name="theme-color"]');
  BA.setScene = function (name) {
    if (!name || body.getAttribute("data-scene") === name) return;
    body.setAttribute("data-scene", name);
    if (metaTheme) metaTheme.content = THEME[name] || THEME.ink;
  };
  var CHAPS = ["kickoff", "manifesto", "score", "work", "claimshield", "vigil", "var", "off", "scout", "kit", "contact"];
  var chapEl = $("#chap"), current = null;
  function setChap(sec, force) {
    if (!sec) return;
    var key = sec.getAttribute("data-chap"), i = CHAPS.indexOf(key);
    var label = "§" + String(Math.max(0, i)).padStart(2, "0") + " · " + I18N.t("chap." + key);
    if (force || chapEl.dataset.k !== key) { chapEl.dataset.k = key; BA.scramble(chapEl, label, 420); }
  }
  var scenes = $$(".scene");
  if ("IntersectionObserver" in window) {
    var sceneIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        current = en.target; BA.current = current;
        if (!current.hasAttribute("data-scene-js")) BA.setScene(current.getAttribute("data-scene"));
        setChap(current);
        document.dispatchEvent(new CustomEvent("scenechange", { detail: { el: current } }));
      });
    }, { rootMargin: "-50% 0px -50% 0px" });
    scenes.forEach(function (s) { sceneIO.observe(s); });
  }
  current = scenes[0]; BA.current = current;

  /* ------------------------------------------------------------ clock (Tunis) */
  var clock = $("#clock");
  function tickClock() {
    try {
      var t = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" }).format(new Date());
      clock.textContent = "TUN " + t;
    } catch (e) { clock.textContent = ""; }
  }
  tickClock(); setInterval(tickClock, 20000);

  /* ------------------------------------------------------------ cursor */
  if (BA.fine) {
    doc.classList.add("has-cursor");
    var cur = $("#cursor"), ring = $(".c-ring", cur), dot = $(".c-dot", cur), lab = $(".c-label", cur);
    var rx = -100, ry = -100;
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      BA.mouse.x = e.clientX; BA.mouse.y = e.clientY; BA.mouse.at = performance.now();
      if (!cur.classList.contains("on")) { cur.classList.add("on"); rx = e.clientX; ry = e.clientY; }
    }, { passive: true });
    doc.addEventListener("mouseleave", function () { cur.classList.remove("on"); BA.mouse.x = -9999; BA.mouse.y = -9999; });
    window.addEventListener("pointerdown", function () { cur.classList.add("down"); });
    window.addEventListener("pointerup", function () { cur.classList.remove("down"); });
    BA.onFrame(function () {
      var k = 1 - Math.pow(1 - .22, BA.dt / 16);
      rx += (BA.mouse.x - rx) * k; ry += (BA.mouse.y - ry) * k;
      dot.style.transform = "translate3d(" + BA.mouse.x + "px," + BA.mouse.y + "px,0)";
      ring.style.transform = "translate3d(" + rx + "px," + ry + "px,0)";
    });
    document.addEventListener("pointerover", function (e) {
      var t = e.target.closest && e.target.closest("a, button, input, label, select, textarea, [data-cursor], .stk, .pill");
      cur.classList.toggle("hover", !!t);
      var key = t && t.getAttribute("data-cursor");
      if (!key && t && t.classList.contains("stk")) key = "drag";
      lab.textContent = key ? I18N.t("cur." + key) : "";
      cur.classList.toggle("label", !!key);
    });
  }

  /* ------------------------------------------------------------ magnetic buttons */
  if (BA.fine) {
    $$("[data-magnetic]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect(), k = .18 + .32 * BA.chaos;
        el.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * k).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * k).toFixed(1) + "px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ------------------------------------------------------------ reveals */
  var revealEls = $$("[data-rv], .ft, .days, .versus");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); en.target.dispatchEvent(new Event("inview")); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else revealEls.forEach(function (el) { el.classList.add("in"); });
  BA.inView = function (el, fn, opts) {
    if (!("IntersectionObserver" in window)) { fn(true); return; }
    new IntersectionObserver(function (entries) { entries.forEach(function (en) { fn(en.isIntersecting, en); }); }, opts || { rootMargin: "100px 0px" }).observe(el);
  };
  /* Looping CSS animations pause off screen, so the page is not repainting things nobody sees. */
  $$(".card-art, .hero-top, .var-title, .var-check, .scroll-cue").forEach(function (el) {
    el.setAttribute("data-live", "");
    BA.inView(el, function (v) { el.classList.toggle("live", v); }, { rootMargin: "60px 0px" });
  });

  /* ------------------------------------------------------------ evidence chips */
  var pop = $("#ev-pop"), pinned = null;
  function numberEvidence() {
    var order = [];
    $$(".ev[data-src]").forEach(function (b) {
      var k = b.getAttribute("data-src"), i = order.indexOf(k);
      if (i < 0) { order.push(k); i = order.length - 1; }
      b.textContent = "[" + (i + 1) + "]";
      b.setAttribute("aria-label", I18N.t("source") + " " + (i + 1));
      b.setAttribute("aria-expanded", "false");
      b.dataset.n = i + 1;
    });
    hidePop();
  }
  function showPop(btn) {
    var k = btn.getAttribute("data-src");
    var text = I18N.p({ en: I18N.src.en[k], fr: I18N.src.fr[k] });
    if (!text) return;
    pop.innerHTML = "";
    var h = document.createElement("span"); h.className = "src-k"; h.textContent = I18N.t("source") + " [" + btn.dataset.n + "]";
    var t = document.createElement("span"); t.textContent = text;
    pop.appendChild(h); pop.appendChild(t);
    pop.classList.add("show");
    var r = btn.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    var left = clamp(r.left + r.width / 2 - pw / 2, 12, window.innerWidth - pw - 12);
    var top = r.bottom + 8;
    if (top + ph > window.innerHeight - 8) top = r.top - ph - 8;
    pop.style.left = (left + window.scrollX) + "px";
    pop.style.top = (top + window.scrollY) + "px";
    $$(".ev[aria-expanded='true']").forEach(function (o) { o.setAttribute("aria-expanded", "false"); });
    btn.setAttribute("aria-expanded", "true");
    btn.setAttribute("aria-describedby", "ev-pop");
  }
  function hidePop() {
    pop.classList.remove("show"); pinned = null;
    $$(".ev[aria-expanded='true']").forEach(function (o) { o.setAttribute("aria-expanded", "false"); o.removeAttribute("aria-describedby"); });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".ev");
    if (b) { e.preventDefault(); e.stopPropagation(); if (pinned === b) hidePop(); else { showPop(b); pinned = b; } return; }
    if (!e.target.closest || !e.target.closest("#ev-pop")) hidePop();
  });
  if (BA.fine) {
    document.addEventListener("mouseover", function (e) { var b = e.target.closest && e.target.closest(".ev"); if (b && !pinned) showPop(b); });
    document.addEventListener("mouseout", function (e) { var b = e.target.closest && e.target.closest(".ev"); if (b && !pinned) hidePop(); });
  }
  document.addEventListener("focusin", function (e) { if (e.target.classList && e.target.classList.contains("ev")) showPop(e.target); });
  document.addEventListener("focusout", function (e) { if (e.target.classList && e.target.classList.contains("ev") && !pinned) hidePop(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hidePop(); });
  window.addEventListener("resize", hidePop);
  BA.numberEvidence = numberEvidence;

  /* ------------------------------------------------------------ email: assembled, never in the HTML */
  function mailAddr(a) { return a.getAttribute("data-u") + "@" + a.getAttribute("data-d"); }
  function assembleMail() {
    $$(".js-mail").forEach(function (a) {
      a.setAttribute("href", "mailto:" + mailAddr(a));
      var s = $(".addr", a); if (s) s.textContent = mailAddr(a);
    });
  }
  var copyBtn = $("#copy-mail");
  if (copyBtn) copyBtn.addEventListener("click", function () {
    var addr = mailAddr($(".js-mail"));
    var done = function () { toast(I18N.t("copied") + " " + addr, 3200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(done, done); else done();
  });

  /* ------------------------------------------------------------ intro (count to 100, curtain) */
  function intro() {
    doc.classList.remove("loading");
    BA.introAt = performance.now();
    document.dispatchEvent(new Event("intro"));
  }
  var loader = $("#loader");
  if (doc.classList.contains("loading")) {
    var n = $("#ld-n"), w = $("#ld-w"), bar = $("#ld-bar"), t0 = performance.now(), D = 1100, finished = false;
    var words = I18N.t("ld_words");
    var tick = function (now) {
      if (finished) return;
      var p = clamp((now - t0) / D, 0, 1), e = BA.ease.inOutCubic(p);
      n.textContent = String(Math.round(e * 100)).padStart(3, "0");
      bar.style.transform = "scaleX(" + e + ")";
      w.textContent = words[Math.min(words.length - 1, Math.floor(p * words.length))];
      if (p < 1) requestAnimationFrame(tick); else finish();
    };
    var finish = function () {
      if (finished) return;
      finished = true;
      n.textContent = "100"; bar.style.transform = "scaleX(1)";
      doc.classList.add("loaded");
      try { sessionStorage.setItem("ba-loaded", "1"); } catch (e) {}
      setTimeout(intro, 380);
      setTimeout(function () { loader.remove(); doc.classList.remove("loaded"); }, 1500);
    };
    loader.addEventListener("click", finish);
    window.addEventListener("keydown", finish, { once: true });
    requestAnimationFrame(tick);
  } else {
    loader.remove();
    requestAnimationFrame(intro);
  }

  /* ------------------------------------------------------------ boot */
  var saved = store("ba-lang");
  var q = new URLSearchParams(location.search).get("lang");
  applyLang((q === "fr" || q === "en") ? q : (saved || "en"), { save: false, url: false });
  setChaos(+doc.getAttribute("data-chaos") || 0, { save: false });

  document.addEventListener("intro", function () {
    var h = new Date().getHours();
    if (store("ba-chaos") === null && BA.reduced) {
      setTimeout(function () {
        toast(I18N.t("rm_toast"), 12000, { label: I18N.t("rm_btn"), fn: function () { setChaos(60, { save: true }); } });
      }, 1600);
    } else if (h >= 23 || h < 5) {
      setTimeout(function () { toast(I18N.t("night_toast"), 6000); }, 2200);
    }
  });
})();
