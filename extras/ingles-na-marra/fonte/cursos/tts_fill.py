# preenche os áudios que faltam (sequencial, com log), usando a mesma lista do build.py
import asyncio, os, sys, time, json, edge_tts
sys.argv = ['x']
import builtins
src = open('build.py').read().split('async def tts_all')[0].replace('FAILED = []\n', '')
g = {'__name__': 'fill', '__file__': os.path.abspath('build.py')}; exec(compile(src, 'build.py', 'exec'), g)
jobs = g['jobs']
miss = [j for j in jobs if not (os.path.exists(j[3]) and os.path.getsize(j[3]) > 1000)]
import random; random.shuffle(miss)
print('faltando', len(miss), {v: sum(1 for j in miss if j[1] == v) for v in set(j[1] for j in miss)}, flush=True)
lim = float(os.environ.get('LIM', '100')); t0 = time.time()
async def main():
    sem = asyncio.Semaphore(int(os.environ.get('PAR', '8'))); res = {'ok': 0, 'bad': 0}
    async def one(t, v, r, raw):
        async with sem:
            if time.time() - t0 > lim: return
            for k, rr in enumerate([r, '+0%', '-5%', '-10%', '+0%', r, '+0%', '-5%']):
                if time.time() - t0 > lim + 5: break
                tt = t if k < 4 else (t.rstrip('.!?') + '.')
                try:
                    await asyncio.wait_for(edge_tts.Communicate(tt, v, rate=rr).save(raw), 12)
                    if os.path.getsize(raw) > 1000: res['ok'] += 1; return
                except Exception: pass
            res['bad'] += 1; print('BAD', v, repr(t), flush=True)
    await asyncio.gather(*[one(t, v, r, raw) for t, v, r, raw, out, fx in miss])
    print(res)
asyncio.run(main())
