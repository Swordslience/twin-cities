"""
EPIC FILM-GRADE Blender 5.2 Parametric Builder — ETERNAL CITY OF ANCIENT ROME (永恒之城·古罗马史诗全城与三层纵剖街区)
Centered at World Origin (0, 0, 0) for 100% Fullscreen Standalone Exploration!
(In Dual-City Comparison Mode, scaled cleanly side-by-side with Ming-Qing Forbidden City.)

Landmarks Built with ZERO Shortcuts:
1. `rm_colosseum_epic.glb`: True full 360° 4-Story Elliptical Flavian Amphitheatre (Colosseum, 68m x 54m x 26m tall!):
   - 36 true semicircular arch bays across Tiers 1-3 framed by engaged Doric -> Ionic -> Corinthian half-columns,
   - Monumental Tier 4 Attic wall with Corinthian pilasters, bronze shields, & Velarium awning masts,
   - Concentric stepped marble seating (Cavea), Imperial Box, sandy Arena floor + cutaway underground Hypogeum labyrinth!
2. `rm_forum_arch_pantheon.glb`:
   - 3-Arch Triumphal Arch of Constantine with 8 detached fluted Corinthian columns & bronze Quadriga chariot!
   - Rugged Palatine/Capitoline volcanic hill crowned by Octastyle Corinthian-Portico + Stepped Roman Concrete Dome Pantheon!
   - Roman Forum Basilica colonnade, Rostra speaker podium, Victory Column & market awnings!
3. `rm_aqueduct_epic.glb`:
   - 148m long 2-Tier Travertine Arched Aqueduct (11 lower + 22 upper arches + open Specus water channel) +
     Castellum Aquae water tower + Brick-vaulted Roman Public Bathhouse (Thermae)!
4. `rm_insula_core_epic.glb` & `rm_insula_facade_epic.glb`:
   - Hero 5-Story Cutaway Roman Composite Apartment (Insula Arriana Polliana) + adjacent 4-story Roman brick street canyon:
     Ground-floor Tabernae shops, Thermopolium counter, amphorae, museum-sharp CIL IV 138 Latin wall rental fresco,
     Floors 2-5 progressive ceiling compression, concrete arches + Greek pilasters + exposed timber joists + toggleable facade!
5. `rm_domus_street_epic.glb`:
   - Polygonal dark basalt Via with raised sidewalks, stepping stones, street fountain + Luxury 16-Column Mosaic Peristyle Domus!
6. `rm_underground_epic.glb`:
   - 9.5m deep geological tuff cutaway + Massive Stone-Voussoir Cloaca Maxima Sewer (twin maintenance walkways,
     street stormwater drop shafts, flickering inspection torches) + exposed pressurized Lead Water Pipe Network (Fistulae)!
7. `rm_trees_epic.glb`: True 3D sculpted Italian Cypresses & Roman Umbrella Pines!
"""
import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix

PROJ = r"C:\Users\许伦华\.gemini\antigravity\scratch\lesson10_twin_cities"
OUT_DIR = os.path.join(PROJ, "assets", "models")
os.makedirs(OUT_DIR, exist_ok=True)

MAT_COLORS = {
    "mat_rm_travertine":   (0.82, 0.76, 0.64, 1.0),
    "mat_rm_brick":        (0.64, 0.38, 0.26, 1.0),
    "mat_rm_basalt":       (0.24, 0.25, 0.27, 1.0),
    "mat_rm_terracotta":   (0.68, 0.34, 0.21, 1.0),
    "mat_rm_sewer_stone":  (0.32, 0.30, 0.25, 1.0),
    "mat_rm_strata":       (0.34, 0.27, 0.20, 1.0),
    "mat_rm_latin_fresco": (0.84, 0.78, 0.66, 1.0),
    "mat_rm_mosaic":       (0.76, 0.72, 0.64, 1.0),
    "mat_rm_dark_wood":    (0.24, 0.16, 0.11, 1.0),
    "mat_rm_lead_pipe":    (0.34, 0.39, 0.44, 1.0),
    "mat_rm_bronze":       (0.28, 0.26, 0.19, 1.0),
    "mat_rm_plaster_in":   (0.78, 0.70, 0.56, 1.0),
    "mat_rm_lantern":      (0.98, 0.64, 0.22, 1.0),
    "mat_rm_bark":         (0.26, 0.20, 0.15, 1.0),
    "mat_rm_cypress":      (0.11, 0.22, 0.11, 1.0),
    "mat_rm_pine":         (0.14, 0.26, 0.14, 1.0),
    "mat_rm_awning":       (0.74, 0.26, 0.18, 1.0),
    "mat_rm_arena_sand":   (0.78, 0.67, 0.48, 1.0),
}


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_mat(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = MAT_COLORS.get(name, (0.6, 0.6, 0.6, 1.0))
        bsdf.inputs["Roughness"].default_value = 0.80
    return m


def ensure_obj(name, bm, mat_names):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for mname in mat_names:
        obj.data.materials.append(get_mat(mname))
    return obj


def export_glb(objs, filename):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_vertex_color='ACTIVE',
        export_materials='EXPORT',
        export_image_format='NONE',
    )
    print(f"[RM EPIC GLB OK] {filename} ({os.path.getsize(out_path)/1024:.1f} KB)")


def setup_layers(bm):
    uv = bm.loops.layers.uv.verify()
    col = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
    return uv, col


def shade_faces(faces, uv, col, uv_scale=0.32, z0=0.0, z1=10.0,
                b_tint=(0.74, 0.72, 0.68), t_tint=(1.04, 1.02, 0.98), noise=0.045, seed=1):
    rng = random.Random(seed)
    span = max(z1 - z0, 0.25)
    for f in faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        fj = rng.uniform(-noise, noise)
        for lp in f.loops:
            co = lp.vert.co
            if az >= ax and az >= ay:
                lp[uv].uv = (co.x * uv_scale, co.y * uv_scale)
            elif ax >= ay:
                lp[uv].uv = (co.y * uv_scale, co.z * uv_scale)
            else:
                lp[uv].uv = (co.x * uv_scale, co.z * uv_scale)
            t = max(0.0, min(1.0, (co.z - z0) / span))
            r = b_tint[0] + (t_tint[0] - b_tint[0]) * (t ** 0.7) + fj
            g = b_tint[1] + (t_tint[1] - b_tint[1]) * (t ** 0.7) + fj
            b = b_tint[2] + (t_tint[2] - b_tint[2]) * (t ** 0.7) + fj
            if n.z < -0.45:
                r *= 0.68; g *= 0.67; b *= 0.66
            lp[col] = (max(0.15, min(1.15, r)), max(0.15, min(1.15, g)), max(0.15, min(1.15, b)), 1.0)


def add_box(bm, center, size, mat_idx, uv, col, uv_scale=0.32, taper_top=1.0,
            b_tint=(0.76, 0.74, 0.70), t_tint=(1.03, 1.01, 0.97),
            rot_z=0.0, rot_x=0.0, rot_y=0.0, seed=1):
    cx, cy, cz = center
    sx, sy, sz = size
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    R = Matrix.Rotation(rot_z, 3, 'Z') @ Matrix.Rotation(rot_y, 3, 'Y') @ Matrix.Rotation(rot_x, 3, 'X')
    for v in verts:
        x, y, z = v.co.x * sx, v.co.y * sy, v.co.z * sz
        if z > 0 and taper_top != 1.0:
            x *= taper_top; y *= taper_top
        p = R @ Vector((x, y, z))
        v.co = Vector((cx + p.x, cy + p.y, cz + p.z))
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    bm.normal_update()
    shade_faces(faces, uv, col, uv_scale=uv_scale, z0=cz - sz * 0.5, z1=cz + sz * 0.5,
                b_tint=b_tint, t_tint=t_tint, seed=seed)
    return faces


def add_pipe(bm, p0, p1, r, segs, mat_idx, uv, col, tint=(0.72, 0.78, 0.84)):
    v0, v1 = Vector(p0), Vector(p1)
    d = v1 - v0
    L = d.length
    if L < 0.05:
        return
    mid = (v0 + v1) * 0.5
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=L)
    verts = res["verts"]
    R = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()
    for v in verts:
        v.co = mid + (R @ v.co)
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
        for lp in f.loops:
            lp[uv].uv = (lp.vert.co.x * 0.7, lp.vert.co.z * 0.7)
            lp[col] = (tint[0], tint[1], tint[2], 1.0)


def add_greek_column(bm, cx, cy, z0, h, r, mat_idx, uv, col, fluted=True, seed=1):
    add_box(bm, (cx, cy, z0 + 0.14), (r * 2.65, r * 2.65, 0.28), mat_idx, uv, col, uv_scale=0.8, seed=seed)
    add_box(bm, (cx, cy, z0 + 0.34), (r * 2.30, r * 2.30, 0.14), mat_idx, uv, col, uv_scale=0.8, seed=seed + 1)
    sh = max(0.5, h - 0.82)
    sz0 = z0 + 0.40
    segs = 14 if fluted else 10
    rings = []
    for ir in range(5):
        t = ir / 4.0
        z = sz0 + t * sh
        re = r * (1.0 + 0.04 * math.sin(t * math.pi) - 0.12 * t)
        ring = []
        for k in range(segs):
            ang = k * (2 * math.pi / segs)
            fl = 0.92 if (fluted and k % 2 == 1) else 1.0
            ring.append(bm.verts.new((cx + math.cos(ang) * re * fl, cy + math.sin(ang) * re * fl, z)))
        rings.append(ring)
    faces = []
    for ir in range(4):
        for k in range(segs):
            kn = (k + 1) % segs
            f = bm.faces.new((rings[ir][k], rings[ir][kn], rings[ir + 1][kn], rings[ir + 1][k]))
            f.material_index = mat_idx
            faces.append(f)
    bm.normal_update()
    for f in faces:
        for lp in f.loops:
            co = lp.vert.co
            ang = math.atan2(co.y - cy, co.x - cx)
            t = max(0.0, min(1.0, (co.z - sz0) / sh))
            lp[uv].uv = ((ang / (2 * math.pi) + 0.5) * 1.6, (co.z - sz0) * 0.42)
            w = 0.76 + 0.28 * t
            lp[col] = (w, w * 0.98, w * 0.94, 1.0)
    cz = sz0 + sh
    add_box(bm, (cx, cy, cz + 0.16), (r * 2.15, r * 2.15, 0.28), mat_idx, uv, col, uv_scale=0.8, taper_top=1.24, seed=seed + 4)
    add_box(bm, (cx, cy, cz + 0.34), (r * 2.75, r * 2.75, 0.16), mat_idx, uv, col, uv_scale=0.8, seed=seed + 5)


