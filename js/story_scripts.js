/* NarutoTactics - chapter story scripts & unified event registry
 *
 * 2026-12-24 维护性重构：从 js/battle.js 抽出全部章节剧情脚本（第一章至第六章）、
 * 章节专用保护/换场/重试逻辑与事件路由表，battle.js 仅保留通用战斗引擎与 runStory 调度。
 * 依赖：Core / AudioMan / DIALOGUES / SKILLS / ASSET_META 等全局；MAP_Y / TILE / C 由 battle.js 注入。
 * 新增章节剧情时：在 install() 的 methods 里加方法，并在 EVENT_HANDLERS 注册「事件名 → 方法名」。
 */
(function (root) {
  'use strict';

  // 事件名 → Battle 方法名（事件名由 next*Event() 返回；需要数字参数的事件见 eventArgs）
  const EVENT_HANDLERS = {
    // 第一章 · 雾中大桥
    kakashiJoin: 'storyKakashiJoin',
    phase2Start: 'storyPhase2',
    phase3Start: 'storyPhase3',
    // 第二章 · 死亡森林
    ch2Fight1Clear: 'storyCh2Fight1Clear',
    ch2Curse: 'storyCh2Curse',
    ch2LeeEnter: 'storyCh2LeeEnter',
    ch2Rescue: 'storyCh2Rescue',
    ch2Victory: 'storyCh2Victory',
    // 第三章 · 预选赛
    ch3Clear1: 'storyCh3Clear',
    ch3Clear2: 'storyCh3Clear',
    ch3Clear3: 'storyCh3Clear',
    ch3ToDuel2: 'storyCh3StartDuel',
    ch3ToDuel3: 'storyCh3StartDuel',
    ch3Finale: 'storyCh3Finale',
    // 第四章 · 正式赛
    ch4Clear1: 'storyCh4Clear',
    ch4Clear2: 'storyCh4Clear',
    ch4Clear3: 'storyCh4Clear',
    ch4ToFight2: 'storyCh4StartFight',
    ch4ToFight3: 'storyCh4StartFight',
    ch4ShikaSurrender: 'storyCh4ShikaSurrender',
    ch4GaaraBall: 'storyCh4GaaraBall',
    ch4BallStrike: 'storyCh4BallStrike',
    ch4ChidoriRelease: 'storyCh4ChidoriRelease',
    // 第五章 · 木叶崩溃 前篇 / 第六章 · 后篇
    ch5aShinoJoin: 'storyCh5aShinoJoin',
    ch5aFight1Clear: 'storyCh5aFight1Clear',
    ch5aSasukeFall: 'storyCh5aSasukeFall',
    ch5aSandClones: 'storyCh5aSandClones',
    ch5aGaaraDown: 'storyCh5aGaaraDown',
    ch5Mid: 'storyCh5Mid',
    ch5Finale: 'storyCh5Finale',
  };

  function eventArgs(ev) {
    let m = /^ch3Clear([123])$/.exec(ev);
    if (m) return [Number(m[1])];
    m = /^ch3ToDuel([23])$/.exec(ev);
    if (m) return [Number(m[1])];
    m = /^ch4Clear([123])$/.exec(ev);
    if (m) return [Number(m[1])];
    m = /^ch4ToFight([23])$/.exec(ev);
    if (m) return [Number(m[1])];
    return [];
  }

  /* 把剧情脚本方法挂到 Battle.prototype，并让闭包内可直接用 MAP_Y / TILE / C */
  function install(Battle, ctx) {
    if (!Battle || !Battle.prototype) throw new Error('StoryScripts.install: Battle missing');
    const MAP_Y = ctx.MAP_Y, TILE = ctx.TILE, C = ctx.C;
    class StoryMethods {
    /* ================================================================ STORY SCRIPT（第一章雾中大桥 / 第二章死亡森林） */
    initStory() {
      const ch = this.chapter;
      if (!ch) return;
      if (ch.script === 'ch1_ambush') {
        this.script = {
          id: 'ch1_ambush',
          stage: 'tutorial', // tutorial | fight1prep | fight1 | phase2 | fight2 | phase3prep | fight3 | done
          flags: { kakashiJoined: false, phase2: false, cloneSpawned: false, phase3: false, hakuJoined: false },
          cloneUid: null,
        };
        if (ch.tutorial && ch.tutorial.steps && ch.tutorial.steps.length) {
          this.tutorial = { active: true, idx: 0, done: false, steps: ch.tutorial.steps.map(s => Object.assign({}, s)) };
        }
        this.objective = '完成基础指引，击退雾隐忍者';
        this.phaseLabel = '第一场 · 雾中伏击';
        this.waveTotal = 2;
        this.addLog('【基础指引】按照画面顶部提示，完成选择人物、移动与攻击。', '#ffe08a');
        return;
      }
      if (ch.script === 'ch2_death_forest') {
        this.script = {
          id: 'ch2_death_forest',
          // fight1 | story1 | fight2 | story2 | fight3 | story3 | done
          stage: 'fight1',
          flags: { curseDone: false, leeJoined: false, rescueDone: false, awakened: false },
        };
        this.objective = '第一场：击败伪装成草忍的大蛇丸与三名音忍';
        this.phaseLabel = '第一场 · 草忍的袭击';
        this.waveTotal = 4;
        this.addLog('【第一场】第七班在死亡森林遭遇伪装成草忍首领的大蛇丸！', '#ffe08a');
        return;
      }
      if (ch.script === 'ch3_prelims') {
        this.script = {
          id: 'ch3_prelims',
          // fight1 | clear1 | fight2 | clear2 | fight3 | clear3 | finale | done
          stage: 'fight1',
          flags: { duel1: false, duel2: false, duel3: false, ex1: false, ex2: false, ex3: false },
        };
        this.objective = '第一场：佐助仅以体术击败赤胴铠';
        this.phaseLabel = '第一场 · 佐助 VS 赤胴铠';
        this.waveTotal = 1;
        this.addLog('【预选赛】规则：一对一，一方死亡、认输或被判定无法继续战斗即结束。', '#ffe08a');
        this.addLog('【第一场】宇智波佐助 VS 赤胴铠（咒印未愈，只能使用普攻与「狮子连弹」）', '#ffe08a');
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
      if (ch.script === 'ch5a_forest') {
        this.script = {
          id: 'ch5a_forest',
          // fight1 (佐助+志乃 vs 勘九郎+手鞠) | transition1 | fight2 (佐助 vs 半尾兽化我爱罗·剧情必败) | transition2 | fight3 (鸣人+小樱+佐助 vs 半尾兽化我爱罗+2砂分身) | epilogue | done
          stage: 'fight1',
          flags: { shinoJoined: false, fight1Done: false, fight2Started: false, sasukeFell: false, clonesSpawned: false, gaaraWoken: false },
        };
        this.objective = '森林追击：佐助与志乃迎战勘九郎、手鞠';
        this.phaseLabel = '森林追击 · 佐助 VS 勘九郎 & 手鞠';
        this.waveTotal = 2;
        // 志乃不在初始战场：先移出（脚本 ch5aShinoJoin 会在战斗开始后让他从林间现身加入）
        this.state.units = this.state.units.filter(u => !(u.team === 'ally' && u.key === 'shino'));
        this.addLog('【第五章 · 木叶崩溃 前篇】佐助独自追上带走我爱罗的砂隐三人！', '#ffe08a');
        return;
      }
      if (ch.script === 'ch5_rooftop') {
        this.script = {
          id: 'ch5_rooftop',
          // fight | finale | done
          stage: 'fight',
          flags: { mid: false, fuujin: false },
        };
        this.objective = '屋顶决战：操控三代目火影击败大蛇丸';
        this.phaseLabel = '屋顶决战 · 三代目火影 VS 大蛇丸';
        this.waveTotal = 1;
        this.addLog('【第五章 · 木叶崩溃】紫色的结界封住了屋顶，三代目火影与大蛇丸师徒对峙！', '#c9a4ff');
        this.addLog('【屋顶决战】操控猿飞日斩，在结界内击败大蛇丸！', '#ffe08a');
        return;
      }
    }

    nextStoryEvent() {
      const sc = this.script;
      if (!sc) return null;
      if (sc.id === 'ch2_death_forest') return this.nextCh2Event();
      if (sc.id === 'ch3_prelims') return this.nextCh3Event();
      if (sc.id === 'ch4_finals') return this.nextCh4Event();
      if (sc.id === 'ch5a_forest') return this.nextCh5aEvent();
      if (sc.id === 'ch5_rooftop') return this.nextCh5Event();
      if (sc.stage === 'tutorial') {
        if (!(this.tutorial && this.tutorial.done)) return null;
        // 卡卡西不立即登场：第一轮全部角色行动结束（进入第 2 回合）后，或两名雾隐忍者都被击败后才从地图右侧赶来
        const enemiesLeft = this.combatEnemies().filter(u => u.alive).length;
        return (this.state.turn >= 2 || enemiesLeft === 0) ? 'kakashiJoin' : null;
      }
      if (sc.stage === 'fight1') return this.combatEnemies().filter(u => u.alive).length === 0 ? 'phase2Start' : null;
      if (sc.stage === 'fight2') return this.combatEnemies().filter(u => u.alive).length === 0 ? 'phase3Start' : null;
      return null;
    }
    /* 第二章 · 死亡森林：按阶段返回下一剧情事件 */
    nextCh2Event() {
      const sc = this.script;
      const enemiesLeft = this.combatEnemies().filter(u => u.alive).length;
      if (sc.stage === 'fight1') return enemiesLeft === 0 ? 'ch2Fight1Clear' : null;
      // 第一场结算画面显示期间暂停，等玩家点「继续剧情」后再推进咒印演出
      if (sc.stage === 'story1') return this.overlay === 'stageClear' ? null : 'ch2Curse';
      if (sc.stage === 'fight2') {
        if (!sc.flags.leeJoined && enemiesLeft > 0) return 'ch2LeeEnter';
        if (enemiesLeft === 0) return 'ch2Victory';
        if (this.alive('ally').length === 0) return 'ch2Rescue';
        return null;
      }
      if (sc.stage === 'fight3') return enemiesLeft === 0 ? 'ch2Victory' : null;
      return null;
    }
    /* 第三章 · 预选赛：三场玩家操控的 1V1 + 三场剧情表演战，按阶段返回下一事件 */
    nextCh3Event() {
      const sc = this.script;
      const enemiesLeft = this.combatEnemies().filter(u => u.alive).length;
      if (sc.stage === 'fight1' || sc.stage === 'fight2' || sc.stage === 'fight3') {
        return enemiesLeft === 0 ? 'ch3Clear' + sc.stage.slice(5) : null;
      }
      // 每场战果结算画面显示期间暂停，玩家点「继续剧情」后再推进下一段
      if (sc.stage === 'clear1' || sc.stage === 'clear2') {
        return this.overlay === 'stageClear' ? null : 'ch3ToDuel' + (Number(sc.stage.slice(5)) + 1);
      }
      if (sc.stage === 'clear3') return this.overlay === 'stageClear' ? null : 'ch3Finale';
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

    /* 事件 1：第一轮全部行动结束（或两名雾隐忍者均被击败）→ 卡卡西从地图右侧以烟雾现身并加入战斗（假死→替身术） */
    async storyKakashiJoin() {
      const sc = this.script;
      sc.stage = 'fight1prep';
      this.objective = '与卡卡西一起击退雾隐忍者';
      const tile = this.freeTile([[9, 3], [8, 3], [9, 4], [8, 4], [9, 2], [8, 2], [10, 3], [9, 1], [8, 1], [7, 3]], 9, 3, 5);
      let k = null;
      if (tile) {
        k = this.addUnit('kakashi', 'ally', tile.x, tile.y, this.chapter.heroBonus || {});
        // 若本轮我方已有角色行动过（例如提前击败两名杂兵），卡卡西等下回合行动；第 2 回合开始时登场则可立即行动
        k.acted = this.state.units.some(u => u.team === 'ally' && !u.isStoryNpc && u !== k && u.acted);
        k.facing = -1; // 从地图右侧现身，面向左侧敌人
        this.appearWithSmoke(k, 130);
        this.screenShake(3, 160);
        this.addLog('💨 一阵白烟炸开——卡卡西从地图右侧赶来，出现在战场上！', '#ffe08a');
      }
      await this.sleep(460);
      await this.playDialogue(DIALOGUES.ch1_kakashi_reveal, '卡卡西现身');
      if (k) {
        const msg = k.acted ? '卡卡西加入了战斗！（下回合可行动）' : '卡卡西加入了战斗！（本回合可行动）';
        this.toastMsg(msg, '#ffe08a');
        this.addLog(msg, '#8fe0a8');
      }
      sc.flags.kakashiJoined = true;
      sc.stage = 'fight1';
      this.objective = '与卡卡西一起击退雾隐忍者';
      this.phaseLabel = '第一场 · 雾中伏击';
      this.waveTotal = 2;
      await this.sleep(180);
    }
    /* 事件 2：击退两名雾隐忍者 → 浓雾 + 再不斩登场 → 旁白说完水牢术后才演再不斩瞬移到卡卡西身后施术 → 水分身 → 第二场战斗（不恢复我方状态） */
    async storyPhase2() {
      const sc = this.script;
      sc.stage = 'phase2';
      this.fogTarget = 1; this.fogT0 = this.now();
      this.objective = '浓雾笼罩了桥面……';
      this.phaseLabel = '第二场 · 水牢与水分身';
      this.addLog('🌫 浓雾骤然加重，整座桥面都被吞没……', '#cfd8e8');
      AudioMan.play('synth_water', 0.45);
      await this.sleep(900);
      const state = this.state;
      for (const u of state.units) if (u.team === 'ally' && !u.isStoryNpc) { u.hurt = null; u.anim = null; delete this.moves[u.uid]; delete this.poses[u.uid]; }
      let kakashi = state.units.find(u => u.key === 'kakashi' && u.team === 'ally' && !u.isStoryNpc) || null;
      if (kakashi && !kakashi.alive) { kakashi.alive = true; kakashi.hp = Math.max(1, Math.round(kakashi.maxHp * 0.4)); } // 剧情保底：卡卡西必须活着完成水牢演出
      // 1) 再不斩本体先在右侧浓雾中现身（此时尚未抓卡卡西）
      const zSpawn = this.freeTile([[10, 2], [10, 4], [9, 4], [10, 1], [10, 3], [9, 2], [8, 4], [8, 2]], 10, 3, 6) || { x: 10, y: 2 };
      const zb = this.addUnit('zabuza', 'enemy', zSpawn.x, zSpawn.y, {});
      zb.isStoryNpc = true; zb.isBoss = false; zb.acted = true; zb.facing = -1;
      zb.statuses = []; zb.cooldowns = {}; zb.anim = null; zb.hurt = null;
      this.appearWithSmoke(zb, 150);
      this.addLog('🌫 浓雾中浮现出一个高大的身影……', '#cfd8e8');
      await this.sleep(420);
      // 2) 对话前半：直到旁白说完「再不斩瞬间结印……凝成一颗旋转的水球！」
      await this.playDialogue(DIALOGUES.ch1_zabuza_enter, '再不斩登场');
      // 3) 旁白说完后才演出：再不斩瞬移到卡卡西身后施展水牢术；卡卡西进入受击动画（水牢中定格受击最后一帧）
      if (kakashi) {
        delete this.moves[kakashi.uid]; delete this.poses[kakashi.uid];
        kakashi.isStoryNpc = true; kakashi.acted = true; kakashi.anim = null; kakashi.hurt = null;
        const behind = this.pickBehindTile(kakashi, state);
        if (behind) {
          const oldCx = this.cx(zb.x), oldBase = this.baseY(zb.y);
          zb.x = behind.x; zb.y = behind.y;
          zb.facing = kakashi.x > zb.x ? 1 : (kakashi.x < zb.x ? -1 : zb.facing);
          this.spawnFx({ id: 'fx_smoke', size: 110, dur: 260, alpha: 0.85 }, oldCx, oldBase - 24, false);
          this.spawnFx({ id: 'fx_smoke', size: 130, dur: 280, alpha: 0.9 }, this.cx(zb.x), this.baseY(zb.y) - 24, false);
          AudioMan.play('synth_clone2', 0.7);
          await this.sleep(260);
        }
        const tnow = this.now();
        Core.startPrison(state, zb, kakashi, 999, { id: 'zabuza_prison', holdStrip: 'zabuza_prison', story: true });
        const stC = Core.hasStatus(zb, 'waterPrison'); if (stC) stC.t0 = tnow;
        const stT = Core.hasStatus(kakashi, 'waterPrison'); if (stT) stT.t0 = tnow;
        zb.anim = { name: 'zabuza_prison', t0: tnow, loop: false };
        const hurtName = (kakashi.sprite.hurt && ASSET_META[kakashi.sprite.hurt]) ? kakashi.sprite.hurt : kakashi.sprite.idle;
        kakashi.hurt = { name: hurtName, t0: tnow, dur: 999999 };
        const kcx = this.cx(kakashi.x), kcy = MAP_Y + kakashi.y * TILE + 28;
        this.spawnFx({ id: 'fx_water', size: 175, yOff: 4 }, kcx, kcy, false);
        AudioMan.play('synth_water', 0.9);
        this.screenShake(6, 220);
        this.addLog('💧 再不斩瞬间出现在卡卡西身后，施展「水牢术」将卡卡西困住了！', '#8fe0ff');
        this.objective = '击败再不斩的水分身，救出卡卡西';
        await this.sleep(620);
      }
      // 4) 水牢中的对话：卡卡西「水牢术！」+ 再不斩「……接下来——水分身！」
      await this.playDialogue(DIALOGUES.ch1_water_prison, '水牢术');
      // 5) 水分身从水中现身
      const ctile = this.freeTile([[6, 3], [6, 4], [7, 3], [7, 2], [5, 3], [5, 4], [7, 4], [6, 2], [4, 3], [4, 4]], 6, 3, 6);
      if (ctile) {
        const cl = this.addUnit('zabuza_clone_story', 'enemy', ctile.x, ctile.y, {});
        cl.facing = -1; cl.acted = false; cl.statuses = []; cl.cooldowns = {}; cl.hp = cl.maxHp;
        sc.cloneUid = cl.uid;
        this.spawnFx({ id: 'fx_water', size: 185, yOff: 4 }, this.cx(cl.x), MAP_Y + cl.y * TILE + 28, false);
        AudioMan.play('synth_water', 0.8);
        this.screenShake(4, 180);
        this.toastMsg('水分身出现了！', '#8fe0ff');
        this.addLog('💧 再不斩施展「水分身」——与本体同血量、除水分身外继承本体全部技能的强敌登场！', '#9fe0ff');
        await this.sleep(560);
      }
      // 6) 对话后半：水面翻涌 + 第七班反应 + 第二场战斗提示
      await this.playDialogue(DIALOGUES.ch1_clone_enter, '水分身');
      sc.flags.phase2 = true;
      sc.flags.cloneSpawned = true;
      sc.stage = 'fight2';
      this.objective = '击败再不斩的水分身，救出卡卡西';
      this.phaseLabel = '第二场 · 水牢与水分身';
      this.waveTotal = 1;
      this.clearTransientFx(); // 只清理画面残留特效，不恢复我方生命/查克拉/冷却/状态
      this.banner = { title: '第二场战斗', sub: '击败再不斩的水分身，救出卡卡西！', t0: this.now(), dur: 2100, theme: 'enemy' };
      AudioMan.play('synth_turn_enemy');
      this.addLog('【第二场战斗】击败再不斩的水分身！（我方状态保留，不恢复）', '#ffe08a');
    }
    /* 事件 3：击败水分身 → 卡卡西破牢恢复待机 → 双方对话 → 再不斩本体与卡卡西参战 → 白烟雾登场对话 → 最终决战（不恢复我方状态） */
    async storyPhase3() {
      const sc = this.script;
      sc.stage = 'phase3prep';
      const state = this.state;
      const kk = state.units.find(u => u.key === 'kakashi');
      const zb = state.units.find(u => u.key === 'zabuza' && u.isStoryNpc);
      this.fogTarget = 0.55; this.fogT0 = this.now();
      if (kk) {
        const kx = this.cx(kk.x), ky = MAP_Y + kk.y * TILE + 28;
        this.spawnFx({ id: 'fx_water', size: 175, yOff: 4 }, kx, ky, false);
        AudioMan.play('synth_water', 0.9);
        this.screenShake(5, 200);
      }
      if (zb && kk) Core.releasePrison(state, zb.uid);
      if (kk) { kk.hurt = null; kk.anim = null; }
      this.addLog('💧 水牢崩散，卡卡西重获自由！', '#9fe0ff');
      await this.sleep(450);
      await this.playDialogue(DIALOGUES.ch1_prison_break, '水牢解除');
      // 卡卡西与再不斩本体加入战斗（保留各自当前生命/查克拉/冷却，不恢复状态）
      if (kk) {
        kk.isStoryNpc = false; kk.acted = false; kk.hurt = null; kk.anim = null;
        if (zb) kk.facing = zb.x >= kk.x ? 1 : -1;
        this.addLog('⚔ 卡卡西加入战斗！', '#ffe2a8');
      }
      if (zb) {
        zb.isStoryNpc = false; zb.isBoss = true; zb.acted = false;
        zb.hurt = null; zb.anim = null; zb.statuses = []; zb.cooldowns = {};
        if (kk) zb.facing = kk.x >= zb.x ? 1 : -1;
        this.addLog('⚔ 桃地再不斩亲自加入战斗！', '#ffb0b0');
      }
      this.objective = '击败桃地再不斩与白';
      this.phaseLabel = '最终决战 · 鬼人与白';
      this.waveTotal = 2;
      // 白进入战场（烟雾出场）
      const htile = this.freeTile([[9, 3], [8, 2], [9, 4], [8, 4], [10, 3], [8, 1], [9, 1], [7, 2], [7, 3]], 9, 3, 6);
      if (htile) {
        const haku = this.addUnit('haku', 'enemy', htile.x, htile.y, {});
        haku.facing = -1; haku.acted = false; haku.statuses = []; haku.cooldowns = {};
        this.appearWithSmoke(haku, 130);
        this.addLog('💨 雾气中浮现出一个戴面具的身影——白进入战场！', '#bfeaff');
        await this.sleep(480);
      }
      await this.playDialogue(DIALOGUES.ch1_haku_enter, '白登场');
      sc.flags.phase3 = true;
      sc.flags.hakuJoined = true;
      sc.stage = 'fight3';
      this.objective = '击败桃地再不斩与白';
      this.phaseLabel = '最终决战 · 鬼人与白';
      this.waveTotal = 2;
      this.clearTransientFx();
      this.banner = { title: '最终决战', sub: '击败桃地再不斩与白！', t0: this.now(), dur: 2100, theme: 'enemy' };
      AudioMan.play('synth_turn_enemy');
      this.addLog('【最终决战】击败桃地再不斩与白！（我方状态保留，不恢复）', '#ffe08a');
    }

    /* ============================================================ 第二章 · 死亡森林剧情脚本 */
    /* 第一场胜利 → 战果结算 overlay（玩家点「继续剧情」再推进，避免误判为整章通关） */
    async storyCh2Fight1Clear() {
      const sc = this.script;
      sc.stage = 'story1';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      this.objective = '第一场胜利 · 剧情';
      this.state.stats.turns = this.state.turn;
      // 计算本场 MVP（沿用结算面板口径）
      const st = this.state.stats; let mvp = null, best = -1;
      for (const u of this.state.units) if (u.team === 'ally' && !u.isClone) {
        const d = st.byUnit[u.uid] || 0;
        if (d > best) { best = d; mvp = u; }
      }
      st.mvp = mvp ? mvp.name : '—';
      this.overlay = 'stageClear';
      this.overlayT0 = this.now();
      AudioMan.play('synth_win');
      this.addLog('✅ 第一场战斗胜利！伪装的大蛇丸与三名音忍杂兵被击退。', '#8fe0a8');
    }
    /* 结算后：切换剧情背景 → 大蛇丸感叹佐助 / 种咒印 / 离去 → 鸣人重伤昏迷、佐助高烧昏迷 → 三人众来袭 */
    async storyCh2Curse() {
      const sc = this.script;
      this.overlay = null;
      const state = this.state;
      // 1) 结算画面对话：大蛇丸感叹佐助、种下咒印后离去
      await this.playDialogue(DIALOGUES.ch2_curse, '第一场 · 蛇的印记');
      // 佐助种下咒印（保留「咒印·怒」状态至章节结束）
      const sasuke = state.units.find(a => a.key === 'sasuke' && a.team === 'ally');
      if (sasuke) {
        Core.addStatus(sasuke, { type: 'curseMark', turns: 0, atk: 0.2, dot: 5, source: 'orochimaru_grass' });
        this.spawnFx({ proc: 'slam', color: '#ff3a5a', size: 175, yOff: -10, shake: 8, dur: 420 }, this.cx(sasuke.x), MAP_Y + sasuke.y * TILE + 28, false);
        this.floaterUnit(sasuke, '咒印·怒!', '#ff4a6a', { size: 24, dy: -10, crit: true });
        this.addLog(`🐍 大蛇丸在 ${sasuke.name} 颈上留下三勾玉咒印——获得「咒印·怒」：攻击 +20%，每回合承受 5 点反噬。`, '#ff6a7a');
      }
      // 2) 鸣人重伤昏迷、佐助高烧昏迷：从场上移除（不再作为剧情摆设留在战场上）；保存引用，胜利苏醒时重新加入
      sc.comatoseUnits = [];
      for (const u of state.units) {
        if (u.team === 'ally' && (u.key === 'naruto' || u.key === 'sasuke')) {
          sc.comatoseUnits.push(u);
          this.floaterUnit(u, u.key === 'naruto' ? '重伤昏迷' : '高烧昏迷', '#ffb0b0', { size: 18, dy: -14 });
          this.addLog(`💤 ${u.name} ${u.key === 'naruto' ? '伤势过重' : '因咒印高烧'}，昏迷不醒，被抬离战场。`, '#ffb0b0');
        }
      }
      for (const u of sc.comatoseUnits) {
        const i = state.units.indexOf(u);
        if (i >= 0) state.units.splice(i, 1);
        delete this.moves[u.uid]; delete this.poses[u.uid];
      }
      // 3) 小樱照料两人 → 音忍三人众奉命赶来
      await this.playDialogue(DIALOGUES.ch2_trio_approach, '第一场 · 追兵');
      // 4) 切换为第二场：清场（昏迷的鸣人/佐助已移除，场上仅存小樱，随后李洛克驰援），生成满编音忍三人众
      const dead = state.units.filter(u => u.team === 'enemy');
      for (const u of dead) {
        const i = state.units.indexOf(u);
        if (i >= 0) state.units.splice(i, 1);
      }
      const trioSpawns = [
        { key: 'dosu', x: 9, y: 3 },
        { key: 'zaku', x: 8, y: 2 },
        { key: 'kin', x: 9, y: 5 },
      ];
      for (const s of trioSpawns) {
        const tile = this.freeTile([[s.x, s.y], [s.x - 1, s.y], [s.x, s.y + 1], [s.x, s.y - 1]], s.x, s.y, 4);
        if (!tile) continue;
        const e = this.addUnit(s.key, 'enemy', tile.x, tile.y, this.chapter.heroBonus || {});
        if (e) { e.facing = -1; e.acted = false; e.statuses = []; e.cooldowns = {}; }
        if (e) this.appearWithSmoke(e, 120);
      }
      // 小樱恢复可行动状态并重置为满血（承接照料后独自应战；即使上一场阵亡也复活满血）
      const sakura = state.units.find(a => a.key === 'sakura' && a.team === 'ally');
      if (sakura) {
        sakura.isStoryNpc = false; sakura.acted = false; sakura.alive = true;
        sakura.hp = sakura.maxHp; sakura.chakra = Math.max(sakura.chakra, Math.round(sakura.maxChakra * 0.6));
        sakura.statuses = []; sakura.cooldowns = {}; sakura.hurt = null; sakura.anim = null;
        delete this.moves[sakura.uid]; delete this.poses[sakura.uid];
      }
      sc.stage = 'fight2';
      this.objective = '第二场：小樱迎战音忍三人众（李洛克即将驰援）';
      this.phaseLabel = '第二场 · 音忍三人众';
      this.waveTotal = 3;
      this.clearTransientFx();
      this.banner = { title: '第二场战斗', sub: '音忍三人众奉命追杀佐助！', t0: this.now(), dur: 2100, theme: 'enemy' };
      AudioMan.play('synth_turn_enemy');
      this.addLog('【第二场战斗】小樱独自迎战多斯、萨克、金！（李洛克即将赶来驰援）', '#ffe08a');
      await this.sleep(200);
    }
    /* 第二场开始后：李洛克瞬身进场（脚下像素烟雾），落在小樱身前一格，并与小樱对话 */
    async storyCh2LeeEnter() {
      const sc = this.script;
      const state = this.state;
      const sakura = state.units.find(a => a.key === 'sakura' && a.team === 'ally' && a.alive);
      let tile = null;
      if (sakura) {
        const fx = sakura.facing || 1;
        // 身前一格优先，其次身旁
        tile = this.freeTile([[sakura.x + fx, sakura.y], [sakura.x + fx, sakura.y - 1], [sakura.x + fx, sakura.y + 1],
          [sakura.x - fx, sakura.y], [sakura.x, sakura.y - 1], [sakura.x, sakura.y + 1]], sakura.x + fx, sakura.y, 4);
      }
      if (!tile) tile = this.freeTile([[3, 6], [2, 6], [3, 5], [2, 5]], 3, 6, 4);
      let lee = null;
      if (tile) {
        lee = this.addUnit('lee', 'ally', tile.x, tile.y, this.chapter.heroBonus || {});
        if (lee) {
          lee.facing = -1; lee.acted = false; lee.statuses = []; lee.cooldowns = {};
          // 瞬身进场：脚下像素烟雾（与卡卡西 / 影分身同款出场特效）
          if (lee) this.appearWithSmoke(lee, 130);
          this.screenShake(3, 160);
          this.addLog('💨 一道身影掠过林梢——李洛克瞬身落在小樱身前！', '#8fe0a8');
        }
      }
      await this.sleep(460);
      await this.playDialogue(DIALOGUES.ch2_lee_enter, '第二场 · 青春驰援');
      sc.flags.leeJoined = true;
      this.addLog('⚔ 李洛克加入战斗，与小樱并肩迎战音忍三人众！', '#ffe2a8');
      this.toastMsg('李洛克加入战斗！', '#8fe0a8');
      await this.sleep(160);
    }
    /* 第二场落败分支：第十班三人组救场，满血重置音忍三人众 */
    async storyCh2Rescue() {
      const sc = this.script;
      const state = this.state;
      sc.stage = 'story2';
      this.mode = 'idle'; this.selected = null;
      // 演出救场对话（背景切换为剧情场景由 playDialogue 的 bg 标记处理）
      await this.playDialogue(DIALOGUES.ch2_rescue, '第二场 · 第十班驰援');
      // 倒下的小樱 / 李洛克退出战斗
      for (const u of state.units) {
        if (u.team === 'ally' && (u.key === 'sakura' || u.key === 'lee')) {
          u.isStoryNpc = true; u.acted = true; u.alive = false; u.hp = 0;
          this.addLog(`💤 ${u.name} 力竭倒下，暂时退出战斗。`, '#ffb0b0');
        }
      }
      // 满血重置音忍三人众（移除旧单位后重新生成满状态）
      for (const u of state.units.filter(u => u.team === 'enemy')) {
        const i = state.units.indexOf(u);
        if (i >= 0) state.units.splice(i, 1);
      }
      const trio = [
        { key: 'dosu', x: 9, y: 3 }, { key: 'zaku', x: 8, y: 2 }, { key: 'kin', x: 9, y: 5 },
      ];
      for (const s of trio) {
        const tile = this.freeTile([[s.x, s.y], [s.x - 1, s.y], [s.x, s.y + 1], [s.x, s.y - 1]], s.x, s.y, 4);
        if (!tile) continue;
        const e = this.addUnit(s.key, 'enemy', tile.x, tile.y, {});
        if (e) { e.facing = -1; e.acted = false; e.statuses = []; e.cooldowns = {}; }
        if (e) this.appearWithSmoke(e, 120);
      }
      // 第十班三人组入场（满状态），落在小樱附近空位
      const team = [
        { key: 'shikamaru', x: 2, y: 5 }, { key: 'choji', x: 1, y: 5 }, { key: 'ino', x: 2, y: 6 },
      ];
      for (const s of team) {
        const tile = this.freeTile([[s.x, s.y], [s.x + 1, s.y], [s.x, s.y - 1], [s.x, s.y + 1]], s.x, s.y, 5);
        if (!tile) continue;
        const u = this.addUnit(s.key, 'ally', tile.x, tile.y, {});
        if (u) { u.facing = 1; u.acted = false; u.statuses = []; u.cooldowns = {}; }
        if (u) this.appearWithSmoke(u, 130);
      }
      sc.flags.rescueDone = true;
      sc.stage = 'fight3';
      this.objective = '第三场：第十班迎战满血的音忍三人众';
      this.phaseLabel = '第三场 · 第十班驰援';
      this.waveTotal = 3;
      this.clearTransientFx();
      this.banner = { title: '第三场战斗', sub: '鹿丸、丁次、井野驰援！音忍三人众满血再战！', t0: this.now(), dur: 2400, theme: 'ally' };
      AudioMan.play('synth_turn_enemy');
      this.addLog('【第三场战斗】第十班三人组入阵，音忍三人众以满状态再战！', '#ffe08a');
      await this.sleep(200);
    }
    /* 第二 / 三场胜利 → 鸣人佐助苏醒、众人对话 → 本章通关 */
    async storyCh2Victory() {
      const sc = this.script;
      this.mode = 'idle'; this.selected = null;
      sc.stage = 'story3';
      // 苏醒：鸣人、佐助在第二场已被抬离战场，此时重新加入并恢复（剧情演出用）
      const state = this.state;
      for (const u of (sc.comatoseUnits || [])) {
        if (state.units.indexOf(u) < 0) state.units.push(u);
        u.isStoryNpc = false; u.hurt = null; u.anim = null;
        u.alive = true; u.hp = Math.max(1, Math.round(u.maxHp * 0.35));
        u.acted = true;
        delete this.moves[u.uid]; delete this.poses[u.uid];
      }
      await this.playDialogue(DIALOGUES.ch2_awaken, '第二章 · 苏醒');
      sc.flags.awakened = true;
      sc.stage = 'done';
      // 剧情演出结束，正式结算通关
      this.state.over = 'win';
      this.addLog('🏁 死亡森林的两场战斗结束，第七班与第二班、第十班平安汇合。', '#8fe0a8');
    }

    /* ============================================================ 第三章 · 预选赛剧情脚本 */
    /* 每场 1 对 1 胜利 → 战果结算 overlay（点「继续剧情」再换场，避免误判整章通关） */
    async storyCh3Clear(n) {
      const sc = this.script;
      const han = '一二三'[n - 1];
      sc.stage = 'clear' + n;
      sc.flags['duel' + n] = true;
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      this.objective = `第${han}场胜利 · 剧情`;
      this.state.stats.turns = this.state.turn;
      const st = this.state.stats; let mvp = null, best = -1;
      for (const u of this.state.units) if (u.team === 'ally' && !u.isClone) {
        const d = st.byUnit[u.uid] || 0;
        if (d > best) { best = d; mvp = u; }
      }
      st.mvp = mvp ? mvp.name : '—';
      this.stageClearInfo = {
        title: `第 ${han} 场 · 胜 利`,
        sub: `${this.chapter.numeral} · ${this.chapter.name} · 第${han}场战果`,
      };
      this.overlay = 'stageClear';
      this.overlayT0 = this.now();
      AudioMan.play('synth_win');
      this.addLog(`✅ 第${han}场 1 对 1 预选赛胜利！`, '#8fe0a8');
    }
    /* 结算后：上一场赛后对话 → 下一场赛前对话 → 清场并生成新的 1 对 1 对阵 */
    async storyCh3StartDuel(n) {
      const sc = this.script, state = this.state;
      const han = '一二三'[n - 1];
      await this.playDialogue(DIALOGUES['ch3_f' + (n - 1) + '_post'], `预选赛 · 第${'一二三'[n - 2]}场 结束`);
      await this.playDialogue(DIALOGUES['ch3_f' + n + '_pre'], `预选赛 · 第${han}场`);
      this.ch3ClearArena();
      const spec = n === 2 ? { ally: 'shikamaru', enemy: 'kin' } : { ally: 'naruto', enemy: 'kiba' };
      const at = this.freeTile([[6, 6], [5, 6], [6, 5], [6, 7]], 6, 6, 5) || { x: 6, y: 6 };
      const a = this.addUnit(spec.ally, 'ally', at.x, at.y, {});
      if (a) {
        a.facing = 1; a.acted = false; a.statuses = []; a.cooldowns = {};
        this.appearWithSmoke(a, 130);
      }
      const bt = this.freeTile([[9, 6], [10, 6], [9, 5], [9, 7]], 9, 6, 5) || { x: 9, y: 6 };
      const b = this.addUnit(spec.enemy, 'enemy', bt.x, bt.y, {});
      if (b) {
        b.facing = -1; b.acted = false; b.statuses = []; b.cooldowns = {};
        this.appearWithSmoke(b, 130);
        // 牙 & 赤丸算「一名参赛者」：赤丸的兽人分身属于牙的技能组，需手动补上登场召唤与烟雾演出
        if (b.key === 'kiba' && Core.isKibaUnit(b)) {
          Core.spawnKibaClone(state, b);
          this.playKibaEntry();
        }
      }
      sc.stage = 'fight' + n;
      const labels = { 2: ['第二场 · 鹿丸 VS 金', '第二场：操控鹿丸击败金'], 3: ['第三场 · 鸣人 VS 牙 & 赤丸', '第三场：操控鸣人击败牙与兽人分身'] };
      this.objective = labels[n][1];
      this.phaseLabel = labels[n][0];
      this.waveTotal = 1;
      this.banner = { title: `第 ${han} 场`, sub: `${a ? a.name : ''} VS ${b ? b.name : ''} · 1 对 1`, t0: this.now(), dur: 2100, theme: 'enemy' };
      AudioMan.play('synth_turn_enemy');
      this.addLog(`【第${han}场】${a ? a.name : ''} VS ${b ? b.name : ''}！一对一，直到一方倒下或认输。`, '#ffe08a');
      await this.sleep(360);
    }
    /* 清空战场：换场与剧情表演战之间都要调用（同时清掉残留状态/特效） */
    ch3ClearArena(keep) {
      const state = this.state;
      const keepSet = new Set(keep || []);
      for (const u of state.units.slice()) {
        if (keepSet.has(u)) continue;
        const i = state.units.indexOf(u);
        if (i >= 0) state.units.splice(i, 1);
      }
      state.fields = []; state.sandZones = []; state.smokeZones = []; state.kunaiTraps = [];
      this.clearTransientFx();
      this.deaths = [];
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.orig = null;
    }
    /* 第三章战败后只重开当前这场：用本场对阵重建战斗，已通过的场次不重打 */
    restartCh3Fight(n) {
      const specs = {
        1: { ally: 'sasuke', enemy: 'yoroi' },
        2: { ally: 'shikamaru', enemy: 'kin' },
        3: { ally: 'naruto', enemy: 'kiba' },
      };
      const sp = specs[n] || specs[1];
      const chapter = Object.assign({}, this.chapter, {
        heroes: [{ key: sp.ally, x: 6, y: 6 }],
        enemies: [{ key: sp.enemy, x: 9, y: 6 }],
      });
      this.game.startBattle(chapter, { skipStory: true, ch3Stage: 'fight' + n });
    }
    /* 剧情表演战：在场上摆出两名 isStoryNpc 单位（不参与胜负判定、也不接受玩家指令）。
       正式交手时临时转为可被技能选中的真实单位：真实走格、真实放技能、真实掉血与倒下，
       但结局按剧本收束（平局 / 宁次胜 / 我爱罗胜），不改变剧情走向。 */
    ch3Stage(aKey, bKey, ax, ay, bx, by) {
      const A = this.addUnit(aKey, 'ally', ax == null ? 6 : ax, ay == null ? 6 : ay, {});
      const B = this.addUnit(bKey, 'enemy', bx == null ? 9 : bx, by == null ? 6 : by, {});
      for (const u of [A, B]) if (u) {
        u.isStoryNpc = true; u.acted = true; u.statuses = []; u.cooldowns = {};
        u.anim = null; u.hurt = null;
        this.appearWithSmoke(u, 120);
      }
      if (A) A.facing = 1;
      if (B) B.facing = -1;
      return { A, B };
    }
    ch3BeginDuel(A, B) {
      for (const u of [A, B]) if (u) {
        u.isStoryNpc = false;
        u._storyPerf = true;
        u.acted = false;
        u._noMoveThisTurn = false;
        u.extraActions = 0;
        u.statuses = [];
        u.cooldowns = {};
        u.anim = null; u.hurt = null;
        if (!u.alive) { u.alive = true; u.hp = u.maxHp; }
        if (u.maxChakra) u.chakra = u.maxChakra;
        if (u.team === 'ally') u.origX = u.x;
      }
    }
    ch3EndDuel(A, B) {
      for (const u of [A, B]) if (u) {
        u.isStoryNpc = true;
        u._storyPerf = false;
        u.acted = true;
        u.anim = null; u.hurt = null;
        delete this.moves[u.uid];
        delete this.poses[u.uid];
        if (u.alive) { u.statuses = []; u.cooldowns = {}; }
      }
    }
    /* 真实走格移动：使用角色自己的移动范围与寻路，播放移动动作条；目标格不可达时落到最近可达格 */
    async ch3MoveTo(u, x, y, opts) {
      opts = opts || {};
      if (!u || !u.alive) return false;
      if (u.x === x && u.y === y) { if (opts.faceTo) u.facing = opts.faceTo.x >= u.x ? 1 : -1; return true; }
      const range = Core.computeMoveRange(this.state, u);
      let path = Core.pathFromRange(range, x, y);
      if (!path.length) {
        let best = null, bestD = 1e9;
        for (const v of range.tiles.values()) {
          if (v.x === u.x && v.y === u.y) continue;
          const d = Math.abs(v.x - x) + Math.abs(v.y - y);
          if (d < bestD) { bestD = d; best = v; }
        }
        if (!best) return false;
        path = Core.pathFromRange(range, best.x, best.y);
      }
      if (!path.length) return false;
      u.hurt = null;
      await this.animateMove(u, path);
      if (opts.faceTo) u.facing = opts.faceTo.x >= u.x ? 1 : -1;
      await this.sleep(120);
      return true;
    }
    /* 表演战里被击退/拉开距离后，沿真实移动范围重新贴近目标（默认相邻） */
    async ch3Approach(actor, target, dist) {
      dist = dist || 1;
      if (!actor || !actor.alive || !target || !target.alive) return false;
      if (Core.dist(actor, target) <= dist) return true;
      const range = Core.computeMoveRange(this.state, actor);
      let best = null, bestD = 1e9, bestCost = 1e9;
      for (const v of range.tiles.values()) {
        if (v.x === target.x && v.y === target.y) continue;
        const d = Math.abs(v.x - target.x) + Math.abs(v.y - target.y);
        if (d < bestD || (d === bestD && v.cost < bestCost)) { bestD = d; bestCost = v.cost; best = v; }
      }
      if (!best) return false;
      const path = Core.pathFromRange(range, best.x, best.y);
      if (!path.length) return false;
      actor.hurt = null;
      await this.animateMove(actor, path);
      actor.facing = target.x >= actor.x ? 1 : -1;
      await this.sleep(120);
      return Core.dist(actor, target) <= dist;
    }
    /* 释放真实技能：Core.resolveSkill 选目标 → performSkill 走完整动作条/特效/伤害结算（禁反击、不结算回合） */
    async ch3UseSkill(actor, skillId, target, opts) {
      opts = opts || {};
      if (!actor || !actor.alive) return false;
      const sk = SKILLS[skillId];
      if (!sk) return false;
      let tx = actor.x, ty = actor.y;
      const selfCast = sk.target === 'self' || sk.type === 'buff' || (sk.type === 'heal' && !(opts && opts.target));
      if (target && !selfCast) { tx = target.x; ty = target.y; }
      else if (opts.target) { tx = opts.target.x; ty = opts.target.y; }
      if (target && target.x > actor.x) actor.facing = 1;
      else if (target && target.x < actor.x) actor.facing = -1;
      let res = Core.resolveSkill(this.state, actor, sk, tx, ty);
      if (!res.valid && target && target.alive && res.reason === '超出范围') {
        // 被击退或拉开距离时先走格贴近目标，再重新判定（让演出像真实对局一样会追身）
        await this.ch3Approach(actor, target, 1);
        if (target.x > actor.x) actor.facing = 1; else if (target.x < actor.x) actor.facing = -1;
        res = Core.resolveSkill(this.state, actor, sk, tx, ty);
      }
      if (!res.valid) {
        this.addLog(`（剧情演出：${actor.name} 的「${sk.name}」未能出手：${res.reason}）`, C.muted);
        return false;
      }
      if (actor.maxChakra) actor.chakra = Math.max(sk.cost || 0, actor.chakra) - (sk.cost || 0);
      await this.performSkill(actor, sk, res, { noCounter: true });
      // 表演战不进入回合结算：清掉眩晕/封印/砂埋/砂缚等干扰后续演出的状态（保留白眼、八门等增益）
      for (const u of [actor, target]) if (u && u._storyPerf) {
        u.statuses = (u.statuses || []).filter(s => !['stun', 'seal', 'sandBuried', 'sandCoffin'].includes(s.type));
      }
      await this.sleep(opts.pause == null ? 160 : opts.pause);
      return true;
    }
    /* 剧本强制倒地（力竭 / 平局收尾）：不改变已发生的技能伤害，只负责播放倒地演出 */
    ch3Down(u, label, color) {
      if (!u || !u.alive) return;
      u.hp = 0; u.alive = false; u.anim = null; u.hurt = null; u.statuses = [];
      this.deaths.push({ u, x: u.x, y: u.y, t0: this.now() });
      this.spawnFx({ id: 'fx_smoke', size: 110, dur: 420, alpha: 0.8 }, this.cx(u.x), MAP_Y + u.y * TILE + 28, false);
      this.screenShake(5, 220);
      AudioMan.play('synth_hit', 0.7);
      if (label) this.floaterUnit(u, label, color || '#ffd6ec', { size: 20, dy: -16 });
    }
    /* 三场不受玩家操控的剧情对决：用真实走格与真实技能推进，但结局固定不变 */
    async storyCh3Finale() {
      const sc = this.script;
      sc.stage = 'finale';
      this.mode = 'idle'; this.selected = null;
      this.banner = null;
      this.objective = '预选赛 · 剧情对决（观战）';
      this.phaseLabel = '剧情对决 · 观战';
      this.ch3ClearArena();

      /* --- 第四场：小樱 VS 井野，双方真实交手后同时力竭，平局收场 --- */
      await this.playDialogue(DIALOGUES.ch3_ex1_pre, '预选赛 · 第四场');
      const s1 = this.ch3Stage('sakura', 'ino', 5, 6, 10, 6);
      await this.sleep(360);
      this.ch3BeginDuel(s1.A, s1.B);
      await this.ch3MoveTo(s1.A, 7, 6, { faceTo: s1.B });
      await this.ch3MoveTo(s1.B, 8, 6, { faceTo: s1.A });
      await this.ch3UseSkill(s1.B, 'ino_flower', s1.A);
      await this.ch3UseSkill(s1.A, 'sa_punch', s1.B);
      if (s1.A.alive) s1.A.hp = Math.max(s1.A.hp, 45);
      await this.ch3UseSkill(s1.B, 'ino_heart', s1.A);
      await this.ch3UseSkill(s1.A, 'sa_basic', s1.B);
      if (s1.A.alive) s1.A.hp = Math.max(s1.A.hp, 40);
      await this.ch3UseSkill(s1.B, 'ino_basic', s1.A);
      if (s1.B.alive) s1.B.hp = Math.max(1, Math.min(s1.B.hp, 20));
      await this.ch3UseSkill(s1.A, 'sa_ult', s1.B);
      if (s1.B.alive) { s1.B.hp = 1; await this.ch3UseSkill(s1.A, 'sa_basic', s1.B); }
      if (s1.A.alive) {
        this.addLog('💗 井野倒下的同一刻，小樱也耗尽了最后一丝力气……', '#ffd6ec');
        await this.sleep(240);
        this.ch3Down(s1.A, '力竭!', '#ffd6ec');
      }
      if (s1.B.alive) this.ch3Down(s1.B, '力竭!', '#ffc9e0');
      this.ch3EndDuel(s1.A, s1.B);
      sc.flags.ex1 = true;
      this.addLog('🤝 春野樱与山中井野同时力竭倒地——平局，无人晋级。', '#ffd6ec');
      await this.sleep(520);
      await this.playDialogue(DIALOGUES.ch3_ex1_post, '预选赛 · 第四场 结果');
      this.ch3ClearArena();

      /* --- 第五场：宁次 VS 雏田，雏田走位进攻，宁次以回天与八卦六十四掌取胜 --- */
      await this.playDialogue(DIALOGUES.ch3_ex2_pre, '预选赛 · 第五场');
      const s2 = this.ch3Stage('neji', 'hinata', 5, 6, 10, 6);
      await this.sleep(360);
      this.ch3BeginDuel(s2.A, s2.B);
      await this.ch3MoveTo(s2.A, 6, 6, { faceTo: s2.B });
      await this.ch3MoveTo(s2.B, 7, 6, { faceTo: s2.A });
      await this.ch3UseSkill(s2.B, 'hinata_byakugan', null);
      await this.ch3UseSkill(s2.B, 'hinata_basic', s2.A);
      await this.ch3UseSkill(s2.A, 'neji_byakugan', null);
      await this.ch3UseSkill(s2.A, 'neji_kaiten', null);
      if (s2.B.alive) s2.B.hp = Math.max(1, Math.min(s2.B.hp, 35));
      await this.ch3UseSkill(s2.A, 'neji_ult', s2.B);
      if (s2.B.alive) { s2.B.hp = 1; await this.ch3UseSkill(s2.A, 'neji_basic', s2.B); }
      this.ch3EndDuel(s2.A, s2.B);
      sc.flags.ex2 = true;
      this.addLog('🌀 日向宁次以压倒性的柔拳封住雏田的穴位，晋级下一轮。', '#b8c8ff');
      await this.sleep(520);
      await this.playDialogue(DIALOGUES.ch3_ex2_post, '预选赛 · 第五场 结果');
      this.ch3ClearArena();

      /* --- 第六场：小李 VS 我爱罗，小李开门至杜门、里莲华重创我爱罗后，被沙暴送葬击败 --- */
      await this.playDialogue(DIALOGUES.ch3_ex3_pre, '预选赛 · 第六场');
      const s3 = this.ch3Stage('lee', 'gaara_boss', 6, 6, 10, 6);
      await this.sleep(360);
      this.ch3BeginDuel(s3.A, s3.B);
      // 表演战里我爱罗按首领级耐久计算，确保扛得下杜门里莲华（否则真实伤害可能提前击倒他，改变既定结局）
      s3.B.maxHp = Math.max(s3.B.maxHp, 320);
      s3.B.hp = s3.B.maxHp;
      await this.ch3MoveTo(s3.A, 8, 6, { faceTo: s3.B });
      await this.ch3MoveTo(s3.B, 9, 6, { faceTo: s3.A });
      for (let i = 0; i < 5; i++) await this.ch3UseSkill(s3.A, 'lee_gate', null, { pause: 60 });
      await this.ch3UseSkill(s3.A, 'lee_rin', s3.B);
      await this.ch3UseSkill(s3.B, 'gaara_basic', s3.A);
      if (s3.A.alive) s3.A.hp = Math.max(1, Math.min(s3.A.hp, 30));
      await this.ch3UseSkill(s3.B, 'gaara_ult', s3.A);
      if (s3.A.alive) { s3.A.hp = 1; await this.ch3UseSkill(s3.B, 'gaara_basic', s3.A); }
      this.ch3EndDuel(s3.A, s3.B);
      sc.flags.ex3 = true;
      this.addLog('🏜 我爱罗晋级；李洛克以杜门重创对手，却败给了八门遁甲的反噬。', '#e8cf9a');
      await this.sleep(520);
      await this.playDialogue(DIALOGUES.ch3_ex3_post, '预选赛 · 第六场 结果');
      this.ch3ClearArena();

      sc.stage = 'done';
      this.state.over = 'win';
      this.addLog('🏁 预选赛全部对决结束，正式考试的晋级名单确定。', '#8fe0a8');
    }

    /* ================================================================ 第四章 · 正式赛 脚本与沙球机制 */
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
    /* 第四章：主考官玄间瞬身到场（白烟）——在场地中央待机（genma_idle），用于宣布比赛结果与下一场选手 */
    ch4GenmaEnter(tile) {
      const at = tile || this.freeTile([[8, 6], [7, 6], [8, 5], [7, 5], [8, 7], [7, 7]], 8, 6, 4) || { x: 8, y: 6 };
      this.banner = null; // 玄间到场主持时清掉上一场的开场横幅，避免遮挡
      const g = this.addUnit('genma', 'ally', at.x, at.y, {});
      if (g) {
        g.isStoryNpc = true; g.acted = true; g.facing = 1; g.statuses = []; g.cooldowns = {}; g.anim = null; g.hurt = null;
        this.appearWithSmoke(g, 140);
        this.addLog('💨 白烟散去——主考官不知火玄间瞬身来到场地中央。', '#a8c8b8');
      }
      return g;
    }
    /* 第四章：白烟瞬身离场并把单位从场上移除（玄间每场开赛前离开；卡卡西与玄间在延期赛开赛时一同离开；赛后退场也复用） */
    ch4ShunshinLeave(units, opts) {
      opts = opts || {};
      let any = false;
      for (const u of (units || [])) {
        if (!u || !u.alive) continue;
        any = true;
        this.spawnFx({ id: 'fx_smoke', size: opts.size || 130, dur: 340, alpha: 0.9 }, this.cx(u.x), this.baseY(u.y) - 24, false);
        Core.killUnit(u, this.state);
        u.hp = 0; u.alive = false; u.anim = null; u.hurt = null;
        this.state.units = this.state.units.filter(x => x !== u);
      }
      if (any) {
        AudioMan.play('synth_clone2', 0.75);
        this.addLog(opts.text || '💨 一阵白烟掠过，场上的身影已瞬身消失。', opts.color || C.muted);
      }
      return any;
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
        if (sp.enemy === 'gaara_boss') {
          sc.gaaraUid = b.uid;
          b.skills = (b.skills || []).filter(id => id !== 'gaara_coffin'); // 延期赛：我爱罗禁用砂缚柩
        }
      }
      if (n === 3 && a) a.skills = (a.skills || []).filter(id => id !== 's_ult'); // 延期赛：千鸟待剧情后解锁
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
        sc.flags.fight1Done = true;
        // 第一场结束：玄间瞬身到场宣布比赛结果与下一场选手，待机播放 genma_idle
        const genma = this.ch4GenmaEnter();
        await this.sleep(280);
        await this.playDialogue(DIALOGUES.ch4_f1_post, '正式赛 · 换场');
        // 第四场正式开始时：玄间瞬身消失，选手入场
        this.ch4ShunshinLeave([genma]);
        await this.sleep(320);
        this.ch4SetupFight(2);
        await this.sleep(360);
      }
    }
    /* 鹿丸取得优势（手鞠 ≤45% 生命）→ 因查克拉不足认输 → 佐助迟到与卡卡西瞬身登场 → 第二场（延期赛）开打 */
    async storyCh4ShikaSurrender() {
      const sc = this.script, state = this.state;
      sc.stage = 'story';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      // 1) 手鞠与鹿丸都留在场上完成全部对话演出（不提前清场）
      const shika = state.units.find(u => u.key === 'shikamaru' && u.alive) || state.units.find(u => u.key === 'shikamaru');
      const temari = state.units.find(u => u.key === 'temari' && u.alive) || state.units.find(u => u.key === 'temari');
      for (const u of [shika, temari]) {
        if (!u) continue;
        u.anim = null; u.hurt = null; u.statuses = []; delete this.moves[u.uid]; delete this.poses[u.uid];
      }
      this.banner = null;
      await this.playDialogue(DIALOGUES.ch4_shika_surrender, '正式赛 · 第四场 结果');
      await this.sleep(180);
      // 2) 两人的对话全部完毕 → 玄间瞬身到场（genma_idle）宣布胜者
      const genma = this.ch4GenmaEnter();
      await this.sleep(280);
      await this.playDialogue(DIALOGUES.ch4_shika_result, '正式赛 · 第四场 结果');
      // 3) 手鞠与鹿丸一起退场（白烟），清掉战场残留但保留玄间
      this.ch4ShunshinLeave([shika, temari], { text: '💨 手鞠与奈良鹿丸一同退场。' });
      await this.sleep(340);
      this.ch3ClearArena([genma]);
      sc.flags.fight2Done = true;
      // 4) 玄间留场：佐助仍未到场 → 准备宣布判负 → 卡卡西带佐助瞬身到场（白烟；卡卡西待机「待机2」kakashi_idle2）
      await this.playDialogue(DIALOGUES.ch4_sasuke_absent, '正式赛 · 第二场 延期赛');
      // 佐助出场位置后移一格（5,6），与卡卡西（4,6）相邻
      const at = this.freeTile([[5, 6], [5, 5], [5, 7], [6, 6]], 5, 6, 5) || { x: 5, y: 6 };
      const sasuke = this.addUnit('sasuke', 'ally', at.x, at.y, {});
      if (sasuke) {
        sasuke.facing = 1; sasuke.acted = false; sasuke.statuses = []; sasuke.cooldowns = {};
        if (sasuke.maxChakra) sasuke.chakra = sasuke.maxChakra;
        // 延期赛：先不开放奥义·千鸟（等到沙球剧情佐助暗示玩家后再解锁）
        sasuke.skills = (sasuke.skills || []).filter(id => id !== 's_ult');
        this.appearWithSmoke(sasuke, 150);
      }
      const kt = this.freeTile([[4, 6], [3, 6], [4, 5], [4, 7], [5, 5]], 4, 6, 5) || { x: 4, y: 6 };
      const kakashi = this.addUnit('kakashi', 'ally', kt.x, kt.y, {});
      if (kakashi) {
        kakashi.isStoryNpc = true; kakashi.acted = true; kakashi.facing = 1; kakashi.statuses = []; kakashi.cooldowns = {};
        // 卡卡西登场待机改用「待机2.gif」动作条
        kakashi.sprite = Object.assign({}, kakashi.sprite, { idle: 'kakashi_idle2', move: 'kakashi_idle2', hurt: 'kakashi_idle2', attack: 'kakashi_idle2', cast: 'kakashi_idle2' });
        this.appearWithSmoke(kakashi, 150);
      }
      this.screenShake(4, 220);
      await this.sleep(520);
      await this.playDialogue(DIALOGUES.ch4_sasuke_arrive, '正式赛 · 第二场 延期赛');
      // 对话结束、延期赛正式开始时：卡卡西与玄间一同瞬身离场（白烟）
      this.ch4ShunshinLeave([genma, kakashi]);
      await this.sleep(380);
      const gt = this.freeTile([[9, 6], [10, 6], [9, 5], [9, 7]], 9, 6, 5) || { x: 9, y: 6 };
      const gaara = this.addUnit('gaara_boss', 'enemy', gt.x, gt.y, {});
      if (gaara) {
        gaara.facing = -1; gaara.acted = false; gaara.statuses = []; gaara.cooldowns = {};
        if (gaara.maxChakra) gaara.chakra = gaara.maxChakra;
        // 延期赛：我爱罗无法使用「砂缚柩」
        gaara.skills = (gaara.skills || []).filter(id => id !== 'gaara_coffin');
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
      // 佐助暗示千鸟之后：正式向玩家解锁奥义·千鸟，并补足查克拉、重置冷却
      const s = state.units.find(u => u.team === 'ally' && u.alive && !u.isStoryNpc && !u.isClone);
      if (s) {
        if (s.maxChakra) s.chakra = Math.max(s.chakra, 52);
        if (s.cooldowns) { for (const k of Object.keys(s.cooldowns)) if (/s_ult/i.test(k)) delete s.cooldowns[k]; }
        if (s.skills && !s.skills.includes('s_ult')) {
          s.skills = s.skills.concat('s_ult');
          this.floaterUnit(s, '奥义·千鸟 解锁!', '#59c8ff', { size: 22, dy: -30, dur: 1500 });
          this.toastMsg('已解锁奥义·千鸟！', '#59c8ff');
        }
        s.acted = false;
      }
      sc.stage = 'fight3';
      sc.flags.ballStrikeDone = false;
      this.objective = '用奥义·千鸟击破沙球！（其他忍术只能造成 1 点伤害）';
      this.phaseLabel = '第二场 · 佐助 VS 我爱罗（沙球）';
      this.addLog('💡 提示：佐助已解锁奥义「千鸟」！沙球形态下其他忍术只能造成 1 点伤害——请使用「千鸟」破防（查克拉已补足、冷却已重置）。', '#59c8ff');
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
      if (!s.alive) {
        this.checkAndFinish(); // 剧情演出中（cinema）performGaaraBallStrike 不结算胜负，这里补判负
        return;
      }
      if (this.state.over) return;
      if (sc.stage === 'story') sc.stage = 'fight3';
      await this.sleep(120);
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
    /* 第五章 · 木叶崩溃：大蛇丸半血触发师徒对话；压至 1 血后进入「尸鬼封尽」收尾 */
    /* ================================================================ 第五章 · 木叶崩溃 前篇（森林追击） */
    nextCh5aEvent() {
      const sc = this.script, state = this.state;
      // 与 Core.checkOver 同口径：勘九郎的傀儡不计入敌方存活（否则傀儡留着会让第一战永不清场）
      const enemiesLeft = this.combatEnemies().filter(u => u.alive && !u.isPuppet).length;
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
        // 我爱罗被压至 1 血即进入「一拳揍醒」收尾；砂分身不是通关前置条件（残存分身会在收尾中崩解）
        const gaara = state.units.find(u => u.team === 'enemy' && u.key === 'gaara_beast' && u.alive);
        if (gaara && gaara.hp <= 1) return 'ch5aGaaraDown';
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
      this.objective = '最终战：击倒半尾兽化我爱罗（砂分身随本体崩解）';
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
      // 分身分列本体左右两格（x6 / x10），避免与本体 2x 大立绘挤成一团
      const c1 = spawnClone([[6, 5], [6, 4], [7, 4], [6, 6], [7, 6], [7, 5]]);
      const c2 = spawnClone([[10, 5], [10, 4], [9, 4], [10, 6], [9, 6], [9, 5]]);
      AudioMan.play('synth_clone2', 0.85);
      this.screenShake(5, 280);
      this.waveTotal = 3;
      this.objective = '最终战：击倒半尾兽化我爱罗（砂分身随本体崩解）';
      this.addLog(`🏜 我爱罗召出两个砂分身（各 ${hp} 点生命，拥有普攻与砂手里剑）！`, '#e8c88a');
      if (c1 || c2) this.toastMsg('我爱罗召出两个砂分身！', '#e8c88a');
      await this.sleep(560);
    }
    async storyCh5aGaaraDown() {
      const sc = this.script, state = this.state;
      sc.stage = 'epilogue';
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null; this.banner = null;
      // 收尾开始时，场上尚未击破的砂分身随我爱罗查克拉紊乱一并崩解（不再卡住通关）
      const remClones = state.units.filter(u => u.isSandClone && u.alive);
      for (const c of remClones) {
        const ccx = this.cx(c.x), ccy = MAP_Y + c.y * TILE + 28;
        this.spawnFx({ id: 'fx_smoke', size: 170, tint: '#d8b06a', dur: 620 }, ccx, ccy, false);
        this.spawnFx({ id: 'fx_sand_burst', size: 130, yOff: -2 }, ccx, ccy, false);
        c.alive = false; c.hp = 0; c.anim = null; c.hurt = null;
        this.deaths = this.deaths.filter(d => d.u !== c);
      }
      if (remClones.length) {
        AudioMan.play('synth_clone2', 0.8);
        this.addLog('🏜 我爱罗的查克拉紊乱，场上的砂分身随之崩解消散！', '#e8c88a');
      }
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

    nextCh5Event() {
      const sc = this.script, state = this.state;
      const oro = state.units.find(u => u.team === 'enemy' && u.key === 'orochimaru' && u.alive);
      if (sc.stage === 'fight') {
        if (!sc.flags.mid && oro && oro.hp <= Math.ceil(oro.maxHp * 0.5)) return 'ch5Mid';
        if (oro && oro.hp <= 1) return 'ch5Finale';
        return null;
      }
      return null;
    }
    /* ================================================================ 第五章 · 木叶崩溃（屋顶决战） */
    ch5GuardDamage(actor, t, sk, dmg) {
      const sc = this.script;
      if (!sc || sc.id !== 'ch5_rooftop') return dmg;
      if (sc.stage === 'fight' && t && t.team === 'enemy' && t.key === 'orochimaru') {
        // 大蛇丸不会在战斗阶段被直接击杀：压到 1 血，等待「尸鬼封尽」剧情收尾
        return Math.min(dmg, Math.max(0, t.hp - 1));
      }
      return dmg;
    }
    async storyCh5Mid() {
      const sc = this.script;
      sc.flags.mid = true;
      this.addLog('🟣 大蛇丸气息紊乱：「不愧是老师……不过，你的查克拉还能撑多久？」', '#c9a4ff');
      await this.playDialogue(DIALOGUES.ch5_mid, '屋顶决战 · 师徒');
    }
    async storyCh5Finale() {
      const sc = this.script, state = this.state;
      sc.stage = 'finale';
      this.mode = 'idle'; this.selected = null;
      this.objective = '屋顶决战 · 尸鬼封尽'; this.phaseLabel = '屋顶决战 · 封印';
      const oro = state.units.find(u => u.team === 'enemy' && u.key === 'orochimaru' && u.alive);
      const hk = state.units.find(u => u.team === 'ally' && u.key === 'hokage' && u.alive);
      if (hk && oro) hk.facing = oro.x >= hk.x ? 1 : -1;
      if (oro && hk) oro.facing = hk.x >= oro.x ? 1 : -1;
      // 尸鬼封尽：紫色封印阵 + 震屏 + 音效
      AudioMan.play('synth_genjutsu', 1);
      this.screenShake(10, 520);
      if (oro) this.spawnFx({ id: 'fx_genjutsu', size: 340, yOff: -4, dur: 1400 }, this.cx(oro.x), MAP_Y + oro.y * TILE + 28, false);
      if (hk) this.spawnFx({ id: 'fx_genjutsu', size: 250, yOff: -6, dur: 1200 }, this.cx(hk.x), MAP_Y + hk.y * TILE + 28, false);
      await this.sleep(420);
      await this.playDialogue(DIALOGUES.ch5_fuujin, '屋顶决战 · 尸鬼封尽');
      // 大蛇丸双手被封印，狼狈退场；三代耗尽查克拉留在屋顶
      if (oro && oro.alive) {
        this.ch3Down(oro, '封印!', '#c9a4ff');
        AudioMan.play('synth_manda', 0.7);
        this.screenShake(8, 380);
        await this.sleep(560);
      }
      if (hk) {
        hk.hp = 1; hk.acted = true; hk.statuses = []; hk.cooldowns = {};
        hk.facing = 1;
        this.floaterUnit(hk, '查克拉耗尽…', '#ffe6a8', { size: 20, dy: -14 });
      }
      sc.flags.fuujin = true;
      sc.stage = 'done';
      this.addLog('🟣 猿飞日斩以最后的查克拉施展「尸鬼封尽」，封印了大蛇丸的双手；屋顶结界随之消散。', '#c9a4ff');
      await this.sleep(720);
      this.state.over = 'win';
    }
    restartCh4Fight(n) {
      const specs = {
        1: { ally: 'naruto', enemy: 'neji' },
        2: { ally: 'shikamaru', enemy: 'temari' },
        3: { ally: 'sasuke', enemy: 'gaara_boss' },
      };
      const sp = specs[n] || specs[1];
      const chapter = Object.assign({}, this.chapter, {
        heroes: [{ key: sp.ally, x: n === 3 ? 5 : 6, y: 6 }],
        enemies: [{ key: sp.enemy, x: 9, y: 6 }],
      });
      this.game.startBattle(chapter, { skipStory: true, ch4Stage: 'fight' + n });
    }

    /* 第五章前篇：战败后只重开当前场（第一战 / 第三战），已通过的剧情与场次不重打 */
    restartCh5aFight(n) {
      n = (n === 3) ? 3 : 1;
      if (n === 3) {
        const chapter = Object.assign({}, this.chapter, {
          heroes: [{ key: 'naruto', x: 3, y: 4 }, { key: 'sakura', x: 2, y: 6 }, { key: 'sasuke', x: 4, y: 5 }],
          enemies: [{ key: 'gaara_beast', x: 8, y: 5 }],
        });
        this.game.startBattle(chapter, { skipStory: true, ch5aStage: 'fight3' });
      } else {
        this.game.startBattle(this.chapter, { skipStory: true, ch5aStage: 'fight1' });
      }
    }

    }
    // class 方法默认不可枚举，逐个定义到 Battle.prototype
    const proto = StoryMethods.prototype;
    for (const k of Object.getOwnPropertyNames(proto)) {
      if (k === 'constructor') continue;
      Object.defineProperty(Battle.prototype, k, Object.getOwnPropertyDescriptor(proto, k));
    }
  }

  /* runStory 的唯一下一步入口：找不到事件或方法时抛出明确错误（由 runStory 捕获写入 _lastError） */
  async function invoke(battle, ev) {
    const name = EVENT_HANDLERS[ev];
    if (!name) throw new Error('未知剧情事件: ' + ev);
    const fn = battle && battle[name];
    if (typeof fn !== 'function') throw new Error('剧情事件处理函数缺失: ' + ev + ' -> ' + name);
    return fn.apply(battle, eventArgs(ev));
  }

  root.StoryScripts = { EVENT_HANDLERS, eventArgs, install, invoke };
  // battle.js 先于本文件加载：立即把剧情脚本挂到 Battle.prototype
  if (root.Battle) install(root.Battle, root.Battle.storyContext || {});
})(window);
