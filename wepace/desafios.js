/* We Pace — aba DESAFIOS: "Desafiar" 1x1 (AO VIVO com largada sincronizada pelo servidor, ou ASSÍNCRONO dentro do prazo),
   resultados travados no servidor com anti-trapaça, troféu + confete dourado para o vencedor; COMPETIÇÕES com ranking. */
(function () {
  'use strict';
  window.abaDesafios = function (seg) {
    seg = seg || S.dseg || 'duelos'; S.dseg = seg;
    casca('Desafios', '<div class="seg"><button data-ds="duelos" class="' + (seg === 'duelos' ? 'on' : '') + '">⚡ Desafios 1x1</button><button data-ds="comp" class="' + (seg === 'comp' ? 'on' : '') + '">🏆 Competições</button></div><div id="dc"></div>');
    U.$$('[data-ds]').forEach(function (b) { b.onclick = function () { abaDesafios(b.dataset.ds); }; });
    if (!WP.online()) { (U.$('#dc') || {}).innerHTML = '<div class="vazio">📡 Desafios e competições precisam de internet.</div>'; return; }
    if (seg === 'duelos') listaDuelos(U.$('#dc')); else listaCompeticoes(U.$('#dc'), null, true);
  };
  var SEL_D = '*,c:profiles!duelos_criador_fkey(' + SEL_AUTOR + '),v:profiles!duelos_convidado_fkey(' + SEL_AUTOR + ')';
  function rival(d) { return d.criador === WP.uid() ? d.v : d.c; }
  function statusTxt(d) {
    if (d.status === 'convite') return d.convidado === WP.uid() ? '<span class="tag l">te desafiou</span>' : '<span class="tag w">aguardando resposta</span>';
    if (d.status === 'aceito') return new Date(d.prazo) < new Date() ? '<span class="tag w">prazo acabou</span>' : '<span class="tag ok">valendo</span>';
    if (d.status === 'encerrado') return d.vencedor === WP.uid() ? '<span class="tag o">🏆 você venceu' + (d.wo ? ' (W.O.)' : '') + '</span>' : d.vencedor ? '<span class="tag e">derrota</span>' : '<span class="tag">sem vencedor</span>';
    return '<span class="tag">' + d.status + '</span>';
  }
  function listaDuelos(el) {
    el.innerHTML = '<p class="mu sm" style="margin-top:0">Abra o perfil de alguém (ou o chat) e toque em <b>⚡ Desafiar</b>.</p><button class="b" id="dnovo" style="margin:0 0 12px">⚡ Desafiar alguém</button><div id="dl"><div class="vazio"><span class="spin"></span></div></div>';
    U.$('#dnovo').onclick = function () { irPara(telaBuscar); toast('Escolha a pessoa e toque em ⚡ Desafiar'); };
    sb.from('duelos').select(SEL_D).or('criador.eq.' + WP.uid() + ',convidado.eq.' + WP.uid()).order('created_at', { ascending: false }).limit(100).then(function (r) {
      var l = (r.data || []).filter(function (d) { return d.c && d.v; });
      l.filter(function (d) { return d.status === 'aceito' && new Date(d.prazo) < new Date(); }).forEach(function (d) { sb.rpc('duelo_fechar', { p_id: d.id }); });
      var abertos = l.filter(function (d) { return d.status === 'convite' || d.status === 'aceito'; }), fim = l.filter(function (d) { return d.status === 'encerrado'; });
      function item(d) { var rv = rival(d); return '<div class="conv" data-d="' + d.id + '">' + WP.avatar(rv) + '<div class="t"><b>' + nomeP(rv) + ' ' + statusTxt(d) + '</b><span>' + Geo.fmtKm(d.dist_m, d.dist_m % 1000 ? 1 : 0) + ' km · ' + (d.modo === 'aovivo' ? '🔴 ao vivo' : '⏳ cada um no seu tempo') + ' · até ' + U.dataHora(d.prazo) + '</span></div></div>'; }
      (U.$('#dl') || {}).innerHTML = '<div class="card"><h3>Em aberto</h3>' + (abertos.length ? abertos.map(item).join('') : '<p class="mu sm">Nenhum.</p>') + '</div><div class="card"><h3>Histórico</h3>' + (fim.length ? fim.map(item).join('') : '<p class="mu sm">Nenhum desafio encerrado.</p>') + '</div>';
      U.$$('[data-d]').forEach(function (d) { d.onclick = function () { irPara(function () { verDuelo(d.dataset.d); }); }; });
    });
  }
  window.historicoDuelos = function (c, uid) {
    sb.from('duelos').select(SEL_D).eq('status', 'encerrado').or('criador.eq.' + uid + ',convidado.eq.' + uid).order('created_at', { ascending: false }).limit(50).then(function (r) {
      var l = (r.data || []).filter(function (d) { return d.c && d.v; });
      c.innerHTML = '<div class="card">' + (l.length ? l.map(function (d) {
        var ganhou = d.vencedor === uid, outro = d.criador === uid ? d.v : d.c;
        return '<div class="conv" data-d="' + d.id + '"><span class="av">' + (ganhou ? '🏆' : d.vencedor ? '➖' : '🤝') + '</span><div class="t"><b>' + (ganhou ? 'Vitória' : d.vencedor ? 'Derrota' : 'Sem vencedor') + (d.wo ? ' (W.O.)' : '') + ' contra ' + nomeP(outro) + '</b><span>' + Geo.fmtKm(d.dist_m, 1) + ' km · ' + U.data(d.created_at) + '</span></div></div>';
      }).join('') : '<div class="vazio">Nenhum desafio encerrado.</div>') + '</div>';
      U.$$('[data-d]', c).forEach(function (d) { d.onclick = function () { irPara(function () { verDuelo(d.dataset.d); }); }; });
    });
  };
  window.novoDuelo = function (p) {
    if (!WP.exigir('duelo', 'Desafiar amigos') || !WP.exigeNet('Desafiar')) return;
    var m = modal('<p class="mu sm" style="margin-top:0">Desafiar <b>' + nomeP(p) + '</b></p><label>Distância</label><div class="lay"><button class="s p" data-dk="5">5 km</button><button class="s" data-dk="10">10 km</button><button class="s" data-dk="x">Outra</button></div><input id="dkx" inputmode="decimal" placeholder="km (ex.: 3 ou 21,1)" hidden style="margin-top:8px">' +
      '<label>Como</label><select id="dmo"><option value="assinc">⏳ Cada um corre quando puder (dentro do prazo)</option><option value="aovivo">🔴 Ao vivo juntos (largada sincronizada, cada um no seu lugar)</option></select>' +
      '<label>Prazo</label><select id="dpr"><option value="hoje">Até hoje 23:59</option><option value="amanha" selected>Até amanhã 23:59</option><option value="3">3 dias</option><option value="7">7 dias</option></select>' +
      '<p class="mu xs">O tempo é medido pelo relógio do servidor (não dá para pausar) e o resultado fica travado. Corrida com velocidade impossível, saltos de GPS ou GPS parado por mais de 3 min é anulada.</p><button class="b" id="dok">⚡ Enviar desafio</button>', { titulo: 'Novo desafio' });
    var km = 5;
    U.$$('[data-dk]', m.el).forEach(function (b) { b.onclick = function () { U.$$('[data-dk]', m.el).forEach(function (x) { x.classList.toggle('p', x === b); }); U.$('#dkx', m.el).hidden = b.dataset.dk !== 'x'; km = b.dataset.dk === 'x' ? null : +b.dataset.dk; }; });
    U.$('#dok', m.el).onclick = function () {
      var k = km || parseFloat(U.$('#dkx', m.el).value.replace(',', '.')); if (!(k >= 0.5 && k <= 50)) return aviso('Distância entre 0,5 e 50 km.');
      var pr = U.$('#dpr', m.el).value, d = new Date();
      if (pr === 'hoje') d.setHours(23, 59, 0, 0); else if (pr === 'amanha') { d.setDate(d.getDate() + 1); d.setHours(23, 59, 0, 0); } else d = new Date(Date.now() + (+pr) * 86400e3);
      if (d - Date.now() < 11 * 60000) d = new Date(Date.now() + 3600e3);
      sb.rpc('duelo_criar', { p_conv: p.id, p_modo: U.$('#dmo', m.el).value, p_dist: Math.round(k * 1000), p_prazo: d.toISOString() }).then(function (r) {
        if (r.error) return aviso(WP.erro(r.error)); m.fechar(); toast('Desafio enviado para ' + p.nome + '!'); irPara(function () { verDuelo(r.data); });
      });
    };
  };
  var poll = null;
  window.verDuelo = function (id, opt) {
    opt = opt || {}; clearInterval(poll);
    casca('Desafio', '<div id="dv"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    sb.rpc('duelo_fechar', { p_id: id }).then(function () {
      return Promise.all([sb.from('duelos').select(SEL_D).eq('id', id).maybeSingle(), sb.from('duelo_res').select('*').eq('duelo_id', id)]);
    }).then(function (r) {
      var d = r[0].data, res = r[1].data || [], el = U.$('#dv'); if (!el) return;
      if (!d) { el.innerHTML = '<div class="vazio">Desafio indisponível.</div>'; return; }
      var eu = d.criador === WP.uid() ? 'c' : 'v', rv = rival(d), meuR = res.filter(function (x) { return x.user_id === WP.uid(); })[0], rvR = res.filter(function (x) { return x.user_id === rv.id; })[0];
      var vencido = new Date(d.prazo) < new Date();
      function linha(p, x) {
        return '<div class="rank"><span class="pos">' + (d.vencedor === p.id ? '🏆' : '') + '</span>' + WP.avatar(p, 'av mini') + '<div style="flex:1"><b>' + nomeP(p) + '</b><div class="mu xs">' + (!x ? 'ainda não correu' : !x.finalizado_em ? 'correndo…' : x.valido ? 'concluiu ' + U.dataHora(x.finalizado_em) : '❌ anulada: ' + U.esc(x.motivo || '')) + '</div></div><span class="val">' + (x && x.finalizado_em && x.tempo_s != null ? Geo.fmtTempo(x.tempo_s) : '—') + '</span></div>';
      }
      el.innerHTML = '<div class="card"><div class="between"><h3 style="margin:0">⚡ ' + Geo.fmtKm(d.dist_m, d.dist_m % 1000 ? 1 : 0) + ' km</h3>' + statusTxt(d) + '</div><div class="mu sm">' + (d.modo === 'aovivo' ? '🔴 Ao vivo, largada juntos' : '⏳ Cada um corre quando puder') + ' · prazo ' + U.dataHora(d.prazo) + '</div>' +
        '<div style="margin-top:10px">' + linha(d.c, res.filter(function (x) { return x.user_id === d.criador; })[0]) + linha(d.v, res.filter(function (x) { return x.user_id === d.convidado; })[0]) + '</div>' +
        (d.status === 'encerrado' ? '<p class="sm" style="margin-bottom:0">' + (d.vencedor ? '🏆 Vencedor: <b>' + nomeP(d.vencedor === d.criador ? d.c : d.v) + '</b>' + (d.wo ? ' (W.O.: o outro não correu ou teve a corrida anulada)' : '') : 'Ninguém completou de forma válida.') + ' 🔒 Resultado travado.</p>' : '') + '</div><div id="dacao"></div>';
      var ac = U.$('#dacao');
      if (d.status === 'convite' && d.convidado === WP.uid()) { ac.innerHTML = '<div class="row"><button class="b" id="dace" style="margin:0">✅ Aceitar</button><button class="b b2" id="drec" style="margin:0">Recusar</button></div>'; U.$('#dace').onclick = function () { responder(true); }; U.$('#drec').onclick = function () { responder(false); }; }
      else if (d.status === 'convite') ac.innerHTML = '<p class="mu sm">Aguardando ' + U.esc(rv.nome) + ' aceitar.</p><button class="b b2" id="dcan">Cancelar desafio</button>';
      else if (d.status === 'aceito' && !vencido) {
        if (meuR && meuR.finalizado_em) ac.innerHTML = '<div class="card">✅ Seu tempo está registrado e travado. ' + (rvR && rvR.finalizado_em ? '' : 'Aguardando ' + U.esc(rv.nome) + ' correr (até ' + U.dataHora(d.prazo) + ').') + '</div>';
        else if (d.modo === 'aovivo') {
          var pronto = (d.prontos || []).indexOf(WP.uid()) >= 0;
          ac.innerHTML = '<div class="card"><p style="margin-top:0">Combinem a hora. Quando os dois tocarem em <b>Estou pronto</b>, o servidor marca a largada para daqui a 10 s e a contagem aparece nos dois celulares. Durante a corrida você vê a distância do rival (a localização dele não é mostrada).</p><p class="mu sm">Prontos: ' + (d.prontos || []).length + '/2</p>' +
            (d.inicio_em ? '<button class="b" id="dent">🔴 Entrar na corrida</button>' : '<button class="b" id="dpro"' + (pronto ? ' disabled' : '') + '>' + (pronto ? '⏳ Aguardando o rival…' : '✋ Estou pronto') + '</button>') + '</div>' + (!(d.prontos || []).length ? '<button class="b b2" id="dcan">Cancelar desafio</button>' : '');
          if (U.$('#dpro')) U.$('#dpro').onclick = function () { sb.rpc('duelo_pronto', { p_id: d.id }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); largarSePronto(d, x.data); }); };
          if (U.$('#dent')) U.$('#dent').onclick = function () { sb.rpc('duelo_pronto', { p_id: d.id }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); largarSePronto(d, x.data); }); };
          if (pronto && !d.inicio_em) poll = setInterval(function () { if (!U.$('#dv')) return clearInterval(poll); sb.rpc('duelo_pronto', { p_id: d.id }).then(function (x) { if (x.data && x.data.inicio_em) { clearInterval(poll); largarSePronto(d, x.data); } }); }, 2000);
        } else {
          ac.innerHTML = '<div class="card"><p style="margin-top:0">Corra <b>' + Geo.fmtKm(d.dist_m, 1) + ' km</b> quando quiser até ' + U.dataHora(d.prazo) + '. Ao tocar em Começar, o relógio do servidor começa e não para (sem pausa). A corrida termina sozinha ao completar a distância.</p>' +
            '<button class="b" id="dcom">' + (meuR ? '▶ Retomar (o relógio continua)' : '▶ Começar agora') + '</button></div>' + (!res.length ? '<button class="b b2" id="dcan">Cancelar desafio</button>' : '');
          U.$('#dcom').onclick = function () {
            if (!meuR) { dlg('Começar agora? O tempo começa a contar no servidor e não para até você completar ' + Geo.fmtKm(d.dist_m, 1) + ' km.', 'Começar', false).then(function (ok) { if (ok) comecar(); }); } else comecar();
            function comecar() { sb.rpc('duelo_iniciar', { p_id: d.id }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); var off = new Date(x.data.agora) - new Date(x.data.iniciado_em); Corrida.iniciarDuelo({ id: d.id, modo: 'assinc', dist_m: d.dist_m, inicioLocal: Date.now() - off, rivalNome: rv.nome }); }); }
          };
        }
      }
      if (U.$('#dcan')) U.$('#dcan').onclick = function () { dlg('Cancelar este desafio?', 'Cancelar desafio', true, 'Voltar').then(function (ok) { if (ok) sb.rpc('duelo_cancelar', { p_id: d.id }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); verDuelo(d.id); }); }); };
      if (d.status === 'encerrado') {
        ac.innerHTML += '<button class="b" id="dpost">📰 Postar resultado</button>';
        U.$('#dpost').onclick = function () {
          var v = d.vencedor === WP.uid(), txt = v ? '🏆 Venci o desafio de ' + Geo.fmtKm(d.dist_m, 1) + ' km contra @' + rv.apelido + '!' : '⚡ Desafio de ' + Geo.fmtKm(d.dist_m, 1) + ' km com @' + rv.apelido + '. Próxima é minha!';
          novaPostagem({ depois: function () { S.pilha = []; abrirAba('feed'); } }); setTimeout(function () { var t = U.$('#ptx'); if (t) t.value = txt + (meuR && meuR.tempo_s ? ' Meu tempo: ' + Geo.fmtTempo(meuR.tempo_s) + '.' : ''); }, 50);
        };
        var visto = SafeLS.getItem('wp-duelo-visto-' + d.id);
        if (!visto && (d.vencedor === WP.uid() || opt.recemChegou)) {
          SafeLS.setItem('wp-duelo-visto-' + d.id, '1');
          if (d.vencedor === WP.uid()) WP.trofeu('Você venceu o desafio!', 'contra <b>' + U.esc(rv.nome) + '</b> · ' + Geo.fmtKm(d.dist_m, 1) + ' km' + (meuR && meuR.tempo_s ? ' em <b>' + Geo.fmtTempo(meuR.tempo_s) + '</b>' : '') + (d.wo ? '<br>(W.O.)' : ''), [['ok', '📰 Postar vitória'], ['x', 'Fechar']]).then(function (t) { if (t === 'ok') U.$('#dpost').click(); });
          else if (d.vencedor) aviso(U.esc(rv.nome) + ' venceu desta vez. Bora treinar para a revanche! 💪', 'Resultado');
        }
      } else if (opt.recemChegou) {
        var rc = opt.recemChegou; aviso(rc.valido ? 'Seu tempo foi registrado: ' + Geo.fmtTempo(rc.tempo_s) + '. 🔒 Travado. ' + (rc.fim && rc.fim.status === 'encerrado' ? '' : 'Aguardando o rival.') : 'Sua corrida foi anulada: ' + (rc.motivo || ''), 'Desafio');
        if (rc.fim && rc.fim.status === 'encerrado') setTimeout(function () { verDuelo(d.id); }, 300);
      }
      function responder(sim) { sb.rpc('duelo_responder', { p_id: d.id, p_aceita: sim }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); verDuelo(d.id); }); }
    });
  };
  function largarSePronto(d, x) {
    if (!x || !x.inicio_em) { verDuelo(d.id); return; }
    clearInterval(poll);
    var off = new Date(x.inicio_em) - new Date(x.agora);   /* quanto falta para a largada segundo o relógio do servidor */
    Corrida.iniciarDuelo({ id: d.id, modo: 'aovivo', dist_m: d.dist_m, inicioLocal: Date.now() + off, rivalNome: rival(d).nome });
  }
  /* ================= COMPETIÇÕES ================= */
  var TIPOS = { km: 'Mais km no período', corridas: 'Mais corridas', melhor5k: 'Melhor tempo em 5 km', melhor10k: 'Melhor tempo em 10 km' };
  window.listaCompeticoes = function (el, grupo, podeCriar) {
    el.innerHTML = (podeCriar ? '<button class="b" id="cnovo" style="margin:0 0 12px">➕ Criar competição</button>' : '') + '<div id="cl"><div class="vazio"><span class="spin"></span></div></div>';
    if (U.$('#cnovo')) U.$('#cnovo').onclick = function () { if (WP.exigir('desafios', 'Competições')) criar(); };
    var q = sb.from('desafios').select('*,desafio_part(count),grupos(nome)').gte('fim', new Date(Date.now() - 30 * 86400e3).toISOString()).order('fim').limit(60);
    q = grupo ? q.eq('grupo_id', grupo) : q;
    Promise.all([q, sb.from('desafio_part').select('desafio_id').eq('user_id', WP.uid())]).then(function (r) {
      var meus = {}; (r[1].data || []).forEach(function (x) { meus[x.desafio_id] = 1; });
      var l = r[0].data || [];
      (U.$('#cl') || {}).innerHTML = l.length ? l.map(function (c) {
        var ativo = new Date(c.fim) > new Date();
        return '<div class="card" data-cp="' + c.id + '" style="cursor:pointer"><div class="between"><b>' + U.esc(c.titulo) + '</b>' + (meus[c.id] ? '<span class="tag ok">participando</span>' : ativo ? '<span class="tag l">aberta</span>' : '<span class="tag">encerrada</span>') + '</div><div class="mu sm">' + TIPOS[c.tipo] + ' · ' + U.data(c.inicio) + ' a ' + U.data(c.fim) + ' · ' + ((c.desafio_part[0] || {}).count || 0) + ' participantes' + (c.grupos ? ' · 👥 ' + U.esc(c.grupos.nome) : ' · 🌎 aberta') + '</div></div>';
      }).join('') : '<div class="vazio">Nenhuma competição ainda.</div>';
      U.$$('[data-cp]').forEach(function (d) { d.onclick = function () { irPara(function () { verComp(d.dataset.cp); }); }; });
    });
    function criar() {
      var hoje = new Date(), fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59);
      function loc(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
      var m = modal('<label>Título</label><input id="ct" maxlength="80" placeholder="Ex.: Quem corre mais em dezembro"><label>Tipo</label><select id="cti">' + Object.keys(TIPOS).map(function (k) { return '<option value="' + k + '">' + TIPOS[k] + '</option>'; }).join('') + '</select>' +
        '<div class="row"><div><label>Início</label><input id="ci" type="datetime-local" value="' + loc(hoje) + '"></div><div><label>Fim</label><input id="cf" type="datetime-local" value="' + loc(fimMes) + '"></div></div>' +
        (grupo ? '' : '<label>Onde</label><select id="cg"><option value="">🌎 Aberta para todos</option></select>') + '<label>Descrição</label><textarea id="cd" maxlength="500"></textarea><button class="b" id="cs">Criar</button>', { titulo: 'Nova competição' });
      if (!grupo) sb.from('grupo_membros').select('grupos(id,nome)').eq('user_id', WP.uid()).eq('status', 'ativo').then(function (r) { (r.data || []).forEach(function (g) { if (g.grupos) U.$('#cg', m.el).insertAdjacentHTML('beforeend', '<option value="' + g.grupos.id + '">👥 ' + U.esc(g.grupos.nome) + '</option>'); }); });
      U.$('#cs', m.el).onclick = function () {
        var row = { criador: WP.uid(), titulo: U.$('#ct', m.el).value.trim(), tipo: U.$('#cti', m.el).value, inicio: new Date(U.$('#ci', m.el).value).toISOString(), fim: new Date(U.$('#cf', m.el).value).toISOString(), descricao: U.$('#cd', m.el).value.trim() || null, grupo_id: grupo || (U.$('#cg', m.el) && U.$('#cg', m.el).value) || null };
        if (row.titulo.length < 3) return aviso('Dê um título.');
        sb.from('desafios').insert(row).select().single().then(function (r) { if (r.error) return aviso(WP.erro(r.error)); m.fechar(); irPara(function () { verComp(r.data.id); }); });
      };
    }
  };
  window.verComp = function (id) {
    casca('Competição', '<div id="cv"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    Promise.all([sb.from('desafios').select('*,grupos(nome)').eq('id', id).maybeSingle(), sb.rpc('desafio_ranking', { p_id: id }), sb.from('desafio_part').select('user_id').eq('desafio_id', id).eq('user_id', WP.uid()).maybeSingle()]).then(function (r) {
      var c = r[0].data, l = r[1].data || [], part = !!(r[2] && r[2].data), el = U.$('#cv'); if (!el || !c) { if (el) el.innerHTML = '<div class="vazio">Indisponível.</div>'; return; }
      var ativo = new Date(c.fim) > new Date(), tempo = /melhor/.test(c.tipo);
      el.innerHTML = '<div class="card"><h3>' + U.esc(c.titulo) + '</h3><div class="mu sm">' + TIPOS[c.tipo] + ' · ' + U.dataHora(c.inicio) + ' a ' + U.dataHora(c.fim) + (c.grupos ? ' · 👥 ' + U.esc(c.grupos.nome) : '') + '</div>' + (c.descricao ? '<p>' + U.esc(c.descricao) + '</p>' : '') +
        (ativo ? (part ? (c.criador !== WP.uid() ? '<button class="s" id="csai">Sair da competição</button>' : '') : '<button class="b" id="cent">🏁 Participar</button>') : '<span class="tag">Encerrada</span>') + '</div>' +
        '<div class="card"><h3>Ranking</h3><p class="mu xs" style="margin-top:-4px">Conta só corridas válidas gravadas no período (anti-trapaça).</p>' + l.map(function (x, i) {
          var v = x.valor == null ? '—' : tempo ? Geo.fmtTempo(x.valor) : c.tipo === 'km' ? String(x.valor).replace('.', ',') + ' km' : x.valor + ' corr.';
          return '<div class="rank" data-pp="' + x.user_id + '"><span class="pos">' + (i < 3 && x.valor != null && +x.valor > 0 ? ['🥇', '🥈', '🥉'][i] : i + 1) + '</span>' + WP.avatar(x, 'av mini') + '<div style="flex:1"><b>' + U.esc(x.nome) + '</b><div class="mu xs">@' + U.esc(x.apelido) + '</div></div><span class="val">' + v + '</span></div>';
        }).join('') + '</div>';
      U.$$('[data-pp]', el).forEach(function (d) { d.onclick = function () { abrirPerfil(d.dataset.pp); }; });
      if (U.$('#cent')) U.$('#cent').onclick = function () { if (!WP.exigir('desafios', 'Competições')) return; sb.from('desafio_part').insert({ desafio_id: id, user_id: WP.uid() }).then(function (x) { if (x.error) return aviso(WP.erro(x.error)); verComp(id); }); };
      if (U.$('#csai')) U.$('#csai').onclick = function () { sb.from('desafio_part').delete().eq('desafio_id', id).eq('user_id', WP.uid()).then(function () { verComp(id); }); };
    });
  };
})();
