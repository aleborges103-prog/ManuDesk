# Linha do tempo + áudio do comercial "como funciona".
# Base (até os Pontos da Liga) = narração + robô + efeitos + batida; final = fala dos preços montada com os MESMOS clipes do painel.
import json, subprocess, numpy as np, wave, sys, os
SR = 44100
WEB = '/workspace/work/ingles-na-marra/web/audio/'
def load(path):
    x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32).copy()
    thr = 10 ** (-40 / 20) * max(1e-6, np.abs(x).max()); idx = np.where(np.abs(x) > thr)[0]
    return x[max(0, idx[0] - int(.02 * SR)): min(len(x), idx[-1] + int(.06 * SR))]
N = {k: load(f'audio/{k}.mp3') for k in ['n%d' % i for i in range(1, 11)]}
R = {'joao': load(WEB + 'nomes/joao_a.mp3'), 'burrice': load(WEB + 'robo/namefirst24.mp3'), 'praise': load(WEB + 'robo/praise02.mp3')}
L = lambda x: len(x) / SR
voice_ev, sfx_ev, scenes = [], [], []
t = 0.0
def scene(name, dur, **kw):
    global t
    scenes.append(dict(name=name, start=round(t, 3), dur=round(dur, 3), **kw)); t += dur
def nar(k, at): voice_ev.append((at, k, 'nar')); return at + L(N[k])
# 1 gancho
e = nar('n1', 0.25); scene('hook', e + 0.25)
# 2 cadastro (7 dias)
s = t; e = nar('n2', s + 0.1) - s; tp = 1.0; sfx_ev.append((s + tp, 'tap')); scene('cadastro', e + 0.25, tap=tp)
# 3 lições com áudio
s = t; e = nar('n3', s + 0.1) - s; sfx_ev.append((s + 0.75, 'tap')); scene('licoes', e + 0.2, tap=0.75, sw1=1.0, sw2=e * 0.62)
# 4 "mas se tu errar..."
s = t; e = nar('n4', s + 0.1) - s; t1, t2 = 0.35, e + 0.05; sfx_ev += [(s + t1, 'tap'), (s + t2, 'tap')]; scene('licao', t2 + 0.3, tap1=t1, tap2=t2)
# 5 errou + xingamento com nome
s = t; sfx_ev.append((s, 'buzz')); r1 = 0.4; voice_ev.append((s + r1, 'joao', 'rob')); r2 = r1 + L(R['joao']) + 0.04; voice_ev.append((s + r2, 'burrice', 'rob'))
scene('errou', r2 + L(R['burrice']) + 0.25, r1=r1)
# 6 pelo teu nome
s = t; e = nar('n5', s + 0.1) - s; scene('nome', e + 0.2)
# 7 fala
s = t; e = nar('n6', s + 0.1) - s; sw1 = 1.25; sfx_ev.append((s + sw1 - 0.05, 'tap')); sw2 = e + 0.05; sfx_ev.append((s + sw2, 'ding'))
voice_ev.append((s + sw2 + 0.3, 'praise', 'rob')); scene('fala', sw2 + 0.3 + L(R['praise']) + 0.15, sw1=sw1, sw2=sw2)
# 8 fase especial (mapa -> história)
s = t; e = nar('n7', s + 0.1) - s; tp = 1.6; sfx_ev.append((s + tp, 'tap')); scene('fase', e + 0.15, tap=tp)
# 9 joguinhos -> mistério resolvido
s = t; e = nar('n8', s + 0.1) - s; d8 = L(N['n8'])
m1, m2, m3 = 0.1 + d8 * 0.30, 0.1 + d8 * 0.47, 0.1 + d8 * 0.62
sol = e + 0.15; sfx_ev.append((s + sol, 'fanfare'))
scene('jogos', sol + 1.5, m1=m1, m2=m2, m3=m3, sol=sol)
# 10 liga -> troféu
s = t; e = nar('n9', s + 0.1) - s; sw = 1.45; sfx_ev.append((s + sw, 'fanfare')); scene('liga', e + 0.35, sw=sw)
# 11 pontos -> mês grátis (a fala diz "juntou cem, é um mês grátis")
s = t; e = nar('n10', s + 0.1) - s; sw = 0.1 + L(N['n10']) * 0.55; sfx_ev.append((s + sw, 'fanfare')); scene('pontos', e + 0.45, sw=sw)
BASE = t
# ---------- final (mesma linha do tempo do painel, via comercial.js)
PRICES = json.loads(os.environ.get('INM_PLANS', '[{"id":"mensal","name":"Mensal","months":1,"price":9.9},{"id":"semestral","name":"Semestral","months":6,"price":49.9},{"id":"anual","name":"Anual","months":12,"price":89.9}]'))
SCH = json.loads(subprocess.check_output(['node', '-e', "const C=require('./pub/comercial.js'),V=require('./pub/voz.json');process.stdout.write(JSON.stringify(C.schedule(%s,V)))" % json.dumps(PRICES)]))
TOTAL = BASE + SCH['dur']
print('BASE %.2f  FINAL %.2f  TOTAL %.2f' % (BASE, SCH['dur'], TOTAL)); [print(' ', x['name'], x['start'], x['dur']) for x in scenes]
VZ = json.load(open('pub/voz.json'))
spr = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', 'pub/voz.mp3', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32)
def clip(k): a, d = VZ['clips'][k]; return spr[int(a * SR): int((a + d + .03) * SR)].copy()

