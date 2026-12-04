/* Shared UI helpers for the Divide and Conquer lessons: SVG helper, step player, counters, input parsing. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function $(id) { return document.getElementById(id); }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function el(tag, attrs, text, parent) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined && text !== null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function counters(box, items) {
    box.innerHTML = items.map(function (c) { return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>"; }).join("");
  }
  function fillSelect(sel, items) {
    sel.innerHTML = "";
    items.forEach(function (it) { var o = document.createElement("option"); o.value = it.id; o.textContent = it.name; sel.appendChild(o); });
  }
  /* "5, 3 8;2" -> [5,3,8,2]; returns {list, error} */
  function parseNums(str, min, max, lo, hi) {
    var parts = String(str).split(/[\s,;]+/).filter(function (s) { return s !== ""; });
    var list = parts.map(Number);
    for (var i = 0; i < list.length; i++) if (!isFinite(list[i]) || Math.round(list[i]) !== list[i]) return { error: "“" + parts[i] + "” is not a whole number." };
    if (list.length < min) return { error: "Please enter at least " + min + " numbers." };
    if (list.length > max) return { error: "At most " + max + " numbers, please (the pictures get too small after that)." };
    for (i = 0; i < list.length; i++) if (list[i] < lo || list[i] > hi) return { error: "Keep numbers between " + lo + " and " + hi + "." };
    return { list: list };
  }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rndSeed() { return Math.floor(Math.random() * 1e9); }
  function reduced() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }

  /* ---------------------------------------------------------------- Player */
  function Player(container, onStep) {
    var self = this;
    this.root = container; this.steps = []; this.i = 0; this.timer = null; this.onStep = onStep;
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

  root.DCViz = { $: $, svg: svg, el: el, counters: counters, fillSelect: fillSelect, parseNums: parseNums, shuffle: shuffle, rndSeed: rndSeed, Player: Player, reduced: reduced };
})(window);
