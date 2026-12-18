"""Recompress Rome and Beijing GLBs, including the palace tree instance transforms."""
import os
import bpy

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(PROJ, "assets", "models")
OPT_DIR = os.path.join(PROJ, "assets", "models_opt")
os.makedirs(OPT_DIR, exist_ok=True)


def compress_glb(fname):
    src = os.path.join(SRC_DIR, fname)
    dst = os.path.join(OPT_DIR, fname)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=dst,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_extras=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_vertex_color='ACTIVE',
        export_materials='EXPORT',
        export_image_format='NONE',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=18 if fname.startswith("fc_") else 14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=16 if fname.startswith("fc_") else 12,
        export_draco_color_quantization=10,
    )
    kb_in = os.path.getsize(src) / 1024.0
    kb_out = os.path.getsize(dst) / 1024.0
    ratio = (1.0 - kb_out / max(kb_in, 1e-6)) * 100.0
    print(f"[DRACO OK] {fname}: {kb_in:.1f} KB -> {kb_out:.1f} KB (-{ratio:.1f}%)")
    return kb_in, kb_out


def main():
    files = sorted([f for f in os.listdir(SRC_DIR) if f.endswith(".glb")])
    tot_in = 0.0
    tot_out = 0.0
    for f in files:
        a, b = compress_glb(f)
        tot_in += a
        tot_out += b
    print(f"=== DRACO TOTAL: {tot_in/1024:.2f} MB -> {tot_out/1024:.2f} MB (-{(1-tot_out/max(tot_in,1))*100:.1f}%) ===")


if __name__ == "__main__":
    main()
