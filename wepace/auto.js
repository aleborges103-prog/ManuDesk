/* We Pace 1.1 — MODO AUTOMÁTICO (sem tela; roda igual no navegador, no Node e espelhado em Java no APK: apk/src/br/wepace/app/AutoMotor.java).
   Cada ponto do GPS (com a cadência de passos do sensor, quando houver) passa por aqui ANTES do Geo.ponto:
   - "aguardando movimento": só começa a cronometrar quando detecta movimento (velocidade >= 3 km/h ou cadência >= 60 passos/min por 2 s);
   - correndo x andando: cadência alta (>= cadCorr, padrão 140 ppm) OU velocidade >= vAndar (padrão 7 km/h) = correndo; com histerese
     (vira "correndo" depois de 4 s; volta a "andando" depois de 6 s abaixo de cadCorr-10 e vAndar-0,5);
   - pausa automática: parado (< 1,5 km/h e cadência < 30) por 5 s pausa no instante em que parou; retoma ao mover de novo (2 s) desde o início do movimento;
   - meta: ao atingir a distância, devolve o evento 'meta' com o horário EXATO do ponto (o app finaliza com esse horário).
   Velocidade = deslocamento em linha reta numa janela de ~8 s (menos sensível ao "tremor" do GPS parado). Tudo depende só dos pontos
   (horário de cada ponto), então pontos entregues em lote (APK com a tela apagada) dão o mesmo resultado. */
