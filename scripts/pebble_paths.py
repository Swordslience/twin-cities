"""Offline ornamental stone pavement, carved inscription and portal trim."""

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

dest = Path(__file__).resolve().parents[1] / "assets" / "textures"


def write(im, name):
    for folder in ["pbr", "pbr_fast"]:
        copy = im.copy()
        if folder == "pbr_fast":
            copy.thumbnail((768, 768))
        copy.save(dest / folder / ("fc_" + name + ".webp"), quality=92, method=5)


r = random.Random(509)
im = Image.new("RGB", (1024, 356), "#998c72")
d = ImageDraw.Draw(im)
for i in range(23):
    d.rectangle((i, i, 1023 - i, 355 - i), outline="#564a35" if i in (3, 4, 15, 16, 21) else "#c3b69f")
f = ImageFont.truetype("C:/Windows/Fonts/simkai.ttf", 269)
for dx, dy, fill in [(5, 4, "#d2c7a2"), (0, 0, "#362c22")]:
    for k, g in enumerate("秀堆"):
        d.text((315 + 390 * k + dx, 167 + dy), g, fill, font=f, anchor="mm")
write(im, "duixiu")
N = 2048
im = Image.new("RGB", (N, N), "#767365")
d = ImageDraw.Draw(im)


def stone(x, y, w, h, t, c):
    path = [
        (
            x + math.cos(t) * w * math.cos(a) - math.sin(t) * h * math.sin(a),
            y + math.sin(t) * w * math.cos(a) + math.cos(t) * h * math.sin(a),
        )
        for a in [k * math.pi / 7 for k in range(14)]
    ]
    m = r.uniform(0.79, 1.08)
    d.polygon([(x + 2, y + 3) for x, y in path], fill="#453e32")
    d.polygon(path, fill=tuple(int(i * m) for i in c))
    d.line(path[8:13], fill=tuple(int(i * 1.16) for i in c), width=2)


dark = (72, 76, 73)
cream = (196, 182, 155)
gold = (180, 137, 79)
jade = (92, 113, 103)
red = (151, 91, 62)
for j in range(84):
    for i in range(64):
        x = (i + 0.5) * 32
        y = (j + 0.5) * N / 84
        rad = math.hypot(x - 1024, y - 1024)
        theta = math.atan2(y - 1024, x - 1024)
        petal = 486 + 130 * math.cos(8 * theta)
        if min(x, y, N - x, N - y) < 140:
            c = dark if min(x, y, N - x, N - y) < 46 or min(x, y, N - x, N - y) > 108 else gold
        elif rad < 176:
            c = gold if rad < 111 else dark
        elif rad < petal:
            c = red if math.cos(8 * theta) > 0.03 else jade
        elif rad < petal + 60:
            c = dark
        elif rad < 777:
            c = cream if rad < 705 else dark
        elif abs(x - 1024) + abs(y - 1024) > 1260:
            c = jade if abs(x - 1024) + abs(y - 1024) < 1350 else cream
        else:
            c = gold
        stone(
            x + r.uniform(-2, 2),
            y + r.uniform(-1, 1),
            r.uniform(12, 15.8),
            r.uniform(8, 11.6),
            r.uniform(-0.4, 0.4),
            c,
        )
write(im, "mosaic")