def add_roman_arch_bay(bm, cx, cy, z0, bay_w, depth, total_h, open_w, spring_h,
                       m_wall, m_vous, uv, col, rot_z=0.0, n_seg=10, seed=1):
    """True Parametric Roman Semicircular Voussoir Arch Bay (半圆楔形拱石拱券 + 拱心石)."""
    R = Matrix.Rotation(rot_z, 3, 'Z')
    cv = Vector((cx, cy, 0.0))

    def place_loc(lx, ly, lz, sx, sy, sz, mi, lry=0.0, s_o=0, bt=(0.76, 0.74, 0.70)):
        res = bmesh.ops.create_cube(bm, size=1.0)
        verts = res["verts"]
        Rl = Matrix.Rotation(lry, 3, 'Y')
        for v in verts:
            p = Rl @ Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz)) + Vector((lx, ly, lz))
            pw = R @ Vector((p.x, p.y, 0.0))
            v.co = Vector((cv.x + pw.x, cv.y + pw.y, p.z))
        faces = list({f for v in verts for f in v.link_faces})
        for f in faces:
            f.material_index = mi
        bm.normal_update()
        shade_faces(faces, uv, col, uv_scale=0.28, z0=z0, z1=z0 + total_h, b_tint=bt, seed=seed + s_o)

    pw = max(0.32, (bay_w - open_w) * 0.5)
    r = open_w * 0.5
    sp_z = z0 + spring_h
    for sx in (-1, 1):
        px = sx * (r + pw * 0.5)
        place_loc(px, 0, z0 + total_h * 0.5, pw, depth, total_h, m_wall, s_o=sx + 5)
        place_loc(px, 0, sp_z, pw + 0.18, depth + 0.20, 0.24, m_vous, s_o=sx + 10)

    vt = max(0.34, min(0.72, r * 0.24))
    for i in range(n_seg):
        a0, a1 = math.pi * (i / n_seg), math.pi * ((i + 1) / n_seg)
        am = (a0 + a1) * 0.5
        rm = r + vt * 0.5
        arc_w = (math.pi * rm / n_seg) * 1.12
        is_key = i in (n_seg // 2 - 1, n_seg // 2)
        place_loc(math.cos(am) * rm, 0, sp_z + math.sin(am) * rm,
                  vt * (1.24 if is_key else 1.0), depth + (0.20 if is_key else 0.08), arc_w,
                  m_vous, lry=-am, s_o=25 + i, bt=(0.82, 0.80, 0.76))
        x0, x1 = math.cos(a1) * r, math.cos(a0) * r
        top_a = sp_z + math.sin(am) * (r + vt * 0.70)
        sh = (z0 + total_h) - top_a
        if sh > 0.12 and abs(x1 - x0) > 0.08:
            place_loc((x0 + x1) * 0.5, 0, top_a + sh * 0.5, abs(x1 - x0) * 1.10, depth * 0.96, sh, m_wall, s_o=60 + i)


def add_barrel_vault(bm, cx, y0, y1, z_sp, ri, ro, m_idx, uv, col, axis='Y', segs=18, seed=1):
    L = abs(y1 - y0)
    nl = max(6, int(L / 5.0))
    rng = random.Random(seed)
    vi, vo = [], []
    for il in range(nl + 1):
        pos = y0 + (y1 - y0) * (il / nl)
        r_in, r_out = [], []
        for k in range(segs + 1):
            ang = math.pi * (k / segs)
            ca, sa = math.cos(ang), math.sin(ang)
            if axis == 'Y':
                r_in.append(bm.verts.new((cx + ca * ri, pos, z_sp + sa * ri)))
                r_out.append(bm.verts.new((cx + ca * ro, pos, z_sp + sa * ro)))
            else:
                r_in.append(bm.verts.new((pos, cx + ca * ri, z_sp + sa * ri)))
                r_out.append(bm.verts.new((pos, cx + ca * ro, z_sp + sa * ro)))
        vi.append(r_in); vo.append(r_out)
    faces = []
    for il in range(nl):
        for k in range(segs):
            f1 = bm.faces.new((vi[il][k], vi[il + 1][k], vi[il + 1][k + 1], vi[il][k + 1]))
            f2 = bm.faces.new((vo[il][k], vo[il][k + 1], vo[il + 1][k + 1], vo[il + 1][k]))
            f1.material_index = m_idx; f2.material_index = m_idx
            faces.extend([f1, f2])
    for eil, fl in ((0, False), (nl, True)):
        for k in range(segs):
            a, b, c, d = vi[eil][k], vi[eil][k + 1], vo[eil][k + 1], vo[eil][k]
            f = bm.faces.new((a, b, c, d) if not fl else (d, c, b, a))
            f.material_index = m_idx
            faces.append(f)
    bm.normal_update()
    for f in faces:
        fj = rng.uniform(-0.04, 0.04)
        for lp in f.loops:
            co = lp.vert.co
            lp[uv].uv = ((co.x + co.y) * 0.36, co.z * 0.42)
            t = max(0.0, min(1.0, (co.z - (z_sp - 1.0)) / (ro + 1.4)))
            lp[col] = (0.58 + 0.38 * t + fj, 0.62 + 0.34 * t + fj, 0.54 + 0.30 * t + fj, 1.0)


# ==============================================================================
# 1. TRUE 4-STORY ELLIPTICAL COLOSSEUM (古罗马大斗兽场 · 68m x 54m x 26m!) (`rm_colosseum_epic.glb`)
# ==============================================================================
def build_rm_colosseum_epic():
    reset_scene()
    mats = ["mat_rm_travertine", "mat_rm_brick", "mat_rm_arena_sand", "mat_rm_dark_wood", "mat_rm_bronze"]
    bm = bmesh.new()
    uv, col = setup_layers(bm)

    # Hero placement: North-West quadrant of Rome (X = -32.0, Y_bl = +46.0 -> Three.js Z = -46.0m!)
    cx, cy = -32.0, 46.0
    rx_out, ry_out = 33.0, 26.5  # Grand 66m x 53m oval monument!
    n_bays = 36

    # Monumental Elliptical Travertine Stylobate Podium (2-step base)
    for step_i, (sc, zh) in enumerate(((1.05, 0.55), (1.02, 1.05))):
        pts = [Vector((cx + math.cos(k * 2 * math.pi / n_bays) * rx_out * sc,
                       cy + math.sin(k * 2 * math.pi / n_bays) * ry_out * sc)) for k in range(n_bays)]
        for k in range(n_bays):
            p0, p1 = pts[k], pts[(k + 1) % n_bays]
            mid = (p0 + p1) * 0.5
            ang = math.atan2(p1.y - p0.y, p1.x - p0.x)
            add_box(bm, (mid.x, mid.y, zh - 0.25), ((p1 - p0).length * 1.08, 2.8, 0.55), 0, uv, col, uv_scale=0.35, rot_z=ang, seed=10 + k)

    # --- OUTER 4-STORY MONUMENTAL ARCADE RING (Doric -> Ionic -> Corinthian -> Attic Pilasters + Velarium!) ---
    tiers = [
        (1.0,  6.2, 0.58, 0.52),  # Tier 1: Doric Order
        (7.2,  5.9, 0.56, 0.52),  # Tier 2: Ionic Order
        (13.1, 5.7, 0.54, 0.52),  # Tier 3: Corinthian Order
    ]
    for k in range(n_bays):
        a0 = k * (2 * math.pi / n_bays)
        a1 = (k + 1) * (2 * math.pi / n_bays)
        am = (a0 + a1) * 0.5
        p0 = Vector((cx + math.cos(a0) * rx_out, cy + math.sin(a0) * ry_out))
        p1 = Vector((cx + math.cos(a1) * rx_out, cy + math.sin(a1) * ry_out))
        pm = (p0 + p1) * 0.5
        chord = (p1 - p0).length * 1.03
        tang_ang = math.atan2(p1.y - p0.y, p1.x - p0.x)
        # Outward normal for engaged Greek half-columns & pilasters
        nx = math.cos(am) / rx_out
        ny = math.sin(am) / ry_out
        nlen = math.hypot(nx, ny)
        nx /= nlen; ny /= nlen

        # Iconic Colosseum Drama: South-East facing 9 bays step down gracefully at Tier 3/4 so the camera can
        # peer INSIDE the elliptical Cavea seating tiers & Hypogeum beast chambers while the main 27 bays tower 4 stories!
        ang_deg = math.degrees(am)  # 0=East, 90=North, 180=West, 270=South (-Y_bl)
        is_cut_sector = (255.0 <= ang_deg <= 335.0)

        for ti, (tz0, th, ow_f, sh_f) in enumerate(tiers):
            if is_cut_sector and ti == 2:
                continue  # Reveal stepped interior on foreground SE sector!
            add_roman_arch_bay(bm, pm.x, pm.y, tz0, chord, 2.5, th, chord * ow_f, th * sh_f,
                               0, 0, uv, col, rot_z=tang_ang, n_seg=8, seed=50 + ti * 40 + k)
            # Engaged Greek Half-Column at pier p0 (Doric / Ionic / Corinthian)
            n0x = math.cos(a0) / rx_out; n0y = math.sin(a0) / ry_out
            n0l = math.hypot(n0x, n0y); n0x /= n0l; n0y /= n0l
            add_greek_column(bm, p0.x + n0x * 1.25, p0.y + n0y * 1.25, tz0, th - 0.25, 0.30, 0, uv, col, fluted=False, seed=180 + ti * 40 + k)
            # Bold Projecting Travertine Cornice Belt between every tier!
            add_box(bm, (pm.x + nx * 0.28, pm.y + ny * 0.28, tz0 + th + 0.16), (chord * 1.04, 3.35, 0.42),
                    0, uv, col, uv_scale=0.38, rot_z=tang_ang, seed=310 + ti * 40 + k)
            # Authentic Classical Marble Statues standing inside Tiers 2 & 3 Arch Bays (古罗马斗兽场拱门雕像!)
            if ti in (1, 2) and k % 2 == 0:
                add_box(bm, (pm.x + nx * 0.15, pm.y + ny * 0.15, tz0 + 0.65), (0.85, 0.85, 1.1), 0, uv, col, rot_z=tang_ang, seed=360 + k)
                add_box(bm, (pm.x + nx * 0.15, pm.y + ny * 0.15, tz0 + 2.15), (0.68, 0.56, 1.95), 0, uv, col, taper_top=0.72, rot_z=tang_ang, seed=380 + k)
                add_box(bm, (pm.x + nx * 0.15, pm.y + ny * 0.15, tz0 + 3.35), (0.42, 0.42, 0.44), 0, uv, col, rot_z=tang_ang, seed=390 + k)

        # TIER 4 ATTIC WALL (Z = 18.8..25.4m) with Corinthian Pilasters, Bronze Shields, Windows & Velarium Masts!
        if not is_cut_sector:
            az0, ah = 18.8, 6.4
            add_box(bm, (pm.x, pm.y, az0 + ah * 0.5), (chord * 1.03, 2.05, ah), 0, uv, col, uv_scale=0.30, rot_z=tang_ang, seed=450 + k)
            # Corinthian Flat Pilaster
            n0x = math.cos(a0) / rx_out; n0y = math.sin(a0) / ry_out; n0l = math.hypot(n0x, n0y)
            add_box(bm, (p0.x + (n0x/n0l) * 1.08, p0.y + (n0y/n0l) * 1.08, az0 + ah * 0.5), (0.68, 0.48, ah - 0.3),
                    0, uv, col, uv_scale=0.5, rot_z=tang_ang, seed=500 + k)
            # Alternating Recessed Window & Patinated Bronze Shield Medallion (盾饰!)
            if k % 2 == 0:
                add_box(bm, (pm.x + nx * 1.05, pm.y + ny * 1.05, az0 + ah * 0.48), (1.35, 0.30, 1.85), 3, uv, col, rot_z=tang_ang, seed=540 + k)
            else:
                add_box(bm, (pm.x + nx * 1.12, pm.y + ny * 1.12, az0 + ah * 0.52), (1.25, 0.22, 1.25), 4, uv, col, rot_z=tang_ang, seed=580 + k)
            # Top Attic Cornice + Projecting Timber Velarium Awning Masts (罗马遮阳巨篷桅杆!)
            add_box(bm, (pm.x + nx * 0.32, pm.y + ny * 0.32, az0 + ah + 0.25), (chord * 1.05, 2.95, 0.55),
                    0, uv, col, uv_scale=0.4, rot_z=tang_ang, seed=620 + k)
            if k % 2 == 0:
                add_pipe(bm, (pm.x + nx * 0.85, pm.y + ny * 0.85, az0 + ah - 1.2),
                         (pm.x + nx * 0.85, pm.y + ny * 0.85, az0 + ah + 3.6), 0.14, 6, 3, uv, col, tint=(0.55, 0.42, 0.30))

    # --- INTERIOR ELLIPTICAL STEPPED MARBLE SEATING (CAVEA — 6 Concentric Tiers rising around the Arena!) ---
    n_seat_rings = 6
    for si in range(n_seat_rings):
        t = si / (n_seat_rings - 1)
        srx = 17.5 + t * 12.2
        sry = 12.2 + t * 11.2
        sz = 2.6 + t * 13.8
        for k in range(n_bays):
            a0 = k * (2 * math.pi / n_bays)
            a1 = (k + 1) * (2 * math.pi / n_bays)
            p0 = Vector((cx + math.cos(a0) * srx, cy + math.sin(a0) * sry))
            p1 = Vector((cx + math.cos(a1) * srx, cy + math.sin(a1) * sry))
            pm = (p0 + p1) * 0.5
            ang = math.atan2(p1.y - p0.y, p1.x - p0.x)
            # Radial masonry support barrel vaults underneath Cavea seating!
            add_box(bm, (pm.x, pm.y, sz), ((p1 - p0).length * 1.06, 2.75, 1.35), 0 if si % 2 == 0 else 1,
                    uv, col, uv_scale=0.38, rot_z=ang, b_tint=(0.72, 0.70, 0.66), seed=700 + si * 40 + k)
            if si == 2 and k % 3 == 0:
                # Radial inner brick buttress walls visible beneath seating
                add_box(bm, (pm.x, pm.y, sz * 0.5), (1.1, 7.2, sz), 1, uv, col, uv_scale=0.32, rot_z=ang, seed=940 + k)

    # --- CENTRAL OVAL ARENA FLOOR (Left half sandy deck) + CUTAWAY SUBTERRANEAN HYPOGEUM BEAST LABYRINTH (Right half)! ---
    # Deep brick floor of Hypogeum (Z = 0.25)
    res_h = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=28, radius1=1.0, radius2=1.0, depth=0.35)
    for v in res_h["verts"]:
        v.co = Vector((cx + v.co.x * 16.5, cy + v.co.y * 11.4, 0.25 + v.co.z))
    for f in list({f for v in res_h["verts"] for f in v.link_faces}):
        f.material_index = 1
    bm.normal_update()

    # Concentric elliptical brick Hypogeum beast corridors & trapdoor cages (地下兽笼机关通道!)
    for r_f in (0.35, 0.62, 0.85):
        for k in range(20):
            a0 = k * (2 * math.pi / 20)
            a1 = (k + 1) * (2 * math.pi / 20)
            p0 = Vector((cx + math.cos(a0) * 15.2 * r_f, cy + math.sin(a0) * 10.2 * r_f))
            p1 = Vector((cx + math.cos(a1) * 15.2 * r_f, cy + math.sin(a1) * 10.2 * r_f))
            pm = (p0 + p1) * 0.5
            if k % 5 == 0:
                continue  # Passageways for gladiators & wild beasts
            add_box(bm, (pm.x, pm.y, 1.35), ((p1 - p0).length * 0.96, 0.55, 2.0), 1, uv, col,
                    uv_scale=0.5, rot_z=math.atan2(p1.y - p0.y, p1.x - p0.x), seed=980 + k)

    # Timber & Golden-Sand Arena Deck covering the WEST half (X < cx + 1.0) so students see BOTH the arena floor & Hypogeum!
    res_s = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=28, radius1=1.0, radius2=1.0, depth=0.32)
    for v in res_s["verts"]:
        x_loc = min(0.08, v.co.x)  # Cut cleanly along the center diameter!
        v.co = Vector((cx + x_loc * 16.4, cy + v.co.y * 11.3, 2.45 + v.co.z))
    s_faces = list({f for v in res_s["verts"] for f in v.link_faces})
    for f in s_faces:
        f.material_index = 2
    bm.normal_update()
    shade_faces(s_faces, uv, col, uv_scale=0.3, z0=2.2, z1=2.8, b_tint=(0.88, 0.82, 0.68), t_tint=(1.04, 0.98, 0.84), seed=995)

    # Protective Marble Arena Podium Parapet Wall (`角斗场护栏高台`) + Radial Stepped Cavea Staircases (`Scalaria`)!
    for k in range(n_bays):
        a0 = k * (2 * math.pi / n_bays)
        a1 = (k + 1) * (2 * math.pi / n_bays)
        p0 = Vector((cx + math.cos(a0) * 16.6, cy + math.sin(a0) * 11.5))
        p1 = Vector((cx + math.cos(a1) * 16.6, cy + math.sin(a1) * 11.5))
        pm = (p0 + p1) * 0.5
        ang = math.atan2(p1.y - p0.y, p1.x - p0.x)
        add_box(bm, (pm.x, pm.y, 3.05), ((p1 - p0).length * 1.05, 0.52, 1.35), 0, uv, col, uv_scale=0.6, rot_z=ang, seed=1010 + k)
        # Radial staircases climbing up through the Cavea seating every 6 bays!
        if k % 6 == 0:
            am = (a0 + a1) * 0.5
            for si in range(10):
                t = (si + 0.5) / 10.0
                rx_s = 17.5 + t * 12.0
                ry_s = 12.2 + t * 11.0
                add_box(bm, (cx + math.cos(am) * rx_s, cy + math.sin(am) * ry_s, 3.1 + t * 13.8),
                        (1.25, 1.4, 0.55), 0, uv, col, uv_scale=0.6, rot_z=am, seed=1060 + k * 10 + si)

    obj = ensure_obj("RM_Colosseum_Flavian_Epic", bm, mats)
    export_glb([obj], "rm_colosseum_epic.glb")


