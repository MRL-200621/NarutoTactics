# -*- coding: utf-8 -*-
"""同步凝聚查克拉动作白名单 / 乌鸦傀儡待机 / 再不斩躯干中心锚点文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def patch_line(lines, prefix, fn):
    for i, l in enumerate(lines):
        if l.startswith(prefix):
            new = fn(l)
            assert new != l, 'no change: ' + prefix[:60]
            lines[i] = new
            return
    raise AssertionError('line not found: ' + prefix[:80])


# ============================================================ README.md
p = ROOT + 'README.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
patch_line(lines, '| `W`（或 `Q`） |', lambda l: '| `W`（或 `Q`） | 凝聚查克拉（原「待机」；不释放忍术，额外恢复 12 点查克拉；仅勘九郎/大蛇丸/小李/小樱/鸣人/宁次/白/井野/鹿丸/我爱罗/雏田/志乃/再不斩会播放结印或蓄力动作，其余角色保持站立待机；勘九郎的乌鸦傀儡显示为「待机」且不恢复查克拉） |')
patch_line(lines, '**查克拉（2026-12-21 平衡调整）**', lambda l: l.replace(
    '选择后角色会播放一次结印 / 蓄力动作（没有对应动作条的角色保持正常待机）。',
    '仅指定 13 名角色（勘九郎、大蛇丸、小李、小樱、鸣人、宁次、白、井野、鹿丸、我爱罗、雏田、志乃、再不斩，含其形态/分身）会播放一次结印 / 蓄力动作，其余角色保持站立待机；勘九郎的乌鸦傀儡按钮为「待机」且不恢复查克拉。'))

# Replace old appendix action bullets (lines starting with those prefixes)
for pref, fn in [
    ('  - 优先播放角色专用 `sprite.cast` 动作条（如鸣人 `naruto_cast`、卡卡西 `kakashi_cast`', lambda l:
        '  - **白名单 `GATHER_CAST_KEYS`（2026-12-21 收敛）**：仅勘九郎（`kankuro`）、大蛇丸（`orochimaru` / `orochimaru_grass`）、小李（`lee`）、小樱（`sakura`）、鸣人（`naruto` / `clone`）、宁次（`neji`）、白（`haku`）、井野（`ino`）、鹿丸（`shikamaru`）、我爱罗（`gaara` / `gaara_beast` / `gaara_boss`）、雏田（`hinata`）、志乃（`shino` / `shino_clone`）、再不斩（`zabuza` / `zabuza_clone` / `zabuza_clone_story`）播放其 `sprite.cast` 结印/蓄力动作（如鸣人 `naruto_cast`、小樱 `sakura_heal`、我爱罗 `gaara_cast` / `gaara_beast_cast`、李洛克 `lee_cast`、再不斩 `zabuza_dragon` 等）；**其余角色一律不播放任何动作，保持站立待机**（佐助、卡卡西、丁次、牙、手鞠、音忍三人组、兜、鬼鲛、鼬、雾隐/音忍杂兵、赤胴铠、木桩等）；'),
    ('  - 若 `sprite.cast` 缺失或与待机相同（如佐助）', lambda l:
        '  - 勘九郎的乌鸦傀儡 `karasu`（`isPuppet`）：按钮显示为 **「待机」**，副标题「结束行动」，凝聚/待机时不恢复查克拉（`maxChakra=0` 且 `isPuppet` 跳过加蓝），日志为「原地待机」，不播放任何动作；'),
    ('  - 仍没有可用结印/蓄力动作条的角色（雾隐/音忍杂兵', lambda l:
        '  - 动作播放一次（`loop:false`），`doWait` 等待其时长（限制在 280~1500ms）后再结束行动；不改变查克拉数值与回合流程；'),
]:
    patch_line(lines, pref, fn)
# remove duplicated old action-timing bullet (keep first occurrence)
_seen_timing = False
_new_lines = []
for l in lines:
    if l.startswith('  - 动作播放一次（`loop:false`）'):
        if _seen_timing:
            continue
        _seen_timing = True
    _new_lines.append(l)
lines = _new_lines
s = '\n'.join(lines).rstrip() + """

---

## 附：2026-12-21 凝聚查克拉动作白名单 + 乌鸦傀儡待机 + 再不斩躯干中心锚点

