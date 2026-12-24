# -*- coding: utf-8 -*-
"""同步 2026-12-24 笔试接入文档 / 记忆。"""
import io

R = 'D:/NarutoTactics/'
MEM = 'C:/Users/98036/.zcode/cli/memories/projects/draft-9cba1bb3-ff54-4f7a-b6ae-a95785e34ed5-b38a83140dab8e50/memory/'

# ---------- work/exam_demo/README.md ----------
demo_readme = '''# 中忍考试 · 第一场「笔试」玩法 Demo（v2）

独立可玩的单文件 Demo（不接入游戏逻辑；直接双击 HTML 即可打开，仅引用 `../../assets/img/` 现成素材）。
> 已正式接入游戏第二章开头：见 `js/exam.js` 与 `README.md`「附：2026-12-24」。

## 版本文件
- `board_play.html`：**棋盘课桌美术 × 完整玩法 v2**（主推）。左侧 12×9 课桌棋盘（20 名考生用现成 `*_idle.png` 第 1 帧站在 CSS 课桌后 + 伊比喜 `portraits/ibiki.png` 圆框讲台 + 黑板/视线/会/盯），右侧题目/行动/提交；含 10 秒倒计时、滴答声、紧迫红屏、考场随机事件。
- `index.html`：同玩法的座位表版（头像卡片）；v2 功能同步。
- `board_mock.html`：早期棋盘课桌视觉 Mock（仅展示）。
- `shots/`：截图。`01~08` 座位表流程；`09~10` Mock；`11~16` 棋盘整合初版；`17~21` v2（初始药师兜、倒计时紧迫、优等生次数、考场事件、结算）。

## v2 规则
- 4×5=20 座位，第七班（小樱/佐助/鸣人，专属名字牌色 + 七班标）+ 同学；**白 → 药师兜**（`assets/img/units/kabuto_zhan.png`，由用户提供 `药师兜/zhan.png` 仅裁透明边，26×67）。
- 每题随机「会做本题」同学（金框「会」）+ 伊比喜扫视一排（红条）。在视线排上抄答案记 1 次违纪，满 5 次立刻不合格。
- 每题每人 1 次行动：
  - 佐助「写轮眼·拷贝」：立即得到答案并自动填入正确项；目标在被盯排时被抓 +1 违纪。
  - 小樱「优等生」：直接答对本题；**整场限 3 次**（+ 冷却 1 题，按钮显示「剩 N 次」「次数用尽（0/3）」）。
  - 小樱「举手提问」：视线引到第 2 排；鸣人「影分身·骚动」：视线引到第 3 排。
- **手动作答**：选项 A-D 可点击自选（1-4 数字键也可），提交按所选判对/错；不选=留白；得到答案后自动选中正确项（仍可改选）。
- **每题 10 秒倒计时**：顶栏第二时钟（环形进度 + 「本题倒计时」数字），每秒「滴答」声（WebAudio 合成；最后 3 秒升级为急促双响 + 红色紧迫演出：红边/屏幕红晕脉动/数字跳动/背景压暗）。超时自动交卷（当前所选或留白）。
- **考场随机事件（6 种）**：第 2 题起约 45%（前 4 题都没出则第 5 题必出一次），底部蓝色「考场插曲」横幅 + 对应考生座位蓝框高亮：
  - 雏田·白眼 / 药师兜·递答案 → 本题直接得到答案
  - 赤丸·传纸条 → 视线转第 1 排；鹿丸·麻烦死了 → 第 2 排；丁次·薯片咔嚓 → 第 3 排
  - 志乃·虫群遮视线 → 本题监考视线失效
- 十题后进入第十题心理战（弃权人数 88→7，三次「放弃作答 / 绝不放弃」）→ 合格/不合格结算（答对/答错/违纪/评价或留白）；全白卷有彩蛋。

## 说明
- 新增 PNG：仅 `assets/img/units/kabuto_zhan.png` 一张；其余全部复用现成素材 + CSS/Canvas 绘制。
- `work/exam_demo/make_board_play.py`：从 `index.html` + `board_css.txt` + `board_build.js.txt` 生成 `board_play.html`。
- `work/exam_demo/build_exam_js.py`：把 `board_play.html` 封装为游戏内 `js/exam.js`（DOM overlay，`Exam.open({onPass,onExit})`）。
'''
io.open(R + 'work/exam_demo/README.md', 'w', encoding='utf-8').write(demo_readme)

