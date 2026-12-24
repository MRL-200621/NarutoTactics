# -*- coding: utf-8 -*-
"""把 board_play.html（棋盘课桌笔试 Demo v2）封装为游戏内可调用的 js/exam.js。"""
import io, re, json

ROOT = 'D:/NarutoTactics/'
src = io.open(ROOT + 'work/exam_demo/board_play.html', encoding='utf-8').read()

css = src[src.index('<style>') + 7: src.rindex('</style>')]
body = src[src.index('<body>') + 6: src.index('<script>')].strip()
js = src[src.index('<script>') + 8: src.rindex('</script>')].strip()

# ---------------- CSS：去掉注释、去掉外部资源路径、全部限定在 #examRoot 下 ----------------
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
assert 'background: url("../../assets/img/scenes/scene_written_exam.png") center/cover no-repeat;' in css
css = css.replace('background: url("../../assets/img/scenes/scene_written_exam.png") center/cover no-repeat;',
                  'background: #0b0d16 center/cover no-repeat;')
css = css.replace('../../assets/img/', 'assets/img/')


def scope_css(text):
    out = []
    i, n = 0, len(text)
    while i < n:
        # 跳过空白
        if text[i].isspace():
            out.append(text[i]); i += 1; continue
        if text.startswith('@keyframes', i):
            j = text.index('{', i)
            depth, k = 1, j + 1
            while depth > 0:
                if text[k] == '{': depth += 1
                elif text[k] == '}': depth -= 1
                k += 1
            out.append(text[i:k]); i = k; continue
        j = text.find('{', i)
        if j < 0:
            out.append(text[i:]); break
        selector = text[i:j].strip()
        k = text.index('}', j)
        decl = text[j + 1:k]
        sels = []
        for part in selector.split(','):
            p = part.strip()
            if not p:
                continue
            if p in ('*', 'html', 'body') or p.startswith('html'):
                continue
            if p.startswith('#examRoot'):
                sels.append(p)
            else:
                sels.append('#examRoot ' + p)
        if sels:
            out.append('\n'.join(sels) + ' {' + decl + '}')
        else:
            out.append('')
        i = k + 1
    return ''.join(out)


css_scoped = '#examRoot { position: fixed; inset: 0; z-index: 9999; background: #05060b; }\n#examRoot, #examRoot * { box-sizing: border-box; }\n' + scope_css(css)

# ---------------- body HTML：资源路径相对文档根 ----------------
body = body.replace('../../assets/img/', 'assets/img/')

# ---------------- JS 改造 ----------------
m0 = js.index('(function () {')
assert js.rstrip().endswith('})();')
inner = js[m0 + len('(function () {'): js.rstrip().rindex('})();')]
inner = inner.replace("  'use strict';\n", '', 1)
inner = inner.replace('../../assets/img/', 'assets/img/')

# DOM refs: const X = document.getElementById('id');  -> let X = null; + bindDom 赋值
pairs = []
dom_re = re.compile(r"^  const (\w+) = document\.getElementById\('([^']+)'\);$", re.M)
for m in dom_re.finditer(inner):
    pairs.append((m.group(1), m.group(2)))
assert len(pairs) >= 35, 'unexpected DOM refs count: %d' % len(pairs)
inner = dom_re.sub(lambda m: '  let %s = null;' % m.group(1), inner)

# remove top-level resize bind + fitStage()
old_resize = "  window.addEventListener('resize', fitStage);\n  fitStage();\n"
assert old_resize in inner, 'resize anchor missing'
inner = inner.replace(old_resize, '', 1)

# asset() helper in src lines
old_src = "        const src = k === 'kabuto' ? 'assets/img/units/kabuto_zhan.png' : 'assets/img/units/' + k + '_idle.png';"
assert old_src in inner, 'buildSeats src anchor missing'
inner = inner.replace(old_src, "        const src = asset(k === 'kabuto' ? 'assets/img/units/kabuto_zhan.png' : 'assets/img/units/' + k + '_idle.png');", 1)
old_src2 = "        portraitImg.src = sp.img;"
assert old_src2 in inner, 'portraitImg src anchor missing'
inner = inner.replace(old_src2, "        portraitImg.src = asset(sp.img);", 1)

