# Comercial do gerador do admin (1080x1920, 30 fps): base 3.3 (9 cenas: 3.2 + mídia no chat 2.9.5; 3.2 = 3.0 + chat privado 2.9.4) desenhada aqui; o final de preços vem do drawEnd (pub/comercial.js) no Chromium.
# python3 render.py <frame_ini> <frame_fim> <saida.mp4>   |   python3 render.py still <t> ...
import sys, json, math, os, subprocess, random
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
W, H, FPS = 1080, 1920, 30
B = '/workspace/work/ingles-na-marra/comercial/build'; CF = '/workspace/work/ingles-na-marra/comercial/cf'; SH = CF + '/shots'
WEB = '/workspace/work/ingles-na-marra/web'
TL = json.load(open(CF + '/timeline.json')); SC = {s['name']: s for s in TL['scenes']}; TOTAL = TL['total']
ANTON = B + '/fonts/Anton-Regular.ttf'; MONT = B + '/fonts/Montserrat.ttf'; EMOJI = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
OR = (255, 122, 26); OR2 = (217, 96, 10); INK = (43, 47, 56); YEL = (255, 214, 64); WHITE = (255, 255, 255); CREAM = (255, 248, 236)
RED = (229, 72, 77); GREEN = (61, 187, 91)

def anton(s): return ImageFont.truetype(ANTON, s)
def mont(s, w='ExtraBold'):
    f = ImageFont.truetype(MONT, s)
    try: f.set_variation_by_name(w)
    except Exception:
        f.set_variation_by_name(w.encode())
    return f
def clamp(x, a=0, b=1): return max(a, min(b, x))
def ease_out(x): x = clamp(x); return 1 - (1 - x) ** 3
def ease_in(x): x = clamp(x); return x ** 3
def ease_io(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def back(x):
    x = clamp(x); c1 = 1.70158; c3 = c1 + 1
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2

# ---------------------------------------------------------------- fundo
def make_bg():
    g = Image.new('RGB', (W, H)); d = ImageDraw.Draw(g)
    for y in range(H):
        k = y / H; d.line([(0, y), (W, y)], fill=tuple(int(OR[i] * (1 - k) + OR2[i] * k) for i in range(3)))
    glow = Image.new('L', (W, H), 0); ImageDraw.Draw(glow).ellipse([-200, 300, 900, 1300], fill=110)
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    g = Image.composite(Image.new('RGB', (W, H), (255, 170, 70)), g, glow)
    return g
BG = make_bg()
P = 160
STR = Image.new('L', (W + 2 * P, H + 2 * P), 0); sd = ImageDraw.Draw(STR)
for x in range(-H - 2 * P, W + 2 * P, P): sd.polygon([(x, 0), (x + 60, 0), (x + 60 + H + 2 * P, H + 2 * P), (x + H + 2 * P, H + 2 * P)], fill=22)
LIGHT = Image.new('RGB', (W, H), (255, 236, 200))
random.seed(3)
DOTS = [(random.uniform(0, W), random.uniform(0, H), random.uniform(10, 34), random.uniform(.2, .6), random.uniform(0, 6.28)) for _ in range(16)]
def background(T):
    off = int((T * 70) % P)
    m = STR.crop((P - off, P - off, P - off + W, P - off + H))
    im = Image.composite(LIGHT, BG, m)
    d = ImageDraw.Draw(im, 'RGBA')
    for (x, y, r, sp, ph) in DOTS:
        yy = (y - T * 60 * sp) % (H + 100) - 50; xx = x + 20 * math.sin(T * sp * 2 + ph)
        d.ellipse([xx - r, yy - r, xx + r, yy + r], fill=(255, 255, 255, 38))
    return im

# ---------------------------------------------------------------- celular
SW, SHh = 640, round(640 * 1830 / 824); BZ = 18; PW, PH = SW + 2 * BZ, SHh + 2 * BZ
def rmask(w, h, r):
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], r, fill=255); return m
SMASK = rmask(SW, SHh, 52); PMASK = rmask(PW, PH, 70)
@lru_cache(maxsize=64)
def screen(name):
    return Image.open(f'{SH}/{name}.png').convert('RGB').resize((SW, SHh), Image.LANCZOS)
