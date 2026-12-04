/* NP II: reduction web, SAT solver race, scaling chart. */
(function () {
  "use strict";
  var A = window.NPAlgo, V = window.NPViz, $ = V.$, svg = V.svg, esc = V.esc, fmt = V.fmt;

  /* ================================================================ 1. reduction web */
  var NODES = [
    { id: "np", label: "Any problem in NP", x: 390, y: 32, root: true },
    { id: "csat", label: "Circuit-SAT", x: 390, y: 104 },
    { id: "3sat", label: "3-SAT", x: 390, y: 186 },
    { id: "sat", label: "SAT", x: 140, y: 186 },
    { id: "is", label: "Independent Set", x: 80, y: 292 },
    { id: "vc", label: "Vertex Cover", x: 80, y: 392 },
    { id: "sc", label: "Set Cover", x: 80, y: 492 },
    { id: "dhc", label: "Directed Ham. Cycle", x: 262, y: 292 },
    { id: "hc", label: "Hamiltonian Cycle", x: 262, y: 392 },
    { id: "tsp", label: "TSP", x: 262, y: 492 },
    { id: "col", label: "3-Colouring", x: 450, y: 292 },
    { id: "ss", label: "Subset Sum", x: 650, y: 292 },
    { id: "part", label: "Partition", x: 650, y: 392 }
  ];
  var EDGES = [
    { a: "np", b: "csat", src: "book", t: "Anything in NP has a polynomial-time certifier. Unrolling the certifier’s running time into a circuit of polynomial size, with the certificate bits as inputs, gives a circuit that is satisfiable exactly when a certificate exists (Cook–Levin, slide 29)." },
    { a: "csat", b: "3sat", src: "book", t: "Give every gate of the circuit its own variable and add 3-literal clauses forcing it to equal the gate’s output (for z = x ∧ y: (¬z ∨ x), (¬z ∨ y), (z ∨ ¬x ∨ ¬y)), plus a clause saying the output variable is true. A satisfying assignment is then exactly a consistent run of the circuit that ends with 1." },
    { a: "3sat", b: "sat", src: "book", t: "3-SAT is the special case of SAT in which every clause has three literals, so a 3-SAT formula already is a SAT instance. Nothing needs to be changed." },
    { a: "sat", b: "3sat", src: "book", t: "Replace each long clause (ℓ₁ ∨ … ∨ ℓₖ) by a chain of 3-literal clauses linked by fresh variables, and pad short clauses with extra variables. The new formula is satisfiable exactly when the old one is (section 2 of the NP I page)." },
    { a: "3sat", b: "is", src: "book", t: "Make one vertex per literal occurrence, join the vertices of each clause in a triangle, and join every x to every ¬x. The formula is satisfiable exactly when the graph has an independent set of size k = number of clauses (slides 27–29)." },
    { a: "is", b: "vc", src: "book", t: "A set S is independent exactly when the other vertices V − S form a vertex cover. So (G, k) has an independent set of size k if and only if G has a vertex cover of size n − k (slides 16–18)." },
    { a: "vc", b: "is", src: "book", t: "The same complement trick runs the other way: C is a vertex cover exactly when V − C is independent. Hence (G, k) has a cover of size k if and only if G has an independent set of size n − k." },
    { a: "vc", b: "sc", src: "book", t: "Let the universe be the set of edges and, for each vertex v, let the set S_v contain the edges touching v. Then k vertices cover all edges exactly when k sets cover the whole universe (slides 21–23)." },
    { a: "3sat", b: "dhc", src: "book", t: "Each variable becomes a long path that the tour can traverse left-to-right (x true) or right-to-left (x false), and each clause becomes a node that the tour must visit by a small detour from a path running in the direction that makes one of its literals true. A Hamiltonian cycle then corresponds to a satisfying assignment (slides 39–45)." },
    { a: "dhc", b: "hc", src: "book", t: "Replace every node v by three nodes v_in, v_mid, v_out joined in a path, and turn each directed edge (u, v) into the undirected edge u_out – v_in. A tour must pass v_in, v_mid, v_out in that order, so it follows the original directions (slides 37–38)." },
    { a: "hc", b: "tsp", src: "book", t: "Make a city for each vertex, with distance 1 between cities joined by an edge and distance 2 otherwise. A tour of total length at most n exists exactly when the graph has a Hamiltonian cycle." },
    { a: "3sat", b: "col", src: "book", t: "Build a base triangle T, F, B for the three colours, and for each variable a triangle (x, ¬x, B) so each literal gets colour T or F. For each clause add a small six-vertex OR-gadget that can be 3-coloured exactly when at least one of its literals has colour T (slides 62–67)." },
    { a: "3sat", b: "ss", src: "book", t: "Write numbers in base 10 with one digit per variable and one per clause: two numbers per variable (x true, x false) and two “slack” numbers per clause. A subset hits the target (1 in each variable digit, 4 in each clause digit) exactly when it picks one value per variable and every clause has a true literal; base 10 avoids carries (slides 72–75)." },
    { a: "ss", b: "part", src: "std", t: "Given numbers with sum T and target W, add two new numbers T + W and 2T − W. The total becomes 4T, the two new numbers must land on opposite halves, and the half containing 2T − W needs exactly W more from the original numbers. This standard reduction is due to Karp (1972) and is not worked out in the book." }
  ];
  function nodeBy(id) { return NODES.filter(function (n) { return n.id === id; })[0]; }
  EDGES.forEach(function (e, i) { e.id = "e" + i; });

  function initWeb() {
    var s = $("w-svg"), W = 780, H = 530, NW = 148, NH = 40, selE = null, selN = null, pathE = {}, pathN = {};
    s.setAttribute("viewBox", "0 0 " + W + " " + H);
    V.fillSelect($("w-sel"), [{ id: "", name: "(choose a reduction)" }].concat(EDGES.map(function (e) { return { id: e.id, name: nodeBy(e.a).label + " → " + nodeBy(e.b).label }; })));
    V.fillSelect($("w-node"), [{ id: "", name: "(choose a problem)" }].concat(NODES.filter(function (n) { return !n.root; }).map(function (n) { return { id: n.id, name: n.label }; })));

    function border(c, o) {
      var dx = o.x - c.x, dy = o.y - c.y, t = Math.min(dx ? (NW / 2 + 3) / Math.abs(dx) : 1e9, dy ? (NH / 2 + 3) / Math.abs(dy) : 1e9);
      return { x: c.x + dx * t, y: c.y + dy * t };
    }
    function draw() {
      s.innerHTML = "";
      var defs = svg("defs", null, s);
      var gE = svg("g", null, s), gN = svg("g", null, s);
      EDGES.forEach(function (e) {
        var A_ = nodeBy(e.a), B_ = nodeBy(e.b), p = border(A_, B_), q = border(B_, A_);
        var rev = EDGES.some(function (f) { return f.a === e.b && f.b === e.a; });
        var dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, off = rev ? 7 : 0;
        p = { x: p.x + nx * off, y: p.y + ny * off }; q = { x: q.x + nx * off, y: q.y + ny * off };
        var ux = dx / len, uy = dy / len, hx = q.x - ux * 11, hy = q.y - uy * 11;
        var cls = "rw-e" + (e.src === "std" ? " extra" : "") + (selE === e.id ? " sel" : "") + (pathE[e.id] ? " path" : "");
        var g = svg("g", { class: cls, tabindex: 0, role: "button", "data-e": e.id, "aria-label": "Reduction from " + A_.label + " to " + B_.label + ". Press Enter for the explanation." }, gE);
        svg("line", { x1: p.x, y1: p.y, x2: hx, y2: hy, class: "ln" }, g);
        svg("polygon", { points: q.x + "," + q.y + " " + (hx + nx * 5.5) + "," + (hy + ny * 5.5) + " " + (hx - nx * 5.5) + "," + (hy - ny * 5.5), class: "ah" }, g);
        svg("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: "hit" }, g);
      });
      NODES.forEach(function (n) {
        var g = svg("g", { class: "rw-n" + (n.root ? " root" : "") + (selN === n.id ? " sel" : "") + (pathN[n.id] ? " path" : ""), tabindex: n.root ? -1 : 0, role: n.root ? "img" : "button", "data-n": n.id, "aria-label": n.root ? n.label : n.label + ". Press Enter to see why it is NP-complete." }, gN);
        svg("rect", { x: n.x - NW / 2, y: n.y - NH / 2, width: NW, height: NH }, g);
        V.text(g, n.x, n.y, n.label);
      });
    }
    function chain(id) { // shortest chain of reductions from the root
      var prev = { np: null }, queue = ["np"], i, cur;
      while (queue.length) {
        cur = queue.shift();
        EDGES.forEach(function (e) { if (e.a === cur && !(e.b in prev)) { prev[e.b] = e; queue.push(e.b); } });
      }
      var out = [], at = id;
      while (prev[at]) { out.unshift(prev[at]); at = prev[at].a; }
      return out;
    }
    function info(html) { $("w-info").innerHTML = html; }
    function showEdge(id) {
      var e = EDGES.filter(function (x) { return x.id === id; })[0]; if (!e) return;
      selE = id; selN = null; pathE = {}; pathN = {}; $("w-sel").value = id; $("w-node").value = "";
      info('<p style="margin:0 0 6px"><b>' + esc(nodeBy(e.a).label) + " ≤<sub>P</sub> " + esc(nodeBy(e.b).label) + "</b></p><p class=\"small-text\" style=\"margin:0 0 8px\">" + esc(e.t) + '</p><p class="small-text muted" style="margin:0"><span class="tag-src">' + (e.src === "book" ? "In the book and slides" : "Standard result, not in the book") + "</span><br>So if " + esc(nodeBy(e.b).label) + " had a polynomial algorithm, " + esc(nodeBy(e.a).label) + " would too.</p>");
      draw();
    }
    function showNode(id) {
      var n = nodeBy(id); if (!n || n.root) return;
      selN = id; selE = null; pathE = {}; pathN = { np: 1 }; $("w-node").value = id; $("w-sel").value = "";
      var ch = chain(id); ch.forEach(function (e) { pathE[e.id] = 1; pathN[e.a] = 1; pathN[e.b] = 1; });
      info('<p style="margin:0 0 6px"><b>' + esc(n.label) + " is NP-complete.</b></p><p class=\"small-text\" style=\"margin:0 0 8px\"><b>In NP:</b> a certificate can be checked in polynomial time. <b>NP-hard:</b> follow the chain from the top; every arrow is a polynomial-time reduction, and ≤<sub>P</sub> is transitive:</p><ol class=\"small-text\" style=\"margin:0;padding-left:1.2em\">" +
        ch.map(function (e) { return "<li>" + esc(nodeBy(e.a).label) + " ≤<sub>P</sub> " + esc(nodeBy(e.b).label) + "</li>"; }).join("") + "</ol>" +
        (ch.some(function (e) { return e.src === "std"; }) ? '<p class="small-text muted" style="margin:8px 0 0">The dashed arrow is the standard (Karp) reduction that the book does not work out.</p>' : ""));
      draw();
    }
    function clear() { selE = selN = null; pathE = {}; pathN = {}; $("w-sel").value = ""; $("w-node").value = ""; info('<p class="small-text muted" style="margin:0">Click an arrow or a problem, or use the menus above.</p>'); draw(); }
    s.addEventListener("click", function (ev) {
      var e = ev.target.closest(".rw-e"), n = ev.target.closest(".rw-n");
      if (e) showEdge(e.getAttribute("data-e")); else if (n) showNode(n.getAttribute("data-n"));
    });
    s.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      var e = ev.target.closest && ev.target.closest(".rw-e"), n = ev.target.closest && ev.target.closest(".rw-n");
      if (e) { ev.preventDefault(); var id = e.getAttribute("data-e"); showEdge(id); var f = s.querySelector('[data-e="' + id + '"]'); if (f) f.focus(); }
      else if (n && !n.classList.contains("root")) { ev.preventDefault(); var nid = n.getAttribute("data-n"); showNode(nid); var g = s.querySelector('[data-n="' + nid + '"]'); if (g) g.focus(); }
    });
    $("w-sel").addEventListener("change", function () { if (this.value) showEdge(this.value); else clear(); });
    $("w-node").addEventListener("change", function () { if (this.value) showNode(this.value); else clear(); });
    $("w-clear").addEventListener("click", clear);
    clear();
    showEdge("e4");
  }

  /* ================================================================ 2. race */
  function runSolvers(cs, nv) {
    var t0 = performance.now(), bf = A.bruteSAT(cs, nv), t1 = performance.now(), bt = A.dpll(cs, nv, { unit: false }), t2 = performance.now(), dp = A.dpll(cs, nv, { unit: true }), t3 = performance.now();
    return { sat: bf.sat, bf: { n: bf.checked, ms: t1 - t0 }, bt: { n: bt.nodes, ms: t2 - t1 }, dp: { n: dp.nodes, ms: t3 - t2 }, agree: bf.sat === bt.sat && bt.sat === dp.sat };
  }
  function initRace() {
    var ROWS = [["bf", "Brute force", "assignments tried"], ["bt", "Backtracking", "search-tree nodes"], ["dp", "DPLL", "nodes (with unit propagation)"]], timer = null;
    $("r-bars").innerHTML = ROWS.map(function (r) {
      return '<div class="bar-row ' + r[0] + '"><div class="what">' + r[1] + "<small>" + r[2] + '</small></div><div class="track"><div class="fill" id="r-f-' + r[0] + '"></div></div><div class="val" id="r-v-' + r[0] + '">–</div></div>';
    }).join("");
    $("r-info").textContent = "Press the button to generate a random 3-SAT formula and run all three solvers on it.";
    var seedC = 1000;
    function show(res, n, m) {
      var maxLog = Math.log(Math.max(res.bf.n, res.bt.n, res.dp.n, 2)), steps = 0, total = reduced() ? 1 : 28;
      if (timer) clearInterval(timer);
      function frame(k) {
        var f = k / total;
        ROWS.forEach(function (r) {
          var cur = Math.max(1, Math.round(Math.exp(Math.log(res[r[0]].n) * f)));
          if (k >= total) cur = res[r[0]].n;
          $("r-v-" + r[0]).textContent = fmt(cur);
          $("r-f-" + r[0]).style.width = (Math.log(cur) / maxLog * 100 || 0.5).toFixed(1) + "%";
          if (cur < 2 && k < total) $("r-f-" + r[0]).style.width = "0.5%";
        });
      }
      var k = 0;
      if (total === 1) frame(1);
      else timer = setInterval(function () { k++; frame(k); if (k >= total) clearInterval(timer); }, 45);
      var nar = $("r-narr");
      nar.className = "narr " + (res.agree ? (res.sat ? "k-ok" : "k-info") : "k-no");
      nar.innerHTML = "Formula with <b>" + n + "</b> variables and <b>" + m + "</b> clauses is <b>" + (res.sat ? "satisfiable" : "unsatisfiable") + "</b>" + (res.agree ? " (all three solvers agree)." : " but the solvers disagree: that would be a bug!") +
        " Brute force tried <b>" + fmt(res.bf.n) + "</b> of " + fmt(Math.pow(2, n)) + " assignments, backtracking visited <b>" + fmt(res.bt.n) + "</b> nodes and DPLL <b>" + fmt(res.dp.n) + "</b>. " +
        "The bars use a <i>logarithmic</i> scale, so a bar twice as long means the count is squared, not doubled. Times: " + res.bf.ms.toFixed(1) + " ms, " + res.bt.ms.toFixed(1) + " ms, " + res.dp.ms.toFixed(1) + " ms.";
    }
    function reduced() { return V.reduced(); }
    $("r-n").addEventListener("input", function () { $("r-nout").textContent = this.value; });
    $("r-run").addEventListener("click", function () {
      var n = +$("r-n").value, ratio = +$("r-ratio").value, m = Math.round(n * ratio), cs = A.random3SAT(n, m, A.rng(seedC++ * 7919 + (Math.random() * 1e6 | 0)));
      $("r-info").textContent = "Random 3-SAT: " + n + " variables, " + m + " clauses (ratio " + ratio + ").";
      show(runSolvers(cs, n), n, m);
    });
    $("r-scale").addEventListener("click", function () {
      var btn = this, ratio = +$("r-ratio").value, ns = [6, 8, 10, 12, 14, 16, 18, 20], res = [], i = 0, reps = 12, rand = A.rng(31337);
      btn.disabled = true; $("r-chart-wrap").hidden = false;
      $("r-chart-hint").textContent = "averages over " + reps + " random formulas per n, " + ratio + " clauses per variable";
      (function next() {
        if (i >= ns.length) { btn.disabled = false; $("r-narr").className = "narr k-ok"; $("r-narr").innerHTML = "Each +2 variables multiplies brute force by about 4 (a straight line on a log scale means exponential growth). Backtracking and DPLL grow much more slowly on these random formulas, but their lines still rise: on the hardest instances they are exponential too. Nobody knows an algorithm that is polynomial on every 3-SAT instance."; return; }
        var n = ns[i], acc = { bf: 0, bt: 0, dp: 0 }, j, r;
        for (j = 0; j < reps; j++) { r = runSolvers(A.random3SAT(n, Math.round(n * ratio), rand), n); acc.bf += r.bf.n; acc.bt += r.bt.n; acc.dp += r.dp.n; }
        res.push({ n: n, bf: acc.bf / reps, bt: acc.bt / reps, dp: acc.dp / reps });
        i++; chart(res, ns); $("r-narr").className = "narr k-info"; $("r-narr").textContent = "Scaling experiment: n = " + n + " done (" + i + " of " + ns.length + ").";
        setTimeout(next, 10);
      })();
      function done() {}
    });
    function chart(res, ns) {
      var c = $("r-chart"), W = 640, H = 300, L = 54, R = 16, T = 14, B = 34, ymax = Math.log10(Math.pow(2, 20)) + 0.1, i;
      c.innerHTML = "";
      function X(n) { return L + (n - ns[0]) / (ns[ns.length - 1] - ns[0]) * (W - L - R); }
      function Y(v) { return T + (1 - Math.log10(Math.max(v, 1)) / ymax) * (H - T - B); }
      for (i = 0; i <= 6; i++) { var yy = T + (1 - i / 6) * (H - T - B * 1); }
      [0, 1, 2, 3, 4, 5, 6].forEach(function (p) {
        var y = Y(Math.pow(10, p)); svg("line", { x1: L, x2: W - R, y1: y, y2: y, class: "gr" }, c); V.text(c, L - 6, y + 4, "10^" + p, "", { "text-anchor": "end" });
      });
      ns.forEach(function (n) { V.text(c, X(n), H - 12, String(n), "", { "text-anchor": "middle" }); });
      V.text(c, (L + W - R) / 2, H - 0, "number of variables n", "", { "text-anchor": "middle" });
      svg("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, class: "ax" }, c);
      ["bf", "bt", "dp"].forEach(function (k) {
        var pts = res.map(function (r) { return X(r.n) + "," + Y(r[k]); }).join(" ");
        svg("polyline", { points: pts, class: "ln " + k }, c);
        res.forEach(function (r) { svg("circle", { cx: X(r.n), cy: Y(r[k]), r: 3.5, class: "pt " + k }, c); });
      });
    }
  }

  initWeb(); initRace();
})();
