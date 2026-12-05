# Linha do tempo + áudio do comercial do gerador do admin (base 3.3 = 3.2 + mídia no chat 2.9.5; base 3.2 = 3.0 + chat privado 2.9.4; base 3.0: idiomas, lições, vidas, xingamentos novos, anúncio/espera, foto, lembrete).
# Base = narração + robô (áudio do app) + efeitos + batida; final = fala dos preços montada com os MESMOS clipes do painel (comercial.js).
import json, subprocess, numpy as np, wave, sys, os
SR = 44100
WEB = '/workspace/work/ingles-na-marra/web/audio/'
def load(path):
    x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32).copy()
    thr = 10 ** (-40 / 20) * max(1e-6, np.abs(x).max()); idx = np.where(np.abs(x) > thr)[0]
    return x[max(0, idx[0] - int(.02 * SR)): min(len(x), idx[-1] + int(.06 * SR))]
N = {k: load(f'audio/{k}.mp3') for k in ['n%d' % i for i in range(1, 9)]}
INS = ['insult73', 'insult74', 'insult75', 'insult76', 'insult77']   # falas novas do robô (áudio do próprio app)
R = {k: load(WEB + 'robo/%s.mp3' % k) for k in INS}
R['stk'] = load('/workspace/work/ingles-na-marra/web/stickers/r12.mp3')   # base 3.3: som da figurinha do Robô (original do app)
L = lambda x: len(x) / SR
voice_ev, sfx_ev, scenes = [], [], []
t = 0.0
def scene(name, dur, **kw):
    global t
    scenes.append(dict(name=name, start=round(t, 3), dur=round(dur, 3), **kw)); t += dur
def nar(k, at): voice_ev.append((at, k, 'nar')); return at + L(N[k])
# 1 gancho: nome + "o app de idiomas que te xinga"
e = nar('n1', 0.2); scene('hook', e + 0.2)
# 2 seletor dos 6 idiomas (destaque passa por cada um enquanto a voz fala)
s = t; e = nar('n2', s + 0.1) - s; d = L(N['n2'])
hl = [round(0.1 + d * (0.16 + i * 0.145), 3) for i in range(6)]
for h in hl: sfx_ev.append((s + h, 'tap'))
scene('idiomas', e + 0.15, hl=hl)
# 3 lições em espanhol / japonês / russo
s = t; e = nar('n3', s + 0.1) - s; scene('licoes', e + 0.2, sw1=round(e * 0.33, 3), sw2=round(e * 0.66, 3))
# 4 grátis com 5 vidas; cada erro custa uma
s = t; e = nar('n4', s + 0.1) - s; m = round(0.1 + L(N['n4']) * 0.52, 3); scene('vidas', e + 0.1, m=m)
# 5 cinco erros seguidos: cada um com um xingamento novo e um coração a menos
s = t; sub = []; u = 0.0
for k in INS:
    tp = u + 0.28; sfx_ev.append((s + tp, 'tap')); sfx_ev.append((s + tp + 0.05, 'buzz'))
    v = tp + 0.22; voice_ev.append((s + v, k, 'rob')); sub.append(dict(k=k, a=round(u, 3), tap=round(tp, 3), v=round(v, 3)))
    u = v + L(R[k]) + 0.12
scene('erros', u + 0.1, sub=sub)
# 6 sem vidas: anúncio devolve as 5, ou espera
s = t; e = nar('n5', s + 0.1) - s; d = L(N['n5'])
ad, rf, wt = round(0.1 + d * 0.27, 3), round(0.1 + d * 0.5, 3), round(0.1 + d * 0.78, 3)
sfx_ev.append((s + rf, 'ding')); scene('semvidas', e + 0.25, ad=ad, rf=rf, wt=wt)
# 7 foto no perfil + lembrete diário
s = t; e = nar('n6', s + 0.1) - s; d = L(N['n6'])
rm, nt = round(0.1 + d * 0.42, 3), round(0.1 + d * 0.72, 3)
sfx_ev.append((s + nt, 'ding')); scene('extras', e + 0.35, rm=rm, nt=nt)
# 8 (base 3.2, app 2.9.4) chat PRIVADO: lista de alunos -> toca no nome -> conversa 1:1 (*** e Denunciar / Bloquear contato)
s = t; e = nar('n7', s + 0.1) - s; d = L(N['n7']); D8 = max(e + 0.35, 4.8)
tp, sw, bad, acts = 0.95, 1.3, round(max(2.0, 0.1 + d * 0.62), 3), round(max(3.2, D8 - 1.4), 3)
sfx_ev.append((s + tp, 'tap')); sfx_ev.append((s + bad, 'tap')); sfx_ev.append((s + acts, 'ding')); scene('chat', D8, tp=tp, sw=sw, bad=bad, acts=acts)
# 9 (base 3.3, app 2.9.5) MÍDIA no chat: segura o 🎤 (áudio) -> foto chega borrada, toca pra ver -> figurinha com som
s = t; e = nar('n8', s + 0.1) - s; D9 = max(e + 2.2, 5.0)
sent, tpv, stk = 1.45, 2.1, round(max(3.0, e + 0.15), 3)
sfx_ev.append((s + 0.15, 'tap')); sfx_ev.append((s + sent, 'ding')); sfx_ev.append((s + tpv, 'tap')); sfx_ev.append((s + stk, 'tap'))
voice_ev.append((s + stk + 0.12, 'stk', 'rob')); scene('midia', D9, sent=sent, tpv=tpv, stk=stk)
BASE = t
# ---------- final (mesma linha do tempo do painel, via comercial.js)
PRICES = json.loads(os.environ.get('INM_PLANS', '[{"id":"mensal","name":"Mensal","months":1,"price":19.9},{"id":"semestral","name":"Semestral","months":6,"price":49.9},{"id":"anual","name":"Anual","months":12,"price":99.9}]'))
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
