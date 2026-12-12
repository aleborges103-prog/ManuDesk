/* We Pace — núcleo: Supabase, perfis, mídia (redimensionar, detector de nudez no aparelho), fila offline (IndexedDB),
   permissões de plano, confete/troféu. */
var WP = (function () {
  'use strict';
  var C = window.WP_CFG, D = {};
  D.sb = supabase.createClient(C.url, C.key, { db: { schema: C.schema }, auth: { storage: window.SafeLS, storageKey: 'wp-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  D.me = null; D.set = null; D.perm = null;
  D.pub = function (path) { if (!path) return ''; if (/^https?:|^data:|^blob:/.test(path)) return path; return C.url + '/storage/v1/object/public/' + C.pub + '/' + path.split('/').map(encodeURIComponent).join('/'); };
  D.erro = function (e) {
    var m = (e && (e.message || e.error_description || e.msg)) || String(e || 'Erro');
    var k = /WP_[A-Z_]+:\s*(.*)$/.exec(m); if (k) return k[1];
    if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/already registered|already been registered/i.test(m)) return 'Este e-mail já tem conta. Entre com ele (se você usa o FireLove, é a mesma senha).';
    if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/profiles_apelido_uq|duplicate key.*apelido/i.test(m)) return 'Esse @ já está em uso. Escolha outro.';
    if (/apelido_check|profiles_apelido_check/i.test(m)) return 'O @ deve ter 3 a 20 letras, números, _ ou ponto (sem espaço).';
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return 'Sem internet. Tente quando a conexão voltar.';
    if (/row-level security|violates row-level|permission denied/i.test(m)) return 'Ação não permitida.';
    return m;
  };
  D.uid = function () { return D.me && D.me.id; };
  D.iniciais = function (p) { return String((p && (p.nome || p.apelido)) || '?').trim().charAt(0).toUpperCase(); };
  D.avatar = function (p, cls) {
    cls = cls || 'av';
    if (p && p.foto) return '<img class="' + cls + '" src="' + U.esc(D.pub(p.foto)) + '" alt="" loading="lazy">';
    return '<span class="' + cls + '">' + U.esc(D.iniciais(p)) + '</span>';
  };
  D.vipTag = function (p) { return p && p.vip_until && new Date(p.vip_until) > new Date() && D.set && D.set.cobranca_ativa ? '<span class="vip" title="VIP">★</span>' : ''; };
  /* calorias: peso fica só no aparelho (localStorage); sem peso, conta 70 kg */
  D.peso = function () { try { var v = parseFloat(localStorage.getItem('wp_peso')); return v >= 25 && v <= 250 ? Math.round(v * 10) / 10 : 0; } catch (e) { return 0; } };
  D.pesoSalvar = function (v) { v = parseFloat(String(v || '').replace(',', '.')); try { if (v >= 25 && v <= 250) localStorage.setItem('wp_peso', String(v)); else if (!v) localStorage.removeItem('wp_peso'); } catch (e) {} };
  D.kcal = function (rec) {   /* correr ≈ 1,0 kcal por kg por km; trecho andando ≈ 0,55 */
    var kg = D.peso() || 70, km = (rec && rec.dist_m || 0) / 1000, c = rec && rec.correndo_s || 0, an = rec && rec.andando_s || 0;
    var fr = c + an > 0 ? c / (c + an) : 1;
    return Math.round(kg * km * (fr * 1.0 + (1 - fr) * 0.55));
  };
  D.cidade = function (p) { return [p && p.cidade, p && p.uf].filter(Boolean).join('/'); };

  /* ---------- ajustes e permissões (planos desligados = tudo liberado) ---------- */
  D.carregarAjustes = function () {
    return Promise.all([D.sb.from('settings').select('*').eq('id', 1).maybeSingle(), D.sb.from('plano_recursos').select('plano,recurso,permitido'), D.sb.from('niveis').select('*').order('ordem')]).then(function (r) {
      if (r[2] && r[2].data && r[2].data.length) { D.niveis = r[2].data; try { SafeLS.setItem('wp-niveis', JSON.stringify(D.niveis)); } catch (e) {} }
      if (r[0].data) { D.set = r[0].data; D.setTs = Date.now(); try { SafeLS.setItem('wp-set', JSON.stringify(D.set)); } catch (e) {} }
      if (r[1].data) { D.perm = {}; r[1].data.forEach(function (x) { D.perm[x.plano + ':' + x.recurso] = x.permitido; }); try { SafeLS.setItem('wp-perm', JSON.stringify(D.perm)); } catch (e) {} }
    }).catch(function () {
      try { D.set = D.set || JSON.parse(SafeLS.getItem('wp-set') || 'null'); D.perm = D.perm || JSON.parse(SafeLS.getItem('wp-perm') || 'null'); } catch (e) {}
    });
  };
  /* 1.1: nível do corredor (lista editável no ADM) */
  D.niveis = (function () { try { return JSON.parse(SafeLS.getItem('wp-niveis') || 'null'); } catch (e) { return null; } })() || [
    { id: 'iniciante', nome: 'Iniciante', ajuda: 'Começando agora ou corre até 5 km.', ativo: true }, { id: 'amador', nome: 'Amador', ajuda: 'Corre com regularidade, provas de 5 a 10 km.', ativo: true },
    { id: 'atleta', nome: 'Atleta', ajuda: 'Treina com planilha, provas de 10 a 21 km.', ativo: true }, { id: 'profissional', nome: 'Profissional', ajuda: 'Compete em alto nível ou é federado.', ativo: true }];
  D.nivelNome = function (id) { var n = (D.niveis || []).filter(function (x) { return x.id === id; })[0]; return n ? n.nome : ''; };
  D.nivelTag = function (p) { var id = p && p.nivel; if (!id) return ''; var n = D.nivelNome(id); return n ? ' <span class="nivel n-' + U.esc(id) + '">' + U.esc(n) + '</span>' : ''; };
  D.seletorNivel = function (valor) {
    return '<div class="niveis" id="niveis">' + (D.niveis || []).filter(function (n) { return n.ativo !== false || n.id === valor; }).map(function (n) {
      return '<label class="' + (n.id === valor ? 'on' : '') + '"><input type="radio" name="nivel" value="' + U.esc(n.id) + '"' + (n.id === valor ? ' checked' : '') + '><span><b>' + U.esc(n.nome) + '</b><small>' + U.esc(n.ajuda || '') + '</small></span></label>';
    }).join('') + '</div>';
  };
  D.ligarNivel = function (el) { U.$$('#niveis input', el).forEach(function (i) { i.onchange = function () { U.$$('#niveis label', el).forEach(function (l) { l.classList.toggle('on', l.contains(i)); }); }; }); };
  D.nivelEscolhido = function (el) { var i = U.$('#niveis input:checked', el); return i ? i.value : null; };
  D.isVip = function (p) { p = p || D.me; return !!(p && p.vip_until && new Date(p.vip_until) > new Date()); };
  D.pode = function (rec) {
    if (!D.set || !D.set.cobranca_ativa) return true;
    if (D.admin) return true;
    var k = (D.isVip() ? 'vip' : 'gratis') + ':' + rec; return !!(D.perm && D.perm[k]);
  };
  /* confere a permissão e, se for do VIP, mostra o convite. Devolve true se pode seguir. */
  D.exigir = function (rec, nome) {
    if (D.pode(rec)) return true;
    if (window.telaVip) telaVip(nome || 'Este recurso');
    return false;
  };

  /* ---------- online / offline ---------- */
  D.online = function () { return navigator.onLine !== false; };
  D.exigeNet = function (oque) {
    if (D.online()) return true;
    aviso((oque || 'Isso') + ' precisa de internet. Conecte-se e tente de novo. Gravar corrida funciona sem internet.', 'Sem conexão');
    return false;
  };

  /* ---------- IndexedDB: fila de envio (corridas e posts feitos sem internet) ---------- */
  var dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('sem IndexedDB'));
      var r = indexedDB.open('wepace', 2);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('fila')) d.createObjectStore('fila', { keyPath: 'id' }); if (!d.objectStoreNames.contains('runs')) d.createObjectStore('runs', { keyPath: 'client_id' }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return dbP;
  }
  function tx(store, modo, fn) {
    return db().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction(store, modo), s = t.objectStore(store), out = fn(s); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { rej(t.error); }; }); });
  }
  D.idb = {
    put: function (store, v) { return tx(store, 'readwrite', function (s) { return s.put(v); }); },
    del: function (store, k) { return tx(store, 'readwrite', function (s) { return s.delete(k); }); },
    all: function (store) { return tx(store, 'readonly', function (s) { return s.getAll(); }); },
    get: function (store, k) { return tx(store, 'readonly', function (s) { return s.get(k); }); }
  };
  /* item da fila: {id, tipo:'run'|'post', user, criado, dados, blobs:{midia, thumb}} */
  D.enfileirar = function (tipo, dados, blobs) {
    var it = { id: tipo + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tipo: tipo, user: D.uid(), criado: Date.now(), dados: dados, blobs: blobs || {} };
    return D.idb.put('fila', it).then(function () { D.avisarFila(); return it; });
  };
  D.filaN = 0;
  D.avisarFila = function () {
    return D.idb.all('fila').then(function (l) {
      l = l.filter(function (x) { return x.user === D.uid(); });
      D.filaN = l.length; D.filaRuns = l.filter(function (x) { return x.tipo === 'run'; }).length;
      document.dispatchEvent(new CustomEvent('wp-fila', { detail: l.length }));
      return l;
    }).catch(function () { return []; });
  };
  var sincronizando = false;
  D.sincronizar = function () {
    if (sincronizando || !D.online() || !D.uid()) return Promise.resolve(0);
    sincronizando = true; var n = 0;
    return D.avisarFila().then(function (l) {
      l.sort(function (a, b) { return (a.tipo === 'run' ? 0 : 1) - (b.tipo === 'run' ? 0 : 1) || a.criado - b.criado; });
      return l.reduce(function (p, it) {
        return p.then(function () {
          return (it.tipo === 'run' ? D.enviarRun(it.dados) : D.enviarPost(it.dados, it.blobs)).then(function () { n++; return D.idb.del('fila', it.id); }, function (e) {
            if (/Ação não permitida|inválid|WP_/.test(D.erro(e)) && !/internet/.test(D.erro(e))) { it.erro = D.erro(e); it.tentativas = (it.tentativas || 0) + 1; if (it.tentativas >= 5) return D.idb.del('fila', it.id); return D.idb.put('fila', it); }
          });
        });
      }, Promise.resolve());
    }).then(function () { sincronizando = false; D.avisarFila(); if (n) document.dispatchEvent(new CustomEvent('wp-sync', { detail: n })); return n; }, function () { sincronizando = false; return n; });
  };
  window.addEventListener('online', function () { document.body.classList.remove('off'); var o = document.getElementById('offbar'); if (o) o.remove(); setTimeout(D.sincronizar, 800); });
  window.addEventListener('offline', function () { D.barraOffline(); });
  D.barraOffline = function () {
    if (D.online() || document.getElementById('offbar')) return;
    var b = document.createElement('div'); b.id = 'offbar'; b.className = 'offline'; b.textContent = 'Sem internet · gravar corrida funciona; envio fica na fila'; document.body.appendChild(b);
  };
  /* salva a corrida (idempotente pelo client_id) */
  D.enviarRun = function (r) {
    var row = {}; ['client_id', 'started_at', 'ended_at', 'dur_s', 'total_s', 'dist_m', 'splits', 'track', 'marcas', 'titulo', 'mapa', 'visibilidade', 'modo', 'meta_m', 'correndo_s', 'andando_s', 'cadencia'].forEach(function (k) { if (r[k] !== undefined) row[k] = r[k]; });
    return D.sb.from('runs').upsert(row, { onConflict: 'user_id,client_id', ignoreDuplicates: true }).select('id').then(function (x) {
      if (x.error) throw x.error;
      if (x.data && x.data[0]) return x.data[0].id;
      return D.sb.from('runs').select('id').eq('client_id', r.client_id).maybeSingle().then(function (y) { if (y.error) throw y.error; return y.data && y.data.id; });
    }).then(function (id) { D.idb.put('runs', Object.assign({}, r, { id: id, enviado: true })).catch(function () {}); return id; });
  };
  D.runIdPorClient = function (cid) { return D.sb.from('runs').select('id').eq('client_id', cid).maybeSingle().then(function (y) { return y.data && y.data.id; }); };
  /* post: {texto, visibilidade, grupo_id, run_client, estilo, midia_tipo}; blobs {midia, thumb} */
  D.enviarPost = function (p, blobs) {
    var base = 'posts/' + D.uid() + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), row = { texto: p.texto || null, visibilidade: p.visibilidade || 'todos', grupo_id: p.grupo_id || null, estilo: p.estilo || null };
    var up = Promise.resolve();
    if (blobs && blobs.midiaPath) {   /* já subiu em segundo plano (D.Envio) */
      row.midia = blobs.midiaPath; row.midia_tipo = p.midia_tipo || 'foto'; if (blobs.thumbPath) row.thumb = blobs.thumbPath;
    } else if (blobs && blobs.midia) {
      var ext = p.midia_tipo === 'video' ? ((blobs.midia.type || '').indexOf('webm') >= 0 ? '.webm' : (blobs.midia.type || '').indexOf('quicktime') >= 0 ? '.mov' : '.mp4') : (blobs.midia.type === 'image/png' ? '.png' : '.jpg');
      up = D.subir(base + ext, blobs.midia).then(function (path) { row.midia = path; row.midia_tipo = p.midia_tipo || 'foto'; });
      if (blobs.thumb) up = up.then(function () { return D.subir(base + '-t.jpg', blobs.thumb).then(function (t) { row.thumb = t; }); });
    }
    return up.then(function () { return p.run_client ? D.runIdPorClient(p.run_client) : (p.run_id || null); }).then(function (rid) {
      if (p.run_client && !rid) throw new Error('A corrida ainda não foi enviada.');
      row.run_id = rid || null;
      return D.sb.from('posts').insert(row).select('id').single();
    }).then(function (x) { if (x.error) throw x.error; return x.data.id; });
  };
  D.subir = function (path, blob, bucket) {
    return D.sb.storage.from(bucket || C.pub).upload(path, blob, { contentType: blob.type || 'application/octet-stream', upsert: false, cacheControl: '31536000' }).then(function (r) { if (r.error) throw r.error; return path; });
  };
  /* upload com porcentagem (XHR direto na API do Storage, com o token da sessão). Devolve {promise, abortar}. */
  D.subirProgresso = function (path, blob, onPct, bucket) {
    var xhr = null, abortado = false;
    var pr = D.sb.auth.getSession().then(function (r) {
      var tok = r.data && r.data.session && r.data.session.access_token;
      if (!tok) throw new Error('Sessão expirada: entre de novo.');
      if (abortado) throw new Error('cancelado');
      return new Promise(function (res, rej) {
        xhr = new XMLHttpRequest();
        xhr.open('POST', C.url + '/storage/v1/object/' + (bucket || C.pub) + '/' + path.split('/').map(encodeURIComponent).join('/'));
        xhr.setRequestHeader('apikey', C.key); xhr.setRequestHeader('Authorization', 'Bearer ' + tok);
        xhr.setRequestHeader('Content-Type', blob.type || 'application/octet-stream'); xhr.setRequestHeader('cache-control', 'max-age=31536000'); xhr.setRequestHeader('x-upsert', 'false');
        xhr.timeout = 180000;
        if (xhr.upload) xhr.upload.onprogress = function (e) { if (e.lengthComputable && onPct) onPct(Math.min(99, Math.round(100 * e.loaded / e.total))); };
        xhr.onload = function () {
          if (xhr.status >= 200 && xhr.status < 300) { if (onPct) onPct(100); return res(path); }
          var m = ''; try { m = JSON.parse(xhr.responseText).message || ''; } catch (e) {}
          rej(new Error('Falha ao enviar a foto (' + xhr.status + (m ? ': ' + m : '') + ').'));
        };
        xhr.onerror = function () { rej(new Error(abortado ? 'cancelado' : 'Sem internet ou conexão instável: a foto não subiu.')); };
        xhr.ontimeout = function () { rej(new Error('A conexão está muito lenta: a foto não terminou de subir.')); };
        xhr.onabort = function () { rej(new Error('cancelado')); };
        xhr.send(blob);
      });
    });
    return { promise: pr, abortar: function () { abortado = true; try { if (xhr) xhr.abort(); } catch (e) {} } };
  };
  /* foto para postar: comprime no aparelho (lado maior 1280 px, JPEG 0,8; alvo < 400 KB) + miniatura 420 px */
  D.FOTO_MAX = 1280; D.FOTO_Q = 0.8; D.FOTO_ALVO = 400 * 1024;
  D.comprimirFoto = function (fileOuImg) {
    var abrir = fileOuImg instanceof Blob ? D.arquivoImg(fileOuImg) : Promise.resolve(fileOuImg);
    return abrir.then(function (img) {
      var tent = [[D.FOTO_MAX, D.FOTO_Q], [D.FOTO_MAX, 0.7], [1080, 0.68], [960, 0.62]];
      function vai(i) { return D.redimensionar(img, tent[i][0], tent[i][1]).then(function (b) { return b.size <= D.FOTO_ALVO || i === tent.length - 1 ? b : vai(i + 1); }); }
      return Promise.all([vai(0), D.redimensionar(img, 420, 0.75)]).then(function (r) { if (img._url) URL.revokeObjectURL(img._url); return { blob: r[0], thumb: r[1] }; });
    });
  };
  /* Envio de mídia de uma postagem, começa na hora em que a pessoa escolhe a foto:
     upload (com %) e verificação de nudez em paralelo. Estados: enviando | pronto | erro | bloqueado. */
  D.Envio = function (blob, thumb, video, aoMudar, semChecar) {   /* semChecar: a imagem já passou pelo detector (ex.: arte gerada de foto já conferida) */
    var E = { blob: blob, thumb: thumb, video: !!video, pct: 0, estado: 'enviando', erro: null, path: null, thumbPath: null, t0: Date.now(), tent: 0, checado: !!semChecar };
    var base = 'posts/' + D.uid() + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var ext = video ? ((blob.type || '').indexOf('webm') >= 0 ? '.webm' : (blob.type || '').indexOf('quicktime') >= 0 ? '.mov' : '.mp4') : (blob.type === 'image/png' ? '.png' : '.jpg');
    var ups = [];
    function mudou() { if (aoMudar) try { aoMudar(E); } catch (e) {} }
    E.iniciar = function () {
      E.estado = 'enviando'; E.erro = null; E.pct = 0; mudou();
      var tamT = thumb ? thumb.size : 0, tot = blob.size + tamT, pm = 0, pt = 0;
      var conta = function () { E.pct = Math.min(E.estado === 'pronto' ? 100 : 99, Math.round((pm * blob.size + pt * tamT) / tot)); mudou(); };
      var nome = base + '-' + (++E.tent);
      var pr = []; ups = [];
      if (!E.path) { var um = D.subirProgresso(nome + ext, blob, function (p) { pm = p; conta(); }); ups.push(um); pr.push(um.promise.then(function (p) { E.path = p; })); } else pm = 100;
      if (thumb && !E.thumbPath) { var ut = D.subirProgresso(nome + '-t.jpg', thumb, function (p) { pt = p; conta(); }); ups.push(ut); pr.push(ut.promise.then(function (p) { E.thumbPath = p; })); } else pt = 100;
      if (!E.checado) pr.push(E.checagem());
      E.promise = Promise.all(pr).then(function () {
        if (E.estado === 'bloqueado' || E.estado === 'cancelado') throw new Error(E.estado);
        E.estado = 'pronto'; E.pct = 100; E.t1 = Date.now(); mudou(); return E;
      }, function (e) {
        if (E.estado !== 'bloqueado' && E.estado !== 'cancelado') { E.estado = 'erro'; E.erro = D.erro(e); mudou(); }
        throw e;
      });
      E.promise.catch(function () {});
      return E.promise;
    };
    E.checagem = function () {
      return (video ? D.checarVideo(blob) : D.checarFoto(blob)).then(function (r) {
        E.checado = true;
        if (r.nudez) { E.estado = 'bloqueado'; E.cancelar(); mudou(); throw new Error('bloqueado'); }
      }, function (e) { if (E.estado === 'bloqueado') throw e; throw new Error('Não foi possível verificar ' + (video ? 'o vídeo' : 'a foto') + ' neste aparelho (' + D.erro(e) + ').'); });
    };
    /* espera ficar pronto (para o Publicar) */
    E.pronto = function () { return E.estado === 'pronto' ? Promise.resolve(E) : E.promise; };
    E.cancelar = function () {
      if (E.estado !== 'bloqueado') E.estado = 'cancelado';
      ups.forEach(function (u) { u.abortar(); });
      D.apagarArquivos([E.path, E.thumbPath]); E.path = E.thumbPath = null;
    };
    E.blobs = function () { return E.estado === 'pronto' ? { midiaPath: E.path, thumbPath: E.thumbPath, midia: blob, thumb: thumb } : { midia: blob, thumb: thumb }; };
    E.iniciar();
    return E;
  };
  D.apagarArquivos = function (paths, bucket) { paths = (paths || []).filter(Boolean); if (paths.length) D.sb.storage.from(bucket || C.pub).remove(paths).then(function () {}, function () {}); };

  /* ---------- imagens ---------- */
  D.carregarImg = function (src) {
    return new Promise(function (res, rej) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('Não deu para abrir a imagem.')); }; i.src = src; });
  };
  D.arquivoImg = function (file) {
    var u = URL.createObjectURL(file);
    return D.carregarImg(u).then(function (i) { i._url = u; return i; }, function (e) {
      if (window.createImageBitmap) return createImageBitmap(file).then(function (b) { var c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0); return c; });
      throw e;
    });
  };
  D.redimensionar = function (img, max, q, tipo) {
    var w = img.naturalWidth || img.videoWidth || img.width, h = img.naturalHeight || img.videoHeight || img.height, k = Math.min(1, max / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function (res) { c.toBlob(function (b) { res(b); }, tipo || 'image/jpeg', q || 0.86); });
  };

  /* ---------- DETECTOR DE NUDEZ (nsfwjs + TensorFlow.js, roda no aparelho; modelo MobileNetV2 "mid" servido junto do app) ---------- */
  var modeloP = null;
  D.nsfwCarregar = function () {
    if (modeloP) return modeloP;
    modeloP = new Promise(function (res, rej) {
      if (window.nsfwjs) return res();
      var s = document.createElement('script'); s.src = 'vendor/nsfw/nsfwjs.min.js'; s.onload = function () { res(); }; s.onerror = function () { rej(new Error('Não deu para carregar o verificador de imagens.')); };
      document.head.appendChild(s);
    }).then(function () { return nsfwjs.load(new URL('vendor/nsfw/mid/model.json', location.href).href, { type: 'graph', size: 224 }); });
    modeloP.catch(function () { modeloP = null; });
    return modeloP;
  };
  /* el = <img>/<canvas>/<video>. Devolve {nudez:bool, p:{Porn,Hentai,Sexy,Neutral,Drawing}} */
  D.nsfwClassificar = function (el) {
    return D.nsfwCarregar().then(function (m) { return m.classify(el, 5); }).then(function (pr) {
      var p = {}; pr.forEach(function (x) { p[x.className] = x.probability; });
      var lim = (D.set && D.set.nsfw_limite) || 0.55;
      var explicito = (p.Porn || 0) + (p.Hentai || 0);
      return { nudez: explicito >= lim || (p.Porn || 0) >= lim * 0.8, p: p };
    });
  };
  D.AVISO_NUDEZ = 'Esta imagem parece ter nudez ou conteúdo sexual. No We Pace não é permitido postar ou enviar nudez nem pornografia.';
  /* confere uma foto (Blob/File) */
  D.checarFoto = function (blob) {
    var u = URL.createObjectURL(blob);
    return D.carregarImg(u).then(function (i) { return D.nsfwClassificar(i); }).then(function (r) { URL.revokeObjectURL(u); return r; }, function (e) { URL.revokeObjectURL(u); throw e; });
  };
  /* confere 4 quadros de um vídeo (10%, 35%, 60%, 85%) */
  D.checarVideo = function (blob) {
    var u = URL.createObjectURL(blob), v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
    function quadro(t) {
      return new Promise(function (res, rej) {
        var to = setTimeout(function () { rej(new Error('O vídeo demorou para abrir.')); }, 15000);
        v.onseeked = function () { clearTimeout(to); var c = document.createElement('canvas'), k = 320 / Math.max(v.videoWidth, v.videoHeight, 1); c.width = Math.max(1, Math.round(v.videoWidth * k)); c.height = Math.max(1, Math.round(v.videoHeight * k)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); res(c); };
        v.currentTime = t;
      });
    }
    return new Promise(function (res, rej) { v.onloadedmetadata = function () { res(); }; v.onerror = function () { rej(new Error('Formato de vídeo não suportado neste aparelho.')); }; setTimeout(function () { rej(new Error('O vídeo demorou para abrir.')); }, 20000); }).then(function () {
      var dur = v.duration && isFinite(v.duration) ? v.duration : 1, ts = [0.1, 0.35, 0.6, 0.85].map(function (f) { return Math.max(0.05, dur * f); }), pior = null, nudez = false;
      return ts.reduce(function (p, t) {
        return p.then(function () { if (nudez) return; return quadro(t).then(D.nsfwClassificar).then(function (r) { if (r.nudez) nudez = true; if (!pior || (r.p.Porn || 0) > (pior.Porn || 0)) pior = r.p; }); });
      }, Promise.resolve()).then(function () { return { nudez: nudez, p: pior || {}, dur: dur, w: v.videoWidth, h: v.videoHeight }; });
    }).then(function (r) { URL.revokeObjectURL(u); return r; }, function (e) { URL.revokeObjectURL(u); throw e; });
  };
  /* passa pela checagem; mostra aviso e devolve false se bloquear */
  D.liberarMidia = function (blob, video) {
    carregando(true, 'Verificando ' + (video ? 'o vídeo' : 'a imagem') + '…');
    return (video ? D.checarVideo(blob) : D.checarFoto(blob)).then(function (r) {
      carregando(false);
      if (r.nudez) { aviso(D.AVISO_NUDEZ, '🚫 Não permitido'); return false; }
      return r;
    }, function (e) { carregando(false); aviso('Não foi possível verificar ' + (video ? 'o vídeo' : 'a imagem') + ' neste aparelho (' + D.erro(e) + '). Tente outro arquivo.'); return false; });
  };
  D.VIDEO_MAX_S = 60; D.VIDEO_MAX_B = 50 * 1024 * 1024;
  D.cortarVideo = function (file) {
    if (!window.Corte) return Promise.resolve(null);
    return Corte.cortar(file, D.VIDEO_MAX_S, D.VIDEO_MAX_B).then(function (r) { return r && r.blob ? new File([r.blob], 'corte.mp4', { type: file.type || 'video/mp4' }) : null; }, function () { return null; });
  };
  D.duracaoVideo = function (blob) {
    return new Promise(function (res) { var u = URL.createObjectURL(blob), v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = function () { var d = v.duration; URL.revokeObjectURL(u); res(d); }; v.onerror = function () { URL.revokeObjectURL(u); res(null); }; v.src = u; setTimeout(function () { res(null); }, 12000); });
  };

  /* ---------- confete dourado + troféu ---------- */
  D.confete = function (ms) {
    ms = ms || 4500;
    var c = document.createElement('canvas'); c.id = 'confete'; document.body.appendChild(c);
    var g = c.getContext('2d'), W = c.width = innerWidth * (devicePixelRatio || 1), H = c.height = innerHeight * (devicePixelRatio || 1), ps = [], cores = ['#ffcf4a', '#ffe58a', '#f5b700', '#fff3c4', '#d99a1e', '#ffd700'];
    for (var i = 0; i < 220; i++) ps.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.2, y: H * 0.45, vx: (Math.random() - 0.5) * W * 0.03, vy: -Math.random() * H * 0.035 - H * 0.008, r: 4 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, c: cores[i % cores.length] });
    var t0 = performance.now();
    (function f(t) {
      var k = (t - t0) / ms; g.clearRect(0, 0, W, H);
      ps.forEach(function (p) { p.vy += H * 0.0009; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = Math.max(0, 1 - k * k); g.fillStyle = p.c; g.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25); g.restore(); });
      if (k < 1) requestAnimationFrame(f); else c.remove();
    })(t0);
  };
  D.trofeu = function (titulo, texto, botoes) {
    return new Promise(function (res) {
      var o = document.createElement('div'); o.className = 'trofeu';
      o.innerHTML = '<div class="tc"><div class="ic">🏆</div><h2>' + U.esc(titulo) + '</h2><p>' + texto + '</p>' +
        (botoes || [['ok', 'Continuar']]).map(function (b) { return '<button class="b ' + (b[0] === 'ok' ? 'bo' : 'b2') + '" data-t="' + b[0] + '">' + U.esc(b[1]) + '</button>'; }).join('') + '</div>';
      document.body.appendChild(o); D.confete(5200); try { navigator.vibrate && navigator.vibrate([80, 60, 160]); } catch (e) {}
      U.$$('[data-t]', o).forEach(function (b) { b.onclick = function () { o.remove(); res(b.dataset.t); }; });
    });
  };
  return D;
})();
