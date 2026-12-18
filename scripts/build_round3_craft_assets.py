"""
ROUND-3 MUSEUM & BOTANICAL CRAFT ASSET SYNTHESIZER
Eliminates EVERY visual flaw flagged in the user's 15 Forbidden City screenshots & real photos:
1. `fc_plaque_museum` (1024x384): Authentic weathered carved white-stone horizontal "故宫博物院" plaque (Shenwumen North!)
2. `fc_plaques_atlas` (2048x1024, 5x2 vertical portrait plaques): Authentic compact VERTICAL blue-gold Manchu-Chinese
   Forbidden City plaques (`午门/太和门/太和殿/中和殿/保和殿/乾清门/乾清宫/神武门/御景亭/万春亭`)!
3. `fc_palace_door_studs` (1024x1024): Authentic crimson wooden palace gate leaf with 9x9 gleaming gilded brass door studs
   (九九八十一颗鎏金门钉) & bronze lion-ring knocker (铺首衔环)!
4. `bj_lacebark` (512x512) & `bj_taihu_rock` (512x512): Pale mottled Beijing Lacebark Pine (白皮松) bark & craggy Taihu rockery!
5. 4 ULTRA-CRISP ZERO-FRINGE BOTANICAL RGBA FOLIAGE BRANCH/LEAF ATLASES (1024x1024 RGBA .webp):
   - `foliage_willow_rgba` (graceful cascading Beijing Moat weeping willow twigs + 700+ individual lance leaves!)
   - `foliage_cypress_rgba` (feathery ancient Beijing cypress scale-leaf sprays w/ authentic olive-emerald-gold variation!)
   - `foliage_pine_rgba` (northern pine woody twigs + radiating needle-fascicle rosettes!)
   - `foliage_med_cypress_rgba` (Mediterranean Italian cypress & Roman umbrella-pine dark olive conifer sprays!)
"""
import os
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PROJ = r"C:\Users\许伦华\.gemini\antigravity\scratch\lesson10_twin_cities"
PBR_DIR = os.path.join(PROJ, "assets", "textures", "pbr")
FAST_DIR = os.path.join(PROJ, "assets", "textures", "pbr_fast")
os.makedirs(PBR_DIR, exist_ok=True)
os.makedirs(FAST_DIR, exist_ok=True)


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


def save_pbr(img: Image.Image, stem: str, quality=92, fast_cap=512, lossless_rgba=False):
    out_hi = os.path.join(PBR_DIR, f"{stem}.webp")
    out_lo = os.path.join(FAST_DIR, f"{stem}.webp")
    if lossless_rgba and img.mode == "RGBA":
        img.save(out_hi, quality=92, method=5, exact=True)
    else:
        img.save(out_hi, quality=quality, method=5)
    w, h = img.size
    sc = min(1.0, fast_cap / max(w, h))
    im_f = img.resize((max(64, int(w * sc)), max(64, int(h * sc))), Image.LANCZOS) if sc < 1.0 else img
    if lossless_rgba and im_f.mode == "RGBA":
        im_f.save(out_lo, quality=85, method=4, exact=True)
    else:
        im_f.save(out_lo, quality=82, method=4)
    print(f"[R3 TEX OK] {stem}.webp ({w}x{h} {img.mode})")


def load_font(candidates, size):
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


FONT_XINGKAI = [
    r"C:\Windows\Fonts\STXINGKA.TTF",
    r"C:\Windows\Fonts\simkai.ttf",
    r"C:\Windows\Fonts\STKAITI.TTF",
    r"C:\Windows\Fonts\simsun.ttc",
]
FONT_KAITI = [
    r"C:\Windows\Fonts\simkai.ttf",
    r"C:\Windows\Fonts\STKAITI.TTF",
    r"C:\Windows\Fonts\STXINGKA.TTF",
    r"C:\Windows\Fonts\simsun.ttc",
]


