"""R16 Part 4 — National Museum of China (中国国家博物馆) 1:1 Parametric Architecture.

Surveyed 1:1 dimensions & real-photo references (wiki_nat_museum_1.jpg, 09_nat_museum_front_2.jpg):
  - Footprint: East-West 194.8m (X = +268.0 .. +462.8), North-South 319.6m (Z = 1242.2 .. 1561.8, center Z = 1402.0)
    * Strictly symmetrical with Great Hall of the People across the 500.0m wide Tiananmen Square!
  - Total height: 42.5m above plaza Y_PLAZA=0.30 (main portico parapet 34.8m, twin corner pylons 38.6m, wings 27.8m, gmp bronze grand roof 42.5m)
  - West Monumental Entrance Portico (facing Tiananmen Square -X at X = +268.0):
    * Broad 11-bay grey granite stairs X = +250.0 .. +268.0
    * Twin monumental white-grey granite Square Corner Pylons (南北两座方石塔楼) with stepped classical attics, subtle pyramidal caps & "中国国家博物馆 / NATIONAL MUSEUM OF CHINA" signage!
    * Exact 10 freestanding tall stepped square granite columns + 2 engaged pylon pilasters = 11 bays!
    * Upper horizontal cross-transom beams + 11 square carved stone medallions below the cornice
    * Authentic deep recessed entrance foyer (bays 2-10 full-height dark glass curtain wall with stone mullions; bays 1 & 11 open into recessed courtyards!)
    * Olive-green coffered glazed soffit frieze + golden-yellow glazed ceramic tile cornice + pale stone parapet + rooftop flagpoles
    * Modular Red-Flag & Golden-Star Roof Crest (SQ_Museum_Roof_Crest / socket_sq_museum_crest)
  - Symmetrical North & South 1959 Historic Wings: exact 12 tall vertical dark blue-grey glass windows per wing + golden-yellow glazed roof trim + solid stone end-piers
  - 2011 gmp East Expansion Hall: deep cantilevered dark-bronze louvred grand roof rising behind the historic facade to exact 42.5m!
"""
from __future__ import annotations

import math
import sq_craft as craft
from sq_core import SquareBuilder, Y_PLAZA, reset_scene


def add_museum_yellow_cornice(
    b: SquareBuilder,
    cx: float,
    y_bot: float,
    cz: float,
    wx: float,
    dz: float,
    overhang: float = 2.0,
) -> None:
    """National Museum olive-green coffered glazed soffit frieze + golden-yellow glazed ceramic cornice."""
    # Deep olive-green/brown glazed frieze with subtle coffer rhythm
    b.box(cx, y_bot, cz, wx + overhang * 0.4, 1.55, dz + overhang * 0.4, "mat_sq_nm_frieze", ao_bot=0.72, ao_top=0.92)
    craft.glazed_face(b,cx-wx/2-.875*overhang,y_bot+1.55,cz,dz+.48*overhang,
                      .60*overhang,1.45,-1,zone='museum')
    # Overhanging golden-yellow glazed ceramic tile cornice
    b.taper_box(
        cx, y_bot + 1.55, cz,
        wx + overhang * 1.75, dz + overhang * 1.75,
        wx + overhang * 0.55, dz + overhang * 0.55,
        1.45,
        "mat_sq_gh_glaze_yellow",
        ao_bot=0.86, ao_top=1.0,
    )


