# Gerador do admin, base 3.1 (cena do chat): tela REAL do chat do app 2.9.3 (web/ local, mock Supabase, rede externa bloqueada).
# Alunos fictícios (mesmos nomes da liga do c9). A mensagem com palavrão aparece já filtrada (***), como o servidor devolve.
import asyncio, subprocess, sys, time, json, os, shutil
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; C10 = ROOT + '/comercial/cf'; OUT = C10 + '/shots'; PORT = 8813
WEB = '/tmp/cfchatweb'
shutil.rmtree(WEB, ignore_errors=True); shutil.copytree(ROOT + '/web', WEB, ignore=shutil.ignore_patterns('comercial'))
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'nina@exemplo.com')
CHAT = [('u1', 'Leo', 'Alguém aí estudando japonês? 🇯🇵', 0), ('u2', 'Duda', 'Eu! Ainda tô no hiragana kkk', 0), ('u3', 'Caio', 'O robô me chamou de abestado de novo 😂', 0),
        ('u4', 'Bia', 'Essa lição de verbo é uma *** kkk', 0), ('u-test', 'Nina', 'Bora subir de liga essa semana! 💪', 1), ('u1', 'Leo', 'Bora! Tô com 385 XP 🔥', 0)]
INIT = """window.__mockInit = function (M) { M.me.first_name = 'Nina'; M.me.apelido = 'nina_marrenta'; M.me.xp_total = 420; M.me.streak = 6;
  var t0 = Date.now() - 9 * 60000; M.chat = %s.map(function (c, i) { return { id: i + 1, uid: c[0], name: c[1], avatar: null, body: c[2], at: new Date(t0 + i * 85000).toISOString(), me: !!c[3], adm: false, rep: false }; }); };
try{localStorage.setItem('inm_rem_asked','1'); localStorage.setItem('inm_chat_rules','1');}catch(e){}
(function(){ var d=new Date(); try{localStorage.setItem('inm_promo_hide', d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate());}catch(e){} })();""" % json.dumps(CHAT, ensure_ascii=False)
VW, VH, DPR = 412, 915, 2
BOX = """(sel) => { const e=document.querySelector(sel); if(!e) return null; const a=e.getBoundingClientRect(); return [a.left*2,a.top*2,a.right*2,a.bottom*2]; }"""
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    meta = {}
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=DPR, is_mobile=True, has_touch=True, locale='pt-BR', timezone_id='America/Manaus')
            await ctx.add_init_script(INIT)
            async def mock(route): await route.fulfill(status=200, content_type='application/javascript', body=MOCK)
            await ctx.route('**/supabase.js', mock)
            blocked = []
            async def block(route): blocked.append(route.request.url); await route.abort()
            await ctx.route('https://**/*', block)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:%d/index.html' % PORT); await pg.wait_for_selector('#home.on', timeout=15000); await pg.wait_for_timeout(800)
            await pg.evaluate("() => { __INM.setCourse('en', true); document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); }")
            await pg.evaluate("() => __INM.goTab('chat')"); await pg.wait_for_selector('#chatList .cm', timeout=8000); await pg.wait_for_timeout(600)
            assert not await pg.is_visible('#mChatRules')
            await pg.screenshot(path=OUT + '/k-chat.png')
            meta['box_bad'] = await pg.evaluate(BOX, '#chatList .cm[data-id="4"] .ct')
            meta['box_rep'] = await pg.evaluate(BOX, '#chatList .cm[data-id="4"] button[data-a=rep]')
            meta['box_blk'] = await pg.evaluate(BOX, '#chatList .cm[data-id="4"] button[data-a=blk]')
            meta['box_acts'] = await pg.evaluate(BOX, '#chatList .cm[data-id="4"] .ca')
            meta['box_nav'] = await pg.evaluate(BOX, '#nav button[data-go="chat"]')
            meta['text'] = await pg.evaluate("() => document.body.innerText")
            meta['errors'] = errs; meta['blocked'] = blocked; meta['old_name'] = 'Inglês na Marra' in meta['text']
            await b.close()
    finally: srv.terminate()
    json.dump(meta, open(C10 + '/capture_chat_meta.json', 'w'), ensure_ascii=False, indent=1)
    print({k: v for k, v in meta.items() if k != 'text'})
asyncio.run(main())