n = int(TOTAL * SR) + SR
voice = np.zeros(n, np.float32); fx = np.zeros(n, np.float32)
def put(buf, tt, x): i = int(tt * SR); buf[i:i + len(x)] += x[:max(0, n - i)]
for (tt, k, kind) in voice_ev:
    x = N[k] if k in N else R[k]; put(voice, tt, x / max(1e-6, np.abs(x).max()) * (0.9 if kind == 'nar' else 0.95))
end_voice = np.zeros(n, np.float32)
G_SFX = 0.8
for e_ in SCH['ev']:
    if e_.get('sfx'): put(fx, BASE + e_['t'], clip(e_['k']) * (1 / G_SFX))  # o JS toca o efeito com ganho G.sfx; aqui fx é multiplicado por .8 no mix
    else: put(end_voice, BASE + e_['t'], clip(e_['k']))
# ---------- efeitos
def tone(f, d, kind='square', amp=.3):
    tt = np.arange(int(d * SR)) / SR
    w = np.sign(np.sin(2 * np.pi * f * tt)) if kind == 'square' else np.sin(2 * np.pi * f * tt) if kind == 'sine' else 2 * np.abs(2 * ((f * tt) % 1) - 1) - 1
    return (w * np.minimum(1, tt / .005) * np.exp(-tt / (d * .6)) * amp).astype(np.float32)
def seq(notes, kind, amp):
    out = []
    for f, d in notes: out.append(tone(f, d, kind, amp)); out.append(np.zeros(int(.03 * SR), np.float32))
    return np.concatenate(out)
rng = np.random.default_rng(7)
def whoosh(d=.35):
    x = rng.standard_normal(int(d * SR)).astype(np.float32); tt = np.arange(len(x)) / SR; y = np.zeros_like(x); out = 0.0
    for i in range(len(x)):
        a = .02 + .25 * (tt[i] / d); out += a * (x[i] - out); y[i] = out
    return (y * np.sin(np.pi * tt / d) ** 2 * .5).astype(np.float32)
SFX = {'buzz': seq([(220, .16), (165, .28)], 'square', .22), 'tap': tone(1800, .05, 'sine', .25), 'ding': seq([(784, .07), (1175, .16)], 'tri', .35),
       'fanfare': seq([(523, .1), (659, .1), (784, .1), (1046, .35)], 'tri', .35), 'whoosh': whoosh()}
for tt, k in sfx_ev: put(fx, tt, SFX[k])
for sc in scenes[1:]: put(fx, sc['start'] - .18, SFX['whoosh'] * .6)
# ---------- batida (124 BPM, I–V–vi–IV) — gerada até BASE+40 s pro "bed" do painel
BPM = 124; beat = 60 / BPM; MLEN = BASE + 40
nm = int(MLEN * SR) + SR; music = np.zeros(nm, np.float32)
def putm(tt, x): i = int(tt * SR); music[i:i + len(x)] += x[:max(0, nm - i)]
def kick():
    tt = np.arange(int(.32 * SR)) / SR; f = 50 + 110 * np.exp(-tt / .03); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / .12) * .9).astype(np.float32)
def clap():
    tt = np.arange(int(.18 * SR)) / SR; x = rng.standard_normal(len(tt)).astype(np.float32); x = np.diff(np.concatenate([[0], x])).astype(np.float32); return x * np.exp(-tt / .05) * .35
