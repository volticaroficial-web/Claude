#!/usr/bin/env bash
# Injeta o widget Android no projeto Capacitor gerado em android/.
# Idempotente — pode rodar várias vezes sem duplicar.
set -e

if [ ! -d "android" ]; then
  echo "Diretório android/ não existe. Rode 'bunx cap add android' antes."
  exit 1
fi

SCAFFOLD="android-widget-scaffold"
MAIN="android/app/src/main"
PKG_DIR="$MAIN/java/br/com/volticar/hub/widget"
RES_LAYOUT="$MAIN/res/layout"
RES_XML="$MAIN/res/xml"
MANIFEST="$MAIN/AndroidManifest.xml"

mkdir -p "$PKG_DIR" "$RES_LAYOUT" "$RES_XML"

cp -v "$SCAFFOLD/java/br/com/volticar/hub/widget/VolticarWidget.java" "$PKG_DIR/VolticarWidget.java"
cp -v "$SCAFFOLD/res/layout/volticar_widget.xml" "$RES_LAYOUT/volticar_widget.xml"
cp -v "$SCAFFOLD/res/xml/volticar_widget_info.xml" "$RES_XML/volticar_widget_info.xml"

# Registra <receiver> no AndroidManifest.xml (idempotente).
if grep -q "VolticarWidget" "$MANIFEST"; then
  echo "Receiver já registrado no AndroidManifest.xml — pulando."
else
  python3 - <<PYEOF
import re
p = "$MANIFEST"
s = open(p).read()
receiver = """        <receiver android:name="br.com.volticar.hub.widget.VolticarWidget" android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data android:name="android.appwidget.provider"
                       android:resource="@xml/volticar_widget_info" />
        </receiver>
"""
s = re.sub(r"(</application>)", receiver + r"\1", s, count=1)
open(p, "w").write(s)
print("Receiver injetado no AndroidManifest.xml")
PYEOF
fi

echo "✅ Widget Android injetado em android/app/src/main/"
