# -*- coding: utf-8 -*-
"""同步 2026-12-23 第四章「正式赛」+ 黑装束解锁/立绘/朝向修正 文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


# ---------------- README ----------------
p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + """

---

## 附：2026-12-23 第四章「正式赛」+ 黑装束解锁/立绘/千鸟蓄力朝向修正

### 1. 黑装束千鸟蓄力朝向修正
- 用户反馈蓄力动作左右朝向反了：`work/build_sasuke_black_chidori_assets.py` 不再对 `千鸟蓄力[黑装束].gif` 做 `FLIP_LEFT_RIGHT` 镜像，保持素材原朝向；人物脚底中心回到源画布 x=90.5 → `sasuke_black_seal` 的 `anchor` 改为 `[90.5, 89]`（177×117 / 64 帧 / 1920ms），重跑 `gen_assetmeta.py`。

### 2. 新素材与资源
- **我爱罗·沙球形态**（`work/build_gaara_ball_assets.py`，来源 `我爱罗/球.png` 1326×1064 绿幕 `(0,128,0)`，列投影自动切帧 + 抠绿 + 底部沙座/脚底中心逐帧对齐，原像素不缩放）：
  - `gaara_ball_transform` 94×97 12 帧 1210ms（「变身」：小站立→沙流缠绕→沙球成形）、`gaara_ball_idle` 93×96 5 帧 720ms（「待机」沙球循环）、`gaara_ball_attack` 134×96 11 帧 790ms（「攻击」两行 7+4，沙刺朝右，锚点 [60,96] 不被沙刺带偏）、`gaara_ball_release` 94×97 10 帧 990ms（「解除」：沙球旋散→露出半尾兽化身躯）；锚点分别为 [46,97]/[45,96]/[60,96]/[46,97]，`ch` 88/90/92/86。
- **黑装束立绘/头像**（`work/build_ch4_portraits.py`）：`中忍考试佐助/宇智波佐助[黑装束].png` → `portraits/sasuke_black.png`（480×480，紫渐变底，人物占幅 380×420 统一规格）+ `avatars/sasuke_black.png`（160×160，头部裁切）。
- **两名暗部**（同脚本）：`剧情NPC/暗部·1 (1).png` / `暗部·1 (2).png` → `portraits/anbu1.png`、`portraits/anbu2.png`（480×480）与 `avatars/anbu1.png`、`avatars/anbu2.png`（160×160）。
- `assets.js` 注册 4 条动作条、3 个立绘、3 个头像；重跑 `gen_assetmeta.py`（279 条元数据，资源总数 **449**）。
- `UNIT_SKINS.sasuke.black` 增加 `portrait/avatar: 'sasuke_black'`；`Core.applySkin` 写入 `unit.skinPortrait/skinAvatar`，战斗 HUD（`unitPortrait/unitAvatar`）、练习/对战选人卡（`practiceArt`）在装备黑装束时显示黑装束头像/立绘。

### 3. 黑装束解锁规则
- 改为**通关第四章后解锁**：`save.sasukeSkin='black'` 仅在 `save.cleared` 含 4 时生效；`Game.sasukeSkinUnlocked()` 判定，`loadSave` 读档时未解锁强制回原色；`cycleSasukeSkin` 未解锁时拒绝切换并提示「黑装束皮肤未解锁：通关第四章『正式赛』后开放」；标题/章节选择/练习/对战页切换按钮显示「佐助皮肤：原色（黑装束未解锁）· 通关第四章『正式赛』后解锁黑装束」。
- 第四章章节数据带 `skins: { sasuke: 'black' }`：**本章佐助全程强制黑装束**（战斗贴图、HUD 头像、对话立绘 `CAST.sasuke_black`、千鸟/写轮眼专属奥义图），与存档是否已解锁无关；通关第四章后黑装束开放为可选皮肤。

