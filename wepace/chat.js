/* We Pace — chat privado (igual ao do FireLove, sem restrições de texto): foto/vídeo (com detector de nudez), Responder
   (segurar / ⌄ / botão direito / arrastar para a direita), apagar para todos / para mim. Aviso em tempo real por Realtime (broadcast)
   + conferência periódica. */
var Chat = (function () {
  'use strict';
  var C = { par: null, timer: null, resp: null, msgs: [], citadas: {}, canal: null, ouvindo: null };
  function topico(uid) { return 'wp-u-' + uid; }
  C.ouvir = function () {
    if (C.ouvindo === WP.uid()) return; C.ouvindo = WP.uid();
    try {
      sb.channel(topico(WP.uid())).on('broadcast', { event: 'msg' }, function (m) {
        contarNaoLidas();
        if (C.par && m.payload && m.payload.de === C.par.id) carregar();
        else if (m.payload && m.payload.nome) toast('💬 ' + m.payload.nome + ': nova mensagem');
      }).subscribe();
    } catch (e) {}
  };
  function avisar(para) {
    try {
      var ch = sb.channel(topico(para)); ch.subscribe(function (st) { if (st === 'SUBSCRIBED') { ch.send({ type: 'broadcast', event: 'msg', payload: { de: WP.uid(), nome: WP.me.nome } }); setTimeout(function () { sb.removeChannel(ch); }, 1500); } });
    } catch (e) {}
  }
  C.parar = function () { clearInterval(C.timer); C.timer = null; C.par = null; C.resp = null; document.body.classList.remove('com-resp'); };
  /* lista de conversas */
  window.abaConversas = function () {
    casca('Conversas', '<div class="card" id="cl"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true, semNotif: true });
    if (!WP.exigeNet('O chat')) { (U.$('#cl') || {}).innerHTML = '<div class="vazio">Sem internet.</div>'; return; }
    sb.from('messages').select('id,from_id,to_id,texto,midia_tipo,apagada_em,lida,created_at').or('from_id.eq.' + WP.uid() + ',to_id.eq.' + WP.uid()).order('created_at', { ascending: false }).limit(500).then(function (r) {
      var ult = {}, nl = {};
      (r.data || []).forEach(function (m) { var o = m.from_id === WP.uid() ? m.to_id : m.from_id; if (!ult[o]) ult[o] = m; if (m.to_id === WP.uid() && !m.lida) nl[o] = (nl[o] || 0) + 1; });
      var ids = Object.keys(ult); if (!ids.length) { (U.$('#cl') || {}).innerHTML = '<div class="vazio">Nenhuma conversa ainda. Abra o perfil de alguém e toque em 💬 Mensagem.</div>'; return; }
      return sb.from('profiles').select(SEL_AUTOR).in('id', ids).then(function (pr) {
        var pp = {}; (pr.data || []).forEach(function (p) { pp[p.id] = p; });
        (U.$('#cl') || {}).innerHTML = ids.filter(function (i) { return pp[i]; }).map(function (i) {
          var m = ult[i], t = m.apagada_em ? '🚫 Mensagem apagada' : m.texto || (m.midia_tipo === 'video' ? '🎬 Vídeo' : '📷 Foto');
          return '<div class="conv' + (nl[i] ? ' nova' : '') + '" data-c="' + i + '">' + WP.avatar(pp[i]) + '<div class="t"><b>' + nomeP(pp[i]) + (nl[i] ? ' <span class="tag l">' + nl[i] + '</span>' : '') + '</b><span>' + (m.from_id === WP.uid() ? 'Você: ' : '') + U.esc(t) + ' · ' + U.quando(m.created_at) + '</span></div></div>';
        }).join('');
        U.$$('[data-c]').forEach(function (d) { d.onclick = function () { irPara(function () { C.abrir(pp[d.dataset.c]); }); }; });
      });
    });
  };
  C.abrir = function (p) {
    C.par = p; C.resp = null; C.citadas = {};
    casca(p.nome, '<div class="chat" id="ch"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true, semAbas: true, semNotif: true });
    U.$('header h1').innerHTML = WP.avatar(p, 'av mini') + ' ' + nomeP(p);
    U.$('header h1').style.cursor = 'pointer'; U.$('header h1').onclick = function () { abrirPerfil(p.id); };
    var hd = U.$('header'); var bd = document.createElement('button'); bd.textContent = '⚡'; bd.title = 'Desafiar'; bd.onclick = function () { if (window.novoDuelo) novoDuelo(p); }; hd.appendChild(bd);
    var bb = document.createElement('button'); bb.textContent = '🚫'; bb.title = 'Bloquear'; bb.id = 'cblq'; bb.onclick = function () { bloquear(p); }; hd.appendChild(bb);
    document.body.insertAdjacentHTML('beforeend', '<div class="envio" id="env"><button id="cfo" title="Foto ou vídeo">📷</button><textarea id="ctx" rows="1" placeholder="Mensagem" maxlength="4000"></textarea><button class="env" id="cen">➤</button></div>');
    var ta = U.$('#ctx');
    ta.oninput = function () { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
    ta.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !IOS && !/Android/.test(navigator.userAgent)) { e.preventDefault(); enviar(); } };
    U.$('#cen').onclick = function () { enviar(); }; U.$('#cfo').onclick = midia;
    carregar(true);
    C.timer = setInterval(function () { if (C.par && WP.online()) carregar(); }, 8000);
  };
  function limparEnvio() { var e = U.$('#env'); if (e) e.remove(); }
  var _casca = window.casca; window.casca = function () { limparEnvio(); return _casca.apply(this, arguments); };
  function carregar(rolar) {
    var p = C.par; if (!p) return;
    sb.from('messages').select('*').or('and(from_id.eq.' + WP.uid() + ',to_id.eq.' + p.id + '),and(from_id.eq.' + p.id + ',to_id.eq.' + WP.uid() + ')').order('created_at', { ascending: false }).limit(300).then(function (r) {
      if (C.par !== p) return; var l = (r.data || []).reverse(), el = U.$('#ch'); if (!el) return;
      var mudou = l.length !== C.msgs.length || (l.length && C.msgs.length && l[l.length - 1].id !== C.msgs[C.msgs.length - 1].id) || JSON.stringify(l.map(function (m) { return m.apagada_em; })) !== JSON.stringify(C.msgs.map(function (m) { return m.apagada_em; }));
      C.msgs = l;
      var faltam = l.filter(function (m) { return m.reply_to && !msgPorId(m.reply_to) && !(m.reply_to in C.citadas); }).map(function (m) { return m.reply_to; });
      var pre = faltam.length ? sb.from('messages').select('*').in('id', faltam).then(function (x) { faltam.forEach(function (i) { C.citadas[i] = null; }); (x.data || []).forEach(function (m) { C.citadas[m.id] = m; }); }) : Promise.resolve();
      pre.then(function () {
        if (mudou || rolar) {
          var perto = window.innerHeight + window.scrollY >= document.body.scrollHeight - 160;
          el.innerHTML = l.length ? l.map(bal).join('') : '<div class="vazio">Diga oi para ' + U.esc(p.nome) + '! 👋</div>';
          ligarBaloes(el);
          if (rolar || perto) window.scrollTo(0, document.body.scrollHeight);
        }
        var nao = l.filter(function (m) { return m.to_id === WP.uid() && !m.lida; }).map(function (m) { return m.id; });
        if (nao.length) sb.from('messages').update({ lida: true }).in('id', nao).then(function () { contarNaoLidas(); });
      });
    });
  }
  function msgPorId(id) { for (var i = 0; i < C.msgs.length; i++) if (C.msgs[i].id === id) return C.msgs[i]; return C.citadas[id] || null; }
  function autor(m) { return m.from_id === WP.uid() ? 'Você' : (C.par && C.par.nome) || ''; }
  function resumo(m) { if (!m || m.apagada_em) return null; var t = m.texto || ''; if (m.midia) t = (m.midia_tipo === 'video' ? '🎬 Vídeo' : '📷 Foto') + (t ? ' · ' + t : ''); return t; }
  function citHtml(m) {
    if (!m.eh_resposta) return '';
    var o = m.reply_to ? msgPorId(m.reply_to) : null, r = resumo(o);
    if (!o || r == null || (o.oculta_de || []).indexOf(WP.uid()) >= 0) return '<div class="cit"><span>🚫 Mensagem indisponível</span></div>';
    return '<div class="cit" data-ir="' + o.id + '"><b>' + U.esc(autor(o)) + '</b><span>' + U.esc(r) + '</span></div>';
  }
  function bal(m) {
    var eu = m.from_id === WP.uid();
    if (m.apagada_em) return '<div class="bal apagada' + (eu ? ' eu' : '') + '" data-m="' + m.id + '">🚫 ' + (eu ? 'Você apagou esta mensagem' : 'Mensagem apagada') + '<div class="h">' + U.hora(m.created_at) + '</div></div>';
    var md = '';
    if (m.midia) md = '<span data-mid="' + U.esc(m.midia) + '" data-mt="' + m.midia_tipo + '"><span class="spin"></span></span>';
    return '<div class="bal' + (eu ? ' eu' : '') + '" data-m="' + m.id + '"><button class="mb" data-mb="' + m.id + '" aria-label="Opções">⌄</button>' + citHtml(m) + md + (m.texto ? '<span>' + mencoesHtml(m.texto) + '</span>' : '') +
      '<div class="h">' + U.hora(m.created_at) + (eu ? (m.lida ? ' ✓✓' : ' ✓') : '') + '</div></div>';
  }
  var URLS = {};
  function urlAssinada(path) { if (URLS[path] && URLS[path].ate > Date.now()) return Promise.resolve(URLS[path].u); return sb.storage.from(WP_CFG.chat).createSignedUrl(path, 3600).then(function (r) { if (r.error) throw r.error; URLS[path] = { u: r.data.signedUrl, ate: Date.now() + 3000000 }; return r.data.signedUrl; }); }
  function ligarBaloes(el) {
    U.$$('[data-mid]', el).forEach(function (s) {
      urlAssinada(s.dataset.mid).then(function (u) { s.innerHTML = s.dataset.mt === 'video' ? '<video src="' + u + '" controls playsinline preload="metadata"></video>' : '<img src="' + u + '" alt="">'; var i = U.$('img', s); if (i) i.onclick = function () { verFoto(u); }; }, function () { s.innerHTML = '<span class="mu sm">mídia indisponível</span>'; });
    });
    U.$$('[data-ir]', el).forEach(function (c) { c.onclick = function (e) { e.stopPropagation(); var b = U.$('[data-m="' + c.dataset.ir + '"]'); if (!b) return toast('Essa mensagem é antiga e não está carregada.'); b.scrollIntoView({ block: 'center', behavior: 'smooth' }); b.classList.remove('pisca'); void b.offsetWidth; b.classList.add('pisca'); }; });
    U.$$('[data-mb]', el).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); menu(msgPorId(b.dataset.mb)); }; });
    U.$$('.bal[data-m]', el).forEach(function (b) {
      var m = msgPorId(b.dataset.m); if (!m || m.apagada_em) return;
      var t0 = null, x0 = 0, y0 = 0, longo = null, arr = false;
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); menu(m); });
      b.addEventListener('touchstart', function (e) { var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); arr = false; longo = setTimeout(function () { longo = null; try { navigator.vibrate && navigator.vibrate(20); } catch (er) {} menu(m); }, 550); }, { passive: true });
      b.addEventListener('touchmove', function (e) { var t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0; if (Math.abs(dx) > 8 || Math.abs(dy) > 8) { clearTimeout(longo); longo = null; } if (dx > 10 && Math.abs(dx) > Math.abs(dy) * 1.5) { arr = true; b.style.transform = 'translateX(' + Math.min(80, dx) + 'px)'; } }, { passive: true });
      b.addEventListener('touchend', function (e) { clearTimeout(longo); var dx = (e.changedTouches[0] || {}).clientX - x0; b.style.transform = ''; if (arr && dx > 60) responder(m); });
    });
  }
  function menu(m) {
    if (!m || m.apagada_em) return;
    var eu = m.from_id === WP.uid();
    var mm = modal('<button class="b b2" id="mr">↩️ Responder</button>' + (m.texto ? '<button class="b b2" id="mc">📋 Copiar</button>' : '') + (eu ? '<button class="b b3" id="mt">🗑️ Apagar para todos</button>' : '') + '<button class="b b2" id="mm">🙈 Apagar para mim</button>' + (!eu ? '<button class="b b2" id="md">⚠️ Denunciar</button>' : ''), { titulo: 'Mensagem' });
    U.$('#mr', mm.el).onclick = function () { mm.fechar(); responder(m); };
    if (U.$('#mc', mm.el)) U.$('#mc', mm.el).onclick = function () { mm.fechar(); copiar(m.texto); };
    if (U.$('#mt', mm.el)) U.$('#mt', mm.el).onclick = function () { mm.fechar(); sb.rpc('apagar_msg', { p_id: m.id, p_todos: true }).then(function (r) { if (r.error) return aviso(WP.erro(r.error)); if (r.data && r.data.arquivo) WP.apagarArquivos([r.data.arquivo], WP_CFG.chat); carregar(); }); };
    U.$('#mm', mm.el).onclick = function () { mm.fechar(); sb.rpc('apagar_msg', { p_id: m.id, p_todos: false }).then(function () { carregar(true); }); };
    if (U.$('#md', mm.el)) U.$('#md', mm.el).onclick = function () { mm.fechar(); denunciar(m.from_id, 'mensagem', m.id); };
  }
  function responder(m) {
    C.resp = m.id; var env = U.$('#env'); if (!env) return;
    var f = U.$('.resp-faixa', env); if (!f) { f = document.createElement('div'); f.className = 'resp-faixa'; env.appendChild(f); }
    f.innerHTML = '<b>↩ Respondendo a ' + U.esc(autor(m)) + '</b><span>' + U.esc(resumo(m) || '') + '</span><button type="button" aria-label="Cancelar">✕</button>';
    U.$('button', f).onclick = cancelarResp; document.body.classList.add('com-resp'); try { U.$('#ctx').focus(); } catch (e) {}
  }
  function cancelarResp() { C.resp = null; var f = U.$('.resp-faixa'); if (f) f.remove(); document.body.classList.remove('com-resp'); }
  function enviar(extra) {
    var ta = U.$('#ctx'), t = ta ? ta.value.trim() : '';
    if (!extra && !t) return; if (!WP.exigir('chat', 'Chat') || !WP.exigeNet('Enviar mensagem')) return;
    var row = Object.assign({ from_id: WP.uid(), to_id: C.par.id, texto: extra ? (t || null) : t, reply_to: C.resp || null }, extra || {});
    U.$('#cen').disabled = true;
    return sb.from('messages').insert(row).then(function (r) {
      U.$('#cen').disabled = false;
      if (r.error) { if (/WP_RESPOSTA/.test(r.error.message)) { cancelarResp(); return aviso('A mensagem respondida não está mais disponível.'); } return aviso(WP.erro(r.error)); }
      if (ta) { ta.value = ''; ta.style.height = ''; } cancelarResp(); avisar(C.par.id); carregar(true);
    });
  }
  function midia() {
    if (!WP.exigir('chat', 'Chat')) return;
    escolherFoto(false, false, true).then(function (fs) {
      var f = fs[0]; if (!f) return; var video = /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name);
      var prep = video ? WP.duracaoVideo(f).then(function (d) { if (d > WP.VIDEO_MAX_S + 0.5) return WP.cortarVideo(f).then(function (c) { if (!c) throw new Error('Vídeo com mais de 60 s.'); return c; }); if (f.size > WP.VIDEO_MAX_B) throw new Error('Vídeo maior que 50 MB.'); return f; })
        : WP.arquivoImg(f).then(function (i) { return WP.redimensionar(i, 1600, 0.86); });
      prep.then(function (b) {
        return WP.liberarMidia(b, video).then(function (ok) {
          if (!ok) return; carregando(true, 'Enviando…');
          var path = 'chat/' + WP.uid() + '/' + C.par.id + '/' + Date.now().toString(36) + (video ? '.mp4' : '.jpg');
          return WP.subir(path, b, WP_CFG.chat).then(function () { carregando(false); return enviar({ midia: path, midia_tipo: video ? 'video' : 'foto' }); });
        });
      }).catch(function (e) { carregando(false); aviso(WP.erro(e)); });
    });
  }
  return C;
})();
