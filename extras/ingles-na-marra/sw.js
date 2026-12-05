/* Service worker: deixa o app offline (cache-first). Troque VERSION a cada publicação. */
var VERSION = 'inm-v295';
var CORE = ['./', 'index.html', 'app.js', 'data.js', 'config.js', 'supabase.js', 'qrcode.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'assets.json'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    // cache: 'reload' = pega do servidor, nunca da cache HTTP velha (senão a versão nova podia nascer com arquivo antigo)
    return c.addAll(CORE.map(function (u) { return new Request(u, { cache: 'reload' }); })).then(function () {
      return fetch('assets.json', { cache: 'reload' }).then(function (r) { return r.json(); }).then(function (list) {
        return Promise.all(list.map(function (u) { return c.add(u).catch(function () {}); }));
      });
    });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  // 2.9.5: se havia versão antiga em cache, depois de assumir recarrega as abas abertas (quem tinha o app velho já cai no novo)
  e.waitUntil(caches.keys().then(function (ks) {
    var old = ks.filter(function (k) { return k !== VERSION; });
    return Promise.all(old.map(function (k) { return caches.delete(k); })).then(function () { return self.clients.claim(); }).then(function () {
      if (!old.length) return;
      return self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { try { if (!/admin\.html/.test(c.url)) c.navigate(c.url); } catch (x) {} }); });
    });
  }));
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