(function (G) {
  'use strict';
  var Geo = G.Geo;
  var PADRAO = { vAndar: 7, cadCorr: 140, voz: true, vibrar: true };
  var JAN = 8000, SPAN_MIN = 3000, BUF = 20000, T_INI = 2000, T_RET = 2000, T_PARA = 5000, T_CORRE = 4000, T_ANDA = 6000;
  function novo(meta, cfg) {
    cfg = Object.assign({}, PADRAO, cfg || {});
    return { meta: meta || null, cfg: cfg, fase: 'aguardando', classe: null, corrMs: 0, andMs: 0, ultTs: null, buf: [], cand: null, candC: null,
      cadMs: 0, cadSoma: 0, km: 0, metaTs: null, v: null, cad: null };
  }
  function vel(a, p) {   /* km/h pela janela */
    var o = null;
    for (var i = 0; i < a.buf.length; i++) { if (a.buf[i][3] >= p[3] - JAN) { o = a.buf[i]; break; } }
    if (!o || p[3] - o[3] < SPAN_MIN) return null;
    return Geo.hav(o[0], o[1], p[0], p[1]) / ((p[3] - o[3]) / 1000) * 3.6;
  }
  function conta(a, ts) {   /* tempo desde o último ponto vai para "correndo" ou "andando" */
    if (a.ultTs != null && ts > a.ultTs) {
      var dt = ts - a.ultTs;
      if (a.classe === 'correndo') a.corrMs += dt; else a.andMs += dt;
      if (a.cad != null && a.cad > 0) { a.cadMs += dt; a.cadSoma += a.cad * dt; }
    }
    a.ultTs = ts;
  }
  function geoPonto(st, q, evs) {
    var r = Geo.ponto(st, { lat: q[0], lng: q[1], acc: q[2], ts: q[3] }, q[3]);
    var a = st.auto;
    if (r === 'ok') {
      var km = Math.floor(st.dist / 1000);
      if (km > a.km) { a.km = km; evs.push({ tipo: 'km', km: km, ts: q[3] }); }
      if (a.meta && st.dist >= a.meta && a.metaTs == null) { a.metaTs = q[3]; evs.push({ tipo: 'meta', ts: q[3] }); }
    }
    return r;
  }
  /* p = {lat, lng, acc, ts, cad}. Devolve lista de eventos: inicio | pausa | retoma | classe | km | meta */
  function ponto(st, p) {
    var a = st.auto, evs = [];
    if (!a || st.status === 'fim' || a.metaTs != null || a.travado) return evs;
    if (p.acc != null && p.acc > Geo.CFG.accMax) { if (st.status === 'correndo') Geo.ponto(st, p, p.ts); return evs; }
    var q = [Math.round(p.lat * 1e7) / 1e7, Math.round(p.lng * 1e7) / 1e7, p.acc == null ? 0 : p.acc, p.ts, p.cad == null || p.cad < 0 ? null : p.cad];
    while (a.buf.length && a.buf[0][3] < q[3] - BUF) a.buf.shift();
    var v = vel(a, q), c = q[4];
    a.buf.push(q); a.v = v; a.cad = c;
    var movendo = (v != null && v >= 3) || (c != null && c >= 60);
    var parado = c != null ? c < 30 && (v == null || v < 4) : v != null && v < 1.5;
    /* com sensor de passos a cadência manda (velocidade só decide se for bem maior que o limite); sem sensor, só a velocidade */
    var querCorrer = c != null ? c >= a.cfg.cadCorr || (v != null && v >= a.cfg.vAndar + 2) : v != null && v >= a.cfg.vAndar;
    var querAndar = c != null ? c < a.cfg.cadCorr - 10 && (v == null || v < a.cfg.vAndar + 2) : v != null && v < a.cfg.vAndar - 0.5;
    function replay(desde) { a.buf.forEach(function (b) { if (b[3] >= desde && b[3] < q[3]) geoPonto(st, b, evs); }); }
    if (a.fase === 'aguardando' || a.fase === 'parado') {
      if (movendo) { if (!a.cand) a.cand = q[3]; } else a.cand = null;
      if (a.cand != null && q[3] - a.cand >= (a.fase === 'aguardando' ? T_INI : T_RET)) {
        var desde = a.cand; a.cand = null; a.candC = null;
        if (a.fase === 'aguardando') { Geo.iniciar(st, desde); a.classe = querCorrer ? 'correndo' : 'andando'; evs.push({ tipo: 'inicio', ts: desde }); }
        else { Geo.retomar(st, desde); evs.push({ tipo: 'retoma', ts: desde }); }
        a.fase = 'mov'; a.ultTs = desde;
        replay(desde);
        if (a.metaTs != null) return evs;
      } else return evs;
    }
    /* em movimento */
    conta(a, q[3]);
    geoPonto(st, q, evs);
    if (a.metaTs != null) return evs;
    if (parado) { if (a.candP == null) a.candP = q[3]; } else a.candP = null;
    if (a.candP != null && q[3] - a.candP >= T_PARA) {
      var t0 = a.candP;
      for (var i = a.buf.length - 2; i >= 0; i--) { if (Geo.hav(a.buf[i][0], a.buf[i][1], q[0], q[1]) > 4) break; if (a.buf[i][3] < t0) t0 = a.buf[i][3]; }   /* parou de fato aqui */
      var tira = q[3] - t0; a.candP = null;
      if (a.classe === 'correndo') a.corrMs = Math.max(0, a.corrMs - tira); else a.andMs = Math.max(0, a.andMs - tira);
      Geo.pausar(st, t0); a.fase = 'parado'; a.cand = null; a.ultTs = null; evs.push({ tipo: 'pausa', ts: t0 });
      return evs;
    }
    var alvo = a.classe === 'andando' ? (querCorrer ? 'correndo' : null) : (querAndar && !parado ? 'andando' : null);
    if (alvo) {
      if (!a.candC || a.candC[0] !== alvo) a.candC = [alvo, q[3]];
      if (q[3] - a.candC[1] >= (alvo === 'correndo' ? T_CORRE : T_ANDA)) {   /* troca valendo desde o início da mudança */
        var mv = q[3] - a.candC[1];
        if (alvo === 'correndo') { mv = Math.min(mv, a.andMs); a.andMs -= mv; a.corrMs += mv; } else { mv = Math.min(mv, a.corrMs); a.corrMs -= mv; a.andMs += mv; }
        a.classe = alvo; evs.push({ tipo: 'classe', classe: alvo, ts: a.candC[1] }); a.candC = null;
      }
    } else a.candC = null;
    return evs;
  }
  function resumo(st) {
    var a = st.auto; if (!a) return {};
    return { correndo_s: Math.round(a.corrMs / 1000), andando_s: Math.round(a.andMs / 1000), cadencia: a.cadMs > 30000 ? Math.round(a.cadSoma / a.cadMs) : null };
  }
  /* pausa/retomada pelo BOTÃO no automático: trava a retomada automática até tocar ▶ */
  function travar(st, ts) { var a = st.auto; a.travado = true; if (st.status === 'correndo') Geo.pausar(st, ts); a.cand = null; a.candP = null; a.candC = null; a.ultTs = null; }
  function destravar(st, ts) { var a = st.auto; if (!a.travado) return; a.travado = false; if (a.fase !== 'aguardando') { Geo.retomar(st, ts); a.fase = 'mov'; a.ultTs = ts; } }
  G.Auto = { novo: novo, ponto: ponto, resumo: resumo, travar: travar, destravar: destravar, PADRAO: PADRAO };
})(typeof window !== 'undefined' ? window : global);
/* cadência de passos no NAVEGADOR (DeviceMotionEvent; mesmo algoritmo do Passos.java). Para quando a tela apaga. */
(function (G) {
  'use strict';
  function Passos() { this.p = []; this.media = 9.81; this.suave = 9.81; this.acima = false; this.ult = 0; this.ativo = false; this.total = 0; }
  Passos.prototype.passo = function (ts) { if (ts - this.ult < 250) return; this.ult = ts; this.total++; this.p.push(ts); if (this.p.length > 64) this.p.shift(); };
  Passos.prototype.acel = function (x, y, z, ts) {
    var m = Math.sqrt(x * x + y * y + z * z); this.suave += 0.35 * (m - this.suave); this.media += 0.02 * (m - this.media);
    var d = this.suave - this.media;
    if (!this.acima && d > 1.3) { this.acima = true; this.passo(ts); } else if (this.acima && d < 0.3) this.acima = false;
  };
  Passos.prototype.cadencia = function (agora) {
    if (!this.ativo) return -1;
    var c = 0, ini = Infinity; this.p.forEach(function (t) { if (t > agora - 10000 && t <= agora) { c++; if (t < ini) ini = t; } });
    if (c < 3) return 0;
    var span = Math.max(agora - ini, 3000);
    return Math.round(c * 60000 / Math.max(span, Math.min(10000, agora - ini + 60000 / Math.max(c, 1))));
  };
  var P = new Passos(), ouv = null;
  P.ligar = function () {
    if (ouv || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return Promise.resolve(false);
    var pedir = typeof DeviceMotionEvent.requestPermission === 'function' ? DeviceMotionEvent.requestPermission().catch(function () { return 'denied'; }) : Promise.resolve('granted');
    return pedir.then(function (r) {
      if (r !== 'granted') return false;
      ouv = function (e) { var a = e.accelerationIncludingGravity; if (!a || a.x == null) return; P.ativo = true; P.acel(a.x, a.y, a.z, Date.now()); };
      window.addEventListener('devicemotion', ouv); return true;
    });
  };
  P.desligar = function () { if (ouv) window.removeEventListener('devicemotion', ouv); ouv = null; P.ativo = false; P.p = []; };
  G.Auto.Passos = Passos; G.Auto.passosWeb = P;
})(typeof window !== 'undefined' ? window : global);
