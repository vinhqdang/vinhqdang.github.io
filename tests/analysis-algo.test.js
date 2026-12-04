/* Run: node tests/analysis-algo.test.js */
"use strict";
var assert = require("assert"), AA = require("../analysis-algo.js"), SA = require("../stable-algo.js");
var rng = SA.mulberry32(777), N = 0;
function ok(c, m) { N++; assert.ok(c, m); }
function ri(a, b) { return a + Math.floor(rng() * (b - a + 1)); }

/* growth: maxN is the true largest n */
AA.GROWTH.forEach(function (g) {
  if (g.id === "log") return;
  [1e3, 1e6, 1e9, 3.6e12].forEach(function (b) {
    var n = AA.maxN(g.f, b);
    ok(g.f(n) <= b && g.f(n + 1) > b, g.id + " maxN for budget " + b + " got " + n);
  });
});
ok(AA.maxN(function (n) { return n * n; }, 1e9) === 31622, "n^2 in 1e9 ops is 31622");
ok(AA.maxN(function (n) { return Math.pow(2, n); }, 1e9) === 29, "2^n in 1e9 ops is 29");

/* counting routines against references */
for (var t = 0; t < 500; t++) {
  var n = ri(1, 40), a = [], v = 0, i;
  for (i = 0; i < n; i++) { v += ri(1, 5); a.push(v); }
  var key = rng() < 0.5 ? a[ri(0, n - 1)] : ri(0, v + 3);
  var ls = AA.linearScan(a, key), idx = a.indexOf(key);
  ok(ls.found === idx, "linear scan finds same index");
  ok(ls.ops === (idx < 0 ? n : idx + 1), "linear scan ops");
  var bs = AA.binarySearch(a, key);
  ok(bs.found === idx, "binary search finds the key (distinct sorted values)");
  ok(bs.ops <= Math.floor(Math.log2(n)) + 1, "binary search <= floor(log2 n)+1 comparisons");
  var b = []; v = 0; var m = ri(0, 40); for (i = 0; i < m; i++) { v += ri(0, 4); b.push(v); }
  var mg = AA.mergeSorted(a, b), ref = a.concat(b).sort(function (x, y) { return x - y; });
  ok(mg.out.join() === ref.join(), "merge result sorted and complete");
  ok(mg.ops <= a.length + b.length - 1 || a.length + b.length === 0, "merge <= |A|+|B|-1 comparisons");
  ok(mg.ops + mg.copied === a.length + b.length, "every element output once");
  var nl = AA.nestedLoop(n);
  ok(nl.ops === n * (n - 1) / 2, "nested loop n(n-1)/2");
}
Object.keys(AA.COUNTERS).forEach(function (k) {
  [1, 2, 3, 7, 8, 16, 100, 127, 128].forEach(function (n) {
    ok(AA.COUNTERS[k].worst(n) === AA.COUNTERS[k].exact(n), k + " worst case equals the formula at n=" + n);
  });
});

/* heap: against a sorted-array priority queue, with random inserts, extract-mins and deletes */
for (t = 0; t < 400; t++) {
  var h = [null], ref2 = [], ops = ri(5, 60);
  for (i = 0; i < ops; i++) {
    var r = rng(), res;
    if (r < 0.55 || h.length <= 1) {
      var x = ri(0, 50); res = AA.heapInsert(h, x); ref2.push(x);
      ok(res.swaps <= Math.floor(Math.log2(res.h.length - 1)), "insert swaps <= log2 n");
    } else if (r < 0.85) {
      res = AA.heapExtractMin(h); ref2.sort(function (p, q) { return p - q; });
      ok(res.removed === ref2.shift(), "extract-min returns the minimum");
    } else {
      var k = ri(1, h.length - 1), val = h[k]; res = AA.heapDelete(h, k);
      ok(res.removed === val, "delete returns the element at k"); ref2.splice(ref2.indexOf(val), 1);
    }
    h = res.h;
    ok(AA.isHeap(h), "heap property holds after each operation");
    ok(h.length - 1 === ref2.length, "size matches reference");
    res.steps.forEach(function (st) { ok(st.heap.length >= 1, "snapshot"); });
    ok(res.steps[res.steps.length - 1].heap.join() === h.join(), "last snapshot is the result");
  }
  var out = []; while (h.length > 1) { var e = AA.heapExtractMin(h); out.push(e.removed); h = e.h; }
  ok(out.join() === ref2.sort(function (p, q) { return p - q; }).join(), "draining the heap gives sorted order");
}
ok(AA.makeHeap([5, 3, 8, 1, 9, 2]).join() === ",1,3,2,5,9,8", "known heap from inserts");

/* quiz */
AA.QUIZ_PAIRS.forEach(function (p) {
  var A = AA.quizAlgo(p[0]), B = AA.quizAlgo(p[1]), cr = AA.crossovers(A, B, 1e6);
  ok(cr.length >= 1, p.join("-") + " has a crossover");
  cr.forEach(function (n) { ok(AA.faster(A, B, n - 1) !== AA.faster(A, B, n), "verdict flips at crossover " + n); });
});
ok(AA.faster(AA.quizAlgo("lin100"), AA.quizAlgo("n2half"), 200) === "tie", "100n = n^2/2 at n = 200");
console.log("analysis-algo: " + N + " checks passed");
