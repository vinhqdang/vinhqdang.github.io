/* Run with: node tests/dc-test.js  (tests the pure algorithms in dc-algo.js against brute force) */
"use strict";
const DC = require("../dc-algo.js");
const assert = require("assert");
let n = 0; function ok(c, m) { n++; assert.ok(c, m); }
const R = DC.rng(12345), ri = (a, b) => a + Math.floor(R() * (b - a + 1));

/* mergesort + inversions */
for (let t = 0; t < 400; t++) {
  const len = ri(0, 18), a = Array.from({ length: len }, () => ri(0, t % 3 === 0 ? 4 : 50));
  if (len === 0) continue;
  const tr = DC.msTrace(a), brute = DC.countInversionsBrute(a);
  ok(JSON.stringify(tr.sorted) === JSON.stringify(a.slice().sort((x, y) => x - y)), "sorted");
  ok(tr.inversions === brute.count, "inversions " + a);
  ok(DC.sortAndCount(a).count === brute.count, "fast inversions");
  const lg = Math.ceil(Math.log2(len)); ok(tr.comparisons <= len * lg - Math.pow(2, lg) + 1 || len === 1, "comparison bound");
  ok(tr.pairs.length === tr.inversions, "pair list size");
  const seen = new Set(); tr.pairs.forEach(([l, r]) => { ok(l.id < r.id && l.v > r.v, "true inversion"); const k = l.id + "," + r.id; ok(!seen.has(k), "unique"); seen.add(k); });
  ok(tr.steps[tr.steps.length - 1].cmp === tr.comparisons, "last step counter");
}
ok(DC.msTrace([1, 5, 4, 8, 10, 2, 6, 9, 3, 7]).inversions === 17, "slide 22 example = 17");
ok(DC.msTrace([1, 3, 4, 2, 5]).inversions === 2, "slide 20 example = 2");

/* recurrences: exact T(n) grows like the master theorem bound */
[[2, 2, 1, 0], [2, 2, 0, 0], [1, 2, 0, 0], [3, 2, 1, 0], [4, 2, 1, 0], [4, 2, 2, 0], [48, 4, 3, 0], [2, 2, 1, 1], [8, 2, 2, 0], [7, 2, 2, 0], [9, 3, 1, 0], [3, 3, 1, 1], [2, 4, 2, 0], [2, 2, 2, 1]].forEach(([a, b, d, k]) => {
  const m = DC.master(a, b, d, k), L1 = 14, L2 = 28;
  const bound = (L) => { const nn = Math.pow(b, L); return Math.pow(nn, m.pow) * (m.logpow ? Math.pow(Math.log2(nn), m.logpow) : 1); };
  const r1 = DC.exactT(a, b, d, k, L1) / bound(L1), r2 = DC.exactT(a, b, d, k, L2) / bound(L2);
  ok(r1 > 0 && r2 > 0 && r2 / r1 > 0.55 && r2 / r1 < 1.8, "master " + [a, b, d, k] + " " + m.kind + " ratio " + r1 + " " + r2);
});
ok(DC.master(3, 2, 1, 0).kind === "leaves" && DC.master(2, 2, 1, 0).kind === "balanced" && DC.master(48, 4, 3, 0).kind === "root", "slide examples");
ok(DC.thetaText(DC.master(2, 2, 1, 0)) === "Θ(n log n)" && DC.thetaText(DC.master(1, 2, 0, 0)) === "Θ(log n)", "theta text");

/* selection */
for (let t = 0; t < 300; t++) {
  const len = ri(1, 120), a = Array.from({ length: len }, () => ri(0, t % 2 ? 20 : 1000)), k = ri(1, len), s = a.slice().sort((x, y) => x - y);
  ["mom", "first", "random"].forEach(st => {
    ok(DC.select(a, k, st, t).value === s[k - 1], "select " + st);
    const tr = DC.selectTrace(a, k, st, t); ok(tr.answer === s[k - 1], "selectTrace " + st);
  });
}
{ /* mom keeps pieces at most 7n/10 (+ slack for small n) on distinct input */
  const a = Array.from({ length: 200 }, (_, i) => i + 1).sort(() => R() - 0.5);
  const tr = DC.selectTrace(a, 100, "mom", 1);
  tr.rounds.forEach(rd => { if (!rd.base && rd.less) ok(Math.max(rd.less.length, rd.greater.length) <= 0.7 * rd.n + 4, "7/10 guarantee"); });
  const sorted = Array.from({ length: 200 }, (_, i) => i + 1);
  ok(DC.selectTrace(sorted, 200, "first", 1).rounds.length > 100, "first-element pivot is bad on sorted input");
  ok(DC.selectTrace(sorted, 200, "mom", 1).rounds.length < 20, "mom is fine on sorted input");
}

