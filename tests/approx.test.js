/* Node tests for approx-algo.js: node tests/approx.test.js */
var A = require("../approx-algo.js"), V = require("../approx-viz.js");
var assert = require("assert"), r = V.rng(7), checks = 0;
function ok(c, m) { checks++; assert.ok(c, m); }
// vertex cover
for (var t = 0; t < 300; t++) {
  var n = 3 + r.int(9), edges = [];
  for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (r() < 0.3) edges.push([i, j]);
  if (!edges.length) continue;
  var order = edges.map(function (_, i) { return i; }).sort(function () { return r() - 0.5; });
  var res = A.vcMatching(n, edges, order), opt = A.vcBrute(n, edges);
  ok(A.isCover(edges, res.inCover), "cover valid");
  ok(res.cover.length === 2 * res.matching.length, "size 2|M|");
  ok(res.cover.length <= 2 * opt.size, "2-approx");
  ok(res.cover.length >= opt.size, "not below opt");
  var inO = []; for (i = 0; i < n; i++) inO.push(opt.set.indexOf(i) >= 0);
  ok(A.isCover(edges, inO), "brute is a cover");
  // matching is disjoint and maximal
  var seen = {}; res.matching.forEach(function (ei) { edges[ei].forEach(function (v) { ok(!seen[v], "disjoint"); seen[v] = 1; }); });
  edges.forEach(function (e) { ok(seen[e[0]] || seen[e[1]], "maximal"); });
}
// load balancing
var worstList = 0, worstLpt = 0;
for (t = 0; t < 400; t++) {
  var m = 2 + r.int(3), nj = m + 1 + r.int(8), jobs = [];
  for (i = 0; i < nj; i++) jobs.push(1 + r.int(20));
  var L = A.listSchedule(jobs, m), P = A.lpt(jobs, m), O = A.optMakespan(jobs, m), lb = A.lowerBounds(jobs, m);
  // independent exhaustive optimum
  var best = Infinity, tot = Math.pow(m, nj);
  if (tot <= 70000) {
    for (var c = 0; c < tot; c++) { var loads = new Array(m).fill(0), x = c; for (var q = 0; q < nj; q++) { loads[x % m] += jobs[q]; x = Math.floor(x / m); } best = Math.min(best, Math.max.apply(null, loads)); }
    ok(best === O.makespan, "opt matches exhaustive " + jobs + " m=" + m);
  }
  ok(O.makespan >= Math.max(lb.avg, lb.longest, lb.twoSmall) - 1e-9, "lower bounds");
  ok(L.makespan <= 2 * O.makespan && L.makespan <= lb.avg + (1 - 1 / m) * Math.max.apply(null, jobs) + 1e-9, "list bound");
  ok(P.makespan <= (4 / 3 - 1 / (3 * m)) * O.makespan + 1e-9, "LPT 4/3-1/3m bound " + jobs + " m=" + m);
  ok(P.makespan <= 1.5 * O.makespan, "LPT 3/2");
  worstList = Math.max(worstList, L.makespan / O.makespan); worstLpt = Math.max(worstLpt, P.makespan / O.makespan);
}
// tight examples
var tight = [5, 5, 4, 4, 3, 3, 3];
ok(A.lpt(tight, 3).makespan === 11 && A.optMakespan(tight, 3).makespan === 9, "LPT tight m=3");
var lt = [1, 1, 1, 1, 1, 1, 3];
ok(A.listSchedule(lt, 3).makespan === 5 && A.optMakespan(lt, 3).makespan === 3, "list tight m=3");
// k-center
var worstK = 0;
for (t = 0; t < 300; t++) {
  var np = 5 + r.int(9), k = 2 + r.int(3), pts = [];
  for (i = 0; i < np; i++) pts.push({ x: r() * 100, y: r() * 100 });
  var g = A.kcenterGreedy(pts, k, r.int(np)), ko = A.kcenterBrute(pts, k);
  ok(g.centers.length === k && new Set(g.centers).size === k, "k distinct centers");
  ok(g.radius <= 2 * ko.radius + 1e-9 && g.radius >= ko.radius - 1e-9, "k-center 2-approx");
  for (i = 1; i < g.steps.length; i++) ok(g.steps[i].radius <= g.steps[i - 1].radius + 1e-9, "radius non-increasing");
  ok(Math.abs(A.radius(pts, g.centers) - g.radius) < 1e-9, "radius consistent");
  worstK = Math.max(worstK, g.radius / ko.radius);
}
console.log("approx tests passed:", checks, "checks; worst ratios list", worstList.toFixed(3), "LPT", worstLpt.toFixed(3), "k-center", worstK.toFixed(3));
