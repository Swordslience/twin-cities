"""
Museum-Grade Bespoke Hero Architectural 2K PBR Texture Synthesizer — Round 2 Craft Overhaul!
1. `fc_geshan_door` (1024x1024): Authentic Forbidden City Taihedian Sanjiao-Liuwan Linghua Golden Lattice Door
   (三交六椀菱花隔扇金扉 + 鎏金铜叶 + 浮雕云龙裙板 + 暖金透光糊纸)
2. `fc_taihedian_plaque` (1024x512): Imperial Carved-Dragon Frame Plaque "太和殿" (蓝底金字满汉御匾)
3. `fc_danbi_dragon` (1024x2048): Weathered Hanbaiyu White-Marble Cloud-Dragon & Sea-Cliff Relief Danbi Slab
   (九龙戏珠海水江崖汉白玉丹陛石雕 + 深度法线浮雕!)
4. `rm_pompeii_wall` (1024x1024): Ancient Roman Pompeian Red & Ochre Interior Fresco Wall (古罗马庞贝红壁画墙)
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PROJ = r"C:\Users\许伦华\.gemini\antigravity\scratch\lesson10_twin_cities"
PBR_DIR = os.path.join(PROJ, "assets", "textures", "pbr")
FAST_DIR = os.path.join(PROJ, "assets", "textures", "pbr_fast")


def sobel_normal(h: np.ndarray, strength: float = 4.2) -> np.ndarray:
    gx = (
        np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
        + 0.5 * (np.roll(np.roll(h, -1, axis=1), -1, axis=0) - np.roll(np.roll(h, 1, axis=1), -1, axis=0))
        + 0.5 * (np.roll(np.roll(h, -1, axis=1), 1, axis=0) - np.roll(np.roll(h, 1, axis=1), 1, axis=0))
    ) * 0.5
    gy = (
        np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
        + 0.5 * (np.roll(np.roll(h, -1, axis=0), -1, axis=1) - np.roll(np.roll(h, 1, axis=0), -1, axis=1))
        + 0.5 * (np.roll(np.roll(h, -1, axis=0), 1, axis=1) - np.roll(np.roll(h, 1, axis=0), 1, axis=1))
    ) * 0.5
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([(nx * inv * 0.5 + 0.5) * 255, (ny * inv * 0.5 + 0.5) * 255, (nz * inv * 0.5 + 0.5) * 255], axis=-1)
    return np.clip(rgb, 0, 255).astype(np.uint8)


def save_pbr(img: Image.Image, stem: str, quality=92, fast_cap=512):
    img.save(os.path.join(PBR_DIR, f"{stem}.webp"), quality=quality, method=5)
    w, h = img.size
    sc = min(1.0, fast_cap / max(w, h))
    im_f = img.resize((max(64, int(w * sc)), max(64, int(h * sc))), Image.LANCZOS) if sc < 1.0 else img
    im_f.save(os.path.join(FAST_DIR, f"{stem}.webp"), quality=82, method=4)
    print(f"[HERO TEX OK] {stem}.webp ({w}x{h})")


def load_cn_font(size):
    for p in (r"C:\Windows\Fonts\STXINGKA.TTF", r"C:\Windows\Fonts\simkai.ttf",
              r"C:\Windows\Fonts\simsun.ttc", r"C:\Windows\Fonts\msyhbd.ttc"):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


# ==============================================================================
# 1. FORBIDDEN CITY TAIHEDIAN GOLDEN LINGHUA GESHAN DOOR (`fc_geshan_door`)
# ==============================================================================
def build_fc_geshan_door():
    W, H = 1024, 1024
    rng = np.random.default_rng(1644)
    img = Image.new("RGB", (W, H), (126, 26, 22))  # Dignified aged cinnabar wood
    draw = ImageDraw.Draw(img)
    h_map = np.full((H, W), 0.55, dtype=np.float32)
    h_img = Image.new("L", (W, H), 140)
    hdraw = ImageDraw.Draw(h_img)

    # 4 vertical Geshan door leaves side-by-side inside one bay!
    cinnabar = (134, 29, 24)
    dark_groove = (56, 14, 12)
    gold_leaf = (214, 168, 72)
    gold_hi = (242, 206, 114)
    paper_warm = (218, 198, 152)  # Warm antique translucent palace window silk-paper!

    leaf_w = W // 4
    for li in range(4):
        x0 = li * leaf_w
        x1 = x0 + leaf_w
        # Leaf outer frame & dark seam
        draw.rectangle([x0, 0, x1 - 1, H - 1], fill=cinnabar, outline=dark_groove, width=6)
        hdraw.rectangle([x0 + 6, 6, x1 - 7, H - 7], fill=185, outline=40, width=6)

        # Top Horizontal Transom Window (横披窗, Y = 16..150) + Main Lattice Window (格心, Y = 174..650)
        for wy0, wy1 in ((22, 144), (178, 636)):
            # Warm antique window paper backing
            draw.rectangle([x0 + 20, wy0, x1 - 20, wy1], fill=paper_warm, outline=gold_leaf, width=5)
            hdraw.rectangle([x0 + 20, wy0, x1 - 20, wy1], fill=65, outline=210, width=5)

            # Intricate Sanjiao-Liuwan Linghua Golden Lattice (三交六椀菱花金漆格栅!)
            step_x = 36
            step_y = 36
            for gy in range(wy0 + 18, wy1 - 10, step_y):
                draw.line([(x0 + 20, gy), (x1 - 20, gy)], fill=gold_leaf, width=4)
                hdraw.line([(x0 + 20, gy), (x1 - 20, gy)], fill=200, width=4)
            for gx in range(x0 + 34, x1 - 20, step_x):
                draw.line([(gx, wy0), (gx, wy1)], fill=gold_leaf, width=4)
                hdraw.line([(gx, wy0), (gx, wy1)], fill=200, width=4)
            # Diagonal diamond flower intersections (菱花!)
            for gy in range(wy0 + 18, wy1 - 18, step_y):
                for gx in range(x0 + 34, x1 - 30, step_x):
                    draw.polygon([(gx, gy - 11), (gx + 11, gy), (gx, gy + 11), (gx - 11, gy)],
                                 fill=cinnabar, outline=gold_hi)
                    draw.ellipse([gx - 4, gy - 4, gx + 4, gy + 4], fill=gold_hi)
                    hdraw.polygon([(gx, gy - 11), (gx + 11, gy), (gx, gy + 11), (gx - 11, gy)], fill=230)

        # Middle Carved Waist Panel (绦环板, Y = 656..726) with gilded dragon-cloud motif
        draw.rectangle([x0 + 22, 656, x1 - 22, 726], fill=(108, 22, 18), outline=gold_leaf, width=5)
        draw.ellipse([x0 + 48, 668, x1 - 48, 714], outline=gold_hi, width=5)
        hdraw.rectangle([x0 + 22, 656, x1 - 22, 726], fill=115, outline=220, width=5)

        # Lower Carved Cloud-Dragon Dado Panel (浮雕云龙裙板, Y = 748..986)
        draw.rectangle([x0 + 22, 748, x1 - 22, 982], fill=(116, 24, 20), outline=gold_leaf, width=6)
        hdraw.rectangle([x0 + 22, 748, x1 - 22, 982], fill=125, outline=225, width=6)
        # Embossed antique golden dragon medallion inside dado panel!
        cx_l, cy_l = (x0 + x1) // 2, 865
        draw.ellipse([cx_l - 64, cy_l - 76, cx_l + 64, cy_l + 76], outline=gold_leaf, width=6)
        draw.arc([cx_l - 46, cy_l - 56, cx_l + 46, cy_l + 56], 20, 310, fill=gold_hi, width=8)
        draw.arc([cx_l - 30, cy_l - 36, cx_l + 30, cy_l + 36], 180, 490, fill=gold_leaf, width=7)
        hdraw.ellipse([cx_l - 64, cy_l - 76, cx_l + 64, cy_l + 76], outline=235, width=8)
        hdraw.arc([cx_l - 46, cy_l - 56, cx_l + 46, cy_l + 56], 20, 310, fill=245, width=8)

        # Gilded Brass Corner Leaf Fittings (鎏金铜叶) at joints
        for fy in (154, 642, 734, 986):
            draw.rectangle([x0 + 4, fy - 7, x0 + 30, fy + 7], fill=gold_hi)
            draw.rectangle([x1 - 30, fy - 7, x1 - 4, fy + 7], fill=gold_hi)
            hdraw.rectangle([x0 + 4, fy - 7, x0 + 30, fy + 7], fill=240)
            hdraw.rectangle([x1 - 30, fy - 7, x1 - 4, fy + 7], fill=240)

    # Authentic decades-of-weather wood grain & subtle rain-dust patina near bottom threshold!
    arr = np.asarray(img, dtype=np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / H
    grain = 1.0 + 0.04 * np.sin(xx * 240.0 + np.sin(yy * 14.0) * 1.5) + rng.normal(0, 0.025, (H, W))
    splash = np.clip((yy - 0.84) / 0.16, 0.0, 1.0)[:, :, None]
    arr = arr * grain[:, :, None] * (1.0 - 0.18 * splash) + np.array([112.0, 96.0, 82.0]) * (0.18 * splash)
    save_pbr(Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)), "fc_geshan_door_diff")

    h_arr = np.asarray(h_img.filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255.0
    save_pbr(Image.fromarray(sobel_normal(h_arr, 4.8)), "fc_geshan_door_norm")
    # Gold leaf slightly shinier (0.36), weathered wood matte (0.76), paper matte (0.90)
    is_gold = ((arr[:, :, 0] > 180) & (arr[:, :, 1] > 130)).astype(np.float32)
    rough = np.clip(0.80 - is_gold * 0.42, 0.25, 0.94)
    save_pbr(Image.fromarray((rough * 255).astype(np.uint8), mode="L").convert("RGB"), "fc_geshan_door_rough")


# ==============================================================================
# 2. IMPERIAL PLAQUE "太和殿" (`fc_taihedian_plaque`)
# ==============================================================================
def build_fc_taihedian_plaque():
    W, H = 1024, 512
    rng = np.random.default_rng(1799)
    # Deep lapis-indigo / imperial blue-black lacquered plaque framed in carved antique gold dragons!
    img = Image.new("RGB", (W, H), (22, 34, 62))
    draw = ImageDraw.Draw(img)
    h_img = Image.new("L", (W, H), 80)
    hdraw = ImageDraw.Draw(h_img)

    gold_d = (182, 134, 44)
    gold_b = (242, 202, 96)
    # Ornate thick carved gold relief dragon outer frame
    draw.rectangle([0, 0, W - 1, H - 1], outline=gold_d, width=48)
    draw.rectangle([16, 16, W - 17, H - 17], outline=gold_b, width=18)
    draw.rectangle([48, 48, W - 49, H - 49], outline=(148, 36, 26), width=12)
    draw.rectangle([62, 62, W - 63, H - 63], outline=gold_b, width=8)
    hdraw.rectangle([0, 0, W - 1, H - 1], outline=240, width=54)
    # Sculpted cloud-dragon boss ornaments along the gilded border
    for bx in range(44, W - 30, 72):
        for by in (24, H - 24):
            draw.ellipse([bx - 22, by - 14, bx + 22, by + 14], fill=gold_b, outline=gold_d, width=3)
            hdraw.ellipse([bx - 22, by - 14, bx + 22, by + 14], fill=255)
    for by in range(72, H - 60, 68):
        for bx in (24, W - 24):
            draw.ellipse([bx - 14, by - 22, bx + 14, by + 22], fill=gold_b, outline=gold_d, width=3)
            hdraw.ellipse([bx - 14, by - 22, bx + 14, by + 22], fill=255)

    # Bold Gleaming Gold Calligraphy: "太 和 殿" (Right-to-Left or centered clear imperial calligraphy!)
    font_cn = load_cn_font(196)
    txt = "太 和 殿"
    bbox = draw.textbbox((0, 0), txt, font=font_cn)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx, ty = (W - tw) // 2, (H - th) // 2 - 22
    # Embossed shadow + gleaming gold leaf text
    draw.text((tx + 5, ty + 6), txt, fill=(10, 14, 24), font=font_cn)
    draw.text((tx, ty), txt, fill=gold_b, font=font_cn)
    hdraw.text((tx, ty), txt, fill=245, font=font_cn)

    # Subtle authentic dust/patina aging
    arr = np.clip(np.asarray(img, dtype=np.float32) * rng.normal(1.0, 0.03, (H, W, 1)), 0, 255)
    save_pbr(Image.fromarray(arr.astype(np.uint8)), "fc_taihedian_plaque_diff", fast_cap=512)
    h_arr = np.asarray(h_img.filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255.0
    save_pbr(Image.fromarray(sobel_normal(h_arr, 5.0)), "fc_taihedian_plaque_norm", fast_cap=512)
    rough = np.clip(0.74 - h_arr * 0.45, 0.22, 0.85)
    save_pbr(Image.fromarray((rough * 255).astype(np.uint8), mode="L").convert("RGB"), "fc_taihedian_plaque_rough", fast_cap=512)


# ==============================================================================
# 3. HANBAIYU NINE-DRAGON & SEA-CLIFF DANBI MARBLE RELIEF (`fc_danbi_dragon`)
# ==============================================================================
def build_fc_danbi_dragon():
    W, H = 1024, 2048
    rng = np.random.default_rng(1420)
    # Load existing aged Hanbaiyu marble base for 100% photographic marble grain!
    han_src = os.path.join(PBR_DIR, "bj_hanbaiyu_diff.webp")
    base_tile = Image.open(han_src).convert("RGB").resize((W, W), Image.LANCZOS)
    marble = np.concatenate([np.asarray(base_tile, dtype=np.float32),
                             np.asarray(base_tile.transpose(Image.FLIP_TOP_BOTTOM), dtype=np.float32)], axis=0)

    # Build rich high-relief heightfield of Traditional Imperial Danbi (九龙戏珠 + 祥云 + 海水江崖 + 卷草边框!)
    h_img = Image.new("L", (W, H), 92)
    hd = ImageDraw.Draw(h_img)

    # Carved Double Border Frame (卷草宝相花边框!)
    hd.rectangle([18, 18, W - 19, H - 19], outline=215, width=26)
    hd.rectangle([58, 58, W - 59, H - 59], outline=195, width=14)
    for y in range(70, H - 70, 56):
        hd.ellipse([26, y - 14, 52, y + 14], fill=225)
        hd.ellipse([W - 52, y - 14, W - 26, y + 14], fill=225)

    # Bottom Sea-Cliff & Diagonal Waves (海水江崖 — bottom 22% of Danbi slab!)
    for i in range(18):
        x = int(68 + i * ((W - 136) / 17.0))
        hd.line([(x, H - 66), (x - 42, H - 320)], fill=185, width=10)
        hd.line([(x + 20, H - 66), (x - 22, H - 320)], fill=145, width=6)
    # Central Cliff Mountain Peak rising out of Sea Waves (寿山福海!)
    hd.polygon([(W // 2, H - 460), (W // 2 - 155, H - 140), (W // 2 + 155, H - 140)], fill=228, outline=250)
    hd.polygon([(W // 2 - 140, H - 340), (W // 2 - 280, H - 120), (W // 2 - 40, H - 120)], fill=205)
    hd.polygon([(W // 2 + 140, H - 340), (W // 2 + 40, H - 120), (W // 2 + 280, H - 120)], fill=205)
    # Billowing whitecap sea wave scallops
    for wx in range(110, W - 100, 96):
        hd.arc([wx - 52, H - 420, wx + 52, H - 320], 180, 360, fill=240, width=16)

    # Swirling Auspicious Clouds (如意祥云) filling the stone field
    for ci in range(42):
        cx = int(rng.uniform(135, W - 135))
        cy = int(rng.uniform(140, H - 480))
        rr = int(rng.uniform(34, 72))
        hd.ellipse([cx - rr, cy - int(rr * 0.65), cx + rr, cy + int(rr * 0.65)], outline=208, width=11)
        hd.ellipse([cx - rr // 2, cy - rr // 3, cx + rr // 2, cy + rr // 3], fill=172, outline=228, width=7)

    # Coiling Imperial Dragons & Flaming Pearl (蟠龙戏珠 — 3 tiered monumental relief dragons climbing the ramp!)
    for di, (dy_c, amp) in enumerate(((460, 220), (960, 260), (1380, 210))):
        # Flaming Pearl (火珠) centered above dragon
        hd.ellipse([W // 2 - 42, dy_c - 180, W // 2 + 42, dy_c - 96], fill=248, outline=255, width=6)
        # Sinuous sculpted dragon body S-curve
        pts = []
        for s in range(28):
            t = s / 27.0
            px = int(W // 2 + math.sin(t * math.pi * 2.5 + di * 1.2) * amp)
            py = int(dy_c - 120 + t * 290)
            pts.append((px, py))
        for s in range(len(pts) - 1):
            w_seg = int(42 * math.sin((s / 27.0) * math.pi * 0.85 + 0.15)) + 14
            hd.line([pts[s], pts[s + 1]], fill=242, width=w_seg)
            # Dragon dorsal spines
            hd.ellipse([pts[s][0] - w_seg // 2, pts[s][1] - w_seg // 2,
                        pts[s][0] + w_seg // 2, pts[s][1] + w_seg // 2], outline=255, width=5)

    h_blur = np.asarray(h_img.filter(ImageFilter.GaussianBlur(2.6)), dtype=np.float32) / 255.0
    # Combine natural marble shading with carved relief crevice occlusion (rain-washed grey in deep carvings, warm ivory on raised dragon peaks!)
    occ = 0.72 + 0.42 * h_blur
    danbi_rgb = np.clip(marble * occ[:, :, None], 0, 255)
    save_pbr(Image.fromarray(danbi_rgb.astype(np.uint8)), "fc_danbi_dragon_diff", fast_cap=512)
    save_pbr(Image.fromarray(sobel_normal(h_blur, 9.5)), "fc_danbi_dragon_norm", fast_cap=512)
    rough = np.clip(0.84 - h_blur * 0.24, 0.48, 0.94)
    save_pbr(Image.fromarray((rough * 255).astype(np.uint8), mode="L").convert("RGB"), "fc_danbi_dragon_rough", fast_cap=512)


# ==============================================================================
# 4. ANCIENT ROMAN POMPEIAN RED & OCHRE INTERIOR FRESCO WALL (`rm_pompeii_wall`)
# ==============================================================================
def build_rm_pompeii_wall():
    W, H = 1024, 1024
    rng = np.random.default_rng(79)
    trav = np.asarray(Image.open(os.path.join(PBR_DIR, "rm_travertine_diff.webp")).convert("RGB").resize((W, H), Image.LANCZOS), dtype=np.float32)
    img = Image.new("RGB", (W, H), (146, 52, 38))  # Classic Pompeian cinnabar-red fresco
    draw = ImageDraw.Draw(img)

    # Dark Roman umber-slate lower dado (护墙板, bottom 28%)
    draw.rectangle([0, int(H * 0.72), W, H], fill=(64, 52, 44))
    draw.rectangle([0, int(H * 0.70), W, int(H * 0.73)], fill=(196, 154, 88))
    # Upper ochre frieze band
    draw.rectangle([0, 0, W, int(H * 0.14)], fill=(186, 144, 84))
    draw.rectangle([0, int(H * 0.13), W, int(H * 0.155)], fill=(224, 198, 144))

    # 3 Classical Roman Painted Architectural Panels with delicate cream-ochre framing!
    for i in range(3):
        x0 = 28 + i * 330
        x1 = x0 + 306
        draw.rectangle([x0, 184, x1, 684], fill=(138, 44, 34), outline=(212, 174, 104), width=8)
        draw.rectangle([x0 + 18, 202, x1 - 18, 666], outline=(232, 206, 152), width=3)
        # Subtle painted classical vignette medallion in center of each panel
        cx = (x0 + x1) // 2
        draw.ellipse([cx - 48, 390, cx + 48, 486], outline=(218, 182, 114), width=4)

    arr = np.asarray(img, dtype=np.float32)
    # Blend natural aged lime-plaster travertine micro-texture & subtle dampness
    trav_norm = trav / np.maximum(np.mean(trav), 1.0)
    arr = np.clip(arr * (0.74 + 0.28 * trav_norm) * rng.normal(1.0, 0.025, (H, W, 1)), 0, 255)
    save_pbr(Image.fromarray(arr.astype(np.uint8)), "rm_pompeii_wall_diff")
    lum = (0.3 * arr[:, :, 0] + 0.59 * arr[:, :, 1] + 0.11 * arr[:, :, 2]) / 255.0
    save_pbr(Image.fromarray(sobel_normal(lum, 2.8)), "rm_pompeii_wall_norm")
    save_pbr(Image.fromarray((np.clip(0.88 - lum * 0.14, 0.66, 0.95) * 255).astype(np.uint8), mode="L").convert("RGB"), "rm_pompeii_wall_rough")


if __name__ == "__main__":
    build_fc_geshan_door()
    build_fc_taihedian_plaque()
    build_fc_danbi_dragon()
    build_rm_pompeii_wall()
    print("=== ALL 4 MUSEUM HERO ARCHITECTURAL PBR TEXTURES BUILT ===")
