"""R16 Part 3 — Great Hall of the People (人民大会堂) 1:1 Parametric Architecture.

Surveyed 1:1 dimensions & real-photo references (07_great_hall_front_2.jpg, 07_great_hall_front_1.jpg, wiki_great_hall_1.jpg):
  - Footprint: East-West 206.0m (X = -474.0 .. -268.0), North-South 336.0m (Z = 1234.0 .. 1570.0, center Z = 1402.0)
  - Total height: 46.5m above plaza Y_PLAZA=0.30 (portico cornice 39.2m, wings 28.5m, corner pavilions 32.5m, auditorium crown 46.5m)
  - East Grand Portico (facing Tiananmen Square +X at X = -268.0):
    * Broad granite stairs X = -250.0 .. -268.0 + twin red-gold flowerbeds + white pedestal magnolia lamps
    * Exact 12 light-grey cylindrical marble columns (h=25.0m, d=2.0m) with dark burgundy granite bases & carved capitals
    * Slightly wider center 5 bays with full-height dark blue-grey mullioned glass curtain wall + 5 gilt-bronze grand doors
    * Flanking pale warm-beige granite corner end-piers with inset upper carved relief panels
    * Pale stone entablature frieze + centered GB-standard 3D layered crimson-and-gold National Emblem (socket_sq_emblem_greathall)
    * Signature double-tier Yellow-over-Green Glazed Ceramic Overhanging Cornice (上黄下绿琉璃瓦挑檐) + 15 white roof flagpoles
  - North & South Colonnaded Wings (each 13 round marble columns + 5m granite plinth + corner wing pavilions)
  - North Gate (Z = 1234, facing Chang'an Ave) & South Gate (Z = 1570) 10-column porticos with ceremonial ramps
  - Central Great Auditorium Roof Crown rising behind the East Portico to exact 46.5m!
"""
from __future__ import annotations

import math
import sq_craft as craft
from sq_core import SquareBuilder, Y_PLAZA, reset_scene


def add_yellow_green_cornice(
    b: SquareBuilder,
    cx: float,
    y_bot: float,
    cz: float,
    wx: float,
    dz: float,
    overhang: float = 2.4,
    h_green: float = 1.35,
    h_yellow: float = 1.45,
) -> None:
    """Signature Great Hall of the People double-tier glazed cornice (下层绿琉璃叠涩莲瓣 + 上层金黄琉璃筒瓦挑檐)."""
    # Stepped emerald-green glazed ceramic soffit / lotus-corbel band (下绿 — visibly prominent matching 07_great_hall_front_2.jpg!)
    b.taper_box(
        cx, y_bot, cz,
        wx + overhang * 0.65, dz + overhang * 0.65,
        wx + overhang * 1.85, dz + overhang * 1.85,
        h_green,
        "mat_sq_gh_glaze_green",
        ao_bot=0.80, ao_top=0.98,
    )
    # Overhanging golden-yellow glazed roof tile slope (上黄)
    b.taper_box(
        cx, y_bot + h_green, cz,
        wx + overhang * 2.15, dz + overhang * 2.15,
        wx + overhang * 0.65, dz + overhang * 0.65,
        h_yellow,
        "mat_sq_gh_glaze_yellow",
        ao_bot=0.88, ao_top=1.0, skip_top=True,
    )
    if cx+wx/2 >= -276:
        craft.glazed_face(b,cx+wx/2+overhang*1.075,y_bot+h_green,cz,dz+overhang*.57,
                          .75*overhang,h_yellow,1,h_green,'hall' if dz==128 else 'wing')
        b.box(cx+wx/2+.32*overhang, y_bot-.24, cz, .71, .24, dz+.55*overhang, 'mat_sq_gh_stone')
    # Flat recessed roof deck inside cornice
    top=y_bot+h_green+h_yellow
    uw,ud=wx+.65*overhang,dz+.65*overhang
    b.box(cx,top-.36,cz,uw+.39,.18,ud+.39,'mat_sq_plaza_curb',skip_bottom=True)
    for sign in [-1,1]:
        b.box(cx,top-.21,cz+sign*(ud/2-.065),uw,.21,.19,'mat_sq_stair_lip')
        b.box(cx+sign*(uw/2-.065),top-.21,cz,.19,.21,ud-.35,'mat_sq_stair_lip')


