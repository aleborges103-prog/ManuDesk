# Comercial 7 "Idiomas na Marra" — render quadro a quadro (PIL) de um intervalo de frames, direto pro ffmpeg.
# uso: python3 render.py <frame_ini> <frame_fim> <saida.mp4>     (sem áudio; build.sh junta tudo)
# Visual novo (fundo azul-noite com confete laranja/amarelo que pulsa na batida). Telas = capturas reais (shots/).
import sys, math, os, json, subprocess, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import timeline as T
C7 = T.C7; SH = C7 + '/shots/'
META = json.load(open(C7 + '/capture_meta.json'))
def ctr(b): return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
W, H, FPS = 1080, 1920, T.FPS
FB = '/workspace/work/ingles-na-marra/comercial/build/fonts/'
ANTON = FB + 'Anton-Regular.ttf'; MONT = FB + 'Montserrat.ttf'; EMOJI = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
NAVY = (22, 18, 58); NAVY2 = (44, 22, 92); OR = (255, 122, 26); YEL = (255, 214, 64); INK = (20, 20, 30); WHITE = (255, 255, 255); RED = (229, 72, 77)
BPM = 130.0; BEAT = 60 / BPM
_fc = {}
def anton(s): return _fc.setdefault(('a', s), ImageFont.truetype(ANTON, s))
def mont(s):
    k = ('m', s)
    if k not in _fc:
        f = ImageFont.truetype(MONT, s)
        try: f.set_variation_by_axes([800])
        except Exception: pass
        _fc[k] = f
    return _fc[k]
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease_out(x): x = clamp(x); return 1 - (1 - x) ** 3
def ease_in(x): x = clamp(x); return x ** 3
def back(x):
    x = clamp(x); c1 = 1.70158; c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
