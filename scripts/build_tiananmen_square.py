"""Master Blender 5.2 builder for R16A Tiananmen Square 1:1 Architecture.

Usage:
  blender --background --factory-startup --python-exit-code 1 --python scripts/build_tiananmen_square.py
  blender --background --factory-startup --python-exit-code 1 --python scripts/build_tiananmen_square.py -- sq_great_hall

Build inputs: SQ_REFS (emblem), SQ_RELIEFS (ten photographed panels). See docs/R16A_天安门广场_双轮精修复核.md.
Outputs:
  - SQ_MASTER_DIR/sq_*.glb          (raw masters, this PC defaults to F:/3D素材/02_天安门广场/R16A/masters)
  - assets/models_opt/sq_*.glb      (18-bit Draco compressed runtime GLBs)
  - data/square_sockets.json        (exact 1:1 world coordinates of all Tripo3D / Astra sockets)
"""
from __future__ import annotations

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import sq_plaza_monument
import sq_memorial_zhengyang
import sq_great_hall
import sq_national_museum
from sq_core import PROJ

BUILDERS = {
    "sq_plaza_monument": sq_plaza_monument.build_all,
    "sq_memorial_zhengyang": sq_memorial_zhengyang.build_all,
    "sq_great_hall": sq_great_hall.build_all,
    "sq_national_museum": sq_national_museum.build_all,
}


def main() -> None:
    targets = []
    if "--" in sys.argv:
        targets = [a for a in sys.argv[sys.argv.index("--") + 1:] if a in BUILDERS]
    if not targets:
        targets = list(BUILDERS.keys())

    manifest_path = os.path.join(PROJ, "data", "square_sockets.json")
    existing = {}
    if os.path.exists(manifest_path):
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                existing = json.load(f)
        except Exception:
            existing = {}

    results = existing.get("modules", {})
    for name in targets:
        print(f"=== Building {name} ===", flush=True)
        info = BUILDERS[name]()
        results[name] = info

    # Add known Tiananmen Gate stone lion reference sockets (coordinated with Astra's tc_tiananmen.js)
    all_sockets = []
    for mod_name in BUILDERS:
        if mod_name in results:
            for s in results[mod_name].get("sockets", []):
                entry = dict(s)
                entry["module"] = mod_name
                all_sockets.append(entry)
    all_sockets.extend([
        {
            "name": "socket_sq_tiananmen_lion_w",
            "module": "tc_tiananmen (existing)",
            "world_xyz": [-38.5, 0.30, 1084.0],
            "rot_y_deg": 0.0,
            "recommended_size_xyz": [2.4, 3.6, 3.2],
            "note": "天安门金水桥西侧汉白玉大石狮挂点（待 fc_08_tiananmen_lion.glb）",
        },
        {
            "name": "socket_sq_tiananmen_lion_e",
            "module": "tc_tiananmen (existing)",
            "world_xyz": [38.5, 0.30, 1084.0],
            "rot_y_deg": 0.0,
            "recommended_size_xyz": [2.4, 3.6, 3.2],
            "note": "天安门金水桥东侧汉白玉大石狮挂点（待 fc_08_tiananmen_lion.glb）",
        },
    ])

    tot_tris = sum(v.get("triangles", 0) for v in results.values())
    tot_opt = sum(v.get("opt_kb", 0.0) for v in results.values())
    payload = {
        "anchor": "Tiananmen_platform center (0, 0, 1043.0), south wall Z=1061.53",
        "total_triangles": tot_tris,
        "total_opt_kb": round(tot_opt, 1),
        "modules": results,
        "sockets": all_sockets,
    }
    os.makedirs(os.path.dirname(manifest_path), exist_ok=True)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(f"=== ALL SQUARE GLBS DONE: {tot_tris:,} tris | {tot_opt:.1f} KB Draco | {len(all_sockets)} sockets ===", flush=True)


if __name__ == "__main__":
    main()
