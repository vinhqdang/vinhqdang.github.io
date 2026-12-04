/* Tests for np-algo.js. Run: node tests/np-tests.js */
"use strict";
var A = require("../np-algo.js"), assert = require("assert"), passed = 0;
function ok(c, msg) { assert.ok(c, msg); passed++; }
var R = A.rng(12345);

// parsing
var p = A.parseCNF("(x1 | ~x2 | x3) & (~x1 | x2 | !x3)\n(x2 | -x3)");
ok(p.ok && p.clauses.length === 3 && p.nv === 3, "parse");
ok(JSON.stringify(p.clauses) === "[[1,-2,3],[-1,2,-3],[2,-3]]", "parse clauses");
ok(A.parseCNF("(x1 ∨ ¬x2) ∧ (x2)").clauses[0][1] === -2, "unicode parse");
ok(!A.parseCNF("(x1 | )").ok, "bad parse");

// IS / VC / set cover
for (var t = 0; t < 150; t++) {
  var n = 2 + Math.floor(R() * 8), g = A.randomGraph(n, 0.2 + R() * 0.5, R);
  var b = A.bruteIS(n, g.edges);
  ok(A.isIndependent(n, g.edges, b.mask), "max IS independent");
  ok(A.isVertexCover(n, g.edges, b.vcMask), "complement is VC");
  ok(b.size + b.vcSize === n, "alpha+tau=n");
  // independent: S independent <=> V-S vertex cover for every subset
  for (var m = 0; m < (1 << n); m++) ok(A.isIndependent(n, g.edges, m) === A.isVertexCover(n, g.edges, A.fullMask(n) & ~m), "S indep iff V-S VC");
  // minimum VC by direct search equals n - alpha
  var minvc = n, bestIS = 0;
  for (m = 0; m < (1 << n); m++) { if (A.isVertexCover(n, g.edges, m)) minvc = Math.min(minvc, A.popcount(m)); if (A.isIndependent(n, g.edges, m)) bestIS = Math.max(bestIS, A.popcount(m)); }
  ok(minvc === n - bestIS && bestIS === b.size, "independent reference");
  var sc = A.vcToSetCover(n, g.edges), s = A.bruteSetCover(sc);
  ok(g.edges.length === 0 ? s.size === 0 : s.size === minvc, "set cover = vertex cover");
  ok(b.checked === Math.pow(2, n), "counter");
  var steps = A.bruteSteps(n, g.edges);
  ok(steps[steps.length - 1].bestSize === b.size, "steps agree");
}

// SAT solvers agree
var sat = 0, unsat = 0;
for (t = 0; t < 400; t++) {
  var nv = 3 + Math.floor(R() * 9), mm = Math.floor(nv * (2.5 + R() * 4)), cs = A.random3SAT(nv, mm, R);
  var r1 = A.bruteSAT(cs, nv), r2 = A.dpll(cs, nv, { unit: true }), r3 = A.dpll(cs, nv, { unit: false });
  ok(r1.sat === r2.sat && r2.sat === r3.sat, "solvers agree");
  if (r1.sat) { sat++; ok(A.evalCNF(cs, r1.assignment) && A.evalCNF(cs, r2.assignment) && A.evalCNF(cs, r3.assignment), "assignments satisfy"); ok(A.verifySAT(cs, r1.assignment).ok, "verify"); }
  else unsat++;
  ok(r1.checked <= Math.pow(2, nv), "brute count");
}
ok(sat > 50 && unsat > 40, "mix of sat/unsat: " + sat + "/" + unsat);

// SAT -> 3-SAT
for (t = 0; t < 300; t++) {
  nv = 2 + Math.floor(R() * 4); mm = 1 + Math.floor(R() * 4); cs = [];
  for (var i = 0; i < mm; i++) { var len = 1 + Math.floor(R() * 6), c = []; for (var j = 0; j < len; j++) { var v = 1 + Math.floor(R() * nv); c.push(R() < 0.5 ? v : -v); } cs.push(c); }
  var sp = A.splitTo3SAT(cs, nv);
  sp.clauses.forEach(function (c) { ok(c.length === 3, "all clauses have 3 literals"); });
  var o = A.bruteSAT(cs, nv), nw = A.dpll(sp.clauses, sp.nv);
  ok(o.sat === nw.sat, "equisatisfiable");
  if (o.sat) { // extend the brute-force assignment, and also every satisfying assignment
    for (var a = 0; a < (1 << nv); a++) { var asg = A.maskToAssign(a, nv); if (A.evalCNF(cs, asg)) ok(A.evalCNF(sp.clauses, A.extendAssignment(cs, sp, asg)), "extension satisfies"); }
  }
  // converse: any satisfying assignment of the 3-SAT instance restricted to the old variables satisfies the original
  if (nw.sat) ok(A.evalCNF(cs, nw.assignment.slice(0, nv + 1)), "restriction satisfies original");
}

