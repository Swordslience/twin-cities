from pathlib import Path as P
import hashlib,base64,json,sys
site,out=map(P,sys.argv[1:])
out.mkdir(parents=True,exist_ok=True)
src=P(__file__).resolve().parents[1]
def js(f):return json.loads((site/f).read_text('utf8').split('=',1)[1][:-1])
index=js('shared/index.js');book=js('book.js')
assert {p.relative_to(site).as_posix() for p in (site/'packs').glob('*.js')}=={f for f in book['files'] if f.startswith('packs/')}
def fetch(i):
 rec=index['map'][i];assert not rec['gzip']
 data=b''.join(base64.b64decode((site/p).read_bytes().split(b'"')[3]) for p,n in rec['parts'])
 assert hashlib.sha256(data).hexdigest()[:20]==i
 return data
def sha(b):return hashlib.sha256(b).hexdigest()
h={}
def check(f,b):
 a=sha((src/f).read_bytes());assert a==sha(b),f;h[f]=a
cfg=index['uploads']['beijing-ultra']
assert not cfg['near']
for path,i in cfg['base'].items():check(path,fetch(i))
for pack in cfg['start']+[cfg['sky']]:
 data=fetch(pack['id'])
 for f,a,n,m in pack['items']:check(f,data[a:a+n])
expected={f.relative_to(src).as_posix() for d in ['models_opt','fine'] for f in (src/'assets'/d).glob('*.glb') if not f.name.startswith('rm_')}
assert set(cfg['base'])==expected
(out/'高清源文件SHA256.json').write_text(json.dumps(h,ensure_ascii=False,indent=2),'utf8')
print('identical',len(h),len(expected),'no gzip',len(list((site/'packs').glob('*.js'))))

