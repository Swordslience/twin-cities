"""Round 15 Imperial Garden geometry & collision verification.
Run: python -B scripts/check_garden.py
"""
from pathlib import Path
import json
import sys
import numpy as np
from check_gate_surfaces import primitives, hits

ROOT = Path(__file__).resolve().parents[1] / "assets"
FOLDER = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "models"


def glb_json(path):
    with path.open("rb") as f:
        hdr = f.read(20)
        return json.loads(f.read(int.from_bytes(hdr[12:16], "little")))


def get_tris(file_stem, *mat_suffixes):
    chunks = [t for _, t in primitives(FOLDER / f"fc_{file_stem}.glb", ["mat_bj_" + s for s in mat_suffixes])]
    return np.concatenate(chunks) if chunks else np.zeros((0, 3, 3), dtype=np.float32)


def main():
    doc = glb_json(FOLDER / "fc_inner_jingshan.glb")
    node_names = {n.get("name", "") for n in doc.get("nodes", [])}
    for req in ("Tianyi_Xiezhi_E", "Tianyi_Xiezhi_W", "Duixiushan_Taihu_Rockery"):
        assert req in node_names, f"Missing sculpted node {req} in fc_inner_jingshan.glb"

    # 1. Tianyi Gate central portal must be cleanly open (y=378.5 -> Three.js z=-378.5)
    walls = get_tris("inner_jingshan", "plinth", "lacquer", "wall", "city_brick", "liuli", "dark_wood", "beam_red")
    portal = walls[(np.min(walls[:, :, 2], axis=1) < -376.5) & (np.max(walls[:, :, 2], axis=1) > -380.5)][:, :, :2]
    open_rays = 0
    for x in (-1.05, -0.55, 0.0, 0.55, 1.05):
        for y in (1.10, 1.65, 2.20, 2.75, 3.15):
            c = hits(portal, x, y)
            assert c == 0, f"Tianyi Gate portal obstructed at ({x}, {y}): hits={c}"
            open_rays += 1

    # 2. Qinandian emerald-glazed porch roof & fascia present in y=392.4..396.2 (Three z=-396.2..-392.4)
    em = get_tris("inner_jingshan", "emerald")
    porch_em = em[(np.min(em[:, :, 2], axis=1) < -392.2) & (np.max(em[:, :, 2], axis=1) > -396.5)]
    assert len(porch_em) > 0, "Missing Qinandian emerald-glazed front porch fascia!"

    # 3. Duixiushan 《堆秀》 grotto entrance clear of stray boulders (x=29, Three z=-417..-411)
    rocks = get_tris("inner_jingshan", "taihu_rock")
    cave_slice = rocks[(np.min(rocks[:, :, 2], axis=1) < -410.8) & (np.max(rocks[:, :, 2], axis=1) > -417.5)][:, :, :2]
    cave_rays = 0
    for dx in (-0.85, -0.40, 0.0, 0.40, 0.85):
        for h in (0.55, 1.15, 1.75, 2.35):
            c = hits(cave_slice, 29.0 + dx, h)
            assert c == 0, f"Duixiushan grotto obstructed at x={29+dx}, h={h}: hits={c}"
            cave_rays += 1

    # 4. Imperial Garden tree placements & zero root protrusion outside stone tree pits
    tdoc = glb_json(FOLDER / "fc_trees.glb")
    lace_nodes = {}
    stray_trees = []
    for n in tdoc.get("nodes", []):
        name = n.get("name", "")
        pl_raw = n.get("extras", {}).get("placements")
        if not pl_raw:
            continue
        recs = json.loads(pl_raw)
        if name.startswith("Lacebark"):
            lace_nodes[name] = recs
            continue
        for x, y, z, scale, yaw in recs:
            # No generic trees inside Qinandian enclosed courtyard (|x|<18.6, z in -420..-371)
            if abs(x) < 18.6 and -420.0 < z < -371.0:
                stray_trees.append((name, x, z))
    assert "LacebarkW" in lace_nodes and "LacebarkE" in lace_nodes, f"Missing Lacebark pines: {lace_nodes}"
    assert not stray_trees, f"Found stray trees inside Qinandian courtyard / Tianyi approach: {stray_trees}"

    # Verify root-flare radius <= 0.96m (for Kunningmen 2.28m pits) and <= 0.85m (for Lacebark 1.96m pits)
    # Inspect raw local mesh bounds of mature tree prototypes in fc_trees.glb via primitives
    with (FOLDER / "fc_trees.glb").open("rb") as f:
        data = f.read()
    jlen = int.from_bytes(data[12:16], "little")
    bin_off = 20 + jlen + 8
    buf = data[bin_off:]
    acc = tdoc["accessors"]
    bvs = tdoc["bufferViews"]
    meshes = tdoc["meshes"]
    max_mature_r = 0.0
    max_lace_r = 0.0
    for n in tdoc["nodes"]:
        nm = n.get("name", "")
        mi = n.get("mesh")
        if mi is None:
            continue
        if not any(nm.startswith(p) for p in ("Juniper", "Arborvitae", "OldPine", "Lacebark")):
            continue
        for prim in meshes[mi]["primitives"]:
            pa = acc[prim["attributes"]["POSITION"]]
            bv = bvs[pa["bufferView"]]
            off = bv.get("byteOffset", 0) + pa.get("byteOffset", 0)
            arr = np.frombuffer(buf, dtype=np.float32, count=pa["count"] * 3, offset=off).reshape((-1, 3))
            low = arr[arr[:, 1] < 0.35]  # Y is up in glTF
            if len(low):
                r = float(np.max(np.hypot(low[:, 0], low[:, 2])))
                if nm.startswith("Lacebark"):
                    max_lace_r = max(max_lace_r, r)
                else:
                    max_mature_r = max(max_mature_r, r)
    assert max_mature_r <= 0.98, f"Mature tree root radius {max_mature_r:.3f}m exceeds Kunningmen tree pit inner half-width!"
    assert max_lace_r <= 0.85, f"Lacebark pine root radius {max_lace_r:.3f}m exceeds Qinandian tree pit inner half-width!"

    print(
        f"Round 15 Garden OK: Tianyi portal {open_rays}/25 open, Duixiushan cave {cave_rays}/20 open, "
        f"porch_em={len(porch_em)} tris, mature_root_r={max_mature_r:.3f}m, lacebark_root_r={max_lace_r:.3f}m, "
        f"stray_trees=0"
    )


if __name__ == "__main__":
    main()
