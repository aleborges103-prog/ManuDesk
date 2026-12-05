# 2.9.5: pacote de figurinhas "Robô Xingador" — arte ORIGINAL feita aqui (só o robô do próprio app + desenho vetorial simples),
# sons originais: voz sintetizada (edge-tts, mesma voz do robô do app) com efeito robô, ou bipes sintetizados no ffmpeg.
# Saída: web/stickers/rNN.webp (256 px, fundo transparente, contorno branco) e rNN.mp3 (só as com som) + web/stickers/pack.json
# Uso: python3 stickers/gen_stickers.py [svg|png|snd|all]
import asyncio, json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'web', 'stickers'); GEN = os.path.join(ROOT, 'gen', 'stickers')
os.makedirs(OUT, exist_ok=True); os.makedirs(GEN, exist_ok=True)
D = '#2b3440'  # traço
ROBOT_FX = ("asetrate=24000*0.92,aresample=24000,atempo=1.087,flanger=delay=1.5:depth=1.5:regen=20:width=60:speed=0.6,"
            "acrusher=bits=8:mix=0.18:mode=log:aa=1,loudnorm=I=-14:TP=-1.5:LRA=11")

def eyes(kind):
    if kind == 'red': return '<circle cx="77" cy="86" r="11" fill="#ff2e2e"/><circle cx="123" cy="86" r="11" fill="#ff2e2e"/>'
    if kind == 'star':
        st = lambda x: '<path transform="translate(%d 86)" d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4 Z" fill="#ffcf3d"/>' % x
        return st(77) + st(123)
    if kind == 'heart':
        hz = lambda x: '<path transform="translate(%d 84)" d="M0 12 C-16 0 -12 -12 -5 -12 C-2 -12 0 -9 0 -7 C0 -9 2 -12 5 -12 C12 -12 16 0 0 12 Z" fill="#ff4f7b"/>' % x
        return hz(77) + hz(123)
    if kind == 'x':
        xx = lambda x: '<path d="M%d 78 l16 16 M%d 78 l-16 16" stroke="#5ef2ff" stroke-width="5" stroke-linecap="round"/>' % (x - 8, x + 8)
        return xx(77) + xx(123)
    if kind == 'closed': return '<path d="M66 88 q11 6 22 0 M112 88 q11 6 22 0" stroke="#5ef2ff" stroke-width="5" fill="none" stroke-linecap="round"/>'
    if kind == 'happy': return '<path d="M66 90 q11 -12 22 0 M112 90 q11 -12 22 0" stroke="#5ef2ff" stroke-width="5" fill="none" stroke-linecap="round"/>'
    if kind == 'confused': return '<circle cx="77" cy="86" r="12" fill="#5ef2ff"/><circle cx="123" cy="88" r="6" fill="#5ef2ff"/>'
    return '<circle cx="77" cy="86" r="11" fill="#5ef2ff"/><circle cx="123" cy="86" r="11" fill="#5ef2ff"/>'

def mouth(kind):
    if kind == 'smile': return '<path d="M76 120 q24 18 48 0" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/>' % D
    if kind == 'open': return '<ellipse cx="100" cy="125" rx="13" ry="10" fill="%s"/>' % D
    if kind == 'frown': return '<path d="M78 132 q22 -14 44 0" fill="none" stroke="%s" stroke-width="7" stroke-linecap="round"/>' % D
    if kind == 'laugh': return '<path d="M72 115 h56 q-3 22 -28 22 q-25 0 -28 -22 z" fill="%s"/><path d="M88 131 q12 -8 24 0 q-12 6 -24 0z" fill="#ff7a8a"/>' % D
    if kind == 'smirk': return '<path d="M78 124 q22 6 42 -8" fill="none" stroke="%s" stroke-width="6" stroke-linecap="round"/>' % D
    if kind == 'yell': return '<rect x="74" y="114" width="52" height="20" rx="6" fill="%s"/><path d="M85 115v18M95 115v18M105 115v18M115 115v18" stroke="#9db0c4" stroke-width="3"/>' % D
    if kind == 'zz': return '<path d="M86 124 h28" stroke="%s" stroke-width="6" stroke-linecap="round"/>' % D
    return '<rect x="74" y="118" width="52" height="13" rx="4" fill="%s"/><path d="M85 119v11M95 119v11M105 119v11M115 119v11" stroke="#9db0c4" stroke-width="3"/>' % D

