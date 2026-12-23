# -*- coding: utf-8 -*-
"""同步 2026-12-23 黑装束千鸟同步特写 + 专属奥义图 / 写轮眼奥义图 文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


# ---------------- README ----------------
p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + """

---

## 附：2026-12-23 黑装束千鸟同步特写 + 专属奥义图 / 写轮眼奥义图

- **新增奥义图素材**（原像素复制到 `assets/img/cutins/`，不缩放）：
  - `cutin_chidori_black.png` ← `忍界战旗素材/佐助/千鸟奥义图[黑装束]_square/千鸟奥义图[黑装束]_0.png`（276×83 RGBA）
  - `cutin_sharingan_black.png` ← `忍界战旗素材/佐助/写轮眼奥义图.png`（259×83 RGBA）
  - `assets.js` CUTINS 注册两张（资源总数 436→**438**）；`data.js CUTINS` 新增 `cutin_chidori_black`（奥义 · 千鸟 / 宇智波佐助，蓝 `#59c8ff`）与 `cutin_sharingan_black`（写轮眼·开 / 宇智波佐助，红 `#ff5a5a`）；`drawCutin` infoW 分别设为 700 / 560。
- **皮肤专属奥义图映射**：`UNIT_SKINS.sasuke.black.cutins = { cutin_chidori: 'cutin_chidori_black', s_sharingan: 'cutin_sharingan_black' }`；`Core.applySkin` 复制到 `unit.skinCutins`（原色为 null）；`battle.js` 新增 `cutinIdFor(actor, sk)`（先按技能 id 命中新增特写，再按基础 `cutin` id 替换），通用 `performSkill` 路径与 `performChidoriRush` 均改用它。效果：
  - 黑装束·千鸟：奥义图替换为黑装束特写 `cutin_chidori_black`；原色仍为 `cutin_chidori`。
  - 黑装束·写轮眼·开：新增专属特写 `cutin_sharingan_black`（原色仍无特写，直接结印+眼部特效）。
- **黑装束千鸟演出时序（`performChidoriRush`）**：
  - 长蓄力（`sealDur > 900`，黑装束 64 帧 1920ms）：**蓄力动画与奥义特写同时开始**（`actor.anim = sasuke_black_seal` 后立即 `await playCutin(cutId)`，不再先等蓄力播完）；特写（1450ms）结束立即进入 `sasuke_black_chidori_finish` 奔袭段（实测蓄力开始 907ms、特写同帧开始、终结 2382ms 开始，早于蓄力结束 2827ms）。`noCutin` 时退回等蓄力播完。
  - 原色（6 帧结印 400ms）：保持「结印播完并定格 → 奥义图 → 千鸟终结」不变。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（新增黑装束 cutins 映射/CUTINS 数据/两张 PNG 尺寸 276×83、259×83/applySkin 复制 skinCutins/cutinIdFor 接线/长蓄力分支 playCutin 先于 sleep 且终结紧随特写断言；三章 60 场模拟通过）；无头 Edge `_tmp/sasuke_black_cutin_browser_test.js`：438/438 资源 0 失败；黑装束千鸟 `sealAt=907, cutinAt=907`（同步开始），`finishAt=2382`（早于蓄力结束 2827），伤害/查克拉 100→68/冷却 2/回原位/无报错；黑装束写轮眼·开播 `cutin_sharingan_black` 后正常结印并获得 3 增益；原色千鸟仍 `sasuke_seal` 400ms 后播 `cutin_chidori`，原色写轮眼无特写。截图 `screenshots/506_black_chidori_cutin_sync.png`、`507_black_chidori_finish_after_sync.png`、`508_black_sharingan_cutin.png`、`509_black_sharingan_cast_after_cutin.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

# ---------------- AGENT_HANDOFF ----------------
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '资源加载总数：**436 / 436**', '资源加载总数：**438 / 438**', 'resource total')
s = rep(s, '（含 2026-12-23 佐助皮肤「黑装束」千鸟两段融合动画', '（含 2026-12-23 黑装束专属奥义图 `cutin_chidori_black` / `cutin_sharingan_black`；佐助皮肤「黑装束」千鸟两段融合动画', 'resource detail')
s = rep(s, '- 最新截图编号：`505`', '- 最新截图编号：`509`', 'shot number')
s = rep(s, '`README.md` 约 1257 行。', '；**2026-12-23 黑装束同步特写/专属奥义图**：506 千鸟蓄力+黑装束奥义图同步、507 特写后直接千鸟终结、508 黑装束写轮眼奥义图、509 特写后结印与增益；`README.md` 约 1282 行。', 'readme lines')
s = rep(s, '（当前 436/436）', '（当前 438/438）', 'line321 total')
s = s.rstrip() + "\n- 2026-12-23 **黑装束千鸟同步特写 + 专属奥义图 / 写轮眼奥义图**：新增 `assets/img/cutins/cutin_chidori_black.png`（←`佐助/千鸟奥义图[黑装束]_square/千鸟奥义图[黑装束]_0.png` 276×83）与 `cutin_sharingan_black.png`（←`佐助/写轮眼奥义图.png` 259×83），原像素复制；`assets.js` CUTINS 注册（资源 436→438）；`data.js` CUTINS 新增 `cutin_chidori_black`（奥义 · 千鸟 蓝）与 `cutin_sharingan_black`（写轮眼·开 红）；`UNIT_SKINS.sasuke.black.cutins = { cutin_chidori:'cutin_chidori_black', s_sharingan:'cutin_sharingan_black' }`；`core.js applySkin` 复制 `unit.skinCutins`；`battle.js` 新增 `cutinIdFor(actor, sk)` 并用于通用 `performSkill` 与 `performChidoriRush`、`drawCutin` infoW 700/560。`performChidoriRush` 长蓄力分支（`sealDur > 900`，黑装束 1920ms）改为蓄力与奥义图同步开始、特写（1450ms）结束直接切终结段（不等蓄力播完；noCutin 才等蓄力）；原色 400ms 结印后特写流程不变。验证：`node --check` 全绿；`test_core` 全过（cutins 映射、CUTINS、PNG 尺寸、applySkin、cutinIdFor、长蓄力分支顺序断言；三章 60 场模拟通过）；无头 Edge `_tmp/sasuke_black_cutin_browser_test.js`：438/438 0 失败，黑装束 `sealAt=907 cutinAt=907 finishAt=2382`（蓄力结束 2827），伤害/查克拉 100→68/cd2/回原位/无报错；黑装束写轮眼播 `cutin_sharingan_black` 后 `sasuke_black_cast` 并获得 3 增益；原色写轮眼无特写、千鸟保持 400ms 结印→`cutin_chidori`；截图 506~509；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
