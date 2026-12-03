import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
{
const Core = window.Core, ALGDB = window.ALGDB;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const PKEYS = ['2x2', '3x3', '4x4', '5x5', '6x6', 'mega', 'mirror', 'twisty'];

/* ================= storage (IndexedDB with memory fallback) ================= */
const STORES = ['algs', 'elements', 'solves', 'states', 'kv', 'practice', 'srs'];
const DB = {
  db: null, mem: Object.fromEntries(STORES.map(s => [s, new Map()])),
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('cubeforge', 2);
        r.onupgradeneeded = () => { const d = r.result; STORES.forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === 'kv' ? 'k' : 'id' }); }); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) { this.db = null; }
  },
  async all(store) {
    if (!this.db) return [...this.mem[store].values()];
    return new Promise(res => { try { const q = this.db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); } catch (e) { res([]); } });
  },
  async put(store, obj) {
    this.mem[store].set(obj.id ?? obj.k, obj);
    if (!this.db) return;
    return new Promise(res => { try { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).put(obj); t.oncomplete = res; t.onerror = res; } catch (e) { res(); } });
  },
  async del(store, key) {
    this.mem[store].delete(key);
    if (!this.db) return;
    return new Promise(res => { try { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).delete(key); t.oncomplete = res; t.onerror = res; } catch (e) { res(); } });
  },
  async clear(store) {
    this.mem[store].clear();
    if (!this.db) return;
    return new Promise(res => { try { const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).clear(); t.oncomplete = res; t.onerror = res; } catch (e) { res(); } });
  }
};

/* ================= app state ================= */
const S = {
  pkey: '3x3', variant: 'twist', tab: 'algs', method: {}, set: {}, filter: '', statusFilter: 'all',
  algs: [], elements: [], solves: [], states: [], status: {}, settings: { scheme: 'yellowTop', speed: 4, inspection: false, mirrorColors: false, session: {} },
  puz: null
};
const kvGet = async (k, d) => { const r = (await DB.all('kv')).find(x => x.k === k); return r ? r.v : d; };
const kvSet = (k, v) => DB.put('kv', { k, v });
const saveSettings = () => kvSet('settings', S.settings);
const kindOf = pk => Core.PUZZLES[pk].type === 'mega' ? 'mega' : 'nxn';

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 2200); }
function modal(html, bind) {
  const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.classList.remove('hidden');
  const close = () => { m.classList.add('hidden'); m.innerHTML = ''; };
  m.onclick = e => { if (e.target === m) close(); };
  bind && bind(m.firstElementChild, close);
  const f = m.querySelector('input,textarea'); f && setTimeout(() => f.focus(), 30);
  return close;
}
function confirmBox(title, text, okLabel, onOk) {
  modal(`<h2>${esc(title)}</h2><p class="note">${esc(text)}</p><div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>${esc(okLabel)}</button></div>`, (el, close) => {
    el.querySelector('[data-x]').onclick = close; el.querySelector('[data-ok]').onclick = () => { close(); onOk(); };
  });
}

/* ================= 3D viewer ================= */
const V = {};
function initViewer() {
  const host = $('#viewer');
  V.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  V.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  V.renderer.outputColorSpace = THREE.SRGBColorSpace;
  V.renderer.toneMapping = THREE.NoToneMapping;
  host.prepend(V.renderer.domElement);
  V.scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(V.renderer);
  V.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; V.scene.environment = V.envTex; V.scene.environmentIntensity = 0.45;
  V.scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(4, 8, 6); V.scene.add(dl);
  V.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  V.controls = new OrbitControls(V.camera, V.renderer.domElement);
  V.controls.addEventListener('start', () => { V.userMoved = true; });
  V.controls.enableDamping = true; V.controls.dampingFactor = 0.12; V.controls.screenSpacePanning = true; V.controls.autoRotateSpeed = 2.2;
  V.root = new THREE.Group(); V.scene.add(V.root);
  V.bodyMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.5, metalness: 0.15 });
  V.mats = {};
  const ro = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; V.renderer.setSize(w, h, false); V.camera.aspect = w / h; V.camera.updateProjectionMatrix(); if (!V.userMoved && S.puz) frameCamera(); });
  ro.observe(host);
  V.anim = null; V.queue = [];
  // painting
  let down = null;
  V.renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  V.renderer.domElement.addEventListener('pointerup', e => {
    if (!down || !S.paint) return; const d = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null; if (d > 6) return;
    const r = V.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, V.camera);
    const hit = rc.intersectObjects(V.stickers, false)[0];
    if (!hit) return;
    const { pi, si } = hit.object.userData, p = S.puz.pieces[pi];
    p.colors = p.colors || p.stickers.map(() => null); p.colors[si] = S.paintKey;
    hit.object.material = matFor(S.paintKey); updateSolved();
  });
  $('#vReset').onclick = () => frameCamera();
  $('#vSpin').onclick = e => { V.controls.autoRotate = !V.controls.autoRotate; e.currentTarget.setAttribute('aria-pressed', V.controls.autoRotate); };
  $('#vPaint').onclick = () => setPaint(!S.paint);
  const loop = now => { requestAnimationFrame(loop); stepAnim(now); V.controls.update(); V.renderer.render(V.scene, V.camera); };
  requestAnimationFrame(loop);
}
function matFor(key) {
  const mirror = S.puz.def.shape === 'mirror' && !S.settings.mirrorColors;
  const k = mirror ? 'mirror' : (S.puz.type === 'mega' ? 'm:' : S.settings.scheme + ':') + key;
  if (!V.mats[k]) {
    V.mats[k] = mirror ? new THREE.MeshStandardMaterial({ color: 0xeef1f5, metalness: 1, roughness: 0.14, envMap: V.envTex, envMapIntensity: 1.35 })
      : new THREE.MeshStandardMaterial({ color: new THREE.Color(Core.colorOf(S.puz, key, S.settings.scheme)), roughness: 0.42, metalness: 0 });
  }
  return V.mats[k];
}
function polyGeom(polys, xf) {
  const pos = [];
  for (const poly of polys) { const vs = poly.map(xf); for (let i = 1; i + 1 < vs.length; i++) pos.push(...vs[0], ...vs[i], ...vs[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function buildMeshes() {
  V.root.clear(); V.pieceObjs = []; V.stickers = [];
  const puz = S.puz, mega = puz.type === 'mega', mirror = puz.def.shape === 'mirror';
  const inset = mega ? 0.82 : 0.86;
  const bodyMat = mirror && !S.settings.mirrorColors ? new THREE.MeshStandardMaterial({ color: 0x3a3e46, metalness: 0.7, roughness: 0.35 }) : V.bodyMat;
  puz.pieces.forEach((p, pi) => {
    const g = new THREE.Group(), c = p.poly.centroid;
    const shrink = mega ? 0.985 : 0.975;
    const sh = v => Core.add(Core.mul(Core.sub(v, c), shrink), c);
    if (p.tris) {
      if (!V.bodyMatDS) V.bodyMatDS = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide });
      g.add(new THREE.Mesh(polyGeom(p.tris, sh), V.bodyMatDS));
    } else g.add(new THREE.Mesh(polyGeom(p.poly.faces.map(f => f.poly), sh), bodyMat));
    p.stickers.forEach((s, si) => {
      const off = Core.mul(s.n, 0.006 * (mega ? 0.5 : 1));
      const geo = s.tris ? polyGeom(s.tris, v => Core.add(sh(v), Core.mul(s.n, 0.012))) : polyGeom([s.poly], v => Core.add(Core.add(Core.mul(Core.sub(v, s.c), inset), s.c), off));
      const m = new THREE.Mesh(geo, matFor(puz.stickerColorKey(p, si)));
      if (s.tris) m.material.side = THREE.DoubleSide;
      m.userData = { pi, si }; g.add(m); V.stickers.push(m);
    });
    V.root.add(g); V.pieceObjs.push(g);
  });
  V.root.scale.setScalar(mega ? 1.6 : 1);
  syncAll(); frameCamera();
}
const m4 = new THREE.Matrix4();
function qFromR(R, q) { m4.set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1); return q.setFromRotationMatrix(m4); }
function syncPiece(i) { const p = S.puz.pieces[i]; qFromR(p.R, V.pieceObjs[i].quaternion); V.pieceObjs[i].children.forEach(ch => { if (ch.userData.pi !== undefined) ch.material = matFor(S.puz.stickerColorKey(p, ch.userData.si)); }); }
function syncAll() { S.puz.pieces.forEach((p, i) => syncPiece(i)); updateSolved(); }
function frameCamera() {
  const s = S.puz.type === 'mega' ? 3.5 : S.puz.size;
  const d = (s * 2.75 + 2) * Math.max(1, 0.9 / (V.camera.aspect || 1));
  V.userMoved = false;
  V.camera.position.set(d * 0.55, d * 0.52, d * 0.85); V.controls.target.set(0, 0, 0); V.camera.near = 0.1; V.camera.far = d * 10; V.camera.updateProjectionMatrix(); V.controls.update();
}
function updateSolved() {
  const clean = S.puz.pieces.every(p => !p.colors), ok = clean && S.puz.isSolved();
  $('#vSolved').classList.toggle('hidden', !ok);
  let msg = '';
  if (clean && !ok && S.puz.def.shape === 'twisty') { const r = S.puz.centerReport(); if (r.others && r.off.length) msg = 'Center parity: ' + r.off.join(' & ') + ' turned'; else if (r.hidden.length) msg = 'Hidden flip: ' + r.hidden.join(' & ') + ' edge'; }
  $('#vCenters').textContent = msg; $('#vCenters').classList.toggle('hidden', !msg);
}
const centerCache = new Map();
function centerBadge(alg, pk) {
  if (pk !== 'twisty' || S.variant !== 'twist') return '';
  if (!centerCache.has(alg)) {
    const tp = thumbPuz.twistC || (thumbPuz.twistC = new Core.Puzzle('twisty', { variant: 'twist' }));
    const r = tp.parse(alg, S.elements); let off = null;
    if (!r.err) { tp.reset(); tp.applySeq(r.moves); off = tp.centerReport(); }
    centerCache.set(alg, off);
  }
  const rep = centerCache.get(alg); if (!rep) return '';
  const parts = [];
  if (rep.off.length) parts.push(`Turns ${rep.off.join(' & ')} center${rep.off.length > 1 ? 's' : ''}`);
  if (rep.hidden.length) parts.push(`Hides a flip in ${rep.hidden.join(' & ')}`);
  return parts.length ? `<div class="cbad warn">${esc(parts.join(' · '))}</div>` : `<div class="cbad">Keeps centers & edges</div>`;
}
function enqueue(move, done) { V.queue.push({ move, done }); }
function cancelAnims() { if (V.anim) { V.anim.sel.forEach(i => syncPiece(i)); } V.anim = null; V.queue = []; }
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), axv = new THREE.Vector3();
function stepAnim(now) {
  if (!V.anim && V.queue.length) {
    const { move, done } = V.queue.shift(), sp = S.puz.spec(move);
    const sel = []; S.puz.pieces.forEach((p, i) => { if (sp.test(p)) sel.push(i); });
    const base = 1000 / S.settings.speed, mag = Math.abs(sp.angle) / (Math.PI / 2);
    V.anim = { move, done, sel, axis: sp.axis, angle: sp.angle, start: now, dur: base * (mag > 1.1 ? 1.35 : 1) };
  }
  const a = V.anim; if (!a) return;
  const t = Math.min(1, (now - a.start) / a.dur), e = ease(t);
  axv.set(...a.axis); qa.setFromAxisAngle(axv, a.angle * e);
  for (const i of a.sel) { qFromR(S.puz.pieces[i].R, qb); V.pieceObjs[i].quaternion.copy(qa).multiply(qb); }
  if (t >= 1) { S.puz.apply(a.move); a.sel.forEach(syncPiece); V.anim = null; updateSolved(); a.done && a.done(); }
}

/* ================= puzzle switching ================= */
function setPuzzle(pk, keepTab) {
  cancelAnims(); stopPlay();
  S.pkey = pk; kvSet('pkey', pk);
  S.puz = new Core.Puzzle(pk, { variant: S.variant });
  $('#vName').textContent = Core.PUZZLES[pk].name + (pk === 'twisty' && S.variant !== 'twist' ? ' · ' + Core.TWISTY_VARIANTS[S.variant].name : '');
  document.querySelectorAll('#pnav .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === pk));
  buildMeshes(); renderPalette();
  P.moves = []; P.idx = 0; P.title = 'Free play'; P.setup = S.puz.snapshot(); renderTape();
  renderTab(); if (drawerOpen()) renderAlgs($('#drawerBody'));
}
function renderPuzzleNav() {
  $('#pnav').innerHTML = PKEYS.map(k => `<button class="chip" data-p="${k}" aria-pressed="${k === S.pkey}">${esc(Core.PUZZLES[k].name)}</button>`).join('');
  $('#pnav').onclick = e => { const b = e.target.closest('[data-p]'); if (b && b.dataset.p !== S.pkey) setPuzzle(b.dataset.p); };
}
function renderPalette() {
  const keys = S.puz.type === 'mega' ? Object.keys(Core.MEGA_COLORS) : ['U', 'D', 'F', 'B', 'R', 'L'];
  if (!keys.includes(S.paintKey)) S.paintKey = keys[0];
  $('#palette').innerHTML = keys.map(k => `<button class="sw" data-k="${k}" title="${k}" aria-label="Paint ${k}" aria-pressed="${k === S.paintKey}" style="background:${Core.colorOf(S.puz, k, S.settings.scheme)}"></button>`).join('');
  $('#palette').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; S.paintKey = b.dataset.k; renderPalette(); };
}
function setPaint(on) {
  S.paint = on; $('#vPaint').setAttribute('aria-pressed', on); $('#palette').classList.toggle('hidden', !on);
  if (on) toast('Paint mode: tap a sticker to recolor it');
}

