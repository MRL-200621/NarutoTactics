# -*- coding: utf-8 -*-
"""笔试 Demo v3：鸣人偷看 / 佐助双条件被发现 / Q8 题干括号 / 引导阶段（按钮高亮+文字，不计时）。"""
import io

P = 'D:/NarutoTactics/work/exam_demo/index.html'
s = io.open(P, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:120]
    s = s.replace(a, b, 1)


# ---------------- CSS ----------------
css_add = '''
  /* ---------- 引导阶段（按钮高亮 + 文字提示，不计时） ---------- */
  .tut-target {
    position: relative; z-index: 30;
    outline: 3px solid #ffe08a; outline-offset: 3px;
    box-shadow: 0 0 0 4px rgba(255,224,138,.22), 0 0 28px rgba(255,200,90,.9) !important;
    animation: tutPulse .85s ease-in-out infinite;
  }
  @keyframes tutPulse { 0%,100% { outline-color: rgba(255,224,138,.55); } 50% { outline-color: #fff4cc; } }
  #tutBubble {
    position: absolute; left: 32px; bottom: 12px; width: 794px; z-index: 40;
    display: none; align-items: center; gap: 12px; padding: 9px 14px; border-radius: 12px;
    background: rgba(10,12,24,.96); border: 2px solid #f0c36a;
    box-shadow: 0 10px 36px rgba(0,0,0,.65), 0 0 26px rgba(240,195,106,.28); color: #fff2d8;
  }
  #tutBubble.show { display: flex; }
  .tut-step {
    flex-shrink: 0; font-size: 10px; letter-spacing: 1px; padding: 3px 8px; border-radius: 10px;
    background: rgba(240,195,106,.16); color: #ffd98a; border: 1px solid rgba(240,195,106,.45); white-space: nowrap;
  }
  #tutText { flex: 1; font-size: 12.5px; line-height: 1.55; color: #f3ead8; }
  #tutText b { color: #ffe08a; }
  #tutNext {
    flex-shrink: 0; padding: 8px 18px; border-radius: 9px; cursor: pointer; font-family: inherit;
    font-size: 14px; font-weight: 700; color: #1c1205; border: 1px solid #ffe3a0;
    background: linear-gradient(#f6d17c,#d69b32); box-shadow: 0 0 18px rgba(255,200,90,.45);
  }
  #tutNext.hidden { display: none; }
  #qTimerChip.tut .qt-ring { background: conic-gradient(#aab3cf 360deg, rgba(255,255,255,.13) 0); }
  #qTimerChip.tut .qt-ring span { color: #cfd6ea; }
  #qTimerChip.tut .qt-time b { color: #cfd6ea; min-width: 22px; }
'''
rep('</style>', css_add + '</style>', 'css')

# ---------------- HTML ----------------
rep('<div class="qt-label">本题倒计时</div>', '<div class="qt-label" id="qtLabel">本题倒计时</div>', 'qtLabel')
rep('''            <div class="actor-main"><div class="actor-name">鸣人</div><div class="actor-role">影分身</div></div>
            <div class="actor-btns">
              <button class="act-btn" id="btnNaruto"><span>影分身·骚动</span><small id="noteNaruto">引开视线 → 第 3 排</small></button>
            </div>''',
'''            <div class="actor-main"><div class="actor-name">鸣人</div><div class="actor-role">影分身/偷看</div></div>
            <div class="actor-btns">
              <button class="act-btn" id="btnNaruto"><span>影分身·骚动</span><small id="noteNaruto">引开视线 → 第 3 排</small></button>
              <button class="act-btn" id="btnNarutoPeek"><span>偷看</span><small id="noteNarutoPeek">瞄旁边考生的答案</small></button>
            </div>''', 'naruto peek btn')
rep('''        <button id="submitBtn">提交本题 →</button>
      </aside>
    </div>''',
'''        <button id="submitBtn">提交本题 →</button>
      </aside>

      <div id="tutBubble">
        <div class="tut-step" id="tutStep">引导 1 / 4</div>
        <div id="tutText"></div>
        <button id="tutNext">下一步 →</button>
      </div>
    </div>''', 'tut bubble html')

