/* particles.js: one small particle engine, two uses.
   1. Hero: the portrait is rebuilt from dots (bigger dot = brighter pixel).
      The cursor pushes them, a click blows them apart, scrolling scatters them.
   2. Off the clock: the same dots morph through football, the number 7, a
      chequered flag, a straw hat, a dumbbell, a running track, a chess knight
      and a stopwatch. */
(function () {
  "use strict";
  var BA = window.BA, $ = BA.$, $$ = BA.$$, clamp = BA.clamp;
  /* Dots are soft anyway: capping the canvas resolution saves most of the per-frame cost on high-DPI screens. */
  var DPR = Math.min(1.25, window.devicePixelRatio || 1);
  var TAU = Math.PI * 2;

  function Swarm(canvas) { this.cv = canvas; this.ctx = canvas.getContext("2d"); this.n = 0; this.w = 1; this.h = 1; this.mx = -9999; this.my = -9999; }
  Swarm.prototype.resize = function () {
    var r = this.cv.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.cv.width = Math.round(this.w * DPR); this.cv.height = Math.round(this.h * DPR);
    this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  };
  Swarm.prototype.alloc = function (n) {
    var self = this, old = this.n ? { x: this.x, y: this.y } : null;
    ["x", "y", "vx", "vy", "tx", "ty", "s", "ts", "heat", "rx", "ry", "ph"].forEach(function (k) { self[k] = new Float32Array(n); });
    for (var i = 0; i < n; i++) {
      if (old && i < old.x.length) { this.x[i] = old.x[i]; this.y[i] = old.y[i]; }
      else { this.x[i] = Math.random() * this.w; this.y[i] = Math.random() * this.h; }
      var a = Math.random() * TAU, m = .4 + Math.random() * .6;
      this.rx[i] = Math.cos(a) * m; this.ry[i] = Math.sin(a) * m; this.ph[i] = Math.random() * TAU;
    }
    this.n = n;
  };
  Swarm.prototype.target = function (pts, shuffle) {
    var n = this.n, m = pts.length, i;
    if (!m) return;
    var order = new Uint32Array(n);
    for (i = 0; i < n; i++) order[i] = i;
    if (shuffle) for (i = n - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t; }
    for (i = 0; i < n; i++) {
      var k = order[i], p = pts[i % m];
      this.tx[k] = p.x; this.ty[k] = p.y; this.ts[k] = i < m ? p.s : 0;
    }
  };
  Swarm.prototype.kick = function (power) {
    for (var i = 0; i < this.n; i++) { this.vx[i] += this.rx[i] * power * (.5 + Math.random()); this.vy[i] += this.ry[i] * power * (.5 + Math.random()); }
  };
  Swarm.prototype.blast = function (x, y, R, power) {
    for (var i = 0; i < this.n; i++) {
      var dx = this.x[i] - x, dy = this.y[i] - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < R) { var f = (1 - d / R) * power; this.vx[i] += dx / d * f; this.vy[i] += dy / d * f; this.heat[i] = 1; }
    }
  };
  Swarm.prototype.step = function (o) {
    var n = this.n, x = this.x, y = this.y, vx = this.vx, vy = this.vy, tx = this.tx, ty = this.ty, s = this.s, ts = this.ts, heat = this.heat, rx = this.rx, ry = this.ry, ph = this.ph;
    var mx = this.mx, my = this.my, R = o.R, R2 = R * R, F = o.F, k = o.k, damp = o.damp, sp = o.spread, lift = o.lift, jit = o.jit, t1 = o.t * .0016, t2 = o.t * .0013;
    var mv = 0, mh = 0;
    for (var i = 0; i < n; i++) {
      var gx = tx[i] + rx[i] * sp, gy = ty[i] + ry[i] * sp - lift;
      if (jit) { gx += Math.sin(t1 + ph[i]) * jit; gy += Math.cos(t2 + ph[i] * 1.3) * jit; }
      var ax = (gx - x[i]) * k, ay = (gy - y[i]) * k;
      var dx = x[i] - mx, dy = y[i] - my, d2 = dx * dx + dy * dy;
      if (d2 < R2 && d2 > .01) { var d = Math.sqrt(d2), f = 1 - d / R; f = f * f * F; ax += dx / d * f; ay += dy / d * f; heat[i] = 1; }
      vx[i] = (vx[i] + ax) * damp; vy[i] = (vy[i] + ay) * damp;
      x[i] += vx[i]; y[i] += vy[i];
      s[i] += (ts[i] - s[i]) * .12;
      heat[i] *= .955;
      var v2 = vx[i] * vx[i] + vy[i] * vy[i];
      if (v2 > mv) mv = v2;
      if (heat[i] > mh) mh = heat[i];
    }
    this.mv = Math.sqrt(mv); this.mh = mh;
  };
  /* Still moving enough that another frame would look different? */
  Swarm.prototype.busy = function () { return this.mv > .06 || this.mh > .25; };
  /* One path per colour: cheapest way to fill thousands of round dots, with or without a GPU. */
  Swarm.prototype.draw = function (col, hot, alpha) {
    var c = this.ctx, n = this.n, x = this.x, y = this.y, s = this.s, heat = this.heat, i, r, hasHot = false;
    c.globalAlpha = alpha;
    c.fillStyle = col; c.beginPath();
    for (i = 0; i < n; i++) {
      if (heat[i] > .3) { hasHot = true; continue; }
      r = s[i]; if (r < .3) continue;
      c.moveTo(x[i] + r, y[i]); c.arc(x[i], y[i], r, 0, TAU);
    }
    c.fill();
    if (hasHot) {
      c.fillStyle = hot; c.beginPath();
      for (i = 0; i < n; i++) { if (heat[i] <= .3) continue; r = Math.max(s[i], 1.2) * (1 + heat[i] * .35); c.moveTo(x[i] + r, y[i]); c.arc(x[i], y[i], r, 0, TAU); }
      c.fill();
    }
    c.globalAlpha = 1;
  };

  /* Physics runs per frame; slow frames get extra steps so motion looks the same at 30 fps. */
  function substeps() { return clamp(Math.round(BA.dt / 16.7), 1, 2); }

  function sample(drawFn, G) {
    var c = document.createElement("canvas"); c.width = c.height = G;
    var x = c.getContext("2d", { willReadFrequently: true });
    drawFn(x, G);
    return x.getImageData(0, 0, G, G).data;
  }

  /* ============================================================ HERO PORTRAIT */
  var heroEl = $("#top"), hcv = $("#hero-cv"), hs = new Swarm(hcv), img = new Image(), ready = false, heroOn = true, sil = null, box = null, heroH = 1;
  function heroLayout() {
    if (!img.naturalWidth) return;
    hs.resize(); heroH = heroEl.offsetHeight;
    var mobile = hs.w < 700;
    var S = mobile ? Math.min(hs.w * 1.04, hs.h * .58) : Math.min(hs.h * .78, hs.w * .5);
    var G = Math.round(clamp(S / (mobile ? 6 : 8.2), 56, 104));
    box = { x: mobile ? (hs.w - S) / 2 : hs.w * .63 - S / 2, y: hs.h - S * .97, s: S };
    var cell = S / G, d = sample(function (c, g) { c.drawImage(img, 0, 0, g, g); }, G), pts = [];
    for (var j = 0; j < G; j++) for (var i = 0; i < G; i++) {
      var o = (j * G + i) * 4;
      if (d[o + 3] < 128) continue;
      var lum = (.299 * d[o] + .587 * d[o + 1] + .114 * d[o + 2]) / 255;
      var l = clamp((lum - .06) / .78, 0, 1);
      pts.push({ x: box.x + (i + .5) * cell, y: box.y + (j + .5) * cell, s: cell * .58 * (.1 + .9 * Math.pow(l, 1.15)) });
    }
    if (hs.n !== pts.length) hs.alloc(pts.length);
    hs.target(pts, false);
    /* A dark silhouette under the dots, so the portrait sits in front of the name. */
    sil = document.createElement("canvas");
    sil.width = Math.round(S * DPR); sil.height = Math.round(S * DPR);
    var sc = sil.getContext("2d");
    sc.drawImage(img, 0, 0, sil.width, sil.height);
    sc.globalCompositeOperation = "source-in"; sc.fillStyle = "#1a1c20"; sc.fillRect(0, 0, sil.width, sil.height);
    ready = true; wakeHero(60);
  }
  /* The hero only redraws while something moves: intro, pointer, click, scroll. Idle costs nothing. */
  var heroWake = 0, lastHP = -1;
  function wakeHero(f) { heroWake = Math.max(heroWake, f || 40); }
  document.addEventListener("chaoschange", function () { wakeHero(); offWake = Math.max(offWake, 40); });
  img.onload = function () { heroLayout(); };
  img.src = "assets/img/me.webp";
  BA.onLayout(heroLayout);
  BA.inView(heroEl, function (v) { heroOn = v; });

  function heroPointer(e) {
    var r = hcv.getBoundingClientRect();
    hs.mx = e.clientX - r.left; hs.my = e.clientY - r.top;
    wakeHero();
  }
  heroEl.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") heroPointer(e); }, { passive: true });
  heroEl.addEventListener("pointerleave", function () { hs.mx = hs.my = -9999; wakeHero(); });
  function heroBlast(e) {
    if (e.target.closest("a, button, .stk")) return;
    heroPointer(e);
    hs.blast(hs.mx, hs.my, 220 + 200 * BA.chaos, 14 + 30 * BA.chaos);
    wakeHero(90);
    if (e.pointerType !== "mouse") setTimeout(function () { hs.mx = hs.my = -9999; }, 500);
  }
  heroEl.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") heroBlast(e); });
  heroEl.addEventListener("click", function (e) { if (!BA.fine) heroBlast(e); });

  BA.onFrame(function (t) {
    if (!ready || !heroOn) return;
    var since = BA.introAt === null ? -1 : t - BA.introAt;
    var k = since < 0 ? 0 : .01 + .05 * clamp(since / 1500, 0, 1);
    var p = clamp(BA.y / (heroH * .9), 0, 1), ch = BA.chaos;
    if (p !== lastHP) { lastHP = p; wakeHero(30); }
    if (since < 3200) wakeHero(2);
    if (heroWake <= 0) return;
    heroWake--;
    var o = { k: k, damp: .82, R: 60 + 100 * ch, F: 1.5 + 7 * ch, spread: p * p * (260 + 900 * ch), lift: p * 260, jit: ch * .9, t: t };
    for (var n = substeps(); n > 0; n--) hs.step(o);
    if (hs.busy()) wakeHero(12);
    var c = hs.ctx;
    c.clearRect(0, 0, hs.w, hs.h);
    if (since > 0) {
      c.globalAlpha = clamp(since / 900, 0, 1) * (1 - p) * .82;
      c.drawImage(sil, box.x, box.y - p * 120, box.s, box.s);
      c.globalAlpha = 1;
    }
    hs.draw("#f1ede4", "#d3df8f", 1 - p * .7);
  });

  /* ============================================================ OFF THE CLOCK: morphing shapes */
  var KNIGHT = "M18 96L82 96L82 90Q82 86 77 86L72 86L72 80C78 64 82 44 72 26C67 17 61 12 58 10L56 2L48 10C38 12 28 20 22 30L11 44C8 48 10 54 16 55L22 54C26 54 30 50 34 48C38 47 41 49 40 53C35 62 28 70 28 80L28 86L23 86Q18 86 18 90Z M41 24a3.2 3.2 0 1 0 .01 0Z";
  function pent(c, x, y, r, rot) {
    c.beginPath();
    for (var k = 0; k < 5; k++) { var a = rot + k * TAU / 5; c[k ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); }
  function stadium(c, x, y, w, h) {
    var r = h / 2;
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    c.lineTo(x + r, y + h); c.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); c.closePath();
  }
  var SHAPES = {
    ball: function (c, G) {
      var cx = G / 2, cy = G / 2, r = G * .45, k, a;
      c.lineWidth = G * .05; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
      pent(c, cx, cy, G * .14, -Math.PI / 2); c.fill();
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
      for (k = 0; k < 5; k++) {
        a = -Math.PI / 2 + Math.PI / 5 + k * TAU / 5;
        pent(c, cx + Math.cos(a) * r * .98, cy + Math.sin(a) * r * .98, G * .13, a + Math.PI); c.fill();
        var v = -Math.PI / 2 + k * TAU / 5;
        c.lineWidth = G * .03; c.beginPath(); c.moveTo(cx + Math.cos(v) * G * .14, cy + Math.sin(v) * G * .14); c.lineTo(cx + Math.cos(v) * r * .72, cy + Math.sin(v) * r * .72); c.stroke();
        c.beginPath(); c.moveTo(cx + Math.cos(v) * r * .72, cy + Math.sin(v) * r * .72); c.lineTo(cx + Math.cos(v - .45) * r * .86, cy + Math.sin(v - .45) * r * .86); c.moveTo(cx + Math.cos(v) * r * .72, cy + Math.sin(v) * r * .72); c.lineTo(cx + Math.cos(v + .45) * r * .86, cy + Math.sin(v + .45) * r * .86); c.stroke();
      }
      c.restore();
    },
    seven: function (c, G) {
      c.font = "900 " + Math.round(G * 1.08) + "px Archivo, Impact, 'Arial Black', sans-serif";
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("7", G / 2, G * .54);
    },
    dumbbell: function (c, G) {
      c.save(); c.translate(G / 2, G / 2); c.rotate(-.38);
      rr(c, -G * .47, -G * .032, G * .94, G * .064, G * .02);
      [[.31, .1, .56], [.405, .075, .42], [.225, .035, .2]].forEach(function (p) {
        rr(c, p[0] * G - p[1] * G / 2, -p[2] * G / 2, p[1] * G, p[2] * G, G * .02);
        rr(c, -p[0] * G - p[1] * G / 2, -p[2] * G / 2, p[1] * G, p[2] * G, G * .02);
      });
      c.restore();
    },
    watch: function (c, G) {
      var cx = G / 2, cy = G * .57, r = G * .33, k, a;
      c.lineWidth = G * .07; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
      rr(c, cx - G * .075, G * .07, G * .15, G * .07, G * .015);
      c.fillRect(cx - G * .028, G * .13, G * .056, G * .08);
      c.save(); c.translate(cx + Math.cos(-.75) * (r + G * .07), cy + Math.sin(-.75) * (r + G * .07)); c.rotate(-.75 + Math.PI / 2); c.fillRect(-G * .035, -G * .03, G * .07, G * .05); c.restore();
      c.lineWidth = G * .022; c.lineCap = "round";
      for (k = 0; k < 12; k++) { a = k * TAU / 12; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * .7, cy + Math.sin(a) * r * .7); c.lineTo(cx + Math.cos(a) * r * .82, cy + Math.sin(a) * r * .82); c.stroke(); }
      c.lineWidth = G * .05; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(-1.05) * r * .66, cy + Math.sin(-1.05) * r * .66); c.stroke();
      c.beginPath(); c.arc(cx, cy, G * .045, 0, TAU); c.fill();
    },
    track: function (c, G) {
      c.lineWidth = G * .05; stadium(c, G * .03, G * .25, G * .94, G * .5); c.stroke();
      stadium(c, G * .17, G * .37, G * .66, G * .26); c.stroke();
      c.lineWidth = G * .02; c.setLineDash([G * .045, G * .035]); stadium(c, G * .1, G * .31, G * .8, G * .38); c.stroke(); c.setLineDash([]);
      c.fillRect(G * .47, G * .23, G * .05, G * .16);
    },
    flag: function (c, G) {
      var cols = 6, rows = 4, x0 = G * .16, y0 = G * .14, w = G * .76 / cols, h = G * .46 / rows, i, j;
      function wave(k) { return Math.sin(k / cols * Math.PI * 1.5) * G * .05; }
      rr(c, G * .1, G * .1, G * .045, G * .84, G * .015);
      for (i = 0; i < cols; i++) for (j = 0; j < rows; j++) if ((i + j) % 2 === 0) c.fillRect(x0 + i * w, y0 + j * h + wave(i + .5), w + .6, h + .6);
      c.lineWidth = G * .022; c.beginPath(); c.moveTo(x0, y0 + wave(0));
      for (i = 1; i <= cols; i++) c.lineTo(x0 + i * w, y0 + wave(i));
      for (i = cols; i >= 0; i--) c.lineTo(x0 + i * w, y0 + rows * h + wave(i));
      c.closePath(); c.stroke();
    },
    hat: function (c, G) {
      var cx = G / 2;
      c.beginPath(); c.ellipse(cx, G * .64, G * .47, G * .1, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(cx, G * .37, G * .21, G * .19, 0, Math.PI, TAU); c.lineTo(cx + G * .21, G * .6); c.lineTo(cx - G * .21, G * .6); c.closePath(); c.fill();
      c.save(); c.globalCompositeOperation = "destination-out"; c.fillRect(cx - G * .23, G * .475, G * .46, G * .06); c.restore();
    },
    knight: function (c, G) {
      c.save(); c.translate(G * .06, G * .03); c.scale(G * .88 / 100, G * .94 / 100);
      c.fill(new Path2D(KNIGHT), "evenodd"); c.restore();
    }
  };
  function shapePoints(name, G, S, ox, oy) {
    var d = sample(function (c, g) { c.fillStyle = c.strokeStyle = "#fff"; SHAPES[name](c, g); }, G), cell = S / G, pts = [];
    for (var j = 0; j < G; j++) for (var i = 0; i < G; i++) {
      if (d[(j * G + i) * 4 + 3] > 110) pts.push({ x: ox + (i + .5) * cell, y: oy + (j + .5) * cell, s: cell * (.34 + Math.random() * .14) });
    }
    return pts;
  }

  var off = $("#off"), ocv = $("#off-cv"), os = new Swarm(ocv), steps = $$(".off-step"), shapes = [], cur = -1, offOn = false, offWake = 0, lastOP = -1;
  var nEl = $("#off-n"), barEl = $("#off-bar");
  BA._swarms = { hero: hs, off: os };
  var INK = { violet: ["#f1ede4", "#d9b25e"], ink: ["#d9b25e", "#d3df8f"], volt: ["#1a1c20", "#d4673f"], gold: ["#1a1c20", "#f1ede4"], red: ["#1a1c20", "#f1ede4"], paper: ["#1a1c20", "#d4673f"] };
  off.setAttribute("data-scene-js", "");
  function offLayout() {
    os.resize(); BA.cache(off);
    var mobile = os.w < 900;
    var S = mobile ? Math.min(os.w * .82, os.h * .42) : Math.min(os.w * .4, os.h * .7);
    var cx = mobile ? os.w / 2 : os.w * .7, cy = mobile ? os.h * .34 : os.h * .52;
    var G = mobile ? 72 : 96;
    shapes = steps.map(function (st) { return shapePoints(st.getAttribute("data-shape"), G, S, cx - S / 2, cy - S / 2); });
    var N = Math.max.apply(null, shapes.map(function (s) { return s.length; }));
    if (os.n !== N) os.alloc(N);
    if (cur >= 0) os.target(shapes[cur], false);
    offWake = Math.max(offWake, 90);
  }
  BA.onLayout(offLayout);
  BA.inView(off, function (v) { offOn = v; });
  off.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; var r = ocv.getBoundingClientRect(); os.mx = e.clientX - r.left; os.my = e.clientY - r.top; offWake = Math.max(offWake, 40); }, { passive: true });
  off.addEventListener("pointerleave", function () { os.mx = os.my = -9999; offWake = Math.max(offWake, 40); });
  function offBlast(e) { var r = ocv.getBoundingClientRect(); os.blast(e.clientX - r.left, e.clientY - r.top, 200 + 200 * BA.chaos, 12 + 26 * BA.chaos); offWake = Math.max(offWake, 90); }
  off.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") offBlast(e); });
  off.addEventListener("click", function (e) { if (!BA.fine && !e.target.closest("a, button")) offBlast(e); });

  function setStep(i) {
    var first = cur < 0;
    cur = i;
    steps.forEach(function (s, j) { s.classList.toggle("on", j === i); });
    if (!shapes[i]) return;
    os.target(shapes[i], true);
    if (!first) os.kick(3 + 14 * BA.chaos);
    offWake = Math.max(offWake, 90);
    nEl.textContent = String(i + 1).padStart(2, "0");
  }
  BA.onFrame(function (t) {
    if (!offOn || !shapes.length) return;
    var p = BA.pin(off), i = clamp(Math.floor(p * steps.length * .9999), 0, steps.length - 1);
    if (i !== cur) setStep(i);
    var scene = steps[i].getAttribute("data-scene");
    if (BA.current === off) BA.setScene(scene);
    if (p !== lastOP) { lastOP = p; barEl.style.transform = "scaleX(" + p.toFixed(3) + ")"; }
    if (offWake <= 0) return;
    offWake--;
    var ch = BA.chaos;
    var o = { k: .05, damp: .8, R: 70 + 90 * ch, F: 1.5 + 6 * ch, spread: 0, lift: 0, jit: .5 + ch * 1.8, t: t };
    for (var n = substeps(); n > 0; n--) os.step(o);
    if (os.busy()) offWake = Math.max(offWake, 12);
    os.ctx.clearRect(0, 0, os.w, os.h);
    var col = INK[scene] || INK.ink;
    os.draw(col[0], col[1], 1);
  });
})();
