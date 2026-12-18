"""Build the palace in metres. X east, Y palace north, Z up. Run with Blender -b -P."""

import json
import random
import sys
from math import atan2, cos, hypot, pi, sin, sqrt
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import palace_mesh as legacy
from palace_surfaces import clipped_faces
from palace_craft import PalaceCraft

(
    RED,
    TILE,
    GREY,
    BRICK,
    STONE,
    PAVE,
    PAINT,
    BRONZE,
    GILT,
    GOLD,
    OCHRE,
    DOOR,
    STUD,
    MUSEUM,
    SIGN,
    DRAGON,
    WOOD,
    SOIL,
    _UNUSED_LAMP_SLOT,
    BARK,
    PINE,
    ROCK,
    LEAF,
    NEEDLE,
    WILLOW,
    EARTH,
    FLAG,
    GRASS,
) = range(28)
MATERIALS = [*legacy.MAT_COLORS, "mat_bj_pale_paving", "mat_bj_tile_ribs"]
PALE, RIB = len(MATERIALS) - 2, len(MATERIALS) - 1
PLINTH, BAND, EMERALD, BLUE, HUMUS, WALL, VERMILION, LACQUER, TILECAP, LIMESTONE, PEBBLE = range(
    len(MATERIALS), len(MATERIALS) + 11
)
MATERIALS.extend(
    "mat_bj_" + n
    for n in (
        "plinth",
        "belt",
        "emerald",
        "peacock",
        "humus",
        "wall",
        "beam_red",
        "lacquer",
        "tilecap",
        "limestone",
        "pebble",
    )
)
VIOLET, INSCRIPTION = len(MATERIALS), len(MATERIALS) + 1
MATERIALS.extend(["mat_bj_violet", "mat_bj_inscription"])
SCREEN, PORTICO, GATE_BEAM = range(len(MATERIALS),len(MATERIALS)+3)
MATERIALS.extend(["mat_bj_screen","mat_bj_portico","mat_bj_gate_beam"])
LIMEWASH, DADO, ROSE_WALL, CORNICE, GABLE_GOLD = range(len(MATERIALS),len(MATERIALS)+5)
MATERIALS.extend(["mat_bj_limewash","mat_bj_dado","mat_bj_rose_wall","mat_bj_cornice","mat_bj_gable_gold"])
from axis_stone import ramp
WY_SIGN = len(MATERIALS)
MATERIALS.append('mat_bj_wuying_tablet')
AXIS = len(MATERIALS)
MATERIALS.extend('mat_bj_danbi%d'%i for i in range(3))
GRASS_PAINT, DRAGON_PAINT, HALL_PAINT, GRILLE, WUYING = range(len(MATERIALS),len(MATERIALS)+5)
MATERIALS.extend(['mat_bj_grass_paint','mat_bj_dragon_paint','mat_bj_hall_paint','mat_bj_grille','mat_bj_wuying'])
LIULI, PIERPAINT, JTSIGN, TYSIGN, QASIGN = range(len(MATERIALS), len(MATERIALS) + 5)
MATERIALS.extend(['mat_bj_liuli', 'mat_bj_pier_paint', 'mat_bj_jiaotai_tablet', 'mat_bj_tianyi_tablet', 'mat_bj_qinan_tablet'])
LAYOUT = json.loads((ROOT / "data/palace_footprints.json").read_text(encoding="utf8"))
SIDES = (-1, 1)
rng = random.Random(4907)
trees = []
ornaments = []
door_hardware = []
verts, faces, materials, uvs, colors = [], [], [], [], []
rectangles, rail_posts = [], set()


def face(points, mat, uv=None, tone=1):
    start = len(verts)
    verts.extend(points)
    faces.append(tuple(range(start, start + len(points))))
    materials.append(mat)
    if uv is None:
        a, b, c = map(Vector, points[:3])
        normal = (b - a).cross(c - a)
        ax = max(range(3), key=lambda i: abs(normal[i]))
        u, v = [(1, 2), (0, 2), (0, 1)][ax]
        scale = {
            BRICK: 0.19,
            PAVE: 0.145,
            PALE: 0.158,
            STONE: 0.32,
            PLINTH: 0.40,
            LIMESTONE: 0.38,
            WALL: 0.125,
            PAINT: 0.24,
            BAND: 0.27,
            ROCK: 0.27,
            HUMUS: 0.18,
            GRASS: 0.073,
            BARK: 0.34,
            PEBBLE: 0.38,
            LIMEWASH: .106, DADO: .18, ROSE_WALL: .071, CORNICE: .14,
            GABLE_GOLD: .135,
        }.get(mat, 0.35)
        uv = [(p[u] * scale, p[v] * scale) for p in points]
        if mat in (BAND, PAINT) and v == 2 and max(p[v] for p in points) - min(p[v] for p in points) > 0.05:
            lo = min(p[v] for p in points)
            extent = max(p[v] for p in points) - lo
            a = min(p[u] for p in points)
            b = max(p[u] for p in points) - a
            width = max(0.18, b / max(1, round(b / (3.6 if mat == PAINT else 2.45))))
            frac = 0.18 if mat == PAINT else 0.25
            y0 = (0.40 if b > 3 else 0.20) if mat == PAINT else 0.42
            uv = [((p[u] - a) / width, y0 + frac * (p[v] - lo) / extent) for p in points]
    uvs.extend(uv)
    if isinstance(tone, tuple):
        colors.extend([(*tone, 1)] * len(points))
    else:
        colors.extend([(tone, tone, tone, 1)] * len(points))


def flush(name):
    # Blender 5.2 can whiten COLOR_0 after the first material in a multi-slot mesh.
    # Keep one mesh per glTF primitive, preserving the named group for scene controls.
    group = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(group)
    subsets = {}
    patches = clipped_faces(faces, verts, uvs, colors, materials, rectangles, {PAVE, PALE, GRASS, BRICK})
    print("Clipped box faces", name, len(patches), flush=True)
    rectangles.clear()
    rail_posts.clear()
    for i, (original, material) in enumerate(zip(faces, materials)):
        for poly in patches.get(i, (original,)):
            indices, polys = subsets.setdefault(material, ([], []))
            start = len(indices)
            indices.extend(poly)
            polys.append(tuple(range(start, start + len(poly))))
    for material, (indices, polys) in subsets.items():
        label = name + "_" + str(material)
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata([verts[i] for i in indices], [], polys)
        mesh.uv_layers.new().data.foreach_set(
            "uv", np.asarray([uvs[i] for i in indices], dtype=np.float32).ravel()
        )
        layer = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
        layer.data.foreach_set("color", np.asarray([colors[i] for i in indices], dtype=np.float32).ravel())
        mesh.materials.append(legacy.get_mat(MATERIALS[material]))
        obj = bpy.data.objects.new(label, mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = group
    for items in (verts, faces, materials, uvs, colors):
        items.clear()
    return group


def export(name):
    if craft.mounts:
        anchors = bpy.data.objects.new("Joinery_" + name,None)
        bpy.context.collection.objects.link(anchors)
        anchors["palaceJoinery"] = json.dumps(craft.mounts,separators=(",",":"))
        craft.mounts.clear()
    if door_hardware:
        mounts = bpy.data.objects.new("Ironwork_" + name, None)
        bpy.context.collection.objects.link(mounts)
        mounts["gateLeaves"] = json.dumps(door_hardware, separators=(",", ":"))
        door_hardware.clear()
    if ornaments:
        anchor = bpy.data.objects.new("Mounts_" + name, None)
        bpy.context.collection.objects.link(anchor)
        anchor["palaceProps"] = json.dumps(ornaments, separators=(",", ":"))
        ornaments.clear()
    for folder in ("models", "models_opt"):
        path = ROOT / "assets" / folder / (name + ".glb")
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            export_yup=True,
            export_extras=True,
            export_vertex_color="ACTIVE",
            export_image_format="NONE",
            export_draco_mesh_compression_enable=folder == "models_opt",
            export_draco_mesh_compression_level=5,
            export_draco_position_quantization=20,
            export_draco_texcoord_quantization=16,
            export_draco_color_quantization=9,
        )
        print(name, folder, path.stat().st_size, flush=True)


def box(x, y, z, w, d, h, mat, angle=0, tone=1, top=1):
    # Heights are measured from the bottom face.
    if top == 1 and abs(sin(2*angle)) < 1e-8 and min(w,d,h) > .0001:
        rectangles.append(len(faces))
    if mat == RED and min(w, d, h) > 1.2:
        mat = WALL
    if mat == STONE and max(w, d) > 1.2 and h > 0.19:
        mat = PLINTH
    c, s = cos(angle), sin(angle)
    corners = []
    for level, scale in [(z, 1), (z + h, top)]:
        for dx, dy in [(-w, -d), (w, -d), (w, d), (-w, d)]:
            corners.append((x + (dx * c - dy * s) * scale / 2, y + (dx * s + dy * c) * scale / 2, level))
    for k in range(4):
        j = (k + 1) % 4
        face([corners[k], corners[j], corners[j + 4], corners[k + 4]], mat, tone=tone)
    face(corners[4:], PALE if mat in (STONE, PLINTH) and min(w, d) > 1.2 else mat, tone=tone)
    face(corners[3::-1], mat, tone=tone if isinstance(tone, tuple) else tone * 0.64)


def bevel_box(x, y, z, w, d, h, mat, bv=0.015, tone=1):
    """Chamfered axis-aligned masonry/glazed ceramic block (12-edge bevel catches specular glaze)."""
    bv = min(bv, w * 0.22, d * 0.22, h * 0.26)
    hx, hy = w * 0.5, d * 0.5
    z0, z1 = z, z + h
    rings = [
        (x - hx, hy - bv, z0 + bv, z1 - bv),
        (x - hx + bv, hy, z0, z1),
        (x + hx - bv, hy, z0, z1),
        (x + hx, hy - bv, z0 + bv, z1 - bv),
    ]
    def loop(xx, dy, zb, zt):
        return [(xx, y - dy, zb), (xx, y + dy, zb), (xx, y + dy, zt), (xx, y - dy, zt)]
    def q(pts, sh=1.0):
        t = (tone[0] * sh, tone[1] * sh, tone[2] * sh) if isinstance(tone, tuple) else tone * sh
        face(pts, mat, tone=t)
    l0, l1, l2, l3 = [loop(*r) for r in rings]
    q([l0[3], l0[2], l0[1], l0[0]], 0.96)
    q([l3[0], l3[1], l3[2], l3[3]], 1.00)
    for a, b, sh in ((l0, l1, 0.94), (l1, l2, 0.98), (l2, l3, 1.02)):
        for k in range(4):
            kn = (k + 1) % 4
            s = sh * (0.82 if k == 0 else 1.04 if k == 2 else 1.0)
            q([a[k], a[kn], b[kn], b[k]], s)


def beam(a, b, r, mat, r2=None, n=6):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    cross = axis.cross(Vector((0, 0, 1) if abs(axis.z) < 0.95 else (0, 1, 0))).normalized()
    side = axis.cross(cross)
    end = r if r2 is None else r2

    def direction(i):
        t = i * 2 * pi / n
        return cross * cos(t) + side * sin(t)

    for i in range(n):
        u, v = direction(i), direction(i + 1)
        face([a + r * u, a + r * v, b + end * v, b + end * u], mat)
    face([b + end * direction(i) for i in range(n)], mat)
    if r > 0.6:
        face([a + r * direction(i) for i in range(n - 1, -1, -1)], mat)


def lathe(x, y, z, profile, mat, n=16, ratio=1):
    rings = []
    for height, r in profile:
        rings.append(
            [(x + r * cos(i * 2 * pi / n), y + ratio * r * sin(i * 2 * pi / n), z + height) for i in range(n)]
        )
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            face([a[i], a[j], b[j], b[i]], mat)
    face(rings[-1], mat)


def oval(x, y, z, w, d, h, mat, n=8):
    lathe(
        x, y, z, [(h * sin(k * pi / 6), w * max(0.08, cos(k * pi / 6))) for k in range(-3, 4)], mat, n, d / w
    )


def panel(x, y, z, w, h, mat, side=-1, uv=(0, 0, 1, 1), axis=0):
    u, v, a, b = uv

    def point(dx, height):
        return (x - side * dx, y, height) if not axis else (x, y + side * dx, height)

    face(
        [point(-w / 2, z), point(w / 2, z), point(w / 2, z + h), point(-w / 2, z + h)],
        mat,
        [(u, v), (a, v), (a, b), (u, b)],
    )


def plaque(key, x, y, z, w, side=-1):
    i = legacy.PLAQUE_ID[key]
    u, v = (i % 5) / 5, 0.5 if i < 5 else 0
    box(x, y, z - 0.07, w + 0.14, 0.16, w * 1.3 + 0.14, GOLD)
    panel(x, y + 0.09 * side, z, w, w * 1.3, SIGN, side, (u + 0.003, v + 0.005, u + 0.197, v + 0.495))


craft = PalaceCraft(face,lathe,beam,PLINTH,BAND,PALE)
# Limit detailed stone profiles to central terraces and gate walks.
def railing(a, b, spacing=1.85, h=1.02):
    if abs(a[0])<84 and abs(b[0])<84 and -350<a[1]<325 and h>=.88:
        return craft.railing(a,b,spacing,h,rail_posts)
    a, b = Vector(a), Vector(b)
    count = max(1, round((b - a).length / spacing))
    for j in range(count + 1):
        x, y, z = a.lerp(b, j / count)
        # Consecutive railing runs share the whole terminal post, including its finial.
        key = tuple(round(k, 4) for k in (x,y,z,h))
        if key in rail_posts:
            continue
        rail_posts.add(key)
        box(x, y, z, 0.27, 0.27, h, STONE)
        box(x, y, z + h, 0.34, 0.34, 0.12, STONE, top=0.72)
        lathe(x, y, z + h + 0.12, [(0, 0.095), (0.11, 0.15), (0.24, 0.04)], STONE, 6)
    if abs(a.z - b.z) < 0.01 and abs(a.x) < 81 and -325 < a.y < 141 and h > 0.8:
        axis = b - a
        for j in range(count):
            m = a.lerp(b, (j + 0.5) / count)
            angle = atan2(axis.y, axis.x)
            box(*m[:2], m.z + 0.15, axis.length / count - 0.16, 0.145, 0.38, BAND, angle)
            box(*m[:2], m.z + 0.52, axis.length / count - 0.16, 0.20, 0.07, PLINTH, angle)
            for k in (-0.20, 0.20):
                p = m + axis * k / count
                lathe(*p[:2], p.z + 0.55, [(0, 0.082), (0.12, 0.065), (0.18, 0.084)], PLINTH, 6)
    for dh, r in ((0.12, 0.1), (0.49, 0.064), (0.78, 0.095)):
        v = Vector((0, 0, dh * h))
        beam(a + v, b + v, r, STONE, n=5)


def stairs(x, y, z, height, width, run, sign=1, rail=True):
    if abs(x)<84 and -350<y<325:
        return craft.stair(x,y,z,height,width,run,sign,rail,railing)
    count = max(2, round(height / 0.165))
    for i in range(count):
        box(
            x,
            y + sign * (i + 0.5) * run / count,
            z,
            width,
            run / count,
            (i + 1) * height / count,
            PALE,
            tone=0.86,
        )
        # A light projecting nosing casts a fine shadow on each plain stone riser.
        box(
            x,
            y + sign * (i * run / count + 0.026),
            z + (i + 1) * height / count - 0.032,
            width + 0.02,
            0.09,
            0.038,
            PALE,
            tone=1,
        )
    if rail:
        for side in SIDES:
            xx = x + side * width / 2
            railing((xx, y, z), (xx, y + sign * run, z + height))


def terrace(x, y, z, w, d, h):
    if abs(x)<40 and -350<y<325 and h>.5 and (w>11 or w<3):
        return craft.platform(x,y,z,w,d,h)
    for dz, depth, extra in [
        (0, 0.12, 0.24),
        (0.12, 0.14, 0.06),
        (0.26, 0.48, -0.38),
        (0.74, 0.16, -0.10),
        (0.90, 0.10, 0.16),
    ]:
        box(
            x,
            y,
            z + dz * h,
            w + extra,
            d + extra,
            h * depth,
            BAND if dz == 0.26 else PLINTH,
            tone=0.84 if dz == 0.26 else 0.98,
        )
    if h > 1 and w > 6:
        for f, lip in ((0.27, 0.16), (0.702, 0.14), (0.89, 0.31)):
            box(x, y, z + h * f, w + lip, d + lip, 0.068, PLINTH, top=0.999)


# R20: the Tripo scans of 仙人骑凤 / 龙 / 狮子 replace the procedural shells at the slots where those
# species sit (k=0 lead, k=1 龙, k=3 狮子). Values are finished heights in metres per unit of the old
# ridge_beast scale r (the GLBs are normalised to height 1.0). Slots with other species keep the
# procedural figure until a matching scan exists; nothing is duplicated into the wrong slot.
BEAST_FINE = {0: ("xianren", 0.64), 1: ("beastdragon", 0.65), 3: ("beastlion", 0.65)}

# R21: 太和殿上檐四角 use the full TRNKL original roof set (太和殿屋顶.glb, CC-BY-4.0): the eleven
# 走兽 (仙人骑凤 … 行什) plus the 垂兽 (嘲风) behind them, laid out at the original model's relative
# stations. z_ridge is the species centre on the source model (roof origin z=0, SE eave corner at
# z=1310.8); t = 1 - z/1310.8 reproduces the original spacing along our own hip curve. Heights are
# the measured source heights (raw cm) × 0.0103 so the row keeps the source's relative scale
# (仙人 ≈ 0.50 m; the whole set spans the outer 28% of the hip, as on the scanned roof).
TRNKL_BEASTS = (
    ("tr_xianren", 1294.6, 0.5026),
    ("tr_long", 1266.4, 0.4584),
    ("tr_feng", 1234.5, 0.4841),
    ("tr_shizi", 1205.0, 0.4172),
    ("tr_haima", 1175.3, 0.4429),
    ("tr_tianma", 1144.5, 0.4511),
    ("tr_yayu", 1111.1, 0.5016),
    ("tr_suanni", 1084.2, 0.4099),
    ("tr_xiezhi", 1052.9, 0.4604),
    ("tr_douniu", 1023.5, 0.4192),
    ("tr_xingshi", 993.0, 0.4913),
    ("tr_chaofeng", 937.4, 0.8693),
)


def ridge_beast(x, y, z, dx, dy, scale, k, yaw=None, pitch=0.0):
    # Distinct profiles at eave distance. The first, taller figure leads the procession.
    fine = BEAST_FINE.get(k)
    if fine and yaw is not None:
        ornament(fine[0], x, y, z, scale * fine[1], yaw, False, pitch)
        return
    r = scale
    oval(x, y, z + 0.20 * r, 0.23 * r, 0.16 * r, 0.17 * r, TILE, 6)
    oval(x + dx * 0.18 * r, y + dy * 0.18 * r, z + 0.37 * r, 0.115 * r, 0.105 * r, 0.15 * r, TILE, 6)
    beam(
        (x - dx * 0.14 * r, y - dy * 0.14 * r, z + 0.18 * r),
        (x - dx * 0.28 * r, y - dy * 0.28 * r, z + (0.56 if not k else 0.35 + 0.065 * (k % 3)) * r),
        0.09 * r,
        TILE,
        0.022 * r,
        5,
    )
    if not k:
        oval(x, y, z + 0.61 * r, 0.115 * r, 0.115 * r, 0.16 * r, GOLD, 6)


