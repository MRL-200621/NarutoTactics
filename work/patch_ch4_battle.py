# -*- coding: utf-8 -*-
"""第四章「正式赛」脚本与沙球机制（battle.js 补丁）。"""
import io

p = 'D:/NarutoTactics/js/battle.js'
s = io.open(p, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:90]
    s = s.replace(a, b, 1)


# 1) constructor: ch4Stage 重试本场
rep("""      this.beginPlayerTurn(true);
    }

    /* 牙登场：赤丸变身兽人分身的入场演出（不阻塞回合流程） */""",
    """      // 第四章失败后「重试本场」：跳过整章开局，直接以对应对阵开打
      if (opts.ch4Stage && this.script && this.script.id === 'ch4_finals') {
        const n = Number(String(opts.ch4Stage).slice(-1)) || 1;
        this.script.stage = 'fight' + n;
        this.script.flags = { fight1Done: n > 1, fight2Done: n > 2, ballTransform: false, ballStrikeDone: false, chidoriHit: false };
        const g4 = this.state.units.find(u => u.team === 'enemy' && u.key === 'gaara_boss');
        if (g4) { this.script.gaaraUid = g4.uid; if (g4.maxChakra) g4.chakra = g4.maxChakra; }
        const a4 = this.state.units.find(u => u.team === 'ally');
        if (a4 && a4.maxChakra) a4.chakra = a4.maxChakra;
        const labels = {
          1: ['第一场 · 鸣人 VS 宁次', '第一场：操控鸣人击败日向宁次'],
          2: ['第四场 · 鹿丸 VS 手鞠', '第四场：操控鹿丸击败手鞠（取得优势后触发认输剧情）'],
          3: ['第二场 · 佐助 VS 我爱罗', '第二场：操控佐助击败我爱罗'],
        };
        if (labels[n]) { this.phaseLabel = labels[n][0]; this.objective = labels[n][1]; }
        this.waveTotal = 1;
        this.addLog(`【第${'一二三四'[n - 1]}场 · 重试】重新开始本场 1 对 1，前几场战绩保留。`, C.gold);
      }
      this.beginPlayerTurn(true);
    }

    /* 牙登场：赤丸变身兽人分身的入场演出（不阻塞回合流程） */""", 'ctor ch4Stage')

# 2) initStory ch4 branch
rep("""        this.addLog('【第一场】宇智波佐助 VS 赤胴铠（咒印未愈，只能使用普攻与「狮子连弹」）', '#ffe08a');
        return;
      }
    }""",
    """        this.addLog('【第一场】宇智波佐助 VS 赤胴铠（咒印未愈，只能使用普攻与「狮子连弹」）', '#ffe08a');
        return;
      }
      if (ch.script === 'ch4_finals') {
        const gaara = (this.state.units || []).find(u => u.team === 'enemy' && u.key === 'gaara_boss');
        this.script = {
          id: 'ch4_finals',
          // fight1 | clear1 | fight2 | clear2 | fight3 | story | done
          stage: 'fight1',
          flags: { fight1Done: false, fight2Done: false, ballTransform: false, ballStrikeDone: false, chidoriHit: false },
          gaaraUid: gaara ? gaara.uid : null,
        };
        this.objective = '第一场：操控鸣人击败日向宁次';
        this.phaseLabel = '第一场 · 鸣人 VS 宁次';
        this.waveTotal = 1;
        this.addLog('【正式赛】一对一淘汰赛：直到一方倒下或认输为止。', '#ffe08a');
        this.addLog('【第一场】漩涡鸣人 VS 日向宁次（玩家操控鸣人）', '#ffe08a');
        return;
      }
    }""", 'initStory ch4')

# 3) nextStoryEvent dispatch
rep("      if (sc.id === 'ch3_prelims') return this.nextCh3Event();\n",
    "      if (sc.id === 'ch3_prelims') return this.nextCh3Event();\n      if (sc.id === 'ch4_finals') return this.nextCh4Event();\n", 'nextStoryEvent dispatch')

