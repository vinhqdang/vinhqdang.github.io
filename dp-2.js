/* Dynamic Programming II: sequence alignment and Bellman-Ford shortest paths. */
(function () {
  "use strict";
  var A = window.DPAlgo, V = window.DPViz, $ = V.$, svg = V.svg, esc = V.esc, num = V.num, counters = V.counters, narrate = V.narrate;
  var INF = A.INF;
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* ================================================================= alignment */
  var APRE = [
    { id: "palette", name: "PALETTE vs PALATE (slides 6, 10)", x: "PALETTE", y: "PALATE", d: 2, a: 1, desc: "The lecture’s quiz: gap penalty 2, mismatch penalty 1. The best alignment has one mismatch (E against A) and one gap, so the cost is 3." },
    { id: "dna", name: "DNA from slide 4", x: "CTGACCTACG", y: "CTGGACGAACG", d: 2, a: 1, desc: "The two DNA strings of slide 4. The slide shows one alignment with a gap and two mismatches; the table finds the cheapest one." },
    { id: "spell", name: "OCURRANCE vs OCCURRENCE", x: "OCURRANCE", y: "OCCURRENCE", d: 1, a: 1, desc: "A misspelling and the right word. Edit distance is how a spell checker ranks suggestions." },
    { id: "same", name: "Equal strings", x: "ALGORITHM", y: "ALGORITHM", d: 2, a: 1, desc: "Identical strings: the diagonal costs 0 and every other path costs more." },
    { id: "rand", name: "Random DNA", x: "", y: "", d: 2, a: 1, desc: "Two random DNA strings; press the dice button for another pair." }
  ];
  var al = { x: "", y: "", d: 2, a: 1, tab: null, trace: null, pre: "palette" }, alPlayer = new V.Player($("al-player"), onAlStep), alEls = null, alSteps = [];
  function alpha() { return al.a; }
  function cleanStr(s) { return s.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 12); }
  function loadAl(id) {
    var p = APRE.filter(function (q) { return q.id === id; })[0]; al.pre = id;
    if (id === "rand") { var L = "ACGT", mk = function (n) { var s = ""; for (var i = 0; i < n; i++) s += L[rint(0, 3)]; return s; }; al.x = mk(rint(5, 8)); al.y = mk(rint(5, 8)); }
    else { al.x = p.x; al.y = p.y; }
    al.d = p.d; al.a = p.a;
    $("al-pre").value = id; $("al-x").value = al.x; $("al-y").value = al.y; $("al-d").value = al.d; $("al-a").value = al.a;
    $("al-desc").textContent = p.desc; $("al-guess").value = ""; $("al-verdict").textContent = ""; rebuildAl();
  }
  function readAl() {
    al.x = cleanStr($("al-x").value); al.y = cleanStr($("al-y").value);
    al.d = clamp(Math.round(+$("al-d").value) || 0, 0, 9); al.a = clamp(Math.round(+$("al-a").value) || 0, 0, 9);
    $("al-x").value = al.x; $("al-y").value = al.y; $("al-d").value = al.d; $("al-a").value = al.a;
  }
  function rebuildAl() {
    var m = al.x.length, n = al.y.length, i, j;
    al.tab = A.alignTable(al.x, al.y, al.d, alpha); al.trace = A.alignTrace(al.tab, al.x, al.y, al.d, alpha);
    var g = "<thead><tr><th class='rowh'></th><th class='colh'></th><th class='colh'>–</th>";
    for (j = 1; j <= n; j++) g += "<th class='colh' data-j='" + j + "'>" + esc(al.y[j - 1]) + "<span class='mini'> " + j + "</span></th>";
    g += "</tr></thead><tbody>";
    for (i = 0; i <= m; i++) {
      g += "<tr data-i='" + i + "'><th class='rowh' data-i='" + i + "'>" + (i === 0 ? "" : esc(al.x[i - 1]) + "<span class='mini'> " + i + "</span>") + "</th><th class='rowh'>" + (i === 0 ? "–" : "") + "</th>";
      for (j = 0; j <= n; j++) g += "<td data-i='" + i + "' data-j='" + j + "'></td>";
      g += "</tr>";
    }
    $("al-grid").innerHTML = g + "</tbody>";
    alEls = []; for (i = 0; i <= m; i++) alEls.push([]);
    [].forEach.call($("al-grid").querySelectorAll("td"), function (td) { alEls[+td.getAttribute("data-i")][+td.getAttribute("data-j")] = td; });
    alSteps = [{ phase: "init" }];
    var row = $("al-gran").value === "row";
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) { if (row && j !== n) continue; alSteps.push({ phase: "fill", i: i, j: j, whole: row }); }
    if (m === 0 || n === 0) alSteps.push({ phase: "fillDone" });
    al.trace.moves.forEach(function (mv, k) { alSteps.push({ phase: "trace", k: k, mv: mv }); });
    alSteps.push({ phase: "done" });
    alPlayer.load(alSteps);
  }
  function arrowsFor(i, j) {
    var T = al.tab.M, s = "";
    if (i === 0 && j === 0) return "";
    if (i > 0 && j > 0 && T[i][j] === T[i - 1][j - 1] + (al.x[i - 1] === al.y[j - 1] ? 0 : al.a)) s += "↖";
    if (i > 0 && T[i][j] === T[i - 1][j] + al.d) s += "↑";
    if (j > 0 && T[i][j] === T[i][j - 1] + al.d) s += "←";
    return s;
  }
  function alignedHtml(top, bot) {
    var t = "", m = "", b = "", k;
    for (k = 0; k < top.length; k++) {
      var gap = top[k] === "–" || bot[k] === "–", mat = !gap && top[k] === bot[k];
      var cls = gap ? "gap" : (mat ? "mat" : "mis");
      t += "<span class='" + cls + "'>" + esc(top[k]) + "</span>"; b += "<span class='" + cls + "'>" + esc(bot[k]) + "</span>";
      m += "<span class='bar'>" + (mat ? "|" : (gap ? " " : "×")) + "</span>";
    }
    return "<div class='align-out'>" + t + "\n" + m + "\n" + b + "</div>";
  }
  function onAlStep(st) {
    var m = al.x.length, n = al.y.length, M = al.tab.M, i, j, d = al.d, a = al.a;
    var ci = st.phase === "fill" ? st.i : 0, cj = st.phase === "fill" ? st.j : 0;
    var all = st.phase === "trace" || st.phase === "done" || st.phase === "fillDone";
    var path = {}, nTrace = st.phase === "trace" ? st.k + 1 : (st.phase === "done" ? al.trace.moves.length : 0), cur = null;
    if (st.phase === "trace" || st.phase === "done") {
      for (var q = 0; q <= nTrace; q++) {
        // path is stored from (0,0); we walk it from the end
        var pc = al.trace.path[al.trace.path.length - 1 - q]; if (pc) path[pc.i + "," + pc.j] = true;
      }
      if (st.phase === "trace") { var cc = al.trace.path[al.trace.path.length - 1 - st.k]; cur = cc.i + "," + cc.j; }
    }
    var dD = null, dU = null, dL = null, cells = 0;
    if (st.phase === "fill" && !st.whole) { dD = (st.i - 1) + "," + (st.j - 1); dU = (st.i - 1) + "," + st.j; dL = st.i + "," + (st.j - 1); }
    for (i = 0; i <= m; i++) for (j = 0; j <= n; j++) {
      var td = alEls[i][j], border = i === 0 || j === 0;
      var filled = all || (border && st.phase !== undefined) || (st.phase !== "init" && (i < ci || (i === ci && (st.whole || j <= cj))));
      var key = i + "," + j;
      if (!filled) { td.className = "empty"; td.innerHTML = ""; continue; }
      if (!border) cells++;
      var ar = border ? (i === 0 && j === 0 ? "" : (i === 0 ? "←" : "↑")) : arrowsFor(i, j);
      td.innerHTML = "<b>" + M[i][j] + "</b>" + (ar ? "<small>" + ar + "</small>" : "");
      var cls = border ? "border" : "";
      if (st.phase === "fill" && (st.whole ? i === st.i : key === ci + "," + cj)) cls += " cur";
      if (key === dD) cls += " depB"; if (key === dU) cls += " depA"; if (key === dL) cls += " depC";
      if (path[key]) cls += " path";
      if (key === cur) cls += " cur";
      if (i === m && j === n && (st.phase === "done" || st.phase === "trace")) cls += " ans";
      td.className = cls;
    }
    [].forEach.call($("al-grid").querySelectorAll("th.colh[data-j]"), function (th) { th.className = "colh" + (st.phase === "fill" && !st.whole && +th.getAttribute("data-j") === st.j ? " colcur" : ""); });
    // candidate panel
    var cand = "<h4>Three ways to end</h4>", kind = "find", msg = "";
    if (st.phase === "fill" && !st.whole) {
      var xi = al.x[st.i - 1], yj = al.y[st.j - 1], c = A.alignCell(al.tab, al.x, al.y, st.i, st.j, d, alpha), best = M[st.i][st.j];
      cand += "<div class='cand'>" +
        "<div class='row2" + (c.diag === best ? " best" : "") + "' style='border-left:5px solid var(--back)'><span>↖ <b>" + esc(xi) + "</b> with <b>" + esc(yj) + "</b> <span class='e'>(" + (xi === yj ? "match: 0" : "mismatch: α = " + a) + ")</span></span><span>" + M[st.i - 1][st.j - 1] + " + " + c.mis + " = <b>" + c.diag + "</b></span></div>" +
        "<div class='row2" + (c.up === best ? " best" : "") + "' style='border-left:5px solid var(--flow)'><span>↑ <b>" + esc(xi) + "</b> against a gap <span class='e'>(δ = " + d + ")</span></span><span>" + M[st.i - 1][st.j] + " + " + d + " = <b>" + c.up + "</b></span></div>" +
        "<div class='row2" + (c.left === best ? " best" : "") + "' style='border-left:5px solid var(--sat)'><span>← <b>" + esc(yj) + "</b> against a gap <span class='e'>(δ = " + d + ")</span></span><span>" + M[st.i][st.j - 1] + " + " + d + " = <b>" + c.left + "</b></span></div></div>" +
        "<p class='small-text muted'>The cell takes the smallest of the three: <b>" + best + "</b>.</p>";
      msg = "<b>OPT(" + st.i + ", " + st.j + ")</b>: aligning “" + esc(al.x.slice(0, st.i)) + "” with “" + esc(al.y.slice(0, st.j)) + "”. Diagonal " + c.diag + ", above " + c.up + ", left " + c.left + ", so the cell is <b>" + best + "</b>" +
        (arrowsFor(st.i, st.j).length > 1 ? " (a tie: arrows " + arrowsFor(st.i, st.j).split("").join(" and ") + " both give the minimum)." : ".");
      kind = "advance";
    } else if (st.phase === "fill") {
      cand += "<p class='small-text muted'>Row-by-row view: no single cell is highlighted.</p>";
      msg = "<b>Row " + st.i + " done</b> (letter " + esc(al.x[st.i - 1]) + " of x against every prefix of y). Every cell needs only its three neighbours.";
      kind = "advance";
    } else if (st.phase === "init") {
      cand += "<p class='small-text muted'>Press next to fill the first inner cell.</p>";
      msg = "<b>Borders first.</b> Aligning a prefix of x with the empty string needs one gap per letter: OPT(i, 0) = i·δ = i × " + d + ". Likewise OPT(0, j) = j × " + d + ". Now every other cell depends on cells above and to the left.";
    } else if (st.phase === "fillDone") { msg = "One of the strings is empty, so only the border exists. The cost is the length of the other string times δ."; kind = "done"; }
    else if (st.phase === "trace") {
      var tp = al.trace.path, from = tp[tp.length - 1 - st.k], to = tp[tp.length - 2 - st.k];
      cand += "<p class='small-text muted'>Following the arrow that gave the minimum (diagonal preferred if tied).</p>";
      kind = "augment";
      if (st.mv === "diag") msg = "<b>Traceback at (" + from.i + ", " + from.j + ").</b> The diagonal gave the minimum: <b>" + esc(al.x[from.i - 1]) + "</b> is matched with <b>" + esc(al.y[from.j - 1]) + "</b>" + (al.x[from.i - 1] === al.y[from.j - 1] ? " (free)." : " (mismatch, cost " + a + ").");
      else if (st.mv === "up") msg = "<b>Traceback at (" + from.i + ", " + from.j + ").</b> It came from above: <b>" + esc(al.x[from.i - 1]) + "</b> is left unmatched, against a gap (cost " + d + ").";
      else msg = "<b>Traceback at (" + from.i + ", " + from.j + ").</b> It came from the left: <b>" + esc(al.y[from.j - 1]) + "</b> is left unmatched, against a gap (cost " + d + ").";
    } else {
      cand += "<p class='small-text muted'>The table is complete.</p>";
      msg = "<b>Done.</b> The edit distance is <b>OPT(" + m + ", " + n + ") = " + M[m][n] + "</b>. Reading the path from the top-left gives the alignment on the right. There " + (al.tab.ways[m][n] === 1 ? "is exactly 1 optimal alignment" : "are " + al.tab.ways[m][n] + " optimal alignments (different tie-breaks)") + "; the traceback shows one of them.";
      kind = "done";
    }
    $("al-cand").innerHTML = cand; narrate($("al-narr"), kind, msg);
    // alignment so far (built from the end)
    var k2 = st.phase === "trace" ? st.k + 1 : (st.phase === "done" ? al.trace.moves.length : 0), L = al.trace.top.length;
    var top = al.trace.top.slice(L - k2), bot = al.trace.bottom.slice(L - k2);
    var info = "<h4>Alignment " + (st.phase === "done" ? "" : "so far (built from the right)") + "</h4>";
    info += k2 ? alignedHtml(top, bot) : "<p class='small-text muted'>The traceback has not started.</p>";
    if (st.phase === "done") {
      var gaps = 0, mism = 0, mats = 0; for (var z = 0; z < L; z++) { if (al.trace.top[z] === "–" || al.trace.bottom[z] === "–") gaps++; else if (al.trace.top[z] === al.trace.bottom[z]) mats++; else mism++; }
      info += "<p class='small-text'>" + gaps + " gap" + (gaps === 1 ? "" : "s") + " × " + d + " + " + mism + " mismatch" + (mism === 1 ? "" : "es") + " × " + a + " = <b>" + (gaps * d + mism * a) + "</b> (" + mats + " matches are free).</p>";
    }
    $("al-info").innerHTML = info;
    var done = all, tot = (m + 1) * (n + 1);
    counters($("al-cnt"), [["Cells filled", (m && n ? cells : 0) + (m + n + 1) + " of " + tot], ["Table size (m+1)(n+1)", tot], ["Comparisons (3 per inner cell)", cells * 3], ["Edit distance", done ? M[m][n] : "?", done ? "good" : ""], ["Optimal alignments", done ? al.tab.ways[m][n] : "?"]]);
  }
  (function initAl() {
    var sel = $("al-pre"); APRE.forEach(function (q) { var o = document.createElement("option"); o.value = q.id; o.textContent = q.name; sel.appendChild(o); });
    sel.addEventListener("change", function () { loadAl(sel.value); });
    $("al-rand").addEventListener("click", function () { loadAl("rand"); });
    ["al-x", "al-y", "al-d", "al-a"].forEach(function (id) { $(id).addEventListener("change", function () { readAl(); $("al-desc").textContent = "Your own strings and penalties."; $("al-verdict").textContent = ""; rebuildAl(); }); });
    $("al-gran").addEventListener("change", rebuildAl);
    $("al-swap").addEventListener("click", function () { var t = $("al-x").value; $("al-x").value = $("al-y").value; $("al-y").value = t; readAl(); rebuildAl(); });
    $("al-check").addEventListener("click", function () {
      var v = $("al-guess").value; if (v === "") { $("al-verdict").textContent = "Type a number first."; return; }
      var g = Math.round(+v), real = al.tab.cost;
      $("al-verdict").innerHTML = g === real ? "<b style='color:var(--lvl)'>✓ Yes, the edit distance is " + real + ".</b>" : (g < real ? "Too low: no alignment is that cheap. Step through to see why." : "Too high: a cheaper alignment exists. Can you find it?");
    });
    loadAl("palette");
  })();

  /* ================================================================ Bellman-Ford lab */
  var LET = "ABCDEFGHIJKL", W = 700, H = 360, R = 21;
  function G(names, pos, edges, t) { return { names: names.slice(), x: pos.map(function (p) { return p[0]; }), y: pos.map(function (p) { return p[1]; }), edges: edges.map(function (e) { return { u: e[0], v: e[1], c: e[2] }; }), t: t }; }
  var PRESETS = {
    neg: { name: "Negative edges, no negative cycle", early: false, sink: false, desc: "Edge C→B has length −3. The shortest route from A to T goes A→C→B→D→T (2 − 3 + 3 + 2 = 4) and uses 4 edges, so A only learns its true distance in round 4. There are cycles (C→E→C) but none is negative.",
      g: function () { return G(["A", "B", "C", "D", "E", "T"], [[60, 190], [230, 80], [230, 290], [420, 80], [420, 290], [600, 190]], [[0, 1, 4], [0, 2, 2], [2, 1, -3], [1, 3, 3], [3, 5, 2], [2, 4, 1], [4, 5, 4], [4, 2, 2], [1, 4, 5]], 5); } },
    direct: { name: "The direct edge is not the shortest", early: false, sink: false, desc: "A has a direct edge to T of length 5, but A→B→C→T has length 1 + 1 − 3 = −1. A greedy rule that finishes the nearest node first can be fooled by the negative edge C→T.",
      g: function () { return G(["A", "B", "C", "T"], [[70, 210], [230, 90], [420, 90], [600, 210]], [[0, 3, 5], [0, 1, 1], [1, 2, 1], [2, 3, -3], [0, 2, 4]], 3); } },
    star: { name: "Converges fast (early stop pays off)", early: true, sink: false, desc: "Almost every node has a direct edge to T, so the table stops changing after round 2. With early stopping the algorithm notices in round 3 and skips the remaining rounds.",
      g: function () { return G(["A", "B", "C", "D", "E", "T"], [[60, 70], [60, 190], [60, 300], [250, 130], [250, 260], [600, 190]], [[0, 5, 4], [1, 5, 7], [2, 5, 3], [3, 5, 5], [4, 5, 2], [1, 0, -2], [3, 2, -1]], 5); } },
    c34: { name: "Lecture’s negative cycle (slide 34), with virtual sink", early: false, sink: true, desc: "The cycle a→b→f→e→d→a has length 5 − 3 − 4 + 4 − 3 = −1. The target is c, which no edge enters, so only the virtual sink t′ (every node gets a 0-length edge to it) lets the table see the cycle. The grey edges of the slide are given arbitrary non-negative lengths here.",
      g: function () { return G(["a", "b", "c", "d", "e", "f"], [[110, 70], [310, 70], [510, 70], [110, 290], [310, 290], [510, 290]], [[0, 1, 5], [3, 0, -3], [1, 5, -3], [5, 4, -4], [4, 3, 4], [2, 1, 1], [2, 5, 2], [1, 3, 2], [4, 1, 8]], 2); } },
    c34off: { name: "Same cycle, but without the virtual sink", early: false, sink: false, desc: "The same graph, target c, no virtual sink. Nothing can reach c except c itself, so every row of the table is ∞ except c: the negative cycle is invisible. Switch on “Virtual sink” to expose it.",
      g: function () { return PRESETS.c34.g(); } },
    zero: { name: "A cycle of length exactly 0 (harmless)", early: false, sink: true, desc: "Same as the lecture graph, but d→a has length −2, so the cycle has length 5 − 3 − 4 + 4 − 2 = 0. Going round gains nothing, so shortest paths still exist and the table converges.",
      g: function () { var g = PRESETS.c34.g(); g.edges[1].c = -2; return g; } },
    rand: { name: "Random graph (no negative cycle)", early: false, sink: false, desc: "A random graph. Lengths are built from random “potentials”, so some edges are negative but no cycle can add up to less than zero.", g: function () { return randGraph(false); } },
    randneg: { name: "Random graph with a negative cycle", early: false, sink: true, desc: "A random graph with a negative cycle planted in it. The virtual sink is on, so the cycle is found wherever it is.", g: function () { return randGraph(true); } }
  };
  function randGraph(withCycle) {
    var n = rint(5, 7), names = [], pos = [], pot = [], edges = [], seen = {}, i, k;
    for (i = 0; i < n; i++) { names.push(LET[i]); pot.push(rint(0, 4)); }
    for (i = 0; i < n - 1; i++) { var ang = Math.PI * 0.55 + (i / Math.max(1, n - 2)) * Math.PI * 1.9; pos.push([Math.round(320 + 240 * Math.cos(ang) + rint(-10, 10)), Math.round(190 + 130 * Math.sin(ang) + rint(-8, 8))]); }
    pos.push([610, 190]);
    function add(u, v, c) { if (u === v || seen[u + "," + v]) return; seen[u + "," + v] = true; edges.push([u, v, c]); }
    for (i = 0; i < n - 1; i++) { var v = rint(0, n - 1); if (v === i) v = n - 1; add(i, v, rint(1, 6) + pot[i] - pot[v]); }
    for (k = 0; k < n; k++) { var a = rint(0, n - 1), b = rint(0, n - 1); if (a !== b) add(a, b, rint(1, 6) + pot[a] - pot[b]); }
    if (withCycle) {
      var p = rint(0, n - 2), q = (p + rint(1, n - 3)) % (n - 1), r = (q + rint(1, n - 3)) % (n - 1), tries = 0;
      while ((r === p || r === q || p === q) && tries++ < 20) { q = rint(0, n - 2); r = rint(0, n - 2); }
      if (p !== q && q !== r && p !== r) {
        var w1 = rint(1, 4), w2 = rint(1, 4), w3 = -(w1 + w2) - rint(1, 2);
        [[p, q, w1], [q, r, w2], [r, p, w3]].forEach(function (e) { var f = edges.filter(function (x) { return x[0] === e[0] && x[1] === e[1]; })[0]; if (f) f[2] = e[2]; else add(e[0], e[1], e[2]); });
      }
    }
    return G(names, pos, edges, n - 1);
  }

  function Lab(rootId, presetIds, firstId) {
    var root = $(rootId), self = this;
    root.innerHTML =
      '<div class="toolbar" role="group" aria-label="Graph controls">' +
      '<label class="field inline">Example <select data-r="pre"></select></label>' +
      '<label class="field inline">Target t <select data-r="t"></select></label>' +
      '<label class="field inline"><input type="checkbox" data-r="early" /> Stop early</label>' +
      '<label class="field inline"><input type="checkbox" data-r="sink" /> Virtual sink t′</label>' +
      '<label class="field inline">One step is <select data-r="gran"><option value="node">one node</option><option value="round">one round</option></select></label>' +
      '<button class="btn small" type="button" data-r="rand">🎲 Random graph</button>' +
      '<button class="btn small" type="button" data-r="randneg">🎲 Random, with a negative cycle</button>' +
      '<button class="btn small" type="button" data-r="reset">↺ Reset example</button></div>' +
      '<p class="preset-desc" data-r="desc"></p>' +
      '<div class="toolbar" role="group" aria-label="Predict"><span class="small-text">Predict before you step: does this graph have a negative cycle?</span>' +
      '<button class="btn small" type="button" data-r="gyes">Yes</button><button class="btn small" type="button" data-r="gno">No</button><span class="small-text" data-r="verdict" aria-live="polite"></span></div>' +
      '<div data-r="player"></div>' +
      '<div class="grid3"><div class="vcard wide"><h3>Graph <span class="hint">node value = OPT(i, v) for the current round · drag nodes</span></h3><svg class="dpsvg" data-r="svg" role="group" aria-label="Weighted directed graph"></svg></div>' +
      '<div class="card sidebox table-scroll"><h4>Table OPT(i, v)</h4><table class="bt" data-r="table"></table></div></div>' +
      '<div class="legend"><span><i class="look" style="border-color:var(--back)"></i>edges checked from v</span><span><i style="border-color:var(--hot)"></i>edge that improved the value</span><span><i style="border-color:var(--lvl)"></i>shortest-path tree</span><span><i style="border-color:var(--cutc)"></i>negative cycle</span><span><i style="border-top-style:dotted;border-color:var(--muted)"></i>virtual sink edge</span></div>' +
      '<div class="card sidebox" style="margin-top:10px"><h4>Edges <span class="stats">edit a length, delete an edge, or add one</span></h4><div class="edge-edit" data-r="edges"></div>' +
      '<div class="edge-edit" style="margin-top:10px" data-r="addrow"><label class="field inline">New edge from <select data-r="af"></select></label><label class="field inline">to <select data-r="at"></select></label><label class="field inline">length <input class="num" type="number" data-r="aw" value="1" min="-9" max="9" /></label><button class="btn small" type="button" data-r="add">＋ Add edge</button></div></div>' +
      '<div class="narr" data-r="narr" aria-live="polite"></div><div class="counters" data-r="cnt"></div>' +
      '<div class="card sidebox" style="margin-top:12px" data-r="res"></div>';
    function r(k) { return root.querySelector('[data-r="' + k + '"]'); }
    this.r = r; this.presetIds = presetIds; this.g = null; this.pre = firstId; this.res = null; this.ga = null; this.steps = []; this.drag = null; this.sel = -1;
    this.player = new V.Player(r("player"), function (st) { self.onStep(st); });
    var sel = r("pre"); presetIds.forEach(function (id) { var o = document.createElement("option"); o.value = id; o.textContent = PRESETS[id].name; sel.appendChild(o); });
    sel.addEventListener("change", function () { self.loadPreset(sel.value); });
    r("reset").addEventListener("click", function () { self.loadPreset(self.pre in PRESETS ? self.pre : firstId); });
    r("rand").addEventListener("click", function () { self.loadPreset("rand", true); });
    r("randneg").addEventListener("click", function () { self.loadPreset("randneg", true); });
    r("t").addEventListener("change", function () { self.g.t = +this.value; self.recompute(); });
    r("early").addEventListener("change", function () { self.recompute(); });
    r("sink").addEventListener("change", function () { self.recompute(); });
    r("gran").addEventListener("change", function () { self.recompute(); });
    r("gyes").addEventListener("click", function () { self.guess(true); });
    r("gno").addEventListener("click", function () { self.guess(false); });
    r("add").addEventListener("click", function () {
      var u = +r("af").value, v = +r("at").value, c = clamp(Math.round(+r("aw").value) || 0, -9, 9);
      if (u === v) { r("verdict").textContent = "Pick two different nodes."; return; }
      var ex = self.g.edges.filter(function (e) { return e.u === u && e.v === v; })[0];
      if (ex) ex.c = c; else if (self.g.edges.length < 18) self.g.edges.push({ u: u, v: v, c: c });
      self.customised(); self.recompute();
    });
    r("edges").addEventListener("change", function (ev) {
      var t = ev.target; if (t.tagName !== "INPUT") return;
      self.g.edges[+t.getAttribute("data-k")].c = clamp(Math.round(+t.value) || 0, -9, 9); self.customised(); self.recompute();
    });
    r("edges").addEventListener("click", function (ev) {
      var d = ev.target.getAttribute && ev.target.getAttribute("data-del");
      if (d !== null && d !== undefined) { self.g.edges.splice(+d, 1); self.customised(); self.recompute(); }
    });
    var s = r("svg");
    s.addEventListener("pointermove", function (ev) {
      if (!self.drag) return;
      var p = V.svgPoint(s, ev); self.g.x[self.drag] = clamp(Math.round(p.x), R + 4, W - R - 4); self.g.y[self.drag] = clamp(Math.round(p.y), R + 14, H - R - 14);
      self.redraw();
    });
    function up() { self.drag = null; }
    s.addEventListener("pointerup", up); s.addEventListener("pointercancel", up);
    this.loadPreset(firstId);
  }
  Lab.prototype.customised = function () { this.r("desc").textContent = "Your edited graph."; this.r("verdict").textContent = ""; };
  Lab.prototype.loadPreset = function (id, keepSel) {
    var p = PRESETS[id]; this.pre = id; this.g = p.g();
    var r = this.r; if (!keepSel || this.presetIds.indexOf(id) >= 0) r("pre").value = id;
    r("early").checked = p.early; r("sink").checked = p.sink; r("desc").textContent = p.desc; r("verdict").textContent = "";
    var tsel = r("t"), af = r("af"), at = r("at"), g = this.g, i;
    [tsel, af, at].forEach(function (sl) { sl.innerHTML = ""; g.names.forEach(function (nm, k) { var o = document.createElement("option"); o.value = k; o.textContent = nm; sl.appendChild(o); }); });
    tsel.value = g.t; af.value = 0; at.value = Math.min(1, g.names.length - 1);
    this.recompute();
  };
  Lab.prototype.guess = function (yes) {
    var truth = A.floydWarshall(this.g.names.length, this.g.edges).neg, seen = this.res.hasNegCycle, v = this.r("verdict");
    var msg = yes === truth ? "<b style='color:var(--lvl)'>✓ " + (truth ? "Yes, there is a negative cycle." : "Right, there is none.") + "</b>" : "Not quite: " + (truth ? "the graph does contain a negative cycle." : "no cycle is negative.");
    if (truth && !seen && yes === truth) msg += " But the table for target " + this.g.names[this.g.t] + " cannot see it: the cycle cannot reach " + this.g.names[this.g.t] + ". Try the virtual sink.";
    else if (truth && !seen) msg += " The table with this target does not show it; switch the virtual sink on to see why that matters.";
    v.innerHTML = msg;
  };
  Lab.prototype.recompute = function () {
    var r = this.r, g = this.g, self = this, i;
    this.useSink = r("sink").checked;
    var base = { n: g.names.length, edges: g.edges, t: g.t };
    this.ga = this.useSink ? A.withSink(base) : base;
    this.N = this.ga.n; this.userM = g.edges.length;
    this.res = A.bellmanFord(this.ga, r("early").checked);
    this.tree = this.res.hasNegCycle ? null : A.spTree(this.res);
    // edges list
    var h = ""; g.edges.forEach(function (e, k) {
      h += '<span class="edge-chip' + (e.c < 0 ? " neg" : "") + '">' + g.names[e.u] + " → " + g.names[e.v] + '<input type="number" min="-9" max="9" value="' + e.c + '" data-k="' + k + '" aria-label="Length of edge ' + g.names[e.u] + " to " + g.names[e.v] + '" /><button class="del" type="button" data-del="' + k + '" aria-label="Delete edge ' + g.names[e.u] + " to " + g.names[e.v] + '">✕</button></span>';
    });
    r("edges").innerHTML = h || '<span class="small-text muted">No edges.</span>';
    // steps
    var res = this.res, M = res.M, N = this.N, steps = [{ phase: "init", i: 0, vals: M[0].slice() }], v, k;
    var round = r("gran").value === "round";
    for (i = 1; i <= res.rows; i++) {
      var cur = M[i - 1].slice();
      for (v = 0; v < N; v++) {
        var cands = [];
        this.ga.edges.forEach(function (e, ek) { if (e.u === v) cands.push({ k: ek, w: e.v, c: e.c, val: M[i - 1][e.v] === INF ? INF : M[i - 1][e.v] + e.c }); });
        cur[v] = M[i][v];
        if (!round) steps.push({ phase: "node", i: i, v: v, cands: cands, improved: M[i][v] !== M[i - 1][v], used: res.used[i][v], vals: cur.slice() });
      }
      steps.push({ phase: "round", i: i, changed: res.changed[i], vals: M[i].slice() });
    }
    if (res.negCycle) { steps.push({ phase: "detect", i: res.rows, vals: M[res.rows].slice() }); steps.push({ phase: "cycle", i: res.rows, vals: M[res.rows].slice() }); }
    else steps.push({ phase: "done", i: res.rows, vals: M[res.rows].slice() });
    this.steps = steps; this.player.load(steps);
  };
  Lab.prototype.nodeName = function (v) { return v < this.g.names.length ? this.g.names[v] : "t′"; };
  Lab.prototype.redraw = function () { this.onStep(this.steps[this.player.i]); };
  function fv(x) { return x === INF ? "∞" : String(x).replace("-", "−"); }

  Lab.prototype.onStep = function (st) {
    var self = this, g = this.g, ga = this.ga, res = this.res, M = res.M, N = this.N, i, v, k;
    var vals = st.vals, kind = "find", msg = "";
    var look = {}, imp = {}, tree = {}, cyc = {}, cycN = {}, updN = {}, curV = -1;
    if (st.phase === "node") {
      curV = st.v; st.cands.forEach(function (c) { look[c.k] = true; });
      if (st.improved) { imp[st.used] = true; updN[st.v] = true; }
    } else if (st.phase === "round") {
      res.changed[st.i].forEach(function (u) { updN[u] = true; imp[res.used[st.i][u]] = true; });
    } else if (st.phase === "done") {
      this.tree.forEach(function (e) { if (e >= 0) tree[e] = true; });
    } else if (st.phase === "detect") {
      res.changed[res.rows].forEach(function (u) { updN[u] = true; imp[res.used[res.rows][u]] = true; });
    } else if (st.phase === "cycle") {
      res.negCycle.edges.forEach(function (e) { cyc[e] = true; }); res.negCycle.nodes.forEach(function (u) { cycN[u] = true; });
    }
    // ---- graph
    var s = this.r("svg"); s.setAttribute("viewBox", "0 0 " + W + " " + H); s.innerHTML = "";
    var X = g.x.slice(), Y = g.y.slice(); if (this.useSink) { X.push(W - 40); Y.push(H - 38); }
    var ge = svg("g", null, s), gn = svg("g", null, s), pairs = {};
    ga.edges.forEach(function (e) { pairs[e.u + ">" + e.v] = true; });
    ga.edges.forEach(function (e, ek) {
      var virt = ek >= self.userM, bi = pairs[e.v + ">" + e.u] && !virt ? 1 : 0;
      var x1 = X[e.u], y1 = Y[e.u], x2 = X[e.v], y2 = Y[e.v], dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      var off = bi ? 22 : 0, mx = (x1 + x2) / 2 + nx * off, my = (y1 + y2) / 2 + ny * off;
      var sx = x1 + (mx - x1) * 0, sy = y1;
      var a1 = Math.atan2(my - y1, mx - x1), a2 = Math.atan2(my - y2, mx - x2);
      var px1 = x1 + Math.cos(a1) * R, py1 = y1 + Math.sin(a1) * R, px2 = x2 + Math.cos(a2) * (R + 5), py2 = y2 + Math.sin(a2) * (R + 5);
      var cls = "bf-e" + (virt ? " virt" : "") + (e.c < 0 && !virt ? " neg" : "");
      if (look[ek]) cls += " look"; if (imp[ek]) cls += " imp"; if (tree[ek]) cls += " tree"; if (cyc[ek]) cls += " cyc";
      if ((st.phase === "node" || st.phase === "cycle" || st.phase === "done") && !look[ek] && !tree[ek] && !cyc[ek] && !imp[ek]) cls += st.phase === "node" || st.phase === "cycle" ? " dim" : "";
      var gE = svg("g", { "class": cls }, ge);
      // control point so the curve passes through (mx, my) for bent edges
      var cx = bi ? 2 * mx - (x1 + x2) / 2 : (x1 + x2) / 2, cy = bi ? 2 * my - (y1 + y2) / 2 : (y1 + y2) / 2;
      svg("path", { d: "M" + px1 + "," + py1 + " Q" + cx + "," + cy + " " + px2 + "," + py2 }, gE);
      var ta = Math.atan2(py2 - cy, px2 - cx), hx = px2, hy = py2, hs = 11;
      svg("polygon", { points: hx + "," + hy + " " + (hx - Math.cos(ta - 0.4) * hs) + "," + (hy - Math.sin(ta - 0.4) * hs) + " " + (hx - Math.cos(ta + 0.4) * hs) + "," + (hy - Math.sin(ta + 0.4) * hs) }, gE);
      if (!virt) {
        var lx = (px1 + 2 * cx + px2) / 4 + (bi ? nx * 6 : nx * 10), ly = (py1 + 2 * cy + py2) / 4 + (bi ? ny * 6 : ny * 10);
        var tx = svg("text", { x: lx, y: ly + 4.5 }, gE); tx.textContent = String(e.c).replace("-", "−");
      }
      var tt = svg("title", null, gE); tt.textContent = self.nodeName(e.u) + " → " + self.nodeName(e.v) + (virt ? " (virtual, length 0)" : ", length " + e.c);
    });
    for (v = 0; v < N; v++) (function (v) {
      var virt = v >= g.names.length;
      var cls = "bf-n" + (v === ga.t ? " t" : "") + (virt ? " virt" : "") + (v === curV ? " cur" : "") + (updN[v] ? " upd" : "") + (cycN[v] ? " cyc" : "");
      if (st.phase === "done" && v !== ga.t && self.tree[v] >= 0) cls += " tree";
      var n = svg("g", { "class": cls, "data-v": v, tabindex: virt ? -1 : 0, role: "button", "aria-label": "Node " + self.nodeName(v) + (v === ga.t ? ", the target" : "") + ", value " + fv(vals[v]) + (virt ? "" : ". Arrow keys move it.") }, gn);
      svg("circle", { cx: X[v], cy: Y[v], r: R }, n);
      var t1 = svg("text", { "class": "nm", x: X[v], y: Y[v] }, n); t1.textContent = self.nodeName(v);
      var t2 = svg("text", { "class": "dv", x: X[v], y: Y[v] + R + 15 }, n); t2.textContent = fv(vals[v]);
      if (!virt) {
        n.addEventListener("pointerdown", function (ev) { ev.preventDefault(); self.drag = v; try { s.setPointerCapture(ev.pointerId); } catch (e) {} });
        n.addEventListener("keydown", function (ev) {
          var dx = ev.key === "ArrowRight" ? 12 : (ev.key === "ArrowLeft" ? -12 : 0), dy = ev.key === "ArrowDown" ? 12 : (ev.key === "ArrowUp" ? -12 : 0);
          if (!dx && !dy) return; ev.preventDefault();
          g.x[v] = clamp(g.x[v] + dx, R + 4, W - R - 4); g.y[v] = clamp(g.y[v] + dy, R + 14, H - R - 14); self.redraw();
          var f = s.querySelector('.bf-n[data-v="' + v + '"]'); if (f) f.focus({ preventScroll: true });
        });
      }
    })(v);
    // ---- table
    var rowsShown = N, h = "<thead><tr><th class='rowh'></th>", rowFilledTo = st.phase === "init" ? 0 : (st.phase === "node" ? st.i - 1 : st.i);
    for (v = 0; v < N; v++) h += "<th>" + this.nodeName(v) + (v === ga.t ? " (t)" : "") + "</th>";
    h += "</tr></thead><tbody>";
    var depCols = {}; if (st.phase === "node") st.cands.forEach(function (c) { depCols[c.w] = true; });
    var finalPhase = st.phase === "done" || st.phase === "detect" || st.phase === "cycle";
    for (i = 0; i <= N; i++) {
      var rowCls = (st.phase === "node" || st.phase === "round") && st.i === i ? "rowcur" : "";
      h += "<tr class='" + rowCls + "'><th class='rowh'>" + (i === N ? "i = " + i + "<span class='mini'> (check)</span>" : "i = " + i) + "</th>";
      for (v = 0; v < N; v++) {
        var cls = "", txt = "";
        var skipped = i > res.rows && finalPhase;
        var isFilled = i <= rowFilledTo || (st.phase === "node" && i === st.i && v <= st.v) || (finalPhase && i <= res.rows);
        if (skipped) cls = "skipped";
        else if (!isFilled) cls = "empty";
        else {
          txt = fv(M[i][v]);
          if (i > 0 && M[i][v] < M[i - 1][v]) cls = "imp"; else if (i > 0) cls = "same";
          if (st.phase === "node" && i === st.i && v === st.v) cls += " cur";
          if (finalPhase && st.phase === "cycle" && i === res.rows && res.negCycle && cycN[v]) cls += " cyc";
          if (finalPhase && st.phase === "detect" && i === res.rows && res.changed[i].indexOf(v) >= 0) cls += " cyc";
        }
        if (st.phase === "node" && i === st.i - 1 && depCols[v]) cls += " dep";
        h += "<td class='" + cls + "'>" + txt + "</td>";
      }
      h += "</tr>";
    }
    this.r("table").innerHTML = h + "</tbody>";
    // ---- narration
    var nm = this.nodeName.bind(this), m = ga.edges.length;
    if (st.phase === "init") {
      msg = "<b>Round 0.</b> With 0 edges, only <b>" + nm(ga.t) + "</b> itself is reachable from itself (length 0); every other node is ∞. Each new round allows one more edge: OPT(i, v) looks at the previous row only. There are " + N + " nodes and " + m + " edges, so a full run costs about " + m + " × " + N + " = " + (m * N) + " edge checks.";
    } else if (st.phase === "node") {
      var keep = M[st.i - 1][st.v], parts = st.cands.map(function (c) { return nm(st.v) + "→" + nm(c.w) + ": " + (c.c < 0 ? "(" + String(c.c).replace("-", "−") + ")" : c.c) + " + " + fv(M[st.i - 1][c.w]) + " = " + fv(c.val); });
      msg = "<b>Round " + st.i + ", node " + nm(st.v) + ".</b> Keep the old path: OPT(" + (st.i - 1) + ", " + nm(st.v) + ") = " + fv(keep) + ". ";
      msg += st.cands.length ? "Try each outgoing edge, <span style='color:var(--back);font-weight:600'>" + parts.join("; ") + "</span>. " : nm(st.v) + " has no outgoing edges. ";
      if (st.improved) { msg += "The best is <b>" + fv(M[st.i][st.v]) + "</b> via " + nm(st.v) + "→" + nm(ga.edges[st.used].v) + ": a shorter path using " + st.i + " edges. <span class='hl'>Improved.</span>"; kind = "augment"; }
      else msg += "Nothing beats " + fv(keep) + ", so OPT(" + st.i + ", " + nm(st.v) + ") = <b>" + fv(M[st.i][st.v]) + "</b>.";
    } else if (st.phase === "round") {
      var chg = res.changed[st.i].map(nm);
      msg = "<b>Round " + st.i + " finished.</b> " + (chg.length ? chg.length + " value" + (chg.length > 1 ? "s" : "") + " got smaller (" + chg.join(", ") + "). Edge checks so far: " + (m * st.i) + "." : "<b>Nothing changed in this round.</b> ");
      if (!chg.length) {
        if (res.stopped === st.i) msg += "Row " + st.i + " equals row " + (st.i - 1) + ", and each row depends only on the row before it, so no later row can differ. <b>Stopping early</b>" + (res.rows < N ? ": " + (N - res.rows) + " round" + (N - res.rows > 1 ? "s are" : " is") + " skipped." : ".");
        else msg += "Rows will not change from here on. With early stopping on, the algorithm would stop at this point.";
        kind = "level";
      } else if (st.i === N) msg += " This is the extra row n = " + N + ", used only to detect negative cycles.";
      if (chg.length && st.i === N - 1 && !res.hasNegCycle) kind = "advance";
    } else if (st.phase === "done") {
      msg = "<b>Done: no negative cycle.</b> " + (res.stopped > 0 ? "Round " + res.stopped + " changed nothing, so every OPT(i, v) from now on equals row " + (res.stopped - 1) + "." : "Row " + N + " equals row " + (N - 1) + " (no value improved), so the values have converged and no negative cycle exists (slide 63).") +
        " Distances to " + nm(ga.t) + " are in the last row; the <span style='color:var(--lvl);font-weight:600'>green</span> edges are each node’s first edge on a shortest path.";
      kind = "done";
    } else if (st.phase === "detect") {
      var chn = res.changed[res.rows].map(nm);
      msg = "<b>Row " + N + " is still improving.</b> OPT(" + N + ", v) &lt; OPT(" + (N - 1) + ", v) for " + chn.join(", ") + ". A shortest path with " + N + " edges has to repeat a node, and cutting out the repeated part would give a shorter path, so the repeated part must be a negative cycle (slide 63).";
      kind = "stuck";
    } else {
      var nc = res.negCycle, names = nc.nodes.map(nm), walk = nc.walk.map(nm);
      msg = "<b>Negative cycle found.</b> Start from " + nm(nc.start) + " in row " + N + " and follow the stored first edges: " + walk.join(" → ") + ". A node repeats, and the loop " + names.concat(names[0]).join(" → ") + " has total length <b>" + String(nc.total).replace("-", "−") + " &lt; 0</b>. Every walk that goes round it gets shorter, so those distances are not defined.";
      kind = "stuck";
    }
    narrate(this.r("narr"), kind, msg);
    var rowsDone = st.phase === "init" ? 0 : (st.phase === "node" ? st.i - 1 : (finalPhase ? res.rows : st.i));
    var edgeChecks = st.phase === "node" ? m * (st.i - 1) + Math.round(m * (st.v + 1) / N) : m * rowsDone;
    var cn = [["Round (rows computed)", rowsDone + " of " + N], ["Edge checks so far", edgeChecks], ["Full run would cost m·n", m * N], ["Improved in this round", st.phase === "round" ? res.changed[st.i].length : (st.phase === "node" ? (st.improved ? 1 : 0) : (finalPhase ? res.changed[res.rows].length : 0))]];
    if (finalPhase) cn.push(["Rounds saved by stopping early", res.stopped > 0 ? N - res.rows : 0, res.stopped > 0 && N - res.rows > 0 ? "good" : ""]);
    if (st.phase === "cycle" || st.phase === "detect") cn.push(["Negative cycle", "yes", "bad"]);
    else if (st.phase === "done") cn.push(["Negative cycle", "no", "good"]);
    counters(this.r("cnt"), cn);
    // results
    var rh = "";
    if (st.phase === "done") {
      rh = "<h4>Shortest distances to " + esc(nm(ga.t)) + " and the paths</h4><div class='table-scroll'><table class='sb'><thead><tr><th>from</th><th class='num'>distance</th><th>path</th></tr></thead><tbody>";
      for (v = 0; v < N; v++) {
        if (v === ga.t) continue; var d = res.dist[v];
        rh += "<tr><td><b>" + esc(nm(v)) + "</b></td><td class='num'>" + fv(d) + "</td><td>" + (d === INF ? "no path" : A.pathTo(res, this.tree, v).map(function (u) { return esc(nm(u)); }).join(" → ")) + "</td></tr>";
      }
      rh += "</tbody></table></div>";
    } else if (st.phase === "cycle") {
      rh = "<h4>The negative cycle</h4><p>" + res.negCycle.nodes.map(function (u) { return esc(nm(u)); }).concat(esc(nm(res.negCycle.nodes[0]))).join(" → ") + " &nbsp; lengths " + res.negCycle.edges.map(function (e) { return String(ga.edges[e].c).replace("-", "−"); }).join(" + ") + " = <b>" + String(res.negCycle.total).replace("-", "−") + "</b></p>";
    } else rh = "<p class='small-text muted'>Step to the end to see the distances and shortest paths, or the negative cycle.</p>";
    this.r("res").innerHTML = rh;
  };

  new Lab("bf1-root", ["neg", "direct", "star", "rand"], "neg");
  new Lab("bf2-root", ["c34", "c34off", "zero", "randneg"], "c34");
})();