# ==============================================================================
# 2. TRIUMPHAL ARCH + HILLTOP PANTHEON DOME TEMPLE + ROMAN FORUM (`rm_forum_arch_pantheon.glb`)
# ==============================================================================
def build_rm_forum_arch_pantheon():
    reset_scene()
    mats = ["mat_rm_travertine", "mat_rm_brick", "mat_rm_terracotta", "mat_rm_strata",
            "mat_rm_dark_wood", "mat_rm_awning", "mat_rm_bronze"]
    bm = bmesh.new()
    uv, col = setup_layers(bm)

    # --- A. MONUMENTAL 3-ARCH TRIUMPHAL ARCH OF CONSTANTINE (君士坦丁式三拱凯旋门, X=-8, Y_bl=+8!) ---
    ax, ay = -8.0, 8.0
    arch_rot = -0.18  # Organic Sacred Way alignment!
    Ra = Matrix.Rotation(arch_rot, 3, 'Z')

    def aw(lx, ly, lz):
        p = Ra @ Vector((lx, ly, 0.0))
        return ax + p.x, ay + p.y, lz

    # Central Grand Arch + 2 Flanking Smaller Arches
    add_roman_arch_bay(bm, *aw(0.0, 0.0, 0.15)[:2], 0.15, 7.6, 4.4, 10.6, 4.8, 6.2, 0, 0, uv, col, rot_z=arch_rot, seed=10)
    for sx in (-1, 1):
        add_roman_arch_bay(bm, *aw(sx * 6.2, 0.0, 0.15)[:2], 0.15, 5.2, 4.2, 10.6, 2.8, 4.2, 0, 0, uv, col, rot_z=arch_rot, seed=20 + sx)
    # 8 Freestanding Fluted Corinthian Columns on high pedestals (4 front + 4 back!)
    for lx in (-8.4, -3.7, 3.7, 8.4):
        for ly in (-2.55, 2.55):
            wx, wy, _ = aw(lx, ly, 0)
            add_box(bm, (wx, wy, 1.35), (1.35, 1.35, 2.4), 0, uv, col, uv_scale=0.6, rot_z=arch_rot, seed=30)
            add_greek_column(bm, wx, wy, 2.55, 7.6, 0.38, 0, uv, col, fluted=True, seed=35 + int(lx))
    # Main Entablature Cornice + Tall Attic Inscription Story (铭文阁楼) + Bronze Quadriga Chariot!
    add_box(bm, aw(0, 0, 11.1), (18.8, 5.4, 0.92), 0, uv, col, uv_scale=0.4, rot_z=arch_rot, seed=45)
    add_box(bm, aw(0, 0, 13.4), (17.8, 4.2, 3.8),  0, uv, col, uv_scale=0.35, rot_z=arch_rot, seed=46)
    add_box(bm, aw(0, 0, 15.5), (18.6, 4.8, 0.55), 0, uv, col, uv_scale=0.4, rot_z=arch_rot, seed=47)
    # Sculpted Patinated Bronze Quadriga 4-Horse Triumphal Chariot crowning the Arch (refined silhouette!)
    add_box(bm, aw(0, 0, 16.05), (5.8, 2.6, 0.65), 0, uv, col, uv_scale=0.6, rot_z=arch_rot, seed=48)  # Travertine plinth
    add_pipe(bm, aw(0, 0.55, 16.35), aw(0, 0.55, 17.75), 0.85, 12, 6, uv, col, tint=(0.92, 0.84, 0.62))  # Chariot body
    add_pipe(bm, aw(0, 0.55, 17.75), aw(0, 0.55, 18.85), 0.28, 10, 6, uv, col, tint=(0.95, 0.88, 0.66))  # Emperor figure
    for hx in (-1.5, -0.5, 0.5, 1.5):
        # Sculpted horse barrel + arched neck + head
        add_pipe(bm, aw(hx, -0.25, 17.15), aw(hx, -1.35, 17.25), 0.24, 8, 6, uv, col, tint=(0.90, 0.82, 0.60))
        add_pipe(bm, aw(hx, -1.25, 17.25), aw(hx, -1.65, 18.15), 0.16, 8, 6, uv, col, tint=(0.92, 0.84, 0.62))
        add_pipe(bm, aw(hx, -0.45, 16.38), aw(hx, -0.45, 17.12), 0.08, 6, 6, uv, col, tint=(0.86, 0.78, 0.56))
        add_pipe(bm, aw(hx, -1.18, 16.38), aw(hx, -1.25, 17.18), 0.08, 6, 6, uv, col, tint=(0.86, 0.78, 0.56))

    # --- B. SCULPTED CAPITOLINE/PALATINE HILL + OCTASTYLE PANTHEON DOME TEMPLE (X=+46, Y_bl=+48!) ---
    px, py = 46.0, 48.0
    for ti, (z0, th, rxh, ryh) in enumerate(((0.0, 3.6, 29.0, 25.0), (3.2, 3.4, 24.5, 20.8), (6.2, 3.2, 20.5, 17.2))):
        res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=1.0, radius2=0.86, depth=th)
        for v in res["verts"]:
            ang = math.atan2(v.co.y, v.co.x)
            cr = 1.0 + 0.08 * math.sin(ang * 5.0 + ti * 1.4) + 0.04 * math.cos(ang * 9.0)
            v.co = Vector((px + v.co.x * rxh * cr, py + v.co.y * ryh * cr, z0 + th * 0.5 + v.co.z))
        faces = list({f for v in res["verts"] for f in v.link_faces})
        for f in faces:
            f.material_index = 3
        bm.normal_update()
        shade_faces(faces, uv, col, uv_scale=0.18, z0=0.0, z1=9.6, b_tint=(0.54, 0.50, 0.44), t_tint=(0.94, 0.90, 0.82), seed=60 + ti)

    # Monumental Hillside Staircase ascending toward the Pantheon Portico WITH CONTINUOUS SLOPED STONE BALUSTRADE CHEEK WALLS!
    for si in range(18):
        t = (si + 0.5) / 18.0
        sx_st = px - 4.0 * (1.0 - t)
        sy_st = py - 27.0 + t * 14.0
        sh_st = t * 9.2
        add_box(bm, (sx_st, sy_st, sh_st * 0.5), (5.8, 0.88, sh_st), 0, uv, col, uv_scale=0.45, seed=70 + si)
    for side_s in (-3.15, 3.15):
        add_pipe(bm, (px - 4.0 + side_s, py - 27.0, 1.15), (px + side_s, py - 13.0, 10.15), 0.34, 8, 0, uv, col, tint=(0.94, 0.90, 0.82))
        for si in range(9):
            t = (si + 0.5) / 9.0
            sx_w = px - 4.0 * (1.0 - t) + side_s
            sy_w = py - 27.0 + t * 14.0
            sh_w = t * 9.2 + 0.95
            add_box(bm, (sx_w, sy_w, sh_w * 0.5), (0.58, 1.65, sh_w), 0, uv, col, uv_scale=0.45, seed=92 + si)

    # PANTHEON (万神殿: 混凝土巨型穹顶 + 8柱科林斯希腊柱式门廊与三角山花!) perched at Z = 9.2m!
    pz = 9.2
    p_rot = -0.24
    Rp = Matrix.Rotation(p_rot, 3, 'Z')
    pc = Vector((px, py, pz))

    def pw(lx, ly, lz_rel):
        p = Rp @ Vector((lx, ly, 0.0))
        return pc.x + p.x, pc.y + p.y, pz + lz_rel

    # 1. Massive Roman Brick & Concrete Rotunda Drum (混凝土圆形鼓座, radius 12.2m, height 10.6m!)
    rot_c = pw(0.0, 5.2, 0.0)
    res_d = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=28, radius1=12.4, radius2=12.2, depth=10.6)
    for v in res_d["verts"]:
        v.co += Vector((rot_c[0], rot_c[1], pz + 5.3))
    dfaces = list({f for v in res_d["verts"] for f in v.link_faces})
    for f in dfaces:
        f.material_index = 1  # Roman fired brick & opus caementicium drum!
    bm.normal_update()
    shade_faces(dfaces, uv, col, uv_scale=0.25, z0=pz, z1=pz + 11.0, seed=100)

    # 2. Stepped Roman Concrete Dome (标志性阶梯混凝土穹顶 + 顶部圆孔 Oculus!)
    for step_i in range(7):
        t = step_i / 6.0
        ang_s = t * (math.pi * 0.44)
        rad_s = 12.3 * math.cos(ang_s)
        z_s = pz + 10.6 + 6.8 * math.sin(ang_s)
        res_ring = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=28, radius1=rad_s, radius2=rad_s * 0.92, depth=1.15)
        for v in res_ring["verts"]:
            v.co += Vector((rot_c[0], rot_c[1], z_s))
        rfs = list({f for v in res_ring["verts"] for f in v.link_faces})
        for f in rfs:
            f.material_index = 0  # Weathered travertine/concrete stepped dome!
        bm.normal_update()
        shade_faces(rfs, uv, col, uv_scale=0.28, z0=pz + 10.0, z1=pz + 18.0, seed=110 + step_i)
    # Dark Oculus Ring at Dome Apex
    res_oc = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=2.4, radius2=2.4, depth=0.45)
    for v in res_oc["verts"]:
        v.co += Vector((rot_c[0], rot_c[1], pz + 17.6))
    for f in list({f for v in res_oc["verts"] for f in v.link_faces}):
        f.material_index = 6

    # 3. Classical Octastyle (8-Column) Fluted Corinthian Portico + Triangular Pediment (希腊柱式山花门廊!)
    add_box(bm, pw(0.0, -9.8, 0.55), (17.2, 8.6, 1.15), 0, uv, col, uv_scale=0.4, rot_z=p_rot, seed=120)
    # Intermediate rectangular brick pronaos transition block
    add_box(bm, pw(0.0, -5.2, 5.8), (15.8, 4.4, 11.4), 1, uv, col, uv_scale=0.3, rot_z=p_rot, seed=121)
    # 8 Front + 4 Inner Fluted Corinthian Columns!
    for ix in range(8):
        lx = -7.6 + ix * (15.2 / 7.0)
        wx, wy, _ = pw(lx, -13.0, 0)
        add_greek_column(bm, wx, wy, pz + 1.12, 8.2, 0.44, 0, uv, col, fluted=True, seed=130 + ix)
    for lx in (-7.6, -2.5, 2.5, 7.6):
        wx, wy, _ = pw(lx, -9.4, 0)
        add_greek_column(bm, wx, wy, pz + 1.12, 8.2, 0.44, 0, uv, col, fluted=True, seed=150 + int(lx))
    # Entablature + Crisp Classical Triangular Pediment (山花)
    ent_z = 9.32
    add_box(bm, pw(0.0, -10.0, ent_z + 0.65), (17.2, 8.4, 1.32), 0, uv, col, uv_scale=0.42, rot_z=p_rot, seed=160)
    ped_z = pz + ent_z + 1.30
    ped_h = 3.4
    ped_w, ped_l = 8.9, 4.4
    vf = [bm.verts.new(pc + Vector((0, 0, ped_z - pz)) + (Rp @ p)) for p in [Vector((-ped_w, -14.2, 0)), Vector((ped_w, -14.2, 0)), Vector((0, -14.2, ped_h))]]
    vb = [bm.verts.new(pc + Vector((0, 0, ped_z - pz)) + (Rp @ p)) for p in [Vector((-ped_w, -5.8, 0)), Vector((ped_w, -5.8, 0)), Vector((0, -5.8, ped_h))]]
    pf = [bm.faces.new((vf[0], vf[1], vf[2])), bm.faces.new((vb[1], vb[0], vb[2])),
          bm.faces.new((vf[0], vb[0], vb[1], vf[1])), bm.faces.new((vf[1], vb[1], vb[2], vf[2])), bm.faces.new((vf[2], vb[2], vb[0], vf[0]))]
    for fi_p, f in enumerate(pf):
        f.material_index = 2 if fi_p in (3, 4) else 0
    # Monumental Bronze Pantheon Entrance Doors (万神殿青铜巨门 + 雕花门框 + 门楣透窗!) + Pediment Bronze Imperial Eagle Relief!
    add_box(bm, pw(0.0, -7.45, 4.7), (5.4, 0.58, 7.8), 0, uv, col, uv_scale=0.55, rot_z=p_rot, seed=122)  # Travertine portal frame
    add_box(bm, pw(0.0, -7.54, 4.5), (4.5, 0.36, 7.0), 6, uv, col, uv_scale=0.6, rot_z=p_rot, seed=123)   # Twin bronze doors
    add_box(bm, pw(0.0, -7.62, 4.5), (0.14, 0.22, 7.0), 4, uv, col, rot_z=p_rot, seed=124)                # Central door leaf seam
    add_box(bm, pw(0.0, -7.58, 8.75), (5.8, 0.72, 0.58), 0, uv, col, uv_scale=0.55, rot_z=p_rot, seed=125) # Classical cornice lintel
    # Portico entrance marble steps
    for st in range(3):
        add_box(bm, pw(0.0, -14.35 - st * 0.48, 0.18 + (2 - st) * 0.32), (16.4, 0.55, 0.36), 0, uv, col, uv_scale=0.5, rot_z=p_rot, seed=126 + st)
    add_box(bm, pw(0.0, -14.32, ent_z + 2.55), (3.6, 0.24, 1.55), 6, uv, col, uv_scale=0.8, rot_z=p_rot, seed=166)
    bm.normal_update()
    shade_faces(pf, uv, col, uv_scale=0.35, z0=ped_z, z1=ped_z + ped_h, seed=165)

    # --- C. ROMAN FORUM BASILICA, ROSTRA PODIUM & TRAJAN VICTORY COLUMN (`X=+16..+36, Y_bl=+10..+28`) ---
    # 2-Story Arched Basilica Julia Civic Hall with stepped stylobate + carved eave cornice!
    add_box(bm, (27.0, 14.5, 0.35), (27.4, 7.8, 0.55), 0, uv, col, uv_scale=0.42, seed=178)
    for st in range(3):
        add_box(bm, (27.0, 10.6 - st * 0.42, 0.14 + (2 - st) * 0.16), (26.6, 0.46, 0.22), 0, uv, col, uv_scale=0.5, seed=179 + st)
    for bi in range(6):
        bx = 16.0 + bi * 4.4
        add_roman_arch_bay(bm, bx, 12.5, 0.55, 4.4, 2.2, 4.6, 2.5, 2.5, 0, 0, uv, col, seed=180 + bi)
        add_roman_arch_bay(bm, bx, 12.5, 5.15, 4.4, 2.0, 4.2, 2.3, 2.3, 0, 0, uv, col, seed=200 + bi)
    add_box(bm, (27.0, 15.6, 4.85), (26.4, 5.2, 8.8), 1, uv, col, uv_scale=0.3, seed=215)
    add_box(bm, (27.0, 14.8, 9.45), (27.6, 8.2, 0.42), 0, uv, col, uv_scale=0.45, seed=217)  # Travertine roof cornice
    add_box(bm, (27.0, 15.0, 9.95), (27.8, 8.8, 0.42), 2, uv, col, uv_scale=0.45, rot_x=0.14, seed=216)

    # Trajan-style Marble Victory Column (罗马纪功柱) standing proudly in Forum center (X=+14, Y=+26)
    add_box(bm, (14.0, 26.0, 1.8), (3.4, 3.4, 3.4), 0, uv, col, uv_scale=0.5, seed=220)
    add_greek_column(bm, 14.0, 26.0, 3.5, 13.5, 0.92, 0, uv, col, fluted=False, seed=221)
    add_box(bm, (14.0, 26.0, 17.8), (0.85, 0.85, 1.85), 6, uv, col, uv_scale=1.0, taper_top=0.6, seed=222)  # Bronze Emperor Statue

    # Civic Rostra Speaker Podium + Colorful Forum Market Awnings
    add_box(bm, (6.0, 18.0, 0.85), (6.8, 3.6, 1.5), 0, uv, col, uv_scale=0.5, rot_z=0.12, seed=225)
    for mi, (mx, my, mrot) in enumerate(((12.0, 3.5, 0.08), (19.0, 3.0, -0.06), (26.0, 3.8, 0.05))):
        add_box(bm, (mx, my, 1.15), (3.4, 2.0, 2.0), 4, uv, col, uv_scale=0.8, rot_z=mrot, seed=230 + mi)
        add_box(bm, (mx, my, 2.48), (4.0, 2.6, 0.16), 5, uv, col, uv_scale=0.7, rot_z=mrot, rot_x=0.18, seed=235 + mi)

    obj = ensure_obj("RM_Forum_Arch_Pantheon", bm, mats)
    export_glb([obj], "rm_forum_arch_pantheon.glb")