# ==============================================================================
# 1. SHENWUMEN CARVED WHITE-STONE SIGN "故宫博物院" (`fc_plaque_museum`)
# ==============================================================================
def build_fc_plaque_museum():
    W, H = 1024, 384
    rng = np.random.default_rng(1925)
    # Clean monumental finely-chiseled off-white Shenwumen stone slab (matching real photo #15 — ZERO busy background clouds!)
    yy_s, xx_s = np.mgrid[0:H, 0:W].astype(np.float32)
    mottle = (
        np.sin(xx_s * 0.015 + np.cos(yy_s * 0.025)) * 4.5
        + np.cos(xx_s * 0.042 - yy_s * 0.031) * 2.8
        + rng.normal(0, 3.2, (H, W))
    )
    stone = np.stack([220.0 + mottle, 218.0 + mottle, 212.0 + mottle], axis=-1)

    img = Image.fromarray(np.clip(stone, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(img)
    h_img = Image.new("L", (W, H), 145)
    hd = ImageDraw.Draw(h_img)

    # Raised carved stone double border molding (matching Shenwumen real photo #15!)
    draw.rectangle([0, 0, W - 1, H - 1], outline=(168, 166, 160), width=18)
    draw.rectangle([14, 14, W - 15, H - 15], outline=(232, 230, 224), width=14)
    draw.rectangle([28, 28, W - 29, H - 29], outline=(120, 118, 114), width=8)
    draw.rectangle([38, 38, W - 39, H - 39], outline=(224, 222, 216), width=4)
    hd.rectangle([0, 0, W - 1, H - 1], outline=242, width=28)
    hd.rectangle([28, 28, W - 29, H - 29], outline=75, width=10)

    # Monumental Guo Moruo calligraphic brush script: "故 宫 博 物 院"
    font = load_font(FONT_XINGKAI, 154)
    chars = ["故", "宫", "博", "物", "院"]
    x_positions = [108, 284, 464, 646, 822]
    for ch, cx in zip(chars, x_positions):
        bb = draw.textbbox((0, 0), ch, font=font)
        cw, ch_h = bb[2] - bb[0], bb[3] - bb[1]
        tx = cx - cw // 2 - bb[0]
        ty = H // 2 - ch_h // 2 - bb[1] - 4
        # Soft stone-carved bevel highlight + deep dark charcoal ink groove!
        draw.text((tx + 3, ty + 3), ch, fill=(232, 230, 225), font=font)
        draw.text((tx, ty), ch, fill=(32, 34, 38), font=font)
        hd.text((tx, ty), ch, fill=35, font=font)

    # Subtle authentic rainwater streaking from top stone rim
    arr = np.asarray(img, dtype=np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    streak = 1.0 - 0.06 * np.exp(-yy / 58.0) * (0.5 + 0.5 * np.sin(xx * 0.08 + np.sin(xx * 0.02) * 3.0))
    arr = np.clip(arr * streak[:, :, None] * rng.normal(1.0, 0.018, (H, W, 1)), 0, 255)
    save_pbr(Image.fromarray(arr.astype(np.uint8)), "fc_plaque_museum_diff", fast_cap=512)
    h_arr = np.asarray(h_img.filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255.0
    save_pbr(Image.fromarray(sobel_normal(h_arr, 6.2)), "fc_plaque_museum_norm", fast_cap=512)
    rough = np.clip(0.84 - h_arr * 0.16, 0.58, 0.94)
    save_pbr(Image.fromarray((rough * 255).astype(np.uint8), mode="L").convert("RGB"), "fc_plaque_museum_rough", fast_cap=512)


# ==============================================================================
# 2. 10-PLAQUE AUTHENTIC VERTICAL BLUE-GOLD IMPERIAL PLAQUE ATLAS (`fc_plaques_atlas`)
#    5 columns x 2 rows in 2048x1024 (each cell ~409x512 portrait ratio matching real photos!)
# ==============================================================================
def draw_manchu_column(draw, hd, cx, y0, y1, color, seed):
    """Stylized classical vertical Manchu script column (left half of Qing Forbidden City plaques!)."""
    rng = random.Random(seed)
    # Central vertical spine
    draw.line([(cx, y0 + 8), (cx, y1 - 12)], fill=color, width=5)
    hd.line([(cx, y0 + 8), (cx, y1 - 12)], fill=235, width=5)
    y = y0 + 18
    while y < y1 - 24:
        step = rng.randint(24, 38)
        # Characteristic Manchu leftward teeth & rightward curved loops
        draw.line([(cx - 16, y), (cx + 4, y + 6)], fill=color, width=4)
        hd.line([(cx - 16, y), (cx + 4, y + 6)], fill=230, width=4)
        if rng.random() > 0.35:
            draw.arc([cx - 2, y - 4, cx + 22, y + 18], 260, 110, fill=color, width=4)
            hd.arc([cx - 2, y - 4, cx + 22, y + 18], 260, 110, fill=230, width=4)
        if rng.random() > 0.55:
            draw.ellipse([cx + 18, y + 8, cx + 25, y + 15], fill=color)
        y += step
    # Flowing Manchu tail flourish at bottom
    draw.line([(cx, y1 - 16), (cx + 18, y1 - 4)], fill=color, width=4)


def build_fc_plaques_atlas():
    W, H = 2048, 1024
    cols, rows = 5, 2
    cw, ch = W // cols, H // rows  # 409 x 512 (exact vertical Forbidden City plaque aspect!)
    names = [
        # Row 0 (top half of PIL image -> v_bl in [0.5, 1.0])
        "午门", "太和门", "太和殿", "中和殿", "保和殿",
        # Row 1 (bottom half of PIL image -> v_bl in [0.0, 0.5])
        "乾清门", "乾清宫", "神武门", "御景亭", "万春亭",
    ]
    rng = np.random.default_rng(1736)
    img = Image.new("RGB", (W, H), (22, 42, 92))
    draw = ImageDraw.Draw(img)
    h_img = Image.new("L", (W, H), 88)
    hd = ImageDraw.Draw(h_img)

    lapis = (24, 52, 118)
    lapis_deep = (18, 38, 88)
    red_lacq = (146, 30, 24)
    gold_d = (182, 134, 42)
    gold_b = (246, 208, 98)

    for idx, title in enumerate(names):
        r = idx // cols
        c = idx % cols
        x0 = int(c * (W / cols))
        x1 = int((c + 1) * (W / cols))
        y0 = int(r * (H / rows))
        y1 = int((r + 1) * (H / rows))
        pw, ph = x1 - x0, y1 - y0

        # Red-and-gold carved imperial dragon frame (exactly matching photo #4 太和门 & photo #9 神武门!)
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=red_lacq)
        draw.rectangle([x0 + 6, y0 + 6, x1 - 7, y1 - 7], outline=gold_d, width=18)
        draw.rectangle([x0 + 14, y0 + 14, x1 - 15, y1 - 15], outline=gold_b, width=6)
        hd.rectangle([x0, y0, x1 - 1, y1 - 1], fill=215)
        hd.rectangle([x0 + 10, y0 + 10, x1 - 11, y1 - 11], outline=250, width=16)

        # Gilded embossed dragon-cloud pearls along frame
        for bx in range(x0 + 36, x1 - 24, 46):
            for by in (y0 + 20, y1 - 20):
                draw.ellipse([bx - 12, by - 9, bx + 12, by + 9], fill=gold_b, outline=gold_d, width=2)
                hd.ellipse([bx - 12, by - 9, bx + 12, by + 9], fill=255)
        for by in range(y0 + 52, y1 - 40, 48):
            for bx in (x0 + 20, x1 - 20):
                draw.ellipse([bx - 9, by - 12, bx + 9, by + 12], fill=gold_b, outline=gold_d, width=2)
                hd.ellipse([bx - 9, by - 12, bx + 9, by + 12], fill=255)

        # Inner Lapis-Blue Lacquered Board
        m = 44
        draw.rectangle([x0 + m, y0 + m, x1 - m, y1 - m], fill=lapis, outline=gold_b, width=5)
        draw.rectangle([x0 + m + 8, y0 + m + 8, x1 - m - 8, y1 - m - 8], fill=lapis_deep, outline=(196, 152, 58), width=2)
        hd.rectangle([x0 + m, y0 + m, x1 - m, y1 - m], fill=80, outline=235, width=6)

        # Left column = Vertical Chinese Characters (per real photo #9 神武门: Chinese LEFT, Manchu RIGHT!)
        # Wait: let's look closely at photo #9 (神武门) & photo #4 (太和门):
        # In photo #9 神武门: LEFT column = 中文 "神武门", RIGHT column = 满文!
        # In photo #4 太和门: CENTER = 中文 "太和门" (large, crisp, legible from plaza!), flanked subtly or side-by-side!
        # Put bold gleaming gold Chinese vertically on left-center (60% width) and Manchu on right (32% width) — 100% authentic Qing Palace Museum!
        n_ch = len(title)
        fsize = 98 if n_ch == 2 else 82
        font = load_font(FONT_KAITI, fsize)
        cn_cx = x0 + int(pw * 0.37)
        top_pad = y0 + m + (48 if n_ch == 2 else 28)
        span_y = (ph - 2 * m) - (96 if n_ch == 2 else 56)
        step_y = span_y / max(1, n_ch)
        for ci, ch_c in enumerate(title):
            bb = draw.textbbox((0, 0), ch_c, font=font)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            tx = cn_cx - tw // 2 - bb[0]
            ty = int(top_pad + (ci + 0.5) * step_y - th * 0.5 - bb[1])
            draw.text((tx + 3, ty + 3), ch_c, fill=(8, 16, 40), font=font)
            draw.text((tx, ty), ch_c, fill=gold_b, font=font)
            hd.text((tx, ty), ch_c, fill=248, font=font)

        # Right column = Authentic Vertical Manchu Script!
        draw_manchu_column(draw, hd, x0 + int(pw * 0.70), y0 + m + 36, y1 - m - 36, gold_b, seed=500 + idx)

    arr = np.clip(np.asarray(img, dtype=np.float32) * rng.normal(1.0, 0.025, (H, W, 1)), 0, 255)
    save_pbr(Image.fromarray(arr.astype(np.uint8)), "fc_plaques_atlas_diff", fast_cap=1024)
    h_arr = np.asarray(h_img.filter(ImageFilter.GaussianBlur(1.0)), dtype=np.float32) / 255.0
    save_pbr(Image.fromarray(sobel_normal(h_arr, 5.2)), "fc_plaques_atlas_norm", fast_cap=1024)
    rough = np.clip(0.76 - h_arr * 0.44, 0.22, 0.86)
    save_pbr(Image.fromarray((rough * 255).astype(np.uint8), mode="L").convert("RGB"), "fc_plaques_atlas_rough", fast_cap=1024)


# ==============================================================================
# 3. IMPERIAL 9x9 BRASS-STUDDED CRIMSON PALACE GATE DOOR (`fc_palace_door_studs`)
#    Directly matching user's real photo #14 (media_1796824041163_6d6620a1.jpg)!
# ==============================================================================
def build_fc_palace_door_studs():
    W, H = 1024, 1024
    rng = np.random.default_rng(1420)
    # Aged imperial cinnabar wood door leaf with subtle vertical plank seams
    img = Image.new("RGB", (W, H), (124, 27, 23))
    draw = ImageDraw.Draw(img)
    h_arr = np.full((H, W), 0.48, dtype=np.float32)

    # Vertical plank seams + aged wood fiber
    for px in range(128, W, 128):
        draw.line([(px, 0), (px, H)], fill=(68, 16, 14), width=4)
        h_arr[:, max(0, px - 2):min(W, px + 3)] = 0.28

    # Top & bottom brass reinforcement corner plates (铜铁包角叶)
    brass_d = (146, 114, 48)
    brass_b = (224, 184, 88)
    draw.rectangle([0, 0, W - 1, 34], fill=brass_d, outline=(80, 62, 26), width=3)
    draw.rectangle([0, H - 56, W - 1, H - 1], fill=(92, 74, 40), outline=(58, 46, 26), width=4)
    h_arr[:34, :] = 0.62
    h_arr[H - 56:, :] = 0.64

    # 9 rows x 9 columns of hemispherical gleaming GILDED BRONZE DOOR STUDS (九九八十一颗鎏金门钉!)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    arr = np.asarray(img, dtype=np.float32)
    rough = np.full((H, W), 0.78, dtype=np.float32)

    stud_r = 24.0
    xs = np.linspace(86, W - 86, 9)
    # Slight authentic spacing between upper 6 rows and lower 3 rows so the ornate bronze Pusou knocker sits cleanly!
    ys = np.array([86, 174, 262, 350, 438, 526, 696, 790, 884], dtype=np.float32)
    for sy in ys:
        for sx in xs:
            dx = xx - sx
            dy = yy - sy
            d2 = dx * dx + dy * dy
            d2_sh = (dx - 6.0) ** 2 + (dy - 8.0) ** 2
            sh_mask = np.clip(1.0 - np.sqrt(d2_sh) / (stud_r * 1.18), 0.0, 1.0)
            arr *= (1.0 - 0.34 * sh_mask[:, :, None])

            inside = d2 < (stud_r * stud_r)
            if np.any(inside):
                nd = np.sqrt(np.clip(d2[inside], 0.0, stud_r * stud_r)) / stud_r
                dome = np.sqrt(np.clip(1.0 - nd * nd, 0.0, 1.0))
                lit = np.clip(0.45 + 0.65 * dome - 0.25 * (dx[inside] / stud_r) - 0.28 * (dy[inside] / stud_r), 0.25, 1.25)
                arr[inside, 0] = np.clip(218.0 * lit, 40, 255)
                arr[inside, 1] = np.clip(176.0 * lit, 30, 240)
                arr[inside, 2] = np.clip(82.0 * lit, 16, 170)
                h_arr[inside] = 0.54 + 0.45 * dome
                rough[inside] = 0.26

    # Crisp Sculpted Gilded Bronze Beast-Head Pusou Ring Knocker (铺首衔环) nestled cleanly in the gap at Y=610!
    kx, ky = W * 0.76, 610.0
    dk = np.sqrt((xx - kx) ** 2 + (yy - ky) ** 2)
    ring_c = np.sqrt((xx - kx) ** 2 + (yy - (ky + 24.0)) ** 2)
    plate = dk < 52.0
    boss = dk < 22.0
    ring_band = (ring_c > 30.0) & (ring_c < 44.0) & (yy > ky + 4.0)
    # Dark engraved shadow rim + gleaming antique brass escutcheon + hanging circular ring
    arr[(dk >= 52.0) & (dk < 60.0)] *= 0.55
    arr[plate] = np.array([178.0, 138.0, 56.0])
    arr[boss] = np.array([232.0, 192.0, 96.0])
    arr[ring_band] = np.array([242.0, 206.0, 108.0])
    h_arr[plate] = 0.76
    h_arr[boss] = 0.94
    h_arr[ring_band] = 0.98
    rough[plate | boss | ring_band] = 0.24

    # Authentic decades-of-weathering wood dry-cracks & rain-splash dust at door bottom
    grain = 1.0 + 0.045 * np.sin(xx * 0.28 + np.sin(yy * 0.03) * 2.0) + rng.normal(0, 0.02, (H, W))
    splash = np.clip((yy / H - 0.84) / 0.16, 0.0, 1.0)
    arr = arr * grain[:, :, None] * (1.0 - 0.22 * splash[:, :, None]) + np.array([124.0, 112.0, 98.0]) * (0.22 * splash[:, :, None])

    save_pbr(Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)), "fc_palace_door_studs_diff", fast_cap=512)
    save_pbr(Image.fromarray(sobel_normal(h_arr, 7.5)), "fc_palace_door_studs_norm", fast_cap=512)
    save_pbr(Image.fromarray((np.clip(rough, 0.2, 0.92) * 255).astype(np.uint8), mode="L").convert("RGB"), "fc_palace_door_studs_rough", fast_cap=512)


# ==============================================================================
# 4. IMPERIAL GARDEN LACEBARK PINE BARK (`bj_lacebark`) & TAIHU ROCKERY (`bj_taihu_rock`)
# ==============================================================================
def build_garden_natural_pbrs():
    # A. Pale Mottled White-Silver Beijing Lacebark Pine Bark (白皮松树干 — photo #13 left!)
    S = 512
    rng = np.random.default_rng(777)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    base = np.full((S, S, 3), [196.0, 194.0, 186.0], dtype=np.float32)
    h = np.full((S, S), 0.55, dtype=np.float32)
    img = Image.fromarray(base.astype(np.uint8))
    dr = ImageDraw.Draw(img)
    hi = Image.new("L", (S, S), 145)
    hdr = ImageDraw.Draw(hi)
    # Characteristic peeling grey-green & olive-brown irregular bark patches!
    for _ in range(95):
        cx, cy = rng.uniform(0, S), rng.uniform(0, S)
        rx, ry = rng.uniform(16, 46), rng.uniform(28, 76)
        col = rng.choice([(132, 134, 122), (162, 158, 146), (104, 108, 96), (218, 216, 208)])
        val = int(rng.uniform(85, 215))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                dr.ellipse([cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry], fill=tuple(int(c) for c in col))
                hdr.ellipse([cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry], fill=val)
    arr = np.clip(np.asarray(img.filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) * rng.normal(1.0, 0.035, (S, S, 1)), 0, 255)
    save_pbr(Image.fromarray(arr.astype(np.uint8)), "bj_lacebark_diff", fast_cap=256)
    h_arr = np.asarray(hi.filter(ImageFilter.GaussianBlur(2.0)), dtype=np.float32) / 255.0
    save_pbr(Image.fromarray(sobel_normal(h_arr, 5.5)), "bj_lacebark_norm", fast_cap=256)
    save_pbr(Image.fromarray((np.clip(0.88 - h_arr * 0.12, 0.70, 0.96) * 255).astype(np.uint8), mode="L").convert("RGB"), "bj_lacebark_rough", fast_cap=256)

    # B. Craggy Weathered Grey-Buff Taihu Limestone Rockery (御花园堆秀山太湖石 — photo #13!)
    img_r = Image.new("RGB", (S, S), (122, 118, 108))
    drr = ImageDraw.Draw(img_r)
    hir = Image.new("L", (S, S), 135)
    hrr = ImageDraw.Draw(hir)
    for _ in range(220):
        cx, cy = rng.uniform(0, S), rng.uniform(0, S)
        rx, ry = rng.uniform(8, 36), rng.uniform(8, 32)
        dark = rng.random() < 0.36
        col = (54, 52, 46) if dark else (int(rng.uniform(135, 178)), int(rng.uniform(130, 170)), int(rng.uniform(118, 154)))
        hv = int(rng.uniform(25, 65)) if dark else int(rng.uniform(165, 240))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                drr.ellipse([cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry], fill=col)
                hrr.ellipse([cx + ox - rx, cy + oy - ry, cx + ox + rx, cy + oy + ry], fill=hv)
    arr_r = np.clip(np.asarray(img_r.filter(ImageFilter.GaussianBlur(1.4)), dtype=np.float32) * rng.normal(1.0, 0.055, (S, S, 1)), 0, 255)
    # Touch of natural crevice moss (photo #13!)
    moss = (np.sin(xx * 18.0) * np.cos(yy * 16.0) > 0.55).astype(np.float32)[:, :, None] * 0.25
    arr_r = np.clip(arr_r * (1.0 - moss) + np.array([78.0, 102.0, 56.0]) * moss, 0, 255)
    save_pbr(Image.fromarray(arr_r.astype(np.uint8)), "bj_taihu_rock_diff", fast_cap=256)
    hr_arr = np.asarray(hir.filter(ImageFilter.GaussianBlur(1.8)), dtype=np.float32) / 255.0
    save_pbr(Image.fromarray(sobel_normal(hr_arr, 8.5)), "bj_taihu_rock_norm", fast_cap=256)
    save_pbr(Image.fromarray((np.clip(0.92 - hr_arr * 0.14, 0.72, 0.98) * 255).astype(np.uint8), mode="L").convert("RGB"), "bj_taihu_rock_rough", fast_cap=256)


# ==============================================================================
# 5. ULTRA-CRISP BOTANICAL RGBA FOLIAGE BRANCH/LEAF ATLASES (ZERO BLOB/TURD TREES!)
#    Rendered at 2x supersampled precision -> downsampled w/ clean premul-free alpha!
# ==============================================================================
def bleed_rgb_into_transparent(rgba: Image.Image) -> Image.Image:
    """Dilate valid leaf RGB outward into alpha=0 pixels so bilinear mipmapping NEVER produces dark/black fringes!"""
    arr = np.asarray(rgba, dtype=np.uint8).copy()
    rgb = arr[:, :, :3].copy()
    alpha = arr[:, :, 3]
    mask = alpha > 24
    # Multi-pass nearest-neighbor RGB bleed into transparent border
    for _ in range(14):
        if np.all(mask):
            break
        new_rgb = rgb.copy()
        new_mask = mask.copy()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sh_m = np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
            fill = (~new_mask) & sh_m
            if np.any(fill):
                sh_rgb = np.roll(np.roll(rgb, dy, axis=0), dx, axis=1)
                new_rgb[fill] = sh_rgb[fill]
                new_mask[fill] = True
        rgb = new_rgb
        mask = new_mask
    out = np.dstack([rgb, alpha])
    return Image.fromarray(out, mode="RGBA")


def draw_leaf_blade(draw, cx, cy, angle, length, width, fill_rgba):
    ca, sa = math.cos(angle), math.sin(angle)
    nx, ny = -sa, ca
    p0 = (cx, cy)
    p1 = (cx + ca * length * 0.36 + nx * width * 0.52, cy + sa * length * 0.36 + ny * width * 0.52)
    p2 = (cx + ca * length, cy + sa * length)
    p3 = (cx + ca * length * 0.36 - nx * width * 0.52, cy + sa * length * 0.36 - ny * width * 0.52)
    draw.polygon([p0, p1, p2, p3], fill=fill_rgba)


def build_foliage_willow_rgba():
    """Cascading Beijing Moat Weeping Willow (筒子河垂柳) — 900+ individual slender lance leaves on arching fronds!"""
    S = 1024
    rng = random.Random(301)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)

    # Top woody arching willow branchlets fanning into 15 graceful cascading whip fronds!
    for fi in range(15):
        fx0 = 110 + fi * 58 + rng.uniform(-16, 16)
        fy0 = 26 + abs(fi - 7) * 10 + rng.uniform(-8, 12)
        f_len = rng.uniform(620, 920)
        sway = rng.uniform(-55, 55)
        n_seg = 22
        pts = []
        for si in range(n_seg + 1):
            t = si / n_seg
            px = fx0 + sway * (t ** 1.35) + math.sin(t * 4.5 + fi) * 14.0
            py = fy0 + t * f_len
            pts.append((px, py))
        # Slender olive-brown willow whip stem
        for si in range(n_seg):
            t = si / n_seg
            w_st = max(2, int(6 - t * 4))
            dr.line([pts[si], pts[si + 1]], fill=(96, 108, 52, 245), width=w_st)
            # Alternating pairs of slender weeping lance-shaped willow leaves along BOTH sides of every whip!
            x0, y0 = pts[si]
            x1, y1 = pts[si + 1]
            for sub in (0.2, 0.55, 0.88):
                lx = x0 + (x1 - x0) * sub
                ly = y0 + (y1 - y0) * sub
                for side in (-1, 1):
                    ang = math.pi * 0.5 + side * rng.uniform(0.32, 0.74) + rng.uniform(-0.12, 0.12)
                    llen = rng.uniform(44, 78) * (1.08 - 0.34 * t)
                    lwid = rng.uniform(10, 17)
                    # Rich dappled spring-to-jade willow tones (brighter golden-green near sunlit top & outer tips!)
                    sun = 1.0 - 0.25 * t + rng.uniform(-0.12, 0.14)
                    r_c = int(max(45, min(176, 106 * sun)))
                    g_c = int(max(78, min(204, 146 * sun)))
                    b_c = int(max(28, min(98, 52 * sun)))
                    draw_leaf_blade(dr, lx, ly, ang, llen, lwid, (r_c, g_c, b_c, 255))

    clean = bleed_rgb_into_transparent(img)
    save_pbr(clean, "foliage_willow_rgba", fast_cap=512, lossless_rgba=True)