# ---------- README.md ----------
readme_append = '''

---

## 附：2026-12-24 中忍考试 · 第一场「笔试」（接入第二章开头）

- **接入流程**：`main.js` 的 `Game.startChapter` 拦截第二章（`chapter.id === 2 && !opts.skipExam && root.Exam`）：先打开笔试 overlay（`scene='exam'`），合格点「继续：第二场『死亡森林』」→ `onPass` 进入第二章开场剧情 `ch2_pre` → 死亡森林战斗；点「返回标题」→ `onExit` 回标题；`opts.skipExam=true` 可跳过（自动化/调试用）。第一章通关后自动进入第二章时同样触发；`goTitle` 会关闭 overlay。
- **棋盘课桌视觉（零新增人物素材）**：
  - 左侧 12×9 课桌棋盘：20 名考生 = 第七班（小樱/佐助/鸣人）+ 同学；**「白」替换为药师兜**（用户提供 `忍界战旗素材/药师兜/zhan.png`，仅裁透明边 → `assets/img/units/kabuto_zhan.png` 26×67，已注册 `assets.js` UNITS，资源 451→452）。
  - 考生直接使用现成 `assets/img/units/<key>_idle.png` 第 1 帧站在 CSS 木质课桌后（桌沿遮住下半身，无坐姿素材）；伊比喜用 `portraits/ibiki.png` 圆框立在讲台（无待机动画）；黑板/课桌/试卷/铅笔/地板/视线/「会」「盯」/事件横幅全部 CSS 绘制。
- **玩法规则**：
  - 每题随机「会做本题」同学（金框「会」）+ 伊比喜扫视一排（红条）；在视线排上抄答案记 1 次违纪，满 5 次立刻不合格。
  - 佐助「写轮眼·拷贝」（得到答案并自动填入正确项；目标在被盯排时仍被抓 +1 违纪）；小樱「优等生」（直接答对，**整场 3 次上限** + 冷却隔题，按钮显示剩余次数/次数用尽）与「举手提问」（视线→第 2 排）；鸣人「影分身·骚动」（视线→第 3 排）。
  - **手动作答**：A-D 选项改为可点击按钮（数字键 1-4 亦可），按所选判对/错，未选=留白；偷到答案后自动选中正确项，也可改选。
  - **每题 10 秒倒计时**：顶栏新增「本题倒计时」圆环时钟（`qTimerChip`），最后 3 秒红色紧迫演出（`#stage.urgent`：屏幕红晕脉动 `#pressure`、题卡红边、数字跳动、背景压暗），每秒「滴答」WebAudio 合成（`audio.js` 新增 `synth_tick` / `synth_tick_urgent` / `synth_timeup` / `synth_event`），超时自动交卷并闪红震屏。
  - **考场随机事件（方案 C，6 种）**：第 2 题起约 45% 概率（前 4 题未出现则第 5 题必出一次）触发：雏田·白眼 / 药师兜·递答案（本题直接得到答案）、赤丸·传纸条（视线→第 1 排）、鹿丸·麻烦死了（→第 2 排）、丁次·薯片咔嚓（→第 3 排）、志乃·虫群遮视线（视线失效）；底部蓝色「考场插曲」横幅 + 对应考生座位蓝框高亮 + 提示音。
  - 十题后第十题心理战（88→7 弃权，三次「放弃/绝不放弃」）→ 结算面板 4 项统计（答对/答错/违纪/评价或留白）；合格可继续或再考一次，不合格可重试本场或返回标题。
- **文件**：`js/exam.js`（由 `work/exam_demo/build_exam_js.py` 从 `work/exam_demo/board_play.html` 生成的自包含 DOM overlay，CSS 注入，图片经 `Assets.resolveUrl` 解析兼容单文件 data URI）；`js/main.js` 接入 `startChapter` / `scene='exam'` 分支 / 输入守卫 / `goTitle` 关闭；`js/audio.js` 4 个 synth 音效；`js/assets.js` 注册 `kabuto_zhan`；`index.html` 引入 `js/exam.js`。独立 Demo：`work/exam_demo/board_play.html`（v2）、`board_mock.html`、`index.html`、`shots/17~21`。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（新增 `runExamIntegrationTests`；四章 60 场模拟）；无头 Edge 实测：452/452 资源 0 失败；第二章开始 → 笔试棋盘 20 座/药师兜/倒计时/事件/手动选答/优等生 3 次 → 合格 → 第二章 `ch2_pre` 剧情 → 跳过剧情进入死亡森林战斗（`Game._lastError=null`）；放弃/违纪→失败面板；返回标题；`goTitle` 关闭 overlay；单文件 `dist/火影忍者-忍界战棋.html`（58.66MB，455 资源）内 data URI 正常加载；已复制 `deploy/index.html`（**线上尚未重新发布**）。截图 `screenshots/577~584`（`577_written_exam_ch2_start.png`、`578_written_exam_urgent_timer.png`、`579_written_exam_random_event.png`、`580_written_exam_kabuto_study.png`、`581_written_exam_pass.png`、`582_ch2_story_after_exam.png`、`583_ch2_battle_after_exam.png`、`584_written_exam_fail.png`）。
'''
s = io.open(R + 'README.md', encoding='utf-8').read()
if '## 附：2026-12-24 中忍考试' not in s:
    io.open(R + 'README.md', 'w', encoding='utf-8').write(s.rstrip() + readme_append)

