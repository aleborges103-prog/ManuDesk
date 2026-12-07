/* We Pace — aba CORRER: gravação por GPS (iniciar/pausar/retomar/finalizar), mapa Leaflet + OpenStreetMap, tela acesa (Wake Lock),
   recuperação se o app fechar, salvamento automático (fila offline), resumo, recordes com confete dourado, postar (Mapa/Selfie),
   compartilhar (PNG), histórico com totais, recordes e evolução. */
var Corrida = (function () {
  'use strict';
  var K = { st: null, watch: null, wake: null, timer: null, map: null, linhas: [], marcador: null, seguir: true, duelo: null, ultSalvo: 0, gpsQual: null, rival: null, canal: null };
  var CHAVE = function () { return 'wp-run-ativa-' + (WP.uid() || 'x'); };
  K.ativa = function () { return !!(K.st && (K.st.status === 'correndo' || K.st.status === 'pausado')); };
  K.recuperavel = function () { if (K.ativa()) return true; try { var s = JSON.parse(SafeLS.getItem(CHAVE()) || 'null'); return !!(s && (s.status === 'correndo' || s.status === 'pausado')); } catch (e) { return false; } };
  function salvarLocal(forca) {
    if (!K.st) return; var t = Date.now(); if (!forca && t - K.ultSalvo < 4000) return; K.ultSalvo = t; K.st.salvoEm = t;
    try { SafeLS.setItem(CHAVE(), JSON.stringify(K.st)); if (K.nat && K.st.gpsSeq) Nativo.gps.confirmar(K.st.gpsSeq); } catch (e) {}   /* APK: só tira da fila nativa o que já está salvo aqui */
  }
  function limparLocal() { SafeLS.removeItem(CHAVE()); }
  function recuperar() {
    if (K.st) return false;
    var s = null; try { s = JSON.parse(SafeLS.getItem(CHAVE()) || 'null'); } catch (e) {}
    if (!s || (s.status !== 'correndo' && s.status !== 'pausado')) return false;
    var ns = window.Nativo && Nativo.gps.disponivel() ? Nativo.gps.status() : null;
    if (ns && ns.run === s.id && (ns.estado === 'gravando' || ns.estado === 'pausado')) {   /* APK: o GPS continuou gravando com o app fechado */
      K.st = s; K.nat = true; K.recuperada = ns.estado === 'gravando' && s.status === 'correndo' ? 'nativo' : true;
      if (s.status === 'correndo' && ns.estado !== 'gravando') nativoSync();
      setTimeout(puxarNativo, 0); return true;
    }
    if (s.status === 'correndo' && !s.duelo) { s.movMs += Math.max(0, (s.salvoEm || s.retomadaEm) - s.retomadaEm); s.retomadaEm = null; s.status = 'pausado'; s.ult = null; }   /* o tempo com o app fechado não conta */
    K.st = s; K.recuperada = true; return true;
  }
  /* ---------- GPS ---------- */
  function gpsLigar() {
    if (K.watch != null || !navigator.geolocation) return;
    K.watch = navigator.geolocation.watchPosition(function (pos) {
      var c = pos.coords; if (!K.nat) { K.gpsQual = c.accuracy; } K.ultPos = [c.latitude, c.longitude];
      var r = K.nat ? 'nativo' : K.st ? Geo.ponto(K.st, { lat: c.latitude, lng: c.longitude, acc: c.accuracy, ts: pos.timestamp || Date.now() }, Date.now()) : 'ignorado';
      if (r === 'ok') { desenharTrajeto(); salvarLocal(); if (K.duelo) duelo.progresso(); if (K.st.alvo && K.st.dist >= K.st.alvo) finalizar(true); }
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
    var base = K.st.gpsSeq || 0, lst = Nativo.gps.pontos(base), n = 0, fim = false;
    lst.forEach(function (p) {
      if (!(p[0] > (K.st.gpsSeq || 0))) return;
      K.st.gpsSeq = p[0];
      if (fim) return;
      K.gpsQual = p[3]; K.ultPos = [p[1], p[2]];
      var r = Geo.ponto(K.st, { lat: p[1], lng: p[2], acc: p[3], ts: p[4] }, Date.now());
      if (r === 'ok') { n++; if (K.st.alvo && K.st.dist >= K.st.alvo) fim = true; }
    });
    if (lst.length) {
      salvarLocal(true);
      if (n) { desenharTrajeto(); if (K.duelo) duelo.progresso(); }
      marcador(); atualizar();
      if (lst.length >= 4000 && !fim) setTimeout(puxarNativo, 0);
    }
    if (fim) finalizar(true);
    return lst.length;
  }
  K.puxarNativo = puxarNativo;
  function nativoSync() {
    if (!window.Nativo || !Nativo.gps.disponivel()) return;
    var st = K.st;
    if (st && st.status === 'correndo') {
      var r = Nativo.gps.iniciar(st.id);
      if (r && r.ok) {
        if (!r.mesma || !K.nat || st.gpsSeq == null) { if (!r.mesma) st.gpsSeq = r.base || 0; else if (st.gpsSeq == null) st.gpsSeq = r.base || 0; }
        K.nat = true; telaAcesa(false); salvarLocal(true);
      } else {
        K.nat = false; K.gpsErro = r && r.erro === 'gps-desligado' ? 'GPS do celular desligado.' : r && r.erro === 'permissao' ? 'Sem permissão de localização precisa.' : null;
        if (r && r.erro === 'permissao') Nativo.prepararGps().then(function (ok) { if (ok && K.st && K.st.status === 'correndo') nativoSync(); });
      }
    } else if (st && st.status === 'pausado') { if (K.nat) { puxarNativo(); Nativo.gps.pausar(); } }
    else { if (K.nat || (Nativo.gps.status() || {}).estado !== 'parado') Nativo.gps.parar(); K.nat = false; }
  }
  K.nativoSync = nativoSync;
  if (window.Nativo && Nativo.gps.disponivel()) {
    Nativo.on('gps', puxarNativo);
    Nativo.on('volta', function () { if (K.nat) puxarNativo(); });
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
    if (document.visibilityState === 'visible' && K.ativa() && K.st.status === 'correndo') { telaAcesa(true); gpsLigar(); }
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
    var g = U.$('#rgps'), acc = K.gpsQual;
    g.className = 'gps ' + (acc == null ? '' : acc <= 12 ? 'bom' : acc <= 25 ? 'medio' : 'ruim');
    g.innerHTML = '<i></i>' + (K.gpsErro && acc == null ? U.esc(K.gpsErro) : acc == null ? 'Procurando GPS…' : 'GPS ±' + Math.round(acc) + ' m' + (acc > 25 ? ' (fraco: pontos ignorados)' : ''));
    el.classList.toggle('pausado', !!(st && st.status === 'pausado'));
    if (K.duelo) duelo.tela();
  }
  function botoes() {
    var b = U.$('#rbt'); if (!b) return; var st = K.st;
    if (!st || st.status === 'pronto' || st.status === 'fim') b.innerHTML = K.duelo ? '' : '<button class="ini" id="bini">▶ Iniciar corrida</button>';
    else if (st.status === 'correndo') b.innerHTML = '<button class="fin" id="bfin">Finalizar</button>' + (K.duelo ? '' : '<button class="pau" id="bpau" aria-label="Pausar">❚❚</button>');
    else b.innerHTML = '<button class="fin" id="bfin">Finalizar</button><button class="pau" id="bret" aria-label="Retomar" style="color:var(--lar)">▶</button>';
    if (U.$('#bini')) U.$('#bini').onclick = iniciar;
    if (U.$('#bpau')) U.$('#bpau').onclick = function () { puxarNativo(); Geo.pausar(K.st, Date.now()); nativoSync(); salvarLocal(true); telaAcesa(false); botoes(); atualizar(); toast('Pausado'); };
    if (U.$('#bret')) U.$('#bret').onclick = function () { Geo.retomar(K.st, Date.now()); nativoSync(); salvarLocal(true); telaAcesa(true); gpsLigar(); botoes(); atualizar(); };
    if (U.$('#bfin')) U.$('#bfin').onclick = function () {
      dlg(K.duelo ? 'Finalizar agora? No desafio, o tempo só vale se você completar a distância.' : 'Finalizar e salvar a corrida?', 'Finalizar', false).then(function (ok) { if (ok) finalizar(); });
    };
  }
  window.abaCorrer = function () {
    if (!K.st) recuperar();
    if (!K.st && window.Nativo && Nativo.gps.disponivel()) { var ns0 = Nativo.gps.status(); if (ns0 && ns0.estado !== 'parado') Nativo.gps.parar(); }   /* serviço sobrando sem corrida */
    var mn = casca('Correr', '<div class="runbox" id="rbox"><div class="rb-top"><div><div class="rb-dist" id="rdist">0,00<small>km</small></div></div><div class="rb-pace" id="rpace">--:--<small>/km atual</small></div></div>' +
      '<div class="rb-tempo" id="rtempo">0:00</div><div class="rb-mini"><span>Pace médio <b id="rmed">--:--</b></span><span>Km <b id="rkm">0</b></span><span class="gps" id="rgps"><i></i>GPS</span></div><div id="rduelo"></div></div>' +
      '<div class="mapa" id="rmapa"></div><div id="rextra" style="margin-top:12px"></div><div class="rb-bt" id="rbt"></div>');
    K.map = K.mapa(U.$('#rmapa')); K.linhas = []; K.marcador = null;
    if (K.map) { K.map.on('dragstart', function () { K.seguir = false; }); }
    if (K.ultPos && K.map) K.map.setView(K.ultPos, 16);
    desenharTrajeto(); if (K.st && K.map && K.st.segs.length) { var all = []; K.st.segs.forEach(function (s) { s.forEach(function (p) { all.push([p[0], p[1]]); }); }); if (all.length > 1) K.map.fitBounds(all, { padding: [30, 30] }); }
    botoes(); gpsLigar(); atualizar();
    clearInterval(K.timer); K.timer = setInterval(function () { if (!U.$('#rbox')) return; atualizar(); }, 1000);
    var ex = U.$('#rextra');
    if (K.recuperada === 'nativo' && K.ativa()) { ex.innerHTML = '<div class="card" style="border-color:var(--neon)"><b>✅ A corrida continuou gravando</b><p class="mu sm" style="margin:4px 0 0">O GPS do app Android seguiu gravando em segundo plano. Os pontos foram somados.</p></div>'; K.recuperada = false; }
    else if (K.recuperada && K.ativa()) { ex.innerHTML = '<div class="card" style="border-color:var(--lar)"><b>🔄 Corrida recuperada</b><p class="mu sm" style="margin:4px 0 0">O app fechou durante a corrida. Os ' + Geo.fmtKm(K.st.dist) + ' km gravados estão salvos. Toque ▶ para retomar ou em Finalizar para salvar.</p></div>'; K.recuperada = false; }
    else if (!K.ativa()) {
      ex.innerHTML = '<div class="atalhos"><button id="ah"><b>📈</b>Histórico e recordes</button><button id="ae"><b>📍</b>Encontros</button><button id="aev"><b>🗓️</b>Corridas do mês</button><button id="ad"><b>⚡</b>Desafiar amigo</button></div>' +
        avisoGps();
      U.$('#ah').onclick = function () { irPara(telaHistorico); }; U.$('#ae').onclick = function () { if (window.telaEncontros) irPara(telaEncontros); };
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
  function iniciar() {
    if (!WP.exigir('gravar', 'Gravar corridas')) return;
    if (window.Nativo && Nativo.gps.disponivel()) { if (K.preparando) return; K.preparando = true; Nativo.prepararGps().then(function (ok) { K.preparando = false; if (ok) contagem(); }, function () { K.preparando = false; }); return; }
    if (!navigator.geolocation) return aviso('Este navegador não tem GPS/localização.');
    contagem();
  }
  function contagem() {
    if (K.ativa()) return;
    K.st = Geo.novo(); var n = 3, c = document.createElement('div'); c.className = 'contagem'; c.textContent = n; document.body.appendChild(c);
    telaAcesa(true); gpsLigar();
    var iv = setInterval(function () { n--; if (n > 0) { c.textContent = n; return; } clearInterval(iv); c.remove(); Geo.iniciar(K.st, Date.now()); nativoSync(); salvarLocal(true); botoes(); atualizar(); S.tab === 'correr' && U.$$('.tabs .correr').forEach(function (b) { b.classList.add('rodando'); }); try { navigator.vibrate && navigator.vibrate(200); } catch (e) {} }, 1000);
  }
  /* ---------- fim: salva sozinho (aparelho + fila), recorde, resumo ---------- */
  function melhores() { try { return JSON.parse(SafeLS.getItem('wp-best-' + WP.uid()) || '{}'); } catch (e) { return {}; } }
  K.atualizarMelhores = function (runs) {
    var b = {}; (runs || []).forEach(function (r) { if (r.valido === false) return; Object.keys(r.marcas || {}).forEach(function (d) { if (!/^\d+$/.test(d)) return; var v = r.marcas[d]; if (!b[d] || v < b[d]) b[d] = v; }); });
    SafeLS.setItem('wp-best-' + WP.uid(), JSON.stringify(b)); return b;
  };
  function finalizar(auto) {
    var st = K.st; if (!st) return;
    if (K.nat && !K.finalizando) { K.finalizando = true; try { puxarNativo(); } finally { K.finalizando = false; } if (K.st !== st) return; }
    var rec = Geo.finalizar(st, Date.now());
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
    if (duel) duelo.aguardando(duel);
  }
  function telaResumo(rec, recorde) {
    casca('Resumo', '<div class="card"><div class="mu sm">' + U.dataHora(rec.started_at) + ' · ' + (WP.online() ? '✅ salva' : '⏳ salva no aparelho, envia quando a internet voltar') + '</div>' +
      '<div class="kpis" style="margin-top:10px"><div><b class="neon">' + Geo.fmtKm(rec.dist_m) + '</b><span>km</span></div><div><b>' + Geo.fmtTempo(rec.dur_s) + '</b><span>tempo</span></div><div><b>' + Geo.fmtPace(rec.pace_s_km) + '</b><span>pace /km</span></div></div>' +
      (recorde ? '<div class="selo" style="margin:12px 0 0">🏆 Novo recorde! ' + U.esc(recordeTxt(recorde)) + '</div>' : '') + '</div>' +
      '<div class="mapa peq" id="smapa"></div><div class="row" style="margin-top:12px"><button class="b" id="spost" style="margin:0">📰 Postar no feed</button><button class="b neo" id="sshr" style="margin:0">↗️ Compartilhar</button></div>' +
      '<div class="card" style="margin-top:12px"><h3>Parciais</h3>' + tabelaParciais(rec.splits, rec) + '</div><button class="b b2" id="shist">📈 Histórico e recordes</button>', { voltar: false });
    var m = K.mapa(U.$('#smapa')); if (m) K.desenhar(m, rec.track);
    U.$('#spost').onclick = function () { postarCorrida(rec, recorde); };
    U.$('#sshr').onclick = function () { compartilharCorrida(rec, recorde); };
    U.$('#shist').onclick = function () { irPara(telaHistorico); };
    if (recorde) setTimeout(function () {
      WP.trofeu('Você bateu seu recorde!', '<b>' + U.esc(Geo.NOMES[recorde.dist] || recorde.dist + ' m') + '</b> em <b>' + Geo.fmtTempo(recorde.agora) + '</b><br>Você baixou <b class="neon">' + (recorde.antes - recorde.agora) + ' s</b> (antes ' + Geo.fmtTempo(recorde.antes) + ')',
        [['ok', '📰 Postar no feed'], ['grupo', '👥 Postar num grupo'], ['x', 'Agora não']]).then(function (t) { if (t === 'ok') postarCorrida(rec, recorde); else if (t === 'grupo') postarCorrida(rec, recorde, true); });
    }, 400);
  }
  function tabelaParciais(sp, rec) {
    sp = sp || []; if (!sp.length) return '<p class="mu sm">Menos de 1 km: sem parciais.</p>';
    var mx = Math.max.apply(null, sp.map(function (x) { return x.s; })), mn = Math.min.apply(null, sp.map(function (x) { return x.s; }));
    var rows = sp.map(function (x) { return '<tr><td>' + x.km + '</td><td>' + Geo.fmtPace(x.s) + (x.s === mn && sp.length > 1 ? ' ⚡' : '') + '</td><td style="width:45%"><div class="bar" style="width:' + Math.round(30 + 70 * (mn / x.s)) + '%"></div></td></tr>'; }).join('');
    var resto = rec && rec.dist_m % 1000 > 50 ? '<tr><td class="mu">+' + Math.round(rec.dist_m % 1000) + ' m</td><td colspan="2" class="mu">' + Geo.fmtTempo(rec.dur_s - (sp[sp.length - 1] || {}).acum) + '</td></tr>' : '';
    return '<table class="splits"><tr><th>Km</th><th>Pace</th><th></th></tr>' + rows + resto + '</table>';
  }
  window.tabelaParciais = tabelaParciais;
  function recTxtCurto(recorde) { return recorde ? 'Novo recorde ' + (Geo.NOMES[recorde.dist] || '') + ' (−' + (recorde.antes - recorde.agora) + ' s)' : null; }
  /* POSTAR: estilo Mapa (cartão) ou Selfie (foto + números, 3 layouts). A imagem final vai para o feed e serve para compartilhar. */
  function postarCorrida(rec, recorde, grupo) {
    if (!WP.exigir('postar', 'Postar')) return;
    var estilo = 'mapa', layout = 'faixa', foto = null, arte = null;
    var m = modal('<div class="estilos"><button class="on" data-es="mapa"><b>🗺️</b>Mapa</button><button data-es="selfie"><b>🤳</b>Selfie</button></div>' +
      '<div id="self" hidden><div class="row" style="margin-top:10px"><button class="s" id="scam">📸 Câmera (selfie)</button><button class="s" id="sgal">🖼️ Galeria</button></div><div class="lay" id="slay">' + Arte.LAYOUTS.map(function (l, i) { return '<button class="s' + (i ? '' : ' p') + '" data-lay="' + l[0] + '">' + l[1] + '</button>'; }).join('') + '</div></div>' +
      '<canvas class="prev-arte" id="sprev" width="1080" height="1350"></canvas>' +
      '<label>Legenda</label><textarea id="sleg" maxlength="2000" placeholder="Como foi? Marque com @ quem correu junto"></textarea>' +
      '<label>Onde postar</label><select id="sdest"><option value="">📰 Feed (todos)</option><option value="seg">👥 Feed (só seguidores)</option></select>' +
      '<label>Mapa da corrida para quem vê</label><select id="smp"><option value="cortado">Sem início/fim (esconde 200 m) — recomendado</option><option value="completo">Trajeto completo</option><option value="oculto">Sem mapa (só números)</option></select>' +
      '<button class="b" id="spub">Publicar</button><button class="b neo" id="sshr2">↗️ Compartilhar esta imagem</button>', { titulo: 'Postar corrida' });
    ligarMencao(U.$('#sleg', m.el));
    if (WP.online()) sb.from('grupo_membros').select('grupo_id,grupos(id,nome)').eq('user_id', WP.uid()).eq('status', 'ativo').then(function (r) {
      (r.data || []).forEach(function (g) { if (g.grupos) U.$('#sdest', m.el).insertAdjacentHTML('beforeend', '<option value="g:' + g.grupos.id + '">👥 Grupo: ' + U.esc(g.grupos.nome) + '</option>'); });
      if (grupo && r.data && r.data.length) U.$('#sdest', m.el).value = 'g:' + r.data[0].grupos.id;
    });
    function trajeto() { var v = U.$('#smp', m.el).value; return v === 'oculto' ? [] : v === 'completo' ? rec.track : Geo.recortar(rec.track, 200); }
    function gerar() {
      var cv = U.$('#sprev', m.el);
      var p = estilo === 'mapa' ? Arte.cartaoMapa(rec, { recorde: recTxtCurto(recorde), trajeto: trajeto() }) : foto ? Arte.selfie(foto, rec, layout, { recorde: recTxtCurto(recorde), trajeto: trajeto() }) : null;
      if (!p) { arte = null; var g0 = cv.getContext('2d'); g0.fillStyle = '#1b1e21'; g0.fillRect(0, 0, cv.width, cv.height); g0.fillStyle = '#9aa3ab'; g0.font = '600 44px system-ui,sans-serif'; g0.textAlign = 'center'; g0.fillText('Tire ou escolha a selfie', cv.width / 2, cv.height / 2); return; }
      cv.dataset.pronto = '';
      return p.then(function (c) { arte = c; cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv.dataset.pronto = '1'; });
    }
    U.$$('[data-es]', m.el).forEach(function (b) { b.onclick = function () { estilo = b.dataset.es; U.$$('[data-es]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); U.$('#self', m.el).hidden = estilo !== 'selfie'; gerar(); }; });
    U.$$('[data-lay]', m.el).forEach(function (b) { b.onclick = function () { layout = b.dataset.lay; U.$$('[data-lay]', m.el).forEach(function (x) { x.classList.toggle('p', x === b); }); gerar(); }; });
    U.$('#smp', m.el).onchange = gerar;
    function pegar(camera) {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (camera) i.setAttribute('capture', 'user'); i.style.display = 'none'; document.body.appendChild(i);
      i.onchange = function () {
        var f = i.files && i.files[0]; i.remove(); if (!f) return;
        WP.arquivoImg(f).then(function (img) { return WP.redimensionar(img, 1600, 0.9).then(function (b) { return WP.liberarMidia(b, false).then(function (ok) { if (!ok) return; return WP.carregarImg(URL.createObjectURL(b)).then(function (im) { foto = im; return gerar(); }); }); }); }).catch(function (e) { aviso(WP.erro(e)); });
      };
      i.click();
    }
    U.$('#scam', m.el).onclick = function () { pegar(true); }; U.$('#sgal', m.el).onclick = function () { pegar(false); };
    gerar();
    U.$('#sshr2', m.el).onclick = function () { if (!arte) return aviso(estilo === 'selfie' ? 'Tire ou escolha a selfie primeiro.' : 'Gerando a imagem…'); Arte.blob(arte).then(function (b) { Arte.compartilhar(b, 'Corri ' + Geo.fmtKm(rec.dist_m) + ' km no We Pace 🏃'); }); };
    U.$('#spub', m.el).onclick = function () {
      if (!arte) return aviso(estilo === 'selfie' ? 'Tire ou escolha a selfie primeiro.' : 'Gerando a imagem, aguarde.');
      var dest = U.$('#sdest', m.el).value, mapaPriv = U.$('#smp', m.el).value;
      Arte.blob(arte, 'image/jpeg', 0.9).then(function (b) {
        return Arte.blob(arte, 'image/jpeg', 0.6).then(function (th) {
          var dados = { texto: U.$('#sleg', m.el).value.trim() || null, visibilidade: dest === 'seg' ? 'seguidores' : 'todos', grupo_id: /^g:/.test(dest) ? dest.slice(2) : null, run_client: rec.client_id, estilo: estilo, midia_tipo: 'foto' };
          rec.mapa = mapaPriv;
          var fim = function (msg) { m.fechar(); toast(msg); S.feedAba = 'todos'; S.pilha = []; abrirAba(dados.grupo_id ? 'grupos' : 'feed'); };
          if (!WP.online()) return WP.enfileirar('post', dados, { midia: b }).then(function () { fim('Sem internet: a postagem vai na fila e é enviada sozinha depois.'); });
          carregando(true, 'Publicando…');
          return WP.sincronizar().then(function () { return WP.runIdPorClient(rec.client_id); }).then(function (rid) {
            if (rid && mapaPriv !== 'cortado') sb.from('runs').update({ mapa: mapaPriv }).eq('id', rid);
            return WP.enviarPost(dados, { midia: b });
          }).then(function () { carregando(false); fim('Publicado!'); }, function (e) { carregando(false); if (/internet|enviada/.test(WP.erro(e))) return WP.enfileirar('post', dados, { midia: b }).then(function () { fim('Postagem na fila (envia quando a internet voltar).'); }); aviso(WP.erro(e)); });
        });
      });
    };
  }
  K.postarCorrida = postarCorrida;
  function compartilharCorrida(rec, recorde) {
    carregando(true, 'Gerando imagem…');
    Arte.cartaoMapa(rec, { recorde: recTxtCurto(recorde) }).then(Arte.blob).then(function (b) { carregando(false); Arte.compartilhar(b, 'Corri ' + Geo.fmtKm(rec.dist_m) + ' km em ' + Geo.fmtTempo(rec.dur_s) + ' no We Pace 🏃'); }, function (e) { carregando(false); aviso(WP.erro(e)); });
  }
  /* ---------- HISTÓRICO, TOTAIS, RECORDES, EVOLUÇÃO ---------- */
  function minhasCorridas() {
    var loc = WP.idb.all('runs').then(function (l) { return l.filter(function (r) { return r.user === WP.uid() || !r.user; }); }).catch(function () { return []; });
    var srv = WP.online() ? sb.from('runs').select('id,client_id,started_at,dur_s,dist_m,pace_s_km,marcas,valido,invalido_motivo,titulo,mapa,visibilidade').order('started_at', { ascending: false }).limit(1000).then(function (r) { return r.data || []; }, function () { return null; }) : Promise.resolve(null);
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
      (r.valido === false ? '<p class="sm" style="color:var(--warn)">⚠️ ' + U.esc(r.invalido_motivo || 'Inválida para competições') + '</p>' : '') + '</div><div class="mapa peq" id="rm"></div><div id="rdet"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    var full = r.track ? Promise.resolve(r) : sb.from('runs').select('*').eq('id', r.id).single().then(function (x) { return x.data || r; });
    full.then(function (f) {
      var m = K.mapa(U.$('#rm')); if (m && f.track) K.desenhar(m, f.track);
      var rec = f.marcas && f.marcas.recorde;
      (U.$('#rdet') || {}).innerHTML = '<div class="row" style="margin-top:12px"><button class="b" id="rp" style="margin:0">📰 Postar</button><button class="b neo" id="rs" style="margin:0">↗️ Compartilhar</button></div>' +
        '<div class="card" style="margin-top:12px"><h3>Parciais</h3>' + tabelaParciais(f.splits, f) + '</div>' +
        (f.id ? '<div class="card"><label style="margin-top:0">Quem vê esta corrida (sem post)</label><select id="rvis"><option value="seguidores">Seguidores (resumo)</option><option value="publico">Todos</option><option value="privado">Só eu</option></select><label>Mapa para os outros</label><select id="rmp"><option value="cortado">Sem início/fim (200 m)</option><option value="completo">Completo</option><option value="oculto">Sem mapa</option></select><button class="b b3" id="rdel">Apagar corrida</button></div>' : '');
      U.$('#rp').onclick = function () { postarCorrida(f, rec); }; U.$('#rs').onclick = function () { compartilharCorrida(f, rec); };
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
        (f.recorde ? '<div class="selo" style="margin:10px 0 0">🏆 ' + U.esc(recordeTxt(f.recorde)) + '</div>' : '') + '</div>' +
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
  K._ponto = function (lat, lng, acc, ts) { if (!K.st) return null; var r = Geo.ponto(K.st, { lat: lat, lng: lng, acc: acc || 5, ts: ts || Date.now() }, ts || Date.now()); if (r === 'ok') { desenharTrajeto(); salvarLocal(true); if (K.duelo) duelo.progresso(); if (K.st.alvo && K.st.dist >= K.st.alvo) finalizar(true); } atualizar(); return r; };
  K._estado = function () { return K.st; };
  return K;
})();
