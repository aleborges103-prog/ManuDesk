# 2.8 "Idiomas na Marra": ícone sem "EN" no peito (globo amarelo, neutro p/ 6 idiomas). Gera app + admin (selo ADM).
import re, asyncio
from playwright.async_api import async_playwright
R='/workspace/work/ingles-na-marra'
js=open(R+'/web/app.js').read()
head=re.search(r"var ROBOT_HEAD = (.*?);\n", js, re.S).group(1); arms=re.search(r"var ROBOT_ARMS = (.*?);\n", js, re.S).group(1)
head=eval(head.replace("' +\n '","")); arms=eval(arms)
GLOBE=('<rect x="70" y="160" width="60" height="34" rx="8" fill="#1b2430"/>'
 '<g fill="none" stroke="#ffcf3d" stroke-width="2.6"><circle cx="100" cy="177" r="12"/><ellipse cx="100" cy="177" rx="5.5" ry="12"/>'
 '<line x1="88" y1="177" x2="112" y2="177"/><path d="M90 170 h20 M90 184 h20"/></g>')
svg=head+GLOBE+arms+'</g></svg>'
css=re.search(r'<style>(.*?)</style>',open(R+'/web/index.html').read(),re.S).group(1)+'.rob,.rob *{animation:none!important}'
def page(adm):
    badge=('<div style="position:absolute;right:14px;bottom:14px;width:236px;height:134px;background:#1b2430;border:9px solid #fff;border-radius:34px;display:grid;place-items:center;'
           'font:900 84px DejaVu Sans,sans-serif;color:#ffcf3d">ADM</div>') if adm else ''
    return ('<html><head><style>'+css+'</style></head><body style="margin:0"><div id=i style="position:relative;width:512px;height:512px;background:radial-gradient(circle at 50% 40%,#ffb15e,#ff7a1a 70%);display:grid;place-items:center"><div style="width:380px">'
            +svg.replace('class="rob"','class="rob smug"').replace('<svg ','<svg style="width:100%;height:auto" ')+'</div>'+badge+'</div></body></html>')
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':512,'height':512})
        await pg.set_content(page(False)); await pg.locator('#i').screenshot(path='/tmp/ic-app.png')
        await pg.set_content(page(True)); await pg.locator('#i').screenshot(path='/tmp/ic-adm.png')
        await b.close()
asyncio.run(m())
from PIL import Image
a=Image.open('/tmp/ic-app.png').convert('RGB'); d=Image.open('/tmp/ic-adm.png').convert('RGB')
for f in ['web/icon-512.png','apk/res/drawable/icon.png','playstore/assets/icon-512.png','comercial/cf/pub/icon.png']: a.save(R+'/'+f)
for f in ['web/icon-192.png','playstore/site/icon-192.png']: a.resize((192,192),Image.LANCZOS).save(R+'/'+f)
d.save(R+'/admin-apk/icon-512-admin.png'); d.resize((192,192),Image.LANCZOS).save(R+'/admin-apk/res/drawable/icon.png')
print('ok')
