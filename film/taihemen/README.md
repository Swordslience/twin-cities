# 《双城纪》太和门 A01 本机交接

请在这个工作区继续拍摄。打开下列目录的 HANDOFF.md 即可恢复进度。

F:\codex\2026-12-17\cli-https-www-doubao-com-work\work\film_thm_a01

## 1　入口

- 当前工作区为上述目录的上一级。北京篇沿用 DS01 同一套 dist301 原始模型、资源包和灯光。拍摄入口已装好中门、侧门和门框，不要再往场景添加第二套门。
- 拍摄页用 /beijing/taihemen.html?quality=ultra&shot=fc_courtyard&shoot=1 ，由 shoot.mjs 自动提供本机服务。这个地址省略了本机临时端口。使用原来的 /beijing/ 根入口不会加载新门。
- 手动检查可打开 dist301\beijing\taihemen.html，选画质，等首帧出现后使用页面下方的播放、拖动、穿门、正面和侧面按钮。拍摄参数 shoot=1 会关闭这套控件。
- 模型和接入源码在 r30src\film\taihemen。摄影入口在 film_thm_a01\shoot.mjs。生成的门页、boot、stage 在 dist301 内。无需修改原来的 film_b1_ds01、dist301\shared\stage.js 或 packs。

## 2　先看试拍

先看 film_thm_a01 中的 A01_scene.mp4、framed.png、front.png、side.png、reveal.png 和 poses.json。影片为 6 秒 30 fps 的静音试拍。开门重点是窄缝中看见金顶，门扇框住太和殿，镜头随后穿过门槛。门钉和铜环随门板运动。两侧和金线为按参考画面搭建的拍摄构件，尺寸按现有模型适配，未经建筑测绘。不要把这次的试镜当作最终定稿。

需要复拍时在工作区执行，运行会写入同名结果。先给需要保留的旧片另存一份。

~~~powershell
Set-Location -LiteralPath 'F:\codex\2026-12-17\cli-https-www-doubao-com-work\work'
node .\film_thm_a01\shoot.mjs
node .\film_thm_a01\shoot.mjs --movie
~~~

第一条 node 命令只输出九个机位的 1080p PNG。第二条命令一次生成九图和完整开门短片，两条选其一。参数 --movie 会在 film_thm_a01 写入 A01_scene.mp4 和 A01_track.json。两个拍摄进程不要同时运行。确认已有短片后无需重拍。

## 3　控制

~~~js
const api = window.__TWIN_CITIES__;
const door = await api.taiheGateReady;
api.setPins(false);
api.setMood('morning');
door.time(3.0); // 0 到 6 秒，3 秒对应 44°，5.5 秒以后 88°
api.setCam([0,5.28,308.7],[0,6.4,300]);
api.markShadowDirty();
~~~

- door.angleFraction(0.5) 直接控制角度比例。door.time(t) 则用模型的开合动画。door.shot(t) 使用内置穿门曲线。door.inspect() 返回实际角度和坐标。
- 自定义相机时让镜头时间与开门时间分开。默认 shoot.mjs 的 r.sample 每帧调用 api.taiheGate.time(t)，如果改成单独的 gateTime，要同步改这个调用。已接入的近景机位都用短注视距离，避免近裁剪面切掉门板。以 door.closeTarget(pos, [0,17,95]) 求同方向的近目标，再传给 api.setCam(pos,target)。穿过门洞时保持 x 靠近 0，近景目标点始终在前方。
- 坐标为米，Y 向上，朝北看时 Z 减小。门基准点为 (0,3.6,300)。各帧从同一秒数计算相机、门扇与投影。自定义镜头曲线只需改 r30src\film\taihemen\fit.mjs 的 camera 函数，shoot.mjs 的视频拍摄会直接读取。要同步到交互页、改模型或改接入逻辑，再执行 node .\r30src\film\taihemen\build.cjs 。它只生成专用拍摄入口的三个文件，遇到基础版本或手工改动不匹配会停止。
- project 内原有剧照与文件校验不变。撤回本机新增入口只需按 installed.json 核对并移走专用的三个新增文件。original 内存有未改动的北京篇入口及原 boot、stage 备份。源码和拍摄文件可独立归档。

## 4　下一镜

A01 只负责从门内揭示太和殿。B1 起点在 (0,1.72,207)，与门口还有一段距离。建议按中轴构图做匹配剪接，避免一帧跨越广场。B1 继续保留 DS01 的三殿收尾，先低清预演前半段沿御路贴近、从铜缸或栏杆旁转出、台基上升后展开三殿。音轨、配乐及对外发布留待另行确认。

## 5　参考图对照及检查

用户提供的官方图以暗部朱门和金线框住明亮的太和殿。构图参考以 framed.png 为准，门开启角约 80.8°。实拍推进版在第 3 秒前后逐步展露太和殿，开门后会继续向前穿过门洞，和固定正面机位有区别。当前模型的钉帽偏金亮，边框线条比参考图密。两侧门扇按中间门扇复制后固定，封板和描金压条仅用作电影机位的周边衔接。沿用现有门板与铺首造型。用户已认可大体方向，本次未做外部考据。

复核命令为 python .\film_thm_a01\verify.py 。它读取成片、轨迹、原入口备份和专用入口清单，并使用 FFmpeg 完整解码。拍摄成功后不会留下常驻渲染服务。请勿同时启动两套 ultra 页面。
