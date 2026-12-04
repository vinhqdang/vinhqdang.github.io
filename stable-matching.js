/* Chapter 1, Stable Matching: checker, Gale-Shapley lab, hand play, optimality demo, proposal counting.
   Pure algorithm code lives in stable-algo.js (window.StableAlgo). This file only draws and wires controls. */
(function () {
  "use strict";
  var SA = window.StableAlgo, NS = "http://www.w3.org/2000/svg";
  function $(id) { return document.getElementById(id); }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function ord(k) { return k === 1 ? "1st" : k === 2 ? "2nd" : k === 3 ? "3rd" : k + "th"; }
  function counters(el, items) {
    el.innerHTML = items.map(function (c) { return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>"; }).join("");
  }
  function presetById(id) { return SA.PRESETS.filter(function (p) { return p.id === id; })[0]; }
  function loadPreset(id) { var p = presetById(id); return p.random ? SA.randomInstance(p.random) : p.make(); }
  function fillPresetSelect(sel, ids) {
    sel.innerHTML = "";
    (ids || SA.PRESETS.map(function (p) { return p.id; })).forEach(function (id) {
      var o = document.createElement("option"); o.value = id; o.textContent = presetById(id).name; sel.appendChild(o);
    });
    var c = document.createElement("option"); c.value = "custom"; c.textContent = "Custom (edited or random)"; sel.appendChild(c);
  }
  function descOf(id) { return id === "custom" ? "Your own instance." : presetById(id).desc; }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------ step player (same controls as the Network Flow pages) */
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

  /* ------------------------------------------------------------ preference editor: n rows of <select>s, each list stays a permutation */
  function PrefEditor(el, onChange) {
    this.el = el; this.onChange = onChange; this.inst = null;
  }
  PrefEditor.prototype.set = function (inst) {
    var self = this, n = inst.n; this.inst = inst;
    function table(title, lists, names, others, cls, key) {
      var h = '<div class="ptab"><h4>' + title + "</h4>";
      lists.forEach(function (row, i) {
        h += '<div class="prow"><span class="pname ' + cls + '">' + names[i] + "</span>";
        row.forEach(function (x, k) {
          h += '<select class="sel-pref" data-key="' + key + '" data-i="' + i + '" data-k="' + k + '" aria-label="' + esc(names[i]) + ", choice " + (k + 1) + '">';
          others.forEach(function (nm, v) { h += '<option value="' + v + '"' + (v === x ? " selected" : "") + ">" + nm + "</option>"; });
          h += "</select>";
        });
        h += "</div>";
      });
      return h + "</div>";
    }
    this.el.innerHTML = '<div class="prefs">' +
      table("Hospitals’ lists (1st … " + ord(n) + " choice)", inst.hp, inst.H, inst.S, "hosp", "hp") +
      table("Students’ lists (1st … " + ord(n) + " choice)", inst.sp, inst.S, inst.H, "stud", "sp") + "</div>";
    [].forEach.call(this.el.querySelectorAll("select"), function (sel) {
      sel.addEventListener("change", function () {
        var list = self.inst[sel.getAttribute("data-key")][+sel.getAttribute("data-i")], k = +sel.getAttribute("data-k"), v = +sel.value;
        var p = list.indexOf(v); list[p] = list[k]; list[k] = v;
        self.set(self.inst);
        self.onChange(self.inst);
      });
    });
  };

  /* ------------------------------------------------------------ preference chips (read-only display with state colouring) */
  function renderChips(el, inst, hClass, sClass, titleH, titleS) {
    function tab(title, lists, names, others, cls, fn) {
      var h = '<div class="ptab"><h4>' + title + "</h4>";
      lists.forEach(function (row, i) {
        h += '<div class="prow"><span class="pname ' + cls + '">' + names[i] + "</span>";
        row.forEach(function (x, k) { var c = fn(i, x, k) || ""; h += '<span class="pc ' + c + '" title="' + esc(names[i]) + "’s " + ord(k + 1) + ' choice">' + others[x] + "</span>"; });
        h += "</div>";
      });
      return h + "</div>";
    }
    el.innerHTML = '<div class="prefs">' + tab(titleH || "Hospitals’ lists", inst.hp, inst.H, inst.S, "hosp", hClass) + tab(titleS || "Students’ lists", inst.sp, inst.S, inst.H, "stud", sClass) + "</div>";
  }

  /* ------------------------------------------------------------ bipartite picture */
  function BP(el, opts) {
    this.el = el; this.opts = opts || {};
  }
  BP.prototype.setInst = function (inst, leftLabel, rightLabel) {
    var self = this, n = inst.n, rh = 54, W = 560, H = 58 + n * rh, i, j;
    this.inst = inst; this.n = n;
    var el = this.el; el.innerHTML = "";
    el.setAttribute("viewBox", "0 0 " + W + " " + H);
    this.lx = 122; this.rx = 438;
    function y(k) { return 54 + k * rh + rh / 2 - 12; }
    this.y = y;
    svg("text", { "class": "col", x: this.lx, y: 20 }, el).textContent = leftLabel || "Hospitals";
    svg("text", { "class": "col", x: this.rx, y: 20 }, el).textContent = rightLabel || "Students";
    var gE = svg("g", null, el), gN = svg("g", null, el);
    this.edges = []; this.gE = gE;
    for (i = 0; i < n; i++) { this.edges.push([]); for (j = 0; j < n; j++) this.edges[i].push(svg("line", { "class": "e", x1: this.lx, y1: y(i), x2: this.rx, y2: y(j), "data-h": i, "data-s": j }, gE)); }
    this.hn = []; this.sn = []; this.ht = []; this.st = [];
    function node(side, k) {
      var x = side === "h" ? self.lx : self.rx;
      var g = svg("g", { "class": "nd " + (side === "h" ? "hosp" : "stud"), transform: "translate(" + x + "," + y(k) + ")" }, gN);
      svg("circle", { r: 21 }, g);
      svg("text", { "class": "nm", dy: "0.35em" }, g).textContent = side === "h" ? inst.H[k] : inst.S[k];
      var tag = svg("text", { "class": "tag", x: side === "h" ? -28 : 28, y: 4, "text-anchor": side === "h" ? "end" : "start" }, g);
      var tt = svg("title", null, g);
      g.addEventListener("click", function () { if (self.opts.onNode && g.classList.contains("clickable")) self.opts.onNode(side, k); });
      g.addEventListener("keydown", function (ev) { if ((ev.key === "Enter" || ev.key === " ") && g.classList.contains("clickable")) { ev.preventDefault(); self.opts.onNode(side, k); } });
      return { g: g, tag: tag, title: tt };
    }
    for (i = 0; i < n; i++) { this.hn.push(node("h", i)); this.sn.push(node("s", i)); }
  };
  /* st: { eng[h]=s, tried(h,s)->bool, prop:[h,s], rej:[h,s], blocking:[[h,s]], pickH, cand:[h,s], tagH(h), tagS(s), clickH(h)->bool, clickS(s)->bool, curH, curS } */
  BP.prototype.draw = function (st) {
    st = st || {};
    var n = this.n, inst = this.inst, i, j, engS = SA.invert(st.eng || [], n), self = this, front = [];
    var blk = {}, blkH = {}, blkS = {};
    (st.blocking || []).forEach(function (p) { blk[p[0] + "," + p[1]] = 1; blkH[p[0]] = 1; blkS[p[1]] = 1; });
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      var cls = "e", key = i + "," + j;
      if (st.tried && st.tried(i, j)) cls += " tried";
      if (st.eng && st.eng[i] === j) { cls += " eng"; front.push(this.edges[i][j]); }
      if (blk[key]) { cls += " blk"; front.push(this.edges[i][j]); }
      if (st.prop && st.prop[0] === i && st.prop[1] === j) { cls += " prop"; front.push(this.edges[i][j]); }
      if (st.rej && st.rej[0] === i && st.rej[1] === j) { cls += " rej"; front.push(this.edges[i][j]); }
      if (st.cand && st.cand[0] === i && st.cand[1] === j) { cls += " cand"; front.push(this.edges[i][j]); }
      this.edges[i][j].setAttribute("class", cls);
    }
    front.forEach(function (l) { self.gE.appendChild(l); });
    for (i = 0; i < n; i++) {
      var h = this.hn[i], s = this.sn[i];
      var hc = "nd hosp" + (st.eng && st.eng[i] >= 0 ? " matched" : " free") + (st.curH === i ? " cur" : "") + (st.pickH === i ? " pick" : "") + (blkH[i] ? " blk" : "");
      var sc = "nd stud" + (engS[i] >= 0 ? " matched" : " free") + (st.curS === i ? " cur" : "") + (blkS[i] ? " blk" : "");
      var ch = st.clickH && st.clickH(i), cs = st.clickS && st.clickS(i);
      if (ch) hc += " clickable"; if (cs) sc += " clickable";
      h.g.setAttribute("class", hc); s.g.setAttribute("class", sc);
      if (ch) { h.g.setAttribute("tabindex", "0"); h.g.setAttribute("role", "button"); } else { h.g.removeAttribute("tabindex"); h.g.removeAttribute("role"); }
      if (cs) { s.g.setAttribute("tabindex", "0"); s.g.setAttribute("role", "button"); } else { s.g.removeAttribute("tabindex"); s.g.removeAttribute("role"); }
      h.g.setAttribute("aria-label", inst.H[i] + (st.eng && st.eng[i] >= 0 ? ", matched to " + inst.S[st.eng[i]] : ", free"));
      s.g.setAttribute("aria-label", inst.S[i] + (engS[i] >= 0 ? ", matched to " + inst.H[engS[i]] : ", free"));
      h.tag.textContent = st.tagH ? st.tagH(i) : ""; s.tag.textContent = st.tagS ? st.tagS(i) : "";
      h.tag.setAttribute("class", "tag"); s.tag.setAttribute("class", "tag" + (engS[i] >= 0 ? " hl2" : ""));
    }
  };

  /* ------------------------------------------------------------ texts */
  function rankIn(list, x) { return list.indexOf(x) + 1; }
  function pairText(inst, p) { return inst.H[p[0]] + "–" + inst.S[p[1]]; }
  function matchText(inst, m) { return m.map(function (s, h) { return s >= 0 ? inst.H[h] + "–" + inst.S[s] : inst.H[h] + "–?"; }).join("  "); }

  /* ================================================================ 1. checker */
  function initChecker() {
    var sel = $("ck-pre"), inst, m, pickH = -1, view = new BP($("ck-svg"), { onNode: onNode }), pid = "slide4";
    fillPresetSelect(sel); sel.value = pid;
    var editor = new PrefEditor($("ck-edit"), function (i) { inst = i; sel.value = "custom"; $("ck-desc").textContent = descOf("custom"); m = SA.range(inst.n).map(function () { return -1; }); build(false); });
    function empty() { m = []; for (var i = 0; i < inst.n; i++) m.push(-1); }
    function load(id) {
      inst = id === "custom" ? SA.randomInstance(inst.n) : loadPreset(id); pid = id; pickH = -1;
      $("ck-desc").textContent = descOf(id);
      empty();
      if (id === "slide4" && true) m = [2, 1, 0];
      editor.set(inst); build(true);
    }
    function onNode(side, k) {
      if (side === "h") { pickH = pickH === k ? -1 : k; draw(); return; }
      if (pickH < 0) { announce("First click a hospital, then the student it should be matched with."); return; }
      var h2 = m.indexOf(k); if (h2 >= 0) m[h2] = -1;
      m[pickH] = k; pickH = -1; draw();
    }
    function announce(t) { var v = $("ck-verdict"); v.className = "verdict info"; v.textContent = t; }
    function build(newView) { if (newView || view.inst !== inst) view.setInst(inst); draw(); }
    function draw() {
      var chk = SA.checkMatching(inst, m), n = inst.n, matched = m.filter(function (x) { return x >= 0; }).length;
      var bl = chk.blocking;
      view.draw({ eng: m, blocking: bl, pickH: pickH, clickH: function () { return true; }, clickS: function () { return pickH >= 0; },
        tagH: function (h) { return m[h] >= 0 ? "" : "free"; }, tagS: function (s) { return m.indexOf(s) >= 0 ? "" : "free"; } });
      var bset = {}; bl.forEach(function (p) { bset[p[0] + "," + p[1]] = 1; });
      var mS = SA.invert(m, n);
      renderChips($("ck-prefs"), inst,
        function (h, s) { return (m[h] === s ? "eng " : "") + (bset[h + "," + s] ? "blk" : ""); },
        function (s, h) { return (mS[s] === h ? "eng " : "") + (bset[h + "," + s] ? "blk" : ""); });
      var v = $("ck-verdict");
      if (matched < n) {
        v.className = "verdict info";
        v.innerHTML = "Matched " + matched + " of " + n + " hospitals. " + (pickH >= 0 ? "Now click a student for <b>" + inst.H[pickH] + "</b>." : "Click a hospital, then a student.") +
          (bl.length ? " Already, <b>" + bl.map(function (p) { return pairText(inst, p); }).join(", ") + "</b> would rather be together than stay as they are (or stay unmatched)." : "");
      } else if (bl.length) {
        v.className = "verdict no";
        v.innerHTML = "✗ Not stable. " + bl.map(function (p) {
          var h = p[0], s = p[1], hs = m[h], sh = mS[s];
          return "<b>" + pairText(inst, p) + "</b> is an unstable pair: " + inst.H[h] + " prefers " + inst.S[s] + " (" + ord(rankIn(inst.hp[h], s)) + ") to " + inst.S[hs] + " (" + ord(rankIn(inst.hp[h], hs)) + "), and " +
            inst.S[s] + " prefers " + inst.H[h] + " (" + ord(rankIn(inst.sp[s], h)) + ") to " + inst.H[sh] + " (" + ord(rankIn(inst.sp[s], sh)) + ").";
        }).join(" ");
      } else {
        v.className = "verdict ok";
        v.innerHTML = "✓ Stable. Everyone is matched and no hospital–student pair who are not partners would both prefer each other.";
      }
      counters($("ck-cnt"), [["Matched hospitals", matched + " / " + n], ["Unstable pairs", bl.length, matched === n ? (bl.length ? "bad" : "good") : ""]]);
    }
    sel.addEventListener("change", function () { load(sel.value); });
    $("ck-gs").addEventListener("click", function () { m = SA.galeShapley(inst, { record: false }).match; pickH = -1; draw(); });
    $("ck-slide6").addEventListener("click", function () {
      if (pid !== "slide4") { sel.value = "slide4"; load("slide4"); } else { m = [2, 1, 0]; pickH = -1; draw(); }
    });
    $("ck-rand").addEventListener("click", function () { m = SA.shuffle(SA.range(inst.n), Math.random); pickH = -1; draw(); });
    $("ck-clear").addEventListener("click", function () { empty(); pickH = -1; draw(); });
    load(pid);
  }

  /* ================================================================ 2. lab */
  function initLab() {
    var sel = $("lb-pre"), orderSel = $("lb-order"), swapBtn = $("lb-swap"), nIn = $("lb-n"), nOut = $("lb-nout");
    var base, cur, swapped = false, run, pid = "slide4", view = new BP($("lb-svg"));
    fillPresetSelect(sel); sel.value = pid;
    var editor = new PrefEditor($("lb-edit"), function (i) { base = i; sel.value = "custom"; pid = "custom"; $("lb-desc").textContent = descOf("custom"); recompute(); });
    var player = new Player($("lb-player"), onStep);
    function orderFn() {
      var o = orderSel.value;
      return o === "random" ? function (fr) { return fr[Math.floor(Math.random() * fr.length)]; } : o;
    }
    function load(id) {
      base = id === "custom" ? SA.randomInstance(+nIn.value) : loadPreset(id); pid = id;
      $("lb-desc").textContent = descOf(id);
      nIn.value = base.n; nOut.textContent = base.n;
      editor.set(base); recompute();
    }
    function recompute() {
      cur = swapped ? SA.transpose(base) : base;
      run = SA.galeShapley(cur, { order: orderFn() });
      view.setInst(cur, swapped ? "Students (proposing)" : "Hospitals (proposing)", swapped ? "Hospitals" : "Students");
      player.load(run.steps);
    }
    function who(k, side) { return side === "p" ? cur.H[k] : cur.S[k]; }
    function narrate(st) {
      var P = cur.H, R = cur.S, pn = swapped ? "student" : "hospital", rn = swapped ? "hospital" : "student", n = cur.n;
      var nm = function (a, b) { return "<b>" + P[a] + "</b>"; };
      switch (st.kind) {
        case "start": return ["k-find", "Everyone starts free. Each " + pn + " will work down its list. I will take free " + pn + "s in the order you chose above. Press ▶| to see the first proposal."];
        case "propose": {
          var rk = rankIn(cur.hp[st.h], st.s), cr = st.old;
          return ["k-find", "<b>" + P[st.h] + "</b> proposes to <b>" + R[st.s] + "</b>, its " + ord(rk) + " choice (the best one it has not tried yet). " +
            (cr < 0 ? R[st.s] + " is free." : R[st.s] + " is engaged to " + P[cr] + ", and will compare.")];
        }
        case "accept": return ["k-augment", "<b>" + R[st.s] + "</b> is free, so she accepts: <b>" + P[st.h] + "–" + R[st.s] + "</b> are engaged. (An engaged " + rn + " never becomes free again; she can only trade up.)"];
        case "tradeup": return ["k-augment", "<b>" + R[st.s] + "</b> prefers " + P[st.h] + " (her " + ord(rankIn(cur.sp[st.s], st.h)) + " choice) to " + P[st.old] + " (her " + ord(rankIn(cur.sp[st.s], st.old)) + "), so she <b>trades up</b>. <b>" + P[st.old] + "</b> is free again and will try its next choice."];
        case "reject": return ["k-stuck", "<b>" + R[st.s] + "</b> prefers her current partner " + P[st.old] + " (" + ord(rankIn(cur.sp[st.s], st.old)) + ") to " + P[st.h] + " (" + ord(rankIn(cur.sp[st.s], st.h)) + "), so she <b>rejects</b> " + P[st.h] + ", who stays free and moves down its list."];
        default: {
          var c = SA.checkMatching(cur, st.eng);
          return ["k-done", "No free " + pn + " is left, so the algorithm stops after <b>" + st.proposals + "</b> proposals (the bound is n² = " + n * n + "). Everyone is matched, and the matching is " + (c.stable ? "<b>stable</b>: the checker finds no unstable pair." : "NOT stable (this should never happen).") +
            " Matching: " + matchText(cur, st.eng) + "."];
        }
      }
    }
    function onStep(st, i, steps) {
      var n = cur.n, rankS = SA.ranks(cur.sp);
      var isProp = st.kind === "propose";
      var tried = function (h, s) { var k = cur.hp[h].indexOf(s); return k < st.ptr[h]; };
      view.draw({ eng: st.eng, tried: tried, prop: isProp ? [st.h, st.s] : (st.kind === "reject" ? null : null), rej: st.kind === "reject" ? [st.h, st.s] : null,
        curH: st.h >= 0 && st.kind !== "done" && st.kind !== "start" ? st.h : -1, curS: st.s >= 0 && st.kind !== "done" ? st.s : -1,
        tagH: function (h) { return st.eng[h] >= 0 ? "" : (st.ptr[h] < n ? "next: " + cur.S[cur.hp[h][st.ptr[h]]] : "no one left"); },
        tagS: function (s) { return st.engS[s] >= 0 ? "holds " + cur.H[st.engS[s]] : "free"; } });
      var nr = narrate(st), nel = $("lb-narr"); nel.className = "narr " + nr[0]; nel.innerHTML = nr[1];
      var t = 0, r = 0, a = 0, k;
      for (k = 0; k <= i; k++) { var x = steps[k].kind; if (x === "tradeup") t++; else if (x === "reject") r++; }
      var engaged = st.eng.filter(function (x) { return x >= 0; }).length;
      counters($("lb-cnt"), [["Proposals", st.proposals], ["Bound n²", n * n], ["Engaged", engaged + " / " + n, engaged === n ? "good" : ""], ["Trade-ups", t], ["Rejections", r]]);
      /* chips */
      var propNow = isProp ? st : null;
      renderChips($("lb-prefs"), cur,
        function (h, s, k2) {
          if (propNow && propNow.h === h && propNow.s === s) return "now";
          if (st.eng[h] === s) return "eng";
          if (k2 < st.ptr[h]) return "rej";
          if (k2 === st.ptr[h] && st.eng[h] < 0 && st.kind !== "done") return "next";
          return "";
        },
        function (s, h) {
          if (propNow && propNow.h === h && propNow.s === s) return "now";
          if (st.engS[s] === h) return "eng";
          if (st.engS[s] >= 0 && rankS[s][h] < rankS[s][st.engS[s]]) return "better";
          return "";
        }, swapped ? "Students’ lists (proposing)" : "Hospitals’ lists (proposing)", swapped ? "Hospitals’ lists" : "Students’ lists");
      /* invariants */
      var free = [], q;
      st.eng.forEach(function (s, h) { if (s < 0) free.push(cur.H[h]); });
      $("lb-inv").innerHTML = "<h4>What never goes backwards</h4>" +
        "<p style='margin:0 0 8px'><b>Proposers only move down</b> their lists. Each has tried " + st.ptr.reduce(function (p, c) { return p + c; }, 0) + " of " + n * n + " possible proposals so far.</p>" +
        "<p style='margin:0 0 8px'><b>Receivers only move up.</b> Trade-ups so far: " + t + ". No engaged one ever becomes free again.</p>" +
        "<p style='margin:0'>Free now: <b>" + (free.length ? free.join(", ") : "nobody") + "</b>.</p>";
      /* log */
      var items = [], idxs = [];
      for (k = 1; k <= i; k++) { var y = steps[k]; if (y.kind === "accept" || y.kind === "tradeup" || y.kind === "reject") { items.push(y); idxs.push(k); } }
      var cnt = 0, html = "<ol>";
      items.forEach(function (y, q2) {
        var lab = { accept: "accepted", tradeup: "trades up (drops " + cur.H[y.old] + ")", reject: "rejected" }[y.kind];
        html += '<li data-i="' + idxs[q2] + '"' + (idxs[q2] === i ? ' class="cur"' : "") + "><a href=\"#lb-player\" data-i=\"" + idxs[q2] + "\">" + cur.H[y.h] + " → " + cur.S[y.s] + "</a>: " + lab + "</li>";
      });
      if (isProp) html += '<li class="cur">' + cur.H[st.h] + " → " + cur.S[st.s] + " …</li>";
      html += "</ol>";
      $("lb-log").innerHTML = items.length || isProp ? html : '<span class="muted small-text">No proposals yet.</span>';
    }
    $("lb-log").addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[data-i]"); if (!a) return;
      ev.preventDefault(); player.pause(); player.go(+a.getAttribute("data-i"));
    });
    sel.addEventListener("change", function () { load(sel.value); });
    orderSel.addEventListener("change", recompute);
    swapBtn.addEventListener("click", function () {
      swapped = !swapped; swapBtn.setAttribute("aria-pressed", String(swapped));
      swapBtn.textContent = swapped ? "Hospitals propose instead" : "Students propose instead"; recompute();
    });
    $("lb-new").addEventListener("click", function () { sel.value = "custom"; load("custom"); });
    nIn.addEventListener("input", function () { nOut.textContent = nIn.value; sel.value = "custom"; load("custom"); });
    load(pid);
  }

  /* ================================================================ 3. you be the algorithm */
  function initPlay() {
    var sel = $("pl-pre"), inst, eng, engS, ptr, hist, pickH, proposals, view = new BP($("pl-svg"), { onNode: onNode }), msg = "", last = null, pid = "slide21";
    fillPresetSelect(sel, ["slide4", "slide21", "worst5", "random4", "random6"]); sel.value = pid;
    function load(id) {
      inst = id === "custom" ? SA.randomInstance(inst.n) : loadPreset(id); pid = id; view.setInst(inst); restart();
    }
    function restart() {
      eng = SA.range(inst.n).map(function () { return -1; }); engS = eng.slice(); ptr = eng.map(function () { return 0; });
      hist = []; pickH = -1; proposals = 0; msg = ""; last = null; draw();
    }
    function free(h) { return eng[h] < 0 && ptr[h] < inst.n; }
    function anyFree() { return inst.hp.some(function (_, h) { return free(h); }); }
    function onNode(side, k) {
      if (!anyFree()) return;
      if (side === "h") {
        if (!free(k)) { msg = "<b>" + inst.H[k] + "</b> is already engaged. Only free hospitals propose."; pickH = -1; }
        else { pickH = pickH === k ? -1 : k; msg = pickH >= 0 ? "Now click the student that <b>" + inst.H[k] + "</b> should propose to." : ""; }
        draw(); return;
      }
      if (pickH < 0) { msg = "First click a free hospital."; draw(); return; }
      var want = inst.hp[pickH][ptr[pickH]];
      if (k !== want) {
        var t = inst.hp[pickH].indexOf(k), nxt = ptr[pickH];
        msg = t < nxt ? "<b>" + inst.H[pickH] + "</b> has already proposed to " + inst.S[k] + " and been turned down (or dropped). It never proposes to the same student twice."
          : "Not yet! <b>" + inst.H[pickH] + "</b> proposes to its <b>favourite student it has not tried</b>. That is <b>" + inst.S[want] + "</b> (its " + ord(nxt + 1) + " choice), not " + inst.S[k] + " (its " + ord(t + 1) + ").";
        draw(); return;
      }
      hist.push({ eng: eng.slice(), engS: engS.slice(), ptr: ptr.slice(), proposals: proposals, last: last });
      var h = pickH, s = k, cur = engS[s]; ptr[h]++; proposals++; pickH = -1;
      var rk = SA.ranks(inst.sp);
      if (cur < 0) { eng[h] = s; engS[s] = h; msg = "<b>" + inst.S[s] + "</b> was free and accepts <b>" + inst.H[h] + "</b>."; last = { kind: "ok", h: h, s: s }; }
      else if (rk[s][h] < rk[s][cur]) { eng[h] = s; engS[s] = h; eng[cur] = -1; msg = "<b>" + inst.S[s] + "</b> prefers " + inst.H[h] + " to " + inst.H[cur] + " and <b>trades up</b>. " + inst.H[cur] + " is free again."; last = { kind: "ok", h: h, s: s }; }
      else { msg = "<b>" + inst.S[s] + "</b> prefers her partner " + inst.H[cur] + " and <b>rejects</b> " + inst.H[h] + ". It stays free."; last = { kind: "rej", h: h, s: s }; }
      draw();
    }
    function draw() {
      var n = inst.n, done = !anyFree(), engaged = eng.filter(function (x) { return x >= 0; }).length;
      view.draw({ eng: eng, pickH: pickH, tried: function (h, s) { return inst.hp[h].indexOf(s) < ptr[h]; }, rej: last && last.kind === "rej" ? [last.h, last.s] : null,
        clickH: function (h) { return !done; }, clickS: function () { return !done && pickH >= 0; },
        tagH: function (h) { return eng[h] >= 0 ? "" : (ptr[h] < n ? "next: " + inst.S[inst.hp[h][ptr[h]]] : ""); },
        tagS: function (s) { return engS[s] >= 0 ? "holds " + inst.H[engS[s]] : "free"; } });
      var rk = SA.ranks(inst.sp);
      renderChips($("pl-prefs"), inst,
        function (h, s, k) { if (eng[h] === s) return "eng"; if (k < ptr[h]) return "rej"; if (k === ptr[h] && eng[h] < 0) return "next"; return ""; },
        function (s, h) { if (engS[s] === h) return "eng"; if (engS[s] >= 0 && rk[s][h] < rk[s][engS[s]]) return "better"; return ""; });
      var nr = $("pl-narr");
      nr.className = "narr " + (done ? "k-done" : last && last.kind === "rej" ? "k-stuck" : "k-find");
      nr.innerHTML = (msg ? msg + " " : "") + (done ? "" : (msg ? "" : "Click a free hospital to begin. Free hospitals are drawn with a dashed outline."));
      counters($("pl-cnt"), [["Proposals", proposals], ["Bound n²", n * n], ["Engaged", engaged + " / " + n, done ? "good" : ""]]);
      var v = $("pl-verdict");
      if (done) {
        var chk = SA.checkMatching(inst, eng), auto = SA.galeShapley(inst, { record: false });
        var same = auto.match.join() === eng.join();
        v.className = "verdict " + (chk.stable ? "ok" : "no");
        v.innerHTML = "Done in <b>" + proposals + "</b> proposals. " + (chk.stable ? "✓ Stable." : "✗ Not stable?") + " " + (same ? "It is exactly the matching of the automatic run. Restart and pick the free hospitals in a different order: you will get this same matching every time (slide 17)." : "It differs from the automatic run?");
        $("pl-narr").innerHTML += "<br>Final matching: <b>" + matchText(inst, eng) + "</b>.";
      } else { v.className = "verdict info"; v.textContent = "Not finished: " + (n - engaged) + " hospital" + (n - engaged === 1 ? "" : "s") + " still free."; }
    }
    $("pl-undo").addEventListener("click", function () {
      if (!hist.length) return; var h = hist.pop(); eng = h.eng; engS = h.engS; ptr = h.ptr; proposals = h.proposals; last = h.last; pickH = -1; msg = "Undone."; draw();
    });
    $("pl-hint").addEventListener("click", function () {
      var h = -1, i; for (i = 0; i < inst.n; i++) if (free(i)) { h = i; break; }
      if (h < 0) return;
      pickH = h; msg = "Hint: <b>" + inst.H[h] + "</b> is free. Its favourite untried student is <b>" + inst.S[inst.hp[h][ptr[h]]] + "</b>. Click that student.";
      draw();
      var s = inst.hp[h][ptr[h]]; view.edges[h][s].setAttribute("class", "e cand");
    });
    $("pl-reset").addEventListener("click", restart);
    $("pl-new").addEventListener("click", function () { sel.value = "custom"; load("custom"); });
    sel.addEventListener("change", function () { load(sel.value); });
    load(pid);
  }

  /* ================================================================ 4. who is better off */
  function initBetter() {
    var sel = $("bt-pre"), inst, all, vp, both, shown = 0, cands, view = new BP($("bt-svg")), pid = "slide4";
    fillPresetSelect(sel, ["slide4", "slide21", "random4"]); sel.value = pid;
    function load(id, given) {
      inst = given || (id === "custom" ? SA.randomInstance(4) : loadPreset(id)); pid = id;
      $("bt-desc").textContent = descOf(id);
      all = SA.allStable(inst); vp = SA.validPartners(inst, all); both = SA.bothSides(inst);
      cands = all.map(function (m, k) {
        var tags = []; if (m.join() === both.hospOptimal.join()) tags.push("hospital-optimal"); if (m.join() === both.studOptimal.join()) tags.push("student-optimal");
        return { m: m, tags: tags };
      });
      var hi = cands.map(function (c) { return c.tags.indexOf("hospital-optimal") >= 0; }).indexOf(true);
      shown = Math.max(0, hi);
      view.setInst(inst); draw();
    }
    function cell(m, who, a) {
      /* who = "h" or "s", a = agent index; returns [text, class] for the partner in matching m */
      var n = inst.n, p, rank, list, best, worst;
      if (who === "h") { p = m[a]; list = inst.hp[a]; best = vp.forHosp[a][0]; worst = vp.forHosp[a][vp.forHosp[a].length - 1]; var nm = inst.S[p]; }
      else { p = SA.invert(m, n)[a]; list = inst.sp[a]; best = vp.forStud[a][0]; worst = vp.forStud[a][vp.forStud[a].length - 1]; nm = inst.H[p]; }
      rank = list.indexOf(p) + 1;
      var multi = (who === "h" ? vp.forHosp[a] : vp.forStud[a]).length > 1;
      return [nm + " (" + rank + ")", p === best ? "r1" : (multi && p === worst ? "rw" : "")];
    }
    function draw() {
      var n = inst.n, sh = cands[shown].m;
      view.draw({ eng: sh, tagH: function () { return ""; }, tagS: function () { return ""; } });
      $("bt-list").innerHTML = cands.map(function (c, k) {
        return '<button class="btn small" type="button" data-k="' + k + '" aria-pressed="' + (k === shown) + '">M' + (k + 1) + ": " + matchText(inst, c.m).replace(/  /g, " ") + (c.tags.length ? " · " + c.tags.join(", ") : "") + "</button>";
      }).join("");
      $("bt-note").textContent = all.length + " stable matching" + (all.length === 1 ? "" : "s") + " among " + fact(n) + " perfect matchings.";
      var rows = function (who) {
        var h = "<thead><tr><th>" + (who === "h" ? "Hospital" : "Student") + "</th><th>Hospitals propose</th><th>Students propose</th><th>Selected M" + (shown + 1) + "</th><th>Best valid</th><th>Worst valid</th></tr></thead><tbody>";
        for (var a = 0; a < n; a++) {
          var c1 = cell(both.hospOptimal, who, a), c2 = cell(both.studOptimal, who, a), c3 = cell(sh, who, a);
          var vlist = who === "h" ? vp.forHosp[a] : vp.forStud[a], names = who === "h" ? inst.S : inst.H, lst = who === "h" ? inst.hp[a] : inst.sp[a];
          var b = vlist[0], w = vlist[vlist.length - 1];
          h += "<tr><td><b>" + (who === "h" ? inst.H[a] : inst.S[a]) + '</b></td><td class="' + c1[1] + '">' + c1[0] + '</td><td class="' + c2[1] + '">' + c2[0] + '</td><td class="' + c3[1] + '">' + c3[0] +
            "</td><td>" + names[b] + " (" + (lst.indexOf(b) + 1) + ")</td><td>" + names[w] + " (" + (lst.indexOf(w) + 1) + ")</td></tr>";
        }
        return h + "</tbody>";
      };
      $("bt-th").innerHTML = rows("h"); $("bt-ts").innerHTML = rows("s");
      var rH = SA.rankSum(inst, both.hospOptimal), rS = SA.rankSum(inst, both.studOptimal);
      var okH = both.hospOptimal.every(function (s, h) { return vp.forHosp[h][0] === s; });
      var okS = SA.invert(both.hospOptimal, n).every(function (h, s) { return vp.forStud[s][vp.forStud[s].length - 1] === h; });
      var nr = $("bt-narr"); nr.className = "narr k-done";
      nr.innerHTML = "<b>Check against brute force:</b> with hospitals proposing, every hospital got its best valid partner: <b>" + (okH ? "yes ✓" : "no ✗") + "</b>; every student got her worst valid partner: <b>" + (okS ? "yes ✓" : "no ✗") + "</b>. " +
        (all.length === 1 ? "Here there is only one stable matching, so nobody has a choice and both runs agree." :
          "Add up the ranks (lower is better): hospitals score <b>" + rH.hosp + "</b> when they propose and <b>" + rS.hosp + "</b> when students propose; students score <b>" + rH.stud + "</b> when hospitals propose and <b>" + rS.stud + "</b> when they propose themselves. Proposing pays.");
      var best = {}, worst = {}, bestS = {}, worstS = {};
      renderChips($("bt-prefs"), inst,
        function (h, s) { var l = vp.forHosp[h]; return (l[0] === s ? "best " : "") + (l.length > 1 && l[l.length - 1] === s ? "worst " : "") + (sh[h] === s ? "eng" : ""); },
        function (s, h) { var l = vp.forStud[s]; return (l[0] === h ? "best " : "") + (l.length > 1 && l[l.length - 1] === h ? "worst " : "") + (SA.invert(sh, n)[s] === h ? "eng" : ""); });
    }
    function fact(n) { return n <= 1 ? 1 : n * fact(n - 1); }
    $("bt-list").addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest("button[data-k]"); if (!b) return; shown = +b.getAttribute("data-k"); draw();
    });
    sel.addEventListener("change", function () { load(sel.value); });
    $("bt-new").addEventListener("click", function () { sel.value = "custom"; load("custom"); });
    $("bt-multi").addEventListener("click", function () {
      var t, i; sel.value = "custom";
      for (t = 0; t < 400; t++) { i = SA.randomInstance(4); if (SA.allStable(i).length >= 3) break; }
      load("custom", i);
    });
    load(pid);
  }

  /* ================================================================ 5. counting */
  function initCount() {
    var nIn = $("ct-n"), nOut = $("ct-nout"), inst, mode = "worst";
    function bestCase(n) {
      var hp = [], sp = [], i, k;
      for (i = 0; i < n; i++) { var a = [], b = []; for (k = 0; k < n; k++) { a.push((i + k) % n); b.push((i + k) % n); } hp.push(a); sp.push(b); }
      return SA.makeInstance(hp, sp);
    }
    function make() {
      var n = +nIn.value;
      return mode === "worst" ? SA.worstCase(n) : mode === "best" ? bestCase(n) : SA.randomInstance(n);
    }
    function go() {
      nOut.textContent = nIn.value; inst = make();
      var n = inst.n, run = SA.galeShapley(inst), round = [];
      var i, j, k = 0;
      for (i = 0; i < n; i++) round.push(SA.range(n).map(function () { return 0; }));
      run.steps.forEach(function (st) { if (st.kind === "propose") { k++; round[st.h][st.s] = k; } });
      var g = '<div class="grid-p" style="grid-template-columns:repeat(' + (n + 1) + ',26px)"><div class="gc gh"></div>';
      for (j = 0; j < n; j++) g += '<div class="gc gh">' + inst.S[j] + "</div>";
      for (i = 0; i < n; i++) {
        g += '<div class="gc gh">' + inst.H[i] + "</div>";
        for (j = 0; j < n; j++) g += '<div class="gc ' + (run.match[i] === j ? "fin" : round[i][j] ? "on" : "") + '" title="' + inst.H[i] + " → " + inst.S[j] + (round[i][j] ? ", proposal " + round[i][j] : ", never proposed") + '">' + (round[i][j] || "") + "</div>";
      }
      $("ct-grid").innerHTML = g + "</div>";
      $("ct-which").textContent = mode === "worst" ? "worst-case instance" : mode === "best" ? "best case" : "random instance";
      var p = run.proposals, bound = n * n, worst = n * (n - 1) + 1;
      counters($("ct-cnt"), [["Proposals", p, p === worst ? "bad" : ""], ["Bound n²", bound], ["n(n−1)+1", worst], ["Fraction of n²", Math.round(100 * p / bound) + "%"]]);
      $("ct-bar").innerHTML = '<div class="mini-bar" role="img" aria-label="' + p + ' of ' + bound + ' proposals"><i style="width:' + (100 * p / bound) + '%"></i></div><div class="small-text muted">The bar is the share of the n² possible proposals that were actually made. The green cells are the final engagements.</div>';
      var rng = SA.mulberry32(2024 + n), tot = 0, mx = 0, T = 400, t;
      for (t = 0; t < T; t++) { var q = SA.galeShapley(SA.randomInstance(n, rng), { record: false }).proposals; tot += q; mx = Math.max(mx, q); }
      $("ct-avg").innerHTML = "Over " + T + " random instances of size " + n + ": on average <b>" + (tot / T).toFixed(1) + "</b> proposals, at most <b>" + mx + "</b> seen, compared with the bound n² = " + bound + ". Typical instances are far from the worst case.";
      var nr = $("ct-narr"); nr.className = "narr " + (mode === "worst" ? "k-stuck" : "k-find");
      nr.innerHTML = mode === "worst" ? "In the worst-case instance, almost every proposal is made: the first n−1 students are everyone’s favourites in a cyclic pattern, and the last student is everybody’s least favourite, so the hospitals keep bumping each other down the lists until the very end. Proposals: <b>" + p + " = n(n−1)+1</b>, only <b>" + (bound - p) + "</b> short of n²."
        : mode === "best" ? "Every hospital has a different favourite and every student a different favourite hospital, so each hospital’s first proposal is accepted: just <b>" + p + " = n</b> proposals."
        : "A random instance made <b>" + p + "</b> proposals. Try the worst-case button to see how bad it can get.";
    }
    nIn.addEventListener("input", go);
    $("ct-worst").addEventListener("click", function () { mode = "worst"; go(); });
    $("ct-best").addEventListener("click", function () { mode = "best"; go(); });
    $("ct-rand").addEventListener("click", function () { mode = "rand"; go(); });
    go();
  }

  initChecker(); initLab(); initPlay(); initBetter(); initCount();
})();
