# 2.9.5: mídia no chat privado — backend contra o Supabase de verdade. Contas @inmteste.dev, apagadas no fim
# (cascade leva mensagens/fichas/figurinhas; os arquivos do Storage o sweep apaga, e conferimos isso no fim).
import json, os, time, urllib.request, urllib.error
exec(open(os.path.join(os.path.dirname(__file__), 'backend_test.py')).read().split("A_id, A = signup")[0])
FX = '/workspace/work/r295/fx'
TAG = 'inmmd%d' % (int(time.time()) % 100000)
ids = []
def sql(q):
    for k in range(3):
        try:
            out = subprocess.run([Q, q], capture_output=True, text=True, timeout=25).stdout.strip()
            return json.loads(out)
        except Exception as e: last = e; time.sleep(2)
    raise last
def err(j): return str(j.get('message') if isinstance(j, dict) else j)
def up(bucket, path, file_or_bytes, mime, tok):
    data = open(file_or_bytes, 'rb').read() if isinstance(file_or_bytes, str) else file_or_bytes
    return http_raw('POST', '/storage/v1/object/%s/%s' % (bucket, path), data, tok, mime)
def http_raw(method, path, data, tok, mime='application/octet-stream'):
    h = {'apikey': ANON, 'Authorization': 'Bearer ' + tok, 'Content-Type': mime, 'x-upsert': 'false'}
    req = urllib.request.Request(URL + path, method=method, headers=h, data=data)
    try:
        with urllib.request.urlopen(req) as r: return r.status, r.read()
    except urllib.error.HTTPError as e: return e.code, e.read()
def sign(bucket, path, tok):
    s, j = http('POST', '/storage/v1/object/sign/%s/%s' % (bucket, path), {'expiresIn': 600}, tok)
    return s, j
def fetch_signed(j):
    u = URL + '/storage/v1' + j['signedURL']
    with urllib.request.urlopen(u) as r: return r.status, len(r.read())
def send(kind, f, mime, tok, peer, meta=None, cap='', thumb=None, snd=None):
    size = os.path.getsize(f) if isinstance(f, str) else len(f)
    s, t = rpc('dm_media_begin', {'p_peer': peer, 'p_kind': kind, 'p_mime': mime, 'p_size': size, 'p_thumb': bool(thumb), 'p_snd_mime': snd[1] if snd else None}, tok)
    if s != 200: return s, t
    s2, b = up('dm-media', t['path'], f, mime, tok); assert s2 == 200, (s2, b)
    if thumb: assert up('dm-media', t['thumb'], thumb, 'image/jpeg', tok)[0] == 200
    if snd: assert up('dm-media', t['snd'], snd[0], snd[1], tok)[0] == 200
    return rpc('dm_send_media', {'p_ticket': t['ticket'], 'p_caption': cap, 'p_meta': meta or {}}, tok)
