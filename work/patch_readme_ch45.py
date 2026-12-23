# -*- coding: utf-8 -*-
import io
p = 'D:/NarutoTactics/README.md'
s = io.open(p, encoding='utf-8').read()

def rep(a, b):
    global s
    assert a in s, 'NOT FOUND: ' + a[:110]
    s = s.replace(a, b, 1)

# 1) top bullet: new chapters + NPC assets, inserted before 对战模式 bullet
rep("- **对战模式（新，2026-12-18）**：",
"""- **中忍考试篇 · 第四章「死亡森林」& 第五章「预选赛」（新，2026-12-18；按 `docs/chunin_exam_plan.md` 剧本规划制作）**：
  - **章节结构**：`CHAPTERS` 现为第一章（波之国）+ 第四章（id 4）+ 第五章（id 5）；章节解锁改为按章节顺序解锁（`save.unlocked` 记录已解锁章节数，通关后解锁下一章，不再依赖 id 连续）；章节选择页 3 张卡片缩略图支持毒沼地形。`ENDING_TEXT` 与结局标题同步为预选赛收束/正式考试待续。
  - **剧情背景与对话**：注册 8 张场景图 `assets/img/scenes/*.png`（`assets.js` 的 `SCENES` → `scene:<name>`）；`drawStory` 支持**逐行 `bg`**（可随对白切换场景：如 ch4_pre 从木叶街道→笔试教室→死亡森林），章节 `preBg/postBg` 用于章前/章后对话。新增 `ch4_pre / ch4_after / ch5_pre / ch5_after` 对话，基本沿用规划稿并加入同届伙伴与考官互动。
  - **剧情 NPC 立绘/头像（14 名）**：从 `D:\\BaiduNetdiskDownload\\忍界战旗素材\\剧情NPC\\` 导入 猿飞日斩 / 森乃伊比喜 / 御手洗红豆 / 不知火玄间 / 月光疾风（`IMG_1756.jpg` 与 `月光疾风.jpg` 为同一文件，取其一）/ 迈特凯 / 马基 / 秋道丁次 / 天天 / 奈良鹿丸 / 山中井野 / 油女志乃 / 犬冢牙&赤丸 / 日向雏田；`work/build_npc_assets.py` 处理：已有透明通道的 PNG 直接使用，白底/灰白底（含 JPG/WEBP 与无透明 PNG：丁次、天天、井野、红豆、疾风、志乃、牙、雏田等）用**边界连通域泛洪抠除浅色中性背景**，再紧裁切；所有立绘统一缩放放入 480×480 画布中央 **380×420 区间**（水平居中、底边对齐 y=462，LANCZOS 平滑缩放，统一渐变底）以统一人物大小与范围；头像按新策略从立绘头部裁切（自动取人物顶部约 50% 高度、居中方形，160×160），并在 `CAST` 注册 14 个角色（含立绘/头像 key 与颜色），对话中直接使用。
  - **第四章 · 死亡森林**：3 人（鸣人/佐助/小樱，完整技能组，`heroBonus {hp:48, atk:6, def:4}`）对抗 6 敌：萨克·镫、多斯·砧、金·槌（削弱为 70/80/64 生命左右的章节版）、2 名音忍小兵、**草忍伪装·大蛇丸（`orochimaru_grass`，首领 hp150 atk27 def11，毒免）**，使用简化技能组「潜影蛇手（近战110%）/ 草薙剑·蛇咬（射程1-2，130%）/ 通灵·巨蛇（3×3，130%）」。地图 12×9 含巨树森林 F、浅溪 W、木桥 B 与新增地形 **毒沼 M**（移动消耗2、可通行；回合开始受到 4 点毒伤，毒免单位与木桩除外，对应 `Core.startOfTurn` 的 `swampPoison` 事件与 `tile:swamp_0` 新图块；掌仙术追加 `cleansePoison` 可解除中毒状态）；天气主题 `death_forest`（幽绿林冠/薄雾/落叶）。**首领事件**：击破草忍大蛇丸时触发「咒印」演出——佐助（存活时）获得状态「咒印·怒」（`curseMark`：攻击 +20%，每回合开始受到 5 点反噬，可致死，持续整章，不随回合衰减），并记录大蛇丸退场。
  - **第五章 · 预选赛**：4 人（鸣人/佐助/小樱/李洛克，`heroBonus {hp:36, atk:5, def:2}`）在中央高塔地下圆形石厅（石板 S、四角岩壁 R、水渠 W、火把氛围 `theme:'prelim'`）对抗手鞠、勘九郎（自带敌方乌鸦傀儡）、**砂隐首领我爱罗（`gaara_boss`，hp190 atk28 def13，沿用砂之盾/砂缚柩/砂之手里剑/守鹤之盾/沙暴送葬与盾破暴走机制）** 与 2 名音忍小兵。**首领事件**：击破我爱罗时触发剧情表现「沙尘落定，李洛克重伤倒地……」，衔接 ch5_after。
  - 数值平衡经 60 场 AI 自动模拟调校：第四章约 46~49/60 胜，第五章约 39/60 胜（玩家手动操作可在此基础上进一步提高胜率）。
- **对战模式（新，2026-12-18）**：""")