/* ================= player ================= */
const P = { moves: [], idx: 0, title: 'Free play', setup: null, playing: false, selA: null, selB: null, selMode: false };
function elementSpans(canon, kind) {
  const els = S.elements.filter(e => e.kind === kind && e.seq.length >= 2).sort((a, b) => b.seq.length - a.seq.length);
  const taken = new Array(canon.length).fill(false), spans = [];
  for (const el of els) {
    const L = el.seq.length;
    for (let i = 0; i + L <= canon.length; i++) {
      let ok = true; for (let j = 0; j < L; j++) if (taken[i + j] || canon[i + j] !== el.seq[j]) { ok = false; break; }
      if (ok) { spans.push({ a: i, b: i + L - 1, name: el.name }); for (let j = 0; j < L; j++) taken[i + j] = true; i += L - 1; }
    }
  }
  return spans.sort((x, y) => x.a - y.a);
}
function renderTape() {
  $('#pTitle').textContent = P.title;
  $('#pMeta').textContent = P.moves.length ? `${P.idx}/${P.moves.length} moves` : '';
  const tk = $('#tokens');
  if (!P.moves.length) { tk.innerHTML = `<div class="empty-tape">Pick an algorithm below, or type moves in the Cube tab.</div>`; return; }
  if (P.hidden) { tk.innerHTML = `<div class="empty-tape">Moves hidden until you reveal the answer.</div>`; $('#pMeta').textContent = ''; return; }
  const canon = P.moves.map(m => S.puz.canon(m));
  const spans = elementSpans(canon, kindOf(S.pkey));
  const lo = P.selA === null ? -1 : Math.min(P.selA, P.selB ?? P.selA), hi = P.selA === null ? -1 : Math.max(P.selA, P.selB ?? P.selA);
  let h = '', si = 0;
  for (let i = 0; i < P.moves.length; i++) {
    const sp = spans[si];
    if (sp && sp.a === i) h += `<span class="el"><i>${esc(sp.name)}</i>`;
    const cls = ['tok', i < P.idx ? 'done' : '', i === P.idx - 1 ? 'cur' : '', i >= lo && i <= hi ? 'sel' : ''].join(' ');
    h += `<button class="${cls}" data-i="${i}">${esc(S.puz.fmt(P.moves[i]))}</button>`;
    if (sp && sp.b === i) { h += '</span>'; si++; }
  }
  tk.innerHTML = h;
  const cur = tk.querySelector('.cur'); cur && cur.scrollIntoView({ block: 'nearest' });
}
function loadAlg(text, title, mode = 'case') {
  const r = S.puz.parse(text, S.elements);
  if (r.err) { toast(r.err); return false; }
  cancelAnims(); stopPlay(); setSel(false);
  if (mode === 'case') { S.puz.reset(); S.puz.applySeq(Core.invSeq(r.moves)); }
  P.setup = S.puz.snapshot(); P.moves = r.moves; P.idx = 0; P.title = title || 'Custom moves'; P.hidden = false;
  syncAll(); renderTape(); return true;
}
function jump(k) {
  cancelAnims(); S.puz.restore(P.setup); S.puz.applySeq(P.moves.slice(0, k)); P.idx = k; syncAll(); renderTape();
}
function stepFwd(cb) { if (P.idx >= P.moves.length) return false; const m = P.moves[P.idx]; P.idx++; renderTape(); enqueue(m, cb); return true; }
function stepBack() { if (P.idx <= 0) return; P.idx--; renderTape(); enqueue(Core.invMove(P.moves[P.idx])); }
function setPlayIcon() { $('#playIco').innerHTML = P.playing ? '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>' : '<path d="M7 4v16l13-8z"/>'; }
function play() {
  if (!P.moves.length) return;
  if (P.idx >= P.moves.length) jump(0);
  P.playing = true; setPlayIcon();
  const next = () => { if (!P.playing) return; if (!stepFwd(() => setTimeout(next, 30))) { P.playing = false; setPlayIcon(); } };
  if (V.anim || V.queue.length) { const w = () => (V.anim || V.queue.length) ? setTimeout(w, 30) : next(); w(); } else next();
}
function stopPlay() { P.playing = false; setPlayIcon(); }
function setSel(on) { P.selMode = on; P.selA = P.selB = null; $('#pSel').setAttribute('aria-pressed', on); $('#selbar').classList.toggle('hidden', !on); if (on) toast('Tap the first and last move of the part to name'); renderTape(); }
function initPlayer() {
  $('#pPlay').onclick = () => P.playing ? stopPlay() : play();
  $('#pFwd').onclick = () => { stopPlay(); stepFwd(); };
  $('#pBack').onclick = () => { stopPlay(); stepBack(); };
  $('#pStart').onclick = () => { stopPlay(); jump(0); };
  $('#pEnd').onclick = () => { stopPlay(); jump(P.moves.length); };
  $('#pSel').onclick = () => setSel(!P.selMode);
  $('#selCancel').onclick = () => setSel(false);
  $('#selSave').onclick = saveSelection;
  $('#selName').onkeydown = e => { if (e.key === 'Enter') saveSelection(); };
  const sp = $('#pSpeed'); sp.value = S.settings.speed; $('#pSpeedV').textContent = S.settings.speed;
  sp.oninput = () => { S.settings.speed = +sp.value; $('#pSpeedV').textContent = sp.value; saveSettings(); };
  $('#tokens').onclick = e => {
    const b = e.target.closest('.tok'); if (!b) return; const i = +b.dataset.i;
    if (P.selMode) { if (P.selA === null || P.selB !== null) { P.selA = i; P.selB = null; } else P.selB = i; renderTape(); return; }
    stopPlay(); jump(i + 1);
  };
}
async function saveSelection() {
  const name = $('#selName').value.trim();
  if (P.selA === null) return toast('Tap the moves to include first');
  if (!name) return toast('Give the element a name');
  const lo = Math.min(P.selA, P.selB ?? P.selA), hi = Math.max(P.selA, P.selB ?? P.selA);
  if (hi === lo) return toast('Pick at least two moves');
  if (S.elements.some(e => e.name.toLowerCase() === name.toLowerCase())) return toast('That name is already used');
  const seq = P.moves.slice(lo, hi + 1).map(m => S.puz.canon(m)).filter(Boolean);
  const el = { id: uid(), name, seq, kind: kindOf(S.pkey), created: Date.now() };
  S.elements.push(el); await DB.put('elements', el);
  $('#selName').value = ''; setSel(false); toast(`Saved element "${name}" — highlighted everywhere it appears`);
  renderTab();
}

/* ================= thumbnails ================= */
const thumbPuz = {}, thumbCache = new Map();
function thumbFor(pk, set, alg) {
  const shape = Core.PUZZLES[pk].shape;
  const tkey = (set.thumb === 'top' && shape) ? '3x3' : pk;
  const ck = [tkey, S.variant, set.thumb, set.mask, S.settings.scheme, alg].join('|');
  if (thumbCache.has(ck)) return thumbCache.get(ck);
  const tp = thumbPuz[tkey + S.variant] || (thumbPuz[tkey + S.variant] = new Core.Puzzle(tkey, { variant: S.variant }));
  const r = tp.parse(alg, S.elements); let svg = '';
  if (!r.err) {
    tp.reset(); tp.applySeq(Core.invSeq(r.moves));
    if (set.thumb === 'top' && tp.type === 'nxn') svg = Core.svgTopNxN(tp, set.mask, S.settings.scheme);
    else if (set.thumb === 'megatop' || tp.type === 'mega') svg = Core.svgProject(tp, set.thumb === 'megatop' ? [0, 1, 0] : [0.35, 0.75, 1], set.mask, S.settings.scheme, set.thumb === 'megatop' ? [0, 0, -1] : null);
    else svg = Core.svgProject(tp, [0.62, 0.62, 0.9], set.mask, S.settings.scheme);
  }
  thumbCache.set(ck, svg); return svg;
}
const thumbIO = new IntersectionObserver(ents => ents.forEach(en => {
  if (!en.isIntersecting) return; const el = en.target; thumbIO.unobserve(el);
  const d = el._t; if (d) el.innerHTML = thumbFor(d.pk, d.set, d.alg);
}), { rootMargin: '200px' });

