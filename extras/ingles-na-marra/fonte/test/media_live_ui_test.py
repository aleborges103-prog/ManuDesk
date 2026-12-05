# 2.9.5: mídia no chat privado, Chrome headless contra o Supabase DE VERDADE (contas @inmteste.dev, apagadas no fim).
# Microfone falso do Chrome (--use-file-for-fake-audio-capture), foto/vídeo gerados no ffmpeg (/workspace/work/r295/fx).
# Em fases (< 2 min cada): python3 media_live_ui_test.py setup | p1 | p2 | p3 | cleanup
import asyncio, json, os, subprocess, sys, time
exec(open(os.path.join(os.path.dirname(__file__), 'dm_live_ui_test.py')).read().split("CASES = [")[0])
FX = '/workspace/work/r295/fx'; PORT = 8795
STF = '/tmp/md_live_state.json'; RESF = os.path.join(OUT, 'media_live_result.json')
ST = json.load(open(STF)) if os.path.exists(STF) else {}
R = json.load(open(RESF)) if os.path.exists(RESF) and sys.argv[1] != 'setup' else {}
ERRS = []
def sql(q):
    for k in range(3):
        try: return json.loads(subprocess.run([Q, q], capture_output=True, text=True, timeout=25).stdout.strip())
        except Exception as e: last = e; time.sleep(2)
    raise last
async def browser(p, w=380, h=780):
    b = await p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + FX + '/mic.wav', '--autoplay-policy=no-user-gesture-required'])
    ctx = await b.new_context(viewport={'width': w, 'height': h}); await ctx.grant_permissions(['microphone'], origin='http://localhost:%d' % PORT)
    await ctx.route('https://eieuwzacnpjddmcgstzz.supabase.co/**', sb_route)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: ERRS.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    return b, pg
async def student(p, key):
    b, pg = await browser(p)
    await pg.goto('http://localhost:%d/index.html' % PORT)
    await pg.wait_for_selector('#btnAuth', state='visible', timeout=20000)
    await pg.fill('#fEmail', ST['tag'] + key + '@inmteste.dev'); await pg.fill('#fPass', 'senha123'); await pg.click('#btnAuth')
    await pg.wait_for_function("() => document.querySelector('#home.on') || document.querySelector('#mLang.on')", timeout=20000)
    try: await pg.wait_for_selector('#mLang.on', timeout=5000); await pg.click('.lpb[data-c="en"]'); await pg.wait_for_timeout(600)
    except Exception: pass
    await pg.evaluate("() => { localStorage.setItem('inm_dm_rules','1'); document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); }")
    return b, pg
async def admin(p):
    b, M = await browser(p, 900, 1400)
    await M.goto('http://localhost:%d/admin.html' % PORT); await M.fill('#lEmail', ST['tag'] + 'm@inmteste.dev'); await M.fill('#lPass', 'senha123'); await M.click('#btnLogin')
    await M.wait_for_selector('#vPanel', state='visible', timeout=20000); return b, M
async def thread(pg, key):
    await pg.click('#nav button[data-go="chat"]')
    await pg.fill('#dmQ', ST['tag'] + key); await pg.wait_for_selector('#dmList .dmrow[data-uid="%s"]' % ST['ids'][key], timeout=15000)
    await pg.click('#dmList .dmrow[data-uid="%s"]' % ST['ids'][key]); await pg.wait_for_selector('#dmThread', state='visible')
async def kinds(pg): return await pg.evaluate("() => __INM.DM().msgs.map(m => m.kind)")
async def wait_kinds(pg, n, timeout=25):
    t0 = time.time()
    while time.time() - t0 < timeout:
        k = await kinds(pg)
        if len(k) >= n: return k
        await pg.wait_for_timeout(700)
    raise AssertionError('esperava %d msgs, tem %r' % (n, await kinds(pg)))
async def hold_mic(pg, ms, slide=0):
    bb = await pg.locator('#btnMic').bounding_box(); x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.wait_for_timeout(ms)
    if slide: await pg.mouse.move(x - slide, y, steps=6); await pg.wait_for_timeout(200)
    await pg.mouse.up()

