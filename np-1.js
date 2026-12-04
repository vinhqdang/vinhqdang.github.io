/* NP I: reductions. Editable IS / VC / SC graph, SAT -> 3-SAT, 3-SAT -> Independent Set gadget, certificate checker. */
(function () {
  "use strict";
  var A = window.NPAlgo, V = window.NPViz, $ = V.$, svg = V.svg, esc = V.esc, fmt = V.fmt;
  var SVGNS = "http://www.w3.org/2000/svg";

  function clientToSvg(el, ev) {
    var pt = el.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    var m = el.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  function litHtml(l, names, nv0, cls) {
    var nm = A.litName(l, names), isNew = nv0 !== undefined && Math.abs(l) > nv0;
    return '<span class="lt' + (isNew ? " new" : "") + (cls ? " " + cls : "") + '">' + esc(nm) + "</span>";
  }
  function clauseHtml(c, names, nv0, a) {
    var cls = a ? (A.evalClause(c, a) ? " true" : " false") : "";
    return '<span class="cl' + cls + '">(' + c.map(function (l) { return litHtml(l, names, nv0, a && A.litTrue(l, a) ? "true" : ""); }).join(" ∨ ") + ")</span>";
  }
  function human(sec) {
    if (sec < 1e-6) return "under a microsecond";
    if (sec < 1e-3) return (sec * 1e6).toFixed(0) + " µs";
    if (sec < 1) return (sec * 1e3).toFixed(0) + " ms";
    if (sec < 60) return sec.toFixed(1) + " s";
    if (sec < 3600) return (sec / 60).toFixed(0) + " min";
    if (sec < 86400) return (sec / 3600).toFixed(0) + " hours";
    if (sec < 86400 * 365) return (sec / 86400).toFixed(0) + " days";
    if (sec < 86400 * 365 * 1e6) return fmt(sec / 86400 / 365) + " years";
    return "far longer than the age of the universe";
  }
  function setText(el, s) { el.textContent = s; }

  /* ================================================================ 1. IS / VC / SC */
  function initGraph() {
    var W = 460, H = 360, MAXN = 16;
    var G = { n: 0, edges: [], pos: [] }, S = 0, pend = -1, watch = null, cache = null;
    var svgEl = $("g-svg"), player;
    svgEl.setAttribute("viewBox", "0 0 " + W + " " + H);

    function circ(n) { return V.circle(n, W / 2, H / 2, Math.min(W, H) / 2 - 38); }
    var PRESETS = [
      { id: "p7", name: "Seven vertices (an example for the slides’ notation)", n: 7, e: "1-2, 1-3, 2-3, 2-4, 3-5, 4-5, 4-6, 5-7, 6-7" },
      { id: "path", name: "Path on 5 vertices", n: 5, e: "1-2, 2-3, 3-4, 4-5" },
      { id: "tri", name: "Triangle with a tail", n: 5, e: "1-2, 2-3, 1-3, 3-4, 4-5" },
      { id: "c5", name: "5-cycle", n: 5, e: "1-2, 2-3, 3-4, 4-5, 5-1" },
      { id: "star", name: "Star (one centre)", n: 6, e: "1-2, 1-3, 1-4, 1-5, 1-6" },
      { id: "k5", name: "Complete graph K5", n: 5, e: "1-2, 1-3, 1-4, 1-5, 2-3, 2-4, 2-5, 3-4, 3-5, 4-5" },
      { id: "k33", name: "Bipartite K3,3", n: 6, e: "1-4, 1-5, 1-6, 2-4, 2-5, 2-6, 3-4, 3-5, 3-6" }
    ];
    V.fillSelect($("g-preset"), PRESETS);

    function parseEdges(text, n) {
      var parts = text.split(/[,;\n]/), edges = [], seen = {}, maxIdx = n, i, m;
      for (i = 0; i < parts.length; i++) {
        var p = parts[i].trim(); if (!p) continue;
        m = /^(\d+)\s*[-–—]\s*(\d+)$/.exec(p);
        if (!m) return { error: "I cannot read “" + p + "”. Write edges like 1-2, 2-3." };
        var u = +m[1], v = +m[2];
        if (u === v) return { error: "Vertex " + u + " cannot be joined to itself." };
        if (u < 1 || v < 1 || u > MAXN || v > MAXN) return { error: "Vertex numbers must be between 1 and " + MAXN + "." };
        maxIdx = Math.max(maxIdx, u, v);
        var a = Math.min(u, v) - 1, b = Math.max(u, v) - 1, key = a + "," + b;
        if (!seen[key]) { seen[key] = 1; edges.push([a, b]); }
      }
      return { edges: edges, n: maxIdx };
    }
    function load(n, edges, keepPos) {
      var layout = circ(n), pos = [], i;
      for (i = 0; i < n; i++) pos.push(keepPos && G.pos[i] ? G.pos[i] : layout[i]);
      G = { n: n, edges: edges, pos: pos };
      S &= V_mask(n); pend = -1; structureChanged();
    }
    function V_mask(n) { return A.fullMask(n); }
    function loadPreset(id) {
      var p = PRESETS.filter(function (x) { return x.id === id; })[0], r = parseEdges(p.e, p.n);
      S = 0; $("g-err").textContent = ""; load(p.n, r.edges, false);
    }
    function setEdgesText() { $("g-edges").value = G.edges.map(function (e) { return (e[0] + 1) + "-" + (e[1] + 1); }).join(", "); }
    function sig() { return G.n + ":" + G.edges.join(";"); }
    function solved() { // brute force results, cached per graph structure
      if (!cache || cache.sig !== sig()) {
        var t0 = performance.now(), b = A.bruteIS(G.n, G.edges), sc = A.bruteSetCover(A.vcToSetCover(G.n, G.edges));
        cache = { sig: sig(), b: b, sc: sc, ms: performance.now() - t0 };
      }
      return cache;
    }

    /* ---- drawing */
    function curMask() { return watch ? watch.mask : S; }
    function draw() {
      var M = curMask(), anyS = M !== 0 || !!watch, i;
      svgEl.innerHTML = "";
      var bad = A.insideEdges(G.edges, M), badSet = {}; bad.forEach(function (k) { badSet[k] = 1; });
      var gE = svg("g", null, svgEl), gN = svg("g", null, svgEl);
      G.edges.forEach(function (e, k) {
        var a = G.pos[e[0]], b = G.pos[e[1]], g = svg("g", { class: "gv-e" + (badSet[k] ? " bad" : "") }, gE);
        svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, g);
        if ($("g-enum") && $("g-enum").checked) V.text(gE, (a.x + b.x) / 2, (a.y + b.y) / 2, "e" + (k + 1), "gv-el");
      });
      G.pos.forEach(function (p, v) {
        var inS = M >> v & 1, cls = "gv-n" + (inS ? " s" : (anyS ? " vc" : "")) + (pend === v ? " pend" : "");
        var g = svg("g", { class: cls, "data-v": v, tabindex: 0, role: "button", "aria-label": "Vertex " + (v + 1) + (inS ? ", in S" : ", not in S") + (pend === v ? ", selected for an edge" : "") }, gN);
        svg("circle", { cx: p.x, cy: p.y, r: 19 }, g);
        V.text(g, p.x, p.y, String(v + 1), "gv-name");
      });
    }

    /* ---- side panels */
    function update() {
      var M = curMask(), n = G.n, m = G.edges.length, inside = A.insideEdges(G.edges, M).length;
      var isInd = inside === 0, C = A.fullMask(n) & ~M, isVC = A.isVertexCover(n, G.edges, C), size = A.popcount(M);
      var ver = $("g-verdict");
      var v = A.verifyIS(n, G.edges, M, 0);
      ver.className = "verdict " + (isInd ? "ok" : "no");
      ver.innerHTML = (watch ? "<b>Watching subset " + (watch.i + 1) + ".</b> " : "") +
        "S has " + size + " vertices. <b>S " + (isInd ? "is" : "is not") + " independent</b>" + (isInd ? "" : " (" + inside + " edge" + (inside > 1 ? "s" : "") + " inside S)") + ". " +
        "<b>V − S " + (isVC ? "is" : "is not") + " a vertex cover</b>" + (isVC ? "" : " (" + inside + " edge" + (inside > 1 ? "s" : "") + " not touched)") + ". " +
        "<br><span class=\"small-text muted\">Checking took " + v.ops + " steps, one look at each edge: polynomial.</span>";
      V.counters($("g-cnt"), [["|S|", size, ""], ["|V − S|", n - size, ""], ["edges inside S", inside, inside ? "bad" : "good"], ["edges missed by V − S", m - edgesCovered(C), (m - edgesCovered(C)) ? "bad" : "good"]]);
      decision();
      scTable(M);
    }
    function edgesCovered(C) { var c = 0; G.edges.forEach(function (e) { if ((C >> e[0] & 1) || (C >> e[1] & 1)) c++; }); return c; }
    function decision() {
      var k = +$("g-k").value || 0, r = solved(), n = G.n, a = r.b.size, tau = r.b.vcSize, sc = r.sc.size;
      var yes = a >= k;
      function row(txt, ok, why) { return '<div class="verdict ' + (ok ? "ok" : "no") + '" style="margin:6px 0"><span class="npill ' + (ok ? "yes" : "no") + '">' + (ok ? "yes" : "no") + "</span> " + txt + ' <span class="small-text muted">' + why + "</span></div>"; }
      $("g-dec").innerHTML =
        row("Independent set of size ≥ " + k + "?", yes, "largest has size " + a) +
        row("Vertex cover of size ≤ " + (n - k) + " (= n − k)?", n - k >= 0 && tau <= n - k, "smallest has size " + tau) +
        row("Set cover with ≤ " + (n - k) + " sets?", n - k >= 0 && sc <= n - k, "smallest uses " + sc + " set" + (sc === 1 ? "" : "s"));
    }
    function scTable(M) {
      var sc = A.vcToSetCover(G.n, G.edges), C = A.fullMask(G.n) & ~M, rows = "<thead><tr><th>Set</th><th>Elements (edges)</th><th>chosen?</th></tr></thead><tbody>";
      sc.sets.forEach(function (s, v) {
        var on = C >> v & 1;
        rows += '<tr class="' + (M ? (on ? "ok" : "") : "") + '"><td><b>S<sub>' + (v + 1) + "</sub></b></td><td>{" + s.map(function (x) { return "e" + (x + 1); }).join(", ") + "}</td><td>" + (M ? (on ? "yes (v ∉ S)" : "–") : "–") + "</td></tr>";
      });
      var covers = A.isSetCover(sc, C);
      rows += '</tbody><tfoot><tr><td colspan="3" class="small-text">' + (M ? "The chosen sets <b>" + (covers ? "cover" : "do not cover") + "</b> all " + sc.m + " elements." : "Pick some vertices for S to see which sets V − S chooses.") + "</td></tr></tfoot>";
      $("g-sc").innerHTML = rows;
    }
    function growth() {
      var ns = [G.n, 10, 20, 30, 40, 50, 60, 80], rows = "<thead><tr><th>n</th><th class=\"num\">subsets 2<sup>n</sup></th><th class=\"num\">at 10<sup>9</sup> per second</th></tr></thead><tbody>";
      ns.forEach(function (n, i) {
        var c = Math.pow(2, n);
        rows += "<tr" + (i === 0 ? ' class="cur"' : "") + "><td>" + n + (i === 0 ? " (your graph)" : "") + '</td><td class="num">' + fmt(c) + '</td><td class="num">' + human(c / 1e9) + "</td></tr>";
      });
      $("g-growth").innerHTML = rows + "</tbody>";
    }
    function structureChanged() {
      setEdgesText(); $("g-k").max = G.n; watch = null; cache = null;
      growth(); loadPlayer(); draw(); update();
    }

    /* ---- watch brute force */
    function loadPlayer() {
      var pc = $("g-player");
      if (G.n > 7) { pc.hidden = true; $("g-narr").className = "narr"; $("g-narr").textContent = "Your graph has " + G.n + " vertices, which means " + fmt(Math.pow(2, G.n)) + " subsets: too many to watch one by one. Remove vertices (mode “delete a vertex”) or choose a smaller preset to use the step player."; V.counters($("g-wcnt"), []); return; }
      pc.hidden = false;
      player.load(A.bruteSteps(G.n, G.edges));
      watch = null; // the user starts from their own S until they press a player button
    }
    function listSet(m) { var o = [], v; for (v = 0; v < G.n; v++) if (m >> v & 1) o.push(v + 1); return "{" + o.join(", ") + "}"; }
    function onStep(st, i, all) {
      st.i = i; watch = st;
      var nar = $("g-narr"), cnt = 0, j;
      for (j = 0; j <= i; j++) if (all[j].ok) cnt++;
      nar.className = "narr " + (st.ok ? "k-ok" : "k-no");
      nar.innerHTML = "Subset " + (i + 1) + " of " + all.length + ": <b>S = " + listSet(st.mask) + "</b>. " +
        (st.ok ? "No edge has both ends in S, so S is independent (size " + st.size + ")." : "Edge <b>" + (G.edges[st.viol[0]][0] + 1) + "–" + (G.edges[st.viol[0]][1] + 1) + "</b> has both ends in S, so S is not independent.") +
        " Best so far: <b>" + listSet(st.best) + "</b>, size " + st.bestSize + ".";
      V.counters($("g-wcnt"), [["subsets looked at", (i + 1) + " / " + all.length, ""], ["independent so far", cnt, ""], ["best size", st.bestSize, "good"]]);
      draw(); update();
    }

    /* ---- interaction */
    function nodeAction(v) {
      var mode = $("g-mode").value;
      if (mode !== "pick") pend = mode === "edge" ? pend : -1;
      if (mode === "pick") { if (watch) { watch = null; S = 0; } S ^= 1 << v; }
      else if (mode === "edge") {
        if (pend < 0) pend = v;
        else if (pend === v) pend = -1;
        else {
          var a = Math.min(pend, v), b = Math.max(pend, v), idx = -1;
          G.edges.forEach(function (e, k) { if (e[0] === a && e[1] === b) idx = k; });
          if (idx >= 0) G.edges.splice(idx, 1); else G.edges.push([a, b]);
          pend = -1; structureChanged(); return;
        }
        draw(); return;
      } else if (mode === "del") {
        var map = [], n2 = 0, i;
        for (i = 0; i < G.n; i++) map.push(i === v ? -1 : n2++);
        var edges = G.edges.filter(function (e) { return e[0] !== v && e[1] !== v; }).map(function (e) { return [map[e[0]], map[e[1]]]; });
        var pos = G.pos.filter(function (p, k) { return k !== v; }), S2 = 0;
        for (i = 0; i < G.n; i++) if (map[i] >= 0 && (S >> i & 1)) S2 |= 1 << map[i];
        G = { n: n2, edges: edges, pos: pos }; S = S2; structureChanged(); return;
      }
      draw(); update();
    }
    var drag = null;
    svgEl.addEventListener("pointerdown", function (ev) {
      var g = ev.target.closest(".gv-n");
      if (!g) return;
      var v = +g.getAttribute("data-v"), p = clientToSvg(svgEl, ev);
      drag = { v: v, sx: p.x, sy: p.y, ox: G.pos[v].x, oy: G.pos[v].y, moved: false };
      try { svgEl.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      ev.preventDefault();
    });
    svgEl.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      var p = clientToSvg(svgEl, ev), dx = p.x - drag.sx, dy = p.y - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      G.pos[drag.v] = { x: Math.max(22, Math.min(W - 22, drag.ox + dx)), y: Math.max(22, Math.min(H - 22, drag.oy + dy)) };
      draw();
    });
    function endDrag(ev) {
      if (!drag) return;
      var d = drag; drag = null;
      if (!d.moved) nodeAction(d.v);
    }
    svgEl.addEventListener("pointerup", endDrag);
    svgEl.addEventListener("pointercancel", function () { drag = null; });
    svgEl.addEventListener("click", function (ev) {
      if (ev.target.closest(".gv-n")) return;
      if ($("g-mode").value === "add" && G.n < MAXN) {
        var p = clientToSvg(svgEl, ev), pos = G.pos.slice();
        pos.push({ x: Math.max(22, Math.min(W - 22, Math.round(p.x))), y: Math.max(22, Math.min(H - 22, Math.round(p.y))) });
        G = { n: G.n + 1, edges: G.edges, pos: pos }; structureChanged();
      } else if ($("g-mode").value === "edge") { pend = -1; draw(); }
    });
    svgEl.addEventListener("keydown", function (ev) {
      var g = ev.target.closest && ev.target.closest(".gv-n");
      if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); nodeAction(+g.getAttribute("data-v")); var again = svgEl.querySelector('[data-v="' + g.getAttribute("data-v") + '"]'); if (again) again.focus(); }
    });
    $("g-mode").addEventListener("change", function () { pend = -1; draw(); });
    $("g-preset").addEventListener("change", function () { loadPreset(this.value); });
    $("g-random").addEventListener("click", function () {
      var rand = A.rng((Math.random() * 1e9) | 0), n = 6 + Math.floor(rand() * 5), g = A.randomGraph(n, 0.3, rand);
      S = 0; $("g-err").textContent = ""; load(n, g.edges, false);
    });
    $("g-clear").addEventListener("click", function () { S = 0; watch = null; draw(); update(); });
    $("g-apply").addEventListener("click", function () {
      var r = parseEdges($("g-edges").value, G.n);
      if (r.error) { $("g-err").textContent = r.error; return; }
      $("g-err").textContent = ""; load(r.n, r.edges, true);
    });
    $("g-edges").addEventListener("keydown", function (ev) { if (ev.key === "Enter") $("g-apply").click(); });
    $("g-k").addEventListener("input", decision);
    $("g-solve").addEventListener("click", function () {
      var r = solved(), b = r.b, t0 = performance.now(), again = A.bruteIS(G.n, G.edges), ms = performance.now() - t0;
      watch = null; S = b.mask; draw(); update();
      var el = $("g-solved");
      el.className = "verdict ok";
      el.innerHTML = "Brute force looked at <b>" + fmt(again.checked) + "</b> subsets (2<sup>" + G.n + "</sup>) in " + ms.toFixed(1) + " ms. Largest independent set: <b>" + listSet(b.mask) + "</b>, size α = " + b.size +
        ". So the smallest vertex cover is V − S, size τ = " + b.vcSize + ", and α + τ = " + (b.size + b.vcSize) + " = n. Smallest set cover: " + r.sc.size + " sets.";
    });
    $("g-time").addEventListener("click", function () {
      var rand = A.rng(2024), ns = [], n, out = "<thead><tr><th>n</th><th class=\"num\">subsets</th><th class=\"num\">measured</th><th class=\"num\">× previous</th></tr></thead><tbody>", prev = 0;
      var btn = this; btn.disabled = true;
      for (n = 8; n <= 24; n += 2) ns.push(n);
      var i = 0, rows = "";
      (function next() {
        if (i >= ns.length) { $("g-growth").innerHTML = out + rows + "</tbody>"; btn.disabled = false; $("g-solved").className = "verdict info"; $("g-solved").textContent = "Each +2 vertices multiplies the number of subsets by 4, and the measured time follows (small graphs are dominated by timer noise). Do the same for n = 60 and the table above says: years."; return; }
        var nn = ns[i], g = A.randomGraph(nn, 0.3, rand), t0 = performance.now(), b = A.bruteIS(nn, g.edges), ms = performance.now() - t0;
        rows += "<tr><td>" + nn + '</td><td class="num">' + fmt(b.checked) + '</td><td class="num">' + (ms < 1 ? "<1 ms" : ms.toFixed(0) + " ms") + '</td><td class="num">' + (prev ? "×" + (ms / prev).toFixed(1) : "") + "</td></tr>";
        prev = Math.max(ms, 0.5); i++;
        $("g-growth").innerHTML = out + rows + "</tbody>";
        setTimeout(next, 20);
      })();
    });
    var cb = document.createElement("label"); cb.className = "field inline"; cb.innerHTML = '<input type="checkbox" id="g-enum" checked /> edge labels e1, e2, …';
    $("g-clear").parentNode.appendChild(cb); $("g-enum").addEventListener("change", draw);

    player = new V.Player($("g-player"), onStep);
    loadPreset("p7");
  }

  /* ================================================================ 2. SAT -> 3-SAT */
  function initSat3() {
    var PRE = [
      { id: "a", name: "Long clauses", t: "(x1 | ~x2 | x3 | x4 | ~x5) & (~x1 | x2 | ~x3 | x4 | x5 | ~x6) & (x2 | x6)" },
      { id: "b", name: "A single 4-literal clause", t: "(x1 | x2 | ~x3 | x4)" },
      { id: "c", name: "Short clauses (padding)", t: "(x1) & (~x1 | x2) & (~x2 | x3 | x1)" },
      { id: "d", name: "Unsatisfiable: (x) and (not x)", t: "(x) & (~x)" },
      { id: "e", name: "Already 3-SAT", t: "(x1 | ~x2 | x3) & (~x1 | x2 | ~x3)" }
    ];
    V.fillSelect($("s-pre"), PRE);
    var P = null, SP = null, names = null, asg = null, ext = null;
    function uniqueNames(f, sp) {
      var used = {}, out = f.names.slice(), c = 1, i;
      f.names.forEach(function (n) { used[n] = 1; });
      for (i = f.nv + 1; i <= sp.nv; i++) { while (used["z" + c]) c++; out.push("z" + c); used["z" + c] = 1; c++; }
      return out;
    }
    function run() {
      var f = A.parseCNF($("s-in").value), err = $("s-err");
      asg = ext = null;
      if (!f.ok) { err.textContent = f.error; return; }
      if (f.clauses.length > 12 || f.nv > 14 || f.clauses.some(function (c) { return c.length > 8; })) { err.textContent = "Keep it small: at most 12 clauses, 14 variables and 8 literals per clause."; return; }
      err.textContent = "";
      P = f; SP = A.splitTo3SAT(f.clauses, f.nv); names = uniqueNames(f, SP);
      render(); verdict();
    }
    function render() {
      var rows = "<thead><tr><th>#</th><th>Original clause</th><th>Becomes (3-SAT)</th></tr></thead><tbody>", lits0 = 0, lits1 = SP.clauses.length * 3;
      P.clauses.forEach(function (c, i) {
        var g = SP.groups[i], out = SP.clauses.slice(g.first, g.first + g.count).map(function (d) { return clauseHtml(d, names, P.nv, ext); }).join(" ");
        lits0 += c.length;
        var note = { keep: "already 3 literals", chain: "chain of " + g.count + " clauses, new variables " + g.newVars.map(function (v) { return names[v - 1]; }).join(", "), pad2: "padded with " + names[g.newVars[0] - 1], pad1: "padded with " + g.newVars.map(function (v) { return names[v - 1]; }).join(", ") }[g.kind];
        rows += "<tr><td>" + (i + 1) + "</td><td>" + clauseHtml(c, names, undefined, asg) + " <span class=\"small-text muted\">(" + c.length + (c.length === 1 ? " literal" : " literals") + ")</span></td><td>" + out + '<div class="small-text muted">' + note + "</div></td></tr>";
      });
      $("s-tab").innerHTML = rows + "</tbody>";
      V.counters($("s-cnt"), [["clauses", P.clauses.length + " → " + SP.clauses.length, ""], ["variables", P.nv + " → " + SP.nv, ""], ["literals", lits0 + " → " + lits1, ""]]);
    }
    function verdict() {
      var a = A.dpll(P.clauses, P.nv), b = A.dpll(SP.clauses, SP.nv), el = $("s-ver");
      el.className = "verdict " + (a.sat === b.sat ? "ok" : "no");
      el.innerHTML = "Original: <b>" + (a.sat ? "satisfiable" : "unsatisfiable") + "</b>. 3-SAT version: <b>" + (b.sat ? "satisfiable" : "unsatisfiable") + "</b>. " + (a.sat === b.sat ? "Same answer, as the reduction promises." : "They differ: this would be a bug.");
      var n = $("s-narr"); n.className = "narr"; n.innerHTML = "Edit the formula or press the button. A reduction must keep the yes/no answer: <b>Φ is satisfiable ⇔ the new formula is.</b>";
    }
    $("s-solve").addEventListener("click", function () {
      if (!P) return;
      var r = A.dpll(P.clauses, P.nv), n = $("s-narr");
      if (!r.sat) { asg = ext = null; render(); n.className = "narr k-no"; n.innerHTML = "No assignment satisfies the original formula, and (as the reduction promises) none satisfies the 3-SAT version either."; return; }
      asg = r.assignment; ext = A.extendAssignment(P.clauses, SP, asg); render();
      var ok = A.evalCNF(SP.clauses, ext);
      n.className = "narr " + (ok ? "k-ok" : "k-no");
      n.innerHTML = "Original variables: " + P.names.map(function (nm, i) { return "<b>" + esc(nm) + "</b>=" + (asg[i + 1] ? "T" : "F"); }).join(", ") +
        ". Extension: " + SP.groups.filter(function (g) { return g.newVars.length; }).map(function (g) { return g.newVars.map(function (v) { return "<b>" + esc(names[v - 1]) + "</b>=" + (ext[v] ? "T" : "F"); }).join(", "); }).join("; ") +
        ". Every clause below is now true (green): " + (ok ? "yes." : "NO.") +
        " In a chain, the z-values are true up to the first true literal and false after it, so each link has a true literal.";
    });
    $("s-pre").addEventListener("change", function () { $("s-in").value = PRE.filter(function (p) { return p.id === $("s-pre").value; })[0].t; run(); });
    $("s-in").addEventListener("input", run);
    $("s-in").value = PRE[0].t; run();
  }

  /* ================================================================ 3. 3-SAT -> Independent Set */
  function initGadget() {
    var PRE = [
      { id: "slide", name: "Three clauses, like the slides", t: "(x1 | ~x2 | ~x3) & (~x1 | x2 | x3) & (x1 | x2 | x4)" },
      { id: "two", name: "Two clauses, satisfiable", t: "(x | y | z) & (~x | ~y | z)" },
      { id: "unsat", name: "Unsatisfiable (4 clauses on 2 variables)", t: "(x | y) & (x | ~y) & (~x | y) & (~x | ~y)" },
      { id: "four", name: "Four clauses", t: "(a | b | c) & (~a | ~b | c) & (~c | a | ~b) & (~a | b | ~c)" }
    ];
    V.fillSelect($("m-pre"), PRE);
    var F = null, Gd = null, asg = null, sel = 0, player, st = { c: 0, e: 0 }, W = 600, H = 200, geo = null;

    function layout() {
      var m = F.clauses.length, cols = Math.min(m, 3), rows = Math.ceil(m / cols), cw = 230, ch = 200, pos = [];
      W = cols * cw + 20; H = rows * ch + 20;
      F.clauses.forEach(function (c, ci) {
        var cx = 10 + (ci % cols) * cw + cw / 2, cy = 10 + Math.floor(ci / cols) * ch + ch / 2 + 6;
        var offs = c.length === 3 ? [[0, -42], [-54, 36], [54, 36]] : c.length === 2 ? [[-46, 0], [46, 0]] : [[0, 0]];
        c.forEach(function (l, p) { pos.push({ x: cx + offs[p][0], y: cy + offs[p][1] }); });
        pos["box" + ci] = { x: cx, y: cy };
      });
      geo = { cols: cols, rows: rows, cw: cw, ch: ch, pos: pos };
    }
    function build() {
      var f = A.parseCNF($("m-in").value), err = $("m-err");
      if (!f.ok) { err.textContent = f.error; return; }
      if (f.clauses.length > 6) { err.textContent = "At most 6 clauses on this page (the brute-force search tries 2^(3k) vertex sets)."; return; }
      if (f.clauses.some(function (c) { return c.length > 3; })) { err.textContent = "Clauses may have 1 to 3 literals here. Use section 2 to split longer ones first."; return; }
      err.textContent = "";
      F = f; Gd = A.satToIS(f.clauses); asg = []; for (var i = 0; i <= f.nv; i++) asg.push(false); sel = 0;
      layout(); svgEl.setAttribute("viewBox", "0 0 " + W + " " + H);
      var steps = [{ c: 0, e: 0, k: "start" }], c, nconf = Gd.kinds.filter(function (k) { return k === "conf"; }).length, j;
      for (c = 1; c <= f.clauses.length; c++) steps.push({ c: c, e: 0, k: "clause" });
      for (j = 1; j <= nconf; j++) steps.push({ c: f.clauses.length, e: j, k: "conf" });
      steps.push({ c: f.clauses.length, e: nconf, k: "end" });
      player.load(steps, steps.length - 1);
      buildChips();
    }
    var svgEl = $("m-svg");
    function nodeCls(v) {
      var nd = Gd.nodes[v], vis = nd.c < st.c, cls = "gv-n" + (vis ? "" : " ghost");
      if (sel >> v & 1) cls += " s";
      return cls;
    }
    function draw() {
      if (!Gd) return;
      svgEl.innerHTML = "";
      var bad = {}, i;
      Gd.edges.forEach(function (e, k) { if ((sel >> e[0] & 1) && (sel >> e[1] & 1)) bad[k] = 1; });
      F.clauses.forEach(function (c, ci) {
        var b = geo.pos["box" + ci], vis = ci < st.c;
        var full = c.every(function (l, p) { return sel >> (Gd.first[ci] + p) & 1 ? false : true; });
        var chosen = c.some(function (l, p) { return sel >> (Gd.first[ci] + p) & 1; });
        svg("rect", { x: b.x - 98, y: b.y - 84, width: 196, height: 168, rx: 14, class: "gv-box" + (chosen ? " done" : "") + (vis ? "" : " ghost"), style: vis ? "" : "opacity:0" }, svgEl);
        if (vis) V.text(svgEl, b.x, b.y - 66, "clause " + (ci + 1), "gv-cl");
      });
      var conf = 0, gE = svg("g", null, svgEl), gN = svg("g", null, svgEl);
      Gd.edges.forEach(function (e, k) {
        var a = geo.pos[e[0]], b = geo.pos[e[1]], kind = Gd.kinds[k], show;
        if (kind === "tri") show = Gd.nodes[e[0]].c < st.c; else { conf++; show = conf <= st.e; }
        if (!show) return;
        var g = svg("g", { class: "gv-e " + kind + (bad[k] ? " bad" : "") }, gE);
        if (kind === "tri") svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, g);
        else {
          var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, off = Math.min(40, len * 0.12);
          svg("path", { d: "M" + a.x + "," + a.y + " Q" + (mx - dy / len * off) + "," + (my + dx / len * off) + " " + b.x + "," + b.y }, g);
        }
        if (conf === st.e && kind === "conf" && st.k === "conf") g.setAttribute("style", "opacity:1");
      });
      Gd.nodes.forEach(function (nd, v) {
        var p = geo.pos[v], g = svg("g", { class: nodeCls(v), "data-v": v, tabindex: nd.c < st.c ? 0 : -1, role: "button", "aria-label": "Vertex for literal " + A.litName(nd.lit, F.names) + " in clause " + (nd.c + 1) + ((sel >> v & 1) ? ", chosen" : "") }, gN);
        svg("circle", { cx: p.x, cy: p.y, r: 21 }, g);
        V.text(g, p.x, p.y, A.litName(nd.lit, F.names), "gv-name sm");
      });
    }
    function buildChips() {
      var h = "";
      F.names.forEach(function (nm, i) { h += '<button type="button" class="vchip ' + (asg[i + 1] ? "t" : "f") + '" data-var="' + (i + 1) + '" aria-pressed="' + !!asg[i + 1] + '" aria-label="Variable ' + esc(nm) + ' is ' + (asg[i + 1] ? "true" : "false") + '. Click to flip.">' + esc(nm) + " = " + (asg[i + 1] ? "T" : "F") + "</button>"; });
      $("m-chips").innerHTML = h;
    }
    function verdict(note) {
      var ev = A.evalCNF(F.clauses, asg), bad = [];
      F.clauses.forEach(function (c, i) { if (!A.evalClause(c, asg)) bad.push(i + 1); });
      var ind = A.isIndependent(Gd.n, Gd.edges, sel), size = A.popcount(sel), el = $("m-ver");
      var full = ind && size >= Gd.k;
      el.className = "verdict " + (ev && full ? "ok" : (ev || full ? "info" : "no"));
      el.innerHTML = "Assignment: Φ is <b>" + (ev ? "true" : "false") + "</b>" + (ev ? "" : " (clause " + bad.join(", ") + " is false)") + ". " +
        "Chosen set: <b>" + size + " of k = " + Gd.k + "</b> vertices, " + (ind ? "independent" : "<b>not</b> independent") + ". " + (note ? "<br>" + note : "");
      V.counters($("m-cnt"), [["vertices", Gd.n, ""], ["edges", Gd.edges.length + " (" + Gd.kinds.filter(function (k) { return k === "conf"; }).length + " conflict)", ""], ["k (clauses)", Gd.k, ""], ["chosen", size + " / " + Gd.k, full ? "good" : ""]]);
    }
    function sync(note) { buildChips(); draw(); verdict(note); }
    function toEnd() { if (player.i < player.steps.length - 1) player.go(player.steps.length - 1); }
    function narrate(kind, html) { var n = $("m-narr"); n.className = "narr " + kind; n.innerHTML = html; }

    function onStep(s, i, all) {
      st = s; draw(); if (F) verdict();
      var m = F.clauses.length;
      if (s.k === "start") narrate("k-info", "Φ = " + esc(A.cnfText(F.clauses, F.names)) + ". It has <b>k = " + m + "</b> clauses. We will build a graph that has an independent set of size " + m + " exactly when Φ is satisfiable. Press ▶ to start.");
      else if (s.k === "clause") narrate("k-new", "<b>Clause " + s.c + "</b> " + esc(A.clauseText(F.clauses[s.c - 1], F.names)) + ": one vertex per literal" + (F.clauses[s.c - 1].length === 3 ? ", joined in a <b>triangle</b>" : (F.clauses[s.c - 1].length === 2 ? ", joined by an edge" : "")) + ". An independent set can contain at most one of them: the literal we promise to make true.");
      else if (s.k === "conf") {
        var cnt = 0, e;
        for (e = 0; e < Gd.edges.length; e++) if (Gd.kinds[e] === "conf") { cnt++; if (cnt === s.e) break; }
        var u = Gd.nodes[Gd.edges[e][0]], w = Gd.nodes[Gd.edges[e][1]];
        narrate("k-new", "<b>Conflict edge:</b> " + esc(A.litName(u.lit, F.names)) + " (clause " + (u.c + 1) + ") and " + esc(A.litName(w.lit, F.names)) + " (clause " + (w.c + 1) + ") contradict each other, so they must not both be chosen.");
      } else narrate("k-ok", "Done: <b>" + Gd.n + " vertices and " + Gd.edges.length + " edges</b>, built in polynomial time. Now choose a truth assignment (it picks one true literal per clause), or choose vertices yourself, and watch the other side follow.");
    }
    $("m-chips").addEventListener("click", function (ev) {
      var b = ev.target.closest(".vchip"); if (!b || !Gd) return;
      toEnd();
      var v = +b.getAttribute("data-var"); asg[v] = !asg[v];
      var r = A.assignmentToIS(Gd, F.clauses, asg); sel = r.mask;
      sync(r.missing.length ? "Clause " + r.missing.map(function (x) { return x + 1; }).join(", ") + " has no true literal, so no vertex can be chosen there: the set is too small." : "Assignment → set: one true literal per clause. Independent, size k. ✓");
      var f = $("m-chips").querySelector('[data-var="' + v + '"]'); if (f) f.focus();
    });
    svgEl.addEventListener("click", function (ev) {
      var g = ev.target.closest(".gv-n"); if (!g || !Gd || g.classList.contains("ghost")) return; toggleNode(+g.getAttribute("data-v"));
    });
    svgEl.addEventListener("keydown", function (ev) {
      var g = ev.target.closest && ev.target.closest(".gv-n");
      if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); var v = g.getAttribute("data-v"); toggleNode(+v); var a = svgEl.querySelector('[data-v="' + v + '"]'); if (a) a.focus(); }
    });
    function toggleNode(v) {
      toEnd(); sel ^= 1 << v;
      var ind = A.isIndependent(Gd.n, Gd.edges, sel), size = A.popcount(sel), note = "";
      if (ind && size >= Gd.k) { asg = A.isToAssignment(Gd, sel, F.nv).assignment; note = "Set → assignment: make each chosen literal true (the other variables can be anything). Φ is satisfied ✓"; }
      else if (!ind) note = "Two chosen vertices are joined by a red edge: either two literals of one clause, or a variable chosen both true and false.";
      sync(note);
    }
    $("m-find").addEventListener("click", function () {
      toEnd(); var r = A.bruteSAT(F.clauses, F.nv);
      if (!r.sat) { sel = 0; sync("Brute force tried all " + fmt(r.checked) + " assignments: Φ is unsatisfiable, so the graph has no independent set of size k."); return; }
      asg = r.assignment; sel = A.assignmentToIS(Gd, F.clauses, asg).mask; sync("Found after " + fmt(r.checked) + " of " + fmt(Math.pow(2, F.nv)) + " assignments. Assignment → independent set of size k ✓");
    });
    $("m-isbtn").addEventListener("click", function () {
      toEnd(); var r = A.bruteIS(Gd.n, Gd.edges);
      sel = r.mask;
      if (r.size >= Gd.k) { asg = A.isToAssignment(Gd, sel, F.nv).assignment; sync("Brute force over " + fmt(r.checked) + " vertex subsets found an independent set of size " + r.size + " ≥ k. Read it off as an assignment: Φ is satisfied ✓"); }
      else sync("Brute force over " + fmt(r.checked) + " vertex subsets: the largest independent set has size " + r.size + " < k = " + Gd.k + ". So Φ is unsatisfiable.");
    });
    $("m-clear").addEventListener("click", function () { if (!Gd) return; for (var i = 0; i <= F.nv; i++) asg[i] = false; sel = 0; sync(); });
    $("m-pre").addEventListener("change", function () { $("m-in").value = PRE.filter(function (p) { return p.id === $("m-pre").value; })[0].t; build(); });
    $("m-in").addEventListener("input", build);
    player = new V.Player($("m-player"), onStep);
    $("m-in").value = PRE[0].t; build();
  }

  /* ================================================================ 4. certificates */
  function initCert() {
    var nv = 12, cs, names, asg, ver, player, rand = A.rng(99), seed = 7;
    function nm(i) { return "x" + i; }
    function newInstance() {
      var tries = 0, f;
      do { cs = A.random3SAT(nv, Math.round(3.6 * nv), A.rng(seed++)); f = A.dpll(cs, nv); tries++; } while (!f.sat && tries < 60);
      asg = [false]; for (var i = 1; i <= nv; i++) asg.push(false);
      refresh(false);
    }
    function refresh(toEnd) {
      var chips = "";
      for (var i = 1; i <= nv; i++) chips += '<button type="button" class="vchip ' + (asg[i] ? "t" : "f") + '" data-var="' + i + '" aria-pressed="' + !!asg[i] + '" aria-label="x' + i + ' is ' + (asg[i] ? "true" : "false") + '. Click to flip.">x' + i + "=" + (asg[i] ? "T" : "F") + "</button>";
      $("c-chips").innerHTML = chips;
      ver = A.verifySAT(cs, asg);
      var steps = [{ j: -1 }]; cs.forEach(function (c, j) { steps.push({ j: j }); });
      player.load(steps, toEnd ? steps.length - 1 : 0);
    }
    function onStep(s, i) {
      var rows = "<thead><tr><th>#</th><th>Clause</th><th>Check</th></tr></thead><tbody>", ops = 0, j, bad = 0, fails = [];
      for (j = 0; j < cs.length; j++) {
        var done = j <= s.j, ok = ver.per[j] >= 0;
        if (done) { ops += ver.per[j] >= 0 ? ver.per[j] + 1 : cs[j].length; if (!ok) { bad++; fails.push(j + 1); } }
        rows += '<tr class="' + (done ? (ok ? "ok" : "no") : "") + (j === s.j ? " cur" : "") + '"><td>' + (j + 1) + "</td><td>" + clauseHtml(cs[j], null, undefined, done ? asg : null) + "</td><td>" + (done ? (ok ? "true: " + esc(A.litName(cs[j][ver.per[j]], null)) : "all false") : "") + "</td></tr>";
      }
      $("c-tab").innerHTML = rows + "</tbody>";
      if (j > 0 && s.j >= 0) { var cur = $("c-tab").querySelector("tr.cur"); if (cur && cur.scrollIntoView && s.j < cs.length - 1 && !V.reduced()) { var sc = cur.closest("div"); if (sc) sc.scrollTop = cur.offsetTop - sc.clientHeight / 2; } }
      var n = $("c-narr"), last = s.j === cs.length - 1;
      if (s.j < 0) { n.className = "narr k-info"; n.innerHTML = "The certificate is the assignment above. The certifier will look at each clause once and stop looking inside a clause at its first true literal. Press ▶."; }
      else if (!last) { n.className = "narr " + (ver.per[s.j] >= 0 ? "k-ok" : "k-no"); n.innerHTML = "Clause " + (s.j + 1) + ": " + (ver.per[s.j] >= 0 ? "literal " + esc(A.litName(cs[s.j][ver.per[s.j]], null)) + " is true, so the clause is satisfied." : "<b>every literal is false.</b> The certificate fails.") + " Steps so far: " + ops + "."; }
      else { n.className = "narr " + (bad ? "k-no" : "k-ok"); n.innerHTML = bad ? "Certificate rejected: clause " + fails.join(", ") + " is not satisfied. Flip some variables or press “Search”." : "<b>Certificate accepted.</b> All " + cs.length + " clauses have a true literal, after only " + ops + " steps."; }
      V.counters($("c-cnt"), [["clauses checked", Math.max(0, s.j + 1) + " / " + cs.length, ""], ["steps to verify", ops, "good"], ["assignments to search", fmt(Math.pow(2, nv)), "bad"]]);
      var v = $("c-ver"); v.className = "verdict info";
      v.innerHTML = "Checking one assignment: about <b>" + ver.ops + "</b> steps (linear in the formula). Blindly searching all assignments: up to <b>" + fmt(Math.pow(2, nv)) + " × that</b>. Add one variable and the search space doubles; checking barely changes.";
    }
    $("c-chips").addEventListener("click", function (ev) {
      var b = ev.target.closest(".vchip"); if (!b) return;
      var v = +b.getAttribute("data-var"); asg[v] = !asg[v]; refresh(true);
      var f = $("c-chips").querySelector('[data-var="' + v + '"]'); if (f) f.focus();
    });
    $("c-n").addEventListener("input", function () { nv = +this.value; $("c-nout").textContent = nv; newInstance(); });
    $("c-new").addEventListener("click", newInstance);
    $("c-guess").addEventListener("click", function () { for (var i = 1; i <= nv; i++) asg[i] = Math.random() < 0.5; refresh(true); });
    $("c-search").addEventListener("click", function () {
      var t0 = performance.now(), r = A.bruteSAT(cs, nv), ms = performance.now() - t0;
      if (r.sat) asg = r.assignment;
      refresh(true);
      var n = $("c-narr"); n.className = "narr " + (r.sat ? "k-ok" : "k-no");
      n.innerHTML = r.sat ? "Search tried <b>" + fmt(r.checked) + "</b> assignments (of " + fmt(Math.pow(2, nv)) + ") in " + ms.toFixed(1) + " ms before one worked. Checking that one took " + ver.ops + " steps. Finding is the expensive part." : "This formula is unsatisfiable: search tried all " + fmt(r.checked) + " assignments. A “no” has no short certificate that we know of: that is the asymmetry of NP.";
    });
    player = new V.Player($("c-player"), onStep);
    newInstance();
  }

  initGraph(); initSat3(); initGadget(); initCert();
})();
