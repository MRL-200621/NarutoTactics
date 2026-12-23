# -*- coding: utf-8 -*-
"""同步 2026-12-22 佐助新形象/体术连段/狮子连弹/写轮眼·开/永久解锁 文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


# ---------------- README ----------------
p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s,
    "| 体术连击（原狮子连弹） | 10 | 1 | 射程 1-2，两段伤害合计 165%（第 1 段瞬身到敌人身前踢飞并击退 1 格，约 55% 伤害；第 2 段瞬移到敌人上方追击踢落 45% 伤害），暴击 +15%；每段独立判定暴击/闪避 |",
    "| 体术连段 / 狮子连弹 | 10 | 1 | **体术连段**（第一/二章与未通关第三章前）：射程 1-2，旧演出两段合计 165%（第 1 段瞬身到敌人身前踢飞并击退 1 格 55%，第 2 段瞬移到敌人上方追击踢落 45%），暴击 +15%。**狮子连弹**（第三章起、通关第三章后永久生效）：新动作表四段合计 165%——瞬移至敌人身前上挑击飞并浮空（15%）、瞬移至上方追击（20%）、落地两连击（25% + 40%，最后一击将敌人击落地面），暴击 +15%，不击退；每段独立判定暴击/闪避 |",
    'skill row')
s = rep(s,
    "| 写轮眼 | 8 | 2 | 2 回合攻击 +15%、暴击 +35%、反击距离 +1 |",
    "| 写轮眼·开 | 8 | 2 | 2 回合攻击 +15%、暴击 +35%、反击距离 +1（使用新动作表 Preform Jutsu 结印动作 `sasuke_cast`） |",
    'sharingan row')
s = rep(s,
    "> **第一章技能限制**：第一章时期鸣人只会「忍体术·连打 / 影分身之术 / 鸣人连弹」，佐助只会「体术·踢击 / 体术连击 / 豪火球 / 写轮眼」（不含奥义·千鸟），由 `CHAPTERS[0].heroSkills` 控制；练习模式与后续章节仍为完整技能组。",
    "> **第一章技能限制**：第一章时期鸣人只会「忍体术·连打 / 影分身之术 / 鸣人连弹」，佐助只会「体术·踢击 / 体术连段 / 豪火球 / 写轮眼·开」（不含奥义·千鸟），由 `CHAPTERS[0].heroSkills` 控制；练习模式与后续章节仍为完整技能组（通关第三章后一技能永久变为「狮子连弹」）。",
    'ch1 note')
s = rep(s,
    "| 宇智波佐助 | 待机 | 跑 | 砍2（旧素材） | 体术连击（原狮子连弹）→ 冲刺踢（瞬身到敌人身前）+ 翻身踢（瞬移到敌人上方追击）；奥义·千鸟 → 原地结印（结印.gif）+ 奥义图 + 瞬移 + 千鸟终结.gif 奔袭（融合人物与特效，无额外特效；第一章暂不开放）；豪火球 → 豪火球；写轮眼 → 待机+眼部特效 | 受击 |",
    "| 宇智波佐助 | 待机（新表 Standard Pose） | 跑（新表 move） | 新表 Attack 6 帧 | 体术连段 → 冲刺踢（瞬身到敌人身前）+ 翻身踢（瞬移到敌人上方追击，旧演出保留）；狮子连弹 → 新表 Skill 三行（上挑击飞/上方追击/落地两连击）；奥义·千鸟 → 原地结印（结印.gif）+ 奥义图 + 瞬移 + 千鸟终结.gif 奔袭（不变；第一章暂不开放）；豪火球 → 新表 Skill2 动作；写轮眼·开 → 新表 Preform Jutsu 结印动作 + 眼部特效 | 受击（新表 Hurt） |",
    'action row')
# historical captions / notes naming (keep screenshots)
s = s.replace('体术连击', '体术连段')
s = rep(s,
    "复用原有冲刺踢→空中翻身踢演出）。`Core.createBattle` 新增 `storyTier >= 3` 时应用",
    "复用原有冲刺踢→空中翻身踢演出；2026-12-22 起改为新四段「狮子连弹」演出，见文末附录）。`Core.createBattle` 新增 `storyTier >= 3` 时应用",
    'ch3 changelog note')
s = s.rstrip() + """

---

## 附：2026-12-22 佐助形象重置 + 体术连段/狮子连弹 + 写轮眼·开