# audio: ensureTickAudio .. before pulseTimer -> AudioMan
a0 = inner.index('  function ensureTickAudio() {')
a1 = inner.index('  function pulseTimer() {', a0)
audio_new = '''  function ensureTickAudio() {
    if (root.AudioMan && root.AudioMan.unlock) root.AudioMan.unlock();
  }
  function playTickSound(urgent) {
    tickCount++;
    if (stage) stage.dataset.ticks = String(tickCount);
    if (root.AudioMan) root.AudioMan.play(urgent ? 'synth_tick_urgent' : 'synth_tick', urgent ? 0.9 : 0.75);
  }
  function playTimeUpSound() {
    if (root.AudioMan) root.AudioMan.play('synth_timeup', 0.9);
  }
  function playEventSound() {
    if (root.AudioMan) root.AudioMan.play('synth_event', 0.55);
  }
'''
inner = inner[:a0] + audio_new + inner[a1:]

# showResult: resultKind + buttons / callbacks
old_sr = """  function showResult(kind, reason) {
    state.phase = 'over';
    stopQuestionTimer();"""
assert old_sr in inner
inner = inner.replace(old_sr, """  function showResult(kind, reason) {
    state.phase = 'over';
    state.resultKind = kind;
    stopQuestionTimer();""", 1)

old_fail_btns = """      rNote.textContent = '';
      rBtns.innerHTML = '<button class="r-btn main" id="rRetry">重试本场</button>';
      rFoot.textContent = 'Demo 结束 · 接入游戏后会从失败处重开第一场笔试';"""
new_fail_btns = """      rNote.textContent = '';
      rBtns.innerHTML = '<button class="r-btn main" id="rRetry">重试本场</button>' +
        '<button class="r-btn ghost" id="rExit">返回标题</button>';
      rFoot.textContent = '第一场 笔试 · 不合格（重试本场将重新开始十题笔试）';"""
assert old_fail_btns in inner
inner = inner.replace(old_fail_btns, new_fail_btns, 1)

old_pass_btns = """      rBtns.innerHTML =
        '<button class="r-btn main" id="rRetry">重玩 Demo</button>' +
        '<button class="r-btn ghost" id="rNext">继续：第二场「死亡森林」</button>';
      rFoot.textContent = 'Demo 结束 · 接入游戏后点击「继续」将进入第二章「死亡森林」';"""
new_pass_btns = """      rBtns.innerHTML =
        '<button class="r-btn main" id="rNext">继续：第二场「死亡森林」 →</button>' +
        '<button class="r-btn ghost" id="rRetry">再考一次</button>';
      rFoot.textContent = '第一场 笔试 · 合格 → 进入第二章「死亡森林」';"""
assert old_pass_btns in inner
inner = inner.replace(old_pass_btns, new_pass_btns, 1)

old_listeners = """    const retry = document.getElementById('rRetry');
    if (retry) retry.addEventListener('click', resetDemo);
    const next = document.getElementById('rNext');
    if (next) next.addEventListener('click', () => {
      toast('Demo 到此结束 · 接入游戏后这里会进入第二章「死亡森林」', 'good');
    });"""
new_listeners = """    const retry = document.getElementById('rRetry');
    if (retry) retry.addEventListener('click', resetDemo);
    const next = document.getElementById('rNext');
    if (next) next.addEventListener('click', () => closeWith('pass'));
    const exitBtn = document.getElementById('rExit');
    if (exitBtn) exitBtn.addEventListener('click', () => closeWith('exit'));"""
assert old_listeners in inner
inner = inner.replace(old_listeners, new_listeners, 1)

# tail: event bindings + startup -> bindUi / lifecycle
t0 = inner.index('  /* ============================================================\n     事件绑定')
inner = inner[:t0]

assign_lines = '\n'.join('    %s = document.getElementById(%s);' % (var, json.dumps(i)) for var, i in pairs)

