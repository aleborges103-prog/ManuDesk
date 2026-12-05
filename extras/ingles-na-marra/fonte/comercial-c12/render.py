# Comercial 9 "Idiomas na Marra" (base c8) — render quadro a quadro (PIL) de um intervalo de frames, direto pro ffmpeg.
# uso: python3 render.py <frame_ini> <frame_fim> <saida.mp4>   |   python3 render.py -1 0 "t1,t2,..." (quadros soltos em check/)
# Visual novo: fundo verde-azulado com "pixels" subindo (tema 8-bit, casa com a trilha chiptune), transição em blocos.
# Telas = capturas reais do 2.8 (shots/). Textos/legendas nunca usam o nome antigo do app.
import sys, math, os, json, subprocess, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import timeline as T
C8 = T.C8; SH = C8 + '/shots/'
META = json.load(open(C8 + '/capture_meta.json'))
META2 = json.load(open(C8 + '/capture_plan_meta.json'))
META3 = json.load(open(C8 + '/capture_chat_meta.json'))
META4 = json.load(open(C8 + '/capture_media_meta.json'))   # c12: telas da mídia no chat 2.9.5 (m-rec, m-blur, m-rev)   # c11: telas do chat privado 2.9.4 (k-lista, k-conversa)   # telas novas: vidas / sem vidas / planos
def ctr(b): return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
W, H, FPS = 1080, 1920, T.FPS
FB = '/workspace/work/ingles-na-marra/comercial/build/fonts/'
ANTON = FB + 'Anton-Regular.ttf'; MONT = FB + 'Montserrat.ttf'; EMOJI = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
TEAL = (8, 62, 74); TEAL2 = (14, 104, 112); OR = (255, 122, 26); YEL = (255, 222, 70); LIME = (170, 255, 90); INK = (16, 22, 30); WHITE = (255, 255, 255); RED = (235, 70, 80)
BPM = 150.0; BEAT = 60 / BPM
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
# ---------- fundo (novo: gradiente verde-azulado + pixels quadrados subindo + grade sutil) ----------
random.seed(8)
PIX = [(random.uniform(0, W), random.uniform(0, H), random.choice([14, 20, 28, 36]), random.choice([OR, YEL, LIME, (90, 220, 230)]), random.uniform(0.4, 1.3)) for _ in range(46)]
_BG = Image.new('RGB', (W, H)); _d = ImageDraw.Draw(_BG)
for y in range(H):
    k = y / H; _d.line([(0, y), (W, y)], fill=tuple(int(TEAL[i] * (1 - k) + TEAL2[i] * k) for i in range(3)))
for x in range(0, W, 60): _d.line([(x, 0), (x, H)], fill=(255, 255, 255), width=1)
for y in range(0, H, 60): _d.line([(0, y), (W, y)], fill=(255, 255, 255), width=1)
_BG = Image.blend(Image.new('RGB', (W, H)), _BG, 1.0)
_BG2 = Image.new('RGB', (W, H)); _d = ImageDraw.Draw(_BG2)
for y in range(H):
    k = y / H; _d.line([(0, y), (W, y)], fill=tuple(int(TEAL[i] * (1 - k) + TEAL2[i] * k) for i in range(3)))
_BG = Image.blend(_BG2, _BG, 0.06).convert('RGBA')
def beat_pulse(t): ph = (t % BEAT) / BEAT; return math.exp(-ph * 6)
def layer(): return Image.new('RGBA', (W, H), (0, 0, 0, 0))
def background(t):
    fr = _BG.copy(); ov = layer(); d = ImageDraw.Draw(ov); p = beat_pulse(t)
    for (x, y, s, c, sp) in PIX:
        yy = (y - t * 70 * sp) % (H + 80) - 40; ss = s * (1 + 0.25 * p)
        xx = round(x / 4) * 4; yy = round(yy / 4) * 4
        d.rectangle([xx - ss / 2, yy - ss / 2, xx + ss / 2, yy + ss / 2], fill=c + (120,))
    fr.alpha_composite(ov); return fr
