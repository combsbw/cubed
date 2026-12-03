const C = require('/home/claude/src/core.js'); const { makeEngine, forwardTable, allSeqs, search } = require('./gen.js');
const KEY = m => m.map(v => Math.round(v * 1000)).join(',');
const RU = makeEngine('mega', ['R', 'U', 'F', 'DR'], [1, 2, -1, -2]);

const E0 = RU, { puz, G, gIdx } = E0;
const LLe = puz.pieces.map((p, i) => i).filter(i => puz.pieces[i].kind === 'edge' && puz.pieces[i].faceSet.includes(0));
const LLc = puz.pieces.map((p, i) => i).filter(i => puz.pieces[i].kind === 'corner' && puz.pieces[i].faceSet.includes(0));
// order slots around U
const ang = i => Math.atan2(puz.pieces[i].home[0], puz.pieces[i].home[2]);
LLe.sort((a, b) => ang(a) - ang(b)); LLc.sort((a, b) => ang(a) - ang(b));
const nU = [0, 1, 0];
const codeMap = new Map(); const code = (i, g) => { const k = C.mvec(G[g], puz.pieces[i].home).map(x => Math.round(x * 100)).join(',') + '|' + C.mvec(G[g], nU).map(x => Math.round(x * 100)).join(','); if (!codeMap.has(k)) codeMap.set(k, codeMap.size); return codeMap.get(k); };
const isLLc = new Set(LLc); const isCenter = new Set(puz.pieces.map((p, i) => i).filter(i => puz.pieces[i].kind === 'center'));
const makeProj = (E, mode) => s => {
  const out = [], cs = [];
  for (const i of E.active) {
    if (isCenter.has(i)) continue;
    if (isLLc.has(i)) { if (mode === 'ep') continue; if (mode === 'co') { cs.push(code(i, s[i])); continue; } }
    out.push(s[i]);
  }
  cs.sort((a, b) => a - b);
  return String.fromCharCode(...out) + '#' + cs.join(',');
};
const findG = (from, to, extra) => G.findIndex(g => C.mvec(g, from).every((v, k) => Math.abs(v - to[k]) < 1e-6) && (!extra || extra(g)));
const upKeep = g => C.mvec(g, nU)[1] > 0.999;
function build({ ep, ef, cp, ct }) {
  const s = E0.solvedState();
  const place = (slots, perm, tw, kind) => slots.forEach((slot, j) => {
    const p = slots[perm[j]], hp = puz.pieces[p].home, hs = puz.pieces[slot].home;
    let g = G[findG(hp, hs, upKeep)];
    if (tw[j]) g = puz.snap(C.mmul(C.rotMat(hs, kind === 'c' ? tw[j] * 2 * Math.PI / 3 : Math.PI), g));
    s[p] = gIdx.get(KEY(g));
  });
  place(LLe, ep || [0, 1, 2, 3, 4], ef || [0, 0, 0, 0, 0], 'e'); place(LLc, cp || [0, 1, 2, 3, 4], ct || [0, 0, 0, 0, 0], 'c');
  return s;
}
const perms = a => a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.filter((_, j) => j !== i)).map(r => [x, ...r]));
const even = p => { let c = 0; const seen = []; for (let i = 0; i < p.length; i++) { if (seen[i]) continue; let j = i, l = 0; while (!seen[j]) { seen[j] = 1; j = p[j]; l++; } c += l - 1; } return c % 2 === 0; };
const cyc = p => { const seen = [], ls = []; for (let i = 0; i < p.length; i++) { if (seen[i]) continue; let j = i, l = 0; while (!seen[j]) { seen[j] = 1; j = p[j]; l++; } if (l > 1) ls.push(l); } return ls.sort().join('+'); };
const Us = [0, 1, 2, 3, 4].map(k => k === 0 ? E0.solvedState() : E0.fromSeq(['', 'U', 'U2', "U2'", "U'"][k]));
function caseLabel(mode, alg) {
  puz.reset(); puz.applySeq(C.invSeq(puz.parse(alg).moves));
  let S = Uint8Array.from(puz.pieces.map(p => gIdx.get(KEY(p.R))));
  const slots = mode === 'ep' ? LLe : LLc;
  let best = null;
  for (const b of Us) {
    const v = E0.compose(S, b);
    const perm = slots.map(slot => slots.findIndex(q => { const pos = C.mvec(G[v[q]], puz.pieces[q].home); return C.mvec([1,0,0,0,1,0,0,0,1], puz.pieces[slot].home).every((x, k) => Math.abs(x - pos[k]) < 1e-6); }));
    const fixed = perm.filter((x, i) => x === i).length;
    if (!best || fixed > best.fixed) best = { fixed, perm, v };
  }
  if (mode === 'co') { const n = LLc.filter(q => C.mvec(G[S[q]], nU)[1] > 0.999).length; return n + ' oriented'; }
  return ({ '3': '3-cycle', '2+2': 'Double swap', '5': '5-cycle' })[cyc(best.perm)] || cyc(best.perm);
}

