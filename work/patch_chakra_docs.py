# -*- coding: utf-8 -*-
"""同步 2026-12-21 查克拉平衡调整（初始查克拉 +8；影子模仿 4/回合、影子扩张 6/回合）。"""
import io

ROOT = 'D:/NarutoTactics/'


def patch_line(lines, prefix, fn):
    for i, l in enumerate(lines):
        if l.startswith(prefix):
            new = fn(l)
            assert new != l, 'no change for prefix: ' + prefix[:50]
            lines[i] = new
            return
    raise AssertionError('line not found: ' + prefix[:80])


# ============================================================ README.md
p = ROOT + 'README.md'
lines = io.open(p, encoding='utf-8').read().split('\n')

patch_line(lines, '  - **二技能「影子模仿术」**', lambda l: l
    .replace('鹿丸扣除 **6 点查克拉**（`drainPerTurn:6`，飘字「查克拉 -6」）',
             '鹿丸扣除 **4 点查克拉**（`drainPerTurn:4`，飘字「查克拉 -4」）')
    .replace('原本 11 点回蓝大于 6 点维持消耗），且每次回合开始扣完 6 点后若余额不足以支付下一回合的 6 点',
             '原本 11 点回蓝大于 4 点维持消耗），且每次回合开始扣完 4 点后若余额不足以支付下一回合的 4 点'))

patch_line(lines, '  - **三技能「影子扩张术」**', lambda l: l
    .replace('每回合开始扣 **10 点查克拉**（`drainPerTurn:10`，高于影子模仿术/影缝之术的 6 点）',
             '每回合开始扣 **6 点查克拉**（`drainPerTurn:6`，高于影子模仿术的 4 点、与影缝之术同为 6 点）')
    .replace('每回合扣完 10 点后若余额不足以支付下一回合的 10 点',
             '每回合扣完 6 点后若余额不足以支付下一回合的 6 点'))

patch_line(lines, '**查克拉（2026-12-21 平衡调整）**', lambda l: l
    .replace('且查克拉不足以支付下一回合维持消耗时术式自动解除。',
             '且查克拉不足以支付下一回合维持消耗时术式自动解除（**2026-12-21 追加调整**：影子模仿术维持 4 点/回合、影子扩张术维持 6 点/回合；所有带查克拉条的角色初始查克拉 +8）。'))

