# Capturas 1080x1920 pra loja (web build + Supabase FALSO, ponte Play/AdMob/fala falsas) e teste do sabor Play:
# sem botões de assinar/Pix, botão "Excluir minha conta" chama delete_my_account. Saída: playstore/screenshots/*.png
import asyncio, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; WEB = ROOT + '/web'; OUT = ROOT + '/playstore/screenshots'; PORT = 8791
os.makedirs(OUT, exist_ok=True)
MOCK = open(ROOT + '/test/mock_supabase.js').read().replace('teste@inmteste.dev', 'alex@exemplo.com')
BR = """
window.InmPlay = { store: function(){ return 'play'; } };
window.AndroidSpeech = { available: function(){ return true; },
  start: function(){ setTimeout(function(){ __sr.state('ready'); }, 60); setTimeout(function(){ __sr.partial('good morn'); }, 150); },
  stop: function(){}, cancel: function(){}, copy: function(){}, ttsAvailable: function(){ return false; }, say: function(){}, ttsStop: function(){} };
window.AndroidAds = { available: function(){ return true; }, isTestUnit: function(){ return true; }, preload: function(){}, show: function(){} };
"""
def done_until(u, extra=0):
    d = {}
    for x in range(u):
        for l in range(5): d['%d.%d' % (x, l)] = True
    for l in range(extra): d['%d.%d' % (u, l)] = True
    return d
