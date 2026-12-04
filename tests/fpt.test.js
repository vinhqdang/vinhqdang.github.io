/* Node tests for fpt-algo.js (and the brute force vertex cover from approx-algo.js): node tests/fpt.test.js */
var F = require("../fpt-algo.js"), A = require("../approx-algo.js"), V = require("../approx-viz.js"), assert = require("assert");
var r = V.rng(99), checks = 0;
function ok(c, m) { checks++; assert.ok(c, m); }
for (var t = 0; t < 400; t++) {
  var n = 3 + r.int(8), edges = [];
  for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (r() < 0.3) edges.push([i, j]);
  if (!edges.length) continue;
  var opt = A.vcBrute(n, edges).size;
  for (var k = 0; k <= 6; k++) {
    [false, true].forEach(function (stop) {
      var res = F.vcTree(n, edges, k, stop);
      ok(res.answer === (opt <= k), "answer matches brute force n=" + n + " k=" + k);
      ok(res.leaves <= Math.pow(2, k), "at most 2^k leaves");
      ok(res.nodes.every(function (nd) { return nd.depth <= k; }), "depth <= k");
      if (res.answer) { var inC = new Array(n).fill(false); res.cover.forEach(function (v) { inC[v] = true; }); ok(A.isCover(edges, inC) && res.cover.length <= k, "cover valid and small"); }
    });
  }
}
// tree DP vs brute force on random trees (and a wrong-on-cyclic-graph demonstration)
for (t = 0; t < 400; t++) {
  var nt = 2 + r.int(12), te = [], w = [];
  for (i = 1; i < nt; i++) te.push([r.int(i), i]);
  for (i = 0; i < nt; i++) w.push(1 + r.int(9));
  var rootNode = r.int(nt), st = F.spanningTree(nt, te, rootNode), dp = F.treeIS(nt, st.parent, w, rootNode), bf = F.bruteIS(nt, te, w);
  ok(dp.best === bf.best, "tree DP optimum equals brute force");
  ok(F.isIndependent(te, dp.set) && dp.set.reduce(function (a, v) { return a + w[v]; }, 0) === dp.best, "DP set is independent with the stated weight");
}
var wrong = 0;
for (t = 0; t < 200; t++) {
  nt = 6 + r.int(6); te = []; w = [];
  for (i = 1; i < nt; i++) te.push([r.int(i), i]);
  for (i = 0; i < nt; i++) w.push(1 + r.int(9));
  st = F.spanningTree(nt, te, 0); dp = F.treeIS(nt, st.parent, w, 0);
  var a = dp.set[0], b = dp.set[1]; if (b === undefined) continue;
  var g = te.concat([[a, b]]);
  if (te.every(function (e) { return !(e[0] === a && e[1] === b || e[0] === b && e[1] === a); })) { ok(!F.isIndependent(g, dp.set), "set breaks on the extra edge"); wrong++; }
}
ok(wrong > 50, "demonstration works");
console.log("fpt tests passed:", checks, "checks");