- **形象重置（`work/build_sasuke_reset_assets.py`）**：从用户新动作表 `D:\\BaiduNetdiskDownload\\忍界战旗素材\\佐助\\佐助.png`（703×704，粉底 `[255,127,199]`，与小李同模板）切片并 auto_align（朝向判定 `right` 高置信，无需镜像），输出 9 条新动作条（原条备份 `work/sasuke_reset/backup_old/`）：
  - `sasuke_idle`（Standard Pose 4 帧 34×44 / 820ms）、`sasuke_attack`（Attack 6 帧 70×44 / 540ms）、`sasuke_cast`（Preform Jutsu 结印 5 帧 28×53 / 750ms）、`sasuke_hurt`（Hurt 2 帧 34×47 / 340ms）、`sasuke_move`（move 8 帧 52×45 / 570ms，重心锚点）；
  - `sasuke_lion1`（Skill 第一行 7 帧 50×65 / 540ms：瞬移上挑击飞）、`sasuke_lion2`（第二行 5 帧 76×62 / 410ms：上方追击）、`sasuke_lion3`（第三行 10 帧 90×70 / 870ms：两连击+击落地面）；
  - `sasuke_fireball`（Skill2 8 帧 52×46 / 540ms：豪火球手印→喷火，时长与原 `pre=190ms` 火球生成时机对齐）。
  - 角色配置：`sasuke.sprite.cast` 改为 `sasuke_cast`（写轮眼·开使用结印动作），`attack/hurt/idle/move/fireball` 均使用新条；立绘/头像/奥义图 `cutin_chidori` 不变；`sasuke_seal`、`sasuke_chidori_finish`、`sasuke_dash_kick`、`sasuke_flip_kick` 保留供奥义与「体术连段」使用。资源总数 421 → **425**。
- **命名与解锁规则**：
  - 基础一技能 `s_shishi` 统一更名为「**体术连段**」，保留旧演出 `performShishi`（冲刺踢→翻身踢两段 165%、击退 1 格、暴击 +15%）与全部效果；第三技能更名为「**写轮眼·开**」，效果不变（`sasuke_cast` 结印 + 眼部特效 + 攻/暴/反击距离增益）。
  - 第三章起 `heroSkillSwaps`（storyTier>=3）把 `s_shishi` 替换为 `s_lion`「**狮子连弹**」；`main.js startBattle` 新增 `needLionUpgrade = save.cleared.indexOf(3) >= 0 || chapter.storyTier >= 3`，向 `progressSkillSwaps.sasuke` 注入 `{ s_shishi: 's_lion' }`：**通关第三章后永久变更**，练习/对战/重玩旧章/后续章节均生效（与鸣人多重影分身永久解锁同机制）。
- **狮子连弹新演出（`battle.js performLionCombo`，`special:'lionCombo'`）**：`s_lion` 改为四段权重 `[15,20,25,40]`（合计仍 165%，暴击 +15%，取消原击退），四段独立判定暴击/闪避：
  1. 瞬移至敌人身前（烟雾），播放 `sasuke_lion1`；约 175ms 第 2~3 帧上挑命中结算第 1 段（`tick:0`），目标被向上击飞并浮空（`poses[t]` 抬升 170ms，脚底阴影/光环留在原格）；
  2. 瞬移至敌人上方（烟雾），播放 `sasuke_lion2`；约 175ms 第 3 帧蓝色弧斩命中结算第 2 段（`tick:1`）；
  3. 落回敌人身前，播放 `sasuke_lion3`；约 180ms 第 2 帧大弧斩结算第 3 段（`tick:2`），约 370ms 第 5 帧砸地结算第 4 段（`tick:3`），同时目标快速坠回地面（130ms，清理 `poses` 后脚底对齐 `baseY`），伴随砸地尘爆/震屏；演完回原格、不改变实际站位、不击退，冷却/反击沿用近战规则。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runUserAlignedStripTests` 锁定 9 条新条几何/时长/PNG 尺寸/assetmeta、旧 dash/flip 保留、`performLionCombo` 三行顺序与四段 tick；`runCh3Tests` 更新四段权重、无击退、`lionCombo` 与永久解锁白名单保留断言；三章 60 场模拟 60/60、60/60、60/60）；无头 Edge `_tmp/sasuke_reset_browser_test.js`：425/425 资源无报错；未通关第三章技能为「体术连段」，cleared=[3] 或第三章剧情为「狮子连弹」；豪火球播放 `sasuke_fireball` 并灼烧、写轮眼·开播放 `sasuke_cast` 并施加 3 增益、体术连段播放旧 `sasuke_dash_kick/flip_kick` 两段击退 1 格；狮子连弹依次播放 `sasuke_lion1 → lion2 → lion3`，四段日志「第1击~第4击」、目标浮空（baseY 375→288→375）、收势回归原位且无残留 pose/anim、查克拉 100→90、冷却 1。截图 `screenshots/481_sasuke_reset_idle.png`（新待机）、`482_sasuke_fireball_skill2.png`、`483_sasuke_sharingan_cast.png`、`484_lion_launch.png`、`485_lion_aerial.png`、`486_lion_combo.png`、`487_lion_drop.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

