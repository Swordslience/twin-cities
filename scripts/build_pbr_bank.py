"""
Cinema 3-Channel PBR Texture Bank Synthesizer — Part ②《双城纪》
- Converts all 10 photorealistic weathered AI albedo textures into seamless 1024px 3-channel PBR sets
  (Diffuse + Sobel Tangent Normal + Micro-crevice Roughness) in WebP + PNG
- Derives Beijing weathered grey terracotta roof tiles (青灰筒瓦), imperial granite flagstones (青石御道),
  oxidized imperial bronze with verdigris (铜绿古铜), dark aged Roman timber, & geological Roman strata cutaway
- Synthesizes museum-authentic 2048x1024 Roman Lime-Plaster Wall Rental Advertisement Dipinto
  (《拉丁铭文集》第4卷第138号 / CIL IV 138: Insula Arriana Polliana — Primus)
- Synthesizes museum-authentic 1024x1024 Greco-Roman Domus Courtyard Stone Tesserae Mosaic
- Generates matching 512px fast campus iGPU texture pack in `assets/textures/pbr_fast/` automatically!
"""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PROJ = r"C:\Users\许伦华\.gemini\antigravity\scratch\lesson10_twin_cities"
PBR_DIR = os.path.join(PROJ, "assets", "textures", "pbr")
FAST_DIR = os.path.join(PROJ, "assets", "textures", "pbr_fast")
os.makedirs(PBR_DIR, exist_ok=True)
os.makedirs(FAST_DIR, exist_ok=True)

BRAIN_MAIN = r"C:\Users\许伦华\.gemini\antigravity\brain\46f7fe25-f82d-47d2-af46-799afd1c92d1"
BRAIN_CAIHUA = r"C:\Users\许伦华\.gemini\antigravity\brain\44bbd99a-b973-4a5d-98cb-f77fd38f71bc"

RAW_SOURCES = {
    "bj_cinnabar":      os.path.join(BRAIN_MAIN,   "cinnabar_palace_wood_albedo_1796813170630.jpg"),
    "bj_imperial_tile": os.path.join(BRAIN_MAIN,   "imperial_yellow_roof_tiles_albedo_1796813178080.jpg"),
    "bj_city_brick":    os.path.join(BRAIN_MAIN,   "ming_qing_beijing_brick_albedo_1796813187143.jpg"),
    "bj_hanbaiyu":      os.path.join(BRAIN_MAIN,   "imperial_hanbaiyu_marble_albedo_1796813188432.jpg"),
    "bj_dougong":       os.path.join(BRAIN_MAIN,   "forbidden_city_caihua_albedo_1796813227259.jpg"),
    "rm_travertine":    os.path.join(BRAIN_MAIN,   "roman_travertine_ashlar_albedo_1796813182229.jpg"),
    "rm_roman_brick":   os.path.join(BRAIN_MAIN,   "roman_opus_latericium_albedo_1796813172042.jpg"),
    "rm_basalt":        os.path.join(BRAIN_MAIN,   "roman_basalt_paving_albedo_1796813173289.jpg"),
    "rm_terracotta":    os.path.join(BRAIN_MAIN,   "roman_terracotta_tiles_albedo_1796813189882.jpg"),
    "rm_sewer_stone":   os.path.join(BRAIN_MAIN,   "cloaca_maxima_masonry_albedo_1796813198733.jpg"),
    "shared_timber":    os.path.join(BRAIN_MAIN,   "prehistoric_hand_hewn_timber_albedo_1796712440594.jpg"),
    "shared_strata":    os.path.join(BRAIN_MAIN,   "shaanxi_loess_strata_1796713011559.jpg"),
}


def sobel_normal_from_height(h: np.ndarray, strength: float = 3.5) -> np.ndarray:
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
    rgb = np.stack([
        (nx * inv * 0.5 + 0.5) * 255.0,
        (ny * inv * 0.5 + 0.5) * 255.0,
        (nz * inv * 0.5 + 0.5) * 255.0,
    ], axis=-1)
    return np.clip(rgb, 0, 255).astype(np.uint8)


