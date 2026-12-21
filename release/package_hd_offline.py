from pathlib import Path
import zipfile, hashlib, json, sys

site = Path(sys.argv[1])
out = Path(sys.argv[2])
out.parent.mkdir(parents=True, exist_ok=True)
read = lambda f: (site / f).read_bytes()
raw = read('shared/index.js').decode('utf-8')
index = json.loads(raw.split('=', 1)[1].rstrip(';'))
edition = 'beijing-baked-hd'
cfg = index['uploads'][edition]
ids = {r['id'] for r in cfg['start']} | set(cfg['base'].values()) | set(cfg['near'].values())
if 'sky' in cfg:
    ids.add(cfg['sky']['id'])
filtered = {'map': {i: index['map'][i] for i in sorted(ids)}, 'uploads': {edition: cfg}}
fixed_index = ('window.TC_INDEX=' + json.dumps(filtered, ensure_ascii=False, separators=(',', ':')) + ';').encode('utf-8')
old_hash = hashlib.sha256(read('shared/index.js')).hexdigest()
new_hash = hashlib.sha256(fixed_index).hexdigest()
chapter = read('beijing/index.html').replace(old_hash.encode(), new_hash.encode())
assert new_hash.encode() in chapter, 'chapter index hash patch failed'

root_html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>双城纪 · 北京篇 · 贴图模式（高清版）R30.2.2</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;background:#102c29;color:#fff;font:16px/1.8 "Microsoft YaHei",system-ui;text-align:center}a{display:inline-block;margin:10px;padding:12px 22px;border-radius:8px;background:#e8d5a7;color:#182f2a;text-decoration:none;font-weight:700}small{display:block;max-width:680px;color:#b9c9c4;margin-top:16px}</style><h1>双城纪 · 北京篇</h1><p>贴图模式（高清版）· R30.2.2 低显存兼容 · 本机离线包</p><p><a href="beijing/index.html?quality=baked-hd">直接打开高清版三维</a><a href="atlas/index.html?city=beijing">先看图览</a></p><small>老 Intel HD/UHD 核显会自动启用低显存兼容（贴图封顶 1024、跳过 18 机位预热与 HDR）。若仍提示上下文丢失，请改用同目录“打开低显存兼容版.bat”或“打开超低显存兼容版.bat”，也可点击画面上的“切换图览”。正在打开高清版…</small><script>setTimeout(function(){location.replace('beijing/index.html?quality=baked-hd')},350)</script></html>'''.encode('utf-8')
lite_html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>双城纪 · 低显存兼容版（贴图封顶 1024）</title><script>location.replace('beijing/index.html?quality=baked-hd&hd=lite')</script><p>正在打开低显存兼容版（贴图封顶 1024）… <a href="beijing/index.html?quality=baked-hd&hd=lite">点此进入</a></p></html>'''.encode('utf-8')
lite512_html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>双城纪 · 超低显存兼容版（贴图封顶 512）</title><script>location.replace('beijing/index.html?quality=baked-hd&hd=lite512')</script><p>正在打开超低显存兼容版（贴图封顶 512，最省显存）… <a href="beijing/index.html?quality=baked-hd&hd=lite512">点此进入</a></p></html>'''.encode('utf-8')
bat = '@echo off\r\nstart "" "%~dp0index.html"\r\n'.encode('utf-8')
bat_lite = '@echo off\r\nstart "" "%~dp0低显存兼容版.html"\r\n'.encode('utf-8')
bat_lite512 = '@echo off\r\nstart "" "%~dp0超低显存兼容版.html"\r\n'.encode('utf-8')
readme = '''双城纪 R30.2.2 · 北京篇 · 贴图模式（高清版）本机离线包（低显存兼容版）

使用方法：
1. 先把整个 ZIP 解压到 D 盘或 E/F 盘的空文件夹（不要解压到 C 盘；单位电脑 C 盘只剩 200MB，空间不足会导致浏览器/页面文件/着色器缓存异常）。
2. 优先双击“打开高清版.bat”，或双击 index.html 后点击“直接打开高清版三维”。
   老 Intel HD / UHD 核显会自动进入低显存兼容模式（全部贴图封顶 1024、跳过 18 机位预热与 HDR 环境球），显存占用约为常规高清版的 1/7。
3. 如果“打开高清版.bat”仍提示“图形上下文丢失”，请依次改用：
   - “打开低显存兼容版.bat”  → 强制贴图封顶 1024（与自动兼容档相同，不再依赖显卡识别）；
   - “打开超低显存兼容版.bat” → 贴图封顶 512、最省显存（约 500MB 贴图上传，8G 内存/老核显最后兜底）。
   也可以直接在地址后手动加 &hd=lite 或 &hd=lite512。
4. 推荐使用 Edge 或 Chrome 桌面版，不要用 IE 兼容模式。此包从本地读取，不需要联网，也不需要“课前缓存”，不会占用浏览器 518MB 的 Cache Storage。
5. 本包只含北京篇“贴图模式（高清版）”。如显卡/显存不足导致三维未能载入，可点击画面上的“切换图览”。
6. 解压后约 520 MB；ZIP 约 500 MB。请保留目录结构，不要只拷贝 index.html。

关于 8G 内存 / C 盘只剩 200MB：
- 8GB DDR3 本身不是绝对跑不了，但核显共享系统内存 + Edge 的渲染进程 + 页面文件（虚拟内存）都需要内存/磁盘余量；C 盘只剩 200MB 时页面文件无法扩展，浏览器建 3D 上下文和上传贴图很容易被系统或驱动重置，表现就是“图形上下文丢失”。
- R30.2.2 已把高清档的贴图上传从约 6.8GB 降到常规模式（独显）不变、低显存兼容约 1.0GB、超低显存约 0.5GB；并跳过 18 机位预热与 HDR 环境球。
- 仍建议上课前尽量给 C 盘腾出至少 2~3GB（清临时文件/回收站/微信文件），并关闭其他 3D 网页、视频和占用显存的程序；离线包本身的“清除缓存”按钮位于目录页右上角“课前缓存”面板内，可一键清除全部双城纪缓存。
'''.encode('utf-8-sig')

files = {}
for p in site.joinpath('shared').rglob('*'):
    if p.is_file():
        files[p.relative_to(site).as_posix()] = p.read_bytes()
files['beijing/index.html'] = chapter
files['atlas/index.html'] = read('atlas/index.html')
for p in site.joinpath('atlas/view').glob('*.webp'):
    files[p.relative_to(site).as_posix()] = p.read_bytes()
files['LICENSE.txt'] = read('LICENSE.txt') if (site / 'LICENSE.txt').exists() else b''
files['packs'] = None
files['index.html'] = root_html
files['低显存兼容版.html'] = lite_html
files['超低显存兼容版.html'] = lite512_html
files['打开高清版.bat'] = bat
files['打开低显存兼容版.bat'] = bat_lite
files['打开超低显存兼容版.bat'] = bat_lite512
files['使用说明.txt'] = readme
files['shared/index.js'] = fixed_index

pack_paths = set()
for i in ids:
    for part, _ in index['map'][i]['parts']:
        pack_paths.add(part)

out.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_STORED, allowZip64=True) as z:
    for name, data in sorted(files.items()):
        if name == 'packs' or name == 'shared/index.js':
            continue
        z.writestr(name, data)
    for pack in sorted(pack_paths):
        z.write(site / pack, pack)
    z.writestr('shared/index.js', fixed_index)
print('written', out, out.stat().st_size)