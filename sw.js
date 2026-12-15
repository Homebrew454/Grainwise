// Grainwise offline cache.
// Network first: when you have signal you always get the newest version;
// at the range with no signal, the last copy you opened is used.
const CACHE = 'grainwise-v18';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', ...['core', 'storage', 'logic', 'backup', 'views', 'groups', 'sessions', 'chrono', 'inventory', 'brass', 'range', 'targets', 'help', 'extbal', 'dope', 'selftest', 'boot'].map(n => './js/' + n + '.js')];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
    .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
});