def save_pbr_img(img: Image.Image, stem: str, quality: int = 90, fast_size: int = 512):
    """Save 1024px (or custom) cinema WebP + 512px fast classroom iGPU WebP."""
    img.save(os.path.join(PBR_DIR, f"{stem}.webp"), quality=quality, method=5)
    # Fast classroom pack: half resolution (capped at fast_size)
    w, h = img.size
    scale = min(1.0, fast_size / max(w, h))
    fw, fh = max(64, int(w * scale)), max(64, int(h * scale))
    img_fast = img.resize((fw, fh), Image.LANCZOS) if scale < 1.0 else img
    img_fast.save(os.path.join(FAST_DIR, f"{stem}.webp"), quality=82, method=4)
    print(f"[PBR OK] {stem}.webp ({w}x{h} -> fast {fw}x{fh})")


def make_seamless_array(a: np.ndarray, margin: float = 0.14) -> np.ndarray:
    h, w, _ = a.shape
    shifted = np.roll(np.roll(a, h // 2, axis=0), w // 2, axis=1)
    ty = np.linspace(0, 1, h, dtype=np.float32)
    tx = np.linspace(0, 1, w, dtype=np.float32)
    dy = np.minimum(ty, 1.0 - ty)
    dx = np.minimum(tx, 1.0 - tx)
    wy = 0.5 - 0.5 * np.cos(np.pi * np.clip(dy / margin, 0.0, 1.0))
    wx = 0.5 - 0.5 * np.cos(np.pi * np.clip(dx / margin, 0.0, 1.0))
    mask = (wy[:, None] * wx[None, :])[:, :, None]
    return np.clip(a * mask + shifted * (1.0 - mask), 0, 255)


def emit_pbr_triad(arr_rgb: np.ndarray, stem: str, norm_strength: float = 3.8,
                   rough_range=(0.68, 0.94), invert_rough: bool = False):
    diff_img = Image.fromarray(np.clip(arr_rgb, 0, 255).astype(np.uint8), mode="RGB")
    save_pbr_img(diff_img, f"{stem}_diff", quality=91)

    lum = (0.299 * arr_rgb[:, :, 0] + 0.587 * arr_rgb[:, :, 1] + 0.114 * arr_rgb[:, :, 2]) / 255.0
    lum_blur = np.asarray(
        Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4)),
        dtype=np.float32
    ) / 255.0
    height = 0.65 * lum + 0.35 * lum_blur
    norm_rgb = sobel_normal_from_height(height, strength=norm_strength)
    save_pbr_img(Image.fromarray(norm_rgb, mode="RGB"), f"{stem}_norm", quality=93)

    r_lo, r_hi = rough_range
    if invert_rough:
        rough = np.clip(r_lo + lum * (r_hi - r_lo), 0.12, 0.99)
    else:
        rough = np.clip(r_hi - lum * (r_hi - r_lo), 0.12, 0.99)
    rough_u8 = (rough * 255.0).astype(np.uint8)
    save_pbr_img(Image.fromarray(rough_u8, mode="L").convert("RGB"), f"{stem}_rough", quality=86)


def process_ai_photo(src_path: str, stem: str, size: int = 1024, norm_strength: float = 4.0,
                     rough_range=(0.68, 0.95), seamless: bool = True, invert_rough: bool = False):
    img = Image.open(src_path).convert("RGB").resize((size, size), Image.LANCZOS)
    a = np.asarray(img, dtype=np.float32)
    if seamless:
        a = make_seamless_array(a, margin=0.14)
    emit_pbr_triad(a, stem, norm_strength=norm_strength, rough_range=rough_range, invert_rough=invert_rough)
    return a