# ---------- celular ----------
_shot = {}
def shot(name):
    if name not in _shot: _shot[name] = Image.open(SH + name + '.png').convert('RGBA')
    return _shot[name]
PH_S = 0.564   # 1080x2160 -> 609x1218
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
PCX, PCY = W / 2, 1035      # centro do celular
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
def flash(fr, t, t0, dur=0.15, col=(255, 255, 255)):
    if t0 <= t < t0 + dur: fr.alpha_composite(Image.new('RGBA', (W, H), col + (int(200 * (1 - (t - t0) / dur)),)))
def shake(t, t0, amp=18, dur=0.35):
    if t0 <= t < t0 + dur: k = 1 - (t - t0) / dur; return amp * k * math.sin(t * 90), amp * k * math.cos(t * 77)
    return 0, 0
def box_hl(fr, box, t, t0, scale=1.0, pad=16, col=YEL, circle=False):
    if t < t0: return
    (x0, y0), (x1, y1) = scr2frame(box[0], box[1], scale), scr2frame(box[2], box[3], scale)
    k = ease_out((t - t0) / 0.2); g = 1 + 0.03 * math.sin((t - t0) * 10); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    hw, hh = (x1 - x0) / 2 * g + pad, (y1 - y0) / 2 * g + pad
    ov = layer(); d = ImageDraw.Draw(ov); a = int(255 * k)
    if circle: d.ellipse([cx - hw, cy - hh, cx + hw, cy + hh], outline=col + (a,), width=10)
    else: d.rounded_rectangle([cx - hw, cy - hh, cx + hw, cy + hh], 26, outline=col + (a,), width=10)
    fr.alpha_composite(ov)
def tag(fl, nm):   # etiqueta de idioma (bandeira + nome)
    return caption('[e:%s] %s' % (fl, nm), 58, font='mont', stroke=7)
# ---------- cenas ----------
def sc_hook(fr, t):
    k = ease_out(t / 0.5); s = 1.10 - 0.10 * k; dx, dy = shake(t, T.HOOK_ERR, 20, 0.4)
    name = 'e-es' if t < T.HOOK_TAP else 'e-es-sel' if t < T.HOOK_ERR else 'e-es-errou'
    phone_at(fr, name, PCX + dx, PCY + dy + 60 * (1 - k), s)
    if T.HOOK_TAP - 0.05 < t < T.HOOK_ERR: x, y = scr2frame(*ctr(META['box_es_wrong']), s); tap(fr, x, y, t, T.HOOK_TAP)
    if t < T.HOOK_ERR + 0.25:
        pop(fr, caption('TEU PROFESSOR DE IDIOMAS', 96), W / 2, 165, t, 0.05, out=T.HOOK_ERR + 0.05)
        pop(fr, caption('É UM *ROBÔ* [e:🤖]', 120), W / 2, 285, t, 0.3, rot=-2, out=T.HOOK_ERR + 0.05)
    else:
        pop(fr, caption('E ELE NÃO TEM', 100), W / 2, 165, t, T.HOOK_ERR + 0.3, rot=-2)
        pop(fr, caption('*PACIÊNCIA NENHUMA* [e:🤬]', 104), W / 2, 285, t, T.HOOK_ERR + 0.5, rot=-2)
    flash(fr, t, T.HOOK_ERR, 0.12, (255, 60, 60))
def sc_picker(fr, t):
    u = t - 4.0; k = ease_out(u / 0.4)
    phone_at(fr, 'p-picker', PCX, PCY + 900 * (1 - k), 1.0, 4 * (1 - k))
    pop(fr, caption('*6 IDIOMAS* DO ZERO', 124), W / 2, 200, t, 4.1)
    pop(fr, caption('escolhe um e aguenta o robô', 50, font='mont', stroke=6), W / 2, 315, t, 4.4)
    pops = T.lang_pops(); cur = None
    for i, t0 in enumerate(pops):
        if t >= t0 - 0.05: cur = (i, t0)
    if cur:
        i, t0 = cur; box_hl(fr, META['box_langs'][T.LANG_ORDER[i]], t, t0 - 0.05, pad=10)