# ---------------- JS data ----------------
rep("    { q: '画出「一尾守鹤」的完整封印术式（共 64 笔）。', opts: ['少一笔都不行', '53 笔', '64 笔', '用尺子量'], ans: 2 },",
    "    { q: '画出「一尾守鹤」的完整封印术式（）。', opts: ['少一笔都不行', '53 笔', '64 笔', '用尺子量'], ans: 2 },", 'q8 text')
rep("""  const QUESTIONS = [""",
"""  /* 引导阶段热身题（不计入 10 题、不计时） */
  const TUTORIAL_QUESTION = { q: '热身题：忍者学校毕业考试中，鸣人最不擅长的科目是（）。', opts: ['忍术', '体术', '分身术', '幻术'], ans: 2 };
  const QUESTIONS = [""", 'tut question')
rep("""  const TEAM = {};
  ALL_SEATS.forEach(s => { if (s.team) TEAM[s.key] = s; });""",
"""  const TEAM = {};
  ALL_SEATS.forEach(s => { if (s.team) TEAM[s.key] = s; });
  const NARUTO_ROW = TEAM.naruto ? TEAM.naruto.row : 2;
  const SASUKE_ROW = TEAM.sasuke ? TEAM.sasuke.row : 1;""", 'row consts')

# ---------------- state & DOM refs ----------------
rep("""    lastEventId: null,
    eventsSeen: 0,
  };""",
"""    lastEventId: null,
    eventsSeen: 0,
    tutorialStep: 0,
  };""", 'state tut')
rep("""  const qtRing = document.getElementById('qtRing');""",
"""  const qtRing = document.getElementById('qtRing');
  const qtLabel = document.getElementById('qtLabel');""", 'qtLabel ref')
rep("""  const btnNaruto = document.getElementById('btnNaruto');
  const noteNaruto = document.getElementById('noteNaruto');""",
"""  const btnNaruto = document.getElementById('btnNaruto');
  const noteNaruto = document.getElementById('noteNaruto');
  const btnNarutoPeek = document.getElementById('btnNarutoPeek');
  const noteNarutoPeek = document.getElementById('noteNarutoPeek');""", 'peek refs')
rep("""  const toastEl = document.getElementById('toast');
  const flashEl = document.getElementById('flash');""",
"""  const toastEl = document.getElementById('toast');
  const flashEl = document.getElementById('flash');
  const tutBubble = document.getElementById('tutBubble');
  const tutStepEl = document.getElementById('tutStep');
  const tutText = document.getElementById('tutText');
  const tutNext = document.getElementById('tutNext');""", 'tut refs')

# ---------------- tutorial helpers before newRound ----------------
helpers = r'''  function isAdjacentKnower() {
    const k = state.knower, n = TEAM.naruto;
    if (!k || !n) return false;
    return Math.max(Math.abs(k.row - n.row), Math.abs(k.col - n.col)) === 1;
  }
  function clearTutTargets() {
    [btnSasuke, submitBtn, tutNext].forEach(el => { if (el) el.classList.remove('tut-target'); });
  }
  function hideTutorialUI() {
    if (tutBubble) tutBubble.classList.remove('show');
    clearTutTargets();
    if (qTimerChip) qTimerChip.classList.remove('tut');
    if (qtLabel) qtLabel.textContent = '本题倒计时';
  }
  function beginTutorial() {
    stopQuestionTimer();
    hideEventBanner();
    state.phase = 'tutorial';
    state.tutorialStep = 0;
    state.round = 0;
    state.suspicion = 0; state.correct = 0; state.wrong = 0; state.blank = 0;
    state.known = false; state.selected = null;
    state.acted = { sasuke: false, sakura: false, naruto: false };
    state.cd = 0; state.studyLeft = STUDY_USES;
    state.busy = false;
    state.eventId = null; state.lastEventId = null; state.eventsSeen = 0;
    state.gazeRow = 0; // 第 1 排被扫视（鸣人/佐助排均安全）
    state.knower = ALL_SEATS.find(x => x.key === 'mist_ninja' && x.row === 3 && x.col === 4) || ALL_SEATS.find(x => !x.team);
    tickCount = 0;
    if (stage) { stage.dataset.ticks = '0'; stage.classList.remove('urgent', 'shake'); }
    if (flashEl) flashEl.classList.remove('on', 'white');
    renderExam();
  }
  function finishTutorial() {
    hideTutorialUI();
    state.phase = 'exam';
    state.tutorialStep = 0;
    state.round = 0; state.suspicion = 0; state.correct = 0; state.wrong = 0; state.blank = 0;
    state.known = false; state.selected = null;
    state.acted = { sasuke: false, sakura: false, naruto: false };
    state.cd = 0; state.studyLeft = STUDY_USES;
    state.busy = false;
    state.eventId = null; state.lastEventId = null; state.eventsSeen = 0;
    tickCount = 0;
    if (stage) stage.dataset.ticks = '0';
    newRound();
    toast('正式考试开始！每题 10 秒，加油！', 'good');
  }
  function onTutNextClick() {
    if (state.phase !== 'tutorial') return;
    if (state.tutorialStep === 0) { state.tutorialStep = 1; renderExam(); }
    else if (state.tutorialStep === 3) finishTutorial();
  }
  function onSubmitClick() {
    if (state.phase === 'tutorial') {
      if (state.tutorialStep === 2 && state.known) {
        state.tutorialStep = 3;
        toast('✓ 热身题完成！', 'good');
        renderExam();
      }
      return;
    }
    submitQuestion();
  }

'''
rep('''  /* ============================================================
     考试主循环
     ============================================================ */
  function newRound() {
    state.known = false;''',
    helpers + '''  /* ============================================================
     考试主循环
     ============================================================ */
  function newRound() {
    state.tutorialStep = 0;
    hideTutorialUI();
    state.known = false;''', 'helpers + newRound')

