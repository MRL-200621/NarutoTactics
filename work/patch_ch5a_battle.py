# -*- coding: utf-8 -*-
"""第五章「木叶崩溃 · 前篇」：脚本、三场战斗、砂分身渲染、剧情演出。原屋顶篇为第六章（script id 保留 ch5_rooftop）。"""
import io

P = 'D:/NarutoTactics/js/battle.js'
s = io.open(P, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:120]
    s = s.replace(a, b, 1)


# ---------------- initStory branch ----------------
rep("""      if (ch.script === 'ch5_rooftop') {""",
"""      if (ch.script === 'ch5a_forest') {
        this.script = {
          id: 'ch5a_forest',
          // fight1 (佐助+志乃 vs 勘九郎+手鞠) | transition1 | fight2 (佐助 vs 半尾兽化我爱罗·剧情必败) | transition2 | fight3 (鸣人+小樱+佐助 vs 半尾兽化我爱罗+2砂分身) | epilogue | done
          stage: 'fight1',
          flags: { shinoJoined: false, fight1Done: false, fight2Started: false, sasukeFell: false, clonesSpawned: false, gaaraWoken: false },
        };
        this.objective = '森林追击：佐助与志乃迎战勘九郎、手鞠';
        this.phaseLabel = '森林追击 · 佐助 VS 勘九郎 & 手鞠';
        this.waveTotal = 2;
        this.addLog('【第五章 · 木叶崩溃 前篇】佐助独自追上带走我爱罗的砂隐三人！', '#ffe08a');
        return;
      }
      if (ch.script === 'ch5_rooftop') {""", 'initStory ch5a')

# ---------------- nextStoryEvent dispatch ----------------
rep("""      if (sc.id === 'ch5_rooftop') return this.nextCh5Event();""",
"""      if (sc.id === 'ch5a_forest') return this.nextCh5aEvent();
      if (sc.id === 'ch5_rooftop') return this.nextCh5Event();""", 'nextStoryEvent ch5a')