/* ================= algorithm browser ================= */
const autoCache = {};
function groupsOf(pk, set) {
  if (set.groups) return set.groups;
  const ck = pk + '|' + set.id; if (autoCache[ck]) return autoCache[ck];
  const tp = new Core.Puzzle('3x3'); let groups = [];
  if (set.auto === 'cmll') {
    const refs = { O: '', H: "R U2 R' U' R U R' U' R U' R'", Pi: "F R U R' U' R U R' U' F'", U: "R2 D R' U2 R D' R' U2 R'", T: "R U R' U' R' F R F'", S: "R U R' U R U2 R'", AS: "R U2 R' U' R U' R'", L: "F R' F' R U R U' R'" };
    const pat = a => { tp.reset(); tp.applySeq(Core.invSeq(tp.parse(a).moves)); return Core.canonPattern(Core.cornerTwistPattern(tp)); };
    const map = {}; Object.entries(refs).forEach(([k, a]) => map[pat(a)] = k);
    const names = { O: 'O · corners oriented', H: 'H', Pi: 'Pi', U: 'U', T: 'T', S: 'Sune (S)', AS: 'Antisune (AS)', L: 'L' };
    const by = {}; set.algs.forEach(x => { const k = map[pat(x[1])] || 'O'; (by[k] = by[k] || []).push(x); });
    groups = Object.keys(names).filter(k => by[k]).map(k => ({ name: names[k], algs: by[k].map((x, i) => [k + ' ' + (i + 1), x[1]]) }));
  } else if (set.auto === 'f2l') {
    const by = { 'Basic inserts': [], 'Pair pieces in top layer': [], 'Corner in slot': [], 'Edge in slot': [], 'Both in slot': [] };
    set.algs.forEach(x => {
      const r = tp.parse(x[1]); tp.reset(); tp.applySeq(Core.invSeq(r.moves));
      const find = h => tp.pieces.find(p => p.home.join() === h.join());
      const cTop = Core.mvec(find([2, -2, 2]).R, [2, -2, 2])[1] > 1, eTop = Core.mvec(find([2, 0, 2]).R, [2, 0, 2])[1] > 1;
      const g = cTop && eTop ? (r.moves.length <= 4 ? 'Basic inserts' : 'Pair pieces in top layer') : cTop ? 'Edge in slot' : eTop ? 'Corner in slot' : 'Both in slot';
      by[g].push(x);
    });
    groups = Object.entries(by).filter(([, a]) => a.length).map(([name, algs]) => ({ name, algs }));
  }
  return (autoCache[ck] = groups);
}
const statusId = (pk, setId, name) => `${pk}|${setId}|${name}`;
function methodsFor(pk) { return [...(ALGDB[pk] || []).map(m => pk === 'twisty' ? Object.assign({}, m, { sets: m.sets.filter(st => !st.variants || st.variants.includes(S.variant)) }) : m), { id: 'mine', name: 'My algorithms', blurb: 'Algorithms you created for this puzzle. Add new ones from My library.', sets: [{ id: 'custom', name: 'All', thumb: kindOf(pk) === 'mega' ? 'megatop' : 'iso', mask: 'll', groups: [] }] }]; }
function algTextHTML(text, pk) {
  const puz = thumbPuz['txt' + pk] || (thumbPuz['txt' + pk] = new Core.Puzzle(pk === 'twisty' || pk === 'mirror' ? '3x3' : pk));
  const r = puz.parse(text, S.elements); if (r.err || /[\[\](){}]/.test(text)) return esc(text);
  const canon = r.moves.map(m => puz.canon(m)), spans = elementSpans(canon, kindOf(pk));
  let h = '', si = 0;
  for (let i = 0; i < r.moves.length; i++) {
    const sp = spans[si];
    if (sp && sp.a === i) h += `<b title="${esc(sp.name)}">(`;
    h += esc(puz.fmt(r.moves[i]));
    if (sp && sp.b === i) { h += `)<sub style="color:var(--mut);font-size:9.5px;font-weight:600"> ${esc(sp.name)}</sub></b>`; si++; }
    h += ' ';
  }
  return h;
}
function renderAlgs(host) {
  host = host || $('#tab-algs');
  const inDrawer = host.id === 'drawerBody';
  const pk = S.pkey, methods = methodsFor(pk);
  if (!methods.find(m => m.id === S.method[pk])) S.method[pk] = methods[0].id;
  const meth = methods.find(m => m.id === S.method[pk]);
  const sk = pk + ':' + meth.id; if (!meth.sets.find(s => s.id === S.set[sk])) S.set[sk] = meth.sets[0].id;
  const set = meth.sets.find(s => s.id === S.set[sk]);
  let groups = meth.id === 'mine' ? [] : groupsOf(pk, set).map(g => ({ name: g.name, algs: g.algs.map(([n, a]) => ({ name: n, alg: a, sid: statusId(pk, set.id, n) })) }));
  const mine = S.algs.filter(a => a.puzzle === pk && (meth.id === 'mine' ? (a.method === 'mine' || !methods.some(m => m.id === a.method && m.sets.some(s => s.id === a.set))) : (a.method === meth.id && a.set === set.id)));
  if (mine.length) {
    if (meth.id === 'mine') { const by = {}; mine.forEach(a => (by[a.group || 'Ungrouped'] = by[a.group || 'Ungrouped'] || []).push(a)); Object.entries(by).forEach(([g, list]) => groups.push({ name: g, algs: list.map(a => ({ name: a.name, alg: a.alg, custom: a, sid: 'c:' + a.id })) })); }
    else groups.push({ name: 'My algorithms', algs: mine.map(a => ({ name: a.name, alg: a.alg, custom: a, sid: 'c:' + a.id })) });
  }
  const q = S.filter.toLowerCase(), sf = S.statusFilter, now = Date.now();
  const keep = a => {
    if (q && !(dispName(a.sid, a.name).toLowerCase().includes(q) || a.name.toLowerCase().includes(q) || a.alg.toLowerCase().includes(q))) return false;
    const c = S.srs[a.sid];
    if (sf === 'study') return !!c; if (sf === 'not') return !c; if (sf === 'due') return !!c && c.due <= now;
    if (sf === 'mastered') return mastery(a.sid).level === 4;
    return true;
  };
  groups = groups.map(g => ({ name: g.name, algs: g.algs.filter(keep) })).filter(g => g.algs.length);
  const flat = groups.flatMap(g => g.algs);
  const studying = flat.filter(a => S.srs[a.sid]).length, mastered = flat.filter(a => mastery(a.sid).level === 4).length;
  host.innerHTML = `
    <div class="segs" role="group" aria-label="Method">${methods.map(m => `<button class="seg" data-m="${m.id}" aria-pressed="${m.id === meth.id}">${esc(m.name)}</button>`).join('')}</div>
    ${inDrawer ? '' : `<p class="note">${esc(meth.blurb || '')}</p>`}
    ${meth.sets.length > 1 ? `<div class="segs" role="group" aria-label="Set" style="margin-top:8px">${meth.sets.map(s => `<button class="chip" data-set="${s.id}" aria-pressed="${s.id === set.id}">${esc(s.name)}</button>`).join('')}</div>` : ''}
    ${set.note && !inDrawer ? `<p class="note" style="margin-top:10px">${esc(set.note)}</p>` : ''}
    <div class="toolbar"><input type="search" class="aFilter" placeholder="Filter by name or moves" value="${esc(S.filter)}" aria-label="Filter algorithms">
      <select class="aStatus" aria-label="Show" style="width:auto"><option value="all">All</option><option value="study">Studying</option><option value="due">Due for review</option><option value="mastered">Mastered</option><option value="not">Not studying</option></select>
      ${inDrawer ? '' : '<button class="btn sm aNew" title="New algorithm in this set">+ New</button>'}</div>
    <div class="row kv" style="justify-content:space-between">${flat.length} algorithm${flat.length === 1 ? '' : 's'} · ${studying} studying · ${mastered} mastered
      ${flat.length && !inDrawer ? `<button class="btn sm" data-enroll-all>${flat.every(a => S.srs[a.sid]) ? 'All in study' : 'Study all shown'}</button>` : ''}</div>
    ${groups.map(g => `<h3>${esc(g.name)} <small>${g.algs.length}</small></h3><div class="cards">${g.algs.map(a => { const ms = mastery(a.sid), nm = dispName(a.sid, a.name); return `
      <div class="card" role="button" tabindex="0" data-sid="${esc(a.sid)}">
        <div class="thumb" data-t></div>
        <div class="cname"><span>${esc(nm)}${a.custom ? ' <span class="star">MINE</span>' : ''}${nm !== a.name ? `<div class="orig">was ${esc(a.name)}</div>` : ''}</span>
          <span class="row" style="gap:2px;flex-wrap:nowrap"><button class="dot" data-l="${ms.level}" data-in="${S.srs[a.sid] ? 1 : 0}" data-dot title="${esc(ms.label)}${S.srs[a.sid] ? ' · in study' : ' · tap to study'}" aria-label="Study status: ${esc(ms.label)}"></button><button class="menu" data-menu aria-label="More actions">⋯</button></span></div>
        <div class="calg">${algTextHTML(a.alg, pk)}</div>${centerBadge(a.alg, pk)}
        ${ms.attempts ? `<div class="cmeta"><span>${esc(ms.label)}</span>${ms.avg ? `<span>· avg ${fmtT(ms.avg)}</span>` : ''}<span>· target ${fmtT(ms.target)}</span></div>` : ''}
      </div>`; }).join('')}</div>`).join('') || `<div class="empty" style="margin-top:14px">${meth.id === 'mine' ? 'No algorithms of your own for this puzzle yet. Tap “+ New” to add one.' : 'Nothing matches this filter.'}</div>`}`;
  host.querySelector('.aStatus').value = sf;
  host.querySelectorAll('.card').forEach((c, i) => { const t = c.querySelector('[data-t]'); t._t = { pk, set, alg: flat[i].alg }; thumbIO.observe(t); c._a = flat[i]; });
  const rerender = () => { renderAlgs(host); if (inDrawer && S.tab === 'algs') renderAlgs(); };
  host.onclick = async e => {
    const m = e.target.closest('[data-m]'); if (m) { S.method[pk] = m.dataset.m; S.filter = ''; return rerender(); }
    const st = e.target.closest('[data-set]'); if (st) { S.set[sk] = st.dataset.set; return rerender(); }
    if (e.target.closest('[data-enroll-all]')) { for (const a of flat) await enroll(a.sid); toast(`${flat.length} algorithms added to study`); return rerender(); }
    const card = e.target.closest('.card');
    if (e.target.closest('[data-dot]') && card) { const sid = card.dataset.sid; if (S.srs[sid]) { await unenroll(sid); toast('Removed from study'); } else { await enroll(sid); toast('Added to study — it will come up in Learn › Review'); } return rerender(); }
    if (e.target.closest('[data-menu]') && card) return algMenu(card._a, pk, set, rerender);
    if (e.target.closest('.aNew')) return openEditor({ puzzle: pk, method: meth.id, set: set.id });
    if (card) { host.querySelectorAll('.card.on').forEach(x => x.classList.remove('on')); card.classList.add('on'); playCard(card._a); }
  };
  host.onkeydown = e => { if (e.key === 'Enter' && e.target.classList.contains('card')) e.target.click(); };
  host.querySelector('.aFilter').oninput = e => { S.filter = e.target.value; const pos = e.target.selectionStart; renderAlgs(host); const f = host.querySelector('.aFilter'); f.focus(); f.setSelectionRange(pos, pos); };
  host.querySelector('.aStatus').onchange = e => { S.statusFilter = e.target.value; rerender(); };
}
function playCard(a) {
  if (loadAlg(a.alg, dispName(a.sid, a.name), 'case')) { if (window.innerWidth < 960 && !drawerOpen()) window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(play, 350); }
}
/* ----- renaming (custom name is primary, original kept) ----- */
const dispName = (sid, orig) => (sid && S.names[sid]) || orig;
function renameAlg(sid, orig, done) {
  modal(`<h2>Rename algorithm</h2><p class="note">Original name: <b>${esc(orig)}</b>. Your name is shown everywhere; clear it to go back to the original.</p>
    <input type="text" id="rnA" maxlength="50" value="${esc(S.names[sid] || '')}" placeholder="${esc(orig)}"><div class="acts">${S.names[sid] ? '<button class="btn" data-reset>Use original</button>' : ''}<button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Save name</button></div>`, (m, close) => {
    const save = async v => { if (v && v !== orig) S.names[sid] = v; else delete S.names[sid]; await kvSet('names', S.names); close(); renderTape(); done && done(); };
    m.querySelector('[data-x]').onclick = close;
    m.querySelector('[data-ok]').onclick = () => save(m.querySelector('#rnA').value.trim());
    m.querySelector('#rnA').onkeydown = e => { if (e.key === 'Enter') save(e.target.value.trim()); };
    const r = m.querySelector('[data-reset]'); if (r) r.onclick = () => save('');
  });
}
function algMenu(a, pk, set, done) {
  const ms = mastery(a.sid), inS = !!S.srs[a.sid], nm = dispName(a.sid, a.name);
  modal(`<h2>${esc(nm)}</h2>${nm !== a.name ? `<p class="kv">Original name: ${esc(a.name)}</p>` : ''}
    <p class="note" style="word-spacing:2px">${esc(a.alg)}</p>
    <div class="row" style="gap:6px;margin:6px 0 10px"><span class="lv"><i style="background:${LV_COL[ms.level]}"></i>${esc(ms.label)}</span>${ms.attempts ? `<span class="kv">${ms.attempts} attempts · best ${fmtT(ms.best)} · target ${fmtT(ms.target)}</span>` : `<span class="kv">target ${fmtT(ms.target)}</span>`}</div>
    <div class="list">
      <button class="btn" data-act="play">Play on the cube</button>
      <button class="btn" data-act="drill">Drill &amp; time this algorithm</button>
      <button class="btn" data-act="study">${inS ? 'Remove from study' : 'Add to study (spaced review)'}</button>
      <button class="btn" data-act="rename">Rename…</button>
      ${S.names[a.sid] ? '<button class="btn" data-act="orig">Use original name</button>' : ''}
      <button class="btn" data-act="copy">Copy moves</button>
      ${a.custom ? '<button class="btn" data-act="edit">Edit my algorithm</button>' : '<button class="btn" data-act="variant">Save a variant as my own</button>'}
    </div><div class="acts"><button class="btn" data-x>Close</button></div>`, (m, close) => {
    m.querySelector('[data-x]').onclick = close;
    m.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
      const act = b.dataset.act; close();
      if (act === 'play') playCard(a);
      if (act === 'drill') openDrill(a.sid);
      if (act === 'study') { if (inS) await unenroll(a.sid); else await enroll(a.sid); toast(inS ? 'Removed from study' : 'Added to study'); done && done(); }
      if (act === 'rename') renameAlg(a.sid, a.name, done);
      if (act === 'orig') { delete S.names[a.sid]; await kvSet('names', S.names); done && done(); }
      if (act === 'copy') navigator.clipboard?.writeText(a.alg).then(() => toast('Moves copied'), () => toast('Copy not allowed here'));
      if (act === 'edit') openEditor(a.custom);
      if (act === 'variant') openEditor({ puzzle: pk, method: S.method[pk], set: set.id, name: dispName(a.sid, a.name) + ' (mine)', alg: a.alg });
    });
  });
}
/* ----- drawer & focus mode ----- */
const drawerOpen = () => $('#drawer').classList.contains('open');
function setDrawer(on) { const d = $('#drawer'); d.classList.toggle('open', on); d.setAttribute('aria-hidden', !on); if (on) renderAlgs($('#drawerBody')); }
function setPanel(hidden) {
  document.body.classList.toggle('nopanel', hidden); $('#hPanel').setAttribute('aria-pressed', hidden); $('#hPanel').title = hidden ? 'Show tools panel' : 'Hide tools panel';
  $('#fabs').classList.toggle('hidden', !hidden); S.settings.panelHidden = hidden; saveSettings();
  if (!hidden) renderTab();
}

/* ================= cube tab ================= */
function renderCube() {
  const pk = S.pkey, el = $('#tab-cube');
  const states = S.states.filter(s => s.puzzle === pk && (pk !== 'twisty' || s.variant === S.variant));
  el.innerHTML = `
    <h2>Set up the ${esc(Core.PUZZLES[pk].name)}</h2>
    <p class="note">Type moves in standard notation. Brackets work: <code>(R U)3</code>, <code>[R, U]</code>, <code>[F: R U R' U']</code>, and your elements as <code>{Sexy}</code>.</p>
    ${pk === 'twisty' ? `<label class="f">Shape</label><div class="segs">${Object.entries(Core.TWISTY_VARIANTS).map(([k, v]) => `<button class="seg" data-v="${k}" aria-pressed="${k === S.variant}">${esc(v.name)}</button>`).join('')}</div>` : ''}
    ${pk === 'mirror' ? `<div class="row" style="margin-top:6px"><button class="btn sm" id="cMirror">${S.settings.mirrorColors ? 'Show as mirror (silver)' : 'Show colors'}</button></div>` : ''}
    <label class="f" for="cMoves">Moves</label>
    <textarea id="cMoves" placeholder="${pk === 'mega' ? "R++ D-- U  or  R U R' F'" : "R U R' U'  ·  Rw U2 x  ·  2R  ·  3Uw  ·  M E S"}"></textarea>
    <div class="ferr" id="cErr"></div>
    <div class="row"><button class="btn pri" id="cApply">Apply to cube</button><button class="btn" id="cPlay">Play step by step</button><button class="btn" id="cCase">Set up as case</button></div>
    <h3>State</h3>
    <div class="row"><button class="btn" id="cScr">Random scramble</button><button class="btn" id="cReset">Solved</button><button class="btn" id="cPaint">${S.paint ? 'Stop painting' : 'Paint stickers'}</button><button class="btn" id="cClear">Clear paint</button></div>
    <p class="note" style="margin-top:8px">Painting recolors single stickers so you can copy a real cube’s state. Painted stickers travel with their pieces when you turn.</p>
    <h3>Saved states <small>${states.length}</small></h3>
    <div class="row"><input type="text" id="cName" placeholder="Name this state" style="flex:1"><button class="btn" id="cSave">Save current</button></div>
    <div class="list" style="margin-top:8px">${states.map(s => `<div class="li"><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${new Date(s.created).toLocaleString()}</div></div><button class="btn sm" data-load="${s.id}">Load</button><button class="btn sm danger" data-del="${s.id}">Delete</button></div>`).join('') || '<div class="empty">No saved states for this puzzle yet.</div>'}</div>`;
  const movesBox = $('#cMoves');
  movesBox.value = S.cubeDraft || '';
  movesBox.oninput = () => { S.cubeDraft = movesBox.value; const r = S.puz.parse(movesBox.value, S.elements); $('#cErr').textContent = r.err || (r.moves.length ? `${r.moves.length} moves` : ''); $('#cErr').className = r.err ? 'ferr' : 'ferr fok'; };
  const parse = () => { const r = S.puz.parse(movesBox.value, S.elements); if (r.err) { $('#cErr').textContent = r.err; return null; } return r; };
  $('#cApply').onclick = () => { const r = parse(); if (!r) return; stopPlay(); cancelAnims(); S.puz.applySeq(r.moves); P.moves = []; P.idx = 0; P.title = 'Free play'; P.setup = S.puz.snapshot(); syncAll(); renderTape(); };
  $('#cPlay').onclick = () => { if (parse()) { loadAlg(movesBox.value, 'Custom moves', 'apply'); play(); } };
  $('#cCase').onclick = () => { if (parse()) loadAlg(movesBox.value, 'Custom case', 'case'); };
  $('#cScr').onclick = () => { const s = Core.scramble(pk); movesBox.value = s; S.cubeDraft = s; cancelAnims(); stopPlay(); S.puz.reset(); S.puz.applySeq(S.puz.parse(s).moves); P.moves = []; P.title = 'Scrambled'; P.setup = S.puz.snapshot(); syncAll(); renderTape(); };
  $('#cReset').onclick = () => { cancelAnims(); stopPlay(); S.puz.reset(); P.moves = []; P.idx = 0; P.title = 'Free play'; P.setup = S.puz.snapshot(); syncAll(); renderTape(); };
  $('#cPaint').onclick = () => { setPaint(!S.paint); renderCube(); };
  $('#cClear').onclick = () => { S.puz.pieces.forEach(p => p.colors = null); syncAll(); };
  $('#cSave').onclick = async () => { const name = $('#cName').value.trim() || `State ${states.length + 1}`; const st = { id: uid(), name, puzzle: pk, variant: S.variant, snap: S.puz.snapshot(), created: Date.now() }; S.states.push(st); await DB.put('states', st); toast('State saved'); renderCube(); };
  el.querySelectorAll('[data-load]').forEach(b => b.onclick = () => { const st = S.states.find(s => s.id === b.dataset.load); cancelAnims(); stopPlay(); S.puz.restore(st.snap); P.moves = []; P.idx = 0; P.title = st.name; P.setup = S.puz.snapshot(); syncAll(); renderTape(); });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox('Delete state?', 'This saved state will be removed.', 'Delete', async () => { S.states = S.states.filter(s => s.id !== b.dataset.del); await DB.del('states', b.dataset.del); renderCube(); }));
  el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.variant = b.dataset.v; kvSet('variant2', S.variant); setPuzzle('twisty'); });
  const mb = $('#cMirror'); if (mb) mb.onclick = () => { S.settings.mirrorColors = !S.settings.mirrorColors; saveSettings(); V.mats = {}; buildMeshes(); renderCube(); };
}