try:
    U = {}
    for k in 'abcm':
        i, t = signup(TAG + k); ids.append(i); U[k] = (i, t)
    sql("update profiles set is_admin = true where id = '%s'" % U['m'][0])
    a, b, c, m = (U[k][0] for k in 'abcm'); A, B, C, M = (U[k][1] for k in 'abcm')
    # upload sem ficha: recusado
    s, j = up('dm-media', a + '/x.jpg', FX + '/img.jpg', 'image/jpeg', A); res['upload_no_ticket'] = s; assert s >= 400
    # tipo/tamanho errados na ficha
    s, j = rpc('dm_media_begin', {'p_peer': b, 'p_kind': 'video', 'p_mime': 'video/mp4', 'p_size': 5000000}, A); assert 'midia_grande' in err(j); res['video_5mb'] = err(j)
    s, j = rpc('dm_media_begin', {'p_peer': b, 'p_kind': 'image', 'p_mime': 'application/pdf', 'p_size': 1000}, A); assert 'midia_invalida' in err(j)
    # áudio (webm) com onda
    s, j = send('audio', FX + '/a.webm', 'audio/webm', A, b, {'dur': 4.0, 'wave': [1, 5, 9, 3, 20, -2]}); res['audio'] = j; assert s == 200, j
    time.sleep(3.1)
    # foto com legenda filtrada
    s, j = send('image', FX + '/img.jpg', 'image/jpeg', A, b, {'w': 1280, 'h': 720}, cap='olha que merda de foto'); res['image'] = j; assert s == 200 and j['body'] == 'olha que *** de foto', j
    img_id = j['id']; time.sleep(3.1)
    s, j = send('image', FX + '/img.jpg', 'image/jpeg', A, b, cap='me chama www.site.com'); assert 'sem_links' in err(j); res['caption_link'] = err(j)
    time.sleep(3.1)
    # vídeo com capa; duração > 15 s recusada
    s, j = send('video', FX + '/v.mp4', 'video/mp4', A, b, {'dur': 25}, thumb=open(FX + '/img.jpg', 'rb').read()); assert 'midia_longa' in err(j); res['video_long'] = err(j)
    time.sleep(3.1)
    s, j = send('video', FX + '/v.mp4', 'video/mp4', A, b, {'dur': 5, 'w': 640, 'h': 480}, thumb=open(FX + '/img.jpg', 'rb').read()); res['video'] = j; assert s == 200, j
    vid_id = j['id']; time.sleep(3.1)
    # figurinha pronta
    s, j = rpc('dm_send_sticker', {'p_peer': b, 'p_sticker': 'r03'}, A); assert s == 200, j
    s, j = rpc('dm_send_sticker', {'p_peer': b, 'p_sticker': 'r04'}, A); assert 'muito_rapido' in err(j); res['rate_limit_sticker'] = err(j)
    time.sleep(3.1)
    s, j = rpc('dm_send_sticker', {'p_peer': b, 'p_sticker': '../x'}, A); assert 'msg_invalida' in err(j)
    # Minhas figurinhas: cria com som
    s, st = rpc('sticker_begin', {'p_mime': 'image/png', 'p_size': 20000, 'p_shape': 'circle', 'p_snd_mime': 'audio/webm'}, A); assert s == 200, st
    png = open(FX + '/img.jpg', 'rb').read()
    assert up('dm-stickers', st['img'], png, 'image/png', A)[0] == 200
    assert up('dm-stickers', st['snd'], FX + '/a.webm', 'audio/webm', A)[0] == 200
    s, j = rpc('sticker_commit', {'p_id': st['id']}, A); assert s == 200, j
    s, L = rpc('my_stickers', {}, A); assert len(L) == 1 and L[0]['shape'] == 'circle'; res['my_stickers'] = len(L)
    s, L = rpc('my_stickers', {}, B); assert L == []
    s, j = sign('dm-stickers', st['img'], B); res['stk_other_sign'] = s; assert s >= 400
    # manda a figurinha do aluno (vira csticker com som)
    s, j = send('csticker', png, 'image/png', A, b, {'shape': 'circle', 'dur': 4}, snd=(open(FX + '/a.webm', 'rb').read(), 'audio/webm')); assert s == 200, j
    cst_id = j['id']
    # B lê: campos de mídia, URLs assinadas
    s, G = rpc('dm_get', {'p_peer': a}, B); msgs = G['msgs']; res['b_kinds'] = [x['kind'] for x in msgs]
    assert [x['kind'] for x in msgs] == ['audio', 'image', 'video', 'sticker', 'csticker'], msgs
    au = msgs[0]; assert au['meta']['wave'] == [1, 5, 9, 3, 9, 0] and au['st'] == 'ok' and au['meta']['mime'] == 'audio/webm'
    assert msgs[1]['cap'] == 'olha que *** de foto' and msgs[1]['body'].startswith('📷 Foto')
    assert G['media']['used'] == 0 and G['media']['cap'] == 50
    for x in (msgs[0]['p'], msgs[1]['p'], msgs[2]['p'], msgs[2]['t'], msgs[4]['p'], msgs[4]['s']):
        s, j = sign('dm-media', x, B); assert s == 200, (x, j); assert fetch_signed(j)[0] == 200
    res['b_signed_ok'] = 6
    # C (fora da conversa) não lê
    s, j = sign('dm-media', msgs[1]['p'], C); res['c_sign'] = s; assert s >= 400
    s, j = sign('dm-media', msgs[1]['p'], M); res['admin_sign_unreported'] = s; assert s >= 400
    # dm_home mostra rótulo
    s, H = rpc('dm_home', {}, B); res['home_last'] = H['convs'][0]['last']['body']; assert H['convs'][0]['last']['body'] == '⭐ Figurinha'
    # denúncia da foto: some pro B, admin vê e lê a mídia
    s, j = rpc('dm_report', {'p_id': img_id}, B); assert s == 200
    s, j = sign('dm-media', msgs[1]['p'], B); res['b_sign_after_report'] = s; assert s >= 400
    s, L = rpc('admin_dm_list', {}, M); mm = [x for x in L['msgs'] if x['id'] == img_id][0]; assert mm['kind'] == 'image' and mm['p'] == msgs[1]['p']
    s, j = sign('dm-media', mm['p'], M); res['admin_sign_reported'] = s; assert s == 200
    # bloqueio: B bloqueia A → A não manda mídia, B não lê mais
    s, j = rpc('block_chat_user', {'p_target': a}, B); assert s in (200, 204)
    time.sleep(3.1)
    s, j = rpc('dm_media_begin', {'p_peer': b, 'p_kind': 'image', 'p_mime': 'image/jpeg', 'p_size': 1000}, A); res['blocked_begin'] = err(j); assert 'nao_disponivel' in err(j)
    s, j = rpc('dm_send_sticker', {'p_peer': b, 'p_sticker': 'r01'}, A); assert 'nao_disponivel' in err(j)
    s, j = sign('dm-media', msgs[0]['p'], B); res['blocked_sign'] = s; assert s >= 400
    s, j = rpc('unblock_chat_user', {'p_target': a}, B)
    # expiração: data antiga no vídeo → sweep marca e apaga arquivos
    sql("update dm_messages set created_at = now() - interval '8 days' where id = %d" % vid_id)
    sql("update dm_messages set created_at = now() - interval '8 days' where id = %d" % img_id)  # denunciada: NÃO expira
    s, G = rpc('dm_get', {'p_peer': a}, B); v = [x for x in G['msgs'] if x['id'] == vid_id][0]; assert v['st'] == 'expired'  # leitura já recusa
    s, j = sign('dm-media', v['p'], B); assert s >= 400
    sql("update storage.objects set created_at = now() - interval '1 hour' where bucket_id = 'dm-media' and name like '%s/%%'" % a)
    r = sql("select public.inm_dm_sweep() r")[0]['r']; res['sweep1'] = r; assert r['expired'] == 1 and r['files'] >= 2, r
    time.sleep(6)
    left = sql("select name from storage.objects where bucket_id='dm-media' and name like '%s/%%'" % a)
    names = [x['name'] for x in left]; res['objects_after_sweep'] = len(names)
    assert v['p'] not in names and v['t'] not in names, names
    assert msgs[1]['p'] in names  # denunciada fica
    s, j = sign('dm-media', msgs[1]['p'], M); assert s == 200
    # admin resolve → próxima varredura expira e apaga
    s, j = rpc('admin_dm_resolve_msg', {'p_id': img_id}, M); assert s in (200, 204), j
    r = sql("select public.inm_dm_sweep() r")[0]['r']; res['sweep2'] = r; assert r['expired'] == 1
    time.sleep(5)
    names = [x['name'] for x in sql("select name from storage.objects where bucket_id='dm-media' and name like '%s/%%'" % a)]
    assert msgs[1]['p'] not in names; res['reported_deleted_after_resolve'] = True
    # teto diário: baixa pra 3 e testa (já usou 5 fichas hoje... A tem >3)
    sql("update app_settings set dm_media_cap = 3 where id = 1")
    s, j = rpc('dm_media_begin', {'p_peer': b, 'p_kind': 'image', 'p_mime': 'image/jpeg', 'p_size': 1000}, A); res['cap'] = err(j); assert 'teto_midia' in err(j)
    s, j = rpc('dm_media_begin', {'p_peer': b, 'p_kind': 'image', 'p_mime': 'image/jpeg', 'p_size': 1000}, C); assert s == 200, j
    sql("update app_settings set dm_media_cap = 50 where id = 1")
    s, j = rpc('admin_dm_media_cap', {'p_cap': 50}, A); assert 'somente_admin' in err(j)
    s, j = rpc('admin_dm_media_cap', {'p_cap': 50}, M); assert j == 50
    # silenciado não manda mídia
    sql("insert into chat_mutes (user_id) values ('%s') on conflict do nothing" % c)
    s, j = rpc('dm_media_begin', {'p_peer': b, 'p_kind': 'image', 'p_mime': 'image/jpeg', 'p_size': 1000}, C); assert 'chat_silenciado' in err(j)
    # dm_sweep_now (gatilho no uso)
    s, j = rpc('dm_sweep_now', {}, B); res['sweep_now'] = j
    res['ok'] = True
finally:
    for i in ids: sql("delete from auth.users where id = '%s'" % i)
    sql("delete from chat_mutes where user_id not in (select id from auth.users)")
    sql("update storage.objects set created_at = now() - interval '1 hour' where bucket_id in ('dm-media','dm-stickers') and split_part(name,'/',1) in (%s)" % ','.join("'%s'" % i for i in ids))
    res['final_sweep'] = sql("select public.inm_dm_sweep() r")[0]['r']
    time.sleep(6)
    res['leftover_objects'] = sql("select count(*) n from storage.objects where bucket_id in ('dm-media','dm-stickers') and split_part(name,'/',1) in (%s)" % ','.join("'%s'" % i for i in ids))[0]['n']
    json.dump(res, open(os.path.join(os.path.dirname(__file__), 'backend_media_result.json'), 'w'), indent=1, ensure_ascii=False, default=str)
    print(json.dumps(res, indent=1, ensure_ascii=False, default=str))
