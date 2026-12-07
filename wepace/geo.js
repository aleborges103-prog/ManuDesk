/* We Pace — cálculo da corrida (sem tela): filtro de GPS, distância, tempo em movimento, pace, parciais por km, melhores marcas.
   Roda igual no navegador e no Node (testes). Ponto do trajeto: [lat, lng, t, acc] (t = segundos desde a largada, relógio de parede). */
(function (G) {
  'use strict';
  var R = 6371008.8, rad = Math.PI / 180;
  function hav(a, b, c, d) {
    var x = Math.sin((c - a) * rad / 2), y = Math.sin((d - b) * rad / 2);
    return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * rad) * Math.cos(c * rad) * y * y));
  }
  var CFG = { accMax: 25, vMax: 9, minPasso: 2.5, saltoReset: 6 };
  function fmtTempo(s) {
    s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + x).slice(-2);
  }
  function fmtPace(sKm) { if (!sKm || !isFinite(sKm) || sKm > 3599) return '--:--'; sKm = Math.round(sKm); return Math.floor(sKm / 60) + ':' + ('0' + sKm % 60).slice(-2); }
  function fmtKm(m, casas) { return (m / 1000).toFixed(casas == null ? 2 : casas).replace('.', ','); }

  /* Gravador. estado serializável (salvo no aparelho a cada ponto para recuperar se o app fechar). */
  function novo(opts) {
    opts = opts || {};
    return { v: 1, id: opts.id || ('r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)), modo: opts.modo || 'livre', duelo: opts.duelo || null,
      status: 'pronto', ini: null, segs: [], dist: 0, movMs: 0, retomadaEm: null, ult: null, splits: [], rejeitados: 0, saltos: 0, ultAcc: null, alvo: opts.alvo || null };
  }
  function iniciar(st, agora) { st.status = 'correndo'; st.ini = agora; st.retomadaEm = agora; st.segs = [[]]; return st; }
  function pausar(st, agora) { if (st.status !== 'correndo') return st; st.movMs += agora - st.retomadaEm; st.retomadaEm = null; st.status = 'pausado'; st.ult = null; return st; }
  function retomar(st, agora) { if (st.status !== 'pausado') return st; st.status = 'correndo'; st.retomadaEm = agora; st.segs.push([]); return st; }
  function movS(st, agora) { return (st.movMs + (st.status === 'correndo' && st.retomadaEm ? agora - st.retomadaEm : 0)) / 1000; }
  /* p = {lat, lng, acc, ts(ms)}. Devolve 'ok' | 'precisao' | 'salto' | 'parado' | 'ignorado' */
  function ponto(st, p, agora) {
    if (st.status !== 'correndo') return 'ignorado';
    st.ultAcc = p.acc;
    if (p.acc != null && p.acc > CFG.accMax) { st.rejeitados++; return 'precisao'; }
    var seg = st.segs[st.segs.length - 1], t = Math.round((p.ts - st.ini) / 100) / 10;
    var pt = [Math.round(p.lat * 1e6) / 1e6, Math.round(p.lng * 1e6) / 1e6, t, Math.round(p.acc || 0)];
    if (!st.ult) { seg.push(pt); st.ult = { lat: p.lat, lng: p.lng, ts: p.ts }; st._movUlt = movS(st, p.ts); return 'ok'; }
    var d = hav(st.ult.lat, st.ult.lng, p.lat, p.lng), dt = (p.ts - st.ult.ts) / 1000;
    if (dt <= 0) return 'ignorado';
    if (d / dt > CFG.vMax && d > 15) {
      st.saltos++; st.rejeitados++;
      if (st.saltos >= CFG.saltoReset) { st.saltos = 0; st.segs.push([pt]); st.ult = { lat: p.lat, lng: p.lng, ts: p.ts }; }   /* GPS "pulou" de vez: recomeça daqui sem somar */
      return 'salto';
    }
    st.saltos = 0;
    if (d < Math.max(CFG.minPasso, (p.acc || 0) * 0.25)) return 'parado';
    var antes = st.dist; st.dist += d;
    var mov = movS(st, p.ts);
    var km = Math.floor(antes / 1000) + 1, m0 = st._movUlt != null ? st._movUlt : mov;
    while (st.dist >= km * 1000) {   /* interpola o tempo exato de cada km */
      var f = (km * 1000 - antes) / d, ultMov = st.splits.length ? st.splits[st.splits.length - 1] : 0;
      st.splits.push(Math.round(Math.max(m0 + f * (mov - m0), ultMov) * 10) / 10); km++;
    }
    st._movUlt = mov;
    seg.push(pt); st.ult = { lat: p.lat, lng: p.lng, ts: p.ts };
    return 'ok';
  }
  /* pace atual: últimos ~30 s / 120 m do segmento atual */
  function paceAtual(st) {
    var seg = st.segs[st.segs.length - 1]; if (!seg || seg.length < 2) return null;
    var d = 0, i = seg.length - 1, tEnd = seg[i][2];
    while (i > 0) {
      d += hav(seg[i - 1][0], seg[i - 1][1], seg[i][0], seg[i][1]); i--;
      if (tEnd - seg[i][2] >= 30 && d >= 60) break;
    }
    var dt = tEnd - seg[i][2]; if (d < 20 || dt <= 0) return null;
    return dt / (d / 1000);
  }
  function parciais(st) {   /* [{km, s (tempo daquele km), acum}] */
    var out = [], prev = 0;
    st.splits.forEach(function (t, i) { out.push({ km: i + 1, s: Math.round(t - prev), acum: t }); prev = t; });
    return out;
  }
  /* melhores marcas dentro de UMA corrida (janela contínua, tempo em movimento): {1000: s, 5000: s, ...} */
  var DISTS = [1000, 5000, 10000, 21097, 42195];
  function marcas(track) {
    var cd = [0], ct = [0], pts = [];
    (track || []).forEach(function (seg, si) {
      seg.forEach(function (p, j) {
        if (pts.length) {
          var q = pts[pts.length - 1];
          var d = j === 0 ? 0 : hav(q[0], q[1], p[0], p[1]), t = j === 0 ? 0 : Math.max(0, p[2] - q[2]);
          cd.push(cd[cd.length - 1] + d); ct.push(ct[ct.length - 1] + t);
        }
        pts.push(p);
      });
    });
    var out = {}, n = cd.length;
    DISTS.forEach(function (D0) {
      var D = D0;
      if (cd[n - 1] < D0) { if (cd[n - 1] >= D0 * 0.99) D = cd[n - 1] - 0.001; else return; }   /* GPS marcou 4,96 km numa corrida de 5 km: tolerância de 1% */
      var best = Infinity, i = 0;
      for (var j = 1; j < n; j++) {
        while (i < j && cd[j] - cd[i + 1] >= D) i++;
        if (cd[j] - cd[i] >= D) {
          /* interpola o início exato para a janela ter D metros */
          var excesso = cd[j] - cd[i] - D, segD = cd[i + 1] - cd[i], f = segD > 0 ? excesso / segD : 0;
          var t = ct[j] - (ct[i] + f * (ct[i + 1] - ct[i]));
          if (t < best) best = t;
        }
      }
      if (isFinite(best)) out[D0] = Math.round(best * D0 / D);
    });
    return out;
  }
  function distTrack(track) {
    var d = 0; (track || []).forEach(function (s) { for (var i = 1; i < s.length; i++) d += hav(s[i - 1][0], s[i - 1][1], s[i][0], s[i][1]); }); return d;
  }
  /* recorta os primeiros/últimos m metros (mesma regra do servidor, para a imagem de compartilhar) */
  function recortar(track, m) {
    m = m == null ? 200 : m; var tot = distTrack(track); if (tot < 2 * m + 100) return [];
    var out = [], cum = 0;
    track.forEach(function (s) {
      var cur = [];
      for (var i = 0; i < s.length; i++) { if (i) cum += hav(s[i - 1][0], s[i - 1][1], s[i][0], s[i][1]); if (cum >= m && cum <= tot - m) cur.push(s[i]); }
      if (cur.length > 1) out.push(cur);
    });
    return out;
  }
  /* fecha a corrida e devolve o registro para salvar */
  function finalizar(st, agora) {
    if (st.status === 'correndo') pausar(st, agora);
    st.status = 'fim';
    var track = st.segs.filter(function (s) { return s.length; });
    var dur = Math.round(st.movMs / 1000);
    return { client_id: st.id, started_at: new Date(st.ini).toISOString(), ended_at: new Date(agora).toISOString(), dur_s: dur,
      total_s: Math.round((agora - st.ini) / 1000), dist_m: Math.round(st.dist * 10) / 10,
      pace_s_km: st.dist > 0 ? Math.round(dur / (st.dist / 1000)) : null, splits: parciais(st), track: track, marcas: marcas(track) };
  }
  G.Geo = { hav: hav, CFG: CFG, novo: novo, iniciar: iniciar, pausar: pausar, retomar: retomar, ponto: ponto, movS: movS, paceAtual: paceAtual, parciais: parciais,
    marcas: marcas, finalizar: finalizar, recortar: recortar, distTrack: distTrack, fmtTempo: fmtTempo, fmtPace: fmtPace, fmtKm: fmtKm, DISTS: DISTS,
    NOMES: { 1000: '1 km', 5000: '5 km', 10000: '10 km', 21097: 'Meia (21 km)', 42195: 'Maratona' } };
})(typeof window !== 'undefined' ? window : global);