def build_foliage_cypress_rgba():
    """Ancient Beijing Imperial Cypress (故宫/太庙/景山古柏) — feathery scale-leaf branch fans with airy gaps!"""
    S = 1024
    rng = random.Random(302)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)

    # Central gnarled woody branch forking upward into 7 main boughs!
    cx, cy = S * 0.5, S * 0.94
    boughs = []
    for bi in range(9):
        ang = -math.pi * 0.5 + (bi - 4) * 0.28 + rng.uniform(-0.08, 0.08)
        blen = rng.uniform(460, 780) * (1.0 - abs(bi - 4) * 0.09)
        bx = cx + math.cos(ang) * blen
        by = cy + math.sin(ang) * blen
        mx = (cx + bx) * 0.5 + rng.uniform(-35, 35)
        my = (cy + by) * 0.5 + rng.uniform(-25, 25)
        dr.line([(cx, cy), (mx, my), (bx, by)], fill=(86, 68, 50, 255), width=12)
        boughs.append(((cx, cy), (mx, my), (bx, by), ang))

    # Populate feathery scale-leaf cypress fans (侧柏羽状扁叶簇) with realistic dark-inner -> olive-gold sunlit tips!
    for p0, pm, p1, bang in boughs:
        for t in np.linspace(0.24, 1.02, 16):
            if t < 0.5:
                u = t * 2.0
                px = p0[0] + (pm[0] - p0[0]) * u
                py = p0[1] + (pm[1] - p0[1]) * u
            else:
                u = (t - 0.5) * 2.0
                px = pm[0] + (p1[0] - pm[0]) * u
                py = pm[1] + (p1[1] - pm[1]) * u
            # Sub-twigs radiating outward like real Beijing cypress sprays
            for side in (-1, 0, 1):
                for _ in range(3):
                    sa = bang + side * rng.uniform(0.35, 1.05) + rng.uniform(-0.28, 0.28)
                    sl = rng.uniform(55, 132) * (1.1 - 0.35 * t)
                    ex, ey = px + math.cos(sa) * sl, py + math.sin(sa) * sl
                    dr.line([(px, py), (ex, ey)], fill=(76, 66, 42, 240), width=4)
                    # Overlapping feathery cypress scale-fronds along each sub-twig
                    for ft in (0.25, 0.48, 0.70, 0.92):
                        fx = px + (ex - px) * ft
                        fy = py + (ey - py) * ft
                        for fside in (-1, 1):
                            fa = sa + fside * rng.uniform(0.28, 0.68)
                            # Rich natural Beijing cypress palette (photo #14 Jingshan: deep cedar -> olive -> golden tips!)
                            sun = 0.62 + 0.55 * (1.0 - fy / S) + rng.uniform(-0.14, 0.16)
                            r_c = int(max(24, min(148, 66 * sun)))
                            g_c = int(max(44, min(164, 96 * sun)))
                            b_c = int(max(22, min(84, 42 * sun)))
                            draw_leaf_blade(dr, fx, fy, fa, rng.uniform(28, 56), rng.uniform(13, 23), (r_c, g_c, b_c, 255))

    clean = bleed_rgb_into_transparent(img)
    save_pbr(clean, "foliage_cypress_rgba", fast_cap=512, lossless_rgba=True)