# ---------------- insert nextCh5aEvent + story methods before nextCh5Event ----------------
methods = r'''    /* ================================================================ 第五章 · 木叶崩溃 前篇（森林追击） */
    nextCh5aEvent() {
      const sc = this.script, state = this.state;
      const enemiesLeft = this.combatEnemies().filter(u => u.alive).length;
      if (sc.stage === 'fight1') {
        if (!sc.flags.shinoJoined) return 'ch5aShinoJoin';
        if (enemiesLeft === 0) return 'ch5aFight1Clear';
        return null;
      }
      if (sc.stage === 'fight2') {
        const sasuke = state.units.find(u => u.team === 'ally' && u.key === 'sasuke' && u.alive);
        if (!sasuke) return 'ch5aSasukeFall';
        return null;
      }
      if (sc.stage === 'fight3') {
        if (!sc.flags.clonesSpawned) return 'ch5aSandClones';
        const gaara = state.units.find(u => u.team === 'enemy' && u.key === 'gaara_beast' && u.alive);
        const others = state.units.filter(u => u.alive && u.team === 'enemy' && !u.isStoryNpc && !u.isPuppet && u.key !== 'gaara_beast').length;
        if (gaara && gaara.hp <= 1 && others === 0) return 'ch5aGaaraDown';
        return null;
      }
      return null;
    }
    ch5aGuardDamage(actor, t, sk, dmg) {
      const sc = this.script;
      if (!sc || sc.id !== 'ch5a_forest') return dmg;
      if (!t) return dmg;
      if ((sc.stage === 'fight2' || sc.stage === 'fight3') && t.team === 'enemy' && t.key === 'gaara_beast') {
        // 半尾兽化我爱罗：剧情保护，保留至少 1 点生命（二番战剧情杀 / 最终战由一拳揍醒收尾）
        return Math.min(dmg, Math.max(0, t.hp - 1));
      }
      return dmg;
    }
    /* 脚本战里我爱罗可能被灼烧等持续伤害打死：保持 1 血并清理致死持续状态，防止剧情卡死 */
    ch5aKeepGaaraAlive() {
      const sc = this.script;
      if (!sc || sc.id !== 'ch5a_forest' || (sc.stage !== 'fight2' && sc.stage !== 'fight3')) return;
      const g = this.state.units.find(u => u.team === 'enemy' && u.key === 'gaara_beast');
      if (!g) return;
      if (!g.alive) {
        g.alive = true; g.hp = 1; g.statuses = []; g.hurt = null; g.anim = null;
        this.deaths = this.deaths.filter(d => d.u !== g);
        this.addLog('（剧情保底：我爱罗留住了最后一口气……）', '#e8c88a');
      } else {
        g.hp = Math.max(1, g.hp);
        g.statuses = (g.statuses || []).filter(st => st.type !== 'burn' && st.type !== 'poison');
      }
    }
    async storyCh5aShinoJoin() {
      const sc = this.script, state = this.state;
      sc.flags.shinoJoined = true;
      const sasuke = state.units.find(u => u.team === 'ally' && u.key === 'sasuke');
      const spot = this.freeTile([[4, 5], [4, 4], [2, 4], [3, 6], [1, 5], [4, 6], [2, 6], [5, 5]], sasuke ? sasuke.x : 2, sasuke ? sasuke.y : 5, 6);
      let shino = null;
      if (spot) {
        shino = this.addUnit('shino', 'ally', spot.x, spot.y, this.chapter.heroBonus || {});
        if (shino) {
          shino.facing = 1; shino.acted = false; shino.statuses = []; shino.cooldowns = {}; shino._noMoveThisTurn = false;
          shino.anim = null; shino.hurt = null;
          this.appearWithSmoke(shino, 140);
          this.addLog('🌿 油女志乃从林间现身，与佐助并肩作战！', '#bfe08a');
        }
      }
      this.phaseLabel = '森林追击 · 佐助 & 志乃 VS 勘九郎 & 手鞠';
      this.objective = '第一战：佐助 & 志乃 VS 勘九郎 & 手鞠';
      this.waveTotal = 2;
      await this.sleep(300);
      await this.playDialogue(DIALOGUES.ch5a_shino, '森林追击 · 志乃登场');
      if (shino) this.toastMsg('油女志乃加入战斗！本回合可行动', '#bfe08a');
      await this.sleep(200);
    }
    async storyCh5aFight1Clear() {
      const sc = this.script, state = this.state;
      sc.stage = 'transition1';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      // 战败倒下的砂隐兄妹重新站起完成断后对话与瞬身演出
      for (const key of ['kankuro', 'temari']) {
        const u = state.units.find(x => x.team === 'enemy' && x.key === key);
        if (u) {
          u.alive = true; u.hp = Math.max(1, u.hp || 1); u.statuses = []; u.cooldowns = {}; u.acted = true; u.anim = null; u.hurt = null;
          this.deaths = this.deaths.filter(d => d.u !== u);
        }
      }
      for (const key of ['sasuke', 'shino']) {
        const u = state.units.find(x => x.team === 'ally' && x.key === key);
        if (u) { u.alive = true; u.hp = Math.max(1, u.hp || 1); u.statuses = []; u.acted = true; u.anim = null; u.hurt = null; }
      }
      this.phaseLabel = '森林追击 · 断后';
      await this.sleep(280);
      await this.playDialogue(DIALOGUES.ch5a_after_fight1, '森林追击 · 断后');
      // 瞬身演出：佐助与手鞠同时消失（白烟），留下志乃与勘九郎在林间对峙
      const sasuke = state.units.find(u => u.team === 'ally' && u.key === 'sasuke');
      const temari = state.units.find(u => u.team === 'enemy' && u.key === 'temari');
      for (const u of [sasuke, temari]) if (u) this.spawnFx({ id: 'fx_smoke', size: 140, dur: 620, alpha: 0.9 }, this.cx(u.x), MAP_Y + u.y * TILE + 28, false);
      AudioMan.play('synth_clone', 0.85);
      await this.sleep(260);
      for (const u of [sasuke, temari]) if (u) { u.alive = false; u.anim = null; u.hurt = null; }
      this.addLog('💨 佐助与手鞠同时瞬身离开战场，只留下志乃与勘九郎在林间对峙。', '#cfd8e8');
      await this.sleep(700);
      // 镜头一转：鸣人、小樱与帕克在密林中赶路
      await this.playDialogue(DIALOGUES.ch5a_pakkun, '森林追击 · 鸣人 & 小樱', 'scene_death_forest');
      sc.flags.fight1Done = true;
      await this.storyCh5aStartFight2();
    }
    async storyCh5aStartFight2() {
      const sc = this.script, state = this.state;
      sc.stage = 'transition1';
      this.ch3ClearArena();
      this.banner = null;
      const sa = this.addUnit('sasuke', 'ally', 3, 5, this.chapter.heroBonus || {});
      const tm = this.addUnit('temari', 'enemy', 6, 5, {});
      const gb = this.addUnit('gaara_beast', 'enemy', 8, 5, {});
      if (sa) { sa.facing = 1; sa.acted = false; sa.statuses = []; sa.cooldowns = {}; sa.anim = null; sa.hurt = null; this.appearWithSmoke(sa, 130); }
      if (tm) { tm.facing = -1; tm.acted = true; tm.isStoryNpc = true; tm.statuses = []; tm.cooldowns = {}; tm.anim = null; tm.hurt = null; }
      if (gb) { gb.facing = -1; gb.acted = false; gb.statuses = []; gb.cooldowns = {}; gb.anim = null; gb.hurt = null; }
      this.objective = '第二战：佐助 VS 半尾兽化我爱罗（剧情战·必败）';
      this.phaseLabel = '森林追击 · 佐助 VS 半尾兽化我爱罗';
      this.waveTotal = 1;
      await this.sleep(340);
      await this.playDialogue(DIALOGUES.ch5a_fight2_pre, '森林追击 · 半尾兽化我爱罗');
      // 我爱罗挥手把上前阻拦的手鞠打飞
      if (tm) {
        const tx = this.cx(tm.x), ty = MAP_Y + tm.y * TILE + 28;
        this.spawnFx({ id: 'fx_sand_burst', size: 230, yOff: -2 }, tx, ty, false);
        this.spawnFx({ id: 'fx_smoke', size: 170, tint: '#d8b06a' }, tx, ty, false);
        this.screenShake(11, 520);
        AudioMan.play('sfx_slam', 0.95);
        this.floaterUnit(tm, '被打飞!', '#e8c88a', { size: 22 });
        tm.alive = false; tm.anim = null; tm.hurt = null;
        this.addLog('💥 我爱罗抬手掀起砂浪，将阻拦他的手鞠狠狠打飞！', '#e8c88a');
        await this.sleep(700);
      }
      sc.stage = 'fight2';
      sc.flags.fight2Started = true;
      this.objective = '第二战：佐助 VS 半尾兽化我爱罗（剧情战·必败）';
      this.addLog('【第二战】半尾兽化的我爱罗拦在前方——这一战，佐助孤身难敌……', '#ffb070');
      await this.sleep(320);
    }
    async storyCh5aSasukeFall() {
      const sc = this.script, state = this.state;
      sc.stage = 'transition2';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      sc.flags.sasukeFell = true;
      await this.sleep(260);
      await this.playDialogue(DIALOGUES.ch5a_rescue, '森林追击 · 第七班集结', 'scene_death_forest');
      await this.storyCh5aStartFight3();
    }
    async storyCh5aStartFight3() {
      const sc = this.script, state = this.state;
      this.ch3ClearArena();
      this.banner = null;
      const na = this.addUnit('naruto', 'ally', 3, 4, this.chapter.heroBonus || {});
      const sk = this.addUnit('sakura', 'ally', 2, 6, this.chapter.heroBonus || {});
      const sa = this.addUnit('sasuke', 'ally', 4, 5, this.chapter.heroBonus || {});
      const gb = this.addUnit('gaara_beast', 'enemy', 8, 5, {});
      for (const u of [na, sk, sa]) if (u) {
        u.facing = 1; u.acted = false; u._noMoveThisTurn = false; u.statuses = []; u.cooldowns = {}; u.hp = u.maxHp;
        if (u.maxChakra) u.chakra = u.maxChakra;
        u.anim = null; u.hurt = null; this.appearWithSmoke(u, 120);
      }
      if (gb) { gb.facing = -1; gb.acted = false; gb.statuses = []; gb.cooldowns = {}; gb.anim = null; gb.hurt = null; }
      if (sa) this.addLog(`🌸 小樱为佐助治疗后，佐助恢复至满血（${sa.maxHp}/${sa.maxHp}）。`, '#8fe0a8');
      this.objective = '最终战：击败半尾兽化我爱罗（小心砂分身）';
      this.phaseLabel = '森林追击 · 第七班 VS 半尾兽化我爱罗';
      this.waveTotal = 3;
      this.banner = { title: '第七班 · 集结！', sub: '小樱、鸣人、佐助 VS 半尾兽化我爱罗', t0: this.now(), dur: 1900, theme: 'ally' };
      await this.sleep(420);
      sc.stage = 'fight3';
      sc.flags.clonesSpawned = false;
      this.addLog('【最终战】小樱、鸣人、佐助 VS 半尾兽化我爱罗——战斗开始！', '#ffe08a');
      await this.sleep(320);
    }
    async storyCh5aSandClones() {
      const sc = this.script, state = this.state;
      sc.flags.clonesSpawned = true;
      const gaara = state.units.find(u => u.team === 'enemy' && u.key === 'gaara_beast' && u.alive);
      if (!gaara) return;
      const hp = Math.max(1, Math.round(gaara.maxHp * 0.75));
      let n = 0;
      const spawnClone = (cands) => {
        const t = this.freeTile(cands, gaara.x, gaara.y, 5);
        if (!t) return null;
        const c = this.addUnit('gaara_sand_clone', 'enemy', t.x, t.y, {});
        if (!c) return null;
        c.isSandClone = true; c.name = n === 0 ? '砂分身·甲' : '砂分身·乙'; n++;
        c.maxHp = hp; c.hp = hp; c.facing = -1; c.acted = false; c.statuses = []; c.cooldowns = {};
        c.anim = null; c.hurt = null;
        const px = this.cx(t.x), py = MAP_Y + t.y * TILE + 28;
        this.spawnFx({ id: 'fx_smoke', size: 230, tint: '#d8b06a', dur: 760 }, px, py, false);
        this.spawnFx({ id: 'fx_sand_burst', size: 180, yOff: -2 }, px, py, false);
        return c;
      };
      const c1 = spawnClone([[7, 5], [9, 5], [7, 4], [9, 4], [7, 6], [9, 6]]);
      const c2 = spawnClone([[9, 5], [7, 4], [9, 4], [7, 6], [9, 6], [6, 5], [10, 5]]);
      AudioMan.play('synth_clone2', 0.85);
      this.screenShake(5, 280);
      this.waveTotal = 3;
      this.objective = '最终战：击败半尾兽化我爱罗与两个砂分身';
      this.addLog(`🏜 我爱罗召出两个砂分身（各 ${hp} 点生命，拥有普攻与砂手里剑）！`, '#e8c88a');
      if (c1 || c2) this.toastMsg('我爱罗召出两个砂分身！', '#e8c88a');
      await this.sleep(560);
    }
    async storyCh5aGaaraDown() {
      const sc = this.script, state = this.state;
      sc.stage = 'epilogue';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null; this.banner = null;
      await this.playDialogue(DIALOGUES.ch5a_gaara_seal, '森林追击 · 假寐之术');
      // 鸣人瞬移至我爱罗身前，一拳将我爱罗揍醒
      const naruto = state.units.find(u => u.team === 'ally' && u.key === 'naruto' && u.alive);
      const gaara = state.units.find(u => u.team === 'enemy' && u.key === 'gaara_beast' && u.alive);
      if (naruto && gaara) {
        const ox = this.cx(naruto.x), oy = MAP_Y + naruto.y * TILE + 28;
        this.spawnFx({ id: 'fx_smoke', size: 140, dur: 420 }, ox, oy, false);
        const spot = this.freeTile([[gaara.x - 1, gaara.y], [gaara.x + 1, gaara.y], [gaara.x, gaara.y - 1], [gaara.x, gaara.y + 1]], gaara.x, gaara.y, 4);
        if (spot) { naruto.x = spot.x; naruto.y = spot.y; }
        naruto.facing = gaara.x >= naruto.x ? 1 : -1;
        const nx = this.cx(naruto.x), ny = MAP_Y + naruto.y * TILE + 28;
        this.spawnFx({ id: 'fx_smoke', size: 150, dur: 460 }, nx, ny, false);
        await this.sleep(180);
        this.spawnFx({ id: 'fx_slam', size: 190, yOff: -8 }, this.cx(gaara.x), MAP_Y + gaara.y * TILE + 28, false);
        this.screenShake(12, 420);
        AudioMan.play('synth_crit', 0.9);
        this.floaterUnit(gaara, '砰!!', '#ffe08a', { size: 28, crit: true });
        await this.sleep(240);
      }
      await this.playDialogue(DIALOGUES.ch5a_gaara_wake, '森林追击 · 一拳揍醒');
      if (gaara) {
        gaara.hp = 1; gaara.acted = true; gaara.statuses = []; gaara.cooldowns = {}; gaara.anim = null; gaara.hurt = null;
        this.spawnFx({ id: 'fx_smoke', size: 210, tint: '#d8b06a', dur: 900 }, this.cx(gaara.x), MAP_Y + gaara.y * TILE + 28, false);
      }
      sc.flags.gaaraWoken = true;
      sc.stage = 'done';
      this.addLog('🏁 鸣人一拳揍醒了我爱罗；守鹤的狂乱平息，木叶崩溃·前篇结束。', '#8fe0a8');
      await this.sleep(600);
      this.state.over = 'win';
    }

'''
rep("""    nextCh5Event() {""", methods + """    nextCh5Event() {""", 'ch5a methods insert')

