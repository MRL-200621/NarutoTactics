# -*- coding: utf-8 -*-
"""同步 2026-12-24 笔试 v3（鸣人偷看/佐助限制/Q8题干/引入剧情/引导阶段）文档与记忆。"""
import io

R = 'D:/NarutoTactics/'
MEM = 'C:/Users/98036/.zcode/cli/memories/projects/draft-9cba1bb3-ff54-4f7a-b6ae-a95785e34ed5-b38a83140dab8e50/memory/'

readme_append = '''

---

## 附：2026-12-24 中忍考试「笔试」v3（鸣人偷看 / 佐助限制 / 引入剧情 / 新手引导）

- **笔试引入剧情（参考原著）**：新增 `DIALOGUES.exam_pre`（8 句，背景 `scene_written_exam`）：中忍考试第一场笔试试场、主考官森乃伊比喜宣布「被我们发现作弊五次立刻取消资格」「真正决定去留的是最后那道第十题」、鸣人吐槽怪题、佐助判断只能弄到答案、小樱提醒偷看别被发现、旁白提示先跟引导（不计时）。`main.js startChapter` 在打开 `Exam` 前先 `playStory(DIALOGUES.exam_pre, { bg:'scene_written_exam', label:'第二章 · 死亡森林 · 第一场 笔试', onDone: openExam })`；`opts.skipExamIntro` 可跳过。
- **引导阶段（不计时）**：`Exam.open` 先进入 `state.phase='tutorial'`（`beginTutorial()`，不调用 `startQuestionTimer`，时钟显示「引导中 · 不计时 / —」，`dataset.ticks` 保持 0）。热身题为「忍者学校毕业考试中，鸣人最不擅长的科目是（）」：
  1. `引导 1 / 4`：规则说明（10 题/每题 10 秒/金框「会」/红框监考排/作弊 5 次不合格/引导不计时），高亮气泡按钮【下一步 →】。
  2. `引导 2 / 4`：高亮真实按钮【佐助·写轮眼·拷贝】（金边脉动 `.tut-target`），仅该按钮可点；文字说明目标或佐助所在排被盯会违纪、鸣人被盯不能偷看。
  3. `引导 3 / 4`：佐助拷贝后答案填入绿色选项，高亮【提交本题】，仅该按钮可点。
  4. `引导 4 / 4`：总结正式规则，高亮气泡按钮【开始考试 →】；点击后 `finishTutorial()` → `phase='exam'` → `newRound()` 才开始 10 秒倒计时。
  - 引导气泡 `#tutBubble` 固定在考场面板底部，`#tutText` 文字提示 + `.tut-target` 金色按钮高亮；引导阶段选项按钮禁用；重试/再考一次走 `resetDemo()` 直接进入正式考试，不再重复引导。
- **鸣人新技能「偷看」**：新增 `btnNarutoPeek`（鸣人行第二按钮，与「影分身·骚动」并排）。规则：当监考视线**不在鸣人这一排（第 3 排）**（含被虫群遮挡 `gazeRow=-1`）时可使用；若 8 邻座中存在「会做本题」的同学（`isAdjacentKnower`，旁边包括左右/上下/斜角）→ 得到答案（自动选中正确项，飘字「鸣人瞄了一眼旁边的XXX——答案到手了！」）；旁边没人会则消耗本次行动并提示「旁边的同学也不会……」。若第 3 排正被盯则按钮禁用，提示「第 3 排被盯 · 不能偷看」；可用时提示「旁边：XXX · 可偷看」。
- **佐助「写轮眼·拷贝」限制加强**：`watched = gazeRow >= 0 && (gazeRow === knower.row || gazeRow === SASUKE_ROW)` —— 拷贝目标或佐助本人（第 2 排）任意一方处于被监视排即拷贝被发现（违纪 +1）；提示区区分「目标在被盯的排 · 会违纪」「佐助正被盯着 · 会违纪」，按钮 `danger` 红框；被抓飘字改为「写轮眼拷贝被伊比喜发现了！违纪 +1」。
- **题目 8 题干修正**：`画出「一尾守鹤」的完整封印术式（共 64 笔）。` → `画出「一尾守鹤」的完整封印术式（）。`（去除泄露答案的括号内容，保留空括号供填写答案；选项不变）。
- **文件同步**：`work/exam_demo/index.html`（演示源）、`patch_demo_v3.py`、`board_play.html`（重新生成）、`build_exam_js.py`（扩充 bindUi/open：`beginTutorial`/`btnNarutoPeek`/`onSubmitClick`/`handleExamKey`，关闭时 `hideTutorialUI`）、`js/exam.js`、`js/data.js`（`exam_pre`）、`js/main.js`（引入剧情 hook）。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runExamIntegrationTests` 新增 v3 断言：exam_pre、鸣人偷看、佐助双条件、Q8 空括号、引导阶段无倒计时、demo 同步）；无头 Edge 实测：章前 `exam_pre` 剧情（8 句）→ 跳过 → 引导 4 步（步骤 0/1/2/3 按钮高亮正确，等待 1.4s ticks 保持 0、计时显示「—」）→ 点开始考试后计时启动（9.6→8.3、ticks 增长）→ Q1 鸣人偷看旁边托斯·砧成功得答案 → Q2 第 3 排被盯偷看按钮禁用 → Q3 佐助本人排被盯拷贝被发现（违纪 +1）；`Game._lastError=null`。单文件重建 `dist/火影忍者-忍界战棋.html`（59.04MB）→ 复制 `deploy/index.html`；单文件内同样验证 intro 剧情 → 引导阶段不计时（ticks 0）。截图 `screenshots/593~602`（593 引入剧情、594~597 引导四步、598~600 鸣人偷看可用/成功/被盯禁用、601~602 佐助危险/被抓）。**线上尚未重新发布**。
'''
s = io.open(R + 'README.md', encoding='utf-8').read()
if '## 附：2026-12-24 中忍考试「笔试」v3' not in s:
    io.open(R + 'README.md', 'w', encoding='utf-8').write(s.rstrip() + readme_append)