async def p1(p):
    bA, A = await student(p, 'a'); bB, B = await student(p, 'b')
    await thread(A, 'b')
    R['mic_visible_empty_input'] = await A.is_visible('#btnMic') and not await A.is_visible('#btnChatSend')
    await A.fill('#chatIn', 'oi'); await A.dispatch_event('#chatIn', 'input'); R['send_visible_with_text'] = await A.is_visible('#btnChatSend'); await A.fill('#chatIn', ''); await A.dispatch_event('#chatIn', 'input')
    # áudio: segura 2,5 s
    await hold_mic(A, 2500); await wait_kinds(A, 1)
    R['rec_mime'] = await A.evaluate("() => __INM.recMime()")
    au = sql("select kind, meta from dm_messages where sender = '%s' order by id desc limit 1" % ST['ids']['a'])[0]; R['audio_row'] = au
    assert au['kind'] == 'audio' and 1.5 < au['meta']['dur'] < 4 and len(au['meta']['wave']) > 5
    # deslizar cancela
    await A.wait_for_timeout(3200); await hold_mic(A, 1500, slide=140); await A.wait_for_timeout(1500)
    R['slide_cancel_toast'] = await A.inner_text('#toast'); assert 'cancelado' in R['slide_cancel_toast']; assert len(await kinds(A)) == 1
    # foto: 900x900 → JPEG, prévia, legenda com palavrão
    await A.set_input_files('#dmPhotoIn', FX + '/face.jpg'); await A.wait_for_selector('#mMediaPrev.on', timeout=10000)
    R['photo_prev_info'] = await A.inner_text('#mvInfo'); await A.fill('#mvCap', 'olha essa merda'); await A.click('#mvYes'); await wait_kinds(A, 2)
    # figurinha com som do pacote
    await A.wait_for_timeout(3200); await A.click('#btnStk'); await A.wait_for_selector('#stkGrid button[data-pk="r12"]')
    R['pack_count'] = await A.eval_on_selector_all('#stkGrid button[data-pk]', 'e => e.length'); await A.screenshot(path=OUT + '/md-1-figurinhas.png')
    await A.click('#stkGrid button[data-pk="r12"]'); await wait_kinds(A, 3)
    await A.click('#btnStk')
    await A.wait_for_timeout(1500); await A.screenshot(path=OUT + '/md-2-enviado-a.png')
    # B recebe: foto borrada, toca pra ver; áudio toca; figurinha toca o som
    await thread(B, 'a'); k = await wait_kinds(B, 3); R['B_kinds'] = k; assert k == ['audio', 'image', 'sticker']
    await B.wait_for_timeout(2500)
    R['B_photo_blurred'] = await B.evaluate("() => !!document.querySelector('#chatList .mbox.blur img[src^=\"http\"]')"); assert R['B_photo_blurred']
    R['B_caption'] = await B.inner_text('#chatList .mcap'); assert R['B_caption'] == 'olha essa ***'
    await B.screenshot(path=OUT + '/md-3-b-borrada.png')
    await B.click('#chatList .mbox.blur .reveal'); await B.wait_for_timeout(500)
    R['B_revealed'] = await B.evaluate("() => !document.querySelector('#chatList .mbox.blur')"); assert R['B_revealed']
    await B.click('#chatList .mau .aup'); await B.wait_for_timeout(1500)
    R['B_audio_playing'] = await B.evaluate("() => !!(__INM.MD().audio && !__INM.MD().audio.paused && __INM.MD().audio.currentTime > 0)")
    R['B_audio_bars_progress'] = await B.eval_on_selector_all('#chatList .mau .wv i.p', 'e => e.length')
    await B.wait_for_timeout(1500); await B.screenshot(path=OUT + '/md-4-b-revelada-audio.png')
    await B.click('#chatList .stkb[data-stk]'); await B.wait_for_timeout(700)
    R['B_sticker_sound'] = await B.evaluate("() => !!(__INM.MD().audio && /r12\\.mp3$/.test(__INM.MD().audio.src) && !__INM.MD().audio.paused)")
    R['B_errors_p1'] = ERRS[:]
    for b in (bA, bB): await b.close()

