"""
Blender 5.2 Parametric Hero Architecture Builder — Part ②《双城纪》
EASTERN DIORAMA: Ming-Qing Beijing Imperial Ritual Axis (明清北京礼制中轴微缩带)
- Centered at X = -44.0m (Three.js & Blender X match; Blender Y = -Three.js Z; Blender Z = Three.js Y)
  - South front (午门城墙): Three.js Z = +29m -> Blender Y = -29m
  - North rear (后市鼓楼): Three.js Z = -29m -> Blender Y = +29m
  - Left Ancestral Temple (左祖·太庙, East of axis): X = -26m (Emperor faces South +Z -> Left is East +X!)
  - Right Land/Grain Altar (右社·社稷坛五色土, West of axis): X = -62m
- Enforces permanent 3D Historical Art Redline:
  - Authentic weathering vertex colors (damp base rain-splash, eave AO shadow, sun-worn top edges)
  - Subtle organic hand-built architectural imperfections & bevelled/chipped masonry corners
  - Real structural parametrization: multi-tier dougong brackets, curved upturned roofs (举折+起翘),
    carved three-tier Hanbaiyu xumizuo terrace & balustrades, arched city portals & marble bridges.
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

CX = -44.0  # Eastern Diorama X center in world meters

# ---------- MATERIAL REGISTRY ----------
MAT_COLORS = {
    "mat_bj_cinnabar":      (0.46, 0.11, 0.08, 1.0),
    "mat_bj_imperial_tile": (0.76, 0.56, 0.16, 1.0),
    "mat_bj_grey_tile":     (0.24, 0.25, 0.27, 1.0),
    "mat_bj_city_brick":    (0.32, 0.33, 0.34, 1.0),
    "mat_bj_hanbaiyu":      (0.84, 0.81, 0.75, 1.0),
    "mat_bj_flagstone":     (0.42, 0.41, 0.39, 1.0),
    "mat_bj_dougong":       (0.14, 0.26, 0.32, 1.0),
    "mat_bj_bronze":        (0.26, 0.24, 0.18, 1.0),
    "mat_bj_dark_wood":     (0.18, 0.11, 0.08, 1.0),
    "mat_bj_strata":        (0.30, 0.25, 0.20, 1.0),
    "mat_bj_lantern":       (0.95, 0.62, 0.22, 1.0),
    "mat_bj_pine_bark":     (0.24, 0.18, 0.14, 1.0),
    "mat_bj_pine_needle":   (0.12, 0.22, 0.13, 1.0),
    "mat_bj_five_earth":    (0.75, 0.60, 0.25, 1.0),
    "mat_bj_banner":        (0.68, 0.22, 0.14, 1.0),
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
        bsdf.inputs["Roughness"].default_value = 0.78
    return m


def ensure_obj(name, bm, mat_names):
    """Finalize bmesh with box UVs (if not set), assign materials, and create Blender object."""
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
    print(f"[BJ GLB OK] {filename} ({size_kb:.1f} KB)")


def setup_bm_layers(bm):
    uv_layer = bm.loops.layers.uv.verify()
    col_layer = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
    return uv_layer, col_layer


def apply_box_uv_and_weathering(faces, uv_layer, col_layer, uv_scale=0.35,
                                base_z=0.0, top_z=6.0, base_tint=(0.76, 0.75, 0.72),
                                top_tint=(1.04, 1.02, 0.98), noise_amp=0.05, seed=1):
    rng = random.Random(seed)
    span = max(top_z - base_z, 0.25)
    for f in faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        face_jitter = rng.uniform(-noise_amp, noise_amp)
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
            # Subtle realistic vertical weathering gradient (darker/damp near base, sun-touched above)
            r = base_tint[0] + (top_tint[0] - base_tint[0]) * (t ** 0.7) + face_jitter
            g = base_tint[1] + (top_tint[1] - base_tint[1]) * (t ** 0.7) + face_jitter
            b = base_tint[2] + (top_tint[2] - base_tint[2]) * (t ** 0.7) + face_jitter
            # Subtle underside AO darkening
            if n.z < -0.4:
                r *= 0.74; g *= 0.74; b *= 0.75
            loop[col_layer] = (max(0.15, min(1.15, r)), max(0.15, min(1.15, g)), max(0.15, min(1.15, b)), 1.0)


def add_box(bm, center, size, mat_idx, uv_layer, col_layer, uv_scale=0.35,
            taper_top=1.0, base_tint=(0.78, 0.77, 0.74), top_tint=(1.03, 1.01, 0.98),
            rot_z=0.0, seed=1, chip_edges=0.0):
    cx, cy, cz = center
    sx, sy, sz = size
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    rng = random.Random(seed)
    for v in verts:
        x, y, z = v.co.x * sx, v.co.y * sy, v.co.z * sz
        if z > 0 and taper_top != 1.0:
            x *= taper_top
            y *= taper_top
        if chip_edges > 0:
            x += rng.uniform(-chip_edges, chip_edges)
            y += rng.uniform(-chip_edges, chip_edges)
            z += rng.uniform(-chip_edges * 0.5, chip_edges * 0.5)
        if rot_z != 0.0:
            ca, sa = math.cos(rot_z), math.sin(rot_z)
            x, y = x * ca - y * sa, x * sa + y * ca
        v.co = Vector((cx + x, cy + y, cz + z))
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    bm.normal_update()
    apply_box_uv_and_weathering(faces, uv_layer, col_layer, uv_scale=uv_scale,
                                base_z=cz - sz * 0.5, top_z=cz + sz * 0.5,
                                base_tint=base_tint, top_tint=top_tint, seed=seed)
    return faces


def add_cylinder(bm, center, radius_bot, radius_top, height, segs, mat_idx, uv_layer, col_layer,
                 uv_scale=0.5, base_tint=(0.82, 0.78, 0.74), top_tint=(1.0, 0.98, 0.96), seed=1):
    cx, cy, cz = center
    res = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=radius_bot, radius2=radius_top, depth=height
    )
    verts = res["verts"]
    for v in verts:
        v.co += Vector((cx, cy, cz))
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    bm.normal_update()
    # Cylindrical UV + damp/pale rain-splash base patina (permanent art redline!)
    rng = random.Random(seed)
    z0 = cz - height * 0.5
    for f in faces:
        for loop in f.loops:
            co = loop.vert.co
            ang = math.atan2(co.y - cy, co.x - cx)
            t = max(0.0, min(1.0, (co.z - z0) / max(height, 0.1)))
            loop[uv_layer].uv = ((ang / (2 * math.pi) + 0.5) * radius_bot * 6.28 * uv_scale, (co.z - z0) * uv_scale)
            # Subtle pale dusty rain-splash near bottom 12% of cinnabar wooden column!
            if t < 0.12:
                splash = (0.12 - t) / 0.12
                r = base_tint[0] * (1.0 - 0.12 * splash) + 0.18 * splash
                g = base_tint[1] * (1.0 - 0.05 * splash) + 0.17 * splash
                b = base_tint[2] * (1.0 - 0.02 * splash) + 0.16 * splash
            else:
                r = base_tint[0] + (top_tint[0] - base_tint[0]) * t
                g = base_tint[1] + (top_tint[1] - base_tint[1]) * t
                b = base_tint[2] + (top_tint[2] - base_tint[2]) * t
            j = rng.uniform(-0.025, 0.025)
            loop[col_layer] = (max(0.2, min(1.15, r + j)), max(0.2, min(1.15, g + j)), max(0.2, min(1.15, b + j)), 1.0)
    return faces


def add_curved_chinese_roof(bm, cx, cy, z_eave, width_x, depth_y, ridge_h, ridge_len_x,
                            mat_tile_idx, mat_ridge_idx, mat_bronze_idx, uv_layer, col_layer,
                            eave_lift=0.65, tile_uv=0.45, hip_roof=True, seed=10):
    """
    Parametric authentic Chinese catenary curved roof (举折 + 飞檐起翘) with distinct roof ridges,
    upturned corner eaves, and oxidized bronze chiwei (鸱尾) finials!
    """
    nx = 18
    ny = 12
    hx = width_x * 0.5
    hy = depth_y * 0.5
    hr = max(0.15, min(hx * 0.85, ridge_len_x * 0.5))
    rng = random.Random(seed)

    # Create a structured grid surface over [-hx..hx] x [-hy..hy] with authentic hipped/gabled elevation
    grid = []
    for iy in range(ny + 1):
        vy = (iy / ny) * 2.0 - 1.0  # -1..1
        y = vy * hy
        row = []
        for ix in range(nx + 1):
            vx = (ix / nx) * 2.0 - 1.0  # -1..1
            x = vx * hx
            # Distance to main ridge segment [-hr, hr] along X
            dx_ridge = max(0.0, abs(x) - hr)
            if hip_roof:
                norm_x = dx_ridge / max(hx - hr, 0.01)
                norm_y = abs(y) / max(hy, 0.01)
                d = max(norm_x, norm_y)  # 0 at ridge, 1 at eave
            else:
                # Gable-hip (歇山顶) subtle overhang
                norm_x = dx_ridge / max(hx - hr, 0.01)
                norm_y = abs(y) / max(hy, 0.01)
                d = max(norm_x * 0.88, norm_y)

            d = max(0.0, min(1.0, d))
            # Authentic Chinese Ju-Zhe (举折) concave curve: steeper near ridge, swooping gently to eaves
            z_curve = ridge_h * ((1.0 - d) ** 1.48)

            # Authentic corner upturned flying eaves (翼角起翘)!
            corner_fac = (abs(vx) ** 2.6) * (abs(vy) ** 2.6)
            z_lift = eave_lift * corner_fac

            # Subtle real-world ceramic sag/organic undulation so it never looks like sterile CAD
            sag = -0.025 * math.sin(vx * math.pi * 4.0) * d
            v = bm.verts.new((cx + x, cy + y, z_eave + z_curve + z_lift + sag))
            row.append((v, vx, vy, d))
        grid.append(row)

    # Create roof surface + slight roof soffit thickness via solidify-like bottom layer
    roof_faces = []
    for iy in range(ny):
        for ix in range(nx):
            v00, vx00, vy00, d00 = grid[iy][ix]
            v10, vx10, vy10, d10 = grid[iy][ix + 1]
            v11, vx11, vy11, d11 = grid[iy + 1][ix + 1]
            v01, vx01, vy01, d01 = grid[iy + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.material_index = mat_tile_idx
            roof_faces.append(f)

    # Thick underside lip around perimeter eaves (so upward camera angles show solid eaves & rafters!)
    thick = 0.24
    bot_grid = []
    for iy in range(ny + 1):
        brow = []
        for ix in range(nx + 1):
            v, vx, vy, d = grid[iy][ix]
            bv = bm.verts.new((v.co.x, v.co.y, v.co.z - thick))
            brow.append(bv)
        bot_grid.append(brow)

    for iy in range(ny):
        for ix in range(nx):
            f = bm.faces.new((bot_grid[iy][ix], bot_grid[iy + 1][ix], bot_grid[iy + 1][ix + 1], bot_grid[iy][ix + 1]))
            f.material_index = mat_ridge_idx
            roof_faces.append(f)

    # Stitch outer rim of eaves
    for ix in range(nx):
        for edge_iy, flip in ((0, False), (ny, True)):
            a0, a1 = grid[edge_iy][ix][0], grid[edge_iy][ix + 1][0]
            b0, b1 = bot_grid[edge_iy][ix], bot_grid[edge_iy][ix + 1]
            f = bm.faces.new((a1, a0, b0, b1) if not flip else (a0, a1, b1, b0))
            f.material_index = mat_ridge_idx
            roof_faces.append(f)
    for iy in range(ny):
        for edge_ix, flip in ((0, True), (nx, False)):
            a0, a1 = grid[iy][edge_ix][0], grid[iy + 1][edge_ix][0]
            b0, b1 = bot_grid[iy][edge_ix], bot_grid[iy + 1][edge_ix]
            f = bm.faces.new((a1, a0, b0, b1) if not flip else (a0, a1, b1, b0))
            f.material_index = mat_ridge_idx
            roof_faces.append(f)

    bm.normal_update()
    # Apply tile-aligned UVs & kiln-variation + rain-streak weathering vertex colors
    for f in roof_faces:
        kiln_var = rng.uniform(-0.055, 0.05)
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_layer].uv = ((co.x - cx) * tile_uv, (co.y - cy) * tile_uv)
            rel_z = max(0.0, min(1.0, (co.z - z_eave) / max(ridge_h, 0.3)))
            # Rain streak darkening near lower eaves, warmer kiln gold near ridge
            r = 0.84 + 0.22 * rel_z + kiln_var
            g = 0.82 + 0.20 * rel_z + kiln_var
            b = 0.78 + 0.16 * rel_z + kiln_var
            if f.normal.z < -0.3:
                r *= 0.55; g *= 0.52; b *= 0.48
            loop[col_layer] = (max(0.2, min(1.15, r)), max(0.2, min(1.15, g)), max(0.2, min(1.15, b)), 1.0)

    # Raised Main Ridge Beam (正脊) + Oxidized Bronze/Glazed Chiwei (鸱尾) finials
    add_box(bm, (cx, cy, z_eave + ridge_h + 0.22), (ridge_len_x + 0.3, 0.42, 0.48),
            mat_ridge_idx, uv_layer, col_layer, uv_scale=0.6,
            base_tint=(0.86, 0.82, 0.74), top_tint=(1.04, 1.0, 0.94), seed=seed + 1)
    for side in (-1, 1):
        fx = cx + side * hr
        # Curved sculpted Chiwei ridge dragon finial
        add_box(bm, (fx, cy, z_eave + ridge_h + 0.62), (0.55, 0.38, 0.85),
                mat_bronze_idx, uv_layer, col_layer, uv_scale=0.8, taper_top=0.65,
                base_tint=(0.78, 0.82, 0.74), top_tint=(0.95, 0.92, 0.80), seed=seed + 5 + side)

    # 4 Diagonal Corner Hip Ridges (垂脊) + Miniature Ridge Beasts (脊兽)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p0 = Vector((cx + sx * hr, cy + sy * 0.15, z_eave + ridge_h + 0.14))
            p1 = Vector((cx + sx * hx, cy + sy * hy, z_eave + eave_lift + 0.16))
            steps = 7
            for k in range(steps):
                t = (k + 0.5) / steps
                # Match roof catenary curve
                px = p0.x + (p1.x - p0.x) * t
                py = p0.y + (p1.y - p0.y) * t
                pz = z_eave + ridge_h * ((1.0 - t) ** 1.48) + eave_lift * (t ** 5.2) + 0.16
                seg_len = (p1 - p0).length / steps * 1.08
                ang = math.atan2(p1.y - p0.y, p1.x - p0.x)
                add_box(bm, (px, py, pz), (seg_len, 0.26, 0.28), mat_ridge_idx,
                        uv_layer, col_layer, uv_scale=0.6, rot_z=ang, seed=seed + k * 7)
            # Iconic silhouette of ridge beasts perched near upturned eave tips!
            for b_i in range(3):
                bt = 0.76 + b_i * 0.08
                bx = p0.x + (p1.x - p0.x) * bt
                by = p0.y + (p1.y - p0.y) * bt
                bz = z_eave + ridge_h * ((1.0 - bt) ** 1.48) + eave_lift * (bt ** 5.2) + 0.42
                add_box(bm, (bx, by, bz), (0.18, 0.16, 0.26), mat_bronze_idx,
                        uv_layer, col_layer, uv_scale=1.0, taper_top=0.6, seed=seed + 90 + b_i)


def add_palace_hall(bm, cx, cy, z_base, w, d, h_col, n_cols_x, n_cols_y,
                    mat_cinnabar, mat_dougong, mat_tile, mat_ridge, mat_bronze, mat_dark,
                    uv_layer, col_layer, double_eave=True, tile_uv=0.45, seed=100):
    """Build a complete Ming-Qing imperial hall with colonnade, recessed lattice walls, procedural dougong & curved roof."""
    # Inner core hall chamber (recessed behind outer colonnade so deep dramatic veranda shadows appear!)
    core_w = w - 2.4
    core_d = d - 2.2
    add_box(bm, (cx, cy, z_base + h_col * 0.5), (core_w, core_d, h_col),
            mat_cinnabar, uv_layer, col_layer, uv_scale=0.38,
            base_tint=(0.74, 0.72, 0.70), top_tint=(0.98, 0.94, 0.92), seed=seed)

    # Dark carved wooden lattice doors (隔扇门) on South (-Y) and North (+Y) facades
    n_doors = max(3, n_cols_x - 2)
    door_span = core_w * 0.72
    for di in range(n_doors):
        dx = cx - door_span * 0.5 + (di + 0.5) * (door_span / n_doors)
        for sy in (-1, 1):
            add_box(bm, (dx, cy + sy * (core_d * 0.5 + 0.08), z_base + h_col * 0.42),
                    (door_span / n_doors * 0.78, 0.18, h_col * 0.78),
                    mat_dark, uv_layer, col_layer, uv_scale=0.6,
                    base_tint=(0.82, 0.78, 0.72), top_tint=(1.02, 0.96, 0.88), seed=seed + di)

    # Outer Perimeter Cinnabar Timber Columns (with stone plinth bases!)
    col_r = 0.24 if double_eave else 0.18
    xs = [cx - w * 0.5 + i * (w / (n_cols_x - 1)) for i in range(n_cols_x)]
    ys = [cy - d * 0.5 + j * (d / (n_cols_y - 1)) for j in range(n_cols_y)]
    for ix, px in enumerate(xs):
        for iy, py in enumerate(ys):
            if ix in (0, n_cols_x - 1) or iy in (0, n_cols_y - 1):
                # Column shaft
                add_cylinder(bm, (px, py, z_base + h_col * 0.5 + 0.16), col_r * 1.04, col_r * 0.94,
                             h_col - 0.16, 10, mat_cinnabar, uv_layer, col_layer, uv_scale=0.7,
                             base_tint=(0.84, 0.79, 0.76), top_tint=(1.02, 0.98, 0.96), seed=seed + ix * 13 + iy)
                # Carved weathered drum plinth (柱础石)
                add_cylinder(bm, (px, py, z_base + 0.14), col_r * 1.48, col_r * 1.32,
                             0.28, 10, mat_ridge, uv_layer, col_layer, uv_scale=0.8,
                             base_tint=(0.76, 0.75, 0.72), top_tint=(0.98, 0.96, 0.92), seed=seed + 50 + ix)

    # Painted Hexi Architrave & Procedural Dougong Bracket Band (额枋 + 斗拱层!)
    dg_z = z_base + h_col + 0.38
    add_box(bm, (cx, cy, dg_z), (w + 0.45, d + 0.45, 0.78),
            mat_dougong, uv_layer, col_layer, uv_scale=0.55,
            base_tint=(0.76, 0.78, 0.78), top_tint=(0.96, 0.98, 0.98), seed=seed + 2)

    # Parametric stepped Dougong bracket clusters jutting cleanly under the eaves!
    dg_step = 1.65
    nx_dg = max(4, int(w / dg_step))
    ny_dg = max(3, int(d / dg_step))
    for i in range(nx_dg + 1):
        px = cx - w * 0.5 + i * (w / nx_dg)
        for sy in (-1, 1):
            py = cy + sy * (d * 0.5 + 0.34)
            add_box(bm, (px, py, dg_z + 0.08), (0.36, 0.62, 0.46), mat_dougong, uv_layer, col_layer, uv_scale=0.8, seed=seed + i)
            add_box(bm, (px, py + sy * 0.16, dg_z + 0.32), (0.58, 0.72, 0.24), mat_dougong, uv_layer, col_layer, uv_scale=0.8, seed=seed + i + 30)
    for j in range(1, ny_dg):
        py = cy - d * 0.5 + j * (d / ny_dg)
        for sx in (-1, 1):
            px = cx + sx * (w * 0.5 + 0.34)
            add_box(bm, (px, py, dg_z + 0.08), (0.62, 0.36, 0.46), mat_dougong, uv_layer, col_layer, uv_scale=0.8, seed=seed + j)
            add_box(bm, (px + sx * 0.16, py, dg_z + 0.32), (0.72, 0.58, 0.24), mat_dougong, uv_layer, col_layer, uv_scale=0.8, seed=seed + j + 40)

    eave1_z = z_base + h_col + 0.78
    if double_eave:
        # Lower skirt eave (下檐)
        add_curved_chinese_roof(bm, cx, cy, eave1_z, w + 3.8, d + 3.6, 2.35, w * 0.72,
                                mat_tile, mat_ridge, mat_bronze, uv_layer, col_layer,
                                eave_lift=0.62, tile_uv=tile_uv, hip_roof=True, seed=seed + 20)
        # Upper clerestory tier + upper dougong frieze
        up_w, up_d, up_h = w * 0.74, d * 0.66, 2.05
        up_z = eave1_z + 1.55
        add_box(bm, (cx, cy, up_z + up_h * 0.5), (up_w, up_d, up_h),
                mat_cinnabar, uv_layer, col_layer, uv_scale=0.45,
                base_tint=(0.76, 0.74, 0.72), top_tint=(1.0, 0.98, 0.95), seed=seed + 25)
        add_box(bm, (cx, cy, up_z + up_h + 0.32), (up_w + 0.5, up_d + 0.5, 0.64),
                mat_dougong, uv_layer, col_layer, uv_scale=0.6, seed=seed + 26)
        # Grand Imperial Upper Double-Eaved Hip Roof (上檐重檐庑殿顶!)
        add_curved_chinese_roof(bm, cx, cy, up_z + up_h + 0.58, up_w + 3.6, up_d + 3.4, 3.85, up_w * 0.66,
                                mat_tile, mat_ridge, mat_bronze, uv_layer, col_layer,
                                eave_lift=0.82, tile_uv=tile_uv, hip_roof=True, seed=seed + 30)
    else:
        add_curved_chinese_roof(bm, cx, cy, eave1_z, w + 2.8, d + 2.6, 2.6, w * 0.62,
                                mat_tile, mat_ridge, mat_bronze, uv_layer, col_layer,
                                eave_lift=0.48, tile_uv=tile_uv, hip_roof=True, seed=seed + 35)


def add_marble_balustrade_line(bm, p0, p1, z, mat_idx, uv_layer, col_layer, post_spacing=1.55, seed=1):
    """Add weathered Hanbaiyu marble balustrade panels & carved finial posts (望柱 + 栏板)."""
    v0 = Vector((p0[0], p0[1], z))
    v1 = Vector((p1[0], p1[1], z))
    diff = v1 - v0
    length = diff.length
    if length < 0.4:
        return
    ang = math.atan2(diff.y, diff.x)
    mid = (v0 + v1) * 0.5
    # Rail panel + weathered sun-bleached top rail
    add_box(bm, (mid.x, mid.y, z + 0.34), (length, 0.16, 0.56), mat_idx, uv_layer, col_layer,
            uv_scale=0.7, rot_z=ang, base_tint=(0.78, 0.76, 0.72), top_tint=(1.04, 1.02, 0.98), seed=seed)
    add_box(bm, (mid.x, mid.y, z + 0.64), (length + 0.06, 0.24, 0.12), mat_idx, uv_layer, col_layer,
            uv_scale=0.7, rot_z=ang, base_tint=(0.88, 0.86, 0.82), top_tint=(1.06, 1.04, 1.0), seed=seed + 1)
    n_posts = max(2, int(length / post_spacing) + 1)
    for i in range(n_posts):
        t = i / (n_posts - 1)
        p = v0.lerp(v1, t)
        add_box(bm, (p.x, p.y, z + 0.48), (0.24, 0.24, 0.96), mat_idx, uv_layer, col_layer,
                uv_scale=0.9, rot_z=ang, base_tint=(0.78, 0.76, 0.72), top_tint=(1.05, 1.03, 0.98), seed=seed + i + 10)
        # Carved lotus/cloud finial top
        add_box(bm, (p.x, p.y, z + 1.02), (0.20, 0.20, 0.18), mat_idx, uv_layer, col_layer,
                uv_scale=1.0, taper_top=0.55, rot_z=ang, seed=seed + i + 30)


def add_arched_stone_bridge(bm, cx, cy, z_deck, width_x, length_y, arch_h, mat_idx, uv_layer, col_layer, seed=1):
    """Build an authentic arched Hanbaiyu Jinshui Marble Bridge (内金水桥) spanning along Y."""
    steps = 12
    hy = length_y * 0.5
    for i in range(steps):
        t0 = i / steps
        t1 = (i + 1) / steps
        tm = (t0 + t1) * 0.5
        y = cy - hy + tm * length_y
        # Graceful parabolic bridge camber
        camber = arch_h * math.sin(tm * math.pi)
        seg_l = (length_y / steps) * 1.08
        # Arch deck thickness tapers toward crown
        deck_t = 0.52 + (1.0 - math.sin(tm * math.pi)) * 0.95
        add_box(bm, (cx, y, z_deck + camber - deck_t * 0.5 + 0.35), (width_x, seg_l, deck_t),
                mat_idx, uv_layer, col_layer, uv_scale=0.55,
                base_tint=(0.74, 0.73, 0.70), top_tint=(1.04, 1.02, 0.98), seed=seed + i)
        # Balustrade posts on left & right edges
        for sx in (-1, 1):
            px = cx + sx * (width_x * 0.5 - 0.14)
            add_box(bm, (px, y, z_deck + camber + 0.62), (0.20, seg_l, 0.52),
                    mat_idx, uv_layer, col_layer, uv_scale=0.8, seed=seed + 50 + i)
            if i % 2 == 0:
                add_box(bm, (px, y, z_deck + camber + 0.86), (0.24, 0.24, 0.82),
                        mat_idx, uv_layer, col_layer, uv_scale=0.9, seed=seed + 90 + i)


def add_arched_wall_portal_segment(bm, cx, cy, z_base, seg_w, depth_y, wall_h, arch_w, arch_h,
                                   mat_brick, mat_stone, uv_layer, col_layer, seed=1):
    """Parametric Ming-Qing city wall section pierced by a true semicircular brick/stone archway!"""
    hw = seg_w * 0.5
    aw = arch_w * 0.5
    pillar_w = hw - aw
    # Left and right flanking battered wall piers
    if pillar_w > 0.1:
        for sx in (-1, 1):
            px = cx + sx * (aw + pillar_w * 0.5)
            add_box(bm, (px, cy, z_base + wall_h * 0.5), (pillar_w, depth_y, wall_h),
                    mat_brick, uv_layer, col_layer, uv_scale=0.28, taper_top=0.92,
                    base_tint=(0.72, 0.72, 0.70), top_tint=(1.02, 1.01, 0.98), seed=seed + sx)
    # Semicircular arch spandrel & stone voussoir ring above arch_h
    arch_r = aw
    spring_z = z_base + max(0.8, arch_h - arch_r)
    # Side vertical pier walls below spring line inside arch bay (zero needed; piers already flank it)
    n_seg = 12
    for i in range(n_seg):
        a0 = math.pi * (i / n_seg)
        a1 = math.pi * ((i + 1) / n_seg)
        am = (a0 + a1) * 0.5
        # Voussoir arch stone block
        vx = cx + math.cos(am) * (arch_r + 0.22)
        vz = spring_z + math.sin(am) * (arch_r + 0.22)
        vw = (math.pi * (arch_r + 0.22) / n_seg) * 1.12
        # Build spandrel column from arch top up to wall_h
        top_arch_z = spring_z + math.sin(am) * (arch_r + 0.15)
        sp_h = (z_base + wall_h) - top_arch_z
        if sp_h > 0.15:
            x0 = cx + math.cos(a1) * arch_r
            x1 = cx + math.cos(a0) * arch_r
            xm = (x0 + x1) * 0.5
            xw = abs(x1 - x0) * 1.06
            add_box(bm, (xm, cy, top_arch_z + sp_h * 0.5), (xw, depth_y * 0.94, sp_h),
                    mat_brick, uv_layer, col_layer, uv_scale=0.28,
                    base_tint=(0.76, 0.76, 0.74), top_tint=(1.02, 1.01, 0.98), seed=seed + 20 + i)
        # Carved white stone arch trim ring on South & North wall faces
        for sy in (-1, 1):
            add_box(bm, (vx, cy + sy * (depth_y * 0.46), vz), (vw, 0.38, 0.44),
                    mat_stone, uv_layer, col_layer, uv_scale=0.65,
                    base_tint=(0.78, 0.77, 0.74), top_tint=(1.0, 0.99, 0.96), seed=seed + 60 + i)


# ==============================================================================
# 1. BASE PLINTH, IMPERIAL COURTYARDS, JINSHUI CANAL & BRIDGES (`bj_base.glb`)
# ==============================================================================
def build_bj_base():
    reset_scene()
    mats = ["mat_bj_flagstone", "mat_bj_hanbaiyu", "mat_bj_strata", "mat_bj_city_brick"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # Diorama slab base: X in [-76..-12] (width 64m), Y in [-38..+38] (length 76m)
    # Note: Inner Jinshui River cuts across Y = -16.5m (Three.js Z = +16.5m), canal width 4.6m
    # Build main slab in 2 sections North & South of the recessed Jinshui canal!
    # South section: Y in [-38..-18.8] -> center Y = -28.4, len = 19.2
    add_box(bm, (CX, -28.4, -2.5), (64.0, 19.2, 5.0), 2, uv, col, uv_scale=0.18,
            base_tint=(0.58, 0.54, 0.48), top_tint=(0.88, 0.86, 0.82), seed=1)
    # North section: Y in [-14.2..+38] -> center Y = +11.9, len = 52.2
    add_box(bm, (CX, 11.9, -2.5), (64.0, 52.2, 5.0), 2, uv, col, uv_scale=0.18,
            base_tint=(0.58, 0.54, 0.48), top_tint=(0.88, 0.86, 0.82), seed=2)
    # Recessed canal floor: Y in [-18.8..-14.2], Z = -5.0..-0.95
    add_box(bm, (CX, -16.5, -2.975), (64.0, 4.6, 4.05), 2, uv, col, uv_scale=0.22,
            base_tint=(0.45, 0.46, 0.44), top_tint=(0.68, 0.70, 0.66), seed=3)

    # Top Flagstone Courtyard Paving (Y=0.0..0.14)
    add_box(bm, (CX, -28.4, 0.06), (63.4, 18.8, 0.14), 0, uv, col, uv_scale=0.24,
            base_tint=(0.86, 0.84, 0.80), top_tint=(1.02, 1.0, 0.96), seed=4)
    add_box(bm, (CX, 11.9, 0.06), (63.4, 51.8, 0.14), 0, uv, col, uv_scale=0.24,
            base_tint=(0.86, 0.84, 0.80), top_tint=(1.02, 1.0, 0.96), seed=5)

    # Sculpted grey-brick museum diorama bezel rim around all 4 edges
    add_box(bm, (CX, -38.1, -2.4), (64.8, 0.8, 5.2), 3, uv, col, uv_scale=0.28, seed=6)
    add_box(bm, (CX, 38.1, -2.4), (64.8, 0.8, 5.2), 3, uv, col, uv_scale=0.28, seed=7)
    add_box(bm, (CX - 32.1, 0.0, -2.4), (0.8, 76.6, 5.2), 3, uv, col, uv_scale=0.28, seed=8)
    add_box(bm, (CX + 32.1, 0.0, -2.4), (0.8, 76.6, 5.2), 3, uv, col, uv_scale=0.28, seed=9)

    # Carved Hanbaiyu Marble Embankments & Balustrades lining Inner Jinshui River (内金水河)
    for sy_edge in (-18.8, -14.2):
        add_box(bm, (CX, sy_edge, -0.35), (63.0, 0.65, 1.15), 1, uv, col, uv_scale=0.45,
                base_tint=(0.72, 0.74, 0.70), top_tint=(1.02, 1.0, 0.96), seed=12)
        # Balustrades with openings for the 3 bridges (at X = CX, CX-8.5, CX+8.5)
        segs = [(-31.2, -10.8), (-6.2, -2.4), (2.4, 6.2), (10.8, 31.2)]
        for a, b in segs:
            add_marble_balustrade_line(bm, (CX + a, sy_edge), (CX + b, sy_edge), 0.16, 1, uv, col, seed=15 + int(a))

    # 3 Arched White-Marble Inner Jinshui Bridges (内金水桥: Central Imperial Bridge wider + 2 flanking)
    add_arched_stone_bridge(bm, CX, -16.5, 0.0, 3.8, 6.2, 0.95, 1, uv, col, seed=21)
    add_arched_stone_bridge(bm, CX - 8.5, -16.5, 0.0, 2.8, 5.8, 0.80, 1, uv, col, seed=22)
    add_arched_stone_bridge(bm, CX + 8.5, -16.5, 0.0, 2.8, 5.8, 0.80, 1, uv, col, seed=23)

    # Slightly elevated Central Imperial Way (御道) running uninterrupted along the exact meridian axis!
    add_box(bm, (CX, -28.4, 0.16), (4.2, 18.6, 0.12), 1, uv, col, uv_scale=0.32,
            base_tint=(0.88, 0.86, 0.82), top_tint=(1.04, 1.02, 0.98), seed=24)
    add_box(bm, (CX, 11.8, 0.16), (4.2, 51.2, 0.12), 1, uv, col, uv_scale=0.32,
            base_tint=(0.88, 0.86, 0.82), top_tint=(1.04, 1.02, 0.98), seed=25)

    # Orthogonal secondary avenue curbs echoing《考工记》经纬棋盘秩序
    for off_x in (-16.5, 16.5):
        add_box(bm, (CX + off_x, 12.0, 0.14), (2.2, 48.0, 0.08), 0, uv, col, uv_scale=0.35, seed=26)
    for off_y in (-11.0, 14.5, 24.0):
        add_box(bm, (CX, off_y, 0.14), (60.0, 2.2, 0.08), 0, uv, col, uv_scale=0.35, seed=27)

    obj = ensure_obj("BJ_Base_Diorama", bm, mats)
    export_glb([obj], "bj_base.glb")


# ==============================================================================
# 2. MERIDIAN GATE, CITY WALLS & WATCHTOWERS (`bj_meridian_gate.glb`)
# ==============================================================================
def build_bj_meridian_gate():
    reset_scene()
    mats = ["mat_bj_city_brick", "mat_bj_hanbaiyu", "mat_bj_cinnabar", "mat_bj_dougong",
            "mat_bj_imperial_tile", "mat_bj_grey_tile", "mat_bj_bronze", "mat_bj_dark_wood"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    wall_y = -29.0  # Three.js Z = +29m (South front!)
    wall_h = 5.6
    wall_d = 5.2

    # Central Meridian Gate 3-Portal Bastion (午门三阙 · 旁三门意象!)
    add_arched_wall_portal_segment(bm, CX, wall_y, 0.1, 7.6, wall_d + 1.2, wall_h, 3.8, 4.1, 0, 1, uv, col, seed=101)
    add_arched_wall_portal_segment(bm, CX - 6.8, wall_y, 0.1, 6.2, wall_d + 0.8, wall_h, 2.7, 3.5, 0, 1, uv, col, seed=102)
    add_arched_wall_portal_segment(bm, CX + 6.8, wall_y, 0.1, 6.2, wall_d + 0.8, wall_h, 2.7, 3.5, 0, 1, uv, col, seed=103)

    # Iconic Meridian Gate Forward Wing Bastions (午门东西雁翅楼城台!)
    for sx in (-1, 1):
        wx = CX + sx * 12.6
        add_box(bm, (wx, wall_y - 3.6, wall_h * 0.5 + 0.08), (4.6, 10.6, wall_h),
                0, uv, col, uv_scale=0.26, taper_top=0.92,
                base_tint=(0.72, 0.72, 0.70), top_tint=(1.02, 1.01, 0.98), seed=105 + sx)
        # Wing Pavilion perched atop each Meridian wing bastion (雁翅阙亭!)
        add_palace_hall(bm, wx, wall_y - 5.2, wall_h + 0.1, 3.4, 5.8, 2.5, 3, 4,
                        2, 3, 4, 1, 6, 7, uv, col, double_eave=False, tile_uv=0.55, seed=110 + sx)
        # Connecting East & West South City Wall Wings out to corner towers
        add_box(bm, (CX + sx * 22.8, wall_y, wall_h * 0.46 + 0.08), (16.4, wall_d * 0.82, wall_h * 0.92),
                0, uv, col, uv_scale=0.25, taper_top=0.90,
                base_tint=(0.72, 0.72, 0.70), top_tint=(1.0, 1.0, 0.98), seed=115 + sx)
        # Battlement crenellations (城墙垛口) along south city wall
        for ci in range(11):
            bx = CX + sx * (15.2 + ci * 1.45)
            add_box(bm, (bx, wall_y - 1.9, wall_h * 0.92 + 0.55), (0.85, 0.42, 0.95),
                    0, uv, col, uv_scale=0.5, seed=130 + ci)

        # Corner Watchtower Bastion (东南/西南角楼台基 + 重檐角楼意象!)
        tx = CX + sx * 30.2
        add_box(bm, (tx, wall_y, wall_h * 0.52 + 0.08), (5.4, 5.4, wall_h * 1.04),
                0, uv, col, uv_scale=0.26, taper_top=0.90, seed=140 + sx)
        add_palace_hall(bm, tx, wall_y, wall_h * 1.04 + 0.08, 3.8, 3.8, 2.3, 3, 3,
                        2, 3, 4, 1, 6, 7, uv, col, double_eave=True, tile_uv=0.6, seed=145 + sx)

        # East & West Imperial Palace Perimeter Walls enclosing the Forbidden City!
        add_box(bm, (CX + sx * 30.6, 4.0, 2.25), (1.35, 62.0, 4.4),
                2, uv, col, uv_scale=0.26, taper_top=0.90,
                base_tint=(0.74, 0.72, 0.70), top_tint=(1.0, 0.98, 0.96), seed=150 + sx)
        # Glazed yellow coping roof cap atop palace walls (琉璃瓦顶宫墙)
        add_box(bm, (CX + sx * 30.6, 4.0, 4.65), (1.85, 62.2, 0.48),
                4, uv, col, uv_scale=0.5, taper_top=0.45, seed=155 + sx)

    # Grand Meridian Gate Central Pavilion (午门正楼 · 重檐庑殿顶!)
    add_palace_hall(bm, CX, wall_y, wall_h + 0.12, 16.5, 5.2, 3.5, 7, 3,
                    2, 3, 4, 1, 6, 7, uv, col, double_eave=True, tile_uv=0.45, seed=160)

    # White-marble balustrade framing the Meridian Gate terrace
    add_marble_balustrade_line(bm, (CX - 9.8, wall_y - 3.1), (CX + 9.8, wall_y - 3.1), wall_h + 0.1, 1, uv, col, seed=165)

    obj = ensure_obj("BJ_Meridian_Gate_And_Walls", bm, mats)
    export_glb([obj], "bj_meridian_gate.glb")


# ==============================================================================
# 3. SUPREME HARMONY HALL & THREE-TIER MARBLE TERRACE (`bj_taihedian.glb`)
# ==============================================================================
def build_bj_taihedian():
    reset_scene()
    mats = ["mat_bj_hanbaiyu", "mat_bj_cinnabar", "mat_bj_dougong", "mat_bj_imperial_tile",
            "mat_bj_bronze", "mat_bj_dark_wood", "mat_bj_flagstone"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    cy = 2.5  # Three.js Z = -2.5m (Grand Hero Palace Core!)
    # Iconic Three-Tiered Carved Hanbaiyu Xumizuo Terrace (三层汉白玉须弥座台基!)
    tiers = [
        (33.0, 21.0, 0.12, 1.32),
        (29.6, 17.8, 1.44, 1.24),
        (26.2, 14.6, 2.68, 1.18),
    ]
    for ti, (tw, td, tz0, th) in enumerate(tiers):
        # Recessed carved waist + protruding upper/lower lotus moldings
        add_box(bm, (CX, cy, tz0 + th * 0.5), (tw, td, th), 0, uv, col, uv_scale=0.35,
                base_tint=(0.74, 0.73, 0.70), top_tint=(1.02, 1.0, 0.96), seed=200 + ti, chip_edges=0.012)
        add_box(bm, (CX, cy, tz0 + th - 0.10), (tw + 0.35, td + 0.35, 0.22), 0, uv, col, uv_scale=0.4,
                base_tint=(0.82, 0.80, 0.76), top_tint=(1.05, 1.03, 0.99), seed=210 + ti)
        # Balustrades around all 4 edges (leaving front South central staircase opening)
        top_z = tz0 + th
        hx, hy = tw * 0.5 - 0.25, td * 0.5 - 0.25
        add_marble_balustrade_line(bm, (CX - hx, cy + hy), (CX + hx, cy + hy), top_z, 0, uv, col, seed=220 + ti)
        add_marble_balustrade_line(bm, (CX - hx, cy - hy), (CX - hx, cy + hy), top_z, 0, uv, col, seed=225 + ti)
        add_marble_balustrade_line(bm, (CX + hx, cy - hy), (CX + hx, cy + hy), top_z, 0, uv, col, seed=230 + ti)
        # South front left & right balustrades leaving triple stairway open (X in CX ± 5.2)
        add_marble_balustrade_line(bm, (CX - hx, cy - hy), (CX - 5.4, cy - hy), top_z, 0, uv, col, seed=235 + ti)
        add_marble_balustrade_line(bm, (CX + 5.4, cy - hy), (CX + hx, cy - hy), top_z, 0, uv, col, seed=240 + ti)

        # Iconic projecting Hanbaiyu Dragon-Head Waterspouts (螭首排水口) along terrace corners!
        n_spouts = 9 - ti
        for si in range(n_spouts):
            sx_pos = CX - hx + (si + 0.5) * (2 * hx / n_spouts)
            if abs(sx_pos - CX) > 5.5:
                add_box(bm, (sx_pos, cy - hy - 0.45, top_z - 0.08), (0.18, 0.72, 0.18),
                        0, uv, col, uv_scale=1.0, seed=250 + ti * 20 + si)

    # Triple Imperial Front Stairway + Central Carved Dragon-Cloud Danbi Ramp (三出陛 + 丹陛御路石!)
    stair_y0 = cy - 10.6
    stair_y1 = cy - 7.2
    n_steps = 16
    for k in range(n_steps):
        t = (k + 0.5) / n_steps
        sy = stair_y0 - 3.6 + t * 7.2
        sz = 0.12 + t * 3.74
        # Central Danbi carved ramp (斜坡云龙丹陛石)
        add_box(bm, (CX, sy, sz * 0.5), (2.4, 0.52, sz), 0, uv, col, uv_scale=0.5,
                base_tint=(0.82, 0.80, 0.74), top_tint=(1.06, 1.04, 0.98), seed=280 + k)
        # Left and right flanking imperial steps
        for sx in (-1, 1):
            add_box(bm, (CX + sx * 3.4, sy, sz * 0.5), (2.8, 0.52, sz), 0, uv, col, uv_scale=0.5, seed=300 + k)
    # Stair cheek walls
    for cx_w in (-5.0, -1.6, 1.6, 5.0):
        add_box(bm, (CX + cx_w, stair_y0, 2.0), (0.42, 7.6, 3.8), 0, uv, col, uv_scale=0.5, seed=320)

    # GRAND HALL OF SUPREME HARMONY (太和殿 · 11开间气势 · 重檐庑殿顶!)
    hall_z = 3.86
    add_palace_hall(bm, CX, cy + 0.6, hall_z, 21.5, 10.6, 4.6, 9, 4,
                    1, 2, 3, 0, 4, 5, uv, col, double_eave=True, tile_uv=0.42, seed=340)

    # Ceremonial Aged Bronze Incense Cauldrons (铜鼎/铜龟鹤 with verdigris patina) on terrace!
    for sx in (-1, 1):
        for off_x, off_y in ((6.8, -5.6), (9.8, -5.6)):
            bx, by = CX + sx * off_x, cy + off_y
            add_box(bm, (bx, by, hall_z + 0.32), (1.1, 1.1, 0.64), 0, uv, col, uv_scale=0.8, seed=360)
            add_cylinder(bm, (bx, by, hall_z + 1.05), 0.42, 0.52, 0.88, 12, 4, uv, col, uv_scale=1.0,
                         base_tint=(0.72, 0.86, 0.78), top_tint=(0.95, 0.90, 0.78), seed=365)
            add_cylinder(bm, (bx, by, hall_z + 1.62), 0.48, 0.14, 0.42, 12, 4, uv, col, uv_scale=1.0, seed=366)

    # Symmetrical East & West Side Palace Corridors (东西庑房配殿 framing the Grand Forecourt!)
    for sx in (-1, 1):
        px = CX + sx * 22.8
        # Raised stone plinth
        add_box(bm, (px, -2.5, 0.52), (5.6, 22.0, 0.92), 0, uv, col, uv_scale=0.4, seed=370 + sx)
        add_palace_hall(bm, px, -2.5, 0.98, 4.6, 20.0, 3.1, 3, 7,
                        1, 2, 3, 0, 4, 5, uv, col, double_eave=False, tile_uv=0.5, seed=375 + sx)

    obj = ensure_obj("BJ_Taihedian_Imperial_Core", bm, mats)
    export_glb([obj], "bj_taihedian.glb")


# ==============================================================================
# 4. ZUOZU (太庙·东) & YOUSHE (社稷坛五色土·西) (`bj_zuzhe.glb`)
# ==============================================================================
def build_bj_zuzhe():
    reset_scene()
    mats = ["mat_bj_hanbaiyu", "mat_bj_cinnabar", "mat_bj_dougong", "mat_bj_imperial_tile",
            "mat_bj_bronze", "mat_bj_dark_wood", "mat_bj_five_earth"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # BOTH sit inside the outer forecourt flanking the axis (Blender Y = -22.5 -> Three.js Z = +22.5m)
    # Remember: Emperor sits North (+Y_bl / -Z_th) facing South (-Y_bl / +Z_th):
    # - Emperor's LEFT = EAST (+X) -> X = CX + 19.5 = -24.5m -> 太庙 (左祖)!
    # - Emperor's RIGHT = WEST (-X) -> X = CX - 19.5 = -63.5m -> 社稷坛 (右社)!

    # --- A. EAST: 太庙 (ZUOZU / Ancestral Temple) ---
    tx, ty = CX + 19.5, -22.8
    # Enclosed courtyard vermilion wall
    for ox, oy, sx, sy in ((0, 4.6, 14.5, 0.55), (-7.0, 0, 0.55, 9.6), (7.0, 0, 0.55, 9.6)):
        add_box(bm, (tx + ox, ty + oy, 1.35), (sx, sy, 2.5), 1, uv, col, uv_scale=0.4, seed=401)
        add_box(bm, (tx + ox, ty + oy, 2.72), (sx + 0.35, sy + 0.35, 0.32), 3, uv, col, uv_scale=0.6, taper_top=0.45, seed=402)
    # Stone terrace + Solemn Taimiao Ancestral Hall (太庙享殿)
    add_box(bm, (tx, ty + 0.6, 0.62), (11.2, 6.4, 1.05), 0, uv, col, uv_scale=0.42, seed=405)
    add_marble_balustrade_line(bm, (tx - 5.4, ty - 2.4), (tx - 1.5, ty - 2.4), 1.14, 0, uv, col, seed=406)
    add_marble_balustrade_line(bm, (tx + 1.5, ty - 2.4), (tx + 5.4, ty - 2.4), 1.14, 0, uv, col, seed=407)
    add_palace_hall(bm, tx, ty + 0.8, 1.15, 9.4, 4.8, 2.9, 5, 3,
                    1, 2, 3, 0, 4, 5, uv, col, double_eave=True, tile_uv=0.52, seed=410)

    # --- B. WEST: 社稷坛 (YOUSHE / Altar of Land & Grain with Five-Colored Earth 五色土!) ---
    sx_c, sy_c = CX - 19.5, -22.8
    # Low square ritual enclosure wall with 4 directional gateways
    for ox, oy, w_l, d_l in ((0, 4.6, 14.2, 0.55), (-6.9, 0, 0.55, 9.5), (6.9, 0, 0.55, 9.5)):
        add_box(bm, (sx_c + ox, sy_c + oy, 1.15), (w_l, d_l, 2.1), 1, uv, col, uv_scale=0.4, seed=420)
        add_box(bm, (sx_c + ox, sy_c + oy, 2.30), (w_l + 0.32, d_l + 0.32, 0.28), 3, uv, col, uv_scale=0.6, taper_top=0.45, seed=421)

    # Three-tiered open-air Square White-Marble Altar (三层汉白玉方坛)
    for ti, (aw, tz, th) in enumerate([(9.6, 0.12, 0.65), (8.0, 0.77, 0.62), (6.4, 1.39, 0.60)]):
        add_box(bm, (sx_c, sy_c, tz + th * 0.5), (aw, aw * 0.86, th), 0, uv, col, uv_scale=0.45,
                base_tint=(0.76, 0.75, 0.72), top_tint=(1.04, 1.02, 0.98), seed=430 + ti)
    # 4 cardinal miniature stone stairs ascending the altar
    for dx, dy, rw, rd in ((0, -4.4, 1.8, 1.6), (0, 4.4, 1.8, 1.6), (-5.0, 0, 1.6, 1.8), (5.0, 0, 1.6, 1.8)):
        add_box(bm, (sx_c + dx, sy_c + dy, 0.85), (rw, rd, 1.5), 0, uv, col, uv_scale=0.5, seed=435)

    # Iconic FIVE-COLORED EARTH (五色土: 中黄 / 东青 / 南红 / 西白 / 北黑) baked directly via vertex colors!
    earth_z = 2.04
    patches = [
        ((0.0, 0.0),   (2.1, 1.9), (0.86, 0.66, 0.18)),  # Center: Yellow Earth (黄土)
        ((1.8, 0.0),   (1.5, 3.8), (0.20, 0.46, 0.42)),  # East (+X): Blue-Green Earth (青土)
        ((0.0, -1.6),  (3.6, 1.3), (0.72, 0.20, 0.14)),  # South (-Y_bl): Red Earth (红土)
        ((-1.8, 0.0),  (1.5, 3.8), (0.88, 0.86, 0.80)),  # West (-X): White Earth (白土)
        ((0.0, 1.6),   (3.6, 1.3), (0.16, 0.17, 0.19)),  # North (+Y_bl): Black Earth (黑土)
    ]
    for pi, ((ox, oy), (pw, pd), rgb) in enumerate(patches):
        faces = add_box(bm, (sx_c + ox, sy_c + oy, earth_z), (pw, pd, 0.14), 6, uv, col, uv_scale=0.8,
                        base_tint=rgb, top_tint=rgb, seed=440 + pi)
        # Override loop colors cleanly for unmistakable Five-Colored Earth visual signature!
        for f in faces:
            for lp in f.loops:
                lp[col] = (rgb[0], rgb[1], rgb[2], 1.0)
    # Stone Shezhu tablet (社主石柱) in center of yellow earth
    add_box(bm, (sx_c, sy_c, earth_z + 0.42), (0.42, 0.42, 0.72), 0, uv, col, uv_scale=1.0, taper_top=0.78, seed=450)

    obj = ensure_obj("BJ_ZuoZu_YouShe", bm, mats)
    export_glb([obj], "bj_zuzhe.glb")


# ==============================================================================
# 5. NORTH PALACE GATE & REAR MARKET / DRUM TOWER (`bj_houshi.glb` — 后市!)
# ==============================================================================
def build_bj_houshi():
    reset_scene()
    mats = ["mat_bj_city_brick", "mat_bj_hanbaiyu", "mat_bj_cinnabar", "mat_bj_dougong",
            "mat_bj_imperial_tile", "mat_bj_grey_tile", "mat_bj_bronze", "mat_bj_dark_wood",
            "mat_bj_banner", "mat_bj_lantern"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # Rear Imperial Palace Wall + Gate of Divine Prowess (神武门意象) at Blender Y = +17.5 (Three.js Z = -17.5m)
    ny_wall = 17.5
    add_arched_wall_portal_segment(bm, CX, ny_wall, 0.1, 7.2, 3.8, 4.4, 3.2, 3.4, 0, 1, uv, col, seed=500)
    for sx in (-1, 1):
        add_box(bm, (CX + sx * 17.2, ny_wall, 2.2), (27.2, 1.4, 4.2), 2, uv, col, uv_scale=0.28, seed=501 + sx)
        add_box(bm, (CX + sx * 17.2, ny_wall, 4.45), (27.4, 1.85, 0.44), 4, uv, col, uv_scale=0.5, taper_top=0.45, seed=503 + sx)
    add_palace_hall(bm, CX, ny_wall, 4.5, 10.6, 4.2, 2.7, 5, 3,
                    2, 3, 4, 1, 6, 7, uv, col, double_eave=True, tile_uv=0.52, seed=505)

    # --- REAR MARKET DISTRICT (后市 · Y_bl = +21.5..+35.5 / Three.js Z = -21.5..-35.5) ---
    # Anchor: Iconic Drum Tower (北京鼓楼意象) standing solemnly on the northern central axis!
    gy = 29.8
    add_box(bm, (CX, gy, 2.15), (10.2, 7.4, 4.1), 0, uv, col, uv_scale=0.3, taper_top=0.92,
            base_tint=(0.68, 0.68, 0.66), top_tint=(0.98, 0.98, 0.96), seed=510)
    # Three dark arched openings on Drum Tower base
    for ox in (-2.8, 0.0, 2.8):
        add_box(bm, (CX + ox, gy - 3.65, 1.45), (1.35, 0.35, 2.6), 7, uv, col, uv_scale=0.7, seed=511)
    add_palace_hall(bm, CX, gy, 4.22, 8.8, 6.0, 2.9, 5, 3,
                    2, 3, 5, 1, 6, 7, uv, col, double_eave=True, tile_uv=0.55, seed=515)

    # Lively Orthogonal Grey-Tiled Rear Market Courtyards & Shop Streets (青灰筒瓦后市商铺!)
    rng = random.Random(520)
    shop_blocks = [
        # West Market Row
        (CX - 22.0, 23.8, 10.5, 4.4, 2.6), (CX - 10.5, 23.8, 8.8, 4.4, 2.8),
        (CX - 22.5, 31.2, 11.2, 4.8, 2.7), (CX - 11.2, 32.0, 7.6, 4.2, 2.5),
        # East Market Row
        (CX + 10.5, 23.8, 8.8, 4.4, 2.8), (CX + 22.0, 23.8, 10.5, 4.4, 2.6),
        (CX + 11.2, 32.0, 7.6, 4.2, 2.5), (CX + 22.5, 31.2, 11.2, 4.8, 2.7),
    ]
    for si, (bx, by, bw, bd, bh) in enumerate(shop_blocks):
        # Stone shop plinth
        add_box(bm, (bx, by, 0.25), (bw + 0.5, bd + 0.5, 0.36), 1, uv, col, uv_scale=0.5, seed=530 + si)
        # Grey brick shop shell + wooden storefront colonnade
        add_box(bm, (bx, by, 0.42 + bh * 0.5), (bw, bd, bh), 0, uv, col, uv_scale=0.38,
                base_tint=(0.74, 0.74, 0.72), top_tint=(1.0, 0.99, 0.96), seed=540 + si)
        # Dark timber open storefront bays
        add_box(bm, (bx, by - bd * 0.5 - 0.08, 0.42 + bh * 0.44), (bw * 0.84, 0.24, bh * 0.74),
                7, uv, col, uv_scale=0.65, seed=550 + si)
        # Weathered Grey Terracotta Roof (青灰筒瓦硬山/歇山顶)
        add_curved_chinese_roof(bm, bx, by, 0.42 + bh, bw + 1.4, bd + 1.5, 1.55, bw * 0.82,
                                5, 0, 6, uv, col, eave_lift=0.22, tile_uv=0.62, hip_roof=False, seed=560 + si)
        # Wooden shop awning pole + fluttering crimson/ochre cloth pennant (酒旗布幌!)
        pole_x = bx + rng.uniform(-bw * 0.35, bw * 0.35)
        pole_y = by - bd * 0.5 - 0.75
        add_cylinder(bm, (pole_x, pole_y, 1.9), 0.05, 0.04, 3.6, 6, 7, uv, col, seed=570 + si)
        add_box(bm, (pole_x + 0.45, pole_y, 2.95), (0.85, 0.06, 1.15), 8, uv, col, uv_scale=0.9, seed=580 + si)
        # Glowing hanging palace/market red lantern under shop eaves
        for lx_off in (-bw * 0.3, bw * 0.3):
            add_cylinder(bm, (bx + lx_off, by - bd * 0.5 - 0.45, bh + 0.08), 0.22, 0.22, 0.42, 8, 9, uv, col,
                         base_tint=(1.1, 0.85, 0.45), top_tint=(1.1, 0.95, 0.6), seed=590 + si)

    obj = ensure_obj("BJ_Houshi_Rear_Market", bm, mats)
    export_glb([obj], "bj_houshi.glb")


# ==============================================================================
# 6. TRUE 3D SCULPTED IMPERIAL CYPRESSES & PINES (`bj_trees.glb`)
# ==============================================================================
def add_sculpted_imperial_cypress(bm, cx, cy, z_base, height, radius, mat_bark, mat_needle, uv, col, seed=1):
    """True 3D layered Blender conifer canopy (古柏/古松) — ZERO flat alpha cards!"""
    rng = random.Random(seed)
    trunk_h = height * 0.46
    add_cylinder(bm, (cx, cy, z_base + trunk_h * 0.5), radius * 0.16, radius * 0.09, trunk_h, 7,
                 mat_bark, uv, col, uv_scale=0.9, base_tint=(0.68, 0.62, 0.58), top_tint=(0.95, 0.90, 0.86), seed=seed)

    # Organic layered needle pads (sculpted flattened icospheres with natural jitter & sun/shade vertex gradient)
    n_tiers = 5
    for ti in range(n_tiers):
        t = ti / (n_tiers - 1)
        cz = z_base + height * (0.38 + t * 0.54)
        rad = radius * (1.0 - t * 0.56) * rng.uniform(0.9, 1.1)
        n_pads = 4 if ti < 3 else (3 if ti == 3 else 1)
        for pi in range(n_pads):
            ang = pi * (2 * math.pi / max(1, n_pads)) + ti * 0.7 + rng.uniform(-0.3, 0.3)
            dist = 0.0 if n_pads == 1 else rad * 0.48
            px = cx + math.cos(ang) * dist
            py = cy + math.sin(ang) * dist
            pr = rad * (0.85 if n_pads == 1 else 0.62)
            res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
            verts = res["verts"]
            for v in verts:
                # Flatten into authentic flat-layered northern Chinese ancient pine/cypress crown pads!
                vx = v.co.x * pr * (1.0 + rng.uniform(-0.18, 0.18))
                vy = v.co.y * pr * (1.0 + rng.uniform(-0.18, 0.18))
                vz = v.co.z * pr * 0.44 * (1.0 + rng.uniform(-0.14, 0.14))
                v.co = Vector((px + vx, py + vy, cz + vz))
            faces = list({f for v in verts for f in v.link_faces})
            for f in faces:
                f.material_index = mat_needle
                for lp in f.loops:
                    co = lp.vert.co
                    lp[uv].uv = (co.x * 0.8, co.y * 0.8)
                    ht = max(0.0, min(1.0, (co.z - z_base) / max(height, 1.0)))
                    r = 0.56 + 0.48 * ht + rng.uniform(-0.04, 0.04)
                    g = 0.62 + 0.48 * ht + rng.uniform(-0.04, 0.04)
                    b = 0.54 + 0.36 * ht + rng.uniform(-0.04, 0.04)
                    lp[col] = (r, g, b, 1.0)


def build_bj_trees():
    reset_scene()
    mats = ["mat_bj_pine_bark", "mat_bj_pine_needle"]
    bm = bmesh.new()
    uv, col = setup_bm_layers(bm)

    # Ancient gnarled cypresses flanking Taimiao (东太庙古柏林), Shejitan (西社稷坛古柏), & outer courtyard corners!
    tree_spots = [
        # Taimiao (East, X ~ -24.5, Y_bl ~ -22.8)
        (CX + 13.8, -20.0, 5.2, 2.0), (CX + 25.4, -20.0, 5.8, 2.2),
        (CX + 13.6, -25.6, 4.9, 1.9), (CX + 25.8, -25.4, 5.4, 2.1),
        (CX + 17.0, -19.2, 4.6, 1.8), (CX + 22.5, -19.2, 4.8, 1.9),
        # Shejitan (West, X ~ -63.5, Y_bl ~ -22.8)
        (CX - 13.8, -20.0, 5.1, 2.0), (CX - 25.6, -20.0, 5.7, 2.2),
        (CX - 13.6, -25.6, 4.8, 1.8), (CX - 25.8, -25.4, 5.3, 2.0),
        (CX - 16.5, -19.2, 4.6, 1.8), (CX - 22.8, -19.2, 4.7, 1.9),
        # Imperial Palace Outer Corners & Rear Garden
        (CX - 27.2, 13.5, 6.2, 2.4), (CX + 27.2, 13.5, 6.0, 2.3),
        (CX - 27.4, -10.5, 5.6, 2.2), (CX + 27.4, -10.5, 5.5, 2.1),
        (CX - 16.0, 14.8, 5.0, 1.9), (CX + 16.0, 14.8, 5.1, 2.0),
        (CX - 28.0, 27.5, 5.4, 2.1), (CX + 28.0, 27.5, 5.3, 2.0),
    ]
    for i, (tx, ty, th, tr) in enumerate(tree_spots):
        add_sculpted_imperial_cypress(bm, tx, ty, 0.12, th, tr, 0, 1, uv, col, seed=600 + i * 17)

    obj = ensure_obj("BJ_Imperial_Cypresses", bm, mats)
    export_glb([obj], "bj_trees.glb")


if __name__ == "__main__":
    build_bj_base()
    build_bj_meridian_gate()
    build_bj_taihedian()
    build_bj_zuzhe()
    build_bj_houshi()
    build_bj_trees()
    print("=== ALL BEIJING AXIS GLBS EXPORTED SUCCESSFULLY ===")