/* ================= library (custom algs + elements) ================= */
function setOptions(pk) {
  const out = [];
  (ALGDB[pk] || []).forEach(m => m.sets.forEach(s => out.push([m.id + '/' + s.id, m.name + ' › ' + s.name])));
  out.push(['mine/custom', 'My algorithms']);
  return out;
}
function openEditor(init) {
  const a = Object.assign({ id: null, name: '', puzzle: S.pkey, method: 'mine', set: 'custom', group: '', alg: '', notes: '' }, init);
  const opts = pk => setOptions(pk).map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
  modal(`<h2>${a.id ? 'Edit algorithm' : 'New algorithm'}</h2>
    <label class="f" for="eName">Name</label><input type="text" id="eName" maxlength="60" value="${esc(a.name)}" placeholder="e.g. My Sune variant">
    <div class="grid2"><div><label class="f" for="ePuz">Puzzle</label><select id="ePuz">${PKEYS.map(k => `<option value="${k}">${esc(Core.PUZZLES[k].name)}</option>`).join('')}</select></div>
    <div><label class="f" for="eSet">Category</label><select id="eSet">${opts(a.puzzle)}</select></div></div>
    <label class="f" for="eGroup">Group (optional)</label><input type="text" id="eGroup" maxlength="40" value="${esc(a.group)}" placeholder="e.g. Favourites">
    <label class="f" for="eAlg">Moves</label><textarea id="eAlg" placeholder="R U R' U R U2 R'  —  elements: {Sexy}">${esc(a.alg)}</textarea>
    <div class="ferr" id="eErr"></div>
    <label class="f" for="eNotes">Notes</label><textarea id="eNotes" style="min-height:60px" placeholder="Fingertricks, recognition…">${esc(a.notes)}</textarea>
    <div class="acts">${a.id ? '<button class="btn danger" data-del>Delete</button>' : ''}<button class="btn" data-prev>Preview</button><button class="btn" data-x>Cancel</button><button class="btn pri" data-save>Save</button></div>`, (el, close) => {
    const pz = el.querySelector('#ePuz'), st = el.querySelector('#eSet'), ag = el.querySelector('#eAlg'), er = el.querySelector('#eErr');
    pz.value = a.puzzle; st.value = a.method + '/' + a.set; if (!st.value) st.value = 'mine/custom';
    pz.onchange = () => { st.innerHTML = opts(pz.value); st.value = 'mine/custom'; check(); };
    const check = () => { const p = new Core.Puzzle(pz.value); const r = p.parse(ag.value, S.elements); er.className = r.err ? 'ferr' : 'ferr fok'; er.textContent = r.err || (r.moves.length ? `${r.moves.length} moves · valid` : ''); return !r.err && r.moves.length; };
    ag.oninput = check; check();
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-prev]').onclick = () => { if (!check()) return; if (pz.value !== S.pkey) setPuzzle(pz.value); loadAlg(ag.value, el.querySelector('#eName').value || 'Preview', 'case'); play(); };
    const del = el.querySelector('[data-del]'); if (del) del.onclick = () => { close(); confirmBox('Delete algorithm?', `"${a.name}" will be removed.`, 'Delete', async () => { S.algs = S.algs.filter(x => x.id !== a.id); await DB.del('algs', a.id); renderTab(); }); };
    el.querySelector('[data-save]').onclick = async () => {
      const name = el.querySelector('#eName').value.trim(); if (!name) { er.className = 'ferr'; er.textContent = 'Name is required'; return; }
      if (!check()) { if (!er.textContent) { er.className = 'ferr'; er.textContent = 'Enter some moves'; } return; }
      const [method, set] = st.value.split('/');
      const rec = { id: a.id || uid(), name, puzzle: pz.value, method, set, group: el.querySelector('#eGroup').value.trim(), alg: ag.value.trim(), notes: el.querySelector('#eNotes').value.trim(), created: a.created || Date.now(), updated: Date.now() };
      S.algs = S.algs.filter(x => x.id !== rec.id).concat(rec); await DB.put('algs', rec); close(); toast('Algorithm saved'); renderTab();
    };
  });
}
function allAlgTexts(kind) {
  const out = [];
  PKEYS.filter(k => kindOf(k) === kind).forEach(pk => (ALGDB[pk] || []).forEach(m => m.sets.forEach(s => (s.groups ? s.groups.flatMap(g => g.algs) : s.algs).forEach(([n, a]) => out.push({ pk, a })))));
  S.algs.filter(a => kindOf(a.puzzle) === kind).forEach(a => out.push({ pk: a.puzzle, a: a.alg }));
  return out;
}
function occurrences(el) {
  const seen = new Set(); let n = 0;
  for (const { pk, a } of allAlgTexts(el.kind)) {
    if (seen.has(a)) continue; seen.add(a);
    const puz = thumbPuz['txt' + pk] || (thumbPuz['txt' + pk] = new Core.Puzzle(pk === 'twisty' || pk === 'mirror' ? '3x3' : pk));
    const r = puz.parse(a, S.elements); if (r.err) continue;
    const c = r.moves.map(m => puz.canon(m));
    for (let i = 0; i + el.seq.length <= c.length; i++) if (el.seq.every((t, j) => c[i + j] === t)) { n++; break; }
  }
  return n;
}
function renderLibrary() {
  const el = $('#tab-library'), kind = kindOf(S.pkey);
  const mine = S.algs.slice().sort((a, b) => (a.puzzle + a.name).localeCompare(b.puzzle + b.name));
  const els = S.elements.slice().sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  el.innerHTML = `
    <div class="row" style="justify-content:space-between"><h2>My algorithms</h2><button class="btn pri sm" id="lNew">+ New algorithm</button></div>
    <p class="note">Saved on this device. They also appear inside the matching algorithm set.</p>
    <div class="list">${mine.map(a => `<div class="li"><div class="grow"><div class="t">${esc(a.name)} <span class="kv">· ${esc(Core.PUZZLES[a.puzzle].name)}${a.group ? ' · ' + esc(a.group) : ''}</span></div><div class="s">${algTextHTML(a.alg, a.puzzle)}</div></div><button class="btn sm" data-play="${a.id}">Play</button><button class="btn sm" data-edit="${a.id}">Edit</button></div>`).join('') || '<div class="empty">No custom algorithms yet.</div>'}</div>
    <div class="row" style="justify-content:space-between;margin-top:22px"><h2>Elements</h2></div>
    <p class="note">Named sub-algorithms. Select moves on the tape (the bracket button under the cube) to create one. Every algorithm that contains the same moves shows the name, and you can type <code>{Name}</code> in any custom algorithm.</p>
    <div class="list">${els.map(e => `<div class="li"><div class="grow"><div class="t">${esc(e.name)} <span class="kv">· ${e.kind === 'mega' ? 'Megaminx' : 'Cubes'} · in ${occurrences(e)} algs</span></div><div class="s">${esc(e.seq.join(' '))}</div></div>${e.kind === kind ? `<button class="btn sm" data-eplay="${e.id}">Play</button>` : ''}<button class="btn sm" data-ren="${e.id}">Rename</button><button class="btn sm danger" data-edel="${e.id}">Delete</button></div>`).join('') || '<div class="empty">No elements yet.</div>'}</div>`;
  $('#lNew').onclick = () => openEditor({ puzzle: S.pkey });
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openEditor(S.algs.find(a => a.id === b.dataset.edit)));
  el.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { const a = S.algs.find(x => x.id === b.dataset.play); if (a.puzzle !== S.pkey) setPuzzle(a.puzzle); playCard(a); });
  el.querySelectorAll('[data-eplay]').forEach(b => b.onclick = () => { const e = S.elements.find(x => x.id === b.dataset.eplay); loadAlg(e.seq.join(' '), e.name, 'apply'); play(); });
  el.querySelectorAll('[data-ren]').forEach(b => b.onclick = () => {
    const e = S.elements.find(x => x.id === b.dataset.ren);
    modal(`<h2>Rename element</h2><input type="text" id="rn" maxlength="40" value="${esc(e.name)}"><div class="ferr" id="rnE"></div><div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Rename</button></div>`, (m, close) => {
      m.querySelector('[data-x]').onclick = close;
      m.querySelector('[data-ok]').onclick = async () => {
        const nn = m.querySelector('#rn').value.trim(); if (!nn) return;
        if (S.elements.some(x => x !== e && x.name.toLowerCase() === nn.toLowerCase())) { m.querySelector('#rnE').textContent = 'Name already used'; return; }
        const re = new RegExp('\\{\\s*' + e.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\}', 'gi');
        for (const a of S.algs) if (re.test(a.alg)) { a.alg = a.alg.replace(re, '{' + nn + '}'); await DB.put('algs', a); }
        e.name = nn; await DB.put('elements', e); close(); renderTab(); renderTape();
      };
    });
  });
  el.querySelectorAll('[data-edel]').forEach(b => b.onclick = () => {
    const e = S.elements.find(x => x.id === b.dataset.edel);
    confirmBox('Delete element?', `"${e.name}" will be removed. Custom algorithms that use {${e.name}} keep its moves written out.`, 'Delete', async () => {
      const re = new RegExp('\\{\\s*' + e.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\}', 'gi');
      for (const a of S.algs) if (re.test(a.alg)) { a.alg = a.alg.replace(re, '(' + e.seq.join(' ') + ')'); await DB.put('algs', a); }
      S.elements = S.elements.filter(x => x.id !== e.id); await DB.del('elements', e.id); renderTab(); renderTape();
    });
  });
}