def add_marble_col(
    b: SquareBuilder,
    cx: float,
    y0: float,
    cz: float,
    col_h: float = 25.0,
    r: float = 1.0,
    segs: int = 16,
) -> None:
    """Great Hall monumental pale-grey marble column with dark burgundy granite plinth & carved square-abacus capital."""
    craft.marble_column(b, cx, y0, cz, col_h, r, segs)


def build_great_hall(b: SquareBuilder) -> None:
    """Build 1:1 Great Hall of the People (206m x 336m x 46.5m) centered at X = -371.0, Z = 1402.0."""
    cz = 1402.0
    x_front = -268.0  # East Grand Portico colonnade face
    x_back = -474.0   # West rear face (206.0m total E-W depth)
    y0 = Y_PLAZA

    # --- 1. Monumental 5m Granite Plinth & Broad East Ceremonial Staircase ---
    plinth_h = 4.6
    # Broad East stairs ascending -X from X = -250.0 to X = -268.0 (18m run, 108m wide -> matching 07_great_hall_front_2.jpg!)
    b.stairs(-259.,y0,cz,106,18,plinth_h,28,"-X","mat_sq_d_curb")
    craft.steps(b,-1,y0,cz,106.,plinth_h,28)
    # Flanking stepped granite cheek walls + white pedestal magnolia lamps (removed clipping red bars inside stairs!)
    for s in (-1, 1):
        b.box(-259.0, y0, cz + s * 54.5, 18.4, plinth_h * 0.52, 3.2, "mat_sq_gh_stone", skip_bottom=True)
        # Iconic pair of white marble pedestal magnolia lamps flanking the East Portico piers (07_great_hall_front_2.jpg!)
        b.box(-265.4,y0,cz+s*59,5.25,plinth_h-.06,9.3,"mat_sq_gh_stone")
        b.box(-265.4,y0+plinth_h-.36,cz+s*59,5.6,.36,9.4,"mat_sq_petals")
        b.magnolia_lamp(-263.5, y0 + plinth_h, cz + s * 58.0, h=14.2)

    # Full-building 4.6m granite base deck beneath central portico & wings
    b.box(-367.0, y0, cz, 198.0, plinth_h, 336.0, "mat_sq_monument_base", ao_bot=0.80, ao_top=0.95, skip_bottom=True)
    for side in (-1,1):
        b.box(-470,y0,cz+side*101.,8.,plinth_h,134.,craft.STONE)
    y_deck = y0 + plinth_h

    # --- 2. East Grand Portico (中央东门门廊, Z = 1338..1466 [128m wide], cornice top = 39.2m) ---
    port_w = 128.0
    col_h = 25.0
    # Left & Right monumental warm-beige sandstone corner end-piers (端墙墩, each 18m wide along Z, 18m deep along X)
    for s in (-1, 1):
        pz = cz + s * 55.0
        b.box(x_front - 9.5, y_deck, pz, 19.0, col_h + 6.4, 18.0, "mat_sq_gh_stone", ao_bot=0.84, ao_top=0.98)
        # Recessed carved relief panel on upper end-pier face (seen clearly in 07_great_hall_front_2.jpg!)
        craft.carved_frieze(b,-267.73,31.50,pz,9.3,2.95)
        craft.frame(b,-267.91,y_deck+1.5,pz,11.35,21.55,.22,.21,"mat_sq_gh_stone")
        craft.frame(b,-267.89,y_deck+1.85,pz,10.65,20.85,.12,.08,"mat_sq_gh_frieze")

    # Exact 12 Light-Grey Marble Cylindrical Columns across Z = cz - 44.5 .. cz + 44.5 (11 bays!)
    # Center 5 bays are slightly wider than outer 6 bays, matching real architectural proportions in 07_great_hall_front_2.jpg!
    half_offsets = [4.9, 13.9, 22.7, 30.5, 37.7, 44.3]
    col_zs = [cz - v for v in reversed(half_offsets)] + [cz + v for v in half_offsets]
    assert len(col_zs) == 12
    for zc in col_zs:
        add_marble_col(b, x_front - 1.4, y_deck, zc, col_h=col_h, r=1.02, segs=18)

    # Recessed Grand Entrance Wall behind the 12 columns (X = x_front - 10.2)
    x_wall = x_front - 10.2
    b.box(x_wall - 14.0, y_deck, cz, 28.0, col_h + 6.4, 96.0, "mat_sq_gh_stone", ao_bot=0.76, ao_top=0.92)
    # 11 Recessed Glass Curtain Bays (center 5 bays full-height deep-blue mullioned glass + gilt bronze grand doors!)
    for i in range(11):
        z0_b, z1_b = col_zs[i], col_zs[i + 1]
        zm = 0.5 * (z0_b + z1_b)
        bw = (z1_b - z0_b) - 2.35
        is_center5 = 3 <= i <= 7
        if is_center5:
            bw += .96
            b.box(x_wall+.14,y_deck+.10,zm,.30,22.02,bw,"mat_sq_glass_dark")
            craft.sash(b,x_wall+.29,y_deck+.1,zm,bw,22.02,5,13,1)
            craft.portal(b,x_wall+.54,y_deck,zm,bw*.94)
        else:
            for bottom,h in [(.44,13.6),(16.96,5.16)]:
                b.box(x_wall+.14,y_deck+bottom,zm,.28,h,bw*.91,"mat_sq_glass_dark")
                craft.sash(b,x_wall+.28,y_deck+bottom,zm,bw*.91,h,3,round(h/1.7),1)
            craft.frame(b,x_wall+.095,y_deck+14.56,zm,bw*.92,1.87,.27,.11,craft.STONE)
        craft.frame(b,x_wall+.19,y_deck,zm,bw+.45,22.43,.56,.17,craft.STONE)

    # Entablature Frieze above the 12 Columns (y_deck + 25.0 -> y_deck + 31.4m)
    y_ent = y_deck + col_h  # y0 + 29.6
    b.box(x_front - 12.0, y_ent, cz, 24.4, 6.2, port_w, "mat_sq_gh_stone", ao_bot=0.84, ao_top=0.98)
    # Carved rectangular frieze panels across all 11 bays
    for i in range(11):
        zm = 0.5 * (col_zs[i] + col_zs[i + 1])
        bw = (col_zs[i + 1] - col_zs[i]) - 1.4
        craft.carved_frieze(b,-267.73,31.5,zm,bw-.39 if i!=5 else bw+1.45,2.95)
    for h,d,t in [(0,.54,.22),(.46,.34,.14),(1.04,.29,.055),(5.09,.28,.14),(5.65,.53,.21)]:
        b.box(-267.86,y_ent+h,cz,d,t,128.23,craft.STONE)
    for pz in col_zs:
        b.box(-273.59,y_ent-.21,pz,9.34,.38,1.05,craft.STONE)

    # --- 3. Centered GB-Standard Layered 3D National Emblem (中华人民共和国国徽, diameter 5.4m) ---
    em_y = y_ent + 3.25
    em_x = x_front + 0.45
    craft.emblem(b,em_x+.28,em_y,cz,5.50)
    # Recess the mount inside the enamel contour. The plate already has its own gold rim.
    for k in range(64):
        a,c=k*math.tau/64,(k+1)*math.tau/64
        b._add_face([(xx,em_y+.29+2.27*math.sin(t),cz+2.27*math.cos(t))
                     for xx,t in [(em_x-.47,a),(em_x-.47,c),(em_x+.28,c),(em_x+.28,a)]],craft.BRASS)
    b.add_socket(
        "socket_sq_emblem_greathall",
        em_x + 0.40, em_y, cz,
        rot_y_deg=90.0,
        size_xyz=(5.5, 5.5, 0.5),
        note="人民大会堂东正门立体国徽挂点（已内置GB标准高精度浮雕面）",
    )

    # Signature Double-Tier Yellow-over-Green Glazed Cornice atop East Portico (top = y0 + 39.2m)
    y_c_port = y_ent + 6.2  # y0 + 35.8
    add_yellow_green_cornice(b, x_front - 12.0, y_c_port, cz, 24.4, port_w, overhang=2.8, h_green=1.55, h_yellow=1.85)
    # 15 Crisp White Rooftop Flagpoles with proper stone/bronze mounting collars lining East Portico crest (07_great_hall_front_2.jpg!)
    y_roof_port = y_c_port + 3.4
    for i in range(15):
        fz = cz - 58.0 + 116.0 * (i / 14.0)
        fh = 12.5 if i == 7 else 9.2
        b.cyl(x_front - 2.0, y_roof_port - 0.12, fz, 0.24, 0.16, 0.45, "mat_sq_gh_stone", segs=8)
        b.cyl(x_front - 2.0, y_roof_port, fz, 0.10, 0.055, fh, "mat_sq_steel", segs=8)
        b.sphere(x_front - 2.0, y_roof_port + fh + 0.05, fz, 0.10, "mat_sq_steel", rings=4, segs=6)

    # --- 4. Symmetrical North & South Colonnaded Wings + End Corner Pavilions (wiki_great_hall_1.jpg!) ---
    wing_h = 20.6  # above y_deck (plinth 4.6 + wing 20.6 + cornice 2.8 = 28.0m total wing height)
    for s in (-1, 1):
        # Main long colonnaded wing body (Z = cz ± 64 .. cz ± 136 [72m long], stepped slightly back to X = -275)
        wz_mid = cz + s * 100.0
        b.box(-376.25, y_deck, wz_mid, 193.5, wing_h, 72.0, "mat_sq_gh_stone", ao_bot=0.80, ao_top=0.96)
        b.box(-276.72,y_deck+17.4,wz_mid,7.44,3.2,72.0,craft.STONE)
        b.box(-273.39,y_deck+17.4,wz_mid,1.13,.24,71.9,craft.STONE)
        # 12 Tall Round Marble Wing Columns along plaza-facing East gallery (X = -274.5)
        for k in range(12):
            zc = cz + s * (67.5 + k * 6.0)
            add_marble_col(b, -274.5, y_deck, zc, col_h=17.4, r=0.72, segs=12)
        # Recessed 3-tier dark glass windows behind wing colonnade
        for k in range(11):
            zm = cz + s * (70.5 + k * 6.0)
            for row_y, wh in [(y_deck + 1.4, 4.2), (y_deck + 7.2, 4.4), (y_deck + 13.0, 3.6)]:
                b.box(-279.37, row_y, zm, 0.29, wh, 3.3, "mat_sq_glass_dark")
                craft.sash(b,-279.22,row_y,zm,3.3,wh,3,3,1)
                craft.frame(b,-279.32,row_y-.22,zm,3.86,wh+.44,.58,.16,craft.STONE)
        # Wing yellow-over-green glazed cornice (y_deck + 20.6 -> +23.4m => total 28.0m)
        add_yellow_green_cornice(b, -374.0, y_deck + wing_h, wz_mid, 198.0, 74.0, overhang=2.1, h_green=1.35, h_yellow=1.45)

        # Bold Projecting Corner End Wing Pavilions (南北端头翼楼: Z = cz ± 136 .. cz ± 168 [32m], rising slightly higher to 31.8m!)
        ez_mid = cz + s * 152.0
        end_h = 24.0
        b.box(-371.0, y_deck, ez_mid, 206.0, end_h, 32.0, "mat_sq_gh_stone", ao_bot=0.82, ao_top=0.98)
        # End pavilion plaza-facing windows (3 bays x 3 floors)
        for k in (-1, 0, 1):
            zm = ez_mid + k * 8.2
            for row_y, wh in [(y_deck + 1.8, 4.6), (y_deck + 8.4, 4.8), (y_deck + 15.4, 4.2)]:
                b.box(x_front + 0.14, row_y, zm, 0.26, wh, 4.2, "mat_sq_glass_dark")
                craft.sash(b,-267.73,row_y,zm,4.2,wh,3,3,1)
                craft.frame(b,-267.76,row_y-.27,zm,4.81,wh+.54,.59,.18,craft.STONE)
        add_yellow_green_cornice(b, -371.0, y_deck + end_h, ez_mid, 206.0, 32.0, overhang=2.3, h_green=1.45, h_yellow=1.65)

        # North Gate (Chang'an Ave facing -Z at Z=1234) & South Gate (facing +Z at Z=1570) 10-Column Porticos (07_great_hall_front_1.jpg!)
        gz = cz + s * 168.0
        # North and south return walls. Five west and four east bays allow for
        # the offset portico. Vary the reveal depth at head, jamb and sill.
        for left,right,n in [(-474.,-400.,5),(-324.,-268.,4)]:
            step=(right-left)/n
            for j in range(n):
                ax=left+(j+.5)*step
                for side in (-1,1):
                    xx=ax+side*(step*.5-.79)
                    b.box(xx,y_deck,gz+s*.16,1.39,21.8,.55,craft.STONE,ao_bot=.79)
                    b.box(xx,y_deck+21.45,gz+s*.22,1.54,.62,.72,craft.STONE)
                for dy,h in [(1.8,4.6),(8.4,4.8),(15.4,4.2)]:
                    w=step*.52
                    yy=y_deck+dy
                    b.box(ax,yy,gz+s*.06,w,h,.17,'mat_sq_glass_dark',ao_top=.71)
                    import sq_r16d as d
                    d.end_windows(b,ax,yy,gz,w,h,s)
        d.hall_end(b,s,gz,y_deck)
        add_yellow_green_cornice(b,-362,y_deck+24.6,gz-s*2.4,76,14,overhang=2.2,h_green=1.35,h_yellow=1.55)

    # --- 5. Central Great Auditorium Body & High Crown (万人大礼堂高顶, exact apex = 46.50m!) ---
    # Main central block spanning X = -466..-292, Z = 1324..1480
    b.box(-379.0, y_deck, cz, 174.0, 31.8, 152.0, "mat_sq_gh_stone", ao_bot=0.80, ao_top=0.96, skip_bottom=True)
    # Upper Great Auditorium Crown rising to exact y0 + 46.50m!
    y_aud = y_deck + 31.8  # y0 + 36.4
    aud_h = (y0 + 46.50) - y_aud - 3.0  # 7.1m clerestory body + 3.0m glazed cornice = exact 46.50m!
    b.box(-374.0, y_aud, cz, 118.0, aud_h, 112.0, "mat_sq_gh_stone", ao_bot=0.86, ao_top=0.98, skip_bottom=True)
    # Clerestory recessed vertical stone pilasters around auditorium crown
    for k in range(-9, 10):
        b.box(-315.0 + 0.14, y_aud + 1.2, cz + k * 5.4, 0.25, aud_h - 2.2, 2.8, "mat_sq_glass_dark")
    add_yellow_green_cornice(b, -374.0, y_aud + aud_h, cz, 118.0, 112.0, overhang=2.4, h_green=1.40, h_yellow=1.60)
    # Realistic architectural roof-deck details on Great Auditorium crown & wings (strictly <= 46.80m!)
    y_aud_deck = y_aud + aud_h + 2.82  # 46.62m -> details rise max +0.16m to <= 46.78m
    # Structural roof expansion joints & stepped central skylight/dome-truss roof cap over 10,000-seat auditorium
    b.box(-374.0, y_aud_deck, cz, 78.0, 0.15, 76.0, "mat_sq_monument_base", skip_bottom=True)
    for k in range(-3, 4):
        b.box(-374.0 + k * 14.0, y_aud_deck + 0.04, cz, 0.55, 0.12, 106.0, "mat_sq_plaza_curb", skip_bottom=True)
        b.box(-374.0, y_aud_deck + 0.04, cz + k * 14.0, 112.0, 0.12, 0.55, "mat_sq_plaza_curb", skip_bottom=True)
    # Wing & banquet-hall roof decks: subtle roof parapet curbs, mechanical louver penthouses & maintenance grid
    for s in (-1, 1):
        wz_mid = cz + s * 100.0
        y_wd=y_deck+wing_h+2.62
        b.box(-374.0, y_wd, wz_mid, 140.0, 0.45, 42.0, "mat_sq_monument_base", skip_bottom=True)
        for rx in (-415.0, -374.0, -333.0):
            b.box(rx, y_wd + 0.45, wz_mid, 24.0, 1.05, 22.0, "mat_sq_gh_stone", skip_bottom=True)
            b.box(rx, y_wd + 1.48, wz_mid, 24.4, 0.16, 22.4, "mat_sq_plaza_curb", skip_bottom=True)

    # Rear West Facade Colonnnade (giving realistic massing when orbiting 360°)
    for k in range(28):
        zc = cz - 148.0 + 296.0 * (k / 27.0)
        if abs(zc-cz) < 34: continue
        b.cyl(x_back + 1.2, y_deck, zc, 0.72, 0.66, 20.2, "mat_sq_gh_marble_col", segs=10)

    # The west landing meets the same deck and retains the surveyed rear edge.
    b.stairs(-470.0,y0,cz,64.,8.,plinth_h,20,"+X","mat_sq_monument_granite")
    craft.steps(b,1,y0,cz,64.,plinth_h,20,origin=-474,run=8)
    b.flush("SQ_Great_Hall_Of_The_People")
    for side in (-1,1):
        d.hall_trees(b,side,cz)
        for j in range(7):
            b.cedar_tree(-260.5-j%2*3,.31,cz+side*(65.7+j*10.76),h=11.+j%4,r=4.65,seed=364+j)
    b.flush("SQ_Great_Hall_Borders")


def build_all() -> dict:
    reset_scene()
    b = SquareBuilder()
    build_great_hall(b)
    return b.export_glb("sq_great_hall")


if __name__ == "__main__":
    build_all()
