/* Graphs I: graph editor, adjacency list vs matrix, BFS, DFS, components, shortest paths. */
(function () {
  "use strict";
  var GA = window.GraphAlgo, GV = window.GraphViz, $ = GV.$, W = GA.W, H = GA.H;
  var store = new GV.Store(GA.PRESETS_UNDIR[0]);
  function esc(s) { return String(s); }
  function nm(k) { return GA.nm(k); }
  function chip(k, cls) { return '<span class="nchip ' + (cls || "") + '">' + nm(k) + "</span>"; }
  function sel(id) { return $(id); }

  /* ================================================================ 1. build */
  function initBuild() {
    var preset = $("g1-preset");
    GV.fillSelect(preset, GA.PRESETS_UNDIR);
    function desc() { var p = GA.PRESETS_UNDIR.filter(function (x) { return x.id === preset.value; })[0]; $("g1-desc").textContent = p ? p.desc : ""; }
    preset.addEventListener("change", function () {
      var p = GA.PRESETS_UNDIR.filter(function (x) { return x.id === preset.value; })[0];
      store.load(p); desc(); store.emit("graph"); ed.say("Loaded: " + p.name + ".");
    });
    function degs(g) { var d = []; for (var i = 0; i < g.n; i++) d.push(0); g.edges.forEach(function (e) { d[e[0]]++; d[e[1]]++; }); return d; }
    var ed = new GV.Editor({ store: store, svgId: "g1-svg", toolName: "g1-tool", textId: "g1-text", statusId: "g1-status",
      state: function (g) { var d = degs(g); return { badge: d.map(function (x) { return "deg " + x; }) }; } });
    function info() {
      var g = store.g, n = g.n, m = g.edges.length, vd = $("g1-verdict");
      if (n === 0) { vd.className = "verdict info"; vd.textContent = "The graph is empty. Choose “Add node” and click on the canvas."; GV.counters($("g1-cnt"), [["Nodes n", 0], ["Edges m", 0]]); return; }
      var c = GA.components(g).count, cyc = m - n + c, msg, cls;
      if (c === 1 && m === n - 1) { cls = "ok"; msg = "✓ A <b>tree</b>: connected and no cycle. A tree always has exactly m = n − 1 edges."; }
      else if (c === 1) { cls = "info"; msg = "Connected, but it has cycles: " + cyc + " more edge" + (cyc > 1 ? "s" : "") + " than a tree needs (m − (n − 1) = " + cyc + ")."; }
      else if (cyc === 0) { cls = "info"; msg = "Acyclic but in <b>" + c + " pieces</b> (a forest). Adding " + (c - 1) + " well-chosen edge" + (c > 2 ? "s" : "") + " would make a tree."; }
      else { cls = "no"; msg = "Not connected (<b>" + c + "</b> components) and it contains cycles."; }
      vd.className = "verdict " + cls; vd.innerHTML = msg;
      GV.counters($("g1-cnt"), [["Nodes n", n], ["Edges m", m], ["Components", c, c === 1 ? "good" : ""], ["Sum of degrees", 2 * m]]);
    }
    store.on(function (k) { if (k === "graph") info(); });
    $("g1-random").addEventListener("click", function () { store.randomize({ n: 8 }); ed.say("A new random graph."); });
    $("g1-clear").addEventListener("click", function () { store.clear(); ed.say("All edges removed. You can add your own."); });
    desc(); info();
  }

  /* ================================================================ 2. representations */
  function initRepr() {
    var op = $("rp-op"), us = $("rp-u"), vs = $("rp-v");
    GV.nodeOptions(vs, store.g.n); vs.value = "1";
    function render() {
      var g = store.g, n = g.n;
      GV.nodeOptions(us, n); GV.nodeOptions(vs, n);
      if (n === 0) { $("rp-list").innerHTML = ""; $("rp-mat").innerHTML = ""; $("rp-res").textContent = "Add nodes first."; $("rp-sum").innerHTML = ""; return; }
      var u = Math.min(+us.value || 0, n - 1), v = Math.min(+vs.value || 0, n - 1), o = op.value;
      $("rp-u-w").style.display = o === "all" ? "none" : ""; $("rp-v-w").style.display = o === "edge" ? "" : "none";
      var adj = GA.adjOf(g), M = GA.adjMatrix(g), i, j, cost, ce = GA.costEdgeQuery(g, u, v);
      /* lists */
      var h = '<table class="al" aria-label="Adjacency lists">';
      for (i = 0; i < n; i++) {
        h += "<tr><th scope=\"row\">" + nm(i) + "</th><td>";
        adj[i].forEach(function (a, idx) {
          var cls = "";
          if (o === "all" || (o === "nb" && i === u)) cls = "scan";
          else if (o === "edge" && i === u && idx < ce.listCells) cls = (ce.found && idx === ce.listCells - 1) ? "found" : "scan";
          h += chip(a.v, cls);
        });
        if (!adj[i].length) h += '<span class="qempty">empty</span>';
        h += "</td></tr>";
      }
      $("rp-list").innerHTML = h + "</table>";
      /* matrix */
      h = '<table class="gm" aria-label="Adjacency matrix"><tr><th></th>';
      for (j = 0; j < n; j++) h += "<th scope=\"col\">" + nm(j) + "</th>";
      h += "</tr>";
      for (i = 0; i < n; i++) {
        h += '<tr><th scope="row">' + nm(i) + "</th>";
        for (j = 0; j < n; j++) {
          var c = M[i][j] ? "one" : "";
          if (o === "all" || (o === "nb" && i === u)) c += " scan";
          else if (o === "edge" && i === u && j === v) c += ce.found ? " found" : " scan";
          h += '<td class="' + c + '">' + M[i][j] + "</td>";
        }
        h += "</tr>";
      }
      $("rp-mat").innerHTML = h + "</table>";
      /* result */
      var cn = GA.costNeighbors(g, u), ct = GA.costTraversal(g), cs = GA.costSpace(g), a, b, txt;
      if (o === "edge") { a = ce.list; b = ce.matrix; txt = "To test whether <b>" + nm(u) + "–" + nm(v) + "</b> is an edge, the matrix reads one cell, A[" + nm(u) + "][" + nm(v) + "]. The list must scan the list of " + nm(u) + " (it has " + adj[u].length + " entr" + (adj[u].length === 1 ? "y" : "ies") + ") until it finds " + nm(v) + (ce.found ? ": found after " + ce.listCells + "." : " or runs out: not an edge.") + " Worst case O(deg(u))."; }
      else if (o === "nb") { a = cn.list; b = cn.matrix; txt = "To list the neighbours of <b>" + nm(u) + "</b>, the list just walks its list (" + cn.deg + " entr" + (cn.deg === 1 ? "y" : "ies") + "). The matrix must scan the whole row of " + n + " cells, mostly zeros."; }
      else { a = ct.list; b = ct.matrix; txt = "Visiting every edge (what BFS and DFS do) costs <b>n + 2m = " + ct.list + "</b> list entries but <b>n² = " + ct.matrix + "</b> matrix cells. The matrix scan has to look at every pair, even the non-edges."; }
      $("rp-res").innerHTML = '<div class="bigcmp"><div class="' + (a <= b ? "win" : "") + '">Adjacency list<b>' + a + '</b>cells read</div><div class="' + (b <= a ? "win" : "") + '">Adjacency matrix<b>' + b + '</b>cells read</div></div><p style="margin:10px 0 0">' + txt + "</p>";
      var d = g.directed ? 1 : 2, m = g.edges.length;
      var rows = [
        ["Memory", cs.list, cs.matrix, "n + " + d + "m", "n²", "mem"],
        ["Is " + nm(u) + "–" + nm(v) + " an edge?", ce.list, ce.matrix, "O(deg u)", "O(1)", "edge"],
        ["Neighbours of " + nm(u), cn.list, cn.matrix, "O(deg u)", "O(n)", "nb"],
        ["Visit every edge", ct.list, ct.matrix, "O(n + m)", "O(n²)", "all"]];
      $("rp-sum").innerHTML = '<thead><tr><th>Question</th><th class="num">List</th><th class="num">Matrix</th><th class="num">Big-O (list / matrix)</th></tr></thead><tbody>' +
        rows.map(function (r) { return '<tr class="' + (r[5] === o ? "sel" : "") + '"><td>' + r[0] + '</td><td class="num">' + r[1] + '</td><td class="num">' + r[2] + '</td><td class="num">' + r[3] + " / " + r[4] + "</td></tr>"; }).join("") +
        '</tbody><tfoot><tr><td colspan="4" class="small-text muted">Here n = ' + n + ", m = " + m + ".</td></tr></tfoot>";
    }
    [op, us, vs].forEach(function (e) { e.addEventListener("change", render); });
    store.on(function (k) { if (k === "graph") render(); });
    $("rp-sparse").addEventListener("click", function () { store.randomize({ n: 12, p: 2 / 11 }); });
    $("rp-dense").addEventListener("click", function () { store.randomize({ n: 12, p: 0.5 }); });
    render();
  }

  /* ================================================================ BFS (and shared painting) */
  function ringLayout(level, maxL) {
    var cx = W / 2, cy = H / 2, maxR = cy - 34, sp = maxR / (maxL + 1), groups = [], i, pos = [];
    for (i = 0; i <= maxL + 1; i++) groups.push([]);
    level.forEach(function (lv, k) { groups[lv >= 0 ? lv : maxL + 1].push(k); });
    groups.forEach(function (grp, lv) {
      grp.forEach(function (k, j) {
        if (lv === 0) { pos[k] = { x: cx, y: cy }; return; }
        var a = -Math.PI / 2 + 2 * Math.PI * (j + 0.5) / grp.length + lv * 0.55;
        pos[k] = { x: cx + lv * sp * Math.cos(a), y: cy + lv * sp * Math.sin(a) };
      });
    });
    var rings = [], l;
    for (l = 1; l <= maxL; l++) rings.push({ r: l * sp, label: "L" + l });
    if (groups[maxL + 1].length) rings.push({ r: (maxL + 1) * sp, label: "not yet" });
    return { pos: pos, rings: rings, center: { x: cx, y: cy } };
  }
  function bfsState(step, g, conc, maxL) {
    var nc = [], badge = [], ec = [], i;
    for (i = 0; i < g.n; i++) {
      var c = step.state[i] === 1 ? "q" : step.state[i] === 2 ? "done" : "";
      if (i === step.cur) c += " cur";
      if (step.level[i] === 0) c += " src";
      nc.push(c); badge.push(step.level[i] >= 0 ? "L" + step.level[i] : "");
    }
    step.treeE.forEach(function (e) { ec[e] = "tree"; });
    step.nonTree.forEach(function (e) { ec[e] = "nontree"; });
    if (step.edge >= 0) ec[step.edge] = (ec[step.edge] || "") + " hot";
    var st = { nodeCls: nc, badge: badge, edgeCls: ec };
    if (conc) { var r = ringLayout(step.level, maxL); st.pos = r.pos; st.rings = r.rings; st.center = r.center; }
    return st;
  }
  function bfsPanel(step) {
    var q = step.queue, h = '<h4>Queue <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:500">front → back</span></h4><div class="qrow">';
    if (!q.length) h += '<span class="qempty">empty</span>';
    q.forEach(function (k, i) { h += '<span class="qbox' + (i === 0 ? " first" : "") + '">' + nm(k) + "</span>"; });
    h += '</div><h4 style="margin-top:14px">Layers found so far</h4><div class="layers">';
    var maxl = -1; step.level.forEach(function (l) { if (l > maxl) maxl = l; });
    for (var l = 0; l <= maxl; l++) {
      h += '<div class="layer"><b>L<sub>' + l + "</sub></b><span>";
      step.level.forEach(function (lv, k) { if (lv === l) h += chip(k, step.state[k] === 2 ? "found" : "scan"); });
      h += "</span></div>";
    }
    return h + '</div><p class="small-text muted" style="margin:10px 0 0">Orange chips are still waiting in the queue; green ones are finished.</p>';
  }
  function bfsCounters(step, g) {
    var disc = 0, maxl = -1; step.state.forEach(function (s) { if (s) disc++; }); step.level.forEach(function (l) { if (l > maxl) maxl = l; });
    return [["Discovered", disc + " / " + g.n], ["In queue", step.queue.length], ["Layers", maxl + 1], ["Edges scanned", step.cnt.scanned]];
  }
  function parseGuess(s) { return (s.match(/\d+/g) || []).map(function (x) { return +x - 1; }); }
  function quiz(btn, input, res, expected) {
    $(btn).addEventListener("click", function () {
      var want = expected(), got = parseGuess($(input).value), r = $(res), i;
      if (!got.length) { r.className = "res"; r.textContent = "Type the node numbers separated by spaces."; return; }
      for (i = 0; i < want.length && i < got.length; i++) if (want[i] !== got[i]) {
        r.className = "res bad"; r.textContent = "Not quite: position " + (i + 1) + " should be node " + nm(want[i]) + ", not " + nm(got[i]) + ". Step through to see why."; return;
      }
      if (got.length !== want.length) { r.className = "res bad"; r.textContent = got.length < want.length ? "So far so good, but " + (want.length - got.length) + " node(s) are missing." : "Too many nodes: only " + want.length + " are reached."; return; }
      r.className = "res good"; r.textContent = "✓ Correct: " + want.map(nm).join(" ") + ".";
    });
  }
  function initBFS() {
    var conc = $("bf-conc"), maxL = 0;
    var lab = new GV.Lab({ store: store, p: "bf",
      steps: function (g, l) { var s = l.s(), b = GA.bfs(g, s); maxL = Math.max.apply(null, b.level.concat([0])); return GA.bfsSteps(g, s); },
      paint: function (step, g) { return { st: bfsState(step, g, conc.checked, maxL), panel: bfsPanel(step), cnt: bfsCounters(step, g) }; } });
    conc.addEventListener("change", function () { lab.player.go(lab.player.i); });
    quiz("bf-check", "bf-guess", "bf-res", function () { return GA.bfs(store.g, lab.s()).order; });
  }

  /* ================================================================ DFS */
  function initDFS() {
    var all = $("df-all");
    var lab = new GV.Lab({ store: store, p: "df", extra: ["df-all"],
      steps: function (g, l) { return GA.dfsSteps(g, l.s(), { all: all.checked }); },
      paint: function (step, g) {
        var nc = [], badge = [], ec = [], i, tr = 0, bk = 0;
        for (i = 0; i < g.n; i++) {
          var c = step.state[i] === 1 ? "stk" : step.state[i] === 2 ? "done" : "";
          if (i === step.cur) c += " cur";
          nc.push(c); badge.push(step.d[i] ? step.d[i] + " / " + (step.f[i] || "?") : "");
        }
        step.cls.forEach(function (c, e) { if (c) { ec[e] = c === "tree" ? "tree" : c === "back" ? "back" : "cross"; if (c === "tree") tr++; if (c === "back") bk++; } });
        if (step.edge >= 0) ec[step.edge] = (ec[step.edge] || "") + " hot";
        var h = '<h4>Stack <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:500">top at the top</span></h4><div class="stackcol">';
        if (!step.stack.length) h += '<span class="qempty">empty</span>';
        step.stack.forEach(function (k) { h += '<span class="qbox stk">' + nm(k) + "<small>d=" + step.d[k] + "</small></span>"; });
        h += '</div><h4 style="margin-top:14px">Finishing order</h4><div class="order-strip">';
        if (!step.finOrder.length) h += '<span class="qempty">nobody finished yet</span>';
        step.finOrder.forEach(function (k, i) { h += (i ? '<span class="arrow">→</span>' : "") + '<span class="qbox out">' + nm(k) + "<small style=\"margin-left:6px;font-weight:500\">f=" + step.f[k] + "</small></span>"; });
        h += "</div>";
        return { st: { nodeCls: nc, badge: badge, edgeCls: ec }, panel: h,
          cnt: [["Clock", step.time], ["Stack depth", step.stack.length], ["Edges scanned", step.scanned], ["Tree edges", tr], ["Back edges", bk, bk ? "bad" : ""]] };
      } });
    quiz("df-check", "df-guess", "df-res", function () {
      var st = GA.dfsSteps(store.g, lab.s(), { all: all.checked }), f = st[st.length - 1], order = [];
      f.d.forEach(function (d, k) { if (d) order.push(k); }); order.sort(function (a, b) { return f.d[a] - f.d[b]; }); return order;
    });
  }

  /* ================================================================ components */
  function initComp() {
    new GV.Lab({ store: store, p: "cp",
      steps: function (g) { return GA.componentSteps(g); },
      paint: function (step, g) {
        var nc = [], badge = [], i, lab = 0, groups = {};
        for (i = 0; i < g.n; i++) {
          var c = step.comp[i], cls = c >= 0 ? "c" + (c % 8) : "";
          if (i === step.cur) cls += " cur";
          nc.push(cls); badge.push(c >= 0 ? "C" + (c + 1) : ""); if (c >= 0) { lab++; (groups[c] = groups[c] || []).push(i); }
        }
        var h = '<h4>Components found so far</h4><div class="layers">';
        if (!step.count) h += '<span class="qempty">none yet</span>';
        for (var k = 0; k < step.count; k++) h += '<div class="layer"><b>C' + (k + 1) + "</b><span>" + (groups[k] || []).map(function (x) { return chip(x, "cmp" + (k % 8)); }).join("") + "</span></div>";
        h += "</div>";
        return { st: { nodeCls: nc, badge: badge, edgeCls: [] }, panel: h, cnt: [["Components", step.count, "good"], ["Labelled", lab + " / " + g.n], ["Edges scanned", step.scanned]] };
      } });
  }

  /* ================================================================ shortest path */
  function initPath() {
    var first = true, labRef;
    function farthest(g, s) { var b = GA.bfs(g, s), best = s; b.level.forEach(function (l, k) { if (l > b.level[best]) best = k; }); return best; }
    var lab = new GV.Lab({ store: store, p: "sp",
      onNode: function (k, l) {
        if (first) { l.start.value = k; first = false; l.target.value = k; } else { l.target.value = k; first = true; }
        l.reload();
      },
      steps: function (g, l) {
        var s = l.s();
        if (g.n > 1 && l.t() === s) l.target.value = farthest(g, s);
        return GA.pathSteps(g, s, l.t());
      },
      paint: function (step, g, l) {
        var base = bfsState(step, g, false, 0), s = l.s(), t = l.t(), nc = base.nodeCls, ec = base.edgeCls;
        nc[s] += " src"; nc[t] += " tgt";
        (step.pathNodes || []).forEach(function (k) { nc[k] += " onpath"; });
        (step.pathEdges || []).forEach(function (e) { ec[e] = "path"; });
        var b = GA.shortestPath(g, s, t), h;
        if (step.kind === "done" && step.pathNodes && step.pathNodes.length) h = '<h4>Shortest path</h4><div class="order-strip">' + step.pathNodes.map(function (k, i) { return (i ? '<span class="arrow">→</span>' : "") + chip(k, "found"); }).join("") + '</div><p style="margin:10px 0 0">Length <b>' + (step.pathNodes.length - 1) + "</b> edges = the layer number of " + nm(t) + ".</p>";
        else if (step.noPath) h = '<h4>No path</h4><p>' + nm(t) + " was never discovered, so " + nm(s) + " and " + nm(t) + " are in different components.</p>";
        else h = '<h4>Parent pointers</h4><div class="order-strip">' + step.parent.map(function (p, k) { return p >= 0 ? '<span class="nchip">' + nm(k) + "→" + nm(p) + "</span>" : ""; }).join("") + '</div><p class="small-text muted" style="margin:10px 0 0">“a→b” means a was discovered from b. The true distance from ' + nm(s) + " to " + nm(t) + " is " + (b.dist < 0 ? "∞ (no path)" : b.dist) + ", but BFS has not revealed it yet.</p>";
        var maxl = -1; step.level.forEach(function (x) { if (x > maxl) maxl = x; });
        return { st: { nodeCls: nc, badge: base.badge, edgeCls: ec }, panel: h,
          cnt: [["Layers reached", maxl + 1], ["Edges scanned", step.cnt.scanned], ["Path length", step.pathNodes && step.pathNodes.length ? step.pathNodes.length - 1 : "?", step.kind === "done" ? "good" : ""]] };
      } });
    $("sp-far").addEventListener("click", function () { lab.target.value = farthest(store.g, lab.s()); lab.reload(); });
  }

  initBuild(); initRepr(); initBFS(); initDFS(); initComp(); initPath();
})();
