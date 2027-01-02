#!/bin/bash
KSP=${INM_KS_PASS:-$(cat /workspace/work/ingles-na-marra/.ks-pass 2>/dev/null)}; [ -n "$KSP" ] || { echo "ERRO: defina INM_KS_PASS (senha do keystore)"; exit 1; }  # senha fora do repo público (2027-01-02)
# Gera o Android App Bundle (AAB) do Idiomas na Marra (ex-Inglês na Marra) para o GOOGLE PLAY, sem Gradle.
#   - mesmo pacote br.inglesnamarra.app, versionCode do Play (PLAY_CODE abaixo), targetSdk 36
#   - SEM auto-atualização: sem REQUEST_INSTALL_PACKAGES, sem UpdProvider, sem baixar APK nem conteúdo web (Updater stub)
#   - edge-to-edge (Flavor.PLAY=true em play/src) e enableOnBackInvokedCallback=true + OnBackInvokedCallback (voltar vai pro JS também no voltar preditivo)
#   - assinado com a chave de UPLOAD = inglesnamarra.keystore (alias inm). No Play, ative "Assinatura de apps do Google Play".
# O APK de sideload (build-apk.sh) não muda.
# Requer: JDK (tools/jdk), aapt2 (apt, com --proto-format), android-36 android.jar, bundletool (tools/bundletool.jar), admob/ preparado.
set -e
export PATH=/workspace/work/tools/jdk/bin:$PATH
cd /workspace/work/ingles-na-marra
PLAY_CODE=28; PLAY_NAME=2.9.5; TARGET=36; MIN=21
SDK=/workspace/work/android; AJ=$SDK/sdk/pf/android-36/android.jar; AJRES=$SDK/sdk/pf/android-34/android.jar; BT=$SDK/sdk/bt/android-14
BTOOL=/workspace/work/tools/bundletool.jar; L=admob; A=apk; O=build-play
[ -f $AJ ] || { echo "falta $AJ (platform-36_r02.zip de dl.google.com/android/repository)"; exit 1; }
[ -f $BTOOL ] || curl -sL -o $BTOOL https://github.com/google/bundletool/releases/download/1.18.1/bundletool-all-1.18.1.jar
[ -f $L/libdex/classes.dex ] || bash $L/prepare.sh
APPID=$(grep '^ADMOB_APP_ID=' $A/admob.properties | cut -d= -f2 | tr -d ' \r')
UNIT=$(grep '^ADMOB_REWARDED_DEFAULT=' $A/admob.properties | cut -d= -f2 | tr -d ' \r')
rm -rf $O; mkdir -p $O/assets $O/gen $O/classes $O/dex $O/flat $O/mod
# conteúdo web embutido (sem webfiles.json: o Play não atualiza conteúdo por fora)
cp -r web/index.html web/app.js web/data.js web/config.js web/supabase.js web/qrcode.js web/icon-192.png web/audio web/stickers $O/assets/
# manifesto do Play
python3 - $A/AndroidManifest.xml $O/play-manifest.xml $PLAY_CODE $PLAY_NAME $TARGET $MIN <<'PY'
import sys, xml.etree.ElementTree as ET
A='{http://schemas.android.com/apk/res/android}'; ET.register_namespace('android', A[1:-1])
src, out, code, name, tgt, mn = sys.argv[1:]
r = ET.parse(src).getroot()
r.set(A+'versionCode', code); r.set(A+'versionName', name)
u = r.find('uses-sdk'); u.set(A+'minSdkVersion', mn); u.set(A+'targetSdkVersion', tgt)
for p in r.findall('uses-permission'):
    if p.get(A+'name') == 'android.permission.REQUEST_INSTALL_PACKAGES': r.remove(p)
app = r.find('application')
for c in list(app):
    if c.tag == 'provider' and 'upd' in (c.get(A+'name') or ''): app.remove(c)
