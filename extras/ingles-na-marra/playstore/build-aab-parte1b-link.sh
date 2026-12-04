set -e
export PATH=/workspace/work/tools/jdk/bin:$PATH
cd /workspace/work/ingles-na-marra
PLAY_CODE=22; PLAY_NAME=2.9.2; TARGET=36; MIN=21
SDK=/workspace/work/android; AJ=$SDK/sdk/pf/android-36/android.jar; AJRES=$SDK/sdk/pf/android-34/android.jar; BT=$SDK/sdk/bt/android-14
BTOOL=/workspace/work/tools/bundletool.jar; L=admob; A=apk; O=build-play
# recursos (aapt2, formato proto exigido pelo AAB)
aapt2 compile --dir $A/res -o $O/flat/app.zip
R=""; for d in $L/libres/*; do n=$(basename $d); aapt2 compile --dir $d -o $O/flat/$n.zip; R="$R -R $O/flat/$n.zip"; done
# aapt2 do Debian (2.19, único que roda em aarch64) não lê o resources.arsc do android-36 → recursos ligados contra a API 34;
# código compila contra a API 36 e o manifesto declara targetSdk 36 (é o que o Play verifica).
aapt2 link --proto-format -o $O/res.zip -I $AJRES --manifest $O/AndroidManifest.xml \
  --min-sdk-version $MIN --target-sdk-version $TARGET --version-code $PLAY_CODE --version-name $PLAY_NAME \
  --auto-add-overlay $O/flat/app.zip $R --java $O/gen --extra-packages $(sed 's/:$//' $L/extrapk.txt) -A $O/assets
