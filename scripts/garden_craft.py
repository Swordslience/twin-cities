"""Round 15 Cinema-Grade Imperial Garden Craft Module (御花园中轴线电影级精雕).
Benchmarked 1:1 against official Palace Museum pano.dpm.org.cn real photographs:
  - 天一门 (Tianyi Gate) + 两侧黄绿琉璃团花照壁 + 钦安殿独立红墙围院
  - 鎏金独角铜獬豸 (Pair of Blender Voxel-Remeshed Organic Gilded Bronze Xiezhi + Black Iron/Bronze Railings)
  - 钦安殿绿琉璃檐前抱厦 + 鎏金火焰大宝顶 + 《钦安殿》满汉竖匾 + 双龙云纹丹陛 + 方形青铜焚帛炉
  - 堆秀山“瘦皱漏透”多孔暖黄太湖石假山 (Blender Voxel-Remeshed Perforated Limestone + Vertex AO) + 叠石山洞 + 御景亭精修
All coordinates in metres (Blender XYZ: +X East, +Y North, +Z Up).
"""
import math
import random
from math import atan2, cos, hypot, pi, sin, sqrt

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise


# =========================================================================
# 1. ORGANIC BLENDER SCULPT: GILDED BRONZE UNICORN XIEZHI (鎏金独角铜獬豸)
# =========================================================================
def _add_uv_sphere(bm, center, rx, ry, rz, rot=(0, 0, 0), segs=12, rings=8):
    mat = (
        Matrix.Translation(Vector(center))
        @ Matrix.Rotation(rot[2], 4, "Z")
        @ Matrix.Rotation(rot[1], 4, "Y")
        @ Matrix.Rotation(rot[0], 4, "X")
        @ Matrix.Diagonal((rx, ry, rz, 1.0))
    )
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0, matrix=mat)


def _add_taper_tube(bm, pts, radii, segs=10, cap=True):
    """Add an organic smoothly-tapered tube along a 3D polyline."""
    rings = []
    for i, (p, r) in enumerate(zip(pts, radii)):
        p = Vector(p)
        if i == 0:
            t = (Vector(pts[1]) - p).normalized()
        elif i == len(pts) - 1:
            t = (p - Vector(pts[i - 1])).normalized()
        else:
            t = (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((0, 1, 0))
        u = t.cross(up).normalized()
        v = t.cross(u).normalized()
        ring = []
        for k in range(segs):
            a = k * 2 * pi / segs
            ring.append(bm.verts.new(p + (u * cos(a) + v * sin(a)) * r))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(segs):
            kn = (k + 1) % segs
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    if cap and len(rings) >= 2:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])


def _finalize_sculpt_obj(name, bm, group, mat, smooth=True, voxel=0.026, smooth_iter=3, decimate=None,
                         color_fn=None, uv_scale=1.2):
    """Convert raw organic bmesh -> Voxel Remesh -> Smooth -> Decimate -> Vertex AO Color -> Parent to group."""
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    # Apply modifiers on evaluated depsgraph without relying on active view-layer selection
    if voxel and voxel > 0:
        rm = obj.modifiers.new("Remesh", "REMESH")
        rm.mode = "VOXEL"
        rm.voxel_size = voxel
        rm.adaptivity = voxel * 0.45
        rm.use_smooth_shade = smooth
    if smooth_iter and smooth_iter > 0:
        sm = obj.modifiers.new("Smooth", "SMOOTH")
        sm.factor = 0.48
        sm.iterations = smooth_iter
    if decimate and decimate < 0.99:
        dc = obj.modifiers.new("Decimate", "DECIMATE")
        dc.ratio = decimate

    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(depsgraph)
    eval_mesh = bpy.data.meshes.new_from_object(eval_obj)
    obj.modifiers.clear()
    old_mesh = obj.data
    obj.data = eval_mesh
    eval_mesh.name = name + "_mesh"
    bpy.data.meshes.remove(old_mesh)
    eval_mesh.validate(verbose=False, clean_customdata=False)
    eval_mesh.update()

    if smooth:
        eval_mesh.polygons.foreach_set("use_smooth", [True] * len(eval_mesh.polygons))

    # Compute seamless PER-POLYGON Box UVs (all corners of a face share one projection axis -> ZERO stretched seam bands!)
    uv_layer = eval_mesh.uv_layers.new(name="UVMap")
    verts = eval_mesh.vertices
    n_loops = len(eval_mesh.loops)
    uv_arr = np.empty(n_loops * 2, dtype=np.float32)

    n_verts = len(verts)
    vco = np.empty(n_verts * 3, dtype=np.float32)
    vno = np.empty(n_verts * 3, dtype=np.float32)
    verts.foreach_get("co", vco)
    verts.foreach_get("normal", vno)
    vco = vco.reshape((-1, 3))
    vno = vno.reshape((-1, 3))

    # Compute local geometric concavity/AO via neighbor offset (pure numpy via edges!)
    n_edges = len(eval_mesh.edges)
    ek = np.empty(n_edges * 2, dtype=np.int32)
    eval_mesh.edges.foreach_get("vertices", ek)
    ek = ek.reshape((-1, 2))
    nb_sum = np.zeros_like(vco)
    nb_cnt = np.zeros((n_verts, 1), dtype=np.float32)
    np.add.at(nb_sum, ek[:, 0], vco[ek[:, 1]])
    np.add.at(nb_sum, ek[:, 1], vco[ek[:, 0]])
    np.add.at(nb_cnt[:, 0], ek[:, 0], 1.0)
    np.add.at(nb_cnt[:, 0], ek[:, 1], 1.0)
    nb_avg = nb_sum / np.maximum(nb_cnt, 1.0)
    lap = np.sum((vco - nb_avg) * vno, axis=1)

    if color_fn is not None:
        vcol = color_fn(vco, vno, lap)
    else:
        crest = np.clip(0.50 + lap * 22.0, 0.0, 1.0)
        up = np.clip(vno[:, 2] * 0.5 + 0.5, 0.0, 1.0)
        lum = np.clip(0.28 + 0.52 * crest + 0.20 * up, 0.16, 1.0)
        vcol = np.stack([lum, lum * (0.84 + 0.10 * crest), lum * (0.58 + 0.16 * crest), np.ones_like(lum)], axis=1)

    loop_verts = np.empty(n_loops, dtype=np.int32)
    eval_mesh.loops.foreach_get("vertex_index", loop_verts)
    for poly in eval_mesh.polygons:
        pn = poly.normal
        ax, ay, az = abs(pn.x), abs(pn.y), abs(pn.z)
        if ax >= ay and ax >= az:
            for li in poly.loop_indices:
                co = vco[loop_verts[li]]
                uv_arr[li * 2] = co[1] * uv_scale
                uv_arr[li * 2 + 1] = co[2] * uv_scale
        elif ay >= az:
            for li in poly.loop_indices:
                co = vco[loop_verts[li]]
                uv_arr[li * 2] = co[0] * uv_scale
                uv_arr[li * 2 + 1] = co[2] * uv_scale
        else:
            for li in poly.loop_indices:
                co = vco[loop_verts[li]]
                uv_arr[li * 2] = co[0] * uv_scale
                uv_arr[li * 2 + 1] = co[1] * uv_scale
    uv_layer.data.foreach_set("uv", uv_arr)

    col_layer = eval_mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    col_layer.data.foreach_set("color", vcol[loop_verts].ravel())

    eval_mesh.materials.append(mat)
    obj.parent = group
    return obj


