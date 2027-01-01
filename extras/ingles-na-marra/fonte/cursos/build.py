# Gera web/data.js e todos os audios (edge-tts + ffmpeg). Reexecutar e seguro: pula arquivos ja gerados.
# Uso: env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy python3 build.py
import asyncio, hashlib, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import edge_tts
from content import UNITS, INSULTS, PRAISE, LESSON_END, PERFECT, GAME_OVER, GREET, REFILL, TROPHY, DEMOTE, STAY, BOTTOM, SPEAK_BAD, WELCOME, SNOOZE, PAY, PAYWALL, NAME_FIRST, NAME_LAST, TRIAL_END, BEM, MAU_OK
from names import NAMES
from fases import FASES, VOICES, FASE_INTRO, FASE_SOLVED, FASE_FAIL, PONTOS, MES_GRATIS
import re, unicodedata
import build_courses as BC

ROOT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ROOT, 'web'); RAW = os.path.join(ROOT, 'gen', 'raw')
os.makedirs(RAW, exist_ok=True)
for d in ('en', 'robo', 'fase', 'es', 'fr', 'ru', 'ja', 'zh'): os.makedirs(os.path.join(WEB, 'audio', d), exist_ok=True)

ROBOT_FX = ("asetrate=24000*0.92,aresample=24000,atempo=1.087,"
            "flanger=delay=1.5:depth=1.5:regen=20:width=60:speed=0.6,"
            "acrusher=bits=8:mix=0.18:mode=log:aa=1,loudnorm=I=-15:TP=-1.5:LRA=11")
CLEAN_FX = "loudnorm=I=-16:TP=-1.5:LRA=11"
# nomes e trechos que se juntam ao nome: corta silêncio das pontas (emenda sem buraco) e 32 kbps
TRIM = ("silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.03,areverse,"
        "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse,")
NAME_FX = TRIM + ROBOT_FX

def h(s): return hashlib.md5(s.encode()).hexdigest()[:10]

jobs = []  # (text, voice, rate, rawpath, outpath, fx)
course = []
for ui, u in enumerate(UNITS):
    lessons = []
    for li, (title, items) in enumerate(u['lessons']):
        its = []
        for en, pt in items:
            ens = en.split('|'); pts = pt.split('|')
            fn = 'en/' + h(ens[0]) + '.mp3'
            jobs.append((ens[0], 'en-US-GuyNeural', '-5%', os.path.join(RAW, 'en_' + h(ens[0]) + '.mp3'), os.path.join(WEB, 'audio', fn), CLEAN_FX))
            its.append({'en': ens, 'pt': pts, 'a': 'audio/' + fn})
        les = {'t': title, 'items': its}
        if li >= 1:  # exercicios de fala: 2-3 por licao a partir da licao 2 (prioriza frases)
            order = sorted(range(len(items)), key=lambda k: -len(items[k][0].split('|')[0].split()))
            multi = [k for k in order if len(items[k][0].split('|')[0].split()) >= 2]
            les['sp'] = sorted(order[:3] if len(multi) >= 3 else order[:2])
        lessons.append(les)
    course.append({'t': u['t'], 'i': u['i'], 'lessons': lessons})

clips = {}
for cat, arr in (('insult', INSULTS), ('praise', PRAISE), ('end', LESSON_END), ('perfect', PERFECT),
                 ('gameover', GAME_OVER), ('greet', GREET), ('refill', REFILL), ('trophy', TROPHY), ('demote', DEMOTE),
                 ('stay', STAY), ('bottom', BOTTOM), ('speakbad', SPEAK_BAD), ('welcome', WELCOME), ('snooze', SNOOZE), ('pay', PAY), ('paywall', PAYWALL), ('namefirst', NAME_FIRST), ('namelast', NAME_LAST), ('trialend', TRIAL_END), ('fintro', FASE_INTRO), ('fsolved', FASE_SOLVED), ('ffail', FASE_FAIL), ('pontos', PONTOS), ('mesgratis', MES_GRATIS)):
    clips[cat] = []
    for i, t in enumerate(arr):
        fn = 'robo/%s%02d.mp3' % (cat, i + 1)
        jobs.append((t, 'pt-BR-AntonioNeural', '+8%', os.path.join(RAW, 'pt_' + h(t) + '.mp3'), os.path.join(WEB, 'audio', fn), NAME_FX if cat in ('namefirst', 'namelast') else ROBOT_FX))
        c = {'t': t, 'a': 'audio/' + fn}
        if BC.EN_ONLY.search(t): c['L'] = 'en'
        clips[cat].append(c)
