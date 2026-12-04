/* Service worker: deixa o app offline (cache-first). Troque VERSION a cada publicação. */
var VERSION = 'inm-v292';
var CORE = ['./', 'index.html', 'app.js', 'data.js', 'config.js', 'supabase.js', 'qrcode.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'assets.json'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(CORE).then(function () {
      return fetch('assets.json').then(function (r) { return r.json(); }).then(function (list) {
        return Promise.all(list.map(function (u) { return c.add(u).catch(function () {}); }));
      });
    });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url);
  if (u.origin !== location.origin || /admin\.html$/.test(u.pathname)) return; // API do Supabase e painel admin: sempre rede
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(e.request).then(function (r) {
      if (r && r.ok && new URL(e.request.url).origin === location.origin) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, cp); }); }
      return r;
    });
  }));
});
