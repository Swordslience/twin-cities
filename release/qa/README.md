# 北京篇本机复测

在包含 `dist30`、`dist29` 和 `r30src` 的工作目录下运行。脚本使用本机 Edge、Node.js、playwright-core 和 sharp，只监听本地回环地址。每批用一个新的测试目录名，输出保存在 `r30qa/<测试名>` 下。请串行跑浏览器，避免争用显卡。

## R30 北京最高画质

从工作目录运行。最后两条各自创建独立浏览器，下载课前资源、断网进入北京篇，测完 53 个机位后追加 12 轮光照及跨区操作。

    node r30src/release/qa/verify_ultra.mjs
    node r30src/release/qa/check.mjs pairRepeat 30 ultra shots 1920 '&prof=1'
    node r30src/release/qa/check.mjs lightRefRepeat 29 ultra shots 1920 '&prof=1'
    node r30src/release/qa/compare.mjs pairRepeatFull pairRepeat
    node r30src/release/qa/compare.mjs lightRefRepeat pairRepeat
    node r30src/release/qa/compare.mjs lightRefRepeatLight pairRepeatLight
    node r30src/release/qa/check.mjs candidateRepeat 30 ultra offline
    node r30src/release/qa/check.mjs controlRepeat 29 ultra offline

pair 开头的截图批次需要同时指定 prof=1。每个机位在同一浏览器冻结动画，先截优化版，再切换到全量倒影，检查相机匹配且发生了重绘。两个目录按相同的机位名称配对。这个开关只出现在诊断模式。以 lightRef 和 pair 开头的最高画质批次另存 12 张晨光、夕阳、夜间和正午对照，检查树木批次、光照与阴影。帧率测试不打开诊断模式。视觉差异可用 compare.mjs 的 over10 列定位，单位为百分比。

## 资源和档位

```powershell
node r24/verify_book_hashes.cjs dist30
node r30src/release/qa/verify_r29.mjs dist30
```

第二项同时检查各档位依赖的分片、课前缓存清单、图览哈希、实例更新和倒影树木的可见性。有同级 dist28 时额外检查 53 张图览是否逐张相同。

## 1080p 机位

```powershell
node r30src/release/qa/check.mjs finalBakedRepeat 29 baked perf
node r30src/release/qa/check.mjs offlineBakedRepeat 29 baked offline
node r30src/release/qa/check.mjs ultra28Repeat 28 ultra offline
node r30src/release/qa/check.mjs ultra29Repeat 29 ultra offline
node r30src/release/qa/check.mjs openingRepeat 29 ultra opening 1920 fc_joint fc_taihe fc_column fc_boughs
node r30src/release/qa/check.mjs phoneRepeat 29 baked phoneFile 854
```

- `perf` 逐个机位测转场与拖动。以 final 开头的测试名会追加 12 轮跨区、光照和缩放检查。每个机位 2200 ms 和 1200 ms 的统计窗会在浏览器下次回调时结束，出现卡顿时实际时间可超过窗口。
- `offline` 通过课前门户下载完整档位，断网后重新加载门户再进入场景。最高画质测 53 机位并追加 12 轮检查，贴图档抽查 5 个机位。
- `opening` 另记主线程长任务、纹理存储与渲染缓冲分配估算。诊断代码会增加开销。估算未包含驱动分配、几何数据、程序和所有暂存对象，不能用作物理显存读数。
- `phoneFile` 采用 iPhone UA 和触控窗口打开本地文件，关闭横屏提示。它使用桌面浏览器驱动，无法替代 iOS 实机。
- 每个测试读取 `results.json` 和 `test.log`。检查 errors 为空、机位数完整、无上下文丢失以及 GL 错误。含压力测试时还要检查 `stress.json` 共有 12 轮。统计值按机位计算，P95 取帧间隔升序数组的零基下标 floor(0.95 × 数量)。

## 定点画面对照

```powershell
node r30src/release/qa/check.mjs ultra28litRepeat 28 ultra shots
node r30src/release/qa/check.mjs ultra29ShotsRepeat 29 ultra shots
node r30src/release/qa/compare.mjs ultra28litRepeat ultra29ShotsRepeat
```

以 ultra28lit 开头的截图批次对每个机位手动请求一次阴影刷新。仅在截图时使用这一处理。测速保持各自原始行为。像素比较去除顶部 58 行和底部 62 行，统计最大通道差超过 10 的像素百分比，并检查主相机坐标。需确认共有 53 帧、相机一致，再查看差异较大的画面。动态阴影、反射和镜头中途的遮挡需另行检查。