def build_xiezhi_pair(group, x_offset, y_pos, z_base, get_mat, face, box, bevel_box, lathe, beam, craft,
                      PLINTH, BRONZE, GILT, GOLD):
    """Build the iconic pair of Tianyi Gate Gilded Unicorn Xiezhi (天一门前鎏金独角铜獬豸)
    mounted on carved Hanbaiyu Sumeru pedestals enclosed by dark bronze/iron railings with gilt finials.
    """
    gilt_mat = get_mat("mat_bj_gilded_bronze")

    for side in (-1, 1):
        cx = side * x_offset
        cy = y_pos
        # 1. Carved Hanbaiyu Sumeru pedestal (matching pano_09_yuhuayuan.png!)
        craft.platform(cx, cy, z_base, 1.66, 2.38, 1.02)
        craft.course(cx, cy, z_base + 1.02, 1.72, 2.44, 0.11,
                     [(0, 0.02, 0.72), (0.35, 0.055, 0.94), (0.85, 0.055, 1.0), (1.0, 0.02, 0.88)])
        z_top = z_base + 1.13

        # 2. Dark bronze/iron guard railing surrounding pedestal (with gold top rail & gilded lotus post finials!)
        rx, ry = 1.32, 1.84
        rh = 1.06
        for sx in (-1, 1):
            for sy in (-1, 1):
                px, py = cx + sx * rx, cy + sy * ry
                # Stepped dark iron square corner post
                bevel_box(px, py, z_base, 0.145, 0.145, 0.16, BRONZE, bv=0.012, tone=0.22)
                bevel_box(px, py, z_base + 0.16, 0.115, 0.115, rh - 0.12, BRONZE, bv=0.010, tone=0.24)
                bevel_box(px, py, z_base + rh + 0.02, 0.145, 0.145, 0.055, BRONZE, bv=0.008, tone=0.28)
                # Gilded lotus bud finial on every post!
                lathe(px, py, z_base + rh + 0.075,
                      [(0.0, 0.058), (0.035, 0.074), (0.095, 0.068), (0.155, 0.042), (0.20, 0.010)],
                      GOLD, 12)
        # Four railing sides (horizontal dark iron bars + burnished brass/gold top handrail + vertical balusters)
        rail_runs = [
            ((cx - rx, cy - ry), (cx + rx, cy - ry), 9),
            ((cx - rx, cy + ry), (cx + rx, cy + ry), 9),
            ((cx - rx, cy - ry), (cx - rx, cy + ry), 13),
            ((cx + rx, cy - ry), (cx + rx, cy + ry), 13),
        ]
        for (ax, ay), (bx, by), n_bal in rail_runs:
            # Bottom iron bar, mid bar, top dark bar, plus gleaming brass top cap rail (exact match to photo!)
            for hz, rr, mat, tn in (
                (0.14, 0.032, BRONZE, 0.24),
                (0.84, 0.026, BRONZE, 0.26),
                (0.96, 0.030, BRONZE, 0.24),
                (1.015, 0.024, GOLD, 0.92),
            ):
                p0 = (ax, ay, z_base + hz)
                p1 = (bx, by, z_base + hz)
                beam(p0, p1, rr, mat, n=6)
            for k in range(1, n_bal):
                u = k / n_bal
                bxp = ax + (bx - ax) * u
                byp = ay + (by - ay) * u
                bevel_box(bxp, byp, z_base + 0.14, 0.034, 0.034, 0.82, BRONZE, bv=0.004, tone=0.23)

        # 3. Sculpted Organic Gilded Bronze Unicorn Xiezhi (local frame: +Y = South/Front towards viewer, then rotated!)
        bm = bmesh.new()
        # Cast bronze lotus-rimmed base plate
        _add_uv_sphere(bm, (0, -0.04, 0.06), 0.44, 0.80, 0.09, segs=16, rings=8)
        # Muscular crouched hindquarters & haunches (rear = -Y, front = +Y)
        _add_uv_sphere(bm, (0, -0.34, 0.42), 0.34, 0.44, 0.36, rot=(-0.22, 0, 0), segs=16, rings=10)
        # Arched powerful spine & tapered waist rising into proud broad chest
        _add_taper_tube(bm,
                        [(0, -0.44, 0.36), (0, -0.18, 0.56), (0, 0.10, 0.80), (0, 0.28, 1.02), (0, 0.36, 1.24)],
                        [0.31, 0.28, 0.34, 0.31, 0.23], segs=14)
        # Broad proud chest & shoulders
        _add_uv_sphere(bm, (0, 0.20, 0.84), 0.36, 0.34, 0.34, rot=(0.25, 0, 0), segs=16, rings=10)
        # Strong upright forelegs + elbows + curled flame shoulder tufts + 5-toed lion paws!
        for sx in (-1, 1):
            # Foreleg column
            _add_taper_tube(bm,
                            [(sx * 0.24, 0.20, 0.86), (sx * 0.26, 0.28, 0.54),
                             (sx * 0.25, 0.34, 0.22), (sx * 0.25, 0.44, 0.10)],
                            [0.145, 0.115, 0.095, 0.125], segs=10)
            # Muscular crouched hind thighs & paws
            _add_taper_tube(bm,
                            [(sx * 0.28, -0.34, 0.42), (sx * 0.31, -0.14, 0.24), (sx * 0.27, -0.02, 0.11)],
                            [0.18, 0.13, 0.115], segs=10)
            # Claws on front & rear paws
            for t in (-1, 0, 1):
                _add_uv_sphere(bm, (sx * 0.25 + t * 0.055, 0.54, 0.08), 0.042, 0.075, 0.048, segs=8, rings=6)
                _add_uv_sphere(bm, (sx * 0.27 + t * 0.045, 0.08, 0.08), 0.036, 0.062, 0.044, segs=8, rings=6)
            # Iconic swept flame/cloud tufts on shoulders & elbows
            _add_taper_tube(bm,
                            [(sx * 0.34, 0.14, 0.78), (sx * 0.38, -0.04, 0.82), (sx * 0.34, -0.22, 0.90)],
                            [0.085, 0.065, 0.025], segs=8)
            _add_taper_tube(bm,
                            [(sx * 0.31, 0.22, 0.52), (sx * 0.33, 0.06, 0.56), (sx * 0.28, -0.06, 0.62)],
                            [0.060, 0.045, 0.018], segs=8)

        # Majestic head turned slightly inward toward the central ceremonial way!
        head_yaw = -0.34 * side  # looks toward central axis!
        hy_c, hy_s = cos(head_yaw), sin(head_yaw)

        def hpt(lx, ly, lz):
            return (0.0 + lx * hy_c - ly * hy_s, 0.38 + lx * hy_s + ly * hy_c, 1.30 + lz)

        # Cranium & powerful squared jaw / roaring snout
        _add_uv_sphere(bm, hpt(0, 0.0, 0.04), 0.26, 0.28, 0.25, rot=(0.08, 0, head_yaw), segs=16, rings=10)
        _add_uv_sphere(bm, hpt(0, 0.22, -0.02), 0.18, 0.17, 0.13, rot=(0.05, 0, head_yaw), segs=12, rings=8)
        _add_uv_sphere(bm, hpt(0, 0.20, -0.14), 0.15, 0.16, 0.08, rot=(-0.15, 0, head_yaw), segs=12, rings=8)
        # Wide flaring nose ridge & heavy brow arches + bulging eyes + ears
        _add_uv_sphere(bm, hpt(0, 0.32, 0.03), 0.095, 0.075, 0.065, rot=(0, 0, head_yaw), segs=10, rings=6)
        for sx in (-1, 1):
            _add_uv_sphere(bm, hpt(sx * 0.13, 0.16, 0.12), 0.075, 0.068, 0.055, rot=(0, 0, head_yaw), segs=10, rings=6)
            _add_uv_sphere(bm, hpt(sx * 0.14, 0.19, 0.06), 0.048, 0.048, 0.045, segs=10, rings=6)
            _add_uv_sphere(bm, hpt(sx * 0.22, -0.04, 0.16), 0.062, 0.085, 0.095, rot=(0.2, sx * 0.4, head_yaw), segs=8, rings=6)
            # Beard / chin curls
            _add_uv_sphere(bm, hpt(sx * 0.08, 0.22, -0.22), 0.052, 0.055, 0.065, segs=8, rings=6)

        # SIGNATURE SINGLE CURVED UNICORN HORN (独角 — bold, segmented, sweeping gracefully backward!)
        horn_pts = [
            hpt(0.0, 0.08, 0.20),
            hpt(0.0, 0.00, 0.42),
            hpt(0.0, -0.15, 0.59),
            hpt(0.0, -0.30, 0.69),
        ]
        _add_taper_tube(bm, horn_pts, [0.088, 0.068, 0.044, 0.015], segs=12)

        # Sculpted spiral mane curls cascading across neck, nape, and cheeks
        for ring_i, (dz, rad_m, n_curls, sz) in enumerate([
            (0.14, 0.25, 10, 0.072),
            (0.00, 0.31, 12, 0.078),
            (-0.16, 0.34, 13, 0.082),
            (-0.32, 0.36, 11, 0.078),
        ]):
            for k in range(n_curls):
                ang = (k + 0.5 * (ring_i % 2)) * (2 * pi / n_curls)
                if cos(ang) > 0.48 and dz > -0.12:
                    continue
                lx = sin(ang) * rad_m
                ly = cos(ang) * rad_m * 0.92 - 0.06
                _add_uv_sphere(bm, hpt(lx, ly, dz), sz, sz * 0.92, sz * 0.88, segs=8, rings=6)

        # High-sweeping ornate curly tail rising behind the haunches!
        tail_pts = [
            (0.0, -0.58, 0.32),
            (0.0, -0.74, 0.52),
            (0.0, -0.72, 0.82),
            (0.0, -0.56, 1.08),
            (0.0, -0.44, 1.24),
        ]
        _add_taper_tube(bm, tail_pts, [0.095, 0.088, 0.098, 0.110, 0.058], segs=10)
        for sx in (-1, 1):
            _add_taper_tube(bm,
                            [(0.0, -0.68, 0.78), (sx * 0.16, -0.64, 0.96), (sx * 0.25, -0.52, 1.12)],
                            [0.066, 0.058, 0.026], segs=8)

        # Chest collar & ornamental bell tassel
        _add_uv_sphere(bm, (0.0, 0.52, 0.86), 0.105, 0.085, 0.115, segs=10, rings=8)

        # Scale statue 1.10x for commanding imperial presence & face South angled inward toward central axis
        yaw = pi - side * 0.24
        xform = Matrix.Translation(Vector((cx, cy, z_top))) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Diagonal((1.08, 1.08, 1.10, 1.0))
        bmesh.ops.transform(bm, matrix=xform, verts=bm.verts)

        def xiezhi_patina(vco, vno, lap):
            # Deep museum antique dark-bronze crevices vs gleaming rubbed-gold crests (exact match to pano_09_yuhuayuan.png!)
            crest = np.clip(0.45 + lap * 30.0, 0.0, 1.0)
            up = np.clip(vno[:, 2] * 0.5 + 0.5, 0.0, 1.0)
            h_norm = np.clip((vco[:, 2] - z_top) / 1.90, 0.0, 1.0)
            rub = np.clip(crest * 0.75 + up * 0.25, 0.0, 1.0)
            rub = rub * rub * (3.0 - 2.0 * rub)
            # Dark weathered bronze recesses (0.14, 0.12, 0.08) -> burnished antique gilt highs (0.98, 0.86, 0.52)
            r = np.clip(0.16 + 0.80 * rub + 0.06 * h_norm, 0.12, 0.98)
            g = np.clip(0.14 + 0.68 * rub + 0.04 * h_norm, 0.10, 0.88)
            b = np.clip(0.10 + 0.36 * rub, 0.07, 0.58)
            return np.stack([r, g, b, np.ones_like(r)], axis=1)

        _finalize_sculpt_obj(
            f"Tianyi_Xiezhi_{'E' if side > 0 else 'W'}",
            bm, group, gilt_mat, smooth=True, voxel=0.022, smooth_iter=2, decimate=0.46,
            color_fn=xiezhi_patina, uv_scale=1.6,
        )


