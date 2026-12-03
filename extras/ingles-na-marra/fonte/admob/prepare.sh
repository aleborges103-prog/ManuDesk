#!/bin/bash
# Baixa o Google Mobile Ads SDK 23.6.0 (play-services-ads) + dependências do Google Maven e prepara para o build sem Gradle:
# m2/ (cache), ex/aar (AARs abertos), ex/jars (classes), libres/ (recursos, <id> convertido pro aapt1), libdex/ (pré-dex), props/.
set -e
export PATH=/workspace/work/tools/jdk/bin:$PATH
cd /workspace/work/ingles-na-marra/admob
SDK=/workspace/work/android; AJ=$SDK/sdk/pf/android-34/android.jar
python3 resolve.py com.google.android.gms:play-services-ads:23.6.0 androidx.core:core:1.13.1 androidx.core:core-ktx:1.13.1 >/dev/null
python3 fetch.py
rm -rf libres && mkdir libres && for d in ex/aar/*/; do n=$(basename $d); [ -d $d/res ] && [ "$(ls $d/res)" ] && cp -r $d/res libres/$n; done
find libres -name '*.xml' -exec sed -i -E 's#<id name="([^"]+)"\s*/>#<item type="id" name="\1"/>#g' {} +
for d in ex/aar/*/; do p=$(grep -o 'package="[^"]*"' $d/AndroidManifest.xml | cut -d'"' -f2); [ -s $d/R.txt ] && echo -n "$p:"; done > extrapk.txt
rm -rf props && mkdir props && for j in ex/jars/*.jar; do unzip -o -q -j $j '*.properties' -x 'META-INF/*' -d props 2>/dev/null || true; done
rm -rf libdex && mkdir libdex
java -Xmx3g -cp $SDK/r8.jar com.android.tools.r8.D8 --release --min-api 21 --lib $AJ --output libdex ex/jars/*.jar 2>&1 | grep -v "^Info\|^Classes with\|^Warning\|^\s*$" || true
ls -la libdex
