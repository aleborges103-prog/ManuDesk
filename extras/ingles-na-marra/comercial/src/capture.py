# Comercial do gerador do admin (base 3.0, app 2.9.2): telas REAIS do web/ local em Chromium headless.
# Supabase simulado (test/mock_supabase.js), perfil fictício "Nina" (foto = ilustração gerada, servida em localhost).
# Toda rede externa é bloqueada. AndroidAds é um stub que NUNCA carrega nem mostra anúncio (só faz o botão "Ver anúncio" aparecer);
# a recarga depois do "anúncio" é simulada chamando o callback de recompensa do app (nenhum anúncio é carregado ou clicado).
import asyncio, subprocess, sys, time, json, os, re
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; WEB = ROOT + '/web'; CF = ROOT + '/comercial/cf'; OUT = CF + '/shots'; PORT = 8811
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'nina@exemplo.com').replace("name: 'testador'", "name: 'nina_marrenta'")
AVATAR = open(CF + '/assets30/avatar.jpg', 'rb').read()
AV_URL = 'https://eieuwzacnpjddmcgstzz.supabase.co/storage/v1/object/public/avatars/u-test.jpg?v=1'  # https como no app real; atendido localmente pelo router (nada sai pra rede)
INIT = """window.__rq = []; (function(){ var r = Math.random; Math.random = function(){ return window.__rq.length ? window.__rq.shift() : r(); }; })();
window.__played = []; (function(){ var op = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ window.__played.push(this.src); return op.call(this); }; })();
window.__mockInit = function (M) { M.me.first_name = 'Nina'; M.me.apelido = 'nina_marrenta'; M.me.xp_total = 420; M.me.streak = 6; M.me.avatar_url = '%s'; };
window.AndroidPhoto = { available: function(){ return true; } };
window.__adCalls = [];
window.AndroidAds = { available: function(){ return true; }, preload: function(u){ window.__adCalls.push('preload'); }, show: function(u){ window.__adCalls.push('SHOW'); } };
window.__remOn = false;
window.AndroidRemind = { config: function(){ return JSON.stringify({on: window.__remOn, h: 19, m: 0, perm: window.__remOn ? 'granted' : 'ask'}); },
  setTime: function(){}, setOn: function(v){ window.__remOn = !!v; }, practiced: function(){}, setName: function(){}, setCourse: function(){},
  requestPermission: function(){ setTimeout(function(){ window.__rem.perm && window.__rem.perm('granted'); }, 50); }, test: function(){ return true; }, openSettings: function(){} };
try{localStorage.setItem('inm_rem_asked','1');}catch(e){}
(function(){ var d=new Date(); try{localStorage.setItem('inm_promo_hide', d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate());}catch(e){} })();""" % AV_URL
VW, VH, DPR = 412, 915, 2
META = {'texts': {}, 'insults': {}}
BOX = """(sel) => { const e=document.querySelector(sel); if(!e) return null; const a=e.getBoundingClientRect(); return [a.left*2,a.top*2,a.right*2,a.bottom*2]; }"""
async def shot(pg, name, wait=250):
    await pg.wait_for_timeout(wait); await pg.screenshot(path=f'{OUT}/{name}.png')
    META['texts'][name] = await pg.evaluate("() => document.body.innerText")
    print('shot', name, flush=True)
async def find_ex(pg, test, n=80):
    for _ in range(n):
        e = await pg.evaluate("() => { const L=__INM.LS(); const e=L.q[L.pos]; return {type:e.type, it:e.it, opts:e.opts||null}; }")
        if test(e): return e
        await pg.evaluate("() => __INM.skipEx()"); await pg.wait_for_timeout(90)
    return None