# =========================================================================
# 2. SQUARE BRONZE RITUAL PAPER BURNERS (钦安殿阶前方形青铜焚帛炉)
# =========================================================================
def build_bronze_burners(face, box, bevel_box, lathe, beam, craft,
                         x_offset, y_pos, z_base, PLINTH, BRONZE, GILT, GOLD):
    """Build the iconic pair of heavy square weathered-bronze ritual burners flanking Qinandian's staircase."""
    for s in (-1, 1):
        cx, cy = s * x_offset, y_pos
        # Carved Hanbaiyu Sumeru base pedestal
        craft.platform(cx, cy, z_base, 1.78, 1.78, 0.42)
        craft.course(cx, cy, z_base + 0.42, 1.84, 1.84, 0.09,
                     [(0, 0.015, 0.74), (0.5, 0.045, 0.95), (1.0, 0.015, 0.86)])
        zb = z_base + 0.51

        # Four sculpted beast-head scrolled bronze corner feet
        for fx in (-1, 1):
            for fy in (-1, 1):
                px, py = cx + fx * 0.52, cy + fy * 0.52
                lathe(px, py, zb,
                      [(0.0, 0.145), (0.06, 0.135), (0.14, 0.105), (0.24, 0.155), (0.34, 0.130)],
                      BRONZE, 10)
                # Beast knee boss
                bevel_box(px + fx * 0.05, py + fy * 0.05, zb + 0.16, 0.14, 0.14, 0.14, BRONZE, bv=0.025, tone=0.72)

        # Heavy square bronze belly box with recessed fretwork panels & ring handles (warm antique oxidized bronze!)
        z_body = zb + 0.30
        bh = 0.86
        bevel_box(cx, cy, z_body, 1.24, 1.24, 0.11, BRONZE, bv=0.018, tone=0.82)
        bevel_box(cx, cy, z_body + 0.10, 1.14, 1.14, bh - 0.18, BRONZE, bv=0.016, tone=0.76)
        bevel_box(cx, cy, z_body + bh - 0.09, 1.28, 1.28, 0.11, BRONZE, bv=0.018, tone=0.86)
        # Raised corner vertical moldings & side relief frames on all 4 faces
        for fx in (-1, 1):
            for fy in (-1, 1):
                bevel_box(cx + fx * 0.57, cy + fy * 0.57, z_body + 0.09, 0.09, 0.09, bh - 0.18, BRONZE, bv=0.012, tone=0.92)
        for side_ang in range(4):
            ang = side_ang * pi / 2
            dx, dy = sin(ang), -cos(ang)
            tx, ty = cos(ang), sin(ang)
            # Outer framed border strips
            for h_off in (0.20, 0.66):
                box(cx + dx * 0.58, cy + dy * 0.58, z_body + h_off,
                    0.82 if side_ang % 2 == 0 else 0.04,
                    0.04 if side_ang % 2 == 0 else 0.82, 0.045, BRONZE, tone=0.94)
            # Pair of hanging bronze ring pulls on front & back faces
            for u in (-0.22, 0.22):
                px = cx + dx * 0.595 + tx * u
                py = cy + dy * 0.595 + ty * u
                lathe(px, py, z_body + 0.44, [(0, 0.048), (0.04, 0.036)], BRONZE, 10)
        # Signature projecting curved bronze handles (ears) on East & West sides!
        for ex in (-1, 1):
            for dz0, dz1, dx0, dx1 in (
                (0.24, 0.44, 0.56, 0.78),
                (0.44, 0.66, 0.78, 0.74),
                (0.66, 0.76, 0.74, 0.56),
            ):
                beam((cx + ex * dx0, cy, z_body + dz0), (cx + ex * dx1, cy, z_body + dz1), 0.068, BRONZE, n=8)
            bevel_box(cx + ex * 0.75, cy, z_body + 0.36, 0.11, 0.22, 0.28, BRONZE, bv=0.018, tone=0.88)

        # Tiered 2-story hipped pagoda bronze lid (matching pano_09c_qinandian.png!)
        z_lid = z_body + bh + 0.01
        bevel_box(cx, cy, z_lid, 1.48, 1.48, 0.075, BRONZE, bv=0.015, tone=0.84)
        for k in range(4):
            a0, a1 = (k - 0.5) * pi / 2 + pi / 4, (k + 0.5) * pi / 2 + pi / 4
            p0 = (cx + 0.76 * cos(a0), cy + 0.76 * sin(a0), z_lid + 0.06)
            p1 = (cx + 0.76 * cos(a1), cy + 0.76 * sin(a1), z_lid + 0.06)
            q1 = (cx + 0.48 * cos(a1), cy + 0.48 * sin(a1), z_lid + 0.34)
            q0 = (cx + 0.48 * cos(a0), cy + 0.48 * sin(a0), z_lid + 0.34)
            face([p0, p1, q1, q0], BRONZE, tone=0.82)
            beam(p0, q0, 0.032, BRONZE, n=6)
        z_neck = z_lid + 0.33
        box(cx, cy, z_neck, 0.82, 0.82, 0.22, BRONZE, tone=0.28)
        for sx in (-1, 1):
            for k in range(-2, 3):
                bevel_box(cx + k * 0.18, cy + sx * 0.44, z_neck, 0.055, 0.05, 0.23, BRONZE, bv=0.006, tone=0.86)
                bevel_box(cx + sx * 0.44, cy + k * 0.18, z_neck, 0.05, 0.055, 0.23, BRONZE, bv=0.006, tone=0.86)
        z_top = z_neck + 0.22
        bevel_box(cx, cy, z_top, 1.30, 1.30, 0.065, BRONZE, bv=0.014, tone=0.86)
        apex = (cx, cy, z_top + 0.44)
        for k in range(4):
            a0, a1 = (k - 0.5) * pi / 2 + pi / 4, (k + 0.5) * pi / 2 + pi / 4
            p0 = (cx + 0.67 * cos(a0), cy + 0.67 * sin(a0), z_top + 0.055)
            p1 = (cx + 0.67 * cos(a1), cy + 0.67 * sin(a1), z_top + 0.055)
            face([p0, p1, apex], BRONZE, tone=0.84)
            beam(p0, apex, 0.030, BRONZE, n=6)
        lathe(cx, cy, z_top + 0.40,
              [(0.0, 0.14), (0.05, 0.175), (0.11, 0.165), (0.16, 0.105), (0.19, 0.02)],
              BRONZE, 14)

        # Low dark iron perimeter guard rail on north/outer sides
        rr = 1.08
        for sx in (-1, 1):
            for sy in (-1, 1):
                bevel_box(cx + sx * rr, cy + sy * rr, z_base, 0.055, 0.055, 0.72, BRONZE, bv=0.006, tone=0.20)
        for (ax, ay), (bx, by) in [
            ((cx - rr, cy - rr), (cx + rr, cy - rr)),
            ((cx - rr, cy + rr), (cx + rr, cy + rr)),
            ((cx - rr, cy - rr), (cx - rr, cy + rr)),
            ((cx + rr, cy - rr), (cx + rr, cy + rr)),
        ]:
            beam((ax, ay, z_base + 0.68), (bx, by, z_base + 0.68), 0.022, BRONZE, n=6)
            beam((ax, ay, z_base + 0.14), (bx, by, z_base + 0.14), 0.020, BRONZE, n=6)


