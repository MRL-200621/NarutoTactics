# -*- coding: utf-8 -*-
"""从 index.html（玩法 Demo）生成 board_play.html（棋盘课桌美术 + 完整玩法）。"""
import io

ROOT = 'D:/NarutoTactics/work/exam_demo/'
s = io.open(ROOT + 'index.html', encoding='utf-8').read()
board_css = io.open(ROOT + 'board_css.txt', encoding='utf-8').read()
board_build = io.open(ROOT + 'board_build.js.txt', encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:100]
    s = s.replace(a, b, 1)


# ---------- title ----------
rep('<title>中忍考试 · 第一场 笔试 — 玩法 Demo</title>',
    '<title>中忍考试 · 第一场 笔试 — 棋盘课桌版 Demo</title>', 'title')

# ---------- title pill css ----------
rep("  .titleblock .sub { font-size: 12px; color: #aab3cf; letter-spacing: 1px; }",
    "  .titleblock .sub { font-size: 12px; color: #aab3cf; letter-spacing: 1px; }\n"
    "  .mock-pill {\n"
    "    font-size: 11px; color: #1c1205; background: linear-gradient(#f0c36a,#c9922f);\n"
    "    padding: 2px 10px; border-radius: 10px; letter-spacing: 1px; font-weight: 700;\n"
    "    align-self: center;\n"
    "  }", 'pill css')

# ---------- seat panel css -> board classroom css ----------
i0 = s.index('  #seatGrid { margin-top: 6px;')
i1 = s.index('  /* ---------- side panel ---------- */', i0)
s = s[:i0] + board_css + s[i1:]

# ---------- panel sizing ----------
rep("""  #seatPanel {
    position: absolute; left: 18px; top: 74px; width: 826px; height: 630px;
    padding: 10px 14px 12px 14px; z-index: 4;
  }
  #seatPanel .panel-head {
    display: flex; justify-content: space-between; align-items: center;
    height: 24px; font-size: 13px; color: #e8d9b0; letter-spacing: 1px;
  }""",
"""  #seatPanel {
    position: absolute; left: 18px; top: 74px; width: 860px; height: 632px;
    padding: 10px 14px 12px 14px; z-index: 4;
  }
  #seatPanel .panel-head {
    display: flex; justify-content: space-between; align-items: center;
    height: 24px; margin-bottom: 4px; font-size: 13px; color: #e8d9b0; letter-spacing: 1px;
  }""", 'seatPanel size')

rep("""  #sidePanel {
    position: absolute; left: 856px; top: 74px; width: 406px; height: 630px; z-index: 4;
    display: flex; flex-direction: column; gap: 8px;
  }
  #qCard { height: 304px; padding: 12px 14px; position: relative; overflow: hidden; }""",
"""  #sidePanel {
    position: absolute; left: 890px; top: 74px; width: 372px; height: 632px; z-index: 4;
    display: flex; flex-direction: column; gap: 8px;
  }
  #qCard { height: 298px; padding: 11px 13px; position: relative; overflow: hidden; }""", 'sidePanel size')

rep("""  #qText {
    margin: 7px 0 8px; font-size: 17.5px; line-height: 1.48; min-height: 78px;""",
"""  #qText {
    margin: 6px 0 6px; font-size: 17px; line-height: 1.44; min-height: 74px;""", 'qText size')

rep("""  .opt {
    display: flex; align-items: center; gap: 8px;
    padding: 4px 8px; border-radius: 6px; font-size: 13px; line-height: 1.25;""",
"""  .opt {
    display: flex; align-items: center; gap: 8px;
    padding: 3px 7px; border-radius: 6px; font-size: 12.5px; line-height: 1.25;""", 'opt size')

rep("  #answerState { margin-top: 6px; font-size: 11.5px; color: #8e98b8; min-height: 16px; }",
    "  #answerState { margin-top: 5px; font-size: 11px; color: #8e98b8; min-height: 15px; }", 'answerState size')

