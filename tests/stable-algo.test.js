/* Run: node tests/stable-algo.test.js */
"use strict";
var assert = require("assert");
var SA = require("../stable-algo.js");
var rng = SA.mulberry32(12345), N = 0;
function ok(c, msg) { N++; assert.ok(c, msg); }

/* 1. random instances n = 1..7: GS output is perfect + stable; equals the hospital-optimal stable matching found by brute force */
for (var t = 0; t < 600; t++) {
  var n = 1 + Math.floor(rng() * 7), inst = SA.randomInstance(n, rng);
  ok(SA.validInstance(inst), "valid instance");
  var order = t % 3 === 0 ? "first" : t % 3 === 1 ? "last" : function (fr) { return fr[Math.floor(rng() * fr.length)]; };
  var r = SA.galeShapley(inst, { order: order });
  var c = SA.checkMatching(inst, r.match);
  ok(c.stable, "GS matching stable (n=" + n + ")");
  ok(r.proposals <= n * n, "at most n^2 proposals");
  ok(r.steps[r.steps.length - 1].kind === "done", "ends with done");
  var all = SA.allStable(inst), vp = SA.validPartners(inst, all), rk = SA.ranks(inst.hp), rs = SA.ranks(inst.sp);
  ok(all.length >= 1, "a stable matching always exists");
  ok(all.some(function (m) { return m.join() === r.match.join(); }), "GS output is among the brute-force stable matchings");
  /* every execution order gives the same matching (slide 16) */
  ok(SA.galeShapley(inst, { record: false }).match.join() === r.match.join(), "order independent");
  /* hospital-optimal: every hospital gets its best valid partner; students get their worst valid partner */
  r.match.forEach(function (s, h) { ok(vp.forHosp[h][0] === s, "hospital-optimal"); });
  var mS = SA.invert(r.match, n);
  mS.forEach(function (h, s) { ok(vp.forStud[s][vp.forStud[s].length - 1] === h, "student-pessimal"); });
  /* proposer swap gives the student-optimal matching, which is stable and gives each student the best valid partner */
  var both = SA.bothSides(inst);
  ok(SA.checkMatching(inst, both.studOptimal).stable, "student-optimal stable");
  var sOpt = SA.invert(both.studOptimal, n);
  sOpt.forEach(function (h, s) { ok(vp.forStud[s][0] === h, "student-optimal gives best valid partner"); });
  /* snapshots are consistent: engaged hospitals/students agree, proposals counter increases only on propose */
  r.steps.forEach(function (st) {
    st.eng.forEach(function (s, h) { if (s >= 0) ok(st.engS[s] === h, "eng/engS consistent"); });
  });
  var cnt = r.steps.filter(function (s) { return s.kind === "propose"; }).length;
  ok(cnt === r.proposals, "propose steps = proposals");
  /* checker agrees with brute-force definition on random (possibly unstable) perfect matchings */
  var perm = SA.shuffle(SA.range(n), rng), cc = SA.checkMatching(inst, perm), bl = [];
  for (var h = 0; h < n; h++) for (var s = 0; s < n; s++) if (perm[h] !== s) {
    var ms = perm.indexOf(s);
    if (rk[h][s] < rk[h][perm[h]] && rs[s][h] < rs[s][ms]) bl.push(h + "-" + s);
  }
  ok(cc.blocking.map(function (p) { return p.join("-"); }).join() === bl.join(), "blocking pairs agree");
  ok(cc.stable === all.some(function (m) { return m.join() === perm.join(); }), "stable iff in brute-force list");
}

/* 2. the lecture's examples */
var P = {}; SA.PRESETS.forEach(function (p) { P[p.id] = p; });
var s4 = P.slide4.make();
ok(SA.allStable(s4).length === 2, "slide 19: two stable matchings");
var m6 = [2, 1, 0]; /* slide 6: M = {A-Z, B-Y, C-X}, A-Y unstable */
var c6 = SA.checkMatching(s4, m6);
ok(c6.blocking.length >= 1 && c6.blocking.some(function (p) { return p[0] === 0 && p[1] === 1; }), "slide 6: A-Y is unstable");
ok(SA.checkMatching(s4, [0, 1, 2]).stable, "slide 8: {A-X, B-Y, C-Z} stable");
ok(SA.checkMatching(s4, [1, 0, 2]).stable, "slide 19: {A-Y, B-X, C-Z} stable");
var q1 = SA.checkMatching(s4, [0, 2, 1]); /* slide 7 quiz: {A-X, B-Z, C-Y} -> B-X unstable */
ok(q1.blocking.some(function (p) { return p[0] === 1 && p[1] === 0; }) && !q1.blocking.some(function (p) { return p[0] === 0 && p[1] === 1; }), "slide 7 quiz answer is B-X");
var s21 = P.slide21.make();
ok(SA.allStable(s21).length === 6, "slide 21: six stable matchings");
var vp21 = SA.validPartners(s21);
ok(vp21.forStud[0].length >= 1 && s21.S[0] === "W", "W exists");
/* worst case: n(n-1)+1 proposals, for n = 2..9 */
for (var k = 2; k <= 9; k++) {
  var w = SA.worstCase(k), rw = SA.galeShapley(w, { record: false });
  ok(SA.validInstance(w), "worst-case instance valid");
  ok(rw.proposals === k * (k - 1) + 1, "worst case n=" + k + " gives n(n-1)+1, got " + rw.proposals);
  ok(SA.checkMatching(w, rw.match).stable, "worst-case result stable");
}
ok(SA.galeShapley(P.best4.make(), { record: false }).proposals === 4, "best case: n proposals");
ok(SA.galeShapley(P.worst5.make(), { record: false }).proposals === 21, "slide 13: 21 proposals");
console.log("stable-algo: " + N + " checks passed");