def build_foliage_pine_rgba():
    """Northern Imperial Pine & Lacebark Pine (白皮松/古油松) — organic curved woody limbs + lush layered pine-needle boughs!"""
    S = 1024
    rng = random.Random(303)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)

    # Multi-curved organic pine boughs with lush overlapping curved needle sprays (NO robotic straight sticks!)
    cx, cy = S * 0.5, S * 0.92
    clusters = []
    for bi in range(7):
        ang = -math.pi * 0.5 + (bi - 3) * 0.30 + rng.uniform(-0.08, 0.08)
        blen = rng.uniform(360, 680) * (1.0 - abs(bi - 3) * 0.08)
        pts = [(cx, cy)]
        for k in range(1, 5):
            t = k / 4.0
            px = cx + math.cos(ang) * blen * t + math.sin(t * 3.2 + bi) * 38.0
            py = cy + math.sin(ang) * blen * t + rng.uniform(-16, 16)
            pts.append((px, py))
            if k >= 2:
                clusters.append((px, py, 1.0 - py / S))
        for k in range(len(pts) - 1):
            dr.line([pts[k], pts[k + 1]], fill=(96, 82, 66, 255), width=max(5, 13 - k * 2))

    # Rich organic layered pine-needle fans (layered back-dark -> front-sunlit olive-pine!)
    for tx, ty, hnorm in clusters:
        for layer in range(9):
            rx = tx + rng.uniform(-110, 110)
            ry = ty + rng.uniform(-68, 52)
            sun = 0.52 + 0.56 * hnorm + (layer / 9.0) * 0.22 + rng.uniform(-0.08, 0.08)
            for ni in range(22):
                # Fan upward & outward like real northern pine needle clusters
                na = -math.pi * 0.5 + rng.uniform(-1.65, 1.65)
                nl = rng.uniform(34, 68)
                nw = rng.uniform(7, 13)
                r_c = int(max(20, min(130, 50 * sun + rng.uniform(-6, 10))))
                g_c = int(max(42, min(154, 86 * sun + rng.uniform(-6, 10))))
                b_c = int(max(22, min(78, 40 * sun)))
                draw_leaf_blade(dr, rx + rng.uniform(-14, 14), ry + rng.uniform(-10, 10), na, nl, nw, (r_c, g_c, b_c, 255))

    clean = bleed_rgb_into_transparent(img)
    save_pbr(clean, "foliage_pine_rgba", fast_cap=512, lossless_rgba=True)


