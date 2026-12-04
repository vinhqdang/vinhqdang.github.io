/* Dynamic Programming I: weighted intervals, memoisation, knapsack, pseudo-polynomial time, segmented least squares. */
(function () {
  "use strict";
  var A = window.DPAlgo, V = window.DPViz, $ = V.$, svg = V.svg, esc = V.esc, num = V.num, counters = V.counters, narrate = V.narrate;
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function fmtBig(x) {
    if (x < 1e6) return String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e);
    return m.toFixed(2) + " × 10" + sup(e);
  }
  function sup(e) { var m = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" }; return String(e).split("").map(function (c) { return m[c]; }).join(""); }
  function humanTime(sec) {
    if (sec < 1e-3) return "under a millisecond";
    if (sec < 1) return Math.round(sec * 1000) + " ms";
    if (sec < 60) return sec.toFixed(1) + " seconds";
    if (sec < 3600) return (sec / 60).toFixed(1) + " minutes";
    if (sec < 86400) return (sec / 3600).toFixed(1) + " hours";
    if (sec < 86400 * 365) return (sec / 86400).toFixed(1) + " days";
    var y = sec / (86400 * 365);
    if (y < 1e6) return fmtBig(y) + " years";
    return fmtBig(y) + " years";
  }

  /* ===================================================================== intervals */
  var TMAX = 12, X0 = 24, SC = 55, ROWH = 30;
  var jobs = [], nextId = 1, selId = null, frozen = null, focusId = null, curPre = null;
  var IPRE = [
    { id: "slide", name: "Lecture example (slide 9)", desc: "The eight intervals of slide 9, so p(8) = 1, p(7) = 3 and p(2) = 0. The slide does not give weights on this page; the weights here are my own.", jobs: [[1, 4, 2], [3, 5, 4], [0, 6, 4], [4, 7, 7], [3, 8, 2], [5, 9, 1], [6, 10, 7], [4, 11, 3]] },
    { id: "greedy", name: "Greedy trap", desc: "One heavy job (weight 10) blocks two jobs of weight 6 that together are worth more. A rule that always grabs the heaviest compatible job gets 17; the best answer is 20.", jobs: [[0, 3, 6], [3, 6, 6], [0, 6, 10], [6, 9, 5], [6, 12, 7], [9, 12, 3]] },
    { id: "fib", name: "Fibonacci trap", desc: "Job j is [j, j+2], so p(j) = j − 2. The plain recursion calls OPT(j−1) and OPT(j−2) every time, exactly like the Fibonacci numbers: the number of calls explodes while there are only n + 1 different sub-problems.", jobs: [[1, 3, 3], [2, 4, 2], [3, 5, 5], [4, 6, 4], [5, 7, 6], [6, 8, 2], [7, 9, 7], [8, 10, 5], [9, 11, 3], [10, 12, 6]] },
    { id: "disjoint", name: "All jobs compatible", desc: "Six jobs that never overlap: every p(j) = j − 1, so the best answer takes everything.", jobs: [[0, 2, 3], [2, 4, 5], [4, 6, 2], [6, 8, 6], [8, 10, 4], [10, 12, 7]] },
    { id: "rand", name: "Random jobs", desc: "Random jobs; press the dice button for another set.", jobs: null }
  ];
  function setJobs(list) {
    jobs = list.map(function (q) { return { s: q[0], f: q[1], w: q[2], id: nextId++ }; });
    selId = null; frozen = null;
  }
  function randomJobs() {
    var n = rint(6, 9), out = [];
    for (var k = 0; k < n; k++) { var s = rint(0, 9), f = Math.min(TMAX, s + rint(2, 5)); out.push([s, f, rint(1, 9)]); }
    return out;
  }
  function byId(id) { for (var i = 0; i < jobs.length; i++) if (jobs[i].id === id) return jobs[i]; return null; }
  var S = null; // derived: sorted, p, tab, rank
  function derive() {
    var sorted = A.sortIntervals(jobs), p = A.computeP(sorted), tab = A.wisTable(sorted, p), rank = {};
    sorted.forEach(function (q, k) { rank[q.id] = k + 1; });
    S = { sorted: sorted, p: p, tab: tab, rank: rank, n: sorted.length, trace: A.wisTrace(tab, p) };
    if (selId === null || !byId(selId)) selId = sorted.length ? sorted[sorted.length - 1].id : null;
  }

  /* Draw a set of jobs. o: rows (ids in row order), drag, selId, cls(id, j) -> extra class, showPtr (bool), onSelect(id) */
  function drawIntervals(el, o) {
    var rows = o.rows, n = rows.length, top = 8, H = top + Math.max(n, 1) * ROWH + 30, t;
    el.setAttribute("viewBox", "0 0 700 " + H); el.innerHTML = "";
    var gGrid = svg("g", { "class": "iv-grid" }, el), gAx = svg("g", { "class": "iv-axis" }, el);
    for (t = 0; t <= TMAX; t++) {
      svg("line", { x1: X0 + t * SC, x2: X0 + t * SC, y1: top, y2: top + n * ROWH }, gGrid);
      var tx = svg("text", { x: X0 + t * SC, y: top + n * ROWH + 18 }, gAx); tx.textContent = t;
    }
    var rowOf = {}; rows.forEach(function (id, r) { rowOf[id] = r; });
    var sel = o.selId !== undefined ? byId(o.selId) : null, selJ = sel ? S.rank[sel.id] : 0;
    if (sel && o.showPtr) svg("line", { x1: X0 + sel.s * SC, x2: X0 + sel.s * SC, y1: top, y2: top + n * ROWH, "class": "iv-line" }, el);
    rows.forEach(function (id, r) {
      var q = byId(id), j = S.rank[id], y = top + r * ROWH + 4, x = X0 + q.s * SC, w = (q.f - q.s) * SC;
      var cls = "iv-bar" + (o.drag ? " drag" : "");
      if (sel && o.showPtr) {
        if (id === sel.id) cls += " sel";
        else if (q.f <= sel.s) { cls += " comp"; if (j === S.p[selJ]) cls += " pj"; }
        else cls += " dim";
      }
      if (o.cls) cls += " " + (o.cls(id, j) || "");
      var g = svg("g", { "class": cls, "data-id": id, tabindex: o.drag ? 0 : -1, role: o.drag ? "button" : "img",
        "aria-label": "Job " + j + ", from " + q.s + " to " + q.f + ", weight " + q.w + (o.drag ? ". Arrow keys move it, shift and arrows resize it." : "") }, el);
      var title = svg("title", null, g); title.textContent = "Job " + j + ": [" + q.s + ", " + q.f + "], weight " + q.w + ", p(" + j + ") = " + S.p[j];
      svg("rect", { "class": "body", x: x, y: y, width: w, height: 22, rx: 6 }, g);
      var tl = svg("text", { "class": "lab", x: x + w / 2, y: y + 15, "text-anchor": "middle" }, g);
      tl.textContent = w >= 3.2 * SC ? "job " + j + " · weight " + q.w : (w >= 1.9 * SC ? j + " · w=" + q.w : (w >= SC ? j + "·" + q.w : String(j)));
      if (o.drag) {
        var hl = svg("rect", { "class": "handle", x: x - 3, y: y, width: 10, height: 22, "data-h": "L" }, g);
        var hr = svg("rect", { "class": "handle", x: x + w - 7, y: y, width: 10, height: 22, "data-h": "R" }, g);
      }
    });
    if (sel && o.showPtr && S.p[selJ] > 0) {
      var pj = S.sorted[S.p[selJ] - 1], r1 = rowOf[sel.id], r2 = rowOf[pj.id];
      var xa = X0 + sel.s * SC, ya = top + r1 * ROWH + 15, xb = X0 + pj.f * SC, yb = top + r2 * ROWH + 15;
      var ptr = svg("path", { "class": "iv-ptr", d: "M" + xa + "," + ya + " C" + (xa - 18) + "," + ya + " " + (xb + 18) + "," + yb + " " + xb + "," + yb, "marker-end": "none" }, el);
      svg("circle", { cx: xb, cy: yb, r: 4.5, fill: "var(--lvl)" }, el);
      var pt = svg("text", { "class": "iv-ptr-t", x: Math.min(xa, xb) - 6, y: (ya + yb) / 2 + 4, "text-anchor": "end" }, el);
      pt.textContent = "p(" + selJ + ") = " + S.p[selJ];
    } else if (sel && o.showPtr) {
      var pz = svg("text", { "class": "iv-ptr-t", x: X0 + sel.s * SC - 6, y: top + rowOf[sel.id] * ROWH + 19, "text-anchor": "end" }, el);
      pz.textContent = "p(" + selJ + ") = 0";
    }
    return el;
  }

  var ivSvg = $("iv-svg"), drag = null;
  function ivRows() { return frozen || S.sorted.map(function (q) { return q.id; }); }
  function drawSection1() {
    drawIntervals(ivSvg, { rows: ivRows(), drag: true, selId: selId, showPtr: true });
    bindBars();
    var j = S.rank[selId], q = byId(selId), pj = S.p[j];
    var comp = S.sorted.filter(function (o, k) { return o.f <= q.s; }).map(function (o) { return S.rank[o.id]; });
    var h = "<b>Job " + j + "</b> runs from " + q.s + " to " + q.f + " and has weight " + q.w + ". ";
    if (comp.length === 0) h += "No job ends before it starts, so <b>p(" + j + ") = 0</b>: job " + j + " conflicts with every job before it.";
    else h += "Jobs that end before it starts (compatible): " + comp.join(", ") + ". The one with the largest index is job <b>" + pj + "</b>, so <b>p(" + j + ") = " + pj + "</b>. Because we numbered the jobs by finish time, " + (pj === 1 ? "job 1 ends" : "all of jobs 1 … " + pj + " end") + " before job " + j + " starts" + (pj < j - 1 ? ", and every job strictly between " + pj + " and " + j + " overlaps it." : ".");
    narrate($("iv-narr"), "find", h);
    var n = S.n, bf = n <= 14 ? A.wisBrute(S.sorted).value : null;
    counters($("iv-cnt"), [["Jobs n", n], ["Best total weight OPT(n)", S.tab.M[n]], ["Brute force looks at", n <= 20 ? Math.pow(2, n) + " subsets" : "2^" + n + " subsets"],
      ["Brute-force check", bf === null ? "skipped" : (bf === S.tab.M[n] ? "✓ same" : "✗ differs"), bf === S.tab.M[n] ? "good" : "bad"]]);
  }
  function drawIvTable() {
    var h = "<thead><tr><th>j</th><th>start</th><th>finish</th><th>weight</th><th class='num'>p(j)</th><th></th></tr></thead><tbody>";
    S.sorted.forEach(function (q, k) {
      var j = k + 1;
      h += '<tr class="pickrow' + (q.id === selId ? " sel" : "") + '" data-id="' + q.id + '"><td><b>' + j + "</b></td>" +
        '<td><input class="num" type="number" min="0" max="' + (TMAX - 1) + '" value="' + q.s + '" data-id="' + q.id + '" data-k="s" aria-label="Start of job ' + j + '" /></td>' +
        '<td><input class="num" type="number" min="1" max="' + TMAX + '" value="' + q.f + '" data-id="' + q.id + '" data-k="f" aria-label="Finish of job ' + j + '" /></td>' +
        '<td><input class="num" type="number" min="1" max="99" value="' + q.w + '" data-id="' + q.id + '" data-k="w" aria-label="Weight of job ' + j + '" /></td>' +
        '<td class="num">' + S.p[j] + '</td><td><button class="del" type="button" data-del="' + q.id + '" aria-label="Delete job ' + j + '">✕</button></td></tr>';
    });
    $("iv-tab").innerHTML = h + "</tbody>";
    $("iv-add").disabled = jobs.length >= 12;
  }
  $("iv-tab").addEventListener("change", function (ev) {
    var t = ev.target; if (t.tagName !== "INPUT") return;
    var q = byId(+t.getAttribute("data-id")), k = t.getAttribute("data-k"), v = Math.round(+t.value);
    if (!q || !isFinite(v)) { fullRefresh(); return; }
    if (k === "s") q.s = clamp(v, 0, q.f - 1);
    else if (k === "f") q.f = clamp(v, q.s + 1, TMAX);
    else q.w = clamp(v, 1, 99);
    fullRefresh();
  });
  $("iv-tab").addEventListener("click", function (ev) {
    var d = ev.target.getAttribute && ev.target.getAttribute("data-del");
    if (d) { if (jobs.length > 1) { jobs = jobs.filter(function (q) { return q.id !== +d; }); if (selId === +d) selId = null; fullRefresh(); } return; }
    if (ev.target.tagName === "INPUT") { selId = +ev.target.getAttribute("data-id"); return; }
    var tr = ev.target.closest && ev.target.closest("tr[data-id]");
    if (tr) { selId = +tr.getAttribute("data-id"); fullRefresh(); }
  });
  function bindBars() {
    [].forEach.call(ivSvg.querySelectorAll(".iv-bar"), function (g) {
      var id = +g.getAttribute("data-id");
      g.addEventListener("pointerdown", function (ev) {
        var q = byId(id), h = ev.target.getAttribute && ev.target.getAttribute("data-h");
        var pt = V.svgPoint(ivSvg, ev);
        drag = { id: id, mode: h === "L" ? "L" : (h === "R" ? "R" : "M"), t0: (pt.x - X0) / SC, s0: q.s, f0: q.f, moved: false };
        frozen = S.sorted.map(function (o) { return o.id; });
        try { ivSvg.setPointerCapture(ev.pointerId); } catch (e) {}
        if (selId !== id) { selId = id; }
        focusId = id; drawSection1();
        ev.preventDefault();
      });
      g.addEventListener("keydown", function (ev) {
        var q = byId(id), d = ev.key === "ArrowLeft" ? -1 : (ev.key === "ArrowRight" ? 1 : 0);
        if (!d) return;
        ev.preventDefault();
        if (ev.shiftKey) q.f = clamp(q.f + d, q.s + 1, TMAX);
        else { var len = q.f - q.s, s = clamp(q.s + d, 0, TMAX - len); q.s = s; q.f = s + len; }
        selId = id; focusId = id; fullRefresh();
      });
      g.addEventListener("focus", function () { if (selId !== id && !drag) { selId = id; focusId = id; drawSection1(); drawIvTable(); } });
    });
    if (focusId !== null) { var f = ivSvg.querySelector('.iv-bar[data-id="' + focusId + '"]'); if (f && !drag) f.focus({ preventScroll: true }); }
  }
  ivSvg.addEventListener("pointermove", function (ev) {
    if (!drag) return;
    var pt = V.svgPoint(ivSvg, ev), q = byId(drag.id), d = Math.round((pt.x - X0) / SC - drag.t0);
    var ns = q.s, nf = q.f;
    if (drag.mode === "M") { var len = drag.f0 - drag.s0; ns = clamp(drag.s0 + d, 0, TMAX - len); nf = ns + len; }
    else if (drag.mode === "L") { ns = clamp(drag.s0 + d, 0, drag.f0 - 1); }
    else { nf = clamp(drag.f0 + d, drag.s0 + 1, TMAX); }
    if (ns !== q.s || nf !== q.f) { q.s = ns; q.f = nf; drag.moved = true; derive(); drawSection1(); }
  });
  function endDrag() { if (!drag) return; drag = null; frozen = null; fullRefresh(); }
  ivSvg.addEventListener("pointerup", endDrag);
  ivSvg.addEventListener("pointercancel", endDrag);

  /* ---------------------------------------------------------------- section 2: tree */
  var trPlayer = new V.Player($("tr-player"), onTreeStep), T = null, trMode = "plain";
  function layoutTree(t) {
    var dx = 34, dy = 56, leaf = 0, maxD = 0;
    function pos(i) {
      var nd = t.nodes[i]; maxD = Math.max(maxD, nd.depth);
      if (!nd.kids.length) { nd.x = 26 + leaf * dx; leaf++; }
      else { nd.kids.forEach(pos); nd.x = (t.nodes[nd.kids[0]].x + t.nodes[nd.kids[nd.kids.length - 1]].x) / 2; }
      nd.y = 26 + nd.depth * dy;
    }
    pos(0);
    t.w = 26 * 2 + Math.max(0, leaf - 1) * dx; t.h = 26 + maxD * dy + 40;
  }
  function buildTree() {
    T = A.wisTree(S.sorted, S.p, S.tab, trMode === "memo", 90);
    layoutTree(T);
    var el = $("tr-svg"); el.setAttribute("viewBox", "0 0 " + T.w + " " + T.h); el.style.width = T.w + "px"; el.style.minWidth = "100%";
    el.innerHTML = "";
    var ge = svg("g", null, el), gn = svg("g", null, el);
    T.edgeEls = []; T.nodeEls = [];
    T.nodes.forEach(function (nd) {
      if (nd.parent < 0) { T.edgeEls.push(null); return; }
      var pa = T.nodes[nd.parent];
      T.edgeEls.push(svg("line", { "class": "tr-e " + nd.side, x1: pa.x, y1: pa.y + 13, x2: nd.x, y2: nd.y - 13 }, ge));
    });
    T.nodes.forEach(function (nd) {
      var g = svg("g", { "class": "tr-n" }, gn);
      var tt = svg("title", null, g); tt.textContent = "OPT(" + nd.j + ")";
      svg("circle", { cx: nd.x, cy: nd.y, r: 13 }, g);
      var t1 = svg("text", { "class": "j", x: nd.x, y: nd.y }, g); t1.textContent = nd.j;
      var t2 = svg("text", { "class": "v", x: nd.x, y: nd.y + 27 }, g);
      T.nodeEls.push({ g: g, v: t2 });
    });
    $("tr-hint").textContent = trMode === "plain" ? "label j means “compute OPT(j)”" : "each OPT(j) is computed at most once";
    var steps = [{ k: 0 }]; for (var i = 1; i <= T.steps.length; i++) steps.push({ k: i });
    trPlayer.load(steps);
  }
  function onTreeStep(st) {
    var k = st.k, last = k > 0 ? T.steps[k - 1] : null, calls = 0, stack = [];
    T.nodes.forEach(function (nd, i) {
      var e = T.nodeEls[i], entered = nd.enter < k, exited = nd.exit < k;
      var cls = "tr-n " + nd.kind + (nd.rep ? " rep" : "");
      if (!entered) cls += " future"; else if (exited) cls += " done"; else cls += " stack";
      if (last && last.node === i) cls += " active";
      e.g.setAttribute("class", cls);
      e.v.textContent = exited && nd.kind !== "cut" ? nd.value : "";
      if (T.edgeEls[i]) T.edgeEls[i].setAttribute("class", "tr-e " + nd.side + (entered ? "" : " future"));
      if (entered) calls++;
    });
    var h = "", kind = "find";
    if (!last) h = "The call <b>OPT(" + S.n + ")</b> is where we start. Press <i>next</i> to follow the recursion: each call first asks for OPT(p(j)) (left, orange), then OPT(j−1) (right, purple).";
    else {
      var nd = T.nodes[last.node], j = nd.j, q = S.sorted[j - 1] || null;
      if (last.type === "enter") {
        if (nd.kind === "base") h = "<b>OPT(0) = 0</b>: with no jobs the best weight is 0.";
        else if (nd.kind === "hit") { h = "<b>OPT(" + j + ")</b> was already computed. The memo table says <b>" + nd.value + "</b>, so we return at once without recursing."; kind = "augment"; }
        else if (nd.kind === "cut") h = "OPT(" + j + ") would start another sub-tree here, which is not drawn to keep the picture readable. It returns " + nd.value + ".";
        else h = "Call <b>OPT(" + j + ")</b>. Job " + j + " (weight " + q.w + ") is either taken, which leaves OPT(p(" + j + ")) = OPT(" + S.p[j] + "), or skipped, which leaves OPT(" + (j - 1) + ").";
      } else {
        if (nd.kind === "base") h = "OPT(0) returns 0.";
        else if (nd.kind === "hit") h = "OPT(" + j + ") returns the remembered " + nd.value + ".";
        else if (nd.kind === "cut") h = "OPT(" + j + ") = " + nd.value + " (computed, not drawn).";
        else {
          var tk = q.w + S.tab.M[S.p[j]], sk = S.tab.M[j - 1];
          h = "Both branches are back. <b>OPT(" + j + ") = max(" + q.w + " + OPT(" + S.p[j] + "), OPT(" + (j - 1) + ")) = max(" + tk + ", " + sk + ") = " + nd.value + "</b>" + (tk >= sk ? " (take job " + j + ")" : " (skip job " + j + ")") + (trMode === "memo" ? ". Stored in the memo table." : ".");
          kind = "augment";
        }
      }
      if (nd.rep && trMode === "plain" && last.type === "enter" && nd.kind !== "base") h += " <span class='hl'>This sub-problem appears more than once in the tree.</span>";
    }
    narrate($("tr-narr"), kind, h);
    var plainTotal = A.wisCalls(S.p), memoT = trMode === "memo" ? T : A.wisTree(S.sorted, S.p, S.tab, true, 90);
    counters($("tr-cnt"), [["Calls so far", calls], ["Calls, plain recursion (whole tree)", fmtBig(plainTotal)], ["Calls, memoised", memoT.shown], ["Different sub-problems", S.n + 1]]);
    $("tr-hint").textContent = (trMode === "plain" ? "label j means “compute OPT(j)”" : "each OPT(j) is computed at most once") + (T.truncated ? " · tree cut at depth; " + fmtBig(plainTotal) + " calls in all" : "");
  }
  $("tr-mode").addEventListener("change", function () { trMode = this.value; buildTree(); });

  /* ---------------------------------------------------------------- section 3: bottom-up */
  var buPlayer = new V.Player($("bu-player"), onBuStep), buSteps = [];
  function buildBu() {
    var n = S.n; buSteps = [{ phase: "init" }];
    for (var j = 1; j <= n; j++) buSteps.push({ phase: "fill", j: j });
    var chosen = [], tr = S.trace;
    tr.steps.forEach(function (s) {
      var c = chosen.slice(); if (s.choice === "take") chosen.push(s.j);
      buSteps.push({ phase: "trace", j: s.j, choice: s.choice, before: c, chosen: chosen.slice(), next: s.choice === "take" ? S.p[s.j] : s.j - 1 });
    });
    buSteps.push({ phase: "done", chosen: chosen.slice() });
    buPlayer.load(buSteps);
  }
  function onBuStep(st) {
    var n = S.n, M = S.tab.M, p = S.p, fillTo = st.phase === "init" ? 0 : (st.phase === "fill" ? st.j : n);
    var chosenSet = {}; (st.chosen || []).forEach(function (j) { chosenSet[j] = true; });
    var curJ = st.phase === "fill" || st.phase === "trace" ? st.j : null;
    var visited = {};
    if (st.phase === "trace") { buSteps.forEach(function (s) { if (s.phase === "trace" && s.j >= st.j) visited[s.j] = s.choice; }); }
    if (st.phase === "done") S.trace.steps.forEach(function (s) { visited[s.j] = s.choice; });
    var h = "<thead><tr><th>j</th><th>interval</th><th class='num'>w<sub>j</sub></th><th class='num'>p(j)</th><th class='num'>take: w<sub>j</sub> + M[p(j)]</th><th class='num'>skip: M[j−1]</th><th class='num'>M[j]</th><th>choice</th></tr></thead><tbody>";
    h += '<tr class="' + (fillTo >= 0 ? "" : "future") + '"><td>0</td><td class="muted">no jobs</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td class="num ' + (curJ !== null && p[curJ] === 0 ? "hl-lvl" : "") + '">0</td><td></td></tr>';
    S.sorted.forEach(function (q, k) {
      var j = k + 1, filled = j <= fillTo, cls = "";
      if (!filled) cls = "future"; else if (chosenSet[j]) cls = "chosenrow";
      var mc = "";
      if (st.phase === "fill" && st.j === j) cls += " sel";
      if (st.phase === "trace" && st.j === j) cls += " sel";
      if (curJ !== null) { if (j === p[curJ] && st.phase !== "init") mc = "hl-lvl"; else if (j === curJ - 1) mc = "hl-back"; }
      var tkTxt = filled ? q.w + " + " + M[p[j]] + " = " + S.tab.take[j] : "", skTxt = filled ? S.tab.skip[j] : "";
      var tkCls = filled && S.tab.choice[j] === "take" ? "hl-lvl" : "", skCls = filled && S.tab.choice[j] === "skip" ? "hl-lvl" : "";
      if (st.phase === "fill" && st.j === j) { tkCls = "hl-lvl"; skCls = "hl-back"; if (S.tab.choice[j] === "take") skCls = ""; else tkCls = ""; }
      var chTxt = filled ? (S.tab.choice[j] === "take" ? "take" : "skip") : "";
      if (st.phase === "trace" || st.phase === "done") chTxt = (visited[j] ? (visited[j] === "take" ? "take ✓" : "skip") : "–");
      h += '<tr class="' + cls + '"><td><b>' + j + "</b></td><td>[" + q.s + ", " + q.f + "]</td><td class='num'>" + q.w + "</td><td class='num'>" + p[j] + "</td>" +
        "<td class='num " + (filled ? tkCls : "") + "'>" + tkTxt + "</td><td class='num " + (filled ? skCls : "") + "'>" + skTxt + "</td>" +
        "<td class='num " + (filled && curJ === j && st.phase === "fill" ? "hl-cell" : mc) + "'>" + (filled ? "<b>" + M[j] + "</b>" : "") + "</td><td class='choice'>" + chTxt + "</td></tr>";
    });
    $("bu-tab").innerHTML = h + "</tbody>";
    var chosenIds = {}; (st.chosen || []).forEach(function (j) { chosenIds[S.sorted[j - 1].id] = true; });
    drawIntervals($("bu-svg"), { rows: S.sorted.map(function (q) { return q.id; }), drag: false, selId: curJ !== null ? S.sorted[curJ - 1].id : undefined, showPtr: curJ !== null,
      cls: function (id, j) { var c = ""; if (chosenIds[id]) c = "chosen"; else if (st.phase === "fill" && j > fillTo) c = "dim"; else if (visited[j] === "skip") c = "rejected"; return c; } });
    var msg = "", kind = "find";
    if (st.phase === "init") msg = "Start with <b>M[0] = 0</b>. Then fill M[1], M[2], … in order. Each entry only looks at earlier entries, so everything it needs is already in the table.";
    else if (st.phase === "fill") {
      var q2 = S.sorted[st.j - 1], t2 = S.tab.take[st.j], s2 = S.tab.skip[st.j];
      msg = "<b>j = " + st.j + "</b> (weight " + q2.w + "). <span style='color:var(--lvl);font-weight:600'>take</span> = " + q2.w + " + M[p(" + st.j + ") = " + p[st.j] + "] = " + q2.w + " + " + M[p[st.j]] + " = <b>" + t2 + "</b>; " +
        "<span style='color:var(--back);font-weight:600'>skip</span> = M[" + (st.j - 1) + "] = <b>" + s2 + "</b>. So <b>M[" + st.j + "] = " + M[st.j] + "</b>" + (t2 === s2 ? " (a tie: the traceback will prefer taking the job)." : (t2 > s2 ? ", taking job " + st.j + " is better." : ", skipping job " + st.j + " is better."));
      kind = "advance";
    } else if (st.phase === "trace") {
      kind = "augment";
      if (st.choice === "take") msg = "<b>Traceback at j = " + st.j + ".</b> Taking it gives " + S.tab.take[st.j] + " ≥ skipping it (" + S.tab.skip[st.j] + "), so <b>job " + st.j + " is in the answer</b>. Jump to p(" + st.j + ") = " + p[st.j] + ": jobs between would overlap job " + st.j + ".";
      else msg = "<b>Traceback at j = " + st.j + ".</b> Skipping (" + S.tab.skip[st.j] + ") beats taking (" + S.tab.take[st.j] + "), so job " + st.j + " is not used. Move to j = " + (st.j - 1) + ".";
    } else {
      var tw = 0; st.chosen.forEach(function (j) { tw += S.sorted[j - 1].w; });
      msg = "<b>Done.</b> The optimal set is jobs " + (st.chosen.join(", ") || "(none)") + ", total weight <b>" + tw + " = M[" + n + "]</b>. The table gave the value; the traceback gave the jobs. It took n = " + n + " table entries, each O(1) once p(j) is known.";
      kind = "done";
    }
    narrate($("bu-narr"), kind, msg);
    var tw2 = 0; (st.chosen || []).forEach(function (j) { tw2 += S.sorted[j - 1].w; });
    counters($("bu-cnt"), [["Table entries filled", fillTo + 1 + " of " + (n + 1)], ["M[" + (fillTo) + "]", M[fillTo]], ["Jobs chosen so far", (st.chosen || []).length], ["Weight chosen so far", tw2, st.phase === "done" && tw2 === M[n] ? "good" : ""]]);
  }

  /* ---------------------------------------------------------------- refresh */
  function fullRefresh() {
    derive(); drawSection1(); drawIvTable(); buildTree(); buildBu();
    var d = IPRE.filter(function (q) { return q.id === curPre; })[0];
    $("iv-desc").textContent = d ? d.desc : "Your own jobs. Sorting by finish time gives each job its number j.";
  }
  (function initPre() {
    var sel = $("iv-pre"); IPRE.forEach(function (q) { var o = document.createElement("option"); o.value = q.id; o.textContent = q.name; sel.appendChild(o); });
    function choose(id) {
      curPre = id; var p = IPRE.filter(function (q) { return q.id === id; })[0];
      setJobs(p.jobs || randomJobs()); sel.value = id; focusId = null; fullRefresh();
    }
    sel.addEventListener("change", function () { choose(sel.value); });
    $("iv-reset").addEventListener("click", function () { choose(curPre === null ? "slide" : (IPRE.some(function (q) { return q.id === curPre; }) ? curPre : "slide")); });
    $("iv-rand").addEventListener("click", function () { choose("rand"); });
    $("iv-add").addEventListener("click", function () {
      if (jobs.length >= 12) return;
      var s = rint(0, TMAX - 3), f = Math.min(TMAX, s + rint(2, 4)); jobs.push({ s: s, f: f, w: rint(1, 9), id: nextId++ });
      selId = jobs[jobs.length - 1].id; curPre = "custom"; fullRefresh();
    });
    choose("slide");
  })();

  /* ================================================================== knapsack */
  var KPRE = [
    { id: "slide", name: "Lecture example (slide 37)", W: 11, items: [[1, 1], [6, 2], [18, 5], [22, 6], [28, 7]], desc: "Five items worth $1, $6, $18, $22, $28 and weighing 1, 2, 5, 6, 7 kg, with W = 11. The answer is 40: items 3 and 4." },
    { id: "ratio", name: "Value per kg is not enough", W: 50, items: [[60, 10], [100, 20], [120, 30]], desc: "Greedy by value per weight takes items 1 and 2 (value 160) and then item 3 does not fit. The best choice is items 2 and 3, worth 220." },
    { id: "tight", name: "Small and tight", W: 5, items: [[3, 2], [4, 3], [5, 4], [6, 5]], desc: "Four items and a small knapsack. Trace back by hand: which two items give 7?" },
    { id: "rand", name: "Random items", W: 12, items: null, desc: "Random items; press the dice button for another instance." }
  ];
  var kItems = [], kW = 11, kPre = "slide", kTab = null, kTrace = null, kSteps = [], kEls = null, kPlayer = new V.Player($("kn-player"), onKnapStep);
  function loadKnap(id) {
    kPre = id; var p = KPRE.filter(function (q) { return q.id === id; })[0];
    if (p.items) { kItems = p.items.map(function (q) { return { v: q[0], w: q[1] }; }); kW = p.W; }
    else { var n = rint(4, 6); kItems = []; for (var i = 0; i < n; i++) kItems.push({ v: rint(2, 30), w: rint(1, 8) }); kW = rint(8, 16); }
    $("kn-pre").value = id; $("kn-W").value = kW; $("kn-desc").textContent = p.desc; rebuildKnap();
  }
  function rebuildKnap() {
    kW = clamp(Math.round(kW), 1, 120); $("kn-W").value = kW;
    kTab = A.knapTable(kItems, kW); kTrace = A.knapTrace(kTab, kItems, kW);
    // items table
    var h = "<thead><tr><th>i</th><th>value v<sub>i</sub></th><th>weight w<sub>i</sub></th><th class='num'>v / w</th></tr></thead><tbody>";
    kItems.forEach(function (q, i) {
      h += '<tr data-i="' + (i + 1) + '"><td><b>' + (i + 1) + '</b></td><td><input class="num" type="number" min="0" max="99" value="' + q.v + '" data-i="' + i + '" data-k="v" aria-label="Value of item ' + (i + 1) + '" /></td>' +
        '<td><input class="num" type="number" min="1" max="99" value="' + q.w + '" data-i="' + i + '" data-k="w" aria-label="Weight of item ' + (i + 1) + '" /></td><td class="num">' + (q.v / q.w).toFixed(2) + "</td></tr>";
    });
    $("kn-items").innerHTML = h + "</tbody>";
    $("kn-add").disabled = kItems.length >= 8; $("kn-del").disabled = kItems.length <= 1;
    // grid
    var n = kItems.length, g = "<thead><tr><th class='rowh'></th>", w, i;
    for (w = 0; w <= kW; w++) g += '<th class="colh" data-w="' + w + '">' + w + "</th>";
    g += "</tr></thead><tbody>";
    for (i = 0; i <= n; i++) {
      g += '<tr data-i="' + i + '"><th class="rowh" data-i="' + i + '">' + (i === 0 ? "{ }" : "1…" + i + " <span class='mini'>(+item " + i + ")</span>") + "</th>";
      for (w = 0; w <= kW; w++) g += '<td data-i="' + i + '" data-w="' + w + '"></td>';
      g += "</tr>";
    }
    $("kn-grid").innerHTML = g + "</tbody>";
    kEls = []; for (i = 0; i <= n; i++) { kEls.push([]); }
    [].forEach.call($("kn-grid").querySelectorAll("td"), function (td) { kEls[+td.getAttribute("data-i")][+td.getAttribute("data-w")] = td; });
    kSteps = [{ phase: "init" }];
    for (i = 1; i <= n; i++) for (w = 0; w <= kW; w++) {
      if ($("kn-gran").value === "row" && w !== kW) continue;
      kSteps.push({ phase: "fill", i: i, w: w, whole: $("kn-gran").value === "row" });
    }
    kTrace.cells.forEach(function (c, k) { kSteps.push({ phase: "trace", k: k, i: c.i, w: c.w, take: c.take }); });
    kSteps.push({ phase: "done" });
    kPlayer.load(kSteps);
  }
  function kValueAt(i, w) { return kTab.M[i][w]; }
  function onKnapStep(st) {
    var n = kItems.length, i, w;
    var ci = st.phase === "fill" ? st.i : 0, cw = st.phase === "fill" ? st.w : -1;
    var allFilled = st.phase === "trace" || st.phase === "done";
    var pathSet = {}, curCell = null;
    if (st.phase === "trace") { for (var k = 0; k <= st.k; k++) { var c = kTrace.cells[k]; pathSet[c.i + "," + c.w] = c.take; } curCell = st.i + "," + st.w; }
    if (st.phase === "done") kTrace.cells.forEach(function (c) { pathSet[c.i + "," + c.w] = c.take; });
    var depA = null, depB = null;
    if (st.phase === "fill" && !st.whole) { depA = (st.i - 1) + "," + st.w; if (kItems[st.i - 1].w <= st.w) depB = (st.i - 1) + "," + (st.w - kItems[st.i - 1].w); }
    var cells = 0;
    for (i = 0; i <= n; i++) for (w = 0; w <= kW; w++) {
      var td = kEls[i][w], filled = allFilled || i === 0 || (st.phase !== "init" && (i < ci || (i === ci && (st.whole || w <= cw))));
      var key = i + "," + w, cls = "";
      if (!filled) { td.className = "empty"; td.innerHTML = ""; continue; }
      cells++;
      var ar = kTab.arrow[i][w];
      td.innerHTML = "<b>" + kTab.M[i][w] + "</b>" + (i > 0 ? "<small>" + (ar === "take" ? "↖" : "↑") + "</small>" : "");
      if (i === 0) cls = "border"; else cls = ar === "take" ? "tk" : "sk";
      if (st.phase === "fill" && (st.whole ? st.i === i : (i === st.i && w === st.w))) cls += " cur";
      if (key === depA) cls += " depA"; if (key === depB) cls += " depB";
      if (pathSet[key] !== undefined) cls += " path" + (pathSet[key] ? " take" : "");
      if (key === curCell) cls += " cur";
      if (i === n && w === kW && (st.phase === "done" || st.phase === "trace")) cls += " ans";
      td.className = cls;
      td.setAttribute("title", "OPT(" + i + ", " + w + ") = " + kTab.M[i][w]);
    }
    $("kn-grid").querySelectorAll("th.colh").forEach(function (th) { th.className = "colh" + (st.phase === "fill" && !st.whole && +th.getAttribute("data-w") === st.w ? " colcur" : ""); });
    var chosenNow = [];
    if (st.phase === "trace") kTrace.cells.slice(0, st.k + 1).forEach(function (c) { if (c.take) chosenNow.push(c.i); });
    if (st.phase === "done") chosenNow = kTrace.chosen.slice().reverse();
    [].forEach.call($("kn-grid").querySelectorAll("th.rowh"), function (th) { var ii = +th.getAttribute("data-i"); th.className = "rowh" + (chosenNow.indexOf(ii) >= 0 ? " chosen" : ""); });
    [].forEach.call($("kn-items").querySelectorAll("tr[data-i]"), function (tr) { tr.className = chosenNow.indexOf(+tr.getAttribute("data-i")) >= 0 ? "chosenrow" : ""; });
    // narration
    var msg = "", kind = "find";
    if (st.phase === "init") msg = "Row 0 (no items) is all zeros: with no items the value is 0 whatever the weight limit. Now fill row 1, then row 2, and so on. Each cell only needs cells in the row above.";
    else if (st.phase === "fill") {
      var it = kItems[st.i - 1];
      kind = "advance";
      if (st.whole) msg = "<b>Row " + st.i + " done</b> (item " + st.i + ": value " + it.v + ", weight " + it.w + "). Every cell is max(skip, take); cells with limit below " + it.w + " can only skip.";
      else if (it.w > st.w) msg = "<b>OPT(" + st.i + ", " + st.w + ")</b>. Item " + st.i + " weighs " + it.w + " &gt; " + st.w + ", it does not fit. Copy the cell above: <b>" + kTab.M[st.i][st.w] + "</b> (arrow ↑).";
      else {
        var sk = kTab.M[st.i - 1][st.w], tk = it.v + kTab.M[st.i - 1][st.w - it.w];
        msg = "<b>OPT(" + st.i + ", " + st.w + ")</b>. <span style='color:var(--flow);font-weight:600'>Skip</span>: OPT(" + (st.i - 1) + ", " + st.w + ") = " + sk + ". <span style='color:var(--back);font-weight:600'>Take</span>: " + it.v + " + OPT(" + (st.i - 1) + ", " + (st.w - it.w) + ") = " + it.v + " + " + kTab.M[st.i - 1][st.w - it.w] + " = " + tk + ". " +
          "Best = <b>" + kTab.M[st.i][st.w] + "</b> (" + (tk > sk ? "take, arrow ↖" : (tk === sk ? "tie, we skip, arrow ↑" : "skip, arrow ↑")) + ").";
      }
    } else if (st.phase === "trace") {
      kind = "augment";
      var it2 = kItems[st.i - 1], up = kTab.M[st.i - 1][st.w];
      msg = "<b>Traceback at (" + st.i + ", " + st.w + ").</b> OPT(" + st.i + ", " + st.w + ") = " + kTab.M[st.i][st.w] + " and the cell above is " + up + ". " +
        (st.take ? "The value is larger than the cell above, so <b>item " + st.i + " is taken</b>; go up one row and left " + it2.w + " columns, to w = " + (st.w - it2.w) + "." : "The value equals the cell above, so item " + st.i + " is not needed; go straight up.");
    } else {
      var tv = 0, tw = 0; kTrace.chosen.forEach(function (c) { tv += kItems[c - 1].v; tw += kItems[c - 1].w; });
      msg = "<b>Done.</b> The best value is <b>" + kTab.M[n][kW] + "</b>, using items " + (kTrace.chosen.join(", ") || "(none)") + " (total weight " + tw + " of " + kW + "). The traceback followed " + n + " cells.";
      kind = "done";
    }
    narrate($("kn-narr"), kind, msg);
    var bits = Math.ceil(Math.log2(kW + 1)), bf = n <= 12 ? A.knapBrute(kItems, kW) : null;
    counters($("kn-cnt"), [["Cells computed so far", cells], ["Cells in the whole table n(W+1)", n * (kW + 1)], ["Subsets brute force would check", Math.pow(2, n)], ["Bits needed to write W", bits]]);
    var tv2 = 0, tw3 = 0; chosenNow.forEach(function (c) { tv2 += kItems[c - 1].v; tw3 += kItems[c - 1].w; });
    var info = "<h4>Answer</h4><p>Best value OPT(n, W) = <b>" + kTab.M[n][kW] + "</b>" + (bf !== null ? (bf === kTab.M[n][kW] ? " <span class='hl' style='color:var(--lvl)'>✓ checked against all " + Math.pow(2, n) + " subsets</span>" : " ✗ differs from brute force " + bf) : "") + "</p>";
    info += "<p>Items taken" + (st.phase === "done" ? "" : " so far") + ": <b>" + (chosenNow.length ? chosenNow.slice().sort(function (a, b) { return a - b; }).join(", ") : "none yet") + "</b>" + (chosenNow.length ? " (value " + tv2 + ", weight " + tw3 + ")" : "") + "</p>";
    info += "<p class='small-text muted'>The table has " + n + " × " + (kW + 1) + " = " + n * (kW + 1) + " cells. Time Θ(nW), space Θ(nW) (slide 38).</p>";
    $("kn-info").innerHTML = info;
  }
  (function initKnap() {
    var sel = $("kn-pre"); KPRE.forEach(function (q) { var o = document.createElement("option"); o.value = q.id; o.textContent = q.name; sel.appendChild(o); });
    sel.addEventListener("change", function () { loadKnap(sel.value); });
    $("kn-reset").addEventListener("click", function () { loadKnap(kPre); });
    $("kn-rand").addEventListener("click", function () { loadKnap("rand"); });
    $("kn-W").addEventListener("change", function () { kW = Math.round(+this.value) || 1; rebuildKnap(); });
    $("kn-gran").addEventListener("change", rebuildKnap);
    $("kn-add").addEventListener("click", function () { if (kItems.length < 8) { kItems.push({ v: rint(2, 30), w: rint(1, Math.max(1, Math.min(9, kW))) }); rebuildKnap(); } });
    $("kn-del").addEventListener("click", function () { if (kItems.length > 1) { kItems.pop(); rebuildKnap(); } });
    $("kn-x10").addEventListener("click", function () {
      if (kW * 10 > 120) { narrate($("kn-narr"), "stuck", "W × 10 would be " + (kW * 10) + ", too wide to draw. Pick a smaller W first (up to 12 can be scaled)."); return; }
      kItems.forEach(function (q) { q.w *= 10; }); kW *= 10; rebuildKnap();
      narrate($("kn-narr"), "level", "Every weight and W are now ten times bigger. The best value and the set of items are unchanged, but the table has about ten times more cells: " + kItems.length * (kW + 1) + " instead of " + Math.round(kItems.length * (kW / 10 + 1)) + ". The input grew by only a few bits.");
    });
    $("kn-items").addEventListener("change", function (ev) {
      var t = ev.target; if (t.tagName !== "INPUT") return;
      var i = +t.getAttribute("data-i"), k = t.getAttribute("data-k"), v = Math.round(+t.value);
      if (!isFinite(v)) { rebuildKnap(); return; }
      kItems[i][k] = k === "w" ? clamp(v, 1, 99) : clamp(v, 0, 99);
      $("kn-desc").textContent = "Your own items."; rebuildKnap();
    });
    loadKnap("slide");
  })();

  /* ================================================================ pseudo-poly */
  function renderPseudo() {
    var n = +$("ps-n").value, b = +$("ps-b").value;
    $("ps-nout").textContent = n; $("ps-bout").textContent = b;
    var W = Math.pow(2, b), cells = n * W, secs = cells / 1e9, inputBits = 2 * n * b;
    $("ps-out").innerHTML =
      '<div class="cnt">Input size ≈ 2nb bits<b>' + fmtBig(inputBits) + "</b></div>" +
      '<div class="cnt">Capacity W = 2<sup>' + b + "</sup><b>" + fmtBig(W) + "</b></div>" +
      '<div class="cnt">Table cells nW<b>' + fmtBig(cells) + "</b></div>" +
      '<div class="cnt ' + (secs > 3600 * 24 * 365 ? "bad" : (secs > 60 ? "" : "good")) + '">Time at 10⁹ cells per second<b style="font-size:1.05rem">' + humanTime(secs) + "</b></div>";
    var rows = [10, 20, 30, 40, 50, 60], h = "<thead><tr><th>bits in W</th><th class='num'>W</th><th class='num'>input bits ≈ 2nb</th><th class='num'>table cells nW</th><th class='num'>time at 10⁹ per second</th></tr></thead><tbody>";
    rows.forEach(function (bb) {
      var w2 = Math.pow(2, bb), c2 = n * w2;
      h += "<tr" + (bb === b ? ' class="cur"' : "") + "><td>" + bb + "</td><td class='num'>" + fmtBig(w2) + "</td><td class='num'>" + fmtBig(2 * n * bb) + "</td><td class='num'>" + fmtBig(c2) + "</td><td class='num'>" + humanTime(c2 / 1e9) + "</td></tr>";
    });
    $("ps-tab").innerHTML = h + "</tbody>";
  }
  $("ps-n").addEventListener("input", renderPseudo); $("ps-b").addEventListener("input", renderPseudo);
  $("ps-plus").addEventListener("click", function () { var el = $("ps-b"); el.value = Math.min(64, +el.value + 1); renderPseudo(); });
  renderPseudo();

  /* ================================================================ segmented LS */
  var PX0 = 44, PXS = 62, PY0 = 330, PYS = 30, XMAX = 10, YMAX = 10;
  var pts = [], segTab = null, slPlayer = new V.Player($("sl-player"), onSegStep), slPre = "three", slDrag = null;
  var SPRE = [
    { id: "three", name: "Three bends", pts: [[0.5, 1.5], [1, 1.7], [1.5, 2.4], [2, 2.5], [2.5, 3.2], [3, 3.3], [3.6, 3.6], [4.2, 3], [4.8, 2.2], [5.4, 1.6], [6, 1.1], [6.6, 1.9], [7.2, 2.9], [7.8, 3.9], [8.4, 4.6], [9, 5.8]], desc: "Points that follow three line segments (up, down, up) with a little noise. With a moderate c, three lines should win." },
    { id: "line", name: "Almost a straight line", pts: [[0.6, 1.2], [1.4, 1.6], [2.2, 2.7], [3, 2.9], [3.8, 4], [4.6, 4.4], [5.4, 5.6], [6.2, 5.7], [7, 6.9], [7.8, 7.2], [8.6, 8.1]], desc: "One line explains these well. Watch how a small c still buys extra segments to chase the noise." },
    { id: "step", name: "A sharp corner", pts: [[0.5, 5], [1.2, 5.1], [2, 4.9], [2.8, 5.2], [3.6, 5], [4.4, 5.1], [5, 5.6], [5.6, 6.5], [6.2, 7.6], [6.8, 8.4], [7.4, 9.4]], desc: "Flat, then rising. Two segments are enough." },
    { id: "rand", name: "Random bends", pts: null, desc: "Random points around two to four line segments." }
  ];
  function randomPts() {
    var k = rint(2, 4), out = [], x = 0.5, y = rint(2, 8);
    for (var s = 0; s < k; s++) {
      var slope = (Math.random() * 2 - 1) * 1.6, len = rint(3, 5);
      for (var t = 0; t < len && x < 9.6; t++) { out.push([Math.round(x * 10) / 10, clamp(Math.round((y + (Math.random() - 0.5) * 0.7) * 10) / 10, 0.3, 9.7)]); x += 0.6; y = clamp(y + slope * 0.6, 0.5, 9.5); }
      x += 0.1;
    }
    return out;
  }
  function loadSeg(id) {
    slPre = id; var p = SPRE.filter(function (q) { return q.id === id; })[0];
    pts = (p.pts || randomPts()).map(function (q) { return { x: q[0], y: q[1] }; });
    $("sl-pre").value = id; segRefresh(true);
  }
  function sortPts() { pts.sort(function (a, b) { return a.x - b.x; }); }
  function segRefresh(goLast) {
    sortPts();
    var c = +$("sl-c").value; $("sl-cout").textContent = c;
    if (!pts.length) { segTab = null; $("sl-svg").innerHTML = ""; $("sl-info").innerHTML = "Click the plot to add points."; narrate($("sl-narr"), "find", "No points yet. Click in the plot to add some."); counters($("sl-cnt"), []); slPlayer.load([{ j: 0 }]); return; }
    segTab = A.segTable(pts, c);
    var steps = [{ j: 0 }]; for (var j = 1; j <= pts.length; j++) steps.push({ j: j });
    slPlayer.load(steps);
    if (goLast) slPlayer.go(steps.length - 1);
  }
  var COLS = ["var(--flow)", "var(--back)", "var(--hot)", "var(--lvl)", "var(--sat)", "var(--cutc)"];
  function px(x) { return PX0 + x * PXS; } function py(y) { return PY0 - y * PYS; }
  function onSegStep(st) {
    if (!segTab) return;
    var el = $("sl-svg"), j = st.j, n = pts.length, c = +$("sl-c").value, i;
    el.setAttribute("viewBox", "0 0 700 360"); el.innerHTML = "";
    svg("line", { "class": "sl-axis", x1: PX0, y1: PY0, x2: 690, y2: PY0 }, el); svg("line", { "class": "sl-axis", x1: PX0, y1: 10, x2: PX0, y2: PY0 }, el);
    for (i = 0; i <= XMAX; i += 2) { var tx = svg("text", { "class": "sl-t", x: px(i), y: PY0 + 18, "text-anchor": "middle" }, el); tx.textContent = i; }
    for (i = 0; i <= YMAX; i += 2) { var ty = svg("text", { "class": "sl-t", x: PX0 - 8, y: py(i) + 4, "text-anchor": "end" }, el); ty.textContent = i; }
    var segs = j > 0 ? A.segTrace(segTab, j) : [];
    segs.forEach(function (s, k) {
      var x1 = pts[s.i - 1].x, x2 = pts[s.j - 1].x;
      if (s.i === s.j) { x1 -= 0.3; x2 += 0.3; }
      var ln = svg("line", { "class": "sl-seg" + (k === segs.length - 1 ? " last" : ""), x1: px(x1), y1: py(s.a * x1 + s.b), x2: px(x2), y2: py(s.a * x2 + s.b), stroke: COLS[k % COLS.length] }, el);
      var tt = svg("title", null, ln); tt.textContent = "Segment through points " + s.i + " to " + s.j + ", error " + s.sse.toFixed(2);
    });
    var lastSeg = segs.length ? segs[segs.length - 1] : null;
    pts.forEach(function (q, k) {
      var g = svg("g", { "class": "sl-pt" + (k + 1 > j ? " faded" : "") + (lastSeg && k + 1 >= lastSeg.i && k + 1 <= lastSeg.j ? " inseg" : ""), "data-k": k, tabindex: 0, role: "button",
        "aria-label": "Point " + (k + 1) + " at x " + q.x.toFixed(1) + ", y " + q.y.toFixed(1) + ". Arrow keys move it." }, el);
      svg("circle", { cx: px(q.x), cy: py(q.y), r: 7 }, g);
      var lb = svg("text", { "class": "sl-t", x: px(q.x), y: py(q.y) - 12, "text-anchor": "middle" }, g); lb.textContent = k + 1;
    });
    bindPts();
    // info + narration
    var info = "", msg = "", kind = "find";
    if (j === 0) { msg = "OPT(0) = 0. Press <i>next</i> to add the points one at a time: for each j we try every start <i>i</i> of the last segment. Dragging a point or moving the slider recomputes everything and jumps to the final answer."; info = "<h4>Candidates</h4><p class='small-text muted'>Step to j = 1 to see the options for the last segment.</p>"; }
    else {
      var cand = segTab.cand[j], bi = segTab.from[j];
      info = "<h4>OPT(" + j + "): where does the last segment start?</h4><div class='cand' style='max-height:280px;overflow:auto'>";
      cand.forEach(function (r) {
        info += "<div class='row2" + (r.i === bi ? " best" : "") + "'><span>start at <b>i = " + r.i + "</b> <span class='e'>(points " + r.i + "…" + j + ")</span></span><span>" + r.e.toFixed(2) + " + " + c + " + OPT(" + (r.i - 1) + ") = <b>" + r.total.toFixed(2) + "</b></span></div>";
      });
      info += "</div><p class='small-text muted'>Each row: e<sub>ij</sub> + c + OPT(i−1).</p>";
      msg = "<b>OPT(" + j + ") = " + segTab.OPT[j].toFixed(2) + "</b>. The cheapest way to end is a last segment through points <b>" + bi + " … " + j + "</b> (error " + segTab.e[bi][j].sse.toFixed(2) + " + c = " + c + ") plus the best solution for points 1 … " + (bi - 1) + ", " + segTab.OPT[bi - 1].toFixed(2) + ". The thick line is that last segment; follow the pointers back for the others.";
      kind = j === n ? "done" : "advance";
    }
    $("sl-info").innerHTML = info; narrate($("sl-narr"), kind, msg);
    var sse = 0; segs.forEach(function (s) { sse += s.sse; });
    counters($("sl-cnt"), [["Points considered", j + " of " + n], ["Lines in the solution", segs.length], ["Squared error", sse.toFixed(2)], ["Penalty (lines × c)", (segs.length * c).toFixed(1)], ["Total cost OPT(" + j + ")", j ? segTab.OPT[j].toFixed(2) : "0", j === n ? "good" : ""], ["Pairs (i, j) with an error e_ij", n * (n + 1) / 2]]);
  }
  function bindPts() {
    var el = $("sl-svg");
    [].forEach.call(el.querySelectorAll(".sl-pt"), function (g) {
      var k = +g.getAttribute("data-k");
      g.addEventListener("pointerdown", function (ev) {
        ev.stopPropagation(); ev.preventDefault();
        if (ev.altKey || ev.button === 2) { pts.splice(k, 1); segRefresh(true); return; }
        slDrag = { obj: pts[k] }; try { el.setPointerCapture(ev.pointerId); } catch (e) {}
      });
      g.addEventListener("contextmenu", function (ev) { ev.preventDefault(); pts.splice(k, 1); segRefresh(true); });
      g.addEventListener("keydown", function (ev) {
        var q = pts[k], dx = ev.key === "ArrowRight" ? 0.1 : (ev.key === "ArrowLeft" ? -0.1 : 0), dy = ev.key === "ArrowUp" ? 0.1 : (ev.key === "ArrowDown" ? -0.1 : 0);
        if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); pts.splice(k, 1); segRefresh(true); return; }
        if (!dx && !dy) return; ev.preventDefault();
        q.x = clamp(Math.round((q.x + dx) * 10) / 10, 0, XMAX); q.y = clamp(Math.round((q.y + dy) * 10) / 10, 0, YMAX);
        var obj = q; segRefresh(true);
        var nk = pts.indexOf(obj), f = $("sl-svg").querySelector('.sl-pt[data-k="' + nk + '"]'); if (f) f.focus({ preventScroll: true });
      });
    });
  }
  $("sl-svg").addEventListener("pointermove", function (ev) {
    if (!slDrag) return;
    var p = V.svgPoint($("sl-svg"), ev);
    slDrag.obj.x = clamp(Math.round((p.x - PX0) / PXS * 10) / 10, 0, XMAX); slDrag.obj.y = clamp(Math.round((PY0 - p.y) / PYS * 10) / 10, 0, YMAX);
    segRefresh(true);
  });
  function slUp() { slDrag = null; }
  $("sl-svg").addEventListener("pointerup", slUp); $("sl-svg").addEventListener("pointercancel", slUp);
  $("sl-svg").addEventListener("click", function (ev) {
    if (ev.target.closest && ev.target.closest(".sl-pt")) return;
    if (pts.length >= 30) return;
    var p = V.svgPoint($("sl-svg"), ev);
    if (p.x < PX0 || p.y > PY0 || p.y < 5) return;
    pts.push({ x: clamp(Math.round((p.x - PX0) / PXS * 10) / 10, 0, XMAX), y: clamp(Math.round((PY0 - p.y) / PYS * 10) / 10, 0, YMAX) });
    segRefresh(true);
  });
  $("sl-svg").addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
  (function initSeg() {
    var sel = $("sl-pre"); SPRE.forEach(function (q) { var o = document.createElement("option"); o.value = q.id; o.textContent = q.name; sel.appendChild(o); });
    sel.addEventListener("change", function () { loadSeg(sel.value); });
    $("sl-rand").addEventListener("click", function () { loadSeg("rand"); });
    $("sl-undo").addEventListener("click", function () { pts.pop(); segRefresh(true); });
    $("sl-c").addEventListener("input", function () { segRefresh(true); });
    loadSeg("three");
  })();
})();
