/* We Pace 1.0 — app (estrutura e experiência herdadas do FireLove: barra inferior, feed Seguindo | Para você | Todos,
   perfil Principal | Fotos, @, sino de avisos, chat com Responder, caixa "Sair" da marca). */
var sb = WP.sb, S = { tab: 'feed', pilha: [], atual: null, feedAba: 'paravoce', feedLim: 20, notifN: 0, naoLidas: 0 };
var ABAS = [['feed', '📰', 'Feed'], ['grupos', '👥', 'Grupos'], ['correr', '🏃', 'Correr'], ['desafios', '🏆', 'Desafios'], ['perfil', '👤', 'Perfil']];
var FEED_ABAS = [['seguindo', 'Seguindo'], ['paravoce', 'Para você'], ['todos', 'Todos']];
var SEL_AUTOR = 'id,apelido,nome,foto,cidade,uf,vip_until,status,nivel';
var SEL_POST = 'id,user_id,texto,midia,midia_tipo,thumb,run_id,estilo,grupo_id,visibilidade,created_at,autor:profiles!posts_user_id_fkey(' + SEL_AUTOR + '),post_likes(count),comments(count),mencoes(token,alvo,comment_id)';
function app(h) { var a = document.getElementById('app'); if (!a) { a = document.createElement('div'); a.id = 'app'; document.body.appendChild(a); } a.innerHTML = h; window.scrollTo(0, 0); }
function nomeP(p) { return U.esc((p && (p.nome || p.apelido)) || '?') + WP.vipTag(p) + WP.nivelTag(p); }
function arroba(p) { return '@' + U.esc((p && p.apelido) || ''); }

/* =================== CASCA =================== */
function casca(titulo, corpo, opts) {
  opts = opts || {};
  document.body.classList.toggle('semtabs', !!opts.semAbas); document.body.classList.toggle('tela-correr', titulo === 'Correr');
  var tit = titulo === 'We Pace' ? '<img src="icon-96.png" alt=""><span><span class="we">We</span> <span class="pace">Pace</span></span>' : U.esc(titulo);
  app('<header>' + (opts.voltar ? '<button id="hv" class="hv" type="button" aria-label="Voltar">‹</button>' : '') + '<h1>' + tit + '</h1>' +
    (opts.live ? '<button id="hl" class="live-btn" title="Lives">🔴 Live</button>' : '') +
    (opts.semNotif || !WP.me ? '' : '<button id="hc" title="Conversas" aria-label="Conversas">💬' + (S.naoLidas ? '<span class="bd">' + (S.naoLidas > 99 ? '99+' : S.naoLidas) + '</span>' : '') + '</button>' +
      '<button id="hn" title="Avisos" aria-label="Avisos">🔔' + (S.notifN ? '<span class="bd">' + (S.notifN > 99 ? '99+' : S.notifN) + '</span>' : '') + '</button>') + '</header>' +
    '<main id="mn">' + corpo + '</main>' +
    (opts.semAbas ? '' : '<nav class="tabs">' + ABAS.map(function (a) {
      return '<button data-aba="' + a[0] + '" class="' + (a[0] === 'correr' ? 'correr' + (window.Corrida && Corrida.ativa() ? ' rodando' : '') : '') + (S.tab === a[0] && !opts.voltar ? ' on' : '') + '"><b>' + a[1] + '</b>' + a[2] + '</button>';
    }).join('') + '</nav>'));
  U.$$('[data-aba]').forEach(function (b) { b.onclick = function () { S.pilha = []; abrirAba(b.dataset.aba); }; });
  if (U.$('#hl')) U.$('#hl').onclick = function () { if (WP.exigeNet('A live')) irPara(telaLives); };
  if (U.$('#hn')) U.$('#hn').onclick = function () { irPara(telaNotif); };
  if (U.$('#hc')) U.$('#hc').onclick = function () { irPara(abaConversas); };
  if (U.$('#hv')) U.$('#hv').onclick = function (e) { e.preventDefault(); voltarTopo(); };
  if (D_FILA()) U.$('#mn').insertAdjacentHTML('afterbegin', filaHtml());
  return U.$('#mn');
}
function D_FILA() { return WP.filaN > 0; }
function filaHtml() { return '<div class="fila" id="filabox">⏳ <span>' + WP.filaN + ' ' + (WP.filaN === 1 ? 'item aguardando' : 'itens aguardando') + ' envio' + (WP.filaRuns ? ' (' + WP.filaRuns + ' corrida' + (WP.filaRuns > 1 ? 's' : '') + ')' : '') + (WP.online() ? ' — enviando…' : ' — envia sozinho quando a internet voltar') + '</span></div>'; }
document.addEventListener('wp-fila', function () { var f = U.$('#filabox'); if (WP.filaN) { if (f) f.outerHTML = filaHtml(); else if (U.$('#mn')) U.$('#mn').insertAdjacentHTML('afterbegin', filaHtml()); } else if (f) f.remove(); });
document.addEventListener('wp-sync', function (e) { toast('✅ ' + e.detail + ' item(ns) da fila enviado(s).'); });

/* navegação (mesmo esquema do FireLove 1.7: pilha + histórico do navegador para o gesto Voltar do iPhone) */
var HIST = { n: 0 };
function irPara(fn) { S.pilha.push(S.atual); S.atual = fn; fn(); try { history.pushState({ wp: ++HIST.n }, ''); } catch (e) {} }
function voltarApp() {
  if (window.Chat) Chat.parar();
  if (S.pilha.length) { S.atual = S.pilha.pop(); if (typeof S.atual !== 'function') S.atual = abaFeed; S.atual(); return true; }
  if (S.tab !== 'feed' && WP.me) { abrirAba('feed'); return true; }
  return false;
}
function voltarTopo() { if (MODAIS.length) { MODAIS[MODAIS.length - 1].fechar(); return; } if (S.pilha.length) { try { history.back(); return; } catch (e) {} } voltarApp(); }
window.voltarTela = voltarApp;
window.addEventListener('popstate', function () {
  if (MODAIS.length) { MODAIS[MODAIS.length - 1].fechar(); try { history.pushState({ wp: ++HIST.n }, ''); } catch (e) {} return; }
  if (voltarApp()) return;
  if (!WP.me) return;
  /* na tela inicial: caixa da marca "Sair do We Pace?" (como no FireLove) */
  try { history.pushState({ wp: ++HIST.n }, ''); } catch (e) {}
  window.wpPerguntarSair();
});
window.wpPerguntarSair = function () {
  var apkGravando = window.Nativo && Nativo.tem && window.Corrida && Corrida.ativa();
  dlgMarca({ titulo: 'Sair do aplicativo', msg: 'Deseja realmente sair do We Pace?' + (apkGravando ? ' A corrida continua gravando em segundo plano.' : ''), ok: 'Sair', cancelar: 'Cancelar' }).then(function (s) {
    if (!s) return;
    if (window.Nativo && Nativo.tem && Nativo.sair()) return;   /* APK: fecha o app (o serviço de GPS segue se houver corrida) */
    if (window.Corrida && Corrida.ativa()) toast('Sua corrida em andamento fica salva no aparelho.');
    try { history.go(-(history.length - 1)); } catch (e) {} setTimeout(function () { try { window.close(); } catch (e) {} }, 300);
  });
  return true;
};
/* APK Android: botão Voltar do celular (Main.onBackPressed). true = tratado aqui (inclusive a caixa "Sair"). */
window.wpVoltarNativo = function () {
  if (MODAIS.length) { MODAIS[MODAIS.length - 1].fechar(); return true; }
  if (WP.me && voltarApp()) return true;
  window.wpPerguntarSair(); return true;
};
/* APK: tocar na notificação "We Pace gravando corrida" abre a aba Correr */
window.wpAbrirAba = function (aba) { if (!WP.me || !/^(feed|grupos|correr|desafios|perfil)$/.test(aba)) return; if (window.Chat) Chat.parar(); S.pilha = []; abrirAba(aba); };
/* link do APK (navegador no Android / PC) */
window.baixarApk = function () {
  dlgMarca({ titulo: 'App Android', msg: 'O app Android do We Pace grava o GPS mesmo com a tela apagada. Toque em Baixar, abra o arquivo WePace.apk e toque em Instalar (se o Android pedir, permita instalar apps desta fonte). A conta é a mesma.', ok: 'Baixar', cancelar: 'Agora não' }).then(function (s) {
    if (s) location.href = WP_CFG.apk;
  });
};
function abrirAba(t) {
  if (window.Chat) Chat.parar(); S.tab = t;
  var f = { feed: abaFeed, grupos: window.abaGrupos || abaFeed, correr: window.abaCorrer || abaFeed, desafios: window.abaDesafios || abaFeed, perfil: abaPerfil }[t] || abaFeed;
  S.atual = f; f();
}

