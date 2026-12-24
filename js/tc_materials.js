// Material definitions shared by the two cities. Surface maps are served locally.
import * as THREE from '../vendor/three/build/three.module.js';

export class TwinCitiesMaterialBank {
  constructor(renderer, tier = 'ultra') {
    this.renderer = renderer;
    this.tier = tier;
    this.loader = new THREE.ImageLoader();
    this.images = new Map();
    this.tileRows = [];
    this.maxAniso = TC.mobile ? (tier==='fast'?1:2) : tier === 'fast' ? 2 : Math.min(16, renderer.capabilities.getMaxAnisotropy());
    this.texDir = tier === 'fast' ? 'assets/textures/pbr_fast' : 'assets/textures/pbr';
    this.cache = new Map();
    this.emissiveMats = [];
    this.gatePhoto=this._loadTex('fc_gate_photo',true,1,true);
    this.portrait9=this._loadTex('fc_portrait9',true,1,true);
    this.boxwood=this._loadTex('fc_boxwood');
    this.boxwood.wrapS=this.boxwood.wrapT=THREE.MirroredRepeatWrapping;
    this.willow=this._loadTex('fc_willow');
    this.materials = this._buildAll();
    this.detailBindings = [];
    this.renderHeight = { value: 1080 };
    this.palaceDetail = false;
    this.finishes = tier === 'ultra' ? this._palaceFinishes() : null;
    // Limit the initial burst of requests against the local classroom server.
    const jobs = [...this.images.entries()].filter(([path])=>TC.toURL(path)!==path);
    const worker = async () => {
      while (jobs.length) {
        const [url, textures] = jobs.shift();
        let bitmap;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            bitmap = await this.loader.loadAsync(url);
            break;
          } catch (error) {
            if (attempt === 2) throw new Error(url, { cause: error });
            await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
          }
        }
        // UV transforms stay per material. The same bitmap only needs one GPU upload
        // for each combination of sampler, format and color space.
        // 高清低显存兼容档：材质库 diffuse 贴图封顶 1024，避免 4K/2K 图片在核显上叠满共享显存。
        if(TC.hdLite||TC.mobile){
          const matCap=TC.texCap||1024;
          const bw=bitmap.naturalWidth||bitmap.width,bh=bitmap.naturalHeight||bitmap.height;
          if(TC.mobile){
            // 手机端：外置贴图统一经 canvas 精确缩放。
            // R32.7：不再转 createImageBitmap —— iPhone 真机上它偶发返回空位图，
            // 表现为中景大片纯黑；canvas 直接作为纹理源最稳，占用与 ImageBitmap 相同（512² × 4B）。
            // 缩放后做一次非空校验，空则回退原图（宁可多占显存也不出黑块）。
            try{
              const bw0=Math.max(bw,bh);
              if(bw0>matCap){
                const s=matCap/bw0,cw=Math.max(1,Math.round(bw*s)),ch=Math.max(1,Math.round(bh*s));
                const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
                const c2=cv.getContext('2d',{alpha:true});
                c2.drawImage(bitmap,0,0,cw,ch);
                let ok=false;
                try{
                  const probe=(x,y)=>{const d=c2.getImageData(x,y,1,1).data;return !(d[0]===0&&d[1]===0&&d[2]===0&&d[3]===0);};
                  ok=probe(Math.min(2,cw-1),Math.min(2,ch-1))||probe(cw>>1,ch>>1);
                }catch(_){ok=true}
                if(ok)bitmap=cv;
              }
            }catch(_){}
          }else if(Math.max(bw,bh)>matCap){
            const s=matCap/Math.max(bw,bh),cw=Math.max(1,Math.round(bw*s)),ch=Math.max(1,Math.round(bh*s));
            const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;cv.getContext('2d').drawImage(bitmap,0,0,cw,ch);
            bitmap=cv;
          }
        }
        textures[0].image = bitmap;
        for (const texture of textures) {
          texture.source = textures[0].source;
          texture.needsUpdate = true;
        }
      }
    };
    this.ready = Promise.all(Array.from({ length: 4 }, worker));
  }

  _loadTex(name, isColor = true, repeat = 1, clamp = false, flipY = false) {
    const key = `${this.texDir}/${name}_${repeat}_${clamp}_${flipY}_${isColor}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const url = `${this.texDir}/${name}.webp`;
    const tex = new THREE.Texture();
    if (!this.images.has(url)) this.images.set(url, []);
    this.images.get(url).push(tex);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = this.maxAniso;
    tex.flipY = flipY;
    this.cache.set(key, tex);
    return tex;
  }

  _pbr(stem, opts = {}) {
    const rep = opts.repeat || 1;
    const clamp = !!opts.clamp;
    const flipY = !!opts.flipY;
    const isFast = this.tier === 'fast';
    const noDetail = isFast || this.tier === 'baked';
    const params = {
      map: this._loadTex(`${stem}_diff`, true, rep, clamp, flipY),
      vertexColors: opts.vertexColors !== undefined ? opts.vertexColors : true,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.84,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.04,
      envMapIntensity: opts.envIntensity !== undefined ? opts.envIntensity : 0.85,
      color: new THREE.Color(opts.tint || 0xffffff),
      side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (!noDetail) {
      params.normalMap = this._loadTex(`${stem}_norm`, false, rep, clamp, flipY);
      const ns = opts.normalScale !== undefined ? opts.normalScale : 1.05;
      params.normalScale = new THREE.Vector2(ns, ns);
    }
    if (!noDetail) {
      params.roughnessMap = this._loadTex(`${stem}_rough`, false, rep, clamp, flipY);
    }
    return new THREE.MeshStandardMaterial(params);
  }

  _foliage(texName, tint = 0xffffff, alphaTest = 0.36) {
    const map = this._loadTex(texName, true, 1, true, false);
    return new THREE.MeshStandardMaterial({
      map,
      color: new THREE.Color(tint),
      alphaTest: alphaTest * .88,
      alphaToCoverage: this.tier !== 'fast',
      transparent: false,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.45,
      vertexColors: true,
    });
  }

  _weather(material, strength = .17) {
    // A second, much larger field breaks the repetition of the cut blocks
    // without disturbing their physical joint lines or normal maps.
    const grain=this._loadTex('fc_ashlar_diff',true);
    material.onBeforeCompile = shader => {
      shader.uniforms.uMinerals={value:grain};
      shader.vertexShader='varying vec3 vSite;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSite=position;');
      shader.fragmentShader='varying vec3 vSite; uniform sampler2D uMinerals;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 p = vMapUv;
        float coarse = texture2D(uMinerals, p*.171 + vec2(.27,.4)).g;
        float fine = texture2D(uMinerals, mat2(3.73,-2.1,2.1,3.73)*p).g;
        float dirt = clamp((coarse-.118)*4.8+(fine-.118)*2.3,-.82,.88);
        float dist=length(vViewPosition);
        vec2 broad=vSite.xz*vec2(.022,.028);
        float age=texture2D(uMinerals,broad+vec2(.18,.58)).r-.16;
        float layered=clamp(age*3.3,-.30,.29);
        float height=vSite.y;
        float weight=smoothstep(32.,140.,dist);
        
        diffuseColor.rgb *= 1. + dirt*${strength===.37 ? '0.160' : strength.toFixed(3)} + layered*${strength===.37 ? '0.26' : '0.43'};
        ${strength===.37 ? `
          // Authentic Palace Museum red lime-stucco ("麻刀灰红墙"):
          // Break up repeating vertical brush/wallpaper bands in fc_wall via broad multi-scale plaster variation,
          // gentle lime-salt splash above the brick dado, and soft eave-top ambient aging!
          vec3 antiTile = texture2D(map, vMapUv * 0.41 + vec2(0.37, 0.23)).rgb;
          float stuccoA = texture2D(uMinerals, vec2(vSite.x * 0.14 + vSite.z * 0.11, height * 0.16)).r;
          float stuccoB = texture2D(uMinerals, vec2(vSite.x * 0.43 - vSite.z * 0.38, height * 0.47)).g;
          // Soften vertical dark texture striations from fc_wall toward true matte crimson lime plaster
          diffuseColor.rgb = mix(diffuseColor.rgb, antiTile * diffuse * vec3(1.03, 0.99, 0.97), 0.42);
          float plasterVar = clamp((stuccoA - 0.16) * 0.85 + (stuccoB - 0.12) * 0.55, -0.14, 0.14);
          float damp = (1. - smoothstep(0.45, 1.55 + layered * 0.6, height)) * 0.20;
          float limeSalt = (1. - smoothstep(0.55, 1.35, height + (stuccoB - 0.12) * 1.4)) * smoothstep(0.11, 0.24, stuccoA) * 0.14;
          float eaveShade = smoothstep(4.6, 6.2, height) * 0.11;
          diffuseColor.rgb *= (1.0 + plasterVar - damp - eaveShade);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.27, 0.21), limeSalt);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.14, 0.095), clamp(0.08 * layered + 0.03, 0., 0.075));
        ` : ''}
        ${strength===.46||strength===.35 ? `
          // Local contact beneath eaves, platform courses, stair feet and vessels.
          float shade=0.;
          vec2 pos=vec2(abs(vSite.x),vSite.z);
          if(pos.y>63. && pos.y<180.){
            if(height>7.85){
              float e=length(max((pos-vec2(0.,92.))*vec2(1.,1.)-vec2(32.,18.6),vec2(0.)));
              shade+=.42*exp(-e*.47);
              float nearPedestal=length(vec2(min(abs(pos.x-16.),abs(pos.x-19.)),pos.y-119.));
              shade+=.54*exp(-max(0.,nearPedestal-.84)*3.);
              float urn=min(abs(pos.x-31.),abs(pos.x-39.));
              shade+=.48*exp(-max(0.,length(vec2(urn,pos.y-115.))-.77)*4.);
            }else{
              float edge=length(max(vec2(pos.x-66.,pos.y-159.),vec2(0.)));
              shade+=.41*exp(-edge*.48)*step(height,.22);
              float urn=min(min(abs(pos.x-21.),abs(pos.x-43.)),abs(pos.x-55.));
              shade+=.59*exp(-max(0.,length(vec2(urn,pos.y-171.))-.73)*3.6);
            }
          }
          if(pos.y>270. && pos.y<350.){
            float e=length(max(abs(pos-vec2(0.,306.))-vec2(33.,19.5),vec2(0.)));
            shade+=.41*exp(-e*.38);
            vec2 delta=abs(pos-vec2(23.9,334.))-vec2(1.64,1.9);
            shade+=.55*exp(-length(max(delta,0.))*3.3);
          }
          float scrape=texture2D(uMinerals,p*1.67).g;
          vec3 avgTex=vec3(${strength===.46?'.158,.15,.14':'.414,.389,.355'});
          diffuseColor.rgb=mix(diffuseColor.rgb,avgTex,weight*.52);
          diffuseColor.rgb*=clamp(1.-shade + (scrape-.12)*.58+age*(1.15+weight),.24,1.36);
        ` : ''}
        ${strength===.62 ? `
          vec2 farUv=vSite.xz*.004;
          float meadow=texture2D(uMinerals,farUv).g;
          vec3 dark=vec3(.075,.111,.067)+vec3(.29,.26,.22)*meadow;
          diffuseColor.rgb=mix(diffuseColor.rgb,dark,smoothstep(90.,630.,dist)*.93);
          diffuseColor.rgb*=.77+1.46*meadow+age;
        `:''}
      `);
    };
    material.customProgramCacheKey=()=> 'mineral-'+strength;
    return material;
  }

  _buildAll() {
    const M = {};

    // === REAL BEIJING FORBIDDEN CITY MATERIALS (Round-3 Museum Perfection!) ===
    const dyed = (key, stem, linear, roughness, normalScale, more={}) => {
      const mat=this._pbr(stem,{roughness,normalScale,metalness:0,envIntensity:.93,...more});
      mat.color.setRGB(...linear);
      M['mat_bj_'+key]=mat;
      return mat;
    };
    // Tiananmen has its own palette so the adjoining gates keep their original finish.
    const rose=dyed('rose_wall','fc_wall',[.66,.25,.34],1,.14,{doubleSided:true,vertexColors:false});
    rose.onBeforeCompile = shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.226,.050,.059),.69);');
    };
    M.mat_bj_cornice=new THREE.MeshStandardMaterial({color:0x666574,roughness:.94,side:THREE.DoubleSide});
    dyed('dado','fc_ashlar',[2.86,3.35,4.26],1,.29,{doubleSided:true});
    const lime=dyed('limewash','fc_wall',[1,1,1],1,.065,{doubleSided:true,vertexColors:false});
    lime.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vGate;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGate=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',[
        '#include <normal_fragment_maps>',
        'float portal=abs(floor(vGate.x/13.+.5));',
        'float spring=portal<.5?2.78:portal<1.5?2.745:2.52;',
        'float lateral=vGate.x-13.*floor(vGate.x/13.+.5);',
        'vec3 inner=normalize(vec3(-lateral,min(0.,spring-vGate.y),.001));',
        'normal=mat3(viewMatrix)*inner;'
      ].join('\n'));
      shader.fragmentShader='varying vec3 vGate;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
        '#include <map_fragment>',
        'float access = (1.-smoothstep(1026.,1038.,vGate.z)) + smoothstep(1046.,1056.,vGate.z);',
        'float shade = 1. - .37*smoothstep(2.7,5.54,vGate.y) - .26*exp(-abs(vGate.y-1.)*2.);',
        'float spots=exp(-pow(min(abs(vGate.z-1049.),min(abs(vGate.z-1037.),abs(vGate.z-1029.))),2.)*1.17 - pow(abs(vGate.y-2.66),2.)*.72);',
        'diffuseColor.rgb=(.76+diffuseColor.r*.154)*mix(vec3(.79,.75,.69),vec3(.95,.92,.84),access)*shade + spots*vec3(.27,.18,.125);'
      ].join('\n'));
    };
    lime.emissive.setHex(0x352f28);
    const sun=dyed('gable_gold','bj_dougong',[1,1,1],.68,.56,{doubleSided:true});
    sun.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(.44,.122,.023),vec3(1.,.67,.23),smoothstep(.035,.33,diffuseColor.g));');
    };
    const stone=dyed('plinth','fc_ashlar',[3.22,3.74,4.72],1,.41);
    M.mat_bj_hanbaiyu=stone;
    M.mat_bj_limestone=stone;
    dyed('belt','bj_hanbaiyu',[1.09,1.13,1.17],1,.78,{doubleSided:true});
    this._weather(dyed('flagstone','fc_court',[.76,.79,.82],1,.94),.46);
    this._weather(dyed('pale_paving','fc_causeway',[.96,.965,.99],.99,.83),.35);
    this._weather(dyed('wall','fc_wall',[1.11,.315,.292],.92,.26,{doubleSided:true}),.37);
    dyed('cinnabar','bj_cinnabar',[1.23,.71,.69],1,.45);
    dyed('lacquer','bj_cinnabar',[1.27,.58,.55],.81,.24,{repeat:.69});
    dyed('beam_red','bj_cinnabar',[1.33,.75,.63],.94,.43);
    // Coarse mineral variation, darker end grain and irregular highlights on lacquer.
    const lacquer=M.mat_bj_lacquer;
    lacquer.roughness=.68;
    lacquer.normalScale.set(.36,.36);
    lacquer.onBeforeCompile=shader=>{
      shader.uniforms.uGrain={value:this._loadTex("fc_wall_diff")};
      shader.fragmentShader='uniform sampler2D uGrain;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 fibre=texture2D(uGrain,vMapUv*vec2(4.3,.52)).rgb;
        float soft=texture2D(uGrain,vMapUv*.29).r;
        float wear=clamp((fibre.r-.28)*1.81,-.24,.32);
        diffuseColor.rgb*=vec3(.99,.98,.97)+wear*.73+clamp(soft*.63-.20,-.18,.14);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.12+wear*.59,.42,.92);
      `);
    };
    // Finely grained timber below a paper lattice. The bars and raised bands
    // on these principal facades are in the GLB, independent of the surface.
    M.mat_bj_screen=new THREE.MeshStandardMaterial({
      map:this._loadTex('bj_cinnabar_diff'),roughness:.78,envMapIntensity:.85
    });
    M.mat_bj_screen.onBeforeCompile=shader=>{
      shader.uniforms.uCartouche={value:M.mat_bj_dougong.map};
      shader.fragmentShader='uniform sampler2D uCartouche;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 grid=vec2(fract(vMapUv.x*4.),1.-vMapUv.y);
        vec3 stain=texture2D(map,vec2(vMapUv.x*3.5,vMapUv.y*.71)).rgb;
        float grain=clamp(.72+stain.r, .66, 1.16);
        float lit=step(.373,grid.y)*step(.056,grid.x)*step(grid.x,.944);
        float trim=min(min(grid.x,1.-grid.x),min(abs(grid.y-.373),abs(grid.y-.847))*2.4);
        float contact=.55+.45*smoothstep(.006,.10,trim);
        vec3 paper=vec3(.49,.407,.276)*(.73+grain*.25);
        vec3 timber=vec3(.295,.021,.014)*grain;
        vec2 pitch=vec2((grid.x-.134)/.122,(grid.y-.398)/.038);
        vec2 cell=abs(fract(pitch+.5)-.5);
        float node=1.-smoothstep(.20,.27,cell.x+cell.y);
        float aa=1.-smoothstep(.36,1.3,max(fwidth(pitch.x),fwidth(pitch.y)));
        float marks=(1.-smoothstep(.049,.107,min(cell.x,cell.y)))*aa;
        paper=mix(paper,vec3(.145,.024,.008),clamp(marks+node*aa,0.,1.));
        paper=mix(paper,vec3(.77,.42,.098),(1.-smoothstep(.037,.105,length(cell)))*aa);
        // Existing gilt dragon pattern confined to the recessed cartouche.
        float mid=step(.267,grid.y);
        vec2 motif=(grid-vec2(.5,mix(.198,.321,mid)))/vec2(.279,mix(.044,.026,mid));
        float mask=1.-smoothstep(.89,1.,length(motif));
        vec3 dragon=texture2D(uCartouche,vec2(.50,.332)+motif*vec2(.304,-.064)).rgb;
        float gilt=smoothstep(.033,.216,dragon.r-dragon.b);
        float flecks=texture2D(map,vMapUv*vec2(13.,1.95)).r;
        timber*=.74+flecks*1.12;
        timber=mix(timber,vec3(.81,.453,.104)*(.57+dragon.r),mask*gilt*.88);
        diffuseColor.rgb=mix(timber,paper,lit)*contact;
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance*=lit*contact*diffuseColor.r*1.6;
      `);
    };
    M.mat_bj_portico=dyed('portico','bj_cinnabar',[.22,.112,.12],.84,.31);
    M.mat_bj_gate_beam=dyed('gate_beam','bj_cinnabar',[2.09,5.2,3.48],.69,.33);
    M.mat_bj_gate_beam.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 pt=vMapUv*vec2(4.,.94);
        float detail=texture2D(map,pt).r;
        float edge=smoothstep(.474,.50,abs(fract(pt.x)-.5));
        diffuseColor.rgb=vec3(.69,.347,.108)*(.65+detail*1.21-.19*edge);
        float bolt=1.-smoothstep(.023,.048,length(vec2(fract(pt.x)-.5,fract(pt.y*5.2)-.5)));
        diffuseColor.rgb*=1.-.45*bolt*(1.-smoothstep(.05,.24,fwidth(pt.x)));
      `);
    };

    const tile=dyed('imperial_tile','bj_imperial_tile',[1.21,.965,.36],.89,.81);
    M.mat_bj_tile_ribs = tile.clone();
    // Match the flat pans to the half-round ridges. Mipmap the colour and
    // attenuate the highlights on ridges narrower than a screen pixel.
    tile.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 row=vMapUv*vec2(10.,7.);
        vec2 aa=fwidth(row);
        float u=fract(row.x),v=fract(row.y);
        float flank=abs(u-.5);
        float rib=(1.-smoothstep(.03,.25,flank))*(1.-smoothstep(.32,1.28,aa.x));
        float lip=smoothstep(.80,1.,v)*(1.-smoothstep(.25,1.25,aa.y));
        float batch=sin(floor(row.x)*58.72+3.14)*.075*(1.-smoothstep(.4,1.21,aa.x));
        float dust=sin(vMapUv.x*2.3+sin(vMapUv.y*4.7))*sin(vMapUv.y*1.73)*.075;
        diffuseColor.rgb*=vec3(.935,.92,.92)+batch+dust+rib*.13-.32*lip;
        float hand=fract(sin(dot(floor(row),vec2(23.79,78.1)))*6531.2);
        float joint=(1.-smoothstep(.21,.44,aa.y))*(1.-smoothstep(.018,.11,min(v,1.-v)));
        diffuseColor.rgb*=1.+(.105*(hand-.50)-joint*.50)*(1.-smoothstep(.3,.9,aa.x));
        diffuseColor.rgb*=.99-.14*pow(max(0.,sin(3.14159*u)),2.)*(1.-rib)*(1.-smoothstep(.35,1.09,aa.x));
      `);
    };
    M.mat_bj_tile_ribs.color.setRGB(1.34,1.08,.43);
    M.mat_bj_tile_ribs.roughness = .76;
    M.mat_bj_tile_ribs.normalScale.set(.17,.17);
    dyed('tilecap','bj_imperial_tile',[1.28,1.11,.44],.98,.28);
    dyed('emerald','bj_imperial_tile',[.074,.715,.88],.99,.56);
    dyed('peacock','bj_imperial_tile',[.032,.63,1.99],.93,.52);
    dyed('violet','bj_imperial_tile',[.30,.29,.92],.97,.4);
    dyed('grey_tile','bj_grey_tile',[.92,.97,1.02],.98,1.08);
    dyed('city_brick','bj_city_brick',[.72,.77,.81],1,.86);
    const paint=dyed('dougong','bj_dougong',[1.04,1.24,1.18],.91,.77);
    paint.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 p=texture2D(map,vMapUv).rgb;
        float leaf=smoothstep(.025,.17,p.r-p.b)*smoothstep(.11,.43,p.r);
        float blue=smoothstep(.005,.045,p.b-p.r);
        vec3 pigment=diffuseColor.rgb*mix(vec3(.84,1.07,1.03),vec3(.81,1.04,1.52),blue);
        diffuseColor.rgb = mix(pigment,vec3(.99,.60,.145)*(.46+p.r),leaf);
      `);
    };
    M.mat_bj_pebble=new THREE.MeshStandardMaterial({map:this._loadTex('fc_mosaic'),roughness:.92});
    M.mat_bj_inscription=new THREE.MeshStandardMaterial({map:this._loadTex('fc_duixiu',true,1,true),roughness:.9});
    // Aged Imperial Bronze (Calibrated warm antique patina — NEVER dark black even overhead!)
    M.mat_bj_bronze        = this._pbr('bj_bronze',        { roughness: 0.40, metalness: 0.44, normalScale: 0.95, tint: 0xffeacc, envIntensity: 1.75 });
    M.mat_bj_bronze.emissive = new THREE.Color(0x302412);
    M.mat_bj_bronze.emissiveIntensity = 0.24;
    // Gleaming Burnished Gilded Copper Fire-Water Vats (鎏金大铜缸) & Ceremonial Gold Vessels!
    M.mat_bj_gilded_bronze = new THREE.MeshStandardMaterial({
      color: 0xe6b448, roughness: 0.45, metalness: 0.66, envMapIntensity: 2.0, vertexColors: true,
      normalMap: (this.tier === 'fast' || this.tier === 'baked') ? null : this._loadTex('bj_bronze_norm', false, 1),
      normalScale: new THREE.Vector2(0.65, 0.65),
      emissive: new THREE.Color(0x4a320a), emissiveIntensity: 0.26,
    });
    M.mat_bj_gold_finial   = new THREE.MeshStandardMaterial({
      color: 0xf5cb5c, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.95, vertexColors: true,
      emissive: new THREE.Color(0x523608), emissiveIntensity: 0.25,
    });
    // Warm Glazed Ochre-Gold Lintel Beam over Shenwumen's 3 Rectangular Portals (photo #15!)
    M.mat_bj_lintel_gold   = this._pbr('bj_imperial_tile', { roughness: 0.50, metalness: 0.10, normalScale: 0.85, tint: 0xeec46a, envIntensity: 1.1 });

    // Bespoke Taihedian Golden-Lattice Geshan Doors (flipY=false matches Blender glTF!)
    M.mat_bj_geshan_door   = this._pbr('fc_geshan_door',   {
      roughness: 0.87, metalness: 0.04, normalScale: .76, clamp: true, flipY: false, vertexColors: false, envIntensity: 1.25, forceNormal: true,
    });
    M.mat_bj_geshan_door.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 leaf=vec2(fract(vMapUv.x*4.),vMapUv.y);
        float strip=min(leaf.x,1.-leaf.x);
        float paper=smoothstep(.12,.4,diffuseColor.g);
        float crease=min(min(abs(leaf.y-.150),abs(leaf.y-.627)),abs(leaf.y-.726));
        diffuseColor.rgb*=mix(vec3(.9,.8,.74),vec3(.66,.70,.65),paper);
        diffuseColor.rgb*=.54+.46*smoothstep(.0,.102,min(strip,crease*2.4));
      `);
    };
    // Rectified UVs follow the photographed stone, preserving the actual brushwork.
    M.mat_bj_plaque_museum = new THREE.MeshStandardMaterial({
      map:this._loadTex('fc_tablet_photo',true,1,true), roughness:.88
    });
    M.mat_bj_plaque_museum.onBeforeCompile = shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p=vMapUv;
        vec2 a=vec2(292.,464.),b=vec2(722.,434.),c=vec2(725.,528.),d=vec2(264.,541.);
        vec2 u=b-c, v=d-c, h=a-b+c-d;
        vec2 persp=vec2(h.x*v.y-h.y*v.x,u.x*h.y-u.y*h.x)/(u.x*v.y-u.y*v.x);
        vec2 at=(a + (b*(1.+persp.x)-a)*p.x+(d*(1.+persp.y)-a)*p.y)/(1.+dot(p,persp));
        vec3 ink=texture2D(map,at/vec2(1067.,800.)).rgb;
        float stroke=smoothstep(.06,.31,ink.g);
        diffuseColor.rgb=ink*mix(vec3(.43,.34,.31),vec3(1.37,1.24,1.08),stroke);
      `);
    };

    // Bespoke 10-Plaque Vertical Blue-Gold Manchu-Chinese Imperial Plaque Atlas!
    M.mat_bj_plaques_atlas = this._pbr('fc_plaques_atlas', {
      roughness: 0.40, metalness: 0.36, normalScale: 1.35, clamp: true, flipY: false, vertexColors: false, envIntensity: 1.55, forceNormal: true,
    });
    M.mat_bj_plaque        = M.mat_bj_plaques_atlas;
    // Bespoke Weathered Hanbaiyu Nine-Dragon Danbi Ramp Relief
    M.mat_bj_danbi_dragon  = this._pbr('fc_danbi_dragon',  {
      roughness: 0.64, metalness: 0.04, normalScale: 1.65, clamp: true, flipY: false, vertexColors: false, envIntensity: 0.95, forceNormal: true,
    });

    M.mat_bj_dark_wood     = this._pbr('shared_dark_wood', { roughness: 0.80, normalScale: 1.25, tint: 0xc2ab96 });
    M.mat_bj_strata        = this._pbr('rm_strata',        { roughness: 0.92, normalScale: 1.2,  tint: 0xd0c6b6 });
    // Warm honey-ochre / weathered buff Palace Museum Taihu limestone (replaces dark grey coal-heap tint!)
    this._weather(dyed('taihu_rock','fc_rock',[2.88,2.56,2.04],1,.90,{doubleSided:true}),.28);
    this._weather(dyed('jingshan_hill','fc_grass',[.432,.787,.48],1,.72),.62);
    dyed('humus','fc_humus',[.57,.66,.58],1,.85);
    dyed('pine_bark','fc_bark',[1.50,1.62,1.83],1,.85);
    // Authentic Palace Museum ancient Lacebark Pine (古白皮松): mottled silvery-grey, pale sage & flaking buff bark!
    // Never flat chalk-white: uses world-space organic exfoliating bark patches + real fc_bark fissure texture!
    M.mat_bj_lacebark=dyed('lacebark','fc_bark',[2.05,2.14,2.02],1,.88);
    M.mat_bj_lacebark.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vLaceP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vLaceP=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 vLaceP;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float bLuma = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11));
        // Smooth organic peeling camouflage patches characteristic of Pinus bungeana (白皮松)
        vec3 p3 = vLaceP * vec3(2.4, 1.35, 2.4);
        float w1 = sin(p3.x * 1.7 + sin(p3.y * 1.4 + p3.z)) * cos(p3.z * 1.9 - p3.y * 1.1);
        float w2 = sin(p3.y * 2.8 + p3.x * 2.3) * sin(p3.z * 2.5 - p3.x * 1.8);
        float patchVal = clamp(0.5 + 0.38 * w1 + 0.26 * w2, 0.0, 1.0);
        // Three authentic lacebark tones in linear space (well below chalk-white blowout!):
        // deep weathered grey-brown outer bark -> muted sage-grey mid -> silvery ash-cream peeled inner patch
        vec3 outerBark = vec3(0.16, 0.145, 0.125);
        vec3 sageMid   = vec3(0.24, 0.265, 0.235);
        vec3 paleAsh   = vec3(0.41, 0.425, 0.395);
        vec3 laceCol = mix(outerBark, sageMid, smoothstep(0.22, 0.52, patchVal));
        laceCol = mix(laceCol, paleAsh, smoothstep(0.56, 0.78, patchVal));
        // Preserve fine bark fissures & knots from the real fc_bark photo texture!
        float grain = clamp(0.56 + bLuma * 1.45, 0.42, 1.24);
        diffuseColor.rgb = laceCol * grain;
      `);
    };
    M.mat_bj_sapling=new THREE.MeshStandardMaterial({
      map:this._loadTex('fc_sapling',true,1,true),color:0xedffda,roughness:.89,side:THREE.DoubleSide
    });
    M.mat_bj_scale_leaf=this._foliage('fc_scale_leaf',0xd9ebdf,.47);
    M.mat_bj_willow_leaf=this._foliage('foliage_willow_rgba',0xa6b977,.29);
    M.mat_bj_cypress_leaf=this._foliage('fc_spray_juniper',0xe6f5e6,.30);
    M.mat_bj_pine_needle=this._foliage('fc_spray_pine',0xf4ffef,.26);
    for(const mat of [M.mat_bj_scale_leaf,M.mat_bj_pine_needle,M.mat_bj_cypress_leaf,M.mat_bj_willow_leaf]){
      mat.alphaToCoverage=false;
      mat.color.multiplyScalar(mat===M.mat_bj_willow_leaf?1.03:mat===M.mat_bj_scale_leaf?1.035:1.34);
      mat.envMapIntensity=1.1;
      // Thin sky-lit sprays retain green detail on their shadowed side.
      mat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*hemisphereLights[0].skyColor*.17;
        `);
      };
    }
    // Give fine sprays a rounder shading response when seen edge-on.
    const needles=M.mat_bj_scale_leaf;
    const scatter=needles.onBeforeCompile;
    needles.onBeforeCompile=shader=>{
      scatter(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 rise=mat3(viewMatrix)*vec3(.0,1.,.0);
        normal=normalize(normal+.63*rise);
        diffuseColor.rgb*=.71+.28*(1.-vMapUv.y)+.10*abs(vMapUv.x-.5);
      `);
    };
    M.mat_bj_five_earth=dyed('five_earth','fc_humus',[2.33,3.51,7.83],1,.73,{repeat:1.9});
    M.mat_bj_banner=new THREE.MeshStandardMaterial({color:0xb03a28,roughness:.86,vertexColors:true,side:THREE.DoubleSide});
    // === EPIC ANCIENT ROME MATERIALS ===
    M.mat_rm_travertine    = this._pbr('rm_travertine',    { roughness: 0.78, normalScale: 1.32, tint: 0xf7efe0, envIntensity: 0.9 });
    M.mat_rm_brick         = this._pbr('rm_roman_brick',   { roughness: 0.86, normalScale: 1.32, tint: 0xf2e4d6 });
    M.mat_rm_basalt        = this._pbr('rm_basalt',        { roughness: 0.68, metalness: 0.08, normalScale: 1.35, tint: 0xdcdce0, envIntensity: 1.05 });
    M.mat_rm_terracotta    = this._pbr('rm_terracotta',    { roughness: 0.76, normalScale: 1.32, tint: 0xf5e2d2 });
    M.mat_rm_sewer_stone   = this._pbr('rm_sewer_stone',   { roughness: 0.42, metalness: 0.10, normalScale: 1.48, tint: 0xd6d4ca, doubleSided: true, envIntensity: 1.15 });
    M.mat_rm_strata        = this._pbr('rm_strata',        { roughness: 0.94, normalScale: 1.35, tint: 0xd8c8b4 });
    M.mat_rm_dark_wood     = this._pbr('shared_dark_wood', { roughness: 0.84, normalScale: 1.25, tint: 0xcbb8a2 });
    M.mat_rm_bronze        = M.mat_bj_bronze;
    M.mat_rm_arena_sand    = this._pbr('rm_travertine',    { roughness: 0.94, normalScale: 0.75, tint: 0xe6ca96 });
    M.mat_rm_plaster_in    = this._pbr('rm_pompeii_wall',  { roughness: 0.80, normalScale: 0.85, tint: 0xfff4e8, flipY: false });

    // Museum-Crisp CIL IV 138 Pompeii Wall Rental Inscription Dipinto (flipY=false -> 100% right-side up!)
    M.mat_rm_latin_fresco  = this._pbr('rm_latin_fresco',  {
      roughness: 0.82, metalness: 0.02, normalScale: 0.75, clamp: true, flipY: false, vertexColors: false, forceNormal: true,
    });
    M.mat_rm_latin_fresco.emissive = new THREE.Color(0x2a1f14);
    M.mat_rm_latin_fresco.emissiveIntensity = 0.18;

    M.mat_rm_mosaic        = this._pbr('rm_domus_mosaic',  { roughness: 0.60, normalScale: 1.15, clamp: true, forceNormal: true });
    M.mat_rm_lead_pipe     = new THREE.MeshStandardMaterial({
      color: 0x8ea4b8, roughness: 0.36, metalness: 0.78, envMapIntensity: 1.55, vertexColors: true,
      normalMap: (this.tier === 'fast' || this.tier === 'baked') ? null : this._loadTex('bj_bronze_norm', false, 2),
      normalScale: new THREE.Vector2(0.55, 0.55),
    });
    M.mat_rm_bark          = M.mat_bj_pine_bark;
    // Rome Mediterranean Botanical Alpha-Cutout Foliage (ZERO BLOBS!)
    M.mat_rm_cypress       = this._foliage('foliage_med_cypress_rgba', 0xedf4e6, 0.34);
    M.mat_rm_pine          = this._foliage('fc_spray_pine',        0xe8f0e0, 0.34);

    M.mat_rm_awning        = new THREE.MeshStandardMaterial({ color: 0xbe4830, roughness: 0.86, metalness: 0.02, vertexColors: true, side: THREE.DoubleSide });
    M.mat_rm_lantern       = new THREE.MeshStandardMaterial({
      color: 0xffc466, emissive: new THREE.Color(0xff7818), emissiveIntensity: 1.65,
      roughness: 0.40, metalness: 0.04, vertexColors: true,
    });
    this.emissiveMats.push(M.mat_rm_lantern);

    if (this.tier === 'baked') return this._bakedify(M);
    return M;
  }



  // === 半贴图均衡档 (baked): 将程序化叠层离线烘焙进贴图，运行时只走低成本光照 ===
  _bakedify(M) {
    const L = o => new THREE.MeshLambertMaterial(o);
    const P = o => new THREE.MeshPhongMaterial(o);
    const col = (r,g,b) => new THREE.Color().setRGB(r,g,b);
    const tex = (n,c=true,rep=1,clamp=false,flip=false) => this._loadTex(n,c,rep,clamp,flip);
    const oldLime=M.mat_bj_limewash, oldLace=M.mat_bj_lacebark;
    const oldFol={};
    for(const k of ['scale_leaf','willow_leaf','cypress_leaf','pine_needle']) oldFol[k]=M['mat_bj_'+k];
    this._bakedWuyingTex=tex('baked_wuying_diff',true,1,false,false);
    const explicit=[];
    const put=(key,mat)=>{ mat.name='mat_bj_'+key; M['mat_bj_'+key]=mat; explicit.push(key); return mat; };

    put('rose_wall', L({map:tex('baked_rose_wall_diff'), side:THREE.DoubleSide}));
    put('cornice', L({color:0x666574, side:THREE.DoubleSide}));
    put('dado', L({map:tex('fc_ashlar_diff'), color:col(2.86,3.35,4.26), vertexColors:true, side:THREE.DoubleSide}));
    const lime=put('limewash', L({map:tex('fc_wall_diff'), vertexColors:false, side:THREE.DoubleSide, emissive:new THREE.Color(0x352f28), emissiveIntensity:1}));
    lime.onBeforeCompile=oldLime.onBeforeCompile; lime.customProgramCacheKey=()=> 'baked-lime';
    put('gable_gold', L({map:tex('baked_gable_gold_diff'), vertexColors:true, side:THREE.DoubleSide}));
    const stone=L({map:tex('fc_ashlar_diff'), color:col(3.10,3.82,5.45), vertexColors:true});
    put('plinth', stone); M.mat_bj_hanbaiyu=stone; M.mat_bj_limestone=stone;
    put('belt', L({map:tex('bj_hanbaiyu_diff'), color:col(1.05,1.11,1.20), vertexColors:true, side:THREE.DoubleSide}));
    put('flagstone', L({map:tex('fc_court_diff'), color:col(.852,.93,1.13), vertexColors:true}));
    put('pale_paving', L({map:tex('fc_causeway_diff'), color:col(.945,.965,1.055), vertexColors:true}));
    put('wall', L({map:tex('fc_wall_diff'), color:col(1.17,.34,.40), vertexColors:true, side:THREE.DoubleSide}));
    put('cinnabar', L({map:tex('bj_cinnabar_diff'), color:col(1.23,.71,.69), vertexColors:true}));
    put('lacquer', L({map:tex('baked_lacquer_diff'), vertexColors:true}));
    put('beam_red', L({map:tex('bj_cinnabar_diff'), color:col(1.33,.75,.63), vertexColors:true}));
    put('portico', L({map:tex('bj_cinnabar_diff'), color:col(.22,.112,.12), vertexColors:true}));
    put('gate_beam', L({map:tex('baked_gate_beam_diff'), vertexColors:true}));
    // Facade lattice: reuse the full procedural timber/paper/gilt-dragon shader from the
    // high tiers instead of the old pale baked_screen_diff atlas; Lambert lamps keep it cheap.
    const screen=put('screen', L({map:tex('bj_cinnabar_diff'), color:col(1.06,1.02,1.04), emissive:new THREE.Color(0xffffff), emissiveIntensity:0.44}));
    screen.onBeforeCompile=shader=>{
      shader.uniforms.uCartouche={value:tex('baked_dougong_diff')};
      shader.fragmentShader='uniform sampler2D uCartouche;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 grid=vec2(fract(vMapUv.x*18.),1.-vMapUv.y);
        vec3 stain=texture2D(map,vec2(vMapUv.x*10.0,vMapUv.y*.71)).rgb;
        float grain=clamp(.72+stain.r, .66, 1.16);
        float lit=step(.373,grid.y)*step(.056,grid.x)*step(grid.x,.944);
        float trim=min(min(grid.x,1.-grid.x),min(abs(grid.y-.373),abs(grid.y-.847))*2.4);
        float contact=.55+.45*smoothstep(.006,.10,trim);
        vec3 paper=vec3(.140,.115,.090)*(.73+grain*.25);
        vec3 timber=vec3(.245,.026,.020)*grain;
        vec2 pitch=vec2((grid.x-.134)/.036,(grid.y-.398)/.0155);
        vec2 cell=abs(fract(pitch+.5)-.5);
        float node=1.-smoothstep(.20,.27,cell.x+cell.y);
        float aa=1.-smoothstep(.36,1.3,max(fwidth(pitch.x),fwidth(pitch.y)));
        float marks=(1.-smoothstep(.070,.125,min(cell.x,cell.y)))*aa;
        paper=mix(paper,vec3(.026,.006,.003),clamp(marks+node*aa,0.,1.));
        paper=mix(paper,vec3(.95,.60,.18),(1.-smoothstep(.060,.135,length(cell)))*aa);
        float mid=step(.267,grid.y);
        vec2 motif=(vec2(1.-grid.x,grid.y)-vec2(.5,mix(.198,.321,mid)))/vec2(.34,mix(.044,.026,mid));
        float mask=1.-smoothstep(.89,1.,length(motif));
        vec3 dragon=texture2D(uCartouche,vec2(.50,.332)+motif*vec2(.304,-.064)).rgb;
        float gilt=smoothstep(.033,.216,dragon.r-dragon.b);
        float flecks=texture2D(map,vMapUv*vec2(29.,1.95)).r;
        timber*=.74+flecks*1.12;
        timber=mix(timber,vec3(.81,.453,.104)*(.57+dragon.r),mask*gilt*.88);
        diffuseColor.rgb=mix(timber,paper,lit)*contact;
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance*=lit*contact*diffuseColor.r*1.6;
      `);
    };
    screen.customProgramCacheKey=()=> 'baked-screen';
    const tileShader=(mat)=>{mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 row=vMapUv*vec2(10.,7.);
      vec2 aa=fwidth(row);
      float tu=fract(row.x),tv=fract(row.y);
      float flank=abs(tu-.5);
      float rib=(1.-smoothstep(.03,.25,flank))*(1.-smoothstep(.32,1.28,aa.x));
      float lip=smoothstep(.80,1.,tv)*(1.-smoothstep(.25,1.25,aa.y));
      float batch=sin(floor(row.x)*58.72+3.14)*.075*(1.-smoothstep(.4,1.21,aa.x));
      float dust=sin(vMapUv.x*2.3+sin(vMapUv.y*4.7))*sin(vMapUv.y*1.73)*.075;
      diffuseColor.rgb*=vec3(.91,.89,.86)+batch+dust+rib*.16-.38*lip;
      float hand=fract(sin(dot(floor(row),vec2(23.79,78.1)))*6531.2);
      float joint=(1.-smoothstep(.21,.44,aa.y))*(1.-smoothstep(.018,.11,min(tv,1.-tv)));
      diffuseColor.rgb*=1.+(.105*(hand-.50)-joint*.50)*(1.-smoothstep(.3,.9,aa.x));
      diffuseColor.rgb*=.99-.14*pow(max(0.,sin(3.14159*tu)),2.)*(1.-rib)*(1.-smoothstep(.35,1.09,aa.x));
    `)};mat.customProgramCacheKey=()=> 'baked-tile';mat.needsUpdate=true;return mat};
    tileShader(put('imperial_tile', P({map:tex('bj_imperial_tile_diff'), color:col(1.235,1.04,.69), specular:0x403118, shininess:38, vertexColors:true, emissive:new THREE.Color(0x1b1205), emissiveIntensity:.30})));
    tileShader(put('tile_ribs', P({map:tex('bj_imperial_tile_diff'), color:col(1.36,1.12,.75), specular:0x403118, shininess:42, vertexColors:true, emissive:new THREE.Color(0x1b1205), emissiveIntensity:.28})));
    tileShader(put('tilecap', P({map:tex('bj_imperial_tile_diff'), color:col(1.31,1.145,.74), specular:0x403118, shininess:34, vertexColors:true, emissive:new THREE.Color(0x1b1205), emissiveIntensity:.28})));
    tileShader(put('emerald', P({map:tex('bj_imperial_tile_diff'), color:col(.074,.715,.88), specular:0x14261c, shininess:52, vertexColors:true})));
    tileShader(put('peacock', P({map:tex('bj_imperial_tile_diff'), color:col(.032,.63,1.99), specular:0x12243a, shininess:52, vertexColors:true})));
    tileShader(put('violet', P({map:tex('bj_imperial_tile_diff'), color:col(.30,.29,.92), specular:0x22203a, shininess:48, vertexColors:true})));
    put('grey_tile', L({map:tex('bj_grey_tile_diff'), color:col(.92,.97,1.02), vertexColors:true}));
    put('city_brick', L({map:tex('bj_city_brick_diff'), color:col(.72,.77,.81), vertexColors:true}));
    put('dougong', L({map:tex('baked_dougong_diff'), vertexColors:true}));
    put('pebble', L({map:tex('fc_mosaic'), vertexColors:true}));
    put('inscription', L({map:tex('fc_duixiu', true, 1, true), vertexColors:true}));
    put('bronze', P({map:tex('bj_bronze_diff'), color:0xffeacc, specular:0x6b5a3a, shininess:30, vertexColors:true, emissive:new THREE.Color(0x302412), emissiveIntensity:.24}));
    put('gilded_bronze', P({color:0xe6b448, specular:0xa8853a, shininess:80, vertexColors:true, emissive:new THREE.Color(0x4a320a), emissiveIntensity:.26}));
    put('gold_finial', P({color:0xf5cb5c, specular:0xffe9a8, shininess:110, vertexColors:true, emissive:new THREE.Color(0x523608), emissiveIntensity:.25}));
    put('lintel_gold', P({map:tex('bj_imperial_tile_diff'), color:new THREE.Color(0xeec46a), specular:0x5a4520, shininess:34, vertexColors:true}));
    put('geshan_door', L({map:tex('baked_geshan_door_diff'), vertexColors:false, color:col(1.42,1.30,1.24), emissiveMap:tex('baked_geshan_door_diff'), emissive:new THREE.Color(0x3a2416), emissiveIntensity:0.35}));
    put('plaque_museum', L({map:tex('baked_plaque_museum_diff'), vertexColors:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4}));
    const plaques=put('plaques_atlas', P({map:tex('fc_plaques_atlas_diff', true, 1, true, false), specular:0x6e541a, shininess:46, vertexColors:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2}));
    M.mat_bj_plaque=plaques;
    put('danbi_dragon', L({map:tex('fc_danbi_dragon_diff', true, 1, true, false), vertexColors:false}));
    put('dark_wood', L({map:tex('shared_dark_wood_diff'), color:0xc2ab96, vertexColors:true}));
    put('strata', L({map:tex('rm_strata_diff'), color:0xd0c6b6, vertexColors:true}));
    put('taihu_rock', L({map:tex('fc_rock_diff'), color:col(2.42,2.38,2.26), vertexColors:true, side:THREE.DoubleSide}));
    put('jingshan_hill', L({map:tex('fc_grass_diff'), color:col(.432,.787,.48), vertexColors:true}));
    put('humus', L({map:tex('fc_humus_diff'), color:col(.57,.66,.58), vertexColors:true}));
    put('pine_bark', L({map:tex('fc_bark_diff'), color:col(1.50,1.62,1.83), vertexColors:true}));
    const lace=put('lacebark', L({map:tex('fc_bark_diff'), color:col(2.05,2.14,2.02), vertexColors:true}));
    lace.onBeforeCompile=oldLace.onBeforeCompile; lace.customProgramCacheKey=()=> 'baked-lace';
    put('sapling', L({map:tex('fc_sapling', true, 1, true), color:0xedffda, side:THREE.DoubleSide}));
    for(const [key,map,alpha] of [['scale_leaf','fc_scale_leaf',.47],['willow_leaf','foliage_willow_rgba',.29],['cypress_leaf','fc_spray_juniper',.30],['pine_needle','fc_spray_pine',.26]]){
      const o=oldFol[key];
      put(key, L({map:o.map, color:o.color.clone().multiplyScalar(0.95), alphaTest:alpha*.88, side:THREE.DoubleSide, vertexColors:true, emissiveMap:o.map, emissive:new THREE.Color(0x2f4a2d), emissiveIntensity:0.65}));
    }
    put('five_earth', L({map:tex('fc_humus_diff', true, 1.9), color:col(2.33,3.51,7.83), vertexColors:true}));
    put('banner', L({color:0xb03a28, vertexColors:true, side:THREE.DoubleSide}));
    M.mat_rm_bronze=M.mat_bj_bronze;
    M.mat_rm_bark=M.mat_bj_pine_bark;

    // Everything else (古罗马/现代广场备用材质) 统一降为无贴图法线的 Lambert。
    const toLambert=(src)=>{
      if(!src || src.isMeshLambertMaterial) return src;
      if(!src.isMeshStandardMaterial && !src.isMeshPhysicalMaterial && !src.isMeshPhongMaterial) return src;
      const o={ map:src.map||null, color:(src.color?src.color.clone():new THREE.Color(0xffffff)), vertexColors:!!src.vertexColors,
        side:src.side, transparent:!!src.transparent, opacity:src.opacity, alphaTest:src.alphaTest,
        emissive:src.emissive?src.emissive.clone():new THREE.Color(0x000000), emissiveMap:src.emissiveMap||null,
        emissiveIntensity:src.emissiveIntensity!==undefined?src.emissiveIntensity:1,
        depthWrite:src.depthWrite, depthTest:src.depthTest, polygonOffset:src.polygonOffset,
        polygonOffsetFactor:src.polygonOffsetFactor, polygonOffsetUnits:src.polygonOffsetUnits,
        toneMapped:src.toneMapped, fog:src.fog, name:src.name };
      const m=new THREE.MeshLambertMaterial(o);
      if(src.userData) m.userData={...src.userData};
      return m;
    };
    const generic=[];
    const conv=new Map();
    for(const k of Object.keys(M)){
      const src=M[k]; if(!src || src===M.mat_bj_plaque) continue;
      const isPBR=src.isMeshStandardMaterial||src.isMeshPhysicalMaterial||src.isMeshPhongMaterial;
      if(!isPBR) continue;
      if(k==='mat_bj_screen'||k==='mat_bj_wuying') continue;
      if(!conv.has(src)) conv.set(src, toLambert(src));
      M[k]=conv.get(src); generic.push(k);
    }
    window.__bakedMaterials={explicit, generic};
    return M;
  }

  // Only palace shots use these variants. Share the actual textures with
  // the normal bank and keep the original materials for the modern square.
  _palaceFinishes() {
    const finishes = new Map();
    const finish = (key, opts, fragment = '') => {
      const source = this.materials['mat_bj_' + key];
      const mat = opts.clearcoat ? new THREE.MeshPhysicalMaterial() : new THREE.MeshStandardMaterial();
      THREE.MeshStandardMaterial.prototype.copy.call(mat, source);
      if (mat.isMeshPhysicalMaterial) mat.defines = { STANDARD: '', PHYSICAL: '' };
      mat.setValues(opts);
      mat.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer);
        if (fragment) shader.fragmentShader = shader.fragmentShader.replace(
          '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + fragment);
      };
      mat.customProgramCacheKey = () => 'palace-' + key;
      finishes.set(source, mat);
      return mat;
    };
    // Green channels are already roughness data. The factor scales that
    // map; using the final desired roughness as the factor makes wet tiles.
    const glaze = { roughness: .63, clearcoat: .39, clearcoatRoughness: .30, envMapIntensity: 1.08 };
    const pans = finish('imperial_tile', glaze, `
      float unresolved = smoothstep(.30,.94,max(aa.x,aa.y));
      roughnessFactor = clamp(roughnessFactor+.09*joint+.06*abs(dust)+.10*unresolved,.285,.64);
      diffuseColor.rgb *= vec3(.965,.875,.771) * (1.-.09*lip);
    `);
    // At distance each half-round ridge is narrower than a pixel.
    // Transfer relief to a band-limited slope on the continuous roof.
    const ribs = finish('tile_ribs', { ...glaze, roughness: .64, alphaToCoverage: true });
    ribs.color.setRGB(1.24,.956,.364);
    ribs.userData.skipThinAO = true;
    for (const mat of [pans, ribs]) {
      const compile = mat.onBeforeCompile;
      mat.onBeforeCompile = (shader, renderer) => {
        compile(shader,renderer);
        shader.uniforms.frameHeight = this.renderHeight;
        shader.fragmentShader = 'uniform float frameHeight;\n' + shader.fragmentShader;
        const relief = 'float relief = 1.-smoothstep(.042,.091,length(vViewPosition)/frameHeight);';
        if (mat === ribs) {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
            ${relief}
            if (relief < .01) discard;
            diffuseColor.a *= relief;
            #include <opaque_fragment>
          `);
        } else {
          shader.fragmentShader = shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>', `
            #include <clearcoat_normal_fragment_begin>
            ${relief}
            float readable = 1.-smoothstep(.25,.565,aa.x);
            vec3 slope = tbn[0]*sin(6.2831853*(u-.5))*readable*(1.-relief);
            normal = normalize(mix(nonPerturbedNormal,normal,.33+.67*readable)+slope*.31);
            clearcoatNormal = normalize(clearcoatNormal+slope*.15);
            // Subtle long runs of fired clay vary across the slope even
            // when individual joints have passed the pixel limit.
            float run = sin(row.x*.28+sin(row.x*.64))*.043+sin(row.x*.11)*.038;
            diffuseColor.rgb *= 1.+run*(1.-smoothstep(1.1,3.4,aa.x))-.126*(1.-relief)*readable*cos(6.2831853*u);
          `);
        }
      };
    }
    for (const key of ['tilecap','emerald','peacock','violet']) {
      finish(key, { ...glaze, roughness: .71, clearcoat: .34 });
    }
    finish('lacquer', { roughness: .55, clearcoat: .30, clearcoatRoughness: .34 }, `
      roughnessFactor = clamp(roughnessFactor-.063,.35,.8);
      diffuseColor.rgb *= vec3(.94,.99,1.04);
    `);
    for (const key of ['cinnabar','beam_red']) {
      finish(key, { roughness: .70, clearcoat: .17, clearcoatRoughness: .39 });
    }
    finish('dougong', { roughness: .82 }, `
      metalnessFactor = leaf * .41;
      diffuseColor.rgb *= vec3(1.11,1.14,1.13);
      roughnessFactor = mix(roughnessFactor,.40,leaf);
    `);
    finish('wall', { roughness: .91, envMapIntensity: .76 }, `
      // Velvety matte red lime-stucco finish: fine mineral grain roughness & warm sunlit crimson
      float wallSand = texture2D(uMinerals, vMapUv * 2.6 + vec2(0.19, 0.53)).g - 0.12;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.30,.58,.12))), .065);
      roughnessFactor = clamp(0.84 + wallSand * 0.55, 0.78, 0.96);
    `);
    // Stone is calibrated to the dark ashlar scan, not a white albedo.
    const plinthDetail = finish('plinth', { roughness: .76, envMapIntensity: .72 }, `
      float vein = texture2D(map,vMapUv*.273+vec2(.18,.52)).g-.115;
      diffuseColor.rgb *= 1.+clamp(vein*1.12,-.09,.085);
      roughnessFactor = clamp(roughnessFactor-vein*.65,.53,.83);
    `);
    plinthDetail.color.setRGB(2.99,3.47,4.14);
    finish('belt', { roughness: .80 }).color.setRGB(1.01,1.034,1.05);
    const cityBrickDetail = finish('city_brick', { roughness: .90, envMapIntensity: .82 });
    let flagstoneDetail = null;
    for (const key of ['pale_paving','flagstone']) {
      const m = finish(key, { roughness: .91 }, `
        roughnessFactor = clamp(roughnessFactor+age*.8+layered*.17,.58,.96);
        diffuseColor.rgb *= vec3(.93,.944,.955)*(1.+clamp(age*1.32,-.14,.12));
        // A soft penumbra at the foot of the 0.8 m stone bases. It
        // remains visible when the contact edge leaves the AO viewport.
        float dx = height > 7.85 ? min(abs(pos.x-31.),abs(pos.x-39.))
                                  : min(abs(pos.x-21.),min(abs(pos.x-43.),abs(pos.x-55.)));
        float rim = length(vec2(dx,pos.y-(height>7.85?115.:171.)));
        diffuseColor.rgb *= 1.-.51*exp(-max(rim-.81,0.)*8.);
      `);
      if (key === 'flagstone') flagstoneDetail = m;
    }
    // Capillary wet-stone darkening & waterline moss band strictly at canal level (y ≈ -1.42 m).
    const wetNoise = this._loadTex('fc_ashlar_diff', true);
    for (const shoreMat of [cityBrickDetail, plinthDetail, flagstoneDetail]) {
      const prevCompile = shoreMat.onBeforeCompile;
      shoreMat.onBeforeCompile = (shader, renderer) => {
        prevCompile(shader, renderer);
        shader.uniforms.uWetNoise = { value: wetNoise };
        shader.vertexShader = 'varying vec3 vWaterSite;\n' + shader.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWaterSite = position;');
        shader.fragmentShader = 'varying vec3 vWaterSite;\nuniform sampler2D uWetNoise;\n' + shader.fragmentShader
          .replace('#include <metalnessmap_fragment>', `
            #include <metalnessmap_fragment>
            float waterH = vWaterSite.y + 1.42;
            if (waterH < .72) {
              float shoreN = texture2D(uWetNoise, vec2((vWaterSite.x + vWaterSite.z) * .085, vWaterSite.y * .42)).g;
              float tide = waterH + (shoreN - .12) * .45;
              float wet = 1. - smoothstep(-.05, .40, tide);
              float dampBand = 1. - smoothstep(.04, .62, tide);
              float moss = smoothstep(-.02, .09, tide) * (1. - smoothstep(.16, .44, tide))
                         * smoothstep(.085, .21, shoreN);
              diffuseColor.rgb *= mix(1., .46, wet) * mix(1., .78, dampBand * (1. - wet));
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.42, .60, .30), moss * .72);
              roughnessFactor = mix(roughnessFactor, .24, wet * .84);
            }
          `);
      };
    }
    // Natural multi-scale North-China park turf mottling for moatside lawn & Jingshan slope.
    finish('jingshan_hill', {
      roughness: .92,
      normalScale: new THREE.Vector2(1.24, 1.24),
      envMapIntensity: .66,
    }, `
      float turfA = texture2D(uMinerals, vSite.xz * .065 + vec2(.13, .61)).g;
      float turfB = texture2D(uMinerals, vSite.xz * .28 + vec2(.47, .19)).r;
      float turfC = texture2D(uMinerals, vSite.xz * .95 + vec2(.71, .33)).g;
      float dryPatch = smoothstep(.095, .195, turfA) * (1. - smoothstep(160., 480., dist));
      float clover = smoothstep(.10, .20, turfB) * (1. - smoothstep(55., 160., dist));
      float microBlade = (turfC - .12) * 1.45 * (1. - smoothstep(25., 95., dist));
      vec3 straw = vec3(.23, .20, .105);
      vec3 richMoss = vec3(.068, .125, .052);
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.84, .88, .75), straw, dryPatch * .48);
      diffuseColor.rgb = mix(diffuseColor.rgb, richMoss, clover * .44);
      diffuseColor.rgb *= clamp(1. + microBlade, .76, 1.24);
      roughnessFactor = clamp(.82 + dryPatch * .13 - clover * .08, .72, .97);
    `);
    // Warm sun-bleached Palace Museum Taihu karst limestone finish with seamless triplanar grain (ZERO UV seam bands!)
    finish('taihu_rock', {
      roughness: .90,
      normalScale: new THREE.Vector2(1.48, 1.48),
      envMapIntensity: .70,
    }, `
      float karstA = texture2D(uMinerals, vSite.xz * .38 + vSite.y * .22 + vec2(.17, .53)).r;
      float karstB = texture2D(uMinerals, vSite.xy * 1.45 + vSite.z * .85 + vec2(.61, .29)).g;
      float microPore = texture2D(uMinerals, vSite.xz * 4.2 + vSite.y * 2.8).r;
      float vLuma = dot(diffuseColor.rgb, vec3(.30, .59, .11));
      // Warm sun-bleached honey-buff limestone ridges vs deep earthy umber karst hollows (matches pano_09b_duixiushan.png!)
      vec3 warmBuff   = vec3(.54, .46, .34);
      vec3 chalkCrest = vec3(.70, .63, .51);
      vec3 caveUmber  = vec3(.12, .095, .07);
      vec3 limeTone = mix(caveUmber, mix(warmBuff, chalkCrest, smoothstep(.20, .54, vLuma + karstA * .28)), smoothstep(.03, .40, vLuma));
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.10, 1.00, .84), limeTone, .64);
      diffuseColor.rgb *= clamp(.84 + (karstB - .12) * 1.25 - (1. - smoothstep(.07, .22, microPore)) * .18, .62, 1.25);
      float dampMoss = smoothstep(.16, .26, karstA) * (1. - smoothstep(.0, 2.0, vSite.y)) * .22;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.18, .22, .11), dampMoss);
      roughnessFactor = clamp(.84 + (1. - karstB) * .15 - smoothstep(.38, .62, vLuma) * .07, .72, .97);
    `);
    finish('bronze', { metalness: .83, roughness: .60, envMapIntensity: 1.48, emissiveIntensity: 0 });
    finish('gilded_bronze', { metalness: .94, roughness: .32, envMapIntensity: 1.55, emissiveIntensity: 0 });
    finish('gold_finial', { metalness: .98, roughness: .27, envMapIntensity: 1.6, emissiveIntensity: 0 });
    return finishes;
  }

  bindPalaceFinish(mesh, detail) {
    this.detailBindings.push({mesh, base:mesh.material, detail});
    if (this.palaceDetail) mesh.material = detail;
  }

  setPalaceDetail(active) {
    if (this.palaceDetail === active) return;
    this.palaceDetail = active;
    for (const {mesh, base, detail} of this.detailBindings) mesh.material = active ? detail : base;
  }

  applyToObject(root, castShadow = true, receiveShadow = true) {
    root.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = castShadow;
      child.receiveShadow = receiveShadow;
      const remap = (m) => {
        if (!m || !m.name) return m;
        const clean = m.name.replace(/\.\d+$/, '');
        if (clean === 'mat_bj_tile_ribs') {
          child.castShadow = false;
          child.receiveShadow = true;
          child.geometry.computeBoundingBox();
          this.tileRows.push(child);
        }
        return this.materials[clean] || m;
      };
      if (Array.isArray(child.material)) {
        child.material = child.material.map(remap);
      } else {
        child.material = remap(child.material);
      }
      if (this.finishes) {
        const base = child.material;
        const detail = Array.isArray(base) ? base.map(m => this.finishes.get(m) || m) : this.finishes.get(base);
        if (detail) this.bindPalaceFinish(child, detail);
      }
    });
  }

  updateTileRows(eye, viewportHeight, beijing) {
    // Subpixel tile rows shimmer on oblique aerial views. Retain the mipmapped
    // tile surface and silhouette, adding actual relief at close distances.
    this.renderHeight.value = viewportHeight;
    const limit = this.palaceDetail
      ? viewportHeight * .093
      : THREE.MathUtils.clamp(viewportHeight * .128, 68, 172);
    // [2026-12-23 全域补丁] 最高画质 / 贴图模式（高清版）：瓦垄不再按距离阈值开关，全域常显（避免切近时逐片“长出来”）。
    // 手机 / 轻量 / hdLite 低显存档仍按原距离阈值。
    const lock = !TC.mobile && !TC.hdLite && (this.tier === 'ultra' || TC.rich);
    for (const mesh of this.tileRows) {
      const box = mesh.geometry.boundingBox;
      const visible=beijing && (lock || box.distanceToPoint(eye)<limit);
      if(mesh.visible!==visible && mesh.castShadow)TC.castersChanged=true;
      mesh.visible=visible;
    }
  }

  setMoodEmissive(factor) {
    const night = factor > 2;
    const m = this.materials;
    m.mat_bj_rose_wall.emissive.setHex(0xb54428);
    m.mat_bj_rose_wall.emissiveIntensity=night?.29:0;
    m.mat_bj_cornice.emissive.setHex(0xffbe78);
    m.mat_bj_cornice.emissiveIntensity=night?.29:0;
    const baked = this.tier === 'baked';
    m.mat_bj_screen.emissive.setHex(baked ? 0xffffff : 0xffb05a);
    m.mat_bj_screen.emissiveIntensity=night?.77:0;
    m.mat_bj_geshan_door.emissiveMap = m.mat_bj_geshan_door.map;
    m.mat_bj_geshan_door.emissive.setHex(baked ? 0xffffff : 0xffb55c);
    m.mat_bj_geshan_door.emissiveIntensity = night ? .78 : 0;
    m.mat_bj_imperial_tile.emissive.setHex(0xf49635);
    m.mat_bj_imperial_tile.emissiveIntensity = night ? .105 : 0;
    m.mat_bj_tile_ribs.emissive.copy(m.mat_bj_imperial_tile.emissive);
    m.mat_bj_tile_ribs.emissiveIntensity = m.mat_bj_imperial_tile.emissiveIntensity;
    m.mat_bj_cinnabar.emissive.setHex(0xe35029);
    m.mat_bj_cinnabar.emissiveIntensity = night ? .055 : 0;
    for(const mat of [m.mat_bj_wall,m.mat_bj_lacquer]){
      mat.emissive.copy(m.mat_bj_cinnabar.emissive);
      mat.emissiveIntensity=night?.042:0;
    }
    if (this.finishes) {
      const mutedRoofs = new Set([m.mat_bj_imperial_tile, m.mat_bj_tile_ribs]);
      const mutedWalls = new Set([m.mat_bj_cinnabar, m.mat_bj_wall, m.mat_bj_lacquer, m.mat_bj_beam_red]);
      for (const [source, detail] of this.finishes) {
        detail.emissive.copy(source.emissive);
        if (night && mutedRoofs.has(source)) detail.emissiveIntensity = .018;
        else if (night && mutedWalls.has(source)) detail.emissiveIntensity = .014;
        else detail.emissiveIntensity = !night && detail.metalness > .7 ? 0 : source.emissiveIntensity;
      }
    }
    this.emissiveMats.forEach(m => {
      m.emissiveIntensity = 1.45 * factor;
    });
  }
}




