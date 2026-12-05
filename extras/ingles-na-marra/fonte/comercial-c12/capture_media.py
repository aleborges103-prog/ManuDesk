# Comercial 12 (v7) e gerador base 3.3: telas REAIS do chat com MÍDIA do app 2.9.5 (web/ local, Supabase simulado, rede externa bloqueada).
# 1) m-rec.png: gravando áudio (segurando o 🎤): barra vermelha com tempo e onda
# 2) m-blur.png: áudio enviado + foto do Leo BORRADA ("Toque pra ver") + figurinha com som do Robô
# 3) m-rev.png: foto revelada + áudio tocando (onda avançando)
# Alunos fictícios; foto gerada (media/foto.jpg). uso: python3 capture_media.py [pasta_saida] [VW VH DPR]   (padrão: c12, 360 720 3)
import asyncio, subprocess, sys, time, json, os, shutil
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; HERE = os.path.dirname(os.path.abspath(__file__))
DST = sys.argv[1] if len(sys.argv) > 1 else HERE
VW, VH, DPR = (int(x) for x in sys.argv[2:5]) if len(sys.argv) > 4 else (360, 720, 3)
OUT = DST + '/shots'; PORT = 8851 + (VW % 7)
WEB = '/tmp/c12web%d' % VW
shutil.rmtree(WEB, ignore_errors=True); shutil.copytree(ROOT + '/web', WEB, ignore=shutil.ignore_patterns('comercial'))
shutil.copy(HERE + '/media/foto.jpg', WEB + '/foto-demo.jpg')
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'nina@exemplo.com')
INIT = """window.__mockInit = function (M) { M.me.first_name = 'Nina'; M.me.apelido = 'nina_marrenta'; M.me.xp_total = 420; M.me.streak = 6;
  var t0 = Date.now() - 9 * 60000, T = function (i) { return new Date(t0 + i * 80000).toISOString(); };
  M.dm = { open: true,
    convs: [{ uid: 'u1', name: 'Leo', apelido: 'leo_br', avatar: null, league: 2, course: 'ja', unread: 0 }],
    studs: [{ uid: 'u1', name: 'Leo', apelido: 'leo_br', league: 2, course: 'ja' }],
    th: { u1: [{ id: 1, me: false, kind: 'text', body: 'Bora estudar junto hoje?', at: T(0) },
               { id: 2, me: true, kind: 'audio', body: '🎤 Áudio', cap: '', st: 'ok', p: 'n/a1.m4a', at: T(1), seen: true, meta: { dur: 7, wave: [2,4,7,5,8,9,6,4,7,8,5,3,6,8,9,7,4,2,5,7,8,6,4,3,5,7,6,4,3,2,4,6,7,5,3,2,1,3,2,1] } },
               { id: 3, me: false, kind: 'image', body: '📷 Foto', cap: 'Meu cantinho de estudo 📚', st: 'ok', p: 'l/f1.jpg', at: T(2), meta: { w: 1024, h: 559 } },
               { id: 4, me: false, kind: 'sticker', body: '🤖 Figurinha', stk: 'r12', st: 'ok', at: T(3), meta: {} }] } }; };
try{localStorage.setItem('inm_rem_asked','1'); localStorage.setItem('inm_dm_rules','1'); localStorage.removeItem('inm_dm_rev');
  var u = {}; u['dm-media:n/a1.m4a'] = ['stickers/r12.mp3', Date.now() + 9e8]; u['dm-media:l/f1.jpg'] = ['foto-demo.jpg', Date.now() + 9e8]; localStorage.setItem('inm_dm_urls', JSON.stringify(u));}catch(e){}
(function(){ var d=new Date(); try{localStorage.setItem('inm_promo_hide', d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate());}catch(e){} })();"""
BOX = """([sel, k]) => { const e=document.querySelector(sel); if(!e) return null; const a=e.getBoundingClientRect(); return [a.left*k,a.top*k,a.right*k,a.bottom*k]; }"""
async def main():
    os.makedirs(OUT, exist_ok=True)
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    meta = {}
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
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
            await pg.evaluate("() => __INM.goTab('chat')"); await pg.wait_for_selector('#dmList .dmrow[data-uid="u1"]', timeout=8000)
            await pg.click('#dmList .dmrow[data-uid="u1"]'); await pg.wait_for_selector('#chatList .cm[data-id="4"] .stkb img', timeout=8000)
            await pg.wait_for_function("() => { const i = document.querySelector('#chatList .mbox img'); return i && i.complete && i.naturalWidth > 0; }", timeout=8000)
            await pg.evaluate("() => { document.querySelector('#chatList .crule').style.display = 'none'; const st = document.createElement('style'); st.textContent = '#chatList .stkb{width:104px;height:104px} #chatList .cday{display:none} #chatList{gap:5px}'; document.head.appendChild(st); document.querySelector('#chatList .cm[data-id=\"1\"]').style.display = 'none'; const L = document.getElementById('chatList'); L.scrollTop = L.scrollHeight; }"); await pg.wait_for_timeout(400)
            # 1) gravando (estado real da barra; as barras e o tempo vêm de um nível simulado)
            await pg.evaluate("""() => { const c = document.querySelector('#chatList .cm[data-id="2"]'); c.style.display = 'none';
                document.getElementById('recBar').classList.add('on'); document.getElementById('chatIn').style.display = 'none';
                document.getElementById('btnStk').style.display = 'none'; document.getElementById('btnAtt').style.display = 'none'; document.getElementById('btnMic').classList.add('rec');
                document.getElementById('recT').textContent = '0:07'; const w = document.getElementById('recW'); w.innerHTML = '';
                [2,4,7,5,8,9,6,4,7,8,5,3,6,8,9,7,4,2,5,7,8,6,4,3,5,7,6,4,3,2,4,6,7,5,3,6,8,9,7,5].forEach(v => { const i = document.createElement('i'); i.style.height = (12 + v * 9.5) + '%'; w.appendChild(i); });
                const L = document.getElementById('chatList'); L.scrollTop = L.scrollHeight; }""")
            await pg.wait_for_timeout(200); await pg.screenshot(path=OUT + '/m-rec.png')
            meta['box_mic'] = await box('#btnMic'); meta['box_recbar'] = await box('#recBar')
            await pg.evaluate("""() => { document.querySelector('#chatList .cm[data-id="2"]').style.display = ''; document.getElementById('recBar').classList.remove('on');
                document.getElementById('chatIn').style.display = ''; document.getElementById('btnStk').style.display = ''; document.getElementById('btnAtt').style.display = ''; document.getElementById('btnMic').classList.remove('rec');
                const L = document.getElementById('chatList'); L.scrollTop = L.scrollHeight; }""")
            await pg.wait_for_timeout(200)
            # 2) foto borrada + figurinha com som
            assert await pg.evaluate("() => !!document.querySelector('#chatList .mbox.blur')")
            await pg.screenshot(path=OUT + '/m-blur.png')
            meta['box_photo'] = await box('#chatList .cm[data-id="3"] .mbox'); meta['box_audio'] = await box('#chatList .cm[data-id="2"] .mau')
            meta['box_stk'] = await box('#chatList .cm[data-id="4"] .stkb'); meta['box_play'] = await box('#chatList .cm[data-id="2"] .aup')
            # 3) revelada + áudio tocando (onda avançando até ~45%)
            await pg.click('#chatList .cm[data-id="3"] .reveal'); await pg.wait_for_timeout(300)
            await pg.evaluate("""() => { const el = document.querySelector('#chatList .cm[data-id="2"] .mau'); el.querySelector('.aup').textContent = '⏸';
                const bars = el.querySelectorAll('.wv i'); bars.forEach((i, j) => i.classList.toggle('p', j < bars.length * 0.45)); el.querySelector('small').textContent = '0:03'; }""")
            await pg.wait_for_timeout(200); await pg.screenshot(path=OUT + '/m-rev.png')
            meta['text'] = await pg.evaluate("() => document.body.innerText")
            meta['errors'] = errs; meta['blocked'] = blocked; meta['old_name'] = 'Inglês na Marra' in meta['text']
            await b.close()
    finally: srv.terminate()
    json.dump(meta, open(DST + '/capture_media_meta.json', 'w'), ensure_ascii=False, indent=1)
    print({k: v for k, v in meta.items() if not k.startswith('text')})
asyncio.run(main())