tail = '''  /* ============================================================
     事件绑定 / 生命周期
     ============================================================ */
  let rootEl = null, styleEl = null, activeOpts = null, keyHandler = null, resizeHandler = null;

  function bindUi() {
    opts.addEventListener('click', (e) => {
      const el = e.target.closest ? e.target.closest('.opt') : null;
      if (el && el.dataset && el.dataset.i != null) selectOption(Number(el.dataset.i));
    });
    rootEl.addEventListener('pointerdown', ensureTickAudio, true);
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

    keyHandler = function (e) {
      if (state.phase === 'over') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (state.resultKind === 'pass') closeWith('pass');
          else resetDemo();
        }
        return;
      }
      handleExamKey(e);
    };
    window.addEventListener('keydown', keyHandler);
  }

  function fixDomAssets() {
    const sceneUrl = asset('assets/img/scenes/scene_written_exam.png');
    const bgEl = document.getElementById('bg');
    const tenthBg = document.getElementById('tenthBg');
    if (bgEl) bgEl.style.backgroundImage = 'url("' + sceneUrl + '")';
    if (tenthBg) tenthBg.style.backgroundImage = 'url("' + sceneUrl + '")';
    rootEl.querySelectorAll('img').forEach((im) => {
      const s = im.getAttribute('src') || '';
      if (s.indexOf('assets/') === 0) im.src = asset(s);
    });
    if (portraitImg) portraitImg.src = asset('assets/img/portraits/ibiki.png');
  }

  function bindDom() {
''' + assign_lines + '''
  }

  function close(silent) {
    stopQuestionTimer();
    hideEventBanner();
    hideTutorialUI();
    if (tenth.typeTimer) { clearInterval(tenth.typeTimer); tenth.typeTimer = null; }
    if (remainTimer) { clearInterval(remainTimer); remainTimer = null; }
    clearTimeout(toastTimer);
    if (keyHandler) { window.removeEventListener('keydown', keyHandler); keyHandler = null; }
    if (resizeHandler) { window.removeEventListener('resize', resizeHandler); resizeHandler = null; }
    if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
    rootEl = null; styleEl = null;
    if (!silent && root.AudioMan) root.AudioMan.play('synth_click', 0.5);
  }

  function closeWith(kind) {
    const o = activeOpts;
    close(true);
    if (!o) return;
    if (kind === 'pass' && o.onPass) o.onPass();
    else if (kind === 'exit' && o.onExit) o.onExit();
  }

  function open(opts) {
    if (rootEl) close(true);
    activeOpts = opts || {};
    styleEl = document.createElement('style');
    styleEl.id = 'examStyle';
    styleEl.textContent = CSS_TEXT;
    document.head.appendChild(styleEl);
    rootEl = document.createElement('div');
    rootEl.id = 'examRoot';
    rootEl.innerHTML = HTML_TEMPLATE;
    document.body.appendChild(rootEl);
    bindDom();
    buildSeats();
    fixDomAssets();
    bindUi();
    resizeHandler = fitStage;
    window.addEventListener('resize', resizeHandler);
    fitStage();
    tickCount = 0;
    beginTutorial();
  }

  root.Exam = {
    open: open,
    close: function () { close(true); },
    isOpen: function () { return !!rootEl; },
  };
})(window);
'''

js_out = '''/* NarutoTactics - 中忍考试第一场「笔试」特殊关卡（棋盘课桌版 DOM overlay）
 * 由 work/exam_demo/build_exam_js.py 从 board_play.html 封装生成：
 *  - 10 题情报战（每题 10 秒倒计时 + 滴答声 + 紧迫红屏）→ 第十题心理战 → 合格/不合格
 *  - 零新增角色素材：考生用现成 *_idle.png 第 1 帧 + CSS 课桌遮挡；药师兜用 kabuto_zhan.png；
 *    伊比喜用 portraits/ibiki.png 圆框；课桌/黑板/视线/事件横幅均为 CSS 绘制。
 *  - 游戏接入：Exam.open({ onPass, onExit })，入口在 main.js startChapter(第二章前)。
 */
(function (root) {
  'use strict';
  const CSS_TEXT = ''' + json.dumps(css_scoped, ensure_ascii=False) + ''';
  const HTML_TEMPLATE = ''' + json.dumps(body, ensure_ascii=False) + ''';

  function asset(p) {
    return (root.Assets && root.Assets.resolveUrl) ? root.Assets.resolveUrl(p) : p;
  }
''' + inner + '\n' + tail

io.open(ROOT + 'js/exam.js', 'w', encoding='utf-8').write(js_out)
print('js/exam.js written', len(js_out), 'chars; DOM refs:', len(pairs))