# 2026-12-31: Robônzinho do bem (voz mais fofa: tom mais agudo, pouco efeito) + fala do Robôrrento ao confirmar 18 anos
BEM_FX = ("asetrate=24000*1.08,aresample=24000,atempo=0.926,"
          "flanger=delay=1:depth=1:regen=10:width=40:speed=0.5,aecho=0.8:0.6:25:0.2,loudnorm=I=-15:TP=-1.5:LRA=11")
BEMNAME_FX = TRIM + BEM_FX
for cat, arr in BEM.items():
    clips['b' + cat] = []
    for i, t in enumerate(arr):
        fn = 'robo/b%s%02d.mp3' % (cat, i + 1)
        jobs.append((t, 'pt-BR-AntonioNeural|+30Hz', '+4%', os.path.join(RAW, 'bem_' + h(t) + '.mp3'), os.path.join(WEB, 'audio', fn), BEMNAME_FX if cat == 'namelast' else BEM_FX))
        clips['b' + cat].append({'t': t, 'a': 'audio/' + fn})
clips['mauok'] = []
for i, t in enumerate(MAU_OK):
    fn = 'robo/mauok%02d.mp3' % (i + 1)
    jobs.append((t, 'pt-BR-AntonioNeural', '+8%', os.path.join(RAW, 'pt_' + h(t) + '.mp3'), os.path.join(WEB, 'audio', fn), ROBOT_FX))
    clips['mauok'].append({'t': t, 'a': 'audio/' + fn})
for cat, arr in BC.EXTRA_CLIPS.items():
    clips[cat] = []
    for i, t in enumerate(arr):
        fn = 'robo/%s%02d.mp3' % (cat, i + 1)
        jobs.append((t, 'pt-BR-AntonioNeural', '+8%', os.path.join(RAW, 'pt_' + h(t) + '.mp3'), os.path.join(WEB, 'audio', fn), ROBOT_FX))
        clips[cat].append({'t': t, 'a': 'audio/' + fn})
for cat, by in BC.LANG_CLIPS.items():
    for lang, arr in by.items():
        for i, t in enumerate(arr):
            fn = 'robo/%s_%s%02d.mp3' % (cat, lang, i + 1)
            jobs.append((t, 'pt-BR-AntonioNeural', '+8%', os.path.join(RAW, 'pt_' + h(t) + '.mp3'), os.path.join(WEB, 'audio', fn), ROBOT_FX))
            clips[cat].append({'t': t, 'a': 'audio/' + fn, 'L': lang})

# fases especiais: falas em inglês com a voz de cada personagem; pares de mini-jogo reaproveitam o áudio do curso
import copy
enmap = {}
for U in course:
    for L in U['lessons']:
        for it in L['items']: enmap.setdefault(it['en'][0].lower(), it['a'])
fases = copy.deepcopy(FASES)
for F in fases:
    for sc in F['scenes']:
        if sc.get('en'):
            v = VOICES[F['chars'][sc['who']]['v']] if sc.get('who') else VOICES['m']
            fn = 'fase/' + h(v + '|' + sc['en']) + '.mp3'
            jobs.append((sc['en'], v, '-5%', os.path.join(RAW, 'fs_' + h(v + '|' + sc['en']) + '.mp3'), os.path.join(WEB, 'audio', fn), CLEAN_FX))
            sc['a'] = 'audio/' + fn
        if sc.get('pairs'):
            sc['pairs'] = [[e, p, enmap.get(e.lower(), '')] for e, p in sc['pairs']]

# nomes: vocativo de abertura ("Ô Fulano!") e de fechamento ("Fulano!")
os.makedirs(os.path.join(WEB, 'audio', 'nomes'), exist_ok=True)
def nkey(n): return re.sub('[^a-z]', '', unicodedata.normalize('NFD', n.lower()).encode('ascii', 'ignore').decode())
names = {}
for n in NAMES:
    k = nkey(n)
    if k in names: continue
    names[k] = n
    for var, text in (('a', 'Ô ' + n + '!'), ('z', n + '!')):
        fn = 'nomes/%s_%s.mp3' % (k, var)
        jobs.append((text, 'pt-BR-AntonioNeural', '+8%', os.path.join(RAW, 'pt_' + h(text) + '.mp3'), os.path.join(WEB, 'audio', fn), NAME_FX))

