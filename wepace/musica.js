/* We Pace 1.1 — MÚSICA na tela de corrida.
   APK (Android): músicas do celular pelo seletor do Android (arquivos ou pasta, sem permissão de armazenamento), tocadas pelo serviço
   em primeiro plano (continua com a tela apagada / app minimizado, sem parar a gravação), controles na tela e na notificação (MediaSession).
   Também abre o Spotify ou o app de música padrão e controla o app que estiver tocando (teclas de mídia).
   Navegador/iPhone: seletor de arquivos de áudio + player HTML5 (pode parar com a tela apagada; não acessa a biblioteca do iPhone/Apple Music). */
var Musica = (function () {
  'use strict';
  var M = { lista: [], idx: 0, audio: null, tocando: false, nat: null };
  function N() { return window.Nativo && Nativo.tem && Nativo.N && Nativo.N.musicaEscolher ? Nativo.N : null; }
  M.nativo = function () { return !!N(); };
  function estadoNat() { try { M.nat = JSON.parse(N().musicaEstado() || '{}'); } catch (e) { M.nat = {}; } return M.nat; }
  if (window.Nativo && Nativo.tem) {
    Nativo.on('musica', function () { if (N()) { estadoNat(); M.barra(); M.atualizarModal(); } });
    Nativo.on('musicaLista', function (n) {
      if (n > 0) { toast(n + (n === 1 ? ' música' : ' músicas') + ' na lista.'); setTimeout(function () { estadoNat(); M.barra(); M.atualizarModal(); }, 400); }
      else if (n < 0) aviso('Não consegui abrir o seletor de músicas.');
      else if (n === 0 && M.esperandoPasta) aviso('Nenhum arquivo de áudio nessa pasta.');
      M.esperandoPasta = false;
    });
  }
  /* ---------- player do navegador ---------- */
  function audio() {
    if (M.audio) return M.audio;
    var a = M.audio = new Audio(); a.preload = 'auto';
    a.addEventListener('ended', function () { M.cmd('prox'); });
    a.addEventListener('play', function () { M.tocando = true; M.barra(); M.atualizarModal(); });
    a.addEventListener('pause', function () { M.tocando = false; M.barra(); M.atualizarModal(); });
    if ('mediaSession' in navigator) {   /* controles na tela de bloqueio/fones, quando o navegador permite */
      try {
        navigator.mediaSession.setActionHandler('play', function () { M.cmd('play'); }); navigator.mediaSession.setActionHandler('pause', function () { M.cmd('pause'); });
        navigator.mediaSession.setActionHandler('nexttrack', function () { M.cmd('prox'); }); navigator.mediaSession.setActionHandler('previoustrack', function () { M.cmd('ant'); });
      } catch (e) {}
    }
    return a;
  }
  function carregar(i, tocar) {
    if (!M.lista.length) return; M.idx = (i + M.lista.length) % M.lista.length; var a = audio(); a.src = M.lista[M.idx].url;
    try { if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: M.lista[M.idx].nome, artist: 'We Pace' }); } catch (e) {}
    if (tocar) a.play().catch(function () {});
    M.barra(); M.atualizarModal();
  }
  M.adicionar = function (files) {
    var l = Array.prototype.filter.call(files || [], function (f) { return /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i.test(f.name); });
    if (!l.length) return aviso('Nenhum arquivo de áudio escolhido.');
    M.lista.forEach(function (x) { try { URL.revokeObjectURL(x.url); } catch (e) {} });
    l.sort(function (a, b) { return (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name); });
    M.lista = l.map(function (f) { return { nome: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) }; });
    carregar(0, true); toast(l.length + (l.length === 1 ? ' música' : ' músicas') + ' na lista.');
  };
  M.cmd = function (c, i) {
    var n = N();
    if (n) { try { n.musicaCmd(c, i || 0); } catch (e) {} setTimeout(function () { estadoNat(); M.barra(); M.atualizarModal(); }, 250); return; }
    if (!M.lista.length) return;
    var a = audio();
    if (c === 'play' || c === 'alt') { if (c === 'alt' && !a.paused) a.pause(); else { if (!a.src) carregar(M.idx, true); else a.play().catch(function () {}); } }
    else if (c === 'pause') a.pause();
    else if (c === 'prox') carregar(M.idx + 1, true);
    else if (c === 'ant') { if (a.currentTime > 4) a.currentTime = 0; else carregar(M.idx - 1, true); }
    else if (c === 'ir') carregar(i, true);
    else if (c === 'parar') { a.pause(); }
  };
  function info() {
    if (N()) { var e = M.nat || estadoNat(); return { tem: e.total > 0, tocando: !!e.tocando, faixa: e.faixa || '', idx: e.idx || 0, nomes: e.nomes || [] }; }
    return { tem: M.lista.length > 0, tocando: M.tocando, faixa: M.lista.length ? M.lista[M.idx].nome : '', idx: M.idx, nomes: M.lista.map(function (x) { return x.nome; }) };
  }
  M.info = info;
  /* mini-player na tela de corrida */
  M.barra = function () {
    var el = document.getElementById('rmus'); if (!el) return;
    var i = info();
    if (!i.tem) { if (el.innerHTML) el.innerHTML = ''; return; }
    var h = '<div class="musbar"><span class="mt">🎵 ' + U.esc(i.faixa) + '</span><button data-mc="ant" aria-label="Anterior">⏮</button><button data-mc="alt" aria-label="' + (i.tocando ? 'Pausar' : 'Tocar') + '">' + (i.tocando ? '⏸' : '▶️') + '</button><button data-mc="prox" aria-label="Próxima">⏭</button></div>';
    if (el.dataset.h === h) return; el.dataset.h = h; el.innerHTML = h;
    U.$$('[data-mc]', el).forEach(function (b) { b.onclick = function () { M.cmd(b.dataset.mc); }; });
  };
  var MOD = null;
  M.atualizarModal = function () {
    if (!MOD || !MOD.el.parentNode) return; var el = U.$('#mlista', MOD.el); if (!el) return; var i = info();
    el.innerHTML = i.tem ? '<div class="musbar grande"><button data-mc="ant">⏮</button><button data-mc="alt">' + (i.tocando ? '⏸' : '▶️') + '</button><button data-mc="prox">⏭</button></div>' +
      '<div class="mlst">' + i.nomes.map(function (n, k) { return '<div class="conv' + (k === i.idx ? ' on' : '') + '" data-mi="' + k + '">' + (k === i.idx ? (i.tocando ? '🔊 ' : '⏸ ') : '') + U.esc(n) + '</div>'; }).join('') + '</div>' : '<p class="mu sm">Nenhuma música escolhida ainda.</p>';
    U.$$('[data-mc]', el).forEach(function (b) { b.onclick = function () { M.cmd(b.dataset.mc); }; });
    U.$$('[data-mi]', el).forEach(function (d) { d.onclick = function () { M.cmd('ir', +d.dataset.mi); }; });
  };
  M.abrir = function () {
    var n = N(), velho = window.Nativo && Nativo.tem && !n;
    if (n) estadoNat();
    var spot = n && Nativo.instalado('com.spotify.music');
    var h = n
      ? '<div class="row"><button class="s p" id="mesc">🎵 Escolher músicas</button><button class="s" id="mpas">📁 Escolher pasta</button></div>' +
        '<p class="mu xs">Toca pelo We Pace com a tela apagada, sem parar a gravação. Controles também na notificação. Só lê os arquivos que você escolher.</p>' +
        '<div id="mlista"></div><h4 style="margin:14px 0 6px">Prefere outro app?</h4><div class="row">' + (spot ? '<button class="s" id="mspo">🟢 Abrir Spotify</button>' : '') + '<button class="s" id="mapp">📱 App de música do celular</button></div>' +
        '<p class="mu xs" style="margin-bottom:4px">Controlar o app que está tocando (Spotify, YouTube Music…):</p><div class="musbar grande"><button data-tk="ant">⏮</button><button data-tk="alt">⏯</button><button data-tk="prox">⏭</button></div>'
      : '<div class="row"><label class="s p" style="text-align:center;cursor:pointer">🎵 Escolher músicas<input type="file" id="marq" accept="audio/*" multiple hidden></label>' + (Nativo.ios ? '' : '<label class="s" style="text-align:center;cursor:pointer">📁 Pasta<input type="file" id="mdir" webkitdirectory multiple hidden></label>') + '</div>' +
        '<div id="mlista"></div><p class="mu xs">⚠️ No navegador a música pode parar quando a tela apaga ou o app vai para segundo plano.' + (Nativo.ios ? ' No iPhone dá para escolher arquivos de áudio do app Arquivos; o We Pace não acessa a biblioteca de músicas/Apple Music — para ela, use o app Música ou o Spotify ao lado.' : '') + (velho ? ' Atualize o app Android (Mais › Procurar atualização) para tocar com a tela apagada.' : '') + '</p>';
    MOD = modal(h, { titulo: '🎵 Música' });
    if (n) {
      U.$('#mesc', MOD.el).onclick = function () { n.musicaEscolher('arquivos'); };
      U.$('#mpas', MOD.el).onclick = function () { M.esperandoPasta = true; n.musicaEscolher('pasta'); };
      if (U.$('#mspo', MOD.el)) U.$('#mspo', MOD.el).onclick = function () { n.musicaApp('com.spotify.music'); };
      U.$('#mapp', MOD.el).onclick = function () { if (!n.musicaApp('')) aviso('Não encontrei um app de música padrão neste celular.'); };
      U.$$('[data-tk]', MOD.el).forEach(function (b) { b.onclick = function () { n.musicaTecla(b.dataset.tk); }; });
    } else {
      U.$('#marq', MOD.el).onchange = function () { M.adicionar(this.files); };
      if (U.$('#mdir', MOD.el)) U.$('#mdir', MOD.el).onchange = function () { M.adicionar(this.files); };
    }
    M.atualizarModal();
  };
  return M;
})();
