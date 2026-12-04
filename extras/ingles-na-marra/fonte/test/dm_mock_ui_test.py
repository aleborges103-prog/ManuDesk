# 2.9.4: chat privado no Chrome headless com Supabase SIMULADO (layout, lista, conversa, liga -> conversa, ⚙️, voltar).
import asyncio, subprocess, sys, time, json, os
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; OUT = ROOT + '/test'; PORT = 8831
MOCK = open(ROOT + '/test/mock_supabase.js').read()
INIT = """window.__mockInit = function (M) { M.me.first_name = 'Nina'; M.me.apelido = 'nina_marrenta';
  var t0 = Date.now() - 20 * 60000, T = function (i) { return new Date(t0 + i * 70000).toISOString(); };
  M.dm = { open: true,
    convs: [{ uid: 'u1', name: 'Leo', apelido: 'leo_br', avatar: null, league: 2, course: 'ja', unread: 2 },
            { uid: 'u2', name: 'Duda', apelido: 'duda', avatar: null, league: 1, course: 'es', unread: 0 }],
    studs: [{ uid: 'u1', name: 'Leo', apelido: 'leo_br', league: 2, course: 'ja' }, { uid: 'u3', name: 'Caio', apelido: 'caio_am', league: 1, course: 'en' },
            { uid: 'u2', name: 'Duda', apelido: 'duda', league: 1, course: 'es' }, { uid: 'u4', name: 'Bia', apelido: 'bia', league: 0, course: 'fr' },
            { uid: 'u5', name: 'Rafa', apelido: 'rafa', league: 0, course: 'ru' }],
    th: { u1: [{ id: 1, me: false, body: 'Ei Nina! Tu tá em qual unidade?', at: T(0) }, { id: 2, me: true, body: 'Na 3 do inglês 💪', at: T(1), seen: true },
               { id: 3, me: false, body: 'Essa lição de verbo é uma *** kkk', at: T(2) }, { id: 4, me: false, body: 'Bora estudar junto hoje?', at: T(3) }],
          u2: [{ id: 5, me: false, body: 'Valeu pela dica!', at: T(4) }] } }; };
try{localStorage.setItem('inm_rem_asked','1');}catch(e){}
(function(){ var d=new Date(); try{localStorage.setItem('inm_promo_hide', d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate());}catch(e){} })();"""
res = {}
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT + '/web', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 360, 'height': 740}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='pt-BR', timezone_id='America/Manaus')
            await ctx.add_init_script(INIT)
            async def mock(route): await route.fulfill(status=200, content_type='application/javascript', body=MOCK)
            await ctx.route('**/supabase.js', mock)
            async def block(route): await route.abort()
            await ctx.route('https://**/*', block)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:%d/index.html' % PORT); await pg.wait_for_selector('#home.on', timeout=15000); await pg.wait_for_timeout(800)
            await pg.evaluate("() => { __INM.setCourse('en', true); document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); }")
            res['nav_dot'] = await pg.inner_text('#nav button[data-go="chat"] .ndot'); assert res['nav_dot'] == '2'
            await pg.click('#nav button[data-go="chat"]'); await pg.wait_for_selector('#mChatRules.on'); await pg.screenshot(path=OUT + '/dm-0-regras.png'); await pg.click('#btnChatRulesOk')
            await pg.wait_for_selector('#dmList .dmrow'); await pg.wait_for_timeout(300)
            rows = await pg.eval_on_selector_all('#dmList .dmrow', 'e => e.map(x => x.dataset.uid)'); res['list_order'] = rows
            assert rows == ['u1', 'u2', 'u3', 'u4', 'u5'], rows
            res['sections'] = await pg.eval_on_selector_all('#dmList .dmsec', 'e => e.map(x => x.textContent)')
            await pg.screenshot(path=OUT + '/dm-1-lista.png')
            await pg.fill('#dmQ', 'ca'); await pg.wait_for_timeout(900)
            res['search_ca'] = await pg.eval_on_selector_all('#dmList .dmrow', 'e => e.map(x => x.dataset.uid)'); assert res['search_ca'] == ['u3']
            await pg.fill('#dmQ', ''); await pg.wait_for_timeout(900)
            await pg.click('#dmList .dmrow[data-uid="u1"]'); await pg.wait_for_selector('#chatList .cm'); await pg.wait_for_timeout(300)
            res['thread_btns'] = await pg.eval_on_selector_all('#dmActs button', 'e => e.map(x => x.textContent + (x.offsetParent ? "" : " (oculto)"))')
            assert res['thread_btns'] == ['🚩 Denunciar', '🚫 Bloquear contato']
            res['msg_report_btns'] = await pg.eval_on_selector_all('#chatList .cm:not(.me) button[data-a=rep]', 'e => e.length'); assert res['msg_report_btns'] == 3
            await pg.fill('#chatIn', 'que porra'); await pg.dispatch_event('#chatIn', 'input'); res['note'] = await pg.inner_text('#chatNote'); assert '***' in res['note']
            await pg.fill('#chatIn', 'Bora! 20h?'); await pg.click('#btnChatSend'); await pg.wait_for_timeout(500)
            assert 'Bora! 20h?' in await pg.inner_text('#chatList')
            await pg.screenshot(path=OUT + '/dm-2-conversa.png')
            await pg.click('#dmRep'); await pg.wait_for_selector('#mAsk.on'); res['rep_ask'] = await pg.inner_text('#askTxt'); await pg.click('#askYes'); await pg.wait_for_timeout(300)
            assert await pg.evaluate("() => __mock.dmUserReports && __mock.dmUserReports[0] === 'u1'")
            await pg.click('#chatList .cm[data-id="3"] button[data-a=rep]'); await pg.click('#askYes'); await pg.wait_for_timeout(300)
            assert await pg.evaluate("() => __mock.dmReports[0] === 3")
            await pg.click('#dmBlk'); await pg.wait_for_selector('#mAsk.on'); res['blk_ask'] = await pg.inner_text('#askTxt'); await pg.click('#askNo')
            # voltar do Android: conversa -> lista -> mapa
            assert await pg.evaluate("() => window.__back()") and await pg.is_visible('#dmLists')
            assert await pg.evaluate("() => window.__back()") and await pg.is_visible('#home')
            # liga: toca num aluno de verdade -> conversa
            await pg.click('#nav button[data-go="liga"]'); await pg.wait_for_selector('.rk.tap'); await pg.screenshot(path=OUT + '/dm-3-liga.png')
            res['liga_tap'] = await pg.eval_on_selector_all('.rk.tap', 'e => e.map(x => x.dataset.nm)'); assert not any('🤖' in x for x in res['liga_tap'])
            await pg.click('.rk.tap >> nth=0'); await pg.wait_for_selector('#dmThread', state='visible'); res['liga_thread_peer'] = await pg.inner_text('#dmPeer')
            # ⚙️ receber de qualquer aluno
            await pg.evaluate("() => __back()"); await pg.click('#nav button[data-go="home"]'); await pg.click('#btnSettings'); await pg.wait_for_timeout(300)
            assert await pg.evaluate("() => document.getElementById('swDmOpen').classList.contains('on')")
            await pg.click('#swDmOpen'); await pg.wait_for_timeout(300); assert await pg.evaluate("() => __mock.dm.open === false")
            await pg.locator('#swDmOpen').scroll_into_view_if_needed(); await pg.screenshot(path=OUT + '/dm-4-config.png')
            res['errors'] = errs; assert not errs, errs
            res['RESULT'] = 'OK'
            await b.close()
    finally: srv.terminate()
asyncio.run(main()); print(json.dumps(res, ensure_ascii=False, indent=1))
