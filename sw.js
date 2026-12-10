/* MiPlan — service worker v1.3.1
   Red primero (siempre la última versión si hay conexión), copia guardada si no hay red.
   Las llamadas al GAS (script.google.com) y version.json nunca se guardan en caché. */
const CACHE = 'miplan-v1.3.1';
const ASSETS = ['./', 'index.html', 'lapiz.js', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon.svg', 'icons/favicon.ico', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('google.com') || url.hostname.endsWith('googleusercontent.com') || url.pathname.endsWith('version.json')) return;
  if (url.origin !== location.origin && !url.hostname.endsWith('gstatic.com') && !url.hostname.endsWith('googleapis.com')) return;
  e.respondWith(fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
