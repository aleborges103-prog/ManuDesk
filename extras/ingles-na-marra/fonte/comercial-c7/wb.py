# tempos das palavras (WordBoundary do edge-tts) pra sincronizar o "carimbo" e os robôs
import asyncio, sys, json
sys.path.append('/workspace/work/ingles-na-marra/comercial/build'); import edgepatch
import edge_tts
sys.path.insert(0, ".") ; from tts7 import NAR, V
async def main():
    out = {}
    for k, t, r in NAR:
        if k not in ('n1', 'n2'): continue
        c = edge_tts.Communicate(t, V, rate=r, pitch='+2Hz', boundary='WordBoundary'); w = []
        async for m in c.stream():
            if m['type'] == 'WordBoundary': w.append((m['text'], round(m['offset'] / 1e7, 3)))
        out[k] = w; print(k, w)
    json.dump(out, open('words.json', 'w'), ensure_ascii=False)
asyncio.run(main())
