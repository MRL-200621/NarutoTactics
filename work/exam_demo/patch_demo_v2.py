# -*- coding: utf-8 -*-
"""笔试 Demo v2：药师兜、手动选答案、优等生次数、10 秒倒计时+滴答+压力演出、考场随机事件。"""
import io

P = 'D:/NarutoTactics/work/exam_demo/index.html'
s = io.open(P, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:120]
    s = s.replace(a, b, 1)


# ---------------- CSS additions ----------------
css_add = r'''
  /* ---------- v2：每题倒计时 / 倒数压力演出 / 选项选择 / 考场随机事件 ---------- */
  .timer-cluster { display: flex; align-items: center; gap: 10px; }
  #qTimerChip {
    display: flex; align-items: center; gap: 8px; height: 44px;
    padding: 4px 12px 4px 8px; border-radius: 10px;
    background: rgba(0,0,0,.38); border: 1px solid rgba(240,195,106,.32);
    transition: border-color .2s, background .2s, box-shadow .2s;
  }
  .qt-ring {
    width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0; position: relative;
    display: flex; align-items: center; justify-content: center;
    background: conic-gradient(#f0c36a calc(var(--p, 1) * 360deg), rgba(255,255,255,.13) 0);
  }
  .qt-ring::before { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: #0b0e18; }
  .qt-ring span { position: relative; z-index: 1; font-size: 13px; line-height: 1; color: #f0c36a; }
  .qt-body { line-height: 1.1; }
  .qt-label { font-size: 9px; letter-spacing: 1px; color: #b9c0d6; }
  .qt-time { display: flex; align-items: baseline; gap: 2px; margin-top: 1px; }
  .qt-time b {
    display: inline-block; font-family: Consolas, "Courier New", monospace;
    font-size: 18px; color: #ffecb8; line-height: 1; min-width: 46px;
  }
  .qt-time small { font-size: 10px; color: #aab3cf; }
  #qTimerChip.urgent {
    border-color: #ff6b6b; background: rgba(70,12,16,.78);
    box-shadow: 0 0 18px rgba(255,60,60,.45); animation: timerPulse .55s ease-in-out infinite;
  }
  #qTimerChip.urgent .qt-ring { background: conic-gradient(#ff4d4d calc(var(--p, 1) * 360deg), rgba(255,255,255,.13) 0); }
  #qTimerChip.urgent .qt-ring span { color: #ff9b9b; }
  #qTimerChip.urgent .qt-time b { color: #ff9b9b; }
  #qTimerChip.urgent .qt-label { color: #ffb3b3; }
  #qTimerNum.tickpulse { animation: tickNum .22s ease; }
  #stage.urgent #qTimerNum.tickpulse { animation: tickNumUrgent .22s ease; }
  @keyframes tickNum { 0% { transform: scale(1.22); } 100% { transform: scale(1); } }
  @keyframes tickNumUrgent { 0% { transform: scale(1.4); color: #ff6060; } 100% { transform: scale(1); } }
  @keyframes timerPulse { 0%,100% { box-shadow: 0 0 12px rgba(255,60,60,.35); } 50% { box-shadow: 0 0 26px rgba(255,60,60,.75); } }

  #pressure {
    position: absolute; inset: 0; pointer-events: none; z-index: 36; opacity: 0;
    transition: opacity .25s ease;
    background: radial-gradient(ellipse at center, rgba(255,40,40,0) 50%, rgba(255,25,25,.34) 100%);
    box-shadow: inset 0 0 110px rgba(255,20,20,.6);
  }
  #stage.urgent #pressure { opacity: 1; animation: pressurePulse .55s ease-in-out infinite; }
  @keyframes pressurePulse { 0%,100% { opacity: .5; } 50% { opacity: 1; } }
  #stage.urgent #qCard { border-color: rgba(255,95,95,.82); box-shadow: 0 0 26px rgba(255,60,60,.35), inset 0 0 30px rgba(255,40,40,.08); }
  #stage.urgent #bg { filter: brightness(.5) saturate(1.05); }
  #bg { transition: filter .3s ease; }

  /* 选项可点击作答 */
  button.opt { font-family: inherit; text-align: left; width: 100%; cursor: pointer; }
  button.opt:hover { background: rgba(255,255,255,.06); border-color: rgba(240,195,106,.35); }
  .opt.selected:not(.correct) {
    color: #ffe9bd; background: rgba(240,195,106,.13); border-color: rgba(240,195,106,.72);
    box-shadow: 0 0 10px rgba(240,195,106,.16);
  }
  .opt.selected:not(.correct) .k { color: #ffe08a; }
  .opt.selected:not(.correct)::after { content: "已选"; margin-left: auto; font-size: 10px; color: #ffd87a; font-weight: 400; }
  .opt.correct::after { content: "✓"; }

  /* 考场随机事件 */
  #eventBanner {
    position: absolute; left: 50%; bottom: 6px; transform: translate(-50%, 10px); z-index: 30;
    display: flex; align-items: center; gap: 8px; max-width: 94%;
    padding: 7px 16px 7px 10px; border-radius: 22px;
    background: rgba(8,12,24,.95); border: 1px solid rgba(130,215,255,.65);
    box-shadow: 0 8px 26px rgba(0,0,0,.55), 0 0 20px rgba(90,190,255,.22);
    opacity: 0; pointer-events: none; transition: opacity .22s ease, transform .22s ease;
  }
  #eventBanner.show { opacity: 1; transform: translate(-50%, 0); }
  #eventBanner .ev-tag {
    flex-shrink: 0; font-size: 9px; letter-spacing: 2px; color: #0b1622; font-weight: 700;
    background: linear-gradient(#a8e2ff, #5cb2e6); padding: 3px 8px; border-radius: 12px;
  }
  #eventBanner .ev-badge { flex-shrink: 0; font-size: 11px; color: #9ee2ff; font-weight: 700; }
  #eventBanner .ev-text { font-size: 12px; color: #eaf5ff; line-height: 1.35; }
  .seat.eventing {
    border-color: rgba(150,220,255,.85) !important;
    box-shadow: 0 0 22px rgba(100,200,255,.42), inset 0 0 18px rgba(100,200,255,.12) !important;
  }
  .r-stats { gap: 26px; }
  .stat { min-width: 84px; }
'''
rep('</style>', css_add + '</style>', 'css add')