# 4) nextCh4Event after nextCh3Event
rep("""      if (sc.stage === 'clear3') return this.overlay === 'stageClear' ? null : 'ch3Finale';
      return null;
    }
    playDialogue(lines, label, bg) {""",
    """      if (sc.stage === 'clear3') return this.overlay === 'stageClear' ? null : 'ch3Finale';
      return null;
    }
    /* 第四章 · 正式赛：三场玩家对决 + 沙球演出，按阶段返回下一剧情事件 */
    nextCh4Event() {
      const sc = this.script, state = this.state;
      const enemies = this.combatEnemies().filter(u => u.alive);
      if (sc.stage === 'fight1') return enemies.length === 0 ? 'ch4Clear1' : null;
      if (sc.stage === 'clear1') return this.overlay === 'stageClear' ? null : 'ch4ToFight2';
      if (sc.stage === 'fight2') {
        const tm = state.units.find(u => u.key === 'temari' && u.team === 'enemy' && u.alive);
        if (!tm || tm.hp <= Math.ceil(tm.maxHp * 0.45)) return 'ch4ShikaSurrender';
        return null;
      }
      if (sc.stage === 'clear2') return this.overlay === 'stageClear' ? null : 'ch4ToFight3';
      if (sc.stage === 'fight3') {
        const g = state.units.find(u => u.uid === sc.gaaraUid && u.alive);
        if (!g) return null;
        const s = state.units.find(u => u.team === 'ally' && u.alive && !u.isStoryNpc && !u.isClone);
        if (sc.flags.chidoriHit) return 'ch4ChidoriRelease';
        if (!sc.flags.ballTransform && !g.sandBall && g.hp < g.maxHp * 0.5) return 'ch4GaaraBall';
        if (g.sandBall && !sc.flags.ballStrikeDone && s && Core.dist(s, g) <= 1) {
          sc.flags.ballStrikeDone = true;
          return 'ch4BallStrike';
        }
        return null;
      }
      return null;
    }
    playDialogue(lines, label, bg) {""", 'nextCh4Event')

# 5) runStory dispatch
rep("""          else if (ev === 'ch3Finale') await this.storyCh3Finale();
        }""",
    """          else if (ev === 'ch3Finale') await this.storyCh3Finale();
          else if (ev === 'ch4Clear1') await this.storyCh4Clear(1);
          else if (ev === 'ch4ToFight2') await this.storyCh4StartFight(2);
          else if (ev === 'ch4ShikaSurrender') await this.storyCh4ShikaSurrender();
          else if (ev === 'ch4GaaraBall') await this.storyCh4GaaraBall();
          else if (ev === 'ch4BallStrike') await this.storyCh4BallStrike();
          else if (ev === 'ch4ChidoriRelease') await this.storyCh4ChidoriRelease();
        }""", 'runStory dispatch')

# 6) unitPortrait / unitAvatar skin support
rep("""    unitPortrait(u) { return 'portrait:' + (u.portrait || u.key); }
    unitAvatar(u) { const id = u.portrait || u.key; return Assets.has('avatar:' + id) ? ('avatar:' + id) : this.unitPortrait(u); }""",
    """    unitPortrait(u) { return 'portrait:' + (u.skinPortrait || u.portrait || u.key); }
    unitAvatar(u) { const id = u.skinAvatar || u.portrait || u.key; return Assets.has('avatar:' + id) ? ('avatar:' + id) : this.unitPortrait(u); }""", 'unitAvatar skin')

# 7) beginPlayerTurn reset ballStrikeDone
rep("""      state.turn++;
      state.phase = 'player';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.orig = null;""",
    """      state.turn++;
      state.phase = 'player';
      if (this.script && this.script.id === 'ch4_finals') this.script.flags.ballStrikeDone = false;
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.orig = null;""", 'beginPlayerTurn reset')

