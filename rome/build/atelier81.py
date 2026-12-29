# Blender 5.2. All dimensions in local metres, Z up.
import bpy, bmesh, math, os, json, struct, numpy as np
from mathutils import Vector
from pathlib import Path
P=Path(__file__).parent
os.chdir(P)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
def mat(name,c,m,r):
    t=bpy.data.materials.new(name)
    t.diffuse_color=(*c,1)
    t.metallic=m
    t.roughness=r
    t.use_nodes=True
    b=t.node_tree.nodes.get('Principled BSDF')
    for key,val in [('Metallic',m),('Roughness',r),('Base Color',(*c,1))]: b.inputs[key].default_value=val
    return t
bronze=mat('Cast bronze',(.46,.26,.103),.84,.315)
stone=mat('Ivory travertine',(.52,.46,.39),0,.59)
def link(name,v,f,m):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(v,[],f)
    geo.update()
    obj=bpy.data.objects.new(name,geo)
    s.collection.objects.link(obj)
    geo.materials.append(m)
    return obj
def apply(ob,mod):
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.modifier_apply(modifier=mod.name)
def savegeo(ob,name,isRock=False):
    g=ob.data
    g.calc_loop_triangles()
    n=len(g.vertices)
    pos=np.empty(n*3,np.float32)
    g.vertices.foreach_get('co',pos)
    pos=pos.reshape(-1,3)
    f=np.empty(3*len(g.loop_triangles),np.int32)
    g.loop_triangles.foreach_get('vertices',f)
    f=f.reshape(-1,3)
    norm=np.empty(3*n,np.float32)
    g.vertices.foreach_get('normal',norm)
    norm=norm.reshape(-1,3)
    if isRock:
        p=pos[f]
        norm=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
        norm/=np.maximum(np.linalg.norm(norm,axis=1)[:,None],1.e-10)
        norm=np.repeat(norm,3,axis=0)
        pos=p.reshape(-1,3)
        f=np.arange(len(pos),dtype=np.int32).reshape(-1,3)
        shade=np.ones(len(pos),np.float32)
    else:
        # Concavity at cast folds and contacts from the welded vertex rings
        edges=np.empty(2*len(g.edges),np.int32)
        g.edges.foreach_get('vertices',edges)
        a,b=edges.reshape(-1,2).T
        e=pos[b]-pos[a]
        e/=np.maximum(.0002,np.linalg.norm(e,axis=1))[:,None]
        m=np.bincount(np.r_[a,b],minlength=n).clip(min=1)
        ao=(np.bincount(a,np.sum(e*norm[a],axis=1),minlength=n)-np.bincount(b,np.sum(e*norm[b],axis=1),minlength=n))/m
        ao=ao.clip(-.12,.35)
        for _ in range(3):
            ao=ao*.38+.62*(np.bincount(a,ao[b],minlength=n)+np.bincount(b,ao[a],minlength=n))/m
        shade=np.clip(1.0-ao*2.65,.44,1.14)
        # Smooth only the light response, keeping the GLB silhouette exactly.
        for _ in range(2 if name=='cast255000' else 1):
            nb=np.stack([(np.bincount(a,norm[b,i],minlength=n)+np.bincount(b,norm[a,i],minlength=n))/m for i in range(3)],axis=1)
            keep=np.clip((np.sum(nb*norm,axis=1)-.68)*2,0,.58)[:,None]
            norm=norm*(1-keep)+nb*keep
            norm/=np.maximum(1.e-8,np.linalg.norm(norm,axis=1))[:,None]
        foot=[np.min(pos[(pos[:,0]>=lo)&(pos[:,0]<hi),2]) for lo,hi in [(-8,-1.5),(-1.5,2),(2,5)]]
        print('Seat test | ball, feet',foot,flush=True)
        assert all(4.80<h<4.948 for h in foot)
        print('Sculpt',name, len(pos),len(f),pos.min(axis=0),pos.max(axis=0),flush=True)
    assert np.isfinite(pos).all() and np.isfinite(norm).all()
    np.column_stack((pos,norm,shade)).astype('<f4').tofile(name+'.v')
    f.astype('<u4').tofile(name+'.i')
