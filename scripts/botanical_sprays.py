"""Procedural cutout textures for the branching conifers and distant grove."""

from math import cos, pi, sin
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1] / "assets/textures"


def write(img, name):
    for folder, n in (("pbr", 1536), ("pbr_fast", 640)):
        img.resize((n, n), Image.Resampling.LANCZOS).save(
            root / folder / ("fc_" + name + ".webp"), quality=92
        )


def spray(pine):
    r = Random(131 if pine else 290)
    im = Image.new("RGBA", (2048, 2048), (55, 77, 55, 0))
    d = ImageDraw.Draw(im)

    def point(p, a, u):
        return (p[0] + cos(a) * u, p[1] - sin(a) * u)

    def lamina(p, a, length, w, c):
        tip = point(p, a, length)
        mid = point(p, a, length * 0.55)
        d.polygon([p, point(mid, a + pi / 2, w), tip, point(mid, a - pi / 2, w)], fill=c)

    def color(k):
        base = (63, 89, 62) if pine else (72, 96, 54)
        return tuple(int(b * k * r.uniform(0.93, 1.06)) for b in base)

    def tips(p, a, light):
        if pine:
            for i in range(65):
                angle = a + r.gauss(0, 0.74)
                lamina(
                    p, angle, r.uniform(32, 114), r.uniform(1.1, 3.2), color(light * r.uniform(0.61, 1.44))
                )
        else:
            for s in range(5):
                angle = a + 0.35 * (s - 2) + r.uniform(-0.11, 0.11)
                q = point(p, angle, r.uniform(58, 121))
                d.line((p, q), color(light * 0.82), 3)
                for f in range(11):
                    start = point(p, angle, f * 8.0)
                    for side in (-1, 1):
                        lamina(
                            start,
                            angle + side * r.uniform(0.15, 0.72),
                            r.uniform(19, 43),
                            r.uniform(3.1, 6.6),
                            color(light * r.uniform(0.58, 1.35)),
                        )

    def branch(p, a, l, w, level, light):
        steps = [0, 5, 6, 8, 10][level]
        for i in range(1, steps + 1):
            a += r.gauss(0, 0.076)
            q = point(p, a, l / steps)
            d.line((p, q), fill=(68, 53, 37), width=max(2, int(w * (1 - 0.71 * i / steps))))
            p = q
            if level > 1 and i >= 2:
                side = 1 if i % 2 else -1
                branch(
                    q,
                    a + side * r.uniform(0.31, 0.94),
                    l * r.uniform(0.27, 0.44) * (1 - 0.4 * i / steps),
                    w * 0.44,
                    level - 1,
                    light * r.uniform(0.85, 1.13),
                )
            elif level == 1 and i > 1:
                tips(q, a + (0.46 if i % 2 else -0.46), light)

    for j in [-2, 2, -1, 1, 0]:
        origin = (1024, 2032)
        branch(origin, pi * 0.5 + j * 0.305, 1570 - abs(j) * 258, 29, 4, 0.88 + r.random() * 0.2)
    write(im, "spray_pine" if pine else "spray_juniper")


for v in [False, True]:
    spray(v)
