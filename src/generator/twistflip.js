const C = require('/home/claude/src/core.js'); const { makeEngine, forwardTable, allSeqs, search } = require('./gen.js');
const KEY = m => m.map(v => Math.round(v * 1000)).join(',');
function run(faces, d) {
  const E = makeEngine('twisty', faces, [1, 2, -1]);
  const { puz, G, gIdx } = E;
  // visibility classes per piece
  const inv = puz.pieces.map(p => G.map((g, gi) => gi).filter(gi => puz.pieceOk(p, G[gi])));
  const code = puz.pieces.map((p, i) => G.map(g => Math.min(...inv[i].map(ri => gIdx.get(KEY(C.mmul(g, G[ri])))))));
  const proj = s => { let o = ''; for (const i of E.active) o += String.fromCharCode(65 + code[i][s[i]]); return o; };
  const Us = [0, 1, 2, 3].map(k => k ? E.fromSeq(['', 'U', 'U2', "U'"][k]) : E.solvedState());
  // target: UR edge flipped in place
  const ur = puz.pieces.findIndex(p => p.home.join() === '2,2,0');
  const S = E.solvedState(); S[ur] = gIdx.get(KEY(C.rotMat(C.norm([2, 2, 0]), Math.PI).map(Math.round)));
  const vars = []; for (const a of Us) for (const b of Us) vars.push(E.compose(E.compose(a, S), b));
  console.time('fwd'); const F = forwardTable(E, d, proj); console.timeEnd('fwd');
  const Ys = allSeqs(E, d);
  return search(E, vars, F, Ys, proj, 4);
}
let a = run(['R', 'U', 'F'], 7); console.log('RUF7', a);
if (!a) { a = run(['R', 'U', 'F', 'L'], 6); console.log('RUFL6', a); }
