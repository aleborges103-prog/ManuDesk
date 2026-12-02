# Junta os clipes de preço num único MP3 (sprite) + voz.json com início/duração de cada um (medido no MP3 decodificado).
import json, subprocess, numpy as np, os
SR = 24000; GAP = 0.15
def load(p):
    x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32).copy()
    thr = 10 ** (-40 / 20) * max(1e-6, np.abs(x).max()); idx = np.where(np.abs(x) > thr)[0]
    return x[max(0, idx[0] - int(.015 * SR)): min(len(x), idx[-1] + int(.05 * SR))]
T = json.load(open('texts.json'))
names = [k for k, t in T['vox']]
clips = {k: load('vox/%s.mp3' % k) for k in names}
clips['robo_greet'] = load('/workspace/work/ingles-na-marra/web/audio/robo/greet01.mp3')
# efeitos (mesmos do comercial)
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
        a = .02 + .25 * (tt[i] / d) * 2; out += min(1, a) * (x[i] - out); y[i] = out
    return y * np.sin(np.pi * tt / d) ** 2 * .5
SFX = {'sfx_pop': seq([(660, .06), (990, .12)], 'tri', .35), 'sfx_whoosh': whoosh() * .6, 'sfx_fanfare': seq([(523, .1), (659, .1), (784, .1), (1046, .35)], 'tri', .35)}
order = list(clips) + list(SFX)
# normaliza pico da voz do narrador (0.9) e do robô (0.95), como no comercial
buf = [np.zeros(int(GAP * SR), np.float32)]; pos = GAP; meta = {}
for k in order:
    x = SFX[k] if k in SFX else clips[k] / max(1e-6, np.abs(clips[k]).max()) * (0.95 if k.startswith('robo') else 0.9)
    meta[k] = [round(pos, 4), round(len(x) / SR, 4)]
    buf += [x, np.zeros(int(GAP * SR), np.float32)]; pos += len(x) / SR + GAP
y = np.concatenate([b.astype(np.float32) for b in buf])
os.makedirs('pub', exist_ok=True)
p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', 'pub/voz.mp3'], stdin=subprocess.PIPE)
p.stdin.write(y.tobytes()); p.stdin.close(); p.wait()
# confere alinhamento no decodificado
d = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', 'pub/voz.mp3', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32)
lag = np.argmax(np.correlate(d[:SR * 3], y[:SR * 2], 'valid')) / SR
json.dump({'sr': SR, 'clips': meta, 'texts': dict(T['vox']) | {'robo_greet': 'Bora, seu mula. Hora de aprender inglês na marra.'}}, open('pub/voz.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('clips', len(meta), 'dur %.1fs' % (len(y) / SR), 'decoded lag %.4fs' % lag, os.path.getsize('pub/voz.mp3'))
for k in ['e_intro', 'p_mensal', 'r9', 'c90', 'r49', 'r89', 'e_pix', 'e_cta', 'robo_greet', 'h9e', 'r99', 'c99']: print(k, meta[k][1])
