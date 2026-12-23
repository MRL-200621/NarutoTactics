# -*- coding: utf-8 -*-
import io

p = 'D:/NarutoTactics/README.md'
s = io.open(p, encoding='utf-8').read()


def rep(old, new):
    global s
    assert old in s, 'NOT FOUND: ' + old[:100]
    s = s.replace(old, new, 1)


# 1) top bullet: Gaara bullet after Kankuro/Karasu block (before 多段攻击通用规则)
rep("- **多段攻击通用规则（Core）**：",
    """- **砂隐：我爱罗（常态 / 尾兽化，新角色 2026-12-18；练习模式「砂隐」页签可亲自操作）**：用户提供 `我爱罗/我爱罗常态.png`、`我爱罗/我爱罗尾兽化.png`（绿幕动作合成表 + 奥义立绘）、`我爱罗/IMG_1741.png`（个人立绘）与 `我爱罗/奥义特效.gif`；按角色制作工作流导入动作条并实现：
  - **常态 我爱罗（`gaara`，生命 190 / 攻击 28 / 防御 13 / 移动 4 / 暴击 10 / 查克拉 34·92 / 回复 12）**：被动「**砂之盾**」——每回合开始凝聚 18 点护盾（上限 40，被动护盾不随时间衰减）；护盾被击破的当回合不再恢复；护盾累计被击破 3 次后进入「**暴走**」：攻击 +15%（`atkMul` 1.15）、每回合护盾恢复提升至 24，并每回合承受 4 点反噬伤害。
  - **尾兽化 我爱罗（`gaara_beast`，生命 240 / 攻击 30 / 防御 14 / 暴击 12 / 查克拉 36·96，常驻攻击 +25% `atkMul 1.25`）**：技能组与常态完全相同但数值更强；被动「**守鹤之盾**」——每回合开始凝聚 30 点护盾（上限 60，护盾击破后下回合照常恢复），每回合承受 5 点守鹤之力反噬。
  - **普攻「砂之袭」**：射程 1-2，100% 伤害，不消耗查克拉；**攻击时自身不突进移动**（`noLunge:true`）；使用动作条 `gaara_attack`。
  - **一技能「砂缚柩」**（`type:'sandCoffin'`，消耗 16 / 冷却 3 / 射程 1-3）：我方结印（`gaara_cast`），目标脚下沙子升起包裹目标（`fx_sand_coffin`）；目标被砂球隐藏并附加「砂缚柩」3 回合：第 1、2 回合（目标回合开始）各受一次 30% 挤压伤害并跳过行动；第 3 回合沙子升空碾碎（`fx_sand_crush`）造成 175% 高额伤害并解除，该回合目标仍无法行动；被包裹期间不可重复指定。
  - **二技能「砂之手里剑」**（`special:'gaaraShuriken'`，消耗 12 / 冷却 2 / 射程 1-3）：结印后召唤 3 枚沙色旋转四刃手里剑依次掷向目标（`shot.proc:'sand_shuriken'` 带沙粒拖尾），3 段伤害合计 110%、无视 20% 防御，每段独立判定暴击/闪避与「第N击」日志。
  - **三技能「守鹤之盾」**（`target:'wall'` + `special:'shukakuShield'`，消耗 16 / 冷却 3 / 射程 1-3）：结印后在指定位置升起守鹤之盾，**占据上下相邻两格**（点击格优先作下半格，上方不可用时自动改用下方格；需两格均为可通行空格）；由 `fx_shukaku_shield_a`（上半）+ `fx_shukaku_shield_b`（下半）拼成完整守鹤沙像，两格共用 78 点生命（任一半受击同步扣血，血量归零两格一起崩碎并播放 `fx_sand_burst`）；作为墙体阻挡双方移动与直线攻击（同土流壁，必须先击破才能攻击后方目标，攻击墙体本身不受阻挡）。
  - **奥义「奥义·沙暴送葬」**（`special:'sandBurial'`，消耗 32 / 冷却 4 / 射程 1-4，3×3 范围 175% 高伤害）：触发专属奥义特写（常态 `cutin_gaara`，尾兽化 `cutin_gaara_beast`）→ 结印 → 目标位置释放用户单独 GIF 提取的 `fx_sand_burial` 沙暴动画；命中的敌方被沙子覆盖并附加「沙暴掩埋」（`sandBuried`，隐藏贴图、跳过行动），同时生成 `state.sandZones` 沙地残留 1 回合（3×3 格逐格铺 `fx_sand_tile` 并显示「沙暴 1」标签）：**沙地存在期间所有人无法移动到被沙覆盖的格子**（`Core.isSandAt` 在 `computeMoveRange` 中阻止进入）；回合结束沙地倒计时归零时沙地以 520ms 渐变消失，渐隐结束后才解除掩埋状态并显示「现身!」，被掩埋的敌人重新出现在战场。
- **头像策略更新（2026-12-18）**：以后头像不再使用单独图片，改为**从立绘图片截取头部**生成：手鞠（`手鞠/立绘.png`）、勘九郎（`勘九郎/立绘.png` 黑底抠除）、日向宁次（`宁次/立绘i.png`，同时用该独立立绘更新 480 立绘）、我爱罗（`我爱罗/IMG_1741.png`）与我爱罗·尾兽化（尾兽化素材表奥义图）均已换成新头像（`work/build_gaara_assets.py` 的 `save_avatar_art` 使用 LANCZOS 平滑缩放；原有鸣人/佐助/卡卡西/小樱/再不斩/白/大蛇丸头像不变）。
- **多段攻击通用规则（Core）**：""")

