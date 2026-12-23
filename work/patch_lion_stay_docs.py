# -*- coding: utf-8 -*-
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s,
    '3. 落回敌人身前，播放 `sasuke_lion3`；约 180ms 第 2 帧大弧斩结算第 3 段（`tick:2`），约 370ms 第 5 帧砸地结算第 4 段（`tick:3`），同时目标快速坠回地面（130ms，清理 `poses` 后脚底对齐 `baseY`），伴随砸地尘爆/震屏；演完回原格、不改变实际站位、不击退，冷却/反击沿用近战规则。',
    '3. **留在第二段结束的敌人上方位置不位移**，直接播放 `sasuke_lion3`（不重置 `poses`、无额外烟雾/位移）；约 180ms 第 2 帧大弧斩结算第 3 段（`tick:2`），约 370ms 第 5 帧砸地结算第 4 段（`tick:3`），同时目标快速坠回地面（130ms，清理目标 `poses` 后脚底对齐 `baseY`），伴随砸地尘爆/震屏；**所有攻击/整段动作结束后**才清除施术者 `poses` 回到原地（原格烟雾现身）、不改变实际站位、不击退，冷却/反击沿用近战规则。',
    'README stage3')
s = s.replace('`screenshots/484_lion_launch.png`、`485_lion_aerial.png`、`486_lion_combo.png`、`487_lion_drop.png`。',
              '`screenshots/484_lion_launch.png`、`485_lion_aerial.png`、`486_lion_combo.png`（第三段仍在敌人上方连击）、`487_lion_drop.png`（目标击落地面后，施术者仍在空中，收势后回原格）。', 1)
io.open(p, 'w', encoding='utf-8').write(s)

p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + "\n- 2026-12-22 **狮子连弹第三段不位移（留在第二段结束的空中位置）**：`performLionCombo` 第三段不再在 `sasuke_lion3` 开始时重置 `poses[actor.uid]` 为敌人身前 `frontCx/frontBase`，也不在那里冒烟；沿用第二段结束时的空中 pose `{cx:aboveCx, baseY:aboveBase, groundCx:frontCx, groundBaseY:frontBase, facing:face1, top:true}` 播放 `sasuke_lion3`（两连击 tick2/tick3），目标第四击后坠地（清理目标 pose），**整段动作结束后**才 `delete this.poses[actor.uid]`、`actor.anim = null` 并在原格 `acx/aBase` 冒烟回位。验证：`test_core` 新增断言（`sasuke_lion3` 到 `delete this.poses[t.uid]` 之间无 `this.poses[actor.uid] =`，空中 pose 在第二段设置早于第三段）；`node tools/test_core.js` 全过（三章模拟 60/60、59~60/60、60/60）；无头 Edge `_tmp/sasuke_reset_browser_test.js`：第三段两次采样 `actorPose` 均为 `{cx:304, baseY:243, groundCx:240, groundBaseY:375, top:true}`（与第二段结束一致），结束后 `actorPose=false`、`actorPos=[2,4]`（原地），目标 `tPos=[4,4]`，四段伤害/查克拉/冷却正常，无报错；重拍 484~487。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('docs patched')
