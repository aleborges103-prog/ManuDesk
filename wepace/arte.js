/* We Pace — imagens da corrida (PNG para o feed e para compartilhar no Instagram/Facebook/WhatsApp):
   estilo MAPA (mapa escuro + trajeto + números) e estilo SELFIE (foto + números por cima, 3 layouts).
   O trajeto da imagem usa o recorte de privacidade (sem os primeiros/últimos 200 m) por padrão. */
var Arte = (function () {
  'use strict';
  var A = {}, W = 1080, H = 1350, LAR = '#ff6a1a', NEON = '#b8f74a';
  var logoP = null;
  function logo() { if (!logoP) logoP = WP.carregarImg('icon-192.png').catch(function () { return null; }); return logoP; }
  function pts(track) { var o = []; (track || []).forEach(function (s) { s.forEach(function (p) { o.push(p); }); }); return o; }
  function merc(lat, lng, z) { var s = 256 * Math.pow(2, z), x = (lng + 180) / 360 * s, sl = Math.sin(lat * Math.PI / 180); return [x, (0.5 - Math.log((1 + sl) / (1 - sl)) / (4 * Math.PI)) * s]; }
  function fit(track, w, h, pad) {
    var p = pts(track); if (p.length < 2) return null;
    for (var z = 18; z >= 3; z--) {
      var mn = [1e12, 1e12], mx = [-1e12, -1e12];
      p.forEach(function (q) { var m = merc(q[0], q[1], z); mn[0] = Math.min(mn[0], m[0]); mn[1] = Math.min(mn[1], m[1]); mx[0] = Math.max(mx[0], m[0]); mx[1] = Math.max(mx[1], m[1]); });
      if (mx[0] - mn[0] <= w - 2 * pad && mx[1] - mn[1] <= h - 2 * pad) return { z: z, ox: (mn[0] + mx[0]) / 2 - w / 2, oy: (mn[1] + mx[1]) / 2 - h / 2 };
    }
    return null;
  }
  function tile(z, x, y) {
    var n = Math.pow(2, z); x = ((x % n) + n) % n;
    var url = WP_CFG.tiles.replace('{z}', z).replace('{x}', x).replace('{y}', y);
    return new Promise(function (res) { var i = new Image(); i.crossOrigin = 'anonymous'; var to = setTimeout(function () { res(null); }, 7000); i.onload = function () { clearTimeout(to); res(i); }; i.onerror = function () { clearTimeout(to); res(null); }; i.src = url; });
  }
  /* desenha mapa escuro + trajeto num retângulo (x,y,w,h) do contexto g */
  A.desenharMapa = function (g, track, x, y, w, h, opts) {
    opts = opts || {};
    var f = fit(track, w, h, opts.pad || 60);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = opts.fundo || '#1d2023'; g.fillRect(x, y, w, h);
    var p0 = Promise.resolve(0);
    if (f && opts.tiles !== false && WP.online()) {
      var t0x = Math.floor(f.ox / 256), t0y = Math.floor(f.oy / 256), t1x = Math.floor((f.ox + w) / 256), t1y = Math.floor((f.oy + h) / 256), jobs = [];
      for (var tx = t0x; tx <= t1x; tx++) for (var ty = t0y; ty <= t1y; ty++) (function (tx, ty) { jobs.push(tile(f.z, tx, ty).then(function (im) { return { im: im, tx: tx, ty: ty }; })); })(tx, ty);
      p0 = Promise.all(jobs).then(function (l) {
        var n = 0; l.forEach(function (o) { if (o.im) { g.drawImage(o.im, x + o.tx * 256 - f.ox, y + o.ty * 256 - f.oy); n++; } });
        if (n) {   /* deixa o mapa escuro (inverte e tira a cor), igual ao app */
          try {
            var d = g.getImageData(x, y, w, h), a = d.data;
            for (var i = 0; i < a.length; i += 4) { var l2 = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11); var v = 255 - l2; v = 18 + v * 0.62; a[i] = v * 0.95; a[i + 1] = v; a[i + 2] = v * 1.05; }
            g.putImageData(d, x, y);
          } catch (e) { n = 0; g.fillStyle = opts.fundo || '#1d2023'; g.fillRect(x, y, w, h); }   /* sem CORS: fica só o fundo */
        }
        return n;
      });
    }
    return p0.then(function (n) {
      if (!n) {   /* sem mapa (offline): grade discreta */
        g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2;
        for (var gx = x; gx < x + w; gx += 60) { g.beginPath(); g.moveTo(gx, y); g.lineTo(gx, y + h); g.stroke(); }
        for (var gy = y; gy < y + h; gy += 60) { g.beginPath(); g.moveTo(x, gy); g.lineTo(x + w, gy); g.stroke(); }
      }
      if (f) {
        g.lineJoin = 'round'; g.lineCap = 'round';
        [[opts.larg ? opts.larg + 10 : 18, 'rgba(255,106,26,.25)'], [opts.larg || 9, opts.cor || LAR]].forEach(function (st) {
          g.strokeStyle = st[1]; g.lineWidth = st[0];
          (track || []).forEach(function (s) { g.beginPath(); s.forEach(function (q, i) { var m = merc(q[0], q[1], f.z); var px = x + m[0] - f.ox, py = y + m[1] - f.oy; if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); });
        });
      }
      g.restore(); return { tiles: n, f: f };
    });
  };
  function txt(g, s, x, y, size, cor, peso, alinh) { g.font = (peso || 800) + ' ' + size + 'px system-ui,-apple-system,Roboto,"Segoe UI",sans-serif'; g.fillStyle = cor || '#fff'; g.textAlign = alinh || 'left'; g.fillText(s, x, y); }
  function dataTxt(iso) { var d = new Date(iso); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function marca(g, x, y, s, alinh) {
    return logo().then(function (im) {
      g.font = '800 ' + Math.round(s * 0.62) + 'px system-ui,-apple-system,Roboto,sans-serif';
      var w1 = g.measureText('We ').width, w2 = g.measureText('Pace').width, tot = s + 12 + w1 + w2, x0 = alinh === 'right' ? x - tot : alinh === 'center' ? x - tot / 2 : x;
      if (im) { g.save(); g.beginPath(); var r = s * 0.22; g.moveTo(x0 + r, y); g.arcTo(x0 + s, y, x0 + s, y + s, r); g.arcTo(x0 + s, y + s, x0, y + s, r); g.arcTo(x0, y + s, x0, y, r); g.arcTo(x0, y, x0 + s, y, r); g.clip(); g.drawImage(im, x0, y, s, s); g.restore(); }
      g.textAlign = 'left'; g.fillStyle = LAR; g.fillText('We ', x0 + s + 12, y + s * 0.74); g.fillStyle = NEON; g.fillText('Pace', x0 + s + 12 + w1, y + s * 0.74);
    });
  }
  function numeros(r) { return { km: Geo.fmtKm(r.dist_m), tempo: Geo.fmtTempo(r.dur_s), pace: Geo.fmtPace(r.pace_s_km), data: dataTxt(r.started_at) }; }
  /* ESTILO MAPA — 1080x1350 */
  A.cartaoMapa = function (r, opts) {
    opts = opts || {};
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), n = numeros(r);
    g.fillStyle = '#141618'; g.fillRect(0, 0, W, H);
    var tr = opts.trajeto || Geo.recortar(r.track, 200);
    return A.desenharMapa(g, tr.length ? tr : [], 40, 150, W - 80, 760, { pad: 90 }).then(function () {
      g.strokeStyle = '#2c3135'; g.lineWidth = 2; g.strokeRect(40, 150, W - 80, 760);
      if (!tr.length) { txt(g, 'Trajeto oculto (privacidade)', W / 2, 540, 34, '#7d868e', 600, 'center'); }
      return marca(g, 40, 42, 76);
    }).then(function () {
      txt(g, n.data, W - 40, 98, 32, '#9aa3ab', 500, 'right');
      txt(g, n.km, 40, 1080, 150, NEON); g.font = '800 150px system-ui,-apple-system,Roboto,sans-serif'; var wk = g.measureText(n.km).width; txt(g, 'km', 52 + wk, 1080, 52, NEON);
      txt(g, n.tempo, 40, 1190, 74, '#fff'); txt(g, 'tempo', 44, 1235, 28, '#9aa3ab', 500);
      txt(g, n.pace + ' /km', W - 40, 1190, 74, '#fff', 800, 'right'); txt(g, 'pace médio', W - 44, 1235, 28, '#9aa3ab', 500, 'right');
      if (opts.recorde) {
        g.fillStyle = 'rgba(255,207,74,.16)'; g.beginPath(); g.roundRect ? g.roundRect(40, 1268, W - 80, 62, 18) : g.rect(40, 1268, W - 80, 62); g.fill();
        txt(g, '🏆 ' + opts.recorde, W / 2, 1310, 32, '#ffcf4a', 700, 'center');
      }
      return c;
    });
  };
  /* ESTILO SELFIE — foto + números por cima. layout: 'faixa' | 'topo' | 'centro' */
  A.LAYOUTS = [['faixa', 'Faixa'], ['topo', 'Canto'], ['centro', 'Centro']];
  A.selfie = function (img, r, layout, opts) {
    opts = opts || {};
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), n = numeros(r);
    var iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height, k = Math.max(W / iw, H / ih);
    g.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    var tr = opts.trajeto || Geo.recortar(r.track, 200);
    function mini(x, y, w, h) {   /* mini-trajeto só em linha (sem mapa de fundo) */
      var f = fit(tr, w, h, 10); if (!f) return;
      g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.strokeStyle = LAR; g.lineWidth = 7;
      tr.forEach(function (s) { g.beginPath(); s.forEach(function (q, i) { var m = merc(q[0], q[1], f.z); var px = x + m[0] - f.ox, py = y + m[1] - f.oy; if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); });
      g.restore();
    }
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 14;
    var p;
    if (layout === 'topo') {
      var gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, 'rgba(0,0,0,.72)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.shadowBlur = 0; g.fillStyle = gr; g.fillRect(0, 0, W, 640); g.shadowBlur = 14;
      txt(g, n.km + ' km', 56, 190, 120, NEON); txt(g, n.tempo, 56, 300, 76, '#fff'); txt(g, n.pace + ' /km', 56, 395, 64, '#fff', 700); txt(g, n.data, 56, 455, 34, '#e6e6e6', 500);
      mini(W - 330, 70, 270, 270);
      p = marca(g, W - 56, H - 130, 76, 'right');
    } else if (layout === 'centro') {
      g.shadowBlur = 0; g.fillStyle = 'rgba(12,14,16,.62)'; g.beginPath(); g.roundRect ? g.roundRect(110, 360, W - 220, 600, 40) : g.rect(110, 360, W - 220, 600); g.fill();
      g.shadowBlur = 10; mini(W / 2 - 150, 390, 300, 220);
      txt(g, n.km + ' km', W / 2, 720, 118, NEON, 800, 'center'); txt(g, n.tempo + '  ·  ' + n.pace + '/km', W / 2, 820, 56, '#fff', 700, 'center'); txt(g, n.data, W / 2, 890, 34, '#cfd3d6', 500, 'center');
      p = marca(g, W / 2, H - 150, 80, 'center');
    } else {   /* faixa embaixo */
      var gr2 = g.createLinearGradient(0, H - 620, 0, H); gr2.addColorStop(0, 'rgba(0,0,0,0)'); gr2.addColorStop(0.45, 'rgba(0,0,0,.66)'); gr2.addColorStop(1, 'rgba(0,0,0,.88)'); g.shadowBlur = 0; g.fillStyle = gr2; g.fillRect(0, H - 620, W, 620); g.shadowBlur = 12;
      txt(g, n.km, 56, H - 230, 140, NEON); g.font = '800 140px system-ui,-apple-system,Roboto,sans-serif'; var wk = g.measureText(n.km).width; txt(g, 'km', 68 + wk, H - 230, 50, NEON);
      txt(g, n.tempo, 56, H - 140, 64, '#fff'); txt(g, n.pace + ' /km', 420, H - 140, 64, '#fff');
      txt(g, n.data, 56, H - 80, 32, '#d0d4d7', 500);
      mini(W - 300, H - 480, 240, 240);
      p = marca(g, W - 56, H - 125, 64, 'right');
    }
    return p.then(function () {
      if (opts.recorde) { g.shadowBlur = 8; txt(g, '🏆 ' + opts.recorde, W / 2, 70, 36, '#ffcf4a', 800, 'center'); }
      return c;
    });
  };
  /* 1.1 — TRAÇADO SOBRE A FOTO (estilo Strava): foto/selfie inteira + só a LINHA do percurso (sem mapa de fundo) + números + logo.
     A linha usa o trajeto escolhido em "Mapa para quem vê" (padrão: sem os primeiros/últimos 200 m). Só a forma: nenhuma coordenada vai na imagem. */
  A.tracado = function (img, r, opts) {
    opts = opts || {};
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), n = numeros(r);
    var iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height, k = Math.max(W / iw, H / ih);
    g.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    var gt = g.createLinearGradient(0, 0, 0, 260); gt.addColorStop(0, 'rgba(0,0,0,.55)'); gt.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gt; g.fillRect(0, 0, W, 260);
    var gb = g.createLinearGradient(0, H - 520, 0, H); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(0.5, 'rgba(0,0,0,.6)'); gb.addColorStop(1, 'rgba(0,0,0,.86)'); g.fillStyle = gb; g.fillRect(0, H - 520, W, 520);
    var tr = opts.trajeto || Geo.recortar(r.track, 200), bx = 90, by = 170, bw = W - 180, bh = 760, f = fit(tr, bw, bh, 20);
    if (f) {
      g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
      var desenha = function () { tr.forEach(function (s) { g.beginPath(); s.forEach(function (q, i) { var m = merc(q[0], q[1], f.z); var px = bx + m[0] - f.ox, py = by + m[1] - f.oy; if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); }); };
      g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 18; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 20; desenha();
      g.shadowBlur = 0; g.strokeStyle = LAR; g.lineWidth = 11; desenha();
      var p0 = tr[0][0], pl = tr[tr.length - 1][tr[tr.length - 1].length - 1];
      [[p0, NEON], [pl, LAR]].forEach(function (o) { var m = merc(o[0][0], o[0][1], f.z); g.beginPath(); g.arc(bx + m[0] - f.ox, by + m[1] - f.oy, 15, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(bx + m[0] - f.ox, by + m[1] - f.oy, 9, 0, 7); g.fillStyle = o[1]; g.fill(); });
      g.restore();
    }
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 12;
    var cols = [[n.km, 'km'], [n.tempo, 'tempo'], [n.pace, 'pace /km']];
    cols.forEach(function (cl, i) { var x = 56 + i * ((W - 112) / 3); txt(g, cl[0], x, H - 170, i ? 70 : 92, i ? '#fff' : NEON); txt(g, cl[1], x + 2, H - 122, 30, '#d6d9dc', 600); });
    txt(g, n.data, 56, H - 64, 30, '#c9cdd0', 500);
    return marca(g, 48, 48, 72).then(function () {
      if (opts.recorde) { g.shadowBlur = 8; txt(g, '🏆 ' + opts.recorde, W - 48, 100, 34, '#ffcf4a', 800, 'right'); }
      g.shadowBlur = 0; return c;
    });
  };
  /* 1.1 — VÍDEO DO PERCURSO (9:16, ~12 s): câmera de cima "desce" até o percurso, a linha se desenha do início ao fim com o marcador
     andando e os números subindo, e fecha com os números + logo. Gerado no aparelho (canvas + MediaRecorder). Mapa © OpenStreetMap. */
  var VW = 720, VH = 1280, VDUR = 12.5;
  function tilesEm(g, f, w, h) {   /* desenha os blocos do mapa (zoom f.z) num canvas w×h e deixa escuro; devolve nº de blocos */
    var t0x = Math.floor(f.ox / 256), t0y = Math.floor(f.oy / 256), t1x = Math.floor((f.ox + w) / 256), t1y = Math.floor((f.oy + h) / 256), jobs = [];
    g.fillStyle = '#1d2023'; g.fillRect(0, 0, w, h);
    if (!WP.online()) return Promise.resolve(0);
    for (var tx = t0x; tx <= t1x; tx++) for (var ty = t0y; ty <= t1y; ty++) (function (tx, ty) { jobs.push(tile(f.z, tx, ty).then(function (im) { return { im: im, tx: tx, ty: ty }; })); })(tx, ty);
    return Promise.all(jobs).then(function (l) {
      var n = 0; l.forEach(function (o) { if (o.im) { g.drawImage(o.im, o.tx * 256 - f.ox, o.ty * 256 - f.oy); n++; } });
      if (n) try { var d = g.getImageData(0, 0, w, h), a = d.data; for (var i = 0; i < a.length; i += 4) { var v = 255 - (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11); v = 18 + v * 0.62; a[i] = v * 0.95; a[i + 1] = v; a[i + 2] = v * 1.05; } g.putImageData(d, 0, 0); } catch (e) { n = 0; g.fillStyle = '#1d2023'; g.fillRect(0, 0, w, h); }
      if (!n) { g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; for (var x = 0; x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (var y = 0; y < h; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
      return n;
    });
  }
  A.videoPrep = function (r, opts) {
    opts = opts || {};
    var tr = opts.trajeto || Geo.recortar(r.track, 200), n = numeros(r), pts = [], cum = [0];
    tr.forEach(function (s, si) { s.forEach(function (q, i) { if (pts.length) cum.push(cum[cum.length - 1] + (i ? Geo.hav(pts[pts.length - 1][0], pts[pts.length - 1][1], q[0], q[1]) : 0)); pts.push([q[0], q[1], si, i]); }); });
    var tot = cum[cum.length - 1] || 0, MW = VW, MH = VH, f = pts.length > 1 ? fit(tr, MW - 140, MH - 640, 10) : null;
    var det = document.createElement('canvas'); det.width = MW; det.height = MH;
    var lar = document.createElement('canvas'); lar.width = MW; lar.height = MH;
    var Z = 3, prep;
    if (f) {
      f = { z: f.z, ox: f.ox - 70, oy: f.oy - 330 };   /* percurso na faixa do meio (espaço para os números em cima e embaixo) */
      var cx = f.ox + MW / 2, cy = f.oy + MH / 2, k = Math.pow(2, Z), fl = { z: Math.max(1, f.z - Z), ox: cx / k - MW / 2, oy: cy / k - MH / 2 };
      prep = Promise.all([tilesEm(det.getContext('2d'), f, MW, MH), tilesEm(lar.getContext('2d'), fl, MW, MH)]);
    } else prep = Promise.resolve([0, 0]);
    var xy = f ? pts.map(function (q) { var m = merc(q[0], q[1], f.z); return [m[0] - f.ox, m[1] - f.oy, q[2], q[3]]; }) : [];
    return Promise.all([prep, logo()]).then(function (x) {
      var lg = x[1], tiles = x[0][0];
      function ease(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
      function marcaV(g, x0, y0, s, a) {
        g.save(); g.globalAlpha = a;
        if (lg) { g.save(); g.beginPath(); g.arc(x0 + s / 2, y0 + s / 2, s / 2, 0, 7); g.clip(); g.drawImage(lg, x0, y0, s, s); g.restore(); }
        g.font = '800 ' + Math.round(s * 0.6) + 'px system-ui,-apple-system,Roboto,sans-serif'; g.textAlign = 'left'; var w1 = g.measureText('We ').width;
        g.fillStyle = LAR; g.fillText('We ', x0 + s + 10, y0 + s * 0.74); g.fillStyle = NEON; g.fillText('Pace', x0 + s + 10 + w1, y0 + s * 0.74); g.restore();
      }
      function linha(g, u) {
        if (xy.length < 2) return null;
        var alvo = u * tot, head = null;
        g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
        [[16, 'rgba(255,106,26,.28)'], [8, LAR]].forEach(function (sty) {
          g.strokeStyle = sty[1]; g.lineWidth = sty[0]; g.beginPath(); var seg = -1;
          for (var i = 0; i < xy.length; i++) {
            if (cum[i] > alvo) { if (i && xy[i][2] === seg) { var f0 = (alvo - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); head = [xy[i - 1][0] + f0 * (xy[i][0] - xy[i - 1][0]), xy[i - 1][1] + f0 * (xy[i][1] - xy[i - 1][1])]; g.lineTo(head[0], head[1]); } break; }
            if (xy[i][2] !== seg) { seg = xy[i][2]; g.moveTo(xy[i][0], xy[i][1]); } else g.lineTo(xy[i][0], xy[i][1]);
            head = [xy[i][0], xy[i][1]];
          }
          g.stroke();
        });
        g.restore(); return head;
      }
      function numerosV(g, u, a) {
        g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 10;
        var d = Geo.fmtKm(r.dist_m * u), t = Geo.fmtTempo(r.dur_s * u);
        txt(g, d, 44, VH - 250, 112, NEON); g.font = '800 112px system-ui,-apple-system,Roboto,sans-serif'; txt(g, 'km', 54 + g.measureText(d).width, VH - 250, 40, NEON);
        txt(g, t, 44, VH - 160, 56, '#fff'); txt(g, 'tempo', 46, VH - 122, 24, '#b9bfc4', 600);
        txt(g, n.pace + ' /km', VW - 44, VH - 160, 56, '#fff', 800, 'right'); txt(g, 'pace médio', VW - 46, VH - 122, 24, '#b9bfc4', 600, 'right');
        g.restore();
      }
      function quadro(g, t) {
        g.fillStyle = '#121416'; g.fillRect(0, 0, VW, VH);
        var A1 = 2.5, A2 = 9.5;
        if (t < A1) {   /* câmera de cima descendo até o percurso */
          var u = ease(t / A1), s = Math.pow(2, Z * u);
          g.save(); g.translate(VW / 2, VH / 2); g.scale(s, s); g.drawImage(lar, -VW / 2, -VH / 2); g.restore();
          if (u > 0.6) { g.globalAlpha = (u - 0.6) / 0.4; g.drawImage(det, 0, 0); g.globalAlpha = 1; }
          txt(g, n.data, VW / 2, 200, 34, 'rgba(255,255,255,' + (1 - u) + ')', 600, 'center');
          marcaV(g, VW / 2 - 140, 90, 64, 1 - u * 0.4);
        } else {
          g.drawImage(det, 0, 0);
          var u2 = Math.min(1, (t - A1) / (A2 - A1)), head = linha(g, ease(u2));
          if (head && t < A2 + 0.2) { g.beginPath(); g.arc(head[0], head[1], 15, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(head[0], head[1], 9, 0, 7); g.fillStyle = NEON; g.fill(); }
          if (!xy.length) txt(g, 'Trajeto oculto (privacidade)', VW / 2, VH / 2, 32, '#7d868e', 600, 'center');
          var fim = t > A2 ? Math.min(1, (t - A2) / 0.8) : 0;
          var gb = g.createLinearGradient(0, VH - 420, 0, VH); gb.addColorStop(0, 'rgba(18,20,22,0)'); gb.addColorStop(0.45, 'rgba(18,20,22,.75)'); gb.addColorStop(1, 'rgba(18,20,22,.95)'); g.fillStyle = gb; g.fillRect(0, VH - 420, VW, 420);
          marcaV(g, 40, 50, 60, 1);
          txt(g, n.data, VW - 40, 92, 28, '#c9cdd0', 500, 'right');
          numerosV(g, ease(u2), 1);
          if (fim) {   /* fechamento: números finais + logo grande */
            g.fillStyle = 'rgba(12,14,16,' + 0.78 * fim + ')'; g.fillRect(0, 0, VW, VH);
            g.save(); g.globalAlpha = fim; marcaV(g, VW / 2 - 170, VH / 2 - 330, 110, 1);
            txt(g, n.km + ' km', VW / 2, VH / 2 - 60, 120, NEON, 800, 'center'); txt(g, n.tempo + '  ·  ' + n.pace + '/km', VW / 2, VH / 2 + 40, 48, '#fff', 700, 'center');
            if (opts.recorde) txt(g, '🏆 ' + opts.recorde, VW / 2, VH / 2 + 120, 30, '#ffcf4a', 800, 'center');
            txt(g, 'Corri no We Pace', VW / 2, VH / 2 + 200, 30, '#c9cdd0', 600, 'center'); g.restore();
          }
        }
        if (tiles || t < A1) txt(g, '© OpenStreetMap', VW - 14, VH - 14, 18, 'rgba(255,255,255,.55)', 500, 'right');
      }
      return { quadro: quadro, dur: VDUR, w: VW, h: VH, tiles: tiles, pontos: xy.length };
    });
  };
  A.videoTipo = function () {
    if (typeof MediaRecorder === 'undefined') return null;
    var l = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < l.length; i++) { try { if (MediaRecorder.isTypeSupported(l[i])) return l[i]; } catch (e) {} }
    return null;
  };
  /* grava o vídeo (tempo real, ~12,5 s). progresso(0..1). Devolve {blob, mime, ext, thumb} */
  A.video = function (r, opts, progresso) {
    var tipo = A.videoTipo(); if (!tipo || !HTMLCanvasElement.prototype.captureStream) return Promise.reject(new Error('Este navegador não grava vídeo (MediaRecorder). Use o Chrome/Android ou o Safari 14.5+.'));
    return A.videoPrep(r, opts).then(function (v) {
      var c = document.createElement('canvas'); c.width = v.w; c.height = v.h; var g = c.getContext('2d');
      v.quadro(g, 0);
      var st = c.captureStream(30), rec = new MediaRecorder(st, { mimeType: tipo, videoBitsPerSecond: 3500000 }), partes = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
      return new Promise(function (res, rej) {
        var t0 = performance.now(), iv;
        rec.onstop = function () {
          clearInterval(iv); var base = tipo.split(';')[0], blob = new Blob(partes, { type: base });
          v.quadro(g, v.dur); c.toBlob(function (th) { res({ blob: blob, mime: base, ext: /mp4/.test(base) ? 'mp4' : 'webm', thumb: th }); }, 'image/jpeg', 0.8);
        };
        rec.onerror = function (e) { clearInterval(iv); rej(e.error || new Error('Falha ao gravar o vídeo.')); };
        rec.start(500);
        iv = setInterval(function () {
          var t = (performance.now() - t0) / 1000; v.quadro(g, Math.min(t, v.dur));
          try { var tk = st.getVideoTracks()[0]; if (tk && tk.requestFrame) tk.requestFrame(); } catch (e) {}
          if (progresso) progresso(Math.min(1, t / v.dur));
          if (t >= v.dur + 0.4 && rec.state === 'recording') rec.stop();
        }, 33);
      });
    });
  };
  A.blob = function (c, tipo, q) { return new Promise(function (res) { c.toBlob(function (b) { res(b); }, tipo || 'image/png', q); }); };
  /* Compartilhar: Web Share com arquivo (Instagram/Facebook/WhatsApp aparecem na lista do sistema); senão baixa a imagem + copia o link */
  A.compartilhar = function (blob, texto, nome) {
    nome = nome || (/^video\//.test(blob.type) ? 'wepace-percurso.' + (/mp4/.test(blob.type) ? 'mp4' : 'webm') : 'wepace-corrida.png');
    var f = null; try { f = new File([blob], nome, { type: blob.type || 'image/png' }); } catch (e) {}
    var dados = { files: f ? [f] : [], title: 'We Pace', text: texto || '' };
    if (f && navigator.canShare && navigator.canShare({ files: [f] }) && navigator.share) {
      return navigator.share(dados).then(function () { return 'share'; }, function (e) { if (e && e.name === 'AbortError') return 'cancelado'; return A.baixar(blob, nome, texto); });
    }
    return A.baixar(blob, nome, texto);
  };
  A.baixar = function (blob, nome, texto) {
    if (window.Nativo && Nativo.tem && /^video\//.test(blob.type)) {   /* vídeo: APK 1.1 salva em Filmes › We Pace */
      if (!Nativo.N.salvarVideo) { aviso('Para salvar o vídeo no celular, atualize o app We Pace (Mais › Procurar atualização).'); return Promise.resolve('erro'); }
      return Nativo.b64(blob).then(function (b) { var ok = Nativo.N.salvarVideo(b, blob.type, nome); if (ok) toast('Vídeo salvo na galeria (Filmes › We Pace).'); else aviso('Não consegui salvar o vídeo na galeria.'); return ok ? 'salvo' : 'erro'; });
    }
    if (window.Nativo && Nativo.tem) {   /* APK: a WebView não baixa blob: -> salva direto na galeria (Imagens › We Pace) */
      return Nativo.salvarImagem(blob, nome).then(function (ok) { if (ok) toast('Imagem salva na galeria (Imagens › We Pace).'); else aviso('Não consegui salvar a imagem na galeria. Permita o acesso às fotos e tente de novo.'); return ok ? 'salvo' : 'erro'; });
    }
    var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
    var link = WP_CFG.curto;
    var m = modal('<p class="dlg-msg">A imagem foi baixada. Abra o Instagram, Facebook ou WhatsApp e escolha a imagem na galeria/arquivos.</p>' +
      '<div class="row"><button class="s" id="cpl">📋 Copiar texto + link</button><a class="s" style="text-align:center;padding:9px;border-radius:12px;background:#25d366;color:#fff;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent((texto || '') + ' ' + link) + '">WhatsApp</a></div><button class="b" data-fechar>OK</button>', { titulo: 'Compartilhar' });
    U.$('#cpl', m.el).onclick = function () { copiar((texto || '') + ' ' + link, 'Texto copiado!'); };
    return Promise.resolve('baixou');
  };
  return A;
})();
