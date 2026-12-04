/* Greedy Algorithms II: Dijkstra, Prim and Kruskal, clustering, Huffman codes. Algorithms live in greedy-algo.js. */
(function () {
  "use strict";
  var GA = window.GreedyAlgo, NS = "http://www.w3.org/2000/svg", LET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", R = 18, INF = Infinity;

  /* ------------------------------------------------------------------ helpers */
  function $(id) { return document.getElementById(id); }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function fillSelect(sel, items) {
    sel.innerHTML = "";
    items.forEach(function (it) { var o = document.createElement("option"); o.value = it.id; o.textContent = it.name; sel.appendChild(o); });
  }
  function counters(el, items) {
    el.innerHTML = items.map(function (c) { return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>"; }).join("");
  }
  function setNarr(el, kind, html) { el.className = "narr k-" + kind; el.innerHTML = html; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function pt(svgEl, ev) {
    var p = svgEl.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
    var m = svgEl.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  function nname(G, i) { return (G.names && G.names[i]) || LET[i] || ("n" + i); }
  function dtxt(d) { return d === INF ? "∞" : String(d); }

  function Player(container, onStep) {
    var self = this;
    this.steps = []; this.i = 0; this.timer = null; this.onStep = onStep;
    container.classList.add("player");
    container.setAttribute("tabindex", "0");
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Step controls. Arrow keys step, space plays.");
    container.innerHTML =
      '<button class="btn small" data-a="first" title="First step" aria-label="First step">⏮</button>' +
      '<button class="btn small" data-a="prev" title="Previous (←)" aria-label="Previous step">◀</button>' +
      '<button class="btn small btn-primary" data-a="play" title="Play / pause (space)">▶ Play</button>' +
      '<button class="btn small" data-a="next" title="Next (→)" aria-label="Next step">▶|</button>' +
      '<button class="btn small" data-a="last" title="Run to the end" aria-label="Run to the end">⏭</button>' +
      '<input type="range" min="0" max="0" value="0" aria-label="Step" />' +
      '<span class="count" aria-live="off"></span>' +
      '<label class="field inline">Speed <select data-a="speed" aria-label="Speed"><option value="1500">slow</option><option value="900" selected>normal</option><option value="400">fast</option><option value="100">very fast</option></select></label>';
    this.btn = {};
    [].forEach.call(container.querySelectorAll("button"), function (b) { self.btn[b.getAttribute("data-a")] = b; b.addEventListener("click", function () { self.act(b.getAttribute("data-a")); }); });
    this.range = container.querySelector("input[type=range]");
    this.count = container.querySelector(".count");
    this.speed = container.querySelector("select");
    this.range.addEventListener("input", function () { self.pause(); self.go(+self.range.value); });
    container.addEventListener("keydown", function (ev) {
      if (ev.target.tagName === "SELECT" || ev.target.tagName === "INPUT") return;
      if (ev.key === "ArrowRight") { ev.preventDefault(); self.act("next"); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); self.act("prev"); }
      else if (ev.key === " " && ev.target.tagName !== "BUTTON") { ev.preventDefault(); self.act("play"); }
    });
  }
  Player.prototype.act = function (a) {
    if (a === "first") { this.pause(); this.go(0); }
    else if (a === "prev") { this.pause(); this.go(this.i - 1); }
    else if (a === "next") { this.pause(); this.go(this.i + 1); }
    else if (a === "last") { this.pause(); this.go(this.steps.length - 1); }
    else if (a === "play") { if (this.timer) this.pause(); else this.play(); }
  };
  Player.prototype.load = function (steps, keep) { this.pause(); this.steps = steps; this.range.max = Math.max(0, steps.length - 1); this.go(keep ? this.i : 0); };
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
    this.timer = null; this.btn.play.textContent = "▶ Play";
  };

  /* ------------------------------------------------------------------ graph drawing */
  /* G = {n, pos: [{x, y}], names?, edges: [{u, v, w}], directed}. Nodes can be dragged. */
  function GraphView(el, o) {
    this.el = el; this.o = o || {}; this.W = 600; this.H = 380; this.key = ""; this.st = {};
    el.classList.add("gv");
    el.setAttribute("viewBox", "0 0 " + this.W + " " + this.H);
  }
  GraphView.prototype.build = function () {
    var self = this, G = this.o.graph(), el = this.el;
    this.key = G.n + ":" + G.edges.length + ":" + G.directed;
    el.innerHTML = "";
    this.gHalo = svg("g", null, el); this.gE = svg("g", null, el); this.gN = svg("g", null, el);
    this.halo = []; this.es = []; this.ns = [];
    var i;
    for (i = 0; i < G.n; i++) this.halo.push(svg("circle", { r: 30, "class": "gv-halo" }, this.gHalo));
    G.edges.forEach(function (e, k) {
      var g = svg("g", { "class": "gv-e" }, self.gE), o = { g: g };
      o.line = svg("line", { "class": "gv-line" }, g);
      o.head = svg("polygon", { "class": "gv-head" }, g);
      o.lbg = svg("rect", { rx: 4, "class": "gv-lbg" }, g);
      o.txt = svg("text", { "text-anchor": "middle", "class": "gv-w" }, g);
      o.hit = svg("line", { "class": "gv-hit" }, g);
      o.hit.addEventListener("click", function () { if (self.o.onEdgeClick) self.o.onEdgeClick(k); });
      self.es.push(o);
    });
    G.pos.slice(0, G.n).forEach(function (p, k) {
      var g = svg("g", { "class": "gv-n", "data-k": k }, self.gN), o = { g: g };
      o.c = svg("circle", { r: R }, g);
      o.t = svg("text", { "text-anchor": "middle", dy: "0.35em", "class": "gv-name" }, g);
      o.b = svg("text", { "text-anchor": "middle", "class": "gv-badge", y: -R - 6 }, g);
      var down = null;
      g.addEventListener("pointerdown", function (ev) { down = { x: ev.clientX, y: ev.clientY, moved: false }; g.setPointerCapture(ev.pointerId); ev.preventDefault(); });
      g.addEventListener("pointermove", function (ev) {
        if (!down) return;
        if (Math.abs(ev.clientX - down.x) + Math.abs(ev.clientY - down.y) > 4) down.moved = true;
        if (!down.moved) return;
        var q = pt(el, ev), G2 = self.o.graph();
        G2.pos[k].x = clamp(q.x, R + 2, self.W - R - 2); G2.pos[k].y = clamp(q.y, R + 14, self.H - R - 2);
        if (self.o.onMove) self.o.onMove(); else self.draw(self.st);
      });
      g.addEventListener("pointerup", function () { if (down && !down.moved && self.o.onNodeClick) self.o.onNodeClick(k); down = null; });
      g.addEventListener("pointercancel", function () { down = null; });
      g.addEventListener("keydown", function (ev) {
        var G2 = self.o.graph(), d = 12, moved = false;
        if (ev.key === "Enter" || ev.key === " ") { if (self.o.onNodeClick) { ev.preventDefault(); self.o.onNodeClick(k); } return; }
        if (ev.key === "ArrowLeft") { G2.pos[k].x -= d; moved = true; } else if (ev.key === "ArrowRight") { G2.pos[k].x += d; moved = true; }
        else if (ev.key === "ArrowUp") { G2.pos[k].y -= d; moved = true; } else if (ev.key === "ArrowDown") { G2.pos[k].y += d; moved = true; }
        if (moved) { ev.preventDefault(); G2.pos[k].x = clamp(G2.pos[k].x, R + 2, self.W - R - 2); G2.pos[k].y = clamp(G2.pos[k].y, R + 14, self.H - R - 2); if (self.o.onMove) self.o.onMove(); else self.draw(self.st); }
      });
      g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
      self.ns.push(o);
    });
  };
  function unit(dx, dy) { var l = Math.sqrt(dx * dx + dy * dy) || 1; return [dx / l, dy / l]; }
  function head(x, y, dx, dy) {
    var s = 11, px = -dy, py = dx;
    return x + "," + y + " " + (x - dx * s + px * s * 0.5) + "," + (y - dy * s + py * s * 0.5) + " " + (x - dx * s - px * s * 0.5) + "," + (y - dy * s - py * s * 0.5);
  }
  /* st: {eCls: {k: "classes"}, nCls: {i: ""}, badge: {i: "text"}, region: {i: true}, eLabel: {k: text}} */
  GraphView.prototype.draw = function (st) {
    st = st || {}; this.st = st;
    var G = this.o.graph(), self = this;
    if (this.key !== G.n + ":" + G.edges.length + ":" + G.directed) this.build();
    var has = {};
    if (G.directed) G.edges.forEach(function (e) { has[e.u + ">" + e.v] = true; });
    this.halo.forEach(function (h, i) {
      h.setAttribute("cx", G.pos[i].x); h.setAttribute("cy", G.pos[i].y);
      h.style.display = st.region && st.region[i] ? "" : "none";
    });
    G.edges.forEach(function (e, k) {
      var o = self.es[k], a = G.pos[e.u], b = G.pos[e.v], d = unit(b.x - a.x, b.y - a.y), off = 0;
      if (G.directed && has[e.v + ">" + e.u]) off = 7;
      var nx = -d[1] * off, ny = d[0] * off;
      var x1 = a.x + nx + d[0] * R, y1 = a.y + ny + d[1] * R, x2 = b.x + nx - d[0] * (R + (G.directed ? 2 : 0)), y2 = b.y + ny - d[1] * (R + (G.directed ? 2 : 0));
      [o.line, o.hit].forEach(function (l) { l.setAttribute("x1", x1); l.setAttribute("y1", y1); l.setAttribute("x2", x2); l.setAttribute("y2", y2); });
      o.head.setAttribute("points", G.directed ? head(x2 + d[0] * 2, y2 + d[1] * 2, d[0], d[1]) : "");
      var lp = G.directed ? 0.45 : 0.5, mx = x1 + (x2 - x1) * lp, my = y1 + (y2 - y1) * lp;
      var label = st.eLabel && st.eLabel[k] !== undefined ? st.eLabel[k] : String(e.w);
      o.txt.textContent = label; o.txt.setAttribute("x", mx); o.txt.setAttribute("y", my + 4);
      var w = Math.max(22, label.length * 7.4 + 8);
      o.lbg.setAttribute("x", mx - w / 2); o.lbg.setAttribute("y", my - 9); o.lbg.setAttribute("width", w); o.lbg.setAttribute("height", 18);
      o.g.setAttribute("class", "gv-e " + ((st.eCls && st.eCls[k]) || "") + (self.o.onEdgeClick ? " clickable" : ""));
    });
    G.pos.slice(0, G.n).forEach(function (p, k) {
      var o = self.ns[k];
      o.g.setAttribute("transform", "translate(" + p.x + "," + p.y + ")");
      o.t.textContent = nname(G, k);
      o.b.textContent = st.badge && st.badge[k] !== undefined ? st.badge[k] : "";
      o.g.setAttribute("class", "gv-n " + ((st.nCls && st.nCls[k]) || "") + (self.o.onNodeClick ? " clickable" : ""));
      o.g.setAttribute("aria-label", "Node " + nname(G, k) + (st.badge && st.badge[k] ? ", label " + st.badge[k] : "") + ". Arrow keys move it.");
    });
  };

  /* editable edge list + add forms (keyboard friendly), shared by the Dijkstra and MST sections */
  function EdgeEditor(el, o) {
    var self = this; this.el = el; this.o = o;
    el.innerHTML = '<div class="row ee-add"><span class="small-text muted">Add an edge:</span>' +
      '<label class="field inline"><span class="sr-only">From</span><select class="ee-from" aria-label="From node"></select></label>' +
      '<span aria-hidden="true">' + (o.directed ? "→" : "–") + '</span>' +
      '<label class="field inline"><span class="sr-only">To</span><select class="ee-to" aria-label="To node"></select></label>' +
      '<label class="field inline">weight <input type="number" class="ee-w" min="1" max="99" value="5" aria-label="Weight of new edge"></label>' +
      '<button class="btn small ee-addb" type="button">Add edge</button>' +
      '<button class="btn small ee-addn" type="button">+ Node</button><button class="btn small ee-deln" type="button">− Node</button></div>' +
      '<div class="table-scroll"><table class="sb ee-tab"></table></div><p class="small-text muted ee-msg" aria-live="polite"></p>';
    this.from = el.querySelector(".ee-from"); this.to = el.querySelector(".ee-to"); this.w = el.querySelector(".ee-w"); this.msg = el.querySelector(".ee-msg");
    el.querySelector(".ee-addb").addEventListener("click", function () {
      var G = o.graph(), u = +self.from.value, v = +self.to.value, w = clamp(Math.round(+self.w.value) || 1, 1, 99);
      if (u === v) { self.msg.textContent = "An edge needs two different nodes."; return; }
      var dup = G.edges.some(function (e) { return G.directed ? e.u === u && e.v === v : (e.u === u && e.v === v) || (e.u === v && e.v === u); });
      if (dup) { self.msg.textContent = "That edge already exists: change its weight in the table instead."; return; }
      G.edges.push({ u: u, v: v, w: w }); self.msg.textContent = ""; o.onChange(true);
    });
    el.querySelector(".ee-addn").addEventListener("click", function () {
      var G = o.graph();
      if (G.n >= 10) { self.msg.textContent = "At most 10 nodes."; return; }
      var best = null, tries = 60, p;
      while (tries--) {
        p = { x: rint(40, 560), y: rint(50, 340) };
        if (G.pos.slice(0, G.n).every(function (q) { return Math.hypot(q.x - p.x, q.y - p.y) > 70; })) { best = p; break; }
      }
      G.pos[G.n] = best || { x: rint(40, 560), y: rint(50, 340) }; G.n++; self.msg.textContent = ""; o.onChange(true);
    });
    el.querySelector(".ee-deln").addEventListener("click", function () {
      var G = o.graph();
      if (G.n <= 2) { self.msg.textContent = "Keep at least two nodes."; return; }
      G.n--; G.pos.length = G.n; G.edges = G.edges.filter(function (e) { return e.u < G.n && e.v < G.n; });
      if (G.names) G.names.length = G.n;
      self.msg.textContent = ""; o.onChange(true);
    });
  }
  EdgeEditor.prototype.refresh = function () {
    var self = this, G = this.o.graph(), tab = this.el.querySelector(".ee-tab"), html = "<thead><tr><th>Edge</th><th>Weight</th><th><span class=\"sr-only\">Remove</span></th></tr></thead><tbody>";
    [this.from, this.to].forEach(function (sel, k) {
      var old = sel.value;
      sel.innerHTML = G.pos.slice(0, G.n).map(function (_, i) { return "<option value=\"" + i + "\">" + nname(G, i) + "</option>"; }).join("");
      sel.value = old && +old < G.n ? old : (k === 0 ? "0" : "1");
    });
    G.edges.forEach(function (e, k) {
      html += "<tr><td>" + nname(G, e.u) + (G.directed ? " → " : " – ") + nname(G, e.v) + "</td><td><input type=\"number\" min=\"1\" max=\"99\" value=\"" + e.w + "\" data-k=\"" + k + "\" aria-label=\"Weight of edge " + nname(G, e.u) + (G.directed ? " to " : " and ") + nname(G, e.v) + "\"></td><td><button class=\"btn small\" data-rm=\"" + k + "\" type=\"button\" aria-label=\"Remove edge " + nname(G, e.u) + " " + nname(G, e.v) + "\">×</button></td></tr>";
    });
    tab.innerHTML = html + "</tbody>";
    [].forEach.call(tab.querySelectorAll("input"), function (inp) {
      inp.addEventListener("change", function () { G.edges[+inp.getAttribute("data-k")].w = clamp(Math.round(+inp.value) || 1, 1, 99); self.o.onChange(false); });
    });
    [].forEach.call(tab.querySelectorAll("[data-rm]"), function (b) {
      b.addEventListener("click", function () { G.edges.splice(+b.getAttribute("data-rm"), 1); self.o.onChange(true); });
    });
  };

  function jitterPos(n, cols) {
    var rows = Math.ceil(n / cols), out = [], i;
    for (i = 0; i < n; i++) out.push({ x: 70 + (i % cols) * (460 / Math.max(1, cols - 1)) + rint(-18, 18), y: 80 + Math.floor(i / cols) * (230 / Math.max(1, rows - 1)) + rint(-18, 18) });
    return out;
  }
  function randomGraph(n, directed, extra, weights) {
    var G = { n: n, pos: jitterPos(n, 4), edges: [], directed: directed }, i, seen = {}, pool = [];
    function add(u, v) {
      var key = directed ? u + ">" + v : Math.min(u, v) + "-" + Math.max(u, v);
      if (u === v || seen[key]) return false;
      seen[key] = true; G.edges.push({ u: u, v: v, w: weights ? weights.pop() : rint(1, 12) }); return true;
    }
    if (weights) for (i = 1; i <= 40; i++) pool.push(i);
    if (weights) { weights = pool.sort(function () { return Math.random() - 0.5; }); }
    for (i = 1; i < n; i++) add(rint(0, i - 1), i);
    while (extra-- > 0) add(rint(0, n - 1), rint(0, n - 1));
    return G;
  }

  /* ================================================================== 1. Dijkstra */
  var DIJ_PRESETS = [
    { id: "lecture", name: "Directed example (7 nodes)", desc: "Directed edges with lengths. Watch the labels of a, c and d improve as better routes are discovered.",
      make: function () { return { n: 7, names: ["s", "a", "b", "c", "d", "e", "t"], directed: true,
        pos: [{ x: 50, y: 190 }, { x: 190, y: 80 }, { x: 190, y: 300 }, { x: 340, y: 90 }, { x: 340, y: 290 }, { x: 470, y: 150 }, { x: 550, y: 250 }],
        edges: [{ u: 0, v: 1, w: 7 }, { u: 0, v: 2, w: 2 }, { u: 2, v: 1, w: 3 }, { u: 1, v: 3, w: 6 }, { u: 2, v: 4, w: 8 }, { u: 1, v: 4, w: 4 }, { u: 4, v: 3, w: 1 }, { u: 3, v: 5, w: 3 }, { u: 5, v: 6, w: 2 }, { u: 4, v: 6, w: 5 }] }; } },
    { id: "roads", name: "Undirected road map (8 towns)", desc: "Roads work in both directions. The shortest route from A to a far town can look very different from the fewest-roads route.",
      make: function () { return { n: 8, directed: false,
        pos: [{ x: 50, y: 190 }, { x: 160, y: 70 }, { x: 160, y: 310 }, { x: 290, y: 190 }, { x: 330, y: 60 }, { x: 330, y: 320 }, { x: 470, y: 130 }, { x: 540, y: 270 }],
        edges: [{ u: 0, v: 1, w: 4 }, { u: 0, v: 2, w: 3 }, { u: 1, v: 3, w: 5 }, { u: 2, v: 3, w: 2 }, { u: 1, v: 4, w: 9 }, { u: 3, v: 4, w: 6 }, { u: 3, v: 5, w: 7 }, { u: 2, v: 5, w: 11 }, { u: 4, v: 6, w: 3 }, { u: 5, v: 7, w: 4 }, { u: 6, v: 7, w: 8 }, { u: 3, v: 6, w: 10 }] }; } },
    { id: "detour", name: "A direct edge that loses", desc: "The edge s → t looks short (one hop) but the detour is cheaper. Dijkstra never trusts a label until the node is extracted.",
      make: function () { return { n: 5, names: ["s", "a", "b", "c", "t"], directed: true,
        pos: [{ x: 60, y: 190 }, { x: 200, y: 80 }, { x: 330, y: 80 }, { x: 330, y: 300 }, { x: 520, y: 190 }],
        edges: [{ u: 0, v: 4, w: 14 }, { u: 0, v: 1, w: 3 }, { u: 1, v: 2, w: 2 }, { u: 2, v: 4, w: 4 }, { u: 0, v: 3, w: 9 }, { u: 3, v: 4, w: 3 }] }; } },
    { id: "random", name: "Random directed graph", desc: "A random graph with 7 nodes.", make: function () { return randomGraph(7, true, 6); } },
    { id: "randomu", name: "Random undirected graph", desc: "A random undirected graph with 8 nodes.", make: function () { return randomGraph(8, false, 5); } }
  ];

  function initDijkstra() {
    var G, src = 0, res, predictOn = false, score = { ok: 0, n: 0 }, player = new Player($("d-player"), onStep);
    var view = new GraphView($("d-svg"), { graph: function () { return G; }, onMove: function () { player.go(player.i); }, onNodeClick: onClickNode });
    var editor = new EdgeEditor($("d-edit"), { graph: function () { return G; }, directed: true, onChange: function (structural) { customize(); if (structural) fixSrc(); recompute(!structural); } });
    fillSelect($("d-pre"), DIJ_PRESETS.concat([{ id: "custom", name: "Your own graph (edited)" }]));
    function customize() { $("d-pre").value = "custom"; $("d-desc").textContent = "Your own graph: drag nodes, change weights in the table, add edges or nodes."; }
    function fixSrc() { if (src >= G.n) src = 0; srcSel(); }
    function srcSel() {
      var s = $("d-src"); s.innerHTML = G.pos.slice(0, G.n).map(function (_, i) { return "<option value=\"" + i + "\">" + nname(G, i) + "</option>"; }).join(""); s.value = src;
    }
    function load(id) {
      var p = DIJ_PRESETS.filter(function (x) { return x.id === id; })[0];
      G = p.make(); src = 0; $("d-desc").textContent = p.desc; srcSel(); score = { ok: 0, n: 0 }; recompute();
    }
    function recompute(keep) {
      res = GA.dijkstra(G, src);
      editor.refresh(); $("d-edit").querySelector(".ee-add span[aria-hidden]").textContent = G.directed ? "→" : "–";
      player.load(res.steps, keep);
    }
    function nextExtract(i) {
      for (var k = i + 1; k < res.steps.length; k++) if (res.steps[k].kind === "extract") return k;
      return -1;
    }
    function onClickNode(k) {
      if (!predictOn) return;
      var ni = nextExtract(player.i);
      if (ni < 0) { $("d-pred-out").textContent = "Nothing left to extract: the run is finished."; return; }
      var u = res.steps[ni].u, prev = res.steps[player.i];
      score.n++;
      var ok = k === u; if (ok) score.ok++;
      var q = prev.pq.map(function (x) { return nname(G, x.v) + "=" + x.key; }).join(", ");
      $("d-pred-out").innerHTML = (ok ? "✓ Right: " : "✗ Not " + nname(G, k) + ": ") + "the next node extracted is <b>" + nname(G, u) + "</b>, the one with the smallest label in the queue (" + esc(q) + ").";
      player.pause(); player.go(ni);
    }
    function onStep(st, idx) {
      var N = G.n, nCls = {}, eCls = {}, badge = {}, i, region = {};
      for (i = 0; i < N; i++) {
        nCls[i] = st.done[i] ? "done" : ""; badge[i] = dtxt(st.dist[i]);
        if (st.done[i]) region[i] = true;
        if (st.predE[i] >= 0) eCls[st.predE[i]] = "tree";
      }
      if (st.kind === "extract") nCls[st.u] += " cur";
      if (st.kind === "relax") {
        nCls[st.u] += " cur"; nCls[st.v] += " tgt"; eCls[st.e] = (st.improved ? "hot imp" : "hot");
      }
      view.draw({ nCls: nCls, eCls: eCls, badge: badge, region: region });
      var html, kind = "advance", s0 = nname(G, src);
      if (st.kind === "init") html = "<b>Start.</b> Every node gets the label d = ∞ (no route known), except the source <b>" + s0 + "</b> with d = 0. We keep a set <b>S</b> of explored nodes whose labels are final (shaded). Repeat: take the unexplored node with the <b>smallest label</b>, add it to S, then check each edge leaving it for a better route. Press ▶|.";
      else if (st.kind === "extract") {
        kind = "find";
        html = "<b>Extract-min:</b> among the nodes not in S, <b>" + nname(G, st.u) + "</b> has the smallest label (" + dtxt(st.dist[st.u]) + "). Add it to S. <i>Why is its label final?</i> Any other route to it must leave S through some edge into a node whose label is already at least as big, and lengths are not negative, so it cannot be shorter.";
      } else if (st.kind === "relax") {
        var w = G.edges[st.e].w;
        html = "<b>Relax edge " + nname(G, st.u) + (G.directed ? " → " : " – ") + nname(G, st.v) + "</b> (length " + w + "): the route through " + nname(G, st.u) + " costs " + dtxt(st.dist[st.u]) + " + " + w + " = <b>" + st.cand + "</b>. " +
          (st.improved ? "That beats the current label " + dtxt(st.old) + ", so <span class=\"hl\">set d(" + nname(G, st.v) + ") = " + st.cand + "</span> and remember the route came via " + nname(G, st.u) + (st.old < INF ? " (a <b>decrease-key</b> in the priority queue)." : " (the node enters the priority queue).") :
            (st.settled ? nname(G, st.v) + " is already in S: its label is final." : "It does not beat the current label " + dtxt(st.old) + ", so nothing changes."));
        kind = st.improved ? "augment" : "retreat";
      } else {
        kind = "done";
        var bf = GA.bellmanFord(G, src), same = bf.every(function (d, i) { return d === res.dist[i]; });
        var unreached = res.dist.map(function (d, i) { return d === INF ? nname(G, i) : null; }).filter(Boolean);
        html = "<b>Done.</b> The green edges form the <b>shortest-path tree</b>: follow them back from any node to " + s0 + " to read its shortest route. " + (unreached.length ? "Unreachable from " + s0 + ": " + unreached.join(", ") + " (label ∞). " : "") + "An independent check with Bellman–Ford gives " + (same ? "the same distances ✓." : "different distances ✗ (this should never happen).");
      }
      setNarr($("d-narr"), kind, html);
      var rows = "<thead><tr><th>Node</th><th class=\"num\">Label d</th><th>Via</th><th>State</th></tr></thead><tbody>";
      var order = []; for (i = 0; i < N; i++) order.push(i);
      order.sort(function (a, b) { return (st.done[b] ? 0 : 1) - (st.done[a] ? 0 : 1) || st.dist[a] - st.dist[b] || a - b; });
      var qpos = {}; st.pq.forEach(function (x, k) { qpos[x.v] = k; });
      order.forEach(function (v) {
        var e = st.predE[v], via = e >= 0 ? nname(G, G.edges[e].u === v ? G.edges[e].v : G.edges[e].u) : "–", state;
        if (st.done[v]) state = "<span class=\"ok-t\">explored (in S)</span>";
        else if (qpos[v] !== undefined) state = "in queue" + (qpos[v] === 0 ? " <b>(min)</b>" : "");
        else state = "<span class=\"muted\">not reached yet</span>";
        rows += "<tr class=\"" + (st.u === v && st.kind === "extract" ? "cur" : "") + "\"><td><b>" + nname(G, v) + "</b></td><td class=\"num\">" + dtxt(st.dist[v]) + "</td><td>" + via + "</td><td>" + state + "</td></tr>";
      });
      $("d-tab").innerHTML = rows + "</tbody>";
      $("d-pq").innerHTML = st.pq.length ? st.pq.map(function (x, k) { return "<span class=\"gchip" + (k === 0 ? " first" : "") + "\">" + nname(G, x.v) + " : " + x.key + "</span>"; }).join("") : "<span class=\"muted small-text\">empty</span>";
      counters($("d-cnt"), [["Extract-mins", st.cnt.extract], ["Edges relaxed", st.cnt.relax], ["Decrease-keys", st.cnt.decrease], ["Explored", st.done.filter(Boolean).length + "/" + N, st.done.every(Boolean) ? "good" : ""], ["Predictions right", score.n ? score.ok + "/" + score.n : "–"]]);
    }
    $("d-pre").addEventListener("change", function () { if (this.value !== "custom") load(this.value); });
    $("d-src").addEventListener("change", function () { src = +this.value; recompute(); });
    $("d-pred").addEventListener("click", function () {
      predictOn = !predictOn; this.setAttribute("aria-pressed", predictOn); this.classList.toggle("btn-primary", predictOn);
      $("d-pred-out").textContent = predictOn ? "Prediction mode: click the node you think will be extracted next (from the current step), then see whether you were right." : "";
    });
    load("lecture");
  }

  /* ================================================================== 2. MST */
  var MST_PRESETS = [
    { id: "lecture", name: "Example graph (8 nodes, distinct weights)", desc: "A graph with distinct weights, so the minimum spanning tree is unique. Prim and Kruskal build it in different orders.",
      make: function () { return { n: 8, directed: false,
        pos: [{ x: 60, y: 90 }, { x: 200, y: 50 }, { x: 350, y: 70 }, { x: 520, y: 100 }, { x: 80, y: 280 }, { x: 230, y: 230 }, { x: 380, y: 300 }, { x: 530, y: 270 }],
        edges: [{ u: 0, v: 1, w: 6 }, { u: 0, v: 4, w: 9 }, { u: 1, v: 2, w: 5 }, { u: 1, v: 5, w: 14 }, { u: 2, v: 3, w: 15 }, { u: 2, v: 5, w: 10 }, { u: 2, v: 6, w: 7 }, { u: 3, v: 6, w: 8 }, { u: 3, v: 7, w: 11 }, { u: 4, v: 5, w: 3 }, { u: 5, v: 6, w: 4 }, { u: 6, v: 7, w: 2 }, { u: 0, v: 5, w: 12 }] }; } },
    { id: "ties", name: "Many equal weights (ties)", desc: "With ties there can be several different MSTs, but all have the same total weight. Ties are broken by the order the edges were created.",
      make: function () { return { n: 6, directed: false,
        pos: [{ x: 80, y: 90 }, { x: 260, y: 60 }, { x: 460, y: 90 }, { x: 80, y: 290 }, { x: 280, y: 320 }, { x: 480, y: 290 }],
        edges: [{ u: 0, v: 1, w: 3 }, { u: 1, v: 2, w: 3 }, { u: 0, v: 3, w: 3 }, { u: 1, v: 4, w: 3 }, { u: 2, v: 5, w: 3 }, { u: 3, v: 4, w: 5 }, { u: 4, v: 5, w: 3 }, { u: 0, v: 4, w: 5 }, { u: 1, v: 5, w: 5 }] }; } },
    { id: "random", name: "Random connected graph", desc: "A random connected graph with 8 nodes and distinct weights.", make: function () { return randomGraph(8, false, 5, []); } }
  ];

  function initMST() {
    var G, start = 0, P, K, accIdx, rounds, mode = "cut", predictOn = false, score = { ok: 0, n: 0 }, curStep = null;
    var player = new Player($("m-player"), onStep);
    function redraw() { player.go(player.i); }
    var vp = new GraphView($("m-svg-p"), { graph: function () { return G; }, onMove: redraw });
    var vk = new GraphView($("m-svg-k"), { graph: function () { return G; }, onMove: redraw, onEdgeClick: onEdgeGuess });
    var editor = new EdgeEditor($("m-edit"), { graph: function () { return G; }, directed: false, onChange: function (structural) { customize(); if (structural && start >= G.n) start = 0; startSel(); recompute(!structural); } });
    fillSelect($("m-pre"), MST_PRESETS.concat([{ id: "custom", name: "Your own graph (edited)" }]));
    function customize() { $("m-pre").value = "custom"; $("m-desc").textContent = "Your own graph: drag nodes, change weights in the table, add or remove edges and nodes."; }
    function startSel() { var s = $("m-start"); s.innerHTML = G.pos.slice(0, G.n).map(function (_, i) { return "<option value=\"" + i + "\">" + nname(G, i) + "</option>"; }).join(""); s.value = start; }
    function load(id) {
      var p = MST_PRESETS.filter(function (x) { return x.id === id; })[0];
      G = p.make(); start = 0; $("m-desc").textContent = p.desc; startSel(); score = { ok: 0, n: 0 }; recompute();
    }
    function recompute(keep) {
      editor.refresh();
      P = GA.prim(G, start); K = GA.kruskal(G);
      accIdx = []; K.trace.forEach(function (t, i) { if (t.acc) accIdx.push(i); });
      var Rn = Math.max(P.trace.length, accIdx.length), steps = [], r;
      for (r = 0; r <= Rn; r++) steps.push({ r: r });
      rounds = Rn;
      $("m-conn").hidden = GA.connected(G);
      player.load(steps, keep);
    }
    function endIdx(r) { return r === 0 ? -1 : (r >= accIdx.length ? K.trace.length - 1 : accIdx[r - 1]); }
    function ename(k) { return nname(G, G.edges[k].u) + "–" + nname(G, G.edges[k].v); }
    function onEdgeGuess(k) {
      if (!predictOn) return;
      var r = player.i + 1;
      if (r > rounds || r > accIdx.length) { $("m-pred-out").textContent = "Kruskal has no more edges to add."; return; }
      var e = K.trace[accIdx[r - 1]].e, ok = k === e;
      score.n++; if (ok) score.ok++;
      $("m-pred-out").innerHTML = (ok ? "✓ Right: " : "✗ Not " + ename(k) + ": ") + "Kruskal adds <b>" + ename(e) + "</b> (weight " + G.edges[e].w + ") next. It is the lightest edge that does not close a cycle.";
      player.pause(); player.go(r);
    }
    function onStep(st) {
      var r = st.r, N = G.n, i;
      /* ---- Prim */
      var pe = {}, pn = {}, pr = {}, region = {}, pHtml, pt = r >= 1 && r <= P.trace.length ? P.trace[r - 1] : null;
      for (i = 0; i < N; i++) { pn[i] = ""; }
      for (i = 0; i < Math.min(r, P.trace.length); i++) pe[P.trace[i].e] = "tree";
      if (r === 0) { pn[start] = "inS cur"; region[start] = true; }
      else if (pt) {
        pt.S.forEach(function (v) { pn[v] = "inS"; region[v] = true; });
        if (mode === "cut") pt.cross.forEach(function (k) { pe[k] = "cross"; });
        pe[pt.e] = "hot"; pn[pt.v] = "cur";
      } else { for (i = 0; i < N; i++) if (r > 0) pn[i] = "inS"; }
      if (mode === "cycle") {
        var inS = {}; (pt ? pt.S.concat([pt.v]) : [start]).forEach(function (v) { inS[v] = true; });
        if (r > 0 && !pt) for (i = 0; i < N; i++) inS[i] = true;
        G.edges.forEach(function (e, k) { if (inS[e.u] && inS[e.v] && pe[k] !== "tree" && pe[k] !== "hot") pe[k] = "rej"; });
      }
      vp.draw({ eCls: pe, nCls: pn, region: mode === "cut" ? region : {} });
      var pw = 0; for (i = 0; i < Math.min(r, P.trace.length); i++) pw += G.edges[P.trace[i].e].w;
      if (r === 0) pHtml = "<b>Prim starts at " + nname(G, start) + ".</b> The tree T is just that node. Each round: look at every edge with exactly one end in T (they cross the <b>cut</b> between T and the rest) and add the cheapest.";
      else if (pt) {
        pHtml = "<b>Round " + r + ".</b> " + (mode === "cut" ? "The cut is (T, rest): T = {" + pt.S.map(function (v) { return nname(G, v); }).join(", ") + "}. The red dashed edges cross it: " + pt.cross.map(function (k) { return ename(k) + " (" + G.edges[k].w + ")"; }).join(", ") + ". " : "") +
          "The cheapest is <b>" + ename(pt.e) + "</b> (" + G.edges[pt.e].w + "), so add " + nname(G, pt.v) + ". <i>Cut property:</i> the cheapest edge across any cut belongs to the MST." + (mode === "cycle" ? " (Dashed red: edges inside the tree that Prim never needs to look at, since they would close a cycle.)" : "");
      } else pHtml = r > 0 ? "<b>Prim is finished</b>" + (P.trace.length < G.n - 1 ? " (it only reaches the nodes connected to " + nname(G, start) + ")" : "") + "." : "";
      setNarr($("m-narr-p"), pt ? "advance" : r === 0 ? "level" : "done", pHtml);
      $("m-chips-p").innerHTML = pt ? "<span class=\"small-text muted\">edges across the cut, cheapest first:</span> " + pt.cross.map(function (k, j) { return "<span class=\"gchip" + (j === 0 ? " first" : "") + "\">" + ename(k) + " " + G.edges[k].w + "</span>"; }).join("") : "";

      /* ---- Kruskal */
      var ke = {}, kn = {}, kreg = {}, end = endIdx(r), prevEnd = endIdx(r - 1 < 0 ? 0 : r - 1), kHtml, acc = r >= 1 && r <= accIdx.length ? K.trace[accIdx[r - 1]] : null;
      if (r === 0) prevEnd = -1;
      for (i = 0; i < N; i++) kn[i] = "";
      var rejThis = [], rejOld = [];
      K.trace.forEach(function (t, idx) {
        if (idx > end) return;
        if (t.acc) { ke[t.e] = "tree"; } else if (idx > prevEnd) rejThis.push(t); else rejOld.push(t);
      });
      rejOld.forEach(function (t) { ke[t.e] = "rej"; });
      rejThis.forEach(function (t) { ke[t.e] = "rejnew"; });
      if (acc) { ke[acc.e] = "hot"; }
      if (mode === "cut" && acc) {
        acc.cut.forEach(function (v) { kreg[v] = true; kn[v] = "inS"; });
        G.edges.forEach(function (e, k) { var a = acc.cut.indexOf(e.u) >= 0, b = acc.cut.indexOf(e.v) >= 0; if (a !== b && k !== acc.e) ke[k] = "cross"; });
      }
      var lastRej = rejThis.length ? rejThis[rejThis.length - 1] : null;
      if (mode === "cycle" && lastRej) { lastRej.cycle.forEach(function (k) { ke[k] = "cyc"; }); ke[lastRej.e] = "cycbad"; }
      vk.draw({ eCls: ke, nCls: kn, region: kreg });
      var kw = 0; for (i = 0; i < Math.min(r, accIdx.length); i++) kw += G.edges[K.trace[accIdx[i]].e].w;
      if (r === 0) kHtml = "<b>Kruskal starts with no edges</b>: every node is its own tree. It sorts all edges by weight and considers them one by one: <b>add</b> the edge unless it would close a cycle.";
      else {
        kHtml = "<b>Round " + r + ".</b> ";
        if (rejThis.length) kHtml += "Skipped " + rejThis.map(function (t) { return "<b>" + ename(t.e) + "</b> (" + G.edges[t.e].w + ")"; }).join(", ") + ": each would close a cycle." + (mode === "cycle" ? " The red cycle is made of the tree path between its ends (" + lastRej.cycle.map(ename).join(", ") + ") plus " + ename(lastRej.e) + "; the new edge is the <i>heaviest</i> on its cycle, so it cannot be in the MST (<i>cycle property</i>). " : " (Switch to “cycle” to see them.) ");
        else if (mode === "cycle") kHtml += "No edge had to be skipped this round. ";
        if (acc) kHtml += "Next is <b>" + ename(acc.e) + "</b> (" + G.edges[acc.e].w + "): it joins two different trees, so <b>add</b> it." + (mode === "cut" ? " <i>Cut property:</i> look at the cut between the tree {" + acc.cut.map(function (v) { return nname(G, v); }).join(", ") + "} and the rest. Every cheaper edge was already used or skipped, so this is the cheapest edge across that cut (the other crossing edges are dashed red)." : "");
        else kHtml += "<b>Kruskal is finished.</b>";
      }
      setNarr($("m-narr-k"), acc ? "advance" : r === 0 ? "level" : "done", kHtml);
      $("m-chips-k").innerHTML = K.order.map(function (k, j) {
        var t = K.trace[j], cls = j > end ? "pend" : t.acc ? (acc && acc.e === k ? "acc cur" : "acc") : (rejThis.indexOf(t) >= 0 ? "rej cur" : "rej");
        return "<span class=\"gchip " + cls + "\" title=\"" + (j > end ? "not considered yet" : t.acc ? "added" : "rejected: closes a cycle") + "\">" + (j > end ? "" : t.acc ? "✓ " : "✗ ") + ename(k) + " " + G.edges[k].w + "</span>";
      }).join("");
      var fin = r >= rounds;
      counters($("m-cnt"), [["Round", r + "/" + rounds], ["Prim: tree weight", pw], ["Kruskal: forest weight", kw], ["Edges considered by Kruskal", Math.max(0, end + 1) + "/" + K.trace.length], ["Same MST weight?", fin ? (pw === kw ? "yes ✓" : "no ✗") : "…", fin ? (pw === kw ? "good" : "bad") : ""], ["Predictions right", score.n ? score.ok + "/" + score.n : "–"]]);
    }
    $("m-pre").addEventListener("change", function () { if (this.value !== "custom") load(this.value); });
    $("m-start").addEventListener("change", function () { start = +this.value; recompute(); });
    [].forEach.call(document.querySelectorAll("input[name=m-mode]"), function (rb) { rb.addEventListener("change", function () { mode = rb.value; redraw(); }); });
    $("m-pred").addEventListener("click", function () {
      predictOn = !predictOn; this.setAttribute("aria-pressed", predictOn); this.classList.toggle("btn-primary", predictOn);
      $("m-pred-out").textContent = predictOn ? "Prediction mode: click, in the Kruskal picture, the edge Kruskal will add next." : "";
    });
    load("lecture");
  }

  /* ================================================================== 3. clustering */
  var CL_PRESETS = [
    { id: "three", name: "Three clear groups", k: 3, desc: "Three groups of points. Stop Kruskal at k = 3 and the clusters appear; the spacing between them is large.",
      pts: function () { var c = [[110, 110], [430, 90], [290, 290]], out = []; c.forEach(function (m, g) { for (var i = 0; i < 5; i++) out.push({ x: m[0] + rint(-45, 45), y: m[1] + rint(-45, 45) }); }); return out; } },
    { id: "chain", name: "A chain (single-link effect)", k: 2, desc: "Points along a curve. Single-link clustering follows chains: it cuts the chain at its biggest gap, even if the two halves are long and thin.",
      pts: function () { var out = []; for (var i = 0; i < 10; i++) out.push({ x: 50 + i * 55, y: 190 + Math.round(70 * Math.sin(i / 1.6)) }); out[5].x += 28; out[6].x += 28; out[7].x += 28; out[8].x += 28; out[9].x += 28; return out; } },
    { id: "random", name: "Random points", k: 4, desc: "Fifteen random points.", pts: function () { var out = []; for (var i = 0; i < 15; i++) out.push({ x: rint(30, 570), y: rint(40, 340) }); return out; } }
  ];

  function initCluster() {
    var pts = [], merges = [], k = 3, W = 600, H = 380, el = $("c-svg"), player = new Player($("c-player"), onStep), drag = null;
    el.classList.add("gv"); el.setAttribute("viewBox", "0 0 " + W + " " + H);
    fillSelect($("c-pre"), CL_PRESETS.concat([{ id: "custom", name: "Your own points (edited)" }]));
    function customize() { $("c-pre").value = "custom"; $("c-desc").textContent = "Your own points: drag them, add random points, or click an empty spot of the picture to add one."; }
    function load(id) {
      var p = CL_PRESETS.filter(function (x) { return x.id === id; })[0];
      pts = p.pts(); k = p.k; $("c-desc").textContent = p.desc; recompute(false, true);
    }
    function recompute(keep, setK) {
      merges = GA.clusterMerges(pts);
      var steps = [], m; for (m = 0; m <= merges.length; m++) steps.push({ m: m });
      var ks = $("c-k"); ks.max = pts.length; k = clamp(k, 1, pts.length); ks.value = k;
      if (setK || !keep) player.load(steps); else player.load(steps, true);
      if (setK || !keep) player.go(pts.length - k);
      else player.go(clamp(player.i, 0, pts.length - 1));
    }
    function build(st) { /* redraw everything (points are few) */
      el.innerHTML = "";
      var m = st.m, n = pts.length, lab = GA.clusterLabels(n, merges, m), i;
      var bg = svg("rect", { x: 0, y: 0, width: W, height: H, "class": "cl-bg" }, el);
      bg.addEventListener("click", function (ev) {
        if (pts.length >= 20) return; var p = pt(el, ev); pts.push({ x: clamp(p.x, 12, W - 12), y: clamp(p.y, 12, H - 12) }); customize(); recompute(true);
      });
      for (i = 0; i < m && i < merges.length; i++) {
        var a = pts[merges[i].a], b = pts[merges[i].b];
        svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, "class": "cl-edge c" + (lab[merges[i].a] % 8) }, el);
      }
      var next = m < merges.length ? merges[m] : null, gap = null;
      if (next) {
        var A = pts[next.a], B = pts[next.b];
        svg("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, "class": "cl-next" }, el);
        var t = svg("text", { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - 6, "text-anchor": "middle", "class": "cl-nextlab" }, el); t.textContent = (next.d / 10).toFixed(1);
      }
      pts.forEach(function (p, j) {
        var g = svg("g", { "class": "cl-pt c" + (lab[j] % 8), tabindex: 0, role: "button", "aria-label": "Point " + (j + 1) + ", cluster " + (lab[j] + 1) + ". Arrow keys move it, Delete removes it." }, el);
        svg("circle", { cx: p.x, cy: p.y, r: 11 }, g);
        var tx = svg("text", { x: p.x, y: p.y + 4, "text-anchor": "middle" }, g); tx.textContent = lab[j] + 1;
        g.addEventListener("pointerdown", function (ev) { drag = j; el.setPointerCapture(ev.pointerId); ev.preventDefault(); ev.stopPropagation(); });
        g.addEventListener("click", function (ev) { ev.stopPropagation(); });
        g.addEventListener("keydown", function (ev) {
          var d = 10, mv = true;
          if (ev.key === "ArrowLeft") p.x -= d; else if (ev.key === "ArrowRight") p.x += d; else if (ev.key === "ArrowUp") p.y -= d; else if (ev.key === "ArrowDown") p.y += d;
          else if ((ev.key === "Delete" || ev.key === "Backspace") && pts.length > 3) { ev.preventDefault(); pts.splice(j, 1); customize(); recompute(true); return; } else mv = false;
          if (mv) { ev.preventDefault(); p.x = clamp(p.x, 12, W - 12); p.y = clamp(p.y, 12, H - 12); customize(); recompute(true); var np = el.querySelectorAll(".cl-pt")[j]; if (np) np.focus(); }
        });
      });
    }
    function onStep(st) {
      var n = pts.length, m = st.m, clusters = n - m, lab = GA.clusterLabels(n, merges, m);
      build(st);
      var target = n - k, nextD = m < merges.length ? merges[m].d / 10 : null, html, kind;
      var lastD = m > 0 ? merges[m - 1].d / 10 : null;
      if (m === 0) { html = "<b>Start:</b> every point is its own cluster (" + n + " clusters). Kruskal's rule: repeatedly connect the <b>closest pair of points in different clusters</b>. Each merge removes one cluster. We stop when " + k + " remain. The dashed red line is the next pair to merge."; kind = "level"; }
      else if (m < target) { html = "Merged the closest two clusters (distance <b>" + lastD.toFixed(1) + "</b>). " + clusters + " clusters left; keep going until " + k + " remain."; kind = "advance"; }
      else if (m === target) {
        kind = "augment";
        html = "<b>Stop: " + clusters + " clusters.</b> The <b>spacing</b> is the smallest distance between two points in different clusters, " + (nextD === null ? "undefined with a single cluster." : "<b>" + nextD.toFixed(1) + "</b>: exactly the length of the next edge Kruskal would add (dashed red), which we refuse to add.") + " No other way of cutting the points into " + k + " groups has a larger spacing.";
      } else { html = "<span class=\"hl\">Beyond the stopping point.</span> These merges go below k = " + k + " clusters; they would shrink the spacing of the clustering we wanted. Drag back to step " + (target + 1) + " (or move the k slider)."; kind = "retreat"; }
      setNarr($("c-narr"), kind, html);
      counters($("c-cnt"), [["Clusters", clusters, clusters === k ? "good" : ""], ["Target k", k], ["Merges done", m + "/" + (n - 1)], ["Spacing now", nextD === null ? "–" : nextD.toFixed(1)], ["Last merge distance", lastD === null ? "–" : lastD.toFixed(1)]]);
      $("c-kout").textContent = k;
    }
    el.addEventListener("pointermove", function (ev) {
      if (drag === null || !pts[drag]) return; var q = pt(el, ev); pts[drag].x = clamp(q.x, 12, W - 12); pts[drag].y = clamp(q.y, 12, H - 12); customize(); recompute(true);
    });
    el.addEventListener("pointerup", function () { drag = null; }); el.addEventListener("pointercancel", function () { drag = null; });
    $("c-pre").addEventListener("change", function () { if (this.value !== "custom") load(this.value); });
    $("c-k").addEventListener("input", function () { k = +this.value; player.pause(); player.go(pts.length - k); });
    $("c-add").addEventListener("click", function () { if (pts.length < 20) { pts.push({ x: rint(30, 570), y: rint(40, 340) }); customize(); recompute(true); } });
    $("c-del").addEventListener("click", function () { if (pts.length > 3) { pts.pop(); customize(); recompute(true); } });
    $("c-rand").addEventListener("click", function () { var c = CL_PRESETS[2]; pts = c.pts(); customize(); recompute(false, true); });
    load("three");
  }

  /* ================================================================== 4. Huffman */
  var HF_PRESETS = [
    { id: "classic", name: "Six letters: a b c d e f", syms: [["a", 45], ["b", 13], ["c", 12], ["d", 16], ["e", 9], ["f", 5]], msg: null, desc: "A classic: a is very common (45), f is rare (5). Common letters should get short codes." },
    { id: "text", name: "A text message", syms: null, msg: "abracadabra", desc: "Type your own message below: frequencies are counted from it." },
    { id: "equal", name: "Equal frequencies (no gain)", syms: [["a", 10], ["b", 10], ["c", 10], ["d", 10], ["e", 10], ["f", 10], ["g", 10], ["h", 10]], msg: null, desc: "When all eight letters are equally common, Huffman gives every letter 3 bits, the same as a fixed-length code." },
    { id: "skew", name: "Very skewed frequencies", syms: [["a", 1], ["b", 1], ["c", 2], ["d", 4], ["e", 8], ["f", 16], ["g", 32]], msg: null, desc: "Frequencies that double: the tree is a long chain and the codes have very different lengths." }
  ];
  function countText(msg) {
    var order = [], cnt = {};
    msg.split("").forEach(function (c) { if (cnt[c] === undefined) { cnt[c] = 0; order.push(c); } cnt[c]++; });
    return order.slice(0, 12).map(function (c) { return [c, cnt[c]]; });
  }
  function sym(c) { return c === " " ? "␣" : c; }

  function initHuffman() {
    var syms = [], msg = null, H, player = new Player($("h-player"), onStep), W = 720, MAXH = 1;
    fillSelect($("h-pre"), HF_PRESETS.concat([{ id: "custom", name: "Your own frequencies (edited)" }]));
    function customize() { $("h-pre").value = "custom"; }
    function load(id) {
      var p = HF_PRESETS.filter(function (x) { return x.id === id; })[0];
      msg = p.msg; if (msg !== null) { syms = countText(msg); $("h-msg").value = msg; } else syms = p.syms.map(function (s) { return s.slice(); });
      $("h-desc").textContent = p.desc; $("h-msgrow").hidden = msg === null; recompute();
    }
    function table() {
      var html = "<thead><tr><th>Letter</th><th class=\"num\">Frequency</th><th><span class=\"sr-only\">Remove</span></th></tr></thead><tbody>";
      syms.forEach(function (s, i) {
        html += "<tr><td><input type=\"text\" maxlength=\"1\" value=\"" + esc(s[0]) + "\" data-i=\"" + i + "\" data-f=\"c\" aria-label=\"Letter " + (i + 1) + "\" style=\"width:3em;text-align:center\"></td><td class=\"num\"><input type=\"number\" min=\"1\" max=\"999\" value=\"" + s[1] + "\" data-i=\"" + i + "\" data-f=\"f\" aria-label=\"Frequency of letter " + esc(s[0]) + "\"></td><td><button class=\"btn small\" data-rm=\"" + i + "\" type=\"button\" aria-label=\"Remove letter " + esc(s[0]) + "\">×</button></td></tr>";
      });
      $("h-tab").innerHTML = html + "</tbody>";
      [].forEach.call($("h-tab").querySelectorAll("input"), function (inp) {
        inp.addEventListener("change", function () {
          var i = +inp.getAttribute("data-i");
          if (inp.getAttribute("data-f") === "c") syms[i][0] = inp.value || "?"; else syms[i][1] = clamp(Math.round(+inp.value) || 1, 1, 999);
          msg = null; $("h-msgrow").hidden = true; customize(); recompute();
        });
      });
      [].forEach.call($("h-tab").querySelectorAll("[data-rm]"), function (b) {
        b.addEventListener("click", function () { if (syms.length > 1) { syms.splice(+b.getAttribute("data-rm"), 1); msg = null; $("h-msgrow").hidden = true; customize(); recompute(); } });
      });
    }
    function recompute() {
      table();
      H = GA.huffman(syms.map(function (s) { return s[1]; }));
      var hh = {}; (function ht(v) { var nd = H.nodes[v]; hh[v] = nd.sym >= 0 ? 0 : 1 + Math.max(ht(nd.l), ht(nd.r)); return hh[v]; })(H.root);
      MAXH = hh[H.root]; H.h = hh;
      player.load(H.steps);
    }
    function layout(forest) {
      /* leaves get consecutive x positions, trees are separated by a gap; internal nodes sit above their children */
      var order = forest.slice().sort(function (a, b) { return H.nodes[a].w - H.nodes[b].w || a - b; });
      var pos = {}, leafCount = 0, gaps = order.length - 1, xs = 0;
      order.forEach(function (r) { (function cnt(v) { var nd = H.nodes[v]; if (nd.sym >= 0) leafCount++; else { cnt(nd.l); cnt(nd.r); } })(r); });
      var unit = Math.min(70, (W - 40) / (leafCount + gaps * 0.6)), x = 20 + unit / 2, bottom = 70 + 52 * MAXH;
      order.forEach(function (r, ti) {
        (function place(v) {
          var nd = H.nodes[v];
          if (nd.sym >= 0) { pos[v] = { x: x, y: bottom }; x += unit; }
          else { place(nd.l); place(nd.r); pos[v] = { x: (pos[nd.l].x + pos[nd.r].x) / 2, y: bottom - 52 * H.h[v] }; }
        })(r);
        x += unit * 0.6;
      });
      return { pos: pos, order: order, height: bottom + 50 };
    }
    function onStep(st, idx) {
      var el = $("h-svg"), L = layout(st.forest), fin = idx === H.steps.length - 1, pos = L.pos, merged = st.kind === "merge" ? [st.a, st.b, st.id] : [];
      el.setAttribute("viewBox", "0 0 " + W + " " + L.height); el.innerHTML = "";
      var inForest = {};
      Object.keys(pos).forEach(function (v) { inForest[v] = true; });
      Object.keys(pos).forEach(function (v) {
        var nd = H.nodes[v]; if (nd.sym < 0) [[nd.l, "0"], [nd.r, "1"]].forEach(function (c) {
          var a = pos[v], b = pos[c[0]];
          svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, "class": "hf-edge" + (st.kind === "merge" && st.id === +v ? " new" : "") }, el);
          var t = svg("text", { x: (a.x + b.x) / 2 + (c[1] === "0" ? -9 : 9), y: (a.y + b.y) / 2 + 3, "text-anchor": "middle", "class": "hf-bit" }, el); t.textContent = c[1];
        });
      });
      Object.keys(pos).forEach(function (v) {
        var nd = H.nodes[v], p = pos[v], g = svg("g", { "class": "hf-n " + (nd.sym >= 0 ? "leaf" : "int") + (merged.indexOf(+v) >= 0 ? " new" : "") }, el);
        if (nd.sym >= 0) {
          svg("rect", { x: p.x - 24, y: p.y - 20, width: 48, height: 40, rx: 8 }, g);
          var t1 = svg("text", { x: p.x, y: p.y - 3, "text-anchor": "middle", "class": "hf-sym" }, g); t1.textContent = sym(syms[nd.sym][0]);
          var t2 = svg("text", { x: p.x, y: p.y + 13, "text-anchor": "middle", "class": "hf-w" }, g); t2.textContent = nd.w;
          if (fin) { var t3 = svg("text", { x: p.x, y: p.y + 36, "text-anchor": "middle", "class": "hf-code" }, g); t3.textContent = H.codes[nd.sym]; }
        } else {
          svg("circle", { cx: p.x, cy: p.y, r: 19 }, g);
          var t = svg("text", { x: p.x, y: p.y + 4.5, "text-anchor": "middle", "class": "hf-w" }, g); t.textContent = nd.w;
        }
      });
      var merges = idx, cost = 0;
      H.steps.slice(1, idx + 1).forEach(function (s) { cost += H.nodes[s.id].w; });
      var html, kind = "advance";
      if (st.kind === "init") html = "<b>Start:</b> every letter is a one-node tree whose weight is its frequency. Repeat: take the <b>two lightest trees</b> and join them under a new node whose weight is their sum. Rare letters get buried deep (long codes); common letters stay near the top (short codes). Press ▶|.";
      else if (st.kind === "merge") {
        var a = H.nodes[st.a], b = H.nodes[st.b], nm = function (nd) { return nd.sym >= 0 ? "“" + esc(sym(syms[nd.sym][0])) + "” (" + nd.w + ")" : "the tree of weight " + nd.w; };
        html = "<b>Merge the two lightest trees:</b> " + nm(a) + " and " + nm(b) + " into a new tree of weight <b>" + (a.w + b.w) + "</b>. The lighter tree gets the edge label 0, the other 1. " + st.forest.length + " tree" + (st.forest.length > 1 ? "s" : "") + " left.";
        if (fin) { kind = "augment"; html += " <b>One tree: done.</b> The label of a letter is the 0/1 labels on the path from the root."; }
      }
      setNarr($("h-narr"), kind, html);
      var N = H.total, fixed = GA.fixedBits(syms.length, N), tabHtml = "<thead><tr><th>Letter</th><th class=\"num\">Freq</th><th>Code</th><th class=\"num\">Bits</th><th class=\"num\">Freq × bits</th></tr></thead><tbody>";
      if (fin) {
        syms.forEach(function (s, i) { tabHtml += "<tr><td><b>" + esc(sym(s[0])) + "</b></td><td class=\"num\">" + s[1] + "</td><td><code>" + H.codes[i] + "</code></td><td class=\"num\">" + H.codes[i].length + "</td><td class=\"num\">" + s[1] * H.codes[i].length + "</td></tr>"; });
        tabHtml += "<tr class=\"cur\"><td><b>Total</b></td><td class=\"num\">" + N + "</td><td></td><td class=\"num\"></td><td class=\"num\"><b>" + H.bits + "</b></td></tr></tbody>";
      } else tabHtml += "<tr><td colspan=\"5\" class=\"muted\">The code table appears when the last two trees are merged (step " + H.steps.length + ").</td></tr></tbody>";
      $("h-codes").innerHTML = tabHtml;
      var fbits = GA.fixedBits(syms.length, N), ent = GA.entropyBits(syms.map(function (s) { return s[1]; }));
      var per = syms.length > 1 ? Math.max(1, Math.ceil(Math.log(syms.length) / Math.LN2 - 1e-12)) : 1;
      var cmp = "";
      if (fin) {
        var saving = fbits ? Math.round(100 * (fbits - H.bits) / fbits) : 0, maxb = Math.max(fbits, H.bits);
        cmp = "<div class=\"bars\"><div class=\"barrow\"><span>Fixed length (" + per + " bit" + (per > 1 ? "s" : "") + " per letter)</span><i style=\"width:" + (100 * fbits / maxb) + "%\" class=\"b1\"></i><b>" + fbits + " bits</b></div>" +
          "<div class=\"barrow\"><span>Huffman code</span><i style=\"width:" + (100 * H.bits / maxb) + "%\" class=\"b2\"></i><b>" + H.bits + " bits</b></div></div>" +
          "<p class=\"small-text\">Huffman uses <b>" + (H.bits / N).toFixed(2) + "</b> bits per letter on average" + (saving > 0 ? ", saving <b>" + saving + "%</b> against the fixed-length code" : ", the same as the fixed-length code") + ". No prefix code can beat the entropy bound of " + (ent / N).toFixed(2) + " bits per letter.</p>";
        if (msg !== null && msg.length) {
          var bitsOf = {}; syms.forEach(function (s, i) { bitsOf[s[0]] = H.codes[i]; });
          var enc = msg.split("").map(function (c) { return bitsOf[c] || "?"; }).join(""), shown = enc.length > 220 ? enc.slice(0, 220) + "…" : enc;
          cmp += "<p class=\"small-text\">Your message encoded (" + enc.length + " bits" + (syms.length >= 12 ? ", letters beyond the 12 most common are ignored in the table" : "") + "):</p><p class=\"bitstream\">" + shown + "</p>";
        }
      } else cmp = "<p class=\"small-text muted\">Fixed-length code for " + syms.length + " letters: " + per + " bit" + (per > 1 ? "s" : "") + " per letter, " + fbits + " bits in total for " + N + " letters.</p>";
      $("h-cmp").innerHTML = cmp;
      counters($("h-cnt"), [["Trees left", st.forest.length, st.forest.length === 1 ? "good" : ""], ["Merges done", merges + "/" + (syms.length - 1)], ["Sum of merged weights", cost, fin ? "good" : ""], ["Fixed-length total", fbits], ["Huffman total", fin ? H.bits : "…", fin ? "good" : ""]]);
    }
    $("h-pre").addEventListener("change", function () { if (this.value !== "custom") load(this.value); });
    $("h-add").addEventListener("click", function () {
      if (syms.length >= 12) return;
      var used = {}; syms.forEach(function (s) { used[s[0]] = 1; });
      var c = "abcdefghijklmnopqrstuvwxyz".split("").filter(function (x) { return !used[x]; })[0] || "?";
      syms.push([c, rint(1, 20)]); msg = null; $("h-msgrow").hidden = true; customize(); recompute();
    });
    $("h-msg").addEventListener("input", function () {
      var v = this.value.slice(0, 200); msg = v; var c = countText(v);
      if (c.length < 1) c = [["a", 1]];
      syms = c; customize(); recompute();
    });
    $("h-rand").addEventListener("click", function () {
      var n = rint(5, 9); syms = []; for (var i = 0; i < n; i++) syms.push([String.fromCharCode(97 + i), Math.max(1, Math.round(Math.pow(Math.random(), 2.2) * 60))]);
      msg = null; $("h-msgrow").hidden = true; customize(); recompute();
    });
    load("classic");
  }

  initDijkstra(); initMST(); initCluster(); initHuffman();
})();