# ---------------- renderExam changes ----------------
rep('''  function renderExam() {
    const q = QUESTIONS[state.round];
    qCounter.textContent = '第 ' + (state.round + 1) + ' / ' + QUESTIONS.length + ' 题';
    qIndex.textContent = String(state.round + 1).padStart(2, '0') + ' / ' + QUESTIONS.length;''',
'''  function renderExam() {
    const tut = state.phase === 'tutorial';
    const q = tut ? TUTORIAL_QUESTION : QUESTIONS[state.round];
    qCounter.textContent = tut ? '引导 · 热身题' : '第 ' + (state.round + 1) + ' / ' + QUESTIONS.length + ' 题';
    qIndex.textContent = tut ? '引导' : String(state.round + 1).padStart(2, '0') + ' / ' + QUESTIONS.length;''', 'renderExam head')

rep('''      return '<button type="button" class="' + cls + '" data-i="' + i + '"><span class="k">' + 'ABCD'[i] + '</span><span>' + t + '</span></button>';''',
'''      return '<button type="button" class="' + cls + '" data-i="' + i + '"' + (tut ? ' disabled' : '') + '><span class="k">' + 'ABCD'[i] + '</span><span>' + t + '</span></button>';''', 'opt disabled')

# Replace from "// 按钮状态" to end of renderExam function (before selectOption)
i0 = s.index('    // 按钮状态\n')
i1 = s.index('    // 提交按钮\n', i0)
i2 = s.index('\n  }\n\n  function selectOption', i1)
new_btns = '''    // 按钮状态
    const tutStep = tut ? state.tutorialStep : -1;
    const locked = state.busy || (!tut && state.phase !== 'exam');
    const done = state.known || locked;
    const sasukeDanger = state.gazeRow >= 0 && (state.gazeRow === k.row || state.gazeRow === SASUKE_ROW);

    // 佐助（写轮眼·拷贝：目标或佐助本人所在排被盯 → 会被发现违纪）
    btnSasuke.disabled = tut ? !(tutStep === 1 && !state.known && !state.acted.sasuke) : (done || state.acted.sasuke);
    btnSasuke.classList.toggle('danger', !state.known && !locked && sasukeDanger);
    btnSasuke.classList.toggle('done', state.acted.sasuke && !state.known);
    if (state.acted.sasuke && !state.known) {
      noteSasuke.textContent = '已行动';
    } else if (state.known) {
      noteSasuke.textContent = '答案已到手';
    } else if (sasukeDanger) {
      noteSasuke.textContent = (state.gazeRow === SASUKE_ROW && state.gazeRow !== k.row) ? '佐助正被盯着 · 会违纪' : '目标在被盯的排 · 会违纪';
    } else {
      noteSasuke.textContent = '抄写会做者的答案 · 安全';
    }

    // 小樱：优等生（冷却 1 题 + 整场 3 次上限）
    const studyBlocked = state.acted.sakura || state.cd > 0 || state.studyLeft <= 0;
    btnSakuraStudy.disabled = tut ? true : (done || studyBlocked);
    btnSakuraStudy.classList.toggle('done', state.acted.sakura && !state.known);
    if (state.known) noteSakuraStudy.textContent = '答案已到手';
    else if (state.studyLeft <= 0) noteSakuraStudy.textContent = '次数用尽（0/' + STUDY_USES + '）';
    else if (state.cd > 0) noteSakuraStudy.textContent = '冷却中 · 剩 ' + state.studyLeft + ' 次';
    else if (state.acted.sakura) noteSakuraStudy.textContent = '已行动';
    else noteSakuraStudy.textContent = '直接答对 · 剩 ' + state.studyLeft + ' 次';

    // 小樱：举手
    btnSakuraHand.disabled = tut ? true : (done || state.acted.sakura);
    btnSakuraHand.classList.toggle('done', state.acted.sakura && state.gazeRow === 1 && !state.known);
    if (state.acted.sakura && state.gazeRow === 1 && !state.known) noteSakuraHand.textContent = '已引开视线';
    else if (!state.acted.sakura && state.gazeRow === 1) noteSakuraHand.textContent = '视线已在此排';
    else noteSakuraHand.textContent = '引开视线 → 第 2 排';

    // 鸣人：影分身·骚动（视线→第 3 排）
    btnNaruto.disabled = tut ? true : (done || state.acted.naruto);
    btnNaruto.classList.toggle('done', state.acted.naruto && state.gazeRow === NARUTO_ROW && !state.known);
    if (state.acted.naruto && state.gazeRow === NARUTO_ROW && !state.known) noteNaruto.textContent = '已引开视线';
    else if (!state.acted.naruto && state.gazeRow === NARUTO_ROW) noteNaruto.textContent = '视线已在此排';
    else noteNaruto.textContent = '引开视线 → 第 3 排';

    // 鸣人：偷看（监考视线不在鸣人这一排时可偷看旁边的「会做本题」同学）
    const peekWatched = state.gazeRow === NARUTO_ROW;
    const peekAdj = isAdjacentKnower();
    if (btnNarutoPeek) {
      btnNarutoPeek.disabled = tut ? true : (done || state.acted.naruto || peekWatched);
      btnNarutoPeek.classList.toggle('done', state.acted.naruto && !state.known);
      if (state.acted.naruto && !state.known) noteNarutoPeek.textContent = '已行动';
      else if (state.known) noteNarutoPeek.textContent = '答案已到手';
      else if (peekWatched) noteNarutoPeek.textContent = '第 3 排被盯 · 不能偷看';
      else if (peekAdj) noteNarutoPeek.textContent = '旁边：' + k.name + ' · 可偷看';
      else noteNarutoPeek.textContent = '旁边没人会…';
    }

    // 底部视线提示
    gazeLeft.textContent = state.gazeRow < 0 ? '👁 监考视线：被虫群遮挡' : '👁 监考视线：第 ' + (state.gazeRow + 1) + ' 排';
    gazeRight.textContent = '会做：' + k.name + '（' + (k.row + 1) + '排' + (k.col + 1) + '座）';
    gazeInfo.classList.toggle('danger', watched && !state.known);
    if (watched && !state.known) {
      gazeRight.textContent += ' · 正被盯着！';
    }

'''
new_submit = '''    // 提交按钮
    submitBtn.disabled = tut ? !(tutStep === 2) : locked;
    if (tut) submitBtn.textContent = tutStep === 2 ? '提交本题 →（交卷）' : '请先完成引导';
    else if (state.busy) submitBtn.textContent = '交卷中…';
    else if (state.known) submitBtn.textContent = '提交本题 →（已得答案）';
    else if (state.selected != null) submitBtn.textContent = '提交本题 →（已选 ' + 'ABCD'[state.selected] + '）';
    else submitBtn.textContent = '提交本题 →（留白）';

    // 引导阶段界面（按钮高亮 + 文字提示；不计时）
    if (tut) {
      clearTutTargets();
      if (tutBubble) {
        tutBubble.classList.add('show');
        tutStepEl.textContent = '引导 ' + Math.min(4, tutStep + 1) + ' / 4';
        if (tutStep === 0) {
          tutText.innerHTML = '<b>笔试规则：</b>共 10 题、每题 10 秒；金框「会」的同学知道答案，红框一排正被伊比喜盯着；作弊被抓 <b>5 次</b>立刻不合格。<b>引导阶段不计时</b>，先跟着热身一遍！';
          tutNext.textContent = '下一步 →'; tutNext.classList.remove('hidden');
        } else if (tutStep === 1) {
          tutText.innerHTML = '第 1 步：点击右侧高亮的 <b>佐助【写轮眼·拷贝】</b> 把答案抄过来。<br>目标或佐助所在排被盯时会违纪；鸣人那排被盯时不能【偷看】。';
          tutNext.classList.add('hidden');
        } else if (tutStep === 2) {
          tutText.innerHTML = '第 2 步：答案已自动填入绿色选项（也可点 A-D 自己作答）。点击右下方高亮的 <b>【提交本题】</b> 交卷。';
          tutNext.classList.add('hidden');
        } else {
          tutText.innerHTML = '<b>热身完成！</b>正式考试每题限时 <b>10 秒</b>，每人每题可行动 1 次：佐助拷贝、小樱【优等生/举手】、鸣人【影分身/偷看】。';
          tutNext.textContent = '开始考试 →'; tutNext.classList.remove('hidden');
        }
        if (tutStep === 1) btnSasuke.classList.add('tut-target');
        else if (tutStep === 2) submitBtn.classList.add('tut-target');
        else tutNext.classList.add('tut-target');
      }
      if (qTimerChip) qTimerChip.classList.add('tut');
      if (qtLabel) qtLabel.textContent = '引导中 · 不计时';
      if (qTimerNum) qTimerNum.textContent = '—';
      if (qtRing) qtRing.style.setProperty('--p', '1');
    } else {
      clearTutTargets();
      if (tutBubble) tutBubble.classList.remove('show');
      if (qTimerChip) qTimerChip.classList.remove('tut');
      if (qtLabel) qtLabel.textContent = '本题倒计时';
    }
'''
s = s[:i0] + new_btns + new_submit + s[i2:]

