/* Stable matching: pure algorithm code (no DOM). Works in the browser (window.StableAlgo) and in Node (module.exports).
   Vocabulary follows the lecture slides: n hospitals H and n students S, each side ranks the other.
   An instance is { n, H: names, S: names, hp: [h] -> student indices, best first, sp: [s] -> hospital indices, best first }.
   A matching is an array m with m[h] = student index (or -1 when h is unmatched). */
(function (root) {
  "use strict";

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, rng) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(n) { var r = []; for (var i = 0; i < n; i++) r.push(i); return r; }

  /* names: hospitals A, B, C...; students are the last n letters ending at Z (n=3: X Y Z; n=5: V W X Y Z), as on the slides */
  function hospNames(n) { return range(n).map(function (i) { return String.fromCharCode(65 + i); }); }
  function studNames(n) { return range(n).map(function (i) { return String.fromCharCode(90 - n + 1 + i); }); }

  function makeInstance(hp, sp, H, S) {
    var n = hp.length;
    return { n: n, H: H || hospNames(n), S: S || studNames(n), hp: hp.map(function (r) { return r.slice(); }), sp: sp.map(function (r) { return r.slice(); }) };
  }
  /* build from letter strings, e.g. fromStrings(["XYZ","YXZ","XYZ"], ["BAC","ABC","ABC"]) */
  function fromStrings(hs, ss, hn, sn) {
    var n = hs.length, H = hn || hospNames(n), S = sn || studNames(n);
    var si = {}, hi = {};
    S.forEach(function (x, i) { si[x] = i; }); H.forEach(function (x, i) { hi[x] = i; });
    return makeInstance(hs.map(function (r) { return r.split("").map(function (c) { return si[c]; }); }),
                        ss.map(function (r) { return r.split("").map(function (c) { return hi[c]; }); }), H, S);
  }
  function randomInstance(n, rng) {
    rng = rng || Math.random;
    var hp = [], sp = [], i;
    for (i = 0; i < n; i++) { hp.push(shuffle(range(n), rng)); sp.push(shuffle(range(n), rng)); }
    return makeInstance(hp, sp);
  }
  function cloneInstance(inst) { return makeInstance(inst.hp, inst.sp, inst.H.slice(), inst.S.slice()); }
  /* swap the roles: students become the proposers. A matching of the result is student -> hospital. */
  function transpose(inst) { return { n: inst.n, H: inst.S, S: inst.H, hp: inst.sp, sp: inst.hp }; }
  function invert(m, n) { var r = []; for (var i = 0; i < n; i++) r.push(-1); m.forEach(function (s, h) { if (s >= 0) r[s] = h; }); return r; }

  /* rank tables: rankH[h][s] = position of s in h's list (0 = favourite) */
  function ranks(lists) {
    return lists.map(function (l) { var r = []; l.forEach(function (x, k) { r[x] = k; }); return r; });
  }
  function validInstance(inst) {
    var n = inst.n;
    function perm(l) { if (l.length !== n) return false; var seen = {}; return l.every(function (x) { if (x < 0 || x >= n || seen[x]) return false; seen[x] = 1; return true; }); }
    return inst.hp.length === n && inst.sp.length === n && inst.hp.every(perm) && inst.sp.every(perm);
  }

  /* ---------------------------------------------------------------- Gale-Shapley (book 1.1 / slides 11-16)
     Initially all hospitals are free. While some hospital h is free and has not proposed to every student:
        s = first student on h's list to whom h has not yet proposed; h proposes to s.
        if s is free: (h, s) become engaged.
        else if s prefers h to her current hospital h': (h, s) engaged, h' becomes free.
        else s rejects h.
     opts.order: "first" (lowest-numbered free hospital, default), "last", or a function(freeHospitals) -> hospital.
     opts.record === false skips the step log (fast). Every step stores a full snapshot so a player can go back and forth. */
  function galeShapley(inst, opts) {
    opts = opts || {};
    var n = inst.n, rankS = ranks(inst.sp), record = opts.record !== false;
    var eng = [], engS = [], ptr = [], i, proposals = 0, steps = [];
    for (i = 0; i < n; i++) { eng.push(-1); engS.push(-1); ptr.push(0); }
    var pick = typeof opts.order === "function" ? opts.order
      : opts.order === "last" ? function (fr) { return fr[fr.length - 1]; } : function (fr) { return fr[0]; };
    function snap(kind, h, s, old, extra) {
      if (!record) return;
      var st = { kind: kind, h: h, s: s, old: old === undefined ? -1 : old, eng: eng.slice(), engS: engS.slice(), ptr: ptr.slice(), proposals: proposals };
      if (extra) for (var k in extra) st[k] = extra[k];
      st.free = eng.filter(function (x) { return x < 0; }).length;
      steps.push(st);
    }
    snap("start", -1, -1);
    for (;;) {
      var free = [];
      for (i = 0; i < n; i++) if (eng[i] < 0 && ptr[i] < n) free.push(i);
      if (!free.length) break;
      var h = pick(free), s = inst.hp[h][ptr[h]];
      ptr[h]++; proposals++;
      snap("propose", h, s, engS[s]);
      var cur = engS[s];
      if (cur < 0) {
        eng[h] = s; engS[s] = h;
        snap("accept", h, s, -1);
      } else if (rankS[s][h] < rankS[s][cur]) {
        eng[h] = s; engS[s] = h; eng[cur] = -1;
        snap("tradeup", h, s, cur);
      } else {
        snap("reject", h, s, cur);
      }
    }
    snap("done", -1, -1);
    return { match: eng.slice(), matchS: engS.slice(), proposals: proposals, steps: steps };
  }

  /* ---------------------------------------------------------------- stability (slide 6): unstable pair h-s
     = h prefers s to its partner AND s prefers h to her partner (an unmatched agent prefers anybody). */
  function checkMatching(inst, m) {
    var n = inst.n, rankH = ranks(inst.hp), rankS = ranks(inst.sp), mS = invert(m, n), blocking = [], h, s;
    var perfect = m.length === n && m.every(function (x) { return x >= 0; }) && mS.every(function (x) { return x >= 0; });
    for (h = 0; h < n; h++) for (s = 0; s < n; s++) {
      if (m[h] === s) continue;
      var hWants = m[h] < 0 || rankH[h][s] < rankH[h][m[h]];
      var sWants = mS[s] < 0 || rankS[s][h] < rankS[s][mS[s]];
      if (hWants && sWants) blocking.push([h, s]);
    }
    return { perfect: perfect, blocking: blocking, stable: perfect && !blocking.length };
  }

  /* all perfect matchings (n! of them, fine for n <= 8) and the stable ones among them: brute force */
  function allStable(inst) {
    var n = inst.n, out = [], used = [], m = [], i;
    for (i = 0; i < n; i++) used.push(false);
    (function rec(h) {
      if (h === n) { if (checkMatching(inst, m).stable) out.push(m.slice()); return; }
      for (var s = 0; s < n; s++) if (!used[s]) { used[s] = true; m[h] = s; rec(h + 1); used[s] = false; }
    })(0);
    return out;
  }

  /* best and worst valid partner of every hospital and student, from the list of all stable matchings */
  function validPartners(inst, stable) {
    stable = stable || allStable(inst);
    var n = inst.n, rankH = ranks(inst.hp), rankS = ranks(inst.sp);
    var hs = range(n).map(function () { return []; }), ss = range(n).map(function () { return []; });
    stable.forEach(function (m) { m.forEach(function (s, h) { if (hs[h].indexOf(s) < 0) hs[h].push(s); if (ss[s].indexOf(h) < 0) ss[s].push(h); }); });
    hs.forEach(function (l, h) { l.sort(function (a, b) { return rankH[h][a] - rankH[h][b]; }); });
    ss.forEach(function (l, s) { l.sort(function (a, b) { return rankS[s][a] - rankS[s][b]; }); });
    return { forHosp: hs, forStud: ss };
  }

  /* hospital-optimal stable matching (hospitals propose) and student-optimal (students propose) */
  function bothSides(inst) {
    var a = galeShapley(inst, { record: false });
    var b = galeShapley(transpose(inst), { record: false });
    return { hospOptimal: a.match, studOptimal: invert(b.match, inst.n), proposalsH: a.proposals, proposalsS: b.proposals };
  }
  function rankSum(inst, m) {
    var rankH = ranks(inst.hp), rankS = ranks(inst.sp), mS = invert(m, inst.n), h = 0, s = 0;
    m.forEach(function (x, i) { h += rankH[i][x] + 1; }); mS.forEach(function (x, i) { s += rankS[i][x] + 1; });
    return { hosp: h, stud: s };
  }

  /* ---------------------------------------------------------------- instances from the lecture slides */
  var PRESETS = [
    { id: "slide4", name: "Slides 4-9, 19: Atlanta, Boston, Chicago",
      desc: "The 3 × 3 example from slides 4-9 and 19 (A = Atlanta, B = Boston, C = Chicago; X = Xavier, Y = Yolanda, Z = Zeus). It has two stable matchings: {A-X, B-Y, C-Z} and {A-Y, B-X, C-Z}.",
      make: function () { return fromStrings(["XYZ", "YXZ", "XYZ"], ["BAC", "ABC", "ABC"]); } },
    { id: "slide21", name: "Slide 21: six stable matchings",
      desc: "The 4 × 4 instance from the quiz on slide 21. It has six stable matchings, so the choice of who proposes matters a lot.",
      make: function () { return fromStrings(["YZXW", "ZYWX", "WYXZ", "XZWY"], ["DABC", "CBAD", "CBAD", "DABC"], null, ["W", "X", "Y", "Z"]); } },
    { id: "worst5", name: "Slide 13: worst case, n = 5",
      desc: "The 5 × 5 instance on slide 13 that forces n(n-1) + 1 = 21 proposals. Watch the proposals pile up.",
      make: function () { return worstCase(5); } },
    { id: "best4", name: "Best case: n proposals",
      desc: "Every hospital has a different favourite student, so everyone is engaged after n proposals and nobody is ever rejected.",
      make: function () { return fromStrings(["WXYZ", "XYZW", "YZWX", "ZWXY"], ["ABCD", "BCDA", "CDAB", "DABC"]); } },
    { id: "random4", name: "Random 4 × 4", desc: "Random preference lists.", random: 4 },
    { id: "random6", name: "Random 6 × 6", desc: "Random preference lists, bigger.", random: 6 }
  ];
  /* Worst-case family from slide 13: the first n-1 students are in a cyclic arrangement, the last student is everybody's least favourite.
     Hospital i < n-1 ranks students i, i+1, ... (mod n-1) and then the last student; hospital n-1 ranks like hospital 0.
     Student j ranks hospitals j+1, j+2, ... (mod n). Gale-Shapley (lowest-numbered free hospital first) makes n(n-1)+1 proposals. */
  function worstCase(n) {
    var hp = [], sp = [], i, j, k, m = n - 1;
    for (i = 0; i < n; i++) {
      var base = i === n - 1 ? 0 : i, row = [];
      for (k = 0; k < m; k++) row.push((base + k) % m);
      row.push(n - 1);
      hp.push(row);
    }
    for (j = 0; j < n; j++) { var r = []; for (k = 0; k < n; k++) r.push((j + 1 + k) % n); sp.push(r); }
    return makeInstance(hp, sp);
  }

  root.StableAlgo = {
    mulberry32: mulberry32, shuffle: shuffle, range: range, hospNames: hospNames, studNames: studNames,
    makeInstance: makeInstance, fromStrings: fromStrings, randomInstance: randomInstance, cloneInstance: cloneInstance,
    transpose: transpose, invert: invert, ranks: ranks, validInstance: validInstance,
    galeShapley: galeShapley, checkMatching: checkMatching, allStable: allStable, validPartners: validPartners,
    bothSides: bothSides, rankSum: rankSum, worstCase: worstCase, PRESETS: PRESETS
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.StableAlgo;
})(typeof window !== "undefined" ? window : globalThis);
