/* fx.js: kinetic type, stickers, the manifesto assembly, marquees, split-flap
   scoreboard, the horizontal project track and small counters.
   Every wild value is multiplied by BA.chaos (0..1). */
(function () {
  "use strict";
  var BA = window.BA, I18N = window.I18N, $ = BA.$, $$ = BA.$$, clamp = BA.clamp;
  var hero = $("#top");

  /* ============================================================ proximity letters
     Letters near the pointer go thin and stretch; hero letters also fly in and
     scatter as you scroll away. Widths are frozen so nothing reflows. */
  var groups = [];
  function buildGroup(el) {
    var letters = BA.splitLetters(el).map(function (s, i) {
      return { s: s, i: i, w: 0, h: 0, cx: 0, cy: 0, p: 0, dx: BA.rand() - .5, dy: BA.rand(), r: BA.rand() - .5 };
    });
    var g = { el: el, letters: letters, hero: hero.contains(el), visible: true, dirty: true };
    BA.inView(el, function (v) { g.visible = v; g.dirty = true; }, { rootMargin: "120px 0px" });
    return g;
  }
  function measureGroup(g) {
    g.letters.forEach(function (L) { L.s.style.width = ""; L.s.style.fontVariationSettings = ""; L.s.style.transform = "none"; L.tr = L.wg = L.op = null; });
    g.letters.forEach(function (L) {
      var r = L.s.getBoundingClientRect();
      L.w = r.width; L.cx = r.left + r.width / 2; L.cy = r.top + r.height / 2 + window.scrollY; L.h = r.height;
    });
    g.letters.forEach(function (L) { L.s.style.width = L.w + "px"; });
    g.dirty = true;
  }
  $$("[data-prox]").forEach(function (el) { groups.push(buildGroup(el)); });
  BA.onLayout(function () { groups.forEach(measureGroup); });
  document.addEventListener("langchange", function () {
    groups.forEach(function (g, i) {
      if (!g.el.hasAttribute("data-i18n")) return;
      groups[i] = buildGroup(g.el); measureGroup(groups[i]);
    });
  });

  var heroH = 1, heroScroll = 0;
  BA.onLayout(function () { heroH = hero.offsetHeight; });

  BA.onFrame(function (t) {
    var mx = BA.mouse.x, my = BA.mouse.y + BA.y, active = BA.fine && t - BA.mouse.at < 1200;
    var R = 170 + 150 * BA.chaos, k = .3 + .7 * BA.chaos;
    var introT = BA.introAt === null ? -1 : t - BA.introAt;
    heroScroll = clamp(BA.y / (heroH * .95), 0, 1);
    groups.forEach(function (g) {
      if (!g.visible) return;
      var heroIntro = g.hero && introT < 2200;
      var moving = active || g.letters.some(function (L) { return L.p > .002; });
      if (!moving && !heroIntro && !(g.hero && heroScroll > 0) && !g.dirty) return;
      g.dirty = false;
      var scat = g.hero ? heroScroll * heroScroll * (.35 + 1.1 * BA.chaos) : 0;
      g.letters.forEach(function (L) {
        var target = 0;
        if (active) {
          var dx = mx - L.cx, dy = my - L.cy, d = Math.sqrt(dx * dx + dy * dy);
          target = clamp(1 - d / R, 0, 1);
          target = target * target * (3 - 2 * target);
        }
        L.p += (target - L.p) * .16;
        if (L.p < .002) L.p = 0;
        var wght = Math.round((900 - 680 * L.p * k) / 20) * 20;
        var sy = 1 + .38 * L.p * k;
        var tr = "", op = 1;
        if (g.hero) {
          var e = 1;
          if (introT < 0) { e = 0; }
          else { e = clamp((introT - L.i * 55 - (g.el.classList.contains("hn-2") ? 260 : 0)) / 850, 0, 1); }
          op = e > 0 ? 1 : 0;
          var ey = (1 - BA.ease.outBack(e)) * L.h * .9;
          var ex = scat * L.dx * BA.vw * 1.1, ey2 = -scat * (L.dy * .8 + .2) * BA.vh * .9, er = scat * L.r * 140;
          tr = "translate3d(" + ex.toFixed(1) + "px," + (ey + ey2).toFixed(1) + "px,0) rotate(" + (er + (1 - e) * 18 * (L.r)).toFixed(2) + "deg) ";
        }
        var trS = tr + "scaleY(" + sy.toFixed(2) + ")";
        if (trS !== L.tr) { L.tr = trS; L.s.style.transform = trS; }
        if (wght !== L.wg) { L.wg = wght; L.s.style.fontVariationSettings = '"wght" ' + wght; }
        if (g.hero && op !== L.op) { L.op = op; L.s.style.opacity = op; }
      });
    });
  });

  /* ============================================================ stickers (drag, throw, parallax) */
  var stks = $$(".stk").map(function (el, i) {
    return { el: el, i: i, depth: +el.getAttribute("data-depth") || 1, r: parseFloat(el.style.getPropertyValue("--r")) || 0,
      x: 0, y: 0, vx: 0, vy: 0, spin: 0, vs: 0, drag: null, bx: 0, by: 0, w: 0, h: 0 };
  });
  var hint = $(".drag-hint");
  function measureStickers() {
    stks.forEach(function (s) {
      s.bx = s.el.offsetLeft; s.by = s.el.offsetTop; s.w = s.el.offsetWidth; s.h = s.el.offsetHeight;
      s.r = parseFloat(getComputedStyle(s.el).getPropertyValue("--r")) || s.r;
    });
  }
  BA.onLayout(measureStickers);
  stks.forEach(function (s) {
    s.el.addEventListener("pointerdown", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") {
        s.vs += (BA.rand() > .5 ? 1 : -1) * (7 + 12 * BA.chaos); s.vy -= 3 + 5 * BA.chaos;
        return;
      }
      e.preventDefault();
      s.el.setPointerCapture(e.pointerId);
      s.drag = { px: e.clientX, py: e.clientY, x: s.x, y: s.y, lx: e.clientX, ly: e.clientY, lt: performance.now() };
      s.vx = s.vy = 0;
      s.el.classList.add("grab");
      if (hint) hint.classList.add("gone");
    });
    s.el.addEventListener("pointermove", function (e) {
      if (!s.drag) return;
      var now = performance.now(), dt = Math.max(8, now - s.drag.lt);
      s.x = s.drag.x + e.clientX - s.drag.px;
      s.y = s.drag.y + e.clientY - s.drag.py;
      s.vx = (e.clientX - s.drag.lx) / dt * 16; s.vy = (e.clientY - s.drag.ly) / dt * 16;
      s.drag.lx = e.clientX; s.drag.ly = e.clientY; s.drag.lt = now;
    });
    function release() { if (!s.drag) return; s.drag = null; s.el.classList.remove("grab"); s.vs = s.vx * .6; }
    s.el.addEventListener("pointerup", release);
    s.el.addEventListener("pointercancel", release);
  });
  BA.onFrame(function (t) {
    if (BA.y > heroH * 1.2) return;
    var introT = BA.introAt === null ? -1 : t - BA.introAt;
    var W = hero.offsetWidth, H = heroH;
    stks.forEach(function (s) {
      if (!s.drag) {
        s.x += s.vx; s.y += s.vy; s.vx *= .93; s.vy *= .93; s.spin += s.vs; s.vs *= .92;
        var ax = s.bx + s.x, ay = s.by + s.y;
        if (ax < 0) { s.x = -s.bx; s.vx = Math.abs(s.vx) * .6; }
        if (ax + s.w > W) { s.x = W - s.w - s.bx; s.vx = -Math.abs(s.vx) * .6; }
        if (ay < 50) { s.y = 50 - s.by; s.vy = Math.abs(s.vy) * .6; }
        if (ay + s.h > H) { s.y = H - s.h - s.by; s.vy = -Math.abs(s.vy) * .6; }
      }
      var e = introT < 0 ? 0 : clamp((introT - 700 - s.i * 110) / 650, 0, 1);
      var sc = BA.ease.outBack(e);
      var par = -BA.y * (s.depth - 1) * .9;
      var rot = s.r * (.25 + 1.3 * BA.chaos) + s.spin + (1 - e) * 40;
      var tf = "translate3d(" + s.x.toFixed(1) + "px," + (s.y + par).toFixed(1) + "px,0) rotate(" + rot.toFixed(2) + "deg) scale(" + sc.toFixed(3) + ")";
      if (tf !== s.tf) { s.tf = tf; s.el.style.transform = tf; }
    });
  });

  /* ============================================================ manifesto: chaos assembles into the rule */
  var mf = $("#manifesto"), mfText = $("#mf-text"), rules = $$("#rules li"), words = [];
  function splitWords() {
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
        if (ch.nodeType === 3) {
          var frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(p));
            else { var s = document.createElement("span"); s.className = "w"; s.textContent = p; frag.appendChild(s); }
          });
          node.replaceChild(frag, ch);
        } else if (ch.nodeType === 1) {
          if (ch.classList.contains("bound")) ch.classList.add("w"); else walk(ch);
        }
      });
    })(mfText);
    words = $$(".w", mfText).map(function (el) {
      return { el: el, dx: BA.rand() - .5, dy: BA.rand() - .5, r: BA.rand() - .5, s: .5 + BA.rand() * 1.4 };
    });
    lastMf = -1;
  }
  var lastMf = -1, lastChaos = -1;
  splitWords();
  document.addEventListener("langchange", splitWords);
  BA.onLayout(function () { BA.cache(mf); lastMf = -1; });
  BA.onFrame(function () {
    var p = BA.pin(mf);
    if (BA.y + BA.vh < mf._top - 200 || BA.y > mf._top + mf._h + 200) return;
    if (p === lastMf && BA.chaos === lastChaos) return;
    lastMf = p; lastChaos = BA.chaos;
    var a = BA.ease.outCubic(clamp(p / .5, 0, 1)), spread = (1 - a) * (.25 + .9 * BA.chaos);
    words.forEach(function (w) {
      w.el.style.transform = spread < .001 ? "none" :
        "translate3d(" + (w.dx * BA.vw * spread * 1.2).toFixed(1) + "px," + (w.dy * BA.vh * spread * 1.3).toFixed(1) + "px,0) rotate(" + (w.r * 110 * spread).toFixed(1) + "deg) scale(" + (1 + (w.s - 1) * spread).toFixed(3) + ")";
    });
    mfText.classList.toggle("clamped", p > .56);
    rules.forEach(function (li, i) { li.classList.toggle("in", p > .64 + i * .07); });
  });

  /* ============================================================ marquees (speed and skew follow the scroll) */
  var mqs = $$(".mq").map(function (el) {
    var m = { el: el, track: $(".mq-track", el), speed: +el.getAttribute("data-speed") || 1, follow: el.hasAttribute("data-follow"), x: 0, w: 1, on: true };
    BA.inView(el, function (v) { m.on = v; });
    return m;
  });
  function measureMq() { mqs.forEach(function (m) { var c = m.track.firstElementChild; m.w = c ? c.getBoundingClientRect().width : 1; }); }
  BA.onLayout(measureMq);
  document.addEventListener("langchange", function () { setTimeout(measureMq, 60); });
  BA.onFrame(function (t, dt) {
    var boost = 1 + Math.min(7, Math.abs(BA.vel) * .09 * (.4 + BA.chaos));
    var dir = BA.vel < -.4 ? -1 : 1;
    var skew = BA.fine ? clamp(-BA.vel * .35 * BA.chaos, -16, 16).toFixed(2) + "deg" : "0deg";
    mqs.forEach(function (m) {
      if (!m.on || m.w < 2) return;
      var v = (.35 + 1.25 * BA.chaos) * m.speed * boost * (dt / 16) * (m.follow ? dir : 1);
      m.x -= v;
      if (m.x <= -m.w) m.x += m.w;
      if (m.x > 0) m.x -= m.w;
      m.track.style.transform = "translate3d(" + m.x.toFixed(1) + "px,0,0)";
      if (skew !== m.skew) { m.skew = skew; m.el.style.setProperty("--skew", skew); }
    });
  });

  /* ============================================================ split-flap scoreboard */
  var FLAP = " 0123456789/<>→-MS";
  $$(".flap").forEach(function (f) {
    var target = Array.from(f.getAttribute("data-flap"));
    f.innerHTML = "";
    var cells = target.map(function (ch) {
      var c = document.createElement("span"); c.className = "fc"; c.textContent = ch; f.appendChild(c); return { c: c, ch: ch };
    });
    var board = f.closest(".board");
    board.addEventListener("inview", function () { spin(cells); });
    board.addEventListener("pointerenter", function () { if (BA.chaos > .05) spin(cells); });
  });
  function spin(cells) {
    cells.forEach(function (o, i) {
      if (o.busy) return;
      o.busy = true;
      var n = 6 + i * 3 + Math.round(BA.chaos * 6), k = 0;
      (function step() {
        if (o.c.animate) o.c.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(-80deg)" }, { transform: "rotateX(0deg)" }], { duration: 100 });
        if (k++ >= n) { o.c.textContent = o.ch; o.busy = false; return; }
        o.c.textContent = FLAP[(Math.random() * FLAP.length) | 0];
        setTimeout(step, 55);
      })();
    });
  }

  /* ============================================================ horizontal project track */
  var work = $("#work"), wtrack = $("#wtrack"), wrapEl = $("#wtrack-wrap"), wbar = $("#work-bar"), cards = $$(".card", wtrack);
  var ROT = [-2.6, 1.9, -1.3, 2.4, -1.9, 1.3], dist = 0, desk = true;
  BA.onLayout(function () {
    desk = window.innerWidth > 900;
    if (desk) {
      work.style.height = "";
      dist = Math.max(0, wtrack.scrollWidth - window.innerWidth);
      work.style.height = (dist + window.innerHeight) + "px";
    } else { work.style.height = ""; wtrack.style.transform = ""; wbarSync(); }
    BA.cache(work);
  });
  function wbarSync() { var m = wrapEl.scrollWidth - wrapEl.clientWidth; wbar.style.transform = "scaleX(" + (m > 0 ? wrapEl.scrollLeft / m : 0).toFixed(3) + ")"; }
  wrapEl.addEventListener("scroll", function () { if (!desk) wbarSync(); }, { passive: true });
  var lastP = -1, lastTilt = "";
  BA.onFrame(function () {
    if (BA.y + BA.vh < work._top || BA.y > work._top + work._h) return;
    var p = desk ? BA.pin(work) : 0;
    if (desk && p !== lastP) { wtrack.style.transform = "translate3d(" + (-p * dist).toFixed(1) + "px,0,0)"; wbar.style.transform = "scaleX(" + p.toFixed(3) + ")"; lastP = p; }
    var v = desk && BA.fine ? Math.round(clamp(BA.vel, -40, 40) * 4) / 4 : 0, key = v + "|" + BA.chaos;
    if (key !== lastTilt) {
      lastTilt = key;
      cards.forEach(function (c, i) { c.style.transform = "rotate(" + ((ROT[i] || 0) * BA.chaos + v * .06 * BA.chaos).toFixed(2) + "deg)"; });
    }
  });

  /* ============================================================ ClaimShield stamp cycles through the routes */
  var cycle = $("#cs-cycle"), ci = 0, cycleOn = false;
  var ROUTES = { en: ["Investigation", "Human review", "Auto-approve"], fr: ["Enquête", "Revue humaine", "Validation auto"] };
  var RCLS = ["", "r-review", "r-approve"];
  if (cycle) {
    BA.inView(cycle, function (v) { cycleOn = v; });
    setInterval(function () {
      if (!cycleOn) return;
      ci = (ci + 1) % 3;
      cycle.textContent = (ROUTES[I18N.lang] || ROUTES.en)[ci];
      cycle.className = "case-stamp " + RCLS[ci];
      void cycle.offsetWidth; cycle.classList.add("slam");
    }, 2300);
    document.addEventListener("langchange", function () { cycle.textContent = (ROUTES[I18N.lang] || ROUTES.en)[ci]; });
  }

  /* ============================================================ Vigil counters (the last one counts down to zero) */
  var versus = $(".versus");
  if (versus) versus.addEventListener("inview", function () {
    $$("[data-count]", versus).forEach(function (el, i) {
      var to = +el.getAttribute("data-count"), from = el.hasAttribute("data-from") ? +el.getAttribute("data-from") : 0, t0 = performance.now() + i * 160;
      (function step(now) {
        var p = clamp((now - t0) / 1300, 0, 1), e = BA.ease.outExpo(p);
        el.textContent = Math.round(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  });

  /* ============================================================ training week: stagger index */
  $$("#days .d").forEach(function (d, i) { d.style.setProperty("--i", i); });
})();
