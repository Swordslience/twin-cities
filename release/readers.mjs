import fs from 'node:fs';import path from 'node:path';import sharp from 'sharp';import {createHash} from 'node:crypto';
const [out]=process.argv.slice(2),read=f=>fs.readFileSync(path.join(out,f)),write=(f,c)=>{fs.mkdirSync(path.dirname(path.join(out,f)),{recursive:true});fs.writeFileSync(path.join(out,f),c)};
const shots=JSON.parse(read('shared/chapters.js').toString().split('window.CHAPTERS=')[1].slice(0,-1));
const book={files:{},editions:{}},catalog=JSON.parse(fs.readFileSync('files.json'));
for(const f of ['index.html','shared/portal.js','shared/reader.css','atlas/index.html','compare/index.html'])write(f,fs.readFileSync('site/'+f));
fs.mkdirSync(out+'/atlas/view',{recursive:true})
for(const {id,mode} of shots){
 const from=(mode==='beijing'?'bj':'rm-balanced')+'/'+id+'.jpg',dest=out+'/atlas/view/'+id+'.webp';
 // R21: gallery plates are cut from 1920×1080 ultra-tier screenshots at near-lossless WebP (q88)
// so pupils on a classroom projector, or a remote desktop, can full-screen them and still see detail.
 if(fs.existsSync(from))await sharp(from).resize({width:1920,withoutEnlargement:true}).webp({quality:88,effort:5}).toFile(dest);
 else if(fs.existsSync('site/atlas/view/'+id+'.webp'))fs.copyFileSync('site/atlas/view/'+id+'.webp',dest)
 else if(!fs.existsSync(dest))throw Error('缺少图览 '+id);
 if(mode==='beijing'){
   const {width,height}=await sharp(dest).metadata();
   if(width<1920||height<1080)throw Error('高清图览缺失或尺寸不足 '+id);
 }
}
const core=['index.html','shared/portal.js','shared/reader.css','shared/boot.js','shared/index.js','shared/stage.js','shared/chapters.js','shared/cinema.css','atlas/index.html','compare/index.html'];
const checksum=data=>createHash('sha256').update(data).digest('hex');
const view=id=>'atlas/view/'+id+'.webp';
const pairs=['fc_taihe','rm_colosseum','fc_joint','rm_panorama','fc_taihemen','rm_pantheon_aqueduct','fc_courtyard','rm_domus'].map(view);
const worker=fs.readFileSync('site/sw.js','utf8');
const guard=fs.readFileSync('portal-guard.js','utf8').replace('__TC_PORTAL_CODE__',()=>read('shared/portal.js').toString());
const skin=checksum(read('shared/reader.css'));
for(const name of ['index.html','atlas/index.html','compare/index.html']){
 let html=read(name).toString().replace('shared/reader.css','shared/reader.css?v='+skin);
 html=html.replace('<script src="../shared/chapters.js"></script>',()=>'<script>'+read('shared/chapters.js')+'</script>');
 if(name==='index.html'){
  const phone='<style>'+fs.readFileSync('mobile.css','utf8')+'</style><script>'+fs.readFileSync('mobile.js','utf8')+'</script>';
  html=html.replace('</main>',()=>'</main>'+phone)
 }
 write(name,html)
}
book.release=checksum(JSON.stringify([worker,guard,catalog,...[...core,'beijing/index.html','rome/index.html',...shots.map(s=>view(s.id))].map(p=>checksum(read(p)))])).slice(0,24);
write('index.html',read('index.html').toString().replace('<script src="book.js"></script><script src="shared/portal.js"></script>',()=>'<script>'+guard.replace('__TC_RELEASE__',book.release)+'</script>'));
const add=k=>{if(!book.files[k]){let buf=read(k);book.files[k]=[buf.length,checksum(buf)]}return k};
for(const [key,cfg] of Object.entries(catalog.uploads)){
 if(/-balanced$/.test(key))continue; // R29.2: 均衡档暂时下线，不再写入站点资源清单
 const city=key.split('-')[0],common=core.concat(city+'/index.html',pairs,shots.filter(s=>s.mode===city).map(s=>view(s.id)));
 const seen=new Set(),groups={};
 const group=(name,items)=>{let a=items.filter(k=>!seen.has(k)&&seen.add(k)).map(add);if(a.length)groups[name]=a};
 group('导览与课堂工具',common);
 const models=ids=>ids.filter(Boolean).flatMap(id=>catalog.map[id].parts.map(([p])=>p));
 const bin=rx=>models(Object.entries(cfg.base).filter(([p])=>rx.test(p)).map(([,id])=>id));
 group('基础材质与声音',models(cfg.start.map(g=>g.id)));
 if(city==='beijing'){group('故宫与中轴',bin(/\/fc_|\/fine\/(?!memorial)/));group('广场与城门',bin(/\/sq_|\/memorial-/))}
 else group('古罗马分场',bin(/./));
 group('局部精模与光照',models([...Object.values(cfg.near),cfg.sky?.id,...Object.values(cfg.base)]));
 book.editions[key]=groups;
}
book.id=checksum(JSON.stringify(book)).slice(0,16);
write('book.js','self.BOOK='+JSON.stringify(book)+';');
const files=Object.fromEntries(Object.entries(book.files).map(([p,[n,h]])=>[p,[h,h]]));
files['book.js']=[book.id,book.release];
write('sw.js',worker.replace('__RELEASE_SNAPSHOT__',JSON.stringify({files,id:book.id})));
console.log('portal bytes', ['index.html','shared/reader.css','shared/portal.js','book.js',view('fc_taihe'),view('rm_colosseum')].reduce((a,b)=>a+read(b).length,0));
for(const [n,groups] of Object.entries(book.editions))console.log(n,Object.values(groups).flat().reduce((a,b)=>a+book.files[b][0],0));

