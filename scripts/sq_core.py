"""Shared 1:1 parametric architectural mesh core for Tiananmen Square (R16).

Coordinate convention:
  ALL caller coordinates are in Three.js world metres:
    +X = East, -X = West
    +Y = Up (elevation; existing palace ground = 0, square road = 0.16, plaza = 0.30)
    +Z = South, -Z = North (Tiananmen Gate center = +1043.0, south face = +1061.53)
  Internally converted to Blender Z-up (x, -z, y) so glTF export (export_yup=True)
  maps back to exact Three.js (X, Y, Z) with zero sign-flip errors.
"""
from __future__ import annotations

import json
import math
import os
import random
import bpy
import bmesh
import sq_craft as craft
import sq_south as south
from mathutils import Matrix, Vector

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# The production machine has a small system drive. Keep only the Draco releases in models_opt.
MODEL_DIR = os.environ.get("SQ_MASTER_DIR", os.path.join(PROJ, "assets", "models"))
OPT_DIR = os.path.join(PROJ, "assets", "models_opt")
os.makedirs(MODEL_DIR, exist_ok=True)
os.makedirs(OPT_DIR, exist_ok=True)

# World elevation constants (strictly above Distant_Beijing grass at -0.26 & PAVE at -0.02)
Y_ROAD = 0.16
Y_PLAZA = 0.30

# Default material slot base colors (overridden at runtime by tc_square_materials.js)
MAT_DEFAULTS: dict[str, tuple[float, float, float, float]] = {
    "mat_sq_plaza_granite":     (0.75, 0.72, 0.66, 1.0),
    "mat_sq_plaza_curb":        (0.64, 0.61, 0.56, 1.0),
    "mat_sq_asphalt":           (0.24, 0.25, 0.27, 1.0),
    "mat_sq_lane_white":        (0.88, 0.87, 0.83, 1.0),
    "mat_sq_lane_yellow":       (0.86, 0.68, 0.22, 1.0),
    "mat_sq_lawn":              (0.22, 0.39, 0.19, 1.0),
    "mat_sq_flower_red":        (0.74, 0.18, 0.14, 1.0),
    "mat_sq_flower_gold":       (0.86, 0.66, 0.16, 1.0),
    "mat_sq_hanbaiyu":          (0.88, 0.85, 0.79, 1.0),
    "mat_sq_monument_granite":  (0.67, 0.63, 0.57, 1.0),
    "mat_sq_monument_base":     (0.50, 0.47, 0.43, 1.0),
    "mat_sq_monument_relief":   (0.84, 0.81, 0.75, 1.0),
    "mat_sq_monument_front":    (0.68, 0.64, 0.58, 1.0),
    "mat_sq_monument_back":     (0.68, 0.64, 0.58, 1.0),
    "mat_sq_monument_wreath":   (0.68, 0.64, 0.58, 1.0),
    "mat_sq_daduhe_red":        (0.37, 0.18, 0.17, 1.0),
    "mat_sq_memorial_stone":    (0.73, 0.67, 0.58, 1.0),
    "mat_sq_memorial_col":      (0.75, 0.70, 0.62, 1.0),
    "mat_sq_memorial_plaque":   (0.84, 0.80, 0.74, 1.0),
    "mat_sq_memorial_roof":     (0.73, 0.42, 0.13, 1.0),
    "mat_sq_sculpture_red":     (0.54, 0.41, 0.36, 1.0),
    "mat_sq_security_roof":     (0.23, 0.28, 0.34, 1.0),
    "mat_sq_security_wall":     (0.76, 0.73, 0.69, 1.0),
    "mat_sq_subway_blue":       (0.11, 0.31, 0.54, 1.0),
    "mat_sq_subway_wall":       (0.56, 0.42, 0.39, 1.0),
    "mat_sq_subway_sign":       (0.11, 0.31, 0.54, 1.0),
    "mat_sq_security_sign":     (0.14, 0.27, 0.44, 1.0),
    "mat_sq_green_roof":        (0.29, 0.40, 0.25, 1.0),
    "mat_sq_station_brick":     (0.53, 0.28, 0.23, 1.0),
    "mat_sq_hedge":             (0.16, 0.29, 0.14, 1.0),
    "mat_sq_gh_stone":          (0.80, 0.75, 0.68, 1.0),
    "mat_sq_gh_marble_col":     (0.77, 0.78, 0.79, 1.0),
    "mat_sq_gh_col_base":       (0.41, 0.24, 0.23, 1.0),
    "mat_sq_gh_frieze":         (0.71, 0.70, 0.63, 1.0),
    "mat_sq_gh_glaze_yellow":   (0.76, 0.54, 0.18, 1.0),
    "mat_sq_gh_glaze_green":    (0.18, 0.37, 0.24, 1.0),
    "mat_sq_gh_emblem":         (0.80, 0.14, 0.12, 1.0),
    "mat_sq_nm_stone":          (0.79, 0.78, 0.74, 1.0),
    "mat_sq_nm_col":            (0.84, 0.83, 0.79, 1.0),
    "mat_sq_nm_frieze":         (0.32, 0.33, 0.25, 1.0),
    "mat_sq_nm_sign":           (0.79, 0.78, 0.74, 1.0),
    "mat_sq_nm_bronze_roof":    (0.36, 0.32, 0.24, 1.0),
    "mat_sq_nm_crest_red":      (0.76, 0.10, 0.10, 1.0),
    "mat_sq_glass_dark":        (0.11, 0.18, 0.26, 1.0),
    "mat_sq_bronze_trim":       (0.64, 0.52, 0.26, 1.0),
    "mat_sq_gold_metal":        (0.84, 0.66, 0.24, 1.0),
    "mat_sq_steel":             (0.74, 0.76, 0.78, 1.0),
    "mat_sq_lamp_globe":        (0.96, 0.94, 0.86, 1.0),
    "mat_sq_zy_brick":          (0.43, 0.44, 0.45, 1.0),
    "mat_sq_zy_red_wood":       (0.48, 0.13, 0.12, 1.0),
    "mat_sq_zy_hexi":           (0.14, 0.34, 0.44, 1.0),
    "mat_sq_zy_grey_tile":      (0.33, 0.35, 0.37, 1.0),
    "mat_sq_zy_green_tile":     (0.12, 0.40, 0.27, 1.0),
    "mat_sq_zy_plaque":         (0.12, 0.20, 0.42, 1.0),
    "mat_sq_zy_arrow_dark":     (0.08, 0.08, 0.09, 1.0),
    "mat_sq_foliage_cedar":     (0.14, 0.24, 0.14, 1.0),
    "mat_sq_bark":              (0.28, 0.22, 0.17, 1.0),
}

