import * as THREE from '../vendor/three/build/three.module.js';

const V=THREE.Vector3, TAU=2*Math.PI;
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// Several independently bending shoots per cell. Empty space goes right
// through to other branches. Leaf tips taper and face the ground.
function sprigs(fast){
  const canvas=document.createElement('canvas'),r=random(3312);
  canvas.width=2048;canvas.height=2048;
  const p=canvas.getContext('2d');
  const palette=['#93a448','#b8c56a','#84943f','#b1bb4a','#8da347','#b3c771','#8f9c44','#c9d475'];
  const leaf=(x,y,a,w,h)=>{
    p.save();p.translate(x,y);p.rotate(a);
    p.fillStyle=palette[Math.floor(r()*palette.length)];
    p.beginPath();p.moveTo(0,0);p.bezierCurveTo(w*.83,h*.15,w*.24,h*.58,-w*.24,h);
    p.bezierCurveTo(-w*.02,h*.68,-w*.99,h*.17,0,0);p.fill();
    p.strokeStyle='rgba(247,246,159,.34)';p.lineWidth=1.32;
    p.beginPath();p.moveTo(0,0);p.lineTo(-w*.12,h*.8);p.stroke();
    p.restore();
  };
  for(let j=0;j<4;j++){
    p.save();p.translate(j*512,0);
    const strands=[6,5,8,4][j];
    for(let k=0;k<strands;k++){
      const b=(k/(strands-1)-.5)*(315+r()*34),length=k===0?1930:845+r()*1040;
      const f=r()*4;
      const path=y=>256+b*(1-Math.exp(-y*.0048))+Math.sin(f+y*.011)*16+Math.sin(f+y*.024)*5;
      p.strokeStyle=k%2?'#786334':'#6d742a';p.lineWidth=3.9;
      p.beginPath();for(let y=0;y<=length;y+=8)p.lineTo(path(y),y);p.stroke();
      let side=1;
      for(let y=6+r()*37;y<length;y+=14+r()*21){
        const t=y/length,angle=side*(.24+.91*r())*(1-t*.44);
        if(r()>.12)leaf(path(y),y,angle,11+r()*14,(62+r()*61)*(1-.26*t));
        side*=-1;
      }
      leaf(path(length),length,r()-.5,14,85);
    }
    p.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=fast?2:6;
  return tex;
}

function shape(){
  const positions=[],uvs=[],colors=[],indices=[],flex=[];
  function vertex(v,u,t,c,bend=0){
    positions.push(v.x,v.y,v.z);uvs.push(u,t);colors.push(c[0],c[1],c[2]);flex.push(bend);
  }
  function quad(i,j,k,l){indices.push(i,j,k,j,l,k)}
  function geometry(){
    const g=new THREE.BufferGeometry();
    for(const [name,values,len] of [['position',positions,3],['uv',uvs,2],['color',colors,3],['flex',flex,1]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(values,len));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    g.boundingSphere.radius+=.54;
    return g;
  }
  return {vertex,quad,geometry,size:()=>flex.length};
}

function willow(kind,level){
  const wood=shape(),crown=shape(),rand=random(1817+kind*723);
  const fine=level===0,far=level===2;
  const across=[1.04,.94,1.14,.99,.9][kind];
  const height=[10.58,11.32,9.77,10.36,11.08][kind];
  const radial=(angle,dist,y)=>new V(Math.cos(angle)*dist,y,Math.sin(angle)*dist);
  function limb(curve,start,end,n,steps,base=false){
    curve.arcLengthDivisions=steps*2;
    const index=wood.size(),frames=curve.computeFrenetFrames(steps,false),length=curve.getLength();
    for(let j=0;j<=steps;j++){
      const f=j/steps,center=curve.getPointAt(f);
      const size=start*(1-f)+end*f;
      for(let i=0;i<=n;i++){
        const a=i/n*TAU,flare=base?Math.exp(-f*11.5)*(.77+.32*Math.sin(a*6)):0;
        const r=size*(1+.068*Math.sin(a*4+f*2)+flare);
        const v=center.clone().addScaledVector(frames.normals[j],Math.cos(a)*r).addScaledVector(frames.binormals[j],Math.sin(a)*r);
        const c=.79+.14*Math.cos(a*5+f)+.12*f;
        wood.vertex(v,i/n*Math.max(.15,start*3.35),-length*f*.48,[c,c*.96,c*.89]);
        if(i<n&&j<steps){
          const k=index+j*(n+1)+i;wood.quad(k,k+1,k+n+1,k+n+2);
        }
      }
    }
  }
  const tilt=[.76,-.43,.71,-.27,.34][kind];
  const main=new THREE.CatmullRomCurve3([new V(0,-.35,0),new V(.09,.83,.05),new V(-tilt*.27,2.08,.14),new V(tilt*.42,3.55,-.29),new V(tilt,5,-.17),new V(.21,6.48,.32),new V(.53,8.16,0)]);
  limb(main,.388,.081,far?7:14,far?8:24,true);

  function cascade(origin,angle,span,drop,width,curl,tint,cell){
    const n=far?3:fine?8:5,k=crown.size();
    for(let i=0;i<=n;i++){
      const t=i/n;
      const travel=span*(1-Math.exp(-t*5.6))+.08*Math.sin(t*4.92)*t;
      const v=origin.clone().add(radial(angle+curl*t,travel,-drop*t+.205*Math.sin(t*5.65)));
      const w=width*(.67+.28*Math.sin(t*Math.PI)+.18*t);
      const a=angle+.91+.48*Math.sin(curl*12+t*3);
      const across=radial(a,w,.04*Math.sin(t*5));
      const light=tint*(.73+.35*t+.29*Math.cos(t*6.28));
      const col=[light*.84,light*1.03,light*.67];
      const flex=t*t*.77+t*.26;
      crown.vertex(v.clone().sub(across),(cell+.006)*.25,1-t,col,flex);
      crown.vertex(v.clone().add(across),(cell+.994)*.25,1-t,col,flex);
      if(i<n)crown.quad(k+2*i,k+2*i+1,k+2*i+2,k+2*i+3);
    }
  }
  // The very same fork positions and lengths are used at every level.
  for(let i=0;i<13;i++){
    const t=i/12,a=i*2.4+.54*rand()+kind*1.54;
    const r=(3.85+rand()*1.26-2.6*t**3)*across;
    const top=height*(.60+.31*t)+rand()*.73;
    const base=main.getPointAt(.30+t*.48);
    const high=radial(a-.21,r*.68,top-.3);
    const tip=radial(a,r,top-.95);
    const axis=new THREE.CatmullRomCurve3([base,base.clone().lerp(high,.45).add(radial(a+.4,.52,.35)),high,tip]);
    limb(axis,.202-.073*t,.022,far?4:fine?9:6,far?5:fine?13:8);
    for(let j=0;j<5;j++){
      const side=j%2===0?-1:1,alpha=a+side*(.13+rand()*.51);
      const start=axis.getPointAt(.36+.132*j);
      const end=radial(alpha,r*(.7+.36*rand()),top+.71*rand()-.38);
      const bend=start.clone().lerp(end,.53).add(radial(alpha+.46,.26,.51+rand()*.67));
      const stem=new THREE.QuadraticBezierCurve3(start,bend,end);
      if(!far)limb(stem,.079-.008*j,.009,fine?6:4,fine?7:4);
      stem.arcLengthDivisions=16;
      const max=top*(.35+.55*rand())*(1-.41*t);
      for(let l=0;l<10;l++){
        const f=.33+.66*rand(),from=stem.getPoint(f);
        const theta=alpha+rand()*2.48-1.24;
        const length=.48+rand()*.93;
        const curl=rand()*.8-.4;
        const drop=Math.min(from.y-.79-rand()*.84,max*(.29+.91*rand()));
        const w=.188+rand()*.199;
        const tint=(.47+rand()*.66)*(.77+.23*t)*(.7+.33*f);
        const cell=Math.floor(rand()*4);
        if(l<(far?2:fine?10:6))cascade(from,theta,length,drop,w*(far?2.6:fine?1:1.33),curl,tint,cell);
      }
    }
  }
  return [wood.geometry(),crown.geometry()];
}
export function createWillows(root,anchors,bank,fast){
  const clock={value:0},leafTex=sprigs(fast);
  const barkNorm=bank.materials.mat_bj_pine_bark?.normalMap||null;
  const bark=new THREE.MeshStandardMaterial({
    map:bank.willow,
    normalMap:fast?null:barkNorm,
    normalScale:new THREE.Vector2(1.25,1.25),
    roughness:.88,
    envMapIntensity:.92,
    side:THREE.DoubleSide,
    vertexColors:true,
    color:new THREE.Color(2.65,2.48,2.24),
  });
  if(!fast){
    bark.onBeforeCompile=s=>{
      s.vertexShader='varying float vBarkY;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vBarkY=position.y;');
      s.fragmentShader='varying float vBarkY;\n'+s.fragmentShader
        .replace('#include <map_fragment>',`
          #include <map_fragment>
          float collar=1.-smoothstep(-.05,.82,vBarkY);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.66,.52),collar*.65);
        `)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          #if NUM_HEMI_LIGHTS > 0
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*hemisphereLights[0].skyColor*.28;
          #endif
        `);
    };
  }
  const leaves=fast
    ? new THREE.MeshLambertMaterial({
        map:leafTex,side:THREE.DoubleSide,vertexColors:true,alphaTest:.29,
        emissiveMap:leafTex,emissive:0x35412b,emissiveIntensity:.45
      })
    : new THREE.MeshStandardMaterial({
        map:leafTex,side:THREE.DoubleSide,vertexColors:true,alphaTest:.29,
        color:new THREE.Color(.78,.82,.72),
        roughness:.76,metalness:0,envMapIntensity:.68,
      });
  const depth=new THREE.MeshDepthMaterial({map:leafTex,alphaTest:.29,side:THREE.DoubleSide,depthPacking:THREE.RGBADepthPacking});
  for(const mat of [leaves,depth]){
    mat.onBeforeCompile=s=>{
      s.uniforms.tWillow=clock;
      s.vertexShader='uniform float tWillow; attribute float flex;\n'+s.vertexShader.replace('#include <begin_vertex>',[
        '#include <begin_vertex>',
        'vec3 site=(instanceMatrix*vec4(position,1.)).xyz;',
        'float pulse=tWillow*1.18+site.x*.65+site.z*.31+position.y*.37;',
        'float wind=sin(pulse)*.21 + sin(.54*pulse+site.z*.51)*.11 + sin(2.23*pulse)*.034;',
        'transformed+=vec3(wind,.42*wind*wind,.46*wind+.039*sin(pulse*1.48))*flex;'
      ].join('\n'));
      if(mat===leaves){
        // Light filtering through a thin leaf also reaches its underside.
        s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n normal=normalize(normal*.51+mat3(viewMatrix)*vec3(0.,.85,0.));');
        if(!fast){
          s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`
            #include <lights_fragment_end>
            #if NUM_HEMI_LIGHTS > 0
              reflectedLight.indirectDiffuse+=diffuseColor.rgb*(hemisphereLights[0].skyColor*.15+hemisphereLights[0].groundColor*.09);
            #endif
            #if NUM_DIR_LIGHTS > 0
              vec3 vDir=normalize(vViewPosition);
              float backLit=pow(clamp(dot(-vDir,directionalLights[0].direction),0.,1.),3.0);
              float wrapLit=clamp(dot(normal,directionalLights[0].direction)*.5+.5,0.,1.);
              reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*(vec3(.96,1.10,.48)*backLit*.18+wrapLit*.045);
            #endif
          `);
        }
      }
    };
  }
  const buffers=new Map(),unit=new THREE.Object3D();
  function group(variant,lod){
    const key=variant*3+lod;
    if(buffers.has(key))return buffers.get(key);
    const parts=willow(variant,lod).map((geo,j)=>{
      const batch=new THREE.InstancedMesh(geo,j?leaves:bark,anchors.length);
      batch.name=(j?'Weeping shoots ':'Willow bark ')+(variant+1)+' / '+lod;
      batch.count=0;batch.castShadow=!fast&&lod<2;batch.receiveShadow=true;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if(j)batch.customDepthMaterial=depth;
      root.add(batch);
      return batch;
    });
    buffers.set(key,parts);
    return parts;
  }
  const trees=anchors.map(([variant,x,y,z,s,yaw])=>{
    unit.position.set(x,y,z);unit.rotation.set(0,yaw,0);
    const spread=.98+.124*Math.cos(yaw*3.46+x);
    unit.scale.set(s*spread,s,s/spread);unit.updateMatrix();
    const brightness=.99+.15*Math.sin(z*8.62+x*5.73);
    return {variant,x,y,z,matrix:unit.matrix.clone(),color:new THREE.Color(brightness,brightness,brightness)};
  });
  // Raised granite edging, inlaid soil and a recess for each trunk.
  const flagMat=bank.materials.mat_bj_flagstone;
  const brick=new THREE.MeshStandardMaterial({
    map:flagMat?.map||null,
    normalMap:fast?null:(flagMat?.normalMap||null),
    normalScale:new THREE.Vector2(.85,.85),
    color:0xb8b1a5,
    roughness:.88,
    envMapIntensity:.75,
  });
  const humus=new THREE.MeshStandardMaterial({
    map:bank.materials.mat_bj_five_earth.map,
    normalMap:fast?null:(bank.materials.mat_bj_five_earth.normalMap||null),
    normalScale:new THREE.Vector2(.9,.9),
    color:0x664b33,
    roughness:.96,
  });
  const bed=new THREE.InstancedMesh(new THREE.BoxGeometry(),humus,trees.length);
  const curb=new THREE.InstancedMesh(new THREE.BoxGeometry(),brick,trees.length*4);
  for(const [id,{x,z}] of trees.entries()){
    unit.rotation.set(0,0,0);unit.position.set(x,.004,z);unit.scale.set(1.91,.07,1.91);
    unit.updateMatrix();bed.setMatrixAt(id,unit.matrix);
    for(let k=0;k<4;k++){
      const a=k*Math.PI*.5;
      unit.position.set(x+1.004*Math.cos(a),.016,z+1.004*Math.sin(a));
      unit.scale.set(.12,.11,k%2?1.91:2.14);unit.rotation.y=-a;
      unit.updateMatrix();curb.setMatrixAt(id*4+k,unit.matrix);
    }
  }
  bed.receiveShadow=curb.receiveShadow=true;root.add(bed,curb);
  const last=new V(10000,0,0);
  const update=(time,eye)=>{
    clock.value=time;
    if(last.distanceToSquared(eye)<6.25)return;
    last.copy(eye);
    for(const pair of buffers.values())for(const part of pair)part.count=0;
    for(const p of trees){
      const dist=Math.hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z);
      if(dist>(fast?230:TC.mobile?290:780))continue;const lod=dist<(fast?26:62)?0:dist<(fast?74:148)?1:2;
      for(const part of group(p.variant,lod)){
        part.setMatrixAt(part.count,p.matrix);part.setColorAt(part.count++,p.color);
      }
    }
    for(const pair of buffers.values())for(const part of pair){
      part.visible=!!part.count;
      if(!part.visible)continue;
      part.instanceMatrix.needsUpdate=true;
      part.instanceColor.needsUpdate=true;
      part.computeBoundingSphere();
    }
  };
  // Allocate all five variants during load to avoid a synchronous build when
  // a classroom shortcut jumps straight from the gate to the water's edge.
  
  update(0,new V(0,450,0));
  return update;
}

