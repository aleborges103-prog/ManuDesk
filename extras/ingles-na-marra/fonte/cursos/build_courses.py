# -*- coding: utf-8 -*-
# 2.7: cursos de outros idiomas (espanhol, francês, russo, japonês, chinês) para o build.py.
# Cada item vira {en:[alvo...], pt:[...], a:audio, h:dica PT-BR, r:[formas latinas aceitas ao digitar], k:1 (alfabeto)}.
# O campo continua se chamando "en" (= idioma do curso) pra não mexer no resto do app.
import hashlib, re, unicodedata
import course_es, course_fr, course_ru, course_ja, course_zh

META = {
 'es': {'name': 'Espanhol', 'flag': '🇪🇸', 'voice': 'es-ES-AlvaroNeural', 'asr': 'es-ES', 'tts': 'es-ES', 'mod': course_es},
 'fr': {'name': 'Francês', 'flag': '🇫🇷', 'voice': 'fr-FR-HenriNeural', 'asr': 'fr-FR', 'tts': 'fr-FR', 'mod': course_fr},
 'ru': {'name': 'Russo', 'flag': '🇷🇺', 'voice': 'ru-RU-DmitryNeural', 'asr': 'ru-RU', 'tts': 'ru-RU', 'mod': course_ru},
 'ja': {'name': 'Japonês', 'flag': '🇯🇵', 'voice': 'ja-JP-KeitaNeural', 'asr': 'ja-JP', 'tts': 'ja-JP', 'mod': course_ja},
 'zh': {'name': 'Chinês', 'flag': '🇨🇳', 'voice': 'zh-CN-YunxiNeural', 'asr': 'zh-CN', 'tts': 'zh-CN', 'mod': course_zh},
}

def h10(s): return hashlib.md5(s.encode()).hexdigest()[:10]

# ---------- russo: transliteração padrão (aceita ao digitar) ----------
RU = dict(zip('абвгдеёжзийклмнопрстуфхцчшщъыьэюя', ['a', 'b', 'v', 'g', 'd', 'e', 'yo', 'zh', 'z', 'i', 'y', 'k', 'l', 'm', 'n', 'o', 'p', 'r', 's', 't', 'u', 'f', 'kh', 'ts', 'ch', 'sh', 'shch', '', 'y', '', 'e', 'yu', 'ya']))
def ru_lat(s): return ''.join(RU.get(c, RU.get(c.lower(), c)) for c in s.lower())

# ---------- japonês: kana -> romaji Hepburn ----------
K = {}
_rows = {'': 'aiueo', 'k': 'かきくけこ', 's': 'さしすせそ', 't': 'たちつてと', 'n': 'なにぬねの', 'h': 'はひふへほ', 'm': 'まみむめも', 'r': 'らりるれろ',
         'g': 'がぎぐげご', 'z': 'ざじずぜぞ', 'd': 'だぢづでど', 'b': 'ばびぶべぼ', 'p': 'ぱぴぷぺぽ'}
for c, v in zip('あいうえお', 'aiueo'): K[c] = v
for cons, chars in _rows.items():
    if not cons: continue
    for ch, v in zip(chars, 'aiueo'): K[ch] = cons + v
K.update({'し': 'shi', 'ち': 'chi', 'つ': 'tsu', 'ふ': 'fu', 'じ': 'ji', 'ぢ': 'ji', 'づ': 'zu', 'や': 'ya', 'ゆ': 'yu', 'よ': 'yo', 'わ': 'wa', 'を': 'o', 'ん': 'n',
          'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o', 'ゔ': 'vu'})