# 2) avatar/portrait line
rep("**头像与立绘分工**：鸣人、佐助、卡卡西、小樱、再不斩、白、大蛇丸均使用素材包里各自的「头像」素材",
    "**头像与立绘分工**：鸣人、佐助、卡卡西、小樱、再不斩、白、大蛇丸均使用素材包里各自的「头像」素材（手鞠、勘九郎、宁次、我爱罗两个形态按 2026-12-18 新策略改为从立绘截取头部作头像）")

# 3) practice mode line
rep("「音忍三人组」（萨克 / 多斯 / 金）与「砂隐」（手鞠 / 勘九郎，勘九郎入场自动携带乌鸦傀儡）四个分组，共 18 名角色**全部可亲自操作**",
    "「音忍三人组」（萨克 / 多斯 / 金）与「砂隐」（手鞠 / 勘九郎 / 我爱罗 / 我爱罗·尾兽化，勘九郎入场自动携带乌鸦傀儡）四个分组，共 20 名角色**全部可亲自操作**")

# 4) character skill sections: before 影分身机制
rep("### 影分身机制（鸣人专属）",
    """### 我爱罗（砂遁 · 护盾，砂隐常态）
| 技能 | 消耗 | 冷却 | 效果 |
| --- | --- | --- | --- |
| 砂之袭 | 0 | — | 射程 1-2，100% 伤害；**自身不移动/不突进** |
| 砂缚柩 | 16 | 3 | 射程 1-3：沙子包裹目标并禁锢 3 回合；第 1、2 回合各受 30% 挤压伤害并跳过行动，第 3 回合升空碾碎造成 175% 伤害后解除（该回合仍跳过）；目标被砂球覆盖隐藏 |
| 砂之手里剑 | 12 | 2 | 射程 1-3：结印掷出 3 枚砂手里剑，3 段合计 110%，无视 20% 防御 |
| 守鹤之盾 | 16 | 3 | 射程 1-3：指定位置生成占据上下两格的守鹤之盾（生命 78，两格共享血量，阻挡移动与直线攻击，可被攻击破坏） |
| 奥义·沙暴送葬 | 32 | 4 | 【奥义】射程 1-4，3×3 范围 175% 伤害；命中敌人被沙暴掩埋（隐藏并跳过行动），沙地残留 1 回合：所有人无法进入沙地格，1 回合后沙子渐变消失、被掩埋敌人重新现身；专属特写 `cutin_gaara` |

- **被动「砂之盾」**：每回合开始获得 18 点护盾（上限 40，不随回合衰减）；护盾被击破的当回合不再凝聚；累计击破 3 次后进入「暴走」：攻击 +15%、每回合护盾恢复变为 24，并每回合开始时承受 4 点反噬（无视护盾直接扣血）。

### 我爱罗·尾兽化（砂遁 · 暴走，砂隐尾兽形态）
| 技能 | 消耗 | 冷却 | 效果 |
| --- | --- | --- | --- |
| 砂之袭 / 砂缚柩 / 砂之手里剑 / 守鹤之盾 / 奥义·沙暴送葬 | 同常态 | 同常态 | 技能组与常态完全一致；生命 240 / 攻击 30 / 防御 14 / 暴击 12 且常驻攻击 +25%，伤害更高 |

- **被动「守鹤之盾」**：每回合开始获得 30 点护盾（上限 60，击破后下回合照常恢复），每回合开始承受 5 点反噬；奥义特写使用 `cutin_gaara_beast`。

### 影分身机制（鸣人专属）""")

