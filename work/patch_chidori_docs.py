# -*- coding: utf-8 -*-
"""同步 2026-12-22 佐助奥义·千鸟融合演出文档。"""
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
patch_line(lines, '| 奥义·千鸟 | 32 | 2 |', lambda l: '| 奥义·千鸟 | 32 | 2 | 射程 1-2，235% 伤害，暴击 +30%，无视 40% 防御；**佐助原地结印（`sasuke_seal` ← 结印.gif）→ 奥义图 → 瞬移至敌人身前 → 千鸟终结.gif（`sasuke_chidori_finish`，人物与特效融合，已抠绿幕）奔袭命中**，不再额外播放千鸟特效（原「奥义·千鸟锐枪」按剧情时期改回千鸟；**第一章暂不开放**） |')
patch_line(lines, '| 宇智波佐助 | 待机 | 跑 | 砍2（旧素材） |', lambda l: l.replace(
    '奥义·千鸟 → 千鸟（第一章暂不开放）',
    '奥义·千鸟 → 原地结印（结印.gif）+ 奥义图 + 瞬移 + 千鸟终结.gif 奔袭（融合人物与特效，无额外特效；第一章暂不开放）'))
patch_line(lines, '| `fx_chidori_ult` |', lambda l: l.replace(
    '| 佐助 奥义·千鸟 |',
    '| 历史素材（2026-12-22 起佐助奥义改为融合动作条 `sasuke_chidori_finish`，不再播放此 FX） |'))
