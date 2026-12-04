/* Chapter 3 Graphs: shared drawing code (SVG graph view, editable graph store, step player). Depends on graphs-algo.js. */
(function (root) {
  "use strict";
  var GA = root.GraphAlgo, NS = "http://www.w3.org/2000/svg", R = 17, W = GA.W, H = GA.H, MAXN = 16;

  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function $(id) { return document.getElementById(id); }
  function setCls(el, base, extra) { el.setAttribute("class", base + (extra ? " " + extra : "")); }

  /* ------------------------------------------------------------------ Store: one editable graph shared by several views */
  function Store(preset) { this.ls = []; this.load(preset, true); }
  Store.prototype.on = function (fn) { this.ls.push(fn); };
  Store.prototype.emit = function (kind) { var self = this; this.ls.forEach(function (fn) { fn(kind, self.g); }); };
  Store.prototype.load = function (p, silent) {
    this.g = { n: p.n, directed: !!p.directed, edges: p.edges.map(function (e) { return [e[0], e[1]]; }),
      pos: p.pos ? p.pos.map(function (q) { return { x: q[0], y: q[1] }; }) : null };
    if (!this.g.pos) this.g.pos = GA.layout(this.g, Math.random);
    if (!silent) this.emit("graph");
  };
  Store.prototype.has = function (u, v) { return GA.edgeId(this.g, u, v) >= 0; };
  Store.prototype.addEdge = function (u, v) {
    if (u === v) return "A node cannot be joined to itself here (no self-loops).";
    if (this.has(u, v)) return "That edge already exists.";
    this.g.edges.push([u, v]); this.emit("graph"); return "";
  };
  Store.prototype.addNode = function (x, y) {
    if (this.g.n >= MAXN) return "At most " + MAXN + " nodes, to keep the pictures readable.";
    this.g.pos.push({ x: Math.max(R + 4, Math.min(W - R - 4, x)), y: Math.max(R + 4, Math.min(H - R - 4, y)) });
    this.g.n++; this.emit("graph"); return "";
  };
  Store.prototype.removeNode = function (k) {
    var g = this.g; g.pos.splice(k, 1);
    g.edges = g.edges.filter(function (e) { return e[0] !== k && e[1] !== k; }).map(function (e) { return [e[0] > k ? e[0] - 1 : e[0], e[1] > k ? e[1] - 1 : e[1]]; });
    g.n--; this.emit("graph");
  };
  Store.prototype.removeEdge = function (e) { this.g.edges.splice(e, 1); this.emit("graph"); };
  Store.prototype.clear = function () { this.g.edges = []; this.emit("graph"); };
  Store.prototype.setEdgesText = function (txt) {
    var g = this.g, edges = [], max = g.n, bad = "", seen = {};
    var parts = txt.split(/[,;\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    parts.forEach(function (p) {
      var m = /^(\d+)\s*(?:-|>|->|–|→)\s*(\d+)$/.exec(p);
      if (!m) { bad = bad || "Could not read “" + p + "”. Write edges like 1-2, 2-3."; return; }
      var u = +m[1] - 1, v = +m[2] - 1;
      if (u < 0 || v < 0 || u === v) { bad = bad || "Node numbers start at 1 and an edge needs two different nodes."; return; }
      var key = g.directed ? u + ">" + v : Math.min(u, v) + "-" + Math.max(u, v);
      if (seen[key]) return; seen[key] = 1;
      edges.push([u, v]); max = Math.max(max, u + 1, v + 1);
    });
    if (bad) return bad;
    if (max > MAXN) return "At most " + MAXN + " nodes.";
    while (g.n < max) { g.n++; g.pos.push({ x: 60 + Math.random() * (W - 120), y: 50 + Math.random() * (H - 100) }); }
    g.edges = edges; this.emit("graph"); return "";
  };
  Store.prototype.edgesText = function () {
    var d = this.g.directed;
    return this.g.edges.map(function (e) { return (e[0] + 1) + (d ? ">" : "-") + (e[1] + 1); }).join(", ");
  };
  Store.prototype.randomize = function (opts) {
    opts = opts || {};
    var n = opts.n || (7 + Math.floor(Math.random() * 3)), rand = Math.random, g;
    if (opts.dag) g = GA.randomDAG(n, 0.28, rand);
    else g = GA.randomGraph(n, opts.p || (this.g.directed ? 0.16 : 0.24), this.g.directed, rand);
    g.pos = GA.layout(g, rand); this.g = g; this.emit("graph");
  };

  /* ------------------------------------------------------------------ GraphView */
  function GraphView(el, store, opts) {
    this.svg = el; this.store = store; this.opts = opts || {}; this.st = {}; this.sig = "";
    el.setAttribute("viewBox", "0 0 " + W + " " + H);
    el.classList.add("gv");
    var self = this;
    store.on(function (kind) { if (kind === "graph") { self.draw(self.st); } else self.draw(self.st, true); });
    if (this.opts.onBgClick) el.addEventListener("click", function (ev) {
      if (ev.target !== el && !(ev.target.getAttribute && ev.target.getAttribute("data-bg"))) return;
      var pt = el.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      var m = el.getScreenCTM(); if (!m) return;
      var p = pt.matrixTransform(m.inverse()); self.opts.onBgClick(p.x, p.y);
    });
  }
  GraphView.prototype.build = function () {
    var g = this.store.g, self = this, svgEl = this.svg;
    svgEl.innerHTML = "";
    this.bg = svg("rect", { x: 0, y: 0, width: W, height: H, "class": "gv-bg", "data-bg": "1" }, svgEl);
    this.gRings = svg("g", null, svgEl);
    this.gEdges = svg("g", null, svgEl);
    this.gNodes = svg("g", null, svgEl);
    if (g.directed) {
      var defs = svg("defs", null, svgEl);
    }
    this.edgeEls = g.edges.map(function (e, k) {
      var gg = svg("g", { "class": "gv-e" }, self.gEdges), o = { g: gg };
      o.line = svg("path", { "class": "gv-line", fill: "none" }, gg);
      if (g.directed) o.head = svg("polygon", { "class": "gv-head" }, gg);
      o.lbg = svg("rect", { "class": "gv-lbg", rx: 4, height: 0, width: 0 }, gg);
      o.txt = svg("text", { "class": "gv-lab", "text-anchor": "middle" }, gg);
      o.hit = svg("path", { "class": "gv-hit", fill: "none" }, gg);
      o.title = svg("title", null, o.hit);
      o.hit.addEventListener("click", function (ev) { if (self.opts.onEdgeClick) { ev.stopPropagation(); self.opts.onEdgeClick(k, ev); } });
      return o;
    });
    this.nodeEls = [];
    for (var k = 0; k < g.n; k++) this.nodeEls.push(this.makeNode(k));
  };
  GraphView.prototype.makeNode = function (k) {
    var self = this, store = this.store;
    var gg = svg("g", { "class": "gv-n", tabindex: "0", role: "button" }, this.gNodes), o = { g: gg };
    o.c = svg("circle", { r: R }, gg);
    o.t = svg("text", { "text-anchor": "middle", dy: "0.35em", "class": "gv-name" }, gg); o.t.textContent = GA.nm(k);
    o.b = svg("text", { "text-anchor": "middle", "class": "gv-badge", y: -R - 6 }, gg);
    o.s = svg("text", { "text-anchor": "middle", "class": "gv-sub", y: R + 14 }, gg);
    var down = null;
    gg.addEventListener("pointerdown", function (ev) {
      down = { x: ev.clientX, y: ev.clientY, moved: false };
      if (self.canDrag()) { try { gg.setPointerCapture(ev.pointerId); } catch (e) {} }
      ev.preventDefault(); ev.stopPropagation();
    });
    gg.addEventListener("pointermove", function (ev) {
      if (!down || !self.canDrag()) return;
      if (Math.abs(ev.clientX - down.x) + Math.abs(ev.clientY - down.y) > 4) down.moved = true;
      if (!down.moved) return;
      var pt = self.svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      var m = self.svg.getScreenCTM(); if (!m) return;
      var p = pt.matrixTransform(m.inverse()), q = store.g.pos[k];
      q.x = Math.max(R + 2, Math.min(W - R - 2, p.x)); q.y = Math.max(R + 2, Math.min(H - R - 2, p.y));
      store.emit("pos");
    });
    gg.addEventListener("pointerup", function (ev) {
      var wasClick = down && !down.moved; down = null; ev.stopPropagation();
      if (wasClick && self.opts.onNodeClick) self.opts.onNodeClick(k, ev);
    });
    gg.addEventListener("pointercancel", function () { down = null; });
    gg.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); if (self.opts.onNodeClick) self.opts.onNodeClick(k, ev); }
      else if (self.canDrag() && ev.key.indexOf("Arrow") === 0) {
        ev.preventDefault(); var q = store.g.pos[k], d = ev.shiftKey ? 30 : 10;
        if (ev.key === "ArrowLeft") q.x = Math.max(R + 2, q.x - d); if (ev.key === "ArrowRight") q.x = Math.min(W - R - 2, q.x + d);
        if (ev.key === "ArrowUp") q.y = Math.max(R + 2, q.y - d); if (ev.key === "ArrowDown") q.y = Math.min(H - R - 2, q.y + d);
        store.emit("pos");
      }
    });
    return o;
  };
  GraphView.prototype.canDrag = function () { return this.opts.drag !== false && !(this.st && this.st.pos); };
  GraphView.prototype.redraw = function () { this.draw(this.st); };
  function unit(dx, dy) { var l = Math.sqrt(dx * dx + dy * dy) || 1; return [dx / l, dy / l]; }
  function head(x, y, dx, dy) {
    var s = 10, px = -dy, py = dx;
    return x + "," + y + " " + (x - dx * s + px * s * 0.5) + "," + (y - dy * s + py * s * 0.5) + " " + (x - dx * s - px * s * 0.5) + "," + (y - dy * s - py * s * 0.5);
  }
  /* st: { pos, rings:[{r,label}], center, nodeCls[], badge[], sub[], edgeCls[], edgeLabel[], nodeTitle[] } */
  GraphView.prototype.draw = function (st) {
    st = st || {}; this.st = st;
    var g = this.store.g, sig = g.n + "|" + g.directed + "|" + JSON.stringify(g.edges);
    if (sig !== this.sig) { this.sig = sig; this.build(); }
    var self = this, pos = st.pos || g.pos, i;
    /* rings */
    this.gRings.innerHTML = "";
    if (st.rings) st.rings.forEach(function (r) {
      svg("circle", { cx: st.center.x, cy: st.center.y, r: r.r, "class": "gv-ring" }, self.gRings);
      var t = svg("text", { x: st.center.x + r.r * 0.707 + 4, y: st.center.y - r.r * 0.707 - 2, "class": "gv-ringlab" }, self.gRings); t.textContent = r.label;
    });
    var recip = {};
    g.edges.forEach(function (e) { recip[e[0] + ">" + e[1]] = true; });
    g.edges.forEach(function (e, k) {
      var o = self.edgeEls[k], a = pos[e[0]], b = pos[e[1]], d = unit(b.x - a.x, b.y - a.y), nx = -d[1], ny = d[0];
      var curved = g.directed && recip[e[1] + ">" + e[0]], bend = curved ? 22 : 0;
      var cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend, x1, y1, x2, y2, dp, td;
      if (curved) {
        var s1 = unit(cx - a.x, cy - a.y), s2 = unit(cx - b.x, cy - b.y);
        x1 = a.x + s1[0] * R; y1 = a.y + s1[1] * R; x2 = b.x + s2[0] * (R + 3); y2 = b.y + s2[1] * (R + 3);
        dp = "M" + x1 + "," + y1 + " Q" + cx + "," + cy + " " + x2 + "," + y2; td = unit(x2 - cx, y2 - cy);
      } else {
        x1 = a.x + d[0] * R; y1 = a.y + d[1] * R; var tipR = g.directed ? R + 3 : R;
        x2 = b.x - d[0] * tipR; y2 = b.y - d[1] * tipR; dp = "M" + x1 + "," + y1 + " L" + x2 + "," + y2; td = d;
      }
      o.line.setAttribute("d", dp); o.hit.setAttribute("d", dp);
      if (o.head) o.head.setAttribute("points", head(x2 + td[0] * 3, y2 + td[1] * 3, td[0], td[1]));
      var cls = (st.edgeCls && st.edgeCls[k]) || "";
      setCls(o.g, "gv-e", cls + (self.opts.onEdgeClick ? " clickable" : ""));
      var lab = st.edgeLabel && st.edgeLabel[k] ? st.edgeLabel[k] : "";
      var mx = (x1 + 2 * (curved ? cx : (x1 + x2) / 2) + x2) / 4, my = (y1 + 2 * (curved ? cy : (y1 + y2) / 2) + y2) / 4;
      o.txt.textContent = lab; o.txt.setAttribute("x", mx); o.txt.setAttribute("y", my + 4);
      var w = lab ? Math.max(18, lab.length * 7 + 8) : 0;
      o.lbg.setAttribute("x", mx - w / 2); o.lbg.setAttribute("y", my - 9); o.lbg.setAttribute("width", w); o.lbg.setAttribute("height", lab ? 18 : 0);
      o.title.textContent = "Edge " + GA.nm(e[0]) + (g.directed ? " to " : " – ") + GA.nm(e[1]) + (self.opts.onEdgeClick ? " (click)" : "");
    });
    g.edges.forEach(function () {});
    for (i = 0; i < g.n; i++) {
      var no = this.nodeEls[i], p = pos[i];
      no.g.setAttribute("transform", "translate(" + p.x + "," + p.y + ")");
      setCls(no.g, "gv-n", (st.nodeCls && st.nodeCls[i]) || "");
      no.b.textContent = (st.badge && st.badge[i]) || ""; no.s.textContent = (st.sub && st.sub[i]) || "";
      no.g.setAttribute("aria-label", "Node " + GA.nm(i) + (st.nodeTitle && st.nodeTitle[i] ? ", " + st.nodeTitle[i] : ""));
    }
  };

  /* ------------------------------------------------------------------ Player (copied pattern from the Network Flow pages) */
  function Player(container, onStep) {
    var self = this;
    this.root = container; this.steps = []; this.i = 0; this.timer = null; this.onStep = onStep;
    container.classList.add("player");
    container.setAttribute("tabindex", "0");
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Step player. Arrow keys step, space plays.");
    container.innerHTML =
      '<button class="btn small" data-a="first" title="First step" aria-label="First step">⏮</button>' +
      '<button class="btn small" data-a="prev" title="Previous (←)" aria-label="Previous step">◀</button>' +
      '<button class="btn small btn-primary" data-a="play" title="Play / pause (space)">▶ Play</button>' +
      '<button class="btn small" data-a="next" title="Next (→)" aria-label="Next step">▶|</button>' +
      '<button class="btn small" data-a="last" title="Run to the end" aria-label="Run to the end">⏭</button>' +
      '<input type="range" min="0" max="0" value="0" aria-label="Step" />' +
      '<span class="count"></span>' +
      '<label class="field inline">Speed <select data-a="speed" aria-label="Speed"><option value="1400">slow</option><option value="800" selected>normal</option><option value="350">fast</option><option value="90">very fast</option></select></label>';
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
      else if (ev.key === " " && ev.target === container) { ev.preventDefault(); self.act("play"); }
    });
  }
  Player.prototype.act = function (a) {
    if (a === "first") { this.pause(); this.go(0); }
    else if (a === "prev") { this.pause(); this.go(this.i - 1); }
    else if (a === "next") { this.pause(); this.go(this.i + 1); }
    else if (a === "last") { this.pause(); this.go(this.steps.length - 1); }
    else if (a === "play") { if (this.timer) this.pause(); else this.play(); }
  };
  Player.prototype.load = function (steps, keep) {
    var at = keep ? this.i : 0;
    this.pause(); this.steps = steps; this.range.max = Math.max(0, steps.length - 1); this.go(at);
  };
  Player.prototype.go = function (i) {
    i = Math.max(0, Math.min(this.steps.length - 1, i)); this.i = i;
    this.range.value = i; this.range.setAttribute("aria-valuetext", "Step " + (i + 1) + " of " + this.steps.length);
    this.count.textContent = "Step " + (i + 1) + " / " + this.steps.length;
    this.btn.first.disabled = this.btn.prev.disabled = i === 0;
    this.btn.next.disabled = this.btn.last.disabled = i >= this.steps.length - 1;
    if (this.onStep && this.steps.length) this.onStep(this.steps[i], i, this.steps);
  };
  Player.prototype.play = function () {
    var self = this, reduce = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (this.i >= this.steps.length - 1) this.go(0);
    this.btn.play.textContent = "⏸ Pause";
    var tick = function () {
      if (self.i >= self.steps.length - 1) { self.pause(); return; }
      self.go(self.i + 1);
      self.timer = setTimeout(tick, Math.max(reduce ? 600 : 0, +self.speed.value));
    };
    this.timer = setTimeout(tick, 150);
  };
  Player.prototype.pause = function () {
    if (this.timer) clearTimeout(this.timer); this.timer = null;
    this.btn.play.textContent = "▶ Play";
  };

  /* ------------------------------------------------------------------ small UI helpers */
  function counters(el, items) {
    el.innerHTML = items.map(function (c) { return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>"; }).join("");
  }
  function narrate(el, step) {
    el.className = "narr k-" + (step.kind || "x"); el.innerHTML = step.msg;
  }
  function fillSelect(sel, items, keep) {
    var old = sel.value; sel.innerHTML = "";
    items.forEach(function (it) { var o = document.createElement("option"); o.value = it.id; o.textContent = it.name; sel.appendChild(o); });
    if (keep && old) sel.value = old;
  }
  function nodeOptions(sel, n) {
    var old = sel.value; sel.innerHTML = "";
    for (var i = 0; i < n; i++) { var o = document.createElement("option"); o.value = i; o.textContent = GA.nm(i); sel.appendChild(o); }
    if (old !== "" && +old < n) sel.value = old;
  }
  /* Editor: a tool bar around a GraphView (tools: move, add node, add edge, delete) + edge list text box. */
  function Editor(o) {
    var store = o.store, self = this, tool = "move", pend = -1, status = $(o.statusId), view;
    function paint() {
      var st = o.state ? o.state(store.g) : {}, nc = (st.nodeCls || []).slice();
      if (pend >= 0) nc[pend] = (nc[pend] || "") + " pend";
      st.nodeCls = nc; view.draw(st);
    }
    function say(m) { status.textContent = m || ""; }
    view = new GraphView($(o.svgId), store, {
      onNodeClick: function (k) {
        if (tool === "delete") { pend = -1; store.removeNode(k); say("Node removed. The nodes after it were renumbered."); }
        else if (tool === "edge") {
          if (pend < 0) { pend = k; say("Now click the second end of the edge (node " + GA.nm(k) + " chosen)."); paint(); }
          else if (pend === k) { pend = -1; say("Cancelled."); paint(); }
          else { var a = pend; pend = -1; var m = store.addEdge(a, k); say(m || "Edge added."); }
        }
      },
      onEdgeClick: function (e) { if (tool === "delete") { store.removeEdge(e); say("Edge removed."); } },
      onBgClick: function (x, y) { if (tool === "node") { var m = store.addNode(x, y); say(m || "Node " + store.g.n + " added."); } }
    });
    this.view = view; this.store = store;
    function setTool(t) { tool = t; pend = -1; say(""); paint(); view.svg.setAttribute("data-tool", t); }
    [].forEach.call(document.querySelectorAll('input[name="' + o.toolName + '"]'), function (r) { r.addEventListener("change", function () { if (r.checked) setTool(r.value); }); });
    this.pending = function () { return pend; };
    this.tool = function () { return tool; };
    view.svg.setAttribute("data-tool", "move");
    this.say = say;
    store.on(function () { paint(); });
    this.paint = paint; paint();
    var ta = $(o.textId);
    function syncText() { if (document.activeElement !== ta) ta.value = store.edgesText(); }
    store.on(function (kind) { if (kind === "graph") { syncText(); ta.setAttribute("aria-invalid", "false"); } });
    ta.value = store.edgesText();
    function applyText() { var m = store.setEdgesText(ta.value); ta.setAttribute("aria-invalid", m ? "true" : "false"); say(m || "Edges updated."); }
    ta.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); applyText(); } });
    ta.addEventListener("change", applyText);
  }


  /* Lab: a step player + graph view + side panel + narration + counters, recomputed whenever the graph changes.
     o: { store, p (id prefix), steps(g, lab) -> steps, paint(step, g, lab) -> { st, panel, cnt }, onNode(k, lab), extra: [ids of selects that trigger recompute] } */
  function Lab(o) {
    var self = this, store = o.store, p = o.p;
    this.o = o; this.start = $(p + "-start"); this.target = $(p + "-target"); this.panel = $(p + "-panel"); this.opts = {};
    this.view = new GraphView($(p + "-svg"), store, { drag: true, onNodeClick: function (k) {
      if (o.onNode) o.onNode(k, self); else if (self.start) { self.start.value = k; self.reload(); }
    } });
    this.player = new Player($(p + "-player"), function (step) {
      if (store.g.n === 0) { self.view.draw({}); if (self.panel) self.panel.innerHTML = ""; narrate($(p + "-narr"), step); counters($(p + "-cnt"), []); return; }
      var r = o.paint(step, store.g, self);
      self.view.draw(r.st);
      if (self.panel) self.panel.innerHTML = r.panel || "";
      narrate($(p + "-narr"), step); counters($(p + "-cnt"), r.cnt || []);
    });
    function again() { self.reload(); }
    if (this.start) this.start.addEventListener("change", again);
    if (this.target) this.target.addEventListener("change", again);
    (o.extra || []).forEach(function (id) { var e = $(id); if (e) e.addEventListener("change", again); });
    store.on(function (kind) { if (kind === "graph") self.reload(); });
    this.reload();
  }
  Lab.prototype.s = function () { return this.start ? Math.min(+this.start.value || 0, this.o.store.g.n - 1) : 0; };
  Lab.prototype.t = function () { return this.target ? Math.min(+this.target.value || 0, this.o.store.g.n - 1) : 0; };
  Lab.prototype.reload = function () {
    var g = this.o.store.g;
    if (this.start) nodeOptions(this.start, g.n);
    if (this.target) nodeOptions(this.target, g.n);
    if (g.n === 0) {
      this.player.load([{ kind: "start", msg: "The graph has no nodes yet. Add some in section 1." }]);
      return;
    }
    this.player.load(this.o.steps(g, this));
  };

  root.GraphViz = { Store: Store, GraphView: GraphView, Player: Player, Editor: Editor, Lab: Lab, svg: svg, $: $, counters: counters, narrate: narrate, fillSelect: fillSelect, nodeOptions: nodeOptions, R: R };
})(window);
