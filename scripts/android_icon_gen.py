#!/usr/bin/env python3
"""Fonte unica dos icones Android do VoltiCar.

Referencia OFICIAL: public/icon-1024.png (exatamente o mesmo arquivo usado
pelo scripts/inject-ios-icons.sh para gerar o AppIcon do iOS).

Este modulo e usado tanto pela injecao (scripts/inject-android-icons.sh)
quanto pela verificacao pos-build (scripts/verify-aab-icons.py), para que
"o que foi injetado" e "o que e esperado" nunca possam divergir.
"""
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "public" / "icon-1024.png"

# densidade -> tamanho do launcher legacy (Android < 8)
LEGACY_SIZES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
# densidade -> tamanho do adaptive icon (108dp)
ADAPTIVE_SIZES = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}

# Zona segura do adaptive icon: 66dp visiveis garantidos de 108dp.
SAFE_RATIO = 66.0 / 108.0
# Margem extra para o traco nao encostar na borda da mascara.
SAFE_FILL = 0.94

BACKGROUND = (255, 255, 255, 255)


def load_source() -> Image.Image:
    if not SOURCE.exists():
        raise SystemExit(f"ERRO: {SOURCE} nao existe (icone de referencia do iOS).")
    return Image.open(SOURCE).convert("RGBA")


def artwork(src: Image.Image | None = None) -> Image.Image:
    """Recorta a arte (sem o fundo branco) do icone de referencia."""
    src = src or load_source()
    flat = Image.new("RGB", src.size, (255, 255, 255))
    flat.paste(src, (0, 0), src)
    bbox = ImageChops.difference(flat, Image.new("RGB", src.size, (255, 255, 255))).getbbox()
    if not bbox:
        raise SystemExit("ERRO: icone de referencia esta em branco.")
    art = Image.new("RGBA", src.size, (0, 0, 0, 0))
    art.paste(src, (0, 0))
    # remove o fundo branco -> transparente, preservando a arte
    px = art.load()
    return art.crop(bbox)


def legacy_icon(size: int, src: Image.Image | None = None) -> Image.Image:
    """Icone quadrado, enquadramento identico ao do iOS."""
    src = src or load_source()
    flat = Image.new("RGBA", src.size, BACKGROUND)
    flat.alpha_composite(src)
    return flat.resize((size, size), Image.Resampling.LANCZOS).convert("RGBA")


def adaptive_foreground(size: int, art: Image.Image | None = None) -> Image.Image:
    """Foreground do adaptive icon: arte centralizada dentro da zona segura."""
    art = art if art is not None else artwork()
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    safe = size * SAFE_RATIO * SAFE_FILL
    scale = min(safe / art.width, safe / art.height)
    w, h = max(1, round(art.width * scale)), max(1, round(art.height * scale))
    canvas.paste(art.resize((w, h), Image.Resampling.LANCZOS),
                 ((size - w) // 2, (size - h) // 2))
    return canvas


def composed_adaptive(size: int) -> Image.Image:
    """Fundo branco + foreground, como o launcher renderiza (sem mascara)."""
    out = Image.new("RGBA", (size, size), BACKGROUND)
    out.alpha_composite(adaptive_foreground(size))
    return out


def mean_diff(a: Image.Image, b: Image.Image) -> float:
    if a.size != b.size:
        b = b.resize(a.size, Image.Resampling.LANCZOS)
    a, b = a.convert("RGBA"), b.convert("RGBA")
    pa, pb = a.tobytes(), b.tobytes()
    return (sum(abs(x - y) for x, y in zip(pa, pb)) / len(pa)) / 255