def brows(kind):
    if kind == 'angry': return ('<rect x="62" y="64" width="30" height="6" rx="3" fill="#ffcf3d" transform="rotate(16 77 67)"/>'
                                '<rect x="108" y="64" width="30" height="6" rx="3" fill="#ffcf3d" transform="rotate(-16 123 67)"/>')
    if kind == 'up': return ('<rect x="62" y="62" width="30" height="6" rx="3" fill="#ffcf3d" transform="rotate(-10 77 65)"/>'
                             '<rect x="108" y="62" width="30" height="6" rx="3" fill="#ffcf3d" transform="rotate(10 123 65)"/>')
    if kind == 'sad': return ('<rect x="62" y="66" width="30" height="6" rx="3" fill="#ffcf3d" transform="rotate(-18 77 69)"/>'
                              '<rect x="108" y="66" width="30" height="6" rx="3" fill="#ffcf3d" transform="rotate(18 123 69)"/>')
    if kind == 'none': return ''
    return '<rect x="62" y="64" width="30" height="6" rx="3" fill="#ffcf3d"/><rect x="108" y="64" width="30" height="6" rx="3" fill="#ffcf3d"/>'

def robot(e='normal', m='grill', b='flat', arms='down', bulb='#ffcf3d', chest=''):
    s = ('<line x1="100" y1="44" x2="100" y2="20" stroke="%s" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="15" r="8" fill="%s" stroke="%s" stroke-width="4"/>' % (D, bulb, D) +
         '<rect x="24" y="72" width="16" height="34" rx="6" fill="#ff7a1a" stroke="%s" stroke-width="4"/><rect x="160" y="72" width="16" height="34" rx="6" fill="#ff7a1a" stroke="%s" stroke-width="4"/>' % (D, D) +
         '<rect x="86" y="140" width="28" height="10" fill="#6c7a8a" stroke="%s" stroke-width="4"/>' % D +
         '<rect x="52" y="148" width="96" height="66" rx="18" fill="#ff7a1a" stroke="%s" stroke-width="5"/>' % D +
         '<circle cx="100" cy="180" r="15" fill="#2667a8" stroke="%s" stroke-width="3"/><path d="M85 180 h30 M100 165 q-10 15 0 30 q10 -15 0 -30" stroke="#9fd0ff" stroke-width="2.5" fill="none"/>' % D +
         chest)
    if arms == 'down':
        s += '<rect x="30" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="%s" stroke-width="4"/><rect x="150" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="%s" stroke-width="4"/>' % (D, D)
    elif arms == 'wave':
        s += '<rect x="30" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="%s" stroke-width="4"/>' % D
        s += '<rect x="150" y="112" width="20" height="48" rx="10" fill="#9db0c4" stroke="%s" stroke-width="4" transform="rotate(28 160 160)"/>' % D
        s += '<circle cx="186" cy="108" r="13" fill="#9db0c4" stroke="%s" stroke-width="4"/>' % D
    elif arms == 'up':
        s += '<rect x="22" y="112" width="20" height="48" rx="10" fill="#9db0c4" stroke="%s" stroke-width="4" transform="rotate(-30 40 160)"/>' % D
        s += '<rect x="158" y="112" width="20" height="48" rx="10" fill="#9db0c4" stroke="%s" stroke-width="4" transform="rotate(30 160 160)"/>' % D
    s += ('<rect x="36" y="42" width="128" height="98" rx="28" fill="#9db0c4" stroke="%s" stroke-width="5"/>' % D +
          '<rect x="48" y="58" width="104" height="54" rx="18" fill="#1b2430"/>' + eyes(e) + brows(b) + mouth(m))
    return s

