# -*- coding: utf-8 -*-
"""同步 2026-12-21 第三章两层竞技场（16×12，12×9 石砖可移动，二楼看台装饰）文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, count=1):
    assert a in s, 'NOT FOUND: ' + a[:120]
    return s.replace(a, b, count)


# ============================================================ README.md
p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()

s = rep(s,
    "2026-12-21 第三章战斗地图按概念图重排为平面俯视 64×64 地块）**：",
    "2026-12-21 第三章战斗地图按概念图重排为平面俯视 64×64 地块，并再升级为 16×12 两层竞技场：仅一楼 12×9 石砖场可移动，二楼木看台/窗墙/帷幕均为不可通行装饰）**：")

old_line_106_prefix = "  - **第三章 · 预选赛**（`script:'ch3_prelims'`，2026-12-20 剧本重编）："
lines = s.split('\n')
for i, l in enumerate(lines):
    if l.startswith(old_line_106_prefix):
        lines[i] = l[:l.index('**战斗地图**为')] + "**战斗地图**为按概念图重排的**两层竞技场**（`theme:'prelim'`）：逻辑尺寸扩为 16×12，渲染时以地图左上角为锚整体缩放 0.75 适配 768×576 战斗面板。**一楼中央 12×9 全部为石砖比武场**（S，减伤 10%，共 108 格）——**唯一可移动范围**；外围一圈暖木地板看台（新增地形 **D 木地板看台**：不可通行、纯装饰）、上方/左侧/右侧带高大冷调窗面的深灰石墙建筑（R）、暗酒红帷幕与暗红旗幡、右侧装饰铁栅水渠（W）、底边前景看台栏杆。通过二楼看台内侧的**石挡墙立面 + 木栏杆 + 投到石砖上的阴影 + 下场地台阶**表现俯视视角下两层楼的纵深感；配色压暗去饱和（灰褐石砖 / 暗胡桃木 / 冷灰蓝窗光 / 深酒红），移除全部黄黑警示条。详见文末「附：2026-12-21 预选赛战斗地图按概念图重排（两层竞技场）」"
        break
else:
    raise AssertionError('README ch3 line not found')
s = '\n'.join(lines)

s = rep(s,
    "  - 数值平衡经 60 场 AI 自动模拟调校（2026-12-21 预选赛地图重排后重跑：第一章 60/60、第二章 60/60、第三章 60/60 胜；随机构筑与走位仍可能带来波动，玩家手动操作可在此基础上进一步提高胜率）。",
    "  - 数值平衡经 60 场 AI 自动模拟调校（2026-12-21 两层竞技场重排后重跑：第一章 60/60、第二章 59~60/60、第三章 60/60 胜；第二章存在随机波动，玩家手动操作可在此基础上进一步提高胜率）。")

s = rep(s,
    "网格移动、地形（草地/小径/森林/石板/木地板 D/水面/木桥/岩壁/毒沼 M）、移动消耗",
    "网格移动、地形（草地/小径/森林/石板/木地板看台 D[不可通行装饰]/水面/木桥/岩壁/毒沼 M）、移动消耗")

marker = "## 附：2026-12-21 预选赛战斗地图按概念图重排"
idx = s.find(marker)
assert idx > 0, 'README appendix marker not found'
new_tail = """## 附：2026-12-21 预选赛战斗地图按概念图重排（两层竞技场）

用户提供斜俯视等距概念图（即梦重绘的 `assets/img/maps/map_prelim_hall.png`）后明确要求：**按概念图的造型重新设计平面格子战斗地图，而不是把等距概念图整张贴进战斗区**；随后进一步要求：**场地比原来更大，仅靠石砖就有原先整张地图的大小（12×9），且只有一楼石砖范围可移动；木地板是二楼观众场地，连同帷幕、柱子、窗面、水渠全部只是不可通行装饰；去掉黄黑警示条等现代元素；用俯视视角做出两层楼的纵深感与透视感；整体配色参考概念图压暗、去饱和，营造严肃感与危机感。** 最终方案：

