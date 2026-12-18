"""R16 Part 2 — Chairman Mao Memorial Hall (毛主席纪念堂) & Zhengyangmen Gate/Arrow Towers (正阳门城楼/箭楼).

Surveyed 1:1 anchors (Three.js world metres):
  - Chairman Mao Memorial Hall: center (0, 0.30, 1751.0)
    * Footprint: 105.5m x 105.5m, total height 33.6m (apex Y = 33.90m)
    * 4.0m terracotta-red Daduhe granite plinth + Hanbaiyu balustrades + North/South grand stairs
    * 44 octagonal pale-beige granite columns (12 per side, corners shared = 44), h = 17.5m, 1.5m x 1.5m
    * Double-tier cantilevered golden-orange glazed tile flat roof (lower colonnade roof + recessed upper attic roof)
    * 4 exact red-granite group-sculpture stepped pedestals & sockets (NW/NE/SW/SE)
    * Flanking low white granite service pavilions & Beijing cedars/cypresses
  - Zhengyangmen Gate Tower (正阳门城楼): center (0, 0.16, 1946.0) [903m south of Tiananmen center!]
    * Bastion: 95.0m x 31.45m x 14.7m battered grey brick with central vaulted archway
    * Total height: 43.65m — authentic triple-eave ("重檐三滴水") grey-tile green-trimmed hip-gable roof
  - Zhengyangmen Arrow Tower (正阳门箭楼): center (0, 0.16, 2061.0) [115m south of Gate Tower]
    * Main tower: 62.0m x 20.0m + North protruding 抱厦 42.0m x 12.0m, total height 35.37m
    * South & sides: cantilevered Hanbaiyu corbel balcony + 4 tiers of arrow slits with iconic white arched eyebrows
    * North face: cantilevered white marble balcony + symmetrical diagonal marble-railed climbing staircases (马道)
"""
from __future__ import annotations

import math
import sq_south as south
from sq_core import SquareBuilder, Y_PLAZA, Y_ROAD, reset_scene


def add_traditional_eave_tier(
    b: SquareBuilder,
    cx: float,
    y_eave: float,
    cz: float,
    w_base: float,
    d_base: float,
    w_top: float,
    d_top: float,
    rise: float,
    main_mat: str = "mat_sq_zy_grey_tile",
    trim_mat: str = "mat_sq_zy_green_tile",
    is_top_gable: bool = False,
) -> None:
    """Crisp traditional Chinese curved upturned eave tier with dense grey tile ribs & vivid green glazed trim."""
    # Dark blue-green Hexi dougong bracket frieze directly beneath eave
    high = is_top_gable and cz>2000
    soffit = .52 if high else 1.35
    b.box(cx,y_eave-soffit,cz,w_base-1.4,soffit,d_base-1.4,"mat_sq_zy_hexi",ao_bot=.72,ao_top=.92)
    south.eaves(b,cx,y_eave,cz,w_base,d_base,w_top,d_top,rise,main_mat,trim_mat,is_top_gable)
    d_m2=d_base+(d_top-d_base)*.68
    if is_top_gable:
        # Hip-gable (歇山) triangular timber gable shields at East & West ends + green glazed main ridge & Chiwen!
        ridge_y = y_eave + rise
        ridge_len = max(w_top, w_base * 0.58)
        # Green glazed upper ridge trim band + main ridge beam (绿琉璃正脊)
        b.box(cx, ridge_y - 0.12, cz, ridge_len + 0.6, 0.97, 0.88, trim_mat, ao_bot=0.90, ao_top=1.0)
        # Sculpted green glazed Chiwen dragon finials at both ends of main ridge
        for sx in (-1, 1):
            ex = cx + sx * (ridge_len * 0.5 + 0.15)
            b.box(ex-sx*.52, ridge_y+2.39, cz, .17, .21, .18, trim_mat)
            # Gable end recessed decorative shadow board (山花) + gilded carved scroll ornament (11_zhengyangmen_gate_1.jpg!)
            gx = cx + sx * (ridge_len * 0.5 - 0.25)
            b.taper_box(gx, y_eave + rise * 0.55, cz, 0.45, d_m2 * 0.72, 0.45, 0.9, rise * 0.45, "mat_sq_zy_red_wood")
            b.taper_box(gx + sx * 0.24, y_eave + rise * 0.60, cz, 0.14, d_m2 * 0.44, 0.14, 0.45, rise * 0.34, "mat_sq_gold_metal")


