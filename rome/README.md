# 双城纪 · 罗马篇 · 广场巨像与锥顶水流（2026-12-29）

罗马城「城市功能」读图页的本轮精修：斗兽场一侧的广场上新增「广场巨像」机位，广场喷泉的锥顶换成了 94 股独立立体水流。本轮只更新**最高画质**与**贴图高清**两档（自包含单文件 HTML），其余档位沿用上一版页面。

> **2026-12-30 更新 · 全城换树精修（含凯旋门门前广场去 3 树）**：全城的地中海柏换用新的 T06 柏树模型（`assets/grove/`，内嵌进单文件），并按用户指定去掉凯旋门门前广场挡视野的 3 棵树（宽冠伞松 1 株 + 高柏、矮柏各 1 株，仅此 3 株，其余伞松一律保留不动）。本次只更新最高画质与贴图高清两档，新成品在 Release [`rome-2026-12-30`](https://github.com/Swordslience/twin-cities/releases/tag/rome-2026-12-30)：
>
> | 本地文件名 | Release 附件名 | 体积 | SHA-256 |
> |---|---|---:|---|
> | `81_罗马_巨像与喷泉_最高画质_全城换树精修版.html` | `rome-2026-12-30-ultra.html` | 170,670,115 B（162.76 MiB） | `8aeee72ff288ee13e999fa687fc0783471178b5dffbc9250a59dbf8ab0a30cdf` |
> | `82_罗马_巨像与喷泉_贴图高清_全城换树精修版.html` | `rome-2026-12-30-hd.html` | 145,622,179 B（138.88 MiB） | `cfff426a927d9659d57a00a585a00bd8cd0e5a0eddb336152ac03fbb0b03612c` |
>
> 换树实现：`src/grove.js`（新柏树园/阴影槽位与屏蔽槽位）、`src/treeKit.js` + `src/treeAssets.js`（读取 `<script data-grove>` 内嵌 GLB）；`src/scene.js` 在 `prepare()` 里按 `REMOVED_TREES`（339→[41]、342→[20]、337→[45]）跳过这 3 个实例，并把 `GROVE_HIDDEN_SLOTS`（131、45）传给 `createRomeGrove`；主渲染、全部阴影 pass 与流畅／均衡回退档同步屏蔽。改前改后对照见 `docs/凯旋门门前广场_去3树_改前改后.jpg`。
>
> 下文是 2026-12-29「广场巨像与锥顶水流」版本的说明（成品仍保留在 Release `rome-2026-12-29`）。

在线查看（国内 CDN，腾讯云 COS · 上海）：

| 入口 | 地址 |
|---|---|
| 画质选择页 | <https://g2510.pages.dev/history/twin-cities/rome/> |
| 最高画质 | <https://cloud1-d1gbkeavs8f824f83-1447897245.tcloudbaseapp.com/rome-city/ultra.html> |
| 贴图高清 | <https://cloud1-d1gbkeavs8f824f83-1447897245.tcloudbaseapp.com/rome-city/hd.html> |

进入网页后，点底部「斗兽场」→「广场巨像」，或「喷泉」→「广场相望」，就能看到这两处新做的景。

![实景复核：太阳神巨像与喷泉](docs/实景复核_巨像与喷泉.jpg)

## 本轮改了什么

### 太阳神巨像（新机位「广场巨像」）

- 主体沿用 Tripo 母模，保留太阳冠、船舵与球体，改用实时青铜材质。
- 左肘下方的石柱、柱头、柱脚用 Blender 5.2 原生几何重建；修正左肘与柱头的接触、双足落地（前脚掌着地，脚跟保留原有抬起姿势）。
- 新增机位「广场巨像」（60 号，归在「斗兽场」分组），讲解词：留意太阳冠、船舵和球体，再用基座旁的行人估计巨像的高度。左肘下的支柱与基座为艺术复原。
- 巨像模块在 `src/colossus.js`，由 `src/scene.js` 在场景装配时接入并替换掉原来的占位几何（`i === 364`）。

### 广场喷泉锥顶水流

- 锥顶从上一版的效果改为 94 股独立立体水流（39 组主干 + 分叉细股），带重力加速、分流、折射与水滴飞溅；保留下方喷头与池水。
- 水流轨迹由 `build/weir81.py`（Blender）生成 `build/weir.json`（94 条 track），运行时由 `src/plaza.js` 展开成几何，`build/spill.glsl.js` 负责着色。
- 「暂停水流 / 恢复」照常工作；喷泉三景（22 / 23 / 24）与新机位「广场巨像」（60）的图览静帧一并更新（`assets/stills/`）。

## 两档成品

单文件 HTML 自包含（无外链），体积都超过 GitHub 单文件 100 MB 的上限，所以放在本仓库的 Release 附件里：

<https://github.com/Swordslience/twin-cities/releases/tag/rome-2026-12-29>

| 本地文件名 | Release 附件名 | 体积 | SHA-256 |
|---|---|---:|---|
| `81_罗马_巨像与喷泉_最高画质.html` | `rome-2026-12-29-ultra.html` | 169,768,321 B（161.90 MiB） | `87997505299540aecf1c7a8d3a5a80842f71d52bb6da81ac09e6bc71b1247d45` |
| `82_罗马_巨像与喷泉_贴图高清.html` | `rome-2026-12-29-hd.html` | 144,720,385 B（138.02 MiB） | `2f983623ba26be5311d8e05fd65351636b5ae93d323685fb299361108e7e765a` |
| `83_罗马_巨像与锥顶水流预览.mp4` | `rome-2026-12-29-preview.mp4` | 37,112,787 B（1080P，约 17 秒） | `0dc1fd9402167b3a17f5bfc5462d3c0dc9d724ab50aa0c6e1741415af30acb94` |
| `84_罗马_巨像与喷泉实景复核.jpg` | `rome-2026-12-29-review.jpg` | 1,263,912 B | `d60784979df0d5370f52154cfac3605c734e4aa55118ddce5f53668b286ae80e` |

> 附件名用 ASCII：GitHub 会把中文文件名替换成点号。四个附件的 SHA-256 与上表一致（GitHub API 的 digest 已核对）。

本目录全部文件的哈希见 [SHA256.txt](SHA256.txt)；线上两档成品与这里的重建结果逐字节一致（见下）。

## 线上实测

用无头 Edge（1920×1080）直连 CDN：

- 最高画质约 8.7 s 就绪（`ready=3d`），贴图高清约 6.8 s；无控制台报错、无失败请求。
- 「斗兽场 → 广场巨像」「喷泉 → 广场相望」在线上两档均能正常切换并渲染（截图见下）。
- 本目录 `src/ + build/ + assets/`（加上上一轮基座）重建出的 81 / 82 与发布成品 SHA-256 完全相同。
- `docs/check81.json`、`docs/check82.json` 记录水流动态验收：22 / 23 / 24 三景逐帧有差、暂停后为 0、恢复后重新出现差异，`errors` 为空。

![选择画质](docs/screenshots/01_选择画质.jpg)

![城市功能 · 最高画质](docs/screenshots/02_城市功能_最高画质.jpg)

![广场巨像 · 最高画质](docs/screenshots/03_广场巨像_最高画质.jpg)

![广场相望 · 锥顶水流](docs/screenshots/04_广场相望_锥顶水流.jpg)

![广场巨像 · 贴图高清](docs/screenshots/05_广场巨像_贴图高清.jpg)

## 这个目录里有什么

```
src/                  最终 29 个模块（esbuild 入口 main.js；含 colossus.js / plaza.js / scene.js / grove.js …）
build/                组装与建模脚本
  assemble.cjs          把源码打包并嵌入 78/79 基座 → 81/82 两档成品（带 stills 参数时嵌入新机位图览）
  base78/               上一轮（喷泉动态精修）的源码基线；assemble 先铺底再打补丁
  cascade.cjs           plaza.js 的水流补丁（掺入 spill.glsl.js / stream81.inc）
  colossus.js           巨像模块（读取 sol-*.bin 并绘制）
  spill.glsl.js         锥顶水流的着色代码
  stream81.inc          锥顶水流几何模板（BLENDER_TRACKS 处替换成 weir.json）
  weir.json             94 股水流的轨迹数据（weir81.py 的输出）
  atelier81.py          Blender 5.2：Tripo 母模 + 重建柱体 → 几何数据 → Sol81.blend
  weir81.py             Blender：生成锥顶水流轨迹
  pack3.cjs / raw.cjs   几何压缩打包（meshoptimizer + zstd）→ sol-ultra.bin / sol-hd.bin
  Sol81.blend           巨像的 Blender 场景（含重建的柱与基座）
assets/
  sol-ultra.bin / sol-hd.bin（+ .json）  巨像几何与贴图包（两档）
  stills/               新机位图览静帧（ultra / hd 的 22·23·24·60 号机位，webp）
  grove/                2026-12-30 换树：地中海柏 GLB（两档各内嵌 2 个）与 TreeGen LICENSE
docs/
  实景复核_巨像与喷泉.jpg   离线网页实景复核拼图
  凯旋门门前广场_去3树_改前改后.jpg   2026-12-30 改前（左）改后（右）对照（上排最高画质 / 下排贴图高清）
  check81.json / check82.json   两档的水流动态验收记录
  screenshots/          README 用的线上截图
```

## 重新构建

前提：

1. Node.js 22+，并装好 esbuild 0.28.x 与 three：`CITY` 指向含 `node_modules` 的工程目录（脚本用它的 `nodePaths` 解析打包依赖），`NODE_PATH` 指向含 esbuild 的 `node_modules`（`assemble.cjs` 第一行直接 `require('esbuild')`）。
2. 上一轮两档基座 `78_罗马_喷泉动态精修_最高画质.html`、`79_罗马_喷泉动态精修_贴图高清.html`（166.5 MB / 142.4 MB，不在本仓）放到 `rome/outputs/`。
3. 把 `assets/sol-*` 与 `assets/stills/*.webp` 复制到 `build/`（脚本按当前目录读它们）。

```bash
cd rome/build
export CITY=/path/to/project            # 含 three 的 node_modules
export NODE_PATH=/path/to/node_modules  # 含 esbuild
node assemble.cjs stills
# → ../outputs/81_罗马_巨像与喷泉_最高画质.html
# → ../outputs/82_罗马_巨像与喷泉_贴图高清.html
```

2026-12-29 复核：用本目录内容在临时目录重建出的 81 / 82 与 CDN 上的发布成品 SHA-256 完全相同。

2026-12-30 全城换树版：以 12-29 的 81 / 82（Release `rome-2026-12-29`）为底，把末尾 `<script>…</script>` 换成用本目录 `src/`（入口 `main.js`，含新增的 `grove.js` / `treeKit.js` / `treeAssets.js`）esbuild 打包的脚本，并在 `<script>` 前插入两个 `<script type="application/octet-stream" data-grove="…">`（`assets/grove/italian-cypress-mature-1.glb` 与 `-2.glb` 的 base64）及许可注释。这样打出的两档与 Release `rome-2026-12-30` 附件逐字节一致。`build/assemble.cjs` 仍是 12-29 的流程，未改。

## 来源与说明

- 太阳神巨像（Colossus of Sol）是**教学性质的艺术复原**：没有实物留存，姿态、比例与左肘下的支柱、基座都只是示意；讲解词里已注明「左肘下的支柱与基座为艺术复原」。Tripo 母模与 `Sol81.blend` 为本项目自有素材。
- 广场喷泉的锥顶出水造型与 94 股水流轨迹由 `weir81.py` 程序化生成；喷头与池水沿用上一轮成果。
- 罗马城的其他资产与更早的建模脚本见仓库根目录 `scripts/build_rome_blender.py`、`scripts/build_rome_epic.py`。

---

版本：rome-2026-12-30（罗马篇 · 全城换树精修）
