# -*- coding: utf-8 -*-
"""同步 2026-12-24 第五章「木叶崩溃 · 屋顶决战」文档/记忆。"""
import io

R = 'D:/NarutoTactics/'
MEM = 'C:/Users/98036/.zcode/cli/memories/projects/draft-9cba1bb3-ff54-4f7a-b6ae-a95785e34ed5-b38a83140dab8e50/memory/'

readme_append = '''

---

## 附：2026-12-24 第五章「木叶崩溃 · 屋顶决战」（大蛇丸 VS 三代火影）

- **新增章节**：`CHAPTERS` 第 5 章 `id:5 木叶崩溃 / 火之意志 · 屋顶决战`（通关第四章后解锁；旧存档迁移：`loadSave` 中已通关第四章 `cleared` 含 4 的存档自动解锁第五章）。`startChapter` 先播章前对白 `ch5_pre`（背景 `scene_rooftop_duel`）→ 进入屋顶战斗 → 胜利后 `ch5_after` → 结局。
- **屋顶战斗地图（12×9，`theme:'rooftop'`）**：
  - 地图：外圈 `R` 为紫色结界砖（不可通行），内侧 10×7 为灰蓝屋瓦 `S`；出生点：三代目火影 (4,5) VS 大蛇丸 (7,5)。新增瓦片 `assets/img/tiles/roof_tile_0/1.png`、`roof_edge_0/1.png`（64×64，PIL 程序绘制）；章节卡片缩略图与章节选择页 5 卡布局（`main.js drawSelect` 5 章时 `ms=18`，`drawMiniMap` 屋顶主题完整缩放 12×9 进 12×7 缩略图框）。
  - 战斗渲染：`battle.js drawTiles` 屋顶主题分支 + `drawWeather` 紫色结界氛围（顶部紫光渐变、结界边缘脉动光带、四角封印光轮、上浮紫/金余烬、屋顶中央淡封印阵纹，随回合时间动画）。
  - 素材：`assets/img/scenes/scene_rooftop_duel.png`（1280×720 屋顶决战剧情场景：黄昏木叶村、紫色结界巨蛋、火影大楼屋顶、三代火影与大蛇丸像素对峙，由 `work/build_rooftop_ch5_assets.py` 用 PIL 绘制 + 复用现成像素素材合成）；`assets/img/maps/map_rooftop_duel.png`（1280×720 屋顶俯视战斗地图/概念图：紫色结界边框 + 屋瓦棋格 + 木叶纹章 + 双方出生点）；`assets/img/units/hokage_idle.png`（60×60 静态像素战斗立绘，由剧情NPC `猿飞日斩.png` 仅裁透明边 + 缩小 + 描边生成，不调用即梦积分）。
- **可操作角色：猿飞日斩（三代目火影，`UNIT_DEFS.hokage`）**：hp200 / atk31 / def14 / move4 / crit12 / chakra44·96 / regen12，`scale 2.0`，`sprite` 全动作使用 `hokage_idle`，`portrait:'hokage'`。5 个技能（`SKILLS`）：
  - `hokage_basic` 体术·金刚如意棒（射程 1-2，115%，0 耗）
  - `hokage_fireball` 火遁·豪火球之术（射程 2-3 范围 1，130% + 灼烧 2 回合，复现 `fx_fireball`）
  - `hokage_wall` 土遁·土流壁（射程 1-2 筑墙，生命 60 / 防御 12，复用 `fx_earth_wall` / `fx_wall_break`）
  - `hokage_enma` 通灵·猿魔（射程 1-2，170%，击退 1 格，暴击 +10%）
  - `hokage_ult` 奥义·尸鬼封尽（射程 1-3，280%，无视 50% 防御，奥义位，`special:'shikiFujin'`，复现 `fx_genjutsu`）
- **剧情脚本 `ch5_rooftop`（battle.js）**：
  - `initStory`：`script {stage:'fight', flags:{mid,fuujin}}`；`nextCh5Event`：大蛇丸血量 ≤50% 触发 `ch5Mid` 师徒对话（`DIALOGUES.ch5_mid`）；大蛇丸被压至 1 血触发 `ch5Finale`。
  - 保护/收尾：`ch5GuardDamage` 在 battle 阶段的伤害结算后把大蛇丸压到至少 1 血（不会提前死亡），`checkAndFinish` 在 `ch5_rooftop` 下只判负（三代倒下正常失败→可重新挑战），胜利交由剧情收尾。
  - `storyCh5Finale`：紫色 `fx_genjutsu` 双重封印阵 + 震屏 + 逐句对白 `DIALOGUES.ch5_fuujin`（尸鬼封尽封印大蛇丸双手 / 三代耗尽查克拉留下遗言）→ `ch3Down(大蛇丸,'封印!')`、三代保留 1 血 → `state.over='win'`；结算点「继续」后进入章后对白 `ch5_after`（卡卡西/鸣人/樱/三代之死与火之意志）→ 结局。
  - 对白新增：`ch5_pre`（7 句）、`ch5_mid`（3 句）、`ch5_fuujin`（12 句）、`ch5_after`（9 句）；`ch4_after` 末句改为「下一章『木叶崩溃』」；`ENDING_TEXT` 更新为木叶崩溃篇终/火之意志；结局画面右上文案「木叶崩溃篇 · 完 · 火之意志，生生不息」与制作名单尾注同步。
- **测试与验证**：`node --check` 全绿；`node tools/test_core.js` 全过（新增 `runCh5Tests`：章节/地图/三代单位/5 技能 Core 解析/对白/素材/结局断言；适配 5 章数量）；五章 60 场 AI 模拟运行（第五章约 59/60 胜）。无头 Edge 实测：旧存档（unlocked=4 / cleared=[1,2,3,4]）读取后自动解锁 5；章前剧情（`scene_rooftop_duel`）→ 屋顶战斗 12×9 屋顶/S 地图、三代与 大蛇丸 单位 → UI 点选三代→火遁豪火球命中（-29）→ 大蛇丸 1 血自动触发 `ch5Mid`/`ch5Finale` 对白 → 封尽演出/`stage done`/`state.over win`/`victory` → 点击继续 → `ch5_after` → `ending`，`Game._lastError=null`；单文件重建 `dist/火影忍者-忍界战棋.html`（59.03MB，461 清单资源，458/458 加载 0 失败）内屋顶瓦片/场景/三代立绘 data URI 正常加载；已复制 `deploy/index.html`（**线上尚未重新发布**）。截图 `screenshots/585~592`（585 五章章节选择、586 章前剧情、587 屋顶战斗开局、588 火遁命中、589 尸鬼封尽对白、590 胜利结算、591 章后剧情、592 结局）。
'''
s = io.open(R + 'README.md', encoding='utf-8').read()
if '## 附：2026-12-24 第五章「木叶崩溃' not in s:
    io.open(R + 'README.md', 'w', encoding='utf-8').write(s.rstrip() + readme_append)

