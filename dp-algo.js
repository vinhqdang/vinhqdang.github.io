/* Dynamic programming algorithms for Chapter 6, written as pure functions (no drawing).
   Weighted interval scheduling, knapsack, segmented least squares, sequence alignment,
   Bellman-Ford (shortest paths with negative edges) and Floyd-Warshall (used as a reference).
   Works in the browser (window.DPAlgo) and in Node (module.exports) so the tests can load it. */
(function (root) {
  "use strict";
  var INF = Infinity;

  /* ============================================== weighted interval scheduling */
  /* Intervals {s, f, w}. Sort by finish time (the convention f1 <= f2 <= ... <= fn). */
  function sortIntervals(list) {
    return list.map(function (o, i) { return { s: o.s, f: o.f, w: o.w, id: o.id === undefined ? i : o.id }; })
      .sort(function (a, b) { return a.f - b.f || a.s - b.s || a.id - b.id; });
  }
  /* p[j] = largest index i < j with job i compatible with job j (f_i <= s_j), or 0. 1-indexed, p[0] = 0. */
  function computeP(iv) {
    var p = [0], j, i;
    for (j = 1; j <= iv.length; j++) {
      var best = 0;
      for (i = j - 1; i >= 1; i--) if (iv[i - 1].f <= iv[j - 1].s) { best = i; break; }
      p.push(best);
    }
    return p;
  }
  /* Bottom-up: M[j] = max(w_j + M[p(j)], M[j-1]). choice[j] = "take" when w_j + M[p(j)] >= M[j-1]. */
  function wisTable(iv, p) {
    var n = iv.length, M = [0], take = [0], skip = [0], choice = [""], j;
    for (j = 1; j <= n; j++) {
      var t = iv[j - 1].w + M[p[j]], s = M[j - 1];
      take.push(t); skip.push(s); M.push(Math.max(t, s)); choice.push(t >= s ? "take" : "skip");
    }
    return { M: M, take: take, skip: skip, choice: choice };
  }
  /* Traceback: returns the chosen job indices (increasing order) and the visiting steps. */
  function wisTrace(tab, p) {
    var j = tab.M.length - 1, chosen = [], steps = [];
    while (j > 0) {
      var c = tab.choice[j];
      steps.push({ j: j, choice: c });
      if (c === "take") { chosen.push(j); j = p[j]; } else j = j - 1;
    }
    chosen.reverse();
    return { chosen: chosen, steps: steps };
  }
  function compatible(a, b) { return a.f <= b.s || b.f <= a.s; }
  function wisBrute(iv) {
    var n = iv.length, best = 0, bestMask = 0, mask, a, b;
    for (mask = 0; mask < (1 << n); mask++) {
      var ok = true, sum = 0;
      for (a = 0; a < n && ok; a++) if (mask >> a & 1) {
        sum += iv[a].w;
        for (b = a + 1; b < n; b++) if ((mask >> b & 1) && !compatible(iv[a], iv[b])) { ok = false; break; }
      }
      if (ok && sum > best) { best = sum; bestMask = mask; }
    }
    return { value: best, mask: bestMask };
  }
  /* Number of calls made by the plain recursion COMPUTE-OPT(n) (exponential in the worst case). */
  function wisCalls(p) {
    var c = [1], j;
    for (j = 1; j < p.length; j++) c.push(1 + c[p[j]] + c[j - 1]);
    return c[p.length - 1];
  }
  /* Recursion tree for OPT(n). memo = false: every call recurses (the plain algorithm).
     memo = true: a sub-problem already computed returns at once (a "hit"), as in M-COMPUTE-OPT.
     Left child is the "take" branch OPT(p(j)), right child the "skip" branch OPT(j-1).
     The plain tree is cut at the deepest level that keeps it under maxNodes nodes. */
  function wisTree(iv, p, tab, memo, maxNodes) {
    var n = iv.length, nodes = [], steps = [], seen = {}, D = 1e9, d, total = 0;
    maxNodes = maxNodes || 90;
    if (!memo) {
      var count = function (j, depth, lim) {
        if (depth === lim || j === 0) return 1;
        return 1 + count(p[j], depth + 1, lim) + count(j - 1, depth + 1, lim);
      };
      D = 0;
      while (D < n + 1 && count(n, 0, D + 1) <= maxNodes) D++;
    }
    function build(j, depth, parent, side) {
      var node = { id: nodes.length, j: j, depth: depth, parent: parent, side: side, kids: [], kind: "compute", value: tab.M[j], enter: 0, exit: 0 };
      nodes.push(node); node.enter = steps.length; steps.push({ type: "enter", node: node.id });
      if (j === 0) node.kind = "base";
      else if (memo && seen[j]) node.kind = "hit";
      else if (depth >= D) node.kind = "cut";
      else {
        if (memo) seen[j] = true;
        node.kids.push(build(p[j], depth + 1, node.id, "take"));
        node.kids.push(build(j - 1, depth + 1, node.id, "skip"));
      }
      node.exit = steps.length; steps.push({ type: "exit", node: node.id });
      return node.id;
    }
    build(n, 0, -1, "");
    var tally = {};
    nodes.forEach(function (nd) { tally[nd.j] = (tally[nd.j] || 0) + 1; });
    nodes.forEach(function (nd) { nd.rep = tally[nd.j] > 1 && nd.j > 0; });
    var distinct = Object.keys(tally).length;
    return { nodes: nodes, steps: steps, distinct: distinct, shown: nodes.length, truncated: nodes.some(function (x) { return x.kind === "cut"; }) };
  }

  /* ====================================================================== knapsack */
  /* items [{v, w}], integer weights, capacity W. M[i][w] = best value using items 1..i with weight limit w. */
  function knapTable(items, W) {
    var n = items.length, M = [], arrow = [], i, w;
    M.push([]); arrow.push([]);
    for (w = 0; w <= W; w++) { M[0].push(0); arrow[0].push(""); }
    for (i = 1; i <= n; i++) {
      var row = [], ar = [], it = items[i - 1];
      for (w = 0; w <= W; w++) {
        if (it.w > w) { row.push(M[i - 1][w]); ar.push("skip"); }
        else {
          var tk = it.v + M[i - 1][w - it.w], sk = M[i - 1][w];
          row.push(Math.max(tk, sk)); ar.push(tk > sk ? "take" : "skip");
        }
      }
      M.push(row); arrow.push(ar);
    }
    return { M: M, arrow: arrow };
  }
  /* Item i is taken iff M[i][w] > M[i-1][w]. Returns the visited cells and the chosen items. */
  function knapTrace(tab, items, W) {
    var w = W, cells = [], chosen = [], i;
    for (i = items.length; i >= 1; i--) {
      var take = tab.M[i][w] > tab.M[i - 1][w];
      cells.push({ i: i, w: w, take: take });
      if (take) { chosen.push(i); w -= items[i - 1].w; }
    }
    chosen.reverse();
    return { cells: cells, chosen: chosen };
  }
  function knapBrute(items, W) {
    var n = items.length, best = 0, mask, a;
    for (mask = 0; mask < (1 << n); mask++) {
      var wt = 0, val = 0;
      for (a = 0; a < n; a++) if (mask >> a & 1) { wt += items[a].w; val += items[a].v; }
      if (wt <= W && val > best) best = val;
    }
    return best;
  }

  /* ========================================================== segmented least squares */
  /* points [{x, y}] sorted by x; 1-indexed segments. e[i][j] = SSE of the best line through points i..j. */
  function lineFit(pts, i, j) {
    var N = j - i + 1, sx = 0, sy = 0, sxy = 0, sxx = 0, k;
    for (k = i; k <= j; k++) { var q = pts[k - 1]; sx += q.x; sy += q.y; sxy += q.x * q.y; sxx += q.x * q.x; }
    var den = N * sxx - sx * sx, a, b;
    if (N < 2 || Math.abs(den) < 1e-12) { a = 0; b = sy / N; }
    else { a = (N * sxy - sx * sy) / den; b = (sy - a * sx) / N; }
    var sse = 0;
    for (k = i; k <= j; k++) { var r = pts[k - 1].y - (a * pts[k - 1].x + b); sse += r * r; }
    return { a: a, b: b, sse: N < 2 ? 0 : sse };
  }
  function sseTable(pts) {
    var n = pts.length, e = [], i, j;
    for (i = 0; i <= n; i++) e.push([]);
    for (i = 1; i <= n; i++) for (j = i; j <= n; j++) e[i][j] = lineFit(pts, i, j);
    return e;
  }
  /* OPT(j) = min over i<=j of e_ij + c + OPT(i-1). Ties go to the smallest i. */
  function segTable(pts, c) {
    var n = pts.length, e = sseTable(pts), OPT = [0], from = [0], cand = [null], i, j;
    for (j = 1; j <= n; j++) {
      var best = INF, bi = 1, row = [];
      for (i = 1; i <= j; i++) {
        var v = e[i][j].sse + c + OPT[i - 1];
        row.push({ i: i, e: e[i][j].sse, total: v });
        if (v < best - 1e-12) { best = v; bi = i; }
      }
      OPT.push(best); from.push(bi); cand.push(row);
    }
    return { e: e, OPT: OPT, from: from, cand: cand };
  }
  /* Segments of the optimal solution for the first j points, as [{i, j, a, b, sse}]. */
  function segTrace(tab, j) {
    var out = [];
    while (j > 0) {
      var i = tab.from[j], f = tab.e[i][j];
      out.push({ i: i, j: j, a: f.a, b: f.b, sse: f.sse });
      j = i - 1;
    }
    return out.reverse();
  }
  function segBrute(pts, c) {
    var n = pts.length, e = sseTable(pts), best = INF, mask, k;
    for (mask = 0; mask < (1 << (n - 1)); mask++) {
      var cost = 0, start = 1;
      for (k = 1; k <= n; k++) {
        if (k === n || (mask >> (k - 1) & 1)) { cost += e[start][k].sse + c; start = k + 1; }
      }
      if (cost < best) best = cost;
    }
    return best;
  }

  /* ============================================================ sequence alignment */
  /* x, y strings; delta = gap penalty; alpha(a, b) = mismatch penalty (0 when a === b).
     M[i][j] = min cost of aligning x[1..i] with y[1..j]. */
  function alignTable(x, y, delta, alpha) {
    var m = x.length, n = y.length, M = [], ways = [], i, j;
    function al(a, b) { return a === b ? 0 : alpha(a, b); }
    for (i = 0; i <= m; i++) { M.push([]); ways.push([]); }
    for (i = 0; i <= m; i++) { M[i][0] = i * delta; ways[i][0] = 1; }
    for (j = 0; j <= n; j++) { M[0][j] = j * delta; ways[0][j] = 1; }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      var d = M[i - 1][j - 1] + al(x[i - 1], y[j - 1]), u = M[i - 1][j] + delta, l = M[i][j - 1] + delta;
      var best = Math.min(d, u, l);
      M[i][j] = best;
      ways[i][j] = (d === best ? ways[i - 1][j - 1] : 0) + (u === best ? ways[i - 1][j] : 0) + (l === best ? ways[i][j - 1] : 0);
    }
    return { M: M, ways: ways, cost: M[m][n] };
  }
  /* The three candidates for one cell (used to show the dependencies). */
  function alignCell(tab, x, y, i, j, delta, alpha) {
    var M = tab.M, a = x[i - 1], b = y[j - 1], mis = a === b ? 0 : alpha(a, b);
    return { diag: M[i - 1][j - 1] + mis, up: M[i - 1][j] + delta, left: M[i][j - 1] + delta, mis: mis };
  }
  /* Traceback from (m, n). Preference when tied: diagonal, then up, then left. Returns the path and aligned strings. */
  function alignTrace(tab, x, y, delta, alpha) {
    var i = x.length, j = y.length, path = [{ i: i, j: j }], top = [], bot = [], moves = [];
    while (i > 0 || j > 0) {
      var mv;
      if (i > 0 && j > 0 && tab.M[i][j] === tab.M[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : alpha(x[i - 1], y[j - 1]))) mv = "diag";
      else if (i > 0 && tab.M[i][j] === tab.M[i - 1][j] + delta) mv = "up";
      else mv = "left";
      if (mv === "diag") { top.push(x[i - 1]); bot.push(y[j - 1]); i--; j--; }
      else if (mv === "up") { top.push(x[i - 1]); bot.push("–"); i--; }
      else { top.push("–"); bot.push(y[j - 1]); j--; }
      moves.push(mv); path.push({ i: i, j: j });
    }
    return { path: path.reverse(), top: top.reverse(), bottom: bot.reverse(), moves: moves.reverse() };
  }
  /* Independent reference: enumerate every alignment (sequence of diag / up / left moves). */
  function alignBrute(x, y, delta, alpha) {
    var best = INF, count = 0;
    function go(i, j, cost) {
      if (i === x.length && j === y.length) {
        if (cost < best) { best = cost; count = 1; } else if (cost === best) count++;
        return;
      }
      if (i < x.length && j < y.length) go(i + 1, j + 1, cost + (x[i] === y[j] ? 0 : alpha(x[i], y[j])));
      if (i < x.length) go(i + 1, j, cost + delta);
      if (j < y.length) go(i, j + 1, cost + delta);
    }
    go(0, 0, 0);
    return { cost: best, count: count };
  }

  /* ======================================================== Bellman-Ford (slides 39-65) */
  /* Graph g = { n, edges: [{u, v, c}], t }. Single-DESTINATION version, as in the slides:
     M[i][v] = length of a shortest v->t path using at most i edges.
     M[0][t] = 0, M[0][v] = INF otherwise, and
     M[i][v] = min( M[i-1][v], min over edges (v,w) of M[i-1][w] + c_vw ).
     Rows 1..n are computed (row n is only for negative-cycle detection).
     early = true stops after the first round in which no value changes (then nothing can change later). */
  function bellmanFord(g, early) {
    var n = g.n, M = [], used = [], changed = [], i, v, k;
    var row0 = []; for (v = 0; v < n; v++) row0.push(v === g.t ? 0 : INF);
    M.push(row0); used.push(row0.map(function () { return -1; })); changed.push([]);
    var stopped = -1, relax = 0;
    for (i = 1; i <= n; i++) {
      var prev = M[i - 1], row = prev.slice(), us = prev.map(function () { return -1; }), ch = [];
      for (k = 0; k < g.edges.length; k++) {
        var e = g.edges[k]; relax++;
        if (prev[e.v] < INF && prev[e.v] + e.c < row[e.u]) { row[e.u] = prev[e.v] + e.c; us[e.u] = k; }
      }
      for (v = 0; v < n; v++) if (row[v] !== prev[v]) ch.push(v);
      M.push(row); used.push(us); changed.push(ch);
      if (early && ch.length === 0) { stopped = i; break; }
    }
    var last = M.length - 1, res = { g: g, M: M, used: used, changed: changed, rows: last, stopped: stopped, relaxations: relax, negCycle: null };
    if (stopped < 0 && last === n && changed[n].length > 0) res.negCycle = extractNegCycle(res);
    res.hasNegCycle = !!res.negCycle;
    res.dist = res.negCycle ? null : M[last];
    return res;
  }
  /* Lemma 8: if OPT(n, v) < OPT(n-1, v) the shortest path found for v has exactly n edges, so it repeats a node;
     the repeated segment is a negative cycle. Follow the stored successor edges from row n downwards. */
  function extractNegCycle(res) {
    var g = res.g, n = g.n, v = res.changed[n][0], i = n, nodes = [v], edges = [];
    while (i > 0) {
      var k = res.used[i][v];
      if (k >= 0) { edges.push(k); v = g.edges[k].v; nodes.push(v); }
      i--;
    }
    var pos = {}, a;
    for (a = 0; a < nodes.length; a++) {
      if (pos[nodes[a]] !== undefined) {
        var s = pos[nodes[a]], cyc = nodes.slice(s, a), ce = edges.slice(s, a), tot = 0;
        ce.forEach(function (k) { tot += g.edges[k].c; });
        return { start: res.changed[n][0], walk: nodes.slice(0, a + 1), nodes: cyc, edges: ce, total: tot };
      }
      pos[nodes[a]] = a;
    }
    return null;
  }
  /* Shortest-path tree for a graph without negative cycles: for each v, the edge used the first time
     OPT(i, v) reaches its final value. Returns an array of edge indices (or -1). */
  function spTree(res) {
    var g = res.g, last = res.rows, tree = [], v, i;
    for (v = 0; v < g.n; v++) {
      tree.push(-1);
      if (res.M[last][v] === INF || v === g.t) continue;
      for (i = 1; i <= last; i++) if (res.M[i][v] === res.M[last][v]) { tree[v] = res.used[i][v]; break; }
    }
    return tree;
  }
  function pathTo(res, tree, v) {
    var out = [v], guard = 0;
    while (v !== res.g.t && tree[v] >= 0 && guard++ <= res.g.n) { v = res.g.edges[tree[v]].v; out.push(v); }
    return out;
  }
  /* Add a new sink t' and a 0-length edge from every node to it (slide 64): G' has a negative cycle iff G has. */
  function withSink(g, name) {
    var edges = g.edges.slice(), v;
    for (v = 0; v < g.n; v++) edges.push({ u: v, v: g.n, c: 0 });
    return { n: g.n + 1, edges: edges, t: g.n };
  }
  /* Floyd-Warshall (reference): D[u][v] shortest distance; neg = some D[v][v] < 0. */
  function floydWarshall(n, edges) {
    var D = [], i, j, k;
    for (i = 0; i < n; i++) { D.push([]); for (j = 0; j < n; j++) D[i].push(i === j ? 0 : INF); }
    edges.forEach(function (e) { if (e.c < D[e.u][e.v]) D[e.u][e.v] = e.c; });
    for (k = 0; k < n; k++) for (i = 0; i < n; i++) for (j = 0; j < n; j++)
      if (D[i][k] < INF && D[k][j] < INF && D[i][k] + D[k][j] < D[i][j]) D[i][j] = D[i][k] + D[k][j];
    var neg = false; for (i = 0; i < n; i++) if (D[i][i] < 0) neg = true;
    return { D: D, neg: neg };
  }

  var API = {
    INF: INF,
    sortIntervals: sortIntervals, computeP: computeP, wisTable: wisTable, wisTrace: wisTrace, wisBrute: wisBrute, wisCalls: wisCalls, wisTree: wisTree,
    knapTable: knapTable, knapTrace: knapTrace, knapBrute: knapBrute,
    lineFit: lineFit, sseTable: sseTable, segTable: segTable, segTrace: segTrace, segBrute: segBrute,
    alignTable: alignTable, alignCell: alignCell, alignTrace: alignTrace, alignBrute: alignBrute,
    bellmanFord: bellmanFord, spTree: spTree, pathTo: pathTo, withSink: withSink, floydWarshall: floydWarshall
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.DPAlgo = API;
})(typeof window !== "undefined" ? window : this);