### 4. 第四章「正式赛」
- `data.js` 新增 `CHAPTERS[3]`（id 4）：「正式赛 · 中忍考试·命运的决赛场」，难度 4 星，复用第三章 16×12 两层竞技场地图与 `theme:'prelim'`；首场鸣人(6,6) VS 宁次(9,6)；`storyTier:4`、`heroSkillSwaps.sasuke s_shishi→s_lion`、`skins:{sasuke:'black'}`、`script:'ch4_finals'`、`intro:'ch4_pre'`、`outro:'ch4_after'`、`preBg scene_exam_arena`、`postBg scene_konoha_crush`。
- `ENDING_TEXT` 改为第四章尾声（木叶崩溃计划爆发）；`TIPS` 增加第四章规则与黑装束解锁提示；`CAST` 新增 `sasuke_black`（头像/立绘 sasuke_black）、`anbu1`、`anbu2`（暗部忍者）。
- 章节选择 4 列适配：`nCh>3` 时卡片宽 292、间距 16、缩略图格 20px 居中（`drawSelect` + `drawMiniMap` 仍用 prelim 16×12 缩略逻辑）。
- **剧情对话（`DIALOGUES` 新增 10 组）**：
  - `ch4_pre`（全屏剧情，按行切换背景 `scene_konoha_street` → `scene_hospital_night` → `scene_exam_arena`）：多斯为向大蛇丸证明实力夜袭我爱罗，被砂缚柩瞬杀；森乃伊比喜与两名暗部发现月光疾风遗体，察觉木叶内部暗流；一个月后正式赛开幕，主考官不知火玄间说明规则并宣布第一场鸣人 VS 宁次，鸣人/宁次赛前对话。
  - `ch4_f1_post`：第一场后玄间宣布第二场佐助 VS 我爱罗，佐助未到本应判负，我爱罗主动要求延期；第三场勘九郎为保存实力弃权（志乃不战而胜）；第四场手鞠 VS 鹿丸，鹿丸想弃权被鸣人推入场内。
  - `ch4_shika_surrender`：鹿丸以影子模仿术占尽优势，却因查克拉不足以维持影子而主动认输，并约定下次不会再输。
  - `ch4_sasuke_absent` / `ch4_sasuke_arrive`：玄间即将宣布佐助判负时白烟腾起，卡卡西带佐助瞬身到场；玄间问来者姓名，佐助报上「宇智波·佐助」；卡卡西询问是否已判负，玄间解释我爱罗要求延期故未判负；第二场（延期赛）开始。
  - `ch4_ball_enter`：我爱罗半血以下被沙包裹成球，手鞠/勘九郎惊呼不妙；佐助提到「普通的术伤不到那个沙球，只能拿出这一个月新学的术——千鸟」暗示玩家使用千鸟破防。
  - `ch4_after_chidori`：千鸟命中后，凯斥责卡卡西教危险忍术，卡卡西反打趣凯也教了小李八门遁甲，小李/鸣人/樱反应，勘九郎与手鞠担心我爱罗失控影响计划。
  - `ch4_release_maki`：沙球崩塌露出半尾兽化身躯；马基大声斥责「不要忘记计划！信号已经发出了！」；后半切 `scene_konoha_crush`，火影/玄间/卡卡西反应，大蛇丸的木叶崩溃计划正式开始。
  - `ch4_sand_vanish`：手鞠与勘九郎白烟入场（落在我爱罗相邻格），三人对话（我爱罗「对不起……」）后一起瞬身消失。
  - `ch4_after`（终章剧情，背景 `scene_konoha_crush`）：会场混战、紫色结界困住三代火影，佐助望砂隐三人消失方向，正式赛在战火中中止。
- **`battle.js` 第四章脚本 `ch4_finals`**：
  - 阶段：`fight1`（鸣人 VS 宁次，玩家操控）→ 胜利进入 `clear1` 战果结算（stageClear，按「继续剧情」）→ `ch4ToFight2` 对话换场 → `fight2`（鹿丸 VS 手鞠，玩家操控）→ `ch4ShikaSurrender` 认输剧情 → 清场 + 佐助缺席/卡卡西与佐助白烟登场对话 → 生成我爱罗 → `fight3`（黑装束佐助 VS 我爱罗，玩家操控）→ `ch4GaaraBall` → `ch4BallStrike`（每回合一次）→ `ch4ChidoriRelease` → 本章结束（`state.over='win'`）。
  - 失败时结算面板提供「重试本场」（`restartCh4Fight` + `opts.ch4Stage` 直接以第一/二/三场对应阵容开局，前几场战绩保留；`ch4Stage` 同时补充查克拉）。
  - **剧情保护（`ch4GuardDamage`/`ch4AfterDamage`）**：手鞠不会被击倒（至少留 1 血，生命 ≤45% 触发认输）；我爱罗沙球前若单次伤害致死则把血量压到 48%（确保触发变身而不死亡）；沙球形态下任意伤害至少留 1 血；千鸟命中沙球后置 `chidoriHit` 触发解除剧情。