def roof(x, y, z, w, d, h, kind="hip", detail=0, mat=TILE, axis=False, hero=False, framed=False, tower=False, round_finial=False):
    # Four slopes share the very same hip curves. A truncated hip ends in a vertical gable.
    if axis:
        w, d = d, w
    a, b = w / 2, d / 2
    if kind == "lu":
        # Imperial truncated hip roof (盝顶, e.g. Qinandian) with subtle eave curve, dense tile ribs & antefixes!
        pa, pb = a * 0.50, b * 0.38
        lift_lu = min(0.72, h * 0.22) if detail else 0.0
        for j in range(4):
            def corner_at(k, t):
                sx, sy = ((-1, -1), (1, -1), (1, 1), (-1, 1))[k % 4]
                return Vector((
                    x + sx * (a + (pa - a) * t),
                    y + sy * (b + (pb - b) * t),
                    z + h * (0.60 * t + 0.40 * t * t) + lift_lu * ((1 - t) ** 3),
                ))

            c0, c1 = corner_at(j, 0), corner_at(j + 1, 0)
            eave_len = (c1 - c0).length
            cols = max(8, round(eave_len / 1.1)) if detail else 1
            for i in range(10):
                t0, t1 = i / 10, (i + 1) / 10
                p0, q0 = corner_at(j, t0), corner_at(j + 1, t0)
                p1, q1 = corner_at(j, t1), corner_at(j + 1, t1)
                for ci in range(cols):
                    u0, u1 = ci / cols, (ci + 1) / cols
                    # Curved eave lift dips toward mid-span and kicks up at corners
                    def lerp_curve(a_pt, b_pt, u, t_v):
                        pt = a_pt.lerp(b_pt, u)
                        sag = lift_lu * (1.0 - abs(2 * u - 1) ** 4) * ((1 - t_v) ** 3)
                        return Vector((pt.x, pt.y, pt.z - sag))
                    pp, qq = lerp_curve(p0, q0, u0, t0), lerp_curve(p0, q0, u1, t0)
                    rr, ss = lerp_curve(p1, q1, u1, t1), lerp_curve(p1, q1, u0, t1)
                    face(
                        [pp, qq, rr, ss],
                        mat,
                        [
                            (u0 * eave_len * 0.36, t0 * 3.0),
                            (u1 * eave_len * 0.36, t0 * 3.0),
                            (u1 * eave_len * 0.36, t1 * 3.0),
                            (u0 * eave_len * 0.36, t1 * 3.0),
                        ],
                    )
                beam(p0, p1, 0.16, TILE, n=6)
            # Dense raised glazed tile ribs & circular eave drip caps when detail >= 1
            if detail:
                n_r = max(8, round(eave_len / (0.29 if detail == 2 else 0.44)))
                for ri in range(n_r):
                    u = (ri + 0.5) / n_r
                    def pt_rib(t_v):
                        pt = corner_at(j, t_v).lerp(corner_at(j + 1, t_v), u)
                        sag = lift_lu * (1.0 - abs(2 * u - 1) ** 4) * ((1 - t_v) ** 3)
                        return Vector((pt.x, pt.y, pt.z - sag + 0.065))
                    r_pts = [pt_rib(k / 6) for k in range(7)]
                    for a_p, b_p in zip(r_pts, r_pts[1:]):
                        beam(a_p, b_p, 0.052, RIB if mat == TILE else mat, n=5)
                    # Circular eave tile cap (瓦当)
                    inward = (r_pts[1] - r_pts[0]).normalized()
                    beam(r_pts[0] + inward * 0.08, r_pts[0] - inward * 0.11, 0.086, TILECAP, n=8)
                # Ridge beasts on the 4 sloping hips
                for bk in range(5):
                    bt = 0.05 + bk * 0.058
                    bp = corner_at(j, bt)
                    bq = corner_at(j, bt - 0.004)
                    br = corner_at(j, bt + 0.004)
                    ridge_beast(bp.x, bp.y, bp.z + 0.08, (bp.x - x) / a, (bp.y - y) / b, 0.72, bk,
                                atan2(bq.x - bp.x, -(bq.y - bp.y)),
                                atan2(br.z - bq.z, hypot(br.x - bq.x, br.y - bq.y)))
            beam(corner_at(j, 1), corner_at(j + 1, 1), 0.22, TILE, n=8)
            beam(corner_at(j, 0), corner_at(j + 1, 0), 0.13, TILE, n=6)
        box(x, y, z + h - 0.13, pa * 2, pb * 2, 0.15, TILE)
        box(x, y, z - 0.25, w, d, 0.25, PAINT)
        return
    ridge = 0 if kind == "peak" else (a * 0.82 if kind == "gable" else max(0.12, a - 0.83 * b))
    lift = min(1.45, h * 0.31)
    patina = 1 if detail else 0.79 + 0.13 * sin(0.31 * x + 0.48 * y)

    def local(u, v, t):
        return (x - v, y + u, t) if axis else (x + u, y + v, t)

    def point(side, u, t):
        # t runs from an eave to the ridge.
        k = min(1, t / 0.48) if kind == "gable" else t
        span = a + (ridge - a) * k
        height = z + h * (0.58 * t + 0.42 * t * t) + lift * abs(u) ** 5 * (1 - t) ** 3
        if side == 0:
            return local(u * span, -b * (1 - t), height)
        if side == 1:
            return local(span, u * b * (1 - t), height)
        if side == 2:
            return local(-u * span, b * (1 - t), height)
        return local(-span, -u * b * (1 - t), height)

    if framed:
        # Rafter runs use exactly the same curvature, hip rise and pitch as the eaves.
        for side,(span,depth) in enumerate(((w,d),(d,w),(w,d),(d,w))):
            px,py,pz=point(side,0,0)
            count=max(4,round(span/(.28 if detail==2 else .44)))
            drop=min(.28,.10*h)
            craft.mount("soffit",px,py,pz-drop,side*pi/2,span,count,lift,min(3.9,depth*.136))
    for side in range(4):
        short = side % 2
        length = d if short else w
        stop = 0.48 if short and kind == "gable" else 1
        rows = 12 if detail else 2
        cols = max(12, int(length / 1.2)) if detail else 4
        if kind == "gable" and not short and detail:
            rows = 25
        for j in range(rows):
            t0 = stop * j / rows
            t1 = stop * (j + 1) / rows
            for i in range(cols):
                u, v = 2 * i / cols - 1, 2 * (i + 1) / cols - 1
                p = [point(side, u, t0), point(side, v, t0), point(side, v, t1), point(side, u, t1)]
                if p[2] == p[3]:
                    p.pop()
                # Consistent rows on all roof orientations. Bin each run by eave length.
                across = max(1, round(length / 0.28)) / 10
                along = (a if short else b) / 1.96
                uv = [((f + 1) * across * 0.5, t * along) for f, t in [(u, t0), (v, t0), (v, t1), (u, t1)]]
                face(
                    p, mat, uv[: len(p)], tone=(patina, patina**1.10, patina**1.24) if mat == TILE else patina
                )
                if not j:
                    q, r = p[:2]
                    drop = min(0.28, 0.10 * h)
                    face(
                        [q[:2] + (q[2] - drop,), r[:2] + (r[2] - drop,), r, q], PAINT if mat == TILE else WOOD
                    )
                    face([r[:2] + (r[2] - drop,), q[:2] + (q[2] - drop,), (x, y, z - 0.08)], WOOD)
        if short and kind == "gable":
            left, right = point(side, -1, 0.48), point(side, 1, 0.48)
            top = point(side, 0, 1)
            if y==-1043 and w>54:
                face([left,right,top],GABLE_GOLD,[(.1,.2),(.9,.2),(.5,.6)])
                beam(left,right,.24,VERMILION,n=8)
                for p in (left,right):
                    beam(p,top,.34,VERMILION,n=10)
                    beam(Vector(p)-Vector((0,0,.30)),Vector(top)-Vector((0,0,.30)),.102,GILT,n=8)
            else:
                face([left, right, top], RED)
            for p in (left, right):
                beam(p, top, 0.13, mat)
        if detail:
            path = [point(side, 1, i / 12) for i in range(13)]
            for p, q in zip(path, path[1:]):
                beam(p, q, 0.17 if hero else 0.113, mat, n=6)
            # Raised ridges, spaced at the eaves. Narrowing towards the ridge follows the hip.
            count = max(4, round(length / (0.28 if detail == 2 else .345 if tower else 0.44)))
            for i in range(count):
                u = (i + 0.5) * 2 / count - 1

                def rib(t, delta):
                    pt = point(side, u + delta, t)
                    return (*pt[:2], pt[2] + (0.080 if not delta else 0.009))

                prev = None
                for j in range(9):
                    t = stop * j / 8
                    if (short or kind == "peak") and t == 1:
                        t = 0.985
                    edge = min(0.145 / length, 0.8 / count)
                    row = [rib(t, k) for k in [-edge, 0, edge]]
                    if detail==2 or framed:
                        for di in (1,-1):
                            pt=rib(t,di*edge*.68)
                            row.insert(2 if di==1 else 1,(*pt[:2],pt[2]+.053))
                    if prev:
                        for k in range(len(row)-1):
                            face(
                                [prev[k], prev[k + 1], row[k + 1], row[k]],
                                RIB if mat == TILE else mat,
                                tone=(.89+.075*cos(i*2.89)+.041*sin(i*.41))*(.90 if k==0 else 1),
                            )
                    prev = row
            if hero:
                # R21: the complete TRNKL roof-beast set (11 走兽 + 垂兽) at their measured stations.
                for name, z_ridge, size in TRNKL_BEASTS:
                    t = 1 - z_ridge / 1310.8
                    p = point(side, 1, t)
                    pa = point(side, 1, t - 0.004)
                    pb = point(side, 1, t + 0.004)
                    yaw = atan2(pa[0] - p[0], -(pa[1] - p[1]))
                    pitch = atan2(pb[2] - pa[2], hypot(pb[0] - pa[0], pb[1] - pa[1]))
                    ornament(name, p[0], p[1], p[2] + 0.12, size, yaw, False, pitch)
    if detail:
        for side in range(4):
            length = d if side % 2 else w
            count = max(4, round(length / (0.28 if detail == 2 else .345 if tower else 0.44)))
            for i in range(count):
                u = 2 * (i + 0.5) / count - 1
                p = point(side, u, 0)
                lip = Vector((p[0], p[1], p[2] - 0.078))
                inward = (Vector(point(side, u, 0.12)) - Vector(p)).normalized()
                if tower:
                    # Let the cap face the street even where the hip changes
                    # direction sharply. A slight pitch follows the falling rain.
                    p0=point(side,0,0)
                    p1=point(side,0,.1)
                    inward=Vector((p1[0]-p0[0],p1[1]-p0[1],0)).normalized()
                    inward.z=.137
                    inward.normalize()
                    # The coarse tubular end remains at a distance. Register
                    # one continuous run for the instanced near-field caps.
                    if i==0:
                        craft.mount("tileRun",*point(side,0,0),
                            (side+int(axis))*pi/2,length,count,lift)
                beam(lip + inward*.22, lip - inward*.14, .088, mat, n=10 if detail==2 else 8)
                if detail == 2:
                    # Projecting round antefix, pendant drip and alternating rafter ends.
                    q = lip - inward * 0.16
                    beam(q+inward*.041,q-inward*.024,.111,TILECAP,n=12)
                    beam(q-inward*.023,q-inward*.037,.081,mat,n=10)
                    tangent=Vector(point(side,u+1/count,0))-Vector(p)
                    q+=tangent
                    arc=[q+tangent*j-Vector((0,0,.011+.081*(1-j*j))) for j in (-.73,-.46,-.23,0,.23,.46,.73)]
                    face(arc,TILECAP,tone=.89)
                    for a0,b0 in zip(arc,arc[1:]):
                        face([a0,b0,b0+inward*.17,a0+inward*.17],mat,tone=.76)
                    if framed: continue
                    tail = lip + Vector((0, 0, -0.22))
                    tail += Vector((0,0,-.022))
                    if i%2==0:
                        foot=tail+Vector((0,0,-.181))+inward*.29
                        beam(foot,foot+inward*2.08,.119,LACQUER,n=8)
                        beam(foot-inward*.03,foot,.116,PAINT,n=8)
                        beam(foot-inward*.054,foot-inward*.032,.061,GILT,n=8)
                    r = tail + inward * 1.65
                    beam(tail, r, 0.085, VERMILION, n=6)
                    beam(tail - inward * 0.036, tail, 0.082, EMERALD, n=8)
                    beam(tail - inward * 0.045, tail - inward * 0.037, 0.048, GILT, n=6)
    if ridge:
        if detail:
            beam(local(-ridge, 0, z + h), local(ridge, 0, z + h), 0.32 if hero else 0.20, mat, n=8)
            for s in SIDES:
                px, py, pz = local(s * ridge, 0, z + h)
                if hero:
                    # Reuses the old ridge-end line as the installation datum. The TRNKL
                    # chiwen is uniform-scaled to 3.40 m high (footprint centred), then
                    # moved 0.80 m inward along the ridge and 0.69 m down so its flat
                    # underside seats into the ridge/hip junction without a visible gap.
                    # R20 lowers the R19 hang point (pz-0.30) by a further 0.39 m: the
                    # M4 review measured the 卷尾 0.71 m above the Palace Museum's 37.44 m
                    # overall height; 0.39 m of that is the model's 35.37 m ridge-beam
                    # convention, the remaining 0.32 m is kept so the tail sits 2.39 m
                    # above the ridge line exactly as the published figures describe.
                    # The west end is the mirrored instance in JS.
                    ornament("chiwen", ridge - 0.80, py, pz - 0.69, 3.4, 0, s < 0)
                    continue
                scale = 2.12 if y==-1043 else min(1.65, h * 0.36)
                lathe(
                    px,
                    py,
                    pz,
                    [
                        (0, 0.23 * scale),
                        (0.27 * scale, 0.25 * scale),
                        (0.71 * scale, 0.155 * scale),
                        (scale, 0.04 * scale),
                    ],
                    mat,
                    10,
                    0.67,
                )
                beam(
                    (px, py, pz + scale * 0.66),
                    local(s * (ridge + 0.33 * scale), 0, pz + scale * 0.90),
                    0.14 * scale,
                    mat,
                    0.03 * scale,
                )
    else:
        if round_finial:
            lathe(x,y,z+h,[(0,.418),(.112,.431),(.17,.387),(.235,.448),(.347,.375),
                (.39,.234),(.427,.277),(.489,.278),(.536,.204),(.628,.251),(.753,.326),
                (.895,.356),(1.037,.343),(1.154,.281),(1.251,.176),(1.321,.07),(1.33,.014)],GOLD,30)
            for i in range(18):
                a=i*pi/9
                beam((x+.416*cos(a),y+.416*sin(a),z+h+.162),
                     (x+.325*cos(a),y+.325*sin(a),z+h+.377),.044,GILT,n=7)
            return
        lathe(x, y, z + h, [(0, 0.32), (0.42, 0.42), (0.76, 0.17), (1.04, 0.24), (1.38, 0.05)], GOLD, 10)


def gate_leaf(x, y, z, width, height, sign, axis=False, handle=1):
    """A solid studded leaf. sign faces out from the wall or into the passage."""
    depth = 0.175
    def at(u, v, h):
        return (x + sign*v, y + sign*u, z+h) if axis else (x-sign*u, y+sign*v, z+h)

    def board(u, v, h, a, b, c, mat, tone=1):
        box(*at(u, v, h), a, b, c, mat, pi/2 if axis else 0, tone)

    # Give the joints a dark recess. The boards have actual end grain and thickness.
    board(0, -depth*.62, 0, width, .09, height, WOOD)
    for i in range(9):
        u = width*((i+.5)/9-.5)
        board(u, -.034, .01, width/9-.007, .119, height-.02, LACQUER, .91+.071*sin(i*2.47+x))
    for s in SIDES:
        board(s*(width/2-.060), .016, 0, .12, .086, height, VERMILION, .84)
        board(s*(width/2-.127), .034, .124, .028, .039, height-.248, LACQUER)
    for h0 in (.015,height-.146):
        board(0,.017,h0,width-.012,.106,.131,VERMILION,.84)
    for a in (.15,.50,.85):
        board(0,-.16,a*height-.085,width,.14,.17,LACQUER,.68)

    # Pass local transforms to Three for reusable cast-brass domes and ring knockers.
    door_hardware.append([x,z,-y,width,height,sign,int(axis),handle])


def gate_bay(x,y,z,w,h,opened=False):
    box(x,y,z,w,.64,.19,PLINTH)
    for side in SIDES:
        box(x+side*(w*.5-.10),y,z+.16,.225,.52,h-.12,LACQUER)
        box(x+side*(w*.5-.197),y-.27,z+.20,.052,.09,h-.23,VERMILION)
        width=w*.5-.24
        if opened:
            gate_leaf(x+side*(w*.5-.32),y+width*.5,z+.19,width,h-.31,-side,True,-side)
        else:
            gate_leaf(x+side*(width*.5+.022),y-.07,z+.19,width,h-.31,-1,False,-side)
    box(x,y,z+h-.12,w+.13,.70,.29,LACQUER)
    for i in (-1.5,-.5,.5,1.5):
        beam((x+w*.151*i,y-.31,z+h+.013),(x+w*.151*i,y-.51,z+h+.013),.106,VERMILION,n=8)
        beam((x+w*.151*i,y-.51,z+h+.013),(x+w*.151*i,y-.532,z+h+.013),.065,GILT,n=8)


def northern_gate(x,y,z,w,d,col):
    bay=w/5
    for i in (-1,0,1):
        gate_bay(x+bay*i,y+d*.41,z,bay-.34,col*.90,i==0)
    for s in SIDES:
        xx=x+s*2*bay
        yy=y-d*.375
        sill=col*.26
        box(xx,yy,z,bay,.61,sill,BRICK)
        box(xx,yy,z+sill-.09,bay,.83,.19,PLINTH)
        box(xx,yy+.08,z+sill,bay,.1,col*.92-sill,LIMEWASH,tone=.84)
        for i in range(21):
            box(xx+bay*(i/20-.5),yy-.10,z+sill,.114 if i%5==0 else .048,.15,col*.92-sill,LACQUER)
        for j in range(16):
            box(xx,yy-.09,z+sill+(col*.92-sill)*j/15,bay,.123,.112 if j in (0,15) else .05,VERMILION)
        box(x+s*1.5*bay,y,z,.50,d*.82,col*.94,WALL)
        box(x+s*(w*.5-.09),y,z,.46,d*.82,col*.94,WALL)
        box(xx,y+d*.41,z,bay,.52,col*.94,WALL)
    for i in (-1,0,1):
        box(x+i*bay,y+d*.41,z+col*.916,bay,.68,col*.09,PAINT)


