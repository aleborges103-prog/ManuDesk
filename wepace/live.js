/* We Pace — LIVES (portado do FireLove, sem as restrições adultas): ao vivo + chat da live.
   WebRTC grátis: quem transmite manda o vídeo direto para cada espectador (P2P, um-para-muitos), sinalização pelo Supabase
   Realtime (canal "wp-live-<id>") e STUN público. Sem servidor de mídia/TURN: o limite de espectadores depende da internet de quem transmite
   (padrão 6, ajustável no ADM). Assistir é livre; fazer live segue o plano (com a cobrança desligada, todos podem). */
var Live = (function () {
  'use strict';
  var L = {};
  var ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  L.suportado = function () { return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };
  function tela(titulo, extra) {
    var o = document.createElement('div'); o.className = 'live-tela';
    o.innerHTML = '<video playsinline autoplay muted></video><div class="live-topo"><span class="live-ao">● AO VIVO</span><span class="live-tit"></span><span class="live-n"></span><button class="live-x">✕</button></div>' +
      '<div class="live-msgs"></div><div class="live-info"></div><div class="live-baixo"><input class="live-in" maxlength="200" placeholder="Comentar…"><button class="live-env">➤</button><button class="live-cor">🧡</button>' + (extra || '') + '</div>';
    U.$('.live-tit', o).textContent = titulo || ''; document.body.appendChild(o);
    var m = { el: o, fechar: function () { if (o.parentNode) o.parentNode.removeChild(o); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1); if (m.aoFechar) m.aoFechar(); } };
    MODAIS.push(m); U.$('.live-x', o).onclick = function () { m.fechar(); }; return m;
  }
  function addMsg(m, nome, txt) { var box = U.$('.live-msgs', m.el), d = document.createElement('div'); d.innerHTML = '<b>' + U.esc(nome) + '</b> ' + U.esc(txt); box.appendChild(d); while (box.children.length > 30) box.removeChild(box.firstChild); box.scrollTop = box.scrollHeight; }
  function coracao(m) { var h = document.createElement('span'); h.className = 'live-coracao'; h.textContent = '🧡'; h.style.right = (20 + Math.random() * 40) + 'px'; m.el.appendChild(h); setTimeout(function () { h.remove(); }, 2200); }
  function canal(id) { return sb.channel('wp-live-' + id, { config: { broadcast: { self: false, ack: false } } }); }
  function ligarComentarios(m, ch) {
    var enviar = function () { var inp = U.$('.live-in', m.el), t = inp.value.trim(); if (!t) return; inp.value = ''; addMsg(m, WP.me.nome, t); ch.send({ type: 'broadcast', event: 'sinal', payload: { t: 'msg', nome: WP.me.nome, txt: t } }); };
    U.$('.live-env', m.el).onclick = enviar; U.$('.live-in', m.el).onkeydown = function (e) { if (e.key === 'Enter') enviar(); };
    U.$('.live-cor', m.el).onclick = function () { coracao(m); ch.send({ type: 'broadcast', event: 'sinal', payload: { t: 'cor' } }); };
  }
  function abrirCamera(frente) { return navigator.mediaDevices.getUserMedia({ video: { facingMode: frente ? 'user' : 'environment', width: { ideal: 720 }, height: { ideal: 1280 } }, audio: true }); }
  function parar(s) { if (s) s.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); }
  function erroCam(e) { return e && e.name === 'NotAllowedError' ? 'Permita câmera e microfone para fazer live.' : e && e.name === 'NotFoundError' ? 'Câmera não encontrada.' : WP.erro(e); }
  L.transmitir = function (titulo) {
    if (!L.suportado()) return aviso('Este aparelho/navegador não suporta lives.');
    var max = (WP.set && WP.set.live_max) || 6, stream = null, live = null, ch = null, peers = {}, frente = true, fim = false, pingT = null;
    var m = tela(titulo, '<button class="live-vira">🔄</button>'), vid = U.$('video', m.el), info = U.$('.live-info', m.el); vid.classList.add('espelho'); info.textContent = 'Abrindo câmera e microfone…';
    function contar() { U.$('.live-n', m.el).textContent = '👁 ' + Object.keys(peers).length + '/' + max; }
    function fecharPeer(id) { if (peers[id]) { try { peers[id].close(); } catch (e) {} delete peers[id]; contar(); } }
    function sinal(p) { if (ch) ch.send({ type: 'broadcast', event: 'sinal', payload: p }); }
    function novo(v) {
      if (peers[v]) fecharPeer(v); if (Object.keys(peers).length >= max) return sinal({ t: 'cheio', to: v });
      var pc = new RTCPeerConnection(ICE); peers[v] = pc; stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      pc.onicecandidate = function (e) { if (e.candidate) sinal({ t: 'ice', to: v, c: e.candidate.toJSON() }); };
      pc.onconnectionstatechange = function () { if (/failed|closed|disconnected/.test(pc.connectionState)) setTimeout(function () { if (peers[v] === pc && /failed|closed|disconnected/.test(pc.connectionState)) fecharPeer(v); }, 4000); };
      pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { sinal({ t: 'offer', to: v, sdp: pc.localDescription.toJSON() }); }); contar();
    }
    function encerrar() {
      if (fim) return; fim = true; clearInterval(pingT); sinal({ t: 'fim' }); Object.keys(peers).forEach(fecharPeer); parar(stream);
      if (live) sb.from('lives').update({ status: 'fim', ended_at: new Date().toISOString() }).eq('id', live.id).then(function () {});
      setTimeout(function () { if (ch) sb.removeChannel(ch); }, 500);
    }
    m.aoFechar = encerrar; window.addEventListener('pagehide', encerrar);
    function ligarCamera() {
      return abrirCamera(frente).then(function (s) {
        var antigo = stream; stream = s; vid.srcObject = s; vid.play().catch(function () {}); vid.classList.toggle('espelho', frente);
        Object.keys(peers).forEach(function (k) { peers[k].getSenders().forEach(function (snd) { var nt = s.getTracks().filter(function (t) { return snd.track && t.kind === snd.track.kind; })[0]; if (nt) snd.replaceTrack(nt); }); });
        parar(antigo);
      });
    }
    U.$('.live-vira', m.el).onclick = function () { frente = !frente; ligarCamera().catch(function (e) { toast(erroCam(e)); }); };
    ligarCamera().then(function () { info.textContent = 'Iniciando a live…'; return sb.from('lives').insert({ user_id: WP.uid(), titulo: titulo || null }).select().single(); }).then(function (r) {
      if (r.error) throw r.error; live = r.data; L._ultima = live.id; ch = canal(live.id);
      ch.on('broadcast', { event: 'sinal' }, function (msg) {
        var p = msg.payload || {};
        if (p.t === 'join' && p.from) novo(p.from);
        else if (p.t === 'answer' && peers[p.from]) peers[p.from].setRemoteDescription(p.sdp).catch(function () {});
        else if (p.t === 'ice' && p.to === 'host' && peers[p.from]) peers[p.from].addIceCandidate(p.c).catch(function () {});
        else if (p.t === 'leave') fecharPeer(p.from); else if (p.t === 'msg') addMsg(m, p.nome, p.txt); else if (p.t === 'cor') coracao(m);
      });
      ch.subscribe(function (st) {
        if (st === 'SUBSCRIBED') { info.textContent = 'Você está AO VIVO. Até ' + max + ' pessoas assistindo (o vídeo sai direto do seu aparelho).'; sinal({ t: 'inicio' }); setTimeout(function () { info.textContent = ''; }, 6000); pingT = setInterval(function () { sb.rpc('live_ping', { p_id: live.id }); }, 45000); }
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') info.textContent = 'Falha na conexão da live (' + st + ').';
      });
      ligarComentarios(m, ch); contar();
    }).catch(function (e) { info.textContent = e && e.name ? erroCam(e) : WP.erro(e); parar(stream); });
    return m;
  };
  L.assistir = function (liveId) {
    if (!L.suportado()) return aviso('Este aparelho/navegador não suporta lives.');
    sb.from('lives').select('*,autor:profiles!lives_user_id_fkey(' + SEL_AUTOR + ')').eq('id', liveId).maybeSingle().then(function (r) {
      var live = r.data; if (!live || live.status !== 'ao_vivo') return aviso('Esta live já terminou.');
      var pc = null, ch = null, recebeu = false, tent = 0, timer = null, saiu = false, eu = WP.uid() + '-' + Math.random().toString(36).slice(2, 6);
      var m = tela((live.autor ? live.autor.nome : 'Live') + (live.titulo ? ' · ' + live.titulo : ''), '<button class="live-som">🔇 Som</button>'), vid = U.$('video', m.el), info = U.$('.live-info', m.el);
      info.textContent = 'Conectando à live…';
      U.$('.live-som', m.el).onclick = function () { vid.muted = !vid.muted; vid.play().catch(function () {}); this.textContent = vid.muted ? '🔇 Som' : '🔊 Som'; };
      function sinal(p) { p.from = eu; if (ch) ch.send({ type: 'broadcast', event: 'sinal', payload: p }); }
      function sair() { if (saiu) return; saiu = true; clearInterval(timer); sinal({ t: 'leave' }); try { if (pc) pc.close(); } catch (e) {} setTimeout(function () { if (ch) sb.removeChannel(ch); }, 400); }
      m.aoFechar = sair; window.addEventListener('pagehide', sair);
      ch = canal(live.id);
      ch.on('broadcast', { event: 'sinal' }, function (msg) {
        var p = msg.payload || {};
        if (p.t === 'offer' && p.to === eu) {
          recebeu = true; clearInterval(timer); try { if (pc) pc.close(); } catch (e) {}
          pc = new RTCPeerConnection(ICE);
          pc.ontrack = function (e) { vid.srcObject = e.streams[0]; vid.play().catch(function () {}); info.textContent = ''; };
          pc.onicecandidate = function (e) { if (e.candidate) sinal({ t: 'ice', to: 'host', c: e.candidate.toJSON() }); };
          pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed') info.textContent = 'Não foi possível conectar (a rede bloqueia conexão direta). Tente em outra rede/Wi-Fi.'; };
          pc.setRemoteDescription(p.sdp).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(function () { sinal({ t: 'answer', sdp: pc.localDescription.toJSON() }); });
        } else if (p.t === 'ice' && p.to === eu && pc) pc.addIceCandidate(p.c).catch(function () {});
        else if (p.t === 'cheio' && p.to === eu) { clearInterval(timer); info.textContent = 'Live lotada no momento. Tente daqui a pouco.'; }
        else if (p.t === 'fim') { info.textContent = 'A live terminou.'; vid.srcObject = null; }
        else if (p.t === 'inicio' && !recebeu) sinal({ t: 'join' });
        else if (p.t === 'msg') addMsg(m, p.nome, p.txt); else if (p.t === 'cor') coracao(m);
      });
      ch.subscribe(function (st) {
        if (st === 'SUBSCRIBED') { sinal({ t: 'join' }); timer = setInterval(function () { if (recebeu) return clearInterval(timer); if (++tent > 6) { clearInterval(timer); info.textContent = 'Quem transmite não respondeu. A live pode ter acabado.'; return; } sinal({ t: 'join' }); }, 3000); }
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') info.textContent = 'Falha de conexão com a live.';
      });
      ligarComentarios(m, ch);
    });
  };
  function aoVivo() { return sb.from('lives').select('*,autor:profiles!lives_user_id_fkey(' + SEL_AUTOR + ')').eq('status', 'ao_vivo').gte('visto_em', new Date(Date.now() - 120000).toISOString()).order('created_at', { ascending: false }).limit(30); }
  L.faixa = function (el) {
    if (!el) return;
    aoVivo().then(function (r) {
      var l = (r.data || []).filter(function (x) { return x.autor; }); if (!l.length) { el.innerHTML = ''; return; }
      el.innerHTML = '<div class="live-strip">' + l.map(function (x) { return '<div class="li" data-lv="' + x.id + '">' + WP.avatar(x.autor) + '<div>🔴 ' + U.esc(x.autor.nome.split(' ')[0]) + '</div></div>'; }).join('') + '</div>';
      U.$$('[data-lv]', el).forEach(function (d) { d.onclick = function () { L.assistir(d.dataset.lv); }; });
    });
  };
  window.telaLives = function () {
    casca('Lives', '<button class="b" id="lvn" style="margin-top:0">🔴 Fazer uma live</button><p class="mu xs">Mostre seu treino ao vivo. Proibido nudez/pornografia (denúncia = banimento). Até ' + ((WP.set && WP.set.live_max) || 6) + ' pessoas por live (o vídeo sai direto do seu celular).</p><div class="card" id="lvl"><span class="spin"></span></div>', { voltar: true });
    U.$('#lvn').onclick = function () {
      if (!WP.exigir('live', 'Fazer live')) return;
      perguntar('Nova live', [{ id: 't', rotulo: 'Título (opcional)', ph: 'Ex.: Treino de tiros na Ponta Negra' }], 'Começar').then(function (r) { if (r) L.transmitir((r.t || '').trim()); });
    };
    aoVivo().then(function (r) {
      var l = (r.data || []).filter(function (x) { return x.autor; }), el = U.$('#lvl'); if (!el) return;
      el.innerHTML = l.length ? l.map(function (x) { return '<div class="conv" data-lv="' + x.id + '">' + WP.avatar(x.autor) + '<div class="t"><b>🔴 ' + nomeP(x.autor) + '</b><span>' + U.esc(x.titulo || 'Ao vivo') + ' · desde ' + U.hora(x.created_at) + '</span></div></div>'; }).join('') : '<div class="vazio">Ninguém ao vivo agora.</div>';
      U.$$('[data-lv]', el).forEach(function (d) { d.onclick = function () { L.assistir(d.dataset.lv); }; });
    });
  };
  return L;
})();
