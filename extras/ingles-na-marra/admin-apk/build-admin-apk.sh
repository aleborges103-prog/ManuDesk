#!/bin/bash
KSP=${INM_KS_PASS:-$(cat /workspace/work/ingles-na-marra/.ks-pass 2>/dev/null)}; [ -n "$KSP" ] || { echo "ERRO: defina INM_KS_PASS (senha do keystore)"; exit 1; }  # senha fora do repo público (2027-01-02)
# Gera InglesNaMarraAdmin.apk (WebView com admin.html local). Mesmo toolchain/keystore do build-apk.sh do app.
set -e
export PATH=/workspace/work/tools/jdk/bin:$PATH
cd /workspace/work/ingles-na-marra
SDK=/workspace/work/android; AJ=$SDK/sdk/pf/android-34/android.jar; BT=$SDK/sdk/bt/android-14; A=admin-apk; B=build-admin
rm -rf $A/assets $B; mkdir -p $A/assets $B/gen $B/classes $B/dex
cp web/admin.html web/config.js web/supabase.js web/qrcode.js web/icon-192.png $A/assets/
mkdir -p $A/assets/comercial && cp comercial/cf/pub/comercial.js $A/assets/comercial/   # o resto do comercial vem do GitHub (raw main)
python3 tools/webindex.py $A/assets/webfiles.json now $A/assets admin.html config.js supabase.js qrcode.js icon-192.png comercial/comercial.js
aapt package -f -m -J $B/gen -M $A/AndroidManifest.xml -S $A/res -A $A/assets -I $AJ -F $B/base.apk
javac -nowarn --release 8 -classpath $AJ -d $B/classes $(find $A/src upd-src/br $B/gen -name '*.java') 2>&1 | grep -v -i "warning\|note:" || true
java -cp $SDK/r8.jar com.android.tools.r8.D8 --min-api 21 --lib $AJ --output $B/dex $(find $B/classes -name '*.class')
cp $B/base.apk $B/u.apk
(cd $B/dex && zip -q -j ../u.apk classes.dex)
zipalign -f -p 4 $B/u.apk $B/aligned.apk
java -jar $BT/lib/apksigner.jar sign --ks inglesnamarra.keystore --ks-pass pass:"$KSP" --key-pass pass:"$KSP" --ks-key-alias inm --out $B/InglesNaMarraAdmin.apk $B/aligned.apk
java -jar $BT/lib/apksigner.jar verify -v --print-certs $B/InglesNaMarraAdmin.apk
aapt dump badging $B/InglesNaMarraAdmin.apk
ls -la $B/InglesNaMarraAdmin.apk
