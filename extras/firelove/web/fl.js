/* FireLove — núcleo: cliente Supabase, mídia (redução, envio, URLs assinadas), visualizador em tela cheia,
   câmera na página, OCR anti-números (tesseract.js local), verificação facial (face-api.js local),
   aviso de print/gravação e mensagens de erro. */
var FL = (function () {
  var D = {};
  function abs(p) { return new URL(p, location.href).href; }

  /* ---------- Regras de plano ---------- */
  D.isPremium = function (c, agora) {
    agora = agora ? new Date(agora) : new Date();
    return !!(c && c.status === 'aprovado' && c.premium_until && new Date(c.premium_until).getTime() > agora.getTime());
  };
  D.diasRestantes = function (c) {
    if (!c || !c.premium_until) return 0;
    var ms = new Date(c.premium_until).getTime() - Date.now();
    return ms > 0 ? Math.ceil(ms / 86400000) : 0;
  };
  D.estender = function (atual, dias) {
    var a = Date.now(), base = Math.max(a, atual ? new Date(atual).getTime() : a);
    return new Date(base + dias * 86400000);
  };
  D.idadeOk = function (n) { n = parseInt(n, 10); return n >= 18 && n <= 110; };
  D.estrela = function (c) { return D.isPremium(c) ? ' <span class="estrela" title="Premium">★</span>' : ''; };
  D.erro = function (e) {
    var m = String((e && (e.message || e.error_description || e.msg)) || e || '');
    if (/FL_NUMERO_PROIBIDO/.test(m)) return Filtro.MSG;
    if (/FL_EMAIL_BANIDO|Database error saving new user/i.test(m)) return 'Este e-mail foi banido do FireLove e não pode ser usado.';
    if (/banned/i.test(m)) return 'Esta conta foi banida do FireLove.';
    if (/FL_SO_PREMIUM/.test(m)) return 'Isso é exclusivo do Premium.';
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/already registered|already been registered|User already/i.test(m)) return 'Este e-mail já tem cadastro. Use "Entrar".';
    if (/Password should be|weak.?password/i.test(m)) return 'Senha fraca: use pelo menos 6 caracteres.';
    if (/valid email|invalid.*email|email.*invalid/i.test(m)) return 'E-mail inválido.';
    if (/row-level security|permission denied|42501|violates row/i.test(m)) return 'Sem permissão para esta ação.';
    if (/Failed to fetch|NetworkError|network|Load failed/i.test(m)) return 'Sem conexão com a internet. Tente de novo.';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
    if (/JWT|expired/i.test(m)) return 'Sua sessão expirou. Entre de novo.';
    if (/idade/i.test(m)) return 'Os dois precisam ter 18 anos ou mais.';
    if (/mime type|not supported/i.test(m)) return 'Formato de arquivo não aceito.';
    if (/exceeded the maximum allowed size|Payload too large|413/i.test(m)) return 'Arquivo grande demais (máximo 50 MB).';
    return m || 'Algo deu errado.';
  };

  /* ---------- Cliente ---------- */
  D.init = function (nomeApp) {
    if (D.sb) return D.sb;
    D.sb = window.supabase.createClient(FL_CFG.url, FL_CFG.key, {
      auth: { storage: window.SafeLS, storageKey: 'fl-auth-' + nomeApp, persistSession: true, autoRefreshToken: true, detectSessionInUrl: !NATIVE }
    });
    return D.sb;
  };

  /* ---------- Filtro de texto (cliente; o banco confere de novo) ---------- */
  D.textoOk = function (t, onde) {
    if (!Filtro.temNumero(t)) return true;
    try { D.sb.rpc('fl_log_hit', { p_onde: onde || 'texto', p_trecho: String(t).slice(0, 300) }).then(function () {}); } catch (e) {}
    aviso(Filtro.MSG, '🚫 Números proibidos');
    return false;
  };

  /* ---------- Imagens ---------- */
  function carregarImg(src) {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('Não consegui abrir esta imagem. Tente outra foto.')); }; i.src = src; });
  }
  D.reduzir = function (file, max, q) {
    max = max || 1280; q = q || 0.82;
    var url = URL.createObjectURL(file);
    return carregarImg(url).then(function (img) {
      var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('Não consegui ler a foto.')); }, 'image/jpeg', q); });
    }, function (e) { URL.revokeObjectURL(url); throw e; });
  };
  D.nomeArq = function (ext) { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + ext; };
  D.enviar = function (pasta, dono, blob, ext, tipo, progresso) {
    ext = ext || 'jpg'; tipo = tipo || 'image/jpeg';
    var p = pasta + '/' + dono + '/' + D.nomeArq(ext);
    return D.sb.storage.from(FL_CFG.bucket).upload(p, blob, { contentType: tipo, upsert: false, cacheControl: '3600' }).then(function (r) {
      if (r.error) throw r.error; return p;
    });
  };
  D.enviarFoto = function (pasta, dono, blob) { return D.enviar(pasta, dono, blob, 'jpg', 'image/jpeg'); };
  D.apagarArquivos = function (paths) {
    paths = (paths || []).filter(Boolean);
    if (!paths.length) return Promise.resolve();
    return D.sb.storage.from(FL_CFG.bucket).remove(paths).then(function () {}).catch(function () {});
  };
  /* Apaga tudo das pastas perfil|posts|chat/<dono> (pela API de Storage) */
  D.apagarPastas = function (dono) {
    return Promise.all(['perfil', 'posts', 'chat'].map(function (pa) {
      return D.sb.storage.from(FL_CFG.bucket).list(pa + '/' + dono, { limit: 1000 }).then(function (r) {
        return D.apagarArquivos((r.data || []).map(function (f) { return pa + '/' + dono + '/' + f.name; }));
      }).catch(function () {});
    }).concat([D.sb.storage.from('fl-revisao').list(dono, { limit: 1000 }).then(function (r) {   /* 1.4: originais em revisão de idade */
      var l = (r.data || []).map(function (f) { return dono + '/' + f.name; });
      return l.length ? D.sb.storage.from('fl-revisao').remove(l) : null;
    }).catch(function () {}), D.sb.storage.from('fl-comprovantes').list(dono, { limit: 1000 }).then(function (r) {   /* 1.2: comprovantes de PIX */
      var l = (r.data || []).map(function (f) { return dono + '/' + f.name; });
      return l.length ? D.sb.storage.from('fl-comprovantes').remove(l) : null;
    }).catch(function () {})]));
  };
  var cache = {};
  D.urls = function (paths) {
    paths = (paths || []).filter(Boolean);
    var agora = Date.now(), falta = paths.filter(function (p, i, a) { return a.indexOf(p) === i && (!cache[p] || cache[p].ate < agora); });
    var feito = falta.length ? D.sb.storage.from(FL_CFG.bucket).createSignedUrls(falta, 3600).then(function (r) {
      (r.data || []).forEach(function (x) { if (x.signedUrl) cache[x.path] = { url: x.signedUrl, ate: agora + 50 * 60000 }; });
    }).catch(function () {}) : Promise.resolve();
    return feito.then(function () { var m = {}; paths.forEach(function (p) { if (cache[p]) m[p] = cache[p].url; }); return m; });
  };
  /* Preenche <img data-foto> e <video data-video> com URL assinada; liga o visualizador em [data-ver] */
  D.preencher = function (el) {
    el = el || document;
    var imgs = U.$$('img[data-foto]', el).filter(function (i) { return i.dataset.ok !== '1'; });
    var vids = U.$$('video[data-video]', el).filter(function (i) { return i.dataset.ok !== '1'; });
    U.$$('[data-ver]', el).forEach(function (i) { if (!i.dataset.ligado) { i.dataset.ligado = '1'; i.onclick = function (ev) { ev.stopPropagation(); D.verFoto(i.dataset.ver); }; } });
    if (!imgs.length && !vids.length) return Promise.resolve();
    return D.urls(imgs.map(function (i) { return i.dataset.foto; }).concat(vids.map(function (v) { return v.dataset.video; }))).then(function (m) {
      imgs.forEach(function (i) { if (m[i.dataset.foto]) { i.src = m[i.dataset.foto]; i.dataset.ok = '1'; } else i.classList.add('semfoto'); });
      vids.forEach(function (v) { if (m[v.dataset.video]) { v.src = m[v.dataset.video]; v.dataset.ok = '1'; } });
    });
  };
  /* Visualizador de foto em tela cheia com X para fechar */
  D.verFoto = function (path) {
    var v = document.createElement('div'); v.className = 'visor';
    v.innerHTML = '<button class="visor-x" aria-label="Fechar">✕</button><div class="visor-c"><span class="spin"></span></div>';
    document.body.appendChild(v);
    var m = { el: v, fechar: function () { if (v.parentNode) v.parentNode.removeChild(v); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1); } };
    MODAIS.push(m);
    U.$('.visor-x', v).onclick = m.fechar;
    v.addEventListener('click', function (e) { if (e.target === v || e.target.classList.contains('visor-c')) m.fechar(); });
    var src = /^(blob:|data:|https?:)/.test(path) ? Promise.resolve(path) : D.urls([path]).then(function (r) { return r[path]; });
    src.then(function (u) { if (!u) return m.fechar(); U.$('.visor-c', v).innerHTML = '<img src="' + u + '" alt="">'; });
  };

  /* ---------- Câmera na própria página (fotos e selfie) ---------- */
  D.temCamera = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };
  D.abrirCamera = function (frente, audio) {
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: frente ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: !!audio });
  };
  D.pararStream = function (s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} };
  D.erroCamera = function (e) {
    var n = (e && e.name) || '';
    if (/NotAllowed|Permission/i.test(n)) return 'Permita o uso da câmera' + (IOS ? ' (Ajustes › Safari › Câmera)' : '') + ' e tente de novo.';
    if (/NotFound|Overconstrained/i.test(n)) return 'Nenhuma câmera encontrada neste aparelho.';
    if (/NotReadable/i.test(n)) return 'A câmera está em uso por outro app.';
    if (!window.isSecureContext) return 'A câmera só funciona em página segura (https).';
    return 'Não consegui abrir a câmera.';
  };
  /* Tira uma foto: resolve Blob JPEG ou null */
  D.tirarFoto = function (frente) {
    if (!D.temCamera()) return escolherFoto(true).then(function (fs) { return fs[0] ? D.reduzir(fs[0]) : null; });
    return new Promise(function (res) {
      var stream = null, fr = !!frente;
      var m = modal('<div class="cam"><video playsinline autoplay muted></video></div><div class="row" style="margin-top:10px"><button class="s" id="cvira">🔄 Virar</button><button class="b" id="cfoto" style="margin:0">📸 Tirar foto</button></div>', { titulo: 'Câmera', fixo: true, aoFechar: function (b) { D.pararStream(stream); res(b || null); } });
      var vid = U.$('video', m.el);
      function liga() {
        D.pararStream(stream);
        D.abrirCamera(fr).then(function (s) { stream = s; vid.srcObject = s; vid.play().catch(function () {}); vid.classList.toggle('espelho', fr); })
          .catch(function (e) { m.fechar(null); aviso(D.erroCamera(e)); });
      }
      U.$('#cvira', m.el).onclick = function () { fr = !fr; liga(); };
      U.$('#cfoto', m.el).onclick = function () {
        if (!vid.videoWidth) return toast('Aguarde a câmera abrir.');
        var c = document.createElement('canvas'), k = Math.min(1, 1280 / Math.max(vid.videoWidth, vid.videoHeight));
        c.width = Math.round(vid.videoWidth * k); c.height = Math.round(vid.videoHeight * k);
        var g = c.getContext('2d'); if (fr) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(vid, 0, 0, c.width, c.height);
        c.toBlob(function (b) { m.fechar(b); }, 'image/jpeg', 0.85);
      };
      liga();
    });
  };

  /* ---------- OCR: bloqueia fotos/vídeos com números escritos ---------- */
  function script(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Falha ao carregar ' + src)); }; document.head.appendChild(s); });
  }
  var ocrW = null;
  D.ocrWorker = function () {
    if (ocrW) return ocrW;
    ocrW = (window.Tesseract ? Promise.resolve() : script('vendor/tesseract/tesseract.min.js')).then(function () {
      return Tesseract.createWorker('eng', 1, {
        workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/core/'),
        langPath: abs('vendor/tesseract/lang'), gzip: !NATIVE, /* no APK o aapt guarda o .traineddata sem gzip */ cacheMethod: 'none', workerBlobURL: false
      });
    }).catch(function (e) { ocrW = null; throw e; });
    return ocrW;
  };
  /* fonte: canvas. Retorna {digitos, forte, texto, words} (words = todas as palavras com bbox, para borrar) */
  function ocrCanvas(c) {
    return D.ocrWorker().then(function (w) { return w.recognize(c); }).then(function (r) {
      var ws = (r.data && r.data.words) || [], dig = 0, forte = 0, txt = [];
      ws.forEach(function (x) {
        if (x.confidence < 60) return;
        txt.push(x.text);
        var n = (x.text.match(/[0-9]/g) || []).length;
        dig += n; if (n >= 2 && x.confidence >= 70) forte += n;
      });
      return { digitos: dig, forte: forte, texto: txt.join(' '), words: ws };
    });
  }
  /* Bloqueia: 3+ dígitos lidos com confiança, ou uma palavra com 2+ dígitos, ou números por extenso.
     (1 dígito solto não bloqueia: o OCR às vezes "vê" um 1 ou 4 em texturas de fotos comuns.) */
  function avaliar(r) { return r.digitos >= 3 || r.forte >= 2 || Filtro.temNumero(r.texto.replace(/[0-9]/g, ' ')); }
  function canvasDe(fonte, w, h, girar) {
    var k = Math.min(1, 1600 / Math.max(w, h)), cw = Math.round(w * k), ch = Math.round(h * k);
    var c = document.createElement('canvas'); c.width = girar ? ch : cw; c.height = girar ? cw : ch;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (girar) { g.translate(c.width, 0); g.rotate(Math.PI / 2); }
    g.drawImage(fonte, 0, 0, cw, ch);
    return c;
  }
  /* true = foto tem número (bloquear). Duas leituras: normal e girada 90° */
  D.imagemTemNumero = function (blob) {
    var url = URL.createObjectURL(blob);
    return carregarImg(url).then(function (img) {
      URL.revokeObjectURL(url);
      var w = img.naturalWidth, h = img.naturalHeight;
      return ocrCanvas(canvasDe(img, w, h, false)).then(function (r1) {
        if (avaliar(r1)) return true;
        return ocrCanvas(canvasDe(img, w, h, true)).then(avaliar);
      });
    });
  };
  /* ---------- 1.3: borra números em fotos (em vez de recusar) ----------
     Lê a foto (normal + girada 90°), pixeliza cada palavra com dígito ou número por extenso, lê de novo o
     resultado e, se ainda der para ler números, borra mais forte; se mesmo assim sobrar, recusa como antes.
     Resolve {tem:false} (sem números) | {tem:true, ok:true, blob, n} (borrada) | {tem:true, ok:false} (recusar). */
  var RX_EXT = /^(zero|um|uma|dois|duas|tres|quatro|cinco|seis|meia|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezasseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|mil|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/;
  function suspeita(w) {
    var t = String(w.text || '');
    if (/[0-9]/.test(t) || Filtro.temNumero(t)) return true;
    var k = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    return k.length > 1 && RX_EXT.test(k);
  }
  /* Lê c (normal e girada) e devolve {tem, caixas:[{x0,y0,x1,y1}] em coordenadas de c} */
  function lerCaixas(c) {
    var W = c.width, H = c.height, k = Math.min(1, 1600 / Math.max(W, H)), caixas = [];
    function junta(ws, girada) {
      ws.forEach(function (w) {
        if (!w.bbox || !suspeita(w)) return;
        var b = w.bbox, cx;
        if (b.x1 - b.x0 < 4 || b.y1 - b.y0 < 4) return;
        if (!girada) cx = { x0: b.x0 / k, y0: b.y0 / k, x1: b.x1 / k, y1: b.y1 / k };
        else { var cw = Math.round(H * k); cx = { x0: b.y0 / k, x1: b.y1 / k, y0: (cw - b.x1) / k, y1: (cw - b.x0) / k }; }   /* desfaz a rotação de 90° */
        /* forte = leitura confiável (borra já na 1ª passada); fracas só se a conferência ainda achar números */
        var nd = (String(w.text).match(/[0-9]/g) || []).length;
        cx.forte = (nd >= 2 && w.confidence >= 30) || (nd === 1 && w.confidence >= 85) || (nd === 0 && w.confidence >= 60);
        caixas.push(cx);
      });
    }
    return ocrCanvas(canvasDe(c, W, H, false)).then(function (r1) {
      junta(r1.words, false);
      return ocrCanvas(canvasDe(c, W, H, true)).then(function (r2) {
        junta(r2.words, true);
        return { tem: avaliar(r1) || avaliar(r2), caixas: caixas };
      });
    });
  }
  /* Pixeliza (mosaico forte) uma área retangular do canvas. forca 1 = normal, 2 = mais forte */
  function pixelizar(c, cx, forca) {
    var g = c.getContext('2d'), w0 = cx.x1 - cx.x0, h0 = cx.y1 - cx.y0, lado = Math.min(w0, h0);
    var pad = lado * (forca > 1 ? 0.5 : 0.25) + 4;
    var x = Math.max(0, Math.floor(cx.x0 - pad)), y = Math.max(0, Math.floor(cx.y0 - pad));
    var w = Math.min(c.width, Math.ceil(cx.x1 + pad)) - x, h = Math.min(c.height, Math.ceil(cx.y1 + pad)) - y;
    if (w < 2 || h < 2) return;
    var bloco = Math.max(6, Math.round(lado * (forca > 1 ? 0.9 : 0.5)));
    var pw = Math.max(1, Math.round(w / bloco)), ph = Math.max(1, Math.round(h / bloco));
    var t = document.createElement('canvas'); t.width = pw; t.height = ph;
    var tg = t.getContext('2d'); tg.imageSmoothingEnabled = true;
    /* reduz em etapas (média melhor que um salto só) */
    var m = document.createElement('canvas'); m.width = Math.max(pw, Math.round(w / 2)); m.height = Math.max(ph, Math.round(h / 2));
    m.getContext('2d').drawImage(c, x, y, w, h, 0, 0, m.width, m.height);
    tg.drawImage(m, 0, 0, pw, ph);
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, pw, ph, x, y, w, h); g.restore();
  }
  D.borrarNumeros = function (blob) {
    var url = URL.createObjectURL(blob);
    return carregarImg(url).then(function (img) {
      URL.revokeObjectURL(url);
      var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      var todas = [];
      return lerCaixas(c).then(function (r) {
        if (!r.tem) return { tem: false };
        var fortes = r.caixas.filter(function (cx) { return cx.forte; });
        if (!fortes.length) fortes = r.caixas;
        if (!fortes.length) return { tem: true, ok: false };
        todas = fortes.slice();
        fortes.forEach(function (cx) { pixelizar(c, cx, 1); });
        return lerCaixas(c).then(function (r2) {          /* confere o resultado */
          if (!r2.tem) return { tem: true, ok: true };
          todas = todas.concat(r2.caixas, r.caixas);      /* 2ª passada: tudo que pareceu número, mais forte */
          todas.forEach(function (cx) { pixelizar(c, cx, 2); });
          return lerCaixas(c).then(function (r3) { return { tem: true, ok: !r3.tem }; });
        });
      }).then(function (res) {
        if (!res.tem || !res.ok) return res;
        return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok({ tem: true, ok: true, blob: b, n: todas.length }) : no(new Error('Não consegui gerar a foto.')); }, 'image/jpeg', 0.85); });
      });
    }, function (e) { URL.revokeObjectURL(url); throw e; });
  };
  /* Detecta rostos (só o detector leve) num canvas/imagem: [{x,y,width,height}] */
  var detOk = null;
  D.faceDetectorCarregar = function () {
    if (detOk) return detOk;
    detOk = (window.faceapi ? Promise.resolve() : script('vendor/face/face-api.js')).then(function () {
      if (faceapi.nets.tinyFaceDetector.isLoaded) return;
      return faceapi.nets.tinyFaceDetector.loadFromUri(abs('vendor/face/model'));
    }).catch(function (e) { detOk = null; throw e; });
    return detOk;
  };
  D.acharRostos = function (fonte) {
    return D.faceDetectorCarregar().then(function () {
      var tam = [608, 416, 320], i = 0;
      function tenta() {
        if (i >= tam.length) return [];
        return faceapi.detectAllFaces(fonte, OPC(tam[i++])).then(function (r) { return r.length ? r : tenta(); });
      }
      return tenta();
    }).then(function (r) { return r.map(function (d) { var b = d.box || d.detection.box; return { x: b.x, y: b.y, width: b.width, height: b.height }; }); });
  };

  /* ---------- 1.4: proibido fotos de crianças/menores ----------
     Estima a idade de cada rosto no aparelho (face-api ageGenderNet + landmarks tiny; nada sai do aparelho).
     Roda na foto e na foto espelhada e fica com a MENOR idade de cada rosto (mais conservador).
     Resultado: { status: 'ok' | 'revisao' | 'bloqueio', idade: menor idade estimada (ou null), rostos: n, motivo } */
  D.IDADE = { bloqueia: 16, revisa: 22, minRosto: 40 };
  D.MSG_MENOR = 'Não é permitido postar fotos de crianças ou menores de idade.';
  var idOk = null;
  D.idadeCarregar = function () {
    if (idOk) return idOk;
    idOk = (window.faceapi ? Promise.resolve() : script('vendor/face/face-api.js')).then(function () {
      var base = abs('vendor/face/model'), n = faceapi.nets, l = [];
      if (!n.tinyFaceDetector.isLoaded) l.push(n.tinyFaceDetector.loadFromUri(base));
      if (!n.faceLandmark68TinyNet.isLoaded) l.push(n.faceLandmark68TinyNet.loadFromUri(base));
      if (!n.ageGenderNet.isLoaded) l.push(n.ageGenderNet.loadFromUri(base));
      return Promise.all(l);
    }).catch(function (e) { idOk = null; throw e; });
    return idOk;
  };
  function paraCanvas(fonte) {
    if (fonte instanceof Blob) {
      var u = URL.createObjectURL(fonte);
      return carregarImg(u).then(function (img) { URL.revokeObjectURL(u); return paraCanvas(img); }, function (e) { URL.revokeObjectURL(u); throw e; });
    }
    var w = fonte.naturalWidth || fonte.videoWidth || fonte.width, h = fonte.naturalHeight || fonte.videoHeight || fonte.height;
    var k = Math.min(1, 1024 / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height);
    return Promise.resolve(c);
  }
  function idadesEm(c, tam) {
    var i = 0, usado = null;
    function tenta() {
      if (i >= tam.length) return Promise.resolve([]);
      usado = tam[i++];
      return faceapi.detectAllFaces(c, OPC(usado)).withFaceLandmarks(true).withAgeAndGender().then(function (r) { return r.length ? r : tenta(); });
    }
    return tenta().then(function (r) {
      var l = r.map(function (x) { var b = x.detection.box; return { x: b.x, y: b.y, w: b.width, h: b.height, s: x.detection.score, idade: x.age }; });
      l.tam = usado; return l;
    });
  }
  function iou(a, b) {
    var x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
    var i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1); return i / (a.w * a.h + b.w * b.h - i || 1);
  }
  D.avaliarIdades = function (rostos) {
    var cfg = D.IDADE, st = 'ok', menor = null, motivo = '';
    rostos.forEach(function (f) {
      if (menor === null || f.idade < menor) menor = f.idade;
      var certo = f.s >= 0.5 && Math.min(f.w, f.h) >= cfg.minRosto;
      if (f.idade < cfg.bloqueia) { if (certo) { st = 'bloqueio'; motivo = 'menor'; } else if (st !== 'bloqueio') { st = 'revisao'; motivo = 'menor-incerto'; } }
      else if (f.idade < cfg.revisa && st === 'ok') { st = 'revisao'; motivo = 'limite'; }
      else if (!certo && st === 'ok') { st = 'revisao'; motivo = 'rosto-pequeno'; }
    });
    return { status: st, idade: menor === null ? null : Math.round(menor * 10) / 10, rostos: rostos.length, motivo: motivo };
  };
  D.checarIdade = function (fonte) {
    return D.idadeCarregar().then(function () { return paraCanvas(fonte); }).then(function (c) {
      var m = document.createElement('canvas'); m.width = c.width; m.height = c.height;
      var g = m.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
      return idadesEm(c, [608, 416, 320]).then(function (a) {
        return idadesEm(m, a.length ? [a.tam] : [416]).then(function (b) {
          b.forEach(function (f) { f.x = c.width - f.x - f.w; });
          b.forEach(function (fb) {
            var par = null; a.forEach(function (fa) { if (!par && iou(fa, fb) > 0.3) par = fa; });
            if (par) { par.idade = Math.min(par.idade, fb.idade); par.s = Math.max(par.s, fb.s); } else a.push(fb);
          });
          return D.avaliarIdades(a);
        });
      });
    }).catch(function (e) { return { status: 'revisao', idade: null, rostos: 0, motivo: 'erro: ' + (e && e.message || e) }; });
  };
  /* junta dois resultados ficando com o pior */
  D.piorIdade = function () {
    var ord = { ok: 0, revisao: 1, bloqueio: 2 }, r = { status: 'ok', idade: null, rostos: 0, motivo: '' };
    [].slice.call(arguments).forEach(function (x) {
      if (!x) return;
      if (ord[x.status] > ord[r.status]) { r.status = x.status; r.motivo = x.motivo; }
      if (x.idade !== null && x.idade !== undefined && (r.idade === null || x.idade < r.idade)) r.idade = x.idade;
      r.rostos = Math.max(r.rostos, x.rostos || 0);
      if (!r.orig && x.orig) r.orig = x.orig;
    });
    return r;
  };

  /* Vídeo: lê duração e confere 4 quadros (10%, 35%, 60%, 85%) */
  D.infoVideo = function (file) {
    return new Promise(function (res, rej) {
      var v = document.createElement('video'); v.preload = 'auto'; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', '');
      var url = URL.createObjectURL(file); v.src = url;
      var t = setTimeout(function () { rej(new Error('Não consegui ler este vídeo neste aparelho. Use MP4 (H.264).')); }, 20000);
      v.onloadedmetadata = function () { clearTimeout(t); res({ v: v, url: url, dur: v.duration, w: v.videoWidth, h: v.videoHeight }); };
      v.onerror = function () { clearTimeout(t); URL.revokeObjectURL(url); rej(new Error('Formato de vídeo não suportado neste aparelho. Use MP4 (H.264).')); };
    });
  };
  function quadro(v, tempo) {
    return new Promise(function (res, rej) {
      var feito = false, t = setTimeout(function () { if (!feito) rej(new Error('Não consegui ler um quadro do vídeo.')); }, 8000);
      v.onseeked = function () { feito = true; clearTimeout(t); setTimeout(function () { res(canvasDe(v, v.videoWidth, v.videoHeight, false)); }, 60); };
      v.currentTime = Math.max(0.05, tempo);
    });
  }
  D.videoTemNumero = function (info) {
    var marcas = [0.1, 0.35, 0.6, 0.85], i = 0;
    function prox() {
      if (i >= marcas.length) return Promise.resolve(false);
      return quadro(info.v, info.dur * marcas[i++]).then(ocrCanvas).then(function (r) { return avaliar(r) ? true : prox(); });
    }
    return prox();
  };
  /* 1.4: idade em 4 quadros do vídeo */
  D.videoIdade = function (info) {
    var marcas = [0.1, 0.35, 0.6, 0.85], i = 0, acc = null;
    function prox() {
      if (i >= marcas.length) return Promise.resolve(acc || { status: 'ok', idade: null, rostos: 0, motivo: '' });
      return quadro(info.v, info.dur * marcas[i++]).then(D.checarIdade).then(function (r) { acc = D.piorIdade(acc, r); return acc.status === 'bloqueio' ? acc : prox(); });
    }
    return prox();
  };
  D.capaVideo = function (info) {
    return quadro(info.v, Math.min(1, info.dur / 2)).then(function (c) { return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.8); }); });
  };

  /* ---------- 1.4.1: fala com números nos vídeos (transcrição NO APARELHO, grátis) ----------
     vosk-browser 0.0.8 (Kaldi em WebAssembly, ~5,8 MB) + modelo vosk-model-small-pt-0.3 (~31 MB, pt-BR).
     Só carrega quando um vídeo é escolhido. O modelo fica guardado no aparelho (IndexedDB do vosk) depois da 1ª vez.
     Transcreve até D.VIDEO_MAX_S segundos (o vídeo inteiro, já que vídeos têm no máximo 60 s).
     Resultado: ok | bloqueio (falou números) | revisao (não deu para carregar/ouvir direito -> ADM revisa). */
  D.VIDEO_MAX_S = 60;
  var VOSK_RAW = 'https://raw.githubusercontent.com/aleborges103-prog/ManuDesk/main/extras/firelove/web/vendor/vosk/';
  var VOSK_BASES = NATIVE ? [VOSK_RAW] : [abs('vendor/vosk/'), VOSK_RAW];
  var VOSK_MODELO = 'vosk-model-small-pt-0.3.tar.gz';
  var voskP = null;
  function voskScript(i) {
    if (window.Vosk) return Promise.resolve(VOSK_BASES[0]);
    if (i >= VOSK_BASES.length) return Promise.reject(new Error('vosk indisponível'));
    /* fetch + blob: funciona mesmo quando o servidor manda text/plain (raw.githubusercontent) e no APK */
    return fetch(VOSK_BASES[i] + 'vosk.js').then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
      var u = URL.createObjectURL(new Blob([b], { type: 'application/javascript' }));
      return script(u).then(function () { return VOSK_BASES[i]; });
    }).catch(function () { return voskScript(i + 1); });
  }
  D.voskCarregar = function () {
    if (voskP) return voskP;
    var limite = new Promise(function (_, rej) { setTimeout(function () { rej(new Error('tempo esgotado carregando o transcritor')); }, 180000); });
    voskP = Promise.race([limite, voskScript(0).then(function (base) {
      var tenta = function (bases) {
        if (!bases.length) throw new Error('modelo de voz indisponível');
        return Vosk.createModel(bases[0] + VOSK_MODELO, -1).catch(function () { return tenta(bases.slice(1)); });
      };
      return tenta([base].concat(VOSK_BASES.filter(function (b) { return b !== base; })));
    })]).catch(function (e) { voskP = null; throw e; });
    return voskP;
  };
  /* áudio do vídeo -> mono 16 kHz (até D.VIDEO_MAX_S s) */
  function audio16k(file) {
    return file.arrayBuffer().then(function (ab) {
      var C = window.AudioContext || window.webkitAudioContext, ctx = new C();
      return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }).then(function (buf) {
        try { ctx.close(); } catch (e) {}
        var dur = Math.min(buf.duration, D.VIDEO_MAX_S), n = Math.ceil(dur * 16000);
        var O = window.OfflineAudioContext || window.webkitOfflineAudioContext, off = new O(1, n, 16000);
        var src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start(0, 0, dur);
        return off.startRendering();
      });
    }).then(function (b) { return b.getChannelData(0); });
  }
  /* fração de trechos de 50 ms com som (para separar vídeo mudo de fala que não deu para entender) */
  function comSom(x) {
    var w = 800, tot = 0, alto = 0;
    for (var i = 0; i + w <= x.length; i += w) { var s = 0; for (var j = i; j < i + w; j++) s += x[j] * x[j]; tot++; if (Math.sqrt(s / w) > 0.02) alto++; }
    return tot ? alto / tot : 0;
  }
  D.transcrever = function (file) {
    var t0 = Date.now();
    return Promise.all([audio16k(file), D.voskCarregar()]).then(function (rs) {
      var x = rs[0], model = rs[1], som = comSom(x);
      return new Promise(function (res, rej) {
        /* o worker responde 1 mensagem (result ou partialresult) por pedaço de áudio + 1 no final */
        var rec = new model.KaldiRecognizer(16000), partes = [], palavras = [], chegou = 0, total = Math.ceil(x.length / 16000) + 1, feito = false;
        rec.setWords(true);
        var conta = function () { if (++chegou >= total) acabou(); };
        rec.on('result', function (m) { var r = m.result || {}; if (r.text) partes.push(r.text); (r.result || []).forEach(function (w) { palavras.push(w); }); conta(); });
        rec.on('partialresult', conta);
        rec.on('error', function (m) { if (feito) return; feito = true; clearTimeout(to); try { rec.remove(); } catch (e) {} rej(new Error(m.error || 'erro no transcritor')); });
        var to = setTimeout(function () { if (feito) return; feito = true; try { rec.remove(); } catch (e) {} rej(new Error('transcrição demorou demais')); }, 60000 + x.length / 8);
        function acabou() {
          if (feito) return; feito = true;
          clearTimeout(to); try { rec.remove(); } catch (e) {}
          var conf = palavras.length ? palavras.reduce(function (a, w) { return a + (w.conf || 0); }, 0) / palavras.length : 0;
          res({ texto: partes.join(' ').trim(), palavras: palavras.length, conf: conf, som: som, ms: Date.now() - t0 });
        }
        for (var i = 0; i < x.length; i += 16000) rec.acceptWaveformFloat(x.slice(i, Math.min(x.length, i + 16000)), 16000);
        rec.retrieveFinalResult();
      });
    });
  };
  D.MSG_FALA = 'Não é permitido falar números nos vídeos.';
  /* status: ok | bloqueio | revisao */
  D.videoFala = function (file) {
    return D.transcrever(file).then(function (r) {
      if (r.texto && Filtro.temNumero(r.texto)) { r.status = 'bloqueio'; return r; }
      if (r.som < 0.05) { r.status = 'ok'; r.motivo = 'sem fala'; return r; }               /* vídeo mudo / só ruído baixo */
      if (r.som > 0.15 && (r.palavras === 0 || r.conf < 0.5)) { r.status = 'revisao'; r.motivo = 'áudio pouco claro'; return r; }
      r.status = 'ok'; return r;
    }, function (e) {
      return { status: 'revisao', motivo: 'transcrição indisponível (' + (e && e.message || e) + ')', texto: '' };
    });
  };

  /* ---------- Verificação facial (nada é guardado: só passou/não passou + data) ---------- */
  var faceOk = null;
  D.faceCarregar = function () {
    if (faceOk) return faceOk;
    faceOk = (window.faceapi ? Promise.resolve() : script('vendor/face/face-api.js')).then(function () {
      var base = abs('vendor/face/model');
      var n = faceapi.nets;
      return Promise.all([n.tinyFaceDetector.isLoaded || n.tinyFaceDetector.loadFromUri(base), n.faceLandmark68TinyNet.isLoaded || n.faceLandmark68TinyNet.loadFromUri(base),
        n.faceRecognitionNet.isLoaded || n.faceRecognitionNet.loadFromUri(base), n.ageGenderNet.isLoaded || n.ageGenderNet.loadFromUri(base).catch(function () {})]);
    }).catch(function (e) { faceOk = null; throw e; });
    return faceOk;
  };
  var OPC = function (tam) { return new faceapi.TinyFaceDetectorOptions({ inputSize: tam || 416, scoreThreshold: 0.4 }); };
  /* Descritores de todos os rostos das fotos do perfil */
  D.faceDescritores = function (blobs) {
    return D.faceCarregar().then(function () {
      return Promise.all(blobs.map(function (b) {
        var u = URL.createObjectURL(b);
        return carregarImg(u).then(function (img) {
          var tam = [416, 320, 608, 224], i = 0;
          function tenta() {
            if (i >= tam.length) return [];
            return faceapi.detectAllFaces(img, OPC(tam[i++])).withFaceLandmarks(true).withFaceDescriptors().then(function (r) { return r.length ? r : tenta(); });
          }
          return tenta();
        }).then(function (r) { URL.revokeObjectURL(u); return r.map(function (x) { return x.descriptor; }); }, function () { URL.revokeObjectURL(u); return []; });
      }));
    }).then(function (l) { return [].concat.apply([], l); });
  };
  /* Selfie ao vivo: rosto em vários quadros + pequeno movimento (vire o rosto) e compara com as fotos.
     1.4 (ECA Digital): também estima a idade em cada quadro -> idade {status ok|revisao|menor, idade (mediana), n}.
     Sem descritores (conta antiga só conferindo a idade) não compara rosto. selfie = JPEG de um quadro, só quando idade = revisao.
     Resolve {ok, distancia, motivo, idade, selfie} */
  D.idadeDaSelfie = function (idades) {
    if (!idades.length) return { status: 'revisao', idade: null, n: 0 };
    var l = idades.slice().sort(function (a, b) { return a - b; }), med = l[Math.floor(l.length / 2)], min = l[0];
    var st = med < D.IDADE.bloqueia ? 'menor' : (med < D.IDADE.revisa || min < D.IDADE.bloqueia) ? 'revisao' : 'ok';
    return { status: st, idade: Math.round(med * 10) / 10, n: l.length };
  };
  D.faceSelfie = function (descritores, opts) {
    opts = opts || {};
    return new Promise(function (res) {
      var stream = null, rodando = true, resultado = null;
      var m = modal('<p class="mu sm" id="fsmsg">Abrindo a câmera frontal…</p><div class="cam selfie"><video playsinline autoplay muted class="espelho"></video><div class="oval"></div></div>' +
        '<button class="b" id="fsgo" disabled>Começar verificação</button><p class="mu sm" style="text-align:center">🔒 A selfie é analisada só no seu aparelho. Guardamos só o resultado (rosto confere, maior de idade) e a data. Só se houver dúvida sobre a idade, 1 foto fica guardada de forma privada para a administração conferir e é apagada após a decisão.</p>',
        { titulo: opts.titulo || 'Verificação facial', fixo: true, aoFechar: function () { rodando = false; D.pararStream(stream); res(resultado || { ok: false, motivo: 'cancelado' }); } });
      var vid = U.$('video', m.el), msg = U.$('#fsmsg', m.el), bt = U.$('#fsgo', m.el);
      D.abrirCamera(true).then(function (s) {
        stream = s; vid.srcObject = s; vid.play().catch(function () {});
        msg.textContent = 'Encaixe o rosto no oval, com boa luz, e toque em Começar.'; bt.disabled = false;
      }).catch(function (e) { msg.textContent = D.erroCamera(e); resultado = { ok: false, motivo: 'camera' }; });
      bt.onclick = function () {
        bt.disabled = true;
        var amostras = [], inicio = Date.now(), passo = 0;
        msg.innerHTML = '<b>Olhe para a câmera…</b>';
        (function loop() {
          if (!rodando) return;
          if (Date.now() - inicio > 25000) { resultado = { ok: false, motivo: 'tempo' }; msg.textContent = 'Não consegui ver seu rosto direito. Tente com mais luz.'; bt.disabled = false; bt.textContent = 'Tentar de novo'; return; }
          var q = faceapi.detectSingleFace(vid, OPC(320)).withFaceLandmarks(true);
          (faceapi.nets.ageGenderNet.isLoaded ? q.withAgeAndGender().withFaceDescriptor() : q.withFaceDescriptor()).then(function (d) {
            if (d) {
              var box = d.detection.box, nariz = d.landmarks.getNose()[3];
              amostras.push({ desc: d.descriptor, rel: (nariz.x - box.x) / box.width, idade: typeof d.age === 'number' ? d.age : null });
              if (amostras.length === 3 && passo === 0) { passo = 1; msg.innerHTML = '<b>Agora vire o rosto devagar para o lado ↔</b>'; }
            }
            var rels = amostras.map(function (a) { return a.rel; });
            var mov = rels.length ? Math.max.apply(null, rels) - Math.min.apply(null, rels) : 0;
            if (amostras.length >= 5 && mov > 0.1) return concluir();
            setTimeout(loop, 120);
          }).catch(function () { setTimeout(loop, 300); });
        })();
        function concluir() {
          var melhor = 9, comparar = descritores && descritores.length;
          amostras.forEach(function (a) { (descritores || []).forEach(function (d) { melhor = Math.min(melhor, faceapi.euclideanDistance(a.desc, d)); }); });
          var idade = D.idadeDaSelfie(amostras.filter(function (a) { return a.idade !== null; }).map(function (a) { return a.idade; }));
          amostras = null;
          var bom = comparar ? melhor < 0.55 : true;
          resultado = { ok: bom, distancia: comparar ? Math.round(melhor * 100) / 100 : null, motivo: bom ? 'ok' : 'diferente', idade: idade, selfie: null };
          rodando = false;
          var fim = function () { D.pararStream(stream); m.fechar(); };
          if (idade.status !== 'revisao') return fim();
          try {   /* só quando há dúvida: 1 quadro para a administração conferir (bucket privado, apagado após a decisão) */
            var c = canvasDe(vid, vid.videoWidth, vid.videoHeight, false);
            c.toBlob(function (b) { resultado.selfie = b || null; fim(); }, 'image/jpeg', 0.8);
          } catch (e) { fim(); }
        }
      };
    });
  };

  /* ---------- Print / gravação de tela ---------- */
  D.avisoCapturaTxt = '⚠️ Prints e gravações de tela são proibidos no FireLove. Tentativas são registradas e a conta pode ser banida.';
  var ultAviso = 0, ultReg = 0;
  /* plataforma gravada no log: só 'android' (APK, FLAG_SECURE) é bloqueio real; o resto é suspeita */
  D.plataformaCaptura = function () {
    if (NATIVE) return 'android';
    if (IOS) return 'ios-web';
    return /Android/i.test(navigator.userAgent) ? 'android-web' : 'web';
  };
  /* rótulo do ADM (texto em MAIÚSCULAS + classe de cor) */
  D.rotuloPlataforma = function (p) {
    if (p === 'android') return { txt: '🛡️ ANDROID — BLOQUEADO', cls: 'and' };
    if (p === 'ios-web') return { txt: '⚠️ IPHONE — SUSPEITA (NÃO CONFIRMADO)', cls: 'sus' };
    if (p === 'android-web') return { txt: '⚠️ ANDROID (NAVEGADOR) — SUSPEITA (NÃO CONFIRMADO)', cls: 'sus' };
    if (p === 'web') return { txt: '⚠️ WEB/PC — SUSPEITA (NÃO CONFIRMADO)', cls: 'sus' };
    return { txt: '❔ PLATAFORMA DESCONHECIDA', cls: 'unk' };
  };
  window.flCaptura = function (tipo) {
    tipo = tipo === 'gravacao' ? 'gravacao' : 'screenshot';
    var plat = D.plataformaCaptura();
    try {
      var u = D.sb && D.sb.auth && D.sb._uid;
      if (u && (NATIVE || Date.now() - ultReg > 10000)) { ultReg = Date.now(); D.sb.from('fl_screen_events').insert({ user_id: u, tipo: tipo, plataforma: plat, tela: (window.FL_TELA || '') }).then(function () {}); }
    } catch (e) {}
    if (Date.now() - ultAviso < 4000) return;
    ultAviso = Date.now();
    if (NATIVE) aviso((tipo === 'gravacao' ? 'Detectamos uma gravação de tela.' : 'Detectamos uma tentativa de print.') + '\n\nIsso é proibido no FireLove. A tentativa foi registrada e sua conta pode ser BANIDA se repetir.', '🚫 Captura de tela bloqueada');
    else aviso('Parece que houve uma tentativa de print ou gravação de tela.\n\nIsso é proibido no FireLove. O registro foi enviado para a administração, que decide o que fazer.', '⚠️ Print/gravação de tela');
  };
  /* iPhone/PC/navegador: não há bloqueio nem detecção real. Só atalhos de print do teclado (PC/Mac) viram SUSPEITA.
     Só no app dos casais (não no painel ADM). Nada é bloqueado ou banido automaticamente. */
  if (!NATIVE && !/admin\.html/.test(location.pathname)) {
    document.addEventListener('keyup', function (e) {
      var k = e.key || '';
      if (k === 'PrintScreen' || (e.metaKey && e.shiftKey && /^[345]$/.test(k)) || (e.metaKey && e.shiftKey && /^s$/i.test(k))) window.flCaptura('screenshot');
    }, true);
  }

  D.DESEJOS = ['Amizade', 'Conversa', 'Jantar a quatro', 'Viagens', 'Festas', 'Encontro casual', 'Troca de casais', 'Ménage', 'Exibicionismo', 'Voyeurismo', 'Massagem', 'Praia/Naturismo', 'Clube/Casa de swing', 'Só observar', 'Sem pressa'];
  D.PROCURA = ['Casal', 'Mulher', 'Homem', 'Amizade com casais', 'Grupo'];
  D.MOTIVO_MENOR = 'Menor de idade (criança ou adolescente na foto ou no perfil)';
  D.MOTIVOS = ['Perfil falso', 'Foto imprópria ou nudez pública', 'Número de telefone / contato escondido', 'Assédio ou ofensa', D.MOTIVO_MENOR, 'Golpe / pede dinheiro', 'Print ou vazamento de conversa', 'Spam', 'Outro'];
  return D;
})();
