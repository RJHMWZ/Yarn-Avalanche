# Yarn Avalanche · 毛线大连消

用 LayaAir 3.4.4 打开 `PuzzleYarn.laya`，运行启动场景 `assets/Scene.ls`。入口为场景上的 `src/Main.ts`。游戏固定竖屏布局，以 750 × 1334 为设计尺寸。宽屏窗口中画面按高度等比缩放并居中，左右黑边不响应点击。长屏手机保留竖向间距适配。运行时通过 `TTMinis.game` 或 `tt` 读取安全区及胶囊位置。TT 构建脚本将 `game.json` 的 `deviceOrientation` 设为 `portrait`。

首页与局内统一使用浅蓝织物底色、奶油色包边和暖黄按钮。首页主图由六块针织方块和一团红毛线组成。棋盘上方显示关卡、分数和剩余步数。毛线收集量由棋盘下方的线轴呈现。主菜单不放角色。50 关各有一幅可爱的编织作品，从第 1 关的橘猫到第 50 关的彩虹星。关卡底稿、走针动画、结算和排行榜头像共用作品图集。运行 `node tools/html-build.cjs --campaign` 后，使用 `npm.cmd --prefix tools run test:garden` 检查第一关的收集进度和通关流程，同时把 8 张长屏截图保存到 `release/Garden/`。追加 `-- --fabrics` 可在第 4 关的同一局面逐套切换并记录 10 套材质。

主界面点 Level 按钮继续最新解锁的关卡。第 50 关通关后点击 Home 返回首页，可再次挑战第 50 关。开局先展示待织的淡色底稿，再翻到棋盘。消除的毛线优先缠上同色轴，收满后线轴会系起同色蝴蝶结，多余毛线补到空位最多的轴。六个线轴集满后，棋盘翻回图案面，六股毛线汇到交叉的织针上，沿弧线往返织出作品。最后一步会完整结算连锁，达到目标即通关。主线和每日挑战都只记录通关结果，剩余步数不影响奖励。

从首页左上角的头像进入 **Profile → Skins**。点选材质即可预览六种颜色，并依次试听镜像放置声和消除声。点 **Save** 与个人资料一起保存。关卡内仍可点左上角暂停，从 **Resume** 下方打开 **Skins**，点 **Use skin** 应用后回到暂停面板。两个面板均支持点右上角关闭并放弃修改。原版 **Classic** 和 10 套针织、绗缝及绒面材质都可直接使用。换肤会统一替换所有方块的整面纹理，手牌、拖动、镜像预览和消除时保持一致。

## 轻量菜单模板

