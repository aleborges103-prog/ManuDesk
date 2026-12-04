# Áudio do comercial 7: batida NOVA (130 BPM, levada de funk/tamborzão em Mi menor, sintetizada aqui),
# narração (audio/n*.wav), falas REAIS do app (web/audio/...) e efeitos. Saída: mix.wav (-14 LUFS).
import os, sys, subprocess, json, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import timeline as T
SR = 44100; N = int(T.DUR * SR) + SR
rng = np.random.default_rng(13)
def load(path, gain=1.0):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64) * gain
def put(buf, x, t):
    i = int(t * SR); j = min(len(buf), i + len(x))
    if i < len(buf): buf[i:j] += x[:j - i]
def env(n, a=0.004, d=None, sus=0.0):
    e = np.ones(n)
    ka = max(1, int(a * SR)); e[:ka] = np.linspace(0, 1, ka)
    if d: e *= np.exp(-np.arange(n) / (d * SR)) * (1 - sus) + sus
    return e
def tt(d): return np.arange(int(d * SR)) / SR
# ---------- instrumentos ----------
def kick(): t = tt(0.32); f = 48 + 110 * np.exp(-t * 28); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * 0.95
def clap():
    t = tt(0.22); n = rng.standard_normal(len(t)); e = np.exp(-t * 26)
    for k in (0.0, 0.011, 0.022): e += np.where(t > k, np.exp(-(t - k) * 60), 0) * 0.6
    b = np.convolve(n, np.ones(6) / 6, 'same') - np.convolve(n, np.ones(40) / 40, 'same'); return b * e * 0.55
def hat(o=False): t = tt(0.12 if o else 0.045); n = rng.standard_normal(len(t)); n = n - np.convolve(n, np.ones(3) / 3, 'same'); return n * np.exp(-t * (25 if o else 90)) * 0.22
def tom(f0=180): t = tt(0.25); f = f0 * (1 + 0.6 * np.exp(-t * 30)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) * 0.5
def bass808(f, d): t = tt(d); x = np.sin(2 * np.pi * f * t + 0.6 * np.sin(2 * np.pi * f * t)); return np.tanh(x * 1.6) * np.exp(-t * 2.2) * env(len(t), 0.005) * 0.55
def stab(fs, d):
    t = tt(d); x = sum(np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + np.sin(2 * np.pi * f * 2 * t) * 0.3 for f in fs)
    x = np.convolve(x, np.ones(8) / 8, 'same'); return x * np.exp(-t * 9) * env(len(t), 0.003) * 0.09
def whoosh(d=0.4):
    t = tt(d); n = rng.standard_normal(len(t)); y = np.zeros_like(n); a = 0.0
    k = np.linspace(4, 40, len(t)).astype(int)
    y = np.array([n[max(0, i - k[i]):i + 1].mean() for i in range(0, len(n))])
    return y * np.sin(np.pi * t / d) ** 2 * 0.7
def pop_sfx(): t = tt(0.12); f = 500 + 900 * t / 0.12; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30) * 0.4
def click(): t = tt(0.05); return np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 120) * 0.5
def buzz(): t = tt(0.45); return np.tanh(3 * np.sign(np.sin(2 * np.pi * 110 * t)) * 0.5 + np.sin(2 * np.pi * 116 * t)) * env(len(t), 0.005, 0.25) * 0.28
def chime(): t = tt(0.9); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * (4 + i)) for i, f in enumerate([988, 1319, 1976])) * 0.18
def boom(): t = tt(1.4); f = 38 + 70 * np.exp(-t * 6); n = rng.standard_normal(len(t)) * np.exp(-t * 18) * 0.3; return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.5) + n) * 0.9
def scratch(): t = tt(0.35); f = 300 + 900 * np.abs(np.sin(2 * np.pi * 5 * t)); n = rng.standard_normal(len(t)); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + n * 0.15) * np.exp(-t * 6) * 0.5
def riser(d): t = tt(d); f = 200 + 1600 * (t / d) ** 2; n = rng.standard_normal(len(t)) * 0.25; return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15 + n * (t / d) * 0.25) * (t / d) ** 1.5
# ---------- música ----------
BPM = 130.0; ST = 60 / BPM / 4                      # semicolcheia
music = np.zeros(N)
E1, G1, A1, B1, C2, D2 = 41.2, 49.0, 55.0, 61.7, 65.4, 73.4
PROG = [(E1, [329.6, 392.0, 493.9]), (C2, [261.6, 329.6, 392.0]), (D2, [293.7, 370.0, 440.0]), (B1, [246.9, 293.7, 370.0])]
KICKS = [0, 3, 6, 10, 11]; CLAPS = [4, 12]; TOMS = {7: 200, 14: 160, 15: 140}
K, C, Hc, Ho = kick(), clap(), hat(), hat(True)
# intro (0 .. STAMP): tensão — tique-taque de hat, pulso grave e um riser no fim
t = 0.0; i = 0
while t < T.STAMP - 0.05:
    if i % 4 == 0: put(music, Hc * 0.8, t)
    if i % 8 == 0: put(music, bass808(E1, 0.5) * 0.5, t)
    t += ST * 2; i += 1
