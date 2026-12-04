/* Divide and Conquer II: closest pair, Karatsuba, FFT. Needs dc-algo.js and dc-viz.js. */
(function () {
  "use strict";
  var DC = window.DC, V = window.DCViz, $ = V.$, svg = V.svg;
  function setNarr(id, html, kind) { var e = $(id); e.className = "narr" + (kind ? " k-" + kind : ""); e.innerHTML = html; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function bar(v, max, cls) { return '<span class="bar ' + (cls || "") + '" style="width:' + Math.max(2, Math.round(v / max * 100)) + '%"></span>'; }

  /* ================================================================ 1. closest pair */
  function initClosest() {
    var W = 640, H = 400, pts = [], res, player, evs, byId = {};
    var rnd = DC.rng(V.rndSeed());
    var presets = [
      { id: "rand", name: "Random points", make: function (n) { return randPts(n); } },
      { id: "clus", name: "Two clusters", make: function (n) { var r = DC.rng(V.rndSeed()), o = []; for (var i = 0; i < n; i++) { var c = i % 2; o.push({ x: Math.round((c ? 460 : 170) + (r() - .5) * 150), y: Math.round(200 + (r() - .5) * 240) }); } return o; } },
      { id: "trap", name: "Closest pair straddles the middle line", make: function () { return [{ x: 40, y: 60 }, { x: 80, y: 300 }, { x: 120, y: 150 }, { x: 160, y: 350 }, { x: 205, y: 90 }, { x: 300, y: 220 }, { x: 338, y: 226 }, { x: 420, y: 60 }, { x: 470, y: 320 }, { x: 520, y: 140 }, { x: 570, y: 280 }, { x: 610, y: 40 }]; } },
      { id: "line", name: "Almost on a horizontal line", make: function (n) { var r = DC.rng(V.rndSeed()), o = []; for (var i = 0; i < n; i++) o.push({ x: 20 + Math.round(r() * 600), y: 200 + Math.round((r() - .5) * 30) }); return o; } },
      { id: "grid", name: "Grid (many ties)", make: function () { var o = []; for (var i = 0; i < 6; i++) for (var j = 0; j < 4; j++) o.push({ x: 70 + i * 100, y: 60 + j * 95 }); return o; } }
    ];
    function randPts(n) { var r = DC.rng(V.rndSeed()), o = []; for (var i = 0; i < n; i++) o.push({ x: 20 + Math.round(r() * 600), y: 20 + Math.round(r() * 360) }); return o; }
    V.fillSelect($("cp-preset"), presets);
    var s = $("cp-svg"); s.setAttribute("viewBox", "0 0 " + W + " " + H);
    function toText() { $("cp-text").value = pts.map(function (p) { return p.x + " " + p.y; }).join("\n"); }
    function fromText() {
      var lines = $("cp-text").value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean), o = [];
      for (var i = 0; i < lines.length; i++) {
        var m = lines[i].split(/[\s,;]+/).map(Number);
        if (m.length !== 2 || !isFinite(m[0]) || !isFinite(m[1])) { $("cp-err").textContent = "Line " + (i + 1) + ": write two numbers, x and y."; return null; }
        if (m[0] < 0 || m[0] > W || m[1] < 0 || m[1] > H) { $("cp-err").textContent = "Line " + (i + 1) + ": x must be 0–" + W + " and y 0–" + H + "."; return null; }
        o.push({ x: m[0], y: m[1] });
      }
      if (o.length < 2) { $("cp-err").textContent = "Need at least 2 points."; return null; }
      if (o.length > 60) { $("cp-err").textContent = "At most 60 points."; return null; }
      $("cp-err").textContent = ""; return o;
    }
    function rebuild() {
      pts = pts.map(function (p, i) { return { x: p.x, y: p.y, id: i }; });
      if (pts.length < 2) { s.innerHTML = ""; $("cp-narr").textContent = "Add at least two points (click the plane)."; return; }
      res = DC.closestPair(pts, { detail: $("cp-detail").value, earlyStop: $("cp-early").checked });
      byId = {}; pts.forEach(function (p) { byId[p.id] = p; });
      var steps = [{ type: "start", count: 0 }].concat(res.events.filter(function (e) { return e.show; }), [{ type: "done", count: res.count, best: res.best }]);
      player.load(steps);
    }
    function seg(a, b, cls) { svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, "class": cls }, s); }
    function draw(e) {
      s.innerHTML = "";
      var sub = {}, n = pts.length, i, strip = {}, sortedX = res.sortedX;
      for (i = 0; i < 9; i++) svg("line", { x1: 0, y1: (i + 1) * H / 10, x2: W, y2: (i + 1) * H / 10, "class": "cp-grid" }, s);
      var inSub = function (id) { return !!sub[id]; };
      if (e.lo !== undefined) {
        var xs = [], ys = [];
        sortedX.slice(e.lo, e.hi).forEach(function (p) { sub[p.id] = true; xs.push(p.x); ys.push(p.y); });
        svg("rect", { x: Math.min.apply(0, xs) - 10, y: Math.min.apply(0, ys) - 10, width: Math.max.apply(0, xs) - Math.min.apply(0, xs) + 20, height: Math.max.apply(0, ys) - Math.min.apply(0, ys) + 20, rx: 8, "class": "cp-reg on" }, s);
      }
      (e.strip || []).forEach(function (id) { strip[id] = true; });
      var delta = e.delta;
      if (e.lineX !== undefined && e.type !== "base") {
        if ((e.type === "combine" || e.type === "check") && delta) svg("rect", { x: e.lineX - delta, y: 0, width: 2 * delta, height: H, "class": "cp-band" }, s);
        svg("line", { x1: e.lineX, y1: 0, x2: e.lineX, y2: H, "class": "cp-line" }, s);
      }
      if (e.type === "check") {
        var p = byId[e.p], q = byId[e.q];
        svg("rect", { x: e.lineX - delta, y: p.y, width: 2 * delta, height: delta, "class": "cp-box" }, s);
        seg(p, q, "cp-seg" + (e.improved ? " improved" : ""));
      }
      var bestPair = e.best;
      if (bestPair && e.type !== "split" && e.type !== "start") seg(byId[bestPair.a], byId[bestPair.b], "cp-bestseg");
      pts.forEach(function (pt) {
        var cls = "cp-pt";
        if (e.lo !== undefined && !inSub(pt.id)) cls += " off";
        else if (e.lineX !== undefined && e.type !== "base") cls += pt.x < e.lineX ? " L" : " R";
        if (strip[pt.id] && (e.type === "combine" || e.type === "check")) cls += " strip";
        if (e.type === "check" && pt.id === e.p) cls += " p";
        if (e.type === "check" && pt.id === e.q) cls += " q";
        if (bestPair && e.type !== "split" && e.type !== "start" && (pt.id === bestPair.a || pt.id === bestPair.b)) cls += " best";
        var c = svg("circle", { cx: pt.x, cy: pt.y, r: 6.5, "class": cls, "data-id": pt.id }, s);
        svg("title", null, c).textContent = "(" + pt.x + ", " + pt.y + ")  shift-click or right-click to delete";
      });
      var d2 = bestPair ? Math.sqrt(bestPair.d2) : 0;
      /* narration */
      var nar, kind = "find", sub2 = e.hi !== undefined ? e.hi - e.lo : n;
      var brute = n * (n - 1) / 2;
      if (e.type === "start") nar = "<b>" + n + " points.</b> Brute force would measure all n(n−1)/2 = <b>" + brute + "</b> distances. Divide and conquer sorts by x once, then repeatedly cuts the points into a left and a right half with a vertical line. Step forward.";
      else if (e.type === "split") { nar = "<b>Divide</b> the " + sub2 + " points inside the box with a vertical line (dashed) so that half are on each side (blue left, red right). Then solve each side recursively."; kind = "divide"; }
      else if (e.type === "base") { nar = "<b>Base case</b>: " + sub2 + " points are measured by brute force (" + (sub2 * (sub2 - 1) / 2) + " distance" + (sub2 > 2 ? "s" : "") + "). Closest pair here is " + r2(Math.sqrt(e.best.d2)) + " apart (green)."; kind = "advance"; }
      else if (e.type === "combine") { nar = "<b>Combine</b>: the best pair inside the left half is " + r2(Math.sqrt(e.bestL.d2)) + " apart and inside the right half " + r2(Math.sqrt(e.bestR.d2)) + ", so <b>δ = " + r2(e.delta) + "</b>. A pair with one point on each side can only beat δ if both points are within δ of the line: the shaded <b>strip</b> holds <b>" + e.strip.length + "</b> point" + (e.strip.length === 1 ? "" : "s") + " (orange rings). Sorted by y, each strip point needs to be compared with only the next 7."; kind = "merge"; }
      else if (e.type === "check") { nar = "Compare <b>p</b> (dark ring) with the " + e.rank + (e.rank === 1 ? "st" : e.rank === 2 ? "nd" : e.rank === 3 ? "rd" : "th") + " strip point below it in y-order (<b>q</b>, orange ring): distance <b>" + r2(Math.sqrt(e.d2)) + "</b>. " + (e.improved ? "<b>Closer than δ</b>, so δ shrinks to " + r2(e.delta) + "." : "Not better than δ = " + r2(e.delta) + ".") + " Any point that could beat δ must lie in the dashed δ × 2δ box, which can hold at most 7 other points."; kind = e.improved ? "augment" : "find"; }
      else if (e.type === "merged") { nar = "This part is solved: the closest pair among its " + sub2 + " points is <b>" + r2(d2) + "</b> apart (green)."; kind = "augment"; }
      else { nar = "<b>Done.</b> Closest pair is " + r2(d2) + " apart. The divide-and-conquer version computed <b>" + res.count + "</b> distances, brute force needs <b>" + brute + "</b>."; kind = "done"; }
      setNarr("cp-narr", nar, kind);
      V.counters($("cp-cnt"), [["Distances computed (D&C)", e.count], ["Brute force would need", brute], ["Current δ", e.type === "start" || e.type === "split" ? "–" : r2(e.delta !== undefined ? e.delta : d2)], ["Strip size", e.strip ? e.strip.length : "–"], ["Points", n]]);
    }
    player = new V.Player($("cp-player"), draw);
    function pointFromEvent(ev) { var pt = s.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; var m = s.getScreenCTM(); return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 }; }
    s.addEventListener("click", function (ev) {
      var t = ev.target, id = t.getAttribute && t.getAttribute("data-id");
      if (id !== null && id !== undefined) { if (ev.shiftKey) { pts.splice(+id, 1); toText(); rebuild(); } return; }
      if (pts.length >= 60) return;
      var p = pointFromEvent(ev); pts.push({ x: Math.round(Math.max(0, Math.min(W, p.x))), y: Math.round(Math.max(0, Math.min(H, p.y))) }); toText(); rebuild();
    });
    s.addEventListener("contextmenu", function (ev) { var id = ev.target.getAttribute && ev.target.getAttribute("data-id"); if (id !== null && id !== undefined) { ev.preventDefault(); pts.splice(+id, 1); toText(); rebuild(); } });
    $("cp-apply").addEventListener("click", function () { var o = fromText(); if (o) { pts = o; rebuild(); } });
    $("cp-preset").addEventListener("change", function () { var p = presets.filter(function (x) { return x.id === $("cp-preset").value; })[0]; pts = p.make(+$("cp-n").value); toText(); rebuild(); });
    $("cp-random").addEventListener("click", function () { pts = randPts(+$("cp-n").value); toText(); rebuild(); });
    $("cp-clear").addEventListener("click", function () { pts = []; toText(); rebuild(); });
    $("cp-n").addEventListener("input", function () { $("cp-n-out").textContent = $("cp-n").value; });
    $("cp-detail").addEventListener("change", rebuild); $("cp-early").addEventListener("change", rebuild);
    pts = presets[2].make(); $("cp-preset").value = "trap"; toText(); rebuild();
    /* growth table */
    var rr = DC.rng(99), rows = [8, 16, 32, 64, 128, 256, 512, 1024];
    $("cp-growth").innerHTML = "<thead><tr><th class='num'>n</th><th class='num'>Brute force n(n−1)/2</th><th class='num'>Divide and conquer (random points)</th><th class='num'>Ratio</th></tr></thead><tbody>" + rows.map(function (n) {
      var a = []; for (var i = 0; i < n; i++) a.push({ x: rr() * 1000, y: rr() * 1000, id: i });
      var c = DC.closestPair(a, { detail: "top" }).count, b = n * (n - 1) / 2;
      return "<tr><td class='num'>" + n + "</td><td class='num'>" + b + "</td><td class='num'>" + c + "</td><td class='num'>" + r2(b / c) + "×</td></tr>";
    }).join("") + "</tbody>";
  }

  /* ================================================================ 2. integer multiplication */
  function trunc(str, k) { str = String(str); return str.length > k ? str.slice(0, k - 1) + "…" : str; }
  function initMult() {
    var presets = [
      { id: "a", name: "1234 × 5678", x: "1234", y: "5678" },
      { id: "b", name: "12 × 34 (two digits)", x: "12", y: "34" },
      { id: "c", name: "9999 × 9999 (all nines)", x: "9999", y: "9999" },
      { id: "d", name: "31415926 × 27182818 (8 digits)", x: "31415926", y: "27182818" },
      { id: "e", name: "123456789012 × 987654321098", x: "123456789012", y: "987654321098" }
    ];
    V.fillSelect($("km-preset"), presets);
    var kt, evs, player, X, Y;
    var SHOW = 2;
    function layout(root) {
      var leaf = 0, disp = [];
      (function lay(nd) {
        nd.disp = true; disp.push(nd);
        if (nd.depth >= SHOW || !nd.kids.length) { nd.px = leaf++; nd.shownKids = []; return; }
        nd.shownKids = nd.kids; nd.kids.forEach(lay);
        nd.px = (nd.kids[0].px + nd.kids[2].px) / 2;
      })(root);
      return { disp: disp, leaves: leaf };
    }
    function load() {
      var xs = $("km-x").value.trim(), ys = $("km-y").value.trim();
      if (!/^\d{1,40}$/.test(xs) || !/^\d{1,40}$/.test(ys)) { $("km-err").textContent = "Enter two whole numbers (digits only, at most 40 digits each)."; return; }
      $("km-err").textContent = "";
      X = BigInt(xs); Y = BigInt(ys);
      kt = DC.karatsuba(X, Y);
      var lay = layout(kt.root); kt.lay = lay;
      evs = [{ type: "start" }];
      (function walk(nd) {
        evs.push({ type: "enter", nd: nd });
        nd.shownKids.forEach(walk);
        evs.push({ type: "return", nd: nd });
      })(kt.root);
      evs.push({ type: "done" });
      var sc = DC.school(X, Y), d4 = DC.dc4(X, Y);
      kt.sc = sc; kt.d4 = d4;
      var school = sc.rows.map(function (r, i) { return r; });
      var w = (X * Y).toString().length + 1, xsd = X.toString(), ysd = Y.toString();
      var lines = [pad(xsd, w), "×" + pad(ysd, w - 1), "-".repeat(w)];
      sc.rows.forEach(function (r) { lines.push(pad(r.text + "0".repeat(0), w - r.shift) + " ".repeat(r.shift) + "   ← " + xsd + " × " + r.digit + (r.shift ? " (shifted " + r.shift + ")" : "")); });
      lines.push("-".repeat(w)); lines.push(pad((X * Y).toString(), w));
      $("km-school").textContent = lines.join("\n");
      $("km-counts").innerHTML = "<thead><tr><th>Method</th><th class='num'>One-digit multiplications</th><th></th></tr></thead><tbody>" +
        [["Grade school (" + xsd.length + " × " + ysd.length + " digits)", sc.base, "s"], ["Divide and conquer, 4 products", d4.base, ""], ["Karatsuba, 3 products", kt.base, "k"]].map(function (r) {
          var mx = Math.max(sc.base, d4.base, kt.base); return "<tr><td>" + r[0] + "</td><td class='num'>" + r[1] + "</td><td style='width:35%'>" + bar(r[1], mx, r[2]) + "</td></tr>";
        }).join("") + "</tbody>";
      player.load(evs);
    }
    function pad(s, w) { return " ".repeat(Math.max(0, w - s.length)) + s; }
    var svgEl = $("km-svg");
    function drawTree(ev, idx) {
      var lay = kt.lay, rowH = 104, W = 760, D = SHOW + 1, H = D * rowH + 16;
      svgEl.setAttribute("viewBox", "0 0 " + W + " " + H); svgEl.innerHTML = "";
      /* which nodes have been entered/returned so far */
      var entered = {}, returned = {}, k;
      for (k = 0; k <= idx; k++) { var e = evs[k]; if (e.nd) { entered[e.nd.id] = true; if (e.type === "return") returned[e.nd.id] = true; } }
      var gap = lay.leaves > 1 ? (W - 90) / (lay.leaves - 1) : 0, nodeW = Math.min(120, Math.max(70, gap - 6));
      function X(nd) { return 45 + nd.px * gap; }
      var cur = ev.nd;
      lay.disp.forEach(function (nd) {
        if (!entered[nd.id] || nd.depth === 0) return;
        var par = lay.disp.filter(function (q) { return q.shownKids.indexOf(nd) >= 0; })[0];
        svg("line", { x1: X(par), y1: par.depth * rowH + 52, x2: X(nd), y2: nd.depth * rowH + 8, "class": "kt-edge" }, svgEl);
        var lab = svg("text", { x: X(nd) + 10, y: nd.depth * rowH + 2, "class": "kt-lab" }, svgEl);
        lab.textContent = nd.label;
      });
      lay.disp.forEach(function (nd) {
        if (!entered[nd.id]) return;
        var w = nd.depth === 0 ? Math.min(W - 20, 200) : nodeW, x = X(nd) - w / 2, y = nd.depth * rowH + 8;
        var cls = "kt-node" + (returned[nd.id] ? " ret" : " open") + (nd.base ? " base" : "") + (cur === nd && ev.type !== "done" ? " now" : "");
        var g = svg("g", { "class": cls }, svgEl);
        svg("rect", { x: x, y: y, width: w, height: 44, rx: 8 }, g);
        var t1 = svg("text", { x: X(nd), y: y + 17, "text-anchor": "middle" }, g); t1.textContent = trunc(nd.x + " × " + nd.y, Math.floor(w / 6.2));
        var t2 = svg("text", { x: X(nd), y: y + 35, "text-anchor": "middle", "class": "res" }, g);
        t2.textContent = returned[nd.id] ? "= " + trunc(nd.result, Math.floor(w / 6.4)) : "…";
        if (nd.depth >= SHOW && nd.kids.length) { var t3 = svg("text", { x: X(nd), y: y + 58, "text-anchor": "middle", "class": "lab" }, g); t3.textContent = "(" + nd.cost + " digit mults inside)"; }
      });
    }
    function cards(ev) {
      var nd = ev.nd || kt.root, ret = ev.type === "return" || ev.type === "done", html = "";
      function c(h, body, on) { html += '<div class="kcard' + (on ? " on" : "") + '"><h4>' + h + '</h4><div class="big">' + body + "</div></div>"; }
      if (nd.base) { c("Base case (1 digit)", nd.x + " × " + nd.y + " = " + nd.result); }
      else {
        c("Split at m = " + nd.m + (nd.m === 1 ? " digit" : " digits"), "x = " + nd.a + "·10<sup>" + nd.m + "</sup> + " + nd.b);
        c("", "y = " + nd.c + "·10<sup>" + nd.m + "</sup> + " + nd.d);
        c("Three smaller products", "ac = " + nd.a + "×" + nd.c + (ret ? " = " + nd.p1 : "") + "<br>bd = " + nd.b + "×" + nd.d + (ret ? " = " + nd.p2 : "") + "<br>(a−b)(c−d) = " + (nd.a >= nd.b ? "" : "(") + (nd.a - nd.b) + (nd.a >= nd.b ? "" : ")") + "×(" + (nd.c - nd.d) + ")" + (ret ? " = " + nd.p3 : ""), !ret);
        if (ret) {
          c("Middle term bc + ad", "ac + bd − (a−b)(c−d)<br>= " + nd.p1 + " + " + nd.p2 + " − (" + nd.p3 + ")<br>= <b>" + nd.mid + "</b>");
          c("Put together", "ac·10<sup>" + 2 * nd.m + "</sup> + mid·10<sup>" + nd.m + "</sup> + bd<br>= <b>" + nd.result + "</b>", true);
        }
      }
      $("km-cards").innerHTML = html;
    }
    player = new V.Player($("km-player"), function (ev, idx) {
      if (ev.type === "start") ev = { type: "start", nd: null };
      drawTree(ev, idx); cards(ev);
      var nd = ev.nd, nar, kind = "find", cum = 0;
      for (var k = 0; k <= idx; k++) { var e2 = evs[k]; if (e2.type === "enter") cum = Math.max(cum, e2.nd.base0); if (e2.type === "return") cum = Math.max(cum, e2.nd.base0 + e2.nd.cost); }
      if (ev.type === "done") cum = kt.base;
      if (ev.type === "start") nar = "We multiply <b>" + X + " × " + Y + "</b>. Grade school multiplies every digit of one number by every digit of the other. Karatsuba instead makes only <b>three</b> recursive multiplications of numbers with half as many digits. Step forward to see the calls.";
      else if (ev.type === "enter") {
        if (nd.base) { nar = "Both numbers have one digit, so multiply them directly: " + nd.x + " × " + nd.y + " = " + nd.result + ". This is one single-digit multiplication."; kind = "augment"; }
        else nar = "<b>Call" + (nd.label === "x·y" ? "" : " " + nd.label) + ": " + nd.x + " × " + nd.y + "</b> (" + nd.n + " digits). Split each number at m = " + nd.m + (nd.m === 1 ? " digit" : " digits") + ": x = " + nd.a + "·10<sup>" + nd.m + "</sup> + " + nd.b + ", y = " + nd.c + "·10<sup>" + nd.m + "</sup> + " + nd.d + ". Four products would be ac, ad, bc, bd. The trick: bc + ad = ac + bd − (a−b)(c−d), so we need only <b>ac, bd and (a−b)(c−d)</b>." + (nd.depth >= SHOW ? " (Deeper calls are not drawn; their cost is added to the counter.)" : "");
      } else if (ev.type === "return") {
        nar = nd.base ? "" : "<b>Return " + nd.result + "</b> for " + nd.x + " × " + nd.y + ". Middle term = " + nd.p1 + " + " + nd.p2 + " − (" + nd.p3 + ") = " + nd.mid + ". Shifting and adding costs only O(n), no multiplications."; kind = "augment";
        if (nd.base) nar = "Return " + nd.result + ".";
      } else { nar = "<b>Done: " + X + " × " + Y + " = " + kt.result + "</b>" + (kt.result === X * Y ? " ✓ (matches the language’s built-in multiplication)" : "") + ". Karatsuba used <b>" + kt.base + "</b> one-digit multiplications; grade school needs <b>" + kt.sc.base + "</b>."; kind = "done"; }
      setNarr("km-narr", nar, kind);
      V.counters($("km-cnt"), [["Karatsuba one-digit mults so far", cum, ev.type === "done" ? "good" : ""], ["Karatsuba total", kt.base], ["4-product D&C total", kt.d4.base], ["Grade school total", kt.sc.base]]);
    });
    $("km-apply").addEventListener("click", load);
    ["km-x", "km-y"].forEach(function (id) { $(id).addEventListener("keydown", function (e) { if (e.key === "Enter") load(); }); });
    $("km-preset").addEventListener("change", function () { var p = presets.filter(function (q) { return q.id === $("km-preset").value; })[0]; $("km-x").value = p.x; $("km-y").value = p.y; load(); });
    $("km-random").addEventListener("click", function () { var n = +$("km-n").value, r = DC.rng(V.rndSeed()); function g() { var s = String(1 + Math.floor(r() * 9)); for (var i = 1; i < n; i++) s += Math.floor(r() * 10); return s; } $("km-x").value = g(); $("km-y").value = g(); load(); });
    $("km-n").addEventListener("input", function () { $("km-n-out").textContent = $("km-n").value; });
    $("km-x").value = presets[0].x; $("km-y").value = presets[0].y; load();
    /* growth table (real runs on random n-digit numbers) */
    var r = DC.rng(5), rows = [2, 4, 8, 16, 32, 64, 128, 256, 512];
    function g(n) { var s = String(1 + Math.floor(r() * 9)); for (var i = 1; i < n; i++) s += Math.floor(r() * 10); return BigInt(s); }
    var data = rows.map(function (n) { var x = g(n), y = g(n), k = DC.karatsuba(x, y); return [n, n * n, k.base]; });
    var mx = data[data.length - 1][1];
    $("km-growth").innerHTML = "<thead><tr><th class='num'>Digits n</th><th class='num'>Grade school n²</th><th class='num'>Karatsuba (actual count)</th><th class='num'>3<sup>log₂n</sup> = n<sup>1.585</sup></th><th>Compare (bars on a log scale)</th></tr></thead><tbody>" + data.map(function (d) {
      var ls = Math.log(d[1]) / Math.log(mx) , lk = Math.log(d[2]) / Math.log(mx);
      return "<tr class='kgrow'><td class='num'>" + d[0] + "</td><td class='num'>" + d[1] + "</td><td class='num'>" + d[2] + "</td><td class='num'>" + Math.round(Math.pow(d[0], Math.log(3) / Math.LN2)) + "</td><td style='min-width:150px'>" + bar(Math.max(ls, 0.02), 1, "s") + bar(Math.max(lk, 0.02), 1, "k") + "</td></tr>";
    }).join("") + "</tbody>";
  }

  /* ================================================================ 3. FFT */
  function fc(z) {
    var re = r2(z[0]), im = r2(z[1]); if (re === 0) re = 0; if (im === 0) im = 0;
    if (im === 0) return String(re);
    if (re === 0) return (im === 1 ? "" : im === -1 ? "−" : String(im).replace("-", "−")) + "i";
    return re + (im < 0 ? " − " : " + ") + (Math.abs(im) === 1 ? "" : Math.abs(im)) + "i";
  }
  function drawRoots(sv, n, o) {
    o = o || {};
    var S = o.size || 380, c = S / 2, R = S / 2 - 46;
    sv.setAttribute("viewBox", "0 0 " + S + " " + S); sv.innerHTML = "";
    svg("circle", { cx: c, cy: c, r: R, "class": "fc-ring" }, sv);
    svg("line", { x1: c - R - 14, y1: c, x2: c + R + 14, y2: c, "class": "fc-axis" }, sv);
    svg("line", { x1: c, y1: c - R - 14, x2: c, y2: c + R + 14, "class": "fc-axis" }, sv);
    function P(k, rad) { var t = 2 * Math.PI * k / n; return [c + (rad || R) * Math.cos(t), c - (rad || R) * Math.sin(t)]; }
    function arrow(k1, k2, cls, bend) {
      var a = P(k1), b = P(k2), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = c - mx, dy = c - my;
      svg("path", { d: "M" + a[0] + "," + a[1] + " Q" + (mx + dx * (bend || 0.55)) + "," + (my + dy * (bend || 0.55)) + " " + b[0] + "," + b[1], "class": "fc-arrow " + cls }, sv);
    }
    if (o.all) for (var k = 0; k < n; k++) if ((2 * k) % n !== k) arrow(k, (2 * k) % n, "sqr", 0.4);
    if (o.sel !== undefined) {
      var sq = (2 * o.sel) % n, pair = (o.sel + n / 2) % n;
      if (n > 1 && sq !== o.sel) arrow(o.sel, sq, "", 0.55);
      if (n > 1 && pair !== o.sel && sq !== pair) arrow(pair, sq, "", 0.55);
    }
    for (var j = 0; j < n; j++) {
      var p = P(j), cls = "fc-root";
      if (o.sq && j % 2 === 0) cls += " sq";
      if (o.sel !== undefined && j === o.sel) cls += " sel";
      else if (o.sel !== undefined && j === (o.sel + n / 2) % n) cls += " pair";
      var ce = svg("circle", { cx: p[0], cy: p[1], r: n > 8 ? 8 : 9.5, "class": cls, tabindex: o.onPick ? 0 : -1, role: o.onPick ? "button" : "img", "aria-label": "root " + j + " of " + n }, sv);
      svg("title", null, ce).textContent = "ω^" + j + " = " + fc(DC.C.root(j, n));
      if (o.onPick) { (function (jj) { ce.addEventListener("click", function () { o.onPick(jj); }); ce.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); o.onPick(jj); } }); })(j); }
      var q = P(j, R + 24);
      svg("text", { x: q[0], y: q[1] + 4, "text-anchor": "middle", "class": "fc-lab" }, sv).textContent = n <= 16 ? "ω" + j : "";
    }
    if (o.label) svg("text", { x: c, y: c + 4, "text-anchor": "middle", "class": "fc-lab" }, sv).textContent = o.label;
  }

  function initCircle() {
    var sel = 1;
    function draw() {
      var n = +$("fc-n").value, all = $("fc-all").checked;
      if (sel >= n) sel = n - 1;
      $("fc-k").max = n - 1; $("fc-k").value = sel; $("fc-k-out").textContent = sel;
      drawRoots($("fc-svg"), n, { sel: sel, all: all, sq: true, onPick: function (k) { sel = k; draw(); }, label: "n = " + n });
      var w = DC.C.root(sel, n), w2 = DC.C.root(2 * sel, n), neg = DC.C.root(sel + n / 2, n);
      var sq = (2 * sel) % n;
      $("fc-info").innerHTML = "ω = e<sup>2πi/" + n + "</sup>. Root <b>ω<sup>" + sel + "</sup> = " + fc(w) + "</b> and its opposite <b>ω<sup>" + (sel + n / 2) % n + "</sup> = −ω<sup>" + sel + "</sup> = " + fc(neg) + "</b> (orange) both square to <b>ω<sup>" + sq + "</sup> = " + fc(w2) + "</b> (arrows end at the same point). " +
        "The purple-ringed points are the " + n / 2 + "-th roots of unity ν = ω², i.e. exactly the squares: <b>" + n + " points collapse onto " + n / 2 + " points</b>. This is why evaluating at n points can be reduced to two problems of half the size evaluated at n/2 points.";
      $("fc-live").textContent = "Selected root " + sel + " of " + n;
    }
    ["fc-n", "fc-all"].forEach(function (id) { $(id).addEventListener("change", draw); });
    $("fc-k").addEventListener("input", function () { sel = +$("fc-k").value; draw(); });
    draw();
  }

  function initFFT() {
    var tr, steps, player, coefs, layoutCache;
    var presets = [
      { id: "p4", name: "A(x) = 1 + 2x + 3x² + 4x³", c: [1, 2, 3, 4] },
      { id: "p8", name: "8 coefficients: 1 2 3 4 5 6 7 8", c: [1, 2, 3, 4, 5, 6, 7, 8] },
      { id: "x", name: "A(x) = x (a single coefficient)", c: [0, 1, 0, 0] },
      { id: "ones", name: "All ones (8): geometric sum", c: [1, 1, 1, 1, 1, 1, 1, 1] },
      { id: "c", name: "Constant 5 (8 coefficients)", c: [5, 0, 0, 0, 0, 0, 0, 0] }
    ];
    V.fillSelect($("ff-preset"), presets);
    function load() {
      var p = V.parseNums($("ff-input").value, 1, 8, -99, 99);
      if (p.error) { $("ff-err").textContent = p.error; return; }
      $("ff-err").textContent = "";
      coefs = p.list.slice(); var N = DC.nextPow2(coefs.length); while (coefs.length < N) coefs.push(0);
      $("ff-pad").textContent = N > p.list.length ? "Padded with zeros to " + N + " coefficients (the algorithm needs a power of 2)." : "";
      tr = DC.fftTrace(coefs);
      /* leaf order layout */
      var leaf = 0; tr.nodes.forEach(function (nd) { nd.leaves = 0; });
      (function lay(id) { var nd = tr.nodes[id]; if (!nd.kids.length) { nd.px = leaf++; nd.cnt = 1; return; } lay(nd.kids[0]); lay(nd.kids[1]); nd.px = (tr.nodes[nd.kids[0]].px + tr.nodes[nd.kids[1]].px) / 2; nd.cnt = tr.nodes[nd.kids[0]].cnt + tr.nodes[nd.kids[1]].cnt; })(0);
      tr.nLeaves = leaf;
      steps = [{ type: "start", vis: tr.nodes.map(function (_, i) { return i === 0 ? 1 : 0; }), mults: 0, node: 0 }];
      var vis = steps[0].vis.slice();
      tr.events.forEach(function (e) {
        if (e.type === "base") return;
        vis = vis.slice();
        if (e.type === "split") { var nd = tr.nodes[e.node]; vis[e.node] = 1; nd.kids.forEach(function (k) { vis[k] = tr.nodes[k].base ? 2 : 1; }); }
        else vis[e.node] = 2;
        steps.push({ type: e.type, node: e.node, vis: vis, mults: e.mults });
      });
      player.load(steps);
    }
    var sv = $("ff-svg");
    player = new V.Player($("ff-player"), function (st) {
      var nodes = tr.nodes, n = coefs.length, W = 760, rowH = 62, D = 0;
      nodes.forEach(function (nd) { D = Math.max(D, nd.depth + 1); });
      sv.setAttribute("viewBox", "0 0 " + W + " " + (D * rowH + 6)); sv.innerHTML = "";
      var gap = (W - 8) / tr.nLeaves;
      nodes.forEach(function (nd) {
        if (!st.vis[nd.id]) return;
        var w = nd.cnt * gap - 6, x = 4 + (nd.px - (nd.cnt - 1) / 2) * gap + 3, y = nd.depth * rowH + 2;
        if (nd.parent === undefined) nd.parent = -1;
        var g = svg("g", { "class": "ft-node" + (st.vis[nd.id] === 2 ? " done" : " seen") + (st.node === nd.id && st.type !== "start" ? " now" : "") }, sv);
        svg("rect", { x: x, y: y, width: w, height: rowH - 10, rx: 7 }, g);
        var t = svg("text", { x: x + w / 2, y: y + 19, "text-anchor": "middle" }, g);
        t.textContent = trunc((nd.n === 1 ? "a=" : "") + nd.coefs.map(function (z) { return z[0]; }).join(" "), Math.floor(w / 6.2));
        var t2 = svg("text", { x: x + w / 2, y: y + 37, "text-anchor": "middle", "class": "lab" }, g);
        t2.textContent = (nd.n === 1 ? "1 point" : nd.n + " points") + (st.vis[nd.id] === 2 ? " ✓" : "");
      });
      /* edges */
      nodes.forEach(function (nd) {
        if (!nd.kids.length || st.vis[nd.id] === 0) return;
        nd.kids.forEach(function (k) { if (!st.vis[k]) return; var c = nodes[k]; svg("line", { x1: 4 + (nd.px + 0.5) * gap, y1: nd.depth * rowH + rowH - 8, x2: 4 + (c.px + 0.5) * gap, y2: c.depth * rowH + 2, "class": "ft-edge" }, sv); });
      });
      var nd = nodes[st.node], html = "", nar, kind = "find";
      drawRoots($("ff-circ"), st.type === "start" ? n : nd.n, { size: 260, sq: false, label: (st.type === "start" ? n : nd.n) + "-th roots" });
      if (st.type === "start") nar = "Goal: evaluate A(x) = " + coefs.map(function (a, i) { return a + "x^" + i; }).join(" + ").replace(/x\^0/g, "").replace(/x\^1\b/g, "x") + " at the " + n + " roots of unity, fast. Step forward: we split into even and odd coefficients until single numbers remain, then rebuild upwards.";
      else if (st.type === "split") {
        var E = nodes[nd.kids[0]], O = nodes[nd.kids[1]];
        nar = "<b>Divide</b> the " + nd.n + " coefficients into even-index [" + E.coefs.map(function (z) { return z[0]; }).join(", ") + "] and odd-index [" + O.coefs.map(function (z) { return z[0]; }).join(", ") + "] ones: A(x) = A<sub>even</sub>(x²) + x·A<sub>odd</sub>(x²). The two halves are evaluated at the " + nd.n / 2 + "-th roots of unity ν = ω² (the squares)."; kind = "divide";
      } else {
        nar = "<b>Combine</b> (" + nd.n + " points): for each k &lt; " + nd.n / 2 + ", y<sub>k</sub> = E<sub>k</sub> + ω<sup>k</sup>·O<sub>k</sub> and y<sub>k+" + nd.n / 2 + "</sub> = E<sub>k</sub> − ω<sup>k</sup>·O<sub>k</sub>. One multiplication ω<sup>k</sup>·O<sub>k</sub> gives <b>two</b> outputs. Table below."; kind = "merge";
        html = "<table class='sb'><thead><tr><th>k</th><th>ω<sup>k</sup></th><th>E<sub>k</sub></th><th>O<sub>k</sub></th><th>ω<sup>k</sup>·O<sub>k</sub></th><th>y<sub>k</sub> = E + ωO</th><th>y<sub>k+n/2</sub> = E − ωO</th></tr></thead><tbody>" + nd.bf.map(function (b) {
          var Ek = nodes[nd.kids[0]].y[b.k], Ok = nodes[nd.kids[1]].y[b.k];
          return "<tr class='cx'><td>" + b.k + "</td><td>" + fc(b.w) + "</td><td>" + fc(Ek) + "</td><td>" + fc(Ok) + "</td><td>" + fc(b.t) + "</td><td><b>" + fc(nd.y[b.k]) + "</b></td><td><b>" + fc(nd.y[b.k + nd.n / 2]) + "</b></td></tr>";
        }).join("") + "</tbody></table>";
        if (st.node === 0) { nar += " This was the root: the " + n + " values y<sub>k</sub> are A(ω<sup>k</sup>), the values of the polynomial at the " + n + " roots of unity."; kind = "done"; }
      }
      $("ff-table").innerHTML = html;
      setNarr("ff-narr", nar, kind);
      var naive = n * (n - 1);
      V.counters($("ff-cnt"), [["Complex multiplications so far", st.mults], ["FFT total (n/2)·log₂n", tr.mults], ["Evaluating one point at a time ≈ n(n−1)", naive], ["n", n]]);
    });
    $("ff-apply").addEventListener("click", load);
    $("ff-input").addEventListener("keydown", function (e) { if (e.key === "Enter") load(); });
    $("ff-preset").addEventListener("change", function () { var p = presets.filter(function (q) { return q.id === $("ff-preset").value; })[0]; $("ff-input").value = p.c.join(", "); load(); });
    $("ff-input").value = presets[0].c.join(", "); load();
    /* final check against direct evaluation */
    $("ff-check").textContent = "";
    function check() { var d = DC.dftNaive(coefs).y, ok = d.every(function (z, i) { return Math.abs(z[0] - tr.y[i][0]) < 1e-6 && Math.abs(z[1] - tr.y[i][1]) < 1e-6; }); $("ff-check").textContent = "Check: evaluating A at each root directly (Horner’s rule) gives the same " + coefs.length + " values " + (ok ? "✓" : "✗"); }
    $("ff-apply").addEventListener("click", check); $("ff-preset").addEventListener("change", check); check();
  }

  function initPoly() {
    var presets = [
      { id: "a", name: "(1 + 2x + 3x²)(4 + 5x)", a: [1, 2, 3], b: [4, 5] },
      { id: "b", name: "(1 + x)(1 + x) squared check: (1+x)·(1+x)", a: [1, 1], b: [1, 1] },
      { id: "c", name: "Two 4-term polynomials", a: [3, 1, 4, 1], b: [2, 7, 1, 8] },
      { id: "d", name: "Multiply 123 × 456 as polynomials in x = 10", a: [3, 2, 1], b: [6, 5, 4] }
    ];
    V.fillSelect($("pm-preset"), presets);
    function run() {
      var pa = V.parseNums($("pm-a").value, 1, 8, -99, 99), pb = V.parseNums($("pm-b").value, 1, 8, -99, 99);
      if (pa.error || pb.error) { $("pm-err").textContent = pa.error || pb.error; return; }
      $("pm-err").textContent = "";
      var a = pa.list, b = pb.list, r = DC.polyMulFFT(a, b), nv = DC.polyMulNaive(a, b), N = r.N, i;
      function row(label, arr, f) { return "<tr><th scope='row'>" + label + "</th>" + arr.map(function (z) { return "<td class='cx'>" + f(z) + "</td>"; }).join("") + "</tr>"; }
      var head = "<thead><tr><th></th>" + Array.from({ length: N }, function (_, k) { return "<th>ω<sup>" + k + "</sup></th>"; }).join("") + "</tr></thead>";
      var cols = Array.from({ length: r.raw.length }, function (_, k) { return "<th>x<sup>" + k + "</sup></th>"; }).join("");
      $("pm-out").innerHTML =
        "<h4 class='card-title'>1. Evaluate both polynomials at the " + N + " roots of unity (two FFTs, size " + N + " = next power of 2 ≥ " + (a.length + b.length - 1) + ")</h4><div class='tbl'><table class='sb'>" + head + "<tbody>" + row("A(ω<sup>k</sup>)", r.fa, fc) + row("B(ω<sup>k</sup>)", r.fb, fc) + "</tbody></table></div>" +
        "<h4 class='card-title' style='margin-top:12px'>2. Multiply the values pointwise: N = " + N + " multiplications</h4><div class='tbl'><table class='sb'>" + head + "<tbody>" + row("C(ω<sup>k</sup>) = A·B", r.prod, fc) + "</tbody></table></div>" +
        "<h4 class='card-title' style='margin-top:12px'>3. Interpolate with the inverse FFT, then round</h4><div class='tbl'><table class='sb'><thead><tr><th></th>" + cols + "</tr></thead><tbody>" + row("raw output", r.raw, function (z) { return r2(z[0]) + (Math.abs(z[1]) > 0.005 ? " + " + r2(z[1]) + "i" : ""); }) + "<tr class='cx'><th scope='row'>rounded: coefficients of C</th>" + r.c.map(function (v) { return "<td><b>" + v + "</b></td>"; }).join("") + "</tr><tr class='cx'><th scope='row'>direct convolution</th>" + nv.c.map(function (v) { return "<td>" + v + "</td>"; }).join("") + "</tr></tbody></table></div>";
      var same = JSON.stringify(r.c) === JSON.stringify(nv.c);
      setNarr("pm-narr", "<b>" + (same ? "Both methods agree ✓" : "Mismatch ✗") + ".</b> Direct (grade-school) multiplication of the coefficient lists needs <b>" + nv.mults + "</b> products. The FFT route needed <b>" + r.mults + "</b> complex multiplications. For such tiny inputs the direct method is cheaper (the FFT has overhead); the FFT wins once n is large, see the table below.", same ? "done" : "stuck");
    }
    $("pm-run").addEventListener("click", run);
    ["pm-a", "pm-b"].forEach(function (id) { $(id).addEventListener("keydown", function (e) { if (e.key === "Enter") run(); }); });
    $("pm-preset").addEventListener("change", function () { var p = presets.filter(function (q) { return q.id === $("pm-preset").value; })[0]; $("pm-a").value = p.a.join(", "); $("pm-b").value = p.b.join(", "); run(); });
    $("pm-a").value = presets[0].a.join(", "); $("pm-b").value = presets[0].b.join(", "); run();
    var r = DC.rng(3), rows = [8, 16, 32, 64, 128, 256, 512];
    $("pm-growth").innerHTML = "<thead><tr><th class='num'>Terms n in each polynomial</th><th class='num'>Direct n²</th><th class='num'>FFT route (complex mults)</th><th class='num'>Ratio</th></tr></thead><tbody>" + rows.map(function (n) {
      var a = Array.from({ length: n }, function () { return Math.floor(r() * 10); }), b = Array.from({ length: n }, function () { return Math.floor(r() * 10); });
      var m = DC.polyMulFFT(a, b).mults;
      return "<tr><td class='num'>" + n + "</td><td class='num'>" + n * n + "</td><td class='num'>" + m + "</td><td class='num'>" + r2(n * n / m) + "×</td></tr>";
    }).join("") + "</tbody>";
  }

  initClosest(); initMult(); initCircle(); initFFT(); initPoly();
})();