# =========================================================================
# 3. TIANYI GATE, GLAZED WING SCREENS & QINANDIAN RED ENCLOSURE WALL
# =========================================================================
def build_tianyi_and_enclosure(
    face, box, bevel_box, lathe, beam, panel, roof, gate_leaf, railing, craft,
    WALL, BRICK, PLINTH, PALE, PAVE, TILE, RIB, TILECAP, LIULI, EMERALD,
    LACQUER, VERMILION, GILT, GOLD, BRONZE, PAINT, WOOD, TYSIGN, HUMUS, LEAF,
):
    """Build Tianyi Gate (天一门), its glazed rosette flank screens, and Qinandian's enclosed red courtyard."""
    from palace_glaze import GlazedWall, MOSS, JADE, AMBER, HONEY, OCHRE, FIR, BROWN, _kiln_tint

    yg = 378.5  # Center Y of Tianyi Gate & South Enclosure Wall (clear of Kunningmen trees at y<=368.1!)

    # 3A. Ceremonial Approach Walkway from Kunningmen to Tianyi Gate (横排青条石御道 + 汉白玉镶边)
    # Matching pano_09_yuhuayuan.png: narrow central horizontal stone runner + flanking white marble strips
    for i in range(62):
        yi = 342.4 + i * 0.50
        tn = 0.72 + 0.08 * sin(i * 2.13) + 0.05 * cos(i * 5.7)
        bevel_box(0, yi, 0.006, 1.56, 0.484, 0.026, PLINTH, bv=0.004, tone=tn)
    for s in (-1, 1):
        bevel_box(s * 0.90, 357.9, 0.008, 0.22, 31.2, 0.028, PALE, bv=0.004, tone=0.92)
        bevel_box(s * 2.75, 357.9, 0.008, 0.26, 31.2, 0.028, PALE, bv=0.004, tone=0.94)

    # 3B. Tianyi Gate Marble Platform, 6-Step Approach & Flanking Low Balustrades (matching photo!)
    z_gate = 0.72
    craft.platform(0, yg - 0.15, 0, 8.2, 5.4, z_gate)
    # South 6-step ceremonial stairs (y = 373.45 -> 375.65) & North steps into Qinandian court (y = 381.15 -> 383.15)
    craft.stair(0, yg - 5.10, 0, z_gate, 4.10, 2.25, 1, True, railing)
    craft.stair(0, yg + 2.55, 0, z_gate, 4.10, 2.00, -1, False, railing)
    # Short carved Hanbaiyu balustrades flanking the front of Tianyi Gate on its terrace (exact match to photo!)
    for s in (-1, 1):
        craft.railing((s * 2.05, yg - 2.65, z_gate), (s * 4.02, yg - 2.65, z_gate), 1.30, 0.92, set())
        craft.railing((s * 4.02, yg - 2.65, z_gate), (s * 4.02, yg - 1.55, z_gate), 1.10, 0.92, set())

    # 3C. Ashlar Grey-White Stone Arched Gatehouse (灰砖白石券门墩, w=7.4m, d=3.1m, z=0.72..5.82m)
    gw, gd, gh = 7.40, 3.10, 5.10
    arch_w = 3.04
    arch_r = arch_w * 0.5
    spring_z = z_gate + 1.98
    top_z = z_gate + gh

    # Left & right ashlar stone piers with subtle staggered coursed stonework (no flat plastic box!)
    pier_w = (gw - arch_w) * 0.5  # 2.18m each side
    for s in (-1, 1):
        px = s * (arch_r + pier_w * 0.5)
        # Solid inner core so zero light leaks
        box(px, yg, z_gate, pier_w - 0.02, gd - 0.06, gh, PLINTH, tone=0.76)
        # Coursed ashlar masonry facing blocks on South & North facades (14 courses)
        n_courses = 14
        ch = gh / n_courses
        for c_i in range(n_courses):
            zc = z_gate + c_i * ch
            for f_side in (-1, 1):
                fy = yg + f_side * (gd * 0.5 - 0.04)
                n_blk = 3 if c_i % 2 == 0 else 2
                bw = pier_w / n_blk
                for bi in range(n_blk):
                    bx = s * (arch_r + (bi + 0.5) * bw)
                    tn = 0.78 + 0.07 * sin(c_i * 3.7 + bi * 5.3 + s) + 0.04 * cos(c_i * 1.9)
                    bevel_box(bx, fy, zc, bw - 0.012, 0.11, ch - 0.010, PLINTH, bv=0.008, tone=tn)
        # Base molding & molded stone impost cornice
        bevel_box(px, yg, z_gate, pier_w + 0.08, gd + 0.14, 0.24, PLINTH, bv=0.014, tone=0.72)

    # Semicircular vaulted arch spandrels, 24 sculpted voussoirs, and deep vaulted stone intrados!
    n_arch = 24
    for k in range(n_arch):
        a0 = pi * (1.0 - k / n_arch)
        a1 = pi * (1.0 - (k + 1) / n_arch)
        for f_side in (-1, 1):
            fy = yg + f_side * (gd * 0.5)
            p0 = (arch_r * cos(a0), fy, spring_z + arch_r * sin(a0))
            p1 = (arch_r * cos(a1), fy, spring_z + arch_r * sin(a1))
            q1 = (arch_r * cos(a1), fy, top_z)
            q0 = (arch_r * cos(a0), fy, top_z)
            face([p0, p1, q1, q0][::-f_side], PLINTH, tone=0.80)
            # Projecting sculpted bevelled arch voussoir ring stones (24 wedges!)
            r_out = arch_r + 0.24
            fy_v = fy + f_side * 0.032
            v0 = (arch_r * cos(a0), fy_v, spring_z + arch_r * sin(a0))
            v1 = (arch_r * cos(a1), fy_v, spring_z + arch_r * sin(a1))
            v2 = (r_out * cos(a1), fy_v, spring_z + r_out * sin(a1))
            v3 = (r_out * cos(a0), fy_v, spring_z + r_out * sin(a0))
            tn_v = 0.76 + 0.05 * (k % 3)
            face([v0, v1, v2, v3][::-f_side], PLINTH, tone=tn_v)
            # Outer rim lip of voussoir
            face([v3, v2, (v2[0], fy, v2[2]), (v3[0], fy, v3[2])][::-f_side], PLINTH, tone=0.66)
        # Vaulted stone ceiling intrados
        i0 = (arch_r * cos(a0), yg - gd * 0.5, spring_z + arch_r * sin(a0))
        i1 = (arch_r * cos(a1), yg - gd * 0.5, spring_z + arch_r * sin(a1))
        i2 = (arch_r * cos(a1), yg + gd * 0.5, spring_z + arch_r * sin(a1))
        i3 = (arch_r * cos(a0), yg + gd * 0.5, spring_z + arch_r * sin(a0))
        face([i0, i3, i2, i1], PLINTH, tone=0.56)

    # Spandrel coursed ashlar bands above arch crown
    for c_i in range(4):
        zc = spring_z + arch_r + 0.16 + c_i * 0.34
        if zc + 0.34 > top_z:
            continue
        for f_side in (-1, 1):
            for bi in range(4):
                bx = (bi - 1.5) * (arch_w / 4)
                bevel_box(bx, yg + f_side * (gd * 0.5 - 0.03), zc, arch_w / 4 - 0.012, 0.09, 0.33,
                          PLINTH, bv=0.007, tone=0.80 + 0.05 * sin(c_i * 4 + bi))

    # Recessed Vermilion Studded Double Gate Leaves (OPENED 58° inward into court -> visible red studded leaves + clear axial vista!)
    # Wood threshold & frame inside portal
    bevel_box(0, yg + 0.10, z_gate, arch_w - 0.04, 0.28, 0.12, LACQUER, bv=0.01, tone=0.72)
    for s in (-1, 1):
        box(s * (arch_r - 0.08), yg + 0.10, z_gate, 0.16, 0.24, 2.02, LACQUER, tone=0.76)
        # Open leaf angled inside the vaulted gateway (visible glowing red studded doors framing Qinandian!)
        leaf_w = arch_r - 0.14
        leaf_h = 2.86
        hinge_x = s * (arch_r - 0.14)
        hinge_y = yg + 0.16
        # Place opened slightly inward along the side passage wall so central vista is 100% open & clean!
        gate_leaf(hinge_x - s * 0.08, hinge_y + leaf_w * 0.52, z_gate + 0.04, leaf_w, leaf_h, -s, axis=True, handle=-s)

    # 3D. Green & Amber Glazed Ceramic Architrave, Dougong Frieze & Yellow-Glazed Hip-Gable Roof!
    zg = GlazedWall(face, box, LIULI, 0, yg, 0)
    for idx, (zh, h, w_ext, d_ext, col) in enumerate([
        (top_z - 0.02, 0.13, 0.12, 0.16, OCHRE),
        (top_z + 0.11, 0.24, 0.22, 0.24, MOSS),
        (top_z + 0.35, 0.11, 0.34, 0.34, HONEY),
        (top_z + 0.46, 0.28, 0.44, 0.44, JADE),
        (top_z + 0.74, 0.12, 0.58, 0.58, AMBER),
    ]):
        zg.bevel_slab(0, zh, 0, gw + w_ext, h, gd + d_ext, _kiln_tint(col, idx * 4.3), 0.014)
    # Sculpted glazed ceramic dougong brackets under Tianyi Gate eaves (front & back!)
    for f_side in (-1, 1):
        for k in range(13):
            ux = (k - 6) * (gw / 12.2)
            zg.bevel_slab(ux, top_z + 0.44, f_side * (gd * 0.5 + 0.24), 0.14, 0.26, 0.16, _kiln_tint(AMBER, k * 2.1), 0.010)
            zg.bevel_slab(ux, top_z + 0.15, f_side * (gd * 0.5 + 0.13), 0.26, 0.16, 0.08, _kiln_tint(HONEY, k * 3.1), 0.008)

    # Iconic Bilingual Manchu-Chinese Vertical Plaque 《天一门》 mounted dead-center under the glazed architrave!
    bevel_box(0, yg - gd * 0.5 - 0.16, top_z - 0.46, 1.06, 0.16, 1.38, LACQUER, bv=0.018, tone=0.88)
    bevel_box(0, yg - gd * 0.5 - 0.18, top_z - 0.49, 1.12, 0.10, 1.44, GOLD, bv=0.014, tone=0.92)
    panel(0, yg - gd * 0.5 - 0.248, top_z - 0.43, 0.98, 1.30, TYSIGN, -1)

    # Yellow-glazed single-eave hip-gable roof (detail=2: fine tile ribs, circular drip tiles, ridge beasts & chiwen!)
    roof(0, yg, top_z + 0.86, gw + 2.35, gd + 2.15, 2.75, kind="gable", detail=2, mat=TILE)

    # 3E. Flanking Glazed Rosette Wing Screens (天一门左右黄绿琉璃大团花照壁, exact match to pano_09_yuhuayuan.png!)
    for s in (-1, 1):
        sx = s * 5.82  # Joins gate pier at |x|=3.70, extends to |x|=7.94
        sw = 4.24
        gw_wing = GlazedWall(face, box, LIULI, sx, yg, 0)
        # Stepped glazed xumi base + crimson plaster panel + ornate glazed borders + big floral rosette!
        gw_wing.wall_panel(0, 0.02, 0, sw, 3.68, 0.88, WALL, c=(0.98, 0.92, 0.85), uv_off=s * 0.37)
        for idx, (zh, hh, wd, col) in enumerate([
            (0.00, 0.14, 1.24, BROWN), (0.14, 0.16, 1.18, OCHRE), (0.30, 0.34, 1.06, MOSS),
            (0.64, 0.14, 1.16, AMBER), (0.78, 0.10, 1.04, HONEY),
            (3.42, 0.12, 1.06, AMBER), (3.54, 0.22, 1.16, MOSS), (3.76, 0.14, 1.32, HONEY),
        ]):
            gw_wing.bevel_slab(0, zh, 0, sw + 0.08, hh, wd, _kiln_tint(col, idx * 2.7 + s), 0.014)
        # Side frame borders & glazed floral medallion (rosette) on front face!
        for j in (-1, 1):
            gw_wing.bevel_slab(j * (sw * 0.5 - 0.12), 0.88, 0, 0.22, 2.54, 1.00, OCHRE, 0.012)
        gw_wing.rosette(0, 2.16, 0.445, 0.96, aspect=0.86)
        # Miniature yellow-glazed barrel-tile gable roof over each wing screen!
        roof(sx, yg, 3.90, sw + 0.95, 1.78, 0.96, kind="gable", detail=1, mat=TILE)

    # 3F. Qinandian Independent Enclosed Red Courtyard Wall (钦安殿独立红墙围院!)
    # Runs: South (|x|=7.94..18.2 at y=378.5), East/West (x=±18.2, y=378.5..419.5), North (y=419.5, |x|=1.7..18.2)
    def imperial_courtyard_wall(x0, y0, x1, y1, wall_h=3.15):
        length = hypot(x1 - x0, y1 - y0)
        if length < 0.2:
            return
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        ang = atan2(y1 - y0, x1 - x0)
        gw_c = GlazedWall(face, box, LIULI, mx, my, ang)
        # Blue-brick dado + Hanbaiyu string course + matte crimson stucco wall
        gw_c.bevel_slab(0, 0.0, 0, length + 0.06, 0.58, 0.86, 0.86, 0.014, mat=BRICK)
        gw_c.bevel_slab(0, 0.58, 0, length + 0.10, 0.09, 0.92, 0.80, 0.012, mat=PLINTH)
        gw_c.wall_panel(0, 0.67, 0, length, wall_h - 0.67, 0.76, WALL, c=(0.975, 0.925, 0.86), uv_off=(mx + my) * 0.04)
        # Yellow-glazed cornice & double-slope barrel-tile coping roof
        gw_c.bevel_slab(0, wall_h, 0, length + 0.08, 0.11, 0.96, OCHRE, 0.012)
        gw_c.bevel_slab(0, wall_h + 0.11, 0, length + 0.12, 0.10, 1.08, AMBER, 0.012)
        n_t = max(6, round(length / 0.28))
        pitch = length / n_t
        for side_s in (-1, 1):
            p0 = gw_c.point(-length * 0.5, wall_h + 0.20, side_s * 0.68)
            p1 = gw_c.point(length * 0.5, wall_h + 0.20, side_s * 0.68)
            p2 = gw_c.point(length * 0.5, wall_h + 0.56, side_s * 0.08)
            p3 = gw_c.point(-length * 0.5, wall_h + 0.56, side_s * 0.08)
            pts = [p0, p1, p2, p3] if side_s > 0 else [p3, p2, p1, p0]
            face(pts, TILE, tone=0.93)
            for k in range(n_t):
                u = (k + 0.5 - n_t * 0.5) * pitch
                beam(gw_c.point(u, wall_h + 0.24, side_s * 0.68),
                     gw_c.point(u, wall_h + 0.59, side_s * 0.08), 0.044, TILE, n=5)
        gw_c.bevel_slab(0, wall_h + 0.54, 0, length + 0.10, 0.14, 0.22, AMBER, 0.014)
        gw_c.bevel_slab(0, wall_h + 0.66, 0, length + 0.12, 0.08, 0.16, HONEY, 0.010)

    ex = 18.2
    yn = 419.5
    for s in (-1, 1):
        # South courtyard wall wings
        imperial_courtyard_wall(s * 7.90, yg, s * ex, yg)
        # Corner pilasters
        bevel_box(s * ex, yg, 0, 1.02, 1.02, 3.30, WALL, bv=0.016, tone=0.95)
        bevel_box(s * ex, yn, 0, 1.02, 1.02, 3.30, WALL, bv=0.016, tone=0.95)
        # East & West courtyard walls
        imperial_courtyard_wall(s * ex, yg, s * ex, yn)
        # North courtyard wall with centered rear passage opening (for Shenwumen / Shunzhenmen sightline)
        imperial_courtyard_wall(s * 2.2, yn, s * ex, yn)

        # Exterior low marble balustrade & neatly trimmed evergreen boxwood hedge outside South wall (pano_09_yuhuayuan.png!)
        craft.railing((s * 8.2, yg - 2.65, 0), (s * ex, yg - 2.65, 0), 1.68, 0.88, set())
        # Raised stone planter curb + lush evergreen boxwood hedge (solid core + organic foliage surface, visible above marble rail!)
        bevel_box(s * 13.1, yg - 1.35, 0, 9.6, 1.55, 0.24, PLINTH, bv=0.014, tone=0.80)
        box(s * 13.1, yg - 1.35, 0.20, 9.3, 1.25, 0.10, HUMUS, tone=0.72)
        h_rng = random.Random(5100 + s * 37)
        for k in range(18):
            hx = s * (8.55 + k * 0.52)
            for row in (-0.28, 0.24):
                hy = yg - 1.35 + row
                hh = h_rng.uniform(0.84, 1.04)
                w_b = h_rng.uniform(0.56, 0.70)
                d_b = h_rng.uniform(0.54, 0.66)
                tn = (h_rng.uniform(0.42, 0.58), h_rng.uniform(0.68, 0.86), h_rng.uniform(0.28, 0.40))
                # Use opaque GRASS/shrub material (LEAF has alphaTest cutout!) so boxwood hedge reads lush & full!
                bevel_box(hx, hy, 0.26, w_b, d_b, hh, HUMUS if False else 27, bv=0.16, tone=tn)
        # Decorative carved marble basin pedestal on outer flank (seen on both sides of photo!)
        px = s * 14.2
        craft.platform(px, yg - 3.65, 0, 1.45, 1.15, 0.85)
        bevel_box(px, yg - 3.65, 0.85, 1.32, 1.02, 0.34, PLINTH, bv=0.025, tone=0.82)

    # Interior flagstone paving inside Qinandian courtyard (clean stone court!)
    box(0, 399.0, 0.012, ex * 2 - 0.8, yn - yg - 0.8, 0.032, PAVE, tone=0.84)
    # Central stone runner connecting Tianyi Gate north steps -> Qinandian Danbi staircase
    for i in range(16):
        yi = 382.6 + i * 0.40
        bevel_box(0, yi, 0.034, 2.90, 0.386, 0.024, PALE, bv=0.004, tone=0.84 + 0.05 * sin(i * 1.9))