_em = {}
def emoji(ch, size):
    k = (ch, size)
    if k not in _em:
        f = ImageFont.truetype(EMOJI, 109); im = Image.new('RGBA', (160, 160), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((80, 80), ch, font=f, embedded_color=True, anchor='mm')
        bb = im.getbbox(); im = im.crop(bb) if bb else im
        r = size / max(im.size); _em[k] = im.resize((max(1, int(im.width * r)), max(1, int(im.height * r))), Image.LANCZOS)
    return _em[k]
# ---------- texto com contorno (tokens: *destaque*, [e:😀]) ----------
def parse(line):
    out = []; i = 0
    while i < len(line):
        if line.startswith('[e:', i):
            j = line.index(']', i); out.append(('e', line[i + 3:j])); i = j + 1
        elif line[i] == '*':
            j = line.index('*', i + 1); out.append(('h', line[i + 1:j])); i = j + 1
        else:
            j = i
            while j < len(line) and line[j] != '*' and not line.startswith('[e:', j): j += 1
            out.append(('t', line[i:j])); i = j
    return [t for t in out if t[1] != '']
_cap = {}
def caption(line, size, font='anton', color=WHITE, hl=YEL, stroke=None, maxw=1000):
    key = (line, size, font, color, hl, stroke, maxw)
    if key in _cap: return _cap[key]
    toks = parse(line)
    while True:
        f = anton(size) if font == 'anton' else mont(size); st = stroke if stroke is not None else max(4, size // 10)
        ws = [size * 0.95 if k == 'e' else f.getlength(s) for k, s in toks]
        tw = sum(ws)
        if tw + 2 * st <= maxw or size < 30: break
        size -= 3
    asc, desc = f.getmetrics(); hh = asc + desc
    im = Image.new('RGBA', (int(tw + 2 * st + 8), int(hh + 2 * st + 8)), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    x = st + 4; y = st + 4
    for (k, s), w in zip(toks, ws):
        if k == 'e':
            e = emoji(s, int(size * 0.85)); im.alpha_composite(e, (int(x + (w - e.width) / 2), int(y + (hh - e.height) / 2)))
        else:
            d.text((x, y), s, font=f, fill=hl if k == 'h' else color, stroke_width=st, stroke_fill=INK)
        x += w
    _cap[key] = im; return im
def wrap(text, f, maxw):
    words = text.split(); lines = []; cur = ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if f.getlength(t) <= maxw or not cur: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines
_sub = {}
def subtitle(text, color=WHITE):
    k = (text, color)
    if k in _sub: return _sub[k]
    size = 46
    while True:
        f = mont(size); lines = wrap(text, f, 960)
        if len(lines) <= 3 or size <= 34: break
        size -= 2
    asc, desc = f.getmetrics(); lh = asc + desc + 6; st = 5
    im = Image.new('RGBA', (1040, lh * len(lines) + 2 * st + 6), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        d.text((520, st + 3 + i * lh), l, font=f, fill=color, stroke_width=st, stroke_fill=INK, anchor='ma')
    _sub[k] = im; return im
def put(fr, im, cx, cy, scale=1.0, rot=0.0, alpha=1.0):
    if scale <= 0.01 or alpha <= 0.01: return
    if scale != 1.0: im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.BILINEAR)
    if rot: im = im.rotate(rot, resample=Image.BILINEAR, expand=True)
    if alpha < 1.0:
        a = im.getchannel('A').point(lambda v: int(v * alpha)); im = im.copy(); im.putalpha(a)
    fr.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))
def pop(fr, im, cx, cy, t, t0, dur=0.35, rot=0.0, out=None):
    if t < t0: return
    s = back((t - t0) / dur)
    a = 1.0
    if out is not None and t > out: a = clamp(1 - (t - out) / 0.2); s *= 1 + (t - out) * 0.6
    put(fr, im, cx, cy, s, rot, a)
# ---------- fundo ----------
random.seed(7)
DOTS = [(random.uniform(0, W), random.uniform(0, H), random.uniform(6, 22), random.choice([OR, YEL, (255, 150, 60), (120, 90, 255)]), random.uniform(0.3, 1.2), random.uniform(0, 6.28)) for _ in range(42)]
_BG = Image.new('RGB', (W, H)); _d = ImageDraw.Draw(_BG)
for y in range(H):
    k = y / H; _d.line([(0, y), (W, y)], fill=tuple(int(NAVY[i] * (1 - k) + NAVY2[i] * k) for i in range(3)))
_BG = _BG.convert('RGBA')
def beat_pulse(t):
    if t < T.STAMP - 0.02: return 0.0
    ph = ((t - T.STAMP) % BEAT) / BEAT; return math.exp(-ph * 6)
def layer(): return Image.new('RGBA', (W, H), (0, 0, 0, 0))
def background(t):
    fr = _BG.copy(); ov = layer(); d = ImageDraw.Draw(ov); p = beat_pulse(t)
    # raios girando atrás (bem sutis)
    cx, cy = W / 2, H * 0.42
    for i in range(12):
        a0 = t * 0.25 + i * math.pi / 6
        pts = [(cx, cy), (cx + 1600 * math.cos(a0), cy + 1600 * math.sin(a0)), (cx + 1600 * math.cos(a0 + 0.17), cy + 1600 * math.sin(a0 + 0.17))]
        d.polygon(pts, fill=(255, 255, 255, 7 + int(9 * p)))
    for (x, y, r, c, sp, ph) in DOTS:
        yy = (y - t * 60 * sp) % (H + 60) - 30; xx = x + 18 * math.sin(t * sp + ph); rr = r * (1 + 0.35 * p)
        d.ellipse([xx - rr, yy - rr, xx + rr, yy + rr], fill=c + (150,))
    fr.alpha_composite(ov); return fr
# ---------- celular ----------
_shot = {}
def shot(name):
    if name not in _shot: _shot[name] = Image.open(SH + name + '.png').convert('RGBA')
    return _shot[name]
PH_S = 0.6   # 1080x2160 -> 648x1296
def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, im.width - 1, im.height - 1], r, fill=255)
    o = im.copy(); o.putalpha(m); return o
_phone = {}
def phone(name, zoom=None):
    """tela dentro do celular; zoom=(cx,cy,z) em px da captura: aproxima mantendo o tamanho do celular"""
    key = (name, zoom and tuple(round(v, 3) for v in zoom))
    if key in _phone: return _phone[key]
    src = shot(name)
    if zoom:
        zx, zy, z = zoom; cw, ch = 1080 / z, 2160 / z
        x0 = clamp(zx - cw / 2, 0, 1080 - cw); y0 = clamp(zy - ch / 2, 0, 2160 - ch)
        src = src.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch)))
    sw, sh = int(1080 * PH_S), int(2160 * PH_S)
    scr = rounded(src.resize((sw, sh), Image.BILINEAR), 38)
    bz = 16; body = Image.new('RGBA', (sw + 2 * bz, sh + 2 * bz), (0, 0, 0, 0)); bd = ImageDraw.Draw(body)
    bd.rounded_rectangle([0, 0, body.width - 1, body.height - 1], 54, fill=(18, 18, 24, 255), outline=(70, 70, 90, 255), width=3)
    body.alpha_composite(scr, (bz, bz))
    if len(_phone) > 40: _phone.clear()
    _phone[key] = body; return body