def sc_montage(fr, t):
    for j, (nm, s, e, l, fl, lname) in enumerate(T.MONT):
        nxt = T.MONT[j + 1][1] if j + 1 < len(T.MONT) else 15.3
        if not (s <= t < nxt): continue
        u = t - s; k = ease_out(u / 0.18); dx, dy = shake(t, e, 16, 0.3)
        name = nm + ('-sel' if t < e else '-errou')
        phone_at(fr, name, PCX + dx + (1 - k) * 700 * (1 if j % 2 == 0 else -1), PCY + dy, 1.0, (1 - k) * 6 * (1 if j % 2 == 0 else -1))
        if t < e: x, y = scr2frame(*ctr(META['w_' + nm]['box_wrong'])); tap(fr, x, y, t, s + 0.1)
        pop(fr, tag(fl, lname), W / 2, 318, t, s + 0.02)
        flash(fr, t, e, 0.1, (255, 60, 60))
    put(fr, caption('ERROU? *LEVA XINGADA* [e:🤬]', 104), W / 2, 195, 1.0, -2 + math.sin(t * 6) * 1.0)
def sc_cyr(fr, t):
    u = t - 15.3; k = ease_out(u / 0.4)
    name = 'r-ru' if t < T.RU_TAP else 'r-ru-sel' if t < T.RU_OK else 'r-ru-acertou'
    phone_at(fr, name, PCX, PCY + 900 * (1 - k), 1.0 + (0.03 * ease_out((t - T.RU_OK) / 0.3) if t >= T.RU_OK else 0))
    if t < T.RU_OK:
        pop(fr, caption('ALFABETO *NOVO* [e:🇷🇺]', 116), W / 2, 195, t, 15.45)
        pop(fr, caption('toca e escuta o som da letra [e:🔊]', 50, font='mont', stroke=6), W / 2, 310, t, 15.8)
        x, y = scr2frame(*ctr(META['box_ru_say'])); rings(fr, x, y, t, 18.2, T.RU_TAP)
        if 18.2 <= t < T.RU_TAP + 0.1: pop(fr, letter_card(), W / 2, 1390, t, 18.25, out=T.RU_TAP)
        if t >= T.RU_TAP - 0.05: x, y = scr2frame(*ctr(META['box_ru_ok'])); tap(fr, x, y, t, T.RU_TAP)
    else:
        pop(fr, caption('ACERTOU?', 110), W / 2, 175, t, T.RU_OK + 0.05)
        pop(fr, caption('*ELE DUVIDA* [e:🙄]', 116), W / 2, 295, t, T.RU_OK + 0.3, rot=-2)
        flash(fr, t, T.RU_OK, 0.1, (90, 255, 140))
def sc_lives(fr, t):
    (n1, s1, e1), (n2, s2, e2) = T.LIVES
    if t < s2: nm, s, e, j = n1, s1, e1, 0
    else: nm, s, e, j = n2, s2, e2, 1
    u = t - s; k = ease_out(u / 0.2); dx, dy = shake(t, e, 18, 0.35)
    phone_at(fr, nm + ('-sel' if t < e else '-errou'), PCX + dx - (1 - k) * 700 * (1 if j == 0 else -1), PCY + dy, 1.0)
    if t < e: x, y = scr2frame(*ctr(META['w_' + nm]['box_wrong'])); tap(fr, x, y, t, s + 0.1)
    if t >= e + 0.3: box_hl(fr, META['w_' + nm]['box_hearts'], t, e + 0.3, pad=46, col=RED, circle=True)
    if t < e2 + 0.25: pop(fr, caption('VIDAS *ACABANDO* [e:💔]', 116), W / 2, 200, t, s1 + 0.05, out=e2 + 0.05)
    else:
        pop(fr, caption('SÓ *1 VIDA* SOBRANDO', 112), W / 2, 200, t, e + 0.25, rot=-2)
    flash(fr, t, e, 0.1, (255, 60, 60))
