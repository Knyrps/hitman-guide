#!/usr/bin/env python3
"""Measure the dominant colours of reference images.

usage: palette.py IMAGE... [--crop X,Y,W,H] [--colors N] [--swatch OUT.png]

--crop takes fractions of the image (0..1), so one crop fits every frame
size: `--crop 0,0.8,0.35,0.2` is the bottom-left HUD corner.
Prints one line per colour: hex, share of the pixels, HSL.
"""
import argparse
import colorsys
import sys

from PIL import Image, ImageDraw


def load(path, crop):
    im = Image.open(path).convert("RGB")
    if crop:
        x, y, w, h = crop
        W, H = im.size
        im = im.crop((int(x * W), int(y * H), int((x + w) * W), int((y + h) * H)))
    return im.resize((200, 200), Image.Resampling.BOX)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("images", nargs="+")
    ap.add_argument("--crop", help="X,Y,W,H as fractions of the image")
    ap.add_argument("--colors", type=int, default=10)
    ap.add_argument("--swatch", help="write a swatch strip to this PNG")
    a = ap.parse_args()
    crop = tuple(float(v) for v in a.crop.split(",")) if a.crop else None
    if crop and len(crop) != 4:
        sys.exit("--crop needs four numbers: X,Y,W,H")

    tiles = [load(p, crop) for p in a.images]
    sheet = Image.new("RGB", (200 * len(tiles), 200))
    for i, t in enumerate(tiles):
        sheet.paste(t, (200 * i, 0))
    total = sheet.width * sheet.height

    q = sheet.quantize(colors=a.colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = q.getpalette()
    rows = sorted(q.getcolors(), reverse=True)
    out = []
    for count, idx in rows:
        r, g, b = pal[idx * 3: idx * 3 + 3]
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        share = count / total
        out.append(((r, g, b), share))
        print(f"#{r:02x}{g:02x}{b:02x}  {share:6.1%}  hsl({h * 360:3.0f} {s:4.0%} {l:4.0%})")

    if a.swatch:
        sw = Image.new("RGB", (80 * len(out), 80))
        d = ImageDraw.Draw(sw)
        for i, (rgb, _) in enumerate(out):
            d.rectangle((i * 80, 0, i * 80 + 79, 79), fill=rgb)
        sw.save(a.swatch)


if __name__ == "__main__":
    main()
