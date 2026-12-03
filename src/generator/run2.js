const C = require('/home/claude/src/core.js'); const { makeEngine, forwardTable, allSeqs, search } = require('./gen.js');
const E = makeEngine('2x2', ['R', 'U', 'F'], [1, 2, -1]);
const { puz, G, gIdx } = E; const KEY = m => m.map(v => Math.round(v * 1000)).join(',');
const proj = s => String.fromCharCode(...s);
console.time('fwd'); const F = forwardTable(E, 6, proj); console.timeEnd('fwd'); console.log('table', F.size);
const Ys = allSeqs(E, 6); console.log('Ys', Ys.length);
const U = [0, 1, 2, 3].map(k => k ? E.fromSeq('U' + (k === 1 ? '' : k === 2 ? '2' : "'")) : E.solvedState());
const pieceAt = h => puz.pieces.findIndex(p => p.home.join() === h.join());
const top = puz.pieces.map((p, i) => i).filter(i => puz.pieces[i].home[1] === 1);
const findG = (from, to, extra) => G.findIndex(g => C.mvec(g, from).every((v, k) => Math.abs(v - to[k]) < 1e-6) && (!extra || extra(g)));
function buildTop(perm, tw, base) { // perm[j] = piece index placed in slot top[j]
  const s = base.slice();
  top.forEach((slot, j) => {
    const p = perm[j], hp = puz.pieces[p].home, hs = puz.pieces[slot].home;
    let gi = findG(hp, hs, g => Math.round(C.mvec(g, [0, 1, 0])[1]) === 1);
    let g = G[gi];
    if (tw[j]) g = puz.snap(C.mmul(C.rotMat(hs, tw[j] * 2 * Math.PI / 3), g));
    s[p] = gIdx.get(KEY(g));
  });
  return s;
}
const perms = a => a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.filter((_, j) => j !== i)).map(r => [x, ...r]));
const refs = { O: '', H: "R U2 R' U' R U R' U' R U' R'", Pi: "F R U R' U' R U R' U' F'", U: "R2 D R' U2 R D' R' U2 R'", T: "R U R' U' R' F R F'", S: "R U R' U R U2 R'", AS: "R U2 R' U' R U' R'", L: "F R' F' R U R U' R'" };
const setPuz = s => puz.pieces.forEach((p, i) => p.R = G[s[i]].slice());
const pat = s => { setPuz(s); return C.canonPattern(C.cornerTwistPattern(puz)); };
const refMap = {}; for (const [k, a] of Object.entries(refs)) { puz.reset(); puz.applySeq(C.invSeq(puz.parse(a).moves)); refMap[C.canonPattern(C.cornerTwistPattern(puz))] = k; }
function run(bottomSwap) {
  let base = E.solvedState();
  if (bottomSwap) { const [a, b] = bottomSwap.map(pieceAt); const ha = puz.pieces[a].home, hb = puz.pieces[b].home; base[a] = findG(ha, hb, g => Math.round(C.mvec(g, [0, 1, 0])[1]) === 1); base[b] = findG(hb, ha, g => Math.round(C.mvec(g, [0, 1, 0])[1]) === 1); }
  const classes = new Map();
  for (const perm of perms(top)) for (let t = 0; t < 81; t++) {
    const tw = [t % 3, Math.floor(t / 3) % 3, Math.floor(t / 9) % 3, Math.floor(t / 27) % 3];
    if ((tw[0] + tw[1] + tw[2] + tw[3]) % 3) continue;
    const S = buildTop(perm, tw, base);
    let key = null; const vars = [];
    for (const a of U) for (const b of U) { const v = E.compose(E.compose(a, S), b); vars.push(v); const k = proj(v); if (key === null || k < key) key = k; }
    if (!classes.has(key)) classes.set(key, { S, vars });
  }
  const solvedKey = proj(E.solvedState());
  const out = {};
  for (const [k, c] of classes) {
    if (!bottomSwap && c.vars.some(v => proj(v) === solvedKey)) continue;
    const alg = search(E, c.vars, F, Ys, proj, 4);
    if (!alg) { console.log('no alg'); continue; }
    // the case this alg shows:
    puz.reset(); puz.applySeq(C.invSeq(puz.parse(alg).moves));
    const g = refMap[C.canonPattern(C.cornerTwistPattern(puz))] || '?';
    (out[g] = out[g] || []).push(alg);
  }
  return out;
}
const res = {};
console.time('cll'); res.cll = run(null); console.timeEnd('cll');
res.eg1 = run([[1, -1, 1], [1, -1, -1]]); // swap DFR <-> DBR : bar on the left
res.eg2 = run([[-1, -1, 1], [1, -1, -1]]); // swap DFL <-> DBR : diagonal
for (const k in res) console.log(k, Object.entries(res[k]).map(([g, a]) => g + ':' + a.length).join(' '));
require('fs').writeFileSync('/tmp/gen2x2.json', JSON.stringify(res, null, 1));
