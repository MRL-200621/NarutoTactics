/* NarutoTactics - 中忍考试第一场「笔试」特殊关卡（棋盘课桌版 DOM overlay）
 * 由 work/exam_demo/build_exam_js.py 从 board_play.html 封装生成：
 *  - 10 题情报战（每题 10 秒倒计时 + 滴答声 + 紧迫红屏）→ 第十题心理战 → 合格/不合格
 *  - 零新增角色素材：考生用现成 *_idle.png 第 1 帧 + CSS 课桌遮挡；药师兜用 kabuto_zhan.png；
 *    伊比喜用 portraits/ibiki.png 圆框；课桌/黑板/视线/事件横幅均为 CSS 绘制。
 *  - 游戏接入：Exam.open({ onPass, onExit })，入口在 main.js startChapter(第二章前)。
 */
(function (root) {
  'use strict';
  const CSS_TEXT = "#examRoot { position: fixed; inset: 0; z-index: 9999; background: #05060b; }\n#examRoot, #examRoot * { box-sizing: border-box; }\n\n  \n  \n  #examRoot img { -webkit-user-drag: none; user-select: none; }\n  #examRoot #viewport { position: fixed; inset: 0; background: radial-gradient(ellipse at center, #121522 0%, #05060b 75%); }\n  #examRoot #stage {\n    position: absolute; left: 50%; top: 50%; width: 1280px; height: 720px;\n    transform-origin: center center; overflow: hidden;\n    background: #0a0c15;\n    box-shadow: 0 30px 80px rgba(0,0,0,.8);\n  }\n  #examRoot #stage.shake { animation: stageShake .4s linear; }\n  @keyframes stageShake {\n    0%,100% { transform-origin: center; }\n    20% { margin-left: -6px; margin-top: 3px; }\n    40% { margin-left: 5px; margin-top: -3px; }\n    60% { margin-left: -4px; margin-top: 2px; }\n    80% { margin-left: 3px; margin-top: -1px; }\n  }\n\n  \n  #examRoot #bg {\n    position: absolute; inset: 0;\n    background: #0b0d16 center/cover no-repeat;\n    filter: brightness(.62) saturate(.92);\n    transform: scale(1.02);\n  }\n  #examRoot #vignette {\n    position: absolute; inset: 0; pointer-events: none;\n    background:\n      radial-gradient(ellipse at center, rgba(6,8,16,0.05) 0%, rgba(6,8,16,0.62) 100%),\n      linear-gradient(rgba(6,8,16,.38), rgba(6,8,16,.10) 28%, rgba(6,8,16,.55));\n  }\n  #examRoot #flash {\n    position: absolute; inset: 0; pointer-events: none; z-index: 38;\n    background: radial-gradient(circle, rgba(255,60,60,.15) 20%, rgba(255,20,20,.7));\n    opacity: 0; transition: opacity .12s ease;\n  }\n  #examRoot #flash.on { opacity: 1; }\n  #examRoot #flash.white { background: #fff; }\n\n  #examRoot .hidden { display: none !important; }\n\n  \n  #examRoot #topbar {\n    position: absolute; left: 18px; top: 12px; right: 18px; height: 54px;\n    display: flex; align-items: center; justify-content: space-between;\n    padding: 0 18px; z-index: 5;\n    background: linear-gradient(90deg, rgba(8,11,22,.93), rgba(8,11,22,.72));\n    border: 1px solid rgba(240,195,106,.35); border-radius: 10px;\n    box-shadow: 0 6px 24px rgba(0,0,0,.35);\n  }\n  #examRoot .titleblock { display: flex; align-items: baseline; gap: 12px; }\n  #examRoot .titleblock h1 {\n    margin: 0; font-size: 22px; letter-spacing: 3px; color: #f0c36a;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", \"Microsoft YaHei\", serif;\n    text-shadow: 0 0 18px rgba(240,195,106,.35);\n  }\n  #examRoot .titleblock .sub { font-size: 12px; color: #aab3cf; letter-spacing: 1px; }\n  #examRoot .mock-pill {\n    font-size: 11px; color: #1c1205; background: linear-gradient(#f0c36a,#c9922f);\n    padding: 2px 10px; border-radius: 10px; letter-spacing: 1px; font-weight: 700;\n    align-self: center;\n  }\n  #examRoot #clock {\n    font-family: Consolas, \"Courier New\", monospace; font-size: 20px; letter-spacing: 2px;\n    color: #fff0cf; background: rgba(0,0,0,.38); border: 1px solid rgba(240,195,106,.28);\n    border-radius: 6px; padding: 3px 16px;\n  }\n  #examRoot .topright { display: flex; align-items: center; gap: 20px; }\n  #examRoot #qCounter { font-size: 14px; color: #efe2c2; letter-spacing: 1px; }\n  #examRoot .suspicion { display: flex; align-items: center; gap: 7px; font-size: 13px; color: #d8d2c0; }\n  #examRoot #pips { display: flex; gap: 5px; }\n  #examRoot .pip {\n    width: 13px; height: 13px; border-radius: 50%;\n    border: 1px solid rgba(255,120,120,.55); background: rgba(255,90,90,.06);\n    transition: all .18s ease;\n  }\n  #examRoot .pip.on {\n    background: radial-gradient(circle at 35% 35%, #ffb0b0, #ff3d3d 60%, #a50f0f);\n    border-color: #ff8a8a; box-shadow: 0 0 10px rgba(255,70,70,.85);\n  }\n\n  \n  #examRoot .panel {\n    background: rgba(8,11,22,.82);\n    border: 1px solid rgba(240,195,106,.32);\n    border-radius: 10px;\n    box-shadow: 0 10px 34px rgba(0,0,0,.42);\n    backdrop-filter: blur(2px);\n  }\n  #examRoot .card-label {\n    display: flex; justify-content: space-between; align-items: center;\n    font-size: 11px; letter-spacing: 2px; color: #d5a94e; font-weight: 600;\n  }\n  #examRoot .card-label .hint { color: #7f89a8; font-size: 10px; letter-spacing: 0; font-weight: 400; }\n\n  \n  #examRoot #seatPanel {\n    position: absolute; left: 18px; top: 74px; width: 860px; height: 632px;\n    padding: 10px 14px 12px 14px; z-index: 4;\n  }\n  #examRoot #seatPanel .panel-head {\n    display: flex; justify-content: space-between; align-items: center;\n    height: 24px; margin-bottom: 4px; font-size: 13px; color: #e8d9b0; letter-spacing: 1px;\n  }\n  #examRoot .legend { display: flex; align-items: center; gap: 12px; font-size: 10.5px; color: #9aa5c4; letter-spacing: 0; }\n  #examRoot .legend .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 4px; vertical-align: -1px; }\n  #examRoot .dot.know { background: #ffd87a; box-shadow: 0 0 6px rgba(255,210,110,.9); }\n  #examRoot .dot.team { background: #7ab8ff; box-shadow: 0 0 6px rgba(120,180,255,.8); }\n  #examRoot .dot.gaze { background: #ff5a5a; box-shadow: 0 0 6px rgba(255,90,90,.9); }\n\n  #examRoot #seatGrid {\n    position: relative; height: 582px; border-radius: 8px; overflow: hidden;\n    display: flex; flex-direction: column;\n    border: 1px solid rgba(240,195,106,.22);\n    background:\n      radial-gradient(ellipse at 50% 0%, rgba(255,200,120,.14) 0%, rgba(10,10,16,0) 55%),\n      repeating-linear-gradient(90deg, rgba(20,14,10,.28) 0 2px, rgba(0,0,0,0) 2px 44px),\n      linear-gradient(180deg, #3a2a1c 0%, #2d2017 40%, #231912 100%);\n    box-shadow: inset 0 0 70px rgba(0,0,0,.7);\n  }\n  #examRoot #podium { position: relative; height: 74px; flex: 0 0 74px; z-index: 3; }\n  #examRoot #blackboard {\n    position: absolute; left: 250px; right: 168px; top: 5px; height: 58px;\n    background: linear-gradient(#1d3d30, #163126);\n    border: 6px solid #5c3b21; border-radius: 4px;\n    box-shadow: 0 6px 16px rgba(0,0,0,.55), inset 0 0 26px rgba(0,0,0,.45);\n    display: flex; align-items: center; justify-content: center;\n    color: rgba(238,240,226,.62); font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", serif;\n    font-size: 16px; letter-spacing: 7px; text-shadow: 0 0 4px rgba(255,255,255,.15);\n    overflow: hidden;\n  }\n  #examRoot #blackboard::before { content: \"\"; position: absolute; inset: 6px 14px; border-bottom: 1px dashed rgba(238,240,226,.14); }\n  #examRoot #blackboard small {\n    position: absolute; right: 12px; bottom: 4px; font-size: 10px; letter-spacing: 1px;\n    color: rgba(238,240,226,.34); font-family: \"Microsoft YaHei\", sans-serif;\n  }\n  #examRoot #ibikiWrap { position: absolute; left: 22px; top: 3px; display: flex; align-items: center; gap: 8px; }\n  #examRoot #ibikiAva {\n    position: relative; width: 68px; height: 68px; border-radius: 50%; overflow: hidden;\n    border: 2px solid #f0c36a; background: #1c1530; flex-shrink: 0;\n    box-shadow: 0 0 0 2px rgba(0,0,0,.5), 0 0 18px rgba(240,195,106,.35);\n  }\n  #examRoot #ibikiAva img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 22%; display: block; }\n  #examRoot #ibikiAva::after {\n    content: \"\"; position: absolute; left: 0; right: 0; bottom: 0; height: 16px;\n    background: linear-gradient(rgba(0,0,0,0), rgba(10,8,6,.85));\n  }\n  #examRoot #ibikiText { line-height: 1.25; width: 142px; }\n  #examRoot #ibikiText b { display: block; font-size: 13px; color: #ffe2a8; letter-spacing: 1px; }\n  #examRoot #ibikiText span { display: block; font-size: 10px; color: #9aa5c4; letter-spacing: 1px; }\n  #examRoot #ibikiText em { display: block; margin-top: 2px; font-style: normal; font-size: 9px; color: #d9b76c; letter-spacing: 0; }\n  #examRoot #eyeBadge {\n    position: absolute; right: 14px; top: 22px;\n    padding: 5px 12px; border-radius: 14px; font-size: 11.5px; color: #ffd0d0;\n    background: rgba(50,12,16,.85); border: 1px solid rgba(255,90,90,.6);\n    box-shadow: 0 0 14px rgba(255,70,70,.25); white-space: nowrap;\n    animation: eyePulse 1.6s ease-in-out infinite;\n  }\n  @keyframes eyePulse { 0%,100% { box-shadow: 0 0 10px rgba(255,70,70,.2); } 50% { box-shadow: 0 0 18px rgba(255,90,90,.5); } }\n\n  #examRoot #rows { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 4px; margin-top: 2px; padding-bottom: 2px; }\n  #examRoot .seat-row { position: relative; flex: 1; min-height: 0; display: flex; gap: 6px; padding-left: 24px; }\n  #examRoot .row-label {\n    position: absolute; left: 0; top: 0; bottom: 0; width: 20px;\n    display: flex; align-items: center; justify-content: center;\n    writing-mode: vertical-rl; font-size: 11px; letter-spacing: 3px; color: #8c98ba;\n    transition: color .2s;\n  }\n  #examRoot .seat-row.gaze::before {\n    content: \"\"; position: absolute; left: -4px; right: -4px; top: -2px; bottom: -2px;\n    border-radius: 10px; pointer-events: none; z-index: 0;\n    background: linear-gradient(90deg, rgba(255,70,70,.20), rgba(255,70,70,.07));\n    border: 1px solid rgba(255,95,95,.72);\n    box-shadow: 0 0 20px rgba(255,70,70,.28), inset 0 0 22px rgba(255,70,70,.10);\n    animation: gazePulse 1.5s ease-in-out infinite;\n  }\n  #examRoot .seat-row.gaze .row-label { color: #ff8a8a; text-shadow: 0 0 8px #ff5a5a; }\n  @keyframes gazePulse { 0%,100% { opacity: .7; } 50% { opacity: 1; } }\n\n  #examRoot .seat {\n    flex: 1; min-width: 0; position: relative; z-index: 1; cursor: default;\n    border-radius: 8px; border: 1px solid rgba(130,140,180,.16);\n    background: rgba(8,10,18,.14);\n    transition: box-shadow .2s, border-color .2s, background .2s;\n  }\n  #examRoot .seat.team { border-color: rgba(240,195,106,.35); background: rgba(28,24,20,.22); }\n  \n  #examRoot .seat .unit {\n    position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%);\n    overflow: hidden; z-index: 1; pointer-events: none;\n  }\n  #examRoot .seat .unit img {\n    display: block; height: 100%; width: auto; max-width: none;\n    image-rendering: pixelated; image-rendering: crisp-edges;\n  }\n  #examRoot .seat.team .unit img { filter: drop-shadow(0 2px 2px rgba(0,0,0,.5)); }\n  #examRoot .seat .desk {\n    position: absolute; left: 5px; right: 5px; bottom: 0; height: 46px; z-index: 2;\n    border-radius: 4px 4px 7px 7px; border-top: 3px solid #9b6a3d;\n    background:\n      repeating-linear-gradient(90deg, rgba(255,220,170,.045) 0 7px, rgba(0,0,0,0) 7px 16px),\n      linear-gradient(180deg, #7d502d 0%, #5c391f 30%, #3f2513 100%);\n    box-shadow: 0 7px 10px rgba(0,0,0,.55), inset 0 2px 0 rgba(255,220,170,.18), inset 0 -6px 10px rgba(0,0,0,.35);\n  }\n  #examRoot .seat .desk::before\n#examRoot .seat .desk::after {\n    content: \"\"; position: absolute; bottom: -7px; width: 5px; height: 10px;\n    background: #2b1a0e; border-radius: 0 0 2px 2px;\n  }\n  #examRoot .seat .desk::before { left: 9px; } #examRoot .seat .desk::after { right: 9px; }\n  #examRoot .seat .paper {\n    position: absolute; left: 14px; top: -7px; width: 46px; height: 16px;\n    background:\n      repeating-linear-gradient(180deg, rgba(0,0,0,0) 0 3px, rgba(90,80,60,.35) 3px 4px),\n      #f2ebd8;\n    border-radius: 1px; transform: rotate(-4deg);\n    box-shadow: 0 2px 4px rgba(0,0,0,.4);\n  }\n  #examRoot .seat .pencil {\n    position: absolute; right: 14px; top: -3px; width: 24px; height: 3px;\n    background: linear-gradient(90deg, #e7c15c 0 3px, #d9a94c 3px 80%, #3a2a1a 80%);\n    transform: rotate(9deg); border-radius: 1px; box-shadow: 0 1px 2px rgba(0,0,0,.4);\n  }\n  #examRoot .seat .nametag {\n    position: absolute; left: 50%; bottom: 3px; transform: translateX(-50%); z-index: 4;\n    padding: 1px 8px; border-radius: 7px; font-size: 10.5px; line-height: 15px;\n    color: #f0e8d3; background: rgba(12,8,5,.66); border: 1px solid rgba(240,195,106,.22);\n    white-space: nowrap; letter-spacing: .3px;\n  }\n  #examRoot .seat.sakura .nametag { border-color: rgba(255,158,203,.8); color: #ffd3e8; }\n  #examRoot .seat.sasuke .nametag { border-color: rgba(122,184,255,.8); color: #cfe4ff; }\n  #examRoot .seat.naruto .nametag { border-color: rgba(255,180,90,.85); color: #ffe0b8; }\n  #examRoot .seat .team-tag {\n    position: absolute; left: 6px; top: 5px; z-index: 4;\n    font-size: 8.5px; line-height: 14px; padding: 0 5px; border-radius: 6px;\n    background: linear-gradient(#f6d48c, #d9a53d); color: #241604; font-weight: 700;\n  }\n\n  #examRoot .seat.knower {\n    border-color: rgba(255,216,122,.75); background: rgba(80,58,18,.22);\n    box-shadow: 0 0 24px rgba(255,205,100,.32), inset 0 0 22px rgba(255,205,100,.10);\n  }\n  #examRoot .seat.knower .unit img { filter: drop-shadow(0 0 5px rgba(255,222,140,.95)) drop-shadow(0 2px 2px rgba(0,0,0,.4)); }\n  #examRoot .seat.knower::after {\n    content: \"会\"; position: absolute; right: 7px; top: 5px; z-index: 5;\n    width: 22px; height: 22px; border-radius: 50%;\n    display: flex; align-items: center; justify-content: center;\n    background: linear-gradient(#ffe49a, #d99a2b); color: #231400;\n    font-size: 12px; font-weight: 800; box-shadow: 0 0 10px rgba(255,210,110,.9);\n  }\n  #examRoot .seat.knower.watched {\n    border-color: rgba(255,100,100,.85); background: rgba(86,22,24,.24);\n    box-shadow: 0 0 24px rgba(255,70,70,.42), inset 0 0 22px rgba(255,70,70,.12);\n  }\n  #examRoot .seat.knower.watched .unit img { filter: drop-shadow(0 0 6px rgba(255,90,90,.95)) drop-shadow(0 2px 2px rgba(0,0,0,.4)); }\n  #examRoot .seat.knower.watched::after {\n    content: \"盯\"; background: linear-gradient(#ffb3b3, #d63b3b); color: #fff;\n    box-shadow: 0 0 12px rgba(255,70,70,.95);\n  }\n  @keyframes dangerPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.04); } }\n\n  \n  #examRoot #sidePanel {\n    position: absolute; left: 890px; top: 74px; width: 372px; height: 632px; z-index: 4;\n    display: flex; flex-direction: column; gap: 8px;\n  }\n  #examRoot #qCard { height: 298px; padding: 11px 13px; position: relative; overflow: hidden; }\n  #examRoot #qCard .q-ind { color: #fff0cf; letter-spacing: 1px; }\n  #examRoot #qText {\n    margin: 6px 0 6px; font-size: 17px; line-height: 1.44; min-height: 74px;\n    color: #fff4dd; letter-spacing: .4px;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", \"Microsoft YaHei\", serif;\n  }\n  #examRoot #opts { display: flex; flex-direction: column; gap: 3px; }\n  #examRoot .opt {\n    display: flex; align-items: center; gap: 8px;\n    padding: 3px 7px; border-radius: 6px; font-size: 12.5px; line-height: 1.25;\n    color: #c1c8dc; background: rgba(255,255,255,.025); border: 1px solid transparent;\n    transition: all .2s ease;\n  }\n  #examRoot .opt .k { color: #e7bb5e; font-weight: 700; min-width: 12px; font-family: Consolas, monospace; }\n  #examRoot .opt.correct {\n    color: #eaffef; background: rgba(70,200,130,.16); border-color: rgba(100,230,160,.62);\n    box-shadow: 0 0 12px rgba(70,200,130,.18);\n  }\n  #examRoot .opt.correct .k { color: #9bf0bd; }\n  #examRoot .opt.correct::after { content: \"✓\"; margin-left: auto; color: #8df0b4; font-weight: 700; }\n  #examRoot #answerState { margin-top: 5px; font-size: 11px; color: #8e98b8; min-height: 15px; }\n  #examRoot #answerState .ok { color: #8df0b4; }\n  #examRoot #answerState .warn { color: #ffb0a8; }\n\n  #examRoot #actionCard { flex: 1; padding: 10px 12px 9px; display: flex; flex-direction: column; min-height: 0; }\n  #examRoot .actor { display: flex; align-items: center; gap: 5px; margin-top: 6px; }\n  #examRoot .actor-ava {\n    width: 34px; height: 34px; border-radius: 50%; overflow: hidden; flex-shrink: 0;\n    border: 1px solid rgba(240,195,106,.55); background: #1a2036;\n  }\n  #examRoot .actor-ava img { width: 100%; height: 100%; object-fit: cover; display: block; }\n  #examRoot .actor-main { width: 38px; flex-shrink: 0; line-height: 1.15; }\n  #examRoot .actor-name { font-size: 12px; color: #f2e7c8; }\n  #examRoot .actor-role { font-size: 8.5px; color: #8894b6; margin-top: 2px; }\n  #examRoot .actor-btns { flex: 1; display: flex; gap: 4px; min-width: 0; }\n  #examRoot .act-btn {\n    flex: 1; min-width: 0; min-height: 40px; padding: 3px 3px;\n    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;\n    border-radius: 7px; border: 1px solid rgba(140,155,205,.45);\n    background: rgba(38,46,78,.78); color: #eaedf9; cursor: pointer;\n    font-family: inherit; font-size: 11.5px; line-height: 1.15; transition: all .15s ease;\n  }\n  #examRoot .act-btn small { font-size: 8.5px; color: #95a1c4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }\n  #examRoot .act-btn:hover:not(:disabled) { background: rgba(66,80,134,.9); border-color: #f0c36a; }\n  #examRoot .act-btn:active:not(:disabled) { transform: translateY(1px); }\n  #examRoot .act-btn:disabled { opacity: .38; cursor: default; }\n  #examRoot .act-btn.danger { border-color: rgba(255,105,105,.8); background: rgba(88,28,34,.62); }\n  #examRoot .act-btn.danger small { color: #ff9b9b; }\n  #examRoot .act-btn.done { border-color: rgba(110,220,160,.45); background: rgba(28,64,48,.55); }\n  #examRoot .act-btn.done small { color: #8fe0b0; }\n\n  #examRoot #gazeInfo {\n    margin-top: auto; padding-top: 5px; border-top: 1px dashed rgba(255,255,255,.13);\n    display: flex; justify-content: space-between; align-items: center; gap: 8px;\n    font-size: 10.5px; color: #c8d0e6; letter-spacing: .2px;\n  }\n  #examRoot #gazeInfo .g-left { color: #ffb3b3; white-space: nowrap; }\n  #examRoot #gazeInfo .g-right { color: #ffd98a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  #examRoot #gazeInfo.danger .g-left { color: #ff7d7d; font-weight: 700; text-shadow: 0 0 8px rgba(255,90,90,.8); }\n  #examRoot #gazeInfo.danger .g-right { color: #ff9b9b; }\n\n  #examRoot #submitBtn {\n    height: 54px; border-radius: 10px; cursor: pointer;\n    border: 1px solid #ffe3a0; background: linear-gradient(#f0c36a, #c9922f);\n    color: #1c1205; font-size: 18px; font-weight: 800; letter-spacing: 2px;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", \"Microsoft YaHei\", serif;\n    box-shadow: 0 6px 20px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.45);\n    transition: all .15s ease;\n  }\n  #examRoot #submitBtn:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }\n  #examRoot #submitBtn:active:not(:disabled) { transform: translateY(1px); }\n  #examRoot #submitBtn:disabled { opacity: .5; cursor: default; filter: grayscale(.3); }\n\n  \n  #examRoot #toast {\n    position: absolute; left: 50%; top: 70px; transform: translate(-50%, -8px);\n    max-width: 900px; padding: 7px 22px; border-radius: 22px; z-index: 50;\n    background: rgba(9,12,24,.97); border: 1px solid rgba(240,195,106,.6);\n    color: #ffe9b8; font-size: 13.5px; letter-spacing: .5px; white-space: nowrap;\n    opacity: 0; pointer-events: none; transition: opacity .22s ease, transform .22s ease;\n    box-shadow: 0 10px 28px rgba(0,0,0,.6);\n  }\n  #examRoot #toast.show { opacity: 1; transform: translate(-50%, 0); }\n  #examRoot #toast.bad { border-color: #ff6b6b; color: #ffc3c0; box-shadow: 0 0 24px rgba(255,70,70,.35); }\n  #examRoot #toast.good { border-color: #6fe3a0; color: #c9ffe0; box-shadow: 0 0 24px rgba(80,220,140,.25); }\n\n  \n  #examRoot #tenthScreen { position: absolute; inset: 0; z-index: 60; display: none; overflow: hidden; }\n  #examRoot #tenthScreen.show { display: block; }\n  #examRoot #tenthScreen.shake { animation: stageShake .42s linear; }\n  #examRoot #tenthBg {\n    position: absolute; inset: 0;\n    background: #0b0d16 center/cover no-repeat;\n    filter: brightness(.24) saturate(.62) blur(1px); transform: scale(1.04);\n  }\n  #examRoot #tenthShade {\n    position: absolute; inset: 0;\n    background:\n      radial-gradient(ellipse at 27% 46%, rgba(86,28,64,.42) 0%, rgba(8,8,18,.24) 42%, rgba(3,4,10,.78) 100%),\n      linear-gradient(rgba(4,6,12,.35), rgba(4,6,12,.12) 40%, rgba(4,6,12,.65));\n  }\n  #examRoot #tenthTop {\n    position: absolute; left: 30px; top: 22px; right: 30px; z-index: 3;\n    display: flex; justify-content: space-between; align-items: center;\n  }\n  #examRoot #tenthTop .t-title {\n    font-size: 22px; letter-spacing: 4px; color: #f0c36a;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", \"Microsoft YaHei\", serif;\n    text-shadow: 0 0 18px rgba(240,195,106,.3);\n  }\n  #examRoot #tenthTop .t-sub { font-size: 12px; color: #9aa5c4; letter-spacing: 1px; margin-left: 12px; }\n  #examRoot #remainBadge {\n    padding: 7px 18px; border-radius: 20px; font-size: 13px; color: #d9d2c2;\n    background: rgba(8,11,22,.82); border: 1px solid rgba(240,195,106,.38);\n  }\n  #examRoot #remainBadge b { color: #ff9b9b; font-size: 20px; font-family: Consolas, monospace; margin: 0 4px; }\n  #examRoot #tenthKanji {\n    position: absolute; right: 60px; top: 110px; z-index: 2;\n    writing-mode: vertical-rl; font-size: 154px; line-height: 1;\n    letter-spacing: 26px; color: rgba(255,220,160,.055);\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", serif; pointer-events: none;\n  }\n  #examRoot #tenthPortraitWrap {\n    position: absolute; left: 62px; top: 102px; width: 430px; z-index: 3;\n    text-align: center; transition: opacity .3s ease, transform .3s ease;\n  }\n  #examRoot #tenthPortraitWrap.hide { opacity: 0; transform: translateY(12px); pointer-events: none; }\n  #examRoot #portraitFrame {\n    width: 430px; height: 430px; margin: 0 auto; border-radius: 18px; overflow: hidden;\n    border: 2px solid rgba(240,195,106,.5); background: #151024;\n    box-shadow: 0 22px 60px rgba(0,0,0,.68), inset 0 0 60px rgba(0,0,0,.55);\n    transition: border-color .3s ease, box-shadow .3s ease;\n  }\n  #examRoot #portraitFrame img { width: 100%; height: 100%; object-fit: cover; display: block; }\n  #examRoot #portraitFrame.pop { animation: portPop .35s ease; }\n  @keyframes portPop { 0% { transform: scale(.965); opacity: .5; } 100% { transform: scale(1); opacity: 1; } }\n  #examRoot #tenthPortraitWrap.naruto #portraitFrame {\n    border-color: #ffb45a; box-shadow: 0 0 62px rgba(255,150,60,.5), 0 22px 60px rgba(0,0,0,.6);\n  }\n  #examRoot #tenthPortraitWrap.anko #portraitFrame {\n    border-color: #d59cff; box-shadow: 0 0 48px rgba(190,130,255,.4), 0 22px 60px rgba(0,0,0,.6);\n  }\n  #examRoot #portraitName { margin-top: 14px; font-size: 24px; letter-spacing: 4px; color: #ffe6b0; font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", serif; }\n  #examRoot #portraitTitle { margin-top: 4px; font-size: 12px; letter-spacing: 2px; color: #9aa5c4; }\n\n  #examRoot #dialogueBox {\n    position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%);\n    width: 1184px; min-height: 156px; padding: 16px 28px 18px; z-index: 6;\n    background: rgba(8,11,22,.94); border: 1px solid rgba(240,195,106,.55);\n    border-radius: 12px; cursor: pointer; box-shadow: 0 14px 44px rgba(0,0,0,.6);\n  }\n  #examRoot #dlgSpk { display: flex; align-items: baseline; gap: 10px; min-height: 22px; }\n  #examRoot #dlgName { font-size: 15px; font-weight: 700; letter-spacing: 2px; color: #ffd98a; }\n  #examRoot #dlgTitle { font-size: 11px; color: #8f9ab8; letter-spacing: 1px; }\n  #examRoot #dlgText {\n    margin-top: 7px; font-size: 21px; line-height: 1.62; color: #f8f1e2; min-height: 68px;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", \"Microsoft YaHei\", serif; letter-spacing: .6px;\n  }\n  #examRoot #dlgHint {\n    position: absolute; right: 22px; bottom: 11px; font-size: 11px; color: #9aa5c4;\n    animation: blinkHint 1.25s ease-in-out infinite; display: none;\n  }\n  #examRoot #dialogueBox.done #dlgHint { display: block; }\n  @keyframes blinkHint { 0%,100% { opacity: .35; } 50% { opacity: 1; } }\n\n  #examRoot #choices {\n    position: absolute; right: 36px; bottom: 200px;\n    display: none; gap: 18px; z-index: 7;\n  }\n  #examRoot #choices.show { display: flex; animation: choiceIn .28s ease; }\n  @keyframes choiceIn { 0% { opacity: 0; transform: translateY(10px); } 100% { opacity: 1; transform: none; } }\n  #examRoot .choice-btn {\n    min-width: 252px; padding: 13px 24px 12px; border-radius: 12px; cursor: pointer;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", \"Microsoft YaHei\", serif;\n    font-size: 21px; letter-spacing: 3px; border: 2px solid; transition: all .15s ease;\n    display: flex; flex-direction: column; align-items: center; gap: 2px;\n  }\n  #examRoot .choice-btn small { font-size: 10px; letter-spacing: 0; opacity: .7; font-family: \"Microsoft YaHei\", sans-serif; }\n  #examRoot .choice-btn.giveup {\n    background: rgba(34,38,56,.92); border-color: rgba(150,160,190,.55); color: #c8cee0;\n  }\n  #examRoot .choice-btn.giveup:hover { background: rgba(56,62,86,.95); border-color: #ff9b9b; color: #ffd0d0; }\n  #examRoot .choice-btn.stick {\n    background: linear-gradient(#f6d17c, #d69b32); border-color: #fff0c0; color: #261704;\n    box-shadow: 0 0 30px rgba(255,190,80,.55); animation: pulseGold 1.3s ease-in-out infinite;\n  }\n  #examRoot .choice-btn.stick:hover { filter: brightness(1.08); }\n  @keyframes pulseGold {\n    0%,100% { box-shadow: 0 0 18px rgba(255,190,80,.4); }\n    50% { box-shadow: 0 0 38px rgba(255,205,100,.8); }\n  }\n\n  \n  #examRoot #resultOverlay {\n    position: absolute; inset: 0; z-index: 80; display: none;\n    align-items: center; justify-content: center;\n    background: rgba(4,6,12,.86); backdrop-filter: blur(3px);\n  }\n  #examRoot #resultOverlay.show { display: flex; }\n  #examRoot .result-card {\n    width: 780px; padding: 34px 46px 30px; text-align: center; border-radius: 16px; border: 2px solid #f0c36a;\n    background: linear-gradient(180deg, rgba(20,24,42,.98), rgba(9,12,24,.98));\n    box-shadow: 0 30px 90px rgba(0,0,0,.75), inset 0 0 60px rgba(240,195,106,.06);\n    animation: cardIn .32s ease;\n  }\n  #examRoot .result-card.fail { border-color: #e05a5a; box-shadow: 0 30px 90px rgba(0,0,0,.75), inset 0 0 60px rgba(224,90,90,.07); }\n  @keyframes cardIn { 0% { opacity: 0; transform: translateY(14px) scale(.97); } 100% { opacity: 1; transform: none; } }\n  #examRoot .r-kicker { font-size: 12px; letter-spacing: 6px; color: #9aa5c4; }\n  #examRoot .r-title {\n    margin: 6px 0 2px; font-size: 52px; letter-spacing: 10px; color: #f6d17c;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", serif; text-shadow: 0 0 30px rgba(246,209,124,.4);\n  }\n  #examRoot .result-card.fail .r-title { color: #ff8a8a; text-shadow: 0 0 30px rgba(255,100,100,.35); }\n  #examRoot .r-sub {\n    max-width: 640px; margin: 10px auto 16px; font-size: 16px; line-height: 1.75; color: #ded6c2;\n    font-family: \"STKaiti\", \"KaiTi\", \"Kaiti SC\", \"Microsoft YaHei\", serif;\n  }\n  #examRoot .r-stats { display: flex; justify-content: center; gap: 36px; margin: 16px 0 22px; }\n  #examRoot .stat { min-width: 96px; }\n  #examRoot .stat b { display: block; font-size: 30px; color: #fff0d0; font-family: Consolas, \"Microsoft YaHei\", sans-serif; }\n  #examRoot .stat span { display: block; margin-top: 2px; font-size: 11px; color: #8f9ab8; letter-spacing: 1px; }\n  #examRoot .r-note { font-size: 12px; color: #d9b76c; margin: -8px 0 16px; letter-spacing: .5px; }\n  #examRoot .r-btns { display: flex; justify-content: center; gap: 16px; }\n  #examRoot .r-btn {\n    padding: 11px 36px; border-radius: 10px; cursor: pointer; font-size: 16px; letter-spacing: 2px;\n    font-family: inherit; border: 1px solid; transition: all .15s ease;\n  }\n  #examRoot .r-btn.main {\n    background: linear-gradient(#f0c36a, #c9922f); border-color: #ffe3a0; color: #1c1205; font-weight: 700;\n  }\n  #examRoot .r-btn.main:hover { filter: brightness(1.08); }\n  #examRoot .r-btn.ghost { background: rgba(40,46,72,.6); border-color: rgba(140,155,205,.5); color: #d6ddf2; }\n  #examRoot .r-btn.ghost:hover { background: rgba(60,70,108,.8); }\n  #examRoot .r-foot { margin-top: 16px; font-size: 11px; color: #6f7b9c; letter-spacing: .5px; }\n\n  \n  #examRoot .timer-cluster { display: flex; align-items: center; gap: 10px; }\n  #examRoot #qTimerChip {\n    display: flex; align-items: center; gap: 8px; height: 44px;\n    padding: 4px 12px 4px 8px; border-radius: 10px;\n    background: rgba(0,0,0,.38); border: 1px solid rgba(240,195,106,.32);\n    transition: border-color .2s, background .2s, box-shadow .2s;\n  }\n  #examRoot .qt-ring {\n    width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0; position: relative;\n    display: flex; align-items: center; justify-content: center;\n    background: conic-gradient(#f0c36a calc(var(--p, 1) * 360deg), rgba(255,255,255,.13) 0);\n  }\n  #examRoot .qt-ring::before { content: \"\"; position: absolute; inset: 3px; border-radius: 50%; background: #0b0e18; }\n  #examRoot .qt-ring span { position: relative; z-index: 1; font-size: 13px; line-height: 1; color: #f0c36a; }\n  #examRoot .qt-body { line-height: 1.1; }\n  #examRoot .qt-label { font-size: 9px; letter-spacing: 1px; color: #b9c0d6; }\n  #examRoot .qt-time { display: flex; align-items: baseline; gap: 2px; margin-top: 1px; }\n  #examRoot .qt-time b {\n    display: inline-block; font-family: Consolas, \"Courier New\", monospace;\n    font-size: 18px; color: #ffecb8; line-height: 1; min-width: 46px;\n  }\n  #examRoot .qt-time small { font-size: 10px; color: #aab3cf; }\n  #examRoot #qTimerChip.urgent {\n    border-color: #ff6b6b; background: rgba(70,12,16,.78);\n    box-shadow: 0 0 18px rgba(255,60,60,.45); animation: timerPulse .55s ease-in-out infinite;\n  }\n  #examRoot #qTimerChip.urgent .qt-ring { background: conic-gradient(#ff4d4d calc(var(--p, 1) * 360deg), rgba(255,255,255,.13) 0); }\n  #examRoot #qTimerChip.urgent .qt-ring span { color: #ff9b9b; }\n  #examRoot #qTimerChip.urgent .qt-time b { color: #ff9b9b; }\n  #examRoot #qTimerChip.urgent .qt-label { color: #ffb3b3; }\n  #examRoot #qTimerNum.tickpulse { animation: tickNum .22s ease; }\n  #examRoot #stage.urgent #qTimerNum.tickpulse { animation: tickNumUrgent .22s ease; }\n  @keyframes tickNum { 0% { transform: scale(1.22); } 100% { transform: scale(1); } }\n  @keyframes tickNumUrgent { 0% { transform: scale(1.4); color: #ff6060; } 100% { transform: scale(1); } }\n  @keyframes timerPulse { 0%,100% { box-shadow: 0 0 12px rgba(255,60,60,.35); } 50% { box-shadow: 0 0 26px rgba(255,60,60,.75); } }\n\n  #examRoot #pressure {\n    position: absolute; inset: 0; pointer-events: none; z-index: 36; opacity: 0;\n    transition: opacity .25s ease;\n    background: radial-gradient(ellipse at center, rgba(255,40,40,0) 50%, rgba(255,25,25,.34) 100%);\n    box-shadow: inset 0 0 110px rgba(255,20,20,.6);\n  }\n  #examRoot #stage.urgent #pressure { opacity: 1; animation: pressurePulse .55s ease-in-out infinite; }\n  @keyframes pressurePulse { 0%,100% { opacity: .5; } 50% { opacity: 1; } }\n  #examRoot #stage.urgent #qCard { border-color: rgba(255,95,95,.82); box-shadow: 0 0 26px rgba(255,60,60,.35), inset 0 0 30px rgba(255,40,40,.08); }\n  #examRoot #stage.urgent #bg { filter: brightness(.5) saturate(1.05); }\n  #examRoot #bg { transition: filter .3s ease; }\n\n  \n  #examRoot button.opt { font-family: inherit; text-align: left; width: 100%; cursor: pointer; }\n  #examRoot button.opt:hover { background: rgba(255,255,255,.06); border-color: rgba(240,195,106,.35); }\n  #examRoot .opt.selected:not(.correct) {\n    color: #ffe9bd; background: rgba(240,195,106,.13); border-color: rgba(240,195,106,.72);\n    box-shadow: 0 0 10px rgba(240,195,106,.16);\n  }\n  #examRoot .opt.selected:not(.correct) .k { color: #ffe08a; }\n  #examRoot .opt.selected:not(.correct)::after { content: \"已选\"; margin-left: auto; font-size: 10px; color: #ffd87a; font-weight: 400; }\n  #examRoot .opt.correct::after { content: \"✓\"; }\n\n  \n  #examRoot #eventBanner {\n    position: absolute; left: 50%; bottom: 6px; transform: translate(-50%, 10px); z-index: 30;\n    display: flex; align-items: center; gap: 8px; max-width: 94%;\n    padding: 7px 16px 7px 10px; border-radius: 22px;\n    background: rgba(8,12,24,.95); border: 1px solid rgba(130,215,255,.65);\n    box-shadow: 0 8px 26px rgba(0,0,0,.55), 0 0 20px rgba(90,190,255,.22);\n    opacity: 0; pointer-events: none; transition: opacity .22s ease, transform .22s ease;\n  }\n  #examRoot #eventBanner.show { opacity: 1; transform: translate(-50%, 0); }\n  #examRoot #eventBanner .ev-tag {\n    flex-shrink: 0; font-size: 9px; letter-spacing: 2px; color: #0b1622; font-weight: 700;\n    background: linear-gradient(#a8e2ff, #5cb2e6); padding: 3px 8px; border-radius: 12px;\n  }\n  #examRoot #eventBanner .ev-badge { flex-shrink: 0; font-size: 11px; color: #9ee2ff; font-weight: 700; }\n  #examRoot #eventBanner .ev-text { font-size: 12px; color: #eaf5ff; line-height: 1.35; }\n  #examRoot .seat.eventing {\n    border-color: rgba(150,220,255,.85) !important;\n    box-shadow: 0 0 22px rgba(100,200,255,.42), inset 0 0 18px rgba(100,200,255,.12) !important;\n  }\n  #examRoot .r-stats { gap: 26px; }\n  #examRoot .stat { min-width: 84px; }\n\n  \n  #examRoot .tut-target {\n    position: relative; z-index: 30;\n    outline: 3px solid #ffe08a; outline-offset: 3px;\n    box-shadow: 0 0 0 4px rgba(255,224,138,.22), 0 0 28px rgba(255,200,90,.9) !important;\n    animation: tutPulse .85s ease-in-out infinite;\n  }\n  @keyframes tutPulse { 0%,100% { outline-color: rgba(255,224,138,.55); } 50% { outline-color: #fff4cc; } }\n  #examRoot #tutBubble {\n    position: absolute; left: 32px; bottom: 12px; width: 794px; z-index: 40;\n    display: none; align-items: center; gap: 12px; padding: 9px 14px; border-radius: 12px;\n    background: rgba(10,12,24,.96); border: 2px solid #f0c36a;\n    box-shadow: 0 10px 36px rgba(0,0,0,.65), 0 0 26px rgba(240,195,106,.28); color: #fff2d8;\n  }\n  #examRoot #tutBubble.show { display: flex; }\n  #examRoot .tut-step {\n    flex-shrink: 0; font-size: 10px; letter-spacing: 1px; padding: 3px 8px; border-radius: 10px;\n    background: rgba(240,195,106,.16); color: #ffd98a; border: 1px solid rgba(240,195,106,.45); white-space: nowrap;\n  }\n  #examRoot #tutText { flex: 1; font-size: 12.5px; line-height: 1.55; color: #f3ead8; }\n  #examRoot #tutText b { color: #ffe08a; }\n  #examRoot #tutNext {\n    flex-shrink: 0; padding: 8px 18px; border-radius: 9px; cursor: pointer; font-family: inherit;\n    font-size: 14px; font-weight: 700; color: #1c1205; border: 1px solid #ffe3a0;\n    background: linear-gradient(#f6d17c,#d69b32); box-shadow: 0 0 18px rgba(255,200,90,.45);\n  }\n  #examRoot #tutNext.hidden { display: none; }\n  #examRoot #qTimerChip.tut .qt-ring { background: conic-gradient(#aab3cf 360deg, rgba(255,255,255,.13) 0); }\n  #examRoot #qTimerChip.tut .qt-ring span { color: #cfd6ea; }\n  #examRoot #qTimerChip.tut .qt-time b { color: #cfd6ea; min-width: 22px; }\n";
  const HTML_TEMPLATE = "<div id=\"viewport\">\n  <div id=\"stage\">\n    <div id=\"bg\"></div>\n    <div id=\"vignette\"></div>\n\n    <!-- ================= EXAM ================= -->\n    <div id=\"examScreen\">\n      <header id=\"topbar\">\n        <div class=\"titleblock\">\n          <h1>中忍考试 · 第一场</h1>\n          <span class=\"sub\">笔试 —— 森乃伊比喜</span>\n          <span class=\"mock-pill\">棋盘课桌版</span>\n        </div>\n        <div class=\"timer-cluster\">\n          <div id=\"clock\">45:00</div>\n          <div id=\"qTimerChip\">\n            <div class=\"qt-ring\" id=\"qtRing\"><span>⏱</span></div>\n            <div class=\"qt-body\">\n              <div class=\"qt-label\" id=\"qtLabel\">本题倒计时</div>\n              <div class=\"qt-time\"><b id=\"qTimerNum\">10.0</b><small>秒</small></div>\n            </div>\n          </div>\n        </div>\n        <div class=\"topright\">\n          <div id=\"qCounter\">第 1 / 10 题</div>\n          <div class=\"suspicion\">违纪 <span id=\"pips\"></span></div>\n        </div>\n      </header>\n\n      <section id=\"seatPanel\" class=\"panel\">\n        <div class=\"panel-head\">\n          <span>考场棋盘 · 12×9 课桌视图</span>\n          <div class=\"legend\">\n            <span><i class=\"dot know\"></i>会做本题</span>\n            <span><i class=\"dot team\"></i>第七班</span>\n            <span><i class=\"dot gaze\"></i>监考视线</span>\n          </div>\n        </div>\n        <div id=\"eventBanner\"><span class=\"ev-tag\">考场插曲</span><span class=\"ev-badge\" id=\"evBadge\"></span><span class=\"ev-text\" id=\"evText\"></span></div>\n        <div id=\"seatGrid\">\n          <div id=\"podium\">\n            <div id=\"blackboard\">中 忍 考 试 · 第 一 场 笔 试<small>第十题：？</small></div>\n            <div id=\"ibikiWrap\">\n              <div id=\"ibikiAva\"><img src=\"assets/img/portraits/ibiki.png\" alt=\"森乃伊比喜\"></div>\n              <div id=\"ibikiText\"><b>森乃伊比喜</b><span>第一场主考官</span><em>立绘圆框 · 无待机动画</em></div>\n            </div>\n            <div id=\"eyeBadge\">👁 正在扫视：第 1 排</div>\n          </div>\n          <div id=\"rows\"></div>\n        </div>\n      </section>\n\n      <aside id=\"sidePanel\">\n        <div id=\"qCard\" class=\"panel\">\n          <div class=\"card-label\"><span>QUESTION</span><span class=\"q-ind\" id=\"qIndex\">01 / 10</span></div>\n          <div id=\"qText\"></div>\n          <div id=\"opts\"></div>\n          <div id=\"answerState\"></div>\n        </div>\n\n        <div id=\"actionCard\" class=\"panel\">\n          <div class=\"card-label\"><span>第七班行动</span><span class=\"hint\">每人每题可行动 1 次</span></div>\n\n          <div class=\"actor\">\n            <div class=\"actor-ava\"><img src=\"assets/img/avatars/sasuke.png\" alt=\"\"></div>\n            <div class=\"actor-main\"><div class=\"actor-name\">佐助</div><div class=\"actor-role\">写轮眼</div></div>\n            <div class=\"actor-btns\">\n              <button class=\"act-btn\" id=\"btnSasuke\"><span>写轮眼·拷贝</span><small id=\"noteSasuke\"></small></button>\n            </div>\n          </div>\n\n          <div class=\"actor\">\n            <div class=\"actor-ava\"><img src=\"assets/img/avatars/sakura.png\" alt=\"\"></div>\n            <div class=\"actor-main\"><div class=\"actor-name\">小樱</div><div class=\"actor-role\">优等生</div></div>\n            <div class=\"actor-btns\">\n              <button class=\"act-btn\" id=\"btnSakuraStudy\"><span>优等生</span><small id=\"noteSakuraStudy\"></small></button>\n              <button class=\"act-btn\" id=\"btnSakuraHand\"><span>举手提问</span><small id=\"noteSakuraHand\">引开视线 → 第 2 排</small></button>\n            </div>\n          </div>\n\n          <div class=\"actor\">\n            <div class=\"actor-ava\"><img src=\"assets/img/avatars/naruto.png\" alt=\"\"></div>\n            <div class=\"actor-main\"><div class=\"actor-name\">鸣人</div><div class=\"actor-role\">影分身/偷看</div></div>\n            <div class=\"actor-btns\">\n              <button class=\"act-btn\" id=\"btnNaruto\"><span>影分身·骚动</span><small id=\"noteNaruto\">引开视线 → 第 3 排</small></button>\n              <button class=\"act-btn\" id=\"btnNarutoPeek\"><span>偷看</span><small id=\"noteNarutoPeek\">瞄旁边考生的答案</small></button>\n            </div>\n          </div>\n\n          <div id=\"gazeInfo\">\n            <span class=\"g-left\" id=\"gazeLeft\"></span>\n            <span class=\"g-right\" id=\"gazeRight\"></span>\n          </div>\n        </div>\n\n        <button id=\"submitBtn\">提交本题 →</button>\n      </aside>\n\n      <div id=\"tutBubble\">\n        <div class=\"tut-step\" id=\"tutStep\">引导 1 / 4</div>\n        <div id=\"tutText\"></div>\n        <button id=\"tutNext\">下一步 →</button>\n      </div>\n    </div>\n\n    <!-- ================= TENTH QUESTION ================= -->\n    <div id=\"tenthScreen\">\n      <div id=\"tenthBg\"></div>\n      <div id=\"tenthShade\"></div>\n      <div id=\"tenthTop\">\n        <div><span class=\"t-title\">第一场 · 笔试</span><span class=\"t-sub\">第十题</span></div>\n        <div id=\"remainBadge\">考场剩余 <b id=\"remainNum\">88</b> 人</div>\n      </div>\n      <div id=\"tenthKanji\">第十题</div>\n      <div id=\"tenthPortraitWrap\">\n        <div id=\"portraitFrame\"><img id=\"portraitImg\" src=\"assets/img/portraits/ibiki.png\" alt=\"\"></div>\n        <div id=\"portraitName\">森乃伊比喜</div>\n        <div id=\"portraitTitle\">第一场主考官 · 特别上忍</div>\n      </div>\n      <div id=\"choices\">\n        <button class=\"choice-btn giveup\" id=\"btnGiveUp\">放弃作答<small>按 1 · 离场</small></button>\n        <button class=\"choice-btn stick\" id=\"btnStick\">绝不放弃<small>按 2 · 坚持作答</small></button>\n      </div>\n      <div id=\"dialogueBox\">\n        <div id=\"dlgSpk\"><span id=\"dlgName\"></span><span id=\"dlgTitle\"></span></div>\n        <div id=\"dlgText\"></div>\n        <div id=\"dlgHint\">点击 / 空格 继续 ▸</div>\n      </div>\n    </div>\n\n    <!-- ================= RESULT ================= -->\n    <div id=\"resultOverlay\">\n      <div class=\"result-card\" id=\"resultCard\">\n        <div class=\"r-kicker\">中忍考试 · 第一场 笔试</div>\n        <div class=\"r-title\" id=\"rTitle\"></div>\n        <div class=\"r-sub\" id=\"rSub\"></div>\n        <div class=\"r-stats\" id=\"rStats\"></div>\n        <div class=\"r-note\" id=\"rNote\"></div>\n        <div class=\"r-btns\" id=\"rBtns\"></div>\n        <div class=\"r-foot\" id=\"rFoot\"></div>\n      </div>\n    </div>\n\n    <div id=\"pressure\"></div>\n    <div id=\"flash\"></div>\n    <div id=\"toast\"></div>\n  </div>\n</div>";

  function asset(p) {
    return (root.Assets && root.Assets.resolveUrl) ? root.Assets.resolveUrl(p) : p;
  }


  /* ============================================================
     数据
     ============================================================ */
  const NAMES = {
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
  ];
  const TEAM_KEYS = ['sakura', 'sasuke', 'naruto'];
  const ALL_SEATS = [];
  ROWS.forEach((row, r) => row.forEach((key, c) => {
    ALL_SEATS.push({ key, name: NAMES[key], row: r, col: c, team: TEAM_KEYS.indexOf(key) >= 0 });
  }));
  const TEAM = {};
  ALL_SEATS.forEach(s => { if (s.team) TEAM[s.key] = s; });
  const NARUTO_ROW = TEAM.naruto ? TEAM.naruto.row : 2;
  const SASUKE_ROW = TEAM.sasuke ? TEAM.sasuke.row : 1;

  /* 引导阶段热身题（不计入 10 题、不计时） */
  const TUTORIAL_QUESTION = { q: '热身题：忍者学校毕业考试中，鸣人最不擅长的科目是（）。', opts: ['忍术', '体术', '分身术', '幻术'], ans: 2 };
  const QUESTIONS = [
    { q: '默写木叶村全部街道名称与门牌号（含地下街）。', opts: ['128 条', '216 条', '304 条', '超出答题区'], ans: 2 },
    { q: '计算一枚苦无以 32m/s 飞行时，第 3 秒末的动能损耗率。', opts: ['0.4%', '1.2%', '2.8%', '苦无不做微积分'], ans: 1 },
    { q: '木叶上忍人数占全村人口的比例是多少？', opts: ['3.6%', '5.2%', '7.8%', '保密'], ans: 0 },
    { q: '按顺序默写「火遁·豪火球之术」的全部 6 个印。', opts: ['巳未申亥午寅', '子丑寅卯辰巳', '寅巳午申亥子', '哪有 6 个印'], ans: 0 },
    { q: '跑遍木叶村一整圈，共需消耗多少卡路里？', opts: ['1240', '1980', '2360', '跑不完'], ans: 2 },
    { q: '中忍考试第二场「死亡森林」的精确面积（保留两位小数）。', opts: ['10.00 km²', '15.83 km²', '20.64 km²', '见试卷背面'], ans: 1 },
    { q: '以下哪一项不属于忍者三大基础忍术？', opts: ['分身术', '变身术', '替身术', '影分身术'], ans: 3 },
    { q: '画出「一尾守鹤」的完整封印术式（）。', opts: ['少一笔都不行', '53 笔', '64 笔', '用尺子量'], ans: 2 },
    { q: '计算「手里剑影分身之术」每枚手里剑的旋转角速度。', opts: ['42 rad/s', '56 rad/s', '84 rad/s', '老师也不会'], ans: 2 },
    { q: '默写初代火影「木遁·树界降诞」的查克拉流向图。', opts: ['9 个节点', '12 个节点', '16 个节点', '这题超纲了'], ans: 3 },
  ];

  const SPEAKERS = {
    ibiki: { name: '森乃伊比喜', title: '第一场主考官 · 特别上忍', img: 'assets/img/portraits/ibiki.png', cls: 'ibiki' },
    naruto: { name: '漩涡鸣人', title: '第七班 · 吊车尾', img: 'assets/img/portraits/naruto.png', cls: 'naruto' },
    anko: { name: '御手洗红豆', title: '第二场主考官', img: 'assets/img/portraits/anko.png', cls: 'anko' },
    narrator: { name: '旁白', title: '', img: null, cls: 'narrator' },
  };

  const TENTH = {
    intro: [
      { who: 'ibiki', text: '……时间到。全体停笔。' },
      { who: 'ibiki', text: '在公布第十题之前，我先把规则说清楚。' },
      { who: 'ibiki', text: '第十题——若放弃作答，本次笔试立刻不合格。而且，以后也永远失去参加中忍考试的资格。' },
      { who: 'ibiki', text: '如果选择作答却答错了……同样，永远失去资格。' },
      { who: 'ibiki', text: '那么，我给你们一个选择：放弃，还是作答？' },
    ],
    drain: [
      { who: 'ibiki', text: '弃权者，举手，然后离开考场。', remain: 65 },
      { who: 'ibiki', text: '……人少了。继续。', remain: 43 },
      { who: 'ibiki', text: '还有要退出的吗？', remain: 21 },
      { who: 'ibiki', text: '……只剩最后几个人了。', remain: 7 },
      { who: 'ibiki', text: '最后一次确认。你们，要放弃吗？', choose: true },
    ],
    pressure1: [
      { who: 'ibiki', text: '……哦？那我再确认一次。现在放弃，还能参加今后的考试。' },
      { who: 'ibiki', text: '回答我——你到底选哪个？', choose: true },
    ],
    pressure2: [
      { who: 'ibiki', text: '最后一次。答错就永远失去资格，也要作答吗？' },
      { who: 'ibiki', text: '……想清楚。这是最后的警告。', choose: true },
    ],
    naruto: [
      { who: 'naruto', text: '少废话！我不会放弃的！' },
      { who: 'naruto', text: '就算一辈子当个下忍，我也要成为火影！' },
      { who: 'ibiki', text: '……合格。' },
    ],
    pass: [
      { who: 'ibiki', text: '我宣布——在场留下的所有人，第一场考试，全员合格！' },
      { who: 'ibiki', text: '第十题真正的考题，是「面对恐惧也绝不退缩的觉悟」。……你们已经给出了答案。' },
      { who: 'ibiki', text: '（低声）……不过，这家伙一题都没写啊。有意思。', when: () => state.correct === 0 },
      { who: 'narrator', text: '哗啦——！考场的窗玻璃被人从外面一脚踹碎。', shake: true },
      { who: 'anko', text: '时间到！第一场考试结束！' },
      { who: 'anko', text: '接下来——第二场「死亡森林」，都给我跟上！' },
    ],
  };

  /* ============================================================
     状态
     ============================================================ */
  const state = {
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
    tutorialStep: 0,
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
  const qTimer = { active: false, deadline: 0, remain: QUESTION_TIME, lastSec: 0, raf: null };

  /* ============================================================
     DOM
     ============================================================ */
  let stage = null;
  let examScreen = null;
  let seatGrid = null;
  let rowsEl = null;
  let eyeBadge = null;
  let qCounter = null;
  let qIndex = null;
  let qText = null;
  let opts = null;
  let answerState = null;
  let clock = null;
  let qTimerChip = null;
  let qTimerNum = null;
  let qtRing = null;
  let qtLabel = null;
  let pips = null;
  let eventBanner = null;
  let evBadge = null;
  let evText = null;
  let btnSasuke = null;
  let noteSasuke = null;
  let btnSakuraStudy = null;
  let noteSakuraStudy = null;
  let btnSakuraHand = null;
  let noteSakuraHand = null;
  let btnNaruto = null;
  let noteNaruto = null;
  let btnNarutoPeek = null;
  let noteNarutoPeek = null;
  let gazeInfo = null;
  let gazeLeft = null;
  let gazeRight = null;
  let submitBtn = null;
  let toastEl = null;
  let flashEl = null;
  let tutBubble = null;
  let tutStepEl = null;
  let tutText = null;
  let tutNext = null;

  let tenthScreen = null;
  let remainNum = null;
  let tenthPortraitWrap = null;
  let portraitImg = null;
  let portraitFrame = null;
  let portraitName = null;
  let portraitTitle = null;
  let dialogueBox = null;
  let dlgName = null;
  let dlgTitle = null;
  let dlgText = null;
  let choicesEl = null;
  let btnGiveUp = null;
  let btnStick = null;

  let resultOverlay = null;
  let resultCard = null;
  let rTitle = null;
  let rSub = null;
  let rStats = null;
  let rNote = null;
  let rBtns = null;
  let rFoot = null;

  /* ============================================================
     自适应缩放（固定 1280×720 舞台）
     ============================================================ */
  function fitStage() {
    const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  }

  /* ============================================================
     构建座位表
     ============================================================ */
  function buildSeats() {
    rowsEl.innerHTML = '';
    ROWS.forEach((rowKeys, r) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'seat-row';
      rowEl.dataset.row = String(r);
      let html = '<div class="row-label">第 ' + (r + 1) + ' 排</div>';
      rowKeys.forEach((k, c) => {
        const team = TEAM_KEYS.indexOf(k) >= 0;
        const m = IDLE[k];
        const scale = k === 'kabuto' ? 1.5 : (m.h > 60 ? 1.4 : 1.6);
        const fw = Math.round(m.w * scale), fh = Math.round(m.h * scale);
        const flip = c >= 3; // 右侧两列镜像朝左，面向中间
        const src = asset(k === 'kabuto' ? 'assets/img/units/kabuto_zhan.png' : 'assets/img/units/' + k + '_idle.png');
        html += '<div class="seat' + (team ? ' team ' + k : '') + '" data-row="' + r + '" data-col="' + c + '" data-key="' + k + '">' +
          (team ? '<span class="team-tag">七班</span>' : '') +
          '<div class="unit" style="width:' + fw + 'px;height:' + fh + 'px;">' +
            '<img src="' + src + '" alt=""' + (flip ? ' style="transform:scaleX(-1)"' : '') + '>' +
          '</div>' +
          '<div class="desk">' +
            '<div class="paper"></div><div class="pencil"></div>' +
            '<div class="nametag">' + NAMES[k] + '</div>' +
          '</div>' +
          '</div>';
      });
      rowEl.innerHTML = html;
      rowsEl.appendChild(rowEl);
    });
  }

  /* ============================================================
     小工具
     ============================================================ */
  function formatTime(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function toast(msg, kind) {
    toastEl.textContent = msg;
    toastEl.className = 'show ' + (kind || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = ''; }, 2400);
  }
  function shakeStage() {
    stage.classList.remove('shake');
    void stage.offsetWidth;
    stage.classList.add('shake');
    setTimeout(() => stage.classList.remove('shake'), 430);
  }
  function flashRed() {
    flashEl.classList.remove('white');
    flashEl.classList.add('on');
    setTimeout(() => flashEl.classList.remove('on'), 190);
  }
  function flashWhite() {
    flashEl.classList.add('white', 'on');
    setTimeout(() => flashEl.classList.remove('on', 'white'), 170);
  }

  /* ============================================================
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
    if (qTimerChip) qTimerChip.classList.remove('tut');
    if (qtLabel) qtLabel.textContent = '本题倒计时';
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

  function isAdjacentKnower() {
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

  /* ============================================================
     考试主循环
     ============================================================ */
  function newRound() {
    state.tutorialStep = 0;
    hideTutorialUI();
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
  }

  function renderExam() {
    const tut = state.phase === 'tutorial';
    const q = tut ? TUTORIAL_QUESTION : QUESTIONS[state.round];
    qCounter.textContent = tut ? '引导 · 热身题' : '第 ' + (state.round + 1) + ' / ' + QUESTIONS.length + ' 题';
    qIndex.textContent = tut ? '引导' : String(state.round + 1).padStart(2, '0') + ' / ' + QUESTIONS.length;

    // 时钟
    const left = 45 * 60 - state.round * 240;
    clock.textContent = formatTime(left);

    // 题目
    qText.textContent = q.q;
    opts.innerHTML = q.opts.map((t, i) => {
      let cls = 'opt';
      if (state.known && i === q.ans) cls += ' correct';
      if (state.selected === i) cls += ' selected';
      return '<button type="button" class="' + cls + '" data-i="' + i + '"' + (tut ? ' disabled' : '') + '><span class="k">' + 'ABCD'[i] + '</span><span>' + t + '</span></button>';
    }).join('');
    if (state.known) {
      answerState.innerHTML = '<span class="ok">✓ 已得到答案：' + 'ABCD'[q.ans] +
        (state.selected === q.ans ? '（已自动选中）' : '（当前所选：' + (state.selected == null ? '无' : 'ABCD'[state.selected]) + '）') + '</span>';
    } else if (state.selected != null) {
      answerState.innerHTML = '<span class="ok">已选：' + 'ABCD'[state.selected] + ' · 提交即按此作答（也可继续用技能确认答案）</span>';
    } else {
      answerState.innerHTML = '<span>尚未得到答案 · 可点选项自己作答，或直接提交留白</span>';
    }

    // 嫌疑格
    pips.innerHTML = Array.from({ length: 5 }, (_, i) =>
      '<span class="pip' + (i < state.suspicion ? ' on' : '') + '"></span>').join('');

    // 座位表：视线 / 会做 / 被盯
    const k = state.knower;
    const watched = !!(k && state.gazeRow === k.row);
    document.querySelectorAll('.seat-row').forEach(el => {
      el.classList.toggle('gaze', Number(el.dataset.row) === state.gazeRow);
    });
    const evObj = state.eventId ? EXAM_EVENTS.find(e => e.id === state.eventId) : null;
    document.querySelectorAll('.seat').forEach(el => {
      const isK = !!(k && Number(el.dataset.row) === k.row && Number(el.dataset.col) === k.col);
      el.classList.toggle('knower', isK);
      el.classList.toggle('watched', isK && watched);
      el.classList.toggle('eventing', !!(evObj && evObj.seat === el.dataset.key));
    });
    eyeBadge.textContent = state.gazeRow < 0 ? '👁 视线被虫群遮挡' : '👁 正在扫视：第 ' + (state.gazeRow + 1) + ' 排';

    // 按钮状态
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

    // 提交按钮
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

  }

  function selectOption(i) {
    if (state.phase !== 'exam' || state.busy) return;
    if (!(i >= 0 && i < 4)) return;
    state.selected = i;
    renderExam();
  }

  /* ---------- 行动 ---------- */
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

  /* ---------- 提交本题 ---------- */
  function submitQuestion(auto) {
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
  }

  /* ============================================================
     第十题（对话 / 心理战）
     ============================================================ */
  const tenth = {
    seqName: null,
    lines: [],
    idx: 0,
    typing: false,
    typeTimer: null,
    full: '',
    doneTyping: false,
    doneCb: null,
    awaitingChoice: false,
    choiceFrom: null,
  };

  function startTenth() {
    state.phase = 'tenth';
    stopQuestionTimer();
    hideEventBanner();
    examScreen.classList.add('hidden');
    tenthScreen.classList.add('show');
    remainVal = 88; remainTarget = 88;
    if (remainTimer) { clearInterval(remainTimer); remainTimer = null; }
    remainNum.textContent = '88';
    choicesEl.classList.remove('show');
    dialogueBox.classList.remove('done');
    dlgText.textContent = '';
    dlgName.textContent = ''; dlgTitle.textContent = '';
    tenth.awaitingChoice = false;
    tenth.typing = false;
    if (tenth.typeTimer) clearInterval(tenth.typeTimer);
    setSpeaker('ibiki', true);
    playSeq('intro');
  }

  function setSpeaker(who, force) {
    const sp = SPEAKERS[who] || SPEAKERS.ibiki;
    dlgName.textContent = sp.name || '';
    dlgTitle.textContent = sp.title || '';
    if (sp.img) {
      tenthPortraitWrap.classList.remove('hide');
      tenthPortraitWrap.classList.remove('ibiki', 'naruto', 'anko');
      tenthPortraitWrap.classList.add(sp.cls);
      if (force || portraitImg.getAttribute('data-src') !== sp.img) {
        portraitImg.src = asset(sp.img);
        portraitImg.setAttribute('data-src', sp.img);
        portraitName.textContent = sp.name;
        portraitTitle.textContent = sp.title;
        portraitFrame.classList.remove('pop');
        void portraitFrame.offsetWidth;
        portraitFrame.classList.add('pop');
      }
    } else {
      tenthPortraitWrap.classList.add('hide');
    }
  }

  function playSeq(name) {
    tenth.seqName = name;
    tenth.lines = TENTH[name].filter(l => !l.when || l.when());
    tenth.idx = 0;
    hideChoices();
    showLine();
  }

  function showLine() {
    if (tenth.idx >= tenth.lines.length) {
      onSeqDone(tenth.seqName);
      return;
    }
    const line = tenth.lines[tenth.idx];
    hideChoices();
    tenth.awaitingChoice = false;
    if (line.choose) tenth.choiceFrom = tenth.seqName;
    if (line.remain != null) animateRemain(line.remain);
    if (line.who === 'narrator' && line.shake) {
      flashWhite();
      tenthScreen.classList.remove('shake');
      void tenthScreen.offsetWidth;
      tenthScreen.classList.add('shake');
      setTimeout(() => tenthScreen.classList.remove('shake'), 460);
    }
    setSpeaker(line.who, false);
    dialogueBox.classList.remove('done');
    typeText(line.text, function () {
      dialogueBox.classList.add('done');
      if (line.choose) {
        tenth.awaitingChoice = true;
        showChoices();
      }
    });
  }

  function onSeqDone(name) {
    if (name === 'intro') playSeq('drain');
    else if (name === 'drain') playSeq('pressure1'); // 理论不会走到：drain 末句带 choose
    else if (name === 'pressure1') playSeq('pressure2');
    else if (name === 'pressure2') playSeq('naruto');
    else if (name === 'naruto') playSeq('pass');
    else if (name === 'pass') showResult('pass');
  }

  function typeText(text, cb) {
    if (tenth.typeTimer) clearInterval(tenth.typeTimer);
    tenth.full = text; tenth.doneTyping = false; tenth.doneCb = cb; tenth.typing = true;
    dlgText.textContent = '';
    let i = 0;
    tenth.typeTimer = setInterval(() => {
      i++;
      dlgText.textContent = text.slice(0, i);
      if (i >= text.length) finishTyping();
    }, 27);
  }

  function finishTyping() {
    if (!tenth.typing) return;
    if (tenth.typeTimer) { clearInterval(tenth.typeTimer); tenth.typeTimer = null; }
    tenth.typing = false;
    tenth.doneTyping = true;
    dlgText.textContent = tenth.full;
    const cb = tenth.doneCb;
    tenth.doneCb = null;
    if (cb) cb();
  }

  function onDialogueClick() {
    if (state.phase !== 'tenth') return;
    if (tenth.typing) { finishTyping(); return; }
    if (tenth.awaitingChoice) return;
    if (!tenth.doneTyping) return;
    tenth.doneTyping = false;
    tenth.idx++;
    showLine();
  }

  function showChoices() {
    choicesEl.classList.add('show');
  }
  function hideChoices() {
    choicesEl.classList.remove('show');
  }

  function chooseGiveUp() {
    if (!tenth.awaitingChoice) return;
    tenth.awaitingChoice = false;
    hideChoices();
    showResult('fail', 'giveup');
  }

  function chooseStick() {
    if (!tenth.awaitingChoice) return;
    tenth.awaitingChoice = false;
    hideChoices();
    const from = tenth.choiceFrom;
    if (from === 'drain') playSeq('pressure1');
    else if (from === 'pressure1') playSeq('pressure2');
    else if (from === 'pressure2') playSeq('naruto');
  }

  function animateRemain(target) {
    remainTarget = target;
    if (remainVal === remainTarget) { remainNum.textContent = String(remainVal); return; }
    if (remainTimer) return;
    remainTimer = setInterval(() => {
      if (remainVal === remainTarget) {
        clearInterval(remainTimer); remainTimer = null;
        return;
      }
      remainVal += remainVal > remainTarget ? -1 : 1;
      remainNum.textContent = String(remainVal);
    }, 24);
  }

  /* ============================================================
     结算
     ============================================================ */
  function rankOf() {
    if (state.correct >= 9 && state.suspicion === 0) return 'S';
    if (state.correct >= 8) return 'A';
    if (state.correct >= 6) return 'B';
    return 'C';
  }

  function showResult(kind, reason) {
    state.phase = 'over';
    state.resultKind = kind;
    stopQuestionTimer();
    hideEventBanner();
    if (tenth.typeTimer) { clearInterval(tenth.typeTimer); tenth.typeTimer = null; }
    if (remainTimer) { clearInterval(remainTimer); remainTimer = null; }
    resultCard.classList.toggle('fail', kind === 'fail');
    if (kind === 'fail') {
      rTitle.textContent = '不合格';
      if (reason === 'violation') {
        rSub.innerHTML = '违纪达到 5 次，伊比喜收走了你的试卷。<br>「作弊五次——按规则，取消本次考试资格。」';
      } else {
        rSub.innerHTML = '伊比喜：「……放弃，也是一种判断。<br>但忍者的路，到这里就结束了。」';
      }
      rStats.innerHTML =
        '<div class="stat"><b>' + state.correct + ' / 10</b><span>答对题数</span></div>' +
        '<div class="stat"><b>' + state.wrong + '</b><span>答错题数</span></div>' +
        '<div class="stat"><b>' + state.blank + '</b><span>留白题数</span></div>' +
        '<div class="stat"><b>' + state.suspicion + ' / 5</b><span>违纪次数</span></div>';
      rNote.textContent = '';
      rBtns.innerHTML = '<button class="r-btn main" id="rRetry">重试本场</button>' +
        '<button class="r-btn ghost" id="rExit">返回标题</button>';
      rFoot.textContent = '第一场 笔试 · 不合格（重试本场将重新开始十题笔试）';
    } else {
      rTitle.textContent = '合格';
      rSub.innerHTML = '伊比喜：「……合格。第一场考试，全员通过！」<br>「第十题真正的考题，是面对恐惧也绝不退缩的觉悟。」';
      const rank = rankOf();
      rStats.innerHTML =
        '<div class="stat"><b>' + state.correct + ' / 10</b><span>答对题数</span></div>' +
        '<div class="stat"><b>' + state.wrong + '</b><span>答错题数</span></div>' +
        '<div class="stat"><b>' + state.suspicion + ' / 5</b><span>违纪次数</span></div>' +
        '<div class="stat"><b>' + rank + '</b><span>笔试评价</span></div>';
      rNote.textContent = state.correct === 0
        ? '彩蛋：十题全白卷——伊比喜低声说「这家伙……有意思。」'
        : (rank === 'S' ? (state.correct === 10 && state.suspicion === 0 ? '零违纪全对！伊比喜都多看了你一眼。' : '零违纪且几乎全对——伊比喜都多看了你一眼。') : '');
      rBtns.innerHTML =
        '<button class="r-btn main" id="rNext">继续：第二场「死亡森林」 →</button>' +
        '<button class="r-btn ghost" id="rRetry">再考一次</button>';
      rFoot.textContent = '第一场 笔试 · 合格 → 进入第二章「死亡森林」';
    }
    resultOverlay.classList.add('show');
    const retry = document.getElementById('rRetry');
    if (retry) retry.addEventListener('click', resetDemo);
    const next = document.getElementById('rNext');
    if (next) next.addEventListener('click', () => closeWith('pass'));
    const exitBtn = document.getElementById('rExit');
    if (exitBtn) exitBtn.addEventListener('click', () => closeWith('exit'));
  }

  function resetDemo() {
    stopQuestionTimer();
    hideEventBanner();
    hideTutorialUI();
    state.tutorialStep = 0;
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
  }

  function handleExamKey(e) {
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
    stage = document.getElementById("stage");
    examScreen = document.getElementById("examScreen");
    seatGrid = document.getElementById("seatGrid");
    rowsEl = document.getElementById("rows");
    eyeBadge = document.getElementById("eyeBadge");
    qCounter = document.getElementById("qCounter");
    qIndex = document.getElementById("qIndex");
    qText = document.getElementById("qText");
    opts = document.getElementById("opts");
    answerState = document.getElementById("answerState");
    clock = document.getElementById("clock");
    qTimerChip = document.getElementById("qTimerChip");
    qTimerNum = document.getElementById("qTimerNum");
    qtRing = document.getElementById("qtRing");
    qtLabel = document.getElementById("qtLabel");
    pips = document.getElementById("pips");
    eventBanner = document.getElementById("eventBanner");
    evBadge = document.getElementById("evBadge");
    evText = document.getElementById("evText");
    btnSasuke = document.getElementById("btnSasuke");
    noteSasuke = document.getElementById("noteSasuke");
    btnSakuraStudy = document.getElementById("btnSakuraStudy");
    noteSakuraStudy = document.getElementById("noteSakuraStudy");
    btnSakuraHand = document.getElementById("btnSakuraHand");
    noteSakuraHand = document.getElementById("noteSakuraHand");
    btnNaruto = document.getElementById("btnNaruto");
    noteNaruto = document.getElementById("noteNaruto");
    btnNarutoPeek = document.getElementById("btnNarutoPeek");
    noteNarutoPeek = document.getElementById("noteNarutoPeek");
    gazeInfo = document.getElementById("gazeInfo");
    gazeLeft = document.getElementById("gazeLeft");
    gazeRight = document.getElementById("gazeRight");
    submitBtn = document.getElementById("submitBtn");
    toastEl = document.getElementById("toast");
    flashEl = document.getElementById("flash");
    tutBubble = document.getElementById("tutBubble");
    tutStepEl = document.getElementById("tutStep");
    tutText = document.getElementById("tutText");
    tutNext = document.getElementById("tutNext");
    tenthScreen = document.getElementById("tenthScreen");
    remainNum = document.getElementById("remainNum");
    tenthPortraitWrap = document.getElementById("tenthPortraitWrap");
    portraitImg = document.getElementById("portraitImg");
    portraitFrame = document.getElementById("portraitFrame");
    portraitName = document.getElementById("portraitName");
    portraitTitle = document.getElementById("portraitTitle");
    dialogueBox = document.getElementById("dialogueBox");
    dlgName = document.getElementById("dlgName");
    dlgTitle = document.getElementById("dlgTitle");
    dlgText = document.getElementById("dlgText");
    choicesEl = document.getElementById("choices");
    btnGiveUp = document.getElementById("btnGiveUp");
    btnStick = document.getElementById("btnStick");
    resultOverlay = document.getElementById("resultOverlay");
    resultCard = document.getElementById("resultCard");
    rTitle = document.getElementById("rTitle");
    rSub = document.getElementById("rSub");
    rStats = document.getElementById("rStats");
    rNote = document.getElementById("rNote");
    rBtns = document.getElementById("rBtns");
    rFoot = document.getElementById("rFoot");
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
