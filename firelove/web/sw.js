/* FireLove 2.0 — service worker: avisos (Web Push + toque na notificação) e, desde a 2.0, CACHE DAS IMAGENS do Supabase Storage.
   2.0 ECONOMIA DE DADOS: imagens de fl-midia (exceto tmp/ = temporárias "ver uma vez") e fl-publico ficam no Cache Storage do
   aparelho pela CHAVE DO CAMINHO (sem o token da URL assinada): abrir o app de novo não baixa a mesma foto outra vez.
   Só imagens (request.destination 'image'); vídeo/áudio (pedidos por pedaços) passam direto. Até ~600 imagens (as mais antigas saem).
   Não intercepta páginas nem o restante do app.
   Push chega do servidor (Edge Function fl-push, VAPID próprio). Com o FireLove aberto e em foco (Android/PC), não mostra a notificação
   do sistema: avisa a página (ela mostra o aviso dentro do app). No iPhone/Safari sempre mostra (o Safari exige). */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

var CACHE = 'fl-midia-v1', MAX = 600, nPut = 0;
var RX = /\/storage\/v1\/object\/(?:sign|public|authenticated)\/(fl-midia|fl-publico)\/(.+)$/;
function chaveDe(u) {
  var m = RX.exec(u.pathname); if (!m) return null;
  if (m[1] === 'fl-midia' && /^tmp\//.test(decodeURIComponent(m[2]))) return null;   /* temporárias: nunca guardar */
  return u.origin + '/fl-cache/' + m[1] + '/' + m[2];
}
function aparar(c) {
  return c.keys().then(function (ks) { if (ks.length <= MAX) return; return Promise.all(ks.slice(0, ks.length - MAX).map(function (k) { return c.delete(k); })); });
}
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || r.destination !== 'image' || r.headers.get('range')) return;
  var u; try { u = new URL(r.url); } catch (x) { return; }
  if (!/\.supabase\.co$/.test(u.hostname)) return;
  var k = chaveDe(u); if (!k) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(k).then(function (hit) {
      if (hit) return hit;
      return fetch(r.url, { mode: 'cors', credentials: 'omit' }).then(function (res) {
        if (res && res.status === 200 && /^image\//.test(res.headers.get('content-type') || '')) {
          var cp = res.clone();
          e.waitUntil(c.put(k, cp).then(function () { if (++nPut % 25 === 0) return aparar(c); }).catch(function () {}));
        }
        return res;
      }, function () { return fetch(r); });
    });
  }).catch(function () { return fetch(r); }));
});

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    var foco = cs.filter(function (c) { return c.visibilityState === 'visible' && c.focused; });
    var safari = !/Chrome|Chromium|Firefox|Edg\//.test(self.navigator.userAgent);
    if (foco.length && !safari) { foco.forEach(function (c) { c.postMessage({ fl: 'aviso', d: d }); }); return; }
    try { if (self.navigator.setAppBadge && d.n != null) self.navigator.setAppBadge(d.n); } catch (x) {}
    return self.registration.showNotification(d.titulo || 'FireLove', {
      body: d.texto || 'Você tem um novo aviso no FireLove.', tag: d.tag || 'fl', renotify: true,
      icon: 'icon-192.png', badge: 'icon-192.png', data: { id: d.id || null }, timestamp: Date.now()
    });
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var id = e.notification.data && e.notification.data.id;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (c.url.indexOf(self.registration.scope) === 0) {
        c.postMessage({ fl: 'abrir', id: id });
        return c.focus ? c.focus().catch(function () {}) : null;
      }
    }
    return self.clients.openWindow(self.registration.scope + 'index.html' + (id ? '#aviso=' + id : ''));
  }));
});
