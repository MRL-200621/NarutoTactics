# -*- coding: utf-8 -*-
"""同步 2026-12-24 木叶崩溃分篇（第五章前篇 / 第六章后篇）文档与记忆。"""
import io

R = 'D:/NarutoTactics/'
MEM = 'C:/Users/98036/.zcode/cli/memories/projects/draft-9cba1bb3-ff54-4f7a-b6ae-a95785e34ed5-b38a83140dab8e50/memory/'

readme_append = '''

---

## 附：2026-12-24 木叶崩溃分篇（第五章「木叶崩溃 · 前篇」 + 第六章「木叶崩溃 · 后篇」）

- **章节编号**：保留第四章「正式赛」，新增 **id5 第五章「木叶崩溃 · 前篇」**（森林追击），原屋顶决战章改为 **id6 第六章「木叶崩溃 · 后篇」**（内部脚本/对白 id 仍沿用 `ch5_rooftop` / `ch5_*`）。`main.js loadSave` 存档 `version:2` 迁移：旧版 `cleared` 含 5 → 改为 6 并解锁 6；`cleared` 含 4 解锁 5；`drawSelect` 6 章起采用 3×2 卡片网格（381×264，`cols=3`），`drawMiniMap` 支持屋顶 12×9 缩略图。
- **第五章数据（`js/data.js`）**：`theme:'death_forest'`，12×9 森林地图（G 草地 / F 林间不可通行）；`heroes:[佐助(2,5), 志乃(4,6)]`（章节卡/模拟展示用，`initStory` 开场先把志乃移出，待脚本 `ch5aShinoJoin` 加入）、`enemies:[勘九郎(8,3), 手鞠(9,5)]`；`skins:{sasuke:'black'}`；`heroSkills.naruto` 继续锁螺旋丸；`intro:'ch5a_pre'`、`outro:'ch5a_after'`、`preBg:'scene_konoha_crush'`、`postBg:'scene_rooftop_duel'`、`script:'ch5a_forest'`；`ch4_after` 末句改为「下一章『木叶崩溃 · 前篇』」，`ch5_pre` 去掉重复的「好久不见」。
- **新对白 `ch5a_*`**：`ch5a_pre`（14 句：会场骚乱→卡卡西让鸣人/小樱支援佐助→森林追上勘九郎/手鞠）、`ch5a_shino`（6 句：志乃在佐助身上放雌虫追踪，原定对手就是勘九郎）、`ch5a_after_fight1`（10 句：勘九郎断后、志乃「十分钟之后去支援你」、佐助「十分钟？到那时我早就结束战斗了」）、`ch5a_pakkun`（7 句：帕克闻到「不像人类」的危险气味、鸣人担忧）、`ch5a_fight2_pre`（10 句：半尾兽化我爱罗苏醒、砂浪掀飞手鞠）、`ch5a_rescue`（9 句：第七班赶到、小樱治疗恢复满状态）、`ch5a_gaara_seal`（4 句：假寐之术）、`ch5a_gaara_wake`（9 句：鸣人一拳揍醒+原著向嘴遁）、`ch5a_after`（5 句：我爱罗被感化→镜头转屋顶→大蛇丸「好久不见，猿飞老师……」）。
- **砂分身 `UNIT_DEFS.gaara_sand_clone`**：hp180 / atk26 / def11 / move4 / crit10 / chakra40·80，技能 `gaara_basic`（砂之袭）+ `gaara_shuriken`（砂之手里剑），立绘复用 `gaara_beast_*` 动作条、`scale:2.0`、`portrait:'gaara'`、color `#d9b06a`；**不设 `isClone`**（不会被一击秒杀）；脚本 `storyCh5aSandClones` 生成 2 个（分列本体左右 `(6,5)` / `(10,5)`），`isSandClone=true`，`name:'砂分身·甲/乙'`，`maxHp=hp=Math.round(gaara.maxHp*0.75)=180`；出场 `fx_smoke`（`tint:'#d8b06a'`）+ `fx_sand_burst` + `synth_clone2` + 震屏。`drawUnit` 对 `isSandClone` 传入 tint `'#d8b06a'`、沙色选中环与「砂分身」标签/右侧面板 chip。
- **剧情脚本 `ch5a_forest`（`js/battle.js`）**：阶段 `fight1 → transition1 → fight2 → transition2 → fight3 → epilogue → done`：
  - `nextCh5aEvent`：fight1 未入队→`ch5aShinoJoin`；敌方存活（**排除傀儡 `!u.isPuppet`**，与 `Core.checkOver` 同口径）为 0→`ch5aFight1Clear`；fight2 佐助倒下→`ch5aSasukeFall`；fight3 未召分身→`ch5aSandClones`；我爱罗 hp≤1 且其余敌人（不含剧情 NPC/傀儡）为 0→`ch5aGaaraDown`。
  - 保护：`ch5aGuardDamage` 在 fight2/fight3 把对 `gaara_beast` 的伤害压到 `hp-1`（至少留 1 血）；`ch5aKeepGaaraAlive` 在 `checkAndFinish` 中复活被持续伤害打死的我爱罗并清除 burn/poison。
  - `checkAndFinish`：transition/epilogue/done 不判；fight1 胜→排剧情、负→正常失败面板；fight2 负→排剧情（**剧情必败，不弹失败**）、不生胜；fight3 负→正常失败、胜由 `ch5aGaaraDown` 收尾。
  - 演出：`storyCh5aShinoJoin` 烟雾入场+`ch5a_shino`；`storyCh5aFight1Clear` 扶起双方→`ch5a_after_fight1`→佐助/手鞠白烟瞬身退场（`fx_smoke`+`synth_clone`）→切 `scene_death_forest` 播 `ch5a_pakkun`→`storyCh5aStartFight2`；`storyCh5aStartFight2` 清场置佐助(3,5)/手鞠(6,5,剧情NPC)/我爱罗半尾兽化(8,5)，`ch5a_fight2_pre` 后砂浪+`fx_sand_burst`+沙色烟+震屏打飞手鞠；`storyCh5aSasukeFall` 播 `ch5a_rescue`（森林背景）；`storyCh5aStartFight3` 清场置鸣人(3,4)/小樱(2,6)/佐助(4,5) 满血满蓝（小樱治疗日志）+我爱罗(8,5)，横幅「第七班 · 集结！」；`storyCh5aSandClones` 召 2 砂分身；`storyCh5aGaaraDown` 播 `ch5a_gaara_seal`→鸣人烟雾瞬移到我爱罗邻格→`fx_slam`+震屏+`synth_crit`+浮字「砰!!」→播 `ch5a_gaara_wake`→我爱罗 hp=1+沙色烟→`state.over='win'`。
- **素材与动画演出**：帕克立绘 `assets/img/portraits/pakkun.png` 480×480 + 头像 `assets/img/avatars/pakkun.png` 160×160（`work/build_ch5a_pakkun_assets.py`，源 `C:/Users/98036/Downloads/IMG_1972.png`）；`assets.js` PORTRAITS/AVATARS 注册 `'pakkun'`，`CAST.pakkun`；资源总数 **463**（单文件 59.28 MB / 62,154,390 字节）。
- **其他修正**：`battle.js` 右侧任务面板章节标题与阶段名过长时重叠 → 按宽度判断放不下则把阶段名换到下一行；砂分身出场位从 `(7,5)/(9,5)` 调整为 `(6,5)/(10,5)` 避免 3 个 2× 大立绘挤在一起。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（新增 `runCh5aTests`：6 章结构/前篇数据/砂分身 180 血且可普攻与砂手里剑/帕克素材/9 段 `ch5a_*` 对白关键台词/脚本与保护/存档 v2 与 3×2 布局；`runCh5Tests` 适配 id6 后篇；Ch5a 60 场 AI 模拟 10/60 胜、Ch6 58/60）。无头 Edge 实测完整流程：6 章 3×2 选择页 → 前篇章前剧情（会场→森林）→ 战斗 1 志乃自动登场对话 → 清场断后/十分钟/帕克（bg `scene_death_forest`）→ 战斗 2 手鞠被打飞 → 佐助倒下不判负 → 小樱治疗满血 → 战斗 3 三主角满血 + 我爱罗 + 2 砂分身（hp180、技能、tint）→ 假寐之术 → 鸣人瞬移一拳「砰!!」→ 揍醒嘴遁 → 胜利面板 → 继续 → 章后对白（大蛇丸「好久不见，猿飞老师……」屋顶场景）→ 自动进入第六章章前 → 屋顶战斗（三代 200 VS 大蛇丸 235），`Game._lastError=null`；单文件 `deploy/index.html`（file://）463 资源 data URI 正常加载并进入前篇战斗。**线上尚未重新发布**。截图 `screenshots/603~617`。
'''