- `src/core/GameConfig.ts` 中的 `Config.menu.transitions` 控制首页入场、面板入场和织物卷边。系统开启减少动态效果时跳过新增过场。
- 首页左上角的头像打开个人资料，右上角的齿轮打开设置。点名字或铅笔输入 1 至 12 个字符。切换 **Avatars**、**Frames** 和 **Skins** 时会保留各项选择。点 **Save** 一次保存名字、头像、头像框和方块皮肤。
- 姓名、头像和头像框存入本机 `YarnAvalanche.v1` 的 `profile` 对象。旧存档默认使用 Player、针织小花和蓝色缝线框。首页与排行榜都读取这份资料，通关不会替换玩家选择的头像。
- `src/core/PlayerProfile.ts` 定义可选头像的图集编号和输入限制。`src/ui/Avatar.ts` 绘制头像与边框。`src/ui/Profile.ts` 负责预览，`src/services/NameInput.ts` 负责网页输入框与小游戏键盘。切换头像不依赖关卡进度。
- 设置和暂停面板共用三个独立开关。旧存档首次加载时，音效开关跟随之前的音乐总开关。关闭旧版声音的玩家升级后仍保持静音。
- 网页用 **Esc** 逐层返回。原生宿主可调用 `GameController.back()`，返回 `true` 表示游戏已处理返回动作。当前仓库没有新增 Android 宿主。开局卷边与底稿展示同时播放 320 毫秒，无额外停顿。
- 自定义资料的交互参考 [Color Block Jam 的名字、头像与边框设置](https://rollic.helpshift.com/hc/en/24-color-block-jam/faq/1238-how-to-change-name-profile-picture-or-frame/?p=android) 和 [Royal Kingdom 的头像框显示规则](https://dreamgames.helpshift.com/hc/en/6-royal-kingdom-1676903479/faq/463-frame/)。过场参考 [Flutter 休闲游戏模板](https://github.com/flutter/games/blob/main/templates/basic/lib/style/my_transition.dart)。使用项目现有的 LayaAir 引擎和毛线素材。

前三关分别展示左右、上下和主对角线镜像。每关的重力方向固定，依次向下、向右、向上。教学时金框标出放置位置，青框标出镜像副本。消除后，箭头和亮边指向毛线将要聚拢的一侧。教学落点在 [Campaign.ts](src/core/Campaign.ts)，其中 `showGravity` 标记需要强调重力的步骤。

| 关卡 | 玩家操作 | 观察结果 |
| --- | --- | --- |
| 1 · 左右镜像 | 把绿条拖入横排缺口，等方块落稳，再把紫色方块拖到任一底角 | 镜像补齐另一侧，消行后八格毛线向下落五至六格。第二步同时补齐两个底角，消掉最后两行。 |
| 2 · 上下镜像 | 把绿竖条放在横线下方，用紫色单格补齐中间的断口，再用黄横条补右下角 | 上下两段绿条先停在原处。补满整列后，十二格毛线向右滑四至六格。最后一步同时补齐右上、右下两个缺口。 |
| 3 · 斜线镜像 | 把绿横条拖到左下，消除后把紫色单格放到左下角，最后把黄竖条放在右上角 | 绿横条映成右上方的竖条，同时消掉底行和右列。十三格毛线向上移四至六格。第二步只靠单格的副本就能补满顶行。 |

方块中心在手指上方约 104 个设计单位，按预览松手。顶部居中显示关卡，下一行左侧星标显示已通关累计分，右侧显示剩余步数。点左上角暂停，可分别切换 Sound FX 音效、Music 音乐和 Vibration 震动，也可重开。

## 关卡与道具

- [Campaign.ts](src/core/Campaign.ts) 逐关记录 8×8 棋盘、首盘形状和颜色、第二盘形状、收集目标、重力、镜像及教学落点。每一关的注释说明设计意图。前三关只用一盘。第 4 关开始自由操作，开局能从三块中任选一块，换盘时重力从向上转为向右。第二盘使用首盘配色以外的颜色。颜色不影响消除。
- `src/core/Levels.ts` 管理作品顺序、步数、后续方块权重和道具次数。目标随题型调整。十字镜像能同时补四处，收集目标也相应提高。
- 每关以 1,024 次无道具模拟中找到的最短路线为基准，未穷举所有解。第 4 关起按开局多给 2 至 4 步。第 4 关用 7 步收集 48 格，第 50 关用 21 步收集 216 格。
- `src/core/LevelSeeds.ts` 保存第三盘起使用的发牌种子。`node tools/campaign.cjs` 复核无道具通关路线和步数余量。`node tools/campaign.cjs --search` 对每个候选种子试跑 12 次，筛选后覆盖种子表，换种子后需要重新测算 `routeMoves`。模拟结果不能当作真人胜率。
- 前三关隐藏道具。第 4 关起每种道具每关可用一次。调试模式下每种道具每关可用 99 次。Shuffle 只重抽尚未使用的候选块。Snip 选中后点棋盘上有方块的一行，剪下现有毛线并正常触发重力。Undo 恢复上一步放置前的棋盘、手牌、随机状态、收线进度、对称方式、重力方向和步数。Moves 每次增加 2 步。步数耗尽时复活仍给 5 步。最右侧的毛线球会预览方块最密集的 3×3 区域。按住棋盘滑动可调整范围，松手后拆线并收集到线轴，边缘按棋盘范围裁切，不消耗步数。再次点按钮、松手时选区为空或移出棋盘均不消耗道具。换块、剪行和毛线球会清空撤回记录。
- `src/ui/Journey.ts` 控制首页、胜利和失败画面。`src/ui/GameHUD.ts` 负责局内关卡信息，`src/ui/ToolBar.ts` 负责底部道具。`src/character/Pattern.ts` 负责棋盘翻面、双针编织和成品展示。

## 难度曲线

下表按关卡分段。路线步数取每关模拟找到的最短无道具路线。通关率取普通策略每关 1,000 局的平均值，模拟时不看下一盘手牌，不使用道具或复活。不同关卡会有起伏，这组结果用于比较难度趋势。

| 关卡 | 路线步数 | 模拟通关率 | 主要挑战 |
| --- | --- | --- | --- |
| 4–10 | 5–8 | 86.9% | 自选顺序、换盘转向、用两块补缺 |
| 11–20 | 8–10 | 76.5% | 预判多份副本，为大块留空 |
| 21–30 | 11–13 | 64.0% | 跨分区放置，利用不同重力整理棋盘 |
| 31–40 | 13–15 | 51.8% | 为下一盘的镜像或重力变化做准备 |
| 41–50 | 16–19 | 39.1% | 连续换向，组合多种镜像，控制剩余步数 |

## 棋盘玩法

50 关都使用对称。普通方块要完整放进空位，副本只补空位，重叠处只计一次。颜色和材质不影响判定。斜缝负责翻折，消除仍要求填满整行或整列。所有开局都没有完整的行或列，也无法一步清屏。

| 关卡 | 变化 | 需要考虑的问题 |
| --- | --- | --- |
| 1–3 | 三种镜像，三种固定重力 | 副本会出现在哪里？消除后毛线往哪边移动？ |
| 4–5 | 固定左右镜像，换盘时重力旋转 | 同一盘内方向会变吗？用完这一盘后，重力朝哪边？ |
| 6–10 | 向左重力、上下镜像、两条对角线、两步搭桥 | 横条何时能补一列？不能直接消除时，怎样用两块搭桥？ |
| 11–20 | 中心对称、十字、双对角线和四向旋转 | 两个弯钩要相对还是同向？贴近中心让副本重叠，能否给大块留出位置？ |
| 21–24 | 将左右两半或上下两半分别对折 | 第 22 关一根四格横条跨过中间，两端分别映到外缘，刚好铺满一行。 |
| 25–30 | 改变固定的重力方向 | 消除后，哪些毛线会移到另一片镜区？ |
| 31–39 | 用完托盘时切换对称方式 | 第 34 关先给十字块开路，换盘后副本减少。第 35 关反过来，先为下一盘的四份方块让路。 |
| 40–44 | 对称固定，重力每盘顺时针转 90° | 上一盘留下的横槽会不会被侧向移动填上？ |
| 45–49 | 对称和重力同时改变 | 第 48 关先做四份，再用两份修补缺口，最后沿十字铺开。 |
| 50 | 五向回旋 | 先用左右、上下、主对角线，再切到风车和双对角线。五种对称与四种重力交错，第二次遇到同一面镜子时落向已不同。 |

前三关分别引导 2、3、3 步。只能拖动高亮方块，落在另一侧形成相同棋盘也算正确。放错或取消不扣步。消除过程中不预存下一次拖动。棋盘落稳后立即显示下一步。减少动态效果时保留静态提示。

从第 4 关起，玩家自行选择方块和落点。停手时不会自动提示答案。拿起方块后可以查看副本和消除预览，消除期间可以预先拖动下一块。

[重力引导](src/feedback/GravityEffects.ts)随游戏事件短暂显示。第 1 关第一步、第 2 关第二步和第 3 关第一步触发消除后，镜头轻轻推近，落点一侧亮起，薄荷色布艺箭头先指明方向，随后方块沿这个方向移动。方块落稳时镜头和光效复原。开启减少动态效果时使用短暂的静态箭头，关闭镜头推近和拖尾。

从第 4 关起，翻开棋盘时大箭头指向当前重力方向，约 0.9 秒后淡出。撤回使重力改变时也会提示恢复后的方向。所有关卡拖动时仅点亮承接方块的棋盘边，能消行或消列时加亮，移开就恢复柔光。松手或取消后收起，拿起方块后托盘原位留空。

换盘前触发的连消按原来的重力结算。重力转向时，原来的边亮起，箭头沿圆弧顺时针转 90°，新边接着亮起。转向动画持续约 1.05 秒，期间可直接拿起方块。开局和换盘提示在拿起方块时立即收起。托盘下沿的缝线图标用青色表示当前镜像，金色表示下一盘镜像。换块道具不会推进周期。落子时只有新放的方块及其副本轻微回弹，周围方块保持原位。

在 `Campaign.ts` 里用 `mirror` 选择第一盘的对称方式。可选的 `cycle` 依次指定后续每盘的规则，用完回到 `mirror`。例如第 38 关从 `y` 开始，接着按 `diagonal`、`x`、`anti` 的顺序转动。重力独立配置，`spin` 按上、右、下、左循环。只有前三关配置 `guide` 坐标。拖动预览、实际落块和离线求解器共用 `src/board/Weave.ts` 的规则。用 `node tools/campaign.cjs --measure` 重新测算路线，更新 `routeMoves` 后用 `node tools/campaign.cjs --routes` 重建演示。

## 操作提示与消除表现

前三关由针织手套示范拖动。金色缝边标出落点，珊瑚红表示无法放置，薄荷色标出镜像和重力方向。能消除的行列在边缘显示走针路线，预判清屏时只在棋盘四角出现缝线纽扣。所有面料共用这套临时提示，普通方块的表面保持完整。

松手后，织针沿行列移动，交叉处从交点向外拆线。毛线飞向线轴，短线头随之散开。清屏时出现带两枚纽扣的金色 Perfect! 缎带。引导期间只显示清屏评价。自由操作时从第二轮连消起在缎带下显示 Chain 次数，开始下一次拖动就收起评价。

洗牌时毛线先收进篮子，再织出新手牌。撤回时紫色线轴把方块牵回托盘。加步时两颗布艺心依次飞入步数栏。剪刀沿选中行的虚线开合。毛线球只框选实际范围，松手后再落入选区。剪刀和毛线球均沿用原有的取消方式。

大面积消除按目标线轴合并飞线，每一格仍按原时间结算。浏览器启动时读取系统的减少动态效果设置，开启后保留范围、方向和评价，关闭清屏扩散、碎线和镜头缩放。动效素材源图为 `tools/art/garden-fx.png`。用 `node tools/garden.cjs` 重建道具图标，用 `npm.cmd --prefix tools run art:clear` 重建 `clear.png` 和 `src/ui/EffectAtlas.ts`。默认读取 Windows 的 Arial Rounded MT Bold，缺少时改用 Arial Black，也可用 `YARN_DISPLAY_FONT` 指定字体文件。

## 每日挑战与排行榜

首页顶部中央的星标显示累计积分，与局内计分条和排行榜共用本地存档的 `rankScore`。已有积分原样保留，新玩家从零开始。

点主图左侧的日历打开 **Daily Challenge**，查看本周打卡、今日图案、目标毛线数、步数和首胜奖励。每天首次通关自动获得 **3,000 分**（`Config.winPoints.daily`），结算时显示 **Earned**。当天再次挑战显示 **Claimed**，不重复加分。挑战不会改变主线进度。

挑战按设备本地日期从第 4 至 50 关轮换，每 47 天一轮。跨过午夜后，进行中的挑战仍按开局日期结算。`dailyClears` 记录已完成的日期，通关时清理超过 7 天的记录。`dailyRewardDay` 单独记录最近发奖日，只有更新的日期可再次领奖。旧存档保留原有打卡日期。若当天已打卡但尚未领过奖励，更新后再通关一次即可领取。

点主图右侧的奖杯查看排行榜。榜单直接显示当前积分、名次以及最近一次得分提升的名次数。首次进入或旧存档没有上次通关记录时，绶带显示当前名次。点 Close 回到首页。查看榜单不会结算关卡、增加积分或改变解锁进度。

主线关卡号为 5 的倍数时通关加 6,000 分，其余关卡加 3,000 分。每次主线通关（包括复活后通关）都在展示排行榜前入账一次。落子、消除、连击、失败和重开均不加分。最高分仅在主线通关时更新。点击 Continue 后显示胜利面板，自动打关会代为关闭排行榜。

`src/core/Ranking.ts` 定义 999 个固定分数的本地模拟对手，同分时玩家优先。`src/ui/Leaderboard.ts` 使用玩家保存的名字、头像和头像框，第三、第二、第一名依次登场。玩家名牌随得分越过对手，金翼绶带显示本次已超越的人数，累计分显示在名牌上。冲进前三时头像绕过绶带飞上领奖台，落位时更新前三名并播放星光特效。守住第一名时绶带显示 CHAMPION!。排行榜使用本地存档，不连接在线排名服务。

## 单文件 HTML 试玩版

在项目根目录运行 `node tools/html-build.cjs --campaign` 生成 `release/Yarn-Avalanche-campaign.html`，在本地直接打开即可体验正常道具次数。运行 `npm.cmd --prefix tools run build:html` 生成带选关面板的 `release/Yarn-Avalanche.html`。用新版 Chrome 或 Edge 直接打开，图片、音频和引擎已内嵌，可离线运行。构建时使用与本地预览相同的 LayaAir 引擎目录，可通过 `LAYA_LIBS` 指定。运行 `npm.cmd --prefix tools run test:html` 用 Chrome 断网测试成品。

试玩时先把 HTML 保存到本地，再用浏览器打开。启动脚本无需浏览器解压。WebGL 不可用或启动超时时会自动切换为 Canvas 2D 兼容模式，也可以在地址末尾加 `#canvas` 后刷新来强制使用该模式。调试版的 DEBUG 按钮位于首页积分条和设置之间或局内右上角，点击后，直接点选 1–50 中的任意关卡。关闭面板可点右上角 × 或面板外部。

## 调试与自动打关

默认 HTML 调试版、LayaAir IDE 和 localhost 预览默认开启调试。其他环境可在 `src/core/GameConfig.ts` 把 `debug` 临时设为 `true`。调试改关和通关会更新本地存档，刷新后保留。

- Play 从选定关卡开始手动试玩。进入关卡时五种道具各 99 次，前三关仍隐藏道具。
- Auto play 从头自动演示所选关卡。点右上角手数可暂停演示，关闭面板继续，点 Stop auto 可接手。
- Win level 和 Lose level 分别触发所选关卡的胜利和失败流程。
- 调整关卡或生成规则后，先复核 `routeMoves`，再运行 `node tools/campaign.cjs --routes` 更新 `src/core/DemoRoutes.ts`。运行 `npm.cmd --prefix tools run test:debug` 检查选关、道具次数、胜负和全关自动拖动。

## 本地运行和回归

在项目根目录使用 PowerShell。IDE 运行不依赖 tools 的 npm 包。新机器若要使用离线工具和自动测试，先运行 `npm.cmd --prefix tools ci`，浏览器测试需要本地 Chrome。

| 命令 | 用途 |
| --- | --- |
| `node tools/preview.cjs` | 使用本机 LayaAir 库，在 http://127.0.0.1:7350 预览。按 Ctrl+C 停止 |
| `npm.cmd --prefix tools test` | TypeScript 检查、异常存档恢复与迁移、首局与不同重力模式、固定种子对局测试 |
| `npm.cmd --prefix tools run test:browser` | 启动临时预览，Chrome 自动测试鼠标、模拟触摸、不同尺寸、进度和存档 |
| `npm.cmd --prefix tools run test:menu` | 先运行 `node tools/html-build.cjs --campaign`。在离线 WebGL 和减少动效的 Canvas 环境中验证每日挑战跨天结算、首胜加分、刷新后重玩不重复领奖、主线进度隔离、首页和排行榜积分同步，以及个人资料、换肤、旧存档和横竖屏切换 |
| `npm.cmd --prefix tools run test:canvas` | 禁用 WebGL，断网检查 HTML 兼容模式下的选关、道具和 50 关自动打关 |
| `npm.cmd --prefix tools run test:tutorial` | 构建 HTML 后，用 WebGL 和减少动态效果的 Canvas 检查重力方向、镜头复原、快速拖动、误放、取消、引导期间抢拖、第 4 关自由放置和换盘转向 |
| `npm.cmd --prefix tools run test:mirrors` | 在两种渲染模式下用模拟触摸验证镜像与重力引导、拖放预览、落块动画、消除与撤回 |
| `npm.cmd --prefix tools run test:clear` | 离线拖放第 1、7、13、17、11 关，检查首关消行下落与双行清屏、行列交叉、四向旋转、连锁及结算。画面保存在 temp |
| `node tools/effects-test.cjs --record` | 在正式版里检查引导、五个道具、清屏和连消，生成 `release/Garden/Garden-Effects.webp` 无声动图 |
| `node tools/clear-test.cjs demo --record` | 逐帧采集上述消除，生成 `release/Yarn-Avalanche-preview.webp` 无声动图 |
| `node tools/clear-test.cjs soft --canvas --low` | 检查低画质 2D 兼容模式。用 `node tools/clear-test.cjs reduced --reduced` 单独检查减少动态效果 |
| `npm.cmd --prefix tools run test:knit` | 在离线 HTML 里点 Win level，检查编织过程不会回退、落针与拉线音效交替播放、线轴清空和积分结算。可加 `-- --level=17 --canvas` 检查指定关卡的兼容模式 |
| `node tools/knitting-test.cjs demo --record` | 逐帧录制原版翻板、双针编织和成品亮相，生成 `release/Yarn-Avalanche-knit.webp` 无声动图 |
| `npm.cmd --prefix tools run test:levels` | 在 Chrome 里按解法逐关回放，模拟输入并加速时钟，检查全部胜利及解锁流程 |
| `npm.cmd --prefix tools run test:refresh` | 用标准关卡版 HTML 回放 60、90、120 Hz 时间戳，检查更新频率和动画计时，验证 Canvas 首页静止后停止重绘、场景销毁后停止更新 |
| `npm.cmd --prefix tools run profile:mobile` | 先构建标准关卡版 HTML。用 390 × 844 触摸视口、3 倍设备像素比和 6 倍 CPU 限速，测首页、待机、引导、拖动、28 格消除和编织，保存截图及 `temp/mobile.json` |
| `npm.cmd --prefix tools run profile` | 在 Chrome 中各跑三轮待机、第 3 关引导、第 50 关拖动预览和首关消除，保存截图及 `temp/profile.json` |
| `npm.cmd --prefix tools run build:tt` | 复用本机 LayaAir 导出的字节小游戏引擎和适配器，重新打包当前代码与资源，并列出各部分字节数 |
| `npm.cmd --prefix tools run test:portrait` | 构建 HTML 和 TT 包后，在浏览器中检查两种离线渲染方式和 TT 包预览的横竖屏切换、黑边、触摸拖放、行列消除与排行榜 |
| `npm.cmd --prefix tools run test:ide` | 项目在 IDE 中打开时，对 http://localhost:18090 执行一次真实首局拖拽 |
| `node tools/smoke.cjs` | 按时间采集画面，保存至 temp |

开发预览优先读取环境变量 `LAYA_LIBS`，其次读取 `release/bytedancegame/libs`，最后尝试 F 盘的 LayaAirIDE 安装目录。换机器时可将 `LAYA_LIBS` 指向相同版本 IDE 的 `resources/engine/libs`。独立预览用 esbuild 注册 Main 的原始 UUID 并加载同一份 Scene.ls。游戏无需 DOM 界面或运行时 npm 依赖。测试使用独立的临时浏览器配置，不清理玩家存档。

### 手机网页性能复测

运行 `node tools/html-build.cjs --campaign`，再依次运行以下两条命令。比较两个版本时请使用同一台电脑，测试期间避免同时运行其他用例。

```powershell
node tools/mobile-profile.cjs mobile-gl release/Yarn-Avalanche-campaign.html webgl
node tools/mobile-profile.cjs mobile-2d release/Yarn-Avalanche-campaign.html canvas
```

每种模式默认测三轮。脚本固定随机数、动画时间和高画质，并在 `temp/` 保存六个场景的截图及消除中途的额外截图。`cmds` 是每帧新生成的绘图指令数，`draws` 分别统计 WebGL 绘制次数和 Canvas 的 drawImage 次数。`work` 统计主线程更新和提交渲染所花的毫秒数，`frame` 统计浏览器的回调间隔。两者都不代表手机实测帧率。

本次在同一台电脑的 Chrome 中用 390 × 844 视口、3 倍设备像素比、6 倍 CPU 限速和软件 WebGL 复测。每轮每个场景取 48 帧，表中时间为三轮 `work` 分位数的中位数，单位为毫秒。基线包含首页积分和取消通关评星的改动。

| 场景 | WebGL P50 前 → 后 | WebGL P95 前 → 后 | Canvas P50 前 → 后 | Canvas P95 前 → 后 |
| --- | ---: | ---: | ---: | ---: |
| 首页静止 | 2.4 → 2.3 | 3.3 → 3.5 | 2.8 → 0.2 | 3.9 → 0.6 |
| 棋盘待机 | 6.7 → 6.1 | 9.0 → 8.3 | 5.3 → 4.0 | 7.4 → 5.9 |
| 教学 | 8.9 → 8.1 | 11.8 → 11.3 | 5.6 → 5.1 | 7.3 → 7.3 |
| 拖动预览 | 12.1 → 10.0 | 15.8 → 13.6 | 7.1 → 6.1 | 9.9 → 8.5 |
| 28 格消除 | 16.6 → 14.5 | 38.5 → 29.7 | 15.7 → 11.4 | 27.0 → 22.8 |
| 编织 | 13.9 → 12.3 | 19.9 → 17.3 | 8.4 → 7.1 | 11.9 → 11.3 |

拖动时只要棋盘和落点保持不变，就复用高亮和镜像副本。消除时合并碎线和粒子的绘制，并按飞线可见长度调整采样数。编织保留完整曲线采样，把六个线轴的绕线合并提交。WebGL 编织每帧新指令从约 182 条降到 87 条，底层绘制调用从约 40 次增至 42 次。消除仍有部分帧超过 16.7 毫秒。

Canvas 首页入场结束后保留最后一帧，输入、布局或图像变化会触发重绘。音频复用最多 24 个播放器，达到上限时优先回收最早的非循环音效。`test:canvas` 会检查连续自动通关时的播放器总数。

### TT 包体与性能复测

1. 首次构建、升级引擎或修改场景和平台配置后，先在 LayaAir IDE 导出字节小游戏到 `release/bytedancegame`。其他位置可用 `LAYA_TT_TEMPLATE` 指定。当前脚本适用于单个本地包和入口场景 `Scene.ls`。
2. 执行 `npm.cmd --prefix tools run build:tt`。产物为 `release/bytedancegame-optimized`，沿用 IDE 导出的 AppID。该目录会在重新构建时更新，请在原项目中修改平台配置。打包跳过默认 UI、旧版领奖台图片和闲置音效。HTML 和 TT 共用 `tools/web-bundle.cjs` 里的资源目录和排除清单。
3. 在项目根目录设置 `$env:YARN_TT_PACKAGE = (Resolve-Path release/bytedancegame-optimized).Path` 后运行 `node tools/playthrough.cjs optimized` 和 `node tools/browser-test.cjs`。浏览器测试会直接读取包中的引擎、入口脚本、场景和资源，跳过 TT 原生适配器。用 `Remove-Item Env:YARN_TT_PACKAGE` 切回源码预览。

首页等待 5 张图，源码预览下共 337,074 字节。此前默认皮肤需要 383,533 字节，使用扩展皮肤需要 749,615 字节。离线 HTML 仍内嵌全部资源，分批加载减少的是首屏解码工作。首页显示后预取棋盘、托盘、作品、毛线、消除特效、局内背景、排行榜和当前皮肤所在的图集。进入皮肤面板时再补齐其余图集。局内界面和粒子池在开局时创建。

扩展皮肤下载失败时先使用经典外观，存档保留原来的选择。再次打开皮肤面板会重新请求失败的图集，已加载的图集可直接复用。

全关回放会推迟返回棋盘、托盘、作品和当前皮肤图集，检查首次点击是否能进关，以及未选用的图集是否被提前请求。`node tools/profile.cjs` 固定 450 × 800 视口和高画质，每个场景采样 60 帧。`images` 为首页等待的图片字节数，`draws` 为每帧平均 WebGL 绘制次数，`p50` 和 `p95` 为浏览器帧间隔的毫秒数。设备端的启动、帧率和音频还需要真机复测。

排行榜前三名分数完整显示。斜光每 3.45 秒从左到右扫过三块分数牌。减少动态效果时直接显示最终名次和积分。

## TT 预览与关卡复测

- `npm.cmd --prefix tools run balance:full` 生成 `temp/launch.csv`，每关四组策略各 1,000 局，第 4 关起另测五种单道具干预。末五列是普通策略使用各道具的胜率。with_revive_pct 包含初次通过和一次复活后通过的局数。
- `npm.cmd --prefix tools run audit:runtime` 输出 `temp/runtime.json`，包含浏览器绘制调用、输入延时和音频解码采样。用 `node tools/playthrough.cjs current` 记录连续过关的堆采样。两者都需要本机 Chrome。
- `src/services/Session.ts` 中的奖励接口默认免费完成，接入点为 `game.rewards.provider`。本地行为计数和最近 96 条事件保存在 `YarnAvalanche.stats.v1`，可用 `game.session.sink` 监听。调试操作也会写入本地数据，不上传。

- 在项目根目录运行 `node tools/balance.cjs after-levels`，查看 `temp/after-levels.csv`。另运行 `node tools/balance.cjs boosted --free-moves` 模拟提前使用所有免费加步道具的结果，其余道具不计入。用 `node tools/balance.cjs before-levels --baseline 88b4034` 对比旧关卡配置，前后都采用当前的重力规则。四组策略每关各跑 128 局，固定开局，不看后续手牌。复活挽回率以全部尝试为分母。时长按策略的思考间隔和消除次数估算，不含菜单与结算。
- `npm.cmd --prefix tools run test:tt` 模拟胶囊、安全区、拖动中切后台及恢复。`node tools/experience.cjs current` 录制无声首关视频并输出动态层绘制指令统计。两者均在本机 Chrome 运行，上线前仍需 TikTok 真机检查启动、发热、音频恢复和触摸偏移。
- 替换针织作品图集后运行 `node tools/trace-patterns.cjs` 重新生成底稿虚线、毛线色样和织针转向坐标。沿用旧关卡顺序时，需确保 `src/core/Levels.ts` 中的名称和图集位置一致。

## 核心规则

- 在 `src/core/GameConfig.ts` 调整通关分值 `winPoints`、消除特效强度参数 `score`、`anim`、`feedback`、`quality`、`audio` 。视觉细节参数也分布在对应表现类。非零 `seed` 控制第三盘起的手牌序列和道具换块，0 使用每关的验证种子。眨眼和粒子使用独立的随机数。
- `src/board/PieceGenerator.ts` 定义形状与旋转方向。常规发牌每手三种不同形状，用完才补充。第 1 关开局发两块，第 31、40 关开局各发一块。格子按从上到下的行优先顺序编号，空位为 -1，颜色为 0 到 5。
- `BoardModel.ts` 只处理逻辑坐标。`CascadeSystem.ts` 返回每轮棋盘快照、去重后的消除集合、移动路径和奖励。`GameController.ts` 按状态播放这些记录，每轮收线结束才提交奖励。
- `advanced=false` 时方块只沿重力方向移动。`advanced=true` 时，垂直重力还会把非空列按原顺序居中，侧向重力则居中非空行。重力只移动棋盘上剩余的方块，消除和使用道具都不会从棋盘外补入方块。重力后同时形成的多行一次结算，同批共用一个连锁倍率。
- 第七关开局把三格横条放在零起点 (0,5)。副本占据第六列顶部三格，触发行列消除，去重后收集 15 格，还需收集 16 格。每一关单独计进度。
- `src/services/AudioManager.ts` 通过 Laya.SoundManager 播放 MP3。`src/services/SaveManager.ts` 使用 Laya.LocalStorage 保存主线进度、每日打卡和领奖记录、累计分、历史最高分、个人资料、引导及设置，键名仍为 `YarnAvalanche.v1`。读取时逐项校验，旧版每日星数转为完成记录。画质和系统减少动态效果偏好在每次启动时重新获取。

## 替换素材

- 运行时图像在 `assets/resources/yarn/`。首页背景为 cloth.jpg，局内背景为 fur.jpg。棋盘 board.png 为 736 × 736，首格左上角 (40,40)，格距 82。
- `npm.cmd --prefix tools run art` 重建游戏美术。`tools/garden.cjs` 生成首页和局内背景、面板、棋盘、手牌托盘和控件。`tools/face-skins.cjs` 用 `tools/art/fabrics.png` 生成 10 套完整方块纹理。保留 `monster.png` 和 `impFaces.png` 的资源路径，避免改动 Laya 导入标识。
- 经典针织使用 `sprites.png`。`impFaces.png` 和 `faceSkins.png` 各有 5 套材质，每套 6 色，共 60 张完整方块。每格 100 × 100，中央纹理 96 × 96，末尾两格存放同一批次所需的阴影和高光。存档字段 `skin` 使用 [GameConfig.ts](src/core/GameConfig.ts) 的 `skinNames` 索引，音效通过 `skinSounds` 沿用原文件名，旧存档默认使用原版 0。运行 `npm.cmd --prefix tools run art:skins` 重建新图集和对比图 `release/Yarn-Avalanche-skins.png`。分别运行 `node tools/html-build.cjs` 和 `node tools/html-build.cjs --campaign` 后，可用 `npm.cmd --prefix tools run test:skins` 检查两种渲染模式下的预览、试听、切换、存档和入口限制。
- `npm.cmd --prefix tools run sounds:skins` 单独重建 [skin-sounds.cjs](tools/skin-sounds.cjs) 中的 50 个音效。每套新皮肤的普通放置（Place）和镜像放置（Twins）各有两种变化，消除声（Clear）在毛线开始拆开时播放。五档连击旋律在新皮肤下以 56% 音量伴奏。原版保留原有音效，洗牌道具继续使用 Unravel。
- sprites.png 是 1024 × 317 透明图集，含经典方块、线轴、毛线球和阴影。新的缝线、镜像绳和剪刀动画使用 `clear.png`。区域由 `src/ui/Atlas.ts` 描述，四项为 x、y、宽、高。六个颜色索引顺序为红、黄、绿、蓝、紫、橙。修改颜色时同步调整块、线轴、毛线球和 Config.colors。
- `title.png` 是首页和弹窗共用的双行标题。关卡作品取自 `tools/art/toys1.png` 和 `tools/art/toys2.png` 两张 5 × 5 源图，按每行 10 件、共 5 行排列在 `toys.png`，每件 200 × 200 像素。运行 `node tools/collection.cjs` 可重建标题、作品和走针路径，检查 `temp/book.png` 的 50 件作品是否齐全。
- `tools/garden.cjs` 在 patches.png 上绘制五种道具，每格 116 × 116。`tools/art/boosters.png` 为道具大图预览。加步道具数字取自关卡的 `bonusMoves`。托盘内槽的原始尺寸为 212 × 132，修改托盘时同步检查 `src/ui/Art.ts` 的中心坐标和 `src/input/DragController.ts` 的手牌缩放上限。
- `node tools/stage.cjs` 生成排行榜舞台、皇冠、领奖台、名牌和冲榜绶带共用的 stage.png。金色数字、英文字样、箭头和翅膀由脚本绘制，运行时按名次变化组合。图集来源与规格见 `tools/art/monster-assets.json`。旧版 Ivy Leaderboard 示例的奖杯及领奖台图片仅供 Ivy Mobile 内部使用，新版排行榜不再加载它们。
- 原始素材在 `tools/art/`。修改原图、裁切或制作工艺后，运行 `node tools/art.cjs` 重新输出运行时图片及坐标表。直接手工替换成品后请保留备份，重跑会覆盖这些输出。
- `assets/resources/audio/` 中的 Winding、Victory、Defeat 分别用于收线、胜利和失败。首股毛线到达时触发 Winding，连续收线有 1.12 秒的触发间隔。`node tools/sounds.cjs` 可重新合成配乐和操作音效，保留这三个录音及 Cheer 系列语音。
- 只重建音效可运行 `node tools/sounds.cjs --effects`。抓取、吸附、放置、退回、弹跳和织针各有三个版本，自动避开上一次的版本。第 1 关即可试听镜像音效。织针和拉线交替发声。
- `tools/loudness.cjs` 按最响 100 毫秒的 K 加权均方电平匹配音量，底层和重复音效比主要动作低约 2 分贝。录音的播放增益在 `src/services/AudioManager.ts` 中调整。更新后先运行 `npm.cmd --prefix tools run build:html`，再运行 `npm.cmd --prefix tools run test:audio`。测试会用 Chrome 离线检查静音、触发和音量，输出 `temp/audio-levels.json` 及首关混音 `temp/first-level.webm`。为录音方便，测试时将配乐也接入 Web Audio。
- Cheer 系列使用 Kokoro-82M v1.0 离线合成英文女声（af_heart 74%、af_bella 26%）。连续消除每轮计一次，落块未消除则中断，撤销恢复连击数。一次落块只在最后一轮喝彩，清屏优先播放 Perfect。连击反馈不改变计分。
- 测试用的临时局面只在 `tools/browser-test.cjs` 中注入，覆盖失败、清盘和作品完成边界。运行时代码不依赖测试入口。

本项目仅完成本地开发验证。没有执行 TikTok 发布流程。小游戏真机的音频策略、安全区、内存与帧率仍需上机确认。