# ---------------- HTML topbar timer + pressure + event banner ----------------
rep('''        <div id="clock">45:00</div>''',
'''        <div class="timer-cluster">
          <div id="clock">45:00</div>
          <div id="qTimerChip">
            <div class="qt-ring" id="qtRing"><span>⏱</span></div>
            <div class="qt-body">
              <div class="qt-label">本题倒计时</div>
              <div class="qt-time"><b id="qTimerNum">10.0</b><small>秒</small></div>
            </div>
          </div>
        </div>''', 'topbar timer')

rep('''    <div id="flash"></div>''',
'''    <div id="pressure"></div>
    <div id="flash"></div>''', 'pressure div')

rep('''        <div id="seatGrid"></div>''',
'''        <div id="eventBanner"><span class="ev-tag">考场插曲</span><span class="ev-badge" id="evBadge"></span><span class="ev-text" id="evText"></span></div>
        <div id="seatGrid"></div>''', 'event banner markup')

# ---------------- rows / names: 白 → 药师兜 ----------------
rep("""    sakura: '春野樱', choji: '秋道丁次', sasuke: '宇智波佐助', tenten: '天天', lee: '李洛克',""",
    """    sakura: '春野樱', choji: '秋道丁次', sasuke: '宇智波佐助', kabuto: '药师兜', lee: '李洛克',""", 'names kabuto')
rep("""    ['sakura', 'choji', 'sasuke', 'tenten', 'lee'],""",
    """    ['sakura', 'choji', 'sasuke', 'lee', 'kabuto'],""", 'rows kabuto')

