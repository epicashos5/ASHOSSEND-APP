#!/usr/bin/env python3
"""يدمج صورة البطل البلازمي مع شعار عنكبوت أصلي ويولّد نسخة العلامة الأسطورية."""

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SOURCE = Path('/tmp/opencode/uploads/c728032f-edab-48b7-ab96-a6ec675da975/بطل العدالة البلازمية الأسطوري.png')
OUT = ROOT / 'apps' / 'web' / 'public' / 'brand' / 'ashossend-legend-logo.png'
SIZE = 1024
RED = (209, 73, 91)
EYE = (253, 237, 239)

LEGS_LEFT = [
    [(43, 46), (31, 38), (18, 27)],
    [(42, 51), (27, 49), (13, 44)],
    [(42, 56), (29, 62), (16, 71)],
    [(45, 61), (36, 72), (29, 83)],
]


def radial_vignette(image: Image.Image) -> Image.Image:
    inner = Image.new('L', image.size, 0)
    ImageDraw.Draw(inner).ellipse([90, 90, SIZE - 90, SIZE - 90], fill=255)
    inner = inner.filter(ImageFilter.GaussianBlur(150))
    edge = Image.eval(inner, lambda v: int((255 - v) * 0.72))
    dark = Image.new('RGBA', image.size, (10, 12, 18, 255))
    return Image.composite(dark, image.convert('RGBA'), edge)


def draw_web(layer: Image.Image) -> None:
    d = ImageDraw.Draw(layer)
    cx = cy = SIZE / 2
    color = (*RED, 58)
    for i in range(12):
        a = (math.pi * 2 * i) / 12
        ex = cx + math.cos(a) * 470
        ey = cy + math.sin(a) * 470
        d.line([(cx, cy), (ex, ey)], fill=color, width=2)
    for r in (170, 300, 430):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(*RED, 48), width=2)


def draw_spider(layer: Image.Image, scale: float, cx: float, cy: float, alpha: int = 255) -> None:
    d = ImageDraw.Draw(layer)

    def sc(x: float, y: float) -> tuple[float, float]:
        return cx + (x - 50) * scale, cy + (y - 50) * scale

    fill = (*RED, alpha)
    for leg in LEGS_LEFT:
        for side in (1, -1):
            pts = [sc(x if side == 1 else 100 - x, y) for x, y in leg]
            d.line(pts, fill=fill, width=max(3, int(2.6 * scale)), joint='curve')

    d.ellipse([sc(42, 43), sc(58, 65)], fill=fill)
    d.ellipse([sc(45, 36), sc(55, 46)], fill=fill)
    d.ellipse([sc(47.4, 39.5), sc(48.8, 41)], fill=(*EYE, alpha))
    d.ellipse([sc(51.2, 39.5), sc(52.6, 41)], fill=(*EYE, alpha))


def main() -> None:
    src = Image.open(SOURCE).convert('RGB').resize((SIZE, SIZE), Image.Resampling.LANCZOS)
    base = Image.blend(src, Image.new('RGB', (SIZE, SIZE), (14, 16, 24)), 0.28)
    base = ImageEnhance.Contrast(base).enhance(1.08)
    base = radial_vignette(base)

    # توهج أحمر خفيف حول المركز
    glow = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([250, 250, SIZE - 250, SIZE - 250], fill=(*RED, 46))
    base = Image.alpha_composite(base, glow.filter(ImageFilter.GaussianBlur(130)))

    web = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    draw_web(web)
    base = Image.alpha_composite(base, web)

    # قرص داكن شفاف خلف الشعار لضمان وضوحه فوق الصورة
    plate = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(plate).ellipse([330, 330, SIZE - 330, SIZE - 330], fill=(11, 13, 20, 165))
    base = Image.alpha_composite(base, plate.filter(ImageFilter.GaussianBlur(24)))
    ImageDraw.Draw(base).ellipse([352, 352, SIZE - 352, SIZE - 352], outline=(*RED, 190), width=4)

    scale = SIZE / 100 * 0.46
    emblem_glow = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    draw_spider(emblem_glow, scale, SIZE / 2, SIZE / 2, alpha=170)
    base = Image.alpha_composite(base, emblem_glow.filter(ImageFilter.GaussianBlur(26)))

    emblem = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    draw_spider(emblem, scale, SIZE / 2, SIZE / 2)
    base = Image.alpha_composite(base, emblem)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    base.convert('RGB').save(OUT, 'PNG')
    print(f'legend logo -> {OUT}')


if __name__ == '__main__':
    main()
