/* Small helpers shared by the Dynamic Programming lesson pages: SVG builder, counters and the step player. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function counters(el, items) {
    el.innerHTML = items.map(function (c) { return '<div class="cnt ' + (c[2] || "") + '">' + c[0] + "<b>" + c[1] + "</b></div>"; }).join("");
  }
  function narrate(el, kind, html) { el.className = "narr k-" + kind; el.innerHTML = html; }
  function num(v) { return v === Infinity ? "∞" : (v === -Infinity ? "−∞" : (String(v).replace("-", "−"))); }
  function svgPoint(svgEl, ev) {
    var pt = svgEl.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    var m = svgEl.getScreenCTM(); if (!m) return { x: 0, y: 0 };
    var p = pt.matrixTransform(m.inverse()); return { x: p.x, y: p.y };
  }

  /* Step player: first / back / play / next / last, a slider, a speed menu and arrow-key control. */
  function Player(container, onStep) {
    var self = this;
    this.root = container; this.steps = []; this.i = 0; this.timer = null; this.onStep = onStep;
    container.classList.add("player");
    container.setAttribute("tabindex", "0");
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", "Step player. Left and right arrow keys step, space plays.");
    container.innerHTML =
      '<button class="btn small" type="button" data-a="first" title="First step" aria-label="First step">⏮</button>' +
      '<button class="btn small" type="button" data-a="prev" title="Previous (←)" aria-label="Previous step">◀</button>' +
      '<button class="btn small btn-primary" type="button" data-a="play" title="Play / pause (space)">▶ Play</button>' +
      '<button class="btn small" type="button" data-a="next" title="Next (→)" aria-label="Next step">▶|</button>' +
      '<button class="btn small" type="button" data-a="last" title="Run to the end" aria-label="Run to the end">⏭</button>' +
      '<input type="range" min="0" max="0" value="0" aria-label="Step" />' +
      '<span class="count" aria-live="off"></span>' +
      '<label class="field inline">Speed <select data-a="speed"><option value="1500">slow</option><option value="850" selected>normal</option><option value="350">fast</option><option value="80">very fast</option></select></label>';
    this.btn = {};
    [].forEach.call(container.querySelectorAll("button"), function (b) {
      self.btn[b.getAttribute("data-a")] = b;
      b.addEventListener("click", function () { self.act(b.getAttribute("data-a")); });
    });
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
  Player.prototype.load = function (steps, keep) {
    this.pause(); this.steps = steps; this.range.max = Math.max(0, steps.length - 1);
    this.go(keep ? this.i : 0);
  };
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
    if (this.timer) clearTimeout(this.timer); this.timer = null;
    this.btn.play.textContent = "▶ Play";
  };

  root.DPViz = { svg: svg, $: $, esc: esc, counters: counters, narrate: narrate, num: num, svgPoint: svgPoint, Player: Player };
})(window);