FRAME = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); fd = ImageDraw.Draw(FRAME)
fd.rounded_rectangle([0, 0, PW - 1, PH - 1], 70, fill=(22, 26, 34, 255)); fd.rounded_rectangle([3, 3, PW - 4, PH - 4], 67, outline=(70, 78, 92, 255), width=3)
SHADOW = Image.new('L', (PW + 120, PH + 120), 0); ImageDraw.Draw(SHADOW).rounded_rectangle([60, 80, 60 + PW, 80 + PH], 70, fill=120)
SHADOW = SHADOW.filter(ImageFilter.GaussianBlur(28))
def phone(content):
    ph = FRAME.copy(); ph.paste(content, (BZ, BZ), SMASK)
    ImageDraw.Draw(ph).ellipse([PW // 2 - 9, BZ + 10, PW // 2 + 9, BZ + 28], fill=(10, 12, 16, 255))  # câmera
    return ph
@lru_cache(maxsize=64)
def phone_of(name): return phone(screen(name))
def content_swap(a, b, k, mode='slide'):
    if k <= 0: return screen(a)
    if k >= 1: return screen(b)
    if mode == 'fade': return Image.blend(screen(a), screen(b), k)
    e = ease_io(k); x = int(SW * e); im = Image.new('RGB', (SW, SHh))
    im.paste(screen(a), (-x, 0)); im.paste(screen(b), (SW - x, 0)); return im
PCX, PCY = W // 2, 505 + PH // 2   # posição padrão do centro do celular
def place_phone(frame, ph, cx=PCX, cy=PCY, s=1.0, rot=0.0, alpha=1.0):
    w, h = int(PW * s), int(PH * s)
    if w < 4: return
    img = ph.resize((w, h), Image.BILINEAR)
    sh = SHADOW.resize((int(SHADOW.width * s), int(SHADOW.height * s)), Image.BILINEAR)
    if rot:
        img = img.rotate(rot, Image.BILINEAR, expand=True); sh = sh.rotate(rot, Image.BILINEAR, expand=True)
    if alpha < 1:
        a = img.split()[3].point(lambda v: int(v * alpha)); img.putalpha(a); sh = sh.point(lambda v: int(v * alpha))
    frame.paste((20, 10, 0), (int(cx - sh.width / 2), int(cy - sh.height / 2 + 10)), sh)
    frame.paste(img, (int(cx - img.width / 2), int(cy - img.height / 2)), img)
def scr2frame(x, y, cx=PCX, cy=PCY, s=1.0):
    # coordenadas da captura (824x1830) -> quadro
    sx = (BZ + x * SW / 824 - PW / 2) * s + cx; sy = (BZ + y * SHh / 1830 - PH / 2) * s + cy
    return sx, sy
def tap(frame, x, y, k):
    # k: 0..1 desde o toque
    if k < 0 or k > 1: return
    d = ImageDraw.Draw(frame, 'RGBA'); r1 = 26 + 70 * ease_out(k); a = int(200 * (1 - k))
    d.ellipse([x - r1, y - r1, x + r1, y + r1], outline=(255, 255, 255, a), width=8)
    r2 = 30 * (1 - 0.3 * k); d.ellipse([x - r2, y - r2, x + r2, y + r2], fill=(255, 255, 255, int(170 * (1 - k))))

# ---------------------------------------------------------------- textos
@lru_cache(maxsize=256)
def emoji_img(ch, size):
    f = ImageFont.truetype(EMOJI, 109); im = Image.new('RGBA', (140, 140), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((70, 70), ch, font=f, embedded_color=True, anchor='mm')
    bb = im.getbbox(); im = im.crop(bb) if bb else im
    return im.resize((size, int(size * im.height / im.width)), Image.LANCZOS)
def parse(line):
    # *palavra* = destaque amarelo; [e:😱] = emoji
    toks = []
    for part in line.split(' '):
        if part.startswith('[e:'): toks.append(('emoji', part[3:-1])); continue
        hl = part.startswith('*') or part.endswith('*')
        toks.append(('hl' if hl else 'n', part.strip('*')))
    return toks
@lru_cache(maxsize=128)
def caption_img(lines, size=118, maxw=980, color=WHITE, hlc=YEL, stroke=12, font='anton'):
    lines = list(lines)
    while True:
        f = anton(size) if font == 'anton' else mont(size)
        tmp = ImageDraw.Draw(Image.new('RGB', (1, 1))); sp = tmp.textlength(' ', font=f)
        rows = []
        for ln in lines:
            toks = parse(ln); ws = []
            for kind, txt in toks:
                ws.append(size * 0.95 if kind == 'emoji' else tmp.textlength(txt, font=f))
            rows.append((toks, ws, sum(ws) + sp * (len(ws) - 1)))
        if max(r[2] for r in rows) + 2 * stroke <= maxw or size < 40: break
        size -= 4
    asc, desc = f.getmetrics(); lh = int((asc + desc) * (1.0 if font == 'anton' else 1.12))
    cw = int(max(r[2] for r in rows) + 2 * stroke + 10); chh = lh * len(rows) + 2 * stroke + 10
    im = Image.new('RGBA', (cw, chh), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i, (toks, ws, tw) in enumerate(rows):
        x = (cw - tw) / 2; y = stroke + 5 + i * lh
        for (kind, txt), w in zip(toks, ws):
            if kind == 'emoji':
                e = emoji_img(txt, int(size * 0.9)); im.alpha_composite(e, (int(x), int(y + (lh - e.height) / 2)))
            else:
                d.text((x, y), txt, font=f, fill=hlc if kind == 'hl' else color, stroke_width=stroke, stroke_fill=INK)
            x += w + sp
    return im
def put_center(frame, img, cx, cy, s=1.0, rot=0.0, alpha=1.0):
    if s <= 0.01 or alpha <= 0: return
    im = img if s == 1 else img.resize((max(1, int(img.width * s)), max(1, int(img.height * s))), Image.BILINEAR)
    if rot: im = im.rotate(rot, Image.BILINEAR, expand=True)
    if alpha < 1: im = im.copy(); im.putalpha(im.split()[3].point(lambda v: int(v * alpha)))
    frame.paste(im, (int(cx - im.width / 2), int(cy - im.height / 2)), im)
def pop(frame, img, cx, cy, u, start=0.0, end=None, rot=0.0):
    # entra com "pop" e sai com encolhida rápida
    k = (u - start) / 0.28
    if k < 0: return
    s = back(k) if k < 1 else 1.0
    if end is not None and u > end - 0.18: s *= clamp((end - u) / 0.18)
    put_center(frame, img, cx, cy, s, rot)
def lines_pop(frame, lines, cx, top, u, start=0.0, end=None, size=118, stagger=0.09, rot=-2.0, **kw):
    y = top
    for i, ln in enumerate(lines):
        img = caption_img((ln,), size, **kw)
        pop(frame, img, cx, y + img.height / 2, u, start + i * stagger, end, rot)
        y += img.height - 18
@lru_cache(maxsize=32)
def bubble_img(text, label, size=54, maxw=960, fill=WHITE, ink=INK, lab_bg=RED):
    f = mont(size, 'ExtraBold'); d0 = ImageDraw.Draw(Image.new('RGB', (1, 1)))
    words = text.split(); lines = []; cur = ''
    for w_ in words:
        t = (cur + ' ' + w_).strip()
        if d0.textlength(t, font=f) <= maxw - 90: cur = t
        else: lines.append(cur); cur = w_
    if cur: lines.append(cur)
    asc, desc = f.getmetrics(); lh = int((asc + desc) * 1.08)
    bw = int(max(d0.textlength(l, font=f) for l in lines) + 90); bh = lh * len(lines) + 70
    lf = anton(46); lw = int(d0.textlength(label, font=lf) + 44)
    im = Image.new('RGBA', (max(bw, lw + 40) + 20, bh + 70), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    ox, oy = 10, 40
    d.rounded_rectangle([ox + 6, oy + 10, ox + bw + 6, oy + bh + 10], 40, fill=(0, 0, 0, 70))
    d.rounded_rectangle([ox, oy, ox + bw, oy + bh], 40, fill=fill, outline=INK, width=6)
    d.polygon([(ox + 90, oy + bh - 3), (ox + 150, oy + bh - 3), (ox + 80, oy + bh + 40)], fill=fill)
    d.line([(ox + 90, oy + bh - 1), (ox + 80, oy + bh + 40), (ox + 150, oy + bh - 1)], fill=INK, width=6)
    for i, l in enumerate(lines):
        d.text((ox + bw / 2, oy + 40 + i * lh + lh / 2), l, font=f, fill=ink, anchor='mm')
    d.rounded_rectangle([ox + 30, 0, ox + 30 + lw, 64], 18, fill=lab_bg, outline=INK, width=5)
    d.text((ox + 30 + lw / 2, 33), label, font=lf, fill=WHITE, anchor='mm')
    return im
ICON = Image.open(WEB + '/icon-512.png').convert('RGBA')
@lru_cache(maxsize=8)
def icon(size):
    m = rmask(size, size, int(size * 0.22)); im = ICON.resize((size, size), Image.LANCZOS); im.putalpha(m); return im
def flash(frame, color, a):
    if a <= 0: return
    ov = Image.new('RGB', (W, H), color); frame.paste(Image.blend(frame, ov, clamp(a)))

# ---------------------------------------------------------------- confete
random.seed(11)
CONF = [(random.uniform(-1, 1), random.uniform(-1.6, -0.6), random.choice([YEL, WHITE, (61, 187, 91), (58, 141, 222), (229, 72, 77)]), random.uniform(0, 6)) for _ in range(70)]
def confetti(frame, k, cx, cy):
    if k < 0 or k > 2.2: return
    d = ImageDraw.Draw(frame)
    for vx, vy, c, ph in CONF:
        x = cx + vx * 900 * k; y = cy + vy * 1300 * k + 1400 * k * k
        a = ph + k * 9; r = 14
        pts = [(x + r * math.cos(a + q), y + r * 0.5 * math.sin(a + q)) for q in (0, 1.6, 3.14, 4.7)]
        d.polygon(pts, fill=c)

# ---------------------------------------------------------------- cenas (coordenadas das capturas 824x1830; caixas em capture_meta.json)
META = json.load(open(CF + '/capture_meta.json'))
def bx(b): return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2)
def phone_in(u, d=0.38):
    k = clamp(u / d); return PCY + (H - PCY + PH * 0.6) * (1 - back(k)) if k < 1 else PCY
def out_x(u, D, d=0.22): return -W * 1.1 * ease_in(clamp((u - (D - d)) / d))
def cap(f, lines, u, start, end, size=118, rot=-2.0, top=70):
    if u < start or (end is not None and u >= end): return
    lines_pop(f, lines, W / 2, top, u, start, end, size=size, rot=rot)
def highlight(f, x, y, hw, hh, u, t0, color=YEL):
    if u < t0: return
    k = clamp((u - t0) / 0.25); r = (0.6 + 0.4 * back(k)) * (1 + 0.04 * math.sin(u * 12))
    ImageDraw.Draw(f).rounded_rectangle([x - hw * r, y - hh * r, x + hw * r, y + hh * r], 26, outline=color, width=10)
def hl_box(f, b, u, t0, cx, cy, pad=10):
    x, y, hw, hh = bx(b); X, Y = scr2frame(x, y, cx, cy); s = SW / 824
    highlight(f, X, Y, hw * s + pad, hh * s + pad, u, t0)
def badge(f, text, cx, cy, u, t0, t1=None, size=110, rot=-6):
    if u < t0 or (t1 is not None and u >= t1): return
    pop(f, caption_img((text,), size), cx, cy, u, t0, t1, rot=rot)

def s_hook(f, u, D, T):
    k = clamp((u - (D - 0.25)) / 0.25)
    put_center(f, icon(460), W / 2, 1180 + math.sin(u * 5) * 10 + 1300 * ease_in(k), back(clamp((u - 0.05) / 0.4)), rot=math.sin(u * 3) * 3)
    lines_pop(f, ['IDIOMAS NA *MARRA*'], W / 2, 230 - 1200 * ease_in(k), u, 0.05, None, size=150)
    pop(f, caption_img(('o app de idiomas', 'que *te xinga!* [e:🤬]'), 96), W / 2, 1640 + 600 * ease_in(k), u, 1.0, rot=2)
def s_idiomas(f, u, D, T):
    hl = SC['idiomas']['hl']; cy = phone_in(u); cx = PCX + out_x(u, D)
    place_phone(f, phone_of('p-picker'), cx, cy)
    i = max([j for j, h in enumerate(hl) if u >= h] or [-1])
    if i >= 0:
        c = ['en', 'es', 'fr', 'ru', 'ja', 'zh'][i]; hl_box(f, META['box_langs'][c], u, hl[i], cx, cy, 6)
    cap(f, ['*6 IDIOMAS* [e:🌎]', 'PRA ESCOLHER'], u, 0.1, D, size=128)
def s_licoes(f, u, D, T):
    sc = SC['licoes']; a, b = sc['sw1'], sc['sw2']; cy = phone_in(u); cx = PCX + out_x(u, D)
    c = content_swap('l-es', 'l-ja', (u - a) / 0.25) if u < b else content_swap('l-ja', 'l-ru', (u - b) / 0.25)
    place_phone(f, phone(c), cx, cy)
    nm = 'ESPANHOL [e:🇪🇸]' if u < a + 0.12 else 'JAPONÊS [e:🇯🇵]' if u < b + 0.12 else 'RUSSO [e:🇷🇺]'
    cap(f, ['LIÇÃO *RAPIDINHA*', 'COM *ÁUDIO* [e:🎧]'], u, 0.1, D, size=120)
    put_center(f, caption_img((nm,), 84, stroke=9), W / 2, 1830, 1.0, rot=0)
def s_vidas(f, u, D, T):
    m = SC['vidas']['m']; cy = phone_in(u); cx = PCX + out_x(u, D); M_ = META['insults']['insult73']
    place_phone(f, phone_of('w1-q' if u < m + 0.6 else 'w1-sel'), cx, cy)
    hx, hy = scr2frame(762, 62, cx, cy)
    if u > 0.6:
        r = 70 + 10 * math.sin(u * 10); ImageDraw.Draw(f).ellipse([hx - r, hy - r, hx + r, hy + r], outline=YEL, width=10)
    if u >= m + 0.45: tap(f, *scr2frame(*bx(M_['box_wrong'])[:2], cx, cy), (u - m - 0.45) / 0.35)
    cap(f, ['COMEÇA *GRÁTIS* [e:🎁]', 'COM *5 VIDAS* [e:❤️]'], u, 0.1, m, size=124)
    cap(f, ['CADA ERRO', '*CUSTA 1 VIDA* [e:💔]'], u, m, D, size=128)
INS_NAME = {'insult73': 'w1', 'insult74': 'w2', 'insult75': 'w3', 'insult76': 'w4', 'insult77': 'w5'}
def s_erros(f, u, D, T):
    sub = SC['erros']['sub']; i = max(j for j, s in enumerate(sub) if u >= s['a']); s = sub[i]; v = u - s['a']; w = INS_NAME[s['k']]
    M_ = META['insults'][s['k']]; tp = s['tap'] - s['a']
    if i == 0: c = screen(w + '-sel') if v < tp + 0.05 else screen(w + '-errou')
    else:
        prev = INS_NAME[sub[i - 1]['k']]
        c = content_swap(prev + '-errou', w + '-sel', v / 0.18) if v < tp + 0.05 else screen(w + '-errou')
    shake = math.sin(u * 70) * 20 * clamp(1 - (v - tp) / 0.4) if v >= tp else 0
    place_phone(f, phone(c), PCX + shake + out_x(u, D), PCY, 1.0, rot=shake * 0.05)
    if v < tp + 0.05: tap(f, *scr2frame(*bx(M_['box_check'])[:2], PCX, PCY), (v - tp + 0.12) / 0.35)
    if v >= tp: flash(f, RED, 0.35 * clamp(1 - (v - tp) / 0.3))
    if v >= tp + 0.1:
        b = bubble_img('“' + M_['say'].strip() + '”', 'ROBÔ:', size=58)
        pop(f, b, W / 2, 50 + b.height / 2, v, tp + 0.1, None)
        hx, hy = scr2frame(740, 62, PCX, PCY)
        pop(f, caption_img(('-1 [e:💔]',), 92, stroke=9), hx - 40, hy + 150, v, tp + 0.15, None, rot=-8)
    if i == len(sub) - 1 and v >= tp + 0.4:
        pop(f, caption_img(('*0 VIDAS!* [e:😵]',), 120), W / 2, 1720, v, tp + 0.4, D - s['a'] + 0.05, rot=4)
def s_semvidas(f, u, D, T):
    sc = SC['semvidas']; ad, rf, wt = sc['ad'], sc['rf'], sc['wt']; cx = PCX + out_x(u, D); cy = PCY; O = META['out']
    name = 'h-out' if u < rf or u >= wt else 'h-refill'
    if rf <= u < rf + 0.2: c = content_swap('h-out', 'h-refill', (u - rf) / 0.2, 'fade')
    elif wt <= u < wt + 0.2: c = content_swap('h-refill', 'h-out', (u - wt) / 0.2, 'fade')
    else: c = screen(name)
    place_phone(f, phone(c), cx, cy)
    if ad <= u < rf: hl_box(f, O['box_ad'], u, ad, cx, cy, 8)
    if u >= wt: hl_box(f, O['box_clock'], u, wt, cx, cy, 14); hl_box(f, O['box_wait'], u, wt + 0.15, cx, cy, 8)
    if rf <= u < wt: confetti(f, u - rf, W / 2, 1200); flash(f, (255, 200, 210), 0.3 * clamp(1 - (u - rf) / 0.3))
    cap(f, ['ACABOU AS *VIDAS?* [e:😵]'], u, 0.1, ad, size=124)
    cap(f, ['VÊ UM *ANÚNCIO* [e:🎬]'], u, ad, rf, size=130)
    cap(f, ['*+5 VIDAS!* [e:❤️]'], u, rf, wt, size=150, rot=2)
    cap(f, ['OU *ESPERA* O TEMPO [e:⏳]'], u, wt, D, size=118)
NOTIF = None
def notif_img():
    global NOTIF
    if NOTIF is not None: return NOTIF
    w, h = 600, 210; im = Image.new('RGBA', (w + 20, h + 24), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([8, 12, w + 8, h + 12], 34, fill=(0, 0, 0, 70)); d.rounded_rectangle([0, 0, w, h], 34, fill=(250, 250, 252, 255), outline=(220, 222, 228, 255), width=2)
    im.alpha_composite(icon(44), (24, 20)); d.text((80, 42), 'Idiomas na Marra · agora', font=mont(22, 'Bold'), fill=(110, 114, 124), anchor='lm')
    rb = emoji_img('🤖', 34); im.alpha_composite(rb, (24, 72))
    d.text((66, 90), 'Ô Nina, cadê tu?', font=mont(30, 'ExtraBold'), fill=INK, anchor='lm')
    body = ['Teu espanhol tá mofando aí. Bora fazer uma', 'lição antes que eu enferruje de tédio.']
    for j, l in enumerate(body): d.text((24, 135 + j * 34), l, font=mont(23, 'SemiBold'), fill=(70, 74, 84), anchor='lm')
    NOTIF = im; return im
def s_extras(f, u, D, T):
    sc = SC['extras']; rm, nt = sc['rm'], sc['nt']; cy = phone_in(u); cx = PCX
    c = content_swap('f-perfil', 'f-rem', (u - rm) / 0.25) if u < nt else screen('f-rem')
    place_phone(f, phone(c), cx, cy)
    if 0.35 <= u < rm: hl_box(f, META['box_avatar'], u, 0.35, cx, cy, 16)
    if u >= nt:
        k = clamp((u - nt) / 0.35); ny = scr2frame(412, 40, cx, cy)[1] + 110 - 300 * (1 - back(k))
        put_center(f, notif_img(), W / 2, ny, 1.0)
    cap(f, ['*FOTO* NO PERFIL [e:📸]'], u, 0.1, rm, size=124)
    cap(f, ['*LEMBRETE* DIÁRIO [e:⏰]'], u, rm, D + 0.3, size=124)
META3 = json.load(open(CF + '/capture_chat_meta.json'))   # base 3.2: telas do chat privado (app 2.9.4): k-lista, k-conversa
def s_chat(f, u, D, T):
    sc = SC['chat']; tp, sw, bad, acts = sc['tp'], sc['sw'], sc['bad'], sc['acts']; cy = phone_in(u); cx = PCX
    c = content_swap('k-lista', 'k-conversa', (u - sw) / 0.3) if u < sw + 0.3 else screen('k-conversa')
    place_phone(f, phone(c), cx, cy)
    if 0.45 <= u < tp + 0.1: hl_box(f, META3['box_row'], u, 0.45, cx, cy, 8)
    if tp <= u < tp + 0.45:
        x, y = scr2frame((META3['box_row'][0] + META3['box_row'][2]) / 2, (META3['box_row'][1] + META3['box_row'][3]) / 2, cx, cy); tap(f, x, y, (u - tp) / 0.4)
    if u >= bad: hl_box(f, META3['box_bad'], u, bad, cx, cy, 10)
    if u >= acts: hl_box(f, META3['box_acts'], u, acts, cx, cy, 6)
    cap(f, ['*CHAT* NO', 'PRIVADO [e:💬]'], u, 0.1, acts, size=124)
    cap(f, ['SEM PALAVRÃO: TEM', '*DENUNCIAR* E *BLOQUEAR*'], u, acts, D + 0.3, size=92)
META4 = json.load(open(CF + '/capture_media_meta.json'))   # base 3.3: telas da mídia no chat (app 2.9.5): m-rec, m-blur, m-rev
STK = Image.open(WEB + '/stickers/r12.webp').convert('RGBA')
def s_midia(f, u, D, T):
    sc = SC['midia']; sent, tpv, stk = sc['sent'], sc['tpv'], sc['stk']; cy = phone_in(u); cx = PCX
    if u < sent: c = screen('m-rec')
    elif u < tpv + 0.12: c = content_swap('m-rec', 'm-blur', (u - sent) / 0.18, 'fade')
    else: c = content_swap('m-blur', 'm-rev', (u - tpv - 0.12) / 0.15, 'fade')
    place_phone(f, phone(c), cx, cy)
    if u < sent:
        hl_box(f, META4['box_recbar'], u, 0.35, cx, cy, 6)
        x, y = scr2frame(*bx(META4['box_mic'])[:2], cx, cy); k = (u * 1.6) % 1.0
        ImageDraw.Draw(f, 'RGBA').ellipse([x - 50 - 60 * k, y - 50 - 60 * k, x + 50 + 60 * k, y + 50 + 60 * k], outline=(255, 222, 70, int(230 * (1 - k))), width=8)
    elif u < stk:
        hl_box(f, META4['box_photo'], u, sent + 0.15, cx, cy, 8)
        x, y = scr2frame(*bx(META4['box_photo'])[:2], cx, cy); tap(f, x, y, (u - tpv) / 0.4)
    else:
        hl_box(f, META4['box_stk'], u, stk, cx, cy, 8)
        x, y = scr2frame(*bx(META4['box_stk'])[:2], cx, cy); tap(f, x, y, (u - stk) / 0.4)
        k = back(clamp((u - stk - 0.1) / 0.35))
        if k > 0:
            put_center(f, STK, W - 230, 1250, 1.25 * k * (1 + 0.05 * math.sin(u * 14)), rot=-8 + 5 * math.sin(u * 9))
            put_center(f, emoji_img('🔊', 110), W - 110, 1050, k, rot=10 * math.sin(u * 12))
    cap(f, ['MANDA *ÁUDIO* [e:🎤]'], u, 0.1, sent, size=124)
    cap(f, ['FOTO E *VÍDEO* [e:📸]', 'CHEGA BORRADA'], u, sent, stk, size=112)
    cap(f, ['FIGURINHA', '*COM SOM* [e:🔊]'], u, stk, D + 0.3, size=124)
FN = {'midia': s_midia, 'hook': s_hook, 'idiomas': s_idiomas, 'licoes': s_licoes, 'vidas': s_vidas, 'erros': s_erros, 'semvidas': s_semvidas, 'extras': s_extras, 'chat': s_chat}
BASE = TL['base']; NBASE = int(math.ceil(BASE * FPS - 1e-6))   # quadros 0..NBASE-1 = base; daí em diante = final (Chromium)
def frame_at(T):
    f = background(T)
    for s in TL['scenes']:
        if s['start'] <= T < s['start'] + s['dur'] or (s is TL['scenes'][-1] and T >= s['start']):
            FN[s['name']](f, T - s['start'], s['dur'], T); break
    return f
def save_bg(path, q=90): BG.save(path, quality=q)

if __name__ == '__main__':
    if sys.argv[1] == 'still':
        for t in sys.argv[2:]: frame_at(float(t)).save(f'/tmp/still_{t}.png'); print('ok', t)
        sys.exit()
    if sys.argv[1] == 'bg': save_bg(sys.argv[2]); sys.exit()
    a, b, out = int(sys.argv[1]), min(int(sys.argv[2]), NBASE), sys.argv[3]
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', str(FPS), out], stdin=subprocess.PIPE)
    for i in range(a, b): p.stdin.write(frame_at(i / FPS).tobytes())
    p.stdin.close(); p.wait(); print('done', out, b - a)