# 2) full system line add swamp/curse
rep("- **完整战棋系统**：网格移动、地形（草地/小径/森林/石板/水面/木桥/岩壁）、移动消耗、地形减伤、近身反击、击退、眩晕、灼烧、水牢、护盾、闪避、闪避率提升、暴击率提升、增益、冷却、查克拉、AI 行为、伤害预测、暴击、胜负结算与 MVP 统计。",
    "- **完整战棋系统**：网格移动、地形（草地/小径/森林/石板/水面/木桥/岩壁/毒沼 M）、移动消耗、地形减伤、近身反击、击退、眩晕、灼烧、水牢、护盾、闪避、闪避率提升、暴击率提升、增益、冷却、查克拉、AI 行为、伤害预测、暴击、胜负结算与 MVP 统计；新增毒沼持续毒伤、咒印·怒（攻击+20%/每回合反噬5）、八门遁甲、沙地残留/守鹤之盾等机制。")

# 3) FILES / directory structure maybe add scenes note? skip; add source table row
anchor = "资源总数 285（units 8 + FX 6 + portrait/avatar 各1 + cutin 2）；后续用户更新更清晰的 `里莲花演出.gif` 后用 `work/build_lee_assets.py` 的 `save_gif_fx` 重新导入 `fx_lee_rin_show`（202×221 / 56 帧 / 1680ms 原画布逐帧，anchor[98,205]）并重跑 `gen_assetmeta.py` |"
assert anchor in s
row = anchor + """
| 剧情NPC立绘（2026-12-18）：`剧情NPC/` 下 15 个文件（`IMG_1756.jpg` 与 `月光疾风.jpg` md5 相同，为同一张月光疾风立绘）：猿飞日斩.png、森乃伊比喜.png、御手洗红豆.png、不知火玄间.png、月光疾风.jpg、迈特凯.png、马基.png、丁次.webp、天天.jpg、奈良鹿丸.png、山中井野.png、油女志乃.png、犬冢牙&赤丸.png、雏田.webp → 14 名 NPC | `work/build_npc_assets.py`：透明 PNG 直接紧裁切；不透明白底/灰白底图（JPG/WEBP/P mode）用边界泛洪（min(r,g,b)≥190 & 色差≤28）去背景；所有立绘归一化放入 480×480 画布中央 380×420 范围（水平居中、底边 y=462、LANCZOS），统一紫色渐变底；160×160 头像从归一化立绘头部裁切（顶部约 50% 高度、居中方形）；`assets.js` PORTRAITS/AVATARS 各新增 14 项；另生成 64×64 毒沼图块 `assets/img/tiles/swamp_0.png` 并注册 TILES；`SCENES` 注册 8 张场景图（`assets/img/scenes/*.png`）；资源总数 322 |"""
s = s.replace(anchor, row, 1)

