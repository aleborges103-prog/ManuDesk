# Gráfico de recursos 1024x500 do Play — 2.8 "Idiomas na Marra"
import re, asyncio
from playwright.async_api import async_playwright
R='/workspace/work/ingles-na-marra'
js=open(R+'/web/app.js').read()
head=eval(re.search(r"var ROBOT_HEAD = (.*?);\n", js, re.S).group(1).replace("' +\n '","")); arms=eval(re.search(r"var ROBOT_ARMS = (.*?);\n", js, re.S).group(1))
GLOBE=('<rect x="70" y="160" width="60" height="34" rx="8" fill="#1b2430"/><g fill="none" stroke="#ffcf3d" stroke-width="2.6"><circle cx="100" cy="177" r="12"/>'
 '<ellipse cx="100" cy="177" rx="5.5" ry="12"/><line x1="88" y1="177" x2="112" y2="177"/><path d="M90 170 h20 M90 184 h20"/></g>')
svg=(head+GLOBE+arms+'</g></svg>').replace('class="rob"','class="rob smug"').replace('<svg ','<svg style="width:100%;height:auto" ')
css=re.search(r'<style>(.*?)</style>',open(R+'/web/index.html').read(),re.S).group(1)+'.rob,.rob *{animation:none!important}'
html='''<html><head><style>'''+css+'''
#f{position:relative;width:1024px;height:500px;overflow:hidden;background:linear-gradient(135deg,#ff8a2a,#e0630c);font-family:"DejaVu Sans",sans-serif;color:#fff}
h1{position:absolute;left:56px;top:70px;margin:0;font-size:84px;line-height:.98;font-weight:900;text-shadow:0 5px 0 rgba(120,40,0,.35);letter-spacing:-1px}
.sub{position:absolute;left:60px;top:282px;font-size:27px;font-weight:800;line-height:1.35}
.fl{position:absolute;left:58px;top:385px;font-size:40px;letter-spacing:6px;font-family:"Noto Color Emoji"}
.ft{position:absolute;left:60px;top:442px;font-size:20px;font-weight:700;opacity:.9}
.card{position:absolute;right:46px;top:92px;width:330px;height:330px;border-radius:60px;background:radial-gradient(circle at 50% 40%,#ffb15e,#ff7a1a 70%);box-shadow:0 18px 40px rgba(90,30,0,.35);transform:rotate(-4deg);display:grid;place-items:center}
.card>div{width:250px}
.bub{position:absolute;right:24px;top:26px;background:#fff;color:#c0392b;font-weight:900;font-size:25px;padding:14px 22px;border-radius:22px;transform:rotate(3deg);box-shadow:0 8px 0 rgba(0,0,0,.15);max-width:390px;line-height:1.2}
</style></head><body style="margin:0"><div id=f>
<h1>Idiomas<br>na Marra</h1>
<div class=sub>6 idiomas do zero, em português.<br>Errou? O robô te xinga.</div>
<div class=fl>🇺🇸🇪🇸🇫🇷🇷🇺🇯🇵🇨🇳</div>
<div class=ft>Lições rápidas · Fala · Ligas · Grátis</div>
<div class=card><div>'''+svg+'''</div></div>
<div class=bub>Seis idiomas pra tu errar, seu jumento! 🤬</div>
</div></body></html>'''
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1024,'height':500})
        await pg.set_content(html); await pg.wait_for_timeout(300)
        await pg.locator('#f').screenshot(path=R+'/playstore/assets/feature-graphic-1024x500.png'); await b.close()
asyncio.run(m())
