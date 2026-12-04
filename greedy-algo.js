/* Greedy algorithms, as pure functions (no DOM). Used by greedy-1.js and greedy-2.js, and tested in tests/greedy-tests.js.
   Chapter 4 of Kleinberg and Tardos, Algorithm Design. */
(function (root) {
  "use strict";
  var GA = {};
  var INF = Infinity;

  /* ============================================================ interval scheduling */
  /* A job is {s, f}: start and finish. Two jobs are compatible when one finishes no later than the other starts. */
  function conflict(a, b) { return a.s < b.f && b.s < a.f; }
  GA.conflict = conflict;

  GA.RULES = [
    { id: "start", name: "Earliest start time", metric: "start time" },
    { id: "short", name: "Shortest interval", metric: "length" },
    { id: "conf", name: "Fewest conflicts", metric: "conflicts" },
    { id: "finish", name: "Earliest finish time", metric: "finish time" }
  ];

  function metric(jobs, rem, i, rule) {
    var j = jobs[i];
    if (rule === "start") return j.s;
    if (rule === "short") return j.f - j.s;
    if (rule === "finish") return j.f;
    var c = 0;
    rem.forEach(function (k) { if (k !== i && conflict(j, jobs[k])) c++; });
    return c;
  }

  /* Generic greedy: repeatedly pick the job minimising the rule among the remaining jobs (ties: lowest index),
     accept it and delete every remaining job that conflicts with it. */
  GA.greedyIntervals = function (jobs, rule) {
    var rem = jobs.map(function (_, i) { return i; }), chosen = [], removed = [], steps = [];
    steps.push({ kind: "init", rem: rem.slice(), chosen: [], removed: [], metric: metricMap(rem) });
    function metricMap(r) { var m = {}; r.forEach(function (i) { m[i] = metric(jobs, r, i, rule); }); return m; }
    while (rem.length) {
      var mm = metricMap(rem), best = -1;
      rem.forEach(function (i) { if (best < 0 || mm[i] < mm[best]) best = i; });
      steps.push({ kind: "pick", pick: best, rem: rem.slice(), chosen: chosen.slice(), removed: removed.slice(), metric: mm });
      chosen.push(best);
      var gone = rem.filter(function (k) { return k !== best && conflict(jobs[best], jobs[k]); });
      rem = rem.filter(function (k) { return k !== best && gone.indexOf(k) < 0; });
      removed = removed.concat(gone);
      steps.push({ kind: "accept", pick: best, rem: rem.slice(), chosen: chosen.slice(), removed: removed.slice(), gone: gone, metric: {} });
    }
    steps.push({ kind: "done", rem: [], chosen: chosen.slice(), removed: removed.slice(), metric: {} });
    return { chosen: chosen, steps: steps };
  };

  /* Exact optimum by dynamic programming over jobs sorted by finish time (independent of the greedy rules). */
  GA.optimumIntervals = function (jobs) {
    var ord = jobs.map(function (_, i) { return i; }).sort(function (a, b) { return jobs[a].f - jobs[b].f || jobs[a].s - jobs[b].s || a - b; });
    var n = ord.length, best = [[]], k, j;
    for (k = 1; k <= n; k++) {
      var job = jobs[ord[k - 1]], p = 0;
      for (j = k - 1; j >= 1; j--) if (jobs[ord[j - 1]].f <= job.s) { p = j; break; }
      var take = best[p].concat([ord[k - 1]]);
      best.push(take.length > best[k - 1].length ? take : best[k - 1]);
    }
    return best[n];
  };

  /* Brute force: size of the largest set of pairwise compatible jobs (tries every subset by recursion). */
  GA.bruteIntervals = function (jobs) {
    var best = 0;
    (function rec(i, chosen) {
      if (chosen.length + (jobs.length - i) <= best) return;
      if (i === jobs.length) { best = Math.max(best, chosen.length); return; }
      var ok = chosen.every(function (c) { return !conflict(jobs[c], jobs[i]); });
      if (ok) { chosen.push(i); rec(i + 1, chosen); chosen.pop(); }
      rec(i + 1, chosen);
    })(0, []);
    return best;
  };

  GA.isCompatibleSet = function (jobs, idx) {
    for (var a = 0; a < idx.length; a++) for (var b = a + 1; b < idx.length; b++) if (conflict(jobs[idx[a]], jobs[idx[b]])) return false;
    return true;
  };

  /* ============================================================ interval partitioning */
  /* Depth = largest number of jobs that overlap at one moment. */
  GA.depth = function (jobs) {
    var ev = [];
    jobs.forEach(function (j) { ev.push([j.s, 1]); ev.push([j.f, -1]); });
    ev.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); /* finishes before starts at the same time */
    var cur = 0, d = 0, at = 0;
    ev.forEach(function (e) { cur += e[1]; if (cur > d) { d = cur; at = e[0]; } });
    return { depth: d, at: at };
  };

  /* Earliest-start-time-first: give each job the lowest-numbered resource that is free at its start. */
  GA.partition = function (jobs) {
    var order = jobs.map(function (_, i) { return i; }).sort(function (a, b) { return jobs[a].s - jobs[b].s || a - b; });
    var lastFin = [], lastJob = [], label = jobs.map(function () { return -1; }), steps = [];
    order.forEach(function (i, pos) {
      var j = jobs[i], busy = [], r = -1, q;
      for (q = 0; q < lastFin.length; q++) {
        if (lastFin[q] > j.s) busy.push([q, lastJob[q]]);
        else if (r < 0) r = q;
      }
      var isNew = r < 0;
      if (isNew) { r = lastFin.length; lastFin.push(0); lastJob.push(-1); }
      lastFin[r] = j.f; lastJob[r] = i; label[i] = r;
      steps.push({ kind: "assign", pos: pos, job: i, label: r, isNew: isNew, busy: busy, labels: label.slice(), used: lastFin.length });
    });
    return { label: label, used: lastFin.length, order: order, steps: steps };
  };

  GA.validPartition = function (jobs, label) {
    for (var a = 0; a < jobs.length; a++) for (var b = a + 1; b < jobs.length; b++)
      if (label[a] === label[b] && conflict(jobs[a], jobs[b])) return false;
    return true;
  };

  /* ============================================================ minimising maximum lateness */
  /* A job is {t, d}: processing time and deadline. Lateness of job j finishing at f is max(0, f - d). */
  GA.schedule = function (jobs, order) {
    var t = 0, out = [], L = 0;
    order.forEach(function (j) {
      var s = t, f = t + jobs[j].t, late = Math.max(0, f - jobs[j].d);
      out.push({ job: j, s: s, f: f, late: late }); t = f; if (late > L) L = late;
    });
    return { blocks: out, L: L, total: t };
  };
  GA.edfOrder = function (jobs) {
    return jobs.map(function (_, i) { return i; }).sort(function (a, b) { return jobs[a].d - jobs[b].d || a - b; });
  };
  GA.LRULES = [
    { id: "edf", name: "Earliest deadline first", key: function (j) { return j.d; } },
    { id: "spt", name: "Shortest processing time first", key: function (j) { return j.t; } },
    { id: "slack", name: "Smallest slack first (d - t)", key: function (j) { return j.d - j.t; } }
  ];
  GA.orderByRule = function (jobs, rule) {
    var r = GA.LRULES.filter(function (x) { return x.id === rule; })[0];
    return jobs.map(function (_, i) { return i; }).sort(function (a, b) { return r.key(jobs[a]) - r.key(jobs[b]) || a - b; });
  };
  GA.bruteLateness = function (jobs) {
    var n = jobs.length, best = INF, used = [], cur = [];
    (function rec() {
      if (cur.length === n) { best = Math.min(best, GA.schedule(jobs, cur).L); return; }
      for (var i = 0; i < n; i++) if (!used[i]) { used[i] = true; cur.push(i); rec(); cur.pop(); used[i] = false; }
    })();
    return best;
  };
  GA.inversions = function (jobs, order) {
    var c = 0, a, b;
    for (a = 0; a < order.length; a++) for (b = a + 1; b < order.length; b++) if (jobs[order[a]].d > jobs[order[b]].d) c++;
    return c;
  };
  /* Exchange argument made executable: while some schedule has an inversion, there is an adjacent one; swap it. */
  GA.swapSteps = function (jobs, order) {
    var cur = order.slice(), steps = [];
    steps.push({ kind: "start", order: cur.slice(), L: GA.schedule(jobs, cur).L, inv: GA.inversions(jobs, cur) });
    for (;;) {
      var i = -1, k;
      for (k = 0; k + 1 < cur.length; k++) if (jobs[cur[k]].d > jobs[cur[k + 1]].d) { i = k; break; }
      if (i < 0) break;
      var a = cur[i], b = cur[i + 1], S = 0, q;
      for (q = 0; q < i; q++) S += jobs[cur[q]].t;
      var F = S + jobs[a].t + jobs[b].t;
      var info = {
        a: a, b: b, i: i, S: S, F: F,
        oldLa: Math.max(0, S + jobs[a].t - jobs[a].d), oldLb: Math.max(0, F - jobs[b].d),
        newLb: Math.max(0, S + jobs[b].t - jobs[b].d), newLa: Math.max(0, F - jobs[a].d)
      };
      var before = cur.slice(), Lbefore = GA.schedule(jobs, cur).L;
      cur[i] = b; cur[i + 1] = a;
      steps.push({ kind: "swap", info: info, before: before, order: cur.slice(), Lbefore: Lbefore, L: GA.schedule(jobs, cur).L, inv: GA.inversions(jobs, cur) });
    }
    steps.push({ kind: "done", order: cur.slice(), L: GA.schedule(jobs, cur).L, inv: 0 });
    return steps;
  };

  /* ============================================================ Dijkstra */
  /* Graph: {n, edges: [{u, v, w}], directed}. Weights are non-negative. */
  GA.adjacency = function (g) {
    var adj = [], i;
    for (i = 0; i < g.n; i++) adj.push([]);
    g.edges.forEach(function (e, k) {
      adj[e.u].push({ to: e.v, w: e.w, e: k });
      if (!g.directed) adj[e.v].push({ to: e.u, w: e.w, e: k });
    });
    return adj;
  };

  GA.dijkstra = function (g, src) {
    var adj = GA.adjacency(g), n = g.n, dist = [], predE = [], done = [], steps = [], cnt = { extract: 0, relax: 0, decrease: 0 }, i;
    for (i = 0; i < n; i++) { dist.push(INF); predE.push(-1); done.push(false); }
    dist[src] = 0;
    function pq() {
      var l = [];
      for (var v = 0; v < n; v++) if (!done[v] && dist[v] < INF) l.push({ v: v, key: dist[v] });
      return l.sort(function (a, b) { return a.key - b.key || a.v - b.v; });
    }
    function snap(kind, extra) {
      var s = { kind: kind, dist: dist.slice(), predE: predE.slice(), done: done.slice(), pq: pq(), cnt: { extract: cnt.extract, relax: cnt.relax, decrease: cnt.decrease } };
      for (var k in extra) s[k] = extra[k];
      steps.push(s);
    }
    snap("init", {});
    for (;;) {
      var q = pq();
      if (!q.length) break;
      var u = q[0].v;
      done[u] = true; cnt.extract++;
      snap("extract", { u: u });
      adj[u].forEach(function (a) {
        var cand = dist[u] + a.w, old = dist[a.to], imp = false;
        cnt.relax++;
        if (!done[a.to] && cand < dist[a.to]) { dist[a.to] = cand; predE[a.to] = a.e; imp = true; if (old < INF) cnt.decrease++; }
        snap("relax", { u: u, v: a.to, e: a.e, cand: cand, old: old, improved: imp, settled: done[a.to] && !imp });
      });
    }
    snap("done", {});
    return { dist: dist, predE: predE, steps: steps };
  };

  GA.bellmanFord = function (g, src) {
    var d = [], i, ch = true, it = 0;
    for (i = 0; i < g.n; i++) d.push(INF);
    d[src] = 0;
    while (ch && it++ <= g.n) {
      ch = false;
      g.edges.forEach(function (e) {
        if (d[e.u] + e.w < d[e.v]) { d[e.v] = d[e.u] + e.w; ch = true; }
        if (!g.directed && d[e.v] + e.w < d[e.u]) { d[e.u] = d[e.v] + e.w; ch = true; }
      });
    }
    return d;
  };

  /* ============================================================ minimum spanning trees */
  function edgeLess(g) { return function (a, b) { return g.edges[a].w - g.edges[b].w || a - b; }; }
  GA.edgeLess = edgeLess;

  function forestAdj(g, chosen) {
    var adj = [], i;
    for (i = 0; i < g.n; i++) adj.push([]);
    chosen.forEach(function (k) { var e = g.edges[k]; adj[e.u].push([e.v, k]); adj[e.v].push([e.u, k]); });
    return adj;
  }
  /* edges on the forest path from a to b, or null if they are in different trees */
  function forestPath(g, chosen, a, b) {
    var adj = forestAdj(g, chosen), prev = {}, q = [a], seen = {};
    seen[a] = true;
    while (q.length) {
      var u = q.shift();
      if (u === b) break;
      adj[u].forEach(function (x) { if (!seen[x[0]]) { seen[x[0]] = true; prev[x[0]] = [u, x[1]]; q.push(x[0]); } });
    }
    if (!seen[b]) return null;
    var path = [], c = b;
    while (c !== a) { path.push(prev[c][1]); c = prev[c][0]; }
    return path.reverse();
  }
  function forestComp(g, chosen, a) {
    var adj = forestAdj(g, chosen), seen = {}, q = [a], out = [];
    seen[a] = true;
    while (q.length) { var u = q.shift(); out.push(u); adj[u].forEach(function (x) { if (!seen[x[0]]) { seen[x[0]] = true; q.push(x[0]); } }); }
    return out.sort(function (x, y) { return x - y; });
  }
  GA.forestPath = forestPath; GA.forestComp = forestComp;

  /* Kruskal: consider edges by increasing weight; add an edge unless it closes a cycle. */
  GA.kruskal = function (g) {
    var order = g.edges.map(function (_, i) { return i; }).sort(edgeLess(g)), chosen = [], trace = [], w = 0;
    order.forEach(function (e) {
      var ed = g.edges[e], path = forestPath(g, chosen, ed.u, ed.v);
      if (path === null) {
        trace.push({ e: e, acc: true, cut: forestComp(g, chosen, ed.u) });
        chosen.push(e); w += ed.w;
      } else trace.push({ e: e, acc: false, cycle: path });
    });
    return { chosen: chosen, weight: w, trace: trace, order: order };
  };

  /* Prim: grow a tree from start; always add the cheapest edge leaving the tree. */
  GA.prim = function (g, start) {
    var S = {}, inS = [start], chosen = [], trace = [], w = 0;
    S[start] = true;
    for (;;) {
      var cross = [];
      g.edges.forEach(function (e, k) { if (!!S[e.u] !== !!S[e.v]) cross.push(k); });
      if (!cross.length) break;
      cross.sort(edgeLess(g));
      var k = cross[0], e = g.edges[k], nv = S[e.u] ? e.v : e.u;
      trace.push({ e: k, v: nv, S: inS.slice().sort(function (a, b) { return a - b; }), cross: cross });
      S[nv] = true; inS.push(nv); chosen.push(k); w += e.w;
    }
    return { chosen: chosen, weight: w, trace: trace };
  };

  GA.connected = function (g) {
    if (g.n === 0) return true;
    var all = g.edges.map(function (_, i) { return i; });
    return forestComp(g, all, 0).length === g.n;
  };

  /* Brute force: lightest set of n-1 edges that connects the graph (tries all subsets). */
  GA.bruteMST = function (g) {
    var best = INF, m = g.edges.length, n = g.n;
    (function rec(i, chosen, w) {
      if (w >= best) return;
      if (chosen.length === n - 1) {
        if (forestComp(g, chosen, 0).length === n) best = w;
        return;
      }
      if (i === m || chosen.length + (m - i) < n - 1) return;
      var ed = g.edges[i];
      if (forestPath(g, chosen, ed.u, ed.v) === null) { chosen.push(i); rec(i + 1, chosen, w + ed.w); chosen.pop(); }
      rec(i + 1, chosen, w);
    })(0, [], 0);
    return best;
  };

  /* ============================================================ clustering (Kruskal stopped early) */
  GA.dist = function (p, q) { return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); };

  /* All merges Kruskal would make on the complete graph of the points, closest pair first. */
  GA.clusterMerges = function (pts) {
    var n = pts.length, pairs = [], i, j, parent = [];
    for (i = 0; i < n; i++) parent.push(i);
    function find(x) { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) pairs.push({ a: i, b: j, d: GA.dist(pts[i], pts[j]) });
    pairs.sort(function (x, y) { return x.d - y.d || x.a - y.a || x.b - y.b; });
    var merges = [];
    pairs.forEach(function (p) {
      var ra = find(p.a), rb = find(p.b);
      if (ra !== rb) { parent[ra] = rb; merges.push(p); }
    });
    return merges;
  };
  /* cluster label of every point after the first m merges (labels numbered by smallest member) */
  GA.clusterLabels = function (n, merges, m) {
    var parent = [], i;
    for (i = 0; i < n; i++) parent.push(i);
    function find(x) { while (parent[x] !== x) x = parent[x]; return x; }
    for (i = 0; i < m && i < merges.length; i++) parent[find(merges[i].a)] = find(merges[i].b);
    var map = {}, c = 0, out = [];
    for (i = 0; i < n; i++) { var r = find(i); if (map[r] === undefined) map[r] = c++; out.push(map[r]); }
    return out;
  };
  GA.spacing = function (pts, labels) {
    var s = INF, i, j;
    for (i = 0; i < pts.length; i++) for (j = i + 1; j < pts.length; j++) if (labels[i] !== labels[j]) s = Math.min(s, GA.dist(pts[i], pts[j]));
    return s;
  };
  /* Brute force: best spacing over every partition of the points into exactly k non-empty groups. */
  GA.bruteSpacing = function (pts, k) {
    var n = pts.length, best = -1, lab = [];
    (function rec(i, used) {
      if (i === n) { if (used === k) best = Math.max(best, GA.spacing(pts, lab)); return; }
      for (var c = 0; c <= Math.min(used, k - 1); c++) { lab[i] = c; rec(i + 1, Math.max(used, c + 1)); }
    })(0, 0);
    return best;
  };

  /* ============================================================ Huffman codes */
  GA.huffman = function (freqs) {
    var nodes = freqs.map(function (f, i) { return { id: i, w: f, sym: i, l: -1, r: -1 }; });
    var forest = nodes.map(function (_, i) { return i; }), steps = [];
    steps.push({ kind: "init", forest: forest.slice() });
    while (forest.length > 1) {
      forest.sort(function (a, b) { return nodes[a].w - nodes[b].w || a - b; });
      var a = forest[0], b = forest[1], id = nodes.length;
      nodes.push({ id: id, w: nodes[a].w + nodes[b].w, sym: -1, l: a, r: b });
      forest = forest.slice(2); forest.push(id);
      steps.push({ kind: "merge", a: a, b: b, id: id, forest: forest.slice() });
    }
    var root = forest[0], codes = freqs.map(function () { return ""; });
    (function walk(v, code) {
      var nd = nodes[v];
      if (nd.sym >= 0) { codes[nd.sym] = code || "0"; return; }
      walk(nd.l, code + "0"); walk(nd.r, code + "1");
    })(root, "");
    var bits = 0, total = 0;
    freqs.forEach(function (f, i) { bits += f * codes[i].length; total += f; });
    return { nodes: nodes, steps: steps, root: root, codes: codes, bits: bits, total: total };
  };
  GA.fixedBits = function (n, total) { return total * Math.max(1, Math.ceil(Math.log(n) / Math.LN2 - 1e-12)); };
  GA.entropyBits = function (freqs) {
    var N = 0, h = 0;
    freqs.forEach(function (f) { N += f; });
    freqs.forEach(function (f) { if (f > 0) h -= f * Math.log(f / N) / Math.LN2; });
    return h;
  };
  /* Brute force: cheapest binary tree over the weights, by trying every possible pair to merge next. */
  GA.bruteHuffman = function (ws) {
    if (ws.length === 1) return 0;
    var best = INF, i, j;
    for (i = 0; i < ws.length; i++) for (j = i + 1; j < ws.length; j++) {
      var rest = ws.filter(function (_, k) { return k !== i && k !== j; }), s = ws[i] + ws[j];
      rest.push(s);
      best = Math.min(best, s + GA.bruteHuffman(rest));
    }
    return best;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = GA; else root.GreedyAlgo = GA;
})(typeof window !== "undefined" ? window : this);
