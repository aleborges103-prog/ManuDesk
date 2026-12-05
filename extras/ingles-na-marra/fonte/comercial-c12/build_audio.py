# Áudio do comercial 9 (base c8): trilha NOVA chiptune 8-bit (150 BPM, Sol maior, G-D-Em-C), sintetizada aqui do zero
# (onda quadrada / triângulo / ruído — combina com o robô), narração, falas do robô e efeitos. Saída: mix.wav (-14 LUFS).
import os, sys, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import timeline as T
SR = 44100; N = int(T.DUR * SR) + SR
rng = np.random.default_rng(8)
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)
def put(buf, x, t):
    i = int(t * SR); j = min(len(buf), i + len(x))
    if 0 <= i < len(buf): buf[i:j] += x[:j - i]
def tt(d): return np.arange(int(d * SR)) / SR
def adsr(n, a=0.003, r=0.03):
    e = np.ones(n); ka = max(1, int(a * SR)); kr = max(1, min(n, int(r * SR)))
    e[:ka] = np.linspace(0, 1, ka); e[-kr:] *= np.linspace(1, 0, kr); return e
def sq(f, d, duty=0.5, vib=0.0):
    t = tt(d); ph = (f * t + vib * np.sin(2 * np.pi * 6 * t) * t) % 1.0; return np.where(ph < duty, 1.0, -1.0) * adsr(len(t))
def tri(f, d): t = tt(d); ph = (f * t) % 1.0; return (4 * np.abs(ph - 0.5) - 1) * adsr(len(t), 0.002, 0.02)
def noise8(d, dec):  # ruído "NES" (amostra e segura)
    t = tt(d); n = np.repeat(rng.choice([-1.0, 1.0], len(t) // 4 + 1), 4)[:len(t)]; return n * np.exp(-t * dec)
def kick(): t = tt(0.18); f = 50 + 180 * np.exp(-t * 40); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 18) * 0.7
def snare(): return noise8(0.16, 22) * 0.5
def hat(): return noise8(0.04, 90) * 0.25
def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
# ---------- efeitos 8-bit ----------
def blip(up=True): t = tt(0.1); f = np.linspace(600, 1400, len(t)) if up else np.linspace(1400, 600, len(t)); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 20) * 0.3
def wrong_sfx():  # "bóóóm" descendo, quadrada
    t = tt(0.42); f = np.linspace(330, 110, len(t)); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * adsr(len(t), 0.005, 0.1) * 0.3
def right_sfx(): return np.concatenate([sq(mtof(m), 0.07, 0.25) for m in (76, 79, 84, 88)]) * 0.25
def coin(): return np.concatenate([sq(mtof(83), 0.06, 0.25), sq(mtof(88), 0.3, 0.25) * np.exp(-tt(0.3) * 8)]) * 0.25
def tap_sfx(): t = tt(0.04); return np.sin(2 * np.pi * 1700 * t) * np.exp(-t * 140) * 0.5
def swish(): t = tt(0.25); f = np.linspace(200, 2000, len(t)); return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (t / 0.25) * np.exp(-t * 6) * 0.12 + noise8(0.25, 10) * 0.05
def heart_down(): return np.concatenate([sq(mtof(m), 0.08, 0.125) for m in (72, 67, 60)]) * 0.25
# ---------- música ----------
BPM = 150.0; B = 60 / BPM; E8 = B / 2
music = np.zeros(N)
PROG = [(55, [67, 71, 74]), (50, [66, 69, 74]), (52, [67, 71, 76]), (48, [67, 72, 76])]   # G D Em C (graves em MIDI)
MEL = [79, None, 78, 79, 81, None, 79, 76, 74, None, 76, 78, 79, None, None, None,
       76, None, 74, 76, 78, None, 76, 74, 72, None, 71, 72, 74, None, None, None]          # gancho do lead (oitavas: 2 compassos)
