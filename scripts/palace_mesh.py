"""Materials and plant mesh primitives shared with the original Beijing scene."""

import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

MAT_COLORS = {
    "mat_bj_cinnabar": (0.46, 0.11, 0.08, 1.0),
    "mat_bj_imperial_tile": (0.78, 0.57, 0.16, 1.0),
    "mat_bj_grey_tile": (0.24, 0.25, 0.27, 1.0),
    "mat_bj_city_brick": (0.32, 0.33, 0.34, 1.0),
    "mat_bj_hanbaiyu": (0.84, 0.81, 0.75, 1.0),
    "mat_bj_flagstone": (0.43, 0.42, 0.40, 1.0),
    "mat_bj_dougong": (0.14, 0.26, 0.32, 1.0),
    "mat_bj_bronze": (0.46, 0.38, 0.24, 1.0),
    "mat_bj_gilded_bronze": (0.86, 0.68, 0.26, 1.0),
    "mat_bj_gold_finial": (0.92, 0.72, 0.22, 1.0),
    "mat_bj_lintel_gold": (0.82, 0.62, 0.22, 1.0),
    "mat_bj_geshan_door": (0.62, 0.24, 0.16, 1.0),
    "mat_bj_gate_studs": (0.55, 0.14, 0.10, 1.0),
    "mat_bj_plaque_museum": (0.82, 0.81, 0.78, 1.0),
    "mat_bj_plaques_atlas": (0.12, 0.20, 0.44, 1.0),
    "mat_bj_danbi_dragon": (0.86, 0.83, 0.76, 1.0),
    "mat_bj_dark_wood": (0.22, 0.14, 0.10, 1.0),
    "mat_bj_strata": (0.30, 0.25, 0.20, 1.0),
    "mat_bj_lantern": (0.98, 0.64, 0.22, 1.0),
    "mat_bj_pine_bark": (0.24, 0.18, 0.14, 1.0),
    "mat_bj_lacebark": (0.76, 0.75, 0.72, 1.0),
    "mat_bj_taihu_rock": (0.48, 0.46, 0.42, 1.0),
    "mat_bj_cypress_leaf": (0.16, 0.30, 0.15, 1.0),
    "mat_bj_pine_needle": (0.14, 0.26, 0.15, 1.0),
    "mat_bj_willow_leaf": (0.28, 0.42, 0.20, 1.0),
    "mat_bj_five_earth": (0.75, 0.60, 0.25, 1.0),
    "mat_bj_banner": (0.68, 0.22, 0.14, 1.0),
    "mat_bj_jingshan_hill": (0.18, 0.27, 0.15, 1.0),
}

# Plaque Atlas 5x2 Index Map (`fc_plaques_atlas.webp`):
PLAQUE_ID = {
    "wumen": 0,  # 午门 (row 0, col 0)
    "taihemen": 1,  # 太和门 (row 0, col 1)
    "taihedian": 2,  # 太和殿 (row 0, col 2)
    "zhonghedian": 3,  # 中和殿 (row 0, col 3)
    "baohedian": 4,  # 保和殿 (row 0, col 4)
    "qianqingmen": 5,  # 乾清门 (row 1, col 0)
    "qianqinggong": 6,  # 乾清宫 (row 1, col 1)
    "shenwumen": 7,  # 神武门 (row 1, col 2)
    "yujingting": 8,  # 御景亭 (row 1, col 3)
    "wanchunting": 9,  # 万春亭 (row 1, col 4)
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
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for mname in mat_names:
        obj.data.materials.append(get_mat(mname))
    return obj


def setup_layers(bm):
    uv = bm.loops.layers.uv.verify()
    col = bm.loops.layers.color.get("Col") or bm.loops.layers.color.new("Col")
    return uv, col


def add_branch_seg(bm, p0, p1, r0, r1, segs, mat_idx, uv, col, tint=(0.76, 0.70, 0.64)):
    v0, v1 = Vector(p0), Vector(p1)
    d = v1 - v0
    L = d.length
    if L < 0.04:
        return
    mid = (v0 + v1) * 0.5
    res = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=L
    )
    R = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()
    for v in res["verts"]:
        v.co = mid + (R @ v.co)
    for f in list({f for v in res["verts"] for f in v.link_faces}):
        f.material_index = mat_idx
        for lp in f.loops:
            lp[uv].uv = (lp.vert.co.x * 0.9, lp.vert.co.z * 0.9)
            lp[col] = (tint[0], tint[1], tint[2], 1.0)


