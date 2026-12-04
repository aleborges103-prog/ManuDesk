# Comercial 7 "Idiomas na Marra" (2.8): telas REAIS do web/ local em Chromium headless.
# Supabase simulado (test/mock_supabase.js), perfil fake novo "Rafa" (avatar ilustrado gerado, não é pessoa real), toda rede externa bloqueada.
# Anúncio: ponte AndroidAds FALSA (nada é carregado nem clicado); só o caminho de recompensa do app roda contra o mock.
import asyncio, subprocess, sys, time, json, os, re
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; WEB = ROOT + '/web'; C7 = ROOT + '/comercial/c7'; OUT = C7 + '/shots'; PORT = 8797
os.makedirs(OUT, exist_ok=True)
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'rafa@exemplo.com')
MOCK_NOSESS = MOCK.replace("getSession: function () { return ok({ session: session }); }", "getSession: function () { return ok({ session: null }); }")
assert MOCK_NOSESS != MOCK
AVATAR = C7 + '/avatar_256.jpg'
from PIL import Image
Image.open(C7 + '/avatar-rafa.png').convert('RGB').resize((256, 256), Image.LANCZOS).save(AVATAR, quality=88)
INIT = """window.__rq = []; (function(){ var r = Math.random; Math.random = function(){ return window.__rq.length ? window.__rq.shift() : r(); }; })();
window.__played = []; (function(){ var op = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ window.__played.push(this.src); return op.call(this); }; })();
window.__mockInit = function (M) { M.me.first_name = 'Rafa'; M.me.apelido = 'rafa_marrenta'; M.me.xp_total = 310; M.me.streak = 4; };
window.AndroidPhoto = { available: function(){ return true; } };  /* o APK 2.8 tem a ponte de foto */
window.AndroidAds = { available: function(){ return true; }, isTestUnit: function(){ return true; }, preload: function(){},
  show: function(){ setTimeout(function(){ __ads.ev('shown'); }, 100); setTimeout(function(){ __ads.ev('reward'); }, 200); setTimeout(function(){ __ads.ev('closed','1'); }, 300); } };"""
