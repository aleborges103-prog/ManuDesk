/* FireLove — Lives (só Premium transmite e assiste).
   WebRTC grátis: quem transmite manda o vídeo direto para cada espectador (um-para-muitos, P2P),
   com sinalização pelo Supabase Realtime (canal privado "live:<id>", liberado só para Premium pelo banco)
   e STUN público. Sem servidor de mídia/TURN: o limite de espectadores depende da internet de quem transmite. */
var Live = (function () {
  var L = {};
  var ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  L.suportado = function () { return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };

  /* 1.7.3: marca = {apelido, leve}: marca d'água só na TELA (logo + @ de quem transmite na diagonal + FireLove no canto),
     por cima do vídeo e sem toques (pointer-events none), para aparecer em gravação/print de quem assiste.
     A transmissão WebRTC não é alterada (nada de canvas/recodificar no aparelho de quem transmite). */
  function tela(titulo, extra, marca) {
    var o = document.createElement('div'); o.className = 'live-tela';
    o.innerHTML = '<video playsinline autoplay muted></video>' + (marca && !marca.semAutor && window.FL && FL.marcaVideoHtml ? '<div class="wm-v live-wm' + (marca.leve ? ' leve' : '') + '" aria-hidden="true">' + FL.marcaVideoHtml(marca.apelido) + '</div>' : '') + (marca && marca.esp && window.FL && FL.espHtml ? FL.espHtml(marca.esp) + FL.espAvisoHtml(marca.esp) : '') + '<div class="live-topo"><span class="live-badge">● AO VIVO</span><span class="live-n">👁 0</span><b class="live-tit"></b><button class="live-x" aria-label="Fechar">✕</button></div>' +
      '<div class="live-msgs"></div><div class="live-info"></div>' +
      '<div class="live-baixo"><input class="live-in" maxlength="200" placeholder="Comentar…"><button class="live-env">➤</button><button class="live-cor">❤️</button>' + (extra || '') + '</div>';
    U.$('.live-tit', o).textContent = titulo || '';
    document.body.appendChild(o);
    var m = { el: o, fechar: function () { if (o.parentNode) o.parentNode.removeChild(o); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1); if (m.aoFechar) m.aoFechar(); } };
    MODAIS.push(m);
    U.$('.live-x', o).onclick = function () { m.fechar(); };
    return m;
  }
  function addMsg(m, nome, txt, premium) {
    var box = U.$('.live-msgs', m.el), d = document.createElement('div');
    d.innerHTML = '<b>' + U.esc(nome) + (premium ? ' <span class="estrela">★</span>' : '') + '</b> ' + U.esc(txt);
    box.appendChild(d); while (box.children.length > 30) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }
  function coracao(m) {
    var h = document.createElement('span'); h.className = 'live-coracao'; h.textContent = '❤️';
    h.style.right = (20 + Math.random() * 40) + 'px'; m.el.appendChild(h); setTimeout(function () { h.remove(); }, 2200);
  }
  function canal(sb, id) {
    try { var tk = sb.auth && sb.auth.getSession; } catch (e) {}
    return sb.auth.getSession().then(function (r) {
      if (r.data && r.data.session && sb.realtime && sb.realtime.setAuth) sb.realtime.setAuth(r.data.session.access_token);
      return sb.channel('live:' + id, { config: { private: true, broadcast: { self: false, ack: false } } });
    });
  }
  function ligarComentarios(sb, m, ch, me, liveId) {
    var enviar = function () {
      var inp = U.$('.live-in', m.el), t = inp.value.trim(); if (!t) return;
      if (!FL.textoOk(t, 'live')) return;
      sb.from('fl_live_comments').insert({ live_id: liveId, user_id: me.id, texto: t }).then(function (r) {
        if (r.error) return toast(FL.erro(r.error));
        inp.value = ''; addMsg(m, me.apelido, t, FL.isPremium(me));
        ch.send({ type: 'broadcast', event: 'sinal', payload: { t: 'msg', nome: me.apelido, txt: t, p: FL.isPremium(me) } });
      });
    };
    U.$('.live-env', m.el).onclick = enviar;
    U.$('.live-in', m.el).onkeydown = function (e) { if (e.key === 'Enter') enviar(); };
    U.$('.live-cor', m.el).onclick = function () { coracao(m); ch.send({ type: 'broadcast', event: 'sinal', payload: { t: 'cor' } }); };
  }

  /* ---------- Transmitir ---------- */
  L.transmitir = function (sb, me, titulo, maxViewers, op) {
    if (!L.suportado()) return aviso('Este aparelho/navegador não suporta lives.');
    maxViewers = maxViewers || 6;
    var stream = null, live = null, ch = null, peers = {}, frente = true, encerrado = false;
    var m = tela(titulo, '<button class="live-vira">🔄</button>', op && op.marca ? { apelido: me.apelido, leve: true } : null);   /* 1.7.3: versão leve na própria prévia */
    var vid = U.$('video', m.el); vid.classList.add('espelho');
    var info = U.$('.live-info', m.el);
    info.textContent = 'Abrindo câmera e microfone…';
    function contar() {
      var n = Object.keys(peers).length;
      U.$('.live-n', m.el).textContent = '👁 ' + n + '/' + maxViewers;
      if (live && n > (live.pico || 0)) { live.pico = n; sb.from('fl_lives').update({ pico: n }).eq('id', live.id).then(function () {}); }
    }
    function fecharPeer(id) { if (peers[id]) { try { peers[id].close(); } catch (e) {} delete peers[id]; contar(); } }
    function sinal(p) { if (ch) ch.send({ type: 'broadcast', event: 'sinal', payload: p }); }
    function novoEspectador(vid2) {
      if (peers[vid2]) fecharPeer(vid2);
      if (Object.keys(peers).length >= maxViewers) return sinal({ t: 'cheio', to: vid2 });
      var pc = new RTCPeerConnection(ICE); peers[vid2] = pc;
      stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      pc.onicecandidate = function (e) { if (e.candidate) sinal({ t: 'ice', to: vid2, c: e.candidate.toJSON() }); };
      pc.onconnectionstatechange = function () { if (/failed|closed|disconnected/.test(pc.connectionState)) setTimeout(function () { if (peers[vid2] === pc && /failed|closed|disconnected/.test(pc.connectionState)) fecharPeer(vid2); }, 4000); };
      pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { sinal({ t: 'offer', to: vid2, sdp: pc.localDescription.toJSON() }); });
      contar();
    }
    /* 1.4: a cada ~20 s confere um quadro da câmera (idade estimada no aparelho). Criança/menor em 2 quadros seguidos = encerra a live. */
    var vigia = null;
    function vigiarIdade() {
      if (vigia || !FL.checarIdade || !FL.filtros.fotos) return;   /* 1.5: só com o Filtro de fotos ligado no ADM */
      var ocupado = false;
      function amostra() {
        if (encerrado || ocupado || !vid.videoWidth) return Promise.resolve(null);
        ocupado = true;
        return FL.checarIdade(vid).then(function (r) { ocupado = false; return r; }, function () { ocupado = false; return null; });
      }
      function rodada() {
        amostra().then(function (r) {
          if (!r || r.status !== 'bloqueio' || encerrado) return;
          setTimeout(function () {
            amostra().then(function (r2) {
              if (!r2 || r2.status !== 'bloqueio' || encerrado) return;
              if (window.FL_APP_IDADE) FL_APP_IDADE.bloquearMenor('live', r2, true);
              m.fechar();
              aviso('A live foi encerrada: detectamos uma criança ou menor de idade na câmera.\n\n' + FL.MSG_MENOR + ' Lives com menores levam ao banimento da conta.', '🚫 Live encerrada');
            });
          }, 2000);
        });
      }
      setTimeout(rodada, 3000);
      vigia = setInterval(rodada, 20000);
    }
    L._vigiaIdade = function () { return !!vigia; };
    function encerrar() {
      if (encerrado) return; encerrado = true;
      if (vigia) { clearInterval(vigia); vigia = null; }
      sinal({ t: 'fim' });
      Object.keys(peers).forEach(fecharPeer);
      FL.pararStream(stream);
      if (live) sb.from('fl_lives').update({ status: 'encerrada', ended_at: new Date().toISOString() }).eq('id', live.id).then(function () {});
      setTimeout(function () { if (ch) sb.removeChannel(ch); }, 500);
    }
    m.aoFechar = encerrar;
    window.addEventListener('pagehide', encerrar);
    function ligarCamera() {
      return FL.abrirCamera(frente, true).then(function (s) {
        var antigo = stream; stream = s; vid.srcObject = s; vid.play().catch(function () {}); vid.classList.toggle('espelho', frente);
        Object.keys(peers).forEach(function (k) {
          peers[k].getSenders().forEach(function (snd) { var nt = s.getTracks().filter(function (t) { return snd.track && t.kind === snd.track.kind; })[0]; if (nt) snd.replaceTrack(nt); });
        });
        if (antigo) FL.pararStream(antigo);
      });
    }
    U.$('.live-vira', m.el).onclick = function () { frente = !frente; ligarCamera().catch(function (e) { toast(FL.erroCamera(e)); }); };
    ligarCamera().then(function () {
      info.textContent = 'Iniciando a live…';
      return sb.from('fl_lives').insert({ user_id: me.id, titulo: titulo || null }).select().single();
    }).then(function (r) {
      if (r.error) throw r.error;
      live = r.data;
      return canal(sb, live.id);
    }).then(function (c) {
      ch = c;
      ch.on('broadcast', { event: 'sinal' }, function (msg) {
        var p = msg.payload || {};
        if (p.t === 'join' && p.from) novoEspectador(p.from);
        else if (p.t === 'answer' && peers[p.from]) peers[p.from].setRemoteDescription(p.sdp).catch(function () {});
        else if (p.t === 'ice' && p.to === 'host' && peers[p.from]) peers[p.from].addIceCandidate(p.c).catch(function () {});
        else if (p.t === 'leave') fecharPeer(p.from);
        else if (p.t === 'msg') addMsg(m, p.nome, p.txt, p.p);
        else if (p.t === 'cor') coracao(m);
      });
      ch.subscribe(function (st) {
        if (st === 'SUBSCRIBED') { vigiarIdade(); info.textContent = 'Você está AO VIVO. Até ' + maxViewers + ' espectadores (vídeo vai direto do seu aparelho).'; sinal({ t: 'inicio' }); setTimeout(function () { info.textContent = ''; }, 6000); }
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') info.textContent = 'Falha na conexão da live (' + st + ').';
      });
      ligarComentarios(sb, m, ch, me, live.id);
    }).catch(function (e) {
      info.textContent = e && e.name ? FL.erroCamera(e) : FL.erro(e);
      FL.pararStream(stream);
    });
    return m;
  };

  /* ---------- Assistir ---------- */
  L.assistir = function (sb, me, live, autor, op) {
    if (!L.suportado()) return aviso('Este aparelho/navegador não suporta lives.');
    var pc = null, ch = null, recebeu = false, tent = 0, timer = null, saiu = false;
    var m = tela((autor ? autor.apelido : 'Live') + (live.titulo ? ' · ' + live.titulo : ''), '<button class="live-som">🔇 Ativar som</button>', op && (op.marca || op.esp) ? { apelido: autor ? autor.apelido : 'FireLove', esp: op.esp || null, semAutor: !op.marca } : null);   /* 1.7.5: esp = marca de quem assiste */
    var vid = U.$('video', m.el), info = U.$('.live-info', m.el);
    info.textContent = 'Conectando à live…';
    U.$('.live-som', m.el).onclick = function () { vid.muted = !vid.muted; vid.play().catch(function () {}); this.textContent = vid.muted ? '🔇 Ativar som' : '🔊 Som ligado'; };
    function sinal(p) { p.from = me.id; if (ch) ch.send({ type: 'broadcast', event: 'sinal', payload: p }); }
    function sair() {
      if (saiu) return; saiu = true; clearInterval(timer); sinal({ t: 'leave' });
      try { if (pc) pc.close(); } catch (e) {}
      setTimeout(function () { if (ch) sb.removeChannel(ch); }, 400);
    }
    m.aoFechar = sair;
    window.addEventListener('pagehide', sair);
    canal(sb, live.id).then(function (c) {
      ch = c;
      ch.on('broadcast', { event: 'sinal' }, function (msg) {
        var p = msg.payload || {};
        if (p.t === 'offer' && p.to === me.id) {
          recebeu = true; clearInterval(timer);
          try { if (pc) pc.close(); } catch (e) {}
          pc = new RTCPeerConnection(ICE);
          pc.ontrack = function (e) { vid.srcObject = e.streams[0]; vid.play().catch(function () {}); info.textContent = ''; };
          pc.onicecandidate = function (e) { if (e.candidate) sinal({ t: 'ice', to: 'host', c: e.candidate.toJSON() }); };
          pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed') info.textContent = 'Não foi possível conectar (rede bloqueia conexão direta). Tente em outra rede/Wi-Fi.'; };
          pc.setRemoteDescription(p.sdp).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); })
            .then(function () { sinal({ t: 'answer', sdp: pc.localDescription.toJSON() }); });
        } else if (p.t === 'ice' && p.to === me.id && pc) pc.addIceCandidate(p.c).catch(function () {});
        else if (p.t === 'cheio' && p.to === me.id) { clearInterval(timer); info.textContent = 'Live lotada no momento (limite de espectadores). Tente daqui a pouco.'; }
        else if (p.t === 'fim') { info.textContent = 'A live terminou.'; vid.srcObject = null; }
        else if (p.t === 'inicio' && !recebeu) sinal({ t: 'join' });
        else if (p.t === 'msg') addMsg(m, p.nome, p.txt, p.p);
        else if (p.t === 'cor') coracao(m);
      });
      ch.subscribe(function (st) {
        if (st === 'SUBSCRIBED') {
          sinal({ t: 'join' });
          timer = setInterval(function () { if (recebeu) return clearInterval(timer); if (++tent > 6) { clearInterval(timer); info.textContent = 'Quem transmite não respondeu. A live pode ter acabado.'; return; } sinal({ t: 'join' }); }, 3000);
        } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') info.textContent = 'Sem acesso à live (exclusivo Premium) ou falha de conexão.';
      });
      ligarComentarios(sb, m, ch, me, live.id);
    });
    return m;
  };
  return L;
})();