put(music, riser(1.6), T.STAMP - 1.6)
# drop na palavra "Idiomas" e batida até o fim
t = T.STAMP; step = 0; END = 41.25
while t < END:
    s = step % 16; bar = (step // 16) % 4; root, ch = PROG[bar]
    if s in KICKS: put(music, K, t); put(music, bass808(root * (2 if s in (10, 11) else 1), ST * 3), t)
    if s in CLAPS: put(music, C, t)
    if s in TOMS: put(music, tom(TOMS[s]), t)
    put(music, (Ho if s % 4 == 2 else Hc) * (0.9 if s % 2 == 0 else 0.5), t)
    if s in (2, 6, 10, 14): put(music, stab(ch, ST * 1.6), t)
    t += ST; step += 1
put(music, boom() * 0.7, END)                        # batida fecha com um impacto
# ---------- vozes ----------
voice = np.zeros(N)
def norm(x, db=-17.0):   # cada fala no mesmo nível (RMS das partes com som)
    v = x[np.abs(x) > 0.01]; r = np.sqrt((v ** 2).mean()) if len(v) else 1; return x * (10 ** (db / 20) / r)
for k, s in T.VOX: put(voice, norm(load(T.C7 + f'/audio/{k}.wav')), s)
for a, s, _ in T.APPCLIPS: put(voice, norm(load(T.WEB + a), -16.5), s)
# ---------- efeitos ----------
sfx = np.zeros(N)
put(sfx, boom() * 0.6, 0.0); put(sfx, whoosh(0.35) * 0.5, 0.05)
for name, s, e in T.SCENES[1:]:
    if name != 'reveal': put(sfx, whoosh(0.32) * 0.45, s - 0.16)
put(sfx, whoosh(0.5) * 0.5, 4.5)
put(sfx, pop_sfx(), T.OLDNAME); put(sfx, scratch(), T.STRIKE); put(sfx, boom(), T.STAMP)
for p in T.SIX_POPS: put(sfx, pop_sfx() * 0.8, p)
put(sfx, click(), T.TAP_OPT); put(sfx, buzz(), T.ERROU)
put(sfx, click(), T.TAP_AD); put(sfx, chime(), T.REFILL)
put(sfx, pop_sfx(), 30.7); put(sfx, chime() * 0.6, 31.2); put(sfx, pop_sfx(), 32.6); put(sfx, click() * 0.8, 33.1)
put(sfx, pop_sfx(), 35.75); put(sfx, pop_sfx(), 37.3); put(sfx, chime() * 0.7, 38.0)
# ---------- ducking da música sob a voz ----------
win = int(0.05 * SR); lv = np.sqrt(np.convolve(voice ** 2, np.ones(win) / win, 'same'))
g = np.where(lv > 0.02, 0.38, 1.0)
sm = int(0.12 * SR); g = np.convolve(g, np.ones(sm) / sm, 'same')
mix = voice * 1.0 + music * 0.24 * g + sfx * 0.4
mix = mix[:int(T.DUR * SR)]
fade = int(0.6 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
mix = mix / max(1e-9, np.abs(mix).max()) * 0.9
import wave
with wave.open(T.C7 + '/mix_raw.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', T.C7 + '/mix_raw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '2', T.C7 + '/mix.wav'], check=True)
print('ok', round(len(mix) / SR, 2), 's')
