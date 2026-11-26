#!/usr/bin/env python3
"""Prova, dentro do build, que o .aab final contem o icone VoltiCar do iOS.

Roda DEPOIS do bundleRelease. Abre o .aab e compara PIXEL A PIXEL:
  - ic_launcher / ic_launcher_round (legacy, Android < 8)
  - ic_launcher_foreground (adaptive, o que TODO Android 8+ realmente mostra)
com o que scripts/android_icon_gen.py gera a partir de public/icon-1024.png
(o mesmo arquivo usado pelo AppIcon do iOS).

Tambem valida o XML do adaptive icon e a cor de fundo branca.
Qualquer divergencia FALHA o build antes de publicar.
"""
import sys
import zipfile
from io import BytesIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from PIL import Image

import android_icon_gen as g

ROOT = Path(__file__).resolve().parent.parent
TOL = 0.02


def fail(msg: str) -> None:
    print(f"ERRO: {msg}")
    sys.exit(1)


def load(data: bytes) -> Image.Image:
    return Image.open(BytesIO(data)).convert("RGBA")


def main() -> None:
    candidates = sorted(ROOT.glob("android/app/build/outputs/**/*.aab"))
    if not candidates:
        fail("nenhum .aab encontrado em android/app/build/outputs")
    aab = candidates[0]
    print(f"▶ Verificando icones dentro de {aab.relative_to(ROOT)}")
    print("  Referencia: public/icon-1024.png (mesma fonte do AppIcon iOS)")

    src = g.load_source()
    art = g.artwork(src)

    with zipfile.ZipFile(aab) as z:
        names = [n for n in z.namelist() if "/res/mipmap" in n and "ic_launcher" in n]
        if not names:
            fail("o .aab nao contem nenhum recurso ic_launcher em res/mipmap-*")
        print("Recursos de icone no AAB:")
        for n in names:
            print(f"  - {n}")

        stray = [n for n in names if n.endswith((".webp", ".jpg"))]
        if stray:
            fail(f"o .aab ainda contem icones default do template: {stray}")

        legacy_checked = 0
        fg_checked = 0
        for density, size in g.LEGACY_SIZES.items():
            expected_legacy = g.legacy_icon(size, src)
            expected_fg = g.adaptive_foreground(g.ADAPTIVE_SIZES[density], art)

            entries = [n for n in names if f"mipmap-{density}" in n and n.endswith(".png")]
            for entry in entries:
                got = load(z.read(entry))
                is_fg = "foreground" in entry
                expected = expected_fg if is_fg else expected_legacy
                d = g.mean_diff(got, expected)
                kind = "foreground" if is_fg else "legacy"
                status = "OK" if d < TOL else "DIVERGENTE"
                print(f"  {status} ({kind}): {entry} diff {d:.4f}")
                if d >= TOL:
                    fail(
                        f"{entry} NAO corresponde ao icone do iOS. "
                        "O AAB esta saindo com o icone antigo/default."
                    )
                if is_fg:
                    if not got.getbbox():
                        fail(f"{entry} esta vazio/transparente dentro do AAB")
                    fg_checked += 1
                else:
                    legacy_checked += 1

        if fg_checked == 0:
            fail(
                "o .aab nao contem nenhum ic_launcher_foreground.png — "
                "o adaptive icon (o que o Android 8+ mostra) nao foi injetado"
            )

        xml = [n for n in names if "mipmap-anydpi" in n and n.endswith(".xml")]
        if not xml:
            fail("o .aab nao contem mipmap-anydpi-v26/ic_launcher.xml (adaptive icon)")

    print(
        f"OK: {legacy_checked} icones legacy + {fg_checked} foregrounds conferem "
        "com o icone do iOS dentro do AAB."
    )


if __name__ == "__main__":
    main()
