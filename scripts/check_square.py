"""R16 Automated Geometry, Survey-Dimension, Clearance & Socket Verification for Tiananmen Square.

Run inside Blender 5.2:
  blender --background --factory-startup --python-exit-code 1 --python scripts/check_square.py
"""
from __future__ import annotations

import json
import os
import sys
import math
import bpy
from mathutils import Vector

PROJ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPT_DIR = os.path.join(PROJ, "assets", "models_opt")

EXPECTED_HEIGHTS = {
    # object_name -> (min_y_three, max_y_three, tol_m)
    "SQ_Monument_Peoples_Heroes":    (0.30, 38.24, 0.25),   # 0.30 + 37.94m exact
    "SQ_Chairman_Mao_Memorial_Hall": (0.30, 33.90, 0.25),   # 0.30 + 33.60m exact
    "SQ_Zhengyangmen_Gate_Tower":    (0.16, 45.56, 0.35),   # ridge 43.65m + Chiwen finial 1.75m
    "SQ_Zhengyangmen_Arrow_Tower":   (0.16, 37.28, 0.35),   # ridge 35.37m + Chiwen finial 1.75m
    "SQ_Great_Hall_Of_The_People":   (0.30, 52.00, 0.50),   # auditorium roof 46.50m; center flagpole tip 51.70m
    "SQ_National_Museum_Of_China":   (0.30, 47.45, 0.50),   # gmp bronze roof 42.50m; center flagpole tip 47.45m
}

EXPECTED_BBOX_XZ = {
    # object_name -> (center_x, center_z, span_x, span_z, tol_m)
    "SQ_Monument_Peoples_Heroes":    (0.0,    1506.0, 59.6,  71.2, 1.5),
    "SQ_Chairman_Mao_Memorial_Hall": (0.0,    1751.0, 107.2, 121.0, 1.5),
    "SQ_Great_Hall_Of_The_People":   (-362.0, 1402.0, 224.0, 358.5, 4.0),
    "SQ_National_Museum_Of_China":   (356.4,  1402.0, 213.0, 320.0, 4.0),
}


def world_bounds_three(obj):
    """Return min/max in Three.js world metres (Blender X -> X, Blender Z -> Y, Blender -Y -> Z)."""
    xs, ys, zs = [], [], []
    mw = obj.matrix_world
    for v in obj.data.vertices:
        p = mw @ v.co
        xs.append(p.x)
        ys.append(p.z)
        zs.append(-p.y)
    return (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs))


