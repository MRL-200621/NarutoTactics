# -*- coding: utf-8 -*-
"""同步 2026-12-23 佐助黑装束千鸟两段动画替换文档。"""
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

## 附：2026-12-23 佐助「黑装束」千鸟两段动画替换

- **素材（`work/build_sasuke_black_chidori_assets.py`）**：用户提供 `忍界战旗素材/佐助/千鸟蓄力[黑装束].gif`（177×117，64 帧，30ms/帧，1920ms，绿幕 `(0,153,0)`）与 `千鸟终结[黑装束].gif`（212×121，29 帧，30ms/帧，870ms，绿幕），沿用 `key_green` 逐像素抠绿并断言无绿色残留、原像素不缩放、保留 GIF 原画布：
  - `sasuke_black_seal`：素材人物原为**面朝左**，按项目动作条统一朝右规范逐帧 `FLIP_LEFT_RIGHT` 镜像；人物位于源画布 x=78..103、脚底 y=89，镜像后脚底中心 x=176-90.5=85.5 → `anchor:[85.5,89]`、`ch:86`（人物 43px×scale2）。
  - `sasuke_black_chidori_finish`：与原色 `千鸟终结.gif`（205×115）内容完全一致、整体平移 (+5,+6)（脚本校验末帧轮廓对齐 IoU=1.0000）；`anchor` 由原色 `[110,78]` 同步平移为 `[115,84]`、`ch:86`。
  - 原色 `sasuke_seal` / `sasuke_chidori_finish` 不动；`assets.js` 注册两条，重跑 `gen_assetmeta.py`（元数据 273→275，资源总数 434→**436**）。
- **皮肤映射与演出**：
  - `UNIT_SKINS.sasuke.black.strips` 追加 `sasuke_seal → sasuke_black_seal`、`sasuke_chidori_finish → sasuke_black_chidori_finish`（黑装束现共映射 11 条；旧体术连段 `sasuke_dash_kick/flip_kick` 仍共用原素材）。
  - `battle.js performChidoriRush`：两段动作名改由 `Core.skinStripOf(actor, 'sasuke_seal' / 'sasuke_chidori_finish')` 解析；蓄力时长取对应 meta 的总时长——原色结印 400ms 不变，黑装束完整播放 64 帧蓄力 1920ms（`hold:true` 定格到奥义图结束，长蓄力中段追加一声 `synth_lightning`），之后仍衔接原奥义图 `cutin_chidori`（未提供黑装束奥义图）。
  - 落点烟雾公式改为以 anchor 为基准的固定偏移 `(-82, -5)`（`spawnX = tcx - 82*sc*dir`、`spawnY = tBase - 5*sc`）：原色 28-110 / 73-78 与黑装束 33-115 / 79-84 的相对偏移完全相同，两者通用；终结段命中时刻仍为 190ms。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（皮肤测试更新为 11 条映射，新增黑装束两条的尺寸/帧数/总时长/anchor/ch/PNG/assetmeta 断言、`performChidoriRush` 经 `skinStripOf` 取条与 anchor 相对偏移断言、构建脚本镜像与双 GIF 导入检查；三章 60 场模拟通过）；无头 Edge `_tmp/sasuke_black_chidori_browser_test.js`：436/436 资源 0 失败；原色皮肤流程不变（`sasuke_seal`→cutin→`sasuke_chidori_finish`）；黑装束流程 `sasuke_black_seal`（约 1.92s，含奥义图）→ `sasuke_black_chidori_finish`（29 帧）→ 伤害结算、查克拉 100→68、冷却 2、演完回原格无残留 pose/anim、无报错；`_tmp/sasuke_black_chidori_left_test.js` 验证敌人位于左侧时蓄力镜像朝左、终结反向奔袭命中正常。截图 `screenshots/499_black_chidori_seal_charge.png`、`500_black_chidori_seal_charge2.png`、`501_black_chidori_cutin.png`、`502_black_chidori_finish_impact.png`、`503_black_chidori_finish_end.png`、`504_black_chidori_seal_left.png`、`505_black_chidori_finish_left.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

# ---------------- AGENT_HANDOFF ----------------
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '资源加载总数：**434 / 434**', '资源加载总数：**436 / 436**', 'resource total')
s = rep(s, '（含 2026-12-23 佐助皮肤「黑装束」9 条动作条', '（含 2026-12-23 佐助皮肤「黑装束」千鸟两段融合动画 `sasuke_black_seal` / `sasuke_black_chidori_finish`；佐助皮肤「黑装束」9 条动作条', 'resource detail')
s = rep(s, '- 最新截图编号：`498`', '- 最新截图编号：`505`', 'shot number')
s = rep(s, '`README.md` 约 1243 行。', '；**2026-12-23 黑装束千鸟两段**：499/500 蓄力雷球凝聚、501 奥义图、502 千鸟终结命中、503 收势、504 朝左蓄力镜像、505 朝左终结；`README.md` 约 1268 行。', 'readme lines')
s = rep(s, '（当前 434/434）', '（当前 436/436）', 'line321 total')
s = s.rstrip() + "\n- 2026-12-23 **佐助皮肤「黑装束」千鸟两段动画替换**：用户提供 `佐助/千鸟蓄力[黑装束].gif`（177×117，64 帧 30ms=1920ms，绿幕）与 `千鸟终结[黑装束].gif`（212×121，29 帧 30ms=870ms，绿幕）。`work/build_sasuke_black_chidori_assets.py` 复用 `key_green` 抠绿并断言 0 绿色残留：① `sasuke_black_seal` 逐帧水平镜像（素材人物朝左→统一朝右），anchor `[85.5,89]`（镜像后脚底中心 176-90.5，脚底基线 y=89）、ch 86；② `sasuke_black_chidori_finish` 与原色 `千鸟终结.gif` 内容整体平移 (+5,+6)（末帧轮廓 IoU=1.0000），anchor `[115,84]`、ch 86；原色两条不动。`assets.js` 注册两条，`gen_assetmeta.py` 273→275，资源 434→436。`data.js` `UNIT_SKINS.sasuke.black.strips` 追加 `sasuke_seal:'sasuke_black_seal'`、`sasuke_chidori_finish:'sasuke_black_chidori_finish'`（共 11 条映射；dash/flip 仍共用）。`battle.js performChidoriRush`：seal/finish 名称经 `Core.skinStripOf` 解析，蓄力时长取对应 meta（原色 400ms 不变、黑装束 1920ms 全播，hold 至奥义图结束，长蓄力 45% 处补 `synth_lightning`），cutin 仍 `cutin_chidori`，落点烟雾改为 anchor 相对偏移 `tcx - 82*sc*dir` / `tBase - 5*sc`（原色与黑装束一致），命中 190ms 不变。验证：`node --check` 全绿；`test_core` 全过（皮肤映射 11 条、两条黑装束几何/时长/anchor/ch/PNG/assetmeta、performChidoriRush skinStripOf 与偏移断言、构建脚本镜像与导入、三章 60 场模拟通过）；无头 Edge `_tmp/sasuke_black_chidori_browser_test.js`：436/436 0 失败，原色流程不变，黑装束 sasuke_black_seal(约1.92s)→cutin→sasuke_black_chidori_finish 伤害/查克拉 100→68/cd2/回原位/无残留/无报错；`_tmp/sasuke_black_chidori_left_test.js` 朝左蓄力镜像+反向奔袭命中正常；截图 499~505；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