s = io.open(R + 'README.md', encoding='utf-8').read()
if '木叶崩溃分篇（第五章「木叶崩溃 · 前篇」' not in s:
    io.open(R + 'README.md', 'w', encoding='utf-8').write(s.rstrip() + readme_append)

handoff = '''
- 2026-12-24 **木叶崩溃分篇：新增第五章「木叶崩溃 · 前篇」+ 原屋顶章改为第六章「木叶崩溃 · 后篇」**：① `js/data.js`：新增 `UNIT_DEFS.gaara_sand_clone`（hp180/atk26/def11/move4，`gaara_basic`+`gaara_shuriken`，`gaara_beast_*` 动作条，scale2，不设 isClone）；id5 改为前篇（death_forest 12×9 森林，heroes sasuke+shino、enemies kankuro+temari、skins sasuke black、naruto heroSkills 锁奥义、intro/outro `ch5a_pre/ch5a_after`、preBg scene_konoha_crush/postBg scene_rooftop_duel、script `ch5a_forest`）；原屋顶章 id 改 6「第六章 · 木叶崩溃 · 后篇」（脚本仍 `ch5_rooftop`）；新增 `CAST.pakkun` 与 9 段 `DIALOGUES.ch5a_*`（pre/shino/after_fight1/pakkun/fight2_pre/rescue/gaara_seal/gaara_wake/after）；`ch4_after` 末句指向前篇、`ch5_pre` 去重「好久不见」。② `js/battle.js`：`initStory` 新 ch5a 分支（先移出志乃）；`nextStoryEvent` 分发 `nextCh5aEvent`（fight1 敌存活排除 `isPuppet`，fight2 佐助倒下，fight3 召分身/我爱罗≤1血且无其他敌人）；`ch5aGuardDamage`（fight2/3 我爱罗至少留 1 血）+ `ch5aKeepGaaraAlive`；`checkAndFinish` ch5a 分支（fight1 正常胜负/胜排剧情，fight2 剧情必败排剧情不判负，fight3 负判负/胜交 `ch5aGaaraDown`）；`runStory` 分发；`storyCh5aShinoJoin`/`storyCh5aFight1Clear`（断后对话→瞬身白烟→森林背景帕克对话）/`storyCh5aStartFight2`（手鞠剧情NPC被砂浪打飞）/`storyCh5aSasukeFall`（营救对话森林背景）/`storyCh5aStartFight3`（三人满血满蓝+横幅）/`storyCh5aSandClones`（2 个砂分身 x6/x10，hp=round(max*0.75)=180，isSandClone、tint `#d8b06a`、fx_smoke tint+fx_sand_burst）/`storyCh5aGaaraDown`（假寐之术→鸣人烟雾瞬移+fx_slam+浮字砰!!→揍醒嘴遁→hp1→over win）；`drawUnit` 砂分身 tint/沙色环/标签、右面板 chip；右面板章节标题与阶段名过长时换行避免重叠。③ `js/main.js`：存档 `version:2` 迁移（旧 cleared 5→6 并解锁 6；cleared 含 4 解锁 5）；`drawSelect` 6 章起 3×2 卡片布局；`drawMiniMap` 屋顶 12×9。④ 素材：`work/build_ch5a_pakkun_assets.py` 由用户 `IMG_1972.png` 生成 `assets/img/portraits/pakkun.png`(480)+`avatars/pakkun.png`(160)；`assets.js` 注册 pakkun。⑤ 测试：`tools/test_core.js` 新增 `runCh5aTests` 并适配 6 章/后篇 id6（`runCh1StoryTests`、`runCh5Tests`），全过；Ch5a 60 场模拟 10/60 胜、Ch6 58/60；无头 Edge 全流程（选择页 3×2→前篇三场战斗/对白/AI 砂分身 180 血/假寐/一拳/胜利/章后大蛇丸→后篇章前→屋顶战三代 vs 大蛇丸）`Game._lastError=null`；单文件重建 463 资源 59.28MB（62,154,390 字节）并复制 `deploy/index.html`，file:// 验证加载与进入前篇战斗；截图 `screenshots/603~617`；测试端口 8123/9231 已清理。**线上尚未重新发布**。
'''

