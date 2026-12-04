# 2.9.3: chat no Chrome headless contra o Supabase DE VERDADE (contas @inmteste.dev, apagadas no fim).
# Aluno A e aluno B em navegadores separados + painel admin (M). Testa: regras na 1ª vez, envio, filtro (*** igual ao servidor),
# telefone recusado, mensagem aparecendo no outro aluno, denunciar (3 → some), admin restaurar/apagar/silenciar/desligar, bloquear/desbloquear.
import asyncio, json, os, subprocess, sys, time, urllib.request, urllib.error
exec(open(os.path.join(os.path.dirname(__file__), 'backend_test.py')).read().split("A_id, A = signup")[0])
from playwright.async_api import async_playwright
OUT = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(OUT, '..', 'web'); PORT = 8793
TAG = 'inmcui%d' % (int(time.time()) % 100000)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': '*'}
def _proxy_fetch(method, url, headers, body):
    h = {k: v for k, v in headers.items() if k.lower() not in ('host', 'origin', 'referer', 'content-length', 'accept-encoding') and not k.startswith(':')}
    req = urllib.request.Request(url, data=body, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=30) as r: return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e: return e.code, dict(e.headers), e.read()
async def sb_route(route):
    rq = route.request
    if rq.method == 'OPTIONS': await route.fulfill(status=204, headers=CORS); return
    st, hd, body = await asyncio.get_event_loop().run_in_executor(None, _proxy_fetch, rq.method, rq.url, rq.headers, rq.post_data_buffer)
    hd = {k: v for k, v in hd.items() if k.lower() not in ('content-encoding', 'transfer-encoding', 'content-length', 'connection')}
    hd.update(CORS); await route.fulfill(status=st, headers=hd, body=body)
ids = {}; TOK = {}
CASES = ['Que porra é essa', 'p.o.r.r.a!!', 'c4r4lh0', 'PUUUTA merda;', 'fiz 455 XP', 'what the fuck', 'Cuidado', 'cu.', 'night bucket', 'Shit happens', 'assim class', 'filhadaputa', 'Bom dia, galera!']

async def student(p, key):
    b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 400, 'height': 800})
    await ctx.route('https://eieuwzacnpjddmcgstzz.supabase.co/**', sb_route)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto('http://localhost:%d/index.html' % PORT)
    await pg.wait_for_selector('#btnAuth', state='visible', timeout=20000)
    await pg.fill('#fEmail', TAG + key + '@inmteste.dev'); await pg.fill('#fPass', 'senha123'); await pg.click('#btnAuth')
    await pg.wait_for_function("() => document.querySelector('#home.on') || document.querySelector('#mLang.on')", timeout=20000)
    try: await pg.wait_for_selector('#mLang.on', timeout=6000); await pg.click('.lpb[data-c="en"]'); await pg.wait_for_timeout(800)
    except Exception: pass
    await pg.evaluate("() => document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on'))")
    return b, pg, errs