# ---------------- runStory dispatch ----------------
rep("""          else if (ev === 'ch5Finale') await this.storyCh5Finale();""",
"""          else if (ev === 'ch5Finale') await this.storyCh5Finale();
          else if (ev === 'ch5aShinoJoin') await this.storyCh5aShinoJoin();
          else if (ev === 'ch5aFight1Clear') await this.storyCh5aFight1Clear();
          else if (ev === 'ch5aSasukeFall') await this.storyCh5aSasukeFall();
          else if (ev === 'ch5aSandClones') await this.storyCh5aSandClones();
          else if (ev === 'ch5aGaaraDown') await this.storyCh5aGaaraDown();""", 'runStory ch5a dispatch')

# ---------------- checkAndFinish branch ----------------
rep("""      if (this.script && this.script.id === 'ch5_rooftop') {
        const st5 = this.script.stage;""",
"""      if (this.script && this.script.id === 'ch5a_forest') {
        const st5a = this.script.stage;
        if (st5a === 'transition1' || st5a === 'transition2' || st5a === 'epilogue' || st5a === 'done') return null;
        this.ch5aKeepGaaraAlive();
        const oa = Core.checkOver(this.state);
        if (st5a === 'fight1') {
          if (oa === 'win') { this.scheduleStory(); return null; }
          if (oa === 'lose') { this.state.over = 'lose'; return 'lose'; }
          return null;
        }
        if (st5a === 'fight2') {
          // 剧情必败：佐助倒下不判负，交由剧情演出；也不允许胜利结算
          if (oa === 'lose') { this.scheduleStory(); return null; }
          return null;
        }
        if (st5a === 'fight3') {
          if (oa === 'lose') { this.state.over = 'lose'; return 'lose'; }
          return null; // 胜利由 ch5aGaaraDown 剧情收尾
        }
        return null;
      }
      if (this.script && this.script.id === 'ch5_rooftop') {
        const st5 = this.script.stage;""", 'checkAndFinish ch5a')