async def p2(p):
    bA, A = await student(p, 'a')
    await thread(A, 'b'); await wait_kinds(A, 3)
    # vídeo de 20 s 720p → refeito ≤480p e cortado em 15 s
    t0 = time.time(); await A.set_input_files('#dmVideoIn', FX + '/v_long.webm')
    await A.wait_for_function("() => document.querySelector('#mMediaPrev.on video')", timeout=60000)
    R['video_prep_s'] = round(time.time() - t0, 1); R['video_info'] = await A.inner_text('#mvInfo'); assert 'Cortado' in R['video_info']
    await A.screenshot(path=OUT + '/md-5-video-previa.png')
    await A.click('#mvYes'); await wait_kinds(A, 4, 40)
    v = sql("select meta, media_path, thumb_path from dm_messages where sender = '%s' and kind = 'video' order by id desc limit 1" % ST['ids']['a'])[0]; R['video_row'] = v
    sz = sql("select (metadata->>'size')::int s, metadata->>'mimetype' m from storage.objects where bucket_id='dm-media' and name = '%s'" % v['media_path'])[0]; R['video_obj'] = sz
    assert v['meta']['dur'] <= 15.1 and max(v['meta']['w'], v['meta']['h']) <= 854 and min(v['meta']['w'], v['meta']['h']) <= 480 and sz['s'] <= 3200000 and v['thumb_path']
    # criar figurinha: foto redonda + texto + som de 2 s
    await A.click('#btnAtt'); await A.click('#attStk'); await A.wait_for_selector('#mStk.on')
    await A.set_input_files('#stkPhotoIn', FX + '/face.jpg'); await A.wait_for_timeout(500)
    await A.click('#stkShape'); await A.fill('#stkTxt', 'Bora!'); await A.dispatch_event('#stkTxt', 'input')
    await A.click('#stkRec'); await A.wait_for_timeout(2000); await A.click('#stkRec'); await A.wait_for_timeout(500)
    R['stk_has_snd'] = await A.is_visible('#stkPlay'); await A.screenshot(path=OUT + '/md-6-criar-figurinha.png')
    await A.click('#stkSave'); await A.wait_for_selector('#mStk.on', state='hidden', timeout=20000)
    await A.wait_for_selector('#stkGrid button[data-my] img[src^="http"]', timeout=15000); R['my_stickers_ui'] = await A.eval_on_selector_all('#stkGrid button[data-my]', 'e => e.length')
    await A.screenshot(path=OUT + '/md-7-minhas.png')
    await A.wait_for_timeout(3200); await A.click('#stkGrid button[data-my]'); await wait_kinds(A, 5, 30)
    cs = sql("select meta, snd_path from dm_messages where sender = '%s' and kind = 'csticker' order by id desc limit 1" % ST['ids']['a'])[0]; R['csticker_row'] = cs
    assert cs['meta']['shape'] == 'circle' and cs['snd_path']
    R['B_errors_p2'] = ERRS[:]
    await bA.close()
    # B vê vídeo e figurinha borrados
    bB, B = await student(p, 'b'); await thread(B, 'a'); k = await wait_kinds(B, 5); R['B_kinds2'] = k
    await B.wait_for_timeout(2500)
    R['B_video_csticker_blurred'] = await B.evaluate("() => [!!document.querySelector('#chatList .mbox.blur[data-a=vid] img[src^=\"http\"]'), !!document.querySelector('#chatList .stkb.blur[data-a=cst] img[src^=\"http\"]')]")
    assert R['B_video_csticker_blurred'] == [True, True]
    await B.screenshot(path=OUT + '/md-8-b-video-figurinha.png')
    await B.click('#chatList .stkb.blur .reveal'); await B.wait_for_timeout(300); await B.click('#chatList .stkb[data-a=cst]'); await B.wait_for_timeout(1500)
    R['B_csticker_sound'] = await B.evaluate("() => !!(__INM.MD().audio && !__INM.MD().audio.paused)")
    await B.click('#chatList .mbox[data-a=vid] .reveal'); await B.wait_for_timeout(300); await B.click('#chatList .mbox[data-a=vid]'); await B.wait_for_timeout(2500)
    R['B_video_plays'] = await B.evaluate("() => { var v = document.querySelector('#mView.on video'); return !!v && v.currentTime > 0 && !v.error; }")
    await B.screenshot(path=OUT + '/md-9-b-video-tocando.png')
    await bB.close()