const found = JSON.parse(require('fs').readFileSync('/tmp/genmega-cp.json'))['cp'].filter(x => x.alg).map(x => x.alg);
const comm = ["R' DR' R U R' DR R U2' R' DR' R U R' DR R", "R' DR' R U' R' DR R U2 R' DR' R U' R' DR R", "R' DR' R U2 R' DR R U' R' DR' R U' R' DR R"];
const toMoves = a => puz.parse(a).moves.map(mv => { let am = ((mv.amt % 5) + 5) % 5; if (am > 2) am -= 5; return RU.moves.find(m => m.f === mv.face && m.a === am); });
const inv = a => C.invSeq(puz.parse(a).moves).map(m => puz.fmt(m)).join(' ');
const pool = [...new Set([...found, ...comm, ...found.map(inv), ...comm.map(inv)])];
const proj = makeProj(RU, 'cp');
const solvedKeys = new Set(Us.map(u => proj(u)));
const classes = new Map(), solvedKey = proj(E0.solvedState());
for (const cp of perms([0, 1, 2, 3, 4]).filter(even)) {
  const S = build({ cp }), vars = []; let key = null;
  for (const a of Us) for (const b of Us) { const v = E0.compose(E0.compose(a, S), b); vars.push(v); const k = proj(v); if (key === null || k < key) key = k; }
  if (vars.some(v => proj(v) === solvedKey)) continue;
  if (!classes.has(key)) classes.set(key, vars);
}
// which classes are covered by found algs?
const covered = new Set();
for (const a of found) { const s = E0.solvedState(); const ms = C.invSeq(puz.parse(a).moves).map(m => puz.fmt(m)).join(' '); for (const m of toMoves(ms)) RU.applyInPlace(s, m); for (const [k, vars] of classes) if (vars.some(v => proj(v) === proj(s))) covered.add(k); }
console.log('classes', classes.size, 'covered', covered.size);
const Ustr = ['', 'U', 'U2', "U2'", "U'"];
const res = [];
for (const [k, vars] of classes) {
  if (covered.has(k)) continue;
  let best = null;
  for (const A of pool) for (const u of Ustr) for (const B of pool) {
    const alg = (A + ' ' + u + ' ' + B).trim(), ms = toMoves(alg);
    if (best && ms.length >= best.n) continue;
    for (const T of vars.slice(0, 5)) { const s = T.slice(); for (const m of ms) RU.applyInPlace(s, m); if (solvedKeys.has(proj(s))) { best = { alg, n: ms.length }; break; } }
  }
  console.log('fill', best && best.alg);
  if (best) res.push({ alg: best.alg, label: caseLabel('cp', best.alg) });
}
require('fs').writeFileSync('/tmp/fill-cp.json', JSON.stringify(res));
