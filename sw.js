// ARCHI — Service worker (PWA).
// Stratégie : pages et scripts en « réseau d'abord » (on veut toujours la
// dernière version quand on est en ligne), repli sur le cache hors-ligne.
// Images (champions, icônes) en « cache d'abord ». Firestore/Auth ne passent
// jamais par ici : leur hors-ligne est géré par la persistance Firestore.
// Nom de cache lié à la version d'ARCHI : mis à jour par scripts/bump-version.js.
const CACHE = 'archi-3.69.0';
const CORE = ['./', './index.html', './login.html', './assets/theme.css', './assets/plazma.js',
  './assets/logo-plazma.png', './assets/icon-192.png', './manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const isSdk = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isSdk && !isFont) return;           // API Firebase, Riot, etc. : réseau direct
  const isImg = /\.(png|webp|jpg|jpeg|svg|gif)$/i.test(url.pathname);
  if (isImg || isFont) {                                 // statique → cache d'abord (le SDK Firebase passe en réseau d'abord)
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    })));
    return;
  }
  // Pages HTML : on revalide toujours auprès du serveur (sinon le cache HTTP de GitHub Pages garde l'ancienne page ~10 min après une mise à jour).
  const isPage = req.mode === 'navigate' || /\.html?$/.test(new URL(req.url).pathname);
  e.respondWith((isPage ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {                  // réseau d'abord
    if (res.ok || (isSdk && res.type === 'opaque')) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => {
    if (hit) return hit;
    // Repli sur l'accueil UNIQUEMENT pour une navigation (jamais pour un script ou une feuille de style,
    // qui recevraient du HTML et casseraient la page hors ligne).
    if (req.mode === 'navigate') return caches.match('./index.html');
    return new Response('', { status: 503, statusText: 'Hors ligne' });
  })));
});
