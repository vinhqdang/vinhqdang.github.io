/* Chapter 11 page: vertex cover, load balancing, k-center. Drawing and interaction only; the algorithms live in approx-algo.js. */
(function () {
  "use strict";
  var A = window.ApproxAlgo, V = window.ADViz, $ = V.$, svg = V.svg, esc = V.esc, fmt = V.fmt;
  var NAMES = "ABCDEFGHIJKLMNOP";
  function hue(i) { return "hsl(" + ((i * 67 + 205) % 360) + " 62% 64%)"; }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function setList(a) { return a.length ? a.map(function (v) { return NAMES[v]; }).join(", ") : "none"; }

  /* ================================================================ 1. VERTEX COVER */
  var VW = 560, VH = 330;
  function circlePos(n) {
    var p = [];
    for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + 2 * Math.PI * i / n; p.push({ x: VW / 2 + 215 * Math.cos(a), y: VH / 2 + 125 * Math.sin(a) }); }
    return p;
  }
  function rowPos(n) { var p = []; for (var i = 0; i < n; i++) p.push({ x: 50 + (VW - 100) * i / (n - 1), y: VH / 2 + (i % 2 ? 22 : -22) }); return p; }
  var VPRE = [
    { id: "path", name: "Path with 6 nodes", desc: "A path A–B–C–D–E–F. Scanning left to right, the matching takes A–B, C–D, E–F: six nodes. But {B, D, E} already covers everything, so the ratio is exactly 2.",
      build: function () { return { pos: rowPos(6), edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] }; } },
    { id: "star", name: "Star with 6 leaves", desc: "One hub connected to six leaves. The best cover is just the hub. The matching takes one spoke and uses the hub and one leaf: 2 nodes against 1.",
      build: function () { var pos = [{ x: VW / 2, y: VH / 2 }], e = []; for (var i = 0; i < 6; i++) { var a = 2 * Math.PI * i / 6 - Math.PI / 2; pos.push({ x: VW / 2 + 190 * Math.cos(a), y: VH / 2 + 120 * Math.sin(a) }); e.push([0, i + 1]); } return { pos: pos, edges: e }; } },
    { id: "k33", name: "Complete bipartite K3,3", desc: "Three nodes on the left, three on the right, every left node joined to every right node. A perfect matching of 3 edges exists, so we take all 6 nodes, while one whole side (3 nodes) is a cover. Ratio 2 again.",
      build: function () { var pos = [], e = [], i, j; for (i = 0; i < 3; i++) pos.push({ x: 150, y: 60 + i * 105 }); for (i = 0; i < 3; i++) pos.push({ x: 410, y: 60 + i * 105 }); for (i = 0; i < 3; i++) for (j = 3; j < 6; j++) e.push([i, j]); return { pos: pos, edges: e }; } },
    { id: "c7", name: "Cycle with 7 nodes", desc: "A ring of seven nodes. A maximal matching has 3 edges (6 nodes), the optimum is 4 nodes (an odd cycle needs more than half), so the ratio is 1.5 and here the algorithm does better than its guarantee.",
      build: function () { var e = []; for (var i = 0; i < 7; i++) e.push([i, (i + 1) % 7]); return { pos: circlePos(7), edges: e }; } },
    { id: "tri", name: "Triangles joined by a bridge", desc: "Two triangles connected by one edge. Try different edge orders and see how the cover size changes between 4 and 6.",
      build: function () { return { pos: [{ x: 90, y: 70 }, { x: 90, y: 260 }, { x: 220, y: 165 }, { x: 340, y: 165 }, { x: 470, y: 70 }, { x: 470, y: 260 }], edges: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [3, 5], [4, 5]] }; } },
    { id: "rand", name: "Random graph", random: true, desc: "A random graph on 9 nodes. Press “New random graph” for another one.",
      build: function (rnd) { var n = 9, e = []; for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (rnd() < 0.27) e.push([i, j]); if (!e.length) e.push([0, 1]); return { pos: circlePos(n), edges: e }; } }
  ];

  var vc = { G: null, order: [], res: null, opt: null, showOpt: false, edit: false, sel: -1, shuffleSeed: V.newSeed() };
  var vcPlayer = new V.Player($("vc-player"), vcStep);
  var vcView = new V.GraphView($("vc-svg"), { w: VW, h: VH, names: NAMES.split(""), r: 19, onNodeTap: vcTap });
  var vcPre = $("vc-pre");
  VPRE.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name; vcPre.appendChild(o); });

  function vcLoad(id) {
    var p = VPRE.filter(function (q) { return q.id === id; })[0];
    $("vc-desc").textContent = p.desc; $("vc-new").hidden = !p.random;
    vc.G = p.build(V.rng(V.newSeed())); vc.sel = -1;
    vcRebuild(true);
  }
  function vcOrder() {
    var m = vc.G.edges.length, o = [], i;
    for (i = 0; i < m; i++) o.push(i);
    var mode = $("vc-ord").value;
    if (mode === "reversed") o.reverse();
    else if (mode === "shuffled") { var r = V.rng(vc.shuffleSeed); for (i = m - 1; i > 0; i--) { var j = r.int(i + 1), t = o[i]; o[i] = o[j]; o[j] = t; } }
    return o;
  }
  function vcRebuild(fresh) {
    var G = vc.G, n = G.pos.length;
    vc.order = vcOrder();
    vc.res = A.vcMatching(n, G.edges, vc.order);
    vc.opt = A.vcBrute(n, G.edges);
    vcView.setGraph(G.pos, G.edges);
    vcView.o.onMoved = function () { /* positions are kept in the view; mirror them */ G.pos = vcView.pos; };
    vcPlayer.load([{ i: 0 }].concat(vc.res.steps.map(function (s, k) { s.i = k + 1; return s; })));
  }
  function vcTap(i) {
    if (!vc.edit) return;
    if (vc.sel < 0) { vc.sel = i; vcStep(vcPlayer.steps[vcPlayer.i], vcPlayer.i); return; }
    if (vc.sel === i) { vc.sel = -1; vcStep(vcPlayer.steps[vcPlayer.i], vcPlayer.i); return; }
    var a = Math.min(vc.sel, i), b = Math.max(vc.sel, i), E = vc.G.edges, k;
    for (k = 0; k < E.length; k++) if (E[k][0] === a && E[k][1] === b) break;
    if (k < E.length) E.splice(k, 1); else E.push([a, b]);
    vc.sel = -1;
    if (!E.length) E.push([a, b]);
    vc.G.pos = vcView.pos;
    vcRebuild();
  }
  function vcStep(s, idx) {
    var G = vc.G, n = G.pos.length, E = G.edges, i = s.i, last = i === vc.res.steps.length;
    var used = i === 0 ? new Array(n).fill(false) : s.used;
    var M = i === 0 ? [] : s.M, cur = i === 0 ? -1 : s.edge;
    var nodeCls = [], edgeCls = [], k;
    for (k = 0; k < n; k++) nodeCls.push((used[k] ? "cov" : "") + (vc.showOpt && vc.opt.set.indexOf(k) >= 0 ? " opt" : "") + (vc.sel === k ? " sel" : ""));
    var scanned = {};
    for (k = 0; k < i; k++) scanned[vc.order[k]] = true;
    for (k = 0; k < E.length; k++) edgeCls.push(M.indexOf(k) >= 0 ? "match" : (scanned[k] ? "covered" : ""));
    if (cur >= 0) {
      if (s.taken) { nodeCls[E[cur][0]] += " hot"; nodeCls[E[cur][1]] += " hot"; }
      else edgeCls[cur] = "try";
    }
    vcView.set({ nodeCls: nodeCls, edgeCls: edgeCls });
    // narration
    var msg, kind = "";
    if (i === 0) msg = "Nothing scanned yet. The rule: look at the next edge. If <b>neither</b> end is in the cover yet, put the edge in the matching M and add <b>both</b> ends to the cover. Otherwise skip it. Press <b>Step</b>.";
    else {
      var e = E[cur], nm = NAMES[e[0]] + "–" + NAMES[e[1]];
      if (s.taken) msg = "Edge <b>" + nm + "</b>: neither " + NAMES[e[0]] + " nor " + NAMES[e[1]] + " is used, so take it into the matching and put <b>both</b> ends in the cover.";
      else msg = "Edge <b>" + nm + "</b>: " + NAMES[s.blocked] + " is already in the cover, so this edge is already covered. Skip it.";
    }
    var ratio = vc.res.cover.length / vc.opt.size;
    if (last) {
      kind = "k-done";
      msg += " <br><b>All " + E.length + " edges scanned.</b> The matching M has " + M.length + " edge" + (M.length === 1 ? "" : "s") + " that do not touch, so any cover needs at least " + M.length + " nodes: OPT ≥ |M| = " + M.length +
        ". We output 2|M| = " + vc.res.cover.length + " nodes. The true optimum is " + vc.opt.size + ", so the ratio is " + vc.res.cover.length + " / " + vc.opt.size + " = " + fmt(ratio, 2) + (ratio <= 2 ? ", within the guarantee of 2." : ".");
    } else if (s.taken) kind = "k-find";
    var nr = $("vc-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    V.counters($("vc-cnt"), [["Edges scanned", i + " / " + E.length], ["Matching size |M|", M.length], ["OPT is at least", M.length], ["Our cover", 2 * M.length, last ? "" : ""],
      ["Optimal cover (brute force)", vc.opt.size, "good"], ["Ratio", last ? fmt(ratio, 2) : "–", last && ratio <= 2 ? "good" : ""]]);
    var cover = [], q; for (q = 0; q < n; q++) if (used[q]) cover.push(q);
    $("vc-info").innerHTML = "<h4>Matching M</h4><p>" + (M.length ? M.map(function (x) { return NAMES[E[x][0]] + "–" + NAMES[E[x][1]]; }).join(", ") : "<span class='muted'>empty</span>") + "</p>" +
      "<h4>Our cover (ends of M)</h4><p>" + setList(cover) + "</p>" +
      (vc.showOpt ? "<h4>An optimal cover</h4><p>" + setList(vc.opt.set) + " <span class='muted'>(" + vc.opt.size + " nodes, found by trying all " + Math.pow(2, n) + " subsets)</span></p>" : "") +
      (last ? "<div class='verdict ok'>Valid cover: " + (A.isCover(E, vc.res.inCover) ? "every edge has an end in it ✓" : "problem!") + "</div>" : "") +
      "<p class='small-text muted'>Edit mode: " + (vc.edit ? "tap one node, then another, to add or remove the edge between them." : "off.") + "</p>";
  }
  vcPre.addEventListener("change", function () { vcLoad(vcPre.value); });
  $("vc-new").addEventListener("click", function () { vcLoad("rand"); });
  $("vc-ord").addEventListener("change", function () { if ($("vc-ord").value === "shuffled") vc.shuffleSeed = V.newSeed(); vcRebuild(); });
  $("vc-edit").addEventListener("click", function () {
    vc.edit = !vc.edit; vc.sel = -1; this.setAttribute("aria-pressed", vc.edit); this.textContent = vc.edit ? "✏ Editing: on" : "✏ Edit edges";
    $("vc-hint").textContent = vc.edit ? "tap two nodes to add or remove an edge" : "drag nodes to rearrange";
    vcStep(vcPlayer.steps[vcPlayer.i], vcPlayer.i);
  });
  $("vc-opt").addEventListener("click", function () {
    vc.showOpt = !vc.showOpt; this.setAttribute("aria-pressed", vc.showOpt); this.textContent = vc.showOpt ? "Hide the optimal cover" : "Show an optimal cover";
    vcStep(vcPlayer.steps[vcPlayer.i], vcPlayer.i);
  });

  /* ================================================================ 2. LOAD BALANCING */
  var LW = 560;
  var LPRE = [
    { id: "badlist", name: "List scheduling at its worst (m = 3)", jobs: [1, 1, 1, 1, 1, 1, 3], m: 3, algo: "list",
      desc: "Six short jobs and then one long job of length 3 (the lecture’s tight example, slide 10). List scheduling spreads the short jobs evenly (2 on each machine) and the long job lands on top: makespan 5. The optimum puts the long job alone: makespan 3. Ratio 5/3 = 2 − 1/m." },
    { id: "lptfix", name: "Same jobs, LPT", jobs: [1, 1, 1, 1, 1, 1, 3], m: 3, algo: "lpt", desc: "The same jobs, but LPT places the long job first. Now LPT is optimal." },
    { id: "lpttight", name: "LPT worst case (m = 3)", jobs: [5, 5, 4, 4, 3, 3, 3], m: 3, algo: "lpt",
      desc: "Jobs 5, 5, 4, 4, 3, 3, 3 on three machines. LPT ends with makespan 11, but 9 is possible (5+4, 5+4, 3+3+3). Ratio 11/9 = 4/3 − 1/(3m), the worst case Graham proved for LPT." },
    { id: "lecture", name: "A small mixed example", jobs: [7, 6, 5, 4, 3, 3, 2, 2], m: 3, algo: "list", desc: "Eight jobs in decreasing order on three machines. Compare list scheduling with the optimum." },
    { id: "rand", name: "Random jobs", random: true, desc: "Random job times. Press “New random jobs” to try another instance." },
    { id: "custom", name: "My own jobs", jobs: [8, 3, 6, 2, 9, 4], m: 2, algo: "list", desc: "Type your own job times (whole numbers 1 to 99, at most 14 jobs) and the number of machines, then press Apply." }
  ];
  var lb = { jobs: [], m: 3, algo: "list", res: null, L: null, P: null, O: null, lb: null, dom: 1 };
  var lbPlayer = new V.Player($("lb-player"), lbStep);
  var lbPre = $("lb-pre");
  LPRE.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name; lbPre.appendChild(o); });

  function lbLoad(id) {
    var p = LPRE.filter(function (q) { return q.id === id; })[0];
    $("lb-desc").textContent = p.desc; $("lb-new").hidden = !p.random;
    if (p.random) {
      var r = V.rng(V.newSeed()), n = 7 + r.int(5), js = [];
      for (var i = 0; i < n; i++) js.push(1 + r.int(20));
      lb.jobs = js; lb.m = 3; lb.algo = "list";
    } else { lb.jobs = p.jobs.slice(); lb.m = p.m; lb.algo = p.algo; }
    $("lb-jobs").value = lb.jobs.join(", "); $("lb-m").value = lb.m; $("lb-algo").value = lb.algo;
    lbRebuild();
  }
  function lbApply() {
    var js = $("lb-jobs").value.split(/[\s,;]+/).filter(Boolean).map(Number), m = +$("lb-m").value;
    var bad = js.length < 2 || js.length > 14 || js.some(function (x) { return !(x >= 1 && x <= 99 && Math.floor(x) === x); }) || !(m >= 2 && m <= 5);
    if (bad) { $("lb-desc").textContent = "Please enter between 2 and 14 whole numbers from 1 to 99, and 2 to 5 machines."; return; }
    lb.jobs = js; lb.m = m; lb.algo = $("lb-algo").value; lbRebuild();
  }
  function lbRebuild() {
    var jobs = lb.jobs, m = lb.m;
    lb.L = A.listSchedule(jobs, m); lb.P = A.lpt(jobs, m); lb.O = A.optMakespan(jobs, m); lb.lb = A.lowerBounds(jobs, m);
    lb.res = lb.algo === "lpt" ? lb.P : lb.L;
    lb.dom = Math.max(lb.L.makespan, lb.P.makespan, 2 * lb.O.makespan, lb.lb.avg) * 1.03;
    var steps = [{ k: 0 }]; lb.res.steps.forEach(function (s, i) { s.k = i + 1; steps.push(s); });
    lbPlayer.load(steps);
    drawMachines($("lb-opt"), lbLists(lb.O.assign, null), { lines: [{ v: lb.lb.avg, cls: "avg", t: "average" }, { v: lb.O.makespan, cls: "opt", t: "OPT = " + lb.O.makespan }] });
    lbScore();
  }
  function lbLists(assign, upTo) { // jobs per machine in the order they were placed
    var lists = [], k; for (k = 0; k < lb.m; k++) lists.push([]);
    var ord = lb.res.order;
    if (upTo === null) { lb.L.order.forEach(function (j) { lists[assign[j]].push(j); }); lists = lists.map(function (l) { return l.slice().sort(function (a, b) { return lb.jobs[b] - lb.jobs[a]; }); }); }
    else for (k = 0; k < upTo; k++) lists[assign[ord[k]]].push(ord[k]);
    return lists;
  }
  function drawMachines(el, lists, o) {
    var m = lists.length, rowH = 36, top = 40, H = top + m * rowH + 14, left = 34, right = LW - 8, dom = lb.dom;
    el.setAttribute("viewBox", "0 0 " + LW + " " + H); el.innerHTML = "";
    function X(v) { return left + (right - left) * v / dom; }
    var k;
    for (k = 0; k < m; k++) {
      svg("rect", { x: left, y: top + k * rowH, width: right - left, height: rowH - 6, rx: 5, "class": "mb-lane" }, el);
      svg("text", { x: 4, y: top + k * rowH + 20, "class": "mb-lab" }, el).textContent = "M" + (k + 1);
    }
    lists.forEach(function (list, k) {
      var x = 0;
      list.forEach(function (j) {
        var t = lb.jobs[j], cls = "mb-job" + (o.cur === j ? " cur" : "") + (o.last === j ? " last" : "");
        var r = svg("rect", { x: X(x), y: top + k * rowH + 1, width: Math.max(1, X(x + t) - X(x)), height: rowH - 8, rx: 4, fill: hue(j), "class": cls }, el);
        svg("title", null, r).textContent = "job " + (j + 1) + ", time " + t;
        if (X(x + t) - X(x) > 16) { var tx = svg("text", { x: (X(x) + X(x + t)) / 2, y: top + k * rowH + 19, "text-anchor": "middle", "class": "mb-jt" }, el); tx.textContent = t; }
        x += t;
      });
    });
    (o.lines || []).forEach(function (ln, i) {
      var x = X(ln.v);
      svg("line", { x1: x, y1: top - 8, x2: x, y2: top + m * rowH - 4, "class": "mb-line " + ln.cls }, el);
      var tx = svg("text", { x: x, y: 12 + (i % 2) * 13, "text-anchor": x > right - 90 ? "end" : "middle", "class": "mb-lt " + ln.cls }, el);
      tx.textContent = ln.t;
    });
  }
  function lbStep(s) {
    var i = s.k, n = lb.jobs.length, res = lb.res, m = lb.m, last = i === n;
    var assign = [], q;
    for (q = 0; q < i; q++) assign[res.order[q]] = res.steps[q].machine;
    var lists = lbLists(assign, i);
    var loads = i === 0 ? new Array(m).fill(0) : s.loads, mk = Math.max.apply(null, loads);
    var bn = last ? A.bottleneck(res) : null;
    var bound = lb.algo === "lpt" ? (4 / 3 - 1 / (3 * m)) * lb.O.makespan : 2 * lb.O.makespan;
    var lines = [{ v: lb.lb.avg, cls: "avg", t: "average " + fmt(lb.lb.avg, 1) }, { v: lb.O.makespan, cls: "opt", t: "OPT " + lb.O.makespan },
      { v: bound, cls: "bound", t: (lb.algo === "lpt" ? "(4/3 − 1/3m)·OPT = " : "2·OPT = ") + fmt(bound, 1) }];
    if (i > 0) lines.push({ v: mk, cls: "mk", t: "makespan " + mk });
    drawMachines($("lb-svg"), lists, { cur: i > 0 ? s.job : -1, last: last ? bn.job : -1, lines: lines });
    $("lb-chips").innerHTML = "<span>Order:</span>" + res.order.map(function (j, p) {
      return '<span class="chip' + (p < i ? " done" : "") + (p === i - 1 ? " cur" : "") + '" style="background:' + hue(j) + '" title="job ' + (j + 1) + '">' + lb.jobs[j] + "</span>";
    }).join("");
    var msg, kind = "";
    var name = lb.algo === "lpt" ? "LPT" : "List scheduling";
    if (i === 0) msg = (lb.algo === "lpt" ? "LPT first sorts the jobs from longest to shortest." : "List scheduling takes the jobs in the order given.") + " Each job goes to the machine with the <b>smallest load so far</b>. Press <b>Step</b>.";
    else {
      var b = s.before, mach = s.machine;
      msg = "Job " + (s.job + 1) + " has time <b>" + lb.jobs[s.job] + "</b>. Loads before: [" + b.join(", ") + "]. The smallest is " + b[mach] + " on machine M" + (mach + 1) + ", so it goes there: new load " + s.loads[mach] + ".";
      kind = "k-find";
    }
    if (last) {
      kind = "k-done";
      var t = lb.jobs[bn.job], ratio = res.makespan / lb.O.makespan;
      msg += " <br><b>Done.</b> Makespan " + res.makespan + " on M" + (bn.machine + 1) + ", optimum " + lb.O.makespan + ", ratio " + fmt(ratio, 3) + ".";
      if (lb.algo === "list") msg += " Why ≤ 2: the last job there (time " + t + ", outlined) was placed on the least loaded machine, so before it every machine had load ≥ " + (res.makespan - t) + ". Hence " + (res.makespan - t) + " ≤ average = " + fmt(lb.lb.avg, 1) + " ≤ OPT, and " + t + " ≤ longest job ≤ OPT. Add: " + res.makespan + " ≤ 2·OPT.";
      else msg += " LPT’s guarantee comes from the same argument plus one extra fact: if there are more jobs than machines, OPT ≥ 2·t<sub>m+1</sub> (two of the first m+1 jobs share a machine)" + (lb.jobs.length > m ? " = " + lb.lb.twoSmall : "") + ".";
    }
    var nr = $("lb-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    var ratioNow = i === 0 ? null : mk / lb.O.makespan;
    V.counters($("lb-cnt"), [["Jobs placed", i + " / " + n], ["Current makespan", i === 0 ? 0 : mk], ["Average load", fmt(lb.lb.avg, 1)], ["Optimum (brute force)", lb.O.makespan, "good"],
      ["Ratio to OPT", ratioNow === null ? "–" : fmt(ratioNow, 3), last ? (res.makespan <= bound + 1e-9 ? "good" : "bad") : ""], ["Guarantee", fmt(bound / lb.O.makespan, 3) + " × OPT"]]);
  }
  function lbScore() {
    var O = lb.O.makespan, m = lb.m;
    function row(name, mk, g, gtxt) { var r = mk / O; return "<tr><td><b>" + name + "</b></td><td class='num'>" + mk + "</td><td class='num'>" + fmt(r, 3) + "</td><td class='num'>" + gtxt + "</td><td class='num " + (r <= g + 1e-9 ? "tag-ok" : "tag-bad") + "'>" + (r <= g + 1e-9 ? "✓ within" : "✗ above") + "</td></tr>"; }
    $("lb-score").innerHTML = "<thead><tr><th>Algorithm on these jobs</th><th class='num'>Makespan</th><th class='num'>Ratio to OPT</th><th class='num'>Guarantee</th><th class='num'>Check</th></tr></thead><tbody>" +
      row("List scheduling (given order)", lb.L.makespan, 2 - 1 / m, fmt(2 - 1 / m, 3) + " (= 2 − 1/m)") + row("LPT", lb.P.makespan, 4 / 3 - 1 / (3 * m), fmt(4 / 3 - 1 / (3 * m), 3) + " (= 4/3 − 1/3m)") +
      "<tr><td><b>Optimal</b> (branch and bound)</td><td class='num'>" + O + "</td><td class='num'>1.000</td><td class='num'>–</td><td class='num'></td></tr></tbody>";
  }
  lbPre.addEventListener("change", function () { lbLoad(lbPre.value); });
  $("lb-new").addEventListener("click", function () { lbLoad("rand"); });
  $("lb-apply").addEventListener("click", function () { lbApply(); });
  $("lb-algo").addEventListener("change", function () { lb.algo = $("lb-algo").value; lbRebuild(); });
  [$("lb-jobs"), $("lb-m")].forEach(function (el) { el.addEventListener("keydown", function (e) { if (e.key === "Enter") lbApply(); }); });

  /* ================================================================ 3. K-CENTER */
  var KPRE = [
    { id: "clusters", name: "Three clusters (k = 3)", k: 3, desc: "Sites in three natural groups. Greedy jumps from group to group because the farthest site is always in a group with no center yet.",
      pts: [[90, 80], [120, 60], [70, 120], [130, 110], [100, 100], [300, 70], [330, 100], [280, 110], [320, 60], [310, 130], [180, 270], [220, 300], [150, 300], [210, 250], [250, 280]] },
    { id: "tight", name: "Greedy at its worst (k = 2, ratio 2)", k: 2, first: 0, desc: "Eight sites where the farthest-point rule, started at the first site, gets a radius exactly twice the optimum. Compare with the dashed green optimum.",
      pts: [[160, 210], [210, 60], [160, 50], [140, 50], [100, 240], [280, 70], [130, 210], [220, 220]] },
    { id: "ring", name: "Ring of sites (k = 4)", k: 4, desc: "Twelve sites on a ring plus one in the middle. The optimum may use the middle site.",
      pts: (function () { var p = [[300, 180]]; for (var i = 0; i < 12; i++) { var a = 2 * Math.PI * i / 12; p.push([Math.round(300 + 140 * Math.cos(a)), Math.round(180 + 130 * Math.sin(a))]); } return p; })() },
    { id: "rand", name: "Random sites", random: true, k: 3, desc: "Random sites. Press “New random sites” for another set, or click to add your own." },
    { id: "own", name: "Start empty (add your own)", k: 2, desc: "Click in the plane to add at least two sites.", pts: [[100, 100], [500, 260], [300, 180]] }
  ];
  var kc = { pts: [], k: 3, first: 0, res: null, opt: null, showOpt: false, rm: false };
  var kcPlayer = new V.Player($("kc-player"), kcStep);
  var kcSvg = $("kc-svg"), kcPre = $("kc-pre"), KMAX = 24;
  KPRE.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name; kcPre.appendChild(o); });
  var kcBg = svg("rect", { x: 0, y: 0, width: 600, height: 360, rx: 10, "class": "kc-bg" }, kcSvg);
  var kcGRing = svg("g", null, kcSvg), kcGOpt = svg("g", null, kcSvg), kcGLink = svg("g", null, kcSvg), kcGPts = svg("g", null, kcSvg);
  kcBg.addEventListener("click", function (ev) {
    if (kc.rm || kc.pts.length >= KMAX) return;
    var p = V.svgPoint(kcSvg, ev);
    kc.pts.push({ x: Math.round(Math.max(10, Math.min(590, p.x))), y: Math.round(Math.max(10, Math.min(350, p.y))) });
    kcRebuild(true);
  });

  function kcLoad(id) {
    var p = KPRE.filter(function (q) { return q.id === id; })[0];
    $("kc-desc").textContent = p.desc; $("kc-new").hidden = !p.random;
    if (p.random) { var r = V.rng(V.newSeed()), n = 12 + r.int(8); kc.pts = []; for (var i = 0; i < n; i++) kc.pts.push({ x: 30 + r.int(540), y: 30 + r.int(300) }); }
    else kc.pts = p.pts.map(function (q) { return { x: q[0], y: q[1] }; });
    kc.k = p.k; kc.first = p.first || 0; $("kc-k").value = kc.k;
    kcRebuild(true);
  }
  function kcRebuild(structure) {
    var n = kc.pts.length;
    kc.k = Math.max(1, Math.min(6, Math.min(+$("kc-k").value || 1, n)));
    if (kc.first >= n) kc.first = 0;
    kc.res = A.kcenterGreedy(kc.pts, kc.k, kc.first);
    kc.opt = n >= 1 ? A.kcenterBrute(kc.pts, kc.k) : { radius: 0, centers: [] };
    if (structure) kcBuild();
    var steps = kc.res.steps.map(function (s, i) { return { i: i, s: s }; });
    if (structure || steps.length !== kcPlayer.steps.length) kcPlayer.load(steps);
    else { kcPlayer.steps = steps; kcStep(steps[kcPlayer.i]); }
  }
  var kcEls = [];
  function kcBuild() {
    kcGPts.innerHTML = ""; kcEls = [];
    kc.pts.forEach(function (p, i) {
      var g = svg("g", { "class": "kc-pt", tabindex: 0, role: "button", "aria-label": "Site " + (i + 1) + ". Drag to move, Shift plus Enter to remove." }, kcGPts);
      var c = svg("circle", { r: 7 }, g), sq = svg("rect", { x: -13, y: -13, width: 26, height: 26, rx: 5 }, g);
      var t = svg("text", { "class": "kc-lab", x: 10, y: -8 }, g); t.textContent = i + 1;
      g.style.cursor = "grab";
      V.draggable(kcSvg, g, function (x, y) { p.x = Math.max(8, Math.min(592, x)); p.y = Math.max(8, Math.min(352, y)); kcRebuild(false); },
        function (ev) { if (kc.rm || ev.shiftKey) { if (kc.pts.length > 2) { kc.pts.splice(i, 1); kcRebuild(true); } } });
      kcEls.push({ g: g, c: c, sq: sq, t: t });
    });
  }
  function kcStep(st) {
    var s = st.s, i = st.i, n = kc.pts.length, last = i === kc.res.steps.length - 1;
    var centers = s.centers, r = s.radius, P = kc.pts;
    kcGRing.innerHTML = ""; kcGLink.innerHTML = ""; kcGOpt.innerHTML = "";
    centers.forEach(function (c, ci) {
      svg("circle", { cx: P[c].x, cy: P[c].y, r: r, fill: hue(ci), stroke: hue(ci), "class": "kc-ring" }, kcGRing);
    });
    if (kc.showOpt) kc.opt.centers.forEach(function (c) { svg("circle", { cx: P[c].x, cy: P[c].y, r: kc.opt.radius, "class": "kc-opt" }, kcGOpt); });
    P.forEach(function (p, j) {
      var o = kcEls[j], ci = centers.indexOf(s.assign[j]);
      var isC = centers.indexOf(j) >= 0;
      o.g.setAttribute("transform", "translate(" + p.x + " " + p.y + ")");
      o.c.setAttribute("fill", hue(ci)); o.c.setAttribute("r", isC ? 11 : 7);
      o.g.setAttribute("class", "kc-pt" + (isC ? " ctr" : "") + (j === s.farthest && !last ? " far" : "") + (j === s.farthest && last ? " far" : "") + (kc.showOpt && kc.opt.centers.indexOf(j) >= 0 ? " ocenter" : ""));
      o.sq.style.display = kc.showOpt && kc.opt.centers.indexOf(j) >= 0 ? "" : "none";
      o.t.textContent = isC ? "C" + (centers.indexOf(j) + 1) + " · " + (j + 1) : (j + 1);
      if (!isC) svg("line", { x1: p.x, y1: p.y, x2: P[s.assign[j]].x, y2: P[s.assign[j]].y, stroke: hue(ci), "class": "kc-link" }, kcGLink);
    });
    // radius segment from the farthest site to its center
    var f = s.farthest;
    svg("line", { x1: P[f].x, y1: P[f].y, x2: P[s.assign[f]].x, y2: P[s.assign[f]].y, "class": "kc-rad" }, kcGLink);
    var msg, kind = "k-find";
    var steps = kc.res.steps;
    if (i === 0) msg = "Pick any site as the first center: here site <b>" + (centers[0] + 1) + "</b>. The farthest site from it is site " + (f + 1) + ", at distance <b>" + fmt(r, 1) + "</b>. That distance is the current radius.";
    else msg = "Site <b>" + (centers[i] + 1) + "</b> was the farthest from the old centers (distance " + fmt(steps[i - 1].radius, 1) + "), so it becomes center C" + (i + 1) + ". The radius shrinks to <b>" + fmt(r, 1) + "</b>; now site " + (f + 1) + " is the farthest.";
    var ratio = r / kc.opt.radius;
    if (last) {
      kind = "k-done";
      msg += " <br><b>All " + kc.k + " centers chosen.</b> Radius r(C) = " + fmt(r, 1) + ". The optimum with centers at sites is r(C*) = " + fmt(kc.opt.radius, 1) + " (brute force over all " + binom(n, kc.k) + " choices). Ratio " + fmt(ratio, 3) + (ratio <= 2 + 1e-9 ? " ≤ 2 ✓." : ".");
    }
    var nr = $("kc-narr"); nr.className = "narr " + kind; nr.innerHTML = msg;
    V.counters($("kc-cnt"), [["Centers", (i + 1) + " / " + kc.k], ["Radius r(C)", fmt(r, 1)], ["Optimal radius r(C*)", fmt(kc.opt.radius, 1), "good"], ["Ratio r(C) / r(C*)", fmt(ratio, 3), last ? (ratio <= 2 + 1e-9 ? "good" : "bad") : ""], ["Sites", n]]);
    $("kc-info").innerHTML = "<h4>Radius after each center</h4><p>" + steps.map(function (x, q) { return "r<sub>" + (q + 1) + "</sub> = " + fmt(x.radius, 1); }).join("<br>") + "</p>" +
      "<p class='small-text muted'>The radius never goes up: more centers can only help.</p><h4>Why at most 2 × optimal?</h4>" +
      "<p class='small-text'>Suppose the final radius r(C) were bigger than 2r*. Every center greedy chose was farther than r(C) from all earlier ones, and so is the final farthest site. That gives k + 1 sites that are pairwise more than 2r* apart. But the optimal solution has only k circles of radius r*, so two of these sites sit in the same circle and are at most 2r* apart. Contradiction.</p>";
  }
  function binom(n, k) { var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  kcPre.addEventListener("change", function () { kcLoad(kcPre.value); });
  $("kc-new").addEventListener("click", function () { kcLoad("rand"); });
  $("kc-k").addEventListener("change", function () { kcRebuild(true); });
  $("kc-first").addEventListener("click", function () { kc.first = (kc.first + 1) % kc.pts.length; kcRebuild(true); });
  $("kc-rm").addEventListener("click", function () { kc.rm = !kc.rm; this.setAttribute("aria-pressed", kc.rm); this.textContent = "Remove mode: " + (kc.rm ? "on (tap a site to delete it)" : "off"); });
  $("kc-opt").addEventListener("click", function () {
    kc.showOpt = !kc.showOpt; this.setAttribute("aria-pressed", kc.showOpt); this.textContent = kc.showOpt ? "Hide the optimal centers" : "Show the optimal centers";
    kcStep(kcPlayer.steps[kcPlayer.i]);
  });

  /* start */
  vcPre.value = "path"; lbPre.value = "badlist"; kcPre.value = "clusters";
  vcLoad("path"); lbLoad("badlist"); kcLoad("clusters");
})();