# ---------------- doAction rewrite ----------------
i0 = s.index('  /* ---------- 行动 ---------- */')
i1 = s.index('  /* ---------- 提交本题 ---------- */', i0)
new_do = r'''  /* ---------- 行动 ---------- */
  function doAction(kind) {
    if (state.busy || state.known) return;
    const tut = state.phase === 'tutorial';
    if (tut) {
      if (!(state.tutorialStep === 1 && kind === 'sasuke')) return;
    } else if (state.phase !== 'exam') return;
    if (kind === 'sasuke' && state.acted.sasuke) return;
    if (kind === 'sakuraStudy' && (state.acted.sakura || state.cd > 0 || state.studyLeft <= 0)) return;
    if (kind === 'sakuraHand' && state.acted.sakura) return;
    if (kind === 'naruto' && state.acted.naruto) return;
    if (kind === 'narutoPeek' && state.acted.naruto) return;

    if (kind === 'sasuke') {
      state.acted.sasuke = true;
      acquireAnswer();
      // 新规则：拷贝目标或佐助本人有一方处于被监视的排 → 拷贝会被发现（违纪 +1）
      const watched = state.gazeRow >= 0 && (state.gazeRow === state.knower.row || state.gazeRow === SASUKE_ROW);
      if (watched && !tut) {
        state.suspicion++;
        flashRed();
        shakeStage();
        toast('写轮眼拷贝被伊比喜发现了！违纪 +1（' + state.suspicion + ' / 5）', 'bad');
        renderExam();
        if (state.suspicion >= 5) {
          state.phase = 'over';
          stopQuestionTimer();
          setTimeout(() => showResult('fail', 'violation'), 850);
        }
        return;
      }
      toast('佐助：写轮眼·拷贝——答案到手了。', 'good');
      if (tut) { state.tutorialStep = 2; renderExam(); return; }
    } else if (kind === 'sakuraStudy') {
      state.acted.sakura = true;
      state.cd = 2;
      state.studyLeft = Math.max(0, state.studyLeft - 1);
      acquireAnswer();
      toast('小樱：这题我会！（优等生 · 剩 ' + state.studyLeft + ' 次）', 'good');
    } else if (kind === 'sakuraHand') {
      state.acted.sakura = true;
      state.gazeRow = 1;
      toast('小樱举手提问，监考视线转向了第 2 排……', '');
    } else if (kind === 'naruto') {
      state.acted.naruto = true;
      state.gazeRow = 2;
      toast('鸣人影分身打翻墨水瓶！监考视线转向了第 3 排……', '');
    } else if (kind === 'narutoPeek') {
      if (state.gazeRow === NARUTO_ROW) { toast('伊比喜正盯着第 3 排，鸣人没法偷看！', 'bad'); return; }
      state.acted.naruto = true;
      if (isAdjacentKnower()) {
        acquireAnswer();
        toast('鸣人瞄了一眼旁边的' + state.knower.name + '——答案到手了！', 'good');
      } else {
        toast('鸣人偷偷瞄了一圈：旁边的同学也不会……', '');
      }
      renderExam();
      return;
    }
    renderExam();
  }

'''
s = s[:i0] + new_do + s[i1:]

