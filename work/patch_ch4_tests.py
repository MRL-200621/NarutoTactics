# -*- coding: utf-8 -*-
"""向 tools/test_core.js 追加第四章测试。"""
import io

p = 'D:/NarutoTactics/tools/test_core.js'
s = io.open(p, encoding='utf-8').read()

old = "  try { runUnitScaleTests(); } catch (e) { console.error(e.stack); fail++; }\n  for (const ch of data.CHAPTERS) {"
new = "  try { runUnitScaleTests(); } catch (e) { console.error(e.stack); fail++; }\n  try { runCh4Tests(); } catch (e) { console.error(e.stack); fail++; }\n  for (const ch of data.CHAPTERS) {"
assert old in s
s = s.replace(old, new, 1)

anchor = "function runUnitScaleTests()"
idx = s.index(anchor)

fn = r"""/* 第四章 · 正式赛：数据/素材/皮肤解锁/沙球机制/剧情脚本 断言 */
function runCh4Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH4 TEST FAIL: ' + msg); };
  const fs = require('fs');
  const readJson = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
  const CH = data.CHAPTERS, SK = data.SKILLS, U = data.UNIT_DEFS;
  const ch4 = CH.find(c => c.id === 4);
  assert(CH.length === 4 && ch4 && ch4.numeral === '第四章' && ch4.name === '正式赛', 'chapter 4 正式赛 defined');
  assert(ch4.script === 'ch4_finals' && ch4.intro === 'ch4_pre' && ch4.outro === 'ch4_after' && ch4.theme === 'prelim', 'ch4 script/intro/outro/theme');
  assert(ch4.map.length === 12 && ch4.map.every(r => r.replace(/\s+/g, '').length === 16), 'ch4 map 16x12 arena reused');
  assert(ch4.storyTier === 4 && ch4.heroSkillSwaps && ch4.heroSkillSwaps.sasuke.s_shishi === 's_lion', 'ch4 storyTier & lion swap');
  assert(ch4.skins && ch4.skins.sasuke === 'black', 'ch4 forces sasuke black skin');
  assert(ch4.heroes.length === 1 && ch4.heroes[0].key === 'naruto' && ch4.enemies.length === 1 && ch4.enemies[0].key === 'neji', 'ch4 first match naruto vs neji');
  // 黑装束元信息 & 解锁
  const skin = data.UNIT_SKINS.sasuke.black;
  assert(skin.portrait === 'sasuke_black' && skin.avatar === 'sasuke_black' && skin.cutins && skin.cutins.s_sharingan === 'cutin_sharingan_black', 'black skin portrait/avatar/cutins');
  for (const [img, w, h] of [['portraits/sasuke_black.png', 480, 480], ['avatars/sasuke_black.png', 160, 160], ['portraits/anbu1.png', 480, 480], ['avatars/anbu1.png', 160, 160], ['portraits/anbu2.png', 480, 480], ['avatars/anbu2.png', 160, 160]]) {
    const b = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', img));
    assert(b.readUInt32BE(16) === w && b.readUInt32BE(20) === h, img + ' ' + w + 'x' + h);
  }
  const assetsSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  assert(['sasuke_black', 'anbu1', 'anbu2'].every(k => assetsSrc.includes("'" + k + "'")) && assetsSrc.includes("'gaara_ball_transform'") && assetsSrc.includes("'gaara_ball_attack'"), 'assets.js registers ch4 portraits/avatars & gaara ball strips');
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(mainSrc.includes('sasukeSkinUnlocked') && /sasukeSkinUnlocked:\s*function\s*\(\)\s*\{\s*return this\.save\.cleared\.includes\(4\)/.test(mainSrc), 'skin unlock requires cleared chapter 4');
  assert(mainSrc.includes("(s.sasukeSkin === 'black' && this.save.cleared.includes(4))") && mainSrc.includes("(this.save.sasukeSkin === 'black' && this.sasukeSkinUnlocked())"), 'loadSave/sasukeSkinId enforce chapter 4 lock');
  assert(mainSrc.includes('黑装束皮肤未解锁') && mainSrc.includes('通关第四章「正式赛」后解锁黑装束'), 'skin toggle shows locked state before ch4 clear');
  assert(mainSrc.includes("if (key === 'sasuke' && this.sasukeSkinId() === 'black') id = 'sasuke_black'"), 'practice selector art follows equipped black skin');
  // 黑装束立绘/头像在核心/战斗层生效
  const map9 = []; for (let r = 0; r < 9; r++) map9.push('S S S S S S S S S S S S');
  const stSkin = Core.createBattle({ id: 991, isPractice: true, map: map9, heroes: [{ key: 'sasuke', x: 3, y: 4 }], enemies: [], heroBonus: {}, skins: { sasuke: 'black' } }, U);
  const uSk = stSkin.units.find(u => u.key === 'sasuke');
  assert(uSk.skin === 'black' && uSk.skinPortrait === 'sasuke_black' && uSk.skinAvatar === 'sasuke_black', 'applySkin exposes skinPortrait/skinAvatar');
  const battleSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'battle.js'), 'utf8');
  assert(battleSrc.includes('u.skinPortrait || u.portrait || u.key') && battleSrc.includes('u.skinAvatar || u.portrait || u.key'), 'battle HUD uses skin portrait/avatar');
  // Gaara sand ball strips
  const ballSpec = {
    gaara_ball_transform: [94, 97, 12, 1210, [46, 97], 88],
    gaara_ball_idle: [93, 96, 5, 720, [45, 96], 90],
    gaara_ball_attack: [134, 96, 11, 790, [60, 96], 92],
    gaara_ball_release: [94, 97, 10, 990, [46, 97], 86],
  };
  const metaSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'assetmeta.js'), 'utf8');
  for (const [k, [w, h, n, dur, anc, ch]] of Object.entries(ballSpec)) {
    const Z = readJson('assets/img/units/' + k + '.json');
    assert(Z.w === w && Z.h === h && Z.n === n && Z.durs.reduce((a, b) => a + b, 0) === dur && Z.anchor[0] === anc[0] && Z.anchor[1] === anc[1] && Z.ch === ch, k + ' geometry/durs/anchor/ch');
    const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', k + '.png'));
    assert(buf.readUInt32BE(16) === w * n && buf.readUInt32BE(20) === h, k + ' PNG ' + (w * n) + 'x' + h);
    assert(metaSrc.includes('"' + k + '"'), 'assetmeta has ' + k);
  }
  // 沙球规则（Core）
  const st = Core.createBattle({ id: 992, isPractice: true, map: map9, heroes: [{ key: 'sasuke', x: 3, y: 4 }], enemies: [{ key: 'gaara_boss', x: 5, y: 4 }], heroBonus: {} }, U);
  const su = st.units.find(u => u.key === 'sasuke'), ga = st.units.find(u => u.key === 'gaara_boss');
  ga.sandBall = true;
  assert(Core.calcDamage(st, su, ga, SK.s_fireball, { roll: 0.5, crit: false }) === 1, 'sandBall: non-chidori damage fixed 1');
  assert(Core.calcDamage(st, su, ga, SK.s_lion, { roll: 0.5, crit: true, powerMul: 0.15 }) === 1, 'sandBall: even lion/crit fixed 1');
  assert(Core.calcDamage(st, su, ga, { power: 0.15 }, { roll: 0.5, crit: false }) === 1, 'sandBall: arbitrary skill fixed 1');
  const ultDmg = Core.calcDamage(st, su, ga, SK.s_ult, { roll: 0.5, crit: false });
  assert(ultDmg > 20, 'sandBall: chidori (s_ult) deals normal damage: ' + ultDmg);
  const pv = Core.previewDamage(st, su, ga, SK.s_fireball, 1);
  assert(pv.dmg === 1 && pv.min === 1 && pv.max === 1 && pv.crit === 1, 'sandBall: previewDamage exactly 1/1/1');
  const pvU = Core.previewDamage(st, su, ga, SK.s_ult, 1);
  assert(pvU.dmg > 20, 'sandBall: preview chidori normal');
  assert(Core.effMove(ga) === 0 && Core.aiPlan(st, ga) === null, 'sandBall: immobile & no AI plan');
  ga.statuses = [{ type: 'burn', value: 8, turns: 2 }];
  const evs = Core.startOfTurn(st, ga);
  assert(evs.length === 0 && ga.hp === ga.maxHp, 'sandBall: immune to dot/start-of-turn effects');
  // 技能数据/剧情文本
  assert(SK.gaara_ball_strike && SK.gaara_ball_strike.power === 80 && SK.gaara_ball_strike.range.join(',') === '1,1', 'gaara_ball_strike skill');
  assert(data.CAST.sasuke_black && data.CAST.sasuke_black.portrait === 'sasuke_black' && data.CAST.anbu1 && data.CAST.anbu1.portrait === 'anbu1' && data.CAST.anbu2 && data.CAST.anbu2.portrait === 'anbu2', 'CAST sasuke_black/anbu1/anbu2');
  const D = data.DIALOGUES;
  for (const k of ['ch4_pre', 'ch4_f1_post', 'ch4_shika_surrender', 'ch4_sasuke_absent', 'ch4_sasuke_arrive', 'ch4_ball_enter', 'ch4_after_chidori', 'ch4_release_maki', 'ch4_sand_vanish', 'ch4_after']) {
    assert(Array.isArray(D[k]) && D[k].length >= 4 && D[k].every(l => l.who && l.text), 'dialogue ' + k + ' present');
  }
  const txt = (k) => D[k].map(l => l.text).join('');
  assert(txt('ch4_pre').includes('多斯') && txt('ch4_pre').includes('我爱罗') && txt('ch4_pre').includes('月光疾风') && txt('ch4_pre').includes('不知火玄间') && txt('ch4_pre').includes('日向宁次'), 'ch4_pre covers Dosu/Gaara, Hayate body/Ibiki+ANBU, Genma & Naruto vs Neji');
  assert(D.ch4_pre.some(l => l.who === 'anbu1') && D.ch4_pre.some(l => l.who === 'anbu2'), 'ch4_pre uses both ANBU speakers');
  assert(txt('ch4_f1_post').includes('延期') && txt('ch4_f1_post').includes('弃权') && txt('ch4_f1_post').includes('手鞠') && txt('ch4_f1_post').includes('鹿丸'), 'ch4_f1_post covers postpone/forfeit/Shikamaru pushed in');
  assert(txt('ch4_shika_surrender').includes('认输') && txt('ch4_shika_surrender').includes('查克拉'), 'ch4_shika_surrender surrender by low chakra');
  assert(txt('ch4_sasuke_arrive').includes('宇智波·佐助') && txt('ch4_sasuke_arrive').includes('判负') && txt('ch4_sasuke_arrive').includes('延期'), 'ch4_sasuke_arrive name & no forfeit (postponed)');
  assert(txt('ch4_ball_enter').includes('千鸟') && txt('ch4_ball_enter').includes('沙球') && txt('ch4_ball_enter').includes('手鞠'), 'ch4_ball_enter hint chidori + Temari/Kankuro');
  assert(txt('ch4_after_chidori').includes('八门遁甲') && txt('ch4_after_chidori').includes('千鸟') && txt('ch4_after_chidori').includes('计划'), 'ch4_after_chidori Gai/Kakashi & plan worry');
  assert(txt('ch4_release_maki').includes('信号') && txt('ch4_release_maki').includes('木叶崩溃计划') && D.ch4_release_maki.some(l => l.bg === 'scene_konoha_crush'), 'ch4_release_maki Maki scolds + Konoha Crush begins');
  assert(txt('ch4_sand_vanish').includes('手鞠') && txt('ch4_sand_vanish').includes('勘九郎') && txt('ch4_sand_vanish').includes('消失'), 'ch4_sand_vanish trio dialogue & vanish');
  assert(D.ch4_pre.some(l => l.bg === 'scene_konoha_street') && D.ch4_pre.some(l => l.bg === 'scene_hospital_night'), 'ch4_pre scene bg switches (night street / ANBU night)');
  assert(D.ch4_f1_post.every(l => !l.bg) && D.ch4_ball_enter.every(l => !l.bg), 'in-battle dialogues display over arena (no full-screen bg override)');
  // 剧情脚本接线
  for (const m of ['nextCh4Event()', 'storyCh4Clear(', 'storyCh4StartFight(', 'storyCh4ShikaSurrender()', 'storyCh4GaaraBall()', 'storyCh4BallStrike()', 'storyCh4ChidoriRelease()', 'performGaaraBallStrike(', 'ch4GuardDamage(', 'ch4AfterDamage(', 'restartCh4Fight(']) {
    assert(battleSrc.includes(m), 'battle.js has ch4 method ' + m);
  }
  assert(battleSrc.includes("if (sc.id === 'ch4_finals') return this.nextCh4Event();") && battleSrc.includes("ev === 'ch4GaaraBall'") && battleSrc.includes("ev === 'ch4ChidoriRelease'"), 'ch4 events wired in nextStoryEvent/runStory');
  const gaaraBallSeg = battleSrc.slice(battleSrc.indexOf('async storyCh4GaaraBall()'), battleSrc.indexOf('async storyCh4BallStrike()'));
  assert(gaaraBallSeg.includes("name: 'gaara_ball_transform'") && gaaraBallSeg.includes("idle: 'gaara_ball_idle'") && gaaraBallSeg.includes("attack: 'gaara_ball_attack'") && gaaraBallSeg.includes('g.sandBall = true') && gaaraBallSeg.includes('g.move = 0'), 'storyCh4GaaraBall uses transform/idle/attack strips & sets sandBall/move0');
  assert(gaaraBallSeg.includes("DIALOGUES.ch4_ball_enter") && gaaraBallSeg.includes("delete s.cooldowns[k]"), 'ball enter dialogue + chakra/cooldown reset for chidori hint');
  const relicSeg = battleSrc.slice(battleSrc.indexOf('async storyCh4ChidoriRelease()'), battleSrc.indexOf('restartCh4Fight('));
  assert(relicSeg.includes("name: 'gaara_ball_release'") && relicSeg.includes("idle: 'gaara_beast_idle'") && relicSeg.includes("unit('temari'") && relicSeg.includes("unit('kankuro'") && relicSeg.includes('appearWithSmoke(temari') && relicSeg.includes('appearWithSmoke(kankuro') && relicSeg.includes("DIALOGUES.ch4_sand_vanish") && relicSeg.includes("this.state.over = 'win'"), 'release animation, half-beast swap, sand trio smoke entry, vanish & chapter win');
  const guardSeg = battleSrc.slice(battleSrc.indexOf('ch4GuardDamage(actor, t, sk, dmg)'), battleSrc.indexOf('ch4AfterDamage(actor, t, sk)'));
  assert(guardSeg.includes("t.key === 'temari'") && guardSeg.includes('Math.min(dmg, Math.max(0, t.hp - 1))') && guardSeg.includes('t.maxHp * 0.48'), 'ch4 guard keeps Temari/Gaara alive and clamps non-ball lethal to 48%');
  const afterSeg = battleSrc.slice(battleSrc.indexOf('ch4AfterDamage(actor, t, sk)'), battleSrc.indexOf('async performGaaraBallStrike'));
  assert(afterSeg.includes("sk.special === 'chidoriRush'") && afterSeg.includes('chidoriHit = true') && afterSeg.includes('t.hp < t.maxHp * 0.5'), 'ch4AfterDamage flags chidori hit & <50% ball trigger');
  assert(battleSrc.includes("if (enemy.sandBall) {") && battleSrc.includes("if (g.sandBall && !sc.flags.ballStrikeDone && s && Core.dist(s, g) <= 1)"), 'sandBall enemy turn & approach-triggered strike wired');
  assert(/if \(sealDur > 900\)/.test(battleSrc), 'black chidori long-charge path present');
  console.log('ch4 tests passed');
}

"""
s = s[:idx] + fn + s[idx:]
io.open(p, 'w', encoding='utf-8').write(s)
print('ch4 tests inserted')
