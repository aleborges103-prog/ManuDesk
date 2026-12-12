/* We Pace — painel ADM (mesmo login do ADM do FireLove). Monitorar usuários, corridas, posts, lives, grupos, denúncias;
   banir/remover; eventos (Corridas do mês), anúncios, planos/recursos, pedidos VIP, ajustes (Cobrança ativa, Pix, WhatsApp…). */
var sb = WP.sb, A = { aba: 'inicio' };
var ABAS_ADM = [['inicio', '📊 Início'], ['usuarios', '👤 Usuários'], ['denuncias', '⚠️ Denúncias'], ['posts', '📰 Posts'], ['corridas', '🏃 Corridas'], ['lives', '🔴 Lives'], ['grupos', '👥 Grupos'],
  ['encontros', '📍 Encontros'], ['eventos', '🗓️ Corridas do mês'], ['anuncios', '📣 Anúncios'], ['planos', '★ Planos'], ['pedidos', '💳 Pedidos'], ['niveis', '🏅 Níveis'], ['site', '🌐 Site'], ['ajustes', '⚙️ Ajustes']];
function app(h) { var a = document.getElementById('app'); a.innerHTML = h; window.scrollTo(0, 0); }
function login() {
  app('<div class="login"><img class="logo" src="logo-512.jpg" style="width:150px;height:150px"><h2>Painel ADM</h2><p class="sub">We Pace</p><div class="card"><label>E-mail</label><input id="em" type="email" autocapitalize="none"><label>Senha</label><input id="pw" type="password"><button class="b" id="go">Entrar</button><p class="mu xs">Mesmo login do ADM do FireLove.</p></div></div>');
  U.$('#go').onclick = function () { carregando(true); sb.auth.signInWithPassword({ email: U.$('#em').value.trim(), password: U.$('#pw').value }).then(function (r) { carregando(false); if (r.error) return aviso(WP.erro(r.error)); iniciar(); }); };
}
function iniciar() {
  sb.auth.getSession().then(function (r) {
    if (!r.data.session) return login();
    sb.from('admins').select('user_id').eq('user_id', r.data.session.user.id).maybeSingle().then(function (x) {
      if (!x.data) { app('<div class="login"><div class="card"><p>Esta conta não é ADM do We Pace.</p><button class="b" id="sai">Sair</button></div></div>'); U.$('#sai').onclick = function () { sb.auth.signOut().then(login); }; return; }
      WP.admin = true; WP.me = { id: r.data.session.user.id, email: r.data.session.user.email };
      WP.carregarAjustes().then(function () { abrir(A.aba); });
    });
  });
}
function casca(corpo) {
  app('<header><h1><img src="icon-96.png" alt=""><span><span class="we">We</span> <span class="pace">Pace</span> ADM</span></h1><button id="sair" title="Sair">🚪</button></header><main id="mn"><div class="seg" style="flex-wrap:wrap">' +
    ABAS_ADM.map(function (a) { return '<button data-a="' + a[0] + '" class="' + (A.aba === a[0] ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>' + corpo + '</main>');
  document.body.classList.add('semtabs');
  U.$$('[data-a]').forEach(function (b) { b.onclick = function () { abrir(b.dataset.a); }; });
  U.$('#sair').onclick = function () { dlgMarca({ titulo: 'Sair do painel', msg: 'Deseja realmente sair do painel do We Pace?', ok: 'Sair' }).then(function (s) { if (s) sb.auth.signOut().then(login); }); };
  return U.$('#mn');
}
/* APK "We Pace ADM" (br.wepace.admin): botão Voltar do celular. Fecha caixa aberta, volta ao Início; no Início/login mostra a caixa da marca "Sair do painel". */
window.wpPerguntarSair = function () {
  dlgMarca({ titulo: 'Sair do painel', msg: 'Você quer mesmo sair do painel do We Pace?', ok: 'Sair', cancelar: 'Cancelar', icone: 'icon-adm-192.png' }).then(function (s) {
    if (s && window.WPNative && WPNative.sair) WPNative.sair();
  });
  return true;
};
window.wpVoltarNativo = function () {
  if (document.getElementById('carreg')) return true;
  if (MODAIS.length) { MODAIS[MODAIS.length - 1].fechar(); return true; }
  if (WP.admin && A.aba !== 'inicio' && document.getElementById('mn')) { abrir('inicio'); return true; }
  return window.wpPerguntarSair();
};
function abrir(a) { A.aba = a; casca('<div id="cx"><div class="vazio"><span class="spin"></span></div></div>'); (window['adm_' + a] || adm_inicio)(U.$('#cx')); }
function perf(p) { return p ? '<b>' + U.esc(p.nome) + '</b> <span class="mu sm">@' + U.esc(p.apelido) + '</span>' : '<span class="mu">—</span>'; }
var SELP = 'id,nome,apelido,foto,cidade,uf,status,vip_until,created_at,visto_em,ban_motivo';
/* ---------- INÍCIO ---------- */
function adm_inicio(el) {
  sb.rpc('admin_stats').then(function (r) {
    if (r.error) { el.innerHTML = '<div class="vazio">' + U.esc(WP.erro(r.error)) + '</div>'; return; }
    var s = r.data, d = s.novos_por_dia || [], mx = Math.max.apply(null, d.map(function (x) { return x.n; }).concat([1]));
    function k(v, t, a) { return '<div' + (a ? ' data-ir="' + a + '" style="cursor:pointer"' : '') + '><b>' + v + '</b><span>' + t + '</span></div>'; }
    el.innerHTML = (s.denuncias_abertas ? '<div class="fila" data-ir="denuncias" style="cursor:pointer">⚠️ ' + s.denuncias_abertas + ' denúncia(s) aguardando</div>' : '') + (s.pedidos_pendentes && WP.set.cobranca_ativa ? '<div class="fila" data-ir="pedidos" style="cursor:pointer">💳 ' + s.pedidos_pendentes + ' pedido(s) VIP pendente(s)</div>' : '') +
      '<div class="card"><h3>Usuários</h3><div class="kpis">' + k(s.usuarios, 'cadastrados', 'usuarios') + k(s.novos_hoje, 'novos hoje') + k(s.ativos_24h, 'ativos 24 h') + k(s.ativos_7d, 'ativos 7 dias') + k(s.banidos, 'banidos') + k(s.lives_ao_vivo, 'lives agora', 'lives') + '</div>' +
      '<div style="display:flex;align-items:flex-end;gap:4px;height:90px;margin-top:14px">' + d.map(function (x) { return '<div style="flex:1;text-align:center"><div class="mu xs">' + x.n + '</div><div style="height:' + Math.round(60 * x.n / mx) + 'px;background:var(--lar);border-radius:4px 4px 0 0;min-height:2px"></div><div class="mu xs">' + x.dia.slice(8, 10) + '</div></div>'; }).join('') + '</div><div class="mu xs" style="text-align:center">novos por dia (14 dias)</div></div>' +
      '<div class="card"><h3>Atividade</h3><div class="kpis">' + k(s.corridas, 'corridas', 'corridas') + k(s.corridas_hoje, 'corridas 24 h') + k(String(s.km_total).replace('.', ','), 'km no total') + k(s.corridas_invalidas, 'inválidas') + k(s.posts, 'posts', 'posts') + k(s.posts_hoje, 'posts 24 h') +
      k(s.grupos, 'grupos', 'grupos') + k(s.encontros_futuros, 'encontros futuros', 'encontros') + k(s.duelos, 'desafios 1x1') + k(s.eventos, 'corridas do mês', 'eventos') + '</div></div>' +
      '<div class="card"><h3>Situação</h3><p class="sm">Cobrança: <b>' + (WP.set.cobranca_ativa ? '<span class="lar">ATIVA</span>' : '<span class="neon">desligada (tudo grátis)</span>') + '</b> · Anúncios: <b>' + (WP.set.anuncio_ativo ? 'ligados' : 'desligados') + '</b> · Destaque de eventos no feed: <b>' + (WP.set.evento_ativo ? 'ligado' : 'desligado') + '</b></p><p class="mu xs">App: <a href="' + WP_CFG.appUrl + '" target="_blank">' + WP_CFG.appUrl + '</a> · ' + WP_CFG.curto + '</p></div>' +
      '<div class="card" id="admapk"><h3>📲 App Android</h3><p class="sm">APK do We Pace (grava o GPS com a tela apagada). Link para divulgar: <b>' + U.esc(WP_CFG.apk) + '</b></p>' +
      '<div class="row"><a class="b neo" id="aapk" href="' + U.esc(WP_CFG.apk) + '" style="margin:0;text-align:center;text-decoration:none">📲 Baixar app Android</a><button class="b b2" id="capk" style="margin:0">📋 Copiar link</button></div></div>' +
      '<div class="card" id="admapkadm"><h3>🛡️ App do Painel ADM (Android)</h3><p class="sm">APK "We Pace ADM" só para administradores (abre este painel com o login normal do ADM). Link: <b>' + U.esc(WP_CFG.apkAdm) + '</b></p>' +
      '<div class="row"><a class="b neo" id="aapkadm" href="' + U.esc(WP_CFG.apkAdm) + '" style="margin:0;text-align:center;text-decoration:none">🛡️ Baixar APK do ADM</a><button class="b b2" id="capkadm" style="margin:0">📋 Copiar link</button></div></div>';
    el.insertAdjacentHTML('beforeend', cardComercial() + cardVideos() + cardSite() + cardLinks());
    ligarComercial(el); ligarVideos(el); ligarSite(el); ligarLinks(el);
    sb.from('site_comentarios').select('id', { count: 'exact', head: true }).eq('aprovado', false).then(function (x) {
      if (x.count > 0 && el.isConnected && A.aba === 'inicio' && !U.$('#stpend')) el.insertAdjacentHTML('afterbegin', '<div class="fila" data-ir="site" id="stpend" style="cursor:pointer">🌐 ' + x.count + ' comentário(s) do site aguardando</div>'), U.$('#stpend').onclick = function () { abrir('site'); };
    });
    U.$$('[data-ir]', el).forEach(function (x) { x.onclick = function () { abrir(x.dataset.ir); }; });
    if (U.$('#capk', el)) U.$('#capk', el).onclick = function () { copiar(WP_CFG.apk, 'Link do app Android copiado!'); };
    if (U.$('#capkadm', el)) U.$('#capkadm', el).onclick = function () { copiar(WP_CFG.apkAdm, 'Link do APK do ADM copiado!'); };
  });
}
/* ---------- 🎬 GERAR COMERCIAL (base pronta + final com planos/preços AO VIVO só se a cobrança estiver ativa; grava no aparelho) ---------- */
var COM = { blob: null, url: null, name: '', type: '' };
var APKADM = !!(window.WPNative && WPNative.admin);   /* dentro do APK "We Pace ADM" */
var MSG_DIV = 'Conheça o We Pace 🏃 app de corrida grátis: GPS, recordes, grupos, desafios e chat. Android: ' + WP_CFG.apk + ' · iPhone: ' + WP_CFG.curto;
function cardComercial() {
  var podeNat = APKADM && WPNative.compartilharArquivo;
  return '<div class="card" id="cCom"><h3>🎬 Gerar comercial</h3>' +
    '<p class="sm" style="margin:6px 0 10px">Vídeo vertical (~1 min) do We Pace com telas reais do app. O final é montado agora: <b>com a Cobrança ativa e planos com preço</b>, mostra e <b>fala</b> os planos e preços atuais<span id="comPr"></span>; <b>com a cobrança desligada</b> (ou sem preço), não mostra nem fala preço nenhum — termina com <b>"100% grátis"</b>. Links ' + U.esc(WP_CFG.curto.replace('https://', '')) + ' e ' + U.esc(WP_CFG.apk.replace('https://', '')) + '. Grava em tempo real: deixe a tela aberta até terminar.</p>' +
    (APKADM && !podeNat ? '<div class="fila" style="margin-bottom:10px">📱 Este APK do ADM só baixa o vídeo (pasta Download). Para compartilhar ou mandar no WhatsApp direto, atualize o app do ADM ou toque em <b>🌐 Abrir no navegador</b>.</div>' : '') +
    '<div class="row"><button class="b" id="btnCom" style="margin:0">🎬 Gerar comercial</button>' + (APKADM ? '<button class="b b2" id="btnComNav" style="margin:0">🌐 Abrir no navegador</button>' : '') + '</div>' +
    '<div id="comRun" style="display:none;margin-top:10px"><div style="height:10px;border-radius:6px;background:#2a2d30;overflow:hidden"><i id="comBar" style="display:block;height:100%;width:0;background:var(--lar);transition:width .3s"></i></div><div class="mu sm" id="comSt" style="margin-top:6px"></div></div>' +
    '<video id="comVid" controls playsinline preload="metadata" style="display:none;width:100%;max-height:70vh;margin-top:10px;border-radius:12px;background:#000"></video>' +
    '<div id="comActs" style="display:none;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="b" id="btnComDl" style="margin:0;flex:1">⬇️ Baixar</button><button class="b b2" id="btnComSh" style="margin:0;flex:1">↗️ Compartilhar</button><button class="b neo" id="btnComWa" style="margin:0;flex:1">💬 WhatsApp</button></div></div>';
}
function blobB64(b) { return new Promise(function (ok, bad) { var f = new FileReader(); f.onload = function () { var r = String(f.result); ok(r.slice(r.indexOf(',') + 1)); }; f.onerror = bad; f.readAsDataURL(b); }); }
function ligarComercial(el) {
  var $ = function (id) { return U.$('#' + id, el); };
  function show(msg, f) { var r = $('comRun'); if (!r) return; r.style.display = ''; $('comSt').textContent = msg; if (f != null) $('comBar').style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; }
  if ($('btnComNav')) $('btnComNav').onclick = function () { WPNative.abrir(WP_CFG.appUrl + 'admin.html#inicio'); };
  if (COM.blob) { var v0 = $('comVid'); v0.src = COM.url; v0.style.display = ''; $('comActs').style.display = 'flex'; }
  $('btnCom').onclick = function () {
    var b = this;
    if (!window.WPComercial) return aviso('O gerador não carregou. Confira a internet e recarregue o painel.');
    if (!WPComercial.supported()) return aviso('Este aparelho/navegador não grava vídeo. Tente no Chrome (Android/PC) ou no Safari atualizado (iPhone).');
    b.disabled = true; $('comActs').style.display = 'none'; show('Lendo a cobrança e os planos atuais…', 0.02);
    var AC = window.AudioContext || window.webkitAudioContext, ac = null, vid = document.createElement('video');
    try { ac = new AC(); ac.resume(); } catch (e) { ac = null; }
    try { vid.playsInline = true; vid.setAttribute('playsinline', ''); var pp = vid.play(); if (pp && pp.catch) pp.catch(function () {}); } catch (e) { }
    Promise.all([sb.from('settings').select('cobranca_ativa').eq('id', 1).maybeSingle(), sb.from('planos').select('*').eq('ativo', true).order('ordem')]).then(function (r) {
      if (r[0].error) throw r[0].error; if (r[1].error) throw r[1].error;
      var cob = !!(r[0].data && r[0].data.cobranca_ativa), plans = r[1].data || [], P = cob ? WPComercial.normPlans(plans) : [];
      $('comPr').textContent = P.length ? ' (agora: ' + P.map(function (p) { return p.name + ' ' + WPComercial.money(p.price); }).join(' · ') + ')' : ' (agora: cobrança ' + (cob ? 'ativa, mas sem plano com preço' : 'desligada') + ' → final "100% grátis")';
      return WPComercial.generate({ plans: plans, cobranca: cob, audioContext: ac, video: vid, onProgress: function (m, f) { show(m, f); } });
    }).then(function (r) {
      if (COM.url) URL.revokeObjectURL(COM.url);
      var d = new Date(), z = function (n) { return ('0' + n).slice(-2); }, stamp = d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes());
      COM = { blob: r.blob, url: URL.createObjectURL(r.blob), name: 'comercial-wepace-' + stamp + '.' + r.ext, type: r.type, ext: r.ext };
      window.WP_LAST_COMERCIAL = { blob: r.blob, type: r.type, ext: r.ext, duration: r.duration, spoken: r.schedule.spoken, plans: r.schedule.plans, subs: r.schedule.subs, gratis: !!r.schedule.gratis, width: r.width, height: r.height };
      var v = $('comVid'); if (v) { v.src = COM.url; v.style.display = ''; $('comActs').style.display = 'flex'; }
      show('Pronto! ' + Math.round(r.duration) + ' s · ' + r.ext.toUpperCase() + ' · ' + (r.blob.size / 1048576).toFixed(1) + ' MB', 1);
    }).catch(function (e) { show('Não deu: ' + WP.erro(e), 0); }).then(function () { b.disabled = false; });
  };
  function baixar() {
    if (APKADM && WPNative.salvarArquivo) { show('Salvando na pasta Download…'); return blobB64(COM.blob).then(function (b64) { if (!WPNative.salvarArquivo(b64, COM.type, COM.name)) aviso('Não consegui salvar. Toque em 🌐 Abrir no navegador e baixe por lá.'); }); }
    var a = document.createElement('a'); a.href = COM.url; a.download = COM.name; document.body.appendChild(a); a.click(); a.remove(); toast('Baixando ' + COM.name);
  }
  function nativoSh(pacote) {
    if (!(APKADM && WPNative.compartilharArquivo)) { aviso('Este APK do ADM ainda não compartilha vídeo. Use ⬇️ Baixar (vai para a pasta Download) ou 🌐 Abrir no navegador.'); return true; }
    blobB64(COM.blob).then(function (b64) { if (!WPNative.compartilharArquivo(b64, COM.type, COM.name, MSG_DIV, pacote || '')) aviso(pacote ? 'WhatsApp não encontrado neste celular.' : 'Não consegui compartilhar.'); });
    return true;
  }
  function arquivo() { try { return new File([COM.blob], COM.name, { type: COM.type }); } catch (e) { return null; } }
  $('btnComDl').onclick = function () { if (COM.blob) baixar(); };
  $('btnComSh').onclick = function () {
    if (!COM.blob) return; if (APKADM) return nativoSh('');
    var f = arquivo();
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: 'We Pace' }).catch(function () {});
    toast('Este navegador não compartilha arquivos: baixando o vídeo.'); baixar();
  };
  $('btnComWa').onclick = function () {
    if (!COM.blob) return; if (APKADM) return nativoSh('com.whatsapp');
    var f = arquivo();
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: 'We Pace', text: MSG_DIV }).catch(function () {});
    baixar(); setTimeout(function () { aviso('O vídeo foi baixado. Agora vamos abrir o WhatsApp com a mensagem: anexe o vídeo baixado (📎 › Galeria/Arquivos).').then(function () { window.open('https://wa.me/?text=' + encodeURIComponent(MSG_DIV), '_blank'); }); }, 600);
  };
}
/* ---------- 🎥 VÍDEOS DO WE PACE (prontos, 720x1280, jsDelivr do ManuDesk main c71fce0) ---------- */
var VID_BASE = 'https://cdn.jsdelivr.net/gh/aleborges103-prog/ManuDesk@c71fce0/extras/wepace/videos/';
var VIDEOS = [
  { id: 'comercial', t: '🎬 Comercial', d: '55 s · o We Pace em um minuto', arq: 'comercial-wepace.mp4', poster: 'poster-comercial.jpg', curto: 'https://is.gd/wepacevidcomercial' },
  { id: 'tutorial', t: '📘 Como usar o We Pace', d: '65 s · passo a passo', arq: 'tutorial-wepace.mp4', poster: 'poster-tutorial.jpg', curto: 'https://is.gd/wepacevidtutorial' },
  { id: 'regras', t: '📜 Regras do We Pace', d: '37 s · pode e não pode', arq: 'regras-wepace.mp4', poster: 'poster-regras.jpg', curto: 'https://is.gd/wepacevidregras' }
];
var VID_BLOB = {};
function vidMsg(v) { return v.t.replace(/^\S+\s/, '') + ' 🏃 We Pace, app de corrida grátis. Assista: ' + v.curto + ' · Android: ' + WP_CFG.apk + ' · iPhone: ' + WP_CFG.curto + ' · Site: ' + WP_CFG.site; }
function cardVideos() {
  return '<div class="card" id="cVid"><h3>🎥 Vídeos do We Pace</h3><p class="sm" style="margin:6px 0 10px">Os 3 vídeos prontos (720p, vertical). Toque na capa para assistir; baixe, compartilhe ou mande no WhatsApp.</p>' +
    VIDEOS.map(function (v) {
      return '<div class="vidit" data-vid="' + v.id + '" style="display:flex;gap:12px;padding:10px 0;border-top:1px solid #2a2d30;align-items:stretch">' +
        '<div class="vidprev" data-vp="' + v.id + '" style="position:relative;flex:0 0 104px;width:104px;aspect-ratio:9/16;border-radius:10px;overflow:hidden;background:#000;cursor:pointer">' +
        '<img src="' + VID_BASE + v.poster + '" alt="' + U.esc(v.t) + '" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block">' +
        '<span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:42px;height:42px;border-radius:50%;background:rgba(255,106,26,.92);color:#fff;font-size:19px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.5)">▶</span></div>' +
        '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px"><div><b>' + U.esc(v.t) + '</b><div class="mu xs">' + U.esc(v.d) + '</div>' +
        '<a href="' + v.curto + '" data-vl="' + v.id + '" target="_blank" rel="noopener" class="xs" style="color:var(--lar);word-break:break-all">' + v.curto.replace('https://', '') + '</a>' +
        '<div class="mu xs vidst" data-vs="' + v.id + '"></div></div>' +
        '<button class="b" data-vdl="' + v.id + '" style="margin:0;padding:8px 10px;font-size:14px">⬇️ Baixar</button><button class="b b2" data-vsh="' + v.id + '" style="margin:0;padding:8px 10px;font-size:14px">↗️ Compartilhar</button><button class="b neo" data-vwa="' + v.id + '" style="margin:0;padding:8px 10px;font-size:14px">💬 WhatsApp</button></div></div>';
    }).join('') + '</div>';
}
function ligarVideos(el) {
  function V(id) { return VIDEOS.filter(function (v) { return v.id === id; })[0]; }
  function st(v, m) { var x = U.$('[data-vs="' + v.id + '"]', el); if (x) x.textContent = m || ''; }
  function pegar(v) {   /* baixa o MP4 uma vez (CORS liberado no jsDelivr) e guarda */
    if (VID_BLOB[v.id]) return Promise.resolve(VID_BLOB[v.id]);
    st(v, 'Baixando o vídeo…');
    return fetch(VID_BASE + v.arq).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then(function (b) {
      VID_BLOB[v.id] = b.type ? b : new Blob([b], { type: 'video/mp4' }); st(v, ''); return VID_BLOB[v.id];
    }).catch(function (e) { st(v, ''); throw e; });
  }
  function arquivo(v, b) { try { return new File([b], v.arq, { type: 'video/mp4' }); } catch (e) { return null; } }
  function baixar(v) {
    return pegar(v).then(function (b) {
      if (APKADM && WPNative.salvarArquivo) { st(v, 'Salvando na pasta Download…'); return blobB64(b).then(function (b64) { var ok = false; try { ok = WPNative.salvarArquivo(b64, 'video/mp4', v.arq.replace('.mp4', '-' + Date.now().toString(36) + '.mp4')); } catch (e) {} st(v, ok ? 'Salvo na pasta Download ✔' : ''); if (!ok) vidNavegador(v); }); }
      var u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = v.arq; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); toast('Baixando ' + v.arq);
    }).catch(function () { st(v, ''); vidNavegador(v); });
  }
  function vidNavegador(v) {   /* plano B: baixa pelo navegador do celular (raw do GitHub força download) */
    var u = 'https://raw.githubusercontent.com/aleborges103-prog/ManuDesk/c71fce0/extras/wepace/videos/' + v.arq;
    aviso('Não deu pelo painel. Vou abrir o download no navegador do celular.').then(function () { if (APKADM && WPNative.abrir) WPNative.abrir(u); else window.open(u, '_blank'); });
  }
  function nativo(v, pacote) {   /* ponte do APK ADM (a mesma do 🎬 Gerar comercial) */
    return pegar(v).then(blobB64).then(function (b64) {
      if (!WPNative.compartilharArquivo(b64, 'video/mp4', v.arq, vidMsg(v), pacote || '')) {
        if (pacote) { aviso('WhatsApp não encontrado neste celular. Vou abrir o link com a mensagem.').then(function () { WPNative.abrir('https://wa.me/?text=' + encodeURIComponent(vidMsg(v))); }); }
        else aviso('Não consegui compartilhar o arquivo.');
      }
    }).catch(function () { if (pacote) WPNative.abrir('https://wa.me/?text=' + encodeURIComponent(vidMsg(v))); else if (WPNative.compartilharTexto) WPNative.compartilharTexto('We Pace', vidMsg(v)); });
  }
  function webShare(v, texto) {
    var tinha = !!VID_BLOB[v.id];
    if (!(window.File && navigator.canShare)) return Promise.resolve(false);
    return pegar(v).then(function (b) {
      var f = arquivo(v, b);
      if (!tinha && f && navigator.canShare({ files: [f] })) return aviso('Vídeo pronto. Toque em OK para ' + (texto ? 'enviar no WhatsApp.' : 'compartilhar.')).then(function () { return f; });
      return f;
    }).then(function (f) {
      if (f === false) return false;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share(texto ? { files: [f], title: 'We Pace', text: vidMsg(v) } : { files: [f], title: 'We Pace' }).then(function () { return true; }, function (e) { return !(e && e.name === 'NotAllowedError'); });
      return false;
    }).catch(function () { return false; });
  }
  U.$$('[data-vp]', el).forEach(function (box) {
    box.onclick = function () {
      var v = V(box.dataset.vp); if (box.querySelector('video')) return;
      box.style.flex = '0 0 100%'; box.style.width = '100%'; box.style.maxWidth = '260px'; box.style.margin = '0 auto'; box.parentNode.style.flexWrap = 'wrap';
      box.innerHTML = '<video controls playsinline autoplay preload="auto" poster="' + VID_BASE + v.poster + '" src="' + VID_BASE + v.arq + '" style="width:100%;height:100%;object-fit:contain;background:#000;display:block"></video>';
      var vd = box.querySelector('video'), pp = vd.play(); if (pp && pp.catch) pp.catch(function () {});
    };
  });
  if (APKADM) U.$$('[data-vl]', el).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); WPNative.abrir(a.href); }; });
  U.$$('[data-vdl]', el).forEach(function (b) { b.onclick = function () { baixar(V(b.dataset.vdl)); }; });
  U.$$('[data-vsh]', el).forEach(function (b) {
    b.onclick = function () {
      var v = V(b.dataset.vsh);
      if (APKADM && WPNative.compartilharArquivo) return nativo(v, '');
      if (APKADM && WPNative.compartilharTexto) return WPNative.compartilharTexto('We Pace', vidMsg(v));
      webShare(v, false).then(function (ok) {
        if (ok) return;
        if (navigator.share) return navigator.share({ title: 'We Pace', text: vidMsg(v) }).catch(function () {});
        copiar(vidMsg(v), 'Mensagem com o link do vídeo copiada!');
      });
    };
  });
  U.$$('[data-vwa]', el).forEach(function (b) {
    b.onclick = function () {
      var v = V(b.dataset.vwa), wa = 'https://wa.me/?text=' + encodeURIComponent(vidMsg(v));
      if (APKADM && WPNative.compartilharArquivo) return nativo(v, 'com.whatsapp');
      if (APKADM) return WPNative.abrir(wa);
      webShare(v, true).then(function (ok) { if (!ok) window.open(wa, '_blank'); });
    };
  });
}
/* ---------- 🌐 SITE DO WE PACE + LINKS ---------- */
var MSG_SITE = 'Conheça o We Pace 🏃 app de corrida grátis. Veja como funciona, os vídeos e deixe seu comentário: ' + WP_CFG.site;
function cardSite() {
  return '<div class="card" id="cSite"><h3>🌐 Site do We Pace</h3><p class="sm">Página pública com tudo sobre o app, os vídeos (comercial, tutorial, regras), Pode/Não pode, FAQ e comentários (só aparecem depois que você aprova em <b>🌐 Site</b>). Link: <a id="stlk" href="' + U.esc(WP_CFG.site) + '" target="_blank" rel="noopener" style="color:var(--lar);font-weight:700;word-break:break-all">' + U.esc(WP_CFG.site.replace('https://', '')) + '</a></p>' +
    '<div class="row" style="flex-wrap:wrap;align-items:stretch"><a class="b neo" id="stab" href="' + U.esc(WP_CFG.site) + '" target="_blank" rel="noopener" style="margin:0;text-align:center;text-decoration:none;flex:1">🔗 Abrir</a><button class="b b2" id="stcp" style="margin:0;flex:1">📋 Copiar</button></div>' +
    '<div class="row" style="flex-wrap:wrap;margin-top:8px;align-items:stretch"><button class="b b2" id="stsh" style="margin:0;flex:1;white-space:nowrap">↗️ Compartilhar</button><button class="b b2" id="stwa" style="margin:0;flex:1">💬 WhatsApp</button><button class="b b2" id="stcm" style="margin:0;flex:1">💬 Comentários</button></div></div>';
}
function ligarSite(el) {
  U.$('#stcp', el).onclick = function () { copiar(WP_CFG.site, 'Link do site copiado!'); };
  U.$('#stsh', el).onclick = function () { if (APKADM && WPNative.compartilharTexto) return WPNative.compartilharTexto('We Pace', MSG_SITE); if (navigator.share) return navigator.share({ title: 'We Pace', text: MSG_SITE }).catch(function () {}); copiar(MSG_SITE, 'Mensagem com o link copiada!'); };
  U.$('#stwa', el).onclick = function () { var u = 'https://wa.me/?text=' + encodeURIComponent(MSG_SITE); if (APKADM) WPNative.abrir(u); else window.open(u, '_blank'); };
  U.$('#stcm', el).onclick = function () { abrir('site'); };
  if (APKADM) ['#stab', '#stlk'].forEach(function (q) { U.$(q, el).onclick = function (e) { e.preventDefault(); WPNative.abrir(WP_CFG.site); }; });
}
function cardLinks() {
  var L = [['📱 App (iPhone/PC/Android)', WP_CFG.curto], ['📲 APK Android', WP_CFG.apk], ['🛡️ APK do ADM', WP_CFG.apkAdm], ['🌐 Site', WP_CFG.site], ['🔐 Painel ADM (navegador)', WP_CFG.adm]];
  return '<div class="card" id="cLinks"><h3>🔗 Links do We Pace</h3>' + L.map(function (x, i) {
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-top:' + (i ? '1px solid #2a2d30' : '0') + '"><div style="flex:1;min-width:0"><div class="sm">' + x[0] + '</div><div class="mu xs" style="word-break:break-all">' + U.esc(x[1]) + '</div></div><button class="s" data-lk="' + U.esc(x[1]) + '">📋</button></div>';
  }).join('') + '<button class="b b2" id="lkall" style="margin-top:8px">📋 Copiar todos</button></div>';
}
function ligarLinks(el) {
  U.$$('[data-lk]', el).forEach(function (b) { b.onclick = function () { copiar(b.dataset.lk, 'Link copiado!'); }; });
  U.$('#lkall', el).onclick = function () { copiar('We Pace 🏃\nApp (iPhone/PC): ' + WP_CFG.curto + '\nAndroid (APK): ' + WP_CFG.apk + '\nSite: ' + WP_CFG.site, 'Links copiados!'); };
}
/* ---------- 🌐 SITE: comentários moderados ---------- */
function adm_site(el) {
  var f = A.siteF || 'pend';
  el.innerHTML = '<div class="card"><p class="sm">Comentários enviados no site (' + U.esc(WP_CFG.site) + '). Nada aparece no site antes de você aprovar. Links, e-mails e telefones já são recusados no envio.</p></div>' +
    '<div class="seg"><button data-sf="pend">Aguardando</button><button data-sf="ok">Aprovados</button><button data-sf="todos">Todos</button></div><div id="sl"><div class="vazio"><span class="spin"></span></div></div>';
  U.$$('[data-sf]', el).forEach(function (b) { if (b.dataset.sf === f) b.classList.add('on'); b.onclick = function () { A.siteF = b.dataset.sf; adm_site(el); }; });
  var q = sb.from('site_comentarios').select('id,nome,texto,created_at,aprovado').order('created_at', { ascending: false }).limit(200);
  if (f === 'pend') q = q.eq('aprovado', false); if (f === 'ok') q = q.eq('aprovado', true);
  q.then(function (r) {
    var l = r.data || [];
    if (!U.$('#sl') || !el.isConnected) return;   /* saiu da aba antes da resposta */
    U.$('#sl').innerHTML = r.error ? '<div class="vazio">' + U.esc(WP.erro(r.error)) + '</div>' : l.length ? l.map(function (c) {
      return '<div class="card" data-sc="' + c.id + '"><div><b>' + U.esc(c.nome) + '</b> <span class="mu xs">' + new Date(c.created_at).toLocaleString('pt-BR') + '</span> ' + (c.aprovado ? '<span class="tag">✅ no site</span>' : '<span class="tag">⏳ aguardando</span>') + '</div>' +
        '<p style="white-space:pre-wrap;margin:8px 0">' + U.esc(c.texto) + '</p><div class="row">' + (c.aprovado ? '<button class="s" data-sa="ocultar">🙈 Ocultar</button>' : '<button class="s p" data-sa="aprovar">✅ Aprovar</button>') + '<button class="s r" data-sa="apagar">🗑️ Apagar</button></div></div>';
    }).join('') : '<div class="vazio">Nenhum comentário aqui.</div>';
    U.$$('[data-sc]', U.$('#sl')).forEach(function (cd) {
      var id = cd.dataset.sc;
      U.$$('[data-sa]', cd).forEach(function (b) { b.onclick = function () {
        var a = b.dataset.sa;
        (a === 'apagar' ? dlg('Apagar este comentário?', 'Apagar', true) : Promise.resolve(true)).then(function (ok) {
          if (!ok) return;
          var op = a === 'apagar' ? sb.from('site_comentarios').delete().eq('id', id) : sb.from('site_comentarios').update({ aprovado: a === 'aprovar' }).eq('id', id);
          op.then(function (x) { if (x.error) return aviso(WP.erro(x.error)); toast(a === 'aprovar' ? 'Aprovado: já aparece no site.' : a === 'ocultar' ? 'Ocultado do site.' : 'Apagado.'); adm_site(el); });
        });
      }; });
    });
  });
}
/* ---------- USUÁRIOS ---------- */
function adm_usuarios(el) {
  el.innerHTML = '<input id="uq" placeholder="Buscar nome, @ ou cidade"><div class="seg" style="margin-top:10px"><button class="on" data-uf="">Todos</button><button data-uf="banido">Banidos</button><button data-uf="vip">VIP</button></div><div id="ul"></div>';
  var f = '', tm;
  function carregar() {
    var t = U.$('#uq').value.trim(), q = sb.from('profiles').select(SELP).order('created_at', { ascending: false }).limit(100);
    if (t) q = q.or('nome.ilike.%' + t + '%,apelido.ilike.%' + t + '%,cidade.ilike.%' + t + '%');
    if (f === 'banido') q = q.eq('status', 'banido'); if (f === 'vip') q = q.gt('vip_until', new Date().toISOString());
    q.then(function (r) {
      var l = r.data || [];
      if (!U.$('#ul')) return;   /* saiu da aba antes da resposta */
      U.$('#ul').innerHTML = l.length ? l.map(function (p) {
        return '<div class="card"><div class="between">' + '<div style="display:flex;gap:10px;align-items:center">' + WP.avatar(p) + '<div>' + perf(p) + '<div class="mu xs">' + U.esc(WP.cidade(p)) + ' · desde ' + U.data(p.created_at) + (p.visto_em ? ' · visto ' + U.quando(p.visto_em) : '') + '</div></div></div>' + (p.status === 'banido' ? '<span class="tag e">banido</span>' : '') + (WP.isVip(p) ? '<span class="tag o">VIP</span>' : '') + '</div>' +
          (p.ban_motivo ? '<p class="sm" style="color:var(--err)">Motivo: ' + U.esc(p.ban_motivo) + '</p>' : '') +
          '<div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="s" data-cpf="' + p.id + '">🪪 CPF</button><button class="s" data-vip="' + p.id + '">★ VIP</button>' + (p.status === 'banido' ? '<button class="s n" data-unb="' + p.id + '">Desbanir</button>' : '<button class="s r" data-ban="' + p.id + '">⛔ Banir</button>') + '</div></div>';
      }).join('') : '<div class="vazio">Ninguém encontrado.</div>';
      U.$$('[data-cpf]').forEach(function (b) { b.onclick = function () { sb.from('cpf').select('cpf').eq('user_id', b.dataset.cpf).maybeSingle().then(function (x) { var c = x.data && x.data.cpf; b.textContent = c ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : 'sem CPF'; }); }; });
      U.$$('[data-ban]').forEach(function (b) { b.onclick = function () { banir(b.dataset.ban, carregar); }; });
      U.$$('[data-unb]').forEach(function (b) { b.onclick = function () { sb.rpc('admin_unban', { p_user: b.dataset.unb }).then(function (x) { if (x.error) aviso(WP.erro(x.error)); carregar(); }); }; });
      U.$$('[data-vip]').forEach(function (b) { b.onclick = function () { perguntar('VIP até', [{ id: 'd', rotulo: 'Data final (vazio = remover VIP)', tipo: 'date' }], 'Salvar').then(function (v) { if (!v) return; sb.rpc('admin_set_vip', { p_user: b.dataset.vip, p_until: v.d ? new Date(v.d + 'T23:59:00').toISOString() : null }).then(function (x) { if (x.error) aviso(WP.erro(x.error)); carregar(); }); }); }; });
    });
  }
  U.$('#uq').oninput = function () { clearTimeout(tm); tm = setTimeout(carregar, 250); };
  U.$$('[data-uf]').forEach(function (b) { b.onclick = function () { f = b.dataset.uf; U.$$('[data-uf]').forEach(function (x) { x.classList.toggle('on', x === b); }); carregar(); }; });
  carregar();
}
function banir(uid, depois) {
  perguntar('Banir usuário', [{ id: 'm', rotulo: 'Motivo', valor: 'Violação das regras do We Pace' }, { id: 'c', rotulo: 'Bloquear o CPF também?', tipo: 'select', valor: 's', opcoes: [['s', 'Sim (não pode criar outra conta)'], ['n', 'Não']] }], 'Banir').then(function (v) {
    if (!v) return; sb.rpc('admin_ban', { p_user: uid, p_motivo: v.m, p_cpf: v.c === 's' }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); toast('Banido.'); if (depois) depois(); });
  });
}
/* ---------- DENÚNCIAS ---------- */
function adm_denuncias(el) {
  el.innerHTML = '<div class="seg"><button class="on" data-rs="aberta">Abertas</button><button data-rs="resolvida">Resolvidas</button><button data-rs="descartada">Descartadas</button></div><div id="rl"></div>';
  var st = 'aberta';
  function carregar() {
    sb.from('reports').select('*,autor_p:profiles!reports_autor_fkey(' + SELP + '),alvo_p:profiles!reports_alvo_user_fkey(' + SELP + ')').eq('status', st).order('created_at', { ascending: false }).limit(100).then(function (r) {
      var l = r.data || [];
      U.$('#rl').innerHTML = l.length ? l.map(function (d) {
        return '<div class="card"><div class="between"><b>' + U.esc(d.motivo) + '</b><span class="tag">' + d.tipo + '</span></div><div class="sm">Denunciado: ' + perf(d.alvo_p) + (d.alvo_p && d.alvo_p.status === 'banido' ? ' <span class="tag e">banido</span>' : '') + '</div><div class="mu xs">por ' + (d.autor_p ? '@' + U.esc(d.autor_p.apelido) : '?') + ' · ' + U.dataHora(d.created_at) + '</div>' + (d.detalhe ? '<p class="sm">' + U.esc(d.detalhe) + '</p>' : '') +
          '<div id="rv_' + d.id + '"></div><div class="row" style="flex-wrap:wrap;margin-top:8px"><button class="s" data-ver="' + d.id + '">👁️ Ver conteúdo</button>' + (d.tipo !== 'perfil' && d.alvo_id ? '<button class="s r" data-rem="' + d.id + '">🗑️ Remover</button>' : '') + (d.alvo_user ? '<button class="s r" data-ban="' + d.alvo_user + '" data-rid="' + d.id + '">⛔ Banir</button>' : '') +
          (st === 'aberta' ? '<button class="s n" data-ok="' + d.id + '">✓ Resolvida</button><button class="s" data-desc="' + d.id + '">Descartar</button>' : '') + '</div></div>';
      }).join('') : '<div class="vazio">Nada aqui.</div>';
      var por = {}; l.forEach(function (d) { por[d.id] = d; });
      function marcar(id, s) { return sb.from('reports').update({ status: s, resolvida_em: new Date().toISOString() }).eq('id', id).then(carregar); }
      U.$$('[data-ok]').forEach(function (b) { b.onclick = function () { marcar(b.dataset.ok, 'resolvida'); }; });
      U.$$('[data-desc]').forEach(function (b) { b.onclick = function () { marcar(b.dataset.desc, 'descartada'); }; });
      U.$$('[data-ban]').forEach(function (b) { b.onclick = function () { banir(b.dataset.ban, function () { marcar(b.dataset.rid, 'resolvida'); }); }; });
      U.$$('[data-ver]').forEach(function (b) { b.onclick = function () { verAlvo(por[b.dataset.ver], U.$('#rv_' + b.dataset.ver)); }; });
      U.$$('[data-rem]').forEach(function (b) { b.onclick = function () { var d = por[b.dataset.rem]; dlg('Remover este conteúdo?', 'Remover', true).then(function (ok) { if (ok) removerAlvo(d).then(function (e) { if (e) return aviso(WP.erro(e)); marcar(d.id, 'resolvida'); toast('Removido.'); }); }); }; });
    });
  }
  U.$$('[data-rs]').forEach(function (b) { b.onclick = function () { st = b.dataset.rs; U.$$('[data-rs]').forEach(function (x) { x.classList.toggle('on', x === b); }); carregar(); }; });
  carregar();
}
var TAB_ALVO = { post: 'posts', comentario: 'comments', mensagem: 'messages', encontro: 'encontros', grupo: 'grupos', live: 'lives' };
function verAlvo(d, box) {
  if (d.tipo === 'perfil') { box.innerHTML = '<p class="sm">Perfil: ' + perf(d.alvo_p) + (d.alvo_p && d.alvo_p.foto ? '<br><img src="' + WP.pub(d.alvo_p.foto) + '" style="max-width:160px;border-radius:10px">' : '') + '</p>'; return; }
  var t = TAB_ALVO[d.tipo]; if (!t) return;
  var p = sb.from(t).select('*').eq('id', d.alvo_id).maybeSingle();
  if (d.tipo === 'mensagem') p = p.then(function (r) { if (r.data) return r; return sb.from('grupo_msgs').select('*').eq('id', d.alvo_id).maybeSingle(); });
  p.then(function (r) {
    var x = r.data; if (!x) { box.innerHTML = '<p class="mu sm">Conteúdo já não existe.</p>'; return; }
    var h = '<div class="card" style="background:var(--bg2)">' + (x.texto ? '<p style="white-space:pre-wrap">' + U.esc(x.texto) + '</p>' : '') + (x.titulo ? '<b>' + U.esc(x.titulo) + '</b>' : '') + (x.nome ? '<b>' + U.esc(x.nome) + '</b>' : '');
    if (x.midia && (d.tipo === 'post')) h += x.midia_tipo === 'video' ? '<video src="' + WP.pub(x.midia) + '" controls style="width:100%"></video>' : '<img src="' + WP.pub(x.midia) + '" style="width:100%;border-radius:10px">';
    box.innerHTML = h + '</div>';
    if (x.midia && d.tipo === 'mensagem') sb.storage.from(WP_CFG.chat).createSignedUrl(x.midia, 600).then(function (s) { if (s.data) box.querySelector('.card').insertAdjacentHTML('beforeend', x.midia_tipo === 'video' ? '<video src="' + s.data.signedUrl + '" controls style="width:100%"></video>' : '<img src="' + s.data.signedUrl + '" style="width:100%;border-radius:10px">'); });
  });
}
function removerAlvo(d) {
  var t = TAB_ALVO[d.tipo]; if (!t) return Promise.resolve(null);
  if (d.tipo === 'mensagem') return sb.rpc('apagar_msg', { p_id: d.alvo_id, p_todos: true }).then(function (r) { if (r.error && /não encontrada/.test(r.error.message)) return sb.from('grupo_msgs').delete().eq('id', d.alvo_id).then(function (x) { return x.error; }); if (r.data && r.data.arquivo) WP.apagarArquivos([r.data.arquivo], WP_CFG.chat); return r.error; });
  if (d.tipo === 'live') return sb.from('lives').update({ status: 'fim', ended_at: new Date().toISOString() }).eq('id', d.alvo_id).then(function (x) { return x.error; });
  if (d.tipo === 'encontro') return sb.from('encontros').update({ cancelado: true }).eq('id', d.alvo_id).then(function (x) { return x.error; });
  return sb.from(t).select('*').eq('id', d.alvo_id).maybeSingle().then(function (r) {
    var x = r.data; return sb.from(t).delete().eq('id', d.alvo_id).then(function (y) { if (!y.error && x) WP.apagarArquivos([x.midia, x.thumb, x.foto]); return y.error; });
  });
}
/* ---------- POSTS ---------- */
function adm_posts(el) {
  sb.from('posts').select('*,autor:profiles!posts_user_id_fkey(' + SELP + ')').order('created_at', { ascending: false }).limit(60).then(function (r) {
    var l = r.data || [];
    el.innerHTML = l.length ? l.map(function (p) {
      return '<div class="card"><div class="between">' + perf(p.autor) + '<span class="mu xs">' + U.dataHora(p.created_at) + '</span></div>' + (p.texto ? '<p class="sm" style="white-space:pre-wrap">' + U.esc(p.texto) + '</p>' : '') +
        (p.midia ? (p.midia_tipo === 'video' ? '<video src="' + WP.pub(p.midia) + '" controls preload="metadata" style="width:100%;max-height:300px"></video>' : '<img src="' + WP.pub(p.thumb || p.midia) + '" style="max-width:100%;max-height:300px;border-radius:10px">') : '') +
        '<div class="row" style="margin-top:8px"><button class="s r" data-del="' + p.id + '">🗑️ Remover</button><button class="s r" data-ban="' + p.user_id + '">⛔ Banir autor</button></div></div>';
    }).join('') : '<div class="vazio">Nenhum post.</div>';
    var por = {}; l.forEach(function (p) { por[p.id] = p; });
    U.$$('[data-del]', el).forEach(function (b) { b.onclick = function () { dlg('Remover este post?', 'Remover', true).then(function (ok) { if (!ok) return; var p = por[b.dataset.del]; sb.from('posts').delete().eq('id', p.id).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); WP.apagarArquivos([p.midia, p.thumb]); adm_posts(el); }); }); }; });
    U.$$('[data-ban]', el).forEach(function (b) { b.onclick = function () { banir(b.dataset.ban, function () { adm_posts(el); }); }; });
  });
}
/* ---------- CORRIDAS ---------- */
function adm_corridas(el) {
  el.innerHTML = '<div class="seg"><button class="on" data-cf="">Recentes</button><button data-cf="inv">Inválidas (anti-trapaça)</button></div><div id="crl"></div>';
  var f = '';
  function carregar() {
    var q = sb.from('runs').select('id,user_id,started_at,dur_s,dist_m,pace_s_km,valido,invalido_motivo,autor:profiles!runs_user_id_fkey(' + SELP + ')').order('started_at', { ascending: false }).limit(100);
    if (f === 'inv') q = q.eq('valido', false);
    q.then(function (r) {
      var l = r.data || [];
      U.$('#crl').innerHTML = '<div class="card">' + (l.length ? l.map(function (x) { return '<div class="conv"><div class="t"><b>' + Geo.fmtKm(x.dist_m) + ' km · ' + Geo.fmtTempo(x.dur_s) + ' · ' + Geo.fmtPace(x.pace_s_km) + '/km</b><span>' + (x.autor ? '@' + U.esc(x.autor.apelido) : '') + ' · ' + U.dataHora(x.started_at) + (x.valido ? '' : ' · ⚠️ ' + U.esc(x.invalido_motivo || '')) + '</span></div><button class="s r" data-del="' + x.id + '">🗑️</button></div>'; }).join('') : '<div class="vazio">Nenhuma.</div>') + '</div>';
      U.$$('[data-del]').forEach(function (b) { b.onclick = function () { dlg('Apagar esta corrida?', 'Apagar', true).then(function (ok) { if (ok) sb.from('runs').delete().eq('id', b.dataset.del).then(carregar); }); }; });
    });
  }
  U.$$('[data-cf]').forEach(function (b) { b.onclick = function () { f = b.dataset.cf; U.$$('[data-cf]').forEach(function (x) { x.classList.toggle('on', x === b); }); carregar(); }; });
  carregar();
}
/* ---------- LIVES ---------- */
function adm_lives(el) {
  sb.from('lives').select('*,autor:profiles!lives_user_id_fkey(' + SELP + ')').order('created_at', { ascending: false }).limit(50).then(function (r) {
    var l = r.data || [];
    el.innerHTML = '<div class="card">' + (l.length ? l.map(function (x) { var on = x.status === 'ao_vivo' && new Date(x.visto_em) > new Date(Date.now() - 120000); return '<div class="conv"><div class="t"><b>' + (on ? '🔴 AO VIVO · ' : '') + perf(x.autor) + '</b><span>' + U.esc(x.titulo || '') + ' · ' + U.dataHora(x.created_at) + (x.ended_at ? ' até ' + U.hora(x.ended_at) : '') + '</span></div>' + (x.status === 'ao_vivo' ? '<button class="s" data-ass="' + x.id + '">👁️</button><button class="s r" data-fim="' + x.id + '">Encerrar</button>' : '') + '<button class="s r" data-ban="' + x.user_id + '">⛔</button></div>'; }).join('') : '<div class="vazio">Nenhuma live ainda.</div>') + '</div>';
    U.$$('[data-fim]', el).forEach(function (b) { b.onclick = function () { sb.from('lives').update({ status: 'fim', ended_at: new Date().toISOString() }).eq('id', b.dataset.fim).then(function () { adm_lives(el); }); }; });
    U.$$('[data-ass]', el).forEach(function (b) { b.onclick = function () { window.open(WP_CFG.appUrl, '_blank'); }; });
    U.$$('[data-ban]', el).forEach(function (b) { b.onclick = function () { banir(b.dataset.ban, function () { adm_lives(el); }); }; });
  });
}
/* ---------- GRUPOS / ENCONTROS ---------- */
function adm_grupos(el) {
  sb.from('grupos').select('*,grupo_membros(count),dono_p:profiles!grupos_dono_fkey(' + SELP + ')').order('created_at', { ascending: false }).limit(100).then(function (r) {
    var l = r.data || [];
    el.innerHTML = '<div class="card">' + (l.length ? l.map(function (g) { return '<div class="conv"><div class="t"><b>' + U.esc(g.nome) + '</b><span>' + (g.publico ? 'público' : 'privado') + ' · ' + ((g.grupo_membros[0] || {}).count || 0) + ' membros · dono @' + U.esc(g.dono_p ? g.dono_p.apelido : '?') + ' · ' + U.esc(g.cidade || '') + '</span></div><button class="s r" data-del="' + g.id + '">🗑️</button></div>'; }).join('') : '<div class="vazio">Nenhum grupo.</div>') + '</div>';
    U.$$('[data-del]', el).forEach(function (b) { b.onclick = function () { dlg('Apagar o grupo inteiro (posts, chat, encontros)?', 'Apagar', true).then(function (ok) { if (ok) sb.from('grupos').delete().eq('id', b.dataset.del).then(function () { adm_grupos(el); }); }); }; });
  });
}
function adm_encontros(el) {
  sb.from('encontros').select('*,criador_p:profiles!encontros_criador_fkey(' + SELP + '),encontro_part(count)').order('quando', { ascending: false }).limit(100).then(function (r) {
    var l = r.data || [];
    el.innerHTML = '<div class="card">' + (l.length ? l.map(function (e) { return '<div class="conv"><div class="t"><b>' + (e.cancelado ? '❌ ' : '') + U.esc(e.titulo) + '</b><span>' + U.dataHora(e.quando) + ' · ' + U.esc(e.cidade || '') + ' · ' + ((e.encontro_part[0] || {}).count || 0) + ' pessoas · @' + U.esc(e.criador_p ? e.criador_p.apelido : '?') + '</span></div>' + (!e.cancelado ? '<button class="s r" data-can="' + e.id + '">Cancelar</button>' : '') + '</div>'; }).join('') : '<div class="vazio">Nenhum encontro.</div>') + '</div>';
    U.$$('[data-can]', el).forEach(function (b) { b.onclick = function () { sb.from('encontros').update({ cancelado: true }).eq('id', b.dataset.can).then(function () { adm_encontros(el); }); }; });
  });
}
/* ---------- CORRIDAS DO MÊS (eventos) ---------- */
function adm_eventos(el) {
  sb.from('eventos').select('*').order('data', { ascending: false }).limit(200).then(function (r) {
    var l = r.data || [];
    el.innerHTML = '<button class="b" id="evn" style="margin-top:0">➕ Cadastrar corrida</button><p class="mu xs">Cadastre só eventos reais, com o link oficial de inscrição. O feed mostra um evento em destaque a cada N posts (Ajustes).</p>' +
      (l.length ? l.map(function (e) { return '<div class="card"><div class="between"><b>' + (e.destaque ? '⭐ ' : '') + U.esc(e.nome) + '</b>' + (e.ativo ? '<span class="tag ok">ativo</span>' : '<span class="tag">inativo</span>') + '</div><div class="mu sm">' + U.data(e.data + 'T12:00') + ' · ' + U.esc([e.cidade, e.uf].filter(Boolean).join('/')) + ' · ' + U.esc(e.distancias || '') + '</div><div class="row" style="margin-top:8px"><button class="s" data-ed="' + e.id + '">✏️ Editar</button><button class="s" data-at="' + e.id + '">' + (e.ativo ? 'Desativar' : 'Ativar') + '</button><button class="s" data-de="' + e.id + '">' + (e.destaque ? 'Tirar destaque' : '⭐ Destacar') + '</button><button class="s r" data-del="' + e.id + '">🗑️</button></div></div>'; }).join('') : '<div class="vazio">Nenhuma corrida cadastrada.</div>');
    var por = {}; l.forEach(function (e) { por[e.id] = e; });
    U.$('#evn').onclick = function () { editarEvento({}, function () { adm_eventos(el); }); };
    U.$$('[data-ed]', el).forEach(function (b) { b.onclick = function () { editarEvento(por[b.dataset.ed], function () { adm_eventos(el); }); }; });
    U.$$('[data-at]', el).forEach(function (b) { b.onclick = function () { var e = por[b.dataset.at]; sb.from('eventos').update({ ativo: !e.ativo }).eq('id', e.id).then(function () { adm_eventos(el); }); }; });
    U.$$('[data-de]', el).forEach(function (b) { b.onclick = function () { var e = por[b.dataset.de]; sb.from('eventos').update({ destaque: !e.destaque }).eq('id', e.id).then(function () { adm_eventos(el); }); }; });
    U.$$('[data-del]', el).forEach(function (b) { b.onclick = function () { dlg('Apagar este evento?', 'Apagar', true).then(function (ok) { if (ok) sb.from('eventos').delete().eq('id', b.dataset.del).then(function () { adm_eventos(el); }); }); }; });
  });
}
function imagemAdm(pasta) {
  return escolherFoto().then(function (fs) { if (!fs[0]) return null; return WP.arquivoImg(fs[0]).then(function (i) { return WP.redimensionar(i, 1400, 0.86); }).then(function (b) { return WP.subir(pasta + '/adm/' + Date.now().toString(36) + '.jpg', b); }); });
}
function editarEvento(e, depois) {
  var img = e.imagem || null;
  var m = modal('<label>Nome</label><input id="n" value="' + U.esc(e.nome || '') + '"><div class="row"><div><label>Data</label><input id="d" type="date" value="' + (e.data || '') + '"></div><div><label>Hora</label><input id="h" value="' + U.esc(e.hora || '') + '" placeholder="06:00"></div></div>' +
    '<div class="row"><div><label>Cidade</label><input id="c" value="' + U.esc(e.cidade || '') + '"></div><div style="flex:0 0 92px"><label>UF</label>' + ufSelect('u', e.uf) + '</div></div><label>Local</label><input id="l" value="' + U.esc(e.local_nome || '') + '">' +
    '<label>Distâncias</label><input id="ds" value="' + U.esc(e.distancias || '') + '" placeholder="5 km · 10 km · 21 km"><label>Link de inscrição (https://…)</label><input id="k" value="' + U.esc(e.link || '') + '"><label>Descrição</label><textarea id="de">' + U.esc(e.descricao || '') + '</textarea>' +
    '<button class="s" id="im" style="margin-top:10px">🖼️ Imagem</button> <span id="imok" class="mu sm">' + (img ? '✓' : '') + '</span><label class="chk"><input type="checkbox" id="dq"' + (e.destaque ? ' checked' : '') + '> Destaque</label><label class="chk"><input type="checkbox" id="at"' + (e.ativo !== false ? ' checked' : '') + '> Ativo</label><button class="b" id="sv">Salvar</button>', { titulo: e.id ? 'Editar corrida' : 'Nova corrida' });
  U.$('#im', m.el).onclick = function () { imagemAdm('eventos').then(function (p) { if (p) { img = p; U.$('#imok', m.el).textContent = '✓ imagem enviada'; } }, function (er) { aviso(WP.erro(er)); }); };
  U.$('#sv', m.el).onclick = function () {
    var row = { nome: U.$('#n', m.el).value.trim(), data: U.$('#d', m.el).value, hora: U.$('#h', m.el).value.trim() || null, cidade: U.$('#c', m.el).value.trim() || null, uf: U.$('#u', m.el).value || null, local_nome: U.$('#l', m.el).value.trim() || null,
      distancias: U.$('#ds', m.el).value.trim() || null, link: U.$('#k', m.el).value.trim() || null, descricao: U.$('#de', m.el).value.trim() || null, imagem: img, destaque: U.$('#dq', m.el).checked, ativo: U.$('#at', m.el).checked };
    if (!row.nome || !row.data) return aviso('Nome e data são obrigatórios.'); if (row.link && !/^https?:\/\//.test(row.link)) return aviso('O link deve começar com https://');
    (e.id ? sb.from('eventos').update(row).eq('id', e.id) : sb.from('eventos').insert(row)).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); m.fechar(); depois(); });
  };
}
/* ---------- ANÚNCIOS (espaço próprio: imagem ou vídeo, botão, frequência, contagem) ---------- */
function adm_anuncios(el) {
  Promise.all([sb.from('anuncios').select('*').order('created_at', { ascending: false }), sb.rpc('anuncio_stats')]).then(function (rr) {
    if (!el.isConnected) return;
    var l = rr[0].data || [], st = {}, s = WP.set;
    (rr[1].data || []).forEach(function (x) { st[x.anuncio_id] = x; });
    var pct = function (c, i) { return i ? (100 * c / i).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—'; };
    el.innerHTML = '<div class="card" id="anesp"><h3>📣 Espaço de anúncio</h3><label class="chk"><input type="checkbox" id="ana"' + (s.anuncio_ativo ? ' checked' : '') + '> <b>Espaço de anúncio ligado</b></label>' +
      '<label>No feed: 1 anúncio a cada N posts</label><input id="anc" type="number" min="2" max="100" value="' + s.anuncio_cada + '">' +
      '<label class="chk"><input type="checkbox" id="anr"' + (s.anuncio_resumo !== false ? ' checked' : '') + '> Mostrar também (pequeno) no resumo, depois de finalizar a corrida</label>' +
      '<p class="mu xs">Nunca aparece com a corrida gravando. Aparece como "Patrocinado" e a pessoa pode fechar. Vídeo: mudo, toca sozinho quando aparece na tela; tocar no vídeo liga o som. Pode cadastrar <b>vários anúncios</b> (cada um com vídeo ou imagem, link e ligado/desligado): o app alterna entre os ativos (peso maior aparece mais vezes).</p>' +
      '<button class="b" id="ansv" style="margin:0">Salvar</button><div class="mu xs" style="margin-top:6px">Situação: <b id="ansit">' + (s.anuncio_ativo ? '<span class="neon">LIGADO</span>' : 'desligado') + '</b></div></div>' +
      '<button class="b" id="an">➕ Novo anúncio</button>' +
      (l.length ? '' : '<div class="vazio">Nenhum anúncio cadastrado.</div>') +
      l.map(function (a) {
        var x = st[a.id] || {}, im = +x.impressoes || 0, cl = +x.cliques || 0;
        var prev = a.tipo === 'video' ? '<video src="' + U.esc(Anuncio.url(a.video)) + '"' + (a.imagem ? ' poster="' + U.esc(Anuncio.url(a.imagem)) + '"' : '') + ' controls playsinline preload="none" style="width:100%;max-height:200px;border-radius:10px;background:#000"></video>'
          : '<img src="' + U.esc(Anuncio.url(a.imagem)) + '" style="width:100%;max-height:180px;object-fit:cover;border-radius:10px">';
        return '<div class="card" data-anc="' + a.id + '">' + prev + '<div class="between" style="margin-top:6px"><b>' + U.esc(a.titulo || '(sem título)') + '</b>' + (a.ativo ? '<span class="tag ok">ativo</span>' : '<span class="tag">inativo</span>') + '</div>' +
          '<div class="mu xs">' + (a.tipo === 'video' ? '🎬 Vídeo' : '🖼️ Imagem') + ' · botão "' + U.esc(a.botao || 'Saiba mais') + '" → ' + U.esc(a.link || '(sem link)') + '<br>Onde: ' + [a.no_feed !== false ? 'feed' : '', a.no_resumo !== false ? 'resumo da corrida' : ''].filter(Boolean).join(' + ') + ' · peso ' + (a.peso || 1) + '</div>' +
          '<div class="kpis an-st" style="margin-top:8px"><div><b data-imp>' + im + '</b><span>impressões</span></div><div><b data-cli>' + cl + '</b><span>cliques</span></div><div><b>' + pct(cl, im) + '</b><span>CTR</span></div></div>' +
          '<div class="mu xs">Pessoas: ' + (+x.pessoas || 0) + ' · feed ' + (+x.imp_feed || 0) + ' / resumo ' + (+x.imp_resumo || 0) + ' · 7 dias: ' + (+x.imp_7d || 0) + ' imp., ' + (+x.cli_7d || 0) + ' cliques · fecharam ' + (+x.fechou || 0) + ' · ligaram o som ' + (+x.som || 0) + '</div>' +
          '<div class="row" style="margin-top:8px"><button class="s" data-ed="' + a.id + '">✏️ Editar</button><button class="s" data-at="' + a.id + '">' + (a.ativo ? 'Desativar' : 'Ativar') + '</button><button class="s" data-zr="' + a.id + '">Zerar contagem</button><button class="s r" data-del="' + a.id + '">🗑️</button></div></div>';
      }).join('');
    var por = {}; l.forEach(function (a) { por[a.id] = a; });
    U.$('#ansv').onclick = function () {
      var up = { anuncio_ativo: U.$('#ana').checked, anuncio_cada: Math.max(2, Math.min(100, +U.$('#anc').value || 8)), anuncio_resumo: U.$('#anr').checked, updated_at: new Date().toISOString() };
      sb.from('settings').update(up).eq('id', 1).select().single().then(function (r) { if (r.error) return aviso(WP.erro(r.error)); WP.set = r.data; toast(up.anuncio_ativo ? 'Espaço de anúncio LIGADO.' : 'Espaço de anúncio desligado.'); adm_anuncios(el); });
    };
    U.$('#an').onclick = function () { editarAnuncio({}, function () { adm_anuncios(el); }); };
    U.$$('[data-ed]', el).forEach(function (b) { b.onclick = function () { editarAnuncio(por[b.dataset.ed], function () { adm_anuncios(el); }); }; });
    U.$$('[data-at]', el).forEach(function (b) { b.onclick = function () { var a = por[b.dataset.at]; sb.from('anuncios').update({ ativo: !a.ativo, updated_at: new Date().toISOString() }).eq('id', a.id).then(function () { adm_anuncios(el); }); }; });
    U.$$('[data-zr]', el).forEach(function (b) { b.onclick = function () { dlg('Zerar impressões e cliques deste anúncio?', 'Zerar', true).then(function (ok) { if (ok) sb.from('anuncio_eventos').delete().eq('anuncio_id', b.dataset.zr).then(function () { adm_anuncios(el); }); }); }; });
    U.$$('[data-del]', el).forEach(function (b) { b.onclick = function () { var a = por[b.dataset.del]; dlg('Apagar este anúncio (e a contagem dele)?', 'Apagar', true).then(function (ok) { if (!ok) return; sb.from('anuncios').delete().eq('id', a.id).then(function () { WP.apagarArquivos([a.imagem, a.video].filter(function (p) { return p && !/^https?:/.test(p); })); adm_anuncios(el); }); }); }; });
  });
}
function editarAnuncio(a, depois) {
  var img = a.imagem || null, vid = a.video || null, tipo = a.tipo || 'imagem';
  var m = modal('<label>Tipo</label><select id="tp"><option value="imagem">🖼️ Imagem</option><option value="video">🎬 Vídeo</option></select>' +
    '<div id="bvid"><label>Vídeo (link https://… .mp4) ou envie um arquivo MP4</label><input id="vu" value="' + U.esc(vid && /^https?:/.test(vid) ? vid : '') + '" placeholder="https://…/video.mp4"><button class="s" id="vf" style="margin-top:6px">📤 Enviar vídeo (MP4 até 50 MB)</button> <span id="vok" class="mu sm">' + (vid && !/^https?:/.test(vid) ? '✓ vídeo enviado' : '') + '</span></div>' +
    '<label id="limg">Imagem</label><input id="iu" value="' + U.esc(img && /^https?:/.test(img) ? img : '') + '" placeholder="https://…/imagem.jpg (ou envie)"><button class="s" id="im" style="margin-top:6px">🖼️ Enviar imagem</button> <span id="imok" class="mu sm">' + (img && !/^https?:/.test(img) ? '✓ imagem enviada' : '') + '</span>' +
    '<label>Título</label><input id="t" maxlength="80" value="' + U.esc(a.titulo || '') + '"><label>Texto do botão</label><input id="bt" maxlength="20" value="' + U.esc(a.botao || 'Saiba mais') + '">' +
    '<label>Link do botão (https://…)</label><input id="k" value="' + U.esc(a.link || '') + '">' +
    '<label class="chk"><input type="checkbox" id="nf"' + (a.no_feed !== false ? ' checked' : '') + '> No feed</label><label class="chk"><input type="checkbox" id="nr"' + (a.no_resumo !== false ? ' checked' : '') + '> No resumo da corrida (pequeno)</label>' +
    '<label>Peso (1–10: com vários anúncios, peso maior aparece mais vezes)</label><input id="pe" type="number" min="1" max="10" value="' + (a.peso || 1) + '">' +
    '<label class="chk"><input type="checkbox" id="at"' + (a.ativo ? ' checked' : '') + '> Ativo</label><button class="b" id="sv">Salvar</button>', { titulo: a.id ? 'Editar anúncio' : 'Novo anúncio' });
  var tp = U.$('#tp', m.el); tp.value = tipo;
  var mostra = function () { var v = tp.value === 'video'; U.$('#bvid', m.el).style.display = v ? '' : 'none'; U.$('#limg', m.el).textContent = v ? 'Capa do vídeo (pôster) — recomendado' : 'Imagem'; };
  tp.onchange = mostra; mostra();
  U.$('#im', m.el).onclick = function () { imagemAdm('anuncios').then(function (p) { if (p) { img = p; U.$('#iu', m.el).value = ''; U.$('#imok', m.el).textContent = '✓ imagem enviada'; } }, function (er) { aviso(WP.erro(er)); }); };
  U.$('#vf', m.el).onclick = function () {
    escolherFoto(false, false, true).then(function (fs) {
      var f = fs[0]; if (!f) return; if (!/^video\/(mp4|webm|quicktime)$/.test(f.type) && !/\.(mp4|webm|mov)$/i.test(f.name)) return aviso('Escolha um vídeo MP4.');
      if (f.size > 50 * 1024 * 1024) return aviso('Vídeo maior que 50 MB.');
      U.$('#vok', m.el).textContent = '⏳ enviando…';
      var ext = (/\.(webm|mov)$/i.exec(f.name) || [0, 'mp4'])[1].toLowerCase();
      WP.subir('anuncios/adm/' + Date.now().toString(36) + '.' + ext, f).then(function (p) { vid = p; U.$('#vu', m.el).value = ''; U.$('#vok', m.el).textContent = '✓ vídeo enviado'; }, function (er) { U.$('#vok', m.el).textContent = ''; aviso(WP.erro(er)); });
    });
  };
  U.$('#sv', m.el).onclick = function () {
    var iu = U.$('#iu', m.el).value.trim(), vu = U.$('#vu', m.el).value.trim(), k = U.$('#k', m.el).value.trim(), t = tp.value;
    if (iu) { if (!/^https:\/\/\S+$/.test(iu)) return aviso('O link da imagem deve começar com https://'); img = iu; }
    if (t === 'video' && vu) { if (!/^https:\/\/\S+$/.test(vu)) return aviso('O link do vídeo deve começar com https://'); vid = vu; }
    if (t === 'imagem' && !img) return aviso('Escolha a imagem.'); if (t === 'video' && !vid) return aviso('Informe o vídeo (link ou arquivo).');
    if (k && !/^https?:\/\//.test(k)) return aviso('Link deve começar com https://');
    var row = { tipo: t, imagem: img, video: t === 'video' ? vid : null, titulo: U.$('#t', m.el).value.trim() || null, botao: U.$('#bt', m.el).value.trim() || null, link: k || null,
      no_feed: U.$('#nf', m.el).checked, no_resumo: U.$('#nr', m.el).checked, peso: Math.max(1, Math.min(10, +U.$('#pe', m.el).value || 1)), ativo: U.$('#at', m.el).checked, updated_at: new Date().toISOString() };
    (a.id ? sb.from('anuncios').update(row).eq('id', a.id) : sb.from('anuncios').insert(row)).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); m.fechar(); if (window.Anuncio) Anuncio.limpar(); depois(); });
  };
}
/* ---------- PLANOS (valores + recursos por plano) ---------- */
function adm_planos(el) {
  Promise.all([sb.from('planos').select('*').order('ordem'), sb.from('recursos').select('*').order('ordem'), sb.from('plano_recursos').select('*')]).then(function (r) {
    var pl = r[0].data || [], rc = r[1].data || [], pr = {}; (r[2].data || []).forEach(function (x) { pr[x.plano + ':' + x.recurso] = x.permitido; });
    el.innerHTML = '<div class="card ' + (WP.set.cobranca_ativa ? '' : 'sm') + '">' + (WP.set.cobranca_ativa ? '⚠️ Cobrança <b>ATIVA</b>: as regras abaixo valem agora.' : 'Cobrança <b>desligada</b>: hoje tudo é grátis para todos. Estas regras só passam a valer quando você ligar "Cobrança ativa" em Ajustes.') + '</div>' +
      '<div class="card"><h3>Valores</h3>' + pl.map(function (p) { return '<div class="row" style="margin-bottom:8px"><input data-pn="' + p.id + '" value="' + U.esc(p.nome) + '"><input data-pd="' + p.id + '" type="number" value="' + p.dias + '" style="flex:0 0 80px" title="dias"><input data-pp="' + p.id + '" inputmode="decimal" value="' + String(p.preco).replace('.', ',') + '" style="flex:0 0 100px" title="R$"><label class="chk" style="flex:0 0 auto;margin:0"><input type="checkbox" data-pa="' + p.id + '"' + (p.ativo ? ' checked' : '') + '>ativo</label></div>'; }).join('') + '<p class="mu xs">nome · dias · preço (R$)</p><button class="b" id="psv">Salvar valores</button></div>' +
      '<div class="card"><h3>O que cada plano pode fazer</h3><table class="splits"><tr><th>Recurso</th><th>Grátis</th><th>VIP</th></tr>' + rc.map(function (x) { return '<tr><td>' + U.esc(x.nome) + '</td><td><input type="checkbox" data-r="gratis:' + x.id + '"' + (pr['gratis:' + x.id] ? ' checked' : '') + '></td><td><input type="checkbox" data-r="vip:' + x.id + '"' + (pr['vip:' + x.id] ? ' checked' : '') + '></td></tr>'; }).join('') + '</table><p class="mu xs">Muda na hora (servidor e app).</p></div>';
    U.$$('[data-r]', el).forEach(function (c) { c.onchange = function () { var k = c.dataset.r.split(':'); sb.from('plano_recursos').update({ permitido: c.checked }).eq('plano', k[0]).eq('recurso', k[1]).then(function (x) { toast(x.error ? WP.erro(x.error) : 'Salvo.'); }); }; });
    U.$('#psv').onclick = function () {
      Promise.all(pl.map(function (p) { return sb.from('planos').update({ nome: U.$('[data-pn="' + p.id + '"]').value.trim(), dias: +U.$('[data-pd="' + p.id + '"]').value, preco: parseFloat(U.$('[data-pp="' + p.id + '"]').value.replace(',', '.')), ativo: U.$('[data-pa="' + p.id + '"]').checked }).eq('id', p.id); })).then(function (rs) { var e = rs.filter(function (x) { return x.error; })[0]; toast(e ? WP.erro(e.error) : 'Valores salvos.'); });
    };
  });
}
function adm_pedidos(el) {
  sb.from('pedidos').select('*,p:profiles!pedidos_user_id_fkey(' + SELP + ')').order('created_at', { ascending: false }).limit(100).then(function (r) {
    var l = r.data || [];
    el.innerHTML = (WP.set.cobranca_ativa ? '' : '<div class="card sm">Cobrança desligada: ninguém precisa pagar agora.</div>') + '<div class="card">' + (l.length ? l.map(function (o) { return '<div class="conv"><div class="t"><b>' + perf(o.p) + '</b><span>' + U.esc(o.plano_id) + ' · ' + U.money(o.valor) + ' · ' + U.dataHora(o.created_at) + ' · ' + o.status + '</span></div>' + (o.status === 'pendente' ? '<button class="s n" data-ok="' + o.id + '">Pago ✓</button><button class="s r" data-no="' + o.id + '">✕</button>' : '') + '</div>'; }).join('') : '<div class="vazio">Nenhum pedido.</div>') + '</div>';
    U.$$('[data-ok]', el).forEach(function (b) { b.onclick = function () { sb.rpc('admin_pedido', { p_id: b.dataset.ok, p_pago: true }).then(function (x) { if (x.error) aviso(WP.erro(x.error)); adm_pedidos(el); }); }; });
    U.$$('[data-no]', el).forEach(function (b) { b.onclick = function () { sb.rpc('admin_pedido', { p_id: b.dataset.no, p_pago: false }).then(function () { adm_pedidos(el); }); }; });
  });
}
/* ---------- NÍVEIS DO CORREDOR (lista editável) ---------- */
function adm_niveis(el) {
  Promise.all([sb.from('niveis').select('*').order('ordem'), sb.from('profiles').select('nivel')]).then(function (r) {
    var l = r[0].data || [], cont = {}; (r[1].data || []).forEach(function (p) { cont[p.nivel || '—'] = (cont[p.nivel || '—'] || 0) + 1; });
    el.innerHTML = '<div class="card"><p class="mu sm" style="margin-top:0">Aparecem no cadastro (obrigatório para contas novas), no perfil, nos posts e nos filtros de grupos/encontros/ranking. Desativar esconde a opção para quem ainda vai escolher (quem já tem continua com ela).</p>' +
      l.map(function (n) { return '<div class="card" style="background:var(--bg2)" data-nid="' + U.esc(n.id) + '"><div class="between"><b>' + U.esc(n.id) + '</b><span class="mu xs">' + (cont[n.id] || 0) + ' corredores</span></div><label>Nome</label><input data-k="nome" maxlength="30" value="' + U.esc(n.nome) + '"><label>Ajuda (1 linha)</label><input data-k="ajuda" maxlength="140" value="' + U.esc(n.ajuda) + '"><div class="row"><div><label>Ordem</label><input data-k="ordem" type="number" value="' + n.ordem + '"></div><div><label class="chk" style="margin-top:30px"><input type="checkbox" data-k="ativo"' + (n.ativo ? ' checked' : '') + '> Ativo</label></div></div><button class="s" data-nsv>Salvar</button></div>'; }).join('') +
      '<div class="mu xs">' + (cont['—'] || 0) + ' conta(s) ainda sem nível (o app pede ao abrir).</div><button class="b" id="nnovo">➕ Novo nível</button></div>';
    U.$$('[data-nsv]', el).forEach(function (b) { b.onclick = function () { var c = b.closest('[data-nid]'), up = {}; U.$$('[data-k]', c).forEach(function (i) { up[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value.trim(); });
      sb.from('niveis').update(up).eq('id', c.dataset.nid).then(function (x) { toast(x.error ? WP.erro(x.error) : 'Salvo.'); }); }; });
    U.$('#nnovo').onclick = function () { perguntar('Novo nível', [{ id: 'id', rotulo: 'Código (minúsculas, sem espaço)', ph: 'ex.: veterano' }, { id: 'nome', rotulo: 'Nome' }, { id: 'ajuda', rotulo: 'Ajuda (1 linha)' }], 'Criar').then(function (v) {
      if (!v) return; sb.from('niveis').insert({ id: v.id.trim().toLowerCase(), nome: v.nome.trim(), ajuda: v.ajuda.trim(), ordem: l.length + 1 }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); adm_niveis(el); }); }); };
  });
}
/* ---------- AJUSTES ---------- */
function adm_ajustes(el) {
  var s = WP.set;
  el.innerHTML = '<div class="card"><h3>Cobrança</h3><label class="chk"><input type="checkbox" id="cob"' + (s.cobranca_ativa ? ' checked' : '') + '> <b>Cobrança ativa</b> (desligado = tudo grátis para todos, inclusive live)</label>' +
    '<label>Tipo da chave Pix</label><select id="pt"><option value="">—</option><option>CPF</option><option>CNPJ</option><option>E-mail</option><option>Telefone</option><option>Aleatória</option></select><label>Chave Pix</label><input id="pc" value="' + U.esc(s.pix_chave) + '" placeholder="(não informada)"><label>Nome do recebedor</label><input id="pn" value="' + U.esc(s.pix_nome) + '"><label>Cidade do recebedor</label><input id="pci" value="' + U.esc(s.pix_cidade) + '"><label>WhatsApp para comprovantes</label><input id="wa" value="' + U.esc(s.whatsapp) + '" placeholder="(não informado)"></div>' +
    '<div class="card"><h3>Feed</h3><label class="chk"><input type="checkbox" id="ana"' + (s.anuncio_ativo ? ' checked' : '') + '> Mostrar anúncios</label><label>Anúncio a cada N posts</label><input id="anc" type="number" min="2" max="100" value="' + s.anuncio_cada + '">' +
    '<label class="chk"><input type="checkbox" id="eva"' + (s.evento_ativo ? ' checked' : '') + '> Mostrar corrida em destaque (só aparece se houver eventos cadastrados)</label><label>Evento a cada N posts</label><input id="evc" type="number" min="2" max="100" value="' + s.evento_cada + '"></div>' +
    '<div class="card" id="adsg"><h3>Anúncios Google (preparado — desligado)</h3><p class="mu xs">AdSense (site): precisa de conta aprovada e, na prática, de <b>domínio próprio</b> (o Google não aprova subdomínio github.io). No app Android a política do Google pede <b>AdMob</b> (conta + app publicado). Preencha só depois de aprovado.</p>' +
    '<label class="chk"><input type="checkbox" id="adsa"' + (s.adsense_ativo ? ' checked' : '') + '> Mostrar AdSense no feed do site</label><label>ID do editor (ca-pub-…)</label><input id="adsc" value="' + U.esc(s.adsense_client || '') + '" placeholder="ca-pub-0000000000000000"><label>ID do bloco (slot)</label><input id="adss" value="' + U.esc(s.adsense_slot || '') + '" placeholder="1234567890">' +
    '<label class="chk"><input type="checkbox" id="adma"' + (s.admob_ativo ? ' checked' : '') + '> AdMob no app Android (precisa de uma versão do APK com o SDK do AdMob)</label><label>AdMob App ID (ca-app-pub-…~…)</label><input id="admi" value="' + U.esc(s.admob_app_id || '') + '" placeholder="ca-app-pub-0000000000000000~0000000000"><label>Unidade de anúncio (ca-app-pub-…/…)</label><input id="admu" value="' + U.esc(s.admob_unidade || '') + '" placeholder="ca-app-pub-0000000000000000/0000000000"></div>' +
    '<div class="card"><h3>Lives e moderação</h3><label>Máximo de espectadores por live</label><input id="lm" type="number" min="1" max="20" value="' + s.live_max + '"><label>Sensibilidade do detector de nudez (0,20 = muito rígido · 0,95 = permissivo)</label><input id="nl" inputmode="decimal" value="' + String(s.nsfw_limite).replace('.', ',') + '"></div><button class="b" id="sv">Salvar ajustes</button>';
  U.$('#pt').value = s.pix_tipo || '';
  U.$('#sv').onclick = function () {
    var up = { cobranca_ativa: U.$('#cob').checked, pix_tipo: U.$('#pt').value, pix_chave: U.$('#pc').value.trim(), pix_nome: U.$('#pn').value.trim(), pix_cidade: U.$('#pci').value.trim(), whatsapp: U.$('#wa').value.trim(),
      anuncio_ativo: U.$('#ana').checked, anuncio_cada: +U.$('#anc').value, evento_ativo: U.$('#eva').checked, evento_cada: +U.$('#evc').value, live_max: +U.$('#lm').value, nsfw_limite: parseFloat(U.$('#nl').value.replace(',', '.')), updated_at: new Date().toISOString(),
      adsense_ativo: U.$('#adsa').checked, adsense_client: U.$('#adsc').value.trim(), adsense_slot: U.$('#adss').value.trim(), admob_ativo: U.$('#adma').checked, admob_app_id: U.$('#admi').value.trim(), admob_unidade: U.$('#admu').value.trim() };
    if (up.adsense_ativo && (!/^ca-pub-\d{10,20}$/.test(up.adsense_client) || !/^\d{6,15}$/.test(up.adsense_slot))) return aviso('Para ligar o AdSense, preencha o ID do editor (ca-pub-…) e o slot (só números).');
    if (up.admob_ativo && (!/^ca-app-pub-\d{10,20}~\d{6,15}$/.test(up.admob_app_id) || !/^ca-app-pub-\d{10,20}\/\d{6,15}$/.test(up.admob_unidade))) return aviso('Para ligar o AdMob, preencha o App ID e a unidade no formato do AdMob.');
    var conf = up.cobranca_ativa && !s.cobranca_ativa ? dlg('Ligar a cobrança? Quem não é VIP passa a ter os limites do plano Grátis.', 'Ligar cobrança', true) : Promise.resolve(true);
    conf.then(function (ok) { if (!ok) return; sb.from('settings').update(up).eq('id', 1).select().single().then(function (r) { if (r.error) return aviso(WP.erro(r.error)); WP.set = r.data; toast('Ajustes salvos.'); }); });
  };
}
var UFS = UFS || [];
function ufSelect(id, v) { return '<select id="' + id + '"><option value="">UF</option>' + UFS.map(function (u) { return '<option' + (u === v ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select>'; }
document.addEventListener('DOMContentLoaded', iniciar);