# ---------- AGENT_HANDOFF.md ----------
handoff_append = '''
- 2026-12-24 **中忍考试第一场「笔试」接入第二章开头（棋盘课桌 DOM overlay + 倒计时/事件/药师兜）**：`js/exam.js`（由 `work/exam_demo/build_exam_js.py` 从 `work/exam_demo/board_play.html` 生成，自包含 CSS + HTML 模板 + 逻辑，图片经 `Assets.resolveUrl` 兼容单文件包）提供 `Exam.open({onPass,onExit})/close()/isOpen()`。棋盘 4×5=20 考生：考生用现成 `*_idle.png` 第 1 帧站在 CSS 课桌后；伊比喜 `portraits/ibiki.png` 圆框讲台；**白→药师兜** `assets/img/units/kabuto_zhan.png`（用户提供 `药师兜/zhan.png` 仅裁透明边 26×67，assets.js UNITS 注册，资源 451→452）。规则：佐助写轮眼拷贝/小樱优等生（**整场 3 次上限** + 隔题冷却）/举手提问→第 2 排/鸣人影分身→第 3 排；A-D 选项可点击手动选答（数字键 1-4，按所选判对错/留白，作弊后自动填正确项）；**每题 10 秒倒计时** `QUESTION_TIME=10`：顶栏 `qTimerChip` 环形时钟 + 最后 3 秒 `stage.urgent`（`#pressure` 红晕、题卡红边、数字跳动、背景压暗）+ 每秒 `synth_tick`/末 3 秒 `synth_tick_urgent`（audio.js 新增 `synth_tick`/`synth_tick_urgent`/`synth_timeup`/`synth_event`），超时自动交卷（`submitQuestion(true)`）。随机事件 6 种（`EXAM_EVENTS`：雏田·白眼/药师兜·递答案→得答案；赤丸→视线1排、鹿丸→2排、丁次→3排；志乃·虫群遮视线→视线 -1 失效），第 2 题起 45%（前 4 题未出第 5 题必出），蓝色「考场插曲」横幅 + 座位 `eventing` 蓝框。`main.js`：`startChapter` 拦截 `chapter.id===2`（`opts.skipExam` 可跳过）→ `scene='exam'` + `root.Exam.open({onPass:begin, onExit:goTitle})`；loop 铺底色、keydown/onDown 守卫、`goTitle` 关闭；`index.html` 引入 `exam.js`；结算 `rNext` 继续第二章/`rExit` 返回标题。验证：`node --check` 全绿；`test_core` 全过（新增 `runExamIntegrationTests`）；无头 Edge：452/452 资源、第二章→笔试→合格→`ch2_pre`→`storySkip`→死亡森林战斗（err null）、放弃失败→返回标题、单文件 455 资源 data URI 正常；已重建 `dist` 并复制 `deploy/index.html`（线上未重新发布）；截图 `screenshots/577~584`；Demo `work/exam_demo/board_play.html` v2 同步（`shots/17~21`）。
'''
s = io.open(R + 'AGENT_HANDOFF.md', encoding='utf-8').read()
if '2026-12-24 **中忍考试第一场' not in s:
    io.open(R + 'AGENT_HANDOFF.md', 'w', encoding='utf-8').write(s.rstrip() + '\n' + handoff_append)

