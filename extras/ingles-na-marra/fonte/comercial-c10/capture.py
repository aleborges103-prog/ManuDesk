# Comercial 8 "Idiomas na Marra" (2.8), feito do zero: telas REAIS do web/ local em Chromium headless.
# Supabase simulado (test/mock_supabase.js) com perfil fictício "Nina" (sem foto), liga com nomes fictícios.
# Toda rede externa bloqueada. Nenhum anúncio é carregado nem clicado (a cena de vidas/anúncio nem existe neste comercial).
import asyncio, subprocess, sys, time, json, os, re
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; WEB = ROOT + '/web'; C8 = ROOT + '/comercial/c8'; OUT = C8 + '/shots'; PORT = 8798
os.makedirs(OUT, exist_ok=True)
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'nina@exemplo.com')
OLD_ROWS = MOCK[MOCK.index("rows: [{ pos: 1, name: 'testador'"):]
OLD_ROWS = OLD_ROWS[:OLD_ROWS.index('] };') + 1]
NEW_ROWS = ("rows: [{ pos: 1, name: 'nina_marrenta', xp: 420, bot: false, me: true, uid: 'u-test', avatar: null },"
            " { pos: 2, name: 'leo_poliglota', xp: 385, bot: false, me: false, uid: 'u7', avatar: null },"
            " { pos: 3, name: '🤖 Zé Bitola', xp: 340, bot: true, me: false },"
            " { pos: 4, name: 'duda.fala.tudo', xp: 260, bot: false, me: false, uid: 'u8', avatar: null },"
            " { pos: 5, name: 'caio_estuda', xp: 150, bot: false, me: false, uid: 'u9', avatar: null },"
            " { pos: 6, name: '🤖 Tia Byte', xp: 90, bot: true, me: false },"
            " { pos: 7, name: 'gui_sem_tempo', xp: 20, bot: false, me: false, uid: 'u10', avatar: null }]")
MOCK = MOCK.replace(OLD_ROWS, NEW_ROWS); assert NEW_ROWS in MOCK
NAR = json.load(open(C8 + '/narration.json'))
# falas NOVAS do robô (sintetizadas com a mesma voz/filtro do app em tts8.py) entram na lista de xingamentos SÓ nesta captura
NEWCLIPS = {'r1': 'fr', 'r2': 'ja', 'r3': 'zh', 'r4': 'en', 'r5': 'en'}
INJECT = '\n;(function(){ var L=window.CLIPS.insult; ' + ' '.join("L.push({t:%s, a:'audio/robo/c8_%s.mp3', L:'%s'});" % (json.dumps(NAR[k]['t'], ensure_ascii=False), k, l) for k, l in NEWCLIPS.items()) + ' })();'
INIT = """window.__rq = []; (function(){ var r = Math.random; Math.random = function(){ return window.__rq.length ? window.__rq.shift() : r(); }; })();
window.__played = []; (function(){ var op = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ window.__played.push(this.src); return op.call(this); }; })();
window.__mockInit = function (M) { M.me.first_name = 'Nina'; M.me.apelido = 'nina_marrenta'; M.me.xp_total = 420; M.me.streak = 6; };
window.AndroidPhoto = { available: function(){ return true; } };
try{localStorage.setItem('inm_rem_asked','1');}catch(e){}
(function(){ var d=new Date(); try{localStorage.setItem('inm_promo_hide', d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate());}catch(e){} })();"""
VW, VH, DPR = 360, 720, 3
META = {'texts': {}}
BOX = """(sel) => { const e=document.querySelector(sel); if(!e) return null; const a=e.getBoundingClientRect(); return [a.left*3,a.top*3,a.right*3,a.bottom*3]; }"""
async def shot(pg, name, wait=250):
    await pg.wait_for_timeout(wait); await pg.screenshot(path=f'{OUT}/{name}.png')
    META['texts'][name] = await pg.evaluate("() => document.body.innerText")   # pra conferir que o nome antigo não aparece
    print('shot', name, flush=True)