handoff = '''
- 2026-12-24 **笔试 v3（鸣人偷看 / 佐助双条件 / Q8 题干 / 笔试引入剧情 / 新手引导阶段）**：① `js/data.js` 新增 `DIALOGUES.exam_pre`（8 句，背景 `scene_written_exam`，伊比喜+鸣人/佐助/小樱+旁白，原著向笔试规则与第十题铺垫）；`js/main.js startChapter` 第二章 hook 改为先 `playStory(DIALOGUES.exam_pre, {bg:'scene_written_exam', label:'第二章 · 死亡森林 · 第一场 笔试', onDone: openExam})` 再 `Exam.open`（`opts.skipExamIntro` 可跳过）。② `work/exam_demo/index.html` + 重新生成 `board_play.html` + `build_exam_js.py` 重新生成 `js/exam.js`：新增引导阶段 `tutorialStep` / `TUTORIAL_QUESTION`（热身题「鸣人最不擅长的科目是（）」）/ `beginTutorial()`（Exam.open 调用，不启动 `startQuestionTimer`，qtLabel「引导中 · 不计时」、`qTimerNum='—'`、`dataset.ticks=0`）/ `finishTutorial()`（点开始考试后 `phase='exam'` → `newRound()` 才计时）/ `#tutBubble`（`tutStep/tutText/tutNext`，4 步：规则说明→高亮佐助写轮眼按钮→高亮提交按钮→开始考试）、`.tut-target` 脉冲金边按钮高亮；引导时除目标按钮外全部禁用。`resetDemo()`/`close()`/`newRound()` 调用 `hideTutorialUI()`。③ 鸣人新增 `btnNarutoPeek`「偷看」（`noteNarutoPeek`）：`NARUTO_ROW`；当 `gazeRow !== NARUTO_ROW` 且 `isAdjacentKnower()`（8 邻座有会做者）可偷看得到答案，否则消耗行动提示没人会；被盯时禁用提示「第 3 排被盯 · 不能偷看」，可用时提示「旁边：XXX · 可偷看」；`doAction('narutoPeek')`。④ 佐助限制：`SASUKE_ROW` 加入判断 `state.gazeRow >= 0 && (state.gazeRow === state.knower.row || state.gazeRow === SASUKE_ROW)`，任一被盯即 `suspicion++` 被抓；按钮 `danger` 与 note 区分「佐助正被盯着 · 会违纪」/「目标在被盯的排 · 会违纪」。⑤ 题目 8 改为 `画出「一尾守鹤」的完整封印术式（）。`（去「共 64 笔」）。⑥ 键盘 `handleExamKey` 支持 tutorial（Enter/空格 推进引导或提交）；build_exam_js.py 的 `bindUi` 增加 peek/tutNext/onSubmitClick，`keyHandler` 对 over 保留 pass/exit 后其余委托 `handleExamKey`。验证：`node --check` 全绿；`test_core` 新增 v3 断言全过；无头 Edge：exam_pre 8 句 → 引导 4 步（ticks 0 / 不计时）→ 开始后计时 9.6→8.3 → Q1 偷看托斯成功 → Q2 第 3 排被盯偷看禁用 → Q3 佐助第 2 排被盯拷贝被抓 +1；单文件重建 59.04MB 并验证引导，`deploy/index.html` 已同步（线上未重发）；截图 `screenshots/593~602`。
'''
s = io.open(R + 'AGENT_HANDOFF.md', encoding='utf-8').read()
if '笔试 v3（鸣人偷看 / 佐助双条件' not in s:
    io.open(R + 'AGENT_HANDOFF.md', 'w', encoding='utf-8').write(s.rstrip() + '\n' + handoff)