rep("""  #actionCard { flex: 1; padding: 11px 14px 10px; display: flex; flex-direction: column; min-height: 0; }
  .actor { display: flex; align-items: center; gap: 6px; margin-top: 7px; }
  .actor-ava {
    width: 38px; height: 38px; border-radius: 50%; overflow: hidden; flex-shrink: 0;
    border: 1px solid rgba(240,195,106,.55); background: #1a2036;
  }
  .actor-ava img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .actor-main { width: 44px; flex-shrink: 0; line-height: 1.15; }
  .actor-name { font-size: 12.5px; color: #f2e7c8; }
  .actor-role { font-size: 9px; color: #8894b6; margin-top: 2px; }
  .actor-btns { flex: 1; display: flex; gap: 5px; min-width: 0; }
  .act-btn {
    flex: 1; min-width: 0; min-height: 42px; padding: 3px 4px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
    border-radius: 7px; border: 1px solid rgba(140,155,205,.45);
    background: rgba(38,46,78,.78); color: #eaedf9; cursor: pointer;
    font-family: inherit; font-size: 12px; line-height: 1.15; transition: all .15s ease;
  }
  .act-btn small { font-size: 9px; color: #95a1c4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }""",
"""  #actionCard { flex: 1; padding: 10px 12px 9px; display: flex; flex-direction: column; min-height: 0; }
  .actor { display: flex; align-items: center; gap: 5px; margin-top: 6px; }
  .actor-ava {
    width: 34px; height: 34px; border-radius: 50%; overflow: hidden; flex-shrink: 0;
    border: 1px solid rgba(240,195,106,.55); background: #1a2036;
  }
  .actor-ava img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .actor-main { width: 38px; flex-shrink: 0; line-height: 1.15; }
  .actor-name { font-size: 12px; color: #f2e7c8; }
  .actor-role { font-size: 8.5px; color: #8894b6; margin-top: 2px; }
  .actor-btns { flex: 1; display: flex; gap: 4px; min-width: 0; }
  .act-btn {
    flex: 1; min-width: 0; min-height: 40px; padding: 3px 3px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
    border-radius: 7px; border: 1px solid rgba(140,155,205,.45);
    background: rgba(38,46,78,.78); color: #eaedf9; cursor: pointer;
    font-family: inherit; font-size: 11.5px; line-height: 1.15; transition: all .15s ease;
  }
  .act-btn small { font-size: 8.5px; color: #95a1c4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }""", 'action sizing')

rep("""  #gazeInfo {
    margin-top: auto; padding-top: 6px; border-top: 1px dashed rgba(255,255,255,.13);
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    font-size: 11px; color: #c8d0e6; letter-spacing: .2px;
  }""",
"""  #gazeInfo {
    margin-top: auto; padding-top: 5px; border-top: 1px dashed rgba(255,255,255,.13);
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    font-size: 10.5px; color: #c8d0e6; letter-spacing: .2px;
  }""", 'gazeInfo sizing')

# ---------- HTML ----------
rep("""        <div class="titleblock">
          <h1>中忍考试 · 第一场</h1>
          <span class="sub">笔试 —— 森乃伊比喜</span>
        </div>""",
"""        <div class="titleblock">
          <h1>中忍考试 · 第一场</h1>
          <span class="sub">笔试 —— 森乃伊比喜</span>
          <span class="mock-pill">棋盘课桌版</span>
        </div>""", 'topbar pill')

rep("""        <div class="panel-head">
          <span>考场座位表</span>
          <div class="legend">""",
"""        <div class="panel-head">
          <span>考场棋盘 · 12×9 课桌视图</span>
          <div class="legend">""", 'panel head')

rep("        <div id=\"seatGrid\"></div>",
"""        <div id="seatGrid">
          <div id="podium">
            <div id="blackboard">中 忍 考 试 · 第 一 场 笔 试<small>第十题：？</small></div>
            <div id="ibikiWrap">
              <div id="ibikiAva"><img src="../../assets/img/portraits/ibiki.png" alt="森乃伊比喜"></div>
              <div id="ibikiText"><b>森乃伊比喜</b><span>第一场主考官</span><em>立绘圆框 · 无待机动画</em></div>
            </div>
            <div id="eyeBadge">👁 正在扫视：第 1 排</div>
          </div>
          <div id="rows"></div>
        </div>""", 'seatGrid markup')

