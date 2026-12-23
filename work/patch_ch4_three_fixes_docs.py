# -*- coding: utf-8 -*-
"""同步 2026-12-23 第四章三项修复/优化文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + """

---

## 附：2026-12-23 第四章演出优化 + 延期赛落败修复 + 狮子连弹末段眩晕

1. **手鞠 VS 鹿丸赛后演出优化（`battle.js storyCh4ShikaSurrender` + `DIALOGUES`）**：
   - 鹿丸触发认输后**不再立刻清场**：手鞠与鹿丸都留在场上完成 `ch4_shika_surrender` 全部对话（旁白/手鞠/鹿丸，共 7 句；原「玄间宣布胜者」一句从该组移出）。
   - 两人对话全部结束后，玄间才 `ch4GenmaEnter()` 白烟瞬身到场（`genma_idle` 待机），播放新对话组 `ch4_shika_result` 宣布「奈良鹿丸选手认输——胜者，手鞠！」（旁白：二人颔首后一同退场）。
   - 随后手鞠与鹿丸一同白烟退场（`ch4ShunshinLeave([shika, temari], { text: '💨 手鞠与奈良鹿丸一同退场。' })`，`ch4ShunshinLeave` 新增可选文案参数），再 `ch3ClearArena([genma])` 清掉战场残留但**保留玄间**；之后玄间继续留场主持 `ch4_sasuke_absent` / `ch4_sasuke_arrive`，卡卡西（`kakashi_idle2`）与玄间在延期赛开赛时一同瞬身离场（沿用原流程）。
   - `ch3ClearArena(keep)` 新增可选保留单位列表。
