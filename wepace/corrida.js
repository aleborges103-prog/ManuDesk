/* We Pace — aba CORRER: gravação por GPS (iniciar/pausar/retomar/finalizar), mapa Leaflet + OpenStreetMap, tela acesa (Wake Lock),
   recuperação se o app fechar, salvamento automático (fila offline), resumo, recordes com confete dourado, postar (Mapa/Selfie),
   compartilhar (PNG), histórico com totais, recordes e evolução. */
var Corrida = (function () {
  'use strict';
  var K = { gerTodos: 0, st: null, watch: null, wake: null, timer: null, map: null, linhas: [], marcador: null, seguir: true, duelo: null, ultSalvo: 0, gpsQual: null, rival: null, canal: null };
  var CHAVE = function () { return 'wp-run-ativa-' + (WP.uid() || 'x'); };
  function viva(st) { return !!(st && (st.status === 'correndo' || st.status === 'pausado' || st.status === 'aguardando')); }
  K.ativa = function () { return viva(K.st); };
  K.recuperavel = function () { if (K.ativa()) return true; try { return viva(JSON.parse(SafeLS.getItem(CHAVE()) || 'null')); } catch (e) { return false; } };
  /* ---------- 1.1: modo (manual/automático), meta, avisos por km ---------- */
  var PREF = 'wp-correr-pref';
  K.pref = function () { var d = { modo: 'manual', meta: 5000, voz: true, vibrar: true, vAndar: 7, cadCorr: 140, sensor: true }; try { return Object.assign(d, JSON.parse(SafeLS.getItem(PREF) || '{}')); } catch (e) { return d; } };
  K.salvarPref = function (o) { SafeLS.setItem(PREF, JSON.stringify(Object.assign(K.pref(), o))); };
  /* voz/vibração/som: no APK 1.1 quem fala é o serviço do Android (funciona com a tela apagada); no navegador, aqui */
  function natAvisa() { return !!(K.nat && Nativo.tem && Nativo.N && Nativo.N.autoConfig); }
  function falar(t) { try { if (window.speechSynthesis && window.SpeechSynthesisUtterance) { var u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; speechSynthesis.speak(u); } } catch (e) {} }
  function bip(longo) {
    try { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; var c = K.ac || (K.ac = new C()), o = c.createOscillator(), g = c.createGain();
      o.frequency.value = longo ? 880 : 660; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25, c.currentTime); o.start(); o.stop(c.currentTime + (longo ? 1.1 : 0.25)); K.bips = (K.bips || 0) + 1; } catch (e) {}
  }
  /* 1.2: voz motivacional com o nome (1º nome do perfil) + quanto falta para a meta; texto igual ao do APK (GpsService.fraseKm/fraseMeta) */
  function nome1() { var m = (window.WP && WP.me) || {}; var n = String(m.nome || m.apelido || '').trim().split(/\s+/)[0] || ''; return n ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : ''; }
  function kmTxt(k) { return k === 1 ? 'um quilômetro' : k + ' quilômetros'; }
  K.fraseKm = function (km, metaM, nome, paceS) {
    var t = 'Parabéns' + (nome ? ', ' + nome : '') + '! Você já fez ' + kmTxt(km) + '.';
    if (metaM > 0) { var f = Math.round((metaM / 1000 - km) * 10) / 10; if (f > 0) t += f <= 1 ? ' Falta só ' + (f === 1 ? 'um quilômetro' : String(f).replace('.', ',') + ' quilômetro') + ', já tá chegando!' : ' Faltam ' + String(f).replace('.', ',') + ' quilômetros.'; }
    else if (paceS) t += ' Pace médio ' + Math.floor(paceS / 60) + ' minutos e ' + (paceS % 60) + ' segundos.';
    return t;
  };
  K.fraseMeta = function (metaM, nome) { var k = Math.round(metaM / 100) / 10; return 'Parabéns' + (nome ? ', ' + nome : '') + '! Você atingiu seus ' + (k === 1 ? 'um quilômetro' : String(k).replace('.', ',') + ' quilômetros') + '! Corrida finalizada.'; };
  function fanfarra() {   /* som de final, diferente do bip de km */
    try { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; var c = K.ac || (K.ac = new C()), t0 = c.currentTime;
      [523, 659, 784, 1047].forEach(function (f, i) { var o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25, t0 + i * 0.18); o.start(t0 + i * 0.18); o.stop(t0 + i * 0.18 + (i === 3 ? 0.7 : 0.16)); }); } catch (e) {}
  }
  /* 1.3: voz masculina gravada (web/voz/*.mp3, edge-tts AntonioNeural; textos em voz-src/textos.json). Falhou o áudio -> voz do aparelho */
  function vozSeq(lista, txt) {
    var i = 0, a = K.vozA || (K.vozA = new Audio());
    function prox() { if (i >= lista.length) return; a.onended = prox; a.onerror = function () { falar(txt); }; a.src = 'voz/' + lista[i++] + '.mp3'; var pr = a.play(); if (pr && pr.catch) pr.catch(function () { falar(txt); }); }
    prox();
  }
  K.clipsKm = function (km, metaM) {
    var l = ['feito_' + Math.min(km, 42)];
    if (metaM > 0) { var f = metaM / 1000 - km; if (f > 0.05) l.push('falta_' + Math.max(1, Math.min(41, Math.round(f)))); }
    return l;
  };
  K.clipMeta = function (metaM) { var k = metaM / 1000; return Math.abs(k - Math.round(k)) < 0.05 && k >= 1 && k <= 42 ? 'meta_' + Math.round(k) : 'meta'; };
  function vib(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
  function avisoKm(km) {
    if (!K.st || natAvisa()) return; var pr = K.st.cfg || K.pref();
    if (pr.vibrar) vib([250, 150, 250]);
    if (pr.voz) { var s = Math.round(Geo.movS(K.st, Date.now()) / Math.max(1, km)), mt = K.st.auto && K.st.auto.meta || 0; if (!(mt && km * 1000 >= mt * 0.98)) vozSeq(K.clipsKm(km, mt), K.fraseKm(km, mt, '', s)); }
    K.ultAvisoKm = km;
  }
  /* processa UM ponto (GPS do navegador ou lote do APK) — modo automático passa pelo Auto antes do Geo */
  function processar(p) {
    var st = K.st; if (!st) return { r: 'ignorado' };
    if (p.cad != null && p.cad >= 0 && st.status === 'correndo') {   /* cadência média (manual e automático) */
      if (st.cadUlt != null && p.ts > st.cadUlt && p.cad > 0) { var dt = Math.min(p.ts - st.cadUlt, 5000); st.cadMs = (st.cadMs || 0) + dt; st.cadSoma = (st.cadSoma || 0) + p.cad * dt; }
      st.cadUlt = p.ts;
    } else st.cadUlt = null;
    if (!st.auto) {
      var d0 = st.dist, r = Geo.ponto(st, p, p.ts || Date.now());
      if (r === 'ok') { var km = Math.floor(st.dist / 1000); if (km > Math.floor(d0 / 1000)) avisoKm(km); }
      return { r: r, meta: st.alvo && st.dist >= st.alvo ? p.ts : null };
    }
    var dA = st.dist, evs = Auto.ponto(st, p), out = { r: st.dist > dA ? 'ok' : 'auto', evs: evs };
    evs.forEach(function (e) {
      if (e.tipo === 'km') avisoKm(e.km);
      else if (e.tipo === 'meta') out.meta = e.ts;
      else if (e.tipo === 'inicio') { if (!natAvisa()) { vib(400); if ((st.cfg || {}).voz) vozSeq(['inicio'], 'Movimento detectado. Bora correr!'); } K.mudouBotoes = true; }
      else if (e.tipo === 'pausa' || e.tipo === 'retoma') K.mudouBotoes = true;
    });
    if (st.alvo && st.dist >= st.alvo && !out.meta) out.meta = p.ts;
    return out;
  }
  K._processar = processar;
  function salvarLocal(forca) {
    if (!K.st) return; var t = Date.now(); if (!forca && t - K.ultSalvo < 4000) return; K.ultSalvo = t; K.st.salvoEm = t;
    try { SafeLS.setItem(CHAVE(), JSON.stringify(K.st)); if (K.nat && K.st.gpsSeq) Nativo.gps.confirmar(K.st.gpsSeq); } catch (e) {}   /* APK: só tira da fila nativa o que já está salvo aqui */
  }
  function limparLocal() { SafeLS.removeItem(CHAVE()); }
  function recuperar() {
    if (K.st) return false;
    var s = null; try { s = JSON.parse(SafeLS.getItem(CHAVE()) || 'null'); } catch (e) {}
    if (!viva(s)) return false;
    var ns = window.Nativo && Nativo.gps.disponivel() ? Nativo.gps.status() : null;
    if (ns && ns.run === s.id && (ns.estado === 'gravando' || ns.estado === 'pausado' || ns.estado === 'meta')) {   /* APK: o GPS continuou gravando com o app fechado */
      K.st = s; K.nat = true; K.recuperada = ns.estado === 'meta' ? 'meta' : ns.estado === 'gravando' && s.status !== 'pausado' || (s.auto && !s.auto.travado) ? 'nativo' : true;
      if ((s.status === 'correndo' || s.status === 'aguardando') && ns.estado === 'pausado') nativoSync();
      setTimeout(puxarNativo, 0); return true;
    }
    if (s.status === 'aguardando') { K.st = s; K.recuperada = true; return true; }
    if (s.status === 'correndo' && !s.duelo) { s.movMs += Math.max(0, (s.salvoEm || s.retomadaEm) - s.retomadaEm); s.retomadaEm = null; s.status = 'pausado'; s.ult = null; }   /* o tempo com o app fechado não conta */
    K.st = s; K.recuperada = true; return true;
  }
  /* ---------- GPS ---------- */
  function gpsLigar() {
    if (K.watch != null || !navigator.geolocation) return;
    K.watch = navigator.geolocation.watchPosition(function (pos) {
      var c = pos.coords; if (!K.nat) { K.gpsQual = c.accuracy; } K.ultPos = [c.latitude, c.longitude];
      var ts = Math.min(pos.timestamp || Date.now(), Date.now());
      var o = K.nat || !K.st ? { r: K.nat ? 'nativo' : 'ignorado' } : processar({ lat: c.latitude, lng: c.longitude, acc: c.accuracy, ts: ts, cad: Auto.passosWeb.cadencia(ts) }), r = o.r;
      if (r === 'ok' || r === 'auto') { if (r === 'ok') desenharTrajeto(); salvarLocal(); if (K.duelo) duelo.progresso(); if (o.meta) return finalizar(true, o.meta); if (K.mudouBotoes) { K.mudouBotoes = false; botoes(); } }
      marcador();
      atualizar();
    }, function (e) {
      K.gpsErro = e.code === 1 ? 'Permissão de localização negada. Libere a localização para o site nas configurações do navegador.' : 'Sem sinal de GPS…';
      atualizar();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }
  function marcador() {
    var p = K.ultPos; if (!p || !K.map || !window.L) return;
    if (!K.marcador) K.marcador = L.circleMarker(p, { radius: 8, color: '#fff', weight: 3, fillColor: '#b8f74a', fillOpacity: 1 }).addTo(K.map); else K.marcador.setLatLng(p);
    if (K.seguir) K.map.setView(p, Math.max(K.map.getZoom(), 16), { animate: false });
  }
  /* ---------- APK Android: GPS do serviço em primeiro plano (continua com a tela apagada) ----------
     Os pontos ficam numa fila no Android; aqui buscamos em lote (a cada 2 s, quando chega ponto com a tela aberta e quando o
     app volta) e passamos pelo MESMO filtro/cálculo (Geo.ponto) com o horário real de cada ponto. */
  function puxarNativo() {
    if (!K.nat || !K.st || !window.Nativo) return 0;
    var base = K.st.gpsSeq || 0, lst = Nativo.gps.pontos(base), n = 0, fim = null;
    lst.forEach(function (p) {
      if (!(p[0] > (K.st.gpsSeq || 0))) return;
      K.st.gpsSeq = p[0];
      if (fim) return;
      K.gpsQual = p[3]; K.ultPos = [p[1], p[2]];
      var o = processar({ lat: p[1], lng: p[2], acc: p[3], ts: p[4], cad: p.length > 5 ? p[5] : null });
      if (o.r === 'ok') n++;
      if (o.meta) fim = o.meta;
    });
    if (lst.length || fim) salvarLocal(true);   /* confirma (tira da fila nativa) o que já foi salvo aqui */
    if (!fim && K.st.auto && lst.length < 4000) {   /* o Android já fechou a meta (mesmo motor) e não sobrou ponto na fila: finaliza no horário dele */
      var ns = Nativo.gps.status(); if (ns && ns.estado === 'meta' && ns.metaTs && !ns.pendentes) fim = ns.metaTs;
    }
    if (lst.length || fim) {
      if (n) { desenharTrajeto(); if (K.duelo) duelo.progresso(); }
      if (K.mudouBotoes) { K.mudouBotoes = false; botoes(); }
      marcador(); atualizar();
      if (lst.length >= 4000 && !fim) setTimeout(puxarNativo, 0);
    }
    if (fim) finalizar(true, fim);
    return lst.length;
  }
  K.puxarNativo = puxarNativo;
  function nativoSync() {
    if (!window.Nativo || !Nativo.gps.disponivel()) return;
    var st = K.st;
    if (st && (st.status === 'correndo' || st.status === 'aguardando' || (st.status === 'pausado' && st.auto && !st.auto.travado))) {
      if (Nativo.N.autoConfig && !st.natCfg) {   /* APK 1.1: o serviço roda o mesmo motor (meta/avisos com a tela apagada) */
        var cf = st.cfg || K.pref();
        try { Nativo.N.autoConfig(JSON.stringify({ modo: st.auto ? 'auto' : 'manual', meta: st.auto ? st.auto.meta || 0 : 0, vAndar: cf.vAndar, cadCorr: cf.cadCorr, voz: !!cf.voz, vibrar: !!cf.vibrar })); st.natCfg = true; } catch (e) {}
      }
      var r = Nativo.gps.iniciar(st.id);
      if (r && r.ok) {
        if (!r.mesma || !K.nat || st.gpsSeq == null) { if (!r.mesma) st.gpsSeq = r.base || 0; else if (st.gpsSeq == null) st.gpsSeq = r.base || 0; }
        K.nat = true; telaAcesa(false); salvarLocal(true);
      } else {
        K.nat = false; K.gpsErro = r && r.erro === 'gps-desligado' ? 'GPS do celular desligado.' : r && r.erro === 'permissao' ? 'Sem permissão de localização precisa.' : null;
        if (r && r.erro === 'permissao') Nativo.prepararGps().then(function (ok) { if (ok && K.ativa() && K.st.status !== 'pausado') nativoSync(); });
      }
    } else if (st && st.status === 'pausado') { if (K.nat) { puxarNativo(); Nativo.gps.pausar(); } }
    else { if (K.nat || (Nativo.gps.status() || {}).estado !== 'parado') Nativo.gps.parar(); K.nat = false; }
  }
  K.nativoSync = nativoSync;
  if (window.Nativo && Nativo.gps.disponivel()) {
    Nativo.on('gps', puxarNativo);
    Nativo.on('volta', function () { if (K.nat) puxarNativo(); });
    Nativo.on('meta', function () { if (K.nat) puxarNativo(); });
    setInterval(function () { if (K.nat) puxarNativo(); }, 2000);
  }
  function gpsDesligar() { if (K.watch != null) navigator.geolocation.clearWatch(K.watch); K.watch = null; }
  function telaAcesa(on) {
    if (on && K.nat) return;
    if (on) {
      if (!('wakeLock' in navigator)) { K.semWake = true; return; }
      navigator.wakeLock.request('screen').then(function (w) { K.wake = w; }, function () { K.semWake = true; });
    } else if (K.wake) { try { K.wake.release(); } catch (e) {} K.wake = null; }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && K.nat) puxarNativo();
    if (document.visibilityState === 'visible' && K.ativa() && K.st.status !== 'pausado') { telaAcesa(true); gpsLigar(); }
    if (document.visibilityState === 'hidden' && K.ativa()) salvarLocal(true);
  });
  window.addEventListener('pagehide', function () { if (K.ativa()) salvarLocal(true); });
  /* ---------- mapa ---------- */
  K.mapa = function (el, opts) {
    opts = opts || {};
    if (!window.L) { el.innerHTML = '<div class="vazio">Mapa indisponível</div>'; return null; }
    el.classList.add('escuro');
    var m = L.map(el, { zoomControl: false, attributionControl: true, dragging: opts.fixo ? false : true, scrollWheelZoom: !opts.fixo, touchZoom: !opts.fixo, doubleClickZoom: !opts.fixo }).setView(opts.centro || [-3.119, -60.0217], opts.zoom || 13);
    L.tileLayer(WP_CFG.tiles, { maxZoom: 19, attribution: WP_CFG.tilesAttr, crossOrigin: true }).addTo(m);
    setTimeout(function () { m.invalidateSize(); }, 60);
    return m;
  };
  K.desenhar = function (m, track, cor) {
    var ls = []; (track || []).forEach(function (s) { if (s.length > 1) ls.push(L.polyline(s.map(function (p) { return [p[0], p[1]]; }), { color: cor || '#ff6a1a', weight: 5, opacity: 0.95 }).addTo(m)); });
    if (ls.length) { var b = L.featureGroup(ls).getBounds(); if (b.isValid()) m.fitBounds(b, { padding: [24, 24] }); }
    return ls;
  };
  function desenharTrajeto() {
    if (!K.map || !window.L || !K.st) return;
    K.st.segs.forEach(function (s, i) {
      var ll = s.map(function (p) { return [p[0], p[1]]; });
      if (!K.linhas[i]) K.linhas[i] = L.polyline(ll, { color: '#ff6a1a', weight: 6, opacity: 0.95 }).addTo(K.map); else K.linhas[i].setLatLngs(ll);
    });
  }
  /* ---------- tela ---------- */
  function atualizar() {
    var st = K.st, el = U.$('#rbox'); if (!el) return;
    var agora = Date.now(), mov = st ? Geo.movS(st, agora) : 0, dist = st ? st.dist : 0;
    var tempo = K.duelo && st && st.status === 'correndo' ? (agora - K.duelo.inicioLocal) / 1000 : mov;
    (U.$('#rdist') || {}).innerHTML = Geo.fmtKm(dist) + '<small>km</small>';
    U.$('#rtempo').textContent = Geo.fmtTempo(tempo);
    var pa = st && st.status === 'correndo' ? Geo.paceAtual(st) : null;
    (U.$('#rpace') || {}).innerHTML = Geo.fmtPace(pa) + '<small>/km atual</small>';
    U.$('#rmed').textContent = dist > 50 ? Geo.fmtPace(mov / (dist / 1000)) : '--:--';
    U.$('#rkm').textContent = st ? st.splits.length : 0;
    (U.$('#rkcal') || {}).textContent = st && st.auto && window.Auto ? WP.kcal((function () { var ra = Auto.resumo(st); return { dist_m: dist, correndo_s: ra.correndo_s, andando_s: ra.andando_s }; })()) : WP.kcal({ dist_m: dist });
    var g = U.$('#rgps'), acc = K.gpsQual;
    g.className = 'gps ' + (acc == null ? '' : acc <= 12 ? 'bom' : acc <= 25 ? 'medio' : 'ruim');
    g.innerHTML = '<i></i>' + (K.gpsErro && acc == null ? U.esc(K.gpsErro) : acc == null ? 'Procurando GPS…' : 'GPS ±' + Math.round(acc) + ' m' + (acc > 25 ? ' (fraco: pontos ignorados)' : ''));
    el.classList.toggle('pausado', !!(st && (st.status === 'pausado' || st.status === 'aguardando')));
    var ai = U.$('#rauto');
    if (ai) {
      if (st && st.auto) {
        var a = st.auto, fase = st.status === 'aguardando' ? (a.travado ? '⏸ Pausado' : '⏳ Aguardando movimento… comece a correr') : st.status === 'pausado' ? (a.travado ? '⏸ Pausado' : '⏸ Pausa automática (parado)') : a.classe === 'andando' ? '🚶 Andando' : '🏃 Correndo';
        var extra = st.status === 'correndo' && a.ultTs && a.ultTs < agora && agora - a.ultTs < 15000 ? agora - a.ultTs : 0;
        var cMs = a.corrMs + (a.classe === 'correndo' ? extra : 0), wMs = a.andMs + (a.classe === 'andando' ? extra : 0), pct = a.meta ? Math.min(100, 100 * dist / a.meta) : 0;
        ai.innerHTML = '<div class="auto-fase ' + (st.status === 'correndo' ? (a.classe === 'andando' ? 'and' : 'cor') : 'esp') + '">' + fase + '</div>' +
          '<div class="rb-mini"><span>Correndo <b id="rcor">' + Geo.fmtTempo(cMs / 1000) + '</b></span><span>Andando <b id="rand">' + Geo.fmtTempo(wMs / 1000) + '</b></span>' + (a.cad != null ? '<span>Cadência <b>' + Math.round(a.cad) + '</b> ppm</span>' : '') + '</div>' +
          (a.meta ? '<div class="prog n" style="margin-top:6px"><i style="width:' + pct + '%"></i></div><div class="mu xs">Meta ' + Geo.fmtKm(a.meta, a.meta % 1000 ? 2 : 0) + ' km · faltam ' + Geo.fmtKm(Math.max(0, a.meta - dist)) + ' km</div>' : '');
      } else ai.innerHTML = '';
    }
    if (window.Musica) Musica.barra();
    if (K.duelo) duelo.tela();
  }
  function botoes() {
    var b = U.$('#rbt'); if (!b) return; var st = K.st;
    var mus = K.duelo ? '' : '<button class="pau mus" id="bmus" aria-label="Música">🎵</button>';
    var travado = st && st.auto && st.auto.travado, autoPausa = st && st.auto && !st.auto.travado && st.status !== 'correndo';
    if (!st || st.status === 'pronto' || st.status === 'fim') b.innerHTML = K.duelo ? '' : '<button class="ini" id="bini">▶ ' + (K.pref().modo === 'auto' ? 'Iniciar (automático)' : 'Iniciar corrida') + '</button>' + mus;
    else if (st.status === 'correndo' || autoPausa) b.innerHTML = '<button class="fin" id="bfin">Finalizar</button>' + (K.duelo ? '' : '<button class="pau" id="bpau" aria-label="Pausar">❚❚</button>') + mus;
    else b.innerHTML = '<button class="fin" id="bfin">Finalizar</button><button class="pau" id="bret" aria-label="Retomar" style="color:var(--lar)">▶</button>' + mus;
    if (U.$('#bini')) U.$('#bini').onclick = iniciar;
    if (U.$('#bmus')) U.$('#bmus').onclick = function () { if (window.Musica) Musica.abrir(); };
    if (U.$('#bpau')) U.$('#bpau').onclick = function () { puxarNativo(); if (K.st.auto) Auto.travar(K.st, Date.now()); else Geo.pausar(K.st, Date.now()); nativoSync(); salvarLocal(true); telaAcesa(false); botoes(); atualizar(); toast('Pausado'); };
    if (U.$('#bret')) U.$('#bret').onclick = function () { if (K.st.auto) Auto.destravar(K.st, Date.now()); else Geo.retomar(K.st, Date.now()); nativoSync(); salvarLocal(true); telaAcesa(true); gpsLigar(); botoes(); atualizar(); };
    if (U.$('#bfin')) U.$('#bfin').onclick = function () {
      dlg(K.duelo ? 'Finalizar agora? No desafio, o tempo só vale se você completar a distância.' : 'Finalizar e salvar a corrida?', 'Finalizar', false).then(function (ok) { if (ok) finalizar(); });
    };
  }
  window.abaCorrer = function () {
    if (!K.st) recuperar();
    if (!K.st && window.Nativo && Nativo.gps.disponivel()) { var ns0 = Nativo.gps.status(); if (ns0 && ns0.estado !== 'parado') Nativo.gps.parar(); }   /* serviço sobrando sem corrida */
    var mn = casca('Correr', '<div class="runbox" id="rbox"><div class="rb-top"><div><div class="rb-dist" id="rdist">0,00<small>km</small></div></div><div class="rb-pace" id="rpace">--:--<small>/km atual</small></div></div>' +
      '<div class="rb-tempo" id="rtempo">0:00</div><div class="rb-mini"><span>Pace médio <b id="rmed">--:--</b></span><span>Km <b id="rkm">0</b></span><span>🔥 <b id="rkcal">0</b> kcal</span><span class="gps" id="rgps"><i></i>GPS</span></div><div id="rauto"></div><div id="rmus"></div><div id="rduelo"></div></div>' +
      '<div class="mapa" id="rmapa"></div><div id="rextra" style="margin-top:12px"></div><div class="rb-bt" id="rbt"></div>');
    K.map = K.mapa(U.$('#rmapa')); K.linhas = []; K.marcador = null;
    if (K.map) { K.map.on('dragstart', function () { K.seguir = false; }); }
    if (K.ultPos && K.map) K.map.setView(K.ultPos, 16);
    desenharTrajeto(); if (K.st && K.map && K.st.segs.length) { var all = []; K.st.segs.forEach(function (s) { s.forEach(function (p) { all.push([p[0], p[1]]); }); }); if (all.length > 1) K.map.fitBounds(all, { padding: [30, 30] }); }
    botoes(); gpsLigar(); atualizar();
    clearInterval(K.timer); K.timer = setInterval(function () { if (!U.$('#rbox')) return; atualizar(); }, 1000);
    var ex = U.$('#rextra');
    if (K.recuperada === 'meta' && K.ativa()) { K.recuperada = false; setTimeout(puxarNativo, 0); }
    else if (K.recuperada === 'nativo' && K.ativa()) { ex.innerHTML = '<div class="card" style="border-color:var(--neon)"><b>✅ A corrida continuou gravando</b><p class="mu sm" style="margin:4px 0 0">O GPS do app Android seguiu gravando em segundo plano. Os pontos foram somados.</p></div>'; K.recuperada = false; }
    else if (K.recuperada && K.ativa()) { ex.innerHTML = '<div class="card" style="border-color:var(--lar)"><b>🔄 Corrida recuperada</b><p class="mu sm" style="margin:4px 0 0">O app fechou durante a corrida. Os ' + Geo.fmtKm(K.st.dist) + ' km gravados estão salvos. Toque ▶ para retomar ou em Finalizar para salvar.</p></div>'; K.recuperada = false; }
    else if (!K.ativa()) {
      ex.innerHTML = escolhaModo() + '<div class="atalhos" style="margin-top:12px"><button id="ah"><b>📈</b>Histórico e recordes</button><button id="ae"><b>📍</b>Encontros</button><button id="aev"><b>🗓️</b>Corridas do mês</button><button id="ad"><b>⚡</b>Desafiar amigo</button></div>' +
        avisoGps();
      ligarModo(); U.$('#ah').onclick = function () { irPara(telaHistorico); }; U.$('#ae').onclick = function () { if (window.telaEncontros) irPara(telaEncontros); };
      U.$('#aev').onclick = function () { if (window.telaEventos) irPara(telaEventos); };
      if (U.$('#rapk')) U.$('#rapk').onclick = function () { window.baixarApk ? baixarApk() : window.open(Nativo.APK_URL, '_blank'); }; U.$('#ad').onclick = function () { S.pilha = []; abrirAba('desafios'); };
    }
    U.$('#rmapa').addEventListener('dblclick', function () { K.seguir = true; });
  };
  /* aviso embaixo da aba Correr: APK grava com a tela apagada; navegador não */
  function avisoGps() {
    if (window.Nativo && Nativo.gps.disponivel()) return '<p class="mu sm" style="margin-top:14px" id="rgpsinfo">✅ App Android: o GPS continua gravando com a tela apagada ou com outro app aberto (aparece a notificação "We Pace gravando corrida"). Alguns celulares (Xiaomi, Samsung, Motorola…) fecham apps em segundo plano: se a corrida falhar, libere o We Pace na economia de bateria.</p>';
    var ios = window.Nativo && Nativo.ios;
    return '<p class="mu sm" style="margin-top:14px" id="rgpsinfo">⚠️ No celular, pelo navegador, o GPS para quando a tela apaga ou o app vai para segundo plano. Deixe o We Pace aberto na tela (ele tenta manter a tela acesa). ' + (K.semWake ? 'Este navegador não permite manter a tela acesa: desative o bloqueio automático durante a corrida.' : '') + '</p>' +
      (ios ? '<p class="mu xs">No iPhone o We Pace funciona só pelo navegador: mantenha a tela acesa durante a corrida.</p>' : '<button class="b neo" id="rapk" style="margin-top:8px">📲 Baixar app Android (grava com a tela apagada)</button>');
  }
  K.avisoGps = avisoGps;
  /* escolha antes de correr: Manual (iniciar/pausar/finalizar) ou Automático (meta, começa/pausa sozinho, finaliza na meta) */
  var METAS = [3000, 5000, 10000, 21097, 42195];
  function escolhaModo() {
    var p = K.pref(), auto = p.modo === 'auto';
    return '<div class="card modo" id="rmodo"><div class="seg"><button data-modo="manual" class="' + (auto ? '' : 'on') + '">✋ Manual</button><button data-modo="auto" class="' + (auto ? 'on' : '') + '">🤖 Automático</button></div>' +
      '<p class="mu xs" style="margin:8px 0 0" id="rmododesc">' + (auto ? 'Toque Iniciar e comece a correr: o cronômetro começa sozinho ao detectar movimento, pausa quando você para e finaliza sozinho na meta.' : 'Você controla: Iniciar, Pausar e Finalizar.') + '</p>' +
      '<div id="rmeta"' + (auto ? '' : ' hidden') + '><label>Meta de distância</label><div class="chips">' + METAS.map(function (m) { return '<button data-meta="' + m + '" class="' + (p.meta === m ? 'on' : '') + '">' + (m === 21097 ? '21' : m === 42195 ? '42' : m / 1000) + ' km</button>'; }).join('') +
      '<input id="rmetal" type="number" inputmode="decimal" min="0.1" max="400" step="0.1" placeholder="outra (km)" value="' + (METAS.indexOf(p.meta) < 0 ? String(p.meta / 1000).replace('.', ',') : '') + '"></div></div>' +
      '<div class="row" style="margin-top:8px"><label class="chk"><input type="checkbox" id="rvoz"' + (p.voz ? ' checked' : '') + '> 🔊 Voz a cada km</label><label class="chk"><input type="checkbox" id="rvib"' + (p.vibrar ? ' checked' : '') + '> 📳 Vibrar</label></div>' +
      '<button class="lk xs" id="rajauto">⚙️ Ajustes do automático (andando/correndo)</button></div>';
  }
  function ligarModo() {
    var el = U.$('#rmodo'); if (!el) return;
    U.$$('[data-modo]', el).forEach(function (b) { b.onclick = function () { K.salvarPref({ modo: b.dataset.modo }); var ex = U.$('#rmodo'); ex.outerHTML = escolhaModo(); ligarModo(); botoes(); }; });
    U.$$('[data-meta]', el).forEach(function (b) { b.onclick = function () { K.salvarPref({ meta: +b.dataset.meta }); U.$$('[data-meta]', el).forEach(function (x) { x.classList.toggle('on', x === b); }); U.$('#rmetal', el).value = ''; }; });
    U.$('#rmetal', el).onchange = function () { var v = parseFloat(String(this.value).replace(',', '.')); if (v > 0 && v <= 400) { K.salvarPref({ meta: Math.round(v * 1000) }); U.$$('[data-meta]', el).forEach(function (x) { x.classList.toggle('on', +x.dataset.meta === Math.round(v * 1000)); }); } };
    U.$('#rvoz', el).onchange = function () { K.salvarPref({ voz: this.checked }); }; U.$('#rvib', el).onchange = function () { K.salvarPref({ vibrar: this.checked }); };
    U.$('#rajauto', el).onclick = ajustesAuto;
  }
  function ajustesAuto() {
    var p = K.pref();
    var m = modal('<p class="mu sm" style="margin-top:0">O modo automático separa o tempo <b>correndo</b> e <b>andando</b> pela velocidade do GPS e pela cadência de passos do sensor do celular (no bolso também).</p>' +
      '<label>Abaixo desta velocidade = andando (km/h)</label><input id="ava" type="number" step="0.5" min="3" max="15" value="' + p.vAndar + '">' +
      '<label>Cadência a partir da qual = correndo (passos/min)</label><input id="aca" type="number" step="5" min="90" max="200" value="' + p.cadCorr + '">' +
      '<label class="chk" style="margin-top:10px"><input type="checkbox" id="ase"' + (p.sensor ? ' checked' : '') + '> Usar o sensor de passos (cadência)</label>' +
      '<p class="mu xs">Parado por 5 s = pausa automática; volta sozinho quando você se move. Pausar no botão trava até você tocar ▶.' + (Nativo.tem ? '' : ' No navegador o sensor de passos e o GPS param quando a tela apaga.') + '</p><button class="b" id="aok">Salvar</button>', { titulo: 'Ajustes do automático' });
    U.$('#aok', m.el).onclick = function () {
      var va = Math.min(15, Math.max(3, parseFloat(U.$('#ava', m.el).value) || 7)), ca = Math.min(200, Math.max(90, parseInt(U.$('#aca', m.el).value, 10) || 140));
      K.salvarPref({ vAndar: va, cadCorr: ca, sensor: U.$('#ase', m.el).checked }); m.fechar(); toast('Ajustes salvos.');
    };
  }
  K.ajustesAuto = ajustesAuto;
  function prepararPassos(p) {   /* cadência: APK pede "Atividade física" (senão usa o acelerômetro, sem permissão); navegador usa o DeviceMotion */
    if (!p.sensor) return Promise.resolve();
    if (window.Nativo && Nativo.tem && Nativo.N.passosPermissao) {
      if (Nativo.N.passosPermissao() || SafeLS.getItem('wp-passos-pediu')) return Promise.resolve();
      SafeLS.setItem('wp-passos-pediu', '1');
      return dlgMarca({ titulo: 'Sensor de passos', msg: 'Para saber se você está correndo ou andando (mesmo com o celular no bolso e a tela apagada), o We Pace conta seus passos pelo sensor do celular. Na próxima tela, permita "Atividade física". Se não permitir, ele usa o acelerômetro.', ok: 'Continuar', cancelar: 'Agora não' }).then(function (s) {
        if (!s) return; var pr = Nativo.uma('passos', 60000); Nativo.N.pedirPassos(); return pr;
      });
    }
    return Auto.passosWeb.ligar().catch(function () {});
  }
  function iniciar() {
    if (!WP.exigir('gravar', 'Gravar corridas')) return;
    var p = K.pref();
    if (window.Nativo && Nativo.gps.disponivel()) { if (K.preparando) return; K.preparando = true; Nativo.prepararGps().then(function (ok) { if (!ok) return false; return prepararPassos(p).then(function () { return true; }); }).then(function (ok) { K.preparando = false; if (ok) contagem(); }, function () { K.preparando = false; }); return; }
    if (!navigator.geolocation) return aviso('Este navegador não tem GPS/localização.');
    var pp = prepararPassos(p);   /* iPhone: o pedido do sensor precisa vir do toque */
    pp.then(function () { contagem(); });
  }
  function contagem() {
    if (K.ativa()) return;
    var p = K.pref(), auto = p.modo === 'auto';
    K.st = Geo.novo(auto ? { modo: 'auto' } : {}); K.st.cfg = { voz: p.voz, vibrar: p.vibrar, vAndar: p.vAndar, cadCorr: p.cadCorr };
    if (auto) K.st.auto = Auto.novo(p.meta, { vAndar: p.vAndar, cadCorr: p.cadCorr });
    var n = 3, c = document.createElement('div'); c.className = 'contagem'; c.textContent = n; document.body.appendChild(c);
    telaAcesa(true); gpsLigar();
    var iv = setInterval(function () {
      n--; if (n > 0) { c.textContent = n; return; } clearInterval(iv); c.remove();
      if (auto) { if (K.st.status === 'pronto') K.st.status = 'aguardando'; } else Geo.iniciar(K.st, Date.now());
      nativoSync(); salvarLocal(true); botoes(); atualizar(); var ex = U.$('#rextra'); if (ex) ex.innerHTML = '';
      S.tab === 'correr' && U.$$('.tabs .correr').forEach(function (b) { b.classList.add('rodando'); }); vib(200);
      if (auto) toast('Aguardando movimento: comece a correr.');
    }, 1000);
  }
  /* ---------- fim: salva sozinho (aparelho + fila), recorde, resumo ---------- */
  function melhores() { try { return JSON.parse(SafeLS.getItem('wp-best-' + WP.uid()) || '{}'); } catch (e) { return {}; } }
  K.atualizarMelhores = function (runs) {
    var b = {}; (runs || []).forEach(function (r) { if (r.valido === false) return; Object.keys(r.marcas || {}).forEach(function (d) { if (!/^\d+$/.test(d)) return; var v = r.marcas[d]; if (!b[d] || v < b[d]) b[d] = v; }); });
    SafeLS.setItem('wp-best-' + WP.uid(), JSON.stringify(b)); return b;
  };
  function finalizar(auto, fimTs) {
    var st = K.st; if (!st || K.fechando) return;
    if (K.nat && !K.finalizando && !fimTs) { K.finalizando = true; try { puxarNativo(); } finally { K.finalizando = false; } if (K.st !== st) return; }
    K.fechando = true;
    var fim = fimTs || Date.now();
    if (st.status === 'aguardando') { Geo.iniciar(st, fim); }
    var rec = Geo.finalizar(st, fim);
    rec.modo = st.auto ? 'auto' : 'manual';
    if (st.auto) { var ra = Auto.resumo(st); rec.meta_m = st.auto.meta || null; rec.correndo_s = Math.min(ra.correndo_s, rec.dur_s); rec.andando_s = Math.max(0, Math.min(ra.andando_s, rec.dur_s - rec.correndo_s)); }
    rec.cadencia = st.cadMs > 30000 ? Math.round(st.cadSoma / st.cadMs) : null;
    var meta = !!(fimTs && st.auto && st.auto.meta && st.dist >= st.auto.meta * 0.98);
    if (meta) { rec.metaOk = true; if (!natAvisa()) { fanfarra(); vib([600, 200, 600, 200, 900]); if ((st.cfg || {}).voz) setTimeout(function () { vozSeq([K.clipMeta(st.auto.meta)], K.fraseMeta(st.auto.meta, '')); }, 900); } }
    Auto.passosWeb.desligar(); K.fechando = false;
    if (window.Nativo && Nativo.gps.disponivel()) { Nativo.gps.parar(); } K.nat = false;
    gpsDesligar(); telaAcesa(false); clearInterval(K.timer);
    var duel = K.duelo; K.duelo = null;
    if (rec.dist_m < 10 && !duel) { K.st = null; limparLocal(); aviso('Corrida muito curta (menos de 10 m): não foi salva.'); abaCorrer(); return; }
    /* recorde: compara com as melhores marcas anteriores (mesma distância) */
    var best = melhores(), recorde = null;
    Object.keys(rec.marcas).forEach(function (d) { var v = rec.marcas[d], a = best[d]; if (a && v < a && (!recorde || +d > recorde.dist)) recorde = { dist: +d, antes: a, agora: v }; });
    if (recorde) rec.marcas.recorde = recorde;
    Object.keys(rec.marcas).forEach(function (d) { if (/^\d+$/.test(d) && (!best[d] || rec.marcas[d] < best[d])) best[d] = rec.marcas[d]; });
    SafeLS.setItem('wp-best-' + WP.uid(), JSON.stringify(best));
    rec.user = WP.uid(); rec.criado = Date.now();
    K.st = null; limparLocal();
    WP.idb.put('runs', Object.assign({ enviado: false }, rec)).catch(function () {});
    WP.enfileirar('run', rec).then(function () { return WP.sincronizar(); }).then(function () {
      if (duel) return duelo.chegada(duel, rec);
    }).then(function () { if (!duel) telaResumo(rec, recorde); }).catch(function () { if (!duel) telaResumo(rec, recorde); });
    U.$$('.tabs .correr').forEach(function (b) { b.classList.remove('rodando'); });
    if (duel) duelo.aguardando(duel);
  }
  function telaResumo(rec, recorde) {
    casca('Resumo', (rec.metaOk ? '<div class="card metaok"><b>🏁 Meta concluída!</b> ' + Geo.fmtKm(rec.meta_m, rec.meta_m % 1000 ? 2 : 0) + ' km — o We Pace finalizou sozinho.</div>' : '') + '<div class="card"><div class="mu sm">' + U.dataHora(rec.started_at) + ' · ' + (WP.online() ? '✅ salva' : '⏳ salva no aparelho, envia quando a internet voltar') + '</div>' +
      '<div class="kpis" style="margin-top:10px"><div><b class="neon">' + Geo.fmtKm(rec.dist_m) + '</b><span>km</span></div><div><b>' + Geo.fmtTempo(rec.dur_s) + '</b><span>tempo</span></div><div><b>' + Geo.fmtPace(rec.pace_s_km) + '</b><span>pace /km</span></div></div>' +
      '<div class="kcal" style="margin-top:10px;font-size:17px">🔥 <b>' + WP.kcal(rec) + ' kcal</b> gastas nesta corrida <span class="mu xs">(' + (WP.peso() ? 'estimativa pelo seu peso, ' + String(WP.peso()).replace('.', ',') + ' kg' : 'estimativa para 70 kg · coloque seu peso em Editar perfil') + ')</span></div>' +
      detalheAuto(rec) + (recorde ? '<div class="selo" style="margin:12px 0 0">🏆 Novo recorde! ' + U.esc(recordeTxt(recorde)) + '</div>' : '') + '</div>' +
      '<div class="mapa peq" id="smapa"></div><div class="row" style="margin-top:12px"><button class="b" id="spost" style="margin:0">📸 Postar foto</button><button class="b neo" id="sshr" style="margin:0">↗️ Compartilhar</button></div>' +
      '<div class="row" style="margin-top:8px"><button class="b b2" id="svid" style="margin:0">🎬 Vídeo do percurso</button><button class="b b2" id="stodos" style="margin:0">🚀 Postar em todos</button></div>' +
      '<div id="sad"></div><div class="card" style="margin-top:12px"><h3>Parciais</h3>' + tabelaParciais(rec.splits, rec) + '</div><button class="b b2" id="shist">📈 Histórico e recordes</button>', { voltar: false });
    if (window.Anuncio) setTimeout(function () { Anuncio.resumo(U.$('#sad')); }, recorde ? 1500 : 300);
    var m = K.mapa(U.$('#smapa')); if (m) K.desenhar(m, rec.track);
    U.$('#spost').onclick = function () { postarCorrida(rec, recorde); };
    U.$('#sshr').onclick = function () { compartilharCorrida(rec, recorde); };
    U.$('#svid').onclick = function () { videoCorrida(rec, recorde); };
    U.$('#stodos').onclick = function () { postarTodos(rec, recorde); };
    U.$('#shist').onclick = function () { irPara(telaHistorico); };
    if (recorde) setTimeout(function () {
      WP.trofeu('Você bateu seu recorde!', '<b>' + U.esc(Geo.NOMES[recorde.dist] || recorde.dist + ' m') + '</b> em <b>' + Geo.fmtTempo(recorde.agora) + '</b><br>Você baixou <b class="neon">' + (recorde.antes - recorde.agora) + ' s</b> (antes ' + Geo.fmtTempo(recorde.antes) + ')',
        [['ok', '📰 Postar no feed'], ['grupo', '👥 Postar num grupo'], ['x', 'Agora não']]).then(function (t) { if (t === 'ok') postarCorrida(rec, recorde); else if (t === 'grupo') postarCorrida(rec, recorde, true); });
    }, 400);
  }
  function detalheAuto(r) {
    var l = [];
    if (r.modo === 'auto') l.push('🤖 Automático' + (r.meta_m ? ' · meta ' + Geo.fmtKm(r.meta_m, r.meta_m % 1000 ? 2 : 0) + ' km' : ''));
    if (r.correndo_s != null) l.push('🏃 Correndo <b>' + Geo.fmtTempo(r.correndo_s) + '</b>'); if (r.andando_s != null) l.push('🚶 Andando <b>' + Geo.fmtTempo(r.andando_s) + '</b>');
    if (r.cadencia) l.push('👟 Cadência média <b>' + r.cadencia + '</b> passos/min');
    return l.length ? '<div class="rb-mini" style="margin-top:10px" id="sauto">' + l.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>' : '';
  }
  K.detalheAuto = detalheAuto; K._telaResumo = function (rec) { telaResumo(rec, null); };
  function tabelaParciais(sp, rec) {
    sp = sp || []; if (!sp.length) return '<p class="mu sm">Menos de 1 km: sem parciais.</p>';
    var mx = Math.max.apply(null, sp.map(function (x) { return x.s; })), mn = Math.min.apply(null, sp.map(function (x) { return x.s; }));
    var rows = sp.map(function (x) { return '<tr><td>' + x.km + '</td><td>' + Geo.fmtPace(x.s) + (x.s === mn && sp.length > 1 ? ' ⚡' : '') + '</td><td style="width:45%"><div class="bar" style="width:' + Math.round(30 + 70 * (mn / x.s)) + '%"></div></td></tr>'; }).join('');
    var resto = rec && rec.dist_m % 1000 > 50 ? '<tr><td class="mu">+' + Math.round(rec.dist_m % 1000) + ' m</td><td colspan="2" class="mu">' + Geo.fmtTempo(rec.dur_s - (sp[sp.length - 1] || {}).acum) + '</td></tr>' : '';
    return '<table class="splits"><tr><th>Km</th><th>Pace</th><th></th></tr>' + rows + resto + '</table>';
  }
  window.tabelaParciais = tabelaParciais;
  function recTxtCurto(recorde) { return recorde ? 'Novo recorde ' + (Geo.NOMES[recorde.dist] || '') + ' (−' + (recorde.antes - recorde.agora) + ' s)' : null; }
  /* arte final (canvas 1080x1350) em JPEG leve: 0,82; se passar de 400 KB, 0,7 */
  function blobArte(c) { return Arte.blob(c, 'image/jpeg', 0.82).then(function (b) { return b.size <= WP.FOTO_ALVO ? b : Arte.blob(c, 'image/jpeg', 0.7); }); }
  /* foto escolhida para selfie/traçado: abre, reduz e confere (detector) em segundo plano, sem travar a tela */
  function abrirFotoCorrida(f) {
    return WP.arquivoImg(f).then(function (img) { return WP.redimensionar(img, 1600, 0.88); }).then(function (b) {
      var chk = WP.checarFoto(b).then(function (r) { if (r.nudez) { aviso(WP.AVISO_NUDEZ, '🚫 Não permitido'); throw new Error('bloqueado'); } });
      chk.catch(function () {});
      return WP.carregarImg(URL.createObjectURL(b)).then(function (im) { return { img: im, chk: chk }; });
    });
  }
  /* controla o envio da arte em segundo plano: cada nova arte cancela o envio anterior e começa outro.
     Devolve {get, novo(promArte, chk), cancelar, marcarPublicado} */
  function envioArte(aoMudar) {
    var env = null, publicado = false;
    var A = { get: function () { return env; } };
    A.novo = function (promArte, chk) {
      if (env) env.cancelar();
      if (!promArte) { env = null; aoMudar(null); return; }
      var P = { estado: 'preparando', pct: 0, video: false, cancelar: function () { P.c = true; } }; env = P; aoMudar(P);
      P.preparo = Promise.all([promArte, chk || true]).then(function (r) {
        var c = r[0]; if (P.c || env !== P) return; if (!c) { env = null; aoMudar(null); return; }
        return blobArte(c).then(function (b) { if (P.c || env !== P) return; env = WP.Envio(b, null, false, function (E) { if (env === E) aoMudar(E); }, true); aoMudar(env); });
      }, function (e) { if (env === P) { env = null; aoMudar(null); } if (WP.erro(e) !== 'bloqueado') aviso(WP.erro(e)); });
      return P.preparo;
    };
    A.publicado = function () { publicado = true; };
    A.fechar = function () { if (env && !publicado) env.cancelar(); };
    return A;
  }
  function envioTxt(el, E) {
    if (!el) return; var st = E && E.estado;
    el.innerHTML = !E ? '' : st === 'preparando' ? '⏳ Preparando a imagem…' : st === 'enviando' ? '⬆️ Enviando a imagem… ' + E.pct + '%<div class="prog"><i style="width:' + E.pct + '%"></i></div>' :
      st === 'pronto' ? '✅ Imagem pronta (' + Math.round(E.blob.size / 1024) + ' KB)' : st === 'erro' ? '⚠️ ' + U.esc(E.erro || 'Falha ao enviar.') + ' <button class="s p" data-envrep>🔄 Tentar de novo</button>' : '';
    var r = U.$('[data-envrep]', el); if (r) r.onclick = function () { E.iniciar(); };
  }
  K.envioArte = envioArte;
  /* POSTAR: estilo Mapa (cartão) ou Selfie (foto + números, 3 layouts). A imagem final vai para o feed e serve para compartilhar. */
  function postarCorrida(rec, recorde, grupo, opts0) {
    if (!WP.exigir('postar', 'Postar')) return;
    var estilo = 'mapa', layout = 'faixa', foto = null, arte = null, fotoChk = null, atualBt = function () {};
    var EA = envioArte(function (E) { envioTxt(U.$('#senv', m.el), E); atualBt(); });
    var m = modal('<div class="estilos tres"><button class="on" data-es="mapa"><b>🗺️</b>Mapa</button><button data-es="selfie"><b>🤳</b>Selfie com métricas</button><button data-es="tracado"><b>〰️</b>Traçado na foto</button></div>' +
      '<div id="self" hidden><div class="row" style="margin-top:10px"><button class="s" id="scam">📸 Câmera (selfie)</button><button class="s" id="sgal">🖼️ Galeria</button></div><div class="lay" id="slay">' + Arte.LAYOUTS.map(function (l, i) { return '<button class="s' + (i ? '' : ' p') + '" data-lay="' + l[0] + '">' + l[1] + '</button>'; }).join('') + '</div></div>' +
      '<canvas class="prev-arte" id="sprev" width="1080" height="1350"></canvas><div class="mu sm" id="senv" style="margin-top:4px"></div>' +
      '<label>Legenda</label><textarea id="sleg" maxlength="2000" placeholder="Como foi? Marque com @ quem correu junto"></textarea>' +
      '<label>Onde postar</label><select id="sdest"><option value="">📰 Feed (todos)</option><option value="seg">👥 Feed (só seguidores)</option></select>' +
      '<label>Mapa da corrida para quem vê</label><select id="smp"><option value="completo" selected>Trajeto completo</option><option value="cortado">Sem início/fim (esconde 200 m)</option><option value="oculto">Sem mapa (só números)</option></select>' +
      '<button class="b" id="spub">Publicar</button><button class="b neo" id="sshr2">↗️ Compartilhar esta imagem</button>', { titulo: 'Postar corrida', aoFechar: function () { EA.fechar(); } });
    ligarMencao(U.$('#sleg', m.el));
    if (WP.online()) sb.from('grupo_membros').select('grupo_id,grupos(id,nome)').eq('user_id', WP.uid()).eq('status', 'ativo').then(function (r) {
      (r.data || []).forEach(function (g) { if (g.grupos) U.$('#sdest', m.el).insertAdjacentHTML('beforeend', '<option value="g:' + g.grupos.id + '">👥 Grupo: ' + U.esc(g.grupos.nome) + '</option>'); });
      if (grupo && r.data && r.data.length) U.$('#sdest', m.el).value = 'g:' + r.data[0].grupos.id;
    });
    function trajeto() { var v = U.$('#smp', m.el).value; return v === 'oculto' ? [] : v === 'completo' ? rec.track : Geo.recortar(rec.track, 200); }
    var geracao = 0;
    function gerar() {
      var cv = U.$('#sprev', m.el), minha = ++geracao;
      var o = { recorde: recTxtCurto(recorde), trajeto: trajeto() };
      var p = estilo === 'mapa' ? Arte.cartaoMapa(rec, o) : !foto ? null : estilo === 'tracado' ? Arte.tracado(foto, rec, o) : Arte.selfie(foto, rec, layout, o);
      if (!p) { arte = null; EA.novo(null); cv.dataset.pronto = ''; var g0 = cv.getContext('2d'); g0.fillStyle = '#1b1e21'; g0.fillRect(0, 0, cv.width, cv.height); g0.fillStyle = '#9aa3ab'; g0.font = '600 44px system-ui,sans-serif'; g0.textAlign = 'center'; g0.fillText('Tire ou escolha a foto', cv.width / 2, cv.height / 2); return; }
      cv.dataset.pronto = '';
      var pa = p.then(function (c) { if (minha !== geracao) return null; arte = c; cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv.dataset.pronto = '1'; return c; });   /* só a última escolha desenha */
      EA.novo(pa, estilo === 'mapa' ? null : fotoChk);   /* já envia a arte em segundo plano */
      return pa;
    }
    U.$$('[data-es]', m.el).forEach(function (b) { b.onclick = function () { estilo = b.dataset.es; U.$$('[data-es]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); U.$('#self', m.el).hidden = estilo === 'mapa'; U.$('#slay', m.el).style.display = estilo === 'selfie' ? '' : 'none'; gerar(); }; });
    if (opts0 && opts0.estilo) { var be = U.$('[data-es="' + opts0.estilo + '"]', m.el); if (be) be.click(); }
    U.$$('[data-lay]', m.el).forEach(function (b) { b.onclick = function () { layout = b.dataset.lay; U.$$('[data-lay]', m.el).forEach(function (x) { x.classList.toggle('p', x === b); }); gerar(); }; });
    U.$('#smp', m.el).onchange = gerar;
    function pegar(camera) {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (camera) i.setAttribute('capture', 'user'); i.style.display = 'none'; document.body.appendChild(i);
      i.onchange = function () {
        var f = i.files && i.files[0]; i.remove(); if (!f) return;
        /* Publicar já espera esta foto (estado "preparando") */
        EA.novo(abrirFotoCorrida(f).then(function (r) { foto = r.img; fotoChk = r.chk.catch(function (e) { foto = null; fotoChk = null; gerar(); throw e; }); fotoChk.catch(function () {}); gerar(); return null; }));
      };
      i.click();
    }
    U.$('#scam', m.el).onclick = function () { pegar(true); }; U.$('#sgal', m.el).onclick = function () { pegar(false); };
    WP.nsfwCarregar().catch(function () {});
    gerar();
    U.$('#sshr2', m.el).onclick = function () { if (!arte) return aviso(estilo !== 'mapa' ? 'Tire ou escolha a foto primeiro.' : 'Gerando a imagem…'); Arte.blob(arte).then(function (b) { Arte.compartilhar(b, 'Corri ' + Geo.fmtKm(rec.dist_m) + ' km no We Pace 🏃'); }); };
    atualBt = publicarComEnvio(U.$('#spub', m.el), EA.get, function (E, offline) {
      if (!E || !arte) { aviso(estilo !== 'mapa' ? 'Tire ou escolha a foto primeiro.' : 'Gerando a imagem, aguarde.'); return; }
      var dest = U.$('#sdest', m.el).value, mapaPriv = U.$('#smp', m.el).value;
      var dados = { texto: U.$('#sleg', m.el).value.trim() || null, visibilidade: dest === 'seg' ? 'seguidores' : 'todos', grupo_id: /^g:/.test(dest) ? dest.slice(2) : null, run_client: rec.client_id, estilo: estilo, midia_tipo: 'foto' };
      rec.mapa = mapaPriv;
      var fim = function (msg) { EA.publicado(); m.fechar(); toast(msg); S.feedAba = 'todos'; S.pilha = []; abrirAba(dados.grupo_id ? 'grupos' : 'feed'); };
      var bl = E.blobs();
      if (offline || !WP.online()) return WP.enfileirar('post', dados, bl).then(function () { fim('Sem internet: a postagem vai na fila e é enviada sozinha depois.'); });
      return WP.sincronizar().then(function () { return WP.runIdPorClient(rec.client_id); }).then(function (rid) {
        if (rid && mapaPriv !== 'cortado') sb.from('runs').update({ mapa: mapaPriv }).eq('id', rid);
        return WP.enviarPost(dados, bl);
      }).then(function () { fim('Publicado!'); }, function (e) { if (/internet|enviada/.test(WP.erro(e))) return WP.enfileirar('post', dados, bl).then(function () { fim('Postagem na fila (envia quando a internet voltar).'); }); aviso(WP.erro(e)); });
    }, 'Publicar');
  }
  K.postarCorrida = postarCorrida;
  /* ---------- 1.1: VÍDEO DO PERCURSO ---------- */
  function trajetoDe(rec, v) { return v === 'oculto' ? [] : v === 'completo' ? rec.track : Geo.recortar(rec.track, 200); }
  function gerarVideo(rec, recorde, priv, barra) {
    return Arte.video(rec, { trajeto: trajetoDe(rec, priv), recorde: recTxtCurto(recorde) }, function (u) { if (barra) barra.style.width = Math.round(u * 100) + '%'; });
  }
  function videoCorrida(rec, recorde) {
    var vid = null, V = null, publicado = false, atualBt = function () {};
    var m = modal('<p class="mu sm" style="margin-top:0">Vídeo vertical (~12 s): o mapa desce até o percurso, a linha se desenha do início ao fim e fecha com seus números e a logo. Gerado no seu celular.</p>' +
      '<label>Mapa no vídeo</label><select id="vmp"><option value="completo" selected>Trajeto completo</option><option value="cortado">Sem início/fim (esconde 200 m)</option><option value="oculto">Sem mapa (só números)</option></select>' +
      '<button class="b" id="vger">🎬 Gerar vídeo</button><div id="vprog" hidden><div class="prog n" style="margin-top:10px"><i id="vbar" style="width:0%"></i></div><p class="mu xs">Gravando o vídeo… (leva uns 13 s; não saia desta tela)</p></div>' +
      '<div id="vok" hidden><video id="vprev" controls playsinline muted loop style="width:100%;border-radius:14px;margin-top:10px;background:#000"></video><p class="mu xs" id="vfmt"></p><div class="mu sm" id="venv"></div>' +
      '<label>Legenda</label><textarea id="vleg" maxlength="2000" placeholder="Como foi?"></textarea><button class="b" id="vpub">📰 Postar no feed</button><div class="row"><button class="b neo" id="vshr" style="margin:0">↗️ Compartilhar</button><button class="b b2" id="vsav" style="margin:0">💾 Salvar</button></div></div>', { titulo: 'Vídeo do percurso', aoFechar: function () { if (V && !publicado) V.cancelar(); } });
    U.$('#vger', m.el).onclick = function () {
      var bt = this; bt.disabled = true; U.$('#vprog', m.el).hidden = false; U.$('#vok', m.el).hidden = true;
      gerarVideo(rec, recorde, U.$('#vmp', m.el).value, U.$('#vbar', m.el)).then(function (v) {
        vid = v; bt.disabled = false; bt.textContent = '🔄 Gerar de novo'; U.$('#vprog', m.el).hidden = true; U.$('#vok', m.el).hidden = false;
        U.$('#vprev', m.el).src = URL.createObjectURL(v.blob); U.$('#vfmt', m.el).textContent = 'Formato: ' + v.ext.toUpperCase() + ' · ' + (v.blob.size / 1048576).toFixed(1).replace('.', ',') + ' MB' + (v.ext === 'webm' ? ' (alguns apps, como o Instagram, podem não aceitar WEBM; o WhatsApp e o feed do We Pace aceitam na maioria dos Android)' : '');
        m.el.dataset.video = v.ext; m.el.dataset.tam = v.blob.size;
        /* já sobe o vídeo em segundo plano (com %), para o "Postar no feed" sair rápido */
        if (V) V.cancelar(); V = null;
        if (WP.online()) { var vb = /^video\//.test(v.blob.type) ? new Blob([v.blob], { type: v.blob.type.split(';')[0] }) : v.blob; V = WP.Envio(vb, v.thumb, true, function (x) { if (V === x) { envioTxt(U.$('#venv', m.el), x); atualBt(); } }, true); }
      }, function (e) { bt.disabled = false; U.$('#vprog', m.el).hidden = true; aviso(WP.erro(e)); });
    };
    U.$('#vshr', m.el).onclick = function () { if (vid) Arte.compartilhar(vid.blob, 'Meu percurso no We Pace 🏃 ' + Geo.fmtKm(rec.dist_m) + ' km'); };
    U.$('#vsav', m.el).onclick = function () { if (vid) Arte.baixar(vid.blob, 'wepace-percurso-' + Date.now() + '.' + vid.ext, 'Meu percurso no We Pace 🏃'); };
    atualBt = publicarComEnvio(U.$('#vpub', m.el), function () { return V; }, function (E, offline) {
      if (!vid) return; var leg = U.$('#vleg', m.el).value.trim() || null;
      return publicarMidia(rec, { texto: leg, visibilidade: 'todos', estilo: 'video', midia_tipo: 'video' }, vid.blob, vid.thumb, U.$('#vmp', m.el).value, E && !offline ? E.blobs() : null).then(function (msg) { publicado = true; m.fechar(); toast(msg); S.feedAba = 'todos'; S.pilha = []; abrirAba('feed'); }, function (e) { aviso(WP.erro(e)); });
    }, '📰 Postar no feed');
  }
  K.videoCorrida = videoCorrida;
  /* publica no feed (foto ou vídeo) — usado pelo vídeo e pelo "Postar em todos" */
  function publicarMidia(rec, dados, blob, thumb, mapaPriv, pre) {   /* pre = blobs já enviados em segundo plano (Envio.blobs()) */
    dados.run_client = rec.client_id; rec.mapa = mapaPriv || rec.mapa;
    var b = /^video\//.test(blob.type) ? new Blob([blob], { type: blob.type.split(';')[0] }) : blob, bl = pre || { midia: b }; if (thumb && !pre) bl.thumb = thumb;
    if (!WP.online()) return WP.enfileirar('post', dados, bl).then(function () { return 'Sem internet: a postagem vai na fila e é enviada sozinha depois.'; });
    carregando(true, 'Publicando…');
    return WP.sincronizar().then(function () { return WP.runIdPorClient(rec.client_id); }).then(function (rid) {
      if (rid && mapaPriv && mapaPriv !== 'cortado') sb.from('runs').update({ mapa: mapaPriv }).eq('id', rid);
      return WP.enviarPost(dados, bl);
    }).then(function () { carregando(false); return 'Publicado!'; }, function (e) { carregando(false); throw e; });
  }
  /* ---------- 1.1: POSTAR EM TODOS DE UMA VEZ (feed + Instagram + Facebook + WhatsApp) ----------
     O feed do We Pace é publicado na hora. Instagram/Facebook/WhatsApp: abre o compartilhamento de cada app marcado, um depois do outro
     (APK: direto no app pelo pacote; navegador: Web Share). Cada rede pede a confirmação da pessoa no próprio app. */
  var REDES = [['feed', '📰 Feed do We Pace'], ['instagram', '📸 Instagram'], ['facebook', '📘 Facebook'], ['whatsapp', '💬 WhatsApp']];
  function postarTodos(rec, recorde) {
    var foto = null, midia = null, sel = JSON.parse(SafeLS.getItem('wp-redes') || '["feed","instagram","whatsapp"]');
    var m = modal('<label style="margin-top:0">O que compartilhar</label><div class="estilos tres"><button class="on" data-tm="mapa"><b>🗺️</b>Mapa</button><button data-tm="tracado"><b>〰️</b>Traçado na foto</button><button data-tm="video"><b>🎬</b>Vídeo</button></div>' +
      '<div id="tfoto" hidden class="row" style="margin-top:8px"><button class="s" id="tcam">📸 Câmera</button><button class="s" id="tgal">🖼️ Galeria</button></div>' +
      '<canvas class="prev-arte" id="tprev" width="1080" height="1350"></canvas><div class="mu sm" id="tenv" style="margin-top:4px"></div><div id="tvid" hidden><div class="prog n"><i id="tbar" style="width:0%"></i></div><p class="mu xs">O vídeo é gerado quando você tocar em Compartilhar (~13 s).</p></div>' +
      '<label>Onde</label><div class="redes">' + REDES.map(function (r) { return '<label class="chk"><input type="checkbox" data-rede="' + r[0] + '"' + (sel.indexOf(r[0]) >= 0 ? ' checked' : '') + '> ' + r[1] + '</label>'; }).join('') + '</div>' +
      '<label>Legenda</label><textarea id="tleg" maxlength="2000" placeholder="Como foi?">Corri ' + Geo.fmtKm(rec.dist_m) + ' km em ' + Geo.fmtTempo(rec.dur_s) + ' no We Pace 🏃</textarea>' +
      '<label>Mapa para quem vê</label><select id="tmp"><option value="completo" selected>Trajeto completo</option><option value="cortado">Sem início/fim (esconde 200 m)</option><option value="oculto">Sem mapa</option></select>' +
      '<button class="b" id="tgo">🚀 Compartilhar</button><div id="tpassos"></div><p class="mu xs">Instagram, Facebook e WhatsApp sempre pedem para você confirmar a postagem dentro de cada app: o We Pace abre um de cada vez, já com a imagem/vídeo.</p>', { titulo: 'Postar em todos de uma vez', aoFechar: function () { EA.fechar(); } });
    var tipo = 'mapa', fotoChk = null, atualBt = function () {};
    var EA = envioArte(function (E) { envioTxt(U.$('#tenv', m.el), E); atualBt(); });
    function prev() {
      var cv = U.$('#tprev', m.el), o = { recorde: recTxtCurto(recorde), trajeto: trajetoDe(rec, U.$('#tmp', m.el).value) };
      cv.hidden = tipo === 'video'; U.$('#tvid', m.el).hidden = tipo !== 'video'; U.$('#tfoto', m.el).hidden = tipo !== 'tracado';
      var minha = ++K.gerTodos;
      if (tipo === 'video') { midia = null; EA.novo(null); return; }
      var p = tipo === 'mapa' ? Arte.cartaoMapa(rec, o) : foto ? Arte.tracado(foto, rec, o) : null;
      if (!p) { midia = null; EA.novo(null); var g0 = cv.getContext('2d'); g0.fillStyle = '#1b1e21'; g0.fillRect(0, 0, cv.width, cv.height); g0.fillStyle = '#9aa3ab'; g0.font = '600 44px system-ui,sans-serif'; g0.textAlign = 'center'; g0.fillText('Tire ou escolha a foto', cv.width / 2, cv.height / 2); return; }
      var pa = p.then(function (c) { if (minha !== K.gerTodos) return null; cv.getContext('2d').drawImage(c, 0, 0); midia = { arte: c }; return c; });
      EA.novo(pa, tipo === 'tracado' ? fotoChk : null);   /* imagem do feed já sobe em segundo plano */
      return pa;
    }
    U.$$('[data-tm]', m.el).forEach(function (b) { b.onclick = function () { tipo = b.dataset.tm; U.$$('[data-tm]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); prev(); }; });
    U.$('#tmp', m.el).onchange = prev;
    function pegar(camera) {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (camera) i.setAttribute('capture', 'user'); i.style.display = 'none'; document.body.appendChild(i);
      i.onchange = function () { var f = i.files && i.files[0]; i.remove(); if (!f) return;
        EA.novo(abrirFotoCorrida(f).then(function (r) { foto = r.img; fotoChk = r.chk.catch(function (e) { foto = null; fotoChk = null; prev(); throw e; }); fotoChk.catch(function () {}); prev(); return null; })); };
      i.click();
    }
    U.$('#tcam', m.el).onclick = function () { pegar(true); }; U.$('#tgal', m.el).onclick = function () { pegar(false); };
    WP.nsfwCarregar().catch(function () {});
    prev();
    var tgo = U.$('#tgo', m.el);
    atualBt = publicarComEnvio(tgo, function () { return tipo === 'video' ? null : EA.get(); }, function (E) { return compartilharTudo(E); }, '🚀 Compartilhar');
    function compartilharTudo(E) {
      var redes = U.$$('[data-rede]', m.el).filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.rede; });
      if (!redes.length) return aviso('Marque pelo menos um lugar.');
      SafeLS.setItem('wp-redes', JSON.stringify(redes));
      var leg = U.$('#tleg', m.el).value.trim(), priv = U.$('#tmp', m.el).value, bt = tgo, querFeed = redes.indexOf('feed') >= 0, bl = null;
      if (tipo !== 'video' && !E) return aviso(tipo === 'tracado' ? 'Tire ou escolha a foto primeiro.' : 'Gerando a imagem, aguarde.');
      var pronto;
      if (tipo === 'video') {
        bt.disabled = true; bt.textContent = 'Gerando o vídeo…';
        pronto = gerarVideo(rec, recorde, priv, U.$('#tbar', m.el)).then(function (v) {
          midia = { blob: /^video\//.test(v.blob.type) ? new Blob([v.blob], { type: v.blob.type.split(';')[0] }) : v.blob, thumb: v.thumb };
          if (!querFeed || !WP.online()) { bl = { midia: midia.blob, thumb: midia.thumb }; return; }
          /* sobe o vídeo com porcentagem no botão; erro = aviso + Tentar de novo, sem publicar sem o vídeo */
          var V = WP.Envio(midia.blob, midia.thumb, true, function (x) { if (x.estado === 'enviando') bt.textContent = '⬆️ Enviando vídeo… ' + x.pct + '%'; envioTxt(U.$('#tenv', m.el), x); }, true);
          return V.pronto().then(function () { bl = V.blobs(); EA.publicado(); });
        });
      } else { midia = { blob: E.blob, thumb: null }; bl = E.blobs(); bt.disabled = true; bt.textContent = 'Compartilhando…'; pronto = Promise.resolve(); }
      return pronto.then(function () {
        var video = /^video\//.test(midia.blob.type), passos = U.$('#tpassos', m.el), nome = 'wepace-' + Date.now() + (video ? '.' + (/mp4/.test(midia.blob.type) ? 'mp4' : 'webm') : '.jpg');
        passos.innerHTML = '<div class="card" style="margin-top:10px">' + redes.map(function (r) { return '<div class="between conv" data-passo="' + r + '"><span>' + REDES.filter(function (x) { return x[0] === r; })[0][1] + '</span><b class="mu">aguardando</b></div>'; }).join('') + '</div>';
        function marca(r, t, cls) { var el = U.$('[data-passo="' + r + '"] b', passos); if (el) { el.textContent = t; el.className = cls || ''; } }
        var fila = redes.slice();
        var feed = querFeed ? publicarMidia(rec, { texto: leg || null, visibilidade: 'todos', estilo: tipo === 'video' ? 'video' : tipo, midia_tipo: video ? 'video' : 'foto' }, midia.blob, midia.thumb, priv, bl).then(function () { EA.publicado(); marca('feed', '✅ publicado', 'neon'); }, function (e) { marca('feed', '⚠️ ' + WP.erro(e)); }) : Promise.resolve();
        fila = fila.filter(function (r) { return r !== 'feed'; });
        return feed.then(function () {
          bt.disabled = false; bt.textContent = '🚀 Compartilhar de novo';
          (function proxima() {
            var r = fila.shift(); if (!r) { toast('Pronto!'); return; }
            var texto = leg + ' ' + WP_CFG.curto;
            if (window.Nativo && Nativo.tem && Nativo.N.compartilharPara) {   /* APK: direto no app; o próximo abre quando você voltar ao We Pace */
              if (!Nativo.instalado(Nativo.PACOTES[r])) { marca(r, 'app não instalado'); return proxima(); }
              marca(r, '↗️ aberto — confirme no app');
              Nativo.compartilharPara(midia.blob, nome, texto, Nativo.PACOTES[r]).then(function (ok) {
                if (!ok) { marca(r, '⚠️ não abriu'); return proxima(); }
                if (fila.length) Nativo.uma('volta', 600000).then(function () { setTimeout(proxima, 600); });
              });
              return;
            }
            /* navegador: o Web Share precisa de um toque para cada abertura */
            var el = U.$('[data-passo="' + r + '"] b', passos); el.innerHTML = '<button class="s p" style="padding:6px 12px">Abrir ↗️</button>';
            el.firstChild.onclick = function () {
              Arte.compartilhar(midia.blob, texto, nome).then(function (x) { marca(r, x === 'cancelado' ? 'cancelado' : '✅ ok', x === 'cancelado' ? '' : 'neon'); proxima(); });
            };
          })();
        });
      }).catch(function (e) { bt.disabled = false; bt.textContent = '🚀 Compartilhar'; aviso(WP.erro(e) + ' Nada foi publicado; toque em Compartilhar para tentar de novo.', '⚠️ Não enviado'); });
    }
  }
  K.postarTodos = postarTodos;
  function compartilharCorrida(rec, recorde) {
    carregando(true, 'Gerando imagem…');
    Arte.cartaoMapa(rec, { recorde: recTxtCurto(recorde) }).then(Arte.blob).then(function (b) { carregando(false); Arte.compartilhar(b, 'Corri ' + Geo.fmtKm(rec.dist_m) + ' km em ' + Geo.fmtTempo(rec.dur_s) + ' no We Pace 🏃'); }, function (e) { carregando(false); aviso(WP.erro(e)); });
  }
  /* ---------- HISTÓRICO, TOTAIS, RECORDES, EVOLUÇÃO ---------- */
  function minhasCorridas() {
    var loc = WP.idb.all('runs').then(function (l) { return l.filter(function (r) { return r.user === WP.uid() || !r.user; }); }).catch(function () { return []; });
    var srv = WP.online() ? sb.from('runs').select('id,client_id,started_at,dur_s,dist_m,pace_s_km,marcas,valido,invalido_motivo,titulo,mapa,visibilidade,modo,meta_m,correndo_s,andando_s,cadencia').order('started_at', { ascending: false }).limit(1000).then(function (r) { return r.data || []; }, function () { return null; }) : Promise.resolve(null);
    return Promise.all([loc, srv]).then(function (x) {
      var porC = {}; (x[0] || []).forEach(function (r) { porC[r.client_id] = r; });
      var out = x[1] ? x[1].slice() : [];
      if (x[1]) { var tem = {}; out.forEach(function (r) { tem[r.client_id] = 1; }); (x[0] || []).forEach(function (r) { if (!tem[r.client_id]) out.push(Object.assign({ pendente: true }, r)); }); K.atualizarMelhores(out); }
      else out = (x[0] || []).map(function (r) { return Object.assign({ pendente: !r.enviado }, r); });
      out.sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); });
      return out;
    });
  }
  function inicioSemana(d) { d = new Date(d); var w = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - w); return d; }
  window.telaHistorico = function () {
    casca('Histórico', '<div id="hh"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    minhasCorridas().then(function (l) {
      var el = U.$('#hh'); if (!el) return;
      if (!l.length) { el.innerHTML = '<div class="vazio">Nenhuma corrida ainda. Vá em Correr e toque em ▶ Iniciar.</div>'; return; }
      var agora = new Date(), sem = inicioSemana(agora), mes = new Date(agora.getFullYear(), agora.getMonth(), 1);
      function tot(f) { var a = l.filter(f); return { n: a.length, km: a.reduce(function (s, r) { return s + r.dist_m; }, 0), t: a.reduce(function (s, r) { return s + r.dur_s; }, 0) }; }
      var ts = tot(function (r) { return new Date(r.started_at) >= sem; }), tm = tot(function (r) { return new Date(r.started_at) >= mes; }), tt = tot(function () { return true; });
      var val = l.filter(function (r) { return r.valido !== false; }), best = {};
      val.forEach(function (r) { Object.keys(r.marcas || {}).forEach(function (d) { if (/^\d+$/.test(d) && (!best[d] || r.marcas[d] < best[d].v)) best[d] = { v: r.marcas[d], r: r }; }); });
      var longa = val.slice().sort(function (a, b) { return b.dist_m - a.dist_m; })[0], melhorPace = val.filter(function (r) { return r.dist_m >= 1000 && r.pace_s_km; }).sort(function (a, b) { return a.pace_s_km - b.pace_s_km; })[0];
      var semanas = []; for (var i = 7; i >= 0; i--) { var s0 = new Date(sem); s0.setDate(s0.getDate() - 7 * i); var s1 = new Date(s0); s1.setDate(s1.getDate() + 7); semanas.push({ s: s0, km: l.filter(function (r) { var d = new Date(r.started_at); return d >= s0 && d < s1; }).reduce(function (a, r) { return a + r.dist_m; }, 0) / 1000 }); }
      var mxs = Math.max.apply(null, semanas.map(function (x) { return x.km; }).concat([1]));
      el.innerHTML = '<div class="card"><h3>Totais</h3><div class="kpis"><div><b class="neon">' + Geo.fmtKm(ts.km, 1) + '</b><span>km na semana · ' + ts.n + ' corr.</span></div><div><b class="neon">' + Geo.fmtKm(tm.km, 1) + '</b><span>km no mês · ' + tm.n + ' corr.</span></div><div><b>' + Geo.fmtKm(tt.km, 1) + '</b><span>km no total · ' + tt.n + '</span></div></div>' +
        '<div style="display:flex;align-items:flex-end;gap:6px;height:90px;margin-top:14px">' + semanas.map(function (x, i) { return '<div style="flex:1;text-align:center"><div style="height:' + Math.round(70 * x.km / mxs) + 'px;background:' + (i === 7 ? 'var(--neon)' : 'var(--lar)') + ';border-radius:6px 6px 0 0;min-height:2px"></div><div class="mu xs">' + ('0' + x.s.getDate()).slice(-2) + '/' + ('0' + (x.s.getMonth() + 1)).slice(-2) + '</div></div>'; }).join('') + '</div><div class="mu xs" style="text-align:center">km por semana</div></div>' +
        '<div class="card"><h3>🏆 Recordes</h3>' + Geo.DISTS.map(function (d) { return best[d] ? '<div class="between conv" data-ev="' + d + '"><span>' + Geo.NOMES[d] + '</span><b class="ouro">' + Geo.fmtTempo(best[d].v) + ' <span class="mu sm">(' + Geo.fmtPace(best[d].v / (d / 1000)) + '/km) ›</span></b></div>' : ''; }).join('') +
        (longa ? '<div class="between conv"><span>Mais longa</span><b>' + Geo.fmtKm(longa.dist_m) + ' km</b></div>' : '') + (melhorPace ? '<div class="between conv"><span>Melhor pace (≥1 km)</span><b>' + Geo.fmtPace(melhorPace.pace_s_km) + '/km</b></div>' : '') +
        (!Object.keys(best).length ? '<p class="mu sm">Corra 1 km ou mais para ter recordes.</p>' : '<p class="mu xs">Toque numa distância para ver sua evolução.</p>') + '</div>' +
        '<div class="card"><h3>Corridas</h3>' + l.map(function (r, i) { return '<div class="conv" data-r="' + i + '"><span class="av" style="color:var(--lar)">🏃</span><div class="t"><b>' + Geo.fmtKm(r.dist_m) + ' km · ' + Geo.fmtTempo(r.dur_s) + ' · ' + Geo.fmtPace(r.pace_s_km) + '/km</b><span>' + U.dataHora(r.started_at) + (r.pendente ? ' · ⏳ aguardando envio' : '') + (r.valido === false ? ' · ⚠️ inválida p/ competições' : '') + (r.marcas && r.marcas.recorde ? ' · 🏆' : '') + '</span></div></div>'; }).join('') + '</div>';
      U.$$('[data-r]', el).forEach(function (d) { d.onclick = function () { var r = l[+d.dataset.r]; irPara(function () { telaRunMinha(r); }); }; });
      U.$$('[data-ev]', el).forEach(function (d) { d.onclick = function () { evolucao(l, +d.dataset.ev); }; });
    });
  };
  function evolucao(l, d) {
    var pts = l.filter(function (r) { return r.valido !== false && r.marcas && r.marcas[d]; }).map(function (r) { return { t: new Date(r.started_at), v: r.marcas[d] }; }).sort(function (a, b) { return a.t - b.t; });
    var W = 320, H = 150, mn = Math.min.apply(null, pts.map(function (p) { return p.v; })), mx = Math.max.apply(null, pts.map(function (p) { return p.v; })), rg = Math.max(1, mx - mn);
    var xy = pts.map(function (p, i) { return [20 + (pts.length > 1 ? i * (W - 40) / (pts.length - 1) : (W - 40) / 2), 15 + (p.v - mn) / rg * (H - 40)]; });
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart"><polyline fill="none" stroke="#ff6a1a" stroke-width="3" points="' + xy.map(function (p) { return p.join(','); }).join(' ') + '"/>' + xy.map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="' + (pts[i].v === mn ? '#ffcf4a' : '#b8f74a') + '"/>'; }).join('') + '</svg>';
    modal(svg + '<p class="mu xs" style="text-align:center">mais alto = mais rápido · ⭐ dourado = recorde</p>' + pts.slice().reverse().map(function (p) { return '<div class="between conv"><span>' + U.data(p.t) + '</span><b' + (p.v === mn ? ' class="ouro"' : '') + '>' + Geo.fmtTempo(p.v) + '</b></div>'; }).join(''), { titulo: 'Evolução · ' + Geo.NOMES[d] });
  }
  function telaRunMinha(r) {
    casca('Corrida', '<div class="card"><div class="mu sm">' + U.dataHora(r.started_at) + '</div><div class="kpis" style="margin-top:8px"><div><b class="neon">' + Geo.fmtKm(r.dist_m) + '</b><span>km</span></div><div><b>' + Geo.fmtTempo(r.dur_s) + '</b><span>tempo</span></div><div><b>' + Geo.fmtPace(r.pace_s_km) + '</b><span>pace</span></div></div>' +
      detalheAuto(r) + (r.valido === false ? '<p class="sm" style="color:var(--warn)">⚠️ ' + U.esc(r.invalido_motivo || 'Inválida para competições') + '</p>' : '') + '</div><div class="mapa peq" id="rm"></div><div id="rdet"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    var full = r.track ? Promise.resolve(r) : sb.from('runs').select('*').eq('id', r.id).single().then(function (x) { return x.data || r; });
    full.then(function (f) {
      var m = K.mapa(U.$('#rm')); if (m && f.track) K.desenhar(m, f.track);
      var rec = f.marcas && f.marcas.recorde;
      (U.$('#rdet') || {}).innerHTML = '<div class="row" style="margin-top:12px"><button class="b" id="rp" style="margin:0">📰 Postar</button><button class="b neo" id="rs" style="margin:0">↗️ Compartilhar</button></div>' +
        '<div class="row" style="margin-top:8px"><button class="b b2" id="rv" style="margin:0">🎬 Vídeo do percurso</button><button class="b b2" id="rt" style="margin:0">🚀 Postar em todos</button></div>' +
        '<div class="card" style="margin-top:12px"><h3>Parciais</h3>' + tabelaParciais(f.splits, f) + '</div>' +
        (f.id ? '<div class="card"><label style="margin-top:0">Quem vê esta corrida (sem post)</label><select id="rvis"><option value="seguidores">Seguidores (resumo)</option><option value="publico">Todos</option><option value="privado">Só eu</option></select><label>Mapa para os outros</label><select id="rmp"><option value="cortado">Sem início/fim (200 m)</option><option value="completo">Completo</option><option value="oculto">Sem mapa</option></select><button class="b b3" id="rdel">Apagar corrida</button></div>' : '');
      U.$('#rp').onclick = function () { postarCorrida(f, rec); }; U.$('#rs').onclick = function () { compartilharCorrida(f, rec); };
      U.$('#rv').onclick = function () { videoCorrida(f, rec); }; U.$('#rt').onclick = function () { postarTodos(f, rec); };
      if (f.id) {
        U.$('#rvis').value = f.visibilidade || 'seguidores'; U.$('#rmp').value = f.mapa || 'cortado';
        U.$('#rvis').onchange = U.$('#rmp').onchange = function () { sb.from('runs').update({ visibilidade: U.$('#rvis').value, mapa: U.$('#rmp').value }).eq('id', f.id).then(function (x) { toast(x.error ? WP.erro(x.error) : 'Salvo.'); }); };
        U.$('#rdel').onclick = function () { dlg('Apagar esta corrida? Posts com ela ficam sem os números.', 'Apagar', true).then(function (ok) { if (!ok) return; sb.from('runs').delete().eq('id', f.id).then(function () { WP.idb.del('runs', f.client_id); toast('Apagada.'); voltarTopo(); }); }); };
      }
    });
  }
  /* corrida de outra pessoa (resumo público: mapa sem início/fim) */
  window.verRunPub = function (id) {
    casca('Corrida', '<div id="rpv"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    sb.from('run_pub').select('*,autor:profiles!run_pub_user_id_fkey(' + SEL_AUTOR + ')').eq('run_id', id).maybeSingle().then(function (r) {
      var f = r.data, el = U.$('#rpv'); if (!el) return; if (!f) { el.innerHTML = '<div class="vazio">Corrida indisponível.</div>'; return; }
      el.innerHTML = '<div class="card"><div class="ph" style="display:flex;gap:10px;align-items:center">' + WP.avatar(f.autor) + '<div><b>' + nomeP(f.autor) + '</b><div class="mu sm">' + U.dataHora(f.started_at) + '</div></div></div>' +
        '<div class="kpis" style="margin-top:10px"><div><b class="neon">' + Geo.fmtKm(f.dist_m) + '</b><span>km</span></div><div><b>' + Geo.fmtTempo(f.dur_s) + '</b><span>tempo</span></div><div><b>' + Geo.fmtPace(f.pace_s_km) + '</b><span>pace</span></div></div>' +
        detalheAuto(f) + (f.recorde ? '<div class="selo" style="margin:10px 0 0">🏆 ' + U.esc(recordeTxt(f.recorde)) + '</div>' : '') + '</div>' +
        (f.track_pub && f.track_pub.length ? '<div class="mapa peq" id="rpm"></div><p class="mu xs">' + (f.mapa === 'completo' ? 'Trajeto completo (o corredor escolheu mostrar).' : 'Por privacidade, o início e o fim (200 m) não aparecem.') + '</p>' : '<div class="card mu sm">🔒 Mapa oculto pelo corredor.</div>') +
        '<div class="card"><h3>Parciais</h3>' + tabelaParciais(f.splits, f) + '</div>';
      if (U.$('#rpm')) { var m = K.mapa(U.$('#rpm')); if (m) K.desenhar(m, f.track_pub); }
    });
  };
  /* ---------- modo desafio (usado por desafios.js) ---------- */
  var duelo = {
    progresso: function () {
      var d = K.duelo; if (!d || !K.canal) return; var t = Date.now(); if (t - (d.ultEnvio || 0) < 2500) return; d.ultEnvio = t;
      try { K.canal.send({ type: 'broadcast', event: 'pos', payload: { u: WP.uid(), d: Math.round(K.st.dist), t: Math.round((t - d.inicioLocal) / 1000) } }); } catch (e) {}
    },
    tela: function () {
      var d = K.duelo, el = U.$('#rduelo'); if (!d || !el) return;
      var meu = K.st ? K.st.dist : 0, alvo = d.dist_m, rv = K.rival;
      el.innerHTML = '<div class="rival"><div class="between sm"><b>Você</b><span>' + Geo.fmtKm(meu) + ' / ' + Geo.fmtKm(alvo, 1) + ' km</span></div><div class="prog n"><i style="width:' + Math.min(100, 100 * meu / alvo) + '%"></i></div>' +
        (d.modo === 'aovivo' ? '<div class="between sm" style="margin-top:8px"><b>' + U.esc(d.rivalNome || 'Rival') + '</b><span>' + (rv ? Geo.fmtKm(rv.d) + ' km' + (Date.now() - rv.em > 15000 ? ' · sem sinal' : '') : 'aguardando…') + '</span></div><div class="prog"><i style="width:' + (rv ? Math.min(100, 100 * rv.d / alvo) : 0) + '%"></i></div>' : '<div class="mu xs" style="margin-top:6px">⏱️ Relógio do servidor: não para (sem pausa no desafio).</div>') + '</div>';
    },
    chegada: function (d, rec) {
      return WP.runIdPorClient(rec.client_id).catch(function () { return null; }).then(function (rid) {
        return sb.rpc('duelo_finalizar', { p_id: d.id, p_track: rec.track, p_dist: rec.dist_m, p_run: rid || null });
      }).then(function (r) {
        if (K.canal) { try { K.canal.send({ type: 'broadcast', event: 'fim', payload: { u: WP.uid() } }); } catch (e) {} setTimeout(function () { sb.removeChannel(K.canal); K.canal = null; }, 1500); }
        if (r.error) { aviso(WP.erro(r.error)); return; }
        if (window.verDuelo) { S.pilha = []; S.tab = 'desafios'; verDuelo(d.id, { recemChegou: r.data }); }
      });
    },
    aguardando: function () { casca('Desafio', '<div class="vazio"><span class="spin"></span><p>Registrando seu tempo (o resultado fica travado)…</p></div>', { semAbas: true }); }
  };
  /* inicia a gravação de um desafio: d = {id, modo, dist_m, inicio (Date do servidor convertido para o relógio local), rivalNome} */
  K.iniciarDuelo = function (d) {
    if (K.ativa()) return aviso('Finalize a corrida em andamento primeiro.');
    K.duelo = d; K.rival = null; K.st = Geo.novo({ modo: 'duelo', duelo: d.id, alvo: d.dist_m });
    if (d.modo === 'aovivo') {
      K.canal = sb.channel('wp-duelo-' + d.id, { config: { broadcast: { self: false } } });
      K.canal.on('broadcast', { event: 'pos' }, function (m) { if (m.payload && m.payload.u !== WP.uid()) { K.rival = { d: m.payload.d, em: Date.now() }; duelo.tela(); } })
        .on('broadcast', { event: 'fim' }, function (m) { if (m.payload && m.payload.u !== WP.uid()) toast('🏁 ' + (d.rivalNome || 'O rival') + ' terminou!'); }).subscribe();
    }
    S.tab = 'correr'; S.pilha = []; S.atual = abaCorrer; abaCorrer(); telaAcesa(true); gpsLigar();
    var espera = d.inicioLocal - Date.now(), c = document.createElement('div'); c.className = 'contagem'; document.body.appendChild(c);
    (function tick() {
      var s = Math.ceil((d.inicioLocal - Date.now()) / 1000);
      if (s > 0) { c.textContent = s; setTimeout(tick, 200); return; }
      c.textContent = 'JÁ!'; setTimeout(function () { c.remove(); }, 700);
      Geo.iniciar(K.st, Date.now()); nativoSync(); salvarLocal(true); botoes(); atualizar(); try { navigator.vibrate && navigator.vibrate(300); } catch (e) {}
    })();
    if (espera < 0) toast('A largada já foi dada: seu tempo conta desde ela.');
  };
  /* testes: injeta um ponto de GPS como se viesse do aparelho */
  K._ponto = function (lat, lng, acc, ts, cad) {
    if (!K.st) return null; var o = processar({ lat: lat, lng: lng, acc: acc || 5, ts: ts || Date.now(), cad: cad == null ? null : cad }), r = o.r;
    if (r === 'ok' || r === 'auto') { if (r === 'ok') desenharTrajeto(); salvarLocal(true); if (K.duelo) duelo.progresso(); if (o.meta) { finalizar(true, o.meta); return 'meta'; } if (K.mudouBotoes) { K.mudouBotoes = false; botoes(); } }
    atualizar(); return r;
  };
  K._estado = function () { return K.st; };
  return K;
})();
