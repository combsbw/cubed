/* CubeForge service worker — precaches everything so the app works fully offline. */
const VERSION = 'cubeforge-v4';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './vendor/three/three.module.js', './vendor/three/addons/controls/OrbitControls.js', './vendor/three/addons/environments/RoomEnvironment.js',
  './fonts/fonts.css', './fonts/archivo-latin-400-normal.woff2', './fonts/archivo-latin-500-normal.woff2', './fonts/archivo-latin-600-normal.woff2', './fonts/archivo-latin-800-normal.woff2',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // network first so updates arrive; fall back to the cached app offline
    e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put('./index.html', cp)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; })));
});
