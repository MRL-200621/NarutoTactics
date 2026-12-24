/* NarutoTactics - main game controller, boot, title / chapter select / story / ending scenes */
(function (root) {
  'use strict';
  const C = Gfx.C;
  const W = 1280, H = 720;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  const PRACTICE_HEROES = ['naruto', 'sasuke', 'kakashi', 'sakura', 'neji', 'lee', 'ino', 'choji', 'shikamaru', 'kiba', 'hinata', 'shino'];
  // 中忍考试篇 · 音忍三人组 / 砂隐二人组（属于反派可操作角色，练习模式中单独分页展示）
  const PRACTICE_SOUND = ['zaku', 'dosu', 'kin'];
  const PRACTICE_SAND = ['temari', 'kankuro', 'gaara', 'gaara_beast'];
  const PRACTICE_VILLAINS = ['mist_ninja', 'sound_ninja', 'haku', 'zabuza', 'kabuto', 'orochimaru', 'kisame', 'itachi', 'zaku', 'dosu', 'kin', 'temari', 'kankuro', 'gaara', 'gaara_beast'];
  const PRACTICE_OTHER_VILLAINS = PRACTICE_VILLAINS.filter(k => !PRACTICE_SOUND.includes(k) && !PRACTICE_SAND.includes(k));
  const PRACTICE_ROSTER = PRACTICE_HEROES.concat(PRACTICE_VILLAINS);
  function practiceKeysForTab(tab) {
    if (tab === 'sound') return PRACTICE_SOUND;
    if (tab === 'sand') return PRACTICE_SAND;
    if (tab === 'villains') return PRACTICE_OTHER_VILLAINS;
    return PRACTICE_HEROES;
  }
  // 练习场布阵：按人数给出互不重叠、尽量不互相遮挡的出生格
  // 1-4 人沿用原阵型；5 人以上按 x=3 / x=2 / x=1 三列错位排开（同列行距 2 格）
  function practiceSlots(n) {
    const base = { 1: [4], 2: [3, 5], 3: [2, 4, 6], 4: [2, 3, 5, 6] };
    if (n <= 4) return base[n].map(y => ({ x: 3, y }));
    const all = [];
    [4, 2, 6, 0, 8].forEach(y => all.push({ x: 3, y }));
    [3, 5, 1, 7].forEach(y => all.push({ x: 2, y }));
    [4, 2, 6, 0, 8].forEach(y => all.push({ x: 1, y }));
    [3, 5, 1, 7].forEach(y => all.push({ x: 4, y }));
    [4, 2, 6, 0, 8].forEach(y => all.push({ x: 0, y }));
    return all.slice(0, n);
  }
  const PRACTICE_MAP = [
    'G G G G G G G G G G G G',
    'G G G G G G G G G G G G',
    'G G G G S S S S S G G G',
    'G G G G S S S S S G G G',
    'G G G G S S S S S G G G',
    'G G G G S S S S S G G G',
    'G G G G S S S S S G G G',
    'G G G G G G G G G G G G',
    'G G G G G G G G G G G G',
  ];

  const Game = {
    canvas: null, ctx: null,
    scene: 'boot',
    sceneButtons: [],
    mouse: { x: -1, y: -1 },
    t0: performance.now(),
    loadProgress: 0,
    loadDone: false,
    fontsReady: false,
    started: false,
    battle: null,
    story: null,
    titleOverlay: null,
    helpScroll: 0, helpMaxScroll: 0, helpTrack: null, helpDrag: null,
    selectHover: -1,
    practiceSel: ['naruto', 'sasuke', 'kakashi', 'sakura'],
    practiceTab: 'heroes',
    versusSel: { ally: [], enemy: [] },
    versusSide: 'ally',
    versusMsg: '',
    versusMsgT: 0,
    save: { unlocked: 1, cleared: [], bgm: true, sfx: true, sasukeSkin: 'default', easyStory: false, version: 2 },
    persistTimer: null,

    /* ------------------------------------------------ storage */
    loadSave: function () {
      try {
        const raw = localStorage.getItem('naruto_tactics_save_v1');
        if (raw) {
          const s = JSON.parse(raw);
          if (s && typeof s === 'object') {
            this.save.unlocked = Math.max(1, Math.min(CHAPTERS.length, parseInt(s.unlocked) || 1));
            this.save.cleared = Array.isArray(s.cleared) ? s.cleared.filter(x => typeof x === 'number') : [];
            this.save.bgm = s.bgm !== false;
            this.save.sfx = s.sfx !== false;
            // 存档版本迁移（v2 · 木叶崩溃分前/后篇）：
            // 旧版 id5 = 屋顶决战（现改为 id6「木叶崩溃 · 后篇」）；新版 id5 = 「木叶崩溃 · 前篇」（森林追击）
            const ver = parseInt(s.version, 10) || 0;
            let migrated = false;
            if (ver < 2) {
              if (this.save.cleared.includes(5)) {
                this.save.cleared = this.save.cleared.map(x => (x === 5 ? 6 : x));
                this.save.unlocked = Math.max(this.save.unlocked, Math.min(CHAPTERS.length, 6));
              }
              this.save.version = 2;
              migrated = true;
            }
            // 已通关第四章（cleared 含 4）的玩家直接解锁第五章「木叶崩溃 · 前篇」
            if (this.save.cleared.includes(4)) this.save.unlocked = Math.max(this.save.unlocked, Math.min(CHAPTERS.length, 5));
            // 黑装束皮肤：通关第四章（cleared 含 4）后解锁；旧存档/未解锁时强制回到原色
            this.save.sasukeSkin = (s.sasukeSkin === 'black' && this.save.cleared.includes(4)) ? 'black' : 'default';
            this.save.easyStory = s.easyStory === true;
            if (migrated) this.persist();
          }
        }
      } catch (e) {}
      AudioMan.bgmOn = this.save.bgm;
      AudioMan.sfxOn = this.save.sfx;
    },
    persist: function () {
      try { localStorage.setItem('naruto_tactics_save_v1', JSON.stringify(this.save)); } catch (e) {}
    },

    /* ------------------------------------------------ init & loop */
    init: function () {
      this.canvas = document.getElementById('game');
      this.ctx = this.canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.loadSave();
      this.bindEvents();
      const self = this;
      const fontTimeout = new Promise(res => setTimeout(res, 2200));
      const fontLoad = (document.fonts && document.fonts.load) ? document.fonts.load('16px Zpix').then(() => { self.fontsReady = true; }).catch(() => {}) : Promise.resolve();
      Promise.race([fontLoad, fontTimeout]).then(() => {
        Assets.load((loaded, total) => { self.loadProgress = loaded / total; }).then(() => {
          self.loadDone = true;
          self.scene = 'title';
          self.sceneButtons = [];
          AudioMan.playBgm('bgm_menu');
          self.loop(performance.now());
        });
      });
    },

    loop: function (now) {
      const ctx = this.ctx;
      this.now = now;
      const t = now / 1000;
      try {
        if (!this.loadDone) {
          this.drawBoot(ctx, now, t);
        } else if (this.scene === 'title') {
          this.drawTitle(ctx, now, t);
        } else if (this.scene === 'select') {
          this.drawSelect(ctx, now, t);
        } else if (this.scene === 'practice') {
          this.drawPracticeSelect(ctx, now, t);
        } else if (this.scene === 'versus') {
          this.drawVersusSelect(ctx, now, t);
        } else if (this.scene === 'story') {
          this.drawStory(ctx, now, t);
        } else if (this.scene === 'exam') {
          // 中忍考试第一场「笔试」由 DOM overlay（Exam）覆盖渲染，这里只铺底色
          ctx.fillStyle = '#05060b'; ctx.fillRect(0, 0, W, H);
        } else if (this.scene === 'battle' && this.battle) {
          this.battle.render(ctx);
        } else if (this.scene === 'ending') {
          this.drawEnding(ctx, now, t);
        }
      } catch (e) {
        // Basic error display so a rendering bug doesn't freeze silently
        ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, W, H);
        Gfx.text(ctx, '发生错误：' + (e && e.message), 40, 40, { size: 24, color: '#ff8888' });
        Gfx.text(ctx, String(e && e.stack || '').split('\n').slice(0, 6), 40, 90, { size: 12, color: '#ffbbbb' });
        if (!this._errLogged) { console.error(e); this._errLogged = true; }
        this._lastError = e && (e.stack || e.message || String(e));
      }
      requestAnimationFrame(this.loop.bind(this));
    },

    bindEvents: function () {
      const cv = this.canvas;
      const toLogical = (ev) => {
        const r = cv.getBoundingClientRect();
        return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
      };
      window.addEventListener('mousemove', (ev) => {
        const p = toLogical(ev);
        this.mouse.x = p.x; this.mouse.y = p.y;
        // 操作说明页：拖动滚动条
        if (this.helpDrag && this.titleOverlay === 'help' && this.helpTrack) {
          const t = this.helpTrack;
          const k = (this.helpMaxScroll || 0) / Math.max(1, t.h - t.thumbH);
          this.helpScroll = clamp(this.helpDrag.s0 + (p.y - this.helpDrag.y0) * k, 0, this.helpMaxScroll || 0);
          cv.style.cursor = 'grabbing';
          return;
        }
        if (this.scene === 'battle' && this.battle) this.battle.onMove(p.x, p.y);
        // cursor
        let pointer = false;
        if (this.scene !== 'battle') {
          for (const b of this.sceneButtons) if (!b.disabled && Gfx.hit(b.rect, p.x, p.y)) { pointer = true; break; }
        }
        cv.style.cursor = pointer ? 'pointer' : 'default';
      });
      window.addEventListener('mousedown', (ev) => {
        if (ev.button === 2) ev.preventDefault();
        AudioMan.unlock();
        const p = toLogical(ev);
        this.onDown(p.x, p.y, ev.button);
      });
      window.addEventListener('mouseup', () => { this.helpDrag = null; });
      window.addEventListener('wheel', (ev) => {
        if (this.titleOverlay === 'help') {
          ev.preventDefault();
          const d = ev.deltaMode === 1 ? ev.deltaY * 40 : ev.deltaY;
          this.helpScroll = clamp((this.helpScroll || 0) + d, 0, this.helpMaxScroll || 0);
        }
      }, { passive: false });
      window.addEventListener('contextmenu', (ev) => ev.preventDefault());
      window.addEventListener('keydown', (ev) => {
        AudioMan.unlock();
        if (this.scene === 'exam') return;
        // 操作说明页：方向键 / 翻页键滚动
        if (this.titleOverlay === 'help') {
          const step = { ArrowDown: 60, ArrowUp: -60, PageDown: 360, PageUp: -360, Home: -1e9, End: 1e9 }[ev.key];
          if (step != null) {
            ev.preventDefault();
            this.helpScroll = clamp((this.helpScroll || 0) + step, 0, this.helpMaxScroll || 0);
            return;
          }
        }
        if (this.scene === 'battle' && this.battle) { this.battle.onKey(ev.key, ev.code, ev); return; }
        if (this.scene === 'story') {
          if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); this.storyAdvance(); }
          else if (ev.key === 'Escape') { this.storySkip(); }
          return;
        }
        if (this.scene === 'practice') {
          if (ev.key === 'Escape') { this.goTitle(); return; }
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.startPractice(); return; }
          if (ev.key === 'Tab') {
            ev.preventDefault();
            const order = ['heroes', 'villains', 'sound', 'sand'];
            this.practiceTab = order[(order.indexOf(this.practiceTab) + 1) % order.length];
            AudioMan.play('synth_click');
            return;
          }
          if (ev.key >= '1' && ev.key <= '9') {
            const keys = practiceKeysForTab(this.practiceTab);
            const key = keys[parseInt(ev.key, 10) - 1];
            if (key) { AudioMan.play('synth_click'); this.togglePracticeHero(key); }
            return;
          }
          return;
        }
        if (this.scene === 'versus') {
          if (ev.key === 'Escape') { this.goTitle(); return; }
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.startVersus(); return; }
          if (ev.key === 'Tab') {
            ev.preventDefault();
            this.versusSide = this.versusSide === 'ally' ? 'enemy' : 'ally';
            AudioMan.play('synth_click');
            return;
          }
          return;
        }
        if (ev.key === 'Escape') {
          if (this.titleOverlay) { this.titleOverlay = null; return; }
          if (this.scene === 'select') { this.goTitle(); return; }
        }
      });
    },

    onDown: function (x, y, button) {
      if (this.scene === 'exam') return;
      if (this.scene === 'battle' && this.battle) { this.battle.onDown(x, y, button); return; }
      if (button === 2) {
        if (this.titleOverlay) { this.titleOverlay = null; return; }
        if (this.scene === 'select' || this.scene === 'practice' || this.scene === 'versus') { this.goTitle(); return; }
        return;
      }
      // 操作说明页：滚动条（点击轨道跳转 + 拖动滑块）
      if (this.titleOverlay === 'help' && button === 0 && this.helpTrack) {
        const t = this.helpTrack;
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
          const inThumb = y >= t.thumbY && y <= t.thumbY + t.thumbH;
          if (!inThumb) {
            const k = clamp((y - t.y - t.thumbH / 2) / Math.max(1, t.h - t.thumbH), 0, 1);
            this.helpScroll = k * (this.helpMaxScroll || 0);
          }
          this.helpDrag = { y0: y, s0: this.helpScroll };
          return;
        }
      }
      // scene buttons first
      for (const b of this.sceneButtons) {
        if (!b.disabled && Gfx.hit(b.rect, x, y)) {
          AudioMan.play('synth_click');
          this.handleAction(b);
          return;
        }
      }
      if (this.scene === 'story') this.storyAdvance();
    },

    handleAction: function (b) {
      switch (b.action) {
        case 'newgame':
          if (this.save.cleared.length > 0) { this.titleOverlay = 'confirmNew'; return; }
          this.startNewGame(); return;
        case 'confirmNew':
          this.titleOverlay = null; this.startNewGame(); return;
        case 'closeOverlay':
          this.titleOverlay = null; return;
        case 'select':
          this.goSelect(); return;
        case 'practice':
          this.goPracticeSelect(); return;
        case 'versus':
          this.goVersusSelect(); return;
        case 'versusTab':
          this.versusSide = (b.side === 'enemy') ? 'enemy' : 'ally'; return;
        case 'versusToggle':
          this.toggleVersusPick(b.key); return;
        case 'versusRemove':
          this.removeVersusPick(b.side, b.key); return;
        case 'versusClear':
          this.versusSel[(b.side === 'enemy') ? 'enemy' : 'ally'] = []; return;
        case 'versusStart':
          this.startVersus(); return;
        case 'versusBack':
          this.goTitle(); return;
        case 'skinSasuke':
          this.cycleSasukeSkin(); return;
        case 'toggleEasyStory':
          this.save.easyStory = !this.save.easyStory;
          AudioMan.play(this.save.easyStory ? 'synth_select' : 'synth_cancel', 0.65);
          this.persist();
          return;
        case 'practiceToggle':
          this.togglePracticeHero(b.key); return;
        case 'practiceTab':
          this.practiceTab = (b.tab === 'villains' || b.tab === 'sound' || b.tab === 'sand') ? b.tab : 'heroes'; return;
        case 'practiceAll': {
          const keys = practiceKeysForTab(this.practiceTab);
          for (const k of keys) if (!this.practiceSel.includes(k)) this.practiceSel.push(k);
          return;
        }
        case 'practiceNone':
          this.practiceSel = []; return;
        case 'practiceStart':
          this.startPractice(); return;
        case 'practiceBack':
          this.goTitle(); return;
        case 'help':
          this.titleOverlay = 'help'; this.helpScroll = 0; this.helpDrag = null; return;
        case 'toggleAudio': {
          const on = !(AudioMan.bgmOn && AudioMan.sfxOn);
          AudioMan.toggleBgm(on); AudioMan.toggleSfx(on);
          this.save.bgm = on; this.save.sfx = on; this.persist();
          return;
        }
        case 'backTitle':
          this.goTitle(); return;
        case 'chapter':
          this.startChapter(CHAPTERS.find(c => c.id === b.id), { withStory: true });
          return;
        case 'storySkip':
          this.storySkip(); return;
        case 'endingTitle':
          this.goTitle(); return;
        case 'endingAgain':
          this.startChapter(CHAPTERS[CHAPTERS.length - 1], { withStory: true });
          return;
      }
    },

    /* ------------------------------------------------ transitions */
    /* ---------------- 佐助皮肤「黑装束」 ---------------- */
    sasukeSkinUnlocked: function () { return this.save.cleared.includes(4); },
    sasukeSkinId: function () { return (this.save.sasukeSkin === 'black' && this.sasukeSkinUnlocked()) ? 'black' : 'default'; },
    sasukeSkinName: function () {
      const t = UNIT_SKINS.sasuke && UNIT_SKINS.sasuke[this.sasukeSkinId()];
      return t ? t.name : '原色装束';
    },
    cycleSasukeSkin: function () {
      if (!this.sasukeSkinUnlocked()) {
        // 未通关第四章：黑装束皮肤锁定
        AudioMan.play('synth_debuff', 0.55);
        this.skinMsg = '黑装束皮肤未解锁：通关第四章「正式赛」后开放';
        this.skinMsgT = performance.now();
        return;
      }
      this.save.sasukeSkin = this.sasukeSkinId() === 'black' ? 'default' : 'black';
      this.persist();
      AudioMan.play('synth_click');
    },
    drawSkinToggle: function (ctx, r) {
      const unlocked = this.sasukeSkinUnlocked();
      const id = this.sasukeSkinId();
      const def = UNIT_SKINS.sasuke && UNIT_SKINS.sasuke[id];
      const hov = Gfx.hit(r, this.mouse.x, this.mouse.y);
      const label = unlocked ? `佐助皮肤：${(def && (def.short || def.name)) || '原色'}` : '佐助皮肤：原色（黑装束未解锁）';
      const sub = unlocked ? (id === 'black' ? '黑装束 · 点击切换原色装束' : '原色装束 · 点击切换黑装束') : '通关第四章「正式赛」后解锁黑装束';
      Gfx.button(ctx, r, label, { color: id === 'black' ? '#c8a4ff' : (unlocked ? '#9fb2d8' : '#7a86a8'), hover: hov, size: 15, sub });
      if (this.skinMsg && performance.now() - this.skinMsgT < 2400) {
        Gfx.text(ctx, this.skinMsg, r.x + r.w / 2, r.y + r.h + 10, { size: 11, color: '#ffb070', align: 'center', shadow: false });
      }
      this.sceneButtons.push({ rect: r, action: 'skinSasuke' });
    },

    drawEasyToggle: function (ctx, r) {
      const on = !!this.save.easyStory;
      const hov = Gfx.hit(r, this.mouse.x, this.mouse.y);
      const label = '轻松剧情：' + (on ? '开' : '关');
      const sub = on ? '我方生命/攻击 +15% · 点击关闭' : '剧情战可选增益：我方生命/攻击 +15%';
      Gfx.button(ctx, r, label, { color: on ? '#8fe0a8' : '#9fb2d8', hover: hov, size: 15, sub });
      this.sceneButtons.push({ rect: r, action: 'toggleEasyStory' });
    },

    goTitle: function () {
      if (root.Exam && root.Exam.isOpen && root.Exam.isOpen()) root.Exam.close();
      this.scene = 'title'; this.sceneButtons = []; this.titleOverlay = null;
      this.battle = null; this.story = null;
      AudioMan.playBgm('bgm_menu');
    },
    goSelect: function () {
      this.scene = 'select'; this.sceneButtons = [];
      AudioMan.playBgm('bgm_menu');
    },
    goPracticeSelect: function () {
      this.scene = 'practice'; this.sceneButtons = []; this.titleOverlay = null;
      this.battle = null; this.story = null;
      AudioMan.playBgm('bgm_menu');
    },
    togglePracticeHero: function (key) {
      const i = this.practiceSel.indexOf(key);
      if (i >= 0) this.practiceSel.splice(i, 1);
      else this.practiceSel.push(key);
    },
    buildPracticeChapter: function (keys) {
      const slots = practiceSlots(keys.length);
      const heroes = keys.map((key, i) => ({ key, x: slots[i].x, y: slots[i].y }));
      return {
        id: 90, numeral: '练习', name: '练习场', subtitle: '训练场 · 自由测试', difficulty: 0, isPractice: true,
        desc: '在练习场自由测试忍者与忍术，木桩人偶生命无限。',
        objective: '自由测试忍术与状态，木桩人偶生命无限',
        map: PRACTICE_MAP,
        heroes,
        enemies: [{ key: 'training_dummy', x: 6, y: 4 }],
        heroBonus: {}, bgm: 'bgm_battle', theme: 'training', intro: null, outro: null,
        props: [{ type: 'banner', x: 4, y: 1 }, { type: 'banner', x: 8, y: 1 }, { type: 'lantern', x: 2, y: 6 }, { type: 'lantern', x: 10, y: 2 }],
      };
    },
    startPractice: function () {
      const keys = PRACTICE_ROSTER.filter(k => this.practiceSel.includes(k));
      if (!keys.length) { AudioMan.play('synth_debuff', 0.6); return; }
      this.startBattle(this.buildPracticeChapter(keys), { skipStory: true });
    },
    /* ------------------------------------------------ versus mode (3V3 vs AI) */
    goVersusSelect: function () {
      this.scene = 'versus'; this.sceneButtons = []; this.titleOverlay = null;
      this.battle = null; this.story = null;
      this.versusSel = { ally: [], enemy: [] };
      this.versusSide = 'ally';
      this.versusMsg = ''; this.versusMsgT = 0;
      AudioMan.playBgm('bgm_menu');
    },
    toggleVersusPick: function (key) {
      const side = this.versusSide;
      const arr = this.versusSel[side];
      const i = arr.indexOf(key);
      if (i >= 0) { arr.splice(i, 1); AudioMan.play('synth_cancel', 0.5); return; }
      if (arr.length >= 3) {
        this.versusMsg = (side === 'ally' ? '我方' : '敌方') + '已选满 3 名角色，点击已选角色可移除';
        this.versusMsgT = performance.now();
        AudioMan.play('synth_debuff', 0.6);
        return;
      }
      arr.push(key);
      this.versusMsg = '';
      AudioMan.play('synth_click');
    },
    removeVersusPick: function (side, key) {
      const s = (side === 'enemy') ? 'enemy' : 'ally';
      const arr = this.versusSel[s];
      const i = arr.indexOf(key);
      if (i >= 0) { arr.splice(i, 1); AudioMan.play('synth_cancel', 0.5); }
    },
    versusReady: function () {
      const a = this.versusSel.ally.length, e = this.versusSel.enemy.length;
      return a >= 1 && a <= 3 && e >= 1 && e <= 3;
    },
    buildVersusChapter: function () {
      const allyPos = [{ x: 1, y: 2 }, { x: 1, y: 4 }, { x: 1, y: 6 }];
      const enemyPos = [{ x: 10, y: 1 }, { x: 10, y: 4 }, { x: 10, y: 7 }];
      const nAlly = this.versusSel.ally.length, nEnemy = this.versusSel.enemy.length;
      return {
        id: 95, numeral: 'VS', name: '对战模式', subtitle: `${nAlly}V${nEnemy} · 忍界对决`, difficulty: 2, isVersus: true,
        desc: '玩家自选 1~3 名角色与电脑操控的 1~3 名敌人进行对战（每方至少 1 人）。',
        objective: `击败敌方 ${nEnemy} 名角色`, map: PRACTICE_MAP,
        heroes: this.versusSel.ally.map((key, i) => ({ key, x: allyPos[i].x, y: allyPos[i].y })),
        enemies: this.versusSel.enemy.map((key, i) => ({ key, x: enemyPos[i].x, y: enemyPos[i].y })),
        heroBonus: {}, bgm: 'bgm_battle', theme: 'training', intro: null, outro: null,
        props: [{ type: 'banner', x: 4, y: 1 }, { type: 'banner', x: 8, y: 1 }, { type: 'lantern', x: 2, y: 6 }, { type: 'lantern', x: 10, y: 2 }],
      };
    },
    startVersus: function () {
      if (!this.versusReady()) {
        this.versusMsg = '每方至少选择 1 名角色、最多 3 名（当前 我方 ' + this.versusSel.ally.length + ' 人 · 敌方 ' + this.versusSel.enemy.length + ' 人）';
        this.versusMsgT = performance.now();
        AudioMan.play('synth_debuff', 0.6);
        return;
      }
      this.startBattle(this.buildVersusChapter(), { skipStory: true });
    },
    startNewGame: function () {
      this.save.unlocked = 1; this.save.cleared = []; this.persist();
      const ch = CHAPTERS[0];
      this.playStory(DIALOGUES.intro, {
        bg: 'title', label: '序章 · 第七班',
        onDone: () => {
          const pre = ch && DIALOGUES[ch.intro];
          if (pre && pre.length) {
            this.playStory(pre, { bg: 'story', label: `${ch.numeral} · ${ch.name}`, onDone: () => this.startBattle(ch) });
          } else this.startBattle(ch);
        },
      });
    },
    startChapter: function (chapter, opts) {
      opts = opts || {};
      if (!chapter) return;
      const begin = () => {
        if (opts.withStory) {
          this.playStory(DIALOGUES[chapter.intro], {
            bg: chapter.preBg || 'story', label: `${chapter.numeral} · ${chapter.name}`,
            onDone: () => this.startBattle(chapter),
          });
        } else this.startBattle(chapter);
      };
      // 第二章开头：先播放原著名场面「第一场 笔试」的引入剧情（scene_written_exam），
      // 再进入「中忍考试·第一场 笔试」特殊关卡（DOM overlay；无新增角色素材，内置引导阶段不计时）
      // opts.skipExam 供自动化/调试跳过；opts.skipExamIntro 可只跳过引入剧情；合格后继续第二章开场剧情 → 死亡森林战斗
      if (chapter.id === 2 && !opts.skipExam && root.Exam) {
        const openExam = () => {
          this.scene = 'exam'; this.sceneButtons = []; this.titleOverlay = null;
          this.story = null; this.battle = null;
          AudioMan.playBgm('bgm_menu');
          root.Exam.open({
            onPass: () => { begin(); },
            onExit: () => { this.goTitle(); },
          });
        };
        const intro = DIALOGUES.exam_pre;
        if (!opts.skipExamIntro && intro && intro.length) {
          this.playStory(intro, {
            bg: 'scene_written_exam',
            label: '第二章 · 死亡森林 · 第一场 笔试',
            onDone: openExam,
          });
        } else openExam();
        return;
      }
      begin();
    },
    startBattle: function (chapter, opts) {
      this.scene = 'battle'; this.sceneButtons = []; this.story = null;
      // 通关第二章的永久奖励：鸣人「影分身之术」→「多重影分身之术」（一次召唤 2 个）。
      // 剧情第三章及之后（storyTier>=3）无条件获得；练习/对战等无 storyTier 的场次按存档生效。
      // 用章节副本注入，避免改动 data.js 的章节定义。
      // 通关第三章的永久奖励（2026-12-22）：佐助「体术连段」→「狮子连弹」（新四段演出）。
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
      // 佐助皮肤（只换动作贴图，技能/数值不变）：全局装备，剧情/练习/对战/重玩旧章均生效
      const sk = this.sasukeSkinId();
      if (sk !== 'default') {
        battleChapter = Object.assign({}, battleChapter, { skins: Object.assign({}, battleChapter.skins, { sasuke: sk }) });
      }
      this.battle = new Battle(this, battleChapter, opts || {});
    },
    onBattleCleared: function (chapter, state) {
      if (!this.save.cleared.includes(chapter.id)) this.save.cleared.push(chapter.id);
      const idx = CHAPTERS.findIndex(c => c.id === chapter.id);
      this.save.unlocked = Math.max(this.save.unlocked, Math.min(CHAPTERS.length, idx + 2));
      this.persist();
      const next = (idx >= 0) ? CHAPTERS[idx + 1] : null;
      const after = () => {
        if (next) this.startChapter(next, { withStory: true });
        else this.goEnding();
      };
      const outro = DIALOGUES[chapter.outro];
      if (outro && outro.length) {
        this.playStory(outro, { bg: chapter.postBg || 'story', label: `${chapter.numeral} · ${chapter.name} · 终`, onDone: after });
      } else after();
    },
    goEnding: function () {
      this.scene = 'ending'; this.sceneButtons = []; this.battle = null; this.story = null;
      AudioMan.playBgm('bgm_menu');
    },

    /* ------------------------------------------------ story scene */
    playStory: function (lines, opts) {
      this.scene = 'story'; this.sceneButtons = [];
      this.battle = null;
      AudioMan.playBgm('bgm_menu');
      this.story = { lines: lines || [], idx: 0, lineT0: performance.now(), label: opts.label || '', bg: opts.bg || 'story', onDone: opts.onDone || function () {}, cps: 42 };
    },
    lineChars: function (line) {
      if (!line || line.who === 'narrator') return (line ? line.text : '').length;
      return line.text.length;
    },
    storyAdvance: function () {
      const st = this.story;
      if (!st) return;
      const line = st.lines[st.idx];
      if (!line) { this.finishStory(); return; }
      const visible = Math.floor((performance.now() - st.lineT0) / 1000 * st.cps);
      if (visible < line.text.length) {
        st.lineT0 = performance.now() - 999999; // reveal all
        AudioMan.play('synth_click', 0.6);
        return;
      }
      AudioMan.play('synth_click', 0.8);
      st.idx++;
      st.lineT0 = performance.now();
      if (st.idx >= st.lines.length) this.finishStory();
    },
    finishStory: function () {
      const st = this.story;
      if (!st) return;
      this.story = null;
      const cb = st.onDone;
      if (cb) cb();
    },
    storySkip: function () {
      AudioMan.play('synth_cancel');
      this.finishStory();
    },

    /* ================================================================ RENDER: BOOT */
    drawBoot: function (ctx, now, t) {
      ctx.fillStyle = '#070a14'; ctx.fillRect(0, 0, W, H);
      // subtle pattern
      ctx.fillStyle = '#0c1022';
      for (let y = 0; y < H; y += 16) for (let x = (y / 16 % 2) * 16; x < W; x += 32) ctx.fillRect(x, y, 2, 2);
      Gfx.text(ctx, '火影忍者', 640, 220, { size: 72, color: C.gold, align: 'center', stroke: '#1a0c04', strokeWidth: 8 });
      Gfx.text(ctx, '忍 界 战 棋', 640, 306, { size: 36, color: '#fff2d6', align: 'center', stroke: '#1a0c04', strokeWidth: 5 });
      Gfx.text(ctx, 'NARUTO TACTICS · 16-BIT SRPG', 640, 364, { size: 12, color: C.gold, align: 'center' });
      const bw = 520, bx = 640 - bw / 2, by = 450;
      Gfx.rect(ctx, bx - 3, by - 3, bw + 6, 26, '#05070e');
      Gfx.rect(ctx, bx, by, bw, 20, '#141a30');
      Gfx.rect(ctx, bx, by, Math.round(bw * this.loadProgress), 20, C.gold);
      Gfx.rect(ctx, bx, by, Math.round(bw * this.loadProgress), 5, 'rgba(255,255,255,0.35)');
      Gfx.text(ctx, `正在召集忍者…… ${Math.round(this.loadProgress * 100)}%`, 640, by + 38, { size: 16, color: C.muted, align: 'center' });
      Gfx.text(ctx, TIPS[Math.floor(now / 3000) % TIPS.length], 640, 560, { size: 16, color: '#b9b3a4', align: 'center' });
    },

    /* ================================================================ RENDER: TITLE */
    drawLogo: function (ctx, x, y, now) {
      ctx.save();
      // main title with gradient fill
      const size = 96;
      ctx.font = Gfx.font(size);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const title = '火影忍者';
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillText(title, x + 8, y + 8);
      // stroke
      ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = '#2a0e06';
      ctx.strokeText(title, x, y);
      ctx.lineWidth = 5; ctx.strokeStyle = '#7a2a10';
      ctx.strokeText(title, x, y);
      // gradient fill
      const g = ctx.createLinearGradient(0, y, 0, y + size);
      g.addColorStop(0, '#fff3c4'); g.addColorStop(0.45, '#ffc24a'); g.addColorStop(0.75, '#ff8f2a'); g.addColorStop(1, '#e25a18');
      ctx.fillStyle = g; ctx.fillText(title, x, y);
      // shine line
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + 12, y + 22, 360, 4);
      // red seal
      const tw = ctx.measureText(title).width;
      const sx = x + tw + 10, sy = y + 10, ss = 82;
      ctx.translate(sx + ss / 2, sy + ss / 2); ctx.rotate(0.06);
      Gfx.rect(ctx, -ss / 2 - 4, -ss / 2 - 4, ss + 8, ss + 8, '#2a0906');
      Gfx.rect(ctx, -ss / 2, -ss / 2, ss, ss, '#c22f26');
      Gfx.rect(ctx, -ss / 2 + 4, -ss / 2 + 4, ss - 8, ss - 8, '#a8221c');
      Gfx.brackets(ctx, -ss / 2 + 6, -ss / 2 + 6, ss - 12, ss - 12, '#ffd9a8', 9, 2);
      ctx.font = Gfx.font(24); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff0d0';
      ctx.fillText('木', 0, -16); ctx.fillText('叶', 0, 16);
      ctx.restore();
      // subtitle
      Gfx.text(ctx, '忍 界 战 棋', x + 8, y + 112, { size: 48, color: '#fff2d6', stroke: '#1a0c04', strokeWidth: 6 });
      ctx.save();
      Gfx.rect(ctx, x + 8, y + 172, 380, 2, C.goldDark);
      Gfx.rect(ctx, x + 8, y + 171, 120 + Math.sin(now / 600) * 20, 3, C.gold);
      ctx.restore();
      Gfx.text(ctx, 'NARUTO TACTICS  ·  16-BIT TURN-BASED SRPG', x + 10, y + 184, { size: 12, color: '#ffd98a' });
      Gfx.text(ctx, '羁绊与宿命，在像素的忍界中重燃', x + 10, y + 208, { size: 16, color: '#d8cfb8' });
    },

    drawTitle: function (ctx, now, t) {
      this.sceneButtons = [];
      const img = Assets.get('bg_title');
      if (img) ctx.drawImage(img, 0, 0, W, H);
      // left & bottom gradients for legibility
      let g = ctx.createLinearGradient(0, 0, 780, 0);
      g.addColorStop(0, 'rgba(6,8,20,0.90)'); g.addColorStop(0.55, 'rgba(6,8,20,0.55)'); g.addColorStop(1, 'rgba(6,8,20,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 800, H);
      g = ctx.createLinearGradient(0, 520, 0, H);
      g.addColorStop(0, 'rgba(4,6,14,0)'); g.addColorStop(1, 'rgba(4,6,14,0.88)');
      ctx.fillStyle = g; ctx.fillRect(0, 520, W, 200);
      // drifting leaves
      Gfx.leaves(ctx, t, 0, 0, W, H, ['#ff9a4c', '#ffcf6a', '#c9503a', '#ffb347', '#ffe0a0'], 26, { seed: 5, alpha: 0.75, speed: 0.75 });
      // logo
      this.drawLogo(ctx, 82, 92, now);
      // heroes face-off on the right
      const nx = 978, sx = 1162, by = 656;
      ctx.save();
      // glow discs
      let rg = ctx.createRadialGradient(nx, by - 60, 10, nx, by - 60, 110);
      rg.addColorStop(0, 'rgba(255,150,60,0.30)'); rg.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = rg; ctx.fillRect(nx - 120, by - 180, 240, 220);
      rg = ctx.createRadialGradient(sx, by - 60, 10, sx, by - 60, 110);
      rg.addColorStop(0, 'rgba(90,130,255,0.32)'); rg.addColorStop(1, 'rgba(90,130,255,0)');
      ctx.fillStyle = rg; ctx.fillRect(sx - 120, by - 180, 240, 220);
      ctx.restore();
      // shadow ellipses
      for (const px of [nx, sx]) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(px, by - 2, 48, 12, 0, 0, Math.PI * 2); ctx.fill();
      }
      // 待机素材自带呼吸起伏帧，不再额外叠加整体上下摆动
      const nm = ASSET_META['naruto_idle'], sm = ASSET_META['sasuke_idle'];
      Gfx.drawFrameBox(ctx, Assets.get('unit:naruto_idle'), nm, t * nm.fps, nx - nm.w * 2.55 / 2, by - nm.h * 2.55 - 4, nm.w * 2.55, nm.h * 2.55);
      const sw = sm.w * 2.6, sh = sm.h * 2.6;
      Gfx.drawFrameBox(ctx, Assets.get('unit:sasuke_idle'), sm, t * sm.fps, sx + sw / 2, by - sh - 4, sw, sh, { flip: true });
      // VS mark
      Gfx.text(ctx, 'VS', (nx + sx) / 2, by - 18, { size: 24, color: '#ffd166', align: 'center', stroke: '#120806', strokeWidth: 5 });
      // menu
      const items = [
        { label: '新的忍道', action: 'newgame', color: C.orange, sub: '从序章开始新的旅程' },
        { label: '章节选择', action: 'select', color: C.gold, sub: `已解锁 ${this.save.unlocked} / ${CHAPTERS.length} 章` },
        { label: '对战模式', action: 'versus', color: '#ff9a6a', sub: '1~3 人自选阵容 · 敌方由电脑操控' },
        { label: '练习模式', action: 'practice', color: '#6fd8a8', sub: '木桩人偶 · 自选忍者或反派测试' },
        { label: '操作说明', action: 'help', color: '#7fd0c8', sub: '战斗规则与按键' },
        { label: (AudioMan.bgmOn && AudioMan.sfxOn) ? '音效：开' : '音效：关', action: 'toggleAudio', color: '#9fb2d8', sub: 'BGM 与音效开关' },
      ];
      let y = 318;
      for (const it of items) {
        const r = { x: 84, y, w: 336, h: 52 };
        const hov = Gfx.hit(r, this.mouse.x, this.mouse.y) && !this.titleOverlay;
        Gfx.button(ctx, r, it.label, { color: it.color, hover: hov, size: 22, sub: it.sub, glow: hov });
        this.sceneButtons.push({ rect: r, action: it.action });
        y += 58;
      }
      // footer
      Gfx.text(ctx, '同人像素战棋 · 角色素材来自《鸣佐素材库》《大蛇丸素材》；部分立绘与敌将素材由即梦AI生成', 24, 694, { size: 12, color: 'rgba(220,214,196,0.65)', shadow: 'rgba(0,0,0,0.8)' });
      // progress pips
      for (let i = 0; i < CHAPTERS.length; i++) {
        const cleared = this.save.cleared.includes(i + 1);
        Gfx.rect(ctx, 1074 + i * 34, 696, 24, 6, cleared ? C.gold : '#3a4468');
        Gfx.rect(ctx, 1074 + i * 34, 696, 24, 2, cleared ? '#fff0c0' : '#58648e');
      }
      Gfx.text(ctx, `忍道进度 ${this.save.cleared.length}/${CHAPTERS.length}`, 1224, 686, { size: 12, color: C.muted, align: 'right' });
      // 佐助皮肤切换（标题页右上角）
      if (!this.titleOverlay) this.drawSkinToggle(ctx, { x: 980, y: 22, w: 266, h: 46 });
      // overlays
      if (this.titleOverlay === 'help') this.drawHelpOverlay(ctx, now);
      else if (this.titleOverlay === 'confirmNew') this.drawConfirmNew(ctx, now);
    },

    drawHelpOverlay: function (ctx, now) {
      ctx.fillStyle = 'rgba(4,6,14,0.82)'; ctx.fillRect(0, 0, W, H);
      const x = 66, y = 20, w = 1148, h = 680;
      Gfx.panel(ctx, x, y, w, h, { border: C.gold, fill: C.panel, cut: 12 });
      Gfx.text(ctx, '操 作 说 明', 640, y + 16, { size: 36, color: C.gold, align: 'center' });
      Gfx.rect(ctx, x + 60, y + 64, w - 120, 1, C.line);
      const secs = [
        ['胜利条件', '击败关卡内所有敌人。我方全员倒下则任务失败。'],
        ['回合流程', '我方回合：每名忍者依次「移动 → 行动（忍术 / 凝聚查克拉）」；全部行动后点「结束回合」，进入敌方回合。'],
        ['移动与地形', '蓝色格子为可移动范围。森林：移动消耗2格、受到伤害-20%；石板：受到伤害-10%；水面与岩壁不可通行。'],
        ['忍术与查克拉', '忍术消耗查克拉；每回合开始只自动恢复少量（原恢复量减半），使用后进入冷却。想多攒查克拉就用「凝聚查克拉」：不攻击、不释放忍术，额外恢复 12 点查克拉；选择后角色会执行结印 / 蓄力动作（没有对应动作的角色保持待机）。鹿丸维持影子模仿术 / 影子扩张术期间不会自动回蓝（维持消耗：影子模仿术 4 点/回合、影子扩张术 6 点/回合）。'],
        ['奥义', '每位忍者都有一招奥义，消耗大量查克拉，释放时有专属切入演出，威力与效果极强。'],
        ['反击', '近身攻击敌人后，若目标存活且在你相邻格，它会以 60% 威力反击。射程≥2的忍术、击退、眩晕或闪避可以避免反击。'],
        ['状态与分身', '攻击↑ / 防御↑ / 护盾 / 闪避 / 闪避率↑ / 暴击↑ / 反击强化 / 灼烧 / 眩晕 / 技能封印 / 持续恢复 / 水牢 / 寄坏虫 / 虫噬包裹。技能封印期间只能移动与普通攻击；李洛克每次暴击都会在本回合额外获得一次行动机会（可再次移动或使用技能）。鸣人的影分身与再不斩的水分身可移动、攻击，被任何攻击命中即消失；通关第二章后鸣人的影分身升级为多重影分身，一次召唤 2 个（同时最多 2 个）；水牢术会同时困住双方 3 回合，施术者受到攻击即解除；雾隐之术可大幅提高闪避率与暴击率。'],
        ['练习模式', '标题选择「练习模式」可自选角色进入练习场：四个分组里的全部 27 名角色（含宁次、李洛克、鼬、大蛇丸、再不斩、鬼鲛、白、兜、音忍三人组、手鞠/勘九郎、我爱罗常态/尾兽化与音忍/雾隐忍者）都能亲自操作；场地中央的木桩人偶生命无限、不会行动也不会反击；查克拉无限、冷却清零，结束回合直接进入下一回合，暂停菜单可更换角色。'],
        ['对战模式', '标题选择「对战模式」：从全部 27 名角色中自选我方角色与敌方角色进行对战，每方至少 1 人、最多 3 人（1V1、2V2、3V3 及混编均可），敌方由电脑 AI 操控；双方正常消耗查克拉与冷却，击败敌方全部角色获胜。'],
        ['操作与皮肤', '左键：选择 / 移动 / 确认   右键或 ESC：取消 / 暂停   1-5：选择忍术   W：凝聚查克拉   Z：撤销移动   空格：结束回合。标题 / 选人页右上角「佐助皮肤」按钮可切换「原色装束 / 黑装束」：黑装束只替换动作贴图，技能与数值不变（通关第四章后解锁；第四章与第五章剧情内全程强制黑装束）。'],
        ['轻松剧情模式', '章节选择页顶部「轻松剧情」按钮可随时开关（仅剧情章节生效）：开启后我方角色生命上限与攻击 +15%，敌方不变；练习模式与对战模式不受影响。卡关或想顺畅看剧情时可以打开。'],
        ['第四章提示', '正式赛第一场操控鸣人对宁次；第四场操控鹿丸对手鞠，把她打到半血以下会触发鹿丸查克拉不足认输的剧情；延期赛操控黑装束佐助对我爱罗——佐助的奥义·千鸟要等沙球剧情暗示后才会解锁；我爱罗半血以下会缩成沙球：不可移动、靠近会被沙棘攻击、所有忍术只能造成 1 点伤害，只有千鸟能正常破防。'],
      ];
      // 可滚动内容区（分隔线下方 ~ 底部按钮上方）
      const contentY = y + 78, contentH = h - 100 - 78;
      const contentW = w - 110;
      const wrapped = secs.map(([h2, body]) => ({ h2, lines: Gfx.wrap(ctx, body, contentW, 16) }));
      let totalH = 0;
      for (const sc of wrapped) totalH += 22 + sc.lines.length * 21 + 10;
      const maxScroll = Math.max(0, totalH - contentH + 6);
      this.helpMaxScroll = maxScroll;
      this.helpScroll = clamp(this.helpScroll || 0, 0, maxScroll);
      const scroll = this.helpScroll;
      // 裁剪并绘制滚动内容
      ctx.save();
      ctx.beginPath(); ctx.rect(x + 32, contentY - 6, w - 84, contentH + 12); ctx.clip();
      let ly = contentY - scroll;
      for (const sc of wrapped) {
        Gfx.rect(ctx, x + 46, ly + 3, 4, 16, C.gold);
        Gfx.text(ctx, sc.h2, x + 58, ly, { size: 16, color: C.goldLight });
        Gfx.text(ctx, sc.lines, x + 58, ly + 22, { size: 16, color: '#e2dccc', shadow: false, lh: 21 });
        ly += 22 + sc.lines.length * 21 + 10;
      }
      ctx.restore();
      // 上下渐隐遮罩 + 滚动条
      if (maxScroll > 0) {
        if (scroll > 1) {
          const gt = ctx.createLinearGradient(0, contentY - 6, 0, contentY + 22);
          gt.addColorStop(0, 'rgba(17,23,46,0.95)'); gt.addColorStop(1, 'rgba(17,23,46,0)');
          ctx.fillStyle = gt; ctx.fillRect(x + 34, contentY - 6, w - 88, 28);
        }
        if (scroll < maxScroll - 1) {
          const gb = ctx.createLinearGradient(0, contentY + contentH - 22, 0, contentY + contentH + 6);
          gb.addColorStop(0, 'rgba(17,23,46,0)'); gb.addColorStop(1, 'rgba(17,23,46,0.95)');
          ctx.fillStyle = gb; ctx.fillRect(x + 34, contentY + contentH - 22, w - 88, 28);
        }
        const tx = x + w - 36, tw = 8;
        Gfx.rect(ctx, tx - 2, contentY - 2, tw + 4, contentH + 4, 'rgba(6,8,18,0.9)');
        Gfx.rect(ctx, tx, contentY, tw, contentH, '#1c2440');
        const thumbH = Math.max(44, Math.round(contentH * contentH / Math.max(1, totalH)));
        const thumbY = contentY + Math.round((contentH - thumbH) * (scroll / maxScroll));
        const hov = this.helpDrag || Gfx.hit({ x: tx - 7, y: contentY, w: tw + 14, h: contentH }, this.mouse.x, this.mouse.y);
        Gfx.rect(ctx, tx, thumbY, tw, thumbH, hov ? '#ffe08a' : C.gold);
        Gfx.rect(ctx, tx + 2, thumbY + 2, 2, thumbH - 4, 'rgba(255,255,255,0.35)');
        this.helpTrack = { x: tx - 8, y: contentY, w: tw + 16, h: contentH, thumbY, thumbH };
        if (scroll > 1) Gfx.text(ctx, '▲', tx + tw / 2, contentY - 22, { size: 12, color: C.gold, align: 'center', shadow: false });
        if (scroll < maxScroll - 1) Gfx.text(ctx, '▼', tx + tw / 2, contentY + contentH + 6, { size: 12, color: C.gold, align: 'center', shadow: false });
        const tip = `滚轮 / 拖动右侧滚动条 / ↑↓ 翻页查看全部内容 · ${Math.round(scroll / maxScroll * 100)}%`;
        Gfx.text(ctx, tip, 640, y + h - 82, { size: 12, color: C.muted, align: 'center', shadow: false });
      } else {
        this.helpTrack = null;
      }
      const r = { x: 640 - 110, y: y + h - 58, w: 220, h: 44 };
      Gfx.button(ctx, r, '我知道了', { color: C.gold, hover: Gfx.hit(r, this.mouse.x, this.mouse.y), size: 24 });
      this.sceneButtons.push({ rect: r, action: 'closeOverlay' });
    },

    drawConfirmNew: function (ctx, now) {
      ctx.fillStyle = 'rgba(4,6,14,0.8)'; ctx.fillRect(0, 0, W, H);
      const w = 620, h = 280, x = (W - w) / 2, y = (H - h) / 2;
      Gfx.panel(ctx, x, y, w, h, { border: C.gold, fill: C.panel, cut: 10 });
      Gfx.text(ctx, '重新开始忍道？', 640, y + 34, { size: 36, color: C.gold, align: 'center' });
      Gfx.text(ctx, '这会清空已通关章节与解锁进度，音效设置会保留。', 640, y + 96, { size: 16, color: C.text, align: 'center' });
      Gfx.text(ctx, '确定要从序章重新开始吗？', 640, y + 126, { size: 16, color: C.muted, align: 'center' });
      const r1 = { x: 640 - 250, y: y + 180, w: 220, h: 58 };
      const r2 = { x: 640 + 30, y: y + 180, w: 220, h: 58 };
      Gfx.button(ctx, r1, '确认开始', { color: C.orange, hover: Gfx.hit(r1, this.mouse.x, this.mouse.y), size: 24 });
      Gfx.button(ctx, r2, '取消', { color: '#9fb2d8', hover: Gfx.hit(r2, this.mouse.x, this.mouse.y), size: 24 });
      this.sceneButtons.push({ rect: r1, action: 'confirmNew' }, { rect: r2, action: 'closeOverlay' });
    },

    /* ================================================================ RENDER: CHAPTER SELECT */
    drawMiniMapDots: function (ctx, chapter, x, y, scale, rows) {
      for (const h of chapter.heroes) {
        if (h.y < rows) { ctx.fillStyle = '#4fc3ff'; ctx.fillRect(x + h.x * scale + scale / 2 - 3, y + h.y * scale + scale / 2 - 3, 7, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + h.x * scale + scale / 2 - 1, y + h.y * scale + scale / 2 - 1, 3, 3); }
      }
      for (const e of chapter.enemies) {
        if (e.y < rows) { ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x + e.x * scale + scale / 2 - 3, y + e.y * scale + scale / 2 - 3, 7, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + e.x * scale + scale / 2 - 1, y + e.y * scale + scale / 2 - 1, 3, 3); }
      }
    },

    drawMiniMap: function (ctx, chapter, x, y, scale, rows) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, 12 * scale, rows * scale); ctx.clip();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      if (chapter.theme === 'prelim') {
        // 第三章两层竞技场 16×12：完整缩放进章节卡片的 12×7 缩略图框（居中显示）
        const g = chapter.map.map(r => r.replace(/\s+/g, '').split(''));
        const mc = g[0].length, mr = g.length;
        const ms = Math.min((12 * scale) / mc, (rows * scale) / mr);
        const ox = x + (12 * scale - mc * ms) / 2, oy = y + (rows * scale - mr * ms) / 2;
        ctx.fillStyle = '#070a12'; ctx.fillRect(x, y, 12 * scale, rows * scale);
        for (let r = 0; r < mr; r++) for (let c = 0; c < mc; c++) {
          const code = g[r][c];
          const arena = r >= 2 && r <= 10 && c >= 2 && c <= 13;
          let key;
          if (code === 'W') key = 'prelim_water_0';
          else if (code === 'R') {
            if (r === 0) key = (c % 4 === 0 || c === mc - 1) ? 'prelim_column_0' : 'prelim_window_0';
            else if (c === 0) key = (r % 4 === 2) ? 'prelim_column_0' : 'prelim_window_0';
            else if (c === mc - 1) key = (r === 1 || r === 10) ? 'prelim_column_0' : 'prelim_window_0';
            else key = 'prelim_window_0';
          } else key = (arena ? 'prelim_stone_' : 'prelim_wood_') + ((r + c) % (arena ? 3 : 2));
          const img = Assets.get('tile:' + key);
          if (img) ctx.drawImage(img, ox + c * ms, oy + r * ms, ms + 0.5, ms + 0.5);
        }
        const dot = (u, col) => {
          const dx = ox + u.x * ms + ms / 2, dy = oy + u.y * ms + ms / 2;
          ctx.fillStyle = col; ctx.fillRect(dx - 3, dy - 3, 7, 7);
          ctx.fillStyle = '#fff'; ctx.fillRect(dx - 1, dy - 1, 3, 3);
        };
        for (const h of chapter.heroes) dot(h, '#4fc3ff');
        for (const e of chapter.enemies) dot(e, '#ff5d5d');
        ctx.strokeStyle = 'rgba(170,140,78,0.45)'; ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(ox) + 0.5, Math.round(oy) + 0.5, Math.round(mc * ms) - 1, Math.round(mr * ms) - 1);
        ctx.restore();
        return;
      }
      if (chapter.theme === 'rooftop') {
        // 第五章 · 屋顶决战 12×9：完整缩放进 12×7 缩略图框（居中显示紫色结界边框 + 屋瓦）
        const g = chapter.map.map(r => r.replace(/\s+/g, '').split(''));
        const mc = g[0].length, mr = g.length;
        const ms = Math.min((12 * scale) / mc, (rows * scale) / mr);
        const ox = x + (12 * scale - mc * ms) / 2, oy = y + (rows * scale - mr * ms) / 2;
        ctx.fillStyle = '#070a12'; ctx.fillRect(x, y, 12 * scale, rows * scale);
        for (let r = 0; r < mr; r++) for (let c = 0; c < mc; c++) {
          const code = g[r][c];
          const key = (code === 'R' ? 'roof_edge_' : 'roof_tile_') + ((r + c) % 2);
          const img = Assets.get('tile:' + key);
          if (img) ctx.drawImage(img, ox + c * ms, oy + r * ms, ms + 0.5, ms + 0.5);
        }
        const dot = (u, col) => {
          const dx = ox + u.x * ms + ms / 2, dy = oy + u.y * ms + ms / 2;
          ctx.fillStyle = col; ctx.fillRect(dx - 2.5, dy - 2.5, 6, 6);
          ctx.fillStyle = '#fff'; ctx.fillRect(dx - 1, dy - 1, 2.5, 2.5);
        };
        for (const h of chapter.heroes) dot(h, '#4fc3ff');
        for (const e of chapter.enemies) dot(e, '#ff5d5d');
        ctx.strokeStyle = 'rgba(170,140,78,0.45)'; ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(ox) + 0.5, Math.round(oy) + 0.5, Math.round(mc * ms) - 1, Math.round(mr * ms) - 1);
        ctx.restore();
        return;
      }
      for (let r = 0; r < rows; r++) {
        const row = chapter.map[r].replace(/\s+/g, '');
        for (let c = 0; c < 12; c++) {
          const code = row[c];
          const key = ({ G: 'grass_0', P: 'path_0', F: 'forest_0', W: 'water_0', B: 'bridge', R: 'rock_0', S: 'stone_0', D: 'path_0', M: 'swamp_0' }[code] || 'grass_0');
          const img = Assets.get('tile:' + key);
          if (img) ctx.drawImage(img, x + c * scale, y + r * scale, scale, scale);
        }
      }
      // unit dots
      for (const h of chapter.heroes) {
        if (h.y < rows) { ctx.fillStyle = '#4fc3ff'; ctx.fillRect(x + h.x * scale + scale / 2 - 3, y + h.y * scale + scale / 2 - 3, 7, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + h.x * scale + scale / 2 - 1, y + h.y * scale + scale / 2 - 1, 3, 3); }
      }
      for (const e of chapter.enemies) {
        if (e.y < rows) { ctx.fillStyle = '#ff5d5d'; ctx.fillRect(x + e.x * scale + scale / 2 - 3, y + e.y * scale + scale / 2 - 3, 7, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + e.x * scale + scale / 2 - 1, y + e.y * scale + scale / 2 - 1, 3, 3); }
      }
      // bottom fade
      const g = ctx.createLinearGradient(0, y + rows * scale - 50, 0, y + rows * scale);
      g.addColorStop(0, 'rgba(10,12,24,0)'); g.addColorStop(1, 'rgba(10,12,24,0.85)');
      ctx.fillStyle = g; ctx.fillRect(x, y + rows * scale - 50, 12 * scale, 50);
      ctx.restore();
    },

    /* ================================================================ RENDER: PRACTICE SELECT */
    practiceArt: function (def, key) {
      let id = def.portrait || key;
      // 已解锁并装备黑装束时，选人卡片/头像同步显示黑装束头像
      if (key === 'sasuke' && this.sasukeSkinId() === 'black') id = 'sasuke_black';
      return Assets.get('avatar:' + id) || Assets.get('portrait:' + id);
    },

    drawPracticeCard: function (ctx, now, key, cx, cy, cw, ch, compact) {
      const def = UNIT_DEFS[key];
      const skList = (def.skills || []).map(id => SKILLS[id]).filter(Boolean);
      const selected = this.practiceSel.includes(key);
      const hov = this.mouse.x >= cx && this.mouse.x <= cx + cw && this.mouse.y >= cy && this.mouse.y <= cy + ch;
      const oy = hov ? -4 : 0;
      const accent = def.color || C.gold;
      const top = cy + oy;
      Gfx.panel(ctx, cx, top, cw, ch, {
        border: selected ? (hov ? '#ffe08a' : C.gold) : (hov ? '#6a7aa8' : '#3a4468'),
        fill: selected ? '#192142' : '#10152a', cut: compact ? 8 : 10,
      });
      if (selected) {
        Gfx.rect(ctx, cx + (compact ? 18 : 22), top - 2, cw - (compact ? 36 : 44), 4, accent);
        Gfx.brackets(ctx, cx + 7, top + 7, cw - 14, ch - 14, Gfx.hexA('#ffe08a', 0.85), compact ? 12 : 16, 3);
      }
      if (!compact) {
        // ---- 大卡片（我方忍者）
        const px = cx + 14, py = top + 14, pw = cw - 28, ph = 176;
        Gfx.rect(ctx, px - 2, py - 2, pw + 4, ph + 4, '#070a14');
        Gfx.cover(ctx, this.practiceArt(def, key), px, py, pw, ph, 0.5, 0.12);
        if (!selected) { ctx.fillStyle = 'rgba(6,8,18,0.5)'; ctx.fillRect(px, py, pw, ph); }
        Gfx.brackets(ctx, px + 3, py + 3, pw - 6, ph - 6, Gfx.hexA(accent, selected ? 0.95 : 0.4), 14, 3);
        // checkbox
        const bx = cx + cw - 42, by = top + 12;
        Gfx.rect(ctx, bx - 2, by - 2, 30, 30, '#060812');
        Gfx.rect(ctx, bx, by, 26, 26, selected ? accent : '#1b2240');
        if (selected) {
          ctx.save();
          ctx.strokeStyle = '#1a1206'; ctx.lineWidth = 4; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(bx + 6, by + 14); ctx.lineTo(bx + 11, by + 19); ctx.lineTo(bx + 20, by + 8);
          ctx.stroke(); ctx.restore();
        }
        Gfx.text(ctx, def.name, cx + 16, top + 198, { size: 24, color: selected ? C.text : '#aab2c8' });
        Gfx.text(ctx, def.title || '', cx + 16, top + 230, { size: 12, color: selected ? C.muted : '#6b7696', shadow: false });
        let chx = cx + 16, chy = top + 252;
        if (cw < 255) {
          // 5 人同排时的窄卡片：定位标签 + 生命/查克拉文字，避免超出卡片右边界
          chx += Gfx.chip(ctx, def.role || '忍者', chx, chy, { color: accent, size: 11 }) + 4;
          Gfx.text(ctx, `生命 ${def.hp} · 查克拉 ${def.maxChakra}`, cx + cw - 14, chy + 2, { size: 11, color: selected ? C.muted : '#6b7696', align: 'right', shadow: false });
        } else {
          chx += Gfx.chip(ctx, def.role || '忍者', chx, chy, { color: accent, size: 12 }) + 5;
          chx += Gfx.chip(ctx, '生命 ' + def.hp, chx, chy, { color: '#6fe08a', size: 12 }) + 5;
          Gfx.chip(ctx, '查克拉 ' + def.maxChakra, chx, chy, { color: '#58c7ff', size: 12 });
        }
        Gfx.rect(ctx, cx + 16, top + 280, cw - 32, 1, selected ? C.line : '#283150');
        for (let k = 0; k < skList.length && k < 5; k++) {
          const sk = skList[k];
          const sy = top + 290 + k * 23;
          Gfx.rect(ctx, cx + 18, sy + 5, 6, 6, selected ? (sk.color || C.gold) : '#4a5578');
          Gfx.text(ctx, sk.name, cx + 32, sy, { size: 12, color: selected ? '#ece6d6' : '#8b93ac', shadow: false });
          const tag = sk.isUlt ? '奥义' : (sk.cost ? '查克拉 ' + sk.cost : '无消耗');
          Gfx.text(ctx, tag, cx + cw - 16, sy, { size: 12, color: selected ? (sk.isUlt ? '#ffd166' : C.muted) : '#67708c', align: 'right', shadow: false });
        }
        Gfx.text(ctx, selected ? '已选择 · 点击卡片取消' : '点击卡片选择', cx + cw / 2, top + ch - 24, { size: 12, color: selected ? '#ffe08a' : '#6b7696', align: 'center', shadow: false });
      } else {
        // ---- 紧凑卡片（反派角色，最多展示 6 个技能）
        const px = cx + 12, py = top + 10, pw = 64, ph = 64;
        Gfx.rect(ctx, px - 2, py - 2, pw + 4, ph + 4, '#070a14');
        Gfx.cover(ctx, this.practiceArt(def, key), px, py, pw, ph, 0.5, 0.12);
        if (!selected) { ctx.fillStyle = 'rgba(6,8,18,0.5)'; ctx.fillRect(px, py, pw, ph); }
        Gfx.brackets(ctx, px + 2, py + 2, pw - 4, ph - 4, Gfx.hexA(accent, selected ? 0.95 : 0.45), 10, 2);
        const bx = cx + cw - 32, by = top + 8;
        Gfx.rect(ctx, bx - 2, by - 2, 24, 24, '#060812');
        Gfx.rect(ctx, bx, by, 20, 20, selected ? accent : '#1b2240');
        if (selected) {
          ctx.save();
          ctx.strokeStyle = '#1a1206'; ctx.lineWidth = 3; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(bx + 4, by + 11); ctx.lineTo(bx + 8, by + 15); ctx.lineTo(bx + 16, by + 6);
          ctx.stroke(); ctx.restore();
        }
        Gfx.text(ctx, def.name, cx + 86, top + 6, { size: 18, color: selected ? C.text : '#aab2c8' });
        Gfx.text(ctx, def.title || '', cx + 86, top + 29, { size: 12, color: selected ? C.muted : '#6b7696', shadow: false });
        let chx = cx + 86, chy = top + 47;
        chx += Gfx.chip(ctx, def.role || '反派', chx, chy, { color: accent, size: 12 }) + 5;
        if (def.isBoss && def.role !== '首领' && def.role !== '最终首领') Gfx.chip(ctx, '首领', chx, chy, { color: C.red, size: 12 });
        Gfx.rect(ctx, cx + 14, top + 79, cw - 28, 1, selected ? C.line : '#283150');
        for (let k = 0; k < skList.length && k < 6; k++) {
          const sk = skList[k];
          const sy = top + 86 + k * 18;
          Gfx.rect(ctx, cx + 16, sy + 4, 5, 5, selected ? (sk.color || C.gold) : '#4a5578');
          Gfx.text(ctx, sk.name, cx + 27, sy, { size: 12, color: selected ? '#ece6d6' : '#8b93ac', shadow: false });
          const rng = sk.range || [0, 0];
          const rangeTag = `射程 ${rng[0] === rng[1] ? rng[0] : rng[0] + '-' + rng[1]}${sk.rangeMaxDy != null ? ` 上下${sk.rangeMaxDy}/左右${rng[1]}格` : ''}`;
          const tag = sk.type === 'prison' ? `困${sk.prisonTurns || 3}回合` : (sk.type === 'summon' ? '召唤' : (sk.target === 'self' ? '自身' : rangeTag));
          Gfx.text(ctx, tag, cx + cw - 14, sy, { size: 12, color: selected ? C.muted : '#67708c', align: 'right', shadow: false });
        }
        Gfx.text(ctx, selected ? '已选择 · 点击取消' : '点击选择', cx + cw / 2, top + ch - 17, { size: 12, color: selected ? '#ffe08a' : '#6b7696', align: 'center', shadow: false });
      }
      this.sceneButtons.push({ rect: { x: cx, y: cy, w: cw, h: ch }, action: 'practiceToggle', key });
    },

    drawPracticeSelect: function (ctx, now, t) {
      this.sceneButtons = [];
      const bg = Assets.get('bg_story');
      if (bg) Gfx.cover(ctx, bg, 0, 0, W, H, 0.5, 0.4);
      ctx.fillStyle = 'rgba(6,8,18,0.74)'; ctx.fillRect(0, 0, W, H);
      Gfx.leaves(ctx, t, 0, 0, W, H, ['#ffcf6a', '#ff9a4c', '#d8b45a', '#ffe0a0'], 12, { seed: 17, alpha: 0.4, speed: 0.5 });
      Gfx.text(ctx, '练 习 模 式', 52, 14, { size: 32, color: C.gold, stroke: '#0a0c16', strokeWidth: 5 });
      Gfx.text(ctx, '自选测试角色（可多选）· 我方忍者与反派角色均可亲自操作 · 场地中央的木桩人偶生命无限', 54, 58, { size: 14, color: C.muted });
      const back = { x: 1082, y: 24, w: 158, h: 42 };
      Gfx.button(ctx, back, '返回标题', { color: '#9fb2d8', hover: Gfx.hit(back, this.mouse.x, this.mouse.y), size: 16 });
      this.sceneButtons.push({ rect: back, action: 'practiceBack' });
      this.drawSkinToggle(ctx, { x: 844, y: 24, w: 228, h: 42 });

      // 分组标签页
      const tabs = [
        { id: 'heroes', label: '我方忍者', keys: PRACTICE_HEROES, color: '#4fc3ff', hint: '第七班 + 卡卡西 + 宁次 + 李洛克 + 井野 + 丁次 + 鹿丸 + 牙 + 雏田 + 志乃' },
        { id: 'villains', label: '反派角色', keys: PRACTICE_OTHER_VILLAINS, color: '#ff8a6a', hint: '雾隐 / 晓' },
        { id: 'sound', label: '音忍三人组', keys: PRACTICE_SOUND, color: '#c59bff', hint: '萨克 / 多斯 / 金' },
        { id: 'sand', label: '砂隐', keys: PRACTICE_SAND, color: '#ffd27a', hint: '手鞠 / 勘九郎（自带乌鸦）/ 我爱罗（常态 · 尾兽化）' },
      ];
      let tabX = 52, hintTxt = '', hintCol = '#bcd6e8';
      for (const td of tabs) {
        const sn = td.keys.filter(k => this.practiceSel.includes(k)).length;
        const r = { x: tabX, y: 88, w: 176, h: 40 };
        const active = this.practiceTab === td.id;
        Gfx.button(ctx, r, `${td.label}  ${sn}/${td.keys.length}`, { color: active ? td.color : '#6a7698', hover: Gfx.hit(r, this.mouse.x, this.mouse.y), active, size: 18, cut: 5 });
        this.sceneButtons.push({ rect: r, action: 'practiceTab', tab: td.id });
        if (active) { hintTxt = td.hint; hintCol = td.id === 'villains' ? '#ffc0a8' : '#bcd6e8'; }
        tabX += 186;
      }
      Gfx.text(ctx, hintTxt, 804, 104, { size: 12, color: hintCol, shadow: false });

      // 我方大卡片按人数自适应列宽（≤5 人时单排大卡片；6 人时改为 3×2 紧凑卡片），反派/音忍固定 4 列紧凑卡片
      const tabKeys = practiceKeysForTab(this.practiceTab);
      if (this.practiceTab === 'heroes' && PRACTICE_HEROES.length <= 5) {
        const heroCols = Math.max(4, PRACTICE_HEROES.length);
        const gap = heroCols > 4 ? 10 : 18;
        const cw = heroCols > 4 ? Math.floor((W - 88 - gap * (heroCols - 1)) / heroCols) : 278;
        const x0 = Math.round((W - (cw * heroCols + gap * (heroCols - 1))) / 2);
        const ch = 440, cy = 138;
        for (let i = 0; i < tabKeys.length; i++) {
          this.drawPracticeCard(ctx, now, tabKeys[i], x0 + i * (cw + gap), cy, cw, ch, false);
        }
      } else if (this.practiceTab === 'heroes') {
        // 12 名我方忍者（含井野、丁次、鹿丸、牙、雏田、志乃）：6 列 × 2 行紧凑卡片（188×212），不压到底部栏
        const cols = 6, ch = 212, gapY = 14, cy0 = 138, cw = 188, gap = 12;
        const gridW = cw * cols + gap * (cols - 1);
        const x0 = Math.round((W - gridW) / 2);
        for (let i = 0; i < tabKeys.length; i++) {
          const cx = x0 + (i % cols) * (cw + gap);
          const cy = cy0 + Math.floor(i / cols) * (ch + gapY);
          this.drawPracticeCard(ctx, now, tabKeys[i], cx, cy, cw, ch, true);
        }
      } else {
        const ch = 212, gapY = 14, cy0 = 138;
        for (let i = 0; i < tabKeys.length; i++) {
          const vx0 = Math.round((W - (278 * 4 + 18 * 3)) / 2);
          const cx = vx0 + (i % 4) * (278 + 18);
          const cy = cy0 + Math.floor(i / 4) * (ch + gapY);
          this.drawPracticeCard(ctx, now, tabKeys[i], cx, cy, 278, ch, true);
        }
      }

      // 底部栏
      const chosen = PRACTICE_ROSTER.filter(k => this.practiceSel.includes(k));
      const n = chosen.length;
      Gfx.panel(ctx, 44, 588, 1192, 88, { border: C.goldDark, fill: 'rgba(14,18,36,0.94)', cut: 8 });
      const rAll = { x: 62, y: 606, w: 112, h: 52 };
      const rNone = { x: 184, y: 606, w: 112, h: 52 };
      Gfx.button(ctx, rAll, '本页全选', { color: '#7fd0c8', hover: Gfx.hit(rAll, this.mouse.x, this.mouse.y), size: 16 });
      Gfx.button(ctx, rNone, '清空全部', { color: '#9aa6c4', hover: Gfx.hit(rNone, this.mouse.x, this.mouse.y), size: 16 });
      this.sceneButtons.push({ rect: rAll, action: 'practiceAll' }, { rect: rNone, action: 'practiceNone' });
      Gfx.text(ctx, `已选 ${n} / ${PRACTICE_ROSTER.length} 名测试角色`, 326, 606, { size: 18, color: n > 0 ? C.goldLight : '#ff8a8a' });
      let line2;
      if (n === 0) line2 = '请至少选择一名角色后再进入练习场';
      else {
        const full = '出场：' + chosen.map(k => UNIT_DEFS[k].name).join('、');
        if (Gfx.measure(ctx, full, 12) <= 580) line2 = full;
        else {
          let s = '';
          for (let i = 0; i < chosen.length; i++) {
            const next = s ? s + '、' + UNIT_DEFS[chosen[i]].name : UNIT_DEFS[chosen[i]].name;
            if (Gfx.measure(ctx, '出场：' + next + '…等' + n + '名', 12) > 580) break;
            s = next;
          }
          line2 = '出场：' + s + '…等' + n + '名';
        }
      }
      Gfx.text(ctx, line2, 326, 638, { size: 12, color: n > 0 ? '#c8c2b0' : '#ff8a8a', shadow: false });
      const rGo = { x: 930, y: 598, w: 290, h: 68 };
      const goHov = Gfx.hit(rGo, this.mouse.x, this.mouse.y) && n > 0;
      Gfx.button(ctx, rGo, '进入练习场 ▶', { color: C.orange, hover: goHov, disabled: n === 0, size: 24, sub: n > 0 ? '木桩人偶 · 查克拉无限' : '请先选择角色', glow: n > 0 });
      this.sceneButtons.push({ rect: rGo, action: 'practiceStart', disabled: n === 0 });
      Gfx.text(ctx, '数字键 1-9 切换本页角色 · Tab 切换分组 · Enter 进入练习场 · ESC 返回标题', 640, 692, { size: 12, color: C.muted, align: 'center' });
    },

    /* ================================================================ RENDER: VERSUS SELECT (3V3) */
    drawVersusSelect: function (ctx, now, t) {
      this.sceneButtons = [];
      const bg = Assets.get('bg_story');
      if (bg) Gfx.cover(ctx, bg, 0, 0, W, H, 0.5, 0.4);
      ctx.fillStyle = 'rgba(6,8,18,0.76)'; ctx.fillRect(0, 0, W, H);
      Gfx.leaves(ctx, t, 0, 0, W, H, ['#ffcf6a', '#ff9a4c', '#d8b45a', '#ffe0a0'], 12, { seed: 19, alpha: 0.35, speed: 0.5 });
      Gfx.text(ctx, '对 战 模 式', 52, 12, { size: 32, color: C.gold, stroke: '#0a0c16', strokeWidth: 5 });
      Gfx.text(ctx, '自选 1~3 名我方角色与 1~3 名敌方角色对战（每方至少 1 人、最多 3 人）· 敌方由电脑操控', 54, 54, { size: 14, color: C.muted });
      const back = { x: 1082, y: 20, w: 158, h: 42 };
      Gfx.button(ctx, back, '返回标题', { color: '#9fb2d8', hover: Gfx.hit(back, this.mouse.x, this.mouse.y), size: 16 });
      this.sceneButtons.push({ rect: back, action: 'versusBack' });
      this.drawSkinToggle(ctx, { x: 844, y: 20, w: 228, h: 42 });
      // side tabs
      const sides = [
        { id: 'ally', label: '我方出战', color: '#4fc3ff', n: this.versusSel.ally.length },
        { id: 'enemy', label: '敌方出战', color: '#ff6b6b', n: this.versusSel.enemy.length },
      ];
      let tx = 52;
      for (const sd of sides) {
        const r = { x: tx, y: 80, w: 200, h: 38 };
        const active = this.versusSide === sd.id;
        Gfx.button(ctx, r, `${sd.label}  ${sd.n}/3`, { color: active ? sd.color : '#6a7698', hover: Gfx.hit(r, this.mouse.x, this.mouse.y), active, size: 17, cut: 5 });
        this.sceneButtons.push({ rect: r, action: 'versusTab', side: sd.id });
        tx += 210;
      }
      const curCol = this.versusSide === 'ally' ? '#8fd4ff' : '#ff9a9a';
      Gfx.text(ctx, `当前编辑：${this.versusSide === 'ally' ? '我方出战' : '敌方出战'} — 点击卡片选择 / 再点取消（每方 1~3 人，最多 3 人）`, 480, 94, { size: 12, color: curCol, shadow: false });
      if (this.versusMsg && performance.now() - this.versusMsgT < 2200) {
        Gfx.text(ctx, this.versusMsg, 480, 112, { size: 12, color: '#ffb070', shadow: false });
      }
      // roster cards 9 x 3（26 名可操作角色：11 名我方 + 15 反派/音忍/砂隐）
      const roster = PRACTICE_ROSTER;
      const cw = 127, ch = 122, gx = 6, gy = 8, cols = 9;
      const gridW = cols * cw + (cols - 1) * gx;
      const x0 = Math.round((W - gridW) / 2), y0 = 132;
      for (let i = 0; i < roster.length; i++) {
        const key = roster[i], def = UNIT_DEFS[key];
        const cx = x0 + (i % cols) * (cw + gx), cy = y0 + Math.floor(i / cols) * (ch + gy);
        const inAlly = this.versusSel.ally.includes(key), inEnemy = this.versusSel.enemy.includes(key);
        const inCur = this.versusSide === 'ally' ? inAlly : inEnemy;
        const hov = Gfx.hit({ x: cx, y: cy, w: cw, h: ch }, this.mouse.x, this.mouse.y);
        const accent = def.color || C.gold;
        const border = inCur ? (hov ? '#ffe08a' : accent) : (hov ? '#6a7aa8' : (inAlly ? '#3f7fe0' : (inEnemy ? '#b64a4a' : '#3a4468')));
        Gfx.panel(ctx, cx, cy, cw, ch, { border, fill: inCur ? '#192142' : '#10152a', cut: 8 });
        const px = cx + 7, py = cy + 7, pw = 50, ph = 50;
        Gfx.rect(ctx, px - 2, py - 2, pw + 4, ph + 4, '#070a14');
        Gfx.cover(ctx, this.practiceArt(def, key), px, py, pw, ph, 0.5, 0.12);
        if (!inCur) { ctx.fillStyle = 'rgba(6,8,18,0.35)'; ctx.fillRect(px, py, pw, ph); }
        Gfx.brackets(ctx, px + 2, py + 2, pw - 4, ph - 4, Gfx.hexA(accent, inCur ? 0.95 : 0.45), 10, 2);
        let nmTxt = def.name;
        if (Gfx.measure(ctx, nmTxt, 12) > cw - 70) nmTxt = nmTxt.slice(0, Math.max(2, Math.floor((cw - 70) / 12)));
        Gfx.text(ctx, nmTxt, cx + 61, cy + 5, { size: 12, color: inCur ? C.text : '#b8c0d8' });
        let ttTxt = def.title || '';
        if (Gfx.measure(ctx, ttTxt, 9) > cw - 68) ttTxt = ttTxt.slice(0, Math.max(2, Math.floor((cw - 68) / 9))) + '…';
        Gfx.text(ctx, ttTxt, cx + 61, cy + 22, { size: 9, color: inCur ? C.muted : '#78829e', shadow: false });
        Gfx.text(ctx, `生命${def.hp} 攻${def.atk}`, cx + 61, cy + 40, { size: 9, color: inCur ? '#d8d2c0' : '#8b93ac', shadow: false });
        Gfx.text(ctx, `防${def.def} 移${def.move} 暴${def.crit}%`, cx + 61, cy + 54, { size: 9, color: inCur ? '#d8d2c0' : '#8b93ac', shadow: false });
        let chx = cx + 8, chy = cy + 97;
        if (inAlly) chx += Gfx.chip(ctx, '我方', chx, chy, { color: '#4fc3ff', size: 10 }) + 3;
        if (inEnemy) chx += Gfx.chip(ctx, '敌方', chx, chy, { color: '#ff6b6b', size: 10 }) + 3;
        if (!inAlly && !inEnemy) Gfx.text(ctx, '点击选择', cx + cw / 2, cy + ch - 16, { size: 10, color: '#6b7696', align: 'center', shadow: false });
        if (inCur) {
          Gfx.rect(ctx, cx + cw - 21, cy + 5, 15, 15, this.versusSide === 'ally' ? '#4fc3ff' : '#ff6b6b');
          Gfx.text(ctx, '✓', cx + cw - 13.5, cy + 12.5, { size: 11, color: '#081018', align: 'center', baseline: 'middle', shadow: false });
        }
        this.sceneButtons.push({ rect: { x: cx, y: cy, w: cw, h: ch }, action: 'versusToggle', key });
      }
      // bottom bar: team slots + start button
      Gfx.panel(ctx, 44, 548, 1192, 148, { border: C.goldDark, fill: 'rgba(14,18,36,0.95)', cut: 8 });
      const drawTeam = (side, x, label, color) => {
        const picked = this.versusSel[side];
        Gfx.text(ctx, `${label}  ${picked.length}/3`, x, 558, { size: 16, color });
        const cr = { x: x + 292, y: 552, w: 92, h: 24 };
        Gfx.button(ctx, cr, '清空', { color: '#8fa3c8', hover: Gfx.hit(cr, this.mouse.x, this.mouse.y), size: 12, cut: 4 });
        this.sceneButtons.push({ rect: cr, action: 'versusClear', side });
        for (let i = 0; i < 3; i++) {
          const sx = x + i * 138, sy = 584, sw = 130, sh = 96;
          const key = picked[i];
          const hov = key && Gfx.hit({ x: sx, y: sy, w: sw, h: sh }, this.mouse.x, this.mouse.y);
          Gfx.rect(ctx, sx, sy, sw, sh, '#0a1020');
          Gfx.rect(ctx, sx + 1, sy + 1, sw - 2, sh - 2, key ? '#141c36' : '#0e1428');
          Gfx.brackets(ctx, sx + 3, sy + 3, sw - 6, sh - 6, Gfx.hexA(color, key ? 0.85 : 0.3), 10, 2);
          Gfx.text(ctx, String(i + 1), sx + 8, sy + 4, { size: 11, color: Gfx.hexA(color, 0.9), shadow: false });
          if (key) {
            const def = UNIT_DEFS[key];
            Gfx.rect(ctx, sx + sw / 2 - 25, sy + 8, 50, 50, '#070a14');
            Gfx.cover(ctx, this.practiceArt(def, key), sx + sw / 2 - 23, sy + 10, 46, 46, 0.5, 0.1);
            Gfx.text(ctx, def.name, sx + sw / 2, sy + 64, { size: 11, color: C.text, align: 'center', shadow: false });
            Gfx.text(ctx, def.role || '', sx + sw / 2, sy + 79, { size: 9, color: C.muted, align: 'center', shadow: false });
            if (hov) { ctx.save(); ctx.strokeStyle = 'rgba(255,150,120,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(sx + 1, sy + 1, sw - 2, sh - 2); ctx.restore(); }
            this.sceneButtons.push({ rect: { x: sx, y: sy, w: sw, h: sh }, action: 'versusRemove', side, key });
          } else {
            Gfx.text(ctx, (i === 0 && picked.length === 0) ? '至少选 1 人' : '空位', sx + sw / 2, sy + sh / 2 - 4, { size: 13, color: '#4f5a78', align: 'center', baseline: 'middle', shadow: false });
          }
        }
      };
      drawTeam('ally', 58, '我方出战', '#4fc3ff');
      drawTeam('enemy', 484, '敌方出战', '#ff6b6b');
      const ready = this.versusReady();
      const nAlly = this.versusSel.ally.length, nEnemy = this.versusSel.enemy.length;
      const goSub = ready
        ? `${nAlly} V ${nEnemy} · 敌方由电脑操控`
        : (nAlly === 0 && nEnemy === 0 ? '双方各至少选 1 人' : (nAlly === 0 ? '我方至少选 1 人' : '敌方至少选 1 人'));
      const rGo = { x: 918, y: 570, w: 298, h: 88 };
      const goHov = Gfx.hit(rGo, this.mouse.x, this.mouse.y) && ready;
      Gfx.button(ctx, rGo, '开始对战 ▶', {
        color: ready ? '#ff9a4a' : '#6a7698', hover: goHov, disabled: !ready, size: 26,
        sub: goSub,
        glow: ready,
      });
      this.sceneButtons.push({ rect: rGo, action: 'versusStart', disabled: !ready });
      Gfx.text(ctx, '点击角色卡片加入/移除当前阵营 · 点击下方已选栏可移除 · Tab 切换阵营 · Enter 开始对战 · ESC 返回标题', 640, 706, { size: 11, color: C.muted, align: 'center', shadow: false });
    },

    drawSelect: function (ctx, now, t) {
      this.sceneButtons = [];
      const bg = Assets.get('bg_story');
      if (bg) Gfx.cover(ctx, bg, 0, 0, W, H, 0.5, 0.4);
      ctx.fillStyle = 'rgba(6,8,18,0.72)'; ctx.fillRect(0, 0, W, H);
      Gfx.leaves(ctx, t, 0, 0, W, H, ['#ff9a4c', '#ffcf6a', '#c9503a'], 14, { seed: 11, alpha: 0.45, speed: 0.5 });
      Gfx.text(ctx, '章 节 选 择', 52, 34, { size: 36, color: C.gold, stroke: '#0a0c16', strokeWidth: 5 });
      Gfx.text(ctx, '选择要出击的章节 · 已通关的章节可重复挑战', 54, 84, { size: 16, color: C.muted });
      const back = { x: 1082, y: 40, w: 158, h: 46 };
      Gfx.button(ctx, back, '返回标题', { color: '#9fb2d8', hover: Gfx.hit(back, this.mouse.x, this.mouse.y), size: 16 });
      this.sceneButtons.push({ rect: back, action: 'backTitle' });
      this.drawEasyToggle(ctx, { x: 600, y: 40, w: 228, h: 46 });
      this.drawSkinToggle(ctx, { x: 844, y: 40, w: 228, h: 46 });
      // 6 章起采用 3×2 网格卡片（每张 381×264），4 章以内仍单行 372 宽
      const nCh = CHAPTERS.length;
      const cols = nCh >= 5 ? 3 : nCh;
      const rows = Math.ceil(nCh / cols);
      const gapX = cols >= 3 ? 18 : 34;
      const gapY = 14;
      const cw = cols >= 3 ? Math.floor((W - 112 - gapX * (cols - 1)) / cols) : 372;
      const ch = rows >= 2 ? 264 : 520;
      const totalH = rows * ch + Math.max(0, rows - 1) * gapY;
      const baseY = rows >= 2 ? Math.round(130 + (560 - totalH) / 2) : 136;
      for (let i = 0; i < nCh; i++) {
        const c = CHAPTERS[i];
        const r = Math.floor(i / cols), col = i % cols;
        const rowCount = (r === rows - 1 && nCh % cols) ? (nCh % cols) : cols;
        const rowW = rowCount * cw + Math.max(0, rowCount - 1) * gapX;
        const rowX = Math.round((W - rowW) / 2);
        const cx = rowX + col * (cw + gapX);
        const cy = baseY + r * (ch + gapY);
        const unlocked = i < this.save.unlocked;
        const cleared = this.save.cleared.includes(c.id);
        const hov = unlocked && this.mouse.x >= cx && this.mouse.x <= cx + cw && this.mouse.y >= cy && this.mouse.y <= cy + ch;
        const oy = hov ? -4 : 0;
        Gfx.panel(ctx, cx, cy + oy, cw, ch, { border: unlocked ? (hov ? '#ffe08a' : C.goldDark) : '#3a4468', fill: unlocked ? '#161c34' : '#111524', cut: 10 });
        const numW = Gfx.chip(ctx, c.numeral, cx + 16, cy + 12 + oy, { color: unlocked ? C.gold : C.dim, size: 12 });
        if (unlocked && cleared) Gfx.chip(ctx, '★ 已通关', cx + 16 + numW + 5, cy + 12 + oy, { color: C.green, size: 10, h: 19 });
        let stars = '';
        for (let st = 0; st < 3; st++) stars += st < c.difficulty ? '★' : '☆';
        Gfx.text(ctx, stars, cx + cw - 16, cy + 13 + oy, { size: 14, color: unlocked ? '#ffb347' : C.dim, align: 'right' });
        Gfx.text(ctx, c.name, cx + 16, cy + 38 + oy, { size: 26, color: unlocked ? C.text : '#7a84a0', stroke: 'rgba(0,0,0,0.6)', strokeWidth: 3 });
        Gfx.text(ctx, c.subtitle, cx + 16, cy + 73 + oy, { size: 12, color: unlocked ? C.goldLight : C.dim, shadow: false });
        if (!unlocked) {
          ctx.fillStyle = 'rgba(8,10,22,0.975)';
          Gfx.octPath(ctx, cx + 7, cy + 7 + oy, cw - 14, ch - 14, 8); ctx.fill();
          Gfx.chip(ctx, c.numeral, cx + 16, cy + 12 + oy, { color: C.dim, size: 12 });
          Gfx.text(ctx, c.name, cx + 16, cy + 40 + oy, { size: 26, color: '#5f6a88', stroke: 'rgba(0,0,0,0.6)', strokeWidth: 3 });
          const lx = cx + cw / 2, ly = cy + 112 + oy;
          ctx.save();
          ctx.strokeStyle = '#7a86a6'; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(lx, ly, 18, Math.PI, 0); ctx.stroke();
          Gfx.rect(ctx, lx - 28, ly - 3, 56, 44, '#070a14');
          Gfx.rect(ctx, lx - 25, ly, 50, 38, '#7a86a6');
          Gfx.rect(ctx, lx - 25, ly, 50, 5, '#a9b4cc');
          Gfx.rect(ctx, lx - 4, ly + 12, 8, 15, '#1a2136');
          Gfx.rect(ctx, lx - 7, ly + 17, 14, 6, '#1a2136');
          ctx.restore();
          Gfx.text(ctx, '未 解 锁', lx, ly + 64, { size: 20, color: '#c8c2b0', align: 'center' });
          Gfx.text(ctx, '通关上一章后解锁', lx, ly + 92, { size: 12, color: C.muted, align: 'center', shadow: false });
          continue;
        }
        // 缩略图（12×7 格）+ 简介
        const ms = 9, mmW = 12 * ms, mmH = 7 * ms;
        Gfx.rect(ctx, cx + 13, cy + 96 + oy, mmW + 6, mmH + 6, '#060812');
        Gfx.rect(ctx, cx + 14, cy + 97 + oy, mmW + 4, mmH + 4, C.goldDark);
        this.drawMiniMap(ctx, c, cx + 16, cy + 99 + oy, ms, 7);
        const descX = cx + 146;
        const descW = cw - 162;
        Gfx.text(ctx, Gfx.wrap(ctx, c.desc, descW, 12).slice(0, 4), descX, cy + 96 + oy, { size: 12, color: '#dcd6c6', shadow: false, lh: 17 });
        const bosses = c.bossName || c.enemies.filter(e => UNIT_DEFS[e.key] && UNIT_DEFS[e.key].isBoss).map(e => UNIT_DEFS[e.key].name).join(' / ');
        Gfx.text(ctx, '首领：' + (bosses || '—'), cx + 16, cy + 172 + oy, { size: 11, color: '#ff9a8a', shadow: false });
        let hx = cx + 16;
        for (const h of c.heroes) {
          const def = UNIT_DEFS[h.key];
          const chipW = Gfx.measure(ctx, def.name, 11) + 18;
          if (hx + chipW > cx + cw - 12) break;
          hx += Gfx.chip(ctx, def.name, hx, cy + 188 + oy, { color: def.color, size: 11 }) + 4;
        }
        const by = cy + ch - 46 + oy;
        const r2 = { x: cx + 14, y: by, w: cw - 28, h: 36 };
        Gfx.button(ctx, r2, cleared ? '再次挑战' : '开始战斗', { color: cleared ? C.gold : C.orange, hover: hov, size: 18, glow: hov });
        this.sceneButtons.push({ rect: { x: cx, y: cy, w: cw, h: ch }, action: 'chapter', id: c.id });
      }
      Gfx.text(ctx, '提示：蓝色方块为我方初始位置，红色方块为敌人位置。', 640, 702, { size: 11, color: C.muted, align: 'center' });
    },

    /* ================================================================ RENDER: STORY */
    drawStory: function (ctx, now, t) {
      this.sceneButtons = [];
      const st = this.story;
      if (!st) return;
      const line = st.lines[st.idx] || { who: 'narrator', text: '' };
      const who = CAST[line.who] || CAST.narrator;
      const bgName = line.bg || st.bg || 'story';
      let bg = null;
      if (bgName === 'title') bg = Assets.get('bg_title');
      else if (bgName === 'story') bg = Assets.get('bg_story');
      else bg = Assets.get('scene:' + bgName) || Assets.get('bg_story');
      if (bg) Gfx.cover(ctx, bg, 0, 0, W, H, 0.5, 0.4);
      if (bgName === 'story') {
        // warm dusk grade
        ctx.fillStyle = 'rgba(10,10,26,0.55)'; ctx.fillRect(0, 0, W, H);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(60,30,80,0.30)'); g.addColorStop(0.6, 'rgba(10,10,26,0.1)'); g.addColorStop(1, 'rgba(4,6,14,0.85)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      } else if (bgName === 'title') {
        ctx.fillStyle = 'rgba(6,8,20,0.58)'; ctx.fillRect(0, 0, W, H);
      } else {
        // chapter scene backgrounds: darken slightly + bottom gradient for dialogue legibility
        ctx.fillStyle = 'rgba(6,8,20,0.32)'; ctx.fillRect(0, 0, W, H);
        const g = ctx.createLinearGradient(0, 220, 0, H);
        g.addColorStop(0, 'rgba(4,6,14,0)'); g.addColorStop(0.55, 'rgba(4,6,14,0.45)'); g.addColorStop(1, 'rgba(4,6,14,0.92)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      Gfx.leaves(ctx, t, 0, 0, W, H, ['#ff9a4c', '#ffcf6a', '#c9503a'], 16, { seed: 21, alpha: 0.45, speed: 0.6 });
      // top-left label
      Gfx.chip(ctx, st.label || '剧情', 36, 28, { color: C.gold, size: 16, h: 32, padX: 12, bg: bgName === 'story' || bgName === 'title' ? undefined : 'rgba(6,8,20,0.74)' });
      // skip button
      const skipR = { x: 1150, y: 26, w: 100, h: 38 };
      Gfx.button(ctx, skipR, '跳过', { color: '#8fa3c8', hover: Gfx.hit(skipR, this.mouse.x, this.mouse.y), size: 16 });
      this.sceneButtons.push({ rect: skipR, action: 'storySkip' });
      // portrait
      if (who.side !== 'center' && who.portrait) {
        const isLeft = who.side === 'left';
        const px = isLeft ? 64 : 1280 - 64 - 330, py = 96, pw = 330, ph = 400;
        const slide = clamp((now - st.lineT0) / 180, 0, 1);
        const ox = (1 - slide) * (isLeft ? -40 : 40);
        ctx.save();
        ctx.translate(ox, 0);
        Gfx.panel(ctx, px, py, pw, ph, { border: who.color || C.gold, fill: '#0f1428', cut: 10 });
        Gfx.cover(ctx, Assets.get('portrait:' + who.portrait), px + 10, py + 10, pw - 20, ph - 20, 0.5, 0.15);
        // corner accents
        Gfx.brackets(ctx, px + 4, py + 4, pw - 8, ph - 8, who.color || C.gold, 18, 3);
        ctx.restore();
      }
      // dialogue box
      const bx = 56, by = 500, bw = 1168, bh = 190;
      Gfx.panel(ctx, bx, by, bw, bh, { border: C.goldDark, fill: 'rgba(15,20,40,0.96)', cut: 10 });
      Gfx.rect(ctx, bx + 20, by + 20, 4, bh - 40, who.color || C.gold);
      // name plate
      if (who.name) {
        const titleW = who.title ? Gfx.measure(ctx, who.title, 12) : 0;
        const nw = Math.max(220, Gfx.measure(ctx, who.name, 24) + titleW + 76);
        const nx = who.side === 'right' ? bx + bw - 30 - nw : bx + 30;
        Gfx.rect(ctx, nx - 3, by - 36, nw + 6, 60, '#060812');
        Gfx.rect(ctx, nx, by - 33, nw, 54, '#1d2444');
        Gfx.rect(ctx, nx, by - 33, 6, 54, who.color || C.gold);
        Gfx.rect(ctx, nx, by - 33, nw, 2, who.color || C.gold);
        Gfx.rect(ctx, nx, by + 19, nw, 2, who.color || C.gold);
        Gfx.text(ctx, who.name, nx + 18, by - 27, { size: 24, color: who.color || C.gold });
        if (who.title) Gfx.text(ctx, who.title, nx + nw - 12, by - 6, { size: 12, color: '#b9c2dc', align: 'right', baseline: 'middle', shadow: false });
      } else {
        Gfx.chip(ctx, '旁白', bx + 34, by - 30, { color: '#b9c2dc', size: 14, h: 32, padX: 14 });
      }
      // typewriter wrapped text
      const textX = bx + 44, textY = by + 42, maxW = bw - 88;
      const lines = Gfx.wrap(ctx, line.text, maxW, 24);
      let remain = Math.floor((now - st.lineT0) / 1000 * st.cps);
      for (let i = 0; i < lines.length && i < 3; i++) {
        const l = lines[i];
        const vis = l.slice(0, Math.max(0, Math.min(l.length, remain)));
        remain -= l.length;
        Gfx.text(ctx, vis, textX, textY + i * 38, { size: 24, color: who.name ? '#f6f0e0' : '#e8dcb8' });
      }
      // prompt arrow
      const fullLen = line.text.length;
      const shown = Math.floor((now - st.lineT0) / 1000 * st.cps);
      const bob = Math.round(Math.sin(now / 220) * 3);
      if (shown >= fullLen - 2) {
        const ax = bx + bw - 56, ay = by + bh - 34 + bob;
        ctx.fillStyle = '#0a0c16'; ctx.fillRect(ax - 8, ay - 6, 16, 12);
        ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(ax - 6, ay - 2); ctx.lineTo(ax + 6, ay - 2); ctx.lineTo(ax, ay + 6); ctx.closePath(); ctx.fill();
        Gfx.text(ctx, '点击 / 空格 继续', bx + bw - 84, by + bh - 34, { size: 12, color: C.muted, align: 'right', shadow: false });
      }
      // progress dots
      const total = st.lines.length;
      for (let i = 0; i < total; i++) {
        Gfx.rect(ctx, bx + 40 + i * 16, by + bh - 18, 10, 4, i <= st.idx ? C.gold : '#3a4468');
      }
    },

    /* ================================================================ RENDER: ENDING */
    drawEnding: function (ctx, now, t) {
      this.sceneButtons = [];
      const img = Assets.get('bg_title');
      if (img) ctx.drawImage(img, 0, 0, W, H);
      ctx.fillStyle = 'rgba(6,8,18,0.78)'; ctx.fillRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(40,20,60,0.4)'); g.addColorStop(0.5, 'rgba(8,10,24,0.25)'); g.addColorStop(1, 'rgba(4,6,14,0.9)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      Gfx.leaves(ctx, t, 0, 0, W, H, ['#ff9a4c', '#ffcf6a', '#c9503a', '#ffe0a0'], 30, { seed: 33, alpha: 0.7, speed: 0.7 });
      // header over the left column
      const colX = 390;
      Gfx.text(ctx, CHAPTERS.length === 1 ? '波 之 国 篇 · 完' : '全 章 节 通 关', colX, 44, { size: 48, color: C.gold, align: 'center', stroke: '#1a0c04', strokeWidth: 7 });
      Gfx.text(ctx, '火影忍者 · 忍界战棋', colX, 108, { size: 24, color: '#fff2d6', align: 'center' });
      Gfx.rect(ctx, colX - 220, 146, 440, 2, C.goldDark);
      let y = 164;
      for (const l of ENDING_TEXT) {
        const lines = Gfx.wrap(ctx, l, 660, 16);
        Gfx.text(ctx, lines, colX, y, { size: 16, color: '#ece4d0', align: 'center', lh: 24 });
        y += lines.length * 24 + 6;
      }
      Gfx.chip(ctx, '木叶崩溃篇 · 完 · 火之意志，生生不息', colX - 180, y + 4, { color: C.gold, size: 15, h: 32, w: 360, padX: 0 });
      y += 44;
      Gfx.text(ctx, '“说到做到，这就是我的忍道！”', colX, y, { size: 16, color: C.goldLight, align: 'center' });
      // heroes sprites
      const by = 566;
      const roster = [['naruto_idle', 140, 2.7, false, '漩涡鸣人'], ['sakura_idle', 270, 2.7, false, '春野樱'], ['sasuke_idle', 396, 2.7, false, '宇智波佐助'], ['kakashi_idle', 530, 2.7, false, '旗木卡卡西']];
      for (const [nm, px, sc, flip, label] of roster) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(px, by + 8, 48, 12, 0, 0, Math.PI * 2); ctx.fill();
        const m = ASSET_META[nm];
        if (m) {
          Gfx.drawFrameBox(ctx, Assets.get('unit:' + nm), m, t * m.fps + px, px - m.w * sc / 2, by - m.h * sc, m.w * sc, m.h * sc, { flip });
        }
        const uw = 76;
        Gfx.chip(ctx, label, px - uw / 2, by + 18, { color: UNIT_DEFS[nm.replace('_idle', '')].color, size: 12, w: uw, padX: 0 });
      }
      // credits panel right
      const px = 800, py = 150, pw = 430, ph = 454;
      Gfx.panel(ctx, px, py, pw, ph, { border: C.goldDark, fill: 'rgba(15,20,40,0.94)', cut: 10 });
      Gfx.text(ctx, '制 作 名 单', px + 26, py + 20, { size: 24, color: C.gold });
      Gfx.rect(ctx, px + 26, py + 54, pw - 52, 1, C.line);
      const credits = [
        ['游戏设计 / 程序', '《火影忍者 · 忍界战棋》同人像素战棋'],
        ['角色素材', '《鸣佐素材库》《大蛇丸素材》（用户提供）'],
        ['补绘素材', '即梦 AI：春野樱立绘、敌将像素图、主视觉'],
        ['像素字体', 'Zpix 最像素（开源字体）'],
        ['音乐 / 音效', '背景音乐 + 浏览器 WebAudio 合成的技能与界面音效（无角色语音）'],
        ['特别感谢', '每一位热爱木叶的忍者'],
      ];
      let cy = py + 70;
      for (const [k, v] of credits) {
        Gfx.text(ctx, k, px + 26, cy, { size: 12, color: C.gold, shadow: false });
        const lines = Gfx.wrap(ctx, v, pw - 52, 14);
        Gfx.text(ctx, lines, px + 26, cy + 17, { size: 14, color: '#dcd6c6', shadow: false, lh: 20 });
        cy += 17 + lines.length * 20 + 16;
      }
      Gfx.rect(ctx, px + 26, py + ph - 52, pw - 52, 1, C.line);
      Gfx.text(ctx, '中忍考试篇 · 木叶崩溃篇 · 感谢游玩', px + pw / 2, py + ph - 34, { size: 14, color: C.muted, align: 'center', shadow: false });
      // buttons under left column
      const r1 = { x: 118, y: 640, w: 250, h: 58 };
      const r2 = { x: 392, y: 640, w: 250, h: 58 };
      Gfx.button(ctx, r1, '返回标题', { color: C.gold, hover: Gfx.hit(r1, this.mouse.x, this.mouse.y), size: 24 });
      Gfx.button(ctx, r2, '再战本章', { color: C.orange, hover: Gfx.hit(r2, this.mouse.x, this.mouse.y), size: 24 });
      this.sceneButtons.push({ rect: r1, action: 'endingTitle' }, { rect: r2, action: 'endingAgain' });
    },
  };

  root.Game = Game;
  window.addEventListener('load', () => Game.init());
})(window);