- **我爱罗沙球形态机制**：
  - 触发：fight3 中我爱罗 HP < 50% → `storyCh4GaaraBall` 播放 `gaara_ball_transform`（变身）→ 切换 `sprite` 为 `gaara_ball_idle`（待机循环）/`gaara_ball_attack`（攻击），`u.sandBall=true`、`u.move=0`；`Core.effMove=0`、`Core.aiPlan=null`，敌方回合分支 `if (enemy.sandBall)` 仅原地等待或攻击 1 格内敌人。
  - 攻击：`performGaaraBallStrike` 播放 `gaara_ball_attack`（沙刺），约 300ms 结算 `gaara_ball_strike`（砂棘，80% 攻击力）；玩家回合靠近 1 格内自动触发一次（`ballStrikeDone` 标记，每回合开始重置）。
  - 伤害规则：`Core.calcDamage` 对 `sandBall` 且非 `chidoriRush/s_ult` 的技能固定返回 1（暴击/倍率无效）；`Core.previewDamage` 同步返回 `{dmg:1,min:1,max:1,crit:1}`；`Core.startOfTurn` 对沙球直接返回（免疫灼烧/中毒等持续伤害与护盾/回蓝），`statusOnHit` 不对沙球生效；只有奥义·千鸟（`s_ult` / `chidoriRush`）正常结算伤害。
  - 进入沙球后手鞠勘九郎担忧 + 佐助提示千鸟对话；对话结束为佐助补足查克拉并重置千鸟冷却，目标提示「用奥义·千鸟击破沙球！」。
  - 千鸟命中沙球：`ch4ChidoriRelease` → 凯/卡卡西/小李/鸣人/樱/勘九郎/手鞠对话 → 播放 `gaara_ball_release`（解除）→ 切换为半尾兽化（`gaara_beast_*` 动作条、立绘 `gaara_beast`、名称「我爱罗·半尾兽化」）→ 马基斥责与木叶崩溃计划对话（后半背景切 `scene_konoha_crush`）→ 手鞠、勘九郎以白烟 `appearWithSmoke` 落在我爱罗相邻空格 → 三人对话 → 三团白烟瞬身消失并从战场移除 → `state.over='win'` → 结算 → 终章剧情 → 结局。