handoff_append = '''
- 2026-12-24 **第五章「木叶崩溃 · 屋顶决战」（大蛇丸 VS 三代火影：地图/剧情/可操作三代）**：素材 `work/build_rooftop_ch5_assets.py`（PIL 程序绘制 + 复用素材）：`assets/img/scenes/scene_rooftop_duel.png`（1280×720 屋顶场景）、`assets/img/maps/map_rooftop_duel.png`（俯视战斗地图概念图）、`assets/img/units/hokage_idle.png`（60×60 静态像素立绘，源自剧情NPC `猿飞日斩.png` 裁透明边缩小描边，+json）、`assets/img/tiles/roof_tile_0/1.png` & `roof_edge_0/1.png`；`assets.js` 注册 `'hokage_idle'`/屋顶 tiles/`'scene_rooftop_duel'`，重跑 `gen_assetmeta.py`（282 条）。`data.js`：`UNIT_DEFS.hokage`（hp200/atk31/def14/move4/crit12/chakra44·96/regen12，5 技能 `hokage_basic/fireball/wall/enma/ult`，`hokage_ult` 奥义·尸鬼封尽 280% 无视50%防 `special:'shikiFujin'`；`hokage_wall` 生命60/防12）；`CHAPTERS[4]` id5 `木叶崩溃`/`屋顶决战` 12×9 map（外圈 R 结界砖、内 10×7 S 屋瓦，三代(4,5) vs 大蛇丸(7,5)，theme rooftop，intro ch5_pre/outro ch5_after，preBg/postBg scene_rooftop_duel，script ch5_rooftop）；`DIALOGUES.ch5_pre/ch5_mid/ch5_fuujin/ch5_after`；`ch4_after` 末句改下一章；`ENDING_TEXT` 木叶崩溃篇终版。`battle.js`：`initStory` ch5 分支、`nextStoryEvent` 分发、`nextCh5Event`（大蛇丸≤50%→ch5Mid；≤1血→ch5Finale）、`ch5GuardDamage`（战斗阶段压到至少1血）、`checkAndFinish` ch5 分支（只判负，胜利交剧情）、伤害结算 hook、`runStory` 分发、`storyCh5Mid`/`storyCh5Finale`（fx_genjutsu 双重封印阵+震屏+对白→`ch3Down(大蛇丸,'封印!')`、三代留1血、`state.over='win'`）；`drawTiles` rooftop 分支与 `drawWeather` rooftop 氛围（紫光渐变/边缘脉动/四角封印发光环/余烬/中央封印阵纹）。`main.js`：`loadSave` 旧存档迁移（cleared 含4 自动解锁第5章）、`drawSelect` 5 章缩略图尺寸 ms18、`drawMiniMap` rooftop 完整 12×9 缩略图、结局文案与制作名单尾注更新。测试：`runCh5Tests` + 适配 5 章断言；`node --check` 全绿；`test_core` 全过（Ch5 60 场模拟 ~59 胜）。无头 Edge 实测：旧存档迁移 unlocked5→章前剧情→屋顶战斗→点选三代→火遁豪火球命中 -29→大蛇丸 1 血自动 ch5Mid/ch5Finale→封尽/胜利→继续→ch5_after→ending（`_lastError=null`）；单文件重建（59.03MB，461 清单资源、458/458 0 失败）并复制 `deploy/index.html`（**线上未重新发布**）；截图 `screenshots/585~592`。
'''
s = io.open(R + 'AGENT_HANDOFF.md', encoding='utf-8').read()
if '第五章「木叶崩溃 · 屋顶决战」（大蛇丸 VS 三代火影：地图/剧情/可操作三代）' not in s:
    io.open(R + 'AGENT_HANDOFF.md', 'w', encoding='utf-8').write(s.rstrip() + '\n' + handoff_append)