def add_curved_foliage_card(
    bm,
    center,
    width,
    height,
    yaw,
    pitch,
    roll,
    bend,
    m_leaf,
    uv,
    col,
    tint=(1.0, 1.0, 1.0),
    flip_u=False,
    pivot="center",
):
    """
    Build a subtle 2x2 curved botanical foliage frond card (NOT flat paper — gentle 3D organic arch!)
    mapped cleanly 1:1 to our zero-fringe RGBA leaf/needle spray atlas (`flipY=false` -> v_bl=0 bot, v_bl=1 top!).
    """
    R = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(pitch, 3, "X") @ Matrix.Rotation(roll, 3, "Y")
    cv = Vector(center)
    z_off = 0.0 if pivot == "center" else (-height * 0.5 if pivot == "top" else height * 0.5)
    grid = []
    for iz, tv in enumerate((0.0, 0.5, 1.0)):
        row = []
        lz = (tv - 0.5) * height + z_off
        for ix, tu in enumerate((0.0, 0.5, 1.0)):
            lx = (tu - 0.5) * width
            # Gentle organic 3D arch curvature so canopy reads lush from EVERY angle (aerial + ground!)
            ly = bend * (1.0 - ((tu - 0.5) * 2.0) ** 2) + bend * 0.65 * (1.0 - ((tv - 0.5) * 2.0) ** 2)
            row.append(bm.verts.new(cv + (R @ Vector((lx, ly, lz)))))
        grid.append(row)
    u_vals = (1.0, 0.5, 0.0) if flip_u else (0.0, 0.5, 1.0)
    v_vals = (0.0, 0.5, 1.0)
    for iz in range(2):
        for ix in range(2):
            f = bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))
            f.material_index = m_leaf
            uvs_q = [
                (u_vals[ix], v_vals[iz]),
                (u_vals[ix + 1], v_vals[iz]),
                (u_vals[ix + 1], v_vals[iz + 1]),
                (u_vals[ix], v_vals[iz + 1]),
            ]
            # Subtle bottom-to-top ambient occlusion shading across every frond!
            zs_q = (v_vals[iz], v_vals[iz], v_vals[iz + 1], v_vals[iz + 1])
            for lp, uvp, zf in zip(f.loops, uvs_q, zs_q):
                lp[uv].uv = uvp
                ao = 0.72 + 0.34 * zf
                lp[col] = (min(1.15, tint[0] * ao), min(1.15, tint[1] * ao), min(1.15, tint[2] * ao), 1.0)