# ---------------- state block ----------------
rep('''  const state = {
    phase: 'exam',         // exam | tenth | over
    round: 0,
    suspicion: 0,
    correct: 0,
    blank: 0,
    known: false,
    acted: { sasuke: false, sakura: false, naruto: false },
    cd: 0,                 // 小樱「优等生」冷却（剩余题数）
    gazeRow: 0,
    knower: null,
    busy: false,
  };
  let remainVal = 88;
  let remainTarget = 88;
  let remainTimer = null;
  let toastTimer = null;''',
'''  const state = {
    phase: 'exam',         // exam | tenth | over
    round: 0,
    suspicion: 0,
    correct: 0,
    wrong: 0,
    blank: 0,
    known: false,
    selected: null,        // 当前选中的选项（玩家自选 / 得到答案后自动填入）
    acted: { sasuke: false, sakura: false, naruto: false },
    cd: 0,                 // 小樱「优等生」冷却（剩余题数）
    studyLeft: 3,          // 小樱「优等生」整场可用次数
    gazeRow: 0,
    knower: null,
    busy: false,
    eventId: null,         // 本题触发的考场插曲
    lastEventId: null,
    eventsSeen: 0,
  };
  const QUESTION_TIME = 10;       // 每题限时（秒）
  const STUDY_USES = 3;           // 小樱「优等生」整场次数上限
  let remainVal = 88;
  let remainTarget = 88;
  let remainTimer = null;
  let toastTimer = null;
  let eventBannerTimer = null;
  let tickCount = 0;
  let tickAudioCtx = null;
  const qTimer = { active: false, deadline: 0, remain: QUESTION_TIME, lastSec: 0, raf: null };''', 'state block')

# ---------------- DOM refs ----------------
rep('''  const clock = document.getElementById('clock');
  const pips = document.getElementById('pips');''',
'''  const clock = document.getElementById('clock');
  const qTimerChip = document.getElementById('qTimerChip');
  const qTimerNum = document.getElementById('qTimerNum');
  const qtRing = document.getElementById('qtRing');
  const pips = document.getElementById('pips');
  const eventBanner = document.getElementById('eventBanner');
  const evBadge = document.getElementById('evBadge');
  const evText = document.getElementById('evText');''', 'dom timer refs')

