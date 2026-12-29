const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
module.exports=function(dir){
 const path=dir+'/plaza.js';let s=read(path);
 const change=(a,b)=>{if(!s.includes(a))throw Error('missing '+a);s=s.replace(a,()=>b)};
 change('const jetBase=',read('spill.glsl.js')+'\nconst jetBase=');
 change(' const boxTop=',read('stream81.inc').replace('BLENDER_TRACKS',read('weir.json'))+'\n const boxTop=');
 change('cone.visible=fr.intersectsBox(boxTop);','veil.visible=cone.visible=fr.intersectsBox(boxTop);beads.visible=cone.visible&&Math.hypot(cam.position.x+119,cam.position.y+31,cam.position.z-9)<62;');
 change('new T.Vector3(-122.6,-34.6,4.),new T.Vector3(-115.4,-27.4,14.2)','new T.Vector3(-123.1,-35.1,3.8),new T.Vector3(-114.9,-26.9,14.35)');
 change('float travel=1.52*h-t;','float travel=1.32*h-t;');
 change('vec3 wetStone=bed*vec3(.68,.78,.82);','vec3 wetStone=bed*vec3(.65,.745,.801);');
 change('float wet=.18+.53*film+.21*thread+.12*slip+.06*top;', 'float wet=.26+.085*film+.035*thread+.03*slip+.03*top;');
 change('.35*flash+.11*thread+.069*max(0.,rip)+1.16*sparkle','.066*flash+.023*thread+.012*max(0.,rip)+.58*sparkle');
 change('vec3 water=mix(wetStone,sky*lit*sqrt(exposure),.12+.27*sh+.34*grazing);','vec3 water=mix(wetStone,sky*lit*sqrt(exposure),.072+.14*sh+.30*grazing);');
 fs.writeFileSync(path,s)
}
