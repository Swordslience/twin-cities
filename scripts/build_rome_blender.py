"""
Blender 5.2 Parametric Hero Architecture Builder — Part ②《双城纪》
WESTERN DIORAMA: Ancient Rome 3-Layer Vertical Cutaway Quarter (永恒之城·古罗马“天—地—地下”三层纵剖街区)
- Centered at X = +44.0m (Blender Y = -Three.js Z; Blender Z = Three.js Y)
  - South Cutaway Front Face: Three.js Z = +36m -> Blender Y = -36m
  - LAYER 3 (Underground, Z = -8.5..0.0m): Geological strata cutaway + vaulted Cloaca Maxima stone sewer
    with raised maintenance walkways & street stormwater drop shafts + pressurized lead supply pipes (fistulae).
  - LAYER 2 (Ground, Z = 0.0..18.8m): Polygonal basalt Roman street (Via) + stepping stones + street fountain +
    5-story CUTAWAY Roman Composite Apartment (Insula Arriana Polliana: core + toggleable facade, ground shops,
    painted CIL IV 138 Latin rental fresco pier, concrete+arches+Greek pilasters, upward ceiling compression) +
    Greco-Roman Columned Peristyle Courtyard House (Domus with mosaic floor & impluvium pool).
  - LAYER 1 (Sky, Z = +7.5..21.5m): Monumental 2-tier travertine arched Aqueduct with water channel +
    Castellum Aquae cistern tower + hilltop Greco-Roman Peripteral Temple + curved 3-tier Amphitheater arcade!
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

RX = 44.0  # Western Diorama X center in world meters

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
    "mat_rm_awning":       (0.74, 0.26, 0.18, 1.0),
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
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"[ROME GLB OK] {filename} ({size_kb:.1f} KB)")


def setup_bm_layers(bm):
    uv_layer = bm.loops.layers.uv.verify()
    col_layer = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
    return uv_layer, col_layer


def apply_box_uv_and_weathering(faces, uv_layer, col_layer, uv_scale=0.35,
                                base_z=0.0, top_z=8.0, base_tint=(0.74, 0.72, 0.68),
                                top_tint=(1.04, 1.02, 0.98), noise_amp=0.045, seed=1):
    rng = random.Random(seed)
    span = max(top_z - base_z, 0.25)
    for f in faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        fj = rng.uniform(-noise_amp, noise_amp)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)
            t = max(0.0, min(1.0, (co.z - base_z) / span))
            r = base_tint[0] + (top_tint[0] - base_tint[0]) * (t ** 0.7) + fj
            g = base_tint[1] + (top_tint[1] - base_tint[1]) * (t ** 0.7) + fj
            b = base_tint[2] + (top_tint[2] - base_tint[2]) * (t ** 0.7) + fj
            if n.z < -0.45:
                r *= 0.70; g *= 0.69; b *= 0.68
            loop[col_layer] = (max(0.15, min(1.15, r)), max(0.15, min(1.15, g)), max(0.15, min(1.15, b)), 1.0)


def add_box(bm, center, size, mat_idx, uv, col, uv_scale=0.35, taper_top=1.0,
            base_tint=(0.76, 0.74, 0.70), top_tint=(1.03, 1.01, 0.97),
            rot_z=0.0, rot_x=0.0, rot_y=0.0, seed=1, chip=0.0):
    cx, cy, cz = center
    sx, sy, sz = size
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    rng = random.Random(seed)
    R = Matrix.Rotation(rot_z, 3, 'Z') @ Matrix.Rotation(rot_y, 3, 'Y') @ Matrix.Rotation(rot_x, 3, 'X')
    for v in verts:
        x, y, z = v.co.x * sx, v.co.y * sy, v.co.z * sz
        if z > 0 and taper_top != 1.0:
            x *= taper_top; y *= taper_top
        if chip > 0:
            x += rng.uniform(-chip, chip); y += rng.uniform(-chip, chip); z += rng.uniform(-chip * 0.5, chip * 0.5)
        p = R @ Vector((x, y, z))
        v.co = Vector((cx + p.x, cy + p.y, cz + p.z))
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    bm.normal_update()
    apply_box_uv_and_weathering(faces, uv, col, uv_scale=uv_scale,
                                base_z=cz - sz * 0.5, top_z=cz + sz * 0.5,
                                base_tint=base_tint, top_tint=top_tint, seed=seed)
    return faces


def add_pipe_segment(bm, p0, p1, radius, segs, mat_idx, uv, col, tint=(0.82, 0.86, 0.90), seed=1):
    """Build a 3D cylindrical Roman lead water pipe (fistula) between any two 3D points!"""
    v0, v1 = Vector(p0), Vector(p1)
    d = v1 - v0
    length = d.length
    if length < 0.05:
        return
    mid = (v0 + v1) * 0.5
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs,
                                radius1=radius, radius2=radius, depth=length)
    verts = res["verts"]
    quat = Vector((0, 0, 1)).rotation_difference(d.normalized())
    R = quat.to_matrix()
    for v in verts:
        v.co = mid + (R @ v.co)
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
        for lp in f.loops:
            lp[uv].uv = (lp.vert.co.x * 0.8, lp.vert.co.z * 0.8)
            lp[col] = (tint[0], tint[1], tint[2], 1.0)


def add_greek_column(bm, cx, cy, z_base, height, radius, mat_idx, uv, col, fluted=True, seed=1):
    """Parametric Classical Greek/Roman Column with stepped Attic base, fluted shaft, and carved echinus/abacus capital!"""
    # Molded square plinth & torus base
    add_box(bm, (cx, cy, z_base + 0.12), (radius * 2.7, radius * 2.7, 0.24), mat_idx, uv, col, uv_scale=0.8, seed=seed)
    add_box(bm, (cx, cy, z_base + 0.29), (radius * 2.35, radius * 2.35, 0.12), mat_idx, uv, col, uv_scale=0.8, seed=seed + 1)

    shaft_h = max(0.5, height - 0.72)
    shaft_z0 = z_base + 0.35
    segs = 16 if fluted else 10
    n_rings = 6
    rings = []
    rng = random.Random(seed)
    for ir in range(n_rings + 1):
        t = ir / n_rings
        z = shaft_z0 + t * shaft_h
        # Authentic classical entasis (slight swelling at 1/3 height, tapering toward top)
        r_ent = radius * (1.0 + 0.04 * math.sin(t * math.pi) - 0.13 * t)
        ring = []
        for k in range(segs):
            ang = k * (2 * math.pi / segs)
            # Crisp concave vertical fluting ridges on alternating vertices!
            flute = 0.92 if (fluted and k % 2 == 1) else 1.0
            vx = cx + math.cos(ang) * r_ent * flute
            vy = cy + math.sin(ang) * r_ent * flute
            ring.append(bm.verts.new((vx, vy, z)))
        rings.append(ring)

    faces = []
    for ir in range(n_rings):
        for k in range(segs):
            kn = (k + 1) % segs
            f = bm.faces.new((rings[ir][k], rings[ir][kn], rings[ir + 1][kn], rings[ir + 1][k]))
            f.material_index = mat_idx
            faces.append(f)
    bm.normal_update()
    for f in faces:
        fj = rng.uniform(-0.03, 0.03)
        for lp in f.loops:
            co = lp.vert.co
            ang = math.atan2(co.y - cy, co.x - cx)
            t = max(0.0, min(1.0, (co.z - shaft_z0) / shaft_h))
            lp[uv].uv = ((ang / (2 * math.pi) + 0.5) * 1.6, (co.z - shaft_z0) * 0.45)
            # Weathered damp base & sunlit stone capital
            w = 0.78 + 0.26 * t + fj
            lp[col] = (w, w * 0.98, w * 0.94, 1.0)

    # Flared Corinthian/Ionic Capital + Abacus
    cap_z = shaft_z0 + shaft_h
    add_box(bm, (cx, cy, cap_z + 0.14), (radius * 2.15, radius * 2.15, 0.24), mat_idx, uv, col,
            uv_scale=0.8, taper_top=1.22, seed=seed + 5)
    add_box(bm, (cx, cy, cap_z + 0.30), (radius * 2.75, radius * 2.75, 0.14), mat_idx, uv, col,
            uv_scale=0.8, seed=seed + 6)


def add_roman_arch_bay(bm, cx, cy, z_base, bay_w, depth, total_h, opening_w, spring_h,
                       mat_wall, mat_voussoir, uv, col, rot_z=0.0, seed=1):
    """
    True Parametric Roman Semicircular Stone/Brick Arch Bay (真半圆楔形拱石拱券 + 墙垛)!
    Oriented along local X (width = bay_w), thickness along local Y (depth), centered at (cx, cy).
    """
    R = Matrix.Rotation(rot_z, 3, 'Z')
    c_vec = Vector((cx, cy, 0.0))

    def place_local(lx, ly, lz, sx, sy, sz, m_idx, local_ry=0.0, s_off=0, b_tint=(0.76, 0.74, 0.70)):
        # Transform local box into world rotated by rot_z
        res = bmesh.ops.create_cube(bm, size=1.0)
        verts = res["verts"]
        R_loc = Matrix.Rotation(local_ry, 3, 'Y')
        for v in verts:
            p = R_loc @ Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
            p += Vector((lx, ly, lz))
            pw = R @ Vector((p.x, p.y, 0.0))
            v.co = Vector((c_vec.x + pw.x, c_vec.y + pw.y, p.z))
        faces = list({f for v in verts for f in v.link_faces})
        for f in faces:
            f.material_index = m_idx
        bm.normal_update()
        apply_box_uv_and_weathering(faces, uv, col, uv_scale=0.32,
                                    base_z=z_base, top_z=z_base + total_h,
                                    base_tint=b_tint, top_tint=(1.04, 1.02, 0.98), seed=seed + s_off)

    pier_w = max(0.28, (bay_w - opening_w) * 0.5)
    r_arch = opening_w * 0.5
    spring_z = z_base + spring_h

    # Left & Right supporting masonry piers up to full total_h
    for sx in (-1, 1):
        px = sx * (r_arch + pier_w * 0.5)
        place_local(px, 0.0, z_base + total_h * 0.5, pier_w, depth, total_h, mat_wall, s_off=sx + 10)
        # Impost capital molding at arch spring line!
        place_local(px, 0.0, spring_z, pier_w + 0.16, depth + 0.18, 0.22, mat_voussoir, s_off=sx + 20)

    # Semicircular Voussoir Stone Ring + Spandrel Masonry Fill above the Arch!
    n_seg = 12
    v_thick = max(0.32, min(0.68, r_arch * 0.22))
    for i in range(n_seg):
        a0 = math.pi * (i / n_seg)
        a1 = math.pi * ((i + 1) / n_seg)
        am = (a0 + a1) * 0.5
        # True radial voussoir wedge stone (楔形拱石 + 拱心石突出!)
        r_mid = r_arch + v_thick * 0.5
        vx = math.cos(am) * r_mid
        vz = spring_z + math.sin(am) * r_mid
        arc_w = (math.pi * r_mid / n_seg) * 1.08
        is_keystone = (i in (n_seg // 2 - 1, n_seg // 2))
        vd = depth + (0.18 if is_keystone else 0.08)
        vh = v_thick * (1.22 if is_keystone else 1.0)
        place_local(vx, 0.0, vz, vh, vd, arc_w, mat_voussoir, local_ry=-am, s_off=40 + i,
                    b_tint=(0.80, 0.78, 0.74))

        # Spandrel masonry above the arch curve up to total_h
        x0 = math.cos(a1) * r_arch
        x1 = math.cos(a0) * r_arch
        xm = (x0 + x1) * 0.5
        xw = abs(x1 - x0) * 1.08
        arch_top_z = spring_z + math.sin(am) * (r_arch + v_thick * 0.72)
        sp_h = (z_base + total_h) - arch_top_z
        if sp_h > 0.12 and xw > 0.08:
            place_local(xm, 0.0, arch_top_z + sp_h * 0.5, xw, depth * 0.96, sp_h, mat_wall, s_off=70 + i)


def add_roman_barrel_vault(bm, cx, y0, y1, z_spring, inner_r, outer_r, mat_idx, uv, col,
                           axis='Y', segs=16, seed=1):
    """True 3D Semicircular Stone-Voussoir Barrel Vault (古罗马地下大下水道石砌筒拱!)."""
    length = abs(y1 - y0)
    n_len = max(6, int(length / 4.0))
    rng = random.Random(seed)
    verts_in = []
    verts_out = []
    for il in range(n_len + 1):
        t = il / n_len
        pos = y0 + (y1 - y0) * t
        ri, ro = [], []
        for k in range(segs + 1):
            ang = math.pi * (k / segs)
            ca, sa = math.cos(ang), math.sin(ang)
            if axis == 'Y':
                ri.append(bm.verts.new((cx + ca * inner_r, pos, z_spring + sa * inner_r)))
                ro.append(bm.verts.new((cx + ca * outer_r, pos, z_spring + sa * outer_r)))
            else:
                ri.append(bm.verts.new((pos, cx + ca * inner_r, z_spring + sa * inner_r)))
                ro.append(bm.verts.new((pos, cx + ca * outer_r, z_spring + sa * outer_r)))
        verts_in.append(ri)
        verts_out.append(ro)

    faces = []
    for il in range(n_len):
        for k in range(segs):
            # Inner vault soffit (visible from inside sewer & cutaway portal!)
            f1 = bm.faces.new((verts_in[il][k], verts_in[il + 1][k], verts_in[il + 1][k + 1], verts_in[il][k + 1]))
            # Outer vault extrados
            f2 = bm.faces.new((verts_out[il][k], verts_out[il][k + 1], verts_out[il + 1][k + 1], verts_out[il + 1][k]))
            f1.material_index = mat_idx
            f2.material_index = mat_idx
            faces.extend([f1, f2])
    # Cap both cutaway end rings (showing bold stone voussoir thickness right at the South cross-section!)
    for end_il, flip in ((0, False), (n_len, True)):
        for k in range(segs):
            a, b = verts_in[end_il][k], verts_in[end_il][k + 1]
            c, d = verts_out[end_il][k + 1], verts_out[end_il][k]
            f = bm.faces.new((a, b, c, d) if not flip else (d, c, b, a))
            f.material_index = mat_idx
            faces.append(f)

    bm.normal_update()
    for f in faces:
        fj = rng.uniform(-0.04, 0.04)
        for lp in f.loops:
            co = lp.vert.co
            lp[uv].uv = ((co.x + co.y) * 0.42, co.z * 0.48)
            # Damp mossy darkening near sewer waterline, lighter stone higher on arch crown
            t = max(0.0, min(1.0, (co.z - (z_spring - 1.0)) / (outer_r + 1.2)))
            r = 0.62 + 0.36 * t + fj
            g = 0.66 + 0.32 * t + fj
            b = 0.58 + 0.30 * t + fj
            lp[col] = (max(0.2, min(1.1, r)), max(0.2, min(1.1, g)), max(0.2, min(1.1, b)), 1.0)


# ==============================================================================
# 1. UNDERGROUND LAYER: GEOLOGICAL CUTAWAY + CLOACA MAXIMA + LEAD PIPES (`rm_underground.glb`)
# ==============================================================================
def build_rm_underground():
    reset_scene()
    mats = ["mat_rm_strata", "mat_rm_sewer_stone", "mat_rm_travertine", "mat_rm_lead_pipe",
            "mat_rm_bronze", "mat_rm_lantern"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # Rome Diorama footprint: X in [12..76] (width 64m), Y_bl in [-36..+38] (length 74m)
    # Main Cloaca Maxima Tunnel runs North-South at X = 36.0m (right beneath the Basalt Via!),
    # inner width = 4.6m (X in [33.7..38.3]), floor Z = -7.0m, vault spring Z = -4.2m, crown Z = -1.9m!

    # Deep Volcanic Tuff Bedrock Floor beneath entire diorama (Z = -9.2..-7.0)
    add_box(bm, (RX, 1.0, -8.1), (64.2, 74.2, 2.2), 0, uv, col, uv_scale=0.16,
            base_tint=(0.45, 0.42, 0.38), top_tint=(0.70, 0.65, 0.58), seed=1)

    # West Geological Cutaway Mass (X = 12.0..33.4, leaving clean open cutaway window for Tributary Sewer at Y_bl = -16.0!)
    # Split West mass South & North of Tributary Sewer (Y_bl in [-18.2..-13.8]) so side cutaway tunnel opens cleanly to X = 12!
    add_box(bm, (22.7, -27.1, -3.5), (21.4, 17.8, 7.0), 0, uv, col, uv_scale=0.18,
            base_tint=(0.52, 0.46, 0.40), top_tint=(0.88, 0.84, 0.76), seed=2)
    add_box(bm, (22.7, 12.1, -3.5), (21.4, 51.8, 7.0), 0, uv, col, uv_scale=0.18,
            base_tint=(0.52, 0.46, 0.40), top_tint=(0.88, 0.84, 0.76), seed=3)
    # Earth bridge above Tributary Sewer (Z = -2.2..0.0)
    add_box(bm, (22.7, -16.0, -1.1), (21.4, 4.4, 2.2), 0, uv, col, uv_scale=0.2, seed=4)

    # East Geological Cutaway Mass (X = 38.6..76.0, Y_bl = -36.0..+38.0)
    add_box(bm, (57.3, 1.0, -3.5), (37.4, 74.0, 7.0), 0, uv, col, uv_scale=0.18,
            base_tint=(0.52, 0.46, 0.40), top_tint=(0.88, 0.84, 0.76), seed=5)

    # Earth Overburden above Cloaca Maxima Vault Crown (X = 33.4..38.6, Z = -1.65..0.0)
    # Left slightly recessed at South cutaway face (Y_bl = -35.4) so the stone voussoir arch protrudes heroically!
    add_box(bm, (36.0, 1.3, -0.82), (5.4, 73.4, 1.65), 0, uv, col, uv_scale=0.22, seed=6)

    # --- MAIN CLOACA MAXIMA VAULTED STONE SEWER (X = 36.0, Y_bl = -36.2..+36.5) ---
    # Side vertical damp mossy stone channel walls (Z = -7.0..-4.0)
    for sx in (-1, 1):
        wx = 36.0 + sx * 2.45
        add_box(bm, (wx, 0.0, -5.5), (0.68, 72.8, 3.0), 1, uv, col, uv_scale=0.38,
                base_tint=(0.48, 0.54, 0.46), top_tint=(0.86, 0.84, 0.78), seed=10 + sx)
        # Raised stone maintenance walkways flanking the sewage channel (检修步道!)
        walk_x = 36.0 + sx * 1.68
        add_box(bm, (walk_x, 0.0, -6.1), (0.86, 72.8, 1.75), 1, uv, col, uv_scale=0.45,
                base_tint=(0.54, 0.58, 0.50), top_tint=(0.88, 0.86, 0.80), seed=12 + sx)
    # Sunken dark stone channel bed (X = 34.7..37.3, Z = -7.0)
    add_box(bm, (36.0, 0.0, -7.12), (2.7, 73.0, 0.36), 1, uv, col, uv_scale=0.42,
            base_tint=(0.38, 0.42, 0.38), top_tint=(0.56, 0.58, 0.54), seed=14)

    # True Semicircular Stone-Voussoir Barrel Vault (inner_r = 2.2m, outer_r = 2.85m!)
    add_roman_barrel_vault(bm, 36.0, -36.2, 36.5, -4.15, 2.22, 2.88, 1, uv, col, axis='Y', segs=18, seed=20)
    # Bold projecting Travertine Portal Arch Collar at the South Cutaway Mouth (Y_bl = -36.15)!
    add_roman_barrel_vault(bm, 36.0, -36.45, -35.75, -4.15, 2.18, 3.05, 2, uv, col, axis='Y', segs=18, seed=21)

    # --- TRIBUTARY SIDE SEWER CUTAWAY (Y_bl = -16.0, X = 11.8..34.2) ---
    add_roman_barrel_vault(bm, -16.0, 11.75, 34.2, -4.6, 1.55, 2.08, 1, uv, col, axis='X', segs=14, seed=25)
    add_roman_barrel_vault(bm, -16.0, 11.6, 12.2, -4.6, 1.52, 2.22, 2, uv, col, axis='X', segs=14, seed=26)
    for sy in (-1, 1):
        add_box(bm, (23.0, -16.0 + sy * 1.78, -5.8), (22.4, 0.55, 2.4), 1, uv, col, uv_scale=0.4, seed=27 + sy)

    # --- VERTICAL MASONRY STORMWATER DROP SHAFTS (街道雨水竖井) + BRONZE GRATES ---
    for i, sy_pos in enumerate((-30.0, -21.0, -9.0, 6.0, 20.0)):
        # Masonry shaft rim descending from street (Z=0.0) into sewer crown (Z=-1.9)
        add_box(bm, (36.0, sy_pos, -1.05), (1.15, 1.15, 2.1), 1, uv, col, uv_scale=0.5, seed=30 + i)
        # Ornate bronze street drain grate on road surface
        add_box(bm, (36.0, sy_pos, 0.17), (1.05, 1.05, 0.08), 4, uv, col, uv_scale=1.0, seed=40 + i)

    # Glowing Inspection Torches mounted along Cloaca Maxima South mouth so interior gleams cinematically!
    for i, ty_pos in enumerate((-34.2, -29.5, -24.0, -18.5)):
        for sx in (-1, 1):
            tx = 36.0 + sx * 2.02
            add_pipe_segment(bm, (tx + sx * 0.18, ty_pos, -4.3), (tx - sx * 0.14, ty_pos, -3.75), 0.05, 6, 4, uv, col)
            add_box(bm, (tx - sx * 0.14, ty_pos, -3.62), (0.18, 0.18, 0.28), 5, uv, col,
                    base_tint=(1.1, 0.8, 0.4), top_tint=(1.15, 0.98, 0.65), seed=50 + i)

    # --- PRESSURIZED LEAD WATER SUPPLY PIPES (供水铅管网 Fistulae) ---
    # Exposed clearly along South cutaway face (Y_bl = -35.85, Z = -1.35) & branching from Aqueduct Cistern (X=62, Y_bl=-2.5)!
    pipe_runs = [
        # Main vertical riser dropping down from Castellum Aquae cistern tower (X=62, Y_bl=-2.5)
        ((62.0, -2.5, 4.5),   (62.0, -2.5, -1.4)),
        # Main trunk heading South to front cutaway inspection plane
        ((62.0, -2.5, -1.4),  (62.0, -35.85, -1.4)),
        # Dramatic horizontal lead water main visible across the entire South geological cutaway face!
        ((62.0, -35.85, -1.4), (21.5, -35.85, -1.4)),
        # Branch 1 -> Domus courtyard impluvium fountain (X=56, Y_bl=-20)
        ((56.0, -35.85, -1.4), (56.0, -20.0, -1.4)),
        ((56.0, -20.0, -1.4),  (56.0, -20.0, 0.1)),
        # Branch 2 -> Public Street Fountain (X=41.2, Y_bl=-25)
        ((41.2, -35.85, -1.4), (41.2, -25.0, -1.4)),
        ((41.2, -25.0, -1.4),  (41.2, -25.0, 0.9)),
        # Branch 3 -> 5-story Insula ground floor cistern (X=21.5, Y_bl=-22.5)
        ((21.5, -35.85, -1.4), (21.5, -22.5, -1.4)),
        ((21.5, -22.5, -1.4),  (21.5, -22.5, 0.6)),
    ]
    for p0, p1 in pipe_runs:
        add_pipe_segment(bm, p0, p1, 0.24, 10, 3, uv, col, tint=(0.68, 0.74, 0.80))
    # Bronze flanged pipe joints along the visible South cutaway pipe!
    for jx in (24.0, 31.0, 41.2, 49.0, 56.0, 62.0):
        add_box(bm, (jx, -35.85, -1.4), (0.34, 0.66, 0.66), 4, uv, col, uv_scale=1.0, seed=70 + int(jx))

    # Underground stone inspection cistern chamber beneath Castellum Aquae (exposed along South face at X=62)
    add_box(bm, (62.0, -35.2, -2.6), (3.4, 1.8, 3.2), 2, uv, col, uv_scale=0.45, seed=85)

    obj = ensure_obj("RM_Underground_Cloaca_And_Pipes", bm, mats)
    export_glb([obj], "rm_underground.glb")


# ==============================================================================
# 2. GROUND LAYER A: BASALT STREET, FOUNTAIN & COLUMNED DOMUS (`rm_street_domus.glb`)
# ==============================================================================
def build_rm_street_domus():
    reset_scene()
    mats = ["mat_rm_basalt", "mat_rm_travertine", "mat_rm_brick", "mat_rm_terracotta",
            "mat_rm_mosaic", "mat_rm_dark_wood", "mat_rm_bronze", "mat_rm_plaster_in"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # Full Ground Surface Paving Slab (X = 12..76, Y_bl = -36..+38, Z = 0.0..0.14)
    add_box(bm, (RX, 1.0, 0.07), (63.8, 73.8, 0.16), 0, uv, col, uv_scale=0.28,
            base_tint=(0.78, 0.77, 0.75), top_tint=(1.02, 1.0, 0.98), seed=100)

    # Main North-South Polygonal Basalt Avenue (Via) along X = 31.5..40.5 with raised stone sidewalks!
    for sx_curb in (31.0, 41.0):
        add_box(bm, (sx_curb, -4.0, 0.28), (1.8, 63.0, 0.42), 1, uv, col, uv_scale=0.38,
                base_tint=(0.74, 0.72, 0.68), top_tint=(1.02, 1.0, 0.96), seed=105)
    # Iconic Roman Pedestrian Stepping Stones (过街踏步石 — raised blocks allowing chariot wheels to pass between!)
    for sy_step in (-28.0, -14.5, 4.5):
        for sx_st in (33.6, 36.0, 38.4):
            add_box(bm, (sx_st, sy_step, 0.26), (1.05, 0.72, 0.32), 0, uv, col, uv_scale=0.7,
                    taper_top=0.88, seed=110 + int(sx_st))

    # Public Roman Street Fountain (Nymphaeum / 公共取水石槽喷泉) on sidewalk at X = 41.4, Y_bl = -25.0!
    fx, fy = 41.4, -25.0
    add_box(bm, (fx, fy, 0.68), (2.2, 2.4, 0.92), 1, uv, col, uv_scale=0.55, seed=115)
    add_box(bm, (fx + 0.72, fy, 1.55), (0.62, 1.4, 1.45), 1, uv, col, uv_scale=0.6, seed=116)
    add_box(bm, (fx + 0.32, fy, 1.48), (0.35, 0.35, 0.28), 6, uv, col, uv_scale=1.0, seed=117)  # Bronze lion spout!

    # --- HERO LANDMARK: GRECO-ROMAN COLUMNED PERISTYLE COURTYARD HOUSE (Domus 列柱围廊中庭!) ---
    # Centered at X = +56.0, Y_bl = -20.5 (Three.js Z = +20.5m), footprint 21.5m x 20.5m
    dx, dy = 56.0, -20.5
    dw, dd = 21.0, 19.6
    wall_h = 4.6

    # Domus Elevated Plinth + Geometric Stone Tesserae Mosaic Floor inside open Peristyle Courtyard!
    add_box(bm, (dx, dy, 0.24), (dw, dd, 0.36), 1, uv, col, uv_scale=0.4, seed=120)
    # Open central mosaic courtyard (13.0m x 12.0m) with dedicated 1:1 mosaic UV!
    m_faces = add_box(bm, (dx, dy, 0.45), (12.8, 11.8, 0.10), 4, uv, col, uv_scale=0.1,
                      base_tint=(0.94, 0.92, 0.88), top_tint=(1.02, 1.0, 0.96), seed=121)
    for f in m_faces:
        if f.normal.z > 0.8:
            for lp in f.loops:
                u = (lp.vert.co.x - (dx - 6.4)) / 12.8
                v = (lp.vert.co.y - (dy - 5.9)) / 11.8
                lp[uv].uv = (u, v)

    # Recessed Marble Impluvium Rain-Catching Pool rim in exact courtyard center (5.2m x 4.6m)
    for ox, oy, sx, sy in ((0, -2.35, 5.4, 0.38), (0, 2.35, 5.4, 0.38), (-2.55, 0, 0.38, 4.8), (2.55, 0, 0.38, 4.8)):
        add_box(bm, (dx + ox, dy + oy, 0.62), (sx, sy, 0.36), 1, uv, col, uv_scale=0.7, seed=125)

    # 12 Fluted Greek Travertine Columns wrapping the Peristyle Colonnade (列柱围廊!)
    col_xs = [dx - 5.2, dx - 1.75, dx + 1.75, dx + 5.2]
    col_ys = [dy - 4.7, dy - 1.55, dy + 1.55, dy + 4.7]
    for ix, px in enumerate(col_xs):
        for iy, py in enumerate(col_ys):
            if ix in (0, 3) or iy in (0, 3):
                add_greek_column(bm, px, py, 0.48, 3.85, 0.26, 1, uv, col, fluted=True, seed=130 + ix * 7 + iy)

    # Surrounding 4 Domus Perimeter Wings (recessed open alcoves & rooms + terracotta compluvium sloped roofs!)
    # North Wing (Tablinum — main ancestral shrine & study room with bronze busts!)
    add_box(bm, (dx, dy + 8.1, 0.42 + wall_h * 0.5), (dw, 3.4, wall_h), 2, uv, col, uv_scale=0.35, seed=140)
    # Recessed inner ancestral alcove backdrop (陈放家史、祖先塑像的凹室!)
    add_box(bm, (dx, dy + 6.35, 2.4), (5.8, 0.32, 3.6), 7, uv, col, uv_scale=0.5, seed=141)
    for bx_off in (-1.8, 0.0, 1.8):
        add_box(bm, (dx + bx_off, dy + 6.0, 1.15), (0.55, 0.55, 1.25), 1, uv, col, uv_scale=0.9, seed=142)
        add_box(bm, (dx + bx_off, dy + 6.0, 2.02), (0.38, 0.34, 0.52), 6, uv, col, uv_scale=1.0, taper_top=0.75, seed=143)
    # East & West Wings (small domestic rooms flanking the peristyle)
    add_box(bm, (dx + 8.7, dy, 0.42 + wall_h * 0.5), (3.6, dd - 6.6, wall_h), 2, uv, col, uv_scale=0.35, seed=144)
    # West street-facing wing with arched entrance vestibule (Fauces)
    add_roman_arch_bay(bm, dx - 8.7, dy, 0.42, 6.2, 3.4, wall_h, 2.5, 2.5, 2, 1, uv, col, rot_z=math.pi * 0.5, seed=145)
    add_box(bm, (dx - 8.7, dy + 5.0, 0.42 + wall_h * 0.5), (3.4, 4.2, wall_h), 2, uv, col, uv_scale=0.35, seed=146)
    add_box(bm, (dx - 8.7, dy - 5.0, 0.42 + wall_h * 0.5), (3.4, 4.2, wall_h), 2, uv, col, uv_scale=0.35, seed=147)
    # Low South viewing wall (kept open/low so South camera sees cleanly into the sunlit colonnaded mosaic atrium!)
    add_box(bm, (dx - 6.2, dy - 9.4, 1.35), (8.2, 0.65, 1.9), 2, uv, col, uv_scale=0.38, seed=148)
    add_box(bm, (dx + 6.2, dy - 9.4, 1.35), (8.2, 0.65, 1.9), 2, uv, col, uv_scale=0.38, seed=149)

    # Inward-sloping Weathered Terracotta Peristyle Roofs (Compluvium 赤陶斜顶) on North, East & West wings!
    # North roof sloping gently toward courtyard (-Y)
    add_box(bm, (dx, dy + 7.2, 5.45), (dw + 0.8, 5.8, 0.34), 3, uv, col, uv_scale=0.45, rot_x=0.24, seed=150)
    # East roof sloping gently toward courtyard (-X)
    add_box(bm, (dx + 7.7, dy + 0.6, 5.45), (5.8, dd - 2.0, 0.34), 3, uv, col, uv_scale=0.45, rot_y=-0.24, seed=151)
    # West roof sloping gently toward courtyard (+X)
    add_box(bm, (dx - 7.7, dy + 0.6, 5.45), (5.8, dd - 2.0, 0.34), 3, uv, col, uv_scale=0.45, rot_y=0.24, seed=152)

    # Neighboring Low Roman Commercial Tabernae Row North of Domus (X = 56, Y_bl = -5.8) framing the street!
    add_box(bm, (56.5, -5.8, 2.3), (18.5, 5.2, 4.4), 2, uv, col, uv_scale=0.34, seed=160)
    add_box(bm, (56.5, -5.8, 4.85), (19.6, 6.2, 0.34), 3, uv, col, uv_scale=0.45, rot_x=0.18, seed=161)

    obj = ensure_obj("RM_Street_And_Domus", bm, mats)
    export_glb([obj], "rm_street_domus.glb")


# ==============================================================================
# 3. GROUND LAYER B: 5-STORY CUTAWAY INSULA (`rm_insula_core.glb` + `rm_insula_facade.glb`)
# ==============================================================================
def build_rm_insula():
    # --- PART A: ALWAYS-VISIBLE 5-STORY CUTAWAY CORE (`rm_insula_core.glb`) ---
    reset_scene()
    mats = ["mat_rm_brick", "mat_rm_travertine", "mat_rm_terracotta", "mat_rm_dark_wood",
            "mat_rm_plaster_in", "mat_rm_latin_fresco", "mat_rm_lantern", "mat_rm_awning", "mat_rm_bronze"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # Centered at X = +21.5m, Y_bl = -22.0m (Three.js Z = +22.0m)
    # Footprint: W = 16.4m (X in [13.3..29.7]), D = 16.8m (Y_bl in [-30.4..-13.6])
    ix, iy = 21.5, -22.0
    iw, idp = 16.4, 16.8
    # Authentic Roman 5-story vertical stratification (progressively lower ceiling heights going UP!):
    # Floor 1 (Shops + Portico): Z = 0.15 .. 4.35 (H = 4.2m!)
    # Floor 2 (Cenacula Equestria — spacious apartments): Z = 4.35 .. 7.95 (H = 3.6m)
    # Floor 3 (Middle tenants): Z = 7.95 .. 11.05 (H = 3.1m)
    # Floor 4 (Lower-middle tenants): Z = 11.05 .. 13.95 (H = 2.9m)
    # Floor 5 (Cramped attic timber flats): Z = 13.95 .. 16.55 (H = 2.6m)
    floors = [
        (0.15, 4.20),
        (4.35, 3.60),
        (7.95, 3.10),
        (11.05, 2.90),
        (13.95, 2.60),
    ]

    # Ground travertine foundation plinth
    add_box(bm, (ix, iy, 0.14), (iw + 0.6, idp + 0.6, 0.28), 1, uv, col, uv_scale=0.4, seed=200)

    # Rear North Exterior Wall (Y_bl = -13.6) + Left West Exterior Wall (X = 13.3) + Right East Street Wall (X = 29.7)!
    total_h = 16.4
    # North solid masonry back wall
    add_box(bm, (ix, iy + idp * 0.5 - 0.35, 0.15 + total_h * 0.5), (iw, 0.72, total_h), 0, uv, col, uv_scale=0.32, seed=201)
    # West solid brick/stucco side wall with recessed arched window rhythm
    add_box(bm, (ix - iw * 0.5 + 0.35, iy, 0.15 + total_h * 0.5), (0.72, idp, total_h), 0, uv, col, uv_scale=0.32, seed=202)

    # East Street-Facing Monumental Facade (X = 29.7, facing the Basalt Avenue!):
    # Built floor-by-floor with TRUE ROMAN ARCHES + ENGAGED GREEK PILASTERS (混凝土+拱券+希腊柱式相结合!)
    for fi, (fz0, fh) in enumerate(floors):
        n_bays = 3 if fi == 0 else 4
        bay_w = idp / n_bays
        for bi in range(n_bays):
            by = iy - idp * 0.5 + (bi + 0.5) * bay_w
            open_w = bay_w * (0.64 if fi == 0 else 0.46)
            spring_h = fh * (0.52 if fi == 0 else 0.56)
            m_w = 1 if fi == 0 else 0
            add_roman_arch_bay(bm, ix + iw * 0.5 - 0.38, by, fz0, bay_w, 0.76, fh, open_w, spring_h,
                               m_w, 1, uv, col, rot_z=math.pi * 0.5, seed=210 + fi * 10 + bi)
        # Bold Travertine Floor Stringcourse Molding & Engaged Greek Pilasters wrapping East street facade!
        add_box(bm, (ix + iw * 0.5 + 0.12, iy, fz0 + fh - 0.12), (0.48, idp + 0.5, 0.28), 1, uv, col, uv_scale=0.5, seed=260 + fi)
        for pi in range(5):
            py = iy - idp * 0.5 + pi * (idp / 4.0)
            add_box(bm, (ix + iw * 0.5 + 0.12, py, fz0 + fh * 0.5), (0.34, 0.44, fh - 0.18), 1, uv, col, uv_scale=0.65, seed=270 + fi * 8 + pi)

    # --- INTERIOR FLOOR SLABS, ROOM PARTITIONS, TIMBER JOISTS, STAIRS & FURNISHINGS (VISIBLE IN CUTAWAY!) ---
    for fi, (fz0, fh) in enumerate(floors):
        # Floor structural slab (Roman concrete vault slab on F1-F2, dark timber beam floors on F3-F5!)
        slab_mat = 1 if fi < 2 else 3
        add_box(bm, (ix, iy, fz0 + 0.14), (iw - 0.6, idp - 0.6, 0.28), slab_mat, uv, col, uv_scale=0.4, seed=280 + fi)
        # Exposed timber floor joists along the South cutaway section edge (Y_bl = -30.2)!
        if fi >= 1:
            for ji in range(9):
                jx = ix - iw * 0.5 + 1.2 + ji * ((iw - 2.4) / 8.0)
                add_box(bm, (jx, iy - idp * 0.5 + 0.55, fz0 + 0.02), (0.24, 1.1, 0.28), 3, uv, col, uv_scale=0.8, seed=290 + fi * 10 + ji)

        # Interior warm lime-plaster dividing walls creating distinct cutaway rooms (Left / Center / Right)
        div_xs = (ix - 2.6, ix + 2.8) if fi < 3 else (ix - 3.6, ix - 0.2, ix + 3.4)
        for di, dx_w in enumerate(div_xs):
            add_box(bm, (dx_w, iy + 0.6, fz0 + fh * 0.5), (0.34, idp - 2.2, fh - 0.24), 4, uv, col, uv_scale=0.45,
                    base_tint=(0.78, 0.74, 0.68), top_tint=(1.02, 0.98, 0.92), seed=310 + fi * 10 + di)

        # Interior Staircase climbing between floors inside the central/left shaft (visible in cross-section!)
        if fi < 4:
            st_steps = 8
            for si in range(st_steps):
                t = (si + 0.5) / st_steps
                sx_st = (ix - 1.8) + t * 3.8 if fi % 2 == 0 else (ix + 2.0) - t * 3.8
                sz_st = fz0 + 0.28 + t * (fh - 0.28)
                add_box(bm, (sx_st, iy + 3.2, sz_st), (0.58, 1.45, 0.22), 3 if fi >= 1 else 1, uv, col, uv_scale=0.7, seed=340 + fi * 12 + si)

        # Warm glowing oil-lamp wall sconces inside each floor's cutaway rooms!
        for lx in (ix - 5.2, ix + 0.2, ix + 5.4):
            add_box(bm, (lx, iy + 4.8, fz0 + fh * 0.62), (0.26, 0.26, 0.34), 6, uv, col,
                    base_tint=(1.1, 0.85, 0.45), top_tint=(1.15, 0.98, 0.7), seed=370 + fi * 5)

        # Floor-specific lived-in historical storytelling props!
        if fi == 0:
            # GROUND FLOOR: Roman Commercial Shops (Tabernae) + Front Colonnaded Portico (前廊)!
            # Portico arched travertine colonnade along front edge (leaving open sightlines into shops!)
            for px in (ix - 7.8, ix - 2.6, ix + 2.6, ix + 7.8):
                add_box(bm, (px, iy - idp * 0.5 + 0.45, fz0 + fh * 0.5), (0.95, 0.95, fh), 1, uv, col, uv_scale=0.5, seed=380)
            # Roman Thermopolium (hot food/wine shop counter) in Left Taberna!
            add_box(bm, (ix - 5.2, iy - 5.6, fz0 + 0.75), (3.6, 0.95, 1.15), 1, uv, col, uv_scale=0.6, seed=385)
            add_box(bm, (ix - 6.6, iy - 4.0, fz0 + 0.75), (0.95, 3.2, 1.15), 1, uv, col, uv_scale=0.6, seed=386)
            # Terracotta Wine Amphorae (罗马双耳尖底酒罐) stacked in Right & Center Tabernae!
            for ai, (ax, ay) in enumerate(((ix - 0.6, iy - 4.8), (ix + 0.3, iy - 4.5), (ix + 1.1, iy - 5.0),
                                           (ix + 4.4, iy - 4.8), (ix + 5.2, iy - 4.4), (ix + 6.0, iy - 5.1))):
                add_box(bm, (ax, ay, fz0 + 0.78), (0.48, 0.48, 1.15), 2, uv, col, uv_scale=1.0, taper_top=0.52, seed=390 + ai)
            # Wooden shop shelves along back wall
            for sh_z in (1.4, 2.3, 3.1):
                add_box(bm, (ix + 5.4, iy + 4.2, fz0 + sh_z), (3.8, 0.55, 0.14), 3, uv, col, uv_scale=0.8, seed=400)
            # Cloth market sun-awning jutting over East street shopfronts!
            add_box(bm, (ix + iw * 0.5 + 1.25, iy, fz0 + 3.45), (2.4, idp - 2.2, 0.14), 7, uv, col,
                    uv_scale=0.6, rot_y=0.22, seed=405)

            # *** MUSEUM HERO ARTIFACT: 《拉丁铭文集》第4卷第138号 (CIL IV 138) PAINTED WALL RENTAL AD! ***
            # Mounted prominently on a sunlit travertine-framed plaster pier right at the South-East entrance corner
            # (X = ix + 5.2, Y_bl = iy - idp*0.5 - 0.08, facing straight South (-Y_bl / +Z_th) toward viewer!)
            px_ad, py_ad, pz_ad = ix + 5.2, iy - idp * 0.5 - 0.12, fz0 + 2.35
            # Framed travertine surround pier
            add_box(bm, (px_ad, py_ad + 0.35, fz0 + fh * 0.5), (4.6, 0.72, fh), 1, uv, col, uv_scale=0.5, seed=410)
            # Crisp 1:1 UV-mapped Painted Lime-Plaster Fresco Panel (4.1m wide x 2.05m tall!)
            fw, fh_ad = 4.1, 2.05
            v0 = bm.verts.new((px_ad - fw * 0.5, py_ad - 0.05, pz_ad - fh_ad * 0.5))
            v1 = bm.verts.new((px_ad + fw * 0.5, py_ad - 0.05, pz_ad - fh_ad * 0.5))
            v2 = bm.verts.new((px_ad + fw * 0.5, py_ad - 0.05, pz_ad + fh_ad * 0.5))
            v3 = bm.verts.new((px_ad - fw * 0.5, py_ad - 0.05, pz_ad + fh_ad * 0.5))
            f_ad = bm.faces.new((v0, v1, v2, v3))
            f_ad.material_index = 5  # mat_rm_latin_fresco!
            bm.normal_update()
            uvs_ad = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
            for lp, uv_pt in zip(f_ad.loops, uvs_ad):
                lp[uv].uv = uv_pt
                lp[col] = (1.0, 1.0, 1.0, 1.0)
        elif fi == 1:
            # FLOOR 2 (Cenacula Equestria — spacious wealthy tenant dining room & balcony!)
            add_box(bm, (ix - 5.2, iy - 3.6, fz0 + 0.65), (2.2, 1.2, 0.72), 3, uv, col, uv_scale=0.8, seed=420)  # Table
            add_box(bm, (ix + 5.2, iy - 4.2, fz0 + 0.58), (2.6, 1.1, 0.62), 7, uv, col, uv_scale=0.8, seed=421)  # Triclinium couch
            # Projecting East stone balcony (Maenianum) overlooking Via!
            add_box(bm, (ix + iw * 0.5 + 0.85, iy, fz0 + 0.16), (1.6, idp * 0.76, 0.26), 1, uv, col, uv_scale=0.6, seed=422)
            add_box(bm, (ix + iw * 0.5 + 1.55, iy, fz0 + 0.75), (0.18, idp * 0.76, 0.98), 3, uv, col, uv_scale=0.8, seed=423)
        elif fi in (2, 3):
            # FLOORS 3-4: Denser commoner beds, chests & tables
            for ox in (-5.2, 5.2):
                add_box(bm, (ix + ox, iy - 4.2, fz0 + 0.55), (1.9, 1.1, 0.56), 3, uv, col, uv_scale=0.8, seed=430 + fi)
        else:
            # FLOOR 5: Cramped attic cots & exposed timber roof trusses!
            for ox in (-5.6, -1.8, 1.8, 5.6):
                add_box(bm, (ix + ox, iy - 3.8, fz0 + 0.45), (1.6, 0.9, 0.44), 3, uv, col, uv_scale=0.8, seed=440)
            for ti in range(5):
                tx = ix - 6.4 + ti * 3.2
                add_box(bm, (tx, iy + 0.5, fz0 + fh - 0.18), (0.28, idp - 1.2, 0.34), 3, uv, col, uv_scale=0.8, seed=445 + ti)

    # Rear Half of Pitched Mediterranean Terracotta Roof (kept cutaway on front half so Floor 5 attic is visible!)
    roof_z = 16.55
    add_box(bm, (ix, iy + idp * 0.25, roof_z + 1.15), (iw + 1.4, idp * 0.56, 0.36), 2, uv, col,
            uv_scale=0.45, rot_x=-0.24, seed=450)
    # Stone cornice molding crowning East/West/North rooflines
    add_box(bm, (ix, iy + idp * 0.5, roof_z + 0.12), (iw + 0.9, 0.9, 0.44), 1, uv, col, uv_scale=0.5, seed=451)

    obj_core = ensure_obj("RM_Insula_Cutaway_Core", bm, mats)
    export_glb([obj_core], "rm_insula_core.glb")

    # --- PART B: TOGGLEABLE SOUTH EXTERIOR FACADE SHELL (`rm_insula_facade.glb`) ---
    # When toggled ON ("完整外观"), closes the South cutaway cleanly with 5 stories of Roman concrete arches,
    # balconies, Greek pilasters, & front terracotta roof! When toggled OFF ("公寓纵剖"), reveals all 5 cutaway floors!
    reset_scene()
    mats_f = ["mat_rm_brick", "mat_rm_travertine", "mat_rm_terracotta", "mat_rm_dark_wood"]
    bm_f = bmesh.new()
    uv_f, col_f = setup_bm_layers(bm_f)

    fy_wall = iy - idp * 0.5 + 0.36
    for fi, (fz0, fh) in enumerate(floors):
        if fi == 0:
            # Ground floor: keep right-side CIL IV 138 fresco pier unobstructed; add left & center shop arches!
            add_roman_arch_bay(bm_f, ix - 5.2, fy_wall, fz0, 5.8, 0.72, fh, 3.4, 2.2, 1, 1, uv_f, col_f, seed=460)
            add_roman_arch_bay(bm_f, ix + 0.1, fy_wall, fz0, 4.9, 0.72, fh, 3.0, 2.2, 1, 1, uv_f, col_f, seed=461)
        else:
            n_bays = 4
            bw = iw / n_bays
            for bi in range(n_bays):
                bx = ix - iw * 0.5 + (bi + 0.5) * bw
                add_roman_arch_bay(bm_f, bx, fy_wall, fz0, bw, 0.72, fh, bw * 0.45, fh * 0.56,
                                   0, 1, uv_f, col_f, seed=470 + fi * 10 + bi)
            # Timber window shutters + stone floor stringcourse
            add_box(bm_f, (ix, fy_wall - 0.25, fz0 + fh - 0.10), (iw + 0.5, 0.46, 0.26), 1, uv_f, col_f, uv_scale=0.5, seed=480 + fi)
        if fi == 1:
            # South projecting cantilevered balcony on Floor 2!
            add_box(bm_f, (ix - 1.5, fy_wall - 0.95, fz0 + 0.16), (iw * 0.72, 1.45, 0.26), 1, uv_f, col_f, uv_scale=0.6, seed=485)
            add_box(bm_f, (ix - 1.5, fy_wall - 1.58, fz0 + 0.74), (iw * 0.72, 0.16, 0.96), 3, uv_f, col_f, uv_scale=0.8, seed=486)

    # Front South half of pitched terracotta roof
    add_box(bm_f, (ix, iy - idp * 0.25, roof_z + 1.15), (iw + 1.4, idp * 0.56, 0.36), 2, uv_f, col_f,
            uv_scale=0.45, rot_x=0.24, seed=490)

    obj_fac = ensure_obj("RM_Insula_South_Facade", bm_f, mats_f)
    export_glb([obj_fac], "rm_insula_facade.glb")


# ==============================================================================
# 4. SKY LAYER & CIVIC BACKDROP: 2-TIER AQUEDUCT, HILL TEMPLE, AMPHITHEATER (`rm_sky_civic.glb`)
# ==============================================================================
def build_rm_sky_civic():
    reset_scene()
    mats = ["mat_rm_travertine", "mat_rm_brick", "mat_rm_terracotta", "mat_rm_strata",
            "mat_rm_dark_wood", "mat_rm_awning", "mat_rm_bronze"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # --- A. MONUMENTAL 2-TIER ROMAN STONE AQUEDUCT (高架输水渡槽 — striding across Y_bl = +2.5m!) ---
    aq_y = 2.5   # Three.js Z = -2.5m
    aq_x0 = 13.0
    n_low = 6
    low_bay_w = 10.2
    low_h = 12.2
    # Lower Tier: 6 Towering Semicircular Travertine Arches (spanning X = 13.0..74.2, height 12.2m!)
    for i in range(n_low):
        bx = aq_x0 + (i + 0.5) * low_bay_w
        add_roman_arch_bay(bm, bx, aq_y, 0.1, low_bay_w, 3.1, low_h, 6.8, 7.2, 0, 0, uv, col, seed=500 + i)
    # Bold projecting Mid-Tier Cornice Belt (Y = 12.3m)
    add_box(bm, (43.6, aq_y, low_h + 0.28), (62.0, 3.85, 0.62), 0, uv, col, uv_scale=0.35, seed=510)

    # Upper Tier: 12 Rhythmic Smaller Arches (Z = 12.6..19.2m) supporting the Specus Water Channel!
    n_up = 12
    up_bay_w = 5.1
    up_h = 6.6
    for i in range(n_up):
        bx = aq_x0 + (i + 0.5) * up_bay_w
        add_roman_arch_bay(bm, bx, aq_y, low_h + 0.55, up_bay_w, 2.35, up_h, 3.2, 3.8, 0, 0, uv, col, seed=520 + i)

    # Open Stone Water Channel (Specus 水槽, Z = 19.15..21.15m) with left & right stone channel walls!
    chan_z = low_h + 0.55 + up_h
    add_box(bm, (43.6, aq_y, chan_z + 0.22), (62.2, 2.85, 0.44), 0, uv, col, uv_scale=0.4, seed=540)
    for sy in (-1, 1):
        add_box(bm, (43.6, aq_y + sy * 1.05, chan_z + 1.15), (62.2, 0.58, 1.55), 0, uv, col, uv_scale=0.45,
                base_tint=(0.70, 0.72, 0.68), top_tint=(1.04, 1.02, 0.98), seed=541 + sy)

    # Castellum Aquae (供水分配蓄水塔 at X = 62.0, Y_bl = -2.5) fed by a spur arch from the Aqueduct!
    add_box(bm, (62.0, -2.5, 4.4), (5.2, 5.2, 8.6), 0, uv, col, uv_scale=0.34, taper_top=0.94, seed=545)
    add_roman_arch_bay(bm, 62.0, 0.0, 0.1, 4.2, 2.2, 11.5, 2.2, 7.0, 0, 0, uv, col, rot_z=math.pi * 0.5, seed=546)
    add_box(bm, (62.0, -2.5, 9.2), (5.8, 5.8, 1.1), 2, uv, col, uv_scale=0.5, taper_top=0.35, seed=547)

    # --- B. SCULPTED CAPITOLINE / ACROPOLIS HILL & GRECO-ROMAN PERIPTERAL TEMPLE (`X=59.5, Y_bl=+23.5`) ---
    # Organic terraced limestone hill (proving Rome's "依地形起伏建造" vs Beijing's flat gridded axis!)
    hx, hy = 59.5, 23.5
    rng = random.Random(550)
    hill_tiers = [
        (0.0,  2.8, 15.2, 13.8),
        (2.4,  2.8, 12.6, 11.2),
        (4.8,  2.6, 10.2,  9.2),
    ]
    for ti, (z0, th, rx_h, ry_h) in enumerate(hill_tiers):
        res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18,
                                    radius1=1.0, radius2=0.84, depth=th)
        verts = res["verts"]
        for v in verts:
            ang = math.atan2(v.co.y, v.co.x)
            crag = 1.0 + 0.09 * math.sin(ang * 5.0 + ti * 1.4) + 0.05 * math.cos(ang * 8.0)
            v.co = Vector((hx + v.co.x * rx_h * crag, hy + v.co.y * ry_h * crag, z0 + th * 0.5 + v.co.z))
        faces = list({f for v in verts for f in v.link_faces})
        for f in faces:
            f.material_index = 3
        bm.normal_update()
        apply_box_uv_and_weathering(faces, uv, col, uv_scale=0.22, base_z=0.0, top_z=7.8,
                                    base_tint=(0.56, 0.54, 0.48), top_tint=(0.94, 0.90, 0.82), seed=555 + ti)

    # Processional stone staircase ascending the hillside toward the Temple!
    for si in range(14):
        t = (si + 0.5) / 14.0
        add_box(bm, (hx - 2.0 * (1.0 - t), hy - 14.5 + t * 8.5, t * 7.2 * 0.5), (3.4, 0.72, t * 7.2),
                0, uv, col, uv_scale=0.5, seed=560 + si)

    # Classical Greco-Roman Peripteral Temple perched at Hill Summit (Z = 7.25m, rotated -14° organically with ridge!)
    tz = 7.25
    t_rot = -0.22  # Deliberately angled off-grid to visually highlight Western organic terrain-adapted layout!
    Rt = Matrix.Rotation(t_rot, 3, 'Z')
    tc = Vector((hx, hy, tz))

    def t_world(lx, ly):
        p = Rt @ Vector((lx, ly, 0.0))
        return tc.x + p.x, tc.y + p.y

    # 3-step Crepidoma marble podium
    for si, (sw, sd, sz_off) in enumerate([(13.2, 17.6, 0.25), (12.4, 16.8, 0.70), (11.6, 16.0, 1.15)]):
        add_box(bm, (hx, hy, tz + sz_off), (sw, sd, 0.46), 0, uv, col, uv_scale=0.45, rot_z=t_rot, seed=580 + si)
    col_z0 = tz + 1.38
    # Inner Temple Cella sanctuary
    add_box(bm, (hx, hy + 0.5, col_z0 + 3.1), (6.6, 9.6, 6.2), 0, uv, col, uv_scale=0.35, rot_z=t_rot, seed=585)
    # 16 Perimeter Fluted Greek Columns (6 front/back x 6 sides!)
    t_xs = [-4.8, -2.4, 0.0, 2.4, 4.8]
    t_ys = [-6.8, -3.4, 0.0, 3.4, 6.8]
    for ix_c, lx in enumerate(t_xs):
        for iy_c, ly in enumerate(t_ys):
            if ix_c in (0, 4) or iy_c in (0, 4):
                wx, wy = t_world(lx, ly)
                add_greek_column(bm, wx, wy, col_z0, 6.4, 0.42, 0, uv, col, fluted=True, seed=590 + ix_c * 9 + iy_c)
    # Classical Entablature + Architrave + Triglyph Frieze
    ent_z = col_z0 + 6.4
    add_box(bm, (hx, hy, ent_z + 0.58), (11.2, 15.6, 1.16), 0, uv, col, uv_scale=0.45, rot_z=t_rot, seed=620)
    # Triangular Classical Greek Pediment (山花 — sculpted prism!) & Terracotta Gable Roof!
    ped_z = ent_z + 1.16
    ped_h = 2.65
    ped_w = 5.8
    ped_l = 7.9
    pts_front = [Vector((-ped_w, -ped_l, 0)), Vector((ped_w, -ped_l, 0)), Vector((0, -ped_l, ped_h))]
    pts_back  = [Vector((-ped_w,  ped_l, 0)), Vector((ped_w,  ped_l, 0)), Vector((0,  ped_l, ped_h))]
    vf = [bm.verts.new(tc + Vector((0, 0, ped_z - tz)) + (Rt @ p)) for p in pts_front]
    vb = [bm.verts.new(tc + Vector((0, 0, ped_z - tz)) + (Rt @ p)) for p in pts_back]
    p_faces = [
        bm.faces.new((vf[0], vf[1], vf[2])),             # South triangular pediment face
        bm.faces.new((vb[1], vb[0], vb[2])),             # North triangular pediment face
        bm.faces.new((vf[0], vb[0], vb[1], vf[1])),      # Bottom
        bm.faces.new((vf[1], vb[1], vb[2], vf[2])),      # East roof slope
        bm.faces.new((vf[2], vb[2], vb[0], vf[0])),      # West roof slope
    ]
    for fi_p, f in enumerate(p_faces):
        f.material_index = 2 if fi_p in (3, 4) else 0  # Terracotta roof slopes, travertine pediments!
    bm.normal_update()
    apply_box_uv_and_weathering(p_faces, uv, col, uv_scale=0.38, base_z=ped_z, top_z=ped_z + ped_h, seed=625)

    # --- C. CURVED 3-TIER ROMAN AMPHITHEATER / COLOSSEUM ARCADE BACKDROP (`X=25.5, Y_bl=+23.5`) ---
    # Iconic monument to Western civic entertainment + stacked Roman arches & Greek half-columns!
    acx, acy = 24.5, 25.5
    arc_r = 12.2
    n_arc_bays = 7
    ang_start = math.radians(-145)
    ang_end   = math.radians(-20)
    tier_specs = [
        (0.1,  5.2, 4.4),
        (5.3,  4.8, 4.4),
        (10.1, 4.4, 4.4),
    ]
    for ti, (tz0, th, _) in enumerate(tier_specs):
        # Slightly stepped inward attic at top
        r_cur = arc_r - ti * 0.12
        for bi in range(n_arc_bays):
            a0 = ang_start + (ang_end - ang_start) * (bi / n_arc_bays)
            a1 = ang_start + (ang_end - ang_start) * ((bi + 1) / n_arc_bays)
            am = (a0 + a1) * 0.5
            chord = 2.0 * r_cur * math.sin((a1 - a0) * 0.5) * 1.03
            bx = acx + math.cos(am) * r_cur
            by = acy + math.sin(am) * r_cur
            # Tangent orientation along curve
            rot_bay = am + math.pi * 0.5
            add_roman_arch_bay(bm, bx, by, tz0, chord, 2.3, th, chord * 0.54, th * 0.56,
                               0, 0, uv, col, rot_z=rot_bay, seed=640 + ti * 20 + bi)
            # Engaged Greek Half-Column protruding between arches (底层多立克/中层爱奥尼/顶层科林斯!)
            px = acx + math.cos(a0) * (r_cur + 1.15)
            py = acy + math.sin(a0) * (r_cur + 1.15)
            add_greek_column(bm, px, py, tz0, th - 0.3, 0.28, 0, uv, col, fluted=True, seed=700 + ti * 20 + bi)
        # Continuous curved cornice ledge between amphitheater tiers
        for bi in range(n_arc_bays):
            a0 = ang_start + (ang_end - ang_start) * (bi / n_arc_bays)
            a1 = ang_start + (ang_end - ang_start) * ((bi + 1) / n_arc_bays)
            am = (a0 + a1) * 0.5
            chord = 2.0 * (r_cur + 0.3) * math.sin((a1 - a0) * 0.5) * 1.06
            bx = acx + math.cos(am) * (r_cur + 0.2)
            by = acy + math.sin(am) * (r_cur + 0.2)
            add_box(bm, (bx, by, tz0 + th + 0.14), (chord, 2.95, 0.36), 0, uv, col, uv_scale=0.45, rot_z=am + math.pi * 0.5, seed=760 + ti * 10 + bi)

    # Organic Civic Forum Market Stalls & Rostra Podium in front of Amphitheater (X = 24.5, Y_bl = +10.5)!
    add_box(bm, (25.5, 10.2, 0.72), (5.4, 3.2, 1.25), 0, uv, col, uv_scale=0.5, rot_z=0.14, seed=790)  # Civic Rostra Podium
    for mi, (mx, my, mrot) in enumerate(((18.0, 9.5, 0.18), (22.5, 7.2, -0.10), (29.5, 9.2, 0.08))):
        add_box(bm, (mx, my, 1.1), (3.0, 1.8, 1.9), 4, uv, col, uv_scale=0.8, rot_z=mrot, seed=795 + mi)
        add_box(bm, (mx, my, 2.38), (3.6, 2.4, 0.14), 5, uv, col, uv_scale=0.7, rot_z=mrot, rot_x=0.18, seed=800 + mi)

    obj = ensure_obj("RM_Sky_Aqueduct_Temple_Forum", bm, mats)
    export_glb([obj], "rm_sky_civic.glb")


# ==============================================================================
# 5. TRUE 3D SCULPTED MEDITERRANEAN CYPRESSES & UMBRELLA PINES (`rm_trees.glb`)
# ==============================================================================
def add_italian_cypress(bm, cx, cy, z_base, height, radius, mat_bark, mat_leaf, uv, col, seed=1):
    """True 3D sculptural slender Mediterranean Italian Cypress (地中海丝柏)."""
    rng = random.Random(seed)
    add_box(bm, (cx, cy, z_base + height * 0.14), (radius * 0.32, radius * 0.32, height * 0.28),
            mat_bark, uv, col, uv_scale=1.0, seed=seed)
    n_blobs = 6
    for bi in range(n_blobs):
        t = bi / (n_blobs - 1)
        bz = z_base + height * (0.24 + t * 0.70)
        # Classic flame silhouette: fuller lower-middle, tapering to fine vertical spire tip!
        br = radius * math.sin(min(1.0, t * 0.85 + 0.18) * math.pi) * (1.05 - 0.35 * t)
        br = max(0.22, br)
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        verts = res["verts"]
        for v in verts:
            v.co = Vector((
                cx + v.co.x * br * (1.0 + rng.uniform(-0.14, 0.14)),
                cy + v.co.y * br * (1.0 + rng.uniform(-0.14, 0.14)),
                bz + v.co.z * br * 1.48,
            ))
        faces = list({f for v in verts for f in v.link_faces})
        for f in faces:
            f.material_index = mat_leaf
            for lp in f.loops:
                ht = max(0.0, min(1.0, (lp.vert.co.z - z_base) / max(height, 1.0)))
                lp[uv].uv = (lp.vert.co.x * 0.9, lp.vert.co.z * 0.9)
                lp[col] = (0.50 + 0.48 * ht, 0.58 + 0.50 * ht, 0.46 + 0.36 * ht, 1.0)


def add_roman_umbrella_pine(bm, cx, cy, z_base, height, radius, mat_bark, mat_leaf, uv, col, seed=1):
    """True 3D iconic Roman Stone / Umbrella Pine (罗马伞松 — tall bare trunk + wide domed parasol canopy!)."""
    rng = random.Random(seed)
    trunk_h = height * 0.68
    add_pipe_segment(bm, (cx, cy, z_base), (cx + rng.uniform(-0.25, 0.25), cy + rng.uniform(-0.25, 0.25), z_base + trunk_h),
                     radius * 0.11, 7, mat_bark, uv, col, tint=(0.76, 0.68, 0.60))
    # Wide sculpted umbrella canopy clusters
    for pi in range(5):
        ang = pi * (2 * math.pi / 4.0)
        dist = 0.0 if pi == 0 else radius * 0.52
        px = cx + math.cos(ang) * dist
        py = cy + math.sin(ang) * dist
        pz = z_base + trunk_h + (0.55 if pi == 0 else 0.12)
        pr = radius * (0.76 if pi == 0 else 0.54)
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        verts = res["verts"]
        for v in verts:
            v.co = Vector((
                px + v.co.x * pr * (1.0 + rng.uniform(-0.15, 0.15)),
                py + v.co.y * pr * (1.0 + rng.uniform(-0.15, 0.15)),
                pz + v.co.z * pr * 0.42,
            ))
        faces = list({f for v in verts for f in v.link_faces})
        for f in faces:
            f.material_index = mat_leaf
            for lp in f.loops:
                ht = max(0.0, min(1.0, (lp.vert.co.z - (z_base + trunk_h - 0.8)) / 2.6))
                lp[uv].uv = (lp.vert.co.x * 0.7, lp.vert.co.y * 0.7)
                lp[col] = (0.52 + 0.52 * ht, 0.60 + 0.50 * ht, 0.46 + 0.36 * ht, 1.0)


def build_rm_trees():
    reset_scene()
    mats = ["mat_rm_bark", "mat_rm_cypress"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # Italian Cypresses framing Capitoline Temple Hill, Aqueduct flanks & Domus corners!
    cypresses = [
        (46.8, 17.5, 2.2, 6.8, 0.85), (48.4, 21.8, 3.0, 7.2, 0.90),
        (71.5, 18.0, 2.2, 6.9, 0.88), (72.2, 24.5, 2.8, 7.5, 0.92),
        (53.0, 33.5, 2.5, 6.6, 0.84), (66.5, 33.0, 2.6, 7.0, 0.86),
        (69.5, -13.5, 0.1, 6.5, 0.82), (70.5, -24.5, 0.1, 7.1, 0.88),
        (44.2, -31.5, 0.1, 5.8, 0.76), (68.0, -31.0, 0.1, 6.4, 0.82),
        (14.8, 7.8, 0.1, 6.2, 0.80), (15.5, -6.5, 0.1, 5.9, 0.78),
    ]
    for i, (tx, ty, tz, th, tr) in enumerate(cypresses):
        add_italian_cypress(bm, tx, ty, tz, th, tr, 0, 1, uv, col, seed=850 + i * 13)

    # Sculptural Roman Umbrella Pines (罗马伞松) accenting the hillside & Forum edge!
    pines = [
        (45.5, 11.5, 0.1, 7.8, 2.8),
        (71.0, 8.5,  0.1, 8.4, 3.0),
        (43.5, 28.0, 0.1, 7.6, 2.7),
        (69.5, -4.5, 0.1, 7.2, 2.6),
    ]
    for i, (tx, ty, tz, th, tr) in enumerate(pines):
        add_roman_umbrella_pine(bm, tx, ty, tz, th, tr, 0, 1, uv, col, seed=920 + i * 19)

    obj = ensure_obj("RM_Mediterranean_Trees", bm, mats)
    export_glb([obj], "rm_trees.glb")


if __name__ == "__main__":
    build_rm_underground()
    build_rm_street_domus()
    build_rm_insula()
    build_rm_sky_civic()
    build_rm_trees()
    print("=== ALL ANCIENT ROME 3-LAYER CUTAWAY GLBS EXPORTED SUCCESSFULLY ===")
