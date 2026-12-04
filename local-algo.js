/* Chapter 12 algorithms as pure functions: Max-Cut by single-flip local search, brute force optimum,
   the whole search landscape of a small graph, and the Metropolis rule for simulated annealing.
   A "side" array holds 0 (set A) or 1 (set B) for every node. */
(function (root) {
  "use strict";

  function adjacency(n, edges) {
    var adj = [], i;
    for (i = 0; i < n; i++) adj.push([]);
    edges.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    return adj;
  }
  function cutSize(edges, side) {
    var c = 0;
    edges.forEach(function (e) { if (side[e[0]] !== side[e[1]]) c++; });
    return c;
  }
  /* Gain of flipping v = (neighbours on the same side) - (neighbours on the other side). */
  function gain(adj, side, v) {
    var g = 0;
    adj[v].forEach(function (u) { g += side[u] === side[v] ? 1 : -1; });
    return g;
  }
  function improving(adj, side) {
    var r = [];
    for (var v = 0; v < side.length; v++) if (gain(adj, side, v) > 0) r.push(v);
    return r;
  }
  /* Single-flip local search. rule: "first" (lowest-numbered improving node), "best" (largest gain, ties by number),
     or "random" (uniform among improving nodes, needs rng). steps[0] is the start state. */
  function localSearch(n, edges, start, rule, rng) {
    var adj = adjacency(n, edges), side = start.slice(), steps = [];
    steps.push({ side: side.slice(), flipped: -1, gain: 0, cut: cutSize(edges, side), improving: improving(adj, side) });
    for (;;) {
      var imp = improving(adj, side);
      if (!imp.length) break;
      var v;
      if (rule === "best") { v = imp[0]; imp.forEach(function (u) { if (gain(adj, side, u) > gain(adj, side, v)) v = u; }); }
      else if (rule === "random") v = imp[rng.int(imp.length)];
      else v = imp[0];
      var g = gain(adj, side, v);
      side[v] ^= 1;
      steps.push({ side: side.slice(), flipped: v, gain: g, cut: cutSize(edges, side), improving: improving(adj, side) });
    }
    return steps;
  }
  function isLocalOpt(adj, side) { return improving(adj, side).length === 0; }

  function maskSide(n, mask) { var s = []; for (var i = 0; i < n; i++) s.push((mask >> i) & 1); return s; }
  function cutOfMask(em, mask) {
    var c = 0;
    for (var k = 0; k < em.length; k++) c += (((mask >> em[k][0]) ^ (mask >> em[k][1])) & 1);
    return c;
  }
  function edgeMasks(edges) { return edges.map(function (e) { return [e[0], e[1]]; }); }
  /* Optimum by trying all 2^(n-1) cuts (node n-1 fixed on side 0). */
  function maxCutBrute(n, edges) {
    var best = -1, bm = 0, em = edgeMasks(edges);
    for (var mask = 0; mask < (1 << (n - 1)); mask++) {
      var c = cutOfMask(em, mask);
      if (c > best) { best = c; bm = mask; }
    }
    return { best: best, side: maskSide(n, bm) };
  }
  /* All 2^n assignments: cut value, local-optimum flag, and where best-gain local search ends from each start. */
  function landscape(n, edges) {
    var N = 1 << n, em = edgeMasks(edges), adj = adjacency(n, edges), cut = new Array(N), isLoc = new Array(N), end = new Array(N), mask, v;
    for (mask = 0; mask < N; mask++) cut[mask] = cutOfMask(em, mask);
    for (mask = 0; mask < N; mask++) {
      var g = 0, ok = true;
      for (v = 0; v < n && ok; v++) { var s = maskSide(n, mask); if (gain(adj, s, v) > 0) ok = false; }
      isLoc[mask] = ok;
    }
    for (mask = 0; mask < N; mask++) {
      var cur = mask;
      for (;;) {
        var bv = -1, bg = 0, s2 = maskSide(n, cur);
        for (v = 0; v < n; v++) { var gg = gain(adj, s2, v); if (gg > bg) { bg = gg; bv = v; } }
        if (bv < 0) break;
        cur ^= (1 << bv);
      }
      end[mask] = cur;
    }
    return { cut: cut, isLocal: isLoc, end: end, N: N };
  }
  /* One Metropolis move for maximising the cut (energy E = -cut). Propose flipping a random node v.
     Gain >= 0 is always accepted; a worsening move (gain < 0) is accepted with probability exp(gain / T). */
  function metropolisStep(adj, side, T, rng) {
    var v = rng.int(side.length), g = gain(adj, side, v), p = g >= 0 ? 1 : Math.exp(g / T), u = rng(), acc = g >= 0 || u < p;
    if (acc) side[v] ^= 1;
    return { v: v, gain: g, p: p, u: u, accepted: acc };
  }

  var API = { adjacency: adjacency, cutSize: cutSize, gain: gain, improving: improving, localSearch: localSearch, isLocalOpt: isLocalOpt,
    maskSide: maskSide, maxCutBrute: maxCutBrute, landscape: landscape, metropolisStep: metropolisStep };
  root.LocalAlgo = API;
  if (typeof module !== "undefined") module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
