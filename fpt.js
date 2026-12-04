/* Chapter 10 page: bounded search tree for vertex cover, and independent set on trees. Algorithms are in fpt-algo.js. */
(function () {
  "use strict";
  var F = window.FptAlgo, A = window.ApproxAlgo, V = window.ADViz, $ = V.$, svg = V.svg, fmt = V.fmt;
  var NAMES = "ABCDEFGHIJKLMNOPQRST".split(""), W = 560, H = 330;
  function fillSelect(sel, list) { list.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name; sel.appendChild(o); }); }
  function ring(cx, cy, rx, ry, n, off) { var p = []; for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + 2 * Math.PI * i / n + (off || 0); p.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }); } return p; }
  function binom(n, k) { var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  function setTxt(a) { return a.length ? "{" + a.map(function (v) { return NAMES[v]; }).join(", ") + "}" : "{ }"; }

  /* ================================================================ 1. VERTEX COVER SEARCH TREE */
  var VP = [
    { id: "path", name: "Path with 7 nodes (best cover: 3)", k: 3, n: 7, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], pos: (function () { var p = []; for (var i = 0; i < 7; i++) p.push({ x: 40 + i * 80, y: 165 + (i % 2 ? 30 : -30) }); return p; })(), desc: "A path. With k = 3 the answer is yes; lower k to 2 to get a no." },
    { id: "cycle", name: "Cycle with 6 nodes (best cover: 3)", k: 3, n: 6, edges: [0, 1, 2, 3, 4, 5].map(function (i) { return [i, (i + 1) % 6]; }), pos: ring(W / 2, H / 2, 190, 120, 6), desc: "A ring of six nodes needs 3 nodes (every second one)." },
    { id: "petersen", name: "Petersen graph (best cover: 6)", k: 5, n: 10, edges: [0, 1, 2, 3, 4].map(function (i) { return [i, (i + 1) % 5]; }).concat([0, 1, 2, 3, 4].map(function (i) { return [i, i + 5]; }), [0, 1, 2, 3, 4].map(function (i) { return [5 + i, 5 + (i + 2) % 5]; })), pos: ring(W / 2, H / 2, 150, 130, 5).concat(ring(W / 2, H / 2, 75, 65, 5)),
      desc: "Ten nodes, 15 edges. The smallest cover has 6 nodes, so with k = 5 the answer is no and the tree must be searched completely: all 2^5 = 32 leaves." },
    { id: "rand", name: "Random graph (8 nodes)", random: true, desc: "A random graph on 8 nodes. Press “New random graph” for another." }
  ];
  var vc = { n: 0, edges: [], pos: [], k: 3, tree: null, opt: 0, lastDesc: [], pos2: [] };
  var vcPlayer = new V.Player($("vc-player"), vcStep);
  var vcView = new V.GraphView($("vc-svg"), { w: W, h: H, names: NAMES, r: 18 });
  fillSelect($("vc-pre"), VP);
  function vcLoad(id) {
    var p = VP.filter(function (q) { return q.id === id; })[0]; $("vc-desc").textContent = p.desc; $("vc-new").hidden = !p.random;
    if (p.random) { var r = V.rng(V.newSeed()), e = []; for (var i = 0; i < 8; i++) for (var j = i + 1; j < 8; j++) if (r() < 0.28) e.push([i, j]); if (!e.length) e.push([0, 1]); vc.n = 8; vc.edges = e; vc.pos = ring(W / 2, H / 2, 200, 125, 8); }
    else { vc.n = p.n; vc.edges = p.edges; vc.pos = p.pos.map(function (q) { return { x: q.x, y: q.y }; }); }
    vc.opt = A.vcBrute(vc.n, vc.edges).size;
    $("vc-k").value = p.random ? Math.min(5, vc.opt) : p.k;
    vcView.setGraph(vc.pos, vc.edges); vcBuild();
  }
  function vcBuild() {
    vc.k = +$("vc-k").value; $("vc-kout").textContent = vc.k;
    vc.tree = F.vcTree(vc.n, vc.edges, vc.k, $("vc-stop").checked);
    var nodes = vc.tree.nodes, lastDesc = nodes.map(function (nd) { return nd.id; });
    for (var i = nodes.length - 1; i > 0; i--) lastDesc[nodes[i].parent] = Math.max(lastDesc[nodes[i].parent], lastDesc[i]);
    vc.lastDesc = lastDesc;
    // layout: leaves get consecutive slots, parents sit above the middle of their children
    var slot = 0, x = []; (function lay(id) { var nd = nodes[id]; if (!nd.children.length) { x[id] = slot++; return; } nd.children.forEach(lay); x[id] = (x[nd.children[0]] + x[nd.children[nd.children.length - 1]]) / 2; })(0);
    var unit = 40, Wt = Math.max(300, slot * unit + 40), Ht = 40 + (vc.k + 1) * 66;
    var s = $("vc-tree"); s.setAttribute("viewBox", "0 0 " + Wt + " " + Ht); s.style.minWidth = Math.min(Wt, 1400) + "px"; s.setAttribute("class", "tt"); s.innerHTML = "";
    var gE = svg("g", null, s), gN = svg("g", null, s);
    vc.tEl = nodes.map(function (nd) {
      var cx = 20 + (x[nd.id] + 0.5) * (Wt - 40) / slot, cy = 30 + nd.depth * 66;
      nd.cx = cx; nd.cy = cy;
      var o = { e: null, el: null, g: svg("g", { "class": "tt-n" }, gN) };
      if (nd.parent >= 0) {
        var pn = nodes[nd.parent];
        o.e = svg("line", { x1: pn.cx, y1: pn.cy, x2: cx, y2: cy, "class": "tt-e" }, gE);
        o.el = svg("text", { x: (pn.cx + cx) / 2 + (cx < pn.cx ? -9 : 9), y: (pn.cy + cy) / 2 + 3, "class": "tt-el" }, gE); o.el.textContent = "+" + NAMES[nd.via];
      }
      svg("circle", { cx: cx, cy: cy, r: 15 }, o.g);
      var t = svg("text", { x: cx, y: cy }, o.g); t.textContent = nd.kind === "yes" ? "✓" : nd.kind === "no" ? "✗" : nd.k;
      svg("title", null, o.g).textContent = "budget " + nd.k + ", " + nd.remaining + " edges left";
      return o;
    });
    vcPlayer.load(nodes.map(function (nd) { return { id: nd.id }; }));
  }
  function vcStep(st) {
    var nodes = vc.tree.nodes, i = st.id, nd = nodes[i], k, n = vc.n, E = vc.edges;
    vc.tEl.forEach(function (o, id) {
      var d = nodes[id], cls = "tt-n";
      if (id > i) cls += " future";
      else {
        if (d.kind === "yes") cls += " yes"; else if (d.kind === "no") cls += " no";
        else if (i >= vc.lastDesc[id]) cls += d.result ? " rY" : " rN";
        if (id === i) cls += " cur";
      }
      o.g.setAttribute("class", cls);
      if (o.e) { o.e.setAttribute("class", "tt-e" + (id > i ? " future" : "")); o.el.style.opacity = id > i ? 0.15 : 1; }
    });
    var nodeCls = [], nodeSub = [];
    for (k = 0; k < n; k++) { nodeCls.push(nd.removed[k] ? "cov" : ""); nodeSub.push(nd.removed[k] ? "in cover" : ""); }
    var edgeCls = E.map(function (e, q) { return nd.removed[e[0]] || nd.removed[e[1]] ? "dim" : (q === nd.edge ? "pick" : ""); });
    vcView.set({ nodeCls: nodeCls, nodeSub: nodeSub, edgeCls: edgeCls });
    var chosen = []; nd.removed.forEach(function (r, v) { if (r) chosen.push(v); });
    var msg = "", kind = "k-find", last = i === nodes.length - 1;
    if (i === 0) msg = "Question: does this graph have a vertex cover with at most <b>" + vc.k + "</b> nodes? There are " + nd.remaining + " edges still uncovered." + (nd.kind === "branch" ? "" : "");
    else msg = "Branch: put <b>" + NAMES[nd.via] + "</b> in the cover. Its edges are covered and deleted. Budget left: <b>" + nd.k + "</b>, edges left: <b>" + nd.remaining + "</b>.";
    if (nd.kind === "yes") { msg += " No edges are left: <b>success</b>. The cover " + setTxt(chosen) + " has " + chosen.length + " node" + (chosen.length === 1 ? "" : "s") + " ≤ k."; kind = "k-augment"; }
    else if (nd.kind === "no") { msg += " The budget is 0 but " + nd.remaining + " edge" + (nd.remaining === 1 ? "" : "s") + " remain uncovered: <b>dead end</b>. Go back and try the other branch."; kind = "k-stuck"; }
    else { var e = E[nd.edge]; msg += " Take the first uncovered edge <b>" + NAMES[e[0]] + "–" + NAMES[e[1]] + "</b>: a cover must contain " + NAMES[e[0]] + " or " + NAMES[e[1]] + ". Try " + NAMES[e[0]] + " first, then " + NAMES[e[1]] + "."; }
    if (last) { kind = "k-done"; msg += " <br><b>Finished: the answer is " + (vc.tree.answer ? "YES" : "NO") + ".</b> The smallest cover has " + vc.opt + " nodes (checked by brute force), so " + (vc.opt <= vc.k ? "k = " + vc.k + " is enough." : "k = " + vc.k + " is too small.") + (vc.tree.answer ? "" : " All " + vc.tree.leaves + " leaves were visited."); }
    var nr = $("vc-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    var leaves = 0; for (k = 0; k <= i; k++) if (!nodes[k].children.length) leaves++;
    var sub = 0; for (k = 0; k <= vc.k; k++) sub += binom(n, k);
    V.counters($("vc-cnt"), [["Recursive calls so far", (i + 1) + " / " + nodes.length], ["Leaves so far", leaves], ["Leaf limit 2^k", Math.pow(2, vc.k), "good"], ["Cover chosen so far", chosen.length + " of k = " + vc.k],
      ["Subsets of size ≤ k (brute force)", sub, "bad"], ["Smallest cover", vc.opt, "good"]]);
    $("vc-info").innerHTML = "<h4>Chosen so far</h4><p>" + setTxt(chosen) + "</p><h4>Why 2<sup>k</sup>?</h4><p class='small-text'>Every call that is not a leaf makes two calls with budget one smaller. Starting at k, after k levels there can be at most 2<sup>k</sup> leaves. Each call needs only O(n) work to find an uncovered edge and delete a node.</p>" +
      "<p class='small-text muted'>For this graph (n = " + n + ", k = " + vc.k + "): the tree has at most " + (Math.pow(2, vc.k + 1) - 1) + " calls, brute force would test up to " + sub + " subsets.</p>";
  }
  $("vc-pre").addEventListener("change", function () { vcLoad(this.value); });
  $("vc-new").addEventListener("click", function () { vcLoad("rand"); });
  $("vc-k").addEventListener("input", vcBuild);
  $("vc-stop").addEventListener("change", vcBuild);

  /* ================================================================ 2. INDEPENDENT SET ON TREES */
  function treeLayout(n, edges, root) {
    var st = F.spanningTree(n, edges, root), kids = []; for (var i = 0; i < n; i++) kids.push([]);
    st.parent.forEach(function (p, v) { if (p >= 0) kids[p].push(v); });
    var depth = [], slot = 0, x = [], maxD = 0;
    (function lay(v, d) { depth[v] = d; maxD = Math.max(maxD, d); if (!kids[v].length) { x[v] = slot++; return; } kids[v].forEach(function (c) { lay(c, d + 1); }); x[v] = (x[kids[v][0]] + x[kids[v][kids[v].length - 1]]) / 2; })(root, 0);
    var pos = []; for (i = 0; i < n; i++) pos.push({ x: 40 + (x[i] + 0.5) * (W - 80) / slot, y: 40 + depth[i] * Math.min(80, (H - 80) / Math.max(1, maxD)) });
    return pos;
  }
  function randTree(n, seed) { var r = V.rng(seed), e = [], w = [], i; for (i = 1; i < n; i++) e.push([r.int(i), i]); for (i = 0; i < n; i++) w.push(1 + r.int(9)); return { n: n, edges: e, w: w }; }
  var TP = [
    { id: "ex", name: "Example tree (9 nodes)", n: 9, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [4, 7], [4, 8]], w: [3, 2, 4, 1, 5, 2, 3, 4, 1], desc: "A tree with 9 nodes and weights between 1 and 5. Greedy choices are tempting, but the best set is not obvious." },
    { id: "path", name: "Path with 7 nodes, all weights 1", n: 7, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], w: [1, 1, 1, 1, 1, 1, 1], desc: "An unweighted path: take every second node, so 4 nodes." },
    { id: "star", name: "Star: heavy centre", n: 6, edges: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]], w: [7, 2, 2, 2, 2, 2], desc: "A centre of weight 7 and five leaves of weight 2. Taking the centre gives 7, taking all leaves gives 10." },
    { id: "rand", name: "Random tree (10 nodes)", random: true, desc: "A random tree with random weights. Press “New random tree” for another." }
  ];
  var tr = { n: 0, edges: [], w: [], extra: null, pos: [], dp: null, bf: null, steps: [], opt: null };
  var trPlayer = new V.Player($("tr-player"), trStep);
  var trView = new V.GraphView($("tr-svg"), { w: W, h: H, names: NAMES, r: 20 });
  fillSelect($("tr-pre"), TP);
  function trLoad(id) {
    var p = TP.filter(function (q) { return q.id === id; })[0]; $("tr-desc").textContent = p.desc; $("tr-new").hidden = !p.random;
    var t = p.random ? randTree(10, V.newSeed()) : p;
    tr.n = t.n; tr.edges = t.edges.map(function (e) { return e.slice(); }); tr.w = t.w.slice(); tr.extra = null;
    var st = F.spanningTree(tr.n, tr.edges, 0); tr.dp = F.treeIS(tr.n, st.parent, tr.w, 0);
    tr.pos = treeLayout(tr.n, tr.edges, 0);
    // steps: init, one per DP node (post-order), then one per node in top-down order for reading off the set
    var steps = [{ kind: "init" }];
    tr.dp.steps.forEach(function (s) { steps.push({ kind: "dp", v: s.v }); });
    var take = {}, decisions = [];
    (function walk(v, allowed) { var tk = allowed && tr.dp.withV[v] >= tr.dp.without[v]; take[v] = tk; decisions.push({ v: v, take: tk, allowed: allowed }); tr.dp.kids[v].forEach(function (c) { walk(c, !tk); }); })(0, true);
    decisions.forEach(function (d) { steps.push({ kind: "pick", v: d.v, take: d.take, allowed: d.allowed }); });
    tr.steps = steps; tr.decisions = decisions;
    trRebuild(); $("tr-undo").disabled = true; $("tr-cyc").disabled = false;
  }
  function trAll() { return tr.extra ? tr.edges.concat([tr.extra]) : tr.edges; }
  function trRebuild() {
    tr.bf = F.bruteIS(tr.n, trAll(), tr.w);
    trView.setGraph(tr.pos, trAll());
    trPlayer.load(tr.steps);
  }
  function trStep(st, idx) {
    var n = tr.n, dp = tr.dp, E = trAll(), v, computed = {}, picked = {}, i;
    for (i = 1; i <= idx && i <= n; i++) computed[tr.steps[i].v] = true;
    var inSet = {}; 
    for (i = n + 1; i <= idx; i++) if (tr.steps[i].take) inSet[tr.steps[i].v] = true;
    var cur = st.kind === "init" ? -1 : st.v;
    var nodeCls = [], nodeSub = [];
    for (v = 0; v < n; v++) {
      var c = computed[v] ? "done" : "";
      if (inSet[v]) c = "cov";
      if (idx > n && !inSet[v] && i > 0) c = idx > n ? (computed[v] ? "done" : "") : c;
      if (v === cur) c += " hot";
      if (tr.extra && idx === tr.steps.length - 1 && inSet[v] && (v === tr.extra[0] || v === tr.extra[1])) c += " bad";
      nodeCls.push(c);
      nodeSub.push(computed[v] ? "in " + dp.withV[v] + " · out " + dp.without[v] : "w = " + tr.w[v]);
    }
    var edgeCls = E.map(function (e, q) { return tr.extra && q === E.length - 1 ? "cut" : ""; });
    trView.set({ nodeCls: nodeCls, nodeSub: nodeSub, edgeCls: edgeCls });
    var msg = "", kind = "k-find", last = idx === tr.steps.length - 1, kids;
    if (st.kind === "init") msg = "Root the tree at <b>A</b>. For each node we will compute <b>in(v)</b> (best weight below v if v is taken) and <b>out(v)</b> (if v is not taken), starting from the leaves. Press <b>Step</b>.";
    else if (st.kind === "dp") {
      kids = dp.kids[st.v]; var nm = NAMES[st.v];
      if (!kids.length) msg = "Leaf <b>" + nm + "</b> (weight " + tr.w[st.v] + "): in = " + tr.w[st.v] + " (take it), out = 0 (skip it).";
      else msg = "Node <b>" + nm + "</b> (weight " + tr.w[st.v] + ") with children " + kids.map(function (c) { return NAMES[c]; }).join(", ") + ". If we take " + nm + ", its children must be skipped: in = " + tr.w[st.v] + " + " + kids.map(function (c) { return "out(" + NAMES[c] + ")=" + dp.without[c]; }).join(" + ") + " = <b>" + dp.withV[st.v] + "</b>. " +
        "If we skip it, each child is free, so take the better of each: out = " + kids.map(function (c) { return "max(" + dp.withV[c] + "," + dp.without[c] + ")"; }).join(" + ") + " = <b>" + dp.without[st.v] + "</b>.";
      if (st.v === 0) msg += " <br>The root is done: the best weight is max(in, out) = max(" + dp.withV[0] + ", " + dp.without[0] + ") = <b>" + dp.best + "</b>. Next, walk down from the root to find which nodes to take.";
      kind = "k-augment";
    } else {
      var nm2 = NAMES[st.v];
      if (!st.allowed) msg = "<b>" + nm2 + "</b>: its parent was taken, so " + nm2 + " must be skipped.";
      else if (st.take) msg = "<b>" + nm2 + "</b>: its parent is not taken and in(" + nm2 + ") = " + dp.withV[st.v] + " ≥ out(" + nm2 + ") = " + dp.without[st.v] + ", so <b>take it</b>.";
      else msg = "<b>" + nm2 + "</b>: out(" + nm2 + ") = " + dp.without[st.v] + " > in(" + nm2 + ") = " + dp.withV[st.v] + ", so skip it.";
      kind = st.take ? "k-find" : "k-retreat";
    }
    if (last) {
      kind = "k-done";
      msg += " <br><b>Done.</b> The set " + setTxt(dp.set) + " has weight " + dp.best + " and no two of its nodes are adjacent in the tree." + (tr.extra ? "" : " Brute force over all " + Math.pow(2, n) + " subsets agrees: " + tr.bf.best + ".");
      if (tr.extra) {
        var ok = F.isIndependent(E, dp.set);
        msg += " <br><b>But the extra edge " + NAMES[tr.extra[0]] + "–" + NAMES[tr.extra[1]] + " breaks it:</b> the DP only ever looked at tree edges, so it took both ends. " + (ok ? "" : "The set is <b>not independent</b> in the new graph. ") + "The true optimum now has weight " + tr.bf.best + " (brute force, " + Math.pow(2, n) + " subsets). With a cycle the subproblems are no longer separate.";
        kind = "k-stuck";
      }
    }
    var nr = $("tr-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    var done = Math.min(idx, n);
    V.counters($("tr-cnt"), [["Nodes processed", done + " / " + n], ["DP sums so far", Math.max(0, 2 * done - (done ? 1 : 0))], ["Brute-force subsets", Math.pow(2, n), "bad"], ["Best weight (DP)", idx >= n ? dp.best : "…", "good"], ["Best weight (brute force)", tr.bf.best, tr.extra ? "bad" : "good"]]);
    var rows = ""; for (v = 0; v < n; v++) rows += "<tr" + (v === cur ? " class='cur'" : "") + "><td>" + NAMES[v] + "</td><td class='num'>" + tr.w[v] + "</td><td class='num'>" + (computed[v] ? dp.withV[v] : "") + "</td><td class='num'>" + (computed[v] ? dp.without[v] : "") + "</td></tr>";
    $("tr-info").innerHTML = "<h4>Table</h4><div class='table-scroll' style='max-height:260px;overflow-y:auto'><table class='sb'><thead><tr><th>Node</th><th class='num'>w</th><th class='num'>in</th><th class='num'>out</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      (tr.extra ? "<div class='verdict no'>Extra edge " + NAMES[tr.extra[0]] + "–" + NAMES[tr.extra[1]] + " added: this is no longer a tree.</div>" : "");
  }
  $("tr-pre").addEventListener("change", function () { trLoad(this.value); });
  $("tr-new").addEventListener("click", function () { trLoad("rand"); });
  $("tr-cyc").addEventListener("click", function () {
    var s = tr.dp.set, a = -1, b = -1, i, j;
    for (i = 0; i < s.length && a < 0; i++) for (j = i + 1; j < s.length; j++) { a = s[i]; b = s[j]; break; }
    if (a < 0) return;
    tr.extra = [a, b]; $("tr-cyc").disabled = true; $("tr-undo").disabled = false; trRebuild(); trPlayer.go(tr.steps.length - 1);
  });
  $("tr-undo").addEventListener("click", function () { tr.extra = null; $("tr-cyc").disabled = false; $("tr-undo").disabled = true; trRebuild(); });

  $("vc-pre").value = "path"; $("tr-pre").value = "ex";
  vcLoad("path"); trLoad("ex");
})();
