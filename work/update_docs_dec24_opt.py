# -*- coding: utf-8 -*-
"""同步 2026-12-24 综合优化 7 项：文档 / memory。"""
import io

R = 'D:/NarutoTactics/'
MEM = 'C:/Users/98036/.zcode/cli/memories/projects/draft-9cba1bb3-ff54-4f7a-b6ae-a95785e34ed5-b38a83140dab8e50/memory/'

readme = '''

---

## 附：2026-12-24 体验 / 性能 / 维护性综合优化（7 项）

### 1. 第五章三连战「重试本场」
- `js/story_scripts.js` 新增 `restartCh5aFight(n)`；`Battle` 构造函数支持 `opts.ch5aStage`（`fight1` / `fight3`）：
  - 第一战失败 → 只重开「佐助 & 志乃 VS 勘九郎 & 手鞠」，志乃照常登场；
  - 第三战失败 → 直接以第七班（鸣人/小樱/满血佐助，保留轻松剧情增益）VS 半尾兽化我爱罗 + 2 砂分身开局，不再重打第一/二战与剧情；
  - 第二战剧情必败不会弹失败面板，无需重试。
- 失败面板：`ch5aFight = script.id==='ch5a_forest' && stage 为 fight1/fight3` 时显示「重试本场」按钮（action `retryCh3Fight` → `restartCh5aFight`）。

### 2. 第五章 UI / 文案细节
- `data.js` 第五章新增 `bossName: '我爱罗·尾兽化'`；`main.js drawSelect` 优先显示 `c.bossName` → 卡片「首领：我爱罗·尾兽化」。
- 最终战目标改为「最终战：击倒半尾兽化我爱罗（砂分身随本体崩解）」（`storyCh5aStartFight3` / `storyCh5aSandClones` / 重试第三战构造三处同步）。
- 右侧任务面板：`cinema || dialogue` 期间敌方残存列表显示「剧情演出中…」而不画血条，避免断后对白里复活的勘九郎/手鞠显示空血条。

### 3. 场景背景「AI 生成」水印清理
- 8 张 1280×720 场景图左上角烘焙的「AI 生成」水印已清理：`scene_death_forest / scene_exam_arena / scene_hospital_night / scene_konoha_crush / scene_konoha_street / scene_prelim_hall / scene_training_ground / scene_written_exam.png`。
- 方法记录于 `work/clean_scene_watermarks.py`：天空/渐变场景用 OpenCV Telea inpaint（exam_arena/hospital_night/konoha_street/training_ground/written_exam），纹理丰富场景用右侧相邻区域羽化克隆（death_forest/prelim_hall dx=176；konoha_crush dx=320）；原图备份位于被忽略的 `_tmp/scenes_backup/`。截图 `screenshots/622_ch5a_forest_clean.png`。

### 4. 「轻松剧情」可选增益
- 存档：`save.easyStory` 默认 `false`；`loadSave` 读取 `s.easyStory === true`；`persist` 持久化。
- 章节选择页顶部新增「轻松剧情：开/关」按钮（`drawEasyToggle`，x=600）→ `toggleEasyStory`；操作说明页新增「轻松剧情模式」说明段。
- `core.js`：`Core.applyEasyStoryUnit(unit)` / `Core.applyEasyStory(state)` —— 我方非分身/非傀儡/非剧情单位生命上限 +15%（同步回血）与攻击 +15%，幂等；敌方/分身不生效。
- `battle.js`：仅剧情章节生效（`isStoryMode = !isPractice && !isVersus && id < 90`）；`this.easyStory` 在初始 `createBattle` 与脚本中途 `addUnit`（友军）时套用并写战况日志；练习（id90）与对战（id95）不受影响。

### 5. 单文件瘦身：59.28MB → 10.19MB
- 新增 `tools/slim_pack_assets.py`，由 `tools/build_single_html.js` 的 `buildSlimMeta(paths)` 调用（缓存 `_tmp/pack_opt/cache`，按源文件 mtime+size+参数哈希；失败自动回退原素材；支持 `--no-slim`）：
  - 图片：场景/标题背景 WebP q82；立绘/头像/特写/奥义图 WebP q86；动作条/特效/地块 WebP lossless；每张图与原 PNG 比大小，WebP 更大则保留 PNG（最终 433 WebP + 26 PNG）。
  - 音频：ffmpeg `libmp3lame`（BGM 128k / 短音效 112k），3 首 BGM + sfx_slam 共 4 个 MP3。
  - 字体：fontTools 按 JS/HTML/CSS 实际字符 + 可打印 ASCII + 常用标点做 `zpix.ttf` 子集（7,010K → 291K，仅打包内嵌，源字体未改）。
  - 统计：图片 26,513K→5,652K；音频 11,892K→994K；字体 7,010K→291K；打包资源总量 45,415K→6,939K；单文件 `dist/火影忍者-忍界战棋.html` 59.28MB→**10.19MB**（10,688,600 字节），已复制 `deploy/index.html`。
  - 依赖（仅重新打包需要，运行游戏不需要）：Pillow、fonttools、brotli、imageio-ffmpeg（或系统 ffmpeg）。

### 6. 维护性：剧情脚本拆分 + 统一事件注册表 + 固定 E2E 脚本
- 新增 `js/story_scripts.js`（约 1613 行）：从 `battle.js`（9585→8040 行）抽出全部章节剧情脚本：`initStory`、`nextStoryEvent`/`nextCh2~5aEvent`、`storyCh*`、各章 Guard/Keep/Alive、换场/重试辅助；`EVENT_HANDLERS` 统一「事件名 → 方法名」表，`StoryScripts.invoke(battle, ev)` 统一调度与参数解析，缺事件/缺方法抛出明确错误并写入 `_lastError`。
- `index.html` 加载顺序：`battle.js` → `story_scripts.js` → `main.js`；`battle.js` 通过 `Battle.storyContext = { MAP_Y, TILE, C }` 注入常量，`story_scripts.js` 加载时用 class mixin 安装到 `Battle.prototype`；`runStory` 改为 `while (guard < 16) { ... await StoryScripts.invoke(this, ev) }`，新增章节只需加方法与注册事件。
- 新增 `tools/e2e_browser_test.js`：固定无头浏览器全流程回归（自动寻找 Edge/Chrome、自动起停 http.server 与临时 profile、自动清理；支持 `--url` 指定单文件与 `--shots <dir>` 截图）。共 24 项检查：启动与资源 0 失败、Zpix 子集字体加载、事件注册表方法齐备、BGM 播放、单文件瘦身统计、轻松剧情开关、6 章 3×2 选择页、前篇章前剧情/黑装束/森林场景、第一战志乃登场/黑装束/轻松剧情数值、第一战失败「重试本场」、断后/帕克剧情、第二战剧情必败、第三战双砂分身 180 血与技能/满血集结/目标文案、第三战失败「重试本场」、双分身存活时我爱罗 1 血收尾+分身崩解、胜利、章后→第六章屋顶战（三代轻松增益）、第一至四章脚本初始化回归、练习模式不套用增益。默认 `node tools/e2e_browser_test.js`，单文件：`node tools/e2e_browser_test.js --url "file:///D:/NarutoTactics/deploy/index.html"`。
- `tools/test_core.js`：新增 `readBattleScript()` 合并读取 `battle.js + story_scripts.js`；新增 `runOptimizationTests`（重试/文案/隐藏血条、轻松剧情 Core 与接线、剧情模块拆分与事件表、固定 E2E 脚本存在、slim 工具与构建接线、场景资源存在等）。

### 验证
- `node --check` 全绿（battle/story_scripts/core/main/data/tools）。
- `node tools/test_core.js` 全过（含 `runOptimizationTests`、`runCh5aTests`、`runCh5Tests` 等；60 场模拟照常输出）。
- `node tools/e2e_browser_test.js`（HTTP）：20/20 通过；单文件 `--url file:///D:/NarutoTactics/deploy/index.html --shots ...`：**24/24 通过**，含 `WebP 433 项 / PNG 26 项 / MP3 4 项`、BGM 从 `data:audio/mpeg` 播放 `t=0.43s`、Zpix 子集字体就绪、`_lastError=null`。
- 截图 `screenshots/621~627`（621 章节选择+轻松剧情开、622 森林场景去水印、623 失败面板重试本场、624 第三战双砂分身+轻松增益、625 两分身存活时我爱罗 1 血收尾+崩解、626 第六章屋顶+轻松增益、627 第一战轻松增益）。
- **线上站点尚未重新发布**；本地 `deploy/index.html` 已与 `dist` 同步。
'''