def derive_secondary_materials(imperial_tile_arr, city_brick_arr, travertine_arr, timber_arr, strata_arr):
    S = 1024
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    rng = np.random.default_rng(2026)

    # 1. Beijing Aged Grey Roof Tiles (青灰筒瓦 — derived directly from imperial tile photographic relief!)
    lum_t = (0.299 * imperial_tile_arr[:, :, 0] + 0.587 * imperial_tile_arr[:, :, 1] + 0.114 * imperial_tile_arr[:, :, 2])
    moss_var = 0.5 + 0.5 * np.sin(xx * 6.283 * 3.0 + np.cos(yy * 6.283 * 2.0) * 1.3)
    grey_tile = np.stack([
        lum_t * 0.48 + 14.0,
        lum_t * 0.50 + 16.0 + moss_var * 5.0,
        lum_t * 0.54 + 19.0,
    ], axis=-1)
    emit_pbr_triad(grey_tile, "bj_grey_tile", norm_strength=4.5, rough_range=(0.66, 0.94))

    # 2. Beijing Worn Imperial Courtyard Granite Flagstones (青石御道地砖)
    brick_rot = np.rot90(city_brick_arr, 1)
    # Create wider stately flagstone joint grid blended over natural stone texture
    gx = np.abs(np.sin(xx * math.pi * 6.0))
    gy = np.abs(np.sin(yy * math.pi * 6.0))
    joint = np.minimum(np.clip(gx / 0.045, 0.0, 1.0), np.clip(gy / 0.045, 0.0, 1.0))[:, :, None]
    stone_base = brick_rot * 0.62 + travertine_arr * 0.38
    lum_s = (0.3 * stone_base[:, :, 0] + 0.59 * stone_base[:, :, 1] + 0.11 * stone_base[:, :, 2])[:, :, None]
    flag = (stone_base * 0.45 + lum_s * np.array([0.55, 0.56, 0.58])) * (0.64 + 0.36 * joint)
    # Subtle dusty sand & faint dry moss in flagstone joints
    flag = flag * joint + np.array([62.0, 64.0, 56.0]) * (1.0 - joint)
    emit_pbr_triad(flag, "bj_flagstone", norm_strength=3.6, rough_range=(0.62, 0.92))

    # 3. Oxidized Imperial Bronze with Verdigris Patina (沧桑铜鼎/鸱尾氧化铜绿)
    patina_wave = (
        0.5
        + 0.25 * np.sin(xx * 6.283 * 4.0 + np.cos(yy * 6.283 * 3.0) * 1.8)
        + 0.18 * np.cos(xx * 6.283 * 9.0 - yy * 6.283 * 7.0)
        + 0.08 * rng.normal(0, 0.4, (S, S))
    )
    verd = np.clip((patina_wave - 0.56) * 2.6, 0.0, 0.78)[:, :, None]
    dark_bronze = np.array([76.0, 64.0, 44.0]) * (0.78 + 0.28 * (lum_s / 255.0))
    verdigris = np.array([68.0, 128.0, 108.0])
    bronze = dark_bronze * (1.0 - verd) + verdigris * verd
    emit_pbr_triad(bronze, "bj_bronze", norm_strength=3.0, rough_range=(0.32, 0.78))

    # 4. Aged Dark Roman & Chinese Interior Structural Timber (沧桑深色梁木/阁楼木架)
    dark_wood = np.stack([
        timber_arr[:, :, 0] * 0.58,
        timber_arr[:, :, 1] * 0.50,
        timber_arr[:, :, 2] * 0.44,
    ], axis=-1)
    emit_pbr_triad(dark_wood, "shared_dark_wood", norm_strength=4.6, rough_range=(0.72, 0.96))

    # 5. Deep Roman Geological Tuff & Archaeological Fill Strata Cutaway (罗马地下地质纵剖层!)
    band = 0.5 + 0.5 * np.sin(yy * math.pi * 7.0 + np.sin(xx * 6.283 * 2.0) * 0.45)
    strata_dark = np.stack([
        strata_arr[:, :, 0] * (0.58 + 0.22 * band),
        strata_arr[:, :, 1] * (0.52 + 0.18 * band),
        strata_arr[:, :, 2] * (0.48 + 0.16 * band),
    ], axis=-1)
    emit_pbr_triad(strata_dark, "rm_strata", norm_strength=5.2, rough_range=(0.82, 0.98))


