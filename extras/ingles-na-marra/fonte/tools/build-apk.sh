#!/bin/bash
KSP=${INM_KS_PASS:-$(cat /workspace/work/ingles-na-marra/.ks-pass 2>/dev/null)}; [ -n "$KSP" ] || { echo "ERRO: defina INM_KS_PASS (senha do keystore)"; exit 1; }  # senha fora do repo público (2027-01-02)
# Gera InglesNaMarra.apk (WebView + anúncio premiado AdMob nativo).
# Requer: JDK em /workspace/work/tools/jdk, aapt+zipalign (apt), SDK em /workspace/work/android,
#         e as bibliotecas do Google Mobile Ads já baixadas/pré-processadas em admob/ (admob/prepare.sh).
# AdMob App ID: apk/admob.properties (ADMOB_APP_ID). O bloco de anúncio vem do painel admin.
set -e
export PATH=/workspace/work/tools/jdk/bin:$PATH
cd /workspace/work/ingles-na-marra
SDK=/workspace/work/android; AJ=$SDK/sdk/pf/android-34/android.jar; BT=$SDK/sdk/bt/android-14; A=apk; L=admob
[ -f $L/libdex/classes.dex ] || bash $L/prepare.sh
APPID=$(grep '^ADMOB_APP_ID=' $A/admob.properties | cut -d= -f2 | tr -d ' \r')
UNIT=$(grep '^ADMOB_REWARDED_DEFAULT=' $A/admob.properties | cut -d= -f2 | tr -d ' \r')
[[ "$APPID" =~ ^ca-app-pub-[0-9]+~[0-9]+$ ]] || { echo "ADMOB_APP_ID inválido em apk/admob.properties"; exit 1; }
echo "AdMob App ID: $APPID $( [ "$APPID" = ca-app-pub-3940256099942544~3347511713 ] && echo '(TESTE do Google)')"
rm -rf $A/assets build; mkdir -p $A/assets build/gen build/classes build/dex build/root
cp -r web/index.html web/app.js web/data.js web/config.js web/supabase.js web/qrcode.js web/icon-192.png web/audio web/stickers $A/assets/
# índice do conteúdo embutido (o atualizador só baixa o que for diferente disso) — mesma lista do publish.sh
python3 tools/webindex.py $A/assets/webfiles.json now $A/assets index.html app.js data.js config.js supabase.js qrcode.js icon-192.png audio stickers
PKG=$(grep -o 'package="[^"]*"' $A/AndroidManifest.xml | cut -d'"' -f2)
python3 $L/merge_manifest.py $A/AndroidManifest.xml $PKG "$APPID" build/AndroidManifest.xml $L/ex/aar/*/
sed -i "s#@ADMOB_REWARDED_DEFAULT@#$UNIT#" build/AndroidManifest.xml
S=""; for d in $L/libres/*; do S="$S -S $d"; done
aapt package -f -m -J build/gen -M build/AndroidManifest.xml -S $A/res $S --auto-add-overlay \
  --extra-packages $(sed 's/:$//' $L/extrapk.txt) -A $A/assets -I $AJ -F build/base.apk -0 mp3
CP=$AJ:$(ls $L/ex/jars/*.jar | tr '\n' ':')
javac -nowarn --release 8 -classpath $CP -d build/classes $(find $A/src upd-src/br build/gen -name '*.java') 2>&1 | grep -v -i "warning\|note:" || true
java -cp $SDK/r8.jar com.android.tools.r8.D8 --release --min-api 21 --lib $AJ $(for j in $L/ex/jars/*.jar; do echo --classpath $j; done) \
  --output build/dex $(find build/classes -name '*.class') 2>&1 | grep -v "^Warning\|^Info\|Missing class\|^\s*$" || true
cp build/base.apk build/u.apk
# classes.dex = app; classes2..N.dex = Google Mobile Ads + androidx (multidex nativo, Android 5+)
i=2; for f in $(ls $L/libdex/*.dex | sort -V); do cp $f build/dex/classes$i.dex; i=$((i+1)); done
(cd build/dex && zip -q -j ../u.apk classes*.dex)
cp $L/props/*.properties build/root/ && (cd build/root && zip -q ../u.apk *.properties)
zipalign -f -p 4 build/u.apk build/aligned.apk
[ -f inglesnamarra.keystore ] || { echo "keystore inglesnamarra.keystore sumiu"; exit 1; }
java -jar $BT/lib/apksigner.jar sign --ks inglesnamarra.keystore --ks-pass pass:"$KSP" --key-pass pass:"$KSP" --ks-key-alias inm --out build/InglesNaMarra.apk build/aligned.apk
java -jar $BT/lib/apksigner.jar verify -v --print-certs build/InglesNaMarra.apk | head -8
aapt dump badging build/InglesNaMarra.apk | head -4
ls -la build/InglesNaMarra.apk
