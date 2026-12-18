"""Modelled polychrome ceramic work on a local X,Z elevation. Depth is south."""
from math import sin, cos, pi, sqrt
from mathutils import Vector

# Rich aged imperial Qing kiln glaze palette (linear RGB vertex colours;
# avoids flat neon Lego hues so MeshPhysicalMaterial clearcoat reads as real fired ceramic).
MOSS=(.021,.118,.062)
JADE=(.038,.205,.112)
FIR=(.013,.068,.046)
TEAL=(.017,.128,.134)
AMBER=(.625,.252,.038)
HONEY=(.795,.425,.076)
OCHRE=(.355,.124,.019)
BROWN=(.145,.052,.018)
WHITE=(.62,.56,.38)
TAU=pi*2


def _kiln_tint(col, seed):
    """Subtle authentic per-piece kiln firing drift."""
    v = sin(seed * 12.9898 + 4.1414) * 43758.5453
    f = v - int(v)
    if f < 0:
        f += 1.0
    warm = (f - 0.5) * 0.14
    lum = 0.92 + 0.16 * ((sin(seed * 78.233) * 0.5) + 0.5)
    return (
        max(0.005, col[0] * lum * (1.0 + warm)),
        max(0.005, col[1] * lum * (1.0 + warm * 0.35)),
        max(0.005, col[2] * lum * (1.0 - warm * 0.5)),
    )