s = io.open(R + 'AGENT_HANDOFF.md', encoding='utf-8').read()
if '木叶崩溃分篇：新增第五章' not in s:
    io.open(R + 'AGENT_HANDOFF.md', 'w', encoding='utf-8').write(s.rstrip() + '\n' + handoff)

plan_note = '''
> **2026-12-24 分篇补充**：新增 **第五章「木叶崩溃 · 前篇」**（id5，森林追击三场脚本战：佐助&志乃 vs 勘九郎&手鞠 → 佐助 vs 半尾兽化我爱罗（剧情必败）→ 第七班 vs 我爱罗+2 砂分身），原屋顶决战改为 **第六章「木叶崩溃 · 后篇」**（id6，脚本 id 仍 `ch5_rooftop`）。旧存档 version 2 迁移：旧 cleared 含 5 → 改 6 并解锁 6。规划中「第七章 木叶崩溃」的屋顶部分对应现在的第六章后篇，其余瓦砾/火场/结界柱自由战仍未制作。
'''
p = R + 'docs/chunin_exam_plan.md'
s = io.open(p, encoding='utf-8').read()
if '2026-12-24 分篇补充' not in s:
    io.open(p, 'w', encoding='utf-8').write(s.rstrip() + '\n' + plan_note)

mem_add = '''

## 2026-12-24 木叶崩溃分篇（第五章 前篇 森林追击 / 第六章 后篇 屋顶决战）
- 编号：保留第四章正式赛，新增 id5 第五章「木叶崩溃 · 前篇」，原屋顶章改为 id6 第六章「木叶崩溃 · 后篇」（内部脚本/对白 id 仍 ch5_rooftop / ch5_*）。存档 version 2 迁移：旧 cleared 含5→6并解锁6，cleared含4解锁5；章节选择 nCh>=5 改 3×2 卡片网格。
- 前篇数据：death_forest 12×9 G/F 森林；heroes 佐助+志乃（initStory 先移出志乃，脚本 ch5aShinoJoin 加入），enemies 勘九郎+手鞠；skins sasuke black；naruto heroSkills 锁螺旋丸；intro/outro ch5a_pre/ch5a_after，preBg scene_konoha_crush，postBg scene_rooftop_duel，script ch5a_forest。对白 9 段：ch5a_pre(14)/shino(6)/after_fight1(10)/pakkun(7)/fight2_pre(10)/rescue(9)/gaara_seal(4)/gaara_wake(9)/after(5，大蛇丸「好久不见，猿飞老师……」)；ch4_after 指向前篇；ch5_pre 去掉重复好久不见。CAST.pakkun + portraits/avatars pakkun（480/160，来自用户 IMG_1972.png）；资源 463。
- 砂分身 UNIT_DEFS.gaara_sand_clone：hp180 atk26 def11 move4，gaara_basic + gaara_shuriken，gaara_beast_* 动作条 scale2，不设 isClone（非一击秒）；故事 fight3 生成 2 个于 (6,5)/(10,5)，hp=round(gaara.maxHp*0.75)=180，isSandClone，tint #d8b06a，fx_smoke tint + fx_sand_burst + synth_clone2。
- ch5a_forest 脚本（battle.js）：fight1（志乃加入→击破勘九郎手鞠，敌存活统计排除 isPuppet）→transition1（断后/十分钟对话→瞬身白烟→森林背景帕克对话）→fight2（手鞠剧情NPC被砂浪打飞；佐助倒下剧情必败→营救对话 bg scene_death_forest）→fight3（鸣人/小樱/佐助满血满蓝+横幅，砂分身 x6/x10）→epilogue（假寐之术对话→鸣人瞬移邻格 fx_slam+浮字砰!!→揍醒嘴遁→我爱罗hp=1→over win）→done。ch5aGuardDamage 在 fight2/3 把我爱罗伤害压至 hp-1；ch5aKeepGaaraAlive 复活并清 burn/poison；checkAndFinish：fight1 正常胜负（胜排剧情），fight2 只排剧情不判负，fight3 负判负/胜由 ch5aGaaraDown 收尾。drawUnit 砂分身 tint/沙色环/标签/右面板 chip；右面板章节标题+阶段名过长换行。
- 验证：test_core 全过（runCh5aTests 新增、runCh5Tests 适配 id6、runCh1StoryTests 6章；Ch5a 模拟 10/60、Ch6 58/60）；无头 Edge 全流程（3×2 选择→前篇章前→三场战斗/对话→砂分身 180 血 tint→假寐→一拳→胜利→章后大蛇丸屋顶→第六章章前→屋顶战），_lastError=null；单文件 463 资源 59.28MB（62,154,390 bytes）→ deploy/index.html；file:// 单文件验证通过；截图 603~617；端口 8123/9231 已清理。线上未重发。
'''

mp = MEM + 'naruto-tactics-game.md'
m = io.open(mp, encoding='utf-8').read()
if '木叶崩溃分篇（第五章 前篇' not in m:
    io.open(mp, 'w', encoding='utf-8').write(m.rstrip() + '\n' + mem_add)
    print('memory updated')

p = MEM + 'MEMORY.md'
s = io.open(p, encoding='utf-8').read()
a = '截图593~602，deploy已同步线上未重发）'
b = '截图593~602，deploy已同步线上未重发）；2026-12-24 木叶崩溃分篇：新增第五章前篇(id5 森林追击三场脚本战/志乃雌虫/帕克/砂分身x2各180血/假寐+鸣人一拳/大蛇丸屋顶收尾)，原屋顶章改第六章后篇(id6，脚本id仍ch5_*)，存档v2迁移、章节选择3×2、右侧任务标题/阶段名过长换行，单文件463资源59.28MB，截图603~617，deploy已同步线上未重发）'
if '木叶崩溃分篇：新增第五章前篇' not in s:
    assert a in s, 'MEMORY anchor missing'
    s = s.replace(a, b, 1)
    io.open(p, 'w', encoding='utf-8').write(s)
    print('MEMORY updated')
print('docs updated')