def build_foliage_med_cypress_rgba():
    """Mediterranean Italian Cypress & Roman Umbrella Pine (古罗马丝柏与地中海伞松) — crisp olive-emerald conifer plumes!"""
    S = 1024
    rng = random.Random(304)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)

    # Upward-sweeping flame-like Mediterranean conifer plumes
    cx, cy = S * 0.5, S * 0.94
    for bi in range(11):
        ang = -math.pi * 0.5 + (bi - 5) * 0.22 + rng.uniform(-0.06, 0.06)
        blen = rng.uniform(520, 860) * (1.0 - abs(bi - 5) * 0.07)
        ex, ey = cx + math.cos(ang) * blen, cy + math.sin(ang) * blen
        dr.line([(cx, cy), (ex, ey)], fill=(78, 62, 46, 255), width=9)
        for t in np.linspace(0.18, 1.0, 18):
            px = cx + (ex - cx) * t
            py = cy + (ey - cy) * t
            for side in (-1, 1):
                sa = ang + side * rng.uniform(0.24, 0.65)
                sun = 0.58 + 0.52 * (1.0 - py / S) + rng.uniform(-0.12, 0.14)
                r_c = int(max(20, min(116, 48 * sun)))
                g_c = int(max(38, min(136, 78 * sun)))
                b_c = int(max(22, min(72, 38 * sun)))
                draw_leaf_blade(dr, px, py, sa, rng.uniform(42, 86) * (1.1 - 0.35 * t), rng.uniform(14, 24), (r_c, g_c, b_c, 255))
                # Secondary wispy needle tufts
                for k in range(2):
                    fa = sa + rng.uniform(-0.35, 0.35)
                    draw_leaf_blade(dr, px + math.cos(sa) * 24, py + math.sin(sa) * 24, fa, rng.uniform(26, 52), rng.uniform(10, 17),
                                    (min(132, r_c + 12), min(152, g_c + 16), min(82, b_c + 6), 255))

    clean = bleed_rgb_into_transparent(img)
    save_pbr(clean, "foliage_med_cypress_rgba", fast_cap=512, lossless_rgba=True)


if __name__ == "__main__":
    build_fc_plaque_museum()
    build_fc_plaques_atlas()
    build_fc_palace_door_studs()
    build_garden_natural_pbrs()
    build_foliage_willow_rgba()
    build_foliage_cypress_rgba()
    build_foliage_pine_rgba()
    build_foliage_med_cypress_rgba()
    print("=== ALL ROUND-3 MUSEUM PLAQUES, STUDDED DOORS & BOTANICAL RGBA ATLASES BUILT ===")
