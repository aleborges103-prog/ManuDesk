# Comercial 11 (v6) e gerador base 3.2: telas REAIS do chat PRIVADO do app 2.9.4 (web/ local, Supabase simulado, rede externa bloqueada).
# 1) k-lista.png: aba 💬 Chat = lista de alunos (conversas no topo com não lidas, depois todos) + busca
# 2) k-conversa.png: conversa 1:1 com o Leo (palavrão já filtrado ***, Denunciar e Bloquear contato no topo)
# Alunos fictícios. uso: python3 capture_chat.py [pasta_saida] [VW VH DPR]   (padrão: c11, 360 720 3)
import asyncio, subprocess, sys, time, json, os, shutil
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'
DST = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
VW, VH, DPR = (int(x) for x in sys.argv[2:5]) if len(sys.argv) > 4 else (360, 720, 3)
OUT = DST + '/shots'; PORT = 8841 + (VW % 7)
WEB = '/tmp/c11web%d' % VW
shutil.rmtree(WEB, ignore_errors=True); shutil.copytree(ROOT + '/web', WEB, ignore=shutil.ignore_patterns('comercial'))
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'nina@exemplo.com')
INIT = """window.__mockInit = function (M) { M.me.first_name = 'Nina'; M.me.apelido = 'nina_marrenta'; M.me.xp_total = 420; M.me.streak = 6;
  var t0 = Date.now() - 14 * 60000, T = function (i) { return new Date(t0 + i * 95000).toISOString(); };
  M.dm = { open: true,
    convs: [{ uid: 'u1', name: 'Leo', apelido: 'leo_br', avatar: null, league: 2, course: 'ja', unread: 2 },
            { uid: 'u2', name: 'Duda', apelido: 'duda', avatar: null, league: 1, course: 'es', unread: 0 }],
    studs: [{ uid: 'u3', name: 'Caio', apelido: 'caio_am', league: 1, course: 'en' }, { uid: 'u4', name: 'Bia', apelido: 'bia', league: 1, course: 'fr' },
            { uid: 'u1', name: 'Leo', apelido: 'leo_br', league: 2, course: 'ja' }, { uid: 'u5', name: 'Rafa', apelido: 'rafa', league: 0, course: 'ru' },
            { uid: 'u2', name: 'Duda', apelido: 'duda', league: 1, course: 'es' }, { uid: 'u6', name: 'Gabi', apelido: 'gabi', league: 0, course: 'zh' },
            { uid: 'u7', name: 'Theo', apelido: 'theo', league: 0, course: 'en' }],
    th: { u1: [{ id: 1, me: true, body: 'Ei Leo! Bora estudar junto hoje? 💪', at: T(0), seen: true },
               { id: 2, me: false, body: 'Bora! Tô no hiragana ainda kkk', at: T(1) },
               { id: 3, me: false, body: 'Essa lição de verbo é uma *** 😂', at: T(2) },
               { id: 4, me: true, body: 'Kkkk o robô me chamou de abestado de novo', at: T(3), seen: true },
               { id: 5, me: false, body: 'Partiu subir de liga essa semana! 🔥', at: T(4) }],
          u2: [{ id: 6, me: false, body: 'Valeu pela dica!', at: T(1) }] } }; };
try{localStorage.setItem('inm_rem_asked','1'); localStorage.setItem('inm_dm_rules','1');}catch(e){}
(function(){ var d=new Date(); try{localStorage.setItem('inm_promo_hide', d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate());}catch(e){} })();"""
BOX = """([sel, k]) => { const e=document.querySelector(sel); if(!e) return null; const a=e.getBoundingClientRect(); return [a.left*k,a.top*k,a.right*k,a.bottom*k]; }"""
async def main():
    os.makedirs(OUT, exist_ok=True)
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
            box = lambda s: pg.evaluate(BOX, [s, DPR])
            await pg.goto('http://localhost:%d/index.html' % PORT); await pg.wait_for_selector('#home.on', timeout=15000); await pg.wait_for_timeout(800)
            await pg.evaluate("() => { __INM.setCourse('en', true); document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); }")
            await pg.evaluate("() => __INM.goTab('chat')"); await pg.wait_for_selector('#dmList .dmrow[data-uid="u7"]', timeout=8000); await pg.wait_for_timeout(500)
            assert not await pg.is_visible('#mChatRules')
            await pg.screenshot(path=OUT + '/k-lista.png')
            meta['box_row'] = await box('#dmList .dmrow[data-uid="u1"]'); meta['box_search'] = await box('#dmQ')
            meta['box_badge'] = await box('#dmList .dmrow[data-uid="u1"] .dmu'); meta['box_nav'] = await box('#nav button[data-go="chat"]')
            meta['text_lista'] = await pg.evaluate("() => document.body.innerText")
            await pg.click('#dmList .dmrow[data-uid="u1"]'); await pg.wait_for_selector('#chatList .cm[data-id="5"]', timeout=8000); await pg.wait_for_timeout(500)
            await pg.evaluate("() => { const L = document.getElementById('chatList'); L.scrollTop = L.scrollHeight; }"); await pg.wait_for_timeout(200)
            await pg.screenshot(path=OUT + '/k-conversa.png')
            meta['box_bad'] = await box('#chatList .cm[data-id="3"] .ct'); meta['box_acts'] = await box('#dmActs')
            meta['box_rep'] = await box('#dmRep'); meta['box_blk'] = await box('#dmBlk'); meta['box_peer'] = await box('#dmPeer')
            meta['text_conversa'] = await pg.evaluate("() => document.body.innerText")
            meta['errors'] = errs; meta['blocked'] = blocked; meta['old_name'] = 'Inglês na Marra' in meta['text_lista'] + meta['text_conversa']
            await b.close()
    finally: srv.terminate()
    json.dump(meta, open(DST + '/capture_chat_meta.json', 'w'), ensure_ascii=False, indent=1)
    print({k: v for k, v in meta.items() if not k.startswith('text')})
asyncio.run(main())