lines = [l for l in lines if True]
patch_line(lines, '- **影子模仿术（`shadowBind` 状态）**', lambda l: l.replace('drainPerTurn:6', 'drainPerTurn:4', 1))
patch_line(lines, '- **影子扩张术（`shadowExpand` 状态）**', lambda l: l.replace('drainPerTurn:10', 'drainPerTurn:6', 1))
patch_line(lines, '- **鹿丸影子维持**：', lambda l: l.replace('（6/回合）', '（4/回合）').replace('（10/回合）', '（6/回合）'))
patch_line(lines, '  - 属性：生命 104 / 攻击 26 / 防御 10 / 移动 4 / 暴击 13 / 查克拉 30·88 / 回复 11；', lambda l: l.replace('查克拉 30·88', '查克拉 38·88（2026-12-21 初始 +8）'))
s = '\n'.join(lines)
s = s.replace('chakra30·88', 'chakra38·88', 1)
s = s.rstrip() + """

---

## 附：2026-12-21 查克拉平衡调整（初始查克拉 +8 / 鹿丸影子维持消耗下调）

由于查克拉自动恢复已减半（`Core.chakraRegen` = `max(3, ceil(regen*0.5))`，11/12 → 6，且鹿丸维持影子秘术期间不回蓝），本次对查克拉再做平衡调整：

- **初始查克拉 +8（所有带查克拉条的角色）**：`js/data.js` 的 `UNIT_DEFS` 中共 22 个单位定义，凡 `maxChakra > 0` 且 `0 < chakra < maxChakra` 的（含可操作角色、砂隐/音忍、首领 `gaara_boss` 与赤胴铠 `yoroi`、兽人分身 `kiba_clone`）初始 `chakra` 统一 **+8**，`maxChakra` 与 `regen` 不变。例：鸣人 40→48/100、佐助 30→38/84、鹿丸 30→38/88、志乃 32→40/88、赤胴铠 18→26/60、我爱罗首领 34→42/92；满蓝鸣人影分身（40/40）与无查克拉单位（傀儡乌鸦/虫分身/无蓝条敌人）保持不变，所有单位初始查克拉仍不超过上限。
- **鹿丸影子秘术维持消耗下调**：
  - **影子模仿术** `drainPerTurn` **6 → 4**（持续 4 回合，总维持 16 点；技能描述与 `core.js` 默认兜底同步改为 4）。
  - **影子扩张术** `drainPerTurn` **10 → 6**（持续 3 回合，总维持 18 点；技能描述同步改为 6）。
  - 影缝之术 `shadowStitch` 维持消耗仍为 6/回合，规则不变；「维持期间不自动回蓝、余额不足以支付下回合维持费时自动解除」保持不变。
- **UI / 文案**：`main.js` 操作说明补充「维持消耗：影子模仿术 4 点/回合、影子扩张术 6 点/回合」；`battle.js` 影子模仿预览兜底改为 4；技能描述、战况日志、维持栏文字均读取新 `drainPerTurn` 自动显示 4 / 6。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runShikamaruTests` / `runBalanceRulesTests` 旧断言同步为 4 / 6，并新增 22 个角色初始查克拉 +8 枚举、满蓝分身与无蓝单位不变、初始 ≤ 上限、技能描述与 `drainPerTurn` 锁定断言；三章 60 场 AI 模拟 60/60、60/60、60/60）；无头 Edge 实测 419/419 资源无报错，`UNIT_DEFS` 数值与战斗内 `Core.startOfTurn` 实际扣蓝（影子模仿 -4、影子扩张 -6）均符合预期。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

# ============================================================ AGENT_HANDOFF.md
p = ROOT + 'AGENT_HANDOFF.md'
lines = io.open(p, encoding='utf-8').read().split('\n')

patch_line(lines, '  - **奈良鹿丸（2026-12-19 新增，影遁·控制）**', lambda l: l
    .replace('chakra30·88', 'chakra38·88')
    .replace('`drainPerTurn:6`', '`drainPerTurn:4`')
    .replace('`drainPerTurn:10`', '`drainPerTurn:6`'))
patch_line(lines, '    - **影子模仿术 `shadowBind`**', lambda l: l.replace('drainPerTurn:6', 'drainPerTurn:4'))
patch_line(lines, '    - **影子扩张术 `shadowExpand`**', lambda l: l.replace('drainPerTurn:10', 'drainPerTurn:6'))
patch_line(lines, '- 回合：`startOfTurn`', lambda l: l
    .replace('各 `drainPerTurn` 分别 6 / 10 / 6（影子扩张术为 10）', '各 `drainPerTurn` 分别 4 / 6 / 6（影子模仿术为 4、影子扩张术为 6、影缝为 6）')
    .replace('（模仿 6 / 扩张 10）', '（模仿 4 / 扩张 6）'))
patch_line(lines, '- 2026-12-21 **平衡规则调整（反击 / 查克拉 / 志乃普攻 / 鹿丸影子维持）**', lambda l: l
    .replace('影子模仿术（6/回合）与影子扩张术（10/回合）', '影子模仿术（4/回合）与影子扩张术（6/回合）'))

s = '\n'.join(lines).rstrip() + "\n- 2026-12-21 **查克拉平衡再调整（初始查克拉 +8 / 影子维持消耗下调）**：因自动回蓝已减半且维持影子秘术期间不回蓝：① `data.js` 中 `UNIT_DEFS` 共 22 个单位定义（所有 `maxChakra > 0` 且 `0 < chakra < maxChakra`，含可操作角色、音忍/砂隐、`gaara_boss`、`yoroi`、`kiba_clone`）初始 `chakra` 统一 **+8**（鸣人 40→48、佐助 30→38、鹿丸 30→38、志乃 32→40、赤胴铠 18→26、我爱罗首领 34→42 等），`maxChakra`/`regen` 不变；满蓝鸣人影分身（40/40）与 0 蓝单位（傀儡乌鸦/虫分身/无蓝条敌人）不变。② 鹿丸 `shikamaru_shadow.drainPerTurn` **6→4**、`shikamaru_expand.drainPerTurn` **10→6**（技能描述、`core.js` `startShadowBind`/`shadowMaintainCost`/`startOfTurn` 默认兜底、`battle.js` 影子模仿预览兜底同步；影缝维持仍 6/回合）。③ `main.js` 帮助面板补充「维持消耗：影子模仿术 4 点/回合、影子扩张术 6 点/回合」。④ `tools/test_core.js` 更新 `runShikamaruTests`/`runBalanceRulesTests` 旧断言为 4/6，并在 `runBalanceRulesTests` 末尾新增锁定断言：22 个角色初始查克拉 +8 枚举、满蓝分身/0 蓝单位不变、初始 ≤ maxChakra、影子模仿/扩张描述与 `drainPerTurn` 为 4/6。⑤ 验证：`node --check` 全绿；`node tools/test_core.js` 全过（三章 60 场模拟 60/60、60/60、60/60）；无头 Edge 实测 419/419 资源无报错，`UNIT_DEFS` 数值与战斗内 `Core.startOfTurn` 实际扣蓝（影子模仿 -4、影子扩张 -6）均符合预期。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
