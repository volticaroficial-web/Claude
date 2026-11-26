#!/usr/bin/env bash
# Injeta o Android Auto (Car App Library, categoria POI/recarga) no projeto Capacitor em android/.
# Idempotente.
set -euo pipefail
[ -d "android" ] || { echo "android/ não existe. Rode 'bunx cap add android' antes."; exit 1; }
SCAFFOLD="android-car-scaffold"
MAIN="android/app/src/main"
PKG_DIR="$MAIN/java/br/com/volticar/hub/car"
mkdir -p "$PKG_DIR" "$MAIN/res/xml"
cp -v "$SCAFFOLD"/java/br/com/volticar/hub/car/*.java "$PKG_DIR/"
cp -v "$SCAFFOLD/res/xml/automotive_app_desc.xml" "$MAIN/res/xml/automotive_app_desc.xml"

python3 scripts/android-car-manifest.py configure "$MAIN/AndroidManifest.xml"
python3 - <<'PYEOF'
import re
g = "android/app/build.gradle"
s = open(g).read()
for dep in ['implementation "androidx.car.app:app:1.4.0"', 'implementation "androidx.car.app:app-projected:1.4.0"']:
    if dep not in s:
        s, changes = re.subn(r"(^\s*dependencies\s*\{)", r"\1\n    " + dep, s, count=1, flags=re.M)
        if changes != 1:
            raise SystemExit("Bloco dependencies ausente; Android Auto não foi configurado")
        print("Dependência adicionada:", dep)
open(g, "w").write(s)
PYEOF
echo "✅ Android Auto injetado"
