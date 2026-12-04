# 2.9.4: chat privado no Chrome headless contra o Supabase DE VERDADE (contas @inmteste.dev, apagadas no fim).
# Em fases (cada uma < 2 min): python3 dm_live_ui_test.py setup | p1 | p2 | p3 | cleanup   (estado em /tmp/dm_live_state.json)
import asyncio, json, os, subprocess, sys, time, urllib.request, urllib.error
exec(open(os.path.join(os.path.dirname(__file__), 'backend_test.py')).read().split("A_id, A = signup")[0])
from playwright.async_api import async_playwright
OUT = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(OUT, '..', 'web'); PORT = 8794
STF = '/tmp/dm_live_state.json'; RESF = os.path.join(OUT, 'dm_live_result.json')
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
CASES = ['Que porra é essa', 'p.o.r.r.a!!', 'c4r4lh0', 'PUUUTA merda;', 'fiz 455 XP', 'what the fuck', 'Cuidado', 'cu.', 'night bucket', 'Shit happens', 'assim class', 'filhadaputa', 'Bom dia, galera!']
ST = json.load(open(STF)) if os.path.exists(STF) else {}
R = json.load(open(RESF)) if os.path.exists(RESF) and sys.argv[1] != 'setup' else {}
ERRS = []

async def browser(p, w=380, h=780):
    b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': w, 'height': h})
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
    await pg.evaluate("() => document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on'))")
    return b, pg
async def admin(p):
    b, M = await browser(p, 900, 1000)
    await M.goto('http://localhost:%d/admin.html' % PORT); await M.fill('#lEmail', ST['tag'] + 'm@inmteste.dev'); await M.fill('#lPass', 'senha123'); await M.click('#btnLogin')
    await M.wait_for_selector('#vPanel', state='visible', timeout=20000); return b, M
async def open_chat(pg):
    await pg.click('#nav button[data-go="chat"]')
    try: await pg.wait_for_selector('#mChatRules.on', timeout=3000); await pg.click('#btnChatRulesOk')
    except Exception: pass
async def open_peer(pg, key):
    await pg.fill('#dmQ', ST['tag'] + key); await pg.wait_for_selector('#dmList .dmrow[data-uid="%s"]' % ST['ids'][key], timeout=15000)
    await pg.click('#dmList .dmrow[data-uid="%s"]' % ST['ids'][key]); await pg.wait_for_selector('#dmThread', state='visible')
async def texts(pg): return await pg.eval_on_selector_all('#chatList .cm .ct', 'els => els.map(e => e.textContent)')
async def wait_text(pg, t, present=True, timeout=15):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if (t in await texts(pg)) == present: return True
        await pg.wait_for_timeout(500)
    raise AssertionError('timeout esperando %r present=%s; tem %r' % (t, present, await texts(pg)))
def mid(sender, body): return sql("select id from dm_messages where sender = '%s' and body = '%s' order by id desc limit 1" % (ST['ids'][sender], body.replace("'", "''")))[0]['id']

