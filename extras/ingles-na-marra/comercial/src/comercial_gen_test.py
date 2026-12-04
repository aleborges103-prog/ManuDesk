# Teste ponta a ponta do "🎬 Gerar comercial" do admin (base 3.0): Chromium headless, Supabase simulado, rede externa bloqueada.
# Uso: python3 comercial_gen_test.py <saida_sem_ext> '<json dos planos>'
# Os assets do comercial vêm de web/comercial (symlink -> comercial/cf/pub), como no admin publicado (comercial/ relativo).
import asyncio, subprocess, sys, time, json, os
from playwright.async_api import async_playwright
ROOT = '/workspace/work/ingles-na-marra'; PORT = 8812
out = sys.argv[1]
plans = json.loads(sys.argv[2]) if len(sys.argv) > 2 else [{'id': 'mensal', 'name': 'Mensal', 'months': 1, 'price': 19.9}, {'id': 'semestral', 'name': 'Semestral', 'months': 6, 'price': 49.9}, {'id': 'anual', 'name': 'Anual', 'months': 12, 'price': 99.9}]
MOCK = open(ROOT + '/test/mock_supabase.js').read()
OLD = "plans: [{ id: 'mensal', name: 'Mensal', months: 1, price: 19.9 }]"
assert OLD in MOCK; MOCK = MOCK.replace(OLD, 'plans: ' + json.dumps(plans))
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT + '/web', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    errs, ext = [], []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
            ctx = await b.new_context(viewport={'width': 420, 'height': 900}, accept_downloads=True)
            await ctx.add_init_script("window.__mockInit = function (M) { M.me.is_admin = true; };")
            async def router(route):
                u = route.request.url
                if u.startswith(f'http://localhost:{PORT}/'):
                    if u.split('?')[0].endswith('/supabase.js'): return await route.fulfill(status=200, content_type='application/javascript', body=MOCK)
                    return await route.continue_()
                ext.append(u); return await route.abort()
            await ctx.route('**/*', router)
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
            await pg.goto(f'http://localhost:{PORT}/admin.html'); await pg.wait_for_selector('#vPanel', state='visible'); await pg.wait_for_timeout(800)
            t0 = time.time(); await pg.click('#btnCom')
            await pg.wait_for_function('() => window.INM_LAST_COMERCIAL || /Não deu/.test(document.getElementById("comSt").textContent)', timeout=110000, polling=500)
            st = await pg.text_content('#comSt'); info = await pg.evaluate('() => { const r = window.INM_LAST_COMERCIAL; return r ? {type:r.type, ext:r.ext, mime:r.mime, duration:r.duration, spoken:r.spoken, plans:r.plans, size:r.blob.size, w:r.width, h:r.height} : null; }')
            print('status:', st, '| %.1fs' % (time.time() - t0)); print(json.dumps(info, ensure_ascii=False))
            assert info, st
            async with pg.expect_download() as dl: await pg.click('#btnComDl')
            d = await dl.value; path = out + '.' + info['ext']; await d.save_as(path); print('salvo', path, os.path.getsize(path))
            json.dump({'status': st, 'info': info, 'errors': errs, 'external_blocked': ext}, open(out + '.json', 'w'), ensure_ascii=False, indent=1)
            await b.close()
    finally: srv.terminate()
    print('errors', errs, 'external', ext)
asyncio.run(main())
