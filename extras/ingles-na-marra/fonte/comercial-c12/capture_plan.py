# Comercial 9: telas NOVAS (regras reais de vidas/plano) do web/ local (servido por cópia, repo intocado).
# Mock Supabase (test/mock_supabase.js), perfil fictício "Nina", rede externa bloqueada.
# Ponte de anúncio STUBADA (window.AndroidAds falso: nunca carrega nem mostra anúncio real; o botão nunca é clicado).
# Preços dos planos = os configurados pelo dono no painel (Mensal 19,90 / Semestral 49,90 / Anual 99,90; atualizado na v4), injetados no get_store do mock.
import asyncio, subprocess, sys, time, json, os, re, shutil
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; C9 = ROOT + '/comercial/c10'; OUT = C9 + '/shots'; PORT = 8799
WEB = '/tmp/c10webp'
shutil.rmtree(WEB, ignore_errors=True); shutil.copytree(ROOT + '/web', WEB, ignore=shutil.ignore_patterns('comercial'))
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'nina@exemplo.com')
OLDP = "plans: [{ id: 'mensal', name: 'Mensal', months: 1, price: 19.9 }]"
NEWP = "plans: [{ id: 'mensal', name: 'Mensal', months: 1, price: 19.9 }, { id: 'semestral', name: 'Semestral', months: 6, price: 49.9 }, { id: 'anual', name: 'Anual', months: 12, price: 99.9 }]"
assert OLDP in MOCK; MOCK = MOCK.replace(OLDP, NEWP)
INIT = """window.__rq = []; (function(){ var r = Math.random; Math.random = function(){ return window.__rq.length ? window.__rq.shift() : r(); }; })();
window.__mockInit = function (M) { M.me.first_name = 'Nina'; M.me.apelido = 'nina_marrenta'; M.me.xp_total = 420; M.me.streak = 6; M.me.is_admin = false; };
window.__adCalls = [];
window.AndroidAds = { available: function(){ return true; }, preload: function(u){ window.__adCalls.push(['preload', u]); }, show: function(u){ window.__adCalls.push(['show', u]); } };
window.AndroidPhoto = { available: function(){ return true; } };
try{localStorage.setItem('inm_rem_asked','1');}catch(e){}
(function(){ var d=new Date(); try{localStorage.setItem('inm_promo_hide', d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate());}catch(e){} })();"""
VW, VH, DPR = 360, 720, 3
META = {'texts': {}}
BOX = """(sel) => { const e=document.querySelector(sel); if(!e) return null; const a=e.getBoundingClientRect(); return [a.left*3,a.top*3,a.right*3,a.bottom*3]; }"""
async def shot(pg, name, wait=250):
    await pg.wait_for_timeout(wait); await pg.screenshot(path=f'{OUT}/{name}.png')
    META['texts'][name] = await pg.evaluate("() => document.body.innerText"); print('shot', name, flush=True)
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
            ctx = await b.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=DPR, is_mobile=True, has_touch=True, locale='pt-BR', timezone_id='America/Manaus')
            await ctx.add_init_script(INIT)
            async def router(route):
                u = route.request.url
                if u.startswith(f'http://localhost:{PORT}/'):
                    if u.split('?')[0].endswith('/supabase.js'): return await route.fulfill(status=200, content_type='application/javascript', body=MOCK)
                    return await route.continue_()
                blocked.append(u); return await route.abort()
            await ctx.route('**/*', router)
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://localhost:{PORT}/index.html')
            await pg.wait_for_selector('#home.on', timeout=15000); await pg.wait_for_timeout(900)
            await pg.wait_for_selector('#mLang.on', timeout=5000); await pg.click('.lpb[data-c="en"]'); await pg.wait_for_timeout(2600)
            # lição com 5 vidas (a fala de boas-vindas do inglês pode citar o nome antigo: recomeça até sair outra)
            for _ in range(15):
                await pg.evaluate("() => __INM.startLesson(0,0)"); await pg.wait_for_timeout(600)
                if not re.search(r'(?i)na\s+marra|ingl[eê]s', await pg.text_content('#lessonSay') or ''): break
            ex = await find_ex(pg, lambda e: e['type'] in ('mc_en2pt', 'mc_pt2en') and e['opts'] and len(e['it']['en'][0]) <= 14 and max(len(o) for o in e['opts']) <= 14)
            await pg.evaluate("() => { const L=__INM.LS(); L.pos=(L.pos+L.q.length-1)%L.q.length; __INM.skipEx(); const t=document.getElementById('toast'); if(t) t.classList.remove('on'); }"); await pg.wait_for_timeout(1100)
            META['start_hearts'] = await pg.evaluate("() => __INM.S().hearts")
            META['box_hearts'] = await pg.evaluate(BOX, '#lHearts')
            await shot(pg, 'h-start', 500)
            # deixa com 1 vida, erra, e a próxima tela abre "sem vidas"
            await pg.evaluate("() => { __mock.lv.lives=1; return __INM.refreshLives(); }"); await pg.wait_for_timeout(400)
            lang_k = 'pt' if ex['type'] == 'mc_en2pt' else 'en'
            wr = sorted([o for o in ex['opts'] if o != ex['it'][lang_k][0]], key=len)[0]
            await pg.click(f'.opt[data-v="{wr}"]'); await pg.click('#btnCheck'); await pg.wait_for_timeout(1300)
            META['hearts_after_wrong'] = await pg.evaluate("() => __INM.S().hearts")
            idx = await pg.evaluate("() => __INM.clipsOf('gameover').findIndex(c => /gameover03/.test(c.a))"); n = await pg.evaluate("() => __INM.clipsOf('gameover').length")
            await pg.evaluate("(v) => { window.__rq=[v]; }", (idx + 0.5) / n)
            await pg.click('#btnNext'); await pg.wait_for_selector('#mHearts.on', timeout=5000); await pg.wait_for_timeout(1500)
            META['out'] = {'title': await pg.text_content('#ghTitle'), 'say': await pg.text_content('#ghSay'), 'txt': await pg.inner_text('#ghTxt'),
                           'ad_btn': await pg.text_content('#btnGhAd'), 'ad_visible': await pg.is_visible('#btnGhAd'), 'sub_btn': await pg.text_content('#btnGhSub'), 'wait_btn': await pg.text_content('#btnGhWait')}
            for k, sel in [('box_ad', '#btnGhAd'), ('box_sub', '#btnGhSub'), ('box_wait', '#btnGhWait')]: META[k] = await pg.evaluate(BOX, sel)
            await shot(pg, 'h-out', 200)
            # toca em "Assinar" (NUNCA no anúncio) -> tela real de planos
            await pg.click('#btnGhSub'); await pg.wait_for_selector('#assinar.on', timeout=5000); await pg.wait_for_timeout(1500)
            META['plans_txt'] = await pg.inner_text('#plans'); META['sub_status'] = await pg.inner_text('#subStatus'); META['pay_say'] = await pg.text_content('#paySay')
            META['box_plans'] = await pg.evaluate(BOX, '#plans'); META['box_substatus'] = await pg.evaluate(BOX, '#subStatus')
            await shot(pg, 'h-plans', 300)
            META['ad_calls'] = await pg.evaluate("() => window.__adCalls")
            await ctx.close(); await b.close()
    finally:
        srv.terminate()
    META['errors'] = errs; META['blocked'] = sorted(set(re.sub(r'\?.*', '', u) for u in blocked))
    META['old_name_in_screen'] = {k: bool(re.search(r'ingl[eê]s\s+na\s+marra', v, re.I)) for k, v in META['texts'].items()}
    json.dump(META, open(C9 + '/capture_plan_meta.json', 'w'), ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in META.items() if k != 'texts'}, ensure_ascii=False, indent=1))
asyncio.run(main())