async def p1(p):
    bA, A = await student(p, 'a'); bB, B = await student(p, 'b')
    js = await A.evaluate("c => c.map(x => __INM.chatClean(x))", CASES)
    srvc = [sql("select public.inm_chat_clean('%s') c" % c.replace("'", "''"))[0]['c'] for c in CASES]
    R['filter_parity'] = js == srvc; assert js == srvc, (js, srvc)
    # A: aba Chat abre direto na lista; Caio (que já mandou mensagem) no topo com não lida
    R['A_nav_dot'] = await A.inner_text('#nav button[data-go="chat"] .ndot')
    await A.click('#nav button[data-go="chat"]'); await A.wait_for_selector('#mChatRules.on', timeout=5000); await A.click('#btnChatRulesOk')
    await A.wait_for_selector('#dmList .dmrow[data-uid="%s"]' % ST['ids']['c'], timeout=15000)
    first = await A.eval_on_selector('#dmList .dmrow', 'e => [e.dataset.uid, e.innerText]'); R['A_first_row'] = first[1]
    assert first[0] == ST['ids']['c'] and 'Oi Ana' in first[1]
    R['A_sections'] = await A.eval_on_selector_all('#dmList .dmsec', 'e => e.map(x => x.textContent)')
    await A.screenshot(path=OUT + '/dmlive-1-lista.png')
    await open_peer(A, 'b')
    await A.fill('#chatIn', 'Oi Beto! Bora praticar?'); await A.click('#btnChatSend'); await wait_text(A, 'Oi Beto! Bora praticar?')
    # B: Ana no topo com bolinha, abre e lê
    await B.wait_for_timeout(500); await open_chat(B)
    await B.wait_for_selector('#dmList .dmrow.new[data-uid="%s"]' % ST['ids']['a'], timeout=15000)
    R['B_nav_dot'] = await B.inner_text('#nav button[data-go="chat"] .ndot'); assert R['B_nav_dot'] == '1'
    R['B_row_badge'] = await B.inner_text('#dmList .dmrow[data-uid="%s"] .dmu' % ST['ids']['a'])
    await B.click('#dmList .dmrow[data-uid="%s"]' % ST['ids']['a']); await wait_text(B, 'Oi Beto! Bora praticar?')
    R['B_thread_btns'] = await B.eval_on_selector_all('#dmActs button', 'e => e.map(x => x.textContent)'); assert R['B_thread_btns'] == ['🚩 Denunciar', '🚫 Bloquear contato']
    await B.wait_for_function("() => { var d = document.querySelector('#nav button[data-go=\"chat\"] .ndot'); return !d || d.style.display === 'none'; }", timeout=10000); R['B_dot_cleared'] = True
    await B.fill('#chatIn', 'Essa lição de verbo é uma merda kkk'); await B.dispatch_event('#chatIn', 'input')
    R['B_note'] = await B.inner_text('#chatNote'); assert '***' in R['B_note']
    await B.click('#btnChatSend'); await wait_text(B, 'Essa lição de verbo é uma *** kkk')
    await B.wait_for_timeout(3200)
    await B.fill('#chatIn', 'me chama no zap 92 99123-4567'); await B.click('#btnChatSend'); await B.wait_for_timeout(600)
    R['B_phone_toast'] = await B.inner_text('#toast'); assert 'telefone' in R['B_phone_toast']; await B.fill('#chatIn', '')
    await B.fill('#chatIn', 'vê em www.site.com'); await B.click('#btnChatSend'); await B.wait_for_timeout(600)
    R['B_link_toast'] = await B.inner_text('#toast'); assert 'Link' in R['B_link_toast']; await B.fill('#chatIn', '')
    await B.screenshot(path=OUT + '/dmlive-2-conversa-b.png')
    # A recebe sem recarregar
    await wait_text(A, 'Essa lição de verbo é uma *** kkk', timeout=25)
    R['A_live'] = await A.evaluate("() => __INM.DM().live")
    R['A_seen'] = await A.evaluate("() => document.getElementById('chatList').innerText.indexOf('visto') >= 0")
    await A.fill('#chatIn', 'msg 1'); await A.click('#btnChatSend'); await wait_text(A, 'msg 1')
    await A.fill('#chatIn', 'msg 2'); await A.click('#btnChatSend'); await A.wait_for_timeout(400)
    R['A_rate_toast'] = await A.inner_text('#toast'); assert 'Calma' in R['A_rate_toast']; await A.fill('#chatIn', '')
    # A denuncia a mensagem do B e depois o contato B
    bm = mid('b', 'Essa lição de verbo é uma *** kkk'); ST['bm'] = bm
    await A.click('#chatList .cm[data-id="%d"] button[data-a=rep]' % bm); await A.wait_for_selector('#mAsk.on'); await A.click('#askYes')
    await wait_text(A, 'Essa lição de verbo é uma *** kkk', present=False, timeout=15)
    await wait_text(B, 'Essa lição de verbo é uma *** kkk', present=False, timeout=25); R['msg_report_hides'] = True
    await A.click('#dmRep'); await A.wait_for_selector('#mAsk.on'); await A.click('#askYes'); await A.wait_for_timeout(1500)
    R['A_contact_report_toast'] = await A.inner_text('#toast')
    assert sql("select count(*) n from dm_user_reports where reporter = '%s' and target = '%s'" % (ST['ids']['a'], ST['ids']['b']))[0]['n'] == 1
    await A.screenshot(path=OUT + '/dmlive-3-conversa-a.png')
    for b in (bA, bB): await b.close()