# props desenhados por cima (coordenadas do robô 200x230)
P = {
 'steam': '<g fill="#e3e8ee" stroke="%s" stroke-width="3"><path d="M30 46c-10-6-5-17 2-19 1-10 15-11 17-2 9 0 11 11 4 15z"/><path d="M160 40c-7-7-1-17 6-17 2-9 15-9 16 0 9 1 9 12 1 15z"/></g>' % D,
 'sparkle': '<g fill="#ffcf3d" stroke="%s" stroke-width="3"><path d="M22 40 l5 12 12 5 -12 5 -5 12 -5 -12 -12 -5 12 -5z"/><path d="M178 26 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z"/><path d="M182 150 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z"/></g>' % D,
 'book': '<g transform="translate(58 168)"><path d="M0 8 q42 -14 42 0 v44 q-42 -14 -42 0z" fill="#fff" stroke="%s" stroke-width="4"/><path d="M84 8 q-42 -14 -42 0 v44 q42 -14 42 0z" fill="#fff" stroke="%s" stroke-width="4"/><path d="M8 18 h26 M8 28 h26 M50 18 h26 M50 28 h26" stroke="#9db0c4" stroke-width="3"/></g>' % (D, D),
 'flame': '<path d="M168 230 c-30 0 -40 -24 -30 -46 c6 12 12 14 14 8 c-4 -22 10 -40 26 -48 c-4 16 6 26 12 34 c10 14 8 52 -22 52z" fill="#ff7a1a" stroke="%s" stroke-width="4"/><path d="M168 224 c-14 0 -18 -12 -12 -22 c4 6 8 6 8 2 c0 -10 6 -16 12 -20 c0 10 8 16 8 24 c0 10 -6 16 -16 16z" fill="#ffcf3d"/>' % D,
 'hearts0': ''.join('<path transform="translate(%d 16)" d="M0 12 C-16 0 -12 -12 -5 -12 C-2 -12 0 -9 0 -7 C0 -9 2 -12 5 -12 C12 -12 16 0 0 12 Z" fill="#fff" stroke="#c9d2dc" stroke-width="3"/>' % x for x in (46, 154)),
 'zzz': '<g font-family="DejaVu Sans, Arial" font-weight="900" fill="#2667a8" stroke="#fff" stroke-width="2" paint-order="stroke"><text x="150" y="40" font-size="30">Z</text><text x="172" y="20" font-size="22">z</text><text x="186" y="6" font-size="16">z</text></g>',
 'tears': '<path d="M50 96 q-8 14 0 18 q8 -4 0 -18z M150 96 q-8 14 0 18 q8 -4 0 -18z" fill="#5ec8ff" stroke="%s" stroke-width="2.5"/>' % D,
 'mic': '<g transform="translate(150 150) rotate(20)"><rect x="-10" y="-30" width="20" height="34" rx="10" fill="#1b2430" stroke="%s" stroke-width="3"/><rect x="-4" y="4" width="8" height="30" fill="#6c7a8a" stroke="%s" stroke-width="3"/></g>' % (D, D),
 'lupa': '<g transform="translate(168 176) rotate(-30)"><circle r="20" fill="#cfefff" fill-opacity=".7" stroke="%s" stroke-width="6"/><rect x="-5" y="20" width="10" height="34" rx="4" fill="#8a5a1a" stroke="%s" stroke-width="3"/></g>' % (D, D),
 'check': '<circle cx="170" cy="170" r="26" fill="#2fbf5b" stroke="%s" stroke-width="4"/><path d="M157 170 l9 9 l17 -19" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' % D,
 'trophy': '<g transform="translate(150 150)"><path d="M10 0 h40 v18 q0 22 -20 24 q-20 -2 -20 -24z" fill="#ffcf3d" stroke="%s" stroke-width="4"/><rect x="24" y="42" width="12" height="12" fill="#ffcf3d" stroke="%s" stroke-width="3"/><rect x="14" y="54" width="32" height="10" rx="3" fill="#c47f00" stroke="%s" stroke-width="3"/><path d="M30 8 l8 8 -8 10 -8 -10z" fill="#7fe3ff" stroke="%s" stroke-width="2"/></g>' % (D, D, D, D),
 'qmarks': '<g font-family="DejaVu Sans, Arial" font-weight="900" fill="#6a3fc4" stroke="#fff" stroke-width="3" paint-order="stroke"><text x="2" y="58" font-size="40">?</text><text x="168" y="48" font-size="34">?</text></g>',
 'heartbig': '<path transform="translate(172 176) scale(1.6)" d="M0 12 C-16 0 -12 -12 -5 -12 C-2 -12 0 -9 0 -7 C0 -9 2 -12 5 -12 C12 -12 16 0 0 12 Z" fill="#ff4f7b" stroke="%s" stroke-width="2.5"/>' % D,
 'fones': '<path d="M30 92 q0 -84 70 -84 q70 0 70 84" fill="none" stroke="%s" stroke-width="8"/><rect x="14" y="74" width="24" height="40" rx="9" fill="#e8344e" stroke="%s" stroke-width="4"/><rect x="162" y="74" width="24" height="40" rx="9" fill="#e8344e" stroke="%s" stroke-width="4"/>' % (D, D, D),
}