# 5) actions table rows after Karasu row
rep("| 乌鸦傀儡（勘九郎自动召唤） | 待机（STANCE 6 帧） | 跑（RUN 5 帧） | 爪击（Attack 4 帧） | 毒针 → Skill 吐针（8 帧）+ 千本弹道；奥义·鸦羽乱舞 → AOYI 12 帧（4 帧跃起准备 + 8 帧旋转钻击） | 受击沿用待机动作（素材表无 DAMAGE 行） |",
    """| 乌鸦傀儡（勘九郎自动召唤） | 待机（STANCE 6 帧） | 跑（RUN 5 帧） | 爪击（Attack 4 帧） | 毒针 → Skill 吐针（8 帧）+ 千本弹道；奥义·鸦羽乱舞 → AOYI 12 帧（4 帧跃起准备 + 8 帧旋转钻击） | 受击沿用待机动作（素材表无 DAMAGE 行） |
| 我爱罗（砂隐常态） | 待机（STANCE 4 帧） | 跑（RUN 6 帧） | 砂之袭（Attack 8 帧，含沙弧特效，不突进） | 砂缚柩 / 砂之手里剑 / 守鹤之盾 / 奥义·沙暴送葬 → Skill 结印动作（3 帧）+ 对应沙系特效 | 受击（DAMAGE 2 帧） |
| 我爱罗·尾兽化（砂隐） | 待机（STANCE 4 帧） | 跑（RUN 3 帧） | 砂之袭（Attack 7 帧角色本体帧） | 同常态（Skit 结印 1 帧保持）+ 对应沙系特效 | 受击（DAMAGE 1 帧） |""")

# 6) FX table rows after fx_wind_burst row
rep("| `fx_wind_burst` | **Jeff-FX-forge 自定义模块 `wind_burst` 生成**（`tools/fx_jobs/wind_field/`：146×96，16 帧 528ms，双层扩张椭圆风环 + 16 道放射风刃 + 环绕气流 + 中心闪光，一次播完淡出） | 手鞠 风遁·大镰鼬（大龙卷风生成后的爆炸散开） |",
    """| `fx_wind_burst` | **Jeff-FX-forge 自定义模块 `wind_burst` 生成**（`tools/fx_jobs/wind_field/`：146×96，16 帧 528ms，双层扩张椭圆风环 + 16 道放射风刃 + 环绕气流 + 中心闪光，一次播完淡出） | 手鞠 风遁·大镰鼬（大龙卷风生成后的爆炸散开） |
| `fx_sand_coffin` | 素材表提取（`我爱罗常态.png` Skill Effect 行）：102×91，10 帧 850ms，沙子从地面升起卷成沙球包裹目标 | 我爱罗 砂缚柩 施放时特效 + 禁锢期间覆盖目标的最后一帧 |
| `fx_sand_crush` | 素材表提取（Skill Effect2 行）：163×187，9 帧 790ms（3 帧沙球升空 + 6 帧碎裂沙爆） | 我爱罗 砂缚柩 第 3 回合升空碾碎 |
| `fx_sand_burst` | 素材表提取（Skill Effect2 碎裂段）：163×187，5 帧 365ms | 守鹤之盾被击碎 |
| `fx_sand_shield` | 素材表提取（Skill2 Effect 行）：148×112，8 帧 620ms，沙流凝聚生长 | 我爱罗 守鹤之盾生成 |
| `fx_shukaku_shield_a` / `fx_shukaku_shield_b` | 素材表 Skill2 Effect 最终大帧 162×121 上下切分（上半 162×64 / 下半 162×57），绿幕抠底，共享锚点 `anchor:[81,57]` 使两半在上下格无缝拼成完整守鹤沙像 | 我爱罗 守鹤之盾 上半格 / 下半格 |
| `fx_sand_burial` | 用户单独 `我爱罗/奥义特效.gif` 拆帧：518×285，20 帧 1310ms，透明底沙暴铺开掩埋 | 我爱罗 奥义·沙暴送葬 |
| `fx_sand_tile` | **Jeff-FX-forge 自定义模块 `sand_tile` 生成**（`tools/fx_jobs/sand_tile/`：64×64，8 帧循环 1000ms，沙地波纹，3×3 无缝平铺） | 我爱罗 奥义·沙暴送葬 残留沙地（逐格铺满 3×3，到期整体渐变消失） |""")

