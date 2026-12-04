/* Chapter 13 algorithms as pure functions: contention resolution, randomised quicksort, Karger's contraction algorithm.
   Every function that needs randomness takes a generator rng() with rng.int(n) (see ADViz.rng) so runs can be repeated from a seed. */
(function (root) {
  "use strict";

  /* ------------------------------------------------ contention resolution (slides 4-7) */
  function successProb(n, p) { return n * p * Math.pow(1 - p, n - 1); }   // exactly one of n processes asks
  /* One round: each process asks independently with probability p. Returns the asking processes. */
  function contentionRound(n, p, rng) {
    var asking = [];
    for (var i = 0; i < n; i++) if (rng() < p) asking.push(i);
    return asking;
  }
  /* Repeat rounds until every process has got through at least once (or maxRounds). */
  function contentionUntilAll(n, p, rng, maxRounds) {
    var done = new Array(n).fill(false), left = n, t = 0;
    maxRounds = maxRounds || 1e6;
    while (left > 0 && t < maxRounds) {
      t++;
      var a = contentionRound(n, p, rng);
      if (a.length === 1 && !done[a[0]]) { done[a[0]] = true; left--; }
    }
    return t;
  }
  function contentionBound(n) { return 2 * Math.ceil(Math.E * n) * Math.log(n); } // rounds after which all succeed w.p. >= 1 - 1/n

  /* ------------------------------------------------ randomised quicksort */
  function harmonic(n) { var h = 0; for (var i = 1; i <= n; i++) h += 1 / i; return h; }
  function expectedComparisons(n) { return 2 * (n + 1) * harmonic(n) - 4 * n; }
  /* Sorts a copy of arr. rule "random" picks the pivot uniformly, "first" takes the first element.
     Every element of a part is compared once with the pivot (len - 1 comparisons). Equal keys stay with the pivot.
     onStep(step) receives {kind: "pick"|"split"|"done", arr, lo, hi, pivot, comps, sorted} if given. */
  function quicksort(arr, rule, rng, onStep) {
    var a = arr.slice(), n = a.length, comps = 0, sorted = new Array(n).fill(false), stack = [[0, n - 1]];
    function emit(kind, extra) {
      if (!onStep) return;
      var s = { kind: kind, arr: a.slice(), comps: comps, sorted: sorted.slice() };
      for (var k in extra) s[k] = extra[k];
      onStep(s);
    }
    emit("start", { lo: 0, hi: n - 1, pivot: -1 });
    while (stack.length) {
      var seg = stack.pop(), lo = seg[0], hi = seg[1];
      if (hi < lo) continue;
      if (hi === lo) { sorted[lo] = true; emit("single", { lo: lo, hi: hi, pivot: lo }); continue; }
      var pi = rule === "first" ? lo : lo + rng.int(hi - lo + 1), pv = a[pi];
      emit("pick", { lo: lo, hi: hi, pivot: pi });
      var less = [], eq = [], more = [], i;
      for (i = lo; i <= hi; i++) { if (a[i] < pv) less.push(a[i]); else if (a[i] > pv) more.push(a[i]); else eq.push(a[i]); }
      comps += hi - lo;
      var out = less.concat(eq, more);
      for (i = 0; i < out.length; i++) a[lo + i] = out[i];
      for (i = 0; i < eq.length; i++) sorted[lo + less.length + i] = true;
      emit("split", { lo: lo, hi: hi, pivot: lo + less.length, nless: less.length, neq: eq.length, value: pv });
      stack.push([lo + less.length + eq.length, hi]);
      stack.push([lo, lo + less.length - 1]);
    }
    return { arr: a, comps: comps };
  }
  function shuffled(n, rng) { var a = [], i; for (i = 0; i < n; i++) a.push(i + 1); for (i = n - 1; i > 0; i--) { var j = rng.int(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ------------------------------------------------ Karger's contraction algorithm (slides 9-16) */
  function connected(n, edges) {
    var seen = new Array(n).fill(false), st = [0], c = 0; seen[0] = true;
    var adj = []; for (var i = 0; i < n; i++) adj.push([]);
    edges.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    while (st.length) { var v = st.pop(); c++; adj[v].forEach(function (u) { if (!seen[u]) { seen[u] = true; st.push(u); } }); }
    return c === n;
  }
  /* Contract uniformly random edges (parallel edges count separately, self-loops are dropped) until two super-nodes remain.
     Returns the labels (super-node of each original node), the cut size and a record of every contraction. */
  function karger(n, edges, rng, keepSteps) {
    var label = [], i, groups = n, steps = [];
    for (i = 0; i < n; i++) label.push(i);
    for (;;) {
      var cross = [];
      edges.forEach(function (e, k) { if (label[e[0]] !== label[e[1]]) cross.push(k); });
      if (groups <= 2 || !cross.length) break;
      var pick = cross[rng.int(cross.length)], a = label[edges[pick][0]], b = label[edges[pick][1]];
      if (keepSteps) steps.push({ pick: pick, a: a, b: b, edgesBefore: cross.length, groupsBefore: groups, labelBefore: label.slice() });
      for (i = 0; i < n; i++) if (label[i] === b) label[i] = a;
      groups--;
    }
    var cut = 0; edges.forEach(function (e) { if (label[e[0]] !== label[e[1]]) cut++; });
    return { label: label, cut: cut, steps: steps };
  }
  /* Minimum cut by trying every split (node n-1 fixed on one side). */
  function minCutBrute(n, edges) {
    var best = Infinity, bm = 0, count = 0;
    for (var mask = 1; mask < (1 << (n - 1)); mask++) {
      var c = 0;
      for (var k = 0; k < edges.length; k++) c += ((mask >> edges[k][0]) ^ (mask >> edges[k][1])) & 1;
      if (c < best) { best = c; bm = mask; count = 1; } else if (c === best) count++;
    }
    var side = []; for (var i = 0; i < n; i++) side.push((bm >> i) & 1);
    return { cut: best, side: side, count: count };
  }
  function kargerLowerBound(n) { return 2 / (n * (n - 1)); }
  function kargerTrials(n) { return Math.ceil(n * (n - 1) / 2 * Math.log(n)); }

  var API = { successProb: successProb, contentionRound: contentionRound, contentionUntilAll: contentionUntilAll, contentionBound: contentionBound,
    harmonic: harmonic, expectedComparisons: expectedComparisons, quicksort: quicksort, shuffled: shuffled, connected: connected, karger: karger,
    minCutBrute: minCutBrute, kargerLowerBound: kargerLowerBound, kargerTrials: kargerTrials };
  root.RandomAlgo = API;
  if (typeof module !== "undefined") module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