# ---------- memory naruto-tactics-game.md ----------
mem_add = '''
## 2026-12-24 中忍考试第一场「笔试」接入第二章开头 + 棋盘课桌/倒计时/随机事件
- 先用独立 Demo 迭代：`work/exam_demo/index.html`（座位表）→ `board_mock.html`（棋盘课桌零新增美术视觉 Mock）→ `board_play.html`（棋盘课桌完整玩法；生成器 `make_board_play.py` + `board_css.txt` + `board_build.js.txt`）；用户认可后封装进游戏。
- 视觉：考生用现成 `*_idle.png` 第 1 帧站在 CSS 木质课桌后（桌沿遮腿，无坐姿素材）；伊比喜 `portraits/ibiki.png` 圆框讲台（无待机动画）；黑板/课桌/试卷/地板/视线/`会`/`盯`/事件横幅全 CSS 绘制。**白→药师兜**：用户给 `药师兜/zhan.png`，仅裁透明边 → `assets/img/units/kabuto_zhan.png` 26×67（assets.js UNITS 注册，资源 451→452）；原 20 人名单用 `sound_ninja` 补位音忍考生。
- 玩法：手动选答（A-D 按钮可点 + 数字键 1-4，按所选判对/错/留白；作弊/事件得到答案自动填正确项）；小樱「优等生」整场 3 次上限（`STUDY_USES=3`，`studyLeft`，冷却隔题，提示剩 N 次/次数用尽）；**每题 10 秒倒计时**（`QUESTION_TIME=10`，顶栏 `qTimerChip` 圆环 + 数字；最后 3 秒 `stage.urgent` + `#pressure` 红晕 + 题卡红边 + `tickpulse`；每秒 `synth_tick`、末 3 秒 `synth_tick_urgent`；超时 `synth_timeup` + 闪红震屏 + 自动交卷）；随机事件 6 种（第 2 题起 45%，前 4 题未出第 5 题必出：雏田/药师兜·递答案、赤丸→1排、鹿丸→2排、丁次→3排、志乃·虫群遮视线 gaze -1），底部蓝色横幅 + 座位 `eventing` 蓝框 + `synth_event`。
- 接入：`js/exam.js`（由 `build_exam_js.py` 从 `board_play.html` 自动生成：CSS 作用域 `#examRoot`、DOM 模板字符串、DOM refs 改为 let+bindDom、AudioMan synth、`Exam.open({onPass,onExit})/close/isOpen`）；`main.js` `startChapter` 拦截 `chapter.id===2 && !opts.skipExam && root.Exam` → `scene='exam'` + `Exam.open({onPass:begin, onExit:goTitle})`；loop 铺底色、keydown/onDown 守卫、goTitle 关闭；`index.html` 加 `js/exam.js`；`audio.js` 新增 4 个 synth；结算按钮：合格 rNext 继续第二章（onPass）/再考一次，不合格 rRetry/返回标题 rExit。
- 坑：① `submitBtn.addEventListener('click', submitQuestion)` 会把 MouseEvent 当 `auto` 参数 → 必须包 `() => submitQuestion()`；② `exam.js` open 时必须显式 `buildSeats()`（原 demo 启动段调用，封装时漏了导致棋盘空白）；③ board_play 由 index.html 生成，改 index 需同步 generator 的 NAMES/ROWS/IDLE 与 renderExam 锚点；④ 每次改 demo 后 toast 原 top:14 会盖住新增倒计时——已移到 top:70。
- 验证：`node --check`；`node tools/test_core.js`（新增 `runExamIntegrationTests`）；无头 Edge 全流程：452/452 资源、第二章→笔试 20 座/倒计时/事件/手动选答/优等生 3 次→合格→ch2_pre→storySkip→死亡森林战斗（err null）；放弃/违纪失败→返回标题；单文件 58.66MB 455 资源 data URI 正常；`deploy/index.html` 已同步但**线上未重新发布**；截图 577~584；`work/exam_demo/shots/17~21`。
'''
mp = MEM + 'naruto-tactics-game.md'
m = io.open(mp, encoding='utf-8').read()
if '2026-12-24 中忍考试第一场「笔试」接入第二章开头' not in m:
    io.open(mp, 'w', encoding='utf-8').write(m.rstrip() + '\n' + mem_add)
    print('memory updated')

# ---------- MEMORY.md index hook ----------
p = MEM + 'MEMORY.md'
s = io.open(p, encoding='utf-8').read()
a = '资源439，截图510~513'
b = '资源439，截图510~513；2026-12-24 第二章开头接入中忍考试·第一场「笔试」（js/exam.js DOM overlay 棋盘课桌/白→药师兜 kabuto_zhan.png/手动选答/优等生整场3次/每题10秒倒计时+滴答+红屏紧迫/6种考场随机事件，opts.skipExam 可跳过，截图577~584，单文件455资源，deploy已同步线上未重发）'
if '2026-12-24 第二章开头接入中忍考试' not in s:
    assert a in s, 'MEMORY hook anchor missing'
    s = s.replace(a, b, 1)
    io.open(p, 'w', encoding='utf-8').write(s)
    print('MEMORY.md updated')
print('docs updated')