# 8) enemy loop: sandBall behavior
rep("""        if (Core.hasStatus(enemy, 'sandCoffin') || enemy._sandSkip) {
          enemy._sandSkip = false;
          this.floaterUnit(enemy, '砂缚柩·无法行动', '#e8cf9a', { size: 18 });
          this.addLog(`敌 ${enemy.name} 被砂缚柩困住，无法行动。`, '#e8cf9a');
          Core.endUnitTurn(state, enemy);
          await this.sleep(260);
          continue;
        }""",
    """        if (Core.hasStatus(enemy, 'sandCoffin') || enemy._sandSkip) {
          enemy._sandSkip = false;
          this.floaterUnit(enemy, '砂缚柩·无法行动', '#e8cf9a', { size: 18 });
          this.addLog(`敌 ${enemy.name} 被砂缚柩困住，无法行动。`, '#e8cf9a');
          Core.endUnitTurn(state, enemy);
          await this.sleep(260);
          continue;
        }
        if (enemy.sandBall) {
          // 第四章：我爱罗沙球形态不可移动；仅当敌人靠近 1 格范围内时以沙刺攻击
          const foe = Core.enemiesOf(state, enemy).find(e => e.alive && !e.isStoryNpc && Core.dist(e, enemy) <= 1);
          if (foe) await this.performGaaraBallStrike(enemy, foe, { isAI: true });
          else {
            this.floaterUnit(enemy, '沙球·静止', '#e8cf9a', { size: 16 });
            this.addLog('我爱罗缩在沙球中一动不动，似乎在等待着什么……', '#e8cf9a');
            await this.sleep(280);
          }
          Core.endUnitTurn(state, enemy);
          await this.sleep(160);
          continue;
        }""", 'enemy loop sandBall')

# 9) applySkillEffects damage guard hook (main path)
rep("""          const pv = Core.previewDamage(state, actor, t, sk, pw);
          const crit = Math.random() * 100 < pv.critChance;
          const dmg = Core.calcDamage(state, actor, t, sk, { powerMul: pw, roll: Math.random(), crit });
          const r = Core.applyDamage(t, dmg, state);
          // 守鹤之盾：上下两格共享同一血量""",
    """          const pv = Core.previewDamage(state, actor, t, sk, pw);
          const crit = Math.random() * 100 < pv.critChance;
          let dmg = Core.calcDamage(state, actor, t, sk, { powerMul: pw, roll: Math.random(), crit });
          // 第四章剧情保护：手鞠/沙球我爱罗不会被打死（留 1 血等待剧情），沙球前单次致死伤害压到 48% 触发变身
          if (this.script && this.script.id === 'ch4_finals') dmg = this.ch4GuardDamage(actor, t, sk, dmg);
          const r = Core.applyDamage(t, dmg, state);
          if (this.script && this.script.id === 'ch4_finals') this.ch4AfterDamage(actor, t, sk);
          // 守鹤之盾：上下两格共享同一血量""", 'applySkillEffects ch4 guard')

# 10) checkAndFinish ch4 branch
rep("""      if (o) { this.state.over = o; }
      return o;
    }

    finishBattle() {""",
    """      if (this.script && this.script.id === 'ch4_finals') {
        const st4 = this.script.stage;
        if (st4 === 'clear1' || st4 === 'clear2' || st4 === 'story' || st4 === 'done') return null;
        if (st4 === 'fight1' || st4 === 'fight2' || st4 === 'fight3') {
          const o4 = Core.checkOver(this.state);
          if (o4 === 'lose') { this.state.over = 'lose'; return 'lose'; }
          this.scheduleStory();
          return null;
        }
      }
      if (o) { this.state.over = o; }
      return o;
    }

    finishBattle() {""", 'checkAndFinish ch4')

# 11) defeat overlay retry label
rep("""        const ch3Fight = !!(this.script && this.script.id === 'ch3_prelims' && /^fight[123]$/.test(this.script.stage));""",
    """        const ch3Fight = !!(this.script && this.script.id === 'ch3_prelims' && /^fight[123]$/.test(this.script.stage));
        const ch4Fight = !!(this.script && this.script.id === 'ch4_finals' && /^fight[123]$/.test(this.script.stage));""", 'defeat ch4Fight var')
rep("""            ch3Fight
              ? { label: '重试本场', action: 'retryCh3Fight', color: C.orange, x: 640 - 280, w: 250 }""",
    """            (ch3Fight || ch4Fight)
              ? { label: '重试本场', action: 'retryCh3Fight', color: C.orange, x: 640 - 280, w: 250 }""", 'defeat retry label')
