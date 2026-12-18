import {spawnSync} from 'node:child_process';
import path from 'node:path';import fs from 'node:fs';import {fileURLToPath} from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const src=path.resolve('..'),out=path.resolve(process.argv[2]||'../dist');
function run(name,...args){const job=spawnSync(process.execPath,['--expose-gc',name,...args],{stdio:'inherit'});if(job.status!==0)throw job.error||Error(name)}
if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('请选择一个新的空目录生成发布版，以免混入旧资源。');
if(!process.env.REUSE_LOD)process.env.REBAKE='1';
run('lod.mjs',src,'baked');run('packs.mjs',src,out);run('build.mjs',src,out);run('readers.mjs',out);
fs.copyFileSync(src+'/vendor/three/LICENSE',out+'/LICENSE.txt');
fs.copyFileSync('site/使用说明.txt',out+'/使用说明.txt');
console.log('输出目录',out)
