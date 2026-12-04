/* Node tests for random-algo.js: node tests/random.test.js */
var R = require("../random-algo.js"), V = require("../approx-viz.js"), assert = require("assert");
var checks = 0, r = V.rng(2026);
function ok(c, m) { checks++; assert.ok(c, m); }
function near(a, b, tol, m) { ok(Math.abs(a - b) <= tol, m + ": " + a + " vs " + b); }
// reproducibility
var x1 = V.rng(5), x2 = V.rng(5); for (var i = 0; i < 50; i++) ok(x1() === x2(), "seeded generator repeats");
// contention: empirical success rate vs formula and bounds
[2, 5, 10, 30].forEach(function (n) {
  var p = 1 / n, T = 60000, s = 0;
  for (var t = 0; t < T; t++) if (R.contentionRound(n, p, r).length === 1) s++;
  near(s / T, R.successProb(n, p), 0.01, "success rate n=" + n);
  ok(R.successProb(n, p) >= 1 / Math.E - 1e-12 && R.successProb(n, p) <= 0.5 + 1e-12, "1/e <= P <= 1/2");
  // 1/n is the best probability
  [0.5, 2].forEach(function (c) { ok(R.successProb(n, p) >= R.successProb(n, Math.min(1, c * p)) - 1e-12, "1/n maximises"); });
});
var n = 12, fails = 0, T = 400, B = R.contentionBound(n);
for (var t = 0; t < T; t++) if (R.contentionUntilAll(n, 1 / n, r) > B) fails++;
ok(fails / T <= 1 / n + 0.03, "all succeed within 2e n ln n rounds with prob >= 1-1/n (fail rate " + fails / T + ")");
// quicksort
for (t = 0; t < 300; t++) {
  var len = 1 + r.int(30), arr = []; for (i = 0; i < len; i++) arr.push(r.int(15));
  ["random", "first"].forEach(function (rule) {
    var res = R.quicksort(arr, rule, r), exp = arr.slice().sort(function (a, b) { return a - b; });
    ok(JSON.stringify(res.arr) === JSON.stringify(exp), "sorted correctly " + rule);
  });
}
// first-element pivot on sorted input is quadratic; random is not
var sorted = []; for (i = 1; i <= 40; i++) sorted.push(i);
ok(R.quicksort(sorted, "first", r).comps === 40 * 39 / 2, "first pivot on sorted input = n(n-1)/2");
var tot = 0, N = 6000; for (t = 0; t < N; t++) tot += R.quicksort(sorted, "random", r).comps;
near(tot / N, R.expectedComparisons(40), 2, "mean comparisons vs 2(n+1)H_n - 4n");
// steps are consistent
var steps = []; var q = R.quicksort(R.shuffled(15, r), "random", r, function (s) { steps.push(s); });
ok(steps[steps.length - 1].sorted.every(Boolean) && steps[steps.length - 1].comps === q.comps, "step trace ends sorted");
// Karger
var graphs = [
  { n: 8, e: [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3],[4,5],[4,6],[4,7],[5,6],[5,7],[6,7],[3,4],[2,5]] },
  { n: 8, e: [0,1,2,3,4,5,6,7].map(function (i) { return [i, (i + 1) % 8]; }) },
  { n: 6, e: [[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3]] }
];
graphs.forEach(function (g) {
  ok(R.connected(g.n, g.e), "connected");
  var opt = R.minCutBrute(g.n, g.e), indep = 1 << 30;
  for (var m = 1; m < (1 << g.n) - 1; m++) { var c = 0; g.e.forEach(function (e) { c += ((m >> e[0]) ^ (m >> e[1])) & 1; }); indep = Math.min(indep, c); }
  ok(indep === opt.cut, "min cut brute force agrees");
  var T = 20000, succ = 0;
  for (var t = 0; t < T; t++) {
    var res = R.karger(g.n, g.e, r);
    ok(res.cut >= opt.cut, "contraction never beats the min cut");
    if (res.cut === opt.cut) succ++;
  }
  ok(succ / T >= R.kargerLowerBound(g.n), "success rate " + succ / T + " >= 2/(n(n-1)) = " + R.kargerLowerBound(g.n));
  var st = R.karger(g.n, g.e, r, true); ok(st.steps.length === g.n - 2, "n-2 contractions");
  var best = 1e9; for (t = 0; t < R.kargerTrials(g.n); t++) best = Math.min(best, R.karger(g.n, g.e, r).cut);
  ok(best === opt.cut, "best of C(n,2) ln n trials is the min cut");
});
console.log("random tests passed:", checks, "checks");