SMALL = {'ゃ': 'ya', 'ゅ': 'yu', 'ょ': 'yo'}
SPECIAL = {'こんにちは': 'konnichiwa', 'こんばんは': 'konbanwa', 'では': 'dewa', 'は': 'wa', 'へ': 'e', 'を': 'o'}
def kata2hira(s): return ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)
def is_kana(s): return all(('\u3040' <= c <= '\u30ff') or c in ' 、。?？!！,.' for c in s)
def ja_word(w):
    w0 = w.strip('、。?？!！,. ')
    if w0 in SPECIAL: return SPECIAL[w0]
    s = kata2hira(w0); out = ''; i = 0; gem = False
    while i < len(s):
        c = s[i]
        if c == 'っ': gem = True; i += 1; continue
        if c == 'ー': out += out[-1:] if out else ''; i += 1; continue
        r = K.get(c, '')
        if i + 1 < len(s) and s[i + 1] in SMALL and r:
            sm = SMALL[s[i + 1]]
            r = r[:-1] + sm[1:] if r in ('shi', 'chi', 'ji') else r[:-1] + sm
            i += 1
        if gem and r: r = ('t' + r) if r.startswith('ch') else (r[0] + r); gem = False
        out += r; i += 1
    return out
def ja_rom(s):  # romaji simples (sem mácron), palavras separadas por espaço
    return ' '.join(ja_word(w) for w in s.split() if ja_word(w))
def ja_hint(s):
    r = ja_rom(s)
    return re.sub(r'ou', 'ō', re.sub(r'uu', 'ū', re.sub(r'aa', 'ā', re.sub(r'ii(?=\b|[^i])', 'ī', re.sub(r'ee', 'ē', r))))).replace('oo', 'ō')

# ---------- chinês: pinyin ----------
from pypinyin import pinyin, Style
def zh_word(w, fix):
    w0 = re.sub(r'[?？!！,，。.]', '', w)
    if not w0: return ''
    if w0 in fix: return fix[w0]
    if re.fullmatch(r'[0-9]+', w0): return ''
    return ''.join(x[0] for x in pinyin(w0, style=Style.TONE, heteronym=False))
def zh_pin(s, fix):
    return ' '.join(p for p in (zh_word(w, fix) for w in s.split()) if p)
def has_han(s): return any('\u4e00' <= c <= '\u9fff' for c in s)

def build(WEB, RAW, CLEAN_FX, jobs):
    """Monta window.COURSES[lang] (sem o inglês) e acrescenta os jobs de áudio. Retorna (courses, meta)."""
    courses, meta = {}, {}
    for code, M in META.items():
        mod = M['mod']; fix = getattr(mod, 'PINYIN_FIX', {})
        units = []
        for ui, u in enumerate(mod.UNITS):
            lessons = []
            for li, L in enumerate(u['lessons']):
                title, items = L[0], L[1]; kana = len(L) > 2 and L[2] == 'k'
                its = []
                for item in items:
                    tg, pt = item[0], item[1]; hint = item[2] if len(item) > 2 else ''
                    tgs = tg.split('|'); pts = pt.split('|')
                    main = tgs[0]
                    say = main.replace(' ', '') if code in ('ja', 'zh') else main
                    fn = code + '/' + h10(code + '|' + say) + '.mp3'
                    rate = '-15%' if kana else '-8%'
                    jobs.append((say, M['voice'], rate, RAW + '/' + code + '_' + h10(rate + say) + '.mp3', WEB + '/audio/' + fn, 'LESSON'))
                    it = {'en': tgs, 'pt': pts, 'a': 'audio/' + fn}
                    lat = []
                    if code == 'ru':
                        lat = [ru_lat(t) for t in tgs]
                    elif code == 'ja':
                        lat = [ja_rom(t) for t in tgs if is_kana(t)]
                        if not hint and not kana: hint = ja_hint(main)
                    elif code == 'zh':
                        lat = [zh_pin(t, fix) for t in tgs if has_han(t)]
                        if not hint and not kana: hint = zh_pin(main, fix)
                    lat = [x for x in dict.fromkeys(lat) if x]
                    if lat and not kana: it['r'] = lat
                    if hint and not kana: it['h'] = hint
                    if kana: it['k'] = 1
                    its.append(it)
                les = {'t': title, 'items': its}
                if kana: les['k'] = 1
                elif li >= 1:
                    def nw(t): return len(t.split()) if code not in ('ja', 'zh') else len(t.split())
                    order = sorted(range(len(items)), key=lambda k: -nw(items[k][0].split('|')[0]))
                    multi = [k for k in order if nw(items[k][0].split('|')[0]) >= 2]
                    les['sp'] = sorted(order[:3] if len(multi) >= 3 else order[:2])
                lessons.append(les)
            units.append({'t': u['t'], 'i': u['i'], 'lessons': lessons})
        courses[code] = units
        meta[code] = {'name': M['name'], 'flag': M['flag'], 'asr': M['asr'], 'tts': M['tts']}
    return courses, meta