/* =================== LOGIN / CADASTRO (como o FireLove: nome, e-mail, CPF com aviso LGPD; regras de uso) =================== */
var REGRAS = '<b>Regras do We Pace</b><br>• Proibido pornografia e nudez em fotos, vídeos, lives e no chat (há verificação automática no aparelho antes do envio e denúncia para a moderação).<br>• Respeito: nada de assédio, ódio, ameaças ou golpes.<br>• Poste só fotos/vídeos seus ou com autorização de quem aparece.<br>• Trapaça em desafios (corrida de carro/bike, GPS falso) anula o resultado.<br>• Quem descumprir pode ter o conteúdo removido e a conta banida (o CPF fica bloqueado).';
var LGPD = '<b>CPF e privacidade (LGPD):</b> pedimos o CPF só para evitar contas falsas e repetidas (um CPF por conta). Ele fica guardado protegido, só você e a administração do We Pace podem ver, e nunca aparece para outros usuários. Seus trajetos são privados: quem vê suas corridas recebe o resumo e o mapa sem os primeiros e últimos 200 m (para não mostrar onde você mora).';
function mascaraCPF(inp) { inp.addEventListener('input', function () { var d = inp.value.replace(/\D/g, '').slice(0, 11), o = d.slice(0, 3); if (d.length > 3) o += '.' + d.slice(3, 6); if (d.length > 6) o += '.' + d.slice(6, 9); if (d.length > 9) o += '-' + d.slice(9); inp.value = o; }); }
function cpfOk(c) {
  var d = String(c || '').replace(/\D/g, ''); if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (var t = 9; t < 11; t++) { var s = 0; for (var i = 0; i < t; i++) s += +d[i] * (t + 1 - i); var r = (s * 10) % 11 % 10; if (r !== +d[t]) return false; }
  return true;
}
function ufSelect(id, v) { return '<select id="' + id + '"><option value="">UF</option>' + UFS.map(function (u) { return '<option' + (u === v ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select>'; }
function telaLogin(modo) {
  document.body.classList.add('semtabs');
  var cad = modo === 'cadastro';
  app('<div class="login"><img class="logo" src="logo-512.jpg" alt="We Pace"><p class="sub">Corra, registre e desafie seus amigos.</p>' +
    '<div class="card">' + (cad ? '<h3>Criar conta</h3><label>Nome</label><input id="lnome" autocomplete="name" maxlength="60" placeholder="Seu nome">' +
      '<label>@ de usuário</label><input id="lap" maxlength="20" autocapitalize="none" placeholder="ex.: ana_corre"><label>CPF</label><input id="lcpf" inputmode="numeric" placeholder="000.000.000-00" maxlength="14">' +
      '<div class="row"><div><label>Cidade</label><input id="lcid" maxlength="60"></div><div style="flex:0 0 92px"><label>UF</label>' + ufSelect('luf', 'AM') + '</div></div>' +
      '<label>Seu peso (kg) <small class="mu">· opcional, só para calcular as calorias; fica só no seu aparelho</small></label><input id="lpeso" type="number" inputmode="decimal" min="25" max="250" step="0.1" placeholder="ex.: 70">' +
      '<label>Seu nível de corredor</label>' + WP.seletorNivel(null) : '<h3>Entrar</h3>') +
    '<label>E-mail</label><input id="lem" type="email" autocomplete="email" autocapitalize="none"><label>Senha</label><input id="lpw" type="password" autocomplete="' + (cad ? 'new-password' : 'current-password') + '">' +
    (cad ? '<div class="lgpd">' + LGPD + '</div><div class="lgpd">' + REGRAS + '</div><label class="chk"><input type="checkbox" id="lok"> Li e aceito as regras e o uso do CPF descrito acima.</label>' : '') +
    '<button class="b" id="lgo">' + (cad ? 'Criar conta' : 'Entrar') + '</button>' +
    '<button class="b b2" id="ltr">' + (cad ? 'Já tenho conta' : 'Criar conta grátis') + '</button></div><p class="mu sm" style="text-align:center">We Pace ' + WP_CFG.versao + '</p></div>');
  if (cad) { mascaraCPF(U.$('#lcpf')); WP.ligarNivel(document); }
  U.$('#ltr').onclick = function () { telaLogin(cad ? 'login' : 'cadastro'); };
  U.$('#lgo').onclick = function () {
    var em = U.$('#lem').value.trim(), pw = U.$('#lpw').value;
    if (!WP.exigeNet('Entrar')) return;
    if (!cad) {
      carregando(true, 'Entrando…');
      return sb.auth.signInWithPassword({ email: em, password: pw }).then(function (r) { carregando(false); if (r.error) return aviso(WP.erro(r.error)); iniciar(); });
    }
    WP.pesoSalvar((U.$('#lpeso') || {}).value); var f = { nome: U.$('#lnome').value.trim(), apelido: U.$('#lap').value.trim().replace(/^@/, ''), cpf: U.$('#lcpf').value, cidade: U.$('#lcid').value.trim(), uf: U.$('#luf').value, nivel: WP.nivelEscolhido(document) };
    if (f.nome.length < 2) return aviso('Informe seu nome.');
    if (!/^[A-Za-z0-9_.]{3,20}$/.test(f.apelido)) return aviso('O @ deve ter de 3 a 20 letras, números, _ ou ponto (sem espaço e sem acento).');
    if (!cpfOk(f.cpf)) return aviso('CPF inválido. Confira os números.');
    if (!f.nivel) return aviso('Escolha seu nível de corredor (Iniciante, Amador, Atleta ou Profissional).');
    if (!/\S+@\S+\.\S+/.test(em)) return aviso('Informe um e-mail válido.');
    if (pw.length < 6) return aviso('A senha precisa ter pelo menos 6 caracteres.');
    if (!U.$('#lok').checked) return aviso('Para criar a conta, aceite as regras e o uso do CPF.');
    carregando(true, 'Criando sua conta…');
    sb.auth.signUp({ email: em, password: pw, options: { data: { app: 'wepace', nome: f.nome } } }).then(function (r) {
      if (r.error) throw r.error;
      if (!r.data.session) return sb.auth.signInWithPassword({ email: em, password: pw }).then(function (x) { if (x.error) throw x.error; });
    }).then(function () { return criarPerfil(f, true); }).then(function () { carregando(false); iniciar(); }).catch(function (e) { carregando(false); aviso(WP.erro(e)); });
  };
}
/* CPF -> perfil. Se o CPF falhar numa conta recém-criada, apaga a conta (nada fica). */
function criarPerfil(f, nova) {
  return sb.rpc('set_cpf', { p_cpf: f.cpf.replace(/\D/g, '') }).then(function (r) {
    if (r.error) { if (nova) return sb.rpc('delete_my_account').then(function () { return sb.auth.signOut(); }).then(function () { throw r.error; }); throw r.error; }
    return sb.auth.getSession().then(function (x) { return sb.from('profiles').insert({ id: x.data.session.user.id, nome: f.nome, apelido: f.apelido, cidade: f.cidade || null, uf: f.uf || null, nivel: f.nivel }).select().single(); });
  }).then(function (x) {
    if (x && x.error) throw x.error;
  });
}
/* conta que já existe (ex.: de quem usa o FireLove) mas ainda não tem perfil no We Pace */
function telaCompletar() {
  document.body.classList.add('semtabs');
  app('<div class="login"><img class="logo" src="logo-512.jpg" alt="We Pace" style="width:140px;height:140px"><div class="card"><h3>Complete seu perfil</h3><p class="mu sm">Falta pouco para usar o We Pace com esta conta.</p>' +
    '<label>Nome</label><input id="lnome" maxlength="60"><label>@ de usuário</label><input id="lap" maxlength="20" autocapitalize="none"><label>CPF</label><input id="lcpf" inputmode="numeric" placeholder="000.000.000-00" maxlength="14">' +
    '<div class="row"><div><label>Cidade</label><input id="lcid" maxlength="60"></div><div style="flex:0 0 92px"><label>UF</label>' + ufSelect('luf', 'AM') + '</div></div>' +
    '<label>Seu peso (kg) <small class="mu">· opcional, só para calcular as calorias; fica só no seu aparelho</small></label><input id="lpeso" type="number" inputmode="decimal" min="25" max="250" step="0.1" placeholder="ex.: 70">' +
    '<label>Seu nível de corredor</label>' + WP.seletorNivel(null) +
    '<div class="lgpd">' + LGPD + '</div><div class="lgpd">' + REGRAS + '</div><label class="chk"><input type="checkbox" id="lok"> Li e aceito as regras e o uso do CPF.</label>' +
    '<button class="b" id="lgo">Continuar</button><button class="b b2" id="lsai">Sair</button></div></div>');
  mascaraCPF(U.$('#lcpf')); WP.ligarNivel(document);
  U.$('#lsai').onclick = function () { sb.auth.signOut().then(function () { telaLogin(); }); };
  U.$('#lgo').onclick = function () {
    WP.pesoSalvar((U.$('#lpeso') || {}).value); var f = { nome: U.$('#lnome').value.trim(), apelido: U.$('#lap').value.trim().replace(/^@/, ''), cpf: U.$('#lcpf').value, cidade: U.$('#lcid').value.trim(), uf: U.$('#luf').value, nivel: WP.nivelEscolhido(document) };
    if (f.nome.length < 2) return aviso('Informe seu nome.');
    if (!/^[A-Za-z0-9_.]{3,20}$/.test(f.apelido)) return aviso('O @ deve ter de 3 a 20 letras, números, _ ou ponto.');
    if (!f.nivel) return aviso('Escolha seu nível de corredor.');
    if (!cpfOk(f.cpf)) return aviso('CPF inválido. Confira os números.');
    if (!U.$('#lok').checked) return aviso('Aceite as regras e o uso do CPF para continuar.');
    carregando(true); criarPerfil(f, false).then(function () { carregando(false); iniciar(); }, function (e) { carregando(false); aviso(WP.erro(e)); });
  };
}

/* =================== INÍCIO =================== */
function iniciar() {
  WP.barraOffline();
  return sb.auth.getSession().then(function (r) {
    var ses = r.data && r.data.session;
    if (!ses) { var cache = null; try { cache = JSON.parse(SafeLS.getItem('wp-me') || 'null'); } catch (e) {} if (!WP.online() && cache) { WP.me = cache; return entrarApp(); } return telaLogin(); }
    return WP.carregarAjustes().then(function () {
      return Promise.all([sb.from('profiles').select('*').eq('id', ses.user.id).maybeSingle(), sb.from('admins').select('user_id').eq('user_id', ses.user.id).maybeSingle()]);
    }).then(function (x) {
      if (x[0].error) throw x[0].error;
      WP.admin = !!(x[1] && x[1].data);
      if (!x[0].data) return telaCompletar();
      WP.me = x[0].data; SafeLS.setItem('wp-me', JSON.stringify(WP.me));
      if (WP.me.status === 'banido') return telaBanido();
      return entrarApp();
    }).catch(function (e) {
      var cache = null; try { cache = JSON.parse(SafeLS.getItem('wp-me') || 'null'); } catch (er) {}
      if (cache && cache.id === ses.user.id) { WP.me = cache; WP.carregarAjustes(); return entrarApp(); }   /* sem internet: abre com o perfil guardado */
      app('<div class="login"><div class="card"><p>' + U.esc(WP.erro(e)) + '</p><button class="b" onclick="iniciar()">Tentar de novo</button></div></div>');
    });
  });
}
function telaBanido() {
  document.body.classList.add('semtabs');
  app('<div class="login"><div class="card"><h3>Conta suspensa</h3><p>Esta conta foi suspensa pela moderação do We Pace' + (WP.me.ban_motivo ? ': ' + U.esc(WP.me.ban_motivo) : '.') + '</p><button class="b b2" id="sai">Sair</button></div></div>');
  U.$('#sai').onclick = function () { sb.auth.signOut().then(function () { location.reload(); }); };
}
var timers = [];
function entrarApp() {
  window.voltarTela = voltarApp;
  timers.forEach(clearInterval); timers = [];
  WP.avisarFila().then(function () { WP.sincronizar(); });
  if (WP.online()) { sb.rpc('ping'); contarNotif(); contarNaoLidas(); if (window.Chat) Chat.ouvir(); }
  timers.push(setInterval(function () { if (WP.online()) { sb.rpc('ping'); contarNotif(); contarNaoLidas(); } }, 60000));
  /* corrida em andamento salva no aparelho (app fechou no meio)? */
  if (window.Corrida && Corrida.recuperavel()) { S.tab = 'correr'; S.atual = abaCorrer; abaCorrer(); return; }
  abrirAba(S.tab || 'feed');
  if (WP.me && !WP.me.nivel && WP.online()) setTimeout(pedirNivel, 600);   /* contas de antes da 1.1 */
}
/* conta sem nível (criada antes da 1.1): pede para escolher (uma vez por abertura; dá para adiar) */
function pedirNivel() {
  if (U.$('#pnivel')) return;
  var m = modal('<div id="pnivel"><p class="sm" style="margin-top:0">Novidade: escolha seu <b>nível de corredor</b>. Ele aparece no seu perfil e nos posts e ajuda a achar grupos e encontros do seu ritmo. Dá para mudar depois em Perfil › Editar.</p>' + WP.seletorNivel(null) +
    '<button class="b" id="pnok">Salvar</button><button class="b b2" data-fechar>Depois</button></div>', { titulo: 'Seu nível de corredor' });
  WP.ligarNivel(m.el);
  U.$('#pnok', m.el).onclick = function () {
    var n = WP.nivelEscolhido(m.el); if (!n) return aviso('Escolha uma opção.');
    sb.from('profiles').update({ nivel: n }).eq('id', WP.uid()).select().single().then(function (r) { if (r.error) return aviso(WP.erro(r.error)); WP.me = r.data; SafeLS.setItem('wp-me', JSON.stringify(r.data)); m.fechar(); toast('Nível salvo: ' + WP.nivelNome(n)); });
  };
}

/* =================== FEED =================== */
function abaFeed() {
  var a = S.feedAba || 'paravoce';
  casca('We Pace', '<div id="lvs"></div><div class="ptabs" id="feedAbas">' + FEED_ABAS.map(function (x) { return '<button data-fa3="' + x[0] + '" class="' + (a === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<div class="card compor" id="cmp">' + WP.avatar(WP.me) + '<div class="falso">Compartilhe um treino, foto ou vídeo…</div><span style="font-size:22px">📷</span></div><div id="fd"><div class="vazio"><span class="spin"></span></div></div>', { live: true });
  U.$('#cmp').onclick = function () { novaPostagem(); };
  U.$$('[data-fa3]').forEach(function (b) {
    b.onclick = function () { S.feedAba = b.dataset.fa3; U.$$('[data-fa3]').forEach(function (x) { x.classList.toggle('on', x === b); }); (U.$('#fd') || {}).innerHTML = '<div class="vazio"><span class="spin"></span></div>'; carregarFeed(U.$('#fd'), { modo: S.feedAba }); };
  });
  if (!WP.online()) { (U.$('#fd') || {}).innerHTML = '<div class="vazio">📡 Sem internet. O feed precisa de conexão.<br>Você pode gravar corridas normalmente (aba Correr); elas são enviadas quando a internet voltar.</div>'; return; }
  carregarFeed(U.$('#fd'), { modo: a });
  if (window.Live) Live.faixa(U.$('#lvs'));
}
var PROMOS = null;
function carregarPromos() {
  if (PROMOS) return Promise.resolve(PROMOS);
  var hoje = new Date(); hoje = hoje.getFullYear() + '-' + ('0' + (hoje.getMonth() + 1)).slice(-2) + '-' + ('0' + hoje.getDate()).slice(-2);
  /* espera os ajustes do servidor (anuncio_ativo etc.): sem isso, na 1ª abertura (ou com ajustes antigos no aparelho) o feed saía sem anúncio */
  var aj = WP.setTs ? Promise.resolve() : WP.carregarAjustes().catch(function () {});
  return Promise.all([Anuncio.carregar().then(function (l) { return { data: l }; }), sb.from('eventos').select('*').eq('ativo', true).gte('data', hoje).order('destaque', { ascending: false }).order('data').limit(20), aj]).then(function (r) {
    PROMOS = { ads: r[0].data || [], ev: r[1].data || [] }; setTimeout(function () { PROMOS = null; }, 600000); return PROMOS;
  }, function () { return { ads: [], ev: [] }; });
}
function promoHtml(k) {
  var s = WP.set || {}, out = '';
  if (!PROMOS) return '';
  if (s.anuncio_ativo && PROMOS.ads.length && (k + 1) % (s.anuncio_cada || 8) === 0 && !Anuncio.gravando()) {
    /* espaço de anúncio próprio (imagem ou vídeo), nunca com corrida gravando */
    var a = Anuncio.escolher('feed', Math.floor((k + 1) / (s.anuncio_cada || 8)) - 1);
    if (a) out += Anuncio.html(a, 'feed');
  }
  if (s.evento_ativo !== false && PROMOS.ev.length && (k + 1) % (s.evento_cada || 6) === 0) {
    var e = PROMOS.ev[Math.floor((k + 1) / (s.evento_cada || 6) - 1) % PROMOS.ev.length];
    out += '<div class="card promo"><span class="rot">' + (e.destaque ? 'PRÓXIMA CORRIDA · PATROCINADO' : 'PRÓXIMA CORRIDA') + '</span>' + (e.imagem ? (e.link ? '<a href="' + U.esc(e.link) + '" target="_blank" rel="noopener sponsored">' : '') + '<img src="' + U.esc(WP.pub(e.imagem)) + '" alt="">' + (e.link ? '</a>' : '') : '') + '<div class="pt"><b>' + U.esc(e.nome) + '</b><div class="mu sm">📅 ' + U.data(e.data + 'T12:00:00') + (e.hora ? ' · ' + U.esc(e.hora) : '') + ' · 📍 ' + U.esc([e.local_nome, e.cidade, e.uf].filter(Boolean).join(' · ')) + '</div>' + (e.distancias ? '<div class="sm">🏁 ' + U.esc(e.distancias) + '</div>' : '') +
      '<div class="row" style="margin-top:8px">' + (e.link ? '<a class="s p" style="text-align:center;padding:10px;border-radius:12px;text-decoration:none;color:#fff;background:var(--lar);font-weight:700" href="' + U.esc(e.link) + '" target="_blank" rel="noopener">Inscrever-se ↗</a>' : '') + '<button class="s" data-eventos>Corridas do mês</button></div></div></div>';
  }
  if (s.adsense_ativo && /^ca-pub-\d{10,20}$/.test(s.adsense_client || '') && /^\d{6,15}$/.test(s.adsense_slot || '') && !(window.Nativo && Nativo.tem) && (k + 1) % ((s.anuncio_cada || 8) * 2) === 0) {
    /* Google AdSense: só no site (no app Android a política do Google pede AdMob). Script carregado só quando ligado e preenchido. */
    out += '<div class="card promo adsbox"><span class="rot">PUBLICIDADE</span><ins class="adsbygoogle" style="display:block" data-ad-client="' + U.esc(s.adsense_client) + '" data-ad-slot="' + U.esc(s.adsense_slot) + '" data-ad-format="auto" data-full-width-responsive="true"></ins></div>';
    setTimeout(adsenseCarregar, 0);
  }
  return out;
}
function adsenseCarregar() {
  var s = WP.set || {};
  if (!document.getElementById('adsjs')) { var sc = document.createElement('script'); sc.id = 'adsjs'; sc.async = true; sc.crossOrigin = 'anonymous'; sc.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(s.adsense_client); document.head.appendChild(sc); }
  U.$$('ins.adsbygoogle:not([data-wp])').forEach(function (i) { i.setAttribute('data-wp', '1'); try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {} });
}
/* o = {modo: todos|seguindo|paravoce|post:<id>|user:<id>|grupo:<id>, lim} */
function carregarFeed(el, o) {
  o = o || {}; var lim = o.lim || S.feedLim, modo = o.modo || 'todos', base = sb.from('posts').select(SEL_POST), ordem = null, prep;
  if (/^post:/.test(modo)) prep = Promise.resolve(base.eq('id', modo.slice(5)));
  else if (/^user:/.test(modo)) prep = Promise.resolve(base.eq('user_id', modo.slice(5)).order('created_at', { ascending: false }).limit(lim));
  else if (/^grupo:/.test(modo)) prep = Promise.resolve(base.eq('grupo_id', modo.slice(6)).order('created_at', { ascending: false }).limit(lim));
  else if (modo === 'seguindo') prep = sb.from('follows').select('followed').eq('follower', WP.uid()).limit(2000).then(function (r) {
    var ids = (r.data || []).map(function (x) { return x.followed; }); if (!ids.length) return null;
    return base.in('user_id', ids).is('grupo_id', null).order('created_at', { ascending: false }).limit(lim);
  });
  else if (modo === 'paravoce') prep = sb.rpc('feed_para_voce', { p_lim: lim, p_off: 0 }).then(function (r) {
    if (r.error) throw r.error; ordem = (r.data || []).map(function (x) { return typeof x === 'string' ? x : (x.feed_para_voce || x.id); });
    return ordem.length ? base.in('id', ordem) : null;
  });
  else prep = Promise.resolve(base.is('grupo_id', null).order('created_at', { ascending: false }).limit(lim));
  var promos = /^(todos|seguindo|paravoce)$/.test(modo) ? carregarPromos() : Promise.resolve(null);
  Promise.all([prep.then(function (q) { return q || { data: [] }; }), promos]).then(function (rr) {
    var r = rr[0]; if (r.error) throw r.error;
    var ps = (r.data || []).filter(function (p) { return p.autor; });
    if (ordem) { var pos = {}; ordem.forEach(function (id, k) { pos[id] = k; }); ps.sort(function (a, b) { return pos[a.id] - pos[b.id]; }); }
    if (!ps.length) {
      el.innerHTML = '<div class="vazio">' + (/^post:/.test(modo) ? 'Esta postagem não está mais disponível.' : /^user:/.test(modo) ? 'Nenhuma postagem ainda.' : /^grupo:/.test(modo) ? 'Nada no grupo ainda. Poste o primeiro treino! 🏃' :
        modo === 'seguindo' ? 'Nada aqui ainda. Siga corredores para ver as postagens deles — veja sugestões em <b>Para você</b> ou busque em Perfil › 🔎 Encontrar pessoas.' : 'Nada no feed ainda. Grave uma corrida e poste! 🏃') + '</div>' + (PROMOS ? promoHtml(-1 + (WP.set && WP.set.evento_cada || 6)) + adPoucos(0) : '');
      ligarPromos(el); return;
    }
    var runIds = ps.map(function (p) { return p.run_id; }).filter(Boolean);
    return Promise.all([sb.from('post_likes').select('post_id').eq('user_id', WP.uid()).in('post_id', ps.map(function (p) { return p.id; })),
      runIds.length ? sb.from('run_pub').select('run_id,dist_m,dur_s,pace_s_km,recorde,started_at,titulo').in('run_id', runIds) : Promise.resolve({ data: [] })]).then(function (x) {
      var curti = {}; (x[0].data || []).forEach(function (l) { curti[l.post_id] = 1; });
      var runs = {}; (x[1].data || []).forEach(function (q) { runs[q.run_id] = q; });
      el.innerHTML = ps.map(function (p, k) { return postCard(p, curti[p.id], runs[p.run_id]) + promoHtml(k); }).join('') + (PROMOS && /^(todos|seguindo|paravoce)$/.test(modo) ? adPoucos(ps.length) : '') +
        (ps.length >= lim && !/^post:/.test(modo) ? '<button class="b b2" id="mais">Carregar mais</button>' : '');
      ligarPosts(el, ps, curti, runs, function () { carregarFeed(el, o); });
      ligarPromos(el);
      if (U.$('#mais', el)) U.$('#mais', el).onclick = function () { carregarFeed(el, Object.assign({}, o, { lim: lim + 20 })); };
      if (o.abrirCom && ps[0]) { var bc = U.$('[data-com]', el); if (bc) bc.click(); }
    });
  }).catch(function (e) { el.innerHTML = '<div class="vazio">' + U.esc(WP.erro(e)) + '</div>'; });
}
/* feed com menos posts que o intervalo: o anúncio aparece 1 vez no fim (senão nunca apareceria) */
function adPoucos(n) {
  var s = WP.set || {}; if (!s.anuncio_ativo || !PROMOS || !PROMOS.ads.length || n >= (s.anuncio_cada || 8) || Anuncio.gravando()) return '';
  var a = Anuncio.escolher('feed', 0); return a ? Anuncio.html(a, 'feed') : '';
}
function ligarPromos(el) { if (window.Anuncio) Anuncio.ligar(el); U.$$('[data-eventos]', el).forEach(function (b) { b.onclick = function () { if (window.telaEventos) irPara(telaEventos); }; }); }
/* menções @apelido (apelido é único no We Pace) */
function mencoesHtml(txt, mens) {
  var mapa = {}; (mens || []).forEach(function (m) { mapa[String(m.token).toLowerCase()] = m.alvo; });
  var out = '', i = 0, rx = /@([A-Za-z0-9_.]{3,20})/g, m; txt = String(txt || '');
  while ((m = rx.exec(txt))) {
    var tok = m[1].replace(/\.+$/, ''), alvo = mapa[tok.toLowerCase()];
    out += U.esc(txt.slice(i, m.index)) + (alvo ? '<a href="#" class="mencao" data-perfil="' + U.esc(alvo) + '">@' + U.esc(tok) + '</a>' + U.esc(m[1].slice(tok.length)) : U.esc(m[0]));
    i = m.index + m[0].length;
  }
  return (out + U.esc(txt.slice(i))).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
}
function abrirPerfil(id) { if (id === WP.uid()) { S.pilha = []; abrirAba('perfil'); } else irPara(function () { verPerfil(id); }); }
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a.mencao[data-perfil]'); if (!a) return;
  e.preventDefault(); e.stopPropagation(); while (MODAIS.length) MODAIS[MODAIS.length - 1].fechar(); abrirPerfil(a.dataset.perfil);
}, true);
function escLike(s) { return String(s).replace(/[\\%_]/g, function (c) { return '\\' + c; }); }
/* sugestões ao digitar "@" (mesmo comportamento do FireLove 1.7.7) */
function ligarMencao(inp) {
  if (!inp || inp.dataset.mencao) return; inp.dataset.mencao = '1';
  var box = document.createElement('div'); box.className = 'msug'; box.hidden = true;
  var ancora = inp.closest('.cin') || inp; ancora.parentNode.insertBefore(box, ancora.nextSibling);
  var tm = null, seq = 0, atual = null;
  function achar() { var p = inp.selectionStart == null ? inp.value.length : inp.selectionStart, m = /(^|[\s(])@([A-Za-z0-9_.]{0,20})$/.exec(inp.value.slice(0, p)); return m ? { ini: p - m[2].length - 1, fim: p, termo: m[2] } : null; }
  function fechar() { box.hidden = true; box.innerHTML = ''; atual = null; }
  function buscar() {
    var a = achar(); if (!a) return fechar(); atual = a; var meu = ++seq, termo = a.termo;
    var q = sb.from('profiles').select('id,apelido,nome,foto,cidade,uf').neq('id', WP.uid()).eq('status', 'ativo');
    var pr = termo ? q.or('apelido.ilike.' + escLike(termo) + '%,nome.ilike.%' + escLike(termo) + '%').limit(6)
      : sb.from('follows').select('followed').eq('follower', WP.uid()).limit(50).then(function (r) { var ids = (r.data || []).map(function (x) { return x.followed; }); return ids.length ? q.in('id', ids).limit(6) : q.order('created_at', { ascending: false }).limit(6); });
    Promise.resolve(pr).then(function (r) {
      if (meu !== seq) return; var l = (r && r.data) || [];
      if (!l.length) { box.innerHTML = '<div class="msug-vazio">Ninguém encontrado</div>'; box.hidden = false; return; }
      box.innerHTML = l.map(function (c) { return '<button type="button" class="msug-i" data-ap="' + U.esc(c.apelido) + '">' + WP.avatar(c, 'av mini') + '<span><b>@' + U.esc(c.apelido) + '</b><small>' + U.esc(c.nome) + (WP.cidade(c) ? ' · ' + U.esc(WP.cidade(c)) : '') + '</small></span></button>'; }).join('');
      box.hidden = false;
      U.$$('.msug-i', box).forEach(function (b) {
        b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); }); b.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        b.onclick = function () { var a2 = atual || achar(); if (!a2) return fechar(); var ins = '@' + b.dataset.ap + ' ', v = inp.value; inp.value = v.slice(0, a2.ini) + ins + v.slice(a2.fim); var pos = a2.ini + ins.length; try { inp.focus({ preventScroll: true }); inp.setSelectionRange(pos, pos); } catch (er) {} fechar(); };
      });
    }).catch(fechar);
  }
  function agendar() { clearTimeout(tm); if (!achar()) return fechar(); tm = setTimeout(buscar, 160); }
  inp.addEventListener('input', agendar); inp.addEventListener('click', agendar); inp.addEventListener('blur', function () { setTimeout(fechar, 250); });
}
function postCard(p, euCurti, run) {
  var a = p.autor, nc = (p.comments[0] || {}).count || 0, nl = (p.post_likes[0] || {}).count || 0, midia = '';
  if (p.midia) midia = p.midia_tipo === 'video' ? '<video class="pmid" src="' + U.esc(WP.pub(p.midia)) + '" controls playsinline preload="metadata"' + (p.thumb ? ' poster="' + U.esc(WP.pub(p.thumb)) + '"' : '') + '></video>'
    : '<img class="pmid" src="' + U.esc(WP.pub(p.midia)) + '" data-ver="' + U.esc(p.midia) + '" alt="" loading="lazy">';
  var runH = '';
  if (run) runH = '<div class="runline" data-run="' + run.run_id + '">' + Geo.fmtKm(run.dist_m) + ' km · ' + Geo.fmtTempo(run.dur_s) + ' · ' + Geo.fmtPace(run.pace_s_km) + '/km<small>' + (run.titulo ? U.esc(run.titulo) + ' · ' : '') + 'Toque para ver o percurso e as parciais</small></div>' +
    (run.recorde ? '<div class="selo">🏆 Novo recorde! ' + U.esc(recordeTxt(run.recorde)) + '</div>' : '');
  else if (p.run_id === null && p.estilo) runH = '';
  return '<div class="card post" data-p="' + p.id + '"><div class="ph" data-autor="' + a.id + '">' + WP.avatar(a) + '<div class="t"><b>' + nomeP(a) + '</b><span class="mu sm">' + arroba(a) + ' · ' + U.quando(p.created_at) + (WP.cidade(a) ? ' · ' + U.esc(WP.cidade(a)) : '') + (p.visibilidade === 'seguidores' ? ' · 👥' : '') + '</span></div>' +
    '<button class="menu" data-menu="' + p.id + '">⋯</button></div>' + (p.texto ? '<p class="ptx">' + mencoesHtml(p.texto, (p.mencoes || []).filter(function (m) { return !m.comment_id; })) + '</p>' : '') + midia + runH +
    '<div class="pacoes"><button data-like="' + p.id + '" class="' + (euCurti ? 'on' : '') + '">' + (euCurti ? '🧡' : '🤍') + ' <span>' + nl + '</span></button><button data-com="' + p.id + '">💬 <span>' + nc + '</span></button>' +
    (run ? '<button data-shr="' + p.id + '">↗️ Compartilhar</button>' : '') + '</div><div class="coms" id="cm_' + p.id + '"></div></div>';
}
function recordeTxt(r) { if (!r) return ''; return (Geo.NOMES[r.dist] || (r.dist / 1000) + ' km') + ' em ' + Geo.fmtTempo(r.agora) + (r.antes ? ' (−' + (r.antes - r.agora) + ' s)' : ''); }
function ligarPosts(el, ps, curti, runs, recarregar) {
  var por = function (id) { return ps.filter(function (x) { return x.id === id; })[0]; };
  U.$$('[data-autor]', el).forEach(function (d) { d.onclick = function (e) { if (e.target.closest('[data-menu]')) return; abrirPerfil(d.dataset.autor); }; });
  U.$$('[data-run]', el).forEach(function (d) { d.onclick = function () { if (window.verRunPub) irPara(function () { verRunPub(d.dataset.run); }); }; });
  U.$$('img[data-ver]', el).forEach(function (i) { i.onclick = function () { verFoto(i.src); }; });
  U.$$('[data-like]', el).forEach(function (b) {
    b.onclick = function () {
      if (!WP.exigir('curtir', 'Curtir')) return;
      var id = b.dataset.like, on = !!curti[id], sp = U.$('span', b);
      var op = on ? sb.from('post_likes').delete().eq('post_id', id).eq('user_id', WP.uid()) : sb.from('post_likes').insert({ post_id: id, user_id: WP.uid() });
      curti[id] = !on; b.classList.toggle('on', !on); b.firstChild.nodeValue = (!on ? '🧡' : '🤍') + ' '; sp.textContent = (+sp.textContent) + (on ? -1 : 1);
      op.then(function (r) { if (r.error) { aviso(WP.erro(r.error)); recarregar(); } });
    };
  });
  U.$$('[data-com]', el).forEach(function (b) { b.onclick = function () { var box = U.$('#cm_' + b.dataset.com, el); if (box.innerHTML) box.innerHTML = ''; else abrirComentarios(box, por(b.dataset.com), function (n) { U.$('span', b).textContent = n; }); }; });
  U.$$('[data-shr]', el).forEach(function (b) { b.onclick = function () { var p = por(b.dataset.shr); if (!p.midia) return; carregando(true, 'Preparando imagem…'); fetch(WP.pub(p.midia)).then(function (r) { return r.blob(); }).then(function (bl) { carregando(false); Arte.compartilhar(bl, 'Meu treino no We Pace 🏃'); }, function (e) { carregando(false); aviso(WP.erro(e)); }); }; });
  U.$$('[data-menu]', el).forEach(function (b) {
    b.onclick = function (ev) {
      ev.stopPropagation(); var p = por(b.dataset.menu), meu = p.user_id === WP.uid();
      var m = modal(meu ? '<button class="b b3" id="pm1">🗑️ Apagar postagem</button>' : '<button class="b b2" id="pm2">👤 Ver perfil</button><button class="b b3" id="pm3">⚠️ Denunciar postagem</button>', { titulo: 'Postagem' });
      if (meu) U.$('#pm1', m.el).onclick = function () {
        m.fechar(); dlg('Apagar esta postagem?', 'Apagar', true).then(function (ok) { if (!ok) return; sb.from('posts').delete().eq('id', p.id).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); WP.apagarArquivos([p.midia, p.thumb]); toast('Postagem apagada.'); recarregar(); }); });
      };
      else { U.$('#pm2', m.el).onclick = function () { m.fechar(); abrirPerfil(p.user_id); }; U.$('#pm3', m.el).onclick = function () { m.fechar(); denunciar(p.user_id, 'post', p.id); }; }
    };
  });
}
function verFoto(src) { var m = modal('<img src="' + U.esc(src) + '" style="width:100%;border-radius:12px;display:block">', { titulo: ' ' }); return m; }
function abrirComentarios(box, p, atualizarN) {
  box.innerHTML = '<span class="spin"></span>';
  sb.from('comments').select('id,user_id,texto,created_at,autor:profiles!comments_user_id_fkey(' + SEL_AUTOR + '),mencoes(token,alvo)').eq('post_id', p.id).order('created_at').limit(300).then(function (r) {
    var l = (r.data || []).filter(function (c) { return c.autor; }); atualizarN(l.length);
    box.innerHTML = l.map(function (c) {
      var meu = c.user_id === WP.uid(), pode = meu || p.user_id === WP.uid();
      return '<div class="com">' + WP.avatar(c.autor, 'av mini') + '<div class="cb"><b data-pf="' + c.user_id + '">' + nomeP(c.autor) + '</b> ' + mencoesHtml(c.texto, c.mencoes) +
        '<div class="mu xs">' + U.quando(c.created_at) + (pode ? ' · <a href="#" data-dc="' + c.id + '">apagar</a>' : '') + (!meu ? ' · <a href="#" data-rc="' + c.id + '" data-ru="' + c.user_id + '">denunciar</a>' : '') + '</div></div></div>';
    }).join('') + '<div class="row cin"><input placeholder="Comente… (@ para marcar)" maxlength="1000" autocapitalize="sentences"><button class="s p">Enviar</button></div>';
    U.$$('[data-pf]', box).forEach(function (b) { b.onclick = function () { abrirPerfil(b.dataset.pf); }; });
    U.$$('[data-dc]', box).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); sb.from('comments').delete().eq('id', a.dataset.dc).then(function () { abrirComentarios(box, p, atualizarN); }); }; });
    U.$$('[data-rc]', box).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); denunciar(a.dataset.ru, 'comentario', a.dataset.rc); }; });
    var inp = U.$('.cin input', box), bt = U.$('.cin button', box); ligarMencao(inp);
    var env = function () {
      var t = inp.value.trim(); if (!t) return; if (!WP.exigir('comentar', 'Comentar')) return;
      bt.disabled = true; sb.from('comments').insert({ post_id: p.id, user_id: WP.uid(), texto: t }).then(function (x) { bt.disabled = false; if (x.error) return aviso(WP.erro(x.error)); abrirComentarios(box, p, atualizarN); });
    };
    bt.onclick = env; inp.onkeydown = function (e) { if (e.key === 'Enter') env(); };
  });
}
/* nova postagem: foto/vídeo + legenda (@) — com detector de nudez antes do envio. o = {grupo_id} */
/* ---------- envio da mídia em segundo plano (miniatura + barra) e Publicar que espera a foto ---------- */
function envioHtml(E, urlPrev) {
  var st = E.estado, pct = E.pct || 0;
  var txt = st === 'preparando' ? '⏳ Preparando a foto…' : st === 'enviando' ? '⬆️ Enviando ' + (E.video ? 'vídeo' : 'foto') + '… ' + pct + '%' : st === 'pronto' ? '✅ ' + (E.video ? 'Vídeo' : 'Foto') + ' pronta' + (E.video ? '' : ' (' + Math.round(E.blob.size / 1024) + ' KB)') :
    st === 'erro' ? '⚠️ ' + U.esc(E.erro || 'Falha ao enviar.') : st === 'bloqueado' ? '🚫 Não permitido' : '';
  return '<div class="upmid ' + st + '">' + (urlPrev ? (E.video ? '<video src="' + urlPrev + '" playsinline muted class="envmin"></video>' : '<img src="' + urlPrev + '" class="envmin" alt="">') : '<div class="envmin"></div>') +
    '<div class="envinfo"><div class="sm" data-envtxt>' + txt + '</div>' + (st === 'enviando' || st === 'preparando' ? '<div class="prog"><i data-envbar style="width:' + pct + '%"></i></div>' : '') +
    '<div class="row" style="margin-top:6px">' + (st === 'erro' ? '<button class="s p" data-envrep>🔄 Tentar de novo</button>' : '') + '<button class="s" data-envrem>✕ Remover</button></div></div></div>';
}
/* liga um envio a um container. o: {aoRemover, aoMudar} */
function envioPainel(box, E, urlPrev, o) {
  o = o || {};
  function desenha() {
    if (!box.isConnected) return;
    var bar = U.$('[data-envbar]', box), tx = U.$('[data-envtxt]', box);
    if (bar && E.estado === 'enviando' && box.dataset.st === 'enviando') { bar.style.width = E.pct + '%'; tx.textContent = '⬆️ Enviando ' + (E.video ? 'vídeo' : 'foto') + '… ' + E.pct + '%'; }
    else { box.dataset.st = E.estado; box.innerHTML = envioHtml(E, urlPrev); ligar(); }
    if (o.aoMudar) o.aoMudar(E);
  }
  function ligar() {
    var r = U.$('[data-envrep]', box); if (r) r.onclick = function () { E.iniciar(); };
    var x = U.$('[data-envrem]', box); if (x) x.onclick = function () { E.cancelar(); box.innerHTML = ''; box.dataset.st = ''; if (o.aoRemover) o.aoRemover(); };
  }
  box.dataset.st = ''; return desenha;
}
/* botão Publicar: nunca publica sem a mídia escolhida. Se ainda está subindo, mostra "Enviando foto… X%" e publica sozinho ao terminar. */
function publicarComEnvio(btn, getE, fazer, rotulo) {
  rotulo = rotulo || btn.textContent;
  function atualizar() {
    var E = getE();
    if (btn._esperando && E && (E.estado === 'enviando' || E.estado === 'preparando')) { btn.disabled = true; btn.textContent = E.estado === 'preparando' ? '⏳ Preparando a foto…' : '⬆️ Enviando ' + (E.video ? 'vídeo' : 'foto') + '… ' + (E.pct || 0) + '% (publica sozinho)'; }
    else if (!btn._ocupado) { btn.disabled = false; btn.textContent = rotulo; }
  }
  btn.onclick = function () {
    var E = getE();
    if (btn._ocupado || btn._esperando) return;
    if (!E) return go(null);
    if (E.estado === 'bloqueado') return;
    if (!WP.online() && E.blobs) return go(E, true);   /* sem internet: vai para a fila com a foto */
    if (E.estado === 'erro') return avisoErro(E);
    if (E.estado === 'pronto') return go(E);
    btn._esperando = true; atualizar(); esperar();
  };
  function avisoErro(E) { aviso((E.video ? 'O vídeo' : 'A foto') + ' não subiu: ' + (E.erro || '') + ' Toque em "Tentar de novo" (ou remova). Sua legenda continua aqui; nada foi publicado.', '⚠️ Não enviado'); }
  function esperar() {
    var at = getE();
    if (!at || !btn.isConnected || at.estado === 'bloqueado') { btn._esperando = false; return atualizar(); }
    if (at.estado === 'pronto') { btn._esperando = false; return go(at); }
    if (!WP.online() && at.blobs) { btn._esperando = false; return go(at, true); }
    if (at.estado === 'erro') { btn._esperando = false; atualizar(); return avisoErro(at); }
    (at.estado === 'preparando' ? at.preparo : at.pronto()).then(esperar, esperar);
  }
  function go(E, off) { btn._ocupado = true; btn.disabled = true; btn.textContent = 'Publicando…'; Promise.resolve(fazer(E, !!off)).then(function () { btn._ocupado = false; atualizar(); }, function () { btn._ocupado = false; atualizar(); }); }
  return atualizar;
}
function novaPostagem(o) {
  o = o || {};
  if (!WP.exigir('postar', 'Postar')) return;
  var E = null, publicado = false;
  var m = modal('<textarea id="ptx" placeholder="Escreva algo… (@ para marcar quem correu com você)" maxlength="2000"></textarea>' +
    '<div class="row" style="margin-top:8px"><button class="s" id="pfo">📷 Foto/vídeo</button><select id="pvis"><option value="todos">🌎 Todos</option><option value="seguidores">👥 Só seguidores</option></select></div>' +
    '<div id="pprev" style="margin-top:10px"></div><button class="b" id="ppub">Publicar</button>', { titulo: o.grupo_nome ? 'Postar em ' + o.grupo_nome : 'Nova postagem', aoFechar: function () { if (E && !publicado) E.cancelar(); } });
  ligarMencao(U.$('#ptx', m.el));
  if (o.grupo_id) U.$('#pvis', m.el).style.display = 'none';
  WP.nsfwCarregar().catch(function () {});   /* já baixa o verificador enquanto a pessoa escreve */
  var btn = U.$('#ppub', m.el), atual = function () {};
  U.$('#pfo', m.el).onclick = function () {
    escolherFoto(false, false, true).then(function (fs) {
      var f = fs[0]; if (!f) return; var video = /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name);
      if (E) E.cancelar();
      var box = U.$('#pprev', m.el), urlPrev = URL.createObjectURL(f);
      /* estado "preparando" já conta como foto escolhida: Publicar espera */
      var P = { estado: 'preparando', pct: 0, video: video, blob: f, cancelar: function () { P.cancelado = true; }, pronto: function () { return P.preparo; } };
      E = P;
      var desenha = envioPainel(box, P, urlPrev, { aoRemover: function () { E = null; atual(); }, aoMudar: function () { atual(); } }); desenha();
      P.preparo = (video ? WP.duracaoVideo(f).then(function (d) {
        if (f.size > WP.VIDEO_MAX_B && !(d > WP.VIDEO_MAX_S)) throw new Error('Vídeo maior que 50 MB.');
        if (d > WP.VIDEO_MAX_S + 0.5) return WP.cortarVideo(f).then(function (c) { if (!c) throw new Error('O vídeo passa de 60 segundos e não deu para cortar neste aparelho. Escolha um vídeo de até 60 s.'); toast('✂️ Vídeo cortado nos primeiros 60 s.'); return { blob: c, thumb: null }; });
        return { blob: f, thumb: null };
      }) : WP.comprimirFoto(f)).then(function (r) {
        if (P.cancelado || E !== P) return;
        var N = WP.Envio(r.blob, r.thumb, video, function () { if (E === N) desenha2(); });
        var desenha2 = envioPainel(box, N, video ? urlPrev : URL.createObjectURL(r.thumb || r.blob), { aoRemover: function () { E = null; atual(); }, aoMudar: function () { atual(); } });
        E = N; desenha2();
        N.promise.catch(function () { if (N.estado === 'bloqueado') { aviso(WP.AVISO_NUDEZ, '🚫 Não permitido'); box.innerHTML = ''; if (E === N) E = null; atual(); } });
      }, function (e) { if (E === P) { E = null; box.innerHTML = ''; atual(); } aviso(WP.erro(e)); });
    });
  };
  atual = publicarComEnvio(btn, function () { return E; }, function (Ex, offline) {
    var t = U.$('#ptx', m.el).value.trim(); if (!t && !Ex) { aviso('Escreva algo ou escolha uma foto/vídeo.'); return; }
    var dados = { texto: t || null, visibilidade: U.$('#pvis', m.el).value, grupo_id: o.grupo_id || null, midia_tipo: Ex ? (Ex.video ? 'video' : 'foto') : null };
    var bl = Ex ? Ex.blobs() : {};
    if (offline || !WP.online()) { publicado = true; return WP.enfileirar('post', dados, bl).then(function () { m.fechar(); toast('Sem internet: a postagem vai na fila e é enviada sozinha depois.'); }); }
    if (Ex && !bl.midiaPath) { aviso('A foto ainda não subiu. Nada foi publicado.'); return; }
    return WP.enviarPost(dados, bl).then(function () { publicado = true; m.fechar(); toast('Publicado!'); if (o.depois) o.depois(); else { S.feedAba = 'todos'; S.pilha = []; abrirAba('feed'); } }, function (e) {
      if (/internet/.test(WP.erro(e))) { publicado = true; WP.enfileirar('post', dados, bl); m.fechar(); toast('Conexão caiu: postagem na fila.'); return; }
      aviso(WP.erro(e));
    });
  }, 'Publicar');
}