# ---------------- damage guard hook ----------------
rep("""          if (this.script && this.script.id === 'ch5_rooftop') dmg = this.ch5GuardDamage(actor, t, sk, dmg);""",
"""          if (this.script && this.script.id === 'ch5_rooftop') dmg = this.ch5GuardDamage(actor, t, sk, dmg);
          if (this.script && this.script.id === 'ch5a_forest') dmg = this.ch5aGuardDamage(actor, t, sk, dmg);""", 'damage hook ch5a')

# ---------------- sand clone rendering ----------------
rep("""        this.drawUnitSprite(ctx, name, frame, lx, ly + offY, u.scale, faceFlip, u.isWaterClone ? '#3fb8ff' : null);""",
"""        this.drawUnitSprite(ctx, name, frame, lx, ly + offY, u.scale, faceFlip, u.isWaterClone ? '#3fb8ff' : (u.isSandClone ? '#d8b06a' : null));""", 'sand clone tint')
rep("""        const cloneLook = u.isClone || u.isWaterClone;
        let ringCol = cloneLook ? (u.isWaterClone ? 'rgba(127,224,255,0.95)' : 'rgba(255,224,138,0.95)') : (u.team === 'ally' ? 'rgba(79,195,255,0.95)' : 'rgba(255,93,93,0.95)');""",
"""        const cloneLook = u.isClone || u.isWaterClone || u.isSandClone;
        let ringCol = u.isSandClone ? 'rgba(224,184,110,0.95)' : (cloneLook ? (u.isWaterClone ? 'rgba(127,224,255,0.95)' : 'rgba(255,224,138,0.95)') : (u.team === 'ally' ? 'rgba(79,195,255,0.95)' : 'rgba(255,93,93,0.95)'));""", 'sand clone ring')