app.set(A+'enableOnBackInvokedCallback', 'true')
app.set(A+'allowBackup', 'false')   # sessão/login não vai pro backup do Google (coerente com a Segurança dos dados)
ET.ElementTree(r).write(out, encoding='utf-8', xml_declaration=True)
PY
PKG=br.inglesnamarra.app
python3 $L/merge_manifest.py $O/play-manifest.xml $PKG "$APPID" $O/AndroidManifest.xml $L/ex/aar/*/
sed -i "s#@ADMOB_REWARDED_DEFAULT@#$UNIT#" $O/AndroidManifest.xml
grep -q REQUEST_INSTALL_PACKAGES $O/AndroidManifest.xml && { echo "ERRO: REQUEST_INSTALL_PACKAGES no manifesto do Play"; exit 1; }
# recursos (aapt2, formato proto exigido pelo AAB)
aapt2 compile --dir $A/res -o $O/flat/app.zip
R=""; for d in $L/libres/*; do n=$(basename $d); aapt2 compile --dir $d -o $O/flat/$n.zip; R="$R -R $O/flat/$n.zip"; done
# aapt2 do Debian (2.19, único que roda em aarch64) não lê o resources.arsc do android-36 → recursos ligados contra a API 34;
# código compila contra a API 36 e o manifesto declara targetSdk 36 (é o que o Play verifica).
aapt2 link --proto-format -o $O/res.zip -I $AJRES --manifest $O/AndroidManifest.xml \
  --min-sdk-version $MIN --target-sdk-version $TARGET --version-code $PLAY_CODE --version-name $PLAY_NAME \
  --auto-add-overlay $O/flat/app.zip $R --java $O/gen --extra-packages $(sed 's/:$//' $L/extrapk.txt) -A $O/assets
# código: Main (Flavor.PLAY=true) + Updater stub
SRC="$(find $A/src -name '*.java' ! -name Flavor.java) $(find play/src play/upd-stub $O/gen -name '*.java')"
CP=$AJ:$(ls $L/ex/jars/*.jar | tr '\n' ':')
javac -nowarn --release 8 -classpath $CP -d $O/classes $SRC 2>&1 | grep -v -i "warning\|note:" || true
java -cp $SDK/r8.jar com.android.tools.r8.D8 --release --min-api $MIN --lib $AJ $(for j in $L/ex/jars/*.jar; do echo --classpath $j; done) \
  --output $O/dex $(find $O/classes -name '*.class') 2>&1 | grep -v "^Warning\|^Info\|Missing class\|^\s*$" || true
i=2; for f in $(ls $L/libdex/*.dex | sort -V); do cp $f $O/dex/classes$i.dex; i=$((i+1)); done
# módulo base no layout do bundletool: manifest/ dex/ res/ assets/ root/ resources.pb
(cd $O/mod && unzip -q ../res.zip && mkdir -p manifest dex root && mv AndroidManifest.xml manifest/ && cp ../dex/*.dex dex/ && cp ../../$L/props/*.properties root/)
(cd $O/mod && zip -q -r ../base.zip .)
cat > $O/BundleConfig.json <<'J'
{"compression": {"uncompressedGlob": ["assets/audio/**"]}}
J
java -jar $BTOOL build-bundle --modules=$O/base.zip --output=$O/InglesNaMarra-play.aab --config=$O/BundleConfig.json --overwrite
# assinatura de upload (AAB = jarsigner)
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore inglesnamarra.keystore -storepass "$KSP" -keypass "$KSP" \
  $O/InglesNaMarra-play.aab inm >/dev/null
jarsigner -verify $O/InglesNaMarra-play.aab | tail -1
java -jar $BTOOL validate --bundle=$O/InglesNaMarra-play.aab >/dev/null && echo "bundletool validate: OK"
# teste: APK universal gerado a partir do AAB (o que o Play faria) — confere manifesto
java -jar $BTOOL build-apks --bundle=$O/InglesNaMarra-play.aab --output=$O/test.apks --mode=universal --overwrite --aapt2=$(command -v aapt2) \
  --ks=inglesnamarra.keystore --ks-pass=pass:"$KSP" --ks-key-alias=inm --key-pass=pass:"$KSP"
(cd $O && rm -rf u && mkdir u && cd u && unzip -q ../test.apks universal.apk)
aapt dump badging $O/u/universal.apk | grep -E "^package|sdkVersion|targetSdk|uses-permission"
mkdir -p playstore/out && cp $O/InglesNaMarra-play.aab playstore/out/
ls -la playstore/out/InglesNaMarra-play.aab
