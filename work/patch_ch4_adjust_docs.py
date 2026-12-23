# -*- coding: utf-8 -*-
"""同步 2026-12-23 延期赛难度/演出调整文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + """

---

## 附：2026-12-23 延期赛难度/演出调整（佐助站位、玄间台词、我爱罗禁砂缚柩、千鸟延迟解锁、去计划名）

- **佐助出场位置后移一格**：`storyCh4ShikaSurrender` 中卡卡西带佐助瞬身到场时，佐助落在 `(5,6)`（候选 `[[5,6],[5,5],[5,7],[6,6]]`）、卡卡西落在 `(4,6)`（候选 `[[4,6],[3,6],[4,5],[4,7],[5,5]]`），两人相邻；延期赛开打后卡卡西与玄间瞬身离场，佐助留在 `(5,6)` 与 `(9,6)` 的我爱罗对峙。失败重试 `restartCh4Fight(3)` 同样把佐助放在 `(5,6)`。
- **玄间台词**：`ch4_sasuke_arrive` 第一句由「……瞬身之术？来者何人！」改为「**终于到了么...报上名来。**」
- **延期赛禁用我爱罗「砂缚柩」**：`storyCh4ShikaSurrender` 生成 `gaara_boss` 时执行 `gaara.skills = gaara.skills.filter(id => id !== 'gaara_coffin')`（技能组变为 砂之袭/砂之手里剑/守鹤之盾/沙暴送葬）；`ch4SetupFight(3)` 与 `opts.ch4Stage` 重试分支同样过滤，保证普通战斗与重试本场都无法使用砂缚柩。
- **千鸟奥义延迟解锁**：延期赛开始时佐助技能组不含 `s_ult`（`storyCh4ShikaSurrender` 生成佐助时与 `opts.ch4Stage` 重试分支均过滤 `s_ult`），技能栏只有 体术·踢击 / 狮子连弹 / 豪火球 / 写轮眼·开 与凝聚查克拉；直到我爱罗半血沙球变身、播放 `ch4_ball_enter`（手鞠勘九郎担忧 + 佐助暗示「只能拿出这一个月新学的术——千鸟」）对话结束后，`storyCh4GaaraBall` 才把 `s_ult` 追加进佐助技能组（`s.skills.concat('s_ult')`），同时补足查克拉、重置千鸟冷却，并弹出「已解锁奥义·千鸟！」提示与战况提示；之后可正常用千鸟破防并触发解除剧情。
- **去除木叶众人台词中的「木叶崩溃计划」字样**（木叶一方并不知道大蛇丸计划的名称）：
  - 卡卡西：`……木叶崩溃计划吗！` → `……大蛇丸！音忍和砂忍终于联手了吗！`
  - 旁白：`音忍与砂忍的奇袭同时发动——大蛇丸谋划的木叶崩溃计划，正式拉开了帷幕。` → `音忍与砂忍的奇袭同时发动——大蛇丸酝酿已久的阴谋，正式拉开了帷幕。`
  - 终章佐助：`……木叶崩溃计划。大蛇丸……` → `……大蛇丸……音忍与砂忍的袭击。这一切，都还远没有结束。`
  - 全部 `ch4_*` 剧情对话不再出现「木叶崩溃计划 / 崩溃计划」字样（章节标题「木叶崩溃篇」与游戏结局旁白不在人物台词内，保留）。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runCh4Tests` 更新/新增：玄间新台词精确匹配且旧台词不存在、ch4 全部对话不含「崩溃计划」、卡卡西/佐助台词改写、佐助 spawn `(5,6)` 与卡卡西 `(4,6)` 相邻且佐助先入场、延期赛 `s_ult` 过滤（剧情生成 + 重试分支）、我爱罗过滤 `gaara_coffin`（剧情生成 + 重试分支 + ch4SetupFight）、`ch4_ball_enter` 对话结束后才 `concat('s_ult')` 解锁并提示、`restartCh4Fight(3)` 佐助在 `(5,6)`；四章 60 场模拟通过）。无头 Edge `_tmp/ch4_adj_test.js` + `_tmp/ch4_chidori_after_unlock_test.js`：451/451 资源 0 失败；玄间新台词显示、佐助 `(5,6)` 与卡卡西 `(4,6)` 相邻；fight3 开始佐助技能 4 项（无千鸟）、我爱罗技能 4 项（无砂缚柩）；重试本场同样；沙球暗示对话进行中仍锁定，对话结束后佐助技能变 5 项含「奥义·千鸟」并弹出解锁提示；解锁后实际释放千鸟命中沙球 -54 并进入解除剧情；无 JS 报错。截图 `screenshots/564_ch4_genma_new_line_sasuke_kakashi_adjacent.png`（新台词 + 卡卡西与佐助相邻）、`565_ch4_sasuke_no_chidori_before_hint.png`（战前技能栏仅 4 技能，无千鸟）、`566_ch4_chidori_unlocked_after_hint.png`（暗示对话后弹出解锁提示）、`567_ch4_chidori_skill_unlocked_bar.png`（解锁后技能栏出现「奥义·千鸟」）。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '- 最新截图编号：`563`', '- 最新截图编号：`567`', 'shot number')
s = rep(s, '`README.md` 约 1369 行。', '；**2026-12-23 延期赛调整**：564 玄间新台词+佐助(5,6)邻卡卡西(4,6)、565 开战技能栏无千鸟、566 沙球暗示后解锁提示、567 解锁后技能栏出现奥义·千鸟；`README.md` 约 1385 行。', 'readme lines')
s = s.rstrip() + "\n- 2026-12-23 **延期赛调整（站位 / 玄间台词 / 禁砂缚柩 / 千鸟延迟解锁 / 去计划名）**：① `storyCh4ShikaSurrender` 佐助白烟落点改 `(5,6)`（`[[5,6],[5,5],[5,7],[6,6]]` 兜底 x5,y6），卡卡西仍 `(4,6)`（`[[4,6],...]`），两人相邻；`restartCh4Fight(3)` 佐助 x 改 5。② `data.js` Genma 首句改「终于到了么...报上名来。」。③ 延期赛我爱罗禁用砂缚柩：`storyCh4ShikaSurrender` 生成 gaara 时 + `ch4Stage` 重试分支（n===3）+ `ch4SetupFight(3)` 均 `filter(id => id !== 'gaara_coffin')`。④ 千鸟延迟解锁：佐助在 `storyCh4ShikaSurrender` 生成时与 `ch4Stage` 重试分支（n===3）`filter(id => id !== 's_ult')`；`storyCh4GaaraBall` 在 `playDialogue(ch4_ball_enter)` 结束后才 `s.skills = s.skills.concat('s_ult')` + 查克拉补足/冷却重置 + floater「奥义·千鸟 解锁!」+ toast「已解锁奥义·千鸟！」+ 战况提示。⑤ 文案：`ch4_release_maki` 卡卡西改「……大蛇丸！音忍和砂忍终于联手了吗！」，旁白改「大蛇丸酝酿已久的阴谋」；`ch4_after` 佐助改「……大蛇丸……音忍与砂忍的袭击。这一切，都还远没有结束。」；所有 ch4 对话不含「崩溃计划」。验证：node --check 全绿；test_core 全过（runCh4Tests 新增/更新上述全部断言；四章 60 场模拟）；无头 Edge `_tmp/ch4_adj_test.js` + `_tmp/ch4_chidori_after_unlock_test.js`：451/451 0 失败；玄间新台词、佐助(5,6)与卡卡西(4,6)相邻、开战佐助 4 技能无千鸟/我爱罗无砂缚柩、重试同样、沙球对话中仍锁定、对话结束变 5 技能含千鸟并弹提示、实际释放千鸟 -54 触发解除剧情、无报错；截图 564~567；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
