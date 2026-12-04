# Comercial 9 (só as falas NOVAS; n1, n5 e r1..r5 reaproveitados do c8): narração (edge-tts pt-BR-AntonioNeural) + 3 falas NOVAS do robô sintetizadas igual às do app
# (mesma voz AntonioNeural +8% e o mesmo filtro ROBOT_FX do build.py do app — voz de robô, não imita ninguém).
# Também grava os tempos das palavras (WordBoundary) pra sincronizar destaques.
import asyncio, sys, json, subprocess, os
sys.path.append('/workspace/work/ingles-na-marra/comercial/build'); import edgepatch  # contorna o proxy do sandbox
import edge_tts
C8 = os.path.dirname(os.path.abspath(__file__)); os.makedirs(C8 + '/audio', exist_ok=True)
V = 'pt-BR-AntonioNeural'
NAR = [('n3a', 'Começa de graça, com cinco vidas. Cada erro gasta uma.', '+8%'),
       ('n3b', 'Perdeu as cinco? Assiste um anúncio e recupera.', '+8%'),
       ('n3c', 'Ou assina o plano e erra quanto quiser: vidas infinitas, sem anúncio.', '+10%'),
       ('n6', 'Idiomas na Marra. Baixa grátis, se tiver coragem.', '+4%')]
ROB = [('r1', 'Tu é abestado, é?'), ('r2', 'Tu é leso, é?'), ('r3', 'Tu bem dança boi'), ('r4', 'Por isso que a tua mãe te batia!'),
       ('r5', 'Tu quer entrar na zona de rebaixamento igual ao Vasco?')]
ROBOT_FX = ("asetrate=24000*0.92,aresample=24000,atempo=1.087,"
            "flanger=delay=1.5:depth=1.5:regen=20:width=60:speed=0.6,"
            "acrusher=bits=8:mix=0.18:mode=log:aa=1,loudnorm=I=-15:TP=-1.5:LRA=11")   # cópia literal de web build.py
TRIM = ("silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse")
def dur(p): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)
async def gen(k, t, rate, robot):
    mp3 = f'{C8}/audio/{k}.mp3'; words = []
    c = edge_tts.Communicate(t, V, rate=rate, pitch='+0Hz' if robot else '+2Hz', boundary='WordBoundary')
    with open(mp3, 'wb') as f:
        async for m in c.stream():
            if m['type'] == 'audio': f.write(m['data'])
            elif m['type'] == 'WordBoundary': words.append((m['text'], round(m['offset'] / 1e7, 3)))
    if robot:
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp3, '-af', 'aresample=24000,' + ROBOT_FX + ',' + TRIM, '-ar', '44100', '-ac', '1', f'{C8}/audio/{k}.wav'], check=True)
    else:
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp3, '-af', TRIM, '-ar', '44100', '-ac', '1', f'{C8}/audio/{k}.wav'], check=True)
    # silêncio cortado no início desloca as palavras: mede e corrige
    lead = 0.0
    if words:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-af', 'silencedetect=n=-45dB:d=0.02', '-f', 'null', '-'], capture_output=True, text=True).stderr
        for ln in raw.splitlines():
            if 'silence_end' in ln: lead = float(ln.split('silence_end:')[1].split('|')[0]); break
    return {'t': t, 'dur': round(dur(f'{C8}/audio/{k}.wav'), 3), 'words': [(w, round(o - lead, 3)) for w, o in words], 'robot': robot}
async def main():
    out = json.load(open(C8 + '/narration.json'))
    for k in ('n2', 'n4'): out.pop(k, None)
    for k, t, r in NAR: out[k] = await gen(k, t, r, False); print(k, out[k]['dur'], t, flush=True)
    json.dump(out, open(C8 + '/narration.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
