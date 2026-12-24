import {createHash} from 'node:crypto';import fs from 'node:fs';import path from 'node:path';import * as esbuild from 'esbuild';
import {pathToFileURL} from 'node:url';
const [src,out]=process.argv.slice(2),read=p=>fs.readFileSync(p,'utf8'),write=(f,c)=>{const p=path.join(out,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,c)};
const THREE=path.resolve(src+'/vendor/three');
await esbuild.build({entryPoints:[src+'/js/tc_app.js'],bundle:true,minify:true,legalComments:'eof',format:'iife',target:'es2021',outfile:out+'/shared/stage.js',alias:{'three/addons':THREE+'/jsm','three':THREE+'/build/three.module.js'}})
const html=read(fs.existsSync(src+'/release/template.html')?src+'/release/template.html':src+'/index.html').replaceAll('AI 实景研学舱','课堂研学').replaceAll('AI 研学','离线问答').replaceAll('打开AI历史实景研学舱','打开离线课堂问答').replaceAll('四种电影天光氛围','场景光照').replace(/<script type="importmap">[\s\S]*?<\/script>/,'').replace('css/cinema.css','../shared/cinema.css');
const {SHOTS}=await import(pathToFileURL(src+'/data/twin_cities_lore.js'))
write('shared/chapters.js','window.CHAPTERS='+JSON.stringify(SHOTS.filter(s=>['beijing','rome'].includes(s.mode)).map(({mode,id,label,title,sub})=>({mode,id,label,title,sub})))+';')
write('shared/cinema.css',read(src+'/css/cinema.css')+'\n'+read('stage.css'))
write('shared/index.js','window.TC_INDEX='+JSON.stringify((()=>{const c=JSON.parse(read('files.json'));for(const k of Object.keys(c.uploads))if(/-balanced$/.test(k))delete c.uploads[k];return c})())+';');
write('shared/boot.js',read('gunzip.js')+'\n'+read('boot.js'))
const sha=f=>createHash('sha256').update(fs.readFileSync(path.join(out,f))).digest('hex');
const hashes=Object.fromEntries(['shared/index.js','shared/boot.js','shared/stage.js'].map(f=>[f,sha(f)]));
const phone='<style>'+read('mobile.css')+'</style><script>'+read('mobile.js')+'</script>';
const guard=read('guard.js').replace('__SCRIPT_HASHES__', JSON.stringify(hashes));
for(const [city,label] of [['beijing','北京篇'],['rome','古罗马篇']]){
 const t=html.replace('<body>','<body data-chapter="'+city+'">').replace(/<title>.*?<\/title>/,'<title>双城纪 · '+label+'</title>').replace('双城纪 · 紫禁城与古罗马','双城纪 · '+label).replace(/正在流式加载[^<]+/,'正在准备本章模型…')
 .replace('<header class="top-bar">','<header class="top-bar"><a id="chapter-cover" href="../index.html">‹ <b>双城纪</b>'+label+'</a><button id="tools-toggle" aria-expanded="false">课堂工具　☷</button>')
 .replace('<script type="module" src="js/tc_app.js"></script>',`
 <nav id="tour" aria-label="视角选择"><button id="view-prev" aria-label="上一处">‹</button><button id="section-name"></button><button id="show-views" title="打开机位目录">选择视角</button><small id="view-index"></small><button id="view-next" aria-label="下一处">›</button></nav>
 <dialog id="catalog"><article><header><b>选择视角</b><button id="atlas-button">切换图览 ↗</button><button id="catalog-close">关闭 ×</button></header><div class="sections"></div><div class="locations"></div></article></dialog>
 ${phone}<script>${guard}</script>`)
 write(city+'/index.html',t.replace('initial-scale=1.0','initial-scale=1.0, viewport-fit=cover').replace('shared/cinema.css','shared/cinema.css?v='+sha('shared/cinema.css')))
}