def build_memorial_hall(b: SquareBuilder) -> None:
    """Chairman Mao Memorial Hall (毛主席纪念堂) at Z = 1751.0, exact 105.5m x 105.5m x 33.6m."""
    cz = 1751.0
    y0 = Y_PLAZA

    # --- 1. 4.0m Terracotta-Red Daduhe Granite Plinth (大渡河枣红色花岗岩台基, 105.5m x 105.5m) ---
    plinth_h = 4.0
    b.box(0.0, y0, cz, 107.2, 0.55, 107.2, "mat_sq_monument_base", ao_bot=0.82, ao_top=0.95, skip_bottom=True)
    b.box(0.0, y0 + 0.55, cz, 105.5, plinth_h - 0.80, 105.5, "mat_sq_daduhe_red", ao_bot=0.82, ao_top=0.96, skip_bottom=True)
    # White Hanbaiyu plinth coping slab
    b.box(0.0, y0 + plinth_h - 0.25, cz, 106.2, 0.28, 106.2, "mat_sq_hanbaiyu", ao_bot=0.90, ao_top=1.0, skip_bottom=True)
    y_deck = y0 + plinth_h

    # Sweeping North (-Z) & South (+Z) Grand Granite Entrance Staircases (width 36m)
    # North stairs: Z = cz - 60.5 .. cz - 52.75 rising +Z
    import sq_r16d as d
    d.steps(b,y0,cz)

    # Continuous White Hanbaiyu Evergreen-Carved Balustrade around all 4 edges of the 105.5m terrace
    half_p = 52.4
    for s in (-1, 1):
        b.balustrade((-half_p, y_deck, cz + s * half_p), (-18.8, y_deck, cz + s * half_p), h=1.2, spacing=2.4)
        b.balustrade((18.8, y_deck, cz + s * half_p), (half_p, y_deck, cz + s * half_p), h=1.2, spacing=2.4)
        b.balustrade((s * half_p, y_deck, cz - half_p), (s * half_p, y_deck, cz + half_p), h=1.2, spacing=2.5)

    # --- 2. Exact 44 Fujian Warm-Beige Octagonal Granite Columns (四面各12根，角柱共用 = 44根!) ---
    # Column center ring: 91.2m x 91.2m (stepped nicely inside the 105.5m terrace to leave generous 7.15m ambulatory!)
    # Column height = 17.5m, diameter = 1.50m octagonal (r = 0.81m circumradius)
    col_span = 91.2
    col_half = col_span * 0.5  # 45.6m
    col_h = 17.5
    col_step = col_span / 11.0  # 11 bays = 12 columns per side!
    col_positions: list[tuple[float, float]] = []
    for i in range(12):
        t = -col_half + i * col_step
        col_positions.append((t, cz - col_half))  # North 12
        col_positions.append((t, cz + col_half))  # South 12
    for i in range(1, 11):
        t = -col_half + i * col_step
        col_positions.append((-col_half, cz + t))  # West 10 (excluding shared corners)
        col_positions.append((+col_half, cz + t))  # East 10 (excluding shared corners)
    assert len(col_positions) == 44, f"Expected 44 columns, got {len(col_positions)}"

    for cx_c, cz_c in col_positions:
        # Dark granite square base plinth
        b.box(cx_c, y_deck, cz_c, 1.73, 0.85, 1.73, "mat_sq_memorial_col", ao_bot=0.82, ao_top=0.95, skip_bottom=True)
        # Four broad polished white faces and four narrow chamfers.
        loop=[(-.61,.77),(.61,.77),(.77,.61),(.77,-.61),(.61,-.77),(-.61,-.77),(-.77,-.61),(-.77,.61)]
        def p(j,t):
            u,v=loop[j]
            return (cx_c+u*(1-.035*t),y_deck+.85+t*(col_h-1.85),cz_c+v*(1-.035*t))
        for j in range(8):
            b._add_face([p(j-1,0),p(j,0),p(j,1),p(j-1,1)],'mat_sq_memorial_col',[.86,.86,.99,.99])
        # Carved square capital block
        b.box(cx_c, y_deck + col_h - 1.00, cz_c, 1.88, 1.00, 1.88, "mat_sq_memorial_col", ao_bot=0.90, ao_top=1.0)

    # --- 3. Recessed Core Sanctuary Hall & Tall Dark Glass Curtain Bays ---
    d.memorial(b,cz,y_deck,col_positions)
    d.E.sentry(b)
    b.flush("SQ_Chairman_Mao_Memorial_Hall")

    # --- 6. Four Symmetrical Group-Sculpture Stepped Pedestals & Exact Sockets (NW/NE/SW/SE) ---
    # Matching cat_memorial_1.jpg & wiki_memorial_3.jpg:
    # Low flanking white-granite service pavilions + 4 red-granite heroic group sculpture plinths!
    for s in (-1, 1):
        # East & West low white-granite service pavilions flanking north court (seen on left of wiki_memorial_4.jpg)
        b.box(s * 68.0, y0, cz - 72.0, 26.0, 4.6, 15.0, "mat_sq_memorial_stone", ao_bot=0.86, ao_top=0.98, skip_bottom=True)
        b.box(s * 68.0, y0 + 4.55, cz - 72.0, 26.6, 0.45, 15.6, "mat_sq_hanbaiyu", skip_bottom=True)

    # Four Group Sculpture Stepped Granite Pedestals + Tasteful Silhouette Placeholders + Named Sockets!
    groups = [
        ("socket_sq_memorial_group_nw", -35.5, cz - 86.0, 180.0, "毛主席纪念堂北面西侧大型群雕（社会主义革命和建设）"),
        ("socket_sq_memorial_group_ne", +35.5, cz - 86.0, 180.0, "毛主席纪念堂北面东侧大型群雕（新民主主义革命）"),
        ("socket_sq_memorial_group_sw", -35.5, cz + 86.0,   0.0, "毛主席纪念堂南面西侧大型群雕（工农兵群众）"),
        ("socket_sq_memorial_group_se", +35.5, cz + 86.0,   0.0, "毛主席纪念堂南面东侧大型群雕（各族人民迈向未来）"),
    ]
    for sname, gx, gz, rot_deg, note in groups:
        # 3-step grey granite pedestal (14.4m x 6.4m x 2.0m) + manicured boxwood base apron
        d.E.base(b,gx,gz,y0)
        # Architectural sculpted-mass placeholder (dynamic rising flag-wave terracotta-red granite composition;
        # kept in separate sub-object so Tripo/Astra replacement is 1 line!)
        y_top = y0 + 2.00
        b.add_socket(sname, gx, y_top, gz, rot_y_deg=rot_deg, size_xyz=(12.6, 6.8, 4.4), note=note)
    b.flush("SQ_Memorial_Precinct_And_Plinths")

    # Separate placeholder object for the 4 group sculptures (easy to hide/replace when Tripo GLBs arrive!)
    for sname, gx, gz, rot_deg, _ in groups:
        y_top = y0 + 2.00
        s_in = -1.0 if gx > 0 else 1.0  # Rising flag wave peaks toward central axis!
        # Rising dynamic carved flag slab + stepped figure mass blocks in warm rose-red granite
        b.taper_box(gx + s_in * 1.4, y_top, gz, 5.4, 2.4, 3.6, 1.4, 6.4, "mat_sq_sculpture_red", ao_bot=0.80, ao_top=0.98)
        b.taper_box(gx - s_in * 1.6, y_top, gz, 5.8, 2.8, 4.4, 1.8, 4.2, "mat_sq_sculpture_red", ao_bot=0.80, ao_top=0.96)
        b.taper_box(gx - s_in * 4.5, y_top, gz, 3.4, 2.4, 2.6, 1.6, 3.1, "mat_sq_sculpture_red", ao_bot=0.80, ao_top=0.96)
        # Heroic upright figure columns along the base silhouette
        for k in range(-4, 5):
            fh = 2.6 + max(0.0, 2.2 - abs(k - s_in * 1.5) * 0.45)
            b.cyl(gx + k * 1.15, y_top, gz + (0.45 if k % 2 else -0.35), 0.46, 0.34, fh, "mat_sq_sculpture_red", segs=7)
    b.flush("SQ_Memorial_Group_Placeholders")

    # Lush Deodar Cedars & Chinese Cypresses framing Memorial Hall courtyard (matching wiki_memorial_4.jpg!)
    seed = 501
    for s in (-1, 1):
        for z in range(1642, 1862, 15):
            b.cedar_tree(s * 92.0, y0, z, h=11.5 + (seed % 4) * 1.1, r=3.6, seed=seed)
            seed += 1
            if abs(z - cz) > 48:
                b.cedar_tree(s * 76.0, y0, z + 6.0, h=10.5 + (seed % 3) * 1.0, r=3.3, seed=seed)
                seed += 1
    d.grounds(b,cz)
    b.flush("SQ_Memorial_Trees")


