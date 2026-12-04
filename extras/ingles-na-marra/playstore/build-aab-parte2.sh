set -e
export PATH=/workspace/work/tools/jdk/bin:$PATH
cd /workspace/work/ingles-na-marra
PLAY_CODE=22; PLAY_NAME=2.9.2; TARGET=36; MIN=21
SDK=/workspace/work/android; AJ=$SDK/sdk/pf/android-36/android.jar; AJRES=$SDK/sdk/pf/android-34/android.jar; BT=$SDK/sdk/bt/android-14
BTOOL=/workspace/work/tools/bundletool.jar; L=admob; A=apk; O=build-play
# assinatura de upload (AAB = jarsigner)
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore inglesnamarra.keystore -storepass inglesnamarra -keypass inglesnamarra \
  $O/InglesNaMarra-play.aab inm >/dev/null
jarsigner -verify $O/InglesNaMarra-play.aab | tail -1
java -jar $BTOOL validate --bundle=$O/InglesNaMarra-play.aab >/dev/null && echo "bundletool validate: OK"
# teste: APK universal gerado a partir do AAB (o que o Play faria) — confere manifesto
java -jar $BTOOL build-apks --bundle=$O/InglesNaMarra-play.aab --output=$O/test.apks --mode=universal --overwrite --aapt2=$(command -v aapt2) \
  --ks=inglesnamarra.keystore --ks-pass=pass:inglesnamarra --ks-key-alias=inm --key-pass=pass:inglesnamarra
(cd $O && rm -rf u && mkdir u && cd u && unzip -q ../test.apks universal.apk)
aapt dump badging $O/u/universal.apk | grep -E "^package|sdkVersion|targetSdk|uses-permission"
mkdir -p playstore/out && cp $O/InglesNaMarra-play.aab playstore/out/
ls -la playstore/out/InglesNaMarra-play.aab