_shadow = None
def phone_at(fr, name, cx, cy, scale=1.0, rot=0.0, zoom=None, alpha=1.0):
    global _shadow
    ph = phone(name, zoom)
    if _shadow is None:
        s = Image.new('RGBA', (ph.width + 120, ph.height + 120), (0, 0, 0, 0))
        ImageDraw.Draw(s).rounded_rectangle([60, 80, ph.width + 60, ph.height + 80], 60, fill=(0, 0, 0, 120)); _shadow = s.filter(ImageFilter.GaussianBlur(24))
    put(fr, _shadow, cx, cy, scale, rot, alpha * 0.9); put(fr, ph, cx, cy, scale, rot, alpha)
PCX, PCY = W / 2, 1060      # centro do celular
def scr2frame(x, y, scale=1.0, zoom=None):
    """ponto da captura (px 1080x2160) -> ponto no quadro"""
    if zoom:
        zx, zy, z = zoom; cw, ch = 1080 / z, 2160 / z
        x0 = clamp(zx - cw / 2, 0, 1080 - cw); y0 = clamp(zy - ch / 2, 0, 2160 - ch); x = (x - x0) * z; y = (y - y0) * z
    return PCX + (x - 540) * PH_S * scale, PCY + (y - 1080) * PH_S * scale   # PCX/PCY globais (zoom_phone troca)
def tap(fr, x, y, t, t0):
    if t < t0 or t > t0 + 0.6: return
    k = (t - t0) / 0.6; ov = layer(); d = ImageDraw.Draw(ov); r = 30 + 60 * k; a = int(220 * (1 - k))
    d.ellipse([x - r, y - r, x + r, y + r], outline=(255, 255, 255, a), width=9)
    if k < 0.5: d.ellipse([x - 28, y - 28, x + 28, y + 28], fill=(255, 255, 255, 190), outline=INK + (200,), width=4)
    fr.alpha_composite(ov)
def rings(fr, x, y, t, t0, t1):
    if t < t0 or t > t1: return
    ov = layer(); d = ImageDraw.Draw(ov)
    for i in range(3):
        k = ((t - t0) * 1.6 + i / 3) % 1.0; r = 40 + 90 * k
        d.ellipse([x - r, y - r, x + r, y + r], outline=YEL + (int(230 * (1 - k)),), width=7)
    fr.alpha_composite(ov)
_icon = None
def icon():
    global _icon
    if _icon is None: _icon = rounded(Image.open('/workspace/work/ingles-na-marra/web/icon-512.png').convert('RGBA'), 110)
    return _icon
def flash(fr, t, t0, dur=0.18):
    if t0 <= t < t0 + dur:
        a = int(255 * (1 - (t - t0) / dur)); fr.alpha_composite(Image.new('RGBA', (W, H), (255, 255, 255, a)))
def shake(t, t0, amp=18, dur=0.35):
    if t0 <= t < t0 + dur: k = 1 - (t - t0) / dur; return amp * k * math.sin(t * 90), amp * k * math.cos(t * 77)
    return 0, 0
# ---------- cenas ----------
def sc_hook(fr, t):
    k = ease_out(t / 0.45); s = 1.25 - 0.25 * k
    dx, dy = shake(t, 0.25, 22, 0.45)
    phone_at(fr, 'x-exit', PCX + dx, PCY + dy - 40 * clamp(t / 4.4), s * (1 + 0.08 * clamp(t / 4.4)), -2 + 2 * k)
    pop(fr, caption('VAI FUGIR, *É?* [e:🤨]', 150), W / 2, 230, t, 0.3, rot=-3 + math.sin(t * 5) * 1.5)
