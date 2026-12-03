# Narração do comercial "como funciona" + clipes de preço (pt-BR-AntonioNeural) para o gerador do painel admin.
import sys, os, json, asyncio
sys.path.insert(0, '/workspace/work/ingles-na-marra/comercial/build'); import edgepatch
import edge_tts
VOICE = 'pt-BR-AntonioNeural'; RATE = '+20%'; PITCH = '+4Hz'
NAR = [
 ('n1', 'Como funciona o Inglês na Marra? Olha só!'),
 ('n2', 'Baixa o app e cria tua conta: é de graça!'),
 ('n3', 'Aí é fazer as lições, com áudio em inglês de verdade.'),
 ('n4', 'Mas se tu errar...'),
 ('n5', 'Isso: o robô te xinga pelo teu nome!'),
 ('n6', 'Tem fala também: tu fala em voz alta e o robô confere.'),
 ('n7', 'Terminou a unidade? Libera a Fase Especial: uma história com mistério...'),
 ('n8', 'e joguinhos: memória, cadeado, corrida contra o relógio!'),
 ('n9', 'Toda semana tem liga, valendo troféu!'),
 ('n10', 'Ficou no pódio? Ganha pontos: juntou cem, é um mês grátis, automático!'),
]
U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove']
T = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa']
HE = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos']
def w(n):
    if n < 20: return U[n]
    t, u = divmod(n, 10); return T[t] + ('' if u == 0 else ' e ' + U[u])
VOX = [('e_intro', 'Quer vidas infinitas e sem anúncios? Assina:'), ('p_mensal', 'Mensal:'), ('p_semestral', 'Semestral:'), ('p_anual', 'Anual:'),
       ('e_pix', 'Tudo no Pix!'), ('e_cta', 'Baixa agora: o link tá na tela!'), ('gratis', 'grátis!'), ('e_tela', 'confere o preço na tela.')]
for n in range(1, 100):
    VOX.append(('r%d' % n, 'um real' if n == 1 else w(n) + ' reais'))
    VOX.append(('c%d' % n, 'e um centavo' if n == 1 else 'e ' + w(n) + ' centavos'))
for h in range(1, 10):
    VOX.append(('h%de' % h, HE[h] + ' e'))
    VOX.append(('h%dr' % h, ('cem' if h == 1 else HE[h]) + ' reais'))
# centavos sem "e" (preço abaixo de R$ 1: "cinquenta centavos")
for n in range(1, 100):
    VOX.append(('k%d' % n, 'um centavo' if n == 1 else w(n) + ' centavos'))
async def one(path, t):
    for k in range(4):
        try:
            if os.path.exists(path) and os.path.getsize(path) > 500: return
            await edge_tts.Communicate(t, VOICE, rate=RATE, pitch=PITCH).save(path); return
        except Exception as e:
            print('retry', path, e); await asyncio.sleep(2 + k * 2)
    raise RuntimeError(path)
async def main():
    jobs = [('audio/%s.mp3' % k, t) for k, t in NAR] + [('vox/%s.mp3' % k, t) for k, t in VOX]
    for i in range(0, len(jobs), 12):
        await asyncio.gather(*[one(p, t) for p, t in jobs[i:i + 12]])
    print('ok', len(jobs))
asyncio.run(main())
json.dump({'nar': NAR, 'vox': VOX}, open('texts.json', 'w'), ensure_ascii=False, indent=0)
