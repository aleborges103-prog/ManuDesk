# Capturas da loja 1080x1920 com o nome novo: faixa com "IDIOMAS NA MARRA" + legenda, tela real do app embaixo.
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R='/workspace/work/ingles-na-marra'; RAW=R+'/playstore/screenshots-raw/'; T=R+'/test/'
B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SHOTS=[(T+'v27-1-escolher-idioma.png','1-idiomas.png','6 IDIOMAS DO ZERO','inglês, espanhol, francês, russo, japonês e chinês'),
 (R+'/comercial/c7/shots/l-ja.png','2-alfabetos.png','ALFABETO NOVO SEM SUSTO','hiragana, cirílico e pinyin com dica em português'),
 (RAW+'3-robo-xinga.png','3-robo-xinga.png','ERROU? O ROBÔ TE XINGA','em áudio, às vezes pelo teu nome'),
 (T+'v27-5-fala-frances.png','4-fala.png','FALA NO MICROFONE','e o robô confere a pronúncia'),
 (RAW+'5-fase-especial.png','5-fase-especial.png','FASES ESPECIAIS','história, mistério e minijogos (inglês)'),
 (RAW+'6-liga.png','6-liga.png','LIGAS SEMANAIS','sobe de liga e ganha troféu'),
 (RAW+'7-perfil.png','7-perfil.png','TEU PERFIL, TUA MARRA','XP, sequência, medalhas e foto'),
 (RAW+'8-sem-vidas.png','8-sem-vidas.png','GRÁTIS COM VIDAS','acabou? espera ou assiste um vídeo')]
def fit(d, text, size, maxw):
    while True:
        f=ImageFont.truetype(B,size)
        if d.textlength(text,font=f)<=maxw or size<20: return f
        size-=2
for src,out,cap,sub in SHOTS:
    W,H=1080,1920; c=Image.new('RGB',(W,H),'#ff7a1a'); d=ImageDraw.Draw(c)
    for y in range(H): d.line([(0,y),(W,y)],fill=(255,int(138-50*y/H),int(42-30*y/H)))
    f1=fit(d,'IDIOMAS NA MARRA',44,980); d.text((W/2,70),'IDIOMAS NA MARRA',font=f1,fill='#ffe08a',anchor='mm')
    f2=fit(d,cap,84,1000); d.text((W/2+4,168),cap,font=f2,fill=(120,40,0),anchor='mm'); d.text((W/2,162),cap,font=f2,fill='white',anchor='mm')
    f3=fit(d,sub,40,980); d.text((W/2,252),sub,font=f3,fill='white',anchor='mm')
    im=Image.open(src).convert('RGB'); h=1560; w=int(im.width*h/im.height)
    if w>960: w=960; h=int(im.height*w/im.width)
    im=im.resize((w,h),Image.LANCZOS); x=(W-w)//2; y=310
    sh=Image.new('L',(W,H),0); ImageDraw.Draw(sh).rounded_rectangle([x,y+14,x+w,y+h+14],44,fill=110); sh=sh.filter(ImageFilter.GaussianBlur(18))
    c.paste(Image.new('RGB',(W,H),(90,30,0)),(0,0),sh)
    m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle([0,0,w-1,h-1],44,fill=255)
    fr=Image.new('L',(w+20,h+20),0); ImageDraw.Draw(fr).rounded_rectangle([0,0,w+19,h+19],52,fill=255)
    c.paste(Image.new('RGB',(w+20,h+20),'#2b2f38'),(x-10,y-10),fr); c.paste(im,(x,y),m)
    c.save(R+'/playstore/screenshots/'+out)
print('ok')