def add_botanical_weeping_willow(bm, cx, cy, z0, h, r, m_bark, m_willow, uv, col, lean_dir=(0, 0), seed=1):
    """Lush Beijing Moat Weeping Willow (`筒子河垂柳`) — leaning trunk, arching limbs & cascading RGBA willow frond curtains!"""
    rng = random.Random(seed)
    lean = rng.uniform(0.6, 1.2)
    p0 = Vector((cx, cy, z0))
    p1 = Vector((cx + lean_dir[0] * lean * 0.55, cy + lean_dir[1] * lean * 0.55, z0 + h * 0.38))
    p2 = Vector((cx + lean_dir[0] * lean, cy + lean_dir[1] * lean, z0 + h * 0.58))
    add_branch_seg(bm, p0, p1, r * 0.13, r * 0.10, 6, m_bark, uv, col, tint=(0.66, 0.58, 0.50))
    add_branch_seg(bm, p1, p2, r * 0.10, r * 0.06, 6, m_bark, uv, col, tint=(0.72, 0.64, 0.56))

    # Tree-specific natural hue variation (spring chartreuse -> sunlit jade-willow!)
    base_tint = (rng.uniform(0.88, 1.08), rng.uniform(0.94, 1.10), rng.uniform(0.80, 0.96))

    # 6 Arching willow limbs draped with 18 cascading feathery RGBA willow-leaf curtains!
    for bi in range(6):
        ang = bi * (2 * math.pi / 6.0) + rng.uniform(-0.28, 0.28)
        dist = r * rng.uniform(0.75, 1.15)
        p_arch = Vector(
            (
                p2.x + math.cos(ang) * dist * 0.72,
                p2.y + math.sin(ang) * dist * 0.72,
                z0 + h * rng.uniform(0.76, 0.96),
            )
        )
        add_branch_seg(bm, p2, p_arch, r * 0.055, r * 0.025, 5, m_bark, uv, col, tint=(0.70, 0.62, 0.52))
        # Outer cascading weeping curtain + crossed inner curtain + angled upper crown spray!
        for k in range(3):
            ca = ang + (k - 1) * 0.55 + rng.uniform(-0.15, 0.15)
            cd = dist * (0.48 + k * 0.24)
            cx_f = p2.x + math.cos(ca) * cd
            cy_f = p2.y + math.sin(ca) * cd
            cz_top = z0 + h * rng.uniform(0.80, 1.00)
            cw = r * rng.uniform(0.85, 1.25)
            ch = h * rng.uniform(0.56, 0.76)
            pitch = rng.uniform(0.10, 0.36) if k == 2 else rng.uniform(-0.12, 0.22)
            add_curved_foliage_card(
                bm,
                (cx_f, cy_f, cz_top),
                cw,
                ch,
                ca + math.pi * 0.5,
                pitch,
                rng.uniform(-0.14, 0.14),
                0.32,
                m_willow,
                uv,
                col,
                tint=base_tint,
                flip_u=(k % 2 == 1),
                pivot="top",
            )
    # Top airy dome of horizontal-angled willow crown sprays so aerial camera sees feathery lush leaves (zero bare hole!)
    for ti in range(4):
        ang = ti * (math.pi * 0.5) + rng.uniform(-0.3, 0.3)
        add_curved_foliage_card(
            bm,
            (p2.x + math.cos(ang) * r * 0.28, p2.y + math.sin(ang) * r * 0.28, z0 + h * 0.94),
            r * 1.45,
            r * 1.35,
            ang,
            1.08,
            rng.uniform(-0.2, 0.2),
            0.36,
            m_willow,
            uv,
            col,
            tint=(min(1.14, base_tint[0] * 1.06), min(1.14, base_tint[1] * 1.05), base_tint[2]),
            flip_u=(ti % 2 == 0),
            pivot="center",
        )