s = io.open(R + 'README.md', encoding='utf-8').read()
if '体验 / 性能 / 维护性综合优化（7 项）' not in s:
    io.open(R + 'README.md', 'w', encoding='utf-8').write(s.rstrip() + readme)

handoff = '''
- 2026-12-24 **体验/性能/维护性综合优化 7 项（按序：重试→UI 细节→水印→瘦身→轻松剧情→脚本拆分与 E2E）**：
  1. 第五章失败「重试本场」：`story_scripts.js restartCh5aFight(n)`；`battle.js` 构造函数 `opts.ch5aStage`（fight1 只重开第一战；fight3 直接以第七班满血+我爱罗开局并自动召砂分身）；失败面板 `ch5aFight`（fight1/fight3）复用 `retryCh3Fight` action。
  2. 第五章细节：`CHAPTERS[4].bossName='我爱罗·尾兽化'` + `drawSelect` 优先 bossName；最终战目标改「击倒半尾兽化我爱罗（砂分身随本体崩解）」；`drawObjectivePanel` 在 `cinema||dialogue` 时敌方残存显示「剧情演出中…」隐藏血条。
  3. 场景水印：清理 8 张 `assets/img/scenes/scene_*.png` 左上角「AI 生成」水印（inpaint + 羽化克隆，脚本 `work/clean_scene_watermarks.py`，原图备份 `_tmp/scenes_backup/`）。
  4. 轻松剧情：`save.easyStory`（默认 false，loadSave 读取）；`drawEasyToggle` 章节选择页按钮 `toggleEasyStory` + 帮助页说明；`Core.applyEasyStoryUnit/applyEasyStory` 我方 +15% maxHp(同步 hp)/atk（幂等，排除敌方/分身/傀儡/剧情/木桩）；`Battle` 仅剧情章节（`!isPractice && !isVersus && id<90`）在初始 state 与中途 `addUnit` 友军套用。
  5. 单文件瘦身：`tools/slim_pack_assets.py` + `build_single_html.js buildSlimMeta`（缓存 `_tmp/pack_opt/cache`；WebP q82场景/标题、q86立绘/头像/特写、lossless动作条/特效/地块、比原图小才用；ffmpeg MP3 128k/112k；fontTools zpix 子集；失败回退、`--no-slim`）；统计图片 26513K→5652K、音频 11892K→994K、字体 7010K→291K；单文件 59.28MB→10.19MB（10,688,600 bytes）并复制 deploy；E2E 验证 WebP 433/PNG 26/MP3 4、字体与 BGM 正常。
  6. 维护性：新增 `js/story_scripts.js`（约 1613 行；从 battle.js 8040 行中抽出全部章节剧情脚本/initStory/next*Event/story*/Guard/retry）；`EVENT_HANDLERS` + `eventArgs` + `StoryScripts.invoke`；`battle.js` 保留 `runStory` 通用循环 `await root.StoryScripts.invoke(this, ev)`，`Battle.storyContext={MAP_Y,TILE,C}` 注入，class mixin 安装；`index.html` 顺序 battle.js→story_scripts.js→main.js。新增固定回归 `tools/e2e_browser_test.js`（自动启停 http.server/Edge，支持 `--url` / `--shots`，24 项检查含前四章脚本初始化回归）。`test_core.js` 新增 `readBattleScript()` 合并读两份源码 + `runOptimizationTests`。
  7. 验证：node --check 全绿；`test_core` 全过；E2E HTTP 20/20、单文件 24/24（_lastError=null）；截图 621~627；docs/memory 已同步；`deploy/index.html` 与 `dist/火影忍者-忍界战棋.html` 同步（10.19MB）；线上未重发。
'''
s = io.open(R + 'AGENT_HANDOFF.md', encoding='utf-8').read()
if '体验/性能/维护性综合优化 7 项' not in s:
    io.open(R + 'AGENT_HANDOFF.md', 'w', encoding='utf-8').write(s.rstrip() + '\n' + handoff)