RES_STATS = [54, 1410, 1026, 1605]   # caixas XP/acertos/sequência na captura (px), conferido no quadro de checagem
def sc_result(fr, t):
    u = t - 27.2; k = ease_out(u / 0.35)
    phone_at(fr, 'z-result', PCX, PCY + 900 * (1 - k), 1.0)
    box_hl(fr, RES_STATS, t, 28.1, pad=14)
    pop(fr, caption('*+XP* E SEQUÊNCIA [e:🔥]', 116), W / 2, 200, t, 27.3)
    pop(fr, caption('lição feita, ponto na conta', 50, font='mont', stroke=6), W / 2, 315, t, 27.6)
def sc_liga(fr, t):
    L0 = T.SCENES[7][1]; u = t - L0; k = ease_out(u / 0.35)
    if t < T.LIGA_PAN: phone_at(fr, 'g-liga', PCX - 900 * (1 - k), PCY, 1.0, -4 * (1 - k))
    else:
        v = ease_out((t - T.LIGA_PAN) / 0.35)
        phone_at(fr, 'g-liga', PCX, PCY - 200 * v, 1.0, alpha=1 - v); phone_at(fr, 'g-liga-rows', PCX, PCY + 200 * (1 - v), 1.0, alpha=v)
        box_hl(fr, META['box_liga_me2'], t, T.LIGA_PAN + 0.4, pad=12)
    pop(fr, caption('*LIGA* TODA SEMANA [e:🏆]', 116), W / 2, 200, t, L0 + 0.1)
    pop(fr, caption('sobe pro pódio ou cai de liga', 50, font='mont', stroke=6), W / 2, 315, t, L0 + 0.5)
def sc_chat(fr, t):   # c11: chat PRIVADO 2.9.4 — lista de alunos (toca no Leo) -> conversa 1:1 com ***, Denunciar e Bloquear contato
    C0 = dict((n, a) for n, a, b in T.SCENES)['chat']; u = t - C0; k = ease_out(u / 0.35)
    if t < T.CHAT_SW + 0.3:
        v = ease_in((t - T.CHAT_SW) / 0.3) if t > T.CHAT_SW else 0
        phone_at(fr, 'k-lista', PCX + 900 * (1 - k) - 900 * v, PCY, 1.0, 4 * (1 - k), alpha=1 - 0.5 * v)
        if t < T.CHAT_TAP: box_hl(fr, META3['box_row'], t, C0 + 0.8, pad=10)
        x, y = scr2frame(*ctr(META3['box_row'])); tap(fr, x, y, t, T.CHAT_TAP)
    if t >= T.CHAT_SW:
        w = ease_out((t - T.CHAT_SW) / 0.3)
        phone_at(fr, 'k-conversa', PCX + 900 * (1 - w), PCY, 1.0)
        box_hl(fr, META3['box_bad'], t, T.CHAT_BAD, pad=14)
        box_hl(fr, META3['box_acts'], t, T.CHAT_ACTS, pad=8, col=LIME)
    pop(fr, caption('CHAT *NO PRIVADO* [e:💬]', 112), W / 2, 200, t, C0 + 0.1)
    if t < T.CHAT_SW: pop(fr, caption('toca no nome do amigo', 56, font='mont', stroke=6), W / 2, 315, t, C0 + 0.5)
    elif t < T.CHAT_ACTS - 0.1: pop(fr, caption('só vocês dois, *sem palavrão*', 52, font='mont', stroke=6), W / 2, 315, t, T.CHAT_SW)
    else: pop(fr, caption('tem *Denunciar* e *Bloquear contato*', 50, font='mont', stroke=6), W / 2, 315, t, T.CHAT_ACTS - 0.1)
_stk = {}
def stk_img(sid, h):
    k = (sid, h)
    if k not in _stk: im = Image.open(T.WEB + 'stickers/%s.webp' % sid).convert('RGBA'); r = h / im.height; _stk[k] = im.resize((int(im.width * r), h), Image.LANCZOS)
    return _stk[k]
