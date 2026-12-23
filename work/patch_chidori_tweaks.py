# -*- coding: utf-8 -*-
"""千鸟小优化：结印末帧定格衔接奥义图 + 千鸟终结高度降低（脚底对齐格子）。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


# 1) builder anchor y 99 -> 78
p = ROOT + 'work/build_sasuke_chidori_assets.py'
s = io.open(p, encoding='utf-8').read()
s = rep(s,
    "        'anchor': [110.0, 99.0],   # 闪电冲击点：对齐敌人格中心",
    "        'anchor': [110.0, 78.0],   # x=闪电冲击点（敌人格中心）；y=佐助脚底基线（源像素 y=78，降低高度使脚落在格子上）",
    'builder anchor')
s = rep(s,
    "  - sasuke_chidori_finish：anchor = 闪电冲击点 [110, 99]（源像素坐标），",
    "  - sasuke_chidori_finish：anchor = [110, 78]（x 为闪电冲击点，y 为佐助脚底基线，源像素坐标），",
    'builder doc')
io.open(p, 'w', encoding='utf-8').write(s)

# 2) battle.js
p = ROOT + 'js/battle.js'
s = io.open(p, encoding='utf-8').read()
old = """      // ---- 1) 佐助原地结印（放大保持原位） ----
      const sealMeta = ASSET_META['sasuke_seal'] || { n: 6, fps: 15 };
      const sealDur = Math.max(280, this.stripDuration(sealMeta) * 1000);
      actor.anim = { name: 'sasuke_seal', t0: this.now(), loop: false };
      AudioMan.play('synth_genjutsu', 0.75);
      await this.sleep(sealDur);
      actor.anim = null;

      // ---- 2) 奥义图演出 ----
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);

      // ---- 3) 瞬移至敌人身前一段距离 → 千鸟终结.gif 奔袭并攻击 ----
      const finishMeta = ASSET_META['sasuke_chidori_finish'] || { n: 29, fps: 33.33, anchor: [110, 99] };"""
new = """      // ---- 1) 佐助原地结印（放大保持原位；结印最后一帧定格直到奥义特写结束） ----
      const sealMeta = ASSET_META['sasuke_seal'] || { n: 6, fps: 15 };
      const sealDur = Math.max(280, this.stripDuration(sealMeta) * 1000);
      actor.anim = { name: 'sasuke_seal', t0: this.now(), loop: false, hold: true };
      AudioMan.play('synth_genjutsu', 0.75);
      await this.sleep(sealDur);
      // 保持 sasuke_seal 最后一帧（hold:true）不切回待机，直接衔接奥义图

      // ---- 2) 奥义图演出 ----
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);

      // ---- 3) 瞬移至敌人身前一段距离 → 千鸟终结.gif 奔袭并攻击 ----
      // anchor=[110,78]：x 对齐敌人格中心冲击点，y 为佐助脚底基线（降低高度使脚落在格子上）
      const finishMeta = ASSET_META['sasuke_chidori_finish'] || { n: 29, fps: 33.33, anchor: [110, 78] };"""
s = rep(s, old, new, 'battle seal/cutin/finish block')
s = rep(s, "const an = finishMeta.anchor || [110, 99];", "const an = finishMeta.anchor || [110, 78];", 'battle an fallback')
# Update method header comment to reflect hold + height
s = rep(s,
    "       不再额外播放 fx_chidori_ult；冲刺/收势全部由融合动作条完成，伤害在闪电爆裂帧（约 190ms）结算。 */",
    "       结印末帧定格（hold:true）直到奥义图结束再切入千鸟终结；不再额外播放 fx_chidori_ult；\n       冲刺/收势全部由融合动作条完成，伤害在闪电爆裂帧（约 190ms）结算；anchor y=78 使脚底贴合格子基线。 */",
    'battle method comment')
io.open(p, 'w', encoding='utf-8').write(s)
print('patched builder + battle')