mem = '''
- 2026-12-24 综合优化 7 项：①第五章重试本场（story_scripts restartCh5aFight，opts.ch5aStage fight1/fight3，构造 fight3 直接第七班 vs 我爱罗并自动召砂分身；失败面板 ch5aFight）；②bossName 我爱罗·尾兽化、最终战目标「击倒半尾兽化我爱罗（砂分身随本体崩解）」、cinema/dialogue 隐藏敌方血条显示「剧情演出中…」；③8 张场景图去除「AI 生成」水印（inpaint/羽化克隆，work/clean_scene_watermarks.py）；④轻松剧情：save.easyStory + 章节选择按钮 drawEasyToggle/toggleEasyStory + 帮助说明；Core.applyEasyStoryUnit/applyEasyStory 我方+15% maxHp/hp/atk；Battle 仅剧情章节（id<90 非 practice/versus）初始与 addUnit 友军生效；⑤单文件瘦身 tools/slim_pack_assets.py（WebP/MP3/fontTools子集，构建缓存、回退、--no-slim）59.28MB→10.19MB（10,688,600 bytes；WebP433/PNG26/MP3 4），deploy 同步；⑥维护性：js/story_scripts.js 抽出全部章节剧情（battle 9585→8040 行），EVENT_HANDLERS + StoryScripts.invoke + storyContext 注入 class mixin，index 顺序 battle→story_scripts→main；固定 tools/e2e_browser_test.js（自动起停 server/Edge，--url/--shots，24 项）；⑦test_core readBattleScript 合并读两文件 + runOptimizationTests；E2E HTTP 20/20、单文件 24/24；截图 621~627；线上未重发。
'''
mp = MEM + 'naruto-tactics-game.md'
m = io.open(mp, encoding='utf-8').read()
if '综合优化 7 项' not in m:
    io.open(mp, 'w', encoding='utf-8').write(m.rstrip() + '\n' + mem)

p = MEM + 'MEMORY.md'
s = io.open(p, encoding='utf-8').read()
a = '三战我爱罗1血即触发收尾不要求先清砂分身，残存分身崩解，截图620）'
b = a[:-1] + '；综合优化7项（第五章重试本场/首领名/目标/隐藏血条、8场景去AI水印、轻松剧情+15%开关、单文件59.28→10.19MB瘦身、剧情脚本拆至story_scripts.js+固定E2E 24项、截图621~627，deploy已同步线上未重发）'
if '综合优化7项' not in s:
    assert a in s, 'MEMORY anchor missing'
    s = s.replace(a, b, 1)
    io.open(p, 'w', encoding='utf-8').write(s)
print('docs + memory updated')