def music_block(t0, t1, full=True, lead=True):
    t = t0; k = 0
    while t < t1 - 0.01:
        bar = int(k // 8) % 4; root, ch = PROG[bar]; s = k % 8
        put(music, tri(mtof(root - 12 + (12 if s in (3, 7) else 0)), E8 * 0.9) * 0.55, t)          # baixo triângulo
        put(music, sq(mtof(ch[s % 3] + 12), E8 * 0.55, 0.25) * 0.09, t)                           # arpejo
        if full:
            if s in (0, 4): put(music, kick(), t)
            if s in (2, 6): put(music, snare(), t)
            put(music, hat(), t + E8 / 2)
        if lead:
            m = MEL[k % 32]
            if m: put(music, sq(mtof(m), E8 * 0.95, 0.5, vib=0.0) * 0.11, t)
        t += E8; k += 1
music_block(0.0, T.HOOK_ERR, full=True, lead=False)                       # gancho: batida já entra
music_block(T.HOOK_ERR + 0.45, 4.0, full=False, lead=False)               # depois do "Errou!" só pulso
music_block(4.0, 19.6, True, True)
music_block(19.6, 25.2, True, False)                                      # vidas acabando: sem melodia, tensão
music_block(25.2, 29.0, False, False)                                     # sem vidas: só pulso
music_block(29.0, T.DUR - 1.2, True, True)
put(music, np.concatenate([sq(mtof(m), 0.12, 0.5) for m in (67, 71, 74, 79)]) * 0.12, T.DUR - 1.2)   # fecho
# ---------- vozes ----------
voice = np.zeros(N)
def norm(x, db=-17.0):
    v = x[np.abs(x) > 0.01]; r = np.sqrt((v ** 2).mean()) if len(v) else 1; return x * (10 ** (db / 20) / r)
for k, s in T.VOX: put(voice, norm(load(T.C8 + f'/audio/{k}.wav')), s)
for k, s in T.ROBO: put(voice, norm(load(T.C8 + f'/audio/{k}.wav'), -16.5), s)
for a, s, _ in T.APPCLIPS: put(voice, norm(load(T.WEB + a), -16.5), s)
# ---------- efeitos ----------
sfx = np.zeros(N)
for name, s, e in T.SCENES[1:]: put(sfx, swish(), s - 0.12)
put(sfx, tap_sfx(), T.HOOK_TAP); put(sfx, wrong_sfx(), T.HOOK_ERR); put(sfx, heart_down() * 0.8, T.HOOK_ERR + 0.4)
for t0 in T.lang_pops(): put(sfx, blip(), t0)
for nm, s, e, *_ in T.MONT: put(sfx, tap_sfx(), s + 0.1); put(sfx, wrong_sfx(), e)
for nm, s, e in T.LIVES: put(sfx, tap_sfx(), s + 0.1); put(sfx, wrong_sfx(), e); put(sfx, heart_down(), e + 0.35)
put(sfx, heart_down(), 25.3); put(sfx, blip(), T.OUT_AD); put(sfx, tap_sfx(), T.OUT_SUB)
put(sfx, coin(), 29.9); put(sfx, coin() * 0.8, 34.4)
put(sfx, tap_sfx(), T.CHAT_TAP); put(sfx, blip(), T.CHAT_BAD); put(sfx, tap_sfx(), T.CHAT_ACTS); put(sfx, blip(False), T.CHAT_ACTS + 0.15)   # c11: chat privado
put(sfx, blip(), T.MED_REC + 0.1); put(sfx, coin() * 0.7, T.MED_SENT); put(sfx, tap_sfx(), T.MED_TAP); put(sfx, right_sfx() * 0.8, T.MED_REV); put(sfx, tap_sfx(), T.MED_STK)   # c12: mídia
put(voice, norm(load(T.WEB + T.MED_STK_SND), -15.5), T.MED_STK + 0.12)   # c12: o som da figurinha (original do app)
E = T.CHAT_LEN + T.MEDIA_LEN; put(sfx, blip(), 38.0 + E); put(sfx, coin(), 39.4 + E); put(sfx, right_sfx(), 40.6 + E)
# ---------- ducking ----------
win = int(0.05 * SR); lv = np.sqrt(np.convolve(voice ** 2, np.ones(win) / win, 'same'))
g = np.where(lv > 0.02, 0.35, 1.0); sm = int(0.12 * SR); g = np.convolve(g, np.ones(sm) / sm, 'same')
mix = voice + music * 0.30 * g + sfx * 0.45
mix = mix[:int(T.DUR * SR)]
fade = int(0.5 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
mix = mix / max(1e-9, np.abs(mix).max()) * 0.9
import wave
with wave.open(T.C8 + '/mix_raw.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', T.C8 + '/mix_raw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '2', T.C8 + '/mix.wav'], check=True)
print('ok', round(len(mix) / SR, 2), 's')
