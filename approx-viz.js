/* Shared drawing helpers for the Algorithm Design lessons on chapters 10-13
   (tractability, approximation, local search, randomised algorithms).
   Vanilla SVG + DOM. The seedable random generator at the bottom also works in Node (used by tests). */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function $(id) { return document.getElementById(id); }
  function counters(el, items) {
    el.innerHTML = items.map(function (c) {
      return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>";
    }).join("");
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(x, d) { return (Math.round(x * Math.pow(10, d || 2)) / Math.pow(10, d || 2)).toString(); }

  /* ------------------------------------------------- seedable generator (mulberry32) */
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    var f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = function (n) { return Math.floor(f() * n); };
    return f;
  }
  function newSeed() { return 1 + Math.floor(Math.random() * 999999); }

  if (typeof document === "undefined") { root.ADViz = { rng: rng, newSeed: newSeed }; if (typeof module !== "undefined") module.exports = root.ADViz; return; }

  /* ------------------------------------------------------------------ step player */
  function Player(container, onStep) {
    var self = this;
    this.root = container; this.steps = []; this.i = 0; this.timer = null; this.onStep = onStep;
    container.classList.add("player");
    container.setAttribute("tabindex", "0");
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Step controls. Arrow keys step, space plays.");
    container.innerHTML =
      '<button class="btn small" data-a="first" title="First step" aria-label="First step">⏮</button>' +
      '<button class="btn small" data-a="prev" title="Back one step (←)" aria-label="Back one step">◀ Back</button>' +
      '<button class="btn small btn-primary" data-a="play" title="Play / pause (space)">▶ Play</button>' +
      '<button class="btn small" data-a="next" title="Next step (→)" aria-label="Next step">Step ▶|</button>' +
      '<button class="btn small" data-a="last" title="Run to the end" aria-label="Run to the end">⏭</button>' +
      '<input type="range" min="0" max="0" value="0" aria-label="Step" />' +
      '<span class="count" aria-live="off"></span>' +
      '<label class="field inline">Speed <select data-a="speed" aria-label="Speed"><option value="1400">slow</option><option value="800" selected>normal</option><option value="350">fast</option><option value="90">very fast</option></select></label>';
    this.btn = {};
    [].forEach.call(container.querySelectorAll("button"), function (b) {
      self.btn[b.getAttribute("data-a")] = b;
      b.addEventListener("click", function () { self.act(b.getAttribute("data-a")); });
    });
    this.range = container.querySelector("input[type=range]");
    this.count = container.querySelector(".count");
    this.speed = container.querySelector("select");
    this.range.addEventListener("input", function () { self.pause(); self.go(+self.range.value); });
    container.addEventListener("keydown", function (ev) {
      if (ev.target.tagName === "SELECT" || ev.target.tagName === "INPUT") return;
      if (ev.key === "ArrowRight") { ev.preventDefault(); self.act("next"); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); self.act("prev"); }
      else if (ev.key === " ") { ev.preventDefault(); self.act("play"); }
    });
  }
  Player.prototype.act = function (a) {
    if (a === "first") { this.pause(); this.go(0); }
    else if (a === "prev") { this.pause(); this.go(this.i - 1); }
    else if (a === "next") { this.pause(); this.go(this.i + 1); }
    else if (a === "last") { this.pause(); this.go(this.steps.length - 1); }
    else if (a === "play") { if (this.timer) this.pause(); else this.play(); }
  };
  Player.prototype.load = function (steps) { this.pause(); this.steps = steps; this.range.max = Math.max(0, steps.length - 1); this.go(0); };
  Player.prototype.go = function (i) {
    i = Math.max(0, Math.min(this.steps.length - 1, i)); this.i = i;
    this.range.value = i;
    this.count.textContent = "Step " + (i + 1) + " / " + this.steps.length;
    this.btn.first.disabled = this.btn.prev.disabled = i === 0;
    this.btn.next.disabled = this.btn.last.disabled = i >= this.steps.length - 1;
    if (this.onStep && this.steps.length) this.onStep(this.steps[i], i, this.steps);
  };
  Player.prototype.play = function () {
    var self = this;
    if (this.i >= this.steps.length - 1) this.go(0);
    this.btn.play.textContent = "⏸ Pause";
    var tick = function () {
      if (self.i >= self.steps.length - 1) { self.pause(); return; }
      self.go(self.i + 1);
      self.timer = setTimeout(tick, +self.speed.value);
    };
    this.timer = setTimeout(tick, 150);
  };
  Player.prototype.pause = function () {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.btn.play.textContent = "▶ Play";
  };

  /* A tiny player for live (non-precomputed) simulations: Step / Run / Pause / Reset + speed. */
  function Runner(container, o) {
    var self = this;
    this.timer = null; this.o = o;
    container.classList.add("player");
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Simulation controls");
    container.innerHTML =
      '<button class="btn small" data-a="step" aria-label="One step">Step ▶|</button>' +
      '<button class="btn small btn-primary" data-a="play">▶ Run</button>' +
      '<button class="btn small" data-a="reset" aria-label="Reset the run">↺ Reset</button>' +
      '<span class="count" aria-live="off"></span>' +
      '<label class="field inline">Speed <select data-a="speed" aria-label="Speed"><option value="600">slow</option><option value="250" selected>normal</option><option value="80">fast</option><option value="12">very fast</option></select></label>';
    this.btn = {};
    [].forEach.call(container.querySelectorAll("button"), function (b) {
      self.btn[b.getAttribute("data-a")] = b;
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-a");
        if (a === "step") { self.pause(); o.step(); }
        else if (a === "play") { if (self.timer) self.pause(); else self.play(); }
        else if (a === "reset") { self.pause(); o.reset(); }
      });
    });
    this.count = container.querySelector(".count");
    this.speed = container.querySelector("select");
  }
  Runner.prototype.play = function () {
    var self = this;
    this.btn.play.textContent = "⏸ Pause";
    var tick = function () {
      if (self.o.done && self.o.done()) { self.pause(); return; }
      self.o.step();
      self.timer = setTimeout(tick, +self.speed.value);
    };
    tick();
  };
  Runner.prototype.pause = function () {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.btn.play.textContent = "▶ Run";
  };

  /* ------------------------------------------------------------------ dragging */
  function svgPoint(el, ev) {
    var p = el.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
    var m = el.getScreenCTM();
    return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  /* Makes the element g draggable (onMove(x, y) in SVG units) and tappable (onTap(event)); also keyboard Enter/Space. */
  function draggable(svgEl, g, onMove, onTap) {
    g.addEventListener("pointerdown", function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      var moved = false, sx = ev.clientX, sy = ev.clientY, id = ev.pointerId;
      try { g.setPointerCapture(id); } catch (e) { /* ignore */ }
      function mv(e) {
        if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > 5) moved = true;
        if (moved && onMove) { var p = svgPoint(svgEl, e); onMove(p.x, p.y); }
      }
      function up(e) {
        g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); g.removeEventListener("pointercancel", up);
        if (!moved && onTap && e.type === "pointerup") onTap(e);
      }
      g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
    });
    g.addEventListener("keydown", function (ev) {
      if ((ev.key === "Enter" || ev.key === " ") && onTap) { ev.preventDefault(); onTap(ev); }
    });
  }

  /* ------------------------------------------------------------------ GraphView
     Draws an undirected graph. Build once with setGraph(), then call set() with per-node / per-edge classes and labels.
       o.onNodeTap(i, ev)   o.onEdgeTap(k, ev)   o.drag (default true)   o.r (node radius)   o.posFn(i) -> {x, y} for the drawn position */
  function GraphView(el, o) {
    this.svg = el; this.o = o || {}; this.R = this.o.r || 17;
    el.classList.add("gv");
    el.setAttribute("viewBox", "0 0 " + (this.o.w || 560) + " " + (this.o.h || 340));
  }
  GraphView.prototype.setGraph = function (pos, edges) {
    var self = this, s = this.svg;
    this.pos = pos.map(function (p) { return { x: p.x, y: p.y }; });
    this.edges = edges;
    s.innerHTML = "";
    this.gE = svg("g", null, s);
    this.gN = svg("g", null, s);
    this.eEls = edges.map(function (e, k) {
      var g = svg("g", { "class": "gv-e" }, self.gE);
      var o = { g: g };
      o.line = svg("line", { "class": "gv-line" }, g);
      o.hit = svg("line", { "class": "gv-hit" }, g);
      o.bg = svg("rect", { "class": "gv-lbg", rx: 4, visibility: "hidden" }, g);
      o.txt = svg("text", { "class": "gv-elab", "text-anchor": "middle", "dominant-baseline": "central" }, g);
      if (self.o.onEdgeTap) { o.hit.style.cursor = "pointer"; o.hit.addEventListener("click", function (ev) { self.o.onEdgeTap(k, ev); }); }
      return o;
    });
    this.nEls = pos.map(function (p, i) {
      var g = svg("g", { "class": "gv-n", tabindex: 0, role: "button", "aria-label": "Node " + (self.o.names ? self.o.names[i] : i) }, self.gN);
      var o = { g: g };
      o.c = svg("circle", { r: self.R }, g);
      o.name = svg("text", { "class": "gv-name", "text-anchor": "middle", "dominant-baseline": "central" }, g);
      o.name.textContent = self.o.names ? self.o.names[i] : String(i);
      o.sub = svg("text", { "class": "gv-sub", "text-anchor": "middle" }, g);
      if (self.o.drag !== false || self.o.onNodeTap) {
        draggable(s, g, self.o.drag === false ? null : function (x, y) {
          self.pos[i].x = Math.max(self.R, Math.min((self.o.w || 560) - self.R, x));
          self.pos[i].y = Math.max(self.R, Math.min((self.o.h || 340) - self.R, y));
          self.place();
          if (self.o.onMoved) self.o.onMoved(i);
        }, function (ev) { if (self.o.onNodeTap) self.o.onNodeTap(i, ev); });
        g.style.cursor = self.o.onNodeTap ? "pointer" : "grab";
      }
      return o;
    });
    this.place();
  };
  GraphView.prototype.dp = function (i) { return this.o.posFn ? this.o.posFn(i) : this.pos[i]; };
  GraphView.prototype.place = function () {
    var self = this, R = this.R;
    this.nEls.forEach(function (o, i) {
      var p = self.dp(i);
      o.g.setAttribute("transform", "translate(" + p.x + " " + p.y + ")");
      o.c.setAttribute("r", self.rOf ? self.rOf(i) : R);
      o.sub.setAttribute("y", (self.rOf ? self.rOf(i) : R) + 13);
    });
    this.edges.forEach(function (e, k) {
      var a = self.dp(e[0]), b = self.dp(e[1]), o = self.eEls[k];
      [o.line, o.hit].forEach(function (l) { l.setAttribute("x1", a.x); l.setAttribute("y1", a.y); l.setAttribute("x2", b.x); l.setAttribute("y2", b.y); });
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      o.txt.setAttribute("x", mx); o.txt.setAttribute("y", my);
      if (o.txt.textContent) {
        var w = o.txt.textContent.length * 7.2 + 8;
        o.bg.setAttribute("x", mx - w / 2); o.bg.setAttribute("y", my - 9); o.bg.setAttribute("width", w); o.bg.setAttribute("height", 18);
        o.bg.setAttribute("visibility", "visible");
      } else o.bg.setAttribute("visibility", "hidden");
    });
  };
  /* st: {nodeCls:[...], nodeSub:[...], nodeName:[...], edgeCls:[...], edgeLab:[...], nodeR:[...]} */
  GraphView.prototype.set = function (st) {
    var self = this;
    this.rOf = st.nodeR ? function (i) { return st.nodeR[i]; } : null;
    this.nEls.forEach(function (o, i) {
      o.g.setAttribute("class", "gv-n " + ((st.nodeCls && st.nodeCls[i]) || ""));
      o.sub.textContent = (st.nodeSub && st.nodeSub[i]) || "";
      if (st.nodeName && st.nodeName[i] !== undefined) o.name.textContent = st.nodeName[i];
    });
    this.edges.forEach(function (e, k) {
      var o = self.eEls[k];
      o.g.setAttribute("class", "gv-e " + ((st.edgeCls && st.edgeCls[k]) || ""));
      o.txt.textContent = (st.edgeLab && st.edgeLab[k]) || "";
    });
    this.place();
  };

  /* ------------------------------------------------------------------ small charts */
  /* Histogram of integer values: bins = [{x, n, cls}], drawn into svg el with a fixed viewBox. */
  function histogram(el, bins, o) {
    o = o || {};
    var W = 700, H = o.h || 190, L = 40, Rm = 12, T = 12, B = 34;
    el.setAttribute("viewBox", "0 0 " + W + " " + H);
    el.innerHTML = "";
    if (!bins.length) { svg("text", { x: W / 2, y: H / 2, "text-anchor": "middle", "class": "ch-t" }, el).textContent = o.empty || "No data yet"; return; }
    var maxN = Math.max.apply(null, bins.map(function (b) { return b.n; })) || 1;
    var bw = (W - L - Rm) / bins.length, i;
    svg("line", { x1: L, y1: H - B, x2: W - Rm, y2: H - B, "class": "ch-axis" }, el);
    svg("line", { x1: L, y1: T, x2: L, y2: H - B, "class": "ch-axis" }, el);
    svg("text", { x: L - 6, y: T + 8, "text-anchor": "end", "class": "ch-t" }, el).textContent = maxN;
    svg("text", { x: L - 6, y: H - B, "text-anchor": "end", "class": "ch-t" }, el).textContent = 0;
    var step = Math.ceil(bins.length / 10);
    bins.forEach(function (b, i) {
      var h = (H - B - T) * b.n / maxN;
      var r = svg("rect", { x: L + i * bw + 1, y: H - B - h, width: Math.max(1, bw - 2), height: h, "class": "ch-bar " + (b.cls || "") }, el);
      svg("title", null, r).textContent = (b.label !== undefined ? b.label : b.x) + ": " + b.n;
      if (i % step === 0) svg("text", { x: L + i * bw + bw / 2, y: H - B + 15, "text-anchor": "middle", "class": "ch-t" }, el).textContent = b.label !== undefined ? b.label : b.x;
    });
    (o.marks || []).forEach(function (m) {
      var x = L + (W - L - Rm) * m.pos;
      svg("line", { x1: x, y1: T, x2: x, y2: H - B, "class": "ch-mark " + (m.cls || "") }, el);
      svg("text", { x: Math.min(W - 4, Math.max(4, x)), y: T + (m.dy || 0) + 8, "text-anchor": m.pos > 0.7 ? "end" : "start", "class": "ch-t ch-mt " + (m.cls || "") }, el).textContent = (m.pos > 0.7 ? "" : " ") + m.label + (m.pos > 0.7 ? " " : "");
    });
    if (o.xlabel) svg("text", { x: (L + W - Rm) / 2, y: H - 3, "text-anchor": "middle", "class": "ch-t" }, el).textContent = o.xlabel;
  }

  /* Line plot. series = [{pts:[y...], cls}], hlines = [{y, label, cls}] */
  function linePlot(el, series, o) {
    o = o || {};
    var W = 700, H = o.h || 190, L = 44, Rm = 12, T = 12, B = 26;
    el.setAttribute("viewBox", "0 0 " + W + " " + H);
    el.innerHTML = "";
    var all = [], n = 0;
    series.forEach(function (s) { s.pts.forEach(function (v) { all.push(v); }); n = Math.max(n, s.pts.length); });
    (o.hlines || []).forEach(function (h) { all.push(h.y); });
    if (!all.length) { svg("text", { x: W / 2, y: H / 2, "text-anchor": "middle", "class": "ch-t" }, el).textContent = o.empty || "No data yet"; return; }
    var lo = o.ymin !== undefined ? o.ymin : Math.min.apply(null, all), hi = o.ymax !== undefined ? o.ymax : Math.max.apply(null, all);
    if (hi === lo) { hi += 1; lo -= 1; }
    var xmax = Math.max(o.xmax || 0, n - 1, 1);
    function X(i) { return L + (W - L - Rm) * i / xmax; }
    function Y(v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); }
    svg("line", { x1: L, y1: H - B, x2: W - Rm, y2: H - B, "class": "ch-axis" }, el);
    svg("line", { x1: L, y1: T, x2: L, y2: H - B, "class": "ch-axis" }, el);
    svg("text", { x: L - 6, y: T + 8, "text-anchor": "end", "class": "ch-t" }, el).textContent = fmt(hi, 1);
    svg("text", { x: L - 6, y: H - B, "text-anchor": "end", "class": "ch-t" }, el).textContent = fmt(lo, 1);
    svg("text", { x: W - Rm, y: H - 6, "text-anchor": "end", "class": "ch-t" }, el).textContent = o.xlabel || "";
    (o.hlines || []).forEach(function (h) {
      svg("line", { x1: L, y1: Y(h.y), x2: W - Rm, y2: Y(h.y), "class": "ch-h " + (h.cls || "") }, el);
      svg("text", { x: W - Rm - 2, y: Y(h.y) - 4, "text-anchor": "end", "class": "ch-t ch-mt " + (h.cls || "") }, el).textContent = h.label;
    });
    series.forEach(function (s) {
      if (!s.pts.length) return;
      var d = s.pts.map(function (v, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }).join(" ");
      svg("path", { d: d, "class": "ch-line " + (s.cls || "") }, el);
    });
  }

  root.ADViz = { svg: svg, $: $, counters: counters, esc: esc, fmt: fmt, rng: rng, newSeed: newSeed, Player: Player, Runner: Runner,
    draggable: draggable, svgPoint: svgPoint, GraphView: GraphView, histogram: histogram, linePlot: linePlot };
})(typeof window !== "undefined" ? window : globalThis);