class GlazedWall:
    def __init__(self, face, box, mat, x, y, angle):
        self.face, self.box, self.mat = face, box, mat
        self.x, self.y, self.angle = x, y, angle
        self.c, self.s = cos(angle), sin(angle)

    def point(self, u, z, d):
        return (self.x + self.c * u + self.s * d, self.y + self.s * u - self.c * d, z)

    def slab(self, u, z, d, w, h, depth, c, mat=None):
        self.box(*self.point(u, z, d), w, depth, h, self.mat if mat is None else mat, self.angle, tone=c)

    def bevel_slab(self, u, z, d, w, h, depth, c, bv=0.016, mat=None):
        """Chamfered horizontal/vertical glazed ceramic moulding so edges catch real ceramic highlights."""
        m = self.mat if mat is None else mat
        bv = min(bv, w * 0.22, h * 0.30, depth * 0.28)
        hw, hd = w * 0.5, depth * 0.5
        z0, z1 = z, z + h
        # 4-ring extruded bevel along depth (front/back faces inset by bv)
        rings = [
            (d - hd, hw - bv, z0 + bv, z1 - bv),
            (d - hd + bv, hw, z0, z1),
            (d + hd - bv, hw, z0, z1),
            (d + hd, hw - bv, z0 + bv, z1 - bv),
        ]
        # Helper quad
        def quad(p0, p1, p2, p3, shade=1.0):
            tone = (c[0] * shade, c[1] * shade, c[2] * shade) if isinstance(c, tuple) else c * shade
            self.face([self.point(*p0), self.point(*p1), self.point(*p2), self.point(*p3)], m, tone=tone)

        def loop(dd, xh, zb, zt):
            return [(u - xh, zb, dd), (u + xh, zb, dd), (u + xh, zt, dd), (u - xh, zt, dd)]

        l0 = loop(*rings[0])
        l1 = loop(*rings[1])
        l2 = loop(*rings[2])
        l3 = loop(*rings[3])
        # Back & front faces
        quad(l0[3], l0[2], l0[1], l0[0], 0.92)
        quad(l3[0], l3[1], l3[2], l3[3], 1.0)
        # Bevel & side bands
        for a, b, sh in ((l0, l1, 0.95), (l1, l2, 0.98), (l2, l3, 1.02)):
            for k in range(4):
                kn = (k + 1) % 4
                quad(a[k], a[kn], b[kn], b[k], sh if k != 0 else sh * 0.84)

    def wall_panel(self, u, z, d, w, h, depth, mat, c=(0.98, 0.93, 0.86), uv_off=0.0):
        """Red plaster wall body with clean wall-tangent UVs (eliminates oblique projection stretch)."""
        hw, hd = w * 0.5, depth * 0.5
        sc = 0.125
        # Front face (+d)
        fp = [
            self.point(u - hw, z, d + hd),
            self.point(u + hw, z, d + hd),
            self.point(u + hw, z + h, d + hd),
            self.point(u - hw, z + h, d + hd),
        ]
        fuv = [
            ((u - hw) * sc + uv_off, z * sc),
            ((u + hw) * sc + uv_off, z * sc),
            ((u + hw) * sc + uv_off, (z + h) * sc),
            ((u - hw) * sc + uv_off, (z + h) * sc),
        ]
        self.face(fp, mat, fuv, tone=c)
        # Back face (-d)
        bp = [
            self.point(u + hw, z, d - hd),
            self.point(u - hw, z, d - hd),
            self.point(u - hw, z + h, d - hd),
            self.point(u + hw, z + h, d - hd),
        ]
        self.face(bp, mat, fuv, tone=c)
        # Left, right, top, bottom caps
        for s in (-1, 1):
            uu = u + s * hw
            ep = [
                self.point(uu, z, d - hd),
                self.point(uu, z, d + hd),
                self.point(uu, z + h, d + hd),
                self.point(uu, z + h, d - hd),
            ]
            if s < 0:
                ep = ep[::-1]
            self.face(ep, mat, tone=c)
        tp = [
            self.point(u - hw, z + h, d - hd),
            self.point(u + hw, z + h, d - hd),
            self.point(u + hw, z + h, d + hd),
            self.point(u - hw, z + h, d + hd),
        ]
        self.face(tp, mat, tone=c)

    def poly(self, pts, c):
        self.face([self.point(*v) for v in pts], self.mat, tone=c)

    def band(self, outline, d, t, c, fill=False):
        area = sum(outline[i - 1][0] * v[1] - outline[i - 1][1] * v[0] for i, v in enumerate(outline))
        if area < 0:
            outline = outline[::-1]
        if fill:
            self.poly([(u, z, d + t) for u, z in outline], c)
        for i, (x, z) in enumerate(outline):
            a, b = outline[i - 1]
            self.poly([(a, b, d), (x, z, d), (x, z, d + t), (a, b, d + t)], c)

    def stroke(self, points, r, c, closed=False):
        last = None
        for i in range(len(points) + int(closed)):
            x, z, d = points[i % len(points)]
            a, b, _ = points[i - 1 if i or closed else 0]
            u, v, _ = points[(i + 1) % len(points) if closed else min(i + 1, len(points) - 1)]
            length = max(0.00001, ((u - a) ** 2 + (v - b) ** 2) ** 0.5)
            row = [
                (x - k * (v - b) * r / length, z + k * (u - a) * r / length, d + h * r)
                for k, h in ((-1, -0.34), (-0.65, 0.64), (0, 1), (0.65, 0.64), (1, -0.34))
            ]
            if last:
                for j in range(4):
                    self.poly([last[j], row[j], row[j + 1], last[j + 1]], c)
            last = row

    def petals(self, x, z, d, r, n, col, phase=0, wave=0, fine=False):
        # Smoothly sculpted corrugated petals (denser rings when fine=True for close-up brackets)
        steps = (
            ((0.05, 0.10, 0.02), (0.22, 0.45, 0.085), (0.44, 0.78, 0.145),
             (0.68, 0.96, 0.175), (0.85, 0.84, 0.16), (0.95, 0.48, 0.105), (1.0, 0.05, 0.035))
            if fine else
            ((0.06, 0.085, 0.02), (0.36, 0.67, 0.124), (0.73, 0.95, 0.17), (0.92, 0.68, 0.149), (1.0, 0.052, 0.048))
        )
        ts = (-1.0, -0.62, -0.25, 0.0, 0.25, 0.62, 1.0) if fine else (-1.0, -0.41, 0.0, 0.41, 1.0)
        for i in range(n):
            a = phase + TAU * i / n
            extent = r * (0.94 + 0.06 * sin(i * 12.215 + phase))
            pcol = _kiln_tint(col, i + phase * 3.1 + x * 1.7)
            prev = None
            for u, width, depth in steps:
                row = []
                for t in ts:
                    q = extent * (u - 0.061 * t * t * width + 0.066 * wave * (1 - abs(t)) * u ** 3)
                    p = extent * (width * min(3.23 / n, 0.52) * t + 0.091 * sin(pi * u) * wave)
                    row.append((
                        x + q * cos(a) - p * sin(a),
                        z + q * sin(a) + p * cos(a),
                        d + extent * (depth * (1 - 0.86 * t * t) + 0.048 * (1 - abs(t)) - 0.026),
                    ))
                if prev:
                    for j in range(len(ts) - 1):
                        self.poly([prev[j], row[j], row[j + 1], prev[j + 1]], pcol)
                prev = row

    def flower(self, x, z, d, r, phase=0, large=False, fine=False):
        self.petals(x, z, d, r, 10 if (large and fine) else (9 if large else 7), JADE if large else AMBER, phase, 0.88, fine=fine)
        self.petals(x, z, d + 0.081 * r, 0.77 * r, 9 if (large and fine) else (8 if large else 6), HONEY, phase + 0.45, -0.45, fine=fine)
        if large:
            self.petals(x, z, d + 0.16 * r, 0.55 * r, 8 if fine else 7, AMBER, 0.16, 0.52, fine=fine)
        seg = 24 if fine else 16
        a = [(x + cos(i * TAU / seg) * 0.222 * r, z + sin(i * TAU / seg) * 0.222 * r) for i in range(seg)]
        self.band(a, d + 0.12 * r, 0.133 * r, TEAL if large else OCHRE, True)
        self.stroke([(u, v, d + 0.263 * r) for u, v in a], 0.042 * r, HONEY, True)

    def scroll(self, x, z, d, rx, rz, sign, side):
        def at(u, v, h=0):
            return (x + u * rx * sign, z + v * rz * side, d + h)

        stem = []
        for j in range(30):
            t = j / 29
            a = -0.63 * pi + t * pi * 2.36
            rad = 0.53 * (1 - t * 0.91)
            stem.append(at(0.51 + rad * cos(a), 0.47 + rad * sin(a), 0.012))
        self.stroke(stem, 0.026 * rx, HONEY)
        for k in range(3):
            u, v, h = stem[k * 4 + 1]
            self.petals(u, v, h + 0.003, 0.149 * rx, 3, JADE, 0.74 * k, 0.81)

    def rosette(self, x, z, d, r, aspect=0.625):
        def contour(k, n=96):
            pts = []
            for i in range(n):
                a = TAU * i / n
                q = r * k * (0.91 + 0.028 * cos(12 * a) + 0.037 * cos(4 * a) + 0.017 * cos(20 * a))
                pts.append((x + q * cos(a), z + aspect * q * sin(a)))
            return pts

        self.band(contour(1), d, 0.073, OCHRE, True)
        self.band(contour(0.945), d + 0.07, 0.022, FIR, True)
        for k, h, col in ((0.978, 0.074, HONEY), (0.916, 0.097, JADE), (0.844, 0.10, AMBER)):
            self.stroke([(u, v, d + h) for u, v in contour(k)], 0.018 * r, col, True)
        for i in range(40):
            a = TAU * (i + 0.5) / 40
            q = r * 0.873 * (0.91 + 0.028 * cos(12 * a) + 0.037 * cos(4 * a) + 0.017 * cos(20 * a))
            self.petals(x + q * cos(a), z + aspect * q * sin(a), d + 0.11, 0.049 * r, 3, HONEY, a, 0.5)
        if aspect <= 1.0:
            for s in (-1, 1):
                for t in (-1, 1):
                    self.scroll(x, z, d + 0.103, r * 0.677, r * 0.349, s, t)
                    self.flower(x + s * 0.277 * r, z + t * 0.268 * r, d + 0.125, 0.121 * r)
                self.flower(x + s * 0.56 * r, z, d + 0.129, 0.155 * r, s * 0.56)
            self.flower(x, z, d + 0.152, 0.313 * r, 0.21, True)
        else:
            # Upright vertical floral medallion (for Qianqingmen shadow-screen end pilasters!)
            for t in (-1, 1):
                self.flower(x, z + t * 0.58 * r * aspect, d + 0.115, 0.23 * r, t * 0.4)
                for s in (-1, 1):
                    self.scroll(x, z, d + 0.098, r * 0.36, r * 0.55 * aspect, s, t)
            self.flower(x, z, d + 0.14, 0.36 * r, 0.21, True)
        self.stroke(
            [(x + 0.345 * r * cos(i * TAU / 48), z + 0.339 * r * sin(i * TAU / 48), d + 0.118) for i in range(48)],
            0.012 * r,
            AMBER,
            True,
        )

    def corners(self, w, lo, hi, d):
        for i in (-1, 1):
            for j in (-1, 1):
                x = i * (w / 2 - 0.255)
                z = hi - 0.053 if j < 0 else lo + 0.053

                def shape(u, v):
                    return (x - i * u, z + j * v)

                pts = [
                    shape(0, 0), shape(2.34, 0), shape(2.25, 0.11), shape(1.95, 0.18),
                    shape(1.81, 0.31), shape(1.42, 0.375), shape(1.21, 0.58), shape(0.96, 0.62),
                    shape(0.65, 0.925), shape(0.372, 1.035), shape(0.254, 1.285), shape(0, 1.445),
                ]
                self.band(pts, d, 0.059, MOSS, True)
                self.stroke([(*p, d + 0.062) for p in pts], 0.033, HONEY, True)
                self.scroll(x - i * 0.133, z + j * 0.103, d + 0.066, 1.27, 0.62, -i, j)
                self.flower(*shape(0.531, 0.369), d + 0.095, 0.323, 0.15, True)
                self.flower(*shape(1.253, 0.154), d + 0.086, 0.155)
                self.flower(*shape(0.134, 0.932), d + 0.085, 0.117)
                self.petals(*shape(0.947, 0.198), d + 0.081, 0.198, 4, JADE, 0.2, 0.38)

    def roof(self, w, z):
        n = max(6, round((w + 0.94) / 0.245))
        pitch = (w + 0.94) / n

        def at(u, t, v=0):
            return (u, z + 0.147 * (abs(2 * u / (w + 0.94)) ** 6) + 0.50 * (1 - abs(t)) ** 1.42 + v, 0.927 * t)

        for j in range(n):
            u = pitch * (j - n * 0.5)
            col = _kiln_tint(JADE if j % 7 == 0 else MOSS, j * 1.37 + self.x)
            for s in (-1, 1):
                for k in range(4):
                    a, b = s * k / 4, s * (k + 1) / 4
                    pts = [at(u, a), at(u, b), at(u + pitch, b), at(u + pitch, a)]
                    self.poly(pts[::s], col)
                    for h in range(5):
                        def row(t, f):
                            angle = f * pi / 5
                            return at(u + pitch * 0.5 - 0.067 * cos(angle), t, 0.074 * sin(angle))

                        self.poly([row(a, h), row(b, h), row(b, h + 1), row(a, h + 1)][::s], col)
                if s == 1:
                    disk = [(u + pitch * 0.5 + 0.085 * cos(i * TAU / 12), at(u, 1)[1] - 0.018 + 0.085 * sin(i * TAU / 12)) for i in range(12)]
                    self.band(disk, 0.912, 0.049, _kiln_tint(AMBER, j * 2.1), True)
                    self.stroke([(a, b, 0.963) for a, b in disk], 0.011, HONEY, True)
        self.bevel_slab(0, z + 0.449, 0, w + 0.94, 0.15, 0.296, AMBER, 0.018)
        self.bevel_slab(0, z + 0.564, 0, w + 1.02, 0.124, 0.215, HONEY, 0.016)
        for s in (-1, 1):
            self.stroke([(s * (w * 0.5 + 0.56 - 0.65 * i / 13), z + 0.696 + 0.297 * (1 - i / 13) ** 2, 0.025) for i in range(14)], 0.076, AMBER)

    def build(self, w, body):
        # Clean wall-tangent UVs on the recessed crimson stucco field (eliminates stretched wallpaper feel!)
        self.wall_panel(0, 0.018, 0, w, 6.31, 0.96, body, c=(0.985, 0.935, 0.87), uv_off=self.x * 0.037)
        for idx, (h, y, wide, col) in enumerate([
            (0.135, 0.02, 1.57, BROWN), (0.161, 0.155, 1.51, OCHRE), (0.103, 0.316, 1.405, HONEY),
            (0.132, 0.419, 1.31, AMBER), (0.329, 0.551, 1.20, MOSS), (0.115, 0.88, 1.35, AMBER),
            (0.079, 0.995, 1.5, HONEY), (0.151, 1.074, 1.345, OCHRE), (0.075, 1.225, 1.18, AMBER),
            (0.108, 5.996, 1.105, AMBER), (0.147, 6.104, 1.20, JADE), (0.26, 6.251, 1.32, MOSS),
            (0.111, 6.511, 1.49, HONEY), (0.174, 6.622, 1.59, FIR), (0.101, 6.796, 1.774, AMBER), (0.103, 6.897, 1.83, MOSS),
        ]):
            self.bevel_slab(0, y, 0, w + (wide - 1) * 0.51, h, wide, _kiln_tint(col, idx * 3.7 + self.x), 0.016)
        for i in (-1, 1):
            self.bevel_slab(i * (w * 0.5 - 0.113), 1.295, 0, 0.216, 4.72, 1.103, OCHRE, 0.014)
            self.bevel_slab(i * (w * 0.5 - 0.149), 1.295, 0.558, 0.045, 4.71, 0.056, HONEY, 0.008)
        n_mod = round(w / 0.36)
        for k in range(n_mod):
            u = w * ((k + 0.5) / n_mod - 0.5)
            self.bevel_slab(u, 6.587, 0.799, 0.105, 0.192, 0.132, _kiln_tint(JADE, k * 1.1), 0.010)
            self.bevel_slab(u, 6.246, 0.671, 0.255, 0.25, 0.071, _kiln_tint(TEAL, k * 1.7), 0.012)
            self.bevel_slab(u, 6.297, 0.725, 0.14, 0.137, 0.055, _kiln_tint(AMBER, k * 2.3), 0.009)
            self.bevel_slab(u, 0.612, 0.606, 0.304, 0.186, 0.061, _kiln_tint(AMBER, k * 2.9), 0.011)
            self.bevel_slab(u, 0.649, 0.64, 0.181, 0.11, 0.033, _kiln_tint(JADE, k * 3.1), 0.008)
        self.roof(w, 7.0)
        if w > 7:
            self.corners(w, 1.31, 5.996, 0.482)
            self.rosette(0, 3.674, 0.481, 1.79)
        else:
            self.rosette(0, 3.674, 0.481, 0.75)
