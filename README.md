# Yarn Avalanche · 毛线大连消

用 LayaAir 3.4.4 打开 `PuzzleYarn.laya`，运行启动场景 `assets/Scene.ls`。入口为场景上的 `src/Main.ts`。UI、动画和输入都使用 LayaAir，按 750 × 1334 设计。运行时读取可用的 `tt.getSystemInfoSync().safeArea`，在浏览器里按窗口比例排列。

主界面点 Play 继续最新解锁的关卡，或打开 Pattern book 翻阅五页图鉴，点亮的关卡可以重玩。每一关按实际收线数量编织一件作品，在步数耗尽或无处落子前织完即胜利。最后一步会完整结算连锁，达标优先判胜。剩余步数达到初始预算的 12% 和 25% 时分别多获得一星。重玩保留最高星级。

首局把中间绿色正方形拖到中央虚线缺口。方块中心在手指上方约 104 个设计单位，按预览松手。分数下方显示放置和直接消除的预计得分，后续连锁另计。点右上角暂停按钮可开关音乐、音效、震动、减少动态效果，调整三档特效，也可重开。

## 关卡与道具

- `src/core/Levels.ts` 定义 50 个图案的顺序、目标、步数、开局密度、形状权重和道具次数。第 1 至 5 关目标为 39 至 59 格，第 6 关升至 80 格，此后每关增加 4 格，最后一关需要 256 格。第 6 至 20 关为 Hard，第 21 至 35 关为 Expert，第 36 至 50 关为 Master。后期逐渐减少小方块，增加异形和大型方块。
- `src/core/LevelSeeds.ts` 保存经过求解验证的开局种子。使用 `node tools/campaign.cjs` 复核可解性。若调整了规则，`node tools/campaign.cjs --search` 会重新搜索并覆盖这份种子表。测试中用 12 种策略变体筛选局面，模拟结果不能当作真人胜率。
- 每关每种道具可用一次，前五关可用两次。Shuffle 只重抽尚未使用的候选块。Snip 选中后点棋盘上有方块的一行，剪下现有毛线并正常触发重力。Undo 恢复上一步放置前的棋盘、手牌、随机状态、进度、得分和步数。换块和剪行会清空撤回记录。Moves 增加 5 步。
- `src/ui/Journey.ts` 控制首页、选关、胜利和失败画面。`src/ui/ToolBar.ts` 负责局内关卡信息和底部道具。`src/character/Pattern.ts` 负责图案逐行揭示，首关保留原先独立猫咪部件动画。

## 本地运行和回归

在项目根目录使用 PowerShell。IDE 运行不依赖 tools 的 npm 包。新机器若要使用离线工具和自动测试，先运行 `npm.cmd --prefix tools ci`，浏览器测试需要本地 Chrome。

| 命令 | 用途 |
| --- | --- |
| `node tools/preview.cjs` | 使用本机 LayaAir 库，在 http://127.0.0.1:7350 预览。按 Ctrl+C 停止 |
| `npm.cmd --prefix tools test` | TypeScript 检查、首局与不同重力模式、固定种子对局测试 |
| `npm.cmd --prefix tools run test:browser` | 启动临时预览，Chrome 自动测试鼠标、模拟触摸、不同尺寸、进度和存档 |
| `npm.cmd --prefix tools run test:levels` | 在 Chrome 里按解法逐关回放，模拟输入并加速时钟，检查全部胜利及解锁流程 |
| `npm.cmd --prefix tools run test:ide` | 项目在 IDE 中打开时，对 http://localhost:18090 执行一次真实首局拖拽 |
| `node tools/smoke.cjs` | 按时间采集画面，保存至 temp |

开发预览默认使用 F 盘的 LayaAirIDE 安装目录。换机器时可将环境变量 `LAYA_LIBS` 指向相同版本 IDE 的 `resources/engine/libs`。独立预览用 esbuild 注册 Main 的原始 UUID 并加载同一份 Scene.ls。游戏无需 DOM 界面或运行时 npm 依赖。测试使用独立的临时浏览器配置，不清理玩家存档。

## 核心规则

- 在 `src/core/GameConfig.ts` 调整基础 `score`、`anim`、`feedback`、`quality`、`audio` 和首局配置。视觉细节参数也分布在对应表现类。非零 `seed` 用于复现方块与补充队列，0 使用每关的验证种子。眨眼和粒子使用独立的随机数。
- `src/board/PieceGenerator.ts` 定义形状与旋转方向。每手三种不同形状，三个用完才补充。格子按从上到下的行优先顺序编号，空位为 -1，颜色为 0 到 5。
- `BoardModel.ts` 只处理逻辑坐标。`CascadeSystem.ts` 返回每轮棋盘快照、去重后的消除集合、移动路径、补充记录和奖励。`GameController.ts` 按状态播放这些记录，每轮收线结束才提交奖励。
- `advanced=false` 启用纯垂直重力。`advanced=true` 时，整列为空后把非空列按原顺序居中。`reserve=false` 可单独关闭补充。默认每步最多补 1 轮，每条外围空列最多 2 格，当轮总计最多 4 格。补充轮次另有 8 轮硬上限。真正清盘时不补。重力后同时形成的多行一次结算，同批共用一个连锁倍率。
- 开局推荐坐标为零起点 (3,3)。放置 4 格得 20 分，十字去重后 15 格得 225 分，收拢后右侧补 2 格，两行 16 格得 360 分。合计 605 分，剩余 10 格。31 格完成左耳，累计 39 格完成第一关的小猫。每一关单独计进度。
- `src/services/AudioManager.ts` 通过 Laya.SoundManager 播放 MP3，同文件的 SaveManager 使用 Laya.LocalStorage 保存解锁进度、各关最佳星级、最高分、引导及设置，键名为 `YarnAvalanche.v1`。

## 替换素材

- 运行时图像在 `assets/resources/yarn/`。背景 cloth.jpg、棋盘 board.png、面板 panel.png 均可同名替换。棋盘 736 × 736，首格左上角 (40,40)，格距 82。
- sprites.png 是 1024 × 1024 透明图集。区域由 `src/ui/Atlas.ts` 描述，前四项为 x、y、宽、高。猫部件最后两项为组装偏移。保持图集位置即可直接换图。六个颜色索引顺序为红、黄、绿、蓝、紫、橙。修改颜色时同步调整块、线轴、毛线球和 Config.colors。
- title.png 是首页标题，toys.png 按每行 10 件、共 5 行排列作品，每件 200 × 200 像素。patches.png 是按钮和道具图集。修改源图后用 `node tools/collection.cjs` 单独重建这三张图。
- 原始素材在 `tools/art/`。修改原图、裁切或制作工艺后，运行 `node tools/art.cjs` 重新输出运行时图片及坐标表。直接手工替换成品后请保留备份，重跑会覆盖这些输出。
- `assets/resources/audio/` 存放 25 个 MP3。可同名替换，或修改 `tools/sounds.cjs` 后运行 `node tools/sounds.cjs` 重新合成。Combo0 到 Combo4 的音高逐级上升。
- 测试用的临时局面只在 `tools/browser-test.cjs` 中注入，覆盖失败、清盘和作品完成边界。运行时代码不依赖测试入口。

本项目仅完成本地开发验证。没有执行 TikTok 发布流程。小游戏真机的音频策略、安全区、内存与帧率仍需上机确认。
