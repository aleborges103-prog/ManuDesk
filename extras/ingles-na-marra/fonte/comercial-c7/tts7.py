# Narração nova (pt-BR-AntonioNeural, edge-tts). As falas do ROBÔ não são geradas aqui: vêm dos áudios reais do app.
import asyncio, sys, json, subprocess
sys.path.append('/workspace/work/ingles-na-marra/comercial/build'); import edgepatch  # contorna o proxy do sandbox
import edge_tts
V = 'pt-BR-AntonioNeural'
NAR = [('n1', 'Fugir pra onde? O Inglês na Marra agora é... Idiomas na Marra!', '+8%'),
       ('n2', 'Seis idiomas do zero: inglês, espanhol, francês, russo, japonês e chinês!', '+12%'),
       ('n3', 'Tem até alfabeto novo, com áudio de verdade.', '+10%'),
       ('n4', 'Acabaram as vidas? Assiste um anúncio e ganha cinco na hora.', '+12%'),
       ('n5', 'Bota tua foto no perfil...', '+8%'),
       ('n6', 'e o robô te cobra todo dia, na hora que tu escolher.', '+10%'),
       ('n7', 'Idiomas na Marra. É grátis! Baixa logo, seu mula!', '+6%')]
async def main():
    out = {}
    for k, t, r in NAR:
        mp3 = f'audio/{k}.mp3'
        await edge_tts.Communicate(t, V, rate=r, pitch='+2Hz').save(mp3)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', '-ar', '44100', '-ac', '1', f'audio/{k}.wav'], check=True)
        d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'audio/{k}.wav'], capture_output=True, text=True).stdout)
        out[k] = {'t': t, 'dur': round(d, 3)}; print(k, round(d, 2), t)
    json.dump(out, open('narration.json', 'w'), ensure_ascii=False, indent=1)
if __name__ == "__main__": asyncio.run(main())