def hat(o=False):
    tt = np.arange(int((.12 if o else .04) * SR)) / SR; x = rng.standard_normal(len(tt)).astype(np.float32)
    x = np.diff(np.concatenate([[0], x])).astype(np.float32); x = np.diff(np.concatenate([[0], x])).astype(np.float32); return x * np.exp(-tt / (.04 if o else .012)) * .08
def bass(f, d):
    tt = np.arange(int(d * SR)) / SR; w = 2 * ((f * tt) % 1) - 1; w = np.convolve(w, np.ones(12) / 12, 'same')
    return (w * np.minimum(1, tt / .005) * np.exp(-tt / (d * 1.2)) * .32).astype(np.float32)
def stab(fs, d):
    tt = np.arange(int(d * SR)) / SR; w = sum(np.sign(np.sin(2 * np.pi * f * tt)) * .5 + np.sin(2 * np.pi * f * 2 * tt) * .3 for f in fs)
    w = np.convolve(w, np.ones(8) / 8, 'same'); return (w * np.exp(-tt / .07) * .06).astype(np.float32)
CH = [(65.41, [261.6, 329.6, 392.0]), (98.0, [246.9, 293.7, 392.0]), (110.0, [261.6, 329.6, 440.0]), (87.31, [261.6, 349.2, 440.0])]
K, Cl = kick(), clap()
for b in range(int(MLEN / beat) + 2):
    tt = b * beat; root, chord = CH[(b // 4) % 4]
    if tt > MLEN: break
    putm(tt, K)
    if b % 4 in (1, 3): putm(tt, Cl)
    putm(tt, hat()); putm(tt + beat / 2, hat(True)); putm(tt + beat / 2, bass(root * 2, beat / 2 * .9)); putm(tt, bass(root, beat / 2 * .9))
    putm(tt + beat * .5, stab(chord, beat * .4)); putm(tt + beat * .75, stab(chord, beat * .25))
MUS = 0.55
# ---------- duck: voz da base por envelope (como no comercial antigo); final: mesma automação do JS (0.45 durante cada clipe)
def env_duck(v):
    env = np.abs(v); win = int(.08 * SR); env = np.convolve(env, np.ones(win) / win, 'same')
    env = np.convolve((env > .02).astype(np.float32), np.ones(int(.25 * SR)) / int(.25 * SR), 'same'); return 1 - .55 * np.clip(env, 0, 1)
duck = env_duck(voice)
ib = int(BASE * SR)
duck_end = np.ones(n, np.float32)
for e_ in SCH['ev']:
    if e_.get('sfx'): continue
    a = int((BASE + e_['t'] - .05) * SR); bb = int((BASE + e_['t'] + VZ['clips'][e_['k']][1] + .1) * SR); duck_end[a:bb] = .45
duck_end = np.convolve(duck_end, np.ones(int(.08 * SR)) / int(.08 * SR), 'same')
duck[ib:] = duck_end[ib:]
mus = music[:n] * MUS
end = int(TOTAL * SR); fadeN = int(1.2 * SR)
mus_full = mus.copy(); mus_full[end - fadeN:end] *= np.linspace(1, 0, fadeN); mus_full[end:] = 0
mix = voice + end_voice + fx * G_SFX + mus_full * duck
mix = mix[:end]
# ---------- ganho p/ -14 LUFS (medido no ffmpeg) + limitador suave
def lufs(x):
    p = subprocess.run(['ffmpeg', '-v', 'info', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True)
    import re; return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', p.stderr.decode())[-1])
def limit(x, th=.89):
    y = x.copy(); m = np.abs(y) > th; y[m] = np.sign(y[m]) * (th + (1 - th) * np.tanh((np.abs(y[m]) - th) / (1 - th))); return y
g = 10 ** ((-14 - lufs(mix)) / 20)
for it in range(3):
    out = limit(mix * g); l = lufs(out); g *= 10 ** ((-14 - l) / 20)
out = limit(mix * g); print('gain %.3f  LUFS %.2f  peak %.3f' % (g, lufs(out), np.abs(out).max()))
def wav(path, x):
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
wav('mix.wav', out)
# base do painel: só a parte da base (a música continua no "bed")
wav('base_audio.wav', limit((voice + fx * G_SFX + mus * duck)[:ib] * g))
bed = mus[ib: ib + int(40 * SR)] * g
wav('bed.wav', bed)
json.dump({'total': TOTAL, 'base': BASE, 'scenes': scenes, 'final': SCH, 'gain': {'voice': round(g, 4), 'sfx': round(G_SFX * g, 4), 'duck': 0.45}}, open('timeline.json', 'w'), indent=1)