s = '\n'.join(lines).rstrip() + """

---

## 附：2026-12-22 佐助奥义·千鸟改为「原地结印 → 奥义图 → 瞬移 → 千鸟终结」融合演出

用户手动把千鸟的人物动作与雷遁特效融合成两段 GIF（`结印.gif`、`千鸟终结.gif`），认为手持特效类忍术把动作与特效分开播放很割裂，要求按新流程演出且不再额外播放千鸟特效：

- **素材导入（`work/build_sasuke_chidori_assets.py`）**：
  - `佐助/结印.gif` → `sasuke_seal`：26×43，6 帧，时长 `[60,60,100,60,60,60]` ms（400ms），透明底，保留原画布（默认底边中点对齐脚底，与 `sasuke_idle` 一致）。
  - `佐助/千鸟终结.gif` → `sasuke_chidori_finish`：205×115，29 帧，每帧 30ms（共 870ms），**逐像素抠除绿幕**（背景 (0,153,0) 与抗锯齿绿色过渡：`G - max(R,B) > 8` 判为绿色污染；强绿直接透明，弱绿按比例降 alpha 并去绿溢色；抠图自检残留绿色主导像素为 0），保留原画布以保留 GIF 自带的冲刺位移；`anchor: [110, 99]` 为闪电冲击点在源图中的位置（对齐敌人格中心），`ch: 86`。
  - `assets.js` 的 `UNITS` 注册两条新动作条，重跑 `tools/gen_assetmeta.py`（资源总数 419 → **421**）。
- **技能与演出（`data.js` / `battle.js`）**：`s_ult` 新增 `special:'chidoriRush'`、`strip:'sasuke_chidori_finish'`，**移除 `fx`**（不再播放 `fx_chidori_ult`）；伤害/消耗/冷却/射程/暴击/破防数值不变。`performChidoriRush` 流程：
  1. **原地结印**：佐助留在原格播放 `sasuke_seal` 完整 400ms（`synth_genjutsu`）。
  2. **奥义图**：结印结束后才 `playCutin('cutin_chidori')`（奥义图 1450ms）。
  3. **瞬移 + 千鸟奔袭**：奥义图结束后，佐助原位置冒烟消失；将 `sasuke_chidori_finish` 的冲击锚点 `[110,99]` 对齐目标格中心（`poses[uid]`，自动按目标方向左右翻转），GIF 第 0 帧躯干位于敌人身前约 2.6 格（源像素 28,73 相对冲击点反推，该处冒烟现身），整段冲刺位移由融合 GIF 自身完成；第 7 帧（约 190ms）闪电爆裂时结算伤害、屏幕震动与命中音效；GIF 收势（至 870ms）后回到原格（状态位置不变）。
  4. 演出中无任何 `fx_chidori*` 额外特效生成（仅瞬移/归位烟雾 `fx_smoke`）；冷却 +1 记账与近身反击规则沿用原近战技能；`executeSkill` 完整链路验证查克拉扣除 32 与冷却正确。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runUserAlignedStripTests` 锁定两条新动作条几何/时长/PNG 尺寸/冲击 anchor [110,99]、`s_ult` 的 `chidoriRush`/无 `fx`/数值不变、`performChidoriRush` 中「结印 → 奥义图 → 千鸟终结」的顺序与无 `fx_chidori` 额外特效、构建脚本保留绿幕抠图；三章 60 场模拟 60/60、60/60、60/60）；无头 Edge `_tmp/chidori_flow_browser_test.js`：421/421 资源、绿幕残留 0 像素；时间线为结印（123ms 采样）→ 奥义图（751ms）→ 千鸟终结（1988ms 采样，`pose.cx` 精确等于敌人格中心 304）→ 命中扣血（2190ms，-91）→ 收势归位；`spawnFx` 记录只有 3 次 `fx_smoke`、无任何 `fx_chidori*`；`executeSkill` 实测查克拉 43→11、冷却 2、回合正常结束，无 JS 报错。截图：`screenshots/477_chidori_seal.png`、`478_chidori_cutin.png`、`479_chidori_rush.png`、`480_chidori_impact.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

# ============================================================ AGENT_HANDOFF.md
p = ROOT + 'AGENT_HANDOFF.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
patch_line(lines, '- 资源加载总数：', lambda l: l
    .replace('**419 / 419**', '**421 / 421**')
    .replace('（含 2026-12-21 第三章两层竞技场 26 张 64×64 地块', '（含 2026-12-22 佐助千鸟融合动作条 `sasuke_seal` / `sasuke_chidori_finish`；2026-12-21 第三章两层竞技场 26 张 64×64 地块'))
patch_line(lines, '- 最新截图编号：', lambda l: l
    .replace('最新截图编号：`476`', '最新截图编号：`480`')
    .replace('；`README.md` 约 1185 行。', '；**佐助千鸟融合演出**：477 原地结印（结印.gif）、478 奥义图、479 千鸟终结.gif 奔袭、480 命中爆裂（无额外特效）；`README.md` 约 1193 行。'))
for i, l in enumerate(lines):
    if l.startswith('- 资源总数 `Assets.loaded === Assets.total`'):
        lines[i] = l.replace('393/393', '421/421')
        break
s = '\n'.join(lines).rstrip() + "\n- 2026-12-22 **佐助奥义·千鸟改为融合素材演出（原地结印 → 奥义图 → 瞬移 → 千鸟终结.gif 奔袭，无额外特效）**：用户手动把千鸟的人物动作与雷遁特效融合为 `佐助/结印.gif`、`佐助/千鸟终结.gif`。① 新增 `work/build_sasuke_chidori_assets.py`：`结印.gif` → `sasuke_seal`（26×43，6 帧，durs `60,60,100,60,60,60`，透明底，无 anchor 走默认底边中点）；`千鸟终结.gif` → `sasuke_chidori_finish`（205×115，29 帧×30ms=870ms，**绿幕抠除** (0,153,0)+抗锯齿过渡：`G-max(R,B)>8` 判绿，强绿透明/弱绿按比例降 alpha 并去绿溢色，自检残留 0；保留原画布以保留 GIF 自带冲刺位移，`anchor:[110,99]` 为闪电冲击点，`ch:86`）。`assets.js UNITS` 注册两条，重跑 `gen_assetmeta.py`（资源 419→421）。② `data.js s_ult` 新增 `special:'chidoriRush'`、`strip:'sasuke_chidori_finish'`、**移除 `fx`**（不再播放 `fx_chidori_ult`），数值不变。③ `battle.js` 新增 `performChidoriRush` 并在 `performSkill` 特殊分支分发：原地播放 `sasuke_seal` 400ms → `playCutin('cutin_chidori')` → 原位置烟雾消失/落点烟雾，`poses[uid]` 把冲击锚点对齐目标格中心（gfx 自身翻转），`actor.anim = sasuke_chidori_finish`（GIF 第 0 帧躯干约在敌人身前 2.6 格，源像素 (28,73) 反推落点烟雾）→ 约 190ms（第 7 帧闪电爆裂）`applySkillEffects` 结算伤害 + 震动 + 命中音效 → 等收势至 870ms + 60ms 后清除 pose/anim、回原格；冷却 +1 记账与近身反击规则沿用；全程无 `fx_chidori*`，只有 `fx_smoke`。④ 测试：`runUserAlignedStripTests` 锁定两动作条几何/durs/PNG 尺寸/`anchor:[110,99]`、`s_ult` 数据（chidoriRush/cutin/strip/no fx/235%/crit30/ignoreDef0.4）、`performChidoriRush` 顺序（seal<cutin<finish）且无 `fx_chidori`、builder 保留 `key_green`；`node --check` 全绿、`node tools/test_core.js` 全过（三章 60 场模拟 60/60、60/60、60/60）。无头 Edge `_tmp/chidori_flow_browser_test.js`：421/421 资源、绿幕残留 0；采样时间线 123ms 结印 / 751ms 奥义图 / 1988ms 千鸟终结（pose.cx=304 精确命中敌人格中心）/ 2190ms -91 / 收势回位；spawnFx 仅 3 次 `fx_smoke`、无 `fx_chidori*`；另测 `executeSkill` 查克拉 43→11、cd 2、回合正常结束，无报错；截图 477~480。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