rep("""            else if (b.action === 'retryCh3Fight') {
              const n = Number(String(this.script && this.script.stage || '').slice(-1)) || 1;
              this.restartCh3Fight(n);
            }""",
    """            else if (b.action === 'retryCh3Fight') {
              const n = Number(String(this.script && this.script.stage || '').slice(-1)) || 1;
              if (this.script && this.script.id === 'ch4_finals') this.restartCh4Fight(n);
              else this.restartCh3Fight(n);
            }""", 'defeat retry handler')

# 12) ch4 methods inserted before "/* ------------------------------------------------ turn flow */"
CH4_METHODS = r"""    /* ================================================================ 第四章 · 正式赛 脚本与沙球机制 */
    /* 第四章剧情保护：手鞠/沙球我爱罗不会被打死；我爱罗沙球前若单次伤害致死则压到 48%（低于半血触发变身） */
    ch4GuardDamage(actor, t, sk, dmg) {
      const sc = this.script;
      if (!sc || !t) return dmg;
      if (sc.stage === 'fight2' && t.team === 'enemy' && t.key === 'temari') {
        return Math.min(dmg, Math.max(0, t.hp - 1));
      }
      if (sc.stage === 'fight3' && t.uid === sc.gaaraUid) {
        if (t.sandBall) return Math.min(dmg, Math.max(0, t.hp - 1));
        const floorHp = Math.max(1, Math.ceil(t.maxHp * 0.48));
        if (t.hp - dmg <= 0) return Math.max(0, t.hp - floorHp);
      }
      return dmg;
    }
    ch4AfterDamage(actor, t, sk) {
      const sc = this.script;
      if (!sc || sc.stage !== 'fight3' || !t || t.uid !== sc.gaaraUid) return;
      if (t.sandBall && sk && (sk.special === 'chidoriRush' || sk.id === 's_ult')) {
        sc.flags.chidoriHit = true;
        this.scheduleStory();
      } else if (!t.sandBall && t.hp < t.maxHp * 0.5) {
        this.scheduleStory();
      }
    }
    /* 沙球形态的沙棘反击：播放「攻击」动作条 → 约 300ms 沙刺攒射 → 对 1 格内敌人造成伤害 */
    async performGaaraBallStrike(g, target, opts) {
      opts = opts || {};
      if (!g || !g.alive || !g.sandBall || !target || !target.alive) return false;
      const state = this.state;
      const dx = target.x - g.x;
      if (dx > 0) g.facing = 1; else if (dx < 0) g.facing = -1;
      delete this.poses[g.uid];
      g.hurt = null;
      g.anim = { name: 'gaara_ball_attack', t0: this.now(), loop: false };
      AudioMan.play('synth_slash', 0.9);
      await this.sleep(300);
      g.anim = null;
      if (!target.alive) return true;
      this.screenShake(4, 180);
      const sk = SKILLS.gaara_ball_strike || { id: 'gaara_ball_strike', name: '砂棘', power: 80 };
      const dmg = Core.calcDamage(state, g, target, sk, { roll: 0.5, crit: false });
      const r = Core.applyDamage(target, dmg, state);
      this.floaterUnit(target, String(r.total) + (r.absorbed ? ' 盾-' + r.absorbed : ''), '#ffb347', { size: 22 });
      AudioMan.play('synth_hit', 0.8);
      this.addLog(`敌 ${g.name} 的沙球暴起沙棘 → ${target.name} 受到 ${r.total} 点伤害`, '#ffb0b0');
      if (!target.isDummy) state.stats.damageTaken += r.total;
      if (target.hp <= 0) {
        Core.killUnit(target, state);
        this.onUnitDeath(target, g);
      }
      await this.sleep(140);
      if (this.script && this.script.id === 'ch4_finals' && !this.cinema) {
        if (this.checkAndFinish()) this.finishBattle();
      }
      return true;
    }
    ch4SetupFight(n) {
      const sc = this.script;
      this.ch3ClearArena();
      const sp = n === 3 ? { ally: 'sasuke', enemy: 'gaara_boss' } : { ally: 'shikamaru', enemy: 'temari' };
      const at = this.freeTile([[6, 6], [5, 6], [6, 5], [6, 7]], 6, 6, 5) || { x: 6, y: 6 };
      const a = this.addUnit(sp.ally, 'ally', at.x, at.y, {});
      if (a) {
        a.facing = 1; a.acted = false; a.statuses = []; a.cooldowns = {};
        if (a.maxChakra) a.chakra = a.maxChakra;
        this.appearWithSmoke(a, 130);
      }
      const bt = this.freeTile([[9, 6], [10, 6], [9, 5], [9, 7]], 9, 6, 5) || { x: 9, y: 6 };
      const b = this.addUnit(sp.enemy, 'enemy', bt.x, bt.y, {});
      if (b) {
        b.facing = -1; b.acted = false; b.statuses = []; b.cooldowns = {};
        if (b.maxChakra) b.chakra = b.maxChakra;
        this.appearWithSmoke(b, 130);
        if (sp.enemy === 'gaara_boss') sc.gaaraUid = b.uid;
      }
      sc.stage = 'fight' + n;
      this.waveTotal = 1;
      if (n === 2) {
        this.objective = '第四场：操控鹿丸击败手鞠（取得优势后鹿丸会因查克拉不足认输）';
        this.phaseLabel = '第四场 · 鹿丸 VS 手鞠';
        this.banner = { title: '第 四 场', sub: `${a ? a.name : ''} VS ${b ? b.name : ''} · 1 对 1`, t0: this.now(), dur: 2100, theme: 'enemy' };
        this.addLog('【第四场】奈良鹿丸 VS 手鞠！把她打到半血以下，将触发鹿丸查克拉不足认输的剧情。', '#ffe08a');
      } else {
        this.objective = '第二场：操控佐助击败我爱罗';
        this.phaseLabel = '第二场 · 佐助 VS 我爱罗';
        this.banner = { title: '第 二 场', sub: `${a ? a.name : ''} VS ${b ? b.name : ''} · 1 对 1`, t0: this.now(), dur: 2100, theme: 'enemy' };
        this.addLog('【第二场（延期赛）】宇智波佐助 VS 我爱罗！', '#ffe08a');
      }
      AudioMan.play('synth_turn_enemy');
      return { a, b };
    }
    async storyCh4Clear(n) {
      const sc = this.script;
      sc.stage = 'clear' + n;
      sc.flags['fight' + n + 'Done'] = true;
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      this.state.stats.turns = this.state.turn;
      const st = this.state.stats; let mvp = null, best = -1;
      for (const u of this.state.units) if (u.team === 'ally' && !u.isClone) {
        const d = st.byUnit[u.uid] || 0;
        if (d > best) { best = d; mvp = u; }
      }
      st.mvp = mvp ? mvp.name : '—';
      this.stageClearInfo = { title: '第 一 场 · 胜 利', sub: `${this.chapter.numeral} · ${this.chapter.name} · 第一场战果` };
      this.overlay = 'stageClear'; this.overlayT0 = this.now();
      AudioMan.play('synth_win');
      this.addLog('✅ 第一场正式赛胜利！漩涡鸣人晋级。', '#8fe0a8');
    }
    async storyCh4StartFight(n) {
      const sc = this.script;
      if (n === 2) {
        await this.playDialogue(DIALOGUES.ch4_f1_post, '正式赛 · 换场');
        sc.flags.fight1Done = true;
        this.ch4SetupFight(2);
        await this.sleep(360);
      }
    }
    /* 鹿丸取得优势（手鞠 ≤45% 生命）→ 因查克拉不足认输 → 佐助迟到与卡卡西瞬身登场 → 第二场（延期赛）开打 */
    async storyCh4ShikaSurrender() {
      const sc = this.script, state = this.state;
      sc.stage = 'story';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      await this.playDialogue(DIALOGUES.ch4_shika_surrender, '正式赛 · 第四场 结果');
      await this.sleep(200);
      this.ch3ClearArena();
      sc.flags.fight2Done = true;
      // 佐助仍未到场 → 玄间准备宣布判负 → 卡卡西带佐助瞬身到场（白烟）
      await this.playDialogue(DIALOGUES.ch4_sasuke_absent, '正式赛 · 第二场 延期赛');
      const at = this.freeTile([[6, 6], [5, 6], [6, 5], [6, 7]], 6, 6, 5) || { x: 6, y: 6 };
      const sasuke = this.addUnit('sasuke', 'ally', at.x, at.y, {});
      if (sasuke) {
        sasuke.facing = 1; sasuke.acted = false; sasuke.statuses = []; sasuke.cooldowns = {};
        if (sasuke.maxChakra) sasuke.chakra = sasuke.maxChakra;
        this.appearWithSmoke(sasuke, 150);
      }
      const kt = this.freeTile([[4, 6], [3, 6], [4, 5], [4, 7], [5, 5]], 4, 6, 5) || { x: 4, y: 6 };
      const kakashi = this.addUnit('kakashi', 'ally', kt.x, kt.y, {});
      if (kakashi) {
        kakashi.isStoryNpc = true; kakashi.acted = true; kakashi.facing = 1; kakashi.statuses = []; kakashi.cooldowns = {};
        this.appearWithSmoke(kakashi, 150);
      }
      this.screenShake(4, 220);
      await this.sleep(520);
      await this.playDialogue(DIALOGUES.ch4_sasuke_arrive, '正式赛 · 第二场 延期赛');
      const gt = this.freeTile([[9, 6], [10, 6], [9, 5], [9, 7]], 9, 6, 5) || { x: 9, y: 6 };
      const gaara = this.addUnit('gaara_boss', 'enemy', gt.x, gt.y, {});
      if (gaara) {
        gaara.facing = -1; gaara.acted = false; gaara.statuses = []; gaara.cooldowns = {};
        if (gaara.maxChakra) gaara.chakra = gaara.maxChakra;
        this.appearWithSmoke(gaara, 140);
        sc.gaaraUid = gaara.uid;
      }
      sc.stage = 'fight3';
      this.objective = '第二场：操控佐助击败我爱罗';
      this.phaseLabel = '第二场 · 佐助 VS 我爱罗';
      this.waveTotal = 1;
      this.banner = { title: '第 二 场', sub: '宇智波佐助 VS 我爱罗 · 1 对 1', t0: this.now(), dur: 2100, theme: 'enemy' };
      AudioMan.play('synth_turn_enemy');
      this.addLog('【第二场（延期赛）】宇智波佐助 VS 我爱罗！', '#ffe08a');
      await this.sleep(360);
    }
    /* 我爱罗半血以下：播放「变身」→ 沙球形态（不可移动 / 沙棘反击 / 全忍术 1 伤害，仅千鸟正常）→ 手鞠勘九郎担忧 + 佐助提示千鸟 */
    async storyCh4GaaraBall() {
      const sc = this.script, state = this.state;
      const g = state.units.find(u => u.uid === sc.gaaraUid && u.alive);
      if (!g) return;
      sc.flags.ballTransform = true;
      sc.stage = 'story';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      this.banner = null;
      g.hurt = null; delete this.moves[g.uid]; delete this.poses[g.uid];
      g.statuses = [];
      g.anim = { name: 'gaara_ball_transform', t0: this.now(), loop: false };
      AudioMan.play('synth_genjutsu', 0.8);
      this.screenShake(5, 260);
      const tfMeta = ASSET_META['gaara_ball_transform'] || { durs: [80, 80, 80, 90, 90, 100, 100, 110, 110, 120, 120, 130] };
      const tfDur = this.stripDuration(tfMeta) * 1000;
      await this.sleep(tfDur * 0.72);
      this.spawnFx({ proc: 'slam', color: '#e8cf9a', size: 150, yOff: -4, dur: 320 }, this.cx(g.x), this.baseY(g.y) - 18, false);
      await this.sleep(tfDur * 0.28 + 80);
      g.anim = null;
      // 切换为沙球形态（待机 gaara_ball_idle / 攻击 gaara_ball_attack），不可移动
      g.sandBall = true;
      g.sprite = { idle: 'gaara_ball_idle', move: 'gaara_ball_idle', hurt: 'gaara_ball_idle', attack: 'gaara_ball_attack', cast: 'gaara_ball_idle' };
      g.move = 0;
      g.acted = false;
      g.shieldBreaks = 0; g.rage = false; g._rageFx = false;
      this.addLog('🌀 我爱罗用细沙将全身层层包裹，缩成了一颗坚硬的沙球！沙球无法移动，靠近者会被沙棘攻击；所有忍术只能造成 1 点伤害，只有奥义·千鸟能正常破防！', '#ffe08a');
      this.toastMsg('沙球形态 · 仅奥义·千鸟可破防！', '#ffe08a');
      await this.playDialogue(DIALOGUES.ch4_ball_enter, '正式赛 · 沙球');
      // 保证玩家能用千鸟破防：补足查克拉并重置千鸟冷却
      const s = state.units.find(u => u.team === 'ally' && u.alive && !u.isStoryNpc && !u.isClone);
      if (s) {
        if (s.maxChakra) s.chakra = Math.max(s.chakra, 52);
        if (s.cooldowns) { for (const k of Object.keys(s.cooldowns)) if (/s_ult/i.test(k)) delete s.cooldowns[k]; }
        s.acted = false;
      }
      sc.stage = 'fight3';
      sc.flags.ballStrikeDone = false;
      this.objective = '用奥义·千鸟击破沙球！（其他忍术只能造成 1 点伤害）';
      this.phaseLabel = '第二场 · 佐助 VS 我爱罗（沙球）';
      this.addLog('💡 提示：沙球形态下其他忍术只能造成 1 点伤害——请使用佐助的奥义「千鸟」！已为佐助补足查克拉并重置千鸟冷却。', '#59c8ff');
      await this.sleep(200);
    }
    async storyCh4BallStrike() {
      const sc = this.script, state = this.state;
      const g = state.units.find(u => u.uid === sc.gaaraUid && u.alive);
      const s = state.units.find(u => u.team === 'ally' && u.alive && !u.isStoryNpc && !u.isClone);
      if (!g || !s || !g.sandBall) return;
      sc.stage = 'story';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      await this.performGaaraBallStrike(g, s, { approach: true });
      if (this.state.over) return;
      if (sc.stage === 'story') sc.stage = 'fight3';
      if (s.alive) await this.sleep(120);
    }
    /* 千鸟命中沙球：众人反应 → 「解除」沙球瓦解露出半尾兽化 → 马基斥责 / 木叶崩溃开始 → 手鞠勘九郎白烟入场 → 三人瞬身消失 → 本章结束 */
    async storyCh4ChidoriRelease() {
      const sc = this.script, state = this.state;
      sc.stage = 'story';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      this.banner = null;
      const g = state.units.find(u => u.uid === sc.gaaraUid && u.alive);
      const s = state.units.find(u => u.team === 'ally' && u.alive && !u.isStoryNpc && !u.isClone);
      if (g) { g.anim = null; g.hurt = null; delete this.poses[g.uid]; }
      await this.playDialogue(DIALOGUES.ch4_after_chidori, '正式赛 · 千鸟命中');
      if (!g) return;
      // 「解除」动作：沙球瓦解，露出半尾兽化的身躯
      g.hurt = null; delete this.moves[g.uid]; delete this.poses[g.uid];
      g.anim = { name: 'gaara_ball_release', t0: this.now(), loop: false };
      AudioMan.play('synth_genjutsu', 0.8);
      this.screenShake(6, 300);
      const rlMeta = ASSET_META['gaara_ball_release'] || { durs: [80, 80, 90, 90, 100, 100, 100, 110, 110, 130] };
      const rlDur = this.stripDuration(rlMeta) * 1000;
      await this.sleep(rlDur * 0.55);
      this.spawnFx({ proc: 'slam', color: '#e8cf9a', size: 170, yOff: -6, dur: 360 }, this.cx(g.x), this.baseY(g.y) - 18, false);
      this.screenShake(8, 300);
      await this.sleep(rlDur * 0.45 + 80);
      g.anim = null;
      g.sandBall = false;
      g.statuses = []; g.rage = false;
      g.sprite = { idle: 'gaara_beast_idle', move: 'gaara_beast_move', hurt: 'gaara_beast_hurt', attack: 'gaara_beast_attack', cast: 'gaara_beast_cast' };
      g.move = 3;
      g.name = '我爱罗·半尾兽化';
      g.portrait = 'gaara_beast';
      if (s && s.x > g.x) g.facing = 1; else if (s && s.x < g.x) g.facing = -1;
      this.addLog('💥 沙球从内部崩塌瓦解——露出了半身已与砂铠融为一体的我爱罗！', '#ffe08a');
      await this.sleep(420);
      await this.playDialogue(DIALOGUES.ch4_release_maki, '正式赛 · 木叶崩溃计划');
      // 手鞠 & 勘九郎白烟入场（出现在我爱罗相邻格）
      const gx = g.x, gy = g.y;
      const cands = [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1], [gx - 1, gy - 1], [gx - 1, gy + 1], [gx + 1, gy - 1], [gx + 1, gy + 1]];
      const t1 = this.freeTile(cands, gx, gy, 3) || { x: Math.max(2, gx - 1), y: gy };
      const temari = this.addUnit('temari', 'enemy', t1.x, t1.y, {});
      if (temari) { temari.isStoryNpc = true; temari.acted = true; temari.statuses = []; temari.cooldowns = {}; temari.facing = (s && s.x < temari.x) ? -1 : 1; this.appearWithSmoke(temari, 140); }
      const t2 = this.freeTile(cands, gx, gy, 3) || { x: Math.min(13, gx + 1), y: gy };
      const kankuro = this.addUnit('kankuro', 'enemy', t2.x, t2.y, {});
      if (kankuro) { kankuro.isStoryNpc = true; kankuro.acted = true; kankuro.statuses = []; kankuro.cooldowns = {}; kankuro.facing = (s && s.x < kankuro.x) ? -1 : 1; this.appearWithSmoke(kankuro, 140); }
      await this.sleep(520);
      await this.playDialogue(DIALOGUES.ch4_sand_vanish, '正式赛 · 砂隐撤退');
      for (const u of [temari, kankuro, g]) {
        if (!u) continue;
        this.spawnFx({ id: 'fx_smoke', size: 130, dur: 360, alpha: 0.9 }, this.cx(u.x), this.baseY(u.y) - 24, false);
      }
      AudioMan.play('synth_clone2', 0.8);
      for (const u of [temari, kankuro, g]) {
        if (!u) continue;
        Core.killUnit(u, state);
        u.hp = 0; u.alive = false; u.anim = null; u.hurt = null;
        state.units = state.units.filter(x => x !== u);
      }
      await this.sleep(420);
      sc.flags.fight3Done = true;
      sc.stage = 'done';
      this.state.over = 'win';
      this.addLog('🏁 砂隐三人瞬身离开会场，木叶崩溃计划全面爆发——第四章「正式赛」结束。', '#8fe0a8');
    }
    restartCh4Fight(n) {
      const specs = {
        1: { ally: 'naruto', enemy: 'neji' },
        2: { ally: 'shikamaru', enemy: 'temari' },
        3: { ally: 'sasuke', enemy: 'gaara_boss' },
      };
      const sp = specs[n] || specs[1];
      const chapter = Object.assign({}, this.chapter, {
        heroes: [{ key: sp.ally, x: 6, y: 6 }],
        enemies: [{ key: sp.enemy, x: 9, y: 6 }],
      });
      this.game.startBattle(chapter, { skipStory: true, ch4Stage: 'fight' + n });
    }

"""
rep("    /* ------------------------------------------------ turn flow */",
    CH4_METHODS + "    /* ------------------------------------------------ turn flow */", 'insert ch4 methods')

io.open(p, 'w', encoding='utf-8').write(s)
print('battle.js patched')