// 3-SAT -> Independent Set
var yes = 0, no = 0;
for (t = 0; t < 300; t++) {
  nv = 2 + Math.floor(R() * 2); mm = 2 + Math.floor(R() * 4); cs = []; for (i = 0; i < mm; i++) { var L0 = 1 + Math.floor(R() * 3), c0 = []; for (j = 0; j < L0; j++) { v = 1 + Math.floor(R() * nv); c0.push(R() < 0.5 ? v : -v); } cs.push(c0); } var G0 = A.satToIS(cs); if (G0.n > 15) { t--; continue; }
  var G = A.satToIS(cs), br = A.bruteIS(G.n, G.edges), s3 = A.bruteSAT(cs, nv);
  ok((br.size >= G.k) === s3.sat, "satisfiable iff IS of size k");
  if (s3.sat) {
    yes++;
    var is = A.assignmentToIS(G, cs, s3.assignment);
    ok(!is.missing.length && A.popcount(is.mask) === G.k && A.isIndependent(G.n, G.edges, is.mask), "assignment -> IS");
  } else no++;
  // every independent set of size k gives a satisfying assignment
  for (var mk = 0; mk < (1 << G.n); mk++) if (A.popcount(mk) === G.k && A.isIndependent(G.n, G.edges, mk)) { var back = A.isToAssignment(G, mk, nv); ok(A.evalCNF(cs, back.assignment), "IS -> assignment"); }
}
ok(yes > 30 && no > 20, "gadget coverage " + yes + "/" + no);

// Subset Sum -> Partition
for (t = 0; t < 400; t++) {
  var arr = [], cnt = 1 + Math.floor(R() * 6); for (i = 0; i < cnt; i++) arr.push(1 + Math.floor(R() * 9));
  var W = Math.floor(R() * 30), red = A.subsetSumToPartition(arr, W);
  ok(A.subsetSumExists(arr, W) === (red.trivialNo ? false : A.partitionExists(red.numbers)), "subset sum <=> partition");
}

// QBF
function ref(pref, cs, d, a) { // independent reference: explicit strategies via arrays
  if (d === pref.length) return A.evalCNF(cs, a);
  var outs = [false, true].map(function (bv) { var b = a.slice(); b[pref[d].v] = bv; return ref(pref, cs, d + 1, b); });
  return pref[d].q === "E" ? outs.some(Boolean) : outs.every(Boolean);
}
var trues = 0, falses = 0;
for (t = 0; t < 400; t++) {
  nv = 1 + Math.floor(R() * 5);
  var pref = []; for (i = 1; i <= nv; i++) pref.push({ q: R() < 0.5 ? "E" : "A", v: i });
  var qc = []; mm = 1 + Math.floor(R() * 5);
  for (i = 0; i < mm; i++) { var cl = [], L = 1 + Math.floor(R() * 3); for (j = 0; j < L; j++) { v = 1 + Math.floor(R() * nv); cl.push(R() < 0.5 ? v : -v); } qc.push(cl); }
  var a0 = [false]; for (i = 1; i <= nv; i++) a0.push(false);
  var want = ref(pref, qc, 0, a0), e1 = A.qbfEval(pref, qc), e2 = A.qbfEval(pref, qc, { lazy: true }), tr = A.qbfTree(pref, qc);
  ok(e1.value === want && e2.value === want && tr[1] === want, "qbf agree");
  var tc = A.qbfTrace(pref, qc);
  ok(tc.value === want && tc.events.length === 2 * e1.calls, "trace");
  var exitRoot = tc.events[tc.events.length - 1]; ok(exitRoot.i === 1 && exitRoot.val === want, "trace root");
  tc.events.forEach(function (e) { if (e.k === "exit") ok(e.val === tr[e.i], "trace value equals tree value"); });
  ok(e1.calls === Math.pow(2, nv + 1) - 1 && e1.maxDepth === nv && e2.calls <= e1.calls, "qbf counters");
  want ? trues++ : falses++;
}
ok(trues > 40 && falses > 40, "qbf mix " + trues + "/" + falses);
// the slide-style examples
var q1 = A.parseQBF("E x1 A x2 E x3", "(x1 | x2) & (~x2 | x3) & (~x1 | x2 | ~x3)");
var q2 = A.parseQBF("E x1 A x2 E x3", "(x1 | x2) & (~x2 | x3) & (~x1 | ~x2 | ~x3)");
ok(q1.ok && A.qbfEval(q1.prefix, q1.clauses).value === true, "slide example yes");
ok(q2.ok && A.qbfEval(q2.prefix, q2.clauses).value === false, "slide example no");
ok(!A.parseQBF("E x1", "(x1 | y)").ok, "unquantified variable rejected");
console.log("np-tests: " + passed + " checks passed");