def synthesize_roman_latin_rental_fresco(travertine_arr):
    """
    Synthesize 2048x1024 Museum-Authentic Pompeii / Rome Lime-Plaster Wall Rental Ad Dipinto!
    Exact verified Latin source: Corpus Inscriptionum Latinarum (CIL) IV 138
    (Textbook p.61《拉丁铭文集》第4卷第138号: Insula Arriana Polliana, Primus!)
    """
    W, H = 2048, 1024
    rng = np.random.default_rng(138)
    # Build weathered warm ochre-ivory Roman lime plaster base from travertine micro-grain
    base_tile = Image.fromarray(travertine_arr.astype(np.uint8)).resize((H, H), Image.LANCZOS)
    plaster_np = np.concatenate([np.asarray(base_tile, dtype=np.float32),
                                 np.asarray(base_tile.transpose(Image.FLIP_LEFT_RIGHT), dtype=np.float32)], axis=1)
    # Brighten gently to warm Roman sun-aged lime stucco (warm ivory-ochre, never sterile white!)
    plaster_np = np.clip(plaster_np * 0.42 + np.array([138.0, 122.0, 98.0]), 60, 232)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = xx / W, yy / H
    # Damp splash darkening along lower wall & dusty rainwater trickle from top
    damp_bot = np.clip((v - 0.72) / 0.28, 0.0, 1.0)[:, :, None]
    plaster_np = plaster_np * (1.0 - 0.34 * damp_bot) + np.array([76.0, 68.0, 54.0]) * (0.34 * damp_bot)
    # Subtle Roman Pompeian red dado trim band at very bottom & framed rectangular dipinto plaque!
    img = Image.fromarray(np.clip(plaster_np, 0, 255).astype(np.uint8), mode="RGB")
    draw = ImageDraw.Draw(img)

    # Classic Pompeian dark cinnabar-ochre border frame around the rental notice
    red_ink = (128, 34, 24)
    dark_ink = (52, 32, 24)
    draw.rectangle([76, 68, W - 76, H - 96], outline=red_ink, width=10)
    draw.rectangle([96, 88, W - 96, H - 116], outline=(156, 72, 46), width=4)

    # Load classic serif Windows font (Georgia / Times New Roman) for authentic Roman capital epigraphy!
    def load_serif(sz):
        for path in (r"C:\Windows\Fonts\georgia.ttf", r"C:\Windows\Fonts\timesbd.ttf", r"C:\Windows\Fonts\times.ttf"):
            if os.path.exists(path):
                return ImageFont.truetype(path, sz)
        return ImageFont.load_default()

    f_title = load_serif(92)
    f_sub   = load_serif(62)
    f_body  = load_serif(52)
    f_foot  = load_serif(44)

    lines = [
        ("INSVLA  ARRIANA  POLLIANA", f_title, red_ink, 138),
        ("CN · ALLEI  NIGIDI  MAI", f_sub, dark_ink, 260),
        ("LOCANTVR  EX  K · IVLIS  PRIMIS", f_body, red_ink, 368),
        ("TABERNAE  CVM  PERGVLIS  SVIS  ET", f_body, dark_ink, 456),
        ("CENACVLA  EQVESTRIA  ET  DOMVS", f_body, dark_ink, 542),
        ("CONDVCTOR  CONVENITO  PRIMVM", f_sub, red_ink, 650),
        ("CN · ALLEI  NIGIDI  MAI  SER ·  [ CIL IV · 138 ]", f_foot, dark_ink, 756),
    ]
    for txt, font, col_rgb, y_pos in lines:
        bbox = draw.textbbox((0, 0), txt, font=font)
        tw = bbox[2] - bbox[0]
        draw.text(((W - tw) // 2, y_pos), txt, fill=col_rgb, font=font)

    # Add realistic plaster hairline cracks & brush-stroke weathering wear over the painted letters!
    for ci in range(9):
        cx = int(rng.uniform(140, W - 140))
        cy = int(rng.uniform(80, H - 140))
        pts = [(cx, cy)]
        for s in range(14):
            cx += int(rng.uniform(-34, 34))
            cy += int(rng.uniform(12, 52))
            pts.append((cx, cy))
        draw.line(pts, fill=(84, 72, 58), width=3)

    arr = np.asarray(img, dtype=np.float32)
    # Blend faint plaster dust erosion over ink so it feels painted into aged lime stucco, NOT crisp digital print!
    dust = np.clip(rng.normal(1.0, 0.08, (H, W, 1)), 0.78, 1.15)
    flake_mask = (np.sin(u * 48.0) * np.cos(v * 34.0) + rng.normal(0, 0.45, (H, W)) > 1.38)[:, :, None]
    arr = np.where(flake_mask, plaster_np, arr * dust)
    arr = np.clip(arr, 0, 255)

    save_pbr_img(Image.fromarray(arr.astype(np.uint8), mode="RGB"), "rm_latin_fresco_diff", quality=93, fast_size=1024)
    lum = (0.3 * arr[:, :, 0] + 0.59 * arr[:, :, 1] + 0.11 * arr[:, :, 2]) / 255.0
    save_pbr_img(Image.fromarray(sobel_normal_from_height(lum, 2.8), mode="RGB"), "rm_latin_fresco_norm", quality=92, fast_size=512)
    save_pbr_img(Image.fromarray((np.clip(0.92 - lum * 0.14, 0.68, 0.96) * 255).astype(np.uint8), mode="L").convert("RGB"),
                 "rm_latin_fresco_rough", quality=86, fast_size=512)


def synthesize_roman_domus_mosaic():
    """Synthesize 1024x1024 weathered Greco-Roman Domus Courtyard Stone Tesserae Mosaic!"""
    S = 1024
    rng = np.random.default_rng(314)
    img = Image.new("RGB", (S, S), (206, 192, 166))
    draw = ImageDraw.Draw(img)

    dark_stone = (44, 42, 40)
    ochre_stone = (176, 128, 72)
    terra_stone = (146, 66, 48)
    cream_stone = (212, 198, 172)

    # Outer dark border bands + Greek key / geometric diamond frame
    draw.rectangle([28, 28, S - 28, S - 28], outline=dark_stone, width=22)
    draw.rectangle([76, 76, S - 76, S - 76], outline=terra_stone, width=16)
    draw.rectangle([118, 118, S - 118, S - 118], outline=dark_stone, width=14)

    # Geometric diamond motif along the border band
    step = 64
    for p in range(140, S - 140, step):
        for x, y in ((p, 52), (p, S - 52), (52, p), (S - 52, p)):
            draw.polygon([(x, y - 14), (x + 14, y), (x, y + 14), (x - 14, y)], fill=ochre_stone)

    # Central Mediterranean Compass Rosette inside Domus peristyle courtyard
    c = S // 2
    draw.ellipse([c - 280, c - 280, c + 280, c + 280], outline=dark_stone, width=18, fill=cream_stone)
    draw.ellipse([c - 230, c - 230, c + 230, c + 230], outline=ochre_stone, width=16)
    for k in range(12):
        ang = k * (math.pi / 6.0)
        x1 = c + int(math.cos(ang) * 215)
        y1 = c + int(math.sin(ang) * 215)
        ang_l = ang - 0.16
        ang_r = ang + 0.16
        xl, yl = c + int(math.cos(ang_l) * 110), c + int(math.sin(ang_l) * 110)
        xr, yr = c + int(math.cos(ang_r) * 110), c + int(math.sin(ang_r) * 110)
        col_fill = terra_stone if k % 2 == 0 else dark_stone
        draw.polygon([(c, c), (xl, yl), (x1, y1), (xr, yr)], fill=col_fill)
    draw.ellipse([c - 58, c - 58, c + 58, c + 58], fill=ochre_stone, outline=dark_stone, width=10)

    # Quantize into individual hand-cut stone tesserae tiles (10px squares + dusty mortar joints!)
    arr = np.asarray(img, dtype=np.float32)
    tile_sz = 12
    small = Image.fromarray(arr.astype(np.uint8)).resize((S // tile_sz, S // tile_sz), Image.BILINEAR)
    tess = np.asarray(small.resize((S, S), Image.NEAREST), dtype=np.float32)
    yy, xx = np.mgrid[0:S, 0:S]
    grout = ((xx % tile_sz == 0) | (yy % tile_sz == 0))[:, :, None]
    # Per-tessera subtle natural limestone tone variation
    cell_var = rng.normal(1.0, 0.055, (S // tile_sz + 1, S // tile_sz + 1, 1))
    var_map = cell_var[yy // tile_sz, xx // tile_sz]
    tess = np.clip(tess * var_map, 0, 255)
    mosaic = np.where(grout, np.array([104.0, 96.0, 82.0]), tess)
    emit_pbr_triad(mosaic, "rm_domus_mosaic", norm_strength=4.2, rough_range=(0.54, 0.88))


def main():
    # Process all 10 hero AI weathered textures + 2 shared photogrammetry textures
    process_ai_photo(RAW_SOURCES["bj_cinnabar"],      "bj_cinnabar",      norm_strength=4.2, rough_range=(0.56, 0.88))
    imp_tile = process_ai_photo(RAW_SOURCES["bj_imperial_tile"], "bj_imperial_tile", norm_strength=4.6, rough_range=(0.38, 0.78))
    city_brk = process_ai_photo(RAW_SOURCES["bj_city_brick"],    "bj_city_brick",    norm_strength=4.8, rough_range=(0.74, 0.96))
    process_ai_photo(RAW_SOURCES["bj_hanbaiyu"],      "bj_hanbaiyu",      norm_strength=3.6, rough_range=(0.52, 0.86))
    process_ai_photo(RAW_SOURCES["bj_dougong"],       "bj_dougong",       norm_strength=3.4, rough_range=(0.58, 0.88))

    trav     = process_ai_photo(RAW_SOURCES["rm_travertine"],    "rm_travertine",    norm_strength=4.8, rough_range=(0.70, 0.95))
    process_ai_photo(RAW_SOURCES["rm_roman_brick"],   "rm_roman_brick",   norm_strength=4.8, rough_range=(0.74, 0.96))
    process_ai_photo(RAW_SOURCES["rm_basalt"],        "rm_basalt",        norm_strength=5.0, rough_range=(0.56, 0.92))
    process_ai_photo(RAW_SOURCES["rm_terracotta"],    "rm_terracotta",    norm_strength=4.6, rough_range=(0.68, 0.94))
    process_ai_photo(RAW_SOURCES["rm_sewer_stone"],   "rm_sewer_stone",   norm_strength=5.2, rough_range=(0.36, 0.88))

    timber = np.asarray(Image.open(RAW_SOURCES["shared_timber"]).convert("RGB").resize((1024, 1024), Image.LANCZOS), dtype=np.float32)
    timber = make_seamless_array(timber)
    strata = np.asarray(Image.open(RAW_SOURCES["shared_strata"]).convert("RGB").resize((1024, 1024), Image.LANCZOS), dtype=np.float32)
    strata = make_seamless_array(strata)

    derive_secondary_materials(imp_tile, city_brk, trav, timber, strata)
    synthesize_roman_latin_rental_fresco(trav)
    synthesize_roman_domus_mosaic()
    print("=== TWIN CITIES 17-SET 3-CHANNEL PBR + FAST PACK COMPLETE ===")


if __name__ == "__main__":
    main()
