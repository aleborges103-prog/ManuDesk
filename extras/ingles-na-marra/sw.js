/* Service worker: deixa o app offline (cache-first). Troque VERSION a cada publicação. */
var VERSION = 'inm-v300';
/* 2.9.6 economia de dados: imagens do Supabase Storage (fotos/capas/figurinhas do chat privado e fotos de perfil) ficam no cache
   'inm-midia-v1' pela CHAVE DO CAMINHO (sem o token da URL assinada; avatar com o ?v= da hora do envio). Só imagens; áudio/vídeo passam direto. */
var MCACHE = 'inm-midia-v1', MMAX = 600, nPut = 0;
var MRX = /\/storage\/v1\/object\/(?:sign|public|authenticated)\/(dm-media|dm-stickers|avatars)\/(.+)$/;
function mKey(u) {
  var m = MRX.exec(u.pathname); if (!m) return null;
  if (m[1] === 'avatars') { var v = u.searchParams.get('v'); return v ? u.origin + '/inm-cache/avatars/' + m[2] + '?v=' + v : null; }
  return u.origin + '/inm-cache/' + m[1] + '/' + m[2];
}
function mTrim(c) { return c.keys().then(function (ks) { if (ks.length > MMAX) return Promise.all(ks.slice(0, ks.length - MMAX).map(function (k) { return c.delete(k); })); }); }
function mFetch(e, r, k) {
  return caches.open(MCACHE).then(function (c) {
    return c.match(k).then(function (hit) {
      if (hit) return hit;
      return fetch(r.url, { mode: 'cors', credentials: 'omit' }).then(function (res) {
        if (res && res.status === 200 && /^image\//.test(res.headers.get('content-type') || '')) { var cp = res.clone(); e.waitUntil(c.put(k, cp).then(function () { if (++nPut % 25 === 0) return mTrim(c); }).catch(function () {})); }
        return res;
      }, function () { return fetch(r); });
    });
  }).catch(function () { return fetch(r); });
}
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
    var old = ks.filter(function (k) { return k !== VERSION && k !== MCACHE; });
    return Promise.all(old.map(function (k) { return caches.delete(k); })).then(function () { return self.clients.claim(); }).then(function () {
      if (!old.length) return;
      return self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { try { if (!/admin\.html/.test(c.url)) c.navigate(c.url); } catch (x) {} }); });
    });
  }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url);
  if (/\.supabase\.co$/.test(u.hostname)) { var k = e.request.destination === 'image' && !e.request.headers.get('range') && mKey(u); if (k) e.respondWith(mFetch(e, e.request, k)); return; }
  if (u.origin !== location.origin || /admin\.html$/.test(u.pathname)) return; // API do Supabase e painel admin: sempre rede
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(e.request).then(function (r) {
      if (r && r.ok && new URL(e.request.url).origin === location.origin) { var cp = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, cp); }); }
      return r;
    });
  }));
});