def build_national_museum(b: SquareBuilder) -> None:
    """Build 1:1 National Museum of China (194.8m x 319.6m x 42.5m) centered at X = +365.4, Z = 1402.0."""
    cz = 1402.0
    x_front = 268.0    # West main portico colonnade face (exact mirror of Great Hall at -268.0!)
    x_back = 462.8     # East rear wall (194.8m E-W depth)
    y0 = Y_PLAZA

    # --- 1. 4.2m Granite Plinth & Broad 11-Bay Ceremonial Staircase ---
    plinth_h = 4.2
    # Grand stairs ascending +X from X = +250.0 to X = +268.0 (18m run, 102m wide matching wiki_nat_museum_1.jpg!)
    for n in range(2):
        x0=250+n*10.5
        b.stairs(x0+3.75,y0+n*plinth_h/2,cz,84,7.5,plinth_h/2,13,'+X','mat_sq_d_curb')
        craft.steps(b,1,y0+n*plinth_h/2,cz,84.,plinth_h/2,13,x0,7.5)
    b.box(259,y0,cz,3.01,plinth_h/2,88.14,'mat_sq_d_curb')
    for s in [-1,1]:
        b.box(262.4,y0,cz+s*49.65,11.2,plinth_h,11.2,'mat_sq_nm_stone')
        b.box(262.28,y0+plinth_h-.19,cz+s*49.65,11.44,.22,11.44,craft.PALE)
        b.box(250.28,y0,cz+s*43.04,.96,.51,2.11,craft.PALE)
        # Signature museum square pedestal magnolia lamps flanking stairs
        b.magnolia_lamp(255.0, y0, cz + s * 61.0, h=14.6)

    # Full-building base plinth (X = +268 .. +462.8, Z = 1242.2 .. 1561.8)
    b.box(365.4, y0, cz, 194.8, plinth_h, 319.6, "mat_sq_monument_base", ao_bot=0.82, ao_top=0.95, skip_bottom=True)
    y_deck = y0 + plinth_h

    # --- 2. Twin Monumental Square Corner Pylons (南北两座白石方塔楼, rising to 38.6m!) ---
    # Positioned symmetrically at Z = cz ± 63.0 (each 16.5m wide along Z x 22.0m deep along X!)
    pylon_z_off = 63.0
    pylon_w_z = 16.6
    pylon_d_x = 22.0
    pylon_h = 31.2  # y_deck (4.2) + 31.2 = 35.4m + stepped crown 3.2m = 38.6m exact!
    for s in (-1, 1):
        pz = cz + s * pylon_z_off
        craft.tower(b,277.4,y_deck,pz)
        # Main rusticated stone tower shaft (protruding 2.0m proudly forward of the main colonnade!)
        b.box(x_front + pylon_d_x * 0.5 - 1.6, y_deck, pz, pylon_d_x, pylon_h, pylon_w_z, "mat_sq_nm_stone", ao_bot=0.84, ao_top=0.98)
        # Subtle corner pilasters framing each pylon
        for sz_c in (-1, 1):
            b.box(x_front - 1.75, y_deck, pz + sz_c * (pylon_w_z * 0.5 - 1.1), 0.45, pylon_h, 2.2, "mat_sq_nm_col", ao_bot=0.86, ao_top=0.98)
        # Crisp "中国国家博物馆 / NATIONAL MUSEUM OF CHINA" inscription plaque on West face (-X, seen vividly in wiki_nat_museum_1.jpg!)
        b.quad_panel(x_front-1.85,y_deck+22.11,pz,10.5,2.04,"-X","mat_sq_nm_sign")
        # Upper carved relief band on pylon
        b.box(x_front - 1.72,y_deck + 26.2,pz,.24,2.74,11.2,craft.PALE,ao_bot=.90)
        # Stepped classical white-granite attic crown + low pyramidal cap (y_deck + 31.2 -> +34.4m => total 38.6m)
        y_pc = y_deck + pylon_h
        b.box(x_front + pylon_d_x * 0.5 - 1.6, y_pc, pz, pylon_d_x + 1.4, 0.85, pylon_w_z + 1.4, "mat_sq_nm_col")
        b.box(x_front + pylon_d_x * 0.5 - 1.6, y_pc + 0.85, pz, pylon_d_x - 1.2, 1.45, pylon_w_z - 1.2, "mat_sq_nm_stone")
        b.taper_box(
            x_front + pylon_d_x * 0.5 - 1.6, y_pc + 2.30, pz,
            pylon_d_x - 2.0, pylon_w_z - 2.0,
            pylon_d_x - 9.0, pylon_w_z - 7.0,
            0.90, "mat_sq_nm_col", ao_bot=0.90, ao_top=1.0,
        )

    # --- 3. Exact 10 Freestanding Tall Stepped Square Granite Columns + 2 Engaged Pilasters = 11 Bays! ---
    # Clear span between inner faces of the two corner pylons: Z = cz - 54.7 .. cz + 54.7 (109.4m / 11 bays = 9.945m per bay!)
    span_in = 109.4
    bay_w = span_in / 11.0
    col_h = 24.4
    # 12 column centers: i = 0 (engaged on north pylon), i = 1..10 (10 freestanding square pillars!), i = 11 (engaged on south pylon)
    for i in range(12):
        zc = cz - span_in * 0.5 + i * bay_w
        # Square stepped plinth + tall fluted square granite column + carved geometric capital
        b.box(x_front+.6,y_deck,zc,2.048,1.45,2.048,craft.PALE)
        # Main crisp square white-grey pillar shaft
        b.box(x_front + 0.6, y_deck + 1.45, zc, 1.95, col_h - 2.65, 1.95, "mat_sq_nm_col", ao_bot=0.86, ao_top=0.98)
        # Stepped square capital
        b.box(x_front + 0.6, y_deck + col_h - 1.20, zc, 2.45, 1.20, 2.45, "mat_sq_nm_col", ao_bot=0.90, ao_top=1.0)

    # Upper Horizontal Cross-Transom Beams & 11 Carved Square Relief Medallions (wiki_nat_museum_1.jpg!)
    b.box(x_front + 0.8, y_deck + col_h - 4.4, cz, 1.6, 0.72, span_in, "mat_sq_nm_col", ao_bot=0.84, ao_top=0.96)
    craft.museum_detail(b,x_front,y_deck,cz,span_in,bay_w)

    # --- 4. Authentic Deep Recessed Shaded Atrium Lobby (Bays 2-10 glass; Bays 1 & 11 open courtyard portals!) ---
    # Main entrance glass curtain wall recessed 13.5m behind front square columns (X = x_front + 14.0)!
    x_foyer = x_front + 14.0
    # Inner foyer volume spanning bays 2..10 (Z = cz - 44.7 .. cz + 44.7 -> 89.4m wide, leaving bays 1 & 11 open!)
    b.box(x_foyer + 18.0, y_deck, cz, 36.0, col_h + 4.8, 89.4, "mat_sq_nm_stone", ao_bot=0.72, ao_top=0.90)
    # Full-height dark smoked architectural glass facade + vertical granite lobby piers + ground-level bronze entrance vestibules across bays 2..10
    for i in range(1, 10):
        zm = cz - span_in * 0.5 + (i + 0.5) * bay_w
        if i in (2,8):
            b.box(x_foyer-.2,y_deck,zm,.64,col_h-2.45,bay_w-.21,'mat_sq_nm_stone')
            for dy in (6.4,17.4,21.33):
                b.box(x_foyer-.5,y_deck+dy,zm,.33,.62,bay_w,craft.PALE)
            continue
        b.box(x_foyer - 0.15, y_deck + 0.2, zm, 0.35, col_h - 2.6, bay_w - 1.6, "mat_sq_glass_dark", ao_bot=0.68, ao_top=0.90)
        craft.sash(b,x_foyer-.326,y_deck+.2,zm,bay_w-1.6,col_h-2.6,5,13,-1)
        craft.frame(b,x_foyer-.21,y_deck+.1,zm,bay_w-1,22.1,.86,.21,craft.PALE)
        import sq_r16e as E
        E.entrance(E.Quarter(b,zm,2),-x_foyer+.53,y_deck,0,bay_w-2.12,4.48,'museum')
        for dy in (6.33,12.42,18.93):
            b.box(x_foyer-.65,y_deck+dy,zm,.364,.312,bay_w-.61,craft.PALE)
    # Return galleries inside the two open side portals.
    for side in (-1,1):
        for j in range(4):
            b.box(281+j*7,y_deck,cz+side*53.33,1.4,21.5,1.5,craft.PALE)
        b.box(291,25.72,cz+side*53.02,31,1.38,4.3,craft.PALE)
    # Shaded coffered portico ceiling connecting front colonnade to recessed foyer
    for dy in (5.05,12.5,19.3):
        b.box(281.26,y_deck+dy,cz,.42,.305,89.4,craft.PALE)
    b.box(277.86,y_deck+19.83,cz,1.94,.71,span_in,craft.PALE)
    b.box(277.8,y_deck+20.57,cz,2.03,.22,span_in,craft.PALE)
    for j in range(11):
        z=cz+(j-5)*bay_w
        b.box(268.31,y_deck+20.49,z,.72,.135,bay_w,craft.PALE)
        b.box(268.39,y_deck+23.12,z,.86,.113,bay_w,craft.PALE)
    b.box(x_front + 7.4, y_deck + col_h - 0.3, cz, 14.5, 1.2, span_in + 1.0, "mat_sq_nm_stone", ao_bot=0.62, ao_top=0.82)

    # --- 5. Central Portico Olive-Green Coffered Frieze, Golden-Yellow Cornice & Parapet (total height 34.8m) ---
    y_ent = y_deck + col_h  # y0 + 28.6
    add_museum_yellow_cornice(b, x_front + 14.0, y_ent, cz, 28.0, span_in + 1.6, overhang=1.9)
    # Pale stone parapet wall above yellow glazed cornice (y_ent + 3.0 -> y_ent + 6.2 => total 34.8m)
    y_par = y_ent + 3.0
    b.box(x_front + 14.0, y_par, cz, 27.6, 3.2, span_in + 0.8, "mat_sq_nm_stone", ao_bot=0.88, ao_top=1.0)
    b.box(x_front + 14.0, y_par + 3.1, cz, 28.2, 0.35, span_in + 1.4, "mat_sq_nm_col")
    for i in range(-5,6):
        b.box(x_front+.08,y_par+.11,cz+i*bay_w,.48,2.83,1.7,craft.PALE)
        craft.rosette(b,x_front-.18,y_par+1.6,cz+i*bay_w,.59,-1,craft.PALE)
    # 11 White Rooftop Flagpoles lining the central parapet (matching wiki_nat_museum_1.jpg)
    for i in range(11):
        fz = cz - 49.0 + 98.0 * (i / 10.0)
        fh = 12.2 if i == 5 else 8.6
        b.cyl(x_front + 1.5, y_par + 3.45, fz, 0.10, 0.06, fh, "mat_sq_steel", segs=6)

    # --- 6. Symmetrical North & South 1959 Historic Wings (Exact 12 Tall Vertical Windows per Wing!) ---
    # Z = cz - 159.8 .. cz - 71.3 (North wing, 88.5m) & cz + 71.3 .. cz + 159.8 (South wing, 88.5m)
    wing_h = 20.6  # y_deck (4.2) + 20.6 + cornice (3.0) = 27.8m total!
    for s in (-1, 1):
        wz_mid = cz + s * 115.55
        wing_len = 88.5
        # Historic wing facade & return block
        b.box(x_front + 24.0, y_deck, wz_mid, 48.0, wing_h, wing_len, "mat_sq_nm_stone", ao_bot=0.82, ao_top=0.96)
        # Exact 12 Tall Vertical Dark Blue-Grey Windows separated by pale stone pilasters (matching 09_nat_museum_front_2.jpg!)
        win_zone_len = 72.0
        win_step = win_zone_len / 12.0
        for k in range(12):
            wz = cz + s * (75.5 + (k + 0.5) * win_step)
            # Upper tall main window + lower ground window (seen clearly on left/right of 09_nat_museum_front_2.jpg)
            b.box(x_front - 0.14, y_deck + 9.2, wz, 0.28, 9.6, win_step * 0.58, "mat_sq_glass_dark", ao_bot=0.72, ao_top=0.92)
            b.box(x_front - 0.14, y_deck + 1.8, wz, 0.28, 5.4, win_step * 0.58, "mat_sq_glass_dark", ao_bot=0.72, ao_top=0.92)
            for dy,h in [(9.2,9.6),(1.8,5.4)]:
                craft.sash(b,267.72,y_deck+dy,wz,win_step*.58,h,4,round(h/1.31),-1)
                craft.frame(b,267.73,y_deck+dy-.28,wz,win_step*.58+.56,h+.54,.65,.19,craft.PALE)
            b.box(x_front - 0.22, y_deck, wz + s * (win_step * 0.5), 0.35, wing_h, 1.15, "mat_sq_nm_col")
        # Solid bold stone end-pier at North & South corners of the building (Z = cz ± 154)
        b.box(x_front + 24.0, y_deck, cz + s * 154.0, 50.0, wing_h + 0.6, 11.6, "mat_sq_nm_col", ao_bot=0.84, ao_top=0.98)
        # Continuous olive-green frieze + golden-yellow glazed roof trim atop each wing
        add_museum_yellow_cornice(b, x_front + 24.0, y_deck + wing_h, wz_mid, 48.0, wing_len, overhang=1.7)
        b.box(x_front + 24.0, y_deck + wing_h + 2.95, wz_mid, 47.0, 0.25, wing_len - 1.0, "mat_sq_plaza_curb", skip_bottom=True)

        # Retained 1959 North & South side colonnade windows (360° orbit accuracy!)
        z_side = cz + s * 159.8
        b.box(389.4,y_deck,cz+s*154.25,146.8,20.6,11.1,craft.PALE)
        for k in range(16):
            wx = x_front + 18.0 + k * 10.2
            b.box(wx, y_deck + 8.5, z_side + s * 0.14, 4.8, 10.2, 0.28, "mat_sq_glass_dark")

    # --- 7. 2011 gmp East Expansion Hall & Iconic Cantilevered Dark-Bronze Grand Roof (exact apex = 42.50m!) ---
    # Embedded cleanly behind the historic 1959 West/North/South facades (X = +312.0 .. +462.8 [150.8m], Z = 1252 .. 1552 [300m])
    x_new_mid = 387.4
    w_new_x = 150.8
    d_new_z = 298.0
    # Lower new museum core rising above historic wings to y0 + 36.2m
    b.box(x_new_mid, y_deck, cz, w_new_x, 32.0, d_new_z, "mat_sq_nm_stone", ao_bot=0.80, ao_top=0.96, skip_bottom=True)
    # Deep horizontal shaded skylight & bronze-mullion clerestory reveal (y0 + 36.2 -> y0 + 39.2m)
    y_cl = y_deck + 32.0  # y0 + 36.2
    b.box(x_new_mid, y_cl, cz, w_new_x - 10.0, 3.0, d_new_z - 12.0, "mat_sq_glass_dark", ao_bot=0.65, ao_top=0.88)
    # Vertical bronze structural louvers along West & East clerestory faces
    for k in range(-22, 23):
        b.box(x_new_mid - (w_new_x - 9.4) * 0.5, y_cl, cz + k * 6.2, 0.55, 3.0, 0.55, "mat_sq_nm_bronze_roof")
        b.box(x_new_mid + (w_new_x - 9.4) * 0.5, y_cl, cz + k * 6.2, 0.55, 3.0, 0.55, "mat_sq_nm_bronze_roof")
    # Signature gmp Cantilevered Dark-Bronze Louvred Grand Flat Roof (y0 + 39.2 -> exact y0 + 42.50m!)
    y_br = y_cl + 3.0  # y0 + 39.2
    h_br = (y0 + 42.50) - y_br  # 3.30m exact!
    # Stepped triple-louvre dark bronze roof overhang (seen vividly behind right pylon in 09_nat_museum_front_2.jpg!)
    b.box(x_new_mid, y_br, cz, w_new_x + 4.5, h_br * 0.34, d_new_z + 4.5, "mat_sq_nm_bronze_roof", ao_bot=0.72, ao_top=0.92)
    b.box(x_new_mid, y_br + h_br * 0.36, cz, w_new_x + 7.2, h_br * 0.32, d_new_z + 7.2, "mat_sq_nm_bronze_roof", ao_bot=0.82, ao_top=0.98)
    b.box(x_new_mid, y_br + h_br * 0.70, cz, w_new_x + 9.2, h_br * 0.255, d_new_z + 9.2, "mat_sq_nm_bronze_roof", ao_bot=0.88, ao_top=1.0)
    craft.bronze_roof(b,x_new_mid,y_br,cz)
    for side in (-1,1):
        b.box(x_new_mid+side*79.69,y_br+3.1,cz,.62,.2,307.2,craft.SASH)
        b.box(x_new_mid,y_br+3.1,cz+side*153.30,158.8,.2,.6,craft.SASH)
    # Recessed rooftop glass skylight lanterns seated cleanly inside bronze louver wells (strictly <= y_br + 3.12!)
    for k in range(-2, 3):
        b.box(x_new_mid, y_br + h_br - 0.29, cz + k * 48.0, 62.0, 0.18, 30.0, "mat_sq_glass_dark", skip_bottom=True)

    b.flush("SQ_National_Museum_Of_China")

    # --- 8. Modular Iconic Red-Flag & Golden-Star Roof Crest (wiki_nat_museum_1.jpg, curved undulating flags + circular wreath!) ---
    y_cr = y_par + 0.65
    x_cr = x_front + 0.15
    cy_star = y_cr + 3.35
    craft.museum_crest(b,x_cr,cy_star,cz)
    b.add_socket(
        "socket_sq_museum_crest",
        x_cr, cy_star, cz,
        rot_y_deg=-90.0,
        size_xyz=(36.0, 6.5, 1.5),
        note="中国国家博物馆西正门顶红旗五星立体饰（独立子物体，可供Astra进一步精雕替换）",
    )
    b.flush("SQ_Museum_Roof_Crest")


def build_all() -> dict:
    reset_scene()
    b = SquareBuilder()
    build_national_museum(b)
    return b.export_glb("sq_national_museum")


if __name__ == "__main__":
    build_all()
