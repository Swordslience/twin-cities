# 《双城纪》北京陈设 GLB

这组离线脚本仅处理本次 8 个 Tripo 文件的布局和贴图。网页直接使用 assets/fine，正常预览、打包和部署都无需 Node.js。挂点数据由 build_forbidden_city_epic.py 随对应的建筑分组写入，渲染时由 js/tc_fine_assets.js 读取。

要重新生成模型，在本目录启动 PowerShell。下列步骤用 Node.js 24 验证过。减少面数会占用较多内存，按次序处理。

```powershell
npm install
$env:SOURCE = 'F:\3D素材'
$env:TEMP_MESH = Join-Path $env:TEMP 'twin-cities-mesh'
$items = 'crane','tortoise','lion','incense','urn','pillar','tree','trunk'
foreach ($item in $items) {
    node reduce.mjs $item
    if ($LASTEXITCODE -ne 0) { throw $item }
}
$env:MOUNT = 'yes'
$env:GLB_OUT = '../../assets/fine'
node pack.mjs @items
```

网页副本会修剪华表底部的现代围栏、铜龟的残座和铜缸的破损底部，针对专用台座校正高度与居中，并修正树木的连接位置。若要保留原始构图，将输出切换至另外的文件夹，并以 `$env:MOUNT = 'no'` 再次执行最后一行。原始 GLB 文件只读，输出文件夹须与原件分开。

远景使用顶点颜色，中景使用 WebP 底色，近景另带法线及金属度与粗糙度贴图。三个版本均使用 Draco。近景底色最高 2048，原图不足 2048 时保留原尺寸。讲解模型有减面和贴图损失，不能用于文物测绘。
