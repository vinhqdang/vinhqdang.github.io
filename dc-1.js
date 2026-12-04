/* Divide and Conquer I: mergesort tree, recurrence explorer, unrolling, counting inversions, selection. Needs dc-algo.js and dc-viz.js. */
(function () {
  "use strict";
  var DC = window.DC, V = window.DCViz, $ = V.$, svg = V.svg;

  function setNarr(id, html, kind) { var e = $(id); e.className = "narr" + (kind ? " k-" + kind : ""); e.innerHTML = html; }
  function fmt(x) {
    if (!isFinite(x)) return "∞";
    var a = Math.abs(x);
    if (a >= 1e12) return x.toExponential(2).replace("e+", "×10^");
    if (a >= 1e9) return trim(x / 1e9) + "G";
    if (a >= 1e6) return trim(x / 1e6) + "M";
    if (a >= 1e4) return trim(x / 1e3) + "k";
    return trim(x);
  }
  function trim(x) { return String(Math.round(x * 100) / 100); }
  function ceilLog2(n) { return n <= 1 ? 0 : Math.ceil(Math.log(n) / Math.LN2 - 1e-12); }
  function ord(k) { var m = k % 100, t = m >= 11 && m <= 13 ? "th" : ["th", "st", "nd", "rd"][k % 10] || "th"; return k + t; }
  function range(lo, hi) { return lo === hi - 1 ? "position " + (lo + 1) : "positions " + (lo + 1) + "–" + hi; }

  /* ================================================================ MSView: recursion tree with array bars */
  function MSView(svgEl, matrixEl) { this.svg = svgEl; this.matrixEl = matrixEl; }
  MSView.prototype.setTrace = function (tr) {
    var self = this, n = tr.nodes[0].hi, W = 760, pad = 4, D = 0, maxV = 1;
    this.tr = tr; this.rowH = 66; this.bh = 42;
    tr.nodes.forEach(function (nd) { D = Math.max(D, nd.depth + 1); });
    tr.steps[0].cur[0].forEach(function (it) { maxV = Math.max(maxV, Math.abs(it.v)); });
    this.maxV = maxV;
    this.svg.setAttribute("viewBox", "0 0 " + W + " " + (D * this.rowH + 6));
    this.svg.innerHTML = "";
    var gE = svg("g", null, this.svg), gN = svg("g", null, this.svg);
    this.edges = {};
    this.nodes = tr.nodes.map(function (nd) {
      var x0 = pad + nd.lo / n * (W - 2 * pad), w = (nd.hi - nd.lo) / n * (W - 2 * pad) - 5, y0 = nd.depth * self.rowH + 2;
      var g = svg("g", { "class": "ms-node" }, gN), r = svg("rect", { x: x0, y: y0, width: Math.max(w, 6), height: self.rowH - 10, rx: 7, "class": "ms-box" }, g);
      var cnt = nd.hi - nd.lo, bars = [], bw = w / cnt;
      for (var q = 0; q < cnt; q++) {
        var bg = svg("g", null, g), br = svg("rect", { "class": "ms-bar", x: x0 + q * bw + 1.5, width: Math.max(bw - 3, 2), rx: 2 }, bg), tx = svg("text", { "class": "ms-val", x: x0 + q * bw + bw / 2, "text-anchor": "middle" }, bg);
        bars.push({ g: bg, r: br, t: tx });
      }
      nd.x0 = x0; nd.w = w; nd.y0 = y0; nd.bw = bw;
      return { g: g, box: r, bars: bars, nd: nd };
    });
    tr.nodes.forEach(function (nd) {
      if (nd.parent >= 0) {
        var p = tr.nodes[nd.parent];
        self.edges[nd.id] = svg("line", { "class": "ms-edge", x1: p.x0 + p.w / 2, y1: p.y0 + self.rowH - 10, x2: nd.x0 + nd.w / 2, y2: nd.y0 }, gE);
      }
    });
    this.buildMatrix();
  };
  MSView.prototype.buildMatrix = function () {
    var box = this.matrixEl; if (!box) return;
    var tr = this.tr, n = tr.nodes[0].hi, vals = tr.steps[0].cur[0], cs = n > 12 ? 17 : 22, S = n * cs + 30;
    box.innerHTML = "";
    var s = svg("svg", { viewBox: "0 0 " + S + " " + S, "class": "ms-matrix", role: "img", "aria-label": "Triangle of all pairs; dots mark inversions" }, box);
    this.cells = {};
    for (var i = 0; i < n; i++) {
      svg("text", { x: 24 + i * cs + cs / 2, y: 12, "text-anchor": "middle", "class": "mx-lab" }, s).textContent = vals[i].v;
      svg("text", { x: 14, y: 24 + i * cs + cs / 2 + 4, "text-anchor": "middle", "class": "mx-lab" }, s).textContent = vals[i].v;
      for (var j = i + 1; j < n; j++) {
        var inv = vals[i].v > vals[j].v;
        svg("rect", { x: 24 + j * cs + 1, y: 24 + i * cs + 1, width: cs - 2, height: cs - 2, rx: 3, "class": "mx-cell" }, s);
        if (inv) this.cells[i + "," + j] = svg("circle", { cx: 24 + j * cs + cs / 2, cy: 24 + i * cs + cs / 2, r: cs / 2 - 4.5, "class": "mx-dot" }, s);
      }
    }
  };
  MSView.prototype.draw = function (st, inv) {
    var self = this, tr = this.tr, bh = this.bh, nodes = this.nodes, kidsOf = null;
    var active = st.node, merging = st.kind === "take" || st.kind === "flush" || st.kind === "merged";
    var role = {}; /* node id -> function(idx) -> class */
    if (st.kind === "take" || st.kind === "flush" || st.kind === "merged") {
      var kd = tr.nodes[st.node].kids;
      if (kd.length) {
        role[kd[0]] = function (q) {
          if (st.kind === "take") {
            if (!st.took || true) {
              if (st.took === "L" && q === st.cmpA) return "win";
              if (st.took === "R" && q === st.cmpA) return inv ? "lose" : "lose";
              if (st.took === "R" && inv && q >= st.i) return "inv";
            }
          }
          return q < st.i ? "used" : "";
        };
        role[kd[1]] = function (q) {
          if (st.kind === "take") {
            if (st.took === "R" && q === st.cmpB) return "win";
            if (st.took === "L" && q === st.cmpB) return "lose";
          }
          return q < st.j ? "used" : "";
        };
      }
    }
    nodes.forEach(function (o, id) {
      var s = st.status[id], items = st.cur[id], nd = o.nd;
      o.g.style.display = s === 0 ? "none" : "";
      if (self.edges[id]) self.edges[id].style.display = s === 0 ? "none" : "";
      if (s === 0) return;
      var cls = "ms-box" + (s === 2 ? " sorted" : "") + (id === active && st.kind !== "done" ? " active" : "");
      o.box.setAttribute("class", cls);
      var shown = items.length;
      if (id === st.node && (st.kind === "take" || st.kind === "flush")) shown = st.outLen;
      var yb = nd.y0 + self.rowH - 14;
      o.bars.forEach(function (b, q) {
        if (q >= shown) { b.g.style.display = "none"; return; }
        b.g.style.display = "";
        var it = items[q], h = Math.max(5, Math.abs(it.v) / self.maxV * bh);
        b.r.setAttribute("y", yb - h); b.r.setAttribute("height", h);
        var c = "ms-bar";
        if (role[id]) { var r = role[id](q); if (r) c += " " + r; }
        if (id === st.node && (st.kind === "take" || st.kind === "flush") && q === shown - 1 && st.kind === "take") c += " fresh";
        b.r.setAttribute("class", c);
        b.t.textContent = nd.bw >= 15 ? it.v : ""; b.t.setAttribute("y", yb - h - 3);
      });
    });
    /* pair matrix */
    if (this.cells) {
      var cur = {};
      (st.pairs || []).forEach(function (p) { cur[p[0].id + "," + p[1].id] = true; });
      var done = {}, k;
      for (k = 0; k < st.pairsDone; k++) done[tr.pairs[k][0].id + "," + tr.pairs[k][1].id] = true;
      for (var key in this.cells) this.cells[key].setAttribute("class", "mx-dot" + (cur[key] ? " now" : done[key] ? " done" : ""));
    }
  };

  function msNarr(st, tr, inv) {
    var nodes = tr.nodes, nd = nodes[st.node], n = nodes[0].hi, h;
    function vs(list) { return list.map(function (x) { return x.v; }).join(", "); }
    if (st.kind === "start") return ["The input has <b>" + n + "</b> numbers. Divide and conquer: split in half, solve each half recursively, then <b>merge</b> the two answers. Press <b>▶|</b> to take a step.", "divide"];
    if (st.kind === "divide") {
      var L = nodes[nd.kids[0]], R = nodes[nd.kids[1]];
      return ["<b>Divide</b> " + range(nd.lo, nd.hi) + " (size " + (nd.hi - nd.lo) + ") into a left half of size " + (L.hi - L.lo) + " and a right half of size " + (R.hi - R.lo) + "." + ((L.kids.length === 0 || R.kids.length === 0) ? " A piece with one element is already sorted, so the recursion stops there." : ""), "divide"];
    }
    if (st.kind === "take") {
      var a = st.A[st.cmpA].v, b = st.B[st.cmpB].v;
      h = "<b>Compare</b> the front of the left run (<b>" + a + "</b>) with the front of the right run (<b>" + b + "</b>). ";
      if (st.took === "L") return [h + "<b>" + a + " ≤ " + b + "</b>, so copy " + a + " to the output." + (inv ? " Nothing to count: the left element is not bigger than the right one." : ""), "merge"];
      if (inv) {
        var k = st.pairs.length;
        return [h + "<b>" + b + " &lt; " + a + "</b>, so copy " + b + " to the output. " + k + " element" + (k > 1 ? "s" : "") + " of the left run (" + vs(st.A.slice(st.i)) + ") " + (k > 1 ? "are" : "is") + " still waiting, all bigger than " + b + " and all before it in the input. That is <b>" + k + " inversion" + (k > 1 ? "s" : "") + "</b>: " + st.pairs.map(function (p) { return "(" + p[0].v + ", " + b + ")"; }).join(" "), "inv"];
      }
      return [h + "<b>" + b + " &lt; " + a + "</b>, so copy " + b + " to the output.", "merge"];
    }
    if (st.kind === "flush") return ["One run is empty, so copy the rest of the other run as it is. <b>No comparisons needed.</b>" + (inv ? " Left-over left elements are smaller than everything already taken from the right, so they add no inversions." : ""), "merge"];
    if (st.kind === "merged") return [range(nd.lo, nd.hi) + " " + (nd.hi - nd.lo > 1 ? "are now <b>sorted</b>" : "is sorted") + ". Merging runs of sizes " + (st.A ? st.A.length + " and " + st.B.length : "") + " takes at most " + (st.A ? st.A.length + st.B.length - 1 : "") + " comparisons. Go back up one level.", "merge"];
    return ["Done: the array is sorted after <b>" + st.cmp + "</b> comparisons" + (inv ? " and we counted <b>" + st.inv + " inversions</b>" : " (the bound is n⌈log₂ n⌉ = " + n * ceilLog2(n) + ")") + ".", "done"];
  }

  /* ================================================================ 1. mergesort */
  function initSort() {
    var view = new MSView($("ms-svg")), tr, player, shapes = [], seedN = 1;
    var presets = [
      { id: "algo", name: "ALGORITHMS as ranks (slide 6)", make: function () { return [1, 5, 2, 7, 8, 4, 10, 3, 6, 9]; } },
      { id: "rand8", name: "Random, 8 numbers", make: function () { return rnd(8); } },
      { id: "rand16", name: "Random, 16 numbers", make: function () { return rnd(16); } },
      { id: "sorted", name: "Already sorted, 8", make: function () { return [1, 2, 3, 4, 5, 6, 7, 8]; } },
      { id: "rev", name: "Reverse sorted, 8", make: function () { return [8, 7, 6, 5, 4, 3, 2, 1]; } },
      { id: "same", name: "All equal, 8", make: function () { return [5, 5, 5, 5, 5, 5, 5, 5]; } },
      { id: "alt", name: "Perfect riffle: 1 3 5 7 2 4 6 8", make: function () { return [1, 3, 5, 7, 2, 4, 6, 8]; } }
    ];
    function rnd(n) { return V.shuffle(Array.from({ length: n }, function (_, i) { return i + 1; }), DC.rng(V.rndSeed())); }
    V.fillSelect($("ms-preset"), presets);
    function load(list) {
      tr = DC.msTrace(list); view.setTrace(tr);
      player.load(tr.steps);
      shapeTable(list.length);
    }
    function apply() {
      var p = V.parseNums($("ms-input").value, 2, 16, 1, 99);
      if (p.error) { $("ms-err").textContent = p.error; return; }
      $("ms-err").textContent = ""; load(p.list);
    }
    player = new V.Player($("ms-player"), function (st) {
      view.draw(st, false);
      var nr = msNarr(st, tr, false); setNarr("ms-narr", nr[0], nr[1]);
      var n = tr.nodes[0].hi, merges = 0;
      for (var i = 0; i < st.status.length; i++) if (st.status[i] === 2 && tr.nodes[i].kids.length) merges++;
      V.counters($("ms-cnt"), [["Comparisons so far", st.cmp], ["Merges finished", merges + " / " + (n - 1)], ["Bound n⌈log₂ n⌉", n * ceilLog2(n)], ["Recursion depth", ceilLog2(n) + " levels of splitting"]]);
    });
    function shapeTable(n) {
      var rows = [["Sorted", Array.from({ length: n }, function (_, i) { return i + 1; })], ["Reversed", Array.from({ length: n }, function (_, i) { return n - i; })], ["Random (one example)", rnd(n)], ["All equal", Array.from({ length: n }, function () { return 1; })]];
      $("ms-shape").innerHTML = "<thead><tr><th>Input shape (n = " + n + ")</th><th class='num'>Comparisons</th><th class='num'>n⌈log₂ n⌉ − 2<sup>⌈log₂ n⌉</sup> + 1 (worst case)</th></tr></thead><tbody>" +
        rows.map(function (r) { return "<tr><td>" + r[0] + "</td><td class='num'>" + DC.msTrace(r[1]).comparisons + "</td><td class='num'>" + (n * ceilLog2(n) - Math.pow(2, ceilLog2(n)) + 1) + "</td></tr>"; }).join("") + "</tbody>";
    }
    $("ms-apply").addEventListener("click", apply);
    $("ms-input").addEventListener("keydown", function (e) { if (e.key === "Enter") apply(); });
    $("ms-preset").addEventListener("change", function () { var p = presets.filter(function (x) { return x.id === $("ms-preset").value; })[0]; $("ms-input").value = p.make().join(", "); apply(); });
    $("ms-random").addEventListener("click", function () { $("ms-input").value = rnd(+$("ms-n").value).join(", "); apply(); });
    $("ms-n").addEventListener("input", function () { $("ms-n-out").textContent = $("ms-n").value; });
    $("ms-input").value = presets[0].make().join(", "); apply();
  }

  /* ================================================================ 2. recurrence explorer */
  function fText(d, k) {
    var s = d === 0 ? "1" : d === 1 ? "n" : "n<sup>" + d + "</sup>";
    if (k) s = (d === 0 ? "" : s + " ") + "log n";
    return s;
  }
  function initRecur() {
    var tre = $("rc-tree"), bar = $("rc-bars"), player;
    var presets = [
      { id: "ms", name: "Mergesort: 2T(n/2) + n", a: 2, b: 2, d: 1, k: 0 },
      { id: "bs", name: "Binary search: T(n/2) + 1", a: 1, b: 2, d: 0, k: 0 },
      { id: "kar", name: "Karatsuba: 3T(n/2) + n", a: 3, b: 2, d: 1, k: 0 },
      { id: "dc4", name: "Four-product multiplication: 4T(n/2) + n", a: 4, b: 2, d: 1, k: 0 },
      { id: "str", name: "Strassen: 7T(n/2) + n²", a: 7, b: 2, d: 2, k: 0 },
      { id: "mm8", name: "Block matrix mult.: 8T(n/2) + n²", a: 8, b: 2, d: 2, k: 0 },
      { id: "ex3", name: "Slide example: 48T(n/4) + n³", a: 48, b: 4, d: 3, k: 0 },
      { id: "top", name: "Root-heavy: 2T(n/2) + n²", a: 2, b: 2, d: 2, k: 0 },
      { id: "lg", name: "Not covered by the simple theorem: 2T(n/2) + n log n", a: 2, b: 2, d: 1, k: 1 }
    ];
    V.fillSelect($("rc-preset"), presets);
    function params() { return { a: +$("rc-a").value, b: +$("rc-b").value, d: +$("rc-d").value, k: $("rc-k").checked ? 1 : 0, L: +$("rc-L").value }; }
    function setP(p) { $("rc-a").value = p.a; $("rc-b").value = p.b; $("rc-d").value = p.d; $("rc-k").checked = !!p.k; rebuild(); }
    function rebuild() {
      var p = params(); $("rc-a-out").textContent = p.a; $("rc-L-out").textContent = p.L;
      var info = DC.levelInfo(p.a, p.b, p.d, p.k, p.L), steps = [];
      for (var i = 0; i <= p.L + 1; i++) steps.push(i);
      player.load(steps);
      player.go(steps.length - 1);
    }
    function show(p, info, upto) {
      var m = DC.master(p.a, p.b, p.d, p.k), n = Math.pow(p.b, p.L), rowH = 34, rows = p.L + 1, H = rows * rowH + 40, W = 420;
      /* tree */
      tre.setAttribute("viewBox", "0 0 " + W + " " + H); tre.innerHTML = "";
      var prev = null, i, j;
      for (i = 0; i <= Math.min(upto, p.L); i++) {
        var cnt = Math.min(info[i].count, 36), y = 22 + i * rowH, xs = [];
        svg("text", { x: 4, y: y + 4, "class": "rt-lab" }, tre).textContent = "i=" + i;
        for (j = 0; j < cnt; j++) xs.push(48 + (j + 0.5) * (W - 56) / cnt);
        if (prev) for (j = 0; j < cnt; j++) { var par = Math.floor(j / p.a); if (par < prev.xs.length && info[i].count <= 36) svg("line", { x1: prev.xs[par], y1: prev.y + 6, x2: xs[j], y2: y - 6, "class": "rt-edge" }, tre); }
        var cls = "rt-node" + (i === upto ? " now" : "") + (i === p.L ? " leaf" : "");
        for (j = 0; j < cnt; j++) svg("circle", { cx: xs[j], cy: y, r: Math.max(2.4, Math.min(7, (W - 56) / cnt / 2.4)), "class": cls }, tre);
        if (info[i].count > 36) svg("text", { x: W - 4, y: y - 9, "text-anchor": "end", "class": "rt-more" }, tre).textContent = "… " + fmt(info[i].count) + " nodes";
        prev = { xs: xs, y: y };
      }
      /* bars */
      bar.setAttribute("viewBox", "0 0 " + 520 + " " + H); bar.innerHTML = "";
      var maxW = 0, tot = 0; info.forEach(function (x) { maxW = Math.max(maxW, x.work); });
      for (i = 0; i <= Math.min(upto, p.L); i++) {
        var y2 = 22 + i * rowH, len = Math.max(2, info[i].work / maxW * 270), dom = (m.kind === "root" && i === 0) || (m.kind === "leaves" && i === p.L) || (m.kind === "balanced");
        svg("rect", { x: 112, y: y2 - 10, width: len, height: 20, rx: 3, "class": "lv-bar" + (dom && upto > p.L ? " dom" : "") + (i === upto ? " now" : "") }, bar);
        svg("text", { x: 4, y: y2 + 4, "class": "lv-t" }, bar).textContent = (i === p.L ? "leaves: " : "") + fmt(info[i].count) + " × " + (i === p.L ? "1" : fmt(info[i].each));
        svg("text", { x: 116 + len, y: y2 + 4, "class": "lv-v" }, bar).textContent = fmt(info[i].work);
        tot += info[i].work;
      }
      if (upto > p.L) {
        var all = info.reduce(function (s, x) { return s + x.work; }, 0);
        svg("text", { x: 4, y: H - 8, "class": "lv-sum" }, bar).textContent = "Sum of all levels: T(n) = " + fmt(all);
      }
    }
    function panel(p, info, upto) {
      var m = DC.master(p.a, p.b, p.d, p.k), n = Math.pow(p.b, p.L), r = DC.ratio(p.a, p.b, p.d), c = m.crit;
      var all = info.reduce(function (s, x) { return s + x.work; }, 0);
      ["root", "balanced", "leaves"].forEach(function (kd) { $("rc-case-" + kd).className = "case-box" + (m.kind === kd ? " on" : ""); });
      $("rc-theta").innerHTML = "T(n) = <b>" + DC.thetaText(m) + "</b>";
      var rtxt = p.k ? "With the log factor the ratio is only roughly constant per level." : "Each level does <b>" + trim(r) + "×</b> the work of the level above it.";
      $("rc-facts").innerHTML = "n = " + p.b + "<sup>" + p.L + "</sup> = " + fmt(n) + " · c = log<sub>" + p.b + "</sub>" + p.a + " = <b>" + trim(c) + "</b> (this is the exponent of the number of leaves, n<sup>c</sup>) · f(n) = " + fText(p.d, p.k) + " has exponent <b>" + p.d + "</b>. " + rtxt;
      V.counters($("rc-cnt"), [["Levels", p.L + 1], ["Leaves a<sup>L</sup>", fmt(Math.pow(p.a, p.L))], ["Exact T(n), T(1)=1", fmt(all)], ["n^" + trim(m.pow) + (m.logpow ? " log" + (m.logpow > 1 ? "^" + m.logpow : "") + " n" : ""), fmt(Math.pow(n, m.pow) * (m.logpow ? Math.pow(Math.log(n) / Math.LN2, m.logpow) : 1))]]);
      var txt;
      if (upto === 0) txt = "<b>Level 0</b> is the root: one problem of size n = " + fmt(n) + ", doing f(n) = " + fmt(info[0].each) + " work to split and combine.";
      else if (upto <= p.L) {
        var lv = info[upto], pv = info[upto - 1];
        txt = "<b>Level " + upto + "</b>: " + fmt(lv.count) + " (= " + p.a + "<sup>" + upto + "</sup>) subproblems of size " + fmt(lv.size) + (upto === p.L ? ", the <b>leaves</b>, costing 1 each" : ", each costing " + fmt(lv.each)) + ". Level work = <b>" + fmt(lv.work) + "</b>, which is " + trim(lv.work / pv.work) + "× the level above.";
      } else {
        var dm = m.kind === "root" ? "the <b>root level</b> dominates: work shrinks geometrically going down, so the total is a constant times f(n)" : m.kind === "leaves" ? "the <b>leaves</b> dominate: work grows geometrically going down, so the total is a constant times the last level, n<sup>c</sup>" : "<b>every level costs about the same</b>, so the total is (work per level) × (number of levels = log n)";
        txt = "<b>Add up the levels.</b> Here " + dm + (p.k && m.kind !== "leaves" ? ". (The log n in f adds one more log factor.)" : ".") + " Master theorem: " + DC.thetaText(m) + ".";
      }
      setNarr("rc-narr", txt, m.kind === "leaves" ? "scale" : m.kind === "root" ? "advance" : "augment");
    }
    player = new V.Player($("rc-player"), function (st) {
      var p = params(), info = DC.levelInfo(p.a, p.b, p.d, p.k, p.L);
      show(p, info, st); panel(p, info, st);
    });
    ["rc-a", "rc-b", "rc-d", "rc-k", "rc-L"].forEach(function (id) { $(id).addEventListener("input", rebuild); $(id).addEventListener("change", rebuild); });
    $("rc-preset").addEventListener("change", function () { setP(presets.filter(function (x) { return x.id === $("rc-preset").value; })[0]); });
    setP(presets[0]);
  }

  /* ================================================================ 3. unrolling and telescoping */
  function initUnroll() {
    function build() {
      var L = +$("un-L").value, j = +$("un-j").value, n = Math.pow(2, L);
      $("un-L-out").textContent = L; $("un-j").max = L; if (j > L) { j = L; $("un-j").value = L; } $("un-j-out").textContent = j;
      var lines = [], i, T = [0];
      for (i = 1; i <= L; i++) T[i] = 2 * T[i - 1] + Math.pow(2, i);
      lines.push("T(" + n + ") = 2·T(" + n / 2 + ") + " + n);
      /* unrolling: after i steps: 2^i T(n/2^i) + i n */
      for (i = 1; i <= Math.min(j, L); i++) lines.push("= " + Math.pow(2, i) + "·T(" + n / Math.pow(2, i) + ") + " + i + "·" + n + (i === L ? "   (size 1 reached)" : ""));
      if (j >= L) lines.push("= " + n + "·T(1) + " + L + "·" + n + " = 0 + " + L * n + " = <b>" + L * n + "</b>   (T(1) = 0: one number needs no comparison)");
      var tel = [];
      tel.push("Divide the recurrence by n: T(n)/n = T(n/2)/(n/2) + 1. Now the same step applies at every size.");
      for (i = 0; i < Math.min(j, L); i++) tel.push("T(" + n / Math.pow(2, i) + ")/" + n / Math.pow(2, i) + " = T(" + n / Math.pow(2, i + 1) + ")/" + n / Math.pow(2, i + 1) + " + 1");
      if (j >= L) tel.push("Add all " + L + " lines: the middle terms cancel (<b>telescope</b>) and leave T(" + n + ")/" + n + " = T(1)/1 + " + L + " = " + L + ". So T(" + n + ") = " + n + " · " + L + " = <b>" + n * L + "</b> = n log₂ n.");
      $("un-lines").innerHTML = lines.map(function (l) { return "<div>" + l + "</div>"; }).join("");
      $("un-tel").innerHTML = tel.map(function (l) { return "<div>" + l + "</div>"; }).join("");
      var exact = DC.exactT(2, 2, 1, 0, L) - n; /* exactT uses leaf cost 1 */
      $("un-check").textContent = "Check against the exact recurrence computed by the program: T(" + n + ") = " + T[L] + (T[L] === L * n ? " ✓" : " ✗");
      setNarr("un-narr", j === 0 ? "Start with the recurrence. Each press of the slider replaces T of a bigger size by its own definition, one level of the recursion tree at a time." : j < L ? "After <b>" + j + "</b> substitutions we pay <b>" + j + "·n</b> in total for the " + j + " levels we have unrolled (every level costs n) and still owe 2<sup>" + j + "</sup>·T(n/2<sup>" + j + "</sup>)." : "All levels unrolled: <b>log₂ n levels × n per level</b>. The right-hand column proves the same thing by telescoping.", "scale");
    }
    $("un-L").addEventListener("input", build); $("un-j").addEventListener("input", build);
    $("un-all").addEventListener("click", function () { $("un-j").value = $("un-j").max; build(); });
    build();
    /* geometric series table */
    var cases = [
      ["r = a/b<sup>c</sup> &lt; 1", "terms shrink; the first term (the root, f(n)) dominates", "Θ(f(n))", "root-heavy"],
      ["r = 1", "all L+1 terms are equal", "Θ(f(n) log n)", "balanced"],
      ["r &gt; 1", "terms grow; the last term (the leaves) dominates", "Θ(f(n)·r<sup>L</sup>) = Θ(n<sup>log<sub>b</sub> a</sup>)", "leaf-heavy"]
    ];
    $("un-geo").innerHTML = "<thead><tr><th>Ratio</th><th>What the geometric series does</th><th class='num'>Total</th><th>Master theorem name</th></tr></thead><tbody>" + cases.map(function (c) { return "<tr><td>" + c[0] + "</td><td>" + c[1] + "</td><td class='num'>" + c[2] + "</td><td>" + c[3] + "</td></tr>"; }).join("") + "</tbody>";
  }

  /* ================================================================ 4. counting inversions */
  function initInv() {
    var view = new MSView($("iv-svg"), $("iv-matrix")), tr, player;
    var presets = [
      { id: "s22", name: "Slide 22: 1 5 4 8 10 2 6 9 3 7 (17 inversions)", list: [1, 5, 4, 8, 10, 2, 6, 9, 3, 7] },
      { id: "s20", name: "Slide 20: 1 3 4 2 5 (2 inversions)", list: [1, 3, 4, 2, 5] },
      { id: "rev", name: "Reverse sorted, 8 (maximum: 28)", list: [8, 7, 6, 5, 4, 3, 2, 1] },
      { id: "sorted", name: "Sorted, 8 (zero)", list: [1, 2, 3, 4, 5, 6, 7, 8] },
      { id: "rand", name: "Random, 12", list: null }
    ];
    V.fillSelect($("iv-preset"), presets);
    function rnd(n) { return V.shuffle(Array.from({ length: n }, function (_, i) { return i + 1; }), DC.rng(V.rndSeed())); }
    function load(list) {
      tr = DC.msTrace(list); view.setTrace(tr); player.load(tr.steps);
      var br = DC.countInversionsBrute(list);
      $("iv-brute").innerHTML = "<b>Brute force</b> checks every pair (i, j) with i &lt; j: <b>" + br.comparisons + "</b> checks for n = " + list.length + ", finds <b>" + br.count + "</b> inversions. Merge-and-count finds the same number with <b>" + tr.comparisons + "</b> comparisons.";
      growth();
    }
    function apply() {
      var p = V.parseNums($("iv-input").value, 2, 14, 1, 99);
      if (p.error) { $("iv-err").textContent = p.error; return; }
      $("iv-err").textContent = ""; load(p.list);
    }
    player = new V.Player($("iv-player"), function (st) {
      view.draw(st, true);
      var nr = msNarr(st, tr, true); setNarr("iv-narr", nr[0], nr[1]);
      var n = tr.nodes[0].hi;
      V.counters($("iv-cnt"), [["Inversions counted", st.inv + " / " + tr.inversions, st.kind === "done" ? "good" : ""], ["Counted at this step", "+" + (st.pairs ? st.pairs.length : 0)], ["Merge comparisons", st.cmp], ["Brute-force pair checks", n * (n - 1) / 2]]);
    });
    function growth() {
      var rows = [8, 16, 32, 64, 128, 256, 512, 1024], rr = DC.rng(7);
      $("iv-growth").innerHTML = "<thead><tr><th class='num'>n</th><th class='num'>Brute-force checks n(n−1)/2</th><th class='num'>Merge-and-count comparisons (random input)</th><th class='num'>Ratio</th></tr></thead><tbody>" +
        rows.map(function (n) {
          var a = V.shuffle(Array.from({ length: n }, function (_, i) { return i; }), rr), t = DC.msTrace(a);
          return "<tr><td class='num'>" + n + "</td><td class='num'>" + n * (n - 1) / 2 + "</td><td class='num'>" + t.comparisons + "</td><td class='num'>" + trim(n * (n - 1) / 2 / t.comparisons) + "×</td></tr>";
        }).join("") + "</tbody>";
    }
    $("iv-apply").addEventListener("click", apply);
    $("iv-input").addEventListener("keydown", function (e) { if (e.key === "Enter") apply(); });
    $("iv-preset").addEventListener("change", function () { var p = presets.filter(function (x) { return x.id === $("iv-preset").value; })[0]; $("iv-input").value = (p.list || rnd(12)).join(", "); apply(); });
    $("iv-random").addEventListener("click", function () { $("iv-input").value = rnd(+$("iv-n").value).join(", "); apply(); });
    $("iv-n").addEventListener("input", function () { $("iv-n-out").textContent = $("iv-n").value; });
    $("iv-input").value = presets[0].list.join(", "); apply();
  }

  /* ================================================================ 5. selection / median of medians */
  function initSelect() {
    var player, res, list, kk, strat;
    var slideCols = [[29, 22, 28, 14, 45], [10, 44, 23, 9, 39], [38, 52, 6, 5, 50], [37, 11, 26, 3, 15], [2, 53, 40, 54, 25], [55, 12, 19, 30, 16], [18, 13, 1, 48, 41], [24, 43, 46, 47, 17], [34, 20, 31, 32, 22], [35, 4, 49, 51, 7], [36, 27, 8, 21]];
    var presets = [
      { id: "slide", name: "Slide 45: the 54-element example, median", make: function () { return [].concat.apply([], slideCols); }, k: 27 },
      { id: "rand", name: "Random 30 numbers, median", make: function () { return rnd(30); }, k: 15 },
      { id: "sorted", name: "Sorted 1..40, k = 40, try ‘first element’ pivot", make: function () { return Array.from({ length: 40 }, function (_, i) { return i + 1; }); }, k: 40, strat: "first" },
      { id: "dups", name: "Many duplicates (values 1–5), 30 numbers", make: function () { var r = DC.rng(V.rndSeed()); return Array.from({ length: 30 }, function () { return 1 + Math.floor(r() * 5); }); }, k: 15 }
    ];
    function rnd(n) { return V.shuffle(Array.from({ length: n }, function (_, i) { return i + 1; }), DC.rng(V.rndSeed())); }
    V.fillSelect($("sl-preset"), presets);
    function build(ls, k, st) {
      list = ls; kk = k; strat = st; res = DC.selectTrace(ls, k, st, 5);
      var steps = [];
      res.rounds.forEach(function (rd, ri) {
        var last = ri === res.rounds.length - 1;
        steps.push({ r: ri, ph: "start" });
        if (rd.base) { steps.push({ r: ri, ph: "base" }); return; }
        if (rd.groups) { steps.push({ r: ri, ph: "groups" }); steps.push({ r: ri, ph: "medians" }); }
        steps.push({ r: ri, ph: "pivot" }); steps.push({ r: ri, ph: "partition" }); steps.push({ r: ri, ph: last ? "found" : "keep" });
      });
      player.load(steps);
      var sorted = list.slice().sort(function (a, b) { return a - b; });
      $("sl-check").textContent = "Check by sorting: the " + ord(k) + " smallest is " + sorted[k - 1] + (sorted[k - 1] === res.answer ? " ✓" : " ✗");
      $("sl-hist").innerHTML = "<thead><tr><th class='num'>Round</th><th class='num'>Size n</th><th class='num'>Looking for k</th><th class='num'>Pivot</th><th class='num'>&lt; pivot</th><th class='num'>= pivot</th><th class='num'>&gt; pivot</th><th>Keep</th><th class='num'>Compares in round</th></tr></thead><tbody>" +
        res.rounds.map(function (rd, i) { return "<tr><td class='num'>" + (i + 1) + "</td><td class='num'>" + rd.n + "</td><td class='num'>" + rd.k + "</td>" + (rd.base ? "<td colspan='6'>n ≤ 5: sort and read off the answer " + rd.answer + "</td>" : "<td class='num'>" + rd.pivot + "</td><td class='num'>" + rd.less.length + "</td><td class='num'>" + rd.equal.length + "</td><td class='num'>" + rd.greater.length + "</td><td>" + (rd.side === "found" ? "done: pivot is the answer" : rd.side === "less" ? "the “&lt;” part (" + rd.less.length + ", " + Math.round(rd.less.length / rd.n * 100) + "% of n)" : "the “&gt;” part (" + rd.greater.length + ", " + Math.round(rd.greater.length / rd.n * 100) + "% of n)") + "</td><td class='num'>" + (rd.endCmp - rd.startCmp) + "</td>") + "</tr>"; }).join("") + "</tbody>";
    }
    function chip(v, cls, title) { return '<span class="dchip ' + (cls || "") + '"' + (title ? ' title="' + title + '"' : "") + ">" + v + "</span>"; }
    function draw(s) {
      var rd = res.rounds[s.r], ph = s.ph, html = "", cmpNow, p = rd.pivot, narr, kind = "find";
      var strategyName = strat === "mom" ? "median of medians" : strat === "first" ? "first element" : "random element";
      if (ph === "start") cmpNow = rd.startCmp; else if (ph === "groups" || ph === "medians") cmpNow = rd.afterGroups; else if (ph === "pivot") cmpNow = rd.afterPivot; else cmpNow = rd.endCmp;
      if (rd.base) cmpNow = ph === "start" ? rd.startCmp : rd.endCmp;
      function plain(cls) { return rd.arr.map(function (v, i) { return chip(v, cls ? cls(v, i) : ""); }).join(""); }
      if (ph === "start") {
        html = '<div class="dchips">' + plain() + "</div>";
        narr = "<b>Round " + (s.r + 1) + ".</b> " + rd.n + " elements remain and we want the <b>" + ord(rd.k) + " smallest</b>. " + (rd.base ? "That is five or fewer, so we can simply sort them." : "Plan: choose a pivot p, split into “&lt; p”, “= p”, “&gt; p”, and keep only the part that contains the answer. Pivot rule: <b>" + strategyName + "</b>.");
      } else if (ph === "base") {
        html = '<div class="dchips">' + rd.sorted.map(function (v, i) { return chip(v, i === rd.k - 1 ? "ans" : ""); }).join("") + "</div>";
        narr = "Sorted the last few elements (" + (rd.endCmp - rd.startCmp) + " comparisons). The " + ord(rd.k) + " one is <b>" + rd.answer + "</b>."; kind = "done";
      } else if (ph === "groups") {
        html = '<div class="gcols">' + rd.groups.map(function (g, gi) { return '<div class="gcol">' + g.map(function (v) { return chip(v); }).join("") + "</div>"; }).join("") + "</div>";
        narr = "<b>Group</b> the elements into " + rd.groups.length + " groups of 5 (the last may be smaller) and sort each group (columns, smallest at the top). That costs at most 7 comparisons per group, so O(n) in total."; kind = "scale";
      } else if (ph === "medians") {
        html = '<div class="gcols">' + rd.groups.map(function (g, gi) { var mi = (g.length - 1) >> 1; return '<div class="gcol">' + g.map(function (v, i) { return chip(v, i === mi ? "med" : ""); }).join("") + "</div>"; }).join("") + "</div>";
        narr = "The middle element of each group is its <b>median</b> (highlighted): " + rd.medians.join(", ") + "."; kind = "scale";
      } else if (ph === "pivot") {
        if (rd.groups) {
          html = '<div class="gcols">' + rd.groups.map(function (g, gi) {
            var mi = (g.length - 1) >> 1, med = rd.medians[gi];
            return '<div class="gcol">' + g.map(function (v, i) {
              var cls = i === mi ? "med" : "";
              if (v === p && i === mi && med === p) cls = "pivot";
              else if (med <= p && i <= mi) cls += " small-g"; else if (med >= p && i >= mi) cls += " big-g";
              return chip(v, cls);
            }).join("") + "</div>";
          }).join("") + "</div>";
          var small = 0, big = 0; rd.groups.forEach(function (g, gi) { var mi = (g.length - 1) >> 1; if (rd.medians[gi] <= p) small += mi + 1; if (rd.medians[gi] >= p) big += g.length - mi; });
          narr = "<b>Pivot p = " + p + "</b>: the median of the " + rd.medians.length + " medians, found by a <b>recursive call</b> (" + rd.recCmp + " comparisons). Why it is a good pivot: in every group whose median is ≤ p, the median and the two smaller elements are ≤ p (marked ◢); similarly for ≥ p (marked ◥). So at least <b>" + small + "</b> elements are ≤ p and at least <b>" + big + "</b> are ≥ p, out of " + rd.n + ": both sides keep roughly ≥ 3n/10 away, so neither piece can be bigger than about 7n/10.";
        } else {
          html = '<div class="dchips">' + plain(function (v, i) { return v === p && i === rd.arr.indexOf(p) ? "pivot" : ""; }) + "</div>";
          narr = "<b>Pivot p = " + p + "</b> (" + strategyName + "). No analysis protects us here: if the pivot is extreme, one piece is almost all of the input.";
        }
      } else {
        var cls = function (v) { return v < p ? "lt" : v === p ? "eq" : "gt"; };
        if (ph === "partition") {
          html = '<div class="parts"><div><span class="plab">&lt; p (' + rd.less.length + ')</span><div class="dchips">' + rd.less.map(function (v) { return chip(v, "lt"); }).join("") + '</div></div><div><span class="plab">= p (' + rd.equal.length + ')</span><div class="dchips">' + rd.equal.map(function (v) { return chip(v, "eq"); }).join("") + '</div></div><div><span class="plab">&gt; p (' + rd.greater.length + ')</span><div class="dchips">' + rd.greater.map(function (v) { return chip(v, "gt"); }).join("") + "</div></div></div>";
          narr = "<b>Partition</b> around p = " + p + " (" + rd.n * 1 + " elements need up to 2 comparisons each, we count both): " + rd.less.length + " smaller, " + rd.equal.length + " equal, " + rd.greater.length + " larger. The answer has rank k = " + rd.k + ", and ranks " + (rd.less.length + 1) + "–" + (rd.less.length + rd.equal.length) + " belong to the equal group.";
        } else if (ph === "found") {
          html = '<div class="parts"><div><span class="plab">= p (' + rd.equal.length + ')</span><div class="dchips">' + rd.equal.map(function (v) { return chip(v, "ans"); }).join("") + "</div></div></div>";
          narr = "Rank " + rd.k + " falls inside the group equal to the pivot, so the answer is <b>" + rd.answer + "</b>. Total comparisons: <b>" + res.comparisons + "</b> (sorting would need about n log₂ n ≈ " + Math.round(list.length * Math.log(list.length) / Math.LN2) + ")."; kind = "done";
        } else {
          var keep = rd.side === "less" ? rd.less : rd.greater, nk = rd.side === "less" ? rd.k : rd.k - rd.less.length - rd.equal.length;
          html = '<div class="parts"><div><span class="plab">keep the ' + (rd.side === "less" ? "&lt;" : "&gt;") + " part: " + keep.length + " elements, now look for k = " + nk + '</span><div class="dchips">' + keep.map(function (v) { return chip(v, rd.side === "less" ? "lt" : "gt"); }).join("") + "</div></div></div>";
          narr = "k = " + rd.k + (rd.side === "less" ? " ≤ " + rd.less.length + ", so the answer is among the smaller elements." : " is beyond the " + (rd.less.length + rd.equal.length) + " elements ≤ p, so the answer is among the larger ones; we look for k − " + (rd.less.length + rd.equal.length) + " = " + nk + " there.") + " The problem shrank from <b>" + rd.n + "</b> to <b>" + keep.length + "</b> (" + Math.round(keep.length / rd.n * 100) + "%)." + (rd.groups ? " The guarantee is at most 70%." : "");
        }
      }
      $("sl-view").innerHTML = html;
      setNarr("sl-narr", narr, kind);
      V.counters($("sl-cnt"), [["Round", (s.r + 1) + " / " + res.rounds.length], ["Elements left", rd.n], ["Comparisons so far", cmpNow], ["n (original)", list.length], ["Sorting would cost ≈ n log₂ n", Math.round(list.length * Math.log(list.length) / Math.LN2)]]);
    }
    player = new V.Player($("sl-player"), draw);
    function apply() {
      var p = V.parseNums($("sl-input").value, 1, 60, 1, 99);
      if (p.error) { $("sl-err").textContent = p.error; return; }
      var k = Math.round(+$("sl-k").value);
      if (!(k >= 1 && k <= p.list.length)) { $("sl-err").textContent = "k must be between 1 and " + p.list.length + "."; return; }
      $("sl-err").textContent = ""; build(p.list, k, $("sl-strat").value);
    }
    $("sl-apply").addEventListener("click", apply);
    $("sl-input").addEventListener("keydown", function (e) { if (e.key === "Enter") apply(); });
    $("sl-median").addEventListener("click", function () { var p = V.parseNums($("sl-input").value, 1, 60, 1, 99); if (!p.error) { $("sl-k").value = Math.floor((p.list.length + 1) / 2); apply(); } });
    $("sl-strat").addEventListener("change", apply);
    $("sl-preset").addEventListener("change", function () {
      var p = presets.filter(function (x) { return x.id === $("sl-preset").value; })[0], l = p.make();
      $("sl-input").value = l.join(", "); $("sl-k").value = p.k; $("sl-strat").value = p.strat || "mom"; apply();
    });
    $("sl-preset").dispatchEvent(new Event("change"));
  }

  initSort(); initRecur(); initUnroll(); initInv(); initSelect();
})();