/* ================= timer ================= */
const T = { state: 'idle', start: 0, raf: 0, holdT: 0, scramble: '', insp: 0 };
const fmtT = ms => { if (ms == null || !isFinite(ms)) return 'DNF'; const s = ms / 1000; if (s < 60) return s.toFixed(2); const m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0'); };
const solveMs = s => s.pen === 'dnf' ? Infinity : s.ms + (s.pen === '+2' ? 2000 : 0);
const session = () => S.settings.session[S.pkey] || 'Main';
const sessSolves = () => S.solves.filter(s => s.puzzle === S.pkey && (s.session || 'Main') === session()).sort((a, b) => a.ts - b.ts);
function avgN(list, n) { // WCA trimmed average of last n of list
  if (list.length < n) return null; const xs = list.slice(-n).map(solveMs).sort((a, b) => a - b);
  const trim = n >= 5 ? Math.ceil(n * 0.05) : 0, mid = xs.slice(trim, n - trim);
  if (mid.some(x => !isFinite(x))) return Infinity; return mid.reduce((a, b) => a + b, 0) / mid.length;
}
function rolling(list, n) { const out = []; for (let i = 0; i < list.length; i++) out.push(i + 1 >= n ? avgN(list.slice(0, i + 1), n) : null); return out; }
function bestRolling(list, n) { const r = rolling(list, n).filter(x => x != null && isFinite(x)); return r.length ? Math.min(...r) : null; }
function newScramble() { T.scramble = Core.scramble(S.pkey); const e = $('#tScr'); if (e) e.textContent = T.scramble; }
function renderTimer() {
  const el = $('#tab-timer'), list = sessSolves();
  if (!T.scramble || T.scrFor !== S.pkey) { T.scrFor = S.pkey; newScramble(); }
  const sessions = [...new Set(S.solves.filter(s => s.puzzle === S.pkey).map(s => s.session || 'Main').concat(session()))];
  const ok = list.filter(s => s.pen !== 'dnf').map(solveMs);
  const mean = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
  const sd = ok.length > 1 ? Math.sqrt(ok.reduce((a, b) => a + (b - mean) ** 2, 0) / (ok.length - 1)) : null;
  const stat = (k, v, b) => `<div class="stat"><div class="k">${k}</div><div class="v">${v == null ? '–' : fmtT(v)}</div>${b !== undefined ? `<div class="b">best ${b == null ? '–' : fmtT(b)}</div>` : ''}</div>`;
  const last = list[list.length - 1];
  el.innerHTML = `
    <div class="row" style="justify-content:space-between"><h2>${esc(Core.PUZZLES[S.pkey].name)} timer</h2>
      <div class="row"><select id="tSess" aria-label="Session" style="width:auto">${sessions.map(s => `<option ${s === session() ? 'selected' : ''}>${esc(s)}</option>`).join('')}<option value="__new">+ New session…</option></select></div></div>
    <div class="scr" id="tScr">${esc(T.scramble)}</div>
    <div class="row" style="margin-top:8px"><button class="btn sm" id="tNew">New scramble</button><button class="btn sm" id="tShow">Show on cube</button><button class="btn sm" id="tCopy">Copy</button><button class="btn sm" id="tAlgs">Algorithms drawer</button>
      </div>
    <div class="row kv" style="margin-top:8px;gap:14px"><label class="row" style="gap:6px"><input type="checkbox" id="tInsp" ${S.settings.inspection ? 'checked' : ''}> Inspection</label>
      <label class="row" style="gap:6px">for <input type="number" id="tInspS" min="1" max="120" step="1" value="${S.settings.inspSecs}" style="width:76px;min-height:36px;padding:4px 8px" aria-label="Inspection seconds"> s</label>
      <label class="row" style="gap:6px"><input type="checkbox" id="tFull" ${S.settings.fullTimer ? 'checked' : ''}> Full screen while timing</label></div>
    <div class="tpad" id="tPad" tabindex="0" aria-label="Timer. Hold space or press and hold here, release to start."><div class="tdisp" id="tDisp">${last ? fmtT(solveMs(last)) : '0.00'}</div><div class="thint">Hold <b>space</b> or press and hold here until green, then release</div></div>
    ${last ? `<div class="row"><span class="kv">Last solve:</span><button class="btn sm" data-pen="+2" aria-pressed="${last.pen === '+2'}">+2</button><button class="btn sm" data-pen="ok">No penalty</button><button class="btn sm danger" data-dlast>Delete</button></div>` : ''}
    <div class="stats">${stat('Solves', null).replace('–', list.length)}${stat('Mean', mean)}${stat('Best', ok.length ? Math.min(...ok) : null)}${stat('Worst', ok.length ? Math.max(...ok) : null)}${stat('σ', sd)}
      ${stat('ao5', avgN(list, 5), bestRolling(list, 5))}${stat('ao12', avgN(list, 12), bestRolling(list, 12))}${stat('ao50', avgN(list, 50), bestRolling(list, 50))}${stat('ao100', avgN(list, 100), bestRolling(list, 100))}</div>
    <h3>Progress</h3>
    <div class="legend"><span><i style="background:#338ced"></i>Single</span><span><i style="background:#e76624"></i>ao5</span><span><i style="background:#00a888"></i>ao12</span></div>
    <div class="fig" id="figTrend"><svg></svg></div>
    <h3>Distribution</h3>
    <div class="fig" id="figHist" style="height:180px"><svg></svg></div>
    <h3>History <small>${list.length}</small></h3>
    ${list.length ? `<table class="hist"><thead><tr><th>#</th><th>Time</th><th>ao5</th><th>ao12</th><th>Date</th></tr></thead><tbody id="tHist"></tbody></table><div class="row" style="margin-top:8px"><button class="btn sm" id="tMore">Show more</button></div>` : '<div class="empty">No solves in this session yet.</div>'}`;
  // history table
  const r5 = rolling(list, 5), r12 = rolling(list, 12);
  let shown = 0;
  const more = () => {
    const tb = $('#tHist'); if (!tb) return; const rows = [];
    for (let i = list.length - 1 - shown, c = 0; i >= 0 && c < 50; i--, c++, shown++) {
      const s = list[i]; rows.push(`<tr data-id="${s.id}"><td>${i + 1}</td><td>${fmtT(solveMs(s))}${s.pen === '+2' ? '<span class="pen">+</span>' : ''}</td><td>${r5[i] == null ? '–' : fmtT(r5[i])}</td><td>${r12[i] == null ? '–' : fmtT(r12[i])}</td><td>${new Date(s.ts).toLocaleDateString()}</td></tr>`);
    }
    tb.insertAdjacentHTML('beforeend', rows.join('')); const mb = $('#tMore'); if (mb) mb.classList.toggle('hidden', shown >= list.length);
  };
  more(); const mb = $('#tMore'); if (mb) mb.onclick = more;
  const tb = $('#tHist'); if (tb) tb.onclick = e => { const tr = e.target.closest('tr'); if (tr) solveDetail(S.solves.find(s => s.id === tr.dataset.id)); };
  $('#tNew').onclick = newScramble;
  $('#tAlgs').onclick = () => setDrawer(true);
  $('#tShow').onclick = () => { cancelAnims(); stopPlay(); S.puz.reset(); S.puz.applySeq(S.puz.parse(T.scramble).moves); P.moves = []; P.title = 'Scramble'; P.setup = S.puz.snapshot(); syncAll(); renderTape(); if (window.innerWidth < 960) window.scrollTo({ top: 0, behavior: 'smooth' }); };
  $('#tCopy').onclick = () => navigator.clipboard?.writeText(T.scramble).then(() => toast('Scramble copied'), () => toast('Copy not allowed here'));
  $('#tInsp').onchange = e => { S.settings.inspection = e.target.checked; saveSettings(); };
  $('#tInspS').onchange = e => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 120) { S.settings.inspSecs = v; saveSettings(); } else e.target.value = S.settings.inspSecs; };
  $('#tFull').onchange = e => { S.settings.fullTimer = e.target.checked; saveSettings(); };
  $('#tSess').onchange = e => {
    if (e.target.value === '__new') { modal(`<h2>New session</h2><input type="text" id="sn" maxlength="30" placeholder="e.g. One-handed"><div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Create</button></div>`, (m, close) => { m.querySelector('[data-x]').onclick = () => { close(); renderTimer(); }; m.querySelector('[data-ok]').onclick = () => { const v = m.querySelector('#sn').value.trim(); if (v) { S.settings.session[S.pkey] = v; saveSettings(); } close(); renderTimer(); }; }); return; }
    S.settings.session[S.pkey] = e.target.value; saveSettings(); renderTimer();
  };
  el.querySelectorAll('[data-pen]').forEach(b => b.onclick = async () => { last.pen = b.dataset.pen; await DB.put('solves', last); renderTimer(); });
  const dl = el.querySelector('[data-dlast]'); if (dl) dl.onclick = async () => { S.solves = S.solves.filter(s => s.id !== last.id); await DB.del('solves', last.id); renderTimer(); };
  const pad = $('#tPad');
  pad.onpointerdown = e => { e.preventDefault(); armDown(); };
  pad.onpointerup = e => { e.preventDefault(); armUp(); };
  pad.onpointercancel = () => armReset();
  drawTrend(list); drawHist(list);
}
function solveDetail(s) {
  modal(`<h2>${fmtT(solveMs(s))}</h2><p class="kv">${new Date(s.ts).toLocaleString()} · ${esc(s.session || 'Main')}</p><div class="scr" style="margin-top:8px">${esc(s.scramble)}</div>
    <div class="row" style="margin-top:12px"><button class="btn sm" data-p="ok">No penalty</button><button class="btn sm" data-p="+2">+2</button><button class="btn sm" data-show>Show scramble</button></div>
    <div class="acts"><button class="btn danger" data-del>Delete</button><button class="btn pri" data-x>Done</button></div>`, (m, close) => {
    m.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { s.pen = b.dataset.p; await DB.put('solves', s); close(); renderTimer(); });
    m.querySelector('[data-show]').onclick = () => { close(); cancelAnims(); S.puz.reset(); S.puz.applySeq(S.puz.parse(s.scramble).moves); P.moves = []; P.title = 'Scramble'; P.setup = S.puz.snapshot(); syncAll(); renderTape(); };
    m.querySelector('[data-del]').onclick = async () => { S.solves = S.solves.filter(x => x.id !== s.id); await DB.del('solves', s.id); close(); renderTimer(); };
    m.querySelector('[data-x]').onclick = close;
  });
}
function tDisp(txt, cls) { [$('#tDisp'), $('#toverT')].forEach(d => { if (!d) return; d.textContent = txt; d.className = 'tdisp' + (cls ? ' ' + cls : ''); }); }
function armDown() {
  if (T.state === 'running') return stopTimer();
  if (T.state !== 'idle' && T.state !== 'inspect') return;
  T.prev = T.state; T.state = 'holding'; tDisp(T.prev === 'inspect' ? ($('#tDisp') || $('#toverT')).textContent : '0.00', 'hold');
  clearTimeout(T.holdT); T.holdT = setTimeout(() => { if (T.state === 'holding') { T.state = 'ready'; tDisp('0.00', 'ready'); } }, S.settings.inspection && T.prev !== 'inspect' ? 0 : 300);
}
function armUp() {
  clearTimeout(T.holdT);
  if (T.state === 'ready') { if (S.settings.inspection && T.prev !== 'inspect') startInspection(); else startTimer(); }
  else if (T.state === 'holding') { T.state = T.prev === 'inspect' ? 'inspect' : 'idle'; if (T.state === 'idle') tDisp('0.00'); }
}
function armReset() { clearTimeout(T.holdT); if (T.state === 'holding' || T.state === 'ready') { T.state = 'idle'; tDisp('0.00'); } }
function showOver(on, hint) {
  const ov = $('#tover');
  if (on && !S.settings.fullTimer) on = false;
  ov.classList.toggle('hidden', !on); $('#toverH').textContent = hint || '';
  if (on) renderOvInfo();
}
// what the full-screen timer shows besides the time (algorithm while drilling / reviewing)
function renderOvInfo() {
  const box = $('#ovInfo'), mb = $('#ovMoves');
  const learnSid = S.tab === 'learn' ? (L.view === 'drill' ? L.sid : L.view === 'review' ? L.queue[L.qi] : null) : null;
  const info = learnSid ? algInfo(learnSid) : null;
  mb.classList.toggle('hidden', !info);
  if (!info) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  const review = L.view === 'review', showMoves = review ? L.ovShow : (L.ovShow ?? !L.hideMoves);
  mb.textContent = showMoves ? 'Hide algorithm' : 'Show algorithm';
  box.classList.remove('hidden');
  box.innerHTML = `<div class="qthumb">${thumbFor(info.pk, info.set, info.alg)}</div>${!review || L.showName || showMoves ? `<b>${esc(dispName(learnSid, info.name))}</b>` : ''}${showMoves ? `<div class="calg">${algTextHTML(info.alg, info.pk)}</div>` : ''}`;
}
function startInspection() {
  T.state = 'inspect'; T.insp = performance.now(); showOver(true, 'Inspecting — hold and release to start early; the timer starts on its own at 0');
  const secs = S.settings.inspSecs || 15;
  const tick = () => {
    if (T.state !== 'inspect' && T.state !== 'holding' && T.state !== 'ready') return;
    const left = secs - (performance.now() - T.insp) / 1000;
    if (left <= 0) { clearTimeout(T.holdT); startTimer(); return; }
    if (T.state === 'inspect') tDisp(String(Math.ceil(left)));
    T.raf = requestAnimationFrame(tick);
  };
  tick();
}
function startTimer() {
  T.inspPen = 'ok';
  T.state = 'running'; T.start = performance.now(); showOver(true, 'Tap or press any key to stop');
  cancelAnimationFrame(T.raf);
  const tick = () => { if (T.state !== 'running') return; tDisp(fmtT(performance.now() - T.start)); T.raf = requestAnimationFrame(tick); };
  tick();
}
async function stopTimer() {
  const ms = Math.round(performance.now() - T.start); T.state = 'cooldown'; cancelAnimationFrame(T.raf);
  tDisp(fmtT(ms)); showOver(false);
  const s = { id: uid(), puzzle: S.pkey, session: session(), ms, pen: T.inspPen || 'ok', scramble: T.scramble, ts: Date.now() };
  S.solves.push(s); await DB.put('solves', s);
  newScramble(); setTimeout(() => { T.state = 'idle'; }, 400); renderTimer();
}
function initTimerKeys() {
  window.addEventListener('keydown', e => {
    if ($('#modal').classList.contains('hidden') === false) return;
    if (ltActive() && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) {
      if (LT.state === 'running') { e.preventDefault(); ltStop(); return; }
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) ltDown(); }
      return;
    }
    if (S.tab !== 'timer') return;
    if (/input|textarea|select/i.test(document.activeElement?.tagName || '')) return;
    if (T.state === 'running') { e.preventDefault(); stopTimer(); return; }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) armDown(); }
    if (e.code === 'Escape') { armReset(); if (T.state === 'inspect') { T.state = 'idle'; showOver(false); tDisp('0.00'); } }
  });
  window.addEventListener('keyup', e => { if (e.code !== 'Space') return; if (ltActive()) { e.preventDefault(); ltUp(); } else if (S.tab === 'timer') { e.preventDefault(); armUp(); } });
  const ov = $('#tover');
  ov.addEventListener('pointerdown', e => { if (e.target.closest('.otools')) return; e.preventDefault(); if (LT.state === 'running') ltStop(); else armDown(); });
  ov.addEventListener('pointerup', e => { if (e.target.closest('.otools')) return; e.preventDefault(); if (LT.state === 'cool') return; armUp(); });
  $('#ovDrawer').onclick = () => setDrawer(!drawerOpen());
  $('#ovMoves').onclick = () => { const review = L.view === 'review'; const cur = review ? !!L.ovShow : (L.ovShow ?? !L.hideMoves); L.ovShow = !cur; renderOvInfo(); };
}
/* charts */
function niceTicks(lo, hi, n) { const span = hi - lo || 1, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0))), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0); const out = []; const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step; for (let v = a; v <= b + 1e-9; v += step) out.push(+v.toFixed(6)); return out; }
function chartFrame(fig, draw) { const svg = fig.querySelector('svg'); const run = () => { if (fig.clientWidth < 80 || fig.clientHeight < 60) return; draw(svg, fig.clientWidth, fig.clientHeight); }; if (fig._ro) fig._ro.disconnect(); fig._ro = new ResizeObserver(run); fig._ro.observe(fig); run(); }
function drawTrend(list) {
  const fig = $('#figTrend'); if (!fig) return;
  chartFrame(fig, (svg, W, H) => {
    fig.querySelectorAll('.tip').forEach(t => t.remove());
    if (list.length < 2) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" style="fill:var(--mut)" font-size="13">Do a couple of solves to see your progress</text>`; return; }
    const sing = list.map(s => isFinite(solveMs(s)) ? solveMs(s) / 1000 : null), a5 = rolling(list, 5).map(v => v != null && isFinite(v) ? v / 1000 : null), a12 = rolling(list, 12).map(v => v != null && isFinite(v) ? v / 1000 : null);
    const vals = sing.filter(v => v != null); const lo = Math.min(...vals), hi = Math.max(...vals);
    const ticks = niceTicks(Math.max(0, lo - (hi - lo) * 0.08), hi + (hi - lo) * 0.08, W < 520 ? 3 : 5);
    const y0 = ticks[0], y1 = ticks[ticks.length - 1], L = 44, R = 12, Tp = 12, B = 24;
    const x = i => L + (W - L - R) * (list.length === 1 ? 0.5 : i / (list.length - 1)), y = v => Tp + (H - Tp - B) * (1 - (v - y0) / (y1 - y0 || 1));
    const path = arr => { let d = '', pen = false; arr.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; }); return d; };
    let h = ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" style="stroke:var(--line)"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" style="fill:var(--mut)" font-size="11">${(Math.abs(t - Math.round(t)) > 1e-6 ? t.toFixed(1) : t.toFixed(0))}s</text>`).join('');
    h += `<text x="${W - R}" y="${H - 6}" text-anchor="end" style="fill:var(--mut)" font-size="11">solve ${list.length}</text><text x="${L}" y="${H - 6}" style="fill:var(--mut)" font-size="11">1</text>`;
    h += `<path d="${path(sing)}" fill="none" stroke="#338ced" stroke-width="1.5" opacity=".55"/>`;
    if (list.length <= 150) h += sing.map((v, i) => v == null ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="2.6" fill="#338ced"/>`).join('');
    h += `<path d="${path(a5)}" fill="none" stroke="#e76624" stroke-width="2"/><path d="${path(a12)}" fill="none" stroke="#00a888" stroke-width="2"/>`;
    h += `<line id="xh" y1="${Tp}" y2="${H - B}" stroke="#9ba2b0" stroke-dasharray="3 3" opacity="0"/><rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" id="hit"/>`;
    svg.innerHTML = h;
    const tip = document.createElement('div'); tip.className = 'tip hidden'; fig.appendChild(tip);
    const hit = svg.querySelector('#hit'), xh = svg.querySelector('#xh');
    const move = e => { const r = svg.getBoundingClientRect(); const i = Math.max(0, Math.min(list.length - 1, Math.round((e.clientX - r.left - L) / (W - L - R) * (list.length - 1)))); xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('opacity', 1); tip.classList.remove('hidden'); tip.innerHTML = `#${i + 1} · ${fmtT(solveMs(list[i]))}<br>ao5 ${a5[i] == null ? '–' : a5[i].toFixed(2)} · ao12 ${a12[i] == null ? '–' : a12[i].toFixed(2)}`; const tx = Math.min(W - tip.offsetWidth - 4, Math.max(4, x(i) + 10)); tip.style.left = tx + 'px'; tip.style.top = '6px'; };
    hit.onpointermove = move; hit.onpointerdown = move; hit.onpointerleave = () => { xh.setAttribute('opacity', 0); tip.classList.add('hidden'); };
  });
}
function drawHist(list) {
  const fig = $('#figHist'); if (!fig) return;
  chartFrame(fig, (svg, W, H) => {
    fig.querySelectorAll('.tip').forEach(t => t.remove());
    const v = list.map(solveMs).filter(isFinite).map(x => x / 1000);
    if (v.length < 3) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" style="fill:var(--mut)" font-size="13">Needs at least 3 solves</text>`; return; }
    const lo = Math.floor(Math.min(...v)), hi = Math.ceil(Math.max(...v)) + 1e-9, nb = Math.min(W < 520 ? 10 : 18, Math.max(4, Math.ceil(Math.sqrt(v.length) * 1.5)));
    const bw = (hi - lo) / nb || 1, bins = new Array(nb).fill(0); v.forEach(x => bins[Math.min(nb - 1, Math.floor((x - lo) / bw))]++);
    const mx = Math.max(...bins), L = 12, R = 12, Tp = 12, B = 24, cw = (W - L - R) / nb;
    let h = bins.map((c, i) => { const bh = (H - Tp - B) * c / mx; return `<rect data-i="${i}" x="${(L + i * cw + 1).toFixed(1)}" y="${(H - B - bh).toFixed(1)}" width="${Math.max(1, cw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="#338ced"/>`; }).join('');
    h += `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" style="stroke:var(--line)"/><text x="${L}" y="${H - 6}" style="fill:var(--mut)" font-size="11">${lo}s</text><text x="${W - R}" y="${H - 6}" text-anchor="end" style="fill:var(--mut)" font-size="11">${(lo + bw * nb).toFixed(1)}s</text>`;
    h += bins.map((c, i) => `<rect data-i="${i}" x="${L + i * cw}" y="0" width="${cw}" height="${H - B}" fill="transparent"/>`).join('');
    svg.innerHTML = h;
    const tip = document.createElement('div'); tip.className = 'tip hidden'; fig.appendChild(tip);
    svg.onpointermove = svg.onpointerdown = e => { const r = e.target.closest('rect[data-i]'); if (!r) return; const i = +r.dataset.i; tip.classList.remove('hidden'); tip.textContent = `${(lo + i * bw).toFixed(1)}–${(lo + (i + 1) * bw).toFixed(1)}s: ${bins[i]} solve${bins[i] === 1 ? '' : 's'}`; tip.style.left = Math.min(W - tip.offsetWidth - 4, L + i * cw) + 'px'; tip.style.top = '6px'; };
    svg.onpointerleave = () => tip.classList.add('hidden');
  });
}