- **凝聚查克拉动作白名单（`battle.js GATHER_CAST_KEYS`）**：仅保留以下 13 名角色（含其形态/分身）在凝聚查克拉时的结印 / 蓄力动作：**勘九郎、大蛇丸（含草忍伪装形态）、小李、小樱、鸣人（含影分身）、宁次、白、井野、鹿丸、我爱罗（常态 / 尾兽化 / 首领）、雏田、志乃（含虫分身）、再不斩（含水分身）**。其余角色（佐助、卡卡西、丁次、牙、手鞠、音忍三人组、兜、鬼鲛、鼬、雾隐/音忍杂兵、赤胴铠、木桩、乌鸦傀儡等）选择凝聚查克拉时**不播放任何动作，保持站立待机**。`chargeStrip(u)` 先检查白名单，再取 `sprite.cast`（存在且不同于 idle），否则返回 null；查克拉 +12 与结束行动的效果不变。
- **勘九郎的乌鸦傀儡（`karasu`，`isPuppet`）**：行动栏按钮由「凝聚查克拉」改为 **「待机」**，副标题「结束行动」；`doWait` 跳过查克拉恢复（`u.maxChakra && !puppet` 才加蓝，且 `karasu.maxChakra=0`），日志显示「我 傀儡·乌鸦 原地待机，调整呼吸。」，不播放任何结印/待机动作（保持站立待机）。
- **再不斩躯干中心锚点（斩首大刀偏置修正）**：原 `raw_canvas` 锚点取所有不透明像素包围盒中心，被巨大的斩首大刀拉偏（如待机旧 `anchor.x=45.5`，实际躯干中心约 34；移动旧 78，实际 96；攻击旧 107，实际逐帧 89~114）。新增逐帧 **`anchors`** 元数据：对每个 Zabuza 动作条逐帧检测暖色像素（皮肤/褐色背心/绑带：`R>G && R>B+12`，自动排除蓝灰大刀/水花/蓝裤）取 x 中位数作为躯干中心，保留原脚底 anchor y；`drawUnitSprite` 与 `drawDeaths` 优先读取 `meta.anchors[f]`（翻转仍以格子中心为轴），使每帧躯干中心都落在格子中心。修正数据：`zabuza_idle` `[35,34,33]`、`zabuza_move` `[96]`、`zabuza_attack` `[89,107,114,104,91,92,92]`、`zabuza_hurt` `[75,49,45]`、`zabuza_dragon` / `zabuza_clone_cast` `[44×4]`、`zabuza_prison` `[51,52,53,53]`、`zabuza_mist` `[33,34,34,34,34]`。脚本：`work/fix_zabuza_torso_anchor.py`（可重复运行），并已合入 `tools/prepare_assets.py`（`TORSO_CENTER_STRIPS` + `torso_center_x()`）与 `tools/gen_assetmeta.py`（透传 `anchors`），重新生成 `js/assetmeta.js`。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runUserAlignedStripTests` 新增 8 条 Zabuza 动作逐帧 `anchors` 断言、`meta.anchors` 使用与 prepare_assets 保留断言；`runBalanceRulesTests` 新增 `GATHER_CAST_KEYS` 与傀儡待机断言；三章 60 场模拟 60/60、60/60、60/60）；无头 Edge `_tmp/gather_allow_browser_test.js`：白名单 20 个 key 全部命中且 `excludedOk=true`（其余全部返回 null）；勘九郎播放 `kankuro_skill` 且查克拉 30→42；乌鸦傀儡按钮「待机/结束行动」、查克拉 0→0、无动作；再不斩播放 `zabuza_dragon` 且首帧 anchor `[44,69]`；雾隐忍者 `chargeStrip=null` 保持待机，全程无 JS 报错。截图：`screenshots/474_karasu_wait_button.png`（乌鸦傀儡「待机」按钮）、`screenshots/475_zabuza_torso_center.png`（再不斩待机时躯干居中于格子）、`screenshots/476_zabuza_gather_cast.png`（再不斩凝聚查克拉结印）。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

# ============================================================ AGENT_HANDOFF.md
p = ROOT + 'AGENT_HANDOFF.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
patch_line(lines, '- 最新截图编号：', lambda l: l
    .replace('最新截图编号：`473`', '最新截图编号：`476`')
    .replace('；**凝聚查克拉 / 鸣人白边闪烁**：472 行动栏「凝聚查克拉」按钮、473 鸣人凝聚查克拉结印（+12 查克拉）；`README.md` 约 1172 行。',
             '；**凝聚查克拉 / 鸣人白边闪烁**：472 行动栏「凝聚查克拉」按钮、473 鸣人凝聚查克拉结印（+12 查克拉）；**动作白名单 / 乌鸦待机 / 再不斩躯干中心**：474 乌鸦傀儡「待机」按钮、475 再不斩待机躯干居中、476 再不斩凝聚查克拉结印；`README.md` 约 1185 行。'))
# update old gather bullet stale claims
for i, l in enumerate(lines):
    if l.startswith('- 2026-12-21 **「待机」更名「凝聚查克拉」+ 结印/蓄力动作 + 鸣人结印白边闪烁**'):
        l = l.replace('③ `battle.js` 新增 `chargeStrip(u)`：凝聚查克拉时优先播放 `u.sprite.cast`（需 meta 存在且不同于 idle）；否则回退到技能组中第一个 `anim:\'cast\'` 且有独立 strip 的技能动作条（佐助 `cast=idle` → `sasuke_fireball`）；都没有则返回 null 保持正常待机。',
                      '③ `battle.js` 新增 `chargeStrip(u)`：**仅白名单 `GATHER_CAST_KEYS`**（勘九郎、大蛇丸含草忍形态、小李、小樱、鸣人含影分身、宁次、白、井野、鹿丸、我爱罗含尾兽化/首领、雏田、志乃含虫分身、再不斩含水分身）在凝聚查克拉时播放 `u.sprite.cast`（需 meta 存在且不同于 idle）；其余角色一律返回 null，保持站立待机。勘九郎的乌鸦傀儡等 `isPuppet` 单位按钮显示「待机」、日志为原地待机且不恢复查克拉。')
        l = l.replace('鸣人播 `naruto_cast` +12 查克拉、佐助回退 `sasuke_fireball`、小樱 `sakura_heal`、雾隐忍者 null 保持待机', '鸣人播 `naruto_cast` +12 查克拉、小樱 `sakura_heal`、佐助/雾隐忍者 null 保持待机')
        lines[i] = l
        break