def bubble(txt, x=118, y=4, w=118, color='#fff'):
    return ('<g><rect x="%d" y="%d" width="%d" height="40" rx="16" fill="%s" stroke="%s" stroke-width="4"/><path d="M%d %d l-8 16 l18 -10" fill="%s" stroke="%s" stroke-width="4" stroke-linejoin="round"/>'
            '<rect x="%d" y="%d" width="22" height="8" fill="%s"/>'
            '<text x="%d" y="%d" text-anchor="middle" font-family="DejaVu Sans, Arial" font-weight="900" font-size="20" fill="%s">%s</text></g>'
            % (x, y, w, color, D, x + 18, y + 38, color, D, x + 12, y + 33, color, x + w / 2, y + 27, D, txt))

# id, legenda, (robot kwargs), props por cima, bolha, som
S = [
 ('r01', 'ERROU!', dict(e='red', m='yell', b='angry'), ['steam'], None, ('tts', 'Errou! Errou feio, hein!')),
 ('r02', 'ACERTEI!', dict(e='star', m='smile', b='up', arms='up', bulb='#7dff8a'), ['sparkle'], None, ('synth', 'fanfare')),
 ('r03', 'BORA ESTUDAR?', dict(e='normal', m='smile', b='up'), ['book'], None, None),
 ('r04', '', dict(e='happy', m='smile', b='up', arms='wave'), [], ('Hello!', 4, 2, 112), ('tts_en', 'Hello! Hello, my friend!')),
 ('r05', '', dict(e='happy', m='open', b='up', arms='wave'), [], ('¡Hola!', 4, 2, 112), None),
 ('r06', '', dict(e='happy', m='smile', b='up', arms='wave'), [], ('Bonjour!', 0, 2, 132), None),
 ('r07', 'OFENSIVA ON', dict(e='star', m='smile', b='angry'), ['flame'], None, None),
 ('r08', 'SEM VIDAS', dict(e='x', m='frown', b='sad'), ['hearts0'], None, ('synth', 'sad')),
 ('r09', '5 MINUTINHOS...', dict(e='closed', m='zz', b='flat', bulb='#6c7a8a'), ['zzz'], None, None),
 ('r10', 'THANK YOU!', dict(e='heart', m='smile', b='up'), ['heartbig'], None, None),
 ('r11', 'KKKKKKK', dict(e='happy', m='laugh', b='up'), ['tears'], None, ('tts', 'Ká ká ká ká ká! Ká ká ká!')),
 ('r12', 'VAI FUGIR, É?', dict(e='red', m='smirk', b='angry'), [], None, ('tts', 'Vai fugir, é?')),
 ('r13', 'PRONÚNCIA 10', dict(e='star', m='open', b='up'), ['mic'], None, None),
 ('r14', 'CADÊ TU?', dict(e='confused', m='grill', b='flat'), ['lupa'], None, None),
 ('r15', 'VALEU!', dict(e='happy', m='smile', b='up'), ['check'], None, None),
 ('r16', 'LIGA DIAMANTE', dict(e='star', m='laugh', b='up', bulb='#7fe3ff'), ['trophy', 'sparkle'], None, ('synth', 'trophy')),
 ('r17', 'BIP BOP?', dict(e='confused', m='open', b='flat'), ['qmarks'], None, ('synth', 'bipbop')),
 ('r18', 'ESTUDANDO...', dict(e='normal', m='grill', b='flat'), ['fones', 'book'], None, None),
]

