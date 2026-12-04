/* Run with: node tests/greedy-tests.js */
"use strict";
var GA = require("../greedy-algo.js"), assert = require("assert");
var seed = 12345;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
var checks = 0;
function ok(c, m) { checks++; if (!c) { console.error("FAIL: " + m); process.exit(1); } }

/* interval scheduling */
var counter = { start: 0, short: 0, conf: 0, finish: 0 };
for (var it = 0; it < 3000; it++) {
  var n = ri(1, 9), jobs = [];
  for (var i = 0; i < n; i++) { var s = ri(0, 18); jobs.push({ s: s, f: s + ri(1, 7) }); }
  var bf = GA.bruteIntervals(jobs), opt = GA.optimumIntervals(jobs);
  ok(opt.length === bf && GA.isCompatibleSet(jobs, opt), "DP optimum = brute force");
  GA.RULES.forEach(function (r) {
    var g = GA.greedyIntervals(jobs, r.id);
    ok(GA.isCompatibleSet(jobs, g.chosen), "greedy set is compatible: " + r.id);
    /* maximal: no unchosen job is compatible with all chosen */
    jobs.forEach(function (j, k) { if (g.chosen.indexOf(k) < 0) ok(g.chosen.some(function (c) { return GA.conflict(jobs[c], j); }), "maximal"); });
    if (r.id === "finish") ok(g.chosen.length === bf, "earliest finish is optimal");
    else if (g.chosen.length < bf) counter[r.id]++;
  });
}
for (it = 0; it < 200000 && !counter.conf; it++) {
  n = ri(7, 11); jobs = [];
  for (i = 0; i < n; i++) { s = ri(0, 21); jobs.push({ s: s, f: Math.min(24, s + ri(2, 8)) }); }
  if (GA.greedyIntervals(jobs, "conf").chosen.length < GA.optimumIntervals(jobs).length) counter.conf++;
}
ok(counter.start > 0 && counter.short > 0 && counter.conf > 0, "the other three rules fail sometimes: " + JSON.stringify(counter));

/* interval partitioning */
for (it = 0; it < 3000; it++) {
  n = ri(1, 12); jobs = [];
  for (i = 0; i < n; i++) { s = ri(0, 20); jobs.push({ s: s, f: s + ri(1, 8) }); }
  var p = GA.partition(jobs), d = GA.depth(jobs);
  ok(GA.validPartition(jobs, p.label), "partition valid");
  ok(p.used === d.depth, "resources used = depth");
  /* brute-force depth by checking every integer time */
  var bd = 0; for (var t = 0; t < 30; t += 0.5) bd = Math.max(bd, jobs.filter(function (j) { return j.s <= t && t < j.f; }).length);
  ok(bd === d.depth, "depth matches time scan");
}

/* lateness */
var neg = { spt: 0, slack: 0 };
for (it = 0; it < 1500; it++) {
  n = ri(1, 7); jobs = [];
  for (i = 0; i < n; i++) { var tt = ri(1, 8); jobs.push({ t: tt, d: ri(1, 25) }); }
  var best = GA.bruteLateness(jobs), edf = GA.schedule(jobs, GA.edfOrder(jobs)).L;
  ok(edf === best, "EDF optimal " + edf + " vs " + best);
  ["spt", "slack"].forEach(function (r) { if (GA.schedule(jobs, GA.orderByRule(jobs, r)).L > best) neg[r]++; });
  var perm = jobs.map(function (_, k) { return k; }).sort(function () { return rnd() - 0.5; });
  var st = GA.swapSteps(jobs, perm), prev = GA.schedule(jobs, perm).L;
  st.forEach(function (x, k) {
    if (x.kind === "swap") {
      ok(x.L <= x.Lbefore, "swap never increases max lateness");
      ok(x.info.newLa <= x.info.oldLb && x.info.newLb <= x.info.oldLb, "exchange inequalities");
      ok(x.inv === st[k - 1].inv - 1, "each swap removes exactly one inversion");
    }
  });
  ok(GA.inversions(jobs, st[st.length - 1].order) === 0 && st[st.length - 1].L === best, "no inversions -> optimal");
}
ok(neg.spt > 0 && neg.slack > 0, "SPT and slack rules fail sometimes");

