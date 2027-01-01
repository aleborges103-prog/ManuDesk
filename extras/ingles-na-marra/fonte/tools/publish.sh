#!/bin/bash
# Publica no repo ManuDesk (extras/) o que foi gerado por build-apk.sh / admin-apk/build-admin-apk.sh:
#   - conteúdo web (o que o APK puxa sozinho, sem reinstalar) + web-app.json / web-admin.json (índices com SHA-256)
#   - APKs + version.json (o que faz o app mostrar "Nova versão disponível")
# Tudo automático: versionCode/versionName/tamanho/SHA-256 saem dos APKs; notas vêm de release-notes.json.
# Mudou só HTML/JS/lição/áudio? Roda só ./publish.sh (sem gerar APK): o índice ganha v novo e os apps baixam na próxima abertura.
# Mudou código Java/manifesto/permissão? Sobe android:versionCode no manifesto, gera o APK e roda ./publish.sh.
# Se o JS novo depender de ponte nativa nova, suba WEB_MIN_CODE_* abaixo pro versionCode do APK que tem a ponte.
# Depois: cd $R && git add -A extras && git add -f extras/ingles-na-marra/icon-*.png && git commit && git push mine manudesk-main:main
set -e
cd /workspace/work/ingles-na-marra
R=${R:-/workspace/work/manudesk/src}; D=$R/extras/ingles-na-marra  # R=outro/clone ./publish.sh para publicar num clone separado
# 2026-12-31: o clone tem que estar em dia com o remoto (em 2026-12-12 estava atrás). Busca e avança (ff-only); se divergiu, para.
( cd $R && git fetch -q mine && if ! git merge-base --is-ancestor mine/main HEAD; then
    [ -z "$(git status --porcelain)" ] || { echo "ERRO: clone $R tem mudanças locais e está atrás de mine/main. Resolva antes."; exit 1; }
    git merge --ff-only mine/main || git rebase mine/main || { echo "ERRO: não deu pra atualizar $R com mine/main"; exit 1; }
  fi )
WEB_MIN_CODE_APP=5      # 1º APK do aluno com o atualizador (2.3)
WEB_MIN_CODE_ADMIN=7    # 1º APK admin com o atualizador (1.6)
RAW=https://raw.githubusercontent.com/aleborges103-prog/ManuDesk/main/extras
APPF="index.html app.js data.js config.js supabase.js qrcode.js icon-192.png audio stickers"
ADMF="admin.html config.js supabase.js qrcode.js icon-192.png comercial/comercial.js"
# 1) conteúdo web
for f in index.html app.js data.js config.js supabase.js qrcode.js icon-192.png icon-512.png admin.html manifest.json sw.js assets.json; do [ -f web/$f ] && cp web/$f $D/; done
rm -rf $D/audio && cp -r web/audio $D/audio
rm -rf $D/stickers && cp -r web/stickers $D/stickers   # 2.9.5: figurinhas do Robô (webp + mp3)
mkdir -p $D/comercial && cp comercial/cf/pub/comercial.js $D/comercial/
python3 tools/webindex.py $D/web-app.json keep:apk/assets/webfiles.json,$D/web-app.json $D $APPF
python3 tools/webindex.py $D/web-admin.json keep:admin-apk/assets/webfiles.json,$D/web-admin.json $D $ADMF
# 2) APKs (se gerados)
[ -f build/InglesNaMarra.apk ] && cp build/InglesNaMarra.apk $R/extras/InglesNaMarra.apk
[ -f build-admin/InglesNaMarraAdmin.apk ] && cp build-admin/InglesNaMarraAdmin.apk $R/extras/InglesNaMarraAdmin.apk
# 3) version.json
python3 - "$R" "$D" "$RAW" $WEB_MIN_CODE_APP $WEB_MIN_CODE_ADMIN <<'PY'
import sys, json, hashlib, os, subprocess, re
R, D, RAW, mapp, madm = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
notes = json.load(open('release-notes.json'))
import shutil, glob
try: OLD = json.load(open(D + '/version.json'))
except Exception: OLD = {}
AAPT = shutil.which('aapt') or next(iter(sorted(glob.glob('/workspace/**/build-tools/*/aapt', recursive=True) + glob.glob('/opt/**/build-tools/*/aapt', recursive=True), reverse=True)), None)
def apk(path, kind):
    sha = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    old = OLD.get(kind) or {}
    if old.get('sha256') == sha:  # APK não mudou: reaproveita a entrada (não precisa de aapt)
        return old
    if not AAPT: sys.exit('ERRO: APK %s mudou e não achei o aapt para ler o versionCode' % path)
    b = subprocess.run([AAPT, 'dump', 'badging', path], capture_output=True, text=True).stdout
    m = re.search(r"versionCode='(\d+)' versionName='([^']*)'", b)
    if not m: sys.exit('ERRO: aapt não leu ' + path)
    return {"versionCode": int(m.group(1)), "versionName": m.group(2), "apk": RAW + '/' + os.path.basename(path),
            "size": os.path.getsize(path), "sha256": sha, "notes": notes.get(kind, "")}
v = {"app": apk(R + '/extras/InglesNaMarra.apk', 'app'), "admin": apk(R + '/extras/InglesNaMarraAdmin.apk', 'admin'),
     "web": {"app": {"v": json.load(open(D + '/web-app.json'))['v'], "minCode": mapp, "index": "web-app.json"},
             "admin": {"v": json.load(open(D + '/web-admin.json'))['v'], "minCode": madm, "index": "web-admin.json"}}}
tmp = D + '/version.json.tmp'; json.dump(v, open(tmp, 'w'), indent=1, ensure_ascii=False); json.load(open(tmp)); os.replace(tmp, D + '/version.json')  # grava inteiro ou nada
print(json.dumps(v, indent=1, ensure_ascii=False))
PY
cd $R && git status --short extras | head -20