def build_zhengyangmen_gate(b: SquareBuilder) -> None:
    """Zhengyangmen Gate Tower (正阳门城楼) at Z = 1946.0, exact total height 43.65m.

    Referenced directly from wiki_zhengyangmen_4.jpg:
      - 95.0m (X) x 31.45m (Z) x 14.7m battered grey-brick bastion with central vaulted arch
      - 7-bay x 3-bay crimson timber tower with TRIPLE-EAVE ("重檐三滴水") grey-tile green-trimmed hip-gable roof
      - Tier 2 wrap-around vermilion balcony railing + white-and-gold waist band
      - Centered blue-on-gold vertical "正阳门" plaque under top eave
    """
    cz = 1946.0
    y0 = Y_ROAD
    bast_h = 14.70

    # --- 1. 14.7m Battered Grey-Brick City Wall Bastion (95.0m x 31.45m) ---
    b.arch_portal_wall(
        0.0, y0, cz,
        total_w=95.0, depth=31.45, wall_h=bast_h,
        arch_w=8.4, arch_spring_h=5.2,
        mat="mat_sq_zy_brick", batter=2.2, segs=14,
    )
    # Stone coping edge & crenellated brick parapet walls atop bastion
    y_plat = y0 + bast_h
    b.box(0.0, y_plat - 0.25, cz, 91.2, 0.32, 27.6, "mat_sq_plaza_curb", skip_bottom=True)
    for sz in (-1, 1):
        b.box(0.0, y_plat, cz + sz * 13.4, 90.6, 1.35, 0.65, "mat_sq_zy_brick", ao_bot=0.86, ao_top=0.98)
    for sx in (-1, 1):
        b.box(sx * 45.0, y_plat, cz, 0.65, 1.35, 27.4, "mat_sq_zy_brick", ao_bot=0.86, ao_top=0.98)

    # Crisp Hanbaiyu stone base plinth along bastion walls (clear of central archway!) + organic mature Beijing cypresses (wiki_zhengyangmen_4.jpg!)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box(sx * 26.2, y0, cz + sz * 15.85, 42.6, 0.72, 0.45, "mat_sq_plaza_curb", skip_bottom=True)
        b.box(sx * 47.6, y0, cz, 0.45, 0.72, 31.8, "mat_sq_plaza_curb", skip_bottom=True)
    import sq_r16d as d16
    seed=701
    for s in (-1, 1):
        # Organic varied spacing, heights & crowns matching real Zhengyangmen cypresses (not identical cloned cones!)
        for gx, h_n, r_n, h_s, r_s in [
            (13.8, 11.4, 2.7, 10.6, 2.5),
            (20.6, 13.2, 3.1, 12.1, 2.8),
            (28.4, 10.2, 2.4, 11.8, 2.9),
            (36.0, 12.8, 3.0, 10.4, 2.4),
            (43.2, 11.1, 2.6, 12.5, 2.9),
        ]:
            if gx>25:
                d16.winter(b,s*gx,cz-17.8,10.45,seed)
            else:
                b.cedar_tree(s*gx,y0+.14,cz-17.8,h=h_n,r=r_n,seed=seed-187)
            seed += 1
            b.cedar_tree(s * gx, y0 + 0.14, cz + 17.8, h=h_s, r=r_s, seed=seed)
            seed += 1

    # --- 2. Tier 1 Crimson Timber Colonnade & Lower Sweeping Eave (y_plat -> y_plat + 7.2m) ---
    tw1, td1 = 41.0, 21.0
    b.box(0.0, y_plat, cz, tw1 - 2.6, 7.2, td1 - 4.2, "mat_sq_zy_red_wood", ao_bot=0.78, ao_top=0.96, skip_bottom=True)
    # 7-bay front/back + 3-bay side perimeter crimson columns (8 x 4 grid)
    for i in range(8):
        cx_c = -tw1 * 0.5 + 1.2 + (tw1 - 2.4) * (i / 7.0)
        for sz in (-1, 1):
            b.cyl(cx_c, y_plat, cz + sz * (td1 * 0.5 - 1.1), 0.42, 0.38, 6.4, "mat_sq_zy_red_wood", segs=10)
    for j in range(1, 3):
        cz_c = cz - td1 * 0.5 + 1.2 + (td1 - 2.4) * (j / 3.0)
        for sx in (-1, 1):
            b.cyl(sx * (tw1 * 0.5 - 1.1), y_plat, cz_c, 0.42, 0.38, 6.4, "mat_sq_zy_red_wood", segs=10)
    # Lower eave tier ("一滴水")
    add_traditional_eave_tier(
        b, 0.0, y_plat + 6.9, cz,
        w_base=48.2, d_base=28.2, w_top=39.6, d_top=19.8,
        rise=3.2, is_top_gable=False,
    )

    # --- 3. Tier 2 Balcony Waist Band, Vermilion Railing & Middle Eave ("二滴水", y_plat + 10.1 -> +18.2m) ---
    y_t2 = y_plat + 10.0
    tw2, td2 = 38.6, 18.8
    # Iconic white-and-gold painted waist band (平座腰带 seen vividly in wiki_zhengyangmen_4.jpg!)
    b.box(0.0, y_t2, cz, tw2 + 1.2, 0.95, td2 + 1.2, "mat_sq_hanbaiyu", ao_bot=0.88, ao_top=1.0)
    # Tier 2 crimson hall body & colonnade
    b.box(0.0, y_t2 + 0.95, cz, tw2 - 2.0, 6.0, td2 - 3.8, "mat_sq_zy_red_wood", ao_bot=0.80, ao_top=0.96)
    for i in range(8):
        cx_c = -tw2 * 0.5 + 1.4 + (tw2 - 2.8) * (i / 7.0)
        for sz in (-1, 1):
            b.cyl(cx_c, y_t2 + 0.95, cz + sz * (td2 * 0.5 - 0.8), 0.36, 0.33, 5.4, "mat_sq_zy_red_wood", segs=10)
    # Middle eave tier ("二滴水")
    add_traditional_eave_tier(
        b, 0.0, y_t2 + 6.7, cz,
        w_base=44.6, d_base=24.8, w_top=36.0, d_top=16.6,
        rise=2.9, is_top_gable=False,
    )

    # --- 4. Tier 3 Clerestory, "正阳门" Vertical Plaque & Grand Top Hip-Gable Roof ("三滴水", apex = 43.65m!) ---
    y_t3 = y_t2 + 9.5  # y0 + 34.20
    tw3, td3 = 34.6, 15.6
    b.box(0.0, y_t3, cz, tw3, 3.1, td3, "mat_sq_zy_red_wood", ao_bot=0.82, ao_top=0.96)
    # Top hip-gable roof peaking at exact 43.65m above road!
    y_top_eave = y_t3 + 2.9  # y0 + 37.10
    top_rise = (y0 + 43.65) - y_top_eave - 0.85  # leaves 0.85m for ridge beam -> exact 43.65m ridge top!
    add_traditional_eave_tier(
        b, 0.0, y_top_eave, cz,
        w_base=41.2, d_base=22.4, w_top=26.5, d_top=1.1,
        rise=top_rise, is_top_gable=True,
    )
    # Centered blue-on-gold vertical "正阳门" plaques mounted proud on top dougong architrave (matching wiki_zhengyangmen_4.jpg!)
    for sz in (-1, 1):
        b.box(0.,y_top_eave-1.41,cz+sz*10.99,1.71,.85,1.16,"mat_sq_zy_hexi")
        b.box(0.0, y_top_eave - 2.77, cz + sz * 11.55, 1.97, 2.44, 0.24, "mat_sq_gold_metal")
        b.quad_panel(0.0, y_top_eave - 1.55, cz + sz * 11.706, 1.79, 2.28, "+Z" if sz > 0 else "-Z", "mat_sq_zy_plaque")

    south.gate(b,cz,y_t2,y_t3)
    south.vault_rim(b,cz,14.7,15.725,4.20,5.36,2.2)
    b.flush("SQ_Zhengyangmen_Gate_Tower")