# =========================================================================
# 4. QINANDIAN ENHANCEMENTS (绿琉璃檐前抱厦 + 火焰大宝顶 + 双龙丹陛 + 钦安殿竖匾)
# =========================================================================
def build_qinandian_enhancements(
    face, box, bevel_box, lathe, beam, panel, craft, railing,
    PLINTH, PALE, BAND, DRAGON, TILE, RIB, TILECAP, EMERALD, LIULI,
    LACQUER, VERMILION, GILT, GOLD, PAINT, HALL_PAINT, WOOD, QASIGN,
):
    """Upgrade Qinandian with its signature emerald-glazed front porch (绿琉璃前抱厦),
    gilded flaming jewel finial (鎏金火焰大宝顶), bilingual plaque, and twin-dragon Danbi ramp
    with scrolled wave cheek balustrades (matching pano_09c_qinandian.png 1:1!).
    """
    from palace_glaze import GlazedWall, TEAL, JADE, AMBER, HONEY, OCHRE, _kiln_tint

    z_deck = 1.25
    # 4A. Twin-Dragon Danbi Ramp & 3-Wave Scrolled Cheek Balustrades (y = 388.4 -> 393.0, z = 0 -> 1.25m)
    y_bot, y_top = 388.40, 393.00
    run = y_top - y_bot  # 4.60m
    danbi_w = 2.48
    step_w = 1.92
    # Left & Right finely stepped stone stairs (each 8 steps)
    for s in (-1, 1):
        sx = s * (danbi_w * 0.5 + step_w * 0.5)
        craft.stair(sx, y_bot, 0, z_deck, step_w, run, 1, False, railing)
        # Molded marble cheek curbs flanking the central Danbi ramp
        beam((s * (danbi_w * 0.5 + 0.06), y_bot, 0.10),
             (s * (danbi_w * 0.5 + 0.06), y_top, z_deck + 0.04), 0.095, PLINTH, n=10)
    # Solid stone bed underneath central Danbi carving
    face([
        (-danbi_w * 0.5, y_bot, 0.0), (danbi_w * 0.5, y_bot, 0.0),
        (danbi_w * 0.5, y_top, 0.0), (-danbi_w * 0.5, y_top, 0.0)
    ], PLINTH)
    face([
        (-danbi_w * 0.5, y_bot, 0.0), (danbi_w * 0.5, y_bot, 0.0),
        (danbi_w * 0.5, y_bot, 0.14), (-danbi_w * 0.5, y_bot, 0.14)
    ], PLINTH, tone=0.82)
    # Carved Twin-Dragon Cloud Relief Slab (DRAGON material with deep normal-mapped cloud & dragon carving!)
    face([
        (-danbi_w * 0.5, y_bot + 0.02, 0.14),
        (danbi_w * 0.5, y_bot + 0.02, 0.14),
        (danbi_w * 0.5, y_top - 0.02, z_deck + 0.04),
        (-danbi_w * 0.5, y_top - 0.02, z_deck + 0.04),
    ], DRAGON, [(0.02, 0.02), (0.98, 0.02), (0.98, 0.98), (0.02, 0.98)], tone=0.92)

    # Signature 3-Wave Cloud-Scrolled Carved Marble Cheek Balustrades (pano_09c_qinandian.png!)
    outer_x = danbi_w * 0.5 + step_w + 0.14  # 3.30m each side
    for s in (-1, 1):
        ox = s * outer_x
        # Sloping stair balustrade with coiled-dragon posts
        craft.railing((ox, y_bot + 0.95, 0.25), (ox, y_top, z_deck), 1.65, 0.96, set())
        # Lower 3-lobe undulating cloud-scroll cheek stone extending forward to y_bot - 0.72!
        lobe_pts = []
        n_lobe = 24
        for k in range(n_lobe + 1):
            u = k / n_lobe  # 0 at front foot -> 1 at first post
            yy = (y_bot - 0.72) + u * 1.72
            # Smooth 3-tier stepped scroll silhouette rising from 0.24m -> 1.18m
            base_h = 0.20 + 0.92 * (u ** 0.78)
            wave = 0.095 * sin(u * 3.0 * pi) * (1.0 - 0.25 * u)
            lobe_pts.append((yy, max(0.18, base_h + wave)))
        thick = 0.14
        for k in range(n_lobe):
            y0, h0 = lobe_pts[k]
            y1, h1 = lobe_pts[k + 1]
            # Inner & outer carved stone faces
            for side_f in (-1, 1):
                xx = ox + side_f * thick
                face([(xx, y0, 0.0), (xx, y1, 0.0), (xx, y1, h1), (xx, y0, h0)][::side_f],
                     BAND if 0.12 < k / n_lobe < 0.88 else PLINTH, tone=0.88)
            # Molded top coping following the 3-wave scroll!
            face([
                (ox - thick - 0.03, y0, h0), (ox + thick + 0.03, y0, h0),
                (ox + thick + 0.03, y1, h1), (ox - thick - 0.03, y1, h1)
            ], PLINTH, tone=0.98)
            beam((ox, y0, h0 + 0.015), (ox, y1, h1 + 0.015), 0.155, PLINTH, n=8)
        # Front rounded foot cap
        face([
            (ox - thick, lobe_pts[0][0], 0.0), (ox + thick, lobe_pts[0][0], 0.0),
            (ox + thick, lobe_pts[0][0], lobe_pts[0][1]), (ox - thick, lobe_pts[0][0], lobe_pts[0][1])
        ], PLINTH, tone=0.84)

    # 4B. Signature Qinandian Emerald-Glazed Front Porch (钦安殿南向五间绿琉璃檐前抱厦!)
    # Projects South from Qinandian front colonnade (y_hall_front = 402 - 6.3 = 395.7) out to y_porch = 393.35!
    pw = 22.8  # Full 5-bay width matching Qinandian!
    py_front = 393.42
    py_back = 396.15
    py_mid = (py_front + py_back) * 0.5
    p_depth = py_back - py_front  # 2.73m
    col_h = 4.68
    z_eave = z_deck + col_h

    # 6 Vermilion Round Front Porch Columns on Carved Marble Drum Plinths (matching pano_09c_qinandian.png!)
    n_bays = 5
    for i in range(n_bays + 1):
        cx = (i - n_bays * 0.5) * (pw / n_bays)
        craft.pier(cx, py_front, z_deck, 0.25)
        lathe(cx, py_front, z_deck, [(0.30, 0.24), (0.45, 0.245), (col_h * 0.6, 0.232), (col_h, 0.218)], LACQUER, 24)
        # Painted timber tie beam running back to hall columns
        bevel_box(cx, py_mid, z_eave - 0.42, 0.30, p_depth, 0.36, PAINT, bv=0.010, tone=0.88)

    # Hexi polychrome architrave beams & ornate dougong brackets across all 5 bays
    bevel_box(0, py_front, z_eave - 0.52, pw + 0.45, 0.38, 0.48, PAINT, bv=0.012, tone=0.92)
    for k in range(n_bays):
        bx = (k + 0.5 - n_bays * 0.5) * (pw / n_bays)
        panel(bx, py_front - 0.205, z_eave - 0.50, pw / n_bays - 0.18, 0.44, HALL_PAINT, -1)
    craft.mount("brackets", 0, py_front, z_eave - 0.14, 0, pw, n_bays, 1.05, 0, 0)

    # ICONIC TURQUOISE/EMERALD GLAZED LONG EAVE FASCIA BOARD (翠绿琉璃剪边挑檐板 — Qinandian's #1 visual trademark!)
    # Runs boldly across the entire south front & returns along the East/West ends!
    bevel_box(0, py_front - 0.62, z_eave + 0.22, pw + 2.15, 0.32, 0.36, EMERALD, bv=0.016, tone=(0.14, 0.92, 0.72))
    bevel_box(0, py_front - 0.74, z_eave + 0.50, pw + 2.30, 0.18, 0.08, LIULI, bv=0.010, tone=TEAL)
    for s in (-1, 1):
        bevel_box(s * (pw * 0.5 + 0.98), py_mid - 0.25, z_eave + 0.22, 0.28, p_depth + 0.85, 0.36,
                  EMERALD, bv=0.016, tone=(0.14, 0.92, 0.72))
    # Dark wood porch ceiling deck
    box(0, py_mid - 0.15, z_eave + 0.16, pw + 1.8, p_depth + 0.5, 0.12, WOOD, tone=0.58)

    # Gentle Sloped Yellow-Glazed Barrel-Tile Porch Roof (with dense ribs & circular gold-yellow eave drip caps!)
    n_ribs = round((pw + 2.2) / 0.28)
    r_pitch = (pw + 2.2) / n_ribs
    y_e0, z_e0 = py_front - 0.82, z_eave + 0.56
    y_e1, z_e1 = py_back + 0.25, z_eave + 1.48
    # Main pan roof plane
    face([
        (-(pw + 2.2) * 0.5, y_e0, z_e0),
        ((pw + 2.2) * 0.5, y_e0, z_e0),
        ((pw + 2.2) * 0.5, y_e1, z_e1),
        (-(pw + 2.2) * 0.5, y_e1, z_e1),
    ], TILE, [(0, 0), ((pw + 2.2) * 0.35, 0), ((pw + 2.2) * 0.35, 1.8), (0, 1.8)], tone=0.96)
    for k in range(n_ribs):
        tx = (k + 0.5 - n_ribs * 0.5) * r_pitch
        beam((tx, y_e0, z_e0 + 0.05), (tx, y_e1, z_e1 + 0.05), 0.052, RIB, n=6)
        # Circular drip-end tile cap (瓦当) along the green eave board!
        beam((tx, y_e0 + 0.04, z_e0 + 0.03), (tx, y_e0 - 0.06, z_e0 + 0.01), 0.084, TILECAP, n=8)
    # End gable hips & upturned corner finials on porch roof
    for s in (-1, 1):
        ex = s * (pw + 2.2) * 0.5
        beam((ex, y_e0, z_e0 + 0.10), (ex, y_e1, z_e1 + 0.12), 0.12, TILE, n=6)
        lathe(ex, y_e0 - 0.04, z_e0 + 0.10, [(0, 0.10), (0.28, 0.08), (0.48, 0.02)], GOLD, 8)

    # Bilingual Manchu-Chinese Imperial Plaque 《钦安殿》 hung cleanly FORWARD of the porch dougong brackets (ZERO clipping!)
    bevel_box(0, py_front - 1.15, z_eave - 0.42, 1.30, 0.16, 1.68, LACQUER, bv=0.020, tone=0.88)
    bevel_box(0, py_front - 1.17, z_eave - 0.46, 1.38, 0.09, 1.76, GOLD, bv=0.016, tone=0.94)
    panel(0, py_front - 1.24, z_eave - 0.38, 1.22, 1.60, QASIGN, -1)

    # 4C. Qinandian Giant Gilded Multi-Tier Flaming Jewel Finial (鎏金火焰大宝顶, atop roof at z=14.85!)
    z_fin = 14.80
    # Carved square gilded Sumeru base on the truncated lu-roof deck
    bevel_box(0, 402.0, z_fin, 1.68, 1.68, 0.26, GOLD, bv=0.022, tone=0.88)
    bevel_box(0, 402.0, z_fin + 0.24, 1.32, 1.32, 0.30, GILT, bv=0.018, tone=0.82)
    bevel_box(0, 402.0, z_fin + 0.52, 1.56, 1.56, 0.20, GOLD, bv=0.020, tone=0.94)
    # Turned multi-tier lotus base, treasure vase, jewel orb, and flame spire!
    lathe(0, 402.0, z_fin + 0.70, [
        (0.00, 0.74), (0.14, 0.82), (0.28, 0.64), (0.40, 0.48),
        (0.56, 0.68), (0.78, 0.76), (1.02, 0.66), (1.18, 0.42),
        (1.30, 0.52), (1.48, 0.36), (1.66, 0.44), (1.88, 0.32),
        (2.12, 0.16), (2.36, 0.04),
    ], GOLD, 28)
    # Sculpted ring of 16 gilded lotus petals around the jewel waist!
    for k in range(16):
        a = k * 2 * pi / 16
        beam((0.76 * cos(a), 402.0 + 0.76 * sin(a), z_fin + 0.84),
             (0.62 * cos(a), 402.0 + 0.62 * sin(a), z_fin + 1.24), 0.085, GILT, 0.032, n=6)
    # Openwork gilded flame halo arching above the treasure vase (catches sunlight dramatically!)
    halo_pts = []
    for k in range(19):
        a = -pi * 0.45 + k * (pi * 0.90 / 18)
        r_h = 0.64 + 0.14 * sin(k * 1.4)
        halo_pts.append((r_h * sin(a), 402.0, z_fin + 1.84 + r_h * cos(a) * 1.15))
    for p0, p1 in zip(halo_pts, halo_pts[1:]):
        beam(p0, p1, 0.052, GOLD, n=6)


