const C = require('/home/claude/src/core.js'); const { makeEngine, forwardTable, allSeqs, search } = require('./gen.js');
const KEY = m => m.map(v => Math.round(v * 1000)).join(',');
const RU = makeEngine('mega', ['R', 'U'], [1, 2, -1, -2]);
const engines = [{ E: RU, d: 7 }, { E: makeEngine('mega', ['R', 'U', 'F'], [1, 2, -1, -2]), d: 5 }, { E: RU, d: 8 }, { E: RU, d: 9, few: true }];
const E0 = engines[0].E, { puz, G, gIdx } = E0;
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
const tables = engines.map(({ E, d, few }) => ({ E, d, few, Ys: null, F: {} }));
function phase(mode, states, nameOf) {
  const proj0 = makeProj(E0, mode);
  const classes = new Map(), solvedKey = proj0(E0.solvedState());
  for (const st of states) {
    const S = build(st), vars = []; let key = null;
    for (const a of Us) for (const b of Us) { const v = E0.compose(E0.compose(a, S), b); vars.push(v); const k = proj0(v); if (key === null || k < key) key = k; }
    if (vars.some(v => proj0(v) === solvedKey)) continue;
    if (!classes.has(key)) classes.set(key, { st, vars });
  }
  console.log(mode, 'classes', classes.size);
  const out = [];
  for (const [, c] of classes) {
    let alg = null;
    for (const t of tables) {
      const proj = makeProj(t.E, mode);
      if (!t.Ys) { t.Ys = allSeqs(t.E, t.d); console.log('Ys', t.d, t.Ys.length); }
      if (!t.F[mode]) { console.time('fwd ' + mode + t.d); t.F[mode] = forwardTable(t.E, t.d, proj); console.timeEnd('fwd ' + mode + t.d); }
      alg = search(t.E, t.few ? c.vars.slice(0, 5) : c.vars, t.F[mode], t.Ys, proj, 5);
      if (alg) break;
    }
    out.push({ alg, label: caseLabel(mode, alg) });
    console.log(mode, out[out.length - 1].label, alg);
  }
  return out;
}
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
const res = {};
const want = (process.argv[2] || 'ep,co,cp').split(',');
if (want.includes('ep')) res.ep = phase('ep', perms([0, 1, 2, 3, 4]).filter(even).map(ep => ({ ep })), st => ({ '3': '3-cycles', '2+2': 'Double swaps', '5': '5-cycles' })[cyc(st.ep)]);
const tw = []; for (let t = 0; t < 243; t++) { const a = [0, 1, 2, 3, 4].map(k => Math.floor(t / 3 ** k) % 3); if (a.reduce((x, y) => x + y) % 3 === 0) tw.push({ ct: a }); }
if (want.includes('co')) res.co = phase('co', tw, st => { const n = st.ct.filter(x => x === 0).length; return n + ' corner' + (n === 1 ? '' : 's') + ' oriented'; });
if (want.includes('cp')) res.cp = phase('cp', perms([0, 1, 2, 3, 4]).filter(even).map(cp => ({ cp })), st => ({ '3': '3-cycles', '2+2': 'Double swaps', '5': '5-cycles' })[cyc(st.cp)]);
require('fs').writeFileSync('/tmp/genmega-' + want.join('') + '.json', JSON.stringify(res, null, 1));
console.log('done');
