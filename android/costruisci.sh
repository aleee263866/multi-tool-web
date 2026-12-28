#!/bin/sh
# Costruisce e firma android/multi-tool.apk coi pacchetti di Ubuntu: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23.
# La chiave di firma non sta nel repository: CHIAVE=file.jks PASSA=file-con-la-password sh android/costruisci.sh
# Senza la stessa chiave, chi ha già l'app deve toglierla prima di rimetterla.
set -e
cd "$(dirname "$0")"
: "${CHIAVE:?}" "${PASSA:?}"
PIATTAFORMA=/usr/lib/android-sdk/platforms/android-23/android.jar
T=$(mktemp -d)
mkdir -p "$T/classi" "$T/res/drawable"
cp -r res/. "$T/res"
[ -f ../dist/icone/app-192.png ] || { echo "prima: npm run build" >&2; exit 1; }
cp ../dist/icone/app-192.png "$T/res/drawable/icona.png"
aapt package -f -M AndroidManifest.xml -S "$T/res" -I "$PIATTAFORMA" -F "$T/nudo.apk"
javac -nowarn --release 8 -classpath "$PIATTAFORMA" -d "$T/classi" $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/classi"
(cd "$T" && zip -q nudo.apk classes.dex)
zipalign -f 4 "$T/nudo.apk" "$T/allineato.apk"
apksigner sign --ks "$CHIAVE" --ks-pass "file:$PASSA" --out multi-tool.apk "$T/allineato.apk"
rm -rf "$T" multi-tool.apk.idsig
apksigner verify multi-tool.apk