# 4) tests paragraph add ch4/ch5 tests and update test command comment
rep("击破 3 敌方判胜/我方全灭判负）与**第一章剧情测试**",
    "击破 3 敌方判胜/我方全灭判负）、**第四章/第五章测试**（章节定义与 12×9 地图、出生点合法不重叠、第四章 6 敌/第五章 4 友 5 敌构成、草忍大蛇丸与砂隐首领数据/简化技能、14 名 NPC CAST、毒沼 M 移动消耗 2/回合开始 4 毒伤/毒免与木桩免疫/掌仙术解除中毒、咒印·怒攻击+20%/每回合-5/常驻/可致死、新首领与章节敌人 AI `aiPlan` 均正常）与**第一章剧情测试**")
rep("# 规则单元测试（土墙通行/阻挡视线/弹道与 AI 拆墙、练习模式、水牢术/水分身、雾隐增益、大蛇丸四技能/扇形/瞬移、日向宁次回天/白眼连击/六十四掌、第一章剧情脚本/剧情演出单位/完整水分身）+ 第一章 60 场 AI 自动对战模拟（并附第二、三场模拟检查）",
    "# 规则单元测试（土墙、练习模式、水牢/水分身、增益、大蛇丸、宁次、音忍三人组、砂隐、我爱罗、李洛克、对战模式、第四章/第五章、第一章剧情）+ 全部章节各 60 场 AI 自动对战模拟（第一章 60/60、第四章约 46/60、第五章约 39/60 胜）")

# 5) gallery add 193-205
rep("![对战模式暂停菜单：继续对战 / 重新开始 / 更换阵容 / 返回标题](screenshots/192_versus_pause.png)",
"""![对战模式暂停菜单：继续对战 / 重新开始 / 更换阵容 / 返回标题](screenshots/192_versus_pause.png)
![章节选择：第一章 雾中大桥 / 第四章 死亡森林 / 第五章 预选赛 三张章节卡片（缩略图含毒沼/水渠）](screenshots/193_chapter_select_3cards.png)
![第四章·章前剧情：三代目火影猿飞日斩（新立绘/头像，笔试教室场景）](screenshots/194_ch4_pre_hokage_exam_scene.png)
![第四章·章前剧情：森乃伊比喜（第一场主考官，新 NPC 立绘）](screenshots/195_ch4_pre_ibiki.png)
![第四章·章前剧情：御手洗红豆在死亡森林宣布第二场规则（场景背景切换为死亡森林）](screenshots/196_ch4_pre_anko_forest_scene.png)
![第四章·死亡森林战斗：森林/浅溪/木桥/毒沼 M 地图，第七班 vs 音忍三人组+音忍小兵×2+草忍大蛇丸](screenshots/197_ch4_battle_start.png)
![第四章首领事件：击破草忍大蛇丸，佐助获得「咒印·怒」（攻击 +20% / 每回合反噬 5）](screenshots/198_ch4_curse_mark.png)
![第四章回合结算：毒沼对停留在其上的鸣人造成 4 点毒伤，佐助咒印反噬 -5](screenshots/199_ch4_after_swamp_curse_turn.png)
![第五章·章前剧情：月光疾风在塔底地下石厅主持预选赛（新 NPC 立绘/场景）](screenshots/200_ch5_pre_hayate_hall_scene.png)
![第五章·章前剧情：山中井野等同期伙伴观战（新 NPC 立绘）](screenshots/201_ch5_pre_ino.png)
![第五章·章前剧情：李洛克参上（李洛克立绘）](screenshots/202_ch5_pre_lee.png)
![第五章·章前剧情：迈特凯为小李打气（新立绘/头像）](screenshots/203_ch5_pre_guy.png)
![第五章·预选赛战斗：第七班+李洛克 vs 手鞠/勘九郎（自带乌鸦）/我爱罗[首领]/音忍小兵×2](screenshots/204_ch5_battle_start.png)
![第五章首领事件：击破首领我爱罗，触发「沙尘落定，李洛克重伤倒地」剧情表现](screenshots/205_ch5_gaara_down_event.png)""")

io.open(p, 'w', encoding='utf-8').write(s)
print('readme ch45 ok')