plan_note = '''

---

> **2026-12-24 实装进度补充**：原规划「第七章 木叶崩溃」的屋顶决战部分已作为**第五章「木叶崩溃 · 屋顶决战」**实装（12×9 屋顶地图 `theme:'rooftop'`、紫色结界、三代目火影可操作 VS 大蛇丸、`ch5_pre/ch5_mid/ch5_fuujin/ch5_after` 对白、尸鬼封尽收尾与结局；瓦砾/火场/结界柱自由战等其余规划仍未制作）。
'''
p = R + 'docs/chunin_exam_plan.md'
s = io.open(p, encoding='utf-8').read()
if '原规划「第七章 木叶崩溃」的屋顶决战部分' not in s:
    io.open(p, 'w', encoding='utf-8').write(s.rstrip() + plan_note)

mem_add = '''
## 2026-12-24 第五章「木叶崩溃 · 屋顶决战」（大蛇丸 VS 三代火影）
- 素材：`work/build_rooftop_ch5_assets.py`（PIL 程序绘制，零即梦）：`scene_rooftop_duel.png` 1280×720（黄昏木叶+紫色结界巨蛋+屋顶+三代/大蛇丸像素对峙，合成现成素材）、`map_rooftop_duel.png`（俯视屋顶战棋概念图，紫结界边框+屋瓦+木叶纹章+双方出生点）、`hokage_idle.png` 60×60 静态战斗立绘（剧情NPC `猿飞日斩.png` 裁透明边→resize 52 高→量化→描边，+json n1 static；注册 `assets.js` UNITS）、`roof_tile_0/1.png`、`roof_edge_0/1.png` 64×64（注册 TILES）、`scene_rooftop_duel` 注册 SCENES；`gen_assetmeta.py` 重跑（282 条）。
- 数据：`UNIT_DEFS.hokage`（猿飞日斩 hp200 atk31 def14 move4 crit12 chakra44/96 regen12，scale 2.0，sprite 全 `hokage_idle`，portrait hokage）5 技能：`hokage_basic` 金刚如意棒 115% 射程1-2；`hokage_fireball` 豪火球 130% 范围1 灼烧2；`hokage_wall` 土流壁 hp60 def12；`hokage_enma` 通灵猿魔 170% 击退1 暴击+10；`hokage_ult` 奥义·尸鬼封尽 280% 无视50%防 special shikiFujin（复现 fx_genjutsu）。`CHAPTERS[4]` id5「木叶崩溃」/「火之意志 · 屋顶决战」12×9（外圈 R 结界砖不可通行，内 10×7 S 屋瓦；三代(4,5) VS 大蛇丸(7,5)；theme rooftop；intro ch5_pre/outro ch5_after；preBg/postBg scene_rooftop_duel；script ch5_rooftop）；`DIALOGUES.ch5_pre/ch5_mid/ch5_fuujin/ch5_after`；`ENDING_TEXT` 更新；`loadSave` 旧存档迁移（cleared含4 自动解锁第5章，否则旧存档 unlocked=4 锁死新章）。
- 战斗/剧情：`battle.js` initStory ch5；`nextCh5Event`（大蛇丸≤50%→ch5Mid；≤1血→ch5Finale）；`ch5GuardDamage` 战斗阶段把大蛇丸压到 hp-1（不会提前死）；`checkAndFinish` ch5 只判负（三代倒下正常失败重试），胜利交剧情；`storyCh5Finale` 双重 fx_genjutsu 封印阵 + ch5_fuujin 对白 + ch3Down(大蛇丸,'封印!') + 三代留1血 + `state.over='win'`；`nextStoryEvent`/`runStory` 分发。`drawTiles` rooftop 分支使用 roof tiles；`drawWeather` rooftop 氛围（紫光渐变/结界边缘脉动/四角封印发光环/紫金余烬/中央封印阵纹）。`main.js` `loadSave` 迁移、`drawSelect` 5章 ms18、`drawMiniMap` rooftop 完整 12×9 缩略图、结局 chip「木叶崩溃篇 · 完 · 火之意志，生生不息」+制作名单尾注。
- 验证：`test_core` 新增 `runCh5Tests`，适配 chapters 长度 5；全过（Ch5 60 场模拟 59/60 胜）；无头 Edge：旧存档迁移 unlocked5 → ch5_pre 场景 → 屋顶战 12×9/屋顶渲染 → 点选三代(4,5)×2 进 action → fireball 点 (7,5) 命中 -29 → 大蛇丸 hp=1 自动 ch5Mid+ch5Finale → done/win/victory → 点继续 → ch5_after → ending（_lastError=null）；单文件重建 59.03MB/461 清单资源/458 加载 0 失败并验证 Ch5 data URI；deploy 复制完成（线上未重新发布）；截图 585~592。
'''
mp = MEM + 'naruto-tactics-game.md'
m = io.open(mp, encoding='utf-8').read()
if '2026-12-24 第五章「木叶崩溃 · 屋顶决战」' not in m:
    io.open(mp, 'w', encoding='utf-8').write(m.rstrip() + '\n' + mem_add)
    print('memory updated')

p = MEM + 'MEMORY.md'
s = io.open(p, encoding='utf-8').read()
a = 'deploy已同步线上未重发）'
b = 'deploy已同步线上未重发）；2026-12-24 第五章「木叶崩溃·屋顶决战」实装（12×9屋顶地图 theme rooftop/roof tiles + scene_rooftop_duel/map_rooftop_duel，三代火影 UNIT_DEFS.hokage 可操作（hokage_idle 立绘静态，金刚如意棒/豪火球/土流壁/通灵猿魔/奥义尸鬼封尽），大蛇丸≤50% 师徒对话→压至1血尸鬼封尽收尾→ch5_after→结局，旧存档 cleared含4 自动解锁第5章，截图585~592）'
if '第五章「木叶崩溃·屋顶决战」实装' not in s:
    assert a in s, 'MEMORY anchor missing'
    s = s.replace(a, b, 1)
    io.open(p, 'w', encoding='utf-8').write(s)
    print('MEMORY.md updated')
print('docs updated')
