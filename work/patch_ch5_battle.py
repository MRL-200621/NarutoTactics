# -*- coding: utf-8 -*-
"""第五章「木叶崩溃 · 屋顶决战」：battle.js 脚本/演出/屋顶地图渲染 + main.js 缩略图与 5 章布局。"""
import io


def patch(path, reps):
    s = io.open(path, encoding='utf-8').read()
    for a, b, label in reps:
        assert a in s, 'NOT FOUND %s :: %s :: %s' % (path, label, a[:120])
        s = s.replace(a, b, 1)
    io.open(path, 'w', encoding='utf-8').write(s)
    print('patched', path)


# ================================================================ battle.js
B = 'D:/NarutoTactics/js/battle.js'

init_branch = '''        this.addLog('【第一场】漩涡鸣人 VS 日向宁次（玩家操控鸣人）', '#ffe08a');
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
    }'''

next_ch5 = '''    /* 第五章 · 木叶崩溃：大蛇丸半血触发师徒对话；压至 1 血后进入「尸鬼封尽」收尾 */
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
    restartCh4Fight(n) {'''

rooftop_weather = '''      } else if (theme === 'rooftop') {
        // 第五章 · 屋顶决战：紫色结界压迫感、边缘脉动光带、四角封印光轮与上浮的紫色余烬
        const vw = this.cols * TILE, vh = this.rows * TILE;
        ctx.save();
        const gTop = ctx.createLinearGradient(0, MAP_Y, 0, MAP_Y + vh);
        gTop.addColorStop(0, 'rgba(64,28,100,0.28)');
        gTop.addColorStop(0.45, 'rgba(30,20,64,0.10)');
        gTop.addColorStop(1, 'rgba(18,10,38,0.34)');
        ctx.fillStyle = gTop; ctx.fillRect(MAP_X, MAP_Y, vw, vh);
        // 结界边缘脉动
        const pulse = 0.38 + 0.24 * Math.sin(t * 2.2);
        ctx.strokeStyle = 'rgba(190,140,255,' + pulse.toFixed(3) + ')';
        ctx.lineWidth = 7; ctx.strokeRect(MAP_X + 4, MAP_Y + 4, vw - 8, vh - 8);
        ctx.strokeStyle = 'rgba(236,210,255,0.42)';
        ctx.lineWidth = 2; ctx.strokeRect(MAP_X + 11, MAP_Y + 11, vw - 22, vh - 22);
        // 四角封印光轮
        [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([sx, sy], i) => {
          const cx0 = MAP_X + (sx ? vw - 40 : 40), cy0 = MAP_Y + (sy ? vh - 40 : 40);
          const rr = 22 + Math.sin(t * 2 + i * 1.3) * 3;
          ctx.beginPath(); ctx.arc(cx0, cy0, rr, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(146,90,255,0.16)'; ctx.fill();
          ctx.strokeStyle = 'rgba(216,180,255,0.72)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.beginPath(); ctx.arc(cx0, cy0, rr * 0.46, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(240,220,255,0.65)'; ctx.lineWidth = 1; ctx.stroke();
        });
        // 上浮的紫色余烬与金色火星
        for (let i = 0; i < 34; i++) {
          const dx = (i * 137.7 + Math.sin(t * 0.5 + i) * 16 + vw * 2) % vw;
          const dy = (i * 89.3 - t * (10 + (i % 4) * 5) + vh * 6) % vh;
          const a = 0.2 + 0.38 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 1.9));
          ctx.fillStyle = (i % 5 === 0) ? 'rgba(255,190,110,' + a.toFixed(3) + ')' : 'rgba(206,170,255,' + a.toFixed(3) + ')';
          ctx.fillRect(Math.round(MAP_X + dx), Math.round(MAP_Y + dy), 3, 3);
        }
        // 屋顶中央淡淡的封印阵纹
        const mcx = MAP_X + 6 * TILE, mcy = MAP_Y + 4.5 * TILE;
        ctx.save(); ctx.globalAlpha = 0.18 + 0.08 * Math.sin(t * 1.4);
        ctx.strokeStyle = '#c9a4ff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(mcx, mcy, 150, 96, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(mcx, mcy, 110, 70, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(mcx, mcy, 70, 45, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.restore();
      } else if (theme === 'prelim') {'''