async def p2(p):
    bA, A = await student(p, 'a'); bB, B = await student(p, 'b'); bM, M = await admin(p)
    bm = ST['bm']
    await M.wait_for_selector('#chatMsgs .cmsg[data-id="%d"]' % bm, timeout=15000)
    card = await M.inner_text('#cardChat'); R['admin_card_excerpt'] = card[:900]
    assert 'Oi Ana, tudo bem?' not in card; R['admin_hides_unreported_other_conv'] = True
    assert 'Oi Beto! Bora praticar?' in card   # contexto da denúncia (mesma conversa)
    R['admin_row'] = await M.inner_text('#chatMsgs .cmsg[data-id="%d"] .hd' % bm); assert '1 denúncia' in R['admin_row']
    R['admin_contact_report'] = await M.inner_text('#chatUsers'); assert 'Beto' in R['admin_contact_report']
    await M.locator('#cardChat').screenshot(path=OUT + '/dmlive-4-admin.png')
    await open_chat(A); await open_peer(A, 'b')
    await M.click('#chatMsgs .cmsg[data-id="%d"] button[data-c=ok]' % bm); await wait_text(A, 'Essa lição de verbo é uma *** kkk', timeout=25); R['admin_restore'] = 'ok'
    await M.wait_for_selector('#chatMsgs .cmsg[data-id="%d"] button[data-c=del]' % bm)
    await M.click('#chatMsgs .cmsg[data-id="%d"] button[data-c=del]' % bm); await wait_text(A, 'Essa lição de verbo é uma *** kkk', present=False, timeout=25); R['admin_delete'] = 'ok'
    assert sql("select status from dm_messages where id = %d" % bm)[0]['status'] == 'deleted'
    await M.click('#chatUsers .cmsg button[data-c=resolve] >> nth=0'); await M.wait_for_timeout(1500)
    assert sql("select cleared from dm_user_reports where target = '%s'" % ST['ids']['b'])[0]['cleared'] is True; R['admin_resolve_contact'] = 'ok'
    await open_chat(B); await open_peer(B, 'a')
    await M.click('#chatMsgs .cmsg[data-uid="%s"] button[data-c=mute] >> nth=0' % ST['ids']['b']); await M.wait_for_selector('#chatMuted .cmsg[data-uid="%s"]' % ST['ids']['b'])
    await B.wait_for_function("() => document.getElementById('chatIn').disabled", timeout=30000)
    R['B_muted_placeholder'] = await B.get_attribute('#chatIn', 'placeholder')
    await M.click('#chatMuted .cmsg[data-uid="%s"] button[data-c=unmute]' % ST['ids']['b'])
    await B.wait_for_function("() => !document.getElementById('chatIn').disabled", timeout=30000); R['admin_mute_unmute'] = 'ok'
    await M.select_option('#chatOn', '0'); await M.click('#btnChatOn')
    await A.wait_for_function("() => document.getElementById('chatIn').disabled", timeout=30000); R['off_text'] = await A.inner_text('#chatList .cempty')
    await M.select_option('#chatOn', '1'); await M.click('#btnChatOn')
    await A.wait_for_function("() => !document.getElementById('chatIn').disabled", timeout=30000); R['admin_toggle'] = 'ok'
    for b in (bA, bB, bM): await b.close()

