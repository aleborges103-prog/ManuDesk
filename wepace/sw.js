/* We Pace — service worker: app abre sem internet (cache do app), blocos do mapa já vistos ficam guardados,
   modelo do detector de imagens fica em cache depois do 1º uso. Supabase nunca é cacheado. */
var VERSAO = 'wp-7576310c49';
var APP = ['./', 'index.html', 'admin.html', 'style.css', 'supabase.js', 'store.js', 'config.js', 'ui.js', 'nativo.js', 'geo.js', 'auto.js', 'musica.js', 'wp.js', 'corte.js', 'arte.js', 'anuncio.js', 'app.js', 'chat.js', 'corrida.js',
  'comunidade.js', 'desafios.js', 'live.js', 'abertura.js', 'abertura/casal.webp', 'abertura/arv_esq.webp', 'abertura/arv_dir.webp', 'abertura/marca.webp', 'manifest.json', 'icon-96.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'logo-512.jpg',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/images/marker-icon.png', 'vendor/leaflet/images/marker-icon-2x.png', 'vendor/leaflet/images/marker-shadow.png'];
var TILES = 'wp-tiles', MAX_TILES = 1500;
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(APP.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSAO && k !== TILES && k !== 'wp-modelo'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function podarTiles() { caches.open(TILES).then(function (c) { c.keys().then(function (ks) { if (ks.length > MAX_TILES) for (var i = 0; i < ks.length - MAX_TILES; i++) c.delete(ks[i]); }); }); }
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (/supabase\.co$/.test(u.hostname)) return;   /* dados e arquivos do usuário: sempre da rede */
  if (/tile\.openstreetmap\.org$/.test(u.hostname)) {   /* mapa: cache primeiro */
    e.respondWith(caches.open(TILES).then(function (c) {
      return c.match(r).then(function (hit) {
        if (hit) return hit;
        return fetch(r).then(function (res) { if (res && (res.ok || res.type === 'opaque')) { c.put(r, res.clone()); podarTiles(); } return res; }).catch(function () { return new Response('', { status: 504 }); });
      });
    }));
    return;
  }
  if (u.origin !== location.origin) return;
  if (r.headers.get('range') || /\.(mp4|webm|m4v)$/i.test(u.pathname)) return;   /* vídeos (anúncio etc.): direto da rede, sem cache */
  if (/\/vendor\/nsfw\//.test(u.pathname)) {   /* modelo do detector (~4 MB): baixa uma vez */
    e.respondWith(caches.open('wp-modelo').then(function (c) { return c.match(r).then(function (hit) { return hit || fetch(r).then(function (res) { if (res.ok) c.put(r, res.clone()); return res; }); }); }));
    return;
  }
  /* app: rede primeiro (pega atualização), cache quando estiver sem internet */
  e.respondWith(fetch(r).then(function (res) {
    if (res && res.ok) { var cp = res.clone(); caches.open(VERSAO).then(function (c) { c.put(r, cp); }); }
    return res;
  }).catch(function () { return caches.match(r, { ignoreSearch: true }).then(function (hit) { return hit || (r.mode === 'navigate' ? caches.match('index.html') : new Response('', { status: 504 })); }); }));
});
