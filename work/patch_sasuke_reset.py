# -*- coding: utf-8 -*-
"""佐助形象重置相关接线：新动作条、体术连段/狮子连弹命名与永久解锁、狮子连弹新演出。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


# ---------------- data.js ----------------
p = ROOT + 'js/data.js'
s = io.open(p, encoding='utf-8').read()
s = rep(s, "    s_sharingan: {\n      name: '写轮眼',", "    s_sharingan: {\n      name: '写轮眼·开',", 'sharingan name')
s = rep(s, "      name: '体术连击', desc: '瞬身到敌人身前踢飞对手（第1段），再瞬移到其上方追击踢落（第2段）：两段伤害合计 165%，暴击率 +15%，第1段将目标击退 1 格。',",
        "      name: '体术连段', desc: '瞬身到敌人身前踢飞对手（第1段），再瞬移到其上方追击踢落（第2段）：两段伤害合计 165%，暴击率 +15%，第1段将目标击退 1 格。',", 's_shishi name')
old_lion = """    /* 第三章起：佐助忌惮咒印，改用纯体术的「狮子连弹」取代第一章/第二章时期的「体术连击」；
       由 chapter.storyTier>=3 的 heroSkillSwaps 在 Core.createBattle 内替换，动作演出沿用 performShishi。 */
    s_lion: {
      name: '狮子连弹', desc: '【第三章起】模仿李洛克的体术：瞬身踢飞对手（第1段），再瞬移到其上方追击踢落（第2段）。两段伤害合计 165%，暴击率 +15%，第1段击退 1 格；不依赖忍术与写轮眼，咒印未愈时也能施展。',
      cost: 10, cd: 1, range: [1, 2], target: 'enemy', type: 'attack', power: 165, critBonus: 15, knockback: 1,
      hitWeights: [55, 45],
      special: 'shishi', anim: 'attack', sound: 'synth_slash', color: '#8fa7ff',
      fx: { proc: 'slash', color: '#cfe0ff', size: 150, shake: 6 },
    },"""
new_lion = """    /* 第三章起：体术连段升级为「狮子连弹」（新动作表 Skill 三行动作四段连击）；通过第三章后永久生效。
       前置：第一、二章 heroSkills 白名单仍为 s_shishi（体术连段，performShishi 旧演出）；第三章 storyTier>=3
       经 heroSkillSwaps 替换；通关第三章后由 main.js 注入 progressSkillSwaps 永久替换（练习/对战/后续章节）。 */
    s_lion: {
      name: '狮子连弹', desc: '【第三章起】模仿李洛克的体术：瞬移至敌人身前向上击飞（第1段，使目标浮空），随后瞬移至敌人上方追击（第2段），再进行两连击（第3、4段），最后一击将敌人击落地面。四段伤害合计 165%，暴击率 +15%；不依赖忍术与写轮眼，咒印未愈时也能施展。',
      cost: 10, cd: 1, range: [1, 2], target: 'enemy', type: 'attack', power: 165, critBonus: 15,
      hitWeights: [15, 20, 25, 40],
      special: 'lionCombo', anim: 'attack', sound: 'synth_slash', color: '#8fa7ff',
    },"""
s = rep(s, old_lion, new_lion, 's_lion block')
s = rep(s, "      sprite: { idle: 'sasuke_idle', move: 'sasuke_move', hurt: 'sasuke_hurt', attack: 'sasuke_attack', cast: 'sasuke_idle' },",
        "      sprite: { idle: 'sasuke_idle', move: 'sasuke_move', hurt: 'sasuke_hurt', attack: 'sasuke_attack', cast: 'sasuke_cast' },", 'sasuke sprite.cast')
s = rep(s, "      /* 第三章起佐助的一技能由「体术连击」升级为「狮子连弹」；本场忌惮咒印，再限制为普攻 + 一技能（纯体术） */",
        "      /* 第三章起佐助的一技能由「体术连段」升级为「狮子连弹」；本场忌惮咒印，再限制为普攻 + 一技能（纯体术） */", 'ch3 comment')
s = rep(s, "'第三章·预选赛是三场 1 对 1：第一场佐助忌惮咒印只能用普攻与「狮子连弹」（第三章起取代体术连击），",
        "'第三章·预选赛是三场 1 对 1：第一场佐助忌惮咒印只能用普攻与「狮子连弹」（第三章起取代体术连段，通关第三章后永久生效），", 'tips')
io.open(p, 'w', encoding='utf-8').write(s)

# ---------------- assets.js ----------------
p = ROOT + 'js/assets.js'
s = io.open(p, encoding='utf-8').read()
s = rep(s,
    "'sasuke_idle', 'sasuke_move', 'sasuke_hurt', 'sasuke_attack', 'sasuke_chidori', 'sasuke_seal', 'sasuke_chidori_finish', 'sasuke_fireball', 'sasuke_dash_kick', 'sasuke_flip_kick',",
    "'sasuke_idle', 'sasuke_move', 'sasuke_hurt', 'sasuke_attack', 'sasuke_cast', 'sasuke_lion1', 'sasuke_lion2', 'sasuke_lion3', 'sasuke_chidori', 'sasuke_seal', 'sasuke_chidori_finish', 'sasuke_fireball', 'sasuke_dash_kick', 'sasuke_flip_kick',",
    'assets sasuke units')
io.open(p, 'w', encoding='utf-8').write(s)

# ---------------- main.js ----------------
p = ROOT + 'js/main.js'
s = io.open(p, encoding='utf-8').read()
old_main = """      let battleChapter = chapter;
      if (this.save.cleared.indexOf(2) >= 0 || chapter.storyTier >= 3) {
        const prev = chapter.progressSkillSwaps || {};
        battleChapter = Object.assign({}, chapter, {
          progressSkillSwaps: Object.assign({}, prev, {
            naruto: Object.assign({}, prev.naruto, { n_clone: 'n_clone_multi' }),
          }),
        });
      }
      this.battle = new Battle(this, battleChapter, opts || {});"""
new_main = """      // 通关第三章的永久奖励（2026-12-22）：佐助「体术连段」→「狮子连弹」（新四段演出）。
      // 第三章本身及之后（storyTier>=3）由章节 heroSkillSwaps / storyTier 生效；通关后练习/对战/重玩旧章也永久切换。
      const needCloneUpgrade = this.save.cleared.indexOf(2) >= 0 || chapter.storyTier >= 3;
      const needLionUpgrade = this.save.cleared.indexOf(3) >= 0 || chapter.storyTier >= 3;
      let battleChapter = chapter;
      if (needCloneUpgrade || needLionUpgrade) {
        const prev = chapter.progressSkillSwaps || {};
        const nextSwaps = Object.assign({}, prev);
        if (needCloneUpgrade) nextSwaps.naruto = Object.assign({}, prev.naruto, { n_clone: 'n_clone_multi' });
        if (needLionUpgrade) nextSwaps.sasuke = Object.assign({}, prev.sasuke, { s_shishi: 's_lion' });
        battleChapter = Object.assign({}, chapter, { progressSkillSwaps: nextSwaps });
      }
      this.battle = new Battle(this, battleChapter, opts || {});"""
s = rep(s, old_main, new_main, 'main startBattle progression')
io.open(p, 'w', encoding='utf-8').write(s)

# ---------------- battle.js ----------------
p = ROOT + 'js/battle.js'
s = io.open(p, encoding='utf-8').read()
s = rep(s,
    "      // 狮子连弹：冲刺踢 → 瞬移到目标头顶 → 翻身踢（专属两段动作演出）\n      if (sk.special === 'shishi' && !isCounter) {\n        await this.performShishi(actor, sk, res, opts);\n        return;\n      }",
    "      // 体术连段：冲刺踢 → 瞬移到目标头顶 → 翻身踢（旧专属两段动作演出，保持原有演出与效果）\n      if (sk.special === 'shishi' && !isCounter) {\n        await this.performShishi(actor, sk, res, opts);\n        return;\n      }\n      // 狮子连弹（第三章起）：新动作表 Skill 三行 → 上挑击飞浮空 / 上方追击 / 落地两连击（四段伤害，最后一击击落地面）\n      if (sk.special === 'lionCombo' && !isCounter) {\n        await this.performLionCombo(actor, sk, res, opts);\n        return;\n      }",
    'battle dispatch lionCombo')
method_anchor = "    async performShishi(actor, sk, res, opts) {"
lion_method = """    /* 佐助·狮子连弹（第三章起一技能，新动作表 Skill 三行动作）：
       ① 瞬移至敌人身前，向上击飞（sasuke_lion1）造成第 1 段伤害并让目标浮空；
       ② 瞬移至敌人上方，追击（sasuke_lion2）造成第 2 段伤害；
       ③ 落回敌人身前，两连击（sasuke_lion3）造成第 3、4 段伤害，最后一击把目标击落地面。
       四段权重来自 sk.hitWeights（合计 165%）；不额外播放旧千鸟/狮子特效，动作条自带弧光。 */
    async performLionCombo(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const acx = this.cx(actor.x), aBase = this.baseY(actor.y);
      const tcx = this.cx(tx), tBase = this.baseY(ty);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const facing = actor.facing || 1;
      actor.hurt = null;
      let evaded = false;
      const powers = Core.hitPowers(res.hits[0]);
      const nTicks = Math.max(1, powers.length);
      const tIdleMeta = ASSET_META[t.sprite.idle] || { h: 50 };
      const tH = Math.round((tIdleMeta.ch || tIdleMeta.h || 50) * (t.scale || 2));
      const liftH = Math.max(0, Math.min(Math.round(tH * 0.62 + 14), tBase - tH - (MAP_Y + 8)));
      let lifted = 0;
      const setTargetLift = (dy) => {
        if (!t.alive) return;
        lifted = dy;
        this.poses[t.uid] = { cx: tcx, baseY: tBase - dy, groundCx: tcx, groundBaseY: tBase, facing: t.facing };
      };
      let droppedMs = 0;

      // ---- ① 瞬移至敌人身前：向上击飞（sasuke_lion1，命中第 1 段） ----
      const front = this.frontTileOf(actor, t) || { x: actor.x, y: actor.y };
      const frontCx = this.cx(front.x), frontBase = this.baseY(front.y);
      const face1 = tx > front.x ? 1 : (tx < front.x ? -1 : facing);
      const m1 = ASSET_META['sasuke_lion1'] || { durs: [70, 50, 90, 70, 70, 110, 80] };
      const d1 = Math.max(360, this.stripDuration(m1) * 1000);
      this.spawnFx({ id: 'fx_smoke', size: 72, dur: 220, alpha: 0.85 }, acx, aBase - 24, false);
      this.poses[actor.uid] = { cx: frontCx, baseY: frontBase, groundCx: frontCx, groundBaseY: frontBase, facing: face1 };
      this.spawnFx({ id: 'fx_smoke', size: 76, dur: 240, alpha: 0.85 }, frontCx, frontBase - 24, false);
      actor.anim = { name: 'sasuke_lion1', t0: this.now(), loop: false, hold: true };
      AudioMan.play(sk.sound || 'synth_slash', 0.95);
      await this.sleep(175); // 第 2~3 帧上踢命中
      this.screenShake(4, 180);
      AudioMan.play('synth_hit', 0.9);
      const h1 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 0 });
      if (h1 && h1.primaryEvaded) evaded = true;
      // 目标被向上击飞并浮空（分段抬升，脚底阴影留在地面格）
      let riseMs = 0;
      if (t.alive && liftH > 0) {
        const steps = 8; riseMs = 170;
        for (let i = 1; i <= steps; i++) {
          const p = i / steps;
          setTargetLift(liftH * (1 - Math.pow(1 - p, 2)));
          await this.sleep(riseMs / steps);
        }
        setTargetLift(liftH);
      }
      const elapsed1 = 175 + riseMs;
      if (elapsed1 < d1) await this.sleep(d1 - elapsed1);

      // ---- ② 瞬移至敌人上方追击（sasuke_lion2，命中第 2 段） ----
      const airBase = tBase - lifted;
      const aboveCx = tcx;
      const aboveBase = Math.max(MAP_Y + 44, airBase - Math.round(tH * 0.38));
      const m2 = ASSET_META['sasuke_lion2'] || { durs: [60, 80, 90, 80, 100] };
      const d2 = Math.max(320, this.stripDuration(m2) * 1000);
      this.spawnFx({ id: 'fx_smoke', size: 62, dur: 200, alpha: 0.8 }, frontCx, frontBase - 40, false);
      this.spawnFx({ id: 'fx_smoke', size: 64, dur: 210, alpha: 0.8 }, aboveCx, aboveBase - 30, false);
      this.poses[actor.uid] = { cx: aboveCx, baseY: aboveBase, groundCx: frontCx, groundBaseY: frontBase, facing: face1, top: true };
      actor.anim = { name: 'sasuke_lion2', t0: this.now(), loop: false, hold: true };
      await this.sleep(175); // 第 3 帧蓝色弧斩命中
      this.screenShake(5, 200);
      AudioMan.play('synth_hit', 0.9);
      const h2 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 1 });
      if (h2 && h2.primaryEvaded) evaded = true;
      if (d2 > 175) await this.sleep(d2 - 175);

      // ---- ③ 落回敌人身前：两连击（sasuke_lion3，命中第 3、4 段；最后一击击落地面） ----
      const m3 = ASSET_META['sasuke_lion3'] || { durs: [60, 100, 80, 70, 80, 70, 90, 90, 90, 140] };
      const d3 = Math.max(420, this.stripDuration(m3) * 1000);
      this.spawnFx({ id: 'fx_smoke', size: 64, dur: 200, alpha: 0.8 }, aboveCx, aboveBase - 24, false);
      this.poses[actor.uid] = { cx: frontCx, baseY: frontBase, groundCx: frontCx, groundBaseY: frontBase, facing: face1 };
      this.spawnFx({ id: 'fx_smoke', size: 70, dur: 220, alpha: 0.82 }, frontCx, frontBase - 24, false);
      actor.anim = { name: 'sasuke_lion3', t0: this.now(), loop: false, hold: true };
      AudioMan.play('synth_slash', 0.95);
      await this.sleep(180); // 第 2 帧大弧斩：第 3 段伤害
      if (t.alive) {
        this.screenShake(5, 180);
        AudioMan.play('synth_hit', 0.9);
        const h3 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 2 });
        if (h3 && h3.primaryEvaded) evaded = true;
      }
      await this.sleep(190); // 第 5 帧砸地：第 4 段伤害并击落地面
      if (t.alive) {
        this.screenShake(9, 300);
        AudioMan.play('synth_crit', 0.85);
        const h4 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 3 });
        if (h4 && h4.primaryEvaded) evaded = true;
        if (t.alive && lifted > 0) {
          const dropFrom = lifted, steps = 6, dropMs = 130;
          for (let i = 1; i <= steps; i++) {
            const p = i / steps;
            setTargetLift(dropFrom * (1 - p * p));
            await this.sleep(dropMs / steps);
          }
          droppedMs = dropMs;
        }
        this.spawnFx({ proc: 'slam', color: '#dfe8ff', size: 150, yOff: -4, dur: 320 }, tcx, tBase - 18, false);
      }
      delete this.poses[t.uid];
      const elapsed3 = 180 + 190 + droppedMs;
      if (elapsed3 < d3) await this.sleep(d3 - elapsed3);
      delete this.poses[actor.uid];
      actor.anim = null;
      this.spawnFx({ id: 'fx_smoke', size: 64, dur: 200, alpha: 0.7 }, acx, aBase - 24, false);

      // cooldown + counterattack（沿用普通近身技能规则；不击退，目标落回原格）
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
      if (!opts.noCounter && !state.over && !evaded) {
        const prim = res.hits[0].unit;
        if (prim && prim.alive && !prim.isWall && !prim.isDummy && prim.team !== actor.team && !Core.hasStatus(prim, 'stun') && !Core.hasStatus(prim, 'waterPrison') && !this.shadowLocksAction(prim)) {
          const cRange = 1 + (Core.hasStatus(prim, 'counterUp') ? 1 : 0);
          if (Core.dist(prim, actor) <= cRange) {
            await this.sleep(240);
            await this.performCounter(prim, actor);
          }
        }
      }
    }

""" + method_anchor
s = rep(s, method_anchor, lion_method, 'insert performLionCombo')
io.open(p, 'w', encoding='utf-8').write(s)
print('sasuke reset patched')
