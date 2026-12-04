/* Chapter 13 page: contention resolution, randomised quicksort, Karger's contraction. Algorithms are in random-algo.js. */
(function () {
  "use strict";
  var R = window.RandomAlgo, V = window.ADViz, $ = V.$, svg = V.svg, fmt = V.fmt;
  var NAMES = "ABCDEFGHIJKLMNOPQRST".split("");
  var W = 560, H = 330;
  function fillSelect(sel, list) { list.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name; sel.appendChild(o); }); }
  function seedOf(id) { return Math.max(1, Math.floor(+$(id).value || 1)); }

  /* ================================================================ 1. CONTENTION RESOLUTION */
  var cr = { n: 20, c: 1, p: 0.05, seed: V.newSeed(), rng: null, round: 0, ok: 0, done: [], doneCount: 0, last: null, est: [] };
  var crRun = new V.Runner($("cr-player"), { step: function () { crRound(); crDraw(); }, reset: function () { crInit(false); }, done: function () { return cr.doneCount === cr.n; } });
  var crSvg = $("cr-svg"), crCells = [];
  function crInit(rebuild) {
    cr.n = +$("cr-n").value; cr.c = +$("cr-c").value; cr.p = Math.min(1, cr.c / cr.n);
    $("cr-nout").textContent = cr.n; $("cr-cout").textContent = cr.c === 1 ? "1/n" : fmt(cr.c, 1) + "/n";
    $("cr-seed").value = cr.seed; cr.rng = V.rng(cr.seed);
    cr.round = 0; cr.ok = 0; cr.done = []; for (var i = 0; i < cr.n; i++) cr.done.push(false);
    cr.doneCount = 0; cr.last = null; cr.est = [];
    if (rebuild !== false) crBuild();
    crDraw();
  }
  function crBuild() {
    var n = cr.n, cols = Math.min(n, 10), rows = Math.ceil(n / cols), cell = Math.min(54, 560 / cols), Wd = 560, Ht = rows * cell + 8;
    crSvg.setAttribute("viewBox", "0 0 " + Wd + " " + Ht); crSvg.innerHTML = ""; crCells = [];
    var x0 = (Wd - cols * cell) / 2;
    for (var i = 0; i < n; i++) {
      var cx = x0 + (i % cols + 0.5) * cell, cy = 4 + (Math.floor(i / cols) + 0.5) * cell;
      var c = svg("circle", { cx: cx, cy: cy, r: cell * 0.36, "class": "cr-c" }, crSvg);
      var t = svg("text", { x: cx, y: cy, "class": "cr-t" }, crSvg); t.textContent = i + 1;
      crCells.push(c);
    }
  }
  function crRound() {
    var asking = R.contentionRound(cr.n, cr.p, cr.rng), win = -1, wasted = false;
    cr.round++;
    if (asking.length === 1) { cr.ok++; win = asking[0]; if (!cr.done[win]) { cr.done[win] = true; cr.doneCount++; } else wasted = true; }
    cr.last = { asking: asking, win: win, wasted: wasted };
    if (cr.est.length < 30000) cr.est.push(cr.ok / cr.round);
  }
  function crDraw() {
    var n = cr.n, l = cr.last, exact = R.successProb(n, cr.p), e1 = 1 / Math.E;
    crCells.forEach(function (c, i) {
      var cls = "cr-c" + (cr.done[i] ? " done" : "");
      if (l && l.asking.indexOf(i) >= 0) cls += l.win === i ? " win" : " ask";
      c.setAttribute("class", cls);
    });
    var msg = "", kind = "";
    if (!l) msg = "Each round, every process flips a coin that lands “ask” with probability p = " + (cr.c === 1 ? "1/n = " : "") + fmt(cr.p, 3) + ". The resource serves a process only when <b>exactly one</b> asks. Press <b>Step</b> to play one round.";
    else if (l.asking.length === 0) { msg = "Round " + cr.round + ": nobody asked. The round is wasted."; kind = "k-retreat"; }
    else if (l.asking.length === 1) { msg = "Round " + cr.round + ": only process <b>" + (l.win + 1) + "</b> asked, so it gets through" + (l.wasted ? " (but it had already succeeded earlier, so this round does not help anyone new)." : ". ✓"); kind = "k-augment"; }
    else { msg = "Round " + cr.round + ": <b>" + l.asking.length + "</b> processes asked (" + l.asking.slice(0, 8).map(function (x) { return x + 1; }).join(", ") + (l.asking.length > 8 ? ", …" : "") + "). Collision: all of them are blocked."; kind = "k-stuck"; }
    if (cr.doneCount === n) { msg += " <br><b>Every process has got through at least once</b>, after " + cr.round + " rounds. The bound 2⌈en⌉ ln n = " + fmt(R.contentionBound(n), 0) + " rounds holds with probability ≥ 1 − 1/n when p = 1/n."; kind = "k-done"; }
    var nr = $("cr-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    V.counters($("cr-cnt"), [["Rounds", cr.round], ["Rounds with exactly one asker", cr.ok], ["Success rate so far", cr.round ? fmt(cr.ok / cr.round, 3) : "–"], ["Exact for this p", fmt(exact, 3), "good"], ["Lower bound 1/e", fmt(e1, 3)],
      ["Processes through", cr.doneCount + " / " + n], ["2⌈en⌉ ln n", fmt(R.contentionBound(n), 0)]]);
    crRun.count.textContent = "Round " + cr.round;
    V.linePlot($("cr-plot"), [{ pts: cr.est, cls: "hot" }], { ymin: 0, ymax: 1, xmax: Math.max(50, cr.round), h: 190, xlabel: "rounds",
      hlines: [{ y: exact, label: "exact " + fmt(exact, 3), cls: "good" }, { y: e1, label: "1/e = 0.368", cls: "bad" }] });
    var pts = [], pmax = Math.min(1, 4 / n), q; for (q = 0; q <= 60; q++) pts.push(R.successProb(n, pmax * q / 60));
    V.linePlot($("cr-curve"), [{ pts: pts, cls: "" }], { ymin: 0, ymax: 0.6, xmax: 60, h: 150, xlabel: "p from 0 to " + fmt(pmax, 2),
      hlines: [{ y: exact, label: "p = " + fmt(cr.p, 3) + ": " + fmt(exact, 3), cls: "alt" }] });
    $("cr-info").innerHTML = "<h4>The numbers</h4><p>A given process gets through in a round with probability p(1 − p)<sup>n−1</sup> = " + fmt(cr.p * Math.pow(1 - cr.p, n - 1), 4) + ".</p><p>Some process gets through with probability n·p(1 − p)<sup>n−1</sup> = <b>" + fmt(exact, 3) + "</b>.</p>" +
      "<p class='small-text muted'>The curve is highest exactly at p = 1/n. Too small a p wastes rounds on silence, too large a p causes collisions. For p = 1/n the value is (1 − 1/n)<sup>n−1</sup>, which stays between 1/e and 1/2.</p>";
  }
  $("cr-n").addEventListener("input", function () { crRun.pause(); crInit(true); });
  $("cr-c").addEventListener("input", function () { crRun.pause(); crInit(false); });
  $("cr-new").addEventListener("click", function () { crRun.pause(); cr.seed = V.newSeed(); crInit(false); });
  $("cr-seed").addEventListener("change", function () { crRun.pause(); cr.seed = seedOf("cr-seed"); crInit(false); });
  $("cr-5000").addEventListener("click", function () { crRun.pause(); for (var i = 0; i < 5000; i++) crRound(); crDraw(); });

  /* ================================================================ 2. QUICKSORT */
  var qs = { arr: [], rule: "random", steps: [], seed: V.newSeed() };
  var qsPlayer = new V.Player($("qs-player"), qsStep);
  var qsSvg = $("qs-svg");
  function qsInput(rng) {
    var kind = $("qs-in").value, n = +$("qs-n").value, a = [], i;
    if (kind === "custom") { a = $("qs-list").value.split(/[\s,;]+/).filter(Boolean).map(Number).filter(function (x) { return isFinite(x); }).slice(0, 40); if (a.length < 2) a = [2, 1]; return a; }
    if (kind === "sorted") { for (i = 1; i <= n; i++) a.push(i); return a; }
    if (kind === "rev") { for (i = n; i >= 1; i--) a.push(i); return a; }
    return R.shuffled(n, rng);
  }
  function qsInit() {
    $("qs-seed").value = qs.seed; $("qs-nout").textContent = $("qs-n").value;
    $("qs-list").hidden = $("qs-in").value !== "custom"; $("qs-list").parentNode.hidden = $("qs-in").value !== "custom";
    $("qs-n").parentNode.hidden = $("qs-in").value === "custom";
    qs.rule = $("qs-rule").value;
    qs.arr = qsInput(V.rng(qs.seed));
    qs.steps = []; var rng = V.rng(qs.seed + 7);
    var res = R.quicksort(qs.arr, qs.rule, rng, function (s) { qs.steps.push(s); });
    qs.total = res.comps;
    var mx = Math.max.apply(null, qs.arr), n = qs.arr.length, bw = 540 / n;
    qsSvg.setAttribute("viewBox", "0 0 560 240"); qsSvg.innerHTML = "";
    qs.bars = []; qs.txt = [];
    qs.arr.forEach(function (v, i) {
      qs.bars.push(svg("rect", { x: 10 + i * bw + 1, width: Math.max(1, bw - 2), rx: 2, "class": "qb" }, qsSvg));
      qs.txt.push(svg("text", { x: 10 + i * bw + bw / 2, y: 234, "class": "qt" }, qsSvg));
    });
    qs.max = mx; qs.bw = bw;
    qsPlayer.load(qs.steps);
    qsStats(null);
  }
  function qsStep(s, idx) {
    var n = qs.arr.length, pv = s.value, i;
    s.arr.forEach(function (v, k) {
      var h = 8 + (205 - 8) * v / qs.max, cls = "qb";
      var inSeg = k >= s.lo && k <= s.hi && s.kind !== "start" && s.kind !== "single";
      if (s.sorted[k] && !(s.kind === "split" && inSeg && v === pv)) cls += " done";
      else if (s.kind === "pick" && inSeg) cls += k === s.pivot ? " hot" : " plain";
      else if (s.kind === "split" && inSeg) cls += v < pv ? " lo" : v > pv ? " hi" : " hot";
      else if (s.kind === "single" && k === s.lo) cls += " done";
      else cls += s.kind === "start" ? " plain" : " dim";
      qs.bars[k].setAttribute("class", cls); qs.bars[k].setAttribute("y", 220 - h); qs.bars[k].setAttribute("height", h);
      qs.txt[k].textContent = n <= 24 ? v : "";
    });
    var last = idx === qs.steps.length - 1, len = s.hi - s.lo + 1, msg = "", kind = "";
    if (s.kind === "start") msg = "The unsorted input (" + n + " items). Quicksort works on one block at a time: choose a pivot, compare every other item with it, and split into smaller and larger.";
    else if (s.kind === "pick") { msg = "Block of " + len + " items (positions " + (s.lo + 1) + " to " + (s.hi + 1) + "). Pivot " + (qs.rule === "random" ? "chosen <b>at random</b>" : "= the <b>first</b> item") + ": value <b>" + s.arr[s.pivot] + "</b>. Comparing the other " + (len - 1) + " items with it will cost " + (len - 1) + " comparisons."; kind = "k-find"; }
    else if (s.kind === "split") { msg = "After comparing: " + s.nless + " smaller item" + (s.nless === 1 ? "" : "s") + " go left, " + (len - s.nless - s.neq) + " larger go right. Pivot <b>" + pv + "</b> is now in its final place. Comparisons so far: <b>" + s.comps + "</b>."; kind = "k-augment"; }
    else if (s.kind === "single") msg = "A block with one item is already sorted.";
    if (last) { kind = "k-done"; msg += " <br><b>Sorted.</b> Total comparisons: " + qs.total + ". For comparison: a random pivot needs about " + fmt(R.expectedComparisons(n), 1) + " on average, the worst case is n(n−1)/2 = " + n * (n - 1) / 2 + "."; }
    var nr = $("qs-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    var splits = 0; for (i = 0; i <= idx; i++) if (qs.steps[i].kind === "split") splits++;
    V.counters($("qs-cnt"), [["Comparisons so far", s.comps], ["Partition steps", splits], ["Average for a random pivot", fmt(R.expectedComparisons(n), 1), "good"], ["Worst case n(n−1)/2", n * (n - 1) / 2, "bad"], ["This run, in total", qs.total]]);
  }
  function qsMany() {
    var runs = +$("qs-runs").value, rule = $("qs-rule").value, kind = $("qs-in").value, rng = V.rng(qs.seed + 1000), pr = V.rng(qs.seed + 2000), comps = [], n = qs.arr.length, fixed = qs.arr, i, sum = 0;
    for (i = 0; i < runs; i++) {
      var inp = kind === "perm" ? R.shuffled(n, rng) : fixed, c = R.quicksort(inp, rule, pr).comps; comps.push(c); sum += c;
    }
    var mn = Math.min.apply(null, comps), mx = Math.max.apply(null, comps), nb = Math.min(32, mx - mn + 1), bwid = Math.ceil((mx - mn + 1) / nb); nb = Math.ceil((mx - mn + 1) / bwid);
    var bins = []; for (i = 0; i < nb; i++) bins.push({ x: mn + i * bwid, n: 0, label: mn + i * bwid });
    comps.forEach(function (c) { bins[Math.floor((c - mn) / bwid)].n++; });
    var mean = sum / runs, theory = R.expectedComparisons(n), span = nb * bwid, marks = [{ pos: (mean - mn + 0.5) / span, label: "mean " + fmt(mean, 1), cls: "good" }];
    if (theory >= mn && theory <= mn + span) marks.push({ pos: (theory - mn + 0.5) / span, label: "2(n+1)Hₙ−4n = " + fmt(theory, 1), cls: "alt", dy: 14 });
    V.histogram($("qs-hist"), bins, { marks: marks, xlabel: "comparisons in one run (bars group " + bwid + " value" + (bwid > 1 ? "s" : "") + ")", h: 210 });
    var sd = Math.sqrt(comps.reduce(function (a, c) { return a + (c - mean) * (c - mean); }, 0) / runs), over = comps.filter(function (c) { return c > 1.5 * mean; }).length;
    qsStats({ runs: runs, mean: mean, sd: sd, mn: mn, mx: mx, over: over, theory: theory, worst: n * (n - 1) / 2 });
  }
  function qsStats(s) {
    if (!s) { $("qs-stats").innerHTML = "<p class='small-text muted'>Press “Sort again many times” to see the spread of the comparison count.</p>"; V.histogram($("qs-hist"), [], { empty: "Press “Sort again many times”" }); return; }
    $("qs-stats").innerHTML = "<h4>Over " + s.runs + " runs (n = " + qs.arr.length + ")</h4><p>Mean <b>" + fmt(s.mean, 1) + "</b>, standard deviation " + fmt(s.sd, 1) + ", fewest " + s.mn + ", most " + s.mx + ". Runs above 1.5 × mean: " + s.over + " (" + fmt(100 * s.over / s.runs, 1) + "%).</p>" +
      "<p>Theory for a random pivot: expected 2(n+1)H<sub>n</sub> − 4n = <b>" + fmt(s.theory, 1) + "</b>. Worst case n(n−1)/2 = " + s.worst + ".</p>" +
      (s.mn === s.mx ? "<p class='small-text muted'>Every run took exactly the same number of comparisons: with this input and pivot rule there is nothing random to vary.</p>" : "");
  }
  ["qs-in", "qs-n", "qs-rule"].forEach(function (id) { $(id).addEventListener("input", function () { qsInit(); }); });
  $("qs-list").addEventListener("change", qsInit);
  $("qs-new").addEventListener("click", function () { qs.seed = V.newSeed(); qsInit(); });
  $("qs-seed").addEventListener("change", function () { qs.seed = seedOf("qs-seed"); qsInit(); });
  $("qs-many").addEventListener("click", qsMany);

  /* ================================================================ 3. KARGER */
  function ring(cx, cy, rx, ry, n, off) { var p = []; for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + 2 * Math.PI * i / n + (off || 0); p.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }); } return p; }
  function K4(o) { return [[o, o + 1], [o, o + 2], [o, o + 3], [o + 1, o + 2], [o + 1, o + 3], [o + 2, o + 3]]; }
  var KP = [
    { id: "two4", name: "Two 4-cliques joined by 2 edges (n = 8)", desc: "Two tightly knit groups with only two edges between them: the min cut has 2 edges. Random contraction usually merges inside a group first, which is why it works.",
      n: 8, edges: K4(0).concat(K4(4), [[3, 4], [2, 5]]), pos: [{ x: 90, y: 70 }, { x: 90, y: 260 }, { x: 210, y: 70 }, { x: 210, y: 260 }, { x: 350, y: 70 }, { x: 350, y: 260 }, { x: 470, y: 70 }, { x: 470, y: 260 }] },
    { id: "cycle", name: "Cycle with 8 nodes", desc: "Every cut of a cycle needs at least 2 edges, and any two edges give one. Very many minimum cuts, so a single run succeeds often.",
      n: 8, edges: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return [i, (i + 1) % 8]; }), pos: ring(W / 2, H / 2, 200, 125, 8) },
    { id: "petersen", name: "Petersen graph (n = 10)", desc: "Ten nodes, 15 edges, every node has 3 neighbours. The min cut has 3 edges (cut off one node), and there are only 10 such cuts, so a single run rarely succeeds.",
      n: 10, edges: [0, 1, 2, 3, 4].map(function (i) { return [i, (i + 1) % 5]; }).concat([0, 1, 2, 3, 4].map(function (i) { return [i, i + 5]; }), [0, 1, 2, 3, 4].map(function (i) { return [5 + i, 5 + (i + 2) % 5]; })), pos: ring(W / 2, H / 2, 150, 130, 5).concat(ring(W / 2, H / 2, 75, 65, 5)) },
    { id: "grid", name: "3 × 3 grid (n = 9)", desc: "Nine nodes on a grid. The corners have only 2 edges, so the min cut is 2.",
      n: 9, edges: [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8]], pos: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return { x: 120 + (i % 3) * 160, y: 55 + Math.floor(i / 3) * 110 }; }) },
    { id: "rand", name: "Random connected graph (n = 9)", random: true, desc: "A random connected graph. Press “New random graph” for another." }
  ];
  var kg = { n: 0, edges: [], pos: [], minc: null, cstar: [], seed: V.newSeed(), steps: [], res: null, lab: [], tr: null };
  var kgPlayer = new V.Player($("kg-player"), kgStep);
  var kgView = new V.GraphView($("kg-svg"), { w: W, h: H, names: NAMES, r: 17, posFn: kgCen });
  fillSelect($("kg-pre"), KP);
  function kgCen(i) {
    var rep = kg.lab[i], sx = 0, sy = 0, c = 0;
    if (rep === undefined) return kg.pos[i];
    for (var k = 0; k < kg.n; k++) if (kg.lab[k] === rep) { sx += kg.pos[k].x; sy += kg.pos[k].y; c++; }
    return { x: sx / c, y: sy / c };
  }
  function kgLoad(id) {
    var p = KP.filter(function (q) { return q.id === id; })[0]; $("kg-desc").textContent = p.desc; $("kg-newg").hidden = !p.random;
    if (p.random) {
      var r = V.rng(V.newSeed()), e;
      do { e = []; for (var i = 0; i < 9; i++) for (var j = i + 1; j < 9; j++) if (r() < 0.35) e.push([i, j]); } while (!R.connected(9, e));
      kg.n = 9; kg.edges = e; kg.pos = ring(W / 2, H / 2, 200, 125, 9);
    } else { kg.n = p.n; kg.edges = p.edges.map(function (e) { return e.slice(); }); kg.pos = p.pos.map(function (q) { return { x: q.x, y: q.y }; }); }
    kg.minc = R.minCutBrute(kg.n, kg.edges);
    kg.cstar = kg.edges.map(function (e) { return kg.minc.side[e[0]] !== kg.minc.side[e[1]]; });
    kg.lab = []; for (var q = 0; q < kg.n; q++) kg.lab.push(q);
    kgView.setGraph(kg.pos, kg.edges); kgView.pos = kg.pos; kgView.o.onMoved = function () {};
    kgRun(); trReset();
  }
  function kgRun() {
    $("kg-seed").value = kg.seed;
    var res = R.karger(kg.n, kg.edges, V.rng(kg.seed), true); kg.res = res;
    var steps = [{ kind: "init", lab: identity() }];
    res.steps.forEach(function (s, k) {
      var after = k + 1 < res.steps.length ? res.steps[k + 1].labelBefore : res.label;
      steps.push({ kind: "pick", lab: s.labelBefore, s: s, k: k });
      steps.push({ kind: "merge", lab: after, s: s, k: k, final: k === res.steps.length - 1 });
    });
    kg.steps = steps; kgPlayer.load(steps);
  }
  function identity() { var a = []; for (var i = 0; i < kg.n; i++) a.push(i); return a; }
  function kgStep(st) {
    var lab = st.lab, n = kg.n, E = kg.edges, k;
    kg.lab = lab;
    var groups = {}, reps = [];
    lab.forEach(function (g, v) { (groups[g] = groups[g] || []).push(v); });
    reps = Object.keys(groups).map(Number);
    var seen = {}, mult = {}, firstOf = [], loops = 0, crossing = 0, cstarLeft = 0;
    E.forEach(function (e, i) {
      var a = lab[e[0]], b = lab[e[1]];
      if (a === b) { firstOf.push(-2); loops++; return; }
      crossing++; if (kg.cstar[i]) cstarLeft++;
      var key = Math.min(a, b) + "_" + Math.max(a, b);
      mult[key] = (mult[key] || 0) + 1;
      if (seen[key] === undefined) { seen[key] = i; firstOf.push(-1); } else firstOf.push(seen[key]);
    });
    var finalState = st.kind === "merge" && st.final, edgeCls = [], edgeLab = [];
    E.forEach(function (e, i) {
      var a = lab[e[0]], b = lab[e[1]];
      if (firstOf[i] !== -1) { edgeCls.push("hide"); edgeLab.push(""); return; }
      var key = Math.min(a, b) + "_" + Math.max(a, b), m = mult[key];
      var cls = finalState ? "cut" : "";
      if (st.kind === "pick") { var pe = E[st.s.pick], pk = Math.min(lab[pe[0]], lab[pe[1]]) + "_" + Math.max(lab[pe[0]], lab[pe[1]]); if (pk === key) cls = "pick"; }
      edgeCls.push(cls); edgeLab.push(m > 1 ? "×" + m : "");
    });
    var nodeCls = [], nodeSub = [], nodeR = [], sideOf = {};
    if (finalState) reps.forEach(function (r, q) { sideOf[r] = q; });
    for (k = 0; k < n; k++) {
      var g = groups[lab[k]], isRep = lab[k] === k;
      nodeCls.push(isRep ? (finalState ? (sideOf[k] ? "b" : "a") : (g.length > 1 ? "cov" : "")) : "hide");
      nodeSub.push(isRep && g.length > 1 ? g.map(function (v) { return NAMES[v]; }).join("").slice(0, 7) : "");
      nodeR.push(isRep ? 17 + Math.min(14, 4 * (g.length - 1)) : 17);
    }
    kgView.set({ nodeCls: nodeCls, nodeSub: nodeSub, nodeR: nodeR, edgeCls: edgeCls, edgeLab: edgeLab });
    kgView.edges.forEach(function (e, i) { kgView.eEls[i].line.style.strokeWidth = edgeCls[i] === "hide" ? "" : (3 + Math.min(8, 1.5 * (edgeLab[i] ? +edgeLab[i].slice(1) : 1))) + "px"; });
    // narration
    var k0 = reps.length, alive = cstarLeft === kg.minc.cut, msg = "", kind = "";
    var cut = finalState ? crossing : null;
    if (st.kind === "init") msg = "The graph has " + n + " nodes and " + E.length + " edges. Its minimum cut has <b>" + kg.minc.cut + "</b> edges (found by brute force over all " + Math.pow(2, n - 1) + " splits). Each step will pick a random edge and merge its ends. Press <b>Step</b>.";
    else if (st.kind === "pick") {
      var pe2 = E[st.s.pick], bad = kg.cstar[st.s.pick], pr = cstarLeft / crossing;
      msg = "<b>" + k0 + "</b> super-nodes and <b>" + crossing + "</b> edges (parallel edges counted separately). Pick one edge uniformly at random: " + NAMES[pe2[0]] + "–" + NAMES[pe2[1]] + ". " +
        "The chance of hitting an edge of the min cut was " + cstarLeft + "/" + crossing + " = " + fmt(pr, 3) + " (at most 2/" + k0 + " = " + fmt(2 / k0, 3) + ").";
      if (bad) { msg += " <b>Unlucky: this edge belongs to the min cut we are tracking.</b> Merging its ends destroys that cut."; kind = "k-stuck"; } else kind = "k-find";
    } else {
      msg = "Contract: super-nodes " + groups[st.s.a].concat(groups[st.s.a] ? [] : []).map(function (v) { return NAMES[v]; }).join("") + " now form one node. Self-loops (" + loops + " so far) are dropped. <b>" + k0 + "</b> super-node" + (k0 === 1 ? "" : "s") + " left.";
      kind = "k-augment";
    }
    if (finalState) {
      kind = "k-done";
      msg += " <br><b>Two super-nodes remain: the cut found has " + cut + " edge" + (cut === 1 ? "" : "s") + ".</b> " + (cut === kg.minc.cut ? "This is a minimum cut. ✓ This run was lucky: success is only guaranteed with probability ≥ 2/(n(n−1)) = " + fmt(R.kargerLowerBound(n), 4) + "." : "The minimum is " + kg.minc.cut + ", so this run failed. Try a new random run or repeat many trials below.");
    }
    var nr = $("kg-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    V.counters($("kg-cnt"), [["Super-nodes", k0], ["Edges left (no loops)", crossing], ["Tracked min cut still alive", alive ? "yes" : "no", alive ? "good" : "bad"], ["Min cut (brute force)", kg.minc.cut, "good"], ["Cut found", finalState ? cut : "–", finalState ? (cut === kg.minc.cut ? "good" : "bad") : ""]]);
    $("kg-info").innerHTML = "<h4>Super-nodes</h4><p>" + reps.map(function (r) { return "{" + groups[r].map(function (v) { return NAMES[v]; }).join("") + "}"; }).join(" ") + "</p>" +
      "<h4>Why it usually works</h4><p class='small-text'>With k super-nodes, each has at least λ = " + kg.minc.cut + " edges (else a smaller cut would exist), so at least kλ/2 edges exist in total. The chance that the pick is one of the λ min-cut edges is at most λ / (kλ/2) = <b>2/k</b>. Surviving every step has probability at least</p>" +
      "<div class='formula-box'>(1 − 2/n)(1 − 2/(n−1)) ⋯ (1 − 2/3) = 2 / (n(n − 1)) = " + fmt(R.kargerLowerBound(n), 4) + "</div>";
  }
  $("kg-pre").addEventListener("change", function () { kgLoad(this.value); });
  $("kg-newg").addEventListener("click", function () { kgLoad("rand"); });
  $("kg-new").addEventListener("click", function () { kg.seed = V.newSeed(); kgRun(); trReset(); });
  $("kg-seed").addEventListener("change", function () { kg.seed = seedOf("kg-seed"); kgRun(); trReset(); });

  /* repeated trials */
  function trReset() { kg.tr = { count: 0, hist: {}, best: Infinity, firstBest: 0, succ: 0, rng: V.rng(kg.seed + 5000) }; trDraw(); }
  function trRun(t) {
    var tr = kg.tr;
    for (var i = 0; i < t; i++) {
      var c = R.karger(kg.n, kg.edges, tr.rng).cut; tr.count++; tr.hist[c] = (tr.hist[c] || 0) + 1;
      if (c < tr.best) { tr.best = c; tr.firstBest = tr.count; }
      if (c === kg.minc.cut) tr.succ++;
    }
    trDraw();
  }
  function trDraw() {
    var tr = kg.tr, keys = Object.keys(tr.hist).map(Number), n = kg.n, lo = kg.minc.cut, hi = Math.max.apply(null, keys.concat([lo + 2])), bins = [], c;
    if (tr.count) for (c = lo; c <= hi; c++) bins.push({ x: c, n: tr.hist[c] || 0, cls: c === lo ? "good" : "" });
    V.histogram($("kg-hist"), bins, { empty: "Press “+10 trials”", xlabel: "size of the cut found by one trial", h: 190 });
    var bound = R.kargerLowerBound(n), N = R.kargerTrials(n), rate = tr.count ? tr.succ / tr.count : 0;
    V.counters($("kg-tcnt"), [["Trials run", tr.count], ["Trials that hit a min cut", tr.succ], ["Hit rate", tr.count ? fmt(100 * rate, 2) + "%" : "–", ""], ["Guaranteed hit rate ≥", fmt(100 * bound, 2) + "%"],
      ["Best cut found", tr.count ? tr.best : "–", tr.best === kg.minc.cut ? "good" : ""], ["True min cut", kg.minc.cut, "good"]]);
    $("kg-tinfo").innerHTML = "<h4>How many trials are enough?</h4><p class='small-text'>Each trial succeeds with probability at least p = 2/(n(n−1)) = " + fmt(bound, 4) + ". After N trials all of them fail with probability at most (1 − p)<sup>N</sup>. Choosing N = C(n,2)·ln n = <b>" + N + "</b> makes that at most 1/n = " + fmt(1 / n, 3) + ": (1 − p)<sup>" + N + "</sup> = " + fmt(Math.pow(1 - bound, N), 3) + ".</p>" +
      (tr.count ? "<p class='small-text'>So far: " + (tr.best === kg.minc.cut ? "the best cut equals the minimum cut, first found at trial " + tr.firstBest + "." : "the best cut found has " + tr.best + " edges, the minimum is " + kg.minc.cut + ".") + " In practice the real hit rate (" + fmt(100 * rate, 1) + "%) is usually far above the guaranteed bound.</p>" : "<p class='small-text muted'>No trials yet.</p>");
  }
  [].forEach.call(document.querySelectorAll("#kg .toolbar [data-t]"), function (b) { b.addEventListener("click", function () { trRun(+b.getAttribute("data-t")); }); });
  $("kg-rec").addEventListener("click", function () { trRun(R.kargerTrials(kg.n)); });
  $("kg-treset").addEventListener("click", trReset);

  crInit(true); qsInit(); $("kg-pre").value = "two4"; kgLoad("two4");
})();
