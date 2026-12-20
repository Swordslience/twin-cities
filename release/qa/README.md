# 北京篇本机复测

在包含 `dist28`、`dist29` 和 `r29src` 的工作目录下运行。脚本使用本机 Edge、Node.js、playwright-core 和 sharp，只监听本地回环地址。每批用一个新的测试目录名，输出保存在 `r29qa/<测试名>` 下。请串行跑浏览器，避免争用显卡。

## 资源和档位

```powershell
node r24/verify_book_hashes.cjs dist29
node r29src/release/qa/verify_r29.mjs dist29
```

第二项同时检查各档位依赖的分片、课前缓存清单、图览哈希、实例更新和倒影树木的可见性。有同级 dist28 时额外检查 53 张图览是否逐张相同。

## 1080p 机位

```powershell
node r29src/release/qa/check.mjs finalBakedRepeat 29 baked perf
node r29src/release/qa/check.mjs offlineBakedRepeat 29 baked offline
node r29src/release/qa/check.mjs ultra28Repeat 28 ultra offline
node r29src/release/qa/check.mjs ultra29Repeat 29 ultra offline
node r29src/release/qa/check.mjs openingRepeat 29 ultra opening 1920 fc_joint fc_taihe fc_column fc_boughs
node r29src/release/qa/check.mjs phoneRepeat 29 baked phoneFile 854
```

- `perf` 逐个机位测转场与拖动。以 final 开头的测试名会追加 12 轮跨区、光照和缩放检查。每个机位 2200 ms 和 1200 ms 的统计窗会在浏览器下次回调时结束，出现卡顿时实际时间可超过窗口。
- `offline` 通过课前门户下载完整档位，断网后重新加载门户再进入场景。最高画质测 53 机位并追加 12 轮检查，贴图档抽查 5 个机位。
- `opening` 另记主线程长任务、纹理存储与渲染缓冲分配估算。诊断代码会增加开销。估算未包含驱动分配、几何数据、程序和所有暂存对象，不能用作物理显存读数。
- `phoneFile` 采用 iPhone UA 和触控窗口打开本地文件，关闭横屏提示。它使用桌面浏览器驱动，无法替代 iOS 实机。
- 每个测试读取 `results.json` 和 `test.log`。检查 errors 为空、机位数完整、无上下文丢失以及 GL 错误。含压力测试时还要检查 `stress.json` 共有 12 轮。统计值按机位计算，P95 取帧间隔升序数组的零基下标 floor(0.95 × 数量)。

## 定点画面对照

```powershell
node r29src/release/qa/check.mjs ultra28litRepeat 28 ultra shots
node r29src/release/qa/check.mjs ultra29ShotsRepeat 29 ultra shots
node r29src/release/qa/compare.mjs ultra28litRepeat ultra29ShotsRepeat
```

以 ultra28lit 开头的截图批次对每个机位手动请求一次阴影刷新。仅在截图时使用这一处理。测速保持各自原始行为。像素比较去除顶部 58 行和底部 62 行，统计最大通道差超过 10 的像素百分比，并检查主相机坐标。需确认共有 53 帧、相机一致，再查看差异较大的画面。动态阴影、反射和镜头中途的遮挡需另行检查。