def sc_reveal(fr, t):
    # celular sai girando; "INGLÊS NA MARRA" -> risco -> carimbo "IDIOMAS NA MARRA"
    u = t - 4.4
    if u < 0.9:
        k = ease_in(u / 0.9); phone_at(fr, 'x-exit', PCX + 900 * k, PCY - 200 * k, 1.08 - 0.45 * k, -40 * k)
    if t < T.OLDNAME:   # pergunta sobe pro meio da tela enquanto o celular "foge"
        k = ease_out((t - 4.5) / 0.6); y = 230 + (840 - 230) * k
        pop(fr, caption('FUGIR PRA *ONDE?* [e:🏃]', 150), W / 2, y, t, 4.5, rot=-3 * k, out=T.OLDNAME - 0.2)
    if T.OLDNAME <= t < T.STAMP:
        im = caption('INGLÊS NA MARRA', 150, color=WHITE, hl=WHITE); pop(fr, im, W / 2, 860, t, T.OLDNAME)
        if t >= T.STRIKE:
            k = ease_out((t - T.STRIKE) / 0.22); d = ImageDraw.Draw(fr)
            r = anton(150).getlength('INGLÊS') / anton(150).getlength('INGLÊS NA MARRA'); st = 15
            w0 = (im.width - 2 * st - 8) * r; x0 = W / 2 - im.width / 2 + st + 4; y0 = 860
            d.line([(x0 - 10, y0 + 14), (x0 - 10 + (w0 + 40) * k, y0 - 14)], fill=RED + (255,), width=26)
            pop(fr, caption('[e:❌]', 120), x0 + w0 / 2, 690, t, T.STRIKE + 0.1)
    if t >= T.STAMP:
        v = t - T.STAMP; s = 1.0 + 1.6 * (1 - ease_out(v / 0.22))
        dx, dy = shake(t, T.STAMP, 26, 0.4)
        put(fr, icon(), W / 2 + dx, 560 + dy - 8 * beat_pulse(t), 0.72 * back(clamp(v / 0.35)), 4 * math.sin(t * 3))
        put(fr, caption('IDIOMAS', 230, color=YEL), W / 2 + dx, 960 + dy, s, -3)
        put(fr, caption('NA MARRA', 170), W / 2 + dx, 1160 + dy, s, -3)
        pop(fr, caption('[e:🔥] NOME NOVO, *MESMA MARRA*', 66, font='mont', stroke=7), W / 2, 1340, t, T.STAMP + 0.45)
        flash(fr, t, T.STAMP)
LANGS = [('en', '🇺🇸', 'INGLÊS'), ('es', '🇪🇸', 'ESPANHOL'), ('fr', '🇫🇷', 'FRANCÊS'), ('ru', '🇷🇺', 'RUSSO'), ('ja', '🇯🇵', 'JAPONÊS'), ('zh', '🇨🇳', 'CHINÊS')]
_rob = {}
def rob(l):
    if l not in _rob: im = shot('rob-' + l); bb = im.getbbox(); im = im.crop(bb); r = 300 / im.height; _rob[l] = im.resize((int(im.width * r), 300), Image.LANCZOS)
    return _rob[l]
