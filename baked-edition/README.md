# 双城纪 · R22 均衡模式（贴图版）/ baked edition

独立于 R21 收口版的「均衡模式（贴图版）」源码与构建脚本。内部档位键仍为 `baked`，缓存包仍为 `beijing-baked`，与旧「均衡模式（原版）」（`balanced` / `beijing-balanced`）完全分离，可同时部署、互不串缓存。

## 目录

- `js/`：R22 前端源码（在 R21 基础上改）。
  - `tc_materials.js`：`_bakedify` 烘焙材质（Lambert/Phong 替代 PBR 贴图集）；`setMoodEmissive` 保留 baked 白昼格扇/窗纸 emissive。
  - `tc_sky_water.js`：`createBakedBeijingWater` 青玉色水面解析反射（不启用平面反射以省 GPU）。
  - `tc_square.js`：广场纪念堂群雕等 baked 材质修正。
  - `tc_app.js`：baked 档渲染设置（原生 DPR、AA、2048 阴影、树 LOD、细部流式加载）与档位显示名「均衡模式（贴图版）」。
- `release/`：构建脚本、各档站点模板、`boot.js`、`packs.mjs`、`rebuild.mjs`（未包含构建产物与模型/贴图大包）。
- `assets/textures/baked_src/`：烘焙专用贴图源（`baked_screen_diff.webp` 等，已提亮窗纸）。
- `tools/merge_baked.mjs`、`tools/tree_lod.mjs`：合并 balanced 模型为 baked 合并块、保叶形树 LOD。
- `benchmark/`：1×/4×/5× CPU 降速对照页（`index.html` + `shots/`）与原始 `bench.json`。

## 构建 / 部署要点

1. 模型与原始资产不入库（仓库 `.gitignore` 忽略大资产）；本地工程需具备 `models/`、`models_opt/`、`fine/`、`textures/`、`release/baked` 等效目录与合并后的 `release/baked/baked/models_opt`。
2. 贴图或源码改动必须跑完整 rebuild（不能只重打 `stage.js`）：
   ```powershell
   $env:REUSE_LOD='1'
   node src22/release/rebuild.mjs ../dist22
   ```
3. 发布测试站同时保留两套均衡档位（否则缓存包/切档会出问题）：
   - `beijing-balanced`：均衡模式（原版），约 137 MB
   - `beijing-baked`：均衡模式（贴图版），约 136 MB
   - 测试站 `https://twin-cities-baked.pages.dev/` 通过裁剪 `shared/index.js` 只保留这两个档位，并同步改写 `beijing/index.html` 中 `shared/index.js` 的 SRI 哈希。
4. 档位显示名：`baked` →「均衡模式（贴图版）」，`balanced` →「均衡模式（原版）」；内部键与缓存 key 不改。

## 基准口径（重要）

- `benchmark/bench.json` 为同一开发机 Edge 无头模式、1280×720、同机位同路线下，用 CDP `Emulation.setCPUThrottlingRate` 的 1×/4×/5× CPU 降速对照。
- 降速只作用于 CPU，不会把测试机显卡/内存变成 Intel HD Graphics 4600 + 8 GB DDR3；**模拟数据只用于筛方案，不代表 HD 4600 真机帧率**，最终以教室 HD 4600 实测与人工终审为准。
- 同机位看起来退步即不替换，继续打磨小样；画质/美感优先（瓦纹、檐下彩画、栏杆层次不能糊）。

## 已知遗留

- `fc_vault` 左侧暗红斜坡为 R21 均衡同款 balanced 旧几何遗留，尚未修。
- `fc_tablet` 匾框仍为灰石质感，未做成参考白玉金钉。
- 水面为解析着色器反射，未做平面反射。
- 部分合并块较大（如神武门、国旗杆镜头 4.7–4.8M tris），GPU 侧压力仍需 HD 4600 真机确认。