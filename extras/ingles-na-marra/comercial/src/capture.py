# Captura telas REAIS do app (web/) em Chromium headless, com o Supabase 100% simulado (nenhuma chamada à nuvem).
import asyncio, json, os, re, subprocess, sys, time, base64
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; WEB = ROOT + '/web'; OUT = ROOT + '/comercial/cf/shots'; PORT = 8793
os.makedirs(OUT, exist_ok=True)
UID = '11111111-2222-3333-4444-555555555555'
NOW = time.time()
def iso(t): return time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime(t))
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
JWT = b64({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b64({'sub': UID, 'exp': int(NOW) + 86400 * 30, 'role': 'authenticated', 'aud': 'authenticated', 'email': 'joao@exemplo.com'}) + '.sig'
USER = {'id': UID, 'aud': 'authenticated', 'role': 'authenticated', 'email': 'joao@exemplo.com', 'user_metadata': {'apelido': 'joaozinho', 'first_name': 'João'}, 'app_metadata': {}, 'created_at': iso(NOW - 3600)}
SESSION = {'access_token': JWT, 'token_type': 'bearer', 'expires_in': 86400 * 30, 'expires_at': int(NOW) + 86400 * 30, 'refresh_token': 'rt', 'user': USER}
ME = {'id': UID, 'apelido': 'joaozinho', 'first_name': 'João', 'xp_total': 240, 'v1_claimed': True, 'league': 0, 'trophies': [], 'last_result': None, 'is_admin': False,
      'progress': None, 'streak': 3, 'pontos': 75, 'pontos_cfg': {'p1': 25, 'p2': 15, 'p3': 5, 'meta': 100},
      'sub': {'active': False, 'plan': None, 'expires_at': None, 'had': False, 'last_plan': None}}
LIVES = {'unlimited': False, 'lives': 5, 'max': 5, 'refill_at': None, 'outs_today': 0, 'wait_min': None, 'next_wait_min': 30, 'base_min': 30, 'step_min': 5, 'reset': 'daily', 'ads': True, 'ad_unit': '', 'ads_left': None, 'now': iso(NOW)}
ME['lives'] = LIVES  # 2.2: grátis com vidas (sem teste de 7 dias)
STORE = {'plans': [{'id': 'mensal', 'name': 'Mensal', 'months': 1, 'price': 9.90}, {'id': 'semestral', 'name': 'Semestral', 'months': 6, 'price': 49.90}, {'id': 'anual', 'name': 'Anual', 'months': 12, 'price': 89.90}],
         'pix_key': '', 'pix_name': '', 'pix_city': 'Manaus', 'whatsapp': ''}
LEAGUE = {'league': 0, 'now': iso(NOW), 'ends_at': iso(NOW + 2 * 86400 + 7 * 3600 + 1234), 'rows': [
    {'pos': 1, 'name': 'joaozinho', 'xp': 310, 'me': True}, {'pos': 2, 'name': 'Zé Bitola', 'xp': 255, 'bot': True}, {'pos': 3, 'name': 'mari.sp', 'xp': 190},
    {'pos': 4, 'name': 'Kevin do Wi-Fi', 'xp': 150, 'bot': True}, {'pos': 5, 'name': 'lucas_mao', 'xp': 120}, {'pos': 6, 'name': 'Lurdinha Bot', 'xp': 95, 'bot': True},
    {'pos': 7, 'name': 'bia.rj', 'xp': 60}, {'pos': 8, 'name': 'Marcão Volts', 'xp': 30, 'bot': True}, {'pos': 9, 'name': 'Chip Chopp', 'xp': 10, 'bot': True}]}
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS'}

async def sb_route(route):
    rq = route.request; u = rq.url
    if rq.method == 'OPTIONS': return await route.fulfill(status=204, headers=CORS)
    def js(o, st=200): return route.fulfill(status=st, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(o))
    m = re.search(r'/rest/v1/rpc/(\w+)', u)
    if m:
        fn = m.group(1)
        if fn == 'get_me': return await js(ME)
        if fn == 'get_store': return await js(STORE)
        if fn == 'get_lives': return await js(dict(LIVES, now=iso(time.time())))
        if fn == 'lose_life':
            LIVES['lives'] = max(1, LIVES['lives'] - 1); return await js(dict(LIVES, now=iso(time.time())))
        if fn == 'get_league': return await js(LEAGUE)
        if fn == 'add_xp':
            a = json.loads(rq.post_data or '{}').get('amount', 0); ME['xp_total'] += a
            return await js({'xp_total': ME['xp_total'], 'added': a, 'cap_left': 100})
        if fn == 'apelido_disponivel': return await js(True)
        return await js(None)
    if '/auth/v1/user' in u: return await js(USER)
    if '/auth/v1/' in u: return await js(SESSION)
    return await route.fulfill(status=204, headers=CORS)

INIT = """
window.__mockHeard = null; window.__mockPartial = '...'; window.__mockDelay = 500;
window.AndroidSpeech = { available: function(){ return true; },
  start: function(){ setTimeout(function(){ __sr.state('ready'); __sr.partial(window.__mockPartial); }, 100);
                     if (window.__mockDelay < 1e6) setTimeout(function(){ __sr.final(window.__mockHeard || []); }, window.__mockDelay); },
  stop: function(){}, cancel: function(){}, copy: function(t){},
  ttsAvailable: function(){ return false; }, say: function(t){ setTimeout(function(){ __tts.done(); }, 150); }, ttsStop: function(){} };
window.__rq = []; (function(){ var r = Math.random; Math.random = function(){ return window.__rq.length ? window.__rq.shift() : r(); }; })();
"""

def seed(logged):
    today = time.strftime('%Y-%-m-%-d', time.localtime(NOW)); yday = time.strftime('%Y-%-m-%-d', time.localtime(NOW - 86400))
    st = {'done': {'0.0': True}, 'xp': 240, 'streak': 3, 'lastDay': yday, 'hearts': 5, 'heartTs': int(NOW * 1000), 'mistakes': {}, 'daily': {'day': today, 'xp': 10},
          'set': {'xing': True, 'vol': 90, 'speak': True}, 'pendXp': 0, 'noSpeak': 0}
    s = "localStorage.setItem('inm_v1_migrated','x');"
    if logged:
        s += "localStorage.setItem('inm-auth', %s); localStorage.setItem('inm_v2_%s', %s);" % (json.dumps(json.dumps(SESSION)), UID, json.dumps(json.dumps(st)))
    return "if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded','1'); " + s + " }"

async def shot(pg, name, wait=0):
    if wait: await pg.wait_for_timeout(wait)
    await pg.screenshot(path=f'{OUT}/{name}.png'); print('shot', name, flush=True)

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=WEB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1); errs = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--mute-audio'])
            async def mkctx(logged):
                ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='pt-BR', timezone_id='America/Manaus')
                await ctx.add_init_script(INIT); await ctx.add_init_script(seed(logged))
                await ctx.route('https://eieuwzacnpjddmcgstzz.supabase.co/**', sb_route)
                pg = await ctx.new_page()
                pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
                pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
                return ctx, pg
            # ---- 1) cadastro (deslogado)
            ctx, pg = await mkctx(False)
            await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_selector('#authBox', state='visible', timeout=15000)
            await pg.click('#tabUp'); await pg.fill('#fName', 'João'); await pg.fill('#fNick', 'joaozinho'); await pg.fill('#fEmail', 'joao@exemplo.com'); await pg.fill('#fPass', 'senha123')
            await pg.evaluate("document.activeElement && document.activeElement.blur()")
            await shot(pg, 'a-cadastro', 300)
            await ctx.close()
            # ---- 2) logado
            ctx, pg = await mkctx(True)
            await pg.goto(f'http://localhost:{PORT}/index.html')
            await pg.wait_for_selector('#home.on', timeout=20000); await pg.wait_for_timeout(1500)
            await pg.evaluate("document.getElementById('homeSay').textContent = 'Cadastrou, é? Agora não tem volta, seu mula.'")
            await shot(pg, 'b-home', 300)
            # lição 2 da unidade 1
            await pg.click('.node[data-u="0"][data-l="1"]'); await pg.wait_for_timeout(900)
            types = await pg.evaluate("window.__INM.LS().q.map(e => e.type)"); print('types', types)
            wrong_done = speak_done = False; n = 0; seen_types = set()
            while await pg.evaluate("document.getElementById('lesson').classList.contains('on')") and n < 40 and not (wrong_done and speak_done and len(seen_types) >= 6):
                n += 1
                ex = await pg.evaluate("(() => { const L = window.__INM.LS(); const e = L.q[L.pos]; return {type:e.type, it:e.it||null, opts:e.opts||null, tiles:e.tiles||null}; })()")
                t = ex['type']
                if t not in seen_types:
                    seen_types.add(t); await shot(pg, 'x-' + t, 450)
                if not wrong_done and ex['opts']:
                    await shot(pg, 'c-licao', 400)
                    lang = 'pt' if t in ('mc_en2pt', 'tiles_en2pt') else 'en'; target = ex['it'][lang][0]
                    v = [o for o in ex['opts'] if o != target][0]
                    await pg.click(f'.opt[data-v="{v}"]'); await shot(pg, 'c-licao-sel', 150)
                    await pg.evaluate("window.__rq = [0.1, 0.1, 0.94]")
                    await pg.click('#btnCheck'); await pg.wait_for_timeout(1500)
                    say = await pg.text_content('#lessonSay'); print('insult:', say)
                    if not say.startswith('Ô João! Se burrice'):
                        await pg.evaluate("""() => { const t = 'Ô João! Se burrice desse dinheiro, tu tava rico!'; document.getElementById('lessonSay').textContent = t; document.getElementById('shSub').textContent = '“' + t + '”'; }""")
                    await shot(pg, 'd-errou', 100)
                    wrong_done = True; await pg.click('#btnNext'); await pg.wait_for_timeout(500); continue
                if t == 'speak' and not speak_done:
                    await shot(pg, 'e-fala', 500)
                    target = ex['it']['en'][0]
                    await pg.evaluate("h => { window.__mockHeard = [h]; window.__mockPartial = h + '…'; window.__mockDelay = 2e6; }", target.rstrip('?!.'))
                    await pg.click('#micBtn'); await shot(pg, 'e-fala-ouvindo', 600)
                    await pg.evaluate("h => { window.__rq = [0.1, 0.05]; __sr.final([h]); }", target.rstrip('?!.'))
                    await pg.wait_for_timeout(900)
                    print('praise:', await pg.text_content('#lessonSay'))
                    await shot(pg, 'e-fala-certo', 300)
                    speak_done = True; await pg.click('#btnNext'); await pg.wait_for_timeout(500); continue
                # responde certo e segue
                if t == 'match':
                    for bt in await pg.query_selector_all('.match .tile[data-side=en]'):
                        i = await bt.get_attribute('data-id'); await bt.click(); await pg.click(f'.match .tile[data-side=pt][data-id="{i}"]'); await pg.wait_for_timeout(80)
                elif t == 'speak':
                    await pg.evaluate("h => { window.__mockHeard = [h]; window.__mockDelay = 400; }", ex['it']['en'][0]); await pg.click('#micBtn'); await pg.wait_for_timeout(800)
                else:
                    lang = 'pt' if t in ('mc_en2pt', 'tiles_en2pt') else 'en'; target = ex['it'][lang][0]
                    if ex['opts']: await pg.click(f'.opt[data-v="{target}"]')
                    elif ex['tiles']:
                        used = set()
                        for w in re.sub(r'[?!.,]', '', target).split(' '):
                            for i, tl in enumerate(ex['tiles']):
                                if tl == w and i not in used: used.add(i); await pg.click(f'#bank .tile[data-i="{i}"]'); break
                    else: await pg.fill('#inp', target.lower().rstrip('?!.'))
                    await pg.click('#btnCheck')
                await pg.wait_for_timeout(600)
                if 'on' in (await pg.evaluate("document.getElementById('sheet').className")): await pg.click('#btnNext'); await pg.wait_for_timeout(350)
            # ---------------- FASE ESPECIAL (unidade 1) ----------------
            done = {'0.%d' % l: True for l in range(5)}
            await pg.evaluate("d => { __INM.setS('done', d); __INM.setS('hearts', 5); __INM.goTab('home'); __INM.renderHome(); }", done)
            await pg.wait_for_timeout(600)
            await pg.evaluate("() => { const n = document.querySelector('.fnode.cur') || document.querySelector('.fnode'); const sc = document.getElementById('homeScroll'); sc.scrollTop = n.offsetTop - 330; }")
            await pg.evaluate("document.getElementById('homeSay').textContent = 'Fase especial liberada. Vê se não passa vergonha, João.'")
            await shot(pg, 'i-mapa-fase', 400)
            await pg.click('.fnode.cur', force=True); await pg.wait_for_timeout(1700)
            await shot(pg, 'j-fase-intro', 200)
            async def cur():
                return await pg.evaluate("() => { const F = __INM.FS(); if (!F) return null; return {i: F.i, k: F.F.scenes[F.i] && F.F.scenes[F.i].k, sc: F.F.scenes[F.i]}; }")
            async def btn():
                await pg.wait_for_selector('#fBtn:visible:not([disabled])', timeout=6000); await pg.click('#fBtn'); await pg.wait_for_timeout(250)
            for guard in range(40):
                if await pg.evaluate("() => document.getElementById('faseEnd').classList.contains('on')"): break
                c = await cur(); sc = c['sc']; k = c['k']
                if k in ('story', 'listen', 'solve'):
                    q = sc.get('q') or sc
                    if 'opts' in q: await pg.click('#fx .opt[data-v="%s"]' % q['opts'][q['ok']].replace('"', '\\"')); await pg.wait_for_timeout(250)
                    if k == 'solve': await shot(pg, 'j-solve', 300)
                    await btn()
                elif k == 'memory':
                    await shot(pg, 'j-memoria0', 300)
                    for n_, (e, p_, *_r) in enumerate(sc['pairs']):
                        cards = await pg.query_selector_all('#mGrid .mc'); ie = ip = None
                        for idx, cd in enumerate(cards):
                            f = await cd.query_selector('.front'); cls = await f.get_attribute('class'); txt = (await f.inner_text()).strip()
                            if txt == e and 'en' in cls: ie = idx
                            if txt == p_ and 'pt' in cls: ip = idx
                        await cards[ie].click(); await cards[ip].click(); await pg.wait_for_timeout(350)
                        if n_ == 2: await shot(pg, 'j-memoria', 100)
                    await btn()
                elif k == 'scramble':
                    w = sc['word'].upper(); used = set()
                    for ci, ch in enumerate(w):
                        for t in await pg.query_selector_all('#sBank .tile'):
                            kk = await t.get_attribute('data-k'); txt = (await t.inner_text()).strip()
                            if txt == ch and kk not in used and 'ghost' not in (await t.get_attribute('class')):
                                used.add(kk); await t.click(); break
                        if ci == 3: await shot(pg, 'j-cadeado', 150)
                    await pg.wait_for_timeout(500); await shot(pg, 'j-cadeado-ok', 100)
                    await btn()
                elif k == 'build':
                    words = re.sub(r'[?!.,]', '', sc['en']).split(' '); used = set()
                    for w in words:
                        for t in await pg.query_selector_all('#bBank .tile'):
                            i = await t.get_attribute('data-i')
                            if (await t.inner_text()).strip() == w and i not in used and 'ghost' not in (await t.get_attribute('class')):
                                used.add(i); await t.click(); break
                    await pg.click('#fBtn'); await pg.wait_for_timeout(200); await btn()
                elif k == 'rush':
                    await pg.click('#fBtn'); pairs = {pp[0]: pp[1] for pp in sc['pairs']}
                    for j in range(sc['need']):
                        w = (await pg.inner_text('#rWord')).strip()
                        if j == 3: await shot(pg, 'j-corrida', 50)
                        await pg.click('#rOpts .ro[data-v="%s"]' % pairs[w]); await pg.wait_for_timeout(60)
                    await btn()
                elif k == 'speak':
                    await pg.evaluate("h => { window.__mockHeard = [h]; window.__mockDelay = 400; }", sc['en'].lower().rstrip('?!.'))
                    await pg.click('#fMic'); await pg.wait_for_timeout(900); await btn()
                else: raise Exception('cena ' + k)
            await pg.wait_for_selector('#faseEnd.on', timeout=6000); await pg.wait_for_timeout(1300)
            await shot(pg, 'j-misterio', 100)
            await pg.click('#btnFeOk'); await pg.wait_for_timeout(500)
            # corrida (fase 2) só pra captura
            await pg.evaluate("d => { __INM.setS('done', d); __INM.setS('hearts', 5); __INM.renderHome(); }", {**done, **{'1.%d' % l: True for l in range(5)}})
            await pg.evaluate("() => __INM.startFase(1)"); await pg.wait_for_timeout(300)
            for guard in range(10):
                c = await cur()
                if c['k'] == 'rush': break
                sc = c['sc']; q = sc.get('q') or sc
                if 'opts' in q: await pg.click('#fx .opt[data-v="%s"]' % q['opts'][q['ok']].replace('"', '\\"')); await pg.wait_for_timeout(200)
                await btn()
            c = await cur(); sc = c['sc']; await pg.click('#fBtn'); pairs = {pp[0]: pp[1] for pp in sc['pairs']}
            for j in range(3):
                w = (await pg.inner_text('#rWord')).strip(); await pg.click('#rOpts .ro[data-v="%s"]' % pairs[w]); await pg.wait_for_timeout(250)
            await shot(pg, 'j-corrida', 50)
            await pg.evaluate("() => { document.getElementById('btnFQuit').click(); }"); await pg.wait_for_timeout(200)
            await pg.evaluate("() => { const b = document.getElementById('askYes'); if (b) b.click(); }"); await pg.wait_for_timeout(500)
            # ---------------- LIGA + PONTOS ----------------
            await pg.evaluate("window.__INM.goTab('liga')"); await pg.wait_for_timeout(1500)
            await shot(pg, 'f-liga', 200)
            await pg.evaluate("() => { const b = document.getElementById('ligaBody'); const p = b.querySelector('.pts'); b.scrollTop = p.offsetTop - 120; }")
            await shot(pg, 'f-liga-pontos', 300)
            await pg.evaluate("window.__INM.goTab('home')"); await pg.wait_for_timeout(400)
            await pg.evaluate("window.__INM.openWeek({kind:'promo', from:0, to:1, pos:1, n:9, xp:640, medal:'ouro', pontos:25, saldo:100, meta:100})"); await pg.wait_for_timeout(1300)
            await pg.evaluate("document.getElementById('wkSay').textContent = 'Primeiro lugar, João? Tá roubando, só pode.'")
            await shot(pg, 'g-trofeu', 200)
            await pg.evaluate("() => { const r = {meta:100, meses:1, saldo:0, free_until: new Date(Date.now()+37*864e5).toISOString()}; document.getElementById('mWeek').classList.remove('on'); __INM.openGift(r); }")
            await pg.wait_for_timeout(1300)
            await shot(pg, 'k-mes-gratis', 100)
            await ctx.close(); await b.close()
    finally:
        srv.terminate()
    print('errors:', errs[:10])
asyncio.run(main())
