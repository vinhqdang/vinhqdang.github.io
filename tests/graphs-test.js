/* Node tests for graphs-algo.js: node tests/graphs-test.js */
"use strict";
var A = require("../graphs-algo.js"), assert = require("assert");
var rand = A.rng(12345), checks = 0;
function ok(c, m) { checks++; if (!c) { throw new Error("FAIL: " + m); } }
function fw(g) { // all-pairs hop distance, Infinity if none
  var n = g.n, D = [], i, j, k;
  for (i = 0; i < n; i++) { D.push([]); for (j = 0; j < n; j++) D[i].push(i === j ? 0 : Infinity); }
  g.edges.forEach(function (e) { D[e[0]][e[1]] = Math.min(D[e[0]][e[1]], 1); if (!g.directed) D[e[1]][e[0]] = Math.min(D[e[1]][e[0]], 1); });
  for (k = 0; k < n; k++) for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (D[i][k] + D[k][j] < D[i][j]) D[i][j] = D[i][k] + D[k][j];
  return D;
}
function bruteBip(g) {
  for (var m = 0; m < (1 << g.n); m++) if (g.edges.every(function (e) { return ((m >> e[0]) & 1) !== ((m >> e[1]) & 1); })) return true;
  return false;
}
function hasDirCycle(g) { var D = fw(g), r = false; for (var i = 0; i < g.n; i++) g.edges.forEach(function (e) { if (D[e[1]][e[0]] < Infinity) r = true; }); return r; }
function uf(g) { var p = []; for (var i = 0; i < g.n; i++) p.push(i); function f(x) { return p[x] === x ? x : (p[x] = f(p[x])); } g.edges.forEach(function (e) { p[f(e[0])] = f(e[1]); }); return f; }

for (var t = 0; t < 400; t++) {
  var n = 1 + Math.floor(rand() * 10), p = rand() * 0.5;
  var g = A.randomGraph(n, p, false, rand), D = fw(g), s = Math.floor(rand() * n);
  // BFS distances, tree and layer property
  var b = A.bfs(g, s);
  for (var v = 0; v < n; v++) ok((b.level[v] < 0 ? Infinity : b.level[v]) === D[s][v], "bfs dist");
  g.edges.forEach(function (e) { if (b.level[e[0]] >= 0) ok(Math.abs(b.level[e[0]] - b.level[e[1]]) <= 1, "layers differ by <= 1"); });
  var st = A.bfsSteps(g, s), last = st[st.length - 1];
  ok(JSON.stringify(last.level) === JSON.stringify(b.level), "steps level == bfs level");
  ok(last.cnt.scanned === A.costTraversal({ n: n, directed: false, edges: g.edges.filter(function (e) { return b.level[e[0]] >= 0; }) }).entries, "scan count");
  // components vs union-find
  var c = A.components(g), f = uf(g), roots = {};
  for (var i = 0; i < n; i++) { roots[f(i)] = 1; for (var j = 0; j < n; j++) ok((c.comp[i] === c.comp[j]) === (f(i) === f(j)), "components"); }
  ok(c.count === Object.keys(roots).length, "component count");
  var cs = A.componentSteps(g); ok(JSON.stringify(cs[cs.length - 1].comp) === JSON.stringify(c.comp), "component steps");
  // shortest path
  var tt = Math.floor(rand() * n), sp = A.shortestPath(g, s, tt);
  if (D[s][tt] === Infinity) ok(sp.path === null, "no path"); else {
    ok(sp.dist === D[s][tt] && sp.path.length === sp.dist + 1 && sp.path[0] === s && sp.path[sp.dist] === tt, "path length");
    for (var q = 0; q + 1 < sp.path.length; q++) ok(A.edgeId(g, sp.path[q], sp.path[q + 1]) >= 0, "path edges exist");
  }
  var ps = A.pathSteps(g, s, tt); ok(ps.length > 0, "pathSteps");
  // DFS (undirected): parenthesis, tree/back only, back edges join ancestor-descendant
  var ds = A.dfsSteps(g, s, { all: true }), dl = ds[ds.length - 1];
  for (i = 0; i < n; i++) { ok(dl.d[i] > 0 && dl.f[i] > dl.d[i], "dfs times"); }
  for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (i !== j) { var nest = dl.d[i] < dl.d[j] && dl.f[j] < dl.f[i], dis = dl.f[i] < dl.d[j] || dl.f[j] < dl.d[i]; ok(nest || dis || (dl.d[j] < dl.d[i] && dl.f[i] < dl.f[j]), "parenthesis"); }
  g.edges.forEach(function (e, k) {
    ok(dl.cls[k] === "tree" || dl.cls[k] === "back", "undirected classes");
    var a = e[0], bb = e[1];
    if (dl.cls[k] === "back") { var anc = (dl.d[a] < dl.d[bb] && dl.f[bb] < dl.f[a]) || (dl.d[bb] < dl.d[a] && dl.f[a] < dl.f[bb]); ok(anc, "back edge is ancestor-descendant"); }
  });
  var treeCount = dl.cls.filter(function (x) { return x === "tree"; }).length; ok(treeCount === n - c.count, "forest has n - components tree edges");
  // bipartite
  if (n <= 10) {
    var bp = A.bipartite(g); ok(bp.ok === bruteBip(g), "bipartite brute force");
    if (bp.ok) g.edges.forEach(function (e) { ok(bp.color[e[0]] !== bp.color[e[1]], "valid colouring"); });
    else { ok(bp.cycle.length % 2 === 1, "odd cycle length"); ok(new Set(bp.cycle).size === bp.cycle.length, "simple cycle"); for (q = 0; q < bp.cycle.length; q++) ok(A.edgeId(g, bp.cycle[q], bp.cycle[(q + 1) % bp.cycle.length]) >= 0, "cycle edges exist"); }
  }
  // costs
  var u = Math.floor(rand() * n), w = Math.floor(rand() * n), cq = A.costEdgeQuery(g, u, w);
  ok(cq.found === (A.adjMatrix(g)[u][w] === 1), "edge query agrees with matrix"); ok(cq.matrix === 1, "matrix O(1)");
}