/* ================= learning: mastery, spaced repetition, drills ================= */
const LV_NAMES = ['New', 'Learning', 'Familiar', 'Proficient', 'Mastered'];
const LV_COL = ['#4a5060', '#ff8a3d', '#ffd500', '#00a888', '#19c37d'];
const DAY = 864e5;
let ALGIDX = null;
function algIndex() {
  if (ALGIDX) return ALGIDX;
  ALGIDX = new Map();
  for (const pk of PKEYS) for (const m of (ALGDB[pk] || [])) for (const set of m.sets) for (const g of groupsOf(pk, set)) for (const [n, a] of g.algs) {
    const sid = statusId(pk, set.id, n);
    if (!ALGIDX.has(sid)) ALGIDX.set(sid, { sid, pk, set, setId: set.id, setName: set.name, method: m.name, group: g.name, name: n, alg: a });
  }
  return ALGIDX;
}
function algInfo(sid) {
  if (sid.startsWith('c:')) {
    const c = S.algs.find(x => 'c:' + x.id === sid); if (!c) return null;
    const set = (ALGDB[c.puzzle] || []).flatMap(m => m.sets).find(s => s.id === c.set) || { id: 'custom', name: 'My algorithms', thumb: kindOf(c.puzzle) === 'mega' ? 'megatop' : 'iso', mask: 'll' };
    return { sid, pk: c.puzzle, set, setId: set.id, setName: set.name, method: 'Mine', group: c.group || '', name: c.name, alg: c.alg, custom: c };
  }
  return algIndex().get(sid) || null;
}
const mcCache = new Map();
function moveCount(info) {
  const k = info.pk + '|' + info.alg; if (mcCache.has(k)) return mcCache.get(k);
  const puz = thumbPuz['txt' + info.pk] || (thumbPuz['txt' + info.pk] = new Core.Puzzle(info.pk === 'twisty' || info.pk === 'mirror' ? '3x3' : info.pk));
  const r = puz.parse(info.alg, S.elements); const n = r.err ? 10 : r.moves.filter(m => !/^[xyz]$/.test(m.base)).length;
  mcCache.set(k, n); return n;
}
const targetMs = info => info ? Math.round((S.settings.recog + moveCount(info) / S.settings.tps) * 1000) : 3000;
function mastery(sid) {
  const recs = S.pBySid[sid] || [], info = algInfo(sid), t = targetMs(info);
  const ok = recs.filter(r => r.ok && r.ms), last = ok.slice(-5);
  const avg = last.length ? last.reduce((a, r) => a + r.ms, 0) / last.length : null;
  const best = ok.length ? Math.min(...ok.map(r => r.ms)) : null;
  const card = S.srs[sid];
  let level = recs.length ? 1 : 0;
  if (avg && ok.length >= 3 && avg <= 2 * t) level = 2;
  if (avg && ok.length >= 3 && avg <= 1.25 * t) level = 3;
  if (avg && ok.length >= 5 && avg <= t && (!card || card.reps >= 3)) level = 4;
  return { level, label: LV_NAMES[level], avg, best, target: t, attempts: recs.length, okCount: ok.length, rate: recs.length ? ok.length / recs.length : null };
}
async function enroll(sid) { if (S.srs[sid]) return; const c = { id: sid, ease: 2.5, interval: 0, due: Date.now(), reps: 0, lapses: 0, added: Date.now() }; S.srs[sid] = c; await DB.put('srs', c); }
async function unenroll(sid) { if (!S.srs[sid]) return; delete S.srs[sid]; await DB.del('srs', sid); }
const GRADES = [{ k: 0, name: 'Again' }, { k: 1, name: 'Hard' }, { k: 2, name: 'Good' }, { k: 3, name: 'Easy' }];
function suggestGrade(ms, t) { if (ms == null) return null; if (ms <= 0.75 * t) return 3; if (ms <= 1.25 * t) return 2; if (ms <= 2.5 * t) return 1; return 0; }
function schedule(card, g) { // SM-2 style, returns new card (not saved)
  const c = Object.assign({}, card), now = Date.now();
  if (g === 0) { c.reps = 0; c.lapses++; c.interval = 0; c.ease = Math.max(1.3, c.ease - 0.2); c.due = now + 10 * 60e3; return c; }
  if (g === 1) { c.interval = Math.max(1, c.interval * 1.2); c.ease = Math.max(1.3, c.ease - 0.15); }
  if (g === 2) c.interval = c.reps === 0 ? 1 : c.reps === 1 ? 3 : c.interval * c.ease;
  if (g === 3) { c.interval = c.reps === 0 ? 3 : c.interval * c.ease * 1.3; c.ease += 0.15; }
  c.reps++; c.interval = Math.round(c.interval * 10) / 10; c.due = now + c.interval * DAY; c.last = now; return c;
}
const ivlText = d => d < 1 ? '10 min' : d < 30 ? Math.round(d) + ' d' : d < 365 ? (d / 30).toFixed(1) + ' mo' : (d / 365).toFixed(1) + ' y';
const dueText = due => { const d = due - Date.now(); if (d <= 0) return 'now'; if (d < 3600e3) return Math.ceil(d / 60e3) + ' min'; if (d < DAY) return Math.round(d / 3600e3) + ' h'; return ivlText(d / DAY); };
async function addPractice(sid, ms, ok, mode, grade) {
  const r = { id: uid(), sid, ms, ok, mode, grade, ts: Date.now() };
  S.practice.push(r); (S.pBySid[sid] = S.pBySid[sid] || []).push(r); await DB.put('practice', r); return r;
}
function indexPractice() { S.pBySid = {}; S.practice.sort((a, b) => a.ts - b.ts).forEach(r => (S.pBySid[r.sid] = S.pBySid[r.sid] || []).push(r)); }
function showOnCube(info, name) {
  if (info.pk !== S.pkey) setPuzzle(info.pk);
  loadAlg(info.alg, name || dispName(info.sid, info.name), 'case');
}

/* ----- learn timer (drill & review) ----- */
const LT = { state: 'idle', start: 0, holdT: 0, raf: 0, onStop: null };
function ltDisp(txt, cls) { [$('#ltDisp'), $('#toverT')].forEach(d => { if (!d) return; d.textContent = txt; d.className = (d.id === 'ltDisp' ? 'tdisp' : 'tdisp') + (cls ? ' ' + cls : ''); }); }
function ltActive() { return S.tab === 'learn' && (L.view === 'drill' || (L.view === 'review' && L.stage === 'time')) && $('#ltDisp'); }
function ltDown() {
  if (LT.state === 'running') return ltStop();
  if (LT.state !== 'idle') return;
  LT.state = 'holding'; ltDisp('0.00', 'hold');
  clearTimeout(LT.holdT); LT.holdT = setTimeout(() => { if (LT.state === 'holding') { LT.state = 'ready'; ltDisp('0.00', 'ready'); } }, 300);
}
function ltUp() {
  clearTimeout(LT.holdT);
  if (LT.state === 'ready') { LT.state = 'running'; LT.start = performance.now(); showOver(true, 'Tap the time or press any key to stop'); const tick = () => { if (LT.state !== 'running') return; ltDisp(fmtT(performance.now() - LT.start)); LT.raf = requestAnimationFrame(tick); }; tick(); }
  else if (LT.state === 'holding') { LT.state = 'idle'; ltDisp('0.00'); }
}
function ltStop() {
  const ms = Math.round(performance.now() - LT.start); LT.state = 'cool'; cancelAnimationFrame(LT.raf); showOver(false); ltDisp(fmtT(ms));
  setTimeout(() => { LT.state = 'idle'; }, 350);
  LT.onStop && LT.onStop(ms);
}
function bindPad(pad) {
  if (!pad) return;
  pad.onpointerdown = e => { e.preventDefault(); ltDown(); };
  pad.onpointerup = e => { e.preventDefault(); ltUp(); };
  pad.onpointercancel = () => { clearTimeout(LT.holdT); if (LT.state !== 'running') { LT.state = 'idle'; ltDisp('0.00'); } };
}

