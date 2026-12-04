/* Graphs II: bipartite testing, strong connectivity, DAG detection and topological order. */
(function () {
  "use strict";
  var GA = window.GraphAlgo, GV = window.GraphViz, $ = GV.$, W = GA.W, H = GA.H;
  function nm(k) { return GA.nm(k); }
  function chip(k, cls) { return '<span class="nchip ' + (cls || "") + '">' + nm(k) + "</span>"; }

  function setupEditor(p, store, presets, state) {
    var sel = $(p + "e-preset");
    GV.fillSelect(sel, presets);
    function find() { return presets.filter(function (x) { return x.id === sel.value; })[0]; }
    function desc() { $(p + "e-desc").textContent = find().desc; }
    sel.addEventListener("change", function () { store.load(find()); desc(); store.emit("graph"); ed.say("Loaded: " + find().name + "."); });
    var ed = new GV.Editor({ store: store, svgId: p + "e-svg", toolName: p + "e-tool", textId: p + "e-text", statusId: p + "e-status", state: state });
    desc();
    return ed;
  }
  function cycleMarks(g, cyc, nc, ec) {
    if (!cyc) return;
    cyc.forEach(function (k) { nc[k] = (nc[k] || "") + " odd"; });
    GA.edgesOfWalk(g, cyc, true).forEach(function (e) { if (e >= 0) ec[e] = "odd"; });
  }
  function qrow(q, cls) {
    var h = '<div class="qrow">';
    if (!q.length) h += '<span class="qempty">empty</span>';
    q.forEach(function (k, i) { h += '<span class="qbox ' + (cls || "") + (i === 0 ? " first" : "") + '">' + nm(k) + "</span>"; });
    return h + "</div>";
  }
  function slots(n, order) {
    var h = '<div class="topo-line">';
    for (var i = 0; i < n; i++) h += (i < order.length) ? '<span class="qbox out">' + nm(order[i]) + "</span>" : '<span class="qbox slot">·</span>';
    return h + "</div>";
  }
  function linePos(order, n) {
    var pos = [], step = n > 1 ? 560 / (n - 1) : 0;
    order.forEach(function (k, i) { pos[k] = { x: 40 + i * step, y: 210 + (i % 2 ? 55 : -55) }; });
    return pos;
  }

  /* ================================================================ 1. bipartite */
  function initBip() {
    var store = new GV.Store(GA.PRESETS_BIP[0]);
    setupEditor("bp", store, GA.PRESETS_BIP, function () { return {}; });
    $("bpe-random").addEventListener("click", function () { store.randomize({ n: 8, p: 0.22 }); });
    $("bpe-rbip").addEventListener("click", function () {
      var n = 8, side = [], edges = [], i, j;
      for (i = 0; i < n; i++) side.push(i < 4 ? 0 : 1);
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) if (side[i] !== side[j] && Math.random() < 0.4) edges.push([i, j]);
      var g = { n: n, directed: false, edges: edges }; g.pos = GA.layout(g, Math.random); store.g = g; store.emit("graph");
    });
    var cols = $("bp-cols");
    new GV.Lab({ store: store, p: "bp", extra: ["bp-cols"],
      steps: function (g) { return GA.bipartiteSteps(g); },
      paint: function (step, g) {
        var nc = [], badge = [], ec = [], i, cn = 0, A = [], B = [];
        for (i = 0; i < g.n; i++) {
          var c = step.color[i] === 0 ? "blue" : step.color[i] === 1 ? "white" : "";
          if (i === step.cur) c += " cur";
          nc.push(c); badge.push(step.level[i] >= 0 ? "L" + step.level[i] : "");
          if (step.color[i] === 0) { A.push(i); cn++; } else if (step.color[i] === 1) { B.push(i); cn++; }
        }
        step.treeE.forEach(function (e) { ec[e] = "tree"; });
        if (step.edge >= 0) ec[step.edge] = (ec[step.edge] || "") + " hot";
        if (step.conflict) cycleMarks(g, step.cycle, nc, ec);
        var st = { nodeCls: nc, badge: badge, edgeCls: ec };
        if (cols.checked && step.kind === "done") {
          st.pos = [];
          [[A, 190], [B, 450]].forEach(function (col) {
            col[0].forEach(function (k, j) { st.pos[k] = { x: col[1], y: col[0].length > 1 ? 50 + j * 320 / (col[0].length - 1) : 210 }; });
          });
        }
        var h = "<h4>Blue</h4><div>" + (A.map(function (k) { return chip(k, "blue"); }).join("") || '<span class="qempty">none yet</span>') + "</div><h4 style=\"margin-top:12px\">White</h4><div>" + (B.map(function (k) { return chip(k, "white"); }).join("") || '<span class="qempty">none yet</span>') + "</div><h4 style=\"margin-top:12px\">Queue</h4>" + qrow(step.queue);
        if (step.conflict) h += '<div class="verdict no" style="margin-top:12px"><b>Not bipartite.</b> Odd cycle of length ' + step.cycle.length + ": " + step.cycle.map(nm).join(" – ") + " – " + nm(step.cycle[0]) + ".</div>";
        else if (step.kind === "done") h += '<div class="verdict ok" style="margin-top:12px"><b>Bipartite.</b> Every edge joins blue to white.</div>';
        return { st: st, panel: h, cnt: [["Coloured", cn + " / " + g.n], ["Edges checked", step.scanned], ["BFS runs", step.roots], ["Odd cycle", step.conflict ? step.cycle.length : "none", step.conflict ? "bad" : ""]] };
      } });
    function guess(yes) {
      var ok = GA.bipartite(store.g).ok, r = $("bp-res");
      r.className = "res " + (ok === yes ? "good" : "bad");
      r.textContent = (ok === yes ? "✓ Right. " : "✗ Not quite. ") + (ok ? "It is bipartite: there is no odd cycle." : "It is not bipartite: it contains an odd cycle. Play the animation to see which one BFS finds.");
    }
    $("bp-yes").addEventListener("click", function () { guess(true); });
    $("bp-no").addEventListener("click", function () { guess(false); });
  }

  /* ================================================================ 2. strong connectivity */
  function initStrong() {
    var store = new GV.Store(GA.PRESETS_STRONG[0]), comp = $("sc-comp");
    setupEditor("sc", store, GA.PRESETS_STRONG, function () { return {}; });
    $("sce-random").addEventListener("click", function () { store.randomize({ n: 7, p: 0.2 }); });
    new GV.Lab({ store: store, p: "sc", extra: ["sc-comp"],
      steps: function (g, l) { return GA.strongSteps(g, l.s()); },
      paint: function (step, g, l) {
        var nc = [], badge = [], ec = [], i, F = step.reachedF, R = step.reachedR, s = l.s(), nf = 0, nr = 0, sc = comp.checked ? GA.strongComponents(g) : null;
        for (i = 0; i < g.n; i++) {
          var c = F[i] && R[i] ? "reachedB" : F[i] ? "reached" : R[i] ? "reachedR" : "";
          if (step.phase === 3 && !(F[i] && R[i])) c += " unreach";
          if (sc) c = "c" + (sc.comp[i] % 8);
          if (i === step.cur) c += " cur";
          if (i === s) c += " src";
          nc.push(c); badge.push(sc ? "S" + (sc.comp[i] + 1) : ""); if (F[i]) nf++; if (R[i]) nr++;
        }
        if (step.phase < 3) step.treeE.forEach(function (e) { ec[e] = "tree"; });
        if (step.edge >= 0) ec[step.edge] = (ec[step.edge] || "") + " hot";
        var fl = [], rl = [];
        for (i = 0; i < g.n; i++) { if (F[i]) fl.push(chip(i, "found")); if (R[i]) rl.push(chip(i, "scan")); }
        var h = "<h4>Reachable from " + nm(s) + "</h4><div>" + (fl.join("") || "none") + "</div><h4 style=\"margin-top:12px\">Can reach " + nm(s) + "</h4><div>" + (rl.join("") || '<span class="qempty">not computed yet</span>') + "</div>";
        if (step.phase === 3) h += '<div class="verdict ' + (step.strong ? "ok" : "no") + '" style="margin-top:12px">' + (step.strong ? "<b>Strongly connected.</b>" : "<b>Not strongly connected.</b>") + "</div>";
        if (sc) h += '<p class="small-text muted" style="margin:10px 0 0">Colours show the <b>strong components</b>: maximal groups of mutually reachable nodes. There are ' + sc.count + ".</p>";
        return { st: { nodeCls: nc, badge: badge, edgeCls: ec }, panel: h,
          cnt: [["Phase", step.phase === 3 ? "verdict" : step.phase + " of 2"], ["From " + nm(s), nf + " / " + g.n, nf === g.n ? "good" : ""], ["To " + nm(s), nr + " / " + g.n, step.phase > 1 && nr === g.n ? "good" : ""], ["Edges scanned", step.cnt.scanned]] };
      } });
  }

  /* ================================================================ 3. DAG and topological order */
  function initDag() {
    var store = new GV.Store(GA.PRESETS_DAG[0]), algo = $("tp-algo"), line = $("tp-line");
    setupEditor("tp", store, GA.PRESETS_DAG, function () { return {}; });
    $("tpe-dag").addEventListener("click", function () { store.randomize({ n: 8, dag: true }); });
    $("tpe-random").addEventListener("click", function () { store.randomize({ n: 7, p: 0.18 }); });
    new GV.Lab({ store: store, p: "tp", extra: ["tp-algo", "tp-line"],
      steps: function (g) { return algo.value === "kahn" ? GA.kahnSteps(g) : GA.dfsTopoSteps(g); },
      paint: function (step, g) {
        var nc = [], badge = [], ec = [], i, h, cnt, st, adj = GA.adjOf(g);
        if (algo.value === "kahn") {
          var ready = {}; step.queue.forEach(function (k) { ready[k] = 1; });
          for (i = 0; i < g.n; i++) {
            var c = step.removed[i] ? "done" : ready[i] ? "q" : "";
            if (i === step.cur) c += " cur";
            nc.push(c); badge.push(step.removed[i] ? "#" + (step.order.indexOf(i) + 1) : "in " + step.indeg[i]);
          }
          g.edges.forEach(function (e, k) { if (step.removed[e[0]] && step.kind !== "done") ec[k] = "gone"; });
          step.edges.forEach(function (e) { ec[e] = "hot"; });
          if (step.cycle) cycleMarks(g, step.cycle, nc, ec);
          h = "<h4>Ready (in-degree 0), front first</h4>" + qrow(step.queue, "rdy") + "<h4 style=\"margin-top:14px\">Order so far</h4>" + slots(g.n, step.order);
          if (step.kind === "stuck") h += '<div class="verdict no">No topological order: not a DAG. Cycle: ' + step.cycle.map(nm).join("→") + "→" + nm(step.cycle[0]) + ".</div>";
          if (step.kind === "done") h += '<div class="verdict ok">A topological order: a DAG.</div>';
          cnt = [["Placed", step.order.length + " / " + g.n], ["Ready", step.queue.length], ["Edges touched", step.scanned]];
          st = { nodeCls: nc, badge: badge, edgeCls: ec };
          if (line.checked && step.kind === "done") st.pos = linePos(step.order, g.n);
        } else {
          var bk = 0;
          for (i = 0; i < g.n; i++) {
            var c2 = step.state[i] === 1 ? "stk" : step.state[i] === 2 ? "done" : "";
            if (i === step.cur) c2 += " cur";
            nc.push(c2); badge.push(step.d[i] ? step.d[i] + " / " + (step.f[i] || "?") : "");
          }
          step.cls.forEach(function (c, e) { if (c) { ec[e] = c === "tree" ? "tree" : c === "back" ? "back" : "cross"; if (c === "back") bk++; } });
          if (step.edge >= 0) ec[step.edge] = (ec[step.edge] || "") + " hot";
          if (step.cycle) cycleMarks(g, step.cycle, nc, ec);
          h = '<h4>Stack</h4><div class="stackcol">' + (step.stack.length ? "" : '<span class="qempty">empty</span>') + step.stack.map(function (k) { return '<span class="qbox stk">' + nm(k) + "<small>d=" + step.d[k] + "</small></span>"; }).join("") + "</div>";
          h += '<h4 style="margin-top:14px">Finished, in order of finishing</h4><div class="order-strip">' + (step.finOrder.map(function (k, j) { return (j ? '<span class="arrow">→</span>' : "") + '<span class="qbox out">' + nm(k) + "</span>"; }).join("") || '<span class="qempty">nobody yet</span>') + "</div>";
          if (step.order) h += '<h4 style="margin-top:14px">Reversed: topological order</h4>' + slots(g.n, step.order) + '<div class="verdict ok">No back edge was found, so the graph is a DAG.</div>';
          if (step.kind === "cycle") h += '<div class="verdict no">Back edge found: not a DAG. Cycle: ' + step.cycle.map(nm).join("→") + "→" + nm(step.cycle[0]) + ".</div>";
          cnt = [["Clock", step.time], ["Stack depth", step.stack.length], ["Edges scanned", step.scanned], ["Back edges", bk, bk ? "bad" : ""]];
          st = { nodeCls: nc, badge: badge, edgeCls: ec };
          if (line.checked && step.order) st.pos = linePos(step.order, g.n);
        }
        return { st: st, panel: h, cnt: cnt };
      } });
  }

  initBip(); initStrong(); initDag();
})();