# ==============================================================================
# 3. 148m EPIC 2-TIER AQUEDUCT + CASTELLUM AQUAE + ROMAN BATHHOUSE (`rm_aqueduct_epic.glb`)
# ==============================================================================
def build_rm_aqueduct_epic():
    reset_scene()
    mats = ["mat_rm_travertine", "mat_rm_brick", "mat_rm_terracotta", "mat_rm_lead_pipe"]
    bm = bmesh.new()
    uv, col = setup_layers(bm)

    # Towering 2-Tier Roman Stone Aqueduct striding 148m East-West across Y_bl = -12.0m (Three.js Z = +12.0m)!
    aq_y = -12.0
    x0 = -74.0
    n_low = 12
    low_w = 12.3
    low_h = 13.4
    for i in range(n_low):
        bx = x0 + (i + 0.5) * low_w
        add_roman_arch_bay(bm, bx, aq_y, 0.12, low_w, 3.4, low_h, 8.2, 8.0, 0, 0, uv, col, n_seg=10, seed=300 + i)
    # Bold projecting Mid-Tier Stone Cornice Belt (Z = 13.6m)
    add_box(bm, (0.0, aq_y, low_h + 0.35), (149.0, 4.2, 0.68), 0, uv, col, uv_scale=0.32, seed=320)

    # Upper Tier: 24 Rhythmic Smaller Arches (Z = 14.0..21.2m)
    n_up = 24
    up_w = low_w * 0.5
    up_h = 7.2
    for i in range(n_up):
        bx = x0 + (i + 0.5) * up_w
        add_roman_arch_bay(bm, bx, aq_y, low_h + 0.68, up_w, 2.55, up_h, 3.8, 4.2, 0, 0, uv, col, n_seg=8, seed=340 + i)

    # Open Stone Water Channel (Specus 水槽, Z = 21.2..23.6m) carrying animated blue mountain spring water!
    cz = low_h + 0.68 + up_h
    add_box(bm, (0.0, aq_y, cz + 0.25), (149.4, 3.1, 0.50), 0, uv, col, uv_scale=0.38, seed=380)
    for sy in (-1, 1):
        add_box(bm, (0.0, aq_y + sy * 1.18, cz + 1.25), (149.4, 0.62, 1.70), 0, uv, col, uv_scale=0.42,
                b_tint=(0.70, 0.72, 0.68), t_tint=(1.04, 1.02, 0.98), seed=382 + sy)

    # Grand Castellum Aquae (供水分配调节塔, X = +54, Y = -20) fed by Aqueduct Spur Arch
    add_box(bm, (54.0, -20.0, 5.6), (7.6, 7.6, 11.0), 0, uv, col, uv_scale=0.32, taper_top=0.94, seed=390)
    add_roman_arch_bay(bm, 54.0, -16.0, 0.12, 5.2, 2.4, 13.8, 2.8, 8.2, 0, 0, uv, col, rot_z=math.pi * 0.5, seed=391)
    add_box(bm, (54.0, -20.0, 11.9), (8.4, 8.4, 1.5), 2, uv, col, uv_scale=0.45, taper_top=0.32, seed=392)

    # Roman Public Bathhouse (古罗马公共浴场 Thermae, X = +56, Y = +2) with vaulted hall + entrance stairs & framed bronze doors!
    add_box(bm, (56.0, 2.0, 0.35), (23.2, 15.8, 0.55), 0, uv, col, uv_scale=0.4, seed=394)
    add_box(bm, (56.0, 2.0, 5.0), (22.0, 14.5, 9.2), 1, uv, col, uv_scale=0.28, seed=395)
    add_barrel_vault(bm, 2.0, 45.0, 67.0, 9.4, 5.2, 6.4, 2, uv, col, axis='X', segs=14, seed=396)
    for bx in (49.0, 56.0, 63.0):
        add_roman_arch_bay(bm, bx, -5.2, 0.55, 6.2, 1.4, 8.6, 3.6, 5.0, 1, 0, uv, col, seed=398 + int(bx))
    for st in range(3):
        add_box(bm, (56.0, -6.2 - st * 0.45, 0.14 + (2 - st) * 0.18), (16.5, 0.48, 0.24), 0, uv, col, uv_scale=0.5, seed=399 + st)

    obj = ensure_obj("RM_Aqueduct_Castellum_Thermae", bm, mats)
    export_glb([obj], "rm_aqueduct_epic.glb")


