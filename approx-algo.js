/* Chapter 11 algorithms as pure functions (no drawing): vertex cover by maximal matching,
   load balancing (list scheduling, LPT, exact optimum), k-center (farthest-point greedy, exact optimum). */
(function (root) {
  "use strict";

  /* ---------------------------------------------------------------- vertex cover */
  function isCover(edges, inCover) {
    return edges.every(function (e) { return inCover[e[0]] || inCover[e[1]]; });
  }
  /* Scan the edges in the given order; take an edge if neither endpoint is used yet.
     The matched vertices form the cover (a maximal matching M gives a cover of size 2|M|). */
  function vcMatching(n, edges, order) {
    order = order || edges.map(function (_, i) { return i; });
    var used = [], i, M = [], steps = [];
    for (i = 0; i < n; i++) used.push(false);
    order.forEach(function (ei) {
      var e = edges[ei], take = !used[e[0]] && !used[e[1]];
      var blocked = take ? -1 : (used[e[0]] ? e[0] : e[1]);
      if (take) { used[e[0]] = used[e[1]] = true; M.push(ei); }
      steps.push({ edge: ei, taken: take, blocked: blocked, used: used.slice(), M: M.slice() });
    });
    var cover = [];
    for (i = 0; i < n; i++) if (used[i]) cover.push(i);
    return { matching: M, cover: cover, inCover: used, steps: steps };
  }
  /* Exact minimum vertex cover by trying all subsets (n <= 20). */
  function vcBrute(n, edges) {
    var em = edges.map(function (e) { return (1 << e[0]) | (1 << e[1]); });
    var best = n + 1, bestMask = 0, mask, e, ok, pc;
    for (mask = 0; mask < (1 << n); mask++) {
      pc = 0; var x = mask; while (x) { pc += x & 1; x >>>= 1; }
      if (pc >= best) continue;
      ok = true;
      for (e = 0; e < em.length; e++) if (!(mask & em[e])) { ok = false; break; }
      if (ok) { best = pc; bestMask = mask; }
    }
    var set = [];
    for (var i = 0; i < n; i++) if (bestMask & (1 << i)) set.push(i);
    return { size: best, set: set };
  }

  /* ---------------------------------------------------------------- load balancing */
  /* Place the jobs one by one (in the given order) on the machine that is currently least loaded. */
  function listSchedule(jobs, m, order) {
    order = order || jobs.map(function (_, i) { return i; });
    var loads = [], assign = [], steps = [], k, i;
    for (k = 0; k < m; k++) loads.push(0);
    order.forEach(function (j) {
      var before = loads.slice(), best = 0;
      for (k = 1; k < m; k++) if (loads[k] < loads[best]) best = k;
      loads[best] += jobs[j]; assign[j] = best;
      steps.push({ job: j, machine: best, before: before, loads: loads.slice() });
    });
    var mk = Math.max.apply(null, loads);
    return { assign: assign, loads: loads, makespan: mk, steps: steps, order: order };
  }
  function lptOrder(jobs) {
    return jobs.map(function (_, i) { return i; }).sort(function (a, b) { return jobs[b] - jobs[a] || a - b; });
  }
  function lpt(jobs, m) { return listSchedule(jobs, m, lptOrder(jobs)); }

  /* Exact optimum by branch and bound (fine for about 16 jobs). */
  function optMakespan(jobs, m) {
    var ord = lptOrder(jobs), t = ord.map(function (j) { return jobs[j]; }), n = t.length;
    var seed = lpt(jobs, m), best = seed.makespan, bestAssign = seed.assign.slice();
    var lb = Math.max(Math.max.apply(null, t), Math.ceil(t.reduce(function (a, b) { return a + b; }, 0) / m));
    var loads = [], cur = [], k;
    for (k = 0; k < m; k++) loads.push(0);
    function dfs(i, curMax) {
      if (best <= lb) return;
      if (i === n) { if (curMax < best) { best = curMax; bestAssign = []; for (var q = 0; q < n; q++) bestAssign[ord[q]] = cur[q]; } return; }
      var seen = {};
      for (var k2 = 0; k2 < m; k2++) {
        if (seen[loads[k2]]) continue; seen[loads[k2]] = true;
        var nl = loads[k2] + t[i];
        if (nl >= best) continue;
        loads[k2] = nl; cur[i] = k2;
        dfs(i + 1, Math.max(curMax, nl));
        loads[k2] -= t[i];
      }
    }
    dfs(0, 0);
    var L = []; for (k = 0; k < m; k++) L.push(0);
    jobs.forEach(function (x, j) { L[bestAssign[j]] += x; });
    return { makespan: Math.max.apply(null, L), assign: bestAssign, loads: L };
  }
  /* The three lower bounds on the optimum used in the lecture. */
  function lowerBounds(jobs, m) {
    var sorted = jobs.slice().sort(function (a, b) { return b - a; });
    var sum = jobs.reduce(function (a, b) { return a + b; }, 0);
    return { avg: sum / m, longest: sorted[0], pair: jobs.length > m ? sorted[m - 1] + sorted[m] : 0, twoSmall: jobs.length > m ? 2 * sorted[m] : 0 };
  }
  /* The machine with the largest load and the job that was placed on it last. */
  function bottleneck(res) {
    var b = 0, k;
    for (k = 1; k < res.loads.length; k++) if (res.loads[k] > res.loads[b]) b = k;
    var last = -1;
    res.steps.forEach(function (s) { if (s.machine === b) last = s.job; });
    return { machine: b, job: last };
  }

  /* ---------------------------------------------------------------- k-center */
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function nearest(pts, centers) {
    return pts.map(function (p) {
      var best = -1, bd = Infinity;
      centers.forEach(function (c) { var d = dist(p, pts[c]); if (d < bd) { bd = d; best = c; } });
      return { c: best, d: bd };
    });
  }
  function radius(pts, centers) {
    return Math.max.apply(null, nearest(pts, centers).map(function (x) { return x.d; }));
  }
  /* Farthest-point greedy: start from site `first`; repeatedly add the site farthest from all current centres.
     steps[i] describes the state with i+1 centres. */
  function kcenterGreedy(pts, k, first) {
    var centers = [first || 0], steps = [];
    k = Math.min(k, pts.length);
    for (;;) {
      var nn = nearest(pts, centers), far = 0;
      nn.forEach(function (x, i) { if (x.d > nn[far].d) far = i; });
      steps.push({ centers: centers.slice(), assign: nn.map(function (x) { return x.c; }), dists: nn.map(function (x) { return x.d; }), radius: nn[far].d, farthest: far });
      if (centers.length >= k) break;
      centers.push(far);
    }
    return { centers: centers, radius: steps[steps.length - 1].radius, steps: steps };
  }
  /* Exact optimum when centres must be sites: try every k-subset. */
  function kcenterBrute(pts, k) {
    var n = pts.length, best = Infinity, bestC = [], cur = [];
    k = Math.min(k, n);
    var D = pts.map(function (p) { return pts.map(function (q) { return dist(p, q); }); });
    function rec(start, left) {
      if (left === 0) {
        var r = 0;
        for (var i = 0; i < n && r < best; i++) { var d = Infinity; for (var j = 0; j < cur.length; j++) if (D[i][cur[j]] < d) d = D[i][cur[j]]; if (d > r) r = d; }
        if (r < best) { best = r; bestC = cur.slice(); }
        return;
      }
      for (var s = start; s <= n - left; s++) { cur.push(s); rec(s + 1, left - 1); cur.pop(); }
    }
    rec(0, k);
    return { radius: best, centers: bestC };
  }

  var API = { isCover: isCover, vcMatching: vcMatching, vcBrute: vcBrute, listSchedule: listSchedule, lptOrder: lptOrder, lpt: lpt,
    optMakespan: optMakespan, lowerBounds: lowerBounds, bottleneck: bottleneck, dist: dist, radius: radius, kcenterGreedy: kcenterGreedy, kcenterBrute: kcenterBrute };
  root.ApproxAlgo = API;
  if (typeof module !== "undefined") module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
