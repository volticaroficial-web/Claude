#!/usr/bin/env bash
# Injeta os icones do VoltiCar nos mipmap-* do Android nativo.
# Roda no Codemagic APOS `bunx cap sync android` e ANTES do build .aab.
#
# FONTE UNICA: public/icon-1024.png — exatamente o mesmo arquivo usado pelo
# scripts/inject-ios-icons.sh. O iOS e a referencia; o Android e derivado dele.
# Toda a geometria (legacy + adaptive foreground) vem de scripts/android_icon_gen.py,
# o mesmo modulo usado pela verificacao do .aab, para nunca divergirem.

set -e

if ! python3 -c "import PIL" 2>/dev/null; then
  echo "▶ Instalando Pillow..."
  python3 -m pip install --quiet --disable-pip-version-check Pillow
fi

RES_DIR="${RES_DIR:-android/app/src/main/res}"

if [ ! -d "$RES_DIR" ]; then
  echo "ERRO: $RES_DIR nao existe. Rode 'bunx cap add android' antes."
  exit 1
fi

if [ ! -f public/icon-1024.png ]; then
  echo "ERRO: public/icon-1024.png ausente (icone de referencia do iOS)."
  exit 1
fi

echo "▶ Injetando icones VoltiCar (fonte: public/icon-1024.png, mesma do iOS)..."

# Remove qualquer icone default remanescente do template. O AAPT prioriza
# .webp e XMLs vetoriais, entao deixa-los faz o app sair com o icone antigo
# mesmo depois de copiar os PNGs corretos.
find "$RES_DIR" -type f \( -name 'ic_launcher*.webp' -o -name 'ic_launcher*.jpg' \) -delete 2>/dev/null || true
rm -f "$RES_DIR"/drawable*/ic_launcher_background.xml 2>/dev/null || true
rm -f "$RES_DIR"/drawable*/ic_launcher_foreground.xml 2>/dev/null || true
rm -f "$RES_DIR"/drawable*/ic_launcher_monochrome.xml 2>/dev/null || true
rm -rf "$RES_DIR"/mipmap-anydpi-v33 2>/dev/null || true

RES_DIR="$RES_DIR" python3 - <<'PY'
import os, sys
from pathlib import Path
sys.path.insert(0, str(Path('scripts').resolve()))
import android_icon_gen as g

res = Path(os.environ['RES_DIR'])
src = g.load_source()
art = g.artwork(src)

for density, size in g.LEGACY_SIZES.items():
    d = res / f'mipmap-{density}'
    d.mkdir(parents=True, exist_ok=True)
    legacy = g.legacy_icon(size, src).convert('RGB')
    legacy.save(d / 'ic_launcher.png')
    legacy.save(d / 'ic_launcher_round.png')
    fg = g.adaptive_foreground(g.ADAPTIVE_SIZES[density], art)
    fg.save(d / 'ic_launcher_foreground.png')
    print(f'  ✓ {density}: legacy {size}px, foreground {g.ADAPTIVE_SIZES[density]}px')
PY

# Fundo do adaptive icon: branco solido (igual ao iOS).
VALUES_DIR="$RES_DIR/values"
mkdir -p "$VALUES_DIR"
cat > "$VALUES_DIR/ic_launcher_background.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#FFFFFF</color>
</resources>
XML

ADAPTIVE_DIR="$RES_DIR/mipmap-anydpi-v26"
mkdir -p "$ADAPTIVE_DIR"
cat > "$ADAPTIVE_DIR/ic_launcher.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
XML
cp "$ADAPTIVE_DIR/ic_launcher.xml" "$ADAPTIVE_DIR/ic_launcher_round.xml"

# Conferencia local: o que ficou no res/ tem que bater com o gerador.
RES_DIR="$RES_DIR" python3 - <<'PY'
import os, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path('scripts').resolve()))
import android_icon_gen as g

res = Path(os.environ['RES_DIR'])
src = g.load_source()
art = g.artwork(src)
for density, size in g.LEGACY_SIZES.items():
    d = res / f'mipmap-{density}'
    for name, expected in (
        ('ic_launcher.png', g.legacy_icon(size, src)),
        ('ic_launcher_round.png', g.legacy_icon(size, src)),
        ('ic_launcher_foreground.png', g.adaptive_foreground(g.ADAPTIVE_SIZES[density], art)),
    ):
        got = Image.open(d / name).convert('RGBA')
        diff = g.mean_diff(got, expected)
        if diff >= 0.02:
            print(f'ERRO: {d / name} divergente do icone VoltiCar (diff {diff:.4f})')
            sys.exit(1)
print('  ✓ res/ confere com o icone de referencia do iOS')
PY

echo "✓ Icones VoltiCar injetados com sucesso (derivados do icone do iOS)."
