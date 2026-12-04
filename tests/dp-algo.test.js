/* Tests for dp-algo.js: every DP is checked against brute force or an independent reference on random inputs.
   Run with: node tests/dp-algo.test.js */
"use strict";
var A = require("../dp-algo.js"), assert = require("assert");
var seed = 12345;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
var passed = 0;
function ok(c, msg) { assert.ok(c, msg); passed++; }

/* ---- weighted interval scheduling */
var T = 1500, t;
for (t = 0; t < T; t++) {
  var n = ri(1, 12), raw = [];
  for (var k = 0; k < n; k++) { var s = ri(0, 12), f = s + ri(1, 6); raw.push({ s: s, f: f, w: ri(1, 9) }); }
  var iv = A.sortIntervals(raw), p = A.computeP(iv), tab = A.wisTable(iv, p), tr = A.wisTrace(tab, p);
  ok(tab.M[n] === A.wisBrute(iv).value, "WIS optimum");
  for (var j = 1; j <= n; j++) { // p(j) definition
    var want = 0; for (var i = 1; i < j; i++) if (iv[i - 1].f <= iv[j - 1].s) want = i;
    assert.strictEqual(p[j], want); }
  var sum = 0; tr.chosen.forEach(function (c, a) { sum += iv[c - 1].w; tr.chosen.forEach(function (d, b) { if (a < b) assert.ok(iv[c - 1].f <= iv[d - 1].s || iv[d - 1].f <= iv[c - 1].s, "chosen compatible"); }); });
  ok(sum === tab.M[n], "WIS traceback value");
  // recursion tree: memoised tree has at most 2n+1 nodes; plain call count matches a direct count
  var mt = A.wisTree(iv, p, tab, true, 90);
  ok(mt.shown <= 2 * n + 1, "memo tree size");
  function calls(j) { return j === 0 ? 1 : 1 + calls(p[j]) + calls(j - 1); }
  ok(A.wisCalls(p) === calls(n), "call count");
  var pt = A.wisTree(iv, p, tab, false, 90000);
  ok(pt.shown === calls(n) && !pt.truncated, "plain tree is the full recursion");
}
// slide 9 example: p(8)=1, p(7)=3, p(2)=0
(function () {
  var iv = A.sortIntervals([{ s: 1, f: 4, w: 1 }, { s: 3, f: 5, w: 1 }, { s: 0, f: 6, w: 1 }, { s: 4, f: 7, w: 1 }, { s: 3, f: 8, w: 1 }, { s: 5, f: 9, w: 1 }, { s: 6, f: 10, w: 1 }, { s: 4, f: 11, w: 1 }]);
  var p = A.computeP(iv); assert.strictEqual(p[8], 1); assert.strictEqual(p[7], 3); assert.strictEqual(p[2], 0); passed += 3;
})();

/* ---- knapsack */
for (t = 0; t < T; t++) {
  var n2 = ri(1, 10), items = [], W = ri(0, 25);
  for (k = 0; k < n2; k++) items.push({ v: ri(1, 30), w: ri(1, 12) });
  var kt = A.knapTable(items, W), kr = A.knapTrace(kt, items, W);
  ok(kt.M[n2][W] === A.knapBrute(items, W), "knapsack optimum");
  var wt = 0, vl = 0; kr.chosen.forEach(function (c) { wt += items[c - 1].w; vl += items[c - 1].v; });
  ok(wt <= W && vl === kt.M[n2][W], "knapsack traceback feasible and optimal");
}
(function () { // slide 37
  var it = [{ v: 1, w: 1 }, { v: 6, w: 2 }, { v: 18, w: 5 }, { v: 22, w: 6 }, { v: 28, w: 7 }], kt = A.knapTable(it, 11);
  assert.strictEqual(kt.M[5][11], 40); assert.deepStrictEqual(A.knapTrace(kt, it, 11).chosen, [3, 4]); assert.strictEqual(kt.M[3][5], 18); passed += 3;
})();

/* ---- segmented least squares */
for (t = 0; t < 300; t++) {
  var n3 = ri(2, 10), pts = [], x = 0;
  for (k = 0; k < n3; k++) { x += rnd() * 2 + 0.1; pts.push({ x: x, y: rnd() * 10 }); }
  var c = rnd() * 20, st = A.segTable(pts, c);
  ok(Math.abs(st.OPT[n3] - A.segBrute(pts, c)) < 1e-7, "segmented least squares optimum");
  var segs = A.segTrace(st, n3), cost = 0; segs.forEach(function (s) { cost += s.sse + c; });
  ok(Math.abs(cost - st.OPT[n3]) < 1e-7, "segment traceback cost");
  ok(segs[0].i === 1 && segs[segs.length - 1].j === n3, "segments cover all points");
}
(function () { // exactly collinear points cost nothing beyond c
  var pts = [{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }], st = A.segTable(pts, 1);
  assert.ok(Math.abs(st.OPT[4] - 1) < 1e-9); passed++;
})();

