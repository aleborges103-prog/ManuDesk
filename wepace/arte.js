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
  A.blob = function (c, tipo, q) { return new Promise(function (res) { c.toBlob(function (b) { res(b); }, tipo || 'image/png', q); }); };
  /* Compartilhar: Web Share com arquivo (Instagram/Facebook/WhatsApp aparecem na lista do sistema); senão baixa a imagem + copia o link */
  A.compartilhar = function (blob, texto, nome) {
    nome = nome || 'wepace-corrida.png';
    var f = null; try { f = new File([blob], nome, { type: blob.type || 'image/png' }); } catch (e) {}
    var dados = { files: f ? [f] : [], title: 'We Pace', text: texto || '' };
    if (f && navigator.canShare && navigator.canShare({ files: [f] }) && navigator.share) {
      return navigator.share(dados).then(function () { return 'share'; }, function (e) { if (e && e.name === 'AbortError') return 'cancelado'; return A.baixar(blob, nome, texto); });
    }
    return A.baixar(blob, nome, texto);
  };
  A.baixar = function (blob, nome, texto) {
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