async def p3(p):
    bA, A = await student(p, 'a'); bB, B = await student(p, 'b')
    await thread(B, 'a'); await wait_kinds(B, 5)
    img = sql("select id, media_path from dm_messages where sender = '%s' and kind = 'image' order by id desc limit 1" % ST['ids']['a'])[0]; ST['img'] = img
    await B.click('#chatList .cm[data-id="%d"] button[data-a=rep]' % img['id']); await B.wait_for_selector('#mAsk.on'); await B.click('#askYes'); await B.wait_for_timeout(2000)
    R['B_after_report'] = await kinds(B); assert 'image' not in R['B_after_report']
    bM, M = await admin(p)
    await M.wait_for_selector('#chatMsgs .cmsg[data-id="%d"] .md img[src^="http"]' % img['id'], timeout=20000)
    R['admin_media_card'] = await M.inner_text('#chatMsgs .cmsg[data-id="%d"]' % img['id'])
    R['admin_buttons'] = await M.eval_on_selector_all('#chatMsgs .cmsg[data-id="%d"] .acts button' % img['id'], 'e => e.map(x => x.textContent)')
    await M.locator('#cardChat').screenshot(path=OUT + '/md-10-admin.png')
    R['admin_space'] = await M.inner_text('#chatSpace')
    # bloqueio: B bloqueia A → A não consegue mandar figurinha nem mídia
    await B.click('#dmBlk'); await B.wait_for_selector('#mAsk.on'); await B.click('#askYes'); await B.wait_for_timeout(1500)
    await A.click('#nav button[data-go="chat"]'); await A.wait_for_timeout(800)
    s, j = rpc('dm_send_sticker', {'p_peer': ST['ids']['b'], 'p_sticker': 'r01'}, ST['tok']['a']); R['blocked_sticker'] = str(j)[:120]; assert 'nao_disponivel' in str(j)
    s, j = rpc('dm_media_begin', {'p_peer': ST['ids']['b'], 'p_kind': 'image', 'p_mime': 'image/jpeg', 'p_size': 1000}, ST['tok']['a']); assert 'nao_disponivel' in str(j)
    # admin resolve
    await M.click('#chatMsgs .cmsg[data-id="%d"] button[data-c=resmsg]' % img['id']); await M.wait_for_timeout(2000)
    assert sql("select bool_and(cleared) c from dm_reports where msg_id = %d" % img['id'])[0]['c'] is True; R['admin_resolve'] = 'ok'
    # teto: põe 2 e confere a mensagem no app de A (desbloqueado)
    s, j = rpc('unblock_chat_user', {'p_target': ST['ids']['a']}, ST['tok']['b'])
    sql("update app_settings set dm_media_cap = 2 where id = 1")
    await thread(A, 'b'); await A.set_input_files('#dmPhotoIn', FX + '/img.jpg'); await A.wait_for_selector('#mMediaPrev.on'); await A.click('#mvYes'); await A.wait_for_timeout(2500)
    R['cap_toast'] = await A.inner_text('#toast'); sql("update app_settings set dm_media_cap = 50 where id = 1"); assert 'limite' in R['cap_toast']
    R['B_errors_p3'] = ERRS[:]
    for b in (bA, bB, bM): await b.close()

def run(fn):
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async def go():
        async with async_playwright() as p: await fn(p)
    try: asyncio.run(go()); R[sys.argv[1]] = 'OK'
    except Exception as e: R[sys.argv[1]] = 'FALHOU: %r' % e; raise
    finally:
        srv.terminate(); R.setdefault('page_errors', []); R['page_errors'] += ERRS
        json.dump(R, open(RESF, 'w'), ensure_ascii=False, indent=1, default=str); json.dump(ST, open(STF, 'w'))

ph = sys.argv[1]
if ph == 'setup':
    ST = {'tag': 'inmmui%d' % (int(time.time()) % 100000), 'ids': {}, 'tok': {}}
    for k in 'abm':
        i, t = signup(ST['tag'] + k); ST['ids'][k] = i; ST['tok'][k] = t
    sql("update profiles set is_admin = true where id = '%s'" % ST['ids']['m'])
    for k, n in zip('abm', ('Ana', 'Beto', 'Marta')): sql("update profiles set first_name = '%s' where id = '%s'" % (n, ST['ids'][k]))
    json.dump(ST, open(STF, 'w')); json.dump({}, open(RESF, 'w')); print('setup ok', ST['tag'])
elif ph in ('p1', 'p2', 'p3'): run(globals()[ph]); print(ph, 'OK')
elif ph == 'cleanup':
    sql("update app_settings set dm_media_cap = 50, chat_on = true where id = 1")
    ids = list(ST['ids'].values())
    sql("delete from auth.users where id in ('%s')" % "','".join(ids))
    sql("delete from chat_mutes where user_id not in (select id from auth.users)")
    sql("update storage.objects set created_at = now() - interval '1 hour' where bucket_id in ('dm-media','dm-stickers') and split_part(name,'/',1) in ('%s')" % "','".join(ids))
    R['cleanup_sweep'] = sql("select public.inm_dm_sweep() r")[0]['r']; time.sleep(6)
    R['cleanup_left'] = sql("select (select count(*) from auth.users where email like '%s%%') u, (select count(*) from storage.objects where bucket_id in ('dm-media','dm-stickers') and split_part(name,'/',1) in ('%s')) objs" % (ST['tag'], "','".join(ids)))[0]
    json.dump(R, open(RESF, 'w'), ensure_ascii=False, indent=1, default=str); print(json.dumps(R['cleanup_left']))