# ---------------- helper functions: events + timer (insert before 考试主循环) ----------------
helper = r'''  /* ============================================================
     考场随机事件（方案 C）
     ============================================================ */
  const EXAM_EVENTS = [
    { id: 'hinata', seat: 'hinata', badge: '雏田·白眼', weight: 1.2,
      text: '雏田悄悄开启白眼，隔着过道朝你比了个口型——答案看清了！',
      apply: function () { acquireAnswer(); } },
    { id: 'kabuto', seat: 'kabuto', badge: '药师兜·递答案', weight: 1.2,
      text: '药师兜推了推眼镜，不动声色地把草稿纸往你这边挪了挪——答案到手。',
      apply: function () { acquireAnswer(); } },
    { id: 'kiba', seat: 'kiba', badge: '赤丸·传纸条', weight: 1,
      text: '赤丸叼着纸条窜过走道，伊比喜的视线被引向了第 1 排！',
      apply: function () { state.gazeRow = 0; } },
    { id: 'shikamaru', seat: 'shikamaru', badge: '鹿丸·麻烦死了', weight: 1,
      text: '鹿丸趴在桌上叹气「麻烦死了……」，监考视线扫向了第 2 排。',
      apply: function () { state.gazeRow = 1; } },
    { id: 'choji', seat: 'choji', badge: '丁次·薯片咔嚓', weight: 1,
      text: '咔嚓——丁次的薯片袋响了一声，监考视线立刻转向第 3 排。',
      apply: function () { state.gazeRow = 2; } },
    { id: 'shino', seat: 'shino', badge: '志乃·虫群遮视线', weight: 1,
      text: '志乃的寄坏虫聚在灯下，监考视线被遮住了——本题不会有人盯你！',
      apply: function () { state.gazeRow = -1; } },
  ];
  function pickEvent() {
    // 第一题不触发（先熟悉规则）；之后约 45% 概率，若前 4 题都没出现则第 5 题必出一次
    if (state.round === 0) return null;
    const force = (state.round === 4 && state.eventsSeen === 0);
    if (!force && Math.random() > 0.45) return null;
    let pool = EXAM_EVENTS.filter(e => e.id !== state.lastEventId);
    if (!pool.length) pool = EXAM_EVENTS;
    const total = pool.reduce((a, e) => a + (e.weight || 1), 0);
    let r = Math.random() * total;
    for (const ev of pool) { r -= (ev.weight || 1); if (r <= 0) return ev; }
    return pool[0];
  }
  function applyEvent(ev) {
    state.eventId = ev.id;
    state.eventsSeen++;
    state.lastEventId = ev.id;
    ev.apply();
    if (eventBanner) {
      evBadge.textContent = ev.badge;
      evText.textContent = ev.text;
      eventBanner.classList.add('show');
      clearTimeout(eventBannerTimer);
      eventBannerTimer = setTimeout(() => { eventBanner.classList.remove('show'); }, 3600);
    }
    playEventSound();
  }
  function hideEventBanner() {
    if (!eventBanner) return;
    eventBanner.classList.remove('show');
    clearTimeout(eventBannerTimer);
  }
  function acquireAnswer() {
    state.known = true;
    state.selected = QUESTIONS[state.round].ans;
  }

  /* ============================================================
     每题倒计时（10 秒）+ 滴答声 + 紧迫演出
     ============================================================ */
  function ensureTickAudio() {
    try {
      if (!tickAudioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) tickAudioCtx = new AC();
      }
      if (tickAudioCtx && tickAudioCtx.state === 'suspended') tickAudioCtx.resume();
    } catch (e) {}
  }
  function tickBeep(freq, dur, type, when, gain, slideTo) {
    if (!tickAudioCtx || tickAudioCtx.state !== 'running') return;
    try {
      const t = tickAudioCtx.currentTime;
      const o = tickAudioCtx.createOscillator(), g = tickAudioCtx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t + when);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + when + dur);
      g.gain.setValueAtTime(0.0001, t + when);
      g.gain.exponentialRampToValueAtTime(gain, t + when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + when + dur);
      o.connect(g); g.connect(tickAudioCtx.destination);
      o.start(t + when); o.stop(t + when + dur + 0.02);
    } catch (e) {}
  }
  function playTickSound(urgent) {
    tickCount++;
    stage.dataset.ticks = String(tickCount);
    if (urgent) {
      tickBeep(1480, 0.045, 'square', 0, 0.085);
      tickBeep(990, 0.035, 'square', 0.075, 0.05);
    } else {
      // 每秒「滴—答」两声，类似老式考场挂钟
      tickBeep(1180, 0.03, 'square', 0, 0.055);
      tickBeep(820, 0.028, 'triangle', 0.055, 0.04);
    }
  }
  function playTimeUpSound() {
    tickBeep(740, 0.5, 'sawtooth', 0, 0.12, 160);
    tickBeep(300, 0.35, 'square', 0.05, 0.08, 110);
  }
  function playEventSound() {
    tickBeep(660, 0.06, 'sine', 0, 0.05);
    tickBeep(880, 0.08, 'sine', 0.06, 0.045);
  }
  function pulseTimer() {
    if (!qTimerNum) return;
    qTimerNum.classList.remove('tickpulse');
    void qTimerNum.offsetWidth;
    qTimerNum.classList.add('tickpulse');
  }
  function updateQuestionTimer() {
    const p = Math.max(0, Math.min(1, qTimer.remain / QUESTION_TIME));
    if (qtRing) qtRing.style.setProperty('--p', p.toFixed(3));
    if (qTimerNum) qTimerNum.textContent = qTimer.remain.toFixed(1);
    const urgent = qTimer.active && qTimer.remain <= 3.001;
    if (qTimerChip) qTimerChip.classList.toggle('urgent', urgent);
    if (stage) stage.classList.toggle('urgent', urgent);
  }
  function stopQuestionTimer() {
    qTimer.active = false;
    if (qTimer.raf) { cancelAnimationFrame(qTimer.raf); qTimer.raf = null; }
    if (qTimerChip) qTimerChip.classList.remove('urgent');
    if (stage) stage.classList.remove('urgent');
  }
  function questionTimerFrame() {
    if (!qTimer.active) return;
    const remain = Math.max(0, (qTimer.deadline - performance.now()) / 1000);
    qTimer.remain = remain;
    const sec = Math.ceil(remain - 1e-6);
    if (sec !== qTimer.lastSec && sec >= 1 && sec <= QUESTION_TIME) {
      qTimer.lastSec = sec;
      playTickSound(sec <= 3);
      pulseTimer();
    }
    updateQuestionTimer();
    if (remain <= 0) { onQuestionTimeout(); return; }
    qTimer.raf = requestAnimationFrame(questionTimerFrame);
  }
  function startQuestionTimer() {
    stopQuestionTimer();
    qTimer.active = true;
    qTimer.remain = QUESTION_TIME;
    qTimer.deadline = performance.now() + QUESTION_TIME * 1000;
    qTimer.lastSec = QUESTION_TIME + 1;
    updateQuestionTimer();
    qTimer.raf = requestAnimationFrame(questionTimerFrame);
  }
  function onQuestionTimeout() {
    if (!qTimer.active || state.phase !== 'exam' || state.busy) return;
    qTimer.active = false;
    if (qTimer.raf) { cancelAnimationFrame(qTimer.raf); qTimer.raf = null; }
    if (qTimerChip) qTimerChip.classList.remove('urgent');
    if (stage) stage.classList.remove('urgent');
    playTimeUpSound();
    flashRed();
    shakeStage();
    submitQuestion(true);
  }

'''
rep('''  /* ============================================================
     考试主循环
     ============================================================ */''',
    helper + '''  /* ============================================================
     考试主循环
     ============================================================ */''', 'helpers insert')