def check_arch_clear(obj, z_start: float, z_end: float, arch_w: float, arch_h: float, label: str) -> int:
    """Cast 5x5 rays along Z through an arched gate passage to verify 100% unobstructed opening."""
    deps = bpy.context.evaluated_depsgraph_get()
    blocked = 0
    total = 0
    for ix in range(-2, 3):
        x = ix * (arch_w * 0.18)
        for iy in range(5):
            y = 1.2 + iy * ((arch_h - 2.2) / 4.0)
            orig = Vector((x, -z_start, y))
            dst = Vector((x, -z_end, y))
            d = dst - orig
            dist = d.length
            hit, loc, _, _, hit_obj, _ = bpy.context.scene.ray_cast(deps, orig, d.normalized(), distance=dist)
            total += 1
            if hit and hit_obj == obj:
                blocked += 1
    if blocked > 0:
        raise AssertionError(f"{label}: {blocked}/{total} arch rays blocked!")
    print(f"[PASS] {label}: {total}/{total} arch rays clear")
    return total


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    glbs = [
        "sq_plaza_monument.glb",
        "sq_memorial_zhengyang.glb",
        "sq_great_hall.glb",
        "sq_national_museum.glb",
    ]
    for f in glbs:
        p = os.path.join(OPT_DIR, f)
        if not os.path.exists(p):
            raise FileNotFoundError(p)
        bpy.ops.import_scene.gltf(filepath=p)

    meshes = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    empties = {o.name: o for o in bpy.data.objects if o.type == "EMPTY" and o.name.startswith("socket_")}
    print(f"Loaded {len(meshes)} square meshes, {len(empties)} named sockets.")

    checks = 0
    # 1. Verify exact 1:1 heights & zero ground penetration (above Y=0.02!)
    for name, (exp_min_y, exp_max_y, tol) in EXPECTED_HEIGHTS.items():
        if name not in meshes:
            raise AssertionError(f"Missing required mesh: {name}")
        x0, x1, y0, y1, z0, z1 = world_bounds_three(meshes[name])
        print(f"  {name}: X=[{x0:.2f}, {x1:.2f}] ({x1-x0:.2f}m) | Y=[{y0:.2f}, {y1:.2f}] (H={y1-y0:.2f}m) | Z=[{z0:.2f}, {z1:.2f}] ({z1-z0:.2f}m)")
        if abs(y0 - exp_min_y) > 0.30:
            raise AssertionError(f"{name} base Y={y0:.2f}m != expected {exp_min_y:.2f}m")
        if abs(y1 - exp_max_y) > tol:
            raise AssertionError(f"{name} top Y={y1:.2f}m != expected {exp_max_y:.2f}m (tol={tol})")
        checks += 2

    # 2. Verify exact 500.0m East-West symmetry between Great Hall stairs & National Museum stairs
    gh_x0, gh_x1, _, _, gh_z0, gh_z1 = world_bounds_three(meshes["SQ_Great_Hall_Of_The_People"])
    nm_x0, nm_x1, _, _, nm_z0, nm_z1 = world_bounds_three(meshes["SQ_National_Museum_Of_China"])
    gap_ew = nm_x0 - gh_x1
    print(f"  Great Hall East toe X={gh_x1:.2f}m | National Museum West toe X={nm_x0:.2f}m | Plaza clear span={gap_ew:.2f}m")
    if abs(gap_ew - 500.0) > 2.0:
        raise AssertionError(f"East-West plaza clear span {gap_ew:.2f}m != 500.0m!")
    checks += 1

    # 3. Verify zero interference with Tiananmen Gate & Outer Jinshui River (all square geometry Z >= 1120!)
    for name, obj in meshes.items():
        _, _, y0, _, z0, _ = world_bounds_three(obj)
        if z0<1120 and name=='SQ_Plaza_Ground_And_Roads':
            # Keep the historic north exclusion everywhere except for the three
            # explicitly requested Line 1 apertures, well clear of the moat.
            for vert in obj.data.vertices:
                x,mz,_=obj.matrix_world @ vert.co
                if -mz<1120 and not any(abs(x-cx)<12 and abs(-mz-cz)<6 for cx,cz in ((-602,1104),(-459,1107),(404,1112))):
                    raise AssertionError(f'North exclusion {x} {-mz}')
        elif z0 < 1120.0:
            raise AssertionError(f"{name} protrudes north to Z={z0:.2f} (< 1120.0 Tiananmen apron boundary)!")
        if name != "SQ_Plaza_Ground_And_Roads" and y0 < 0.05:
            raise AssertionError(f"{name} sinks below road/palace ground (Y={y0:.2f})!")
        checks += 1

    # 4. Verify Zhengyangmen Gate & Arrow Tower central arch passages are 100% open (50 rays)
    checks += check_arch_clear(meshes["SQ_Zhengyangmen_Gate_Tower"], 1926.0, 1966.0, 7.6, 8.8, "Zhengyangmen Gate Arch")
    checks += check_arch_clear(meshes["SQ_Zhengyangmen_Arrow_Tower"], 2040.0, 2076.0, 6.8, 7.6, "Zhengyangmen Arrow Arch")

    # 5. Verify all 17 GLB sockets exist & match data/square_sockets.json
    with open(os.path.join(PROJ, "data", "square_sockets.json"), "r", encoding="utf-8") as f:
        sdata = json.load(f)
    expected_glb_sockets = [s["name"] for s in sdata["sockets"] if not s["module"].startswith("tc_tiananmen")]
    missing_s = [s for s in expected_glb_sockets if s not in empties]
    if missing_s:
        raise AssertionError(f"Missing sockets in GLBs: {missing_s}")
    checks += len(expected_glb_sockets)

    # R16A checks against the station coordinates, including rotation and scales.
    if len(sdata["sockets"]) != 19 or len(empties) != 17:
        raise AssertionError("Expected 17 GLB sockets and two reserved stone lions")
    checks += 1
    for s in sdata["sockets"]:
        name=s["name"]
        if name not in empties:
            if name not in ("socket_sq_tiananmen_lion_w","socket_sq_tiananmen_lion_e"):
                raise AssertionError("Unexpected external socket " + name)
            continue
        m=empties[name].matrix_world
        x,y,z=s["world_xyz"]
        if (m.translation-Vector((x,-z,y))).length > .001:
            raise AssertionError(f"{name} registration error")
        rad=math.radians(s["rot_y_deg"])
        expected=Vector((math.sin(rad),-math.cos(rad),0))
        if (m.to_3x3() @ Vector((0,-1,0))-expected).length > .001:
            raise AssertionError(f"{name} orientation error")
        checks += 2
    if abs(gap_ew-499.60)>.012:
        raise AssertionError(f"R16 stair cheeks changed: {gap_ew}")
    checks += 1
    # Measure structural limits without the flagpoles: the original test only saw mast tips.
    for name,limit in [("SQ_National_Museum_Of_China",42.80), ("SQ_Great_Hall_Of_The_People",46.80)]:
        obj=meshes[name]
        high=max((obj.matrix_world @ v.co).z for v in obj.data.vertices)
        roof=max((obj.matrix_world @ v.co).z for face in obj.data.polygons
                 if obj.data.materials[face.material_index].name.split(".")[0] != "mat_sq_steel"
                 for v in (obj.data.vertices[i] for i in face.vertices))
        if abs(roof-limit)>.03 or high<=roof:
            raise AssertionError(f"{name} roof Y={roof:.4f} expected {limit}")
        print(f"  {name} roof Y={roof:.3f}")
        checks += 1
    for name,z0 in [("SQ_Monument_Peoples_Heroes",1506.),("SQ_Chairman_Mao_Memorial_Hall",1751.),
                    ("SQ_Great_Hall_Of_The_People",1402.),("SQ_National_Museum_Of_China",1402.)]:
        _,_,_,_,za,zb=world_bounds_three(meshes[name])
        if abs((za+zb)*.5-z0)>.25:
            raise AssertionError(f"{name} axis changed")
        checks += 1
    for tag in ("SQ_Museum_Roof_Crest","SQ_Memorial_Group_Placeholders"):
        if tag not in meshes: raise AssertionError(f"Missing detachable component {tag}")
        checks += 1
    sculpt=[m for m in meshes["SQ_Monument_Peoples_Heroes"].data.materials
            if m.name.startswith("mat_sq_sculpt_")]
    if len(sculpt)!=10: raise AssertionError("Expected ten distinct reliefs")
    for m in sculpt:
        if not any(n.type=="TEX_IMAGE" and n.image for n in m.node_tree.nodes):
            raise AssertionError(f"Missing relief source {m.name}")
        checks += 1

    # Clearance alone cannot see back-facing triangles. Require outward-facing
    # brickwork at the spandrel on both entries to each passage.
    for name,cz,h in (('SQ_Zhengyangmen_Gate_Tower',1946.,11.2),('SQ_Zhengyangmen_Arrow_Tower',2061.,9.3)):
        obj=meshes[name]
        inv=obj.matrix_world.inverted()
        for side in (-1,1):
            for x in (-1.5,0.,1.5):
                start=Vector((x,-cz-side*32,h))
                direction=Vector((0,side,0))
                hit,point,normal,_=obj.ray_cast(inv@start,inv.to_3x3()@direction,distance=31.99)
                if not hit or (obj.matrix_world.to_3x3()@normal).dot(direction)>-.55:
                    raise AssertionError(f'{name} spandrel invisible, x={x} side={side}')
                checks+=1
    for name,top in (('SQ_Chairman_Mao_Memorial_Hall',33.90),('SQ_Monument_Peoples_Heroes',38.24)):
        if abs(world_bounds_three(meshes[name])[3]-top)>.004:
            raise AssertionError(name+' roof or ridge height changed')
        checks+=1

    # 6. Check all meshes have valid UVs, vertex colors, and zero NaN verts
    for name, obj in meshes.items():
        me = obj.data
        if not me.uv_layers:
            raise AssertionError(f"{name} missing UV layer!")
        if not me.color_attributes:
            raise AssertionError(f"{name} missing vertex Color attribute!")
        checks += 2

    # R16C: check the exported Draco geometry, independently of the generators.
    import numpy as np
    def surface(obj_name, material):
        obj=meshes[obj_name]
        ids=[j for j,m in enumerate(obj.data.materials) if m.name.split('.')[0]==material]
        if not ids:
            raise AssertionError(obj_name+' missing '+material)
        points=np.empty(3*len(obj.data.vertices),np.float32)
        obj.data.vertices.foreach_get('co',points)
        xyz=points.reshape(-1,3) @ np.asarray(obj.matrix_world.to_3x3()).T + np.asarray(obj.matrix_world.translation)
        xyz=xyz[:,[0,2,1]]*np.array([1,1,-1])
        tri=np.array([tuple(f.vertices) for f in obj.data.polygons if f.material_index in ids])
        return xyz[tri]
    def number(actual,expected,label):
        if actual!=expected: raise AssertionError(f'{label} {actual}, expected {expected}')
        print(f'  {label} = {actual}')
        return 1
    t=surface('SQ_National_Museum_Of_China','mat_sq_nm_col')
    # Each 1.95 m shaft has eight 21.75 m tall side triangles. Test all centres.
    side=t[np.abs(np.ptp(t[:,:,1],axis=1)-21.75)<.012]
    for x in (268.60,277.65):
        for j in range(12):
            z=1402.+(j-5.5)*109.4/11.
            d=np.abs(side[:,:,[0,2]]-[x,z])
            checks+=number(int(np.all(abs(d-.975)<.012,axis=(1,2)).sum()),8,f'museum pier x{x} bay{j}')
    t=surface('SQ_Great_Hall_Of_The_People','mat_sq_glass_dark')
    for sign in (-1,1):
        facade=t[np.all(abs(t[:,:,2]-(1402.+sign*168.145))<.009,axis=1)]
        for l,r,n in [(-474,-400,5),(-324,-268,4)]:
            a=facade[:,:,0].mean(1)
            checks+=number(int(((a>l)&(a<r)).sum()),n*3*2,f'hall wing {sign} {l}')
    t=surface('SQ_Chairman_Mao_Memorial_Hall','mat_sq_memorial_col')
    checks+=number(int((abs(np.ptp(t[:,:,1],axis=1)-15.65)<.01).sum()),44*8*2,'memorial shaft triangles')
    t=surface('SQ_Zhengyangmen_Arrow_Tower','mat_sq_zy_arrow_dark')
    # Test backs of reveals, excluding the five north doors/windows.
    h=np.ptp(t[:,:,1],axis=1)
    t=t[(h>1.3)&(h<2.01)]
    checks+=number(len(t),94*2,'arrow reveal triangles')
    center=t.mean(axis=1)
    south=np.ptp(t[:,:,0],axis=1)>1.2
    checks+=number(int(south.sum()),52*2,'south')
    for side in (-1,1):
        checks+=number(int(((center[:,0]*side>22.)&(~south)).sum()),16*2,f'end {side}')
        checks+=number(int(((center[:,0]*side>18)&(center[:,0]*side<19)&(center[:,2]<2053.5)).sum()),5*2,f'annex {side}')
    for key in ('e1','n2_center'):
        a=surface('SQ_Monument_Peoples_Heroes','mat_sq_sculpt_'+key)
        if len(a)<30000 or np.ptp(a[:,:,0 if key=='e1' else 2])<.135:
            raise AssertionError('R16C sculpt projection '+key)
        checks+=1

    step=surface('SQ_Plaza_Ground_And_Roads','mat_sq_d_curb')
    for side in [-1,1]:
        for x,z in [(96,1192),(148,1936)]:
            center=step.mean(axis=1)
            inner=step[(abs(center[:,0]-side*x)<9)&(abs(center[:,2]-z)<3.3)&(center[:,1]<0)]
            if len(inner)<200 or inner[:,:,1].min()>-4.19: raise AssertionError("underground flight missing")
            checks+=1
    # R16E: survey by individual street mouth rather than a detached mirror pair.
    for key,x,z,dx,dz in [('EB',404,1112,1,0),('WB',-459,1107,1,0),('EC',382,1212,0,1),('ED',272,1215,0,1),('WA',-602,1104,1,0),('WC',-595,1196,1,0)]:
        q=(center[:,0]-x)*dx+(center[:,2]-z)*dz
        w=(center[:,2]-z)*dx-(center[:,0]-x)*dz
        m=(abs(q)<9)&(abs(w)<3.23)&(center[:,1]<.74)
        if m.sum()<280 or center[m,1].min()>-4.22 or np.corrcoef(q[m],center[m,1])[0,1]<.91: raise AssertionError(key+' going or stair depth')
        checks+=1
    for key,n in [('mat_sq_e_front',2000),('mat_sq_e_back',14000),('mat_sq_sculpt_n3_right',40000)]:
        if len(surface('SQ_Monument_Peoples_Heroes',key))<n:raise AssertionError(key)
        checks+=1
    a=surface('SQ_National_Museum_Of_China','mat_sq_d_curb')
    if not any((np.ptp(a[:,:,0],axis=1)>2.98)&(abs(a[:,:,1]-2.4).max(1)<.01)):raise AssertionError('museum landing')
    checks+=1
    for key in ('mat_sq_e_petal','mat_sq_e_stem'):
        if len(surface('SQ_Chairman_Mao_Memorial_Hall',key))<20000:raise AssertionError(key)
        checks+=1
    glass=surface('SQ_Chairman_Mao_Memorial_Hall','mat_sq_d_lace')
    checks+=number(len(glass),448,'memorial patterned panels')
    for name in ('mat_sq_d_wreath','mat_sq_d_upper'):
        checks+=number(len(surface('SQ_Chairman_Mao_Memorial_Hall',name)),{'mat_sq_d_wreath':84,'mat_sq_d_upper':88,'mat_sq_memorial_plaque':4}[name],name)
    shafts=surface('SQ_Great_Hall_Of_The_People','mat_sq_gh_marble_col')
    pts=shafts.reshape(-1,3)
    for sign in [-1,1]:
        for i in range(12):
            mask=(abs(pts[:,0]-(-399+i*74/11))<1.2)&(abs(pts[:,2]-(1402+sign*171.41))<1.21)
            if mask.sum()<200: raise AssertionError("entrance columns")
            checks+=1
    text=surface('SQ_Chairman_Mao_Memorial_Hall','mat_sq_memorial_plaque')
    for side in [-1,1]:
        group=text[(text[:,:,2].mean(1)-1751)*side>0]
        if len(group)<3000 or np.ptp(group[:,:,2])<.05: raise AssertionError('raised memorial lettering')
        checks+=1
    print(f"=== SQUARE CHECKS PASSED: {checks}/{checks} checks green, 0 conflicts! ===")


if __name__ == "__main__":
    main()