SHORT = lambda e: e['type'] in ('mc_en2pt', 'mc_pt2en') and e['opts'] and len(e['it']['en'][0]) <= 14 and max(len(o) for o in e['opts']) <= 16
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
                    if u.split('?')[0] == AV_URL.split('?')[0]: return await route.fulfill(status=200, content_type='image/jpeg', body=AVATAR)
                    if u.startswith(f'http://localhost:{PORT}/'):
                        path = u.split('?')[0]
                        if path.endswith('/supabase.js'): return await route.fulfill(status=200, content_type='application/javascript', body=MOCK)
                        return await route.continue_()
                    blocked.append(u); return await route.abort()
                await ctx.route('**/*', router)
                pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(f'http://localhost:{PORT}/index.html')
                await pg.wait_for_selector('#home.on', timeout=15000); await pg.wait_for_timeout(900)
                return ctx, pg
            async def pick(pg, c):
                await pg.wait_for_selector('#mLang.on', timeout=5000); await pg.click(f'.lpb[data-c="{c}"]'); await pg.wait_for_timeout(2600)
            async def lesson(pg, test=SHORT):
                for _ in range(12):   # recomeça se a fala de abertura citar o nome antigo do app
                    await pg.evaluate("() => __INM.startLesson(0,0)"); await pg.wait_for_timeout(600)
                    if not re.search(r'(?i)na\s+marra', await pg.text_content('#lessonSay') or ''): break
                ex = await find_ex(pg, test)
                await pg.evaluate("() => { const L=__INM.LS(); L.pos=(L.pos+L.q.length-1)%L.q.length; __INM.skipEx(); const t=document.getElementById('toast'); if(t) t.classList.remove('on'); }")
                await pg.wait_for_timeout(1100)
                return ex
            # 1) seletor dos 6 idiomas
            ctx, pg = await mkpage()
            await pg.wait_for_selector('#mLang.on', timeout=5000); await pg.wait_for_timeout(600)
            await shot(pg, 'p-picker', 300)
            META['box_langs'] = {c: await pg.evaluate(BOX, f'.lpb[data-c="{c}"]') for c in ['en', 'es', 'fr', 'ru', 'ja', 'zh']}
            await pg.evaluate("() => { const c=document.querySelector('#mLang .card'); c.scrollTop = c.scrollHeight; }")
            await shot(pg, 'p-picker2', 300)
            META['box_langs2'] = {c: await pg.evaluate(BOX, f'.lpb[data-c="{c}"]') for c in ['en', 'es', 'fr', 'ru', 'ja', 'zh']}
            await ctx.close()
            # 2) lições em 3 idiomas (pergunta na tela)
            for c in ['es', 'ja', 'ru']:
                ctx, pg = await mkpage(); await pick(pg, c)
                ex = await lesson(pg); META['l_' + c] = ex
                await shot(pg, 'l-' + c, 700)
                await ctx.close()
            # 3) 5 erros = 5 vidas: cada erro com um xingamento novo do robô (texto + áudio reais do app)
            plan = [('fr', 'insult73', 5), ('ja', 'insult74', 4), ('zh', 'insult75', 3), ('es', 'insult76', 2), ('ru', 'insult77', 1)]
            for i, (c, key, lives) in enumerate(plan):
                ctx, pg = await mkpage(); await pick(pg, c)
                await pg.evaluate("(n) => { __mock.lv.lives=n; return __INM.refreshLives(); }", lives); await pg.wait_for_timeout(300)
                ex = await lesson(pg)
                await shot(pg, f'w{i+1}-q', 500)
                lk = 'pt' if ex['type'] == 'mc_en2pt' else 'en'
                target = ex['it'][lk][0]; wr = sorted([o for o in ex['opts'] if o != target], key=len)[0]
                info = {'lang': c, 'item': ex['it'], 'wrong': wr, 'box_wrong': await pg.evaluate(BOX, f'.opt[data-v="{wr}"]'), 'box_check': await pg.evaluate(BOX, '#btnCheck'),
                        'box_hearts': await pg.evaluate(BOX, '#lHearts'), 'hearts_before': await pg.text_content('#lHearts')}
                await pg.click(f'.opt[data-v="{wr}"]'); await shot(pg, f'w{i+1}-sel', 200)
                idx = await pg.evaluate("(k) => __INM.clipsOf('insult').findIndex(c => c.a.indexOf(k+'.mp3')>=0)", key); n = await pg.evaluate("() => __INM.clipsOf('insult').length")
                assert idx >= 0, key
                await pg.evaluate("(v) => { window.__played=[]; window.__rq=[0.9, v]; }", (idx + 0.5) / n)
                await pg.click('#btnCheck'); await pg.wait_for_timeout(1400)
                info['say'] = await pg.text_content('#lessonSay'); info['played'] = await pg.evaluate("() => window.__played"); info['hearts_after'] = await pg.text_content('#lHearts')
                info['box_say'] = await pg.evaluate(BOX, '#lessonSay')
                await shot(pg, f'w{i+1}-errou', 300)
                META['insults'][key] = info
                if i == len(plan) - 1:
                    # sem vidas: modal real (esperar / ver anúncio / assinar). Fala do robô: gameover03.
                    gi = await pg.evaluate("() => __INM.clipsOf('gameover').findIndex(c => /gameover03/.test(c.a))"); gn = await pg.evaluate("() => __INM.clipsOf('gameover').length")
                    await pg.evaluate("(v) => { window.__played=[]; window.__rq=[v]; }", (gi + 0.5) / gn)
                    await pg.click('#btnNext'); await pg.wait_for_timeout(1200)
                    if not await pg.evaluate("() => document.getElementById('mHearts').classList.contains('on')"):
                        await pg.evaluate("(v) => { window.__rq=[v]; __INM.openHearts(true); }", (gi + 0.5) / gn); await pg.wait_for_timeout(1200)
                    await pg.wait_for_timeout(1300)
                    META['out'] = {'title': await pg.text_content('#ghTitle'), 'say': await pg.text_content('#ghSay'), 'txt': await pg.inner_text('#ghTxt'),
                                   'ad_btn': await pg.text_content('#btnGhAd'), 'sub_btn': await pg.text_content('#btnGhSub'), 'wait_btn': await pg.text_content('#btnGhWait'),
                                   'played': await pg.evaluate("() => window.__played"),
                                   'box_ad': await pg.evaluate(BOX, '#btnGhAd'), 'box_wait': await pg.evaluate(BOX, '#btnGhWait'), 'box_sub': await pg.evaluate(BOX, '#btnGhSub'), 'box_clock': await pg.evaluate(BOX, '.ghclock')}
                    await shot(pg, 'h-out', 200)
                    # recompensa simulada (o app recebe "anúncio fechado com recompensa"): NENHUM anúncio é carregado/mostrado
                    ri = await pg.evaluate("() => __INM.clipsOf('refill').findIndex(c => /refill02/.test(c.a))"); rn = await pg.evaluate("() => __INM.clipsOf('refill').length")
                    await pg.evaluate("(v) => { window.__rq=[v]; window.__ads.ev('closed','1'); }", (ri + 0.5) / rn); await pg.wait_for_timeout(700)
                    META['refill'] = {'say': await pg.text_content('#ghSay'), 'txt': await pg.inner_text('#ghTxt'), 'lives': await pg.evaluate("() => __mock.lv.lives")}
                    await shot(pg, 'h-refill', 100)
                    META['ad_calls'] = await pg.evaluate("() => window.__adCalls")
                await ctx.close()
            # 4) perfil com foto + lembrete diário
            ctx, pg = await mkpage(); await pick(pg, 'es')
            await pg.evaluate("() => __INM.goTab('perfil')"); await pg.wait_for_timeout(1500)
            await shot(pg, 'f-perfil', 300)
            META['box_avatar'] = await pg.evaluate("""() => { const im=[...document.querySelectorAll('#perfilBody img')].find(i=>/avatar/.test(i.src)); if(!im) return null; const a=im.getBoundingClientRect(); return [a.left*2,a.top*2,a.right*2,a.bottom*2]; }""")
            await pg.evaluate("() => __INM.goTab('home')"); await pg.wait_for_timeout(1200)
            await shot(pg, 'b-home', 300)
            await pg.evaluate("() => __INM.openRemAsk()"); await pg.wait_for_timeout(700)
            await shot(pg, 'f-rem', 200)
            META['box_rem_yes'] = await pg.evaluate(BOX, '#btnRemYes')
            await ctx.close(); await b.close()
    finally:
        srv.terminate()
    META['errors'] = errs; META['blocked'] = sorted(set(re.sub(r'\?.*', '', u) for u in blocked)); META['avatar_local'] = AV_URL
    META['old_name_in_screen'] = {k: bool(re.search(r'ingl[eê]s\s+na\s+marra', v, re.I)) for k, v in META['texts'].items()}
    json.dump(META, open(CF + '/capture_meta.json', 'w'), ensure_ascii=False, indent=1)
    show = {k: v for k, v in META.items() if k != 'texts'}
    print(json.dumps(show, ensure_ascii=False, indent=1)[:7000])
asyncio.run(main())
