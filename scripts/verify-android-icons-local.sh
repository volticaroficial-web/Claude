#!/usr/bin/env bash
# Teste local gratuito dos ícones Android do VoltiCar.
#
# Este script NÃO precisa do Codemagic, NÃO assina app e NÃO gera .aab.
# Ele cria uma pasta Android temporária, roda a mesma injeção usada no Codemagic
# e valida byte-a-byte/dimensões/XML/safe-zone antes de você pagar um build.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

TMP_DIR="$(mktemp -d)"
OUT_DIR="$ROOT_DIR/icon-test-output"
RES_DIR="$TMP_DIR/android/app/src/main/res"
export RES_DIR

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

mkdir -p "$RES_DIR"
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

echo "▶ Testando ícones Android localmente, sem Codemagic..."
RES_DIR="$RES_DIR" bash scripts/inject-android-icons.sh

python3 <<'PY'
from pathlib import Path
from PIL import Image, ImageDraw
import hashlib
import os
import sys

root = Path.cwd()
res = Path(os.environ['RES_DIR'])
out = root / 'icon-test-output'

legacy = {
    'mdpi': 48,
    'hdpi': 72,
    'xhdpi': 96,
    'xxhdpi': 144,
    'xxxhdpi': 192,
}
adaptive = {
    'mdpi': 108,
    'hdpi': 162,
    'xhdpi': 216,
    'xxhdpi': 324,
    'xxxhdpi': 432,
}

def fail(message: str) -> None:
    print(f'ERRO: {message}')
    sys.exit(1)

def md5(path: Path) -> str:
    return hashlib.md5(path.read_bytes()).hexdigest()

rows = []
for density, size in legacy.items():
    src = root / 'public' / f'icon-{size}.png'
    if not src.exists():
        fail(f'{src} não existe')
    src_img = Image.open(src).convert('RGBA')
    if src_img.size != (size, size):
        fail(f'{src} tem {src_img.size}, esperado {size}x{size}')

    for name in ['ic_launcher.png', 'ic_launcher_round.png']:
        dst = res / f'mipmap-{density}' / name
        if not dst.exists():
            fail(f'{dst} não foi gerado')
        if md5(src) != md5(dst):
            fail(f'{name} em {density} não é idêntico a public/icon-{size}.png')
        dst_img = Image.open(dst).convert('RGBA')
        if dst_img.size != (size, size):
            fail(f'{dst} tem {dst_img.size}, esperado {size}x{size}')

    fg = res / f'mipmap-{density}' / 'ic_launcher_foreground.png'
    if not fg.exists():
        fail(f'{fg} não foi gerado')
    fg_img = Image.open(fg).convert('RGBA')
    expected = adaptive[density]
    if fg_img.size != (expected, expected):
        fail(f'{fg} tem {fg_img.size}, esperado {expected}x{expected}')
    if not fg_img.getbbox():
        fail(f'{fg} está vazio/transparente')

    rows.append((density, size, md5(src)[:10]))

bg_xml = res / 'values' / 'ic_launcher_background.xml'
if '#FFFFFF' not in bg_xml.read_text():
    fail('background adaptive não está branco (#FFFFFF)')

icon_xml = res / 'mipmap-anydpi-v26' / 'ic_launcher.xml'
xml = icon_xml.read_text()
if '@mipmap/ic_launcher_foreground' not in xml:
    fail('adaptive icon XML não referencia @mipmap/ic_launcher_foreground')
if '@color/ic_launcher_background' not in xml:
    fail('adaptive icon XML não referencia @color/ic_launcher_background')
if not (res / 'mipmap-anydpi-v26' / 'ic_launcher_round.xml').exists():
    fail('ic_launcher_round.xml adaptive não foi gerado')

# Safe-zone Android: área central recomendada de 72/108 = margem de 1/6.
fg_src = Image.open(root / 'public' / 'icon-foreground.png').convert('RGBA')
alpha = fg_src.getchannel('A')
bbox = alpha.getbbox()
if not bbox:
    fail('public/icon-foreground.png está vazio/transparente')
w, h = fg_src.size
safe_margin_x = w / 6
safe_margin_y = h / 6
left, top, right, bottom = bbox
if left < safe_margin_x or top < safe_margin_y or right > (w - safe_margin_x) or bottom > (h - safe_margin_y):
    fail(
        'public/icon-foreground.png pode ser cortado por máscaras Android. '
        f'bbox={bbox}, safe-zone=({safe_margin_x:.0f},{safe_margin_y:.0f},{w-safe_margin_x:.0f},{h-safe_margin_y:.0f})'
    )

# Prévia legacy em grade.
cell = 232
grid = Image.new('RGB', (cell * len(legacy), 300), 'white')
draw = ImageDraw.Draw(grid)
for i, (density, size) in enumerate(legacy.items()):
    img = Image.open(root / 'public' / f'icon-{size}.png').convert('RGBA').resize((192, 192), Image.Resampling.LANCZOS)
    x = i * cell + 20
    grid.paste(img, (x, 20), img)
    draw.text((x, 226), f'{density}\n{size}x{size}', fill=(0, 0, 0))
grid.save(out / 'legacy-icons-grid.png')

# Prévia adaptive com máscaras comuns.
fg = Image.open(res / 'mipmap-xxxhdpi' / 'ic_launcher_foreground.png').convert('RGBA')
canvas = Image.new('RGBA', (432, 432), 'white')
canvas.alpha_composite(fg, (0, 0))
canvas.convert('RGB').save(out / 'adaptive-unmasked.png')

for name, radius in [('adaptive-circle.png', 216), ('adaptive-rounded-square.png', 92)]:
    base = Image.new('RGBA', (432, 432), 'white')
    base.alpha_composite(fg, (0, 0))
    mask = Image.new('L', (432, 432), 0)
    d = ImageDraw.Draw(mask)
    if radius == 216:
        d.ellipse((0, 0, 432, 432), fill=255)
    else:
        d.rounded_rectangle((0, 0, 432, 432), radius=radius, fill=255)
    transparent = Image.new('RGBA', (432, 432), (255, 255, 255, 0))
    preview = Image.composite(base, transparent, mask)
    preview.save(out / name)

print('OK: todos os ícones Android passaram nos testes locais.')
for density, size, digest in rows:
    print(f'  ✓ {density}: legacy {size}x{size}, md5 {digest}')
print(f'OK: prévias salvas em {out}')
PY

echo "✓ Teste local concluído. Abra a pasta icon-test-output para conferir visualmente."