# =========================================================================
# 5. DUIXIUSHAN PERFORATED WARM-OCHRE TAIHU LIMESTONE ROCKERY (堆秀山彻底重塑)
# =========================================================================
def build_duixiushan_rockery(
    group, get_mat, face, box, bevel_box, lathe, beam, panel, plaque, garden_roof, craft, railing,
    ROCK, PLINTH, PALE, INSCRIPTION, LACQUER, VERMILION, DOOR, PAINT, EMERALD, TILE, GOLD, HALL_PAINT,
):
    """Replace the jagged dark coal-heap rockery with authentic Palace Museum Duixiushan:
    - Organic warm honey-ochre perforated Taihu limestone (瘦皱漏透) sculpted via Blender Voxel Remesh + 3D noise + true through-cavities + Vertex AO!
    - Natural stacked-boulder grotto opening (no modern cement culvert!) framing Qianlong's 《堆秀》 tablet + stone dragon water-spout!
    - Organic winding stone stairways seamlessly nestled into East & West rockery slopes!
    - Summit Yujingting Pavilion upgraded with PalaceCraft carved marble terrace/balustrades & interlocked rockery shoulders!
    """
    rock_mat = get_mat("mat_bj_taihu_rock")
    cx = 29.0
    rng = random.Random(15826)

    # 5A. Build Base Rockery Volume Using 130+ Organic Layered Boulders (leaving cave & E/W stairs clear!)
    bm = bmesh.new()

    def in_cave_corridor(x, y, z):
        # Natural grotto corridor centered at x=29, y=410.5..419.0, z=0..3.45m (irregular organic arch!)
        dx = abs(x - cx)
        if y < 419.0 and z < 3.55:
            # Arch envelope
            if z <= 1.95:
                return dx < 1.55
            else:
                dz = z - 1.95
                r_lim = sqrt(max(0.0, 1.55 * 1.55 - dz * dz))
                return dx < r_lim + 0.10
        return False

    def in_stair_corridor(x, y, z):
        # Winding East & West climbing paths up to summit terrace (z = 0 -> 10.1m)
        if z < 0.0 or z > 10.3:
            return False
        v = z / 10.1
        sy = 411.55 + 9.4 * v
        sx_off = 6.75 - 0.95 * v + sin(v * 3.8) * 0.55
        if abs(y - sy) < 1.55 and abs(abs(x - cx) - sx_off) < 1.15:
            return True
        return False

    # Core layered massif boulders (stacked organically from z=0 up to z=10.35 cradling Yujingting!)
    for tier in range(8):
        z0 = tier * 1.28
        span_x = 10.4 - tier * 0.72
        y_front = 411.6 + tier * 0.55
        y_back = 426.2 - tier * 0.22
        # Solid inner mountain mass (kept safely behind cave back wall y >= 418.4 when z < 4.0)
        if tier >= 3:
            _add_uv_sphere(bm, (cx, 420.2, z0 + 0.65), span_x * 0.78, 4.6 - tier * 0.16, 1.45, segs=12, rings=8)
        else:
            _add_uv_sphere(bm, (cx, 422.4, z0 + 0.65), 7.8, 3.2, 1.55, segs=12, rings=8)
        # Sculpted flanking Taihu crag clusters
        for s in (-1, 1):
            for j in range(14):
                rx_off = rng.uniform(0.5 if tier >= 3 else 2.25, span_x)
                bx = cx + s * rx_off
                by = rng.uniform(y_front, y_back)
                bz = z0 + rng.uniform(-0.25, 0.75)
                if in_cave_corridor(bx, by, bz) or in_stair_corridor(bx, by, bz):
                    continue
                rad_x = rng.uniform(0.88, 2.05)
                rad_y = rng.uniform(0.85, 1.95)
                rad_z = rng.uniform(0.95, 2.10)
                # Clamp below summit terrace deck except along outer rim peaks that cradle Yujingting!
                if bz + rad_z > 10.05 and abs(bx - cx) < 4.55 and 415.4 < by < 424.6:
                    rad_z = max(0.45, 9.85 - bz)
                rot = (rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), rng.uniform(0, pi))
                _add_uv_sphere(bm, (bx, by, bz), rad_x, rad_y, rad_z, rot=rot, segs=10, rings=7)

    # Natural Stacked-Boulder Grotto Arch framing the 《堆秀》 cave opening (replaces smooth concrete tunnel!)
    for k in range(13):
        ang = pi * (k / 12.0)  # 0 (East) -> pi (West)
        # Irregular natural stacked-stone arch ring
        r_arch = 1.88 + 0.16 * sin(k * 2.3)
        ax = cx + r_arch * cos(ang)
        az = 1.92 + r_arch * sin(ang) * 0.94
        ay = 411.55 + 0.25 * cos(k * 1.7)
        if az < 0.25:
            az = 0.45
        _add_uv_sphere(bm, (ax, ay, az),
                       rng.uniform(0.55, 0.85), rng.uniform(0.75, 1.15), rng.uniform(0.52, 0.78),
                       rot=(rng.uniform(-0.2, 0.2), ang - pi * 0.5, rng.uniform(-0.2, 0.2)), segs=10, rings=7)
    # Deep textured rock sidewalls lining the grotto interior
    for s in (-1, 1):
        for ky in range(6):
            yy = 412.2 + ky * 1.15
            for kz in range(3):
                zz = 0.55 + kz * 1.02
                _add_uv_sphere(bm, (cx + s * (1.88 + 0.14 * sin(ky + kz)), yy, zz),
                               0.68, 0.82, 0.72, segs=8, rings=6)
    # Natural overhanging Taihu stone brow cradling the 《堆秀》 stone tablet at z = 3.6..4.9
    for kx in range(9):
        bx = cx - 2.6 + kx * 0.65
        _add_uv_sphere(bm, (bx, 412.05 + rng.uniform(-0.22, 0.28), 4.55 + rng.uniform(-0.12, 0.38)),
                       rng.uniform(0.62, 0.95), rng.uniform(0.85, 1.25), rng.uniform(0.58, 0.92), segs=9, rings=6)

    # Sculptural protruding Taihu peaks along the West garden path (matching pano_09b_duixiushan.png!)
    for k in range(18):
        py = 411.8 + k * 0.78
        px = cx - rng.uniform(7.2, 9.8)
        pz = rng.uniform(0.4, 3.8)
        if in_stair_corridor(px, py, pz):
            continue
        _add_uv_sphere(bm, (px, py, pz),
                       rng.uniform(0.85, 1.55), rng.uniform(0.75, 1.35), rng.uniform(0.90, 1.75),
                       rot=(rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(0, pi)), segs=10, rings=7)

    # Cradle boulders hugging the base of the Yujingting summit terrace (z = 9.2..10.45) so pavilion sits organically!
    for k in range(24):
        ang = k * 2 * pi / 24
        bx = cx + 5.25 * cos(ang) + rng.uniform(-0.35, 0.35)
        by = 420.0 + 5.25 * sin(ang) + rng.uniform(-0.35, 0.35)
        _add_uv_sphere(bm, (bx, by, 9.45 + rng.uniform(-0.3, 0.35)),
                       rng.uniform(0.85, 1.45), rng.uniform(0.85, 1.45), rng.uniform(0.65, 1.08), segs=9, rings=6)

    # 5B. Apply Blender Voxel Remesh (0.128m fine karst resolution!) -> Sharp Stratified Taihu Limestone Erosion & Cavities!
    mesh = bpy.data.meshes.new("Duixiushan_Taihu_Raw")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Duixiushan_Taihu_Rockery", mesh)
    bpy.context.collection.objects.link(obj)

    rm = obj.modifiers.new("Voxel", "REMESH")
    rm.mode = "VOXEL"
    rm.voxel_size = 0.130
    rm.adaptivity = 0.028
    rm.use_smooth_shade = True

    sm = obj.modifiers.new("Smooth", "SMOOTH")
    sm.factor = 0.32
    sm.iterations = 1

    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
    obj.modifiers.clear()
    old_m = obj.data
    obj.data = eval_mesh
    bpy.data.meshes.remove(old_m)

    # Carve crisp Taihu limestone "瘦、皱、漏、透" eroded cavities, sharp angular karst ridges & pitted pockets!
    pockets = []
    p_rng = random.Random(90915)
    for k in range(74):
        if k < 44:
            px = cx + p_rng.uniform(-8.6, 8.6)
            pz = p_rng.uniform(0.7, 9.0)
            py = 411.4 + pz * 0.42 + p_rng.uniform(-0.7, 0.7)
        else:
            px = cx - p_rng.uniform(6.6, 10.2)
            pz = p_rng.uniform(0.5, 6.8)
            py = p_rng.uniform(412.0, 424.5)
        if in_cave_corridor(px, py, pz):
            continue
        pockets.append((Vector((px, py, pz)), p_rng.uniform(0.34, 0.78), p_rng.uniform(0.36, 0.76)))

    n_verts = len(eval_mesh.vertices)
    vco = np.empty(n_verts * 3, dtype=np.float32)
    vno = np.empty(n_verts * 3, dtype=np.float32)
    eval_mesh.vertices.foreach_get("co", vco)
    eval_mesh.vertices.foreach_get("normal", vno)
    vco = vco.reshape((-1, 3))
    vno = vno.reshape((-1, 3))

    for i in range(n_verts):
        p = Vector((float(vco[i, 0]), float(vco[i, 1]), float(vco[i, 2])))
        n = Vector((float(vno[i, 0]), float(vno[i, 1]), float(vno[i, 2])))
        if in_cave_corridor(p.x, p.y, p.z) or (p.z > 9.92 and abs(p.x - cx) < 4.58 and 415.4 < p.y < 424.6):
            continue
        # Ridged multifractal karst wrinkles (creates sharp natural limestone facets instead of round clay blobs!)
        r1 = 1.0 - abs(noise.noise(p * 0.55))
        r2 = 1.0 - abs(noise.noise(p * 1.45 + Vector((11.3, 4.7, 2.1))))
        r3 = noise.noise(Vector((p.x * 2.2, p.y * 2.2, p.z * 3.6)))  # horizontal sedimentary strata
        p_carve = 0.0
        for pc, prad, pstr in pockets:
            d = (p - pc).length
            if d < prad:
                t = 1.0 - (d / prad)
                c_val = (t * t * (3.0 - 2.0 * t)) * pstr
                if c_val > p_carve:
                    p_carve = c_val
        disp = (r1 * r1 - 0.42) * 0.48 + (r2 * r2 - 0.35) * 0.24 + r3 * 0.11 - p_carve * 0.85
        p_new = p + n * disp
        if p_new.z < -0.08:
            p_new.z = -0.08
        if p_new.z > 10.02 and abs(p_new.x - cx) < 4.60 and 415.35 < p_new.y < 424.65:
            p_new.z = 9.96
        if abs(p_new.x - cx) < 1.05 and 3.45 < p_new.z < 4.48 and p_new.y < 411.15:
            p_new.y = 411.18
        vco[i, 0], vco[i, 1], vco[i, 2] = p_new.x, p_new.y, p_new.z

    eval_mesh.vertices.foreach_set("co", vco.ravel())
    eval_mesh.update()

    # Decimate to ~42k crisp karst triangles
    dc = obj.modifiers.new("Decimate", "DECIMATE")
    dc.ratio = 0.48
    depsgraph = bpy.context.evaluated_depsgraph_get()
    final_mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
    obj.modifiers.clear()
    old_m2 = obj.data
    obj.data = final_mesh
    bpy.data.meshes.remove(old_m2)
    final_mesh.name = "Duixiushan_Taihu_Mesh"
    final_mesh.validate(verbose=False, clean_customdata=False)
    final_mesh.polygons.foreach_set("use_smooth", [True] * len(final_mesh.polygons))

    # Compute rich authentic Taihu limestone vertex shading (warm sun-bleached honey-buff crests + deep earthy cavity AO!)
    nfv = len(final_mesh.vertices)
    fco = np.empty(nfv * 3, dtype=np.float32)
    fno = np.empty(nfv * 3, dtype=np.float32)
    final_mesh.vertices.foreach_get("co", fco)
    final_mesh.vertices.foreach_get("normal", fno)
    fco = fco.reshape((-1, 3))
    fno = fno.reshape((-1, 3))

    n_edges = len(final_mesh.edges)
    ek = np.empty(n_edges * 2, dtype=np.int32)
    final_mesh.edges.foreach_get("vertices", ek)
    ek = ek.reshape((-1, 2))
    nb_sum = np.zeros_like(fco)
    nb_cnt = np.zeros((nfv, 1), dtype=np.float32)
    np.add.at(nb_sum, ek[:, 0], fco[ek[:, 1]])
    np.add.at(nb_sum, ek[:, 1], fco[ek[:, 0]])
    np.add.at(nb_cnt[:, 0], ek[:, 0], 1.0)
    np.add.at(nb_cnt[:, 0], ek[:, 1], 1.0)
    lap = np.sum((fco - nb_sum / np.maximum(nb_cnt, 1.0)) * fno, axis=1)

    p_centers = np.array([[p[0].x, p[0].y, p[0].z] for p in pockets], dtype=np.float32)
    p_rads = np.array([p[1] for p in pockets], dtype=np.float32)
    cav = np.zeros(nfv, dtype=np.float32)
    for ci in range(0, nfv, 2048):
        sub = fco[ci:ci + 2048, None, :] - p_centers[None, :, :]
        dist = np.sqrt(np.sum(sub * sub, axis=2))
        w = np.clip(1.0 - dist / p_rads[None, :], 0.0, 1.0)
        cav[ci:ci + 2048] = np.max(w * w, axis=1)

    in_grotto = (np.abs(fco[:, 0] - cx) < 2.2) & (fco[:, 1] > 411.8) & (fco[:, 1] < 419.5) & (fco[:, 2] < 3.6)
    base_damp = np.clip(1.0 - fco[:, 2] / 1.4, 0.0, 1.0) * 0.24
    up_fac = np.clip(fno[:, 2] * 0.5 + 0.5, 0.0, 1.0)
    crest = np.clip(0.52 + lap * 6.5, 0.0, 1.0)
    ao = np.clip((0.50 + 0.38 * crest + 0.24 * up_fac) * (1.0 - 0.68 * cav) - base_damp, 0.14, 1.06)
    ao = np.where(in_grotto, ao * 0.38, ao)
    strata = 0.08 * np.sin(fco[:, 2] * 2.5 + fco[:, 0] * 0.45) + 0.05 * np.cos(fco[:, 1] * 0.75)
    r_col = np.clip(ao * (1.04 + strata), 0.10, 1.0)
    g_col = np.clip(ao * (0.94 + strata * 0.55), 0.09, 0.96)
    b_col = np.clip(ao * (0.76 - strata * 0.35), 0.07, 0.84)
    vcol = np.stack([r_col, g_col, b_col, np.ones_like(ao)], axis=1)

    # PER-POLYGON clean Box UVs (ZERO stretched UV seam bands across triangles!)
    uv_layer = final_mesh.uv_layers.new(name="UVMap")
    n_loops = len(final_mesh.loops)
    lv = np.empty(n_loops, dtype=np.int32)
    final_mesh.loops.foreach_get("vertex_index", lv)
    uv_arr = np.empty(n_loops * 2, dtype=np.float32)
    for poly in final_mesh.polygons:
        pn = poly.normal
        ax, ay, az = abs(pn.x), abs(pn.y), abs(pn.z)
        if ax >= ay and ax >= az:
            for li in poly.loop_indices:
                co = fco[lv[li]]
                uv_arr[li * 2] = co[1] * 0.26
                uv_arr[li * 2 + 1] = co[2] * 0.26
        elif ay >= az:
            for li in poly.loop_indices:
                co = fco[lv[li]]
                uv_arr[li * 2] = co[0] * 0.26
                uv_arr[li * 2 + 1] = co[2] * 0.26
        else:
            for li in poly.loop_indices:
                co = fco[lv[li]]
                uv_arr[li * 2] = co[0] * 0.26
                uv_arr[li * 2 + 1] = co[1] * 0.26
    uv_layer.data.foreach_set("uv", uv_arr)

    col_layer = final_mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    col_layer.data.foreach_set("color", vcol[lv].ravel())
    final_mesh.materials.append(rock_mat)
    obj.parent = group

    # 5C. Grotto Back Shadow Wall, Carved 《堆秀》 Imperial Stone Tablet & Dragon Water-Spout Head!
    box(cx, 418.45, 0.0, 3.60, 0.25, 3.85, ROCK, tone=(0.14, 0.12, 0.10))
    # Nested stone frame cradling Qianlong's 《堆秀》 calligraphy plaque cleanly into the rock brow
    bevel_box(cx, 411.12, 3.62, 1.90, 0.44, 0.72, PLINTH, bv=0.018, tone=0.84)
    panel(cx, 410.88, 3.69, 1.68, 0.58, INSCRIPTION)
    # Stone carved dragon-head water spout directly beneath 《堆秀》 (authentic Imperial Garden water-feature detail!)
    bevel_box(cx, 411.18, 3.24, 0.44, 0.48, 0.30, PLINTH, bv=0.025, tone=0.76)
    lathe(cx, 410.90, 3.32, [(0, 0.14), (0.06, 0.12), (0.12, 0.08)], PLINTH, 10)

    # 5D. Winding Organic East & West Stone Stairways (盘山石蹬道 nestled smoothly into the rockery!)
    for s in (-1, 1):
        for j in range(44):
            v = j / 43.0
            sx = cx + s * (6.75 - 0.95 * v + sin(v * 3.8) * 0.55)
            sy = 411.55 + 9.4 * v
            sz = j * (10.1 / 44.0)
            # Weathered hand-hewn limestone stair tread + solid backing riser
            tn = 0.76 + 0.07 * sin(j * 2.7 + s)
            bevel_box(sx, sy, sz - 0.36, 1.48, 0.34, 0.58, PLINTH, bv=0.012, tone=tn)
            # Natural low stone curb boulder on the outer drop side every 4 steps
            if j % 4 == 0:
                bevel_box(sx + s * 0.82, sy, sz - 0.10, 0.38, 0.52, 0.54, PLINTH, bv=0.04, tone=0.68)

    # 5E. Summit Yujingting Pavilion (山顶御景亭 — PalaceCraft Carved Marble Terrace + Balustrades + Refined Pavilion!)
    z_top = 10.10
    craft.platform(cx, 420.0, 9.52, 9.10, 9.10, 0.58)
    # Carved Hanbaiyu cloud-dragon railings around summit terrace (with South-East/West stair openings!)
    for s in (-1, 1):
        craft.railing((cx - 4.34, 420.0 + s * 4.34, z_top), (cx + 4.34, 420.0 + s * 4.34, z_top), 1.45, 0.86, set())
        craft.railing((cx + s * 4.34, 415.66, z_top), (cx + s * 4.34, 419.60, z_top), 1.32, 0.86, set())
        craft.railing((cx + s * 4.34, 421.40, z_top), (cx + s * 4.34, 424.34, z_top), 1.45, 0.86, set())

    # 4 Lacquered Corner Columns on Carved Drum Plinths + Detailed Lattice Doors
    for s in (-1, 1):
        for t in (-1, 1):
            xx, yy = cx + s * 2.54, 420.0 + t * 2.54
            craft.pier(xx, yy, z_top, 0.21)
            lathe(xx, yy, z_top + 0.24, [(0, 0.22), (3.65, 0.195)], LACQUER, 24)
        for axis in (0, 1):
            xx, yy = (cx + s * 2.49, 420.0) if axis else (cx, 420.0 + s * 2.49)
            panel(xx, yy, z_top + 0.18, 4.84, 3.16, DOOR, s, axis=axis)
            bevel_box(xx, yy, z_top, 4.98 if not axis else 0.24, 0.24 if not axis else 4.98, 0.22, VERMILION, bv=0.01)
            # Painted Hexi fascia panel above each side
            panel(xx, yy + (0 if axis else s * 0.26), z_top + 3.34, 4.90, 0.56, HALL_PAINT, s, axis=axis)
    bevel_box(cx, 420.0, z_top + 3.32, 5.78, 5.78, 0.68, PAINT, bv=0.014)
    bevel_box(cx, 420.0, z_top + 3.92, 6.48, 6.48, 0.15, EMERALD, bv=0.012)
    # Mount miniature brackets under Yujingting eaves
    for side_i in range(4):
        ang = side_i * pi / 2
        px = cx + sin(ang) * 2.75
        py = 420.0 - cos(ang) * 2.75
        craft.mount("brackets", px, py, z_top + 3.65, ang, 5.4, 3, 1.15, 0, 2)
    plaque("yujingting", cx, 416.95, z_top + 2.78, 0.84)
    garden_roof(cx, 420.0, z_top + 4.08, 5.76, 3.42, 4, EMERALD, TILE)