# Xingamentos extras por idioma (só tocam no curso daquele idioma). Regra: xinga só o aluno, nada de povo/país/raça/religião/política.
LANG_CLIPS = {
 'insult': {
  'es': ["Teu espanhol tá pior que portunhol de turista perdido, seu mula!", "Errou até o hola, seu jumento!", "Com esse espanhol tu não pede nem um café, seu cabeça de bagre!", "Isso não é espanhol, é grunhido, seu ogro!", "Teu espanhol tem menos sinal que celular no mato!", "Que espanhol de quinta, seu bosta!"],
  'fr': ["Teu francês tá mais enferrujado que eu, seu mula!", "Errou até o bonjour, seu jumento!", "Com esse francês tu não pede nem um pão, seu cabeça de bagre!", "Isso não é francês, é engasgo, seu ogro!", "Teu biquinho de francês tá torto, seu bosta!", "Que francês de quinta categoria, seu mané!"],
  'ru': ["Teu russo tá mais embolado que fone no bolso, seu mula!", "Errou até o privet, seu jumento!", "Tu lê russo igual quem lê bula de cabeça pra baixo, seu cabeça de bagre!", "Isso não é russo, é tropeço na língua, seu ogro!", "Essas letras não mordem, seu medroso! Lê direito!", "Que russo de quinta, seu bosta!"],
  'ja': ["Teu japonês tá uma vergonha, seu mula!", "Errou até o konnichiwa, seu jumento!", "Tu confunde hiragana igual confunde o dia da semana, seu cabeça de bagre!", "Isso não é japonês, é chute, seu ogro!", "Até minha calculadora lê kana melhor que tu!", "Que japonês de quinta, seu bosta!"],
  'zh': ["Teu chinês tá desafinado, seu mula! Tom errado!", "Errou até o nǐ hǎo, seu jumento!", "Tu trocou o tom e chamou tua mãe de cavalo, seu cabeça de bagre!", "Isso não é mandarim, é chute, seu ogro!", "Teus tons tão mais tortos que antena de rádio velho!", "Que chinês de quinta, seu bosta!"],
 },
 'speakbad': {
  'es': ["Isso foi espanhol ou tu engasgou com farofa?", "Fala espanhol direito, seu enrolado!"],
  'fr': ["Isso foi francês ou tu tava gargarejando?", "Faz o biquinho direito, seu preguiçoso!"],
  'ru': ["Isso foi russo ou tu espirrou?", "Fala com vontade, seu mole! Russo não é sussurro!"],
  'ja': ["Isso foi japonês ou tu tava bocejando?", "Fala direito, seu enrolado! Cada sílaba conta!"],
  'zh': ["Teu tom foi pro espaço, seu desafinado!", "Isso foi mandarim ou tu tava cantando pagode?"],
 },
}
# frases do robô que falam do inglês: só tocam no curso de inglês
EN_ONLY = re.compile(r'ingl[eê]s|hello|londres|miami|disney', re.I)

# 2.7: falas novas do robô (todas as línguas)
EXTRA_CLIPS = {
 'exit': ["Vai fugir, é? Tem certeza que quer sair?", "Já vai embora, arregão? Fica mais um pouco!", "Vai me deixar falando sozinho? Tem certeza?"],
 'quitlesson': ["Sair da lição? Vai perder o progresso dela, hein!", "Vai largar a lição no meio, seu mole? Perde tudo dela!"],
}