# ---------------- AGENT_HANDOFF ----------------
p = ROOT + 'AGENT_HANDOFF.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
for i, l in enumerate(lines):
    if l.startswith('- 资源加载总数：'):
        l = l.replace('**421 / 421**', '**425 / 425**')
        l = l.replace('（含 2026-12-22 佐助千鸟融合动作条', '（含 2026-12-22 佐助新形象 9 条动作条 `sasuke_idle/attack/cast/hurt/move/lion1/lion2/lion3/fireball` + 千鸟融合动作条')
        lines[i] = l
    elif l.startswith('- 最新截图编号：'):
        l = l.replace('最新截图编号：`480`', '最新截图编号：`487`')
        l = l.replace('；`README.md` 约 1193 行。', '；**佐助形象重置/狮子连弹**：481 新待机、482 豪火球 Skill2、483 写轮眼·开结印、484 狮子连弹上挑浮空、485 上方追击、486 落地连击、487 击落地面；`README.md` 约 1210 行。')
        lines[i] = l
s = '\n'.join(lines).rstrip() + "\n- 2026-12-22 **佐助形象重置 + 体术连段/狮子连弹命名与永久解锁 + 写轮眼·开**：① 用户提供新动作表 `忍界战旗素材/佐助/佐助.png`（703×704 粉底，Z 切片得 idle 4 / attack 6 / cast 5 / hurt 2 / Skill 三行 7+5+10 / Skill2 8 / move 8，art=0）；`work/build_sasuke_reset_assets.py` 用 slice.json 帧坐标重组 9 个块，auto_align（facing verdict=right，无需镜像；move=centroid，其余 ground）输出 `sasuke_idle` 34×44/4f/820ms、`sasuke_attack` 70×44/6f/540ms、`sasuke_cast` 28×53/5f/750ms、`sasuke_hurt` 34×47/2f/340ms、`sasuke_move` 52×45/8f/570ms、`sasuke_lion1` 50×65/7f/540ms、`sasuke_lion2` 76×62/5f/410ms、`sasuke_lion3` 90×70/10f/870ms、`sasuke_fireball` 52×46/8f/540ms；旧条备份 `work/sasuke_reset/backup_old/`，`sasuke.sprite.cast='sasuke_cast'`；`sasuke_seal`/`sasuke_chidori_finish`/`sasuke_dash_kick`/`sasuke_flip_kick` 保留；`assets.js` 新增 cast/lion1/lion2/lion3，重跑 gen_assetmeta（资源 421→425）。② `data.js`：`s_shishi.name='体术连段'`（旧 performShishi 两段 165%/击退 1 格/暴击 +15% 保持）；`s_sharingan.name='写轮眼·开'`（效果不变，用 sprite.cast 新结印动作）；`s_lion.name='狮子连弹'`，`special:'lionCombo'`、`hitWeights:[15,20,25,40]`、power165/crit15、移除 knockback 与 fx；`main.js startBattle` 新增 `needLionUpgrade = save.cleared.indexOf(3) >= 0 || chapter.storyTier >= 3`，把 `sasuke:{s_shishi:'s_lion'}` 注入 progressSkillSwaps（与鸣人多重影分身升级并行；ch3 storyTier>=3 + cleared[3] 后永久生效，练习/对战/重玩旧章均狮子连弹）。③ `battle.js` 新增 `performLionCombo` + 分发 `lionCombo`：①瞬移至敌人身前烟雾 + `sasuke_lion1`（175ms tick0 命中；目标 poses 抬升 170ms 浮空，groundCx/BaseY 留原地）②瞬移至敌人上方 `sasuke_lion2`（175ms tick1）③落回敌人身前 `sasuke_lion3`（180ms tick2 大弧斩，370ms tick3 砸地并 130ms 击落地面 + slam 尘爆），演完清理 pose/anim 回原格、cd+1、近战反击；三段动画均 hold:true 防闪烁。④ 测试：`runUserAlignedStripTests` 锁 9 条新条几何/时长/PNG/assetmeta、dash/flip 保留、`performLionCombo` 顺序与 tick0..3；`runCh3Tests` 更新 s_lion 四段/无击退/lionCombo、ch1 白名单后 progressSwap s_lion 保留、mainSrc 永久解锁检查；`node --check` 全绿、`test_core` 全过（三章 60 场模拟 60/60、60/60、60/60）。无头 Edge `_tmp/sasuke_reset_browser_test.js`：425/425 资源；before-ch3 技能为体术连段、cleared=[3] 与第三章剧情均为狮子连弹；fireball(灼烧)/sharingan(3 buff, sasuke_cast)/体术连段(旧 dash_kick→flip_kick、击退至 5,4、两段日志) 正常；狮子连弹 4 段日志、目标 baseY 375→288→375 浮空回落、pose/anim 清空、查克拉 100→90、cd1、无报错；截图 481~487。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
