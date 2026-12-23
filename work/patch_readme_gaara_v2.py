# -*- coding: utf-8 -*-
import io
p = 'D:/NarutoTactics/README.md'
s = io.open(p, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    assert old in s, 'NOT FOUND: ' + old[:110]
    s = s.replace(old, new, count)

# 1) Gaara bullet: new GIF sync + shield/ult enlargement
rep("  - **三技能「守鹤之盾」**（`target:'wall'` + `special:'shukakuShield'`，消耗 16 / 冷却 3 / 射程 1-3）：结印后在指定位置升起守鹤之盾，**占据上下相邻两格**（点击格优先作下半格，上方不可用时自动改用下方格；需两格均为可通行空格）；由 `fx_shukaku_shield_a`（上半）+ `fx_shukaku_shield_b`（下半）拼成完整守鹤沙像，两格共用 78 点生命（任一半受击同步扣血，血量归零两格一起崩碎并播放 `fx_sand_burst`）；作为墙体阻挡双方移动与直线攻击（同土流壁，必须先击破才能攻击后方目标，攻击墙体本身不受阻挡）。",
    "  - **三技能「守鹤之盾」**（`target:'wall'` + `special:'shukakuShield'`，消耗 16 / 冷却 3 / 射程 1-3）：结印后在指定位置升起守鹤之盾，**占据上下相邻两格**（点击格优先作下半格，上方不可用时自动改用下方格；需两格均为可通行空格）；由 `fx_shukaku_shield_a`（上半 324×128）+ `fx_shukaku_shield_b`（下半 324×114）拼成完整守鹤沙像（v2 整体 2× 最近邻放大：总高 242px ≈ 两个角色高，角色像素密度与人物一致；仍只占上下两格，选择/瞄准时悬停预览同步显示两半），两格共用 78 点生命（任一半受击同步扣血，血量归零两格一起崩碎并播放 `fx_sand_burst`）；作为墙体阻挡双方移动与直线攻击（同土流壁，必须先击破才能攻击后方目标，攻击墙体本身不受阻挡）。")
rep("  - **奥义「奥义·沙暴送葬」**（`special:'sandBurial'`，消耗 32 / 冷却 4 / 射程 1-4，3×3 范围 175% 高伤害）：触发专属奥义特写（常态 `cutin_gaara`，尾兽化 `cutin_gaara_beast`）→ 结印 → 目标位置释放用户单独 GIF 提取的 `fx_sand_burial` 沙暴动画；命中的敌方被沙子覆盖并附加「沙暴掩埋」（`sandBuried`，隐藏贴图、跳过行动），同时生成 `state.sandZones` 沙地残留 1 回合（3×3 格逐格铺 `fx_sand_tile` 并显示「沙暴 1」标签）",
    "  - **奥义「奥义·沙暴送葬」**（`special:'sandBurial'`，消耗 32 / 冷却 4 / 射程 1-4，**5×5 范围（radius 2）** 175% 高伤害）：触发专属奥义特写（常态 `cutin_gaara`，尾兽化 `cutin_gaara_beast`）→ 结印 → 目标位置释放用户单独 GIF 提取的 `fx_sand_burial` 沙暴动画（v2 特效放大至 size 600，底部对齐 5×5 范围最下一行，铺满放大后的范围）；命中的敌方被沙子覆盖并附加「沙暴掩埋」（`sandBuried`，隐藏贴图、跳过行动），同时生成 `state.sandZones` 沙地残留 1 回合（5×5 格逐格铺 `fx_sand_tile` 并显示「沙暴 1」标签）")
rep("  - **普攻「砂之袭」**：射程 1-2，100% 伤害，不消耗查克拉；**攻击时自身不突进移动**（`noLunge:true`）；使用动作条 `gaara_attack`。",
    "  - **普攻「砂之袭」**：射程 1-2，100% 伤害，不消耗查克拉；**攻击时自身不突进移动**（`noLunge:true`）；常态使用 `gaara_attack`（用户手动调整的 `常态普攻.gif`），尾兽化通过 `stripByKey` 使用 `gaara_beast_attack`（用户手动调整的 `尾兽化普攻.gif`）；结印动作同样按形态区分（常态 `gaara_cast`，尾兽化 `gaara_beast_cast`＝`尾兽化结印.png`），尾兽化待机使用 `尾兽化站姿.gif`。")

# 2) skill table rows
rep("| 守鹤之盾 | 16 | 3 | 射程 1-3：指定位置生成占据上下两格的守鹤之盾（生命 78，两格共享血量，阻挡移动与直线攻击，可被攻击破坏） |",
    "| 守鹤之盾 | 16 | 3 | 射程 1-3：指定位置生成占据上下两格的守鹤之盾（生命 78，两格共享血量，阻挡移动与直线攻击，可被攻击破坏；视觉为约两人高的巨型沙像，仍只占两格） |")
rep("| 奥义·沙暴送葬 | 32 | 4 | 【奥义】射程 1-4，3×3 范围 175% 伤害；命中敌人被沙暴掩埋（隐藏并跳过行动），沙地残留 1 回合：所有人无法进入沙地格，1 回合后沙子渐变消失、被掩埋敌人重新现身；专属特写 `cutin_gaara` |",
    "| 奥义·沙暴送葬 | 32 | 4 | 【奥义】射程 1-4，**5×5 范围** 175% 伤害（放大版 `fx_sand_burial`）；命中敌人被沙暴掩埋（隐藏并跳过行动），沙地残留 1 回合：所有人无法进入沙地格，1 回合后沙子渐变消失、被掩埋敌人重新现身；专属特写 `cutin_gaara` |")

# 3) action table rows
rep("| 我爱罗（砂隐常态） | 待机（STANCE 4 帧） | 跑（RUN 6 帧） | 砂之袭（Attack 8 帧，含沙弧特效，不突进） | 砂缚柩 / 砂之手里剑 / 守鹤之盾 / 奥义·沙暴送葬 → Skill 结印动作（3 帧）+ 对应沙系特效 | 受击（DAMAGE 2 帧） |\n| 我爱罗·尾兽化（砂隐） | 待机（STANCE 4 帧） | 跑（RUN 3 帧） | 砂之袭（Attack 7 帧角色本体帧） | 同常态（Skill 结印 1 帧保持）+ 对应沙系特效 | 受击（DAMAGE 1 帧） |",
    "| 我爱罗（砂隐常态） | 待机（STANCE 4 帧） | 跑（RUN 6 帧） | 砂之袭（`常态普攻.gif` 原画布 211×114，8 帧，含沙弧/沙爆，不突进） | 砂缚柩 / 砂之手里剑 / 守鹤之盾 / 奥义·沙暴送葬 → 结印 `gaara_cast`（3 帧）+ 对应沙系特效 | 受击（DAMAGE 2 帧） |\n| 我爱罗·尾兽化（砂隐） | 待机（`尾兽化站姿.gif` 原画布 122×118，4 帧） | 跑（RUN 3 帧） | 砂之袭（`尾兽化普攻.gif` 原画布 189×225，7 帧，含沙弧/沙爆，不突进） | 同常态（`尾兽化结印.png` 原画布 53×73，1 帧保持 600ms）+ 对应沙系特效 | 受击（DAMAGE 1 帧） |")

# 4) FX table rows
rep("| `fx_shukaku_shield_a` / `fx_shukaku_shield_b` | 素材表 Skill2 Effect 最终大帧 162×121 上下切分（上半 162×64 / 下半 162×57），绿幕抠底，共享锚点 `anchor:[81,57]` 使两半在上下格无缝拼成完整守鹤沙像 | 我爱罗 守鹤之盾 上半格 / 下半格 |",
    "| `fx_shukaku_shield_a` / `fx_shukaku_shield_b` | 素材表 Skill2 Effect 最终大帧 162×121 上下切分后整体 **2× NEAREST 放大**为 324×242（上半 324×128 `anchor:[162,121]` / 下半 324×114 `anchor:[162,57]`，`ch=128`）；两半仍以原 64px 拼缝无缝拼成完整守鹤沙像，总高 242px ≈ 两人高（只在上下两格占位） | 我爱罗 守鹤之盾 上半格 / 下半格（含瞄准悬停预览） |")
rep("| `fx_sand_burial` | 用户单独 `我爱罗/奥义特效.gif` 拆帧：518×285，20 帧 1310ms，透明底沙暴铺开掩埋 | 我爱罗 奥义·沙暴送葬 |",
    "| `fx_sand_burial` | 用户单独 `我爱罗/奥义特效.gif` 拆帧：518×285，20 帧 1310ms，透明底沙暴铺开掩埋；v2 播放 `size:600`（底部对齐 5×5 范围下沿）以覆盖放大后的范围 | 我爱罗 奥义·沙暴送葬（5×5 范围） |")
rep("| `fx_sand_tile` | **Jeff-FX-forge 自定义模块 `sand_tile` 生成**（`tools/fx_jobs/sand_tile/`：64×64，8 帧循环 1000ms，沙地波纹，3×3 无缝平铺） | 我爱罗 奥义·沙暴送葬 残留沙地（逐格铺满 3×3，到期整体渐变消失） |",
    "| `fx_sand_tile` | **Jeff-FX-forge 自定义模块 `sand_tile` 生成**（`tools/fx_jobs/sand_tile/`：64×64，8 帧循环 1000ms，沙地波纹，无缝平铺） | 我爱罗 奥义·沙暴送葬 残留沙地（v2 逐格铺满 5×5，到期整体渐变消失） |")

# 5) source table add v2 row after gaara row
anchor = "资源总数 267 |"
assert anchor in s
v2row = """资源总数 267 |
| 我爱罗 v2 手动调整素材（2026-12-18）：`我爱罗/常态普攻.gif`（211×114，8 帧 170ms 原 GIF，角色脚底 y=98、身体中心 x≈74）、`尾兽化普攻.gif`（189×225，7 帧，脚底 y=204、身体中心 x≈33）、`尾兽化站姿.gif`（122×118，4 帧，角色中心 x≈48、底 y=115）、`尾兽化结印.png`（53×73，内容中心 x=22、底 y=71）；以及守鹤之盾/沙暴送葬放大需求 | `work/update_gaara_v2.py`：将四个手动调整素材**保持原 GIF/PNG 画布逐帧输出（不裁切不缩放）**为 `gaara_attack`(211×114 8帧 anchor[74,99]) / `gaara_beast_attack`(189×225 7帧 anchor[33,205]) / `gaara_beast_idle`(122×118 4帧 anchor[48,116]) / `gaara_beast_cast`(53×73 1帧 anchor[22,71])，帧时长沿用战斗节奏（攻击 8/7 帧、待机 4 帧、结印 600ms）；`data.js` 新增 `stripByKey`（`gaara_beast` 普攻/结印改用尾兽化专属动作条，`battle.js` `skillStrip` 解析）；`work/build_gaara_fx.py` 更新：守鹤之盾成品帧 2× 最近邻放大并重算锚点（324×128 + 324×114，合计 242px 两人高、仍只占两格），沙暴送葬动画仍 518×285 但战斗内 `size` 340→600、范围 `radius` 1→2（3×3→5×5），`performSandBurial` 底部对齐 `baseY(ty+radius)`；守鹤之盾生成动画 `fx_sand_shield` 放大 192→300、悬停预览改为同时绘制上下两半并去掉非盾牌的阴影/缩小共用地面影 |
"""
s = s.replace(anchor, v2row, 1)

# 6) gallery add 145-153 after 144
rep("![我爱罗·尾兽化 守鹤之盾：上下两格沙像](screenshots/144_gaara_beast_shield.png)",
    """![我爱罗·尾兽化 守鹤之盾：上下两格沙像](screenshots/144_gaara_beast_shield.png)
![我爱罗 v2：手动调整的常态普攻（常态普攻.gif 原画布 8 帧，不突进）](screenshots/145_gaara_attack_new.png)
![我爱罗 v2 奥义·沙暴送葬：5×5 范围 + 放大后的 fx_sand_burial 沙暴特效](screenshots/146_gaara_ult_5x5_fx.png)
![我爱罗 v2 奥义·沙暴送葬：5×5 沙地覆盖与「沙暴 1」标签，目标被掩埋隐藏](screenshots/147_gaara_ult_5x5_sand.png)
![我爱罗 v2 守鹤之盾：放大为约两人高的巨型守鹤沙像（仍只占上下两格，生命 78）](screenshots/148_gaara_shield_2char.png)
![守鹤之盾瞄准预览：悬停时同时显示上下两半完整沙像](screenshots/149_gaara_shield_preview.png)
![我爱罗·尾兽化 v2：手动调整的站姿（尾兽化站姿.gif 原画布 4 帧）](screenshots/150_gaara_beast_idle_new.png)
![我爱罗·尾兽化 v2 普攻：手动调整的尾兽化普攻（尾兽化普攻.gif 原画布 7 帧）](screenshots/151_gaara_beast_attack_new.png)
![我爱罗·尾兽化 v2 结印动作：尾兽化结印.png（1 帧保持 600ms）](screenshots/152_gaara_beast_cast_new.png)
![我爱罗·尾兽化 v2 奥义·沙暴送葬：5×5 范围与放大沙暴特效](screenshots/153_gaara_beast_ult_5x5_fx.png)""")

# 7) tests paragraph 3×3 -> 5×5
rep("奥义沙暴送葬 3×3 伤害、沙地 1 回合内阻止所有人进入、命中敌人被掩埋并在沙地到期后现身、木桩同样可被掩埋；两形态 AI `aiPlan` 不报错）",
    "奥义沙暴送葬 5×5（radius 2）伤害与放大特效 size 600、沙地 1 回合内阻止所有人进入、命中敌人被掩埋并在沙地到期后现身、木桩同样可被掩埋；两形态 AI `aiPlan` 不报错）")

io.open(p, 'w', encoding='utf-8').write(s)
print('readme gaara v2 ok')
