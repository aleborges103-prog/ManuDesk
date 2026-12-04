# 2.8: renomeado para "Idiomas na Marra". Confere UI (título, cabeçalhos, admin), manifest, sw, strings Android, site, ficha,
# e que nenhum arquivo visível ao usuário ainda diz "Inglês na Marra" (exceto as menções "o antigo Inglês na Marra").
import asyncio, subprocess, sys, time, json, re, glob
from playwright.async_api import async_playwright
ROOT='/workspace/work/ingles-na-marra'; WEB=ROOT+'/web'; OUT=ROOT+'/test'; PORT=8788; NEW='Idiomas na Marra'
MOCK=open(OUT+'/mock_supabase.js').read()
ALLOW=re.compile(r'antigo Inglês na Marra|era "Inglês na Marra"|se chamava \*\*Inglês na Marra|o Inglês na Marra agora se chama|antigo <i>Inglês na Marra')
bad=[]
for f in ['web/index.html','web/app.js','web/admin.html','web/manifest.json','apk/res/values/strings.xml','admin-apk/res/values/strings.xml',
          'apk/src/br/inglesnamarra/app/Reminder.java','admin-apk/src/br/inglesnamarra/admin/Main.java','comercial/cf/pub/comercial.js',
          'release-notes.json']+glob.glob(ROOT+'/playstore/site/*.html')+glob.glob(ROOT+'/playstore/*.md')+[ROOT+'/playstore/4-convite-whatsapp.txt']:
    p=f if f.startswith('/') else ROOT+'/'+f
    for i,l in enumerate(open(p,encoding='utf-8'),1):
        if re.search(r'Ingl[eê]s na Marra|INGLÊS NA \*?MARRA', l) and not ALLOW.search(l) and 'PROGRESS' not in p: bad.append('%s:%d %s'%(p,i,l.strip()[:90]))
assert not bad, '\n'.join(bad)
assert json.load(open(WEB+'/manifest.json'))['name']==NEW and json.load(open(WEB+'/manifest.json'))['short_name']==NEW
assert int(re.search(r"'inm-v(\d+)'", open(WEB+'/sw.js').read()).group(1))>=28  # 2.9+: o cache sobe a cada versão
assert '>Idiomas na Marra<' in open(ROOT+'/apk/res/values/strings.xml').read()
assert '>Idiomas na Marra Admin<' in open(ROOT+'/admin-apk/res/values/strings.xml').read()
m=re.search(r'\*\*Nome do app \(≤30\):\*\* (.+)', open(ROOT+'/playstore/1-ficha-da-loja.md').read()); assert m.group(1).strip()==NEW and len(NEW)<=30
assert 'package="br.inglesnamarra.app"' in open(ROOT+'/apk/AndroidManifest.xml').read()  # pacote NÃO muda
assert 'package="br.inglesnamarra.admin"' in open(ROOT+'/admin-apk/AndroidManifest.xml').read()
async def main():
    srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT)],cwd=WEB,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':400,'height':820},device_scale_factor=2,is_mobile=True)
            async def mock(route): await route.fulfill(status=200,content_type='application/javascript',body=MOCK)
            await ctx.route('**/supabase.js', mock)
            async def block(route): await route.abort()
            await ctx.route('https://**/*', block)
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:%d/index.html'%PORT); await pg.wait_for_selector('#home.on',timeout=10000)
            assert await pg.title()==NEW
            assert NEW in await pg.evaluate("() => document.querySelector('.brand .bt').textContent")
            assert NEW in await pg.evaluate("() => document.querySelector('.logo').textContent")
            await pg.screenshot(path=OUT+'/v28-1-home.png')
            await pg.goto('http://localhost:%d/admin.html'%PORT); await pg.wait_for_timeout(1200)
            assert await pg.title()=='Painel admin · '+NEW
            assert 'Aprende idiomas na marra!' in open(WEB+'/admin.html').read()
            assert not errs, errs
            await b.close()
    finally: srv.terminate()
    print('OK')
asyncio.run(main())
