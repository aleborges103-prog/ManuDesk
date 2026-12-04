set -e
export PATH=/workspace/work/tools/jdk/bin:$PATH
cd /workspace/work/ingles-na-marra
PLAY_CODE=26; PLAY_NAME=2.9.4; TARGET=36; MIN=21
SDK=/workspace/work/android; AJ=$SDK/sdk/pf/android-36/android.jar; AJRES=$SDK/sdk/pf/android-34/android.jar; BT=$SDK/sdk/bt/android-14
BTOOL=/workspace/work/tools/bundletool.jar; L=admob; A=apk; O=build-play
APPID=x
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
