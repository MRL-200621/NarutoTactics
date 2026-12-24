# -*- coding: utf-8 -*-
"""test_core.js：6 章结构、后篇改为第六章、新增 runCh5aTests。"""
import io

P = 'D:/NarutoTactics/tools/test_core.js'
s = io.open(P, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:120]
    s = s.replace(a, b, 1)


rep("""  assert(data.CHAPTERS.length === 5 && data.CHAPTERS.map(c => c.id).join(',') === '1,2,3,4,5' && data.CHAPTERS[0].id === 1, 'chapters = ch1 + ch2 + ch3 + ch4 + ch5');""",
    """  assert(data.CHAPTERS.length === 6 && data.CHAPTERS.map(c => c.id).join(',') === '1,2,3,4,5,6' && data.CHAPTERS[0].id === 1, 'chapters = ch1 + ch2 + ch3 + ch4 + ch5(前篇) + ch6(后篇)');""", 'chapters count')

rep("""/* 第五章 · 木叶崩溃（屋顶决战）：三代火影单位/技能、屋顶章节、剧情对白、屋顶地图/场景素材 */
function runCh5Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH5 TEST FAIL: ' + msg); };
  const fs = require('fs');
  const CH = data.CHAPTERS, SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES;
  const ch5 = CH.find(c => c.id === 5);
  assert(ch5 && ch5.numeral === '第五章' && ch5.name === '木叶崩溃' && ch5.theme === 'rooftop' && ch5.script === 'ch5_rooftop', 'chapter 5 木叶崩溃 defined (rooftop theme, ch5_rooftop script)');""",
    """/* 第六章 · 木叶崩溃 后篇（屋顶决战）：三代火影单位/技能、屋顶章节、剧情对白、屋顶地图/场景素材 */
function runCh5Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH5 TEST FAIL: ' + msg); };
  const fs = require('fs');
  const CH = data.CHAPTERS, SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES;
  const ch5 = CH.find(c => c.id === 6);
  assert(ch5 && ch5.numeral === '第六章' && ch5.name === '木叶崩溃 · 后篇' && ch5.theme === 'rooftop' && ch5.script === 'ch5_rooftop', 'chapter 6 木叶崩溃 · 后篇 defined (rooftop theme, ch5_rooftop script)');""", 'ch5->ch6 header')

rep("""  assert(D.ch5_pre.some(l => l.who === 'hokage' && /大蛇丸/.test(l.text)) && D.ch5_pre.some(l => l.who === 'orochimaru' && /猿飞老师/.test(l.text)), 'ch5 pre: hokage vs orochimaru dialogue');""",
    """  assert(D.ch5_pre.some(l => l.who === 'hokage' && /大蛇丸/.test(l.text)) && D.ch5_pre.some(l => l.who === 'orochimaru' && /多年不见/.test(l.text)), 'ch6 pre: hokage vs orochimaru dialogue (no duplicated 好久不见)');""", 'ch5_pre assertion')

