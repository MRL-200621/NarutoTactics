# -*- coding: utf-8 -*-
"""同步 2026-12-21 预选赛战斗地图（平面俯视 64×64 地块重排）文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, count=1):
    assert a in s, 'NOT FOUND: ' + a[:120]
    return s.replace(a, b, count)


# ============================================================ README.md
p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()

s = rep(s,
    "- **中忍考试篇 · 第二章「死亡森林」& 第三章「预选赛」（2026-12-19 剧本重编：死亡森林升为第二章、预选赛改为第三章）**：",
    "- **中忍考试篇 · 第二章「死亡森林」& 第三章「预选赛」（2026-12-19 剧本重编：死亡森林升为第二章、预选赛改为第三章；2026-12-20 预选赛重编为三场 1V1 + 三场剧情表演战；2026-12-21 第三章战斗地图按概念图重排为平面俯视 64×64 地块）**：")

s = rep(s,
    "第三章预选赛对话 `ch5_pre / ch5_after` 保留。",
    "第三章预选赛对话：`ch3_pre / ch3_after`（开场/收尾，2026-12-20 重编）与战内对话 `ch3_f1_post`～`ch3_f3_post`、`ch3_ex1_pre`～`ch3_ex3_post`；旧 `ch5_pre / ch5_after` 仍保留在 `DIALOGUES` 中兼容历史引用。")

old_ch3 = "  - **第三章 · 预选赛**：4 人（鸣人/佐助/小樱/李洛克，`heroBonus {hp:36, atk:5, def:2}`）在中央高塔地下圆形石厅（石板 S、四角岩壁 R、水渠 W、火把氛围 `theme:'prelim'`）对抗手鞠、勘九郎（自带敌方乌鸦傀儡）、**砂隐首领我爱罗（`gaara_boss`，hp190 atk28 def13，沿用砂之盾/砂缚柩/砂之手里剑/守鹤之盾/沙暴送葬与盾破暴走机制）** 与 2 名音忍小兵。**首领事件**：击破我爱罗时触发剧情表现「沙尘落定，李洛克重伤倒地……」，衔接 ch5_after。"
new_ch3 = "  - **第三章 · 预选赛**（`script:'ch3_prelims'`，2026-12-20 剧本重编）：三场玩家操控的 1 对 1——第一场**佐助 VS 赤胴铠**（`yoroi`，咒印未愈，佐助仅普攻 + 一技能「狮子连弹」`s_lion`，赤胴铠「查克拉吸收·铠」可夺取查克拉）、第二场**鹿丸 VS 金**、第三场**鸣人 VS 牙 & 赤丸兽人分身**；每场胜利先弹分场结算（「继续剧情」），再进入下一场赛前/赛后对话并清场重摆。战败时失败面板提供「重试本场」，只重开当前对阵、保留已通过场次。之后是三场不受操控的**真实演出**剧情对决：小樱 VS 井野（双双力竭平局）、宁次 VS 雏田（宁次胜）、小李 VS 我爱罗（小李开杜门里莲华重创我爱罗后败于反噬，我爱罗胜），全部用真实走格与真实技能演出，结局固定，结束后通关。**战斗地图**为按概念图重排的平面俯视 12×9 道场：`theme:'prelim'`，上方/左侧带大窗的建筑立面（R）、中央 8×5 石砖比武场（S，减伤 10%）、四周暖木地板回廊（新增地形 **D 木地板**）、右侧纵向铁栅水渠（W）、四角黄黑警示立柱（R）与酒红帷幕，详见文末「附：2026-12-21 预选赛战斗地图按概念图重排」。"
s = rep(s, old_ch3, new_ch3)

s = rep(s,
    "  - 数值平衡经 60 场 AI 自动模拟调校（2026-12-19 第二章重编后重跑：第一章 60/60、第二章 59/60、第三章 59/60 胜；存在随机波动，玩家手动操作可在此基础上进一步提高胜率）。",
    "  - 数值平衡经 60 场 AI 自动模拟调校（2026-12-21 预选赛地图重排后重跑：第一章 60/60、第二章 60/60、第三章 60/60 胜；随机构筑与走位仍可能带来波动，玩家手动操作可在此基础上进一步提高胜率）。")

s = rep(s,
    "网格移动、地形（草地/小径/森林/石板/水面/木桥/岩壁/毒沼 M）、移动消耗",
    "网格移动、地形（草地/小径/森林/石板/木地板 D/水面/木桥/岩壁/毒沼 M）、移动消耗")

# 替换文末旧的「概念图贴底图」附录
marker = "## 附：2026-12-21 预选赛美术三处接入（概念图 → 游戏画面）"
idx = s.find(marker)
assert idx > 0, 'old README appendix not found'
new_tail = """## 附：2026-12-21 预选赛战斗地图按概念图重排（平面俯视 64×64 地块）