def svg(item):
    sid, cap, kw, props, bub, snd = item
    inner = robot(**kw) + ''.join(P[p] for p in props)
    if bub: inner += bubble(*bub)
    rob_scale = 0.86 if cap else 1.0
    ty = 4 if cap else 10
    g = '<g transform="translate(%f %d) scale(%f)">%s</g>' % ((240 - 200 * rob_scale) / 2, ty, rob_scale, inner)
    txt = ''
    if cap:
        fs = 30 if len(cap) <= 9 else 25 if len(cap) <= 12 else 21
        txt = ('<text x="120" y="228" text-anchor="middle" font-family="DejaVu Sans, Arial" font-weight="900" font-size="%d" '
               'fill="#ff7a1a" stroke="%s" stroke-width="5" paint-order="stroke" letter-spacing="0.5">%s</text>' % (fs, D, cap))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 256 256" width="512" height="512">'
            '<defs><filter id="o" x="-10%%" y="-10%%" width="120%%" height="120%%"><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="d"/>'
            '<feFlood flood-color="#ffffff"/><feComposite in2="d" operator="in" result="w"/>'
            '<feGaussianBlur in="d" stdDeviation="2" result="b"/><feOffset in="b" dy="2" result="bo"/><feFlood flood-color="#000" flood-opacity=".25"/><feComposite in2="bo" operator="in" result="sh"/>'
            '<feMerge><feMergeNode in="sh"/><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
            '<g filter="url(#o)">%s%s</g></svg>' % (g, txt))

async def render():
    from playwright.async_api import async_playwright
    from PIL import Image
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 512, 'height': 512})
        for it in S:
            s = svg(it); open(os.path.join(GEN, it[0] + '.svg'), 'w').write(s)
            await pg.set_content('<html><body style="margin:0;background:transparent">' + s + '</body></html>')
            png = os.path.join(GEN, it[0] + '.png')
            await pg.locator('svg').screenshot(path=png, omit_background=True)
            Image.open(png).convert('RGBA').resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, it[0] + '.webp'), 'WEBP', quality=82, method=6)
        await b.close()

SYN = {  # bipes originais (ffmpeg aevalsrc/sine): (freq, dur) em sequência
 'fanfare': [(523, .12), (659, .12), (784, .12), (1046, .35)],
 'sad': [(440, .25), (415, .25), (392, .25), (330, .6)],
 'trophy': [(523, .1), (659, .1), (784, .1), (1046, .15), (784, .1), (1046, .45)],
 'bipbop': [(880, .09), (0, .05), (660, .09), (0, .05), (990, .12), (0, .08), (520, .2)],
}
def synth(name, out):
    parts = []
    for i, (f, d) in enumerate(SYN[name]):
        fn = os.path.join(GEN, '%s_%d.wav' % (name, i))
        expr = '0' if f == 0 else '0.5*(sin(2*PI*%d*t)+0.3*sin(4*PI*%d*t))*min(1\\,(%f-t)*20)*min(1\\,t*80)' % (f, f, d)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'aevalsrc=%s:s=24000:d=%f' % (expr, d), fn], check=True)
        parts.append(fn)
    lst = os.path.join(GEN, name + '.txt'); open(lst, 'w').write(''.join("file '%s'\n" % x for x in parts))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-af', 'aecho=0.6:0.4:40:0.25,loudnorm=I=-15:TP=-1.5',
                    '-ar', '24000', '-ac', '1', '-b:a', '40k', out], check=True)

async def sounds():
    import edge_tts
    for it in S:
        snd = it[5]
        if not snd: continue
        out = os.path.join(OUT, it[0] + '.mp3')
        if snd[0] == 'synth': synth(snd[1], out); continue
        raw = os.path.join(GEN, it[0] + '_raw.mp3')
        voice = 'en-US-GuyNeural' if snd[0] == 'tts_en' else 'pt-BR-AntonioNeural'
        await edge_tts.Communicate(snd[1], voice, rate='+8%').save(raw)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', ROBOT_FX, '-t', '3.5', '-ar', '24000', '-ac', '1', '-b:a', '40k', out], check=True)

def pack():
    j = [{'id': it[0], 'snd': bool(it[5]), 'alt': it[1] or (it[4][0] if it[4] else '')} for it in S]
    json.dump(j, open(os.path.join(OUT, 'pack.json'), 'w'), ensure_ascii=False)
    return j

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('png', 'all'): asyncio.run(render())
    if what in ('snd', 'all'): asyncio.run(sounds())
    print(json.dumps(pack(), ensure_ascii=False))