# =========================================================================
# 6. ANCIENT LEANING LACEBARK PINES (钦安殿前标志性斜干古白皮松)
# =========================================================================
def build_lacebark_pine(bm, uv, col, legacy, side, bark_idx, leaf_idx):
    """Build bespoke Palace Museum ancient leaning lacebark pines (古白皮松, matching pano_09c_qinandian.png!):
    - side == -1 (West): iconic graceful double-trunk leaning outward-left & upward with mottled silvery-white bark!
    - side == +1 (East): monumental sweeping single leaning trunk rising diagonally right above the bronze burner!
    Root flare is strictly bounded inside r <= 0.78m so ZERO roots ever poke outside the stone tree pit!
    """
    r = random.Random(15091 + side * 77)
    up = Vector((0, 0, 1))

    def ray(a):
        return Vector((cos(a), sin(a), 0))

    def build_trunk(pts, radii, sides=16):
        rows = []
        n_seg = len(pts) - 1
        for j, (pt, rad) in enumerate(zip(pts, radii)):
            t = j / max(1, n_seg)
            p = Vector(pt)
            if j == 0:
                tang = (Vector(pts[1]) - p).normalized()
            elif j == n_seg:
                tang = (p - Vector(pts[j - 1])).normalized()
            else:
                tang = (Vector(pts[j + 1]) - Vector(pts[j - 1])).normalized()
            ref = Vector((0, 1, 0)) if abs(tang.y) < 0.9 else Vector((1, 0, 0))
            u_ax = tang.cross(ref).normalized()
            v_ax = tang.cross(u_ax).normalized()
            ring = []
            for i in range(sides):
                a = i * 2 * pi / sides
                # Subtle organic bark gnarling & basal root-swell (strictly <= 0.72m radius!)
                flute = 1.0 + 0.065 * sin(4 * a + t * 6.0) + 0.045 * cos(3 * a - t * 9.0)
                if j == 0:
                    flute *= 1.18
                ring.append(bm.verts.new(p + (u_ax * cos(a) + v_ax * sin(a)) * rad * flute))
            if rows:
                prev = rows[-1]
                for i in range(sides):
                    k = (i + 1) % sides
                    f = bm.faces.new([prev[i], prev[k], ring[k], ring[i]])
                    f.material_index = bark_idx
                    f.smooth = True
                    for loop, ang_i in zip(f.loops, (i, i + 1, i + 1, i)):
                        loop[uv].uv = (ang_i / sides * 1.4, loop.vert.co.z * 0.36)
                        # Silvery-white mottled lacebark shading with subtle bark patches
                        mottle = 0.86 + 0.14 * sin(ang_i * 2.7 + loop.vert.co.z * 2.1) * cos(loop.vert.co.z * 1.3 - ang_i)
                        loop[col] = (mottle, mottle * 0.99, mottle * 0.96, 1.0)
            rows.append(ring)

    def spray(pos, a, span, pitch, shade):
        legacy.add_curved_foliage_card(
            bm, pos, span * r.uniform(0.68, 1.06), span,
            a + pi / 2, pitch, r.uniform(-0.55, 0.55), span * 0.12, leaf_idx, uv, col,
            tint=(shade * 0.98, shade, shade * 0.95), pivot="bottom", flip_u=r.random() < 0.5,
        )

    def add_boughs(crown_anchors, n_boughs):
        for i in range(n_boughs):
            band = i / max(1, n_boughs - 1)
            orig = Vector(crown_anchors[min(len(crown_anchors) - 1, int(band * len(crown_anchors)))])
            a = i * 2.39996 + side * 0.9 + r.uniform(-0.32, 0.32)
            # Keep lower central view toward Qinandian's plaque completely unobstructed!
            if orig.z < 7.2 and (cos(a) * (-side) > 0.35):
                a += pi * 0.65
            reach = (3.4 - 1.1 * band) * r.uniform(0.75, 1.12)
            vert = (0.45 + 0.55 * band) * r.uniform(0.7, 1.3)
            p = orig + ray(a) * reach * 0.42 + up * (vert * 0.45)
            q = p + ray(a + r.uniform(-0.4, 0.4)) * reach * 0.38 + up * (vert * 0.35)
            tip = q + ray(a + r.uniform(-0.45, 0.45)) * reach * 0.25 + up * (vert * 0.15)
            thick = 0.16 * (1.0 - 0.45 * band) * r.uniform(0.85, 1.15)
            legacy.add_branch_seg(bm, orig, p, thick, thick * 0.66, 7, bark_idx, uv, col, tint=(0.94, 0.94, 0.92))
            legacy.add_branch_seg(bm, p, q, thick * 0.68, thick * 0.40, 6, bark_idx, uv, col, tint=(0.94, 0.94, 0.92))
            legacy.add_branch_seg(bm, q, tip, thick * 0.42, 0.020, 5, bark_idx, uv, col, tint=(0.94, 0.94, 0.92))
            # Start foliage sprays slightly higher & denser so branch tips nestle naturally inside pine needle clouds
            for j in range(7):
                d_ang = a + (1 if j % 2 else -1) * r.uniform(0.35, 1.35)
                base_p = p.lerp(q, 0.45) if j < 2 else (q if j < 4 else tip)
                peak = base_p + ray(d_ang) * r.uniform(0.38, 0.92) + up * r.uniform(0.16, 0.56)
                legacy.add_branch_seg(bm, base_p, peak, 0.024, 0.008, 4, bark_idx, uv, col, tint=(0.90, 0.90, 0.88))
                sh = r.uniform(0.76, 1.06) + 0.12 * band
                for k in (-1, 0, 1):
                    spray(peak, d_ang + k * 1.75, r.uniform(1.05, 1.75), r.uniform(0.82, 1.48), sh * (1.0 - 0.07 * abs(k)))

    if side < 0:
        # West Iconic Double-Trunk Ancient Lacebark Pine (left trunk sweeps gracefully West, main trunk rises upright-West!)
        t1 = [
            (0.00, 0.00, -0.08), (-0.06, 0.04, 1.15), (-0.18, 0.08, 2.55),
            (-0.42, 0.12, 4.15), (-0.75, 0.18, 5.85), (-1.10, 0.25, 7.65),
            (-1.35, 0.28, 9.40), (-1.42, 0.30, 11.10), (-1.30, 0.26, 12.60),
        ]
        r1 = [0.46, 0.38, 0.35, 0.32, 0.28, 0.23, 0.17, 0.11, 0.045]
        build_trunk(t1, r1, 18)
        t2 = [
            (-0.10, 0.04, 1.35), (-0.52, -0.10, 2.45), (-1.22, -0.22, 3.65),
            (-2.05, -0.30, 5.05), (-2.72, -0.25, 6.65), (-3.15, -0.12, 8.35),
            (-3.32, 0.05, 9.95), (-3.18, 0.18, 11.35),
        ]
        r2 = [0.33, 0.29, 0.26, 0.23, 0.19, 0.145, 0.095, 0.040]
        build_trunk(t2, r2, 16)
        add_boughs(t1[5:] + t2[5:], 32)
    else:
        # East Monumental Sweeping Single-Trunk Lacebark Pine (tilting gently East-upward framing right side of hall!)
        t1 = [
            (0.00, 0.00, -0.08), (0.14, 0.02, 1.20), (0.42, 0.06, 2.65),
            (0.78, 0.10, 4.30), (1.16, 0.14, 6.10), (1.52, 0.18, 7.95),
            (1.78, 0.22, 9.80), (1.90, 0.24, 11.50), (1.82, 0.22, 12.90),
        ]
        r1 = [0.50, 0.42, 0.38, 0.34, 0.30, 0.24, 0.18, 0.11, 0.045]
        build_trunk(t1, r1, 18)
        add_boughs(t1[5:], 28)

    # Compact root buttresses strictly inside r <= 0.72m (ZERO protrusion outside stone tree pit!)
    for i in range(6):
        a = i * (2 * pi / 6) + 0.35
        p0 = ray(a) * 0.28 + up * 0.22
        p1 = ray(a + 0.08) * 0.66 - up * 0.05
        legacy.add_branch_seg(bm, p0, p1, 0.15, 0.05, 6, bark_idx, uv, col, tint=(0.86, 0.85, 0.82))