2. **修复：延期赛佐助被击败后比赛不结束**：根因是佐助在**我方回合开始时**被砂缚柩碾碎/持续伤害致死（`beginPlayerTurn` 内 `Core.startOfTurn` → `handleStartEvents` 死亡事件）时，`beginPlayerTurn` 只写了 `if (this.checkAndFinish()) return;`，`checkAndFinish` 对第四章 `fight3` 返回 `'lose'` 并设置 `state.over='lose'` 但没有调用 `finishBattle()`，导致停在「任务失败」标题与「全员行动完毕」提示、无失败结算面板。修复为 `if (this.checkAndFinish()) { this.finishBattle(); return; }`（同时惠及所有章节回合开始持续伤害致死场景）；实测回合开始砂缚柩碾碎致死后正常弹出「任务失败」结算面板（重试本场/返回标题），点击「重试本场」可重开第二场（延期赛）且佐助保持黑装束。
3. **狮子连弹最后一段追加 1 回合眩晕**：`SKILLS.s_lion` 新增 `statusOnHit: { type: 'stun', turns: 1 }` 并更新描述（「最后一击将敌人击落地面并使其眩晕 1 回合」）；狮子连弹四段权重（15/20/25/40）、合计 165%、暴击 +15%、不击退均不变；眩晕在末段（`tick:3`）通过 `applySkillEffects` 的 `statusOnHit` 逻辑附加（仅命中存活目标且非霸体/非沙球）。旧「体术连段」`s_shishi` 不附带眩晕。实测：四段结算后目标获得 `stun:1`，敌方回合显示「敌 雾隐忍者 被束缚，无法行动。」并消耗眩晕，下回合恢复行动。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runCh4Tests` 更新：`ch4_shika_surrender` 先于玄间到场、`ch4_shika_result` 由玄间宣布胜者、手鞠鹿丸在宣布后一同退场、`ch3ClearArena([genma])` 保留玄间且不再提前清场；新增 `s_lion.statusOnHit stun:1`/描述/旧体术连段无眩晕/`performLionCombo` 末段走 `statusOnHit` 路径、`beginPlayerTurn` 调用 `finishBattle` 与第四章 lose 返回断言；四章 60 场模拟通过）。无头 Edge `_tmp/ch4_fix_browser_test.js` 及补充实测：451/451 资源 0 失败；手鞠/鹿丸对话期间两人均在场且玄间不在场 → 两人对话完毕玄间白烟到场（`genma_idle`）宣布胜者 → 之后两人一同退场、玄间继续留场主持佐助缺席/登场 → 延期赛开赛时玄间与卡卡西一同离场；狮子连弹四段后目标 `stun:1`、敌方回合被束缚跳过；回合开始砂缚柩碾碎致死后正常显示失败结算（`重试本场` 可重开且佐助黑装束）；无 JS 报错。截图 `screenshots/558_ch4_shika_temari_dialogue_on_field.png`（两人留场对话）、`559_ch4_genma_announce_after_talk.png`（对话后玄间到场宣布胜者，二人仍在场）、`560_ch4_after_fighters_left_genma_stays.png`（二人退场后玄间留场主持佐助缺席）、`561_ch4_lion_stun.png`（狮子连弹命中后目标眩晕）、`562_ch4_defeat_overlay.png`、`563_ch4_sandcoffin_defeat_overlay.png`（砂缚柩碾碎致死正常弹出任务失败结算）。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '- 最新截图编号：`557`', '- 最新截图编号：`563`', 'shot number')
s = rep(s, '`README.md` 约 1351 行。', '；**2026-12-23 第四章三项优化/修复**：558 手鞠鹿丸留场对话、559 对话后玄间到场宣布胜者（二人仍在场）、560 二人退场后玄间留场、561 狮子连弹末段眩晕、562 延期赛失败结算、563 砂缚柩回合开始碾碎致死正常结算；`README.md` 约 1370 行。', 'readme lines')
s = s.rstrip() + "\n- 2026-12-23 **第四章赛后演出优化 + 延期赛落败不结束修复 + 狮子连弹末段眩晕**：① `storyCh4ShikaSurrender` 改为：手鞠鹿丸先留场完成 `ch4_shika_surrender` 全部对话（原玄间台词移出）→ `ch4GenmaEnter()` 玄间白烟到场（genma_idle）播放新对话 `ch4_shika_result` 宣布「胜者，手鞠」→ `ch4ShunshinLeave([shika, temari], {text})` 二人一同白烟退场（`ch4ShunshinLeave` 增可选文案）→ `ch3ClearArena([genma])`（`ch3ClearArena(keep)` 新参数保留玄间）→ 玄间继续主持 `ch4_sasuke_absent`/`ch4_sasuke_arrive`，延期赛开赛时与卡卡西（kakashi_idle2）一同离场。`data.js` 拆分 ch4_shika_surrender/ch4_shika_result。② 修复延期赛佐助被砂缚柩碾碎（回合开始持续伤害致死）时比赛不结束：`beginPlayerTurn` 将 `if (this.checkAndFinish()) return;` 改为 `if (this.checkAndFinish()) { this.finishBattle(); return; }`（ch4 checkAndFinish 已置 state.over=lose 并返回 lose，但此前未调 finishBattle，导致停在「任务失败」标题无结算面板）；实测砂缚柩碾碎致死正常弹失败面板且重试本场可重开 fight3 佐助黑装束。③ `SKILLS.s_lion` 增 `statusOnHit:{type:'stun',turns:1}` 与描述更新（最后一击击落地面并眩晕1回合），权重/伤害/不击退不变，末段 tick:3 经 applySkillEffects statusOnHit 附加；s_shishi 不附带；实测目标 stun:1 且敌方回合被束缚跳过。验证：node --check 全绿；test_core 全过（runCh4Tests 更新 surrSeg 顺序/ch4_shika_result/保留玄间不提前清场/s_lion stun/beginPlayerTurn finishBattle 断言；四章 60 场模拟）；无头 Edge `_tmp/ch4_fix_browser_test.js` + 补充实测全过、无报错；截图 558~563；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