/* ---- sequence alignment */
var letters = "ACGT";
function rs(len) { var s = ""; for (var q = 0; q < len; q++) s += letters[ri(0, 3)]; return s; }
for (t = 0; t < 1200; t++) {
  var xs = rs(ri(0, 5)), ys = rs(ri(0, 5)), delta = ri(0, 4), amis = ri(0, 4);
  var alpha = t % 2 ? function () { return amis; } : function (a, b) { return (a + b === "AG" || a + b === "GA" || a + b === "CT" || a + b === "TC") ? 1 : amis; };
  var at = A.alignTable(xs, ys, delta, alpha), br = A.alignBrute(xs, ys, delta, alpha);
  ok(at.cost === br.cost, "edit distance vs enumeration");
  ok(at.ways[xs.length][ys.length] === br.count, "number of optimal alignments");
  var tr2 = A.alignTrace(at, xs, ys, delta, alpha), cc = 0;
  for (var q = 0; q < tr2.top.length; q++) {
    var a = tr2.top[q], b = tr2.bottom[q];
    if (a === "–" || b === "–") cc += delta; else if (a !== b) cc += alpha(a, b);
  }
  ok(cc === at.cost, "traceback alignment has the optimal cost");
  ok(tr2.top.join("").replace(/–/g, "") === xs && tr2.bottom.join("").replace(/–/g, "") === ys, "alignment spells x and y");
}
(function () { // slide 10
  var at = A.alignTable("PALETTE", "PALATE", 2, function () { return 1; });
  assert.strictEqual(at.cost, 3); assert.strictEqual(at.M[4][4], 1); assert.strictEqual(at.M[7][6], 3); passed += 3;
})();

/* ---- Bellman-Ford */
function randGraph(allowNeg) {
  var n = ri(2, 7), edges = [], pot = [], v;
  for (v = 0; v < n; v++) pot.push(ri(0, 5));
  var m = ri(1, n * 3);
  for (var q = 0; q < m; q++) {
    var u = ri(0, n - 1), w = ri(0, n - 1); if (u === w) continue;
    var c = allNeg() ? ri(-6, 8) : ri(0, 6) + pot[u] - pot[w]; // potentials give negative edges but no negative cycle
    edges.push({ u: u, v: w, c: c });
  }
  function allNeg() { return allowNeg; }
  return { n: n, edges: edges, t: ri(0, n - 1) };
}
var negSeen = 0, posSeen = 0;
for (t = 0; t < 3000; t++) {
  var g = randGraph(t % 2 === 0), fw = A.floydWarshall(g.n, g.edges);
  // the whole-graph question: negative cycle anywhere? use the virtual sink
  var gs = A.withSink(g), rs0 = A.bellmanFord(gs, false), rs1 = A.bellmanFord(gs, true);
  ok(rs0.hasNegCycle === fw.neg, "negative cycle detection with a virtual sink");
  ok(rs1.hasNegCycle === fw.neg, "negative cycle detection with early stop");
  if (rs0.hasNegCycle) {
    negSeen++;
    var cy = rs0.negCycle, tot = 0;
    ok(cy.total < 0, "extracted cycle is negative");
    for (var z = 0; z < cy.edges.length; z++) {
      var e = gs.edges[cy.edges[z]]; tot += e.c;
      ok(e.u === cy.nodes[z] && e.v === cy.nodes[(z + 1) % cy.nodes.length], "extracted cycle is a closed directed walk");
    }
    ok(tot === cy.total, "cycle total");
  } else {
    posSeen++;
    ok(rs0.rows === gs.n, "full run computes rows up to n");
  }
  // distances to t when there is no negative cycle anywhere: compare with Floyd-Warshall
  if (!fw.neg) {
    var r = A.bellmanFord(g, false), re = A.bellmanFord(g, true), tree = A.spTree(re);
    ok(!r.hasNegCycle && !re.hasNegCycle, "no cycle reported");
    for (var v2 = 0; v2 < g.n; v2++) {
      ok(r.M[g.n - 1][v2] === fw.D[v2][g.t], "OPT(n-1, v) equals the Floyd-Warshall distance");
      ok(re.dist[v2] === fw.D[v2][g.t], "early stop gives the same distances");
      if (v2 !== g.t && fw.D[v2][g.t] < A.INF) {
        var path = A.pathTo(re, tree, v2), len = 0;
        ok(path[path.length - 1] === g.t, "tree path reaches t");
        for (var s2 = 0; s2 < path.length - 1; s2++) len += g.edges[tree[path[s2]]].c;
        ok(len === fw.D[v2][g.t], "tree path has the shortest length");
      }
    }
    ok(re.rows <= r.rows, "early stop never does more rounds");
    // OPT(i, v) is the best path with at most i edges: check against exhaustive walk search for small i
    for (var i3 = 0; i3 <= Math.min(3, g.n); i3++) for (var v3 = 0; v3 < g.n; v3++) {
      var best = v3 === g.t ? 0 : A.INF;
      (function walk(u, left, len) { if (u === g.t && len < best) best = len; if (left === 0) return; g.edges.forEach(function (e) { if (e.u === u) walk(e.v, left - 1, len + e.c); }); })(v3, i3, 0);
      ok(r.M[i3][v3] === best, "OPT(i, v) = best walk with at most i edges");
    }
  }
}
ok(negSeen > 100 && posSeen > 100, "both kinds of graphs were generated (" + negSeen + " negative, " + posSeen + " fine)");
// a negative cycle through t itself: no virtual sink needed
(function () {
  var g = { n: 3, t: 0, edges: [{ u: 1, v: 0, c: 2 }, { u: 0, v: 2, c: -3 }, { u: 2, v: 1, c: 0 }] };
  var r = A.bellmanFord(g, false); assert.ok(r.hasNegCycle && r.negCycle.total < 0); passed += 2;
})();
console.log("dp-algo tests passed: " + passed + " assertions (" + negSeen + " negative-cycle graphs, " + posSeen + " graphs without).");