- **可变尺寸地图与视野缩放（`js/battle.js`）**：`Battle` 构造时按 `state.grid` 取 `rows/cols`，`viewScale = min(1, 768/(cols×64), 576/(rows×64))`；`drawMapArea` 在裁剪区内以地图左上角 `(MAP_X, MAP_Y)` 为锚执行 `translate → scale(viewScale) → translate(-MAP_X,-MAP_Y)`，普通章节 12×9 时 `viewScale=1` 行为完全不变；`cellAt()` 用同一缩放把屏幕点击换算回格子；`drawTiles/drawProps` 循环改用 `this.rows/this.cols`。第三章 16×12 时 `viewScale=0.75`，虚拟地图 1024×768 精确适配 768×576 面板，所有角色/FX/高亮/浮动文字随世界一起等比缩放。
- **地图布局（`js/data.js` 第三章 `map`，16×12，共 192 格）**：
  - **一楼石砖比武场（S）**：`x=2..13 / y=2..10` 共 **12×9 = 108 格**，全场**唯一可通行区域**（减伤 10%）；三场 1V1 出生点为 `(6,6)` 与 `(9,6)`，三场真实演出剧情对决（小樱 VS 井野 / 宁次 VS 雏田 / 小李 VS 我爱罗）的走位全部落在该石砖场内。
  - **二楼木地板观众回廊（D，48 格）**：围绕石砖场一圈（row1、col1、col14、row11 及四个角），地形改为 `TERRAIN.D = { name:'木地板看台', cost:99, def:0, passable:false, base:'wood' }`，**不可通行、纯装饰**；AI 寻路与移动范围/技能目标均自动排除。
  - **窗墙建筑（R，30 格）**：row0 为带高窗的建筑立面，col0 与 col15 上部/下部为侧墙；`col15 / y=4..9` 为 6 格装饰铁栅水渠（W，不可通行）。四角与回廊上另有装饰石柱与暗红旗幡。
- **地块集（`work/build_prelim_tiles.py` 程序化生成 26 张 64×64 地块，逻辑 32×32→NEAREST×2；无黄黑警示条）**：
  - 一楼石砖 `prelim_stone_0/1/2`（灰褐斑驳石板、细裂纹、水渍）；二楼暗胡桃木地板 `prelim_wood_0/1`。
  - 建筑：`prelim_window_0/1`（深灰石墙 + 深色木梁 + 冷灰蓝窗格 + 窗外树影）、`prelim_column_0/1`（石柱 + 暗酒红布带 + 暗金纹，替代原警示条立柱）。
  - 纵深感：`prelim_lip_top/bottom/left/right`（二楼看台内侧的石挡墙立面 + 木栏杆立柱，覆盖在回廊格内沿）、`prelim_shadow_top/bottom/left/right`（看台投到一楼石砖边缘的渐变阴影，形成下沉感）、`prelim_stairs_top/left`（南侧 x=5/10、东侧 y=6 通往一楼的下场地石阶，栏杆与石沿在台阶处断开）、`prelim_edge_h`（底边前景深色木栏杆）。
  - 装饰：`prelim_banner`（深酒红金纹帷幕，挂在部分窗格上）、`prelim_pillar_0/1`（回廊俯视石柱位）、`prelim_water_0/1`（两帧流动的暗色铁栅水渠）、`prop_prelim_flag`（暗红旗幡：四角看台立柱上各一面，替代旧灯座 props）。
  - 旧 12×9 版本的 `prelim_curb_*`、`prelim_stairs_h/v`、`prelim_edge_v` 已删除。