def sc_media(fr, t):   # c12: mídia no chat 2.9.5 — segura o 🎤 (áudio) -> foto chega borrada, toca pra ver -> figurinha com som
    M0 = T.M0; u = t - M0; k = ease_out(u / 0.35)
    if t < T.MED_SENT:
        phone_at(fr, 'm-rec', PCX + 900 * (1 - k), PCY, 1.0)
        x, y = scr2frame(*ctr(META4['box_mic'])); rings(fr, x, y, t, T.MED_REC + 0.2, T.MED_SENT)
        box_hl(fr, META4['box_recbar'], t, M0 + 0.6, pad=8, col=LIME)
        pop(fr, caption('MANDA *ÁUDIO* [e:🎤]', 116), W / 2, 200, t, M0 + 0.1)
        pop(fr, caption('segura o botão e fala', 56, font='mont', stroke=6), W / 2, 315, t, M0 + 0.4)
        return
    phone_at(fr, 'm-blur' if t < T.MED_REV else 'm-rev', PCX, PCY, 1.0)
    if t < T.MED_REV: flash(fr, t, T.MED_SENT, 0.12)
    else: flash(fr, t, T.MED_REV, 0.12)
    if t < T.MED_STK - 0.1:
        box_hl(fr, META4['box_photo'], t, T.MED_SENT + 0.25, pad=12)
        x, y = scr2frame(*ctr(META4['box_photo'])); tap(fr, x, y, t, T.MED_TAP)
        pop(fr, caption('FOTO E *VÍDEO* [e:📸]', 116), W / 2, 200, t, T.MED_SENT)
        pop(fr, caption('chega borrada: *toca pra ver*', 54, font='mont', stroke=6), W / 2, 315, t, T.MED_SENT + 0.2)
    else:
        box_hl(fr, META4['box_stk'], t, T.MED_STK - 0.1, pad=10, col=LIME)
        x, y = scr2frame(*ctr(META4['box_stk'])); tap(fr, x, y, t, T.MED_STK); rings(fr, x, y, t, T.MED_STK + 0.1, T.MED_STK + 1.7)
        pop(fr, caption('FIGURINHA *COM SOM* [e:🔊]', 108), W / 2, 200, t, T.MED_STK - 0.1)
        pop(fr, caption('pacote do Robô ou cria a tua', 54, font='mont', stroke=6), W / 2, 315, t, T.MED_STK + 0.1)
        if t >= T.MED_STK + 0.1:
            kk = back(clamp((t - T.MED_STK - 0.1) / 0.35)); p = beat_pulse(t)
            put(fr, stk_img('r12', 330), W - 215, 1330, kk * (1 + 0.06 * p), -8 + 4 * math.sin(t * 9))
            put(fr, emoji('🔊', 110), W - 120, 1150, kk, 10 * math.sin(t * 12))
_rob = {}
def rob(l, h=190):
    k = (l, h)
    if k not in _rob: im = shot('rob-' + l); bb = im.getbbox(); im = im.crop(bb); r = h / im.height; _rob[k] = im.resize((int(im.width * r), h), Image.LANCZOS)
    return _rob[k]
