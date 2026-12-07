/* We Pace 1.1 — ABERTURA ANIMADA (início a frio, web e APK). Canvas com as camadas da logo oficial (casal, árvores, "We Pace"):
   o casal vem do fundo correndo na direção da tela, em câmera lenta, crescendo com o balanço da passada e rastro (motion blur),
   chega bem perto e "entra" na tela; um flash/zoom laranja revela o app (entrar/cadastro ou a tela inicial), que carrega por baixo.
   ~3 s (2,6 s no app Android, que já mostra o fundo escuro como splash). Tocar pula. Não repete na mesma sessão (voltar do segundo
   plano não recarrega a página). "Reduzir movimento": só a logo parada, 0,6 s. */
(function () {
  'use strict';
  var W = window, Dc = document;
  var apk = /WePaceAndroid/.test(navigator.userAgent || '');
  var jaViu = false; try { jaViu = sessionStorage.getItem('wp-abertura') === '1'; sessionStorage.setItem('wp-abertura', '1'); } catch (e) {}
  if (jaViu || /[?&]semabertura\b/.test(location.search) || W.__semAbertura || (navigator.webdriver && !W.__comAbertura))   /* testes automatizados: sem abertura (exceto o teste dela) */ { W.Abertura = { fim: Promise.resolve('pulada') }; return; }
  var reduzir = false; try { reduzir = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var DUR = reduzir ? 0.6 : apk ? 2.6 : 3.0;
  var ov = Dc.createElement('div'); ov.id = 'abertura';
  ov.setAttribute('aria-label', 'We Pace'); ov.setAttribute('role', 'img');
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#121416;touch-action:none;cursor:pointer;transition:opacity .28s';
  var cv = Dc.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block'; ov.appendChild(cv);
  (Dc.body || Dc.documentElement).appendChild(ov);
  var g = cv.getContext('2d'), dpr = Math.min(2, W.devicePixelRatio || 1), w, h;
  function tam() { w = W.innerWidth; h = W.innerHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  tam(); W.addEventListener('resize', tam);
  var img = {}, n = 0, prontas = new Promise(function (res) {
    ['casal', 'arv_esq', 'arv_dir', 'marca'].forEach(function (k) {
      var i = new Image(); i.onload = i.onerror = function () { if (++n === 4) res(); }; i.src = 'abertura/' + k + '.webp'; img[k] = i;
    });
    setTimeout(res, 1500);   /* rede lenta: não segura o app */
  });
  var fimRes, acabou = false; var fim = new Promise(function (r) { fimRes = r; });
  function sair(motivo) {
    if (acabou) return; acabou = true;
    ov.style.opacity = '0'; setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); W.removeEventListener('resize', tam); }, 300);
    fimRes(motivo);
  }
  ov.addEventListener('pointerdown', function () { sair('tocou'); });
  ov.addEventListener('click', function () { sair('tocou'); });
  function ok(i) { return i && i.complete && i.naturalWidth > 0; }
  function ease(u) { return u * u * (3 - 2 * u); }
  /* desenha o quadro t (s) */
  function quadro(t) {
    var u = Math.min(1, t / DUR);
    g.globalAlpha = 1; g.fillStyle = '#121416'; g.fillRect(0, 0, w, h);
    var cx = w / 2, hz = h * 0.42;   /* horizonte */
    /* brilho do fundo (laranja/verde) */
    var rg = g.createRadialGradient(cx, hz, 10, cx, hz, Math.max(w, h) * 0.75);
    rg.addColorStop(0, 'rgba(255,106,26,' + (0.18 + 0.12 * u) + ')'); rg.addColorStop(0.45, 'rgba(184,247,74,0.05)'); rg.addColorStop(1, 'rgba(18,20,22,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    if (reduzir) {
      if (ok(img.casal)) { var s0 = Math.min(w * 0.6 / img.casal.width, h * 0.5 / img.casal.height); g.drawImage(img.casal, cx - img.casal.width * s0 / 2, h * 0.2, img.casal.width * s0, img.casal.height * s0); }
      if (ok(img.marca)) { var m0 = Math.min(w * 0.7 / img.marca.width, 1.4); g.drawImage(img.marca, cx - img.marca.width * m0 / 2, h * 0.74, img.marca.width * m0, img.marca.height * m0); }
      return;
    }
    /* estrada em perspectiva: linhas laranja das bordas + tracejado do meio correndo para a câmera */
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,106,26,.75)'; g.lineWidth = 2.2;
    [-1, 1].forEach(function (sd) { g.beginPath(); g.moveTo(cx + sd * w * 0.05, hz); g.lineTo(cx + sd * w * 0.95, h * 1.05); g.stroke(); });
    var vel = 0.55 + 0.9 * u;
    for (var k = 0; k < 7; k++) {
      var z = ((k / 7) + t * vel * 0.32) % 1, p = z * z, y0 = hz + (h - hz) * p, y1 = hz + (h - hz) * Math.min(1, p + 0.035 + 0.06 * p);
      g.strokeStyle = 'rgba(184,247,74,' + (0.15 + 0.6 * z) + ')'; g.lineWidth = 1 + 5 * p; g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx, y1); g.stroke();
    }
    /* árvores: passam pelos lados (parallax), crescem e saem da tela */
    [['arv_esq', -1], ['arv_dir', 1]].forEach(function (a) {
      var im = img[a[0]]; if (!ok(im)) return;
      for (var r = 0; r < 3; r++) {
        var z = ((r / 3) + t * 0.42) % 1, s = (0.25 + 2.6 * z * z) * Math.min(w, 520) / 360, x = cx + a[1] * (w * 0.08 + w * 0.62 * z * z), y = hz - im.height * s * 0.72 + (h - hz) * z * z * 0.55;
        g.globalAlpha = Math.min(1, z * 3) * (1 - Math.max(0, z - 0.8) * 5) * 0.9;
        g.drawImage(im, a[1] < 0 ? x - im.width * s : x, y, im.width * s, im.height * s);
      }
    });
    g.globalAlpha = 1;
    /* o casal: pequeno no fundo -> bem perto, com passada (balanço) e rastro */
    if (ok(img.casal)) {
      var e = ease(Math.min(1, u / 0.88)), base = Math.min(w * 0.9 / img.casal.width, h * 0.62 / img.casal.height);
      var s = base * (0.16 + 2.9 * Math.pow(e, 2.2)), passo = Math.sin(t * Math.PI * 2 * 1.35);   /* ~1,35 passada/s: câmera lenta */
      var bob = Math.abs(passo) * 6 * s, rot = passo * 0.018;
      var pw = img.casal.width * s, ph = img.casal.height * s, x = cx - pw / 2, y = hz - ph * 0.55 + (h * 0.5) * Math.pow(e, 1.6) - bob;
      for (var gh = 3; gh >= 1; gh--) {   /* rastro: cópias menores e mais transparentes (vieram de trás) */
        var sg = s * (1 - gh * 0.035 * (0.3 + e)), pwg = img.casal.width * sg, phg = img.casal.height * sg;
        g.globalAlpha = 0.14 / gh * (0.4 + e);
        g.drawImage(img.casal, cx - pwg / 2, hz - phg * 0.55 + (h * 0.5) * Math.pow(e, 1.6) - bob * 0.6, pwg, phg);
      }
      g.globalAlpha = 1;
      var sh = g.createRadialGradient(cx, y + ph * 0.5, 0, cx, y + ph * 0.5, Math.max(pw, ph) * 0.62);   /* fundo escuro atrás do casal (o desenho é só traço) */
      sh.addColorStop(0, 'rgba(18,20,22,.82)'); sh.addColorStop(0.7, 'rgba(18,20,22,.55)'); sh.addColorStop(1, 'rgba(18,20,22,0)'); g.fillStyle = sh; g.fillRect(cx - pw, y - ph * 0.2, pw * 2, ph * 1.4);
      g.save(); g.translate(cx, y + ph); g.rotate(rot); g.shadowColor = 'rgba(255,106,26,.55)'; g.shadowBlur = 18 * e; g.drawImage(img.casal, -pw / 2, -ph, pw, ph); g.restore();
    }
    /* "We Pace" aparece no meio do caminho e some quando eles chegam */
    if (ok(img.marca)) {
      var ma = Math.max(0, Math.min(1, (u - 0.15) / 0.2)) * (1 - Math.max(0, (u - 0.72) / 0.12)), ms = Math.min(w * 0.72 / img.marca.width, 1.5);
      if (ma > 0) { g.globalAlpha = Math.min(1, ma); g.drawImage(img.marca, cx - img.marca.width * ms / 2, h * 0.86 - img.marca.height * ms / 2, img.marca.width * ms, img.marca.height * ms); g.globalAlpha = 1; }
    }
    /* entrada na tela: flash laranja + zoom */
    if (u > 0.8) {
      var f = (u - 0.8) / 0.2, fl = g.createRadialGradient(cx, h * 0.55, 0, cx, h * 0.55, Math.max(w, h) * (0.3 + f));
      fl.addColorStop(0, 'rgba(255,190,120,' + Math.min(1, f * 1.4) + ')'); fl.addColorStop(0.5, 'rgba(255,106,26,' + Math.min(0.95, f * 1.2) + ')'); fl.addColorStop(1, 'rgba(255,106,26,' + f * 0.7 + ')');
      g.fillStyle = fl; g.fillRect(0, 0, w, h);
    }
  }
  var t0 = null;
  function loop(ts) {
    if (acabou) return;
    if (t0 == null) t0 = ts;
    var t = (ts - t0) / 1000;
    quadro(Math.min(t, DUR));
    if (t >= DUR) { sair('fim'); return; }
    W.requestAnimationFrame(loop);
  }
  quadro(0);
  prontas.then(function () { if (!acabou) W.requestAnimationFrame(loop); });
  setTimeout(function () { sair('limite'); }, (DUR + 2) * 1000);   /* nunca prende */
  W.Abertura = { fim: fim, quadro: quadro, dur: DUR, pular: function () { sair('tocou'); }, prontas: prontas };
})();