s = '\n'.join(lines).rstrip() + "\n- 2026-12-21 **凝聚查克拉动作白名单 + 乌鸦傀儡待机 + 再不斩躯干中心锚点**：① `battle.js` 新增 `GATHER_CAST_KEYS` 白名单：仅 `kankuro, orochimaru, orochimaru_grass, lee, sakura, naruto, clone, neji, haku, ino, shikamaru, gaara, gaara_beast, gaara_boss, hinata, shino, shino_clone, zabuza, zabuza_clone, zabuza_clone_story` 允许 `chargeStrip` 返回 `sprite.cast`，其余角色（佐助、卡卡西、丁次、牙、手鞠、音忍三人组、兜、鬼鲛、鼬、杂兵、赤胴铠、木桩、乌鸦傀儡等）一律返回 null，凝聚查克拉保持站立待机。② 乌鸦傀儡 `karasu`（`isPuppet`）：`drawActionBar` 按钮标签 `puppetWait ? '待机' : '凝聚查克拉'`、副标题「结束行动」；`doWait` 中 `const puppet = !!u.isPuppet`，仅 `u.maxChakra && !puppet` 时 +12 查克拉，日志「原地待机」，`cs = puppet ? null : chargeStrip(u)`，不播放动作。③ 再不斩斩首大刀致包围盒中心偏移：`fix_zabuza_torso_anchor.py` 逐帧取暖色像素（皮肤/褐色背心/绑带：`R>G && R>B+12`，排除蓝灰大刀/水花/蓝裤）x 中位数作为躯干中心，写入每帧 `anchors`（保留原脚底 y；整体 `anchor.x` 取均值）。`drawUnitSprite` 与 `drawDeaths` 优先使用 `meta.anchors[f]`；`gen_assetmeta.py` 透传 `anchors`；`prepare_assets.py` 新增 `TORSO_CENTER_STRIPS` + `torso_center_x()` 以在重新导入时保持同样规则。数据：idle `[35,34,33]`、move `[96]`、attack `[89,107,114,104,91,92,92]`、hurt `[75,49,45]`、dragon/clone_cast `[44×4]`、prison `[51,52,53,53]`、mist `[33,34,34,34,34]`。④ 测试：`runUserAlignedStripTests` 锁定 8 条 Zabuza 动作逐帧 anchors、`meta.anchors` 使用（>=2 处）与 prepare_assets 保留逻辑；`runBalanceRulesTests` 锁定 `GATHER_CAST_KEYS`、傀儡待机文案与不加蓝条件；`node --check` 全绿、`node tools/test_core.js` 全过（三章 60 场模拟 60/60、60/60、60/60）。无头 Edge `_tmp/gather_allow_browser_test.js`：白名单 20 个 key 全部命中且其余返回 null；勘九郎 `kankuro_skill` +12 查克拉；乌鸦按钮「待机/结束行动」、查克拉 0→0、无动作；再不斩 `zabuza_dragon` 首帧 anchor `[44,69]`；雾隐忍者 null；无 JS 报错；截图 474/475/476。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
