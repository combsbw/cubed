/* CubeForge core: puzzle geometry, notation, move logic, thumbnails, verification. No DOM / no three.js. */
(function (root) {
  'use strict';
  const Core = {};
  const EPS = 1e-6;
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function mmul(a, b) { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; }
  function mvec(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
  function mT(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
  function rotMat(axis, ang) {
    const [x, y, z] = norm(axis), c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  }
  const mdist = (a, b) => { let s = 0; for (let i = 0; i < 9; i++) s += (a[i] - b[i]) ** 2; return s; };
  const isI = (m, tol = 1e-4) => mdist(m, I3) < tol;
  Object.assign(Core, { dot, sub, add, mul, cross, norm, mmul, mvec, mT, rotMat, I3 });

  function closeGroup(gens) {
    const out = [I3.slice()];
    for (let i = 0; i < out.length; i++) for (const g of gens) {
      const m = mmul(g, out[i]);
      if (!out.some(o => mdist(o, m) < 1e-6)) out.push(m);
      if (out.length > 200) throw new Error('group too big');
    }
    return out;
  }

  /* ---------- convex polyhedron from half-spaces n.x <= d ---------- */
  function solve3(a, b, c, da, db, dc) {
    const det = dot(a, cross(b, c));
    if (Math.abs(det) < 1e-9) return null;
    const r = add(add(mul(cross(b, c), da), mul(cross(c, a), db)), mul(cross(a, b), dc));
    return mul(r, 1 / det);
  }
  function polyFromPlanes(planes) {
    const pts = [], P = planes.length;
    for (let i = 0; i < P; i++) for (let j = i + 1; j < P; j++) for (let k = j + 1; k < P; k++) {
      const p = solve3(planes[i].n, planes[j].n, planes[k].n, planes[i].d, planes[j].d, planes[k].d);
      if (!p) continue;
      let ok = true;
      for (let q = 0; q < P; q++) if (dot(planes[q].n, p) > planes[q].d + 1e-7) { ok = false; break; }
      if (ok && !pts.some(o => len(sub(o, p)) < 1e-6)) pts.push(p);
    }
    if (pts.length < 4) return null;
    const faces = [];
    planes.forEach((pl, pi) => {
      const on = pts.filter(p => Math.abs(dot(pl.n, p) - pl.d) < 1e-6);
      if (on.length < 3) return;
      const c = mul(on.reduce(add, [0, 0, 0]), 1 / on.length);
      const u = norm(sub(on[0], c)), w = cross(pl.n, u);
      on.sort((p, q) => Math.atan2(dot(sub(p, c), w), dot(sub(p, c), u)) - Math.atan2(dot(sub(q, c), w), dot(sub(q, c), u)));
      // area check
      let area = 0; for (let i = 1; i + 1 < on.length; i++) area += len(cross(sub(on[i], on[0]), sub(on[i + 1], on[0])));
      if (area < 1e-6) return;
      faces.push({ tag: pl.tag, n: pl.n.slice(), poly: on, c, area });
    });
    const centroid = mul(pts.reduce(add, [0, 0, 0]), 1 / pts.length);
    return { pts, faces, centroid };
  }
  Core.polyFromPlanes = polyFromPlanes;

  /* ---------- color schemes ---------- */
  Core.CUBE_COLORS = {
    yellowTop: { U: '#ffd500', D: '#ffffff', F: '#009b48', B: '#0046ad', R: '#ff5800', L: '#b71234' },
    whiteTop: { U: '#ffffff', D: '#ffd500', F: '#009b48', B: '#0046ad', R: '#b71234', L: '#ff5800' }
  };
  Core.MEGA_COLORS = { U: '#ffffff', F: '#00a651', R: '#e4002b', BR: '#0057b8', BL: '#ffd100', L: '#7d3f98', D: '#8d9293', B: '#7fc8f8', DR: '#f49ac1', DBR: '#9be15d', DBL: '#ff8200', DL: '#efe2c0' };
  Core.GREY = '#4a5060';

  /* ---------- puzzle definitions ---------- */
  const FACE_AXIS = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };
  Core.FACE_AXIS = FACE_AXIS;
  let CUBE_GROUP = null;
  function cubeGroup() { if (!CUBE_GROUP) CUBE_GROUP = closeGroup([rotMat([1, 0, 0], Math.PI / 2).map(Math.round), rotMat([0, 1, 0], Math.PI / 2).map(Math.round)]); return CUBE_GROUP; }

  function quatFromEulerMat(ax, ay, az) { return mmul(rotMat([0, 1, 0], ay), mmul(rotMat([1, 0, 0], ax), rotMat([0, 0, 1], az))); }

  function buildCubeLike(def) {
    const N = def.n, pieces = [];
    let outer;
    if (def.shape === 'mirror') {
      const b = def.bounds; // [xmin,xmax,ymin,ymax,zmin,zmax]
      outer = [
        { n: [1, 0, 0], d: b[1], tag: 'R' }, { n: [-1, 0, 0], d: -b[0], tag: 'L' },
        { n: [0, 1, 0], d: b[3], tag: 'U' }, { n: [0, -1, 0], d: -b[2], tag: 'D' },
        { n: [0, 0, 1], d: b[5], tag: 'F' }, { n: [0, 0, -1], d: -b[4], tag: 'B' }];
    } else if (def.shape === 'twisty') {
      const M = quatFromEulerMat(...def.euler.map(a => a * Math.PI / 180));
      const h = def.side / 2;
      outer = Object.entries(FACE_AXIS).map(([k, a]) => ({ n: mvec(M, a), d: h, tag: k }));
    } else {
      outer = Object.entries(FACE_AXIS).map(([k, a]) => ({ n: a, d: N / 2, tag: k }));
    }
    const plain = !def.shape;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const idx = [i, j, k], p = idx.map(t => 2 * t - (N - 1));
      if (plain && !idx.some(t => t === 0 || t === N - 1)) continue;
      const planes = outer.slice();
      for (let a = 0; a < 3; a++) {
        const e = [0, 0, 0]; e[a] = 1;
        const lo = p[a] / 2 - 0.5, hi = p[a] / 2 + 0.5;
        if (idx[a] > 0) planes.push({ n: mul(e, -1), d: -lo, tag: 'cut' });
        if (idx[a] < N - 1) planes.push({ n: e, d: hi, tag: 'cut' });
      }
      const poly = polyFromPlanes(planes);
      if (!poly) continue;
      const stickers = poly.faces.filter(f => f.tag !== 'cut');
      if (!stickers.length) continue;
      const ext = idx.filter(t => t === 0 || t === N - 1).length;
      pieces.push({ id: pieces.length, home: p, R: I3.slice(), poly, stickers, kind: ext === 3 ? 'corner' : ext === 2 ? 'edge' : 'center', colors: null });
    }
    return pieces;
  }

  // Megaminx
  const MEGA = (() => {
    const tilt = Math.atan(2); // 63.43 deg
    const up = ['F', 'R', 'BR', 'BL', 'L'];
    const lowNames = { F: 'B', R: 'DBL', BR: 'DL', BL: 'DR', L: 'DBR' };
    const faces = [{ name: 'U', n: [0, 1, 0] }];
    up.forEach((nm, i) => { const th = i * 72 * Math.PI / 180; faces.push({ name: nm, n: [Math.sin(tilt) * Math.sin(th), Math.cos(tilt), Math.sin(tilt) * Math.cos(th)] }); });
    up.forEach(nm => { const f = faces.find(x => x.name === nm); faces.push({ name: lowNames[nm], n: mul(f.n, -1) }); });
    faces.push({ name: 'D', n: [0, -1, 0] });
    const idx = {}; faces.forEach((f, i) => idx[f.name] = i);
    return { faces, idx };
  })();
  Core.MEGA = MEGA;
  let MEGA_GROUP = null;
  function megaGroup() { if (!MEGA_GROUP) MEGA_GROUP = closeGroup([rotMat(MEGA.faces[0].n, 2 * Math.PI / 5), rotMat(MEGA.faces[1].n, 2 * Math.PI / 5)]); return MEGA_GROUP; }

  function buildMega(def) {
    const F = MEGA.faces, d = def.cut, pieces = [];
    const adj = (a, b) => Math.abs(dot(F[a].n, F[b].n) - 1 / Math.sqrt(5)) < 1e-6;
    const sets = [];
    for (let a = 0; a < 12; a++) sets.push([a]);
    for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) if (adj(a, b)) sets.push([a, b]);
    for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) if (adj(a, b) && adj(b, c) && adj(a, c)) sets.push([a, b, c]);
    for (const S of sets) {
      const planes = F.map(f => ({ n: f.n, d: 1, tag: f.name }));
      F.forEach((f, i) => { if (S.includes(i)) planes.push({ n: mul(f.n, -1), d: -d, tag: 'cut' }); else planes.push({ n: f.n, d: d, tag: 'cut' }); });
      const poly = polyFromPlanes(planes);
      if (!poly) continue;
      const stickers = poly.faces.filter(f => f.tag !== 'cut');
      pieces.push({ id: pieces.length, home: poly.centroid, faceSet: S, R: I3.slice(), poly, stickers, kind: S.length === 1 ? 'center' : S.length === 2 ? 'edge' : 'corner', colors: null });
    }
    return pieces;
  }

  Core.PUZZLES = {
    '2x2': { key: '2x2', name: '2×2', type: 'nxn', n: 2 },
    '3x3': { key: '3x3', name: '3×3', type: 'nxn', n: 3 },
    '4x4': { key: '4x4', name: '4×4', type: 'nxn', n: 4 },
    '5x5': { key: '5x5', name: '5×5', type: 'nxn', n: 5 },
    '6x6': { key: '6x6', name: '6×6', type: 'nxn', n: 6 },
    mega: { key: 'mega', name: 'Megaminx', type: 'mega', cut: 0.72 },
    mirror: { key: 'mirror', name: 'Mirror', type: 'nxn', n: 3, shape: 'mirror', bounds: [-1.1, 1.9, -1.8, 1.2, -1.35, 1.65] },
    twisty: { key: 'twisty', name: 'Twisty 3×3', type: 'nxn', n: 3, shape: 'twisty', variant: 'twist' }
  };
  Core.TWISTY_VARIANTS = {
    twist: { name: 'Twisty', twist: 90 },
    fisher: { name: 'Fisher', euler: [0, 45, 0], side: 3.0 },
    windmill: { name: 'Windmill', euler: [0, 26.565, 0], side: 3.0 },
    axis: { name: 'Axis', euler: [35.264, 45, 0], side: 3.2 }
  };

  /* ---------- Twisty 3x3: cube twisted about the vertical axis (curved sides) ---------- */
  function clipPoly(poly, n, d) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], da = dot(n, a) - d, db = dot(n, b) - d;
      if (da <= 0) out.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) out.push(add(a, mul(sub(b, a), da / (da - db))));
    }
    return out;
  }
  function clipBox(poly, B) {
    const P = [[[-1, 0, 0], -B[0]], [[1, 0, 0], B[1]], [[0, -1, 0], -B[2]], [[0, 1, 0], B[3]], [[0, 0, -1], -B[4]], [[0, 0, 1], B[5]]];
    for (const [n, d] of P) { poly = clipPoly(poly, n, d); if (poly.length < 3) return null; }
    return poly;
  }
  const fan = poly => { const t = []; for (let i = 1; i + 1 < poly.length; i++) t.push([poly[0], poly[i], poly[i + 1]]); return t; };
  const triN = t => cross(sub(t[1], t[0]), sub(t[2], t[0]));
  function buildTwist(def) {
    const H = 1.5, h = 1.5, T = def.twist * Math.PI / 180, th = y => ((y - H) / (2 * H)) * T, NS = 22, m = 0.075;
    const rotXZ = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
    const sides = [['R', 0], ['F', 90], ['L', 180], ['B', 270]];
    const sideTris = (s0, s1, y0, y1) => {
      const out = [];
      sides.forEach(([tag, deg]) => {
        const f = deg * Math.PI / 180, nx = Math.cos(f), nz = Math.sin(f), tx = -Math.sin(f), tz = Math.cos(f);
        const P = (s, y) => { const [X, Z] = rotXZ(h * nx + s * tx, h * nz + s * tz, th(y)); return [X, y, Z]; };
        const tris = [];
        for (let i = 0; i < NS; i++) for (let j = 0; j < NS; j++) {
          const sa = s0 + (s1 - s0) * i / NS, sb = s0 + (s1 - s0) * (i + 1) / NS, ya = y0 + (y1 - y0) * j / NS, yb = y0 + (y1 - y0) * (j + 1) / NS;
          const a = P(sa, ya), b = P(sb, ya), c = P(sb, yb), d = P(sa, yb);
          for (const t of [[a, b, c], [a, c, d]]) { const mid = mul(add(add(t[0], t[1]), t[2]), 1 / 3); if (dot(triN(t), [mid[0], 0, mid[2]]) < 0) t.reverse(); tris.push(t); }
        }
        out.push({ tag, tris });
      });
      return out;
    };
    const full = sideTris(-h, h, -H, H), inset = sideTris(-h + m, h - m, -H + m, H - m);
    const square = (y, hh) => [[hh, hh], [-hh, hh], [-hh, -hh], [hh, -hh]].map(([x, z]) => { const [X, Z] = rotXZ(x, z, th(y)); return [X, y, Z]; });
    const zInterval = (c, y, swap, lo, hi) => { // points on plane (x=c) [or z=c if swap] inside the twisted square at height y
      const t = th(y), C = Math.cos(t), S = Math.sin(t); let a1, b1, a2, b2;
      if (!swap) { a1 = S; b1 = c * C; a2 = C; b2 = -c * S; } else { a1 = C; b1 = c * S; a2 = -S; b2 = c * C; }
      let L = lo, Hh = hi;
      for (const [a, b] of [[a1, b1], [a2, b2]]) {
        if (Math.abs(a) < 1e-9) { if (Math.abs(b) > h) return null; continue; }
        let u = (-h - b) / a, v = (h - b) / a; if (u > v) [u, v] = [v, u]; L = Math.max(L, u); Hh = Math.min(Hh, v);
      }
      return L < Hh - 1e-9 ? [L, Hh] : null;
    };
    const pieces = [], BIG = 4;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
      const idx = [i, j, k], p = idx.map(t => 2 * t - 2);
      const B = [], Bs = [];
      idx.forEach((t, a) => { B.push(t === 0 ? -BIG : p[a] / 2 - 0.5, t === 2 ? BIG : p[a] / 2 + 0.5); Bs.push(t === 0 ? -BIG : p[a] / 2 - 0.5 + m, t === 2 ? BIG : p[a] / 2 + 0.5 - m); });
      const stickers = [], body = [];
      const addSurf = (tag, srcFull, srcIns, normalHint) => {
        const st = [];
        for (const t of srcFull) { const c = clipBox(t, B); if (c) body.push(...fan(c)); }
        for (const t of srcIns) { const c = clipBox(t, Bs); if (c) st.push(...fan(c)); }
        if (!st.length) return;
        let n = [0, 0, 0], cen = [0, 0, 0], area = 0;
        st.forEach(t => { const nn = triN(t), A = len(nn) / 2; n = add(n, nn); cen = add(cen, mul(add(add(t[0], t[1]), t[2]), A / 3)); area += A; });
        if (area < 0.01) return;
        stickers.push({ tag, tris: st, n: normalHint || norm(n), c: mul(cen, 1 / area) });
      };
      full.forEach((sf, si) => addSurf(sf.tag, sf.tris, inset[si].tris));
      if (j === 2) addSurf('U', fan(square(H, h).reverse()), fan(square(H, h - m).reverse()), [0, 1, 0]);
      if (j === 0) addSurf('D', fan(square(-H, h)), fan(square(-H, h - m)), [0, -1, 0]);
      if (!stickers.length) continue;
      // internal cut faces
      idx.forEach((t, a) => {
        for (const side of [0, 1]) {
          if ((side === 0 && t === 0) || (side === 1 && t === 2)) continue;
          const c = side ? p[a] / 2 + 0.5 : p[a] / 2 - 0.5;
          if (a === 1) { const poly = clipBox(square(c, h), [B[0], B[1], c - 1, c + 1, B[4], B[5]]); if (poly) body.push(...fan(poly)); continue; }
          const ylo = Math.max(B[2], -H), yhi = Math.min(B[3], H), other = a === 0 ? 2 : 0;
          let prev = null;
          for (let s = 0; s <= NS; s++) {
            const y = ylo + (yhi - ylo) * s / NS, iv = zInterval(c, y, a === 2, B[other * 2], B[other * 2 + 1]);
            const P = (y, w) => a === 0 ? [c, y, w] : [w, y, c];
            if (iv && prev) { const q = [P(prev[0], prev[1][0]), P(prev[0], prev[1][1]), P(y, iv[1]), P(y, iv[0])]; body.push(...fan(q)); }
            prev = iv ? [y, iv] : null;
          }
        }
      });
      let cen = [0, 0, 0], cnt = 0; body.forEach(t => t.forEach(v => { cen = add(cen, v); cnt++; }));
      const ext = idx.filter(t => t === 0 || t === 2).length;
      pieces.push({ id: pieces.length, home: p, R: I3.slice(), tris: body, poly: { centroid: mul(cen, 1 / cnt) }, stickers, kind: ext === 3 ? 'corner' : ext === 2 ? 'edge' : 'center', colors: null });
    }
    return pieces;
  }

  /* ---------- notation ---------- */
  // move object: {base, amt, ...}. nxn: {face, lo, hi}; mega: {face, poch}
  const NXN_RE = /(\d+(?:-\d+)?)?([URFDLBurfdlbxyzMES])(w)?(\d*)('?)/y;
  const MEGA_RE = /(DBR|DBL|DR|DL|BR|BL|U|D|F|R|L|B|y)(\+\+|--|2'|2|')?/y;

  function nxnMove(N, prefix, letter, w, num, prime) {
    let amt = num ? parseInt(num, 10) : 1; if (prime) amt = -amt;
    let face, lo = 1, hi = 1, base;
    if ('xyz'.includes(letter)) { face = { x: 'R', y: 'U', z: 'F' }[letter]; lo = 1; hi = N; base = letter; }
    else if ('MES'.includes(letter)) { face = { M: 'L', E: 'D', S: 'F' }[letter]; lo = 2; hi = N - 1; base = letter; if (N < 3) return { err: 'slice move on 2×2' }; }
    else if (letter === letter.toLowerCase()) {
      face = letter.toUpperCase(); lo = 1; hi = prefix ? parseInt(prefix, 10) : 2; base = (prefix || '') + letter;
    } else {
      face = letter;
      if (w) { lo = 1; hi = prefix ? parseInt(prefix, 10) : 2; base = (prefix || '') + letter + 'w'; }
      else if (prefix) {
        if (prefix.includes('-')) { const [a, b] = prefix.split('-').map(Number); lo = a; hi = b; }
        else { lo = hi = parseInt(prefix, 10); }
        base = prefix + letter;
      } else base = letter;
    }
    if (hi > N || lo < 1 || lo > hi) return { err: `layer out of range in ${base}` };
    return { base, amt, face, lo, hi };
  }

  function tokenize(text, type, N) {
    const s = text.replace(/\/\/[^\n]*/g, ' ').replace(/[’‘`´]/g, "'");
    const toks = []; let i = 0;
    const re = type === 'mega' ? MEGA_RE : NXN_RE;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if ('()[],:'.includes(ch)) {
        if (ch === ')') { const m = /^\)\s*[x*]?(\d+)('?)/.exec(s.slice(i)); if (m) { toks.push({ t: ')', rep: +m[1], inv: !!m[2] }); i += m[0].length; continue; } const m2 = /^\)'/.exec(s.slice(i)); if (m2) { toks.push({ t: ')', rep: 1, inv: true }); i += 2; continue; } }
        toks.push({ t: ch }); i++; continue;
      }
      re.lastIndex = i;
      const m = re.exec(s);
      if (!m || m[0].length === 0) return { err: `Unrecognised "${s.slice(i, i + 6).trim()}" at ${i + 1}` };
      let mv;
      if (type === 'mega') {
        const f = m[1], suf = m[2] || '';
        if (suf === '++' || suf === '--') { if (f !== 'R' && f !== 'D') return { err: `${f}${suf}: only R/D take ++/--` }; mv = { base: f, poch: true, amt: suf === '++' ? 2 : -2, face: f }; }
        else { const amt = suf === "2'" ? -2 : suf === '2' ? 2 : suf === "'" ? -1 : 1; mv = { base: f, amt, face: f }; }
      } else {
        mv = nxnMove(N, m[1], m[2], m[3], m[4], m[5]);
        if (mv.err) return { err: mv.err };
      }
      toks.push({ t: 'm', mv }); i = re.lastIndex;
    }
    return { toks };
  }

  const invMove = m => Object.assign({}, m, { amt: -m.amt });
  const invSeq = seq => seq.slice().reverse().map(invMove);
  Core.invMove = invMove; Core.invSeq = invSeq;

  function parseToks(toks) {
    let p = 0;
    function seq(stop) {
      const out = [];
      while (p < toks.length && !stop.includes(toks[p].t)) {
        const tk = toks[p];
        if (tk.t === 'm') { out.push(tk.mv); p++; }
        else if (tk.t === '(') {
          p++; const inner = seq([')']);
          if (toks[p]?.t !== ')') throw new Error('Missing )');
          const rep = toks[p].rep || 1, inv = toks[p].inv; p++;
          const body = inv ? invSeq(inner) : inner;
          for (let r = 0; r < rep; r++) out.push(...body);
        } else if (tk.t === '[') {
          p++; const A = seq([',', ':', ']']);
          const sep = toks[p]?.t;
          if (sep === ']') { p++; out.push(...A); continue; }
          if (sep !== ',' && sep !== ':') throw new Error('Bad bracket');
          p++; const B = seq([']']);
          if (toks[p]?.t !== ']') throw new Error('Missing ]');
          p++;
          if (sep === ',') out.push(...A, ...B, ...invSeq(A), ...invSeq(B)); else out.push(...A, ...B, ...invSeq(A));
        } else throw new Error(`Unexpected "${tk.t}"`);
      }
      return out;
    }
    const r = seq([]);
    if (p < toks.length) throw new Error(`Unexpected "${toks[p].t}"`);
    return r;
  }

  // macros: {Name} -> element sequence
  Core.expandMacros = function (text, elements) {
    let err = null;
    const out = text.replace(/\{([^}]+)\}/g, (all, name) => {
      const el = (elements || []).find(e => e.name.toLowerCase() === name.trim().toLowerCase());
      if (!el) { err = `Unknown element {${name}}`; return ' '; }
      return ' (' + el.seq.join(' ') + ') ';
    });
    return { text: out, err };
  };

  function fmtMove(m, type) {
    if (type === 'mega') {
      if (m.poch) return m.base + (m.amt > 0 ? '++' : '--');
      const a = Math.abs(m.amt); return m.base + (a === 1 ? '' : a) + (m.amt < 0 ? "'" : '');
    }
    const a = Math.abs(m.amt); return m.base + (a === 1 ? '' : a) + (m.amt < 0 ? "'" : '');
  }
  function canon(m, type) {
    if (type === 'mega') {
      if (m.poch) return fmtMove(m, type);
      let a = ((m.amt % 5) + 5) % 5; if (a === 0) return null; if (a > 2) a -= 5;
      return fmtMove(Object.assign({}, m, { amt: a }), type);
    }
    let a = ((m.amt % 4) + 4) % 4; if (a === 0) return null; if (a === 3) a = -1;
    return fmtMove(Object.assign({}, m, { amt: a }), type);
  }
  Core.fmtMove = fmtMove; Core.canon = canon;

  /* ---------- Puzzle ---------- */
  class Puzzle {
    constructor(defKey, opts = {}) {
      const base = Core.PUZZLES[defKey];
      this.def = Object.assign({}, base);
      if (this.def.shape === 'twisty') Object.assign(this.def, Core.TWISTY_VARIANTS[opts.variant || this.def.variant]);
      this.type = this.def.type;
      this.N = this.def.n || 0;
      this.pieces = this.type === 'mega' ? buildMega(this.def) : this.def.twist ? buildTwist(this.def) : buildCubeLike(this.def);
      this.group = this.type === 'mega' ? megaGroup() : cubeGroup();
      // rotations that map the outer shape onto itself (decides whether a turned centre looks different)
      if (this.def.twist) this.sym = closeGroup([rotMat([0, 1, 0], Math.PI / 2).map(Math.round), rotMat([1, 0, 0], Math.PI).map(Math.round)]);
      else if (this.def.shape === 'twisty') { const M = quatFromEulerMat(...this.def.euler.map(a => a * Math.PI / 180)); const ns = Object.values(FACE_AXIS).map(a => mvec(M, a)); this.sym = this.group.filter(g => ns.every(n => ns.some(q => len(sub(mvec(g, n), q)) < 1e-6))); }
      else this.sym = null;
      this.size = this.type === 'mega' ? 2.6 : (this.def.shape ? 3.4 : this.N);
    }
    reset() { this.pieces.forEach(p => { p.R = I3.slice(); p.colors = null; }); }
    snapshot() { return { R: this.pieces.map(p => p.R.slice()), C: this.pieces.map(p => p.colors ? p.colors.slice() : null) }; }
    restore(s) { if (!s || s.R.length !== this.pieces.length) return false; this.pieces.forEach((p, i) => { p.R = s.R[i].slice(); p.colors = s.C && s.C[i] ? s.C[i].slice() : null; }); return true; }
    parse(text, elements) {
      const ex = Core.expandMacros(text || '', elements);
      if (ex.err) return { err: ex.err, moves: [] };
      const tk = tokenize(ex.text, this.type, this.N);
      if (tk.err) return { err: tk.err, moves: [] };
      try { return { moves: parseToks(tk.toks) }; } catch (e) { return { err: e.message, moves: [] }; }
    }
    fmt(m) { return fmtMove(m, this.type); }
    canon(m) { return canon(m, this.type); }
    curFaces(p) { // megaminx: current face indices of piece
      return p.faceSet.map(f => { const v = mvec(p.R, MEGA.faces[f].n); let best = 0, bd = -2; MEGA.faces.forEach((g, i) => { const d = dot(g.n, v); if (d > bd) { bd = d; best = i; } }); return best; });
    }
    spec(m) {
      if (this.type === 'mega') {
        if (m.base === 'y') { return { axis: MEGA.faces[0].n, angle: -m.amt * 2 * Math.PI / 5, test: () => true }; }
        const fi = MEGA.idx[m.face], n = MEGA.faces[fi].n;
        if (m.poch) {
          const fixed = m.face === 'D' ? MEGA.idx.U : MEGA.idx.DBL;
          return { axis: n, angle: -m.amt * 2 * Math.PI / 5, test: p => !this.curFaces(p).includes(fixed) };
        }
        return { axis: n, angle: -m.amt * 2 * Math.PI / 5, test: p => this.curFaces(p).includes(fi) };
      }
      const N = this.N, ax = FACE_AXIS[m.face];
      return {
        axis: ax, angle: -m.amt * Math.PI / 2,
        test: p => { const c = dot(mvec(p.R, p.home), ax); const depth = Math.round(((N - 1) - c) / 2 + 1); return depth >= m.lo && depth <= m.hi; }
      };
    }
    snap(M) {
      if (this.type !== 'mega') return M.map(v => Math.round(v));
      let best = null, bd = 1e9; for (const g of this.group) { const d = mdist(g, M); if (d < bd) { bd = d; best = g; } }
      return best.slice();
    }
    apply(m) {
      const sp = this.spec(m), rot = rotMat(sp.axis, sp.angle);
      const sel = this.pieces.filter(sp.test);
      sel.forEach(p => { p.R = this.snap(mmul(rot, p.R)); });
      return sel;
    }
    applySeq(seq) { seq.forEach(m => this.apply(m)); }
    isSolved() {
      if (this.type === 'nxn' && !this.def.shape) return faceletSolved(this);
      return !!this.frame().all;
    }
    // does piece p look solved when its rotation relative to the puzzle frame is rel?
    pieceOk(p, rel) {
      if (isI(rel)) return true;
      if (len(sub(mvec(rel, p.home), p.home)) > 1e-4) return false;
      if (!this.sym) return p.kind === 'center';
      if (!this.sym.some(g => mdist(g, rel) < 1e-4)) return false;
      // shape matches: every sticker must also land where a sticker of the same colour sits
      return p.stickers.every((s, si) => { const c = mvec(rel, s.c); return p.stickers.some((s2, sj) => len(sub(s2.c, c)) < 1e-3 && this.stickerColorKey(p, sj) === this.stickerColorKey(p, si)); });
    }
    // best whole-puzzle orientation explaining the state
    frame() {
      let best = null, cnt = -1;
      for (const g of this.group) { const gT = mT(g); let c = 0; for (const p of this.pieces) if (this.pieceOk(p, mmul(gT, p.R))) c++; if (c > cnt) { cnt = c; best = g; } }
      return { Q: best, all: cnt === this.pieces.length };
    }
    // side/any centres whose visible orientation is wrong while everything else is solved
    centerReport() {
      const { Q } = this.frame(), QT = mT(Q); const off = [], hidden = [];
      const nameOf = h => (h[1] > 0 ? 'U' : h[1] < 0 ? 'D' : '') + (h[2] > 0 ? 'F' : h[2] < 0 ? 'B' : '') + (h[0] > 0 ? 'R' : h[0] < 0 ? 'L' : '');
      let others = true;
      for (const p of this.pieces) {
        const r = mmul(QT, p.R);
        if (p.kind === 'center' && p.stickers.length && len(sub(mvec(r, p.home), p.home)) < 1e-4) {
          if (!this.pieceOk(p, r)) {
            const face = Object.keys(FACE_AXIS).find(k => len(sub(norm(p.home), FACE_AXIS[k])) < 1e-6) || p.stickers[0].tag;
            const half = Math.abs((r[0] + r[4] + r[8] - 1) / 2 + 1) < 1e-4;
            off.push(face + (half ? ' ½' : ' ¼'));
          }
        }
        else if (!this.pieceOk(p, r)) others = false;
        else if (p.kind === 'edge' && !isI(r)) hidden.push(nameOf(p.home));
      }
      return { others, off, hidden };
    }
    stickerColorKey(p, si) { return (p.colors && p.colors[si]) || p.stickers[si].tag; }
    curPos(p) { return mvec(p.R, this.type === 'mega' ? p.home : p.home); }
  }
  Core.Puzzle = Puzzle;

  /* ---------- masks for thumbnails ---------- */
  Core.maskFn = function (puz, mask) {
    const N = puz.N, top = N - 1;
    if (mask === 'oll') return (p, si, key) => key === 'U' ? 'U' : 'X';
    if (mask === 'cmll') return (p, si, key) => (p.kind === 'corner' || (p.kind === 'center' && p.stickers.length === 1 && key !== 'U')) ? key : (p.home[1] === top ? 'X' : key);
    if (mask === 'f2l') return (p, si, key) => {
      const h = p.home;
      if (p.kind === 'center' && p.stickers.length === 1) return key;
      if (h[1] === -top && p.kind === 'edge' && (Math.abs(h[0]) === top) + (Math.abs(h[2]) === top) === 1) return key; // cross
      if (h[0] === top && h[2] === top && h[1] <= 0) return key; // FR slot pieces
      return 'X';
    };
    if (mask === 'mll') return (p, si, key) => key === 'U' ? 'U' : 'X';
    return (p, si, key) => key;
  };

  /* ---------- SVG thumbnails ---------- */
  function colorOf(puz, key, scheme) {
    if (key === 'X') return Core.GREY;
    if (puz.type === 'mega') return Core.MEGA_COLORS[key] || '#888';
    if (puz.def.shape === 'mirror' && scheme === 'mirror') return '#c9ced6';
    return (Core.CUBE_COLORS[scheme] || Core.CUBE_COLORS.yellowTop)[key] || '#888';
  }
  Core.colorOf = colorOf;

  Core.svgTopNxN = function (puz, mask, scheme) {
    const N = puz.N, top = N - 1, cell = 20, strip = 7, gap = 1.6;
    const off = strip + 3, W = off * 2 + N * cell;
    const mf = Core.maskFn(puz, mask);
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}">`;
    for (const p of puz.pieces) {
      const pos = mvec(p.R, p.home);
      if (Math.round(pos[1]) !== top) continue;
      const col = Math.round((pos[0] + top) / 2), row = Math.round((pos[2] + top) / 2);
      p.stickers.forEach((s, si) => {
        const nrm = mvec(p.R, s.n).map(Math.round);
        const key = mf(p, si, puz.stickerColorKey(p, si));
        const fill = colorOf(puz, key, scheme);
        let x, y, w, h;
        if (nrm[1] === 1) { x = off + col * cell; y = off + row * cell; w = h = cell; }
        else if (nrm[2] === 1) { x = off + col * cell; y = off + N * cell + 1.5; w = cell; h = strip; }
        else if (nrm[2] === -1) { x = off + col * cell; y = 1.5; w = cell; h = strip; }
        else if (nrm[0] === 1) { x = off + N * cell + 1.5; y = off + row * cell; w = strip; h = cell; }
        else if (nrm[0] === -1) { x = 1.5; y = off + row * cell; w = strip; h = cell; }
        else return;
        out += `<rect x="${(x + gap / 2).toFixed(1)}" y="${(y + gap / 2).toFixed(1)}" width="${(w - gap).toFixed(1)}" height="${(h - gap).toFixed(1)}" rx="2.2" fill="${fill}"/>`;
      });
    }
    return out + '</svg>';
  };

  Core.svgProject = function (puz, dir, mask, scheme, upHint) {
    const d = norm(dir), upv = upHint || [0, 1, 0];
    let ux = norm(cross(upv, d)); if (len(cross(upv, d)) < 1e-6) ux = [1, 0, 0];
    const uy = cross(d, ux);
    const mf = Core.maskFn(puz, mask);
    const polys = [];
    for (const p of puz.pieces) {
      p.stickers.forEach((s, si) => {
        const n = mvec(p.R, s.n); if (dot(n, d) < 0.08) return;
        const c = mvec(p.R, s.c);
        const fill = colorOf(puz, mf(p, si, puz.stickerColorKey(p, si)), scheme);
        if (s.tris) {
          const tris = s.tris.filter(t => dot(mvec(p.R, triN(t)), d) > 0).map(t => t.map(v => { const w = mvec(p.R, v); return [dot(w, ux), -dot(w, uy)]; }));
          if (tris.length) polys.push({ z: dot(c, d), tris, pts: tris.flat(), fill, shade: dot(n, d) });
          return;
        }
        const pts = s.poly.map(v => { const w = mvec(p.R, add(mul(sub(v, s.c), 0.9), s.c)); return [dot(w, ux), -dot(w, uy)]; });
        polys.push({ z: dot(c, d), pts, fill, shade: dot(n, d) });
      });
    }
    polys.sort((a, b) => a.z - b.z);
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    polys.forEach(o => o.pts.forEach(([x, y]) => { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }));
    const pad = 0.15, w = mxx - mnx + pad * 2, h = mxy - mny + pad * 2, sz = Math.max(w, h);
    const ox = mnx - pad - (sz - w) / 2, oy = mny - pad - (sz - h) / 2;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ox.toFixed(3)} ${oy.toFixed(3)} ${sz.toFixed(3)} ${sz.toFixed(3)}">`;
    for (const o of polys) {
      const op = (0.55 + 0.45 * o.shade).toFixed(2);
      if (o.tris) { out += `<path d="${o.tris.map(t => 'M' + t.map(q => q[0].toFixed(3) + ' ' + q[1].toFixed(3)).join('L') + 'Z').join('')}" fill="${o.fill}" stroke="${o.fill}" stroke-width="${(sz * 0.004).toFixed(3)}" stroke-linejoin="round" style="filter:brightness(${op})"/>`; continue; }
      out += `<polygon points="${o.pts.map(q => q[0].toFixed(3) + ',' + q[1].toFixed(3)).join(' ')}" fill="${o.fill}" fill-opacity="1" stroke="#0d0f14" stroke-width="${(sz * 0.012).toFixed(3)}" stroke-linejoin="round" style="filter:brightness(${op})"/>`;
    }
    return out + '</svg>';
  };

  /* ---------- verification ---------- */
  Core.verify = function (puz, kind, seq) {
    if (puz.type === 'nxn' && !puz.def.shape && kind !== 'centers') return verifyFacelets(puz, kind, seq);
    puz.reset(); puz.applySeq(seq);
    const { Q } = puz.frame(); const QT = mT(Q);
    const N = puz.N, top = N - 1;
    const rel = p => mmul(QT, p.R);
    const bad = [];
    const isSolvedP = (p, r) => puz.pieceOk(p, r);
    for (const p of puz.pieces) {
      const r = rel(p), solved = isSolvedP(p, r), h = p.home;
      if (kind === 'll' || kind === 'pll' || kind === 'pbl') {
        if (puz.type === 'mega') { if (!p.faceSet.includes(0) && !solved) bad.push(p); continue; }
        if (h[1] !== top && kind !== 'pbl' && !solved) bad.push(p);
        if ((kind === 'pll' || kind === 'pbl') && p.kind !== 'center') { const u = mvec(r, [0, 1, 0]).map(Math.round); if (u[1] !== 1) bad.push(p); }
      } else if (kind === 'cmll') {
        if (Math.abs(h[0]) === top && h[1] !== top && !solved) bad.push(p);
      } else if (kind === 'lse') {
        if (Math.abs(h[0]) === top && h[1] !== top && !solved) bad.push(p);
      } else if (kind === 'f2l') {
        const slot = h[0] === top && h[2] === top && h[1] <= 0;
        if (h[1] !== top && !slot && !solved) bad.push(p);
      } else if (kind === 'centers') {
        if (p.kind !== 'center' && !solved) bad.push(p);
      }
    }
    const changed = puz.pieces.filter(p => !isSolvedP(p, rel(p)));
    return { ok: bad.length === 0 && changed.length > 0, bad: bad.length, changed: changed.length, identity: changed.length === 0 };
  };

  function faceletSolved(puz) {
    const keyOf = v => v.map(x => Math.round(x * 1000)).join(',');
    if (!puz._solvedMap) { puz._solvedMap = {}; for (const p of puz.pieces) p.stickers.forEach(s => { puz._solvedMap[keyOf(s.c)] = s.tag; }); }
    const faceOf = {}; // colour seen on each face direction
    for (const p of puz.pieces) for (let si = 0; si < p.stickers.length; si++) {
      const s = p.stickers[si], n = mvec(p.R, s.n).map(Math.round).join(','), col = puz.stickerColorKey(p, si);
      if (faceOf[n] === undefined) faceOf[n] = col; else if (faceOf[n] !== col) return false;
    }
    return true;
  }
  // facelet-based check for plain NxN (identical centre/wing pieces are interchangeable)
  function verifyFacelets(puz, kind, seq) {
    const N = puz.N, h = N / 2, tl = h - 1 + 1e-6, keyOf = v => v.map(x => Math.round(x * 1000)).join(',');
    puz.reset();
    const solved = {};
    for (const p of puz.pieces) p.stickers.forEach(s => { solved[keyOf(s.c)] = s.tag; });
    puz.applySeq(seq);
    const { Q } = puz.frame(); const QT = mT(Q);
    let bad = 0, changed = 0;
    for (const p of puz.pieces) {
      const r = mmul(QT, p.R);
      p.stickers.forEach(s => {
        const loc = mvec(r, s.c), n = mvec(r, s.n).map(Math.round), want = solved[keyOf(loc)];
        const ok = want === s.tag; if (!ok) changed++;
        const inTop = loc[1] > tl, inBot = loc[1] < -tl;
        let check = false;
        if (kind === 'll') check = !inTop;
        else if (kind === 'pll') check = !inTop || n[1] === 1;
        else if (kind === 'pbl') check = n[1] !== 0;
        else if (kind === 'cmll' || kind === 'lse') check = !inTop && Math.abs(loc[0]) > tl;
        else if (kind === 'f2l') check = !inTop && !(loc[0] > tl && loc[2] > tl);
        if (kind === 'pll' && n[1] === 1) { if (s.tag !== 'U') bad++; return; }
        if (kind === 'pbl' && n[1] !== 0) { if (s.tag !== (n[1] === 1 ? 'U' : 'D')) bad++; return; }
        if (check && !ok) bad++;
      });
    }
    return { ok: bad === 0 && changed > 0, bad, changed, identity: changed === 0 };
  }

  /* ---------- classification helpers ---------- */
  Core.cornerTwistPattern = function (puz) { // 3x3/2x2 top corners, cyclic FR,FL,BL,BR
    const top = puz.N - 1, order = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    return order.map(([sx, sz]) => {
      const p = puz.pieces.find(q => { const c = mvec(q.R, q.home).map(Math.round); return q.kind === 'corner' && c[1] === top && Math.sign(c[0]) === sx && Math.sign(c[2]) === sz; });
      if (!p) return 9;
      const si = p.stickers.findIndex((s, i) => puz.stickerColorKey(p, i) === 'U');
      if (si < 0) return 9;
      const n = mvec(p.R, p.stickers[si].n).map(Math.round);
      if (n[1] === 1) return 0;
      return dot(cross([0, 1, 0], n), [sx, 1, sz]) > 0 ? 1 : 2;
    });
  };
  Core.canonPattern = pat => { let best = null; for (let r = 0; r < 4; r++) { const s = pat.slice(r).concat(pat.slice(0, r)).join(''); if (best === null || s < best) best = s; } return best; };

  /* ---------- scrambles ---------- */
  Core.scramble = function (key) {
    const def = Core.PUZZLES[key], rnd = n => Math.floor(Math.random() * n);
    if (def.type === 'mega') {
      const lines = [];
      for (let l = 0; l < 7; l++) { const mv = []; for (let i = 0; i < 10; i++) mv.push((i % 2 ? 'D' : 'R') + (rnd(2) ? '++' : '--')); mv.push(rnd(2) ? 'U' : "U'"); lines.push(mv.join(' ')); }
      return lines.join('\n');
    }
    const N = def.n;
    const len = { 2: 11, 3: 20, 4: 42, 5: 60, 6: 80 }[N];
    const faces = N === 2 ? ['R', 'U', 'F'] : ['R', 'L', 'U', 'D', 'F', 'B'];
    const axisOf = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
    const out = []; let lastAxis = -1, used = new Set();
    while (out.length < len) {
      const f = faces[rnd(faces.length)];
      let width = 1;
      if (N >= 4) { const maxW = Math.floor(N / 2); width = 1 + rnd(maxW); }
      const tag = f + ':' + width;
      if (axisOf[f] === lastAxis && used.has(tag)) continue;
      if (axisOf[f] !== lastAxis) { used = new Set(); lastAxis = axisOf[f]; }
      used.add(tag);
      const base = width === 1 ? f : (width === 2 ? f + 'w' : width + f + 'w');
      out.push(base + ['', "'", '2'][rnd(3)]);
    }
    return out.join(' ');
  };

  root.Core = Core;
  if (typeof module !== 'undefined') module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