async def texts(pg): return await pg.eval_on_selector_all('#chatList .cm .ct', 'els => els.map(e => e.textContent)')
async def wait_text(pg, t, present=True, timeout=15):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if (t in await texts(pg)) == present: return True
        await pg.wait_for_timeout(500)
    raise AssertionError('timeout esperando %r present=%s; tem %r' % (t, present, await texts(pg)))

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            bA, A, eA = await student(p, 'a'); bB, B, eB = await student(p, 'b')
            # paridade do filtro: app.js == servidor
            js = await A.evaluate("c => c.map(x => __INM.chatClean(x))", CASES)
            srvc = [sql("select public.inm_chat_clean('%s') c" % c.replace("'", "''"))[0]['c'] for c in CASES]
            res['filter_parity'] = list(zip(CASES, js)); assert js == srvc, (js, srvc)
            # A abre o chat: regras na 1ª vez, aba Chat no menu
            assert await A.is_visible('#nav button[data-go="chat"]')
            await A.click('#nav button[data-go="chat"]'); await A.wait_for_selector('#mChatRules.on', timeout=5000)
            res['rules_text'] = await A.inner_text('#mChatRules p'); await A.screenshot(path=OUT + '/chat-1-regras.png')
            await A.click('#btnChatRulesOk')
            await A.fill('#chatIn', 'Oi galera! Bora praticar inglês hoje?'); await A.click('#btnChatSend')
            await wait_text(A, 'Oi galera! Bora praticar inglês hoje?')
            # B abre e vê a mensagem do A
            await B.click('#nav button[data-go="chat"]'); await B.wait_for_selector('#mChatRules.on', timeout=5000); await B.click('#btnChatRulesOk')
            await wait_text(B, 'Oi galera! Bora praticar inglês hoje?')
            await B.fill('#chatIn', 'Essa lição de verbo é uma merda kkk'); await B.dispatch_event('#chatIn', 'input')
            res['b_note'] = await B.inner_text('#chatNote'); assert '***' in res['b_note']
            await B.click('#btnChatSend'); await wait_text(B, 'Essa lição de verbo é uma *** kkk')
            await B.wait_for_timeout(3200)
            await B.fill('#chatIn', 'me chama no zap 92 99123-4567'); await B.click('#btnChatSend'); await B.wait_for_timeout(600)
            res['b_phone_toast'] = await B.inner_text('#toast'); assert 'telefone' in res['b_phone_toast']
            assert await B.input_value('#chatIn') != ''  # não mandou
            await B.fill('#chatIn', ''); 
            # A recebe sem recarregar (Realtime ou polling)
            await wait_text(A, 'Essa lição de verbo é uma *** kkk', timeout=20)
            res['A_live'] = await A.evaluate("() => __INM.CHAT().live"); res['B_live'] = await B.evaluate("() => __INM.CHAT().live")
            acts = await A.eval_on_selector_all('#chatList .cm:not(.me) .ca button', 'els => els.map(e => e.textContent)')
            res['A_actions'] = acts; assert '🚩 Denunciar' in acts and '🚫 Bloquear' in acts
            await A.screenshot(path=OUT + '/chat-2-conversa.png')
            # rate limit no app (antes do servidor)
            await A.fill('#chatIn', 'msg 1'); await A.click('#btnChatSend'); await wait_text(A, 'msg 1')
            await A.fill('#chatIn', 'msg 2'); await A.click('#btnChatSend'); await A.wait_for_timeout(400)
            res['A_rate_toast'] = await A.inner_text('#toast'); assert 'Calma' in res['A_rate_toast']; await A.fill('#chatIn', '')
            # A denuncia a msg do B (botão + confirmação), C e M pela API -> some
            bmid = sql("select id from chat_messages where user_id = '%s' order by id desc limit 1" % ids['b'])[0]['id']
            await A.click('#chatList .cm[data-id="%d"] button[data-a=rep]' % bmid); await A.wait_for_selector('#mAsk.on'); await A.click('#askYes')
            await A.wait_for_function("id => { var b = document.querySelector('#chatList .cm[data-id=\"' + id + '\"] button[data-a=rep]'); return b && b.disabled; }", arg=bmid, timeout=10000)
            res['A_reported_btn'] = await A.inner_text('#chatList .cm[data-id="%d"] button[data-a=rep]' % bmid)
            for k in 'cm': rpc('report_chat', {'p_id': bmid}, TOK[k])
            await wait_text(A, 'Essa lição de verbo é uma *** kkk', present=False, timeout=40)
            await wait_text(B, 'Essa lição de verbo é uma *** kkk', present=False, timeout=40); res['hidden_after_3'] = True
            # painel admin
            bM = await p.chromium.launch(); cM = await bM.new_context(viewport={'width': 900, 'height': 1000}); await cM.route('https://eieuwzacnpjddmcgstzz.supabase.co/**', sb_route)
            M = await cM.new_page(); eM = []; M.on('pageerror', lambda e: eM.append(str(e))); M.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            await M.goto('http://localhost:%d/admin.html' % PORT); await M.fill('#lEmail', TAG + 'm@inmteste.dev'); await M.fill('#lPass', 'senha123'); await M.click('#btnLogin')
            await M.wait_for_selector('#vPanel', state='visible'); await M.wait_for_selector('#chatMsgs .cmsg[data-id="%d"]' % bmid, timeout=15000)
            res['admin_row'] = await M.inner_text('#chatMsgs .cmsg[data-id="%d"] .hd' % bmid)
            assert 'escondida' in res['admin_row'] and '3 denúncias' in res['admin_row']
            await M.locator('#cardChat').screenshot(path=OUT + '/chat-3-admin.png')
            await M.click('#chatMsgs .cmsg[data-id="%d"] button[data-c=ok]' % bmid); await wait_text(A, 'Essa lição de verbo é uma *** kkk', timeout=40); res['admin_restore'] = 'ok'
            await M.select_option('#chatMode', 'all'); await M.wait_for_selector('#chatMsgs .cmsg[data-id="%d"] button[data-c=del]' % bmid)
            await M.click('#chatMsgs .cmsg[data-id="%d"] button[data-c=del]' % bmid); await wait_text(A, 'Essa lição de verbo é uma *** kkk', present=False, timeout=40); res['admin_delete'] = 'ok'
            assert sql("select status from chat_messages where id = %d" % bmid)[0]['status'] == 'deleted'
            # silenciar B
            await M.wait_for_selector('#chatMsgs .cmsg[data-uid="%s"] button[data-c=mute]' % ids['b'])
            await M.click('#chatMsgs .cmsg[data-uid="%s"] button[data-c=mute] >> nth=0' % ids['b']); await M.wait_for_selector('#chatMuted .cmsg[data-uid="%s"]' % ids['b'])
            await B.wait_for_function("() => document.getElementById('chatIn').disabled", timeout=40000)
            res['B_muted_placeholder'] = await B.get_attribute('#chatIn', 'placeholder')
            await M.click('#chatMuted .cmsg[data-uid="%s"] button[data-c=unmute]' % ids['b'])
            await B.wait_for_function("() => !document.getElementById('chatIn').disabled", timeout=40000); res['admin_mute_unmute'] = 'ok'
            # bloquear: B manda, A bloqueia B -> some só pro A; desbloqueia no ⚙️
            await B.fill('#chatIn', 'Voltei, galera'); await B.click('#btnChatSend'); await wait_text(A, 'Voltei, galera', timeout=40)
            bm2 = sql("select id from chat_messages where user_id = '%s' order by id desc limit 1" % ids['b'])[0]['id']
            await A.click('#chatList .cm[data-id="%d"] button[data-a=blk]' % bm2); await A.wait_for_selector('#mAsk.on'); await A.click('#askYes')
            await wait_text(A, 'Voltei, galera', present=False); await wait_text(B, 'Voltei, galera')
            await A.click('#nav button[data-go="home"]'); await A.click('#btnSettings'); await A.click('#btnBlocks')
            await A.wait_for_selector('#blkList button[data-uid="%s"]' % ids['b']); res['blocks_list'] = await A.inner_text('#blkList')
            await A.screenshot(path=OUT + '/chat-4-bloqueados.png')
            await A.click('#blkList button[data-uid="%s"]' % ids['b']); await A.wait_for_selector('#blkList button[data-uid]', state='detached')
            await A.click('#btnBlkClose'); await A.click('#btnCloseSet'); await A.click('#nav button[data-go="chat"]'); await wait_text(A, 'Voltei, galera'); res['block_unblock'] = 'ok'
            # desligar o chat
            await M.select_option('#chatOn', '0'); await M.click('#btnChatOn')
            await A.wait_for_function("() => document.getElementById('chatIn').disabled", timeout=40000); res['off_text'] = await A.inner_text('#chatList .cempty')
            await M.select_option('#chatOn', '1'); await M.click('#btnChatOn')
            await A.wait_for_function("() => !document.getElementById('chatIn').disabled", timeout=40000); res['admin_toggle'] = 'ok'
            # voltar (botão do Android) no chat -> mapa
            assert await A.evaluate("() => window.__back()") is True and await A.is_visible('#home')
            res['errors'] = eA + eB + eM; assert not res['errors'], res['errors']
            for b in (bA, bB, bM): await b.close()
            res['RESULT'] = 'OK'
    finally: srv.terminate()

try:
    for k in 'abcm':
        i, t = signup(TAG + k); ids[k] = i; TOK[k] = t
    sql("update profiles set is_admin = true where id = '%s'" % ids['m'])
    for k, n in zip('abcm', ('Ana', 'Beto', 'Caio', 'Marta')): sql("update profiles set first_name = '%s' where id = '%s'" % (n, ids[k]))
    asyncio.run(main())
finally:
    sql("update app_settings set chat_on = true where id = 1")
    if ids: sql("delete from auth.users where id in ('%s')" % "','".join(ids.values()))
    res['cleanup_left'] = sql("select (select count(*) from auth.users where email like '%s%%') u, (select count(*) from chat_messages m where not exists (select 1 from auth.users x where x.id = m.user_id)) orphan" % TAG)[0]
    print(json.dumps(res, indent=1, ensure_ascii=False, default=str))