### 5. 验证
- `node --check` 全绿；`node tools/test_core.js` 全过（新增 `runCh4Tests`：第四章数据/地图/强制黑装束/场景与 10 组对话关键内容/脚本方法接线/沙球 Core 规则（非千鸟固定 1、千鸟正常、预览 1/1/1、不可移动、无 AI、免疫 DOT）/沙球四动作条几何时长锚点 PNG/立绘头像尺寸/assets 注册/解锁源码约束/黑装束皮肤头像 等；三章 + 第四章 60 场模拟通过）。
- 无头 Edge 实测（`_tmp/ch4_smoke_test.js`、`_tmp/ch4_flow_test.js`、`_tmp/ch4_shots.js`、`_tmp/ch4_mech_test.js`）：
  - 449/449 资源加载成功、0 失败；未通关第四章时皮肤切换被拒并提示，读档也强制回原色；通关第四章后可切换并持久化，练习选人卡使用黑装束头像。
  - 第四章全流程：鸣人 VS 宁次 → 结算 → `ch4_f1_post` 换场 → 鹿丸 VS 手鞠（手鞠 ≤45% 触发认输剧情）→ 佐助缺席/卡卡西带黑装束佐助白烟登场（报上「宇智波·佐助」）→ 佐助 VS 我爱罗（黑装束：`sasuke_black_seal` + `cutin_chidori_black` + `sasuke_black_chidori_finish`）→ 半血沙球变身（`gaara_ball_transform`）→ 沙球待机/沙棘攻击（靠近触发、HP 减少、沙球不移动）→ 非千鸟伤害=1、千鸟正常 → 千鸟命中触发解除（`gaara_ball_release`，半尾兽化）→ 马基/木叶崩溃对话（背景 `scene_konoha_crush`）→ 手鞠勘九郎白烟入场并瞬身消失 → 胜利结算 → 终章剧情 → 结局；`cleared` 加入 4、`unlocked` 4、`sasukeSkinUnlocked=true`、无 JS 报错。
  - 重试本场（`restartCh4Fight(3)`）可重建第二场（延期赛）阵容且佐助保持黑装束；沙球敌方回合原地沙棘攻击验证（HP 104→86，位置不变）。
  - 截图：`screenshots/514_ch4_title_skin_locked.png`、`515_ch4_chapter_select.png`（4 列章节卡）、`516_ch4_fight1_start.png`、`517_ch4_fight1_clear.png`、`519_ch4_fight2_start.png`、`523_ch4_fight3_start.png`、`524_ch4_gaara_ball_transform.png`、`526_ch4_gaara_ball_idle.png`、`527_ch4_gaara_ball_attack.png`、`528_ch4_chidori_vs_ball_charge.png`、`529_ch4_chidori_cutin_black.png`、`530_ch4_chidori_hit_ball.png`、`532_ch4_gaara_release_mid.png`、`533_ch4_maki_plan.png`、`534_ch4_sand_trio.png`、`535_ch4_victory.png`、`536_ch4_outro.png`、`537_ch4_ending.png`、`538_ch4_pre_dosu_night.png`、`539_ch4_pre_anbu_ibiki.png`、`540_ch4_pre_genma_arena.png`、`541_ch4_pre_neji_naruto.png`、`542_ch4_postpone_dialogue.png`、`543_ch4_sasuke_absent.png`、`544_ch4_sasuke_name.png`、`545_ch4_kakashi_genma.png`、`546_ch4_ball_temari_worry.png`、`547_ch4_ball_chidori_hint.png`、`548_ch4_gai_scold_kakashi.png`、`549_ch4_kakashi_tease_eight_gates.png`、`550_ch4_kankuro_plan_worry.png`、`551_ch4_konoha_crush.png`、`552_ch4_skin_unlocked_practice.png`、`553_ch4_black_chidori_charge_fixed.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

# ---------------- AGENT_HANDOFF ----------------
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '资源加载总数：**439 / 439**', '资源加载总数：**449 / 449**', 'resource total')
s = rep(s, '（含 2026-12-23 月读全屏眼特写原始方图', '（含 2026-12-23 第四章素材：我爱罗沙球 4 条动作条 `gaara_ball_transform/idle/attack/release`、黑装束立绘/头像 `sasuke_black`、暗部立绘/头像 `anbu1/anbu2`；月读全屏眼特写原始方图', 'resource detail')
s = rep(s, '- 最新截图编号：`513`', '- 最新截图编号：`553`', 'shot number')
s = rep(s, '`README.md` 约 1288 行。', '；**2026-12-23 第四章 正式赛 + 黑装束解锁**：514 标题黑装束未解锁、515 四列章节选择、516 第一场开局、517 第一场结算、518 换场对话、519 第四场开局、520 鹿丸认输、521/543 佐助缺席、522/544 佐助报上姓名、523 第二场开局、524 沙球变身、526 沙球待机、527 沙棘攻击、528 千鸟蓄力+特写、529 千鸟黑装束奥义图、530 千鸟命中沙球、532 解除沙球、533 马基斥责、534 砂隐三人入场对话、535 通关结算、536 终章剧情、537 结局、538~541 开场剧情（多斯夜袭/暗部与伊比喜/玄间/宁次鸣人）、542 延期对话、545 卡卡西玄间、546 手鞠担忧、547 千鸟提示、548 凯斥责、549 卡卡西打趣八门、550 勘九郎担忧、551 木叶崩溃、552 解锁后练习选人黑装束头像、553 黑装束蓄力（朝向修正）；`README.md` 约 1360 行。', 'readme lines')
s = rep(s, '（当前 439/439）', '（当前 449/449）', 'line321 total')
s = s.rstrip() + "\n- 2026-12-23 **黑装束千鸟蓄力朝向修正 + 第四章「正式赛」+ 黑装束皮肤解锁/立绘头像**：① `work/build_sasuke_black_chidori_assets.py` 去掉 `千鸟蓄力[黑装束].gif` 的 `FLIP_LEFT_RIGHT` 镜像（保持素材原朝向），`sasuke_black_seal` anchor 改 `[90.5,89]`，重跑 gen_assetmeta；`runUserAlignedStripTests` 断言同步。② 新素材：`work/build_gaara_ball_assets.py`（`我爱罗/球.png` → `gaara_ball_transform` 94×97/12f/1210ms、`gaara_ball_idle` 93×96/5f/720ms、`gaara_ball_attack` 134×96/11f/790ms、`gaara_ball_release` 94×97/10f/990ms，绿幕抠除、底部沙座/脚底中心对齐，anchor [46,97]/[45,96]/[60,96]/[46,97]，ch 88/90/92/86）；`work/build_ch4_portraits.py`（`中忍考试佐助/宇智波佐助[黑装束].png` → portraits/avatars `sasuke_black` 480/160，`剧情NPC/暗部·1 (1).png`/`暗部·1 (2).png` → `anbu1`/`anbu2` 480/160，紫渐变统一规格）；assets.js 注册（资源 439→449，assetmeta 279 条）。③ `UNIT_SKINS.sasuke.black` 增 portrait/avatar `sasuke_black`；`Core.applySkin` 写 `skinPortrait/skinAvatar`，battle `unitPortrait/unitAvatar` 与 main `practiceArt` 采用；`CAST.sasuke_black/anbu1/anbu2`。④ 解锁：`main.js sasukeSkinUnlocked() = save.cleared.includes(4)`；loadSave/sasukeSkinId 未通关第四章强制原色；cycleSasukeSkin 未解锁拒绝并提示；drawSkinToggle 未解锁显示「原色（黑装束未解锁）/通关第四章后解锁」；第四章 `CHAPTERS[3]` 带 `skins:{sasuke:'black'}` 全程强制黑装束。⑤ 第四章数据：CHAPTERS id4 名「正式赛」、复用 16×12 竞技场、storyTier4、heroSkillSwaps s_shishi→s_lion、script `ch4_finals`、intro `ch4_pre`/outro `ch4_after`、preBg scene_exam_arena/postBg scene_konoha_crush；ENDING_TEXT/TIPS 更新；DIALOGUES 新增 ch4_pre/ch4_f1_post/ch4_shika_surrender/ch4_sasuke_absent/ch4_sasuke_arrive/ch4_ball_enter/ch4_after_chidori/ch4_release_maki/ch4_sand_vanish/ch4_after（开场按行切 scene_konoha_street→scene_hospital_night→scene_exam_arena，计划开始切 scene_konoha_crush，战斗内对话在战场地图上显示）；drawSelect 4 列适配（cw292/gap16/ms20 居中）。⑥ 机制：data 新增 `gaara_ball_strike`（80% 近战 1 格）；core：calcDamage/previewDamage 对 `sandBall` 非 chidoriRush/s_ult 固定 1（预览 1/1/1）、effMove 0、aiPlan null、startOfTurn 直接返回、tickShadowStitches 对手鞠留 1 血；battle：`ch4GuardDamage/ch4AfterDamage`（手鞠留 1 血且 ≤45% 触发认输、我爱罗沙球前致死压到 48%、沙球留 1 血、千鸟命中置 chidoriHit）、`performGaaraBallStrike`（gaara_ball_attack → 300ms → 伤害）、enemy loop `if (enemy.sandBall)`、`nextCh4Event/checkAndFinish/runStory` 接线、`storyCh4Clear/storyCh4StartFight/storyCh4ShikaSurrender/storyCh4GaaraBall/storyCh4BallStrike/storyCh4ChidoriRelease`、`restartCh4Fight`+`opts.ch4Stage`+defeat「重试本场」；statusOnHit 不对沙球生效；沙球变身结束恢复佐助查克拉并清千鸟冷却。⑦ 验证：`node --check` 全绿；`test_core` 全过（新增 `runCh4Tests`；四章 60 场模拟）；无头 Edge `_tmp/ch4_smoke_test.js`、`_tmp/ch4_flow_test.js`、`_tmp/ch4_shots.js`、`_tmp/ch4_mech_test.js`：449/449 0 失败；第四章全流程（宁次→换场→鹿丸认输→佐助登场→沙球变身/1 伤害/千鸟破防/解除/半尾兽化/马基/木叶崩溃/手鞠勘九郎入场/三人消失→通关→终章→结局）正常、皮肤锁定/解锁/持久化/练习头像正常、重试本场与沙球敌方回合正常、无报错；截图 514~553；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