def build_zhengyangmen_arrow(b: SquareBuilder) -> None:
    """Zhengyangmen Arrow Tower (正阳门箭楼) at Z = 2061.0, exact total height 35.37m.

    Referenced directly from 11_zhengyangmen_gate_2.jpg & 12_zhengyangmen_arrow_1.jpg:
      - Main battered grey-brick base: 62.0m (X) x 20.0m (Z) + North protruding 抱厦 42.0m x 12.0m
      - Central vaulted archway + cantilevered white Hanbaiyu corbel balcony (白石平座栏杆)
      - North face twin symmetrical diagonal climbing staircases (八字马道) with white marble railings
      - South & East/West walls: 4 tiers of dark recessed arrow windows with white semicircular arch eyebrows on tiers 1-2
      - Double-eave grey-tile green-trimmed hip-gable roof reaching exact 35.37m!
    """
    cz = 2061.0
    y0 = Y_ROAD
    base_h = 12.2

    # --- 1. Lower Battered Grey-Brick Bastion (62.0m x 20.0m x 12.2m) + Central Archway ---
    b.arch_portal_wall(
        0.0, y0, cz,
        total_w=62.0, depth=20.0, wall_h=base_h,
        arch_w=7.4, arch_spring_h=4.6,
        mat="mat_sq_zy_brick", batter=2.0, segs=14,
    )
    # North protruding central bastion block & twin diagonal flanking staircases (八字马道 matching 12_zhengyangmen_arrow_1.jpg!)
    b.arch_portal_wall(
        0.0, y0, cz - 14.5,
        total_w=17.6, depth=9.5, wall_h=base_h,
        arch_w=7.4, arch_spring_h=4.6,
        mat="mat_sq_zy_brick", batter=1.2, segs=12,
    )
    # Twin symmetrical diagonal staircases ascending from X = ±31 inward to central north landing at X = ±9.2
    for s in (-1, 1):
        # Solid masonry support wedge under stairs + stepped flight ascending inward toward X = 0
        dir_in = "-X" if s > 0 else "+X"
        b.stairs(s*20.,y0,cz-12.5,5.2,21.5,base_h-1.6,44,dir_in,"mat_sq_zy_brick")
        b.stairs(s*8.48,y0+base_h-1.6,cz-12.5,5.19,1.58,1.6,7,dir_in,"mat_sq_zy_brick")
        b.box(s*8.53,y0,cz-12.5,1.54,base_h-1.6,5.2,"mat_sq_zy_brick")
        b.balustrade((s*9.25,y0+base_h-1.6,cz-15.1),(s*7.62,y0+base_h,cz-15.1),h=1.15)
        b.balustrade((s * 30.8, y0, cz - 15.1), (s * 9.2, y0 + base_h - 1.6, cz - 15.1), h=1.15, spacing=2.4)
        # Flanking side wing wall extensions
        b.box(s * 26.0, y0, cz - 10.5, 11.0, base_h - 1.4, 3.0, "mat_sq_zy_brick", skip_bottom=True)
        b.balustrade((s * 31.0, y0 + base_h - 1.4, cz - 12.0), (s * 20.5, y0 + base_h - 1.4, cz - 12.0), h=1.1, spacing=2.2)

    # --- 2. Cantilevered White Hanbaiyu Corbel Balcony (平座白石栏杆, seen on BOTH South & North!) ---
    y_bal = y0 + base_h
    south.bracket(b,y_bal,cz)
    # Corbel brackets under South balcony
    for k in range(-12, 13):
        b.box(k * 2.25, y_bal - 1.25, cz + 9.2, 0.42, 1.25, 1.35, "mat_sq_hanbaiyu")
    b.box(0.0, y_bal - 0.25, cz + 0.6, 58.6, 0.45, 20.6, "mat_sq_hanbaiyu", ao_bot=0.86, ao_top=1.0)
    # South, East, West white marble balustrade on cantilevered balcony
    b.balustrade((-28.8, y_bal + 0.20, cz + 10.6), (28.8, y_bal + 0.20, cz + 10.6), h=1.25, spacing=2.4)
    for s in (-1, 1):
        b.balustrade((s * 28.8, y_bal + 0.20, cz - 9.0), (s * 28.8, y_bal + 0.20, cz + 10.6), h=1.25, spacing=2.4)
    # North cantilevered white marble balcony atop central protrusion (12_zhengyangmen_arrow_1.jpg!)
    b.box(0.0, y_bal - 0.35, cz - 18.8, 17.2, 0.55, 3.4, "mat_sq_hanbaiyu")
    for k in range(-3, 4):
        b.box(k * 2.2, y_bal - 1.55, cz - 19.6, 0.55, 1.25, 1.4, "mat_sq_hanbaiyu")
    b.balustrade((-8.4, y_bal + 0.20, cz - 20.2), (8.4, y_bal + 0.20, cz - 20.2), h=1.25, spacing=2.1)

    # --- 3. Upper Trapezoidal Grey-Brick Arrow-Slit Tower (y_bal -> y_bal + 13.8m) ---
    tower_h = 13.8
    count=south.arrow_storeys(b,cz,y_bal)
    count+=south.arrow_annex(b,cz,y_bal)
    add_traditional_eave_tier(
        b, 0.0, y_bal + 9.4, cz - 11.2,
        w_base=42.5, d_base=13.0, w_top=36.0, d_top=8.2,
        rise=2.5, is_top_gable=False,
    )

    # --- 5. Double-Eave Grey-Tile Green-Trimmed Hip-Gable Roof (exact apex = 35.37m!) ---
    y_e1 = y_bal + tower_h - 0.3  # y0 + 25.70
    add_traditional_eave_tier(
        b, 0.0, y_e1, cz,
        w_base=54.6, d_base=19.8, w_top=46.8, d_top=14.6,
        rise=2.8, is_top_gable=False,
    )
    # Upper clerestory row (4th row of arrow slits sits nicely below top eave, matching 11_zhengyangmen_gate_2.jpg!)
    y_e2 = y_e1 + 2.8 + 2.1  # y0 + 30.60
    count+=south.arrow_storeys(b,cz,y_e1+2.7,upper=True)
    assert count==94, count
    print("R16C Zhengyangmen openings:",count)
    top_rise = (y0 + 35.37) - y_e2 - 0.85  # exact 35.37m ridge top!
    add_traditional_eave_tier(
        b, 0.0, y_e2, cz,
        w_base=51.8, d_base=17.8, w_top=34.0, d_top=1.0,
        rise=top_rise, is_top_gable=True,
    )

    south.vault_rim(b,cz,base_h,10.,3.7,4.76,2.,sides=(1,))
    south.vault_rim(b,cz-14.5,base_h,4.75,3.7,4.76,1.2,sides=(-1,))
    # Flanking Hanbaiyu guardian stone lions & white stone plinth skirt at South gate of Arrow Tower (11_zhengyangmen_gate_2.jpg)
    south.stone_lion_pair(b, cz, y0, half_x=6.4, z_off=+11.6)
    for sx in (-1, 1):
        b.box(sx * 18.2, y0, cz + 10.15, 25.8, 0.68, 0.42, "mat_sq_plaza_curb", skip_bottom=True)
    b.flush("SQ_Zhengyangmen_Arrow_Tower")


def build_all() -> dict:
    reset_scene()
    b = SquareBuilder()
    build_memorial_hall(b)
    build_zhengyangmen_gate(b)
    import sq_r16d as d16
    d16.park(b)
    build_zhengyangmen_arrow(b)
    return b.export_glb("sq_memorial_zhengyang")


if __name__ == "__main__":
    build_all()
