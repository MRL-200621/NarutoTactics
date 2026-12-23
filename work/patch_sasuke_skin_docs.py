# -*- coding: utf-8 -*-
"""同步 2026-12-23 佐助皮肤「黑装束」文档。"""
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

## 附：2026-12-23 佐助皮肤「黑装束」

- **素材与切片（`work/build_sasuke_black_skin_assets.py`）**：用户提供 `D:\\BaiduNetdiskDownload\\忍界战旗素材\\佐助\\佐助黑衣.png`（703×704，粉底 `[255,127,199]`，与原色 `佐助.png` 同模板同版式）。`sheet_slice.py --src 佐助黑衣.png --out work/sasuke_black/slice` 得 6 个动作块（action_0 4 帧 / action_1 **5 帧** / action_2 5 帧 / action_3 2 帧 / action_4 22 帧 / action_5 16 帧）。按与原色完全相同的动作块映射重组 9 条，`auto_align`（朝向 auto 判定 `right`、未镜像；move 用重心锚点，其余地面锚点）输出 `sasuke_black_*`（原像素不缩放）：
  - `sasuke_black_idle` 4 帧 820ms、`sasuke_black_attack` **5 帧 540ms**（黑衣表 Attack 行只画了 5 帧、缺原色第 6 帧收势；末帧时长 70→190ms 补齐总时长，攻击前摇 130ms 与总时长与原色一致）、`sasuke_black_cast` 5 帧 750ms、`sasuke_black_hurt` 2 帧 340ms、`sasuke_black_move` 8 帧 570ms；
  - `sasuke_black_lion1` 7 帧 540ms、`sasuke_black_lion2` 5 帧 410ms、`sasuke_black_lion3` 10 帧 870ms、`sasuke_black_fireball` 8 帧 540ms。
  - 原色 `sasuke_*` 动作条不动；奥义（`sasuke_seal` / `sasuke_chidori_finish`）与体术连段旧演出（`sasuke_dash_kick` / `sasuke_flip_kick`）不在动作表内，黑装束下继续共用原素材。
  - `assets.js` UNITS 注册 9 条，重跑 `tools/gen_assetmeta.py`（元数据 264 → 273，资源总数 425 → **434**）。
- **皮肤系统（只换动作贴图，技能与数值完全不变）**：
  - `data.js` 新增 `UNIT_SKINS.sasuke = { default: 原色装束, black: 黑装束 }`，`black.strips` 把 9 个原动作条名一一映射到 `sasuke_black_*`；`Core.applySkin(unit, skinId)` 复制 `unit.sprite` 后替换 idle/move/hurt/attack/cast（不修改共享的 `UNIT_DEFS.sasuke.sprite`），记录 `unit.skin/skinName/skinStrips`；`Core.skinStripOf(unit, name)` 供技能专属条映射（未映射如 `sasuke_seal` 原样返回）。
  - `Core.createBattle` 读取 `chapter.skins[key]`（或英雄/敌人条目的 `skin` 字段）对双方单位应用；`Battle.addUnit` 剧情中途入场单位同样应用。
  - `battle.js`：`skillStrip` 返回值经 `Core.skinStripOf` 映射（豪火球等 `strip` 技能自动换黑装束条）；`performLionCombo` 三段分别用 `Core.skinStripOf(actor, 'sasuke_lion1/2/3')`；普攻/写轮眼·开/移动/受击/待机走 `unit.sprite` 已替换的条；千鸟的结印与终结条不在映射表内，仍是原素材。
- **切换入口与存档**：`save.sasukeSkin`（`'default'` / `'black'`，读档/写档保留）；标题页右上角、章节选择、练习选人、对战选人各有「佐助皮肤：原色/黑装束」按钮（`drawSkinToggle` / 动作 `skinSasuke` → `cycleSasukeSkin`），全局装备，剧情/练习/对战/重玩旧章均生效；`Game.startBattle` 把装备的皮肤注入章节副本 `skins: { sasuke }`。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runUserAlignedStripTests` 新增皮肤断言：9 条映射一一对应、帧数/总时长与原色每行一致、PNG 尺寸与 meta 一致、无缩放、`createBattle` 应用后技能/数值与原色完全一致且不污染共享 `def.sprite`、`skinStripOf` 映射与千鸟共用条、main/assets 接线；三章 60 场模拟通过）；无头 Edge `_tmp/sasuke_skin_browser_test.js`：434/434 资源无失败、点击标题皮肤按钮切换并写入 localStorage、练习/对战/章节选择页均有切换按钮、黑装束单位 `sprite` 全部为 `sasuke_black_*` 而技能/数值一致、写轮眼·开播 `sasuke_black_cast`、普攻播 `sasuke_black_attack`、豪火球播 `sasuke_black_fireball` 并灼烧、狮子连弹依次播 `sasuke_black_lion1/2/3` 四段伤害后回原格、千鸟依次播 `sasuke_seal`（共用）→ `sasuke_chidori_finish`（共用）命中正常、无 JS 报错。截图 `screenshots/488_skin_title_default.png`、`489_skin_title_black.png`、`490_skin_practice_select.png`、`491_skin_color_idle.png`、`492_skin_black_idle.png`、`493_skin_black_sharingan_cast.png`、`494_skin_black_attack.png`、`495_skin_black_fireball.png`、`496_skin_black_lion1.png`、`497_skin_black_lion3.png`、`498_skin_black_chidori.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

