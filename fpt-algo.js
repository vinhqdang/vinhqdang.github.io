/* Chapter 10 algorithms as pure functions: vertex cover by a bounded search tree (time 2^k * poly),
   and weighted independent set on a tree by dynamic programming. */
(function (root) {
  "use strict";

  /* ------------------------------------------------ vertex cover with parameter k (slides 4-8) */
  /* VC(G, k): if G has no edges -> yes; if k = 0 -> no; otherwise take an edge (u, v) and try
     G - u with k - 1, then G - v with k - 1. The recursion tree has depth <= k, so at most 2^k leaves.
     Returns every call as a node (in visiting order). stopAtYes: stop as soon as one branch says yes. */
  function vcTree(n, edges, k, stopAtYes) {
    var nodes = [];
    function rec(removed, left, parent, via) {
      var rem = [], i;
      for (i = 0; i < edges.length; i++) if (!removed[edges[i][0]] && !removed[edges[i][1]]) rem.push(i);
      var node = { id: nodes.length, parent: parent, via: via, k: left, depth: parent < 0 ? 0 : nodes[parent].depth + 1, remaining: rem.length, removed: removed.slice(), edge: -1, children: [], result: null };
      nodes.push(node);
      if (!rem.length) { node.kind = "yes"; node.result = true; return true; }
      if (left === 0) { node.kind = "no"; node.result = false; return false; }
      node.kind = "branch"; node.edge = rem[0];
      var e = edges[rem[0]], ans = false, side;
      for (side = 0; side < 2 && !(ans && stopAtYes); side++) {
        var v = e[side], r2 = removed.slice(); r2[v] = true;
        var child = nodes.length; node.children.push(child);
        if (rec(r2, left - 1, node.id, v)) ans = true;
      }
      node.result = ans; return ans;
    }
    var none = []; for (var i = 0; i < n; i++) none.push(false);
    var answer = rec(none, k, -1, -1);
    var cover = null;
    nodes.forEach(function (nd) { if (nd.kind === "yes" && !cover) { cover = []; nd.removed.forEach(function (r, v) { if (r) cover.push(v); }); } });
    var leaves = nodes.filter(function (nd) { return !nd.children.length; }).length;
    return { nodes: nodes, answer: answer, cover: cover, leaves: leaves };
  }

  /* ------------------------------------------------ independent set on a tree (slides 10-14) */
  function adjacency(n, edges) { var a = [], i; for (i = 0; i < n; i++) a.push([]); edges.forEach(function (e) { a[e[0]].push(e[1]); a[e[1]].push(e[0]); }); return a; }
  /* BFS spanning tree from root: returns parent array (-1 for the root) and the BFS order. */
  function spanningTree(n, edges, rootNode) {
    var adj = adjacency(n, edges), par = new Array(n).fill(-2), order = [rootNode], q = 0;
    par[rootNode] = -1;
    while (q < order.length) { var v = order[q++]; adj[v].forEach(function (u) { if (par[u] === -2) { par[u] = v; order.push(u); } }); }
    return { parent: par, order: order };
  }
  /* DP: with[v] = w[v] + sum over children of without[c];  without[v] = sum over children of max(with[c], without[c]). */
  function treeIS(n, parent, w, rootNode) {
    var kids = []; for (var i = 0; i < n; i++) kids.push([]);
    for (i = 0; i < n; i++) if (parent[i] >= 0) kids[parent[i]].push(i);
    var order = [], withV = new Array(n).fill(0), without = new Array(n).fill(0), steps = [];
    (function post(v) { kids[v].forEach(post); order.push(v); })(rootNode);
    order.forEach(function (v) {
      var a = w[v], b = 0;
      kids[v].forEach(function (c) { a += without[c]; b += Math.max(withV[c], without[c]); });
      withV[v] = a; without[v] = b;
      steps.push({ v: v, withV: a, without: b });
    });
    var best = Math.max(withV[rootNode], without[rootNode]), set = [];
    (function pick(v, allowed) {
      var take = allowed && withV[v] >= without[v];
      if (take) set.push(v);
      kids[v].forEach(function (c) { pick(c, !take); });
    })(rootNode, true);
    return { best: best, set: set.sort(function (a, b) { return a - b; }), withV: withV, without: without, order: order, kids: kids, steps: steps };
  }
  function isIndependent(edges, set) {
    var s = {}; set.forEach(function (v) { s[v] = true; });
    return edges.every(function (e) { return !(s[e[0]] && s[e[1]]); });
  }
  /* Exact maximum weight independent set in any graph by trying all subsets (n <= 20). */
  function bruteIS(n, edges, w) {
    var em = edges.map(function (e) { return (1 << e[0]) | (1 << e[1]); }), best = -1, bm = 0;
    for (var m = 0; m < (1 << n); m++) {
      var ok = true;
      for (var k = 0; k < em.length; k++) if ((m & em[k]) === em[k]) { ok = false; break; }
      if (!ok) continue;
      var s = 0; for (var i = 0; i < n; i++) if (m & (1 << i)) s += w[i];
      if (s > best) { best = s; bm = m; }
    }
    var set = []; for (var j = 0; j < n; j++) if (bm & (1 << j)) set.push(j);
    return { best: best, set: set };
  }

  var API = { vcTree: vcTree, adjacency: adjacency, spanningTree: spanningTree, treeIS: treeIS, isIndependent: isIndependent, bruteIS: bruteIS };
  root.FptAlgo = API;
  if (typeof module !== "undefined") module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
