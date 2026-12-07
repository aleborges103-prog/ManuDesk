/* We Pace — ponte com o APP ANDROID (WPNative, só existe dentro do APK br.wepace.app).
   Sem a ponte (iPhone, navegador, PC) nada aqui muda o comportamento: o app usa navigator.geolocation e Web Share.
   Com a ponte: GPS por serviço em primeiro plano (grava com a tela apagada), compartilhar imagem por intent,
   salvar PNG na galeria, Voltar com a caixa da marca, atualizador do APK. */
var Nativo = (function () {
  'use strict';
  var N = window.WPNative || null;
  var X = { tem: !!N, N: N, ouv: {} };
  X.APK_URL = (window.WP_CFG && WP_CFG.apk) || 'https://is.gd/wepaceapk';
  X.android = /Android/i.test(navigator.userAgent || '');
  X.ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (/Macintosh/.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1);
  X.on = function (tipo, fn) { (X.ouv[tipo] = X.ouv[tipo] || []).push(fn); };
  X.off = function (tipo, fn) { X.ouv[tipo] = (X.ouv[tipo] || []).filter(function (f) { return f !== fn; }); };
  X.uma = function (tipo, ms) {
    return new Promise(function (res) {
      var t = null, fn = function (d) { X.off(tipo, fn); clearTimeout(t); res(d); };
      X.on(tipo, fn); if (ms) t = setTimeout(function () { fn(undefined); }, ms);
    });
  };
  /* o Java chama window.wpNativoEvt('gps'|'volta'|'perm'|'galeria', dado) */
  window.wpNativoEvt = function (tipo, dado) { (X.ouv[tipo] || []).slice().forEach(function (f) { try { f(dado); } catch (e) { setTimeout(function () { throw e; }); } }); };
  function json(s, padrao) { try { return JSON.parse(s); } catch (e) { return padrao; } }

  X.gps = {
    disponivel: function () { return !!(N && N.gpsIniciar); },
    permissao: function () { try { return N.gpsPermissao(); } catch (e) { return 'nao'; } },
    ligado: function () { try { return N.gpsLigado(); } catch (e) { return true; } },
    pedirPermissao: function () { var p = X.uma('perm', 120000); N.pedirPermissoesGps(); return p.then(function (r) { return r || X.gps.permissao(); }); },
    iniciar: function (id) { try { return json(N.gpsIniciar(String(id)), { ok: false, erro: 'json' }); } catch (e) { return { ok: false, erro: String(e && e.message || e) }; } },
    pausar: function () { try { N.gpsPausar(); } catch (e) {} },
    parar: function () { try { N.gpsParar(); } catch (e) {} },
    status: function () { try { return json(N.gpsStatus(), null); } catch (e) { return null; } },
    /* [[seq, lat, lng, acc, ts], ...] com seq > desde */
    pontos: function (desde) { try { return json(N.gpsPontos(desde || 0), []); } catch (e) { return []; } },
    confirmar: function (seq) { try { if (seq > 0) N.gpsConfirmar(seq); } catch (e) {} },
    bateriaOk: function () { try { return N.bateriaLiberada(); } catch (e) { return true; } },
    pedirBateria: function () { var p = X.uma('volta', 30000); try { N.pedirBateria(); } catch (e) {} return p; }
  };

  /* Antes de gravar: permissão de localização PRECISA (+ notificações), GPS do celular ligado e, uma vez, a isenção de
     otimização de bateria (com explicação). Devolve Promise<boolean> (true = pode gravar pelo serviço nativo). */
  X.prepararGps = function () {
    if (!X.gps.disponivel()) return Promise.resolve(false);
    return Promise.resolve().then(function () {
      var p = X.gps.permissao();
      if (p === 'ok') return true;
      return dlgMarca({ titulo: 'Localização precisa', msg: 'Para gravar a corrida o We Pace usa o GPS do celular. Na próxima tela, permita a localização com "Precisa" ligado (e as notificações: elas mostram que a corrida está gravando com a tela apagada).', ok: 'Continuar', cancelar: 'Agora não' }).then(function (s) {
        if (!s) return false;
        return X.gps.pedirPermissao().then(function (r) {
          if (r === 'ok') return true;
          return dlgMarca({ titulo: r === 'aprox' ? 'Localização aproximada' : 'Sem permissão de localização',
            msg: r === 'aprox' ? 'Com a localização "aproximada" a distância sai errada. Abra os ajustes do We Pace › Permissões › Local e ligue "Usar local preciso".' : 'Sem a localização o We Pace não consegue gravar a corrida. Abra os ajustes do We Pace › Permissões › Local e escolha "Permitir durante o uso do app".',
            ok: 'Abrir ajustes', cancelar: 'Agora não' }).then(function (a) { if (a) try { N.abrirAjustesApp(); } catch (e) {} return false; });
        });
      });
    }).then(function (ok) {
      if (!ok) return false;
      if (!X.gps.ligado()) {
        return dlgMarca({ titulo: 'GPS desligado', msg: 'A localização do celular está desligada. Ligue a "Localização" para gravar a corrida.', ok: 'Abrir ajustes', cancelar: 'Cancelar' }).then(function (a) { if (a) try { N.abrirAjustesLocalizacao(); } catch (e) {} return false; });
      }
      if (X.gps.bateriaOk() || SafeLS.getItem('wp-bat-pediu')) return true;
      SafeLS.setItem('wp-bat-pediu', '1');
      return dlgMarca({ titulo: 'Gravar com a tela apagada', msg: 'Para o GPS não parar quando a tela apaga, o Android precisa deixar o We Pace rodar sem a "otimização de bateria". Na próxima tela, toque em "Permitir". O GPS só fica ligado enquanto você grava uma corrida (aparece a notificação "We Pace gravando corrida").', ok: 'Permitir', cancelar: 'Agora não' }).then(function (s) {
        if (!s) return true;
        return X.gps.pedirBateria().then(function () { return true; });
      });
    });
  };

  /* ---------- imagens: compartilhar (intent do Android) e salvar na galeria ---------- */
  X.b64 = function (blob) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = rej; r.readAsDataURL(blob); });
  };
  X.salvarImagem = function (blob, nome) {
    if (!N) return Promise.resolve(false);
    return X.b64(blob).then(function (b) { return N.salvarImagem(b, blob.type || 'image/png', nome || ('wepace-' + Date.now() + '.png')); });
  };
  if (N) {
    /* A WebView não tem Web Share: o navigator.share vira o "Compartilhar" do Android (imagem + texto, ou só texto). */
    var share = function (d) {
      d = d || {};
      var f = d.files && d.files[0];
      var texto = [d.text, d.url].filter(Boolean).join(' ');
      if (f) return X.b64(f).then(function (b) { if (!N.compartilhar(b, f.type || 'image/png', f.name || 'wepace.png', texto)) throw new Error('Não deu para compartilhar.'); });
      if (!N.compartilharTexto(d.title || 'We Pace', texto || d.title || '')) return Promise.reject(new Error('Não deu para compartilhar.'));
      return Promise.resolve();
    };
    var podeShare = function (d) { return !(d && d.files && d.files.length) || Array.prototype.every.call(d.files, function (f) { return /^image\/(png|jpe?g|webp)$/.test(f.type || '') || (!!N.compartilharPara && /^video\/(mp4|webm)/.test(f.type || '')); }); };
    try { Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true }); } catch (e) { try { navigator.share = share; } catch (x) {} }
    try { Object.defineProperty(navigator, 'canShare', { value: podeShare, configurable: true, writable: true }); } catch (e) { try { navigator.canShare = podeShare; } catch (x) {} }
    document.documentElement.classList.add('apk');
  }
  /* 1.1: compartilhar direto num app (pacote). Devolve Promise<boolean> (false = app não instalado / APK antigo) */
  X.PACOTES = { instagram: 'com.instagram.android', facebook: 'com.facebook.katana', whatsapp: 'com.whatsapp' };
  X.compartilharPara = function (blob, nome, texto, pacote) {
    if (!N || !N.compartilharPara) return Promise.resolve(false);
    return X.b64(blob).then(function (b) { return !!N.compartilharPara(b, blob.type || 'image/png', nome, texto || '', pacote); });
  };
  X.instalado = function (pk) { try { return !!(N && N.appInstalado && N.appInstalado(pk)); } catch (e) { return false; } };
  X.versao = function () { try { return N ? N.versao() : ''; } catch (e) { return ''; } };
  X.procurarAtualizacao = function () { try { N.updCheck(); } catch (e) {} };
  X.sair = function () { try { N.sair(); return true; } catch (e) { return false; } };
  return X;
})();