def sc_end(fr, t):
    E0 = dict((n, a) for n, a, b in T.SCENES)['end']; u = t - E0; p = beat_pulse(t)
    put(fr, icon(), W / 2, 270 - 6 * p, 0.5 * back(clamp(u / 0.4)), 3 * math.sin(t * 2.5))
    pop(fr, caption('IDIOMAS NA MARRA', 150, color=WHITE), W / 2, 560, t, E0 + 0.2, rot=-2)
    pop(fr, caption('BAIXE *GRÁTIS* [e:📲]', 128), W / 2, 730, t, E0 + 1.7, rot=1.5 + math.sin(t * 5) * 0.8)
    pop(fr, caption('*5 VIDAS* [e:❤️] ZEROU? ANÚNCIO DEVOLVE', 60, font='mont', stroke=7), W / 2, 865, t, E0 + 2.1)
    pop(fr, caption('OU *PLANO*: VIDAS INFINITAS [e:💎]', 60, font='mont', stroke=7), W / 2, 950, t, E0 + 2.4)
    for i, l in enumerate(T.LANG_ORDER):
        t0 = E0 + 0.6 + i * 0.12
        if t >= t0: put(fr, rob(l, 170), 140 + i * 160, 1140 + 8 * math.sin(t * 5 + i), back(clamp((t - t0) / 0.3)))
    if t >= E0 + 2.9: put(fr, link_card(), W / 2, 1420, back(clamp((t - E0 - 2.9) / 0.35)) * (1 + 0.02 * p))
    pop(fr, caption('BAIXA *AGORA!* [e:👆]', 92), W / 2, 1625, t, E0 + 3.5)
# ---------- cenas novas do c9 (regras reais de vidas/plano) ----------
def sc_start(fr, t):
    S0 = T.SCENES[3][1]; u = t - S0; k = ease_out(u / 0.4)
    phone_at(fr, 'h-start', PCX, PCY + 900 * (1 - k), 1.0)
    box_hl(fr, META2['box_hearts'], t, S0 + 0.9, pad=46, col=YEL, circle=True)
    pop(fr, caption('COMEÇA *DE GRAÇA*', 120), W / 2, 195, t, S0 + 0.1)
    pop(fr, caption('com *5 vidas* [e:❤️] cada erro gasta 1', 54, font='mont', stroke=6), W / 2, 315, t, S0 + 0.8)
def sc_out(fr, t):
    O0 = T.SCENES[5][1]; u = t - O0; k = ease_out(u / 0.35)
    phone_at(fr, 'h-out', PCX, PCY + 900 * (1 - k), 1.0)
    if t < T.OUT_AD:
        pop(fr, caption('PERDEU AS *5*? [e:💔]', 124), W / 2, 200, t, O0 + 0.1, out=T.OUT_AD - 0.1)
    else:
        box_hl(fr, META2['box_ad'], t, T.OUT_AD, pad=14)
        pop(fr, caption('*ANÚNCIO* DEVOLVE AS 5 [e:🎬]', 108), W / 2, 200, t, T.OUT_AD + 0.05, rot=-2)
        pop(fr, caption('ou espera o relógio [e:⏳]', 50, font='mont', stroke=6), W / 2, 315, t, T.OUT_AD + 0.4)
    if t >= T.OUT_SUB - 0.05: x, y = scr2frame(*ctr(META2['box_sub'])); tap(fr, x, y, t, T.OUT_SUB)
def sc_plan(fr, t):
    P0 = T.SCENES[6][1]; u = t - P0; k = ease_out(u / 0.35); sc = 0.9
    phone_at(fr, 'h-plans', PCX + 900 * (1 - k), PCY - 40, sc)
    pop(fr, caption('OU ASSINA O *PLANO* [e:💎]', 116), W / 2, 195, t, P0 + 0.1)
    pop(fr, caption('erra quanto quiser: *vidas infinitas*', 54, font='mont', stroke=6), W / 2, 315, t, P0 + 0.6)
    if t >= P0 + 1.3:
        b = META2['box_plans']; (x0, y0), (x1, y1) = scr2frame(b[0], b[1], sc), scr2frame(b[2], b[3], sc)
        kk = ease_out((t - P0 - 1.3) / 0.2); ov = layer(); d = ImageDraw.Draw(ov)
        d.rounded_rectangle([x0 - 10, y0 - 40 - 10, x1 + 10, y1 - 40 + 10], 26, outline=YEL + (int(255 * kk),), width=9); fr.alpha_composite(ov)
    pop(fr, caption('Mensal *R$ 19,90* • Semestral *R$ 49,90* • Anual *R$ 99,90*', 46, font='mont', stroke=6), W / 2, 1655, t, P0 + 1.5)