rep("""      if (u.isBoss || u.isClone || u.isWaterClone || wallUnit || dummy || u.isStoryNpc) {
        const yTag = sts.length ? barY - 37 : barY - 19;
        const tagText = dummy ? '木桩 · ∞' : (wallUnit ? u.name : (u.isKibaClone ? (u.cloneLabel || '兽人分身') : (u.isClone ? (u.isWaterClone ? '水分身' : '影分身') : (u.isWaterClone ? (u.cloneLabel || '水分身') : u.name))));
        const tagCol = (wallUnit || dummy) ? '#f0d090' : (u.isKibaClone ? '#f0c8a0' : (u.isWaterClone ? '#9fe0ff' : (u.isClone ? '#ffe08a' : (u.isStoryNpc ? '#e8e0c8' : '#ffd166'))));""",
"""      if (u.isBoss || u.isClone || u.isWaterClone || u.isSandClone || wallUnit || dummy || u.isStoryNpc) {
        const yTag = sts.length ? barY - 37 : barY - 19;
        const tagText = dummy ? '木桩 · ∞' : (u.isSandClone ? u.name : (wallUnit ? u.name : (u.isKibaClone ? (u.cloneLabel || '兽人分身') : (u.isClone ? (u.isWaterClone ? '水分身' : '影分身') : (u.isWaterClone ? (u.cloneLabel || '水分身') : u.name)))));
        const tagCol = (wallUnit || dummy) ? '#f0d090' : (u.isSandClone ? '#e8c98a' : (u.isKibaClone ? '#f0c8a0' : (u.isWaterClone ? '#9fe0ff' : (u.isClone ? '#ffe08a' : (u.isStoryNpc ? '#e8e0c8' : '#ffd166')))));""", 'sand clone tag')
rep("""      if (u.isWaterClone) cxch += Gfx.chip(ctx, '水分身', cxch, cy, { color: '#5fc8ff', size: 12 }) + 5;""",
"""      if (u.isWaterClone) cxch += Gfx.chip(ctx, '水分身', cxch, cy, { color: '#5fc8ff', size: 12 }) + 5;
      if (u.isSandClone) cxch += Gfx.chip(ctx, '砂分身', cxch, cy, { color: '#e8c98a', size: 12 }) + 5;""", 'sand clone chip')

io.open(P, 'w', encoding='utf-8').write(s)
print('battle.js ch5a patched; chars:', len(s))
