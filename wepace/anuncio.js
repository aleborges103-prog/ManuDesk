/* We Pace — espaço de anúncio próprio (cadastrado no ADM › 📣 Anúncios). Imagem ou vídeo, botão com link, "Patrocinado",
   fechar/pular, impressões e cliques contados no servidor (RPC wepace.anuncio_registrar).
   Nunca aparece com uma corrida gravando (Corrida.ativa()). Vídeo: mudo em autoplay quando visível; tocar no vídeo liga o som. */
var Anuncio = (function () {
  var A = {}, cache = null, cacheTs = 0, obs = null, fechados = {};
  try { fechados = JSON.parse(sessionStorage.getItem('wp-ad-fechados') || '{}'); } catch (e) {}
  A.gravando = function () { try { return !!(window.Corrida && Corrida.ativa && Corrida.ativa()); } catch (e) { return false; } };
  A.carregar = function (forcar) {
    if (cache && !forcar && Date.now() - cacheTs < 600000) return Promise.resolve(cache);
    return sb.from('anuncios').select('*').eq('ativo', true).limit(20).then(function (r) { cache = r.data || []; cacheTs = Date.now(); return cache; }, function () { return cache || []; });
  };
  A.limpar = function () { cache = null; };
  A.lista = function () { return cache || []; };
  /* escolhe o n-ésimo anúncio do local (feed|resumo), respeitando o peso; pula os fechados nesta sessão */
  /* rodízio: cada espaço pega o anúncio exibido há mais tempo nesta sessão (anúncio novo entra logo, sem "pagar atraso").
     Peso p: conta a p-ésima exibição mais recente, então peso 2 aparece ~2x mais. Vários ativos alternam no mesmo feed e entre carregamentos. */
  var vistos = {}; try { vistos = JSON.parse(sessionStorage.getItem('wp-ad-vistos') || '{}'); } catch (e) {}
  var seq = 0; Object.keys(vistos).forEach(function (k) { (vistos[k] || []).forEach(function (t) { if (t > seq) seq = t; }); });
  A.girar = function () {};
  A.escolher = function (local) {
    var l = (cache || []).filter(function (a) { return (local === 'resumo' ? a.no_resumo !== false : a.no_feed !== false) && !fechados[a.id] && (a.tipo === 'video' ? a.video : a.imagem); });
    if (!l.length) return null;
    var chave = function (a) { var h = vistos[a.id] || [], p = Math.max(1, Math.min(10, a.peso || 1)); return h.length < p ? 0 : h[p - 1]; };
    /* empate (ex.: 1ª exibição da sessão): sorteia entre os empatados — antes ia sempre o 1º da lista e o TelaOkê quase nunca aparecia ao abrir o app */
    var m = Math.min.apply(null, l.map(chave)), em = l.filter(function (a) { return chave(a) === m; });
    return em[Math.floor(Math.random() * em.length)];
  };
  function marcar(a) { var h = vistos[a.id] || []; h.unshift(++seq); vistos[a.id] = h.slice(0, 10); try { sessionStorage.setItem('wp-ad-vistos', JSON.stringify(vistos)); } catch (e) {} }
  A.url = function (p) { return p ? (/^https?:/.test(p) ? p : WP.pub(p)) : ''; };
  A.html = function (a, local) {
    marcar(a);
    var peq = local === 'resumo', poster = A.url(a.imagem), btn = a.botao || 'Saiba mais';
    var midia = a.tipo === 'video'
      ? '<div class="advid"><video muted playsinline loop preload="none"' + (poster ? ' poster="' + U.esc(poster) + '"' : '') + ' data-src="' + U.esc(A.url(a.video)) + '"></video><button class="adsom" data-adsom aria-label="Ligar o som">🔇 Toque para ouvir</button></div>'
      : (a.link ? '<a href="' + U.esc(a.link) + '" target="_blank" rel="noopener sponsored" data-adlink>' : '') + '<img src="' + U.esc(poster) + '" alt="">' + (a.link ? '</a>' : '');
    return '<div class="card promo anuncio' + (peq ? ' peq' : '') + '" data-ad="' + a.id + '" data-adlocal="' + (local || 'feed') + '">' +
      '<span class="rot">Patrocinado</span><button class="adx" data-adx aria-label="Fechar anúncio">✕</button>' + midia +
      '<div class="pt adpt"><b>' + U.esc(a.titulo || '') + '</b>' + (a.link ? '<a class="adbtn" href="' + U.esc(a.link) + '" target="_blank" rel="noopener sponsored" data-adlink>' + U.esc(btn) + ' ↗</a>' : '') + '</div></div>';
  };
  function reg(id, tipo, local) { try { return sb.rpc('anuncio_registrar', { p_anuncio: id, p_tipo: tipo, p_local: local }).then(function (r) { return r; }, function () {}); } catch (e) {} }
  A.reg = reg;
  function observador() {
    if (obs || !('IntersectionObserver' in window)) return obs;
    obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var card = e.target, v = U.$('video', card), vis = e.isIntersecting && e.intersectionRatio >= 0.5;
        if (vis && A.gravando()) { card.remove(); return; }
        if (vis) {
          if (!card._imp) card._impT = card._impT || setTimeout(function () { card._impT = null; if (card.isConnected && !card._imp) { card._imp = 1; reg(card.dataset.ad, 'impressao', card.dataset.adlocal); } }, 1000);
          if (v) { if (!v.src && v.dataset.src) v.src = v.dataset.src; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        } else {
          if (card._impT) { clearTimeout(card._impT); card._impT = null; }
          if (v && !v.paused) v.pause();
        }
      });
    }, { threshold: [0, 0.5, 0.75] });
    return obs;
  }
  /* liga os cartões de anúncio dentro de el */
  A.ligar = function (el) {
    U.$$('.anuncio[data-ad]', el).forEach(function (card) {
      if (card._lig) return; card._lig = 1;
      var id = card.dataset.ad, local = card.dataset.adlocal, v = U.$('video', card), som = U.$('[data-adsom]', card);
      U.$$('[data-adlink]', card).forEach(function (l) { l.addEventListener('click', function () { reg(id, 'clique', local); if (v) v.pause(); }); });
      U.$('[data-adx]', card).onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); if (v) v.pause(); fechados[id] = 1; try { sessionStorage.setItem('wp-ad-fechados', JSON.stringify(fechados)); } catch (e) {} reg(id, 'fechou', local); card.remove(); };
      if (v) {
        /* vídeo em pé (9:16): caixa 4:5 sem cortar (faixas pretas nas laterais) */
        var vert = function (w, h) { if (h > w * 1.05) { v.classList.add('vert'); card.classList.add('vert'); } };
        if (v.poster) { var pim = new Image(); pim.onload = function () { vert(pim.naturalWidth, pim.naturalHeight); }; pim.src = v.poster; }
        v.addEventListener('loadedmetadata', function () { vert(v.videoWidth, v.videoHeight); });
        var alternar = function (ev) { if (ev) { ev.preventDefault(); ev.stopPropagation(); }
          if (!v.src && v.dataset.src) v.src = v.dataset.src;
          if (v.muted) { U.$$('.anuncio video', document).forEach(function (o) { if (o !== v) o.muted = true; }); v.muted = false; v.play().catch(function () {}); som.textContent = '🔊 Som ligado'; card._som || reg(id, 'som', local); card._som = 1; }
          else { v.muted = true; som.textContent = '🔇 Toque para ouvir'; }
        };
        v.onclick = alternar; som.onclick = alternar;
      }
      var o = observador();
      if (o) o.observe(card);
      else { if (!card._imp) { card._imp = 1; reg(id, 'impressao', local); } }
    });
  };
  /* cartão pequeno no resumo da corrida (depois de finalizar). Não aparece se uma corrida estiver gravando. */
  A.resumo = function (box) {
    if (!box) return;
    var s = WP.set || {};
    if (!s.anuncio_ativo || s.anuncio_resumo === false || A.gravando()) return;
    A.carregar().then(function () {
      if (!box.isConnected || A.gravando()) return;
      var a = A.escolher('resumo'); if (!a) return;
      box.innerHTML = A.html(a, 'resumo'); A.ligar(box);
    });
  };
  return A;
})();
