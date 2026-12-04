/* Greedy Algorithms I: interval scheduling, interval partitioning, minimising lateness (+ exchange argument). */
(function () {
  "use strict";
  var GA = window.GreedyAlgo, NS = "http://www.w3.org/2000/svg", NAMES = "abcdefghijkl";
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------ helpers */
  function $(id) { return document.getElementById(id); }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function fillSelect(sel, items) {
    sel.innerHTML = "";
    items.forEach(function (it) { var o = document.createElement("option"); o.value = it.id; o.textContent = it.name; sel.appendChild(o); });
  }
  function counters(el, items) {
    el.innerHTML = items.map(function (c) { return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>"; }).join("");
  }
  function setNarr(el, kind, html) { el.className = "narr k-" + kind; el.innerHTML = html; }
  function nm(i) { return "<b>" + NAMES[i] + "</b>"; }
  function list(idx) { return idx.map(function (i) { return NAMES[i]; }).join(", ") || "none"; }
  function pt(svgEl, ev) {
    var p = svgEl.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
    var m = svgEl.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }

  /* step player (same controls as the Network Flow pages) */
  function Player(container, onStep) {
    var self = this;
    this.steps = []; this.i = 0; this.timer = null; this.onStep = onStep;
    container.classList.add("player");
    container.setAttribute("tabindex", "0");
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Step controls. Arrow keys step, space plays.");
    container.innerHTML =
      '<button class="btn small" data-a="first" title="First step" aria-label="First step">⏮</button>' +
      '<button class="btn small" data-a="prev" title="Previous (←)" aria-label="Previous step">◀</button>' +
      '<button class="btn small btn-primary" data-a="play" title="Play / pause (space)">▶ Play</button>' +
      '<button class="btn small" data-a="next" title="Next (→)" aria-label="Next step">▶|</button>' +
      '<button class="btn small" data-a="last" title="Run to the end" aria-label="Run to the end">⏭</button>' +
      '<input type="range" min="0" max="0" value="0" aria-label="Step" />' +
      '<span class="count" aria-live="off"></span>' +
      '<label class="field inline">Speed <select data-a="speed" aria-label="Speed"><option value="1500">slow</option><option value="900" selected>normal</option><option value="400">fast</option><option value="100">very fast</option></select></label>';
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
      else if (ev.key === " " && ev.target.tagName !== "BUTTON") { ev.preventDefault(); self.act("play"); }
    });
  }
  Player.prototype.act = function (a) {
    if (a === "first") { this.pause(); this.go(0); }
    else if (a === "prev") { this.pause(); this.go(this.i - 1); }
    else if (a === "next") { this.pause(); this.go(this.i + 1); }
    else if (a === "last") { this.pause(); this.go(this.steps.length - 1); }
    else if (a === "play") { if (this.timer) this.pause(); else this.play(); }
  };
  Player.prototype.load = function (steps, keep) { this.pause(); this.steps = steps; this.range.max = Math.max(0, steps.length - 1); this.go(keep ? this.i : 0); };
  Player.prototype.go = function (i) {
    i = Math.max(0, Math.min(this.steps.length - 1, i)); this.i = i;
    this.range.value = i;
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
    if (this.timer) clearTimeout(this.timer);
    this.timer = null; this.btn.play.textContent = "▶ Play";
  };

  /* ------------------------------------------------------------------ draggable timeline */
  /* One row per job. Drag a bar to move it, drag either end to resize it, or use the keyboard:
     arrows move, Shift+arrows move the finish time, Alt+arrows move the start time, Delete removes the job. */
  function Timeline(el, o) {
    this.el = el; this.o = o; this.n = -1;
    this.W = 720; this.PL = 30; this.PR = 70; this.RH = 28; this.PT = 24; this.PB = 28;
    el.classList.add("tl");
  }
  Timeline.prototype.x = function (t) { return this.PL + (this.W - this.PL - this.PR) * t / this.o.T; };
  Timeline.prototype.tAt = function (ev) { return (pt(this.el, ev).x - this.PL) * this.o.T / (this.W - this.PL - this.PR); };
  Timeline.prototype.build = function () {
    var self = this, o = this.o, jobs = o.jobs(), n = jobs.length, el = this.el, t;
    this.n = n;
    var H = this.PT + n * this.RH + this.PB;
    el.setAttribute("viewBox", "0 0 " + this.W + " " + H);
    el.innerHTML = "";
    var g0 = svg("g", null, el);
    for (t = 0; t <= o.T; t++) {
      svg("line", { x1: this.x(t), x2: this.x(t), y1: this.PT - 4, y2: H - this.PB + 2, "class": "tl-grid" + (t % 4 === 0 ? " major" : "") }, g0);
      if (t % 2 === 0) { var tx = svg("text", { x: this.x(t), y: H - 8, "text-anchor": "middle", "class": "tl-tick" }, g0); tx.textContent = t; }
    }
    this.gBars = svg("g", null, el);
    this.gMarks = svg("g", null, el);
    this.bars = [];
    jobs.forEach(function (j, i) { self.bars.push(self.makeBar(i)); });
    if (this.focusIdx !== undefined && this.bars[this.focusIdx] && this.refocus) { this.bars[this.focusIdx].g.focus(); }
    this.refocus = false;
  };
  Timeline.prototype.makeBar = function (i) {
    var self = this, o = this.o, y = this.PT + i * this.RH;
    var g = svg("g", { "class": "tl-bar", tabindex: 0, role: "button" }, this.gBars), b = { g: g, y: y };
    b.name = svg("text", { x: this.PL - 9, y: y + this.RH / 2 + 4, "text-anchor": "end", "class": "tl-name" }, g);
    b.name.textContent = o.name(i);
    b.rect = svg("rect", { y: y + 3, height: this.RH - 6, rx: 6, "class": "tl-rect" }, g);
    b.inner = svg("text", { y: y + this.RH / 2 + 4, "text-anchor": "middle", "class": "tl-inner" }, g);
    b.ring = svg("rect", { y: y + 0.5, height: this.RH - 1, rx: 8, "class": "tl-ring" }, g);
    b.hl = svg("rect", { y: y + 6, height: this.RH - 12, width: 4, rx: 2, "class": "tl-handle" }, g);
    b.hr = svg("rect", { y: y + 6, height: this.RH - 12, width: 4, rx: 2, "class": "tl-handle" }, g);
    b.lab = svg("text", { y: y + this.RH / 2 + 4, "class": "tl-lab" }, g);
    var drag = null;
    g.addEventListener("pointerdown", function (ev) {
      var j = o.jobs()[i], p = pt(self.el, ev), zone = "m";
      if (Math.abs(p.x - self.x(j.f)) < 9) zone = "r"; else if (Math.abs(p.x - self.x(j.s)) < 9) zone = "l";
      drag = { zone: zone, off: self.tAt(ev) - j.s };
      g.setPointerCapture(ev.pointerId); g.classList.add("grab"); g.focus(); ev.preventDefault();
    });
    g.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      var j = o.jobs()[i], t = self.tAt(ev), len = j.f - j.s, s0 = j.s, f0 = j.f;
      if (drag.zone === "m") { j.s = clamp(Math.round(t - drag.off), 0, o.T - len); j.f = j.s + len; }
      else if (drag.zone === "l") j.s = clamp(Math.round(t), 0, j.f - 1);
      else j.f = clamp(Math.round(t), j.s + 1, o.T);
      if (j.s !== s0 || j.f !== f0) o.onChange(i);
    });
    function end() { drag = null; g.classList.remove("grab"); }
    g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
    g.addEventListener("keydown", function (ev) {
      var j = o.jobs()[i], d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0, len = j.f - j.s, s0 = j.s, f0 = j.f;
      if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); if (o.remove) o.remove(i); return; }
      if (!d) return;
      ev.preventDefault();
      if (ev.shiftKey) j.f = clamp(j.f + d, j.s + 1, o.T);
      else if (ev.altKey) j.s = clamp(j.s + d, 0, j.f - 1);
      else { j.s = clamp(j.s + d, 0, o.T - len); j.f = j.s + len; }
      if (j.s !== s0 || j.f !== f0) { self.focusIdx = i; self.refocus = true; o.onChange(i); }
    });
    return b;
  };
  /* st: {cls: {i: "classes"}, label: {i: "text"}, inner: {i: "text"}, marks: [{t, cls, text}]} */
  Timeline.prototype.draw = function (st) {
    var self = this, jobs = this.o.jobs();
    st = st || {};
    if (jobs.length !== this.n) this.build();
    jobs.forEach(function (j, i) {
      var b = self.bars[i], x1 = self.x(j.s), x2 = self.x(j.f);
      b.rect.setAttribute("x", x1); b.rect.setAttribute("width", Math.max(2, x2 - x1));
      b.hl.setAttribute("x", x1 + 2); b.hr.setAttribute("x", x2 - 6);
      b.inner.setAttribute("x", (x1 + x2) / 2);
      b.inner.textContent = st.inner && st.inner[i] !== undefined ? st.inner[i] : "";
      b.lab.setAttribute("x", x2 + 7);
      b.lab.textContent = st.label && st.label[i] ? st.label[i] : "";
      b.g.setAttribute("class", "tl-bar " + ((st.cls && st.cls[i]) || ""));
      b.ring.setAttribute("x", x1 - 3); b.ring.setAttribute("width", Math.max(2, x2 - x1) + 6);
      b.g.setAttribute("aria-label", "Job " + NAMES[i] + " from " + j.s + " to " + j.f + (st.cls && st.cls[i] ? ", " + st.cls[i].replace(/\s*(flash|opt|deep)\b/g, "").trim() : "") + ". Arrow keys move it, shift and arrows change its finish, alt and arrows its start, delete removes it.");
    });
    this.gMarks.innerHTML = "";
    var H = this.PT + this.n * this.RH + this.PB;
    (st.marks || []).forEach(function (m) {
      svg("line", { x1: self.x(m.t), x2: self.x(m.t), y1: self.PT - 14, y2: H - self.PB + 2, "class": "tl-mark " + (m.cls || "") }, self.gMarks);
      if (m.text) { var tx = svg("text", { x: self.x(m.t) + 5, y: self.PT - 10, "class": "tl-marktext " + (m.cls || "") }, self.gMarks); tx.textContent = m.text; }
    });
  };

  function newJob(jobs, T) {
    var len = 2 + Math.floor(Math.random() * 5), s = Math.floor(Math.random() * (T - len));
    return { s: s, f: s + len };
  }
  function randomJobs(n, T) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(newJob(out, T));
    return out;
  }
  function copyJobs(a) { return a.map(function (j) { return { s: j.s, f: j.f }; }); }

  /* ================================================================== 1. interval scheduling */
  var SCHED_PRESETS = [
    { id: "book", name: "Lecture example (jobs a to h)", rule: "finish", jobs: [[0, 6], [1, 4], [3, 5], [3, 8], [4, 7], [5, 9], [6, 10], [8, 11]],
      desc: "Eight jobs, as in the textbook. Earliest finish time picks b, e, h: three jobs, and no schedule can do better." },
    { id: "start", name: "Counterexample: earliest start fails", rule: "start", jobs: [[0, 20], [2, 6], [7, 11], [12, 16], [17, 22]],
      desc: "Job a starts first but blocks the whole day. Taking it gives 1 job, while b, c, d, e fit together." },
    { id: "short", name: "Counterexample: shortest interval fails", rule: "short", jobs: [[1, 11], [9, 14], [13, 23]],
      desc: "Job b is the shortest, but it overlaps both a and c, which are compatible with each other. Shortest gives 1 job; the optimum is 2." },
    { id: "conf", name: "Counterexample: fewest conflicts fails", rule: "conf",
      jobs: [[7, 9], [16, 22], [8, 11], [2, 8], [2, 8], [9, 17], [16, 24], [20, 23], [3, 5]],
      desc: "A trickier one: the job with the fewest conflicts looks harmless, but it sits in the middle of a good solution. Greedy finds 3 jobs, the optimum is 4." },
    { id: "random", name: "Random instance", rule: "finish", jobs: null, desc: "Seven random jobs. Which rules survive?" }
  ];

  function initSched() {
    var T = 24, jobs = [], rule = "finish", steps = [], opt = [], showOpt = false, pred = null;
    var player = new Player($("s1-player"), onStep);
    var tl = new Timeline($("s1-svg"), {
      T: T, jobs: function () { return jobs; }, name: function (i) { return NAMES[i]; },
      onChange: function () { customize(); recompute(true); },
      remove: function (i) { if (jobs.length > 1) { jobs.splice(i, 1); customize(); recompute(); } }
    });
    fillSelect($("s1-pre"), SCHED_PRESETS.concat([{ id: "custom", name: "Your own instance (edited)" }]));
    fillSelect($("s1-rule"), GA.RULES);
    $("s1-rule").value = rule;

    function customize() { $("s1-pre").value = "custom"; $("s1-desc").textContent = "Your own instance: drag the bars, or use the buttons to add and remove jobs."; }
    function loadPreset(id) {
      var p = SCHED_PRESETS.filter(function (x) { return x.id === id; })[0];
      jobs = p.jobs ? p.jobs.map(function (a) { return { s: a[0], f: a[1] }; }) : randomJobs(7, T);
      rule = p.rule; $("s1-rule").value = rule; $("s1-desc").textContent = p.desc;
      recompute();
    }
    function recompute(keep) {
      var g = GA.greedyIntervals(jobs, rule);
      steps = g.steps; opt = GA.optimumIntervals(jobs); pred = null;
      $("s1-pred-out").textContent = "";
      player.load(steps, keep);
      table();
    }
    function metricText(i, v) {
      return rule === "start" ? "start " + v : rule === "short" ? "length " + v : rule === "conf" ? v + (v === 1 ? " conflict" : " conflicts") : "finish " + v;
    }
    function onStep(st) {
      var cls = {}, label = {}, marks = [], rname = GA.RULES.filter(function (r) { return r.id === rule; })[0];
      jobs.forEach(function (_, i) {
        if (st.chosen.indexOf(i) >= 0) cls[i] = "chosen"; else if (st.removed.indexOf(i) >= 0) cls[i] = "gone"; else cls[i] = "";
        if (showOpt && opt.indexOf(i) >= 0) cls[i] += " opt";
      });
      if (st.kind === "pick") { cls[st.pick] += " cand"; }
      if (st.kind === "accept") cls[st.pick] += " flash";
      if (st.kind === "init" || st.kind === "pick") st.rem.forEach(function (i) { label[i] = metricText(i, st.metric[i]); });
      if (st.kind === "pick") marks.push({ t: jobs[st.pick].f, cls: "hot", text: "" });
      tl.draw({ cls: cls, label: label, marks: marks });

      var n = jobs.length, html, kind = st.kind;
      if (kind === "init") html = "<b>Rule: " + rname.name.toLowerCase() + ".</b> Start with all " + n + " jobs in the pool. Repeat: use the rule to <b>pick</b> a job, <b>accept</b> it, and <b>delete</b> every job that overlaps it. The number beside each bar is what the rule looks at. Press ▶| to begin.";
      else if (kind === "pick") html = "<b>Pick</b> job " + nm(st.pick) + ": " + (rule === "conf" ? "fewest conflicts among the jobs left" : "smallest " + rname.metric) + " (" + metricText(st.pick, st.metric[st.pick]) + "). " + (st.rem.length > 1 ? "There are " + st.rem.length + " jobs in the pool." : "It is the only job left.");
      else if (kind === "accept") html = "<b>Accept</b> " + nm(st.pick) + ". " + (st.gone.length ? "It overlaps " + list(st.gone) + ", which can no longer be used: <b>delete</b> " + (st.gone.length > 1 ? "them" : "it") + ". " : "Nothing else overlaps it. ") + (st.rem.length ? st.rem.length + " job" + (st.rem.length > 1 ? "s" : "") + " left in the pool." : "The pool is empty.");
      else {
        var size = st.chosen.length, best = opt.length;
        html = "<b>Done.</b> The rule scheduled <b>" + size + "</b> job" + (size > 1 ? "s" : "") + " (" + list(st.chosen) + "). The best possible is <b>" + best + "</b> (for example " + list(opt.slice().sort(function (a, b) { return jobs[a].f - jobs[b].f; })) + "). " +
          (size === best ? "On this instance the rule is optimal." + (rule === "finish" ? " Earliest finish time is optimal on <i>every</i> instance: try to break it." : " But a rule must work on <i>every</i> instance, so this proves nothing.") : "<span class=\"hl\">The rule is not optimal here: it loses " + (best - size) + " job" + (best - size > 1 ? "s" : "") + ".</span> One bad instance is enough to reject a greedy rule.");
        if (rule === "finish") {
          var gf = st.chosen.map(function (i) { return jobs[i].f; }), of = opt.map(function (i) { return jobs[i].f; }).sort(function (a, b) { return a - b; });
          html += "<br>Greedy stays ahead: its finish times are " + gf.join(", ") + "; an optimal solution's are " + of.join(", ") + ". Greedy's k-th job never finishes later.";
        }
      }
      setNarr($("s1-narr"), kind === "done" ? (st.chosen.length === opt.length ? "augment" : "stuck") : kind === "pick" ? "find" : "advance", html);
      var fin = kind === "done", good = st.chosen.length === opt.length;
      counters($("s1-cnt"), [["Jobs in the pool", st.rem.length], ["Accepted", st.chosen.length, st.chosen.length ? "good" : ""], ["Deleted (conflicts)", st.removed.length], ["Best possible", opt.length], ["Verdict", fin ? (good ? "optimal ✓" : "not optimal ✗") : "…", fin ? (good ? "good" : "bad") : ""]]);
    }
    function table() {
      var rows = GA.RULES.map(function (r) {
        var g = GA.greedyIntervals(jobs, r.id).chosen, good = g.length === opt.length;
        return "<tr class=\"" + (r.id === rule ? "cur" : "") + "\"><td><button class=\"linkbtn\" data-r=\"" + r.id + "\">" + r.name + "</button></td><td>" + list(g) + "</td><td class=\"num\">" + g.length + " / " + opt.length + "</td><td>" + (good ? "<span class=\"ok-t\">optimal here</span>" : "<span class=\"bad-t\">fails</span>") + "</td></tr>";
      }).join("");
      $("s1-tab").innerHTML = "<thead><tr><th>Rule</th><th>Jobs it picks</th><th class=\"num\">Size / best</th><th>On this instance</th></tr></thead><tbody>" + rows + "</tbody>";
      [].forEach.call($("s1-tab").querySelectorAll(".linkbtn"), function (b) {
        b.addEventListener("click", function () { rule = b.getAttribute("data-r"); $("s1-rule").value = rule; recompute(); });
      });
    }

    $("s1-pre").addEventListener("change", function () { if (this.value !== "custom") loadPreset(this.value); });
    $("s1-rule").addEventListener("change", function () { rule = this.value; recompute(); });
    $("s1-opt").addEventListener("change", function () { showOpt = this.checked; player.go(player.i); });
    $("s1-add").addEventListener("click", function () { if (jobs.length < 12) { jobs.push(newJob(jobs, T)); customize(); recompute(); } });
    $("s1-del").addEventListener("click", function () { if (jobs.length > 1) { jobs.pop(); customize(); recompute(); } });
    $("s1-rand").addEventListener("click", function () { jobs = randomJobs(5 + Math.floor(Math.random() * 5), T); customize(); recompute(); });
    $("s1-find").addEventListener("click", function () {
      var t0 = Date.now(), tries = 0, found = null, nmin = rule === "conf" ? 8 : 4, nmax = rule === "conf" ? 11 : 7;
      while (Date.now() - t0 < 700 && !found) {
        tries++;
        var c = randomJobs(nmin + Math.floor(Math.random() * (nmax - nmin + 1)), T);
        if (GA.greedyIntervals(c, rule).chosen.length < GA.optimumIntervals(c).length) found = c;
      }
      if (found) { jobs = found; customize(); $("s1-desc").textContent = "A counterexample found after " + tries + " random tries: this rule loses on it."; recompute(); }
      else $("s1-desc").textContent = rule === "finish" ? "No counterexample after " + tries + " random instances. That is no surprise: earliest finish time is provably optimal." : "No counterexample found in this search; try the preset or press the button again.";
    });
    function guess(says) {
      var g = GA.greedyIntervals(jobs, rule).chosen.length, good = g === opt.length;
      $("s1-pred-out").innerHTML = (says === good ? "✓ Right. " : "✗ Not quite. ") + "On this instance the rule picks <b>" + g + "</b> and the best is <b>" + opt.length + "</b>, so it is " + (good ? "optimal here" : "<b>not</b> optimal here") + ". Step through to see why." + (good ? " Remember: working once is not a proof; a greedy rule must be optimal on every input." : "");
    }
    $("s1-yes").addEventListener("click", function () { guess(true); });
    $("s1-no").addEventListener("click", function () { guess(false); });
    loadPreset("book");
  }

  /* ================================================================== 2. interval partitioning */
  var PART_PRESETS = [
    { id: "lect", name: "Lectures (depth 4)", jobs: [[0, 6], [0, 5], [1, 4], [4, 9], [5, 10], [6, 12], [8, 13], [10, 14], [12, 17], [13, 18]],
      desc: "Ten lectures that all need a room. At time 8 the lectures d, e, f and g all overlap, so we need at least four rooms. Can four be enough?" },
    { id: "dense", name: "Rush hour (depth 5)", jobs: [[2, 12], [3, 9], [4, 14], [5, 8], [6, 15], [10, 16], [13, 20], [14, 18], [17, 23]],
      desc: "Many lectures overlap around time 6. The depth is high, so many rooms are unavoidable." },
    { id: "chain", name: "No overlap at all (depth 1)", jobs: [[0, 3], [3, 7], [7, 10], [10, 15], [15, 20]],
      desc: "One room is enough: each lecture starts exactly when the previous one ends." },
    { id: "random", name: "Random instance", jobs: null, desc: "Nine random lectures." }
  ];

  function initPart() {
    var T = 24, jobs = [], res = null;
    var player = new Player($("s2-player"), onStep);
    var tl = new Timeline($("s2-svg"), {
      T: T, jobs: function () { return jobs; }, name: function (i) { return NAMES[i]; },
      onChange: function () { customize(); recompute(true); },
      remove: function (i) { if (jobs.length > 1) { jobs.splice(i, 1); customize(); recompute(); } }
    });
    fillSelect($("s2-pre"), PART_PRESETS.concat([{ id: "custom", name: "Your own instance (edited)" }]));
    function customize() { $("s2-pre").value = "custom"; $("s2-desc").textContent = "Your own instance: drag the bars to change the lectures."; }
    function loadPreset(id) {
      var p = PART_PRESETS.filter(function (x) { return x.id === id; })[0];
      jobs = p.jobs ? p.jobs.map(function (a) { return { s: a[0], f: a[1] }; }) : randomJobs(9, T);
      $("s2-desc").textContent = p.desc; recompute();
    }
    function recompute(keep) {
      res = GA.partition(jobs);
      var steps = [{ kind: "init" }].concat(res.steps, [{ kind: "done" }]);
      player.load(steps, keep);
    }
    function drawLanes(st, assigned, cur) {
      var el = $("s2-lanes"), used = Math.max(1, st.used || 0), RH = 30, H = 10 + used * RH + 28, r;
      el.setAttribute("viewBox", "0 0 " + tl.W + " " + H); el.innerHTML = "";
      for (var t = 0; t <= T; t++) {
        svg("line", { x1: tl.x(t), x2: tl.x(t), y1: 4, y2: H - 28, "class": "tl-grid" + (t % 4 === 0 ? " major" : "") }, el);
        if (t % 2 === 0) { var tx = svg("text", { x: tl.x(t), y: H - 10, "text-anchor": "middle", "class": "tl-tick" }, el); tx.textContent = t; }
      }
      for (r = 0; r < used; r++) {
        var y = 10 + r * RH;
        var nt = svg("text", { x: 22, y: y + RH / 2 + 4, "text-anchor": "end", "class": "tl-name" }, el); nt.textContent = "R" + (r + 1);
        svg("line", { x1: tl.PL, x2: tl.W - tl.PR, y1: y + RH, y2: y + RH, "class": "tl-lane" }, el);
      }
      jobs.forEach(function (j, i) {
        if (!assigned[i] && assigned[i] !== 0) return;
        if (assigned[i] < 0) return;
        var y = 10 + assigned[i] * RH, g = svg("g", { "class": "tl-bar static rc" + (assigned[i] % 8) + (i === cur ? " cand" : "") }, el);
        svg("rect", { x: tl.x(j.s), y: y + 3, width: Math.max(2, tl.x(j.f) - tl.x(j.s)), height: RH - 6, rx: 6, "class": "tl-rect" }, g);
        var tt = svg("text", { x: (tl.x(j.s) + tl.x(j.f)) / 2, y: y + RH / 2 + 4, "text-anchor": "middle", "class": "tl-inner show" }, g); tt.textContent = NAMES[i];
      });
    }
    function onStep(st, idx, steps) {
      var d = GA.depth(jobs), cls = {}, label = {}, inner = {}, marks = [], assigned = jobs.map(function () { return -1; }), used = 0, cur = -1;
      var last = st.kind === "assign" ? st : (st.kind === "done" ? steps[steps.length - 2] : null);
      if (last) { assigned = last.labels.slice(); used = last.used; }
      if (st.kind === "assign") cur = st.job;
      jobs.forEach(function (j, i) {
        cls[i] = "";
        if (assigned[i] >= 0) { cls[i] = "rc" + (assigned[i] % 8); label[i] = "→ room " + (assigned[i] + 1); inner[i] = assigned[i] + 1; }
        if (j.s < d.at + 0.5 && j.f > d.at && st.kind === "done") cls[i] += " deep";
      });
      if (cur >= 0) { cls[cur] += " cand"; marks.push({ t: jobs[cur].s, cls: "hot", text: "now: t = " + jobs[cur].s }); }
      if (st.kind === "done") marks.push({ t: d.at + 0.5, cls: "depth", text: "depth " + d.depth });
      tl.draw({ cls: cls, label: label, inner: inner, marks: marks });
      drawLanes({ used: used }, assigned, cur);

      var html, kind = st.kind;
      if (kind === "init") html = "<b>Idea.</b> Sort the lectures by start time and sweep from left to right. Each lecture gets the <b>lowest-numbered room that is free</b> at its start; if every room is busy, open a new one. Press ▶| to sweep.";
      else if (kind === "assign") {
        var busy = st.busy.map(function (b) { return "room " + (b[0] + 1) + " (busy with " + NAMES[b[1]] + ")"; }).join(", ");
        html = "Lecture " + nm(st.job) + " starts at <b>" + jobs[st.job].s + "</b>. " + (busy ? "Rooms in use at that moment: " + busy + ". " : "Every room is free. ") +
          (st.isNew ? "No room is free, so <b>open room " + (st.label + 1) + "</b>. Now " + st.used + " rooms are open." : "Room <b>" + (st.label + 1) + "</b> is free, so use it.");
      } else {
        html = "<b>Done.</b> The sweep used <b>" + res.used + "</b> room" + (res.used > 1 ? "s" : "") + ". The <b>depth</b> (most lectures overlapping at one time) is <b>" + d.depth + "</b>, reached at time " + d.at + ". Any schedule needs at least that many rooms, because overlapping lectures cannot share one. " + (res.used === d.depth ? "So " + res.used + " = depth, and the greedy colouring is <b>optimal</b>." : "");
      }
      setNarr($("s2-narr"), kind === "done" ? "augment" : kind === "assign" && st.isNew ? "stuck" : "advance", html);
      counters($("s2-cnt"), [["Lectures placed", assigned.filter(function (a) { return a >= 0; }).length + "/" + jobs.length], ["Rooms open", used, used === d.depth && kind === "done" ? "good" : ""], ["Depth (lower bound)", d.depth], ["Valid?", kind === "done" ? (GA.validPartition(jobs, res.label) ? "no clashes ✓" : "clash ✗") : "…", kind === "done" ? "good" : ""]]);
    }
    $("s2-pre").addEventListener("change", function () { if (this.value !== "custom") loadPreset(this.value); });
    $("s2-add").addEventListener("click", function () { if (jobs.length < 12) { jobs.push(newJob(jobs, T)); customize(); recompute(); } });
    $("s2-del").addEventListener("click", function () { if (jobs.length > 1) { jobs.pop(); customize(); recompute(); } });
    $("s2-rand").addEventListener("click", function () { jobs = randomJobs(6 + Math.floor(Math.random() * 6), T); customize(); recompute(); });
    loadPreset("lect");
  }

  /* ================================================================== 3 + 4. lateness and the exchange argument */
  var LAT_PRESETS = [
    { id: "slides", name: "Lecture example (6 jobs)", jobs: [[3, 6], [2, 8], [1, 9], [4, 9], [3, 14], [2, 15]], rule: "edf",
      desc: "Six jobs with processing times 3, 2, 1, 4, 3, 2 and deadlines 6, 8, 9, 9, 14, 15. Earliest deadline first gives a maximum lateness of 1." },
    { id: "spt", name: "Counterexample: shortest first fails", jobs: [[1, 100], [10, 10]], rule: "spt",
      desc: "Job 1 is tiny but has a far deadline. Doing it first makes job 2 late. Earliest deadline first has no lateness at all." },
    { id: "slack", name: "Counterexample: smallest slack fails", jobs: [[1, 2], [10, 10]], rule: "slack",
      desc: "Job 2 has zero slack (d - t = 0) so the rule runs it first, and then job 1 is badly late. Earliest deadline first runs job 1 first." },
    { id: "random", name: "Random instance", jobs: null, rule: "edf", desc: "Six random jobs." }
  ];

  function drawGantt(el, jobs, blocks, o) {
    o = o || {};
    var W = 720, PL = 16, PR = 16, total = 0, maxD = 0;
    jobs.forEach(function (j) { total += j.t; maxD = Math.max(maxD, j.d); });
    var maxT = Math.max(total, maxD) + 1, sc = (W - PL - PR) / maxT, X = function (t) { return PL + t * sc; };
    var step = maxT <= 22 ? 1 : maxT <= 44 ? 2 : 5, t, by = 30, bh = 36, H = 112;
    el.setAttribute("viewBox", "0 0 " + W + " " + H); el.innerHTML = "";
    svg("line", { x1: X(0), x2: X(maxT), y1: by + bh + 4, y2: by + bh + 4, "class": "gt-axis" }, el);
    for (t = 0; t <= maxT; t += step) {
      svg("line", { x1: X(t), x2: X(t), y1: by + bh + 4, y2: by + bh + 9, "class": "gt-axis" }, el);
      var tx = svg("text", { x: X(t), y: by + bh + 23, "text-anchor": "middle", "class": "tl-tick" }, el); tx.textContent = t;
    }
    var done = {}; blocks.forEach(function (b) { done[b.job] = b; });
    jobs.forEach(function (j, i) {
      var g = svg("g", { "class": "gt-dl jc" + (i % 8) + (done[i] ? "" : " wait") }, el);
      svg("line", { x1: X(j.d), x2: X(j.d), y1: 16, y2: by + bh + 4, "class": "gt-dline" }, g);
      svg("circle", { cx: X(j.d), cy: 10, r: 8, "class": "gt-dcirc" }, g);
      var tt = svg("text", { x: X(j.d), y: 13.5, "text-anchor": "middle", "class": "gt-dnum" }, g); tt.textContent = i + 1;
      svg("title", null, g).textContent = "Job " + (i + 1) + ": deadline " + j.d;
    });
    blocks.forEach(function (b) {
      var j = jobs[b.job], hot = o.pair && o.pair.indexOf(b.job) >= 0;
      var g = svg("g", { "class": "gt-b jc" + (b.job % 8) + (hot ? " hot" : "") + (o.cur === b.job ? " cand" : "") }, el);
      svg("rect", { x: X(b.s), y: by, width: Math.max(2, X(b.f) - X(b.s)), height: bh, rx: 5, "class": "gt-rect" }, g);
      if (b.late > 0) svg("rect", { x: X(j.d), y: by, width: Math.max(2, X(b.f) - X(j.d)), height: bh, rx: 3, "class": "gt-late" }, g);
      var tx2 = svg("text", { x: (X(b.s) + X(b.f)) / 2, y: by + bh / 2 + 5, "text-anchor": "middle", "class": "gt-num" }, g); tx2.textContent = b.job + 1;
      if (b.late > 0) { var lt = svg("text", { x: (X(b.s) + X(b.f)) / 2, y: by + bh + 40 + 0, "text-anchor": "middle", "class": "gt-lt" }, g); lt.textContent = "late " + b.late; }
    });
  }

  function initLateness() {
    var jobs = [], rule = "edf", L_OPT = null;
    var player = new Player($("s3-player"), onStep3), player4 = new Player($("s4-player"), onStep4);
    fillSelect($("s3-pre"), LAT_PRESETS.concat([{ id: "custom", name: "Your own jobs (edited)" }]));
    fillSelect($("s3-rule"), GA.LRULES);
    fillSelect($("s4-start"), [{ id: "rev", name: "Latest deadline first (worst case)" }, { id: "shuf", name: "A random order" }, { id: "table", name: "Table order (1, 2, 3, …)" }, { id: "spt", name: "Shortest job first" }]);
    var startOrder = null;

    function customize() { $("s3-pre").value = "custom"; $("s3-desc").textContent = "Your own jobs: edit the table. Times and deadlines are whole numbers."; }
    function loadPreset(id) {
      var p = LAT_PRESETS.filter(function (x) { return x.id === id; })[0];
      if (p.jobs) jobs = p.jobs.map(function (a) { return { t: a[0], d: a[1] }; });
      else { jobs = []; for (var i = 0; i < 6; i++) jobs.push({ t: 1 + Math.floor(Math.random() * 5), d: 4 + Math.floor(Math.random() * 18) }); }
      rule = p.rule; $("s3-rule").value = rule; $("s3-desc").textContent = p.desc;
      refresh();
    }
    function table() {
      var html = "<thead><tr><th>Job</th><th>Time t</th><th>Deadline d</th><th>Slack d − t</th><th>Status</th><th><span class=\"sr-only\">Remove</span></th></tr></thead><tbody>";
      jobs.forEach(function (j, i) {
        html += "<tr data-i=\"" + i + "\"><td><span class=\"dot jc" + (i % 8) + "\"></span><b>" + (i + 1) + "</b></td>" +
          "<td><input type=\"number\" min=\"1\" max=\"20\" value=\"" + j.t + "\" data-f=\"t\" aria-label=\"Processing time of job " + (i + 1) + "\"></td>" +
          "<td><input type=\"number\" min=\"1\" max=\"60\" value=\"" + j.d + "\" data-f=\"d\" aria-label=\"Deadline of job " + (i + 1) + "\"></td>" +
          "<td class=\"num\">" + (j.d - j.t) + "</td><td class=\"stat\" data-s=\"" + i + "\"></td>" +
          "<td><button class=\"btn small\" data-rm=\"" + i + "\" aria-label=\"Remove job " + (i + 1) + "\" type=\"button\">×</button></td></tr>";
      });
      $("s3-tab").innerHTML = html + "</tbody>";
      [].forEach.call($("s3-tab").querySelectorAll("input"), function (inp) {
        inp.addEventListener("change", function () {
          var i = +inp.closest("tr").getAttribute("data-i"), f = inp.getAttribute("data-f");
          jobs[i][f] = clamp(Math.round(+inp.value) || 1, 1, f === "t" ? 20 : 60); customize(); refresh();
        });
      });
      [].forEach.call($("s3-tab").querySelectorAll("[data-rm]"), function (b) {
        b.addEventListener("click", function () { if (jobs.length > 1) { jobs.splice(+b.getAttribute("data-rm"), 1); customize(); refresh(); } });
      });
    }
    function refresh() {
      table();
      L_OPT = jobs.length <= 8 ? GA.bruteLateness(jobs) : null;
      var order = GA.orderByRule(jobs, rule), steps = [{ k: 0, order: order }];
      for (var k = 1; k <= order.length; k++) steps.push({ k: k, order: order });
      player.load(steps);
      compare();
      resetStart();
    }
    function compare() {
      var rows = GA.LRULES.map(function (r) {
        var o = GA.orderByRule(jobs, r.id), s = GA.schedule(jobs, o), good = L_OPT === null || s.L === L_OPT;
        return "<tr class=\"" + (r.id === rule ? "cur" : "") + "\"><td><button class=\"linkbtn\" data-r=\"" + r.id + "\">" + r.name + "</button></td><td>" + o.map(function (x) { return x + 1; }).join(", ") + "</td><td class=\"num\">" + s.L + "</td><td>" + (L_OPT === null ? "" : good ? "<span class=\"ok-t\">optimal here</span>" : "<span class=\"bad-t\">worse than " + L_OPT + "</span>") + "</td></tr>";
      }).join("");
      $("s3-cmp").innerHTML = "<thead><tr><th>Rule</th><th>Order of jobs</th><th class=\"num\">Max lateness</th><th>On these jobs</th></tr></thead><tbody>" + rows + "</tbody>";
      [].forEach.call($("s3-cmp").querySelectorAll(".linkbtn"), function (b) {
        b.addEventListener("click", function () { rule = b.getAttribute("data-r"); $("s3-rule").value = rule; refresh(); });
      });
    }
    function onStep3(st) {
      var order = st.order.slice(0, st.k), s = GA.schedule(jobs, order), rname = GA.LRULES.filter(function (r) { return r.id === rule; })[0];
      var cur = st.k > 0 ? order[st.k - 1] : -1;
      drawGantt($("s3-svg"), jobs, s.blocks, { cur: cur });
      [].forEach.call($("s3-tab").querySelectorAll(".stat"), function (td) {
        var i = +td.getAttribute("data-s"), b = s.blocks.filter(function (x) { return x.job === i; })[0];
        td.innerHTML = b ? "runs " + b.s + "–" + b.f + (b.late ? " <span class=\"bad-t\">late " + b.late + "</span>" : " <span class=\"ok-t\">on time</span>") : "<span class=\"muted\">waiting</span>";
      });
      var html, kind = "advance";
      if (st.k === 0) html = "<b>Rule: " + rname.name.toLowerCase() + ".</b> One machine, no gaps. Whenever it is free, the rule chooses which waiting job runs next. The coloured dashed lines are the deadlines; the red part of a block is time spent past its deadline (the lateness). Press ▶| to add jobs one at a time.";
      else {
        var j = jobs[cur], b = s.blocks[st.k - 1];
        html = "The rule picks job <b>" + (cur + 1) + "</b> (t = " + j.t + ", d = " + j.d + (rule === "slack" ? ", slack " + (j.d - j.t) : "") + "). It runs from " + b.s + " to " + b.f + ", " + (b.late ? "<span class=\"hl\">" + b.late + " after its deadline</span>." : "in time (deadline " + j.d + ").");
        if (st.k === st.order.length) {
          kind = L_OPT !== null && s.L > L_OPT ? "stuck" : "augment";
          html += " <b>All jobs placed: maximum lateness " + s.L + ".</b> " + (L_OPT === null ? "" : "The best possible over all orders is " + L_OPT + ". " + (s.L === L_OPT ? "This rule is optimal here." : "<span class=\"hl\">This rule is not optimal here.</span>"));
        }
      }
      setNarr($("s3-narr"), kind, html);
      var fin = st.k === st.order.length, ok = fin && (L_OPT === null || s.L === L_OPT);
      counters($("s3-cnt"), [["Jobs scheduled", st.k + "/" + jobs.length], ["Max lateness so far", s.L, s.L ? "bad" : "good"], ["Best possible", L_OPT === null ? "n/a (> 8 jobs)" : L_OPT], ["Verdict", fin ? (ok ? "optimal ✓" : "not optimal ✗") : "…", fin ? (ok ? "good" : "bad") : ""]]);
    }

    /* ---- exchange argument */
    function resetStart() {
      var id = $("s4-start").value, o;
      if (id === "rev") o = GA.edfOrder(jobs).reverse();
      else if (id === "shuf") { o = jobs.map(function (_, i) { return i; }); for (var i = o.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), t = o[i]; o[i] = o[k]; o[k] = t; } }
      else if (id === "spt") o = GA.orderByRule(jobs, "spt");
      else o = jobs.map(function (_, i) { return i; });
      startOrder = o;
      var steps = GA.swapSteps(jobs, o);
      player4.load(steps);
    }
    function onStep4(st, idx, steps) {
      var s = GA.schedule(jobs, st.order), pair = st.kind === "swap" ? [st.info.a, st.info.b] : null;
      drawGantt($("s4-svg"), jobs, s.blocks, { pair: pair });
      var html, kind = "advance", fin = st.kind === "done";
      if (st.kind === "start") html = "<b>Start from any schedule</b> (order " + st.order.map(function (x) { return x + 1; }).join(" → ") + ") with maximum lateness " + st.L + ". An <b>inversion</b> is a pair where a job with a <i>later</i> deadline runs before one with an <i>earlier</i> deadline. This schedule has <b>" + st.inv + "</b>. If there is any inversion, there is one with the two jobs <i>next to each other</i>. Press ▶| to swap it.";
      else if (st.kind === "swap") {
        var q = st.info, ja = jobs[q.a], jb = jobs[q.b];
        kind = "level";
        html = "<b>Swap the adjacent inversion:</b> job " + (q.a + 1) + " (d = " + ja.d + ") runs right before job " + (q.b + 1) + " (d = " + jb.d + "), but " + ja.d + " &gt; " + jb.d + ". Together they occupy " + q.S + " to " + q.F + ", so swapping them changes no other job.<br>" +
          "Before: job " + (q.b + 1) + " finishes at " + q.F + ", lateness <b>" + q.oldLb + "</b>. After: job " + (q.a + 1) + " finishes at " + q.F + ", lateness " + q.newLa + ". Its deadline is " + (ja.d - jb.d) + " later than job " + (q.b + 1) + "'s, so it is less late than job " + (q.b + 1) + " was (or both are on time). Job " + (q.b + 1) + " now finishes earlier, lateness "  + q.newLb + ".<br>" +
          "<b>Neither new lateness exceeds the old " + q.oldLb + ", so the maximum lateness " + (st.L < st.Lbefore ? "dropped from " + st.Lbefore + " to " + st.L : "stays " + st.L + " or improves") + ".</b> Inversions left: " + st.inv + ".";
      } else {
        kind = "augment";
        html = "<b>No inversions left:</b> the deadlines are in non-decreasing order, which is exactly earliest deadline first. Every swap kept the maximum lateness the same or lowered it, so the final schedule (L = " + st.L + ") is at least as good as the one we started with (L = " + steps[0].L + "). The same argument works from <i>any</i> optimal schedule" + (L_OPT !== null ? ", so EDF reaches the optimum " + L_OPT + (st.L === L_OPT ? " ✓" : "") : "") + ".";
      }
      setNarr($("s4-narr"), kind, html);
      var swaps = steps.slice(0, idx + 1).filter(function (x) { return x.kind === "swap"; }).length;
      counters($("s4-cnt"), [["Inversions", st.inv, st.inv ? "bad" : "good"], ["Swaps done", swaps], ["Max lateness L", st.L, fin ? "good" : ""], ["Started at", steps[0].L], ["Never increases?", swaps ? (steps.slice(1, idx + 1).every(function (x) { return x.kind === "done" || x.L <= x.Lbefore; }) ? "yes ✓" : "no ✗") : "–", swaps ? "good" : ""]]);
    }

    $("s3-pre").addEventListener("change", function () { if (this.value !== "custom") loadPreset(this.value); });
    $("s3-rule").addEventListener("change", function () { rule = this.value; refresh(); });
    $("s3-add").addEventListener("click", function () { if (jobs.length < 8) { jobs.push({ t: 1 + Math.floor(Math.random() * 5), d: 4 + Math.floor(Math.random() * 18) }); customize(); refresh(); } });
    $("s3-rand").addEventListener("click", function () { loadPreset("random"); customize(); });
    $("s4-start").addEventListener("change", resetStart);
    $("s4-again").addEventListener("click", resetStart);
    loadPreset("slides");
  }

  initSched(); initPart(); initLateness();
})();