/* =================== AVISOS (sino) =================== */
var NOTIF_TXT = { mencao_post: 'marcou você numa postagem', mencao_com: 'marcou você num comentário', comentario: 'comentou sua postagem', curtida: 'curtiu sua postagem', seguiu: 'começou a seguir você',
  encontro_part: 'vai participar do seu encontro', encontro_coment: 'comentou no seu encontro', encontro_cancelado: 'cancelou um encontro', encontro_mudou: 'mudou um encontro',
  duelo_convite: 'desafiou você!', duelo_aceito: 'aceitou seu desafio', duelo_recusado: 'recusou seu desafio', duelo_correu: 'já correu o desafio', duelo_fim: 'Desafio encerrado — veja o resultado', live: 'está ao vivo agora', vip: '' };
function contarNotif() {
  return sb.from('notificacoes').select('id', { count: 'exact', head: true }).eq('user_id', WP.uid()).is('lida_em', null).then(function (r) {
    var n = r.count || 0, antes = S.notifN; S.notifN = n; var b = U.$('#hn'); if (b) b.innerHTML = '🔔' + (n ? '<span class="bd">' + (n > 99 ? '99+' : n) + '</span>' : '');
    if (antes != null && n > antes && antes !== 0) toast('🔔 Novo aviso');
  }, function () {});
}
function contarNaoLidas() {
  return sb.from('messages').select('id', { count: 'exact', head: true }).eq('to_id', WP.uid()).eq('lida', false).then(function (r) {
    S.naoLidas = r.count || 0; var b = U.$('#hc'); if (b) b.innerHTML = '💬' + (S.naoLidas ? '<span class="bd">' + S.naoLidas + '</span>' : '');
  }, function () {});
}
function telaNotif() {
  casca('Avisos', '<div class="card" id="nlst"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true, semNotif: true });
  sb.from('notificacoes').select('id,tipo,post_id,comment_id,ref,texto,lida_em,created_at,de:profiles!notificacoes_de_id_fkey(' + SEL_AUTOR + ')').eq('user_id', WP.uid()).order('created_at', { ascending: false }).limit(80).then(function (r) {
    var el = U.$('#nlst'); if (!el) return; var l = r.data || [];
    if (!l.length) { el.innerHTML = '<div class="vazio">Nenhum aviso por enquanto.</div>'; return; }
    el.innerHTML = l.map(function (n, i) {
      var t = NOTIF_TXT[n.tipo] != null ? NOTIF_TXT[n.tipo] : n.tipo;
      return '<div class="conv' + (n.lida_em ? '' : ' nova') + '" data-i="' + i + '">' + (n.de ? WP.avatar(n.de) : '<span class="av">🏆</span>') + '<div class="t"><b>' + (n.de ? nomeP(n.de) : 'We Pace') + '</b><span>' + U.esc(t) + (n.texto && /encontro|live|vip|duelo_convite/.test(n.tipo) ? ' · ' + U.esc(n.texto) : '') + ' · ' + U.quando(n.created_at) + '</span></div></div>';
    }).join('');
    U.$$('[data-i]', el).forEach(function (d) {
      d.onclick = function () {
        var n = l[+d.dataset.i];
        if (n.post_id) irPara(function () { telaPost(n.post_id, /com/.test(n.tipo)); });
        else if (/^encontro/.test(n.tipo) && window.verEncontro) irPara(function () { verEncontro(n.ref); });
        else if (/^duelo/.test(n.tipo) && window.verDuelo) irPara(function () { verDuelo(n.ref); });
        else if (n.tipo === 'live' && window.Live) Live.assistir(n.ref);
        else if (n.de) abrirPerfil(n.de.id);
      };
    });
    sb.rpc('notif_lidas').then(function () { S.notifN = 0; });
  });
}
function telaPost(id, com) { casca('Postagem', '<div id="pp"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true }); carregarFeed(U.$('#pp'), { modo: 'post:' + id, abrirCom: com }); }

/* =================== PERFIL =================== */
function abaPerfil() { verPerfil(WP.uid(), true); }
function verPerfil(id, meu) {
  meu = meu || id === WP.uid();
  var mn = casca(meu ? 'Perfil' : 'Corredor', '<div id="pf"><div class="vazio"><span class="spin"></span></div></div>', { voltar: !meu });
  if (!WP.online() && meu) { (U.$('#pf') || {}).innerHTML = perfilTopo(WP.me, {}, true) + '<div class="vazio">Sem internet: veja seu histórico de corridas em Correr › Histórico.</div>'; ligarPerfil(WP.me, true); return; }
  Promise.all([sb.from('profiles').select('*').eq('id', id).maybeSingle(),
    sb.from('follows').select('follower', { count: 'exact', head: true }).eq('followed', id), sb.from('follows').select('followed', { count: 'exact', head: true }).eq('follower', id),
    meu ? Promise.resolve({ data: null }) : sb.from('follows').select('follower').eq('follower', WP.uid()).eq('followed', id).maybeSingle(),
    sb.rpc('duelo_placar', { p_user: id }), sb.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', id)]).then(function (r) {
    var p = r[0].data; if (!p) { (U.$('#pf') || {}).innerHTML = '<div class="vazio">Perfil indisponível.</div>'; return; }
    if (meu) { WP.me = p; SafeLS.setItem('wp-me', JSON.stringify(p)); }
    var st = { seguidores: r[1].count || 0, seguindo: r[2].count || 0, sigo: !!(r[3] && r[3].data), placar: r[4].data || {}, posts: r[5].count || 0 };
    (U.$('#pf') || {}).innerHTML = perfilTopo(p, st, meu) + '<div class="seg" id="pabas"><button class="on" data-pa="principal">Principal</button><button data-pa="fotos">Fotos</button><button data-pa="desafios">Desafios</button></div><div id="pconteudo"></div>';
    ligarPerfil(p, meu, st);
    var aba = function (a) {
      U.$$('[data-pa]').forEach(function (b) { b.classList.toggle('on', b.dataset.pa === a); });
      var c = U.$('#pconteudo'); c.innerHTML = '<div class="vazio"><span class="spin"></span></div>';
      if (a === 'principal') carregarFeed(c, { modo: 'user:' + id });
      else if (a === 'fotos') gradeFotos(c, id);
      else if (window.historicoDuelos) historicoDuelos(c, id);
    };
    U.$$('[data-pa]').forEach(function (b) { b.onclick = function () { aba(b.dataset.pa); }; });
    aba('principal');
  });
}
function perfilTopo(p, st, meu) {
  var pl = st.placar || {};
  return '<div class="card ptopo">' + WP.avatar(p, 'av big') + '<h2>' + nomeP(p) + '</h2><div class="mu">' + arroba(p) + (WP.cidade(p) ? ' · 📍 ' + U.esc(WP.cidade(p)) : '') + '</div>' +
    (p.bio ? '<p style="white-space:pre-wrap;margin:10px 0 0">' + U.esc(p.bio) + '</p>' : '') +
    '<div class="nums"><div data-lst="seguidores"><b>' + (st.seguidores || 0) + '</b><span>seguidores</span></div><div data-lst="seguindo"><b>' + (st.seguindo || 0) + '</b><span>seguindo</span></div><div><b>' + (st.posts || 0) + '</b><span>posts</span></div><div><b>' + (pl.vitorias || 0) + '–' + (pl.derrotas || 0) + '</b><span>desafios V–D</span></div></div>' +
    (meu ? '<div class="row"><button class="s" id="ped">✏️ Editar</button><button class="s" id="pbusca">🔎 Encontrar pessoas</button></div><div class="row" style="margin-top:8px"><button class="s" id="phist">📈 Corridas e recordes</button><button class="s" id="pmais">⚙️ Mais</button></div>'
      : '<div class="row"><button class="s ' + (st.sigo ? '' : 'p') + '" id="pseg">' + (st.sigo ? '✓ Seguindo' : '➕ Seguir') + '</button><button class="s" id="pmsg">💬 Mensagem</button></div><div class="row" style="margin-top:8px"><button class="s n" id="pdes">⚡ Desafiar</button><button class="s" id="pblq">🚫 Bloquear</button><button class="s" id="pmen" style="flex:0 0 54px">⋯</button></div>') + '</div>';
}
function ligarPerfil(p, meu, st) {
  U.$$('[data-lst]').forEach(function (d) { d.style.cursor = 'pointer'; d.onclick = function () { irPara(function () { listaSeguir(p, d.dataset.lst); }); }; });
  if (U.$('#pblq')) U.$('#pblq').onclick = function () { bloquear(p); };
  if (meu) {
    if (U.$('#ped')) U.$('#ped').onclick = editarPerfil;
    if (U.$('#pbusca')) U.$('#pbusca').onclick = function () { irPara(telaBuscar); };
    if (U.$('#phist')) U.$('#phist').onclick = function () { if (window.telaHistorico) irPara(telaHistorico); };
    if (U.$('#pmais')) U.$('#pmais').onclick = menuMais;
    return;
  }
  U.$('#pseg').onclick = function () {
    var b = this; b.disabled = true;
    var op = st.sigo ? sb.from('follows').delete().eq('follower', WP.uid()).eq('followed', p.id) : sb.from('follows').insert({ follower: WP.uid(), followed: p.id });
    op.then(function (r) { b.disabled = false; if (r.error) return aviso(WP.erro(r.error)); st.sigo = !st.sigo; b.textContent = st.sigo ? '✓ Seguindo' : '➕ Seguir'; b.classList.toggle('p', !st.sigo); });
  };
  U.$('#pmsg').onclick = function () { if (WP.exigir('chat', 'Chat') && WP.exigeNet('O chat')) irPara(function () { Chat.abrir(p); }); };
  U.$('#pdes').onclick = function () { if (window.novoDuelo) novoDuelo(p); };
  U.$('#pmen').onclick = function () {
    var m = modal('<button class="b b2" id="m1">⚠️ Denunciar perfil</button><button class="b b3" id="m2">🚫 Bloquear</button>', { titulo: p.nome });
    U.$('#m1', m.el).onclick = function () { m.fechar(); denunciar(p.id, 'perfil', p.id); };
    U.$('#m2', m.el).onclick = function () { m.fechar(); bloquear(p); };
  };
}
function gradeFotos(c, id) {
  sb.from('posts').select('id,midia,midia_tipo,thumb').eq('user_id', id).not('midia', 'is', null).order('created_at', { ascending: false }).limit(60).then(function (r) {
    var l = r.data || []; if (!l.length) { c.innerHTML = '<div class="vazio">Nenhuma foto ainda.</div>'; return; }
    c.innerHTML = '<div class="grade">' + l.map(function (p) { return '<div data-gp="' + p.id + '"><img src="' + U.esc(WP.pub(p.thumb || (p.midia_tipo === 'foto' ? p.midia : ''))) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' + (p.midia_tipo === 'video' ? '<span class="v">▶️</span>' : '') + '</div>'; }).join('') + '</div>';
    U.$$('[data-gp]', c).forEach(function (d) { d.onclick = function () { irPara(function () { telaPost(d.dataset.gp); }); }; });
  });
}
function listaSeguir(p, tipo) {
  casca(tipo === 'seguidores' ? 'Seguidores' : 'Seguindo', '<div class="card" id="ls"><span class="spin"></span></div>', { voltar: true });
  var q = tipo === 'seguidores' ? sb.from('follows').select('p:profiles!follows_follower_fkey(' + SEL_AUTOR + ')').eq('followed', p.id) : sb.from('follows').select('p:profiles!follows_followed_fkey(' + SEL_AUTOR + ')').eq('follower', p.id);
  q.limit(500).then(function (r) { listaPessoas(U.$('#ls'), (r.data || []).map(function (x) { return x.p; }).filter(Boolean)); });
}
function listaPessoas(el, l) {
  if (!l.length) { el.innerHTML = '<div class="vazio">Ninguém aqui ainda.</div>'; return; }
  el.innerHTML = l.map(function (c) { return '<div class="conv" data-pp="' + c.id + '">' + WP.avatar(c) + '<div class="t"><b>' + nomeP(c) + '</b><span>' + arroba(c) + (WP.cidade(c) ? ' · ' + U.esc(WP.cidade(c)) : '') + '</span></div></div>'; }).join('');
  U.$$('[data-pp]', el).forEach(function (d) { d.onclick = function () { abrirPerfil(d.dataset.pp); }; });
}
function telaBuscar() {
  casca('Encontrar pessoas', '<input id="bq" placeholder="Nome ou @" autocapitalize="none"><div class="seg" style="margin-top:10px"><button class="on" data-bf="cidade">📍 Minha cidade</button><button data-bf="novos">✨ Novos</button></div><div class="card" id="bl"><span class="spin"></span></div>', { voltar: true });
  var filtro = 'cidade', tm;
  function buscar() {
    var t = U.$('#bq').value.trim().replace(/^@/, ''), q = sb.from('profiles').select(SEL_AUTOR).neq('id', WP.uid()).eq('status', 'ativo');
    if (t) q = q.or('apelido.ilike.%' + escLike(t) + '%,nome.ilike.%' + escLike(t) + '%');
    else if (filtro === 'cidade' && WP.me.cidade) q = q.ilike('cidade', escLike(WP.me.cidade));
    q.order('created_at', { ascending: false }).limit(50).then(function (r) { listaPessoas(U.$('#bl'), r.data || []); });
  }
  U.$('#bq').oninput = function () { clearTimeout(tm); tm = setTimeout(buscar, 250); };
  U.$$('[data-bf]').forEach(function (b) { b.onclick = function () { filtro = b.dataset.bf; U.$$('[data-bf]').forEach(function (x) { x.classList.toggle('on', x === b); }); buscar(); }; });
  buscar();
}
function editarPerfil() {
  var p = WP.me, novaFoto = null;
  var m = modal('<div style="text-align:center">' + WP.avatar(p, 'av big') + '<br><button class="s" id="efo" style="margin-top:8px">📷 Trocar foto</button></div>' +
    '<label>Nome</label><input id="enome" value="' + U.esc(p.nome) + '" maxlength="60"><label>@</label><input id="eap" value="' + U.esc(p.apelido) + '" maxlength="20" autocapitalize="none">' +
    '<label>Bio</label><textarea id="ebio" maxlength="300">' + U.esc(p.bio || '') + '</textarea><div class="row"><div><label>Cidade</label><input id="ecid" value="' + U.esc(p.cidade || '') + '"></div><div style="flex:0 0 92px"><label>UF</label>' + ufSelect('euf', p.uf) + '</div></div>' +
    '<label>Peso (kg) <small class="mu">· para as calorias; fica só neste aparelho</small></label><input id="epeso" type="number" inputmode="decimal" min="25" max="250" step="0.1" placeholder="ex.: 70" value="' + (WP.peso() || '') + '">' + '<label>Nível de corredor</label>' + WP.seletorNivel(p.nivel) + '<button class="b" id="esv">Salvar</button>', { titulo: 'Editar perfil' });
  WP.ligarNivel(m.el);
  U.$('#efo', m.el).onclick = function () {
    escolherFoto().then(function (fs) { if (!fs[0]) return; return WP.arquivoImg(fs[0]).then(function (i) { return WP.redimensionar(i, 600, 0.85); }).then(function (b) { return WP.liberarMidia(b, false).then(function (ok) { if (!ok) return; novaFoto = b; U.$('.av', m.el).outerHTML = '<img class="av big" src="' + URL.createObjectURL(b) + '">'; }); }); }).catch(function (e) { aviso(WP.erro(e)); });
  };
  U.$('#esv', m.el).onclick = function () {
    WP.pesoSalvar(U.$('#epeso', m.el).value);
    var up = { nome: U.$('#enome', m.el).value.trim(), apelido: U.$('#eap', m.el).value.trim().replace(/^@/, ''), bio: U.$('#ebio', m.el).value.trim() || null, cidade: U.$('#ecid', m.el).value.trim() || null, uf: U.$('#euf', m.el).value || null, nivel: WP.nivelEscolhido(m.el) || p.nivel || null };
    carregando(true);
    (novaFoto ? WP.subir('perfil/' + WP.uid() + '/' + Date.now().toString(36) + '.jpg', novaFoto).then(function (path) { up.foto = path; }) : Promise.resolve()).then(function () {
      return sb.from('profiles').update(up).eq('id', WP.uid()).select().single();
    }).then(function (r) { carregando(false); if (r.error) throw r.error; if (novaFoto && p.foto) WP.apagarArquivos([p.foto]); WP.me = r.data; m.fechar(); abaPerfil(); }).catch(function (e) { carregando(false); aviso(WP.erro(e)); });
  };
}
function menuMais() {
  var cob = WP.set && WP.set.cobranca_ativa;
  var m = modal((cob ? '<button class="b bo" id="mv">★ Planos VIP</button>' : '') + '<button class="b b2" id="mbl">🚫 Bloqueados</button><button class="b b2" id="mrg">📜 Regras e privacidade</button>' +
    (window.Nativo && Nativo.tem ? '<button class="b b2" id="mupd">🔄 Procurar atualização (app ' + U.esc(Nativo.versao()) + ')</button>' : window.Nativo && Nativo.ios ? '' : '<button class="b neo" id="mapk">📲 Baixar app Android</button>') +
    '<button class="b b2" id="msh">📲 Convidar amigos</button><button class="b b2" id="msai">🚪 Sair da conta</button><button class="b b3" id="mex">Excluir minha conta</button>', { titulo: 'Mais' });
  if (cob) U.$('#mv', m.el).onclick = function () { m.fechar(); telaVip(); };
  U.$('#mbl', m.el).onclick = function () { m.fechar(); irPara(telaBloqueados); };
  U.$('#mrg', m.el).onclick = function () { m.fechar(); modal('<div class="lgpd">' + REGRAS + '</div><div class="lgpd">' + LGPD + '</div><button class="b" data-fechar>OK</button>', { titulo: 'Regras e privacidade' }); };
  U.$('#msh', m.el).onclick = function () { m.fechar(); var t = 'Bora correr junto no We Pace? ' + WP_CFG.curto; if (navigator.share) navigator.share({ title: 'We Pace', text: t }).catch(function () {}); else copiar(t, 'Convite copiado!'); };
  U.$('#msai', m.el).onclick = function () { m.fechar(); sair(); };
  if (U.$('#mupd', m.el)) U.$('#mupd', m.el).onclick = function () { m.fechar(); Nativo.procurarAtualizacao(); toast('Procurando atualização…'); };
  if (U.$('#mapk', m.el)) U.$('#mapk', m.el).onclick = function () { m.fechar(); baixarApk(); };
  U.$('#mex', m.el).onclick = function () { m.fechar(); excluirConta(); };
}
function sair() {
  dlgMarca({ titulo: 'Sair da conta', msg: 'Deseja realmente sair do We Pace?', ok: 'Sair', cancelar: 'Cancelar' }).then(function (s) {
    if (!s) return; if (window.Corrida && Corrida.ativa()) return aviso('Finalize a corrida em andamento antes de sair da conta.');
    sb.auth.signOut().then(function () { SafeLS.removeItem('wp-me'); WP.me = null; S = { tab: 'feed', pilha: [], feedAba: 'paravoce', feedLim: 20 }; telaLogin(); });
  });
}
function excluirConta() {
  dlg('Excluir sua conta do We Pace? Perfil, corridas, posts, mensagens e grupos que você criou serão apagados. Não dá para desfazer.', 'Excluir', true).then(function (ok) {
    if (!ok) return; carregando(true, 'Excluindo…');
    var pastas = ['perfil', 'posts', 'grupos'];
    Promise.all(pastas.map(function (pa) { return sb.storage.from(WP_CFG.pub).list(pa + '/' + WP.uid(), { limit: 1000 }).then(function (r) { return (r.data || []).map(function (f) { return pa + '/' + WP.uid() + '/' + f.name; }); }, function () { return []; }); })).then(function (ls) {
      var all = [].concat.apply([], ls); if (all.length) return sb.storage.from(WP_CFG.pub).remove(all);
    }).then(function () { return sb.rpc('delete_my_account'); }).then(function (r) {
      carregando(false); if (r.error) throw r.error;
      return sb.auth.signOut().then(function () { SafeLS.removeItem('wp-me'); aviso('Conta excluída.' + (r.data && r.data.login_mantido ? ' Seu login continua valendo no FireLove (mesmo e-mail).' : '')).then(function () { location.reload(); }); });
    }).catch(function (e) { carregando(false); aviso(WP.erro(e)); });
  });
}
function telaBloqueados() {
  casca('Bloqueados', '<div class="card" id="bl"><span class="spin"></span></div>', { voltar: true });
  sb.rpc('meus_bloqueados').then(function (r) {
    var l = (r.data || []).map(function (x) { return { blocked: x.id, p: x }; }); if (!l.length) { (U.$('#bl') || {}).innerHTML = '<div class="vazio">Ninguém bloqueado.</div>'; return; }
    (U.$('#bl') || {}).innerHTML = l.map(function (b) { return '<div class="between conv">' + WP.avatar(b.p, 'av mini') + '<span style="flex:1"><b>' + U.esc(b.p.nome) + '</b> <span class="mu sm">@' + U.esc(b.p.apelido) + '</span></span><button class="s" data-db="' + b.blocked + '">Desbloquear</button></div>'; }).join('');
    U.$$('[data-db]').forEach(function (x) { x.onclick = function () { sb.from('blocks').delete().eq('blocker', WP.uid()).eq('blocked', x.dataset.db).then(telaBloqueados); }; });
  });
}
function bloquear(p) {
  dlg('Bloquear ' + p.nome + '? Vocês deixam de ver as postagens um do outro e não podem trocar mensagens.', 'Bloquear', true).then(function (ok) {
    if (!ok) return; sb.from('blocks').insert({ blocker: WP.uid(), blocked: p.id }).then(function (r) { if (r.error) return aviso(WP.erro(r.error)); sb.from('follows').delete().or('and(follower.eq.' + WP.uid() + ',followed.eq.' + p.id + '),and(follower.eq.' + p.id + ',followed.eq.' + WP.uid() + ')'); toast('Bloqueado.'); S.pilha = []; abrirAba('feed'); });
  });
}
var MOTIVOS = ['Nudez ou pornografia', 'Assédio ou ofensa', 'Spam ou golpe', 'Perfil falso', 'Trapaça em desafio/corrida', 'Outro'];
function denunciar(alvoUser, tipo, alvoId) {
  var m = modal('<label>Motivo</label><select id="dm">' + MOTIVOS.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select><label>Detalhes (opcional)</label><textarea id="dd" maxlength="1000"></textarea><button class="b b3" id="dok">Enviar denúncia</button>', { titulo: 'Denunciar' });
  U.$('#dok', m.el).onclick = function () {
    sb.from('reports').insert({ autor: WP.uid(), alvo_user: alvoUser, tipo: tipo, alvo_id: alvoId, motivo: U.$('#dm', m.el).value, detalhe: U.$('#dd', m.el).value.trim() || null }).then(function (r) {
      if (r.error) return aviso(WP.erro(r.error)); m.fechar(); toast('Denúncia enviada. A moderação vai analisar.');
    });
  };
}
/* =================== VIP (só aparece com "Cobrança ativa" ligada no ADM) =================== */
window.telaVip = function (oque) {
  var s = WP.set || {};
  sb.from('planos').select('*').eq('ativo', true).order('ordem').then(function (r) {
    var l = r.data || [];
    var m = modal('<div class="vipbox"><h3 style="margin:0 0 6px" class="ouro">★ ' + U.esc(oque ? oque + ' é do plano VIP' : 'Planos VIP') + '</h3><p class="sm" style="margin:0">VIP libera tudo: live, chat, curtir, comentar, grupos, desafiar amigos e mais.</p></div>' +
      l.map(function (p) { return '<div class="card between" style="margin-top:10px"><div><b>' + U.esc(p.nome) + '</b><div class="mu sm">' + p.dias + ' dias</div></div><button class="s p" data-pl="' + p.id + '">' + U.money(p.preco) + '</button></div>'; }).join('') +
      '<p class="mu sm">Pagamento por Pix, confirmado manualmente pela administração. Sem renovação automática.</p>', { titulo: 'We Pace VIP' });
    U.$$('[data-pl]', m.el).forEach(function (b) {
      b.onclick = function () {
        sb.rpc('pedir_plano', { p_plano: b.dataset.pl }).then(function (x) {
          if (x.error) return aviso(WP.erro(x.error)); m.fechar();
          var temPix = s.pix_chave && s.pix_chave.trim();
          aviso(temPix ? 'Pedido registrado. Pague por Pix — chave (' + (s.pix_tipo || 'Pix') + '): ' + s.pix_chave + (s.pix_nome ? ' · ' + s.pix_nome : '') + '. Depois envie o comprovante' + (s.whatsapp ? ' no WhatsApp ' + s.whatsapp : ' para a administração') + '. O VIP é liberado quando o pagamento for confirmado.'
            : 'Pedido registrado. Os dados de pagamento (Pix) ainda não foram configurados pela administração. Você será avisado quando o VIP for liberado.', 'VIP');
        });
      };
    });
  });
};
document.addEventListener('DOMContentLoaded', function () {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(function () {});
  iniciar();
});
