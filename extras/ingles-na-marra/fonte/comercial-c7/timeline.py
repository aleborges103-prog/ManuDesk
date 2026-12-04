# Linha do tempo do comercial 7 "Idiomas na Marra" (segundos). Usada por render.py e build_audio.py.
import json, os
C7 = os.path.dirname(os.path.abspath(__file__))
NAR = json.load(open(C7 + '/narration.json'))
FPS = 30
DUR = 42.0
# cenas: (nome, início, fim)
SCENES = [('hook', 0.0, 4.4), ('reveal', 4.4, 9.9), ('six', 9.9, 15.6), ('lesson', 15.6, 26.2),
          ('lives', 26.2, 30.6), ('photo', 30.6, 32.5), ('remind', 32.5, 35.6), ('end', 35.6, DUR)]
# narração (arquivo, início)
VOX = [('n1', 4.5), ('n2', 10.0), ('n3', 15.7), ('n4', 26.3), ('n5', 30.7), ('n6', 32.6), ('n7', 36.0)]
# áudios REAIS do app (web/...), início, legenda (texto que o app mostra junto)
WEB = '/workspace/work/ingles-na-marra/web/'
APPCLIPS = [('audio/robo/exit01.mp3', 0.25, 'Vai fugir, é? Tem certeza que quer sair?'),
            ('audio/ja/b2d348ad0e.mp3', 18.45, None),               # あ (áudio da lição)
            ('audio/robo/insult_ja03.mp3', 21.15, 'Tu confunde hiragana igual confunde o dia da semana, seu cabeça de bagre!')]
# momentos-chave
STAMP = 8.5         # "IDIOMAS" bate no lugar de "INGLÊS" (palavra 'Idiomas' da fala n1, words.json) + drop da batida
STRIKE = 6.55       # risco em cima de "INGLÊS" (logo depois de falar 'Inglês')
OLDNAME = 6.15      # aparece "INGLÊS NA MARRA"
SIX_POPS = [11.46, 12.15, 12.82, 13.72, 14.36, 14.95]   # cada nome falado na n2 (words.json - 0.13 s de silêncio cortado)
TAP_OPT = 20.55     # toque na opção errada
ERROU = 20.95
TAP_AD = 28.35
REFILL = 28.75
LINK = 'is.gd/idiomasnamarraapk'
def vox_spans():
    return [(k, s, s + NAR[k]['dur'], NAR[k]['t']) for k, s in VOX]