b=Path(os.environ['GLB']).read_bytes()
length=int.from_bytes(b[12:16],'little')
source=json.loads(b[20:20+length])
v=np.frombuffer(b,dtype='<f4',count=source['accessors'][0]['count']*3,offset=length+28+source['bufferViews'][0]['byteOffset']).reshape(-1,3)
# Reuse the silhouette-preserving reductions of this GLB. Do not import its UVs or images.
for goal in (26000,121000,255000):
    f=np.fromfile('indices%d.bin'%goal,dtype='<u4').reshape(-1,3)
    old,idx=np.unique(f,return_inverse=True)
    points=v[old]
    pts,weld=np.unique(points,axis=0,return_inverse=True)
    faces=weld.ravel()[idx.ravel()].reshape(-1,3)
    # The truncated sloping cap is fused to the elbow. Cut inside its footprint.
    x,y,z=pts.T
    clip=(x>.224)&(y<.5941)&(z<.146)&(y>.41)
    faces=faces[~np.any(clip[faces],axis=1)]
    xyz=pts[:,[0,2,1]]*np.array([28.75,-28.75,28.75])
    xyz[:,2]+=4.826
    ob=link('Sol | %d'%goal,xyz.tolist(),faces.tolist(),bronze)
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm,geom=[p for p in bm.verts if not p.link_faces],context='VERTS')
    # UV splits were welded by exact position above.
    edge=[p for p in bm.verts if p.is_boundary and 6.40<p.co.x<9.77 and -4.19<p.co.y<.2 and 21.36<p.co.z<22.33]
    for p in edge:
        p.co.z=21.896
    print('Joined elbow to impost',goal,len(edge),flush=True)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(ob.data)
    bm.free()
    # Preserve body, fingers, crown, rudder and sphere at their original coordinates.
    savegeo(ob,'cast%d'%goal)
    ob.hide_set(goal!=255000)
    ob.hide_render=goal!=255000
verts=[];faces=[]
def mould(x,y,b,d,profile):
    start=len(verts)
    for j,(h,dd) in enumerate(profile):
        a=b/2+dd;t=d/2+dd
        verts.extend([(x+u,y+v,h) for u,v in [(-a,-t),(a,-t),(a,t),(-a,t)]])
        if not j: faces.append((start+3,start+2,start+1,start))
        else:
            c=start+4*j
            for i in range(4):
                k=(i+1)%4
                faces.append((c-4+i,c-4+k,c+k,c+i))
    faces.append(tuple(range(len(verts)-4,len(verts))))
mould(0,0,21.21,9.32,[(-1.085,.88),(-.54,.88),(-.485,.813),(-.452,.65),(-.39,.65),(-.33,.715),(-.18,.715),(-.119,.53),(-.065,.36),(.045,.28),(.094,.07),(.124,0),(3.856,0),(3.91,.061),(3.976,.164),(4.062,.164),(4.118,.29),(4.208,.35),(4.228,.436),(4.313,.436),(4.34,.342),(4.43,.342),(4.495,.587),(4.575,.716),(4.775,.716),(4.948,.646)])
mould(8.075,-1.765,2.04,2.47,[(4.943,.456),(5.086,.456),(5.12,.391),(5.175,.28),(5.241,.28),(5.36,.14),(5.408,.116),(5.475,.012),(20.798,0),(20.858,.055),(20.928,.055),(20.958,.102),(21.038,.102),(21.064,.064),(21.138,.064),(21.198,.147),(21.298,.25),(21.352,.34),(21.413,.34),(21.448,.28),(21.517,.28),(21.558,.409),(21.615,.483),(21.845,.483),(21.958,.439)])
base=link('Elbow pier | level abacus and stepped plinth',verts,faces,stone)
bevel=base.modifiers.new('Dressed edges','BEVEL')
bevel.width=.018
bevel.segments=3
bevel.limit_method='ANGLE'
bevel.angle_limit=.33
bevel.use_clamp_overlap=True
apply(base,bevel)
savegeo(base,'pier',True)
if Path('weir81.py').exists():exec(Path('weir81.py').read_text('utf8'))
s.render.engine='BLENDER_EEVEE_NEXT' if bpy.app.version<(5,0,0) else 'CYCLES'
s.world=bpy.data.worlds.new('Overcast')
s.world.color=(.4,.45,.55)
bpy.ops.object.light_add(type='AREA',location=(-10,-16,35))
l=bpy.context.object
l.data.energy=7800
l.data.shape='DISK'
l.data.size=13
l.rotation_euler=(Vector((0,0,19))-l.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.6,-51,3.))
cam=bpy.context.object
cam.data.lens=43
cam.rotation_euler=(Vector((0,0,16.6))-cam.location).to_track_quat('-Z','Y').to_euler()
s.camera=cam
s.render.resolution_x=1080
s.render.resolution_y=1350
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_perspective='CAMERA'
        a.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Sol81.blend'),compress=True)

