# -*- coding: utf-8 -*-
import io

p = 'D:/NarutoTactics/tools/test_core.js'
s = io.open(p, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:90]
    s = s.replace(a, b, 1)


# 1) ch1 story names (体术连击 -> 体术连段)
s = s.replace('体术连击', '体术连段')
rep("assert(SK.s_shishi.name === '体术连段' && Array.isArray(SK.s_shishi.hitWeights) && SK.s_shishi.hitWeights.length === 2, 's_shishi renamed 体术连段 + 2 hit weights');",
    "assert(SK.s_shishi.name === '体术连段' && Array.isArray(SK.s_shishi.hitWeights) && SK.s_shishi.hitWeights.length === 2 && SK.s_shishi.special === 'shishi' && SK.s_shishi.knockback === 1, 's_shishi renamed 体术连段 + old 2-hit weights/effects kept');",
    's_shishi assertion')

# 2) ch3 lion assertions
rep("assert(SK.s_lion.name === '狮子连弹' && SK.s_lion.special === 'shishi' && SK.s_lion.hitWeights.join(',') === '55,45', 's_lion = 狮子连弹');",
    "assert(SK.s_lion.name === '狮子连弹' && SK.s_lion.special === 'lionCombo' && SK.s_lion.hitWeights.join(',') === '15,20,25,40' && SK.s_lion.power === 165 && SK.s_lion.critBonus === 15 && !SK.s_lion.knockback, 's_lion = 狮子连弹 new 4-hit combo (165%, crit+15, no knockback)');",
    's_lion assertion')
rep("assert(SK.s_shishi.name === '体术连段', 'ch1/ch2 keep 体术连段');",
    "assert(SK.s_shishi.name === '体术连段' && U.sasuke.sprite.cast === 'sasuke_cast' && SK.s_fireball.strip === 'sasuke_fireball' && SK.s_sharingan.name === '写轮眼·开', 'ch1/ch2 keep 体术连段; new cast/fireball strips & 写轮眼·开');",
    'ch1/ch2 s_shishi name assertion')
rep("assert(rp.valid && rp.hits.length === 1 && Core.hitPowers(rp.hits[0]).length === 2, '狮子连弹 resolves to 2 damage ticks');",
    "assert(rp.valid && rp.hits.length === 1 && Core.hitPowers(rp.hits[0]).length === 4, '狮子连弹 resolves to 4 damage ticks');",
    'lion ticks assertion')
rep("assert(Math.abs(Core.hitPowers(rp.hits[0]).reduce((a, b) => a + b, 0) - 1) < 1e-6, '狮子连弹 ticks sum to total power');",
    """assert(Math.abs(Core.hitPowers(rp.hits[0]).reduce((a, b) => a + b, 0) - 1) < 1e-6, '狮子连弹 ticks sum to total power');
  // 3b) 通过第三章后永久变更：进度注入 progressSkillSwaps，旧章节白名单之后仍升级为 s_lion
  const ch1Def = data.CHAPTERS.find(c => c.id === 1);
  const ch1Perm = Object.assign({}, ch1Def, { progressSkillSwaps: { sasuke: { s_shishi: 's_lion' } } });
  const stPerm = Core.createBattle(ch1Perm, U);
  assert(stPerm.units.find(u => u.key === 'sasuke').skills.join(',') === 's_basic,s_lion,s_fireball,s_sharingan', 'ch3 clear permanent s_lion swap survives ch1 heroSkills whitelist');
  const mainSrcCh3 = require('fs').readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(mainSrcCh3.includes('save.cleared.indexOf(3)') && mainSrcCh3.includes("s_shishi: 's_lion'") && /needLionUpgrade/.test(mainSrcCh3), 'Game.startBattle injects permanent s_lion after ch3 clear / storyTier>=3');""",
    'lion permanent progression')

# 3) new strip tests appended before user-aligned console.log
anchor = "  console.log('user-aligned strip tests passed');"
assert anchor in s
add = r"""  // 佐助新形象动作条（2026-12-22 用户新合成表 佐助/佐助.png → work/build_sasuke_reset_assets.py）
  const sasukeStrips = {
    sasuke_idle: [34, 44, 4, 820], sasuke_attack: [70, 44, 6, 540], sasuke_cast: [28, 53, 5, 750],
    sasuke_hurt: [34, 47, 2, 340], sasuke_lion1: [50, 65, 7, 540], sasuke_lion2: [76, 62, 5, 410],
    sasuke_lion3: [90, 70, 10, 870], sasuke_fireball: [52, 46, 8, 540], sasuke_move: [52, 45, 8, 570],
  };
  for (const [k, [w, h, n, dur]] of Object.entries(sasukeStrips)) {
    const Z = readJson('assets/img/units/' + k + '.json');
    assert(Z.w === w && Z.h === h && Z.n === n && Z.durs.reduce((a, b) => a + b, 0) === dur, k + ' geometry/durs ' + [Z.w, Z.h, Z.n, Z.durs.reduce((a, b) => a + b, 0)].join('/'));
    const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', k + '.png'));
    assert(buf.readUInt32BE(16) === w * n && buf.readUInt32BE(20) === h, k + ' PNG ' + (w * n) + 'x' + h);
    assert(meta.includes('"' + k + '"'), 'assetmeta has ' + k);
  }
  assert(meta.includes('"sasuke_dash_kick"') && meta.includes('"sasuke_flip_kick"'), 'old dash_kick/flip_kick kept for 体术连段 performShishi');
  const battleLionSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'battle.js'), 'utf8');
  const lionMethod = battleLionSrc.slice(battleLionSrc.indexOf('async performLionCombo'), battleLionSrc.indexOf('async performShishi'));
  assert(lionMethod.includes("'sasuke_lion1'") && lionMethod.includes("'sasuke_lion2'") && lionMethod.includes("'sasuke_lion3'"), 'performLionCombo uses three Skill rows');
  assert(lionMethod.indexOf("'sasuke_lion1'") < lionMethod.indexOf("'sasuke_lion2'") && lionMethod.indexOf("'sasuke_lion2'") < lionMethod.indexOf("'sasuke_lion3'"), 'lion combo order row1 -> row2 -> row3');
  for (const tk of ['tick: 0', 'tick: 1', 'tick: 2', 'tick: 3']) assert(lionMethod.includes(tk), 'performLionCombo applies ' + tk);
  assert(lionMethod.includes('setTargetLift') && lionMethod.includes('groundBaseY: tBase'), 'target lifted airborne while shadow stays on tile');
  assert(lionMethod.includes('sasuke_lion1') && battleLionSrc.includes("sk.special === 'lionCombo'"), 'lionCombo special dispatched');
""" + anchor
s = s.replace(anchor, add, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('tests patched')
