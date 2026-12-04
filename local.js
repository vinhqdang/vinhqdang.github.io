/* Chapter 12 page: Max-Cut local search, the landscape, simulated annealing. Algorithms are in local-algo.js. */
(function () {
  "use strict";
  var L = window.LocalAlgo, V = window.ADViz, $ = V.$, svg = V.svg, fmt = V.fmt;
  var W = 560, H = 330, NAMES = "ABCDEFGHIJKLMNOPQRST".split("");
  function circ(n) { var p = []; for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + 2 * Math.PI * i / n; p.push({ x: W / 2 + 215 * Math.cos(a), y: H / 2 + 125 * Math.sin(a) }); } return p; }
  function randGraph(n, p, seed) { var r = V.rng(seed), e = []; for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (r() < p) e.push([i, j]); return { n: n, edges: e }; }
  function complete(n) { var e = []; for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) e.push([i, j]); return e; }
  var TRAP = [[0, 1], [0, 4], [0, 5], [0, 8], [1, 2], [2, 4], [2, 8], [3, 4], [3, 8], [4, 5], [4, 6], [4, 7], [5, 6], [5, 7], [5, 8]];
  var GP = [
    { id: "tri", name: "Two triangles (6 nodes)", n: 6, edges: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [3, 5], [4, 5]], desc: "Two triangles joined by one edge. A triangle can never have all three edges cut, so the best cut here has 5 of the 7 edges." },
    { id: "trap", name: "Trap graph (9 nodes)", n: 9, edges: TRAP, desc: "Nine nodes, 15 edges. The best cut has 13 edges, but local search can also stop at cuts with only 8, 9, 10, 11 or 12 edges." },
    { id: "k5", name: "Complete graph K5", n: 5, edges: complete(5), desc: "Every pair of nodes is joined. The best cut puts 2 nodes against 3 and cuts 6 of the 10 edges." },
    { id: "c7", name: "Cycle with 7 nodes", n: 7, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [0, 6]], desc: "An odd cycle: at most 6 of the 7 edges can be cut." },
    { id: "rand", name: "Random graph (12 nodes)", n: 12, random: true, desc: "A random graph. Press “New random graph” for another." }
  ];
  function preset(id) { return GP.filter(function (g) { return g.id === id; })[0]; }
  function fillSelect(sel, list) { list.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name; sel.appendChild(o); }); }
  function sideName(s) { return s ? "B" : "A"; }
  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function degTxt(adj, side, v) { var s = 0, o = 0; adj[v].forEach(function (u) { if (side[u] === side[v]) s++; else o++; }); return { same: s, other: o }; }

  /* ================================================================ 1. FLIPS */
  var fl = { n: 0, edges: [], pos: [], adj: [], start: [], steps: [], opt: null, seed: V.newSeed(), sel: -1 };
  var flPlayer = new V.Player($("fl-player"), flStep);
  var flView = new V.GraphView($("fl-svg"), { w: W, h: H, names: NAMES, r: 19, onNodeTap: flTap });
  fillSelect($("fl-pre"), GP);
  function flLoad(id) {
    var p = preset(id); $("fl-desc").textContent = p.desc; $("fl-new").hidden = !p.random;
    var g = p.random ? randGraph(p.n, 0.25, V.newSeed()) : { n: p.n, edges: p.edges.map(function (e) { return e.slice(); }) };
    if (!g.edges.length) g.edges.push([0, 1]);
    fl.n = g.n; fl.edges = g.edges; fl.pos = circ(g.n); fl.start = zeros(g.n);
    flBuild(true);
  }
  function flBuild(fresh) {
    fl.adj = L.adjacency(fl.n, fl.edges); fl.opt = L.maxCutBrute(fl.n, fl.edges);
    if (fresh || true) { flView.setGraph(fl.pos, fl.edges); flView.o.onMoved = function () { fl.pos = flView.pos; }; }
    flRun();
  }
  function flRun() {
    var mode = $("fl-mode").value;
    if (mode === "play") fl.steps = L.localSearch(fl.n, fl.edges, fl.start, "first").slice(0, 1);
    else fl.steps = L.localSearch(fl.n, fl.edges, fl.start, $("fl-rule").value, V.rng(fl.seed));
    flPlayer.load(fl.steps);
  }
  function flTap(i) {
    var mode = $("fl-mode").value;
    if (mode === "edit") {
      if (fl.sel < 0) { fl.sel = i; flStep(flPlayer.steps[flPlayer.i], flPlayer.i); return; }
      if (fl.sel === i) { fl.sel = -1; flStep(flPlayer.steps[flPlayer.i], flPlayer.i); return; }
      var a = Math.min(fl.sel, i), b = Math.max(fl.sel, i), k;
      for (k = 0; k < fl.edges.length; k++) if (fl.edges[k][0] === a && fl.edges[k][1] === b) break;
      if (k < fl.edges.length) { if (fl.edges.length > 1) fl.edges.splice(k, 1); } else fl.edges.push([a, b]);
      fl.sel = -1; fl.pos = flView.pos; flBuild(true);
    } else if (mode === "play") {
      var cur = flPlayer.steps.slice(0, flPlayer.i + 1), s = cur[cur.length - 1].side, g = L.gain(fl.adj, s, i), d = degTxt(fl.adj, s, i);
      if (g > 0) {
        var ns = s.slice(); ns[i] ^= 1;
        cur.push({ side: ns, flipped: i, gain: g, cut: L.cutSize(fl.edges, ns), improving: L.improving(fl.adj, ns) });
        flPlayer.load(cur); flPlayer.go(cur.length - 1);
      } else {
        var nr = $("fl-narr"); nr.className = "narr k-stuck";
        nr.innerHTML = "Node <b>" + NAMES[i] + "</b> has " + d.same + " neighbour" + (d.same === 1 ? "" : "s") + " on its own side and " + d.other + " across. Flipping it would change the cut by <b>" + (g > 0 ? "+" : "") + g + "</b>, which is not an improvement, so local search does not make this move. Pick a node marked “+k”.";
      }
    }
  }
  function flStep(s, i) {
    var side = s.side, n = fl.n, m = fl.edges.length, imp = s.improving, last = i === flPlayer.steps.length - 1;
    var nodeCls = [], nodeSub = [], v;
    for (v = 0; v < n; v++) {
      var isImp = imp.indexOf(v) >= 0;
      nodeCls.push((side[v] ? "b" : "a") + (isImp ? " imp" : "") + (s.flipped === v ? " flip" : "") + (fl.sel === v ? " sel" : ""));
      nodeSub.push(isImp ? "+" + L.gain(fl.adj, side, v) : "");
    }
    flView.set({ nodeCls: nodeCls, nodeSub: nodeSub, edgeCls: fl.edges.map(function (e) { return side[e[0]] !== side[e[1]] ? "cut" : ""; }) });
    var cuts = flPlayer.steps.map(function (x) { return x.cut; });
    V.linePlot($("fl-plot"), [{ pts: cuts, cls: "dim" }, { pts: cuts.slice(0, i + 1), cls: "hot" }], { ymin: 0, ymax: m, xmax: Math.max(cuts.length - 1, 3), h: 160, xlabel: "flips",
      hlines: [{ y: fl.opt.best, label: "optimum " + fl.opt.best, cls: "good" }, { y: m / 2, label: "m/2 = " + m / 2, cls: "bad" }] });
    var msg, kind = "";
    var mode = $("fl-mode").value;
    if (i === 0) {
      msg = "Start: cut size <b>" + s.cut + "</b> out of " + m + " edges. " + (imp.length ? "Nodes marked <b>+k</b> would raise the cut by k if flipped (they have more neighbours on their own side than across). " + (mode === "play" ? "Click one to flip it." : "Press <b>Step</b> to flip one.") : "No node can improve the cut: this start is already a local optimum.");
    } else {
      var prev = flPlayer.steps[i - 1], fv = s.flipped;
      msg = "Flip <b>" + NAMES[fv] + "</b> from " + sideName(prev.side[fv]) + " to " + sideName(side[fv]) + ". It had " + (degTxt(fl.adj, prev.side, fv).same) + " neighbours on its own side and " + (degTxt(fl.adj, prev.side, fv).other) + " across, so the cut goes from " + prev.cut + " to <b>" + s.cut + "</b> (+" + s.gain + ").";
      kind = "k-find";
    }
    if (!imp.length) {
      kind = "k-done";
      var sum = 0; for (v = 0; v < n; v++) sum += degTxt(fl.adj, side, v).other;
      msg += " <br><b>Local optimum.</b> No node has more neighbours on its own side than across, so each node has at least half its edges cut. Adding over all nodes counts each cut edge twice: 2 × " + s.cut + " = " + sum + " ≥ m = " + m + ". So the cut is at least <b>m/2 = " + m / 2 + "</b>. The optimum is " + fl.opt.best + ", and " + s.cut + " ≥ " + fl.opt.best + "/2 = " + fl.opt.best / 2 + " ✓" + (s.cut < fl.opt.best ? " (but this local optimum is not the global one)." : " (and this is the global optimum).");
    }
    var nr2 = $("fl-narr"); nr2.className = "narr " + kind; nr2.innerHTML = msg;
    V.counters($("fl-cnt"), [["Cut size Φ", s.cut], ["Flips so far", i], ["Nodes that can improve", imp.length, imp.length ? "" : "good"], ["Guarantee m/2", m / 2], ["Optimum (brute force)", fl.opt.best, "good"],
      ["Φ / optimum", fmt(s.cut / fl.opt.best, 2), !imp.length ? (s.cut * 2 >= fl.opt.best ? "good" : "bad") : ""]]);
    var rows = ""; for (v = 0; v < n; v++) { var d = degTxt(fl.adj, side, v); rows += "<tr><td>" + NAMES[v] + " (" + sideName(side[v]) + ")</td><td class='num'>" + d.other + " / " + (d.same + d.other) + "</td><td class='num'>" + (d.same > d.other ? "<span class='tag-bad'>flip +" + (d.same - d.other) + "</span>" : "<span class='tag-ok'>ok</span>") + "</td></tr>"; }
    $("fl-info").innerHTML = "<h4>Neighbours across the cut</h4><div class='table-scroll' style='max-height:200px;overflow-y:auto'><table class='sb'><thead><tr><th>Node</th><th class='num'>across / degree</th><th class='num'></th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      "<p class='small-text muted'>A node is happy when across ≥ degree / 2.</p>";
  }
  $("fl-pre").addEventListener("change", function () { flLoad(this.value); });
  $("fl-new").addEventListener("click", function () { flLoad("rand"); });
  $("fl-rule").addEventListener("change", function () { if (this.value === "random") fl.seed = V.newSeed(); flRun(); });
  $("fl-mode").addEventListener("change", function () {
    fl.sel = -1; $("fl-hint").textContent = this.value === "edit" ? "tap two nodes to add or remove an edge" : this.value === "play" ? "tap a node marked +k to flip it" : "drag nodes to rearrange"; flRun();
  });
  $("fl-start0").addEventListener("click", function () { fl.start = zeros(fl.n); flRun(); });
  $("fl-startr").addEventListener("click", function () { var r = V.rng(V.newSeed()); fl.start = fl.start.map(function () { return r.int(2); }); fl.seed = V.newSeed(); flRun(); });

  /* ================================================================ 2. LANDSCAPE */
  var LDP = [GP[1], GP[0], GP[2], { id: "rand8", name: "Random graph (8 nodes)", n: 8, random: true, desc: "A random 8-node graph. Press “New random graph” for another." }];
  var ld = { n: 0, edges: [], ls: null, opt: 0, pos: [], start: 0, steps: [], posOf: [] };
  var ldPlayer = new V.Player($("ld-player"), ldStep);
  var ldSvg = $("ld-svg"), LX = 34, LW = 700 - 34 - 10, LB = 200, LT = 16, ldBars = [], ldG = null;
  fillSelect($("ld-pre"), LDP);
  function gray(p) { return p ^ (p >> 1); }
  function ldLoad(id) {
    var p = LDP.filter(function (q) { return q.id === id; })[0]; $("ld-desc").textContent = p.desc; $("ld-new").hidden = !p.random;
    var g = p.random ? randGraph(p.n, 0.4, V.newSeed()) : { n: p.n, edges: p.edges };
    if (g.edges.length < 3) g.edges = [[0, 1], [1, 2], [0, 2]];
    ld.n = g.n; ld.edges = g.edges; ld.ls = L.landscape(g.n, g.edges); ld.opt = Math.max.apply(null, ld.ls.cut);
    var N = ld.ls.N, p2; ld.posOf = new Array(N); for (p2 = 0; p2 < N; p2++) ld.posOf[gray(p2)] = p2;
    $("ld-n").textContent = ld.n;
    ldDraw(); ldTable();
    ldStart(Math.floor(Math.random() * N));
  }
  function bx(mask) { return LX + (ld.posOf[mask] + 0.5) * LW / ld.ls.N; }
  function by(c) { return LB - (LB - LT) * c / ld.edges.length; }
  function ldDraw() {
    ldSvg.innerHTML = ""; ldBars = [];
    var N = ld.ls.N, bw = LW / N, p;
    svg("line", { x1: LX, y1: LB, x2: LX + LW, y2: LB, stroke: "var(--muted)" }, ldSvg);
    svg("text", { x: LX - 4, y: LT + 6, "text-anchor": "end" }, ldSvg).textContent = ld.edges.length;
    svg("text", { x: LX - 4, y: LB, "text-anchor": "end" }, ldSvg).textContent = 0;
    svg("text", { x: LX + LW / 2, y: 224, "text-anchor": "middle" }, ldSvg).textContent = "all " + N + " cuts in Gray-code order (height = edges cut)";
    for (p = 0; p < N; p++) {
      var mask = gray(p), c = ld.ls.cut[mask], cls = "lb" + (ld.ls.isLocal[mask] ? (c === ld.opt ? " glob" : " loc") : "");
      var r = svg("rect", { x: LX + p * bw, y: by(c), width: Math.max(0.8, bw - (N > 300 ? 0.2 : 1)), height: LB - by(c), "class": cls }, ldSvg);
      ldBars[mask] = r;
    }
    ldG = svg("g", null, ldSvg);
    ldSvg.onclick = function (ev) {
      var pt = V.svgPoint(ldSvg, ev), q = Math.floor((pt.x - LX) / LW * N);
      if (q >= 0 && q < N) ldStart(gray(q));
    };
  }
  function ldStart(mask) {
    ld.start = mask;
    var st = L.localSearch(ld.n, ld.edges, L.maskSide(ld.n, mask), "best");
    ld.steps = st.map(function (s) { var m = 0; s.side.forEach(function (b, i) { m |= b << i; }); s.mask = m; return s; });
    ldPlayer.load(ld.steps);
  }
  function ldStep(s, i) {
    ldG.innerHTML = "";
    var pts = ld.steps.slice(0, i + 1).map(function (x) { return [bx(x.mask), by(ld.ls.cut[x.mask])]; });
    if (pts.length > 1) svg("polyline", { points: pts.map(function (q) { return q.join(","); }).join(" "), "class": "path" }, ldG);
    pts.forEach(function (q, k) { svg("circle", { cx: q[0], cy: q[1], r: k === i ? 6 : 4, "class": "pt" + (k === i ? " cur" : "") }, ldG); });
    var sx = bx(ld.start); svg("line", { x1: sx, y1: LB, x2: sx, y2: LB + 8, stroke: "var(--back)", "stroke-width": 3 }, ldG);
    var last = i === ld.steps.length - 1, c = s.cut, msg, kind = "";
    if (i === 0) msg = "Starting cut: <b>" + c + "</b> edges (the purple marker). " + (ld.ls.isLocal[s.mask] ? "Already a local optimum." : "Press Step: flip the node with the largest gain.");
    else { msg = "Flip node " + NAMES[s.flipped] + " (gain +" + s.gain + "): the cut rises to <b>" + c + "</b>. The path only ever goes up, but it jumps around the list because a flip changes one node, not one position."; kind = "k-find"; }
    if (last) {
      kind = "k-done";
      msg += " <br><b>Local optimum reached with " + c + " edges.</b> " + (c === ld.opt ? "That is a global optimum: no cut is better." : "The best possible cut has " + ld.opt + " edges, so this search got stuck " + (ld.opt - c) + " short. Try another start.");
    }
    var nr = $("ld-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    var nLoc = 0, nGlob = 0; ld.ls.isLocal.forEach(function (b, m) { if (b) { nLoc++; if (ld.ls.cut[m] === ld.opt) nGlob++; } });
    V.counters($("ld-cnt"), [["Cut size", c], ["Flips so far", i], ["Local optima", nLoc], ["Global optima", nGlob, "good"], ["Best possible", ld.opt, "good"]]);
  }
  function ldTable() {
    var by = {}, N = ld.ls.N, nl = {};
    ld.ls.end.forEach(function (e) { by[ld.ls.cut[e]] = (by[ld.ls.cut[e]] || 0) + 1; });
    ld.ls.isLocal.forEach(function (b, m) { if (b) nl[ld.ls.cut[m]] = (nl[ld.ls.cut[m]] || 0) + 1; });
    var keys = Object.keys(by).map(Number).sort(function (a, b) { return b - a; });
    $("ld-table").innerHTML = "<thead><tr><th class='num'>Final cut</th><th class='num'>Local optima</th><th class='num'>Starts ending there</th><th class='num'>Share</th></tr></thead><tbody>" +
      keys.map(function (k) { return "<tr><td class='num'><b>" + k + "</b>" + (k === ld.opt ? " <span class='tag-ok'>global</span>" : "") + "</td><td class='num'>" + nl[k] + "</td><td class='num'>" + by[k] + "</td><td class='num'>" + fmt(100 * by[k] / N, 1) + "%</td></tr>"; }).join("") + "</tbody>";
  }
  $("ld-pre").addEventListener("change", function () { ldLoad(this.value); });
  $("ld-new").addEventListener("click", function () { ldLoad("rand8"); });
  $("ld-rand").addEventListener("click", function () { ldStart(Math.floor(Math.random() * ld.ls.N)); });

  /* ================================================================ 3. ANNEALING */
  var SAP = [{ id: "trap", name: "Trap graph (9 nodes)", n: 9, edges: TRAP, desc: "The 9-node trap graph again: the optimum is 13 and plain local search often stops lower." },
    (function () { var g = randGraph(16, 0.22, 42); return { id: "r16", name: "Random graph (16 nodes)", n: 16, edges: g.edges, desc: "A fixed random graph with 16 nodes. The optimum is found by brute force over all 2^15 cuts." }; })(),
    (function () { var g = randGraph(14, 0.45, 7); return { id: "r14", name: "Dense random graph (14 nodes)", n: 14, edges: g.edges, desc: "A denser graph with 14 nodes: many local optima that are close in value." }; })()];
  var sa = { n: 0, edges: [], adj: [], pos: [], side: [], rng: null, T: 1, T0: 1, hist: [], best: [], moves: 0, acc: 0, last: null, hill: 0, opt: 0, seed: V.newSeed() };
  var saView = new V.GraphView($("sa-svg"), { w: W, h: H, names: NAMES, r: 17, drag: true });
  var saRun = new V.Runner($("sa-player"), { step: function () { saStep(1); }, reset: function () { saInit(); }, done: function () { return sa.moves >= 5000; } });
  fillSelect($("sa-pre"), SAP);
  function saLoad(id) {
    var p = SAP.filter(function (q) { return q.id === id; })[0]; $("sa-desc").textContent = p.desc;
    sa.n = p.n; sa.edges = p.edges; sa.adj = L.adjacency(p.n, p.edges); sa.pos = circ(p.n); sa.opt = L.maxCutBrute(p.n, p.edges).best;
    saView.setGraph(sa.pos, sa.edges); saInit();
  }
  function saInit() {
    $("sa-seed").value = sa.seed; sa.rng = V.rng(sa.seed);
    sa.side = []; for (var i = 0; i < sa.n; i++) sa.side.push(sa.rng.int(2));
    var hs = L.localSearch(sa.n, sa.edges, sa.side, "best"); sa.hill = hs[hs.length - 1].cut;
    sa.T = sa.T0; $("sa-T").value = sa.T; $("sa-Tout").textContent = sa.T.toFixed(2);
    var c = L.cutSize(sa.edges, sa.side); sa.hist = [c]; sa.best = [c]; sa.moves = 0; sa.acc = 0; sa.last = null;
    saDraw();
  }
  function saStep(k) {
    for (var q = 0; q < k && sa.moves < 5000; q++) {
      var before = L.cutSize(sa.edges, sa.side);
      var r = L.metropolisStep(sa.adj, sa.side, sa.T, sa.rng); r.before = before; r.T = sa.T; sa.last = r;
      sa.moves++; if (r.accepted) sa.acc++;
      var c = before + (r.accepted ? r.gain : 0);
      sa.hist.push(c); sa.best.push(Math.max(c, sa.best[sa.best.length - 1]));
      if ($("sa-cool").checked) sa.T = Math.max(0.05, sa.T * 0.995);
    }
    $("sa-T").value = sa.T; $("sa-Tout").textContent = sa.T.toFixed(2);
    saDraw();
  }
  function saDraw() {
    var s = sa.side, n = sa.n, c = sa.hist[sa.hist.length - 1], r = sa.last;
    saView.set({ nodeCls: s.map(function (b, v) { return (b ? "b" : "a") + (r && r.v === v ? (r.accepted ? " acc" : " rej") : ""); }), nodeSub: s.map(function (b, v) { return r && r.v === v ? (r.gain > 0 ? "+" : "") + r.gain : ""; }),
      edgeCls: sa.edges.map(function (e) { return s[e[0]] !== s[e[1]] ? "cut" : ""; }) });
    V.linePlot($("sa-plot"), [{ pts: sa.hist, cls: "hot" }, { pts: sa.best, cls: "good" }], { ymin: Math.max(0, Math.min.apply(null, sa.hist) - 1), ymax: sa.opt + 1, xmax: Math.max(100, sa.moves), h: 200, xlabel: "moves",
      hlines: [{ y: sa.opt, label: "optimum " + sa.opt, cls: "good" }, { y: sa.hill, label: "plain local search from this start: " + sa.hill, cls: "alt" }] });
    var msg = "", kind = "";
    if (!r) msg = "A random starting cut with <b>" + c + "</b> edges. Each move proposes flipping one random node. Press <b>Step</b> or <b>Run</b>, and drag the temperature slider while it runs.";
    else {
      var Tn = r.T.toFixed(2);
      if (r.gain >= 0) msg = "Proposed flipping <b>" + NAMES[r.v] + "</b>: the cut changes by " + (r.gain > 0 ? "+" : "") + r.gain + " (" + r.before + " → " + (r.before + r.gain) + "). Not worse, so it is <b>always accepted</b>.";
      else msg = "Proposed flipping <b>" + NAMES[r.v] + "</b>: the cut would drop by " + (-r.gain) + " (" + r.before + " → " + (r.before + r.gain) + "). Acceptance probability e<sup>−" + (-r.gain) + "/" + Tn + "</sup> = <b>" + fmt(r.p, 3) + "</b>. Random number " + fmt(r.u, 3) + (r.accepted ? " is below it, so we <b>accept the worse cut</b>." : " is above it, so we <b>reject</b> the move.");
      kind = r.accepted ? "k-find" : "k-retreat";
    }
    var nr = $("sa-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    var bestNow = sa.best[sa.best.length - 1];
    V.counters($("sa-cnt"), [["Moves", sa.moves], ["Accepted", sa.moves ? Math.round(100 * sa.acc / sa.moves) + "%" : "–"], ["Current cut", c], ["Best so far", bestNow, bestNow === sa.opt ? "good" : ""], ["Optimum", sa.opt, "good"], ["Plain local search", sa.hill], ["Temperature T", sa.T.toFixed(2)]]);
    saRun.count.textContent = "Move " + sa.moves;
    var T = sa.T;
    $("sa-info").innerHTML = "<h4>Chance of accepting a worse move</h4><table class='sb'><thead><tr><th>Cut drops by d</th><th class='num'>e<sup>−d/T</sup></th></tr></thead><tbody>" + [1, 2, 3, 4].map(function (d) { return "<tr><td>" + d + "</td><td class='num'>" + fmt(100 * Math.exp(-d / T), 1) + "%</td></tr>"; }).join("") + "</tbody></table><p class='small-text muted'>At T = " + T.toFixed(2) + ". Hot: almost everything is accepted. Cold: almost nothing worse is accepted, which is plain local search.</p>";
  }
  $("sa-pre").addEventListener("change", function () { saLoad(this.value); });
  $("sa-T").addEventListener("input", function () { sa.T = sa.T0 = +this.value; $("sa-Tout").textContent = sa.T.toFixed(2); saDraw(); });
  $("sa-new").addEventListener("click", function () { saRun.pause(); sa.seed = V.newSeed(); saInit(); });
  $("sa-seed").addEventListener("change", function () { saRun.pause(); sa.seed = Math.max(1, Math.floor(+this.value || 1)); saInit(); });
  $("sa-1000").addEventListener("click", function () { saRun.pause(); saStep(1000); });

  $("fl-pre").value = "trap"; $("ld-pre").value = "trap"; $("sa-pre").value = "r16";
  flLoad("trap"); ldLoad("trap"); saLoad("r16");
})();
