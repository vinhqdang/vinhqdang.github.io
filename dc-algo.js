/* Divide and conquer: pure algorithm code (no DOM). Used by dc-1.js and dc-2.js, and tested in tests/dc-test.js. */
(function (root) {
  "use strict";
  var DC = {};

  /* ---------------------------------------------------------------- small helpers */
  function log2(x) { return Math.log(x) / Math.LN2; }
  DC.log2 = log2;
  DC.rng = function (seed) { /* mulberry32 */
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };

  /* ================================================================ MERGESORT / COUNTING INVERSIONS */
  /* Builds the recursion tree on positions [lo, hi) and the list of animation steps.
     Items are {v: value, id: original index}. Merging takes from the left run when L[i] <= R[j] (stable),
     so an inversion (a before b with a > b) is counted exactly when an element of the right run is output
     while elements of the left run are still waiting: each of those waiting elements is larger than it. */
  DC.msTrace = function (values) {
    var n = values.length, nodes = [], steps = [], cmp = 0, inv = 0;
    var items = values.map(function (v, i) { return { v: v, id: i }; });
    function build(lo, hi, depth, parent) {
      var nd = { id: nodes.length, lo: lo, hi: hi, depth: depth, parent: parent, kids: [] };
      nodes.push(nd);
      if (hi - lo > 1) { var mid = (lo + hi) >> 1; nd.kids = [build(lo, mid, depth + 1, nd.id).id, build(mid, hi, depth + 1, nd.id).id]; }
      return nd;
    }
    if (n === 0) return { nodes: [], steps: [], sorted: [], comparisons: 0, inversions: 0, pairs: [] };
    build(0, n, 0, -1);
    var status = nodes.map(function () { return 0; });   /* 0 unseen, 1 open (unsorted), 2 sorted */
    var vals = nodes.map(function (nd) { return items.slice(nd.lo, nd.hi); });
    var cur = nodes.map(function (nd) { return items.slice(nd.lo, nd.hi); });  /* what a node currently shows */
    var allPairs = [];
    function snap(kind, node, extra) {
      var s = { kind: kind, node: node, status: status.slice(), cur: cur.slice(), cmp: cmp, inv: inv, pairsDone: allPairs.length };
      for (var k in extra) s[k] = extra[k];
      steps.push(s);
    }
    status[0] = 1;
    snap("start", 0, {});
    function rec(id) {
      var nd = nodes[id];
      if (nd.kids.length === 0) return nd; /* leaf: sorted already (set when parent divides) */
      var L = nodes[nd.kids[0]], R = nodes[nd.kids[1]];
      status[L.id] = 1; status[R.id] = 1;
      if (L.kids.length === 0) status[L.id] = 2;
      if (R.kids.length === 0) status[R.id] = 2;
      snap("divide", id, {});
      rec(L.id); rec(R.id);
      /* merge */
      var A = cur[L.id], B = cur[R.id], i = 0, j = 0, out = [];
      while (i < A.length && j < B.length) {
        cmp++;
        var takeL = A[i].v <= B[j].v, pairs = [];
        if (takeL) { out.push(A[i]); i++; }
        else {
          for (var q = i; q < A.length; q++) pairs.push([A[q], B[j]]);
          inv += pairs.length; pairs.forEach(function (p) { allPairs.push(p); });
          out.push(B[j]); j++;
        }
        cur[id] = out.concat(A.slice(i), B.slice(j)); /* output so far, then what is left over */
        snap("take", id, { A: A, B: B, i: i, j: j, outLen: out.length, took: takeL ? "L" : "R", pairs: pairs, cmpA: takeL ? i - 1 : i, cmpB: takeL ? j : j - 1 });
      }
      if (i < A.length || j < B.length) {
        out = out.concat(A.slice(i), B.slice(j));
        cur[id] = out;
        snap("flush", id, { A: A, B: B, i: A.length, j: B.length, outLen: out.length, side: i < A.length ? "L" : "R", pairs: [] });
      }
      cur[id] = out; vals[id] = out; status[id] = 2;
      snap("merged", id, { A: A, B: B, i: A.length, j: B.length, outLen: out.length, pairs: [] });
      return nd;
    }
    /* "cur" for an unsorted node while it is being merged must not show before children exist: keep original until merge starts */
    rec(0);
    snap("done", 0, {});
    return { nodes: nodes, steps: steps, sorted: cur[0].map(function (x) { return x.v; }), comparisons: cmp, inversions: inv, pairs: allPairs };
  };
  DC.mergesort = function (a) { return DC.msTrace(a).sorted; };
  DC.countInversionsBrute = function (a) {
    var c = 0, ops = 0;
    for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++) { ops++; if (a[i] > a[j]) c++; }
    return { count: c, comparisons: ops };
  };
  /* fast version without trace (for tests on large inputs) */
  DC.sortAndCount = function (a) {
    if (a.length <= 1) return { sorted: a.slice(), count: 0 };
    var m = a.length >> 1, L = DC.sortAndCount(a.slice(0, m)), R = DC.sortAndCount(a.slice(m)), out = [], i = 0, j = 0, c = L.count + R.count;
    while (i < L.sorted.length && j < R.sorted.length) {
      if (L.sorted[i] <= R.sorted[j]) out.push(L.sorted[i++]); else { out.push(R.sorted[j++]); c += L.sorted.length - i; }
    }
    return { sorted: out.concat(L.sorted.slice(i), R.sorted.slice(j)), count: c };
  };

  /* ================================================================ RECURRENCES T(n) = a T(n/b) + f(n), f(n) = n^d (log2 n)^k */
  DC.f = function (size, d, k) { if (size <= 1) return 1; return Math.pow(size, d) * (k ? Math.pow(log2(size), k) : 1); };
  DC.levelInfo = function (a, b, d, k, L) {
    /* levels 0..L-1 are internal (size b^(L-i)); level L is the leaves (size 1, cost 1 each) */
    var out = [], i;
    for (i = 0; i <= L; i++) {
      var size = Math.pow(b, L - i), cnt = Math.pow(a, i);
      var each = i === L ? 1 : DC.f(size, d, k);
      out.push({ level: i, size: size, count: cnt, each: each, work: cnt * each });
    }
    return out;
  };
  DC.exactT = function (a, b, d, k, L) { return DC.levelInfo(a, b, d, k, L).reduce(function (s, x) { return s + x.work; }, 0); };
  DC.master = function (a, b, d, k) {
    var c = Math.log(a) / Math.log(b), eps = 1e-9, res = { crit: c };
    if (d > c + eps) { res.kind = "root"; res.slideCase = 1; res.pow = d; res.logpow = k; }
    else if (Math.abs(d - c) <= eps) { res.kind = "balanced"; res.slideCase = 2; res.pow = c; res.logpow = k + 1; }
    else { res.kind = "leaves"; res.slideCase = 3; res.pow = c; res.logpow = 0; }
    return res;
  };
  function numStr(x) { var r = Math.round(x * 1000) / 1000; return String(r); }
  DC.thetaText = function (m) {
    var p = m.pow, s = "n";
    if (Math.abs(p) < 1e-9) s = ""; else if (Math.abs(p - 1) > 1e-9) s = "n^" + numStr(p);
    if (m.logpow > 0) s += (s ? " " : "") + "log" + (m.logpow > 1 ? "^" + m.logpow : "") + " n";
    return "Θ(" + (s || "1") + ")";
  };
  /* ratio r between consecutive levels (going down): a / b^d */
  DC.ratio = function (a, b, d) { return a / Math.pow(b, d); };

  /* ================================================================ SELECTION (median of medians) */
  function Counter() { this.c = 0; }
  function insertionSort(g, cn) {
    var a = g.slice();
    for (var i = 1; i < a.length; i++) { var x = a[i], j = i - 1; while (j >= 0) { cn.c++; if (a[j] > x) { a[j + 1] = a[j]; j--; } else break; } a[j + 1] = x; }
    return a;
  }
  /* strategy: "mom" | "first" | "random" */
  function choosePivot(A, strategy, cn, rnd, depthInfo) {
    if (strategy === "first") return A[0];
    if (strategy === "random") return A[Math.floor(rnd() * A.length)];
    var groups = [], i;
    for (i = 0; i < A.length; i += 5) groups.push(A.slice(i, i + 5));
    var meds = groups.map(function (g) { var s = insertionSort(g, cn); return s[(s.length - 1) >> 1]; });
    return selectRec(meds, ((meds.length + 1) >> 1), "mom", cn, rnd);   /* the recursive call on ~n/5 medians */
  }
  function selectRec(A, k, strategy, cn, rnd) {
    if (A.length <= 5) { var s = insertionSort(A, cn); return s[k - 1]; }
    var p = choosePivot(A, strategy, cn, rnd), L = [], E = [], G = [];
    for (var i = 0; i < A.length; i++) { cn.c++; if (A[i] < p) L.push(A[i]); else { cn.c++; if (A[i] === p) E.push(A[i]); else G.push(A[i]); } }
    if (k <= L.length) return selectRec(L, k, strategy, cn, rnd);
    if (k <= L.length + E.length) return p;
    return selectRec(G, k - L.length - E.length, strategy, cn, rnd);
  }
  DC.select = function (A, k, strategy, seed) { var cn = new Counter(); var v = selectRec(A.slice(), k, strategy || "mom", cn, DC.rng(seed || 1)); return { value: v, comparisons: cn.c }; };
  /* Trace of the top-level rounds: each round shows groups of 5, medians, pivot, partition and which side we keep. */
  DC.selectTrace = function (A0, k0, strategy, seed) {
    var A = A0.slice(), k = k0, rounds = [], cn = new Counter(), rnd = DC.rng(seed || 1), guard = 0;
    while (guard++ < 1000) {
      var rd = { arr: A.slice(), k: k, startCmp: cn.c, n: A.length };
      if (A.length <= 5) { var s = insertionSort(A, cn); rd.base = true; rd.sorted = s; rd.answer = s[k - 1]; rd.endCmp = cn.c; rounds.push(rd); break; }
      var p;
      if (strategy === "mom") {
        var groups = [], i;
        for (i = 0; i < A.length; i += 5) groups.push(A.slice(i, i + 5));
        rd.groups = groups.map(function (g) { return insertionSort(g, cn); });
        rd.medians = rd.groups.map(function (g) { return g[(g.length - 1) >> 1]; });
        rd.afterGroups = cn.c;
        var before = cn.c; p = selectRec(rd.medians, (rd.medians.length + 1) >> 1, "mom", cn, rnd); rd.recCmp = cn.c - before;
      } else p = choosePivot(A, strategy, cn, rnd);
      rd.pivot = p; rd.afterPivot = cn.c;
      var L = [], E = [], G = [];
      for (var q = 0; q < A.length; q++) { cn.c++; if (A[q] < p) L.push(A[q]); else { cn.c++; if (A[q] === p) E.push(A[q]); else G.push(A[q]); } }
      rd.less = L; rd.equal = E; rd.greater = G; rd.endCmp = cn.c;
      if (k <= L.length) { rd.side = "less"; A = L; }
      else if (k <= L.length + E.length) { rd.side = "found"; rd.answer = p; rounds.push(rd); break; }
      else { rd.side = "greater"; A = G; k = k - L.length - E.length; }
      rounds.push(rd);
    }
    return { rounds: rounds, answer: rounds[rounds.length - 1].answer, comparisons: cn.c };
  };

  /* ================================================================ CLOSEST PAIR */
  function dist2(p, q) { var dx = p.x - q.x, dy = p.y - q.y; return dx * dx + dy * dy; }
  DC.bruteClosest = function (pts) {
    var best = null, cnt = 0;
    for (var i = 0; i < pts.length; i++) for (var j = i + 1; j < pts.length; j++) { cnt++; var d = dist2(pts[i], pts[j]); if (!best || d < best.d2) best = { a: pts[i].id, b: pts[j].id, d2: d }; }
    return { best: best, count: cnt };
  };
  /* opts: {detail: "all"|"top", earlyStop: bool}. Points are {x, y, id}. */
  DC.closestPair = function (points, opts) {
    opts = opts || {};
    var P = points.map(function (p, i) { return { x: p.x, y: p.y, id: p.id === undefined ? i : p.id }; });
    var byX = P.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y || a.id - b.id; });
    var events = [], count = 0;
    function ev(type, o) { o.type = type; o.count = count; events.push(o); }
    function rec(lo, hi, depth) {
      /* returns {best, ys} where ys = points of byX[lo..hi) sorted by y */
      var show = opts.detail !== "top" || depth === 0, n = hi - lo;
      if (n <= 3) {
        var sub = byX.slice(lo, hi), best = null, i, j;
        for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { count++; var d = dist2(sub[i], sub[j]); if (!best || d < best.d2) best = { a: sub[i].id, b: sub[j].id, d2: d }; }
        ev("base", { lo: lo, hi: hi, depth: depth, best: best, show: show || opts.detail === "top" && depth <= 1 });
        return { best: best, ys: sub.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; }) };
      }
      var mid = (lo + hi) >> 1, lineX = (byX[mid - 1].x + byX[mid].x) / 2;
      ev("split", { lo: lo, hi: hi, mid: mid, depth: depth, lineX: lineX, show: opts.detail !== "top" || depth <= 1 });
      var L = rec(lo, mid, depth + 1), R = rec(mid, hi, depth + 1);
      var best = L.best, bestR = R.best;
      if (!best || (bestR && bestR.d2 < best.d2)) best = bestR;
      var delta = Math.sqrt(best.d2);
      /* merge y-sorted lists */
      var ys = [], a = L.ys, b = R.ys, x = 0, y = 0;
      while (x < a.length && y < b.length) { if (a[x].y < b[y].y || (a[x].y === b[y].y && a[x].x <= b[y].x)) ys.push(a[x++]); else ys.push(b[y++]); }
      while (x < a.length) ys.push(a[x++]); while (y < b.length) ys.push(b[y++]);
      var strip = ys.filter(function (p) { return Math.abs(p.x - lineX) < delta; });
      var showCombine = opts.detail !== "top" || depth <= 1, stripIds = strip.map(function (p) { return p.id; });
      ev("combine", { lo: lo, hi: hi, mid: mid, depth: depth, lineX: lineX, delta: delta, bestL: L.best, bestR: R.best, best: best, strip: stripIds, show: showCombine });
      for (var i = 0; i < strip.length; i++) {
        for (var j = i + 1; j < strip.length && j <= i + 7; j++) {
          if (opts.earlyStop && strip[j].y - strip[i].y >= Math.sqrt(best.d2)) break;
          count++;
          var d2 = dist2(strip[i], strip[j]), improved = d2 < best.d2;
          if (improved) best = { a: strip[i].id, b: strip[j].id, d2: d2 };
          ev("check", { lo: lo, hi: hi, depth: depth, p: strip[i].id, q: strip[j].id, d2: d2, improved: improved, best: best, delta: Math.sqrt(best.d2), lineX: lineX, rank: j - i, strip: stripIds, show: showCombine });
        }
      }
      ev("merged", { lo: lo, hi: hi, depth: depth, best: best, delta: Math.sqrt(best.d2), lineX: lineX, strip: stripIds, show: showCombine });
      return { best: best, ys: ys };
    }
    if (P.length < 2) return { best: null, count: 0, events: [], sortedX: byX };
    var r = rec(0, byX.length, 0);
    return { best: r.best, count: count, events: events, sortedX: byX };
  };

  /* ================================================================ INTEGER MULTIPLICATION */
  function digitsOf(x) { return x === 0n ? 1 : x.toString().length; }
  DC.digits = digitsOf;
  DC.pow10 = function (m) { return 10n ** BigInt(m); };
  /* Karatsuba as on slide 22 but in decimal: x = a*10^m + b, y = c*10^m + d, m = ceil(n/2),
     xy = 10^(2m) ac + 10^m (ac + bd - (a-b)(c-d)) + bd. Base case: one digit times one digit. */
  DC.karatsuba = function (x, y, maxShow) {
    var cost = { base: 0, calls: 0 }, nodeCount = 0;
    if (maxShow === undefined) maxShow = 99;
    function go(x, y, n, depth, label) {
      cost.calls++;
      var node = { x: x, y: y, n: n, depth: depth, label: label, id: nodeCount++, kids: [], base0: cost.base };
      if (n <= 1) { cost.base++; node.base = true; node.result = x * y; node.cost = 1; return node; }
      var m = Math.ceil(n / 2), P = 10n ** BigInt(m);
      var a = x / P, b = x % P, c = y / P, d = y % P;
      var da = a >= b ? a - b : b - a, dc = c >= d ? c - d : d - c, sign = ((a >= b) === (c >= d)) ? 1n : -1n;
      node.m = m; node.a = a; node.b = b; node.c = c; node.d = d; node.da = da; node.dc = dc; node.sign = sign;
      var nm = function (u, v) { return Math.max(digitsOf(u), digitsOf(v), 1); };
      var s0 = cost.base;
      var k1 = go(a, c, Math.min(m, nm(a, c)), depth + 1, "ac");
      var k2 = go(b, d, Math.min(m, nm(b, d)), depth + 1, "bd");
      var k3 = go(da, dc, Math.min(m, nm(da, dc)), depth + 1, "(a−b)(c−d)");
      node.kids = [k1, k2, k3];
      node.p1 = k1.result; node.p2 = k2.result; node.p3 = sign * k3.result;
      node.mid = node.p1 + node.p2 - node.p3;
      node.result = P * P * node.p1 + P * node.mid + node.p2;
      node.cost = cost.base - s0;
      return node;
    }
    var n = Math.max(digitsOf(x), digitsOf(y));
    var root = go(x, y, n, 0, "x·y");
    return { result: root.result, base: cost.base, calls: cost.calls, root: root };
  };
  /* ordinary divide and conquer with FOUR products (slide 18-19), same splitting */
  DC.dc4 = function (x, y) {
    var base = 0;
    function go(x, y, n) {
      if (n <= 1) { base++; return x * y; }
      var m = Math.ceil(n / 2), P = 10n ** BigInt(m);
      var a = x / P, b = x % P, c = y / P, d = y % P;
      var nm = function (u, v) { return Math.min(m, Math.max(digitsOf(u), digitsOf(v), 1)); };
      var ac = go(a, c, nm(a, c)), ad = go(a, d, nm(a, d)), bc = go(b, c, nm(b, c)), bd = go(b, d, nm(b, d));
      return P * P * ac + P * (ad + bc) + bd;
    }
    var r = go(x, y, Math.max(digitsOf(x), digitsOf(y)));
    return { result: r, base: base };
  };
  /* grade school: one digit-by-digit product for every pair of digits */
  DC.school = function (x, y) {
    var xs = x.toString().split("").reverse().map(Number), ys = y.toString().split("").reverse().map(Number), rows = [], total = 0n, cnt = 0;
    ys.forEach(function (dy, j) {
      var carry = 0, row = [];
      xs.forEach(function (dx) { cnt++; var v = dx * dy + carry; row.push(v % 10); carry = Math.floor(v / 10); });
      if (carry) row.push(carry);
      var rs = row.slice().reverse().join("");
      rows.push({ digit: dy, shift: j, text: rs, value: BigInt(rs) });
      total += BigInt(rs) * 10n ** BigInt(j);
    });
    return { result: total, base: cnt, rows: rows };
  };

  /* ================================================================ FFT */
  var C = {
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1]]; },
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1]]; },
    mul: function (a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; },
    root: function (k, n) { var t = 2 * Math.PI * k / n; return [Math.cos(t), Math.sin(t)]; }
  };
  DC.C = C;
  DC.isPow2 = function (n) { return n >= 1 && (n & (n - 1)) === 0; };
  /* evaluates polynomial with coefficients a (real or complex pairs) at the n-th roots of unity w^0..w^(n-1), w = e^(2 pi i / n) */
  DC.fftTrace = function (coefs, inverseSign) {
    var sgn = inverseSign ? -1 : 1, nodes = [], events = [], mults = 0;
    var a0 = coefs.map(function (c) { return typeof c === "number" ? [c, 0] : c; });
    function rec(a, depth, label) {
      var n = a.length, nd = { id: nodes.length, n: n, depth: depth, label: label, coefs: a, kids: [] };
      nodes.push(nd);
      if (n === 1) { nd.y = [a[0]]; nd.base = true; events.push({ type: "base", node: nd.id, mults: mults }); return nd; }
      var ev = [], od = [];
      for (var i = 0; i < n; i += 2) { ev.push(a[i]); od.push(a[i + 1]); }
      events.push({ type: "split", node: nd.id, mults: mults });
      var E = rec(ev, depth + 1, label + "e"), O = rec(od, depth + 1, label + "o");
      nd.kids = [E.id, O.id];
      var y = new Array(n), bf = [];
      for (var k = 0; k < n / 2; k++) {
        var w = C.root(sgn * k, n), t = C.mul(w, O.y[k]); mults++;
        y[k] = C.add(E.y[k], t); y[k + n / 2] = C.sub(E.y[k], t);
        bf.push({ k: k, w: w, t: t });
      }
      nd.y = y; nd.bf = bf;
      events.push({ type: "combine", node: nd.id, mults: mults });
      return nd;
    }
    var root = rec(a0, 0, "");
    return { nodes: nodes, events: events, y: root.y, mults: mults };
  };
  DC.fft = function (a) { return DC.fftTrace(a).y; };
  DC.dftNaive = function (a) {
    var n = a.length, out = [], mults = 0;
    for (var k = 0; k < n; k++) {
      var w = C.root(k, n), acc = [0, 0];
      for (var j = n - 1; j >= 0; j--) { acc = C.add(C.mul(acc, w), typeof a[j] === "number" ? [a[j], 0] : a[j]); mults++; }
      out.push(acc);
    }
    return { y: out, mults: mults };
  };
  DC.ifft = function (y) {
    var n = y.length, t = DC.fftTrace(y, true);
    return { a: t.y.map(function (c) { return [c[0] / n, c[1] / n]; }), mults: t.mults };
  };
  DC.nextPow2 = function (n) { var p = 1; while (p < n) p *= 2; return p; };
  DC.polyMulNaive = function (a, b) {
    var out = new Array(a.length + b.length - 1).fill(0), cnt = 0;
    for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) { out[i + j] += a[i] * b[j]; cnt++; }
    return { c: out, mults: cnt };
  };
  DC.polyMulFFT = function (a, b) {
    var len = a.length + b.length - 1, N = DC.nextPow2(len);
    var pa = a.concat(new Array(N - a.length).fill(0)), pb = b.concat(new Array(N - b.length).fill(0));
    var fa = DC.fftTrace(pa), fb = DC.fftTrace(pb);
    var prod = fa.y.map(function (v, i) { return C.mul(v, fb.y[i]); });
    var inv = DC.ifft(prod);
    return { N: N, fa: fa.y, fb: fb.y, prod: prod, c: inv.a.slice(0, len).map(function (z) { return Math.round(z[0]); }), raw: inv.a.slice(0, len), mults: fa.mults + fb.mults + N + inv.mults };
  };

  root.DC = DC;
  if (typeof module !== "undefined" && module.exports) module.exports = DC;
})(typeof window !== "undefined" ? window : globalThis);