/* ----- learn tab ----- */
const L = { view: 'dash', sid: null, hideMoves: false, queue: [], qi: 0, stage: 'time', lastMs: null, results: [] };
function openDrill(sid) { L.view = 'drill'; L.sid = sid; L.hideMoves = false; L.ovShow = undefined; setTab('learn', true); const info = algInfo(sid); if (info) showOnCube(info); }
function renderLearn() { if (L.view === 'drill') return renderDrill(); if (L.view === 'review') return renderReview(); renderDash(); }
function setsFor(pk) { return (ALGDB[pk] || []).flatMap(m => (pk === 'twisty' ? m.sets.filter(st => !st.variants || st.variants.includes(S.variant)) : m.sets).map(set => ({ m, set }))); }
function renderDash() {
  const el = $('#tab-learn'), now = Date.now(), cards = Object.values(S.srs);
  const due = cards.filter(c => c.due <= now), today = new Date(); today.setHours(0, 0, 0, 0);
  const todayRecs = S.practice.filter(r => r.ts >= today.getTime());
  const daysWith = new Set(S.practice.map(r => new Date(r.ts).toDateString()));
  let streak = 0; { const d = new Date(today); if (!daysWith.has(d.toDateString())) d.setDate(d.getDate() - 1); while (daysWith.has(d.toDateString()) && streak < 3650) { streak++; d.setDate(d.getDate() - 1); } }
  const lv = cards.map(c => mastery(c.id).level);
  // courses: sets with any enrolled alg
  const courseMap = new Map();
  for (const c of cards) { const info = algInfo(c.id); if (!info) continue; const k = info.pk + '|' + info.setId; if (!courseMap.has(k)) courseMap.set(k, { pk: info.pk, set: info.set, setName: info.setName }); }
  const courses = [...courseMap.values()].map(co => {
    const all = [...algIndex().values()].filter(x => x.pk === co.pk && x.setId === co.set.id).map(x => x.sid).concat(S.algs.filter(a => a.puzzle === co.pk && a.set === co.set.id).map(a => 'c:' + a.id));
    const counts = [0, 0, 0, 0, 0]; all.forEach(sid => counts[mastery(sid).level]++);
    return Object.assign(co, { all, counts, enrolled: all.filter(sid => S.srs[sid]).length, due: all.filter(sid => S.srs[sid] && S.srs[sid].due <= now).length });
  });
  const rows = cards.map(c => ({ c, info: algInfo(c.id), m: mastery(c.id) })).filter(r => r.info).sort((a, b) => a.m.level - b.m.level || a.c.due - b.c.due);
  const tile = (k, v, b) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div>${b ? `<div class="b">${b}</div>` : ''}</div>`;
  const practiceMin = Math.round(todayRecs.reduce((a, r) => a + (r.ms || 0), 0) / 60000 * 10) / 10;
  el.innerHTML = `
    <div class="row" style="justify-content:space-between"><h2>Learning</h2><button class="btn sm" id="lSettings">Targets</button></div>
    <p class="note">Algorithms you add to study come back on a spaced-repetition schedule. Time yourself on a real cube: mastery is judged by your recent times against a target for each algorithm.</p>
    <div class="stats">${tile('Due now', due.length)}${tile('Studying', cards.length)}${tile('Mastered', lv.filter(x => x === 4).length)}${tile('Today', todayRecs.length, practiceMin + ' min timed')}${tile('Streak', streak + ' d')}</div>
    <div class="row"><button class="btn pri" id="lReview" ${due.length ? '' : 'disabled'}>${due.length ? `Start review · ${Math.min(due.length, S.settings.sessionSize)} due` : 'Nothing due'}</button>
      <button class="btn" id="lWeak" ${cards.length ? '' : 'disabled'}>Practise weakest</button><button class="btn" id="lCram" ${cards.length ? '' : 'disabled'}>Review all (cram)</button></div>
    <h3>Courses <small>${courses.length}</small></h3>
    <div class="row" style="margin-bottom:8px"><select id="lAddSet" style="flex:1" aria-label="Choose a set to study">${PKEYS.flatMap(pk => setsFor(pk).filter(x => x.set.verify !== undefined || true).map(({ m, set }) => `<option value="${pk}|${m.id}|${set.id}">${esc(Core.PUZZLES[pk].name)} · ${esc(m.name)} › ${esc(set.name)}</option>`)).join('')}</select><button class="btn" id="lAdd">Study this set</button></div>
    <div class="courses">${courses.map(co => { const tot = co.all.length || 1; return `<div class="course"><div class="row" style="justify-content:space-between"><b>${esc(Core.PUZZLES[co.pk].name)} · ${esc(co.setName)}</b><span class="kv">${co.counts[4]}/${co.all.length} mastered</span></div>
      <div class="mbar" role="img" aria-label="Mastery: ${co.counts.map((n, i) => n + ' ' + LV_NAMES[i]).join(', ')}">${[4, 3, 2, 1, 0].map(i => co.counts[i] ? `<span style="width:${co.counts[i] / tot * 100}%;background:${LV_COL[i]}" title="${LV_NAMES[i]}: ${co.counts[i]}"></span>` : '').join('')}</div>
      <div class="kv">${co.enrolled} studying · ${co.due} due</div>
      <div class="row"><button class="btn sm" data-cr="${co.pk}|${co.set.id}" ${co.due ? '' : 'disabled'}>Review set</button><button class="btn sm" data-cb="${co.pk}|${co.set.id}">Browse</button></div></div>`; }).join('') || '<div class="empty">No courses yet. Pick a set above, or tap the circle on any algorithm card to add it to study.</div>'}</div>
    <div class="legend" style="margin-top:12px">${LV_NAMES.map((n, i) => `<span><i style="background:${LV_COL[i]};height:8px;width:8px;border-radius:50%"></i>${n}</span>`).join('')}</div>
    <h3>Activity <small>last 30 days</small></h3>
    <div class="fig" id="figAct" style="height:170px"><svg></svg></div>
    <h3>Algorithms in study <small>${rows.length}</small></h3>
    ${rows.length ? `<table class="lt"><thead><tr><th>Algorithm</th><th>Level</th><th>Avg (5)</th><th class="hide-s">Best</th><th>Target</th><th class="hide-s">Tries</th><th>Next</th></tr></thead><tbody>${rows.map(({ c, info, m }) => `<tr data-sid="${esc(c.id)}"><td><b>${esc(dispName(c.id, info.name))}</b><div class="kv">${esc(Core.PUZZLES[info.pk].name)} · ${esc(info.setName)}</div></td><td><span class="lv"><i style="background:${LV_COL[m.level]}"></i>${m.label}</span></td><td class="${m.avg ? (m.avg <= m.target ? 'good' : m.avg <= 1.25 * m.target ? '' : 'warnc') : ''}">${m.avg ? fmtT(m.avg) : '–'}</td><td class="hide-s">${m.best ? fmtT(m.best) : '–'}</td><td>${fmtT(m.target)}</td><td class="hide-s">${m.attempts}</td><td>${dueText(c.due)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nothing in study yet.</div>'}`;
  $('#lReview').onclick = () => startReview(due);
  $('#lCram').onclick = () => startReview(cards.slice().sort((a, b) => a.due - b.due), true);
  $('#lWeak').onclick = () => startReview(rows.slice(0, S.settings.sessionSize).map(r => r.c), true);
  $('#lAdd').onclick = async () => {
    const [pk, mid, setId] = $('#lAddSet').value.split('|'); const set = setsFor(pk).find(x => x.m.id === mid && x.set.id === setId).set;
    const sids = groupsOf(pk, set).flatMap(g => g.algs.map(([n]) => statusId(pk, set.id, n)));
    for (const sid of sids) await enroll(sid); toast(`${sids.length} algorithms added`); renderDash();
  };
  el.querySelectorAll('[data-cr]').forEach(b => b.onclick = () => { const [pk, sid] = b.dataset.cr.split('|'); startReview(cards.filter(c => { const i = algInfo(c.id); return i && i.pk === pk && i.setId === sid && c.due <= now; })); });
  el.querySelectorAll('[data-cb]').forEach(b => b.onclick = () => {
    const [pk, setId] = b.dataset.cb.split('|'); const x = setsFor(pk).find(y => y.set.id === setId);
    if (pk !== S.pkey) setPuzzle(pk); if (x) { S.method[pk] = x.m.id; S.set[pk + ':' + x.m.id] = setId; } setTab('algs', true);
  });
  const tb = el.querySelector('table.lt tbody'); if (tb) tb.onclick = e => { const tr = e.target.closest('tr[data-sid]'); if (tr) openDrill(tr.dataset.sid); };
  $('#lSettings').onclick = targetSettings;
  drawActivity();
}
function targetSettings() {
  modal(`<h2>Targets & sessions</h2><p class="note">Target time for an algorithm = recognition time + moves ÷ turns per second. Mastered means your last 5 timed attempts average at or under target, with at least 3 successful reviews.</p>
    <div class="grid2"><div><label class="f" for="tTps">Turns per second</label><input type="text" inputmode="decimal" id="tTps" value="${S.settings.tps}"></div><div><label class="f" for="tRec">Recognition (s)</label><input type="text" inputmode="decimal" id="tRec" value="${S.settings.recog}"></div></div>
    <label class="f" for="tSess">Cards per review session</label><input type="text" inputmode="numeric" id="tSess" value="${S.settings.sessionSize}">
    <div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div>`, (m, close) => {
    m.querySelector('[data-x]').onclick = close;
    m.querySelector('[data-ok]').onclick = () => {
      const tps = parseFloat(m.querySelector('#tTps').value), rec = parseFloat(m.querySelector('#tRec').value), ss = parseInt(m.querySelector('#tSess').value, 10);
      if (tps > 0.3 && tps < 20) S.settings.tps = tps; if (rec >= 0 && rec < 10) S.settings.recog = rec; if (ss > 0 && ss < 500) S.settings.sessionSize = ss;
      saveSettings(); close(); renderLearn();
    };
  });
}
function drawActivity() {
  const fig = $('#figAct'); if (!fig) return;
  const days = []; const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  for (let i = 29; i >= 0; i--) { const d = new Date(t0); d.setDate(d.getDate() - i); days.push({ d, n: 0, ok: 0 }); }
  S.practice.forEach(r => { const d = new Date(r.ts); d.setHours(0, 0, 0, 0); const k = days.find(x => x.d.getTime() === d.getTime()); if (k) { k.n++; if (r.ok) k.ok++; } });
  chartFrame(fig, (svg, W, H) => {
    fig.querySelectorAll('.tip').forEach(t => t.remove());
    const mx = Math.max(1, ...days.map(x => x.n)), L = 12, R = 12, Tp = 14, B = 24, cw = (W - L - R) / days.length;
    let h = days.map((x, i) => { const bh = (H - Tp - B) * x.n / mx; return `<rect x="${(L + i * cw + 1).toFixed(1)}" y="${(H - B - bh).toFixed(1)}" width="${Math.max(1, cw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="#338ced"/>`; }).join('');
    h += `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" style="stroke:var(--line)"/><text x="${L}" y="${H - 6}" style="fill:var(--mut)" font-size="11">${days[0].d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" style="fill:var(--mut)" font-size="11">today</text>`;
    h += `<text x="${L}" y="11" style="fill:var(--mut)" font-size="11">${mx} max</text>`;
    h += days.map((x, i) => `<rect data-i="${i}" x="${L + i * cw}" y="0" width="${cw}" height="${H - B}" fill="transparent"/>`).join('');
    svg.innerHTML = h;
    const tip = document.createElement('div'); tip.className = 'tip hidden'; fig.appendChild(tip);
    svg.onpointermove = svg.onpointerdown = e => { const r = e.target.closest('rect[data-i]'); if (!r) return; const x = days[+r.dataset.i]; tip.classList.remove('hidden'); tip.textContent = `${x.d.toLocaleDateString()}: ${x.n} attempt${x.n === 1 ? '' : 's'}${x.n ? `, ${x.ok} correct` : ''}`; tip.style.left = Math.max(4, Math.min(W - tip.offsetWidth - 4, L + +r.dataset.i * cw - 40)) + 'px'; tip.style.top = '6px'; };
    svg.onpointerleave = () => tip.classList.add('hidden');
  });
}
function sparkSVG(recs, target) {
  const pts = recs.filter(r => r.ok && r.ms).slice(-30);
  if (pts.length < 2) return '';
  const W = 300, H = 70, vals = pts.map(r => r.ms), mx = Math.max(target * 1.2, ...vals), mn = 0;
  const x = i => 6 + (W - 12) * i / (pts.length - 1), y = v => 6 + (H - 12) * (1 - (v - mn) / (mx - mn));
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:80px;background:var(--card);border:1px solid var(--line);border-radius:10px" role="img" aria-label="Recent times against target"><line x1="6" x2="${W - 6}" y1="${y(target)}" y2="${y(target)}" stroke="#19c37d" stroke-dasharray="4 4"/><path d="${vals.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('')}" fill="none" stroke="#338ced" stroke-width="2"/>${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="2.5" fill="#338ced"/>`).join('')}</svg>`;
}
function renderDrill() {
  const el = $('#tab-learn'), info = algInfo(L.sid);
  if (!info) { L.view = 'dash'; return renderDash(); }
  const m = mastery(L.sid), card = S.srs[L.sid], recs = S.pBySid[L.sid] || [], nm = dispName(L.sid, info.name);
  const last = recs[recs.length - 1];
  el.innerHTML = `
    <div class="row" style="justify-content:space-between"><button class="btn sm" id="dBack">‹ Learning</button><span class="lv"><i style="background:${LV_COL[m.level]}"></i>${m.label}</span></div>
    <h2 style="margin-top:10px">${esc(nm)}</h2>${nm !== info.name ? `<div class="kv">Original name: ${esc(info.name)}</div>` : ''}
    <div class="kv">${esc(Core.PUZZLES[info.pk].name)} · ${esc(info.method)} › ${esc(info.setName)}${info.group ? ' · ' + esc(info.group) : ''}</div>
    <div class="qcard" style="margin-top:10px">
      <div class="qthumb" id="dThumb"></div>
      <div class="calg" style="font-size:17px;text-align:center">${L.hideMoves ? '<span class="kv">Moves hidden — tap “Show moves” to check</span>' : algTextHTML(info.alg, info.pk)}</div>
      <div class="row" style="justify-content:center"><button class="btn sm" id="dHide">${L.hideMoves ? 'Show moves' : 'Hide moves'}</button><button class="btn sm" id="dSetup">Set up case on 3D cube</button><button class="btn sm" id="dPlay">Watch solution</button></div>
    </div>
    <label class="row kv" style="gap:6px;justify-content:flex-end"><input type="checkbox" class="ltFull" ${S.settings.fullTimer ? 'checked' : ''}> Full screen while timing (the algorithm and drawer stay available)</label>
    <div class="tpad" id="ltPad" tabindex="0" aria-label="Drill timer: hold space or press and hold, release to start"><div class="tdisp" id="ltDisp">${last && last.ms ? fmtT(last.ms) : '0.00'}</div><div class="thint">Set up the case on your cube, then hold <b>space</b> or press and hold here. Target ${fmtT(m.target)}</div></div>
    ${last ? `<div class="row"><span class="kv">Last attempt ${last.ms ? fmtT(last.ms) : '–'}${last.ok ? '' : ' (failed)'}</span><button class="btn sm" id="dDnf">${last.ok ? 'Mark last as failed' : 'Mark last as OK'}</button><button class="btn sm danger" id="dDel">Delete last</button></div>` : ''}
    <div class="stats">${[['Attempts', m.attempts], ['Success', m.rate == null ? '–' : Math.round(m.rate * 100) + '%'], ['Best', m.best ? fmtT(m.best) : '–'], ['Avg of 5', m.avg ? fmtT(m.avg) : '–'], ['Target', fmtT(m.target)], ['Next review', card ? dueText(card.due) : 'not studying']].map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v" style="font-size:17px">${v}</div></div>`).join('')}</div>
    ${sparkSVG(recs, m.target) ? `<div class="legend"><span><i style="background:#338ced"></i>Your times</span><span><i style="background:#19c37d"></i>Target</span></div>${sparkSVG(recs, m.target)}` : '<p class="note">Time a few attempts to see your progress line.</p>'}
    <div class="row" style="margin-top:10px"><button class="btn" id="dStudy">${card ? 'Remove from study' : 'Add to study'}</button><button class="btn" id="dRename">Rename…</button></div>`;
  $('#dThumb').innerHTML = thumbFor(info.pk, info.set, info.alg);
  $('#dBack').onclick = () => { L.view = 'dash'; renderDash(); };
  $("#dHide").onclick = () => { L.hideMoves = !L.hideMoves; L.ovShow = undefined; renderDrill(); };
  $('#dSetup').onclick = () => showOnCube(info, nm);
  $('#dPlay').onclick = () => { showOnCube(info, nm); play(); };
  $('#dStudy').onclick = async () => { if (card) await unenroll(L.sid); else await enroll(L.sid); renderDrill(); };
  $('#dRename').onclick = () => renameAlg(L.sid, info.name, renderDrill);
  const dn = $('#dDnf'); if (dn) dn.onclick = async () => { last.ok = !last.ok; await DB.put('practice', last); renderDrill(); };
  const dd = $('#dDel'); if (dd) dd.onclick = async () => { S.practice = S.practice.filter(r => r.id !== last.id); await DB.del('practice', last.id); indexPractice(); renderDrill(); };
  bindPad($('#ltPad'));
  el.querySelectorAll('.ltFull').forEach(c => c.onchange = () => { S.settings.fullTimer = c.checked; saveSettings(); });
  LT.onStop = async ms => { await addPractice(L.sid, ms, true, 'drill'); const t = mastery(L.sid).target; toast(ms <= t ? `${fmtT(ms)} — under target` : `${fmtT(ms)} — target ${fmtT(t)}`); renderDrill(); };
}
function startReview(cards, cram) {
  const q = cards.slice(0, S.settings.sessionSize).map(c => c.id).filter(sid => algInfo(sid));
  if (!q.length) return toast('Nothing to review');
  q.sort((a, b) => algInfo(a).pk.localeCompare(algInfo(b).pk));
  Object.assign(L, { view: 'review', queue: q, qi: 0, stage: 'time', lastMs: null, results: [], cram: !!cram, showName: false });
  setTab('learn', true); reviewSetup();
}
function reviewSetup() { L.ovShow = false; const sid = L.queue[L.qi], info = algInfo(sid); if (info) showOnCube(info, 'Review case ' + (L.qi + 1)); P.hidden = true; renderTape(); L.stage = 'time'; L.lastMs = null; renderReview(); }
function renderReview() {
  const el = $('#tab-learn');
  if (L.qi >= L.queue.length) {
    const ok = L.results.filter(r => r.grade > 0), timed = L.results.filter(r => r.ms);
    el.innerHTML = `<h2>Review complete</h2><div class="stats">${[['Reviewed', L.results.length], ['Correct', ok.length], ['Avg time', timed.length ? fmtT(timed.reduce((a, r) => a + r.ms, 0) / timed.length) : '–'], ['Under target', timed.filter(r => r.ms <= r.target).length]].map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>
      <table class="lt"><thead><tr><th>Algorithm</th><th>Time</th><th>Grade</th><th>Next</th></tr></thead><tbody>${L.results.map(r => `<tr data-sid="${esc(r.sid)}"><td>${esc(r.name)}</td><td>${r.ms ? fmtT(r.ms) : '–'}</td><td>${GRADES[r.grade].name}</td><td>${r.cram ? '–' : ivlText(r.ivl)}</td></tr>`).join('')}</tbody></table>
      <div class="row" style="margin-top:12px"><button class="btn pri" id="rDone">Back to learning</button></div>`;
    P.hidden = false; renderTape();
    $('#rDone').onclick = () => { L.view = 'dash'; renderDash(); };
    el.querySelector('tbody').onclick = e => { const tr = e.target.closest('tr[data-sid]'); if (tr) openDrill(tr.dataset.sid); };
    return;
  }
  const sid = L.queue[L.qi], info = algInfo(sid), m = mastery(sid), card = S.srs[sid] || { ease: 2.5, interval: 0, reps: 0, lapses: 0, due: Date.now() };
  const revealed = L.stage === 'grade', sug = suggestGrade(L.lastMs, m.target);
  if (revealed && P.hidden) { P.hidden = false; P.title = dispName(sid, info.name); renderTape(); }
  el.innerHTML = `
    <div class="row" style="justify-content:space-between"><button class="btn sm" id="rQuit">‹ End review</button><span class="kv">${L.qi + 1} / ${L.queue.length}${L.cram ? ' · cram (schedule unchanged)' : ''}</span></div>
    <div class="qcard" style="margin-top:10px">
      <div class="kv" style="text-align:center">${esc(Core.PUZZLES[info.pk].name)} · ${esc(info.setName)}${revealed || L.showName ? ' · <b>' + esc(dispName(sid, info.name)) + '</b>' : ''}</div>
      <div class="qthumb" id="rThumb"></div>
      ${revealed ? `<div class="calg" style="font-size:17px;text-align:center">${algTextHTML(info.alg, info.pk)}</div>` : '<p class="note" style="text-align:center;margin:0">Recognise the case, set it up on your cube (or use the 3D cube), then time yourself solving it.</p>'}
    </div>
    ${revealed ? `
      <div style="text-align:center;margin:12px 0"><div class="big ${L.lastMs == null ? '' : L.lastMs <= m.target ? 'good' : L.lastMs <= 1.25 * m.target ? '' : 'warnc'}">${L.lastMs == null ? 'not timed' : fmtT(L.lastMs)}</div><div class="kv">target ${fmtT(m.target)}</div></div>
      <div class="grades">${GRADES.map(g => `<button class="btn ${g.k === sug ? 'sug' : ''}" data-g="${g.k}"><b>${g.name}</b><small>${L.cram ? '' : ivlText(schedule(card, g.k).interval || 0)}</small></button>`).join('')}</div>
      <div class="row" style="margin-top:10px;justify-content:center"><button class="btn sm" id="rWatch">Watch solution</button></div>`
    : `
      <label class="row kv" style="gap:6px;justify-content:flex-end"><input type="checkbox" class="ltFull" ${S.settings.fullTimer ? 'checked' : ''}> Full screen while timing</label>
      <div class="tpad" id="ltPad" tabindex="0" aria-label="Review timer"><div class="tdisp" id="ltDisp">0.00</div><div class="thint">Hold <b>space</b> or press and hold, release to start · target ${fmtT(m.target)}</div></div>
      <div class="row" style="justify-content:center"><button class="btn" id="rForgot">I don't know it</button><button class="btn" id="rReveal">Reveal without timing</button><button class="btn sm" id="rName">${L.showName ? 'Hide name' : 'Show name'}</button></div>`}`;
  $('#rThumb').innerHTML = thumbFor(info.pk, info.set, info.alg);
  $('#rQuit').onclick = () => { L.qi = L.queue.length; renderReview(); };
  if (!revealed) {
    bindPad($('#ltPad'));
    el.querySelectorAll('.ltFull').forEach(c => c.onchange = () => { S.settings.fullTimer = c.checked; saveSettings(); });
    LT.onStop = ms => { L.lastMs = ms; L.stage = 'grade'; renderReview(); };
    $('#rForgot').onclick = () => { L.lastMs = null; L.forgot = true; L.stage = 'grade'; renderReview(); };
    $('#rReveal').onclick = () => { L.lastMs = null; L.forgot = false; L.stage = 'grade'; renderReview(); };
    $('#rName').onclick = () => { L.showName = !L.showName; renderReview(); };
  } else {
    $('#rWatch').onclick = () => { showOnCube(info, dispName(sid, info.name)); play(); };
    el.querySelectorAll('[data-g]').forEach(b => b.onclick = async () => {
      const g = +b.dataset.g, ok = g > 0;
      if (!L.cram && S.srs[sid]) { const nc = schedule(S.srs[sid], g); S.srs[sid] = nc; await DB.put('srs', nc); }
      if (L.lastMs != null || L.forgot) await addPractice(sid, L.lastMs, ok && L.lastMs != null, 'quiz', g);
      L.results.push({ sid, name: dispName(sid, info.name), ms: L.lastMs, grade: g, target: m.target, ivl: S.srs[sid] ? S.srs[sid].interval : 0, cram: L.cram });
      L.forgot = false; L.qi++; if (L.qi < L.queue.length) reviewSetup(); else renderReview();
    });
  }
}

/* ================= data tab ================= */
async function exportJSON() {
  return JSON.stringify({ app: 'Cubed', version: 2, exported: new Date().toISOString(), algs: S.algs, elements: S.elements, solves: S.solves, states: S.states, practice: S.practice, srs: Object.values(S.srs), kv: await DB.all('kv') }, null, 1);
}
async function importJSON(text, replace) {
  let d; try { d = JSON.parse(text); } catch (e) { throw new Error('Not valid JSON'); }
  if (!d || (d.app !== 'Cubed' && d.app !== 'CubeForge')) throw new Error('Not a Cubed export');
  const stores = { algs: d.algs, elements: d.elements, solves: d.solves, states: d.states, practice: d.practice, srs: d.srs, kv: d.kv };
  for (const [st, arr] of Object.entries(stores)) {
    if (!Array.isArray(arr)) continue;
    if (replace) await DB.clear(st);
    for (const o of arr) if (o && (o.id || o.k)) await DB.put(st, o);
  }
  await loadAll(); return Object.fromEntries(Object.entries(stores).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0]));
}
function renderData() {
  const el = $('#tab-data');
  el.innerHTML = `
    <h2>Your data</h2>
    <p class="note">Everything is stored on this device (IndexedDB${DB.db ? '' : ' unavailable here — data lasts until you close the page'}). Export regularly to keep a backup or move to another device.</p>
    <div class="stats">${[['Custom algs', S.algs.length], ['Elements', S.elements.length], ['Solves', S.solves.length], ['Saved states', S.states.length], ['Practice attempts', S.practice.length], ['Studying', Object.keys(S.srs).length], ['Renamed', Object.keys(S.names).length]].map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>
    <h3>Export</h3>
    <div class="row"><button class="btn pri" id="dDown">Download JSON</button><button class="btn" id="dCopy">Copy JSON</button></div>
    <h3>Import</h3>
    <div class="row"><label class="row kv"><input type="radio" name="im" value="merge" checked> Merge</label><label class="row kv"><input type="radio" name="im" value="replace"> Replace everything</label></div>
    <div class="row" style="margin-top:8px"><input type="file" id="dFile" accept="application/json,.json" style="flex:1"></div>
    <label class="f" for="dPaste">…or paste JSON</label><textarea id="dPaste" placeholder='{"app":"Cubed", …}'></textarea>
    <div class="row" style="margin-top:8px"><button class="btn" id="dImp">Import pasted JSON</button></div><div class="ferr" id="dErr"></div>
    <h3>Settings</h3>
    <label class="f">Appearance</label>
    <div class="segs" style="margin-bottom:6px">${[['dark', 'Dark'], ['light', 'Light'], ['system', 'Match device']].map(([k, n]) => `<button class="seg" data-theme="${k}" aria-pressed="${(S.settings.theme || 'dark') === k}">${n}</button>`).join('')}</div>
    <label class="f">Cube color scheme</label>
    <div class="segs"><button class="seg" data-sc="yellowTop" aria-pressed="${S.settings.scheme === 'yellowTop'}">Yellow top, green front (CFOP)</button><button class="seg" data-sc="whiteTop" aria-pressed="${S.settings.scheme === 'whiteTop'}">White top, green front (WCA)</button></div>
    <h3>Install</h3>
    <p class="note">${T.installEvt ? 'Install Cubed as an app for offline use.' : 'To install: open the GitHub Pages version in Safari (Share → Add to Home Screen) or Chrome (menu → Install app). It then works offline.'}</p>
    ${T.installEvt ? '<button class="btn pri" id="dInst">Install app</button>' : ''}
    <h3>Danger zone</h3>
    <button class="btn danger" id="dWipe">Delete all my data</button>`;
  const mode = () => el.querySelector('input[name=im]:checked').value === 'replace';
  const doImport = async txt => { try { const n = await importJSON(txt, mode()); $('#dErr').className = 'ferr fok'; $('#dErr').textContent = `Imported ${n.algs} algorithms, ${n.elements} elements, ${n.solves} solves, ${n.states} states, ${n.practice} practice attempts, ${n.srs} study cards.`; } catch (e) { $('#dErr').className = 'ferr'; $('#dErr').textContent = e.message; } };
  $('#dDown').onclick = async () => {
    const json = await exportJSON(), filename = `cubed-${new Date().toLocaleDateString('en-CA')}.json`;
    let dl = null; try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dl = null; }
    if (dl) { try { await dl.save({ filename, data: json }); toast('Export saved'); } catch (e) { toast('Download not saved — use Copy JSON instead'); } return; }
    const blob = new Blob([json], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('If no download started, use Copy JSON'); };
  $('#dCopy').onclick = async () => { try { await navigator.clipboard.writeText(await exportJSON()); toast('Export copied to clipboard'); } catch (e) { $('#dPaste').value = await exportJSON(); toast('Clipboard blocked — JSON placed in the box below'); } };
  $('#dFile').onchange = async e => { const f = e.target.files[0]; if (f) doImport(await f.text()); };
  $('#dImp').onclick = () => doImport($('#dPaste').value);
  el.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { S.settings.theme = b.dataset.theme; saveSettings(); applyTheme(); renderData(); });
  el.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { S.settings.scheme = b.dataset.sc; saveSettings(); V.mats = {}; thumbCache.clear(); buildMeshes(); renderPalette(); renderData(); });
  const ib = $('#dInst'); if (ib) ib.onclick = async () => { T.installEvt.prompt(); T.installEvt = null; renderData(); };
  $('#dWipe').onclick = () => confirmBox('Delete all data?', 'Custom algorithms, elements, solves, practice history, study cards, saved states, names and settings will be erased from this device. Export first if you want a backup.', 'Delete everything', async () => { for (const s of STORES) await DB.clear(s); await loadAll(true); renderTab(); toast('All data deleted'); });
}

/* ================= theme ================= */
const themeMQ = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
function applyTheme() {
  let t = S.settings.theme || 'dark'; if (t === 'system') t = themeMQ && themeMQ.matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-cf-theme', t);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#f3f4f7' : '#0f1115';
  try { localStorage.setItem('cf-theme', S.settings.theme || 'dark'); } catch (e) { }
  if (S.tab === 'timer' || S.tab === 'learn') renderTab();
}
if (themeMQ && themeMQ.addEventListener) themeMQ.addEventListener('change', () => { if (S.settings.theme === 'system') applyTheme(); });

/* ================= tabs & boot ================= */
function renderTab() {
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.tab === S.tab));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('hidden', p.id !== 'tab-' + S.tab));
  ({ algs: () => renderAlgs(), learn: renderLearn, cube: renderCube, library: renderLibrary, timer: renderTimer, data: renderData })[S.tab]();
}
function setTab(t, push) { if (!['algs', 'learn', 'cube', 'library', 'timer', 'data'].includes(t)) t = 'algs'; if (document.body.classList.contains('nopanel')) setPanel(false); S.tab = t; renderTab(); if (push) try { history.replaceState(null, '', '#' + t); } catch (e) { } }
async function loadAll(fresh) {
  S.algs = await DB.all('algs'); S.elements = await DB.all('elements'); S.solves = await DB.all('solves'); S.states = await DB.all('states');
  S.status = await kvGet('status', {}); S.settings = Object.assign({ scheme: 'yellowTop', speed: 4, inspection: false, mirrorColors: false, session: {}, tps: 3, recog: 0.8, sessionSize: 20, panelHidden: false, inspSecs: 15, fullTimer: true, theme: 'dark' }, await kvGet('settings', {}));
  S.names = await kvGet('names', {}); S.practice = await DB.all('practice'); indexPractice();
  S.srs = {}; (await DB.all('srs')).forEach(c => S.srs[c.id] = c);
  if (!(await kvGet('migratedStatus', false))) { for (const [sid, v] of Object.entries(S.status || {})) if (v > 0) await enroll(sid); await kvSet('migratedStatus', true); }
  if (!(await kvGet('seeded', false)) || fresh) {
    if (!S.elements.length) for (const e of window.DEFAULT_ELEMENTS) { const r = Object.assign({ id: uid(), created: Date.now() }, e); S.elements.push(r); await DB.put('elements', r); }
    await kvSet('seeded', true);
  }
  thumbCache.clear();
}
async function boot() {
  await DB.open(); await loadAll();
  S.pkey = await kvGet('pkey', '3x3'); if (!PKEYS.includes(S.pkey)) S.pkey = '3x3';
  S.variant = await kvGet('variant2', 'twist'); if (!Core.TWISTY_VARIANTS[S.variant]) S.variant = 'twist';
  const hdr = () => document.documentElement.style.setProperty('--hdr', $('#hdr').offsetHeight + 'px'); hdr(); new ResizeObserver(hdr).observe($('#hdr'));
  applyTheme();
  initViewer(); initPlayer(); renderPuzzleNav(); initTimerKeys();
  document.querySelector('.tabs').onclick = e => { const t = e.target.closest('[data-tab]'); if (t) { if (t.dataset.tab === 'learn' && S.tab !== 'learn') L.view = 'dash'; setTab(t.dataset.tab, true); } };
  $('#hDrawer').onclick = () => setDrawer(!drawerOpen());
  $('#drawerClose').onclick = () => setDrawer(false);
  $('#fabDrawer').onclick = () => setDrawer(true);
  $('#hPanel').onclick = () => setPanel(!document.body.classList.contains('nopanel'));
  $('#fabPanel').onclick = () => setPanel(false);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && drawerOpen() && $('#modal').classList.contains('hidden')) setDrawer(false); });
  if (S.settings.panelHidden) setPanel(true);
  S.tab = (location.hash || '').slice(1) || 'algs';
  window.addEventListener('hashchange', () => setTab(location.hash.slice(1)));
  setPuzzle(S.pkey);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); T.installEvt = e; if (S.tab === 'data') renderData(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
boot().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<div style="padding:20px;color:#ff5468">Failed to start: ${esc(e.message)}</div>`); });
}