# ---------------- AGENT_HANDOFF ----------------
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '资源加载总数：**425 / 425**', '资源加载总数：**434 / 434**', 'resource total')
s = rep(s, '（含 2026-12-22 佐助新形象 9 条动作条', '（含 2026-12-23 佐助皮肤「黑装束」9 条动作条 `sasuke_black_idle/attack/cast/hurt/move/lion1/lion2/lion3/fireball`；2026-12-22 佐助新形象 9 条动作条', 'resource detail')
s = rep(s, '- 最新截图编号：`487`', '- 最新截图编号：`498`', 'shot number')
s = rep(s, '`README.md` 约 1210 行。', '；**2026-12-23 佐助皮肤黑装束**：488 标题原色、489 标题黑装束、490 练习选人皮肤按钮、491 原色待机、492 黑装束待机、493 黑装束写轮眼·开结印、494 黑装束普攻、495 黑装束豪火球、496/497 黑装束狮子连弹、498 黑装束千鸟（共用原素材）；`README.md` 约 1250 行。', 'readme lines')
s = rep(s, '（当前 421/421）', '（当前 434/434）', 'line321 total')
s = s.rstrip() + "\n- 2026-12-23 **佐助皮肤「黑装束」**：素材 `忍界战旗素材/佐助/佐助黑衣.png`（703×704 粉底，同 `佐助.png` 模板）。`sheet_slice.py` 切得 6 块（action_0 4 / action_1 **5** / action_2 5 / action_3 2 / action_4 22 / action_5 16）；`work/build_sasuke_black_skin_assets.py` 沿用原色块映射 + `auto_align`（facing right/medium，未镜像；move=centroid）输出 9 条 `sasuke_black_*`（idle 820ms、attack 5 帧 540ms（黑衣表缺原色第 6 帧收势，末帧 190ms 补时）、cast 750ms、hurt 340ms、move 570ms、lion1 540ms、lion2 410ms、lion3 870ms、fireball 540ms），原色条不动；`assets.js` 注册 9 条、`gen_assetmeta.py` 264→273、资源 425→434。`data.js` 新增 `UNIT_SKINS.sasuke.{default,black}`（black.strips 9 条一一映射；奥义 seal/finish 与旧体术连段 dash/flip 不在表内共用原素材）；`core.js` `Core.applySkin`（复制 sprite 后替换 idle/move/hurt/attack/cast，不改共享 def.sprite；记录 skin/skinName/skinStrips）、`Core.skinStripOf`，`createBattle`（`chapter.skins[key]` 或条目 `skin`，双方）与 `Battle.addUnit` 应用；`battle.js` `skillStrip` 经 `skinStripOf` 映射、`performLionCombo` 用 `Core.skinStripOf(actor,'sasuke_lion1/2/3')`；`main.js` `save.sasukeSkin`（load/persist）、`sasukeSkinId/cycleSasukeSkin/drawSkinToggle`、动作 `skinSasuke`、`startBattle` 注入 `skins:{sasuke}`，标题/章节选择/练习/对战页右上角切换按钮。技能与数值完全不变。验证：`node --check` 全绿；`test_core` 全过（新增皮肤断言：9 条映射/帧数/总时长/meta/PNG/不缩放、createBattle 应用后技能数值与原色一致且不污染 def.sprite、千鸟共用条、main/assets 接线；三章 60 场模拟通过）；无头 Edge `_tmp/sasuke_skin_browser_test.js`：434/434 资源 0 失败、标题按钮切换写 localStorage、三页均有切换按钮、黑装束 idle/attack/cast/fireball/lion1-3 均播黑条且伤害/buff/浮空/回位正常、千鸟 seal→finish 共用原素材命中正常、无报错；截图 488~498；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