R = {}
async def S(pg, js, arg=None): return await pg.evaluate(js, arg) if arg is not None else await pg.evaluate(js)
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1); errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 360, 'height': 640}, device_scale_factor=3, is_mobile=True, has_touch=True)
        await ctx.add_init_script(BR)
        await ctx.add_init_script("window.__mockInit = function (M) { M.me.progress = { done: %s, fases: {0: true}, badges: {0: true} }; M.me.xp_total = 640; M.me.streak = 6; M.me.first_name = 'Alex'; M.me.apelido = 'alex_marrento'; M.me.trophies = [{w:'2026-11-23', p:1, m:'ouro', l:0}, {w:'2026-11-16', p:3, m:'bronze', l:0}]; M.me.league = 0; };" % json.dumps(done_until(1, 2)))
        async def mock_sb(route): await route.fulfill(status=200, content_type='application/javascript', body=MOCK)
        await ctx.route('**/supabase.js', mock_sb)
        async def block(route): await route.abort()
        await ctx.route('https://eieuwzacnpjddmcgstzz.supabase.co/**', block)
        pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:%d/index.html' % PORT); await pg.wait_for_selector('#home.on', timeout=10000); await pg.wait_for_timeout(900)
        await S(pg, "() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); __INM.S().xp = 640; __INM.S().streak = 6; __INM.S().lastDay = (function(){var d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();})(); __INM.renderHome(); }")
        await pg.wait_for_timeout(400)
        # Play: nada de assinar
        R['badge_display'] = await S(pg, "() => getComputedStyle(document.getElementById('trialBadge')).display")
        await S(pg, "() => { const n = document.querySelector('.cur'); const sc = document.getElementById('homeScroll'); if (n && sc) sc.scrollTop = n.offsetTop - 330; }"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '/1-mapa.png')
        # lição
        await pg.click('#btnGo'); await pg.wait_for_selector('#lesson.on', timeout=4000); await pg.wait_for_timeout(900)
        await pg.screenshot(path=OUT + '/2-licao.png')
        # errar -> robô xinga
        for _ in range(6):
            kind = await S(pg, """() => { const L = __INM.LS(); const e = L.q[L.pos]; const lang = (e.type === 'mc_en2pt' || e.type === 'tiles_en2pt') ? 'pt' : 'en';
              const ok = (e.it && e.it[lang] || []).map(x => x.toLowerCase()); const opts = [...document.querySelectorAll('#ex .opt')];
              if (opts.length) { opts.find(o => !ok.includes(o.dataset.v.toLowerCase())).click(); document.getElementById('btnCheck').click(); return 'opt'; }
              __INM.skipEx(); return 'skip'; }""")
            await pg.wait_for_timeout(700)
            if kind == 'opt': break
        await pg.wait_for_timeout(500); await pg.screenshot(path=OUT + '/3-robo-xinga.png')
        await S(pg, "() => { document.getElementById('sheet').className = 'sheet'; }")
        # fala
        await S(pg, """() => { const L = __INM.LS(); const i = L.q.findIndex(e => e.type === 'speak'); if (i >= 0) { L.pos = i; } }""")
        await S(pg, "() => __INM.skipEx()"); await pg.wait_for_timeout(100)
        found = await S(pg, """() => { const L = __INM.LS(); for (let k = 0; k < L.q.length; k++) { if (L.q[L.pos].type === 'speak') return true; __INM.skipEx(); } return false; }""")
        R['speak_found'] = found; await pg.wait_for_timeout(600)
        if found:
            mic = await pg.query_selector('#ex .mic, #ex button.micbtn, #btnMic')
            if mic: await mic.click(); await pg.wait_for_timeout(500)
            await pg.screenshot(path=OUT + '/4-fala.png')
        await S(pg, "() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); }")
        # fase especial
        await S(pg, "() => { __INM.goTab('home'); }"); await pg.wait_for_timeout(300); await S(pg, "() => __INM.startFase(0)"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + '/5-fase-especial.png')
        await S(pg, "() => __INM.goTab('liga')"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + '/6-liga.png')
        await S(pg, "() => __INM.goTab('perfil')"); await pg.wait_for_timeout(1000)
        R['pf_sub_hidden'] = await S(pg, "() => { const b = document.getElementById('btnPfSub'); return !b || b.hidden || getComputedStyle(b).display === 'none'; }")
        R['pf_del'] = await S(pg, "() => !!document.getElementById('btnPfDel')")
        await pg.screenshot(path=OUT + '/7-perfil.png')
        # sem vidas (Play: espera ou anúncio, sem assinar)
        await S(pg, "() => __INM.goTab('home')"); await pg.wait_for_timeout(300)
        await S(pg, "() => { __mock.lv.lives = 0; __mock.lv.outs = 1; __mock.lv.refill_at = new Date(Date.now() + 29*6e4 + 41000).toISOString(); __INM.applyLives(__mock.lvJson()); __INM.openHearts(false); }")
        await pg.wait_for_timeout(1300)
        R['gh_sub_display'] = await S(pg, "() => getComputedStyle(document.getElementById('btnGhSub')).display")
        R['gh_ad_display'] = await S(pg, "() => getComputedStyle(document.getElementById('btnGhAd')).display")
        await pg.screenshot(path=OUT + '/8-sem-vidas.png')
        # paywall bloqueado + exclusão de conta
        await S(pg, "() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); }")
        await S(pg, "() => __INM.goTab('perfil')"); await pg.wait_for_timeout(500)
        await pg.click('#btnPfDel'); await pg.wait_for_timeout(300); R['ask1'] = await pg.inner_text('#askTxt'); await pg.click('#askYes'); await pg.wait_for_timeout(600)
        R['ask2'] = await pg.inner_text('#askTxt'); await pg.click('#askYes'); await pg.wait_for_timeout(900)
        R['deleted'] = await S(pg, "() => !!__mock.deleted && __mock.calls.some(c => c[0] === 'delete_my_account' && c[1].p_confirm === 'EXCLUIR')")
        R['auth_shown'] = await S(pg, "() => !!document.querySelector('#auth.on, .screen.on#auth') || !document.getElementById('home').classList.contains('on')")
        await b.close()
    srv.terminate(); R['errors'] = errs
    print(json.dumps(R, ensure_ascii=False, indent=1))
asyncio.run(main())
