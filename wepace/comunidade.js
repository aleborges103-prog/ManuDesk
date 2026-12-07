/* We Pace — aba GRUPOS: grupos de corrida (feed, chat, encontros, ranking semanal, competições, membros), encontros (corrida em grupo
   marcada no mapa) e Corridas do mês (eventos cadastrados no ADM). */
(function () {
  'use strict';
  var SEG = [['grupos', '👥 Grupos'], ['encontros', '📍 Encontros'], ['eventos', '🗓️ Corridas do mês']];
  window.abaGrupos = function (seg) {
    seg = seg || S.gseg || 'grupos'; S.gseg = seg;
    casca('Comunidade', '<div class="seg">' + SEG.map(function (s) { return '<button data-gs="' + s[0] + '" class="' + (s[0] === seg ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div><div id="gc"></div>');
    U.$$('[data-gs]').forEach(function (b) { b.onclick = function () { abaGrupos(b.dataset.gs); }; });
    if (!WP.online()) { (U.$('#gc') || {}).innerHTML = '<div class="vazio">📡 Sem internet. Grupos, encontros e eventos precisam de conexão.</div>'; return; }
    ({ grupos: listaGrupos, encontros: listaEncontros, eventos: listaEventos })[seg](U.$('#gc'));
  };
  /* ================= GRUPOS ================= */
  /* 1.1: filtro por nível do corredor */
  function chipsNivel(chave) {
    var v = S[chave] || '';
    return '<div class="chips fnivel" data-fn="' + chave + '" style="margin-top:8px"><button data-nv="" class="' + (v ? '' : 'on') + '">Todos os níveis</button>' + (WP.niveis || []).filter(function (n) { return n.ativo !== false; }).map(function (n) { return '<button data-nv="' + U.esc(n.id) + '" class="' + (v === n.id ? 'on' : '') + '">' + U.esc(n.nome) + '</button>'; }).join('') + '</div>';
  }
  function ligarChips(el, chave, fn) { U.$$('[data-fn="' + chave + '"] [data-nv]', el).forEach(function (b) { b.onclick = function () { S[chave] = b.dataset.nv; U.$$('[data-fn="' + chave + '"] [data-nv]', el).forEach(function (x) { x.classList.toggle('on', x === b); }); fn(); }; }); }
  function selNivel(id, v) { return '<select id="' + id + '"><option value="">Todos os níveis</option>' + (WP.niveis || []).filter(function (n) { return n.ativo !== false || n.id === v; }).map(function (n) { return '<option value="' + U.esc(n.id) + '"' + (n.id === v ? ' selected' : '') + '>' + U.esc(n.nome) + '</option>'; }).join('') + '</select>'; }
  window.chipsNivel = chipsNivel;
  function listaGrupos(el) {
    el.innerHTML = '<button class="b" id="gnovo" style="margin:0 0 12px">➕ Criar grupo</button><input id="gq" placeholder="Buscar grupo ou cidade">' + chipsNivel('grNivel') + '<div id="gl" style="margin-top:12px"><div class="vazio"><span class="spin"></span></div></div>';
    U.$('#gnovo').onclick = function () { if (WP.exigir('grupos', 'Grupos')) editarGrupo(); };
    var tm; U.$('#gq').oninput = function () { clearTimeout(tm); tm = setTimeout(carregar, 250); };
    function carregar() {
      var t = U.$('#gq').value.trim();
      var q = sb.from('grupos').select('*,grupo_membros(count)').order('created_at', { ascending: false }).limit(60);
      if (t) q = q.or('nome.ilike.%' + escLike(t) + '%,cidade.ilike.%' + escLike(t) + '%');
      if (S.grNivel) q = q.or('nivel.eq.' + S.grNivel + ',nivel.is.null');
      Promise.all([q, sb.from('grupo_membros').select('grupo_id,status').eq('user_id', WP.uid())]).then(function (r) {
        var meus = {}; (r[1].data || []).forEach(function (m) { meus[m.grupo_id] = m.status; });
        var l = (r[0].data || []).sort(function (a, b) { return (meus[b.id] ? 1 : 0) - (meus[a.id] ? 1 : 0) || (a.cidade === WP.me.cidade ? -1 : 0); });
        (U.$('#gl') || {}).innerHTML = l.length ? l.map(function (g) {
          return '<div class="card conv" data-g="' + g.id + '" style="border-bottom:1px solid var(--bd)">' + (g.foto ? '<img class="av" src="' + U.esc(WP.pub(g.foto)) + '">' : '<span class="av">👥</span>') + '<div class="t"><b>' + U.esc(g.nome) + (meus[g.id] === 'ativo' ? ' <span class="tag ok">membro</span>' : meus[g.id] === 'pendente' ? ' <span class="tag w">pedido enviado</span>' : '') + '</b><span>' + (g.publico ? '🌎 Público' : '🔒 Privado') + ' · ' + ((g.grupo_membros[0] || {}).count || 0) + ' membros' + (g.cidade ? ' · 📍 ' + U.esc(g.cidade + (g.uf ? '/' + g.uf : '')) : '') + (g.nivel ? WP.nivelTag(g) : '') + '</span></div></div>';
        }).join('') : '<div class="vazio">Nenhum grupo ainda. Crie o primeiro da sua cidade!</div>';
        U.$$('[data-g]').forEach(function (d) { d.onclick = function () { irPara(function () { verGrupo(d.dataset.g); }); }; });
      });
    }
    ligarChips(el, 'grNivel', carregar);
    carregar();
  }
  function editarGrupo(g) {
    g = g || {}; var foto = null;
    var m = modal('<label>Nome do grupo</label><input id="gn" maxlength="60" value="' + U.esc(g.nome || '') + '"><label>Descrição</label><textarea id="gd" maxlength="500">' + U.esc(g.descricao || '') + '</textarea>' +
      '<div class="row"><div><label>Cidade</label><input id="gci" value="' + U.esc(g.cidade || WP.me.cidade || '') + '"></div><div style="flex:0 0 92px"><label>UF</label>' + ufSelect('guf', g.uf || WP.me.uf) + '</div></div>' +
      '<label>Nível indicado</label>' + selNivel('gnv', g.nivel || '') + '<label>Tipo</label><select id="gp"><option value="1">🌎 Público (qualquer um entra)</option><option value="0">🔒 Privado (o dono aprova)</option></select><button class="s" id="gf" style="margin-top:12px">📷 Foto do grupo</button><span id="gfok" class="mu sm"></span>' +
      '<button class="b" id="gs">' + (g.id ? 'Salvar' : 'Criar grupo') + '</button>', { titulo: g.id ? 'Editar grupo' : 'Novo grupo' });
    U.$('#gp', m.el).value = g.publico === false ? '0' : '1';
    U.$('#gf', m.el).onclick = function () { escolherFoto().then(function (fs) { if (!fs[0]) return; WP.arquivoImg(fs[0]).then(function (i) { return WP.redimensionar(i, 800, 0.85); }).then(function (b) { return WP.liberarMidia(b).then(function (ok) { if (ok) { foto = b; U.$('#gfok', m.el).textContent = ' ✓ foto escolhida'; } }); }); }); };
    U.$('#gs', m.el).onclick = function () {
      var row = { nome: U.$('#gn', m.el).value.trim(), descricao: U.$('#gd', m.el).value.trim() || null, cidade: U.$('#gci', m.el).value.trim() || null, uf: U.$('#guf', m.el).value || null, publico: U.$('#gp', m.el).value === '1', nivel: U.$('#gnv', m.el).value || null };
      if (row.nome.length < 3) return aviso('Dê um nome ao grupo.');
      carregando(true);
      (foto ? WP.subir('grupos/' + WP.uid() + '/' + Date.now().toString(36) + '.jpg', foto).then(function (p) { row.foto = p; }) : Promise.resolve()).then(function () {
        return g.id ? sb.from('grupos').update(row).eq('id', g.id).select().single() : sb.from('grupos').insert(Object.assign({ dono: WP.uid() }, row)).select().single();
      }).then(function (r) { carregando(false); if (r.error) throw r.error; m.fechar(); irPara(function () { verGrupo(r.data.id); }); }).catch(function (e) { carregando(false); aviso(WP.erro(e)); });
    };
  }
  window.verGrupo = function (id, aba) {
    casca('Grupo', '<div id="gv"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    Promise.all([sb.from('grupos').select('*').eq('id', id).maybeSingle(), sb.from('grupo_membros').select('status,papel').eq('grupo_id', id).eq('user_id', WP.uid()).maybeSingle(), sb.from('grupo_membros').select('user_id', { count: 'exact', head: true }).eq('grupo_id', id).eq('status', 'ativo')]).then(function (r) {
      var g = r[0].data, eu = r[1].data, n = r[2].count || 0, el = U.$('#gv'); if (!el) return;
      if (!g) { el.innerHTML = '<div class="vazio">Grupo não encontrado.</div>'; return; }
      var membro = eu && eu.status === 'ativo', dono = g.dono === WP.uid();
      U.$('header h1').textContent = g.nome;
      el.innerHTML = '<div class="card ptopo">' + (g.foto ? '<img class="av big" src="' + U.esc(WP.pub(g.foto)) + '">' : '<span class="av big">👥</span>') + '<h2>' + U.esc(g.nome) + '</h2><div class="mu">' + (g.publico ? '🌎 Público' : '🔒 Privado') + ' · ' + n + ' membros' + (g.cidade ? ' · 📍 ' + U.esc(g.cidade) : '') + '</div>' + (g.descricao ? '<p style="white-space:pre-wrap">' + U.esc(g.descricao) + '</p>' : '') +
        '<div class="row" style="margin-top:10px">' + (dono ? '<button class="s" id="ged">✏️ Editar</button>' : membro ? '<button class="s" id="gsai">Sair do grupo</button>' : eu ? '<button class="s" disabled>Pedido enviado</button>' : '<button class="s p" id="gent">' + (g.publico ? '➕ Entrar' : '🔒 Pedir para entrar') + '</button>') + (!dono ? '<button class="s" id="gden">⚠️</button>' : '') + '</div></div>' +
        ((membro || g.publico) ? '<div class="seg" id="gabas"><button data-ga="feed" class="on">Feed</button><button data-ga="chat">Chat</button><button data-ga="enc">Encontros</button><button data-ga="rank">Ranking</button><button data-ga="comp">Competições</button><button data-ga="memb">Membros</button></div><div id="gcont"></div>' : '<div class="vazio">🔒 Grupo privado: o conteúdo aparece para membros.</div>');
      if (U.$('#ged')) U.$('#ged').onclick = function () { editarGrupo(g); };
      if (U.$('#gden')) U.$('#gden').onclick = function () { denunciar(g.dono, 'grupo', g.id); };
      if (U.$('#gsai')) U.$('#gsai').onclick = function () { dlg('Sair do grupo?', 'Sair', true).then(function (ok) { if (ok) sb.from('grupo_membros').delete().eq('grupo_id', id).eq('user_id', WP.uid()).then(function () { verGrupo(id); }); }); };
      if (U.$('#gent')) U.$('#gent').onclick = function () { if (!WP.exigir('grupos', 'Grupos')) return; sb.from('grupo_membros').insert({ grupo_id: id, user_id: WP.uid() }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); toast(g.publico ? 'Você entrou no grupo!' : 'Pedido enviado ao dono do grupo.'); verGrupo(id); }); };
      function aba(a) {
        clearInterval(window._gchat);
        U.$$('[data-ga]').forEach(function (b) { b.classList.toggle('on', b.dataset.ga === a); });
        var c = U.$('#gcont'); c.innerHTML = '<div class="vazio"><span class="spin"></span></div>';
        if (a === 'feed') { c.innerHTML = (membro ? '<div class="card compor" id="gcmp">' + WP.avatar(WP.me) + '<div class="falso">Postar no grupo…</div></div>' : '') + '<div id="gfd"></div>'; if (U.$('#gcmp')) U.$('#gcmp').onclick = function () { novaPostagem({ grupo_id: id, grupo_nome: g.nome, depois: function () { verGrupo(id); } }); }; carregarFeed(U.$('#gfd'), { modo: 'grupo:' + id }); }
        else if (a === 'chat') { if (!membro) { c.innerHTML = '<div class="vazio">Entre no grupo para usar o chat.</div>'; return; } chatGrupo(c, g); }
        else if (a === 'enc') listaEncontros(c, id, membro);
        else if (a === 'rank') rankingGrupo(c, id);
        else if (a === 'comp') { if (window.listaCompeticoes) listaCompeticoes(c, id, membro); }
        else membros(c, g, dono);
      }
      U.$$('[data-ga]').forEach(function (b) { b.onclick = function () { aba(b.dataset.ga); }; });
      if (U.$('#gabas')) aba('feed');
    });
  };
  function rankingGrupo(c, id) {
    sb.rpc('grupo_ranking', { p_grupo: id }).then(function (r) {
      var l0 = r.data || [], l = S.rkNivel ? l0.filter(function (x) { return x.nivel === S.rkNivel; }) : l0;
      c.innerHTML = '<div class="card"><h3>🏅 Ranking da semana</h3><p class="mu xs" style="margin-top:-4px">km desde segunda-feira · só corridas válidas</p>' + chipsNivel('rkNivel') + (l.length ? l.map(function (x, i) { return '<div class="rank" data-pp="' + x.user_id + '"><span class="pos">' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1) + '</span>' + WP.avatar(x, 'av mini') + '<div style="flex:1"><b>' + U.esc(x.nome) + WP.nivelTag(x) + '</b><div class="mu xs">' + x.corridas + ' corrida(s)</div></div><span class="val">' + String(x.km).replace('.', ',') + ' km</span></div>'; }).join('') : '<div class="vazio">Sem membros.</div>') + '</div>';
      U.$$('[data-pp]', c).forEach(function (d) { d.onclick = function () { abrirPerfil(d.dataset.pp); }; });
      ligarChips(c, 'rkNivel', function () { rankingGrupo(c, id); });
    });
  }
  function membros(c, g, dono) {
    sb.from('grupo_membros').select('status,papel,user_id,p:profiles!grupo_membros_user_id_fkey(' + SEL_AUTOR + ')').eq('grupo_id', g.id).order('created_at').then(function (r) {
      var l = (r.data || []).filter(function (x) { return x.p; });
      c.innerHTML = '<div class="card">' + l.map(function (x) {
        return '<div class="conv"><span data-pp="' + x.user_id + '">' + WP.avatar(x.p) + '</span><div class="t" data-pp="' + x.user_id + '"><b>' + nomeP(x.p) + (x.papel === 'dono' ? ' <span class="tag l">dono</span>' : '') + (x.status === 'pendente' ? ' <span class="tag w">pedido</span>' : '') + '</b><span>' + arroba(x.p) + '</span></div>' +
          (dono && x.papel !== 'dono' ? (x.status === 'pendente' ? '<button class="s n" data-ap="' + x.user_id + '">Aprovar</button>' : '') + '<button class="s r" data-rm="' + x.user_id + '">✕</button>' : '') + '</div>';
      }).join('') + '</div>';
      U.$$('[data-pp]', c).forEach(function (d) { d.onclick = function () { abrirPerfil(d.dataset.pp); }; });
      U.$$('[data-ap]', c).forEach(function (b) { b.onclick = function () { sb.from('grupo_membros').update({ status: 'ativo' }).eq('grupo_id', g.id).eq('user_id', b.dataset.ap).then(function () { membros(c, g, dono); }); }; });
      U.$$('[data-rm]', c).forEach(function (b) { b.onclick = function () { dlg('Remover do grupo?', 'Remover', true).then(function (ok) { if (ok) sb.from('grupo_membros').delete().eq('grupo_id', g.id).eq('user_id', b.dataset.rm).then(function () { membros(c, g, dono); }); }); }; });
    });
  }
  /* chat do grupo (texto/foto com detector, responder) */
  function chatGrupo(c, g) {
    c.innerHTML = '<div class="chat" id="gch" style="padding-bottom:10px"></div><div class="row cin" style="position:sticky;bottom:80px"><button class="s" id="gcf" style="flex:0 0 46px">📷</button><input id="gct" placeholder="Mensagem para o grupo" maxlength="4000"><button class="s p" id="gce" style="flex:0 0 70px">➤</button></div><div id="gresp" class="mu sm"></div>';
    var resp = null, msgs = [], perfis = {};
    function carregar() {
      sb.from('grupo_msgs').select('*,p:profiles!grupo_msgs_user_id_fkey(' + SEL_AUTOR + ')').eq('grupo_id', g.id).order('created_at', { ascending: false }).limit(150).then(function (r) {
        var el = U.$('#gch'); if (!el) return clearInterval(window._gchat);
        var l = (r.data || []).reverse(); if (l.length === msgs.length && l.length && l[l.length - 1].id === msgs[msgs.length - 1].id) return; msgs = l;
        var por = {}; l.forEach(function (m) { por[m.id] = m; });
        el.innerHTML = l.length ? l.map(function (m) {
          var eu = m.user_id === WP.uid(), o = m.reply_to && por[m.reply_to];
          return '<div class="bal' + (eu ? ' eu' : '') + '" data-gm="' + m.id + '">' + (!eu ? '<b class="sm lar">' + U.esc(m.p ? m.p.nome : '') + '</b><br>' : '') + (m.reply_to ? '<div class="cit"><b>' + U.esc(o && o.p ? o.p.nome : '') + '</b><span>' + U.esc(o ? (o.texto || '📷 Foto') : 'Mensagem indisponível') + '</span></div>' : '') +
            (m.midia ? '<span data-gmid="' + U.esc(m.midia) + '"></span>' : '') + (m.texto ? '<span>' + mencoesHtml(m.texto) + '</span>' : '') + '<div class="h">' + U.hora(m.created_at) + '</div></div>';
        }).join('') : '<div class="vazio">Comece a conversa do grupo 👋</div>';
        U.$$('[data-gmid]', el).forEach(function (s) { sb.storage.from(WP_CFG.chat).createSignedUrl(s.dataset.gmid, 3600).then(function (x) { if (x.data) s.innerHTML = '<img src="' + x.data.signedUrl + '">'; }); });
        U.$$('[data-gm]', el).forEach(function (b) {
          var m = por[b.dataset.gm];
          var abrir = function (e) { if (e) e.preventDefault(); var mm = modal('<button class="b b2" id="r1">↩️ Responder</button>' + (m.user_id === WP.uid() || g.dono === WP.uid() ? '<button class="b b3" id="r2">🗑️ Apagar</button>' : '<button class="b b2" id="r3">⚠️ Denunciar</button>'), { titulo: 'Mensagem' });
            U.$('#r1', mm.el).onclick = function () { mm.fechar(); resp = m.id; (U.$('#gresp') || {}).innerHTML = '↩ Respondendo a ' + U.esc(m.p ? m.p.nome : '') + ' <a href="#" id="gx">✕</a>'; U.$('#gx').onclick = function (ev) { ev.preventDefault(); resp = null; (U.$('#gresp') || {}).innerHTML = ''; }; U.$('#gct').focus(); };
            if (U.$('#r2', mm.el)) U.$('#r2', mm.el).onclick = function () { mm.fechar(); sb.from('grupo_msgs').delete().eq('id', m.id).then(function () { msgs = []; carregar(); }); };
            if (U.$('#r3', mm.el)) U.$('#r3', mm.el).onclick = function () { mm.fechar(); denunciar(m.user_id, 'mensagem', m.id); };
          };
          b.addEventListener('contextmenu', abrir); var lt; b.addEventListener('touchstart', function () { lt = setTimeout(abrir, 550); }, { passive: true }); b.addEventListener('touchend', function () { clearTimeout(lt); }); b.addEventListener('touchmove', function () { clearTimeout(lt); }, { passive: true });
          b.addEventListener('dblclick', abrir);
        });
        window.scrollTo(0, document.body.scrollHeight);
      });
    }
    function enviar(extra) {
      var t = U.$('#gct').value.trim(); if (!t && !extra) return; if (!WP.exigir('chat', 'Chat')) return;
      sb.from('grupo_msgs').insert(Object.assign({ grupo_id: g.id, user_id: WP.uid(), texto: t || null, reply_to: resp }, extra || {})).then(function (r) { if (r.error) return aviso(WP.erro(r.error)); U.$('#gct').value = ''; resp = null; (U.$('#gresp') || {}).innerHTML = ''; carregar(); });
    }
    U.$('#gce').onclick = function () { enviar(); }; U.$('#gct').onkeydown = function (e) { if (e.key === 'Enter') enviar(); };
    U.$('#gcf').onclick = function () {
      escolherFoto().then(function (fs) { if (!fs[0]) return; WP.arquivoImg(fs[0]).then(function (i) { return WP.redimensionar(i, 1600, 0.86); }).then(function (b) { return WP.liberarMidia(b).then(function (ok) { if (!ok) return; var p = 'grupo/' + g.id + '/' + WP.uid() + '/' + Date.now().toString(36) + '.jpg'; return WP.subir(p, b, WP_CFG.chat).then(function () { enviar({ midia: p, midia_tipo: 'foto' }); }); }); }).catch(function (e) { aviso(WP.erro(e)); }); });
    };
    carregar(); window._gchat = setInterval(function () { if (!U.$('#gch')) return clearInterval(window._gchat); carregar(); }, 8000);
  }
  /* ================= ENCONTROS ================= */
  function listaEncontros(el, grupo, membro) {
    var cid = S.encCidade != null ? S.encCidade : (WP.me.cidade || '');
    el.innerHTML = '<button class="b" id="enovo" style="margin:0 0 12px">➕ Marcar corrida em grupo</button>' + (grupo ? '' : '<input id="ecid" placeholder="Filtrar por cidade" value="' + U.esc(cid) + '">') + chipsNivel('enNivel') + '<div id="el" style="margin-top:12px"><div class="vazio"><span class="spin"></span></div></div>';
    U.$('#enovo').onclick = function () { if (grupo && !membro) return aviso('Entre no grupo para marcar encontros.'); if (WP.exigir('encontros', 'Encontros')) editarEncontro(null, grupo); };
    var tm; if (U.$('#ecid')) U.$('#ecid').oninput = function () { clearTimeout(tm); tm = setTimeout(function () { S.encCidade = U.$('#ecid').value.trim(); carregar(); }, 300); };
    function carregar() {
      var q = sb.from('encontros').select('*,criador_p:profiles!encontros_criador_fkey(' + SEL_AUTOR + '),encontro_part(count)').eq('cancelado', false).gte('quando', new Date(Date.now() - 3 * 3600e3).toISOString()).order('quando').limit(80);
      if (grupo) q = q.eq('grupo_id', grupo); else { var c = U.$('#ecid') ? U.$('#ecid').value.trim() : ''; if (c) q = q.ilike('cidade', '%' + escLike(c) + '%'); }
      q.then(function (r) {
        var l = (r.data || []).filter(function (e) { return !S.enNivel || (e.nivel || (e.criador_p || {}).nivel) === S.enNivel || !e.nivel && !(e.criador_p || {}).nivel; }), d = U.$('#el'); if (!d) return;
        d.innerHTML = l.length ? l.map(function (e) {
          return '<div class="card" data-e="' + e.id + '" style="cursor:pointer"><div class="between"><b>' + U.esc(e.titulo) + '</b><span class="tag l">' + ((e.encontro_part[0] || {}).count || 0) + ' 🏃</span></div><div class="mu sm" style="margin-top:4px">📅 ' + U.dataHora(e.quando) + ' · 📍 ' + U.esc(e.local_nome || e.cidade || 'ver mapa') + '</div>' +
            '<div class="sm" style="margin-top:4px">' + (e.dist_km ? '🏁 ' + String(e.dist_km).replace('.', ',') + ' km' : '') + (e.pace_s_km ? ' · ⏱️ ' + Geo.fmtPace(e.pace_s_km) + '/km' : '') + ' · por ' + nomeP(e.criador_p) + (e.nivel ? ' · para ' + WP.nivelTag(e) : '') + '</div></div>';
        }).join('') : '<div class="vazio">Nenhum encontro marcado' + (grupo ? ' no grupo' : ' nessa cidade') + '. Marque o primeiro!</div>';
        U.$$('[data-e]', d).forEach(function (x) { x.onclick = function () { irPara(function () { verEncontro(x.dataset.e); }); }; });
      });
    }
    ligarChips(el, 'enNivel', carregar);
    carregar();
  }
  window.telaEncontros = function () { S.tab = 'grupos'; abaGrupos('encontros'); };
  function editarEncontro(e, grupo) {
    e = e || {}; var pos = e.lat ? [e.lat, e.lng] : (Corrida && Corrida.ultPos) || null;
    var dt = e.quando ? new Date(e.quando) : new Date(Date.now() + 86400e3), loc = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    var m = modal('<label>Título</label><input id="et" maxlength="80" value="' + U.esc(e.titulo || '') + '" placeholder="Ex.: Longão de domingo"><label>Data e hora</label><input id="eq" type="datetime-local" value="' + loc + '">' +
      '<label>Ponto de encontro (toque no mapa)</label><div class="mapa peq" id="emp"></div><input id="eln" style="margin-top:8px" maxlength="120" placeholder="Nome do local (ex.: Ponta Negra, em frente ao anfiteatro)" value="' + U.esc(e.local_nome || '') + '">' +
      '<div class="row"><div><label>Cidade</label><input id="ec" value="' + U.esc(e.cidade || WP.me.cidade || '') + '"></div><div style="flex:0 0 92px"><label>UF</label>' + ufSelect('eu', e.uf || WP.me.uf) + '</div></div>' +
      '<div class="row"><div><label>Distância (km)</label><input id="ed" inputmode="decimal" value="' + (e.dist_km || '') + '"></div><div><label>Pace (min:seg/km)</label><input id="ep" placeholder="6:00" value="' + (e.pace_s_km ? Geo.fmtPace(e.pace_s_km) : '') + '"></div></div>' +
      '<label>Nível indicado</label>' + selNivel('env', e.nivel || '') + '<label>Descrição</label><textarea id="ede" maxlength="1000">' + U.esc(e.descricao || '') + '</textarea><button class="b" id="es">' + (e.id ? 'Salvar' : 'Marcar encontro') + '</button>', { titulo: e.id ? 'Editar encontro' : 'Novo encontro', cheia: true });
    var map = Corrida.mapa(U.$('#emp', m.el), { centro: pos || [-3.119, -60.0217], zoom: pos ? 15 : 12 }), mk = null;
    function marcar(ll) { pos = [ll.lat, ll.lng]; if (!mk) mk = L.marker(ll).addTo(map); else mk.setLatLng(ll); }
    if (map) { if (e.lat) marcar({ lat: e.lat, lng: e.lng }); map.on('click', function (ev) { marcar(ev.latlng); }); if (!pos && navigator.geolocation) navigator.geolocation.getCurrentPosition(function (p) { map.setView([p.coords.latitude, p.coords.longitude], 15); }, function () {}, { timeout: 8000 }); }
    U.$('#es', m.el).onclick = function () {
      var pc = U.$('#ep', m.el).value.trim(), pm = /^(\d{1,2}):(\d{2})$/.exec(pc);
      var row = { titulo: U.$('#et', m.el).value.trim(), quando: new Date(U.$('#eq', m.el).value).toISOString(), local_nome: U.$('#eln', m.el).value.trim() || null, cidade: U.$('#ec', m.el).value.trim() || null, uf: U.$('#eu', m.el).value || null,
        dist_km: parseFloat(U.$('#ed', m.el).value.replace(',', '.')) || null, pace_s_km: pm ? (+pm[1]) * 60 + (+pm[2]) : null, descricao: U.$('#ede', m.el).value.trim() || null, nivel: U.$('#env', m.el).value || null };
      if (row.titulo.length < 3) return aviso('Dê um título ao encontro.'); if (!pos) return aviso('Toque no mapa para marcar o ponto de encontro.'); if (pc && !pm) return aviso('Pace no formato min:seg, ex.: 6:00');
      row.lat = pos[0]; row.lng = pos[1];
      var op = e.id ? sb.from('encontros').update(row).eq('id', e.id).select().single() : sb.from('encontros').insert(Object.assign({ criador: WP.uid(), grupo_id: grupo || null }, row)).select().single();
      op.then(function (r) { if (r.error) return aviso(WP.erro(r.error)); m.fechar(); if (e.id) verEncontro(e.id); else irPara(function () { verEncontro(r.data.id); }); });
    };
  }
  window.verEncontro = function (id) {
    casca('Encontro', '<div id="ev"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    Promise.all([sb.from('encontros').select('*,criador_p:profiles!encontros_criador_fkey(' + SEL_AUTOR + ')').eq('id', id).maybeSingle(), sb.from('encontro_part').select('user_id,p:profiles!encontro_part_user_id_fkey(' + SEL_AUTOR + ')').eq('encontro_id', id),
      sb.from('encontro_coment').select('*,p:profiles!encontro_coment_user_id_fkey(' + SEL_AUTOR + ')').eq('encontro_id', id).order('created_at')]).then(function (r) {
      var e = r[0].data, ps = (r[1].data || []).filter(function (x) { return x.p; }), cs = r[2].data || [], el = U.$('#ev'); if (!el) return;
      if (!e) { el.innerHTML = '<div class="vazio">Encontro indisponível.</div>'; return; }
      var vou = ps.some(function (x) { return x.user_id === WP.uid(); }), meu = e.criador === WP.uid(), passou = new Date(e.quando) < new Date(Date.now() - 3 * 3600e3);
      el.innerHTML = '<div class="card">' + (e.cancelado ? '<span class="tag e">CANCELADO</span>' : '') + '<h3 style="margin-top:6px">' + U.esc(e.titulo) + '</h3><div>📅 <b>' + U.dataHora(e.quando) + '</b></div><div class="mu sm">📍 ' + U.esc([e.local_nome, e.cidade, e.uf].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="sm" style="margin-top:4px">' + (e.dist_km ? '🏁 ' + String(e.dist_km).replace('.', ',') + ' km' : '') + (e.pace_s_km ? ' · ⏱️ pace ' + Geo.fmtPace(e.pace_s_km) + '/km' : '') + '</div>' + (e.descricao ? '<p style="white-space:pre-wrap">' + U.esc(e.descricao) + '</p>' : '') +
        '<div class="mu sm">Criado por <a href="#" data-pp="' + e.criador + '">' + nomeP(e.criador_p) + '</a></div></div><div class="mapa peq" id="evm"></div>' +
        '<div class="row" style="margin-top:12px">' + (e.cancelado || passou ? '' : meu ? '<button class="s" id="eed">✏️ Editar</button><button class="s r" id="ecan">Cancelar encontro</button>' : vou ? '<button class="s" id="esai">Sair</button>' : '<button class="s p" id="eent">✅ Vou participar</button>') +
        '<a class="s" style="text-align:center;padding:9px;border-radius:12px;background:var(--card2);color:var(--tx);text-decoration:none" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=' + e.lat + '&mlon=' + e.lng + '#map=17/' + e.lat + '/' + e.lng + '">🧭 Como chegar</a></div>' +
        '<div class="card" style="margin-top:12px"><h3>Participantes (' + ps.length + ')</h3>' + ps.map(function (x) { return '<div class="conv" data-pp="' + x.user_id + '">' + WP.avatar(x.p, 'av mini') + '<div class="t"><b>' + nomeP(x.p) + '</b></div></div>'; }).join('') + '</div>' +
        '<div class="card"><h3>Comentários</h3>' + cs.map(function (c) { return '<div class="com">' + WP.avatar(c.p, 'av mini') + '<div class="cb"><b>' + nomeP(c.p) + '</b> ' + mencoesHtml(c.texto) + '<div class="mu xs">' + U.quando(c.created_at) + (c.user_id === WP.uid() ? ' · <a href="#" data-dc="' + c.id + '">apagar</a>' : '') + '</div></div></div>'; }).join('') +
        '<div class="row cin"><input id="ecm" placeholder="Pergunte ou combine algo…" maxlength="1000"><button class="s p" id="ecs">Enviar</button></div></div>';
      var m = Corrida.mapa(U.$('#evm'), { centro: [e.lat, e.lng], zoom: 16 }); if (m) L.marker([e.lat, e.lng]).addTo(m);
      U.$$('[data-pp]', el).forEach(function (d) { d.onclick = function (ev) { ev.preventDefault(); abrirPerfil(d.dataset.pp); }; });
      U.$$('[data-dc]', el).forEach(function (d) { d.onclick = function (ev) { ev.preventDefault(); sb.from('encontro_coment').delete().eq('id', d.dataset.dc).then(function () { verEncontro(id); }); }; });
      if (U.$('#eent')) U.$('#eent').onclick = function () { if (!WP.exigir('encontros', 'Encontros')) return; sb.from('encontro_part').insert({ encontro_id: id, user_id: WP.uid() }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); toast('Presença confirmada!'); verEncontro(id); }); };
      if (U.$('#esai')) U.$('#esai').onclick = function () { sb.from('encontro_part').delete().eq('encontro_id', id).eq('user_id', WP.uid()).then(function () { verEncontro(id); }); };
      if (U.$('#eed')) U.$('#eed').onclick = function () { editarEncontro(e, e.grupo_id); };
      if (U.$('#ecan')) U.$('#ecan').onclick = function () { dlg('Cancelar este encontro? Os participantes serão avisados.', 'Cancelar encontro', true, 'Voltar').then(function (ok) { if (ok) sb.from('encontros').update({ cancelado: true }).eq('id', id).then(function () { verEncontro(id); }); }); };
      U.$('#ecs').onclick = function () { var t = U.$('#ecm').value.trim(); if (!t) return; sb.from('encontro_coment').insert({ encontro_id: id, user_id: WP.uid(), texto: t }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); verEncontro(id); }); };
    });
  };
  /* ================= CORRIDAS DO MÊS ================= */
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function listaEventos(el) {
    var hoje = new Date(), mes = S.evMes != null ? S.evMes : new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    S.evMes = mes;
    el.innerHTML = '<div class="between card" style="padding:8px"><button class="s" id="evp">‹</button><b>' + MESES[mes.getMonth()] + ' de ' + mes.getFullYear() + '</b><button class="s" id="evn">›</button></div><input id="evc" placeholder="Filtrar por cidade" value="' + U.esc(S.evCid || '') + '"><div id="evl" style="margin-top:12px"><div class="vazio"><span class="spin"></span></div></div>';
    U.$('#evp').onclick = function () { S.evMes = new Date(mes.getFullYear(), mes.getMonth() - 1, 1); listaEventos(el); };
    U.$('#evn').onclick = function () { S.evMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1); listaEventos(el); };
    var tm; U.$('#evc').oninput = function () { clearTimeout(tm); tm = setTimeout(function () { S.evCid = U.$('#evc').value.trim(); carregar(); }, 300); };
    function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-01'; }
    function carregar() {
      var q = sb.from('eventos').select('*').eq('ativo', true).gte('data', iso(mes)).lt('data', iso(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))).order('data').order('destaque', { ascending: false });
      if (S.evCid) q = q.ilike('cidade', '%' + escLike(S.evCid) + '%');
      q.then(function (r) {
        var l = r.data || [], d = U.$('#evl'); if (!d) return;
        d.innerHTML = l.length ? l.map(function (e) {
          var dt = new Date(e.data + 'T12:00:00');
          return '<div class="card"><div class="evento"><div class="dt"><b>' + ('0' + dt.getDate()).slice(-2) + '</b><span class="mu xs">' + MESES[dt.getMonth()].slice(0, 3) + '</span></div>' + (e.imagem ? '<img src="' + U.esc(WP.pub(e.imagem)) + '" alt="">' : '') +
            '<div style="flex:1;min-width:0"><b>' + (e.destaque ? '⭐ ' : '') + U.esc(e.nome) + '</b><div class="mu sm">' + (e.hora ? '🕖 ' + U.esc(e.hora) + ' · ' : '') + '📍 ' + U.esc([e.local_nome, e.cidade, e.uf].filter(Boolean).join(' · ')) + '</div>' + (e.distancias ? '<div class="sm">🏁 ' + U.esc(e.distancias) + '</div>' : '') + (e.descricao ? '<div class="mu xs" style="margin-top:4px">' + U.esc(e.descricao) + '</div>' : '') + '</div></div>' +
            (e.link ? '<a class="b" style="display:block;text-align:center;text-decoration:none" href="' + U.esc(e.link) + '" target="_blank" rel="noopener">Inscrever-se ↗</a>' : '<p class="mu xs">Link de inscrição ainda não disponível.</p>') + '</div>';
        }).join('') : '<div class="vazio">Nenhuma corrida cadastrada para este mês' + (S.evCid ? ' nessa cidade' : '') + '.<br><span class="xs">Os eventos são cadastrados pela administração do We Pace.</span></div>';
      });
    }
    carregar();
  }
  window.telaEventos = function () { S.tab = 'grupos'; abaGrupos('eventos'); };
})();
