/* PSPACE: QBF game tree, brute-force evaluator with call stack, binary counter. */
(function () {
  "use strict";
  var A = window.NPAlgo, V = window.NPViz, $ = V.$, svg = V.svg, esc = V.esc, fmt = V.fmt;
  var PRE = [
    { id: "amy", name: "∃ wins: (x1 ∨ x2)(¬x2 ∨ x3)(¬x1 ∨ x2 ∨ ¬x3)", p: "E x1 A x2 E x3", m: "(x1 | x2) & (~x2 | x3) & (~x1 | x2 | ~x3)" },
    { id: "bob", name: "∀ wins: (x1 ∨ x2)(¬x2 ∨ x3)(¬x1 ∨ ¬x2 ∨ ¬x3)", p: "E x1 A x2 E x3", m: "(x1 | x2) & (~x2 | x3) & (~x1 | ~x2 | ~x3)" },
    { id: "four", name: "Four rounds", p: "E a A b E c A d", m: "(a | b | c) & (~a | ~b | d) & (~c | b | ~d) & (a | ~d | c)" },
    { id: "five", name: "Five rounds (32 leaves)", p: "E x1 A x2 E x3 A x4 E x5", m: "(x1 | x2 | x5) & (~x2 | x3 | x4) & (~x3 | ~x4 | x5) & (~x1 | ~x5 | x4) & (x2 | ~x4 | ~x5)" },
    { id: "sat", name: "Only ∃: this is plain SAT", p: "E x1 E x2 E x3", m: "(x1 | x2) & (~x1 | x3) & (~x2 | ~x3)" },
    { id: "swap", name: "Order matters: ∀ moves first", p: "A x2 E x1 E x3", m: "(x1 | x2) & (~x2 | x3) & (~x1 | x2 | ~x3)" }
  ];
  var Q = null; // {prefix, names, clauses, n, vals}

  function parse() {
    var r = A.parseQBF($("q-prefix").value, $("q-in").value), err = $("q-err");
    if (!r.ok) { err.textContent = r.error; return false; }
    if (r.nv > 5) { err.textContent = "Use at most 5 variables (the tree has 2^n leaves)."; return false; }
    err.textContent = "";
    Q = { prefix: r.prefix, names: r.names, clauses: r.clauses, n: r.nv, vals: A.qbfTree(r.prefix, r.clauses) };
    return true;
  }
  function depthOf(i) { return Math.floor(Math.log2(i)); }
  function geom(n) {
    var cw = n <= 3 ? 76 : n === 4 ? 54 : 40, L = 78, T = 34, lv = 66;
    return { cw: cw, L: L, T: T, lv: lv, W: L + Math.pow(2, n) * cw + 12, H: T + n * lv + 40,
      x: function (i) { var d = depthOf(i), k = i - Math.pow(2, d), span = Math.pow(2, n - d); return L + (k * span + span / 2) * cw; },
      y: function (i) { return T + depthOf(i) * lv; } };
  }
  /* Draw the tree. opts: nodeCls(i), edgeCls(i) (edge from parent to i), label(i), focusable(i) */
  function drawTree(el, opts) {
    var n = Q.n, g = geom(n), i, size = Math.pow(2, n + 1);
    el.setAttribute("viewBox", "0 0 " + g.W + " " + g.H);
    el.style.minWidth = Math.min(g.W, 560) + "px";
    el.innerHTML = "";
    var gE = svg("g", null, el), gN = svg("g", null, el), d;
    for (d = 0; d < n; d++) V.text(el, 6, g.T + d * g.lv + 4, (Q.prefix[d].q === "E" ? "∃ " : "∀ ") + Q.names[Q.prefix[d].v - 1], "tr-lv");
    V.text(el, 6, g.T + n * g.lv + 4, "Φ value", "tr-lv");
    for (i = 2; i < size; i++) {
      var p = i >> 1, e = svg("g", null, gE);
      svg("line", { x1: g.x(p), y1: g.y(p), x2: g.x(i), y2: g.y(i), class: "tr-e " + (opts.edgeCls(i) || "") }, e);
      if (n <= 4 || depthOf(i) < n) V.text(e, (g.x(p) + g.x(i)) / 2 + (i & 1 ? 9 : -9), (g.y(p) + g.y(i)) / 2 - 2, i & 1 ? "T" : "F", "tr-el");
    }
    for (i = 1; i < size; i++) {
      var dd = depthOf(i), leaf = dd === n, cls = "tr-n " + (opts.nodeCls(i) || ""), x = g.x(i), y = g.y(i);
      var ng = svg("g", { class: cls, "data-i": i, role: opts.focusable(i) ? "button" : "img", tabindex: opts.focusable(i) ? 0 : -1, "aria-label": opts.aria(i) }, gN);
      if (leaf) { svg("rect", { x: x - 11, y: y - 10, width: 22, height: 20, rx: 5, class: "sh" }, ng); V.text(ng, x, y, Q.vals[i] ? "T" : "F", "tr-t sm"); }
      else if (Q.prefix[dd].q === "E") { svg("circle", { cx: x, cy: y, r: 14, class: "sh" }, ng); V.text(ng, x, y, "∃", "tr-t"); }
      else { svg("rect", { x: x - 13, y: y - 13, width: 26, height: 26, rx: 3, class: "sh" }, ng); V.text(ng, x, y, "∀", "tr-t"); }
    }
  }
  function valCls(i) { return Q.vals[i] ? " vt" : " vf"; }

  /* ================================================================ game */
  function initGame() {
    var s = $("q-svg"), path = [], role = "E", revealed = false, token = 0, timer = null, log = [];
    function node() { var i = 1; path.forEach(function (b) { i = 2 * i + b; }); return i; }
    function owner(d) { return Q.prefix[d].q; }
    function pName(q) { return q === "E" ? "∃" : "∀"; }
    function myTurn() { return path.length < Q.n && owner(path.length) === role; }
    function pathNodes() { var set = { 1: 1 }, i = 1; path.forEach(function (b) { i = 2 * i + b; set[i] = 1; }); return set; }
    function draw() {
      var on = pathNodes(), cur = node(), can = {};
      if (myTurn()) { can[2 * cur] = 1; can[2 * cur + 1] = 1; }
      drawTree(s, {
        nodeCls: function (i) { return (on[i] ? "on " : "") + (can[i] ? "can " : "") + (revealed ? valCls(i) : (depthOf(i) === Q.n ? valCls(i) : "")); },
        edgeCls: function (i) { return on[i] ? "on" : (can[i] ? "pick" : ""); },
        focusable: function (i) { return !!can[i]; },
        aria: function (i) { var d = depthOf(i); return d === Q.n ? "Leaf: formula is " + (Q.vals[i] ? "true" : "false") : (Q.prefix[d].q === "E" ? "Existential" : "Universal") + " decision node" + (can[i] ? ", choose " + Q.names[Q.prefix[d - 1].v - 1] + " = " + (i & 1 ? "true" : "false") : ""); }
      });
      counters();
    }
    function counters() {
      var n = Q.n, root = Q.vals[1];
      V.counters($("q-cnt"), [["rounds played", path.length + " / " + n, ""], ["leaves", Math.pow(2, n), ""], ["tree nodes", Math.pow(2, n + 1) - 1, ""], ["formula is", revealed || path.length === n ? (root ? "true" : "false") : "?", revealed || path.length === n ? (root ? "good" : "bad") : ""]]);
    }
    function narr(kind, html) { var el = $("q-narr"); el.className = "narr " + kind; el.innerHTML = html; }
    function logHtml() { return log.length ? "<br><span class=\"small-text muted\">Moves so far: " + log.join(", ") + "</span>" : ""; }
    function say() {
      var d = path.length, n = Q.n;
      if (d === n) {
        var leaf = node(), v = Q.vals[leaf], eWins = v, iWin = (role === "E") === eWins, root = Q.vals[1];
        narr(iWin ? "k-ok" : "k-no", "Game over. Φ is <b>" + (v ? "true" : "false") + "</b> for this assignment, so <b>" + (eWins ? "∃ (existential)" : "∀ (universal)") + " wins</b>: " + (iWin ? "you win!" : "you lose.") +
          " With perfect play from both sides the formula is <b>" + (root ? "true, so ∃ wins" : "false, so ∀ wins") + "</b>; you were playing " + pName(role) + (((role === "E") === root) ? ", the side that can force a win." : ", the side that cannot force a win (a perfect opponent beats you)."));
        return;
      }
      var q = owner(d), nm = esc(Q.names[Q.prefix[d].v - 1]);
      if (myTurn()) narr("k-new", "Round " + (d + 1) + " of " + n + ": <b>your move</b> as " + pName(role) + ". Set <b>" + nm + "</b> by clicking the left node (false) or the right node (true)." + logHtml());
      else narr("k-info", "Round " + (d + 1) + " of " + n + ": the opponent (" + pName(q) + ") is choosing <b>" + nm + "</b>…" + logHtml());
    }
    function advance() {
      var my = token;
      say(); draw();
      if (path.length < Q.n && !myTurn()) {
        timer = setTimeout(function () {
          if (my !== token) return;
          var cur = node(), d = path.length, q = owner(d), b;
          if ($("q-opp").value === "rand") b = Math.random() < 0.5 ? 0 : 1;
          else { var want = q === "E"; b = Q.vals[2 * cur + 1] === want && Q.vals[2 * cur] !== want ? 1 : 0; }
          log.push(esc(Q.names[Q.prefix[d].v - 1]) + "=" + (b ? "T" : "F") + " (" + pName(q) + " opponent)");
          path.push(b); advance();
        }, V.reduced() ? 0 : 550);
      }
    }
    function move(b) {
      if (!myTurn()) return;
      var d = path.length;
      log.push(esc(Q.names[Q.prefix[d].v - 1]) + "=" + (b ? "T" : "F") + " (you)");
      path.push(b); advance();
    }
    function reset() { token++; clearTimeout(timer); path = []; log = []; role = $("q-role").value; advance(); }
    s.addEventListener("click", function (ev) {
      var g = ev.target.closest(".tr-n.can"); if (g) move(+g.getAttribute("data-i") & 1);
    });
    s.addEventListener("keydown", function (ev) {
      var g = ev.target.closest && ev.target.closest(".tr-n.can");
      if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); move(+g.getAttribute("data-i") & 1); var f = s.querySelector(".tr-n.can"); if (f) f.focus(); }
    });
    $("q-new").addEventListener("click", reset);
    $("q-role").addEventListener("change", reset);
    $("q-undo").addEventListener("click", function () {
      token++; clearTimeout(timer);
      if (path.length) { path.pop(); log.pop(); }
      while (path.length && !myTurn()) { path.pop(); log.pop(); }
      advance();
    });
    $("q-reveal").addEventListener("click", function () {
      revealed = !revealed; this.textContent = revealed ? "Hide the values again" : "Reveal who wins each node (brute force)";
      $("q-reveal-note").textContent = revealed ? "Green = the sub-game is won by ∃, red = won by ∀. Computed by the recursion in section 2." : "";
      draw();
    });
    $("q-opp").addEventListener("change", reset);
    return { reset: function () { revealed = false; $("q-reveal").textContent = "Reveal who wins each node (brute force)"; $("q-reveal-note").textContent = ""; reset(); } };
  }

  /* ================================================================ evaluator */
  function initEval() {
    var s = $("e-svg"), tr = null, player;
    function load() {
      tr = A.qbfTrace(Q.prefix, Q.clauses);
      player.load(tr.events, 0);
    }
    function onStep(ev, k, all) {
      var done = {}, calls = 0, max = 0, j, cur = ev.i, d = ev.d;
      for (j = 0; j <= k; j++) {
        if (all[j].k === "enter") { calls++; if (all[j].d + 1 > max) max = all[j].d + 1; }
        else done[all[j].i] = all[j].val;
      }
      var stack = {}, i = cur; while (i >= 1) { stack[i] = 1; i = i >> 1; }
      drawTree(s, {
        nodeCls: function (i) { var c = ""; if (i in done) c += done[i] ? "vt " : "vf "; if (i === cur) c += "on "; return c; },
        edgeCls: function (i) { return stack[i] ? "on" : ""; },
        focusable: function () { return false },
        aria: function (i) { return "Node " + i + (i in done ? (done[i] ? ", returned true" : ", returned false") : ""); }
      });
      var nm = d < Q.n ? esc(Q.names[Q.prefix[d].v - 1]) : "", n = Q.n, el = $("e-narr"), q = d < n ? Q.prefix[d].q : "";
      var asg = []; i = cur; var bits = []; while (i > 1) { bits.unshift(i & 1); i = i >> 1; }
      asg = bits.map(function (b, t) { return esc(Q.names[Q.prefix[t].v - 1]) + "=" + (b ? "T" : "F"); }).join(", ") || "nothing assigned yet";
      if (ev.k === "enter") { el.className = "narr k-info"; el.innerHTML = d === n ? "Call at a <b>leaf</b> (" + asg + "): just evaluate Φ." : "Call at a " + (q === "E" ? "∃" : "∀") + " node (" + asg + "). Try <b>" + nm + " = false</b> first, then <b>" + nm + " = true</b>."; }
      else {
        el.className = "narr " + (ev.val ? "k-ok" : "k-no");
        if (d === n) el.innerHTML = "Φ is <b>" + (ev.val ? "true" : "false") + "</b> under " + asg + ". Return " + (ev.val ? "true" : "false") + ".";
        else { var l = done[2 * cur], r = done[2 * cur + 1]; el.innerHTML = "Both children returned (" + (l ? "true" : "false") + ", " + (r ? "true" : "false") + "). At a " + (q === "E" ? "∃ node return <b>true if either</b> is true" : "∀ node return <b>true only if both</b> are true") + ": returns <b>" + (ev.val ? "true" : "false") + "</b>." + (d === 0 ? " That is the answer: the formula is <b>" + (ev.val ? "true" : "false") + "</b>." : ""); }
      }
      V.counters($("e-cnt"), [["calls so far", calls + " / " + (Math.pow(2, n + 1) - 1), ""], ["stack now", (d + 1) + " frame" + (d ? "s" : ""), ""], ["deepest stack", max + " (n + 1)", "good"], ["time ~ 2^n", Math.pow(2, n), "bad"]]);
    }
    player = new V.Player($("e-player"), onStep);
    return { load: load };
  }

  /* ================================================================ binary counter */
  function initCounter() {
    var player, n = 4;
    function onStep(st, k) {
      var bits = "", i, v = st;
      for (i = n - 1; i >= 0; i--) bits += '<span class="vchip ' + ((v >> i & 1) ? "t" : "f") + '" style="cursor:default;min-width:2.2em;text-align:center">' + (v >> i & 1) + "</span>";
      $("b-bits").innerHTML = bits;
      V.counters($("b-cnt"), [["value", v, ""], ["steps so far", k, ""], ["bits of memory", n, "good"], ["steps in total", fmt(Math.pow(2, n) - 1), "bad"]]);
    }
    function load() { var steps = [], v; for (v = 0; v < Math.pow(2, n); v++) steps.push(v); player.load(steps, 0); }
    player = new V.Player($("b-player"), onStep);
    $("b-n").addEventListener("input", function () { n = +this.value; $("b-nout").textContent = n; load(); });
    load();
  }

  /* ================================================================ wiring */
  V.fillSelect($("q-pre"), PRE);
  var game, ev, started = false;
  function setFormula(id) {
    var p = PRE.filter(function (x) { return x.id === id; })[0];
    $("q-prefix").value = p.p; $("q-in").value = p.m; apply();
  }
  function apply() {
    if (!parse()) return;
    game.reset(); ev.load();
  }
  game = initGame(); ev = initEval(); initCounter();
  $("q-pre").addEventListener("change", function () { setFormula(this.value); });
  $("q-prefix").addEventListener("input", apply);
  $("q-in").addEventListener("input", apply);
  setFormula("amy");
})();