# 7) gallery after 119
rep("![紫色中毒状态标与紫色「中毒」飘字](screenshots/119_poison_purple_status.png)",
    """![紫色中毒状态标与紫色「中毒」飘字](screenshots/119_poison_purple_status.png)
![练习模式·砂隐页签：手鞠 / 勘九郎 / 我爱罗 / 我爱罗·尾兽化（四人新头像均截自立绘头部）](screenshots/120_sand_select_gaara.png)
![我爱罗常态（练习场，朝右面向木桩）](screenshots/121_gaara_idle_facing_right.png)
![我爱罗·砂之袭：射程 2 格且自身不突进移动](screenshots/122_gaara_basic_no_lunge.png)
![我爱罗·砂缚柩：结印后沙子从目标脚下升起缠绕](screenshots/123_gaara_coffin_wrap.png)
![我爱罗·砂缚柩：目标被沙球包裹隐藏，显示砂缚状态](screenshots/124_gaara_coffin_bound.png)
![我爱罗·砂缚柩：第 3 回合沙子升空碾碎目标（fx_sand_crush）](screenshots/125_gaara_coffin_crush.png)
![我爱罗·砂之手里剑：砂色旋转手里剑飞向目标（3 段伤害）](screenshots/126_gaara_shuriken_flying.png)
![我爱罗·守鹤之盾：占据上下两格拼成完整守鹤沙像（共享生命 78）](screenshots/128_gaara_shukaku_shield.png)
![守鹤之盾被攻击：上下两格同步扣血（两格共享血量）](screenshots/129_gaara_shield_hit.png)
![守鹤之盾被击碎：两格同时崩解并恢复通行](screenshots/130_gaara_shukaku_shield_broken.png)
![我爱罗·奥义·沙暴送葬：专属奥义特写](screenshots/131_gaara_ult_cutin.png)
![我爱罗·奥义·沙暴送葬：目标位置释放沙暴特效（fx_sand_burial）](screenshots/132_gaara_ult_burial_fx.png)
![沙暴送葬后：3×3 沙地覆盖（「沙暴 1」），命中目标被掩埋隐藏](screenshots/133_gaara_sand_zone_buried.png)
![沙子渐变消失中：被掩埋目标仍隐藏于沙下，尚未现身](screenshots/134_gaara_sand_fade.png)
![一回合后沙子消失：被掩埋目标重新现身，沙地恢复通行](screenshots/135_gaara_sand_gone_revealed.png)
![我爱罗被动·砂之盾：回合开始凝聚护盾（状态栏显示护盾与数量）](screenshots/136_gaara_passive_shield.png)
![我爱罗被动·暴走：护盾累计破碎 3 次后攻击 +15% / 护盾恢复 24 / 每回合反噬 4](screenshots/137_gaara_rage_state.png)
![我爱罗·尾兽化（练习场）](screenshots/138_gaara_beast_idle.png)
![我爱罗·尾兽化被动守鹤之盾：每回合护盾 +30（上限 60）并承受 5 点反噬](screenshots/139_gaara_beast_shield.png)
![我爱罗·尾兽化 奥义·沙暴送葬：尾兽化专属奥义特写](screenshots/140_gaara_beast_ult_cutin.png)
![日向宁次：独立立绘截取头部的新头像（我方忍者选人页）](screenshots/141_heroes_avatars_neji.png)
![我爱罗·尾兽化 奥义·沙暴送葬：沙暴特效](screenshots/142_gaara_beast_ult_fx.png)
![我爱罗·尾兽化 砂缚柩：沙球包裹目标](screenshots/143_gaara_beast_coffin.png)
![我爱罗·尾兽化 守鹤之盾：上下两格沙像](screenshots/144_gaara_beast_shield.png)""")

