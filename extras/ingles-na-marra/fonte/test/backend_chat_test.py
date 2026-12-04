# 2.9.3: chat — backend contra o Supabase de verdade. Contas de teste @inmteste.dev, apagadas no fim (as mensagens vão junto, cascade).
import json, os, time
exec(open(os.path.join(os.path.dirname(__file__), 'backend_test.py')).read().split("A_id, A = signup")[0])
TAG = 'inmchat%d' % (int(time.time()) % 100000)
ids = []
def err(j): return str(j.get('message') if isinstance(j, dict) else j)
try:
    U = {}
    for k in 'abcdm':
        i, t = signup(TAG + k); ids.append(i); U[k] = (i, t)
    sql("update profiles set is_admin = true where id = '%s'" % U['m'][0])
    sql("update profiles set first_name = 'joão' where id = '%s'" % U['a'][0])
    A, B, Cc, M = U['a'][1], U['b'][1], U['c'][1], U['m'][1]
    # anon não lê nem manda; tabela direta fechada
    s, j = rpc('get_chat', {}, None); res['anon_get'] = s; assert s >= 400
    s, j = http('GET', '/rest/v1/chat_messages?select=*', None, A); res['direct_select'] = (s, str(j)[:80]); assert s >= 400 or j == []
    s, j = http('POST', '/rest/v1/chat_messages', {'user_id': U['a'][0], 'body': 'hack'}, A); res['direct_insert'] = s; assert s >= 400
    s, j = http('GET', '/rest/v1/chat_ping?select=n', None, A); res['ping_read'] = (s, j); assert s == 200 and len(j) == 1
    n0 = j[0]['n']
    # envio + filtro
    s, j = rpc('send_chat', {'p_body': '  Oi   galera, que p0rr4 de lição!  '}, A); res['send_filter'] = j; assert s == 200 and j['body'] == 'Oi galera, que *** de lição!', j
    s, j = rpc('send_chat', {'p_body': 'de novo'}, A); res['rate_limit'] = (s, err(j)); assert s >= 400 and 'muito_rapido' in err(j)
    s, j = rpc('send_chat', {'p_body': 'me chama no zap 92 99123-4567'}, B); res['phone'] = err(j); assert 'sem_dados_pessoais' in err(j)
    s, j = rpc('send_chat', {'p_body': 'entra em www.site.com'}, B); res['link'] = err(j); assert 'sem_links' in err(j)
    s, j = rpc('send_chat', {'p_body': 'x' * 301}, B); res['too_long'] = err(j); assert 'msg_invalida' in err(j)
    s, j = rpc('send_chat', {'p_body': '   '}, B); assert 'msg_invalida' in err(j)
    s, j = rpc('send_chat', {'p_body': 'What the FUCK, bro? Fiz 455 XP'}, B); res['send_b'] = j; assert j['body'] == 'What the ***, bro? Fiz 455 XP', j
    bid = j['id']
    s, j = http('GET', '/rest/v1/chat_ping?select=n', None, A); assert j[0]['n'] >= n0 + 2
    s, g = rpc('get_chat', {}, Cc); mine = [m for m in g['msgs'] if m['uid'] in (U['a'][0], U['b'][0])]
    res['get_chat_c'] = mine; assert len(mine) == 2 and mine[0]['name'] == 'João' and mine[1]['me'] is False and g['on'] is True and g['muted'] is False
    # denúncia: própria não pode; 3 diferentes escondem
    s, j = rpc('report_chat', {'p_id': bid}, B); assert 'alvo_invalido' in err(j)
    s, j = rpc('report_chat', {'p_id': bid}, A); assert j == 1
    s, j = rpc('report_chat', {'p_id': bid}, A); assert j == 1  # mesma pessoa não conta 2x
    s, j = rpc('report_chat', {'p_id': bid}, Cc); assert j == 2
    s, g = rpc('get_chat', {}, Cc); assert any(m['id'] == bid and m['rep'] for m in g['msgs'])
    s, j = rpc('report_chat', {'p_id': bid}, M); res['reports_3'] = j; assert j == 3
    s, g = rpc('get_chat', {}, Cc); assert not any(m['id'] == bid for m in g['msgs']); res['hidden_after_3'] = True
    # admin restaura e apaga
    s, j = rpc('admin_chat_list', {'p_mode': 'reported'}, A); assert 'somente_admin' in err(j)
    s, L = rpc('admin_chat_list', {'p_mode': 'reported'}, M); row = [m for m in L['msgs'] if m['id'] == bid][0]; res['admin_row'] = {k: row[k] for k in ('status', 'reports', 'muted')}
    assert row['status'] == 'hidden' and row['reports'] == 3
    s, j = rpc('admin_chat_set', {'p_id': bid, 'p_status': 'ok'}, M); assert s in (200, 204), j
    s, g = rpc('get_chat', {}, Cc); assert any(m['id'] == bid for m in g['msgs']); res['restored'] = True
    s, j = rpc('admin_chat_set', {'p_id': bid, 'p_status': 'deleted'}, M)
    s, g = rpc('get_chat', {}, Cc); assert not any(m['id'] == bid for m in g['msgs']); res['admin_deleted'] = True
    # bloqueio: C bloqueia A -> não vê; desbloqueia -> vê
    s, j = rpc('block_chat_user', {'p_target': U['c'][0]}, Cc); assert 'alvo_invalido' in err(j)
    rpc('block_chat_user', {'p_target': U['a'][0]}, Cc)
    s, g = rpc('get_chat', {}, Cc); assert not any(m['uid'] == U['a'][0] for m in g['msgs'])
    s, g2 = rpc('get_chat', {}, B); assert any(m['uid'] == U['a'][0] for m in g2['msgs'])  # só quem bloqueou deixa de ver
    s, bl = rpc('my_chat_blocks', {}, Cc); res['blocks'] = bl; assert len(bl) == 1 and bl[0]['name'] == 'João'
    rpc('unblock_chat_user', {'p_target': U['a'][0]}, Cc)
    s, g = rpc('get_chat', {}, Cc); assert any(m['uid'] == U['a'][0] for m in g['msgs']); res['block_unblock'] = 'ok'
    # silenciar
    s, j = rpc('admin_chat_mute', {'p_user': U['m'][0], 'p_on': True}, M); assert 'nao_pode_silenciar_admin' in err(j)
    rpc('admin_chat_mute', {'p_user': U['b'][0], 'p_on': True}, M); time.sleep(3.2)
    s, j = rpc('send_chat', {'p_body': 'oi'}, B); res['muted_send'] = err(j); assert 'chat_silenciado' in err(j)
    s, g = rpc('get_chat', {}, B); assert g['muted'] is True
    s, L = rpc('admin_chat_list', {'p_mode': 'all'}, M); assert any(x['uid'] == U['b'][0] for x in L['muted'])
    rpc('admin_chat_mute', {'p_user': U['b'][0], 'p_on': False}, M)
    s, j = rpc('send_chat', {'p_body': 'voltei'}, B); assert s == 200, j
    # desligar o chat
    rpc('admin_chat_toggle', {'p_on': False}, M)
    s, g = rpc('get_chat', {}, Cc); assert g['on'] is False and g['msgs'] == []
    s, j = rpc('send_chat', {'p_body': 'alguém?'}, Cc); res['off_send'] = err(j); assert 'chat_desligado' in err(j)
    rpc('admin_chat_toggle', {'p_on': True}, M)
    s, g = rpc('get_chat', {}, Cc); assert g['on'] is True
    res['RESULT'] = 'OK'
finally:
    sql("update app_settings set chat_on = true where id = 1")
    if ids: sql("delete from auth.users where id in ('%s')" % "','".join(ids))
    res['cleanup_left'] = sql("select (select count(*) from auth.users where email like '%s%%') u, (select count(*) from chat_messages m where not exists (select 1 from auth.users x where x.id = m.user_id)) orphan" % TAG)[0]
    print(json.dumps(res, indent=1, ensure_ascii=False, default=str))