def sc_six(fr, t):
    pop(fr, caption('*6 IDIOMAS* DO ZERO', 130), W / 2, 220, t, 10.05)
    pop(fr, caption('o robô troca de roupa em cada um [e:👕]', 50, font='mont', stroke=6), W / 2, 330, t, 10.5)
    for i, (l, fl, nm) in enumerate(LANGS):
        cx = 200 + (i % 3) * 340; cy = 640 + (i // 3) * 560; t0 = T.SIX_POPS[i]
        if t < t0: continue
        bob = 10 * math.sin(t * 5 + i)
        put(fr, rob(l), cx, cy + bob, back(clamp((t - t0) / 0.35)), 5 * math.sin(t * 2 + i))
        pop(fr, emoji(fl, 84), cx, cy + 210, t, t0 + 0.05)
        pop(fr, caption(nm, 64), cx, cy + 290, t, t0 + 0.1)
def sc_lesson(fr, t):
    u = t - 15.6
    if t < T.TAP_OPT:
        k = ease_out(u / 0.4); phone_at(fr, 'l-ja', PCX, PCY + 900 * (1 - k), 1.0, 3 * (1 - k))
        pop(fr, caption('ALFABETO *NOVO* [e:🇯🇵]', 120), W / 2, 200, t, 15.75)
        pop(fr, caption('hiragana • cirílico • pinyin', 52, font='mont', stroke=6), W / 2, 310, t, 16.1)
        x, y = scr2frame(*ctr(META['box_say'])); rings(fr, x, y, t, 18.45, 20.4)
        if 18.4 <= t < 20.5: pop(fr, kana_card(), W / 2, 1450, t, 18.45, out=20.3)
    elif t < T.ERROU:
        phone_at(fr, 'l-ja-sel', PCX, PCY); x, y = scr2frame(*ctr(META['box_wrong'])); tap(fr, x, y, t, T.TAP_OPT)
        put(fr, caption('ALFABETO *NOVO* [e:🇯🇵]', 120), W / 2, 200)
    else:
        v = t - T.ERROU; dx, dy = shake(t, T.ERROU, 16, 0.35)
        phone_at(fr, 'l-ja-errou', PCX + dx, PCY + dy, 1.0 + 0.04 * ease_out(v / 0.3))
        pop(fr, caption('ERROU? *LEVA XINGADA* [e:🤬]', 112), W / 2, 205, t, T.ERROU + 0.05, rot=-2)
def sc_lives(fr, t):
    u = t - 26.2
    if t < T.REFILL:
        k = ease_out(u / 0.35); phone_at(fr, 'v-sem-vidas', PCX - 900 * (1 - k), PCY, 1.0, -4 * (1 - k))
        x, y = scr2frame(*ctr(META['box_ad'])); tap(fr, x, y, t, T.TAP_AD)
    else:
        phone_at(fr, 'v-recarregou', PCX, PCY, 1.0 + 0.03 * ease_out((t - T.REFILL) / 0.3)); flash(fr, t, T.REFILL, 0.12)
        pop(fr, caption('[e:❤️] +5', 140, color=WHITE, hl=YEL), W / 2 + 300, 760, t, T.REFILL + 0.05, rot=8)
    pop(fr, caption('*VIDAS GRÁTIS* [e:🎬]', 124), W / 2, 200, t, 26.3)
    pop(fr, caption('assiste um anúncio e elas voltam na hora', 50, font='mont', stroke=6), W / 2, 310, t, 26.6)
def highlight(fr, box, t, t0, scale, pad=18, circle=False):
    if t < t0: return
    (x0, y0), (x1, y1) = scr2frame(box[0], box[1], scale), scr2frame(box[2], box[3], scale)
    k = ease_out((t - t0) / 0.3); g = 1 + 0.04 * math.sin((t - t0) * 9); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    hw, hh = (x1 - x0) / 2 * g + pad, (y1 - y0) / 2 * g + pad
    ov = layer(); d = ImageDraw.Draw(ov); a = int(255 * k)
    if circle: d.ellipse([cx - hw, cy - hh, cx + hw, cy + hh], outline=YEL + (a,), width=12)
    else: d.rounded_rectangle([cx - hw, cy - hh, cx + hw, cy + hh], 28, outline=YEL + (a,), width=12)
    fr.alpha_composite(ov)
def zoom_phone(fr, name, t, t0, box, k_in, smax):
    """celular cresce (sem cortar a tela) puxando a área 'box' pro centro"""
    u = t - t0; z = ease_out(clamp((u - 0.25) / 0.7)); sc = 1.0 + (smax - 1.0) * z
    bx, by = ctr(box); ox = (540 - bx) * PH_S * (sc - 1.0); oy = (1080 - by) * PH_S * (sc - 1.0) * 0.6
    global PCX, PCY
    old = (PCX, PCY); PCX, PCY = W / 2 + ox + 900 * (1 - k_in) * 0, 1060 + oy + 700 * (1 - k_in)
    phone_at(fr, name, PCX, PCY, sc); highlight(fr, box, t, t0 + 0.6, sc, circle=(name == 'f-perfil-foto'))
    PCX, PCY = old
def sc_photo(fr, t):
    u = t - 30.6; zoom_phone(fr, 'f-perfil-foto', t, 30.6, META['box_ava'], ease_out(u / 0.3), 1.0)
    pop(fr, caption('TUA *FOTO* NO PERFIL [e:📸]', 116), W / 2, 205, t, 30.7)
def sc_remind(fr, t):
    u = t - 32.5; zoom_phone(fr, 'c-config-rem', t, 32.5, META['box_rem'], ease_out(u / 0.3), 1.08)
    pop(fr, caption('LEMBRETE *TODO DIA* [e:⏰]', 116), W / 2, 205, t, 32.6)
    pop(fr, caption('na hora que tu escolher', 52, font='mont', stroke=6), W / 2, 315, t, 32.9)
def sc_end(fr, t):
    u = t - 35.6; p = beat_pulse(t)
    put(fr, icon(), W / 2, 330 - 6 * p, 0.62 * back(clamp(u / 0.4)), 3 * math.sin(t * 2.5))
    pop(fr, caption('IDIOMAS', 210, color=YEL), W / 2, 700, t, 35.75, rot=-3)
    pop(fr, caption('NA MARRA', 150), W / 2, 880, t, 35.85, rot=-3)
    pop(fr, caption('[e:🎁] *GRÁTIS!*', 150), W / 2, 1055, t, 37.3, rot=3 + math.sin(t * 5) * 1.5)
    if t >= 36.3:
        fl = ' '.join('[e:%s]' % f for _, f, _ in LANGS); pop(fr, caption(fl, 80), W / 2, 1215, t, 36.3)
    if t >= 38.0:
        v = t - 38.0; card = link_card(); put(fr, card, W / 2, 1410, back(clamp(v / 0.35)) * (1 + 0.02 * p))
    pop(fr, caption('BAIXA *AGORA!* [e:👆]', 96), W / 2, 1615, t, 38.6)
_kc = None
def kana_card():
    global _kc
    if _kc is None:
        c = Image.new('RGBA', (430, 250), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
        d.rounded_rectangle([8, 18, 422, 242], 44, fill=(150, 60, 0, 255)); d.rounded_rectangle([8, 8, 422, 232], 44, fill=(255, 248, 236, 255), outline=OR + (255,), width=8)
        e = emoji('🔊', 110); c.alpha_composite(e, (50, 120 - e.height // 2))
        d.text((295, 118), 'あ', font=ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-microhei.ttc', 170), fill=(43, 47, 56), anchor='mm')
        _kc = c
    return _kc
_card = None
def link_card():
    global _card
    if _card is None:
        lab = caption('ANDROID • APK GRÁTIS', 44, font='mont', stroke=0, color=(120, 70, 20), hl=(120, 70, 20))
        f = mont(70); tw = f.getlength(T.LINK); size = 70
        while tw > 860: size -= 2; f = mont(size); tw = f.getlength(T.LINK)
        cw, ch = 960, 230; c = Image.new('RGBA', (cw + 20, ch + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
        d.rounded_rectangle([10, 22, cw + 10, ch + 22], 46, fill=(150, 60, 0, 255))
        d.rounded_rectangle([10, 10, cw + 10, ch + 10], 46, fill=(255, 248, 236, 255), outline=OR + (255,), width=8)
        c.alpha_composite(lab, (int(10 + cw / 2 - lab.width / 2), 36))
        d.text((10 + cw / 2, 150), T.LINK, font=f, fill=(43, 47, 56), anchor='mm')
        _card = c
    return _card
SCN = {'hook': sc_hook, 'reveal': sc_reveal, 'six': sc_six, 'lesson': sc_lesson, 'lives': sc_lives, 'photo': sc_photo, 'remind': sc_remind, 'end': sc_end}
SUBS = [(s, e, txt, WHITE) for k, s, e, txt in T.vox_spans()]
for a, s, txt in T.APPCLIPS:
    if txt:
        import subprocess as _sp
        d = float(_sp.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', T.WEB + a], capture_output=True, text=True).stdout)
        SUBS.append((s, s + d - 0.25, '🤖 ' + txt, YEL))
def frame(i):
    t = i / FPS; fr = background(t)
    for name, s, e in T.SCENES:
        if s <= t < e: SCN[name](fr, t)
    # legenda (narração branca / robô amarelo); robô some da legenda quando a própria tela já mostra a fala
    for s, e, txt, col in SUBS:
        if s <= t < e:
            im = subtitle(txt.replace('🤖 ', ''), col); a = clamp((t - s) / 0.12) * clamp((e - t) / 0.12 + 0.0001)
            put(fr, im, W / 2, 1830 - max(0, im.height - 120) / 2, 1.0, 0, a)
            break
    # vinheta de transição: varrida laranja em cada troca de cena
    for name, s, e in T.SCENES[1:]:
        if abs(t - s) < 0.16 and name not in ('reveal',):
            k = (t - s + 0.16) / 0.32; x = -W + 2 * W * k; d = ImageDraw.Draw(fr)
            d.polygon([(x - 200, 0), (x + W * 0.5, 0), (x + W * 0.5 - 300, H), (x - 500, H)], fill=OR + (235,))
    return fr.convert('RGB')
if __name__ == '__main__':
    a, b, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    if a == -1:   # quadros soltos pra conferir: render.py -1 0 "t1,t2,..." -> check/f_<t>.png
        os.makedirs(C7 + '/check', exist_ok=True)
        for ts in out.split(','):
            frame(int(round(float(ts) * FPS))).save(C7 + '/check/f_%05.2f.png' % float(ts))
        sys.exit()
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-g', '60', out], stdin=subprocess.PIPE)
    for i in range(a, b): p.stdin.write(frame(i).tobytes())
    p.stdin.close(); p.wait(); print('ok', a, b, out)
