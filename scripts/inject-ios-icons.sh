#!/usr/bin/env bash
# Injeta o ícone do VoltiCar no AppIcon.appiconset do iOS nativo.
# Roda no Codemagic APÓS `bunx cap sync ios` e ANTES do archive.
#
# O `cap sync` copia o ícone default do Capacitor. Este script sobrescreve
# com o PNG oficial do VoltiCar (public/icon-1024.png ou icon-512.png).

set -e

if ! python3 -c "import PIL" 2>/dev/null; then
  echo "▶ Instalando Pillow..."
  python3 -m pip install --quiet --disable-pip-version-check Pillow
fi

ICONSET_DIR="${ICONSET_DIR:-ios/App/App/Assets.xcassets/AppIcon.appiconset}"

if [ ! -d "$ICONSET_DIR" ]; then
  echo "ERRO: $ICONSET_DIR não existe. Rode 'bunx cap add ios' antes."
  exit 1
fi

# Fonte: prefere 1024, senão 512
SRC=""
for cand in public/icon-1024.png public/icon-512.png; do
  if [ -f "$cand" ]; then SRC="$cand"; break; fi
done
if [ -z "$SRC" ]; then
  echo "ERRO: nenhum icon-1024.png ou icon-512.png em public/"
  exit 1
fi
echo "▶ Fonte do ícone: $SRC"

python3 - <<PY
from PIL import Image
import json, os
src = "$SRC"
out = "$ICONSET_DIR"
im = Image.open(src).convert("RGB")  # iOS NÃO aceita alpha no AppIcon

# Tamanhos requeridos (iOS 14+ aceita apenas o 1024, mas geramos todos para
# compatibilidade e evitar warnings do App Store Connect).
sizes = [
    ("20", 2), ("20", 3),
    ("29", 2), ("29", 3),
    ("40", 2), ("40", 3),
    ("60", 2), ("60", 3),
    ("76", 1), ("76", 2),
    ("83.5", 2),
    ("1024", 1),
]

images_json = []
for size_str, scale in sizes:
    size_f = float(size_str)
    px = int(round(size_f * scale))
    filename = f"AppIcon-{size_str}@{scale}x.png"
    im.resize((px, px), Image.LANCZOS).save(os.path.join(out, filename), "PNG")
    entry = {
        "size": f"{size_str}x{size_str}",
        "idiom": "universal" if size_str == "1024" else ("ipad" if size_str in ("76","83.5") else "iphone"),
        "filename": filename,
        "scale": f"{scale}x",
    }
    if size_str == "1024":
        entry["platform"] = "ios"
        entry.pop("scale", None)
        entry["scale"] = "1x"
    images_json.append(entry)

# Cobrir também iPad para os tamanhos compartilhados
for size_str, scale in [("20",1),("20",2),("29",1),("29",2),("40",1),("40",2)]:
    size_f = float(size_str)
    px = int(round(size_f * scale))
    filename = f"AppIcon-{size_str}@{scale}x-ipad.png"
    im.resize((px, px), Image.LANCZOS).save(os.path.join(out, filename), "PNG")
    images_json.append({
        "size": f"{size_str}x{size_str}",
        "idiom": "ipad",
        "filename": filename,
        "scale": f"{scale}x",
    })

contents = {"images": images_json, "info": {"version": 1, "author": "xcode"}}
with open(os.path.join(out, "Contents.json"), "w") as f:
    json.dump(contents, f, indent=2)
print("✔ AppIcon regenerado com", len(images_json), "imagens")
PY

echo "▶ Conteúdo final de $ICONSET_DIR:"
ls -lh "$ICONSET_DIR"