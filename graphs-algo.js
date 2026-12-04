/* Chapter 3 Graphs: pure algorithm code (no DOM). Used by graphs-1.js, graphs-2.js and tests/graphs-test.js.
   A graph is { n, directed, edges: [[u, v], ...] } with nodes 0..n-1 (shown to the learner as 1..n). */
(function (root) {
  "use strict";

  var W = 640, H = 420;

  /* ------------------------------------------------------------ basics */
  function nm(u) { return String(u + 1); }
  function make(n, edges, directed, pos) {
    return { n: n, directed: !!directed, edges: edges.map(function (e) { return [e[0], e[1]]; }), pos: pos ? pos.map(function (p) { return { x: p[0], y: p[1] }; }) : null };
  }
  function fill(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(v); return a; }
  /* adj[u] = [{v, e}] sorted by v. Undirected edges appear at both ends; `reverse` flips directed edges. */
  function adjOf(g, reverse) {
    var adj = [], i;
    for (i = 0; i < g.n; i++) adj.push([]);
    g.edges.forEach(function (ed, e) {
      var u = ed[0], v = ed[1];
      if (g.directed) { if (reverse) adj[v].push({ v: u, e: e }); else adj[u].push({ v: v, e: e }); }
      else { adj[u].push({ v: v, e: e }); if (u !== v) adj[v].push({ v: u, e: e }); }
    });
    adj.forEach(function (l) { l.sort(function (a, b) { return a.v - b.v || a.e - b.e; }); });
    return adj;
  }
  function adjMatrix(g) {
    var M = [], i, j;
    for (i = 0; i < g.n; i++) M.push(fill(g.n, 0));
    g.edges.forEach(function (ed) { M[ed[0]][ed[1]] = 1; if (!g.directed) M[ed[1]][ed[0]] = 1; });
    return M;
  }
  function edgeId(g, u, v) {
    for (var e = 0; e < g.edges.length; e++) {
      var a = g.edges[e];
      if ((a[0] === u && a[1] === v) || (!g.directed && a[0] === v && a[1] === u)) return e;
    }
    return -1;
  }
  function reversed(g) { return { n: g.n, directed: g.directed, edges: g.edges.map(function (e) { return [e[1], e[0]]; }) }; }
  function edgesOfWalk(g, nodes, closed) {
    var out = [], i;
    for (i = 0; i + 1 < nodes.length; i++) out.push(edgeId(g, nodes[i], nodes[i + 1]));
    if (closed && nodes.length > 1) out.push(edgeId(g, nodes[nodes.length - 1], nodes[0]));
    return out;
  }

  /* representation costs (counted exactly the way the slides count them) */
  function costEdgeQuery(g, u, v) {
    var adj = adjOf(g), scanned = 0, found = false, l = adj[u], i;
    for (i = 0; i < l.length; i++) { scanned++; if (l[i].v === v) { found = true; break; } }
    return { list: Math.max(1, scanned), matrix: 1, found: found, listCells: scanned };
  }
  function costNeighbors(g, u) { var d = adjOf(g)[u].length; return { list: Math.max(1, d), matrix: g.n, deg: d }; }
  function costTraversal(g) {
    var entries = 0; adjOf(g).forEach(function (l) { entries += l.length; });
    return { list: g.n + entries, matrix: g.n * g.n, entries: entries };
  }
  function costSpace(g) { var entries = 0; adjOf(g).forEach(function (l) { entries += l.length; }); return { list: g.n + entries, matrix: g.n * g.n }; }

  /* ------------------------------------------------------------ BFS */
  function bfs(g, s) {
    var adj = adjOf(g), level = fill(g.n, -1), parent = fill(g.n, -1), order = [], treeE = [], q = [s];
    level[s] = 0;
    while (q.length) {
      var u = q.shift(); order.push(u);
      adj[u].forEach(function (a) { if (level[a.v] < 0) { level[a.v] = level[u] + 1; parent[a.v] = u; treeE.push(a.e); q.push(a.v); } });
    }
    return { level: level, parent: parent, order: order, treeE: treeE };
  }

  /* BFS as a list of snapshots. opts.stopAt stops as soon as that node is discovered. */
  function bfsSteps(g, s, opts) {
    opts = opts || {};
    var adj = adjOf(g, opts.reverse), n = g.n, steps = [];
    var state = fill(n, 0), level = fill(n, -1), parent = fill(n, -1), parentE = fill(n, -1), treeE = [], nonTree = [], queue = [s];
    var cnt = { scanned: 0, enq: 1, deq: 0 };
    function push(kind, msg, cur, edge, extra) {
      var st = { kind: kind, msg: msg, cur: cur === undefined ? -1 : cur, edge: edge === undefined ? -1 : edge, queue: queue.slice(),
        state: state.slice(), level: level.slice(), parent: parent.slice(), treeE: treeE.slice(), nonTree: nonTree.slice(),
        cnt: { scanned: cnt.scanned, enq: cnt.enq, deq: cnt.deq } };
      if (extra) for (var k in extra) st[k] = extra[k];
      steps.push(st);
    }
    state[s] = 1; level[s] = 0;
    push("start", "Start at <b>" + nm(s) + "</b>. It is layer L<sub>0</sub>. Mark it discovered and put it in the queue.", s);
    while (queue.length) {
      var u = queue.shift(); cnt.deq++;
      push("dequeue", "Take <b>" + nm(u) + "</b> from the front of the queue (it is in layer L<sub>" + level[u] + "</sub>) and look at each of its neighbours.", u);
      for (var i = 0; i < adj[u].length; i++) {
        var a = adj[u][i], v = a.v; cnt.scanned++;
        if (level[v] < 0) {
          level[v] = level[u] + 1; parent[v] = u; parentE[v] = a.e; state[v] = 1; queue.push(v); cnt.enq++; treeE.push(a.e);
          push("discover", "Edge " + nm(u) + (g.directed ? "→" : "–") + nm(v) + ": <b>" + nm(v) + "</b> is new. Discover it in layer L<sub>" + level[v] + "</sub>, make " + nm(u) + " its parent (a <b>tree edge</b>) and put it at the back of the queue.", u, a.e);
          if (opts.stopAt === v) {
            push("found", "<b>" + nm(v) + "</b> has been discovered, so there is a path from " + nm(s) + " to " + nm(v) + ", and its layer number " + level[v] + " is the shortest distance.", u, a.e);
            return steps;
          }
        } else {
          if (treeE.indexOf(a.e) < 0 && nonTree.indexOf(a.e) < 0) nonTree.push(a.e);
          var why = a.e === parentE[u] ? "This is the edge we arrived by." : "<b>" + nm(v) + "</b> is already discovered (layer L<sub>" + level[v] + "</sub>), so this is a non-tree edge" + (!g.directed ? "; note the layers differ by at most 1." : ".");
          push("seen", "Edge " + nm(u) + (g.directed ? "→" : "–") + nm(v) + ": " + why, u, a.e);
        }
      }
      state[u] = 2;
      push("finish", "All neighbours of <b>" + nm(u) + "</b> examined. " + (queue.length ? "Queue: " + queue.map(nm).join(", ") + "." : "The queue is empty."), u);
    }
    var seen = 0; state.forEach(function (x) { if (x) seen++; });
    push("done", "The queue is empty. BFS reached <b>" + seen + "</b> of " + n + " nodes; " + (seen < n ? "the others are in a different connected component." : "the graph is connected.") + " Total work: " + cnt.scanned + " adjacency entries scanned, about n + m as the theorem on slide 20 says.");
    return steps;
  }

  /* ------------------------------------------------------------ DFS */
  /* opts.all: restart from the lowest unvisited node; opts.stopOnBack: stop at the first back edge (cycle certificate). */
  function dfsSteps(g, s, opts) {
    opts = opts || {};
    var adj = adjOf(g), n = g.n, steps = [], state = fill(n, 0), d = fill(n, 0), f = fill(n, 0), parent = fill(n, -1), parentE = fill(n, -1);
    var cls = fill(g.edges.length, null), stack = [], time = 0, scanned = 0, finOrder = [], roots = [];
    function push(kind, msg, cur, edge, extra) {
      var st = { kind: kind, msg: msg, cur: cur === undefined ? -1 : cur, edge: edge === undefined ? -1 : edge, stack: stack.map(function (x) { return x.u; }),
        state: state.slice(), d: d.slice(), f: f.slice(), parent: parent.slice(), cls: cls.slice(), time: time, scanned: scanned, finOrder: finOrder.slice(), roots: roots.slice() };
      if (extra) for (var k in extra) st[k] = extra[k];
      steps.push(st);
    }
    var arrow = g.directed ? "→" : "–";
    function run(r) {
      roots.push(r); time++; d[r] = time; state[r] = 1; stack.push({ u: r, i: 0 });
      push("discover", "Start a DFS at <b>" + nm(r) + "</b>. Discovery time d(" + nm(r) + ") = " + time + ". It goes on the stack.", r);
      while (stack.length) {
        var fr = stack[stack.length - 1], u = fr.u;
        if (fr.i < adj[u].length) {
          var a = adj[u][fr.i++], v = a.v, e = a.e; scanned++;
          if (state[v] === 0) {
            parent[v] = u; parentE[v] = e; cls[e] = "tree"; time++; d[v] = time; state[v] = 1; stack.push({ u: v, i: 0 });
            push("tree", "Edge " + nm(u) + arrow + nm(v) + ": <b>" + nm(v) + "</b> is new, so go deeper. This is a <b>tree edge</b>. d(" + nm(v) + ") = " + time + ".", v, e);
          } else if (cls[e] !== null) {
            push("skip", "Edge " + nm(u) + arrow + nm(v) + ": " + (e === parentE[u] ? "the edge we came along, nothing to do." : "already classified as a <b>" + cls[e] + " edge</b> when seen from the other end."), u, e);
          } else if (state[v] === 1) {
            cls[e] = "back";
            var cyc = []; for (var j = stack.length - 1; j >= 0; j--) { cyc.unshift(stack[j].u); if (stack[j].u === v) break; }
            var ex = { cycle: cyc };
            push("back", "Edge " + nm(u) + arrow + nm(v) + ": <b>" + nm(v) + "</b> is still on the stack (an ancestor of " + nm(u) + "), so this is a <b>back edge</b>. It closes a cycle: " + cyc.map(nm).join(arrow) + arrow + nm(v) + ".", u, e, ex);
            if (opts.stopOnBack) { push("cycle", "A back edge means a directed cycle, so this graph has no topological order. Stop.", u, e, ex); return true; }
          } else {
            cls[e] = d[u] < d[v] ? "forward" : "cross";
            push("nontree", "Edge " + nm(u) + arrow + nm(v) + ": <b>" + nm(v) + "</b> is already finished, so this is a <b>" + cls[e] + " edge</b>" + (cls[e] === "forward" ? " (to a descendant)." : " (to a different branch)."), u, e);
          }
        } else {
          stack.pop(); time++; f[u] = time; state[u] = 2; finOrder.push(u);
          push("finish", "<b>" + nm(u) + "</b> has no more unexplored edges. Finish it: f(" + nm(u) + ") = " + time + ", then backtrack" + (stack.length ? " to " + nm(stack[stack.length - 1].u) + "." : "."), u);
        }
      }
      return false;
    }
    var stopped = run(s);
    if (!stopped && opts.all) for (var r = 0; r < n && !stopped; r++) if (state[r] === 0) { stopped = run(r); }
    if (!stopped) {
      var cnt = 0; state.forEach(function (x) { if (x) cnt++; });
      push("done", "DFS finished. It visited " + cnt + " of " + n + " nodes and scanned " + scanned + " adjacency entries (O(n + m)). " + (opts.all ? "" : (cnt < n ? "The unvisited nodes are not reachable from the start." : "")));
    }
    return steps;
  }

  /* ------------------------------------------------------------ components, shortest path */
  function components(g) {
    var adj = adjOf(g), comp = fill(g.n, -1), c = 0;
    for (var s = 0; s < g.n; s++) {
      if (comp[s] >= 0) continue;
      comp[s] = c; var q = [s];
      while (q.length) { var u = q.shift(); adj[u].forEach(function (a) { if (comp[a.v] < 0) { comp[a.v] = c; q.push(a.v); } }); }
      c++;
    }
    return { comp: comp, count: c };
  }
  function componentSteps(g) {
    var adj = adjOf(g), n = g.n, comp = fill(n, -1), c = 0, steps = [], scanned = 0;
    function push(kind, msg, cur) { steps.push({ kind: kind, msg: msg, cur: cur === undefined ? -1 : cur, comp: comp.slice(), count: c, scanned: scanned }); }
    push("start", "No node has a component yet. Pick the lowest unlabelled node, flood outwards from it with BFS, give everything it reaches one colour, and repeat.");
    for (var s = 0; s < n; s++) {
      if (comp[s] >= 0) continue;
      comp[s] = c; c++;
      push("new", "Node <b>" + nm(s) + "</b> has no component yet, so it starts <b>component " + c + "</b>.", s);
      var q = [s];
      while (q.length) {
        var u = q.shift(), found = [];
        adj[u].forEach(function (a) { scanned++; if (comp[a.v] < 0) { comp[a.v] = c - 1; q.push(a.v); found.push(nm(a.v)); } });
        if (found.length) push("grow", "From <b>" + nm(u) + "</b> we reach " + found.join(", ") + ": all join component " + c + ".", u);
      }
    }
    push("done", "Every node is labelled: <b>" + c + "</b> connected component" + (c === 1 ? "" : "s") + ". Each edge was looked at a constant number of times, so the whole labelling takes O(n + m).");
    return steps;
  }
  function shortestPath(g, s, t) {
    var r = bfs(g, s);
    if (r.level[t] < 0) return { dist: -1, path: null };
    var path = [t]; while (path[0] !== s) path.unshift(r.parent[path[0]]);
    return { dist: r.level[t], path: path };
  }
  function pathSteps(g, s, t) {
    var steps = bfsSteps(g, s, { stopAt: t }), last = steps[steps.length - 1], r = bfs(g, s);
    steps.forEach(function (st) { st.pathNodes = []; st.pathEdges = []; });
    if (s === t) { last.msg = "Source and target are the same node: the distance is 0."; return steps; }
    if (r.level[t] < 0) {
      steps[steps.length - 1].msg += " <b>" + nm(t) + "</b> is never discovered: there is no path from " + nm(s) + " to " + nm(t) + ".";
      steps[steps.length - 1].noPath = true;
      return steps;
    }
    var base = last, cur = t, nodes = [t], pe = [], i = 0;
    while (cur !== s) {
      var p = base.parent[cur], e = edgeId(g, p, cur); pe.push(e); nodes.unshift(p); cur = p; i++;
      var st = JSON.parse(JSON.stringify(base)); st.kind = "trace"; st.cur = cur; st.edge = e; st.pathNodes = nodes.slice(); st.pathEdges = pe.slice();
      st.msg = "Follow the parent pointer back from the target: " + nm(cur === s ? s : cur) + " is the parent of " + nm(nodes[1]) + ". Path so far: " + nodes.map(nm).join(" → ") + ".";
      steps.push(st);
    }
    steps[steps.length - 1].msg = "Reached the source. The path <b>" + nodes.map(nm).join(" → ") + "</b> has <b>" + (nodes.length - 1) + "</b> edge" + (nodes.length === 2 ? "" : "s") + ", and no path can be shorter because BFS discovers nodes layer by layer.";
    steps[steps.length - 1].kind = "done";
    return steps;
  }

  /* ------------------------------------------------------------ bipartite (BFS 2-colouring) */
  function bipartiteSteps(g) {
    var adj = adjOf(g), n = g.n, steps = [], color = fill(n, -1), state = fill(n, 0), level = fill(n, -1), parent = fill(n, -1), parentE = fill(n, -1), treeE = [], queue = [];
    var scanned = 0, roots = 0, bad = null;
    var nmCol = ["blue", "white"];
    function push(kind, msg, cur, edge, extra) {
      var st = { kind: kind, msg: msg, cur: cur === undefined ? -1 : cur, edge: edge === undefined ? -1 : edge, queue: queue.slice(), color: color.slice(), state: state.slice(),
        level: level.slice(), parent: parent.slice(), treeE: treeE.slice(), scanned: scanned, roots: roots, conflict: null };
      if (extra) for (var k in extra) st[k] = extra[k];
      steps.push(st);
    }
    push("start", "Nothing is coloured yet. We run BFS and give each node the colour of its layer parity: even layers blue, odd layers white. If an edge ever joins two nodes of the same colour, we stop.");
    for (var s = 0; s < n && !bad; s++) {
      if (color[s] >= 0) continue;
      roots++; color[s] = 0; level[s] = 0; state[s] = 1; queue = [s];
      push("root", "Start a new BFS at <b>" + nm(s) + "</b> (a new connected component). Colour it blue.", s);
      while (queue.length && !bad) {
        var u = queue.shift();
        push("dequeue", "Take <b>" + nm(u) + "</b> (" + nmCol[color[u]] + ") from the queue. Every neighbour must get the other colour.", u);
        for (var i = 0; i < adj[u].length && !bad; i++) {
          var a = adj[u][i], v = a.v; scanned++;
          if (color[v] < 0) {
            color[v] = 1 - color[u]; level[v] = level[u] + 1; parent[v] = u; parentE[v] = a.e; state[v] = 1; queue.push(v); treeE.push(a.e);
            push("color", "Edge " + nm(u) + "–" + nm(v) + ": <b>" + nm(v) + "</b> is new, so colour it " + nmCol[color[v]] + " (opposite of " + nm(u) + ") and queue it.", u, a.e);
          } else if (color[v] !== color[u]) {
            push("ok", "Edge " + nm(u) + "–" + nm(v) + ": " + nm(v) + " is " + nmCol[color[v]] + ", " + nm(u) + " is " + nmCol[color[u]] + ". The ends differ, fine.", u, a.e);
          } else {
            if (a.e === parentE[u]) { push("ok", "(parent edge)", u, a.e); continue; }
            var pa = [u], pb = [v], x = u, y = v;
            while (x !== y) { x = parent[x]; y = parent[y]; pa.push(x); pb.push(y); }
            pb.pop(); var cycle = pa.concat(pb.reverse());
            bad = { u: u, v: v, cycle: cycle };
            push("conflict", "Edge " + nm(u) + "–" + nm(v) + ": both ends are <b>" + nmCol[color[u]] + "</b>. Same layer, same colour: this edge cannot be coloured. Follow parent pointers up from " + nm(u) + " and " + nm(v) + " until they meet at " + nm(x) + ": together with this edge they form the cycle <b>" + cycle.map(nm).join("–") + "–" + nm(cycle[0]) + "</b>, which has length <b>" + cycle.length + "</b>, an odd number. An odd cycle can never be 2-coloured, so G is <b>not bipartite</b>.", u, a.e, { conflict: bad, cycle: cycle });
          }
        }
        state[u] = 2;
      }
    }
    if (!bad) {
      var A = [], B = []; color.forEach(function (c, k) { (c === 0 ? A : B).push(nm(k)); });
      push("done", "Every edge joins a blue node and a white node, so <b>G is bipartite</b>: blue = {" + A.join(", ") + "}, white = {" + B.join(", ") + "}. (Slide 29: no edge lies inside a layer.)");
    }
    return steps;
  }
  function bipartite(g) {
    var st = bipartiteSteps(g), last = st[st.length - 1];
    if (last.conflict) return { ok: false, cycle: last.conflict.cycle, color: null };
    return { ok: true, cycle: null, color: last.color };
  }

  /* ------------------------------------------------------------ directed: reachability, strong connectivity */
  function reach(g, s, reverse) {
    var adj = adjOf(g, reverse), seen = fill(g.n, false), q = [s]; seen[s] = true;
    while (q.length) { var u = q.shift(); adj[u].forEach(function (a) { if (!seen[a.v]) { seen[a.v] = true; q.push(a.v); } }); }
    return seen;
  }
  function stronglyConnected(g) {
    if (g.n === 0) return true;
    return reach(g, 0, false).every(Boolean) && reach(g, 0, true).every(Boolean);
  }
  function strongComponents(g) {
    var R = [], i, j, comp = fill(g.n, -1), c = 0;
    for (i = 0; i < g.n; i++) R.push(reach(g, i, false));
    for (i = 0; i < g.n; i++) { if (comp[i] >= 0) continue; for (j = 0; j < g.n; j++) if (R[i][j] && R[j][i]) comp[j] = c; c++; }
    return { comp: comp, count: c };
  }
  function strongSteps(g, s) {
    var f = bfsSteps(g, s), r = bfsSteps(g, s, { reverse: true }), out = [];
    function lab(st, phase, reachedF, reachedR) {
      st.phase = phase; st.reachedF = reachedF.slice(); st.reachedR = reachedR.slice(); return st;
    }
    var rf = fill(g.n, false), rr = fill(g.n, false);
    f.forEach(function (st, i) {
      var reached = st.state.map(function (x) { return x > 0; });
      rf = reached; var o = lab(st, 1, rf, rr);
      if (i === 0) o.msg = "<b>Phase 1.</b> Which nodes can " + nm(s) + " reach? Run BFS from " + nm(s) + " following edge directions. " + o.msg;
      if (st.kind === "done") o.msg = "Phase 1 done: " + nm(s) + " reaches " + reached.filter(Boolean).length + " of " + g.n + " nodes.";
      out.push(o);
    });
    r.forEach(function (st, i) {
      var reached = st.state.map(function (x) { return x > 0; });
      var o = lab(st, 2, rf, reached);
      if (i === 0) o.msg = "<b>Phase 2.</b> Which nodes can reach " + nm(s) + "? Run BFS from " + nm(s) + " in the <b>reverse</b> graph (every edge flipped). " + o.msg;
      if (st.kind === "done") o.msg = "Phase 2 done: " + reached.filter(Boolean).length + " of " + g.n + " nodes can reach " + nm(s) + ".";
      out.push(o);
    });
    var last = out[out.length - 1], F = last.reachedF, Rv = last.reachedR, noF = [], noR = [];
    for (var v = 0; v < g.n; v++) { if (!F[v]) noF.push(v); if (!Rv[v]) noR.push(v); }
    var ok = !noF.length && !noR.length, fin = JSON.parse(JSON.stringify(last));
    fin.kind = ok ? "done" : "stuck"; fin.strong = ok; fin.noF = noF; fin.noR = noR; fin.phase = 3;
    fin.msg = ok ? "<b>Strongly connected.</b> Every node is reachable from " + nm(s) + " and " + nm(s) + " is reachable from every node, so any u can reach any v by going u → " + nm(s) + " → v (slide 41). Two BFS runs: O(n + m)."
      : "<b>Not strongly connected.</b> " + (noF.length ? nm(s) + " cannot reach " + noF.map(nm).join(", ") + ". " : "") + (noR.length ? noR.map(nm).join(", ") + " cannot reach " + nm(s) + ". " : "") + "One missing direction is enough to break it.";
    out.push(fin);
    return out;
  }

  /* ------------------------------------------------------------ DAG, topological order */
  function findCycleAmong(g, alive) {
    var radj = adjOf(g, true), x = -1, i;
    for (i = 0; i < g.n; i++) if (alive[i]) { x = i; break; }
    if (x < 0) return null;
    var pos = fill(g.n, -1), seq = [];
    while (pos[x] < 0) {
      pos[x] = seq.length; seq.push(x);
      var p = -1; for (i = 0; i < radj[x].length; i++) if (alive[radj[x][i].v]) { p = radj[x][i].v; break; }
      if (p < 0) return null;
      x = p;
    }
    return seq.slice(pos[x]).reverse();
  }
  function kahnSteps(g) {
    var adj = adjOf(g), n = g.n, indeg = fill(n, 0), steps = [], removed = fill(n, false), order = [], scanned = 0, queue = [];
    g.edges.forEach(function (e) { indeg[e[1]]++; });
    for (var i = 0; i < n; i++) if (indeg[i] === 0) queue.push(i);
    function push(kind, msg, cur, edges, extra) {
      var st = { kind: kind, msg: msg, cur: cur === undefined ? -1 : cur, edges: edges || [], indeg: indeg.slice(), removed: removed.slice(), queue: queue.slice(), order: order.slice(), scanned: scanned };
      if (extra) for (var k in extra) st[k] = extra[k];
      steps.push(st);
    }
    push("start", "Count each node's incoming edges (its <b>in-degree</b>). A node with in-degree 0 has nothing that must come before it, so it can go first. Ready now: " + (queue.length ? queue.map(nm).join(", ") : "nobody") + ".");
    while (queue.length) {
      var v = queue.shift(), es = [], freed = [];
      order.push(v); removed[v] = true;
      adj[v].forEach(function (a) { scanned++; indeg[a.v]--; es.push(a.e); if (indeg[a.v] === 0) { queue.push(a.v); freed.push(nm(a.v)); } });
      push("remove", "Place <b>" + nm(v) + "</b> at position " + order.length + " and delete it with its outgoing edges (" + (es.length ? es.length + " edge" + (es.length > 1 ? "s" : "") : "none") + "). " + (freed.length ? "Now in-degree 0: " + freed.join(", ") + "." : "No node became free."), v, es);
    }
    if (order.length < n) {
      var alive = removed.map(function (x) { return !x; }), cyc = findCycleAmong(g, alive);
      push("stuck", "<b>Stuck.</b> " + (n - order.length) + " node" + (n - order.length > 1 ? "s are" : " is") + " left and every one of them still has an incoming edge from another remaining node. Walking backwards along incoming edges must eventually repeat a node, which gives the directed cycle <b>" + cyc.map(nm).join("→") + "→" + nm(cyc[0]) + "</b>. So the graph is not a DAG and has no topological order.", -1, [], { cycle: cyc });
    } else {
      push("done", "All " + n + " nodes were placed: the order <b>" + order.map(nm).join(", ") + "</b> is a topological order, so the graph is a DAG. Each edge was touched once and each node once: O(n + m).");
    }
    return steps;
  }
  function topoByKahn(g) {
    var st = kahnSteps(g), last = st[st.length - 1];
    return last.cycle ? { order: null, cycle: last.cycle } : { order: last.order, cycle: null };
  }
  function dfsTopoSteps(g) {
    var steps = dfsSteps(g, 0, { all: true, stopOnBack: true }), last = steps[steps.length - 1];
    if (last.kind === "cycle") { last.cyc = last.cycle; return steps; }
    var order = last.finOrder.slice().reverse();
    last.order = order;
    last.msg = "DFS is finished and no back edge appeared. List the nodes in <b>decreasing finishing time</b>: <b>" + order.map(nm).join(", ") + "</b>. Every edge goes from a later finisher to an earlier one, so reading right to left makes every edge point forward.";
    last.kind = "done";
    return steps;
  }
  function topoByDfs(g) {
    var st = dfsTopoSteps(g), last = st[st.length - 1];
    return last.kind === "cycle" ? { order: null, cycle: last.cycle } : { order: last.order, cycle: null };
  }
  function isTopoOrder(g, order) {
    if (!order || order.length !== g.n) return false;
    var pos = fill(g.n, -1), ok = true;
    order.forEach(function (v, i) { if (pos[v] >= 0) ok = false; pos[v] = i; });
    if (!ok) return false;
    return g.edges.every(function (e) { return pos[e[0]] < pos[e[1]]; });
  }
  function isDirectedCycle(g, cyc) {
    if (!cyc || !cyc.length) return false;
    for (var i = 0; i < cyc.length; i++) if (edgeId(g, cyc[i], cyc[(i + 1) % cyc.length]) < 0) return false;
    return new Set(cyc).size === cyc.length;
  }

  /* ------------------------------------------------------------ random graphs (seeded) */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function randomGraph(n, p, directed, rand) {
    var edges = [], u, v;
    for (u = 0; u < n; u++) for (v = directed ? 0 : u + 1; v < n; v++) if (u !== v && rand() < p) edges.push([u, v]);
    return { n: n, directed: !!directed, edges: edges };
  }
  function randomDAG(n, p, rand) {
    var perm = [], i, j, edges = [];
    for (i = 0; i < n; i++) perm.push(i);
    for (i = n - 1; i > 0; i--) { j = Math.floor(rand() * (i + 1)); var t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) if (rand() < p) edges.push([perm[i], perm[j]]);
    return { n: n, directed: true, edges: edges };
  }
  /* Fruchterman-Reingold style layout inside the W x H canvas (deterministic given rand). */
  function layout(g, rand) {
    var n = g.n, pos = [], i, j, it, cx = W / 2, cy = H / 2;
    for (i = 0; i < n; i++) { var ang = 2 * Math.PI * i / Math.max(1, n); pos.push({ x: cx + 180 * Math.cos(ang) + (rand() - 0.5) * 20, y: cy + 140 * Math.sin(ang) + (rand() - 0.5) * 20 }); }
    var k = Math.sqrt(W * H / Math.max(1, n)) * 0.62, temp = 60;
    for (it = 0; it < 220; it++) {
      var dx = fill(n, 0), dy = fill(n, 0);
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        var ex = pos[i].x - pos[j].x, ey = pos[i].y - pos[j].y, d = Math.sqrt(ex * ex + ey * ey) || 0.01, fr = k * k / d;
        dx[i] += ex / d * fr; dy[i] += ey / d * fr; dx[j] -= ex / d * fr; dy[j] -= ey / d * fr;
      }
      g.edges.forEach(function (e) {
        var a = e[0], b = e[1], ex = pos[a].x - pos[b].x, ey = pos[a].y - pos[b].y, d = Math.sqrt(ex * ex + ey * ey) || 0.01, fa = d * d / k;
        dx[a] -= ex / d * fa; dy[a] -= ey / d * fa; dx[b] += ex / d * fa; dy[b] += ey / d * fa;
      });
      for (i = 0; i < n; i++) {
        var m = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]) || 0.01, s = Math.min(m, temp);
        pos[i].x += dx[i] / m * s; pos[i].y += dy[i] / m * s;
        pos[i].x = Math.max(36, Math.min(W - 36, pos[i].x)); pos[i].y = Math.max(36, Math.min(H - 36, pos[i].y));
      }
      temp = Math.max(1.5, temp * 0.97);
    }
    return pos;
  }

  /* ------------------------------------------------------------ presets (coordinates in the 640 x 420 canvas) */
  var L3 = { n: 8, edges: [[0, 1], [0, 2], [1, 2], [1, 3], [1, 4], [2, 4], [2, 6], [2, 7], [3, 4], [4, 5], [6, 7]],
    pos: [[230, 60], [150, 160], [330, 160], [60, 270], [230, 270], [230, 370], [430, 60], [430, 270]] };
  var PRESETS_UNDIR = [
    { id: "slide3", name: "Slide 3 graph (n = 8, m = 11)", directed: false, n: 8, edges: L3.edges, pos: L3.pos,
      desc: "The undirected example from slide 3: V = {1,…,8}, E = {1–2, 1–3, 2–3, 2–4, 2–5, 3–5, 3–7, 3–8, 4–5, 5–6, 7–8}." },
    { id: "slide21", name: "Slide 21: three components", directed: false, n: 13,
      edges: L3.edges.concat([[8, 9], [10, 11], [11, 12]]),
      pos: [[110, 60], [50, 150], [200, 150], [50, 260], [150, 260], [150, 350], [290, 60], [290, 260], [440, 90], [440, 240], [560, 90], [560, 240], [500, 350]],
      desc: "The graph on slide 21: the slide 3 graph plus two more pieces. The connected component of node 1 is {1,…,8}; there are three components in all." },
    { id: "tree", name: "A tree (slide 12)", directed: false, n: 9, edges: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [3, 6], [6, 7], [6, 8]],
      pos: [[320, 50], [160, 140], [320, 150], [480, 140], [90, 260], [230, 260], [480, 240], [400, 350], [560, 350]],
      desc: "A tree: connected with no cycle, so n nodes and exactly n − 1 edges. BFS from the root gives the layers you expect." },
    { id: "grid", name: "3 × 4 grid", directed: false, n: 12,
      edges: [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [8, 9], [9, 10], [10, 11], [0, 4], [4, 8], [1, 5], [5, 9], [2, 6], [6, 10], [3, 7], [7, 11]],
      pos: [[130, 80], [270, 80], [410, 80], [550, 80], [130, 210], [270, 210], [410, 210], [550, 210], [130, 340], [270, 340], [410, 340], [550, 340]],
      desc: "A 3 × 4 grid. Many paths between two corners, all of the shortest length found by BFS." }
  ];

  /* Slide 45 DAG: node k here is v(k+1) in the slide; positions follow the slide picture. */
  var D45 = { n: 7, edges: [[1, 2], [1, 5], [1, 4], [2, 4], [2, 3], [3, 4], [4, 5], [4, 6], [0, 4], [0, 6]],
    pos: [[400, 340], [180, 90], [400, 90], [540, 215], [290, 215], [90, 215], [180, 340]] };
  var PRESETS_BIP = [
    { id: "slide27", name: "Slide 27: bipartite graph", directed: false, n: 7,
      edges: [[1, 2], [1, 0], [1, 5], [3, 2], [3, 0], [4, 5], [4, 2], [4, 0], [6, 5], [6, 2], [6, 0]],
      pos: [[400, 350], [200, 70], [400, 70], [560, 210], [300, 210], [80, 210], [200, 350]],
      desc: "A graph in the spirit of slide 27. Nodes 2, 4, 5, 7 are on one side and 1, 3, 6 on the other (indices follow the slide's v₁…v₇ naming). It can be drawn with all edges between two columns." },
    { id: "c6", name: "Even cycle C6", directed: false, n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
      pos: [[320, 50], [480, 130], [480, 290], [320, 370], [160, 290], [160, 130]], desc: "A cycle of even length 6 is bipartite: colours simply alternate round the ring." },
    { id: "c5", name: "Odd cycle C5 (slide 28)", directed: false, n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]],
      pos: [[320, 50], [490, 170], [420, 350], [220, 350], [150, 170]], desc: "An odd cycle of length 5: the obstruction from slide 28. Whatever colour node 1 gets, the colours must alternate and node 5 meets node 1 with the same colour." },
    { id: "almost", name: "Bipartite plus one bad edge", directed: false, n: 8,
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 4], [1, 5], [2, 6], [3, 7], [0, 2]],
      pos: [[320, 40], [480, 100], [560, 220], [480, 340], [320, 390], [160, 340], [80, 220], [160, 100]],
      desc: "An 8-cycle with chords 1–5, 2–6, 3–7, 4–8 that keep it bipartite, plus one extra edge 1–3. Which odd cycle does BFS find?" },
    { id: "grid", name: "3 × 4 grid", directed: false, n: 12, edges: PRESETS_UNDIR[3].edges, pos: PRESETS_UNDIR[3].pos, desc: "Grids are bipartite: colour like a chessboard." },
    { id: "lecture", name: "Slide 3 graph", directed: false, n: 8, edges: L3.edges, pos: L3.pos, desc: "The slide 3 graph has triangles (1–2–3, 2–3–5), so it is not bipartite." }
  ];
  var PRESETS_STRONG = [
    { id: "slide41", name: "Slide 41: s, u, v on a cycle", directed: true, n: 4, edges: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]],
      pos: [[170, 200], [320, 80], [470, 200], [320, 340]],
      desc: "Four nodes on a directed ring plus one shortcut 1→3. From node 1 you reach everything, and everything reaches node 1: strongly connected." },
    { id: "twocycles", name: "Two cycles, one bridge", directed: true, n: 6, edges: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [2, 3]],
      pos: [[110, 130], [230, 300], [330, 150], [430, 150], [540, 300], [560, 100]],
      desc: "Two directed triangles joined by a single edge 3→4. You can go from the left triangle to the right but never back, so the graph is not strongly connected. Try different start nodes." },
    { id: "ring6", name: "Ring of 6 with chord", directed: true, n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3]],
      pos: [[320, 50], [490, 130], [490, 290], [320, 370], [150, 290], [150, 130]], desc: "A directed ring: strongly connected. Remove one ring edge in the editor and see what breaks." },
    { id: "sink", name: "One sink node", directed: true, n: 5, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [1, 3], [3, 4]],
      pos: [[130, 190], [270, 90], [270, 300], [430, 200], [560, 200]], desc: "A cycle with a tail leading away from it. From the cycle you can reach the tail, but the tail cannot get back." }
  ];
  var PRESETS_DAG = [
    { id: "slide45", name: "Slide 45: a DAG", directed: true, n: 7, edges: D45.edges,
      pos: D45.pos, desc: "A DAG in the spirit of slide 45 (nodes are v₁…v₇). Which nodes have no incoming edge at the start?" },
    { id: "cyc", name: "Slide 45 plus a back edge", directed: true, n: 7, edges: D45.edges.concat([[3, 1]]), pos: D45.pos,
      desc: "The same DAG with one extra edge 4→2 (v₄→v₂). Since v₂→v₃→v₄ already exists, this closes a directed cycle. Watch both algorithms notice and refuse to give an order." },
    { id: "course", name: "Course prerequisites", directed: true, n: 8, edges: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [5, 6], [1, 7], [7, 6]],
      pos: [[90, 110], [90, 300], [230, 200], [370, 110], [370, 290], [500, 200], [590, 300], [270, 370]],
      desc: "Precedence constraints (slide 46): an edge i→j means task i must come before task j. Many valid schedules exist. Which ones do the two algorithms give?" },
    { id: "chain", name: "Long path with shortcuts", directed: true, n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 2], [1, 4], [0, 5]],
      pos: [[70, 210], [190, 110], [310, 300], [430, 110], [550, 300], [590, 150]], desc: "A single path 1→2→…→6 plus shortcuts forward. The topological order is forced: only one exists." }
  ];

  var API = {
    W: W, H: H, nm: nm, make: make, adjOf: adjOf, adjMatrix: adjMatrix, edgeId: edgeId, reversed: reversed, edgesOfWalk: edgesOfWalk,
    costEdgeQuery: costEdgeQuery, costNeighbors: costNeighbors, costTraversal: costTraversal, costSpace: costSpace,
    bfs: bfs, bfsSteps: bfsSteps, dfsSteps: dfsSteps, components: components, componentSteps: componentSteps,
    shortestPath: shortestPath, pathSteps: pathSteps, bipartiteSteps: bipartiteSteps, bipartite: bipartite,
    reach: reach, stronglyConnected: stronglyConnected, strongComponents: strongComponents, strongSteps: strongSteps,
    kahnSteps: kahnSteps, topoByKahn: topoByKahn, dfsTopoSteps: dfsTopoSteps, topoByDfs: topoByDfs, isTopoOrder: isTopoOrder, isDirectedCycle: isDirectedCycle,
    rng: rng, randomGraph: randomGraph, randomDAG: randomDAG, layout: layout,
    PRESETS_UNDIR: PRESETS_UNDIR, PRESETS_BIP: PRESETS_BIP, PRESETS_STRONG: PRESETS_STRONG, PRESETS_DAG: PRESETS_DAG
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.GraphAlgo = API;
})(typeof window !== "undefined" ? window : globalThis);