_lc = None
def letter_card():
    global _lc
    if _lc is None:
        c = Image.new('RGBA', (380, 230), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
        d.rounded_rectangle([8, 18, 372, 222], 40, fill=(150, 60, 0, 255)); d.rounded_rectangle([8, 8, 372, 212], 40, fill=(255, 248, 236, 255), outline=OR + (255,), width=8)
        e = emoji('🔊', 100); c.alpha_composite(e, (40, 110 - e.height // 2))
        d.text((262, 104), 'а', font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 150), fill=(43, 47, 56), anchor='mm')
        _lc = c
    return _lc
_card = None
def link_card():
    global _card
    if _card is None:
        lab = caption('ANDROID • APK GRÁTIS', 44, font='mont', stroke=0, color=(10, 80, 90), hl=(10, 80, 90))
        size = 72; f = mont(size)
        while f.getlength(T.LINK) > 860: size -= 2; f = mont(size)
        cw, ch = 960, 230; c = Image.new('RGBA', (cw + 20, ch + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
        d.rounded_rectangle([10, 22, cw + 10, ch + 22], 46, fill=(4, 40, 48, 255))
        d.rounded_rectangle([10, 10, cw + 10, ch + 10], 46, fill=(240, 255, 250, 255), outline=LIME + (255,), width=8)
        c.alpha_composite(lab, (int(10 + cw / 2 - lab.width / 2), 36))
        d.text((10 + cw / 2, 150), T.LINK, font=f, fill=(20, 30, 40), anchor='mm')
        _card = c
    return _card
SCN = {'hook': sc_hook, 'picker': sc_picker, 'montage': sc_montage, 'start': sc_start, 'lives': sc_lives, 'out': sc_out, 'plan': sc_plan, 'liga': sc_liga, 'chat': sc_chat, 'media': sc_media, 'end': sc_end}
SUBS = [(s, e, txt, WHITE) for k, s, e, txt in T.vox_spans()] + [(s, e + 0.15, txt, YEL) for k, s, e, txt in T.robo_spans()]
for a, s, txt in T.APPCLIPS:
    if txt:
        d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', T.WEB + a], capture_output=True, text=True).stdout)
        SUBS.append((s, s + d - 0.6, txt, YEL))
SUBS.sort()
def blocks(fr, t, t0):   # transição em blocos de pixel (entra e sai em 0.3 s)
    k = (t - t0 + 0.15) / 0.3
    if not 0 <= k <= 1: return
    ov = layer(); d = ImageDraw.Draw(ov); S = 120; cols = W // S + 1; rows = H // S + 1
    for i in range(cols):
        for j in range(rows):
            ph = (i + j) / (cols + rows); v = 1 - abs(2 * k - 1 - (ph - 0.5) * 0.8) * 2.2
            if v > 0:
                s = S * min(1, v); cx, cy = i * S + S / 2, j * S + S / 2
                d.rectangle([cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2], fill=(OR if (i + j) % 2 else YEL) + (255,))
    fr.alpha_composite(ov)
def frame(i):
    t = i / FPS; fr = background(t)
    for name, s, e in T.SCENES:
        if s <= t < e: SCN[name](fr, t)
    for s, e, txt, col in SUBS:
        if s <= t < e:
            im = subtitle(txt, col); a = clamp((t - s) / 0.1) * clamp((e - t) / 0.1 + 0.0001)
            put(fr, im, W / 2, 1830 - max(0, im.height - 120) / 2, 1.0, 0, a)
            break
    for name, s, e in T.SCENES[1:]:
        if name not in ('montage',): blocks(fr, t, s)
    return fr.convert('RGB')
if __name__ == '__main__':
    a, b, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    if a == -1:
        os.makedirs(C8 + '/check', exist_ok=True)
        for ts in out.split(','): frame(int(round(float(ts) * FPS))).save(C8 + '/check/f_%05.2f.png' % float(ts))
        sys.exit()
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-g', '60', out], stdin=subprocess.PIPE)
    for i in range(a, b): p.stdin.write(frame(i).tobytes())
    p.stdin.close(); p.wait(); print('ok', a, b, out)