APP = "window.AndroidApp = { exit: function(){ window.__exited = 1; } };"  # só pro voltar da home ("Sair do app?")
REM = """window.__remSt={on:true,h:19,m:30,perm:'granted',sdk:34,next:0};
window.AndroidRemind={available:()=>true, config:()=>JSON.stringify(__remSt), setOn:(v)=>{__remSt.on=v; return 'granted';}, setTime:(h,m)=>{__remSt.h=h;__remSt.m=m;},
 practiced:()=>{}, setName:()=>{}, setCourse:()=>{}, test:()=>true, requestPermission:()=>{}, openSettings:()=>{}};
try{localStorage.setItem('inm_rem_asked','1');}catch(e){}"""
VW, VH, DPR = 360, 720, 3
META = {}
BOX = """(sel) => { const e=document.querySelector(sel); if(!e) return null; const a=e.getBoundingClientRect(); return [a.left*3,a.top*3,a.right*3,a.bottom*3]; }"""  # caixa em px da captura (DPR 3)
async def shot(pg, name, wait=250):
    await pg.wait_for_timeout(wait); await pg.screenshot(path=f'{OUT}/{name}.png'); print('shot', name, flush=True)
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1); errs = []; blocked = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--lang=pt-BR'], env=dict(os.environ, LANG='pt_BR.UTF-8', LANGUAGE='pt_BR', LC_ALL='pt_BR.UTF-8'))  # campo de hora em 24h como no celular BR
            async def mkpage(extra='', nosess=False, home=True):
                ctx = await b.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=DPR, is_mobile=True, has_touch=True, locale='pt-BR', timezone_id='America/Manaus')
                await ctx.add_init_script(INIT + extra)
                async def router(route):
                    u = route.request.url
                    if u.startswith(f'http://localhost:{PORT}/'):
                        if u.split('?')[0].endswith('/supabase.js'): return await route.fulfill(status=200, content_type='application/javascript', body=MOCK_NOSESS if nosess else MOCK)
                        return await route.continue_()
                    if '/storage/v1/object/public/avatars/' in u: return await route.fulfill(status=200, content_type='image/jpeg', body=open(AVATAR, 'rb').read())
                    blocked.append(u); return await route.abort()
                await ctx.route('**/*', router)
                pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(f'http://localhost:{PORT}/index.html')
                if home: await pg.wait_for_selector('#home.on', timeout=15000); await pg.wait_for_timeout(900)
                return ctx, pg
            async def pick(pg, c):
                await pg.wait_for_selector('#mLang.on', timeout=5000); await pg.click(f'.lpb[data-c="{c}"]'); await pg.wait_for_timeout(2600)
            # 0) tela de entrada (sem sessão) com o nome novo
            ctx, pg = await mkpage(nosess=True, home=False)
            await pg.wait_for_selector('#auth.on', timeout=15000); await shot(pg, 'a-auth', 900)
            META['auth_logo'] = await pg.text_content('#auth .logo'); await ctx.close()
            # 1) aluno novo: escolhe idioma (seletor real)
            ctx, pg = await mkpage(APP)
            await pg.wait_for_selector('#mLang.on', timeout=5000); await shot(pg, 'p-picker', 700)
            # 2) chinês: home + "Vai fugir, é?" (voltar do Android na home)
            await pg.click('.lpb[data-c="zh"]'); await pg.wait_for_timeout(2600); await shot(pg, 'h-home-zh', 200)
            await pg.evaluate("() => { window.__played=[]; window.__rq=[0.01]; window.__back(); }"); await pg.wait_for_timeout(700)
            META['exit'] = {'title': await pg.text_content('#exTitle'), 'say': await pg.text_content('#exSay'), 'played': await pg.evaluate("() => window.__played")}
            await shot(pg, 'x-exit', 300)
            await pg.click('#exStay'); await pg.wait_for_timeout(300); await ctx.close()
            # 3) japonês: lição de hiragana com áudio real e xingamento real (escolhido: insult_ja03)
            ctx, pg = await mkpage()
            await pick(pg, 'ja')
            await pg.evaluate("() => __INM.startLesson(0,0)"); await pg.wait_for_timeout(600)
            ex = None; best = None
            for _ in range(60):
                e = await pg.evaluate("() => { const L=__INM.LS(); const e=L.q[L.pos]; return {type:e.type, it:e.it, opts:e.opts||null}; }")
                if e['type'] == 'mc_en2pt' and e['opts'] and re.search('[\u3040-\u30ff]', e['it']['en'][0]):
                    if best is None: best = e
                    if e['it']['en'][0] == 'あ': ex = e; break
                await pg.evaluate("() => __INM.skipEx()"); await pg.wait_for_timeout(120)
            if ex is None:   # volta até o primeiro kana achado
                ex = best
                for _ in range(60):
                    e = await pg.evaluate("() => { const L=__INM.LS(); const e=L.q[L.pos]; return {type:e.type, it:e.it}; }")
                    if e['type'] == 'mc_en2pt' and e['it']['id'] == ex['it']['id']: break
                    await pg.evaluate("() => __INM.skipEx()"); await pg.wait_for_timeout(80)
            await pg.evaluate("() => { window.__played=[]; const t=document.getElementById('toast'); if(t) t.classList.remove('on'); }")
            await pg.evaluate("() => { const L=__INM.LS(); L.pos=(L.pos+L.q.length-1)%L.q.length; __INM.skipEx(); }"); await pg.wait_for_timeout(1200)
            META['ja_item'] = ex; META['ja_q_played'] = await pg.evaluate("() => window.__played")
            await shot(pg, 'l-ja', 1800)
            target = ex['it']['pt'][0]; wrong = ([o for o in ex['opts'] if o != target and len(o) <= 2] or [o for o in ex['opts'] if o != target])[0]; META['ja_wrong'] = wrong
            META['box_say'] = await pg.evaluate(BOX, '#ex .say'); META['box_wrong'] = await pg.evaluate(BOX, f'.opt[data-v="{wrong}"]')
            await pg.click(f'.opt[data-v="{wrong}"]'); await shot(pg, 'l-ja-sel', 250)
            # força o xingamento: 0.9 => sem nome; depois índice de insult_ja03 na lista filtrada do idioma
            idx = await pg.evaluate("() => __INM.clipsOf('insult').findIndex(c => /insult_ja03/.test(c.a))")
            n = await pg.evaluate("() => __INM.clipsOf('insult').length")
            await pg.evaluate("(v) => { window.__played=[]; window.__rq=[0.9, v]; }", (idx + 0.5) / n)
            await pg.click('#btnCheck'); await pg.wait_for_timeout(1500)
            META['ja_insult'] = {'say': await pg.text_content('#lessonSay'), 'played': await pg.evaluate("() => window.__played"), 'sheet': await pg.inner_text('#sheet')}
            await shot(pg, 'l-ja-errou', 300)
            await ctx.close()
            # 4) vidas (russo): sem vidas -> anúncio simulado -> recarregou
            ctx, pg = await mkpage()
            await pick(pg, 'ru')
            await pg.evaluate("() => { __mock.lv.lives=0; __mock.lv.outs=1; __mock.lv.refill_at=new Date(Date.now()+30*60000).toISOString(); return __INM.refreshLives(); }"); await pg.wait_for_timeout(300)
            await pg.evaluate("() => { window.__rq=[0.5]; __INM.openHearts(true); }"); await pg.wait_for_timeout(1300)
            META['ad_btn'] = await pg.text_content('#btnGhAd'); META['box_ad'] = await pg.evaluate(BOX, '#btnGhAd'); await shot(pg, 'v-sem-vidas', 200)
            await pg.evaluate("() => { window.__played=[]; window.__rq=[0.01]; }")
            await pg.click('#btnGhAd'); await pg.wait_for_timeout(650)
            META['refill'] = {'txt': await pg.text_content('#ghTxt'), 'say': await pg.text_content('#ghSay'), 'played': await pg.evaluate("() => window.__played"), 'refills': await pg.evaluate("() => __mock.adRefills||0")}
            await shot(pg, 'v-recarregou', 0)
            await ctx.close()
            # 5) foto no perfil (espanhol)
            ctx, pg = await mkpage()
            await pick(pg, 'es')
            await pg.evaluate("() => { __mock.me.avatar_url='https://eieuwzacnpjddmcgstzz.supabase.co/storage/v1/object/public/avatars/u-test.jpg?v=7'; }")
            await pg.evaluate("() => __INM.goTab('perfil')"); await pg.wait_for_timeout(400)
            await pg.click('#btnAva'); await shot(pg, 'f-foto-opcoes', 400)
            await pg.click('#phCancel'); await pg.wait_for_timeout(200)
            await pg.evaluate("() => { const M=__INM.ME(); M.avatar_url=__mock.me.avatar_url; __INM.renderPerfil(); }"); await pg.wait_for_timeout(900)
            await shot(pg, 'f-perfil-foto', 300)
            META['box_ava'] = await pg.evaluate(BOX, '#btnAva'); META['ava_box_css'] = await pg.evaluate("() => { const a=document.getElementById('btnAva').getBoundingClientRect(); return [a.left,a.top,a.right,a.bottom]; }")
            await ctx.close()
            # 6) lembrete diário (francês), ponte do APK simulada
            ctx, pg = await mkpage(REM)
            await pick(pg, 'fr')
            await pg.click('#btnSettings'); await pg.wait_for_timeout(400)
            await pg.evaluate("() => document.getElementById('setRemRow').scrollIntoView({block:'center'})"); await shot(pg, 'c-config-rem', 400)
            META['rem_box_css'] = await pg.evaluate("() => { const a=document.getElementById('setRemRow').getBoundingClientRect(), b=document.getElementById('setRemTimeRow').getBoundingClientRect(); return [a.left,a.top,b.right,b.bottom]; }")
            META['box_rem'] = await pg.evaluate("() => { const a=document.getElementById('setRemRow').getBoundingClientRect(), b=document.getElementById('setRemTimeRow').getBoundingClientRect(); return [a.left*3,a.top*3,b.right*3,b.bottom*3]; }")
            META['rem_time'] = await pg.evaluate("() => document.getElementById('remTime').value")
            await ctx.close()
            # 7) robôs com a roupa de cada idioma (robotSVG do app, fundo transparente)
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
    json.dump(META, open(C7 + '/capture_meta.json', 'w'), ensure_ascii=False, indent=1)
    print(json.dumps(META, ensure_ascii=False, indent=1)[:3500])
asyncio.run(main())
