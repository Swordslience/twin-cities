from meshio_f import glb,P,sys,np
e,r=map(P,sys.argv[1:3]);path='assets/fine/memorial-ne-medium.glb'
a,_=glb(e/path);b,save=glb(r/path)
# Undo the three misregistered R16F stamps only. The E mesh has the same index buffer.
assert np.array_equal(a('indices'),b('indices'))
eye=np.array([0,3.917,14]);forward=np.array([0,.6,-14]);forward/=np.linalg.norm(forward)
up=np.cross(np.array([1,0,0]),forward);rel=a('POSITION')-eye
z=rel@forward; f=405/np.tan(np.deg2rad(21));X=720+f*rel[:,0]/z;Y=405-f*(rel@up)/z
scope=np.zeros(len(z),bool)
for x,y,d in [(533,393,13.95),(486,439,13.53),(745,412,14)]:
 mask=((X-x)**2/18**2+(Y-y)**2/21**2<1)&(abs(z-d)<.35)
 print(x,mask.sum());scope|=mask
before=b('POSITION').copy()
# Neutralize earlier baked colour in this patch, retain original normals & skin relief.
b('POSITION')[scope]=a('POSITION')[scope]
b('POSITION')[scope,2]-=np.clip((a('COLOR_0')[scope,0]-1)*.0268,-.014,.012)
b('NORMAL')[scope]=a('NORMAL')[scope]
b('COLOR_0')[scope]=1+(a('COLOR_0')[scope]-1)*.12
print('changed',np.sum(np.any(before!=b('POSITION'),axis=1)),len(z))
assert np.array_equal(before[~scope],b('POSITION')[~scope])
P('corrected').mkdir(exist_ok=True);save(P('corrected/memorial-ne-medium.glb'))