/* closest pair */
for (let t = 0; t < 500; t++) {
  const len = ri(2, 40), M = t % 4 === 0 ? 6 : 1000;
  const pts = Array.from({ length: len }, (_, i) => ({ x: ri(0, M), y: ri(0, t % 5 === 0 ? 2 : M), id: i }));
  const br = DC.bruteClosest(pts);
  [{ detail: "all" }, { detail: "top", earlyStop: true }, { earlyStop: true }].forEach(o => {
    const cp = DC.closestPair(pts, o);
    ok(cp.best.d2 === br.best.d2, "closest pair d2 " + JSON.stringify(pts) + " got " + cp.best.d2 + " want " + br.best.d2);
    const A = pts[cp.best.a], B = pts[cp.best.b]; ok((A.x - B.x) ** 2 + (A.y - B.y) ** 2 === br.best.d2 && cp.best.a !== cp.best.b, "pair realises distance");
  });
}
{ const pts = Array.from({ length: 400 }, (_, i) => ({ x: R() * 1000, y: R() * 1000, id: i })); const cp = DC.closestPair(pts); ok(cp.best.d2 === DC.bruteClosest(pts).best.d2, "n=400"); ok(cp.count < 400 * 399 / 2 / 5, "far fewer distance computations: " + cp.count); }

/* multiplication */
function rnd(d) { let s = String(ri(1, 9)); for (let i = 1; i < d; i++) s += ri(0, 9); return BigInt(s); }
for (let t = 0; t < 600; t++) {
  const x = rnd(ri(1, 60)), y = rnd(ri(1, 60));
  ok(DC.karatsuba(x, y).result === x * y, "karatsuba " + x + "*" + y);
  ok(DC.dc4(x, y).result === x * y, "dc4");
  const s = DC.school(x, y); ok(s.result === x * y && s.base === DC.digits(x) * DC.digits(y), "school");
}
ok(DC.karatsuba(0n, 123n).result === 0n && DC.karatsuba(7n, 8n).result === 56n && DC.karatsuba(99999999n, 99999999n).result === 99999999n * 99999999n, "edge");
{ const x = rnd(64), y = rnd(64), k = DC.karatsuba(x, y).base, d = DC.dc4(x, y).base; ok(k < d && d <= 64 * 64 && k <= Math.pow(3, 6), "64 digits: karatsuba " + k + " vs " + d); }

/* FFT */
for (let t = 0; t < 200; t++) {
  const N = 1 << ri(0, 6), a = Array.from({ length: N }, () => ri(-9, 9));
  const f = DC.fft(a), d = DC.dftNaive(a).y;
  f.forEach((z, i) => ok(Math.abs(z[0] - d[i][0]) < 1e-8 && Math.abs(z[1] - d[i][1]) < 1e-8, "fft vs dft"));
  const back = DC.ifft(f).a; back.forEach((z, i) => ok(Math.abs(z[0] - a[i]) < 1e-8 && Math.abs(z[1]) < 1e-8, "inverse"));
  ok(DC.fftTrace(a).mults === (N / 2) * Math.log2(N) || N === 1, "mult count n/2 log n");
  const la = ri(1, 12), lb = ri(1, 12), p = Array.from({ length: la }, () => ri(-5, 9)), q = Array.from({ length: lb }, () => ri(-5, 9));
  ok(JSON.stringify(DC.polyMulFFT(p, q).c) === JSON.stringify(DC.polyMulNaive(p, q).c), "poly mult");
}
console.log("dc-algo tests passed: " + n + " assertions");
