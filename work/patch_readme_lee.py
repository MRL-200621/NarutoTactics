# -*- coding: utf-8 -*-
import io
p = 'D:/NarutoTactics/README.md'
s = io.open(p, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    assert old in s, 'NOT FOUND: ' + old[:110]
    s = s.replace(old, new, count)

# 1) top bullet: Lee before 头像策略更新
rep("- **头像策略更新（2026-12-18）**：",
    """- **木叶：李洛克（新角色，2026-12-18；练习模式「我方忍者」页签可亲自操作）**：用户提供 `小李/小李素材图.png`（粉底动作合成表）、`小李/立绘.png`、`小李/表莲华奥义图.png`、`小李/里莲华奥义图.png`，以及表莲华/里莲华演出与特效 GIF；按角色制作工作流导入动作条并实现：
  - 属性：生命 108 / 攻击 28 / 防御 10 / **移动 6（比其他角色更远）** / 暴击 16 / 查克拉 32·88 / 回复 11；显示倍率 2.5（素材原生约 46px 高，与现有角色 108~124px 等高）。头像按新策略从 `立绘.png` 截取头部生成（`work/build_lee_assets.py`），480 立绘同源；奥义特写分别使用用户单独提取的 `表莲华奥义图.png` → `cutin_lee` 与 `里莲华奥义图.png` → `cutin_lee_rin`。
  - **普攻「体术攻击」**：面前 1 格单体体术攻击，100% 伤害，不消耗查克拉（`lee_attack` 4 帧）。
  - **一技能「木叶旋风」**（`special:'leeWhirlwind'`，消耗 12 / 冷却 2 / 射程 1-3）：瞬移至敌人所在格一脚踢击（`lee_skill` 4 帧 + 起落烟雾）：造成 120% 伤害并将敌人沿小李来向击退 1 格，**小李自己留在敌人原先的位置**（`Core.leeWhirlwindSwap`：敌人被挡无法击退时不换位、不重叠；击倒敌人时直接落在其原格）；不在近身触发反击。
  - **二技能「动力前奏曲」**（`special:'leeShippu'`，消耗 14 / 冷却 2 / 射程 1-3）：瞬移至敌人面前的相邻空格（`Core.findPrisonStage` 优先敌人朝向正前方，否则最近相邻空格），先飞踹（`lee_skill2a` 4 帧，第 1 段 45%）再衔接二段旋风踢（`lee_skill2b` 6 帧，第 2 段 55%），两段合计 165%，每段独立判定暴击/闪避与「第N击」日志；结束后留在敌人面前可触发反击。
  - **三技能「八门遁甲·开」**（`special:'eightGates'`，无冷却、0 消耗、自身增益、`keepTurn`）：依次开启**开门 → 休门 → 生门 → 伤门 → 杜门**（最多 5 次，不能开第 6 门）；每次立即受到递增自伤 **4 / 8 / 12 / 16 / 20**（开门自伤至少保留 1 点生命，不会直接开门致死），并获得递增伤害提升 **+8% / +10% / +12% / +14% / +28%**（累计 +72%，`gateAtk` 在 `Core.effAtk` 生效）；开启第 5 门「杜门」时额外 **暴击 +25%**、之后每回合开始持续扣血 **8 点**（`gateDrain`，可致死），并且**奥义自动变更为「奥义·里莲华」**；使用后不消耗当前回合行动（`executeSkill` 对 `keepTurn` 不调用 `endUnitTurn`、保持选中并留在技能栏，可继续使用其他技能；本回合不再额外移动，`_noMoveThisTurn`）。
  - **奥义「奥义·表莲华」**（`special:'leeTable'`，消耗 32 / 冷却 4 / 射程 1-2）：专属特写 `cutin_lee` → 小李原地瞬移消失（`fx_lee_vanish` ← `表莲华瞬移.gif`）→ 出现在敌人面前一脚上踢（`fx_lee_kickup` ← `表莲华上踢.gif`，第 1 段 25% 伤害，敌人浮空）→ 瞬移至空中用绷带包裹敌人（`fx_lee_wrap` ← `表连华包裹.gif`）→ 连同敌人一起下坠（`drawFallingFx` 循环播放 `fx_lee_fall` ← `坠落.gif` 并加速下落）→ 触地双方被击飞（第 2 段 75%，合计 215%）：敌人被击退 1 格，小李自身受到 8 点反伤（不致死），并带后仰弹飞视觉。
  - **奥义「奥义·里莲华」**（`special:'leeRin'`，杜门形态自动替换 `lee_ult`，消耗 32 / 冷却 4 / 射程 1-2）：专属特写 `cutin_lee_rin`（`里莲华奥义图.png`）→ 原地蓄力爆气后瞬移消失（`fx_lee_rin_vanish` ← `里莲华瞬移.gif` 50 帧）→ 全套里莲华演出（`fx_lee_rin_show` ← `里莲花演出.gif` 56 帧 1680ms，以 2.0 倍像素显示以完整容纳高空连击）；**6 段伤害合计 300%**（权重 `[15,10,10,10,10,45]`）：第 1 段上踢浮空，第 2~5 段连续瞬移攻击，第 6 段绷带拉近超高额终结，每段独立判定暴击/闪避。
- **头像策略更新（2026-12-18）**：""")

# 2) avatar strategy line add Lee
rep("我爱罗（`我爱罗/IMG_1741.png`）与我爱罗·尾兽化（尾兽化素材表奥义图）均已换成新头像（`work/build_gaara_assets.py` 的 `save_avatar_art` 使用 LANCZOS 平滑缩放；原有鸣人/佐助/卡卡西/小樱/再不斩/白/大蛇丸头像不变）。",
    "我爱罗（`我爱罗/IMG_1741.png`）与我爱罗·尾兽化（尾兽化素材表奥义图）、李洛克（`小李/立绘.png` 头部裁切）均已换成新头像（`save_avatar_art` 使用 LANCZOS 平滑缩放；原有鸣人/佐助/卡卡西/小樱/再不斩/白/大蛇丸头像不变）。")

# 3) practice mode line
rep("「我方忍者」（鸣人 / 佐助 / 卡卡西 / 小樱 / 日向宁次）",
    "「我方忍者」（鸣人 / 佐助 / 卡卡西 / 小樱 / 日向宁次 / 李洛克）")
rep("四个分组，共 20 名角色**全部可亲自操作**（反派角色入队后与忍者一样移动、施术，查克拉显示 ∞，技能无冷却；我方 5 人同排时卡片自动收窄为 230px 并压缩属性标签）",
    "四个分组，共 21 名角色**全部可亲自操作**（反派角色入队后与忍者一样移动、施术，查克拉显示 ∞，技能无冷却；我方忍者 6 人时切换为 **3 列 × 2 行紧凑卡片**，避免压缩文字）")

# 4) skill section before 影分身机制
rep("### 影分身机制（鸣人专属）",
    """### 李洛克（体术 · 八门，木叶）
| 技能 | 消耗 | 冷却 | 效果 |
| --- | --- | --- | --- |
| 体术攻击 | 0 | — | 近身 1 格一段 100% 伤害 |
| 木叶旋风 | 12 | 2 | 射程 1-3：瞬移至敌人所在格一脚造成 120% 伤害并将其击退 1 格，小李留在敌人原先的位置 |
| 动力前奏曲 | 14 | 2 | 射程 1-3：瞬移至敌人面前，飞踹 45% + 二段旋风踢 55%（合计 165%），两段独立判定 |
| 八门遁甲·开 | 0 | 0 | 无冷却、使用后本回合可继续使用其他技能：依次开启 开门→休门→生门→伤门→杜门（最多 5 次）；每次自伤 4/8/12/16/20，伤害 +8%/+10%/+12%/+14%/+28%（累计 +72%）；开至杜门额外暴击 +25%、每回合持续扣血 8 点，奥义变为「里莲华」 |
| 奥义·表莲华 | 32 | 4 | 【奥义】射程 1-2：瞬移消失 → 敌人面前上踢 25%（浮空）→ 空中绷带包裹 → 循环 `坠落.gif` 下坠 → 落地重击 75%（合计 215%）；敌人被击退 1 格，小李自身受到 8 点反伤；专属特写 `cutin_lee`（`表莲华奥义图.png`） |
| 奥义·里莲华 | 32 | 4 | 【奥义·杜门形态】射程 1-2：蓄力瞬移消失 → `里莲花演出.gif` 全套演出；6 段合计 300%（15/10/10/10/10/45）：上踢浮空 → 4 段连续瞬移攻击 → 绷带拉近超高额终结；专属特写 `cutin_lee_rin`（`里莲华奥义图.png`） |

- **移动距离**：`move: 6`，为全角色最远（其他角色多为 4）。
- **八门遁甲规则**：`unit.gates` 0~5、`gateAtk` 累加、`gateCrit` 仅杜门 25、`gateDrain` 仅杜门 8；`Core.openGate` 处理自伤/增伤/换奥义/状态「八门遁甲·N门」；`Core.effAtk` 乘 `(1+gateAtk)`、`Core.effCrit` 加 `gateCrit`；杜门扣血在目标回合开始由 `Core.startOfTurn` 触发 `gateDrain`，可致死；练习场每回合重置生命后仍会扣 8 点，方便测试。

### 影分身机制（鸣人专属）""")

# 5) action table rows after 尾兽化 row
rep("| 我爱罗·尾兽化（砂隐） | 待机（`尾兽化站姿.gif` 原画布 122×118，4 帧） | 跑（RUN 3 帧） | 砂之袭（`尾兽化普攻.gif` 原画布 189×225，7 帧，含沙弧/沙爆，不突进） | 同常态（`尾兽化结印.png` 原画布 53×73，1 帧保持 600ms）+ 对应沙系特效 | 受击（DAMAGE 1 帧） |",
    """| 我爱罗·尾兽化（砂隐） | 待机（`尾兽化站姿.gif` 原画布 122×118，4 帧） | 跑（RUN 3 帧） | 砂之袭（`尾兽化普攻.gif` 原画布 189×225，7 帧，含沙弧/沙爆，不突进） | 同常态（`尾兽化结印.png` 原画布 53×73，1 帧保持 600ms）+ 对应沙系特效 | 受击（DAMAGE 1 帧） |
| 李洛克（木叶） | 待机（Standard Pose 3 帧） | 跑（move 6 帧，移动 6 格） | 体术攻击（Attack 4 帧） | 八门遁甲 → Preform Jutsu 7 帧；木叶旋风 → Skill 4 帧；动力前奏曲 → Skill2 第一行 4 帧（`lee_skill2a`）+ 第二行 6 帧（`lee_skill2b`）；奥义·表莲华/里莲华 → 全套 GIF 演出（瞬移/上踢/包裹/坠落；里莲华瞬移+里莲花演出）+ 奥义特写 | 受击（Hurt 2 帧） |""")

# 6) FX table rows after fx_sand_tile row
rep("| `fx_sand_tile` | **Jeff-FX-forge 自定义模块 `sand_tile` 生成**（`tools/fx_jobs/sand_tile/`：64×64，8 帧循环 1000ms，沙地波纹，无缝平铺） | 我爱罗 奥义·沙暴送葬 残留沙地（按菱形 13 格逐格铺设并只描菱形外缘，到期整体渐变消失） |",
    """| `fx_sand_tile` | **Jeff-FX-forge 自定义模块 `sand_tile` 生成**（`tools/fx_jobs/sand_tile/`：64×64，8 帧循环 1000ms，沙地波纹，无缝平铺） | 我爱罗 奥义·沙暴送葬 残留沙地（按菱形 13 格逐格铺设并只描菱形外缘，到期整体渐变消失） |
| `fx_lee_vanish` | 用户提供 `小李/表莲华瞬移.gif` 原画布逐帧 86×77，34 帧 30ms（1020ms），anchor[46.5,58] | 李洛克 表莲华 原地瞬移消失 |
| `fx_lee_kickup` | `小李/表莲华上踢.gif` 原画布 115×74，35 帧 30ms（1050ms），anchor[44.5,58] | 李洛克 表莲华 敌人面前上踢浮空 |
| `fx_lee_wrap` | `小李/表连华包裹.gif` 原画布 68×88，19 帧 30ms（570ms），anchor[32.5,81] | 李洛克 表莲华 空中绷带包裹 |
| `fx_lee_fall` | `小李/坠落.gif` 原画布 38×62，3 帧 170ms 循环，anchor[19.5,61] | 李洛克 表莲华 下坠（边下坠边循环播放） |
| `fx_lee_rin_vanish` | `小李/里莲华瞬移.gif` 原画布 97×91，50 帧 30ms（1500ms），anchor[50.5,73] | 李洛克 里莲华 蓄力后原地瞬移消失 |
| `fx_lee_rin_show` | `小李/里莲花演出.gif` 原画布 202×221，56 帧 30ms（1680ms），anchor[98,205]，战斗中按 2.0 倍像素显示 | 李洛克 里莲华 全套演出（上踢/连续瞬移攻击/绷带终结） |""")

# 7) source table add Lee row
anchor = "资源总数 267 |"
assert anchor in s
# append after the 我爱罗素材 row (it ends with 资源总数 267 |)
lee_row = """资源总数 267 |
| 李洛克素材：`小李/小李素材图.png`（570×704 粉底 [255,127,199] 动作合成表：Standard Pose 3 / Attack 4 / Preform Jutsu 7 / Hurt 2 / Skill 4 / Skill2 第一行 4 + 第二行 6 / Move 6）；`小李/立绘.png`（500×343，头像从 (175,10,335,175) 截取头部）；`小李/表莲华奥义图.png`（159×83 透明底）与 `小李/里莲华奥义图.png`（191×83 透明底）；`表莲华瞬移.gif`、`表莲华上踢.gif`、`表连华包裹.gif`、`坠落.gif`、`里莲华瞬移.gif`、`里莲花演出.gif` | 用户提供的 `D:\\BaiduNetdiskDownload\\忍界战旗素材\\小李\\`；`work/build_lee_assets.py` 按角色制作工作流：粉底抠图切出 8 条动作条（`lee_idle` 32×50 3帧 / `lee_move` 58×45 6帧 / `lee_attack` 82×49 4帧 / `lee_cast` 48×59 7帧 / `lee_hurt` 50×48 2帧 / `lee_skill` 60×56 4帧 / `lee_skill2a` 70×45 4帧 / `lee_skill2b` 54×57 6帧，全部 `--facing right`、move 用重心锚点，原像素不缩放）；6 个 GIF 原画布逐帧输出为 `fx_lee_*`（含 anchor/ch 元数据，战斗内用 `spawnAnchoredFx` 按角色基准摆放，坠落用 `drawFallingFx` 循环）；头像由 `立绘.png` 头部裁切（LANCZOS），立绘 480×480 同源；奥义特写直接采用单独的 `表莲华奥义图.png`（×3 → 468×240）与 `里莲华奥义图.png`（×3 → 489×240）；资源总数 285（units 8 + FX 6 + portrait/avatar 各1 + cutin 2） |"""
s = s.replace(anchor, lee_row, 1)

# 8) tests paragraph add Lee tests before 与**第一章剧情测试**
rep("两形态 AI `aiPlan` 不报错）与**第一章剧情测试**",
    "两形态 AI `aiPlan` 不报错）、**李洛克测试**（移动 6 高于所有其他单位；普攻 1 格 100%；木叶旋风换位+击退 1 格与受阻不换位；动力前奏曲 2 段 45/55 与敌人面前落点；八门遁甲 5 门名称/自伤 4-20/增伤累计 +72%/杜门暴击 +25% 与每回合扣血 8 可致死、第 6 门被拒、自伤不致死至少留 1、杜门自动替换奥义为 `lee_rin`、状态常驻；表莲华 2 段 25/75、里莲华 6 段 15/10/10/10/10/45 权重与结算；AI `aiPlan` 含开门前后不报错）与**第一章剧情测试**")

# 9) gallery add 160-180 after 159
rep("![沙暴送葬（最终版）：特效下移 1 格（整体上移约 2 格），范围仍为菱形 13 格不变](screenshots/159_gaara_ult_fx_lowered.png)",
    """![沙暴送葬（最终版）：特效下移 1 格（整体上移约 2 格），范围仍为菱形 13 格不变](screenshots/159_gaara_ult_fx_lowered.png)
![练习模式·我方忍者页签：新增李洛克（6 人改为 3×2 紧凑卡片布局）](screenshots/160_lee_select_heroes.png)
![李洛克（练习场，朝右待机；移动 6 格高于其他角色）](screenshots/161_lee_idle.png)
![李洛克·体术攻击：面前 1 格一段伤害](screenshots/162_lee_basic_attack.png)
![李洛克·动力前奏曲：瞬移至敌人面前第 1 段飞踹（lee_skill2a）](screenshots/163_lee_shippu_kick1.png)
![李洛克·动力前奏曲：第 2 段旋风踢（lee_skill2b）](screenshots/164_lee_shippu_kick2.png)
![李洛克·八门遁甲·开：开启第 1 门「开门」，自伤 4，本回合仍可继续使用其他技能](screenshots/165_lee_gate_open.png)
![李洛克·八门遁甲·开：开到第 5 门「杜门」，攻击 48 / 暴击 41%，奥义按钮变为「里莲华」](screenshots/166_lee_gate_dumen.png)
![李洛克·奥义·表莲华：专属奥义特写（表莲华奥义图.png）](screenshots/167_lee_table_cutin.png)
![表莲华：小李原地瞬移消失（表莲华瞬移.gif）](screenshots/168_lee_table_vanish.png)
![表莲华：出现在敌人面前一脚上踢（表莲华上踢.gif）](screenshots/169_lee_table_kickup.png)
![表莲华：瞬移至空中用绷带包裹敌人（表连华包裹.gif）](screenshots/170_lee_table_wrap.png)
![表莲华：循环播放坠落.gif 连同敌人一起坠向地面](screenshots/171_lee_table_fall.png)
![表莲华落地：敌人受到高额伤害，小李受到 8 点反伤](screenshots/172_lee_table_impact.png)
![李洛克·奥义·里莲华：专属奥义特写（里莲华奥义图.png，杜门形态自动替换）](screenshots/173_lee_rin_cutin.png)
![里莲华：蓄力爆气后原地瞬移消失（里莲华瞬移.gif）](screenshots/174_lee_rin_vanish.png)
![里莲华：出现在敌人面前上踢并连续瞬移攻击（里莲花演出.gif）](screenshots/175_lee_rin_show_kick.png)
![里莲华：连续瞬移多段斩击（里莲花演出.gif 中段）](screenshots/176_lee_rin_show_slash.png)
![里莲华：绷带拉近终结重击（6 段伤害合计 300%，末段超高额）](screenshots/177_lee_rin_show_final.png)
![李洛克·木叶旋风：瞬移至敌人位置踢击并留在原目标格，敌人被击退 1 格（真实敌人测试）](screenshots/178_lee_whirlwind.png)
![木叶旋风结算后：李洛克位于敌人原格，敌人被击退到下一格](screenshots/179_lee_whirlwind_after.png)
![李洛克·杜门形态就绪（练习场，生命因 5 次开门自伤降至 48）](screenshots/180_lee_dumen_ready.png)""")

io.open(p, 'w', encoding='utf-8').write(s)
print('readme lee ok')
