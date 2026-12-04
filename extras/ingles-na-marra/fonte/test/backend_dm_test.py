# 2.9.4: chat privado 1:1 — backend contra o Supabase de verdade. Contas @inmteste.dev, apagadas no fim (cascade leva tudo).
import json, os, time
exec(open(os.path.join(os.path.dirname(__file__), 'backend_test.py')).read().split("A_id, A = signup")[0])
TAG = 'inmdm%d' % (int(time.time()) % 100000)
ids = []
def err(j): return str(j.get('message') if isinstance(j, dict) else j)
try:
    U = {}
    for k in 'abcdm':
        i, t = signup(TAG + k); ids.append(i); U[k] = (i, t)
    sql("update profiles set is_admin = true where id = '%s'" % U['m'][0])
    sql("update profiles set first_name = 'joão' where id = '%s'" % U['a'][0])
    a, b, c, d, m = (U[k][0] for k in 'abcdm')
    A, B, C, D, M = (U[k][1] for k in 'abcdm')
    # anon e tabela direta fechados; sala aberta desligada
    s, j = rpc('dm_home', {}, None); res['anon_home'] = s; assert s >= 400
    s, j = http('GET', '/rest/v1/dm_messages?select=*', None, A); res['direct_select'] = (s, str(j)[:80]); assert s >= 400 or j == []
    s, j = http('POST', '/rest/v1/dm_messages', {'sender': a, 'recipient': b, 'lo': min(a, b), 'hi': max(a, b), 'body': 'hack'}, A); res['direct_insert'] = s; assert s >= 400
    s, j = rpc('send_chat', {'p_body': 'oi sala'}, A); res['old_room_send'] = err(j); assert 'chat_desligado' in err(j)
    s, j = rpc('get_chat', {}, A); assert j['on'] is False and j['msgs'] == []
    # lista de alunos + busca
    s, L = rpc('dm_students', {'p_q': TAG}, B); res['students_search'] = [x['apelido'] for x in L]
    assert s == 200 and set(x['uid'] for x in L) == {a, c, d, m}, L
    s, L = rpc('dm_students', {'p_q': 'joão'}, B); assert any(x['uid'] == a and x['name'] == 'João' for x in L)
    s, L = rpc('dm_students', {'p_q': '%'}, B); assert isinstance(L, list)
    # ping inicial
    s, j = http('GET', '/rest/v1/dm_ping?select=user_id,n', None, B); res['ping_before'] = j
    # envio direto + filtro
    s, j = rpc('dm_send', {'p_peer': b, 'p_body': '  Oi   Bia, que p0rr4 de lição!  '}, A); res['send_filter'] = j; assert s == 200 and j['body'] == 'Oi Bia, que *** de lição!', j
    m1 = j['id']
    s, j = rpc('dm_send', {'p_peer': b, 'p_body': 'de novo'}, A); res['rate_limit'] = err(j); assert 'muito_rapido' in err(j)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'me chama no zap 92 99123-4567'}, B); res['phone'] = err(j); assert 'sem_dados_pessoais' in err(j)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'entra em www.site.com'}, B); res['link'] = err(j); assert 'sem_links' in err(j)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'me segue @fulano_123'}, B); assert 'sem_dados_pessoais' in err(j)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'x' * 301}, B); res['too_long'] = err(j); assert 'msg_invalida' in err(j)
    s, j = rpc('dm_send', {'p_peer': b, 'p_body': 'oi eu'}, B); assert 'alvo_invalido' in err(j)
    # B: ping subiu, não lida, conversa aparece
    s, j = http('GET', '/rest/v1/dm_ping?select=user_id,n', None, B); res['ping_after'] = j; assert len(j) == 1 and j[0]['user_id'] == b and j[0]['n'] >= 1
    s, n = rpc('dm_unread', {}, B); res['unread_b'] = n; assert n == 1
    s, H = rpc('dm_home', {}, B); cv = H['convs']; res['home_b'] = cv; assert len(cv) == 1 and cv[0]['uid'] == a and cv[0]['unread'] == 1 and cv[0]['last']['me'] is False
    s, G = rpc('dm_get', {'p_peer': a}, B); assert G['can'] and len(G['msgs']) == 1 and G['msgs'][0]['body'] == 'Oi Bia, que *** de lição!'
    s, n = rpc('dm_unread', {}, B); assert n == 0
    s, G = rpc('dm_get', {'p_peer': b}, A); assert G['msgs'][0]['seen'] is True; res['seen'] = True
    # privado de verdade: C não vê a conversa A-B
    s, H = rpc('dm_home', {}, C); assert H['convs'] == []
    s, G = rpc('dm_get', {'p_peer': a}, C); assert G['msgs'] == []
    s, j = rpc('dm_report', {'p_id': m1}, C); assert 'alvo_invalido' in err(j)
    # B responde (palavrão em inglês)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'What the FUCK, bro? Fiz 455 XP'}, B); assert j['body'] == 'What the ***, bro? Fiz 455 XP', j
    m2 = j['id']; time.sleep(3.1)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'Tu é um otário'}, B); m3 = j['id']; assert j['body'] == 'Tu é um ***', j
    # denúncia: o remetente não pode; quem recebeu sim, some na hora
    s, j = rpc('dm_report', {'p_id': m3}, B); assert 'alvo_invalido' in err(j)
    s, j = rpc('dm_report', {'p_id': m3}, A); res['report'] = j; assert j['reporters'] == 1 and j['auto_muted'] is False
    s, G = rpc('dm_get', {'p_peer': b}, A); assert not any(x['id'] == m3 for x in G['msgs'])
    s, G = rpc('dm_get', {'p_peer': a}, B); assert not any(x['id'] == m3 for x in G['msgs'])
    # admin: só denunciadas, com contexto
    s, j = rpc('admin_dm_list', {}, A); assert 'somente_admin' in err(j)
    s, L = rpc('admin_dm_list', {}, M); mine = [x for x in L['msgs'] if x['from']['uid'] in (a, b)]
    res['admin_list'] = [{'id': x['id'], 'status': x['status'], 'ctx': len(x['ctx'])} for x in mine]
    assert len(mine) == 1 and mine[0]['id'] == m3 and mine[0]['status'] == 'hidden' and mine[0]['reports'] == 1
    assert [x['id'] for x in mine[0]['ctx']] == [m1, m2, m3] and mine[0]['ctx'][-1]['cur'] is True
    s, j = rpc('admin_dm_set', {'p_id': m1, 'p_status': 'deleted'}, M); res['admin_set_unreported'] = err(j); assert 'msg_inexistente' in err(j)
    s, j = rpc('admin_dm_set', {'p_id': m3, 'p_status': 'ok'}, M); assert s in (200, 204), j
    s, G = rpc('dm_get', {'p_peer': b}, A); assert any(x['id'] == m3 for x in G['msgs']); res['restored'] = True
    s, j = rpc('admin_dm_set', {'p_id': m3, 'p_status': 'deleted'}, M)
    s, G = rpc('dm_get', {'p_peer': b}, A); assert not any(x['id'] == m3 for x in G['msgs']); res['admin_deleted'] = True
    # silêncio automático: 3 alunos diferentes denunciam D
    rep = []
    for who, W in (('a', A), ('b', B), ('c', C)):
        s, j = rpc('dm_send', {'p_peer': U[who][0], 'p_body': 'oi ' + who}, D); assert s == 200, j
        rep.append((j['id'], W)); time.sleep(3.1)
    r = [rpc('dm_report', {'p_id': i}, W)[1] for i, W in rep]; res['auto_mute'] = r
    assert r[1]['auto_muted'] is False and r[2]['auto_muted'] is True
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'oi?'}, D); res['muted_send'] = err(j); assert 'chat_silenciado' in err(j)
    s, H = rpc('dm_home', {}, D); assert H['muted'] is True
    s, L = rpc('admin_dm_list', {}, M); assert any(x['uid'] == d for x in L['muted'])
    rpc('admin_chat_mute', {'p_user': d, 'p_on': False}, M)
    s, j = rpc('admin_chat_mute', {'p_user': m, 'p_on': True}, M); assert 'nao_pode_silenciar_admin' in err(j)
    # silenciar manual (admin)
    rpc('admin_chat_mute', {'p_user': c, 'p_on': True}, M)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'oi'}, C); assert 'chat_silenciado' in err(j)
    rpc('admin_chat_mute', {'p_user': c, 'p_on': False}, M)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'oi joão'}, C); assert s == 200, j; res['unmute_send'] = 'ok'
    # denunciar CONTATO: vai pro admin com contexto; conta pro silêncio automático; admin resolve
    s, j = rpc('dm_report_user', {'p_target': c}, C); assert 'alvo_invalido' in err(j)
    s, j = rpc('dm_report_user', {'p_target': c}, A); res['report_user'] = j; assert s == 200 and j['reporters'] == 1
    s, j = rpc('dm_report_user', {'p_target': c}, A); assert j['reporters'] == 1   # repetir não soma
    s, L = rpc('admin_dm_list', {}, M); ur = [x for x in L['users'] if x['target']['uid'] == c]
    res['admin_users'] = [{'rep': x['reporter']['apelido'], 'ctx': [y['body'] for y in x['ctx']]} for x in ur]
    assert len(ur) == 1 and ur[0]['reporter']['uid'] == a and ur[0]['ctx'][-1]['body'] == 'oi joão' and ur[0]['cleared'] is False
    rpc('dm_report_user', {'p_target': c}, B); s, j = rpc('dm_report_user', {'p_target': c}, D); res['report_user_3'] = j; assert j['auto_muted'] is True
    s, j = rpc('admin_dm_resolve_user', {'p_reporter': a, 'p_target': c}, A); assert 'somente_admin' in err(j)
    for W in (a, b, d): rpc('admin_dm_resolve_user', {'p_reporter': W, 'p_target': c}, M)
    rpc('admin_chat_mute', {'p_user': c, 'p_on': False}, M)
    s, L = rpc('admin_dm_list', {}, M); assert all(x['cleared'] for x in L['users'] if x['target']['uid'] == c); res['resolve_user'] = 'ok'
    # bloqueio: A bloqueia B -> B não manda, A some da lista de B (e B da de A), conversas somem
    s, j = rpc('block_chat_user', {'p_target': a}, A); assert 'alvo_invalido' in err(j)
    rpc('block_chat_user', {'p_target': b}, A)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'oi?'}, B); res['blocked_send'] = err(j); assert 'nao_disponivel' in err(j)
    s, j = rpc('dm_send', {'p_peer': b, 'p_body': 'oi?'}, A); assert 'nao_disponivel' in err(j)
    s, L = rpc('dm_students', {'p_q': TAG}, B); assert not any(x['uid'] == a for x in L); res['blocked_hidden_from_list'] = True
    s, L = rpc('dm_students', {'p_q': TAG}, A); assert not any(x['uid'] == b for x in L)
    s, H = rpc('dm_home', {}, B); assert not any(x['uid'] == a for x in H['convs'])
    s, G = rpc('dm_get', {'p_peer': a}, B); assert G['can'] is False and G['msgs'] == []
    s, bl = rpc('my_chat_blocks', {}, A); res['blocks'] = [x['name'] for x in bl]; assert len(bl) == 1 and bl[0]['uid'] == b
    rpc('unblock_chat_user', {'p_target': b}, A); time.sleep(3.1)
    s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'voltei'}, B); assert s == 200, j; res['unblock'] = 'ok'
    # "receber de qualquer aluno" desligado: só quem já conversou contigo
    s, j = rpc('dm_set_open', {'p_open': False}, C); assert j is False
    s, j = rpc('dm_send', {'p_peer': c, 'p_body': 'oi c'}, B); res['closed_new'] = err(j); assert 'nao_recebe' in err(j)
    s, G = rpc('dm_get', {'p_peer': c}, B); assert G['can'] is False and G['why'] == 'nao_recebe'
    s, j = rpc('dm_send', {'p_peer': c, 'p_body': 'oi c'}, A); assert s == 200, j   # C já escreveu pro A antes
    rpc('dm_set_open', {'p_open': True}, C); time.sleep(3.1)
    s, j = rpc('dm_send', {'p_peer': c, 'p_body': 'oi c'}, B); assert s == 200, j; res['open_again'] = 'ok'
    # desligar o chat
    rpc('admin_chat_toggle', {'p_on': False}, M)
    s, H = rpc('dm_home', {}, C); assert H['on'] is False
    s, G = rpc('dm_get', {'p_peer': a}, C); assert G['msgs'] == []
    time.sleep(3.1); s, j = rpc('dm_send', {'p_peer': a, 'p_body': 'alguém?'}, C); res['off_send'] = err(j); assert 'chat_desligado' in err(j)
    rpc('admin_chat_toggle', {'p_on': True}, M)
    s, H = rpc('dm_home', {}, C); assert H['on'] is True
    # limite de 100 por conversa (inserção direta via SQL pra não esperar 3 s x 100)
    lo, hi = min(a, b), max(a, b)
    sql("insert into dm_messages (sender, recipient, lo, hi, body, created_at) select '%s','%s','%s','%s','spam '||g, now() - interval '1 hour' from generate_series(1,105) g" % (a, b, lo, hi))
    time.sleep(3.1); s, j = rpc('dm_send', {'p_peer': b, 'p_body': 'última'}, A); assert s == 200, j
    cnt = sql("select count(*) n, count(*) filter (where id = %d) rep from dm_messages where lo='%s' and hi='%s'" % (m3, lo, hi))[0]
    res['trim_100'] = cnt; assert cnt['n'] == 101 and cnt['rep'] == 1   # 100 + a denunciada guardada
    res['RESULT'] = 'OK'
finally:
    sql("update app_settings set chat_on = true where id = 1")
    if ids: sql("delete from auth.users where id in ('%s')" % "','".join(ids))
    res['cleanup_left'] = sql("select (select count(*) from auth.users where email like '%s%%') u, (select count(*) from dm_messages m where not exists (select 1 from auth.users x where x.id = m.sender)) orphan, (select count(*) from dm_ping p where not exists (select 1 from auth.users x where x.id = p.user_id)) ping_orphan" % TAG)[0]
    print(json.dumps(res, indent=1, ensure_ascii=False, default=str))
