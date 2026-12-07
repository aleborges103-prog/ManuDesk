/* FireLove — núcleo: cliente Supabase, mídia (redução, envio, URLs assinadas), visualizador em tela cheia,
   câmera na página, OCR anti-números (tesseract.js local), "cobrir rosto" do editor (face-api.js local, carregado só quando usado),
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
  /* 1.5: CPF (dígitos verificadores; recusa 000.000.000-00 e repetidos) — espelho de fl_cpf_valido no banco */
  D.cpfValido = function (v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (var t = 9; t < 11; t++) {
      var s = 0; for (var i = 0; i < t; i++) s += +d[i] * (t + 1 - i);
      var r = (s * 10) % 11; if (r === 10) r = 0;
      if (r !== +d[t]) return false;
    }
    return true;
  };
  D.mascararCPF = function (v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 11 ? '***.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-**' : '—'; };
  D.formatarCPF = function (v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 11 ? d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9) : d; };
  /* idade completa hoje (data de hoje em Brasília) */
  D.idadeEm = function (aa, mm, dd) {
    var h;
    try { h = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number); }
    catch (e) { var x = new Date(); h = [x.getFullYear(), x.getMonth() + 1, x.getDate()]; }
    var i = h[0] - aa; if (h[1] < mm || (h[1] === mm && h[2] < dd)) i--;
    return i;
  };
  D.estrela = function (c) { return D.isPremium(c) ? ' <span class="estrela" title="Premium">★</span>' : ''; };
  D.erro = function (e) {
    var m = String((e && (e.message || e.error_description || e.msg)) || e || '');
    var cp = m.match(/FL_CPF_[A-Z]+: ?([^\n]*)/); if (cp) return cp[1];
    if (/fl_cpf_cpf_key|duplicate key.*cpf/i.test(m)) return 'Este CPF já está cadastrado.';
    if (/FL_AUDIO/.test(m)) return 'Não consegui enviar o áudio. Tente de novo.';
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

  /* ---------- 1.5: filtros automáticos liga/desliga (ADM › Ajustes; fl_settings). Os dois começam DESLIGADOS. ----------
     numeros: texto (chat, posts, comentários, bio, lives). fotos: borrar números por OCR + estimar idade (fotos, vídeos, live). */
  D.filtros = { numeros: false, fotos: false };
  D.setFiltros = function (cfg) { cfg = cfg || {}; D.filtros = { numeros: !!cfg.filtro_numeros, fotos: !!cfg.filtro_fotos }; };
  /* ---------- Filtro de texto (cliente; o banco confere de novo quando ligado) ---------- */
  D.textoOk = function (t, onde) {
    if (!D.filtros.numeros || !Filtro.temNumero(t)) return true;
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
    return Promise.all(['perfil', 'posts', 'chat', 'tmp'].map(function (pa) {
      return D.sb.storage.from(FL_CFG.bucket).list(pa + '/' + dono, { limit: 1000 }).then(function (r) {
        return D.apagarArquivos((r.data || []).map(function (f) { return pa + '/' + dono + '/' + f.name; }));
      }).catch(function () {});
    }).concat([D.sb.storage.from('fl-revisao').list(dono, { limit: 1000 }).then(function (r) {   /* 1.4: originais em revisão de idade */
      var l = (r.data || []).map(function (f) { return dono + '/' + f.name; });
      return l.length ? D.sb.storage.from('fl-revisao').remove(l) : null;
    }).catch(function () {}), D.sb.storage.from('fl-audio').list(dono, { limit: 1000 }).then(function (r) {   /* 1.5: áudios do chat (<dono>/<outro>/arq) */
      return Promise.all((r.data || []).map(function (pa) {
        return D.sb.storage.from('fl-audio').list(dono + '/' + pa.name, { limit: 1000 }).then(function (r2) {
          var l = (r2.data || []).map(function (f) { return dono + '/' + pa.name + '/' + f.name; });
          if (l.length) return D.sb.storage.from('fl-audio').remove(l);
        });
      }));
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
  /* opções do detector (voltou em 06/12/2026: tinha saído junto com a selfie na 1.5.1 e o "Cobrir rosto" falhava com "OPC is not defined") */
  var OPC = function (tam) { return new faceapi.TinyFaceDetectorOptions({ inputSize: tam || 416, scoreThreshold: 0.4 }); };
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

  /* 1.5: a checagem de fala nos vídeos (vosk) foi REMOVIDA. Vídeos: até 60 s e 50 MB. */
  D.VIDEO_MAX_S = 60;

  /* 1.5.1: verificação facial (selfie × fotos do perfil) REMOVIDA do cadastro e do login. face-api só para o "Cobrir rosto" do editor. */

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
  /* 1.6: casais E solteiros. [id, nome completo, nome curto (feed), ícone] */
  D.TIPOS = [['casal_mf', 'Casal (Ele e Ela)', 'Casal', '⚤'], ['casal_mm', 'Casal (Ele e Ele)', 'Casal', '⚣'], ['casal_ff', 'Casal (Ela e Ela)', 'Casal', '⚢'],
    ['homem', 'Homem', 'Homem', '♂'], ['mulher', 'Mulher', 'Mulher', '♀'], ['homem_trans', 'Homem Trans', 'Homem Trans', '⚧'], ['mulher_trans', 'Mulher Trans', 'Mulher Trans', '⚧'], ['nao_binario', 'Não-binário', 'Não-binário', '⚲']];
  D.ORIENTACOES = ['Hétero', 'Bissexual', 'Gay', 'Lésbica', 'Pansexual', 'Outra'];
  D.BUSCA = ['Casais', 'Homens', 'Mulheres', 'Homens Trans', 'Mulheres Trans', 'Não-binários'];
  /* filtros por tipo (Explorar / ADM): 'casal' = os 3 tipos de casal */
  D.GRUPOS = [['', 'Todos'], ['casal', 'Casais'], ['homem', 'Homens'], ['mulher', 'Mulheres'], ['homem_trans', 'Homens Trans'], ['mulher_trans', 'Mulheres Trans'], ['nao_binario', 'Não-binários']];
  D.filtrarTipo = function (q, g) { return !g ? q : g === 'casal' ? q.like('tipo', 'casal%') : q.eq('tipo', g); };
  D.tipoInfo = function (t) { var x = D.TIPOS.filter(function (a) { return a[0] === (t || 'casal_mf'); })[0] || D.TIPOS[0]; return { id: x[0], nome: x[1], curto: x[2], ic: x[3] }; };
  D.ehCasal = function (c) { return !c || !c.tipo || /^casal/.test(c.tipo); };
  D.idades = function (c) { return D.ehCasal(c) && c.idade2 ? c.idade1 + '/' + c.idade2 + ' anos' : c.idade1 + ' anos'; };
  D.pessoas = function (c) { return D.ehCasal(c) && c.nome2 ? U.esc(c.nome1) + ' ' + c.idade1 + ' & ' + U.esc(c.nome2) + ' ' + c.idade2 : U.esc(c.nome1) + ' ' + c.idade1; };
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  D.desde = function (d) { d = new Date(d); return 'Desde ' + MESES[d.getMonth()] + '/' + d.getFullYear(); };
  D.online = function (c) {
    if (!c || !c.visto_em) return '';
    var s = (Date.now() - new Date(c.visto_em).getTime()) / 1000;
    return s < 300 ? 'Online agora' : 'Visto ' + (s < 86400 * 7 ? 'há ' + U.quando(c.visto_em) : 'em ' + U.data(c.visto_em));
  };
  /* "Tipo · Cidade/UF" (cabeçalho das postagens) */
  D.linhaTipo = function (c) { return U.esc(D.tipoInfo(c.tipo).curto) + (c.cidade ? ' · ' + U.esc(c.cidade) + '/' + U.esc(c.uf) : ''); };
  /* miniatura quadrada (grade "Fotos"): corta o centro, ~360 px, JPEG leve */
  D.miniatura = function (blob, lado) {
    lado = lado || 360;
    return new Promise(function (res) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(w, h), c = document.createElement('canvas');
        c.width = c.height = Math.min(lado, k);
        c.getContext('2d').drawImage(im, (w - k) / 2, (h - k) / 2, k, k, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); c.toBlob(function (b) { res(b); }, 'image/jpeg', 0.72);
      };
      im.onerror = function () { URL.revokeObjectURL(u); res(null); };
      im.src = u;
    });
  };

  /* 1.7: MARCA D'ÁGUA (como no d4swing): "@perfil" grande na diagonal (-40°), branco ~40%, sombra leve, no centro;
     + "FireLove · is.gd/firelove" pequeno no canto. Queimada na imagem no aparelho, antes do envio (feed e chat).
     Liga/desliga em ADM › Ajustes (fl_settings.marca_dagua, padrão ligado). */
  D.marcaOn = function (cfg) { return !cfg || cfg.marca_dagua !== false; };
  D.marcaDagua = function (blob, apelido) {
    return new Promise(function (res) {
      if (!blob) return res(blob);
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () {
        try {
          var W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
          var x = c.getContext('2d'); x.drawImage(im, 0, 0);
          var nome = '@' + String(apelido || 'FireLove').trim().replace(/\s+/g, '_');
          var ang = -40 * Math.PI / 180, ca = Math.cos(-ang), sa = Math.sin(-ang);
          var L = Math.min(0.86 * W / ca, 0.86 * H / sa, Math.hypot(W, H) * 0.8);   /* comprimento do texto na diagonal */
          var fam = '"Helvetica Neue", Arial, "Segoe UI", sans-serif', fs = 100;
          x.font = '800 ' + fs + 'px ' + fam; var tw = x.measureText(nome).width || 1;
          fs = Math.max(14, Math.min(fs * L / tw, H * 0.2, W * 0.2));
          x.save(); x.translate(W / 2, H / 2); x.rotate(ang);
          x.font = '800 ' + Math.round(fs) + 'px ' + fam; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = Math.max(2, fs * 0.08); x.shadowOffsetX = x.shadowOffsetY = Math.max(1, fs * 0.03);
          x.fillStyle = 'rgba(255,255,255,.42)'; x.fillText(nome, 0, 0);
          x.shadowColor = 'transparent'; x.lineWidth = Math.max(1, fs * 0.02); x.strokeStyle = 'rgba(0,0,0,.18)'; x.strokeText(nome, 0, 0);
          x.restore();
          var fs2 = Math.max(12, Math.round(Math.min(W, H) * 0.032)), pad = Math.round(fs2 * 0.8);
          x.font = '700 ' + fs2 + 'px ' + fam; x.textAlign = 'right'; x.textBaseline = 'bottom';
          x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = Math.max(2, fs2 * 0.25);
          x.fillStyle = 'rgba(255,255,255,.78)'; x.fillText('FireLove · is.gd/firelove', W - pad, H - pad);
          URL.revokeObjectURL(u);
          c.toBlob(function (b) { if (b && blob.flIdade) b.flIdade = blob.flIdade; res(b || blob); }, 'image/jpeg', 0.9);
        } catch (e) { URL.revokeObjectURL(u); res(blob); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); res(blob); };
      im.src = u;
    });
  };
  /* tempo restante de um post temporário: "23 h", "45 min", "6 d" */
  D.resta = function (ate) {
    var s = (new Date(ate).getTime() - Date.now()) / 1000; if (s <= 0) return 'expirando';
    if (s < 3600) return Math.max(1, Math.ceil(s / 60)) + ' min'; if (s < 86400) return Math.ceil(s / 3600) + ' h'; return Math.ceil(s / 86400) + ' d';
  };
  D.MOTIVO_MENOR = 'Menor de idade (criança ou adolescente na foto ou no perfil)';
  D.MOTIVOS = ['Perfil falso', 'Foto imprópria ou nudez pública', 'Número de telefone / contato escondido', 'Assédio ou ofensa', D.MOTIVO_MENOR, 'Golpe / pede dinheiro', 'Print ou vazamento de conversa', 'Spam', 'Outro'];
  return D;
})();