# UV tile scale in metres per 1.0 UV repeat
MAT_UV_SCALE: dict[str, float] = {
    "mat_sq_plaza_granite":    8.0,
    "mat_sq_asphalt":          12.0,
    "mat_sq_lawn":             10.0,
    "mat_sq_gh_stone":         6.0,
    "mat_sq_nm_stone":         6.0,
    "mat_sq_memorial_stone":   5.0,
    "mat_sq_monument_granite": 4.0,
    "mat_sq_daduhe_red":       4.0,
    "mat_sq_zy_brick":         5.0,
    "mat_sq_zy_grey_tile":     3.0,
    "mat_sq_zy_green_tile":    2.5,
    "mat_sq_gh_glaze_yellow":  2.5,
    "mat_sq_gh_glaze_green":   2.5,
    "mat_sq_memorial_roof":    2.5,
    "mat_sq_hanbaiyu":         3.0,
}


def w2b(x: float, y: float, z: float) -> Vector:
    """Convert Three.js world (X_east, Y_up, Z_south) -> Blender (X, -Z, Y)."""
    return Vector((x, -z, y))


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


class SquareBuilder:
    """Clean multi-material bmesh builder using Three.js (X, Y_up, Z_south) coordinates."""

    def __init__(self) -> None:
        self.mats: list[str] = []
        self.mat_idx: dict[str, int] = {}
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.col_layer = self.bm.loops.layers.color.new("Color")
        self.objects: list[bpy.types.Object] = []
        self.sockets: list[dict] = []

    def _get_mat_i(self, name: str) -> int:
        if name not in self.mat_idx:
            self.mat_idx[name] = len(self.mats)
            self.mats.append(name)
        return self.mat_idx[name]

    def _add_face(
        self,
        pts_three: list[tuple[float, float, float]],
        mat: str,
        ao_vals: list[float] | None = None,
        custom_uvs: list[tuple[float, float]] | None = None,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ):
        mi = self._get_mat_i(mat)
        verts = [self.bm.verts.new(w2b(*p)) for p in pts_three]
        try:
            f = self.bm.faces.new(verts)
        except ValueError:
            return None
        f.material_index = mi
        f.normal_update()
        n = f.normal
        scale = MAT_UV_SCALE.get(mat, 3.5)
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for i, loop in enumerate(f.loops):
            co = loop.vert.co
            if custom_uvs is not None:
                u, v = custom_uvs[i]
            elif az >= ax and az >= ay:
                u, v = co.x / scale, co.y / scale
            elif ax >= ay:
                u, v = co.y / scale, co.z / scale
            else:
                u, v = co.x / scale, co.z / scale
            loop[self.uv_layer].uv = (u, v)
            ao = ao_vals[i] if ao_vals is not None else 1.0
            loop[self.col_layer] = (
                max(0.0, min(1.0, tone[0] * ao)),
                max(0.0, min(1.0, tone[1] * ao)),
                max(0.0, min(1.0, tone[2] * ao)),
                1.0,
            )
        return f

    def box(
        self,
        cx: float,
        y0: float,
        cz: float,
        wx: float,
        hy: float,
        dz: float,
        mat: str,
        ao_bot: float = 0.86,
        ao_top: float = 1.0,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
        rot_y: float = 0.0,
        skip_bottom: bool = False,
    ) -> None:
        """Axis-aligned or Y-rotated box from y0 to y0+hy centered at (cx, cz)."""
        hx, hz = wx * 0.5, dz * 0.5
        y1 = y0 + hy
        ca, sa = math.cos(rot_y), math.sin(rot_y)

        def pt(lx: float, ly: float, lz: float) -> tuple[float, float, float]:
            if rot_y == 0.0:
                return (cx + lx, ly, cz + lz)
            return (cx + lx * ca + lz * sa, ly, cz - lx * sa + lz * ca)

        # 8 corners: 0..3 bottom, 4..7 top
        c = [
            pt(-hx, y0, -hz), pt(hx, y0, -hz), pt(hx, y0, hz), pt(-hx, y0, hz),
            pt(-hx, y1, -hz), pt(hx, y1, -hz), pt(hx, y1, hz), pt(-hx, y1, hz),
        ]
        # Outward-facing CCW faces in Three.js (+X east, +Y up, +Z south -> Blender right-handed)
        # Note w2b(x,y,z) = (x, -z, y) preserves handedness (det = +1)!
        faces = [
            ([c[4], c[7], c[6], c[5]], [ao_top] * 4),                    # +Y top
            ([c[0], c[4], c[5], c[1]], [ao_bot, ao_top, ao_top, ao_bot]), # -Z north
            ([c[2], c[6], c[7], c[3]], [ao_bot, ao_top, ao_top, ao_bot]), # +Z south
            ([c[1], c[5], c[6], c[2]], [ao_bot, ao_top, ao_top, ao_bot]), # +X east
            ([c[3], c[7], c[4], c[0]], [ao_bot, ao_top, ao_top, ao_bot]), # -X west
        ]
        if not skip_bottom:
            faces.append(([c[0], c[1], c[2], c[3]], [ao_bot] * 4))       # -Y bottom
        for pts, aos in faces:
            self._add_face(pts, mat, aos, tone=tone)

    def taper_box(
        self,
        cx: float,
        y0: float,
        cz: float,
        wx0: float,
        dz0: float,
        wx1: float,
        dz1: float,
        hy: float,
        mat: str,
        ao_bot: float = 0.86,
        ao_top: float = 1.0,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
        skip_bottom: bool = False,
        skip_top: bool = False,
    ) -> None:
        """Frustum/battered prism from (wx0, dz0) at y0 to (wx1, dz1) at y0+hy."""
        hx0, hz0 = wx0 * 0.5, dz0 * 0.5
        hx1, hz1 = wx1 * 0.5, dz1 * 0.5
        y1 = y0 + hy
        c = [
            (cx - hx0, y0, cz - hz0), (cx + hx0, y0, cz - hz0),
            (cx + hx0, y0, cz + hz0), (cx - hx0, y0, cz + hz0),
            (cx - hx1, y1, cz - hz1), (cx + hx1, y1, cz - hz1),
            (cx + hx1, y1, cz + hz1), (cx - hx1, y1, cz + hz1),
        ]
        faces = [
            ([c[0], c[4], c[5], c[1]], [ao_bot, ao_top, ao_top, ao_bot]),
            ([c[2], c[6], c[7], c[3]], [ao_bot, ao_top, ao_top, ao_bot]),
            ([c[1], c[5], c[6], c[2]], [ao_bot, ao_top, ao_top, ao_bot]),
            ([c[3], c[7], c[4], c[0]], [ao_bot, ao_top, ao_top, ao_bot]),
        ]
        if not skip_top:
            faces.append(([c[4], c[7], c[6], c[5]], [ao_top] * 4))
        if not skip_bottom:
            faces.append(([c[0], c[1], c[2], c[3]], [ao_bot] * 4))
        for pts, aos in faces:
            self._add_face(pts, mat, aos, tone=tone)

    def quad_panel(
        self,
        cx: float,
        cy: float,
        cz: float,
        w: float,
        h: float,
        facing: str,
        mat: str,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ) -> None:
        """Exact 0..1 UV-mapped vertical plaque/inscription quad facing '+Z','-Z','+X','-X'."""
        hw, hh = w * 0.5, h * 0.5
        if facing == "+Z":  # facing south (viewed looking -Z, left = -X, right = +X)
            pts = [
                (cx - hw, cy - hh, cz), (cx + hw, cy - hh, cz),
                (cx + hw, cy + hh, cz), (cx - hw, cy + hh, cz),
            ]
        elif facing == "-Z":  # facing north (viewed looking +Z, left = +X, right = -X)
            pts = [
                (cx + hw, cy - hh, cz), (cx - hw, cy - hh, cz),
                (cx - hw, cy + hh, cz), (cx + hw, cy + hh, cz),
            ]
        elif facing == "+X":  # facing east (viewed looking -X, left = +Z, right = -Z)
            pts = [
                (cx, cy - hh, cz + hw), (cx, cy - hh, cz - hw),
                (cx, cy + hh, cz - hw), (cx, cy + hh, cz + hw),
            ]
        else:  # "-X" facing west (viewed looking +X, left = -Z, right = +Z)
            pts = [
                (cx, cy - hh, cz - hw), (cx, cy - hh, cz + hw),
                (cx, cy + hh, cz + hw), (cx, cy + hh, cz - hw),
            ]
        uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
        self._add_face(pts, mat, [1.0] * 4, custom_uvs=uvs, tone=tone)

    def cyl(
        self,
        cx: float,
        y0: float,
        cz: float,
        r0: float,
        r1: float,
        hy: float,
        mat: str,
        segs: int = 16,
        phase: float = 0.0,
        ao_bot: float = 0.85,
        ao_top: float = 1.0,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
        cap_top: bool = True,
        cap_bot: bool = False,
    ) -> None:
        """Vertical cylinder/frustum/octagonal column."""
        y1 = y0 + hy
        bot = []
        top = []
        for i in range(segs):
            a = phase + 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            bot.append((cx + r0 * ca, y0, cz + r0 * sa))
            top.append((cx + r1 * ca, y1, cz + r1 * sa))
        for i in range(segs):
            j = (i + 1) % segs
            self._add_face(
                [bot[j], bot[i], top[i], top[j]],
                mat,
                [ao_bot, ao_bot, ao_top, ao_top],
                tone=tone,
            )
        if cap_top:
            self._add_face(list(reversed(top)), mat, [ao_top] * segs, tone=tone)
        if cap_bot:
            self._add_face(bot, mat, [ao_bot] * segs, tone=tone)

    def sphere(
        self,
        cx: float,
        cy: float,
        cz: float,
        r: float,
        mat: str,
        rings: int = 6,
        segs: int = 10,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ) -> None:
        """Low-poly smooth architectural orb/lantern globe."""
        grid = []
        for ri in range(rings + 1):
            phi = -math.pi * 0.5 + math.pi * ri / rings
            cp, sp = math.cos(phi), math.sin(phi)
            ring = []
            for si in range(segs):
                th = 2.0 * math.pi * si / segs
                ring.append((cx + r * cp * math.cos(th), cy + r * sp, cz + r * cp * math.sin(th)))
            grid.append(ring)
        for ri in range(rings):
            ao0 = 0.85 + 0.15 * (ri / rings)
            ao1 = 0.85 + 0.15 * ((ri + 1) / rings)
            for si in range(segs):
                sj = (si + 1) % segs
                if ri == 0:
                    self._add_face([grid[0][0], grid[1][si], grid[1][sj]], mat, [ao0, ao1, ao1], tone=tone)
                elif ri == rings - 1:
                    self._add_face([grid[ri][sj], grid[ri][si], grid[rings][0]], mat, [ao0, ao0, ao1], tone=tone)
                else:
                    self._add_face(
                        [grid[ri][sj], grid[ri][si], grid[ri + 1][si], grid[ri + 1][sj]],
                        mat,
                        [ao0, ao0, ao1, ao1],
                        tone=tone,
                    )

    def stairs(
        self,
        cx: float,
        y0: float,
        cz: float,
        width: float,
        run: float,
        rise: float,
        steps: int,
        direction: str,
        mat: str,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ) -> None:
        """Solid stepped staircase ascending along `direction` ('+Z','-Z','+X','-X').
        (cx, cz) is the horizontal midpoint of the stair run footprint.
        """
        if cz>1430 and abs(cx)<110:
            south.nosing(self,cx,y0,cz,width,run,rise,steps,direction)
        dr = run / steps
        dh = rise / steps
        for i in range(steps):
            h = (i + 1) * dh
            # Each step fills from its riser to the top landing edge so zero underside holes!
            rem = (steps - i) * dr
            if direction == "-Z":  # rises toward -Z (north); bottom at +Z
                z_start = cz + run * 0.5 - i * dr
                z_mid = z_start - rem * 0.5
                self.box(cx, y0, z_mid, width, h, rem, mat, ao_bot=0.84, ao_top=0.98, tone=tone, skip_bottom=True)
            elif direction == "+Z":  # rises toward +Z (south); bottom at -Z
                z_start = cz - run * 0.5 + i * dr
                z_mid = z_start + rem * 0.5
                self.box(cx, y0, z_mid, width, h, rem, mat, ao_bot=0.84, ao_top=0.98, tone=tone, skip_bottom=True)
            elif direction == "-X":  # rises toward -X (west); bottom at +X
                x_start = cx + run * 0.5 - i * dr
                x_mid = x_start - rem * 0.5
                self.box(x_mid, y0, cz, rem, h, width, mat, ao_bot=0.84, ao_top=0.98, tone=tone, skip_bottom=True)
            else:  # "+X" rises toward +X (east); bottom at -X
                x_start = cx - run * 0.5 + i * dr
                x_mid = x_start + rem * 0.5
                self.box(x_mid, y0, cz, rem, h, width, mat, ao_bot=0.84, ao_top=0.98, tone=tone, skip_bottom=True)

    def balustrade(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        mat: str = "mat_sq_hanbaiyu",
        h: float = 1.15,
        spacing: float = 2.0,
        hollow: bool = True,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ) -> None:
        """Traditional Hanbaiyu stone balustrade (地栿 + 寻杖 + 望柱 + 柱头 + 镂空/实心栏板)."""
        dx, dy, dz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        horiz = math.hypot(dx, dz)
        if horiz < 0.25:
            return
        n = max(1, round(horiz / spacing))
        yaw = math.atan2(-dz, dx)
        # Posts
        for i in range(n + 1):
            t = i / n
            px, py, pz = p0[0] + dx * t, p0[1] + dy * t, p0[2] + dz * t
            self.box(px, py, pz, 0.26, h + 0.18, 0.26, mat, ao_bot=0.85, ao_top=1.0, tone=tone, rot_y=yaw)
            south.coping(self,px,py,pz,h,mat,yaw)
        # Spans
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            tm = 0.5 * (t0 + t1)
            mx, my, mz = p0[0] + dx * tm, p0[1] + dy * tm, p0[2] + dz * tm
            seg_len = horiz / n - 0.18
            if abs(dy) < 0.02:
                # Base curb (地栿)
                self.box(mx, my, mz, seg_len, 0.22, 0.28, mat, ao_bot=0.84, ao_top=0.97, tone=tone, rot_y=yaw)
                # Top handrail (寻杖)
                self.box(mx, my + h - 0.14, mz, seg_len, 0.15, 0.24, mat, ao_bot=0.90, ao_top=1.0, tone=tone, rot_y=yaw)
                if hollow:
                    self.box(mx,my+.22,mz,seg_len,.166,.14,mat,rot_y=yaw)
                    self.box(mx,my+h-.265,mz,seg_len,.125,.14,mat,rot_y=yaw)
                    south.lattice(self,mx,my,mz,seg_len,h,yaw,mat)
                else:
                    self.box(mx, my + 0.22, mz, seg_len, h - 0.36, 0.15, mat, ao_bot=0.87, ao_top=0.97, tone=tone, rot_y=yaw)
            else:
                # Sloped stair balustrade beam (ramped cheek rail)
                ux, uz = dx / horiz, dz / horiz
                nx, nz = -uz * 0.12, ux * 0.12
                ax, ay, az = p0[0] + dx * t0, p0[1] + dy * t0, p0[2] + dz * t0
                bx, by, bz = p0[0] + dx * t1, p0[1] + dy * t1, p0[2] + dz * t1
                for z_off, bh in [(0.0, 0.28), (0.30, 0.42), (h - 0.14, 0.16)]:
                    pts_l = [(ax + nx, ay + z_off, az + nz), (bx + nx, by + z_off, bz + nz),
                             (bx + nx, by + z_off + bh, bz + nz), (ax + nx, ay + z_off + bh, az + nz)]
                    pts_r = [(bx - nx, by + z_off, bz - nz), (ax - nx, ay + z_off, az - nz),
                             (ax - nx, ay + z_off + bh, az - nz), (bx - nx, by + z_off + bh, bz - nz)]
                    pts_t = [(ax + nx, ay + z_off + bh, az + nz), (bx + nx, by + z_off + bh, bz + nz),
                             (bx - nx, by + z_off + bh, bz - nz), (ax - nx, ay + z_off + bh, az - nz)]
                    self._add_face(pts_l, mat, [0.88, 0.88, 0.98, 0.98], tone=tone)
                    self._add_face(pts_r, mat, [0.88, 0.88, 0.98, 0.98], tone=tone)
                    self._add_face(pts_t, mat, [1.0] * 4, tone=tone)

    def arch_portal_wall(
        self,
        cx: float,
        y0: float,
        cz: float,
        total_w: float,
        depth: float,
        wall_h: float,
        arch_w: float,
        arch_spring_h: float,
        mat: str,
        batter: float = 0.0,
        segs: int = 12,
        tone: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ) -> None:
        """Solid masonry bastion/wall along X with a true semicircular vaulted archway along Z."""
        r = arch_w * 0.5
        side_w = (total_w - arch_w) * 0.5
        # Left & right solid bastion wings (with optional inward batter)
        for s in (-1, 1):
            # Bottom corners -> top corners
            x_in = cx + s * r
            x_out0 = cx + s * (total_w * 0.5)
            x_out1 = cx + s * (total_w * 0.5 - batter)
            z_b0, z_b1 = cz - depth * 0.5, cz + depth * 0.5
            z_t0, z_t1 = cz - depth * 0.5 + batter, cz + depth * 0.5 - batter
            # Build clean tapered wing via 8 corners
            xl0, xr0 = (x_out0, x_in) if s < 0 else (x_in, x_out0)
            xl1, xr1 = (x_out1, x_in) if s < 0 else (x_in, x_out1)
            c = [
                (xl0, y0, z_b0), (xr0, y0, z_b0), (xr0, y0, z_b1), (xl0, y0, z_b1),
                (xl1, y0 + wall_h, z_t0), (xr1, y0 + wall_h, z_t0),
                (xr1, y0 + wall_h, z_t1), (xl1, y0 + wall_h, z_t1),
            ]
            for pts, aos in [
                ([c[4], c[7], c[6], c[5]], [1.0] * 4),
                ([c[0], c[4], c[5], c[1]], [0.84, 1.0, 1.0, 0.84]),
                ([c[2], c[6], c[7], c[3]], [0.84, 1.0, 1.0, 0.84]),
                ([c[1], c[5], c[6], c[2]], [0.84, 1.0, 1.0, 0.84]),
                ([c[3], c[7], c[4], c[0]], [0.84, 1.0, 1.0, 0.84]),
            ]:
                self._add_face(pts, mat, aos, tone=tone)

        # Arch vault & spandrel wall above the opening
        arch_top_y = y0 + arch_spring_h + r
        z_t0, z_t1 = cz - depth * 0.5 + batter, cz + depth * 0.5 - batter
        z_b0, z_b1 = cz - depth * 0.5, cz + depth * 0.5

        def z_at(y: float, side: int) -> float:
            frac = max(0.0, min(1.0, (y - y0) / max(wall_h, 1e-4)))
            return (z_b0 + batter * frac) if side < 0 else (z_b1 - batter * frac)

        # Spandrel segments + barrel vault soffit
        for i in range(segs):
            a0 = math.pi * i / segs
            a1 = math.pi * (i + 1) / segs
            x0 = cx + r * math.cos(a0)
            y_a0 = y0 + arch_spring_h + r * math.sin(a0)
            x1 = cx + r * math.cos(a1)
            y_a1 = y0 + arch_spring_h + r * math.sin(a1)
            # Barrel vault ceiling (facing down into passage)
            zn0, zn1 = z_at(y_a0, -1), z_at(y_a1, -1)
            zs0, zs1 = z_at(y_a0, +1), z_at(y_a1, +1)
            self._add_face([(x0, y_a0, zn0), (x1, y_a1, zn1), (x1, y_a1, zs1), (x0, y_a0, zs0)][::-1], mat, [0.58] * 4, tone=tone)
            # North spandrel face (-Z)
            self._add_face(
                [(x1, y_a1, zn1), (x0, y_a0, zn0), (x0, y0 + wall_h, z_t0), (x1, y0 + wall_h, z_t0)][::-1],
                mat, [1., 1., .88, .88], tone=tone,
            )
            # South spandrel face (+Z)
            self._add_face(
                [(x0, y_a0, zs0), (x1, y_a1, zs1), (x1, y0 + wall_h, z_t1), (x0, y0 + wall_h, z_t1)][::-1],
                mat, [1., 1., .88, .88], tone=tone,
            )
        # Top cap over arch center
        self._add_face(
            [(cx - r, y0 + wall_h, z_t0), (cx - r, y0 + wall_h, z_t1),
             (cx + r, y0 + wall_h, z_t1), (cx + r, y0 + wall_h, z_t0)],
            mat, [1.0] * 4, tone=tone,
        )

    def magnolia_lamp(self, cx: float, y0: float, cz: float, h: float = 14.5) -> None:
        craft.lantern(self, cx, y0, cz, h)

    def high_mast_lamp(self, cx: float, y0: float, cz: float, h: float = 34.0) -> None:
        """Tall cylindrical high-mast floodlight tower seen on Tiananmen Square."""
        self.cyl(cx, y0, cz, 0.72, 0.55, 1.4, "mat_sq_plaza_curb", segs=10)
        self.cyl(cx, y0 + 1.4, cz, 0.44, 0.22, h - 2.2, "mat_sq_steel", segs=10, ao_bot=0.86)
        # Circular crown ring of floodlights
        ring_y = y0 + h - 0.8
        for k in range(12):
            a = 2.0 * math.pi * k / 12
            rx, rz = cx + 1.65 * math.cos(a), cz + 1.65 * math.sin(a)
            self.box(rx, ring_y, rz, 0.55, 0.48, 0.36, "mat_sq_steel", rot_y=-a)
            self.box(cx + 0.85 * math.cos(a), ring_y + 0.1, cz + 0.85 * math.sin(a), 1.6, 0.10, 0.10, "mat_sq_steel", rot_y=-a)

    def cedar_tree(self, cx: float, y0: float, cz: float, h: float = 11.0, r: float = 3.2, seed: int = 0) -> None:
        craft.evergreen(self, cx, y0, cz, h, r, seed)

    def add_socket(
        self,
        name: str,
        x: float,
        y: float,
        z: float,
        rot_y_deg: float = 0.0,
        size_xyz: tuple[float, float, float] = (1.0, 1.0, 1.0),
        note: str = "",
    ) -> None:
        """Record an exact named 3D socket Empty for Tripo3D / Astra asset drop-in."""
        self.sockets.append({
            "name": name,
            "world_xyz": [round(x, 3), round(y, 3), round(z, 3)],
            "rot_y_deg": rot_y_deg,
            "recommended_size_xyz": [round(v, 3) for v in size_xyz],
            "note": note,
        })

    def flush(self, obj_name: str) -> bpy.types.Object | None:
        """Convert accumulated bmesh into a clean Blender object and reset bmesh."""
        if len(self.bm.verts) == 0:
            return None
        mesh = bpy.data.meshes.new(obj_name)
        # Join coincident vertices only within continuous reliefs, cloth and turned elements.
        smooth = {j for j,m in enumerate(self.mats) if m.startswith("mat_sq_sculpt_") or
                  m in {"mat_sq_nm_crest_red", "mat_sq_gh_marble_col", "mat_sq_gh_emblem", "mat_sq_lamp_globe"}}
        if smooth:
            curves=[]
            for face in self.bm.faces:
                if face.material_index in smooth:
                    face.smooth=True
                    curves.extend(face.verts)
            if curves:
                bmesh.ops.remove_doubles(self.bm,verts=curves,dist=.00008)
        self.bm.normal_update()
        self.bm.to_mesh(mesh)
        mesh.validate(verbose=False, clean_customdata=False)
        for mname in self.mats:
            mat = bpy.data.materials.get(mname)
            if mat is None:
                mat = bpy.data.materials.new(mname)
                mat.use_nodes = True
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                if bsdf:
                    bsdf.inputs["Base Color"].default_value = MAT_DEFAULTS.get(mname, (0.7, 0.7, 0.7, 1.0))
                    bsdf.inputs["Roughness"].default_value = 0.78
            mesh.materials.append(mat)
        obj = bpy.data.objects.new(obj_name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        self.objects.append(obj)
        # Reset bmesh for next logical sub-object
        self.bm.free()
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.col_layer = self.bm.loops.layers.color.new("Color")
        self.mats = []
        self.mat_idx = {}
        return obj

    def export_glb(self, stem: str) -> dict:
        """Attach recorded sockets as Empties and export master + 18-bit Draco compressed GLBs."""
        for s in self.sockets:
            emp = bpy.data.objects.new(s["name"], None)
            emp.empty_display_type = "ARROWS"
            emp.empty_display_size = 2.0
            emp.location = w2b(*s["world_xyz"])
            emp.rotation_euler = (0.0, 0.0, math.radians(s["rot_y_deg"]))
            emp["socket_meta"] = json.dumps(s, ensure_ascii=False)
            bpy.context.scene.collection.objects.link(emp)
            self.objects.append(emp)

        bpy.ops.object.select_all(action="DESELECT")
        tri_count = 0
        for obj in self.objects:
            obj.select_set(True)
            if obj.type == "MESH":
                tri_count += sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)

        raw_path = os.path.join(MODEL_DIR, f"{stem}.glb")
        opt_path = os.path.join(OPT_DIR, f"{stem}.glb")

        # 1. Master uncompressed GLB
        bpy.ops.export_scene.gltf(
            filepath=raw_path,
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_extras=True,
            export_apply=True,
            export_normals=True,
            export_texcoords=True,
            export_vertex_color="ACTIVE",
            export_materials="EXPORT",
            export_image_format="AUTO",
            export_draco_mesh_compression_enable=False,
        )
        # 2. 18-bit Draco compressed runtime GLB (sub-millimetre accuracy across 1km square!)
        bpy.ops.export_scene.gltf(
            filepath=opt_path,
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_extras=True,
            export_apply=True,
            export_normals=True,
            export_texcoords=True,
            export_vertex_color="ACTIVE",
            export_materials="EXPORT",
            export_image_format="AUTO",
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
            export_draco_position_quantization=18,
            export_draco_normal_quantization=10,
            export_draco_texcoord_quantization=16,
            export_draco_color_quantization=10,
        )
        raw_kb = os.path.getsize(raw_path) / 1024.0
        opt_kb = os.path.getsize(opt_path) / 1024.0
        print(
            f"[SQ EXPORT] {stem}.glb: {tri_count:,} tris | raw {raw_kb:.1f} KB -> draco {opt_kb:.1f} KB | sockets={len(self.sockets)}"
        )
        return {
            "stem": stem,
            "triangles": tri_count,
            "raw_kb": round(raw_kb, 1),
            "opt_kb": round(opt_kb, 1),
            "sockets": list(self.sockets),
        }
