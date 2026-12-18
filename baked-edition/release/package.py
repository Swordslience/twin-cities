from pathlib import Path
import zipfile,hashlib,sys,json,re,shutil
P=Path
site,archives=map(P,sys.argv[1:3])
archives.mkdir(exist_ok=True,parents=True)
read=lambda f:(site/f).read_bytes()
def parsed(f):return json.loads(read(f).decode().split('=',1)[1].rstrip(';'))
def js(n,data):return ('window.'+n+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';').encode()
index=parsed('shared/index.js');book=parsed('book.js');shots=parsed('shared/chapters.js')
def digest(data):return hashlib.sha256(data).hexdigest()
def record(file):
 with zipfile.ZipFile(file) as z:
  assert z.testzip() is None
  assert len(z.namelist())==len(set(z.namelist()))
  return dict(file=file.name,bytes=file.stat().st_size,crc='ok',sha256=digest(file.read_bytes()),entries=len(z.namelist()))
for f,(n,h) in book['files'].items():
 data=read(f);assert len(data)==n and digest(data)==h,f
assert len(shots)==59
def make(name,files,virtual):
 file=archives/(name+'.zip')
 with zipfile.ZipFile(file,'w',compression=zipfile.ZIP_STORED if ('高清' in name or '完整' in name) else zipfile.ZIP_DEFLATED) as z:
  for f in sorted(set(files)):z.writestr(f,virtual[f] if f in virtual else read(f))
 r=record(file);print(name,r['bytes'],flush=True);return r
allfiles=[*book['files'],'sw.js','book.js','LICENSE.txt','使用说明.txt']
full=make('双城纪_R21_完整离线版',allfiles,{})
assert max((site/f).stat().st_size for f in allfiles)<25*10**6
report={'full':full,'packages':{},'site_bytes':sum(len(read(f)) for f in allfiles),'max_file':max(len(read(f)) for f in allfiles),'files':len(allfiles)}
for k,g in book['editions'].items():
 city,tier=k.split('-')
 label='北京篇' if city=='beijing' else '古罗马篇'
 level={'fast':'轻量模式','balanced':'均衡画质','ultra':'最高画质'}[tier]
 cfg=index['uploads'][k];ids={r['id'] for r in cfg['start']}|set(cfg['base'].values())|set(cfg['near'].values())
 if 'sky' in cfg:ids.add(cfg['sky']['id'])
 filtered={'map':{i:index['map'][i] for i in sorted(ids)},'uploads':{k:cfg}}
 network=[p for i in ids for p,n in index['map'][i]['parts']]
 pages=[r for r in shots if r['mode']==city]
 files=['index.html','LICENSE.txt','使用说明.txt','shared/chapters.js','shared/reader.css','shared/cinema.css','shared/index.js','shared/stage.js','shared/boot.js','atlas/index.html',city+'/index.html',*network,*['atlas/view/'+r['id']+'.webp' for r in pages]]
 root=city+'/index.html?quality='+tier
 stand=('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>双城纪 · '+label+' · '+level+'</title><a href="'+root+'">打开'+label+'</a><script>location.replace("'+root+'")</script></html>').encode()
 h=read('atlas/index.html').decode().replace('章节目录','本章三维').replace('href="../index.html"','href="../'+root+'"').replace('if(q.get(\'fallback\')){','if(q.get(\'fallback\')){document.querySelector("nav a").hidden=true;document.querySelector(".brand").removeAttribute("href");')
 fixed_index=js('TC_INDEX',filtered)
 chapter=read(city+'/index.html').replace(digest(read('shared/index.js')).encode(),digest(fixed_index).encode())
 spec={city+'/index.html':chapter,'index.html':stand,'shared/chapters.js':js('CHAPTERS',pages),'shared/index.js':fixed_index,'atlas/index.html':h.encode().replace(read('shared/chapters.js'),js('CHAPTERS',pages)).replace(b"q.get('city')==='rome'?'rome':'beijing'",repr(city).encode()),'使用说明.txt':('双城纪 R21　'+label+' · '+level+'\r\n\r\n请先解压到独立文件夹，再双击 index.html。无需安装或联网。整章拷贝时请保留目录结构。\r\n选择底部标题切换机位。无 WebGL 2 或希望即开即讲时，双击 atlas/index.html。\r\n本包固定画质，只含当前章节。古罗马为分场预览。\r\n').encode('utf-8-sig')}
 res=make('双城纪_R21_'+label+'_'+level,files,spec)
 res.update(models_MB=round(sum(len(read(f)) for f in network)/1e6,2),cache_MB=round(sum(len(read(f)) for group in g.values() for f in group)/1e6,2),views=len(pages))
 report['packages'][k]=res
(archives/'校验.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
(archives/'SHA256.txt').write_text('\n'.join(r['sha256']+'  '+r['file'] for r in [full,*report['packages'].values()])+'\n',encoding='utf8')