# ---------------- startQuestionTimer label guard ----------------
rep('''    qTimer.active = true;
    qTimer.remain = QUESTION_TIME;''',
'''    qTimer.active = true;
    if (qTimerChip) qTimerChip.classList.remove('tut');
    if (qtLabel) qtLabel.textContent = '本题倒计时';
    qTimer.remain = QUESTION_TIME;''', 'timer label reset')

# ---------------- resetDemo hide tutorial ----------------
rep('''  function resetDemo() {
    stopQuestionTimer();
    hideEventBanner();''',
'''  function resetDemo() {
    stopQuestionTimer();
    hideEventBanner();
    hideTutorialUI();
    state.tutorialStep = 0;''', 'resetDemo tut')

# ---------------- bottom bindings + handleExamKey + startup ----------------
i0 = s.index('  /* ============================================================\n     事件绑定')
tail = r'''  function handleExamKey(e) {
    if (state.phase === 'tutorial') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (state.tutorialStep === 0 || state.tutorialStep === 3) onTutNextClick();
        else if (state.tutorialStep === 2) onSubmitClick();
      }
      return;
    }
    if (state.phase === 'exam') {
      ensureTickAudio();
      if (e.key === 'Enter') { e.preventDefault(); submitQuestion(); }
      else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); selectOption(Number(e.key) - 1); }
    } else if (state.phase === 'tenth') {
      if (tenth.awaitingChoice) {
        if (e.key === '1') { e.preventDefault(); chooseGiveUp(); return; }
        if (e.key === '2') { e.preventDefault(); chooseStick(); return; }
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        onDialogueClick();
      }
    } else if (state.phase === 'over') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        resetDemo();
      }
    }
  }

  /* ============================================================
     事件绑定
     ============================================================ */
  opts.addEventListener('click', (e) => {
    const el = e.target.closest ? e.target.closest('.opt') : null;
    if (el && el.dataset && el.dataset.i != null) selectOption(Number(el.dataset.i));
  });
  window.addEventListener('pointerdown', ensureTickAudio, true);
  btnSasuke.addEventListener('click', () => doAction('sasuke'));
  btnSakuraStudy.addEventListener('click', () => doAction('sakuraStudy'));
  btnSakuraHand.addEventListener('click', () => doAction('sakuraHand'));
  btnNaruto.addEventListener('click', () => doAction('naruto'));
  btnNarutoPeek.addEventListener('click', () => doAction('narutoPeek'));
  submitBtn.addEventListener('click', () => onSubmitClick());
  if (tutNext) tutNext.addEventListener('click', onTutNextClick);
  dialogueBox.addEventListener('click', onDialogueClick);
  btnGiveUp.addEventListener('click', (e) => { e.stopPropagation(); chooseGiveUp(); });
  btnStick.addEventListener('click', (e) => { e.stopPropagation(); chooseStick(); });
  window.addEventListener('keydown', handleExamKey);

  /* ============================================================
     启动
     ============================================================ */
  buildSeats();
  stage.dataset.ticks = '0';
  beginTutorial();
})();
</script>
</body>
</html>
'''
s = s[:i0] + tail
io.open(P, 'w', encoding='utf-8').write(s)
print('index.html patched v3', len(s))
