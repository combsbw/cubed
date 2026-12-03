/* CubeForge built-in algorithm database. Each set: thumb ('top'|'iso'|'megatop'), mask, verify kind, auto-grouping. */
(function (root) {
  'use strict';
  const OLL = {
    1: "R U2 R2 F R F' U2 R' F R F'", 2: "F R U R' U' F' f R U R' U' f'", 3: "f R U R' U' f' U' F R U R' U' F'", 4: "f R U R' U' f' U F R U R' U' F'",
    5: "r' U2 R U R' U r", 6: "r U2 R' U' R U' r'", 7: "r U R' U R U2 r'", 8: "l' U' L U' L' U2 l",
    9: "R U R' U' R' F R2 U R' U' F'", 10: "R U R' U R' F R F' R U2 R'", 11: "r U R' U R' F R F' R U2 r'", 12: "M' R' U' R U' R' U2 R U' R r'",
    13: "F U R U' R2 F' R U R U' R'", 14: "R' F R U R' F' R F U' F'", 15: "l' U' l L' U' L U l' U l", 16: "r U r' R U R' U' r U' r'",
    17: "F R' F' R2 r' U R U' R' U' M'", 18: "r U R' U R U2 r2 U' R U' R' U2 r", 19: "r' R U R U R' U' M' R' F R F'", 20: "r U R' U' M2 U R U' R' U' M'",
    21: "R U2 R' U' R U R' U' R U' R'", 22: "R U2 R2 U' R2 U' R2 U2 R", 23: "R2 D' R U2 R' D R U2 R", 24: "r U R' U' r' F R F'",
    25: "F' r U R' U' r' F R", 26: "R U2 R' U' R U' R'", 27: "R U R' U R U2 R'", 28: "r U R' U' r' R U R U' R'",
    29: "R U R' U' R U' R' F' U' F R U R'", 30: "F R' F R2 U' R' U' R U R' F2", 31: "R' U' F U R U' R' F' R", 32: "L U F' U' L' U L F L'",
    33: "R U R' U' R' F R F'", 34: "R U R2 U' R' F R U R U' F'", 35: "R U2 R2 F R F' R U2 R'", 36: "L' U' L U' L' U L U L F' L' F",
    37: "F R' F' R U R U' R'", 38: "R U R' U R U' R' U' R' F R F'", 39: "L F' L' U' L U F U' L'", 40: "R' F R U R' U' F' U R",
    41: "R U R' U R U2 R' F R U R' U' F'", 42: "R' U' R U' R' U2 R F R U R' U' F'", 43: "F' U' L' U L F", 44: "F U R U' R' F'",
    45: "F R U R' U' F'", 46: "R' U' R' F R F' U R", 47: "R' U' R' F R F' R' F R F' U R", 48: "F R U R' U' R U R' U' F'",
    49: "r U' r2 U r2 U r2 U' r", 50: "r' U r2 U' r2 U' r2 U r'", 51: "F U R U' R' U R U' R' F'", 52: "R U R' U R U' B U' B' R'",
    53: "l' U2 L U L' U' L U L' U l", 54: "r U2 R' U' R U R' U' R U' r'", 55: "R' F R U R U' R2 F' R2 U' R' U R U R'", 56: "r' U' r U' R' U R U' R' U R r' U r",
    57: "R U R' U' M' U R U' r'"
  };
  const OLL_GROUPS = [
    ['OCLL · edges oriented', [21, 22, 23, 24, 25, 26, 27]], ['Dot', [1, 2, 3, 4, 17, 18, 19, 20]], ['Square', [5, 6]],
    ['Small lightning', [7, 8, 11, 12]], ['Big lightning', [39, 40]], ['Fish', [9, 10, 35, 37]], ['Knight move', [13, 14, 15, 16]],
    ['Awkward', [29, 30, 41, 42]], ['P shape', [31, 32, 43, 44]], ['T shape', [33, 45]], ['C shape', [34, 46]], ['W shape', [36, 38]],
    ['Corners oriented', [28, 57]], ['I shape', [51, 52, 55, 56]], ['Small L', [47, 48, 49, 50, 53, 54]]
  ];
  const PLL = {
    Aa: "x R' U R' D2 R U' R' D2 R2 x'", Ab: "x R2 D2 R U R' D2 R U' R x'", E: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
    F: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", Ga: "R2 U R' U R' U' R U' R2 U' D R' U R D'", Gb: "R' U' R U D' R2 U R' U R U' R U' R2 D",
    Gc: "R2 U' R U' R U R' U R2 U D' R U' R' D", Gd: "R U R' U' D R2 U' R U' R' U R' U R2 D'", H: "M2 U M2 U2 M2 U M2",
    Ja: "R' U L' U2 R U' R' U2 R L", Jb: "R U R' F' R U R' U' R' F R2 U' R'", Na: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
    Nb: "R' U R U' R' F' U' F R U R' F R' F' R U' R", Ra: "R U' R' U' R U R D R' U' R D' R' U2 R'", Rb: "R2 F R U R U' R' F' R U2 R' U2 R",
    T: "R U R' U' R' F R2 U' R' U' R U R' F'", Ua: "M2 U M U2 M' U M2", Ub: "M2 U' M U2 M' U' M2", V: "R' U R' U' y R' F' R2 U' R' U R' F R F",
    Y: "F R U' R' U' R U R' F' R U R' U' R' F R F'", Z: "M' U M2 U M2 U M' U2 M2"
  };
  const PLL_GROUPS = [['Edges only', ['Ua', 'Ub', 'H', 'Z']], ['Corners only', ['Aa', 'Ab', 'E']], ['Adjacent corner swap', ['T', 'F', 'Ja', 'Jb', 'Ra', 'Rb', 'Ga', 'Gb', 'Gc', 'Gd']], ['Diagonal corner swap', ['V', 'Y', 'Na', 'Nb']]];

  const F2L = ["U R U' R'", "U' F' U F", "F' U' F", "R U R'", "U' R U R' U2 R U' R'", "U F' U' F U2 F' U F", "U' R U2 R' U2 R U' R'", "U F' U2 F U2 F' U F",
    "U' R U' R' U F' U' F", "U' R U R' U R U R'", "U' R U2 R' U F' U' F", "R U' R' U R U' R' U2 R U' R'", "U F' U F U' F' U' F", "U' R U' R' U R U R'",
    "R U' R' U2 F' U' F", "R U2 R' U' R U R'", "F' U2 F U F' U' F", "U R U2 R' U R U' R'", "U' F' U2 F U' F' U F", "U2 R U R' U R U' R'",
    "U R U' R' U' R U' R' U R U' R'", "F U R U' R' F' R U' R'", "U' R' F R F' R U R'", "U R U' R' U' F' U F", "R U' R' U R U' R'",
    "R U R' U' F R' F' R", "R' F R F' R U' R' U R U' R' U2 R U' R'", "R U R' U' R U R' U' R U R'", "R U' R' U' R U R' U2 R U' R'",
    "R U R' U2 R U' R' U R U R'", "U' R U' R' U2 R U' R'", "U R U R' U2 R U R'", "U F' U' F U' R U R'", "R2 U2 F R2 F' U2 R' U R'",
    "R U R' U' R U2 R' U' R U R'", "R U' R' U R U2 R' U R U' R'", "R U R' U2 R U2 R' U R U' R'", "R U' R' d R' U2 R U2 R' U R", "R U2 R U R' U R U2 R2", "U' R U R' F R' F' R", "U' F' U' F U F' U' F"];

  const CMLL_POOL = ["R U R' F' R U R' U' R' F R2 U' R'", "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    "R U2 R' U' R U R' U' R U' R'", "F R U R' U' R U R' U' R U R' U' F'", "R U2 R2 F R F' U2 R' F R F'", "r U' r2 D' r U' r' D r2 U r'",
    "F R U R' U' R U R' U' F'", "F R' F' R U2 R U' R' U R U2 R'", "R' F R U F U' R U R' U' F'", "R U2 R2 U' R2 U' R2 U2 R", "R' U' R' F R F' R U' R' U2 R",
    "R2 D R' U2 R D' R' U2 R'", "R2 D' R U2 R' D R U2 R", "F R2 D R' U R D' R2 U' F'", "F R U R' U' F'",
    "R U R' U' R' F R F'", "L' U' L U L F' L' F", "F R' F' R U R U' R'", "r U R' U' r' F R F'", "R' U R2 D r' U2 r D' R2 U' R",
    "R U R' U R U2 R'", "L' U2 L U2 L F' L' F", "F R' F' R U2 R U2 R'", "R U R' U R' F R F' R U2 R'",
    "R U2 R' U' R U' R'", "R' U' R U' R' U2 R", "F' L F L' U2 L' U2 L", "R U2 R' F R' F' R U' R U' R'",
    "F R U' R' U' R U R' F'", "F' r U R' U' r' F R", "R U2 R' U2 R' F R F'", "x R' U R' D2 R U' R' D2 R2 x'", "x R2 D2 R U R' D2 R U' R x'"];

  const DB = {};
  const cfop = {
    id: 'cfop', name: 'CFOP', blurb: 'Cross → F2L → OLL → PLL. Yellow on top, white cross on the bottom.', sets: [
      { id: 'f2l', name: 'F2L', thumb: 'iso', mask: 'f2l', verify: 'f2l', auto: 'f2l', note: 'Front-right slot. Mirror for other slots or rotate with y. Grey stickers are pieces that don\'t matter for the case.', algs: F2L.map((a, i) => ['F2L ' + (i + 1), a]) },
      { id: '2loll', name: '2-Look OLL', thumb: 'top', mask: 'oll', verify: 'll', note: 'Orient edges first (make the cross), then orient corners.', groups: [
        { name: 'Edge orientation', algs: [['Line', "F R U R' U' F'"], ['L shape', "f R U R' U' f'"], ['Dot', "F R U R' U' F' f R U R' U' f'"]] },
        { name: 'Corner orientation', algs: [21, 22, 23, 24, 25, 26, 27].map(n => ['OLL ' + n, OLL[n]]) }] },
      { id: 'oll', name: 'OLL', thumb: 'top', mask: 'oll', verify: 'll', note: '57 cases, grouped by the shape the yellow stickers make on top.', groups: OLL_GROUPS.map(([g, ns]) => ({ name: g, algs: ns.map(n => ['OLL ' + n, OLL[n]]) })) },
      { id: '2lpll', name: '2-Look PLL', thumb: 'top', mask: 'll', verify: 'pll', note: 'Permute corners first (look for headlights), then edges.', groups: [
        { name: 'Corners', algs: [['Headlights (T perm)', PLL.T], ['No headlights (Y perm)', PLL.Y]] }, { name: 'Edges', algs: ['Ua', 'Ub', 'H', 'Z'].map(k => [k + ' perm', PLL[k]]) }] },
      { id: 'pll', name: 'PLL', thumb: 'top', mask: 'll', verify: 'pll', note: '21 permutation cases.', groups: PLL_GROUPS.map(([g, ks]) => ({ name: g, algs: ks.map(k => [k + ' perm', PLL[k]]) })) }
    ]
  };
  const roux = {
    id: 'roux', name: 'Roux', blurb: 'First block → Second block → CMLL → LSE (EO, UL/UR, M-slice).', sets: [
      { id: 'blocks', name: 'Blocks', thumb: 'iso', mask: 'll', verify: null, note: 'First and second blocks are built intuitively (1×2×3 on the left, then right). These are common last-pair inserts for the second block; R, r and M moves keep the first block intact.', groups: [
        { name: 'Second-block last pair', algs: [['Pair from top (back)', "R U R'"], ['Pair from top (front)', "R' U' R"], ['Split pair', "R U' R' U R U R'"], ['Wide insert', "r U r' R U R'"], ['Wide insert (mirror)', "r' U' r R' U' R"], ['Corner flip insert', "R U2 R' U' R U R'"]] }] },
      { id: 'cmll', name: 'CMLL', thumb: 'top', mask: 'cmll', verify: 'cmll', auto: 'cmll', note: 'Solve the last four corners without breaking the blocks. Edges and M-slice are free. Grouped by corner orientation.', algs: CMLL_POOL.map((a, i) => ['CMLL ' + (i + 1), a]) },
      { id: 'lse', name: 'LSE', thumb: 'top', mask: 'll', verify: 'lse', note: 'Last six edges with only M and U moves: 4a orient edges, 4b solve UL/UR, 4c finish the M slice.', groups: [
        { name: '4a · Edge orientation', algs: [['EO: M\' U M', "M' U M"], ['EO: M U M\'', "M U M'"], ['EO: M\' U\' M', "M' U' M"], ['EO: M U\' M\'', "M U' M'"], ['EO 6-flip', "M' U M' U2 M' U M'"], ['EO 2-pair', "M' U2 M' U' M U2 M'"]] },
        { name: '4b · UL / UR', algs: [['Insert pair', "M' U2 M"], ['Insert pair (alt)', "M U2 M'"], ['Swap via M2', "U M2 U'"], ['Swap via M2 (alt)', "U' M2 U"]] },
        { name: '4c · M slice', algs: [['Ua-style', "M2 U M U2 M' U M2"], ['Ub-style', "M2 U' M U2 M' U' M2"], ['H-style', "M2 U M2 U2 M2 U M2"], ['Dots', "M' U2 M2 U2 M'"], ['M2 swap', "U2 M2 U2 M2"]] }] }
    ]
  };
  DB['3x3'] = [cfop, roux];
  DB['mirror'] = [{ id: 'mirrornotes', name: 'Mirror basics', blurb: 'A mirror cube is a 3×3 sorted by shape instead of color. Every 3×3 algorithm works; read pieces by height and alignment.', sets: [
    { id: 'mtricks', name: 'Shape tips', thumb: 'iso', mask: 'll', verify: null, note: 'Centers never move relative to each other. Use these to see how pieces line up by height.', groups: [{ name: 'Look-around', algs: [['Turn top', 'U'], ['Turn right', 'R'], ['Sexy move', "R U R' U'"], ['Rotate whole cube', 'y'], ['Superflip (all edges flipped)', "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2"]] }] }] }, cfop, roux];
  DB['twisty'] = [{ id: 'twisty', name: 'Twisty', blurb: 'Solve it like a 3×3 (the CFOP and Roux tabs work as-is). Two kinds of piece are tricky: side centers are split between two colors, and middle-layer edges show only one color, so they can sit flipped without you seeing it.', sets: [
    { id: 'cparity', variants: ['twist'], name: 'Parity (3 cases)', thumb: 'iso', mask: 'll', verify: null, note: 'Flipped yellow edge: a middle-layer edge went in flipped (it looks the same either way), so one top edge ends up flipped. Center sticking out: a side center is a quarter-turn off. Center flipped: a side center is a half-turn off, so its two colors are swapped. The video methods hold the bad center on top with white facing you; the x … x′ here does that hold for you.', groups: [
      { name: '1 · Flipped yellow edge (OLL parity)', algs: [['Pure edge flip (edge in front)', "R' F R2 F' U' R' F' U2 F U' R2 U2 R2 U2"], ['Video method (edge on the right, then redo OLL)', "R U R' U' R U R' U y' R' U' R U R' U' R"]] },
      { name: '2 · Center sticking out (quarter turn)', algs: [['Video method: (M′ U M U′) ×5', "x (M' U M U')5 x'"], ['Ua perm ×3 (R center)', "(R U' R U R U R U' R' U' R2)3"], ['Ub perm ×3 (R center)', "(R2 U R U R' U' R' U' R' U R')3"]] },
      { name: '3 · Center flipped (half turn)', algs: [['Video method: (R U R′ U) ×5', "x (R U R' U)5 x'"]] },
      { name: 'Two centers at once', algs: [['F & L centers', "(M' U M E) (M' U' M E')"], ['F & B centers', "(M' U M E2) (M' U' M E2)"]] }] },
    { id: 'csafe', name: 'Center-safe LL', thumb: 'top', mask: 'll', verify: 'll', note: 'A 4-look last layer that never turns a side center, so you can finish without a parity fix: orient edges, permute edges, permute corners, orient corners.', groups: [
      { name: '1 · Orient edges', algs: [['Line', "F R U R' U' F'"], ['L shape', "F U R U' R' F'"], ['Dot', "F R U R' U' F' U2 F U R U' R' F'"]] },
      { name: '2 · Permute edges', algs: [['Sune', "R U R' U R U2 R'"], ['Antisune', "R U2 R' U' R U' R'"]] },
      { name: '3 · Permute corners', algs: [['Niklas', "R U' L' U R' U' L"], ['Niklas (mirror)', "L' U R U' L U R'"]] },
      { name: '4 · Orient corners', algs: [['Two corners (×2, U, ×4, U′)', "(R' D' R D)2 U (R' D' R D)4 U'"], ['Two corners (×4, U, ×2, U′)', "(R' D' R D)4 U (R' D' R D)2 U'"], ['Three corners (×2 each)', "(R' D' R D)2 U (R' D' R D)2 U (R' D' R D)2 U2"], ['Three corners (×4 each)', "(R' D' R D)4 U (R' D' R D)4 U (R' D' R D)4 U2"]] }] },
    { id: 'shapemod', variants: ['fisher', 'windmill', 'axis'], name: 'Center twists', thumb: 'iso', mask: 'll', verify: 'centers', note: 'Fisher, Windmill and Axis shapes: every center shows its orientation, so top centers can need a turn too.', groups: [{ name: 'Center twists', algs: [['U center 180°', "(R U R' U)5"], ['U center 180° (alt)', "(U R L U2 R' L')2"], ['U & L centers 90°', "M E M' U M E' M' U'"]] }] }] }, cfop, roux];

  DB['2x2'] = [{ id: 'ortega', name: 'Ortega', blurb: 'Face → OLL → PBL (permute both layers).', sets: [
    { id: 'ooll', name: 'OLL', thumb: 'top', mask: 'oll', verify: 'll', note: 'Orient the top face after building the bottom face.', groups: [{ name: 'Orientation', algs: [['Sune', "R U R' U R U2 R'"], ['Antisune', "R U2 R' U' R U' R'"], ['H', "R2 U2 R U2 R2"], ['Pi', "F R U R' U' R U R' U' F'"], ['U', "F R U R' U' F'"], ['T', "R U R' U' R' F R F'"], ['L', "F R' F' R U R U' R'"]] }] },
    { id: 'pbl', name: 'PBL', thumb: 'iso', mask: 'll', verify: 'pbl', note: 'Permute both layers. Bar = two matching side stickers.', groups: [{ name: 'Permute both layers', algs: [['Top adjacent (T)', "R U R' U' R' F R2 U' R' U' R U R' F'"], ['Top diagonal (Y)', "F R U' R' U' R U R' F' R U R' U' R' F R F'"], ['Bottom adjacent', "x2 R U R' U' R' F R2 U' R' U' R U R' F' x2"], ['Both diagonal', "R2 F2 R2"], ['Both adjacent', "R2 U' B2 U2 R2 U' R2"], ['Top adj / bottom diag', "R U' R F2 R' U R'"], ['Top diag / bottom adj', "R' U R' F2 R F' R"]] }] }] }];

  const parity4 = { id: 'parity', name: 'Parity', thumb: 'top', mask: 'll', verify: 'll', note: 'After reduction the cube solves like a 3×3, except for these. OLL parity: one edge flipped. PLL parity: two edges swapped.', groups: [
    { name: 'OLL parity', algs: [['OLL parity', "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"], ['OLL parity (alt)', "r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2"]] },
    { name: 'PLL parity', algs: [['PLL parity (opposite)', "2R2 U2 2R2 Uw2 2R2 Uw2"], ['PLL parity + T (adjacent)', "R U R' U' R' F R2 U' R' U' R U R' F' 2R2 U2 2R2 Uw2 2R2 Uw2"]] }] };
  const pairing = (wide) => ({ id: 'reduction', name: 'Reduction', thumb: 'iso', mask: 'll', verify: null, note: 'Centers first, then pair edges ("free-slice"), then solve as a 3×3.', groups: [
    { name: 'Edge pairing', algs: [['Flip & pair (right)', `${wide}' R U R' F R' F' R ${wide}`], ['Flip & pair (left)', `${wide} L' U' L F' L F L' ${wide}'`], ['Store & pair', `${wide} R U R' ${wide}'`]] },
    { name: 'Centers', algs: [['Move a center bar', "Rw U Rw'"], ['Swap center bars', "Rw U2 Rw'"], ['Commutator', "[Rw U Rw', F2]"]] }] });
  DB['4x4'] = [{ id: 'yau', name: 'Reduction / Yau', blurb: 'Centers → edge pairing → 3×3 stage with parity.', sets: [pairing('Uw'), parity4] }, cfop];
  DB['5x5'] = [{ id: 'red5', name: 'Reduction', blurb: 'Centers → edges (L2E) → 3×3 stage. No PLL parity, but last-two-edges parity is common.', sets: [pairing('Uw'),
    { id: 'l2e', name: 'Edge parity', thumb: 'top', mask: 'll', verify: 'll', note: 'Last-two-edges cases on 5×5 where one wing pair is flipped.', groups: [{ name: 'Wing parity', algs: [['Flipped wing pair', "3Rw U2 x 3Rw U2 3Rw U2 3Rw' U2 3Lw U2 3Rw' U2 3Rw U2 3Rw' U2 3Rw'"], ['Swap wings', "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2"]] }] }] }, cfop];
  DB['6x6'] = [{ id: 'red6', name: 'Reduction', blurb: 'Centers → edge tripling → 3×3 stage. Both wing orbits can have parity.', sets: [pairing('3Uw'),
    { id: 'parity6', name: 'Parity', thumb: 'top', mask: 'll', verify: 'll', note: 'PLL parity can hit either wing orbit: use the slice that matches (2R for outer wings, 3R for inner) or both.', groups: [
      { name: 'OLL parity', algs: [['OLL parity (3-layer)', "3Rw U2 x 3Rw U2 3Rw U2 3Rw' U2 3Lw U2 3Rw' U2 3Rw U2 3Rw' U2 3Rw'"]] },
      { name: 'PLL parity', algs: [['Outer orbit', "2R2 U2 2R2 3Uw2 2R2 3Uw2"], ['Inner orbit', "3R2 U2 3R2 3Uw2 3R2 3Uw2"], ['Both orbits', "2-3R2 U2 2-3R2 3Uw2 2-3R2 3Uw2"]] }] }] }, cfop];
  const GEN = root.GENALGS || {};
  const G2 = [['S', 'Sune'], ['AS', 'Antisune'], ['H', 'H'], ['Pi', 'Pi'], ['U', 'U'], ['T', 'T'], ['L', 'L'], ['O', 'Corners oriented']];
  const genGroups = (src, pre) => G2.filter(([k]) => src && src[k]).map(([k, nm]) => ({ name: nm, algs: src[k].map((a, i) => [(k === 'O' ? 'O' : nm) + ' ' + (i + 1), a]) }));
  if (GEN.cll) DB['2x2'].push({ id: 'cllEG', name: 'CLL / EG', blurb: 'Solve the whole last layer (CLL) or the whole cube (EG) in one algorithm from a one-face first layer. All algorithms are computer-searched (≤11 moves, R/U/F only) and checked.', sets: [
    { id: 'cll', name: 'CLL', thumb: 'top', mask: 'll', verify: 'll', note: 'First layer solved. Recognise the top by its orientation shape, then by the side stickers. 42 cases.', groups: genGroups(GEN.cll) },
    { id: 'eg1', name: 'EG-1', thumb: 'top', mask: 'll', verify: null, note: 'First face done but its layer has an adjacent swap. Hold the solved bar on the left; the algorithm finishes the whole cube.', groups: genGroups(GEN.eg1) },
    { id: 'eg2', name: 'EG-2', thumb: 'top', mask: 'll', verify: null, note: 'First face done but its layer has a diagonal swap (no bar). The algorithm finishes the whole cube.', groups: genGroups(GEN.eg2) }] });

  DB['mega'] = [{ id: 'mega4lll', name: '4-Look LL', blurb: 'After F2L: orient edges → permute edges → orient corners → permute corners.', sets: [
    { id: 'meo', name: 'Edge orientation', thumb: 'megatop', mask: 'mll', verify: 'll', note: 'Step 1 · make the star: flip edges in pairs until all five show the top color.', groups: [
      { name: 'Edge orientation', algs: [['Two adjacent', "F R U R' U' F'"], ['Two separated', "F U R U' R' F'"], ['Four', "F R U R' U' R U R' U' F'"], ['Four (alt)', "F U R U' R' U R U' R' F'"]] }] },
    { id: 'mep', name: 'Edge permutation', thumb: 'megatop', mask: 'll', verify: 'll', note: 'Step 2 · every edge-permutation case (corners may move; they are fixed in steps 3–4). Computer-searched R/U algorithms.', groups: (GEN.mep || []).concat([{ name: 'Alternates', algs: [['Sune', "R U R' U R U2' R'"], ['Antisune', "R U2 R' U' R U' R'"], ['Edge 3-cycle (double Sune)', "R U R' U R U2' R' U2 R U R' U R U2' R'"]] }]) },
    { id: 'mco', name: 'Corner orientation', thumb: 'megatop', mask: 'mll', verify: 'll', note: 'Step 3 · all 16 orientation cases, edges stay solved. Grouped by how many corners already show the top color.', groups: GEN.mco || [] },
    { id: 'mcp', name: 'Corner permutation', thumb: 'megatop', mask: 'll', verify: 'll', note: 'Step 4 · all corner-permutation cases with edges solved, including whole-layer rotations of the corners.', groups: (GEN.mcp || []).concat([{ name: 'Commutators (any 3-cycle)', algs: [['Corner 3-cycle', "R' DR' R U R' DR R U2' R' DR' R U R' DR R"], ['Corner 3-cycle (inverse)', "R' DR' R U' R' DR R U2 R' DR' R U' R' DR R"], ['Wide 3-cycle', "R' DR' R U2 R' DR R U' R' DR' R U' R' DR R"]] }]) },
    { id: 'mscr', name: 'Moves', thumb: 'iso', mask: 'll', verify: null, note: 'Face turns are 72°. ++ and -- are the 144° wide moves used in WCA scrambles.', groups: [{ name: 'Notation demo', algs: [['U', 'U'], ['U2 (144°)', 'U2'], ['R++', 'R++'], ['D--', 'D--'], ['Rotate', 'y']] }] }] }];

  const ELEMENTS = [
    { name: 'Sexy', seq: "R U R' U'".split(' '), kind: 'nxn' }, { name: 'Reverse sexy', seq: "U R U' R'".split(' '), kind: 'nxn' },
    { name: 'Sledgehammer', seq: "R' F R F'".split(' '), kind: 'nxn' }, { name: 'Hedgeslammer', seq: "F R' F' R".split(' '), kind: 'nxn' },
    { name: 'Sune', seq: "R U R' U R U2 R'".split(' '), kind: 'nxn' }, { name: 'Antisune', seq: "R U2 R' U' R U' R'".split(' '), kind: 'nxn' },
    { name: 'Mega sexy', seq: "R U R' U'".split(' '), kind: 'mega' }, { name: 'Twist trigger', seq: "R' DR' R DR".split(' '), kind: 'mega' }
  ];

  root.ALGDB = DB; root.DEFAULT_ELEMENTS = ELEMENTS;
  if (typeof module !== 'undefined') module.exports = { ALGDB: DB, DEFAULT_ELEMENTS: ELEMENTS };
})(typeof window !== 'undefined' ? window : globalThis);