# 2.7: cursos dos outros idiomas
courses, cmeta = BC.build(WEB, RAW, CLEAN_FX, jobs)
LESSON_FX = TRIM + "apad=pad_dur=0.12,adelay=60|60," + CLEAN_FX
jobs = [j[:5] + (LESSON_FX,) if j[5] == 'LESSON' else j for j in jobs]

# dedupe jobs by output
seen = set(); uj = []
for j in jobs:
    if j[4] not in seen: seen.add(j[4]); uj.append(j)
jobs = uj

FAILED = []
async def tts_all():
    sem = asyncio.Semaphore(int(os.environ.get('TTS_PAR', '4')))
    async def one(text, voice, rate, raw):
        if os.path.exists(raw) and os.path.getsize(raw) > 1000: return
        async with sem:
            for attempt in range(int(os.environ.get('TTS_TRIES', '6'))):
                try:
                    vv, _, pt = voice.partition('|'); await edge_tts.Communicate(text, vv, rate=rate, pitch=pt or '+0Hz').save(raw)
                    if os.path.getsize(raw) > 1000: return
                except Exception as e:
                    print('retry', text, e, file=sys.stderr)
                await asyncio.sleep(1.5 * (attempt + 1))
            FAILED.append(text)
    await asyncio.gather(*[one(t, v, r, raw) for t, v, r, raw, _, _ in jobs])

BITRATE_TS = 1796228900
NAME_TS = 1796229230  # nomes anteriores a isto: sem corte de silêncio
def fx(job):
    t, v, r, raw, out, f = job
    if os.path.exists(out) and f is LESSON_FX and os.path.getmtime(out) > os.path.getmtime(raw): return
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(raw) and os.path.getmtime(out) > (NAME_TS if f is NAME_FX else BITRATE_TS): return
    br = '32k' if (f is NAME_FX or f is LESSON_FX or f is BEMNAME_FX) else '40k'
    r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', f, '-ar', '24000', '-ac', '1', '-b:a', br, out], capture_output=True)
    if r.returncode != 0:  # áudio curtinho (ex.: uma sílaba) às vezes quebra o corte de silêncio: vai sem corte
        print('fx sem corte:', t, file=sys.stderr)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', CLEAN_FX, '-ar', '24000', '-ac', '1', '-b:a', br, out], check=True)

asyncio.run(tts_all())
if FAILED: print('TTS FALHOU (rode de novo):', len(FAILED), FAILED[:10]); sys.exit(3)
with ThreadPoolExecutor(8) as ex: list(ex.map(fx, jobs))

with open(os.path.join(WEB, 'data.js'), 'w', encoding='utf-8') as f:
    f.write('// gerado por build.py\nwindow.COURSES=' + json.dumps(dict(en=course, **courses), ensure_ascii=False) + ';\nwindow.COURSE=window.COURSES.en;\nwindow.COURSE_META=' + json.dumps(dict(en={'name': 'Inglês', 'flag': '🇺🇸', 'asr': 'en-US', 'tts': 'en-US'}, **cmeta), ensure_ascii=False) + ';\nwindow.CLIPS=' + json.dumps(clips, ensure_ascii=False) + ';\nwindow.FASES=' + json.dumps(fases, ensure_ascii=False) + ';\nwindow.NAMES=' + json.dumps(sorted(names), ensure_ascii=False) + ';\n')

files = sorted('audio/' + os.path.relpath(j[4], os.path.join(WEB, 'audio')) for j in jobs)
files += ['stickers/' + f for f in sorted(os.listdir(os.path.join(WEB, 'stickers'))) if f.endswith(('.webp', '.mp3'))] if os.path.isdir(os.path.join(WEB, 'stickers')) else []  # 2.9.5
with open(os.path.join(WEB, 'assets.json'), 'w') as f: json.dump(files, f)
print('fases:', len(fases), '| falas EN fases:', sum(1 for F in fases for sc in F['scenes'] if sc.get('a')), '| pares sem audio:', sorted({p[0] for F in fases for sc in F['scenes'] for p in sc.get('pairs', []) if not p[2]}))
print('nomes:', len(names), '| fala:', sum(len(l.get('sp', [])) for u in course for l in u['lessons']), '| itens EN:', sum(1 for j in jobs if j[1].startswith('en')), '| clips robo:', {k: len(v) for k, v in clips.items()})
print('cursos:', {k: (len(v), sum(len(L['items']) for U in v for L in U['lessons'])) for k, v in courses.items()})