# ==============================================================================
# 4. HERO 5-STORY CUTAWAY INSULA + ADJACENT URBAN STREET CANYON (`rm_insula_core_epic.glb` + `facade`)
# ==============================================================================
def build_rm_insula_epic():
    # --- PART A: HERO 5-STORY CUTAWAY CORE + NEIGHBORING 4-STORY BRICK INSULA ---
    reset_scene()
    mats = ["mat_rm_brick", "mat_rm_travertine", "mat_rm_terracotta", "mat_rm_dark_wood",
            "mat_rm_plaster_in", "mat_rm_latin_fresco", "mat_rm_lantern", "mat_rm_awning", "mat_rm_bronze"]
    bm = bmesh.new()
    uv, col = setup_layers(bm)

    # Hero 5-Story Insula Arriana Polliana at X = -24.0, Y_bl = -46.0 (Three.js Z = +46.0m!)
    ix, iy = -24.0, -46.0
    iw, idp = 22.0, 20.0
    floors = [
        (0.15, 4.60),  # F1: Tall Grand Commercial Tabernae + Portico
        (4.75, 4.00),  # F2: Spacious Wealthy Tenant Apartments (Cenacula Equestria)
        (8.75, 3.40),  # F3: Middle-tier flats
        (12.15, 3.00), # F4: Denser commoner flats
        (15.15, 2.60), # F5: Cramped low-ceiling timber attic rooms!
    ]
    total_h = 17.6

    # Foundation Plinth + North/West Solid Walls
    add_box(bm, (ix, iy, 0.14), (iw + 0.8, idp + 0.8, 0.28), 1, uv, col, uv_scale=0.35, seed=400)
    add_box(bm, (ix, iy + idp * 0.5 - 0.4, 0.15 + total_h * 0.5), (iw, 0.85, total_h), 0, uv, col, uv_scale=0.28, seed=401)
    add_box(bm, (ix - iw * 0.5 + 0.4, iy, 0.15 + total_h * 0.5), (0.85, idp, total_h), 0, uv, col, uv_scale=0.28, seed=402)

    # East Street-Facing Monumental Facade (X = -13.0, facing Basalt Avenue): True Arches + Greek Pilasters!
    for fi, (fz0, fh) in enumerate(floors):
        nb = 3 if fi == 0 else 4
        bw = idp / nb
        for bi in range(nb):
            by = iy - idp * 0.5 + (bi + 0.5) * bw
            add_roman_arch_bay(bm, ix + iw * 0.5 - 0.42, by, fz0, bw, 0.86, fh,
                               bw * (0.64 if fi == 0 else 0.48), fh * (0.52 if fi == 0 else 0.56),
                               1 if fi == 0 else 0, 1, uv, col, rot_z=math.pi * 0.5, seed=410 + fi * 10 + bi)
        add_box(bm, (ix + iw * 0.5 + 0.14, iy, fz0 + fh - 0.14), (0.52, idp + 0.6, 0.30), 1, uv, col, uv_scale=0.45, seed=460 + fi)
        for pi in range(5):
            py = iy - idp * 0.5 + pi * (idp / 4.0)
            add_box(bm, (ix + iw * 0.5 + 0.14, py, fz0 + fh * 0.5), (0.38, 0.48, fh - 0.2), 1, uv, col, uv_scale=0.6, seed=470 + fi * 8 + pi)

    # All 5 Cutaway Interior Stories!
    for fi, (fz0, fh) in enumerate(floors):
        add_box(bm, (ix, iy, fz0 + 0.16), (iw - 0.8, idp - 0.8, 0.32), 1 if fi < 2 else 3, uv, col, uv_scale=0.38, seed=490 + fi)
        if fi >= 1:
            # Exposed Dark Timber Joist Beam Ends along South Cutaway Plane!
            for ji in range(11):
                jx = ix - iw * 0.5 + 1.4 + ji * ((iw - 2.8) / 10.0)
                add_box(bm, (jx, iy - idp * 0.5 + 0.6, fz0 + 0.02), (0.26, 1.25, 0.32), 3, uv, col, uv_scale=0.8, seed=500 + fi * 12 + ji)
        # Interior Plaster Room Partitions (3 wide rooms on F1-F2, 4 tighter rooms on F3-F5!)
        divs = (ix - 3.6, ix + 3.6) if fi < 2 else (ix - 5.2, ix - 0.4, ix + 4.8)
        for di, dxw in enumerate(divs):
            add_box(bm, (dxw, iy + 0.8, fz0 + fh * 0.5), (0.36, idp - 2.4, fh - 0.28), 4, uv, col, uv_scale=0.4, seed=540 + fi * 8 + di)
        # Internal Climbing Staircases WITH SLOPED WOODEN STRINGERS & SAFETY HANDRAILS (`楼梯扶手`)!
        if fi < 4:
            x_s0 = (ix - 2.6) if fi % 2 == 0 else (ix + 2.6)
            x_s1 = (ix + 2.2) if fi % 2 == 0 else (ix - 2.2)
            for si in range(9):
                t = (si + 0.5) / 9.0
                sx_s = x_s0 + t * (x_s1 - x_s0)
                add_box(bm, (sx_s, iy + 4.4, fz0 + 0.3 + t * (fh - 0.3)), (0.64, 1.65, 0.24),
                        3 if fi >= 1 else 1, uv, col, uv_scale=0.7, seed=570 + fi * 10 + si)
            # Sloped timber handrail + stringer beam along open front edge of every floor's staircase!
            add_pipe(bm, (x_s0, iy + 3.62, fz0 + 1.05), (x_s1, iy + 3.62, fz0 + fh + 0.78), 0.07, 6, 3, uv, col, tint=(0.56, 0.42, 0.30))
            add_pipe(bm, (x_s0, iy + 3.62, fz0 + 0.28), (x_s1, iy + 3.62, fz0 + fh - 0.04), 0.09, 6, 3, uv, col, tint=(0.48, 0.36, 0.24))
            for pk in (0.0, 0.5, 1.0):
                px_p = x_s0 + pk * (x_s1 - x_s0)
                pz_p = fz0 + 0.28 + pk * (fh - 0.32)
                add_pipe(bm, (px_p, iy + 3.62, pz_p), (px_p, iy + 3.62, pz_p + 0.80), 0.05, 6, 3, uv, col, tint=(0.52, 0.38, 0.26))
        # Warm Glowing Oil-Lamp Sconces
        for lx in (ix - 7.2, ix, ix + 7.2):
            add_box(bm, (lx, iy + 5.8, fz0 + fh * 0.64), (0.30, 0.30, 0.38), 6, uv, col,
                    b_tint=(1.1, 0.85, 0.45), t_tint=(1.15, 0.98, 0.72), seed=610 + fi * 4)

        if fi == 0:
            # Ground-Floor Tabernae + Colonnaded Portico + Thermopolium Counter + Wine Amphorae!
            for px in (ix - 10.4, ix - 3.6, ix + 3.6, ix + 10.4):
                add_box(bm, (px, iy - idp * 0.5 + 0.5, fz0 + fh * 0.5), (1.05, 1.05, fh), 1, uv, col, uv_scale=0.48, seed=620)
            # Thermopolium Marble Hot-Food Counter (Left Shop) with inset round terracotta Dolia jars!
            add_box(bm, (ix - 7.2, iy - 6.4, fz0 + 0.82), (4.6, 1.05, 1.25), 1, uv, col, uv_scale=0.6, seed=622)
            add_box(bm, (ix - 9.0, iy - 4.4, fz0 + 0.82), (1.05, 4.0, 1.25), 1, uv, col, uv_scale=0.6, seed=623)
            for jx in (ix - 8.6, ix - 7.4, ix - 6.2):
                add_pipe(bm, (jx, iy - 6.4, fz0 + 1.38), (jx, iy - 6.4, fz0 + 1.54), 0.30, 10, 2, uv, col, tint=(0.95, 0.62, 0.42))
            # True Lathe-Sculpted Rounded Roman Wine Amphorae (圆腹尖底双耳酒罐 — NOT boxy blocks!)
            for ai, (ax_a, ay_a) in enumerate(((ix - 1.4, iy - 5.8), (ix - 0.3, iy - 5.4), (ix + 0.8, iy - 5.9),
                                               (ix + 1.8, iy - 5.2), (ix + 5.2, iy - 5.8), (ix + 6.3, iy - 5.4), (ix + 7.4, iy - 5.9))):
                # Pointed lower toe -> rounded terracotta belly -> slender neck + flared lip + twin handles!
                add_pipe(bm, (ax_a, ay_a, fz0 + 0.16), (ax_a, ay_a, fz0 + 0.56), 0.16, 10, 2, uv, col, tint=(0.92, 0.58, 0.38))
                add_pipe(bm, (ax_a, ay_a, fz0 + 0.52), (ax_a, ay_a, fz0 + 1.12), 0.30, 12, 2, uv, col, tint=(0.98, 0.64, 0.44))
                add_pipe(bm, (ax_a, ay_a, fz0 + 1.10), (ax_a, ay_a, fz0 + 1.48), 0.12, 10, 2, uv, col, tint=(0.92, 0.58, 0.38))
                add_pipe(bm, (ax_a, ay_a, fz0 + 1.44), (ax_a, ay_a, fz0 + 1.54), 0.18, 10, 2, uv, col, tint=(0.98, 0.68, 0.46))
                for hx in (-0.22, 0.22):
                    add_pipe(bm, (ax_a + hx, ay_a, fz0 + 1.04), (ax_a + hx * 0.72, ay_a, fz0 + 1.42), 0.04, 6, 2, uv, col, tint=(0.9, 0.56, 0.36))
            # Street Awning over East Tabernae
            add_box(bm, (ix + iw * 0.5 + 1.5, iy, fz0 + 3.7), (2.8, idp - 2.4, 0.16), 7, uv, col, rot_y=0.22, seed=635)

            # *** MUSEUM HERO ARTIFACT: 《拉丁铭文集》第4卷第138号 (CIL IV 138) PAINTED WALL RENTAL AD! ***
            px_ad, py_ad, pz_ad = ix + 7.0, iy - idp * 0.5 - 0.15, fz0 + 2.55
            add_box(bm, (px_ad, py_ad + 0.42, fz0 + fh * 0.5), (5.8, 0.85, fh), 1, uv, col, uv_scale=0.48, seed=640)
            fw, fh_ad = 5.2, 2.60
            v0 = bm.verts.new((px_ad - fw * 0.5, py_ad - 0.05, pz_ad - fh_ad * 0.5))
            v1 = bm.verts.new((px_ad + fw * 0.5, py_ad - 0.05, pz_ad - fh_ad * 0.5))
            v2 = bm.verts.new((px_ad + fw * 0.5, py_ad - 0.05, pz_ad + fh_ad * 0.5))
            v3 = bm.verts.new((px_ad - fw * 0.5, py_ad - 0.05, pz_ad + fh_ad * 0.5))
            f_ad = bm.faces.new((v0, v1, v2, v3))
            f_ad.material_index = 5
            bm.normal_update()
            for lp, uv_p in zip(f_ad.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
                lp[uv].uv = uv_p; lp[col] = (1, 1, 1, 1)
        elif fi == 1:
            add_box(bm, (ix - 7.0, iy - 4.4, fz0 + 0.72), (2.8, 1.4, 0.80), 3, uv, col, seed=645)
            add_box(bm, (ix + 7.0, iy - 4.8, fz0 + 0.64), (3.2, 1.3, 0.68), 7, uv, col, seed=646)
            add_box(bm, (ix + iw * 0.5 + 1.0, iy, fz0 + 0.18), (1.9, idp * 0.78, 0.28), 1, uv, col, seed=647)
            add_box(bm, (ix + iw * 0.5 + 1.85, iy, fz0 + 0.84), (0.20, idp * 0.78, 1.08), 3, uv, col, seed=648)
        elif fi in (2, 3):
            for ox in (-7.2, 2.2, 7.6):
                add_box(bm, (ix + ox, iy - 4.8, fz0 + 0.56), (2.1, 1.15, 0.58), 3, uv, col, seed=650 + fi)
        else:
            for ox in (-7.6, -2.4, 2.4, 7.6):
                add_box(bm, (ix + ox, iy - 4.4, fz0 + 0.46), (1.8, 0.95, 0.46), 3, uv, col, seed=660)
            for ti in range(6):
                add_box(bm, (ix - 8.5 + ti * 3.4, iy + 0.6, fz0 + fh - 0.2), (0.30, idp - 1.4, 0.36), 3, uv, col, seed=665 + ti)

    # Rear Half of Pitched Weathered Terracotta Roof + Exposed Timber Rafter Tails & Clay Ridge Cap!
    rz = 17.75
    add_box(bm, (ix, iy + idp * 0.25, rz + 1.45), (iw + 1.8, idp * 0.58, 0.42), 2, uv, col, uv_scale=0.4, rot_x=-0.24, seed=675)
    add_box(bm, (ix, iy + 0.1, rz + 2.85), (iw + 2.0, 0.65, 0.45), 2, uv, col, uv_scale=0.5, seed=676)
    for ri in range(11):
        rx = ix - iw * 0.5 + ri * (iw / 10.0)
        add_box(bm, (rx, iy + idp * 0.5 + 0.4, rz + 0.05), (0.24, 1.1, 0.26), 3, uv, col, uv_scale=0.8, rot_x=-0.24, seed=677 + ri)

    # Adjacent Secondary 4-Story Roman Brick Insula (X = -56, Y_bl = -44) creating a genuine high-density Roman Quarter!
    nx_i, ny_i = -56.0, -44.0
    add_box(bm, (nx_i, ny_i, 7.2), (24.0, 22.0, 14.2), 0, uv, col, uv_scale=0.28, seed=680)
    for fi in range(4):
        add_box(bm, (nx_i, ny_i, 0.15 + (fi + 1) * 3.55), (24.6, 22.6, 0.30), 1, uv, col, uv_scale=0.45, seed=682 + fi)
        for bi in range(4):
            add_roman_arch_bay(bm, nx_i - 9.0 + bi * 6.0, ny_i - 11.1, 0.15 + fi * 3.55, 6.0, 0.9, 3.55, 3.0, 1.8,
                               1 if fi == 0 else 0, 1, uv, col, seed=690 + fi * 8 + bi)
    add_box(bm, (nx_i, ny_i - 5.8, 15.6), (25.6, 12.6, 0.42), 2, uv, col, uv_scale=0.4, rot_x=0.22, seed=720)
    add_box(bm, (nx_i, ny_i + 5.8, 15.6), (25.6, 12.6, 0.42), 2, uv, col, uv_scale=0.4, rot_x=-0.22, seed=721)

    obj_core = ensure_obj("RM_Insula_Epic_Core", bm, mats)
    export_glb([obj_core], "rm_insula_core_epic.glb")

    # --- PART B: TOGGLEABLE SOUTH EXTERIOR FACADE SHELL (`rm_insula_facade_epic.glb`) ---
    reset_scene()
    mats_f = ["mat_rm_brick", "mat_rm_travertine", "mat_rm_terracotta", "mat_rm_dark_wood"]
    bm_f = bmesh.new()
    uv_f, col_f = setup_layers(bm_f)
    fy_w = iy - idp * 0.5 + 0.42
    for fi, (fz0, fh) in enumerate(floors):
        if fi == 0:
            add_roman_arch_bay(bm_f, ix - 7.2, fy_w, fz0, 7.6, 0.84, fh, 4.4, 2.4, 1, 1, uv_f, col_f, seed=730)
            add_roman_arch_bay(bm_f, ix + 0.1, fy_w, fz0, 6.8, 0.84, fh, 4.0, 2.4, 1, 1, uv_f, col_f, seed=731)
        else:
            nb = 4; bw = iw / nb
            for bi in range(nb):
                add_roman_arch_bay(bm_f, ix - iw * 0.5 + (bi + 0.5) * bw, fy_w, fz0, bw, 0.84, fh,
                                   bw * 0.46, fh * 0.56, 0, 1, uv_f, col_f, seed=740 + fi * 10 + bi)
            add_box(bm_f, (ix, fy_w - 0.28, fz0 + fh - 0.12), (iw + 0.6, 0.50, 0.30), 1, uv_f, col_f, uv_scale=0.45, seed=780 + fi)
        if fi == 1:
            add_box(bm_f, (ix - 2.0, fy_w - 1.1, fz0 + 0.18), (iw * 0.72, 1.7, 0.28), 1, uv_f, col_f, seed=786)
            add_box(bm_f, (ix - 2.0, fy_w - 1.85, fz0 + 0.84), (iw * 0.72, 0.18, 1.06), 3, uv_f, col_f, seed=787)
    add_box(bm_f, (ix, iy - idp * 0.25, rz + 1.45), (iw + 1.8, idp * 0.58, 0.42), 2, uv_f, col_f, uv_scale=0.4, rot_x=0.24, seed=790)

    obj_fac = ensure_obj("RM_Insula_Epic_Facade", bm_f, mats_f)
    export_glb([obj_fac], "rm_insula_facade_epic.glb")


# ==============================================================================
# 5. BASALT STREET, PUBLIC FOUNTAIN & LUXURY 16-COLUMN MOSAIC DOMUS (`rm_domus_street_epic.glb`)
# ==============================================================================
def build_rm_domus_street_epic():
    reset_scene()
    mats = ["mat_rm_basalt", "mat_rm_travertine", "mat_rm_brick", "mat_rm_terracotta",
            "mat_rm_mosaic", "mat_rm_dark_wood", "mat_rm_bronze", "mat_rm_plaster_in"]
    bm = bmesh.new()
    uv, col = setup_layers(bm)

    # Full Roman City Ground Surface Paving Slab (X in [-82..+82], Y_bl in [-78..+94])
    add_box(bm, (0.0, 8.0, 0.08), (163.8, 171.8, 0.18), 0, uv, col, uv_scale=0.22, seed=800)

    # Main Polygonal Basalt Avenue (Via, X = -6..+8, Y_bl = -78..+12) + Raised Travertine Sidewalks!
    for sxc in (-6.5, 8.5):
        add_box(bm, (sxc, -33.0, 0.30), (2.4, 90.0, 0.46), 1, uv, col, uv_scale=0.32, seed=805)
    # Authentic Roman Pedestrian Stepping Stones (过街踏步石!)
    for sy_s in (-66.0, -48.0, -28.0, -2.0):
        for sxs in (-2.2, 1.0, 4.2):
            add_box(bm, (sxs, sy_s, 0.28), (1.3, 0.85, 0.36), 0, uv, col, uv_scale=0.65, taper_top=0.86, seed=810 + int(sxs))

    # Public Roman Lion-Spout Street Fountain (Nymphaeum, X = +9.6, Y_bl = -54.0!)
    add_box(bm, (9.6, -54.0, 0.78), (2.8, 3.0, 1.05), 1, uv, col, uv_scale=0.5, seed=815)
    add_box(bm, (10.5, -54.0, 1.85), (0.72, 1.7, 1.75), 1, uv, col, uv_scale=0.55, seed=816)
    add_box(bm, (10.0, -54.0, 1.75), (0.42, 0.42, 0.34), 6, uv, col, uv_scale=1.0, seed=817)

    # --- LUXURY 16-COLUMN PERISTYLE COURTYARD HOUSE (Domus 列柱围廊中庭豪宅, X = +40, Y_bl = -48, 34m x 30m!) ---
    dx, dy = 40.0, -48.0
    dw, dd = 34.0, 30.0
    wh = 5.4
    add_box(bm, (dx, dy, 0.26), (dw, dd, 0.40), 1, uv, col, uv_scale=0.35, seed=820)

    # Huge Open-Air Geometric Stone Tesserae Mosaic Peristyle Courtyard (20m x 18m!)
    mf = add_box(bm, (dx, dy, 0.48), (20.4, 18.4, 0.12), 4, uv, col, uv_scale=0.1,
                 b_tint=(0.95, 0.93, 0.89), t_tint=(1.03, 1.01, 0.97), seed=821)
    for f in mf:
        if f.normal.z > 0.8:
            for lp in f.loops:
                lp[uv].uv = ((lp.vert.co.x - (dx - 10.2)) / 20.4, (lp.vert.co.y - (dy - 9.2)) / 18.4)

    # Recessed Marble Impluvium Rain-Catching Pool Rim (7.8m x 6.8m)
    for ox, oy, sx, sy in ((0, -3.45, 8.2, 0.48), (0, 3.45, 8.2, 0.48), (-3.95, 0, 0.48, 7.2), (3.95, 0, 0.48, 7.2)):
        add_box(bm, (dx + ox, dy + oy, 0.68), (sx, sy, 0.42), 1, uv, col, uv_scale=0.65, seed=825)

    # 16 Fluted Corinthian Travertine Columns wrapping the Peristyle Colonnade (5 x 5 perimeter = 16 columns!)
    cxs = [dx - 8.2 + i * 4.1 for i in range(5)]
    cys = [dy - 7.4 + j * 3.7 for j in range(5)]
    for ix_c, px in enumerate(cxs):
        for iy_c, py in enumerate(cys):
            if ix_c in (0, 4) or iy_c in (0, 4):
                add_greek_column(bm, px, py, 0.52, 4.6, 0.32, 1, uv, col, fluted=True, seed=830 + ix_c * 7 + iy_c)

    # Surrounding Domus Wings + Tablinum Ancestral Bust Gallery (家史与祖先塑像凹室!)
    add_box(bm, (dx, dy + 12.2, 0.46 + wh * 0.5), (dw, 5.2, wh), 2, uv, col, uv_scale=0.30, seed=850)
    add_box(bm, (dx, dy + 9.5, 2.8), (8.6, 0.36, 4.4), 7, uv, col, uv_scale=0.45, seed=851)
    for bxo in (-2.8, -0.95, 0.95, 2.8):
        add_box(bm, (dx + bxo, dy + 9.1, 1.3), (0.64, 0.64, 1.45), 1, uv, col, uv_scale=0.85, seed=852)
        add_box(bm, (dx + bxo, dy + 9.1, 2.32), (0.44, 0.40, 0.62), 6, uv, col, uv_scale=1.0, taper_top=0.72, seed=853)
    add_box(bm, (dx + 14.2, dy, 0.46 + wh * 0.5), (5.2, dd - 10.0, wh), 2, uv, col, uv_scale=0.30, seed=854)
    add_roman_arch_bay(bm, dx - 14.2, dy, 0.46, 8.4, 4.8, wh, 3.4, 3.0, 2, 1, uv, col, rot_z=math.pi * 0.5, seed=855)
    add_box(bm, (dx - 14.2, dy + 7.2, 0.46 + wh * 0.5), (4.8, 6.4, wh), 2, uv, col, uv_scale=0.30, seed=856)
    add_box(bm, (dx - 14.2, dy - 7.2, 0.46 + wh * 0.5), (4.8, 6.4, wh), 2, uv, col, uv_scale=0.30, seed=857)
    # Low South Viewing Wall so South cameras see straight into the sunlit mosaic peristyle!
    add_box(bm, (dx - 9.8, dy - 14.5, 1.5), (12.8, 0.78, 2.1), 2, uv, col, uv_scale=0.35, seed=858)
    add_box(bm, (dx + 9.8, dy - 14.5, 1.5), (12.8, 0.78, 2.1), 2, uv, col, uv_scale=0.35, seed=859)

    # Inward-sloping Weathered Terracotta Compluvium Roofs
    add_box(bm, (dx, dy + 11.0, 6.5), (dw + 1.2, 8.4, 0.40), 3, uv, col, uv_scale=0.4, rot_x=0.22, seed=860)
    add_box(bm, (dx + 12.8, dy + 0.6, 6.5), (8.4, dd - 2.4, 0.40), 3, uv, col, uv_scale=0.4, rot_y=-0.22, seed=861)
    add_box(bm, (dx - 12.8, dy + 0.6, 6.5), (8.4, dd - 2.4, 0.40), 3, uv, col, uv_scale=0.4, rot_y=0.22, seed=862)

    obj = ensure_obj("RM_Street_And_Luxury_Domus", bm, mats)
    export_glb([obj], "rm_domus_street_epic.glb")


# ==============================================================================
# 6. 9.5m DEEP GEOLOGICAL CUTAWAY + CLOACA MAXIMA SEWER + LEAD PIPES (`rm_underground_epic.glb`)
# ==============================================================================
def build_rm_underground_epic():
    reset_scene()
    mats = ["mat_rm_strata", "mat_rm_sewer_stone", "mat_rm_travertine", "mat_rm_lead_pipe",
            "mat_rm_bronze", "mat_rm_lantern"]
    bm = bmesh.new()
    uv, col = setup_layers(bm)

    # Rome Diorama Cutaway Plinth: X in [-82..+82], Y_bl in [-78..+94], Z in [-10.0..0.0]
    # Main Cloaca Maxima Tunnel runs straight beneath the Basalt Avenue along X = +1.0m, Y_bl = -78.2..+20.0!
    # Inner span = 5.6m (X in [-1.8..+3.8]), floor Z = -8.2m, vault spring Z = -4.8m, crown Z = -2.0m!

    # Deep Volcanic Tuff Bedrock Floor (Z = -10.5..-8.2)
    add_box(bm, (0.0, 8.0, -9.35), (164.2, 172.2, 2.3), 0, uv, col, uv_scale=0.14,
            b_tint=(0.42, 0.39, 0.35), t_tint=(0.68, 0.64, 0.58), seed=900)

    # West Geological Cutaway Mass (X = -82..-2.2, split at Tributary Sewer Y = -42!)
    add_box(bm, (-42.1, -61.5, -4.1), (79.8, 33.0, 8.2), 0, uv, col, uv_scale=0.15, seed=901)
    add_box(bm, (-42.1,  27.5, -4.1), (79.8, 133.0, 8.2), 0, uv, col, uv_scale=0.15, seed=902)
    add_box(bm, (-42.1, -42.0, -1.2), (79.8, 6.0, 2.4),  0, uv, col, uv_scale=0.18, seed=903)

    # East Geological Cutaway Mass (X = +4.2..+82, Y_bl = -78..+94)
    add_box(bm, (43.1, 8.0, -4.1), (77.8, 172.0, 8.2), 0, uv, col, uv_scale=0.15, seed=904)
    # Earth Overburden directly above Cloaca Maxima Vault Crown
    add_box(bm, (1.0, 8.8, -0.95), (6.6, 170.4, 1.9), 0, uv, col, uv_scale=0.20, seed=905)

    # --- MONUMENTAL VAULTED CLOACA MAXIMA MAIN SEWER (X = +1.0, Y_bl = -78.4..+22.0) ---
    for sx in (-1, 1):
        add_box(bm, (1.0 + sx * 3.1, -28.0, -6.5), (0.85, 100.6, 3.6), 1, uv, col, uv_scale=0.32, seed=910 + sx)
        # Wide Raised Stone Maintenance Walkways (可供工匠并排行走清理维修!)
        add_box(bm, (1.0 + sx * 2.1, -28.0, -7.15), (1.15, 100.6, 2.1), 1, uv, col, uv_scale=0.38, seed=912 + sx)
    add_box(bm, (1.0, -28.0, -8.32), (3.2, 100.8, 0.42), 1, uv, col, uv_scale=0.38, seed=914)

    # Protective Stone Curbs along the South Basalt Street Edge overlooking the Geological Cutaway!
    for sx_b in (-6.5, 8.5):
        add_box(bm, (sx_b, -77.6, 0.65), (1.8, 0.45, 0.72), 2, uv, col, uv_scale=0.5, seed=915)
    # Protective Stone Safety Railings + Bronze Stanchions along Cloaca Maxima Twin Maintenance Walkways!
    for sx in (-1, 1):
        add_box(bm, (1.0 + sx * 1.56, -28.0, -5.85), (0.20, 99.6, 0.52), 2, uv, col, uv_scale=0.5, seed=915 + sx)
        # Carved Stone Maintenance Steps at South Cutaway Mouth leading onto inspection walkways!
        for st in range(5):
            add_box(bm, (1.0 + sx * 2.15, -77.4 + st * 0.55, -7.85 + st * 0.34), (1.05, 0.58, 0.36), 2, uv, col, uv_scale=0.6, seed=920 + st)

    # True Semicircular Stone-Voussoir Barrel Vault (ri = 2.8m, ro = 3.55m!)
    add_barrel_vault(bm, 1.0, -78.4, 22.0, -4.75, 2.80, 3.55, 1, uv, col, axis='Y', segs=20, seed=916)
    # Monumental Projecting Travertine Triple-Ring Cutaway Arch Portal at South Mouth (Y_bl = -78.6)!
    add_barrel_vault(bm, 1.0, -78.8, -77.9, -4.75, 2.75, 3.85, 2, uv, col, axis='Y', segs=20, seed=917)

    # Side Tributary Vaulted Sewer emerging cleanly on West Cutaway Face (X = -82.2, Y_bl = -42.0)
    add_barrel_vault(bm, -42.0, -82.3, -1.8, -5.2, 1.95, 2.65, 1, uv, col, axis='X', segs=14, seed=918)
    add_barrel_vault(bm, -42.0, -82.5, -81.7, -5.2, 1.92, 2.85, 2, uv, col, axis='X', segs=14, seed=919)

    # 6 Vertical Masonry Stormwater Drop Shafts + Street Bronze Grates
    for i, sy_p in enumerate((-70.0, -56.0, -40.0, -24.0, -8.0, 6.0)):
        add_box(bm, (1.0, sy_p, -1.15), (1.45, 1.45, 2.3), 1, uv, col, uv_scale=0.48, seed=925 + i)
        add_box(bm, (1.0, sy_p, 0.19), (1.35, 1.35, 0.10), 4, uv, col, uv_scale=1.0, seed=935 + i)

    # Warm Flickering Wall Torches lighting the Vaulted Sewer Interior!
    for i, ty_p in enumerate((-75.5, -69.0, -61.5, -53.0, -44.0)):
        for sx in (-1, 1):
            tx = 1.0 + sx * 2.55
            add_pipe(bm, (tx + sx * 0.22, ty_p, -4.8), (tx - sx * 0.18, ty_p, -4.15), 0.06, 6, 4, uv, col)
            add_box(bm, (tx - sx * 0.18, ty_p, -3.98), (0.22, 0.22, 0.34), 5, uv, col,
                    b_tint=(1.1, 0.82, 0.42), t_tint=(1.15, 0.98, 0.68), seed=945 + i)

    # --- EXPOSED PRESSURIZED LEAD WATER SUPPLY PIPES (供水铅管网 Fistulae) ---
    pipe_runs = [
        ((54.0, -20.0,  5.0), (54.0, -20.0, -1.6)),   # Drop from Castellum Aquae water tower!
        ((54.0, -20.0, -1.6), (54.0, -77.7, -1.6)),   # Trunk South to cutaway inspection plane
        ((54.0, -77.7, -1.6), (-32.0, -77.7, -1.6)),  # Long exposed horizontal lead main across South cutaway face!
        ((40.0, -77.7, -1.6), (40.0, -48.0, -1.6)),   # Branch -> Luxury Domus Impluvium!
        ((40.0, -48.0, -1.6), (40.0, -48.0,  0.2)),
        (( 9.6, -77.7, -1.6), ( 9.6, -54.0, -1.6)),   # Branch -> Public Lion-Spout Street Fountain!
        (( 9.6, -54.0, -1.6), ( 9.6, -54.0,  1.2)),
        ((-24.0, -77.7, -1.6), (-24.0, -46.0, -1.6)), # Branch -> 5-Story Insula Ground Cistern!
        ((-24.0, -46.0, -1.6), (-24.0, -46.0,  0.6)),
    ]
    for p0, p1 in pipe_runs:
        add_pipe(bm, p0, p1, 0.30, 10, 3, uv, col, tint=(0.68, 0.76, 0.84))
    for jx in (-24.0, -10.0, 9.6, 26.0, 40.0, 54.0):
        add_box(bm, (jx, -77.7, -1.6), (0.42, 0.80, 0.80), 4, uv, col, uv_scale=1.0, seed=960 + int(jx))
    # Underground Stone Distribution Vault beneath Castellum Aquae visible at South-East cutaway
    add_box(bm, (54.0, -76.8, -3.0), (4.6, 2.2, 3.8), 2, uv, col, uv_scale=0.4, seed=970)

    obj = ensure_obj("RM_Underground_Cloaca_Epic", bm, mats)
    export_glb([obj], "rm_underground_epic.glb")


# ==============================================================================
# 7. TRUE BOTANICAL RGBA ALPHA-CUTOUT MEDITERRANEAN CYPRESSES & UMBRELLA PINES (`rm_trees_epic.glb`)
#    ZERO BLOB/TURD ICOSPHERES EVER!! Multi-forked 3D trunks + curved RGBA botanical conifer frond cards!
# ==============================================================================
def add_curved_foliage_card_rm(bm, center, width, height, yaw, pitch, roll, bend, m_leaf, uv, col,
                               tint=(1.0, 1.0, 1.0), flip_u=False):
    R = Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(pitch, 3, 'X') @ Matrix.Rotation(roll, 3, 'Y')
    cv = Vector(center)
    grid = []
    for iz, tv in enumerate((0.0, 0.5, 1.0)):
        row = []
        lz = (tv - 0.5) * height
        for ix, tu in enumerate((0.0, 0.5, 1.0)):
            lx = (tu - 0.5) * width
            ly = bend * (1.0 - ((tu - 0.5) * 2.0) ** 2) + bend * 0.55 * (1.0 - ((tv - 0.5) * 2.0) ** 2)
            row.append(bm.verts.new(cv + (R @ Vector((lx, ly, lz)))))
        grid.append(row)
    u_vals = (1.0, 0.5, 0.0) if flip_u else (0.0, 0.5, 1.0)
    v_vals = (0.0, 0.5, 1.0)
    for iz in range(2):
        for ix in range(2):
            f = bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
            f.material_index = m_leaf
            uvs_q = [(u_vals[ix], v_vals[iz]), (u_vals[ix + 1], v_vals[iz]),
                     (u_vals[ix + 1], v_vals[iz + 1]), (u_vals[ix], v_vals[iz + 1])]
            zs_q = (v_vals[iz], v_vals[iz], v_vals[iz + 1], v_vals[iz + 1])
            for lp, uvp, zf in zip(f.loops, uvs_q, zs_q):
                lp[uv].uv = uvp
                ao = 0.72 + 0.34 * zf
                lp[col] = (min(1.15, tint[0] * ao), min(1.15, tint[1] * ao), min(1.15, tint[2] * ao), 1.0)


def add_italian_cypress(bm, cx, cy, z0, h, r, m_bark, m_leaf, uv, col, seed=1):
    """Authentic Feathery Mediterranean Italian Cypress (`地中海丝柏`) — central trunk + 12 overlapping vertical RGBA conifer plumes!"""
    rng = random.Random(seed)
    add_pipe(bm, (cx, cy, z0), (cx, cy, z0 + h * 0.72), r * 0.16, 6, m_bark, uv, col, tint=(0.66, 0.58, 0.50))
    base_tint = (rng.uniform(0.82, 1.02), rng.uniform(0.90, 1.08), rng.uniform(0.76, 0.94))
    # 3 vertical tiers of crossed feathery RGBA conifer plume cards tapering cleanly into a flame tip!
    for ti, (zf, wf, hf) in enumerate(((0.38, 2.2, 0.44), (0.62, 1.85, 0.42), (0.82, 1.25, 0.36))):
        for k in range(4):
            yaw = k * (math.pi * 0.25) + ti * 0.35 + rng.uniform(-0.15, 0.15)
            add_curved_foliage_card_rm(
                bm, (cx + math.cos(yaw) * r * 0.16, cy + math.sin(yaw) * r * 0.16, z0 + h * zf),
                r * wf, h * hf, yaw, rng.uniform(-0.08, 0.14), rng.uniform(-0.08, 0.08),
                0.18, m_leaf, uv, col, tint=base_tint, flip_u=(k % 2 == 1)
            )


def add_umbrella_pine(bm, cx, cy, z0, h, r, m_bark, m_leaf, uv, col, seed=1):
    """Iconic Multi-Forked Roman Stone / Umbrella Pine (`罗马伞松`) — tall gnarled trunk + broad layered RGBA pine-needle parasol!"""
    rng = random.Random(seed)
    p0 = Vector((cx, cy, z0))
    p_mid = Vector((cx + rng.uniform(-0.35, 0.35), cy + rng.uniform(-0.35, 0.35), z0 + h * 0.44))
    p_top = Vector((p_mid.x + rng.uniform(-0.35, 0.35), p_mid.y + rng.uniform(-0.35, 0.35), z0 + h * 0.68))
    add_pipe(bm, p0, p_mid, r * 0.12, 7, m_bark, uv, col, tint=(0.68, 0.58, 0.50))
    add_pipe(bm, p_mid, p_top, r * 0.09, 6, m_bark, uv, col, tint=(0.74, 0.64, 0.55))
    base_tint = (rng.uniform(0.86, 1.06), rng.uniform(0.92, 1.10), rng.uniform(0.76, 0.92))
    # 5 Diverging upper scaffold limbs holding a lush broad layered parasol of crossed RGBA pine-needle sprays!
    for pi in range(5):
        ang = pi * (2 * math.pi / 5.0) + rng.uniform(-0.25, 0.25)
        dist = r * rng.uniform(0.55, 0.85)
        p_b = Vector((p_top.x + math.cos(ang) * dist, p_top.y + math.sin(ang) * dist, p_top.z + h * rng.uniform(0.16, 0.24)))
        add_pipe(bm, p_top, p_b, r * 0.05, 5, m_bark, uv, col, tint=(0.74, 0.64, 0.55))
        # Outer rim vertical/tilted pine spray + broad horizontal aerial parasol canopy card!
        add_curved_foliage_card_rm(bm, p_b, r * 1.15, h * 0.28, ang + math.pi * 0.5, rng.uniform(0.35, 0.72), rng.uniform(-0.15, 0.15),
                                   0.24, m_leaf, uv, col, tint=base_tint, flip_u=(pi % 2 == 0))
        add_curved_foliage_card_rm(bm, p_top.lerp(p_b, 0.75) + Vector((0, 0, h * 0.08)), r * 1.25, r * 1.15,
                                   ang, 1.22 + rng.uniform(-0.14, 0.14), rng.uniform(-0.15, 0.15),
                                   0.28, m_leaf, uv, col, tint=(min(1.16, base_tint[0] * 1.06), min(1.16, base_tint[1] * 1.06), base_tint[2]))
    # Sunlit central crown cap cards
    for ci in range(3):
        ang = ci * (math.pi / 3.0)
        add_curved_foliage_card_rm(bm, (p_top.x, p_top.y, z0 + h * 0.94), r * 1.45, r * 1.35, ang, 1.30, 0.0,
                                   0.32, m_leaf, uv, col, tint=(min(1.18, base_tint[0] * 1.08), min(1.18, base_tint[1] * 1.08), base_tint[2]),
                                   flip_u=(ci % 2 == 1))


def build_rm_trees_epic():
    reset_scene()
    mats = ["mat_rm_bark", "mat_rm_cypress", "mat_rm_pine"]
    bm = bmesh.new()
    uv, col = setup_layers(bm)

    cypresses = [
        (24.0, 38.0, 2.2, 8.2, 1.15), (26.5, 48.0, 3.2, 8.8, 1.20), (28.0, 60.0, 3.0, 8.4, 1.15),
        (68.0, 38.0, 2.4, 8.5, 1.15), (70.0, 50.0, 3.0, 9.0, 1.22), (65.0, 64.0, 2.8, 8.2, 1.12),
        (40.0, 72.0, 2.5, 8.0, 1.10), (54.0, 72.0, 2.5, 8.4, 1.14),
        (-68.0, 32.0, 0.1, 8.4, 1.15), (-68.0, 56.0, 0.1, 8.8, 1.20), (-52.0, 74.0, 0.1, 8.2, 1.12),
        (-22.0, 14.0, 0.1, 7.6, 1.05), (-48.0, 10.0, 0.1, 8.0, 1.10),
        (64.0, -34.0, 0.1, 7.8, 1.08), (64.0, -52.0, 0.1, 8.2, 1.12), (64.0, -66.0, 0.1, 7.6, 1.06),
        (16.0, -66.0, 0.1, 7.2, 1.02), (-42.0, -66.0, 0.1, 7.4, 1.04), (-70.0, -28.0, 0.1, 7.8, 1.06),
    ]
    for i, (tx, ty, tz, th, tr) in enumerate(cypresses):
        add_italian_cypress(bm, tx, ty, tz, th, tr, 0, 1, uv, col, seed=1050 + i * 13)

    pines = [
        (18.0, 32.0, 0.1, 10.2, 3.8), (72.0, 24.0, 0.1, 10.8, 4.0),
        (-66.0, 12.0, 0.1, 9.8, 3.6), (-14.0, 76.0, 0.1, 10.4, 3.9),
        (68.0, -18.0, 0.1, 9.6, 3.5), (-72.0, -54.0, 0.1, 9.4, 3.4),
    ]
    for i, (tx, ty, tz, th, tr) in enumerate(pines):
        add_umbrella_pine(bm, tx, ty, tz, th, tr, 0, 2, uv, col, seed=1150 + i * 19)

    obj = ensure_obj("RM_Trees_Epic", bm, mats)
    export_glb([obj], "rm_trees_epic.glb")


if __name__ == "__main__":
    build_rm_colosseum_epic()
    build_rm_forum_arch_pantheon()
    build_rm_aqueduct_epic()
    build_rm_insula_epic()
    build_rm_domus_street_epic()
    build_rm_underground_epic()
    build_rm_trees_epic()
    print("=== ALL EPIC ANCIENT ROME GLBS EXPORTED SUCCESSFULLY ===")
