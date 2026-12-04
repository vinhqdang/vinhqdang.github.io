/* Chapter 2, Algorithm Analysis: growth plot, operation counting, binary heap, which-is-faster quiz.
   Pure algorithm code lives in analysis-algo.js (window.AnalysisAlgo); this file only draws and wires controls. */
(function () {
  "use strict";
  var AA = window.AnalysisAlgo, NS = "http://www.w3.org/2000/svg";
  function $(id) { return document.getElementById(id); }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function counters(el, items) {
    el.innerHTML = items.map(function (c) { return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>"; }).join("");
  }
  var SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
  function sup(n) { return String(n).split("").map(function (c) { return SUP[c] || c; }).join(""); }
  function fmt(x) {
    if (x === Infinity) return "no practical limit";
    if (!isFinite(x)) return "huge";
    if (x === 0) return "0";
    var a = Math.abs(x);
    if (a < 1000) return (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : x.toFixed(a < 10 ? 2 : 1));
    if (a < 1e7) return Math.round(x).toLocaleString("en-US");
    var e = Math.floor(Math.log10(a)), m = x / Math.pow(10, e);
    if (m >= 9.995) { m = 1; e++; }
    return m.toFixed(1) + "×10" + sup(e);
  }
  function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function sample(n, lo, hi) {
    var s = {}, out = [];
    while (out.length < n) { var v = rand(lo, hi); if (!s[v]) { s[v] = 1; out.push(v); } }
    return out;
  }
  function numSort(a) { return a.slice().sort(function (x, y) { return x - y; }); }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------ step player */
  function Player(container, onStep) {
    var self = this;
    this.steps = []; this.i = 0; this.timer = null; this.onStep = onStep;
    container.classList.add("player");
    container.setAttribute("tabindex", "0");
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Step player. Arrow keys step, space plays.");
    container.innerHTML =
      '<button class="btn small" type="button" data-a="first" title="First step" aria-label="First step">⏮</button>' +
      '<button class="btn small" type="button" data-a="prev" title="Previous (←)" aria-label="Previous step">◀</button>' +
      '<button class="btn small btn-primary" type="button" data-a="play" title="Play / pause (space)">▶ Play</button>' +
      '<button class="btn small" type="button" data-a="next" title="Next (→)" aria-label="Next step">▶|</button>' +
      '<button class="btn small" type="button" data-a="last" title="Run to the end" aria-label="Run to the end">⏭</button>' +
      '<input type="range" min="0" max="0" value="0" aria-label="Step" />' +
      '<span class="count"></span>' +
      '<label class="field inline">Speed <select data-a="speed" aria-label="Speed"><option value="1400">slow</option><option value="800" selected>normal</option><option value="350">fast</option><option value="90">very fast</option></select></label>';
    this.btn = {};
    [].forEach.call(container.querySelectorAll("button"), function (b) { self.btn[b.getAttribute("data-a")] = b; b.addEventListener("click", function () { self.act(b.getAttribute("data-a")); }); });
    this.range = container.querySelector("input[type=range]");
    this.count = container.querySelector(".count");
    this.speed = container.querySelector("select");
    this.range.addEventListener("input", function () { self.pause(); self.go(+self.range.value); });
    container.addEventListener("keydown", function (ev) {
      if (ev.target.tagName === "SELECT" || ev.target.tagName === "INPUT") return;
      if (ev.key === "ArrowRight") { ev.preventDefault(); self.act("next"); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); self.act("prev"); }
      else if (ev.key === " " && ev.target === container) { ev.preventDefault(); self.act("play"); }
    });
  }
  Player.prototype.act = function (a) {
    if (a === "first") { this.pause(); this.go(0); }
    else if (a === "prev") { this.pause(); this.go(this.i - 1); }
    else if (a === "next") { this.pause(); this.go(this.i + 1); }
    else if (a === "last") { this.pause(); this.go(this.steps.length - 1); }
    else if (a === "play") { if (this.timer) this.pause(); else this.play(); }
  };
  Player.prototype.load = function (steps) { this.pause(); this.steps = steps; this.range.max = Math.max(0, steps.length - 1); this.go(0); };
  Player.prototype.go = function (i) {
    i = Math.max(0, Math.min(this.steps.length - 1, i)); this.i = i;
    this.range.value = i;
    this.range.setAttribute("aria-valuetext", "Step " + (i + 1) + " of " + this.steps.length);
    this.count.textContent = "Step " + (i + 1) + " / " + this.steps.length;
    this.btn.first.disabled = this.btn.prev.disabled = i === 0;
    this.btn.next.disabled = this.btn.last.disabled = i >= this.steps.length - 1;
    if (this.onStep && this.steps.length) this.onStep(this.steps[i], i, this.steps);
  };
  Player.prototype.play = function () {
    var self = this;
    if (this.i >= this.steps.length - 1) this.go(0);
    this.btn.play.textContent = "⏸ Pause";
    var tick = function () {
      if (self.i >= self.steps.length - 1) { self.pause(); return; }
      self.go(self.i + 1);
      self.timer = setTimeout(tick, +self.speed.value);
    };
    this.timer = setTimeout(tick, 150);
  };
  Player.prototype.pause = function () {
    if (this.timer) clearTimeout(this.timer); this.timer = null;
    this.btn.play.textContent = "▶ Play";
  };

  /* ================================================================ 1. growth rates */
  function initGrowth() {
    var G = AA.GROWTH, on = { n: true, nlogn: true, n2: true, "2n": true, log: false, n3: false };
    var checks = $("gr-checks"), scale = $("gr-scale"), maxIn = $("gr-max"), nIn = $("gr-n"), el = $("gr-svg");
    G.forEach(function (g) {
      var l = document.createElement("label"); l.className = "c-" + g.id;
      l.innerHTML = '<input type="checkbox" id="gr-c-' + g.id + '"' + (on[g.id] ? " checked" : "") + '><i></i>' + g.tex;
      checks.appendChild(l);
      l.querySelector("input").addEventListener("change", function (ev) { on[g.id] = ev.target.checked; draw(); });
    });
    var L = 62, R = 16, T = 14, B = 36, W = 640, H = 360;
    function nice(v) { var e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; }
    function draw() {
      var nmax = +maxIn.value; $("gr-maxout").textContent = nmax;
      nIn.max = nmax; if (+nIn.value > nmax) nIn.value = nmax; var n = +nIn.value; $("gr-nout").textContent = n;
      var act = G.filter(function (g) { return on[g.id]; }), log = scale.value === "log";
      el.innerHTML = "";
      var defs = svg("defs", null, el), cp = svg("clipPath", { id: "gr-clip" }, defs); svg("rect", { x: L, y: T, width: W - L - R, height: H - T - B }, cp);
      var hasOther = act.some(function (g) { return g.id !== "2n"; });
      var ymaxLin = 1;
      act.forEach(function (g) { if (g.id === "2n" && hasOther) return; ymaxLin = Math.max(ymaxLin, g.f(nmax)); });
      ymaxLin = nice(ymaxLin * 1.08);
      var ymaxLog = 1; act.forEach(function (g) { ymaxLog = Math.max(ymaxLog, Math.log10(Math.max(1, g.f(nmax)))); }); ymaxLog = Math.max(1, Math.ceil(ymaxLog));
      function X(v) { return L + (v - 1) / Math.max(1, nmax - 1) * (W - L - R); }
      function Y(v) {
        if (log) return T + (1 - Math.log10(Math.max(1e-9, v)) / ymaxLog) * (H - T - B);
        return T + (1 - v / ymaxLin) * (H - T - B);
      }
      var k;
      /* grid + ticks */
      if (log) {
        var step = ymaxLog > 12 ? Math.ceil(ymaxLog / 8) : 1;
        for (k = 0; k <= ymaxLog; k += step) { svg("line", { "class": "gridl", x1: L, x2: W - R, y1: Y(Math.pow(10, k)), y2: Y(Math.pow(10, k)) }, el); svg("text", { "class": "tk", x: L - 6, y: Y(Math.pow(10, k)) + 4, "text-anchor": "end" }, el).textContent = "10" + sup(k); }
      } else {
        for (k = 0; k <= 5; k++) { var v = ymaxLin * k / 5; svg("line", { "class": "gridl", x1: L, x2: W - R, y1: Y(v), y2: Y(v) }, el); svg("text", { "class": "tk", x: L - 6, y: Y(v) + 4, "text-anchor": "end" }, el).textContent = fmt(v); }
      }
      var xs = nmax <= 20 ? 1 : nmax <= 50 ? 5 : nmax <= 100 ? 10 : 20;
      for (k = xs === 1 ? 1 : xs; k <= nmax; k += xs) { svg("text", { "class": "tk", x: X(k), y: H - B + 16, "text-anchor": "middle" }, el).textContent = k; }
      svg("text", { "class": "tk", x: (L + W - R) / 2, y: H - 4, "text-anchor": "middle" }, el).textContent = "input size n";
      svg("line", { "class": "ax", x1: L, x2: W - R, y1: H - B, y2: H - B }, el); svg("line", { "class": "ax", x1: L, x2: L, y1: T, y2: H - B }, el);
      /* curves */
      var gl = svg("g", { "clip-path": "url(#gr-clip)" }, el), i;
      act.forEach(function (g) {
        var d = "", pen = false;
        for (i = 1; i <= nmax; i++) {
          var v2 = g.f(i); if (log && v2 <= 0) { pen = false; continue; }
          d += (pen ? "L" : "M") + X(i).toFixed(1) + "," + Y(v2).toFixed(1); pen = true;
        }
        svg("path", { "class": "ln", d: d, stroke: "var(--c-" + g.id + ")" }, gl);
      });
      svg("line", { "class": "cur", x1: X(n), x2: X(n), y1: T, y2: H - B }, el);
      act.forEach(function (g) { var v3 = g.f(n), y = Y(v3); if (!(log && v3 <= 0) && y >= T - 1 && y <= H - B + 1) svg("circle", { "class": "dot", cx: X(n), cy: y, r: 5, fill: "var(--c-" + g.id + ")" }, el); });
      svg("title", null, el).textContent = "Growth rates of " + act.map(function (g) { return g.tex; }).join(", ");
      /* readout */
      var rd = "<thead><tr><th>Steps</th><th class='num'>at n = " + n + "</th><th class='num'>if n doubles</th></tr></thead><tbody>";
      act.forEach(function (g) {
        var a = g.f(n), b = g.f(2 * n);
        rd += "<tr><td><span class='sw' style='background:var(--c-" + g.id + ")'></span>" + g.tex + "</td><td class='num'>" + fmt(a) + "</td><td class='num'>" + (a > 0 ? "×" + fmt(b / a) : "–") + "</td></tr>";
      });
      $("gr-read").innerHTML = rd + "</tbody>";
      var txt = "At <b>n = " + n + "</b>: ";
      if (act.length >= 2) {
        var sorted = act.slice().sort(function (p, q) { return p.f(n) - q.f(n); }), lo = sorted[0], hi = sorted[sorted.length - 1];
        txt += "the smallest of the chosen functions is <b>" + lo.tex + " = " + fmt(lo.f(n)) + "</b> and the largest is <b>" + hi.tex + " = " + fmt(hi.f(n)) + "</b>, " + (lo.f(n) > 0 ? "a gap of ×" + fmt(hi.f(n) / lo.f(n)) : "") + ". Move the slider to see the gap change.";
        if (!log && on["2n"] && hasOther && Math.pow(2, nmax) > ymaxLin) txt += " On the linear axis 2ⁿ has already left the chart; switch to the logarithmic axis to see it again.";
      } else txt += "tick at least two functions to compare them.";
      var nr = $("gr-narr"); nr.className = "narr k-scale"; nr.innerHTML = txt;
    }
    [scale, maxIn, nIn].forEach(function (c) { c.addEventListener("input", draw); });
    draw();

    /* how big can n be */
    var spd = $("gr-spd");
    function big() {
      var s = Math.pow(10, +spd.value); $("gr-spdout").textContent = Math.abs(+spd.value - Math.round(+spd.value)) < 1e-9 ? "10" + sup(Math.round(+spd.value)) : fmt(s);
      var h = "<thead><tr><th>Steps taken</th><th class='num'>largest n in 1 second</th><th class='num'>largest n in 1 hour</th><th class='num'>1 hour, 10× faster machine</th><th class='num'>gain</th></tr></thead><tbody>";
      G.forEach(function (g) {
        var a = AA.maxNFor(g, s), b = AA.maxNFor(g, s * 3600), c = AA.maxNFor(g, s * 36000);
        var gain = b === Infinity ? "–" : b > 0 ? (g.id === "2n" ? "+" + (c - b) : "×" + (c / b).toFixed(2)) : "–";
        h += "<tr><td><span class='sw' style='background:var(--c-" + g.id + ")'></span>" + g.tex + "</td><td class='num big" + (g.id === "2n" ? " warn" : "") + "'>" + fmt(a) + "</td><td class='num big" + (g.id === "2n" ? " warn" : "") + "'>" + fmt(b) + "</td><td class='num big'>" + fmt(c) + "</td><td class='num'>" + gain + "</td></tr>";
      });
      $("gr-big").innerHTML = h + "</tbody>";
    }
    spd.addEventListener("input", big); big();
  }

  /* ================================================================ 2. counting operations */
  function initCount() {
    var C = AA.COUNTERS, sel = $("ct-algo"), nIn = $("ct-n"), keySel = $("ct-key"), player = new Player($("ct-player"), onStep);
    var ALGOS = [
      { id: "linear", max: 16, key: "t", desc: "<b>Linear scan.</b> <code>for i = 1 to n: if a[i] = target, stop</code>. The basic operation is one comparison <code>a[i] = target</code>. Worst case: the target is last or missing, so n comparisons: O(n).", hint: "unsorted list" },
      { id: "nested", max: 10, key: "", desc: "<b>Nested loop.</b> <code>for i = 1 to n: for j = i+1 to n: do one unit of work</code>. This visits every pair (i, j) with i &lt; j once, n(n−1)/2 of them: O(n²). The grid lights up the pairs visited.", hint: "pairs (i, j) with i &lt; j" },
      { id: "binary", max: 32, key: "t", desc: "<b>Binary search</b> in a sorted list. Compare the target with the middle entry and throw away the half that cannot contain it. Each comparison halves the range, so at most ⌊log₂ n⌋ + 1 comparisons: O(log n).", hint: "sorted list; shaded = still possible" },
      { id: "merge", max: 8, key: "m", desc: "<b>Merge two sorted lists</b> of n numbers each. Repeatedly compare the front entries and move the smaller one to the output. Every comparison outputs one number, so at most 2n − 1 comparisons: O(n). Here n is the length of each list.", hint: "lists A and B and the output" }
    ];
    ALGOS.forEach(function (a) { var o = document.createElement("option"); o.value = a.id; o.textContent = C[a.id].label + "  (" + C[a.id].big + ")"; sel.appendChild(o); });
    var data = null, cur = ALGOS[0], frames = [];
    function algo() { return ALGOS.filter(function (a) { return a.id === sel.value; })[0]; }
    function setKeyOptions(a) {
      var wrap = $("ct-key-wrap");
      wrap.hidden = !a.key;
      if (a.key === "m") { wrap.firstChild.textContent = "Lists "; keySel.innerHTML = '<option value="rand">random</option><option value="worst">interleaved (worst case)</option><option value="best">all of A before B (best case)</option>'; }
      else if (a.key === "t") { wrap.firstChild.textContent = "Target "; keySel.innerHTML = '<option value="rand">a value in the list</option><option value="first">the first value</option><option value="last">the last value</option><option value="none">a value not in the list</option>'; }
    }
    function fresh() {
      cur = algo(); var n = +nIn.value; $("ct-nout").textContent = n;
      var d = { n: n }, k = keySel.value;
      if (cur.id === "linear" || cur.id === "binary") {
        d.arr = cur.id === "binary" ? numSort(sample(n, 1, 99)) : sample(n, 1, 99);
        d.key = k === "first" ? d.arr[0] : k === "last" ? d.arr[n - 1] : k === "none" ? (function () { var v; do { v = rand(1, 99); } while (d.arr.indexOf(v) >= 0); return v; })() : d.arr[rand(0, n - 1)];
      } else if (cur.id === "merge") {
        if (k === "worst") { d.a = []; d.b = []; var base = sample(2 * n, 1, 99).sort(function (x, y) { return x - y; }); base.forEach(function (v, i) { (i % 2 ? d.b : d.a).push(v); }); }
        else if (k === "best") { var s2 = sample(2 * n, 1, 99).sort(function (x, y) { return x - y; }); d.a = s2.slice(0, n); d.b = s2.slice(n); }
        else { d.a = numSort(sample(n, 1, 99)); d.b = numSort(sample(n, 1, 99)); }
      }
      data = d; build();
    }
    function cells(vals, cls, label) {
      var h = (label ? '<p class="arrlab">' + label + "</p>" : "") + '<div class="arr">';
      vals.forEach(function (v, i) { h += '<div class="cell ' + (cls(i) || "") + '"><b>' + v + "</b><small>" + (i + 1) + "</small></div>"; });
      return h + "</div>";
    }
    function build() {
      var d = data, n = d.n, f = [], r, i;
      if (cur.id === "linear") {
        r = AA.linearScan(d.arr, d.key);
        f.push({ ops: 0, vis: cells(d.arr, function () { return ""; }, "list a (looking for " + d.key + ")"), t: "We look for <b>" + d.key + "</b> by checking the entries one after another. No comparisons yet.", k: "k-find" });
        r.steps.forEach(function (s) {
          f.push({ ops: s.ops, vis: cells(d.arr, function (j) { return j < s.i ? "taken" : j === s.i ? (s.hit ? "hit" : "cur") : ""; }, "list a (looking for " + d.key + ")"),
            t: "Comparison <b>" + s.ops + "</b>: is a[" + (s.i + 1) + "] = " + d.arr[s.i] + " equal to " + d.key + "? " + (s.hit ? "<b>Yes: found it</b> after " + s.ops + " comparison" + (s.ops === 1 ? "" : "s") + "." : "No, move on."), k: s.hit ? "k-augment" : "k-find" });
        });
        if (r.found < 0) f.push({ ops: r.ops, vis: cells(d.arr, function () { return "taken"; }, "list a (looking for " + d.key + ")"), t: "End of the list: <b>" + d.key + " is not in it</b>. That cost all n = " + n + " comparisons, the worst case.", k: "k-done" });
      } else if (cur.id === "nested") {
        r = AA.nestedLoop(n);
        var grid = function (upto, curStep) {
          var h = '<div class="ngrid" style="grid-template-columns:repeat(' + (n + 1) + ',24px)"><div class="gc gh"></div>';
          for (var j = 0; j < n; j++) h += '<div class="gc gh">' + (j + 1) + "</div>";
          for (var a = 0; a < n; a++) {
            h += '<div class="gc gh">' + (a + 1) + "</div>";
            for (var b = 0; b < n; b++) {
              var idx = -1; if (b > a) idx = a * n - a * (a + 1) / 2 + (b - a - 1);
              h += '<div class="gc ' + (b <= a ? "na" : idx < upto ? (idx === upto - 1 && curStep ? "cur" : "on") : "") + '"></div>';
            }
          }
          return h + "</div>";
        };
        f.push({ ops: 0, vis: grid(0), t: "Rows are i, columns are j. The loops will visit the pairs above the diagonal: " + n + "·" + (n - 1) + "/2 = <b>" + r.ops + "</b> of them.", k: "k-find" });
        r.steps.forEach(function (s) { f.push({ ops: s.ops, vis: grid(s.ops, true), t: "i = " + (s.i + 1) + ", j = " + (s.j + 1) + ": one unit of work (operation <b>" + s.ops + "</b>). For this i the inner loop runs " + (n - 1 - s.i) + " times.", k: "k-find" }); });
        f.push({ ops: r.ops, vis: grid(r.ops, false), t: "Done: <b>" + r.ops + " = n(n−1)/2</b> units, about n²/2. Doubling n would make this about four times bigger.", k: "k-done" });
      } else if (cur.id === "binary") {
        r = AA.binarySearch(d.arr, d.key);
        var vis0 = function (lo, hi, mid, hit) { return cells(d.arr, function (j) { return j === mid ? (hit ? "hit" : "mid") : (j < lo || j > hi) ? "out" : "in"; }, "sorted list a (looking for " + d.key + ")"); };
        f.push({ ops: 0, vis: vis0(0, n - 1, -1), t: "The list is sorted, so we can look at the middle entry and discard half. Whole range: positions 1 to " + n + ".", k: "k-find" });
        r.steps.forEach(function (s) {
          var txt = "Comparison <b>" + s.ops + "</b>: middle of positions " + (s.lo + 1) + "–" + (s.hi + 1) + " is a[" + (s.mid + 1) + "] = " + d.arr[s.mid] + ". ";
          if (s.rel === "eq") txt += "It equals " + d.key + ": <b>found</b>.";
          else if (s.rel === "lt") txt += d.key + " is smaller, so keep the <b>left</b> half (positions " + (s.lo + 1) + "–" + s.mid + "). The range shrank from " + (s.hi - s.lo + 1) + " to " + (s.mid - s.lo) + ".";
          else txt += d.key + " is larger, so keep the <b>right</b> half (positions " + (s.mid + 2) + "–" + (s.hi + 1) + "). The range shrank from " + (s.hi - s.lo + 1) + " to " + (s.hi - s.mid) + ".";
          f.push({ ops: s.ops, vis: vis0(s.lo, s.hi, s.mid, s.rel === "eq"), t: txt, k: s.rel === "eq" ? "k-augment" : "k-find" });
        });
        if (r.found < 0) f.push({ ops: r.ops, vis: vis0(1, 0, -1), t: "The range is empty: <b>" + d.key + " is not in the list</b>. It took " + r.ops + " comparisons; the bound is ⌊log₂ " + n + "⌋ + 1 = " + (Math.floor(Math.log2(n)) + 1) + ".", k: "k-done" });
      } else {
        r = AA.mergeSorted(d.a, d.b);
        var vm = function (i, j, outN, takeA, chosen) {
          return cells(d.a, function (x) { return x < i ? "taken" : x === i ? (chosen === "A" ? "hit" : "cur") : ""; }, "list A") +
            cells(d.b, function (x) { return x < j ? "taken" : x === j ? (chosen === "B" ? "hit" : "cur") : ""; }, "list B") +
            cells(r.out.slice(0, outN), function () { return "done"; }, "output (" + outN + " of " + (2 * n) + ")");
        };
        f.push({ ops: 0, vis: vm(0, 0, 0), t: "Both lists are sorted, so the smallest remaining number is always at the front of A or of B. Each comparison will output one number.", k: "k-find" });
        r.steps.forEach(function (s) {
          f.push({ ops: s.ops, vis: vm(s.takeA ? s.i + 1 : s.i, s.takeA ? s.j : s.j + 1, s.out, s.takeA, null).replace(/$/, ""),
            t: "Comparison <b>" + s.ops + "</b>: front of A is " + d.a[s.i] + ", front of B is " + d.b[s.j] + ". The smaller, <b>" + s.val + "</b>, goes to the output (from " + (s.takeA ? "A" : "B") + ").", k: "k-find" });
        });
        f.push({ ops: r.ops, vis: vm(d.a.length, d.b.length, 2 * n), t: "Done. One list ran out; the other " + r.copied + " number" + (r.copied === 1 ? "" : "s") + " were copied with no comparison. Total <b>" + r.ops + " comparisons</b> for " + 2 * n + " numbers (never more than 2n−1 = " + (2 * n - 1) + ").", k: "k-done" });
      }
      frames = f;
      $("ct-desc").innerHTML = cur.desc; $("ct-hint").innerHTML = cur.hint;
      player.load(f);
      table();
    }
    function predicted() { var n = data.n; return C[cur.id].exact(n); }
    function onStep(fr, i) {
      $("ct-vis").innerHTML = fr.vis;
      var nr = $("ct-narr"); nr.className = "narr " + fr.k; nr.innerHTML = fr.t;
      var n = data.n, pr = predicted();
      $("ct-ops").textContent = fr.ops;
      $("ct-meter").style.width = Math.min(100, 100 * fr.ops / pr) + "%";
      $("ct-pred").innerHTML = "Worst case for n = " + n + ": <b>" + C[cur.id].formula.replace(/^\S+/, function (m) { return m; }) + "</b> → <b>" + pr + "</b>. Growth rate: <b>" + C[cur.id].big + "</b>." +
        (i === frames.length - 1 ? "<br>This run: <b>" + fr.ops + "</b> ≤ " + pr + (fr.ops === pr ? " (the worst case was hit)." : ".") : "");
    }
    function table() {
      var sizes = [8, 16, 32, 64, 128, 256, 512], h = "<thead><tr><th>n" + (cur.id === "merge" ? " (each list)" : "") + "</th><th class='num'>worst-case count</th><th class='num'>formula</th><th class='num'>count ÷ previous count</th></tr></thead><tbody>", prev = 0;
      sizes.forEach(function (s) {
        var m = C[cur.id].worst(s);
        h += "<tr" + (s === data.n ? ' class="cur"' : "") + "><td>" + s + "</td><td class='num'>" + m.toLocaleString("en-US") + "</td><td class='num'>" + C[cur.id].exact(s).toLocaleString("en-US") + "</td><td class='num'>" + (prev ? "×" + (m / prev).toFixed(2) : "–") + "</td></tr>"; prev = m;
      });
      h += "</tbody>";
      $("ct-table").innerHTML = h;
    }
    sel.addEventListener("change", function () { var a = algo(); nIn.max = a.max; if (+nIn.value > a.max) nIn.value = a.max; setKeyOptions(a); fresh(); });
    nIn.addEventListener("input", fresh); keySel.addEventListener("change", fresh); $("ct-new").addEventListener("click", fresh);
    setKeyOptions(ALGOS[0]); fresh();
  }

  /* ================================================================ 3. heap */
  function initHeap() {
    var MAX = 15, h = AA.makeHeap([5, 8, 3, 9, 1, 7, 6]), sel = -1, opKind = "insert", opVal = null;
    var tree = $("hp-svg"), arr = $("hp-arr"), player = new Player($("hp-player"), onStep);
    var edges = [], nodes = [], i;
    var VW = 640;
    function pos(k) { var lv = Math.floor(Math.log2(k)), p = k - Math.pow(2, lv); return [(p + 0.5) * VW / Math.pow(2, lv), 42 + lv * 68]; }
    for (i = 2; i <= MAX; i++) { var a = pos(i >> 1), b = pos(i); edges[i] = svg("line", { "class": "ed", x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, tree); }
    (function mk() {
      for (var k = 1; k <= MAX; k++) (function (k) {
        var p = pos(k), g = svg("g", { "class": "hn", transform: "translate(" + p[0] + "," + p[1] + ")", tabindex: 0, role: "button" }, tree);
        svg("circle", { r: 21 }, g); var v = svg("text", { "class": "hv", dy: "0.35em" }, g), ix = svg("text", { "class": "hi", y: -27 }, g); ix.textContent = k;
        g.addEventListener("click", function () { select(k); });
        g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(k); } });
        nodes[k] = { g: g, v: v };
      })(k);
    })();
    var lastStep = null;
    function select(k) { sel = sel === k ? -1 : k; if (lastStep) onStep(lastStep, player.i, player.steps); }
    function narrate(st) {
      var H = st.heap, n = H.length - 1;
      switch (st.kind) {
        case "place":
          return opKind === "insert" ? ["k-find", "Insert <b>" + opVal + "</b>: put it in the first free position at the end of the array, position <b>" + st.i + "</b> (the leftmost free spot on the bottom level). The heap order may now be broken between it and its parent."]
            : ["k-find", "The last key now sits in position <b>" + st.i + "</b>, where the removed key used to be. It might be too small for its parent (then go up) or too big for its children (then go down)."];
        case "compare":
          if (st.note.indexOf("smaller child") === 0) return ["k-find", "Position " + Math.floor(Math.min(st.i, st.j) / 2) + " has two children; the <b>smaller</b> one is " + H[st.i] + " (position " + st.i + "). We compare with the smaller child, so a swap keeps order with the other child too."];
          if (st.j < st.i) return ["k-find", "Heapify-up: compare " + H[st.i] + " (position " + st.i + ") with its parent " + H[st.j] + " (position " + st.j + " = ⌊" + st.i + "/2⌋). " + (st.note === "parent is larger" ? "The parent is <b>larger</b>, so swap them." : "The parent is <b>not larger</b>: heap order holds, stop.")];
          return ["k-find", "Heapify-down: compare " + H[st.i] + " (position " + st.i + ") with its smaller child " + H[st.j] + " (position " + st.j + "). " + (st.note === "child is smaller" ? "The child is <b>smaller</b>, so swap." : "The child is <b>not smaller</b>: heap order holds, stop.")];
        case "swap": return ["k-augment", "Swap: key <b>" + H[st.j] + "</b> moves " + (st.j < st.i ? "up" : "down") + " from position " + st.i + " to position " + st.j + ". Swaps so far: <b>" + st.swaps + "</b>."];
        case "remove": return ["k-find", st.j > 0 ? (opKind === "extract" ? "Extract-min: the smallest key <b>" + H[st.i] + "</b> is at the root. Remove it and move the last key " + H[st.j] + " (position " + st.j + ") into the hole." : "Delete position " + st.i + " (key <b>" + H[st.i] + "</b>): move the last key " + H[st.j] + " (position " + st.j + ") into the hole.") : "The removed key was the last leaf, so nothing needs repairing."];
        default: return ["k-done", st.i > 0 ? "Heap order is restored; the moving key rests at position <b>" + st.i + "</b>. " + st.cmp + " comparison" + (st.cmp === 1 ? "" : "s") + " and " + st.swaps + " swap" + (st.swaps === 1 ? "" : "s") + ", at most about log₂ " + Math.max(1, n) + " ≈ " + (n ? Math.floor(Math.log2(n)) : 0) + " swaps." : "Done. The heap has " + n + " key" + (n === 1 ? "" : "s") + "."];
      }
    }
    function onStep(st) {
      lastStep = st;
      var H = st.heap, n = H.length - 1, k, bad = 0;
      if (sel > n) sel = -1;
      for (k = 1; k <= MAX; k++) {
        var nd = nodes[k], show = k <= n; nd.g.style.display = show ? "" : "none"; if (k > 1) edges[k].style.display = show ? "" : "none";
        if (!show) continue;
        var c = "hn";
        if (st.kind === "compare" || st.kind === "place") { if (k === st.i || k === st.j) c += " cmp"; }
        else if (st.kind === "swap") { if (k === st.i || k === st.j) c += " swap"; }
        else if (st.kind === "stop") { if (k === st.i) c += " fin"; }
        else if (st.kind === "remove") { if (k === st.i) c += " rm"; else if (k === st.j) c += " cmp"; }
        if (k === sel) c += " sel";
        nd.g.setAttribute("class", c); nd.v.textContent = H[k];
        nd.g.setAttribute("aria-label", "Position " + k + ", key " + H[k] + (k === sel ? ", selected" : ""));
        if (k > 1) { var v = H[k >> 1] > H[k]; if (v) bad++; edges[k].setAttribute("class", "ed" + (v ? " bad" : "")); }
      }
      var ah = "";
      for (k = 1; k <= n; k++) {
        var c2 = "";
        if (st.kind === "compare" || st.kind === "place") { if (k === st.i || k === st.j) c2 = "cmp"; }
        else if (st.kind === "swap") { if (k === st.i || k === st.j) c2 = "swap"; }
        else if (st.kind === "remove") { if (k === st.i) c2 = "rm"; else if (k === st.j) c2 = "cmp"; }
        if (k === sel) c2 += " sel";
        ah += '<button type="button" class="' + c2 + '" data-k="' + k + '" aria-label="Position ' + k + ', key ' + H[k] + '"><b>' + H[k] + "</b><small>" + k + "</small></button>";
      }
      arr.innerHTML = ah || '<span class="muted small-text">The heap is empty.</span>';
      var nr = narrate(st), nel = $("hp-narr"); nel.className = "narr " + nr[0]; nel.innerHTML = nr[1];
      counters($("hp-cnt"), [["Keys n", n], ["Comparisons", st.cmp], ["Swaps", st.swaps], ["⌊log₂ n⌋", n ? Math.floor(Math.log2(n)) : 0], ["Heap order", bad ? bad + " bad edge" + (bad > 1 ? "s" : "") : "✓", bad ? "bad" : "good"]]);
    }
    arr.addEventListener("click", function (ev) { var b = ev.target.closest && ev.target.closest("button[data-k]"); if (b) select(+b.getAttribute("data-k")); });
    function still(heap, msg) { player.load([{ kind: "stop", i: -1, j: -1, heap: heap.slice(), cmp: 0, swaps: 0, note: "" }]); if (msg) { var nel = $("hp-narr"); nel.className = "narr k-find"; nel.innerHTML = msg; } }
    function run(res, kind, val) {
      opKind = kind; opVal = val; h = res.h; sel = -1;
      player.load(res.steps);
      if (reduce) player.go(res.steps.length - 1); else player.play();
    }
    function ok() { return true; }
    $("hp-ins").addEventListener("click", function () {
      var v = parseInt($("hp-val").value, 10);
      if (isNaN(v)) { still(h, "Type a whole number first."); return; }
      if (h.length - 1 >= MAX) { still(h, "The picture holds at most " + MAX + " keys. Extract or delete something first."); return; }
      run(AA.heapInsert(h, v), "insert", v);
      $("hp-val").value = rand(0, 99);
    });
    $("hp-ext").addEventListener("click", function () { if (h.length <= 1) { still(h, "The heap is empty."); return; } run(AA.heapExtractMin(h), "extract", null); });
    $("hp-del").addEventListener("click", function () {
      if (sel < 1 || sel >= h.length) { var nel = $("hp-narr"); nel.className = "narr k-stuck"; nel.innerHTML = "Select a node (click it in the tree or in the array) first."; return; }
      run(AA.heapDelete(h, sel), "delete", null);
    });
    $("hp-rand").addEventListener("click", function () {
      var n = rand(7, 12), vals = []; for (var k = 0; k < n; k++) vals.push(rand(1, 99));
      h = AA.makeHeap(vals); sel = -1; still(h, "A heap built by inserting " + vals.join(", ") + " one after another. Look at the array: it is <b>not</b> sorted, only each parent ≤ its children.");
    });
    $("hp-worst").addEventListener("click", function () {
      var cur = [null], k; for (k = 9; k >= 2; k--) cur = AA.heapInsert(cur, k).h;
      h = cur; sel = -1; run(AA.heapInsert(h, 1), "insert", 1);
    });
    $("hp-clear").addEventListener("click", function () { h = [null]; sel = -1; still(h, "Empty heap. Insert some keys."); });
    still(h, "A heap with 7 keys. Try <i>Insert</i> with a small key such as 2 and watch it climb, then <i>Extract-min</i>.");
  }

  /* ================================================================ 4. quiz */
  function initQuiz() {
    var pairs = AA.QUIZ_PAIRS.slice(), order = [], qi = 0, A, B, pick = null, revealed = false, scored = false, right = 0, tries = 0, streak = 0, checkedN = -1;
    var nIn = $("qz-n");
    function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rand(0, i), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function nowN() { return Math.max(1, Math.round(Math.pow(10, +nIn.value))); }
    function setQ() {
      if (!order.length || qi >= order.length) { order = shuffle(pairs); qi = 0; }
      var p = order[qi++], x = AA.quizAlgo(p[0]), y = AA.quizAlgo(p[1]);
      if (Math.random() < 0.5) { A = x; B = y; } else { A = y; B = x; }
      pick = null; revealed = false; scored = false;
      nIn.value = [1, 2, 3, 1.5, 2.5, 4, 5][rand(0, 6)];
      render();
    }
    function render() {
      var n = nowN(); $("qz-nout").textContent = n.toLocaleString("en-US");
      var va = A.f(n), vb = B.f(n), w = AA.faster(A, B, n);
      function box(el, nm, al, v, win) {
        el.className = "qalgo" + (revealed && win ? " win" : "");
        el.innerHTML = "<h4>Algorithm " + nm + "</h4><div class='f'>" + al.label + "</div><div class='small-text muted'>steps on an input of size n · Big-O: " + al.big + "</div><div class='val'>" + (revealed ? "At n = " + n.toLocaleString("en-US") + ": <b>" + fmt(v) + "</b> steps" : "?") + "</div>";
      }
      box($("qz-a"), "A", A, va, w === "A"); box($("qz-b"), "B", B, vb, w === "B");
      $("qz-pa").setAttribute("aria-pressed", String(pick === "A")); $("qz-pb").setAttribute("aria-pressed", String(pick === "B"));
      $("qz-pa").className = "btn small" + (pick === "A" ? " btn-primary" : ""); $("qz-pb").className = "btn small" + (pick === "B" ? " btn-primary" : "");
      $("qz-check").disabled = !pick || (revealed && scored && false);
      counters($("qz-cnt"), [["Correct", right + " / " + tries, tries && right === tries ? "good" : ""], ["Streak", streak]]);
      var nr = $("qz-narr");
      if (!revealed) { nr.className = "narr k-find"; nr.innerHTML = "Set the input size <b>n = " + n.toLocaleString("en-US") + "</b>. Which algorithm takes fewer steps here? Look at the formulas, decide, then press <i>Check</i>."; return; }
      var cr = AA.crossovers(A, B, 1e6), v1 = AA.faster(A, B, 1), txt = "";
      var winText = w === "tie" ? "They take <b>exactly the same</b> number of steps at n = " + n.toLocaleString("en-US") + "." :
        "<b>" + w + " is faster</b> at n = " + n.toLocaleString("en-US") + ": " + fmt(w === "A" ? va : vb) + " steps against " + fmt(w === "A" ? vb : va) + ", about ×" + fmt(Math.max(va, vb) / Math.max(1e-9, Math.min(va, vb))) + " as much for the other.";
      if (cr.length) {
        var other = v1 === "A" ? "B" : "A";
        txt = " The winner changes: <b>" + (v1 === "tie" ? other : v1) + "</b> is ahead for small n, but from about <b>n = " + cr[0].toLocaleString("en-US") + "</b> on, <b>" + (cr.length === 1 ? other : "the other one") + "</b> takes over. Drag the slider across that point.";
      } else txt = " The same algorithm stays ahead for every n up to a million.";
      nr.className = "narr " + (pick && w !== "tie" && pick !== w ? "k-stuck" : "k-augment");
      var verdict = !pick ? "" : checkedN !== n ? "(Exploring: this is a new n, not scored.) " : (pick === w || w === "tie") ? "✓ Your prediction was right. " : "✗ Not quite. ";
      nr.innerHTML = verdict + winText + txt;
    }
    function choose(p) { pick = p; if (revealed) { /* new prediction at the moved slider */ revealed = false; scored = false; } render(); }
    $("qz-pa").addEventListener("click", function () { choose("A"); });
    $("qz-pb").addEventListener("click", function () { choose("B"); });
    $("qz-check").addEventListener("click", function () {
      var w = AA.faster(A, B, nowN());
      if (!scored) { tries++; if (pick === w || w === "tie") { right++; streak++; } else streak = 0; scored = true; }
      revealed = true; checkedN = nowN(); render();
    });
    nIn.addEventListener("input", function () { if (revealed) { render(); } else render(); });
    $("qz-next").addEventListener("click", setQ);
    $("qz-reset").addEventListener("click", function () { right = tries = streak = 0; render(); });
    setQ();
  }

  initGrowth(); initCount(); initHeap(); initQuiz();
})();
