const fs=require('fs'),es=require('esbuild'),assert=require('node:assert/strict'),path=require('path');
const read=f=>fs.readFileSync(f,'utf8');
const build=dir=>es.buildSync({entryPoints:[dir+'/main.js'],nodePaths:[process.env.CITY+'/node_modules'],bundle:true,minify:true,write:false,target:'es2022',legalComments:'inline'}).outputFiles[0].text.replaceAll('</script','<\\/script');
const baseline=build('base78'),dir='rome81',qa=process.argv.includes('qa');
fs.mkdirSync(dir,{recursive:true});
for(let f of fs.readdirSync('base78'))fs.copyFileSync('base78/'+f,dir+'/'+f);
fs.copyFileSync('colossus.js',dir+'/colossus.js');
if(fs.existsSync('cascade.cjs'))require('./cascade.cjs')(dir);
function change(f,a,b){let s=read(dir+'/'+f);assert(s.includes(a),'missing '+a);fs.writeFileSync(dir+'/'+f,s.replace(a,()=>b))}
const scene=(a,b)=>change('scene.js',a,b),main=(a,b)=>change('main.js',a,b);
scene("import {plazaKit}", "import {installColossus} from './colossus.js';\nimport {plazaKit}");
scene("const fr=new T.Frustum()",`const colossus=await installColossus(U,scene).catch(e=>{console.warn('巨像资源读取失败',e);return null});
 const fr=new T.Frustum()`);
scene('if(i===370&&usePlaza)continue;', 'if(colossus&&i===364)continue;\n   if(i===370&&usePlaza)continue;');
scene('  return {draws,tri};',`  if(colossus){const nt=colossus(c,fr,pass,status);if(nt){tri+=nt;draws+=2}}
  return {draws,tri};`);
main('const order=[0,1,8',`const solView=views.length;
views.push(['广场巨像','arches',[-128.4,-15.5,2.35],[-110,32,17.58],54.5,0,.74]);
chapters[1].ids.push(solView);
notes[solView]='留意太阳冠、船舵和球体，再用基座旁的行人估计巨像的高度。左肘下的支柱与基座为艺术复原。';
const order=[0,1,8`);
main('zoneFor=i=>i===overview?', 'zoneFor=i=>i===solView||i===overview?');
main('const n=cur===overview?-1:cur-lesson', 'const n=cur===overview||cur===solView?-1:cur-lesson');
main('res=cur!==overview&&cur>=houses','res=cur!==overview&&cur!==solView&&cur>=houses');
main("}else if(i>=houses){$('label')", "}else if(i===solView){$('label').textContent='斗兽场　/　广场巨像　·　艺术复原'}else if(i>=houses){$('label')");
main('ctx.status.home=resident||(i>=houses&&i!==overview);','ctx.status.home=resident||(i>=houses&&i!==overview&&i!==solView);');
main('if(i<lesson||i===overview)ctx.status.arrows=false;', 'if(i<lesson||i===overview||i===solView)ctx.status.arrows=false;');
main('pin(cur===overview?-1:cur-lesson,cam,cur!==overview&&', 'pin(cur===overview||cur===solView?-1:cur-lesson,cam,cur!==overview&&cur!==solView&&');
main("if(still){still[i]=unpackImage(still[i]);", "if(still){if(i===solView&&!still[i]){if(Array.isArray(still[22]))still[22]=unpackImage(still[22]);still[i]=still[22]}if(Array.isArray(still[i]))still[i]=unpackImage(still[i]);");
if(qa){
 scene('return {cam,focus,draw,pick,status,prepareZone,attach','return {stepWater(t){if(!plazaActive)throw Error("Missing fountain");plaza.render(R,cam,t);R.render(screen,ortho)},cam,focus,draw,pick,status,prepareZone,attach');
 fs.appendFileSync(dir+'/main.js',`
window.qa={get ctx(){return ctx},get cur(){return cur},select,get pose(){return pose},draw,views,move(p,t,f){views[24]=[views[24][0],views[24][1],p,t,f,0,1];select(24)},time(t){ctx.status.clock=t;draw(false)}};
`);
}
const js=build(dir);
function encode(x){
 const out=Buffer.alloc(Math.ceil(x.length/4)*5);
 for(let i=0,k=0;i<x.length;i+=4,k+=5){
  let r=i+4<=x.length?x.readUInt32BE(i):(((x[i]<<24)|(x[i+1]<<16)|(x[i+2]<<8))>>>0);
  for(let a=k+4;a>=k;a--){const b=r%85;out[a]=b+(b<27?33:34);r=Math.floor(r/85)}
 }
 assert(!out.includes('<'));return out
}
const root='../outputs/';
const tag=(id,x)=>Buffer.concat([Buffer.from('<script id="'+id+'" type="application/octet-stream">'),Buffer.from(x),Buffer.from('</script>\n')]);
for(let [id,ed,name] of [['78','ultra','81_罗马_巨像与喷泉_最高画质.html'],['79','hd','82_罗马_巨像与喷泉_贴图高清.html']]){
 if(qa&&!process.argv.includes(ed))continue;
 let src=root+fs.readdirSync(root).find(f=>f.startsWith(id+'_')),raw=fs.readFileSync(src),off=raw.lastIndexOf('<script>'),original=raw.subarray(off+8,raw.lastIndexOf('</script>')).toString();
 assert.equal(original.length,baseline.length);assert(original===baseline);
 let prefix=raw.subarray(0,off),sol=fs.readFileSync('sol-'+ed+'.bin'),meta=read('sol-'+ed+'.json');
 if(process.argv.includes('stills')){
  const start=prefix.indexOf('<script id="still"'),stop=prefix.indexOf('</script>',start);
  let m=JSON.parse(prefix.subarray(prefix.indexOf('>',start)+1,stop).toString());assert(m.length===60);
  let extra=[];
  for(let i of [22,23,24,60]){
   let shot=fs.readFileSync(ed+i+'.webp');
   extra.push(tag('newStill'+i,encode(shot)));m[i]=['newStill'+i,shot.length];
  }
  prefix=Buffer.concat([prefix.subarray(0,start),...extra,tag('still',JSON.stringify(m)),prefix.subarray(stop+9)]);
 }
 const dest=qa?'test-'+ed+'.html':root+name;
 const all=Buffer.concat([prefix,tag('solBody',encode(sol)),tag('solMeta',meta),Buffer.from('<script>'+js+'</script></body></html>')]);
 fs.writeFileSync(dest,all);console.log(dest,all.length,'delta',all.length-raw.length)
}