/* Dijkstra vs Bellman-Ford */
for (it = 0; it < 3000; it++) {
  n = ri(1, 9); var g = { n: n, directed: rnd() < 0.6, edges: [] }, m = ri(0, 2 * n);
  for (i = 0; i < m; i++) g.edges.push({ u: ri(0, n - 1), v: ri(0, n - 1), w: ri(0, 12) });
  var src = ri(0, n - 1), r = GA.dijkstra(g, src), bf2 = GA.bellmanFord(g, src);
  ok(JSON.stringify(r.dist) === JSON.stringify(bf2), "Dijkstra = Bellman-Ford");
  /* labels of settled nodes never decrease as nodes are extracted */
  var last = -1; r.steps.forEach(function (x) { if (x.kind === "extract") { ok(x.dist[x.u] >= last, "extract order non-decreasing"); last = x.dist[x.u]; } });
  /* predecessor tree reproduces distances */
  r.predE.forEach(function (e, v) { if (e >= 0) { var ed = g.edges[e], u = ed.u === v && !g.directed ? ed.v : ed.u; ok(r.dist[u] + ed.w === r.dist[v], "pred edge tight"); } });
}

/* MST */
var cutOk = 0, cycOk = 0;
for (it = 0; it < 1500; it++) {
  n = ri(2, 7); g = { n: n, directed: false, edges: [] };
  for (i = 1; i < n; i++) g.edges.push({ u: ri(0, i - 1), v: i, w: ri(1, 9) });
  m = ri(0, 6); for (i = 0; i < m; i++) { var a = ri(0, n - 1), b = ri(0, n - 1); if (a !== b) g.edges.push({ u: a, v: b, w: ri(1, 9) }); }
  var K = GA.kruskal(g), P = GA.prim(g, ri(0, n - 1)), B = GA.bruteMST(g);
  ok(K.weight === B && P.weight === B, "Kruskal = Prim = brute force");
  ok(K.chosen.length === n - 1 && P.chosen.length === n - 1, "spanning tree has n-1 edges");
  var less = GA.edgeLess(g);
  K.trace.forEach(function (x) {
    if (x.acc) { /* cut property: x.e is the cheapest edge leaving the cut */
      var inC = {}; x.cut.forEach(function (v) { inC[v] = 1; });
      g.edges.forEach(function (e, k) { if (!!inC[e.u] !== !!inC[e.v]) ok(less(x.e, k) <= 0, "cut property"); });
      cutOk++;
    } else { /* cycle property: the rejected edge is the heaviest on its cycle */
      x.cycle.forEach(function (k) { ok(less(k, x.e) < 0, "cycle property"); }); cycOk++;
    }
  });
  P.trace.forEach(function (x) { x.cross.forEach(function (k) { ok(less(x.e, k) <= 0, "Prim picks cheapest crossing edge"); }); });
}
ok(cutOk > 0 && cycOk > 0, "both properties exercised");

/* clustering */
for (it = 0; it < 400; it++) {
  n = ri(2, 7); var pts = [];
  for (i = 0; i < n; i++) pts.push({ x: rnd() * 100, y: rnd() * 100 });
  var mg = GA.clusterMerges(pts);
  ok(mg.length === n - 1, "n-1 merges");
  for (var k = 1; k <= n; k++) {
    var lab = GA.clusterLabels(n, mg, n - k), nc = Math.max.apply(null, lab) + 1;
    ok(nc === k, "k clusters after n-k merges");
    if (k >= 2) ok(Math.abs(GA.spacing(pts, lab) - GA.bruteSpacing(pts, k)) < 1e-9, "max spacing = brute force (k=" + k + ")");
  }
}

/* Huffman */
for (it = 0; it < 1500; it++) {
  n = ri(2, 6); var f = []; for (i = 0; i < n; i++) f.push(ri(1, 30));
  var H = GA.huffman(f);
  ok(H.bits === GA.bruteHuffman(f), "Huffman cost optimal");
  var kraft = 0; H.codes.forEach(function (c, x) { kraft += Math.pow(2, -c.length); H.codes.forEach(function (d, y) { if (x !== y) ok(d.indexOf(c) !== 0, "prefix free"); }); });
  ok(Math.abs(kraft - 1) < 1e-12, "Kraft sum is 1 for a full tree");
  ok(H.bits >= GA.entropyBits(f) - 1e-9 && H.bits < GA.entropyBits(f) + H.total, "entropy bounds");
}
console.log("all " + checks + " checks passed");