brace = '\\'
patch(B, [
    # initStory branch
    ("""        this.addLog('【第一场】漩涡鸣人 VS 日向宁次（玩家操控鸣人）', '#ffe08a');
        return;
      }
    }""", init_branch, 'initStory ch5'),

    # nextStoryEvent dispatch
    ("""      if (sc.id === 'ch4_finals') return this.nextCh4Event();""",
     """      if (sc.id === 'ch4_finals') return this.nextCh4Event();
      if (sc.id === 'ch5_rooftop') return this.nextCh5Event();""", 'nextStoryEvent ch5'),

    # nextCh5Event + ch5 methods before restartCh4Fight
    ("""    restartCh4Fight(n) {""", next_ch5, 'nextCh5Event + storyCh5'),

    # runStory dispatch
    ("""          else if (ev === 'ch4ChidoriRelease') await this.storyCh4ChidoriRelease();""",
     """          else if (ev === 'ch4ChidoriRelease') await this.storyCh4ChidoriRelease();
          else if (ev === 'ch5Mid') await this.storyCh5Mid();
          else if (ev === 'ch5Finale') await this.storyCh5Finale();""", 'runStory ch5 events'),

    # checkAndFinish
    ("""      if (o) { this.state.over = o; }
      return o;
    }

    finishBattle() {""",
     """      if (this.script && this.script.id === 'ch5_rooftop') {
        const st5 = this.script.stage;
        if (st5 === 'finale' || st5 === 'done') return null;
        const o5 = Core.checkOver(this.state);
        if (o5 === 'lose') { this.state.over = 'lose'; return 'lose'; }
        this.scheduleStory();
        return null;
      }
      if (o) { this.state.over = o; }
      return o;
    }

    finishBattle() {""", 'checkAndFinish ch5'),

    # damage guard hook
    ("""          if (this.script && this.script.id === 'ch4_finals') dmg = this.ch4GuardDamage(actor, t, sk, dmg);""",
     """          if (this.script && this.script.id === 'ch4_finals') dmg = this.ch4GuardDamage(actor, t, sk, dmg);
          if (this.script && this.script.id === 'ch5_rooftop') dmg = this.ch5GuardDamage(actor, t, sk, dmg);""", 'damage guard ch5'),

    # drawTiles theme flag + rooftop branch
    ("""      const prelim = this.chapter.theme === 'prelim';
      ctx.imageSmoothingEnabled = false;""",
     """      const prelim = this.chapter.theme === 'prelim';
      const rooftop = this.chapter.theme === 'rooftop';
      ctx.imageSmoothingEnabled = false;""", 'drawTiles rooftop flag'),
    ("""          let key = 'tile:grass_0';
          if (prelim) {""",
     """          let key = 'tile:grass_0';
          if (rooftop) {
            // 第五章 · 屋顶决战：外圈 R = 紫色结界砖，内侧 S = 灰蓝屋瓦
            key = code === 'R' ? ('tile:roof_edge_' + ((h + frame) % 2)) : ('tile:roof_tile_' + (h % 2));
          } else if (prelim) {""", 'drawTiles rooftop branch'),

    # drawWeather rooftop
    ("""      } else if (theme === 'prelim') {
        // 预选赛 · 两层竞技场（虚拟地图 cols×rows 格，随视野整体缩放）：""",
     rooftop_weather + """
        // 预选赛 · 两层竞技场（虚拟地图 cols×rows 格，随视野整体缩放）：""", 'drawWeather rooftop'),
])
print('check leftover:', 'rooftop_weather inserted')