# 8) source table row after sand source row (append)
anchor = "横条复制到 `assets/img/fx/`；接入后游戏资源总数 243 |"
assert anchor in s
gaara_row = """横条复制到 `assets/img/fx/`；接入后游戏资源总数 243 |
| 我爱罗素材：`我爱罗/我爱罗常态.png`（996×2000 绿幕：奥义立绘 419,4,679,164 + STANCE 4 / RUN 6 / DAMAGE 2 / Attack 8 / Skill 姿势 3 + Skill Effect 10 帧 / Skill Effect2 9 帧 / Skill2 Effect 8 帧 + 守鹤之盾成品 162×121）；`我爱罗/我爱罗尾兽化.png`（1410×2000 绿幕：奥义立绘 748,15,988,95 + STANCE 4 / RUN 3 / DAMAGE 1 / Skill 姿势 1 / Attack 7 个角色本体帧 + 独立沙效帧跳过）；`我爱罗/IMG_1741.png`（461×615 个人立绘）；`我爱罗/奥义特效.gif`（518×285，20 帧 1310ms）；以及立绘头像更新：`手鞠/立绘.png`、`勘九郎/立绘.png`（黑底）、`宁次/立绘i.png` | 用户提供的 `D:\\BaiduNetdiskDownload\\忍界战旗素材\\我爱罗\\`、`手鞠\\`、`勘九郎\\`、`宁次\\`；`work/build_gaara_assets.py` 按角色制作工作流（自定义 bbox → `render_previews` → `auto_align` 自动对齐 → 立绘/头像/奥义图处理）生成 10 条动作条（无常态 7 帧 230×78、尾兽化 4 帧 80×67 等原像素不缩放）；`work/build_gaara_fx.py` 从两张绿幕表按区域抠出 6 套沙系特效 + 把守鹤之盾成品帧上下切分为两半（`fx_shukaku_shield_a/b`），`tools/fx_jobs/sand_tile/` 用 Jeff-FX-forge 生成 `fx_sand_tile`；美术头像改为从立绘截取头部（`save_avatar_art` LANCZOS）：手鞠 (150,55,600,470)、勘九郎 (350,0,710,370)、宁次 (120,25,330,275)、我爱罗 (122,70,328,305)、尾兽化取奥义图头部；宁次立绘同步更新为 `立绘i.png` 480×480；奥义特写 `cutin_gaara`（常态奥义图×2）与 `cutin_gaara_beast`（尾兽化奥义图×3）；资源总数 267 |"""
s = s.replace(anchor, gaara_row, 1)

# 9) tests paragraph update
old_tests = "黑蚁 3 回合禁锢/不可重复禁锢/木桩可被禁锢；AI `aiPlan` 不报错）"
assert old_tests in s
new_tests = old_tests + "、**我爱罗测试**（常态/尾兽化数据与技能绑定；普攻射程 1-2 不突进；常态被动护盾 18/上限 40/不衰减/击破当回合不恢复/累计 3 次暴走攻击 +15% 与护盾恢复 24、每回合反噬 4；尾兽化护盾 30/上限 60/常驻攻击 +25%/每回合反噬 5 且无暴走；砂缚柩 3 回合禁锢、2 次挤压 + 第 3 回合碾碎高伤并解除、不可重复指定、碾碎可击杀、木桩不扣血；砂之手里剑 3 段合计 110% 与 20% 破防；守鹤之盾上下两格共享生命 78、阻挡移动与直线攻击、可被攻击、占格时不可布置、顶部边界回退；奥义沙暴送葬 3×3 伤害、沙地 1 回合内阻止所有人进入、命中敌人被掩埋并在沙地到期后现身、木桩同样可被掩埋；两形态 AI `aiPlan` 不报错）"
s = s.replace(old_tests, new_tests, 1)

# 10) resource count in top description? search 243 occurrences and update only generic totals if any
s = s.replace('资源总数 267', '资源总数 267')

io.open(p, 'w', encoding='utf-8').write(s)
print('readme gaara ok')