# ---------------- newRound ----------------
rep('''  function newRound() {
    state.known = false;
    state.acted = { sasuke: false, sakura: false, naruto: false };
    state.busy = false;
    if (state.cd > 0) state.cd--;
    state.gazeRow = Math.floor(Math.random() * 4);
    const cands = ALL_SEATS.filter(s => !s.team);
    state.knower = cands[Math.floor(Math.random() * cands.length)];
    renderExam();
  }''',
'''  function newRound() {
    state.known = false;
    state.selected = null;
    state.acted = { sasuke: false, sakura: false, naruto: false };
    state.busy = false;
    state.eventId = null;
    if (state.cd > 0) state.cd--;
    state.gazeRow = Math.floor(Math.random() * 4);
    const cands = ALL_SEATS.filter(s => !s.team);
    state.knower = cands[Math.floor(Math.random() * cands.length)];
    hideEventBanner();
    const ev = pickEvent();
    if (ev) applyEvent(ev);
    renderExam();
    startQuestionTimer();
  }''', 'newRound')

# ---------------- renderExam: options + answerState + seats(eventing) + gaze(-1) + study uses + submit text ----------------
rep('''    opts.innerHTML = q.opts.map((t, i) => {
      const cls = 'opt' + (state.known && i === q.ans ? ' correct' : '');
      return '<div class="' + cls + '"><span class="k">' + 'ABCD'[i] + '</span><span>' + t + '</span></div>';
    }).join('');
    if (state.known) {
      answerState.innerHTML = '<span class="ok">✓ 已得到答案：' + 'ABCD'[q.ans] + ' · 提交本题即可答对</span>';
    } else {
      answerState.innerHTML = '<span>尚未得到答案 · 可直接提交留白，或让小樱使用「优等生」</span>';
    }''',
'''    opts.innerHTML = q.opts.map((t, i) => {
      let cls = 'opt';
      if (state.known && i === q.ans) cls += ' correct';
      if (state.selected === i) cls += ' selected';
      return '<button type="button" class="' + cls + '" data-i="' + i + '"><span class="k">' + 'ABCD'[i] + '</span><span>' + t + '</span></button>';
    }).join('');
    if (state.known) {
      answerState.innerHTML = '<span class="ok">✓ 已得到答案：' + 'ABCD'[q.ans] +
        (state.selected === q.ans ? '（已自动选中）' : '（当前所选：' + (state.selected == null ? '无' : 'ABCD'[state.selected]) + '）') + '</span>';
    } else if (state.selected != null) {
      answerState.innerHTML = '<span class="ok">已选：' + 'ABCD'[state.selected] + ' · 提交即按此作答（也可继续用技能确认答案）</span>';
    } else {
      answerState.innerHTML = '<span>尚未得到答案 · 可点选项自己作答，或直接提交留白</span>';
    }''', 'opts render')