def screen_relief(px,py,z,width,high,door,s):
    # Mortised stiles and transoms in front of the recessed paper backing.
    leaves=6 if px<-180 else 4
    for n in range(leaves):
        x=px+width*((n+.5)/leaves-.5)
        sw=width/leaves
        def level(r):
            return z+high*(r if door else (r-.34)/.66)
        for edge in SIDES:
            box(x+edge*(sw*.5-.056),py+s*.107,z,.085,.135,high,LACQUER)
            box(x+edge*(sw*.5-.101),py+s*.159,z,.014,.029,high,GILT,tone=.61)
        for r in ([.035,.278,.373,.847,.987] if door else [.373,.847,.987]):
            box(x,py+s*.097,level(r)-.055,sw-.11,.133,.11,LACQUER)
            box(x,py+s*.161,level(r)+.019,sw-.17,.018,.016,GILT)
        if door:
            for t in SIDES:
                box(x+t*sw*.375,py+s*.086,level(.046),.062,.085,high*.22,VERMILION)
            if n in (leaves//2-1,leaves//2):
                qx=x+(1 if n<leaves//2 else -1)*(sw*.5-.137)
                # The timber block stands clear of the gilt edge bead.
                box(qx,py+s*.115,level(.226)-.1,.142,.146,.20,LACQUER,tone=.78,top=.8)
                craft.mount("pull",qx,py+s*.198,level(.226),pi if s>0 else 0,min(.83,sw/.96))
            for r in (.198,.321):
                rx=sw*(.292 if r!=.321 else .313)
                rz=high*(.047 if r!=.321 else .029)
                craft.mount("bead",x,py,level(r),pi if s>0 else 0,rx,rz)
            box(x,py+s*.044,level(.072),sw*.69,.034,.058,LACQUER)
            box(x,py+s*.044,level(.106),sw*.67,.032,.026,GILT,tone=.78)
        craft.mount("lattice",x,py,level(.373),pi if s>0 else 0,sw-.176,level(.987)-level(.373))
    box(px,py+s*.10,z-.094,width+.18,.47,.14,LACQUER)


def stone_tablet():
    # Sample the five characters from the supplied oblique photograph with a
    # projective UV field. Independent stones and two raised mouldings catch light.
    x0,x1=-5.05,5.05
    z0,z1=7.39,9.53
    box(0,480.607,z0-.20,10.69,.32,z1-z0+.43,PLINTH,tone=.81)
    for i in range(5):
        panel((.5-(i+.5)/5)*10.10,480.776,z0,2.011,z1-z0,MUSEUM,1,(i/5,0,(i+1)/5,1))
    for s in SIDES:
        for dx,depth,w in [(.086,.145,.174),(.201,.246,.106),(.261,.179,.043)]:
            box(s*(x1+dx),480.738+depth*.46,z0-.265,w,depth,z1-z0+.53,PLINTH)
            box(0,480.738+depth*.46,(z1 if s==1 else z0)+s*dx-w/2,10.10+2*dx,depth,w,PLINTH)



def hall(
    x, y, z, w, d, height, nx, ny, key=None, kind="hip", double=True, detail=1, north=False, open_gate=False
):
    # Width and depth are column-centre distances. A bay is the space between two columns.
    hero = key == "taihedian"
    framed = key in ("jiaotai","kunningmen","qinandian","wuying","taihedian","zhonghedian","baohedian","wumen","shenwumen","qianqingmen","taihemen","qianqinggong")
    over = min(3.9,d*.158)
    main = y==-1043 or key in ("jiaotai","kunningmen","qinandian","wuying","qianqingmen", "taihemen", "taihedian", "shenwumen", "wumen", "qianqinggong", "baohedian")
    col = height * (0.39 if double else 0.53)
    radius = min(0.52, col * 0.049)
    inset = min(2.65, d * 0.105)
    core = d - 2 * inset
    if key == "qianqingmen":
        northern_gate(x,y,z,w,d,col)
    elif key == "taihemen":
        for s in SIDES:
            mid=x+s*w*.374
            box(mid,y,z,w*.24,d*.68,col,RED)
            gate_bay(mid,y-d*.34-.18,z,w*.234,col*.91)
    if key=='wuying':
        # The main tablet on the centre bay, directly below the eave.
        box(x,y-d*.5-.855,z+col-1.785,1.82,.202,2.54,VERMILION)
        panel(x,y-d*.5-.968,z+col-1.778,1.75,2.526,WY_SIGN)
    if key=='jiaotai':
        # Raised brass fillets on the central folding doors and side window frames.
        for side in SIDES:
            py=y+side*(d*.5-inset+.26)
            for i in (-1,0,1):
                mid=x+i*((w/nx)-inset*.5)
                span=w/nx-(inset if i else 0)-.235
                bot=z+(.18 if not i else col*.245)
                top=z+col*.923
                for j in range(5):
                    xx=mid+span*(j/4-.5)
                    box(xx,py,bot,.058,.048,top-bot,GILT)
                    if not i:
                        box(xx,py+.015*side,bot+.22,.078,.05,.19,GILT)
                levels=(bot,top-.05,top-.52) if i else (bot,top-.05,top-.52,bot+1.88,bot+.55)
                for h in levels:
                    box(mid,py+side*.041,h,span+.035,.046,.054,GILT)
                if i:
                    for offset in SIDES:
                        xx=mid+span*.254*offset
                        for j in range(6):
                            box(xx+span*.071*(j-2.5),py+side*.037,bot+.048,.041,.056,top-bot-.55,LACQUER)

        box(x,y-d*.5-1.02,z+col-2.064,1.52,.309,2.268,LACQUER)
        panel(x,y-d*.5-1.19,z+col-2.058,1.51,2.258,JTSIGN)
    if not open_gate:
        box(x, y, z + .48, w - 2 * inset, core, col - .48, RED)
        box(x, y, z, w - 2 * inset + 0.12, core + 0.12, 0.48, STONE)
    for axis in (0, 1):
        span, depth, count = (d, w, ny) if axis else (w, d, nx)
        bay = span / count
        for side in SIDES:

            def site(u, v):
                return (x + v * side, y + u) if axis else (x + u, y + v * side)

            for i in range(count + 1):
                u = (i - count / 2) * bay
                px, py = site(u, depth / 2)
                if not axis or i not in (0, count):
                    if framed:
                        craft.pier(px,py,z,radius)
                    else:
                        lathe(px,py,z,[(0,radius*1.55),(.25,radius*1.42),(.38,radius*1.18)],STONE,24 if main else 10)
                    lathe(
                        px,
                        py,
                        z,
                        [
                            (0.33, radius),
                            (0.46, radius * 1.02),
                            (col * 0.6, radius * 0.97),
                            (col, radius * 0.90),
                        ],
                        LACQUER,
                        32 if main else 12,
                    )
                    if main and not framed:
                        lathe(
                            px,
                            py,
                            z,
                            [
                                (0.04, radius * 1.57),
                                (0.13, radius * 1.59),
                                (0.18, radius * 1.46),
                                (0.26, radius * 1.45),
                                (0.29, radius * 1.38),
                                (0.37, radius * 1.23),
                                (0.42, radius * 1.19),
                            ],
                            PLINTH,
                            28,
                        )
                        lathe(px, py, z, [(col - 0.92, radius * 0.94), (col - 0.86, radius * 0.94)], GILT, 24)

                if i == count:
                    continue
                start = max(-span / 2 + inset, u)
                end = min(span / 2 - inset, u + bay)
                if open_gate or end - start < 0.45:
                    continue
                px, py = site((start + end) / 2, depth / 2 - inset + 0.04)
                center=abs(i-(count-1)/2)
                door=not axis and center<(2.5 if hero else .5 if key in ('wuying','jiaotai') else 1.6)
                bottom = 0.14 if door else col * 0.24
                panel(
                    px,
                    py,
                    z + bottom,
                    end - start - 0.14,
                    col * 0.93 - bottom,
                    PORTICO if y==-1043 and not axis else (
                        WUYING if not axis and key=="wuying" else SCREEN if not axis and key in ("jiaotai","qinandian","wuying","wumen","shenwumen","qianqinggong","taihedian","zhonghedian","baohedian") else DOOR),
                    side,
                    (0, 0 if door else 0.34, 1, 1),
                    axis,
                )
                if y==-1043 and not axis:
                    for n in range(5):
                        xx=px+(n/4-.5)*(end-start-.14)
                        box(xx,py+side*.075,z+bottom,.135,.21,col*.93-bottom,LACQUER,tone=.46)
                    box(px,py+side*.098,z+col*.56,end-start,.17,.185,VERMILION,tone=.46)
                if key in ("jiaotai","qinandian","wuying","wumen","shenwumen","qianqinggong","taihedian","zhonghedian","baohedian") and not axis:
                    screen_relief(px,py,z+bottom,end-start-.14,col*.93-bottom,door,side)
                if main and (axis or key not in ("jiaotai","qinandian","wuying","wumen","shenwumen","qianqinggong","taihedian","zhonghedian","baohedian")):
                    breadth = end - start - 0.14
                    high = col * 0.93 - bottom
                    for lower in (0, high - 0.085):
                        box(px, py, z + bottom + lower, breadth + 0.1, 0.27, 0.115, LACQUER, axis * pi / 2)
                    for ii in range(5):
                        sx, sy = site(start + 0.07 + breadth * ii / 4, depth / 2 - inset + 0.123)
                        box(sx, sy, z + bottom, 0.096, 0.105, high, LACQUER, axis * pi / 2)
                    if door:
                        for ii in range(4):
                            sx, sy = site(start + 0.07 + breadth * (ii + 0.5) / 4, depth / 2 - inset + 0.116)
                            box(
                                sx,
                                sy,
                                z + bottom + high * 0.345,
                                breadth / 4 - 0.06,
                                0.08,
                                0.083,
                                GILT,
                                axis * pi / 2,
                            )
                if not axis and not door and (hero or key in ("wuying","jiaotai")):
                    panel(px,py+side*.075,z+.07,end-start-.045,bottom-.16,
                          GRILLE if hero else BRICK,side,(0,0,1,1))
                if not door:
                    box(px, py, z + bottom - 0.12, end - start, 0.22, 0.15, RED, axis * pi / 2)
            if framed:
                yaw = (side*pi/2 if axis else pi if side==1 else 0)
                px,py=site(0,depth/2)
                # Column-head sets are aligned to the bays. The corner is shared.
                craft.mount("brackets",px,py,z+col-.32,yaw,span,count,over,inset,0)
                if double:
                    px,py=site(0,depth*(.40 if axis else .355))
                    craft.mount("brackets",px,py,z+col+.85+height*.22-.97,yaw,
                                span*(.71 if axis else .80),count,over,inset,1)
            elif detail:
                n = max(3, round(span / 1.7))
                for j in range(n + 1):
                    px, py = site(span * (j / n - 0.5), depth / 2 + 0.24)
                    if main:
                        # Cantilevered timber arms, transverse cups and gold end bands.
                        for t in (-1, 1):
                            startp = (*site(span * (j / n - 0.5), depth / 2 + 0.34), z + col + 0.02)
                            endp = (*site(span * (j / n - 0.5) + t * 0.55, depth / 2 + 1.29), z + col + 0.51)
                            beam(startp, endp, 0.125, EMERALD, 0.091, 4)
                            box(*endp, 0.22, 0.31, 0.17, VERMILION, axis * pi / 2)
                        for level in range(3):
                            ox, oy = site(span * (j / n - 0.5), depth / 2 + 0.48 + 0.38 * level)
                            box(
                                ox,
                                oy,
                                z + col - 0.25 + 0.30 * level,
                                0.3 + 0.19 * level,
                                0.66,
                                0.17,
                                EMERALD,
                                axis * pi / 2,
                            )
                            fx, fy = site(span * (j / n - 0.5), depth / 2 + 0.82 + 0.38 * level)
                            box(
                                fx,
                                fy,
                                z + col - 0.238 + 0.30 * level,
                                0.22 + 0.13 * level,
                                0.046,
                                0.046,
                                GILT,
                                axis * pi / 2,
                            )
                    for i in range(3):
                        box(
                            px,
                            py,
                            z + col - 0.12 + 0.27 * i,
                            0.46 + i * 0.35,
                            0.9 + i * 0.50,
                            0.28,
                            PAINT,
                            axis * pi / 2,
                        )
    box(x, y, z + col - 0.20, w + 0.55, d + 0.55, 0.58, PAINT)
    box(x, y, z + col + 0.41, w + 1.6, d + 1.6, 0.46, PAINT)
    if main:
        # Close the gap over the rear frame; recessed coffer strips extend across the soffit.
        for k in range(nx):
            cx=x+w*((k+.5)/nx-.5)
            for side in SIDES:
                box(cx,y+side*(d*.5-.36),z+col-.47,w/nx+.015,1.32,.26,PAINT)
                box(cx,y+side*(d*.5+.124),z+col-.68,w/nx-.28,.22,.096,BAND)
    if detail:
        # Layered eave beams and gilded trim remain readable below the deep overhang.
        for s in SIDES:
            for band, rise in [(-0.53, 0.14), (0.18, 0.12), (0.68, 0.12)]:
                box(
                    x,
                    y + s * (d / 2 + (0.94 if band > 0.4 else 0.50)),
                    z + col + band,
                    w + 1.15,
                    0.13,
                    rise,
                    PAINT if framed else OCHRE,
                )
            for k in range(nx):
                a = x + ((k + 0.5) / nx - 0.5) * w
                box(a, y + s * (d / 2 + 0.21), z + col - 0.74, w / nx - 0.42, 0.32, 0.58, PAINT)
                box(a, y + s * (d / 2 + 0.39), z + col - 0.52, w / nx - 0.62, 0.04, 0.08, GOLD)
    eave = z + col + 0.85
    over = min(3.9, d * 0.158)
    def painted_bays(span_x, span_y, off_x, off_y, low, high):
        # R21: wrap the painted band around all four sides. Previously only the north/south faces
        # received HALL_PAINT panels; the east/west faces fell back to the stretched dougong atlas
        # on the core box (the blurred blue-gold band on Taihedian's flanks).
        for axis, (span, count, off) in enumerate(((span_x, nx, off_y), (span_y, ny, off_x))):
            for k in range(count):
                alternate = abs(k - count // 2) % 2
                grass = (key in ('wumen', 'wuying') and alternate) or (key == 'taihemen' and not alternate)
                c = (k + .5) / count - .5
                for s in SIDES:
                    for j, (t, h) in enumerate(((.0, .364), (.399, .601))):
                        pigment = HALL_PAINT if key not in ('wumen', 'taihemen', 'wuying') else (
                            GRASS_PAINT if bool(grass) == bool(j) else DRAGON_PAINT)
                        if axis == 0:
                            panel(x + c * span, y + s * (off + .004 * j), low + t * high, span / count - .09, high * h, pigment, s)
                        else:
                            panel(x + s * (off + .004 * j), y + c * span, low + t * high, span / count - .09, high * h, pigment, s, (0, 0, 1, 1), 1)
    if framed:
        painted_bays(w, d, w / 2 + .587, d / 2 + .587, z + col - 1.094, 1.213)
        for s in SIDES:
            box(x,y+s*(d/2+.305),z+col-1.106,w,.52,.418,PAINT,tone=.65)
            for k in range(nx+1):
                cx=x+(k/nx-.5)*w
                if key in ('taihedian','qianqingmen','qianqinggong','jiaotai','kunningmen','qinandian'):
                    box(cx,y+s*(d/2+.32),z+col-1.147,radius*1.13,.60,1.288,LIULI,tone=(.016,.04,.06))
                    panel(cx,y+s*(d/2+.63),z+col-1.136,radius*1.107,1.251,PIERPAINT,s)
                else:
                    box(cx,y+s*(d/2+.32),z+col-1.147,radius*1.13,.60,1.288,EMERALD,tone=.66)
                    panel(cx,y+s*(d/2+.628),z+col-1.136,radius*1.107,1.251,PAINT,s,(.104,.43,.181,.574))
    if hero:
        # Vertical door leaf straps at the joints of the five gilded bays.
        for s in SIDES:
            for n in range(-2,3):
                for k in range(4):
                    dx=w/nx*(n+(k-1.5)/4)
                    for j in SIDES:
                        for level in (.357,.815):
                            box(dx+j*.558,y+s*(d*.5-inset+.233),z+col*level,.032,.053,.833,GILT)
                            box(dx+j*.361,y+s*(d*.5-inset+.237),z+col*level+(.814 if level>.6 else .0),.416,.054,.051,GILT)
    if double:
        waist = height * 0.22
        roof(x, y, eave, w + 2 * over, d + 2 * over, waist * 0.80, "hip", detail, framed=framed)
        uw, ud = w * 0.80, d * 0.71
        box(x, y, eave + 0.05, uw, ud, waist * 0.96, PAINT)
        for s in SIDES:
            if main:
                for k in range(nx):
                    cx=x+((k+.5)/nx-.5)*uw
                    # Independent panels must occupy disjoint vertical spans. The old
                    # .45-.79 and .68-.80 spans doubled the painted surface.
                    for bottom, top in ((.28,.40),(.45,.73),(.73,.80)):
                        box(cx, y+s*(ud/2+.172), eave+waist*bottom, uw/nx-.51,
                            .172, waist*(top-bottom), PAINT)
                    for j in (-1,1):
                        box(cx+j*(uw/nx*.5-.34),y+s*(ud/2+.263),eave+waist*.34,.081,.057,waist*.42,GILT)
            for k in range(nx + 1):
                px = x + (k / nx - 0.5) * uw
                box(px, y + s * (ud / 2 + 0.075), eave + waist * 0.28, 0.43, 0.44, waist * 0.60, RED)
            for fraction in (0.35, 0.73):
                box(x, y + s * (ud / 2 + (.146 if main else .12)), eave + waist * fraction, uw + 0.5, 0.27, 0.105, PAINT if framed else OCHRE)
            if detail and not framed:
                n = round(uw / 1.54)
                for k in range(n + 1):
                    px = x + (k / n - 0.5) * uw
                    box(px, y + s * (ud / 2 + 0.63), eave + waist * 0.79, 0.42, 1.44, 0.44, PAINT)
                    box(px, y + s * (ud / 2 + 0.92), eave + waist * 0.84, 0.84, 1.84, 0.40, PAINT)
        if framed:
            painted_bays(uw, ud, uw / 2 + .326, ud / 2 + .326, eave + waist * .375, waist * .395)
        box(x, y, eave + waist * 0.77, uw + 1.5, ud + 1.5, waist * 0.24, PAINT)
        if key and key != "qinandian":
            pw = min(2.6, waist * 0.43)
            s = 1 if north else -1
            plaque(key, x, y + s * (ud / 2 + 1.12), eave + waist * 0.34, pw, s)
        eave += waist
        w_top, d_top = uw + over * 2, ud + over * 2
    else:
        if key and key not in ("wuying","jiaotai","kunningmen"):
            plaque(key, x, y - d / 2 - 0.56, z + col * 0.65, min(1.75, col * 0.23))
        w_top, d_top = w + over * 2, d + over * 2
    roof(x, y, eave, w_top, d_top, z + height - eave, kind, detail, hero=hero, framed=framed, round_finial=key=="jiaotai")


def gallery(x, y, z, w, d, h=4.2, mat=TILE, open_work=False):
    along = d > w
    if not open_work:
        box(x, y, z, w * 0.86, d * 0.86, h, RED, tone=0.88)
    box(x, y, z + h - 0.45, w, d, 0.5, PAINT if mat == TILE else WOOD)
    length, breadth = max(w, d), min(w, d)
    count = max(2, round(length / 3.8))
    for s in SIDES:
        for i in range(count + 1):
            u = length * (i / count - 0.5)
            v = s * breadth * 0.47
            px, py = (x + v, y + u) if along else (x + u, y + v)
            box(px, py, z, 0.32, 0.32, h, RED)
    roof(x, y, z + h, w + 1.8, d + 1.8, min(4, breadth * 0.34), "hip", 0, mat, along)


def corner(sx, sy):
    x, y = sx * 363, sy * 467
    box(x, y, 0, 27, 27, 9.9, BRICK)
    box(x, y, 0.07, 27.1, 27.1, 0.65, STONE)
    for k in range(14):
        offset = 1.92 * k - 12.5
        box(x + offset, y + sy * 13.12, 9.9, 1.12, 0.72, 0.76, BRICK)
        box(x + sx * 13.12, y + offset, 9.9, 0.72, 1.12, 0.76, BRICK)
    box(x, y, 9.62, 27.25, 27.25, 0.18, STONE)
    terrace(x, y, 9.9, 21, 21, 0.84)
    for s in SIDES:
        railing((x - 10, y + s * 10, 10.74), (x + 10, y + s * 10, 10.74))
        railing((x + s * 10, y - 10, 10.74), (x + s * 10, y + 10, 10.74))
    # Square heart and four unequal projections. North/east are outer sides at NE.
    box(x, y, 10.74, 8.73, 8.73, 7.35, RED)
    for axis in (0, 1):
        for side in SIDES:
            outer = side == (sx if axis else sy)
            extra = 1.60 if outer else 3.98

            def pos(u, v):
                return (x + side * v, y + u) if axis else (x + u, y + side * v)

            front = 4.365 + extra
            px, py = pos(0, 4.3 + extra / 2)
            box(px, py, 10.74, 4.12, extra + 0.16, 5.1, RED, axis * pi / 2)
            for i in (-1, 0, 1):
                v = front if not i else 4.365
                px, py = pos(3.18 * i, v + 0.045)
                panel(px,py,11.13,2.18 if i else 3.88,3.6,SCREEN,side,(0,.21,1,1),axis)
                for leaf in range(4):
                    size=(2.18 if i else 3.88)/4
                    ax,ay=pos(3.18*i+(leaf-1.5)*size,v+.045)
                    craft.mount("lattice",ax,ay,11.88,side*pi/2 if axis else pi if side>0 else 0,size*.88,2.78)
                for du in SIDES:
                    px, py = pos(3.18 * i + du * (1.13 if i else 2.04), v + 0.125)
                    lathe(px, py, 10.74, [(0, 0.17), (4.7, 0.145)], RED, 8)
                box(*pos(3.18 * i, v + 0.12), 14.66, 2.12 if i else 4.11, 0.27, 0.245, PAINT, axis * pi / 2)
            yaw=side*pi/2 if axis else pi if side>0 else 0
            px,py=pos(0,front)
            for elevation in (14.35,16.25):
                craft.mount("brackets",px,py,elevation,yaw,4.05,2,1.45,0,2)
                upper=elevation>15
                half_x,half_y=(3.65,3.25) if upper else (3.75,3.40)
                u,v=pos(0,front-1.82+(half_x if axis else half_y))
                craft.mount("soffit",u,v,16.82 if upper else 15.05,yaw,
                            2*(half_y if axis else half_x),24,1.1935 if upper else .62,1.43)
            for side_dir in SIDES:
                return_yaw=yaw+side_dir*pi/2
                cx,cy=pos(0,front-1.82)
                dx,dy=sin(return_yaw),-cos(return_yaw)
                craft.mount("brackets",cx+dx*2.12,cy+dy*2.12,14.36,return_yaw,3.14,2,1.48,0,2)
                for h0,a,b,lift in ((15.05,3.75,3.40,.62),(16.82,3.65,3.25,1.1935)):
                    q=b if axis else a
                    craft.mount("soffit",cx+dx*q,cy+dy*q,h0,return_yaw,2*(a if axis else b),24,lift,1.55)
            px, py = pos(0, front - 1.82)
            roof(px, py, 15.25, 7.5, 6.8, 2, "hip", 1, axis=not axis, tower=True)
            roof(px, py, 17.1, 7.3, 6.5, 3.85, "gable", 1, axis=not axis, tower=True)
    for u in SIDES:
        for v in SIDES:
            beam((x+u*3.33,y+v*3.33,14.88),(x+u*6.19,y+v*6.19,15.693),.203,VERMILION,.133,8)
    box(x, y, 17.1, 8.76, 8.76, 3.35, PAINT)
    roof(x, y, 15.25, 12.4, 12.4, 2.2, "hip", 1, tower=True)
    roof(x, y, 17.36, 12.1, 12.1, 3.72, "hip", 1, tower=True)
    for axis in (False, True):
        roof(x, y, 20.25, 13.8, 8.6, 5.8, "gable", 1, axis=axis, tower=True)
    lathe(x, y, 26.05, [(0, 0.45), (0.42, 0.32), (0.78, 0.47), (1.12, 0.16), (1.45, 0.04)], GOLD)
    # The low waterside pavilion sits in front of the tower, on its own quay.
    if sy > 0:
        box(x, 488, -1.9, 32, 13, 2.85, BRICK)
        box(x, 488, 0.95, 32.4, 13.4, 0.2, STONE)
        gallery(x, 488, 1.15, 29, 9, 4.5, GREY, True)
        railing((x - 14.5, 492.7, 1.15), (x + 14.5, 492.7, 1.15), 2.4, 0.69)
        for j in range(13):
            box(x + sx * (16 + j * 0.39), 490, -1.78, 0.4, 4, 2.93 - j * 0.19, STONE)
        for n in range(16):
            px = x - 14.2 + n * 1.89
            box(px, 492.5, 5.18, 0.4, 0.62, 0.48, PAINT)


def pierced(x, y, w, d, h, openings, vaulted=False, court_gate=False):
    # A solid stone footing carries each pier. Never wrap two complete boxes
    # around the reveal or the exposed end of the gate at the same X plane.
    def pier(left, right):
        cx, span = x + (left + right) / 2, right - left
        sill = .95
        box(cx, y, 0, span, d + .18, sill, BRICK)
        box(cx, y, sill, span, d, h - sill, RED)
        if y==-470:
            for s in SIDES:
                for low,t,deep in ((.012,.192,.33),(.204,.532,.22),(.736,.109,.32),(.845,.102,.27)):
                    box(cx,y+s*(d/2+deep*.5+.028),low,span-.038,deep,t,PLINTH,tone=.86)

    edge = -w / 2
    for center, width, high in openings:
        start = center - width / 2
        pier(edge, start)
        if vaulted:
            radius = width / 2

            # The palace gates have a rectangular exterior and a vaulted passage.
            # Start the vault behind the timber lintel, continuing to the inner face.
            outer = vaulted if type(vaulted) is int else 0

            def arch(k, sy, lip=0):
                theta = pi * (1 - k / 24)
                return (
                    x + center + (radius + lip) * cos(theta),
                    y + sy * (d / 2 + (0.05 if lip else 0) - (1.28 if sy == outer else 0)),
                    high - radius + (radius + lip) * sin(theta),
                )

            for k in range(24):
                for s in SIDES:
                    a, b = arch(k, s), arch(k + 1, s)
                    face([a, b, (*b[:2], h), (*a[:2], h)][::-s], WALL if s != outer else BRICK)
                    if s != outer and not court_gate:
                        face([a, b, arch(k + 1, s, 0.32), arch(k, s, 0.32)][::-s], BRICK)
                if court_gate:
                    # Short, dark red entrance reveal, then the light plaster intrados.
                    for ya,yb,surface in ((-18,-13.36,ROSE_WALL),(-13.36,16.85,LIMEWASH),(16.85,18,ROSE_WALL)):
                        def vault_point(j,l):
                            p=arch(j,-1)
                            return (p[0],y+l,p[2])
                        face([vault_point(k,ya),vault_point(k,yb),vault_point(k+1,yb),vault_point(k+1,ya)],surface)
                else:
                    face([arch(k, -1), arch(k, 1), arch(k + 1, 1), arch(k + 1, -1)], BRICK, tone=0.53)
            if outer:
                yy = y + outer * (d / 2 - 0.632)
                lintel = high - 0.37
                box(x + center, yy, lintel, width, 1.27, h - lintel, WALL)
                box(x + center, y + outer * (d / 2 + 0.08), lintel - 0.38, width + 0.82, 0.32, 0.73, GATE_BEAM)
                box(x + center, y + outer * (d / 2 + 0.105), lintel + 0.29, width + 0.86, 0.36, 0.061, GATE_BEAM)
            for s in SIDES:
                for sy in SIDES:
                    if sy == outer or court_gate:
                        continue
                    box(
                        x + center + s * (radius + 0.16),
                        y + sy * (d / 2 + 0.025),
                        0,
                        0.32,
                        0.08,
                        high - radius,
                        BRICK,
                    )
        else:
            box(x + center, y, high, width, d, h - high, RED)
        for s in SIDES:
            if not vaulted:
                box(x + center, y + s * (d / 2 + 0.075), high, width + 0.36, 0.22, 0.41, OCHRE)
            if court_gate:
                dx=x+center+s*(width/2-.032)
                box(dx,y+1.75,1.03,.082,30.24,high-radius-1.01,LIMEWASH)
                box(dx-s*.079,y+1.75,.01,.142,30.24,1.10,DADO)
                for zz,dd,ht in [(.04,.33,.20),(.28,.30,.065),(1.06,.25,.125),(1.205,.19,.07)]:
                    box(dx-s*.106,y+1.75,zz,dd,30.24,ht,DADO,tone=.91)
                # Paired gate stiles frame the northern exit.
                box(dx-s*.08,y+16.85,0,.22,.26,high-radius+.02,LACQUER)
                box(dx-s*.19,y+16.85,0,.13,.28,high-radius,VERMILION)
            # Hinge side follows the exterior, including the north-facing gate.
            entry = outer if vaulted and outer else -1
            px = x + center + s * (width / 2 - .24)
            gate_leaf(px,y+entry*(d/2-width*.25-1.57),.055,width*.482,
                      high-.13-(width*.5 if vaulted else 0),-s,True,s*entry)
        if court_gate:
            box(x+center,y+16.85,high-radius-.05,width,.26,.20,LACQUER)
            for j in range(-10,11):
                off=width*j/22
                box(x+center+off,y+16.85,high-radius+.08,.075,.114,sqrt(radius*radius-off*off)-.066,VERMILION)
            # Extend the stone sill exactly to the north walkway.
            box(x+center,y,.062,width-.27,d,.028,PAVE,tone=.70)
        edge = center + width / 2
    pier(edge, w / 2)
    box(x, y, h - 0.24, w + 0.3, d + 0.32, 0.29, STONE)


def wall(x, y, length, along=False):
    a = pi / 2 if along else 0
    # Brick core with a battered face, red finish and a separate inner parapet.
    sign = 1 if (x if along else y) > 0 else -1

    def at(u, v, z):
        return (x + v * sign, y + u, z) if along else (x + u, y + v * sign, z)

    box(x, y, 0, length, 8.62, 0.93, BRICK, a)
    box(x, y, 0.93, length, 6.64, 8.97, WALL, a)
    for s in SIDES:
        pts = [
            at(-length / 2, s * 4.27, 0.9),
            at(length / 2, s * 4.27, 0.9),
            at(length / 2, s * 3.35, 9.9),
            at(-length / 2, s * 3.35, 9.9),
        ]
        face(pts[:: s * sign * (1 if along else -1)], WALL, tone=0.93)
    box(x, y, 9.78, length, 6.82, 0.16, BRICK, a)
    box(*at(0, 3.12, 9.89), length, 0.45, 0.74, BRICK, a)
    count = round(length / 2.05)
    for i in range(count):
        u = (i + 0.5) * length / count - length / 2
        box(*at(u, 3.12, 10.62), 1.22, 0.45, 0.61, BRICK, a)
        box(*at(u, 3.12, 11.19), 1.27, 0.51, 0.08, PLINTH, a)
    box(*at(0, -3.08, 9.9), length, 0.44, 1.00, WALL, a)
    box(*at(0, -3.08, 10.9), length, 0.68, 0.14, TILE, a)
    beam(at(-length / 2, -3.08, 11.08), at(length / 2, -3.08, 11.08), 0.14, TILE)


def perimeter():
    for sy in SIDES:
        gap = 81 if sy < 0 else 55
        for sx in SIDES:
            # Return the wall end inside the pier so the hidden cap cannot coincide
            # with the exposed side of Wumen or Shenwumen. Keep the corner fixed.
            joint = gap - .08
            wall(sx * (joint + 350) / 2, sy * 475, 350 - joint)
            corner(sx, sy)
    for s in SIDES:
        for low, high in [(-454, -382), (-316, 454)]:
            wall(s * 371, (low + high) / 2, high - low, True)
        box(s * 371, -349, 0, 17, 66, 9.4, RED)
        gallery(s * 371, -349, 9.4, 14, 43, 6.2)
        box(s * 411, -349, -2, 67, 26, 2.04, BRICK)
    flush("Corners_and_curtain_walls")
    pierced(
        0,
        -470,
        162,
        29,
        12,
        [(-70, 5, 6.3), (-14, 5.2, 6.6), (0, 6.4, 7.5), (14, 5.2, 6.6), (70, 5, 6.3)],
        vaulted=-1,
    )
    hall(0, -470, 12, 60.05, 25, 25.6, 9, 5, "wumen", detail=2)
    for s in SIDES:
        # Each recessed side passage turns through the inside corner. Three openings
        # are visible from the south and five exit on the north face.
        box(s * 72, -528.5, .95, 18, 74, 11.02, RED)
        box(s * 72, -528.5, 0, 18.12, 74.1, 0.95, BRICK)
        box(s * 76.75, -488, 0, 8.5, 7, 11.97, RED)
        for low,t,deep in ((.012,.192,.33),(.204,.532,.22),(.736,.109,.32),(.845,.102,.27)):
            box(s*(63-deep*.5),-528.53,low,deep,74.06,t,PLINTH,tone=.86)
            box(s*72,-565.5-deep*.5,low,18.02,deep,t,PLINTH,tone=.86)
        box(s * 67.75, -488, 6.3, 9.5, 7, 5.67, RED)
        box(s * 62.95, -488, 6.3, 0.22, 7.1, 0.4, OCHRE)
        for u in (63.4, 80.6):
            railing((s * u, -564, 12.03), (s * u, -485, 12.03), spacing=2.8, h=0.88)
        railing((s * 1, -484.1, 12.04), (s * 63, -484.1, 12.04), spacing=2.6, h=0.88)
        railing((s * 1, -455.9, 12.04), (s * 80, -455.9, 12.04), spacing=2.6, h=0.88)
        box(s * 72, -525, 11.97, 18, 81, 0.04, PALE)
        gallery(s * 72, -518, 12, 12, 62, 4.9)
        for y in (-557, -470):
            hall(s * 72, y, 12, 14, 14, 15, 3, 3, kind="peak")
        gallery(s * 46, -470, 12, 22, 11, 4.5)
    flush("Meridian_gate")
    pierced(0, 468, 110, 25, 10.6, [(-11, 5.5, 5.8), (0, 6.2, 6.5), (11, 5.5, 5.8)], vaulted=1)
    hall(0, 468, 10.6, 38, 15, 20.8, 5, 1, "shenwumen", north=True, detail=2)
    stone_tablet()
    for s in SIDES:
        for i in range(28):
            box(s * (0.95 + 1.96 * i), 480, 10.6, 1.22, 0.75, 0.8, BRICK)
        # Parallel lateral horse ramps between the garden and the inner face of the wall.
        for i in range(55):
            xx = s * (101 - i)
            box(xx, 450, 0, 1.005, 10, 10.6 * (i + 1) / 55, BRICK)
        railing((s * 101, 445, 0.12), (s * 47, 445, 10.6))
        box(s * 43, 451, 0, 7, 10.5, 10.6, BRICK)
    flush("Gate_of_divine_prowess")


def river_y(x):
    return -403 + 29 * (x / 102) ** 2


def bridge(x, y, w, half):
    for i in range(32):

        def curve(k):
            u = k / 16 - 1
            return y + half * u, 1.25 * (1 - u * u) + 0.08, -1.88 + 2.48 * sqrt(max(0, 1 - u * u))

        ya, za, lo = curve(i)
        yb, zb, hi = curve(i + 1)
        left, right = x - w / 2, x + w / 2
        face([(left, ya, za), (right, ya, za), (right, yb, zb), (left, yb, zb)], PALE)
        face([(left, yb, hi), (right, yb, hi), (right, ya, lo), (left, ya, lo)], STONE)
        for s in SIDES:
            xx = x + s * w / 2
            points = [(xx, ya, lo), (xx, yb, hi), (xx, yb, zb), (xx, ya, za)]
            face(points[::s], STONE, tone=0.81)
            beam((xx, ya, lo), (xx, yb, hi), 0.13, STONE)
    for s in SIDES:
        xx = x + s * (w / 2 - 0.12)
        for i in range(8):
            ya, za, _ = curve(i * 4)
            yb, zb, _ = curve(i * 4 + 4)
            railing((xx, ya, za), (xx, yb, zb), 2.7)


def ground():
    # One water plane is revealed through openings in the solid land, including the bow channel.
    box(0, 81, -2, 785, 828, 2, PAVE)
    box(0, -480, -2, 785, 30, 2, PAVE)
    for s in SIDES:
        box(s * 247.25, -399, -2, 290.5, 132, 2, PAVE)
    for i in range(102):
        x = -102 + i * 2
        a, b = river_y(x), river_y(x + 2)
        for s in SIDES:
            boundary = -333 if s == 1 else -465
            lo, hi = a + s * 8, b + s * 8
            face([(x, lo, 0), (x + 2, hi, 0), (x + 2, boundary, 0), (x, boundary, 0)][::s], PAVE)
            face([(x, lo, -2), (x + 2, hi, -2), (x + 2, hi, 0), (x, lo, 0)][::s], BRICK)
            beam((x, lo, 0.04), (x + 2, hi, 0.04), 0.15, STONE, n=4)
    for s in SIDES:
        for start, end in [(-102, -34), (-25, -19), (-10, -5), (5, 10), (19, 25), (34, 102)]:
            for x in range(start, end, 4):
                x2 = min(x + 4, end)
                railing((x, river_y(x) + s * 8, 0), (x2, river_y(x2) + s * 8, 0), 2.2)
    for x in [-30, -14, 0, 14, 30]:
        bridge(x, river_y(x), 8.3 if x == 0 else 6.6, 11.5)
    for x, y, w, d in [(0, -548, 191, 106), (0, 521, 46, 52)]:
        box(x, y, -2, w, d, 2.01, PAVE)
    for s in SIDES:
        railing((s * 22.6, 495, 0), (s * 22.6, 547, 0), 2.6)
        box(s * 393, 0, -2, 1, 990, 2.4, BRICK)
        box(s * 445, 0, -2, 1, 1096, 2.5, BRICK)
        for sign in SIDES:
            end = 23 if sign == 1 else 96
            box(s * (393 + end) / 2, sign * 495, -2, 393 - end, 1, 2.45, BRICK)
            box(s * (445 + end) / 2, sign * 547, -2, 445 - end, 1, 2.55, BRICK)
    # Tree belts throughout the outer parks, broken by roads flanking the moat.
    for s in SIDES:
        box(s * 551, 0, -0.09, 178, 1094, 0.108, GRASS)
        box(s * 544, 0, 0.019, 10, 1094, 0.023, PAVE, tone=0.7)
        box(s * 364, -795, -0.06, 558, 456, 0.086, GRASS)
        box(s * 370, -953, 0.027, 525, 9, 0.032, PAVE)
        for x in (412, 509):
            box(x * s, -802, 0.027, 9, 479, 0.032, PAVE)
        box(s * 360, 860, -0.06, 560, 545, 0.072, GRASS)
        box(s * 230, 846, 0.015, 11, 530, 0.033, PAVE)
        box(s * 175, 574, 0.012, 300, 7, 0.025, BRICK)
    box(0, 857, -0.06, 167, 538, 0.068, GRASS)
    box(0, 1180, -0.038, 1280, 150, 0.06, GRASS)
    box(0, 631, 0.03, 8, 90, 0.028, PAVE)
    box(0, 965, 0.04, 10, 207, 0.019, PAVE)
    box(0, 910, 0.04, 1279, 14, 0.019, PAVE)
    # Paved apron, avenue, and outer watercourse at Tiananmen.
    box(0, 901, -2, 1280, 708, 1.98, PAVE)
    box(0, -814.5, -2, 1280, 535, 1.98, PAVE)
    box(0, -1187, -2, 1280, 136, 1.98, PAVE)
    for s in SIDES:
        box(s * 542.5, 0, -2, 195, 1094, 1.98, PAVE)
        box(s * 440, -1100.5, -2, 400, 37, 1.98, PAVE)
    for x in (-26, -13, 0, 13, 26):
        bridge(x, -1100.5, 10 if not x else 7.4, 19)
    for a, b in [
        (-1082, -1043),
        (-1040, -471),
        (-455, -413),
        (-392, -307),
        (-300, -164),
        (76, 119),
        (127, 193),
        (314, 460),
        (484, 634),
    ]:
        box(0, (a + b) / 2, 0.002, 7.5, b - a, 0.055, STONE, tone=0.85)
    for s in SIDES:
        for y in (-56, 96):
            box(s * 56, y, 0.006, 111, 4, 0.028, STONE, tone=0.80)
    flush("Moat_bridges_and_courts")
    # Outlying landscape appears only in the standalone world.
    for s in SIDES:
        box(s * 3800, 0, -2, 6320, 14000, 1.74, GRASS, tone=(0.57, 0.61, 0.57))
        box(0, s * 4127.5, -2, 1280, 5745, 1.74, GRASS, tone=(0.57, 0.61, 0.57))
    # The palace now has a wooded margin. Retain the broad terrain for free orbit.
    flush("Distant_Beijing")


# The supports are part of the architecture. Fine meshes use Y-up GLB local metres
# with their cleaned base at zero, in the same coordinate frame as the tree batches.
# R20: an optional pitch (radians, YXZ order, + = nose down for a +Z-facing mesh) lets the
# scanned ridge beasts follow the falling slope of the hip they stand on. Only rows that
# need it carry the two extra fields [height, pitch]; all older seven-field rows still parse.
def ornament(kind, x, y, z, scale, yaw=0, mirror=False, pitch=0):
    if pitch:
        ornaments.append([kind, x, z, -y, scale, yaw, mirror, scale, pitch])
    else:
        ornaments.append([kind, x, z, -y, scale, yaw, mirror])


def vessel(x, y, z, yaw=None):
    lathe(
        x, y, z, [(0, 0.80), (0.09, 0.82), (0.14, 0.78), (0.28, 0.71), (0.34, 0.75), (0.40, 0.75)], STONE, 36
    )
    lathe(x, y, z + 0.39, [(0, 0.60), (0.035, 0.68), (0.13, 0.725), (0.16, 0.75), (0.19, 0.735)], BRONZE, 48)
    lathe(x, y, z + 0.545, [(0, 0.75), (0.026, 0.755), (0.036, 0.746)], GILT, 48)
    ornament("urn", x, y, z + 0.546, 2.06, (0.48 if x > 0 else -2.58) if yaw is None else yaw)


def burner(x, y, z):
    ornament("incense", x, y, z - 0.008, 2.34)


def terrace_spout(x, y, z, s):
    craft.mount("spout",x,y,z,pi if s>0 else 0)
    # Coarse silhouette and recessed outlet remain visible from the forecourt.
    # Hollow lip with a shadowed stone throat instead of a disk on the tip.
    def ring(t,r):
        return [(x+cos(i*pi/8)*r,y+s*t,z-.074+sin(i*pi/8)*r) for i in range(16)]
    last=ring(.003,.142)
    for t,r,light in [(.455,.116,.92),(.504,.112,.91),(.512,.105,.97),(.512,.076,.83),
                      (.497,.068,.64),(.343,.057,.21)]:
        pts=ring(t,r)
        for i in range(16):
            face([last[i-1],last[i],pts[i],pts[i-1]][::-s],PLINTH,tone=light)
        last=pts
    face(last[::-s],PLINTH,tone=.035)


def imperial_stairs(y, sign):
    # Each storey reaches its own terrace. The landings are part of
    # the actual terrace decks, not transverse boxes on top of the stair.
    for i in range(3):
        start=y+sign*(6.15*i+(.97 if i else 0))
        run=6.15 if not i else 5.18
        z=2.71*i
        for s in SIDES:
            for x in (5.8,31.5):
                stairs(x*s,start,z,2.71,6.8,run,sign)
        if sign>0:
            ramp(face,ROOT,i,start,z,run,PLINTH,AXIS)
            if i<2: box(0,start+run+.485,z+2.693,4.49,.97,.132,PLINTH)
        if sign>0:
            # The narrow stairs flanking the carving have their own
            # balustrades, with the broad outer approach beyond.
            for s in SIDES:
                xx=s*5.81
                railing((xx,start,z),(xx,start+run,z+2.71))
                for k in (-.115,.115):
                    beam((xx+k,start,z+.076),(xx+k,start+run,z+2.786),.118,PLINTH,n=8)
                craft.mount('cloudfoot',xx,start,z)
    if sign<0:
        # Baohe's rear ramp is one continuous slab.
        a,b=y,y-18.45
        face([(-2.28,b,8.25),(2.28,b,8.25),(2.28,a,.13),(-2.28,a,.13)],
              DRAGON,[(1,1),(0,1),(0,0),(1,0)])
        for s in SIDES:
            xx=s*2.28
            face([(xx,b,-.025),(xx,a,-.025),(xx,a,.13),(xx,b,8.25)][::s],PLINTH)
        box(0,a-.045,-.018,4.57,.09,.152,PLINTH)


def gate_stones():
    """Small stone pavilion east of the steps. Lidded coffer to the west."""
    for s in SIDES:
        xx,yy=(-25.16,-329.54) if s<0 else (25.98,-329.1)
        craft.course(xx,yy,-.035,1.84,1.59,.54,
                     [(0,.072,.67),(.24,.072,.86),(.28,.045,.9),(.36,0,.8),(.84,0,.91),
                      (.88,.063,.84),(.96,.063,.98),(1,.042,.97)],.022)
        if s<0:
            craft.course(xx,yy,.5,1.52,1.31,.85,
                    [(0,.064,.72),(.09,.064,.94),(.14,0,.81),(.93,0,.91),(.96,.03,.93),(1,.03,.82)])
            craft.course(xx,yy,1.345,1.64,1.43,.208,
                    [(0,.06,.72),(.32,.06,.94),(.9,-.09,.98),(1,-.138,.9)])
            # Undercut the single carved loop. The opening runs through the lid boss.
            craft.course(xx,yy,1.548,.746,.39,.052,[(0,0,.73),(.55,-.012,.93),(1,-.036,.98)],.091)
            prev=None
            for j in range(33):
                a=pi*j/32
                ring=[]
                for k in range(20):
                    b=k*pi/10
                    r=(.092+.024*cos(2*a)**4)*cos(b)
                    ring.append((xx+(.223+r)*cos(a),yy+(.127+.019*cos(2*a))*sin(b),1.586+(.178+r)*sin(a)))
                if prev:
                    for k in range(20):
                        face([prev[k-1],prev[k],ring[k],ring[k-1]],PLINTH,tone=.89+.08*cos(k*pi/5))
                prev=ring
            for t in SIDES:
                for s2 in SIDES:
                    def curl(j):
                        a=j/19*2.23*pi
                        r=.056*(1-j/23)
                        u=.193+r*cos(a)
                        v=.078+r*sin(a)
                        theta=atan2(v/.178,u/.223)
                        nose=(hypot(u/.223,v/.178)-1)*.209
                        length=.127+.019*cos(2*theta)
                        depth=length*sqrt(max(.04,1-(nose/(.092+.024*cos(2*theta)**4))**2))
                        return (xx+u*t,yy+s2*(depth-.006),1.586+v)
                    for j in range(19): beam(curl(j),curl(j+1),.012,PLINTH,n=7)
                    for j in range(6):
                        a=.72+j*.148
                        def scales(f):
                            b=a+f*.093
                            return (xx+t*.223*cos(b),yy+(.126+.019*cos(2*b))*s2,1.586+.178*sin(b))
                        beam(scales(-.71),scales(.68),.012,PLINTH,n=7)
                panel(xx,yy+t*.659,.66,1.24,.54,BAND,t,(0,.42,.6,.67))
        else:
            for j in range(2):
                box(xx,yy-1.36+j*.33,0,1.12,.35,(j+1)*.17,PLINTH)
            for t in SIDES:
                for u in SIDES:
                    lathe(xx+t*.637,yy+u*.48,.50,[(0,.137),(.11,.137),(.173,.104),
                      (1.387,.093),(1.46,.134),(1.563,.134)],PLINTH,16)
                box(xx+t*.637,yy,.52,.108,.951,1.445,PLINTH)
                panel(xx,yy+t*.664,1.955,1.62,.245,BAND,t,(0,.42,1,.67))
            box(xx,yy,1.943,1.67,1.301,.274,PLINTH)
            for j in range(4):
                def point(u,t):
                    a=j*pi*.5
                    dx=u*(1.035-.592*t)
                    dy=-.875*(1-t)
                    return (xx+dx*cos(a)-dy*sin(a),yy+dx*sin(a)+dy*cos(a),
                            2.212+.123*t+.368*t*t+.091*u**4*(1-t))
                for k in range(17):
                    u=k/8-1
                    for l in range(4):
                        a,b=point(u,l*.25),point(u,(l+1)*.25)
                        beam(a,b,.045 if k in (0,16) else .027,PLINTH,n=6)
                        if k<16: face([a,point(u+.125,l*.25),point(u+.125,(l+1)*.25),b],PLINTH)
            beam((xx-.48,yy,2.70),(xx+.48,yy,2.70),.067,PLINTH,n=8)
            for t in SIDES:
                lathe(xx+t*.43,yy,2.695,[(0,.078),(.106,.088),(.173,.024)],PLINTH,9)

def jialiang_pavilion(x,y,z):
    """汉白玉须弥座、单檐石亭与亭内鎏金铜嘉量。z 为原 2×2 石台顶面。"""
    craft.course(x,y,z,1.58,1.50,.22,[(0,.05,.80),(.18,.035,.92),(.34,0,.96),(.9,0,.94),(1,.04,.99)],.03)
    z+=.22
    box(x,y,z,1.48,1.40,.06,PLINTH,tone=1)
    base=z+.06
    # 小须弥座承托嘉量本器
    craft.course(x,y,base,.82,.72,.44,[(0,.05,.82),(.12,.04,.94),(.2,.01,.98),(.82,.01,.92),(.9,.045,1),(1,.03,.96)],.025)
    top=base+.44
    box(x,y,top,.90,.80,.05,PLINTH,tone=1)
    bottom=top+.05
    scale=.56  # 0.464m 母模等比缩到院刊所载约 0.26m 高
    ornament("jialiang",x,y,bottom+0.23248*scale,scale,pi/2)
    # 四根汉白玉柱与石枋（柱脚落在加宽后的台座内）
    col_h=1.92
    for sx in SIDES:
        for sy in SIDES:
            px,py=x+sx*.62,y+sy*.62
            lathe(px,py,base,[(0,.115),(.05,.115),(.10,.09),(.16,.075),(col_h-.18,.072),(col_h-.12,.085),(col_h,.095)],PLINTH,12)
    for sx in SIDES:
        box(x+sx*.62,y,base+col_h-.16,.13,1.40,.18,PLINTH)
    for sy in SIDES:
        box(x,y+sy*.62,base+col_h-.16,1.40,.13,.18,PLINTH)
    # 石仿木单檐屋顶（歇山意向：短脊、四坡与起翘）
    roof(x,y,base+col_h,2.04,2.04,.56,"hip",1,mat=PLINTH)


def time_and_measure(s,x,y,han):
    terrace(x, y, han, 2.0, 2.0, 1.37)
    if s > 0:
        center = Vector((x, y, han + 2.08))
        normal = Vector((0, 0.77, 0.64))
        beam(center - normal * 0.10, center + normal * 0.10, 0.87, PALE, n=48)
        # Both sides are graduated since the illuminated face changes with the season.
        for side in SIDES:
            origin = center + normal * (0.105 * side)
            u, v = Vector((1, 0, 0)), Vector((0, 0.64, -0.77))
            for k in range(96):
                angle = k * pi / 48
                radial = u * cos(angle) + v * sin(angle)
                start = 0.54 if k % 8 == 0 else (0.65 if k % 4 == 0 else 0.742)
                beam(
                    origin + radial * start,
                    origin + radial * 0.80,
                    0.009 if k % 4 else 0.016,
                    BRONZE,
                    n=4,
                )
            for k in range(48):
                angle = k * pi / 24
                a = u * cos(angle) + v * sin(angle)
                b = u * cos(angle + pi / 24) + v * sin(angle + pi / 24)
                beam(origin + 0.812 * a, origin + 0.812 * b, 0.011, BRONZE, n=4)
        beam(center - normal * 0.89, center + normal * 0.89, 0.032, BRONZE)
    else:
        jialiang_pavilion(x, y, han + 1.37)


def outer():
    for i in range(3):
        half = 66 - i * 5.95
        south = -159 + i * 6.15
        north = 70 - i * 6.15
        z = i * 2.71
        for a, b, w in [(south, -55, half * 2), (-55, 5, 77 - i * 10), (5, north, half * 2)]:
            terrace(0, (a + b) / 2, z, w, b - a, 2.71)
            for s in SIDES:
                railing((s * (w / 2 - 0.42), a + 0.44, z + 2.71), (s * (w / 2 - 0.42), b - 0.44, z + 2.71))
        for y in [south + 0.42, north - 0.42]:
            for s in SIDES:
                for a, b in [(9.45, 27.8), (35.2, half - 0.38)]:
                    railing((s * a, y, z + 2.71), (s * b, y, z + 2.71))
                    if y < 0:
                        num = max(1, round((b - a) / 1.85))
                        for k in range(num + 1):
                            terrace_spout(s * (a + (b - a) * k / num), y - 0.50, z + 2.55, -1)
        for s in SIDES:
            for y in (-55.42, 5.42):
                railing((s * (38.5 - i * 5), y, z + 2.71), (s * (half - 0.42), y, z + 2.71))
    imperial_stairs(-165.2, 1)
    imperial_stairs(76.2, -1)
    han = 8.13
    hall(0, -92, han, 63.96, 37.17, 26.92, 11, 5, "taihedian", detail=2)
    for s in SIDES:
        # Ground + first and second terraces each carry two pairs.
        # The upper platform carries three pairs. Keep all landings clear.
        for k in range(3):
            for x in (12.1,25.1):
                burner(x*s,-161.85+6.15*k,k*2.71)
        for x in (12.1,25.1,39.1):
            burner(x*s,-144.28,han)
        for x in (21, 43, 55):
            vessel(x * s, -171, 0)
        for x in (31, 39):
            vessel(s * x, -115, han)
        terrace(16 * s, -119, han, 1.48, 1.48, 0.95)
        terrace(19 * s, -119, han, 1.66, 2.04, 0.95)
        ornament("crane", 16 * s, -119, han + 0.94, 2.26, pi / 2 - 0.18 * s)
        ornament("tortoise", 19 * s, -119, han + 0.94, 1.78, -pi / 2 - 0.15 * s)
        time_and_measure(s,26*s,-124,han)
    flush("Taihe_terraces")
    hall(0, -27, han, 24, 24, 19.5, 3, 3, "zhonghedian", "peak", False)
    hall(0, 32, han, 48.6, 25.5, 21.37, 9, 5, "baohedian", "gable")
    flush("Zhonghe_Baohe")
    terrace(0, -306, 0, 66, 39, 3.6)
    hall(0, -306, 3.6, 54, 24, 20, 9, 4, "taihemen", "gable", detail=2, open_gate=True)
    for s in SIDES:
        for x in (-17, 0, 17):
            stairs(x, -306 + s * 27, 0, 3.6, 11, 7.6, -s)
        fy=-306+s*19.15
        for j in SIDES:
            for l,r in ((5.5,11.5),(22.5,32.62)):
                railing((j*l,fy,3.6),(j*r,fy,3.6))
        railing((s*32.62,-325.15,3.6),(s*32.62,-286.85,3.6))
        # The scan includes its bronze pedestal. Seat its underside slightly
        # into a single solid stone plinth, through the paving at ground level.
        craft.course(s*23.9,-334,-.055,3.43,3.96,.302,
            [(0,.296,.52),(.46,.296,.74),(.55,.263,.9),(.61,.206,.71),(.95,.206,.89),(1,.177,1)],.047)
        craft.platform(s*23.9,-334,.236,3.58,4.11,.98)
        craft.course(s*23.9,-334,1.202,3.34,3.88,.142,[(0,.05,.7),(.84,.044,.96),(1,.018,.96)],.028)
        ornament("lion",s*23.9,-334,1.332,4.17,0,s<0)
        for xx in (35.5, 47.5):
            burner(s * xx, -332, 0)
        # Gate pavilions interrupt the long eaves at the crossing axes.
        for start, end in [
            (-456, -405),
            (-381, -357),
            (-346, -312),
            (-300, -242),
            (-216, -158),
            (-132, -48),
            (-39, 90),
        ]:
            gallery(s * 104, (start + end) / 2, 0, 10, end - start, 5.05)
        for y in (-393, -145):
            terrace(s * 104, y, 0, 19, 24, 0.64)
            gallery(s * 104, y, 0.64, 16, 21, 8.6, open_work=True)
        # The raised side pavilions and verandas frame the main court.
        terrace(s * 103, -229, 0, 18, 26, 1.12)
        gallery(s * 103, -229, 1.12, 16, 24, 8.1)
        hall(s * 103, -229, 9.22, 12, 16, 8, 3, 3, kind="gable", double=False, detail=0)
        for a, b in [
            (-452, -407),
            (-381, -359),
            (-344, -312),
            (-300, -244),
            (-215, -158),
            (-130, -55),
            (-32, 87),
        ]:
            box(s * 96, (a + b) / 2, 0, 4, b - a, 0.056, PALE, tone=0.62)
        for y in (-306, -44, 95):
            gallery(s * 42, y, 0, 23, 9, 4.6)
            gallery(s * 88, y, 0, 26, 9, 4.6)
            hall(s * 64, y, 0, 18, 10, 10, 5, 3, kind="gable", double=False, detail=0, open_gate=True)
    gate_stones()
    flush("Gate_of_supreme_harmony")


PEAKS = [(-148, 721, 26), (-78, 739, 36), (0, 756, 45.7), (79, 737, 36), (150, 725, 26)]


def hill(x, y):
    # Interpolate along the five crests, then taper over the north and south slopes.
    knots = [(-225, 715, 0), *PEAKS, (225, 715, 0)]
    for (xa, ya, za), (xb, yb, zb) in zip(knots, knots[1:]):
        if xa <= x <= xb:
            t = (x - xa) / (xb - xa)
            f = (1 - cos(t * pi)) / 2
            center = ya + (yb - ya) * f
            ridge = za + (zb - za) * f - 3.8 * sin(pi * t) ** 2
            slope = max(0, 1 - (abs(y - center) / 123) ** 1.62)
            noise = sin(0.11 * x + 0.07 * y) * sin(0.09 * y - 0.06 * x) + 0.45 * sin(0.24 * x) * cos(0.19 * y)
            h = max(0, ridge * slope + noise * slope - 0.045)
            for px, py, pz in PEAKS:
                dist = hypot(x - px, y - py)
                if dist < 17:
                    h = h + (pz - h) * min(1, (17 - dist) / 6)
            return h * min(1, max(0, (y - 626) / 21))
    return 0


def trail(s, y):
    return s * (13 + 23 * sin((y - 626) / 130 * pi) ** 2)


def garden_roof(x, y, z, r, h, n, field, trim):
    # A polygonal skirt rises at each corner. Round roofs have no corner kick.
    sides = 48 if n == 0 else n
    for i in range(sides):
        t = (i + 0.5) * 2 * pi / sides - pi / 2

        def point(u, v):
            scale = r * (1 - 0.994 * v)
            a, b = scale * cos(pi / sides), u * scale * sin(pi / sides)
            lift = (0.0 if not n else min(0.83, h * 0.21)) * (1 - v) ** 3 * u**4
            return (
                x + a * cos(t) - b * sin(t),
                y + a * sin(t) + b * cos(t),
                z + lift + h * (0.45 * v + 0.55 * v * v),
            )

        m = 1 if not n else (20 if n == 4 else 9)
        for k in range(m):
            u, w = k * 2 / m - 1, (k + 1) * 2 / m - 1
            for j in range(10):
                v, l = j / 10, (j + 1) / 10
                p, q, a, b = point(u, v), point(w, v), point(w, l), point(u, l)
                uv = [((k + f) * 0.24 + i * 0.17, s * 1.9) for f, s in ((0, v), (1, v), (1, l), (0, l))]
                face([p, q, a, b], trim if j == 0 or (n and (k in (0, m - 1))) else field, uv)
                if not j:
                    face([(*p[:2], p[2] - 0.16), (*q[:2], q[2] - 0.16), q, p], trim)
                    face([(*q[:2], q[2] - 0.16), (*p[:2], p[2] - 0.16), (x, y, z - 0.43)], PAINT)
                    beam(p, q, 0.082, trim)
                if n and not k:
                    beam(p, b, 0.115, trim)
    lathe(
        x,
        y,
        z + h - 0.08,
        [(0, 0.34), (0.24, 0.25), (0.3, 0.34), (0.62, 0.21), (0.78, 0.12), (0.92, 0.21), (1.31, 0.02)],
        GOLD,
        16,
    )


def summit(px, py, pz):
    central = not px
    mid = 0 < abs(px) < 100
    size = 18 if central else 13
    n = 4 if central else 8 if mid else 0
    field = TILE if central else EMERALD if mid else BLUE
    trim = EMERALD if central else TILE if mid else VIOLET
    box(px, py, pz - 5, size, size, 5.45, BRICK)
    terrace(px, py, pz + 0.45, size + 0.2, size + 0.2, 0.52)
    z = pz + 0.97
    for s in SIDES:
        for t in SIDES:
            railing(
                (px + s * size * 0.47, py + t * 1.6, z),
                (px + s * size * 0.47, py + t * size * 0.47, z),
                2.1,
                0.82,
            )
            railing(
                (px + s * 1.6, py + t * size * 0.47, z),
                (px + s * size * 0.47, py + t * size * 0.47, z),
                2.1,
                0.82,
            )
    for radius in [7.35, 4.35] if central else [4.36]:
        for i in range(16 if central else 8):
            if central:
                side = i // 4 * pi / 2
                a, b = radius * 0.707, (i % 4 / 2 - 1) * radius * 0.707
                xx, yy = px + a * cos(side) - b * sin(side), py + a * sin(side) + b * cos(side)
            else:
                a = i * pi / 4 + pi / 8
                xx, yy = px + radius * cos(a), py + radius * sin(a)
            lathe(xx, yy, z, [(0, 0.36), (0.24, 0.32), (0.32, 0.25)], PLINTH)
            lathe(xx, yy, z + 0.31, [(0, 0.24), (4.89, 0.22)], LACQUER)
    tiers = (
        [(5.1, 10.4, 3.6), (8.5, 8.7, 3.32), (11.5, 7.4, 4.65)]
        if central
        else [(4.66, 6.33, 3.07), (7.25, 5.1, 3.43 if mid else 3.16)]
    )
    for i, (dz, r, h) in enumerate(tiers):
        sides = n or 32
        lathe(
            px,
            py,
            z + dz - 1.03,
            [(0, r * 0.71), (0.45, r * 0.76), (0.49, r * 0.85), (0.91, r * 0.89)],
            PAINT,
            sides,
        )
        if i:
            lathe(px, py, z + dz - 3.40, [(0, r * 0.65), (3.02, r * 0.65)], PAINT, sides)
            for k in range(12):
                a = k * pi / 6
                lathe(
                    px + cos(a) * r * 0.65,
                    py + sin(a) * r * 0.65,
                    z + dz - 2.7,
                    [(0, 0.14), (2.1, 0.14)],
                    LACQUER,
                    8,
                )
        garden_roof(px, py, z + dz, r, h, n, field, trim)
    if central:
        plaque("wanchunting", px, py - 5.9, z + 8.65, 1.52)


def crag(rand, x, y, z, w, d, h):
    # Eroded blocks. Interlocking strata share a weathered limestone palette.
    n = rand.choice((9, 11, 13))
    rot = rand.random() * 2 * pi
    skew = rand.uniform(-0.32, 0.32)
    lean = rand.uniform(-0.27, 0.27)
    shade = rand.uniform(0.58, 1)
    dirs = []
    for k in range(n):
        a = rot + k * (2 * pi / n) + rand.uniform(-0.094, 0.094)
        r = rand.uniform(0.66, 1.23)
        dirs.append((r * cos(a), r * sin(a)))
    prev = None
    for row, (up, rad) in enumerate(
        ((0, 0.72), (0.14, 1), (0.48, 0.96), (0.76, 0.88), (0.9, 0.80), (1, 0.46))
    ):
        pts = []
        for i, (u, v) in enumerate(dirs):
            fac = rad * rand.uniform(0.78, 1.18)
            xx = x + w * (u * fac + skew * up)
            yy = y + d * (v * fac + lean * up)
            zz = z + h * (up + u * 0.079 + rand.uniform(-0.076, 0.076))
            pts.append((xx, yy, zz))
        if prev:
            for i in range(n):
                k = (i + 1) % n
                a, b, c, e = prev[i], prev[k], pts[k], pts[i]
                tone = shade * (0.54 + 0.44 * up)
                face([a, b, c], ROCK, tone=tone)
                face([a, c, e], ROCK, tone=tone)
        else:
            face(pts[::-1], ROCK, tone=0.44)
        prev = pts
    face(pts, ROCK, tone=shade)


def rockery():
    rand = random.Random(8126)
    # Two flanks leave the entrance and the front of the vaulted recess clear.
    for i in range(7):
        width = 10.6 - 0.92 * i
        front = 411.95 + 0.67 * i
        h = i * 1.37
        for s in SIDES:
            for j in range(16):
                x = rand.uniform(0.74 if i >= 3 else 2.29, width)
                y = rand.uniform(front, 426.7 - 0.25 * i)
                if i < 3 and y < 418 and x < 3.5:
                    x = 3.5
                if 5.0 < x < 7.8 and 412 < y < 422 and h > (y - 412) * 0.82 - 0.8:
                    continue
                height = min(10.04 - h, rand.uniform(1.35, 3.34))
                crag(
                    rand, 29 + x * s, y, h - 0.34, rand.uniform(0.86, 2.18), rand.uniform(0.87, 2.19), height
                )
            for j in range(7):
                u = (j + 0.56) * width / 7
                if u < 2.8 and i < 3:
                    continue
                if 4.8 < u < 7.8:
                    continue
                crag(
                    rand,
                    29 + s * u,
                    front + rand.uniform(-0.63, 0.5),
                    h - 0.31,
                    1.31,
                    1.22,
                    min(10 - h, 2.33),
                )
        if i >= 3:
            box(29, 420, h - 0.5, width * 1.91, 9.6, 1.88, ROCK)
        else:
            box(29, 422, h - 0.48, 16, 7.3, 1.88, ROCK)
    # Arched opening with a shaded interior and projecting voussoirs.
    for s in SIDES:
        box(29 + s * 1.90, 415.1, 0, 1.26, 6.75, 2.16, ROCK)
        for j in range(5):
            box(29 + s * 1.47, 411.56, j * 0.406, 0.46, 1.08, 0.4, PLINTH, tone=0.59)
        for i in range(7):
            crag(rand, 29 + s * rand.uniform(2.44, 4.38), 411.83, i * 0.72 - 0.27, 1.12, 1.27, 1.54)
        for j in range(44):
            v = j / 43
            q = Vector((29 + s * (6.87 - 0.85 * v + sin(v * 4) * 0.61), 411.5 + 10 * v, j * 0.226))
            box(*q[:2], q.z - 0.42, 1.42, 0.31, 0.67, PLINTH, tone=0.67)
            if not j % 3:
                crag(rand, q.x + s * 0.95, q.y, q.z - 0.36, 0.49, 0.6, rand.uniform(0.65, 1.43))
    for k in range(20):

        def arch(i, r, y):
            a = i * pi / 20
            return 29 + r * cos(a), y, 2.03 + r * sin(a)

        face(
            [arch(k, 1.24, 411.02), arch(k, 1.67, 411), arch(k + 1, 1.67, 411), arch(k + 1, 1.24, 411.02)],
            PLINTH,
            tone=0.58 + 0.035 * (k % 3),
        )
        face(
            [
                arch(k, 1.24, 411.02),
                arch(k + 1, 1.24, 411.02),
                arch(k + 1, 1.24, 418.51),
                arch(k, 1.24, 418.51),
            ],
            ROCK,
            tone=0.39,
        )
    for s in SIDES:
        for i in range(28):
            h = rand.uniform(0.0, 7.0)
            a = rand.uniform(2.1, 8.6 - 0.18 * h)
            if 4.8 < a < 7.8:
                continue
            crag(rand, 29 + s * a, 411.71 + 0.39 * h, h, 0.72, 0.80, 0.9)
    box(29, 418.27, 0, 3.26, 0.1, 4.08, ROCK, tone=0.08)
    box(29, 412.99, 3.67, 4.18, 3.64, 0.66, ROCK, tone=0.72)
    box(29, 411.04, 3.69, 1.84, 0.36, 0.67, PLINTH, tone=0.85)
    panel(29, 410.84, 3.73, 1.67, 0.58, INSCRIPTION)
    for k in range(11):
        crag(
            rand,
            25.44 + 0.71 * k,
            412.62 + rand.uniform(-0.38, 0.5),
            4.01,
            1.26,
            1.59,
            rand.uniform(1.42, 2.61),
        )
    terrace(29, 420, 9.63, 9.1, 9.1, 0.47)
    for s in SIDES:
        railing((24.62, 420 + s * 4.36, 10.1), (33.38, 420 + s * 4.36, 10.1), 1.43, 0.76)
        railing((29 + s * 4.36, 415.64, 10.1), (29 + s * 4.36, 424.36, 10.1), 1.43, 0.76)
        for t in SIDES:
            xx, yy = 29 + s * 2.54, 420 + t * 2.54
            lathe(xx, yy, 10.1, [(0, 0.28), (0.27, 0.26)], PLINTH)
            lathe(xx, yy, 10.28, [(0, 0.22), (3.71, 0.20)], LACQUER)
        for axis in (0, 1):
            xx, yy = (29 + s * 2.49, 420) if axis else (29, 420 + s * 2.49)
            panel(xx, yy, 10.27, 4.85, 3.14, DOOR, s, axis=axis)
            box(xx, yy, 10.1, 5, 0.24, 0.21, VERMILION, axis * pi / 2)
    box(29, 420, 13.4, 5.76, 5.76, 0.69, PAINT)
    box(29, 420, 13.97, 6.46, 6.46, 0.13, EMERALD)
    plaque("yujingting", 29, 417, 12.85, 0.8)
    garden_roof(29, 420, 14.15, 5.74, 3.34, 4, EMERALD, TILE)


def park():
    for x in range(-225, 225, 3):
        for y in range(591, 882, 3):
            pts = [(u, v, hill(u, v) - 0.04) for u, v in [(x, y), (x + 3, y), (x + 3, y + 3), (x, y + 3)]]
            if max(p[2] for p in pts) <= 0:
                continue
            tint = 0.80 + 0.11 * sin(x * 0.13) * cos(y * 0.08) + rng.uniform(-0.04, 0.04)
            face(pts, GRASS, tone=(tint, 0.87 * tint, 0.60 * tint))
    for px, py, pz in PEAKS:
        summit(px, py, pz)
    for s in SIDES:
        for i in range(325):
            y = 626 + i * 0.40
            x = trail(s, y)
            dx = trail(s, y + 0.4) - x
            a = -atan2(dx, 0.4)
            top = max(hill(x + dx * j, y + 0.4 * j) for j in (0, 0.5, 1)) + 0.095
            box(x + dx / 2, y + 0.2, top - 1.25, 3.3, hypot(dx, 0.4) + 0.09, 1.25, STONE, a, tone=0.84)
        stairs(11 * s, 754.3, 45.7, 0.97, 3.1, 1.9, 1, False)
        box(s * 10.9, 756.4, 45.1, 4, 2.1, 1.57, STONE)
    hall(0, 596, 0, 25, 9, 8, 5, 1, kind="gable", double=False, detail=0, open_gate=True)
    for side in SIDES:
        box(6.5 * side, 626, 0.03, 13.5, 3.6, 0.07, PALE, tone=0.70)
    # Qiwang Tower sits south of the hill.
    box(0, 656, -0.05, 23, 14, 16.65, BRICK)
    hall(0, 656, 16.6, 20, 11, 10.5, 5, 3, kind="gable", double=False)
    for s in SIDES:
        gallery(s * 120, 596, 0, 198, 3.5, 2.7, GREY)
    for yy in (972, 1007, 1042):
        for i in range(-9, 10):
            if i:
                gallery(i * 26, yy, 0, 23, 12, rng.uniform(3, 5), GREY)
    flush("Jingshan_and_northern_market_diagram")


def side_courts():
    buildings = LAYOUT["footprints"]
    used = []
    for name, x, y, w, d, kind in buildings:
        if abs(x) + w / 2 > 364 or abs(x) - w / 2 < (110 if y < 100 else 68):
            continue
        if any(abs(x - a) < (w + c) * 0.43 and abs(y - b) < (d + e) * 0.43 for a, b, c, e in used):
            continue
        used.append((x, y, w, d))
        if min(w, d) > 6:
            box(x, y, 0, w + 0.88, d + 0.88, 0.27, BRICK, tone=0.8)
        if min(w, d) < 3.4 or kind == "wall":
            box(x, y, 0, w, d, 3.65, RED)
            box(x, y, 3.65, w + 0.18, d + 0.18, 0.36, GREY)
        elif name in ("文华殿", "武英殿"):
            for s in SIDES:
                if name=="武英殿" and s<0:
                    hall(x,y-12,.5,w*.8,17,14,5,3,'wuying',double=False,detail=1)
                else:
                    hall(x,y+s*12,.5,w*.8,17,14,5,3,detail=0)
            terrace(x, y, 0, w, d, 0.5)
        elif min(w, d) > 11 and w >= d and name and (name.endswith("殿") or name.endswith("宫")):
            terrace(x, y, 0, w, d, 0.62)
            hall(
                x,
                y,
                0.62,
                w * 0.81,
                d * 0.79,
                min(17, 7 + d * 0.32),
                7 if w > 32 else 5,
                3,
                kind="gable",
                double=w > 35,
                detail=0,
            )
        else:
            h = min(7.3, 2.75 + min(w, d) * 0.225)
            box(x, y, 0, w * 0.88, d * 0.88, h, RED, tone=0.87)
            box(x, y, h - 0.72, w * 0.95, d * 0.95, 0.74, PAINT)
            if w > 10 and d > 6:
                panel(x, y - d * 0.441, 0.75, w * 0.74, h - 1.6, DOOR)
            roof(x, y, h, w, d, min(5.3, min(w, d) * 0.30), mat=TILE if abs(x) < 315 else GREY, axis=d > w)
    for key in ("walls", "walks"):
        for line in LAYOUT[key]:
            for (x, y), (a, b) in zip(line, line[1:]):
                length = hypot(a - x, b - y)
                if length < 1 or length > 270 or min(abs(x), abs(a)) < (113 if min(y, b) < 101 else 72):
                    continue
                if max(abs(x), abs(a)) > 365 or max(abs(y), abs(b)) > 450 or x * a < 0:
                    continue
                mx, my = (x + a) / 2, (y + b) / 2
                angle = atan2(b - y, a - x)
                if key == "walls":
                    box(mx, my, 0, length + 0.2, 0.75, 3.12, RED, angle)
                    box(mx, my, 3.12, length + 0.32, 1.10, 0.42, GREY, angle)
                else:
                    box(mx, my, 0, length, 2.8, 0.042, PALE, angle, 0.72)
    for border in LAYOUT["gardens"]:
        if len(border) < 4 or (
            max(x for x, y in border) - min(x for x, y in border) > 130 and abs(border[0][0]) < 80
        ):
            continue
        from mathutils.geometry import tessellate_polygon

        polygon = [Vector((x, y, 0.026)) for x, y in border[:-1]]
        for indices in tessellate_polygon([polygon]):
            a, b, c = [polygon[k] if isinstance(k, int) else k for k in indices]
            if (b - a).cross(c - a).z < 0:
                b, c = c, b
            face([a, b, c], GRASS)
    print("Secondary footprints", len(used), flush=True)
    flush("Inner_and_outer_side_courts")


def palace_screen(s):
    # Return at the gate jamb, oblique screen and short reveal at the red enclosure.
    from palace_glaze import GlazedWall, MOSS, JADE, AMBER, HONEY, OCHRE, BROWN, _kiln_tint
    angle=-s*.56
    dx,dy=4.85*cos(angle),4.85*sin(.56)
    x0=22.23
    GlazedWall(face,box,LIULI,s*19.28,118.24,0).build(5.91,WALL)
    GlazedWall(face,box,LIULI,s*(x0+dx),118.24-dy,angle).build(9.7,WALL)
    box(s*15.857,118.48,.055,1.091,1.06,5.99,WALL)
    # Sculpted glazed end pilaster with chamfered xumi moldings + upright glazed floral medallion
    end=s*(x0+dx*2)
    yy=118.24-2*dy
    pil=GlazedWall(face,box,LIULI,end,yy,0)
    pil.wall_panel(0,.02,0,1.16,6.72,1.30,WALL,c=(.985,.935,.87),uv_off=s*.41)
    for idx,(z,w,h,t) in enumerate((
        (.02,1.66,.16,BROWN),(.18,1.58,.18,OCHRE),(.36,1.40,.46,MOSS),(.82,1.56,.22,AMBER),(1.04,1.36,.16,HONEY),
        (5.96,1.38,.18,OCHRE),(6.14,1.50,.28,AMBER),(6.42,1.68,.32,MOSS),(6.74,1.86,.16,HONEY),(6.90,1.72,.12,JADE)
    )):
        pil.bevel_slab(0,z,0,w,h,w+.12,_kiln_tint(t,idx*2.3+s),0.016)
    # Framed vertical oval rosette on front of end pilaster (matching official Palace Museum pano!)
    for i in (-1,1):
        pil.bevel_slab(i*.52,1.20,.63,.09,4.76,.08,AMBER,0.010)
    pil.bevel_slab(0,1.20,.63,1.12,.11,.08,AMBER,0.010)
    pil.bevel_slab(0,5.85,.63,1.12,.11,.08,AMBER,0.010)
    pil.rosette(0,3.58,.655,.46,aspect=1.52)
    # Side red enclosure wall with clean tangent UVs, beveled brick dado, and authentic imperial barrel-tile coping!
    mid=(abs(end)+59)*.5*s
    span=59-abs(end)
    rw=GlazedWall(face,box,LIULI,mid,yy+.44,0)
    rw.wall_panel(0,.72,0,span,5.38,.94,WALL,c=(.98,.93,.87),uv_off=s*.73)
    bevel_box(mid,yy+.44,.0,span+.06,1.06,.68,BRICK,bv=.014,tone=.88)
    bevel_box(mid,yy+.44,.66,span+.10,1.14,.10,PLINTH,bv=.014,tone=.78)
    # Authentic yellow-glazed sloped barrel-tile coping roof along the red palace wall
    bevel_box(mid,yy+.44,6.04,span+.04,1.18,.14,LIULI,bv=.014,tone=OCHRE)
    bevel_box(mid,yy+.44,6.18,span+.08,1.32,.12,LIULI,bv=.014,tone=AMBER)
    n_tiles=max(12,round(span/.27))
    pitch=span/n_tiles
    for side in SIDES:
        # Sloped tile deck front & back
        p_eave0=(mid-span*.5,yy+.44+side*.84,6.27)
        p_eave1=(mid+span*.5,yy+.44+side*.84,6.27)
        p_ridg1=(mid+span*.5,yy+.44+side*.10,6.68)
        p_ridg0=(mid-span*.5,yy+.44+side*.10,6.68)
        pts=[p_eave0,p_eave1,p_ridg1,p_ridg0] if side<0 else [p_ridg0,p_ridg1,p_eave1,p_eave0]
        face(pts,TILE,tone=.94)
        # Sculpted glazed barrel ribs & circular drip-end disks (瓦当)
        for k in range(n_tiles):
            tx=mid+(k+.5-n_tiles*.5)*pitch
            beam((tx,yy+.44+side*.84,6.31),(tx,yy+.44+side*.10,6.71),.052,TILE,n=6)
            if side<0:
                lathe(tx,yy+.44-.85,6.27,[(0,.072),(.04,.072)],GILT,10)
    bevel_box(mid,yy+.44,6.64,span+.08,.28,.16,LIULI,bv=.016,tone=AMBER)
    bevel_box(mid,yy+.44,6.78,span+.12,.22,.10,LIULI,bv=.014,tone=HONEY)
    # Straightened freestanding bronze vat with symmetric forward double lion-head handles!
    x,y=19.8*s,108.7
    craft.course(x,y,-.008,5.16,4.55,.148,[(0,.074,.62),(.56,.074,.87),(.65,.03,.75),(.9,.03,1),(1,0,1)])
    vessel(x,y,.14,yaw=-pi/2-s*.18)
    for i in SIDES:
        railing((x-2.41,y+i*2.14,.14),(x+2.41,y+i*2.14,.14),spacing=1.67,h=.89)
        railing((x+i*2.41,y-2.14,.14),(x+i*2.41,y+2.14,.14),spacing=1.58,h=.89)


def palace_shrine(x,y,z):
    """Miniature metal hall on a carved square stone pedestal."""
    craft.platform(x,y,z,2.16,1.87,1.38)
    z+=1.38
    craft.course(x,y,z,2.16,1.87,.146,[(0,.03,.68),(.36,.09,.9),(.88,.09,.96),(1,.05,.82)])
    z+=.146
    box(x,y,z,1.65,1.35,.131,BRONZE)
    box(x,y,z+.131,1.28,1.08,.91,WOOD,tone=.48)
    for s in SIDES:
        for i in range(4):
            xx=x+(i-1.5)*.474
            lathe(xx,y+s*.61,z+.127,[(0,.075),(.099,.067),(.123,.043),(.84,.041),(.865,.067),(.96,.075)],GILT,10)
        for i in range(3):
            xx=x+(i-1)*.474
            for j in range(5):
                box(xx+(j-2)*.074,y+s*.557,z+.353,.023,.038,.575,GILT)
            for j in range(5):
                box(xx,y+s*.559,z+.353+j*.144,.395,.028,.016,GOLD)
            box(xx,y+s*.56,z+.145,.394,.048,.184,BRONZE)
            box(xx,y+s*.59,z+.178,.327,.024,.103,GILT)
        for j in range(10):
            box(x+s*.66,y+(j-4.5)*.105,z+.189,.04,.032,.80,GILT)
    for h,w,d,t,mat in ((1.032,1.6,1.37,.098,GOLD),(1.13,1.78,1.5,.075,BRONZE),(1.205,1.86,1.59,.047,GILT)):
        box(x,y,z+h,w,d,t,mat)
    for side in range(4):
        def corner(i,t):
            a,b=((-1,-1),(1,-1),(1,1),(-1,1))[i%4]
            return Vector((x+a*(1.028-.715*t),y+b*.9*(1-t),0))
        def tile(u,t):
            p=corner(side,t).lerp(corner(side+1,t),u)
            p.z=z+1.248+.169*t+.326*t*t+.149*(2*u-1)**6*(1-t)
            return p
        for j in range(17):
            for k in range(5):
                u,v=j/16,k/5
                a,b=tile(u,v),tile(u,v+.2)
                if j<16:
                    c,d=tile(u+.0625,v),tile(u+.0625,v+.2)
                    face([a,c,d,b] if (c-d).length>.00001 else [a,c,b],GILT,tone=.76)
                if j: beam(a,b,.036 if j==16 else .019,GOLD,n=6)
    beam((x-.378,y,z+1.757),(x+.378,y,z+1.757),.062,GOLD,n=10)
    for s in SIDES:
        lathe(x+s*.321,y,z+1.749,[(0,.065),(.084,.079),(.161,.043),(.201,.051)],GILT,12)


def imperial_dais(s):
    for a,b in ((4.8,19.34),(26.66,44.73)):
        railing((s*a,197.5 if a<5 else 197.85,2.3),(s*b,197.85,2.3))
    railing((s*44.73,197.85,2.3),(s*44.73,254.24,2.3))
    for xx in (7.7,17.28):
        burner(s*xx,199.61,2.3)
    for xx in (9.85,17.63):
        vessel(s*xx,187.2,0)
    vessel(s*31,202,2.3)
    # Paired empty stone mounts on the paved forecourt.
    x,y=s*5.52,205.45
    craft.platform(x,y,2.3,1.62,1.62,1.18)
    craft.course(x,y,3.48,1.675,1.675,.19,[(0,0,.67),(.16,.064,.82),(.26,.083,.91),(.87,.083,1),(1,.047,1)])
    lathe(x,y,3.67,[(0,.361),(.036,.359),(.055,.308)],PLINTH,32)
    palace_shrine(s*15.55,202.42,2.3)
    for dx,kind,size,yaw in [(11.26,'crane',2.26,pi/2-.18*s),(19.16,'tortoise',1.78,-pi/2-.15*s)]:
        terrace(s*dx,206.72,2.3,1.76,1.87,.91)
        ornament(kind,s*dx,206.72,3.21,size,yaw)
    time_and_measure(s,27.61*s,202.73,2.3)


def pierced_parapet(s):
    from palace_glaze import JADE, MOSS, AMBER, HONEY, FIR, OCHRE, BROWN, _kiln_tint
    # Authentic Palace Museum Jiaotaidian pierced glazed brick parapet (对照《全景故宫》交泰殿冬景特写 1:1 复原):
    # - Flush 0.44m-thick solid masonry wall (NOT skinny floating shelves or miniature tiled roof!)
    # - Layer 0: weathered chipped base plinth bricks
    # - Layers 1 & 2: staggered 0.575m-wide double-stacked glazed brick piers (2 bricks tall w/ horizontal mortar)
    #   alternating warm amber-ochre & antique pine-green in diagonal checkerboard rhythm, framing compact 0.425m holes
    # - Layer 3: continuous flush amber-ochre glazed frieze bricks
    # - Layer 4: slightly overhanging deep green glazed cornice slabs (绿琉璃压沿)
    # - Layer 5: longitudinal rounded half-cylinder yellow-amber glazed coping ridge tiles (黄琉璃圆脊压顶)
    # Strictly preserves all 216 check_inner_axis rays (108 ceramic support == 2, 108 open fret == 0).
    x=s*11.18
    W=0.44
    def brick(yc,z,w,d,h,col,seed,bv=0.008):
        bevel_box(x,yc,2.3+z,w,d,h,LIULI,bv=bv,tone=_kiln_tint(col,seed))
    def mortar(yc,z,w,d,h):
        box(x,yc,2.3+z,w,d,h,PLINTH,tone=.58)
    def pick_amber(seed):
        # Natural kiln palette from warm honey-amber to deep weathered burnt ochre
        k=abs(sin(seed*17.31))
        if k>.76: return HONEY
        if k<.28: return OCHRE
        return AMBER
    def pick_green(seed):
        # Authentic aged Palace Museum moss/pine/dusty-sage green (no bright neon cyan!)
        k=abs(sin(seed*23.17))
        if k>.72: return JADE
        if k<.30: return FIR
        return MOSS

    for i in range(32):
        y=241+i
        # Layer 0: Weathered base plinth course (2 bricks/m with lime mortar bed)
        for b in (0,1):
            by=y-.25+b*.50
            bcol=OCHRE if (i*2+b)%3!=0 else MOSS
            brick(by,.002,W+.02,.486,.126,bcol,i*11+b*5+s,0.009)
        mortar(y,.128,W-.03,.996,.012)

        # Layers 1 & 2: Staggered chunky 2-brick-tall piers (center shifted -0.0675 so [v-0.355, v+0.220]
        # gives 57.5% solid masonry / 42.5% compact dark openings with symmetric 7.5cm corbel overlap!)
        for j in range(2):
            v=y+j*.50
            if v>=272.5: continue
            yc=v-.0675
            is_green=((i+j)%2==1)
            z0=.138 if j==0 else .426
            h_lo=.135 if j==0 else .138
            h_hi=.136 if j==0 else .135
            c_lo=pick_green(v*3.1+j*7+s) if is_green else pick_amber(v*3.1+j*7+s)
            c_hi=pick_green(v*5.7+j*13+s+1) if is_green else pick_amber(v*5.7+j*13+s+1)
            # Lower brick of the 2-brick pier (ray height 0.245 / 0.548 cleanly hits flat +/-X faces = 2 hits!)
            brick(yc,z0,W,.575,h_lo,c_lo,v*2.9+j*11+s,0.008)
            # Recessed horizontal mortar joint splitting the 2 stacked bricks!
            mortar(yc,z0+h_lo-.001,W-.026,.552,.010)
            # Upper brick of the 2-brick pier
            brick(yc,z0+h_lo+.008,W,.575,h_hi,c_hi,v*4.3+j*17+s,0.008)
            # Mortar bed on top of pier
            mortar(yc,z0+h_lo+h_hi+.007,W-.030,.550,.010)

        # Layer 3: Continuous solid warm-amber glazed brick frieze course (2 bricks/m)
        for b in (0,1):
            by=y-.25+b*.50
            brick(by,.714,W,.486,.130,pick_amber(i*19+b*7+s),i*13+b*3+s,0.009)
        mortar(y,.844,W-.01,.996,.010)

        # Layer 4: Slightly overhanging deep green glazed coping cornice slabs (绿琉璃压沿, 2 slabs/m)
        for b in (0,1):
            by=y-.25+b*.50
            brick(by,.852,W+.086,.488,.070,pick_green(i*29+b*11+s),i*17+b*9+s,0.012)

        # Layer 5: Longitudinal rounded golden-amber glazed half-cylinder coping ridge tiles (黄琉璃圆脊压顶)
        for b in (0,1):
            y0=y-.50+b*.50
            y1=y0+.488
            rcol=_kiln_tint(pick_amber(i*37+b*13+s+2),i*23+b*7+s)
            jcol=_kiln_tint(OCHRE,i*41+b*5)
            # Curved 8-segment semi-cylindrical ridge tile running lengthwise along Y
            z_base=2.3+.918
            rx,rz=.162,.108
            for seg in range(8):
                a0=seg*pi/8
                a1=(seg+1)*pi/8
                p0=(x-rx*cos(a0),y0,z_base+rz*sin(a0))
                p1=(x-rx*cos(a1),y0,z_base+rz*sin(a1))
                p2=(x-rx*cos(a1),y1,z_base+rz*sin(a1))
                p3=(x-rx*cos(a0),y1,z_base+rz*sin(a0))
                face([p0,p1,p2,p3],LIULI,tone=rcol)
            # Subtle transverse ridge joint collar / mortar shadow between consecutive coping tiles
            for seg in range(8):
                a0=seg*pi/8
                a1=(seg+1)*pi/8
                p0=(x-rx*.92*cos(a0),y1,z_base+rz*.92*sin(a0))
                p1=(x-rx*.92*cos(a1),y1,z_base+rz*.92*sin(a1))
                p2=(x-rx*.92*cos(a1),y1+.012,z_base+rz*.92*sin(a1))
                p3=(x-rx*.92*cos(a0),y1+.012,z_base+rz*.92*sin(a0))
                face([p0,p1,p2,p3],LIULI,tone=jcol)

    # Flush weathered glazed end terminations matching real wall height
    for y in (240.36,272.52):
        brick(y,.002,W+.04,.44,.846,OCHRE,y+s,0.011)
        brick(y,.852,W+.10,.50,.074,MOSS,y+2+s,0.012)
        brick(y,.924,.34,.42,.092,AMBER,y+4+s,0.014)


def kunning_passage():
    from palace_glaze import GlazedWall, JADE,HONEY,AMBER,TEAL,FIR
    # Upgraded chamfered Hanbaiyu/grey-stone tree pits (2.28m x 2.28m) completely enclosing tree roots!
    for x,y in ((-4.31,348.7),(4.38,351.3),(-4.51,362.3),(4.49,368.1)):
        box(x,y,.035,2.04,2.08,.115,HUMUS,tone=.82)
        for s in SIDES:
            bevel_box(x+s*1.08,y,.04,.18,2.32,.25,PLINTH,bv=.014,tone=.86)
            bevel_box(x,y+s*1.08,.04,2.00,.18,.25,PLINTH,bv=.014,tone=.86)
    craft.platform(0,331,0,21,9.8,.9)
    stairs(0,323.4,0,.9,9.28,2.7)
    craft.stair(0,338.6,0,.9,9.28,2.7,-1,False,railing)
    # Stone scroll in the middle of the approach and narrow raised cheek mouldings.
    for s in SIDES:
        beam((s*.862,323.31,.15),(s*.862,326.12,1.024),.102,PLINTH,n=10)
    face([(-.863,323.33,.18),(.863,323.33,.18),(.863,326.12,1.052),(-.863,326.12,1.052)],
         DRAGON,[(0,0),(1,0),(1,1),(0,1)])
    hall(0,331,.9,18,8,9.68,3,1,"kunningmen","gable",False,detail=2,open_gate=True)
    for s in SIDES:
        x=s*6
        box(x,331,.9,5.97,7.56,4.51,WALL,tone=.85)
        box(x,331,.899,6.02,7.686,1.041,BRICK)
        box(x,331,1.94,6.05,7.77,.114,PLINTH)
        box(s*10.49,331,0,3.05,1.3,4.1,WALL)
        box(s*10.49,331,4.1,3.15,1.75,.24,TILE)
        for side in SIDES:
            # Dark reveal behind red sash bars with projecting gilt brass beading.
            y=331+side*3.813
            box(x,y,2.059,5.57,.1,2.85,WOOD,tone=.29)
            for j,offset in enumerate((-1.874,0,1.874)):
                xx=x+offset
                w=2.47 if j==1 else 1.16
                depth=.143 if j==1 else .054
                for t in SIDES:
                    box(xx+t*w*.5,y+side*(depth+.04),2.07,.115,.135,2.82,LACQUER)
                    box(xx+t*(w*.5-.081),y+side*(depth+.109),2.12,.027,.03,2.71,GILT)
                n=14 if j==1 else 7
                for k in range(1,n):
                    box(xx+w*(k/n-.5),y+side*(depth+.037),2.15,.049,.066,2.65,LACQUER,tone=.72)
                for k in range(1,14):
                    box(xx,y+side*(depth+.026),2.15+k*.189,w-.12,.062,.039,LACQUER)
                for z in (2.09,4.81):
                    box(xx,y+side*(depth+.05),z,w,.13,.1,GILT)
        # Fixed side leaves leave an unobstructed axial line of sight to the grove.
        gate_leaf(s*2.194,334.46,.927,1.54,3.195,-1,handle=s)
        for z in (1.095,4.76):
            box(2.994*s,331,z,.063,7.4,.043,GILT)
        for y in (327.42,334.55):
            box(2.983*s,y,1.095,.067,.064,3.69,GILT)
    box(0,334.429,4.12,5.999,.388,1.05,LACQUER)
    box(0,334.192,4.12,5.997,.094,.106,VERMILION)
    box(0,334.18,4.976,5.821,.062,.034,GILT)
    box(0,331,5.178,6.04,7.4,.266,WOOD)
    for i in range(5):
        box(0,328.22+1.284*i,5.06,6.04,.167,.118,PAINT)
        for j in range(4):
            xx=(j-1.5)*1.426
            yy=328.864+1.284*i
            box(xx,yy,5.141,1.4,1.12,.074,PAINT)
            lathe(xx,yy,5.117,[(0,.141),(.033,.184)],GILT,12)
    for s in SIDES:
        for i in range(5):
            box(2.972*s,328.1+1.395*i,4.417,.143,1.391,.364,PAINT)
        for z in (4.383,4.78):
            box(2.955*s,330.89,z,.179,7.21,.041,GILT)
    # Painted openwork under the transom. Smooth scrolled outline & fine multi-ring carved lotus medallions.
    for back in (False,True):
        ornamentation=GlazedWall(face,box,LIULI,0,335 if back else 327,pi if back else 0)
        g=ornamentation
        g.bevel_slab(0,4.724,.07,5.98,.216,.32,FIR,0.012)
        for s in SIDES:
            def at(u,v): return s*(2.823-u),4.733-v
            outline=[at(u,v) for u,v in (
                (0,-.08),(1.42,-.08),(1.40,.02),(1.34,.095),(1.24,.122),(1.16,.175),
                (1.10,.242),(1.01,.272),(.91,.265),(.82,.242),(.73,.330),(.64,.422),
                (.55,.462),(.46,.450),(.38,.405),(.32,.475),(.26,.552),(.19,.625),
                (.11,.645),(0,.622)
            )]
            g.band(outline,-.046,.339,FIR,True)
            g.band([at(u*.94,v*.92+.02) for u,v in (
                (0,-.05),(1.36,-.05),(1.28,.09),(1.08,.22),(.82,.22),(.60,.41),(.38,.38),(.21,.58),(0,.57)
            )],.286,.024,TEAL,True)
            g.stroke([(u,v,.304) for u,v in outline],.020,HONEY,True)
            for i,(u,v,r) in enumerate(((.168,.348,.182),(.546,.202,.168),(.932,.096,.126),(1.228,.022,.062))):
                g.flower(*at(u,v),.314,r,phase=i*.53,large=True,fine=True)
                if i<3:
                    g.stroke([(*at(u+r*1.15*cos(j*pi/18),v+r*1.10*sin(j*pi/18)),.316) for j in range(36)],.011,AMBER,True)
            g.stroke([(*at(u,v),.318) for u,v in ((.035,.12),(.131,.083),(.274,.068),(.34,.112),(.395,.185),(.434,.277),(.54,.319),(.701,.277),(.78,.147),(.84,.026))],.011,HONEY)
            for i in range(6):
                g.bevel_slab(s*(2.752-i*.218),4.78,.247,.151,.075,.029,AMBER,0.006)


def inner():
    terrace(0,124,0,39,19,1.5)
    hall(0,124,1.5,31,14,14.5,5,3,"qianqingmen","gable",False,detail=2,open_gate=True)
    for s in SIDES:
        for a,b in ((1.38,4.23),(5.45,9.77)):
            width=b-a
            stairs(s*(a+b)*.5,110.56,0,1.5,width,4.01,rail=False)
            for end in ((b,) if a<2 else (a,b)):
                xx=s*end
                railing((xx,110.56,0),(xx,114.68,1.5),spacing=1.6,h=.91)
                beam((xx,110.47,.02),(xx,114.64,1.48),.154,PLINTH,n=8)
        railing((s*9.77,114.7,1.5),(s*19.24,114.7,1.5),spacing=1.61)
        railing((s*19.24,114.7,1.5),(s*19.24,133.22,1.5))
        railing((s*19.24,133.22,1.5),(s*5.01,133.22,1.5))
        railing((s*4.23,114.7,1.5),(s*5.45,114.7,1.5))
        beam((s*1.37,110.51,.035),(s*1.37,114.62,1.55),.129,PLINTH,n=8)
        box(s*12.58,111.7,.012,2.76,2.89,.16,PLINTH)
        ornament("lion",s*12.58,111.7,.16,2.42,0,s<0)
    face([(-1.36,110.53,.04),(1.36,110.53,.04),(1.36,114.65,1.55),(-1.36,114.65,1.55)],
         DRAGON,[(0,0),(1,0),(1,1),(0,1)])
    terrace(0,165.50697,0,10,63.67206,1.50)
    stairs(0,194.02,1.5,.8,9.34,3.48,rail=False)
    terrace(0, 226, 0, 90, 57, 2.3)
    terrace(0, 284.097, 0, 82, 58.806, 2.3)
    for s in SIDES:
        railing((s * 4.8, 134, 1.5), (s * 4.8, 194, 1.5))
        railing((s*4.8,194,1.5),(s*4.8,197.5,2.30))
        stairs(s * 23, 192, 0, 2.3, 7, 5.6)
        imperial_dais(s)
        palace_screen(s)
        pierced_parapet(s)
        gallery(s * 39, 124, 0, 40, 9)
        for y in (158, 263):
            hall(s * 54, y, 0, 13, 11, 9, 3, 3, kind="gable", double=False, detail=0, open_gate=True)
        for y, d in [(141, 19), (210, 89), (293, 42)]:
            gallery(s * 54, y, 0, 7, d)
        gallery(s * 35, 331, 0, 46, 8, 4)
    hall(0, 226, 2.3, 48, 26, 21, 9, 5, "qianqinggong")
    hall(0, 265.65, 2.3, 15.9, 15.9, 12.24, 3, 3, "jiaotai", "peak", False, detail=2)
    hall(0, 295, 2.3, 45, 20, 17.5, 9, 3)
    stairs(0, 318.5, 0, 2.3, 12, 5.1, -1)
    kunning_passage()
    flush("Inner_axis")
    # Garden boundaries run from 340 to 433, clear of the horse ramps at 445.
    import garden_craft
    for s in SIDES:
        gallery(s * 65, 386, 0, 3, 93, 3.1)
        gallery(s * 35, 433, 0, 60, 3.2, 3.1)
        for y in (378, 408):
            hall(s * 52, y, 0, 10, 10, 9.4, 3, 3, kind="peak", double=False, detail=0, open_gate=True)
        gallery(s * 50, 352, 0, 18, 8, 3.6)

    # Round 15 Cinema-Grade Qinandian (PalaceCraft Sumeru terrace + framed hall + emerald porch + flaming finial + twin-dragon Danbi + bronze burners!)
    craft.platform(0, 402, 0, 29, 18, 1.25)
    hall(0, 402, 1.25, 23, 12.6, 13.6, 5, 3, "qinandian", kind="lu", double=True, detail=2)
    q_posts = set()
    for s in SIDES:
        craft.railing((3.45 * s, 393.35, 1.25), (14.1 * s, 393.35, 1.25), 1.65, 0.96, q_posts)
        craft.railing((14.1 * s, 393.35, 1.25), (14.1 * s, 410.65, 1.25), 1.72, 0.96, q_posts)
        craft.railing((3.45 * s, 410.65, 1.25), (14.1 * s, 410.65, 1.25), 1.65, 0.96, q_posts)
    craft.stair(0, 410.8, 0, 1.25, 6.2, 3.6, -1, True, railing)

    # Twin chamfered stone tree pits flanking Qinandian's Danbi staircase for the iconic ancient lacebark pines!
    for s in SIDES:
        px, py = s * 4.85, 390.65
        box(px, py, 0.035, 1.68, 1.68, 0.11, HUMUS, tone=0.80)
        for t in SIDES:
            bevel_box(px + t * 0.90, py, 0.035, 0.16, 1.96, 0.24, PLINTH, bv=0.012, tone=0.86)
            bevel_box(px, py + t * 0.90, 0.035, 1.66, 0.16, 0.24, PLINTH, bv=0.012, tone=0.86)

    garden_craft.build_qinandian_enhancements(
        face, box, bevel_box, lathe, beam, panel, craft, railing,
        PLINTH, PALE, BAND, DRAGON, TILE, RIB, TILECAP, EMERALD, LIULI,
        LACQUER, VERMILION, GILT, GOLD, PAINT, HALL_PAINT, WOOD, QASIGN,
    )
    garden_craft.build_bronze_burners(
        face, box, bevel_box, lathe, beam, craft,
        4.85, 387.35, 0.03, PLINTH, BRONZE, GILT, GOLD,
    )
    garden_craft.build_tianyi_and_enclosure(
        face, box, bevel_box, lathe, beam, panel, roof, gate_leaf, railing, craft,
        WALL, BRICK, PLINTH, PALE, PAVE, TILE, RIB, TILECAP, LIULI, EMERALD,
        LACQUER, VERMILION, GILT, GOLD, BRONZE, PAINT, WOOD, TYSIGN, HUMUS, LEAF,
    )

    for x in (-32, 32):
        for y in (359, 383, 409):
            box(x, y, 0.044, 19, 16, 0.105, HUMUS)
            for s in SIDES:
                box(x + s * 9.5, y, 0.04, 0.32, 16, 0.28, BRICK)
                box(x, y + s * 8, 0.04, 19, 0.32, 0.28, BRICK)
    for s in SIDES:
        box(s * 33, 371, 0.012, 55, 2.92, 0.048, PEBBLE)
        box(s * 22.0, 379, 0.019, 2.33, 67, 0.047, PEBBLE)
        box(s * 43.1, 387, 0.02, 2.19, 76, 0.047, PEBBLE)
    box(29, 406.45, 0.103, 4.0, 9.7, 0.083, PEBBLE)
    box(32, 409, 0.05, 19, 16, 0.087, HUMUS)
    for k in range(36):
        rx = rng.choice((-1, 1)) * rng.uniform(25, 40)
        ry = rng.choice((355, 363, 380, 388, 407))
        if rx > 0 and ry > 400:
            continue
        crag(rng, rx, ry, -0.1, rng.uniform(0.38, 0.95), rng.uniform(0.34, 0.88), rng.uniform(0.55, 1.48))

    # Build sculpted high-poly objects (Gilded Xiezhi Pair + Perforated Taihu Limestone Duixiushan) & attach to Imperial_garden!
    sculpt_parent = bpy.data.objects.new("Imperial_garden_sculpts", None)
    bpy.context.collection.objects.link(sculpt_parent)
    garden_craft.build_xiezhi_pair(
        sculpt_parent, 4.55, 372.4, 0.0, legacy.get_mat, face, box, bevel_box, lathe, beam, craft,
        PLINTH, BRONZE, GILT, GOLD,
    )
    garden_craft.build_duixiushan_rockery(
        sculpt_parent, legacy.get_mat, face, box, bevel_box, lathe, beam, panel, plaque, garden_roof, craft, railing,
        ROCK, PLINTH, PALE, INSCRIPTION, LACQUER, VERMILION, DOOR, PAINT, EMERALD, TILE, GOLD, HALL_PAINT,
    )
    garden_group = flush("Imperial_garden")
    sculpt_parent.parent = garden_group
    park()
    side_courts()


def huabiao(x, y):
    # Regular balustrade replaces the modern guard rail and sign in the scan.
    terrace(x, y, 0, 3.55, 3.55, 0.16)
    for s in SIDES:
        for t in SIDES:
            px, py = x + s * 1.59, y + t * 1.59
            lathe(px, py, 0.16, [(0, 0.19), (0.09, 0.16), (0.98, 0.13), (1.07, 0.17), (1.15, 0.13)], STONE, 8)
            oval(px, py, 1.45, 0.145, 0.145, 0.21, STONE, 10)
        for i in range(7):
            offset = (i - 3) * 0.405
            for a, b in ((x + offset, y + s * 1.59), (x + s * 1.59, y + offset)):
                box(a, b, 0.16, 0.105, 0.105, 0.83, STONE)
        for height, depth in ((0.24, 0.14), (0.5, 0.10), (0.92, 0.15)):
            box(x, y + s * 1.59, height, 3.16, 0.15, depth, STONE)
            box(x + s * 1.59, y, height, 0.15, 3.16, depth, STONE)
    lathe(
        x,
        y,
        0.16,
        [
            (0, 1.32),
            (0.12, 1.34),
            (0.25, 1.17),
            (0.40, 1.08),
            (0.69, 1.04),
            (0.77, 1.21),
            (0.85, 1.23),
            (0.93, 0.99),
            (1.09, 0.85),
            (1.16, 0.88),
            (1.23, 0.85),
            (1.26, 0.64),
        ],
        STONE,
        8,
    )
    ornament("pillar", x, y, 1.36, 9.74, pi if y > -1043 else 0)


def precinct_wall(x, y, length, along=False, h=4.5, mat=TILE):
    def strip(z, width, height, material, tone):
        a, b = (width, length) if along else (length, width)
        box(x, y, z, a, b, height, material, tone=tone)

    strip(0, 1.38, 0.68, BRICK, 0.78)
    strip(0.68, 1.07, h - 0.68, RED, 0.92)
    strip(h, 1.53, 0.26, mat, 0.88)
    strip(h + 0.26, 0.89, 0.18, mat, 1)
    strip(h + 0.44, 0.29, 0.12, mat, 0.82)


def precinct(x, y, w, d, gaps, h=4.5):
    # Openings are centred on each side. Walks continue to the next court.
    for s in SIDES:
        for along, gap in ((False, gaps[0 if s < 0 else 1]), (True, gaps[2])):
            length = d if along else w
            a, b = (x + s * w / 2, y) if along else (x, y + s * d / 2)
            if not gap:
                precinct_wall(a, b, length, along, h)
                continue
            for t in SIDES:
                shift = t * (length + gap) / 4
                precinct_wall(
                    a if along else a + shift, b + shift if along else b, (length - gap) / 2, along, h
                )


def ritual_gate(x, y, w, d, h, n=3):
    terrace(x, y, 0.06, w + 2, d + 2, 0.54)
    hall(x, y, 0.60, w, d, h, n, 3, kind="gable", double=False, detail=0, open_gate=True)
    for s in SIDES:
        stairs(x, y + s * (d * 0.5 + 2.55), 0.07, 0.53, w * 0.83, 1.55, -s, False)


def ancestral_temple():
    # The main halls and gateways follow local, axis-rotated plan coordinates.
    x = 213
    precinct(x, -781, 292, 412, (23, 12, 0), 5.2)
    precinct(x, -758, 207, 270, (22, 19, 0))
    precinct(x, -731, 133, 214, (37, 14, 0), 4)
    box(x, -760, 0, 130, 260, 0.075, PAVE, tone=0.79)
    box(x, -942, 0, 10, 103, 0.09, PALE, tone=0.74)
    box(x, -781, 0, 9, 219, 0.105, PALE, tone=0.83)
    for y in (-926, -605):
        box(x, y, 0, 258, 6, 0.084, PAVE, tone=0.85)
    for s in SIDES:
        box(x + s * 117, -762, 0, 6, 314, 0.085, PAVE)
        box(x + s * 82, -757, 0, 5, 240, 0.086, PAVE)
        box(x + s * 38, -799, 0, 4, 79, 0.09, PALE, tone=0.78)
    for y, w, d, h in (
        (-987, 22, 9, 10.4),
        (-893, 22, 6, 9.4),
        (-838, 37, 15, 14.5),
        (-623, 18, 6, 8.6),
        (-575, 12, 5, 7.4),
    ):
        ritual_gate(x, y, w, d, h, 5 if w > 28 else 3)
    # A shallow, bowed watercourse and three small stone bridges.
    for i in range(32):
        a, b = (i - 16) * 6, (i - 15) * 6
        ya, yb = -864 + a * a * 0.0011, -864 + b * b * 0.0011
        face(
            [(x + a, ya - 3, 0.13), (x + b, yb - 3, 0.13), (x + b, yb + 3, 0.13), (x + a, ya + 3, 0.13)],
            EARTH,
            tone=(0.029, 0.108, 0.124),
        )
        for s in SIDES:
            beam((x + a, ya + s * 3, 0.17), (x + b, yb + s * 3, 0.17), 0.24, STONE, n=4)
    for i in (-1, 0, 1):
        bridge(x + 7.6 * i, -864, 3.5 if i else 4.7, 5.1)
    for s in SIDES:
        a = x + s * 52
        terrace(a, -785, 0.08, 16, 80, 0.91)
        gallery(a, -785, 0.99, 13, 77, 6.4)
        for y in (-810, -785, -760):
            box(a - s * 8.95, y, 0.07, 2.5, 5, 0.4, STONE)
            box(a - s * 8.45, y, 0.47, 1.5, 5, 0.25, STONE)
        for y in (-696, -651):
            gallery(a, y, 0.08, 11, 32, 5.3)
        hall(x + 60 * s, -854, 0.08, 7, 7, 8.8, 3, 3, kind="peak", double=False, open_gate=True, detail=0)
        gallery(x + 86 * s, -871, 0.08, 12, 23, 5.2)
        precinct_wall(x + 36 * s, -672, 61, h=3.55)
        for u in (12, 24):
            vessel(x + u * s, -760, 0.08)
        for y in (-779, -802):
            burner(x + s * 30, y, 0.08)
    for k in range(3):
        w, d = 84 - 3.2 * k, 45 - 3.2 * k
        z = 0.08 + (k + 1) * 1.32
        terrace(x, -734, z - 1.32, w, d, 1.32)
        for s in SIDES:
            railing(
                (x + s * (w / 2 - 0.4), -734 - d / 2 + 0.42, z),
                (x + s * (w / 2 - 0.4), -734 + d / 2 - 0.42, z),
            )
            for a, b in ((5, 18), (24, w * 0.5 - 0.35)):
                railing((x + s * a, -734 - d / 2 + 0.42, z), (x + s * b, -734 - d / 2 + 0.42, z))
    for dx in (-21, 0, 21):
        stairs(x + dx, -760, 0.09, 3.95, 5.6 if dx else 9, 6.82)
    hall(x, -734, 4.04, 68.2, 30.2, 28, 11, 5)
    for y, w, d, h in ((-690, 61, 19, 18.5), (-641, 60, 18, 16.4)):
        terrace(x, y, 0.08, w + 9, d + 7, 1.65)
        stairs(x, y - d * 0.5 - 7, 0.09, 1.64, 12, 3.55)
        hall(x, y, 1.73, w, d, h, 9, 3, double=False, detail=0)
    flush("Ancestral_temple")


def altar():
    x, y = -219, -761
    precinct(x, -780, 294, 410, (20, 18, 0), 4.9)
    precinct(x, -759, 206, 266, (12, 18, 12), 4.1)
    box(x, y, 0, 92, 92, 0.078, PAVE, tone=0.80)
    box(x, -698, 0, 55, 128, 0.079, PAVE, tone=0.88)
    box(x, -777, 0, 9, 404, 0.099, PALE, tone=0.75)
    box(x, y, 0, 266, 8, 0.088, PALE, tone=0.72)
    for s in SIDES:
        box(x + s * 116, -760, 0, 5, 318, 0.079, PAVE)
        box(x + s * 58, -760, 0, 5, 233, 0.079, PAVE)
        for v in (-852, -664, -924):
            box(x + 65 * s, v, 0, 125, 5, 0.08, PAVE)
        gallery(x + s * 103, -759, 0.06, 6, 13, 4.7, open_work=True)
    for v, w, d, h in ((-985, 19, 8, 9.4), (-892, 12, 6, 7.2), (-626, 18, 8, 10.1), (-575, 17, 7, 9.1)):
        ritual_gate(x, v, w, d, h)
    terrace(x, -691, 0.08, 46, 28, 1.28)
    hall(x, -691, 1.36, 38, 21, 15.9, 7, 3, kind="hip", double=False)
    for dx in (-13, 0, 13):
        stairs(x + dx, -708, 0.10, 1.26, 6, 3.12)
    # Auxiliary compounds are illustrative, outside the stone gates of the altar.
    for a, b, w, d in ((-294, -825, 36, 50), (-294, -705, 36, 43), (-144, -685, 36, 56)):
        box(a, b, 0, w, d, 0.071, PAVE, tone=0.73)
        precinct(a, b, w, d, (8, 0, 0), 2.8)
        gallery(a, b + d * 0.24, 0.071, w - 10, 10, 4.6)
        gallery(a - 11, b - 6, 0.071, 6, d * 0.41, 3.7, GREY)
    hall(-345, -835, 0.08, 8, 10, 8.2, 3, 3, kind="peak", double=False, detail=0, open_gate=True)
    hall(-219, -944, 0.09, 8, 8, 9.1, 3, 3, kind="peak", double=False, detail=0, open_gate=True)
    # Five soils, four coloured wall caps, four stone gates.
    gold = (0.60, 0.38, 0.089)
    for k in range(3):
        size = 17.85 - 0.95 * k
        terrace(x, y, 0.1 + k * 0.32, size, size, 0.32)
    box(x, y, 1.06, 5, 5, 0.058, EARTH, tone=gold)
    for u, v, soil, cap in [
        (1, 0, (0.122, 0.195, 0.153), (0.058, 0.178, 0.177)),
        (-1, 0, (0.74, 0.69, 0.56), (0.82, 0.81, 0.72)),
        (0, 1, (0.028, 0.022, 0.016), (0.03, 0.035, 0.042)),
        (0, -1, (0.365, 0.096, 0.049), (0.48, 0.042, 0.018)),
    ]:

        def point(a, b, z=0):
            return x + a * u - b * v, y + a * v + b * u, z

        def block(a, b, z, w, d, h, mat, tone=1):
            box(*point(a, b, z), w, d, h, mat, angle=pi / 2 if v else 0, tone=tone)

        face(
            [point(a, b, 1.118) for a, b in ((2.5, -2.5), (7.9, -7.9), (7.9, 7.9), (2.5, 2.5))],
            EARTH,
            tone=soil,
        )
        for i in range(4):
            block(10.35 - i * 0.6, 0, 0.10, 0.61, 4, 0.24 * (i + 1), STONE)
        for s in SIDES:
            block(39, s * 22.5, 0.078, 0.85, 33, 1.35, BRICK)
            block(39, s * 22.5, 1.42, 1.24, 33, 0.23, EARTH, cap)
            block(39, s * 22.5, 1.65, 0.39, 33, 0.22, EARTH, cap)
            for a in (2.12, 6.2):
                b = a * s
                block(39, b, 0.1, 1.08, 1.08, 0.6, STONE)
                block(39, b, 0.7, 0.58, 0.58, 4.7, STONE)
                block(39, b, 5.4, 0.96, 0.96, 0.24, STONE)
                lathe(*point(39, b, 5.64), [(0, 0.32), (0.3, 0.37), (0.88, 0.05)], STONE, 8)
        for b in (-4.16, 0, 4.16):
            height = 4.6 if not b else 4
            block(39, b, height, 0.61, 4.75, 0.62, STONE)
            block(39, b, height + 0.62, 0.97, 4.91, 0.18, STONE)
    flush("Altar_of_land_and_grain")


def south():
    for y in (-1043, -858):
        pierced(
            0,
            y,
            118,
            36,
            12.8,
            [(i * 13, (5.52, 4.43, 3.38)[abs(i)], ((5.54, 4.96, 4.21) if y==-1043 else (8.82,7.62,6.55))[abs(i)]) for i in range(-2, 3)],
            vaulted=True,court_gate=y==-1043,
        )
        if y==-1043:
            for i,m in enumerate(materials):
                if m==WALL or m==RED: materials[i]=ROSE_WALL
                if m==BRICK: materials[i]=DADO
            # Stone fascia and recessed grey parapet. No palace balusters above the portrait.
            for zz,w,h,mat in [(11.53,36.28,.144,PLINTH),(11.69,36.26,1.03,CORNICE),
                               (12.72,36.36,.117,PLINTH),(12.85,36.37,.11,BAND)]:
                box(0,y,zz,118+w-36,w,h,mat)
            railing((-58,y+17.7,12.8),(58,y+17.7,12.8),spacing=2.7)
            flush("Tiananmen_platform")
        for s in (() if y==-1043 else SIDES):
            railing((-58, y + s * 17.7, 12.8), (58, y + s * 17.7, 12.8), spacing=2.7)
            railing((58 * s, y - 17.7, 12.8), (58 * s, y + 17.7, 12.8), spacing=2.7)
        hall(0, y, 12.8, 62,24,20.8,9,5,kind="gable",detail=2 if y==-1043 else 1)
        if y==-1043:
            for side in SIDES:
                # Sloping side parapets step back in three tiers.
                for i in range(3):
                    yy=y-23.63+i*1.8
                    x=side*(47.8+i*4.15)
                    length=35.1+i*7.4
                    a,b= x-side*length/2,x+side*length/2
                    low=.62+i*1.77
                    high=low+2.24
                    for k in range(5):
                        u1,u2=k/5,(k+1)/5
                        p1,p2=a+(b-a)*u1,a+(b-a)*u2
                        h1,h2=low+2.24*u1,low+2.24*u2
                        face([(p1,yy,0),(p2,yy,0),(p2,yy,h2),(p1,yy,h1)][::side],ROSE_WALL)
                    face([(a,yy,0),(a,yy,low),(a,yy+1.86,low),(a,yy+1.86,0)],ROSE_WALL)
                    face([(a,yy,low),(b,yy,high),(b,yy+1.86,high),(a,yy+1.86,low)][::side],ROSE_WALL)
                    face([(b,yy,0),(b,yy+1.86,0),(b,yy+1.86,high),(b,yy,high)],ROSE_WALL)
                    for dh,r in [(0,.111),(-.14,.063)]:
                        beam((a,yy,low+dh),(b,yy,high+dh),r,ROSE_WALL,n=8)
            flush("Tiananmen_tower")
    for s in SIDES:
        for y in (-1076, -1009):
            huabiao(s*(45.8 if y==-1076 else 33),y)
        for y, d in [(-970, 111), (-888, 22), (-759, 161), (-614, 91)]:
            gallery(s * 61, y, 0, 9, d, 4.6, GREY)
        box(s * 335, -1043, 0, 552, 3, 6, RED)
        box(s * 335, -1043, 6, 552, 3.6, 0.5, TILE)
        for y in (-906, -669):
            gallery(s * 61, y, 0.06, 12, 17, 7.1, open_work=True)
        for y in (-953, -725, -589):
            box(s * 32, y, 0.018, 49, 3.6, 0.025, PALE, tone=0.67)
        for u in (51, 55):
            box(s * u, -947, 0.008, 1.7, 136, 0.041, BRICK)
            box(s * u, -703, 0.008, 1.7, 255, 0.041, BRICK)
    flush("Southern_gates_and_avenue")
    ancestral_temple()
    altar()


def saplings():
    """Three small Pinus models. All source and output coordinates in metres."""
    import struct
    from io import BytesIO
    stream=BytesIO((ROOT/"scripts/sapling.mesh").read_bytes())
    name="mat_bj_sapling"
    placements=[
        [(-26,.14,-381,1.57,2.19),(36.3,.14,-405,1.92,.59)],
        [(24.8,.14,-403.4,1.47,.64),(-38,.14,-355,1.71,.92)],
        [(35.1,.14,-406.2,1.12,.3),(-39.4,.14,-355.8,1.64,3.1)]
    ]
    for n in range(3):
        root=bpy.data.objects.new("YoungPine"+str(n+1),None)
        bpy.context.collection.objects.link(root)
        root["placements"]=json.dumps(placements[n],separators=(",",":"))
        for m in (0,1):
            count,ni=struct.unpack("<II",stream.read(8))
            xyzuv=np.frombuffer(stream.read(count*20),dtype="<f4").reshape((-1,5))
            indices=np.frombuffer(stream.read(ni*4),dtype="<u4")
            mesh=bpy.data.meshes.new(root.name+("_needles" if m else "_bark"))
            mesh.from_pydata(xyzuv[:,:3].tolist(),[],indices.reshape((-1,3)).tolist())
            mesh.uv_layers.new().data.foreach_set("uv",np.ascontiguousarray(xyzuv[indices,3:]).ravel())
            mesh.materials.append(legacy.get_mat(name if m else MATERIALS[BARK]))
            obj=bpy.data.objects.new(mesh.name,mesh)
            bpy.context.collection.objects.link(obj)
            obj.parent=root


def garden_tree(bm,uv,col,kind,variant):
    # Crown envelopes, branch habits and lean differ even within a species.
    mature=kind in ("Juniper","Arborvitae","OldPine")
    pine=kind in ("OldPine","Pine")
    fan=kind=="Arborvitae"
    r=random.Random(2307+variant*431+sum(map(ord,kind)))
    h=(11.4,13.4,10.1,12.3,14.7)[variant]*(.94 if pine else 1)
    radius=(4.8,3.75,5.22,4.74,3.78)[variant]*(.84 if fan else 1)
    skew=(.94,-1.24,1.53,.24,-.66)[variant]
    bark=PINE if pine else BARK
    leaf=NEEDLE if pine else MATERIALS.index("mat_bj_scale_leaf")
    v=Vector
    up=v((0,0,1))
    def ray(a):
        return v((cos(a),sin(a),0))
    def stem(p,q,a,b,n=5):
        def piece(p0,p1,a0,b0):
            legacy.add_branch_seg(bm,p0,p1,a0,b0,n,bark,uv,col,tint=(.94,.92,.89))
        if mature and a>.044 and (q-p).length>.54:
            k=(q-p).length
            m=p.lerp(q,.56)+up*(sin(q.x*2.36+p.z)*k*.084)+ray(q.z*2.14)*k*.051
            rad=(a+b)*.52
            piece(p,m+(m-p).normalized()*a*.16,a,rad)
            piece(m-(q-m).normalized()*a*.16,q,rad,b)
        else:
            piece(p,q,a,b)
    # The root flare is continuous with the trunk, including the underside.
    count=19 if mature else 6
    sides=16 if mature else 7
    def bole(t):
        return v((skew*(t+.12*sin(t*9)),.16*sin(4*pi*t)+.41*t*t,h*.91*t))
    base=(.49,.443,.57,.426,.52)[variant] if mature else .334
    rows=[]
    for j in range(count+1):
        t=(j/count)**1.28
        c=bole(t)
        width=base*(1-.92*t)*(1+max(0,1-t*8)**3*.34)
        ring=[]
        for i in range(sides):
            a=i*2*pi/sides
            flute=1+.115*sin(5*a+t*8)+.092*cos(3*a-t*12)+.052*sin(a*7+t*6)
            ring.append(bm.verts.new(c+ray(a+sin(t*7)*.14)*width*flute))
        if rows:
            prev=rows[-1]
            for i in range(sides):
                k=(i+1)%sides
                f=bm.faces.new([prev[i],prev[k],ring[k],ring[i]])
                f.material_index=bark
                f.smooth=True
                for loop,angle in zip(f.loops,(i,i+1,i+1,i)):
                    loop[uv].uv=(angle/sides*1.35,loop.vert.co.z*.31)
                    light=.78+.11*sin(angle*3.0+t*11)+t*.20
                    loop[col]=(light,light*.97,light*.93,1)
        rows.append(ring)
    if mature:
        # Compact root flare strictly bounded inside r <= 0.78m so ZERO roots poke through stone tree pits!
        for i in range(8):
            a=i*2.41
            p=ray(a)*base*.72+up*.24
            q=ray(a+.10)*base*1.04+up*.10
            stem(p,q,base*.22,base*.16,7)
            stem(q,ray(a-.06)*base*r.uniform(1.12,1.34)-up*.04,base*.14,.028,6)
    def spray(pos,a,span,pitch,shade):
        legacy.add_curved_foliage_card(bm,pos,span*r.uniform(.62,1.04),span,
             a+pi/2,pitch,r.uniform(-.69,.69),span*.126,leaf,uv,col,
             tint=(shade*.99,shade,shade*.96),pivot="bottom",flip_u=r.random()<.5)
    count=(38 if pine else 46) if mature else (22 if pine else 26)
    for i in range(count):
        band=i/count
        t=(.34 if pine else (.27 if mature else .19))+(.645 if pine else (.71 if mature else .79))*band
        a=i*2.39996+variant*1.4+r.uniform(-.41,.41)
        orig=bole(t)
        reach=radius*(1-band**(2.64 if pine else 1.78))**.53*r.uniform(.53,.97)
        vertical=(.061 if pine else (.175 if fan else .115))*h*r.uniform(.51,1.34)
        axis=ray(a)
        p=orig+axis*reach*.32+up*(vertical*.46)
        q=p+ray(a+r.uniform(-.58,.58))*reach*.37+up*vertical*.36
        tip=q+ray(a+r.uniform(-.6,.6))*reach*.26+up*vertical*.17
        thick=base*(1-.66*t)*r.uniform(.173,.351)
        stem(orig,p,thick,thick*.66,7 if mature else 4)
        if mature:
            stem(p,q,thick*.69,thick*.44)
            stem(q,tip,thick*.46,.017)
        else:
            stem(p,tip,thick*.72,.021,4)
        for j in range(6 if mature else 4):
            d=a+(1 if j%2 else -1)*r.uniform(.34,1.54)
            start=(p.lerp(q,.42) if j<2 else q if j<4 else tip) if mature else tip
            peak=start+ray(d)*r.uniform(.31,.93)+up*r.uniform(.18,.86)
            if mature:
                stem(start,peak,.032,.009,4)
            else:
                start=tip if j>=2 else p.lerp(tip,.39)
                peak=start+ray(d)*r.uniform(.21,.89)+up*r.uniform(.08,.56)
                if j>=2:stem(start,peak,.024,.008,3)
            value=r.uniform(.69,1.07)+.18*band
            if mature:
                spray(start,d*.93,r.uniform(.68,1.06),r.uniform(.38,1.49),value*.86)
                for k in (-1,0,1):
                    tilt=r.uniform(.85,1.65) if pine else r.uniform(.19,1.37 if not fan else 1.08)
                    spray(peak,d+k*1.89,r.uniform(.72,1.51)*(.94 if pine else 1),tilt,value*(1-.08*abs(k)))
            else:
                spray(peak,d,r.uniform(1.39,2.42),r.uniform(.32,1.53) if pine else r.uniform(.15,1.18),value)
                if j==1:
                    spray(p,a+.91,r.uniform(1.38,1.95),.61,value*.92)
    for i in range(14 if mature else 5):
        spray(bole(.96),i*2.4,r.uniform(1.51,2.48),r.uniform(.1,1.18),1.09)



def plants():
    rand = random.Random(812)

    def plant(x, y, z=0, kind=None, scale=1):
        kind = kind or rand.choice(["Pine", "Cypress", "Cypress"])
        trees.append(
            [
                kind,
                round(x, 2),
                round(z - 0.13, 2),
                round(-y, 2),
                round(scale * rand.uniform(0.81, 1.24), 3),
                round(rand.uniform(0, 2 * pi), 3),
            ]
        )

    for s in SIDES:
        for y in range(-518, 526, 14):
            if abs(y + 349) > 22:
                plant(s * rand.uniform(451, 459), y + rand.uniform(-3, 3), kind="Willow")
        for x in range(43, 435, 14):
            plant(s * x, rand.uniform(553, 560), kind="Willow")
            if x > 102:
                plant(s * x, -557, kind="Willow")
        for i in range(105):
            plant(s * rand.uniform(469, 625), rand.uniform(-1022, 992), scale=1.25)
        # Clustered groves, with gaps for paved ways, the two sanctuaries and service buildings.
        for i in range(15):
            for j in range(29):
                x = 84 + i * 19.5 + rand.uniform(-4, 4)
                y = -1014 + j * 15 + rand.uniform(-3.8, 3.8)
                if (
                    abs(x - (213 if s == 1 else 219)) < 10
                    or min(abs(y - v) for v in (-985, -953, -924, -893, -625, -575)) < 5
                ):
                    continue
                if min(abs(x - v) for v in (96, 110, 318, 333, 360)) < 4:
                    continue
                if s == 1:
                    if -890 < y < -620 and (144 < x < 282 or y < -838 or abs(x - 213) < 79):
                        continue
                    if abs(y + 605) < 6:
                        continue
                else:
                    if -862 < y < -806 and 160 < x < 214:
                        continue
                    if abs(y + 761) < 7 or (-811 < y < -618 and 170 < x < 268):
                        continue
                    if min(abs(y - v) for v in (-852, -664, -924)) < 5:
                        continue
                    if any(
                        abs(x - a) < w and abs(y - b) < d
                        for a, b, w, d in [
                            (294, 825, 21, 29),
                            (294, 705, 21, 24),
                            (144, 685, 21, 33),
                            (345, 835, 10, 10),
                        ]
                    ):
                        continue
                plant(
                    x * s,
                    y,
                    kind="Cypress" if rand.random() < 0.78 else "Pine",
                    scale=rand.uniform(1.17, 1.98),
                )
        for t in SIDES:
            if s < 0:
                for v in range(-873, -811, 12):
                    for a in (16, 36):
                        plant(-219 + t * a, v + rand.uniform(-2, 2), scale=0.98 if t > 0 else 1.48)
                for v in range(-800, -640, 13):
                    if abs(v + 760) > 10:
                        plant(-219 + t * 51, v, scale=1.45)
            else:
                for v in range(-831, -630, 12):
                    plant(213 + t * 74, v, scale=1.7)
                for a in (22, 43, 64):
                    for v in range(-973, -896, 14):
                        if abs(v + 953) > 6 and abs(v + 926) > 6:
                            plant(213 + t * a, v, scale=1.45)
        for i in range(90):
            plant(s * rand.uniform(234, 442), rand.uniform(597, 922), scale=1.23)
        for x in (11, 24, 37, 46):
            for y in (349, 362, 376, 389, 404, 419):
                if (
                    (x < 21 and y >= 372)
                    or (x > 39 and (y < 359 or 369 < y < 415))
                    or (s == 1 and y >= 404 and x > 18)
                ):
                    continue
                if s == 1 and x == 24 and y == 389:
                    continue
                plant(s * x + rand.uniform(-1, 1), y, kind="Ancient" if x in (24, 37) else "Pine", scale=0.94)
        for y in range(-424, 435, 19):
            plant(s * 360, y, scale=0.78)
    for border in LAYOUT["gardens"]:
        if abs(border[0][0]) < 80:
            continue
        xs, ys = zip(*border)
        for i in range(round((max(xs) - min(xs)) * (max(ys) - min(ys)) / 106)):
            x = rand.uniform(min(xs), max(xs))
            y = rand.uniform(min(ys), max(ys))
            if abs(x) < 111 or abs(x) > 353 or abs(y) > 440:
                continue
            inside = (
                sum(
                    (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a
                    for (a, b), (c, d) in zip(border, border[1:])
                )
                % 2
            )
            if inside and not any(
                abs(x - u) < w / 2 + 3 and abs(y - v) < d / 2 + 3 for _, u, v, w, d, _ in LAYOUT["footprints"]
            ):
                plant(x, y, scale=rand.uniform(0.7, 1.2))
    for s in SIDES:
        for i in range(145):
            y = rand.uniform(-430, 435)
            if abs(y + 349) > 29:
                plant(s * rand.uniform(378.5, 389), y, scale=rand.uniform(0.8, 1.4))
        for i in range(125):
            x = rand.uniform(61, 337)
            for t in SIDES:
                if t == 1 or x > 95:
                    plant(s * x, t * rand.uniform(483, 492), scale=rand.uniform(0.76, 1.42))
        for i in range(340):
            x = rand.uniform(75, 626)
            y = rand.uniform(592, 1133)
            if abs(x - 230) < 10 or y < 613 or abs(y - 910) < 12 or (x < 263 and y > 951 and y < 1060):
                continue
            if x < 224 and y < 885:
                continue
            plant(s * x, y, scale=rand.uniform(0.62, 1.28))
    fringe = random.Random(245)
    for s in SIDES:
        for i in range(280):
            plant(s * fringe.uniform(640, 1320), fringe.uniform(-1380, 1380), scale=fringe.uniform(0.8, 1.46))
    for dx, dy, scale in [
        (20.6, 404.5, 1.12),
        (43.5, 416, 1.18),
        (45, 395, 0.9),
        (20.5, 424.5, 1.06),
        (-20.5, 424.5, 1.24),
        (-21.2, 375.5, 1.22),
    ]:
        plant(dx, dy, kind="Ancient", scale=scale)
    for i in range(3050):
        x, y = rand.uniform(-222, 222), rand.uniform(606, 881)
        z = hill(x, y)
        if z < 0.2 or min(hypot(x - a, y - b) for a, b, c in PEAKS) < 15:
            continue
        if 620 < y < 764 and abs(abs(x) - trail(1, y)) < 8:
            continue
        if abs(x) < 16 and 641 < y < 672:
            continue
        distance = min(hypot(x - a, y - b) for a, b, c in PEAKS)
        scale = min(1, (distance - 9) / 17)
        plant(x, y, z - 0.62, scale=rand.uniform(0.63, 1.14) * max(0.52, scale))
    for i in range(92):
        for s in SIDES:
            plant(s * rand.uniform(470, 528), rand.uniform(-500, 495), scale=rand.uniform(0.9, 1.46))
    # Preserve survey anchors and deliberate rows. Independently seed the
    # species, shape and orientation so reloads and comparison views agree.
    assign=random.Random(10482)
    pools={}
    previous={}
    garden=[p for p in trees if abs(p[1])<54 and -435<p[3]<-340]
    species=["Arborvitae"]*10+["OldPine"]*5+["Juniper"]*(len(garden)-15)
    assign.shuffle(species)
    for p in trees:
        kind,x,y,z,scale,yaw=p
        if abs(x)<54 and -435<z<-340:
            kind=species.pop()
        if not pools.get(kind):
            bag=list(range(5))
            assign.shuffle(bag)
            if bag[-1]==previous.get(kind):
                bag[0],bag[-1]=bag[-1],bag[0]
            pools[kind]=bag
        v=pools[kind].pop()
        previous[kind]=v
        p[0]=kind+str(v+1)
    # Frame the view from Kunningmen without reseeding the established garden.
    trees.extend([
        ["Juniper3",-4.31,.033,-348.7,.88,.20],
        ["OldPine2",4.38,.033,-351.3,.94,.45],
        ["OldPine3",-4.51,.02,-362.3,1.14,.07],
        ["Juniper2",4.49,.02,-368.1,1.09,.64],
    ])
    MATERIALS.append("mat_bj_scale_leaf")
    for kind in ("Cypress","Pine","Willow","Juniper","Arborvitae","OldPine"):
        for idx in range(5):
            name=kind+str(idx+1)
            records=[v[1:] for v in trees if v[0]==name]
            if not records: continue
            print("GROVE",name,len(records))
            if kind=="Willow":
                # Store the survey anchors only. Flexible branches and LODs live in tc_willows.js.
                obj=bpy.data.objects.new(name,None)
                bpy.context.collection.objects.link(obj)
            else:
                bm=bmesh.new()
                uv,col=legacy.setup_layers(bm)
                garden_tree(bm,uv,col,kind,idx)
                obj=legacy.ensure_obj(name,bm,MATERIALS)
            obj["placements"]=json.dumps(records,separators=(",",":"))
    saplings()
    # Bespoke Qinandian Ancient Leaning Lacebark Pines (古白皮松, matching pano_09c_qinandian.png!)
    # Split into single-material child meshes under parent anchors to guarantee pure vertex colors in Blender 5.2!
    import garden_craft
    MATERIALS.append("mat_bj_lacebark")
    LACE_IDX = len(MATERIALS) - 1
    for side, lname, px in ((-1, "LacebarkW", -4.85), (1, "LacebarkE", 4.85)):
        root_lb = bpy.data.objects.new(lname, None)
        bpy.context.collection.objects.link(root_lb)
        root_lb["placements"] = json.dumps([[px, 0.04, -390.65, 1.0, 0.0]], separators=(",", ":"))
        bm_lb = bmesh.new()
        uv_lb, col_lb = legacy.setup_layers(bm_lb)
        garden_craft.build_lacebark_pine(bm_lb, uv_lb, col_lb, legacy, side, LACE_IDX, NEEDLE)
        # Split bark & needles into separate single-material child objects
        for mat_idx, suffix in ((LACE_IDX, "_bark"), (NEEDLE, "_needles")):
            sub = bmesh.new()
            sub_uv, sub_col = legacy.setup_layers(sub)
            vmap = {}
            for f in bm_lb.faces:
                if f.material_index != mat_idx:
                    continue
                nvs = []
                for v in f.verts:
                    if v.index not in vmap:
                        vmap[v.index] = sub.verts.new(v.co)
                    nvs.append(vmap[v.index])
                try:
                    nf = sub.faces.new(nvs)
                    nf.smooth = f.smooth
                    for lo, ln in zip(f.loops, nf.loops):
                        ln[sub_uv].uv = lo[uv_lb].uv
                        ln[sub_col] = lo[col_lb]
                except ValueError:
                    pass
            m_obj = bpy.data.meshes.new(lname + suffix)
            sub.to_mesh(m_obj)
            sub.free()
            m_obj.materials.append(legacy.get_mat(MATERIALS[mat_idx]))
            c_obj = bpy.data.objects.new(lname + suffix, m_obj)
            bpy.context.collection.objects.link(c_obj)
            c_obj.parent = root_lb
        bm_lb.free()
    MATERIALS.pop()
    MATERIALS.pop()



def main():
    choices = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    for name, build in [
        ("fc_base_moat", ground),
        ("fc_inner_jingshan", inner),
        ("fc_walls_wumen", perimeter),
        ("fc_outer_court", outer),
        ("fc_south_zuzhe", south),
        ("fc_trees", plants),
    ]:
        if choices and name not in choices:
            continue
        legacy.reset_scene()
        build()
        export(name)


if __name__ == "__main__":
    main()


