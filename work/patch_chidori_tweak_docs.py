# -*- coding: utf-8 -*-
"""同步千鸟两点微调文档：结印末帧定格 + 终结动画高度降低。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


# README
p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s,
    '`anchor: [110, 99]` 为闪电冲击点在源图中的位置（对齐敌人格中心），`ch: 86`。',
    '`anchor: [110, 78]`：x=110 为闪电冲击点在源图中的位置（对齐敌人格中心），y=78 为佐助脚底基线（原 99 会让角色悬空约 21 源像素，降低高度后脚落在格子上），`ch: 86`。',
    'readme anchor')
s = rep(s,
    '1. **原地结印**：佐助留在原格播放 `sasuke_seal` 完整 400ms（`synth_genjutsu`）。',
    '1. **原地结印**：佐助留在原格播放 `sasuke_seal` 完整 400ms（`synth_genjutsu`）；末帧以 `hold:true` 定格保持，直到奥义图演出结束才切入千鸟终结（期间不切回待机）。',
    'readme seal hold')
s = rep(s,
    '将 `sasuke_chidori_finish` 的冲击锚点 `[110,99]` 对齐目标格中心',
    '将 `sasuke_chidori_finish` 的锚点 `[110,78]`（x 冲击点对齐目标格中心，y 脚底基线贴合格子地面）',
    'readme anchor step3')
s = rep(s,
    '冲击 anchor [110,99]',
    'anchor [110,78]（冲击点 x=110 / 脚底基线 y=78）',
    'readme test anchor')
s = rep(s,
    '`performChidoriRush` 中「结印 → 奥义图 → 千鸟终结」的顺序与无 `fx_chidori` 额外特效',
    '`performChidoriRush` 中「结印 → 奥义图 → 千鸟终结」的顺序、结印 `hold:true` 定格至奥义图结束与无 `fx_chidori` 额外特效',
    'readme test hold')
io.open(p, 'w', encoding='utf-8').write(s)

# AGENT_HANDOFF
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s,
    '`anchor:[110,99]` 为闪电冲击点',
    '`anchor:[110,78]`（x=110 为闪电冲击点，y=78 为佐助脚底基线，2026-12-22 由 99 下调使脚贴合格子）',
    'handoff anchor desc')
s = rep(s,
    "原地播放 `sasuke_seal` 400ms → `playCutin('cutin_chidori')`",
    "原地播放 `sasuke_seal` 400ms（`hold:true` 定格末帧直到奥义图结束）→ `playCutin('cutin_chidori')`",
    'handoff seal hold')
s = s.replace('`anchor:[110,99]`', '`anchor:[110,78]`')
s = s.rstrip() + "\n- 2026-12-22 **千鸟两点微调**：① `performChidoriRush` 结印改为 `actor.anim = { name:'sasuke_seal', t0, loop:false, hold:true }`，结印播完后不再清空 anim，保持结印最后一帧定格直到 `playCutin('cutin_chidori')` 结束，随后同一帧直接切到 `poses` + `sasuke_chidori_finish` 动画，避免中途闪回待机；② `sasuke_chidori_finish` 的 `anchor` 由 `[110,99]` 下调为 `[110,78]`（GIF 中佐助脚底约在源 y=78，原 99 取的是闪电地环底部导致角色悬空约 42px 屏幕像素；`work/build_sasuke_chidori_assets.py` 已同步，重跑并重生成 `assetmeta`；落点烟雾公式使用同一 anchor，随之下移到脚底附近）。验证：`node tools/test_core.js` 全过（更新 anchor [110,78] 与 `hold:true` 定格断言）；无头 Edge `_tmp/chidori_flow_browser_test.js`：奥义图阶段 `anim=sasuke_seal, hold=true`，随后直接切入 `sasuke_chidori_finish`，`pose.cx=304/baseY=375` 对齐敌人格；重拍截图 477~480（479/480 脚底已落在格子地面）。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('docs updated')
