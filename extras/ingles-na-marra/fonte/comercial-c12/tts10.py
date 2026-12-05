# Comercial 11 (v6): só a fala NOVA da cena do chat privado (n7). Mesmo esquema do tts9.py (edge-tts pt-BR-AntonioNeural).
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tts9.py')).read().replace('asyncio.run(main())', '')
tts9 = type(sys)('tts9'); tts9.__file__ = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tts9.py'); exec(SRC, tts9.__dict__)   # sem rodar o main do tts9
NAR = [('n7', 'E agora dá pra chamar o amigo no privado, sem palavrão!', '+10%')]
async def main():
    out = json.load(open(tts9.C8 + '/narration.json'))
    for k, t, r in NAR: out[k] = await tts9.gen(k, t, r, False); print(k, out[k]['dur'], t, flush=True)
    json.dump(out, open(tts9.C8 + '/narration.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