rep('''    document.querySelectorAll('.seat').forEach(el => {
      const isK = !!(k && Number(el.dataset.row) === k.row && Number(el.dataset.col) === k.col);
      el.classList.toggle('knower', isK);
      el.classList.toggle('watched', isK && watched);
    });''',
'''    const evObj = state.eventId ? EXAM_EVENTS.find(e => e.id === state.eventId) : null;
    document.querySelectorAll('.seat').forEach(el => {
      const isK = !!(k && Number(el.dataset.row) === k.row && Number(el.dataset.col) === k.col);
      el.classList.toggle('knower', isK);
      el.classList.toggle('watched', isK && watched);
      el.classList.toggle('eventing', !!(evObj && evObj.seat === el.dataset.key));
    });''', 'seat eventing')

rep('''    // 小樱：优等生
    const studyBlocked = state.acted.sakura || state.cd > 0;
    btnSakuraStudy.disabled = done || studyBlocked;
    btnSakuraStudy.classList.toggle('done', state.acted.sakura && !state.known);
    if (state.cd > 0) noteSakuraStudy.textContent = '冷却中 · 隔题可用';
    else if (state.acted.sakura && !state.known) noteSakuraStudy.textContent = '已行动';
    else if (state.known) noteSakuraStudy.textContent = '答案已到手';
    else noteSakuraStudy.textContent = '直接答对本题';''',
'''    // 小樱：优等生（冷却 1 题 + 整场 3 次上限）
    const studyBlocked = state.acted.sakura || state.cd > 0 || state.studyLeft <= 0;
    btnSakuraStudy.disabled = done || studyBlocked;
    btnSakuraStudy.classList.toggle('done', state.acted.sakura && !state.known);
    if (state.known) noteSakuraStudy.textContent = '答案已到手';
    else if (state.studyLeft <= 0) noteSakuraStudy.textContent = '次数用尽（0/' + STUDY_USES + '）';
    else if (state.cd > 0) noteSakuraStudy.textContent = '冷却中 · 剩 ' + state.studyLeft + ' 次';
    else if (state.acted.sakura) noteSakuraStudy.textContent = '已行动';
    else noteSakuraStudy.textContent = '直接答对 · 剩 ' + state.studyLeft + ' 次';''', 'study limit ui')

rep('''    // 底部视线提示
    gazeLeft.textContent = '👁 监考视线：第 ' + (state.gazeRow + 1) + ' 排';''',
'''    // 底部视线提示
    gazeLeft.textContent = state.gazeRow < 0 ? '👁 监考视线：被虫群遮挡' : '👁 监考视线：第 ' + (state.gazeRow + 1) + ' 排';''', 'gaze -1')

rep('''    // 提交按钮
    submitBtn.disabled = locked;
    submitBtn.textContent = state.known ? '提交本题 →（已得答案）' : '提交本题 →（留白）';
  }''',
'''    // 提交按钮
    submitBtn.disabled = locked;
    if (state.busy) submitBtn.textContent = '交卷中…';
    else if (state.known) submitBtn.textContent = '提交本题 →（已得答案）';
    else if (state.selected != null) submitBtn.textContent = '提交本题 →（已选 ' + 'ABCD'[state.selected] + '）';
    else submitBtn.textContent = '提交本题 →（留白）';
  }

  function selectOption(i) {
    if (state.phase !== 'exam' || state.busy) return;
    if (!(i >= 0 && i < 4)) return;
    state.selected = i;
    renderExam();
  }''', 'submit text + selectOption')

# ---------------- doAction ----------------
rep('''    if (kind === 'sakuraStudy' && (state.acted.sakura || state.cd > 0)) return;''',
    '''    if (kind === 'sakuraStudy' && (state.acted.sakura || state.cd > 0 || state.studyLeft <= 0)) return;''', 'study guard')
