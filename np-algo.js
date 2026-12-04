/* Pure algorithm code for Chapters 8 and 9 (NP, PSPACE). No DOM access: the pages draw, this file computes.
   Used in the browser as window.NPAlgo and in Node (tests/np-tests.js) via require. */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------ random numbers */
  function rng(seed) { // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function popcount(x) { var c = 0; while (x) { x &= x - 1; c++; } return c; }

  /* ------------------------------------------------------------ graphs: IS / VC / SC
     A graph is {n, edges:[[u,v],...]} with vertices 0..n-1. Vertex sets are bit masks (n <= 30). */
  function adjMasks(n, edges) {
    var adj = [], i;
    for (i = 0; i < n; i++) adj.push(0);
    edges.forEach(function (e) { adj[e[0]] |= 1 << e[1]; adj[e[1]] |= 1 << e[0]; });
    return adj;
  }
  function fullMask(n) { return n >= 31 ? -1 : (1 << n) - 1; }
  function isIndependent(n, edges, mask) {
    for (var i = 0; i < edges.length; i++) if ((mask >> edges[i][0] & 1) && (mask >> edges[i][1] & 1)) return false;
    return true;
  }
  function isVertexCover(n, edges, mask) {
    for (var i = 0; i < edges.length; i++) if (!(mask >> edges[i][0] & 1) && !(mask >> edges[i][1] & 1)) return false;
    return true;
  }
  /* edges that have both ends in the mask (these are the violated edges of an independent-set attempt;
     they are also exactly the edges NOT covered by the complement) */
  function insideEdges(edges, mask) {
    var out = [];
    edges.forEach(function (e, i) { if ((mask >> e[0] & 1) && (mask >> e[1] & 1)) out.push(i); });
    return out;
  }
  /* certificate checks, with an operation counter (one operation = look at one edge) */
  function verifyIS(n, edges, mask, k) {
    var ops = 0, bad = -1;
    var size = popcount(mask);
    for (var i = 0; i < edges.length; i++) { ops++; if ((mask >> edges[i][0] & 1) && (mask >> edges[i][1] & 1)) { bad = i; break; } }
    return { ok: bad < 0 && size >= k, independent: bad < 0, size: size, badEdge: bad, ops: ops + n };
  }
  /* Brute force: look at all 2^n subsets. Returns the first maximum independent set found
     and the first minimum vertex cover (its complement). */
  function bruteIS(n, edges) {
    var adj = adjMasks(n, edges), best = 0, bestSize = 0, total = Math.pow(2, n), checked = 0, m, v, ok, size;
    for (m = 0; m < total; m++) {
      checked++;
      ok = true;
      for (v = 0; v < n; v++) if ((m >> v & 1) && (adj[v] & m)) { ok = false; break; }
      if (ok) { size = popcount(m); if (size > bestSize) { bestSize = size; best = m; } }
    }
    var all = fullMask(n);
    return { mask: best, size: bestSize, checked: checked, vcMask: all & ~best, vcSize: n - bestSize };
  }
  /* steps for the "watch it enumerate" player (small n): every subset, in order */
  function bruteSteps(n, edges) {
    var steps = [], best = 0, bestSize = 0, total = 1 << n, m, size, viol;
    for (m = 0; m < total; m++) {
      viol = insideEdges(edges, m); size = popcount(m);
      if (!viol.length && size > bestSize) { best = m; bestSize = size; }
      steps.push({ mask: m, ok: !viol.length, viol: viol, size: size, best: best, bestSize: bestSize });
    }
    return steps;
  }
  /* Vertex Cover -> Set Cover (slides 21-23): the universe is the edge set, S_v = edges touching v. */
  function vcToSetCover(n, edges) {
    var sets = [], v;
    for (v = 0; v < n; v++) sets.push([]);
    edges.forEach(function (e, i) { sets[e[0]].push(i); sets[e[1]].push(i); });
    return { m: edges.length, sets: sets };
  }
  function isSetCover(sc, mask) {
    var seen = {}, cnt = 0;
    sc.sets.forEach(function (s, v) { if (mask >> v & 1) s.forEach(function (x) { if (!seen[x]) { seen[x] = 1; cnt++; } }); });
    return cnt === sc.m;
  }
  function bruteSetCover(sc) {
    var n = sc.sets.length, best = -1, bestSize = n + 1, total = Math.pow(2, n), m, size;
    for (m = 0; m < total; m++) { size = popcount(m); if (size < bestSize && isSetCover(sc, m)) { bestSize = size; best = m; } }
    return { mask: best, size: bestSize, checked: total };
  }
  function randomGraph(n, p, rand) {
    var edges = [], i, j;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) if (rand() < p) edges.push([i, j]);
    return { n: n, edges: edges };
  }

  /* ------------------------------------------------------------ CNF formulas
     A clause is an array of non-zero integers: +i means x_i, -i means NOT x_i (variables 1..nv).
     An assignment is an array a with a[i] in {true,false}, index 0 unused. */
  var NEG = /^[~!¬\-]+/;
  function parseCNF(text, seedNames, closed) {
    var names = (seedNames || []).slice(), idx = {}, clauses = [];
    names.forEach(function (nm, i) { idx[nm] = i + 1; });
    var s = String(text).replace(/∧/g, "&").replace(/∨/g, "|").replace(/¬/g, "~").replace(/\)\s*\(/g, ")&(");
    var parts = s.split(/[&;\n]/), p, k, lits, lit, neg, name, cl, m;
    for (p = 0; p < parts.length; p++) {
      var part = parts[p].replace(/[()]/g, " ").trim();
      if (!part) continue;
      lits = part.split(/[|+,]/); cl = [];
      for (k = 0; k < lits.length; k++) {
        lit = lits[k].trim();
        if (!lit) return { ok: false, error: "Empty literal in clause " + (clauses.length + 1) + "." };
        m = NEG.exec(lit); neg = m ? m[0].length % 2 === 1 : false;
        name = m ? lit.slice(m[0].length).trim() : lit;
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return { ok: false, error: "I cannot read the literal “" + lit + "”. Use names like x1, ~x2." };
        if (!idx[name]) {
          if (closed) return { ok: false, error: "Variable " + name + " is not quantified in the prefix." };
          names.push(name); idx[name] = names.length;
        }
        cl.push(neg ? -idx[name] : idx[name]);
      }
      clauses.push(cl);
    }
    if (!clauses.length) return { ok: false, error: "Type at least one clause, for example (x1 | ~x2 | x3) & (~x1 | x2)." };
    return { ok: true, clauses: clauses, names: names, nv: names.length };
  }
  function litName(l, names) { return (l < 0 ? "¬" : "") + (names && names[Math.abs(l) - 1] ? names[Math.abs(l) - 1] : "x" + Math.abs(l)); }
  function clauseText(c, names) { return "(" + c.map(function (l) { return litName(l, names); }).join(" ∨ ") + ")"; }
  function cnfText(cs, names) { return cs.map(function (c) { return clauseText(c, names); }).join(" ∧ "); }
  function litTrue(l, a) { return l > 0 ? !!a[l] : !a[-l]; }
  function evalClause(c, a) { for (var i = 0; i < c.length; i++) if (litTrue(c[i], a)) return true; return false; }
  function evalCNF(cs, a) { for (var i = 0; i < cs.length; i++) if (!evalClause(cs[i], a)) return false; return true; }
  function maskToAssign(mask, nv) { var a = [false], i; for (i = 1; i <= nv; i++) a.push(!!(mask >> (i - 1) & 1)); return a; }

  /* Polynomial-time certifier for SAT: look at every literal at most once. */
  function verifySAT(cs, a) {
    var ops = 0, per = [], ok = true;
    cs.forEach(function (c) {
      var first = -1, i;
      for (i = 0; i < c.length; i++) { ops++; if (litTrue(c[i], a)) { first = i; break; } }
      per.push(first); if (first < 0) ok = false;
    });
    return { ok: ok, ops: ops, per: per };
  }

  /* Solver 1: brute force. Try assignments 0,1,2,... until one works (or all 2^nv fail). */
  function toMasks(cs) {
    return cs.map(function (c) {
      var pos = 0, neg = 0;
      c.forEach(function (l) { if (l > 0) pos |= 1 << (l - 1); else neg |= 1 << (-l - 1); });
      return [pos, neg];
    });
  }
  function bruteSAT(cs, nv) {
    var ms = toMasks(cs), total = Math.pow(2, nv), a, j, ok, checked = 0, L = ms.length;
    for (a = 0; a < total; a++) {
      checked++; ok = true;
      for (j = 0; j < L; j++) if (!((ms[j][0] & a) | (ms[j][1] & ~a))) { ok = false; break; }
      if (ok) return { sat: true, assignment: maskToAssign(a, nv), checked: checked };
    }
    return { sat: false, assignment: null, checked: checked };
  }

  /* Solver 2 and 3: backtracking. opts.unit = false: assign variables in order, stop a branch as soon as
     some clause has all its literals false (plain backtracking). opts.unit = true adds unit propagation:
     a clause with one unassigned literal and the rest false forces that literal (DPLL, without pure literals).
     "nodes" counts the search-tree nodes that were visited (every call of rec). */
  function dpll(cs, nv, opts) {
    var unit = !(opts && opts.unit === false), val = [], i, nodes = 0, forced = 0;
    for (i = 0; i <= nv; i++) val.push(0); // 0 unassigned, 1 true, -1 false
    function lv(l) { var v = val[Math.abs(l)]; return v === 0 ? 0 : (l > 0 ? v : -v); } // 1 true, -1 false, 0 open
    function rec() {
      nodes++;
      var trail = [], changed, c, j, un, cnt, sat, undo, pick, best;
      function fail() { for (var t = 0; t < trail.length; t++) val[trail[t]] = 0; return false; }
      do {
        changed = false; pick = 0; best = 99;
        for (c = 0; c < cs.length; c++) {
          sat = false; cnt = 0; un = 0;
          for (j = 0; j < cs[c].length; j++) {
            var s = lv(cs[c][j]);
            if (s === 1) { sat = true; break; }
            if (s === 0) { cnt++; un = cs[c][j]; }
          }
          if (sat) continue;
          if (cnt === 0) return fail();
          if (unit && cnt === 1) { val[Math.abs(un)] = un > 0 ? 1 : -1; trail.push(Math.abs(un)); forced++; changed = true; break; }
          if (cnt < best) { best = cnt; pick = c; }
        }
      } while (changed);
      if (!unit) { // plain backtracking: variables are tried in index order
        pick = 0;
        for (i = 1; i <= nv; i++) if (val[i] === 0) { pick = i; break; }
        // is every clause already satisfied?
        var allSat = true;
        for (c = 0; c < cs.length && allSat; c++) { sat = false; for (j = 0; j < cs[c].length; j++) if (lv(cs[c][j]) === 1) { sat = true; break; } if (!sat) allSat = false; }
        if (allSat) return true;
        if (!pick) return fail();
      } else {
        if (best === 99) return true; // every clause satisfied
        // branch on the first unassigned variable of the shortest open clause
        var cl = cs[pick], v = 0;
        for (j = 0; j < cl.length; j++) if (lv(cl[j]) === 0) { v = Math.abs(cl[j]); break; }
        pick = v;
      }
      val[pick] = 1; if (rec()) return true;
      val[pick] = -1; if (rec()) return true;
      val[pick] = 0;
      return fail();
    }
    var sat = rec(), a = [false];
    for (i = 1; i <= nv; i++) a.push(val[i] === 1);
    return { sat: sat, assignment: sat ? a : null, nodes: nodes, forced: forced };
  }

  function random3SAT(nv, m, rand) {
    var cs = [], c, v, vs;
    while (cs.length < m) {
      vs = [];
      while (vs.length < 3) { v = 1 + Math.floor(rand() * nv); if (vs.indexOf(v) < 0) vs.push(v); }
      c = vs.map(function (x) { return rand() < 0.5 ? x : -x; });
      cs.push(c);
    }
    return cs;
  }

  /* ------------------------------------------------------------ SAT -> 3-SAT (clause splitting, book 8.2)
     length k > 3:  (l1 v l2 v z1)(~z1 v l3 v z2) ... (~z_{k-3} v l_{k-1} v l_k)
     length 3: unchanged.  length 2: (l1 v l2 v z)(l1 v l2 v ~z).
     length 1: (l v a v b)(l v ~a v b)(l v a v ~b)(l v ~a v ~b).  New variables are numbered after the old ones. */
  function splitTo3SAT(cs, nv) {
    var out = [], groups = [], next = nv + 1;
    cs.forEach(function (c, ci) {
      var k = c.length, g = { orig: ci, first: out.length, newVars: [], kind: "keep" }, z, a, b, j;
      if (k === 3) { out.push(c.slice()); }
      else if (k === 2) { z = next++; g.newVars = [z]; g.kind = "pad2"; out.push([c[0], c[1], z], [c[0], c[1], -z]); }
      else if (k === 1) { a = next++; b = next++; g.newVars = [a, b]; g.kind = "pad1"; out.push([c[0], a, b], [c[0], -a, b], [c[0], a, -b], [c[0], -a, -b]); }
      else {
        g.kind = "chain";
        for (j = 1; j <= k - 3; j++) g.newVars.push(next++);
        out.push([c[0], c[1], g.newVars[0]]);
        for (j = 2; j <= k - 3; j++) out.push([-g.newVars[j - 2], c[j], g.newVars[j - 1]]);
        out.push([-g.newVars[k - 4], c[k - 2], c[k - 1]]);
      }
      g.count = out.length - g.first;
      groups.push(g);
    });
    return { clauses: out, nv: next - 1, groups: groups };
  }
  /* Turn an assignment of the original variables into one for all variables of the 3-SAT instance.
     In a chain, let l_t be the first true literal; then z_j = true exactly for j <= t-2. */
  function extendAssignment(cs, split, a) {
    var b = a.slice(), nv0 = a.length - 1, v;
    for (v = nv0 + 1; v <= split.nv; v++) b[v] = false;
    split.groups.forEach(function (g) {
      if (g.kind !== "chain") return;
      var c = cs[g.orig], t = -1, j;
      for (j = 0; j < c.length; j++) if (litTrue(c[j], a)) { t = j + 1; break; }
      if (t < 0) return;
      for (j = 1; j <= g.newVars.length; j++) b[g.newVars[j - 1]] = j <= t - 2;
    });
    return b;
  }

  /* ------------------------------------------------------------ 3-SAT -> Independent Set (slides 27-29)
     One node per literal occurrence; clause nodes form a clique (a triangle for 3 literals);
     a node for x is joined to every node for NOT x.  k = number of clauses. */
  function satToIS(cs) {
    var nodes = [], edges = [], kinds = [], first = [], i, j, p, q;
    cs.forEach(function (c, ci) {
      first.push(nodes.length);
      c.forEach(function (l, pi) { nodes.push({ c: ci, p: pi, lit: l }); });
    });
    cs.forEach(function (c, ci) {
      for (p = 0; p < c.length; p++) for (q = p + 1; q < c.length; q++) { edges.push([first[ci] + p, first[ci] + q]); kinds.push("tri"); }
    });
    for (i = 0; i < nodes.length; i++) for (j = i + 1; j < nodes.length; j++)
      if (nodes[i].c !== nodes[j].c && nodes[i].lit === -nodes[j].lit) { edges.push([i, j]); kinds.push("conf"); }
    return { n: nodes.length, nodes: nodes, edges: edges, kinds: kinds, k: cs.length, first: first };
  }
  /* satisfying assignment -> independent set: pick one true literal in each clause (the first one) */
  function assignmentToIS(g, cs, a) {
    var mask = 0, missing = [];
    cs.forEach(function (c, ci) {
      var j, found = -1;
      for (j = 0; j < c.length; j++) if (litTrue(c[j], a)) { found = j; break; }
      if (found < 0) missing.push(ci); else mask |= 1 << (g.first[ci] + found);
    });
    return { mask: mask, missing: missing };
  }
  /* independent set -> assignment: make the chosen literals true; the other variables get false */
  function isToAssignment(g, mask, nv) {
    var a = [false], i, set = [];
    for (i = 1; i <= nv; i++) { a.push(false); set.push(false); }
    g.nodes.forEach(function (nd, v) { if (mask >> v & 1) { a[Math.abs(nd.lit)] = nd.lit > 0; set[Math.abs(nd.lit) - 1] = true; } });
    return { assignment: a, forced: set };
  }

  /* ------------------------------------------------------------ Subset Sum -> Partition (standard, Karp 1972)
     numbers a_1..a_n, target W, T = sum.  Add b1 = T + W and b2 = 2T - W (needs W <= T).  The new total is 4T,
     b1 and b2 must be on different sides, and the side of b2 needs exactly W more from the a_i. */
  function subsetSumToPartition(a, W) {
    var T = a.reduce(function (s, x) { return s + x; }, 0);
    if (W > T) return { numbers: [1, 2], trivialNo: true };
    return { numbers: a.concat([T + W, 2 * T - W]), trivialNo: false };
  }
  function subsetSumExists(a, W) { var r = { 0: true }, s; a.forEach(function (x) { Object.keys(r).forEach(function (k) { r[+k + x] = true; }); }); return !!r[W]; }
  function partitionExists(a) {
    var T = a.reduce(function (s, x) { return s + x; }, 0);
    return T % 2 === 0 && subsetSumExists(a, T / 2);
  }

  /* ------------------------------------------------------------ QBF / QSAT (chapter 9, slides 7-8)
     prefix: [{q:"E"|"A", v:varIndex}, ...] in order; the matrix is a CNF. */
  function parsePrefix(text) {
    var re = /([EA∃∀])\s*([A-Za-z_][A-Za-z0-9_]*)/g, out = [], m, used = {}, last = 0, rest;
    while ((m = re.exec(text))) {
      if (used[m[2]]) return { ok: false, error: "Variable " + m[2] + " is quantified twice." };
      used[m[2]] = 1; out.push({ q: (m[1] === "E" || m[1] === "∃") ? "E" : "A", name: m[2] });
      last = re.lastIndex;
    }
    rest = text.slice(last).replace(/[\s.,:]/g, "");
    if (!out.length) return { ok: false, error: "Write the quantifier prefix, for example E x1 A x2 E x3 (E = there exists, A = for all)." };
    if (rest) return { ok: false, error: "I could not read the prefix near “" + rest.slice(0, 8) + "”." };
    return { ok: true, prefix: out };
  }
  function parseQBF(prefixText, matrixText) {
    var p = parsePrefix(prefixText);
    if (!p.ok) return p;
    var names = p.prefix.map(function (x) { return x.name; });
    var f = parseCNF(matrixText, names, true);
    if (!f.ok) return f;
    return { ok: true, prefix: p.prefix.map(function (x, i) { return { q: x.q, v: i + 1 }; }), names: names, clauses: f.clauses, nv: names.length };
  }
  /* The recursion of slide 8. opts.lazy = stop as soon as the answer of a node is known.
     Returns the truth value, the number of calls (tree nodes) and the deepest call stack (the space needed). */
  function qbfEval(prefix, cs, opts) {
    var lazy = opts && opts.lazy, n = prefix.length, a = [false], i, calls = 0, maxDepth = 0;
    for (i = 1; i <= n; i++) a.push(false);
    function rec(d) {
      calls++; if (d > maxDepth) maxDepth = d;
      if (d === n) return evalCNF(cs, a);
      var pv = prefix[d].v, r0, r1;
      a[pv] = false; r0 = rec(d + 1);
      if (lazy && ((prefix[d].q === "E" && r0) || (prefix[d].q === "A" && !r0))) return r0;
      a[pv] = true; r1 = rec(d + 1);
      return prefix[d].q === "E" ? (r0 || r1) : (r0 && r1);
    }
    var value = rec(0);
    return { value: value, calls: calls, maxDepth: maxDepth };
  }
  /* The whole game tree as a heap: node i has children 2i (variable = false) and 2i+1 (= true); depth = floor(log2 i);
     leaves are at depth n. vals[i] = value of the sub-formula at that node. */
  function qbfTree(prefix, cs) {
    var n = prefix.length, size = Math.pow(2, n + 1), vals = new Array(size), i, d, a, v;
    for (i = size - 1; i >= 1; i--) {
      d = Math.floor(Math.log2(i));
      if (d === n) {
        a = [false]; for (v = 1; v <= n; v++) a.push(false);
        var j = i - Math.pow(2, n); // path bits, most significant bit = first variable
        for (v = 0; v < n; v++) a[prefix[v].v] = !!((j >> (n - 1 - v)) & 1);
        vals[i] = evalCNF(cs, a);
      } else vals[i] = prefix[d].q === "E" ? (vals[2 * i] || vals[2 * i + 1]) : (vals[2 * i] && vals[2 * i + 1]);
    }
    return vals;
  }

  /* The evaluator of slide 8 as a list of events (enter / exit of each call), for the step player. Values are computed
     from the children's results, exactly as the recursion does. */
  function qbfTrace(prefix, cs) {
    var n = prefix.length, ev = [], a = [false], i;
    for (i = 1; i <= n; i++) a.push(false);
    function rec(node, d) {
      ev.push({ i: node, d: d, k: "enter" });
      var val;
      if (d === n) val = evalCNF(cs, a);
      else {
        var pv = prefix[d].v, r0, r1;
        a[pv] = false; r0 = rec(2 * node, d + 1);
        a[pv] = true; r1 = rec(2 * node + 1, d + 1);
        val = prefix[d].q === "E" ? (r0 || r1) : (r0 && r1);
      }
      ev.push({ i: node, d: d, k: "exit", val: val });
      return val;
    }
    var v = rec(1, 0);
    return { events: ev, value: v };
  }

  var API = {
    rng: rng, popcount: popcount,
    adjMasks: adjMasks, fullMask: fullMask, isIndependent: isIndependent, isVertexCover: isVertexCover, insideEdges: insideEdges,
    verifyIS: verifyIS, bruteIS: bruteIS, bruteSteps: bruteSteps, vcToSetCover: vcToSetCover, isSetCover: isSetCover, bruteSetCover: bruteSetCover,
    randomGraph: randomGraph,
    parseCNF: parseCNF, litName: litName, clauseText: clauseText, cnfText: cnfText, litTrue: litTrue, evalClause: evalClause, evalCNF: evalCNF,
    maskToAssign: maskToAssign, verifySAT: verifySAT, bruteSAT: bruteSAT, dpll: dpll, random3SAT: random3SAT,
    splitTo3SAT: splitTo3SAT, extendAssignment: extendAssignment, satToIS: satToIS, assignmentToIS: assignmentToIS, isToAssignment: isToAssignment,
    subsetSumToPartition: subsetSumToPartition, subsetSumExists: subsetSumExists, partitionExists: partitionExists,
    parsePrefix: parsePrefix, parseQBF: parseQBF, qbfEval: qbfEval, qbfTree: qbfTree, qbfTrace: qbfTrace
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.NPAlgo = API;
})(typeof window !== "undefined" ? window : globalThis);
