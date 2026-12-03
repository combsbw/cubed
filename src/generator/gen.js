// Meet-in-the-middle algorithm generator for 2x2 CLL/EG and Megaminx 4LLL.
const C = require('/home/claude/src/core.js');
const KEY = m => m.map(v => Math.round(v * 1000)).join(',');

function makeEngine(pk, faces, amts) {
  const puz = new C.Puzzle(pk);
  const G = puz.group, gIdx = new Map(G.map((g, i) => [KEY(g), i]));
  const N = puz.pieces.length;
  const posKey = v => v.map(x => Math.round(x * 1000)).join(',');
  const slotOf = new Map(puz.pieces.map((p, i) => [posKey(p.home), i]));
  const moves = [];
  for (const f of faces) for (const a of amts) {
    const mv = puz.parse(f + (Math.abs(a) === 2 ? '2' : '') + (a < 0 ? "'" : '')).moves[0];
    const sp = puz.spec(mv), rot = C.rotMat(sp.axis, sp.angle);
    const inL = puz.pieces.map(p => G.map(g => sp.test({ home: p.home, faceSet: p.faceSet, R: g, kind: p.kind })));
    const ng = G.map(g => gIdx.get(KEY(puz.snap(C.mmul(rot, g)))));
    moves.push({ f, a, txt: C.fmtMove(mv, puz.type), inL, ng });
  }
  const active = puz.pieces.map((p, i) => i).filter(i => moves.some(m => G.some((g, gi) => m.inL[i][gi])));
  const solved = () => new Uint8Array(N); // index 0 is identity? ensure
  const I = gIdx.get(KEY(C.I3));
  const solvedState = () => new Uint8Array(N).fill(I);
  const apply = (s, m) => { const t = s.slice(); for (const i of active) if (m.inL[i][t[i]]) t[i] = m.ng[t[i]]; return t; };
  const applyInPlace = (s, m) => { for (const i of active) if (m.inL[i][s[i]]) s[i] = m.ng[s[i]]; };
  // compose: A then B (B given as full state from solved)
  const compose = (A, B) => { const out = new Uint8Array(N); for (let p = 0; p < N; p++) { const pos = C.mvec(G[A[p]], puz.pieces[p].home); const j = slotOf.get(posKey(pos)); out[p] = gIdx.get(KEY(puz.snap(C.mmul(G[B[j]], G[A[p]])))); } return out; };
  const fromSeq = txt => { let s = solvedState(); for (const mv of puz.parse(txt).moves) s = applyAny(s, mv); return s; };
  const applyAny = (s, mv) => { // any move (e.g. U) via puzzle
    puz.pieces.forEach((p, i) => p.R = G[s[i]].slice()); puz.apply(mv); return Uint8Array.from(puz.pieces.map(p => gIdx.get(KEY(p.R))));
  };
  return { puz, G, gIdx, N, moves, active, I, solvedState, apply, applyInPlace, compose, applyAny, slotOf, posKey, fromSeq };
}

function forwardTable(E, depth, proj) {
  const table = new Map();
  let level = [{ s: E.solvedState(), seq: [] }];
  table.set(proj(level[0].s), []);
  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const { s, seq } of level) {
      const last = seq.length ? seq[seq.length - 1].f : null;
      for (const m of E.moves) {
        if (m.f === last) continue;
        const t = E.apply(s, m), k = proj(t), nseq = seq.concat(m);
        if (!table.has(k)) table.set(k, nseq);
        next.push({ s: t, seq: nseq });
      }
    }
    level = next;
  }
  return table;
}
function allSeqs(E, depth) {
  const out = [[]];
  const rec = (seq) => { if (seq.length === depth) return; const last = seq.length ? seq[seq.length - 1].f : null; for (const m of E.moves) { if (m.f === last) continue; const n = seq.concat(m); out.push(n); rec(n); } };
  rec([]); return out;
}
const invM = (E, m) => E.moves.find(x => x.f === m.f && x.a === -m.a) || E.moves.find(x => x.f === m.f && Math.abs(x.a) === Math.abs(m.a) && x.a !== m.a) || m;

function search(E, targets, F, Ys, proj, mod) {
  let best = null;
  for (const Y of Ys) {
    if (best && Y.length > best.len) continue;
    const inv = Y.slice().reverse().map(m => invM(E, m));
    for (const T of targets) {
      const s = T.slice(); for (const m of inv) E.applyInPlace(s, m);
      const X = F.get(proj(s));
      if (!X) continue;
      const W = X.concat(Y), fc = W.filter(m => m.f === 'F').length;
      const score = W.length * 10 + fc;
      if (!best || score < best.score) best = { score, len: W.length, W };
    }
  }
  if (!best) return null;
  // alg = inverse(W), merge junction moves
  let alg = best.W.slice().reverse().map(m => ({ f: m.f, a: -m.a }));
  const md = mod; const merged = [];
  for (const m of alg) { const l = merged[merged.length - 1]; if (l && l.f === m.f) { let a = (((l.a + m.a) % md) + md) % md; if (a > md / 2) a -= md; if (a === 0) merged.pop(); else l.a = a; } else merged.push({ ...m }); }
  return merged.map(m => m.f + (Math.abs(m.a) === 2 ? '2' : '') + (m.a < 0 ? "'" : '')).join(' ');
}
module.exports = { makeEngine, forwardTable, allSeqs, search };
