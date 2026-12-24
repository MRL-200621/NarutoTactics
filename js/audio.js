/* NarutoTactics - audio manager: BGM loops, sample SFX and WebAudio synth SFX */
(function (root) {
  'use strict';

  /* 单文件打包版兼容：window.__PACK_ASSETS__ 提供「相对路径 → data URI」映射时优先使用内嵌音频 */
  const resolveAssetUrl = function (p) {
    const pack = root.__PACK_ASSETS__;
    return (pack && pack[p]) || p;
  };

  const AudioMan = {
    bgmOn: true,
    sfxOn: true,
    bgmVolume: 0.34,
    sfxVolume: 0.62,
    unlocked: false,
    bgm: null,
    bgmName: null,
    pendingBgm: null,
    ctx: null,
    fadeTimer: null,

    unlock: function () {
      if (this.unlocked) return;
      this.unlocked = true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch (e) { this.ctx = null; }
      if (this.pendingBgm && this.bgmOn) {
        const n = this.pendingBgm; this.pendingBgm = null; this.playBgm(n, true);
      }
    },

    playBgm: function (name, force) {
      if (!name) return;
      if (!this.bgmOn) { this.pendingBgm = name; return; }
      if (this.bgmName === name && this.bgm && !this.bgm.paused) return;
      if (!this.unlocked) { this.pendingBgm = name; return; }
      if (this.bgm) {
        try { this.bgm.pause(); } catch (e) {}
        this.bgm = null;
      }
      this.bgmName = name;
      const a = new Audio(resolveAssetUrl('assets/sfx/' + name + '.wav'));
      a.loop = true;
      a.volume = 0;
      this.bgm = a;
      const target = this.bgmVolume;
      let vol = 0;
      const fader = () => {
        if (this.bgm !== a) return;
        vol = Math.min(target, vol + target / 14);
        a.volume = vol;
        if (vol < target) requestAnimationFrame(fader);
      };
      a.play().then(() => requestAnimationFrame(fader)).catch(() => {
        // autoplay blocked: keep pending, retry after next gesture
        this.pendingBgm = name;
      });
    },

    stopBgm: function () {
      if (this.bgm) { try { this.bgm.pause(); } catch (e) {} }
      this.bgm = null; this.bgmName = null; this.pendingBgm = null;
    },

    toggleBgm: function (on) {
      this.bgmOn = on;
      if (!on) { if (this.bgm) { this.pendingBgm = this.bgmName; try { this.bgm.pause(); } catch (e) {} this.bgm = null; } }
      else if (this.pendingBgm) { const n = this.pendingBgm; this.pendingBgm = null; this.playBgm(n, true); }
    },

    toggleSfx: function (on) { this.sfxOn = on; },

    play: function (name, vol) {
      if (!this.sfxOn || !name) return;
      if (name.indexOf('synth_') === 0) { this.synth(name, vol || 1); return; }
      try {
        const a = new Audio(resolveAssetUrl('assets/sfx/' + name + '.wav'));
        a.volume = Math.min(1, this.sfxVolume * (vol == null ? 1 : vol));
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    },

    /* ---------- tiny WebAudio synth for UI & generic hits ---------- */
    synth: function (name, vol) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      const t = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.value = 0.5 * this.sfxVolume * (vol == null ? 1 : vol);
      master.connect(ctx.destination);
      const tone = (freq, dur, type, when, gain, slideTo) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, t + when);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + when + dur);
        g.gain.setValueAtTime(0.0001, t + when);
        g.gain.exponentialRampToValueAtTime(gain == null ? 0.3 : gain, t + when + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + when + dur);
        o.connect(g); g.connect(master);
        o.start(t + when); o.stop(t + when + dur + 0.03);
      };
      const noise = (dur, when, gain, filterFreq) => {
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource(); src.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 1400;
        const g = ctx.createGain(); g.gain.value = gain == null ? 0.35 : gain;
        src.connect(f); f.connect(g); g.connect(master);
        src.start(t + when);
      };
      switch (name) {
        case 'synth_click': tone(660, 0.05, 'square', 0, 0.18); tone(880, 0.04, 'square', 0.035, 0.12); break;
        /* 笔试倒计时滴答 / 时间到 / 考场插曲（WebAudio 合成） */
        case 'synth_tick': tone(1180, 0.03, 'square', 0, 0.055); tone(820, 0.028, 'triangle', 0.055, 0.04); break;
        case 'synth_tick_urgent': tone(1480, 0.045, 'square', 0, 0.085); tone(990, 0.035, 'square', 0.075, 0.05); break;
        case 'synth_timeup': tone(740, 0.5, 'sawtooth', 0, 0.12, 160); tone(300, 0.35, 'square', 0.05, 0.08, 110); break;
        case 'synth_event': tone(660, 0.06, 'sine', 0, 0.05); tone(880, 0.08, 'sine', 0.06, 0.045); break;
        case 'synth_hover': tone(520, 0.03, 'square', 0, 0.06); break;
        case 'synth_select': tone(523, 0.07, 'square', 0, 0.2); tone(784, 0.1, 'square', 0.06, 0.22); break;
        case 'synth_cancel': tone(440, 0.07, 'square', 0, 0.16, 330); break;
        case 'synth_hit': noise(0.12, 0, 0.4, 1800); tone(140, 0.12, 'triangle', 0, 0.35, 60); break;
        case 'synth_crit': noise(0.2, 0, 0.5, 2400); tone(200, 0.18, 'sawtooth', 0, 0.4, 50); tone(880, 0.08, 'square', 0.02, 0.2); break;
        case 'synth_heal': tone(523, 0.18, 'sine', 0, 0.25); tone(659, 0.18, 'sine', 0.1, 0.25); tone(784, 0.3, 'sine', 0.2, 0.3); tone(1046, 0.35, 'sine', 0.3, 0.2); break;
        case 'synth_buff': tone(330, 0.15, 'triangle', 0, 0.25, 660); tone(440, 0.15, 'triangle', 0.1, 0.25, 880); tone(660, 0.25, 'triangle', 0.2, 0.28, 1320); break;
        case 'synth_debuff': tone(400, 0.18, 'sawtooth', 0, 0.22, 160); break;
        case 'synth_turn': tone(392, 0.12, 'square', 0, 0.2); tone(523, 0.12, 'square', 0.12, 0.2); tone(659, 0.22, 'square', 0.24, 0.24); break;
        case 'synth_turn_enemy': tone(392, 0.14, 'sawtooth', 0, 0.18, 294); tone(294, 0.14, 'sawtooth', 0.14, 0.18, 220); tone(220, 0.3, 'sawtooth', 0.28, 0.2, 165); break;
        case 'synth_win': tone(523, 0.15, 'square', 0, 0.24); tone(659, 0.15, 'square', 0.15, 0.24); tone(784, 0.15, 'square', 0.3, 0.24); tone(1046, 0.45, 'square', 0.45, 0.28); break;
        case 'synth_lose': tone(392, 0.22, 'triangle', 0, 0.26, 330); tone(330, 0.22, 'triangle', 0.22, 0.26, 262); tone(262, 0.5, 'triangle', 0.44, 0.26, 196); break;
        /* ---- 技能音效（角色语音素材移除后，用 WebAudio 合成的技能音效替代） ---- */
        case 'synth_slash': noise(0.09, 0, 0.34, 3200); tone(920, 0.09, 'triangle', 0, 0.2, 340); break;
        case 'synth_fire': noise(0.38, 0, 0.5, 700); tone(230, 0.34, 'sawtooth', 0, 0.24, 70); tone(120, 0.3, 'triangle', 0.03, 0.2, 55); break;
        case 'synth_fire2': noise(0.45, 0, 0.55, 520); tone(160, 0.4, 'sawtooth', 0, 0.26, 48); tone(320, 0.2, 'square', 0.02, 0.1, 90); break;
        case 'synth_lightning': noise(0.16, 0, 0.5, 5200); noise(0.1, 0.09, 0.35, 4200); tone(1800, 0.12, 'square', 0, 0.2, 260); tone(120, 0.22, 'sawtooth', 0.06, 0.26, 50); break;
        case 'synth_rasengan': tone(280, 0.5, 'sine', 0, 0.2, 620); tone(560, 0.45, 'triangle', 0.06, 0.16, 930); noise(0.4, 0, 0.14, 2400); tone(140, 0.3, 'sine', 0, 0.18, 80); break;
        case 'synth_oodama': tone(180, 0.7, 'sine', 0, 0.26, 520); tone(360, 0.6, 'triangle', 0.1, 0.2, 820); noise(0.3, 0.42, 0.5, 1200); tone(90, 0.5, 'sawtooth', 0.48, 0.28, 40); break;
        case 'synth_shuriken': noise(0.07, 0, 0.28, 4200); tone(1600, 0.07, 'square', 0, 0.14, 640); tone(2100, 0.05, 'square', 0.04, 0.08, 900); break;
        case 'synth_clone': noise(0.16, 0, 0.35, 1500); tone(520, 0.12, 'sine', 0, 0.2, 900); tone(900, 0.1, 'sine', 0.08, 0.12, 1300); break;
        case 'synth_clone2': noise(0.22, 0, 0.4, 1400); tone(420, 0.16, 'sine', 0, 0.22, 980); tone(980, 0.18, 'triangle', 0.1, 0.16, 1500); tone(1560, 0.16, 'sine', 0.2, 0.1); break;
        case 'synth_manda': noise(0.5, 0, 0.5, 260); tone(95, 0.5, 'sawtooth', 0, 0.32, 38); tone(60, 0.6, 'triangle', 0.05, 0.3, 30); noise(0.2, 0.05, 0.35, 900); break;
        case 'synth_ice': tone(1320, 0.1, 'sine', 0, 0.16, 1760); tone(1760, 0.12, 'sine', 0.06, 0.12); noise(0.2, 0, 0.28, 5200); tone(2200, 0.08, 'square', 0.04, 0.08, 1200); break;
        case 'synth_water': {
          // 水遁音效（WebAudio 合成：水流呼啸 + 水花溅落；不包含任何角色语音）
          const dur = 0.55;
          const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            const x = i / len;
            d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 1.35) * (0.5 + 0.5 * Math.sin(x * 38));
          }
          const src = ctx.createBufferSource(); src.buffer = buf;
          const f = ctx.createBiquadFilter(); f.type = 'bandpass';
          f.frequency.setValueAtTime(1250, t); f.frequency.exponentialRampToValueAtTime(320, t + dur);
          f.Q.value = 0.9;
          const g = ctx.createGain(); g.gain.value = 0.52;
          src.connect(f); f.connect(g); g.connect(master);
          src.start(t);
          tone(175, 0.34, 'sine', 0, 0.22, 68);
          noise(0.26, 0.06, 0.26, 2800);
          break;
        }
        case 'synth_genjutsu': tone(520, 0.3, 'sine', 0, 0.2, 240); tone(780, 0.35, 'sine', 0.08, 0.16, 390); noise(0.24, 0, 0.12, 800); tone(1300, 0.2, 'triangle', 0.16, 0.08, 650); break;
        case 'synth_kunai': noise(0.08, 0, 0.3, 3000); tone(1400, 0.08, 'square', 0, 0.12, 700); break;
        default: tone(600, 0.06, 'square', 0, 0.15);
      }
    },
  };

  root.AudioMan = AudioMan;
})(window);
