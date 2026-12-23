/* NarutoTactics - battle controller: rules glue, animations, rendering, input */
(function (root) {
  'use strict';

  const MAP_X = 16, MAP_Y = 64, TILE = 64, COLS = 12, ROWS = 9, MAP_W = COLS * TILE, MAP_H = ROWS * TILE;
  const ACT_X = 16, ACT_Y = 640, ACT_W = 768, ACT_H = 72;
  const PANEL_X = 792, PANEL_Y = 64, PANEL_W = 472, INFO_H = 312, LOG_Y = 384, LOG_H = 236, END_Y = 628, END_H = 76;
  const C = Gfx.C;

  // 凝聚查克拉时仅这些角色播放结印/蓄力动作（含同角色形态/分身）；其余角色与大多数傀儡保持站立待机
  const GATHER_CAST_KEYS = new Set([
    'kankuro', 'orochimaru', 'orochimaru_grass', 'lee', 'sakura', 'naruto', 'clone', 'neji', 'haku',
    'ino', 'shikamaru', 'gaara', 'gaara_beast', 'gaara_boss', 'hinata', 'shino', 'shino_clone',
    'zabuza', 'zabuza_clone', 'zabuza_clone_story',
  ]);

  const STATUS_INFO = {
    atkUp: { label: '攻', name: '攻击提升', color: '#ffb347' },
    defUp: { label: '防', name: '防御提升', color: '#7fc8ff' },
    shield: { label: '盾', name: '护盾', color: '#7fe6ff' },
    evade: { label: '闪', name: '闪避', color: '#8cf0c8' },
    dodge: { label: '雾', name: '闪避率提升', color: '#9fe6ff' },
    critUp: { label: '暴', name: '暴击提升', color: '#ff8a5c' },
    counterUp: { label: '反', name: '反击强化', color: '#c9a6ff' },
    burn: { label: '烧', name: '灼烧', color: '#ff7a3c' },
    stun: { label: '晕', name: '眩晕', color: '#c9b6ff' },
    regen: { label: '愈', name: '持续恢复', color: '#7df0a0' },
    waterPrison: { label: '牢', name: '水牢术', color: '#4fc3ff' },
    byakugan: { label: '白', name: '白眼', color: '#c8d4ff' },
    defDown: { label: '破', name: '防御降低', color: '#ff8aa8' },
    moveUp: { label: '敏', name: '敏捷提升', color: '#8fe8d0' },
    poison: { label: '毒', name: '中毒', color: '#c084fc' },
    puppetBind: { label: '禁', name: '黑蚁禁锢', color: '#e0c8ff' },
    sandCoffin: { label: '柩', name: '砂缚柩', color: '#e8c98a' },
    sandBuried: { label: '埋', name: '沙暴掩埋', color: '#d8b06a' },
    gate: { label: '门', name: '八门遁甲', color: '#ff9a4a' },
    curseMark: { label: '咒', name: '咒印·怒', color: '#ff4a6a' },
    seal: { label: '封', name: '技能封印', color: '#7fe8e0' },
    heartControl: { label: '控', name: '心转身之术', color: '#c9a0ff' },
    giantForm: { label: '巨', name: '倍化之术', color: '#ffb04a' },
    shadowBind: { label: '影', name: '影子模仿术', color: '#9aa8b8' },
    shadowExpand: { label: '扩', name: '影子扩张术', color: '#7a8a9c' },
    shadowStitch: { label: '缝', name: '影缝之术', color: '#d8d8e8' },
    badBug: { label: '寄', name: '寄坏虫', color: '#c8c090' },
    bugWrap: { label: '噬', name: '虫噬包裹', color: '#a8a890' },
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function statusLabel(st) {
    const inf = STATUS_INFO[st.type] || { name: st.type, label: '?', color: '#ccc' };
    if (st.type === 'atkUp' || st.type === 'defUp') return inf.name + ' +' + Math.round((st.value || 0) * 100) + '%';
    if (st.type === 'shield') return inf.name + ' ' + Math.round(st.value);
    if (st.type === 'burn') return inf.name + ' ' + st.value;
    if (st.type === 'regen') return inf.name + ' +' + st.value;
    if (st.type === 'critUp') return '暴击 +' + (st.value || 0) + '%';
    if (st.type === 'evade') return '闪避 (1次)';
    if (st.type === 'dodge') return '闪避率 +' + Math.round(st.value || 0) + '%';
    if (st.type === 'counterUp') return '反击距离+1';
    if (st.type === 'stun') return '眩晕';
    if (st.type === 'waterPrison') return (st.role === 'caster' ? '水牢·施术 ' : '水牢 ') + (st.turns || 0) + '回合';
    if (st.type === 'byakugan') return st.source === 'hinata_byakugan' ? '白眼·洞察脉络' : '白眼·普攻连击';
    if (st.type === 'seal') return '技能封印 ' + (st.turns || 0) + '回合';
    if (st.type === 'heartControl') return (st.role === 'caster' ? '心转身·昏迷 ' : '心转身·受控 ') + (st.turns || 0) + '回合';
    if (st.type === 'giantForm') return '倍化·巨大化 ' + (st.turns || 0) + '回合';
    if (st.type === 'shadowBind') return (st.role === 'caster' ? '影子模仿 ' : '影子相连 ') + (st.turns || 0) + '回合';
    if (st.type === 'shadowExpand') return '影子扩张 ' + (st.turns || 0) + '回合';
    if (st.type === 'shadowStitch') return (st.role === 'caster' ? '影缝·维持 ' : '影缝·禁锢 ') + (st.turns || 0) + '回合';
    if (st.type === 'defDown') return '防御 -' + Math.round((st.value || 0) * 100) + '%';
    if (st.type === 'moveUp') return '移动 +' + (st.value || 0);
    if (st.type === 'poison') return '中毒 ' + (st.value || 0) + '/回合';
    if (st.type === 'puppetBind') return '黑蚁禁锢 ' + (st.turns || 0) + '回合';
    if (st.type === 'sandCoffin') return '砂缚柩 ' + (st.turns || 0) + '回合';
    if (st.type === 'sandBuried') return '沙暴掩埋';
    if (st.type === 'gate') {
      const fl = st.floor || ((typeof GATE_FLOORS !== 'undefined' && GATE_FLOORS[(st.value || 1) - 1]) || '开门');
      return '八门遁甲·' + fl;
    }
    if (st.type === 'curseMark') return '咒印·怒 攻+' + Math.round((st.atk || 0.2) * 100) + '% / 每回合-' + (st.dot || 5);
    if (st.type === 'badBug') return '寄坏虫 ' + (st.turns || 0) + '回合 · 查克拉-' + (st.drain || 4);
    if (st.type === 'bugWrap') return '虫噬包裹 ' + (st.turns || 0) + '回合';
    return inf.name;
  }

  /* ======================================================================== */
  class Battle {
    constructor(game, chapter, opts) {
      opts = opts || {};
      this.game = game;
      this.chapter = chapter;
      this.state = Core.createBattle(chapter, UNIT_DEFS);
      // 可变尺寸地图：普通章节 12×9（scale 1），第三章两层竞技场 16×12（整体缩放 0.75 适配 768×576 面板）
      this.rows = this.state.grid.length;
      this.cols = this.state.grid[0].length;
      this.viewScale = Math.min(1, MAP_W / (this.cols * TILE), MAP_H / (this.rows * TILE));
      this.mode = 'idle';               // idle | move | action | target | busy
      this.selected = null;
      this.moveRange = null;
      this.orig = null;
      this.activeSkillId = null;
      this.activeSkill = null;
      this.targetTiles = null;
      this.hover = { x: -1, y: -1 };
      this.mouse = { x: -1, y: -1 };
      this.hoverSkillId = null;
      this.activeEnemy = null;
      this.fxList = [];
      this.floaters = [];
      this.shots = [];
      this.lunges = {};
      this.moves = {};
      this.poses = {};
      this.deaths = [];
      this.cutin = null;
      this.manda = null;
      this.shadowCast = null;
      this.travelFx = null;
      this.fallingFx = null;
      this.fadingZones = [];
      this.fadingSwarms = [];
      this.shinoAppears = [];
      this._bugMasks = {};
      this.banner = null;
      this.toast = null;
      this.overlay = null;
      this.log = [];
      this.busy = false;
      this.finished = false;
      this.tileHashSalt = chapter.id * 83492791 + 1337;
      this.ui = { skillButtons: [], overlayButtons: [], endTurn: null, wait: null, undo: null, menu: { x: 1152, y: 8, w: 108, h: 40 } };
      this.bgmName = chapter.bgm;
      this.speed = 1;
      // 剧情脚本 / 基础指引 / 战内对话 / 浓雾 等状态（第一章脚本战斗使用）
      this.script = null;
      this.cinema = false;
      this.dialogue = null;
      this.tutorial = null;
      this.fogLevel = 0; this.fogTarget = 0; this.fogT0 = 0;
      this.objective = chapter.objective;
      this.phaseLabel = '';
      this.waveTotal = (chapter.enemies || []).length;
      this._storyScheduled = false;
      // attach ids & defaults to skills
      Object.keys(SKILLS).forEach(id => { SKILLS[id].id = id; });
      AudioMan.playBgm(chapter.bgm);
      this.addLog(`【${chapter.numeral} ${chapter.name}】${chapter.objective}`, C.gold);
      if (chapter.isPractice) {
        this.addLog('提示：点击我方忍者 → 选择任意忍术测试木桩人偶；查克拉无限、冷却清零。', C.muted);
        this.toastMsg('练习模式 · 查克拉无限 / 冷却清零', '#8fe0a8');
      } else {
        this.addLog('提示：点击我方忍者 → 蓝色格子移动 → 选择忍术或凝聚查克拉。', C.muted);
      }
      // 犬冢牙登场：赤丸用变身术化为兽人分身（dog-appear 演出：像素烟雾 + 变身动作条）
      this.playKibaEntry();
      this.initStory();
      // 第三章失败后「重试本场」：跳过整章开局，直接以对应对阵开打
      if (opts.ch3Stage && this.script && this.script.id === 'ch3_prelims') {
        const n = Number(String(opts.ch3Stage).slice(-1)) || 1;
        this.script.stage = 'fight' + n;
        for (let i = 1; i < n; i++) this.script.flags['duel' + i] = true;
        const labels = {
          1: ['第一场 · 佐助 VS 赤胴铠', '第一场：佐助仅以体术击败赤胴铠'],
          2: ['第二场 · 鹿丸 VS 金', '第二场：操控鹿丸击败金'],
          3: ['第三场 · 鸣人 VS 牙 & 赤丸', '第三场：操控鸣人击败牙与兽人分身'],
        };
        if (labels[n]) { this.phaseLabel = labels[n][0]; this.objective = labels[n][1]; }
        this.waveTotal = 1;
        this.addLog(`【第${'一二三'[n - 1]}场 · 重试】重新开始本场 1 对 1，前几场战绩保留。`, C.gold);
      }
      // 第四章失败后「重试本场」：跳过整章开局，直接以对应对阵开打
      if (opts.ch4Stage && this.script && this.script.id === 'ch4_finals') {
        const n = Number(String(opts.ch4Stage).slice(-1)) || 1;
        this.script.stage = 'fight' + n;
        this.script.flags = { fight1Done: n > 1, fight2Done: n > 2, ballTransform: false, ballStrikeDone: false, chidoriHit: false };
        const g4 = this.state.units.find(u => u.team === 'enemy' && u.key === 'gaara_boss');
        if (g4) {
          this.script.gaaraUid = g4.uid; if (g4.maxChakra) g4.chakra = g4.maxChakra;
          // 延期赛（重试）：我爱罗禁用砂缚柩
          if (n === 3) g4.skills = (g4.skills || []).filter(id => id !== 'gaara_coffin');
        }
        const a4 = this.state.units.find(u => u.team === 'ally');
        if (a4 && a4.maxChakra) a4.chakra = a4.maxChakra;
        // 延期赛（重试）：先不开放奥义·千鸟，待沙球剧情佐助暗示后再解锁
        if (n === 3 && a4 && (a4.key === 'sasuke' || (a4.skills || []).includes('s_lion'))) a4.skills = (a4.skills || []).filter(id => id !== 's_ult');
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

    /* 牙登场：赤丸变身兽人分身的入场演出（不阻塞回合流程） */
    playKibaEntry() {
      const clones = (this.state.units || []).filter(u => u.alive && u.isKibaClone);
      for (const c of clones) {
        const ccx = this.cx(c.x), cbase = this.baseY(c.y);
        // 像素烟雾（与影分身/卡卡西出场同款），脚下扬起
        this.spawnFx({ id: 'fx_smoke', size: 150, yOff: 6, dur: 620, alpha: 0.95 }, ccx, cbase - 12, false);
        this.spawnFx({ id: 'fx_smoke', size: 110, yOff: 10, dur: 480, alpha: 0.8, delay: 120 }, ccx, cbase - 4, false);
        // 变身动作条播一次，播完回到待机
        if (ASSET_META['kiba_dogappear']) {
          c.anim = { name: 'kiba_dogappear', t0: this.now(), loop: false };
          const dur = this.stripDuration(ASSET_META['kiba_dogappear']) * 1000;
          setTimeout(() => { if (c.anim && c.anim.name === 'kiba_dogappear') c.anim = null; }, dur / this.speed + 60);
        }
      }
      if (clones.length) {
        AudioMan.play('synth_clone2', 0.8);
        this.addLog('🐕 赤丸用变身术化为兽人分身，与牙并肩登场！', '#ffe2a8');
      }
    }

    /* ------------------------------------------------ small helpers */
    isPractice() { return !!this.chapter.isPractice; }
    now() { return performance.now(); }
    sleep(ms) { return new Promise(r => setTimeout(r, Math.max(0, ms / this.speed))); }
    unit(uid) { return this.state.units.find(u => u.uid === uid) || null; }
    selUnit() { return this.selected ? this.unit(this.selected) : null; }
    canCommand(u) { return !!(u && (!u.acted || Core.isHeartCaster(u) || Core.isGiant(u) || Core.hasStatus(u, 'shadowExpand') || Core.isStitchCaster(u))); }
    alive(team) { return this.state.units.filter(u => u.alive && (!team || u.team === team) && !u.isStoryNpc); }
    tileX(x) { return MAP_X + x * TILE; }
    tileY(y) { return MAP_Y + y * TILE; }
    cx(x) { return MAP_X + x * TILE + TILE / 2; }
    baseY(y) { return MAP_Y + y * TILE + 55; }
    cellAt(px, py) {
      const s = this.viewScale || 1;
      if (px < MAP_X || py < MAP_Y || px >= MAP_X + MAP_W || py >= MAP_Y + MAP_H) return null;
      const x = Math.floor((px - MAP_X) / (TILE * s));
      const y = Math.floor((py - MAP_Y) / (TILE * s));
      if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return null;
      return { x, y };
    }
    hash(x, y) { return (((x * 73856093) ^ (y * 19349663) ^ this.tileHashSalt) >>> 0); }
    addLog(text, color) {
      this.log.push({ text, color: color || C.text, t: this.now() });
      if (this.log.length > 80) this.log.shift();
    }
    toastMsg(text, color) { this.toast = { text, color: color || C.gold, t0: this.now(), dur: 1500 }; }
    screenShake(mag, ms) {
      const now = this.now();
      if (now < this.shakeUntil && this.shakeMag > mag) return;
      this.shakeUntil = now + ms; this.shakeStart = now; this.shakeDur = ms; this.shakeMag = mag;
    }
    unitPortrait(u) { return 'portrait:' + (u.skinPortrait || u.portrait || u.key); }
    unitAvatar(u) { const id = u.skinAvatar || u.portrait || u.key; return Assets.has('avatar:' + id) ? ('avatar:' + id) : this.unitPortrait(u); }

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
    }
    isScripted() { return !!this.script; }
    combatEnemies() { return this.state.units.filter(u => u.team === 'enemy' && !u.isStoryNpc); }
    tutorialStep() { return (this.tutorial && this.tutorial.active && !this.tutorial.done && this.tutorial.idx < this.tutorial.steps.length) ? this.tutorial.steps[this.tutorial.idx] : null; }
    tutorialActive() { return !!this.tutorialStep(); }
    notifyTutorial(evt) {
      const step = this.tutorialStep();
      if (!step || step.id !== evt) return;
      this.tutorial.idx++;
      if (this.tutorial.idx >= this.tutorial.steps.length) {
        this.tutorial.active = false; this.tutorial.done = true;
        AudioMan.play('synth_buff', 0.7);
        this.toastMsg('基础指引完成！', '#ffe08a');
        this.addLog('✅ 基础指引完成！第一轮全部行动结束后，卡卡西会赶来增援。', '#8fe0a8');
      } else {
        const ns = this.tutorial.steps[this.tutorial.idx];
        AudioMan.play('synth_select', 0.7);
        this.addLog(`【基础指引】${ns.title}：${ns.text}`, '#ffe08a');
      }
    }
    freeTile(cands, cx, cy, rad) {
      const state = this.state;
      const ok = (x, y) => Core.inBounds(state, x, y) && Core.terrainAt(state, x, y).passable && !Core.getUnitAt(state, x, y);
      for (const c of (cands || [])) if (ok(c[0], c[1])) return { x: c[0], y: c[1] };
      const R = rad || 4;
      for (let r = 1; r <= R; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx, y = cy + dy;
          if (ok(x, y)) return { x, y };
        }
      }
      return null;
    }
    addUnit(defKey, team, x, y, mods) {
      const def = UNIT_DEFS[defKey];
      if (!def) return null;
      const u = Core.makeUnit(def, team, x, y, mods || {}, '');
      // 剧情中途入场 / 换场重建的单位同样要吃章节技能替换与通关奖励升级
      // （如第三章第三场重新登场的鸣人必须是「多重影分身之术」而不是旧版影分身）。
      Core.applyChapterSkills(u, this.chapter, team === 'ally');
      const skinId = this.chapter.skins && this.chapter.skins[u.key];
      if (skinId) Core.applySkin(u, skinId);
      u.facing = team === 'ally' ? 1 : -1;
      this.state.units.push(u);
      return u;
    }
    appearWithSmoke(u, size) {
      // 与影分身之术同款烟雾（fx_smoke）出场特效
      this.spawnFx({ id: 'fx_smoke', size: size || 130 }, this.cx(u.x), MAP_Y + u.y * TILE + 28, false);
      AudioMan.play('synth_clone2', 0.75);
    }
    scheduleStory() { if (this.script) this._storyScheduled = true; }
    nextStoryEvent() {
      const sc = this.script;
      if (!sc) return null;
      if (sc.id === 'ch2_death_forest') return this.nextCh2Event();
      if (sc.id === 'ch3_prelims') return this.nextCh3Event();
      if (sc.id === 'ch4_finals') return this.nextCh4Event();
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
    playDialogue(lines, label, bg) {
      return new Promise(resolve => {
        const arr = (lines || []).filter(l => l && l.text);
        if (!arr.length) { resolve(); return; }
        // 部分剧情对话需从战斗场景切换为全屏剧情背景（lines 内也可逐行指定 bg）
        const firstBg = (arr[0] && arr[0].bg) || bg || null;
        this.dialogue = { lines: arr, idx: 0, t0: this.now(), label: label || '', resolve, cps: 42, bg: firstBg };
        this.selected = null; this.mode = 'idle'; this.moveRange = null; this.targetTiles = null;
        this.activeSkillId = null; this.activeSkill = null; this.orig = null;
        AudioMan.play('synth_select', 0.5);
      });
    }
    advanceDialogue(skip) {
      const d = this.dialogue;
      if (!d) return;
      const finish = () => { this.dialogue = null; const r = d.resolve; if (r) r(); };
      if (skip) { finish(); return; }
      const line = d.lines[d.idx];
      const visible = Math.floor((this.now() - d.t0) / 1000 * d.cps);
      if (line && visible < line.text.length) { d.t0 = this.now() - 999999; AudioMan.play('synth_click', 0.6); return; }
      AudioMan.play('synth_click', 0.8);
      d.idx++; d.t0 = this.now();
      if (d.idx >= d.lines.length) finish();
    }
    clearTransientFx() {
      this.fxList = []; this.shots = []; this.floaters = []; this.lunges = {}; this.moves = {}; this.poses = {};       this.narutoCombo = null; this.travelFx = null;
      this.fadingSwarms = [];
      this.shinoAppears = [];
    }
    /* 找目标身后一格（按目标朝向的反方向）：供再不斩瞬移到卡卡西身后施展水牢术 */
    pickBehindTile(target, state) {
      const st = state || this.state;
      const fx = target.facing || -1;
      const cands = [[target.x - fx, target.y], [target.x - fx, target.y - 1], [target.x - fx, target.y + 1],
        [target.x, target.y - 1], [target.x, target.y + 1], [target.x + fx, target.y]];
      const ok = (x, y) => Core.inBounds(st, x, y) && Core.terrainAt(st, x, y).passable && !Core.getUnitAt(st, x, y);
      for (const c of cands) if (ok(c[0], c[1])) return { x: c[0], y: c[1] };
      return null;
    }
    /* 找目标身前（朝施术者一侧）的相邻空格：体术连击第 1 段瞬移落点 */
    frontTileOf(actor, target) {
      const st = this.state;
      const ok = (x, y) => Core.inBounds(st, x, y) && Core.terrainAt(st, x, y).passable && !Core.getUnitAt(st, x, y);
      const dx = target.x - actor.x, dy = target.y - actor.y;
      const cands = [];
      const addH = () => { if (dx !== 0) cands.push([target.x - Math.sign(dx), target.y]); };
      const addV = () => { if (dy !== 0) cands.push([target.x, target.y - Math.sign(dy)]); };
      if (Math.abs(dx) >= Math.abs(dy)) { addH(); addV(); } else { addV(); addH(); }
      cands.push([target.x - 1, target.y], [target.x + 1, target.y], [target.x, target.y - 1], [target.x, target.y + 1]);
      for (const c of cands) if (ok(c[0], c[1])) return { x: c[0], y: c[1] };
      return null;
    }
    async runStory() {
      if (this.cinema || !this.script) return;
      this.cinema = true;
      this.banner = null;
      this.selected = null; this.mode = 'idle'; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.orig = null;
      try {
        let guard = 0;
        while (guard++ < 12) {
          const ev = this.nextStoryEvent();
          if (!ev) break;
          if (ev === 'kakashiJoin') await this.storyKakashiJoin();
          else if (ev === 'phase2Start') await this.storyPhase2();
          else if (ev === 'phase3Start') await this.storyPhase3();
          else if (ev === 'ch2Fight1Clear') await this.storyCh2Fight1Clear();
          else if (ev === 'ch2Curse') await this.storyCh2Curse();
          else if (ev === 'ch2LeeEnter') await this.storyCh2LeeEnter();
          else if (ev === 'ch2Rescue') await this.storyCh2Rescue();
          else if (ev === 'ch2Victory') await this.storyCh2Victory();
          else if (ev === 'ch3Clear1' || ev === 'ch3Clear2' || ev === 'ch3Clear3') await this.storyCh3Clear(Number(ev.slice(-1)));
          else if (ev === 'ch3ToDuel2' || ev === 'ch3ToDuel3') await this.storyCh3StartDuel(Number(ev.slice(-1)));
          else if (ev === 'ch3Finale') await this.storyCh3Finale();
          else if (ev === 'ch4Clear1') await this.storyCh4Clear(1);
          else if (ev === 'ch4ToFight2') await this.storyCh4StartFight(2);
          else if (ev === 'ch4ShikaSurrender') await this.storyCh4ShikaSurrender();
          else if (ev === 'ch4GaaraBall') await this.storyCh4GaaraBall();
          else if (ev === 'ch4BallStrike') await this.storyCh4BallStrike();
          else if (ev === 'ch4ChidoriRelease') await this.storyCh4ChidoriRelease();
        }
      } catch (err) {
        console.error(err);
        if (this.game) { this.game._errLogged = true; this.game._lastError = String((err && err.stack) || err); }
      }
      this.cinema = false;
      this.dialogue = null;
      if (!this.state.over) { this.mode = 'idle'; }
      if (this.state.over) this.finishBattle();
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
      AudioMan.play('sfx_water', 0.45);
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
        AudioMan.play('sfx_water', 0.9);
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
        AudioMan.play('sfx_water', 0.8);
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
        AudioMan.play('sfx_water', 0.9);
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

    /* ------------------------------------------------ turn flow */
    flushRageFx(u) {
      if (!u || !u._rageFx) return;
      u._rageFx = false;
      this.floaterUnit(u, '暴走!', '#ff7a4a', { size: 26, dy: -10, crit: true });
      this.addLog(`⚡ ${u.name} 的砂之护盾累计破碎 3 次，进入暴走状态：攻击 +15%，砂盾恢复提升至 24，每回合承受 4 点反噬！`, '#ff9a6a');
      this.spawnFx({ proc: 'slam', color: '#ffb070', size: 150, yOff: -6 }, this.cx(u.x), MAP_Y + u.y * TILE + 28, false);
      this.screenShake(6, 220);
      AudioMan.play('synth_buff', 0.8);
    }

    handleStartEvents(evs) {
      for (const e of evs) {
        if (e.type === 'died') continue;
        const u = e.unit;
        if (e.type === 'burn') {
          this.floaterUnit(u, '灼烧 -' + e.amount, '#ff8a4c', { size: 20 });
          this.addLog(`${u.name} 受到灼烧伤害 ${e.amount}。`, '#ff9a5c');
          if (e.amount > 0) AudioMan.play('synth_hit', 0.5);
        } else if (e.type === 'poison') {
          this.floaterUnit(u, '中毒 -' + e.amount, '#c084fc', { size: 20 });
          this.addLog(`${u.name} 受到中毒伤害 ${e.amount}。`, '#c084fc');
          if (e.amount > 0) AudioMan.play('synth_debuff', 0.5);
        } else if (e.type === 'sandCoffinTick') {
          this.floaterUnit(u, '砂缚 -' + e.amount + (e.absorbed ? ' 盾-' + e.absorbed : ''), '#e8cf9a', { size: 20 });
          this.addLog(`⏳ ${u.name} 被砂缚柩挤压，受到 ${e.amount} 点伤害${e.absorbed ? `（护盾吸收${e.absorbed}）` : ''}。`, '#e8cf9a');
          AudioMan.play('synth_hit', 0.5);
          this.screenShake(3, 160);
          this.flushRageFx(u);
        } else if (e.type === 'sandCoffinCrush') {
          const ux = this.cx(u.x), uy = MAP_Y + u.y * TILE + 28;
          const cm = ASSET_META['fx_sand_crush'];
          const cw = 188, chh = Math.round(cw * ((cm && cm.h / cm.w) || 1.147));
          this.spawnFx({ id: 'fx_sand_crush', size: cw, yOff: 27 - Math.round(chh / 2), dur: this.fxDuration({ id: 'fx_sand_crush' }) }, ux, uy, false);
          this.screenShake(9, 300);
          AudioMan.play('sfx_slam', 0.95);
          this.floaterUnit(u, '砂缚柩·碾碎 -' + e.amount + (e.absorbed ? ' 盾-' + e.absorbed : ''), '#ffd98a', { size: 24, crit: true });
          this.addLog(`💥 ${u.name} 被升空碾碎的沙子重创，受到 ${e.amount} 点伤害！`, '#ffd98a');
          this.flushRageFx(u);
        } else if (e.type === 'sandShield') {
          const isBeast = u.passive === 'shukaku_guard';
          this.floaterUnit(u, (isBeast ? '守鹤盾 +' : '砂盾 +') + e.amount, '#7fe6ff', { size: 20 });
          this.addLog(`${isBeast ? '🛡' : '🏜'} ${u.name} 的${isBeast ? '守鹤之盾' : '砂之盾'}凝聚（护盾 ${e.shield}/${e.cap}）。`, '#9fe8ff');
          AudioMan.play('synth_buff', 0.45);
        } else if (e.type === 'sandShieldSkip') {
          this.floaterUnit(u, '砂盾破裂·未恢复', '#ffb070', { size: 16 });
          this.addLog(`${u.name} 的砂之盾刚被击破，本回合未能重新凝聚。`, '#ffb070');
        } else if (e.type === 'selfDamage') {
          this.floaterUnit(u, '反噬 -' + e.amount, '#ff9a7a', { size: 20 });
          this.addLog(`${u.name} 受到${u.passive === 'shukaku_guard' ? '守鹤之力' : '暴走'}反噬 ${e.amount} 点伤害。`, '#ff9a7a');
          AudioMan.play('synth_debuff', 0.45);
          this.flushRageFx(u);
        } else if (e.type === 'gateDrain') {
          this.floaterUnit(u, '杜门反噬 -' + e.amount, '#ff8a6a', { size: 18 });
          this.addLog(`🚪 ${u.name} 杜门持续扣血 -${e.amount}。`, '#ff9a7a');
          AudioMan.play('synth_debuff', 0.45);
        } else if (e.type === 'curseMark') {
          this.floaterUnit(u, '咒印反噬 -' + e.amount, '#ff4a6a', { size: 18 });
          this.addLog(`🔥 ${u.name} 的咒印反噬，受到 ${e.amount} 点伤害。`, '#ff6a7a');
          AudioMan.play('synth_debuff', 0.45);
        } else if (e.type === 'swampPoison') {
          this.floaterUnit(u, '毒沼 -' + e.amount, '#c084fc', { size: 18 });
          this.addLog(`☠ ${u.name} 踏入毒沼，受到 ${e.amount} 点毒伤。`, '#c084fc');
          AudioMan.play('synth_debuff', 0.4);
        } else if (e.type === 'heartLink') {
          // 心转身之术·同调：被控制的敌人因持续伤害掉血，昏迷中的井野同步扣血
          const lk = e.link;
          if (lk && lk.caster) {
            this.floaterUnit(lk.caster, `同调 -${lk.amount}`, '#c9a0ff', { size: 18, dy: 8, delay: 90 });
            this.addLog(`💗 ${lk.target.name} 受到伤害，昏迷中的 ${lk.caster.name} 同步承受 ${lk.amount} 点伤害（心转身·同调）。`, '#c9a0ff');
            if (lk.died) this.onUnitDeath(lk.caster, null);
          }
        } else if (e.type === 'rage') {
          this.flushRageFx(u);
        } else if (e.type === 'bugSwarm') {
          // 油女志乃·虫群：同格敌人被啃咬并吸取查克拉（转给虫群主人）
          if (e.amount > 0) {
            this.floaterUnit(u, '虫群啃咬 -' + e.amount, '#e0d8a0', { size: 20 });
            if (!u.isDummy) AudioMan.play('synth_hit', 0.5);
          }
          if (e.drain > 0) this.floaterUnit(u, '查克拉 -' + e.drain, '#8fd4ff', { size: 16, dy: 24, delay: 130 });
          if (e.owner && e.gain > 0) this.floaterUnit(e.owner, '查克拉 +' + e.gain, '#8fd4ff', { size: 16, dy: 24, delay: 200 });
          if (e.amount > 0 || e.drain > 0) {
            this.addLog(`🐜 ${u.name} 被同格虫群啃咬，受到 ${e.amount} 点伤害${e.drain > 0 ? `，查克拉被吸取 ${e.drain}${e.owner && e.gain > 0 ? `（转给 ${e.owner.name}）` : ''}` : ''}。`, '#d8d0a0');
          }
        } else if (e.type === 'badBugDrain') {
          if (e.amount > 0) {
            this.floaterUnit(u, '寄坏虫·查克拉 -' + e.amount, '#c8c090', { size: 18, dy: -14, delay: 80 });
            this.addLog(`🐛 ${u.name} 体内的寄坏虫啃食查克拉 -${e.amount}。`, '#c8c090');
            AudioMan.play('synth_debuff', 0.45);
          }
        } else if (e.type === 'shadowDrain') {
          // 奈良鹿丸·影子秘术维持消耗：每回合扣取查克拉（延迟浮现，避开回合横幅遮挡）
          if (e.amount > 0) this.floaterUnit(u, '查克拉 -' + e.amount, '#9fb2d8', { size: 18, dy: -112, delay: 900, dur: 1600 });
          const kinds = (e.kinds || []).map(k => k === 'shadowBind' ? '影子模仿术' : (k === 'shadowExpand' ? '影子扩张术' : '影缝之术')).join('、');
          this.addLog(`🌑 ${u.name} 维持「${kinds || '影子秘术'}」，消耗 ${e.amount} 点查克拉${e.amount < e.full ? '（查克拉不足）' : ''}${Core.shadowRegenBlocked(u) ? '，维持期间不自动回蓝' : ''}。`, '#9fb2d8');
        } else if (e.type === 'chakraRegen') {
          // 每回合自动恢复的少量查克拉（想攒蓝请多用「凝聚查克拉」）
          if (e.amount > 0) this.floaterUnit(u, '+' + e.amount + ' 查克拉', '#8fd4ff', { size: 14, dy: 42, delay: 700, dur: 1000 });
        } else if (e.type === 'shadowBreak') {
          // 查克拉不足以支付下一回合维持消耗 → 自动解除影子模仿术 / 影子扩张术
          this.floaterUnit(u, '查克拉不足 · 术式解除', '#ff9a8a', { size: 18, dy: -26, delay: 700, dur: 1500 });
          this.addLog(`⚡ ${u.name} 查克拉仅剩 ${e.chakra}，不足以维持下一回合的影子秘术（需 ${e.need}），术式自动解除！`, '#ff9a8a');
          AudioMan.play('synth_debuff', 0.6);
          for (const rel of (e.releases || [])) {
            if (rel && rel.changed) this.onShadowBindRelease(rel);
            else if (rel && rel.unit) this.onShadowExpandRelease(rel);
          }
        } else if (e.type === 'regen') {
          this.floaterUnit(u, '+' + e.amount, '#7df0a0', { size: 22 });
          this.addLog(`${u.name} 恢复了 ${e.amount} 点生命。`, '#8fe8a8');
        }
      }
      for (const e of evs) {
        if (e.type === 'died') {
          this.onUnitDeath(e.unit, null);
        }
      }
    }

    beginPlayerTurn(first) {
      const state = this.state;
      state.turn++;
      state.phase = 'player';
      if (this.script && this.script.id === 'ch4_finals') this.script.flags.ballStrikeDone = false;
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.orig = null;
      this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
      for (const u of state.units) if (u.alive && u.team === 'ally' && !u.isStoryNpc) { u.acted = false; u._noMoveThisTurn = false; u.extraActions = 0; }
      if (this.isPractice()) {
        // 练习模式：每回合补满查克拉/生命并清空冷却，方便反复测试忍术
        for (const u of state.units) if (u.alive && u.team === 'ally') {
          u.chakra = u.maxChakra; u.cooldowns = {}; u.hp = u.maxHp;
        }
        // 练习场没有敌方回合：被黑蚁包裹 / 被砂缚柩包裹的木桩按回合倒计时
        for (const u of state.units) {
          if (!u.alive || !u.isDummy) continue;
          const bst = Core.hasStatus(u, 'puppetBind');
          if (bst) {
            bst.turns = (bst.turns || 1) - 1;
            if (bst.turns <= 0) {
              Core.removeStatus(u, 'puppetBind');
              this.addLog('黑蚁松开，木桩人偶从禁锢中脱困了。', '#e0c8ff');
              this.floaterUnit(u, '脱困!', '#e0c8ff', { size: 18 });
            }
          }
          if (Core.hasStatus(u, 'sandCoffin')) {
            const cevs = Core.tickSandCoffin(state, u);
            this.handleStartEvents(cevs);
            u._sandSkip = false;
          } else {
            // 木桩同样承受寄坏虫与同格虫群的回合开始效果（生命无限，仅显示伤害并扣减查克拉）
            const devs = Core.startOfTurn(state, u);
            this.handleStartEvents(devs);
          }
          // 练习场没有敌方回合：木桩身上的寄坏虫 / 虫噬包裹按回合倒计时（木桩不会行动，仅展示状态与解除特效）
          const wraps = Core.hasStatus(u, 'bugWrap');
          if (wraps) {
            wraps.turns = (wraps.turns || 1) - 1;
            if (wraps.turns <= 0) { Core.removeStatus(u, 'bugWrap'); this.breakBugWrap(u); }
          }
          const dbug = Core.hasStatus(u, 'badBug');
          if (dbug) {
            dbug.turns = (dbug.turns || 1) - 1;
            if (dbug.turns <= 0) Core.removeStatus(u, 'badBug');
          }
        }
      }
      const evs = [];
      for (const u of state.units) if (u.alive && u.team === 'ally' && !u.isStoryNpc) {
        const e = Core.startOfTurn(state, u);
        for (const x of e) evs.push(x);
      }
      this.handleStartEvents(evs);
      this.cleanOrphanPrisons();
      // 心转身之术：施术者（井野）昏迷——不可移动、不可攻击，仅可在被选中后主动「心转身之术·解开」，仍可被敌人攻击
      for (const u of state.units) {
        if (!u.alive || u.team !== 'ally' || u.isStoryNpc) continue;
        if (!Core.isHeartCaster(u)) continue;
        const hst = Core.hasStatus(u, 'heartControl');
        const ht = hst ? this.unit(hst.targetUid) : null;
        u.acted = true; u._noMoveThisTurn = true;
        this.floaterUnit(u, '心转身·昏迷', '#c9a0ff', { size: 16 });
        this.addLog(`${u.name} 正维持心转身之术，处于昏迷状态（点击她可选择「心转身之术·解开」${ht ? `，或操控 ${ht.name} 攻击其队友` : ''}）`, '#c9a0ff');
      }
      // 秋道丁次·倍化之术：巨大化期间不可移动、不可攻击，行动选项仅剩「解除倍化之术」与「跳过行动」，仍可被敌人攻击
      for (const u of state.units) {
        if (!u.alive || u.team !== 'ally' || u.isStoryNpc) continue;
        if (!Core.isGiant(u)) continue;
        const gst = Core.hasStatus(u, 'giantForm');
        u.acted = true; u._noMoveThisTurn = true;
        this.floaterUnit(u, '倍化·巨大化', '#ffb04a', { size: 16 });
        this.addLog(`${u.name} 正处于倍化之术的巨大化状态（剩余 ${gst ? (gst.turns || 0) : 0} 回合）：不可移动 / 不可攻击，霸体免疫眩晕与击退，敌人无法越过他攻击身后队友。`, '#ffb04a');
      }
      // 奈良鹿丸·影子秘术：维持扩张/影缝的鹿丸保持结印不可行动；被影子连接/扩张禁锢/影缝禁锢的友方无法自主行动
      for (const u of state.units) {
        if (!u.alive || u.team !== 'ally' || u.isStoryNpc) continue;
        if (Core.hasStatus(u, 'shadowExpand')) {
          const est = Core.hasStatus(u, 'shadowExpand');
          u.acted = true; u._noMoveThisTurn = true;
          this.floaterUnit(u, '影子扩张·维持', '#8c98ac', { size: 16 });
          this.addLog(`${u.name} 正维持影子扩张术（剩余 ${est ? (est.turns || 0) : 0} 回合）：保持结印不可行动，点击他可选择「解除影子扩张术」或「跳过行动」。`, '#9aa8b8');
        } else if (Core.isStitchCaster(u)) {
          const sst = Core.hasStatus(u, 'shadowStitch');
          const tg = sst ? this.unit(sst.targetUid) : null;
          u.acted = true; u._noMoveThisTurn = true;
          this.floaterUnit(u, '影缝·维持', '#d8d8e8', { size: 16 });
          this.addLog(`${u.name} 正保持结印维持影缝之术（剩余 ${sst ? (sst.turns || 0) : 0} 回合）：不可行动，点击他可选择「解除影缝之术」或「跳过行动」${tg ? `（${tg.name} 被尖刺禁锢）` : ''}。`, '#d8d8e8');
        } else if (Core.isShadowBound(u)) {
          const sb = Core.hasStatus(u, 'shadowBind');
          const caster = sb ? this.unit(sb.casterUid) : null;
          u.acted = true; u._noMoveThisTurn = true;
          this.floaterUnit(u, '影子相连·无法行动', '#9aa8b8', { size: 16 });
          this.addLog(`${u.name} 的影子${caster ? `被 ${caster.name} 的影子` : ''}缠住，无法自主行动。`, '#9aa8b8');
        } else if (Core.isStitchTarget(u)) {
          u.acted = true; u._noMoveThisTurn = true;
          this.floaterUnit(u, '影缝·禁锢', '#d8d8e8', { size: 16 });
          this.addLog(`${u.name} 被影缝尖刺钉住，无法行动！`, '#d8d8e8');
        } else if (Core.shadowExpandHolding(state, u)) {
          u.acted = true; u._noMoveThisTurn = true;
          this.floaterUnit(u, '影子扩张·禁锢', '#8c98ac', { size: 16 });
          this.addLog(`${u.name} 被影子扩张的范围禁锢，无法行动！`, '#9aa8b8');
        }
      }
      for (const u of state.units) {
        if (u.alive && u.team === 'ally' && !u.isStoryNpc && Core.hasStatus(u, 'stun')) {
          this.floaterUnit(u, '眩晕·无法行动', '#c9b6ff', { size: 18 });
          this.addLog(`${u.name} 被幻术束缚，无法行动！`, '#c9b6ff');
          Core.endUnitTurn(state, u);
        }
      }
      // 黑蚁禁锢：被包裹期间跳过行动
      for (const u of state.units) {
        if (!u.alive || u.team !== 'ally' || u.isStoryNpc) continue;
        if (!Core.hasStatus(u, 'puppetBind')) continue;
        this.floaterUnit(u, '黑蚁禁锢', '#e0c8ff', { size: 18 });
        this.addLog(`${u.name} 被黑蚁禁锢，无法行动！`, '#e0c8ff');
        Core.endUnitTurn(state, u);
        if (!Core.hasStatus(u, 'puppetBind')) this.addLog(`${u.name} 从黑蚁中挣脱了。`, '#e0c8ff');
      }
      // 油女志乃·虫噬包裹：被寄坏虫彻底包裹期间跳过行动（本回合与下回合不能行动）
      for (const u of state.units) {
        if (!u.alive || u.team !== 'ally' || u.isStoryNpc) continue;
        if (!Core.hasStatus(u, 'bugWrap')) continue;
        this.floaterUnit(u, '虫噬包裹·无法行动', '#b8b698', { size: 18 });
        this.addLog(`${u.name} 被寄坏虫彻底包裹，无法行动！`, '#c8c0a0');
        Core.endUnitTurn(state, u);
        if (!Core.hasStatus(u, 'bugWrap')) this.breakBugWrap(u);
      }
      // 水牢术：维持期间施术者与被困者都无法行动
      for (const u of state.units) {
        if (!u.alive || u.team !== 'ally' || u.isStoryNpc) continue;
        const pst = Core.hasStatus(u, 'waterPrison');
        if (!pst) continue;
        u.acted = true;
        if (pst.role === 'caster') {
          this.floaterUnit(u, '维持水牢', '#8fe0ff', { size: 16 });
          this.addLog(`${u.name} 正在维持水牢术，无法行动。（受到攻击会解除）`, '#8fe0ff');
        } else {
          this.floaterUnit(u, '水牢·无法行动', '#8fe0ff', { size: 16 });
          this.addLog(`${u.name} 被水牢困住，无法行动！`, '#8fe0ff');
        }
      }
      // 砂缚柩 / 沙暴掩埋：被包裹期间跳过行动
      for (const u of state.units) {
        if (!u.alive || u.team !== 'ally' || u.isStoryNpc) continue;
        if (Core.hasStatus(u, 'sandBuried')) {
          this.floaterUnit(u, '沙暴掩埋·无法行动', '#e8cf9a', { size: 16 });
          this.addLog(`${u.name} 被沙暴掩埋在沙中，无法行动！`, '#e8cf9a');
          u.acted = true;
          continue;
        }
        if (u._sandSkip) {
          u._sandSkip = false;
          this.floaterUnit(u, '砂缚柩·无法行动', '#e8cf9a', { size: 16 });
          this.addLog(`${u.name} 被砂缚柩困住，无法行动！`, '#e8cf9a');
          Core.endUnitTurn(state, u);
        }
      }
      if (this.checkAndFinish()) { this.finishBattle(); return; }
      const vsTag = this.chapter.heroes.length + 'V' + this.chapter.enemies.length;
      const turnSub = this.isPractice() ? `第 ${state.turn} 回合 · 练习模式` : (this.chapter.isVersus ? `第 ${state.turn} 回合 · ${vsTag} 对战，击败敌方队伍！` : `第 ${state.turn} 回合 · 第七班，出击！`);
      this.banner = { title: '我方回合', sub: turnSub, t0: this.now(), dur: 1500, theme: 'ally' };
      AudioMan.play('synth_turn');
    }

    checkAndFinish() {
      if (this.cinema) return null;
      const o = Core.checkOver(this.state);
      if (this.script && this.script.id === 'ch3_prelims') {
        const st = this.script.stage;
        // 结算 / 表演战 / 结束阶段不判胜负：表演战双方均为 isStoryNpc，避免空场误判通关
        if (st === 'clear1' || st === 'clear2' || st === 'clear3' || st === 'finale' || st === 'done') return null;
        // 三场 1V1 打完先进入各自的战果结算与换场剧情
        if (o === 'win' && (st === 'fight1' || st === 'fight2' || st === 'fight3')) {
          this.scheduleStory();
          return null;
        }
      } else if (this.script && this.script.id === 'ch2_death_forest') {
        const st = this.script.stage;
        // 剧情演出阶段（结算/咒印/救场/苏醒）不做胜负判定，避免空场误判胜利
        if (st === 'story1' || st === 'story2' || st === 'story3' || st === 'done') return null;
        if (o === 'win' && (st === 'fight1' || st === 'fight2' || st === 'fight3')) {
          // 第一场胜利先进结算画面；第二/三场胜利进入苏醒剧情演出
          this.scheduleStory();
          return null;
        }
        if (o === 'lose' && st === 'fight2') {
          // 第二场小樱/李洛克落败：不判负，进入第十班救场剧情
          this.scheduleStory();
          return null;
        }
      } else if (o === 'win' && this.script && this.script.id === 'ch1_ambush' && this.script.stage !== 'fight3' && this.script.stage !== 'done') {
        // 第一章剧情脚本：本波敌人清空后先不结算胜利，进入下一段剧情演出（卡卡西增援 / 浓雾水牢 / 白登场）
        this.scheduleStory();
        return null;
      }
      if (this.script && this.script.id === 'ch4_finals') {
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

    finishBattle() {
      const type = this.state.over;
      if (!type || this.overlay) return;
      this.state.stats.turns = this.state.turn;
      this.overlay = type === 'win' ? 'victory' : 'defeat';
      this.overlayT0 = this.now();
      this.mode = 'idle'; this.selected = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.orig = null; this.activeEnemy = null;
      if (type === 'win') AudioMan.play('synth_win');
      else AudioMan.play('synth_lose');
      // compute MVP
      const st = this.state.stats; let mvp = null, best = -1;
      for (const u of this.state.units) if (u.team === 'ally' && !u.isClone) {
        const d = st.byUnit[u.uid] || 0;
        if (d > best) { best = d; mvp = u; }
      }
      st.mvp = mvp ? mvp.name : '—';
    }

    async endPlayerTurn() {
      if (this.cinema || this.dialogue) return;
      if (this.tutorialActive()) {
        const stp = this.tutorialStep();
        this.toastMsg('请先完成基础指引：' + (stp ? stp.text : ''), '#ffe08a');
        AudioMan.play('synth_debuff', 0.5);
        return;
      }
      if (this.busy || this.state.phase !== 'player' || this.state.over || this.overlay) return;
      this.busy = true;
      this.selected = null; this.mode = 'idle'; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.orig = null;
      const state = this.state;
      if (this.isPractice()) {
        // 练习场没有敌方回合：木桩人偶不会行动，直接开始下一回合
        await this.sleep(280);
        for (const ex of Core.tickPrisons(state)) this.onPrisonExpired(ex);
        for (const rel of Core.tickHeartControls(state)) this.onHeartRelease(rel);
        for (const gr of Core.tickGiants(state)) this.onGiantRelease(gr);
        for (const rel of Core.tickShadowBinds(state)) this.onShadowBindRelease(rel);
        for (const rel of Core.tickShadowExpands(state)) this.onShadowExpandRelease(rel);
        for (const evs of Core.tickShadowStitches(state)) await this.onShadowStitchTick(evs);
        this.processFieldTicks();
        await this.processSandZoneFade();
        await this.processBugSwarms();
        this.busy = false;
        this.beginPlayerTurn();
        return;
      }
      this.banner = { title: '敌方回合', sub: '敌方忍者开始行动……', t0: this.now(), dur: 1400, theme: 'enemy' };
      AudioMan.play('synth_turn_enemy');
      await this.sleep(650);
      state.phase = 'enemy';
      // start-of-turn effects for enemies
      const evs = [];
      for (const u of state.units) if (u.alive && u.team === 'enemy' && !u.isStoryNpc) {
        const e = Core.startOfTurn(state, u);
        for (const x of e) evs.push(x);
      }
      this.handleStartEvents(evs);
      this.cleanOrphanPrisons();
      if (this.checkAndFinish()) { this.busy = false; this.finishBattle(); return; }
      const order = state.units.filter(u => u.team === 'enemy' && u.alive && !u.isStoryNpc);
      for (const enemy of order) {
        if (state.over) break;
        if (!enemy.alive) continue;
        if (Core.hasStatus(enemy, 'sandBuried')) {
          this.floaterUnit(enemy, '沙暴掩埋·无法行动', '#e8cf9a', { size: 18 });
          this.addLog(`敌 ${enemy.name} 被沙暴掩埋在沙中，无法行动。`, '#e8cf9a');
          Core.endUnitTurn(state, enemy);
          await this.sleep(260);
          continue;
        }
        if (Core.hasStatus(enemy, 'sandCoffin') || enemy._sandSkip) {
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
        }
        if (Core.hasStatus(enemy, 'puppetBind')) {
          this.floaterUnit(enemy, '黑蚁禁锢', '#e0c8ff', { size: 18 });
          this.addLog(`敌 ${enemy.name} 被黑蚁禁锢，无法行动。`, '#e0c8ff');
          Core.endUnitTurn(state, enemy);
          if (!Core.hasStatus(enemy, 'puppetBind')) this.addLog(`${enemy.name} 从黑蚁中挣脱了。`, '#e0c8ff');
          await this.sleep(280);
          continue;
        }
        if (Core.hasStatus(enemy, 'waterPrison')) {
          const pst = Core.hasStatus(enemy, 'waterPrison');
          if (pst.role === 'caster') {
            this.floaterUnit(enemy, '维持水牢', '#8fe0ff', { size: 16 });
            this.addLog(`敌 ${enemy.name} 正在维持水牢术，无法行动。`, '#8fe0ff');
          } else {
            this.floaterUnit(enemy, '水牢·跳过', '#8fe0ff', { size: 16 });
            this.addLog(`敌 ${enemy.name} 被水牢困住，无法行动。`, '#8fe0ff');
          }
          Core.endUnitTurn(state, enemy);
          await this.sleep(260);
          continue;
        }
        if (Core.isHeartCaster(enemy)) {
          // 敌方井野维持心转身之术：昏迷跳过行动（被控制的我方单位已临时归入我方阵营，按我方回合行动）
          const hst = Core.hasStatus(enemy, 'heartControl');
          const ht = hst ? this.unit(hst.targetUid) : null;
          this.floaterUnit(enemy, '昏迷·维持心转身', '#c9a0ff', { size: 16 });
          this.addLog(`敌 ${enemy.name} 正维持心转身之术，昏迷中无法行动${ht ? `（${ht.name} 已被其操控）` : ''}。`, '#c9a0ff');
          Core.endUnitTurn(state, enemy);
          await this.sleep(260);
          continue;
        }
        if (Core.isGiant(enemy)) {
          // 敌方丁次·倍化之术：巨大化期间不可移动/攻击，仅在最后 1 回合计或附近没有敌人时主动解除，否则维持并跳过
          const gst = Core.hasStatus(enemy, 'giantForm');
          const nearFoe = Core.enemiesOf(state, enemy).some(e => Core.dist(e, enemy) <= 2);
          if (gst && (gst.turns <= 1 || !nearFoe)) {
            const rel = Core.releaseGiant(state, enemy, { cause: 'ai' });
            if (rel) {
              this.floaterUnit(enemy, '倍化·解除', '#ffb04a', { size: 16 });
              this.addLog(`敌 ${enemy.name} 解除了倍化之术，身体缩小恢复。`, '#ffb0b0');
              this.playGiantShrink(enemy);
              await this.sleep(360);
            }
          } else {
            this.floaterUnit(enemy, '巨大化·维持', '#ffb04a', { size: 16 });
            this.addLog(`敌 ${enemy.name} 维持倍化之术，以巨躯挡在前方。`, '#ffb0b0');
          }
          Core.endUnitTurn(state, enemy);
          await this.sleep(240);
          continue;
        }
        if (Core.hasStatus(enemy, 'shadowExpand')) {
          // 敌方鹿丸维持影子扩张术：最后 1 回合或附近已无敌人时主动解除，否则保持结印并跳过行动
          const est = Core.hasStatus(enemy, 'shadowExpand');
          const nearFoe = Core.enemiesOf(state, enemy).some(e => Core.dist(e, enemy) <= (est.radius || 2) + 1);
          if (est && (est.turns <= 1 || !nearFoe)) {
            Core.releaseShadowExpand(state, enemy, { cause: 'ai' });
            this.floaterUnit(enemy, '影子·收回', '#8c98ac', { size: 16 });
            this.addLog(`敌 ${enemy.name} 解除了影子扩张术，影子缩回脚下。`, '#8c98ac');
            await this.sleep(300);
          } else {
            this.floaterUnit(enemy, '影子扩张·维持', '#8c98ac', { size: 16 });
            this.addLog(`敌 ${enemy.name} 保持结印维持影子扩张术${est ? `（剩余 ${est.turns || 0} 回合）` : ''}。`, '#9aa8b8');
          }
          Core.endUnitTurn(state, enemy);
          await this.sleep(240);
          continue;
        }
        if (Core.isStitchCaster(enemy)) {
          // 敌方鹿丸维持影缝之术：最后 1 回合或目标倒下时主动解除（解除的同时断开影子连接）
          const sst = Core.hasStatus(enemy, 'shadowStitch');
          const tg = sst ? this.unit(sst.targetUid) : null;
          const still = tg && tg.alive && Core.dist(tg, enemy) <= 5;
          if (sst && (sst.turns <= 1 || !still)) {
            Core.releaseShadowStitch(state, enemy.uid, { cause: 'ai' });
            this.floaterUnit(enemy, '影缝·解除', '#d8d8e8', { size: 16 });
            this.addLog(`敌 ${enemy.name} 解除了影缝之术，黑色尖刺消散，影子连接也随之断开。`, '#d8d8e8');
            await this.sleep(300);
          } else {
            this.floaterUnit(enemy, '影缝·维持', '#d8d8e8', { size: 16 });
            this.addLog(`敌 ${enemy.name} 保持结印维持影缝之术${sst ? `（剩余 ${sst.turns || 0} 回合）` : ''}。`, '#d8d8e8');
          }
          Core.endUnitTurn(state, enemy);
          await this.sleep(240);
          continue;
        }
        if (Core.isShadowBound(enemy)) {
          // 敌方单位被鹿丸的影子连接：无法自主行动（移动随鹿丸镜像同步）
          const sb = Core.hasStatus(enemy, 'shadowBind');
          const caster = sb ? this.unit(sb.casterUid) : null;
          this.floaterUnit(enemy, '影子相连·无法行动', '#9aa8b8', { size: 16 });
          this.addLog(`敌 ${enemy.name} 的影子${caster ? `被 ${caster.name} 的影子` : ''}缠住，无法自主行动。`, '#9aa8b8');
          Core.endUnitTurn(state, enemy);
          await this.sleep(240);
          continue;
        }
        if (Core.isStitchTarget(enemy)) {
          this.floaterUnit(enemy, '影缝·禁锢', '#d8d8e8', { size: 16 });
          this.addLog(`敌 ${enemy.name} 被影缝尖刺钉住，无法行动。`, '#d8d8e8');
          Core.endUnitTurn(state, enemy);
          await this.sleep(240);
          continue;
        }
        const heldShadow = Core.shadowExpandHolding(state, enemy);
        if (heldShadow) {
          this.floaterUnit(enemy, '影子扩张·禁锢', '#8c98ac', { size: 16 });
          this.addLog(`敌 ${enemy.name} 被${heldShadow.caster ? ' ' + heldShadow.caster.name + ' ' : ''}影子扩张的范围禁锢，无法行动。`, '#9aa8b8');
          Core.endUnitTurn(state, enemy);
          await this.sleep(240);
          continue;
        }
        if (Core.hasStatus(enemy, 'bugWrap')) {
          this.floaterUnit(enemy, '虫噬包裹·无法行动', '#b8b698', { size: 18 });
          this.addLog(`敌 ${enemy.name} 被寄坏虫彻底包裹，无法行动！`, '#c8c0a0');
          Core.endUnitTurn(state, enemy);
          if (!Core.hasStatus(enemy, 'bugWrap')) this.breakBugWrap(enemy);
          await this.sleep(280);
          continue;
        }
        if (Core.hasStatus(enemy, 'stun')) {
          this.floaterUnit(enemy, '眩晕·跳过', '#c9b6ff', { size: 18 });
          this.addLog(`敌 ${enemy.name} 被束缚，无法行动。`, '#c9b6ff');
          Core.endUnitTurn(state, enemy);
          await this.sleep(300);
          continue;
        }
        this.activeEnemy = enemy.uid;
        enemy.extraActions = 0; // 只统计敌方自己回合内触发的暴击额外行动
        let enemyActs = 0;
        while (enemy.alive && enemyActs < 8) {
          if (enemyActs > 0) {
            this.floaterUnit(enemy, '暴击·额外行动!', '#ffd166', { size: 18, dy: -8 });
            this.addLog(`⚡ 敌 ${enemy.name} 暴击触发额外行动，再次出手！`, '#ffd166');
            await this.sleep(260);
          }
          const plan = Core.aiPlan(state, enemy);
          await this.sleep(180);
          try {
            if (plan) {
              if (plan.path && plan.path.length) {
                await this.animateMove(enemy, plan.path);
                await this.sleep(60);
              }
              if (plan.skillId) {
                const sk = SKILLS[plan.skillId];
                const res = Core.resolveSkill(state, enemy, sk, plan.target.x, plan.target.y);
                if (res.valid) {
                  // 电脑操控的敌方角色同样消耗查克拉（对战模式中敌方可能是原本的我方/反派角色）
                  if (enemy.maxChakra && (sk.cost || 0)) enemy.chakra = Math.max(0, enemy.chakra - sk.cost);
                  await this.performSkill(enemy, sk, res, { isAI: true });
                } else {
                  this.addLog(`敌 ${enemy.name} 的「${sk.name}」落空了。`, C.muted);
                }
              } else {
                this.addLog(`敌 ${enemy.name} 向前逼近。`, '#ffb0b0');
              }
            } else {
              this.addLog(`敌 ${enemy.name} 按兵不动。`, '#ffb0b0');
            }
          } catch (err) {
            // 演出异常不应让 busy 永久为 true，否则整局卡在「敌方忍者行动中」
            console.error(err);
            this.addLog(`⚠ 敌 ${enemy.name} 行动演出异常，已跳过本次行动。`, '#ff9a9a');
          }
          enemyActs++;
          if (this.checkAndFinish() || state.over) break;
          if (enemy.alive && Core.takeExtraAction(enemy)) continue;
          break;
        }
        enemy.extraActions = 0;
        if (enemy.alive) Core.endUnitTurn(state, enemy);
        await this.sleep(140);
        if (this.checkAndFinish()) break;
      }
      this.activeEnemy = null;
      for (const ex of Core.tickPrisons(state)) this.onPrisonExpired(ex);
      for (const rel of Core.tickHeartControls(state)) this.onHeartRelease(rel);
      for (const gr of Core.tickGiants(state)) this.onGiantRelease(gr);
      for (const rel of Core.tickShadowBinds(state)) this.onShadowBindRelease(rel);
      for (const rel of Core.tickShadowExpands(state)) this.onShadowExpandRelease(rel);
      for (const evs of Core.tickShadowStitches(state)) await this.onShadowStitchTick(evs);
      this.processFieldTicks();
      await this.processSandZoneFade();
      await this.processBugSwarms();
      this.busy = false;
      if (this.state.over) { this.finishBattle(); return; }
      if (this.checkAndFinish()) { this.finishBattle(); return; }
      this.beginPlayerTurn();
    }

    /* ------------------------------------------------ player actions */
    selectUnit(u) {
      if (!u || u.isStoryNpc) return;
      this.selected = u.uid;
      if (Core.isHeartCaster(u)) {
        // 心转身之术维持中：昏迷，不能移动/攻击，只可主动「心转身之术·解开」
        this.mode = 'action';
        this.moveRange = null;
        this.orig = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        AudioMan.play('synth_select');
        return;
      }
      if (Core.isGiant(u)) {
        // 倍化之术维持中：不可移动/攻击，行动选项只有「解除倍化之术」与「跳过行动」
        this.mode = 'action';
        this.moveRange = null;
        this.orig = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        AudioMan.play('synth_select');
        return;
      }
      if (Core.hasStatus(u, 'shadowExpand') || Core.isStitchCaster(u)) {
        // 鹿丸维持影子扩张术 / 影缝之术期间：保持结印不可移动/攻击，行动选项只有「解除」与「跳过行动」
        this.mode = 'action';
        this.moveRange = null;
        this.orig = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        AudioMan.play('synth_select');
        return;
      }
      if (u._noMoveThisTurn) {
        // 本回合已开启八门遁甲：不再允许额外移动，直接进入技能栏（仍可继续使用其他技能）
        this.mode = 'action';
        this.moveRange = null;
        this.orig = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        AudioMan.play('synth_select');
        return;
      }
      this.mode = 'move';
      this.moveRange = Core.computeMoveRange(this.state, u);
      this.orig = { x: u.x, y: u.y, facing: u.facing };
      // 鹿丸处于影子模仿术连接状态时记录被连接目标的位置，用于撤销移动（镜像同步还原）
      const sbSel = Core.isShadowCaster(u) ? Core.shadowBindOf(this.state, u) : null;
      this.origMirror = sbSel ? { uid: sbSel.target.uid, x: sbSel.target.x, y: sbSel.target.y } : null;
      this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
      AudioMan.play('synth_select');
      this.notifyTutorial('select');
    }

    async moveSelectedTo(tx, ty) {
      const u = this.selUnit();
      if (!u) return;
      if (tx === u.x && ty === u.y) { this.enterAction(); return; }
      const path = Core.pathFromRange(this.moveRange, tx, ty);
      if (!path.length) return;
      this.mode = 'busy';
      this.busyKind = 'move';
      await this.animateMove(u, path);
      this.busyKind = null;
      AudioMan.play('synth_click', 0.5);
      this.enterAction();
      const moved = this.orig && (u.x !== this.orig.x || u.y !== this.orig.y);
      if (moved) this.notifyTutorial('move');
    }

    enterAction() {
      this.mode = 'action';
      this.moveRange = null;
      this.targetTiles = null;
      this.activeSkillId = null;
      this.activeSkill = null;
    }

    /* ---- animation strip timing (supports per-frame durations in ms) ---- */
    stripDuration(meta) {
      if (!meta) return 0.5;
      if (meta.durs && meta.durs.length) return meta.durs.reduce((a, b) => a + b, 0) / 1000;
      return Math.max(1, meta.n) / Math.max(1, meta.fps || 6);
    }
    stripFrame(meta, age, loop) {
      if (!meta) return 0;
      if (meta.durs && meta.durs.length) {
        let total = 0; for (const d of meta.durs) total += d;
        let a = age * 1000;
        if (loop) a = ((a % total) + total) % total;
        let acc = 0;
        for (let i = 0; i < meta.durs.length; i++) { acc += meta.durs[i]; if (a < acc) return i; }
        return meta.durs.length - 1;
      }
      const f = age * (meta.fps || 6);
      if (loop) return ((Math.floor(f) % meta.n) + meta.n) % meta.n;
      return Math.max(0, Math.min(meta.n - 1, Math.floor(f)));
    }

    async animateMove(u, path, fast) {
      const stepMs = fast ? 45 : (this.speed > 1 ? 60 : 95);
      const moveStrip = u.sprite && u.sprite.move;
      const hasMove = !!(moveStrip && ASSET_META[moveStrip]);
      if (u.teleport) {
        // 雾隐忍者：不走向目的地，直接瞬移到终点并播放「移动」帧动画（烟雾现身）
        const dest = path[path.length - 1];
        if (!dest) return;
        const fx0 = u.x, fy0 = u.y;
        if (dest.x > fx0) u.facing = 1; else if (dest.x < fx0) u.facing = -1;
        u.x = dest.x; u.y = dest.y;
        u.hurt = null;
        if (hasMove) {
          const dm = ASSET_META[moveStrip];
          u.anim = { name: moveStrip, t0: this.now(), loop: false };
          await this.sleep(Math.max(300, this.stripDuration(dm) * 1000));
          if (u.anim && u.anim.name === moveStrip) u.anim = null;
        } else {
          await this.sleep(120);
        }
        if (u.team === 'ally') { u.origX = u.x; }
        return;
      }
      if (hasMove) { u.hurt = null; u.anim = { name: moveStrip, t0: this.now(), loop: true }; }
      // 奈良鹿丸·影子模仿术：被连接目标随鹿丸的移动镜像同步，逐格播放移动动画
      // 横向连接（同行）左右反向/上下同向；纵向连接（同列）上下反向/左右同向
      let shadowT = null;
      let shadowVertical = false;
      if (Core.isShadowCaster(u)) {
        const sb = Core.shadowBindOf(this.state, u);
        shadowT = sb ? sb.target : null;
        shadowVertical = !!(sb && sb.status && sb.status.mirrorAxis === 'vertical');
      }
      for (const step of path) {
        const fx = u.x, fy = u.y;
        u.x = step.x; u.y = step.y;
        if (step.x > fx) u.facing = 1; else if (step.x < fx) u.facing = -1;
        this.moves[u.uid] = { fx, fy, tx: step.x, ty: step.y, t0: this.now(), dur: stepMs, smooth: hasMove };
        if (shadowT && shadowT.alive) {
          const tfx = shadowT.x, tfy = shadowT.y;
          // 步进镜像：横向连接 x 反向/y 同向；纵向连接 x 同向/y 反向
          const mx = shadowVertical ? shadowT.x + (step.x - fx) : shadowT.x - (step.x - fx);
          const my = shadowVertical ? shadowT.y - (step.y - fy) : shadowT.y + (step.y - fy);
          if (mx !== tfx || my !== tfy) {
            if (mx > tfx) shadowT.facing = 1; else if (mx < tfx) shadowT.facing = -1;
            shadowT.x = mx; shadowT.y = my;
            shadowT.hurt = null;
            const tHasMove = !!(shadowT.sprite && shadowT.sprite.move && ASSET_META[shadowT.sprite.move]);
            if (tHasMove) shadowT.anim = { name: shadowT.sprite.move, t0: this.now(), loop: true };
            this.moves[shadowT.uid] = { fx: tfx, fy: tfy, tx: mx, ty: my, t0: this.now(), dur: stepMs, smooth: tHasMove };
          }
        }
        await this.sleep(stepMs);
      }
      delete this.moves[u.uid];
      if (hasMove && u.anim && u.anim.loop) u.anim = null;
      if (shadowT) {
        delete this.moves[shadowT.uid];
        const tmv = shadowT.sprite && shadowT.sprite.move;
        if (shadowT.anim && tmv && shadowT.anim.name === tmv) shadowT.anim = null;
      }
      if (u.team === 'ally') { u.origX = u.x; }
      // 起爆符苦无陷阱：移动者或镜像移动的敌人踏入十字爆炸范围时自动引爆
      if (u.alive) await this.resolveKunaiTraps(u);
      if (shadowT && shadowT.alive) await this.resolveKunaiTraps(shadowT);
    }

    restoreOrigMirror() {
      if (!this.origMirror) return;
      const mt = this.unit(this.origMirror.uid);
      if (mt && mt.alive) {
        mt.x = this.origMirror.x; mt.y = this.origMirror.y;
        mt.anim = null; mt.hurt = null;
        delete this.moves[mt.uid];
      }
    }

    undoMove() {
      const u = this.selUnit();
      if (!u || !this.orig || u.acted) return;
      u.x = this.orig.x; u.y = this.orig.y; u.facing = this.orig.facing;
      this.restoreOrigMirror();
      this.selected = u.uid;
      this.mode = 'move';
      this.moveRange = Core.computeMoveRange(this.state, u);
      this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
      AudioMan.play('synth_cancel');
    }

    cancel() {
      if (this.mode === 'target') {
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        this.mode = 'action';
        AudioMan.play('synth_cancel');
        return;
      }
      if (this.mode === 'action' || this.mode === 'move') {
        const u = this.selUnit();
        if (u && this.orig && (u.x !== this.orig.x || u.y !== this.orig.y)) {
          u.x = this.orig.x; u.y = this.orig.y; u.facing = this.orig.facing;
          this.restoreOrigMirror();
        }
        this.selected = null; this.mode = 'idle'; this.moveRange = null; this.orig = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        AudioMan.play('synth_cancel');
      }
    }

    clickSkill(sid) {
      const u = this.selUnit();
      if (!u || (this.mode !== 'action' && this.mode !== 'target')) return;
      if (this.cinema || this.dialogue) return;
      const stp = this.tutorialStep();
      if (stp && stp.id === 'move') {
        this.toastMsg('请先完成指引「移动」：点击蓝色格子移动到敌人附近', '#ffe08a');
        AudioMan.play('synth_debuff', 0.5);
        return;
      }
      const sk = SKILLS[sid];
      if (!sk) return;
      if (Core.isHeartCaster(u)) { this.toastMsg('心转身之术维持中：只能选择「心转身之术·解开」', '#c9a0ff'); AudioMan.play('synth_debuff', 0.6); return; }
      if (Core.isGiant(u)) { this.toastMsg('倍化之术维持中：只能选择「解除倍化之术」或「跳过行动」', '#ffb04a'); AudioMan.play('synth_debuff', 0.6); return; }
      if (Core.hasStatus(u, 'shadowExpand')) { this.toastMsg('影子扩张术维持中：只能选择「解除影子扩张术」或「跳过行动」', '#9aa8b8'); AudioMan.play('synth_debuff', 0.6); return; }
      if (Core.isStitchCaster(u)) { this.toastMsg('影缝之术维持中：只能选择「解除影缝之术」或「跳过行动」', '#d8d8e8'); AudioMan.play('synth_debuff', 0.6); return; }
      if (Core.isShadowCaster(u) && (sk.special === 'shadowImitate' || sk.special === 'shadowExpand')) { this.toastMsg('影子连接期间不可再用影子模仿术/影子扩张术（可用普攻、起爆符苦无或奥义）', '#9aa8b8'); AudioMan.play('synth_debuff', 0.6); return; }
      if (sk.special === 'shadowStitch' && !Core.shadowBindOf(this.state, u)) { this.toastMsg('需要先用影子模仿术与敌人建立影子连接', '#9aa8b8'); AudioMan.play('synth_debuff', 0.6); return; }
      if (Core.isSkillSealed(u, sk)) { this.toastMsg('技能被封印中，只能使用普通攻击', '#7fe8e0'); AudioMan.play('synth_debuff', 0.6); return; }
      if (sk.special === 'shinoBugs' && Core.activeBugSwarms(this.state, u).length >= (sk.swarmMax || 2)) { this.toastMsg('场上已有两团虫群，先让虫群爆发或等待其消散', '#d8c890'); AudioMan.play('synth_debuff', 0.6); return; }
      if (sk.special === 'shinoBugbite' && !Core.bugbiteTargets(this.state, u).length) { this.toastMsg('需要先用「秘术·虫咬」让敌人被寄坏虫寄生', '#c8c090'); AudioMan.play('synth_debuff', 0.6); return; }
      const practice = this.isPractice();
      const cd = practice ? 0 : Core.cdLeft(u, sid);
      if (sk.type === 'summon' && Core.activeClonesOf(this.state, u).length >= (sk.summonCount || 1)) { this.toastMsg(sk.cloneBusy || '影分身仍在场上！', '#ffe08a'); AudioMan.play('synth_debuff', 0.6); return; }
      if (sk.type === 'wall' && Core.skillTargets(this.state, u, sk).length === 0) { this.toastMsg('附近没有可以筑墙的空地', '#e0b478'); AudioMan.play('synth_debuff', 0.6); return; }
      if (sk.gate && (u.gates || 0) >= 5) { this.toastMsg('八门遁甲已开至杜门，无法继续开启', '#ffb070'); AudioMan.play('synth_debuff', 0.6); return; }
      if (cd > 0) { this.toastMsg(`「${sk.name}」冷却中（还需 ${cd} 回合）`, '#9fb2d8'); AudioMan.play('synth_debuff', 0.6); return; }
      if (!practice && u.chakra < (sk.cost || 0)) { this.toastMsg('查克拉不足！', '#ff8a8a'); AudioMan.play('synth_debuff', 0.6); return; }
      if (this.mode === 'target' && this.activeSkillId === sid) { this.cancel(); return; }
      const tiles = sk.target === 'self' ? [] : Core.skillTargets(this.state, u, sk);
      if (sk.target !== 'self' && tiles.length === 0) {
        this.toastMsg('射程内没有可选目标，先靠近目标再试', '#9fb2d8'); AudioMan.play('synth_debuff', 0.6); return;
      }
      this.activeSkillId = sid; this.activeSkill = sk;
      AudioMan.play('synth_click');
      if (sk.target === 'self') {
        this.executeSkill(u, sk, u.x, u.y);
        return;
      }
      this.mode = 'target';
      this.targetTiles = new Set(tiles.map(t => Core.key(t.x, t.y)));
    }

    async executeSkill(u, sk, tx, ty) {
      const res = Core.resolveSkill(this.state, u, sk, tx, ty);
      if (!res.valid) { this.toastMsg(res.reason || '无法选择该目标', '#ff8a8a'); return; }
      if (sk.type === 'heal' && res.hits.length === 0) { this.toastMsg('没有需要治疗的目标', '#9fb2d8'); return; }
      if (u.maxChakra === 0) { /* enemies use cooldowns only */ }
      else if (this.isPractice()) u.chakra = u.maxChakra;
      else u.chakra = Math.max(0, u.chakra - (sk.cost || 0));
      this.mode = 'busy';
      this.targetTiles = null;
      try {
        await this.performSkill(u, sk, res, {});
      } catch (err) {
        // 兜底：演出异常也不能让战斗卡在“忍者结印中……”
        console.error(err);
        if (this.game) { this.game._errLogged = true; this.game._lastError = String((err && err.stack) || err); }
        this.manda = null;
        this.fallingFx = null;
        for (const x of this.state.units) { x._invisible = false; }
        for (const k of Object.keys(this.poses)) delete this.poses[k];
        if (u.anim) u.anim = null;
      }
      if (!u.alive) { /* unlikely */ }
      if (u.alive && sk.keepTurn) {
        // 八门遁甲·开：不消耗本回合行动，不递减状态/冷却；保持选中并直接留在技能栏，可继续使用其他技能
        u.acted = false;
        this.selected = u.uid; this.orig = null; this.moveRange = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        this.mode = 'action';
        if (this.checkAndFinish()) { this.finishBattle(); return; }
        return;
      }
      if (u.alive && u.extraActions > 0) {
        // 李洛克特性：本次行动中触发过暴击 → 消耗 1 次额外行动，本回合再次行动（不结束回合，不递减冷却/状态）
        if (this.checkAndFinish()) { this.finishBattle(); return; }
        Core.takeExtraAction(u);
        u.acted = false;
        u._noMoveThisTurn = false; // 额外行动视为一次新的完整行动：即使本回合已开八门，暴击后也可再次移动
        this.addLog(`⚡ ${u.name} 暴击触发「额外行动」！本回合可再次移动或行动${u.extraActions > 0 ? `（还可额外行动 ${u.extraActions} 次）` : ''}`, '#ffd166');
        this.floaterUnit(u, '额外行动!', '#ffd166', { size: 22, dy: -8, crit: true });
        AudioMan.play('synth_buff', 0.75);
        this.mode = 'idle'; this.selected = null; this.orig = null; this.moveRange = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        await this.sleep(300);
        this.selectUnit(u);
        return;
      }
      if (u.alive) Core.endUnitTurn(this.state, u);
      const hitEnemy = (sk.type === 'attack' || sk.type === 'aoe') && Array.isArray(res.hits) && res.hits.some(h => h.unit && h.unit.team === 'enemy' && !h.unit.isStoryNpc);
      if (hitEnemy) this.notifyTutorial('attack');
      this.selected = null; this.orig = null; this.moveRange = null;
      this.activeSkillId = null; this.activeSkill = null;
      this.mode = 'idle';
      if (this.checkAndFinish()) { this.finishBattle(); return; }
    }

    /* 凝聚查克拉时播放的结印 / 蓄力动作：优先专用 cast 素材；没有则回退到带独立动作条的结印技能（如佐助·豪火球）；都没有返回 null（保持待机） */
    chargeStrip(u) {
      if (!u || !u.sprite) return null;
      if (!GATHER_CAST_KEYS.has(u.key)) return null;
      const idle = u.sprite.idle;
      const ok = (n) => !!(n && n !== idle && ASSET_META[n]);
      if (ok(u.sprite.cast)) return u.sprite.cast;
      for (const sid of (u.skills || [])) {
        const sk = SKILLS[sid];
        if (!sk || sk.anim !== 'cast') continue;
        const strip = this.skillStrip(u, sk);
        if (ok(strip)) return strip;
      }
      return null;
    }

    async doWait() {
      if (this.cinema || this.dialogue) return;
      if (this.tutorialActive()) {
        const stp = this.tutorialStep();
        this.toastMsg('请先完成基础指引：' + (stp ? stp.text : ''), '#ffe08a');
        AudioMan.play('synth_debuff', 0.5);
        return;
      }
      const u = this.selUnit();
      if (!u) return;
      if (Core.isHeartCaster(u)) { this.skipHeartCaster(); return; }
      if (Core.isGiant(u)) { this.skipGiant(); return; }
      if (Core.hasStatus(u, 'shadowExpand')) { this.skipShadowExpand(); return; }
      if (Core.isStitchCaster(u)) { this.skipShadowStitch(); return; }
      this.mode = 'busy';
      const puppet = !!u.isPuppet;
      const gain = 12;
      if (u.maxChakra && !puppet) {
        const before = u.chakra;
        u.chakra = Math.min(u.maxChakra, u.chakra + gain);
        this.floaterUnit(u, '+' + (u.chakra - before) + ' 查克拉', '#8fd4ff', { size: 18 });
      }
      this.addLog(puppet ? `我 ${u.name} 原地待机，调整呼吸。` : `我 ${u.name} 凝聚查克拉，调整呼吸。`, C.muted);
      AudioMan.play('synth_buff', 0.5);
      // 凝聚查克拉：仅指定角色播放一次结印 / 蓄力动作；其余角色（含傀儡）保持站立待机
      const cs = puppet ? null : this.chargeStrip(u);
      if (cs) {
        u.anim = { name: cs, t0: this.now(), loop: false };
        const dur = Math.round(this.stripDuration(ASSET_META[cs]) * 1000);
        await this.sleep(Math.max(280, Math.min(dur, 1500)));
      } else {
        await this.sleep(280);
      }
      Core.endUnitTurn(this.state, u);
      this.selected = null; this.orig = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null;
      this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }

    /* ---------- 山中井野：心转身之术·解开 / 到期解除 ---------- */
    async releaseHeartControl() {
      const u = this.selUnit();
      if (!u || !Core.isHeartCaster(u)) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      const state = this.state;
      const hst = Core.hasStatus(u, 'heartControl');
      const tgt = hst ? this.unit(hst.targetUid) : null;
      this.mode = 'busy';
      AudioMan.play('synth_genjutsu', 0.85);
      if (tgt) {
        const tcx = this.cx(tgt.x), tcy = MAP_Y + tgt.y * TILE + 28;
        this.spawnFx({ proc: 'slam', color: '#d8b4ff', size: 96, dur: 320 }, tcx, tcy, false);
        this.floaterUnit(tgt, '心转身·解开!', '#d8c4ff', { size: 20, dy: -10 });
      }
      this.floaterUnit(u, '苏醒!', '#d8c4ff', { size: 20, dy: -10 });
      const rel = Core.releaseHeartControl(state, u.uid, { cause: 'manual' });
      if (rel.changed) {
        this.addLog(`💗 ${u.name} 主动解开「心转身之术」，${tgt ? tgt.name + ' 恢复清醒并回到敌方阵营' : '灵魂归位'}。`, '#c9a0ff');
      }
      await this.sleep(340);
      this.selected = null; this.orig = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }

    // 昏迷中的井野：跳过本次行动（不解除心转身，继续保持昏迷，被控者仍可被操控；之后随时可再选中她选择「解开」）
    async skipHeartCaster() {
      const u = this.selUnit();
      if (!u || !Core.isHeartCaster(u)) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      const hst = Core.hasStatus(u, 'heartControl');
      const tgt = hst ? this.unit(hst.targetUid) : null;
      this.mode = 'busy';
      AudioMan.play('synth_cancel', 0.6);
      u.acted = true; u._noMoveThisTurn = true;
      this.floaterUnit(u, '昏迷·跳过行动', '#c9a0ff', { size: 16 });
      this.addLog(`💤 ${u.name} 昏迷中跳过行动，心转身之术继续维持${tgt ? `（${tgt.name} 仍受控制）` : ''}。`, '#c9a0ff');
      await this.sleep(220);
      this.selected = null; this.orig = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }

    // 心转身之术倒计时到期（整回合结束时由 Core.tickHeartControls 返回）
    onHeartRelease(rel) {
      if (!rel || !rel.changed) return;
      const caster = rel.caster, target = rel.target;
      if (target && target.alive) {
        const tcx = this.cx(target.x), tcy = MAP_Y + target.y * TILE + 28;
        this.spawnFx({ proc: 'slam', color: '#d8b4ff', size: 88, dur: 300 }, tcx, tcy, false);
        this.floaterUnit(target, '心转身·解除', '#d8c4ff', { size: 18, dy: -10 });
      }
      if (caster && caster.alive) this.floaterUnit(caster, '苏醒', '#d8c4ff', { size: 18, dy: -10, delay: 120 });
      this.addLog(`💗 心转身之术持续到时解除，${target ? target.name + ' 恢复清醒' : '被控者已不在场'}${caster && caster.alive ? `，${caster.name} 也苏醒过来` : ''}。`, '#c9a0ff');
    }

    /* ---------- 秋道丁次：倍化之术·解除 / 跳过 / 到期缩小 / 缩小演出 ---------- */
    // 缩小恢复演出：播放倍化之术倒放（choji_shrink），结束后回到常态待机
    playGiantShrink(u) {
      if (!u || !u.alive) return 0;
      const name = (u.sprite && u.sprite.shrink && ASSET_META[u.sprite.shrink]) ? u.sprite.shrink : null;
      if (!name) return 0;
      const m = ASSET_META[name];
      const dur = Math.max(240, this.stripDuration(m) * 1000);
      u.hurt = null;
      u.anim = { name, t0: this.now(), loop: false };
      return dur;
    }

    // 主动解除倍化之术：解除巨大化并恢复常态；非施放当回合解除不消耗行动点（本回合仍可移动/攻击）
    async releaseGiantForm() {
      const u = this.selUnit();
      if (!u || !Core.isGiant(u)) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      const state = this.state;
      this.mode = 'busy';
      AudioMan.play('synth_cancel', 0.75);
      const rel = Core.releaseGiant(state, u, { cause: 'manual' });
      const dur = this.playGiantShrink(u);
      const acx = this.cx(u.x), acy = MAP_Y + u.y * TILE + 28;
      this.spawnFx({ id: 'fx_smoke', size: 150, yOff: 0, dur: 330, alpha: 0.8 }, acx, acy, false);
      const freeRel = !!(rel && rel.freeAction);
      this.floaterUnit(u, freeRel ? '缩小恢复·仍可行动!' : '缩小恢复!', '#ffb04a', { size: 20, dy: -10 });
      if (rel) this.addLog(freeRel
        ? `🍃 ${u.name} 主动解除「倍化之术」，身体缩小恢复常态（解除不消耗行动点，本回合仍可继续移动与攻击）。`
        : `🍃 ${u.name} 主动解除「倍化之术」，身体缩小恢复常态。`, '#ffb04a');
      await this.sleep(Math.min(dur, 460));
      if (freeRel && u.alive && !state.over) {
        // 不消耗行动点：自动保持选中并进入移动阶段（点击蓝格移动，或再点自身直接选择攻击/技能）
        this.selected = u.uid;
        this.mode = 'move';
        this.moveRange = Core.computeMoveRange(state, u);
        this.orig = { x: u.x, y: u.y, facing: u.facing };
        this.origMirror = null;
        this.activeSkillId = null; this.activeSkill = null; this.targetTiles = null;
        AudioMan.play('synth_select', 0.6);
      } else {
        this.selected = null; this.orig = null; this.moveRange = null; this.targetTiles = null;
        this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      }
      if (this.checkAndFinish()) this.finishBattle();
    }

    // 巨大化期间：跳过本次行动（维持倍化之术与巨大化状态，不消耗剩余回合）
    async skipGiant() {
      const u = this.selUnit();
      if (!u || !Core.isGiant(u)) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      const gst = Core.hasStatus(u, 'giantForm');
      this.mode = 'busy';
      AudioMan.play('synth_cancel', 0.6);
      u.acted = true; u._noMoveThisTurn = true;
      this.floaterUnit(u, '巨大化·跳过行动', '#ffb04a', { size: 16 });
      this.addLog(`💤 ${u.name} 维持倍化之术，跳过本次行动（剩余 ${gst ? (gst.turns || 0) : 0} 回合）。`, '#ffb04a');
      await this.sleep(220);
      this.selected = null; this.orig = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }

    // 倍化之术整回合倒计时到期（Core.tickGiants 返回）：自动缩小恢复
    onGiantRelease(rel) {
      if (!rel || !rel.unit || !rel.unit.alive) return;
      const u = rel.unit;
      if (u.team !== 'ally') return; // 敌方丁次的到期由敌方回合统一处理
      this.floaterUnit(u, '倍化·到限', '#ffb04a', { size: 18, dy: -10 });
      this.addLog(`🍃 ${u.name} 的倍化之术到限，身体缩小恢复原状。`, '#ffb04a');
      this.playGiantShrink(u);
    }

    /* ---------- 奈良鹿丸：影子秘术（影子模仿术 / 影子扩张术 / 影缝之术）维持、解除与结算 ---------- */
    // 影子模仿术解除（到期 / 施术者或目标倒下）
    onShadowBindRelease(rel) {
      if (!rel || !rel.changed) return;
      const c = rel.caster, t = rel.target;
      if (t && t.alive) this.floaterUnit(t, '影子断开', '#9aa8b8', { size: 18, dy: -8 });
      if (c && c.alive) this.floaterUnit(c, '影子收回', '#9aa8b8', { size: 16, dy: -8, delay: 80 });
      if (rel.cause === 'targetDown' || rel.cause === 'down') return; // 倒下情形由死亡日志说明
      this.addLog(`🌑 影子模仿术${rel.expired ? '持续到期' : ''}解除，${t ? t.name + ' 恢复自主行动' : '被连接者已不在场'}${c && c.alive ? `，${c.name} 的影子缩回脚下` : ''}。`, '#9aa8b8');
    }
    // 影子扩张术解除（到期 / 施术者倒下）
    onShadowExpandRelease(rel) {
      if (!rel || !rel.unit) return;
      const u = rel.unit;
      if (u.alive) {
        this.floaterUnit(u, '影子收回', '#8c98ac', { size: 16, dy: -8 });
        this.spawnFx({ id: 'fx_smoke', size: 120, yOff: 0, dur: 300, alpha: 0.55 }, this.cx(u.x), this.baseY(u.y) - 4, false);
      }
      if (rel.cause === 'down') return;
      this.addLog(`🌑 影子扩张术${rel.expired ? '持续到期' : ''}解除，${u.alive ? u.name + ' 的影子缩回脚下，' : ''}被禁锢的敌人恢复行动。`, '#9aa8b8');
    }
    // 影缝之术整回合结算（每回合尖刺收紧扣血、3 回合后解除并断开影子连接）
    async onShadowStitchTick(ev) {
      if (!ev) return;
      const state = this.state;
      const c = ev.caster, t = ev.target;
      if (ev.hit && t) {
        const h = ev.hit;
        const amt = h.amount != null ? h.amount : (h.total != null ? h.total : (h.dmg || 0));
        const tcx = this.cx(t.x), tby = this.baseY(t.y);
        this.spawnFx({ proc: 'slam', color: '#c8c8e0', size: 130, dur: 340 }, tcx, tby - 14, false);
        this.screenShake(5, 200);
        AudioMan.play('synth_hit', 0.75);
        this.floaterUnit(t, '影缝 -' + amt + (h.absorbed ? ' 盾-' + h.absorbed : ''), h.died ? '#ffd166' : '#e0e0f0', { size: 22 });
        this.addLog(`🖤 影缝之术收紧：${t.name} 被黑色尖刺贯穿，受到 ${amt} 点伤害${h.absorbed ? `（护盾吸收${h.absorbed}）` : ''}${h.died ? ' 倒下' : ''}`, '#d8d8e8');
        if (!t.isWall && !t.isDummy) {
          if (c && c.team === 'ally') { state.stats.damageDealt += amt; state.stats.byUnit[c.uid] = (state.stats.byUnit[c.uid] || 0) + amt; }
          else state.stats.damageTaken += amt;
        }
        if (h.link) {
          const lk = h.link;
          this.floaterUnit(lk.caster, `同调 -${lk.amount}`, '#c9a0ff', { size: 18, dy: 8, delay: 90 });
          this.addLog(`💗 ${t.name} 受到伤害，昏迷中的 ${lk.caster.name} 同步承受 ${lk.amount} 点伤害（心转身·同调）。`, '#c9a0ff');
          if (lk.died) this.onUnitDeath(lk.caster, null);
        }
        if (h.died) this.onUnitDeath(t, c);
        await this.sleep(300);
      }
      if (ev.release && ev.release.expired) {
        const rel = ev.release;
        if (t && t.alive) {
          this.floaterUnit(t, '影缝·解除', '#d8d8e8', { size: 18, dy: -10 });
          this.spawnFx({ proc: 'slam', color: '#a8b0c8', size: 110, dur: 300 }, this.cx(t.x), this.baseY(t.y) - 4, false);
        }
        if (c && c.alive) this.floaterUnit(c, '结印·解', '#d8d8e8', { size: 16, dy: -10, delay: 100 });
        this.addLog(`🖤 影缝之术 3 回合到期自行解除，${t ? t.name + ' 从尖刺禁锢中脱困' : '目标已不在场'}，${c && c.alive ? c.name + ' 的影子连接也随之断开。' : '影子连接断开。'}`, '#d8d8e8');
        await this.sleep(220);
      }
    }
    // 主动解除影子扩张术（消耗本回合行动）
    async releaseShadowExpand() {
      const u = this.selUnit();
      if (!u || !Core.hasStatus(u, 'shadowExpand')) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      this.mode = 'busy';
      AudioMan.play('synth_cancel', 0.75);
      const rel = Core.releaseShadowExpand(this.state, u, { cause: 'manual' });
      this.spawnFx({ id: 'fx_smoke', size: 130, yOff: 0, dur: 320, alpha: 0.6 }, this.cx(u.x), this.baseY(u.y) - 6, false);
      this.floaterUnit(u, '影子·收回', '#b8c4d4', { size: 18, dy: -10 });
      if (rel) this.addLog(`🌑 ${u.name} 主动解除「影子扩张术」，影子缩回脚下，被禁锢的敌人恢复行动。`, '#b8c4d4');
      u.acted = true; u._noMoveThisTurn = true;
      if (u.anim) u.anim = null;
      await this.sleep(320);
      this.selected = null; this.orig = null; this.origMirror = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }
    // 影子扩张术维持中：跳过本次行动（保持扩张与结印，不消耗剩余回合）
    async skipShadowExpand() {
      const u = this.selUnit();
      if (!u || !Core.hasStatus(u, 'shadowExpand')) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      const est = Core.hasStatus(u, 'shadowExpand');
      this.mode = 'busy';
      AudioMan.play('synth_cancel', 0.6);
      u.acted = true; u._noMoveThisTurn = true;
      this.floaterUnit(u, '影子扩张·跳过', '#8c98ac', { size: 16 });
      this.addLog(`💤 ${u.name} 保持结印维持影子扩张术，跳过本次行动（剩余 ${est ? (est.turns || 0) : 0} 回合）。`, '#9aa8b8');
      await this.sleep(220);
      this.selected = null; this.orig = null; this.origMirror = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }
    // 主动解除影缝之术（尖刺消散，同时解除与目标的影子连接）
    async releaseShadowStitch() {
      const u = this.selUnit();
      if (!u || !Core.isStitchCaster(u)) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      this.mode = 'busy';
      AudioMan.play('synth_cancel', 0.75);
      const sst = Core.hasStatus(u, 'shadowStitch');
      const tg = sst ? this.unit(sst.targetUid) : null;
      const rel = Core.releaseShadowStitch(this.state, u.uid, { cause: 'manual' });
      this.spawnFx({ id: 'fx_smoke', size: 130, yOff: 0, dur: 320, alpha: 0.6 }, this.cx(u.x), this.baseY(u.y) - 6, false);
      if (tg && tg.alive) {
        this.spawnFx({ proc: 'slam', color: '#a8b0c8', size: 120, dur: 320 }, this.cx(tg.x), this.baseY(tg.y) - 6, false);
        this.floaterUnit(tg, '影缝·解除', '#d8d8e8', { size: 18, dy: -10 });
      }
      this.floaterUnit(u, '结印·解', '#d8d8e8', { size: 18, dy: -10, delay: 90 });
      if (rel && rel.changed) this.addLog(`🖤 ${u.name} 主动解除「影缝之术」，${tg && tg.alive ? tg.name + ' 从尖刺禁锢中脱困，' : ''}影子模仿术的连接也随之断开。`, '#d8d8e8');
      u.acted = true; u._noMoveThisTurn = true;
      if (u.anim) u.anim = null;
      await this.sleep(320);
      this.selected = null; this.orig = null; this.origMirror = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }
    // 影缝之术维持中：跳过本次行动（保持结印与影缝，不消耗剩余回合）
    async skipShadowStitch() {
      const u = this.selUnit();
      if (!u || !Core.isStitchCaster(u)) return;
      if (this.cinema || this.dialogue || this.busy || this.mode === 'busy' || this.state.phase !== 'player') return;
      const sst = Core.hasStatus(u, 'shadowStitch');
      this.mode = 'busy';
      AudioMan.play('synth_cancel', 0.6);
      u.acted = true; u._noMoveThisTurn = true;
      this.floaterUnit(u, '影缝·跳过', '#d8d8e8', { size: 16 });
      this.addLog(`💤 ${u.name} 保持结印维持影缝之术，跳过本次行动（剩余 ${sst ? (sst.turns || 0) : 0} 回合）。`, '#d8d8e8');
      await this.sleep(220);
      this.selected = null; this.orig = null; this.origMirror = null; this.moveRange = null; this.targetTiles = null;
      this.activeSkillId = null; this.activeSkill = null; this.mode = 'idle';
      if (this.checkAndFinish()) this.finishBattle();
    }

    /* ---------- 奈良鹿丸：起爆符苦无（残留陷阱自动引爆） ---------- */
    async resolveKunaiTraps(mover) {
      const evs = Core.checkKunaiTraps(this.state, mover);
      if (!evs || !evs.length) return;
      for (const ev of evs) await this.playKunaiBlast(ev);
    }
    // 起爆符苦无爆炸特效：与豪火球之术同款（fx_fireball 火焰爆裂 + 震屏 + 火遁音效）
    kunaiBlastFx() {
      return { id: 'fx_fireball', size: 230, yOff: -4, impactMs: 60, shake: 7 };
    }
    async playKunaiBlast(ev) {
      const state = this.state;
      const trap = ev.trap;
      // 十字范围爆炸演出：豪火球同款爆炸特效
      const fxDef = this.kunaiBlastFx();
      const tcx = this.cx(trap.x), tcy = MAP_Y + trap.y * TILE + 28;
      AudioMan.play('synth_fire', 0.95);
      this.spawnFx(fxDef, tcx, tcy, false);
      this.addLog(`💥 起爆符苦无感应到敌人踏入十字范围，自动引爆！`, '#ffc070');
      await this.sleep(60);
      const owner = trap.ownerUid ? this.unit(trap.ownerUid) : null;
      for (const h of ev.hits || []) {
        const u = h.unit;
        if (!u) continue;
        const amt = h.amount != null ? h.amount : (h.total != null ? h.total : (h.dmg || 0));
        this.flushRageFx(u);
        const col = u.isDummy ? '#f0d090' : '#ffb060';
        this.floaterUnit(u, '起爆 -' + amt + (h.absorbed ? ' 盾-' + h.absorbed : ''), col, { size: 24, crit: true });
        this.addLog(`💥 ${u.name} 被起爆符苦无炸中，受到 ${amt} 点伤害${h.absorbed ? `（护盾吸收${h.absorbed}）` : ''}${h.died ? ' 倒下' : ''}`, '#ffc070');
        if (!u.isWall && !u.isDummy && trap.team === 'ally') {
          state.stats.damageDealt += amt;
          state.stats.byUnit[trap.ownerUid] = (state.stats.byUnit[trap.ownerUid] || 0) + amt;
        }
        if (h.link) {
          const lk = h.link;
          this.floaterUnit(lk.caster, `同调 -${lk.amount}`, '#c9a0ff', { size: 18, dy: 8, delay: 90 });
          this.addLog(`💗 ${u.name} 受到伤害，昏迷中的 ${lk.caster.name} 同步承受 ${lk.amount} 点伤害（心转身·同调）。`, '#c9a0ff');
          if (lk.died) this.onUnitDeath(lk.caster, null);
        }
        if (h.died) this.onUnitDeath(u, owner);
      }
      await this.sleep(340);
    }

    /* ------------------------------------------------ FX & floaters */
    floaterUnit(u, text, color, opts) {
      opts = opts || {};
      const tc = { cx: this.cx(u.x), cy: MAP_Y + u.y * TILE + 24 };
      this.floaters.push({
        x: tc.cx + (Math.random() * 16 - 8) + (opts.dx || 0), y: tc.cy + (opts.dy || 0),
        text, color: color || '#fff', size: opts.size || 22, t0: this.now() + (opts.delay || 0),
        dur: opts.dur || 1050, crit: !!opts.crit,
      });
    }
    floaterAt(cx, cy, text, color, opts) {
      opts = opts || {};
      this.floaters.push({ x: cx, y: cy + (opts.dy || 0), text, color: color || '#fff', size: opts.size || 22, t0: this.now() + (opts.delay || 0), dur: opts.dur || 1050, crit: !!opts.crit });
    }
    fxDuration(def) {
      if (!def) return 0;
      if (def.dur) return def.dur;
      if (def.id && ASSET_META[def.id]) {
        const m = ASSET_META[def.id];
        if (m.durTotal) return m.durTotal;
        if (m.n > 1) return Math.max(420, (m.n / Math.max(1, m.fps)) * 1000);
        return def.hold || 640;
      }
      return def.dur || 620;
    }
    spawnFx(def, cx, cy, flip) {
      if (!def) return;
      const delay = Math.max(0, def.delay || 0);
      this.fxList.push({ def, cx, cy, t0: this.now(), delay, dur: this.fxDuration(def), flip: !!flip });
      if (def.shake) this.screenShake(def.shake, 380);
    }
    // 把带 anchor 的原画布 GIF 特效按像素倍率对齐到指定世界坐标（anchor 落在 worldX / worldBaseY）
    spawnAnchoredFx(id, worldX, worldBaseY, pixelScale, opts) {
      const meta = ASSET_META[id];
      if (!meta) return null;
      const sc = pixelScale || 2.5;
      const ax = meta.anchor ? meta.anchor[0] : meta.w / 2;
      const ay = meta.anchor ? meta.anchor[1] : meta.h;
      const def = Object.assign({
        id: id, size: meta.w * sc,
        dx: (meta.w / 2 - ax) * sc,
        yOff: (meta.h / 2 - ay) * sc,
      }, opts || {});
      this.spawnFx(def, worldX, worldBaseY, false);
      return def;
    }
    tintCache = {};
    unitTintCache = {};
    getTintedFrame(id, frame, tint) {
      const key = id + '|' + frame + '|' + tint;
      if (this.tintCache[key]) return this.tintCache[key];
      const meta = ASSET_META[id], img = Assets.get('fx:' + id);
      if (!meta || !img) return null;
      const cv = document.createElement('canvas');
      cv.width = meta.w; cv.height = meta.h;
      const c = cv.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.drawImage(img, frame * meta.w, 0, meta.w, meta.h, 0, 0, meta.w, meta.h);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = Gfx.hexA(tint, 0.55);
      c.fillRect(0, 0, meta.w, meta.h);
      this.tintCache[key] = cv;
      return cv;
    }
    async playCutin(id, actor) {
      const info = CUTINS[id];
      if (!info) return;
      this.cutin = { id, info, t0: this.now(), dur: info.eye ? 1350 : 1450, skip: false, actorTeam: actor.team };
      AudioMan.play('synth_select', 0.35);
      while (true) {
        const age = this.now() - this.cutin.t0;
        if (this.cutin.skip || age >= this.cutin.dur) break;
        await new Promise(r => setTimeout(r, 40));
      }
      this.cutin = null;
    }

    cutinIdFor(actor, sk) {
      // 皮肤专属奥义图：先按技能 id（如黑装束写轮眼新增特写），再按基础 cutin id 映射
      const cm = actor && actor.skinCutins;
      if (cm && sk && sk.id && cm[sk.id]) return cm[sk.id];
      const base = sk && sk.cutin;
      return (base && cm && cm[base]) || base || null;
    }

    skillStrip(actor, sk) {
      let n = null;
      if (sk && sk.stripByKey && actor && sk.stripByKey[actor.key] && ASSET_META[sk.stripByKey[actor.key]]) n = sk.stripByKey[actor.key];
      else if (sk && sk.strip && ASSET_META[sk.strip]) n = sk.strip;
      if (!n) return null;
      const mapped = Core.skinStripOf(actor, n);
      return ASSET_META[mapped] ? mapped : n;
    }

    /* ------------------------------------------------ core skill execution */
    async performSkill(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const isCounter = !!opts.isCounter;
      let tx, ty;
      if (sk.type === 'summon') { tx = res.spawn.x; ty = res.spawn.y; }
      else if (sk.type === 'wall') { tx = res.wallAt.x; ty = res.wallAt.y; }
      else if (sk.type === 'aoe') { tx = res.center.x; ty = res.center.y; }
      else if (res.hits && res.hits.length) { tx = res.hits[0].unit.x; ty = res.hits[0].unit.y; }
      else if (res.center) { tx = res.center.x; ty = res.center.y; }
      else {
        // 防御：目标全部落空时不要访问 res.hits[0]，否则演出 Promise 抛错会让敌方回合永久卡住
        const spot = (res.tiles && res.tiles[0]) || { x: actor.x, y: actor.y };
        tx = spot.x; ty = spot.y;
        if (sk.type === 'attack') {
          this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」扑空了。`, C.muted);
          return;
        }
      }
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      const acx = this.cx(actor.x), acy = MAP_Y + actor.y * TILE + 28;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;

      // 佐助：奥义·千鸟（原地结印 → 奥义图 → 瞬移至敌人身前一段距离 → 千鸟终结.gif 融合演出奔袭命中；不播放额外特效）
      if (sk.special === 'chidoriRush' && !isCounter) {
        await this.performChidoriRush(actor, sk, res, opts);
        return;
      }
      // 体术连段：冲刺踢 → 瞬移到目标头顶 → 翻身踢（旧专属两段动作演出，保持原有演出与效果）
      if (sk.special === 'shishi' && !isCounter) {
        await this.performShishi(actor, sk, res, opts);
        return;
      }
      // 狮子连弹（第三章起）：新动作表 Skill 三行 → 上挑击飞浮空 / 上方追击 / 落地两连击（四段伤害，最后一击击落地面）
      if (sk.special === 'lionCombo' && !isCounter) {
        await this.performLionCombo(actor, sk, res, opts);
        return;
      }
      // 勘九郎：傀儡术·黑蚁（奥义特写 → 黑蚁在敌人处升起并将其包裹禁锢 3 回合）
      if (sk.special === 'kuroari' && !isCounter) {
        await this.performKuroari(actor, sk, res, opts);
        return;
      }
      // 手鞠：奥义·风遁·大镰鼬（挥扇动作全部播完 → 目标位置生成大龙卷风 → 立刻爆炸散开 + 留下风系力场）
      if (sk.special === 'temariUlt' && !isCounter) {
        await this.performTemariUlt(actor, sk, res, opts);
        return;
      }
      // 手鞠：风遁·气流乱舞（直线移动 → 碰到敌人/终点散开范围伤害）
      if (sk.special === 'tornado' && !isCounter) {
        await this.performTornado(actor, sk, res, opts);
        return;
      }
      // 手鞠：风遁·疾风（周围敌人击退 + 队友与自己敏捷）
      if (sk.special === 'fanGust' && !isCounter) {
        await this.performFanGust(actor, sk, res, opts);
        return;
      }
      // 乌鸦：奥义·鸦羽乱舞（跃向相邻敌人多段旋转攻击）
      if (sk.special === 'karasuUlt' && !isCounter) {
        await this.performKarasuUlt(actor, sk, res, opts);
        return;
      }
      // 李洛克：八门遁甲·开（逐门递增自伤与增伤，无冷却且不结束当前行动）
      if (sk.special === 'eightGates' && !isCounter) {
        await this.performEightGates(actor, sk, res, opts);
        return;
      }
      // 李洛克：木叶旋风（瞬移到敌人格踢击并击退，自己留在目标原格）
      if (sk.special === 'leeWhirlwind' && !isCounter) {
        await this.performLeeWhirlwind(actor, sk, res, opts);
        return;
      }
      // 李洛克：动力前奏曲（瞬移到敌人面前两段飞踢）
      if (sk.special === 'leeShippu' && !isCounter) {
        await this.performLeeShippu(actor, sk, res, opts);
        return;
      }
      // 李洛克：奥义·表莲华（瞬移→上踢浮空→绷带包裹→坠落→落地重击）
      if (sk.special === 'leeTable' && !isCounter) {
        await this.performLeeTable(actor, sk, res, opts);
        return;
      }
      // 李洛克：奥义·里莲华（杜门形态：瞬移→上踢→连续瞬移连击→绷带拉近终结）
      if (sk.special === 'leeRin' && !isCounter) {
        await this.performLeeRin(actor, sk, res, opts);
        return;
      }
      // 山中井野：忍法·供花送葬（抛出花束直线飞行 → 碰敌/到尽头爆炸，复用豪火球特效）
      if (sk.special === 'flowerStorm' && !isCounter) {
        await this.performInoFlower(actor, sk, res, opts);
        return;
      }
      // 山中井野：奥义·心转身之术（奥义特写 → 结印 → 紫色灵魂飞出 → 命中后控制敌人 4 回合、井野昏迷）
      if (sk.special === 'heartControl' && !isCounter) {
        await this.performInoUlt(actor, sk, res, opts);
        return;
      }
      // 秋道丁次：倍化之术（原地膨胀成巨躯 → 一圈烟尘与击退 → 维持巨大化 3 回合）
      if (sk.special === 'chojiGiant' && !isCounter) {
        await this.performChojiGiant(actor, sk, res, opts);
        return;
      }
      // 秋道丁次：部分倍化之术·推手（巨大化手掌向前推出 2×3 范围并击退）
      if (sk.special === 'giantPalm' && !isCounter) {
        await this.performChojiPalm(actor, sk, res, opts);
        return;
      }
      // 秋道丁次：三色药丸（吃下药丸 → 脚下红色掌仙术特效 → 回血 + 攻击提升 3 回合）
      if (sk.special === 'chojiPill' && !isCounter) {
        await this.performChojiPill(actor, sk, res, opts);
        return;
      }
      // 秋道丁次：奥义·肉弹战车（奥义特写 → 原地膨胀旋转扬尘 → 沿路径高速冲撞 → 终点/撞停后缩小恢复）
      if (sk.special === 'chojiTank' && !isCounter) {
        await this.performChojiTank(actor, sk, res, opts);
        return;
      }
      // 我爱罗：砂缚柩（结印 → 目标被沙子包裹禁锢，第三回合升空碾碎）
      if (sk.special === 'sandCoffin' && !isCounter) {
        await this.performSandCoffin(actor, sk, res, opts);
        return;
      }
      // 我爱罗：砂之手里剑（结印 → 3 枚砂手里剑依次命中，多段伤害）
      if (sk.special === 'gaaraShuriken' && !isCounter) {
        await this.performGaaraShuriken(actor, sk, res, opts);
        return;
      }
      // 我爱罗：守鹤之盾（结印 → 指定位置升起占据上下两格的守鹤之盾）
      if (sk.special === 'shukakuShield' && !isCounter) {
        await this.performShukakuShield(actor, sk, res, opts);
        return;
      }
      // 我爱罗：奥义·沙暴送葬（奥义特写 → 结印 → 沙暴送葬特效 + 沙地残留 + 掩埋敌人）
      if (sk.special === 'sandBurial' && !isCounter) {
        await this.performSandBurial(actor, sk, res, opts);
        return;
      }
      // 鸣人连弹：结印 → 影分身将敌人踢上高空 → 本体瞬移上方追击（专属两段演出）
      if (sk.special === 'narutoCombo' && !isCounter) {
        await this.performNarutoCombo(actor, sk, res, opts);
        return;
      }
      // 水牢术：移动到敌人正前方一格 → 水球困住目标 3 回合（专属演出）
      if (sk.type === 'prison' && !isCounter) {
        await this.performPrison(actor, sk, res, opts);
        return;
      }
      // 万蛇罗之阵：趴下吐出群蛇 → 保持最后一帧 → 扇形特效与伤害（专属演出）
      if (sk.special === 'fan' && !isCounter) {
        await this.performFan(actor, sk, res, opts);
        return;
      }
      // 通灵术·万蛇：奥义特写 → 忍术动作 → 烟雾中召唤万蛇撕咬 → 烟雾消散（专属演出）
      if (sk.special === 'manda_bite' && !isCounter) {
        await this.performManda(actor, sk, res, opts);
        return;
      }
      // 日向宁次：回天（自身周围一圈旋风斩）
      if (sk.special === 'kaiten' && !isCounter) {
        await this.performKaiten(actor, sk, res, opts);
        return;
      }
      // 日向宁次：奥义·八卦六十四掌（太极八卦阵 → 瞬移到敌人身前 → 连续攻击）
      if (sk.special === 'neji64' && !isCounter) {
        await this.performNeji64(actor, sk, res, opts);
        return;
      }
      // 奈良鹿丸：手里剑（三枚手里剑三段伤害）/ 起爆符苦无 / 影子模仿术 / 影子扩张术 / 奥义·影缝之术
      if (sk.special === 'shikamaruShuriken' && !isCounter) { await this.performShikamaruShuriken(actor, sk, res, opts); return; }
      if (sk.special === 'shikamaruKunai' && !isCounter) { await this.performShikamaruKunai(actor, sk, res, opts); return; }
      if (sk.special === 'shadowImitate' && !isCounter) { await this.performShikamaruShadow(actor, sk, res, opts); return; }
      if (sk.special === 'shadowExpand' && !isCounter) { await this.performShikamaruExpand(actor, sk, res, opts); return; }
      if (sk.special === 'shadowStitch' && !isCounter) { await this.performShikamaruStitch(actor, sk, res, opts); return; }
      // 犬冢牙：忍法·通牙 / 牙通牙（旋转突进贯穿，双人同时 + 奥义特写）
      if (sk.special === 'kibaTonga' && !isCounter) { await this.performKibaTonga(actor, sk, res, opts); return; }
      // 犬冢牙：烟雾弹（投掷 → 像素烟雾爆炸 → 菱形烟雾场持续 3 回合）
      if (sk.special === 'kibaSmoke' && !isCounter) { await this.performKibaSmoke(actor, sk, res, opts); return; }
      // 犬冢牙：忍法·四脚之术（脚下蓝色掌仙术特效 + 移速提升）
      if (sk.special === 'kibaForm' && !isCounter) { await this.performKibaForm(actor, sk, res, opts); return; }
      // 油女志乃：秘术·虫分身 / 秘术·唤虫 / 秘术·虫噬 / 奥义·秘术·虫龙卷
      if (sk.special === 'shinoBite' && !isCounter) { await this.performShinoBite(actor, sk, res, opts); return; }
      if (sk.special === 'shinoClone' && !isCounter) { await this.performShinoClone(actor, sk, res, opts); return; }
      if (sk.special === 'shinoBugs' && !isCounter) { await this.performShinoBugs(actor, sk, res, opts); return; }
      if (sk.special === 'shinoBugbite' && !isCounter) { await this.performShinoBugbite(actor, sk, res, opts); return; }
      if (sk.special === 'shinoUlt' && !isCounter) { await this.performShinoUlt(actor, sk, res, opts); return; }
      // 日向宁次：白眼状态下普通攻击追加连击（掌击 → 连击动作）
      if (sk.comboWith && res.combo && !isCounter) {
        await this.performNejiCombo(actor, sk, res, opts);
        return;
      }

      const cutId = this.cutinIdFor(actor, sk);
      if (cutId && !isCounter && !opts.noCutin) {
        await this.playCutin(cutId, actor);
      }
      // actor animation strip: dedicated per-action strip first, then per-unit attack/cast fallback
      let animName = this.skillStrip(actor, sk) || (sk.anim === 'cast' ? (actor.sprite.cast || actor.sprite.idle) : (actor.sprite.attack || actor.sprite.idle));
      if (!ASSET_META[animName]) animName = actor.sprite.idle;
      actor.hurt = null;
      if (ASSET_META[animName]) actor.anim = { name: animName, t0: this.now(), loop: false };
      // lunge for melee attacks
      if (!sk.noLunge && (sk.type === 'attack' || sk.type === 'aoe') && sk.anim === 'attack') {
        const dx = tcx - acx, dy = tcy - acy;
        const d = Math.hypot(dx, dy) || 1;
        const reach = Math.min(42, Math.max(18, d * 0.35));
        this.lunges[actor.uid] = { dx: dx / d * reach, dy: dy / d * reach * 0.5, t0: this.now(), dur: 360 };
      }
      AudioMan.play(sk.sound || 'synth_click', isCounter ? 0.7 : 1);
      // caster / self effects
      if (sk.fxCaster) this.spawnFx(sk.fxCaster, acx, acy);
      if (sk.fxSelf) this.spawnFx(sk.fxSelf, acx, acy);

      // timing before impact
      let pre = 180;
      if (sk.type === 'attack' && sk.shot) {
        const ranged = sk.shot.onlyRanged ? (Math.abs(tx - actor.x) + Math.abs(ty - actor.y) > 1) : true;
        if (ranged) {
          this.shots.push({ proc: sk.shot.proc, from: { x: acx, y: acy - 8 + (sk.shot.fromYOff || 0) }, to: { x: tcx, y: tcy - 6 + (sk.shot.yOff || 0) }, t0: this.now(), dur: 250 });
          AudioMan.play(sk.shot.proc === 'senbon' ? 'synth_kunai' : 'synth_kunai', 0.5);
          await this.sleep(250);
          pre = 20;
        } else pre = 130;
      } else if ((sk.type === 'attack' || sk.type === 'aoe') && sk.anim === 'attack') {
        pre = 130;
      } else {
        pre = 190;
      }
      await this.sleep(pre);

      // impact FX (mirror directional effects when the target is to the left of the caster)
      const flipLeft = sk.type === 'wall' ? false : tx < actor.x;
      let fxDef = sk.fx;
      if (fxDef) {
        if (isCounter && fxDef.size) fxDef = Object.assign({}, fxDef, { size: Math.round(fxDef.size * 0.75) });
        // faces:'left' 的素材（如草薙剑特效，剑尖默认朝左）在目标位于右侧时镜像，使其指向敌人
        const fxFlip = fxDef.faces === 'left' ? !flipLeft : flipLeft;
        this.spawnFx(fxDef, tcx, tcy, fxFlip);
      }
      if (sk.fx2) {
        const f2 = Object.assign({}, sk.fx2);
        if (isCounter) f2.size = Math.round((f2.size || 200) * 0.7);
        this.spawnFx(f2, tcx, tcy, flipLeft);
      }
      let impactDelay = 160;
      if (sk.fx && fxDef) {
        if (fxDef.impactMs != null) impactDelay = fxDef.impactMs;
        else if (fxDef.impact != null) impactDelay = this.fxDuration(fxDef) * fxDef.impact;
        else impactDelay = Math.min(330, Math.max(120, this.fxDuration(fxDef) * 0.32));
      }
      await this.sleep(impactDelay);

      // 犬冢牙「兽爪连击」：动作条 kiba_combo 正常播放（上方已设 actor.anim），伤害按三段出爪帧分三次结算
      let hitInfo;
      const segCount = (sk === SKILLS.kiba_basic) ? Core.hitPowers(res.hits[0]).length : 0;
      const segTarget = res.hits[0] && res.hits[0].unit;
      if (segCount > 1 && segTarget && segTarget.alive) {
        // 三段出伤时刻：按动作条总时长比例对齐三处出爪帧（帧2≈19%、帧6≈45%、帧11≈80%）
        const stripMeta = ASSET_META[animName];
        const totalMs = stripMeta ? this.stripDuration(stripMeta) * 1000 : 1060;
        const marks = [0.19, 0.45, 0.80].map(r => totalMs * r);
        const clawTxt = ['一爪!', '二爪!', '三爪!'];
        let elapsed = 0, evaded = false;
        for (let k = 0; k < segCount; k++) {
          await this.sleep(Math.max(0, marks[k] - elapsed));
          elapsed = marks[k];
          if (!segTarget.alive) break;
          const big = k === segCount - 1;
          this.spawnFx({ proc: 'slash', color: big ? '#fff0c0' : '#f2dcae', size: big ? 165 : 120, dur: big ? 240 : 180 },
            tcx + (Math.random() * 10 - 5), tcy, null);
          this.floaterUnit(segTarget, clawTxt[k], big ? '#ffe08a' : '#e0c090', { size: big ? 24 : 17, dy: -10, dur: 620 });
          this.screenShake(big ? 7 : 4, big ? 240 : 150);
          AudioMan.play(big ? 'synth_crit' : 'synth_slash', big ? 0.6 : 0.5);
          const hi = this.applySkillEffects(actor, sk, res, { isCounter, tx, ty, tick: k });
          if (hi && hi.primaryEvaded) evaded = true;
        }
        hitInfo = { primaryEvaded: evaded };
        // 等动作条播完，随后通用分支的协同追击/反击才继续
        await this.sleep(Math.max(0, totalMs - elapsed));
      } else {
        hitInfo = this.applySkillEffects(actor, sk, res, { isCounter, tx, ty });
      }

      // tail wait
      const tail = sk.fx ? Math.min(520, Math.max(200, this.fxDuration(fxDef) - impactDelay + 60)) : 260;
      await this.sleep(tail);

      // cooldown bookkeeping (cd+1 because endUnitTurn decrements at the end of this turn)
      if (sk.cd && !isCounter) actor.cooldowns[sk.id] = sk.cd + 1;

      // 鸣人 & 影分身协同普攻：敌人同时在两者普攻范围内时，另一方立即追击（60% 威力，不耗行动、不触发反击）
      if (!isCounter && !opts.isPursuit && !state.over && sk.type === 'attack' && sk === SKILLS[actor.basic] && !hitInfo.primaryEvaded) {
        const prim = res.hits[0] && res.hits[0].unit;
        if (prim && prim.alive && !prim.isWall) {
          const purs = Core.buildNarutoPursuit(state, actor, prim);
          if (purs) {
            await this.sleep(180);
            this.floaterUnit(purs.partner, '追击！', '#ffe08a', { size: 22, dy: -12 });
            this.addLog(`${purs.partner.name} 与 ${actor.name} 合力追击 ${prim.name}！`, '#ffe2a8');
            AudioMan.play('synth_slash', 0.7);
            await this.performSkill(purs.partner, purs.basic, purs.res, { isPursuit: true, noCounter: true });
          } else if (Core.isKibaUnit(actor) || Core.isKibaCloneUnit(actor)) {
            // 犬冢牙与兽人分身夹击：任一方普攻，另一方追击连击
            const kp = Core.kibaPursuit(state, actor, prim);
            if (kp) {
              await this.sleep(180);
              this.floaterUnit(kp.partner, '追击！', '#ffe08a', { size: 22, dy: -12 });
              this.addLog(`${kp.partner.name} 与 ${actor.name} 合力连击 ${prim.name}！`, '#ffe2a8');
              AudioMan.play('synth_slash', 0.75);
              await this.performSkill(kp.partner, kp.basic, kp.res, { isPursuit: true, noCounter: true });
            }
          }
        }
      }

      // counterattack
      if (!isCounter && sk.type === 'attack' && !opts.noCounter && !state.over) {
        const prim = res.hits[0].unit;
        if (prim && prim.alive && !prim.isWall && !prim.isDummy && prim.team !== actor.team && !hitInfo.primaryEvaded && !Core.hasStatus(prim, 'stun') && !Core.hasStatus(prim, 'waterPrison') && !this.shadowLocksAction(prim)) {
          const cRange = 1 + (Core.hasStatus(prim, 'counterUp') ? 1 : 0);
          if (Core.dist(prim, actor) <= cRange) {
            await this.sleep(240);
            await this.performCounter(prim, actor);
          }
        }
      }
    }

    /* ================================================================
     * 奈良鹿丸「影子秘术」演出
     * ================================================================ */
    /* 普通攻击·手里剑：丢出三枚手里剑，依次命中直线 3 格内的敌人，每枚各结算一段（合计 105%） */
    async performShikamaruShuriken(actor, sk, res, opts) {
      opts = opts || {};
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.attack || actor.sprite.idle);
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(360, this.stripDuration(meta) * 1000) : 480;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_shuriken', 0.95);
      const acx = this.cx(actor.x), acy = this.baseY(actor.y) - 34;
      const tcx = this.cx(tx), tcy = this.baseY(ty) - 24;
      const powers = Core.hitPowers(res.hits[0]);
      const n = Math.max(1, powers.length);
      await this.sleep(Math.min(200, Math.round(dur * 0.4)));
      let evaded = false;
      for (let k = 0; k < n; k++) {
        if (!t.alive) break;
        const offY = (k - (n - 1) / 2) * 9;
        this.shots.push({ proc: 'shuriken', from: { x: acx, y: acy + offY }, to: { x: tcx + (k - 1) * 6, y: tcy + offY }, t0: this.now(), dur: 150 });
        AudioMan.play('synth_shuriken', 0.6);
        await this.sleep(95);
        this.spawnFx({ proc: 'slash', color: '#dfe8e0', size: 96, dur: 240 }, tcx + (k - 1) * 9, tcy + (k - 1) * 6, false);
        const info = this.applySkillEffects(actor, sk, res, { tick: k, tx, ty });
        if (info && info.primaryEvaded) evaded = true;
        await this.sleep(120);
      }
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      // 反击：目标存活、可行动且近身时反击
      if (!evaded && t && t.alive && !t.isWall && !t.isDummy && t.team !== actor.team && !Core.hasStatus(t, 'stun') && !Core.hasStatus(t, 'waterPrison')
        && !Core.isShadowBound(t) && !Core.isStitchTarget(t) && !Core.shadowExpandHolding(this.state, t)) {
        const cRange = 1 + (Core.hasStatus(t, 'counterUp') ? 1 : 0);
        if (Core.dist(t, actor) <= cRange) {
          await this.sleep(200);
          await this.performCounter(t, actor);
        }
      }
    }

    /* 一技能·起爆符苦无：复用普攻动作掷出苦无（素材 fx_shikamaru_kunai）→ 十字范围内有敌人立刻爆炸，否则留在原地成为陷阱 */
    async performShikamaruKunai(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const tx = res.center.x, ty = res.center.y;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.attack || actor.sprite.idle);
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(360, this.stripDuration(meta) * 1000) : 520;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_kunai', 0.9);
      const acx = this.cx(actor.x), acy = this.baseY(actor.y) - 34;
      const tcx = this.cx(tx), tcy = this.baseY(ty) - 6;
      const flyDur = 300;
      await this.sleep(150);
      this.shots.push({ proc: 'shikamaru_kunai', from: { x: acx, y: acy }, to: { x: tcx, y: tcy }, t0: this.now(), dur: flyDur });
      await this.sleep(flyDur);
      if (res.blastNow) {
        // 落点十字范围内有敌人：直接引爆（豪火球同款爆炸特效）
        const fxDef = this.kunaiBlastFx();
        AudioMan.play('synth_fire', 0.95);
        this.spawnFx(fxDef, this.cx(tx), MAP_Y + ty * TILE + 28, false);
        await this.sleep(fxDef.impactMs != null ? fxDef.impactMs : 60);
        this.applySkillEffects(actor, sk, res, { tx, ty });
        await this.sleep(360);
      } else {
        // 没有敌人：苦无留在格子上成为陷阱
        Core.spawnKunaiTrap(state, actor, sk, tx, ty);
        this.spawnFx({ proc: 'slam', color: '#d8c8a0', size: 74, dur: 220 }, tcx, tcy + 6, false);
        this.floaterAt(tcx, tcy - 54, '苦无·待机', '#f0d8a0', { size: 18, dur: 1100 });
        AudioMan.play('synth_kunai', 0.7);
        this.addLog(`🗡 ${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ 苦无落在（${tx + 1},${ty + 1}），十字范围内没有敌人，起爆符苦无留在原地：敌人踏入其上下左右 1 格范围将自动引爆！`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        await this.sleep(230);
      }
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd && actor.cooldowns) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 二技能·影子模仿术（触发奥义特写）：结印 → 脚下生成黑色椭圆影子 → 影子伸出触须沿指定方向延伸 3 格 →
       命中敌人则在敌人脚下生成黑色椭圆并将两人影子相连（状态由 applySkillEffects 施加） */
    async performShikamaruShadow(actor, sk, res, opts) {
      opts = opts || {};
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);
      const state = this.state;
      const path = res.path || [];
      const hit = res.stopHit || null;
      const dir = res.dir || { x: 1, y: 0 };
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(620, this.stripDuration(meta) * 1000) : 760;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false, hold: true };
      AudioMan.play(sk.sound || 'synth_genjutsu', 0.95);
      const t0 = this.now();
      const extendDur = Math.max(320, path.length * 120);
      this.shadowCast = { kind: 'bind', casterUid: actor.uid, path: path.slice(), hit, dir, t0, extendDur };
      // 结印：脚下浮出黑色椭圆；影子触须沿路径伸出
      await this.sleep(Math.max(300, Math.round(dur * 0.5)));
      this.spawnFx({ proc: 'mist', color: '#3a4250', size: 120, dur: 360, alpha: 0.6 }, this.cx(actor.x), this.baseY(actor.y) - 4, false);
      AudioMan.play('sfx_water', 0.3);
      await this.sleep(Math.max(120, extendDur - 120));
      if (hit && hit.alive) {
        // 命中：敌人脚下生成黑色椭圆，影子相连
        const tcx = this.cx(hit.x), tby = this.baseY(hit.y) - 3;
        this.spawnFx({ proc: 'slam', color: '#9aa8b8', size: 122, dur: 320 }, tcx, tby, false);
        this.screenShake(3, 180);
        AudioMan.play('synth_debuff', 0.6);
        await this.sleep(140);
      } else {
        await this.sleep(120);
      }
      this.applySkillEffects(actor, sk, res, { tx: res.center.x, ty: res.center.y });
      await this.sleep(260);
      this.shadowCast = null;
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd && actor.cooldowns) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 三技能·影子扩张术：结印 → 影子从脚下向四周菱形（半径 2 格，13 格）扩张并渐变成黑色 → 范围内敌人被禁锢，鹿丸保持结印不可行动 */
    async performShikamaruExpand(actor, sk, res, opts) {
      opts = opts || {};
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(620, this.stripDuration(meta) * 1000) : 760;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_genjutsu', 0.95);
      const t0 = this.now();
      this.shadowCast = { kind: 'expand', casterUid: actor.uid, cells: (res.tiles || []).slice(), cx: actor.x, cy: actor.y, radius: sk.radius || 2, t0, dur: 780 };
      await this.sleep(260);
      this.spawnFx({ proc: 'slam', color: '#6a7688', size: 150, dur: 440 }, this.cx(actor.x), this.baseY(actor.y) - 2, false);
      AudioMan.play('sfx_water', 0.35);
      await this.sleep(520);
      for (const h of res.hits || []) {
        if (h.unit && h.unit.alive) {
          this.floaterUnit(h.unit, '影子禁锢!', '#c8d0da', { size: 18, dy: -10, delay: 40 });
          this.spawnFx({ proc: 'slam', color: '#7a8a9c', size: 110, dur: 300 }, this.cx(h.unit.x), this.baseY(h.unit.y) - 2, false);
        }
      }
      this.screenShake(4, 220);
      this.applySkillEffects(actor, sk, res, { tx: actor.x, ty: actor.y });
      await this.sleep(220);
      this.shadowCast = null;
      if (actor.anim && actor.anim.name === strip) actor.anim = null; // 之后由 drawUnit 定格 cast 最后一帧（保持结印）
      if (sk.cd && actor.cooldowns) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 奥义·影缝之术（触发奥义特写）：结印 → 从被连接目标脚下的影子中刺出数根黑色尖刺贯穿敌人 → 禁锢 3 回合、每回合扣血，鹿丸保持结印不可行动 */
    async performShikamaruStitch(actor, sk, res, opts) {
      opts = opts || {};
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);
      const tg = res.stitchTarget;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(620, this.stripDuration(meta) * 1000) : 760;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false, hold: true };
      AudioMan.play(sk.sound || 'sfx_slam', 1);
      await this.sleep(Math.max(300, Math.round(dur * 0.48)));
      if (tg && tg.alive) {
        const tcx = this.cx(tg.x), tby = this.baseY(tg.y);
        this.spawnFx({ proc: 'slam', color: '#c8c8e0', size: 165, dur: 420 }, tcx, tby - 12, false);
        this.spawnFx({ id: 'fx_slam', size: 150, yOff: 0, tint: '#b8c0d8' }, tcx, tby - 22, false);
        this.screenShake(8, 280);
        AudioMan.play('sfx_slam', 0.9);
      }
      await this.sleep(240);
      this.applySkillEffects(actor, sk, res, { tx: res.center.x, ty: res.center.y });
      await this.sleep(280);
      if (actor.anim && actor.anim.name === strip) actor.anim = null; // 之后定格结印最后一帧
      if (sk.cd && actor.cooldowns) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 体术连击（原狮子连弹）：第 1 段瞬身到敌人身前踢飞（击退 1 格），第 2 段瞬移到敌人上方追击踢落；两段独立伤害判定 */
    /* 佐助·奥义「千鸟」（2026-12-22 融合素材版）：
       原地结印（sasuke_seal ← 结印.gif）→ 奥义图 cutin_chidori → 瞬移至敌人身前一段距离（烟雾）
       → 千鸟终结.gif（sasuke_chidori_finish，已抠绿幕，人物与特效一体）从约 2.6 格外奔袭到敌人身前命中。
       结印末帧定格（hold:true）直到奥义图结束再切入千鸟终结；不再额外播放 fx_chidori_ult；
       冲刺/收势全部由融合动作条完成，伤害在闪电爆裂帧（约 190ms）结算；anchor y=78 使脚底贴合格子基线。 */
    async performChidoriRush(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const acx = this.cx(actor.x), aBase = this.baseY(actor.y);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const facing = actor.facing || 1;
      actor.hurt = null;
      let evaded = false;

      // ---- 1) 佐助原地结印/蓄力（放大保持原位；最后一帧定格直到奥义特写结束） ----
      // 皮肤可替换该段：黑装束为 64 帧「千鸟蓄力[黑装束]」雷球凝聚动画（1920ms），原色为 6 帧结印（400ms）
      const sealName = Core.skinStripOf(actor, 'sasuke_seal');
      const sealMeta = ASSET_META[sealName] || ASSET_META['sasuke_seal'] || { n: 6, fps: 15 };
      const sealDur = Math.max(280, this.stripDuration(sealMeta) * 1000);
      actor.anim = { name: sealName, t0: this.now(), loop: false, hold: true };
      AudioMan.play('synth_genjutsu', 0.75);
      const cutId = this.cutinIdFor(actor, sk);
      const hasCut = !!(cutId && !opts.noCutin);
      if (sealDur > 900) {
        // 长蓄力动画（黑装束 64 帧雷球凝聚）：与奥义特写【同步开始】播放，
        // 特写结束立刻转入下一段千鸟终结（不等蓄力动画播完）；蓄力期间补一声电流蓄能音
        setTimeout(() => { try { AudioMan.play('synth_lightning', 0.5); } catch (e) {} }, Math.round(sealDur * 0.45));
        if (hasCut) await this.playCutin(cutId, actor);
        else await this.sleep(sealDur);
        // 蓄力末帧由 hold:true 保持，下一段会直接替换 actor.anim 为终结动作条（不切回待机）
      } else {
        // 原色 6 帧结印：先播完结印并定格最后一帧，再衔接奥义图
        await this.sleep(sealDur);
        if (hasCut) await this.playCutin(cutId, actor);
      }

      // ---- 2) 奥义图演出（原色已在上方结印后播放；黑装束与蓄力同步播放） ----

      // ---- 3) 瞬移至敌人身前一段距离 → 千鸟终结.gif 奔袭并攻击 ----
      // 皮肤可替换该段：黑装束为「千鸟终结[黑装束]」（212×121，anchor=[115,84]），原色为 205×115 anchor=[110,78]
      // anchor 语义：x 对齐敌人格中心冲击点，y 为佐助脚底基线（降低高度使脚落在格子上）
      const finishName = Core.skinStripOf(actor, 'sasuke_chidori_finish');
      const finishMeta = ASSET_META[finishName] || ASSET_META['sasuke_chidori_finish'] || { n: 29, fps: 33.33, anchor: [110, 78] };
      const finishDur = Math.max(420, this.stripDuration(finishMeta) * 1000);
      const sc = actor.scale || 2;
      const tcx = this.cx(tx), tBase = this.baseY(ty);
      const dir = tx !== actor.x ? Math.sign(tx - actor.x) : facing;
      // 落点烟雾：GIF 第 0 帧躯干相对冲击点 anchor 的偏移恒为 (-82,-5)（原色 28-110 / 73-78；
      // 黑装束整体平移 (+5,+6) 后 33-115 / 79-84 相同），约为敌人身前 2.6 格
      const spawnX = tcx - 82 * sc * dir;
      const spawnY = tBase - 5 * sc;
      this.spawnFx({ id: 'fx_smoke', size: 72, dur: 220, alpha: 0.85 }, acx, aBase - 24, false);
      this.spawnFx({ id: 'fx_smoke', size: 76, dur: 240, alpha: 0.85 }, spawnX, spawnY, false);
      // 把融合动作条的冲击点（anchor）对齐到敌人格中心；整段冲刺位移由 GIF 自身完成
      this.poses[actor.uid] = { cx: tcx, baseY: tBase, groundCx: tcx, groundBaseY: tBase, facing: dir };
      actor.anim = { name: finishName, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_lightning', 1);
      // 第 7 帧（约 180ms）为闪电爆裂命中瞬间
      const impactMs = 190;
      await this.sleep(impactMs);
      this.screenShake(12, 420);
      AudioMan.play('synth_hit', 0.95);
      const hi = this.applySkillEffects(actor, sk, res, { tx, ty });
      if (hi && hi.primaryEvaded) evaded = true;
      // 收势（GIF 共 870ms）
      await this.sleep(Math.max(80, finishDur - impactMs + 60));
      delete this.poses[actor.uid];
      actor.anim = null;
      this.spawnFx({ id: 'fx_smoke', size: 64, dur: 200, alpha: 0.7 }, acx, aBase - 24, false);

      // cooldown bookkeeping + counterattack（沿用普通近身技能规则；角色实际站位不变）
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

    /* 佐助·狮子连弹（第三章起一技能，新动作表 Skill 三行动作）：
       ① 瞬移至敌人身前，向上击飞（sasuke_lion1）造成第 1 段伤害并让目标浮空；
       ② 瞬移至敌人上方，追击（sasuke_lion2）造成第 2 段伤害；
       ③ 留在敌人上方（第二段结束位置不位移），两连击（sasuke_lion3）造成第 3、4 段伤害，最后一击把目标击落地面；演完再回原格。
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
      const s1 = Core.skinStripOf(actor, 'sasuke_lion1');
      const m1 = ASSET_META[s1] || { durs: [70, 50, 90, 70, 70, 110, 80] };
      const d1 = Math.max(360, this.stripDuration(m1) * 1000);
      this.spawnFx({ id: 'fx_smoke', size: 72, dur: 220, alpha: 0.85 }, acx, aBase - 24, false);
      this.poses[actor.uid] = { cx: frontCx, baseY: frontBase, groundCx: frontCx, groundBaseY: frontBase, facing: face1 };
      this.spawnFx({ id: 'fx_smoke', size: 76, dur: 240, alpha: 0.85 }, frontCx, frontBase - 24, false);
      actor.anim = { name: s1, t0: this.now(), loop: false, hold: true };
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
      const s2 = Core.skinStripOf(actor, 'sasuke_lion2');
      const m2 = ASSET_META[s2] || { durs: [60, 80, 90, 80, 100] };
      const d2 = Math.max(320, this.stripDuration(m2) * 1000);
      this.spawnFx({ id: 'fx_smoke', size: 62, dur: 200, alpha: 0.8 }, frontCx, frontBase - 40, false);
      this.spawnFx({ id: 'fx_smoke', size: 64, dur: 210, alpha: 0.8 }, aboveCx, aboveBase - 30, false);
      this.poses[actor.uid] = { cx: aboveCx, baseY: aboveBase, groundCx: frontCx, groundBaseY: frontBase, facing: face1, top: true };
      actor.anim = { name: s2, t0: this.now(), loop: false, hold: true };
      await this.sleep(175); // 第 3 帧蓝色弧斩命中
      this.screenShake(5, 200);
      AudioMan.play('synth_hit', 0.9);
      const h2 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 1 });
      if (h2 && h2.primaryEvaded) evaded = true;
      if (d2 > 175) await this.sleep(d2 - 175);

      // ---- ③ 留在第二段结束的位置（敌人上方）继续两连击（sasuke_lion3，命中第 3、4 段；最后一击击落地面） ----
      // 注意：第三段攻击期间不位移、不重置 pose，沿用第二段结束时的空中位置；第三段结束后才清 pose 回原地
      const s3 = Core.skinStripOf(actor, 'sasuke_lion3');
      const m3 = ASSET_META[s3] || { durs: [60, 100, 80, 70, 80, 70, 90, 90, 90, 140] };
      const d3 = Math.max(420, this.stripDuration(m3) * 1000);
      actor.anim = { name: s3, t0: this.now(), loop: false, hold: true };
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

    async performShishi(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      let tx = t.x, ty = t.y;
      const acx = this.cx(actor.x), acy = MAP_Y + actor.y * TILE + 28;
      const aBase = this.baseY(actor.y);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const facing = actor.facing;
      actor.hurt = null;
      AudioMan.play(sk.sound || 'synth_slash', 1);
      let evadedAny = false;

      // ---- 第 1 段：瞬身到敌人身前，踢飞敌人（起点与落点各一团烟雾）
      const front = this.frontTileOf(actor, t) || { x: actor.x, y: actor.y };
      const frontCx = this.cx(front.x), frontBase = this.baseY(front.y);
      const face1 = tx > front.x ? 1 : (tx < front.x ? -1 : facing);
      const dashMeta = ASSET_META['sasuke_dash_kick'];
      const dashDur = dashMeta ? Math.max(280, this.stripDuration(dashMeta) * 1000) : 420;
      const impact1 = Math.min(190, Math.max(110, dashDur * 0.42));
      this.spawnFx({ id: 'fx_smoke', size: 72, dur: 240, alpha: 0.85 }, acx, aBase - 24, false);
      this.poses[actor.uid] = { cx: frontCx, baseY: frontBase, groundCx: frontCx, groundBaseY: frontBase, facing: face1 };
      this.spawnFx({ id: 'fx_smoke', size: 76, dur: 240, alpha: 0.85 }, frontCx, frontBase - 24, false);
      actor.anim = { name: 'sasuke_dash_kick', t0: this.now(), loop: false };
      await this.sleep(impact1);
      res.knockFrom = front; // 第 1 段从瞬移落点方向把目标踢飞
      const fx1 = sk.fx ? Object.assign({}, sk.fx, { size: Math.round((sk.fx.size || 150) * 0.8), shake: 4 }) : null;
      if (fx1) this.spawnFx(fx1, this.cx(t.x), MAP_Y + t.y * TILE + 28 - 6, t.x < front.x);
      const hi1 = this.applySkillEffects(actor, sk, res, { tx: t.x, ty: t.y, tick: 0 });
      if (hi1 && hi1.primaryEvaded) evadedAny = true;
      await this.sleep(Math.max(60, dashDur - impact1 - 40));

      // ---- 第 2 段：目标仍存活 → 瞬移到其上方追击，翻身踢落（第 2 段伤害，不重复击退）
      if (t.alive) {
        tx = t.x; ty = t.y;
        const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
        const tBase = this.baseY(ty);
        const flipMeta = ASSET_META['sasuke_flip_kick'];
        const flipDur = flipMeta ? this.stripDuration(flipMeta) * 1000 : 350;
        const tIdleMeta = ASSET_META[t.sprite.idle] || { h: 50 };
        const overBase = tBase - Math.round(tIdleMeta.h * (t.scale || 2)) - 10;
        const face2 = tx > front.x ? 1 : (tx < front.x ? -1 : face1);
        this.spawnFx({ id: 'fx_smoke', size: 72, dur: 220, alpha: 0.8 }, frontCx, frontBase - 24, false);
        this.poses[actor.uid] = { cx: tcx, baseY: overBase, groundCx: tcx, groundBaseY: tBase, facing: face2 };
        actor.anim = { name: 'sasuke_flip_kick', t0: this.now(), loop: false };
        const flipT0 = this.now();
        await this.sleep(190);
        const flipLeft = tx < actor.x;
        if (sk.fx) this.spawnFx(sk.fx, tcx, tcy - 6, flipLeft);
        await this.sleep(50);
        if (t.alive) {
          const hi2 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 1 });
          if (hi2 && hi2.primaryEvaded) evadedAny = true;
        }
        await this.sleep(Math.max(130, flipDur - (this.now() - flipT0) + 110));
      } else {
        await this.sleep(120);
      }
      delete this.poses[actor.uid];
      actor.anim = null;
      this.spawnFx({ id: 'fx_smoke', size: 64, dur: 200, alpha: 0.7 }, acx, aBase - 24, false);

      // cooldown bookkeeping (cd+1 because endUnitTurn decrements at the end of this turn)
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;

      // counterattack (same rule as other melee skills)
      if (!opts.noCounter && !state.over && !evadedAny) {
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

    /* 鸣人连弹：本体结印 → 影分身在敌人面前现身将目标踢上高空（第1段）→ 本体瞬移至敌人上方追击踢落（第2段）；两段独立伤害判定 */
    async performNarutoCombo(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const acx = this.cx(actor.x), aBase = this.baseY(actor.y);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const facing = actor.facing;
      actor.hurt = null;
      // 本体保持结印动作（定格在最后一帧）直到分身攻击结束
      actor.anim = { name: 'naruto_clone_cast', t0: this.now(), loop: false, hold: true };
      AudioMan.play(sk.sound || 'synth_clone2', 1);
      let evadedAny = false;

      // 影分身现身的落点：敌人面前（朝本体一侧），被占则换一侧/上下空格
      const dirX = tx !== actor.x ? Math.sign(tx - actor.x) : (facing || 1);
      const freeTile = (x, y) => Core.inBounds(state, x, y) && Core.terrainAt(state, x, y).passable && !Core.getUnitAt(state, x, y);
      let cTile = { x: tx - dirX, y: ty };
      if (!freeTile(cTile.x, cTile.y)) {
        const alts = [{ x: tx + dirX, y: ty }, { x: tx, y: ty - 1 }, { x: tx, y: ty + 1 }, { x: tx - dirX, y: ty - 1 }, { x: tx - dirX, y: ty + 1 }];
        const alt = alts.find(p => freeTile(p.x, p.y));
        if (alt) cTile = alt;
      }
      const cCx = this.cx(cTile.x), cBase = this.baseY(cTile.y);
      const cFacing = tx > cTile.x ? 1 : (tx < cTile.x ? -1 : (facing || 1));
      const cloneMeta = ASSET_META['naruto_combo_clone'] || { n: 3, fps: 10 };
      const cloneDur = Math.max(240, this.stripDuration(cloneMeta) * 1000);
      const pursuitMeta = ASSET_META['naruto_combo_pursuit'] || { n: 7, fps: 20 };
      const pursuitDur = Math.max(300, this.stripDuration(pursuitMeta) * 1000);
      const tcx = this.cx(tx), tBase = this.baseY(ty);
      const tIdleMeta = ASSET_META[t.sprite.idle] || { h: 50 };
      const tH = Math.round((tIdleMeta.ch || tIdleMeta.h || 50) * (t.scale || 2));
      const canLift = !t.isWall;
      let liftH = canLift ? Math.round(tH * 0.7 + 18) : 0;
      const maxLift = Math.max(0, tBase - tH - (MAP_Y + 8));
      liftH = Math.min(liftH, maxLift);
      let lifted = 0;
      const setTargetPose = (dy) => {
        this.poses[t.uid] = { cx: tcx, baseY: tBase - dy, groundCx: tcx, groundBaseY: tBase, facing: t.facing };
      };

      // ---- 第 1 段：分身现身 → 上踢
      this.spawnFx({ id: 'fx_smoke', size: 92, dur: 250, alpha: 0.9 }, cCx, cBase - 24, false);
      this.narutoCombo = { cloneT0: this.now() + 60, cx: cCx, baseY: cBase, facing: cFacing, scale: actor.scale || 2 };
      await this.sleep(60);
      const cloneStart = this.now();
      await this.sleep(Math.round(cloneDur * 0.56));
      const fx1 = sk.fx ? Object.assign({}, sk.fx, { size: Math.round((sk.fx.size || 150) * 0.85), shake: 4 }) : null;
      if (fx1) this.spawnFx(fx1, tcx, tBase - Math.round(tH * 0.5), tx < cTile.x);
      AudioMan.play('synth_slash', 0.9);
      const hi1 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 0 });
      if (hi1 && hi1.primaryEvaded) evadedAny = true;

      // 目标被踢上高空（分段抬升，影子/地面环留在原地）
      if (t.alive && liftH > 0) {
        const steps = 10;
        for (let i = 1; i <= steps; i++) {
          const p = i / steps;
          const e = 1 - Math.pow(1 - p, 2);
          lifted = liftH * e;
          setTargetPose(lifted);
          await this.sleep(15);
        }
        lifted = liftH;
        setTargetPose(lifted);
      } else {
        await this.sleep(150);
      }
      // 等分身动作播完 → 砰地消散
      const cloneElapsed = this.now() - cloneStart;
      if (cloneElapsed < cloneDur) await this.sleep(cloneDur - cloneElapsed);
      this.spawnFx({ id: 'fx_smoke', size: 84, dur: 230, alpha: 0.85 }, cCx, cBase - 24, false);
      this.narutoCombo = null;
      await this.sleep(40);

      // ---- 第 2 段：目标仍存活 → 本体瞬移到其上方追击踢落
      if (t.alive) {
        const airBase = tBase - lifted;
        const face2 = tx > actor.x ? 1 : (tx < actor.x ? -1 : (facing || 1));
        const pActH = Math.round((pursuitMeta.h || 57) * (actor.scale || 2));
        let overBase = airBase - Math.round(tH * 0.58) - 4;
        overBase = Math.max(overBase, MAP_Y + 2 + pActH - 14); // 不让追击动作完全顶出地图
        this.spawnFx({ id: 'fx_smoke', size: 72, dur: 220, alpha: 0.82 }, acx, aBase - 24, false);
        this.poses[actor.uid] = { cx: tcx, baseY: overBase, groundCx: tcx, groundBaseY: tBase, facing: face2, top: true };
        actor.anim = { name: 'naruto_combo_pursuit', t0: this.now(), loop: false };
        const pursStart = this.now();
        await this.sleep(120);
        if (t.alive) {
          const airCenterY = airBase - Math.round(tH * 0.5);
          if (sk.fx) this.spawnFx(Object.assign({}, sk.fx, { size: Math.round((sk.fx.size || 150) * 1.05), shake: 6 }), tcx, airCenterY, tx < actor.x);
          AudioMan.play('synth_hit', 0.95);
          const hi2 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 1 });
          if (hi2 && hi2.primaryEvaded) evadedAny = true;
        }
        // 被追击踢回地面
        const dropMs = 170;
        if (t.alive) {
          const dropFrom = lifted;
          const steps = 8;
          for (let i = 1; i <= steps; i++) {
            const p = i / steps;
            setTargetPose(dropFrom * (1 - p * p));
            await this.sleep(dropMs / steps);
          }
          lifted = 0;
        } else {
          await this.sleep(dropMs);
        }
        delete this.poses[t.uid];
        const pursElapsed = this.now() - pursStart;
        if (pursElapsed < pursuitDur) await this.sleep(pursuitDur - pursElapsed + 20);
      } else {
        delete this.poses[t.uid];
        await this.sleep(60);
      }
      delete this.poses[actor.uid];
      delete this.poses[t.uid];
      actor.anim = null;
      this.narutoCombo = null;
      // 本体瞬移回原位
      this.spawnFx({ id: 'fx_smoke', size: 66, dur: 200, alpha: 0.72 }, acx, aBase - 24, false);

      // cooldown bookkeeping (cd+1 because endUnitTurn decrements at the end of this turn)
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;

      // counterattack (same rule as other melee skills)
      if (!opts.noCounter && !state.over && !evadedAny) {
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

    /* 勘九郎「傀儡术·黑蚁」：奥义特写 → 结印 → 黑蚁在目标处升起包裹目标，禁锢 3 回合；期间目标由黑蚁最后一帧覆盖 */
    async performKuroari(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tbase = this.baseY(ty);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      if (sk.cutin && !opts.isCounter) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'sfx_slam', 1);
      await this.sleep(230);
      if (t.alive) {
        const st = Core.startBind(state, actor, t, sk.bindTurns || 3, sk);
        if (st) st.animT0 = this.now();
        this.spawnFx({ id: 'fx_smoke', size: 120, dur: 300, alpha: 0.9 }, tcx, tbase - 24, false);
        AudioMan.play('synth_clone2', 0.9);
        this.screenShake(7, 240);
        this.floaterUnit(t, '禁锢!', sk.color || '#e0c8ff', { size: 24, dy: -8 });
        this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ 黑蚁从地底升起将 ${t.name} 包裹禁锢（${sk.bindTurns || 3} 回合）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      }
      // 等黑蚁召唤动画播完（之后保持最后一帧）
      const km = ASSET_META['kankuro_kuroari'];
      const kdur = km ? this.stripDuration(km) * 1000 : 1400;
      await this.sleep(Math.max(480, Math.round(kdur * 0.82)));
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 手鞠「风遁·大镰鼬」：奥义特写 → 完整播放挥扇动作帧 → 目标位置生成超大型龙卷风 → 立刻爆炸散开 → 原地留下风系力场 */
    async performTemariUlt(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const center = res.center || { x: actor.x, y: actor.y };
      const tx = center.x, ty = center.y;
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      if (sk.cutin && !opts.isCounter) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      actor.anim = ASSET_META[strip] ? { name: strip, t0: this.now(), loop: false, hold: true } : null;
      AudioMan.play(sk.sound || 'sfx_slam', 1);
      // 必须等整段奥义挥扇动作帧播完，才在目标位置生成大龙卷风
      const um = ASSET_META[strip];
      const stripMs = um ? this.stripDuration(um) * 1000 : 1400;
      await this.sleep(stripMs);
      // 1) 目标位置生成超大型龙卷风（短暂成形）
      const tm = ASSET_META['fx_tornado'];
      const tw = 200, th = Math.round(tw * ((tm && tm.h / tm.w) || 1.82));
      this.spawnFx({ id: 'fx_tornado', size: tw, yOff: 35 - Math.round(th / 2), dur: 340, alpha: 0.94, shake: 6 }, tcx, tcy, false);
      AudioMan.play('synth_fire2', 0.9);
      await this.sleep(260);
      // 2) 大龙卷风直接爆炸散开（风爆炸环）+ 结算范围伤害并留下风系力场
      if (sk.fx) this.spawnFx(Object.assign({}, sk.fx, { shake: 10 }), tcx, tcy, false);
      else this.spawnFx({ proc: 'slam', color: '#b8f4e8', size: 240, shake: 10 }, tcx, tcy, false);
      AudioMan.play('sfx_slam', 1);
      this.screenShake(10, 280);
      this.applySkillEffects(actor, sk, res, { tx, ty });
      await this.sleep(360);
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 手鞠「风遁·气流乱舞」：直线前进最多4格，碰到敌人/障碍或到达终点后散开，落点周围1格范围伤害 */
    async performTornado(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const dir = res.dir || { x: 1, y: 0 };
      const stop = res.stop || res.center || { x: actor.x, y: actor.y };
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_fire2', 1);
      await this.sleep(150);
      const path = res.path || [];
      const steps = Math.max(0, path.length);
      const fromX = this.cx(actor.x), fromY = this.baseY(actor.y);
      const toX = this.cx(stop.x), toY = this.baseY(stop.y);
      const travelDur = steps > 0 ? Math.max(100, steps * 82) : 90;
      this.travelFx = { fromX, fromY, toX, toY, t0: this.now(), dur: travelDur, size: 96, flip: dir.x < 0 };
      await this.sleep(travelDur);
      this.travelFx = null;
      // 散开爆点：放大版龙卷风 + 范围伤害
      const tm = ASSET_META['fx_tornado'];
      const sz = 186, th = Math.round(sz * ((tm && tm.h / tm.w) || 1.82));
      this.spawnFx({ id: 'fx_tornado', size: sz, yOff: 8 - Math.round(th / 2), dur: 420, alpha: 0.88, shake: 7 }, toX, toY, false);
      AudioMan.play('sfx_slam', 0.95);
      this.screenShake(7, 220);
      // 龙卷风沿途吹散烟雾
      const blown = Core.blowSmoke(state, stop, 2);
      for (const z of blown) this.spawnFx({ id: 'fx_smoke', size: 150, yOff: -6, dur: 520, alpha: 0.6 }, this.cx(z.x), this.baseY(z.y) - 20, false);
      if (blown.length) this.addLog(`🌬 ${actor.name} 的风遁吹散了 ${blown.length} 处浓烟！`, '#b8f4e8');
      this.applySkillEffects(actor, sk, res, { tx: stop.x, ty: stop.y });
      await this.sleep(230);
      if (actor.anim && actor.anim.name === strip && !ASSET_META[strip]) actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 山中井野「忍法·供花送葬」：抛出花束（others 花束素材）沿直线前进最多4格 → 碰敌/到尽头爆炸（复用豪火球特效）→ 落点周围1格范围伤害 */
    async performInoFlower(actor, sk, res, opts) {
      opts = opts || {};
      const dir = res.dir || { x: 1, y: 0 };
      const stop = res.stop || res.center || { x: actor.x, y: actor.y };
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.attack || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      // 挥掌瞬间的轻微前倾
      const acx0 = this.cx(actor.x), acy0 = MAP_Y + actor.y * TILE + 28;
      this.lunges[actor.uid] = { dx: (dir.x || 0) * 16, dy: (dir.y || 0) * 8, t0: this.now(), dur: 300 };
      AudioMan.play(sk.sound || 'synth_fire2', 0.9);
      await this.sleep(140);
      const path = res.path || [];
      const steps = Math.max(0, path.length);
      const fromX = acx0, fromY = this.baseY(actor.y) - 22;
      const toX = this.cx(stop.x), toY = this.baseY(stop.y) - 4;
      const travelDur = steps > 0 ? Math.max(130, steps * 84) : 90;
      this.travelFx = { strip: 'ino_flower', fromX, fromY, toX, toY, t0: this.now(), dur: travelDur, size: 54, center: true, arc: 22, flip: dir.x < 0, alpha: 1 };
      AudioMan.play('synth_kunai', 0.45);
      await this.sleep(travelDur);
      this.travelFx = null;
      // 爆炸：豪火球特效染上花霞色
      const tcx = this.cx(stop.x), tcy = MAP_Y + stop.y * TILE + 28;
      const fxDef = Object.assign({ id: 'fx_fireball', size: 230, yOff: -4, tint: '#ff8fc4', shake: 7 }, sk.fx || {});
      this.spawnFx(fxDef, tcx, tcy, false);
      AudioMan.play('sfx_slam', 0.95);
      this.screenShake(7, 220);
      await this.sleep(fxDef.impactMs != null ? fxDef.impactMs : 60);
      this.applySkillEffects(actor, sk, res, { tx: stop.x, ty: stop.y });
      await this.sleep(320);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 山中井野「奥义·心转身之术」：奥义特写 → 结印 → 自己的灵魂（移动素材调紫、半透明）向指定方向飞出 →
       命中可操作敌人后获取其控制权 4 回合（可操控其移动/攻击队友），井野自身陷入昏迷（仅可主动「解开」或被攻击） */
    async performInoUlt(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.stopHit || (res.hits[0] && res.hits[0].unit);
      const dir = res.dir || { x: 1, y: 0 };
      if (!t) return;
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      if (sk.cutin && !opts.isCounter) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_genjutsu', 1);
      const am = ASSET_META[strip];
      await this.sleep(Math.min(430, (am ? this.stripDuration(am) * 1000 : 420) * 0.82));
      // 灵魂出窍：从井野头顶射向目标
      const fromX = this.cx(actor.x), fromY = this.baseY(actor.y) - 38;
      const toX = this.cx(t.x), toY = this.baseY(t.y) - 30;
      const dist = Math.hypot(toX - fromX, toY - fromY);
      const travelDur = Math.max(220, Math.min(560, dist * 1.08));
      this.travelFx = { strip: 'ino_soul', fromX, fromY, toX, toY, t0: this.now(), dur: travelDur, size: 86, center: true, flip: dir.x < 0, alpha: 0.74, bob: 2.2 };
      AudioMan.play('synth_genjutsu', 0.6);
      await this.sleep(travelDur);
      this.travelFx = null;
      const tcx = this.cx(t.x), tcy = MAP_Y + t.y * TILE + 28;
      if (t.alive) {
        const turns = sk.controlTurns || 4;
        Core.startHeartControl(state, actor, t, turns, sk);
        t._origFacing = t.facing;
        this.spawnFx({ proc: 'slam', color: '#d8b4ff', size: 116, dur: 340 }, tcx, tcy, false);
        this.spawnFx({ id: 'fx_smoke', size: 96, yOff: 4, dur: 320, alpha: 0.75 }, tcx, tcy, false);
        this.floaterUnit(t, '心转身·受控!', '#d8c4ff', { size: 22, dy: -10 });
        this.floaterUnit(actor, '昏迷', '#c9a0ff', { size: 20, dy: -10, delay: 220 });
        AudioMan.play('synth_buff', 0.8);
        AudioMan.play('synth_debuff', 0.5);
        this.addLog(`💗 ${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」命中 ${t.name}：获取其控制权 ${turns} 回合（可操控其移动并攻击其队友）；${actor.name} 进入昏迷（只可主动「解开」或被攻击）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      }
      await this.sleep(340);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 秋道丁次「倍化之术」：原地膨胀成巨躯（choji_skill1 播完停在最后一帧巨大化站姿）→ 一圈烟尘击退并造成少量伤害 → 进入巨大化 3 回合 */
    async performChojiGiant(actor, sk, res, opts) {
      opts = opts || {};
      const strip = (this.skillStrip(actor, sk) || 'choji_skill1');
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(700, this.stripDuration(meta) * 1000) : 825;
      actor.hurt = null;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      AudioMan.play(sk.sound || 'sfx_slam', 0.95);
      // 膨胀到最大时：扬尘 + 一圈冲击 + 结算伤害/击退并进入巨大化
      const impact = Math.round(dur * 0.45);
      await this.sleep(impact);
      const sm = Object.assign({ id: 'fx_smoke', size: 240, yOff: 4, dur: 460, alpha: 0.9 }, sk.fx || {});
      this.spawnFx(sm, acx, abase - 62, false);
      this.spawnFx({ id: 'fx_smoke', size: 180, yOff: 6, dur: 380, alpha: 0.7, delay: 40 }, acx, abase - 8, false);
      this.screenShake(7, 240);
      AudioMan.play('sfx_slam', 0.8);
      this.applySkillEffects(actor, sk, res, { tx: actor.x, ty: actor.y });
      const remain = Math.max(80, dur - impact + 30);
      await this.sleep(remain);
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd && actor.cooldowns) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 秋道丁次「部分倍化之术·推手」：挥出巨大化手掌（choji_skill2）→ 前方 2 格 × 横向各 1 格（2×3）的掌风范围特效 → 范围伤害并沿推手方向击退 */
    async performChojiPalm(actor, sk, res, opts) {
      opts = opts || {};
      const dir = res.dir || { x: 1, y: 0 };
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.attack || actor.sprite.idle);
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(420, this.stripDuration(meta) * 1000) : 600;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'sfx_slam', 0.9);
      this.lunges[actor.uid] = { dx: dir.x * 18, dy: dir.y * 10, t0: this.now(), dur: 340 };
      await this.sleep(Math.min(300, Math.round(dur * 0.42)));
      // 挥掌范围特效：沿推手方向两格依次显出巨大掌风（掌压冲击环 + 三格宽挥击弧），体现 2×3 覆盖范围
      const px = -dir.y, py = dir.x;
      for (let f = 1; f <= 2; f++) {
        const cxF = this.cx(actor.x + dir.x * f), cyF = MAP_Y + (actor.y + dir.y * f) * TILE + 28;
        const dl = (f - 1) * 70;
        this.spawnFx({ proc: 'slam', color: '#ffd08a', size: 200, dur: 340, delay: dl }, cxF, cyF + 8, false);
        this.spawnFx({ id: 'fx_smoke', size: 154, yOff: 12, dur: 300, alpha: 0.5, delay: dl }, cxF, cyF + 16, false);
        // 横向两翼的掌风余波（左右各 1 格）
        for (const l of [-1, 1]) {
          const ex = this.cx(actor.x + dir.x * f + px * l), ey = MAP_Y + (actor.y + dir.y * f + py * l) * TILE + 28;
          this.spawnFx({ proc: 'slash', color: '#ffd8a0', size: 118, dur: 260, delay: dl + 30 }, ex, ey - 6, false);
        }
      }
      // 正前方主掌风（三格宽的大弧）
      const fcx = this.cx(actor.x + dir.x * 1.5), fcy = MAP_Y + (actor.y + dir.y * 1.5) * TILE + 28;
      this.spawnFx({ proc: 'slash', color: '#ffd8a0', size: 250, dur: 300, delay: 30 }, fcx, fcy - 10, false);
      this.screenShake(5, 180);
      AudioMan.play('sfx_slam', 0.75);
      await this.sleep(150);
      this.applySkillEffects(actor, sk, res, { tx: res.center.x, ty: res.center.y });
      await this.sleep(Math.max(120, dur - Math.min(300, Math.round(dur * 0.42)) - 150 + 120));
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 秋道丁次「三色药丸」：吃下薯片袋里的药丸（choji_skill3）→ 脚下生成改色为红色的掌仙术特效 → 恢复生命并提升攻击力 3 回合 */
    async performChojiPill(actor, sk, res, opts) {
      opts = opts || {};
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || 'choji_skill3');
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(700, this.stripDuration(meta) * 1000) : 1500;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_heal', 0.85);
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      const impact = Math.round(dur * 0.46);
      await this.sleep(impact);
      // 掌仙术特效（fx_heal）染红，置于脚下（below:true，在人物图层之下）
      const fx = Object.assign({ id: 'fx_heal', size: 184, yOff: 0, tint: '#ff5a5a', below: true, dur: 957 }, sk.fxSelf || {});
      this.spawnFx(fx, acx, abase - 4, false);
      this.spawnFx({ proc: 'slam', color: '#ff8a6a', size: 156, dur: 380 }, acx, abase - 34, false);
      // 少量红色气息光点（复用治疗时的上浮粒子效果）
      this.spawnFx({ proc: 'heal', color: '#ff8a6a', size: 130, dur: 620, below: true, delay: 60 }, acx, abase - 20, false);
      AudioMan.play('synth_heal', 0.8);
      this.applySkillEffects(actor, sk, res, { tx: actor.x, ty: actor.y });
      await this.sleep(Math.max(180, dur - impact + 140));
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 秋道丁次「奥义·肉弹战车」：奥义特写 → 第一段原地膨胀旋转（aoy1 第 14 帧起脚下扬尘）→ 第二段沿路径高速冲撞（循环 aoy2 + 脚下持续扬尘）→
       第三段到达终点或撞到不可击退目标后停下（aoy3 缩小恢复）→ 路径敌人受到伤害、眩晕 1 回合并被撞向冲撞方向两侧 */
    async performChojiTank(actor, sk, res, opts) {
      opts = opts || {};
      const dir = res.dir || { x: 1, y: 0 };
      const path = res.path || [];
      const stop = res.stop || { x: actor.x, y: actor.y };
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      if (sk.cutin && !opts.isCounter) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const dustAt = (tx, ty, size, extraAlpha) => {
        const cx = this.cx(tx), by = this.baseY(ty);
        this.spawnFx({ id: 'fx_smoke', size: size || 96, yOff: 12, dur: 300, alpha: extraAlpha != null ? extraAlpha : 0.82 }, cx + (Math.random() * 22 - 11), by - 8 + (Math.random() * 8 - 4), false);
      };
      // ---- 第一段：原地膨胀并开始旋转（choji_aoy1，约第 14 帧起脚下生成扬起的烟尘并持续旋转）
      const spinStrip = 'choji_aoy1';
      const sm1 = ASSET_META[spinStrip];
      const spinDur = sm1 ? this.stripDuration(sm1) * 1000 : 920;
      let frame14Ms = 700;
      if (sm1 && sm1.durs && sm1.durs.length >= 14) frame14Ms = sm1.durs.slice(0, 13).reduce((a, b) => a + b, 0);
      else if (sm1) frame14Ms = (13 / (sm1.fps || 18)) * 1000;
      const t0spin = this.now();
      actor.anim = { name: spinStrip, t0: t0spin, loop: false };
      AudioMan.play(sk.sound || 'sfx_slam', 0.95);
      dustAt(actor.x, actor.y, 84, 0.6);
      await this.sleep(Math.max(120, Math.min(frame14Ms, spinDur)));
      while (this.now() - t0spin < spinDur) {
        dustAt(actor.x, actor.y, 96);
        await this.sleep(80);
      }
      // ---- 第二段：沿路径高速冲撞（循环播放 aoy2，脚下持续生成扬尘）
      const rollT0 = this.now();
      if (path.length) {
        actor.anim = { name: 'choji_aoy2', t0: rollT0, loop: true };
        const stepMs = 76;
        for (const step of path) {
          const fx0 = actor.x, fy0 = actor.y;
          actor.x = step.x; actor.y = step.y;
          this.moves[actor.uid] = { fx: fx0, fy: fy0, tx: step.x, ty: step.y, t0: this.now(), dur: stepMs, smooth: true };
          dustAt(fx0, fy0, 96);
          dustAt(step.x, step.y, 86, 0.7);
          this.screenShake(3, 110);
          await this.sleep(stepMs);
        }
        delete this.moves[actor.uid];
        actor.x = stop.x; actor.y = stop.y;
      }
      // 撞上不可击退目标：硬生生挡停（第三段直接在此处播放缩小恢复）
      if (res.stopEarly === 'blocked') {
        const sx = this.cx(stop.x), sy = this.baseY(stop.y) - 40;
        this.spawnFx({ id: 'fx_slam', size: 200, yOff: -4 }, sx, sy, false);
        this.spawnFx({ id: 'fx_smoke', size: 190, yOff: 8, dur: 380, alpha: 0.8 }, sx, this.baseY(stop.y) - 8, false);
        this.screenShake(9, 260);
        AudioMan.play('sfx_slam', 1);
        if (res.blocker) this.floaterUnit(res.blocker, '挡住!', '#ffd166', { size: 18, dy: -12 });
        this.addLog(`🛞 ${actor.name} 的肉弹战车撞上${res.blocker ? res.blocker.name : '障碍'}，被硬生生挡停！`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      }
      // ---- 第三段：停下并播放 aoy3（滚球停转 → 展开缩小恢复人身），同时结算路径伤害 / 眩晕 / 两侧击退
      const sm3 = ASSET_META['choji_aoy3'];
      const dur3 = sm3 ? Math.max(600, this.stripDuration(sm3) * 1000) : 820;
      actor.anim = { name: 'choji_aoy3', t0: this.now(), loop: false };
      await this.sleep(180);
      if (res.hits.length) {
        res.knockMode = 'side';
        const acxS = this.cx(stop.x), abaseS = this.baseY(stop.y);
        this.spawnFx({ proc: 'slam', color: '#ffcf6a', size: 190, dur: 360 }, acxS, abaseS - 36, false);
        this.screenShake(6, 200);
      }
      this.applySkillEffects(actor, sk, res, { tx: stop.x, ty: stop.y });
      await this.sleep(Math.max(80, dur3 - 180 + 40));
      if (actor.anim && actor.anim.name === 'choji_aoy3') actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }


    /* 犬冢牙「忍法·通牙 / 牙通牙」：旋转身形沿方向贯穿突进最多 4 格，末两帧循环；到终点播 skill1 end。
       牙通牙：伙伴同时在另一侧突进，并触发奥义特写。 */
    async performKibaTonga(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const dir = res.dir || { x: 1, y: 0 };
      const path = res.path || [];
      const stop = res.stop || { x: actor.x, y: actor.y };
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      // 牙通牙判定：目标同时在牙与分身通牙范围
      const prim = res.hits[0] && res.hits[0].unit;
      const duoPartner = prim ? Core.kibaTongaDuo(state, actor, prim) : null;
      const isDuo = !!duoPartner && !opts.isPursuit;
      if (isDuo && sk.cutin && !opts.noCutin) {
        this.addLog(`🔥 ${actor.name} 与 ${duoPartner.name} 同时锁定 ${prim.name}——「${sk.duoName || '忍法·牙通牙'}」！`, '#ffe2a8');
        await this.playCutin(sk.cutin, actor);
      }
      actor.hurt = null;
      const rollStrip = 'kiba_skill1';
      const endStrip = 'kiba_skill1end';
      const rollMeta = ASSET_META[rollStrip];
      const endMeta = ASSET_META[endStrip];
      const spin = async (u, dashPath, dashStop, d) => {
        // 起手旋转（整条 strip 播放一次，末段为完整旋转球）
        u.anim = { name: rollStrip, t0: this.now(), loop: false };
        AudioMan.play(sk.sound || 'synth_slash', 0.9);
        await this.sleep(200);
        // 突进阶段：循环旋转 strip（末两帧为完整旋转，观感即持续旋转突进）
        if (dashPath.length) {
          u.anim = { name: rollStrip, t0: this.now(), loop: true };
          const stepMs = 82;
          for (const step of dashPath) {
            const fx0 = u.x, fy0 = u.y;
            u.x = step.x; u.y = step.y;
            this.moves[u.uid] = { fx: fx0, fy: fy0, tx: step.x, ty: step.y, t0: this.now(), dur: stepMs, smooth: true };
            this.spawnFx({ id: 'fx_smoke', size: 78, yOff: 8, dur: 260, alpha: 0.62 }, this.cx(fx0), this.baseY(fy0) - 8, false);
            this.screenShake(2, 90);
            await this.sleep(stepMs);
          }
          delete this.moves[u.uid];
          u.x = dashStop.x; u.y = dashStop.y;
        }
        // 终点停下播放 skill1 end
        if (endMeta) u.anim = { name: endStrip, t0: this.now(), loop: false };
      };
      let partnerRes = null;
      if (isDuo) {
        // 伙伴朝同一目标突进（独立计算其 path）
        const pRes = Core.resolveSkill(state, duoPartner, sk, prim.x, prim.y);
        partnerRes = pRes;
        const pDir = pRes.dir || { x: prim.x > duoPartner.x ? 1 : -1, y: 0 };
        if (pDir.x > 0) duoPartner.facing = 1; else if (pDir.x < 0) duoPartner.facing = -1;
        await Promise.all([
          spin(actor, path, stop, dir),
          spin(duoPartner, pRes.path || [], pRes.stop || duoPartner, pDir),
        ]);
        // 牙通牙伤害提升
        res.hits = res.hits.map(h => Object.assign({}, h, { powerMul: (h.powerMul || 1) * (((sk.duoPower || 165) / 100) / ((sk.power || 100) / 100)) }));
      } else {
        await spin(actor, path, stop, dir);
      }
      // 终点避让：把挡在突进终点的敌人推开，避免牙与敌人重叠（推位意图由 Core.resolveSkill 记录，此处才真正改坐标）
      // 伤害结算已把终点敌人包含在 res.hits 中；先撞开再结算，视觉上牙稳稳落在空出的格子
      const pushed = new Set();
      const shoveAtEnd = (r, dasher) => {
        const tp = r && r.tongaPush;
        if (!tp || !tp.unit || !tp.unit.alive || pushed.has(tp.unit.uid)) return;
        pushed.add(tp.unit.uid);
        const target = tp.unit, d = tp.dir || { x: 1, y: 0 };
        const fromX = target.x, fromY = target.y;
        const pk = Core.pushDir(state, target, d, 1);
        if (pk.moved) {
          this.moves[target.uid] = { fx: fromX, fy: fromY, tx: target.x, ty: target.y, t0: this.now(), dur: 190, smooth: true };
          this.spawnFx({ id: 'fx_smoke', size: 100, yOff: 6, dur: 280, alpha: 0.72 }, this.cx(fromX), this.baseY(fromY) - 6, false);
          this.addLog(`💨 ${dasher.name} 将 ${target.name} 撞到一旁，稳稳落在终点！`, '#ffe9b0');
        }
      };
      shoveAtEnd(res, actor);
      if (partnerRes) shoveAtEnd(partnerRes, duoPartner);
      // 结算路径伤害（贯通的每个敌人）
      if (res.hits.length) {
        this.spawnFx({ proc: 'slash', color: '#ffe9b0', size: 150, shake: 5, dur: 340 }, this.cx(stop.x), this.baseY(stop.y) - 34, false);
      }
      this.applySkillEffects(actor, sk, res, { tx: stop.x, ty: stop.y });
      const endDur = endMeta ? Math.max(280, this.stripDuration(endMeta) * 1000) : 400;
      await this.sleep(Math.min(360, endDur));
      if (actor.anim && actor.anim.name === endStrip) actor.anim = null;
      if (duoPartner && duoPartner.anim && duoPartner.anim.name === endStrip) duoPartner.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 犬冢牙「烟雾弹」：投掷动作 → 落点像素烟雾爆炸 → 生成菱形烟雾场（3 回合，范围内敌人防御下降） */
    async performKibaSmoke(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      actor.hurt = null;
      const strip = this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle;
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(620, this.stripDuration(meta) * 1000) : 1200;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      const tx = res.center.x, ty = res.center.y;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      AudioMan.play(sk.sound || 'synth_smoke', 0.9);
      // 烟雾弹飞行（从施术者到落点的灰色弹影）
      const acx = this.cx(actor.x), acy = this.baseY(actor.y) - 40;
      const tcx = this.cx(tx), tcy = this.baseY(ty) - 40;
      this.shots.push({ proc: 'kunai', from: { x: acx, y: acy }, to: { x: tcx, y: tcy }, color: '#b0b0b8', t0: this.now(), dur: 300 });
      await this.sleep(300);
      // 落点像素烟雾爆炸
      this.spawnFx({ id: 'fx_smoke', size: 220, yOff: -6, dur: 720, alpha: 0.95, shake: 4 }, tcx, tcy, false);
      for (const c of (res.smokeTiles || []).filter((_, i) => i % 3 === 0)) {
        this.spawnFx({ id: 'fx_smoke', size: 92, yOff: 6, dur: 760, alpha: 0.72, delay: 60 }, this.cx(c.x), this.baseY(c.y) - 10, false);
      }
      this.screenShake(5, 220);
      AudioMan.play('synth_smoke', 0.8);
      await this.sleep(240);
      // 生成烟雾场并结算（技能无直接伤害，仅挂场）
      Core.spawnSmokeZone(state, actor, sk, { x: tx, y: ty });
      this.addLog(`💨 ${actor.name} 扔出烟雾弹，落点升起浓烟（3 回合，范围内敌人防御下降）。`, '#bcd0d8');
      this.applySkillEffects(actor, sk, res, { tx, ty });
      await this.sleep(Math.max(120, dur - 540));
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 犬冢牙「忍法·四脚之术」：四肢着地，脚下蓝色掌仙术特效（在人物下层）并获得移速提升 */
    async performKibaForm(actor, sk, res, opts) {
      opts = opts || {};
      actor.hurt = null;
      const strip = this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle;
      const meta = ASSET_META[strip];
      const dur = meta ? Math.max(620, this.stripDuration(meta) * 1000) : 1100;
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_buff', 0.85);
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      const impact = Math.round(dur * 0.4);
      await this.sleep(impact);
      const fx = Object.assign({ id: 'fx_heal', size: 170, yOff: 0, tint: '#5fd0ff', below: true, dur: 900 }, sk.fx || {});
      this.spawnFx(fx, acx, abase - 4, false);
      this.spawnFx({ proc: 'heal', color: '#7fd8ff', size: 120, dur: 560, below: true, delay: 40 }, acx, abase - 24, false);
      this.floaterUnit(actor, '四脚之术 · 移动+2', '#7fd8ff', { size: 18, dy: -14 });
      this.applySkillEffects(actor, sk, res, { tx: actor.x, ty: actor.y });
      await this.sleep(Math.max(160, dur - impact + 120));
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* ================================================================
     * 油女志乃「寄坏虫 · 虫群」演出
     * ================================================================ */
    /* 秘术·虫咬（普攻）：朝指定方向扑咬正前方连续两格，逐格浮现虫咬斩击后一并结算（命中者全部寄生） */
    async performShinoBite(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const dir = res.dir || { x: 1, y: 0 };
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      actor.hurt = null;
      const strip = this.skillStrip(actor, sk) || 'shino_attack';
      const meta = ASSET_META[strip];
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      const dur = meta ? Math.max(420, this.stripDuration(meta) * 1000) : 640;
      AudioMan.play(sk.sound || 'synth_slash', 0.95);
      await this.sleep(Math.min(240, Math.round(dur * 0.28)));
      // 沿前方两格依次浮现虫咬特效（黑色像素点的 slash 质感）
      for (let i = 0; i < (res.tiles || []).length; i++) {
        const t = res.tiles[i];
        const px = this.cx(t.x), py = this.baseY(t.y) - 26;
        this.spawnFx({ proc: 'slash', color: sk.fx ? sk.fx.color : '#d8d8b0', size: 104, dur: 260, yOff: -6 }, px, py, dir.x < 0);
        AudioMan.play('synth_slash', 0.45);
        await this.sleep(115);
      }
      const hitInfo = this.applySkillEffects(actor, sk, res, { isCounter: false, tx: res.center.x, ty: res.center.y });
      await this.sleep(Math.max(180, dur - 240 - (res.tiles || []).length * 115));
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      // 反击：与普通近战一致，仅首个命中目标在可行动且近身时反击
      const prim = res.hits[0] && res.hits[0].unit;
      if (!opts.noCounter && !state.over && hitInfo && !hitInfo.primaryEvaded && this.canCounter(prim, actor)) {
        const cRange = 1 + (Core.hasStatus(prim, 'counterUp') ? 1 : 0);
        if (Core.dist(prim, actor) <= cRange) { await this.sleep(220); await this.performCounter(prim, actor); }
      }
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 秘术·虫分身：白边结印动作（末两帧循环形成白边闪烁）→ 落点播放 human Appear（虫点聚成人形）→ 虫分身现身 */
    async performShinoClone(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const tx = res.spawn.x, ty = res.spawn.y;
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      actor.hurt = null;
      const strip = this.skillStrip(actor, sk) || 'shino_cast';
      const meta = ASSET_META[strip];
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_clone2', 0.9);
      const total = meta ? this.stripDuration(meta) * 1000 : 810;
      // 结印动作播到白边闪烁（末两帧重复）时开始分身出场
      await this.sleep(Math.min(640, Math.max(280, total * 0.72)));
      // human Appear：素材表中标注的「human Appear」逐帧虫点聚成人形动作条（18 帧）
      const appMeta = ASSET_META['shino_humanappear'];
      const appMs = appMeta ? this.stripDuration(appMeta) * 1000 : 1275;
      const appear = { x: tx, y: ty, t0: this.now(), dur: appMs };
      this.shinoAppears.push(appear);
      AudioMan.play('synth_clone', 0.6);
      this.spawnFx({ id: 'fx_shino_scatter', size: 96, yOff: -2, dur: 520, alpha: 0.7 }, tcx, tcy, false);
      // 虫点云聚成人形播到约 88%（末段已出现完整人形）时生成真正的虫分身，随后移除演出避免叠加
      await this.sleep(Math.max(600, appMs * 0.88));
      this.shinoAppears = this.shinoAppears.filter(a => a !== appear);
      this.applySkillEffects(actor, sk, res, { isCounter: false, tx, ty });
      const made = state.units.find(c => c.alive && c.isClone && c.ownerUid === actor.uid && c.key === 'shino_clone' && c.x === tx && c.y === ty);
      if (made) this.floaterAt(tcx, tcy - 58, '虫分身!', '#d8d0a8', { size: 20, dur: 1000, delay: 60 });
      await this.sleep(Math.max(140, appMs * 0.12));
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 秘术·唤虫：抬手结印（skill1 动作，末帧虫群涌出）→ 相邻两格 / 被寄生敌人格汇聚两团虫群 */
    async performShinoBugs(actor, sk, res, opts) {
      opts = opts || {};
      actor.hurt = null;
      const strip = this.skillStrip(actor, sk) || 'shino_skill1';
      const meta = ASSET_META[strip];
      if (meta) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_clone', 0.85);
      const total = meta ? this.stripDuration(meta) * 1000 : 420;
      await this.sleep(Math.min(400, Math.max(200, total * 0.62)));
      this.applySkillEffects(actor, sk, res, { isCounter: false, tx: actor.x, ty: actor.y });
      await this.sleep(260);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 秘术·虫噬：奥义特写 → 结印 → 所有带寄坏虫的敌人被黑色虫群粒子逐渐覆盖全身、无法行动 2 回合并扣除大量查克拉 */
    async performShinoBugbite(actor, sk, res, opts) {
      opts = opts || {};
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const meta = ASSET_META['shino_cast'];
      actor.anim = { name: 'shino_cast', t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_genjutsu', 0.95);
      await this.sleep(meta ? Math.min(520, Math.max(300, this.stripDuration(meta) * 1000 * 0.62)) : 420);
      this.applySkillEffects(actor, sk, res, { isCounter: false, tx: actor.x, ty: actor.y });
      await this.sleep(340);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 奥义·秘术·虫龙卷：奥义特写 → 结印 → 目标格（及每团虫群处）卷起黑点虫龙卷 → 旋转片刻后轰然爆炸并造成两段伤害 */
    async performShinoUlt(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const tx0 = res.center.x, ty0 = res.center.y;
      const acx = this.cx(actor.x);
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);
      if (tx0 > actor.x) actor.facing = 1; else if (tx0 < actor.x) actor.facing = -1;
      actor.hurt = null;
      const castMeta = ASSET_META[this.skillStrip(actor, sk) || 'shino_cast'];
      actor.anim = { name: castMeta ? (this.skillStrip(actor, sk) || 'shino_cast') : 'shino_cast', t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_oodama', 1.0);
      await this.sleep(300);
      const centers = [{ x: tx0, y: ty0, main: true }];
      for (const us of (res.ultSwarms || [])) centers.push({ x: us.x, y: us.y, main: false });
      const tMeta = ASSET_META['fx_shino_tornado'];
      for (const c of centers) {
        const px = this.cx(c.x), py = MAP_Y + c.y * TILE + 20;
        const sz = c.main ? 214 : 186;
        // 龙卷画布 origin_y=0.89：黑点漏斗的底部位于画布 89% 高度处。
        // 通过 yOff 把「图案底部」对齐到范围中心格内（格内 +48px），而不是让画布中心落在中心格、
        // 导致龙卷底部拖到下方一格。
        const sc = tMeta ? sz / tMeta.w : sz / 168;
        const bottomOffset = tMeta ? (tMeta.h * 0.89 - tMeta.h / 2) * sc : 96;
        const yOff = Math.round(MAP_Y + c.y * TILE + 48 - py - bottomOffset);
        this.spawnFx({ id: 'fx_shino_tornado', size: sz, yOff, shake: c.main ? 5 : 3 }, px, py, px < acx);
      }
      const fxDur = this.fxDuration({ id: 'fx_shino_tornado' }) || 1444;
      // 龙卷旋转至约 70% 处（特效模块在该时刻炸开）时结算全部伤害
      await this.sleep(Math.min(1200, Math.max(680, fxDur * 0.70)));
      for (const c of centers) {
        const px = this.cx(c.x), py = MAP_Y + c.y * TILE + 22;
        this.spawnFx({ id: 'fx_shino_scatter', size: c.main ? 200 : 168, yOff: 0, dur: 720 }, px, py, false);
      }
      this.spawnFx({ proc: 'slam', color: '#d8d0a0', size: 184, yOff: -6, dur: 420 }, this.cx(tx0), MAP_Y + ty0 * TILE + 28, false);
      this.screenShake(10, 320);
      AudioMan.play('sfx_slam', 0.95);
      this.applySkillEffects(actor, sk, res, { isCounter: false, tx: tx0, ty: ty0 });
      await this.sleep(420);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 虫噬包裹到期：虫群散去的小演出 */
    breakBugWrap(u) {
      if (!u) return;
      const bx = this.cx(u.x), by = MAP_Y + u.y * TILE + 28;
      this.spawnFx({ id: 'fx_shino_scatter', size: 128, yOff: 0, dur: 600 }, bx, by, false);
      this.floaterUnit(u, '虫群散去', '#c8c0a0', { size: 16, dy: -8 });
      this.addLog(`${u.name} 身上的寄坏虫群渐渐散开了。`, '#c8c0a0');
    }

    /* 回合结束：虫群持续回合 -1、到期倒放出现动画消散、剩余虫群向最近敌人飘移 1 格 */
    async processBugSwarms() {
      const state = this.state;
      if (!state.bugSwarms || !state.bugSwarms.length) return;
      const r = Core.tickBugSwarms(state);
      const now = this.now();
      const fadeMeta = ASSET_META['fx_shino_swarm_fade'];
      const fadeMs = fadeMeta ? this.stripDuration(fadeMeta) * 1000 : 560;
      for (const sw of r.expired) {
        this.fadingSwarms.push({ x: sw.x, y: sw.y, fadeT0: now, dur: fadeMs, maxTurns: sw.maxTurns || 4 });
        this.addLog(`🐜 (${sw.x + 1},${sw.y + 1}) 的虫群四散飞走了。`, '#c8c0a0');
      }
      if (r.moved && r.moved.length) {
        this.addLog(`🐜 虫群向最近的敌人飘移：${r.moved.map(m => `(${m.from.x + 1},${m.from.y + 1})→(${m.to.x + 1},${m.to.y + 1})`).join('、')}`, '#c8c0a0');
      }
      if (r.expired.length || (r.moved && r.moved.length)) await this.sleep(r.expired.length ? 460 : 160);
      this.fadingSwarms = this.fadingSwarms.filter(f => now - f.fadeT0 < f.dur + 80);
    }

    /* 奥义第二段 / 虫群爆发等额外伤害结算（不参与追击/反击/额外行动） */
    applyBonusHit(actor, sk, t, powerMul, tag) {
      const state = this.state;
      if (!t || !t.alive) return '';
      if (Core.hasStatus(t, 'evade')) {
        Core.removeStatus(t, 'evade');
        this.floaterUnit(t, '闪避!', '#8fe6ff', { size: 24 });
        return `${t.name} 闪避${tag}`;
      }
      if (Core.rollDodge(t, Math.random())) {
        this.spawnFx({ proc: 'mist', color: '#cfe4f0', size: 112, dur: 300 }, this.cx(t.x), MAP_Y + t.y * TILE + 28);
        this.floaterUnit(t, '闪避!', '#bcd6e8', { size: 24 });
        return `${t.name} 闪避（雾隐）`;
      }
      if (t.isClone && !t.isKibaClone) {
        const pst = Core.hasStatus(t, 'waterPrison');
        Core.killUnit(t, state);
        if (pst) { const rel = Core.releasePrison(state, pst.casterUid); if (rel.changed) this.onPrisonBreak(rel, pst.role === 'caster' ? 'down' : 'targetDown'); }
        this.onUnitDeath(t, actor);
        return `${t.name} 被${tag}击中，${t.isWaterClone ? '化作水花消散' : '砰地消散'}`;
      }
      const pv = Core.previewDamage(state, actor, t, sk, powerMul);
      const crit = Math.random() * 100 < pv.critChance;
      const dmg = Core.calcDamage(state, actor, t, sk, { powerMul, roll: Math.random(), crit });
      const r = Core.applyDamage(t, dmg, state);
      this.flushRageFx(t);
      if (!t.isWall) {
        if (actor.team === 'ally') {
          state.stats.damageDealt += r.total;
          state.stats.byUnit[actor.uid] = (state.stats.byUnit[actor.uid] || 0) + r.total;
        } else state.stats.damageTaken += r.total;
      }
      const color = (t.isWall || t.isDummy) ? (crit ? '#ffe0a0' : '#f0d090') : (actor.team === 'ally' ? (crit ? '#ffd166' : '#ffffff') : (crit ? '#ffb347' : '#ff9a9a'));
      this.floaterUnit(t, (crit ? '暴击 ' : '') + r.total + (r.absorbed ? ' 盾-' + r.absorbed : ''), color, { size: crit ? 30 : 24, crit });
      if (crit) { AudioMan.play('synth_crit'); this.screenShake(6, 200); } else AudioMan.play('synth_hit', 0.85);
      if (t.isDummy) t.hitT = this.now();
      let note = `${tag} ${t.name} -${r.total}${crit ? ' 暴击!' : ''}${r.absorbed ? `（护盾吸收${r.absorbed}）` : ''}`;
      if (t.hp <= 0) {
        const pst = Core.hasStatus(t, 'waterPrison');
        Core.killUnit(t, state);
        if (pst) { const rel = Core.releasePrison(state, pst.casterUid); if (rel.changed) this.onPrisonBreak(rel, pst.role === 'caster' ? 'down' : 'targetDown'); }
        this.onUnitDeath(t, actor);
        if (t.isWall && t.shieldPairUid) {
          const pw = state.units.find(w => w.uid === t.shieldPairUid && w.alive);
          if (pw) { pw._silentBreak = true; Core.killUnit(pw, state); this.onUnitDeath(pw, actor); }
        }
        note += t.isWall ? ' 被击碎' : ' 倒下';
      } else if (t.alive && t.sprite && t.sprite.hurt && ASSET_META[t.sprite.hurt]) {
        const hm = ASSET_META[t.sprite.hurt];
        t.hurt = { name: t.sprite.hurt, t0: this.now(), dur: Math.max(280, this.stripDuration(hm) * 1000 + 40) };
      }
      return note;
    }

    /* 手鞠「风遁·疾风」：周围一圈敌人击退 1 格；周围队友（含自己）获得敏捷（移动距离上升） */
    async performFanGust(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_fire2', 1);
      this.screenShake(5, 180);
      await this.sleep(180);
      // 脚下卷起一圈小型旋风
      const meta = ASSET_META['fx_tornado'];
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      const w = 116, h = Math.round(w * ((meta && meta.h / meta.w) || 1.82));
      this.spawnFx({ id: 'fx_tornado', size: w, yOff: 8 - Math.round(h / 2), dur: 300, alpha: 0.75, shake: 3 }, acx, abase, false);
      await this.sleep(100);
      // 风遁吹散范围内的烟雾弹浓烟
      const blown = Core.blowSmoke(state, actor, sk.radius || 2);
      for (const z of blown) this.spawnFx({ id: 'fx_smoke', size: 150, yOff: -6, dur: 520, alpha: 0.6 }, this.cx(z.x), this.baseY(z.y) - 20, false);
      if (blown.length) this.addLog(`🌬 ${actor.name} 的风遁吹散了 ${blown.length} 处浓烟！`, '#b8f4e8');
      const out = Core.applyFanGust(state, actor, sk);
      for (const k of out.knocked) {
        this.floaterUnit(k.unit, '击退!', '#cfe8ff', { size: 20 });
        this.addLog(`${k.unit.name} 被疾风击退 ${k.moved} 格。`, '#bcd6e8');
      }
      const val = (sk.buffs && sk.buffs[0] && sk.buffs[0].value) || 0;
      for (const a of out.buffed) {
        this.floaterUnit(a, '敏捷!', '#8fe8d0', { size: 20 });
      }
      if (out.buffed.length) {
        AudioMan.play('synth_buff', 0.7);
        this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ ${out.buffed.map(a => a.name).join('、')} 获得敏捷提升（移动 +${val}）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      } else {
        this.addLog(`${actor.name}「${sk.name}」卷起一阵疾风。`, C.muted);
      }
      await this.sleep(180);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 我爱罗「砂缚柩」：结印 → 目标脚下沙子升起包裹目标（fx_sand_coffin）→ 附加 3 回合砂缚柩状态 */
    async performSandCoffin(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'sfx_slam', 0.95);
      await this.sleep(150);
      const cm = ASSET_META['fx_sand_coffin'];
      const cw = 140, chh = Math.round(cw * ((cm && cm.h / cm.w) || 0.892));
      this.spawnFx({ id: 'fx_sand_coffin', size: cw, yOff: 27 - Math.round(chh / 2), dur: 850, alpha: 0.96 }, tcx, tcy, false);
      this.screenShake(5, 220);
      await this.sleep(280);
      if (t.alive) {
        const st = Core.startSandCoffin(state, actor, t, sk);
        if (st) st.t0 = this.now();
        this.floaterUnit(t, '砂缚!', sk.color || '#e8c98a', { size: 22, dy: -8 });
        AudioMan.play('synth_debuff', 0.55);
        this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ 沙子升起将 ${t.name} 包裹禁锢（2 回合后升空碾碎）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      }
      await this.sleep(480);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 我爱罗「砂之手里剑」：结印 → 3 枚砂之手里剑依次投掷命中（3 段独立判定） */
    async performGaaraShuriken(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      const acx = this.cx(actor.x), acy = MAP_Y + actor.y * TILE + 28;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_shuriken', 1);
      await this.sleep(150);
      const powers = Core.hitPowers(res.hits[0]);
      const n = Math.max(1, powers.length);
      let hitInfo = {};
      for (let k = 0; k < n; k++) {
        const from = { x: acx + (actor.facing || 1) * 12, y: acy - 10 + (k - 1) * 4 };
        const to = { x: tcx + (k - 1) * 12, y: tcy - 8 + (k - 1) * 6 };
        this.shots.push({ proc: 'sand_shuriken', from: from, to: to, t0: this.now(), dur: 210, spin: k % 2 ? -1 : 1 });
        AudioMan.play('synth_shuriken', 0.55);
        await this.sleep(115);
        if (t.alive) {
          this.spawnFx({ proc: 'slam', color: '#e8cf9a', size: 68, yOff: -8, dur: 260 }, to.x, to.y, false);
          hitInfo = this.applySkillEffects(actor, sk, res, { tx: tx, ty: ty, tick: k });
        }
        if (!t.alive) break;
        await this.sleep(70);
      }
      if (!opts.noCounter && !state.over && t && t.alive && !t.isWall && !t.isDummy && t.team !== actor.team && !hitInfo.primaryEvaded && !Core.hasStatus(t, 'stun') && !Core.hasStatus(t, 'waterPrison') && !this.shadowLocksAction(t)) {
        const cRange = 1 + (Core.hasStatus(t, 'counterUp') ? 1 : 0);
        if (Core.dist(t, actor) <= cRange) {
          await this.sleep(180);
          await this.performCounter(t, actor);
        }
      }
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 我爱罗「守鹤之盾」：结印 → 指定位置沙尘凝聚（fx_sand_shield）→ 生成上下两格共享血量的守鹤之盾 */
    async performShukakuShield(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const pair = res.wallPair;
      if (!pair) return;
      if (pair.bottom.x > actor.x) actor.facing = 1; else if (pair.bottom.x < actor.x) actor.facing = -1;
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'sfx_slam', 1);
      await this.sleep(170);
      const bcx = this.cx(pair.bottom.x), bcy = MAP_Y + pair.bottom.y * TILE + 28;
      const sm = ASSET_META['fx_sand_shield'];
      const sw = 300, shh = Math.round(sw * ((sm && sm.h / sm.w) || 0.757));
      this.spawnFx({ id: 'fx_sand_shield', size: sw, yOff: 27 - Math.round(shh / 2), dur: 620, alpha: 0.96 }, bcx, bcy, false);
      this.screenShake(6, 260);
      AudioMan.play('synth_clone2', 0.55);
      await this.sleep(260);
      const baseSk = Object.assign({}, sk, { wallName: sk.wallName || '守鹤之盾' });
      const wallTop = Core.spawnWall(state, actor, pair.top.x, pair.top.y, Object.assign({}, baseSk, { wallSprite: 'fx_shukaku_shield_a' }));
      const wallBot = Core.spawnWall(state, actor, pair.bottom.x, pair.bottom.y, Object.assign({}, baseSk, { wallSprite: 'fx_shukaku_shield_b' }));
      const brk = { id: 'fx_sand_burst', size: 174, yOff: -8, shake: 6 };
      for (const w of [wallTop, wallBot]) {
        w.key = 'shukaku_shield'; w.name = sk.wallName || '守鹤之盾'; w.title = '守鹤之盾 · 可破坏障碍';
        w.portrait = actor.portrait || 'gaara'; w.breakFx = Object.assign({}, brk);
      }
      wallTop.wallPart = 'top'; wallBot.wallPart = 'bottom';
      wallTop.shieldGroup = sk.id; wallBot.shieldGroup = sk.id;
      wallTop.shieldPairUid = wallBot.uid; wallBot.shieldPairUid = wallTop.uid;
      wallTop.ownerUid = actor.uid; wallBot.ownerUid = actor.uid;
      wallTop.ownerKey = actor.key; wallBot.ownerKey = actor.key;
      this.floaterAt(bcx, this.baseY(pair.top.y) - 96, '守鹤之盾!', '#e8cf9a', { size: 22, dy: -6 });
      this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ 升起守鹤之盾（生命 ${wallTop.hp}），占据上下两格阻挡通行与直线攻击`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      await this.sleep(320);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 我爱罗「奥义·沙暴送葬」：奥义特写 → 结印 → 目标位置释放沙暴（fx_sand_burial，位置/大小保持不变）+ 沙暴范围伤害 + 沙地残留 1 回合 + 命中敌人被掩埋 */
    async performSandBurial(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const center = res.center || { x: actor.x, y: actor.y };
      const tx = center.x, ty = center.y;
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const cutinId = (actor.key === 'gaara_beast' && sk.cutinBeast) ? sk.cutinBeast : sk.cutin;
      if (cutinId && !opts.isCounter) await this.playCutin(cutinId, actor);
      actor.hurt = null;
      const strip = (this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle);
      actor.anim = ASSET_META[strip] ? { name: strip, t0: this.now(), loop: false, hold: true } : null;
      AudioMan.play(sk.sound || 'sfx_slam', 1);
      const sm = ASSET_META[strip];
      const stripMs = sm ? this.stripDuration(sm) * 1000 : 500;
      await this.sleep(Math.max(260, Math.round(stripMs * 0.8)));
      const bm = ASSET_META['fx_sand_burial'];
      const bw = (sk.fx && sk.fx.size) || 600, bh = Math.round(bw * ((bm && bm.h / bm.w) || 0.55));
      const bdur = this.fxDuration({ id: 'fx_sand_burial' });
      // 沙暴特效整体居中于范围中心格后，再向上移动约 2 格（较上一版下移 1 格；范围判定不变），大小保持 600
      this.spawnFx({ id: 'fx_sand_burial', size: bw, yOff: 4 - 2 * TILE, dur: bdur, alpha: 0.97 }, tcx, tcy, false);
      AudioMan.play('synth_fire2', 0.9);
      this.screenShake(8, 460);
      await this.sleep(600);
      this.applySkillEffects(actor, sk, res, { tx: tx, ty: ty });
      await this.sleep(680);
      if (actor.anim && actor.anim.name === strip) actor.anim = null;
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 李洛克「八门遁甲·开」：逐门开启（开门→休门→生门→伤门→杜门），无冷却且保留当前行动 */
    async performEightGates(actor, sk, res, opts) {
      const state = this.state;
      actor.hurt = null;
      const strip = this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle;
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_buff', 1);
      await this.sleep(160);
      const out = Core.openGate(state, actor, sk);
      if (!out.ok) {
        this.addLog(`${actor.name} 的${out.reason}。`, C.muted);
        return;
      }
      actor._noMoveThisTurn = true;
      const isFifth = out.next >= 5;
      const col = isFifth ? '#ffb347' : '#a8ff9a';
      this.spawnFx({ proc: 'slam', color: col, size: isFifth ? 180 : 120, yOff: -8, dur: 380, shake: isFifth ? 9 : 4 }, this.cx(actor.x), MAP_Y + actor.y * TILE + 28, false);
      AudioMan.play(isFifth ? 'sfx_slam' : 'synth_buff', isFifth ? 0.9 : 0.7);
      this.floaterUnit(actor, '八门·' + out.floor + '!', col, { size: isFifth ? 24 : 20, dy: -12, crit: isFifth });
      if (out.selfDamage > 0) this.floaterUnit(actor, '-' + out.selfDamage, '#ff9a7a', { size: 18, dy: 16, delay: 170 });
      this.addLog(`🚪 ${actor.team === 'ally' ? '我' : '敌'} ${actor.name}开启八门遁甲第${out.next}门「${out.floor}」：伤害 +${Math.round(out.atkInc * 100)}%（累计 +${Math.round(out.atkBonus * 100)}%）${out.critInc ? `、暴击 +${out.critInc}%` : ''}，自伤 ${out.selfDamage} 点${isFifth ? `；进入杜门状态：之后每回合持续扣血 ${out.drain} 点，奥义变为「奥义·里莲华」` : ''}`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      if (isFifth) this.screenShake(8, 260);
      await this.sleep(260);
    }

    /* 李洛克「木叶旋风」：瞬移至敌人格踢击，击退敌人 1 格并留在敌人原格 */
    async performLeeWhirlwind(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const oldT = { x: t.x, y: t.y };
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      if (oldT.x > actor.x) actor.facing = 1; else if (oldT.x < actor.x) actor.facing = -1;
      actor.hurt = null;
      const strip = this.skillStrip(actor, sk) || actor.sprite.cast || actor.sprite.idle;
      if (ASSET_META[strip]) actor.anim = { name: strip, t0: this.now(), loop: false };
      // 瞬移前先用 pose 把李洛克画在目标格上（top:true 保证盖在敌人上方），命中后真正换位
      this.poses[actor.uid] = { cx: this.cx(oldT.x), baseY: this.baseY(oldT.y), top: true, facing: actor.facing };
      this.spawnFx({ id: 'fx_smoke', size: 100, dur: 260, alpha: 0.85, yOff: -16 }, acx, abase, false);
      this.spawnFx({ id: 'fx_smoke', size: 110, dur: 260, alpha: 0.75, yOff: -16 }, this.cx(oldT.x), this.baseY(oldT.y), false);
      AudioMan.play(sk.sound || 'synth_slash', 1);
      await this.sleep(170);
      const skEff = Object.assign({}, sk, { knockback: 0 });
      this.applySkillEffects(actor, skEff, res, { tx: oldT.x, ty: oldT.y });
      const sw = Core.leeWhirlwindSwap(state, actor, t, sk.knockback || 1);
      delete this.poses[actor.uid];
      if (sw.swapped) {
        if (sw.moved > 0) {
          this.floaterUnit(t, '击退!', '#cfe8ff', { size: 18, dy: -6 });
          this.addLog(`🌀 ${actor.name}「${sk.name}」瞬移至敌人位置将其击退 ${sw.moved} 格，自己留在原目标格（${oldT.x},${oldT.y}）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        } else {
          this.addLog(`🌀 ${actor.name}「${sk.name}」瞬移踢击击倒 ${t.name}，自己落在其原位置（${oldT.x},${oldT.y}）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        }
      } else {
        this.addLog(`🌀 ${actor.name}「${sk.name}」瞬移踢击，但 ${t.name} 身后被挡住，未能击退/换位。`, C.muted);
      }
      this.screenShake(4, 180);
      await this.sleep(220);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 李洛克「动力前奏曲」：瞬移至敌人面前，飞踹（第一段）→ 二段旋风踢（第二段） */
    async performLeeShippu(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      // 瞬移到敌人面前的相邻空格（优先敌人朝向正前方，否则最近相邻空格）
      const stage = Core.findPrisonStage(state, actor, t);
      if (stage && (stage.x !== actor.x || stage.y !== actor.y)) {
        this.spawnFx({ id: 'fx_smoke', size: 100, dur: 250, alpha: 0.85, yOff: -16 }, this.cx(actor.x), this.baseY(actor.y), false);
        actor.x = stage.x; actor.y = stage.y;
        this.spawnFx({ id: 'fx_smoke', size: 100, dur: 250, alpha: 0.8, yOff: -16 }, this.cx(actor.x), this.baseY(actor.y), false);
      }
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      actor.hurt = null;
      const stripA = this.skillStrip(actor, sk) || actor.sprite.attack || actor.sprite.idle;
      const stripB = (sk.strip2 && ASSET_META[sk.strip2]) ? sk.strip2 : stripA;
      if (ASSET_META[stripA]) actor.anim = { name: stripA, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_slash', 1);
      await this.sleep(150);
      this.spawnFx({ proc: 'slash', color: '#c8ffc0', size: 130, yOff: -8 }, this.cx(tx), MAP_Y + ty * TILE + 26, false);
      let hitInfo = this.applySkillEffects(actor, sk, res, { tx: tx, ty: ty, tick: 0 });
      if (t.alive) {
        this.screenShake(4, 160);
        if (ASSET_META[stripB]) actor.anim = { name: stripB, t0: this.now(), loop: false };
        await this.sleep(220);
        this.spawnFx({ proc: 'slash', color: '#e6ffe0', size: 150, yOff: -8, shake: 5 }, this.cx(tx), MAP_Y + ty * TILE + 26, false);
        hitInfo = this.applySkillEffects(actor, sk, res, { tx: tx, ty: ty, tick: 1 });
        await this.sleep(180);
      } else {
        await this.sleep(180);
      }
      if (!opts.noCounter && !state.over && t && t.alive && !t.isWall && !t.isDummy && t.team !== actor.team && !hitInfo.primaryEvaded && !Core.hasStatus(t, 'stun') && !Core.hasStatus(t, 'waterPrison') && !this.shadowLocksAction(t)) {
        const cRange = 1 + (Core.hasStatus(t, 'counterUp') ? 1 : 0);
        if (Core.dist(t, actor) <= cRange) {
          await this.sleep(170);
          await this.performCounter(t, actor);
        }
      }
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 李洛克「奥义·表莲华」：特写 → 原地瞬移消失 → 敌人面前上踢浮空 → 空中绷带包裹 → 循环坠落.gif 下坠 → 落地重击（敌人高伤+击退，小李反伤） */
    async performLeeTable(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tbase = this.baseY(ty);
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const face = tx > actor.x ? 1 : (tx < actor.x ? -1 : (actor.facing || 1));
      if (sk.cutin && !opts.isCounter) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const powers = Core.hitPowers(res.hits[0]);
      // 1) 原地瞬移消失（表莲华瞬移.gif）
      actor._invisible = true;
      this.spawnAnchoredFx('fx_lee_vanish', acx, abase, 2.0, { dur: 1020, alpha: 0.96 });
      AudioMan.play('synth_clone', 0.8);
      await this.sleep(620);
      // 2) 出现在敌人面前一脚踢飞（表莲华上踢.gif）
      this.spawnAnchoredFx('fx_lee_kickup', tcx, tbase, 2.0, { dur: 1050, alpha: 0.96 });
      AudioMan.play('synth_slash', 1);
      await this.sleep(250);
      this.applySkillEffects(actor, sk, res, { tx: tx, ty: ty, tick: 0 });
      const airY = tbase - 96;
      if (t.alive) {
        this.floaterUnit(t, '浮空!', '#ffe08a', { size: 18, dy: -44 });
        this.poses[t.uid] = { cx: tcx, baseY: tbase - 78, facing: t.facing };
        this.screenShake(5, 180);
      }
      await this.sleep(330);
      // 3) 瞬移至空中敌人处用绷带包裹（表连华包裹.gif）
      if (t.alive) t._invisible = true;
      this.spawnAnchoredFx('fx_lee_wrap', tcx, airY, 2.0, { dur: 570, alpha: 0.97 });
      await this.sleep(560);
      // 4) 连同敌人一起坠向地面（坠落.gif 循环播放 + 位置下坠）
      this.fallingFx = { id: 'fx_lee_fall', x: tcx, fromY: airY, toY: tbase, t0: this.now(), dur: 680, scale: 2.0 };
      await this.sleep(680);
      this.fallingFx = null;
      // 5) 触地：双方被击飞；敌人高额伤害（第2段）+ 击退 1 格，小李受到 8 点反伤
      if (t.alive) { t._invisible = false; delete this.poses[t.uid]; }
      actor._invisible = false;
      this.spawnFx({ proc: 'slam', color: '#ffe3b0', size: 230, yOff: -8, shake: 10, dur: 420 }, tcx, tbase - 12, false);
      this.screenShake(10, 320);
      AudioMan.play('sfx_slam', 1);
      const skEff = Object.assign({}, sk, { knockback: 0 });
      this.applySkillEffects(actor, skEff, res, { tx: tx, ty: ty, tick: 1 });
      if (t.alive) {
        const pk = Core.pushUnit(state, t, actor.x, actor.y, 1);
        if (pk.moved > 0) {
          this.floaterUnit(t, '击飞!', '#ffd166', { size: 20 });
          this.addLog(`${t.name} 被表莲华落地冲击击飞 ${pk.moved} 格。`, '#ffd166');
        }
        if (Core.hasStatus(t, 'stun')) this.addLog(`🌀 ${t.name} 被表莲华的终结重击震晕，眩晕 1 回合！`, '#c9b6ff');
      }
      const selfDmg = 8;
      const before = actor.hp;
      actor.hp = Math.max(1, actor.hp - selfDmg);
      const lost = before - actor.hp;
      if (lost > 0) {
        this.floaterUnit(actor, '反伤 -' + lost, '#ff9a7a', { size: 18, dy: 12 });
        this.addLog(`💥 表莲华落地冲击：${actor.name}受到 ${lost} 点反伤。`, '#ffb08a');
      }
      this.lunges[actor.uid] = { dx: -face * 26, dy: -8, t0: this.now(), dur: 380 };
      await this.sleep(420);
      if (powers.length < 2) { /* powers only used for count */ }
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 李洛克「奥义·里莲华」（杜门形态）：特写 → 里莲华瞬移.gif 蓄力消失 → 里莲花演出.gif 全套演出；6 段伤害 */
    async performLeeRin(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tbase = this.baseY(ty);
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      if (sk.cutin && !opts.isCounter) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const powers = Core.hitPowers(res.hits[0]);
      // 1) 蓄力后原地瞬移消失（里莲华瞬移.gif：0-35 蓄力/爆气，36 起绿影瞬移，38+ 烟雾）
      actor._invisible = true;
      this.spawnAnchoredFx('fx_lee_rin_vanish', acx, abase, 2.0, { dur: 1500, alpha: 0.97 });
      AudioMan.play('synth_buff', 0.85);
      await this.sleep(1160);
      // 2) 全套里莲华演出（里莲花演出.gif，1680ms；按 2.0 倍像素显示，与其他角色/GIF 统一尺寸）
      this.spawnAnchoredFx('fx_lee_rin_show', tcx, tbase, 2.0, { dur: 1680, alpha: 0.97 });
      AudioMan.play('synth_slash', 1);
      // 伤害节点：0 上踢（160ms），1-4 连续瞬移攻击（600/720/840/960ms），5 绷带拉近终结（1380ms）
      const tickTimes = [160, 600, 720, 840, 960, 1380];
      let prev = 0;
      for (let k = 0; k < powers.length && k < tickTimes.length; k++) {
        await this.sleep(tickTimes[k] - prev);
        prev = tickTimes[k];
        if (!t.alive) continue;
        if (k === 0) {
          this.poses[t.uid] = { cx: tcx, baseY: tbase - 58, facing: t.facing };
          this.floaterUnit(t, '击飞!', '#ffe08a', { size: 18, dy: -38 });
          this.spawnFx({ proc: 'slash', color: '#f0fff0', size: 130, yOff: -34, shake: 4 }, tcx, tbase - 20, false);
        } else if (k < 5) {
          this.spawnFx({ proc: 'slash', color: k % 2 ? '#e8fff0' : '#fff6c8', size: 150, yOff: -52 - (k % 2) * 16, shake: 4 }, tcx, tbase - 30, false);
        } else {
          this.spawnFx({ proc: 'slam', color: '#ffe0a8', size: 215, yOff: -6, shake: 10, dur: 420 }, tcx, tbase - 10, false);
          this.screenShake(9, 300);
          AudioMan.play('sfx_slam', 1);
        }
        this.applySkillEffects(actor, sk, res, { tx: tx, ty: ty, tick: k });
      }
      await this.sleep(320);
      if (this.poses[t.uid]) delete this.poses[t.uid];
      actor._invisible = false;
      await this.sleep(120);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 落地/下坠循环特效：李洛克表莲华下坠阶段循环播放 坠落.gif 并从空中移动到地面 */
    drawFallingFx(ctx, now) {
      const f = this.fallingFx;
      if (!f) return;
      const meta = ASSET_META[f.id], img = Assets.get('fx:' + f.id);
      if (!meta || !img) { this.fallingFx = null; return; }
      const age = now - f.t0;
      if (age >= f.dur) { this.fallingFx = null; return; }
      const p = clamp(age / f.dur, 0, 1);
      const y = lerp(f.fromY, f.toY, p * p);
      const sc = f.scale || 2.5;
      const w = meta.w * sc, h = meta.h * sc;
      let frame = 0;
      if (meta.n > 1) {
        const durMs = this.stripDuration(meta) * 1000;
        const a = durMs > 0 ? (age % durMs) : 0;
        frame = this.stripFrame(meta, a / 1000, false);
      }
      const ax = meta.anchor ? meta.anchor[0] : meta.w / 2;
      const ay = meta.anchor ? meta.anchor[1] : meta.h;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, Math.round(f.x - ax * sc), Math.round(y - ay * sc), Math.round(w), Math.round(h));
      ctx.restore();
    }

    /* 沙暴送葬：回合结束时沙地倒计时；若有沙地到期，先播放渐变消失再解除掩埋状态让敌人现身 */
    async processSandZoneFade() {
      const state = this.state;
      const evs = Core.tickSandZones(state);
      if (!evs.length) return;
      const now = this.now();
      const revealed = [];
      for (const e of evs) {
        if (e.expired) {
          e.zone.fadeT0 = now; e.zone.fadeDur = 520;
          this.fadingZones.push(e.zone);
          for (const u of e.revealed) { u._sandRevealAt = now + 520; revealed.push(u); }
        }
      }
      this.addLog('🏜 沙暴渐渐散去……', '#d8c090');
      await this.sleep(520);
      for (const u of revealed) {
        u._sandRevealAt = null;
        if (u.alive) {
          this.floaterUnit(u, '现身!', '#e8cf9a', { size: 18 });
          this.addLog(`${u.name} 从散去的沙子中重新现身。`, '#e8d4a0');
        }
      }
      this.fadingZones = [];
      this.addLog('沙地恢复通行。', '#d8c090');
    }

    /* 乌鸦「奥义·鸦羽乱舞」：特写 → 跃向相邻敌人，旋转多段攻击（4 段独立判定） */
    async performKarasuUlt(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tbase = this.baseY(ty);
      const acx = this.cx(actor.x), abase = this.baseY(actor.y);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const face = tx > actor.x ? 1 : (tx < actor.x ? -1 : (actor.facing || 1));
      if (sk.cutin && !opts.isCounter) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      const hitPowers = Core.hitPowers(res.hits[0]);
      const nTicks = hitPowers.length;
      AudioMan.play(sk.sound || 'synth_slash', 1);
      this.spawnFx({ id: 'fx_smoke', size: 72, dur: 220, alpha: 0.82 }, acx, abase - 24, false);
      this.poses[actor.uid] = { cx: tcx, baseY: tbase, groundCx: tcx, groundBaseY: tbase, facing: face, top: true };
      actor.anim = { name: 'karasu_ult', t0: this.now(), loop: false };
      const start = this.now();
      await this.sleep(260);
      let evadedAny = false;
      for (let k = 0; k < nTicks; k++) {
        if (!t.alive) break;
        if (sk.fx) this.spawnFx(Object.assign({}, sk.fx, { size: 120 + (k % 2) * 18, shake: 3 }), tcx, tbase - 42, tx < actor.x);
        AudioMan.play('synth_slash', 0.85);
        const hi = this.applySkillEffects(actor, sk, res, { tx, ty, tick: k });
        if (hi && hi.primaryEvaded) evadedAny = true;
        this.screenShake(3, 120);
        const gap = k === nTicks - 1 ? 70 : 52;
        await this.sleep(gap);
      }
      const elapsed = this.now() - start;
      const um = ASSET_META['karasu_ult'];
      const dur = um ? this.stripDuration(um) * 1000 : 700;
      if (elapsed < dur) await this.sleep(Math.min(320, dur - elapsed));
      delete this.poses[actor.uid];
      actor.anim = null;
      this.spawnFx({ id: 'fx_smoke', size: 66, dur: 200, alpha: 0.72 }, acx, abase - 24, false);
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
      if (!opts.noCounter && !state.over && !evadedAny) {
        const prim = res.hits[0].unit;
        if (prim && prim.alive && !prim.isWall && !prim.isDummy && prim.team !== actor.team && !Core.hasStatus(prim, 'stun') && !Core.hasStatus(prim, 'waterPrison') && !this.shadowLocksAction(prim)) {
          const cRange = 1 + (Core.hasStatus(prim, 'counterUp') ? 1 : 0);
          if (Core.dist(prim, actor) <= cRange) {
            await this.sleep(220);
            await this.performCounter(prim, actor);
          }
        }
      }
    }

    // 影子秘术禁锢：被影子模仿术 / 影缝之术 / 影子扩张术禁锢的单位无法行动，也不能反击
    shadowLocksAction(u) {
      if (!u) return false;
      return !!(Core.isShadowBound(u) || Core.isStitchTarget(u) || Core.shadowExpandHolding(this.state, u));
    }

    // 统一反击资格判定：被任何禁锢技能控制的角色、以及倍化之术巨大化中的丁次都不自动反击
    canCounter(defender, attacker) {
      return Core.canCounter(this.state, defender, attacker);
    }

    async performCounter(defender, attacker) {
      if (!this.canCounter(defender, attacker)) return;
      if (this.shadowLocksAction(defender)) return;
      const basic = SKILLS[defender.basic];
      const res = {
        valid: true, center: { x: attacker.x, y: attacker.y }, heal: 0,
        hits: [{ unit: attacker, powerMul: 0.6, primary: true }],
        tiles: [{ x: attacker.x, y: attacker.y }],
      };
      this.floaterUnit(defender, '反击！', '#ffd166', { size: 20, dy: -6 });
      defender.hurt = null;
      await this.performSkill(defender, basic, res, { isCounter: true, noCounter: true });
    }

    /* 水牢术：移动到敌人正前方一格 → 结印 → 圆形水球困住敌人 3 回合 */
    async performPrison(actor, sk, res, opts) {
      opts = opts || {};
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      const stage = res.stage || { x: actor.x, y: actor.y };
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      // 若不在敌人正前方，先滑步到正前方一格
      if (stage.x !== actor.x || stage.y !== actor.y) {
        actor.hurt = null;
        const mv = actor.sprite && actor.sprite.move;
        if (mv && ASSET_META[mv]) actor.anim = { name: mv, t0: this.now(), loop: true };
        const fx0 = actor.x, fy0 = actor.y;
        actor.x = stage.x; actor.y = stage.y;
        this.moves[actor.uid] = { fx: fx0, fy: fy0, tx: stage.x, ty: stage.y, t0: this.now(), dur: 250, smooth: true };
        AudioMan.play('synth_click', 0.45);
        await this.sleep(255);
        delete this.moves[actor.uid];
        actor.anim = null;
      }
      if (t.x > actor.x) actor.facing = 1; else if (t.x < actor.x) actor.facing = -1;
      // 水牢之术动作（之后由 drawUnit 的 prison 分支停在最后一帧）
      const stripName = (sk.strip && ASSET_META[sk.strip]) ? sk.strip : null;
      actor.hurt = null;
      if (stripName) actor.anim = { name: stripName, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'sfx_water', 1);
      const stripDur = stripName ? this.stripDuration(ASSET_META[stripName]) * 1000 : 420;
      const impactMs = sk.fx && sk.fx.impactMs != null ? sk.fx.impactMs : Math.min(300, stripDur * 0.6);
      await this.sleep(impactMs);
      // 命中瞬间：水花爆开 + 水球生成
      this.spawnFx(sk.fx || { id: 'fx_water', size: 185 }, tcx, tcy, false);
      this.screenShake(5, 200);
      this.applyPrisonEffects(actor, sk, res, { tx, ty });
      await this.sleep(Math.min(520, Math.max(220, stripDur - impactMs + 140)));
      if (sk.cd) actor.cooldowns[sk.id] = sk.cd + 1;
    }

    /* 万蛇罗之阵：大蛇丸趴下（万蛇罗动作）→ 动作执行到最后一帧时从口中喷出万蛇罗特效 →
       人物保持最后一帧直到特效播放完毕；扇形范围伤害按点击的轴线方向结算 */
    async performFan(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const dir = res.dir || { x: 1, y: 0 };
      const stripName = (sk.strip && ASSET_META[sk.strip]) ? sk.strip : 'orochimaru_manda';
      if (dir.x > 0) actor.facing = 1; else if (dir.x < 0) actor.facing = -1;
      actor.hurt = null;
      const am = ASSET_META[stripName];
      actor.anim = { name: stripName, t0: this.now(), loop: false, hold: true };
      AudioMan.play(sk.sound || 'synth_manda', 1);
      // 等到「万蛇罗动作」进入最后一帧
      let lead = 0;
      if (am) {
        if (am.durs && am.durs.length > 1) lead = am.durs.slice(0, -1).reduce((a, b) => a + b, 0);
        else lead = Math.max(0, this.stripDuration(am) * 1000 * (am.n > 1 ? (am.n - 1) / am.n : 1));
      }
      await this.sleep(Math.max(80, lead + 10));
      // 特效从趴下的大蛇丸口中喷出（旋转/镜像对齐四个主方向）
      const acx = this.cx(actor.x), aBase = this.baseY(actor.y);
      const ox0 = acx + dir.x * 18, oy0 = aBase - 22 + dir.y * 22;
      const fxDef = Object.assign({}, sk.fx, { anchor: 'left-center' });
      fxDef.rot = dir.x !== 0 ? 0 : (dir.y < 0 ? -90 : 90);
      this.spawnFx(fxDef, ox0, oy0, dir.x === -1);
      const total = this.fxDuration(fxDef);
      const impact = fxDef.impactMs != null ? fxDef.impactMs : Math.min(900, total * 0.4);
      await this.sleep(impact);
      this.applySkillEffects(actor, sk, res, { tx: res.center.x, ty: res.center.y });
      // 人物保持最后一帧动作直到特效播放完毕
      await this.sleep(Math.max(120, total - impact + 60));
      actor.anim = null;
      if (sk.cd && !opts.isCounter) actor.cooldowns[sk.id] = sk.cd + 1;
      await this.sleep(100);
    }

    /* 通灵术·万蛇：奥义特写 → 忍术动作 → 烟雾中万蛇出现 → 张口撕咬 → 烟雾中消失 */
    async performManda(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const tx = res.center.x, ty = res.center.y;
      const tcx = this.cx(tx), tBase = this.baseY(ty);
      const facing = tx > actor.x ? 1 : (tx < actor.x ? -1 : actor.facing);
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);
      const stripName = (sk.strip && ASSET_META[sk.strip]) ? sk.strip : 'orochimaru_cast';
      actor.hurt = null;
      const castT0 = this.now();
      // hold:true —— 忍术动作播完后定格在最后一帧，直到通灵兽出现、撕咬、消失的整套演出结束
      actor.anim = { name: stripName, t0: castT0, loop: false, hold: true };
      AudioMan.play(sk.sound || 'synth_manda', 1);
      const castDur = ASSET_META[stripName] ? this.stripDuration(ASSET_META[stripName]) * 1000 : 660;
      // 1) 出现烟雾（影分身同款 fx_smoke，尺寸按万蛇 266×222 放大适配）
      await this.sleep(Math.min(240, castDur * 0.34));
      this.spawnFx({ id: 'fx_smoke', size: 330 }, tcx, tBase - 78, false);
      const t0 = this.now();
      const biteAt = t0 + 430;
      const endT = t0 + 1220;
      this.manda = { x: tx, y: ty, facing, t0, biteT: biteAt, endT };
      await this.sleep(biteAt - this.now());
      // 2) 咬合瞬间：震屏 + 伤害结算
      this.screenShake(9, 260);
      AudioMan.play('sfx_slam', 0.62);
      this.applySkillEffects(actor, sk, res, { tx, ty });
      // 3) 等咬合帧结束、躯体停留片刻
      await this.sleep(Math.max(120, endT - 240 - this.now()));
      // 4) 消失烟雾
      this.spawnFx({ id: 'fx_smoke', size: 330 }, tcx, tBase - 78, false);
      this.manda = null;
      // 注意：cast 动作是非循环动画，播完后 drawUnit 会把 actor.anim 置空，
      // 因此这里用提前保存的 castT0 计算等待时间，不能解引用 actor.anim（否则会抛异常导致回合卡在“忍者结印中”）
      await this.sleep(Math.max(260, castDur - (this.now() - castT0) + 120));
      actor.anim = null;
      if (sk.cd && !opts.isCounter) actor.cooldowns[sk.id] = sk.cd + 1;
      await this.sleep(120);
    }

    /* 日向宁次：回天 —— 播放旋转动作（素材自带金色旋风罩），在旋风成形时结算周围一圈伤害 */
    async performKaiten(actor, sk, res, opts) {
      opts = opts || {};
      const stripName = (sk.strip && ASSET_META[sk.strip]) ? sk.strip : 'neji_kaiten';
      actor.hurt = null;
      actor.anim = { name: stripName, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'sfx_slam', 1);
      const dur = ASSET_META[stripName] ? this.stripDuration(ASSET_META[stripName]) * 1000 : 900;
      const impact = sk.impactMs != null ? Math.min(sk.impactMs, dur * 0.6) : dur * 0.33;
      await this.sleep(impact);
      this.screenShake(5, 200);
      this.applySkillEffects(actor, sk, res, { tx: actor.x, ty: actor.y });
      await this.sleep(Math.max(140, dur - impact + 40));
      if (sk.cd && !opts.isCounter) actor.cooldowns[sk.id] = sk.cd + 1;
      await this.sleep(80);
    }

    /* 日向宁次：白眼状态下普攻追加连击 —— 先播普通攻击动作，掌击命中结算第 1 段（100%）；再接连击动作，命中结算第 2 段（55%）。两段独立判定暴击/闪避 */
    async performNejiCombo(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      const tcx = this.cx(tx), tcy = MAP_Y + ty * TILE + 28;
      const acx = this.cx(actor.x), acy = MAP_Y + actor.y * TILE + 28;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      actor.hurt = null;
      const first = (sk.strip && ASSET_META[sk.strip]) ? sk.strip : 'neji_attack';
      const combo = (sk.comboStrip && ASSET_META[sk.comboStrip]) ? sk.comboStrip : 'neji_combo';
      actor.anim = { name: first, t0: this.now(), loop: false };
      const dx = tcx - acx, dy = tcy - acy, d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(42, Math.max(18, d * 0.35));
      this.lunges[actor.uid] = { dx: dx / d * reach, dy: dy / d * reach * 0.5, t0: this.now(), dur: 360 };
      AudioMan.play(sk.sound || 'synth_slash', 1);
      const d1 = ASSET_META[first] ? this.stripDuration(ASSET_META[first]) * 1000 : 360;
      let evadedAny = false;
      // 第 1 段：掌击命中
      const impact1 = Math.min(170, Math.max(90, d1 * 0.42));
      await this.sleep(impact1);
      if (t.alive) {
        const hi1 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 0 });
        if (hi1 && hi1.primaryEvaded) evadedAny = true;
      }
      await this.sleep(Math.max(40, d1 - impact1 - 20));
      // 第 2 段：连击段（目标已倒下则不再追击）
      const d2 = ASSET_META[combo] ? this.stripDuration(ASSET_META[combo]) * 1000 : 800;
      if (t.alive) {
        actor.anim = { name: combo, t0: this.now(), loop: false };
        AudioMan.play('synth_slash', 0.9);
        const impact = Math.min(360, d2 * 0.38);
        await this.sleep(impact);
        this.screenShake(5, 180);
        if (t.alive) {
          const hi2 = this.applySkillEffects(actor, sk, res, { tx, ty, tick: 1 });
          if (hi2 && hi2.primaryEvaded) evadedAny = true;
        }
        await this.sleep(Math.max(120, d2 - impact + 40));
      } else {
        actor.anim = null;
        await this.sleep(120);
      }
      if (sk.cd && !opts.isCounter) actor.cooldowns[sk.id] = sk.cd + 1;
      // 反击（与普通近战一致）
      if (!opts.noCounter && !state.over && !evadedAny) {
        const prim = res.hits[0].unit;
        if (prim && prim.alive && !prim.isWall && !prim.isDummy && prim.team !== actor.team && !Core.hasStatus(prim, 'stun') && !Core.hasStatus(prim, 'waterPrison') && !this.shadowLocksAction(prim)) {
          const cRange = 1 + (Core.hasStatus(prim, 'counterUp') ? 1 : 0);
          if (Core.dist(prim, actor) <= cRange) {
            await this.sleep(220);
            await this.performCounter(prim, actor);
          }
        }
      }
    }

    /* 日向宁次 奥义·八卦六十四掌：特写 → 摆架势脚下展开太极八卦阵 → 瞬移到敌人身前 → 连续掌击 → 回到原位 */
    async performNeji64(actor, sk, res, opts) {
      opts = opts || {};
      const state = this.state;
      const t = res.hits[0].unit;
      const tx = t.x, ty = t.y;
      if (tx > actor.x) actor.facing = 1; else if (tx < actor.x) actor.facing = -1;
      const origCx = this.cx(actor.x), origBase = this.baseY(actor.y);
      if (sk.cutin && !opts.noCutin) await this.playCutin(sk.cutin, actor);
      actor.hurt = null;
      // 1) 摆好架势 + 脚下展开太极八卦阵（法阵画在角色下层）
      const castName = (sk.strip && ASSET_META[sk.strip]) ? sk.strip : 'neji_cast';
      actor.anim = { name: castName, t0: this.now(), loop: false, hold: true };
      AudioMan.play('synth_buff', 0.75);
      this.spawnFx({ id: 'fx_neji_bagua', size: 260, below: true }, origCx, origBase - 8, false);
      await this.sleep(560);
      // 2) 瞬移到敌人身前（选一个可站立的相邻格；只做视觉位置切换 poses，不改动实际坐标）
      const tries = [];
      if (actor.x < tx) tries.push({ x: tx - 1, y: ty }); else if (actor.x > tx) tries.push({ x: tx + 1, y: ty });
      if (actor.y < ty) tries.push({ x: tx, y: ty - 1 }); else if (actor.y > ty) tries.push({ x: tx, y: ty + 1 });
      tries.push({ x: tx - 1, y: ty }, { x: tx + 1, y: ty }, { x: tx, y: ty - 1 }, { x: tx, y: ty + 1 });
      let stand = null;
      for (const cdd of tries) {
        if (!Core.inBounds(state, cdd.x, cdd.y)) continue;
        if (!Core.terrainAt(state, cdd.x, cdd.y).passable) continue;
        const occ = Core.getUnitAt(state, cdd.x, cdd.y);
        if (occ && occ !== actor) continue;
        stand = cdd; break;
      }
      if (!stand) stand = { x: actor.x, y: actor.y };
      const standCx = this.cx(stand.x), standBase = this.baseY(stand.y);
      const faceT = stand.x < tx ? 1 : (stand.x > tx ? -1 : actor.facing);
      this.spawnFx({ id: 'fx_smoke', size: 72, dur: 240, alpha: 0.85 }, origCx, origBase - 24, false);
      this.poses[actor.uid] = { cx: standCx, baseY: standBase, groundCx: standCx, groundBaseY: standBase, facing: faceT };
      // 3) 连续攻击（64 Hit 动作条）—— 多段伤害：按 hitWeights 分 6 击逐掌结算，每击独立判定暴击/闪避
      const hitName = (sk.hitStrip && ASSET_META[sk.hitStrip]) ? sk.hitStrip : 'neji_64hit';
      actor.anim = { name: hitName, t0: this.now(), loop: false };
      AudioMan.play(sk.sound || 'synth_slash', 1);
      const hitDur = ASSET_META[hitName] ? this.stripDuration(ASSET_META[hitName]) * 1000 : 1650;
      const hitPowers = Core.hitPowers(res.hits[0]);
      const nTicks = hitPowers.length;
      const palmTxt = ['一掌!', '二掌!', '四掌!', '八掌!', '十六掌!', '六十四掌!'];
      const gaps = [90, 110, 130, 150, 190];
      const firstAt = Math.min(340, hitDur * 0.25);
      let evadedAny = false;
      let spent = 0;
      for (let k = 0; k < nTicks; k++) {
        const wait = k === 0 ? firstAt : (gaps[k - 1] != null ? gaps[k - 1] : 150);
        await this.sleep(wait);
        spent += wait;
        if (!t || !t.alive) continue;
        const big = k === nTicks - 1;
        const txt = palmTxt[k] || `第${k + 1}掌!`;
        this.spawnFx({ proc: 'slash', color: big ? '#ffffff' : '#dbe8ff', size: big ? 150 : 105, dur: big ? 240 : 190 },
          this.cx(t.x) + (Math.random() * 12 - 6), MAP_Y + t.y * TILE + 24 + (Math.random() * 8 - 4), false);
        this.floaterUnit(t, txt, big ? '#ffffff' : '#cfe4ff', { size: big ? 26 : 14, dy: big ? -16 : -10, dur: big ? 780 : 520 });
        if (big) { this.screenShake(9, 300); AudioMan.play('sfx_slam', 0.7); }
        else if (k === 0) this.screenShake(6, 200);
        const hi = this.applySkillEffects(actor, sk, res, { tx, ty, tick: k });
        if (hi && hi.primaryEvaded) evadedAny = true;
      }
      await this.sleep(Math.max(120, hitDur - spent + 30));
      delete this.poses[actor.uid];
      actor.anim = null;
      if (sk.cd && !opts.isCounter) actor.cooldowns[sk.id] = sk.cd + 1;
      // 反击（同普通近战：若目标仍存活且在近身范围）
      if (!opts.noCounter && !state.over && !evadedAny) {
        const prim = res.hits[0].unit;
        if (prim && prim.alive && !prim.isWall && !prim.isDummy && prim.team !== actor.team && !Core.hasStatus(prim, 'stun') && !Core.hasStatus(prim, 'waterPrison') && !this.shadowLocksAction(prim)) {
          const cRange = 1 + (Core.hasStatus(prim, 'counterUp') ? 1 : 0);
          if (Core.dist(prim, actor) <= cRange) {
            await this.sleep(220);
            await this.performCounter(prim, actor);
          }
        }
      }
      await this.sleep(80);
    }

    applyPrisonEffects(actor, sk, res) {
      const state = this.state;
      const t = res.hits[0].unit;
      const turns = sk.prisonTurns || 3;
      Core.startPrison(state, actor, t, turns, sk);
      const cst = Core.hasStatus(actor, 'waterPrison');
      const tst = Core.hasStatus(t, 'waterPrison');
      if (cst) cst.t0 = this.now();
      if (tst) tst.t0 = this.now();
      // 被困者：播放受击动作（若有），随后停在最后一帧
      t.anim = null;
      if (!t.isDummy && t.sprite && t.sprite.hurt && ASSET_META[t.sprite.hurt]) {
        const hm = ASSET_META[t.sprite.hurt];
        t.hurt = { name: t.sprite.hurt, t0: this.now(), dur: Math.max(260, this.stripDuration(hm) * 1000) };
      }
      this.floaterUnit(t, '水牢!', '#8fe0ff', { size: 24 });
      this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ 将 ${t.name} 困入水牢（${turns} 回合内双方无法行动；${actor.name}受到攻击时解除）`, actor.team === 'ally' ? '#bfeaff' : '#ffb0b0');
      AudioMan.play('sfx_slam', 0.55);
      return {};
    }

    onPrisonBreak(rel, reason) {
      if (!rel) return;
      const cn = rel.caster ? rel.caster.name : '施术者';
      const tn = rel.target ? rel.target.name : '目标';
      if (rel.target && rel.target.alive !== false) {
        const bx = this.cx(rel.target.x), by = MAP_Y + rel.target.y * TILE + 28;
        this.spawnFx({ id: 'fx_water', size: 150, yOff: 4 }, bx, by);
        this.floaterAt(bx, by - 42, reason === 'expired' ? '水牢解除' : '水牢破碎!', '#8fe0ff', { size: 20, dur: 1100 });
      }
      if (reason === 'expired') AudioMan.play('sfx_water', 0.6);
      else AudioMan.play('sfx_slam', 0.55);
      let msg;
      if (reason === 'struck') msg = `💥 ${cn}受到攻击，水牢术自动解除！${tn}恢复行动。`;
      else if (reason === 'down') msg = `💧 ${cn}倒下，水牢术解除，${tn}恢复行动。`;
      else if (reason === 'targetDown') msg = `💧 被水牢困住的${tn}倒下了，水牢术解除。`;
      else msg = `⏳ 水牢术持续时间结束，${tn}恢复行动。`;
      this.addLog(msg, '#8fe0ff');
    }

    onPrisonExpired(ex) { this.onPrisonBreak(ex, 'expired'); }

    cleanOrphanPrisons() {
      const state = this.state;
      const seen = {};
      for (const u of state.units.slice()) {
        const pst = Core.hasStatus(u, 'waterPrison');
        if (!pst || seen[pst.casterUid]) continue;
        seen[pst.casterUid] = true;
        const c = state.units.find(x => x.uid === pst.casterUid);
        const t = state.units.find(x => x.uid === pst.targetUid);
        if (!c || !c.alive || !t || !t.alive) {
          const rel = Core.releasePrison(state, pst.casterUid);
          if (rel.changed) this.onPrisonBreak(rel, (t && !t.alive) ? 'targetDown' : 'down');
        }
      }
    }

    applySkillEffects(actor, sk, res, info) {
      const state = this.state;
      const isCounter = !!(info && info.isCounter);
      // 多段攻击按段调用时（info.tick）：第 0 段重置闪避标记，后续段保留（任意一段被闪避都算 primaryEvaded）
      if (!info || info.tick == null || info.tick === 0) res._primaryEvaded = false;
      // ---- wall (土流壁)
      if (sk.type === 'wall') {
        const wall = Core.spawnWall(state, actor, res.wallAt.x, res.wallAt.y, sk);
        this.floaterUnit(wall, '土墙!', '#e0b478', { size: 22, dy: 4 });
        this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ 筑起${wall.name}（生命 ${wall.hp}），阻挡通行`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        AudioMan.play('sfx_slam', 0.7);
        return {};
      }
      // ---- summon (影分身之术 / 多重影分身之术 / 水分身)
      if (sk.type === 'summon') {
        const cap = sk.summonCount || 1;
        const expected = res.spawns ? res.spawns.length : Math.max(0, cap - Core.activeClonesOf(state, actor).length);
        const clones = Core.spawnClones(state, actor, sk, res.spawns);
        if (clones.length) {
          clones.forEach((clone, i) => {
            if (ASSET_META[clone.sprite.idle] && ASSET_META[clone.sprite.idle].n > 1) clone.anim = { name: clone.sprite.idle, t0: this.now() + i * 90, loop: true };
            this.floaterUnit(clone, (clone.cloneLabel || '影分身') + '!', clone.isWaterClone ? '#8fe0ff' : '#ffe08a', { size: 24, delay: i * 130 });
          });
          const short = clones.length < expected;
          this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ ${clones.length}个${clones[0].cloneLabel || '影分身'}在身旁现身，本回合即可行动一次！${short ? '（空位不足，少召唤了1个）' : ''}`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
          AudioMan.play(clones[0].isWaterClone ? 'sfx_water' : 'synth_clone2', 0.85);
        } else {
          this.addLog(`${actor.name} 周围没有空位，${sk.name}失败了。`, C.muted);
        }
        return {};
      }
      // ---- heal
      if (sk.type === 'heal') {
        const t = res.hits[0].unit;
        const healed = Core.applyHeal(t, res.heal);
        if (sk.cleanseBurn) Core.removeStatus(t, 'burn');
        if (sk.cleansePoison) Core.removeStatus(t, 'poison');
        if (actor.team === 'ally') state.stats.healed += healed;
        this.floaterUnit(t, '+' + healed, '#7df0a0', { size: 28 });
        this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ ${t.name} 恢复 ${healed} 生命`, '#8fe8a8');
        return {};
      }
      // ---- buff
      if (sk.type === 'buff') {
        const t = res.hits[0].unit;
        const names = [];
        for (const b of (sk.buffs || [])) {
          Core.addStatus(t, Object.assign({ source: sk.id }, b));
          names.push(statusLabel(b));
        }
        if (sk.healSelf) { const h = Core.applyHeal(t, sk.healSelf); names.push('恢复' + h); }
        this.floaterUnit(t, '增益!', sk.color || '#ffd166', { size: 22 });
        (sk.buffs || []).forEach((b, i) => {
          this.floaterUnit(t, STATUS_INFO[b.type] ? STATUS_INFO[b.type].name : b.type, STATUS_INFO[b.type] ? STATUS_INFO[b.type].color : '#fff', { size: 16, dy: 18 + i * 16, delay: 110 + i * 90, dur: 1200 });
        });
        if (t === actor) { /* self */ } else { /* ally buff */ }
        AudioMan.play('synth_buff', 0.65);
        if (sk.fx && info) { /* buff with fx already spawned at target center by performSkill */ }
        this.addLog(`${actor.team === 'ally' ? '我' : '敌'} ${actor.name}「${sk.name}」→ ${t.name}：${names.join('、')}`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        return {};
      }
      // ---- 奈良鹿丸：影子秘术（无直接伤害，施加持续状态）
      if (!isCounter && sk.special === 'shadowImitate') {
        const tgt = res.stopHit;
        const sb = (tgt && tgt.alive) ? Core.startShadowBind(state, actor, tgt, sk.shadowTurns || 4, sk) : null;
        const pre = actor.team === 'ally' ? '我' : '敌';
        if (sb && tgt) {
          this.floaterUnit(tgt, '影子相连!', '#9aa8b8', { size: 22, dy: -12 });
          const mirrorDesc = sb.mirrorAxis === 'vertical'
            ? '纵向连接：鹿丸上下移动目标反向、鹿丸左右移动目标同向'
            : '横向连接：鹿丸上下移动目标同向、鹿丸左右移动目标反向';
          this.addLog(`🌑 ${pre} ${actor.name}「${sk.name}」→ 影子延伸 ${res.path ? res.path.length : 0} 格缠住 ${tgt.name}：目标 ${sb.turns} 回合内无法自主行动与攻击，移动随鹿丸镜像同步（${mirrorDesc}；目标镜像落点有障碍时鹿丸不能朝该处移动）。连接期间鹿丸可移动/普攻/一技能，每回合消耗 ${sb.drainPerTurn} 查克拉`, actor.team === 'ally' ? '#c8d0da' : '#b0a0a0');
        }
        return { primaryEvaded: false };
      }
      if (!isCounter && sk.special === 'shadowExpand') {
        const ex = Core.startShadowExpand(state, actor, sk);
        const pre = actor.team === 'ally' ? '我' : '敌';
        if (ex) {
          ex.t0 = this.now();
          const hitNames = (res.hits || []).map(h => h.unit.name).join('、');
          this.addLog(`🌑 ${pre} ${actor.name}「${sk.name}」→ 影子向四周扩张为菱形（半径 ${ex.radius || 2} 格，共 ${ex.cells ? ex.cells.length : 0} 格并渐渐变黑）：${hitNames ? hitNames + ' 被影子禁锢无法行动，' : '范围内没有敌人，'}持续 ${ex.turns} 回合、每回合消耗 ${ex.drainPerTurn} 查克拉；维持期间鹿丸必须保持结印，不可移动/行动（可主动解除或跳过行动）`, actor.team === 'ally' ? '#c8d0da' : '#b0a0a0');
        }
        return { primaryEvaded: false };
      }
      if (!isCounter && sk.special === 'shadowStitch') {
        const tg = res.stitchTarget;
        const ss = (tg && tg.alive) ? Core.startShadowStitch(state, actor, tg, sk) : null;
        const pre = actor.team === 'ally' ? '我' : '敌';
        if (ss && tg) {
          ss.t0 = this.now();
          const tst = Core.hasStatus(tg, 'shadowStitch');
          if (tst) tst.t0 = ss.t0;
          this.floaterUnit(tg, '影缝·禁锢!', '#e0e0f0', { size: 22, dy: -12 });
          this.addLog(`🖤 ${pre} ${actor.name}「${sk.name}」→ 从 ${tg.name} 脚下的影子中刺出数根黑色尖刺将其贯穿：禁锢 ${ss.turns} 回合、每回合承受 ${ss.power}% 伤害（每回合消耗 ${ss.drainPerTurn} 查克拉），鹿丸保持结印不可行动。影缝期间即使影子模仿术连接到期也仍保持连接，影缝结束后连接解除`, actor.team === 'ally' ? '#d8d8e8' : '#b0a0a0');
        }
        return { primaryEvaded: false };
      }
      // ---- 犬冢牙：四脚之术 / 烟雾弹（状态/场已在 resolveSkill 与演出中处理，这里仅补日志）
      if (!isCounter && sk.special === 'kibaForm') {
        this.addLog(`🐕 ${actor.name}「${sk.name}」→ 四脚架势，移动力 +2（持续 3 回合）。`, '#7fd8ff');
        return { primaryEvaded: false };
      }
      if (!isCounter && sk.special === 'kibaSmoke') {
        const c = res.center;
        this.addLog(`💨 ${actor.name}「${sk.name}」→ 在 (${c.x},${c.y}) 升起浓烟，范围内敌人防御下降（持续 3 回合）。`, '#bcd0d8');
        return { primaryEvaded: false };
      }
      // ---- 油女志乃：秘术·唤虫（汇聚虫群，不占格）
      if (!isCounter && sk.special === 'shinoBugs') {
        const tiles = res.swarmTiles || [];
        const made = [];
        for (const t of tiles) {
          const sw = Core.spawnBugSwarm(state, actor, sk, t);
          if (!sw) continue;
          sw.appearT0 = this.now();
          made.push(sw);
          const px = this.cx(t.x), py = MAP_Y + t.y * TILE + 28;
          this.spawnFx({ id: 'fx_shino_scatter', size: 88, yOff: 0, dur: 420, alpha: 0.7 }, px, py, false);
          this.floaterAt(px, py - 48, '虫群!', '#e0d8a0', { size: 20, dur: 1100, delay: 80 });
        }
        if (made.length) {
          const direct = made.filter(sw => Core.bugbiteTargets(state, actor).some(e => e.x === sw.x && e.y === sw.y)).length;
          this.addLog(`🐜 ${actor.name}「${sk.name}」→ 汇聚 ${made.length} 团寄坏虫群${direct ? `（其中 ${direct} 团直接在带寄坏虫的敌人格上）` : '（自身相邻两格）'}，持续 ${sk.swarmTurns || 4} 回合：不挤占格子，同格敌人每回合开始被啃咬并吸取查克拉，每回合结束向最近敌人飘移 1 格`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
          AudioMan.play('synth_debuff', 0.5);
        } else {
          this.addLog(`${actor.name}「${sk.name}」没有找到可以汇聚虫群的位置。`, C.muted);
        }
        return { primaryEvaded: false };
      }
      // ---- 油女志乃：秘术·虫噬（虫群粒子覆盖全身 + 禁锢 2 回合 + 扣除大量查克拉）
      if (!isCounter && sk.special === 'shinoBugbite') {
        const targets = res.bugbiteTargets || [];
        const notes = [];
        for (const t of targets) {
          if (!t.alive) continue;
          const wrap = Core.addStatus(t, { type: 'bugWrap', turns: sk.wrapTurns || 2, source: sk.id || 'shino_bugbite' });
          if (wrap) wrap.t0 = this.now();
          const want = Math.max(sk.drainMin || 20, Math.round((t.maxChakra || 0) * (sk.drainRatio || 0.4)) + (sk.drainFlat || 12));
          const d = (t.maxChakra && t.chakra > 0) ? Math.min(t.chakra, want) : 0;
          if (d > 0) t.chakra -= d;
          const px = this.cx(t.x), py = MAP_Y + t.y * TILE + 28;
          this.spawnFx({ id: 'fx_shino_scatter', size: 150, yOff: -6, dur: 700 }, px, py, false);
          this.floaterUnit(t, '虫噬·包裹!', '#d8d0a0', { size: 22, dy: -14 });
          if (d > 0) this.floaterUnit(t, '查克拉 -' + d, '#8fd4ff', { size: 18, dy: 24, delay: 150, dur: 1300 });
          notes.push(`${t.name} 被虫群包裹（${sk.wrapTurns || 2} 回合无法行动）查克拉-${d}`);
        }
        this.screenShake(6, 240);
        AudioMan.play('synth_genjutsu', 0.75);
        this.addLog(`🐛 ${actor.name}「${sk.name}」→ ${notes.join('；') || '没有目标'}`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        return { primaryEvaded: false };
      }
      // ---- attack / aoe（支持多段攻击：info.tick 指定只结算第几段，未指定则依次结算全部段）
      const results = [];
      const tickIdx = (info && info.tick != null) ? info.tick : null;
      for (const h of res.hits) {
        const t = h.unit;
        if (!t.alive) continue;
        const allPowers = Core.hitPowers(h);
        const powerSeq = tickIdx != null ? (allPowers[tickIdx] != null ? [allPowers[tickIdx]] : []) : allPowers;
        for (const pw of powerSeq) {
          if (!t.alive) break;
          if (!(pw > 0)) continue;
          const ev = Core.hasStatus(t, 'evade');
          if (ev) {
            Core.removeStatus(t, 'evade');
            if (h.primary) res._primaryEvaded = true;
            this.floaterUnit(t, '闪避!', '#8fe6ff', { size: 24 });
            results.push({ t, note: `${t.name} 闪避`, skip: true, primary: h.primary });
            continue;
          }
          // 雾隐之术：按概率闪避本次攻击（不消耗次数）
          if (Core.rollDodge(t, Math.random())) {
            if (h.primary) res._primaryEvaded = true;
            this.spawnFx({ proc: 'mist', color: '#cfe4f0', size: 112, dur: 300 }, this.cx(t.x), MAP_Y + t.y * TILE + 28);
            this.floaterUnit(t, '闪避!', '#bcd6e8', { size: 24 });
            results.push({ t, note: `${t.name} 闪避（雾隐）`, skip: true, primary: h.primary });
            continue;
          }
          if (t.isClone && !t.isKibaClone) {
            // 影分身 / 水分身：被任何攻击命中都会立即消失（若它正维持水牢，水牢也随之解除）
            // 兽人分身例外：赤丸变身的实体，拥有与牙相同的血量，走下方正常伤害结算
            const pst = Core.hasStatus(t, 'waterPrison');
            Core.killUnit(t, state);
            if (pst) {
              const rel = Core.releasePrison(state, pst.casterUid);
              if (rel.changed) this.onPrisonBreak(rel, pst.role === 'caster' ? 'down' : 'targetDown');
            }
            this.onUnitDeath(t, actor);
            results.push({ t, note: `${t.name} 被击中，${t.isWaterClone ? '化作水花消散' : '砰地消散'}`, primary: h.primary, died: true, skipped: false });
            continue;
          }
          const pv = Core.previewDamage(state, actor, t, sk, pw);
          const crit = Math.random() * 100 < pv.critChance;
          let dmg = Core.calcDamage(state, actor, t, sk, { powerMul: pw, roll: Math.random(), crit });
          // 第四章剧情保护：手鞠/沙球我爱罗不会被打死（留 1 血等待剧情），沙球前单次致死伤害压到 48% 触发变身
          if (this.script && this.script.id === 'ch4_finals') dmg = this.ch4GuardDamage(actor, t, sk, dmg);
          const r = Core.applyDamage(t, dmg, state);
          if (this.script && this.script.id === 'ch4_finals') this.ch4AfterDamage(actor, t, sk);
          // 守鹤之盾：上下两格共享同一血量
          if (t.isWall && t.shieldPairUid) {
            const pairW = state.units.find(w => w.uid === t.shieldPairUid && w.alive);
            if (pairW) pairW.hp = Math.min(pairW.hp, t.hp);
          }
          this.flushRageFx(t);
          if (!t.isWall) {
            if (actor.team === 'ally') {
              state.stats.damageDealt += r.total;
              state.stats.byUnit[actor.uid] = (state.stats.byUnit[actor.uid] || 0) + r.total;
            } else state.stats.damageTaken += r.total;
          }
          // floater
          const color = (t.isWall || t.isDummy) ? (crit ? '#ffe0a0' : '#f0d090') : (actor.team === 'ally' ? (crit ? '#ffd166' : '#ffffff') : (crit ? '#ffb347' : '#ff9a9a'));
          this.floaterUnit(t, (crit ? '暴击 ' : '') + r.total + (r.absorbed ? ' 盾-' + r.absorbed : ''), color, { size: crit ? 30 : 24, crit });
          if (crit) {
            AudioMan.play('synth_crit'); this.screenShake(6, 200);
            // 李洛克：每次触发暴击，本回合额外获得一次行动机会（反击不触发）
            if (!isCounter && Core.critGrantsExtraAction(actor)) {
              Core.grantExtraAction(actor);
              this.floaterUnit(actor, '暴击·额外行动 +1', '#ffd166', { size: 16, dy: -18, delay: 120, dur: 1100 });
            }
          } else AudioMan.play('synth_hit', 0.85);
          // 练习木桩：命中时左右晃动一下作为受击反馈（生命值不变）
          if (t.isDummy) t.hitT = this.now();
          // 水牢术维持期间施术者受到攻击 → 自动解除水牢
          if (t.hp > 0 && !t.isDummy) {
            const pst = Core.hasStatus(t, 'waterPrison');
            if (pst && pst.role === 'caster') {
              const rel = Core.releasePrison(state, t.uid);
              if (rel.changed) this.onPrisonBreak(rel, 'struck');
            }
          }
          let note = `${t.name} -${r.total}${crit ? ' 暴击!' : ''}${r.absorbed ? `（护盾吸收${r.absorbed}）` : ''}`;
          // 心转身之术·同调：被控制的敌人受伤时，昏迷中的井野同步扣血（约为敌方所受伤害的 70%）
          if (r.link) {
            const lk = r.link;
            this.floaterUnit(lk.caster, `同调 -${lk.amount}`, '#c9a0ff', { size: 18, dy: 8, delay: 90 });
            this.addLog(`💗 ${t.name} 受到伤害，昏迷中的 ${lk.caster.name} 同步承受 ${lk.amount} 点伤害（心转身·同调）。`, '#c9a0ff');
            note += `（${lk.caster.name} 同调 -${lk.amount}）`;
            if (lk.died) this.onUnitDeath(lk.caster, actor);
          }
          if (sk.drains && t.maxChakra && t.chakra > 0) {
            const d = Math.min(t.chakra, sk.drains); t.chakra -= d;
            this.floaterUnit(t, '查克拉 -' + d, '#8fd4ff', { size: 16, dy: 26, delay: 120 });
            note += ` 查克拉-${d}`;
            // 赤胴铠「查克拉吸收·铠」：夺来的查克拉转给施术者，而非单纯消散
            if (sk.stealsChakra && actor && actor.alive && actor.maxChakra) {
              const gain = Math.min(d, Math.max(0, actor.maxChakra - actor.chakra));
              if (gain > 0) {
                actor.chakra += gain;
                this.floaterUnit(actor, '查克拉 +' + gain, '#8fd4ff', { size: 16, dy: -26, delay: 160 });
                note += `（${actor.name} 夺取 +${gain}）`;
              }
            }
          }
          const rec = { t, note, primary: h.primary, died: false, skipped: false };
          if (t.hp <= 0) {
            const pst = Core.hasStatus(t, 'waterPrison');
            Core.killUnit(t, state);
            if (pst) {
              const rel = Core.releasePrison(state, pst.casterUid);
              if (rel.changed) this.onPrisonBreak(rel, pst.role === 'caster' ? 'down' : 'targetDown');
            }
            this.onUnitDeath(t, actor);
            // 守鹤之盾：一格被击碎时另一格一并崩解
            if (t.isWall && t.shieldPairUid) {
              const pairW = state.units.find(w => w.uid === t.shieldPairUid && w.alive);
              if (pairW) {
                pairW._silentBreak = true;
                Core.killUnit(pairW, state);
                this.onUnitDeath(pairW, actor);
              }
            }
            rec.died = true;
            note += t.isWall ? ' 被击碎' : ' 倒下';
          } else {
            if (!isCounter && sk.statusOnHit && !t.isWall && !t.sandBall && (h.primary || sk.type === 'aoe' || sk.statusOnHitAll) && (tickIdx == null || tickIdx === allPowers.length - 1)) {
              // 霸体（倍化之术的巨大化丁次）：免疫眩晕等控制
              if (Core.isGiant(t)) {
                this.floaterUnit(t, '霸体·免疫', '#ffb04a', { size: 16, dy: 24, delay: 140, dur: 1050 });
              } else {
                // statusChance（可选，默认 100%）：按概率附加异常状态（如金·槌的铃音概率眩晕）
                const chance = sk.statusChance == null ? 100 : sk.statusChance;
                if (Math.random() * 100 < chance) {
                  const st = Core.addStatus(t, Object.assign({ source: sk.id }, sk.statusOnHit));
                  if (st) {
                    const inf = STATUS_INFO[sk.statusOnHit.type] || { name: '异常', color: '#fff' };
                    this.floaterUnit(t, inf.name, inf.color, { size: 18, dy: 24, delay: 140, dur: 1150 });
                  }
                }
              }
            }
          }
          rec.note = note;
          results.push(rec);
          // 受击动画：存活且拥有 hurt 素材时播放
          if (!rec.died && t.alive && t.sprite && t.sprite.hurt && ASSET_META[t.sprite.hurt]) {
            const hm = ASSET_META[t.sprite.hurt];
            t.hurt = { name: t.sprite.hurt, t0: this.now(), dur: Math.max(280, this.stripDuration(hm) * 1000 + 40) };
          }
        }
      }
      // knockback (not on counters；多段攻击只在第 1 段击退，避免重复击退)
      // res.knockMode==='side'：向垂直于冲撞方向的两侧击退（肉弹战车）；res.knockDir：沿指定方向击退（推手）
      if (sk.knockback && !isCounter && (tickIdx == null || tickIdx === 0)) {
        for (const rec of results) {
          if (rec.skip || !rec.t.alive || Core.isKnockbackImmune(rec.t)) {
            if (!rec.skip && rec.t.alive && Core.isGiant(rec.t)) {
              this.floaterUnit(rec.t, '霸体·免疫击退', '#ffb04a', { size: 15, dy: 30, delay: 160, dur: 1000 });
            }
            continue;
          }
          let pk;
          if (res.knockMode === 'side') pk = Core.pushUnitSide(state, rec.t, res.dir || { x: 1, y: 0 }, sk.knockback);
          else if (res.knockDir) pk = Core.pushDir(state, rec.t, res.knockDir, sk.knockback);
          else {
            const from = sk.type === 'aoe' ? res.center : (res.knockFrom || { x: actor.x, y: actor.y });
            pk = Core.pushUnit(state, rec.t, from.x, from.y, sk.knockback);
          }
          if (pk.moved) {
            this.addLog(`${rec.t.name} 被击退 ${pk.moved} 格。`, '#c9b6ff');
            rec.note += `（击退${pk.moved}格）`;
          }
        }
      }
      // 秋道丁次·倍化之术：结算后进入巨大化（防御大幅提升 / 霸体 / 阻挡敌方越身攻击 / 不可移动，持续 3 回合）
      if (sk.special === 'chojiGiant' && !isCounter && actor.alive) {
        const gst = Core.startGiant(state, actor, sk.giantTurns || 3, sk);
        if (gst) {
          this.floaterUnit(actor, '倍化·巨大化!', '#ffb04a', { size: 22, dy: -12, delay: 120 });
          this.addLog(`🍡 ${actor.name}「${sk.name}」→ 身体膨胀成巨躯：防御大幅提升（减伤 ${Math.round((gst.def || 0.6) * 100)}%）、霸体免疫眩晕与击退，敌人无法越过他攻击身后队友；持续 ${gst.turns} 回合（期间不可移动，仅可「解除倍化之术」或「跳过行动」）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        }
      }
      if (sk.createField && tickIdx == null && !isCounter) {
        const center = res.center || { x: actor.x, y: actor.y };
        const f = Core.spawnTornadoField(state, actor, sk, center);
        this.addLog(`🌪 ${actor.name}「${sk.name}」在原地留下风系力场（持续 ${f.turns} 回合 · 每回合 ${f.power}% 伤害）`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      }
      // 奥义·沙暴送葬：沙地残留 1 回合 + 命中的敌方被砂子覆盖在原地（沙地消失前隐身且跳过行动）
      if (sk.createSandZone && tickIdx == null && !isCounter) {
        const center = res.center || { x: actor.x, y: actor.y };
        const z = Core.spawnSandZone(state, actor, sk, center);
        const buried = [];
        for (const rec of results) {
          if (rec.skip || !rec.t.alive || rec.t.isWall || rec.t.team === actor.team) continue;
          Core.addStatus(rec.t, { type: 'sandBuried', turns: 1, zoneUid: z.uid, source: sk.id || 'gaara_ult' });
          buried.push(rec.t);
          rec.note += '（被沙暴掩埋）';
          this.floaterUnit(rec.t, '掩埋!', '#e8cf9a', { size: 18, dy: -18, delay: 160, dur: 1200 });
        }
        this.addLog(`🏜 ${actor.name}「${sk.name}」将目标区域化为沙地（持续 ${z.turns} 回合，无法移动到沙地格）${buried.length ? `；${buried.map(b => b.name).join('、')} 被沙子掩埋` : ''}`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      }
      // 油女志乃·奥义：龙卷爆炸第二段（周围 1 格）+ 虫群处虫龙卷爆发并消耗虫群
      const bonusNotes = [];
      if (!isCounter && sk.special === 'shinoUlt') {
        for (const h of (res.ultBlast || [])) {
          const bn = this.applyBonusHit(actor, sk, h.unit, h.powerMul, '爆炸');
          if (bn) bonusNotes.push(bn);
        }
        for (const us of (res.ultSwarms || [])) {
          for (const h of (us.hits || [])) {
            const bn = this.applyBonusHit(actor, sk, h.unit, h.powerMul, '虫群爆发');
            if (bn) bonusNotes.push(bn);
          }
        }
        if (res.ultSwarms && res.ultSwarms.length) {
          const ids = new Set(res.ultSwarms.map(u => u.uid));
          state.bugSwarms = (state.bugSwarms || []).filter(sw => !ids.has(sw.uid));
          this.addLog(`🌪 场上的 ${ids.size} 团虫群也同时爆发虫龙卷，随后被彻底消耗！`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
        }
      }
      const allNotes = results.map(x => x.note).concat(bonusNotes);
      const summary = allNotes.join('，') || '没有命中';
      const prefix = isCounter ? '反击' : (actor.team === 'ally' ? '我' : '敌');
      const tickTag = (info && info.tick != null) ? `第${info.tick + 1}击` : '';
      this.addLog(`${prefix} ${actor.name}「${sk.name}」${tickTag}→ ${summary}`, actor.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
      return { primaryEvaded: res._primaryEvaded };
    }

    retirePuppet(p, reason, owner) {
      if (!p || p._retiredFx) return;
      p._retiredFx = true;
      const pcx = this.cx(p.x), pby = this.baseY(p.y);
      this.spawnFx({ id: 'fx_smoke', size: 112, dur: 320, alpha: 0.9 }, pcx, pby - 24, false);
      this.floaterAt(pcx, pby - 60, '退场!', '#e0d0f0', { size: 20, dur: 1200 });
      if (reason === 'owner') this.addLog(`💨 ${owner ? owner.name + '倒下，' : ''}${p.name}随之退场。`, '#cfe0ff');
      else this.addLog(`💨 ${p.name}被击破，退场了。`, '#cfe0ff');
      AudioMan.play('synth_clone', 0.55);
    }

    onUnitDeath(u, killer) {
      const now = this.now();
      if (u.isPuppet) {
        // 傀儡被击败 → 直接退场（不播放倒地死亡动画）
        if (killer && killer.team === 'ally' && u.team === 'enemy') this.state.stats.kills++;
        Core.killUnit(u, this.state);
        this.retirePuppet(u, 'defeated');
        return;
      }
      if (u.isWall) {
        const bx = this.cx(u.x), by = MAP_Y + u.y * TILE + 28;
        const bfx = u.breakFx ? Object.assign({}, u.breakFx) : { id: 'fx_wall_break', size: 168, yOff: -1 };
        this.spawnFx(bfx, bx, by);
        if (!u._silentBreak) {
          if (u.shieldGroup) this.addLog(`🧱 ${u.name}被击碎，占据的两格恢复通行！`, '#e0b478');
          else this.addLog(`🧱 ${u.name}被击碎，格子恢复通行！`, '#e0b478');
          this.floaterAt(bx, by - 46, '击碎!', '#f0d090', { size: 22, dur: 1100, delay: 40 });
          this.screenShake(6, 220);
          AudioMan.play('sfx_slam', 0.8);
        }
        return;
      }
      // 心转身之术：施术者或被控者倒下 → 另一方恢复（由 Core.killUnit 自动解除并记录 _heartBroken）
      if (u._heartBroken) {
        const hb = u._heartBroken; u._heartBroken = null;
        const other = hb.other;
        if (other && other.alive) {
          this.floaterUnit(other, hb.role === 'caster' ? '苏醒!' : '控制解除!', '#d8c4ff', { size: 20, dy: -10 });
          this.addLog(hb.role === 'caster'
            ? `💗 ${u.name} 倒下，心转身之术解除，${other.name} 恢复清醒。`
            : `💗 被控制的 ${u.name} 倒下，心转身之术解除，${other.name} 苏醒过来。`, '#c9a0ff');
        }
      }
      this.deaths.push({ u, x: u.x, y: u.y, t0: now });
      if (u.isKibaClone) {
        // 兽人分身：赤丸变身成的实体，血量归零才倒下；演出为「变身解除」的烟雾与犬吠，而非影分身被一击打散
        const bx = this.cx(u.x), by = MAP_Y + u.y * TILE + 28;
        this.spawnFx({ id: 'fx_smoke', size: 120, yOff: 0 }, bx, by);
        if (killer && killer.team === 'ally' && u.team === 'enemy') this.state.stats.kills++;
        if (killer) {
          this.floaterUnit(u, '解除!', '#f0c8a0', { size: 24, dy: 10, delay: 60, dur: 1300 });
          this.addLog(`🐕 ${u.name} 倒下，赤丸的变身解除！`, '#f0c8a0');
        } else {
          this.addLog('🐕 牙倒下，赤丸的变身随之解除。', '#f0c8a0');
        }
        AudioMan.play('synth_clone', 0.55);
        return;
      }
      // 油女志乃·虫分身：被攻击即化为飞虫散开，对周围 1 格内所有敌人造成伤害（本体倒下时的连带消散不触发伤害）
      if (u.isClone && !u.isStoryClone && u.key === 'shino_clone') {
        const bx = this.cx(u.x), by = MAP_Y + u.y * TILE + 28;
        this.spawnFx({ id: 'fx_shino_scatter', size: 156, yOff: -4, dur: 620 }, bx, by, false);
        AudioMan.play('synth_clone', 0.55);
        if (!killer) {
          this.addLog('🪰 虫分身失去本体查克拉的维系，化作飞虫散去了。', '#d8d0a8');
          return;
        }
        this.floaterUnit(u, '虫散!', '#e0d8a8', { size: 24, dy: 4, dur: 1200 });
        this.addLog(`🪰 ${u.name} 被击中，化作飞虫向四周散开！`, '#d8d0a8');
        const sc = Core.shinoCloneScatter(this.state, u);
        for (const h of sc.hits) {
          const e = h.unit;
          this.floaterUnit(e, '飞虫啃咬 -' + h.dmg, '#e0d8a8', { size: 20, delay: 90, dur: 1100 });
          if (killer.team === 'ally' && e.team === 'enemy') {
            this.state.stats.damageDealt += h.dmg;
            this.state.stats.byUnit[u.uid] = (this.state.stats.byUnit[u.uid] || 0) + h.dmg;
          } else if (killer.team === 'enemy' && e.team === 'ally') this.state.stats.damageTaken += h.dmg;
          this.addLog(`🐜 飞虫散开，对 ${e.name} 造成 ${h.dmg} 点伤害${h.died ? '，将其击倒！' : '。'}`, killer.team === 'ally' ? '#ffe2a8' : '#ffb0b0');
          if (h.died) {
            if (!e.alive) this.onUnitDeath(e, u);
          } else if (e.alive && !e.isDummy && e.sprite && e.sprite.hurt && ASSET_META[e.sprite.hurt]) {
            const hm = ASSET_META[e.sprite.hurt];
            e.hurt = { name: e.sprite.hurt, t0: this.now(), dur: Math.max(280, this.stripDuration(hm) * 1000 + 40) };
          }
        }
        if (sc.hits.length) this.screenShake(4, 180);
        return;
      }
      if ((u.isClone && !u.isKibaClone) || u.isStoryClone) {
        if (u.isWaterClone) {
          const bx = this.cx(u.x), by = MAP_Y + u.y * TILE + 28;
          this.spawnFx({ id: 'fx_water', size: u.isStoryClone ? 165 : 125, yOff: 4 }, bx, by);
          if (u.isStoryClone) {
            if (u.team === 'enemy') this.state.stats.kills++;
            this.addLog('💧 水分身在查克拉的冲击下化作一滩清水消散了！', '#9fe0ff');
            this.floaterUnit(u, '哗啦!', '#9fe0ff', { size: 26, dy: 6, dur: 1300 });
            this.screenShake(6, 220);
            AudioMan.play('sfx_water', 0.85);
          } else {
            this.addLog('💧 水分身被击中，化作水花消散了！', '#9fe0ff');
            this.floaterUnit(u, '哗啦!', '#9fe0ff', { size: 24, dy: 6, dur: 1100 });
            AudioMan.play('sfx_water', 0.6);
          }
        } else {
          this.addLog('💨 鸣人分身被击中，砰地消失了！', '#cfe0ff');
          this.floaterUnit(u, '砰！', '#cfe0ff', { size: 24, dy: 6, dur: 1100 });
          AudioMan.play('synth_clone', 0.55);
        }
        return;
      }
      if (killer && killer.team === 'ally' && u.team === 'enemy') this.state.stats.kills++;
      else if (killer && killer.team === 'enemy' && u.team === 'ally') { /* ally lost */ }
      this.addLog(`☠ ${u.name} 倒下了！`, u.team === 'enemy' ? '#ffd166' : '#ff8a8a');
      this.floaterUnit(u, '击破!', '#ffd166', { size: 24, dy: 10, delay: 60, dur: 1300 });
      this.screenShake(7, 260);
      AudioMan.play('synth_crit', 0.8);
      // 第四章事件：击破草忍大蛇丸 → 佐助被施加「咒印·怒」，大蛇丸退去
      if (this.chapter.event === 'ch4_boss_curse' && u.key === 'orochimaru_grass' && !this._bossEventDone) {
        this._bossEventDone = true;
        const sasuke = this.state.units.find(a => a.alive && a.key === 'sasuke' && a.team === 'ally');
        if (sasuke) {
          Core.addStatus(sasuke, { type: 'curseMark', turns: 0, atk: 0.2, dot: 5, source: 'orochimaru_grass' });
          this.spawnFx({ proc: 'slam', color: '#ff3a5a', size: 175, yOff: -10, shake: 8, dur: 420 }, this.cx(sasuke.x), MAP_Y + sasuke.y * TILE + 28, false);
          this.floaterUnit(sasuke, '咒印·怒!', '#ff4a6a', { size: 24, dy: -10, crit: true });
          this.addLog(`🐍 大蛇丸在 ${sasuke.name} 颈上留下三勾玉咒印——获得「咒印·怒」：攻击 +20%，但每回合受到 5 点反噬（持续到章节结束）！`, '#ff6a7a');
          this.screenShake(9, 300);
        }
        this.addLog('🐍 草忍的伪装碎裂，大蛇丸的身影化作蛇群退入死亡森林深处……', '#c98aff');
      }
      // 第五章事件：击破首领我爱罗 → 李洛克重伤倒地（剧情表现）
      if (this.chapter.event === 'ch5_gaara_down' && u.key === 'gaara_boss' && !this._bossEventDone) {
        this._bossEventDone = true;
        const lee = this.state.units.find(a => a.team === 'ally' && a.key === 'lee');
        this.addLog('🏜 沙尘落定。李洛克倒在碎裂的地面上，却仍倔强地想要站起……', '#e8d4a0');
        if (lee && lee.alive) this.floaterUnit(lee, '重伤倒地…', '#ffb0b0', { size: 16, dy: -8 });
      }
      // 本体倒下时，场上的傀儡随之退场
      const ownedPuppets = this.state.units.filter(p => p.isPuppet && p.ownerUid === u.uid && !p._retiredFx);
      for (const p of ownedPuppets) {
        Core.killUnit(p, this.state);
        this.retirePuppet(p, 'owner', u);
      }
      // 本体倒下时，场上的分身（影分身 / 水分身）随之消散；兽人分身由专属分支播「变身解除」，这里跳过避免重复
      const ownedClones = this.state.units.filter(c => c.alive && c.isClone && !c.isKibaClone && c.ownerUid === u.uid);
      for (const c of ownedClones) {
        const cc = { x: c.x, y: c.y };
        const pst = Core.hasStatus(c, 'waterPrison');
        Core.killUnit(c, this.state);
        if (pst) {
          const rel = Core.releasePrison(this.state, pst.casterUid);
          if (rel.changed) this.onPrisonBreak(rel, pst.role === 'caster' ? 'down' : 'targetDown');
        }
        this.onUnitDeath(c, null);
        this.spawnFx({ id: c.isWaterClone ? 'fx_water' : 'fx_smoke', size: 120, yOff: c.isWaterClone ? 4 : 0 }, this.cx(cc.x), MAP_Y + cc.y * TILE + 28);
      }
      if (ownedClones.length) this.addLog(`本体倒下，场上的${ownedClones[0].cloneLabel || '影分身'}随之消散。`, '#f0c0ff');
    }

    /* ================================================================ RENDERING */
    render(ctx) {
      const now = this.now();
      const t = now / 1000;
      // 剧情脚本：待当前行动/演出结束、回到玩家可操作空闲状态后启动下一段剧情（含第 2 回合卡卡西增援等条件触发）
      const storyReady = this.script && !this.cinema && !this.dialogue && !this.cutin && !this.overlay && !this.finished && !this.state.over && this.state.phase === 'player' && this.mode === 'idle' && !this.busy;
      if (storyReady && this.nextStoryEvent()) {
        this._storyScheduled = false;
        this.runStory();
      }
      this.fogLevel = lerp(this.fogLevel || 0, this.fogTarget || 0, 0.035);
      ctx.imageSmoothingEnabled = false;
      // background
      ctx.fillStyle = '#070912';
      ctx.fillRect(0, 0, 1280, 720);
      ctx.save();
      // screen shake
      if (now < this.shakeUntil) {
        const p = 1 - (now - this.shakeStart) / this.shakeDur;
        const m = this.shakeMag * clamp(p, 0, 1);
        ctx.translate(Math.round((Math.random() * 2 - 1) * m), Math.round((Math.random() * 2 - 1) * m));
      }
      this.drawTopBar(ctx, now);
      this.drawMapArea(ctx, now, t);
      if ((this.fogLevel || 0) > 0.03) this.drawFogOverlay(ctx, t);
      this.drawActionBar(ctx, now);
      this.drawRightPanel(ctx, now);
      this.drawBanner(ctx, now);
      ctx.restore();
      // full-screen layers
      if (this.tutorialActive()) this.drawTutorial(ctx, now);
      if (this.cutin) this.drawCutin(ctx, now);
      if (this.dialogue) this.drawDialogue(ctx, now);
      this.drawToast(ctx, now);
      if (this.overlay) this.drawOverlay(ctx, now);
    }

    drawTopBar(ctx, now) {
      Gfx.rect(ctx, 0, 0, 1280, 56, '#0b0f20');
      Gfx.rect(ctx, 0, 54, 1280, 3, '#060812');
      Gfx.rect(ctx, 0, 52, 1280, 2, C.goldDark);
      Gfx.rect(ctx, 0, 53, 1280, 1, C.gold);
      // chapter title
      Gfx.text(ctx, `${this.chapter.numeral} · ${this.chapter.subtitle}`, 18, 8, { size: 12, color: C.gold, shadow: false });
      Gfx.text(ctx, this.chapter.name, 18, 22, { size: 24, color: C.text });
      // turn
      const turnStr = `第 ${this.state.turn} 回合`;
      const tw = Gfx.measure(ctx, turnStr, 24);
      Gfx.text(ctx, turnStr, 400 - tw / 2, 16, { size: 24, color: C.goldLight });
      // phase chip
      const practice = this.isPractice();
      const phasePlayer = this.state.phase === 'player';
      const phaseAlly = phasePlayer && !this.overlay;
      const label = this.state.over ? (this.state.over === 'win' ? '任务完成' : '任务失败') : (phasePlayer ? (practice ? '练习中' : '我方行动') : '敌方行动');
      const pc = this.state.over ? (this.state.over === 'win' ? C.gold : C.red) : (phasePlayer ? (practice ? '#6fe08a' : C.ally) : C.enemy);
      const bx = 700, by = 12, bw = 210, bh = 32;
      Gfx.rect(ctx, bx, by, bw, bh, '#060812');
      Gfx.rect(ctx, bx + 2, by + 2, bw - 4, bh - 4, Gfx.hexA(pc, phaseAlly ? 0.22 : 0.28));
      Gfx.rect(ctx, bx + 2, by + 2, 4, bh - 4, pc);
      const dotOn = phaseAlly || (!phaseAlly && Math.floor(now / 380) % 2 === 0);
      if (dotOn) Gfx.rect(ctx, bx + 16, by + 12, 8, 8, pc);
      Gfx.text(ctx, label, bx + 34, by + 16, { size: 16, color: pc, baseline: 'middle' });
      const countTxt = practice ? '木桩人偶 · 生命∞' : ('敌人 ' + this.alive('enemy').filter(u => !u.isPuppet).length + '/' + (this.waveTotal != null ? this.waveTotal : this.combatEnemies().filter(u => !u.isPuppet).length));
      Gfx.text(ctx, countTxt, bx + bw - 12, by + 16, { size: 12, color: practice ? '#e8c88a' : C.muted, baseline: 'middle', align: 'right' });
      // menu button
      const mb = this.ui.menu;
      const hov = Gfx.hit(mb, this.mouse.x, this.mouse.y);
      Gfx.button(ctx, mb, '菜单', { size: 16, color: '#8fa3c8', hover: hov && !this.overlay });
    }

    drawMapArea(ctx, now, t) {
      const state = this.state;
      ctx.save();
      ctx.beginPath(); ctx.rect(MAP_X, MAP_Y, MAP_W, MAP_H); ctx.clip();
      // 视野变换：以地图左上角 (MAP_X, MAP_Y) 为锚点整体缩放（第三章 16×12 用 0.75 适配面板）
      const vs = this.viewScale || 1;
      if (vs !== 1) {
        ctx.translate(MAP_X, MAP_Y);
        ctx.scale(vs, vs);
        ctx.translate(-MAP_X, -MAP_Y);
      }
      // tiles
      this.drawTiles(ctx, now, t);
      // props (trees + chapter decorations)
      this.drawProps(ctx, now);
      // 沙暴送葬残留沙地（铺在受影响格子上，位于角色之下）
      this.drawSandZones(ctx, now);
      // 风系力场（手鞠残留风场）：铺在受影响格子上，位于角色下层，不遮挡人物
      this.drawWindFields(ctx, now);
      // 烟雾弹残留浓烟（犬冢牙）：铺在菱形格子上，位于角色下层
      this.drawSmokeZones(ctx, now);
      // 起爆符苦无陷阱（残留在地面的苦无，位于角色下层）
      this.drawKunaiTraps(ctx, now);
      // 奈良鹿丸·影子秘术地面层：脚下黑色椭圆影子 / 影子连接触须 / 影子扩张的黑色菱形格子
      this.drawGroundShadows(ctx, now);
      // highlights
      this.drawHighlights(ctx, now);
      // 画在角色下层的地面特效（如八卦太极阵）
      this.drawFx(ctx, now, true);
      // 油女志乃·虫群（不挤占格子，铺在角色下层，可与角色同格）
      this.drawBugSwarms(ctx, now);
      // death ghosts
      this.drawDeaths(ctx, now);
      // units (posed actors such as 狮子连弹's overhead kick are drawn last / on top)
      const poseRank = (u) => { const ps = this.poses[u.uid]; return ps ? (ps.top ? 2 : 1) : 0; };
      const units = state.units.filter(u => u.alive).sort((a, b) => {
        const pa = poseRank(a), pb = poseRank(b);
        if (pa !== pb) return pa - pb;
        return a.y - b.y || a.x - b.x;
      });
      for (const u of units) this.drawUnit(ctx, u, now, t);
      // 影缝之术：从目标脚下影子刺出的黑色尖刺（覆盖在目标身前）
      this.drawShadowSpikes(ctx, now);
      // 鸣人连弹：影分身（纯演出，不占格子）
      this.drawNarutoCombo(ctx, now);
      // 油女志乃·虫分身出场（human Appear：虫点聚成人形）
      this.drawShinoCloneAppears(ctx, now);
      // 通灵兽：万蛇（在角色之上、烟雾/特效之下）
      this.drawManda(ctx, now);
      // 风系力场的剩余回合标签（画在角色上层，避免被站在风场里的角色遮挡） / 行进中的龙卷风
      this.drawWindFieldLabels(ctx, now);
      this.drawSmokeLabels(ctx, now);
      this.drawBugSwarmLabels(ctx, now);
      this.drawTravelFx(ctx, now);
      // FX
      this.drawFx(ctx, now, false);
      // 李洛克·表莲华：下坠循环特效（坠落.gif 边下坠边循环）
      this.drawFallingFx(ctx, now);
      // 水牢水球（持续状态，套在被困者身上）
      this.drawPrisons(ctx, now);
      // shots
      this.drawShots(ctx, now);
      // weather / atmosphere
      this.drawWeather(ctx, now, t);
      // floaters
      this.drawFloaters(ctx, now);
      // hover cursor
      this.drawHoverCursor(ctx, now);
      ctx.restore();

      // map frame
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(MAP_X - 4, MAP_Y - 4, MAP_W + 8, 4);
      ctx.fillRect(MAP_X - 4, MAP_Y + MAP_H, MAP_W + 8, 4);
      ctx.fillRect(MAP_X - 4, MAP_Y - 4, 4, MAP_H + 8);
      ctx.fillRect(MAP_X + MAP_W, MAP_Y - 4, 4, MAP_H + 8);
      Gfx.rect(ctx, MAP_X - 2, MAP_Y - 2, MAP_W + 4, 2, C.goldDark);
      Gfx.rect(ctx, MAP_X - 2, MAP_Y + MAP_H, MAP_W + 4, 2, C.goldDark);
      Gfx.rect(ctx, MAP_X - 2, MAP_Y - 2, 2, MAP_H + 4, C.goldDark);
      Gfx.rect(ctx, MAP_X + MAP_W, MAP_Y - 2, 2, MAP_H + 4, C.goldDark);
      // corner ornaments
      Gfx.ornament(ctx, MAP_X - 2, MAP_Y - 2, 22, C.gold);
      ctx.save(); ctx.translate(MAP_X + MAP_W + 2, MAP_Y - 2); ctx.scale(-1, 1); Gfx.ornament(ctx, 0, 0, 22, C.gold); ctx.restore();
      ctx.save(); ctx.translate(MAP_X - 2, MAP_Y + MAP_H + 2); ctx.scale(1, -1); Gfx.ornament(ctx, 0, 0, 22, C.gold); ctx.restore();
      ctx.save(); ctx.translate(MAP_X + MAP_W + 2, MAP_Y + MAP_H + 2); ctx.scale(-1, -1); Gfx.ornament(ctx, 0, 0, 22, C.gold); ctx.restore();
    }

    isLandCode(c) { return c === 'G' || c === 'P' || c === 'F' || c === 'S' || c === 'D' || c === 'R' || c === 'M'; }

    drawTiles(ctx, now, t) {
      const state = this.state;
      const frame = Math.floor(now / 620) % 2;
      const prelim = this.chapter.theme === 'prelim';
      ctx.imageSmoothingEnabled = false;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const code = state.grid[y][x];
          const h = this.hash(x, y);
          const px = this.tileX(x), py = this.tileY(y);
          let key = 'tile:grass_0';
          if (prelim) {
            // 第三章 · 两层竞技场（平面俯视，16×12）：
            //   x=2..13 / y=2..10 一楼 12×9 石砖比武场（唯一可移动范围）
            //   外围一圈 D 木地板二楼观众回廊（不可通行）；最外圈为窗墙建筑 / 铁栅水渠
            const arena = x >= 2 && x <= 13 && y >= 2 && y <= 10;
            if (code === 'W') key = 'tile:prelim_water_' + ((frame + (h % 2)) % 2);
            else if (code === 'R') {
              if (y === 0) key = (x % 4 === 0 || x === this.cols - 1)
                ? 'tile:prelim_column_' + (Math.floor(x / 4) % 2)
                : 'tile:prelim_window_' + ((x + (x >= 8 ? 1 : 0)) % 2);
              else if (x === 0) key = (y % 4 === 2)
                ? 'tile:prelim_column_' + (Math.floor(y / 4) % 2)
                : 'tile:prelim_window_' + (y % 2);
              else if (x === this.cols - 1) key = (y === 1 || y === 10)
                ? 'tile:prelim_column_' + (y % 2)
                : 'tile:prelim_window_' + (y % 2);
              else key = 'tile:prelim_window_' + (h % 2);
            }
            else if (arena) key = 'tile:prelim_stone_' + (h % 3);
            else key = 'tile:prelim_wood_' + (h % 2);
          }
          else if (code === 'G') key = 'tile:grass_' + (h % 3);
          else if (code === 'P') key = 'tile:path_' + (h % 3);
          else if (code === 'F') key = 'tile:forest_' + (h % 2);
          else if (code === 'W') key = 'tile:water_' + ((frame + (h % 2)) % 2);
          else if (code === 'B') key = 'tile:bridge';
          else if (code === 'R') key = 'tile:rock_' + (h % 2);
          else if (code === 'S') key = 'tile:stone_' + (h % 2);
          else if (code === 'D') key = 'tile:path_' + (h % 3);
          else if (code === 'M') key = 'tile:swamp_0';
          const img = Assets.get(key);
          if (img) ctx.drawImage(img, px, py);
          if (code === 'W' && !prelim) {
            const nb = [[0, -1, 0], [1, 0, 1], [0, 1, 2], [-1, 0, 3]];
            for (const [dx, dy, side] of nb) {
              const nx = x + dx, ny = y + dy;
              if (ny < 0 || ny >= this.rows || nx < 0 || nx >= this.cols) continue;
              if (this.isLandCode(state.grid[ny][nx])) {
                const e = Assets.get('tile:water_edge_' + side);
                if (e) ctx.drawImage(e, px, py);
              }
            }
          }
          if (prelim) {
            const over = (name) => { const im = Assets.get(name); if (im) ctx.drawImage(im, px, py); };
            const arena = x >= 2 && x <= 13 && y >= 2 && y <= 10;
            if (arena) {
              // 二楼看台投到一楼石砖场边缘的阴影（形成下沉感）
              if (y === 2) over('tile:prelim_shadow_top');
              if (y === 10) over('tile:prelim_shadow_bottom');
              if (x === 2) over('tile:prelim_shadow_left');
              if (x === 13) over('tile:prelim_shadow_right');
            } else if (code === 'D') {
              // 二楼看台内侧：石挡墙立面 + 木栏杆（台阶处留出开口）
              if (y === 1 && x >= 2 && x <= 13) {
                over('tile:prelim_lip_top');
              } else if (y === 11 && x >= 2 && x <= 13) {
                if (x === 5 || x === 10) over('tile:prelim_stairs_top');
                else over('tile:prelim_lip_bottom');
              } else if (x === 1 && y >= 2 && y <= 10) {
                over('tile:prelim_lip_left');
              } else if (x === 14 && y >= 2 && y <= 10) {
                if (y === 6) over('tile:prelim_stairs_left');
                else over('tile:prelim_lip_right');
              }
              // 回廊上的装饰石柱（俯视柱位，纯装饰）
              const postAt = (y === 1 && (x === 4 || x === 8 || x === 12)) ||
                (x === 1 && (y === 4 || y === 8)) ||
                (x === 14 && (y === 4 || y === 8)) ||
                (y === 11 && (x === 4 || x === 8 || x === 12));
              if (postAt) over('tile:prelim_pillar_' + ((x + y) % 2));
            }
            // 前景看台栏杆（底边整排；台阶开口处断开）
            if (y === 11 && x !== 5 && x !== 10) over('tile:prelim_edge_h');
            // 酒红帷幕：挂在部分窗格上
            if (code === 'R') {
              const drapeAt = (y === 0 && x % 4 === 2) ||
                (x === 0 && (y === 4 || y === 8)) ||
                (x === this.cols - 1 && y === 2);
              if (drapeAt) over('tile:prelim_banner');
            }
          }
        }
      }
      // bridge rails (after all planks so they overlay nicely)
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        if (state.grid[y][x] !== 'B') continue;
        const px = this.tileX(x), py = this.tileY(y);
        const up = y > 0 ? state.grid[y - 1][x] : null;
        const dn = y + 1 < this.rows ? state.grid[y + 1][x] : null;
        const rail = Assets.get('tile:bridge_rail');
        if (!rail) continue;
        if (up !== 'B') ctx.drawImage(rail, px, py - 18);
        if (dn !== 'B') {
          ctx.save(); ctx.translate(px, py + TILE); ctx.scale(1, -1); ctx.drawImage(rail, 0, -18); ctx.restore();
        }
      }
    }

    drawProps(ctx, now) {
      const state = this.state;
      const list = [];
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        const code = state.grid[y][x];
        const h = this.hash(x, y);
        const px = this.tileX(x), py = this.tileY(y);
        if (code === 'F') {
          const key = 'tile:prop_tree_' + (h % 2);
          list.push({ img: key, x: px + 32, bottom: py + 64 + 6 });
          if (h % 5 === 0) list.push({ img: 'tile:prop_bush', x: px + 14, bottom: py + 64 });
        } else if (code === 'G' && h % 13 === 0) {
          list.push({ img: 'tile:prop_bush', x: px + 16, bottom: py + 64 });
        }
      }
      for (const p of (this.chapter.props || [])) {
        const key = 'tile:prop_' + p.type;
        list.push({ img: key, x: this.tileX(p.x) + 32, bottom: this.tileY(p.y) + 64 + (p.type === 'lantern' ? 2 : 4) });
      }
      list.sort((a, b) => a.bottom - b.bottom);
      ctx.imageSmoothingEnabled = false;
      for (const p of list) {
        const img = Assets.get(p.img);
        if (!img) continue;
        ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.bottom - img.height));
      }
    }

    /* ---------- highlights */
    drawHighlights(ctx, now) {
      const state = this.state;
      const pulse = 0.5 + 0.5 * Math.sin(now / 180);
      const sel = this.selUnit();
      const keyH = this.hover.x >= 0 ? Core.key(this.hover.x, this.hover.y) : '';
      // selected unit frame
      if (sel) {
        const px = this.tileX(sel.x), py = this.tileY(sel.y);
        Gfx.rect(ctx, px + 1, py + 1, TILE - 2, 3, Gfx.hexA('#ffe08a', 0.75 + pulse * 0.25));
        Gfx.rect(ctx, px + 1, py + TILE - 4, TILE - 2, 3, Gfx.hexA('#ffe08a', 0.75 + pulse * 0.25));
        Gfx.rect(ctx, px + 1, py + 1, 3, TILE - 2, Gfx.hexA('#ffe08a', 0.75 + pulse * 0.25));
        Gfx.rect(ctx, px + TILE - 4, py + 1, 3, TILE - 2, Gfx.hexA('#ffe08a', 0.75 + pulse * 0.25));
      }
      // active enemy frame
      if (this.activeEnemy) {
        const e = this.unit(this.activeEnemy);
        if (e && e.alive) {
          const px = this.tileX(e.x), py = this.tileY(e.y);
          Gfx.brackets(ctx, px + 2, py + 2, TILE - 4, TILE - 4, Gfx.hexA('#ff6b6b', 0.7 + pulse * 0.3), 14, 3);
        }
      }
      // move range
      if (this.mode === 'move' && this.moveRange && sel) {
        for (const v of this.moveRange.tiles.values()) {
          if (v.x === sel.x && v.y === sel.y) continue;
          const px = this.tileX(v.x), py = this.tileY(v.y);
          Gfx.rect(ctx, px + 1, py + 1, TILE - 2, TILE - 2, 'rgba(58,150,255,0.30)');
          Gfx.rect(ctx, px + 1, py + 1, TILE - 2, 2, 'rgba(140,215,255,0.85)');
          Gfx.rect(ctx, px + 1, py + TILE - 3, TILE - 2, 2, 'rgba(140,215,255,0.85)');
          Gfx.rect(ctx, px + 1, py + 1, 2, TILE - 2, 'rgba(140,215,255,0.85)');
          Gfx.rect(ctx, px + TILE - 3, py + 1, 2, TILE - 2, 'rgba(140,215,255,0.85)');
        }
        // path preview under hover
        if (keyH && this.moveRange.tiles.has(keyH) && !(this.hover.x === sel.x && this.hover.y === sel.y)) {
          const path = Core.pathFromRange(this.moveRange, this.hover.x, this.hover.y);
          for (let i = 0; i < path.length; i++) {
            const p = path[i];
            const px = this.tileX(p.x), py = this.tileY(p.y);
            Gfx.rect(ctx, px + 6, py + 6, TILE - 12, TILE - 12, 'rgba(255,216,110,0.28)');
            ctx.fillStyle = '#ffe08a';
            ctx.fillRect(px + 30, py + 30, 4, 4);
            if (i === path.length - 1) Gfx.brackets(ctx, px + 2, py + 2, TILE - 4, TILE - 4, '#fff2c0', 12, 3);
          }
        }
      }
      // targeting
      if (this.mode === 'target' && sel && this.activeSkill) {
        const sk = this.activeSkill;
        if (sk.target === 'tile') {
          for (const k of this.targetTiles) {
            const [x, y] = k.split(',').map(Number);
            const px = this.tileX(x), py = this.tileY(y);
            Gfx.rect(ctx, px + 1, py + 1, TILE - 2, TILE - 2, 'rgba(255,120,70,0.12)');
            ctx.fillStyle = 'rgba(255,170,100,0.5)';
            ctx.fillRect(px + 2, py + 2, 4, 2); ctx.fillRect(px + 2, py + 2, 2, 4);
            ctx.fillRect(px + TILE - 6, py + 2, 4, 2); ctx.fillRect(px + TILE - 4, py + 2, 2, 4);
            ctx.fillRect(px + 2, py + TILE - 4, 4, 2); ctx.fillRect(px + 2, py + TILE - 6, 2, 4);
            ctx.fillRect(px + TILE - 6, py + TILE - 4, 4, 2); ctx.fillRect(px + TILE - 4, py + TILE - 6, 2, 4);
          }
          if (keyH && this.targetTiles.has(keyH)) {
            const res = Core.resolveSkill(state, sel, sk, this.hover.x, this.hover.y);
            for (const tl of res.tiles) {
              const px = this.tileX(tl.x), py = this.tileY(tl.y);
              Gfx.rect(ctx, px, py, TILE, TILE, 'rgba(255,90,60,0.34)');
              Gfx.rect(ctx, px, py, TILE, 2, 'rgba(255,170,110,0.95)');
              Gfx.rect(ctx, px, py + TILE - 2, TILE, 2, 'rgba(255,170,110,0.95)');
              Gfx.rect(ctx, px, py, 2, TILE, 'rgba(255,170,110,0.95)');
              Gfx.rect(ctx, px + TILE - 2, py, 2, TILE, 'rgba(255,170,110,0.95)');
            }
          }
        } else {
          const col = sk.type === 'wall' ? '#e0b478' : (sk.type === 'prison' ? '#4fc3ff' : (sk.type === 'heal' || sk.type === 'buff' ? '#6fe08a' : '#ff6b6b'));
          for (const k of this.targetTiles) {
            const [x, y] = k.split(',').map(Number);
            const px = this.tileX(x), py = this.tileY(y);
            const isH = k === keyH;
            Gfx.rect(ctx, px + 1, py + 1, TILE - 2, TILE - 2, Gfx.hexA(col, isH ? 0.3 : 0.1 + pulse * 0.08));
            Gfx.brackets(ctx, px + 2, py + 2, TILE - 4, TILE - 4, isH ? '#ffffff' : col, 13, 3);
          }
          if (sk.type === 'wall' && keyH && this.targetTiles.has(keyH)) {
            const [hx, hy] = keyH.split(',').map(Number);
            ctx.save();
            ctx.globalAlpha = 0.5 + pulse * 0.14;
            if (sk.special === 'shukakuShield') {
              const pair = Core.shukakuPair(state, { x: hx, y: hy });
              if (pair) {
                this.drawUnitSprite(ctx, 'fx_shukaku_shield_a', 0, this.cx(pair.top.x), this.baseY(pair.top.y), 1, false);
                this.drawUnitSprite(ctx, 'fx_shukaku_shield_b', 0, this.cx(pair.bottom.x), this.baseY(pair.bottom.y), 1, false);
              }
            } else {
              this.drawUnitSprite(ctx, sk.wallSprite || 'fx_wall', 0, this.cx(hx), this.baseY(hy), 1, false);
            }
            ctx.restore();
          }
        }
      }
      // 基础指引·攻击步骤：高亮当前忍者技能可攻击到的敌人
      const tstep = this.tutorialStep();
      if (tstep && tstep.id === 'attack' && this.mode === 'action' && sel) {
        for (const e of this.combatEnemies()) {
          if (!e.alive) continue;
          const canHit = sel.skills.some(sid => {
            const sk2 = SKILLS[sid];
            if (!sk2 || (sk2.type !== 'attack' && sk2.type !== 'aoe')) return false;
            if (sk2.type === 'summon' || sk2.type === 'heal' || sk2.type === 'buff') return false;
            const r = Core.resolveSkill(state, sel, sk2, e.x, e.y);
            return r.valid && r.hits.some(h => h.unit === e);
          });
          if (!canHit) continue;
          const px = this.tileX(e.x), py = this.tileY(e.y);
          Gfx.brackets(ctx, px + 1, py + 1, TILE - 2, TILE - 2, Gfx.hexA('#ffe066', 0.7 + pulse * 0.3), 15, 4);
        }
      }
    }

    drawHoverCursor(ctx, now) {
      if (this.hover.x < 0 || this.cutin || this.overlay) return;
      const px = this.tileX(this.hover.x), py = this.tileY(this.hover.y);
      let col = 'rgba(255,255,255,0.85)';
      if (this.mode === 'move' && this.moveRange && this.moveRange.tiles.has(Core.key(this.hover.x, this.hover.y))) col = '#ffe08a';
      if (this.mode === 'target' && this.targetTiles && this.targetTiles.has(Core.key(this.hover.x, this.hover.y))) col = '#ffffff';
      const bob = Math.round(Math.sin(now / 160) * 1.5);
      Gfx.brackets(ctx, px + 1 + bob, py + 1 + bob, TILE - 2 - bob * 2, TILE - 2 - bob * 2, col, 10, 2);
    }

    /* ---------- units */
    drawDeaths(ctx, now) {
      for (let i = this.deaths.length - 1; i >= 0; i--) {
        const d = this.deaths[i];
        const p = (now - d.t0) / 760;
        if (p >= 1) { this.deaths.splice(i, 1); continue; }
        const u = d.u;
        const cx = this.cx(d.x), baseY = this.baseY(d.y);
        // 有倒地动画（Faint）素材时播放倒地动作并停留在地面淡出；否则沿用旧版待机帧上浮淡出
        const faintName = (u.sprite && u.sprite.faint && ASSET_META[u.sprite.faint]) ? u.sprite.faint : null;
        const stripName = faintName || u.sprite.idle;
        const meta = ASSET_META[stripName];
        const f = meta && meta.n > 1 ? (faintName ? this.stripFrame(meta, (now - d.t0) / 1000, false) : Math.floor((d.t0 / 1000) * meta.fps) % meta.n) : 0;
        ctx.save();
        ctx.globalAlpha = faintName ? (p < 0.72 ? 0.95 : Math.max(0, (1 - p) / 0.28) * 0.85) : (1 - p) * 0.85;
        if (p > 0.35 && !faintName) ctx.globalCompositeOperation = 'lighter';
        const img = Assets.get('unit:' + stripName);
        if (img && meta) {
          const w = Math.round(meta.w * u.scale), h = Math.round(meta.h * u.scale);
          const fa = (meta.anchors && meta.anchors[f]) ? meta.anchors[f] : null;
          const ax = fa ? fa[0] : (meta.anchor ? meta.anchor[0] : meta.w / 2);
          const ay = fa ? fa[1] : (meta.anchor ? meta.anchor[1] : meta.h);
          if (u.facing === -1) { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0); }
          ctx.drawImage(img, f * meta.w, 0, meta.w, meta.h, Math.round(cx - ax * u.scale), Math.round(baseY - ay * u.scale + (faintName ? 0 : p * 16)), w, h);
        }
        ctx.restore();
      }
    }

    drawUnit(ctx, u, now, t) {
      // 沙暴掩埋：被砂子覆盖在原地，沙子渐隐结束前不显示（也不显示血条/状态）
      if (Core.hasStatus(u, 'sandBuried')) return;
      if (u._sandRevealAt && now < u._sandRevealAt) return;
      // 奥义演出期间隐藏本体（由带人物的 GIF 特效代替显示）
      if (u._invisible) return;
      const meta = ASSET_META[u.sprite.idle];
      let cx = this.cx(u.x), baseY = this.baseY(u.y);
      // movement interpolation
      const mv = this.moves[u.uid];
      if (mv) {
        const p = clamp((now - mv.t0) / mv.dur, 0, 1);
        cx = lerp(MAP_X + mv.fx * TILE + 32, MAP_X + mv.tx * TILE + 32, p);
        baseY = lerp(MAP_Y + mv.fy * TILE + 55, MAP_Y + mv.ty * TILE + 55, p) - (mv.smooth ? 0 : Math.sin(p * Math.PI) * 9);
      }
      // scripted pose override (狮子连弹 dash kick / overhead flip kick)
      let shCx = cx, shBaseY = baseY;
      const ps = this.poses[u.uid];
      if (ps) {
        cx = ps.cx; baseY = ps.baseY;
        if (ps.groundCx != null) { shCx = ps.groundCx; shBaseY = ps.groundBaseY; }
      }
      const wallUnit = !!u.isWall;
      const dummy = !!u.isDummy;
      const prisonSt = Core.hasStatus(u, 'waterPrison');
      const bindSt = Core.hasStatus(u, 'puppetBind');
      const coffinSt = Core.hasStatus(u, 'sandCoffin');
      const shieldGiant = wallUnit && !!u.shieldPairUid;
      const giantNow = Core.isGiant(u) && !wallUnit;
      // shadow + team ring
      ctx.save();
      if (!shieldGiant || u.wallPart === 'bottom') {
        ctx.fillStyle = 'rgba(0,0,0,' + (ps && ps.groundBaseY != null ? '0.28' : '0.38') + ')';
        if (shieldGiant) {
          ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, 76, 16, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, giantNow ? 48 : (wallUnit ? 31 : (dummy ? 27 : 23)), giantNow ? 15 : (wallUnit ? 11 : 9), 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (dummy) {
        ctx.strokeStyle = 'rgba(232,186,122,0.85)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, 27, 10, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (shieldGiant) {
        if (u.wallPart === 'bottom') {
          ctx.strokeStyle = 'rgba(217,164,92,0.5)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, 68, 14, 0, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (wallUnit) {
        ctx.strokeStyle = 'rgba(217,164,92,0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, 29, 10, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        const cloneLook = u.isClone || u.isWaterClone;
        let ringCol = cloneLook ? (u.isWaterClone ? 'rgba(127,224,255,0.95)' : 'rgba(255,224,138,0.95)') : (u.team === 'ally' ? 'rgba(79,195,255,0.95)' : 'rgba(255,93,93,0.95)');
        if (Core.heartState(u)) ringCol = 'rgba(201,160,255,0.95)'; // 心转身之术：施术者昏迷 / 被控者受控（紫色环）
        if (Core.isGiant(u)) ringCol = 'rgba(255,176,74,0.95)'; // 倍化之术：巨大化（橙金环）
        if (Core.shadowBindState(u) || Core.hasStatus(u, 'shadowStitch')) ringCol = 'rgba(140,150,178,0.95)'; // 鹿丸影子秘术：影子相连 / 影缝
        else if (Core.hasStatus(u, 'shadowExpand') || Core.shadowExpandHolding(this.state, u)) ringCol = 'rgba(104,114,136,0.95)'; // 影子扩张 / 被扩张禁锢
        ctx.strokeStyle = ringCol; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, giantNow ? 49 : 25, giantNow ? 15 : 9, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (this.selected === u.uid) {
        ctx.strokeStyle = 'rgba(255,224,138,' + (0.6 + 0.4 * Math.sin(now / 170)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, giantNow ? 56 : 30, giantNow ? 18 : 12, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // 基础指引·选择人物：给可选我方单位加脉动金环与向下箭头
      const tstepNow = this.tutorialStep();
      if (tstepNow && tstepNow.id === 'select' && u.team === 'ally' && u.alive && !u.acted && !u.isStoryNpc) {
        const tp = 0.55 + 0.45 * Math.sin(now / 180 + u.x * 0.7);
        ctx.strokeStyle = 'rgba(255,224,102,' + tp + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(shCx, shBaseY - 2, 31 + Math.sin(now / 180) * 2, 12, 0, 0, Math.PI * 2); ctx.stroke();
        const im0 = giantNow && ASSET_META[u.sprite.giant] ? ASSET_META[u.sprite.giant] : ASSET_META[u.sprite.idle];
        const ay0 = shBaseY - ((im0 ? (im0.ch || im0.h) : 50) * (u.scale || 2)) - 22 + Math.round(Math.sin(now / 180) * 3);
        ctx.fillStyle = '#0a0c16'; ctx.fillRect(cx - 12, ay0 - 2, 24, 15);
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(cx - 8, ay0 + 1); ctx.lineTo(cx + 8, ay0 + 1); ctx.lineTo(cx, ay0 + 10); ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      // decide strip & frame (priority: 水牢定格 > action/move anim > hurt > idle)
      let name = u.sprite.idle, frame = 0, offY = 0, shakeX = 0;
      const idleMeta = ASSET_META[name];
      let used = false;
      if (prisonSt) {
        // 水牢持续中：施术者先播完「水牢之术」再停在最后一帧；被困者先播完受击动作再停在最后一帧
        const isCaster = prisonSt.role === 'caster';
        let holdName = isCaster ? (prisonSt.holdStrip || 'zabuza_prison') : ((u.sprite.hurt && ASSET_META[u.sprite.hurt]) ? u.sprite.hurt : u.sprite.idle);
        if (!ASSET_META[holdName]) holdName = u.sprite.idle;
        const hm = ASSET_META[holdName];
        let playAge = -1;
        if (isCaster) {
          if (u.anim && u.anim.name === holdName) playAge = (now - u.anim.t0) / 1000;
        } else {
          if (u.hurt && u.hurt.name === holdName) playAge = (now - u.hurt.t0) / 1000;
        }
        const hdur = hm ? this.stripDuration(hm) : 0;
        if (hm && playAge >= 0 && playAge < hdur) {
          name = holdName; frame = this.stripFrame(hm, playAge, false); used = true;
        } else {
          u.anim = null;
          if (!isCaster) u.hurt = null;
          name = holdName; frame = hm ? Math.max(0, hm.n - 1) : 0; used = true;
        }
        offY = 0;
      } else if (Core.isHeartCaster(u) && !(u.hurt && ASSET_META[u.hurt.name] && (now - u.hurt.t0) < u.hurt.dur + 60)) {
        // 心转身之术维持中：井野保持昏迷动作（受击瞬间仍播放受击素材）
        const comaName = (u.sprite.coma && ASSET_META[u.sprite.coma]) ? u.sprite.coma : u.sprite.idle;
        const cm = ASSET_META[comaName];
        name = comaName; used = true; offY = 0;
        if (cm && cm.n > 1) {
          const cd = this.stripDuration(cm);
          frame = this.stripFrame(cm, ((t + u.x * 0.31) % cd + cd) % cd, false);
        } else frame = 0;
      } else if (u.anim) {
        const am = ASSET_META[u.anim.name];
        const age = (now - u.anim.t0) / 1000;
        if (!am) { u.anim = null; }
        else {
          const dur = this.stripDuration(am);
          if (!u.anim.loop && age >= dur) {
            if (u.anim.hold) {
              // 定格在最后一帧（万蛇罗之阵：保持趴下动作直到特效播放完毕）
              name = u.anim.name; frame = Math.max(0, am.n - 1); used = true;
            } else u.anim = null;
          } else {
            name = u.anim.name; frame = this.stripFrame(am, age, !!u.anim.loop); used = true;
          }
        }
      }
      if (!used && Core.isGiant(u)) {
        // 倍化之术维持中：保持巨大化站姿（skill1 最后一帧，静态大立绘）；受击时只晃动不换小受击素材
        const gName = (u.sprite.giant && ASSET_META[u.sprite.giant]) ? u.sprite.giant : u.sprite.idle;
        const gm = ASSET_META[gName];
        name = gName; used = true; offY = 0;
        if (gm && gm.n > 1) {
          const gd = this.stripDuration(gm);
          frame = this.stripFrame(gm, ((t + u.x * 0.31) % gd + gd) % gd, false);
        } else frame = 0;
        if (u.hurt) {
          const hAge = now - u.hurt.t0;
          if (!ASSET_META[u.hurt.name] || hAge >= u.hurt.dur + 60) u.hurt = null;
          else shakeX = Math.sin(hAge / 16) * 4 * Math.max(0, 1 - hAge / u.hurt.dur);
        }
      }
      if (!used && (Core.hasStatus(u, 'shadowExpand') || Core.isStitchCaster(u))) {
        // 鹿丸维持影子扩张术 / 影缝之术：保持结印动作（cast 素材最后一帧定格）；受击时只晃动
        const csName = (u.sprite.cast && ASSET_META[u.sprite.cast]) ? u.sprite.cast : u.sprite.idle;
        const cm2 = ASSET_META[csName];
        name = csName; frame = cm2 ? Math.max(0, cm2.n - 1) : 0; used = true; offY = 0;
        if (u.hurt) {
          const hAge = now - u.hurt.t0;
          if (!ASSET_META[u.hurt.name] || hAge >= u.hurt.dur + 60) u.hurt = null;
          else shakeX = Math.sin(hAge / 16) * 3 * Math.max(0, 1 - hAge / u.hurt.dur);
        }
      }
      if (!used && u.hurt) {
        const hm = ASSET_META[u.hurt.name];
        const ageMs = now - u.hurt.t0;
        if (!hm || ageMs >= u.hurt.dur + 60) u.hurt = null;
        else {
          name = u.hurt.name; frame = this.stripFrame(hm, ageMs / 1000, false); used = true;
          shakeX = Math.sin(ageMs / 16) * 3 * Math.max(0, 1 - ageMs / u.hurt.dur);
        }
      }
      if (!used) {
        // 低血量待机变体（素材提供 Low Health 动作行时，生命 ≤30% 使用）
        let idleName = u.sprite.idle;
        if (!wallUnit && !dummy && u.sprite.lowHp && ASSET_META[u.sprite.lowHp] && u.maxHp > 0 && u.hp / u.maxHp <= 0.3) idleName = u.sprite.lowHp;
        const mIdle = ASSET_META[idleName] || idleMeta;
        name = idleName;
        const idDur = this.stripDuration(mIdle);
        if (!wallUnit && !dummy && mIdle && mIdle.n > 1) frame = this.stripFrame(mIdle, ((t + u.x * 0.37 + u.y * 0.53) % idDur + idDur) % idDur, false);
        else frame = 0;
        // 待机动作由素材帧本身自带呼吸起伏，这里不再叠加额外的上下摆动
        offY = 0;
      }
      // 木桩受击晃动反馈
      if (dummy && u.hitT) {
        const ht = now - u.hitT;
        if (ht < 360) shakeX = Math.sin(ht / 15) * 4 * Math.max(0, 1 - ht / 360);
        else u.hitT = 0;
      }
      // lunge offset
      let lx = cx + shakeX, ly = baseY;
      const lg = this.lunges[u.uid];
      if (lg) {
        const p = (now - lg.t0) / lg.dur;
        if (p >= 1) delete this.lunges[u.uid];
        else { const s = Math.sin(p * Math.PI); lx += lg.dx * s; ly += lg.dy * s; }
      }
      const actedDim = (u.team === 'ally' && this.state.phase === 'player' && u.acted && this.selected !== u.uid);
      ctx.save();
      ctx.globalAlpha = bindSt ? 1 : (actedDim ? 0.8 : ((u.isClone || u.isStoryClone) ? 0.94 : (wallUnit ? 1 : 1)));
      const faceFlip = (ps && ps.facing != null ? ps.facing : u.facing) === -1;
      if (bindSt) {
        // 黑蚁禁锢：隐藏敌人贴图，改画黑蚁傀儡（召唤动画播完后保持最后一帧不动）
        const km = ASSET_META['kankuro_kuroari'];
        if (km) {
          const kd = this.stripDuration(km);
          let kf = Math.max(0, km.n - 1);
          if (bindSt.animT0) {
            const age = (now - bindSt.animT0) / 1000;
            if (age >= 0 && age < kd) kf = this.stripFrame(km, age, false);
          }
          this.drawUnitSprite(ctx, 'kankuro_kuroari', kf, lx, ly + offY, 1.42, false, null);
        }
      } else if (coffinSt) {
        // 砂缚柩：目标被沙子包裹，隐藏贴图并显示沙球（保持最后一帧）
        const cm = ASSET_META['fx_sand_coffin'];
        const cf = cm ? Math.max(0, cm.n - 1) : 0;
        this.drawUnitSprite(ctx, 'fx_sand_coffin', cf, lx, ly + offY, 1.36, false, null);
      } else {
        this.drawUnitSprite(ctx, name, frame, lx, ly + offY, u.scale, faceFlip, u.isWaterClone ? '#3fb8ff' : null);
        // 虫噬包裹：黑色寄坏虫像素粒子由下往上逐渐覆盖目标贴图全部
        if (Core.hasStatus(u, 'bugWrap')) this.drawBugWrap(ctx, u, name, frame, lx, ly + offY, u.scale, faceFlip, now);
      }
      ctx.restore();

      // 守鹤之盾：上下两格共享血量，只在最上方一格显示血条/状态，避免出现两条血条
      if (wallUnit && u.shieldPairUid && u.wallPart === 'bottom') return;

      // HUD: HP bar, shield, statuses, boss tag, active arrow
      const hudMeta = Core.isGiant(u) ? (ASSET_META[u.sprite.giant] || idleMeta) : idleMeta;
      const idleH = (hudMeta ? (hudMeta.ch || hudMeta.h) : 50) * u.scale;
      let barY = baseY - idleH - 14;
      barY = Math.max(barY, MAP_Y + 26);
      const bw = 50, bh = 6, bx = Math.round(cx - bw / 2);
      const pct = dummy ? 1 : u.hp / u.maxHp;
      const hpCol = dummy ? '#d8b37a' : (wallUnit ? (pct > 0.5 ? '#e0b478' : pct > 0.25 ? '#c48c52' : '#8f5a2c') : (u.team === 'ally' ? (pct > 0.5 ? '#5fe08a' : pct > 0.25 ? '#ffd166' : '#ff6b6b') : (pct > 0.5 ? '#ff6b6b' : pct > 0.25 ? '#ff8a4c' : '#ff4a4a')));
      // backing plate
      Gfx.rect(ctx, bx - 3, barY - 3, bw + 6, bh + 6, 'rgba(6,8,16,0.78)');
      Gfx.rect(ctx, bx - 1, barY - 1, bw + 2, bh + 2, '#060812');
      Gfx.rect(ctx, bx, barY, bw, bh, '#222a42');
      Gfx.rect(ctx, bx, barY, Math.round(bw * pct), bh, hpCol);
      Gfx.rect(ctx, bx, barY, Math.round(bw * pct), 2, 'rgba(255,255,255,0.3)');
      if (dummy) Gfx.text(ctx, '∞', cx, barY + bh / 2 + 1, { size: 12, color: '#3a2410', align: 'center', baseline: 'middle', shadow: false });
      const sh = Core.shieldValue(u);
      if (sh > 0) {
        const sw = Math.min(bw, Math.round(bw * Math.min(1, sh / 50)));
        Gfx.rect(ctx, bx, barY + bh + 2, bw, 3, '#102030');
        Gfx.rect(ctx, bx, barY + bh + 2, sw, 3, '#7fe6ff');
      }
      // statuses chips
      const sts = u.statuses.slice(0, 6);
      if (sts.length) {
        const totalW = sts.length * 17 - 1;
        let sx = Math.round(cx - totalW / 2), sy = barY - 19;
        for (const st of sts) {
          const inf = st.type === 'heartControl' ? (st.role === 'caster' ? { label: '昏', color: '#d8b4ff' } : { label: '控', color: '#c9a0ff' }) : (STATUS_INFO[st.type] || { label: '?', color: '#ccc' });
          Gfx.rect(ctx, sx - 1, sy - 1, 17, 17, '#060812');
          Gfx.rect(ctx, sx, sy, 15, 15, Gfx.hexA(inf.color, 0.28));
          Gfx.rect(ctx, sx, sy, 15, 2, inf.color);
          Gfx.text(ctx, inf.label, sx + 7.5, sy + 8.5, { size: 12, color: inf.color, align: 'center', baseline: 'middle', shadow: false });
          sx += 17;
        }
      }
      if (u.isBoss || u.isClone || u.isWaterClone || wallUnit || dummy || u.isStoryNpc) {
        const yTag = sts.length ? barY - 37 : barY - 19;
        const tagText = dummy ? '木桩 · ∞' : (wallUnit ? u.name : (u.isKibaClone ? (u.cloneLabel || '兽人分身') : (u.isClone ? (u.isWaterClone ? '水分身' : '影分身') : (u.isWaterClone ? (u.cloneLabel || '水分身') : u.name))));
        const tagCol = (wallUnit || dummy) ? '#f0d090' : (u.isKibaClone ? '#f0c8a0' : (u.isWaterClone ? '#9fe0ff' : (u.isClone ? '#ffe08a' : (u.isStoryNpc ? '#e8e0c8' : '#ffd166'))));
        const nw = Gfx.measure(ctx, tagText, 12);
        Gfx.rect(ctx, Math.round(cx - nw / 2 - 5), yTag - 1, nw + 10, 16, 'rgba(8,8,16,0.82)');
        Gfx.text(ctx, tagText, cx, yTag + 7.5, { size: 12, color: tagCol, align: 'center', baseline: 'middle' });
      }
      // active arrow
      if (u.team === 'ally' && !u.isStoryNpc && this.state.phase === 'player' && this.canCommand(u) && !this.overlay && this.mode === 'idle') {
        const ay = barY - (sts.length ? 20 : 3) - 16 + Math.round(Math.sin(now / 170 + u.x) * 3);
        Gfx.rect(ctx, cx - 11, ay - 2, 22, 15, '#0a0c16');
        Gfx.rect(ctx, cx - 9, ay, 18, 11, '#ffd166');
        ctx.fillStyle = '#0a0c16';
        ctx.beginPath(); ctx.moveTo(cx - 5, ay + 2); ctx.lineTo(cx + 5, ay + 2); ctx.lineTo(cx, ay + 8); ctx.closePath(); ctx.fill();
        Gfx.rect(ctx, cx - 9, ay, 18, 2, '#fff0b8');
      }
    }

    drawUnitSprite(ctx, name, frame, cx, baseY, sc, flip, tint) {
      const meta = ASSET_META[name];
      const img = Assets.get('unit:' + name) || Assets.get('fx:' + name);
      if (!meta || !img) {
        // fallback block
        Gfx.rect(ctx, cx - 16, baseY - 42, 32, 42, '#888');
        return;
      }
      const f = meta.n > 1 ? ((Math.floor(frame) % meta.n) + meta.n) % meta.n : 0;
      const w = Math.round(meta.w * sc), h = Math.round(meta.h * sc);
      // 原画布帧（如再不斩/白/鼬的新素材）通过 meta.anchor / 逐帧 meta.anchors 对齐到脚底中心
      // （再不斩因斩首大刀巨大，逐帧 anchors 取躯干中心而非内容包围盒中心）
      const fa = (meta.anchors && meta.anchors[f]) ? meta.anchors[f] : null;
      const ax = fa ? fa[0] : (meta.anchor ? meta.anchor[0] : meta.w / 2);
      const ay = fa ? fa[1] : (meta.anchor ? meta.anchor[1] : meta.h);
      let src = img, sx = f * meta.w;
      if (tint) {
        // 水分身：给本体贴图叠一层水蓝染色（缓存，避免每帧重建）
        const key = name + '|' + f + '|' + tint;
        let cv = this.unitTintCache[key];
        if (!cv) {
          cv = document.createElement('canvas'); cv.width = meta.w; cv.height = meta.h;
          const c2 = cv.getContext('2d'); c2.imageSmoothingEnabled = false;
          c2.drawImage(img, f * meta.w, 0, meta.w, meta.h, 0, 0, meta.w, meta.h);
          c2.globalCompositeOperation = 'source-atop';
          c2.fillStyle = Gfx.hexA(tint, 0.46);
          c2.fillRect(0, 0, meta.w, meta.h);
          this.unitTintCache[key] = cv;
        }
        src = cv; sx = 0;
      }
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (flip) { ctx.translate(Math.round(cx), 0); ctx.scale(-1, 1); ctx.translate(-Math.round(cx), 0); }
      ctx.drawImage(src, sx, 0, meta.w, meta.h, Math.round(cx - ax * sc), Math.round(baseY - ay * sc), w, h);
      ctx.restore();
    }

    /* 水牢水球：套在每一个被水牢困住的目标身上（循环播放 fx_water_prison） */
    drawPrisons(ctx, now) {
      const state = this.state;
      const meta = ASSET_META['fx_water_prison'], img = Assets.get('fx:fx_water_prison');
      for (const u of state.units) {
        const st = Core.hasStatus(u, 'waterPrison');
        if (!st || st.role !== 'target' || !u.alive) continue;
        const tcx = this.cx(u.x), tcy = this.baseY(u.y);
        const age = Math.max(0, now - (st.t0 || 0));
        const p = clamp(age / 200, 0, 1);
        if (meta && img) {
          const w = 152, h = Math.round(w * meta.h / meta.w);
          const f = meta.n > 1 ? Math.floor(age / 1000 * (meta.fps || 24) + u.x * 0.7) % meta.n : 0;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = p;
          ctx.drawImage(img, ((f % meta.n) + meta.n) % meta.n * meta.w, 0, meta.w, meta.h, Math.round(tcx - w / 2), Math.round(tcy - 34 - h / 2), w, h);
          ctx.restore();
        }
      }
    }

    /* ---------- fx rendering */
    /* 鸣人连弹：影分身（纯演出单位，不占格子/不参与结算） */
    drawNarutoCombo(ctx, now) {
      const nc = this.narutoCombo;
      if (!nc || nc.cloneT0 == null || now < nc.cloneT0) return;
      const meta = ASSET_META['naruto_combo_clone'], img = Assets.get('unit:naruto_combo_clone');
      if (!meta || !img) return;
      const age = (now - nc.cloneT0) / 1000;
      const f = this.stripFrame(meta, age, false);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath(); ctx.ellipse(nc.cx, nc.baseY - 2, 23, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,224,138,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(nc.cx, nc.baseY - 2, 25, 9, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.95;
      this.drawUnitSprite(ctx, 'naruto_combo_clone', f, nc.cx, nc.baseY, nc.scale, nc.facing === -1, null);
      ctx.restore();
    }

    /* 残留风场回合结算（手鞠奥义） */
    processFieldTicks() {
      // 烟雾弹场倒计时（犬冢牙）：每整回合 -1，到期自动消散
      if (this.state.smokeZones && this.state.smokeZones.length) {
        const expired = Core.tickSmokeZones(this.state);
        for (const z of expired) this.addLog('💨 烟雾渐渐散去。', '#a8a8b4');
      }
      const state = this.state;
      const evs = Core.tickFields(state);
      let any = false;
      for (const e of evs) {
        if (e.hits.length) any = true;
        const owner = state.units.find(x => x.uid === e.field.ownerUid) || null;
        for (const h of e.hits) {
          const u = h.unit;
          this.flushRageFx(u);
          this.floaterUnit(u, '风伤 -' + h.total + (h.absorbed ? ' 盾-' + h.absorbed : ''), h.died ? '#ffd166' : '#b8f0e0', { size: 22 });
          this.addLog(`🌪 风系力场切割 ${u.name} -${h.total}${h.absorbed ? `（护盾吸收${h.absorbed}）` : ''}${h.died ? ' 倒下' : ''}`, '#9fe8d8');
          if (!u.isWall && !u.isDummy) {
            if (e.field.team === 'ally') {
              state.stats.damageDealt += h.total;
              state.stats.byUnit[e.field.ownerUid] = (state.stats.byUnit[e.field.ownerUid] || 0) + h.total;
            } else state.stats.damageTaken += h.total;
          }
          if (h.link) {
            const lk = h.link;
            this.floaterUnit(lk.caster, `同调 -${lk.amount}`, '#c9a0ff', { size: 18, dy: 8, delay: 90 });
            this.addLog(`💗 ${lk.target.name} 受到风场伤害，昏迷中的 ${lk.caster.name} 同步承受 ${lk.amount} 点伤害（心转身·同调）。`, '#c9a0ff');
            if (lk.died) this.onUnitDeath(lk.caster, null);
          }
          if (h.died) {
            if (e.field.team === 'ally') state.stats.kills++;
            this.onUnitDeath(u, null);
          }
        }
        if (e.expired) this.addLog('🌪 风系力场渐渐散去。', '#9fb2d8');
      }
      if (any) { AudioMan.play('sfx_slam', 0.45); this.screenShake(4, 180); }
      return evs;
    }

    /* 风系力场（手鞠残留风场）：在受影响 3×3 格子内逐格铺上风场特效（地面层，画在角色下层，不遮挡人物） */
    drawWindFields(ctx, now) {
      const fields = this.state.fields || [];
      if (!fields.length) return;
      const meta = ASSET_META['fx_wind_field'], img = Assets.get('fx:fx_wind_field');
      if (!meta || !img) return;
      for (const f of fields) {
        const rad = f.radius || 1;
        const frameBase = (now / 1000) * (meta.fps || 16);
        const w = 68, h = Math.round(w * meta.h / meta.w);
        for (let y = f.y - rad; y <= f.y + rad; y++) {
          for (let x = f.x - rad; x <= f.x + rad; x++) {
            if (Core.cheb({ x, y }, f) > rad) continue;
            if (!Core.inBounds(this.state, x, y)) continue;
            const fcx = this.cx(x), fcy = MAP_Y + y * TILE + 32;
            const frame = meta.n > 1 ? ((Math.floor(frameBase + (x * 0.37 + y * 0.53)) % meta.n) + meta.n) % meta.n : 0;
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.globalAlpha = f.turns === 1 ? (0.62 + 0.24 * (0.5 + 0.5 * Math.sin(now / 120))) : 0.92;
            ctx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, Math.round(fcx - w / 2), Math.round(fcy - h / 2), w, h);
            ctx.restore();
          }
        }
      }
    }

    /* 风系力场的剩余回合标签：单独画在角色上层，避免被站在风场里的人物遮挡 */
    drawWindFieldLabels(ctx, now) {
      const fields = this.state.fields || [];
      if (!fields.length) return;
      for (const f of fields) {
        const txt = '风场 ' + f.turns;
        const tw = Gfx.measure(ctx, txt, 12);
        const bx = this.cx(f.x), by = this.baseY(f.y);
        const ly = Math.max(MAP_Y + 4, Math.round(by - 98));
        Gfx.rect(ctx, Math.round(bx - tw / 2 - 6), ly, Math.round(tw + 12), 18, 'rgba(8,12,20,0.84)');
        Gfx.text(ctx, txt, bx, ly + 9, { size: 12, color: '#b8f4e8', align: 'center', baseline: 'middle' });
      }
    }

    /* 烟雾弹残留浓烟（犬冢牙）：菱形范围内逐格铺像素烟雾，位于角色下层；末回合渐淡 */
    /* 油女志乃·虫分身出场：human Appear 动作条（虫点逐渐聚成人形）铺在落点，播完即由真分身接替 */
    drawShinoCloneAppears(ctx, now) {
      if (!this.shinoAppears || !this.shinoAppears.length) return;
      const meta = ASSET_META['shino_humanappear'];
      if (!meta) return;
      for (let i = this.shinoAppears.length - 1; i >= 0; i--) {
        const a = this.shinoAppears[i];
        const age = now - a.t0;
        if (age >= (a.dur || 1275) + 60) { this.shinoAppears.splice(i, 1); continue; }
        if (age < 0) continue;
        const f = this.stripFrame(meta, age / 1000, false);
        ctx.save();
        ctx.globalAlpha = 0.96;
        this.drawUnitSprite(ctx, 'shino_humanappear', f, this.cx(a.x), this.baseY(a.y), 2.0, false, null);
        ctx.restore();
      }
    }
    /* ---------- 油女志乃：虫群 / 虫噬包裹渲染 ---------- */
    // 虫群：小型三态像素特效（比一个人物占地略大）——出现 fx_shino_swarm_appear →
    // 待机循环 fx_shino_swarm_idle → 消散 fx_shino_swarm_fade，三套同尺寸 96×84 保证位置连续
    drawBugSwarms(ctx, now) {
      const app = ASSET_META['fx_shino_swarm_appear'];
      const idle = ASSET_META['fx_shino_swarm_idle'];
      const fade = ASSET_META['fx_shino_swarm_fade'];
      if (!app || !idle || !fade) return;
      const appMs = this.stripDuration(app) * 1000;
      const fadeMs = this.stripDuration(fade) * 1000;
      const size = 96; // 原始像素 1:1，约 1.5 格宽
      const drawOne = (x, y, mode, age, dur) => {
        let id, meta, frame, alpha = 1;
        if (mode === 'fade') {
          const a = clamp(age / (dur || fadeMs), 0, 1);
          id = 'fx_shino_swarm_fade'; meta = fade;
          frame = this.stripFrame(meta, a * (dur || fadeMs) / 1000, false);
          alpha = 1 - Math.max(0, (a - 0.85) / 0.15);
        } else if (age < appMs) {
          id = 'fx_shino_swarm_appear'; meta = app;
          frame = this.stripFrame(meta, age / 1000, false);
        } else {
          id = 'fx_shino_swarm_idle'; meta = idle;
          const off = ((x * 0.37 + y * 0.61) % 1) * 0.6;
          frame = this.stripFrame(meta, age / 1000 + off, true);
        }
        const img = Assets.get('fx:' + id);
        if (!img) return;
        const cx = this.cx(x), by = this.baseY(y);
        const w = size, h = Math.round(size * meta.h / meta.w);
        // 虫团底部落在格子脚底基准附近（画布中心略上移），不遮挡同格人物的下半身
        const cy = by - 34;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, frame * meta.w, 0, meta.w, meta.h,
                      Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
        ctx.restore();
      };
      for (const sw of (this.state.bugSwarms || [])) drawOne(sw.x, sw.y, 'live', now - (sw.appearT0 || 0));
      if (!this.fadingSwarms) this.fadingSwarms = [];
      for (let i = this.fadingSwarms.length - 1; i >= 0; i--) {
        const f = this.fadingSwarms[i];
        const age = now - f.fadeT0;
        if (age >= f.dur) { this.fadingSwarms.splice(i, 1); continue; }
        drawOne(f.x, f.y, 'fade', age, f.dur);
      }
    }
    drawBugSwarmLabels(ctx, now) {
      const list = this.state.bugSwarms || [];
      if (!list.length) return;
      for (const sw of list) {
        const txt = '虫群 ' + Math.max(0, sw.turns || 0);
        const tw = Gfx.measure(ctx, txt, 12);
        const bx = this.cx(sw.x), ly = Math.round(MAP_Y + sw.y * TILE + TILE - 17);
        Gfx.rect(ctx, Math.round(bx - tw / 2 - 5), ly, Math.round(tw + 10), 16, 'rgba(10,12,10,0.82)');
        Gfx.text(ctx, txt, bx, ly + 8, { size: 12, color: '#d8d0a0', align: 'center', baseline: 'middle' });
      }
    }
    // 读取动作条某一帧的 alpha，生成 4px 粒度的「实体像素格」掩码（按帧缓存，仅首次计算）
    getBugMask(name, frame) {
      const meta = ASSET_META[name], img = Assets.get('unit:' + name) || Assets.get('fx:' + name);
      if (!meta || !img) return null;
      const key = name + '|' + frame;
      if (this._bugMasks[key] !== undefined) return this._bugMasks[key];
      const w = meta.w, h = meta.h;
      let atlas = this._bugMasks[name + '|atlas'];
      if (!atlas) {
        atlas = document.createElement('canvas');
        atlas.width = w * Math.max(1, meta.n); atlas.height = h;
        const c2 = atlas.getContext('2d');
        c2.imageSmoothingEnabled = false;
        c2.drawImage(img, 0, 0);
        this._bugMasks[name + '|atlas'] = atlas;
      }
      const f = meta.n > 1 ? ((Math.floor(frame) % meta.n) + meta.n) % meta.n : 0;
      let data;
      try { data = atlas.getContext('2d').getImageData(f * w, 0, w, h).data; }
      catch (err) { this._bugMasks[key] = null; return null; }
      const cell = 4, cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      const cells = [];
      for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
        let solid = 0, total = 0;
        for (let y = gy * cell; y < Math.min(h, gy * cell + cell); y++) for (let x = gx * cell; x < Math.min(w, gx * cell + cell); x++) {
          total++;
          if (data[(y * w + x) * 4 + 3] > 110) solid++;
        }
        if (total && solid / total >= 0.42) {
          const hv = Math.abs(Math.sin((gx * 127.1 + gy * 311.7) * 0.73) * 43758.5453) % 1;
          // 覆盖顺序：脚底（gy 大）先被虫群淹没，逐渐向上爬到头顶；同高度用伪随机错落
          const ord = clamp((1 - gy / rows) * 0.58 + hv * 0.42, 0, 1);
          cells.push({ gx, gy, ord, hv });
        }
      }
      const mask = { w, h, cell, cells };
      this._bugMasks[key] = mask;
      return mask;
    }
    // 虫噬包裹：在目标当前帧贴图的实体像素上逐格叠画黑色/深灰虫点，由下往上慢慢覆盖全身
    drawBugWrap(ctx, u, name, frame, cx, baseY, sc, flip, now) {
      const st = Core.hasStatus(u, 'bugWrap');
      if (!st) return;
      const meta = ASSET_META[name];
      if (!meta) return;
      const mask = this.getBugMask(name, frame);
      if (!mask || !mask.cells.length) return;
      const ax = meta.anchor ? meta.anchor[0] : meta.w / 2;
      const ay = meta.anchor ? meta.anchor[1] : meta.h;
      const left = cx - ax * sc, top = baseY - ay * sc;
      if (!st.t0) st.t0 = now;
      const age = Math.max(0, now - st.t0);
      const p = clamp(age / 760, 0, 1);
      const cellPx = Math.max(2, Math.round(mask.cell * sc));
      const phase = Math.floor(now / 110);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (flip) { ctx.translate(Math.round(cx), 0); ctx.scale(-1, 1); ctx.translate(-Math.round(cx), 0); }
      const full = p >= 1;
      const reveal = p * 1.1;
      for (const c of mask.cells) {
        if (c.ord > reveal) continue;
        // 完全包裹后仍保留约 10% 游走缝隙并闪烁少量深灰虫点，表现密密麻麻的虫群在爬动
        if (full) {
          const gap = ((c.hv * 9 + (phase % 9)) % 9) / 9;
          if (gap < 0.09) continue;
        }
        const x = Math.round(left + c.gx * mask.cell * sc);
        const y = Math.round(top + c.gy * mask.cell * sc);
        const flick = ((c.gx * 3 + c.gy * 5 + phase) % 11 === 0);
        ctx.globalAlpha = 0.7 + 0.3 * clamp((reveal - c.ord) / 0.08, 0, 1);
        ctx.fillStyle = flick ? '#2c2c34' : (c.hv > 0.84 ? '#15151b' : '#040407');
        ctx.fillRect(x, y, cellPx, cellPx);
      }
      // 边缘溢出的零星飞虫像素（包裹越久越少）
      const eAge = full ? 1 : p;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#050508';
      for (let i = 0; i < 7; i++) {
        const sp = ((i * 173 + phase * (i % 3 + 1)) % 100) / 100;
        const sx = left + (0.08 + sp * 0.84) * mask.w * sc + Math.sin(now / 240 + i * 1.7) * 5;
        const sy = top + (0.12 + ((i * 0.37 + sp * 0.5) % 1) * 0.8) * mask.h * sc - ((now / 90 + i * 17) % 20) * (1 - eAge * 0.5);
        const s = i % 2 ? 3 : 4;
        ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
      }
      ctx.restore();
    }

    drawSmokeZones(ctx, now) {
      const zones = this.state.smokeZones || [];
      if (!zones.length) return;
      const meta = ASSET_META['fx_smoke'], img = Assets.get('fx:fx_smoke');
      for (const z of zones) {
        const rad = z.radius || 2;
        for (let y = z.y - rad; y <= z.y + rad; y++) for (let x = z.x - rad; x <= z.x + rad; x++) {
          if (Math.abs(x - z.x) + Math.abs(y - z.y) > rad) continue;
          if (!Core.inBounds(this.state, x, y)) continue;
          const ccx = this.cx(x), cbase = this.baseY(y);
          if (meta && img) {
            const frame = meta.n > 1 ? Math.floor(now / 110 + x * 0.7 + y * 1.1) % meta.n : 0;
            const w = TILE * 1.5, h = w * (meta.h / meta.w);
            ctx.save(); ctx.imageSmoothingEnabled = false;
            ctx.globalAlpha = (z.turns === 1 ? 0.42 : 0.68) * (0.9 + 0.1 * Math.sin(now / 260 + x));
            ctx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, Math.round(ccx - w / 2), Math.round(cbase - h * 0.82), Math.round(w), Math.round(h));
            ctx.restore();
          } else {
            ctx.save(); ctx.fillStyle = z.turns === 1 ? 'rgba(150,150,160,0.18)' : 'rgba(130,130,140,0.30)';
            ctx.fillRect(MAP_X + x * TILE, MAP_Y + y * TILE, TILE, TILE); ctx.restore();
          }
        }
      }
    }
    /* 烟雾场剩余回合标签（角色上层） */
    drawSmokeLabels(ctx, now) {
      const zones = this.state.smokeZones || [];
      if (!zones.length) return;
      for (const z of zones) {
        const txt = '烟雾 ' + z.turns;
        const tw = Gfx.measure(ctx, txt, 12);
        const bx = this.cx(z.x), by = MAP_Y + z.y * TILE + 32;
        const ly = Math.max(MAP_Y + 4, Math.round(by - 4));
        Gfx.rect(ctx, Math.round(bx - tw / 2 - 6), ly, Math.round(tw + 12), 18, 'rgba(20,20,28,0.82)');
        Gfx.text(ctx, txt, bx, ly + 9, { size: 12, color: '#d8d8e0', align: 'center', baseline: 'middle' });
      }
    }

    /* ---------- 奈良鹿丸：影子秘术地面演出 ---------- */
    // 脚下黑色椭圆（模拟影子）
    drawShadowBlob(ctx, cx, cy, rx, ry, alpha) {
      if (rx <= 0.5 || ry <= 0) return;
      ctx.save();
      const g = ctx.createRadialGradient(cx, cy, ry * 0.15, cx, cy, rx);
      g.addColorStop(0, 'rgba(2,3,8,' + alpha + ')');
      g.addColorStop(0.62, 'rgba(6,8,16,' + (alpha * 0.92) + ')');
      g.addColorStop(0.86, 'rgba(20,24,40,' + (alpha * 0.55) + ')');
      g.addColorStop(1, 'rgba(20,24,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(86,96,130,' + (alpha * 0.6) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.86, ry * 0.82, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    strokeShadowPath(ctx, pts, now, wobble) {
      ctx.beginPath();
      if (pts.length === 2 && !wobble) {
        const a = pts[0], b = pts[1];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d, ny = dx / d;
        const w1 = Math.sin(now / 260) * 6, w2 = Math.sin(now / 230 + 1.7) * 7;
        ctx.moveTo(a.x, a.y);
        ctx.bezierCurveTo(a.x + dx * 0.33 + nx * w1, a.y + dy * 0.33 + ny * w1, a.x + dx * 0.66 + nx * w2, a.y + dy * 0.66 + ny * w2, b.x, b.y);
        return;
      }
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        if (wobble) {
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          const nx = -dy / d, ny = dx / d;
          const w = wobble + Math.sin(now / 200 + i * 1.3) * 2;
          ctx.quadraticCurveTo((a.x + b.x) / 2 + nx * w, (a.y + b.y) / 2 + ny * w * 0.45, b.x, b.y);
        } else {
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.sin(now / 220 + i) * 2.2;
          ctx.quadraticCurveTo(mx, my, b.x, b.y);
        }
      }
    }
    // 持续连接时的暗影连线：干净的黑色暗影带（不带中段突起，仅两人脚下椭圆之间的一条线）
    drawShadowLink(ctx, a, b, now) {
      const pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(58,66,96,0.5)'; ctx.lineWidth = 10;
      this.strokeShadowPath(ctx, pts, now, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(4,6,12,0.96)'; ctx.lineWidth = 6.5;
      this.strokeShadowPath(ctx, pts, now, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(72,80,112,0.7)'; ctx.lineWidth = 1.6;
      const wob = Math.sin(now / 260) * 2.4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + wob * 0.4);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - Math.abs(wob), b.x, b.y - wob * 0.4);
      ctx.stroke();
      ctx.restore();
    }
    // 影子触须（黑色蠕动的暗影带，沿途带小触须突起）
    drawShadowTendril(ctx, pts, now) {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(58,66,96,0.55)'; ctx.lineWidth = 11;
      this.strokeShadowPath(ctx, pts, now, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(4,6,12,0.96)'; ctx.lineWidth = 7;
      this.strokeShadowPath(ctx, pts, now, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(58,64,90,0.85)'; ctx.lineWidth = 2;
      this.strokeShadowPath(ctx, pts, now, 5.5); ctx.stroke();
      // 触须突起（仅绘制在短段上，长跨度不生成巨大突起）
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 120) continue;
        const nx = -dy / d, ny = dx / d;
        const midx = (a.x + b.x) / 2, midy = (a.y + b.y) / 2;
        for (const sgn of [-1, 1]) {
          const tw = (10 + 4 * Math.sin(now / 180 + i * 1.7 + sgn)) * 0.42;
          const hx = midx + nx * sgn * (d * 0.24 + 4), hy = midy + ny * sgn * (d * 0.24 + 4) * 0.45;
          ctx.fillStyle = 'rgba(4,6,12,0.92)';
          ctx.beginPath();
          ctx.moveTo(midx - dx * 0.15, midy - dy * 0.15 * 0.4);
          ctx.quadraticCurveTo(hx, hy - sgn * tw, midx + dx * 0.15, midy + dy * 0.15 * 0.4);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }
    drawExpandCells(ctx, cells, cx, cy, t0, alphaMax) {
      if (!cells) return;
      const now = this.now();
      for (const c of cells) {
        const px = this.tileX(c.x), py = this.tileY(c.y);
        const d = Math.abs(c.x - cx) + Math.abs(c.y - cy);
        const p = (t0 != null) ? clamp((now - t0 - d * 55) / 240, 0, 1) : 1;
        if (p <= 0) continue;
        const pulse = 0.5 + 0.5 * Math.sin(now / 420 + d * 0.8);
        // 格子整体渐变成黑色：满格铺黑，中心更浓、四角略透出暗蓝边光
        const a = clamp((0.68 + 0.10 * p + pulse * 0.04) * p * alphaMax, 0, 0.92);
        ctx.fillStyle = 'rgba(3,4,10,' + a + ')';
        ctx.fillRect(px, py, TILE, TILE);
        const g = ctx.createRadialGradient(px + 32, py + 32, 5, px + 32, py + 32, 42);
        g.addColorStop(0, 'rgba(0,0,0,' + (0.22 * p * alphaMax) + ')');
        g.addColorStop(0.72, 'rgba(10,13,24,' + (0.08 * p * alphaMax) + ')');
        g.addColorStop(1, 'rgba(32,38,66,' + (0.14 * p * alphaMax) + ')');
        ctx.fillStyle = g;
        ctx.fillRect(px, py, TILE, TILE);
        // 格子边界（暗紫蓝描边，仍能看出菱形格）
        ctx.strokeStyle = 'rgba(104,114,156,' + (0.45 * p * alphaMax) + ')';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
        // 蠕动的暗影纹路
        ctx.strokeStyle = 'rgba(58,66,100,' + (0.6 * p * alphaMax) + ')';
        ctx.lineWidth = 2;
        const wob = Math.sin(now / 300 + c.x * 1.3 + c.y * 0.7) * 5;
        ctx.beginPath(); ctx.moveTo(px + 14 + wob, py + 20); ctx.quadraticCurveTo(px + 32, py + 26 - wob, px + 50 - wob, py + 44); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px + 48 + wob, py + 16); ctx.quadraticCurveTo(px + 36, py + 36, px + 18 - wob, py + 48); ctx.stroke();
      }
    }
    drawGroundShadows(ctx, now) {
      const state = this.state;
      // 1) 影子扩张术：菱形范围内的格子渐变成黑色
      for (const u of state.units) {
        if (!u.alive) continue;
        const st = Core.hasStatus(u, 'shadowExpand');
        if (st && st.cells) this.drawExpandCells(ctx, st.cells, u.x, u.y, st.t0 != null ? st.t0 : 0, 1);
      }
      // 2) 施法中：影子扩张 / 影子模仿术的延伸演出
      const sc = this.shadowCast;
      if (sc) {
        if (sc.kind === 'expand') this.drawExpandCells(ctx, sc.cells, sc.cx, sc.cy, sc.t0, 1);
        if (sc.kind === 'bind') {
          const caster = this.unit(sc.casterUid);
          if (caster && caster.alive) {
            const grow = clamp((now - sc.t0) / 260, 0, 1);
            this.drawShadowBlob(ctx, this.cx(caster.x), this.baseY(caster.y) - 3, 31 * grow, 12.5 * grow, 0.92);
            const tiles = sc.path || [];
            const total = Math.max(1, tiles.length);
            const stepP = sc.extendDur > 0 ? clamp((now - sc.t0 - 180) / sc.extendDur, 0, 1) : 0;
            const reach = stepP * total;
            const pts = [{ x: this.cx(caster.x), y: this.baseY(caster.y) - 3 }];
            for (let i = 0; i < Math.floor(reach) && i < tiles.length; i++) pts.push({ x: this.cx(tiles[i].x), y: this.baseY(tiles[i].y) - 3 });
            if (stepP >= 1) {
              if (sc.hit && sc.hit.alive) pts.push({ x: this.cx(sc.hit.x), y: this.baseY(sc.hit.y) - 3 });
            } else if (reach > 0) {
              const i0 = Math.floor(reach), frac = reach - i0;
              if (i0 < tiles.length) {
                const prev = i0 === 0 ? pts[0] : { x: this.cx(tiles[i0 - 1].x), y: this.baseY(tiles[i0 - 1].y) - 3 };
                const nx = this.cx(tiles[i0].x), ny = this.baseY(tiles[i0].y) - 3;
                pts.push({ x: lerp(prev.x, nx, frac), y: lerp(prev.y, ny, frac) });
              }
            }
            this.drawShadowTendril(ctx, pts, now);
            if (stepP >= 1 && sc.hit && sc.hit.alive) {
              const gp = clamp((now - sc.t0 - 180 - sc.extendDur) / 300, 0, 1);
              if (gp > 0) this.drawShadowBlob(ctx, this.cx(sc.hit.x), this.baseY(sc.hit.y) - 3, 29 * gp, 12 * gp, 0.92);
            }
          }
        }
      }
      // 3) 持续中的影子模仿术：施术者与被连接目标脚下各有一个黑色椭圆，两人影子相连
      for (const u of state.units) {
        if (!u.alive) continue;
        const sb = Core.hasStatus(u, 'shadowBind');
        if (!sb || sb.role !== 'caster') continue;
        const t = this.unit(sb.targetUid);
        if (!t || !t.alive) continue;
        const pulse = 1 + 0.05 * Math.sin(now / 260);
        const cx1 = this.cx(u.x), by1 = this.baseY(u.y) - 3;
        const cx2 = this.cx(t.x), by2 = this.baseY(t.y) - 3;
        this.drawShadowBlob(ctx, cx1, by1, 31 * pulse, 12.5 * pulse, 0.92);
        this.drawShadowBlob(ctx, cx2, by2, 30 * pulse, 12.5 * pulse, 0.92);
        // 只保留两人脚下椭圆与中间一条暗影连线（不再绘制中段椭圆/方块火花）
        this.drawShadowLink(ctx, { x: cx1, y: by1 }, { x: cx2, y: by2 }, now);
      }
    }
    // 影缝之术：从被连接目标脚下的影子中刺出数根黑色尖刺
    drawShadowSpikes(ctx, now) {
      const state = this.state;
      for (const u of state.units) {
        if (!u.alive) continue;
        const st = Core.hasStatus(u, 'shadowStitch');
        if (!st || st.role !== 'caster') continue;
        const t = this.unit(st.targetUid);
        if (!t || !t.alive) continue;
        const tcx = this.cx(t.x), tby = this.baseY(t.y);
        this.drawShadowBlob(ctx, tcx, tby - 3, 31, 13, 0.96);
        const age = now - (st.t0 || 0);
        const rise = clamp(age / 320, 0, 1);
        const ease = 1 - Math.pow(1 - rise, 3);
        const atkP = 0.75 + 0.25 * Math.sin(now / 150);
        ctx.save();
        const spikes = [
          { dx: -24, h: 96, tilt: -0.28, w: 10 },
          { dx: -9, h: 120, tilt: -0.1, w: 12 },
          { dx: 8, h: 114, tilt: 0.12, w: 11 },
          { dx: 23, h: 92, tilt: 0.3, w: 10 },
          { dx: 0, h: 134, tilt: 0.02, w: 9 },
        ];
        for (let i = 0; i < spikes.length; i++) {
          const sp = spikes[i];
          const h = sp.h * ease * (0.86 + 0.14 * atkP) * (0.9 + 0.1 * Math.sin(now / 170 + i * 1.3));
          ctx.save();
          ctx.translate(tcx + sp.dx, tby - 4);
          ctx.rotate(sp.tilt);
          const w = sp.w * 0.5 * (0.7 + 0.3 * ease);
          const g = ctx.createLinearGradient(0, 0, 0, -h);
          g.addColorStop(0, 'rgba(3,5,10,0.98)');
          g.addColorStop(0.62, 'rgba(10,12,22,0.98)');
          g.addColorStop(1, 'rgba(48,54,82,0.98)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(-w, 2);
          ctx.quadraticCurveTo(-w * 0.9, -h * 0.55, 0, -h);
          ctx.quadraticCurveTo(w * 0.9, -h * 0.55, w, 2);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(130,140,180,0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-w * 0.5, -2); ctx.quadraticCurveTo(w * 0.1, -h * 0.6, 0.5, -h + 2);
          ctx.stroke();
          ctx.restore();
        }
        if (age >= 0 && age < 420) {
          const p = age / 420;
          ctx.strokeStyle = 'rgba(150,160,200,' + (0.55 * (1 - p)) + ')';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(tcx, tby - 30, 30 + p * 46, 12 + p * 24, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }
    // 起爆符苦无残留陷阱：落在地面的苦无 + 脉动警示圈
    drawKunaiTraps(ctx, now) {
      const traps = this.state.kunaiTraps || [];
      if (!traps.length) return;
      const km = ASSET_META['fx_shikamaru_kunai'], ki = Assets.get('fx:fx_shikamaru_kunai');
      for (const tr of traps) {
        const cx = this.cx(tr.x), cy = this.baseY(tr.y) - 4;
        const bl = 0.5 + 0.5 * Math.sin(now / 300 + tr.x + tr.y);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,170,80,' + (0.28 + bl * 0.3) + ')';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.ellipse(cx, cy, 25, 10, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.ellipse(cx, cy, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
        if (km && ki) {
          const w = 66, h = Math.round(66 * km.h / km.w) || 21;
          ctx.imageSmoothingEnabled = false;
          ctx.translate(cx, cy - 6); ctx.rotate(-0.32);
          ctx.drawImage(ki, 0, 0, km.w, km.h, -w / 2 + 4, -h / 2, w, h);
        }
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.4 + bl * 0.55;
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(Math.round(cx - 19), Math.round(cy - 13), 4, 4);
        ctx.restore();
      }
    }

    /* 沙暴送葬残留沙地：在受影响范围内铺上沙地波纹（到期时整体渐变消失） */
    drawSandZones(ctx, now) {
      const active = (this.state.sandZones || []).slice();
      const fading = (this.fadingZones || []).slice();
      const zones = active.concat(fading);
      if (!zones.length) return;
      const meta = ASSET_META['fx_sand_tile'], img = Assets.get('fx:fx_sand_tile');
      for (const z of zones) {
        let alpha = 0.94;
        if (z.fadeT0) {
          const p = clamp((now - z.fadeT0) / (z.fadeDur || 520), 0, 1);
          alpha = 0.94 * (1 - p);
          if (alpha <= 0.01) continue;
        }
        const frameBase = (now / 1000) * ((meta && meta.fps) || 8);
        const rad = z.radius || 1;
        for (let y = z.y - rad; y <= z.y + rad; y++) {
          for (let x = z.x - rad; x <= z.x + rad; x++) {
            if (!Core.inSandShape(z, x, y)) continue;
            if (!Core.inBounds(this.state, x, y)) continue;
            const px = this.tileX(x), py = this.tileY(y);
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.globalAlpha = alpha;
            if (meta && img && meta.n > 0) {
              const f = ((Math.floor(frameBase + (x * 0.41 + y * 0.67)) % meta.n) + meta.n) % meta.n;
              ctx.drawImage(img, f * meta.w, 0, meta.w, meta.h, px, py, TILE, TILE);
            } else {
              ctx.fillStyle = '#d8b06a'; ctx.fillRect(px, py, TILE, TILE);
            }
            // 轻微暖色叠层，让沙地更醒目
            ctx.fillStyle = 'rgba(232,201,138,0.10)';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.restore();
            // 边缘描边：菱形（含上下裁尖）只描形状外缘，不描四个角
            ctx.save();
            const isEdge = z.diamond
              ? (Core.inSandShape(z, x, y) && (!Core.inSandShape(z, x + 1, y) || !Core.inSandShape(z, x - 1, y) || !Core.inSandShape(z, x, y + 1) || !Core.inSandShape(z, x, y - 1)))
              : (Math.abs(x - z.x) === rad || Math.abs(y - z.y) === rad);
            if (isEdge) {
              ctx.strokeStyle = 'rgba(255,224,150,' + (alpha * 0.55) + ')'; ctx.lineWidth = 2;
              ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
            }
            ctx.restore();
          }
        }
        if (!z.fadeT0) {
          const txt = '沙暴 ' + Math.max(1, z.turns);
          const tw = Gfx.measure(ctx, txt, 12);
          const bx = this.cx(z.x);
          const topOff = (z.diamond && z.maxDy != null) ? Math.min(rad, z.maxDy) : rad;
          const ly = Math.max(MAP_Y + 4, this.tileY(z.y - topOff) + 4);
          Gfx.rect(ctx, Math.round(bx - tw / 2 - 6), ly, Math.round(tw + 12), 18, 'rgba(20,14,6,0.84)');
          Gfx.text(ctx, txt, bx, ly + 9, { size: 12, color: '#f0d49a', align: 'center', baseline: 'middle' });
        }
      }
    }

    /* 直线弹道临时视觉：手鞠龙卷风（fx） / 井野花束（ino_flower） / 心转身灵魂（ino_soul，紫色半透明） */
    drawTravelFx(ctx, now) {
      const tf = this.travelFx;
      if (!tf) return;
      const sid = tf.strip || 'fx_tornado';
      const meta = ASSET_META[sid], img = Assets.get('fx:' + sid) || Assets.get('unit:' + sid);
      if (!meta || !img) return;
      const p = clamp((now - tf.t0) / tf.dur, 0, 1);
      let bx = lerp(tf.fromX, tf.toX, p), by = lerp(tf.fromY, tf.toY, p);
      if (tf.arc) by -= Math.sin(p * Math.PI) * tf.arc;
      if (tf.bob) by += Math.sin(now / 95) * tf.bob;
      const w = tf.size || 96, h = Math.round(w * meta.h / meta.w);
      let frame = 0;
      if (meta.n > 1) frame = Math.floor(((now / 1000) * (meta.fps || 23.8)) % meta.n);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = tf.alpha != null ? tf.alpha : 0.95;
      if (tf.flip) { ctx.translate(Math.round(bx), 0); ctx.scale(-1, 1); ctx.translate(-Math.round(bx), 0); }
      const topY = tf.center ? (by - h / 2) : (by - h + 6);
      ctx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, Math.round(bx - w / 2), Math.round(topY), w, h);
      ctx.restore();
    }

    /* 通灵术·万蛇：显示万蛇素材（266×222 原像素 1:1，不缩放）；frame 0 = 张口撕咬，frame 1..4 = 闭口 */
    drawManda(ctx, now) {
      const m = this.manda;
      if (!m) return;
      const meta = ASSET_META['manda_summon'], img = Assets.get('unit:manda_summon');
      if (!meta || !img) return;
      const t = now - m.t0;
      if (t < 60 || now > m.endT) return;
      const bt = now - m.biteT;
      const open = bt >= 0 && bt < 320;
      const frame = open ? 0 : 1;
      let lunge = 0;
      if (open) lunge = bt < 90 ? (bt / 90) * 26 : 26 * Math.max(0, 1 - (bt - 90) / 230);
      const cx = this.cx(m.x) + m.facing * lunge;
      const baseY = this.baseY(m.y) + 4;
      const sc = 1.0;
      const ax = meta.anchor ? meta.anchor[0] : meta.w / 2;
      const ay = meta.anchor ? meta.anchor[1] : meta.h;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // 出现瞬间轻微上浮淡入
      if (t < 170) ctx.globalAlpha = clamp((t - 60) / 110, 0, 1);
      if (m.facing === -1) { ctx.translate(Math.round(cx), 0); ctx.scale(-1, 1); ctx.translate(-Math.round(cx), 0); }
      ctx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, Math.round(cx - ax * sc), Math.round(baseY - ay * sc), Math.round(meta.w * sc), Math.round(meta.h * sc));
      ctx.restore();
    }

    drawFx(ctx, now, belowPass) {
      for (let i = this.fxList.length - 1; i >= 0; i--) {
        const f = this.fxList[i];
        // below 标记的特效在角色之前绘制（地面法阵等），其余在角色之后绘制
        const isBelow = !!(f.def && f.def.below);
        if (belowPass !== undefined && isBelow !== !!belowPass) continue;
        const age = now - f.t0 - f.delay;
        if (age >= f.dur + 40) { this.fxList.splice(i, 1); continue; }
        if (age < 0) continue;
        const def = f.def;
        if (def.id && ASSET_META[def.id]) {
          const meta = ASSET_META[def.id];
          const p = clamp(age / f.dur, 0, 1);
          const frame = meta.n > 1 ? this.stripFrame(meta, age / 1000, false) : 0;
          const w = def.size || 220;
          const h = Math.round(w * meta.h / meta.w);
          if (def.anchor === 'left-center') {
            // 以图像左侧中点为原点绘制（扇形吐蛇特效：原点=大蛇丸口部；支持旋转/镜像）
            const imgA = Assets.get('fx:' + def.id);
            if (imgA) {
              ctx.save();
              ctx.imageSmoothingEnabled = false;
              if (def.alpha != null) ctx.globalAlpha = def.alpha;
              ctx.translate(f.cx, f.cy);
              if (def.rot) ctx.rotate(def.rot * Math.PI / 180);
              if (f.flip) ctx.scale(-1, 1);
              ctx.drawImage(imgA, frame * meta.w, 0, meta.w, meta.h, 0, -h * 0.4912, w, h);
              ctx.restore();
            }
            continue;
          }
          const x = f.cx + (def.dx || 0) - w / 2;
          const y = f.cy + (def.yOff || 0) - h / 2;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          if (def.blend) ctx.globalCompositeOperation = def.blend;
          if (def.alpha != null) ctx.globalAlpha = def.alpha;
          if (meta.n === 1 && def.hold) {
            const a = p < 0.15 ? p / 0.15 : (p > 0.8 ? (1 - p) / 0.2 : 1);
            ctx.globalAlpha = clamp(a, 0, 1);
          }
          if (f.flip) {
            ctx.translate(f.cx, 0); ctx.scale(-1, 1); ctx.translate(-f.cx, 0);
          }
          if (def.tint) {
            const tf = this.getTintedFrame(def.id, frame, def.tint);
            if (tf) ctx.drawImage(tf, 0, 0, meta.w, meta.h, Math.round(x), Math.round(y), w, h);
          } else {
            const img = Assets.get('fx:' + def.id);
            if (img) ctx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, Math.round(x), Math.round(y), w, h);
          }
          ctx.restore();
        } else if (def.proc) {
          this.drawProcFx(ctx, def, f, age / f.dur, now);
        }
      }
    }

    drawProcFx(ctx, def, f, p, now) {
      const cx = f.cx, cy = f.cy + (def.yOff || 0);
      const size = def.size || 160;
      const col = def.color || '#ffffff';
      ctx.save();
      const ease = 1 - Math.pow(1 - clamp(p, 0, 1), 3);
      if (def.proc === 'slash') {
        ctx.translate(cx, cy);
        ctx.globalAlpha = p < 0.25 ? p / 0.25 : (p > 0.7 ? (1 - p) / 0.3 : 1);
        const ang = -0.9 + p * 0.7;
        const r = size * 0.33;
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = k === 0 ? '#ffffff' : Gfx.hexA(col, k === 1 ? 0.85 : 0.45);
          ctx.lineWidth = k === 0 ? 5 : 9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, r - k * 4, ang, ang + 1.55 + p * 0.4);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }
      if (def.proc === 'slam') {
        ctx.translate(cx, cy);
        ctx.globalAlpha = 1 - p * 0.7;
        // shockwave rings
        for (let k = 0; k < 2; k++) {
          const rr = size * (0.15 + ease * (0.42 + k * 0.12));
          ctx.strokeStyle = Gfx.hexA(k === 0 ? '#ffffff' : col, (1 - p) * 0.9);
          ctx.lineWidth = 6 - k * 2;
          ctx.beginPath(); ctx.arc(0, 8, rr, 0, Math.PI * 2); ctx.stroke();
        }
        // star burst
        ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
        const n = 8;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + 0.3;
          const r0 = size * 0.12 + ease * size * 0.16, r1 = ease * size * (0.34 + (i % 3) * 0.05);
          ctx.globalAlpha = (1 - p) * 0.95;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 + 4); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 + 4); ctx.stroke();
        }
        ctx.fillStyle = Gfx.hexA('#ffffff', (1 - p) * 0.85);
        ctx.beginPath(); ctx.arc(0, 4, size * 0.1 * (1 - p) + 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      if (def.proc === 'heal') {
        ctx.translate(cx, cy);
        ctx.globalAlpha = Math.min(1, p * 2.5) * (p > 0.75 ? (1 - p) / 0.25 : 1);
        const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.45);
        gr.addColorStop(0, Gfx.hexA('#b6ffd0', 0.35)); gr.addColorStop(1, Gfx.hexA('#7df0a0', 0));
        ctx.fillStyle = gr; ctx.fillRect(-size * 0.5, -size * 0.6, size, size * 1.2);
        for (let i = 0; i < 12; i++) {
          const sx = Math.cos(i * 2.1 + 0.4) * size * (0.15 + (i % 3) * 0.09);
          const sy = size * 0.36 - ((p * 1.25 + (i % 4) * 0.22) % 1) * size * 0.78;
          const s = 5 + (i % 2) * 3;
          ctx.fillStyle = i % 3 === 0 ? '#ffffff' : col;
          ctx.fillRect(Math.round(sx - s / 2), Math.round(sy - 1.5), s, 3);
          ctx.fillRect(Math.round(sx - 1.5), Math.round(sy - s / 2), 3, s);
        }
        ctx.strokeStyle = Gfx.hexA('#c6ffd8', (1 - p) * 0.8); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, size * 0.3, size * 0.3 * ease, size * 0.1 * ease, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        return;
      }
      if (def.proc === 'aura') {
        ctx.translate(cx, cy + 6);
        ctx.globalAlpha = Math.sin(clamp(p, 0, 1) * Math.PI) * 0.9;
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = Gfx.hexA(col, 0.8 - k * 0.22); ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(0, 4, size * (0.22 + k * 0.09 + p * 0.08), size * (0.34 + k * 0.08), 0, 0, Math.PI * 2); ctx.stroke();
        }
        for (let i = 0; i < 10; i++) {
          const sx = Math.sin(i * 2.4) * size * 0.3;
          const sy = size * 0.4 - ((p + i * 0.14) % 1) * size * 0.9;
          ctx.fillStyle = i % 2 ? col : '#e8fff0';
          ctx.fillRect(Math.round(sx), Math.round(sy), 4, 8);
        }
        ctx.restore();
        return;
      }
      if (def.proc === 'blackflame') {
        ctx.translate(cx, cy);
        const a = p < 0.15 ? p / 0.15 : (p > 0.7 ? (1 - p) / 0.3 : 1);
        ctx.globalAlpha = clamp(a, 0, 1);
        // dark ground blot
        ctx.fillStyle = 'rgba(10,4,18,0.85)';
        ctx.beginPath(); ctx.ellipse(0, size * 0.26, size * 0.3 * Math.min(1, p * 4), size * 0.11 * Math.min(1, p * 4), 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 9; i++) {
          const bx = Math.sin(i * 2.7 + 1) * size * 0.24;
          const hgt = size * (0.22 + (i % 3) * 0.1) * Math.min(1, p * 3);
          const wob = Math.sin(now / 90 + i * 1.9) * 6;
          const by = size * 0.24;
          // flame body (black with violet edge)
          ctx.fillStyle = '#b06aff';
          ctx.beginPath(); ctx.moveTo(bx - 13, by); ctx.quadraticCurveTo(bx - 16 + wob, by - hgt * 0.6, bx + wob, by - hgt); ctx.quadraticCurveTo(bx + 16 + wob, by - hgt * 0.6, bx + 13, by); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#160a22';
          ctx.beginPath(); ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx - 10 + wob * 0.6, by - hgt * 0.55, bx + wob * 0.6, by - hgt * 0.82); ctx.quadraticCurveTo(bx + 10 + wob * 0.6, by - hgt * 0.5, bx + 9, by); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#6a2ab0';
          ctx.fillRect(Math.round(bx - 3 + wob), Math.round(by - hgt * 0.35), 4, 6);
        }
        ctx.restore();
        return;
      }
      if (def.proc === 'ice') {
        ctx.translate(cx, cy);
        const a = p < 0.12 ? p / 0.12 : (p > 0.72 ? (1 - p) / 0.28 : 1);
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.strokeStyle = Gfx.hexA(col, 0.7); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, size * (0.14 + ease * 0.3), 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2 + 0.3;
          const dist = size * 0.42 * (1 - ease * 0.75);
          const sx = Math.cos(ang) * dist, sy = Math.sin(ang) * dist * 0.8;
          const len = 12 + (i % 3) * 6;
          ctx.save();
          ctx.translate(sx, sy); ctx.rotate(ang + Math.PI / 2);
          ctx.fillStyle = '#dff8ff';
          ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(5, 0); ctx.lineTo(0, len); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(5, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = Gfx.hexA('#ffffff', (1 - p) * 0.7);
        ctx.beginPath(); ctx.arc(0, 0, size * 0.07 * (1 - p) + 3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      if (def.proc === 'susanoo') {
        // golden spectral warrior rising around the caster
        const e = 1 - Math.pow(1 - clamp(p, 0, 1), 3);
        const a = p < 0.15 ? p / 0.15 : (p > 0.72 ? (1 - p) / 0.28 : 1);
        ctx.translate(cx, cy + 34);
        ctx.globalAlpha = clamp(a, 0, 1) * 0.96;
        const H = size * (0.72 + e * 0.26);
        // glow
        const gr = ctx.createRadialGradient(0, -H * 0.42, 8, 0, -H * 0.42, size * 0.62);
        gr.addColorStop(0, 'rgba(255,207,92,0.42)'); gr.addColorStop(0.55, 'rgba(255,150,60,0.18)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = gr; ctx.fillRect(-size, -H * 1.2, size * 2, H * 1.6);
        // body silhouette (translucent)
        ctx.fillStyle = 'rgba(120,70,20,0.55)';
        ctx.beginPath();
        ctx.moveTo(-size * 0.34, 8); ctx.lineTo(-size * 0.26, -H * 0.42); ctx.lineTo(-size * 0.15, -H * 0.58);
        ctx.lineTo(size * 0.15, -H * 0.58); ctx.lineTo(size * 0.26, -H * 0.42); ctx.lineTo(size * 0.34, 8);
        ctx.closePath(); ctx.fill();
        // head + helmet crest
        const hy = -H * 0.74;
        ctx.fillStyle = 'rgba(255,207,92,0.92)';
        ctx.beginPath(); ctx.ellipse(0, hy, size * 0.13, size * 0.16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a1408';
        ctx.beginPath(); ctx.ellipse(0, hy + 2, size * 0.085, size * 0.09, 0, 0, Math.PI * 2); ctx.fill();
        // crest horns
        ctx.strokeStyle = '#ffcf5c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-size * 0.08, hy - size * 0.12); ctx.lineTo(-size * 0.18, hy - size * 0.34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(size * 0.08, hy - size * 0.12); ctx.lineTo(size * 0.18, hy - size * 0.34); ctx.stroke();
        // glowing eyes & tengu mask marks
        ctx.fillStyle = '#ff4a3c'; ctx.fillRect(-size * 0.065, hy - 2, size * 0.045, 6); ctx.fillRect(size * 0.02, hy - 2, size * 0.045, 6);
        ctx.fillStyle = '#ffcf5c'; ctx.fillRect(-size * 0.02, hy + size * 0.035, size * 0.04, size * 0.07);
        // ribcage arcs
        ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 6;
        for (let i = 0; i < 4; i++) {
          const ry = -H * 0.46 + i * H * 0.085;
          const rw = size * (0.3 - i * 0.02);
          ctx.beginPath(); ctx.arc(0, ry, rw, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, ry, rw, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        }
        // spine
        ctx.fillStyle = '#ffe9a8'; ctx.fillRect(-3, -H * 0.5, 6, H * 0.52);
        // shoulder orbs
        for (const sx of [-size * 0.27, size * 0.27]) {
          ctx.fillStyle = 'rgba(255,207,92,0.9)';
          ctx.beginPath(); ctx.ellipse(sx, -H * 0.43, size * 0.07, size * 0.055, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff4c8';
          ctx.beginPath(); ctx.ellipse(sx, -H * 0.44, size * 0.03, size * 0.024, 0, 0, Math.PI * 2); ctx.fill();
        }
        // rising flames at base
        for (let i = 0; i < 7; i++) {
          const fx = (i - 3) * size * 0.085;
          const fh = size * (0.12 + (i % 3) * 0.05) * (0.7 + e * 0.5);
          const wob = Math.sin(now / 80 + i * 1.7) * 4;
          ctx.fillStyle = i % 2 ? 'rgba(255,170,70,0.85)' : 'rgba(255,215,120,0.85)';
          ctx.beginPath(); ctx.moveTo(fx - 7, 10); ctx.quadraticCurveTo(fx - 8 + wob, 4 - fh * 0.6, fx + wob, 4 - fh); ctx.quadraticCurveTo(fx + 8 + wob, 4 - fh * 0.6, fx + 7, 10); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        return;
      }
      if (def.proc === 'mist') {
        ctx.translate(cx, cy);
        ctx.globalAlpha = Math.min(1, p * 2) * (p > 0.7 ? (1 - p) / 0.3 : 1) * 0.7;
        for (let i = 0; i < 6; i++) {
          const ang = i * 1.05 + p * 0.8;
          const dist = size * (0.1 + p * 0.22) * (0.6 + (i % 3) * 0.25);
          ctx.fillStyle = i % 2 ? '#dcecf6' : '#b8d2e4';
          ctx.beginPath();
          ctx.ellipse(Math.cos(ang) * dist, Math.sin(ang) * dist * 0.55, 26 - i * 2, 15 - i, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }
      // generic burst
      ctx.translate(cx, cy);
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = col; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, size * (0.1 + ease * 0.35), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    drawShots(ctx, now) {
      for (let i = this.shots.length - 1; i >= 0; i--) {
        const s = this.shots[i];
        const p = (now - s.t0) / s.dur;
        if (p >= 1) { this.shots.splice(i, 1); continue; }
        const x = lerp(s.from.x, s.to.x, p), y = lerp(s.from.y, s.to.y, p);
        const ang = Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x);
        ctx.save();
        ctx.translate(x, y);
        if (s.proc === 'kunai') {
          ctx.rotate(ang + Math.PI / 4);
          Gfx.rect(ctx, -9, -3, 18, 6, '#0a0c16');
          Gfx.rect(ctx, -8, -2, 12, 4, '#cfd6e6');
          Gfx.rect(ctx, 4, -2, 6, 4, '#ffffff');
          Gfx.rect(ctx, -12, -3, 4, 6, '#6a4a2e');
          ctx.restore();
          // trail
          ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(lerp(s.from.x, s.to.x, Math.max(0, p - 0.15)), lerp(s.from.y, s.to.y, Math.max(0, p - 0.15))); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
        } else if (s.proc === 'senbon') {
          ctx.rotate(ang);
          for (let k = 0; k < 3; k++) {
            const oy = (k - 1) * 9;
            ctx.fillStyle = '#dff8ff'; ctx.fillRect(-12, oy - 1, 24, 2);
            ctx.fillStyle = '#7fd8ff'; ctx.fillRect(8, oy - 2, 6, 4);
          }
          ctx.restore();
        } else if (s.proc === 'sand_shuriken') {
          // 砂之手里剑：4 刃沙色手里剑旋转飞行 + 沙粒拖尾
          ctx.rotate(p * Math.PI * 6 * (s.spin || 1));
          for (let k = 0; k < 4; k++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillStyle = '#0a0c16'; ctx.fillRect(0, -6, 21, 12);
            ctx.fillStyle = '#e8cf9a'; ctx.fillRect(1, -5, 18, 10);
            ctx.fillStyle = '#fff2c8'; ctx.fillRect(2, -4, 11, 7);
            ctx.fillStyle = '#c9a763'; ctx.fillRect(14, -2, 6, 4);
          }
          ctx.fillStyle = '#0a0c16'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f4dfa6'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.globalAlpha = 0.5; ctx.strokeStyle = '#e8cf9a'; ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(lerp(s.from.x, s.to.x, Math.max(0, p - 0.28)), lerp(s.from.y, s.to.y, Math.max(0, p - 0.28)));
          ctx.lineTo(x, y); ctx.stroke();
          for (let q = 0; q < 4; q++) {
            const rp = Math.max(0, p - 0.06 * q - 0.05);
            const px = lerp(s.from.x, s.to.x, rp) + (q % 2 ? 5 : -5);
            const py = lerp(s.from.y, s.to.y, rp) + (q % 3 ? 4 : -4);
            ctx.fillStyle = 'rgba(232,207,154,' + (0.75 - q * 0.13) + ')';
            ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
          }
          ctx.restore();
        } else if (s.proc === 'shuriken') {
          // 鹿丸·手里剑：旋转的四刃手里剑
          ctx.rotate((now / 380) * Math.PI * 2 + i);
          for (let k = 0; k < 4; k++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillStyle = '#0a0c16';
            ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(16, 0); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#b8c4d0';
            ctx.beginPath(); ctx.moveTo(1, -4); ctx.lineTo(15, 0); ctx.lineTo(1, 4); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#eef2f6';
            ctx.beginPath(); ctx.moveTo(2, -2.5); ctx.lineTo(13, 0); ctx.lineTo(2, 1); ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = '#0a0c16'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#dfe8e0'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#dfe8e0'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(lerp(s.from.x, s.to.x, Math.max(0, p - 0.2)), lerp(s.from.y, s.to.y, Math.max(0, p - 0.2))); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
        } else if (s.proc === 'shikamaru_kunai') {
          // 鹿丸·起爆符苦无：素材 fx_shikamaru_kunai（红白起爆符 + 黑苦无），翻转飞行
          const km = ASSET_META['fx_shikamaru_kunai'], ki = Assets.get('fx:fx_shikamaru_kunai');
          if (km && ki) {
            const w = 86, h = Math.round(86 * km.h / km.w) || 28;
            ctx.rotate(ang + Math.sin(p * Math.PI) * 0.6);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(ki, 0, 0, km.w, km.h, Math.round(-w / 2), Math.round(-h / 2), w, h);
          }
          ctx.restore();
          ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = '#f0e0b8'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(lerp(s.from.x, s.to.x, Math.max(0, p - 0.22)), lerp(s.from.y, s.to.y, Math.max(0, p - 0.22))); ctx.lineTo(x, y); ctx.stroke(); ctx.restore();
        } else {
          ctx.fillStyle = '#fff'; ctx.fillRect(-4, -4, 8, 8);
          ctx.restore();
        }
      }
    }

    /* 剧情浓雾：屏幕范围飘动的烟幕（强度由 fogLevel 平滑过渡） */
    drawFogOverlay(ctx, t) {
      const fog = clamp(this.fogLevel || 0, 0, 1);
      if (fog <= 0.03) return;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 56, 1280, 720 - 56); ctx.clip();
      // 整体泛白雾气
      ctx.fillStyle = 'rgba(214,228,242,' + (0.24 * fog) + ')';
      ctx.fillRect(0, 56, 1280, 720 - 56);
      // 多层飘动浓雾团
      for (let i = 0; i < 8; i++) {
        const w = 480 + (i % 3) * 170, h = 170 + (i % 2) * 80;
        const dir = i % 2 === 0 ? 1 : -1;
        const bx = ((t * (30 + i * 8)) % (1400 + w)) - w;
        const x = dir === 1 ? bx : 1280 - bx - w;
        const y = 40 + (i * 97) % 600 + Math.sin(t * 0.6 + i * 1.3) * 24;
        const cx0 = x + w / 2, cy0 = y + h / 2;
        const g = ctx.createRadialGradient(cx0, cy0, 16, cx0, cy0, w / 2);
        const a0 = 0.40 * fog * (0.72 + 0.28 * Math.sin(t * 0.8 + i * 1.1));
        g.addColorStop(0, 'rgba(232,240,250,' + a0 + ')');
        g.addColorStop(0.55, 'rgba(214,228,242,' + (0.20 * fog) + ')');
        g.addColorStop(1, 'rgba(206,222,238,0)');
        ctx.fillStyle = g;
        ctx.save(); ctx.translate(cx0, cy0); ctx.scale(1, h / w); ctx.translate(-cx0, -cy0);
        ctx.beginPath(); ctx.arc(cx0, cy0, w / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }

    /* 基础指引面板（画面顶部；步骤：选择人物 → 移动 → 攻击） */
    drawTutorial(ctx, now) {
      const step = this.tutorialStep();
      if (!step || this.cinema || this.dialogue) return;
      const steps = this.tutorial.steps;
      const w = 620, h = 68, x = MAP_X + Math.round((MAP_W - w) / 2), y = MAP_Y + 8;
      const pulse = 0.5 + 0.5 * Math.sin(now / 260);
      Gfx.rect(ctx, x - 3, y - 3, w + 6, h + 6, '#060812');
      Gfx.rect(ctx, x, y, w, h, 'rgba(16,22,44,0.95)');
      Gfx.rect(ctx, x, y, 5, h, '#ffd166');
      Gfx.rect(ctx, x, y, w, 2, Gfx.hexA('#ffd166', 0.6 + pulse * 0.4));
      Gfx.rect(ctx, x, y + h - 2, w, 2, Gfx.hexA('#ffd166', 0.35 + pulse * 0.3));
      const c1 = Gfx.chip(ctx, `基础指引 ${this.tutorial.idx + 1}/${steps.length}`, x + 14, y + 7, { color: '#ffd166', size: 14, h: 22 });
      Gfx.chip(ctx, step.title, x + 14 + c1 + 6, y + 7, { color: '#8fe0ff', size: 14, h: 22 });
      for (let i = 0; i < steps.length; i++) {
        const on = i <= this.tutorial.idx;
        Gfx.rect(ctx, x + w - 18 - (steps.length - i) * 14, y + 13, 9, 9, on ? '#ffd166' : '#3a4468');
      }
      Gfx.text(ctx, step.text, x + 16, y + 33, { size: 16, color: '#fff2d0' });
      if (step.hint) Gfx.text(ctx, step.hint, x + 16, y + 52, { size: 11, color: '#a8b6d0', shadow: false });
    }

    /* 战内剧情对话（半屏 overlay；点击 / 空格推进，ESC 跳过整段） */
    drawDialogue(ctx, now) {
      const d = this.dialogue;
      if (!d) return;
      const line = d.lines[d.idx] || { who: 'narrator', text: '' };
      const who = CAST[line.who] || CAST.narrator;
      // 剧情对话：从战斗场景切换为对应的剧情背景（全屏 scene 背景 + 暗化渐变）
      const bgName = line.bg || d.bg;
      if (bgName) {
        let bg = null;
        if (bgName === 'title') bg = Assets.get('bg_title');
        else if (bgName === 'story') bg = Assets.get('bg_story');
        else bg = Assets.get('scene:' + bgName) || Assets.get('bg_story');
        if (bg) Gfx.cover(ctx, bg, 0, 0, 1280, 720, 0.5, 0.4);
        ctx.fillStyle = 'rgba(6,8,20,0.36)'; ctx.fillRect(0, 0, 1280, 720);
      }
      const g0 = ctx.createLinearGradient(0, 360, 0, 720);
      g0.addColorStop(0, 'rgba(4,6,14,0)'); g0.addColorStop(0.42, 'rgba(4,6,14,0.74)'); g0.addColorStop(1, 'rgba(4,6,14,0.92)');
      ctx.fillStyle = g0; ctx.fillRect(0, 360, 1280, 360);
      const x = 130, y = 512, w = 1020, h = 178;
      Gfx.panel(ctx, x, y, w, h, { border: C.gold, fill: 'rgba(12,17,36,0.97)', cut: 12 });
      Gfx.chip(ctx, d.label || '剧情', x + 28, y - 16, { color: C.gold, size: 14, h: 28 });
      const total = d.lines.length;
      for (let i = 0; i < total; i++) Gfx.rect(ctx, x + w - 30 - (total - i) * 14, y + 15, 9, 5, i <= d.idx ? C.gold : '#3a4468');
      let textX = x + 40, textY = y + 34, maxW = w - 80;
      if (who.name) {
        const pid = who.portrait || line.who;
        const img = Assets.get('avatar:' + pid) || Assets.get('portrait:' + pid);
        const bx = x + 22, by = y + 26, bs = 116;
        Gfx.rect(ctx, bx - 3, by - 3, bs + 6, bs + 6, '#060812');
        Gfx.rect(ctx, bx - 1, by - 1, bs + 2, bs + 2, who.color || C.gold);
        Gfx.rect(ctx, bx + 2, by + 2, bs - 4, bs - 4, '#1c2444');
        if (img) Gfx.cover(ctx, img, bx + 2, by + 2, bs - 4, bs - 4, 0.5, 0.1);
        Gfx.text(ctx, who.name, x + 158, y + 18, { size: 24, color: who.color || C.gold });
        if (who.title) Gfx.text(ctx, who.title, x + w - 34, y + 26, { size: 12, color: '#b9c2dc', align: 'right', shadow: false });
        textX = x + 158; textY = y + 54; maxW = w - 158 - 42;
      } else {
        Gfx.chip(ctx, '旁白', x + 26, y + 16, { color: '#b9c2dc', size: 14, h: 28, padX: 14 });
        textX = x + 40; textY = y + 58; maxW = w - 80;
      }
      const lines = Gfx.wrap(ctx, line.text, maxW, 22);
      let remain = Math.floor((now - d.t0) / 1000 * d.cps);
      const lh = 32;
      for (let i = 0; i < lines.length && i < 3; i++) {
        const l = lines[i];
        const vis = l.slice(0, Math.max(0, Math.min(l.length, remain)));
        remain -= l.length;
        Gfx.text(ctx, vis, textX, textY + i * lh, { size: 22, color: who.name ? '#f6f0e0' : '#e8dcb8', lh: lh });
      }
      const shown = Math.floor((now - d.t0) / 1000 * d.cps);
      const full = (line.text || '').length;
      if (shown >= full - 2) {
        const bob = Math.round(Math.sin(now / 220) * 3);
        const ax = x + w - 54, ay = y + h - 26 + bob;
        ctx.fillStyle = '#0a0c16'; ctx.fillRect(ax - 8, ay - 6, 16, 12);
        ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(ax - 6, ay - 2); ctx.lineTo(ax + 6, ay - 2); ctx.lineTo(ax, ay + 6); ctx.closePath(); ctx.fill();
        Gfx.text(ctx, '点击 / 空格 继续', x + w - 82, y + h - 29, { size: 12, color: C.muted, align: 'right', shadow: false });
      }
    }

    drawWeather(ctx, now, t) {
      const theme = this.chapter.theme;
      if (theme === 'mist') {
        // drifting fog bands
        for (let i = 0; i < 5; i++) {
          const w = 300 + i * 40, h = 54 + (i % 2) * 20;
          const x = ((t * (14 + i * 5) + i * 240) % (MAP_W + 500)) - 380;
          const y = 40 + i * 110 + Math.sin(t * 0.5 + i) * 12;
          const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, w / 2);
          g.addColorStop(0, 'rgba(214,228,242,0.16)'); g.addColorStop(1, 'rgba(214,228,242,0)');
          ctx.fillStyle = g;
          ctx.save(); ctx.translate(MAP_X, MAP_Y); ctx.translate(x + w / 2, y + h / 2); ctx.scale(1, h / w); ctx.translate(-(x + w / 2), -(y + h / 2));
          ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        ctx.fillStyle = 'rgba(150,180,205,0.07)'; ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
      } else if (theme === 'forest') {
        Gfx.leaves(ctx, t, MAP_X, MAP_Y, MAP_W, MAP_H, ['#a8dd6a', '#e0c15a', '#6fbf5a', '#d8e88a'], 16, { seed: 3, alpha: 0.75, speed: 0.8 });
        // sun shafts
        ctx.save();
        ctx.globalAlpha = 0.06; ctx.fillStyle = '#fff2b0';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(MAP_X + 80 + i * 190, MAP_Y); ctx.lineTo(MAP_X + 160 + i * 190, MAP_Y); ctx.lineTo(MAP_X + 40 + i * 190, MAP_Y + MAP_H); ctx.lineTo(MAP_X - 40 + i * 190, MAP_Y + MAP_H); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } else if (theme === 'training') {
        // 练习场：午后暖阳与斜射光柱，少量飘叶
        ctx.save();
        ctx.globalAlpha = 0.085; ctx.fillStyle = '#fff0b8';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.moveTo(MAP_X + 150 + i * 240, MAP_Y); ctx.lineTo(MAP_X + 240 + i * 240, MAP_Y); ctx.lineTo(MAP_X + 90 + i * 240, MAP_Y + MAP_H); ctx.lineTo(MAP_X + 10 + i * 240, MAP_Y + MAP_H); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        Gfx.leaves(ctx, t, MAP_X, MAP_Y, MAP_W, MAP_H, ['#ffcf6a', '#ff9a4c', '#ffe0a0', '#d8b45a'], 10, { seed: 17, alpha: 0.5, speed: 0.55 });
      } else if (theme === 'death_forest') {
        // 死亡森林：幽绿林冠、薄雾与飘落叶片
        const g0 = ctx.createLinearGradient(0, MAP_Y, 0, MAP_Y + MAP_H);
        g0.addColorStop(0, 'rgba(24,54,36,0.28)'); g0.addColorStop(0.55, 'rgba(20,44,32,0.10)'); g0.addColorStop(1, 'rgba(10,24,18,0.30)');
        ctx.fillStyle = g0; ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
        Gfx.leaves(ctx, t, MAP_X, MAP_Y, MAP_W, MAP_H, ['#8fcf7a', '#d8c86a', '#5fae5e', '#e0e8a0'], 14, { seed: 7, alpha: 0.65, speed: 0.6 });
        for (let i = 0; i < 4; i++) {
          const w = 330 + i * 50, h = 60 + (i % 2) * 22;
          const x = ((t * (10 + i * 4) + i * 260) % (MAP_W + 520)) - 360;
          const y = 60 + i * 128 + Math.sin(t * 0.4 + i) * 10;
          const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, w / 2);
          g.addColorStop(0, 'rgba(200,225,205,0.10)'); g.addColorStop(1, 'rgba(200,225,205,0)');
          ctx.fillStyle = g;
          ctx.save(); ctx.translate(MAP_X, MAP_Y); ctx.translate(x + w / 2, y + h / 2); ctx.scale(1, h / w); ctx.translate(-(x + w / 2), -(y + h / 2));
          ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      } else if (theme === 'prelim') {
        // 预选赛 · 两层竞技场（虚拟地图 cols×rows 格，随视野整体缩放）：
        // 冷灰蓝的压抑氛围、上方窗面透下的昏暗天光柱、缓慢飘浮的尘埃（严肃 / 危机感）
        const vw = this.cols * TILE, vh = this.rows * TILE;
        ctx.save();
        const gTop = ctx.createLinearGradient(0, MAP_Y, 0, MAP_Y + vh);
        gTop.addColorStop(0, 'rgba(10,12,20,0.18)');
        gTop.addColorStop(0.28, 'rgba(12,16,26,0.07)');
        gTop.addColorStop(0.72, 'rgba(12,16,26,0.05)');
        gTop.addColorStop(1, 'rgba(6,8,14,0.24)');
        ctx.fillStyle = gTop; ctx.fillRect(MAP_X, MAP_Y, vw, vh);
        for (let i = 0; i < 4; i++) {
          const sx = MAP_X + (2.4 + i * 3.1) * TILE;
          const grad = ctx.createLinearGradient(sx, MAP_Y, sx + 220, MAP_Y + 560);
          grad.addColorStop(0, 'rgba(196,214,226,0.075)');
          grad.addColorStop(0.5, 'rgba(196,214,226,0.035)');
          grad.addColorStop(1, 'rgba(196,214,226,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(sx, MAP_Y + 1.8 * TILE);
          ctx.lineTo(sx + 1.1 * TILE, MAP_Y + 1.8 * TILE);
          ctx.lineTo(sx + 4.2 * TILE, MAP_Y + 9.2 * TILE);
          ctx.lineTo(sx + 2.4 * TILE, MAP_Y + 9.2 * TILE);
          ctx.closePath(); ctx.fill();
        }
        for (let i = 0; i < 26; i++) {
          const dx = (i * 149.3 + t * (5 + (i % 3) * 2.5)) % vw;
          const dy = (i * 83.7 + Math.sin(t * 0.45 + i) * 16 + vh * 1.4) % vh;
          const a = 0.07 + 0.10 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.1));
          ctx.fillStyle = 'rgba(205,216,224,' + a.toFixed(3) + ')';
          ctx.fillRect(Math.round(MAP_X + dx), Math.round(MAP_Y + dy), 2, 2);
        }
        ctx.restore();
      } else if (theme === 'valley') {
        const g = ctx.createLinearGradient(0, MAP_Y, 0, MAP_Y + MAP_H);
        g.addColorStop(0, 'rgba(255,120,60,0.13)'); g.addColorStop(0.5, 'rgba(120,60,140,0.04)'); g.addColorStop(1, 'rgba(20,16,70,0.16)');
        ctx.fillStyle = g; ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
        Gfx.leaves(ctx, t, MAP_X, MAP_Y, MAP_W, MAP_H, ['#ffb347', '#ff7a3c', '#ffd98a', '#c9503a'], 16, { seed: 9, alpha: 0.8, speed: 1.0 });
        Gfx.leaves(ctx, t * 0.7, MAP_X, MAP_Y, MAP_W, MAP_H, ['#ffd166', '#ff9a4c'], 10, { seed: 15, alpha: 0.5, speed: 0.3, drift: 0.2, pixel: true });
      }
      // soft vignette
      if (theme === 'prelim') Gfx.vignette(ctx, MAP_X, MAP_Y, this.cols * TILE, this.rows * TILE, 0.46);
      else Gfx.vignette(ctx, MAP_X, MAP_Y, MAP_W, MAP_H, 0.32);
    }

    drawFloaters(ctx, now) {
      for (let i = this.floaters.length - 1; i >= 0; i--) {
        const f = this.floaters[i];
        const age = now - f.t0;
        if (age >= f.dur) { this.floaters.splice(i, 1); continue; }
        if (age < 0) continue;
        const p = age / f.dur;
        const y = f.y - 16 - p * 38;
        const alpha = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : Math.min(1, age / 90);
        let size = f.size;
        if (f.crit) size = Math.round(size * (1 + 0.35 * Math.sin(Math.min(1, age / 220) * Math.PI)));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = Gfx.font(size);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,8,18,0.95)'; ctx.lineJoin = 'round';
        ctx.strokeText(f.text, f.x, y);
        ctx.fillStyle = 'rgba(8,8,18,0.85)'; ctx.fillText(f.text, f.x + 2, y + 2);
        ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, y);
        ctx.restore();
      }
    }

    /* ---------- right panel ---------- */
    drawRightPanel(ctx, now) {
      const state = this.state;
      const sel = this.selUnit();
      // info panel frame
      Gfx.panel(ctx, PANEL_X, PANEL_Y, PANEL_W, INFO_H, { border: C.goldDark, fill: C.panel });
      if (this.mode === 'target' && sel && this.activeSkill) this.drawForecastPanel(ctx, now, sel, this.activeSkill);
      else {
        let focus = sel;
        if (!focus) {
          const hu = (this.hover.x >= 0) ? Core.getUnitAt(state, this.hover.x, this.hover.y) : null;
          focus = hu;
        }
        if (focus) this.drawUnitInfo(ctx, now, focus);
        else this.drawObjectivePanel(ctx, now);
      }
      // log panel
      Gfx.panel(ctx, PANEL_X, LOG_Y, PANEL_W, LOG_H, { border: C.goldDark, fill: C.panel });
      Gfx.text(ctx, '战况', PANEL_X + 18, LOG_Y + 12, { size: 16, color: C.gold });
      Gfx.rect(ctx, PANEL_X + 70, LOG_Y + 21, PANEL_W - 90, 1, C.line);
      // wrapped tail of logs
      const maxW = PANEL_W - 36;
      const lines = [];
      for (let i = this.log.length - 1; i >= 0 && lines.length < 14; i--) {
        const e = this.log[i];
        const wrapped = Gfx.wrap(ctx, e.text, maxW, 12);
        for (let k = wrapped.length - 1; k >= 0; k--) lines.unshift({ text: wrapped[k], color: e.color });
        if (lines.length >= 14) break;
      }
      const show = lines.slice(-11);
      for (let i = 0; i < show.length; i++) {
        Gfx.text(ctx, show[i].text, PANEL_X + 18, LOG_Y + 42 + i * 17, { size: 12, color: show[i].color, shadow: false, alpha: i === 0 ? 0.75 : 1 });
      }
      // end turn button
      const canEnd = state.phase === 'player' && this.mode === 'idle' && !this.busy && !this.state.over && !this.overlay;
      const r = { x: PANEL_X, y: END_Y, w: PANEL_W, h: END_H };
      this.ui.endTurn = Object.assign({ disabled: !canEnd }, r);
      const hov = Gfx.hit(r, this.mouse.x, this.mouse.y) && canEnd;
      const remain = this.alive('ally').filter(u => !u.acted && !Core.hasStatus(u, 'stun')).length;
      const sub = canEnd ? (remain > 0 ? `还有 ${remain} 名忍者未行动 · 空格键` : '全员行动完毕 · 空格键') : (state.phase === 'enemy' ? '敌方行动中……' : '完成当前行动后可结束回合');
      Gfx.button(ctx, r, '结束回合', { color: C.orange, hover: hov, disabled: !canEnd, size: 24, sub, glow: canEnd && remain === 0 });
    }

    drawUnitInfo(ctx, now, u) {
      const x0 = PANEL_X + 14, y0 = PANEL_Y + 10;
      // portrait 112x112 frame
      Gfx.rect(ctx, x0 - 3, y0 - 3, 116, 116, '#070a14');
      Gfx.rect(ctx, x0 - 1, y0 - 1, 112, 112, (u.isWall || u.isDummy) ? '#d9a45c' : (u.team === 'ally' ? C.ally : C.enemy));
      if (u.isWall || u.isDummy) {
        Gfx.rect(ctx, x0 + 2, y0 + 2, 106, 106, u.isDummy ? '#1e1710' : '#1a130c');
        const wm = ASSET_META[u.sprite.idle];
        const wimg = Assets.get((u.isDummy ? 'unit:' : 'fx:') + u.sprite.idle);
        if (wm && wimg) {
          const pad = u.isDummy ? 8 : 0;
          const scw = Math.min((96 - pad) / wm.w, (96 - pad) / wm.h);
          const ww = Math.round(wm.w * scw), wh = Math.round(wm.h * scw);
          ctx.save(); ctx.imageSmoothingEnabled = false;
          if (u.isDummy && u.hitT && now - u.hitT < 360) ctx.translate(Math.round(Math.sin((now - u.hitT) / 15) * 3 * Math.max(0, 1 - (now - u.hitT) / 360)), 0);
          ctx.drawImage(wimg, 0, 0, wm.w, wm.h, Math.round(x0 + 55 - ww / 2), Math.round(y0 + 55 - wh / 2), ww, wh);
          ctx.restore();
        }
      } else {
        Gfx.cover(ctx, Assets.get(this.unitAvatar(u)), x0 + 2, y0 + 2, 106, 106, 0.5, 0.22);
      }
      // name & title
      const nx = x0 + 128;
      Gfx.text(ctx, u.name, nx, y0 - 4, { size: 24, color: C.text });
      Gfx.text(ctx, u.title || '', nx, y0 + 24, { size: 12, color: C.muted, shadow: false });
      // chips
      let cxch = nx, cy = y0 + 44;
      cxch += Gfx.chip(ctx, u.isWall ? '障碍' : (u.isDummy ? '木桩' : (u.team === 'ally' ? '我方' : '敌方')), cxch, cy, { color: u.isWall ? '#e0b478' : (u.isDummy ? '#d8a45c' : (u.team === 'ally' ? C.ally : C.enemy)), size: 12 }) + 5;
      const def = UNIT_DEFS[u.key] || {};
      if (def.role && !u.isDummy) cxch += Gfx.chip(ctx, def.role, cxch, cy, { color: C.gold, size: 12 }) + 5;
      if (u.isWall) cxch += Gfx.chip(ctx, '可破坏', cxch, cy, { color: '#c48c52', size: 12 }) + 5;
      if (u.isWaterClone) cxch += Gfx.chip(ctx, '水分身', cxch, cy, { color: '#5fc8ff', size: 12 }) + 5;
      if (u.isStoryNpc) cxch += Gfx.chip(ctx, '剧情演出', cxch, cy, { color: '#c8b88a', size: 12 }) + 5;
      if (u.isDummy) {
        cxch += Gfx.chip(ctx, '生命无限', cxch, cy, { color: '#e0b478', size: 12 }) + 5;
        cxch += Gfx.chip(ctx, '不反击', cxch, cy, { color: '#9fb2d8', size: 12 }) + 5;
      }
      if (u.extraActions > 0) cxch += Gfx.chip(ctx, '额外行动 ×' + u.extraActions, cxch, cy, { color: '#ffd166', size: 12 }) + 5;
      if (u.isBoss && def.role !== '首领' && def.role !== '最终首领') Gfx.chip(ctx, '首领', cxch, cy, { color: C.red, size: 12 });
      // quote
      const quote = def.quote || '';
      if (quote) Gfx.text(ctx, Gfx.wrap(ctx, '“' + quote + '”', PANEL_W - 32 - 128, 12).slice(0, 2), nx, y0 + 68, { size: 12, color: '#c8c2b0', shadow: false, lh: 15 });
      // divider
      const dy = PANEL_Y + 132;
      Gfx.rect(ctx, PANEL_X + 14, dy, PANEL_W - 28, 1, C.line);
      // HP bar
      const by1 = dy + 10;
      Gfx.text(ctx, '生命', PANEL_X + 16, by1 + 7, { size: 12, color: C.muted, baseline: 'middle', shadow: false });
      const pct = u.isDummy ? 1 : u.hp / u.maxHp;
      Gfx.bar(ctx, PANEL_X + 62, by1, 286, 14, pct, u.isDummy ? '#d8b37a' : (u.isWall ? (pct > 0.5 ? '#e0b478' : pct > 0.25 ? '#c48c52' : '#8f5a2c') : (u.team === 'ally' ? (pct > 0.5 ? '#5fe08a' : pct > 0.25 ? '#ffd166' : '#ff6b6b') : '#ff6b6b')));
      Gfx.text(ctx, u.isDummy ? '∞ / ∞' : (u.hp + ' / ' + u.maxHp), PANEL_X + PANEL_W - 16, by1 + 7, { size: 16, color: C.text, align: 'right', baseline: 'middle' });
      // chakra or shield bar
      const by2 = by1 + 25;
      if (u.isDummy) {
        Gfx.text(ctx, '特性', PANEL_X + 16, by2 + 7, { size: 12, color: C.muted, baseline: 'middle', shadow: false });
        Gfx.text(ctx, '不行动 · 不反击 · 不倒下', PANEL_X + PANEL_W - 16, by2 + 7, { size: 12, color: '#e0c088', align: 'right', baseline: 'middle', shadow: false });
      } else if (u.team === 'ally' && u.maxChakra) {
        Gfx.text(ctx, '查克拉', PANEL_X + 16, by2 + 7, { size: 12, color: C.muted, baseline: 'middle', shadow: false });
        Gfx.bar(ctx, PANEL_X + 62, by2, 286, 12, u.chakra / u.maxChakra, '#58c7ff');
        Gfx.text(ctx, u.chakra + ' / ' + u.maxChakra, PANEL_X + PANEL_W - 16, by2 + 7, { size: 16, color: C.cyan, align: 'right', baseline: 'middle' });
      } else if (u.team === 'ally' && this.isPractice()) {
        // 练习场里被操作的反派角色原本只靠冷却（无查克拉条），练习模式下显示为无限
        Gfx.text(ctx, '查克拉', PANEL_X + 16, by2 + 7, { size: 12, color: C.muted, baseline: 'middle', shadow: false });
        Gfx.bar(ctx, PANEL_X + 62, by2, 286, 12, 1, '#58c7ff');
        Gfx.text(ctx, '∞（练习）', PANEL_X + PANEL_W - 16, by2 + 7, { size: 16, color: C.cyan, align: 'right', baseline: 'middle' });
      } else {
        const sh = Core.shieldValue(u);
        Gfx.text(ctx, '护盾', PANEL_X + 16, by2 + 7, { size: 12, color: C.muted, baseline: 'middle', shadow: false });
        Gfx.bar(ctx, PANEL_X + 62, by2, 286, 12, Math.min(1, sh / 50), '#7fe6ff');
        Gfx.text(ctx, String(sh), PANEL_X + PANEL_W - 16, by2 + 7, { size: 16, color: C.cyan, align: 'right', baseline: 'middle' });
      }
      // stats row
      const sy = by2 + 24;
      const stats = [
        ['攻击', Math.round(Core.effAtk(u)) + (Core.statusSum(u, 'atkUp') ? '↑' : '')],
        ['防御', u.def], ['移动', u.move], ['暴击', Math.round(Core.effCrit(u)) + '%'],
      ];
      const sw = (PANEL_W - 28) / 4;
      for (let i = 0; i < stats.length; i++) {
        const sx = PANEL_X + 14 + i * sw;
        Gfx.rect(ctx, sx, sy, sw - 5, 40, '#10152a');
        Gfx.rect(ctx, sx, sy, 2, 40, C.line);
        Gfx.text(ctx, stats[i][0], sx + 9, sy + 5, { size: 12, color: C.muted, shadow: false });
        Gfx.text(ctx, String(stats[i][1]), sx + sw - 14, sy + 20, { size: 24, color: C.text, align: 'right' });
      }
      // statuses row
      const sty = sy + 48;
      let cx2 = PANEL_X + 16;
      Gfx.text(ctx, '状态', cx2, sty + 4, { size: 12, color: C.muted, shadow: false });
      cx2 += 38;
      if (!u.statuses.length) Gfx.text(ctx, '状态良好', cx2, sty + 4, { size: 12, color: '#8fc8a0', shadow: false });
      else {
        for (const st of u.statuses.slice(0, 4)) {
          const inf = STATUS_INFO[st.type] || { color: '#ccc' };
          const txt = statusLabel(st) + (st.turns ? '·' + st.turns : '');
          const w = Gfx.chip(ctx, txt, cx2, sty, { color: inf.color, size: 12 });
          cx2 += w + 5;
          if (cx2 > PANEL_X + PANEL_W - 64) break;
        }
      }
      // description strip
      const descY = sty + 26;
      Gfx.rect(ctx, PANEL_X + 14, descY, PANEL_W - 28, 1, C.line);
      const hsk = this.hoverSkillId ? SKILLS[this.hoverSkillId] : null;
      if (hsk && this.mode !== 'target') {
        Gfx.text(ctx, '『' + hsk.name + '』 ' + (hsk.cost ? '查克拉 ' + hsk.cost : '无消耗'), PANEL_X + 16, descY + 6, { size: 12, color: hsk.color || C.gold, shadow: false });
        Gfx.text(ctx, Gfx.wrap(ctx, hsk.desc, PANEL_W - 32, 12).slice(0, 1), PANEL_X + 16, descY + 21, { size: 12, color: '#d8d2c2', shadow: false, lh: 15 });
      } else if (u.isWall) {
        Gfx.text(ctx, '土墙占据该格，阻挡双方通行；被任意攻击命中会损失生命，生命归零时被击碎。', PANEL_X + 16, descY + 10, { size: 12, color: '#d8b88a', shadow: false });
      } else if (u.isDummy) {
        Gfx.text(ctx, '练习木桩：生命无限、不行动、不反击；可反复测试忍术伤害与状态。', PANEL_X + 16, descY + 10, { size: 12, color: '#d8b88a', shadow: false });
      } else if (u.isStoryNpc) {
        Gfx.text(ctx, '剧情演出单位：不参与战斗，也无法成为攻击目标。', PANEL_X + 16, descY + 10, { size: 12, color: '#d8c8a0', shadow: false });
      } else {
        const terrain = u.alive ? Core.terrainAt(this.state, u.x, u.y) : null;
        if (terrain) Gfx.text(ctx, `所在：${terrain.name}` + (terrain.def ? `（受到伤害 -${Math.round(terrain.def * 100)}%）` : '') + ' · 点击自身可查看忍术说明', PANEL_X + 16, descY + 10, { size: 12, color: C.muted, shadow: false });
      }
    }

    drawObjectivePanel(ctx, now) {
      const x0 = PANEL_X + 18, y0 = PANEL_Y + 16;
      if (this.isPractice()) {
        Gfx.text(ctx, '练习模式', x0, y0, { size: 16, color: C.gold });
        Gfx.rect(ctx, x0, y0 + 24, PANEL_W - 36, 1, C.line);
        let py = y0 + 38;
        Gfx.text(ctx, '练习场 · 自由测试', x0, py, { size: 24, color: C.text }); py += 34;
        const intro = '木桩人偶生命无限，不会行动也不会反击。任选忍者测试忍术伤害、暴击与状态效果；查克拉无限、冷却清零。';
        Gfx.text(ctx, Gfx.wrap(ctx, intro, PANEL_W - 36, 14).slice(0, 3), x0, py, { size: 14, color: C.goldLight, lh: 20, shadow: false });
        py += 66;
        // dummy card
        Gfx.rect(ctx, x0 - 2, py, PANEL_W - 32, 56, '#10152a');
        Gfx.rect(ctx, x0 - 2, py, 4, 56, '#d8a45c');
        Gfx.text(ctx, '木桩人偶', x0 + 14, py + 8, { size: 16, color: '#f0d090' });
        Gfx.text(ctx, '生命 ∞ / ∞', x0 + PANEL_W - 54, py + 10, { size: 16, color: '#f0d090', align: 'right' });
        Gfx.text(ctx, '不会行动 · 不会反击 · 不会倒下 · 不会被击退', x0 + 14, py + 32, { size: 12, color: '#d8c2a0', shadow: false });
        py += 70;
        Gfx.text(ctx, '小贴士', x0, py, { size: 12, color: C.gold, shadow: false }); py += 20;
        const plines = [
          '· 结束回合会立刻进入下一回合，补满查克拉/生命并清空冷却',
          '· 右键或 ESC 暂停，可重新开始或更换测试忍者',
          '· 鸣人的影分身最多同时存在 1 个；通关第二章后升级为「多重影分身之术」，一次召唤 2 个（最多 2 个）',
        ];
        for (const l of plines) {
          Gfx.text(ctx, l, x0, py, { size: 12, color: '#c8c2b0', shadow: false });
          py += 19;
        }
        return;
      }
      Gfx.text(ctx, '任务目标', x0, y0, { size: 16, color: C.gold });
      Gfx.rect(ctx, x0, y0 + 24, PANEL_W - 36, 1, C.line);
      let y = y0 + 38;
      Gfx.text(ctx, this.chapter.numeral + ' · ' + this.chapter.name, x0, y, { size: 24, color: C.text });
      if (this.phaseLabel) Gfx.text(ctx, this.phaseLabel, PANEL_X + PANEL_W - 30, y + 8, { size: 12, color: C.gold, align: 'right', shadow: false });
      y += 36;
      Gfx.text(ctx, Gfx.wrap(ctx, this.objective || this.chapter.objective, PANEL_W - 36, 16), x0, y, { size: 16, color: C.goldLight, lh: 22 }); y += 50;
      // enemy list mini（不含水牢演出等剧情 NPC）
      Gfx.text(ctx, '敌方残存', x0, y, { size: 12, color: C.muted, shadow: false }); y += 20;
      const enemies = this.state.units.filter(u => u.team === 'enemy' && !u.isStoryNpc);
      for (const e of enemies.slice(0, 5)) {
        if (e.alive) {
          Gfx.rect(ctx, x0, y + 4, 6, 6, e.isBoss ? C.red : C.enemy);
          Gfx.text(ctx, e.name + (e.isBoss ? ' · 首领' : ''), x0 + 14, y, { size: 12, color: e.isBoss ? '#ffb0a8' : '#e0d8c8', shadow: false });
          const pct = e.hp / e.maxHp;
          Gfx.bar(ctx, PANEL_X + 300, y + 3, 148, 7, pct, e.isBoss ? '#ff7a5c' : '#ff6b6b');
          y += 18;
        } else {
          Gfx.text(ctx, e.name + '（已击破）', x0 + 14, y, { size: 12, color: '#6a7290', shadow: false });
          y += 18;
        }
      }
      // tip
      const tip = TIPS[(this.chapter.id + Math.floor(now / 6000)) % TIPS.length];
      if (y < PANEL_Y + INFO_H - 44) {
        y = Math.max(y + 4, PANEL_Y + INFO_H - 46);
        Gfx.rect(ctx, x0 - 2, y - 4, PANEL_W - 32, 38, '#10152a');
        Gfx.text(ctx, '贴士', x0 + 6, y + 1, { size: 12, color: C.gold, shadow: false });
        Gfx.text(ctx, Gfx.wrap(ctx, tip, PANEL_W - 64, 12).slice(0, 2), x0 + 38, y + 1, { size: 12, color: '#c8c2b0', shadow: false, lh: 16 });
      }
    }

    forecast(sk, tx, ty) {
      const sel = this.selUnit();
      if (!sel) return null;
      const res = Core.resolveSkill(this.state, sel, sk, tx, ty);
      if (!res.valid) return null;
      const rows = [];
      if (sk.type === 'attack' || sk.type === 'aoe') {
        const pushRow = (t, powerMul, tag, parts) => {
          const evade = !!Core.hasStatus(t, 'evade');
          const pv = Core.previewDamage(this.state, sel, t, sk, powerMul);
          const pool = t.hp + Core.shieldValue(t);
          const canKill = pv.max >= pool, sureKill = pv.min >= pool;
          rows.push({ unit: t, powerMul, tag: tag || '', parts: parts || 0, evade, dodge: Core.dodgeChance(t), pv, canKill, sureKill, pool });
        };
        for (const h of res.hits) pushRow(h.unit, h.powerMul, sk.special === 'shinoUlt' ? '龙卷' : '', (h.powers && h.powers.length > 1) ? h.powers.length : 0);
        if (sk.special === 'shinoUlt') {
          for (const h of (res.ultBlast || [])) pushRow(h.unit, h.powerMul, '爆炸');
          for (const us of (res.ultSwarms || [])) for (const h of us.hits) pushRow(h.unit, h.powerMul, '虫群爆发');
        }
      }
      return { res, rows, heal: res.heal };
    }

    drawForecastPanel(ctx, now, sel, sk) {
      const x0 = PANEL_X + 18, y0 = PANEL_Y + 14;
      const col = sk.color || C.gold;
      // header
      Gfx.text(ctx, sk.name, x0, y0, { size: 24, color: col });
      let tag = sk.isUlt ? '奥义' : '';
      const costTxt = this.isPractice() ? '练习模式 · 不耗查克拉 / 无冷却' : ((sk.cost ? '查克拉 ' + sk.cost : '无消耗') + (sk.cd ? ` · 冷却 ${sk.cd}` : ''));
      Gfx.text(ctx, costTxt, PANEL_X + PANEL_W - 18, y0 + 2, { size: 12, color: C.muted, align: 'right', shadow: false });
      Gfx.text(ctx, `施术者：${sel.name}`, PANEL_X + PANEL_W - 18, y0 + 20, { size: 12, color: C.gold, align: 'right', shadow: false });
      Gfx.rect(ctx, x0, y0 + 36, PANEL_W - 36, 1, C.line);
      // hover validity
      const keyH = this.hover.x >= 0 ? Core.key(this.hover.x, this.hover.y) : '';
      const validHover = keyH && this.targetTiles && this.targetTiles.has(keyH);
      if (!validHover) {
        const hovU = this.hover.x >= 0 ? Core.getUnitAt(this.state, this.hover.x, this.hover.y) : null;
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 16), x0, y0 + 48, { size: 16, color: '#e8e2d2', lh: 22 });
        Gfx.text(ctx, '▶ 请在战场上选择目标（右键取消）', x0, y0 + 156, { size: 16, color: col });
        if (this.hover.x >= 0) {
          const hovRes = Core.resolveSkill(this.state, sel, sk, this.hover.x, this.hover.y);
          if (hovRes && !hovRes.valid && hovRes.reason && (hovU || /土墙/.test(hovRes.reason))) {
            Gfx.text(ctx, '✖ ' + hovRes.reason, x0, y0 + 186, { size: 14, color: C.red, shadow: false });
          } else {
            Gfx.text(ctx, '右键 / ESC 返回忍术列表', x0, y0 + 188, { size: 12, color: C.muted, shadow: false });
          }
        }
        // show range summary
        const rng = sk.range;
        const shapeTxt = sk.rangeMaxDy != null ? ` · 上下${sk.rangeMaxDy}格/左右${rng[1]}格` : '';
        Gfx.text(ctx, `射程 ${rng[0] === rng[1] ? rng[0] : rng[0] + '-' + rng[1]}${shapeTxt}` + (sk.radius ? ` · 范围 ${sk.radius}` : ''), x0, y0 + 264, { size: 12, color: C.muted, shadow: false });
        return;
      }
      const fc = this.forecast(sk, this.hover.x, this.hover.y);
      if (!fc) { Gfx.text(ctx, '无法选择该目标', x0, y0 + 48, { size: 16, color: C.red }); return; }
      let y = y0 + 48;
      if (sk.type === 'heal') {
        const t = fc.res.hits[0].unit;
        const healed = Math.min(t.maxHp - t.hp, fc.heal);
        Gfx.text(ctx, `目标：${t.name}`, x0, y, { size: 16, color: C.text }); y += 24;
        Gfx.text(ctx, `生命  ${t.hp}  →  ${t.hp + healed}`, x0, y, { size: 24, color: '#7df0a0' }); y += 34;
        Gfx.text(ctx, `恢复 ${healed} 点生命` + (sk.cleanseBurn && Core.hasStatus(t, 'burn') ? ' · 解除灼烧' : ''), x0, y, { size: 16, color: '#b6ffd0' }); y += 26;
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, 3), x0, y + 6, { size: 12, color: C.muted, shadow: false, lh: 16 });
        return;
      }
      if (sk.type === 'buff') {
        const t = fc.res.hits[0].unit;
        Gfx.text(ctx, `目标：${t.name}`, x0, y, { size: 16, color: C.text }); y += 26;
        for (const b of (sk.buffs || [])) {
          const inf = STATUS_INFO[b.type] || { color: C.gold };
          Gfx.chip(ctx, statusLabel(b) + (b.turns ? ` · ${b.turns}回合` : ''), x0, y, { color: inf.color, size: 16, h: 28 });
          y += 34;
        }
        if (sk.healSelf) { Gfx.text(ctx, `立即恢复 ${Math.min(t.maxHp - t.hp, sk.healSelf)} 点生命`, x0, y, { size: 16, color: '#7df0a0' }); }
        return;
      }
      if (sk.type === 'prison') {
        const t = fc.res.hits[0].unit;
        const stage = fc.res.stage || { x: sel.x, y: sel.y };
        const needMove = stage.x !== sel.x || stage.y !== sel.y;
        Gfx.text(ctx, `目标：${t.name}`, x0, y, { size: 16, color: C.text }); y += 26;
        Gfx.text(ctx, `困住 ${sk.prisonTurns || 3} 回合`, x0, y, { size: 24, color: '#7fe0ff' }); y += 34;
        Gfx.chip(ctx, `${sel.name} 与 ${t.name} 均无法行动`, x0, y, { color: '#4fc3ff', size: 12 }); y += 28;
        Gfx.chip(ctx, '施术者定格水牢之术 · 目标定格受击', x0, y, { color: '#78d2ff', size: 12 }); y += 30;
        Gfx.text(ctx, needMove ? `走位：移动到 ${t.name} 正前方（第 ${stage.x + 1} 列 · 第 ${stage.y + 1} 行）` : '走位：已在目标正前方，原地施术', x0, y, { size: 12, color: '#d8d2c2', shadow: false }); y += 20;
        Gfx.text(ctx, '水牢维持期间施术者受到攻击会自动解除。', x0, y, { size: 12, color: '#9fe0ff', shadow: false }); y += 10;
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, 2), x0, y + 14, { size: 12, color: C.muted, shadow: false, lh: 16 });
        return;
      }
      if (sk.type === 'wall') {
        Gfx.text(ctx, `筑墙位置：第 ${this.hover.x + 1} 列 · 第 ${this.hover.y + 1} 行`, x0, y, { size: 16, color: C.text }); y += 28;
        Gfx.text(ctx, `土墙生命 ${sk.wallHp || 45} · 防御 ${sk.wallDef || 10}`, x0, y, { size: 24, color: '#e0b478' }); y += 36;
        Gfx.chip(ctx, '占据该格 · 阻挡双方通行', x0, y, { color: '#d9a45c', size: 12 }); y += 30;
        Gfx.chip(ctx, '可被任意一方的攻击破坏', x0, y, { color: '#c48c52', size: 12 }); y += 34;
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, 2), x0, y + 2, { size: 12, color: C.muted, shadow: false, lh: 16 });
        return;
      }
      if (sk.type === 'bind') {
        const t = fc.res.hits[0].unit;
        Gfx.text(ctx, `目标：${t.name}`, x0, y, { size: 16, color: C.text }); y += 26;
        Gfx.text(ctx, `禁锢 ${sk.bindTurns || 3} 回合`, x0, y, { size: 24, color: '#e0c8ff' }); y += 34;
        Gfx.chip(ctx, '黑蚁包裹目标：无法行动 · 贴图隐藏', x0, y, { color: '#c8a8e8', size: 12 }); y += 28;
        Gfx.chip(ctx, '黑蚁保持最后一帧 · 3回合后自动解除', x0, y, { color: '#b89ad8', size: 12 }); y += 30;
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, 3), x0, y + 4, { size: 12, color: C.muted, shadow: false, lh: 16 });
        return;
      }
      // 奈良鹿丸·影子秘术预览（控制/禁锢类，不显示误导性的伤害数字）
      if (sk.special === 'shadowImitate') {
        const hit = fc.res.stopHit;
        if (hit) {
          Gfx.text(ctx, `目标：${hit.name}（直线首个敌人）`, x0, y, { size: 16, color: C.text }); y += 24;
          Gfx.text(ctx, `影子相连 · ${sk.shadowTurns || 4} 回合`, x0, y, { size: 24, color: '#b8c4d8' }); y += 32;
          Gfx.chip(ctx, `影子延伸 ${(fc.res.path || []).length} 格 · 目标被缠住无法自主行动/攻击`, x0, y, { color: '#9aa8b8', size: 12 }); y += 26;
          const casterUnit = this.selUnit();
          const verticalLink = !!(casterUnit && Math.abs(casterUnit.y - hit.y) > Math.abs(casterUnit.x - hit.x));
          const mirrorHint = verticalLink ? '纵向连接·上下反向/左右同向' : '横向连接·左右反向/上下同向';
          Gfx.chip(ctx, `鹿丸可普攻/一技能/奥义；移动时目标镜像同步（${mirrorHint}）`, x0, y, { color: '#9aa8b8', size: 12 }); y += 26;
        } else {
          Gfx.text(ctx, '影子沿直线延伸，未命中敌人', x0, y, { size: 18, color: '#c8d0da' }); y += 28;
          Gfx.chip(ctx, `延伸 ${(fc.res.path || []).length} 格 · 需命中直线 3 格内首个敌人才建立连接`, x0, y, { color: '#9aa8b8', size: 12 }); y += 28;
        }
        Gfx.text(ctx, Gfx.wrap(ctx, `每回合消耗 ${(typeof SKILLS !== 'undefined' && SKILLS.shikamaru_shadow && SKILLS.shikamaru_shadow.drainPerTurn) || 4} 查克拉。镜像落点有障碍时鹿丸不可朝对应方向移动；影缝之术期间连接保持，影缝结束后断开。`, PANEL_W - 36, 12).slice(0, 2), x0, y + 4, { size: 12, color: '#b9b3a4', shadow: false, lh: 16 });
        return;
      }
      if (sk.special === 'shadowStitch') {
        const t = fc.res.stitchTarget;
        if (t) {
          Gfx.text(ctx, `目标：${t.name}（影子相连中）`, x0, y, { size: 16, color: C.text }); y += 24;
          Gfx.text(ctx, `影缝 · 禁锢 ${sk.stitchTurns || 3} 回合`, x0, y, { size: 24, color: '#d8d8e8' }); y += 32;
          Gfx.chip(ctx, `每回合刺出尖刺扣血（${sk.stitchPower || 55}% 攻击）· 每回合 -${sk.drainPerTurn || 6} 查克拉`, x0, y, { color: '#c8cce0', size: 12 }); y += 26;
          Gfx.chip(ctx, '鹿丸保持结印不可行动（可解除/跳过）· 期间连接保持，结束后断开', x0, y, { color: '#c8cce0', size: 12 }); y += 28;
        }
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, 2), x0, y + 4, { size: 12, color: '#b9b3a4', shadow: false, lh: 16 });
        return;
      }
      if (sk.special === 'shikamaruKunai' && fc.res.plantTrap) {
        Gfx.text(ctx, '十字范围内没有敌人', x0, y, { size: 18, color: '#f0d8a0' }); y += 28;
        Gfx.chip(ctx, '苦无留在该格成为陷阱：敌人踏入上下左右 1 格范围自动引爆', x0, y, { color: '#e0b878', size: 12 }); y += 28;
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, 3), x0, y + 4, { size: 12, color: '#b9b3a4', shadow: false, lh: 16 });
        return;
      }
      // attack / aoe forecast
      const totalHits = fc.rows.filter(r => !r.evade).length;
      if (fc.rows.length === 0) {
        Gfx.text(ctx, '范围内没有敌人，确定要释放吗？', x0, y + 6, { size: 16, color: C.muted });
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, 2), x0, y + 40, { size: 12, color: C.muted, shadow: false, lh: 16 });
        return;
      }
      for (let i = 0; i < Math.min(fc.rows.length, 4); i++) {
        const row = fc.rows[i];
        const t = row.unit;
        const pv = row.pv;
        // row bg
        Gfx.rect(ctx, x0 - 4, y - 2, PANEL_W - 28, 46, '#10152a');
        Gfx.rect(ctx, x0 - 4, y - 2, 3, 46, t.team === 'ally' ? C.ally : C.enemy);
        Gfx.text(ctx, t.name + (row.tag ? '（' + row.tag + '）' : (row.powerMul < 1 ? ' (溅射)' : '')), x0 + 8, y + 3, { size: 16, color: C.text });
        const hpAfter = Math.max(0, t.hp - (row.evade ? 0 : pv.min));
        const isDum = !!t.isDummy;
        Gfx.text(ctx, isDum ? 'HP ∞（木桩）' : `HP ${t.hp} → ${Math.max(0, t.hp - (row.evade ? 0 : pv.max))}~${hpAfter}`, x0 + 160, y + 5, { size: 12, color: C.muted, shadow: false });
        if (row.evade) Gfx.text(ctx, '将被闪避', x0 + 8, y + 24, { size: 16, color: '#8fe6ff' });
        else {
          Gfx.text(ctx, `伤害 ${row.parts ? row.parts + '段 ' : ''}${pv.min}~${pv.max}`, x0 + 8, y + 24, { size: 16, color: (!isDum && row.canKill) ? '#ffd166' : '#ffffff' });
          Gfx.text(ctx, `暴击 ${pv.critChance}% (${pv.crit})` + (row.dodge ? ` · 闪避${row.dodge}%` : ''), x0 + 160, y + 24, { size: 12, color: row.dodge ? '#9fe6ff' : (pv.critChance >= 40 ? '#ffb347' : '#c8c2b0'), shadow: false });
          if (!isDum && row.sureKill) Gfx.text(ctx, '可击破', PANEL_X + PANEL_W - 22, y + 14, { size: 16, color: '#ffd166', align: 'right' });
          else if (!isDum && row.canKill) Gfx.text(ctx, '可能击破', PANEL_X + PANEL_W - 22, y + 14, { size: 12, color: '#ffd166', align: 'right' });
        }
        y += 52;
      }
      if (fc.rows.length > 4) { Gfx.text(ctx, `…另有 ${fc.rows.length - 4} 名目标`, x0, y - 2, { size: 12, color: C.muted, shadow: false }); y += 18; }
      // counter warning for single target attack
      if (sk.type === 'attack' && fc.rows.length === 1) {
        const t = fc.rows[0].unit;
        const cRange = 1 + (Core.hasStatus(t, 'counterUp') ? 1 : 0);
        if (t.isDummy) {
          Gfx.text(ctx, '木桩不会反击 · 可放心测试伤害', x0, y + 4, { size: 12, color: '#8fe0a8', shadow: false });
          y += 20;
        } else if (t.alive && !fc.rows[0].evade && Core.dist(t, sel) <= cRange && !Core.hasStatus(t, 'stun') && !Core.hasStatus(t, 'waterPrison') && !this.shadowLocksAction(t)) {
          Gfx.text(ctx, '⚠ 目标可以反击（60%伤害）', x0, y + 4, { size: 12, color: '#ff9a6c', shadow: false });
          y += 20;
        } else {
          Gfx.text(ctx, '目标无法反击 · 安全出手', x0, y + 4, { size: 12, color: '#8fe0a8', shadow: false });
          y += 20;
        }
      }
      // desc tail
      const remH = PANEL_Y + INFO_H - 14 - (y + 4);
      if (remH > 20) {
        Gfx.text(ctx, Gfx.wrap(ctx, sk.desc, PANEL_W - 36, 12).slice(0, Math.max(1, Math.floor(remH / 16))), x0, y + 4, { size: 12, color: '#b9b3a4', shadow: false, lh: 16 });
      }
      // click hint
      Gfx.text(ctx, '左键确认 · 右键取消', PANEL_X + PANEL_W - 18, PANEL_Y + INFO_H - 26, { size: 12, color: 'rgba(255,255,255,0.55)', align: 'right', shadow: false });
    }

    /* ---------- action bar */
    drawActionBar(ctx, now) {
      Gfx.panel(ctx, ACT_X, ACT_Y, ACT_W, ACT_H, { border: C.goldDark, fill: '#121729' });
      const sel = this.selUnit();
      this.ui.skillButtons = []; this.ui.wait = null; this.ui.undo = null;
      const state = this.state;
      if (this.mode === 'action' || this.mode === 'target') {
        if (!sel) return;
        if (Core.isHeartCaster(sel) && this.mode === 'action') {
          // 心转身之术维持中：行动选项为主动「心转身之术·解开」或「跳过行动」（保持昏迷与心转身，仅结束本次选择）
          const hst = Core.hasStatus(sel, 'heartControl');
          const tgt = hst ? this.unit(hst.targetUid) : null;
          const r = { x: ACT_X + 8, y: ACT_Y + 8, w: 236, h: 56 };
          const hov = Gfx.hit(r, this.mouse.x, this.mouse.y) && !this.overlay;
          Gfx.button(ctx, r, '心转身之术·解开', { color: '#c9a0ff', hover: hov, size: 15, sub: '主动解除控制并苏醒', cut: 5, glow: true });
          this.ui.skillButtons.push({ sid: 'ino_release', rect: r, disabled: false, release: true });
          const sr = { x: r.x + r.w + 8, y: ACT_Y + 8, w: 128, h: 56 };
          const shov = Gfx.hit(sr, this.mouse.x, this.mouse.y) && !this.overlay;
          Gfx.button(ctx, sr, '跳过行动', { color: '#9fb2d8', hover: shov, size: 15, sub: '维持心转身', cut: 5 });
          this.ui.skillButtons.push({ sid: 'ino_skip', rect: sr, disabled: false, skip: true });
          const tx = sr.x + sr.w + 16;
          Gfx.text(ctx, '井野处于昏迷状态 · 不可移动 / 不可攻击', tx, ACT_Y + 18, { size: 15, color: '#d8c4ff' });
          const subTxt = tgt
            ? `${tgt.name} 受控中 · 剩余 ${hst.turns || 0} 回合 · 可操控其移动与攻击`
            : '灵魂未控制任何目标';
          Gfx.text(ctx, subTxt, tx, ACT_Y + 40, { size: 12, color: C.muted, shadow: false });
          return;
        }
        if (Core.isGiant(sel) && this.mode === 'action') {
          // 倍化之术维持中：行动选项仅剩「解除倍化之术」与「跳过行动」（不可移动、不可攻击）
          const gst = Core.hasStatus(sel, 'giantForm');
          const freeRel = !!(gst && !gst.fresh);
          const r = { x: ACT_X + 8, y: ACT_Y + 8, w: 204, h: 56 };
          const hov = Gfx.hit(r, this.mouse.x, this.mouse.y) && !this.overlay;
          Gfx.button(ctx, r, '解除倍化之术', { color: '#ffb04a', hover: hov, size: 15, sub: freeRel ? '不耗行动 · 仍可移动/攻击' : '缩小恢复并结束行动', cut: 5, glow: true });
          this.ui.skillButtons.push({ sid: 'choji_release', rect: r, disabled: false, releaseGiant: true });
          const sr = { x: r.x + r.w + 8, y: ACT_Y + 8, w: 112, h: 56 };
          const shov = Gfx.hit(sr, this.mouse.x, this.mouse.y) && !this.overlay;
          Gfx.button(ctx, sr, '跳过行动', { color: '#9fb2d8', hover: shov, size: 15, sub: '维持倍化', cut: 5 });
          this.ui.skillButtons.push({ sid: 'choji_skip', rect: sr, disabled: false, skipGiant: true });
          const gx = sr.x + sr.w + 14;
          Gfx.text(ctx, '巨大化中 · 不可移动 / 不可攻击', gx, ACT_Y + 16, { size: 14, color: '#ffd08a' });
          const gsub = freeRel
            ? `霸体减伤60% · 阻挡越身 · 剩${gst ? (gst.turns || 0) : 0}回合 · 解除后本回合仍可行动`
            : `霸体减伤60% · 阻挡越身 · 剩${gst ? (gst.turns || 0) : 0}回合 · 施放当回合解除将结束行动`;
          Gfx.text(ctx, gsub, gx, ACT_Y + 38, { size: 12, color: C.muted, shadow: false });
          return;
        }
        if ((Core.hasStatus(sel, 'shadowExpand') || Core.isStitchCaster(sel)) && this.mode === 'action') {
          // 鹿丸·影子扩张术 / 影缝之术维持中：行动选项只有「解除」与「跳过行动」（保持结印、不可行动）
          const isExpand = !!Core.hasStatus(sel, 'shadowExpand');
          const st = isExpand ? Core.hasStatus(sel, 'shadowExpand') : Core.hasStatus(sel, 'shadowStitch');
          const r = { x: ACT_X + 8, y: ACT_Y + 8, w: 196, h: 56 };
          const hov = Gfx.hit(r, this.mouse.x, this.mouse.y) && !this.overlay;
          Gfx.button(ctx, r, isExpand ? '解除影子扩张术' : '解除影缝之术', { color: '#9aa8b8', hover: hov, size: 15, sub: isExpand ? '收回影子并结束行动' : '尖刺消散并断开连接', cut: 5, glow: true });
          if (isExpand) this.ui.skillButtons.push({ sid: 'shika_release_expand', rect: r, disabled: false, releaseExpand: true });
          else this.ui.skillButtons.push({ sid: 'shika_release_stitch', rect: r, disabled: false, releaseStitch: true });
          const sr = { x: r.x + r.w + 8, y: ACT_Y + 8, w: 108, h: 56 };
          const shov = Gfx.hit(sr, this.mouse.x, this.mouse.y) && !this.overlay;
          Gfx.button(ctx, sr, '跳过行动', { color: '#9fb2d8', hover: shov, size: 15, sub: isExpand ? '维持扩张' : '维持影缝', cut: 5 });
          if (isExpand) this.ui.skillButtons.push({ sid: 'shika_skip_expand', rect: sr, disabled: false, skipExpand: true });
          else this.ui.skillButtons.push({ sid: 'shika_skip_stitch', rect: sr, disabled: false, skipStitch: true });
          const gx = sr.x + sr.w + 14;
          Gfx.text(ctx, isExpand ? '影子扩张中 · 保持结印 / 不可行动' : '影缝之术维持中 · 保持结印 / 不可行动', gx, ACT_Y + 16, { size: 14, color: '#cfd6e4' });
          const left = st ? (st.turns || 0) : 0;
          const drain = (st && st.drainPerTurn) || 6;
          const sub = isExpand ? `菱形范围禁锢敌人 · 剩${left}回合 · 每回合 -${drain}查克拉` : `目标被尖刺禁锢并扣血 · 剩${left}回合 · 每回合 -${drain}查克拉`;
          Gfx.text(ctx, sub, gx, ACT_Y + 38, { size: 12, color: C.muted, shadow: false });
          return;
        }
        const canUndo = !!(this.orig && (sel.x !== this.orig.x || sel.y !== this.orig.y));
        const n = sel.skills.length;
        const gap = n >= 5 ? 4 : 6, y = ACT_Y + 8, h = 56;
        const waitW = n >= 6 ? 96 : 108, undoW = n >= 6 ? 62 : 72;
        let right = ACT_X + ACT_W - 8 - waitW;
        if (canUndo) right -= (gap + undoW);
        let bw = Math.floor((right - (ACT_X + 8) - gap * (n - 1)) / n);
        bw = Math.min(132, bw);
        const cloneCount = Core.activeClonesOf(state, sel).length;
        const practice = this.isPractice();
        for (let i = 0; i < n; i++) {
          const sid = sel.skills[i], sk = SKILLS[sid];
          const r = { x: ACT_X + 8 + i * (bw + gap), y, w: bw, h };
          const cd = practice ? 0 : Core.cdLeft(sel, sid);
          const noMp = practice ? false : sel.chakra < (sk.cost || 0);
          const summonBlocked = sk.type === 'summon' && cloneCount >= (sk.summonCount || 1);
          const sealed = Core.isSkillSealed(sel, sk);
          // 油女志乃：三技能需有敌人被寄坏虫寄生；二技能虫群达上限时禁用
          let shinoBlock = null;
          if (sk.special === 'shinoBugs' && Core.activeBugSwarms(state, sel).length >= (sk.swarmMax || 2)) shinoBlock = '虫群已满';
          else if (sk.special === 'shinoBugbite' && !Core.bugbiteTargets(state, sel).length) shinoBlock = '需寄坏虫寄生';
          // 奈良鹿丸·影子秘术按钮约束：连接期间不可再用模仿/扩张；未建立连接时不可用奥义
          let shikaBlock = null;
          if (sel.skills && sel.skills.indexOf('shikamaru_shadow') >= 0) {
            if (sk.special === 'shadowImitate' && Core.isShadowCaster(sel)) shikaBlock = '影子连接中';
            else if (sk.special === 'shadowExpand' && (Core.isShadowCaster(sel) || Core.isStitchCaster(sel))) shikaBlock = Core.isShadowCaster(sel) ? '影子连接中' : '影缝维持中';
            else if (sk.special === 'shadowStitch' && !Core.shadowBindOf(state, sel)) shikaBlock = '需先建立影子连接';
          }
          const disabled = cd > 0 || noMp || summonBlocked || sealed || !!shikaBlock || !!shinoBlock;
          const active = this.activeSkillId === sid;
          const hover = Gfx.hit(r, this.mouse.x, this.mouse.y) && !disabled && !this.overlay;
          const isOurs = sel.team === 'ally';
          const baseCol = isOurs ? (sk.color || C.gold) : '#c88a8a';
          // darken bright colors so text is readable
          const btnCol = baseCol;
          let nm = sk.name.replace('奥义·', '');
          let fs = 14;
          if (Gfx.measure(ctx, nm, 14) > bw - 12) fs = 12;
          if (Gfx.measure(ctx, nm, fs) > bw - 10) nm = nm.slice(0, Math.floor((bw - 14) / fs));
          let sub;
          if (sealed) sub = '技能封印中';
          else if (shikaBlock) sub = shikaBlock;
          else if (shinoBlock) sub = shinoBlock;
          else if (summonBlocked) sub = '分身在场';
          else if (cd > 0) sub = '冷却 ' + cd + ' 回合';
          else if (noMp) sub = sk.isUlt ? '奥义 · 查克拉不足' : '查克拉不足';
          else if (practice) sub = sk.isUlt ? '奥义 · 无限' : '无限 · 无冷却';
          else if (sk.isUlt) sub = '奥义 · 查克拉 ' + sk.cost;
          else sub = (sk.cost ? '查克拉 ' + sk.cost : '无消耗') + (sk.cd ? ' · CD' + sk.cd : '');
          const tutAtk = !!(this.tutorialStep() && this.tutorialStep().id === 'attack' && i === 0);
          Gfx.button(ctx, r, nm, { color: btnCol, hover, active, disabled, size: fs, sub, cut: 5, glow: (sk.isUlt && !disabled) || (tutAtk && !disabled) });
          if (!disabled) Gfx.text(ctx, String(i + 1), r.x + 7, r.y + 6, { size: 12, color: active || hover ? '#3a2408' : '#ffd166', shadow: active || hover ? false : 'rgba(0,0,0,0.8)' });
          this.ui.skillButtons.push({ sid, rect: r, disabled });
        }
        // wait button（勘九郎的乌鸦傀儡等傀儡：按钮显示「待机」，不恢复查克拉）
        const wr = { x: ACT_X + ACT_W - 8 - waitW, y, w: waitW, h };
        this.ui.wait = wr;
        const puppetWait = !!sel.isPuppet;
        Gfx.button(ctx, wr, puppetWait ? '待机' : '凝聚查克拉', { color: '#9fb2d8', hover: Gfx.hit(wr, this.mouse.x, this.mouse.y) && !this.overlay, size: 15, sub: (puppetWait || this.isPractice()) ? '结束行动' : '+12查克拉' });
        // undo button
        if (canUndo) {
          const ur = { x: ACT_X + ACT_W - 8 - waitW - gap - undoW, y, w: undoW, h };
          this.ui.undo = ur;
          Gfx.button(ctx, ur, '撤销', { color: '#9aa6c4', hover: Gfx.hit(ur, this.mouse.x, this.mouse.y) && !this.overlay, size: 16, sub: '返回原位' });
        }
        // hovered skill tooltip (full description) above the action bar
        if (this.hoverSkillId && SKILLS[this.hoverSkillId] && !this.overlay) {
          const hsk = SKILLS[this.hoverSkillId];
          const lines = Gfx.wrap(ctx, hsk.desc, 520, 12).slice(0, 4);
          const th = 36 + lines.length * 16 + 8;
          const tx0 = ACT_X + 8, ty0 = ACT_Y - th - 6;
          Gfx.rect(ctx, tx0 - 3, ty0 - 3, 556, th + 6, '#060812');
          Gfx.rect(ctx, tx0, ty0, 550, th, '#151c36');
          Gfx.rect(ctx, tx0, ty0, 4, th, hsk.color || C.gold);
          Gfx.rect(ctx, tx0, ty0 + th - 2, 550, 2, hsk.color || C.gold);
          Gfx.text(ctx, '『' + hsk.name + '』', tx0 + 14, ty0 + 8, { size: 14, color: hsk.color || C.gold });
          Gfx.text(ctx, this.isPractice() ? '练习模式 · 查克拉无限 / 无冷却' + (hsk.target === 'self' ? ' · 对自身' : '') : ((hsk.cost ? '查克拉 ' + hsk.cost : '无消耗') + (hsk.cd ? ' · 冷却 ' + hsk.cd + ' 回合' : '') + (hsk.target === 'self' ? ' · 对自身' : '')), tx0 + 536, ty0 + 9, { size: 12, color: C.muted, align: 'right', shadow: false });
          Gfx.text(ctx, lines, tx0 + 14, ty0 + 30, { size: 12, color: '#e6e0d2', shadow: false, lh: 16 });
        }
        return;
      }
      // hints when not choosing action
      if (this.cinema || this.dialogue) {
        const dots = '.'.repeat(1 + Math.floor(now / 350) % 3);
        Gfx.text(ctx, '剧情演出中' + dots, ACT_X + 20, ACT_Y + 22, { size: 18, color: C.goldLight });
        return;
      }
      if (this.state.phase === 'enemy' || this.busy) {
        const dots = '.'.repeat(1 + Math.floor(now / 350) % 3);
        Gfx.text(ctx, '敌方忍者行动中' + dots, ACT_X + 20, ACT_Y + 16, { size: 18, color: '#ff9a9a' });
        Gfx.text(ctx, '观察敌人的走位，准备下一回合的反击……', ACT_X + 20, ACT_Y + 42, { size: 12, color: C.muted, shadow: false });
        return;
      }
      if (this.mode === 'busy') {
        Gfx.text(ctx, this.busyKind === 'move' ? '移动中……' : '忍者结印中……', ACT_X + 20, ACT_Y + 22, { size: 18, color: C.goldLight });
        return;
      }
      if (this.mode === 'move' && sel) {
        Gfx.text(ctx, '选择移动目的地', ACT_X + 20, ACT_Y + 12, { size: 18, color: C.goldLight });
        let info = '点击蓝色格子移动 · 点击自身原地行动 · 右键取消';
        if (this.hover.x >= 0) {
          const t = Core.terrainAt(state, this.hover.x, this.hover.y);
          const k = Core.key(this.hover.x, this.hover.y);
          const occ = Core.getUnitAt(state, this.hover.x, this.hover.y);
          if (this.moveRange.tiles.has(k)) {
            const node = this.moveRange.tiles.get(k);
            info = `${t.name} · 移动消耗 ${node.cost}${t.def ? ` · 减伤 ${Math.round(t.def * 100)}%` : ''}${t.swamp ? ` · 回合开始受 ${t.swamp} 点毒伤` : ''}` + (occ === sel ? ' · 原地行动' : '');
          } else if (!t.passable) info = `${t.name} · 无法通行`;
          else if (occ && occ.isWall) info = `${occ.name} 阻挡了去路（生命 ${occ.hp}/${occ.maxHp}）`;
          else if (occ) info = `${occ.name} 占据了该格`;
          else info = `${t.name} · 超出移动范围`;
        }
        Gfx.text(ctx, info, ACT_X + 20, ACT_Y + 40, { size: 12, color: '#cfd6e8', shadow: false });
        return;
      }
      if (this.state.phase === 'player') {
        const remain = this.alive('ally').filter(u => !u.acted).length;
        Gfx.text(ctx, remain > 0 ? '▶ 选择一名未行动的忍者' : '全员行动完毕 —— 结束回合吧！', ACT_X + 20, ACT_Y + 12, { size: 18, color: remain > 0 ? C.goldLight : C.green });
        Gfx.text(ctx, this.isPractice() ? '练习模式：查克拉无限 / 无冷却 · 点击忍者测试忍术 · 空格结束回合' : '点击我方忍者 → 移动 → 选择忍术 · 右键取消 · 空格结束回合', ACT_X + 20, ACT_Y + 40, { size: 12, color: this.isPractice() ? '#9fe0b0' : C.muted, shadow: false });
      }
    }

    mixHex(a, b, t) {
      try {
        const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
        const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
        const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
        const bl = Math.round(lerp(pa & 255, pb & 255, t));
        return '#' + [r, g, bl].map(x => x.toString(16).padStart(2, '0')).join('');
      } catch (e) { return a; }
    }

    /* ---------- banners, cutins, toast, overlays */
    drawBanner(ctx, now) {
      if (!this.banner) return;
      const b = this.banner;
      const p = (now - b.t0) / b.dur;
      if (p >= 1) { this.banner = null; return; }
      const slideIn = clamp(p / 0.16, 0, 1), slideOut = clamp((p - 0.82) / 0.18, 0, 1);
      const ease = 1 - Math.pow(1 - slideIn, 3);
      const off = (1 - ease) * -300 + slideOut * 300;
      const yMid = 300;
      const col = b.theme === 'ally' ? C.ally : C.enemy;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 8) * (1 - slideOut * 0.7);
      // band
      const bandH = 96;
      ctx.fillStyle = 'rgba(6,8,16,0.82)';
      ctx.beginPath();
      ctx.moveTo(-40 + off, yMid - bandH / 2); ctx.lineTo(1320 + off, yMid - bandH / 2 - 16);
      ctx.lineTo(1320 + off, yMid + bandH / 2 - 16); ctx.lineTo(-40 + off, yMid + bandH / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = Gfx.hexA(col, 0.28);
      ctx.beginPath();
      ctx.moveTo(80 + off, yMid - bandH / 2 + 8); ctx.lineTo(1200 + off, yMid - bandH / 2 - 8);
      ctx.lineTo(1200 + off, yMid + bandH / 2 - 8); ctx.lineTo(80 + off, yMid + bandH / 2 - 8); ctx.closePath(); ctx.fill();
      const g = ctx.createLinearGradient(0, 0, 1280, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.2, col); g.addColorStop(0.8, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0 + off, yMid - bandH / 2 + 4, 1280, 3);
      ctx.fillStyle = g; ctx.fillRect(0 + off, yMid + bandH / 2 - 22, 1280, 3);
      // text
      Gfx.text(ctx, b.title, 640 + off, yMid - 14, { size: 48, color: '#ffffff', align: 'center', baseline: 'middle', stroke: '#0a0c16', strokeWidth: 6 });
      Gfx.text(ctx, b.sub, 640 + off, yMid + 26, { size: 16, color: col, align: 'center', baseline: 'middle' });
      ctx.restore();
    }

    drawCutin(ctx, now) {
      const cut = this.cutin;
      const info = cut.info;
      const age = now - cut.t0;
      const p = clamp(age / cut.dur, 0, 1);
      const swipeIn = clamp(age / 200, 0, 1);
      const swipeOut = clamp((age - (cut.dur - 220)) / 220, 0, 1);
      ctx.save();
      // backdrop
      ctx.fillStyle = 'rgba(4,6,14,' + (0.78 * Math.min(1, swipeIn) * (1 - swipeOut * 0.5)) + ')';
      ctx.fillRect(0, 0, 1280, 720);
      if (info.eye) {
        // eye cutin: giant sharingan zoom
        const ease = 1 - Math.pow(1 - swipeIn, 3);
        const scale = 0.55 + ease * 0.55 + p * 0.18;
        const cimg = Assets.get('cutin:cutin_mangekyo_eye') || Assets.get('cutin:cutin_mangekyo');
        const ar = 520 * scale;
        // red radial bg
        const rg = ctx.createRadialGradient(640, 330, 40, 640, 330, 560);
        rg.addColorStop(0, 'rgba(120,10,16,0.85)'); rg.addColorStop(1, 'rgba(8,2,6,0.96)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 1280, 720);
        if (cimg) {
          ctx.save();
          ctx.translate(640, 320); ctx.rotate(Math.sin(p * Math.PI) * 0.12);
          ctx.imageSmoothingEnabled = true; ctx.globalAlpha = Math.min(1, swipeIn * 1.4) * (1 - swipeOut);
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(cimg, -ar / 2, -ar / 2, ar, ar);
          ctx.restore();
        }
        Gfx.text(ctx, info.name, 640, 610, { size: 36, color: '#ffdede', align: 'center', stroke: '#2a0508', strokeWidth: 6, alpha: Math.min(1, swipeIn * 1.5) * (1 - swipeOut) });
        Gfx.text(ctx, info.user, 640, 654, { size: 16, color: info.color, align: 'center', alpha: Math.min(1, swipeIn * 1.5) * (1 - swipeOut) });
        ctx.restore();
        return;
      }
      // diagonal band
      const bandY = 360 + (1 - swipeIn) * 150 - swipeOut * 420;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-60, bandY - 150); ctx.lineTo(1340, bandY - 230); ctx.lineTo(1340, bandY + 210); ctx.lineTo(-60, bandY + 290); ctx.closePath();
      ctx.clip();
      // fill
      const bg = ctx.createLinearGradient(0, bandY - 200, 1280, bandY + 200);
      bg.addColorStop(0, info.theme); bg.addColorStop(0.55, Gfx.hexA(info.color, 0.35)); bg.addColorStop(1, info.theme);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
      // speed lines
      ctx.globalAlpha = 0.22; ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 26; i++) {
        const ly = bandY - 180 + i * 17;
        const x = ((i * 197 + 100) % 1200) - 100;
        ctx.fillRect(x + (1 - swipeIn) * 300, ly, 120 + (i % 4) * 70, 2);
      }
      ctx.globalAlpha = 1;
      // image —— 统一奥义图规格：所有 cutin 图已预处理为 720×420（见 work/build_cutin_unified_assets.py），
      // 这里以同一特写框位置 1:1 绘制（随切入/切出滑动，由上方斜带 clip 裁边），不再按 id 单独指定宽度
      const cutImgId = info.imgId || cut.id;
      const cimg = Assets.get('cutin:' + cutImgId);
      if (cimg) {
        const ix = 470 + (1 - swipeIn) * 260 - swipeOut * 200;
        const iy = bandY - 180;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cimg, Math.round(ix), Math.round(iy), 720, 420);
      }
      // left gradient for text
      const lg = ctx.createLinearGradient(0, 0, 640, 0);
      lg.addColorStop(0, 'rgba(4,6,14,0.9)'); lg.addColorStop(0.62, 'rgba(4,6,14,0.55)'); lg.addColorStop(1, 'rgba(4,6,14,0)');
      ctx.fillStyle = lg; ctx.fillRect(0, bandY - 260, 760, 540);
      // text block
      const tx = 74 + (1 - swipeIn) * -80;
      Gfx.text(ctx, info.user, tx, bandY - 28, { size: 24, color: info.color, stroke: '#060812', strokeWidth: 4 });
      const nameLines = info.name.split('·');
      if (nameLines.length > 1) {
        Gfx.text(ctx, nameLines[0] + '·', tx, bandY + 8, { size: 36, color: '#fff3d0', stroke: '#060812', strokeWidth: 6 });
        Gfx.text(ctx, nameLines.slice(1).join('·'), tx, bandY + 52, { size: 48, color: '#ffffff', stroke: '#060812', strokeWidth: 6 });
      } else {
        Gfx.text(ctx, info.name, tx, bandY + 14, { size: 48, color: '#ffffff', stroke: '#060812', strokeWidth: 6 });
      }
      ctx.restore();
      // band borders
      ctx.strokeStyle = info.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-60, bandY - 150); ctx.lineTo(1340, bandY - 230); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-60, bandY + 290); ctx.lineTo(1340, bandY + 210); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 1280, 4); ctx.fillRect(0, 716, 1280, 4);
      ctx.restore();
    }

    drawToast(ctx, now) {
      if (!this.toast) return;
      const age = now - this.toast.t0;
      if (age > this.toast.dur) { this.toast = null; return; }
      const a = age < 150 ? age / 150 : (age > this.toast.dur - 250 ? (this.toast.dur - age) / 250 : 1);
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      const tw = Gfx.measure(ctx, this.toast.text, 16) + 44;
      const x = 400 - tw / 2, y = MAP_Y + 18;
      Gfx.rect(ctx, x - 2, y - 2, tw + 4, 40, '#060812');
      Gfx.rect(ctx, x, y, tw, 36, '#1a2140');
      Gfx.rect(ctx, x, y, 4, 36, this.toast.color);
      Gfx.rect(ctx, x, y + 34, tw, 2, this.toast.color);
      Gfx.text(ctx, this.toast.text, 400, y + 19, { size: 16, color: this.toast.color, align: 'center', baseline: 'middle' });
      ctx.restore();
    }

    drawOverlay(ctx, now) {
      const age = now - this.overlayT0;
      const fade = clamp(age / 220, 0, 1);
      ctx.save();
      ctx.fillStyle = 'rgba(4,6,14,' + (0.82 * fade) + ')';
      ctx.fillRect(0, 0, 1280, 720);
      const btns = [];
      if (this.overlay === 'pause') {
        const practice = this.isPractice();
        const versus = !!this.chapter.isVersus;
        const tall = practice || versus;
        const w = 520, h = tall ? 574 : 500, x = (1280 - w) / 2, y = tall ? 73 : 100;
        Gfx.panel(ctx, x, y, w, h, { border: C.gold, fill: C.panel, cut: 10 });
        Gfx.text(ctx, '暂 停', 640, y + 28, { size: 36, color: C.gold, align: 'center' });
        Gfx.text(ctx, `${this.chapter.numeral} · ${this.chapter.name}`, 640, y + 76, { size: 16, color: C.muted, align: 'center' });
        const defs = practice ? [
          { label: '继续练习', action: 'resume', color: C.gold },
          { label: '重置木桩与站位', action: 'restart', color: C.orange },
          { label: '更换测试忍者', action: 'prepick', color: '#7fd0c8' },
          { label: '返回标题', action: 'title', color: '#8fa3c8' },
        ] : (versus ? [
          { label: '继续对战', action: 'resume', color: C.gold },
          { label: '重新开始', action: 'restart', color: C.orange },
          { label: '更换阵容', action: 'prepick', color: '#7fd0c8' },
          { label: '返回标题', action: 'title', color: '#8fa3c8' },
        ] : [
          { label: '继续战斗', action: 'resume', color: C.gold },
          { label: '重新开始本章', action: 'restart', color: C.orange },
          { label: '返回标题', action: 'title', color: '#8fa3c8' },
        ]);
        let by = y + 116;
        for (const d of defs) {
          const r = { x: 640 - 180, y: by, w: 360, h: 58 };
          Gfx.button(ctx, r, d.label, { color: d.color, hover: Gfx.hit(r, this.mouse.x, this.mouse.y), size: 24 });
          btns.push({ action: d.action, rect: r });
          by += tall ? 70 : 74;
        }
        // controls help
        const hy = tall ? y + 414 : y + 350;
        Gfx.rect(ctx, x + 40, hy, w - 80, 1, C.line);
        if (practice) {
          Gfx.text(ctx, '练习模式：查克拉无限 · 冷却清零 · 每回合恢复满状态', 640, hy + 14, { size: 12, color: '#9fe0b0', align: 'center', shadow: false });
          Gfx.text(ctx, '木桩人偶生命无限，不会行动、不会反击，也不会倒下。', 640, hy + 34, { size: 12, color: '#e8c88a', align: 'center', shadow: false });
          Gfx.text(ctx, '结束回合会直接进入下一回合（跳过敌方回合）。', 640, hy + 54, { size: 12, color: '#c8c2b0', align: 'center', shadow: false });
          Gfx.text(ctx, '操作：左键选择 / 移动 / 施术 · 右键或 ESC 取消', 640, hy + 74, { size: 12, color: '#c8c2b0', align: 'center', shadow: false });
          Gfx.text(ctx, '快捷键：1-5 忍术 · W 凝聚查克拉 · Z 撤销移动 · 空格 结束回合', 640, hy + 94, { size: 12, color: '#c8c2b0', align: 'center', shadow: false });
        } else {
          Gfx.text(ctx, '操作：左键选择 / 移动 / 施术 · 右键或 ESC 取消', 640, hy + 14, { size: 12, color: '#c8c2b0', align: 'center', shadow: false });
          Gfx.text(ctx, '快捷键：1-5 忍术 · W 凝聚查克拉 · Z 撤销移动 · 空格 结束回合', 640, hy + 34, { size: 12, color: '#c8c2b0', align: 'center', shadow: false });
          Gfx.text(ctx, '地形：森林 减伤20%（移动消耗2）· 石板 减伤10% · 水面/岩壁不可通行', 640, hy + 54, { size: 12, color: '#c8c2b0', align: 'center', shadow: false });
          Gfx.text(ctx, '被近身攻击且存活时会自动反击（60%伤害），远程攻击不会触发反击。', 640, hy + 74, { size: 12, color: '#c8c2b0', align: 'center', shadow: false });
        }
      } else if (this.overlay === 'stageClear') {
        // 分场战果结算（第二章第一场 / 第三章三场 1V1，非整章通关，继续后进入剧情演出）
        const sci = this.stageClearInfo || {};
        const w = 820, h = 470, x = (1280 - w) / 2, y = 120;
        Gfx.panel(ctx, x, y, w, h, { border: C.gold, fill: C.panel, cut: 12 });
        Gfx.text(ctx, sci.title || '第 一 场 · 胜 利', 640, y + 30, { size: 44, color: C.gold, align: 'center', stroke: '#0a0c16', strokeWidth: 6 });
        Gfx.text(ctx, sci.sub || `${this.chapter.numeral} · ${this.chapter.name} · 第一场战果`, 640, y + 84, { size: 16, color: C.muted, align: 'center' });
        Gfx.rect(ctx, x + 60, y + 112, w - 120, 1, C.line);
        const st = this.state.stats;
        const cells = [
          ['回合数', st.turns], ['击破敌人', st.kills], ['造成伤害', st.damageDealt],
          ['恢复生命', st.healed], ['MVP 忍者', st.mvp || '—'],
          ['我方存活', this.alive('ally').filter(u => !u.isClone && !u.isStoryNpc).length + ' / ' + this.state.units.filter(u => u.team === 'ally' && !u.isClone && !u.isStoryNpc).length],
        ];
        for (let i = 0; i < cells.length; i++) {
          const cx = x + 70 + (i % 3) * 235, cy = y + 132 + Math.floor(i / 3) * 74;
          Gfx.rect(ctx, cx, cy, 220, 60, '#10152a');
          Gfx.rect(ctx, cx, cy, 3, 60, C.goldDark);
          Gfx.text(ctx, cells[i][0], cx + 14, cy + 7, { size: 12, color: C.muted, shadow: false });
          Gfx.text(ctx, String(cells[i][1]), cx + 14, cy + 26, { size: 22, color: i === 4 ? C.goldLight : C.text });
        }
        const br = { x: 640 - 130, y: y + h - 84, w: 260, h: 60 };
        Gfx.button(ctx, br, '继续剧情', { color: C.gold, hover: Gfx.hit(br, this.mouse.x, this.mouse.y), size: 22, glow: true });
        btns.push({ action: 'stageContinue', rect: br });
      } else if (this.overlay === 'victory' || this.overlay === 'defeat') {
        const win = this.overlay === 'victory';
        const versus = !!this.chapter.isVersus;
        const ch3Fight = !!(this.script && this.script.id === 'ch3_prelims' && /^fight[123]$/.test(this.script.stage));
        const ch4Fight = !!(this.script && this.script.id === 'ch4_finals' && /^fight[123]$/.test(this.script.stage));
        const w = 820, h = 500, x = (1280 - w) / 2, y = 108;
        Gfx.panel(ctx, x, y, w, h, { border: win ? C.gold : C.red, fill: C.panel, cut: 12 });
        const overTitle = win ? (versus ? '对 战 胜 利' : '任 务 完 成') : (versus ? '对 战 失 败' : '任 务 失 败');
        Gfx.text(ctx, overTitle, 640, y + 26, { size: 48, color: win ? C.gold : C.red, align: 'center', stroke: '#0a0c16', strokeWidth: 6 });
        Gfx.text(ctx, `${this.chapter.numeral} · ${this.chapter.name}`, 640, y + 86, { size: 16, color: C.muted, align: 'center' });
        Gfx.rect(ctx, x + 60, y + 116, w - 120, 1, C.line);
        if (win) {
          const st = this.state.stats;
          const cells = [
            ['回合数', st.turns], ['击破敌人', st.kills], ['造成伤害', st.damageDealt], ['恢复生命', st.healed], ['MVP 忍者', st.mvp || '—'], ['我方存活', this.alive('ally').filter(u => !u.isClone && !u.isStoryNpc).length + ' / ' + this.state.units.filter(u => u.team === 'ally' && !u.isClone && !u.isStoryNpc).length],
          ];
          for (let i = 0; i < cells.length; i++) {
            const cx = x + 70 + (i % 3) * 235, cy = y + 136 + Math.floor(i / 3) * 78;
            Gfx.rect(ctx, cx, cy, 220, 64, '#10152a');
            Gfx.rect(ctx, cx, cy, 3, 64, C.goldDark);
            Gfx.text(ctx, cells[i][0], cx + 14, cy + 8, { size: 12, color: C.muted, shadow: false });
            Gfx.text(ctx, String(cells[i][1]), cx + 14, cy + 28, { size: 24, color: i === 4 ? C.goldLight : C.text });
          }
          Gfx.text(ctx, versus ? '“这就是青春的力量！”' : '“说到做到，这就是我的忍道！”', 640, y + 306, { size: 16, color: C.goldLight, align: 'center' });
          const acts = versus ? [
            { label: '再来一局', action: 'restart', color: C.orange, x: 330, w: 200 },
            { label: '更换阵容', action: 'prepick', color: '#7fd0c8', x: 550, w: 180 },
            { label: '返回标题', action: 'title', color: '#8fa3c8', x: 750, w: 200 },
          ] : [
            { label: '继续', action: 'continue', color: C.gold, x: 640 - 300, w: 200 },
            { label: '重新挑战', action: 'restart', color: C.orange, x: 640 - 80, w: 170 },
            { label: '返回标题', action: 'title', color: '#8fa3c8', x: 640 + 110, w: 170 },
          ];
          for (const d of acts) {
            const r = { x: d.x, y: y + h - 104, w: d.w, h: 64 };
            Gfx.button(ctx, r, d.label, { color: d.color, hover: Gfx.hit(r, this.mouse.x, this.mouse.y), size: 24 });
            btns.push({ action: d.action, rect: r });
          }
        } else {
          Gfx.text(ctx, '忍者的道路从不平坦。调整站位、善用地形与忍术，再一次发起挑战吧！', 640, y + 160, { size: 16, color: '#e0d8c8', align: 'center' });
          Gfx.text(ctx, '提示：靠近敌人前先查看右侧的伤害预测与反击警告。', 640, y + 196, { size: 16, color: C.muted, align: 'center' });
          const acts = versus ? [
            { label: '再来一局', action: 'restart', color: C.orange, x: 330, w: 200 },
            { label: '更换阵容', action: 'prepick', color: '#7fd0c8', x: 550, w: 180 },
            { label: '返回标题', action: 'title', color: '#8fa3c8', x: 750, w: 200 },
          ] : [
            (ch3Fight || ch4Fight)
              ? { label: '重试本场', action: 'retryCh3Fight', color: C.orange, x: 640 - 280, w: 250 }
              : { label: '重新挑战', action: 'restart', color: C.orange, x: 640 - 280, w: 250 },
            { label: '返回标题', action: 'title', color: '#8fa3c8', x: 640 + 30, w: 250 },
          ];
          for (const d of acts) {
            const r = { x: d.x, y: y + h - 124, w: d.w, h: 66 };
            Gfx.button(ctx, r, d.label, { color: d.color, hover: Gfx.hit(r, this.mouse.x, this.mouse.y), size: 24 });
            btns.push({ action: d.action, rect: r });
          }
        }
      }
      this.ui.overlayButtons = btns;
      ctx.restore();
    }

    /* ================================================================ INPUT */
    onMove(x, y) {
      this.mouse.x = x; this.mouse.y = y;
      const cell = this.cellAt(x, y);
      if (cell) this.hover = cell; else this.hover = { x: -1, y: -1 };
      this.hoverSkillId = null;
      if (this.ui.skillButtons) {
        for (const b of this.ui.skillButtons) if (Gfx.hit(b.rect, x, y)) { this.hoverSkillId = b.sid; break; }
      }
    }

    onDown(x, y, button) {
      AudioMan.unlock();
      this.mouse.x = x; this.mouse.y = y;
      if (this.dialogue) { if (button !== 2) this.advanceDialogue(false); return; }
      if (this.cinema) return;
      if (this.cutin) { this.cutin.skip = true; return; }
      if (this.overlay) { this.handleOverlayClick(x, y, button); return; }
      if (button === 2) {
        if (this.mode === 'idle' && !this.busy) { this.openPause(); return; }
        this.cancel(); return;
      }
      if (Gfx.hit(this.ui.menu, x, y)) { this.openPause(); return; }
      if (this.busy || this.mode === 'busy') return;
      if (this.ui.endTurn && !this.ui.endTurn.disabled && Gfx.hit(this.ui.endTurn, x, y)) { this.endPlayerTurn(); return; }
      if (this.ui.skillButtons) {
        for (const b of this.ui.skillButtons) if (Gfx.hit(b.rect, x, y)) {
          if (b.release) { if (!b.disabled) this.releaseHeartControl(); return; }
          if (b.skip) { if (!b.disabled) this.skipHeartCaster(); return; }
          if (b.releaseGiant) { if (!b.disabled) this.releaseGiantForm(); return; }
          if (b.skipGiant) { if (!b.disabled) this.skipGiant(); return; }
          if (b.releaseExpand) { if (!b.disabled) this.releaseShadowExpand(); return; }
          if (b.skipExpand) { if (!b.disabled) this.skipShadowExpand(); return; }
          if (b.releaseStitch) { if (!b.disabled) this.releaseShadowStitch(); return; }
          if (b.skipStitch) { if (!b.disabled) this.skipShadowStitch(); return; }
          this.clickSkill(b.sid); return;
        }
      }
      if (this.ui.wait && Gfx.hit(this.ui.wait, x, y)) { this.doWait(); return; }
      if (this.ui.undo && Gfx.hit(this.ui.undo, x, y)) { this.undoMove(); return; }
      const cell = this.cellAt(x, y);
      if (cell) this.onCellClick(cell.x, cell.y);
    }

    openPause() {
      if (this.overlay || this.state.over) return;
      this.overlay = 'pause';
      this.overlayT0 = this.now();
      AudioMan.play('synth_click');
    }

    handleOverlayClick(x, y, button) {
      const btns = this.ui.overlayButtons || [];
      for (const b of btns) {
        if (Gfx.hit(b.rect, x, y)) {
          AudioMan.play('synth_click');
          if (this.overlay === 'pause') {
            if (b.action === 'resume') this.overlay = null;
            else if (b.action === 'restart') { AudioMan.play('synth_select'); this.game.startBattle(this.chapter, { skipStory: true }); }
            else if (b.action === 'prepick') { this.overlay = null; if (this.chapter.isVersus) this.game.goVersusSelect(); else this.game.goPracticeSelect(); }
            else if (b.action === 'title') { this.game.goTitle(); }
          } else if (this.overlay === 'stageClear') {
            this.overlay = null;
            if (b.action === 'stageContinue') {
              // 第一场结算完成 → 触发接下来的咒印剧情演出
              if (this.script) this.scheduleStory();
            }
          } else if (this.overlay === 'victory') {
            this.overlay = null;
            if (b.action === 'continue') this.game.onBattleCleared(this.chapter, this.state);
            else if (b.action === 'prepick') this.game.goVersusSelect();
            else if (b.action === 'restart') this.game.startBattle(this.chapter, { skipStory: true });
            else if (b.action === 'title') this.game.goTitle();
          } else if (this.overlay === 'defeat') {
            this.overlay = null;
            if (b.action === 'prepick') this.game.goVersusSelect();
            else if (b.action === 'retryCh3Fight') {
              const n = Number(String(this.script && this.script.stage || '').slice(-1)) || 1;
              if (this.script && this.script.id === 'ch4_finals') this.restartCh4Fight(n);
              else this.restartCh3Fight(n);
            }
            else if (b.action === 'restart') this.game.startBattle(this.chapter, { skipStory: true });
            else if (b.action === 'title') this.game.goTitle();
          }
          return;
        }
      }
      if (button === 2 && this.overlay === 'pause') this.overlay = null;
    }

    onCellClick(tx, ty) {
      const state = this.state;
      if (this.cinema || this.dialogue) return;
      if (state.phase !== 'player') return;
      const u = Core.getUnitAt(state, tx, ty);
      if (this.mode === 'idle') {
        if (u && u.isStoryNpc) {
          const pst = Core.hasStatus(u, 'waterPrison');
          this.toastMsg(u.team === 'enemy' ? `${u.name} 正在维持水牢术（剧情演出）` : `${u.name} 被困在水牢中（剧情演出）`, '#8fe0ff');
          AudioMan.play('synth_debuff', 0.45);
          return;
        }
        if (u && u.team === 'ally' && this.canCommand(u)) { this.selectUnit(u); }
        else if (u && u.team === 'ally' && u.acted) {
          const pst = Core.hasStatus(u, 'waterPrison');
          if (Core.isShadowBound(u)) this.toastMsg(`${u.name} 的影子被缠住，无法自主行动`, '#9aa8b8');
          else if (Core.isStitchTarget(u)) this.toastMsg(`${u.name} 被影缝尖刺禁锢，无法行动`, '#d8d8e8');
          else if (Core.shadowExpandHolding(state, u)) this.toastMsg(`${u.name} 被影子扩张的范围禁锢，无法行动`, '#9aa8b8');
          else if (pst) this.toastMsg(pst.role === 'caster' ? `${u.name} 正在维持水牢术，无法行动` : `${u.name} 被水牢困住，无法行动！`, '#8fe0ff');
          else this.toastMsg(`${u.name} 本回合已经行动过了`, '#9fb2d8');
          AudioMan.play('synth_debuff', 0.5);
        }
        return;
      }
      if (this.mode === 'move') {
        const sel = this.selUnit();
        if (!sel) return;
        const k = Core.key(tx, ty);
        if (tx === sel.x && ty === sel.y) { this.enterAction(); AudioMan.play('synth_click'); return; }
        if (u && u.team === 'ally' && this.canCommand(u) && u !== sel && !u.isStoryNpc) { this.selectUnit(u); return; }
        if (this.moveRange.tiles.has(k)) {
          this.moveSelectedTo(tx, ty);
        } else {
          const t = Core.terrainAt(state, tx, ty);
          if (Core.isShadowCaster(sel) && Core.shadowMirrorBlocked(state, sel, tx, ty)) {
            // 影子模仿术连接中：被连接目标的镜像落点有障碍 → 鹿丸也不可朝对应位置移动
            this.toastMsg('目标处有障碍', '#ffb070');
          } else if (u) this.toastMsg(u.isWall ? `${u.name} 阻挡了去路（可攻击破坏）` : `${u.name} 占据了该格`, '#9fb2d8');
          else if (!t.passable) this.toastMsg(`${t.name} 无法通行`, '#9fb2d8');
          else this.toastMsg('超出了移动范围', '#9fb2d8');
          AudioMan.play('synth_debuff', 0.5);
        }
        return;
      }
      if (this.mode === 'target') {
        const sel = this.selUnit();
        if (!sel || !this.activeSkill) return;
        const k = Core.key(tx, ty);
        if (this.targetTiles && this.targetTiles.has(k)) {
          this.executeSkill(sel, this.activeSkill, tx, ty);
        } else {
          const res = Core.resolveSkill(this.state, sel, this.activeSkill, tx, ty);
          const msg = (res && !res.valid && res.reason) ? (res.reason + '（右键取消）') : '该位置不是合法目标（右键取消）';
          this.toastMsg(msg, '#9fb2d8');
          AudioMan.play('synth_debuff', 0.5);
        }
        return;
      }
    }

    onKey(key, code, e) {
      const k = (key || '').toLowerCase();
      if (this.dialogue) {
        if (k === ' ' || k === 'spacebar' || k === 'enter' || code === 'Space' || code === 'Enter') {
          if (e && e.preventDefault) e.preventDefault();
          this.advanceDialogue(false);
        } else if (k === 'escape') {
          this.advanceDialogue(true);
        }
        return;
      }
      if (this.cinema) return;
      if (k === 'escape') {
        if (this.cutin) { this.cutin.skip = true; return; }
        if (this.overlay === 'pause') { this.overlay = null; return; }
        if (this.overlay) return;
        if (this.mode !== 'idle') { this.cancel(); return; }
        this.openPause(); return;
      }
      if (this.overlay) return;
      if (this.busy || this.mode === 'busy' || this.state.phase !== 'player' || this.cutin) return;
      if (k === ' ' || k === 'spacebar' || code === 'Space') {
        if (e && e.preventDefault) e.preventDefault();
        if (this.mode === 'idle') this.endPlayerTurn();
        return;
      }
      if (this.mode === 'action' || this.mode === 'target') {
        const sel = this.selUnit();
        if (!sel) return;
        if (k >= '1' && k <= '9') {
          const idx = parseInt(k, 10) - 1;
          if (idx < sel.skills.length) { this.clickSkill(sel.skills[idx]); return; }
        }
        if (k === 'w' || k === 'q') { this.doWait(); return; }
        if (k === 'z' || k === 'u') { this.undoMove(); return; }
      }
    }
  }

  root.Battle = Battle;
})(window);