- **氛围与光照（`js/battle.js drawWeather`）**：第三章主题改为压暗的冷灰蓝白天/阴天氛围——顶部/底部渐变压暗、4 道从窗面斜落的冷调昏暗天光柱、26 个缓慢漂浮的尘埃光点、更强暗角（0.46）；不再有暖色灯座光晕。石砖中心仍保持足够亮度与对比度，保证角色、血条与移动范围清晰可读。
- **缩略图（`js/main.js drawMiniMap`）**：第三章 16×12 缩略图整张等比缩放居中放入章节卡片的 12×7 缩略图框（深色底 + 暗金细框），石砖场 / 木看台 / 窗墙 / 水渠 / 出生点一目了然；其他章节仍沿用原 12×7 裁切显示。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runCh3Tests` 断言 16×12、S108/D48/R30/W6、12×9 石砖场、全图非 S 均不可通行、D=木地板看台不可通行、出生点 (6,6)/(9,6)；三章 60 场模拟 60/60、59~60/60、60/60）；无头 Edge 专项 `_tmp/prelim_art_browser_test.js` **20 项断言全 PASS**（419/419 资源、0 失败、无 JS 异常；0.75 缩放点击换算 `cellAt`、点击选择、移动范围 39 格全部为石砖且不越出 12×9、窗/柱/木/石/水五区取样与关闭 theme 对比、看台边缘投影亮度差、剧情第二/三场出生点含牙+赤丸兽人分身均落在石砖）；`_tmp/regress_newmap.js` 验证第一章/第二章地图与点击行为不变，且第三章三场真实演出剧情对决在新竞技场完整跑通（`stage=done / over=win / ex1~ex3=true`，无报错）。截图 **465~469**（465 章节卡片、466 剧情背景、467 两层竞技场战斗地图、468 移动范围仅一楼石砖、469 地图放大细节）。

![第三章章节卡片：16×12 两层竞技场缩略图（中央石砖场 / 二楼木看台 / 窗墙 / 水渠）](screenshots/465_prelim_chapter_card.png)
![第三章预选赛战斗地图：一楼 12×9 石砖比武场（唯一可移动范围）+ 二楼木地板看台 + 窗墙建筑、酒红帷幕、暗红旗幡与台阶栏杆，低饱和暗色调](screenshots/467_prelim_battle_map.png)
![第三章地图放大细节：石挡墙与木栏杆、投在石砖边缘的阴影、下场地台阶、暗红金纹帷幕与旗幡、冷调窗面、装饰铁栅水渠](screenshots/469_prelim_map_detail.png)
"""
s = s[:idx] + new_tail
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

# ============================================================ AGENT_HANDOFF.md
p = ROOT + 'AGENT_HANDOFF.md'
lines = io.open(p, encoding='utf-8').read().split('\n')

# 1) chapter table row
for i, l in enumerate(lines):
    if l.startswith('| 第三章 | 3 | 预选赛 |'):
        lines[i] = "| 第三章 | 3 | 预选赛 | 完成（2026-12-20 三场 1V1 + 三场剧情表演战；2026-12-21 地图升级为 16×12 两层竞技场） | 第一场佐助；第二场鹿丸；第三场鸣人；表演战：小樱/宁次/小李 | 第一场赤胴铠；第二场金；第三场牙&赤丸兽人分身；表演战：井野/雏田/我爱罗[首领] | `script:'ch3_prelims'`；三场 1V1 分场结算 + 败北重试本场；三场真实演出剧情对决结局固定；`theme:'prelim'` 平面俯视 **16×12 两层竞技场**（`viewScale=0.75`）：一楼中央 **12×9 石砖场 S（108 格，唯一可移动）**；二楼一圈木地板看台 D（48 格，`TERRAIN.D` 木地板看台不可通行装饰）；外圈窗墙建筑 R（30 格）、右侧装饰铁栅水渠 W（6 格）、暗红帷幕/暗红旗幡/回廊石柱；石挡墙 + 木栏 + 投影 + 台阶表现两层纵深，低饱和暗色调、无黄黑警示条；1V1 出生点 (6,6)/(9,6)，演出战走位整体 +2,+2 |"
        break
else:
    raise AssertionError('handoff ch3 row not found')

# 2) resource count line
for i, l in enumerate(lines):
    if l.startswith('- 资源加载总数：'):
        lines[i] = "- 资源加载总数：**419 / 419**（含 2026-12-21 第三章两层竞技场 26 张 64×64 地块 + 1 张旗幡 `prop_prelim_flag`（清单计入 TILES）；旧 12×9 版 `prelim_curb_*` / `prelim_stairs_h/v` / `prelim_edge_v` 已删除）（`Assets.total`，浏览器实测无 failed，`_errLogged` 为空；`parseManifest` 追加 `cutin:cutin_shikamaru_shadow` 复用 `cutin_shikamaru.png`；`TILES` 预选赛 26 项：`prelim_stone_0..2`、`prelim_wood_0..1`、`prelim_window_0..1`、`prelim_column_0..1`、`prelim_pillar_0..1`、`prelim_water_0..1`、`prelim_lip_top/bottom/left/right`、`prelim_shadow_top/bottom/left/right`、`prelim_stairs_top/left`、`prelim_edge_h`、`prelim_banner`、`prop_prelim_flag`；志乃新增 11 条动作条（含 `shino_humanappear`）+ `fx_shino_scatter` / `fx_shino_tornado` / 虫群三态 3 套 + `cutin_shino` / `cutin_shino_ult`）。"
        break
else:
    raise AssertionError('handoff resource line not found')

# 3) screenshot list tail
for i, l in enumerate(lines):
    if '最新截图编号：`469`' in l:
        old_tail = "；**2026-12-21 预选赛地图重排**：465 章节卡片（平面缩略图）、466 剧情背景、467/468 战斗地图、469 地图放大细节；`README.md` 约 1124 行。"
        new_tail2 = "；**2026-12-21 两层竞技场重排**：465 章节卡片（16×12 缩略图）、466 剧情背景、467 两层竞技场战斗地图（一楼 12×9 石砖可移动 + 二楼木看台装饰）、468 移动范围（仅一楼石砖）、469 地图放大细节；`README.md` 约 1143 行。"
        assert old_tail in l, 'screenshot tail not found'
        lines[i] = l.replace(old_tail, new_tail2)
        break
else:
    raise AssertionError('handoff screenshot line not found')

# 4) replace 2026-12-21 prelim bullet
for i, l in enumerate(lines):
    if l.startswith('- 2026-12-21 **预选赛美术三处接入'):
        lines[i] = "- 2026-12-21 **预选赛美术三处接入 → 战斗地图升级为两层竞技场（16×12 平面俯视）**：用户认可即梦重绘的 `map_prelim_hall.png` 后要求「参考概念图优化对话剧情背景 / 战斗地图 / 章节选择卡片」。① 剧情背景：以节点 `node_1m48s5a7yt` 为参考再生成同风格 `scene_prelim_hall.png`（`node_d0tn9krv14`，剧场式全景），替换 `assets/img/scenes/scene_prelim_hall.png`，旧图备份 `_tmp/backup_scene_prelim_hall_{1280,src}.png`；`main.js drawStory` 给场景左上角章节标签加深色底。② 战斗地图：先撤销 workBuddy 的「等距概念图铺底」方案（`map:*` 不注册、`drawPrelimField` 已删、地图概念图仅作美术参考），第一版平面 12×9 地块后用户再提出五点要求：场地更大且石砖部分就有原地图大小（12×9）、只有一楼石砖可移动、木地板是二楼观众席仅装饰、去掉黄黑警示条等现代元素、俯视要做出两层纵深与透视并压暗配色。最终方案：**`Battle` 支持可变地图尺寸**（构造取 `rows/cols` 与 `viewScale=min(1,768/(cols*64),576/(rows*64))`；`drawMapArea` 以 `(MAP_X,MAP_Y)` 为锚做 `translate→scale(viewScale)→translate(-MAP_X,-MAP_Y)`，16×12 时 scale=0.75 精确占满 768×576 面板；`cellAt()` 按同一缩放反算点击；`drawTiles/drawProps` 循环改用 `this.rows/this.cols`；普通 12×9 章节 scale=1 行为不变）。**地图 16×12**：一楼中央 x=2..13 / y=2..10 为 **12×9 石砖场 S（108 格，唯一可通行，def 10%）**；外围一圈 48 格 **D 木地板看台**（`TERRAIN.D = {name:'木地板看台',cost:99,def:0,passable:false,base:'wood'}`，不可通行纯装饰）；顶部/左侧/右侧 30 格窗墙建筑 R；右侧 col15 y=4..9 为 6 格装饰铁栅水渠 W；底边 row11 为前景看台 + 栏杆；四角旗幡与回廊石柱均不可交互。**26 张 64×64 地块**由 `work/build_prelim_tiles.py` 程序化生成：`prelim_stone_0..2` / `prelim_wood_0..1` / `prelim_window_0..1`（冷灰蓝窗光+石墙+木梁）/ `prelim_column_0..1`（石柱+暗酒红布带，去掉全部黄黑警示条）/ `prelim_pillar_0..1` / `prelim_water_0..1` / `prelim_lip_top/bottom/left/right`（二楼内侧石挡墙立面+木栏杆）/ `prelim_shadow_top/bottom/left/right`（看台投到石砖边缘的渐变阴影）/ `prelim_stairs_top/left`（南侧 x=5/10 与东侧 y=6 的台阶，对应栏杆断开）/ `prelim_edge_h` / `prelim_banner`（深酒红帷幕）/ `prop_prelim_flag`（暗红旗幡，props 放 (1,1)/(14,1)/(1,11)/(14,11)）；删除旧 `prelim_curb_*` / `prelim_stairs_h/v` / `prelim_edge_v`。**剧情坐标**整体 +2,+2：1V1 出生点 (6,6)/(9,6)，`storyCh3StartDuel`、`restartCh3Fight`、`ch3Stage` 默认位与 `storyCh3Finale` 三场走位全部落在 12×9 石砖内。**氛围**：`drawWeather` 的 prelim 改为冷灰蓝压抑天光（顶部/底部压暗、4 道昏暗天光柱、26 个尘埃、暗角 0.46），去掉暖灯座光晕；配色整体压暗去饱和（灰褐石砖 / 暗胡桃木 / 冷灰蓝窗 / 深酒红 / 暗金）。③ `main.js drawMiniMap` 对 prelim 用 16×12 整图等比缩放居中绘制（深色底 + 暗金细框），其他章节保持原 12×7 裁切。④ 验证：`node --check` 全绿；`node tools/test_core.js` 全过（`runCh3Tests` 断言 16×12 / S108 D48 R30 W6 / 12×9 全场石砖 / 非 S 全不可通行 / D 木地板看台 passable=false / 出生点 (6,6)/(9,6)；三章 60 场模拟 60/60、59~60/60、60/60）；`_tmp/prelim_art_browser_test.js` **20 项断言全 PASS**（419/419 资源、0 失败、无 JS 异常；0.75 缩放 `cellAt` 点击换算、点击选中佐助、移动范围 39 格全为石砖且不越出 12×9、五区像素取样 + 关闭 theme 对比、看台投影亮度差、剧情第二/三场出生点含牙+赤丸兽人分身均为 S）；`_tmp/regress_newmap.js` 验证第一/二章 `rows=9 cols=12 scale=1`、点击与渲染不变，且第三章三场真实演出剧情对决在新竞技场加速完整跑通（`stage=done, over=win, ex1~ex3=true`，无报错）。截图 465~469。**经验：可变尺寸地图用「以地图原点为锚的 ctx 缩放」可以把所有世界坐标/FX/高亮一起缩放，避免逐处改写技能演出坐标；切记同步 `cellAt()` 反变换与 `drawTiles/drawProps` 循环边界，并把天气/暗角画在虚拟地图尺寸上。**"
        break
else:
    raise AssertionError('handoff 2026-12-21 bullet not found')

io.open(p, 'w', encoding='utf-8').write('\n'.join(lines))
print('AGENT_HANDOFF patched')