用户提供斜俯视等距概念图（即梦重绘的 `assets/img/maps/map_prelim_hall.png`）后明确要求：**按概念图的造型重新设计平面格子战斗地图，而不是把等距概念图整张贴进战斗区**。早期「概念图铺底 + 半透明地块叠加」方案已完整撤销（运行时 `assets.js` 不再注册 `map:*`，`battle.js` 不再有 `drawPrelimField`，`drawMiniMap` 不再用概念图做封面；`assets/img/maps/map_prelim_hall.png` 仅作美术参考保留）。第三章地图现为 12×9 平面俯视道场，全部由 64×64 像素地块拼成：

- **地图布局（`js/data.js` 第三章 `map`）**：第 0 行 12 格与第 0 列 7 格（第 4 行为入口留空）为带大窗的建筑立面（R，不可通行）；中央 8×5 石砖比武场（S，减伤 10%）；四周一圈暖木地板回廊（新增地形 **D 木地板**：可通行、移动消耗 1、减伤 0，`TERRAIN.D`）；右侧 x=11 第 2~6 行为纵向铁栅水渠（W，不可通行）；四角 (1,1)/(10,1)/(1,7)/(10,7) 为黄黑警示立柱（R）。全图 S×40、D×41、R×22、W×5；三场 1V1 出生点 (4,4)/(7,4) 与剧情表演战走位均落在中央石砖场，其余格可正常走位。
- **地块集（`work/build_prelim_tiles.py` 生成 21 张 64×64 地块，逻辑 32×32 → NEAREST×2）**：`prelim_stone_0/1` 石砖；`prelim_wood_0/1` 木地板；`prelim_window_0/1` 明亮大窗 + 深灰石墙 + 木梁；`prelim_column_0/1` 建筑立柱（黄黑警示条柱脚）；`prelim_pillar_0/1` 俯视警示柱（黄黑方框 + 圆形柱头）；`prelim_water_0/1` 两帧流动铁栅水渠；`prelim_stairs_h/v` 台阶；`prelim_curb_top/bottom/left/right` 比武场石沿木栏半透明覆盖层；`prelim_edge_h/v` 外沿深色围栏；`prelim_banner` 酒红金纹帷幕。旧的 `prelim_rail_h/v` 已删除。
- **战斗渲染（`js/battle.js`）**：`drawTiles` 在 `theme==='prelim'` 时按坐标拼装——R 按位置区分窗/柱/警示立柱，非 R 按「中央 8×5 为石砖、其余为木地板」取块；`(3,7)/(8,7)/(10,4)` 为石阶并在比武场石沿留出开口；窗格上每 3 格挂 `prelim_banner` 帷幕；底部/左右外沿覆盖 `prelim_edge_*` 栏杆。`drawWeather` 的 prelim 主题改为白天氛围：3 道斜射日光柱 + 18 个微尘光点 + 减弱灯座光晕，保留轻微压暗与暗角。其他章节仍使用原有地块逻辑。
- **章节选择卡片（`js/main.js drawMiniMap`）**：第三章缩略图用同一套地形规则绘制（石砖场/木地板/窗墙/立柱/水渠），不再使用 `maps/*` 概念图做封面。
- **对话剧情背景**：`assets/img/scenes/scene_prelim_hall.png` 仍为同风格剧场式全景（木质柱廊/白窗格/酒红帷幕/树林天光），`drawStory` 左上角章节标签保留深色底；与战斗地图的平面俯视视角不冲突。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runCh3Tests` 新增地图 12×9、石砖/木地板/墙柱/水渠计数、8×5 石砖场、顶排建筑、右侧水渠、四角立柱、出生点与地形 D 断言；三章 60 场 AI 模拟 60/60、60/60、60/60）；无头 Edge 专项 `_tmp/prelim_art_browser_test.js` **14 项断言全 PASS**（414/414 资源、0 失败、无 JS 异常；地图地形计数、D=木地板、窗/木/石/水/柱五区取样与关闭 theme 前后对比、左下建筑立柱格 (0,7) 回归检查），截图 **465~469**（465 章节卡片、466 剧情背景、467/468 战斗地图、469 地图放大细节）。
"""
s = s[:idx] + new_tail
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

# ============================================================ AGENT_HANDOFF.md
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()

old_row = "| 第三章 | 3 | 预选赛 | 完成 | 鸣人/佐助/小樱/李洛克 | 手鞠/勘九郎/我爱罗[首领]/音忍小兵×2 | 石厅地图、火把主题；击破我爱罗触发李洛克重伤剧情；`event:'ch5_gaara_down'` |"
new_row = "| 第三章 | 3 | 预选赛 | 完成（2026-12-20 三场 1V1 + 三场剧情表演战；2026-12-21 地图按概念图平面重排） | 第一场佐助；第二场鹿丸；第三场鸣人；表演战：小樱/宁次/小李 | 第一场赤胴铠；第二场金；第三场牙&赤丸兽人分身；表演战：井野/雏田/我爱罗[首领] | `script:'ch3_prelims'`；三场 1V1 分场结算 + 败北重试本场；三场真实演出剧情对决结局固定；`theme:'prelim'` 平面俯视 12×9 道场（顶/左窗墙建筑 R、中央 8×5 石砖场 S、木地板 D 回廊、右侧铁栅水渠 W、四角警示柱 R、石沿木栏/台阶/酒红帷幕）；见 §10 2026-12-21 条 |"
s = rep(s, old_row, new_row)
s = rep(s,
    "旧 id 4/5 已重置为 2/3，剧情对白键 `ch5_pre/ch5_after` 仍供第三章使用（文件名/截图文件名保留历史 `ch4_*`/`ch5_*` 不变）。",
    "旧 id 4/5 已重置为 2/3；第三章开场/收尾对白键为 `ch3_pre/ch3_after`（2026-12-20 重编），战内对话 `ch3_f1_post`～`ch3_ex3_post`，旧 `ch5_pre/ch5_after` 仍保留在 DIALOGUES 兼容（文件名/截图文件名保留历史 `ch4_*`/`ch5_*` 不变）。")

old_332 = "- 第二章现已用 `ch2_death_forest` 多阶段脚本实现「第一场结算 + 咒印剧情 + 第二场李洛克驰援 + 败北第十班救场 + 苏醒演出」；第三章预选赛仍是「章节对话 + 团队战斗 + 首领死亡事件」。规划里笔试、佐助 vs 赤胴铠/鸣人 vs 牙/雏田 vs 宁次等单人戏份仍被浓缩为团队战与对话，若要更贴近原著可参考 `ch1_ambush` / `ch2_death_forest` 继续扩展。"
new_332 = "- 第二章已用 `ch2_death_forest` 多阶段脚本实现「第一场结算 + 咒印剧情 + 第二场李洛克驰援 + 败北第十班救场 + 苏醒演出」；第三章预选赛也已用 `ch3_prelims` 实现「三场玩家操控 1V1（佐助 VS 赤胴铠 / 鹿丸 VS 金 / 鸣人 VS 牙&赤丸）+ 分场结算 + 战败重试本场 + 三场真实演出剧情对决（小樱 VS 井野 / 宁次 VS 雏田 / 小李 VS 我爱罗）」。规划里笔试、第三场正式考试等章节尚未制作，若要继续扩展可参考 `ch1_ambush` / `ch2_death_forest` / `ch3_prelims` 的脚本阶段写法。"
s = rep(s, old_332, new_332)

# 资源统计与截图/测试基线更新
s = rep(s,
    "- 资源加载总数：**393 / 393**",
    "- 资源加载总数：**414 / 414**（含 2026-12-21 预选赛 21 张平面 64×64 地块；旧 `prelim_rail_h/v` 已删除）")
s = rep(s,
    "`parseManifest` 追加 `cutin:cutin_shikamaru_shadow` 复用 `cutin_shikamaru.png`；",
    "`parseManifest` 追加 `cutin:cutin_shikamaru_shadow` 复用 `cutin_shikamaru.png`；`TILES` 预选赛地块 21 张（`prelim_stone/wood/window/column/pillar/water_0..1`、`prelim_stairs_h/v`、`prelim_curb_top/bottom/left/right`、`prelim_edge_h/v`、`prelim_banner`）；")

s = rep(s,
    "最新截图编号：`462`（含 452b；",
    "最新截图编号：`469`（含 452b；")
s = rep(s,
    "；`README.md` 约 1124 行。",
    "；**2026-12-21 预选赛地图重排**：465 章节卡片（平面缩略图）、466 剧情背景、467/468 战斗地图、469 地图放大细节；`README.md` 约 1124 行。")

old_433 = s[s.find("- 2026-12-21 **预选赛美术三处接入（概念图 → 游戏画面）**"):]
old_433 = old_433.split('\n', 1)[0]
new_433 = "- 2026-12-21 **预选赛美术三处接入 → 战斗地图按概念图重排为平面俯视 64×64 地块**：用户认可即梦重绘的 `map_prelim_hall.png` 后要求「参考概念图优化对话剧情背景 / 战斗地图 / 章节选择卡片」。① 剧情背景：以该图节点 `node_1m48s5a7yt` 为参考再生成同风格 `scene_prelim_hall.png`（`node_d0tn9krv14`，剧场式全景），替换 `assets/img/scenes/scene_prelim_hall.png`，旧图备份 `_tmp/backup_scene_prelim_hall_{1280,src}.png`；`main.js drawStory` 给场景左上角章节标签加深色底（`Gfx.chip` 的 `bg`）。② 战斗地图：workBuddy 最初把等距概念图用 `Gfx.cover` 铺进战斗区（`map:map_prelim_hall` / `drawPrelimField` / 半透明地块叠加），但用户要的是**按概念图造型重新设计的平面格子地图**；该方案已完整撤销（`map:*` 不再注册、`drawPrelimField` 已删、`drawMiniMap` 不再用概念图底图，`assets/img/maps/map_prelim_hall.png` 仅作参考）。最终实现为平面俯视 12×9 道场：上方/左侧窗墙建筑（R，窗格 `prelim_window_0/1` + 木柱/黄黑柱脚 `prelim_column_0/1` + 酒红金纹帷幕 `prelim_banner`）、中央 8×5 石砖比武场（S，`prelim_stone_0/1`）、四周暖木地板回廊（新增地形 `TERRAIN.D` 木地板：可通行/cost1/def0，`prelim_wood_0/1`）、右侧纵向铁栅水渠（W，`prelim_water_0/1` 两帧流动）、四角黄黑警示立柱（R，`prelim_pillar_0/1`）；比武场边缘 `prelim_curb_top/bottom/left/right` 石沿木栏，南侧 (3,7)/(8,7) 与东侧 (10,4) 留台阶开口（`prelim_stairs_h/v`）；底边/左右外沿 `prelim_edge_h/v` 深色围栏。全图 S×40 / D×41 / R×22 / W×5，出生点 (4,4)/(7,4) 与表演战走位不变。地块由 `work/build_prelim_tiles.py` 程序化生成（逻辑 32×32→NEAREST×2，共 21 张，删除旧 `prelim_rail_h/v`），`battle.js drawTiles` 按坐标拼装、`drawWeather` 的 prelim 改为白天斜射日光柱 + 微尘 + 减弱灯座光晕；`main.js drawMiniMap` 用同一地形规则画缩略图。③ 验证：`node --check` 全绿；`node tools/test_core.js` 全过（`runCh3Tests` 新增 12×9 地图计数/8×5 石砖场/顶排建筑/右侧水渠/四角立柱/出生点/地形 D 断言；三章 60 场模拟 60/60、60/60、60/60）；无头 Edge 专项 `_tmp/prelim_art_browser_test.js` **14 断言全 PASS**（414/414 资源、0 失败、无 JS 异常；窗/木/石/水/柱五区像素取样 + 关闭 theme 前后对比 + 左下立柱格 (0,7) 缺失 key 回归检查），截图 465~469（465 卡片、466 剧情背景、467/468 战斗地图、469 放大细节）。**经验：`drawTiles` 里按坐标拼变体时索引必须用 `Math.floor` 取整，否则会拼出不存在的资源 key 而静默露出黑底（本次 (0,7) 立柱即因此踩坑并由浏览器专项回归覆盖）；`battle.js` 是 class（方法间无逗号），`main.js` 是对象字面量（方法间有逗号）。**"
s = rep(s, old_433, new_433)

io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