async def p3(p):
    bA, A = await student(p, 'a'); bB, B = await student(p, 'b')
    await open_chat(B); await open_peer(B, 'a')
    await B.click('#dmBlk'); await B.wait_for_selector('#mAsk.on'); await B.click('#askYes')
    await B.wait_for_selector('#dmLists', state='visible', timeout=10000); R['B_after_block'] = 'voltou pra lista'
    await open_chat(A); await A.fill('#dmQ', ST['tag'] + 'b'); await A.wait_for_timeout(2500)
    R['A_search_blocked'] = await A.eval_on_selector_all('#dmList .dmrow', 'e => e.map(x => x.dataset.uid)'); assert ST['ids']['b'] not in R['A_search_blocked']
    await A.evaluate("uid => __INM.dmOpen(uid, { uid: uid, name: 'Beto' })", ST['ids']['b']); await A.wait_for_timeout(2500)
    R['A_blocked_thread'] = {'input_disabled': await A.evaluate("() => document.getElementById('chatIn').disabled"), 'text': await A.inner_text('#chatList')}
    assert R['A_blocked_thread']['input_disabled']
    await B.click('#nav button[data-go="home"]'); await B.click('#btnSettings'); await B.click('#btnBlocks')
    await B.wait_for_selector('#blkList button[data-uid="%s"]' % ST['ids']['a']); R['blocks_list'] = await B.inner_text('#blkList')
    await B.screenshot(path=OUT + '/dmlive-5-bloqueados.png')
    await B.click('#blkList button[data-uid="%s"]' % ST['ids']['a']); await B.wait_for_selector('#blkList button[data-uid]', state='detached')
    await B.click('#btnBlkClose')
    # receber de qualquer aluno: B desliga no ⚙️; Caio (nunca falou com B) não consegue; volta a ligar
    assert await B.evaluate("() => document.getElementById('swDmOpen').classList.contains('on')")
    await B.click('#swDmOpen'); await B.wait_for_timeout(1500)
    assert sql("select open from dm_prefs where user_id = '%s'" % ST['ids']['b'])[0]['open'] is False
    s, j = rpc('dm_send', {'p_peer': ST['ids']['b'], 'p_body': 'oi Beto'}, ST['tok']['c']); R['C_to_closed_B'] = str(j.get('message') if isinstance(j, dict) else j); assert 'nao_recebe' in R['C_to_closed_B']
    await B.click('#swDmOpen'); await B.wait_for_timeout(1500); assert sql("select open from dm_prefs where user_id = '%s'" % ST['ids']['b'])[0]['open'] is True
    await B.click('#btnCloseSet')
    await open_chat(B); await open_peer(B, 'a'); await B.fill('#chatIn', 'Desbloqueei, foi mal'); await B.click('#btnChatSend'); await wait_text(B, 'Desbloqueei, foi mal'); R['unblock_send'] = 'ok'
    assert await B.evaluate("() => window.__back()") and await B.is_visible('#dmLists')
    assert await B.evaluate("() => window.__back()") and await B.is_visible('#home'); R['android_back'] = 'conversa -> lista -> mapa'
    for b in (bA, bB): await b.close()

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
    ST = {'tag': 'inmdui%d' % (int(time.time()) % 100000), 'ids': {}, 'tok': {}}
    for k in 'abcm':
        i, t = signup(ST['tag'] + k); ST['ids'][k] = i; ST['tok'][k] = t
    sql("update profiles set is_admin = true where id = '%s'" % ST['ids']['m'])
    for k, n in zip('abcm', ('Ana', 'Beto', 'Caio', 'Marta')): sql("update profiles set first_name = '%s' where id = '%s'" % (n, ST['ids'][k]))
    s, j = rpc('dm_send', {'p_peer': ST['ids']['a'], 'p_body': 'Oi Ana, tudo bem?'}, ST['tok']['c']); assert s == 200, j
    json.dump(ST, open(STF, 'w')); json.dump({}, open(RESF, 'w')); print('setup ok', ST['tag'])
elif ph in ('p1', 'p2', 'p3'): run(globals()[ph]); print(ph, 'OK')
elif ph == 'cleanup':
    sql("update app_settings set chat_on = true where id = 1")
    sql("delete from auth.users where id in ('%s')" % "','".join(ST['ids'].values()))
    R['cleanup_left'] = sql("select (select count(*) from auth.users where email like '%s%%') u, (select count(*) from dm_messages m where not exists (select 1 from auth.users x where x.id = m.sender)) orphan, (select count(*) from dm_user_reports) user_reports_left" % ST['tag'])[0]
    json.dump(R, open(RESF, 'w'), ensure_ascii=False, indent=1, default=str); print(json.dumps(R['cleanup_left']))
