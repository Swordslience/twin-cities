"""R16 Part 1 — Tiananmen Square 1:1 Plaza Ground, Chang'an Ave, Flagpole & Monument to the People's Heroes.

Surveyed 1:1 anchors (Three.js world metres):
  - Chang'an Avenue centerline: Z = 1153.0 (width 58m, Z = 1124..1182)
  - Flagpole pedestal center:   Z = 1213.0 (30.0m pole above dual Hanbaiyu marble terrace)
  - Monument to the People's Heroes: Z = 1506.0 (463m south of Tiananmen center Z=1043.0!)
    * Haitang-shaped double-tier marble-railed terrace: 50.44m (X) x 61.54m (Z)
    * Total height: 37.94m above plaza Y_PLAZA=0.30 (apex Y = 38.24m)
    * 10 recessed marble bas-relief sockets around the lower Sumeru pedestal
  - Qianmen East/West Street:   Z = 1906.0 (width 36m, Z = 1888..1924)
"""
from __future__ import annotations

import math
import sq_south as south
import sq_craft as craft
from sq_core import SquareBuilder, Y_PLAZA, Y_ROAD, reset_scene


def build_plaza_ground(b: SquareBuilder) -> None:
    """True 1:1 880m x 500m plaza paving, avenues, lawns, golden chain fences & magnolia lamps."""
    # Broad asphalt & perimeter ground sub-slab from Chang'an Ave (Z=1122) past Zhengyangmen Arrow Tower (Z=2135)
    import sq_r16d as d16
    import sq_access as access
    access.ground(b,0.0, Y_ROAD - 0.14, 1630.0, 1220.0, 0.14, 1016.0, "mat_sq_asphalt", ao_bot=0.94, ao_top=0.98, skip_bottom=True)

    # --- 1. Chang'an Avenue (Z = 1124..1182, 58m wide) & Qianmen Street (Z = 1888..1924, 36m wide) ---
    for z_road, rw in [(1153.0, 58.0), (1906.0, 36.0)]:
        # Double yellow centerlines
        for d in (-0.42, 0.42):
            b.box(0.0, Y_ROAD + 0.008, z_road + d, 1180.0, 0.014, 0.24, "mat_sq_lane_yellow", skip_bottom=True)
        # White dashed lane markings
        lanes = (8.0, 15.5, 23.0) if rw > 45 else (6.5, 13.0)
        for d in (-1, 1):
            for lane in lanes:
                for x in range(-540, 541, 14):
                    if abs(x) < 25 and z_road == 1153.0:
                        continue
                    b.box(x, Y_ROAD + 0.008, z_road + d * lane, 6.0, 0.012, 0.20, "mat_sq_lane_white", skip_bottom=True)
        # Crosswalks at Square East/West Road junctions (X = ±215)
        for s in (-1, 1):
            for k in range(-4, 5):
                b.box(s * 215.0 + k * 2.2, Y_ROAD + 0.009, z_road, 1.0, 0.012, rw - 6.0, "mat_sq_lane_white", skip_bottom=True)

    # --- 2. East & West Square Roads (X = ±215, 32m wide, Z = 1182..1888) ---
    for s in (-1, 1):
        rx = s * 215.0
        for d in (-0.36, 0.36):
            b.box(rx + d, Y_ROAD + 0.008, 1535.0, 0.22, 0.014, 698.0, "mat_sq_lane_yellow", skip_bottom=True)
        for d in (-1, 1):
            for lane in (6.2, 12.2):
                for z in range(1196, 1878, 14):
                    b.box(rx + d * lane, Y_ROAD + 0.008, z, 0.20, 0.012, 5.8, "mat_sq_lane_white", skip_bottom=True)

    # --- 3. Central Monumental Granite Plaza (X = -185..+185 [370m], Z = 1182..1888 [706m]) ---
    # Raised 0.14m above asphalt road with crisp granite curbs
    import sq_access as access
    access.ground(b,0.0, Y_ROAD, 1535.0, 370.0, Y_PLAZA - Y_ROAD, 706.0, "mat_sq_plaza_granite", ao_bot=0.88, ao_top=1.0, skip_bottom=True)
    # Perimeter granite curb border
    for s in (-1, 1):
        b.box(s * 185.0, Y_ROAD, 1535.0, 0.9, Y_PLAZA - Y_ROAD + 0.04, 706.8, "mat_sq_plaza_curb", skip_bottom=True)
    for z_edge in (1182.0, 1888.0):
        b.box(0.0, Y_ROAD, z_edge, 371.0, Y_PLAZA - Y_ROAD + 0.04, 0.9, "mat_sq_plaza_curb", skip_bottom=True)

    # Expansion joints are cut in the paving shader so grazing views have no stacked planes.

    # --- 4. Outer Grand Aprons for Great Hall (West) & National Museum (East) ---
    # West side apron (X = -250..-510, Z = 1182..1888) and East side apron (X = +250..+510)
    for s in (-1, 1):
        import sq_access as access
        access.ground(b,s * 380.0, Y_ROAD, 1535.0, 262.0, Y_PLAZA - Y_ROAD, 706.0, "mat_sq_plaza_granite", ao_bot=0.90, ao_top=0.98, skip_bottom=True)
        # Tree-lined green strips flanking East & West Square Roads (X = ±192 & ±238)
        for gx, gw in [(191.5, 11.5), (239.0, 14.0)]:
            # Open the entrance axes between the retained avenue plantings.
            for a,c in [(1183.,1338.),(1468.,1887.)]:
                b.box(s*gx,Y_ROAD,(a+c)/2,gw,Y_PLAZA-Y_ROAD+.06,c-a,"mat_sq_plaza_curb",skip_bottom=True)
                b.box(s*gx,Y_PLAZA+.05,(a+c)/2,gw-1.2,.06,c-a-1.2,"mat_sq_lawn",skip_bottom=True)

    # Zhengyangmen South Apron (Z = 1924..2125)
    import sq_access as access
    access.ground(b,0.0, Y_ROAD, 2024.0, 620.0, Y_PLAZA - Y_ROAD, 200.0, "mat_sq_plaza_granite", ao_bot=0.90, ao_top=0.98, skip_bottom=True)

    # --- 5. Authentic Symmetrical Tiananmen Square Rectangular Lawns with Golden Post-Chain Fences ---
    # Matching real Beijing aerials & cat_monument_1.jpg (NO flat red-yellow stripes on the lawns!):
    # Two grand symmetrical northern lawns + two symmetrical monument-flank lawns
    lawn_rects = [
        # (x_abs, z_center, width_x, depth_z)
        (126.0, 1344.0, 62.0, 184.0),   # Grand northern twin lawns (each ~11,400m2 scale fitting 370m plaza cleanly)
        (126.0, 1546.0, 62.0, 124.0),   # Symmetrical south-flank lawns beside Monument
        (68.0,  1506.0, 34.0, 68.0),    # Grass aprons right beside Monument E/W stairs (cat_monument_1.jpg)
    ]
    for lx, lz, lw, ld in lawn_rects:
        for s in (-1, 1):
            cx = s * lx
            # Raised granite planter curb + clean manicured turf
            b.box(cx, Y_PLAZA, lz, lw + 1.5, 0.24, ld + 1.5, "mat_sq_plaza_curb", ao_bot=0.86, ao_top=0.98, skip_bottom=True)
            b.box(cx, Y_PLAZA + 0.22, lz, lw, 0.08, ld, "mat_sq_lawn", ao_bot=0.90, ao_top=1.0, skip_bottom=True)
            # Low golden perimeter posts WITH sleek lightweight golden chain rails (matching cat_monument_1.jpg!)
            hx, hz = lw * 0.5 + 1.4, ld * 0.5 + 1.4
            nx = max(2, int(lw // 10))
            nz = max(2, int(ld // 10))
            for px_i in range(nx + 1):
                px = cx - hx + (2 * hx) * (px_i / nx)
                for zf in (-hz, hz):
                    b.cyl(px, Y_PLAZA, lz + zf, 0.11, 0.07, 0.92, "mat_sq_gold_metal", segs=6)
            for zf in (-hz, hz):
                b.box(cx, Y_PLAZA + 0.68, lz + zf, lw + 2.8, 0.06, 0.06, "mat_sq_gold_metal")
            for pz_i in range(1, nz):
                pz = lz - hz + (2 * hz) * (pz_i / nz)
                for xf in (-hx, hx):
                    b.cyl(cx + xf, Y_PLAZA, pz, 0.11, 0.07, 0.92, "mat_sq_gold_metal", segs=6)
            for xf in (-hx, hx):
                b.box(cx + xf, Y_PLAZA + 0.68, lz, 0.06, 0.06, ld + 2.8, "mat_sq_gold_metal")

    # Authentic Great Hall Forecourt Twin Floral Planters on the FLAT plaza apron in front of stairs (X = -246.5, matching 07_great_hall_front_2.jpg!)
    for s in (-1, 1):
        fz = 1402.0 + s * 30.0
        b.box(-246.4, Y_PLAZA, fz, 3.8, 0.24, 24.4, "mat_sq_plaza_curb", skip_bottom=True)
        b.taper_box(-246.4, Y_PLAZA + 0.22, fz, 3.2, 23.6, 2.5, 22.8, 0.24, "mat_sq_flower_red", ao_bot=0.84, ao_top=1.0)
        b.taper_box(-246.4, Y_PLAZA + 0.44, fz, 1.7, 20.6, 1.1, 19.6, 0.18, "mat_sq_flower_gold", ao_bot=0.88, ao_top=1.0)

    access.exits(b)
    for a,c0 in [(96,1192),(148,1936)]:
        for sig in [-1,1]:
            d16.subway(b,sig*a,c0)
    b.flush("SQ_Plaza_Ground_And_Roads")
    for side in (-1,1):
        for zc,length in [(1280,154),(1402,78),(1580,210),(1789,186)]:
            craft.rail(b,side*232.15,Y_ROAD,zc,length,True)
        for x in (76,187,324):
            craft.rail(b,side*x,Y_ROAD,1180.95,91,False)
    access.barrier(b)
    b.flush("SQ_Gilded_Railings")
    access.portrait(b)

    # --- 5B. Authentic 3D Tiananmen Square Security Checkpoints, Subway Entrances & Pedestrian Underpasses ---
    def add_security_checkpoint(cx: float, cz: float, w_x: float, d_z: float, face_z: bool = True) -> None:
        """Modern Tiananmen Square security pavilion with dark-slate canopy, glass booths, signage & serpentine queuing rails."""
        # Concrete/granite floor pad
        b.box(cx, Y_PLAZA, cz, w_x + 2.0, 0.14, d_z + 2.0, "mat_sq_plaza_curb", skip_bottom=True)
        # Sleek steel support columns
        for sx in (-1, 1):
            for sz in (-1, 1):
                b.box(cx + sx * (w_x * 0.46), Y_PLAZA + 0.14, cz + sz * (d_z * 0.44), 0.34, 4.1, 0.34, "mat_sq_steel")
        # Cantilevered dark-slate security canopy + fascia sign
        b.box(cx, Y_PLAZA + 4.15, cz, w_x + 1.8, 0.58, d_z + 1.6, "mat_sq_security_roof", ao_bot=0.72, ao_top=0.98)
        b.box(cx, Y_PLAZA + 4.72, cz, w_x + 1.4, 0.16, d_z + 1.2, "mat_sq_steel")
        if face_z:
            for sz in (-1, 1):
                b.quad_panel(cx, Y_PLAZA + 4.44, cz + sz * (d_z * 0.5 + 0.84), min(6.2, w_x * 0.65), 0.62, "+Z" if sz > 0 else "-Z", "mat_sq_security_sign")
        else:
            for sx in (-1, 1):
                b.quad_panel(cx + sx * (w_x * 0.5 + 0.94), Y_PLAZA + 4.44, cz, min(6.2, d_z * 0.65), 0.62, "+X" if sx > 0 else "-X", "mat_sq_security_sign")
        # Twin security inspection scanner cabins with smoked glass windows
        for side in (-1, 1):
            if face_z:
                bx, bz, bw, bd = cx + side * (w_x * 0.28), cz, w_x * 0.26, d_z * 0.56
            else:
                bx, bz, bw, bd = cx, cz + side * (d_z * 0.28), w_x * 0.56, d_z * 0.26
            b.box(bx, Y_PLAZA + 0.14, bz, bw, 3.05, bd, "mat_sq_security_wall", ao_bot=0.82, ao_top=0.98)
            b.box(bx, Y_PLAZA + 1.15, bz, bw + 0.08, 1.45, bd + 0.08, "mat_sq_glass_dark")
        # Serpentine queuing barrier rails outside the checkpoint
        q_lanes = 4
        if face_z:
            qz0 = cz + d_z * 0.5 + 2.2
            for ln in range(q_lanes + 1):
                qz = qz0 + ln * 1.9
                b.box(cx, Y_PLAZA + 0.92, qz, w_x * 0.86, 0.08, 0.08, "mat_sq_steel")
                for px_i in range(-3, 4):
                    b.cyl(cx + px_i * (w_x * 0.14), Y_PLAZA, qz, 0.06, 0.05, 0.96, "mat_sq_steel", segs=6)
        else:
            qx0 = cx + (d_z * 0.0 + (w_x * 0.5 + 2.2) * (1 if cx < 0 else -1))
            step_x = 1.9 * (1 if cx < 0 else -1)
            for ln in range(q_lanes + 1):
                qx = qx0 + ln * step_x
                b.box(qx, Y_PLAZA + 0.92, cz, 0.08, 0.08, d_z * 0.86, "mat_sq_steel")
                for pz_i in range(-3, 4):
                    b.cyl(qx, Y_PLAZA, cz + pz_i * (d_z * 0.14), 0.06, 0.05, 0.96, "mat_sq_steel", segs=6)

    def add_subway_underpass(cx: float, cz: float, along_x: bool = True) -> None:
        """Real 3D Beijing Subway / Pedestrian Underpass sunken stairway with cherry-red granite walls, glass canopy & subway badge."""
        w, d = (18.0, 7.6) if along_x else (7.6, 18.0)
        # The separate apron mesh already contains the opening and stairs.
        # Authentic Chang'an Ave cherry-red/warm granite surround parapet walls (3 sides closed, 1 entry throat open)
        if along_x:
            for sz in (-1, 1):
                b.box(cx, Y_PLAZA, cz + sz * (d * 0.5 - 0.30), w, 1.35, 0.60, "mat_sq_subway_wall", ao_bot=0.82, skip_bottom=True)
                b.box(cx, Y_PLAZA + 1.35, cz + sz * (d * 0.5 - 0.30), w + 0.16, 0.16, 0.72, "mat_sq_hanbaiyu")
            b.box(cx + w * 0.5 - 0.32, Y_PLAZA, cz, 0.64, 1.35, d, "mat_sq_subway_wall", ao_bot=0.82, skip_bottom=True)
            b.box(cx + w * 0.5 - 0.32, Y_PLAZA + 1.35, cz, 0.76, 0.16, d + 0.16, "mat_sq_hanbaiyu")
            # Steel & smoked-glass rain canopy covering the descending stair well
            for sx in (-0.25, 0.12, 0.45):
                for sz in (-1, 1):
                    b.box(cx + sx * w, Y_PLAZA + 1.45, cz + sz * (d * 0.5 - 0.30), 0.22, 2.35, 0.22, "mat_sq_steel")
            b.box(cx + w * 0.10, Y_PLAZA + 3.80, cz, w * 0.80, 0.26, d + 0.6, "mat_sq_security_roof")
            b.box(cx + w * 0.10, Y_PLAZA + 3.92, cz, w * 0.72, 0.10, d - 0.4, "mat_sq_glass_dark")
            # Iconic Beijing Subway blue entrance fascia over entry throat
            b.box(cx - w * 0.30, Y_PLAZA + 3.25, cz, 0.38, 0.92, d + 0.4, "mat_sq_subway_blue")
            b.quad_panel(cx - w * 0.30 - 0.22, Y_PLAZA + 3.70, cz, d - 0.4, 0.85, "-X", "mat_sq_walk_sign" if abs(cx)<100 else "mat_sq_subway_sign")
        else:
            for sx in (-1, 1):
                b.box(cx + sx * (w * 0.5 - 0.30), Y_PLAZA, cz, 0.60, 1.35, d, "mat_sq_subway_wall", ao_bot=0.82, skip_bottom=True)
                b.box(cx + sx * (w * 0.5 - 0.30), Y_PLAZA + 1.35, cz, 0.72, 0.16, d + 0.16, "mat_sq_hanbaiyu")
            b.box(cx, Y_PLAZA, cz + d * 0.5 - 0.32, w, 1.35, 0.64, "mat_sq_subway_wall", ao_bot=0.82, skip_bottom=True)
            b.box(cx, Y_PLAZA + 1.35, cz + d * 0.5 - 0.32, w + 0.16, 0.16, 0.76, "mat_sq_hanbaiyu")
            for sz in (-0.25, 0.12, 0.45):
                for sx in (-1, 1):
                    b.box(cx + sx * (w * 0.5 - 0.30), Y_PLAZA + 1.45, cz + sz * d, 0.22, 2.35, 0.22, "mat_sq_steel")
            b.box(cx, Y_PLAZA + 3.80, cz + d * 0.10, w + 0.6, 0.26, d * 0.80, "mat_sq_security_roof")
            b.box(cx, Y_PLAZA + 3.92, cz + d * 0.10, w - 0.4, 0.10, d * 0.72, "mat_sq_glass_dark")
            b.box(cx, Y_PLAZA + 3.25, cz - d * 0.30, w + 0.4, 0.92, 0.38, "mat_sq_subway_blue")
            b.quad_panel(cx, Y_PLAZA + 3.70, cz - d * 0.30 - 0.22, w - 0.4, 0.85, "-Z", "mat_sq_subway_sign")

    # 6 Authentic Tiananmen Square Security Checkpoints (North Chang'an, East/West Side Roads, South Qianmen!)
    for s in (-1, 1):
        add_security_checkpoint(s * 144.0, 1196.0, 26.0, 8.5, face_z=True)       # North plaza Chang'an Ave security gates
        add_security_checkpoint(s * 166.0, 1656.0, 9.0, 24.0, face_z=False)      # East/West flank mid-south security gates
        add_security_checkpoint(s * 124.0, 1872.0, 26.0, 8.5, face_z=True)       # Qianmen East & West south security gates
    # 6 Authentic Subway & Pedestrian Underpass Entrances (Tiananmen East/West on Chang'an Ave + Qianmen Station!)
    for s in (-1, 1):
        add_subway_underpass(s * 96.0, 1192.0, along_x=True)                     # Chang'an Ave south-side plaza underpasses
        pass                    # Subway Line 1 Tiananmen West & East exits
        add_subway_underpass(s * 148.0, 1936.0, along_x=True)                    # Subway Line 2/8 Qianmen Station E/W exits
    b.flush("SQ_Security_And_Transit")

    # --- 5C. Eliminate Blank Concrete Wastelands South of Great Hall, South of National Museum & Flanking Zhengyangmen ---
    # 1. Great Hall South Park & Official Parking Precinct (X = -492..-254, Z = 1585..1876)
    # 2. National Museum South Park, Coach Bays & Dongjiaominxiang Greenbelt (X = +254..+492, Z = 1585..1876)
    for s in (-1, 1):
        # Twin large landscaped wooded parks flanking the southern aprons
        for lz, ld in [(1662.0, 116.0), (1806.0, 112.0)]:
            px = s * 365.0
            b.box(px, Y_PLAZA, lz, 184.0, 0.24, ld, "mat_sq_plaza_curb", skip_bottom=True)
            b.box(px, Y_PLAZA + 0.22, lz, 180.0, 0.08, ld - 3.6, "mat_sq_lawn", skip_bottom=True)
            # Trimmed perimeter evergreen hedges framing the parks
            for ez in (-1, 1):
                b.box(px, Y_PLAZA + 0.28, lz + ez * (ld * 0.5 - 2.6), 174.0, 0.95, 1.5, "mat_sq_hedge", skip_bottom=True)
        # Neatly striped official/coach parking bays along inner plaza service drives (X = ±262, Z = 1620..1850)
        b.box(s * 260.0, Y_PLAZA + 0.02, 1734.0, 20.0, 0.05, 224.0, "mat_sq_asphalt", skip_bottom=True)
        for pz in range(1630, 1842, 10):
            b.box(s * 260.0, Y_PLAZA + 0.08, pz, 14.0, 0.02, 0.18, "mat_sq_lane_white", skip_bottom=True)
        # Low contextual Beijing urban courtyard walls/annex roofs along outer flanks (X = ±482)
        b.box(s * 484.0, Y_PLAZA, 1734.0, 32.0, 11.5, 240.0, "mat_sq_memorial_stone", ao_bot=0.82, ao_top=0.96, skip_bottom=True)
        b.box(s * 484.0, Y_PLAZA + 11.5, 1734.0, 33.2, 0.65, 241.0, "mat_sq_plaza_curb", skip_bottom=True)
        for kz in range(1628, 1846, 16):
            b.box(s * 467.8, Y_PLAZA + 2.4, kz, 0.35, 6.4, 8.2, "mat_sq_glass_dark")

    # 3. Flanking Zhengyangmen East & West Precincts (Z = 1932..2114)
    # West side: Qianmen West landscaped green park & walkways
    b.box(-175.0, Y_PLAZA, 2024.0, 186.0, 0.24, 152.0, "mat_sq_plaza_curb", skip_bottom=True)
    b.box(-175.0, Y_PLAZA + 0.22, 2024.0, 181.0, 0.08, 147.0, "mat_sq_lawn", skip_bottom=True)
    b.box(-175.0, Y_PLAZA + 0.28, 2024.0, 184.0, 0.06, 8.0, "mat_sq_plaza_granite", skip_bottom=True)
    b.box(-175.0, Y_PLAZA + 0.28, 2024.0, 8.0, 0.06, 150.0, "mat_sq_plaza_granite", skip_bottom=True)
    # East side: Pocket park + Historic Zhengyangmen East Railway Station (中国铁道博物馆正阳门馆, iconic red brick + clock tower!)
    b.box(185.0, Y_PLAZA, 2024.0, 186.0, 0.24, 152.0, "mat_sq_plaza_curb", skip_bottom=True)
    b.box(185.0, Y_PLAZA + 0.22, 2024.0, 181.0, 0.08, 147.0, "mat_sq_lawn", skip_bottom=True)
    # Old Zhengyangmen East Station historic red-brick building (at X = +168, Z = 2022)
    st_x, st_z = 168.0, 2022.0
    b.box(st_x, Y_PLAZA + 0.24, st_z, 76.0, 13.5, 42.0, "mat_sq_station_brick", ao_bot=0.82, ao_top=0.96, skip_bottom=True)
    b.box(st_x, Y_PLAZA + 0.24, st_z, 77.2, 1.8, 43.2, "mat_sq_monument_base", skip_bottom=True)
    b.box(st_x, Y_PLAZA + 13.7, st_z, 77.6, 0.75, 43.6, "mat_sq_hanbaiyu")
    b.taper_box(st_x, Y_PLAZA + 14.4, st_z, 76.6, 42.6, 66.0, 32.0, 4.2, "mat_sq_security_roof")
    # Iconic NW corner historic station clock tower
    b.box(st_x - 32.0, Y_PLAZA + 0.24, st_z - 16.0, 11.5, 22.0, 11.5, "mat_sq_station_brick", ao_bot=0.84, skip_bottom=True)
    b.box(st_x - 32.0, Y_PLAZA + 22.2, st_z - 16.0, 12.2, 0.85, 12.2, "mat_sq_hanbaiyu")
    b.taper_box(st_x - 32.0, Y_PLAZA + 23.0, st_z - 16.0, 11.6, 11.6, 1.2, 1.2, 6.8, "mat_sq_security_roof")
    # Arched windows along historic railway station north & west facades
    for kx in range(-3, 4):
        b.box(st_x + kx * 9.2, Y_PLAZA + 4.0, st_z - 21.1, 3.6, 6.2, 0.3, "mat_sq_glass_dark")
        b.box(st_x + kx * 9.2, Y_PLAZA + 10.2, st_z - 21.15, 4.0, 0.55, 0.4, "mat_sq_hanbaiyu")
    # Railway museum arches, recessed glazing, cornice returns and clock surround.
    for i in range(9):
        xx=135.4+i*8.12
        b.box(xx,.64,2000.78,1.02,13.29,.56,'mat_sq_station_brick')
        b.box(xx,13.35,2000.54,1.28,.48,1.11,'mat_sq_hanbaiyu')
        for k in [-1,1]:b.box(xx+4+k*.88,2.11,2000.7,.083,8.62,.19,'mat_sq_steel')
    for yy in (6.49,12.86,13.52):b.box(168,yy,2000.7,77.4,.168,.92,'mat_sq_hanbaiyu')
    for side in (-1,1):
        for i in range(9):
            access.slim(b,side*(65+3*access.sin(i)),1956+i*12,10+i%4,509+i)
        for k in [1984,2041]:
            craft.rail(b,side*59,.31,k,48,True)
    b.flush("SQ_South_Precinct_Parks")

    # --- 6. Signature Tiananmen Magnolia Streetlamps (玉兰花华灯) & High-Mast Floodlights & Avenue Trees ---
    lamp_coords: list[tuple[float, float]] = []
    # Along East & West Plaza edges (X = ±181) and Chang'an Ave south curb (Z = 1185)
    for s in (-1, 1):
        for z in range(1196, 1875, 56):
            lamp_coords.append((s * 181.0, z))
        # Along outer avenue curbs in front of Great Hall & National Museum (X = ±247)
        for z in (1216, 1280, 1344, 1460, 1524, 1588, 1680, 1760, 1840):
            lamp_coords.append((s * 247.0, z))
        # Flanking Monument & Memorial Hall ceremonial apron
        for z in (1446, 1566, 1656, 1846):
            lamp_coords.append((s * 66.0, z))
    for lx, lz in lamp_coords:
        b.magnolia_lamp(lx, Y_PLAZA, lz, h=14.8)

    # 4 tall high-mast floodlight towers seen in wiki_great_hall_1.jpg & wiki_memorial_2.jpg
    for s in (-1, 1):
        for mz in (1330.0, 1592.0):
            b.high_mast_lamp(s * 96.0, Y_PLAZA, mz, h=35.0)
    b.flush("SQ_Plaza_Lamps")

    # Avenue cedars & pines along East/West Square green strips (keeping Great Hall & Museum central entrances completely open!)
    seed = 101
    for s in (-1, 1):
        for z in range(1196, 1875, 16):
            # Keep wide unobstructed sightline to Great Hall portico (Z=1345..1459) and National Museum portico (Z=1342..1462)
            if 1338 <= z <= 1466:
                continue
            b.cedar_tree(s * 191.5, Y_PLAZA + 0.08, z, h=9.5 + (seed % 4) * 0.9, r=2.9, seed=seed)
            seed += 1
            b.cedar_tree(s * 239.0, Y_PLAZA + 0.08, z + 5.0, h=10.2 + (seed % 3) * 1.1, r=3.1, seed=seed)
            seed += 1
    # Cedar groups on the flanks, kept out of the steps, portals and lamp footprints.
    for side in (-1,1):
        for end in (-1,1):
            for j,(u,v,h,r) in enumerate([(257,70,15,4.36),(251,78,11,3.5),(260,83,13.6,3.3),
                                         (254,92,10.4,3.86),(258,105,13.2,3.6),(254,117,11.6,3.9)]):
                b.cedar_tree(side*u,Y_PLAZA,1402+end*v,h=h,r=r,seed=seed+j)
            seed+=7
    # Curated broad-canopy mature trees for South Great Hall Park, South National Museum Park & Qianmen Parks (budget-friendly!)
    for side in (-1, 1):
        for gx, gz in [
            (305, 1625), (385, 1632), (435, 1685), (320, 1702),
            (310, 1776), (392, 1785), (432, 1838), (332, 1842),
        ]:
            b.cedar_tree(side * gx, Y_PLAZA + 0.25, gz, h=13.0 + (seed % 4) * 1.2, r=4.8 + (seed % 3) * 0.5, seed=seed)
            seed += 1
    for tx, tz in [
        (-128, 1972), (-212, 1982), (-145, 2068), (-226, 2065),
        (118, 1970), (242, 1976), (122, 2076), (244, 2072),
    ]:
        b.cedar_tree(tx, Y_PLAZA + 0.25, tz, h=13.2 + (seed % 4) * 1.1, r=4.9, seed=seed)
        seed += 1
    b.flush("SQ_Avenue_Trees")


def build_flagpole(b: SquareBuilder) -> None:
    """Tiananmen Square National Flagpole at Z = 1213.0 (30.0m pole + dual Hanbaiyu marble terrace)."""
    cz = 1213.0
    y0 = Y_PLAZA
    # Outer white Hanbaiyu stepped octagonal/square plaza base (22m x 22m)
    b.box(0.0, y0, cz, 23.0, 0.38, 23.0, "mat_sq_hanbaiyu", ao_bot=0.84, ao_top=1.0, skip_bottom=True)
    b.box(0.0, y0 + 0.38, cz, 21.4, 0.36, 21.4, "mat_sq_hanbaiyu", ao_bot=0.88, ao_top=1.0, skip_bottom=True)
    # Inner raised pedestal (13.6m x 13.6m, +0.62m)
    b.box(0.0, y0 + 0.74, cz, 14.0, 0.62, 14.0, "mat_sq_hanbaiyu", ao_bot=0.88, ao_top=1.0, skip_bottom=True)
    # 4 cardinal mini stairs into inner terrace
    for d, (sx, sz, w, run) in [
        ("-Z", (0.0, cz + 7.9, 3.2, 1.8)),
        ("+Z", (0.0, cz - 7.9, 3.2, 1.8)),
        ("-X", (7.9, cz, 3.2, 1.8)),
        ("+X", (-7.9, cz, 3.2, 1.8)),
    ]:
        b.stairs(sx, y0 + 0.74, sz, w, run, 0.62, 4, d, "mat_sq_hanbaiyu")

    # Outer Hanbaiyu balustrade ring with 4 cardinal openings (width 3.6m)
    r_out = 10.4
    y_out = y0 + 0.74
    for s in (-1, 1):
        b.balustrade((-r_out, y_out, cz + s * r_out), (-2.0, y_out, cz + s * r_out), h=1.05, spacing=2.1)
        b.balustrade((2.0, y_out, cz + s * r_out), (r_out, y_out, cz + s * r_out), h=1.05, spacing=2.1)
        b.balustrade((s * r_out, y_out, cz - r_out), (s * r_out, y_out, cz - 2.0), h=1.05, spacing=2.1)
        b.balustrade((s * r_out, y_out, cz + 2.0), (s * r_out, y_out, cz + r_out), h=1.05, spacing=2.1)

    # Inner Hanbaiyu balustrade ring (6.6m radius)
    r_in = 6.6
    y_in = y0 + 1.36
    for s in (-1, 1):
        b.balustrade((-r_in, y_in, cz + s * r_in), (-1.8, y_in, cz + s * r_in), h=1.05, spacing=1.6)
        b.balustrade((1.8, y_in, cz + s * r_in), (r_in, y_in, cz + s * r_in), h=1.05, spacing=1.6)
        b.balustrade((s * r_in, y_in, cz - r_in), (s * r_in, y_in, cz - 1.8), h=1.05, spacing=1.6)
        b.balustrade((s * r_in, y_in, cz + 1.8), (s * r_in, y_in, cz + r_in), h=1.05, spacing=1.6)

    # 56 iconic golden-topped white guard bollards surrounding the flagpole perimeter
    r_bol = 13.8
    for i in range(14):
        t = -r_bol + (2.0 * r_bol) * (i / 14.0)
        for px, pz in [(t, cz - r_bol), (r_bol, cz + t), (-t, cz + r_bol), (-r_bol, cz - t)]:
            if abs(px) < 2.2 or abs(pz - cz) < 2.2:
                continue
            b.cyl(px, y0, pz, 0.14, 0.11, 1.05, "mat_sq_hanbaiyu", segs=8)
            b.sphere(px, y0 + 1.12, pz, 0.11, "mat_sq_gold_metal", rings=4, segs=6)

    # Central carved Hanbaiyu octagonal plinth + 30.0m tapered stainless steel flagpole
    b.cyl(0.0, y_in, cz, 2.0, 1.65, 0.85, "mat_sq_hanbaiyu", segs=8)
    b.cyl(0.0, y_in + 0.85, cz, 1.15, 0.72, 0.55, "mat_sq_bronze_trim", segs=12)
    # 31.1m effective pole height connecting seamlessly to Astra's waving flag & gold finial at Y=31.19..31.56 in tc_wind.js!
    pole_bot = y_in + 1.40
    pole_top = 31.38
    b.cyl(0.0, pole_bot, cz, 0.24, 0.11, pole_top - pole_bot, "mat_sq_steel", segs=16, ao_bot=0.90)

    b.add_socket(
        "socket_sq_main_flag",
        0.0,
        pole_top - 1.8,
        cz,
        rot_y_deg=0.0,
        size_xyz=(5.0, 3.3, 0.2),
        note="Main 5.0m x 3.3m Five-Star Red Flag attachment on 30m flagpole",
    )
    b.flush("SQ_Flagpole_Terrace")


def build_monument(b: SquareBuilder) -> None:
    """Monument to the People's Heroes (人民英雄纪念碑) at Z = 1506.0, exact height 37.94m.

    Referenced directly from cat_monument_1.jpg & 04_monument_base_1.jpg:
      - Lower Haitang-shaped terrace: 50.44m (X) x 61.54m (Z), h = 2.0m
      - Upper terrace: 34.0m (X) x 41.0m (Z), h = 1.8m (top at +3.80m)
      - Both terraces ringed with hollow white Hanbaiyu marble balustrades & 4 cardinal stair flights
      - Lower Sumeru pedestal (大须弥座): 16.8m (X) x 14.2m (Z), +3.80 -> +7.60m, carrying 10 white marble bas-relief sockets
      - Upper small Sumeru pedestal (小须弥座): 11.4m (X) x 9.0m (Z), +7.60 -> +10.20m
      - Slightly tapered Qingdao granite shaft (碑身): +10.20 -> +32.80m (with 14.7m x 2.9m flush inscription monolith)
      - Corbelled lotus cornice + Chinese hipped stone roof cap (庑殿顶碑帽): +32.80 -> +37.94m!
    """
    cz = 1506.0
    y0 = Y_PLAZA

    # --- 1. Lower Haitang-Shaped Granite Platform (50.44m x 61.54m, h = 2.00m) ---
    # Haitang (begonia) shape = main rectangle + slightly recessed corner indents
    h1 = 2.00
    b.box(0.0, y0, cz, 50.44, h1, 49.0, "mat_sq_monument_base", ao_bot=0.80, ao_top=0.96, skip_bottom=True)
    for side in (-1,1):
        b.box(0.0,y0,cz+side*27.635,38.4,h1,6.27, "mat_sq_monument_base", ao_bot=0.80, ao_top=0.96, skip_bottom=True)
    # White Hanbaiyu top coping slab on lower terrace
    b.box(0.0, y0 + h1 - 0.14, cz, 50.84, 0.18, 49.4, "mat_sq_hanbaiyu", skip_bottom=True)
    for side in (-1,1):
        b.box(0.0,y0+h1-.14,cz+side*27.835,38.8,.18,6.27, "mat_sq_hanbaiyu", skip_bottom=True)

    # --- 2. Upper Platform (32.4m x 39.2m, +2.00 -> +3.80m) ---
    y1 = y0 + h1
    h2 = 1.80
    b.box(0.0, y1, cz, 32.4, h2, 39.2, "mat_sq_monument_base", ao_bot=0.84, ao_top=0.98, skip_bottom=True)
    b.box(0.0, y1 + h2 - 0.14, cz, 32.8, 0.18, 39.6, "mat_sq_hanbaiyu", skip_bottom=True)

    # --- 3. Four Cardinal Grand Stair Flights (North ceremonial flight is widest!) ---
    # North flight (from Z = cz - 30.77 -> cz - 19.6, rising +Z toward monument!)
    # Lower north flight (plaza -> terrace 1, Z = cz - 35.6 -> cz - 30.77)
    b.stairs(0.0, y0, cz - 33.2, 13.6, 4.9, h1, 10, "+Z", "mat_sq_monument_granite")
    # Upper north flight (terrace 1 -> terrace 2, Z = cz - 24.4 -> cz - 19.6)
    b.stairs(0.0, y1, cz - 22.0, 12.2, 4.8, h2, 9, "+Z", "mat_sq_monument_granite")
    for s in (-1, 1):
        b.balustrade((s * 7.0, y0, cz - 35.6), (s * 7.0, y1, cz - 30.7), h=1.1, spacing=2.0)
        b.balustrade((s * 6.3, y1, cz - 24.4), (s * 6.3, y1 + h2, cz - 19.6), h=1.1, spacing=2.0)

    # South flight (rising -Z toward monument)
    b.stairs(0.0, y0, cz + 33.0, 10.6, 4.6, h1, 10, "-Z", "mat_sq_monument_granite")
    b.stairs(0.0, y1, cz + 21.9, 9.6, 4.6, h2, 9, "-Z", "mat_sq_monument_granite")
    for s in (-1, 1):
        b.balustrade((s * 5.5, y0, cz + 35.3), (s * 5.5, y1, cz + 30.7), h=1.1, spacing=2.0)
        b.balustrade((s * 5.0, y1, cz + 24.2), (s * 5.0, y1 + h2, cz + 19.6), h=1.1, spacing=2.0)

    # East & West flights (rising toward X = 0)
    for s in (-1, 1):
        dir_x = "-X" if s > 0 else "+X"
        b.stairs(s * 27.5, y0, cz, 9.4, 4.6, h1, 10, dir_x, "mat_sq_monument_granite")
        b.stairs(s * 18.5, y1, cz, 8.6, 4.6, h2, 9, dir_x, "mat_sq_monument_granite")
        for dz_s in (-1, 1):
            b.balustrade((s * 29.8, y0, cz + dz_s * 4.9), (s * 25.2, y1, cz + dz_s * 4.9), h=1.1, spacing=2.0)
            b.balustrade((s * 20.8, y1, cz + dz_s * 4.5), (s * 16.2, y1 + h2, cz + dz_s * 4.5), h=1.1, spacing=2.0)

    # --- 4. Double Perimeter Rings of White Hanbaiyu Hollow Balustrades ---
    # Lower Haitang perimeter at y1
    for s in (-1, 1):
        # North & South outer spans (Z = cz ± 30.4)
        gap_ns = 7.0 if s < 0 else 5.5
        b.balustrade((-18.9, y1, cz + s * 30.4), (-gap_ns, y1, cz + s * 30.4), h=1.15, spacing=2.1)
        b.balustrade((gap_ns, y1, cz + s * 30.4), (18.9, y1, cz + s * 30.4), h=1.15, spacing=2.1)
        # Corner Haitang step-outs
        for sx in (-1, 1):
            b.balustrade((sx * 18.9, y1, cz + s * 30.4), (sx * 18.9, y1, cz + s * 24.2), h=1.15, spacing=2.0)
            b.balustrade((sx * 18.9, y1, cz + s * 24.2), (sx * 24.9, y1, cz + s * 24.2), h=1.15, spacing=2.0)
        # East & West outer spans (X = ±24.9)
        b.balustrade((s * 24.9, y1, cz - 24.2), (s * 24.9, y1, cz - 4.9), h=1.15, spacing=2.1)
        b.balustrade((s * 24.9, y1, cz + 4.9), (s * 24.9, y1, cz + 24.2), h=1.15, spacing=2.1)

    # Upper terrace perimeter at y2 = y1 + h2
    y2 = y1 + h2
    for s in (-1, 1):
        gap_ns2 = 6.3 if s < 0 else 5.0
        b.balustrade((-15.9, y2, cz + s * 19.3), (-gap_ns2, y2, cz + s * 19.3), h=1.15, spacing=2.0)
        b.balustrade((gap_ns2, y2, cz + s * 19.3), (15.9, y2, cz + s * 19.3), h=1.15, spacing=2.0)
        b.balustrade((s * 15.9, y2, cz - 19.3), (s * 15.9, y2, cz - 4.5), h=1.15, spacing=2.0)
        b.balustrade((s * 15.9, y2, cz + 4.5), (s * 15.9, y2, cz + 19.3), h=1.15, spacing=2.0)

    # --- 5. Lower Grand Sumeru Pedestal (大须弥座, +3.80 -> +7.85m, carrying 10 Hanbaiyu relief panels!) ---
    # Molded base plinth
    b.box(0.0, y2, cz, 18.2, 0.55, 15.4, "mat_sq_monument_base", ao_bot=0.82, ao_top=0.95, skip_bottom=True)
    b.taper_box(0.0, y2 + 0.55, cz, 17.6, 14.8, 16.8, 14.0, 0.45, "mat_sq_monument_base", ao_bot=0.88, ao_top=0.96)
    # Main relief drum (+4.80 -> +7.20m, height 2.40m)
    y_rel = y2 + 1.00
    h_rel = 2.40
    b.box(0.0, y_rel, cz, 16.6, h_rel, 13.8, "mat_sq_monument_base", ao_bot=0.88, ao_top=0.96)
    # Upper overhanging lotus-cornice cap of lower pedestal
    b.taper_box(0.0, y_rel + h_rel, cz, 16.8, 14.0, 17.8, 15.0, 0.48, "mat_sq_monument_base", ao_bot=0.90, ao_top=1.0)
    b.box(0.0, y_rel + h_rel + 0.48, cz, 17.8, 0.34, 15.0, "mat_sq_monument_granite", ao_bot=0.92, ao_top=1.0)

    # 10 Exact Recessed White Hanbaiyu Relief Panel Frames & Sockets (matching real layout:
    # North=3 [1 wide center + 2 side], South=3 [1 wide center + 2 side], East=2, West=2)
    cy_rel = y_rel + h_rel * 0.5
    # North (-Z) & South (+Z) faces: 1 central wide relief (6.4m x 2.0m) + 2 flanking reliefs (3.4m x 2.0m)
    for face_tag, s_z, rot_deg in [("n", -1, 180.0), ("s", 1, 0.0)]:
        zf = cz + s_z * 6.92
        panels = [
            (f"{face_tag}1_left",  -5.5 * (-s_z), 3.4),
            (f"{face_tag}2_center", 0.0,          6.4),
            (f"{face_tag}3_right",  5.5 * (-s_z), 3.4),
        ]
        for pid, px, pw in panels:
            # Dark stone border frame + inset white sculpted Hanbaiyu relief slab + crisp 0..1 mapped carved relief face
            b.box(px, cy_rel - 1.06, zf, pw + 0.24, 2.12, 0.16, "mat_sq_monument_granite", ao_bot=0.86, ao_top=0.96)
            b.box(px, cy_rel - 0.96, zf + s_z * 0.06, pw, 1.92, 0.14, "mat_sq_hanbaiyu", ao_bot=0.92, ao_top=1.0)
            south.relief(b,pid,px,cy_rel,zf+s_z*.145,pw-.04,1.88,0,s_z)
            b.add_socket(
                f"socket_sq_monument_relief_{pid}",
                px, cy_rel, zf + s_z * 0.14,
                rot_y_deg=rot_deg,
                size_xyz=(pw, 1.92, 0.22),
                note=f"Monument Hanbaiyu bas-relief panel {pid} ({pw}m x 1.92m)",
            )
    # East (+X) & West (-X) faces: 2 wide reliefs each (5.6m x 2.0m)
    for face_tag, s_x, rot_deg in [("e", 1, 90.0), ("w", -1, -90.0)]:
        xf = s_x * 8.32
        for idx, pz_off in enumerate((-3.2, 3.2), 1):
            pz = cz + pz_off
            b.box(xf, cy_rel - 1.06, pz, 0.16, 2.12, 5.84, "mat_sq_monument_granite", ao_bot=0.86, ao_top=0.96)
            b.box(xf + s_x * 0.06, cy_rel - 0.96, pz, 0.14, 1.92, 5.60, "mat_sq_hanbaiyu", ao_bot=0.92, ao_top=1.0)
            south.relief(b,f"{face_tag}{idx}",xf+s_x*.145,cy_rel,pz,5.56,1.88,s_x,0)
            b.add_socket(
                f"socket_sq_monument_relief_{face_tag}{idx}",
                xf + s_x * 0.14, cy_rel, pz,
                rot_y_deg=rot_deg,
                size_xyz=(5.60, 1.92, 0.22),
                note=f"Monument Hanbaiyu bas-relief panel {face_tag}{idx} (5.6m x 1.92m)",
            )

    # --- 6. Upper Small Sumeru Pedestal (小须弥座, +8.02 -> +11.15m) ---
    y3 = y_rel + h_rel + 0.82  # y0 + 8.02
    b.taper_box(0.0, y3, cz, 14.4, 11.4, 12.2, 9.2, 0.95, "mat_sq_monument_granite", ao_bot=0.86, ao_top=0.96)
    b.box(0.0, y3 + 0.95, cz, 10.6, 1.50, 7.6, "mat_sq_monument_granite", ao_bot=0.88, ao_top=0.98)
    # Carved decorative wreath relief bands on upper small pedestal
    for s_z in (-1, 1):
        b.box(0.0, y3 + 1.15, cz + s_z * 3.84, 8.6, 1.05, 0.14, "mat_sq_monument_base", ao_bot=0.90, ao_top=0.98)
    b.taper_box(0.0, y3 + 2.45, cz, 10.8, 7.8, 12.0, 8.8, 0.45, "mat_sq_monument_granite", ao_bot=0.90, ao_top=1.0)
    b.box(0.0, y3 + 2.90, cz, 12.0, 0.38, 8.8, "mat_sq_monument_granite", ao_bot=0.92, ao_top=1.0)

    # --- 7. Main Tapered Granite Monolith Shaft (碑身, +11.30 -> +32.80m, height 21.50m) ---
    y_shaft = y3 + 3.28  # y0 + 11.30
    h_shaft = 21.50
    # Real monument shaft is wider East-West (facing North toward Tiananmen) and slightly narrower North-South, subtly tapering!
    b.taper_box(
        0.0, y_shaft, cz,
        8.60, 5.40,   # base width X, depth Z
        7.40, 4.65,   # top width X, depth Z (subtle monumental entasis taper)
        h_shaft,
        "mat_sq_monument_granite",
        ao_bot=0.86,
        ao_top=1.0,
    )
    # Flush-mounted Monolith Inscription Panels following the exact shaft taper (+0.035m proud — seamless & zero gap!)
    mid_y = y_shaft + h_shaft * 0.49
    import sq_r16e as E
    for sg in (-1,1):E.epitaph(b,cz,sg,mid_y,y_shaft,h_shaft)
    # East & West side flush-carved star-and-wreath relief emblems near upper shaft (matching cat_monument_1.jpg!)
    import sq_r16d as d16
    d16.wreath(b,cz,y_shaft+h_shaft*.78)
    y_cap=y_shaft+h_shaft
    south.monument(b,cz,y3,y_cap)
    d16.monument_cap(b,cz,y_cap)
    b.flush("SQ_Monument_Peoples_Heroes")


def build_all() -> dict:
    reset_scene()
    b = SquareBuilder()
    build_plaza_ground(b)
    build_flagpole(b)
    build_monument(b)
    return b.export_glb("sq_plaza_monument")


if __name__ == "__main__":
    build_all()