rep('''    if (kind === 'sasuke') {
      state.acted.sasuke = true;
      state.known = true;
      const watched = state.gazeRow === state.knower.row;
      if (watched) {
        state.suspicion++;
        flashRed();
        shakeStage();
        toast('写轮眼拷贝成功，但被伊比喜盯上了！违纪 +1（' + state.suspicion + ' / 5）', 'bad');
        renderExam();
        if (state.suspicion >= 5) {
          state.phase = 'over';
          setTimeout(() => showResult('fail', 'violation'), 850);
        }
        return;
      }
      toast('佐助：写轮眼·拷贝——答案到手了。', 'good');
    } else if (kind === 'sakuraStudy') {
      state.acted.sakura = true;
      state.cd = 2;
      state.known = true;
      toast('小樱：这题我会！（优等生）', 'good');''',
'''    if (kind === 'sasuke') {
      state.acted.sasuke = true;
      acquireAnswer();
      const watched = state.gazeRow === state.knower.row;
      if (watched) {
        state.suspicion++;
        flashRed();
        shakeStage();
        toast('写轮眼拷贝成功，但被伊比喜盯上了！违纪 +1（' + state.suspicion + ' / 5）', 'bad');
        renderExam();
        if (state.suspicion >= 5) {
          state.phase = 'over';
          stopQuestionTimer();
          setTimeout(() => showResult('fail', 'violation'), 850);
        }
        return;
      }
      toast('佐助：写轮眼·拷贝——答案到手了。', 'good');
    } else if (kind === 'sakuraStudy') {
      state.acted.sakura = true;
      state.cd = 2;
      state.studyLeft = Math.max(0, state.studyLeft - 1);
      acquireAnswer();
      toast('小樱：这题我会！（优等生 · 剩 ' + state.studyLeft + ' 次）', 'good');''', 'doAction study/sasuke')

# ---------------- submitQuestion ----------------
rep('''  function submitQuestion() {
    if (state.phase !== 'exam' || state.busy) return;
    state.busy = true;
    if (state.known) {
      state.correct++;
      toast('✓ 第 ' + (state.round + 1) + ' 题 正确！', 'good');
    } else {
      state.blank++;
      toast('第 ' + (state.round + 1) + ' 题 留白（鸣人：反正也不会……）', '');
    }
    renderExam();
    setTimeout(() => {
      state.busy = false;
      if (state.round >= QUESTIONS.length - 1) {
        startTenth();
      } else {
        state.round++;
        newRound();
      }
    }, 720);
  }''',
'''  function submitQuestion(auto) {
    if (state.phase !== 'exam' || state.busy) return;
    stopQuestionTimer();
    state.busy = true;
    const q = QUESTIONS[state.round];
    const prefix = auto ? '⏰ 时间到！自动交卷 · ' : '';
    if (state.selected != null) {
      if (state.selected === q.ans) {
        state.correct++;
        toast(prefix + '✓ 第 ' + (state.round + 1) + ' 题 正确（' + 'ABCD'[state.selected] + '）！', 'good');
      } else {
        state.wrong++;
        toast(prefix + '✗ 第 ' + (state.round + 1) + ' 题 答错了…（选 ' + 'ABCD'[state.selected] + '）', 'bad');
      }
    } else {
      state.blank++;
      toast(prefix + '第 ' + (state.round + 1) + ' 题 留白（鸣人：反正也不会……）', auto ? 'bad' : '');
    }
    renderExam();
    setTimeout(() => {
      if (state.phase !== 'exam') return;
      state.busy = false;
      if (state.round >= QUESTIONS.length - 1) {
        startTenth();
      } else {
        state.round++;
        newRound();
      }
    }, 720);
  }''', 'submitQuestion')

# ---------------- startTenth ----------------
rep('''  function startTenth() {
    state.phase = 'tenth';
    examScreen.classList.add('hidden');''',
'''  function startTenth() {
    state.phase = 'tenth';
    stopQuestionTimer();
    hideEventBanner();
    examScreen.classList.add('hidden');''', 'startTenth stop')

# ---------------- showResult stats ----------------
rep('''    state.phase = 'over';
    if (tenth.typeTimer) { clearInterval(tenth.typeTimer); tenth.typeTimer = null; }
    if (remainTimer) { clearInterval(remainTimer); remainTimer = null; }''',
'''    state.phase = 'over';
    stopQuestionTimer();
    hideEventBanner();
    if (tenth.typeTimer) { clearInterval(tenth.typeTimer); tenth.typeTimer = null; }
    if (remainTimer) { clearInterval(remainTimer); remainTimer = null; }''', 'showResult stop')

