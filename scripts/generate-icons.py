#!/usr/bin/env python3
"""يولّد أيقونات ASHOSSEND (شعار العنكبوت) بصيغة PNG للـ PWA وAPK."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

BG = "#15181D"
WEB = "#3A3036"
RED = "#D1495B"
EYE = "#FBEDEF"

LEGS_LEFT = [
    [(43, 46), (31, 38), (18, 27)],
    [(42, 51), (27, 49), (13, 44)],
    [(42, 56), (29, 62), (16, 71)],
    [(45, 61), (36, 72), (29, 83)],
]


def draw_logo(draw: ImageDraw.ImageDraw, scale: float, cx: float, cy: float) -> None:
    def sc(x: float, y: float) -> tuple[float, float]:
        return cx + (x - 50) * scale, cy + (y - 50) * scale

    # خيوط الشبكة - خطوط رادية وحلقات هادئة
    import math

    for i in range(8):
        a = (math.pi * 2 * i) / 8
        ex, ey = 50 + math.cos(a) * 46, 50 + math.sin(a) * 46
        draw.line([sc(50, 50), sc(ex, ey)], fill=WEB, width=max(1, int(1.1 * scale)))
    for r in (16, 28, 40):
        box = [sc(50 - r, 50 - r), sc(50 + r, 50 + r)]
        draw.ellipse(box, outline=WEB, width=max(1, int(1.1 * scale)))

    # الأرجل (أصلية، ليست نسخة من أي علامة تجارية)
    for leg in LEGS_LEFT:
        pts = [sc(x, y) for x, y in leg]
        draw.line(pts, fill=RED, width=max(2, int(2.2 * scale)), joint="curve")
        mirrored = [sc(100 - x, y) for x, y in leg]
        draw.line(mirrored, fill=RED, width=max(2, int(2.2 * scale)), joint="curve")

    # الجسم والرأس
    draw.ellipse([sc(42, 43), sc(58, 65)], fill=RED)
    draw.ellipse([sc(45, 36), sc(55, 46)], fill=RED)
    draw.ellipse([sc(47.4, 39.5), sc(48.8, 41)], fill=EYE)
    draw.ellipse([sc(51.2, 39.5), sc(52.6, 41)], fill=EYE)


LEGEND = Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "brand" / "ashossend-legend-logo.png"


def make(size: int, path: Path, maskable: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if LEGEND.exists():
        # نستخدم صورة الشعار المختارة كما هي للأيقونة العادية
        source = Image.open(LEGEND).convert("RGB")
        img = source.resize((size, size), Image.Resampling.LANCZOS)
        if maskable:
            # نسخة آمنة للقناع الدائري على أندرويد مع تلاشي ناعم للحافة
            bg = source.getpixel((0, 0))
            inner_size = int(size * 0.84)
            inner = source.resize((inner_size, inner_size), Image.Resampling.LANCZOS).convert("RGBA")
            mask = Image.new("L", (inner_size, inner_size), 0)
            md = ImageDraw.Draw(mask)
            margin = int(inner_size * 0.18)
            md.ellipse([margin, margin, inner_size - margin, inner_size - margin], fill=255)
            mask = mask.filter(ImageFilter.GaussianBlur(inner_size * 0.06))
            inner.putalpha(mask)
            img = Image.new("RGB", (size, size), bg)
            img.paste(inner, ((size - inner_size) // 2, (size - inner_size) // 2), inner)
        save_icon(img, path)
        return
    img = Image.new("RGB", (size, size), BG)
    d = ImageDraw.Draw(img)
    scale = size / 100 * (0.78 if maskable else 1.0)
    draw_logo(d, scale, size / 2, size / 2)
    save_icon(img, path)


def save_icon(img: Image.Image, path: Path) -> None:
    # تقليل حجم الأيقونات لتبقى خفيفة في PWA وAPK
    q = img.convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    q.save(path, "PNG", optimize=True)


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    out = root / "apps" / "web" / "public" / "icons"
    for size in (192, 512, 1024):
        make(size, out / f"icon-{size}.png")
    make(512, out / "icon-maskable-512.png", maskable=True)
    mobile = root / "apps" / "mobile" / "assets"
    make(1024, mobile / "icon.png")
    make(1024, mobile / "adaptive-icon.png", maskable=True)
    print(f"generated icons in {out} and {mobile}")


if __name__ == "__main__":
    main()
