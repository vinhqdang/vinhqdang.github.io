/* Algorithm analysis: pure code (no DOM). Browser: window.AnalysisAlgo; Node: module.exports.
   Contains growth functions, operation-counting traces (linear scan, nested loop, binary search, merge)
   and the binary min-heap of Kleinberg-Tardos section 2.5 (Heapify-up, Heapify-down, Insert, Delete, ExtractMin). */
(function (root) {
  "use strict";
  var LOG2 = Math.log(2);
  function log2(x) { return Math.log(x) / LOG2; }

  /* ------------------------------------------------------------ growth rates */
  var GROWTH = [
    { id: "log", label: "log n", tex: "log₂ n", f: function (n) { return log2(n); } },
    { id: "n", label: "n", tex: "n", f: function (n) { return n; } },
    { id: "nlogn", label: "n log n", tex: "n log₂ n", f: function (n) { return n * log2(n); } },
    { id: "n2", label: "n²", tex: "n²", f: function (n) { return n * n; } },
    { id: "n3", label: "n³", tex: "n³", f: function (n) { return n * n * n; } },
    { id: "2n", label: "2ⁿ", tex: "2ⁿ", f: function (n) { return Math.pow(2, n); } }
  ];
  function growthById(id) { return GROWTH.filter(function (g) { return g.id === id; })[0]; }

  /* largest integer n with f(n) <= budget (f increasing for n >= 1); returns 0 if even n = 1 is too big; capped at 1e18 */
  function maxN(f, budget) {
    if (f(1) > budget) return 0;
    var lo = 1, hi = 2;
    while (f(hi) <= budget && hi < 1e18) { lo = hi; hi *= 2; }
    if (hi >= 1e18 && f(hi) <= budget) return hi;
    while (hi - lo > 1) { var mid = Math.floor((lo + hi) / 2); if (f(mid) <= budget) lo = mid; else hi = mid; }
    return lo;
  }
  /* log n has no useful max n (2^(budget) is astronomically large): report Infinity when n would exceed 1e300 */
  function maxNFor(g, budget) {
    if (g.id === "log") return budget >= 1000 ? Infinity : Math.pow(2, budget);
    return maxN(g.f, budget);
  }

  /* ------------------------------------------------------------ operation counting: each returns {steps, ops, comparisons, ...}.
     A step = { i, j, lo, mid, hi, ops, note } with the running comparison counter after that step. */
  function linearScan(a, key) {
    var steps = [], ops = 0, found = -1, i;
    for (i = 0; i < a.length; i++) {
      ops++;
      var hit = a[i] === key;
      steps.push({ i: i, ops: ops, hit: hit });
      if (hit) { found = i; break; }
    }
    return { steps: steps, ops: ops, found: found };
  }
  /* for i in 1..n: for j in i+1..n: do one unit of work   -> n(n-1)/2 units */
  function nestedLoop(n) {
    var steps = [], ops = 0, i, j;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { ops++; steps.push({ i: i, j: j, ops: ops }); }
    return { steps: steps, ops: ops };
  }
  /* binary search in a sorted array (comparisons with the middle element) */
  function binarySearch(a, key) {
    var lo = 0, hi = a.length - 1, ops = 0, steps = [], found = -1;
    while (lo <= hi) {
      var mid = Math.floor((lo + hi) / 2);
      ops++;
      var rel = key === a[mid] ? "eq" : key < a[mid] ? "lt" : "gt";
      steps.push({ lo: lo, mid: mid, hi: hi, ops: ops, rel: rel });
      if (rel === "eq") { found = mid; break; }
      if (rel === "lt") hi = mid - 1; else lo = mid + 1;
    }
    return { steps: steps, ops: ops, found: found };
  }
  /* merge two sorted arrays: one comparison per output element until one list is empty, then copy the rest */
  function mergeSorted(a, b) {
    var i = 0, j = 0, out = [], steps = [], cmp = 0;
    while (i < a.length && j < b.length) {
      cmp++;
      var takeA = a[i] <= b[j];
      steps.push({ i: i, j: j, takeA: takeA, out: out.length + 1, ops: cmp, val: takeA ? a[i] : b[j] });
      if (takeA) out.push(a[i++]); else out.push(b[j++]);
    }
    var rest = a.length - i + b.length - j;
    while (i < a.length) out.push(a[i++]);
    while (j < b.length) out.push(b[j++]);
    return { steps: steps, ops: cmp, out: out, copied: rest };
  }

  /* worst-case operation count of each routine on input size n (used for the measured-vs-predicted table) */
  var COUNTERS = {
    linear: { label: "Linear scan", big: "O(n)", exact: function (n) { return n; }, formula: "n comparisons",
      worst: function (n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return linearScan(a, -1).ops; } },
    nested: { label: "Nested loop", big: "O(n²)", exact: function (n) { return n * (n - 1) / 2; }, formula: "n(n−1)/2 units",
      worst: function (n) { return nestedLoop(n).ops; } },
    binary: { label: "Binary search", big: "O(log n)", exact: function (n) { return Math.floor(log2(n)) + 1; }, formula: "⌊log₂ n⌋ + 1 comparisons",
      worst: function (n) { var a = []; for (var i = 0; i < n; i++) a.push(2 * i); var w = 0; for (var k = 0; k < n; k++) { w = Math.max(w, binarySearch(a, 2 * k).ops, binarySearch(a, 2 * k + 1).ops); } return w; } },
    merge: { label: "Merge two sorted lists", big: "O(n)", exact: function (n) { return 2 * n - 1; }, formula: "up to 2n−1 comparisons",
      worst: function (n) { var a = [], b = []; for (var i = 0; i < n; i++) { a.push(2 * i); b.push(2 * i + 1); } return mergeSorted(a, b).ops; } }
  };

  /* ------------------------------------------------------------ binary min-heap, stored in an array H[1..n] (index 0 unused, as in the book)
     Every operation returns the new heap array AND a list of steps. A step is
       { kind: "place" | "compare" | "swap" | "stop" | "remove", i, j, heap: snapshot, cmp, swaps }
     where heap[0] is unused (null). */
  function heapCopy(h) { return h.slice(); }
  function isHeap(h) { for (var i = 2; i < h.length; i++) if (h[i >> 1] > h[i]) return false; return true; }
  function makeHeap(values) { var h = [null], r = { h: h }; (values || []).forEach(function (v) { r = heapInsert(r.h, v); }); return r.h; }

  function Rec(h) { this.steps = []; this.cmp = 0; this.swaps = 0; this.h = h; }
  Rec.prototype.add = function (kind, i, j, note) {
    this.steps.push({ kind: kind, i: i, j: j === undefined ? -1 : j, heap: heapCopy(this.h), cmp: this.cmp, swaps: this.swaps, note: note || "" });
  };
  function upRec(R, i) {
    var h = R.h;
    while (i > 1) {
      var p = i >> 1;
      R.cmp++;
      if (h[p] > h[i]) {
        R.add("compare", i, p, "parent is larger");
        var t = h[p]; h[p] = h[i]; h[i] = t; R.swaps++;
        R.add("swap", i, p);
        i = p;
      } else { R.add("compare", i, p, "parent is not larger"); break; }
    }
    R.add("stop", i, -1);
    return i;
  }
  function downRec(R, i) {
    var h = R.h, n = h.length - 1;
    while (2 * i <= n) {
      var j = 2 * i;
      if (j + 1 <= n) { R.cmp++; if (h[j + 1] < h[j]) j = j + 1; R.add("compare", j, j === 2 * i ? j + 1 : j - 1, "smaller child is at " + j); }
      R.cmp++;
      if (h[j] < h[i]) {
        R.add("compare", i, j, "child is smaller");
        var t = h[j]; h[j] = h[i]; h[i] = t; R.swaps++;
        R.add("swap", i, j);
        i = j;
      } else { R.add("compare", i, j, "child is not smaller"); break; }
    }
    R.add("stop", i, -1);
    return i;
  }
  /* Insert: put v at the end, then Heapify-up */
  function heapInsert(h, v) {
    h = heapCopy(h); h.push(v);
    var R = new Rec(h), n = h.length - 1;
    R.add("place", n, -1);
    upRec(R, n);
    return { h: R.h, steps: R.steps, cmp: R.cmp, swaps: R.swaps };
  }
  /* Delete(i): move the last element into position i, then Heapify-up or Heapify-down (book, section 2.5) */
  function heapDelete(h, i) {
    h = heapCopy(h);
    var n = h.length - 1, R = new Rec(h), removed = h[i];
    if (i < 1 || i > n) return { h: h, steps: [], cmp: 0, swaps: 0, removed: null };
    if (i === n) { h.pop(); R.add("remove", i, -1); R.add("stop", -1, -1); return { h: R.h, steps: R.steps, cmp: 0, swaps: 0, removed: removed }; }
    R.add("remove", i, n);
    h[i] = h[n]; h.pop();
    R.add("place", i, -1);
    R.cmp++;
    if (i > 1 && h[i >> 1] > h[i]) upRec(R, i); else downRec(R, i);
    return { h: R.h, steps: R.steps, cmp: R.cmp, swaps: R.swaps, removed: removed };
  }
  function heapExtractMin(h) { return heapDelete(h, 1); }

  /* ------------------------------------------------------------ "which is faster?" quiz */
  var QUIZ_ALGOS = [
    { id: "lin100", label: "100·n", f: function (n) { return 100 * n; }, big: "O(n)" },
    { id: "nlogn", label: "5·n·log₂ n", f: function (n) { return 5 * n * log2(Math.max(2, n)); }, big: "O(n log n)" },
    { id: "nlogn1", label: "n·log₂ n", f: function (n) { return n * log2(Math.max(2, n)); }, big: "O(n log n)" },
    { id: "n2half", label: "n²/2", f: function (n) { return n * n / 2; }, big: "O(n²)" },
    { id: "n2", label: "n²", f: function (n) { return n * n; }, big: "O(n²)" },
    { id: "n3", label: "n³", f: function (n) { return n * n * n; }, big: "O(n³)" },
    { id: "exp", label: "2ⁿ", f: function (n) { return Math.pow(2, n); }, big: "O(2ⁿ)" },
    { id: "log1000", label: "1000·log₂ n", f: function (n) { return 1000 * log2(Math.max(2, n)); }, big: "O(log n)" },
    { id: "const5000", label: "5000", f: function () { return 5000; }, big: "O(1)" },
    { id: "sqrt", label: "20·√n", f: function (n) { return 20 * Math.sqrt(n); }, big: "O(√n)" }
  ];
  function quizAlgo(id) { return QUIZ_ALGOS.filter(function (a) { return a.id === id; })[0]; }
  /* pairs chosen so that the winner changes with n (a crossover exists in 1..1e6) */
  var QUIZ_PAIRS = [["lin100", "n2half"], ["nlogn", "n2"], ["n2half", "nlogn"], ["exp", "n3"], ["log1000", "lin100"], ["const5000", "sqrt"], ["n3", "lin100"], ["n2", "lin100"]];
  /* verdict at size n: "A", "B" or "tie" (equal within 1e-9 relative) */
  function faster(a, b, n) {
    var x = a.f(n), y = b.f(n), d = Math.abs(x - y) / Math.max(1e-300, Math.max(x, y));
    return d < 1e-9 ? "tie" : x < y ? "A" : "B";
  }
  /* sizes n in [1, hi] at which the verdict changes (scan on a log grid then refine by bisection on integers) */
  function crossovers(a, b, hi) {
    hi = hi || 1e6;
    var out = [], prev = faster(a, b, 1), n = 1;
    while (n < hi) {
      var m = Math.min(hi, Math.ceil(n * 1.05) + 1), v = faster(a, b, m);
      if (v !== prev && v !== "tie" && prev !== "tie") {
        var lo = n, up = m;
        while (up - lo > 1) { var mid = Math.floor((lo + up) / 2); if (faster(a, b, mid) === prev) lo = mid; else up = mid; }
        out.push(up);
      }
      if (v !== "tie") prev = v;
      n = m;
    }
    return out;
  }

  root.AnalysisAlgo = {
    log2: log2, GROWTH: GROWTH, growthById: growthById, maxN: maxN, maxNFor: maxNFor,
    linearScan: linearScan, nestedLoop: nestedLoop, binarySearch: binarySearch, mergeSorted: mergeSorted, COUNTERS: COUNTERS,
    isHeap: isHeap, makeHeap: makeHeap, heapInsert: heapInsert, heapDelete: heapDelete, heapExtractMin: heapExtractMin,
    QUIZ_ALGOS: QUIZ_ALGOS, QUIZ_PAIRS: QUIZ_PAIRS, quizAlgo: quizAlgo, faster: faster, crossovers: crossovers
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.AnalysisAlgo;
})(typeof window !== "undefined" ? window : globalThis);
