const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'../../..'),out=path.join(base,'dist301');
const esbuild=require(path.join(base,'node_modules/esbuild')),three=path.join(base,'r30src/vendor/three');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const read=k=>fs.readFileSync(path.join(out,k),'utf8');
const stage=read('shared/stage.js'),boot=read('shared/boot.js'),html=read('beijing/index.html');
const marker='window.__TWIN_CITIES__={fineStatus:';
if(stage.split(marker).length!==2||!stage.includes('Fe.compile(Xt,Te)')||!html.includes(sha(stage))||!html.includes(sha(boot))||!boot.includes("script('shared/stage.js')"))throw Error('R30.2.1 base changed; verify the stage before regenerating');
const plugin=esbuild.buildSync({bundle:true,entryPoints:[path.join(__dirname,'entry.js')],format:'iife',minify:true,target:'es2021',legalComments:'eof',globalName:'TC_GATE_FILM',loader:{'.glb':'base64'},write:false,alias:{'three/addons':three+'/jsm',three:three+'/build/three.module.js'}}).outputFiles[0].text;
// Only the film entry binds the A01 controller. Neither the normal stage nor the manifest changes.
const src=plugin+'\n;'+stage.replace(marker,'queueMicrotask(()=>{const a=window.__TWIN_CITIES__;a.taiheGateReady=TC_GATE_FILM.attach(Xt,a);});'+marker);
const loader=boot.replace("script('shared/stage.js')","script('shared/taihemen-stage.js')");
const page=html.replace('shared/stage.js','shared/taihemen-stage.js').replace(sha(stage),sha(src)).replaceAll('shared/boot.js','shared/taihemen-boot.js').replace(sha(boot),sha(loader)).replace(/<title>.*?<\/title>/,'<title>双城纪 · 太和门电影机位 A01</title>');
const generated={'shared/taihemen-boot.js':loader,'shared/taihemen-stage.js':src,'beijing/taihemen.html':page};
const markerFile=path.join(__dirname,'installed.json');
const old=fs.existsSync(markerFile)?JSON.parse(fs.readFileSync(markerFile,'utf8')):{};
for(const [key,txt]of Object.entries(generated)){
 const f=path.join(out,key);
 if(fs.existsSync(f)&&sha(read(key))!==old[key]&&sha(read(key))!==sha(txt))throw Error('Local changes in '+key+'; saved original');
}
let info={};
for(const [key,txt]of Object.entries(generated)){
 fs.writeFileSync(path.join(out,key),txt);info[key]=sha(txt);
}
fs.writeFileSync(markerFile,JSON.stringify(info,null,2));console.log(info);
