/* Node tests for local-algo.js: node tests/local.test.js */
var L = require("../local-algo.js"), V = require("../approx-viz.js"), assert = require("assert");
var r = V.rng(11), checks = 0;
function ok(c, m) { checks++; assert.ok(c, m); }
var worst = 1;
for (var t = 0; t < 400; t++) {
  var n = 4 + r.int(8), edges = [];
  for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (r() < 0.35) edges.push([i, j]);
  if (!edges.length) continue;
  var adj = L.adjacency(n, edges), opt = L.maxCutBrute(n, edges);
  // independent brute force
  var b2 = 0; for (var m = 0; m < (1 << n); m++) { var s = L.maskSide(n, m); b2 = Math.max(b2, L.cutSize(edges, s)); }
  ok(b2 === opt.best, "brute force agrees");
  ok(L.cutSize(edges, opt.side) === opt.best, "brute side consistent");
  ["first", "best", "random"].forEach(function (rule) {
    var start = []; for (i = 0; i < n; i++) start.push(r.int(2));
    var st = L.localSearch(n, edges, start, rule, r), fin = st[st.length - 1];
    ok(L.isLocalOpt(adj, fin.side), "ends at a local optimum");
    for (i = 1; i < st.length; i++) { ok(st[i].cut === st[i - 1].cut + st[i].gain && st[i].gain >= 1, "potential rises by gain >= 1"); }
    ok(st.length - 1 <= edges.length, "at most m flips");
    ok(2 * fin.cut >= edges.length, "cut >= m/2");
    ok(2 * fin.cut >= opt.best, "cut >= OPT/2");
    worst = Math.min(worst, fin.cut / opt.best);
  });
}
// landscape consistency
var n2 = 8, e2 = []; for (i = 0; i < n2; i++) for (j = i + 1; j < n2; j++) if (r() < 0.4) e2.push([i, j]);
var ls = L.landscape(n2, e2), a2 = L.adjacency(n2, e2);
for (m = 0; m < ls.N; m++) { ok(ls.isLocal[m] === L.isLocalOpt(a2, L.maskSide(n2, m)), "local flag"); ok(ls.isLocal[ls.end[m]], "end is local"); ok(ls.cut[ls.end[m]] >= ls.cut[m], "no decrease"); }
// metropolis: acceptance rate of a -1 move at T matches exp(-1/T)
var T = 1.5, acc = 0, N = 40000, side = [0, 0, 0], ad = L.adjacency(3, [[0, 1], [1, 2], [0, 2]]);
for (i = 0; i < N; i++) { var sd = [0, 1, 1]; /* node 0 has gain -2? compute */ }
var st2 = [0, 0, 0]; // flipping any node: gain = 2 same - 0 other = +2 ; use a cut state instead
var cutState = [0, 1, 1]; // node 1: neighbours 0 (other) and 2 (same): gain 0 ; node 0: both other: gain -2
var cnt = 0, tries = 0, rr = V.rng(5);
for (i = 0; i < N; i++) { var s3 = cutState.slice(), res = L.metropolisStep(ad, s3, T, { int: function () { return 0; }, call: 0 }.int ? (function () { var f = function () { return rr(); }; f.int = function () { return 0; }; return f; })() : null); tries++; if (res.accepted) cnt++; }
var expect = Math.exp(-2 / T);
ok(Math.abs(cnt / tries - expect) < 0.01, "Metropolis acceptance " + cnt / tries + " vs " + expect);
console.log("local tests passed:", checks, "checks; worst local/opt ratio seen", worst.toFixed(3), "(guarantee 0.5)");
