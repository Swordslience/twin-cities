from pathlib import Path
import zipfile, json, sys, hashlib

# Package a single-edition file:// site (built with R31_MODE=file/compat and
# R31_ONLY_EDITION=beijing-baked-hd) into a compressed offline ZIP.
site = Path(sys.argv[1])
out = Path(sys.argv[2])
label = sys.argv[3] if len(sys.argv) > 3 else 'R31.0'
read = lambda f: (site / f).read_bytes()
raw = read('shared/index.js').decode('utf-8')
if not raw.startswith('window.TC_INDEX='):
    raise SystemExit('shared/index.js has unexpected format')
index = json.loads(raw.split('=', 1)[1].rstrip(';'))
edition = 'beijing-baked-hd'
if list(index.get('uploads', {}).keys()) != [edition]:
    raise SystemExit('offline site must contain only '+edition)
cfg = index['uploads'][edition]
ids = {r['id'] for r in cfg['start']} | set(cfg['base'].values()) | set(cfg['near'].values())
if 'sky' in cfg:
    ids.add(cfg['sky']['id'])
pack_paths = set()
for i in ids:
    for part in index['map'][i]['parts']:
        pack_paths.add(part[0])

root_html = f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>双城纪 · 北京篇 · 贴图模式（高清版）{label}</title><style>body{{margin:0;min-height:100vh;display:grid;place-content:center;background:#102c29;color:#fff;font:16px/1.8 "Microsoft YaHei",system-ui;text-align:center}}a{{display:inline-block;margin:10px;padding:12px 22px;border-radius:8px;background:#e8d5a7;color:#182f2a;text-decoration:none;font-weight:700}}small{{display:block;max-width:700px;color:#b9c9c4;margin-top:16px}}</style><h1>双城纪 · 北京篇</h1><p>贴图模式（高清版）· {label} · 本机离线包</p><p><a href="beijing/index.html?quality=baked-hd">直接打开高清版三维</a><a href="atlas/index.html?city=beijing">先看图览</a></p><small>两个版本都需要完整解压 ZIP，请先完整解压到 D/E/F 盘，不要只复制 HTML。老 Intel HD/UHD/Iris、AMD 核显与未知显卡会自动进入低显存兼容模式。若仍提示上下文丢失，请改用同目录“打开低显存兼容版.bat”或“打开超低显存兼容版.bat”，也可点击画面上的“切换图览”。正在打开高清版…</small><script>setTimeout(function(){{location.replace('beijing/index.html?quality=baked-hd')}},350)</script></html>'''.encode('utf-8')
lite_html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>双城纪 · 低显存兼容版（贴图封顶 1024）</title><script>location.replace('beijing/index.html?quality=baked-hd&hd=lite')</script><p>正在打开低显存兼容版（贴图封顶 1024）… <a href="beijing/index.html?quality=baked-hd&hd=lite">点此进入</a></p></html>'''.encode('utf-8')
lite512_html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>双城纪 · 超低显存兼容版（贴图封顶 512）</title><script>location.replace('beijing/index.html?quality=baked-hd&hd=lite512')</script><p>正在打开超低显存兼容版（贴图封顶 512，最省显存）… <a href="beijing/index.html?quality=baked-hd&hd=lite512">点此进入</a></p></html>'''.encode('utf-8')
bat = '@echo off\r\nstart "" "%~dp0index.html"\r\n'.encode('utf-8')
bat_lite = '@echo off\r\nstart "" "%~dp0lite.html"\r\n'.encode('utf-8')
bat_lite512 = '@echo off\r\nstart "" "%~dp0lite512.html"\r\n'.encode('utf-8')
readme = f'''双城纪 {label} · 北京篇 · 贴图模式（高清版）本机离线包

使用方法：
1. 先把整个 ZIP 解压到 D 盘或 E/F 盘的空文件夹（不要解压到 C 盘；单位电脑若 C 盘只剩几百 MB，空间不足会导致浏览器/页面文件/着色器缓存异常）。
2. 优先双击“打开高清版.bat”，或双击 index.html 后点击“直接打开高清版三维”。
   老 Intel HD/UHD/Iris、AMD 核显、未知显卡会自动进入低显存兼容模式（全部贴图封顶 1024、跳过 18 机位预热与 HDR 环境球）。
3. 如果仍提示“图形上下文丢失”，请依次改用：
   - “打开低显存兼容版.bat”  → 强制贴图封顶 1024；
   - “打开超低显存兼容版.bat” → 贴图封顶 512、最省显存。
   也可双击 lite.html 或 lite512.html，或在带 quality 参数的网址末尾加 &hd=lite 或 &hd=lite512；独显可加 &hd=full 强制全量。
4. 推荐使用 Edge 或 Chrome 桌面版，不要用 IE 兼容模式。此包从本地读取，不需要联网，也不需要“课前缓存”。
5. 本包只含北京篇“贴图模式（高清版）”。如显卡/显存不足导致三维未能载入，可点击画面上的“切换图览”。
6. 本包使用 ZIP Deflate 6 打包；ZIP 小于解压后的目录，解压需要与目录同等大小（请预留空间）。解压后请保留目录结构。

关于 8G 内存 / C 盘空间不足：
- 8GB 内存本身不是绝对跑不了，但核显共享系统内存 + Edge 渲染进程 + 页面文件（虚拟内存）都需要内存/磁盘余量；C 盘过满时页面文件无法扩展，浏览器建 3D 上下文和上传贴图容易被系统或驱动重置。
- 仍建议上课前给 C 盘腾出至少 2~3GB，并关闭其他 3D 网页、视频和占用显存的程序。
- 若浏览器里已有旧版缓存，可回到目录页的“课前缓存”面板，用“清除全部缓存”清理全部 twin17 缓存后再载入。
'''.encode('utf-8-sig')

out.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as z:
    for p in sorted(site.rglob('*')):
        if not p.is_file():
            continue
        rel = p.relative_to(site).as_posix()
        if rel.startswith('packs/') or rel in ('index.html', 'lite.html', 'lite512.html', 'sw.js', '_headers', '使用说明.txt', '低显存兼容版.html', '超低显存兼容版.html', '打开高清版.bat', '打开低显存兼容版.bat', '打开超低显存兼容版.bat'):
            continue
        z.write(p, rel)
    for pack in sorted(pack_paths):
        z.write(site / pack, pack)
    z.writestr('index.html', root_html)
    z.writestr('低显存兼容版.html', lite_html)
    z.writestr('lite.html', lite_html)
    z.writestr('超低显存兼容版.html', lite512_html)
    z.writestr('lite512.html', lite512_html)
    z.writestr('打开高清版.bat', bat)
    z.writestr('打开低显存兼容版.bat', bat_lite)
    z.writestr('打开超低显存兼容版.bat', bat_lite512)
    z.writestr('使用说明.txt', readme)
print('written', out, out.stat().st_size, 'pack paths', len(pack_paths))