demo_extra = '''
- **v3（2026-12-24）**：新增鸣人「偷看」（监考视线不在第 3 排时，若 8 邻座有「会」的同学可得到答案；被盯则禁用）；佐助「写轮眼·拷贝」在目标或佐助本人所在排被盯时都会被抓违纪；第 8 题题干改为 `画出「一尾守鹤」的完整封印术式（）。`；进入考试先进入 4 步引导（按钮高亮 `.tut-target` + 文字气泡，不计时），点「开始考试」后才启动 10 秒倒计时。游戏内第二章章前另有 `exam_pre` 引入剧情（`js/data.js`/`js/main.js`）。
'''
p = R + 'work/exam_demo/README.md'
s = io.open(p, encoding='utf-8').read()
if '**v3（2026-12-24）**' not in s:
    io.open(p, 'w', encoding='utf-8').write(s.rstrip() + '\n' + demo_extra)

mem_add = '''
## 2026-12-24 笔试 v3（鸣人偷看 / 佐助双条件 / Q8 题干 / 引入剧情 / 引导阶段）
- 引入剧情：`data.js DIALOGUES.exam_pre`（8句，bg scene_written_exam：伊比喜「作弊五次取消资格」「最后第十题」+鸣人佐助小樱+旁白）；`main.js startChapter` 第二章 hook 先 `playStory(exam_pre,{bg:'scene_written_exam',label:'第二章 · 死亡森林 · 第一场 笔试',onDone:openExam})` 再 `Exam.open`（`opts.skipExamIntro` 可跳过）。
- 引导（tutorial）：`#tutBubble`（tutStep/tutText/tutNext）4 步：规则 → 高亮 `btnSasuke`（仅它可点）→ 高亮 `submitBtn` → 高亮「开始考试」；`.tut-target` 金边脉冲；`TUTORIAL_QUESTION` 热身题「鸣人最不擅长的科目是（）」；`beginTutorial()` 由 `Exam.open` 调用且不启动计时（`phase='tutorial'`，qtLabel「引导中 · 不计时」，qTimerNum '—'）；`finishTutorial()` 才 `newRound()` 启动 10s 倒计时；`resetDemo`/`close` 隐藏引导不再重复。
- 鸣人偷看 `btnNarutoPeek`：`gazeRow !== NARUTO_ROW` 且 `isAdjacentKnower()`（8邻座「会」）→ 得答案；被盯禁用「第 3 排被盯 · 不能偷看」；可用提示「旁边：XXX · 可偷看」。佐助限制：`watched = gazeRow>=0 && (gazeRow===knower.row || gazeRow===SASUKE_ROW)`，任一被盯拷贝被抓。Q8 改 `画出「一尾守鹤」的完整封印术式（）。`。
- 生成链：改 `work/exam_demo/index.html`（patch_demo_v3.py）→ `make_board_play.py` → `build_exam_js.py`（tail 的 bindUi/open 改 `beginTutorial`、`btnNarutoPeek`、`onSubmitClick`、`tutNext`、`handleExamKey` 委托，over 保留 closeWith）→ `js/exam.js`。
- 验证：`test_core` v3 断言全过；无头 Edge 全流程（intro 8 句→tutorial 4 步 ticks 0→开始后计时→Q1 偷看托斯成功→Q2 鸣人排被盯偷看禁用→Q3 佐助排被盯拷贝被抓 pips1）；单文件 59.04MB 验证 tutorial；deploy 同步线上未重发；截图 593~602。
'''
mp = MEM + 'naruto-tactics-game.md'
m = io.open(mp, encoding='utf-8').read()
if '笔试 v3（鸣人偷看' not in m:
    io.open(mp, 'w', encoding='utf-8').write(m.rstrip() + '\n' + mem_add)
    print('memory updated')

p = MEM + 'MEMORY.md'
s = io.open(p, encoding='utf-8').read()
a = '截图585~592）'
b = '截图585~592）；2026-12-24 笔试v3（db data exam_pre 引入剧情8句先于考试、4步新手引导按钮高亮不计时开始才计时、鸣人「偷看」视线不在第3排且8邻座有会者可得答案、佐助目标或本人所在排被盯都抓违纪、Q8去「共64笔」改「（）」，截图593~602，deploy已同步线上未重发）'
if '笔试v3（db data exam_pre' not in s:
    assert a in s, 'MEMORY anchor missing'
    s = s.replace(a, b, 1)
    io.open(p, 'w', encoding='utf-8').write(s)
    print('MEMORY updated')
print('docs updated')