rep('''      rStats.innerHTML =
        '<div class="stat"><b>' + state.correct + ' / 10</b><span>答对题数</span></div>' +
        '<div class="stat"><b>' + state.suspicion + ' / 5</b><span>违纪次数</span></div>' +
        '<div class="stat"><b>' + state.blank + '</b><span>留白题数</span></div>';''',
'''      rStats.innerHTML =
        '<div class="stat"><b>' + state.correct + ' / 10</b><span>答对题数</span></div>' +
        '<div class="stat"><b>' + state.wrong + '</b><span>答错题数</span></div>' +
        '<div class="stat"><b>' + state.blank + '</b><span>留白题数</span></div>' +
        '<div class="stat"><b>' + state.suspicion + ' / 5</b><span>违纪次数</span></div>';''', 'fail stats')

rep('''      rStats.innerHTML =
        '<div class="stat"><b>' + state.correct + ' / 10</b><span>答对题数</span></div>' +
        '<div class="stat"><b>' + state.suspicion + ' / 5</b><span>违纪次数</span></div>' +
        '<div class="stat"><b>' + rank + '</b><span>笔试评价</span></div>';''',
'''      rStats.innerHTML =
        '<div class="stat"><b>' + state.correct + ' / 10</b><span>答对题数</span></div>' +
        '<div class="stat"><b>' + state.wrong + '</b><span>答错题数</span></div>' +
        '<div class="stat"><b>' + state.suspicion + ' / 5</b><span>违纪次数</span></div>' +
        '<div class="stat"><b>' + rank + '</b><span>笔试评价</span></div>';''', 'pass stats')

# ---------------- resetDemo ----------------
rep('''  function resetDemo() {
    resultOverlay.classList.remove('show');
    tenthScreen.classList.remove('show');
    examScreen.classList.remove('hidden');
    if (tenth.typeTimer) { clearInterval(tenth.typeTimer); tenth.typeTimer = null; }
    if (remainTimer) { clearInterval(remainTimer); remainTimer = null; }
    state.phase = 'exam';
    state.round = 0;
    state.suspicion = 0;
    state.correct = 0;
    state.blank = 0;
    state.cd = 0;
    state.busy = false;
    newRound();
  }''',
'''  function resetDemo() {
    stopQuestionTimer();
    hideEventBanner();
    resultOverlay.classList.remove('show');
    tenthScreen.classList.remove('show');
    examScreen.classList.remove('hidden');
    if (tenth.typeTimer) { clearInterval(tenth.typeTimer); tenth.typeTimer = null; }
    if (remainTimer) { clearInterval(remainTimer); remainTimer = null; }
    state.phase = 'exam';
    state.round = 0;
    state.suspicion = 0;
    state.correct = 0;
    state.wrong = 0;
    state.blank = 0;
    state.known = false;
    state.selected = null;
    state.cd = 0;
    state.studyLeft = STUDY_USES;
    state.busy = false;
    state.eventId = null;
    state.lastEventId = null;
    state.eventsSeen = 0;
    tickCount = 0;
    stage.dataset.ticks = '0';
    stage.classList.remove('urgent', 'shake');
    flashEl.classList.remove('on', 'white');
    newRound();
  }''', 'resetDemo')

# ---------------- event listeners ----------------
rep('''  btnSasuke.addEventListener('click', () => doAction('sasuke'));''',
'''  opts.addEventListener('click', (e) => {
    const el = e.target.closest ? e.target.closest('.opt') : null;
    if (el && el.dataset && el.dataset.i != null) selectOption(Number(el.dataset.i));
  });
  window.addEventListener('pointerdown', ensureTickAudio, true);
  btnSasuke.addEventListener('click', () => doAction('sasuke'));''', 'opts listener')

rep('''    if (state.phase === 'exam') {
      if (e.key === 'Enter') { e.preventDefault(); submitQuestion(); }
    } else if (state.phase === 'tenth') {''',
'''    if (state.phase === 'exam') {
      ensureTickAudio();
      if (e.key === 'Enter') { e.preventDefault(); submitQuestion(); }
      else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); selectOption(Number(e.key) - 1); }
    } else if (state.phase === 'tenth') {''', 'keydown v2')

# ---------------- init tick attr ----------------
rep('''  buildSeats();
  newRound();''',
'''  buildSeats();
  stage.dataset.ticks = '0';
  newRound();''', 'init')

io.open(P, 'w', encoding='utf-8').write(s)
print('index.html patched v2', len(s), 'chars')