def add_botanical_imperial_cypress(
    bm, cx, cy, z0, h, r, m_bark, m_leaf, uv, col, is_lacebark=False, tint_mode="cypress", seed=1
):
    """
    Gnarled Ancient Beijing Imperial Cypress / Northern Pine (`古柏 / 白皮松` — Photo #13 & #14!)
    Multi-forked sculpted trunk + 18-24 layered multi-angled RGBA botanical branch fan cards (ZERO BLOBS!).
    """
    rng = random.Random(seed)
    lean_x, lean_y = rng.uniform(-0.45, 0.45), rng.uniform(-0.45, 0.45)
    p0 = Vector((cx, cy, z0))
    p1 = Vector((cx + lean_x * 0.5, cy + lean_y * 0.5, z0 + h * 0.32))
    p2 = Vector((cx + lean_x, cy + lean_y, z0 + h * 0.62))
    bark_tint = (0.94, 0.94, 0.92) if is_lacebark else (0.70, 0.64, 0.58)
    add_branch_seg(bm, p0, p1, r * 0.14, r * 0.10, 6, m_bark, uv, col, tint=bark_tint)
    add_branch_seg(bm, p1, p2, r * 0.10, r * 0.06, 6, m_bark, uv, col, tint=bark_tint)
    if is_lacebark:
        # Characteristic multi-stem diverging pale silver-white Lacebark Pine trunks (photo #13 left!)
        for st in range(2):
            sa = rng.uniform(0, math.pi * 2.0)
            p_st = Vector(
                (cx + math.cos(sa) * r * 0.42, cy + math.sin(sa) * r * 0.42, z0 + h * rng.uniform(0.58, 0.78))
            )
            add_branch_seg(
                bm,
                p0 + Vector((0, 0, h * 0.12)),
                p_st,
                r * 0.10,
                r * 0.05,
                5,
                m_bark,
                uv,
                col,
                tint=bark_tint,
            )

    # Rich realistic Jingshan & Forbidden City foliage palette (Photo #14: olive-amber, deep cedar, sunlit cypress!)
    if tint_mode == "jingshan_gold":
        base_tint = (rng.uniform(1.02, 1.20), rng.uniform(0.96, 1.12), rng.uniform(0.64, 0.80))
    elif tint_mode == "pine":
        base_tint = (rng.uniform(0.84, 1.02), rng.uniform(0.92, 1.08), rng.uniform(0.78, 0.94))
    else:
        base_tint = (rng.uniform(0.78, 1.04), rng.uniform(0.88, 1.08), rng.uniform(0.72, 0.92))

    # 5 Diverging gnarled boughs carrying crossed vertical + oblique RGBA botanical branch-fan cards!
    for bi in range(5):
        ang = bi * (2 * math.pi / 5.0) + rng.uniform(-0.35, 0.35)
        b_len = r * rng.uniform(0.55, 0.95)
        p_st = p1 if bi < 2 else p2
        p_tip = Vector(
            (
                p_st.x + math.cos(ang) * b_len,
                p_st.y + math.sin(ang) * b_len,
                min(z0 + h * 0.92, p_st.z + h * rng.uniform(0.18, 0.36)),
            )
        )
        add_branch_seg(bm, p_st, p_tip, r * 0.06, r * 0.025, 5, m_bark, uv, col, tint=bark_tint)

        # 3 intersecting multi-angle botanical branch spray cards per bough (vertical + tilted + crown umbrella!)
        cw = r * rng.uniform(0.95, 1.38)
        ch = h * rng.uniform(0.38, 0.54)
        add_curved_foliage_card(
            bm,
            p_tip,
            cw,
            ch,
            ang + rng.uniform(-0.4, 0.4),
            rng.uniform(0.15, 0.45),
            rng.uniform(-0.2, 0.2),
            0.28,
            m_leaf,
            uv,
            col,
            tint=base_tint,
            flip_u=(bi % 2 == 0),
        )
        add_curved_foliage_card(
            bm,
            p_tip + Vector((0, 0, ch * 0.12)),
            cw * 0.95,
            ch * 0.92,
            ang + math.pi * 0.5 + rng.uniform(-0.3, 0.3),
            rng.uniform(0.45, 0.85),
            rng.uniform(-0.2, 0.2),
            0.24,
            m_leaf,
            uv,
            col,
            tint=(base_tint[0] * 1.04, base_tint[1] * 1.04, base_tint[2]),
            flip_u=(bi % 2 == 1),
        )
        # Aerial-view oblique canopy cap card so overhead views look lush & feathery (never thin X lines!)
        add_curved_foliage_card(
            bm,
            p_st.lerp(p_tip, 0.82) + Vector((0, 0, ch * 0.26)),
            cw * 1.05,
            cw * 0.98,
            ang + 0.6,
            1.15 + rng.uniform(-0.18, 0.18),
            rng.uniform(-0.2, 0.2),
            0.26,
            m_leaf,
            uv,
            col,
            tint=(min(1.16, base_tint[0] * 1.08), min(1.16, base_tint[1] * 1.06), base_tint[2]),
        )
    # Upper crown leader sprays
    for ci in range(3):
        ang = ci * (math.pi / 3.0) + rng.uniform(-0.2, 0.2)
        add_curved_foliage_card(
            bm,
            (p2.x, p2.y, z0 + h * 0.86),
            r * 1.25,
            h * 0.42,
            ang,
            rng.uniform(0.08, 0.32),
            0.0,
            0.22,
            m_leaf,
            uv,
            col,
            tint=(min(1.18, base_tint[0] * 1.08), min(1.18, base_tint[1] * 1.08), base_tint[2]),
            flip_u=(ci % 2 == 1),
        )