ch5a_fn = r'''
/* 第五章 · 木叶崩溃 前篇（森林追击）：章节/对话/砂分身/帕克/脚本与存档迁移 */
function runCh5aTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH5A TEST FAIL: ' + msg); };
  const fs = require('fs');
  const CH = data.CHAPTERS, SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES, C = data.CAST;
  const ch = CH.find(c => c.id === 5);
  assert(ch && ch.numeral === '第五章' && ch.name === '木叶崩溃 · 前篇' && ch.theme === 'death_forest' && ch.script === 'ch5a_forest' && ch.difficulty === 5, 'chapter 5 前篇 defined (forest theme, ch5a_forest script)');
  assert(CH.map(c => c.id).join(',') === '1,2,3,4,5,6', '6 chapters in order');
  assert(ch.intro === 'ch5a_pre' && ch.outro === 'ch5a_after' && ch.preBg === 'scene_konoha_crush' && ch.postBg === 'scene_rooftop_duel', 'ch5a intro/outro/backgrounds');
  assert(ch.map.length === 9 && ch.map.every(r => r.replace(/\s+/g, '').length === 12) && ch.map.some(r => r.includes('F ')), 'ch5a map 12x9 forest');
  assert(ch.heroes.map(h => h.key).join(',') === 'sasuke,shino' && ch.enemies.map(e => e.key).join(',') === 'kankuro,temari', 'ch5a heroes/enemies');
  assert(ch.skins && ch.skins.sasuke === 'black' && ch.heroSkills && ch.heroSkills.naruto.join(',') === 'n_basic,n_clone,n_clone_multi,n_combo', 'ch5a black skin + naruto skill restriction');
  const clone = U.gaara_sand_clone;
  assert(clone && clone.name === '砂分身' && clone.hp === 180 && !clone.isClone && !clone.isBoss && clone.scale === 2.0 && clone.portrait === 'gaara', 'gaara_sand_clone def 180hp non-boss non-clone');
  assert(clone.skills.join(',') === 'gaara_basic,gaara_shuriken', 'sand clone skills basic + sand shuriken');
  // 真实 Core 校验：砂分身 180 血、可普攻与砂手里剑
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const st = Core.createBattle({ id: 555, map, heroes: [{ key: 'sasuke', x: 2, y: 4 }], enemies: [{ key: 'gaara_sand_clone', x: 5, y: 4 }], heroBonus: {} }, U);
  const sc = st.units.find(u => u.key === 'gaara_sand_clone'), sa = st.units.find(u => u.key === 'sasuke');
  assert(sc && sc.maxHp === 180 && sc.hp === 180 && !sc.isClone, 'sand clone spawned with 180 hp');
  const r1 = Core.resolveSkill(st, sc, SK.gaara_basic, sa.x, sa.y);
  const r2 = Core.resolveSkill(st, sc, SK.gaara_shuriken, sa.x, sa.y);
  assert(r1.valid && r1.hits[0].unit === sa && r2.valid, 'sand clone resolves basic & sand shuriken');
  // 帕克
  assert(C.pakkun && C.pakkun.name === '帕克' && C.pakkun.portrait === 'pakkun', 'CAST pakkun');
  const A = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  assert((A.match(/'pakkun'/g) || []).length >= 2, 'assets.js portraits+avatars register pakkun');
  assert(fs.existsSync(path.join(__dirname, '..', 'assets/img/portraits/pakkun.png')) && fs.existsSync(path.join(__dirname, '..', 'assets/img/avatars/pakkun.png')), 'pakkun asset files exist');
  // 对话
  ['ch5a_pre', 'ch5a_shino', 'ch5a_after_fight1', 'ch5a_pakkun', 'ch5a_fight2_pre', 'ch5a_rescue', 'ch5a_gaara_seal', 'ch5a_gaara_wake', 'ch5a_after'].forEach(k => {
    assert(Array.isArray(D[k]) && D[k].length >= 4, 'ch5a dialogue exists: ' + k);
  });
  assert(D.ch5a_pre.some(l => l.bg === 'scene_konoha_crush') && D.ch5a_pre.some(l => l.bg === 'scene_death_forest' && l.who === 'kankuro') && D.ch5a_pre.some(l => l.who === 'kakashi' && /支援/.test(l.text)), 'ch5a_pre: chaos -> forest + kakashi tells naruto/sakura to support');
  assert(D.ch5a_shino.some(l => l.who === 'shino' && /雌虫/.test(l.text)) && D.ch5a_shino.some(l => l.who === 'sasuke' && /志乃/.test(l.text)), 'ch5a_shino: shino planted a female bug to track sasuke');
  assert(D.ch5a_after_fight1.some(l => l.who === 'kankuro' && /断后/.test(l.text)) && D.ch5a_after_fight1.some(l => l.who === 'shino' && /十分钟/.test(l.text)) && D.ch5a_after_fight1.some(l => l.who === 'sasuke' && /结束战斗/.test(l.text)), 'after fight1: kankuro holds off / shino 10 min / sasuke quip');
  assert(D.ch5a_pakkun.some(l => l.who === 'pakkun' && /不像.*人类/.test(l.text)) && D.ch5a_pakkun.some(l => l.who === 'naruto'), 'ch5a_pakkun: dangerous smell unlike a human + naruto concern');
  assert(D.ch5a_fight2_pre.some(l => l.who === 'gaara') && D.ch5a_fight2_pre.some(l => l.who === 'temari'), 'ch5a_fight2_pre: gaara half-beast + temari');
  assert(D.ch5a_rescue.some(l => l.who === 'sakura' && /治疗/.test(l.text)) && D.ch5a_rescue.some(l => l.who === 'naruto'), 'ch5a_rescue: sakura heals sasuke');
  assert(D.ch5a_gaara_seal.some(l => /假寐之术/.test(l.text)) && D.ch5a_gaara_wake.some(l => l.who === 'naruto' && /醒醒/.test(l.text)) && D.ch5a_gaara_wake.some(l => l.who === 'gaara'), 'ch5a_gaara: 假寐之术 + naruto punches gaara awake');
  assert(D.ch5a_after.some(l => l.who === 'orochimaru' && /好久不见，猿飞老师/.test(l.text)) && D.ch5a_after.some(l => l.bg === 'scene_rooftop_duel'), 'ch5a_after ends with orochimaru 好久不见，猿飞老师 at rooftop');
  assert(D.ch4_after.some(l => l.text.includes('木叶崩溃 · 前篇')), 'ch4_after points to 木叶崩溃 · 前篇');
  assert(!D.ch5_pre.some(l => l.who === 'orochimaru' && l.text.includes('好久不见')), 'ch5_pre does not duplicate 好久不见');
  // battle.js 脚本/演出/数值
  const bs = fs.readFileSync(path.join(__dirname, '..', 'js', 'battle.js'), 'utf8');
  ['ch5a_forest', 'nextCh5aEvent', 'ch5aGuardDamage', 'ch5aKeepGaaraAlive', 'storyCh5aShinoJoin', 'storyCh5aFight1Clear', 'storyCh5aStartFight2', 'storyCh5aSasukeFall', 'storyCh5aStartFight3', 'storyCh5aSandClones', 'storyCh5aGaaraDown', 'isSandClone', "tint: '#d8b06a'", 'Math.round(gaara.maxHp * 0.75)', '!u.isPuppet'].forEach(k => {
    assert(bs.includes(k), 'battle.js includes ' + k);
  });
  assert(bs.includes("this.state.units = this.state.units.filter(u => !(u.team === 'ally' && u.key === 'shino'))"), 'shino removed until join');
  assert(bs.includes('fx_sand_burst') && bs.includes("tint: '#d8b06a'"), 'sand clone spawn uses sand FX + tint');
  assert(bs.includes('sasukeFell') && bs.includes("sc.stage === 'fight2'"), 'scripted fight2 loss flag/stage');
  // main.js 存档 v2 + 3×2 章节选择
  const ms = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(ms.includes('version: 2') && ms.includes('(x === 5 ? 6 : x)') && ms.includes('const cols = nCh >= 5 ? 3 : nCh'), 'main save v2 migration + 3x2 chapter grid');
  console.log('ch5a tests passed');
}
'''
rep("""function runUnitScaleTests() {""", ch5a_fn + """
function runUnitScaleTests() {""", 'add runCh5aTests')

rep("""  try { runCh5Tests(); } catch (e) { console.error(e.stack); fail++; }""",
    """  try { runCh5aTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runCh5Tests(); } catch (e) { console.error(e.stack); fail++; }""", 'runner call')

io.open(P, 'w', encoding='utf-8').write(s)
print('test_core patched')