async def find_ex(pg, test, n=80):
    for _ in range(n):
        e = await pg.evaluate("() => { const L=__INM.LS(); const e=L.q[L.pos]; return {type:e.type, it:e.it, opts:e.opts||null}; }")
        if test(e): return e
        await pg.evaluate("() => __INM.skipEx()"); await pg.wait_for_timeout(90)
    return None
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1); errs = []; blocked = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--lang=pt-BR'], env=dict(os.environ, LANG='pt_BR.UTF-8', LANGUAGE='pt_BR', LC_ALL='pt_BR.UTF-8'))
            async def mkpage():
                ctx = await b.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=DPR, is_mobile=True, has_touch=True, locale='pt-BR', timezone_id='America/Manaus')
                await ctx.add_init_script(INIT)
                async def router(route):
                    u = route.request.url
                    if u.startswith(f'http://localhost:{PORT}/'):
                        if u.split('?')[0].endswith('/supabase.js'): return await route.fulfill(status=200, content_type='application/javascript', body=MOCK)
                        if u.split('?')[0].endswith('/data.js'): return await route.fulfill(status=200, content_type='application/javascript', body=open(WEB + '/data.js', encoding='utf-8').read() + INJECT)
                        mm = re.search(r'/audio/robo/(c8_r\d)\.mp3', u)
                        if mm: return await route.fulfill(status=200, content_type='audio/mpeg', body=open(f'{C8}/audio/{mm.group(1)}.mp3', 'rb').read())
                        return await route.continue_()
                    blocked.append(u); return await route.abort()
                await ctx.route('**/*', router)
                pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(f'http://localhost:{PORT}/index.html')
                await pg.wait_for_selector('#home.on', timeout=15000); await pg.wait_for_timeout(900)
                return ctx, pg
            async def pick(pg, c):
                await pg.wait_for_selector('#mLang.on', timeout=5000); await pg.click(f'.lpb[data-c="{c}"]'); await pg.wait_for_timeout(2600)
            # 1) espanhol: "hola" -> opção errada -> xingamento real insult_es02 ("Errou até o hola, seu jumento!")
            ctx, pg = await mkpage()
            await pg.wait_for_selector('#mLang.on', timeout=5000); await pg.wait_for_timeout(500)
            await pg.evaluate("() => { const c=document.querySelector('#mLang .card'); c.scrollTop = c.scrollHeight; }")
            await shot(pg, 'p-picker', 500)
            META['box_langs'] = {}
            for c in ['en', 'es', 'fr', 'ru', 'ja', 'zh']: META['box_langs'][c] = await pg.evaluate(BOX, f'.lpb[data-c="{c}"]')
            await pg.click('.lpb[data-c="es"]'); await pg.wait_for_timeout(2600)
            await pg.evaluate("() => __INM.startLesson(0,0)"); await pg.wait_for_timeout(600)
            ex = await find_ex(pg, lambda e: e['type'] == 'mc_en2pt' and e['opts'] and e['it']['en'][0].lower().strip('¡!. ') == 'hola')
            if ex is None: ex = await find_ex(pg, lambda e: e['type'] == 'mc_en2pt' and e['opts'] and len(e['it']['en'][0]) <= 12)
            await pg.evaluate("() => { const L=__INM.LS(); L.pos=(L.pos+L.q.length-1)%L.q.length; __INM.skipEx(); const t=document.getElementById('toast'); if(t) t.classList.remove('on'); }"); await pg.wait_for_timeout(1200)
            META['es_item'] = ex; await shot(pg, 'e-es', 900)
            target = ex['it']['pt'][0]; wrong = [o for o in ex['opts'] if o != target][0]; META['es_wrong'] = wrong
            META['box_es_wrong'] = await pg.evaluate(BOX, f'.opt[data-v="{wrong}"]'); META['box_es_check'] = await pg.evaluate(BOX, '#btnCheck')
            await pg.click(f'.opt[data-v="{wrong}"]'); await shot(pg, 'e-es-sel', 250)
            idx = await pg.evaluate("() => __INM.clipsOf('insult').findIndex(c => /insult_es02/.test(c.a))"); n = await pg.evaluate("() => __INM.clipsOf('insult').length")
            await pg.evaluate("(v) => { window.__played=[]; window.__rq=[0.9, v]; }", (idx + 0.5) / n)
            await pg.click('#btnCheck'); await pg.wait_for_timeout(1500)
            META['es_insult'] = {'say': await pg.text_content('#lessonSay'), 'played': await pg.evaluate("() => window.__played")}
            await shot(pg, 'e-es-errou', 300)
            await ctx.close()
            # 2) russo: letra cirílica, acerta -> elogio torto real praise03 ("Acertou. Milagre!"), depois fim da lição (end06)
            ctx, pg = await mkpage()
            await pick(pg, 'ru')
            await pg.evaluate("() => __INM.startLesson(0,0)"); await pg.wait_for_timeout(600)
            ex = await find_ex(pg, lambda e: e['type'] == 'mc_en2pt' and e['opts'] and re.search('[\u0400-\u04ff]', e['it']['en'][0]) and len(e['it']['en'][0]) <= 3)
            if ex is None: ex = await find_ex(pg, lambda e: e['type'] == 'mc_en2pt' and e['opts'] and re.search('[\u0400-\u04ff]', e['it']['en'][0]))
            await pg.evaluate("() => { window.__played=[]; const L=__INM.LS(); L.pos=(L.pos+L.q.length-1)%L.q.length; __INM.skipEx(); const t=document.getElementById('toast'); if(t) t.classList.remove('on'); }"); await pg.wait_for_timeout(1200)
            META['ru_item'] = ex; META['ru_q_played'] = await pg.evaluate("() => window.__played")
            await shot(pg, 'r-ru', 900)
            target = ex['it']['pt'][0]
            META['box_ru_say'] = await pg.evaluate(BOX, '#ex .say'); META['box_ru_ok'] = await pg.evaluate(BOX, f'.opt[data-v="{target}"]')
            await pg.click(f'.opt[data-v="{target}"]'); await shot(pg, 'r-ru-sel', 250)
            idx = await pg.evaluate("() => __INM.clipsOf('praise').findIndex(c => /praise03/.test(c.a))"); n = await pg.evaluate("() => __INM.clipsOf('praise').length")
            await pg.evaluate("(v) => { window.__played=[]; window.__rq=[0.1, v, 0.0]; }", (idx + 0.5) / n)
            await pg.click('#btnCheck'); await pg.wait_for_timeout(1500)
            META['ru_praise'] = {'say': await pg.text_content('#lessonSay'), 'played': await pg.evaluate("() => window.__played"), 'sheet': await pg.inner_text('#sheet')}
            await shot(pg, 'r-ru-acertou', 300)
            # fim da lição (uma lição de 12 com 1 erro): tela de resultado real + fala real end06
            idx = await pg.evaluate("() => __INM.clipsOf('end').findIndex(c => /end06/.test(c.a))"); n = await pg.evaluate("() => __INM.clipsOf('end').length")
            await pg.evaluate("(v) => { const L=__INM.LS(); L.right=11; L.wrong=1; L.xp=22; L.pos=L.q.length-1; window.__played=[]; window.__rq=[v]; }", (idx + 0.5) / n)
            await pg.click('#btnNext'); await pg.wait_for_timeout(1600)
            META['result'] = {'title': await pg.text_content('#resTitle'), 'say': await pg.text_content('#resSay'), 'xp': await pg.text_content('#resXp'), 'played': await pg.evaluate("() => window.__played")}
            await shot(pg, 'z-result', 300)
            await ctx.close()
            # 2b) erros com as falas novas (vidas descendo; r5 com só 1 coração sobrando)
            async def wrong(lang, key, lives, name, ctx_pg=None):
                if ctx_pg is None:
                    ctx, pg = await mkpage(); await pick(pg, lang)
                    await pg.evaluate("(n) => { __mock.lv.lives=n; return __INM.refreshLives(); }", lives); await pg.wait_for_timeout(300)
                    for _ in range(12):   # a fala de boas-vindas do inglês cita o nome antigo: recomeça até sair outra
                        await pg.evaluate("() => __INM.startLesson(0,0)"); await pg.wait_for_timeout(600)
                        if not re.search(r'(?i)na\s+marra', await pg.text_content('#lessonSay') or ''): break
                    ex = await find_ex(pg, lambda e: e['type'] in ('mc_en2pt', 'mc_pt2en') and e['opts'] and len(e['it']['en'][0]) <= 14 and max(len(o) for o in e['opts']) <= 14)
                    await pg.evaluate("() => { const L=__INM.LS(); L.pos=(L.pos+L.q.length-1)%L.q.length; __INM.skipEx(); const t=document.getElementById('toast'); if(t) t.classList.remove('on'); }"); await pg.wait_for_timeout(1100)
                else:
                    ctx, pg = ctx_pg
                    await pg.click('#btnNext'); await pg.wait_for_timeout(900)
                    ex = await pg.evaluate("() => { const L=__INM.LS(); const e=L.q[L.pos]; return {type:e.type, it:e.it, opts:e.opts||null}; }")
                await shot(pg, name, 500)
                lang_k = 'pt' if ex['type'] == 'mc_en2pt' else 'en'
                target = ex['it'][lang_k][0]; wr = sorted([o for o in ex['opts'] if o != target], key=len)[0]
                META['w_' + name] = {'item': ex, 'wrong': wr, 'box_wrong': await pg.evaluate(BOX, f'.opt[data-v="{wr}"]'), 'box_hearts': await pg.evaluate(BOX, '#lHearts')}
                await pg.click(f'.opt[data-v="{wr}"]'); await shot(pg, name + '-sel', 200)
                idx = await pg.evaluate("(k) => __INM.clipsOf('insult').findIndex(c => c.a.indexOf('c8_'+k+'.mp3')>=0)", key); n = await pg.evaluate("() => __INM.clipsOf('insult').length")
                assert idx >= 0, key
                await pg.evaluate("(v) => { window.__played=[]; window.__rq=[0.9, v]; }", (idx + 0.5) / n)
                await pg.click('#btnCheck'); await pg.wait_for_timeout(1300)
                META['w_' + name]['say'] = await pg.text_content('#lessonSay'); META['w_' + name]['played'] = await pg.evaluate("() => window.__played")
                META['w_' + name]['hearts_after'] = await pg.evaluate("() => __INM.S().hearts")
                await shot(pg, name + '-errou', 300)
                return ctx, pg
            ctx, pg = await wrong('fr', 'r1', 5, 'w-fr'); await ctx.close()
            ctx, pg = await wrong('ja', 'r2', 4, 'w-ja'); await ctx.close()
            ctx, pg = await wrong('zh', 'r3', 4, 'w-zh'); await ctx.close()
            ctx, pg = await wrong('en', 'r4', 3, 'w-en'); ctx, pg = await wrong('en', 'r5', 0, 'w-en2', (ctx, pg)); await ctx.close()
            # 3) liga semanal (francês), nomes fictícios
            ctx, pg = await mkpage()
            await pick(pg, 'fr')
            await pg.evaluate("() => __INM.goTab('liga')"); await pg.wait_for_timeout(1500)
            await shot(pg, 'g-liga', 300)
            META['box_liga_me'] = await pg.evaluate(BOX, '.rk.me')
            await pg.evaluate("() => { const e=document.querySelector('.rk.me'); e.scrollIntoView({block:'center'}); }"); await pg.wait_for_timeout(400)
            await shot(pg, 'g-liga-rows', 200)
            META['box_liga_me2'] = await pg.evaluate(BOX, '.rk.me')
            await ctx.close()
            # 4) robôs com a roupa de cada idioma (robotSVG do app, fundo transparente)
            ctx, pg = await mkpage()
            await pg.evaluate("""() => { document.querySelectorAll('.modal.on').forEach(m=>m.classList.remove('on'));
              const st=document.createElement('style'); st.textContent='html,body{background:transparent!important} body>*:not(#rbx){display:none!important} #rbx svg{overflow:visible;width:100%;height:auto;display:block} .rob,.rob *{animation:none!important}'; document.head.appendChild(st);
              const d=document.createElement('div'); d.id='rbx'; d.style.cssText='position:absolute;left:0;top:0';
              ['en','es','fr','ru','ja','zh'].forEach(l=>{ const c=document.createElement('div'); c.id='rb_'+l; c.style.cssText='width:300px;height:380px;padding:10px 10px 30px 10px;box-sizing:content-box'; c.innerHTML=__INM.robotSVG(l); d.appendChild(c); });
              document.body.appendChild(d); }""")
            await pg.set_viewport_size({'width': 340, 'height': 2600}); await pg.wait_for_timeout(300)
            for l in ['en', 'es', 'fr', 'ru', 'ja', 'zh']:
                await pg.locator('#rb_' + l).screenshot(path=f'{OUT}/rob-{l}.png', omit_background=True)
            await ctx.close(); await b.close()
    finally:
        srv.terminate()
    META['errors'] = errs; META['blocked'] = sorted(set(re.sub(r'\?.*', '', u) for u in blocked))
    old = {k: bool(re.search(r'ingl[eê]s\s+na\s+marra', v, re.I)) for k, v in META['texts'].items()}
    META['old_name_in_screen'] = old
    json.dump(META, open(C8 + '/capture_meta.json', 'w'), ensure_ascii=False, indent=1)
    show = {k: v for k, v in META.items() if k != 'texts'}
    print(json.dumps(show, ensure_ascii=False, indent=1)[:5000])
asyncio.run(main())