# ---------- JS data ----------
rep("""  const NAMES = {
    hinata: '日向雏田', shino: '油女志乃', kiba: '犬冢牙', shikamaru: '奈良鹿丸', ino: '山中井野',
    sakura: '春野樱', choji: '秋道丁次', sasuke: '宇智波佐助', kabuto: '药师兜', lee: '李洛克',
    neji: '日向宁次', dosu: '托斯·砧', naruto: '漩涡鸣人', zaku: '萨克·镫', kin: '金·槌',
    sound_ninja: '音忍考生', gaara: '我爱罗', temari: '手鞠', kankuro: '勘九郎', mist_ninja: '雾隐考生',
  };
  const ROWS = [
    ['hinata', 'shino', 'kiba', 'shikamaru', 'ino'],
    ['sakura', 'choji', 'sasuke', 'lee', 'kabuto'],
    ['neji', 'dosu', 'naruto', 'zaku', 'kin'],
    ['sound_ninja', 'gaara', 'temari', 'kankuro', 'mist_ninja'],
  ];""",
"""  const NAMES = {
    hinata: '日向雏田', shino: '油女志乃', kiba: '犬冢牙', shikamaru: '奈良鹿丸', ino: '山中井野',
    sakura: '春野樱', choji: '秋道丁次', sasuke: '宇智波佐助', lee: '李洛克', kabuto: '药师兜',
    neji: '日向宁次', dosu: '托斯·砧', naruto: '漩涡鸣人', zaku: '萨克·镫', kin: '金·槌',
    sound_ninja: '音忍考生', gaara: '我爱罗', temari: '手鞠', kankuro: '勘九郎', mist_ninja: '雾隐考生',
  };
  /* 待机条每帧原始像素尺寸（来自 js/assetmeta.js；用于裁切第 1 帧，不缩放源素材）；
     药师兜使用用户提供的 zhan.png（仅裁掉透明边 → kabuto_zhan.png，26×67） */
  const IDLE = {
    naruto: { w: 42, h: 46 }, sasuke: { w: 34, h: 44 }, sakura: { w: 32, h: 47 },
    hinata: { w: 36, h: 48 }, shino: { w: 30, h: 59 }, kiba: { w: 44, h: 54 },
    shikamaru: { w: 34, h: 59 }, ino: { w: 28, h: 54 }, choji: { w: 38, h: 59 },
    lee: { w: 32, h: 50 }, neji: { w: 42, h: 54 }, dosu: { w: 45, h: 51 },
    zaku: { w: 46, h: 55 }, kin: { w: 39, h: 57 }, gaara: { w: 34, h: 58 },
    temari: { w: 70, h: 62 }, kankuro: { w: 62, h: 62 }, kabuto: { w: 26, h: 67 },
    mist_ninja: { w: 52, h: 68 }, sound_ninja: { w: 42, h: 56 },
  };
  const ROWS = [
    ['hinata', 'shino', 'kiba', 'shikamaru', 'ino'],
    ['sakura', 'choji', 'sasuke', 'lee', 'kabuto'],
    ['neji', 'dosu', 'naruto', 'zaku', 'kin'],
    ['sound_ninja', 'gaara', 'temari', 'kankuro', 'mist_ninja'],
  ];""", 'names rows idle')

# ---------- JS DOM refs ----------
rep("  const seatGrid = document.getElementById('seatGrid');",
    "  const seatGrid = document.getElementById('seatGrid');\n"
    "  const rowsEl = document.getElementById('rows');\n"
    "  const eyeBadge = document.getElementById('eyeBadge');", 'dom refs')

# ---------- JS buildSeats -> board build ----------
i0 = s.index('  function buildSeats() {')
i1 = s.index('\n  /* ============================================================\n     小工具', i0)
s = s[:i0] + board_build + s[i1:]

# ---------- renderExam: eye badge ----------
rep("""    const evObj = state.eventId ? EXAM_EVENTS.find(e => e.id === state.eventId) : null;
    document.querySelectorAll('.seat').forEach(el => {
      const isK = !!(k && Number(el.dataset.row) === k.row && Number(el.dataset.col) === k.col);
      el.classList.toggle('knower', isK);
      el.classList.toggle('watched', isK && watched);
      el.classList.toggle('eventing', !!(evObj && evObj.seat === el.dataset.key));
    });""",
"""    const evObj = state.eventId ? EXAM_EVENTS.find(e => e.id === state.eventId) : null;
    document.querySelectorAll('.seat').forEach(el => {
      const isK = !!(k && Number(el.dataset.row) === k.row && Number(el.dataset.col) === k.col);
      el.classList.toggle('knower', isK);
      el.classList.toggle('watched', isK && watched);
      el.classList.toggle('eventing', !!(evObj && evObj.seat === el.dataset.key));
    });
    eyeBadge.textContent = state.gazeRow < 0 ? '👁 视线被虫群遮挡' : '👁 正在扫视：第 ' + (state.gazeRow + 1) + ' 排';""", 'eye badge update')

io.open(ROOT + 'board_play.html', 'w', encoding='utf-8').write(s)
print('board_play.html written', len(s), 'chars')