for (t = 0; t < 400; t++) {
  n = 1 + Math.floor(rand() * 9);
  var dg = t % 2 ? A.randomDAG(n, rand() * 0.6, rand) : A.randomGraph(n, rand() * 0.3, true, rand);
  dg.edges = dg.edges.filter(function (e) { return e[0] !== e[1]; });
  D = fw(dg); var isDag = !hasDirCycle(dg);
  // reachability and strong connectivity
  var sc = true; for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (D[i][j] === Infinity) sc = false;
  ok(A.stronglyConnected(dg) === sc, "strong connectivity");
  s = Math.floor(rand() * n);
  var ss = A.strongSteps(dg, s), sl = ss[ss.length - 1]; ok(sl.strong === sc, "strong steps verdict");
  ok(A.reach(dg, s, false).every(function (x, k) { return x === (D[s][k] < Infinity); }), "reach"); ok(A.reach(dg, s, true).every(function (x, k) { return x === (D[k][s] < Infinity); }), "reverse reach");
  var sg = A.strongComponents(dg); for (i = 0; i < n; i++) for (j = 0; j < n; j++) ok((sg.comp[i] === sg.comp[j]) === (D[i][j] < Infinity && D[j][i] < Infinity), "strong components");
  // topological orders
  var k1 = A.topoByKahn(dg), k2 = A.topoByDfs(dg);
  if (isDag) { ok(A.isTopoOrder(dg, k1.order), "kahn order valid"); ok(A.isTopoOrder(dg, k2.order), "dfs order valid"); }
  else { ok(k1.order === null && k2.order === null, "no order for cyclic"); ok(A.isDirectedCycle(dg, k1.cycle), "kahn cycle valid"); ok(A.isDirectedCycle(dg, k2.cycle), "dfs cycle valid"); }
  // directed DFS classification via definition
  var dd = A.dfsSteps(dg, 0, { all: true }), dz = dd[dd.length - 1];
  dg.edges.forEach(function (e, k) {
    var a = e[0], bb = e[1], cl = dz.cls[k];
    var anc = dz.d[bb] < dz.d[a] && dz.f[a] < dz.f[bb], desc = dz.d[a] < dz.d[bb] && dz.f[bb] < dz.f[a];
    if (cl === "back") ok(anc || a === bb, "directed back"); if (cl === "forward") ok(desc, "directed forward");
    if (cl === "cross") ok(dz.f[bb] < dz.d[a], "directed cross"); if (cl === "tree") ok(desc, "directed tree");
  });
  ok(isDag === (dz.cls.indexOf("back") < 0), "DAG iff no back edge");
}
// presets sanity
["PRESETS_UNDIR", "PRESETS_BIP", "PRESETS_STRONG", "PRESETS_DAG"].forEach(function (k) {
  A[k].forEach(function (p) { ok(p.pos.length === p.n, p.id + " pos"); p.edges.forEach(function (e) { ok(e[0] < p.n && e[1] < p.n && e[0] !== e[1], p.id + " edge range"); }); });
});
var dagP = { n: 7, directed: true, edges: A.PRESETS_DAG[0].edges }, cycP = { n: 7, directed: true, edges: A.PRESETS_DAG[1].edges };
ok(A.topoByKahn(dagP).order && !A.topoByKahn(cycP).order, "slide 45 presets");
ok(A.bipartite({ n: 7, edges: A.PRESETS_BIP[0].edges }).ok, "slide 27 bipartite");
ok(!A.bipartite({ n: 5, edges: A.PRESETS_BIP[2].edges }).ok, "C5");
ok(!A.bipartite({ n: 8, edges: A.PRESETS_BIP[3].edges }).ok, "almost");
ok(A.stronglyConnected({ n: 4, directed: true, edges: A.PRESETS_STRONG[0].edges }) && !A.stronglyConnected({ n: 6, directed: true, edges: A.PRESETS_STRONG[1].edges }), "strong presets");
console.log("All graph tests passed (" + checks + " checks).");
