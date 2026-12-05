# c12 (v7) = c11 + cena da MÍDIA no chat (2.9.5) depois do chat privado (+6.0 s): áudio gravando -> foto borrada revelada -> figurinha com som.
# c11 (v6) = c9 + cena do chat PRIVADO (2.9.4) entre a liga e o final (+6.0 s = 15 batidas a 150 BPM): lista de alunos -> toca no Leo -> conversa.
# (c10/v5 tinha a sala aberta do 2.9.3 com 4.8 s)
# Linha do tempo do comercial 9 "Idiomas na Marra" (segundos). Usada por render.py e build_audio.py.
# c9 = c8 + regras reais (5 vidas grátis / anúncio devolve as 5 / plano = vidas infinitas), sem a cena do cirílico e do resultado.
import json, os
C8 = os.path.dirname(os.path.abspath(__file__))   # (nome mantido: é a pasta do c9)
NAR = json.load(open(C8 + '/narration.json'))
FPS = 30
CHAT_LEN = 6.0
MEDIA_LEN = 6.0
DUR = 44.0 + CHAT_LEN + MEDIA_LEN
M0 = 37.7 + CHAT_LEN
# gancho (erro no espanhol) -> 6 idiomas -> rajada de erros (fr/ja/zh) -> grátis com 5 vidas -> vidas acabando (en)
#  -> sem vidas: anúncio devolve as 5 -> ou assina (planos reais) -> liga -> final
SCENES = [('hook', 0.0, 4.0), ('picker', 4.0, 10.6), ('montage', 10.6, 15.3), ('start', 15.3, 19.6),
          ('lives', 19.6, 25.2), ('out', 25.2, 29.0), ('plan', 29.0, 33.4), ('liga', 33.4, 37.7), ('chat', 37.7, 37.7 + CHAT_LEN), ('media', M0, M0 + MEDIA_LEN), ('end', M0 + MEDIA_LEN, DUR)]
VOX = [('n1', 4.15), ('n3a', 15.45), ('n3b', 25.4), ('n3c', 29.15), ('n5', 33.5), ('n7', 37.85), ('n8', M0 + 0.15), ('n6', 37.9 + CHAT_LEN + MEDIA_LEN)]
ROBO = [('r1', 10.95), ('r2', 12.65), ('r3', 14.1), ('r4', 19.95), ('r5', 22.3)]
WEB = '/workspace/work/ingles-na-marra/web/'
APPCLIPS = [('audio/robo/insult_es02.mp3', 1.2, 'Errou até o hola, seu jumento!')]
HOOK_TAP = 0.6; HOOK_ERR = 1.2
MONT = [('w-fr', 10.6, 10.9, 'fr', '🇫🇷', 'FRANCÊS'), ('w-ja', 12.35, 12.6, 'ja', '🇯🇵', 'JAPONÊS'), ('w-zh', 13.8, 14.05, 'zh', '🇨🇳', 'CHINÊS')]
LIVES = [('w-en', 19.6, 19.9), ('w-en2', 21.95, 22.25)]
OUT_AD = 27.0      # destaque no botão "Ver anúncio" (nunca é tocado)
OUT_SUB = 28.55    # toque em "Assinar"
LIGA_PAN = 35.1
CHAT_TAP = 37.7 + 1.75   # toque no nome do Leo na lista de alunos
CHAT_SW = 37.7 + 2.15    # troca pra conversa privada
CHAT_BAD = 37.7 + 3.2    # destaque na mensagem com *** (palavrão filtrado)
CHAT_ACTS = 37.7 + 4.4   # destaque em Denunciar / Bloquear contato
MED_REC = M0 + 0.2       # segurando o 🎤 (gravando)
MED_SENT = M0 + 1.75     # solta: áudio vai (troca pra tela com a foto borrada)
MED_TAP = M0 + 2.6       # toca em "Toque pra ver"
MED_REV = M0 + 2.75      # foto revelada
MED_STK = M0 + 4.1       # toca na figurinha: som
MED_STK_SND = 'stickers/r12.mp3'
LANG_ORDER = ['en', 'es', 'fr', 'ru', 'ja', 'zh']
def lang_pops():
    w = dict((x.lower(), o) for x, o in NAR['n1']['words'])
    return [VOX[0][1] + w[n] for n in ['inglês', 'espanhol', 'francês', 'russo', 'japonês', 'chinês']]
LINK = 'is.gd/idiomasnamarraapk'
def vox_spans(): return [(k, s, s + NAR[k]['dur'], NAR[k]['t']) for k, s in VOX]
def robo_spans(): return [(k, s, s + NAR[k]['dur'], NAR[k]['t']) for k, s in ROBO]
