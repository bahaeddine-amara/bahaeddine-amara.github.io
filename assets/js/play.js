/* play.js: the chess puzzle, the player card and soft-skill radar, the kit bag
   (real rigid-body physics via Matter.js, loaded only when you get close), confetti. */
(function () {
  "use strict";
  var BA = window.BA, I18N = window.I18N, $ = BA.$, $$ = BA.$$, clamp = BA.clamp;

  /* ============================================================ confetti */
  var cf = $("#confetti"), cfx = cf.getContext("2d"), bits = [], cfOn = false;
  var COLS = ["#d3df8f", "#d4673f", "#f1ede4", "#2f3b68", "#d9b25e", "#1a1c20"];
  BA.confetti = function (x, y, n) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cf.width = innerWidth * dpr; cf.height = innerHeight * dpr; cfx.setTransform(dpr, 0, 0, dpr, 0, 0);
    n = n || Math.round(90 + 140 * BA.chaos);
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 6 + Math.random() * 14;
      bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 8, h: 4 + Math.random() * 10, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: COLS[i % COLS.length], life: 1 });
    }
    cfOn = true;
  };
  BA.onFrame(function () {
    if (!cfOn) return;
    cfx.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter(function (b) { return b.life > 0 && b.y < innerHeight + 40; });
    bits.forEach(function (b) {
      b.vy += .38; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.r += b.vr; b.life -= .006;
      cfx.save(); cfx.translate(b.x, b.y); cfx.rotate(b.r); cfx.globalAlpha = Math.min(1, b.life * 2); cfx.fillStyle = b.c; cfx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); cfx.restore();
    });
    if (!bits.length) { cfOn = false; cfx.clearRect(0, 0, innerWidth, innerHeight); }
  });

  /* ============================================================ chess: white to play, mate in one (Rd8#) */
  var boardEl = $("#board"), msg = $("#chess-msg");
  if (boardEl) {
    var FILES = "abcdefgh";
    var START = { g1: "wK", d1: "wR", c3: "wN", a2: "wP", b2: "wP", f2: "wP", g2: "wP", h2: "wP", g8: "bK", b7: "bB", a6: "bP", f7: "bP", g7: "bP", h7: "bP" };
    var GLYPH = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
    var NAME = {
      en: { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn", w: "white", b: "black", empty: "empty" },
      fr: { K: "roi", Q: "dame", R: "tour", B: "fou", N: "cavalier", P: "pion", w: "blanc", b: "noir", empty: "vide" }
    };
    var pos, sel = null, fails = 0, solved = false, focusSq = "d1", sqs = {};
    function T(k) { return I18N.t("chess." + k); }
    function sqName(f, r) { return FILES[f] + (r + 1); }
    function coords(s) { return [FILES.indexOf(s[0]), +s[1] - 1]; }
    function build() {
      boardEl.innerHTML = ""; sqs = {};
      for (var r = 7; r >= 0; r--) for (var f = 0; f < 8; f++) {
        var s = sqName(f, r), b = document.createElement("button");
        b.type = "button"; b.className = "sq" + ((f + r) % 2 === 0 ? " dk" : ""); b.dataset.sq = s; b.tabIndex = s === focusSq ? 0 : -1;
        if (f === 0) b.insertAdjacentHTML("beforeend", '<span class="co r" aria-hidden="true">' + (r + 1) + "</span>");
        if (r === 0) b.insertAdjacentHTML("beforeend", '<span class="co f" aria-hidden="true">' + FILES[f] + "</span>");
        boardEl.appendChild(b); sqs[s] = b;
      }
      paint();
    }
    function paint() {
      var L = NAME[I18N.lang] || NAME.en;
      Object.keys(sqs).forEach(function (s) {
        var b = sqs[s], p = pos[s], pc = b.querySelector(".pc");
        if (pc) pc.remove();
        if (p) { var sp = document.createElement("span"); sp.className = "pc " + p[0]; sp.textContent = GLYPH[p[1]] + "︎"; sp.setAttribute("aria-hidden", "true"); b.insertBefore(sp, b.firstChild); }
        b.setAttribute("aria-label", s + ", " + (p ? L[p[0]] + " " + L[p[1]] : L.empty));
      });
    }
    function moves(s) {
      var p = pos[s]; if (!p || p[0] !== "w") return [];
      var c = coords(s), out = [];
      function add(f, r) { if (f < 0 || f > 7 || r < 0 || r > 7) return false; var t = sqName(f, r), q = pos[t]; if (q && q[0] === "w") return false; out.push(t); return !q; }
      var type = p[1];
      if (type === "R") [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var f = c[0], r = c[1]; while (add(f += d[0], r += d[1])); });
      if (type === "N") [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(function (d) { add(c[0] + d[0], c[1] + d[1]); });
      if (type === "K") [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (d) { add(c[0] + d[0], c[1] + d[1]); });
      if (type === "P") {
        var one = sqName(c[0], c[1] + 1);
        if (!pos[one]) { out.push(one); var two = sqName(c[0], c[1] + 2); if (c[1] === 1 && !pos[two]) out.push(two); }
        [-1, 1].forEach(function (df) { var t = c[0] + df >= 0 && c[0] + df < 8 ? sqName(c[0] + df, c[1] + 1) : null; if (t && pos[t] && pos[t][0] === "b") out.push(t); });
      }
      return out;
    }
    function clearMarks() { Object.keys(sqs).forEach(function (s) { sqs[s].classList.remove("sel", "tgt"); }); }
    function say(text, win) { msg.textContent = text; msg.classList.toggle("win", !!win); }
    function click(s) {
      if (solved) return;
      var p = pos[s];
      if (sel && sel !== s && moves(sel).indexOf(s) >= 0) { tryMove(sel, s); return; }
      clearMarks(); sel = null;
      if (p && p[0] === "w") {
        sel = s; sqs[s].classList.add("sel");
        moves(s).forEach(function (t) { sqs[t].classList.add("tgt"); });
        say(T("pick"));
      } else if (p) say(T("black"));
    }
    function tryMove(from, to) {
      clearMarks(); sel = null;
      pos[to] = pos[from]; delete pos[from]; paint();
      if (from === "d1" && to === "d8") {
        solved = true;
        sqs.g8.classList.add("mated");
        say(T("win"), true);
        var r = sqs.d8.getBoundingClientRect();
        BA.confetti(r.left + r.width / 2, r.top + r.height / 2);
        return;
      }
      fails++;
      boardEl.classList.remove("shake"); void boardEl.offsetWidth; boardEl.classList.add("shake");
      say(T(fails >= 2 ? "hint" : "nope"));
      setTimeout(function () {
        pos[from] = pos[to]; delete pos[to]; paint();
        if (fails >= 2) ["a8", "b8", "c8", "d8", "e8", "f8"].forEach(function (q) { sqs[q].classList.add("hint"); });
      }, 750);
    }
    function reset() {
      pos = Object.assign({}, START); sel = null; solved = false; fails = 0;
      Object.keys(sqs).forEach(function (s) { sqs[s].classList.remove("sel", "tgt", "hint", "mated"); });
      paint(); say(T("start"));
    }
    boardEl.addEventListener("click", function (e) { var b = e.target.closest(".sq"); if (b) { focusSq = b.dataset.sq; roving(); click(b.dataset.sq); } });
    boardEl.addEventListener("keydown", function (e) {
      var d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!d) return;
      e.preventDefault();
      var c = coords(focusSq), f = clamp(c[0] + d[0], 0, 7), r = clamp(c[1] + d[1], 0, 7);
      focusSq = sqName(f, r); roving(); sqs[focusSq].focus();
    });
    function roving() { Object.keys(sqs).forEach(function (s) { sqs[s].tabIndex = s === focusSq ? 0 : -1; }); }
    $("#chess-reset").addEventListener("click", reset);
    pos = Object.assign({}, START);
    build(); reset();
    document.addEventListener("langchange", function () { paint(); if (!solved) say(T("start")); else say(T("win"), true); });
  }

  /* ============================================================ player card: tilt, holo, flip */
  var card = $("#pcard"), flipBtn = $("#pc-flip");
  if (card) {
    var flip = function () {
      card.classList.toggle("flipped");
      flipBtn.setAttribute("aria-pressed", String(card.classList.contains("flipped")));
    };
    card.addEventListener("click", flip);
    flipBtn.addEventListener("click", flip);
    if (BA.fine) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height, k = .35 + .65 * BA.chaos;
        card.style.transform = "rotateX(" + ((.5 - py) * 22 * k).toFixed(2) + "deg) rotateY(" + ((px - .5) * 26 * k).toFixed(2) + "deg)";
        card.style.setProperty("--hx", (px * 100).toFixed(1) + "%");
        card.style.setProperty("--hy", (py * 100).toFixed(1) + "%");
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    }
  }

  /* ============================================================ soft-skill radar with receipts */
  var svg = $("#radar"), attrs = $$("#attrs button"), receipts = $$(".receipt p[data-r]");
  if (svg && attrs.length) {
    var NS = "http://www.w3.org/2000/svg", CX = 210, CY = 200, R = 150, N = attrs.length, MIN = 60, active = 0, touched = false, grown = 0;
    var vals = attrs.map(function (b) { return +b.getAttribute("data-v"); });
    function pt(i, f) { var a = -Math.PI / 2 + i * 2 * Math.PI / N; return [CX + Math.cos(a) * R * f, CY + Math.sin(a) * R * f]; }
    function el(name, at) { var e = document.createElementNS(NS, name); Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); svg.appendChild(e); return e; }
    [.25, .5, .75, 1].forEach(function (f) { el("polygon", { "class": "rg", points: vals.map(function (_, i) { return pt(i, f).join(","); }).join(" ") }); });
    vals.forEach(function (_, i) { var p = pt(i, 1); el("line", { "class": "ra", x1: CX, y1: CY, x2: p[0], y2: p[1] }); });
    var poly = el("polygon", { "class": "rp", points: "" });
    var dots = vals.map(function () { return el("circle", { "class": "rd", r: 6, cx: CX, cy: CY }); });
    var labels = vals.map(function (_, i) {
      var p = pt(i, 1.17), anchor = Math.abs(p[0] - CX) < 4 ? "middle" : p[0] > CX ? "start" : "end";
      return el("text", { "class": "rl", x: p[0], y: p[1] + 4, "text-anchor": anchor });
    });
    /* The labels decide the chart's real extent: fit the viewBox to them so nothing spills off a phone. */
    function fit() {
      try { var b = svg.getBBox(); if (b.width) svg.setAttribute("viewBox", [Math.floor(b.x - 10), Math.floor(b.y - 10), Math.ceil(b.width + 20), Math.ceil(b.height + 20)].join(" ")); } catch (e) {}
    }
    function label() { labels.forEach(function (t, i) { t.textContent = $("span", attrs[i]).textContent + " " + vals[i]; }); fit(); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    function draw(g) {
      var pts = vals.map(function (v, i) { return pt(i, g * (v - MIN) / (100 - MIN)); });
      poly.setAttribute("points", pts.map(function (p) { return p.join(","); }).join(" "));
      dots.forEach(function (d, i) { d.setAttribute("cx", pts[i][0]); d.setAttribute("cy", pts[i][1]); });
    }
    function pick(i, user) {
      active = i; if (user) touched = true;
      attrs.forEach(function (b, j) { b.setAttribute("aria-pressed", String(j === i)); });
      receipts.forEach(function (p) { p.hidden = +p.getAttribute("data-r") !== i; });
      dots.forEach(function (d, j) { d.classList.toggle("on", j === i); });
      labels.forEach(function (t, j) { t.classList.toggle("on", j === i); });
    }
    attrs.forEach(function (b, i) { b.addEventListener("click", function () { pick(i, true); }); });
    label(); draw(0); pick(0);
    document.addEventListener("langchange", label);
    var radarOn = false;
    BA.inView(svg, function (v) {
      radarOn = v;
      if (v && !grown) {
        var t0 = performance.now();
        grown = 1;
        (function grow(now) { var p = clamp((now - t0) / 1300, 0, 1); draw(BA.ease.outBack(p)); if (p < 1) requestAnimationFrame(grow); })(t0);
      }
    }, { threshold: .3 });
    setInterval(function () { if (radarOn && !touched) pick((active + 1) % N, false); }, 4200);
  }

  /* ============================================================ kit bag: rigid bodies */
  var bag = $("#bag"), pillsEl = $("#pills"), shakeBtn = $("#kit-shake"), tidyBtn = $("#kit-tidy");
  if (bag) {
    var M = null, engine = null, bodies = [], walls = [], running = false, bagOn = false, dropped = false, tidy = false, grab = null, W = 0, H = 0;
    var pills = $$(".pill", pillsEl);
    function loadMatter(cb) {
      if (window.Matter) { cb(); return; }
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/matter-js@0.19.0/build/matter.min.js";
      s.async = true; s.onload = cb; s.onerror = function () { setTidy(true); };
      document.head.appendChild(s);
    }
    function clear() {
      if (engine) { M.World.clear(engine.world, false); M.Engine.clear(engine); }
      bodies = []; walls = [];
    }
    function drop() {
      if (!window.Matter) return;
      M = window.Matter;
      clear();
      bag.classList.remove("physics");
      pills.forEach(function (p) { p.style.transform = ""; });
      var sizes = pills.map(function (p) { return [p.offsetWidth, p.offsetHeight]; });
      W = bag.clientWidth; H = bag.clientHeight;
      engine = M.Engine.create({ gravity: { y: 1.1 }, enableSleeping: true });
      var T = 200;
      walls = [
        M.Bodies.rectangle(W / 2, H + T / 2, W + 2 * T, T, { isStatic: true }),
        M.Bodies.rectangle(-T / 2, H / 2, T, H * 4, { isStatic: true }),
        M.Bodies.rectangle(W + T / 2, H / 2, T, H * 4, { isStatic: true }),
        M.Bodies.rectangle(W / 2, -H * 1.6 - T / 2, W + 2 * T, T, { isStatic: true })
      ];
      M.Composite.add(engine.world, walls);
      bag.classList.add("physics");
      bodies = pills.map(function (p, i) {
        var w = sizes[i][0], h = sizes[i][1];
        var b = M.Bodies.rectangle(w / 2 + Math.random() * Math.max(1, W - w), -h - Math.random() * H * 1.4, w, h, {
          chamfer: { radius: h / 2 - 1 }, restitution: .35 + .25 * BA.chaos, friction: .25, frictionAir: .012, density: .0018, angle: (Math.random() - .5) * 1.2
        });
        b.el = p; b.w = w; b.h = h;
        return b;
      });
      bodies.forEach(function (b, i) { setTimeout(function () { if (engine && !tidy) { M.Composite.add(engine.world, b); b.added = true; } }, i * 28); });
      bodies.forEach(function (b) { b.el.style.transform = "translate(" + (b.position.x - b.w / 2) + "px," + (-200) + "px)"; });
      running = true; dropped = true;
    }
    function setTidy(on) {
      tidy = on;
      tidyBtn.setAttribute("aria-pressed", String(on));
      if (on) { running = false; clear(); bag.classList.remove("physics"); pills.forEach(function (p) { p.style.transform = ""; }); }
      else loadMatter(drop);
    }
    BA.onFrame(function (t, dt) {
      if (!running || !bagOn || !engine) return;
      /* Once every pill has settled, the engine rests too, until a tap, drag or shake wakes one. */
      var awake = !!grab;
      for (var j = 0; !awake && j < bodies.length; j++) if (!bodies[j].added || !bodies[j].isSleeping) awake = true;
      if (!awake) return;
      M.Engine.update(engine, Math.min(dt, 32));
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (!b.added) continue;
        if (b.isSleeping) continue;
        var tf = "translate(" + (Math.round((b.position.x - b.w / 2) * 2) / 2) + "px," + (Math.round((b.position.y - b.h / 2) * 2) / 2) + "px) rotate(" + b.angle.toFixed(3) + "rad)";
        if (tf !== b.tf) { b.tf = tf; b.el.style.transform = tf; }
      }
    });
    BA.inView(bag, function (v, en) {
      bagOn = v;
      if (v && !dropped && !tidy) {
        if (BA.chaos < .05) setTidy(true); else loadMatter(drop);
      }
    }, { rootMargin: "0px 0px -25% 0px" });
    /* Dragging without Matter's mouse module, so the page still scrolls on phones. */
    bag.addEventListener("pointerdown", function (e) {
      if (!running) return;
      var p = e.target.closest(".pill"); if (!p) return;
      var b = bodies.filter(function (x) { return x.el === p; })[0]; if (!b) return;
      if (e.pointerType && e.pointerType !== "mouse") {
        /* On a phone a touch flicks the pill instead of grabbing it, so the page keeps scrolling. */
        M.Sleeping.set(b, false);
        M.Body.setVelocity(b, { x: (Math.random() - .5) * (6 + 10 * BA.chaos), y: -(7 + 9 * BA.chaos) });
        M.Body.setAngularVelocity(b, (Math.random() - .5) * (.2 + .4 * BA.chaos));
        return;
      }
      e.preventDefault();
      var r = bag.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      var dx = x - b.position.x, dy = y - b.position.y, ca = Math.cos(-b.angle), sa = Math.sin(-b.angle);
      M.Sleeping.set(b, false);
      grab = M.Constraint.create({ pointA: { x: x, y: y }, bodyB: b, pointB: { x: dx * ca - dy * sa, y: dx * sa + dy * ca }, stiffness: .2, damping: .1, length: 0 });
      M.Composite.add(engine.world, grab);
      p.classList.add("grab");
      bag.setPointerCapture(e.pointerId);
    });
    bag.addEventListener("pointermove", function (e) {
      if (!grab) return;
      M.Sleeping.set(grab.bodyB, false);
      var r = bag.getBoundingClientRect();
      grab.pointA = { x: clamp(e.clientX - r.left, 0, W), y: clamp(e.clientY - r.top, -H, H) };
    });
    function release() { if (!grab) return; M.Composite.remove(engine.world, grab); grab.bodyB.el.classList.remove("grab"); grab = null; }
    bag.addEventListener("pointerup", release);
    bag.addEventListener("pointercancel", release);
    shakeBtn.addEventListener("click", function () {
      if (tidy) { setTidy(false); return; }
      if (!running) { loadMatter(drop); return; }
      bodies.forEach(function (b) {
        M.Sleeping.set(b, false);
        M.Body.setVelocity(b, { x: (Math.random() - .5) * (8 + 18 * BA.chaos), y: -(6 + Math.random() * (10 + 16 * BA.chaos)) });
        M.Body.setAngularVelocity(b, (Math.random() - .5) * (.2 + .5 * BA.chaos));
      });
    });
    tidyBtn.addEventListener("click", function () { setTidy(!tidy); });
    document.addEventListener("chaoschange", function (e) { if (e.detail.v === 0 && !tidy && dropped) setTidy(true); });
    document.addEventListener("langchange", function () { if (running) setTimeout(drop, 50); });
    BA.onLayout(function () { if (running && Math.abs(bag.clientWidth - W) > 4) drop(); });
  }

  /* Everything is loaded: measure once. */
  BA.layout();
})();
