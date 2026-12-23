# -*- coding: utf-8 -*-
import io
p = 'D:/NarutoTactics/tools/test_core.js'
s = io.open(p, encoding='utf-8').read()

def rep(a, b):
    global s
    assert a in s, 'NOT FOUND: ' + a[:100]
    s = s.replace(a, b, 1)

rep("      if (sk.cleanseBurn) Core.removeStatus(t, 'burn');\n      hitNotes.push(`${t.name} +${healed}`);",
    "      if (sk.cleanseBurn) Core.removeStatus(t, 'burn');\n      if (sk.cleansePoison) Core.removeStatus(t, 'poison');\n      hitNotes.push(`${t.name} +${healed}`);")
rep("  // 1) 章节结构：只保留第一章；二三章已移除；剧本与对话齐全\n  assert(data.CHAPTERS.length === 1 && data.CHAPTERS[0].id === 1, 'only chapter 1 remains');",
    "  // 1) 章节结构：第一章（波之国）+ 第四章（死亡森林）+ 第五章（预选赛）；剧本与对话齐全\n  assert(data.CHAPTERS.length === 3 && data.CHAPTERS.map(c => c.id).join(',') === '1,4,5' && data.CHAPTERS[0].id === 1, 'chapters = ch1 + ch4 + ch5');")

func = r"""
function runCh45Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH45 TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES;
  // 1) chapter definitions & maps
  const ch4 = data.CHAPTERS.find(c => c.id === 4), ch5 = data.CHAPTERS.find(c => c.id === 5);
  assert(ch4 && ch5, 'chapter 4 & 5 defined');
  assert(ch4.numeral === '第四章' && ch4.name === '死亡森林' && ch4.theme === 'death_forest' && ch4.event === 'ch4_boss_curse', 'ch4 meta');
  assert(ch5.numeral === '第五章' && ch5.name === '预选赛' && ch5.theme === 'prelim' && ch5.event === 'ch5_gaara_down', 'ch5 meta');
  for (const ch of [ch4, ch5]) {
    assert(ch.map.length === 9 && ch.map.every(r => r.replace(/\s+/g, '').length === 12), 'ch' + ch.id + ' map 12x9');
    const grid = ch.map.map(r => r.replace(/\s+/g, '').split(''));
    const seen = new Set();
    for (const u of ch.heroes.concat(ch.enemies)) {
      assert(Core.inBounds({ grid }, u.x, u.y), 'ch' + ch.id + ' unit in bounds');
      const k = u.x + ',' + u.y;
      assert(!seen.has(k), 'ch' + ch.id + ' no overlapping spawns at ' + k);
      seen.add(k);
      const tile = grid[u.y][u.x];
      assert(tile !== 'W' && tile !== 'R', 'ch' + ch.id + ' spawn not on impassable tile: ' + tile);
      assert(U[u.key], 'ch' + ch.id + ' unit def exists: ' + u.key);
    }
    assert(ch.preBg && ch.postBg, 'ch' + ch.id + ' bg');
    for (const k of [ch.intro, ch.outro]) {
      assert(Array.isArray(D[k]) && D[k].length >= 5, 'ch' + ch.id + ' dialogue exists: ' + k);
      for (const line of D[k]) assert(data.CAST[line.who], 'CAST has ' + line.who);
    }
  }
  assert(ch4.heroes.map(h => h.key).join(',') === 'naruto,sasuke,sakura', 'ch4 heroes = 7th team');
  assert(ch4.enemies.length === 6 && ch4.enemies.map(e => e.key).sort().join(',') === 'dosu,kin,orochimaru_grass,sound_ninja,sound_ninja,zaku', 'ch4 enemies = sound trio + grass orochimaru + 2 sound ninjas');
  assert(ch5.heroes.map(h => h.key).join(',') === 'naruto,sasuke,sakura,lee', 'ch5 heroes = 7th team + lee');
  assert(ch5.enemies.filter(e => e.key === 'sound_ninja').length === 2 && ch5.enemies.some(e => e.key === 'temari') && ch5.enemies.some(e => e.key === 'kankuro') && ch5.enemies.some(e => e.key === 'gaara_boss'), 'ch5 enemies = sand trio + 2 sound ninjas');
  assert(U.orochimaru_grass.isBoss && U.orochimaru_grass.hp === 150 && U.orochimaru_grass.atk === 27 && U.orochimaru_grass.def === 11 && U.orochimaru_grass.skills.join(',') === 'oro_g_snake,oro_g_sword,oro_g_summon', 'grass orochimaru simplified boss def');
  assert(SK.oro_g_snake.power === 110 && SK.oro_g_sword.power === 130 && SK.oro_g_sword.range.join('-') === '1-2' && SK.oro_g_summon.power === 130 && SK.oro_g_summon.radius === 1, 'grass orochimaru skill data');
  assert(U.gaara_boss.isBoss && U.gaara_boss.hp === 190 && U.gaara_boss.passive === 'sand_guard' && U.gaara_boss.skills.join(',') === U.gaara.skills.join(','), 'gaara boss def');
  // 2) new NPC CAST registrations
  for (const k of ['hokage', 'ibiki', 'anko', 'genma', 'hayate', 'guy', 'maki', 'choji', 'tenten', 'shikamaru', 'ino', 'shino', 'kiba', 'hinata']) {
    assert(data.CAST[k] && data.CAST[k].portrait === k && data.CAST[k].name, 'CAST npc ' + k);
  }
  // 3) poison swamp terrain M: move cost 2, 4 damage at turn start, dummy & poisonImmune immune
  assert(data.TERRAIN.M && data.TERRAIN.M.name === '毒沼' && data.TERRAIN.M.cost === 2 && data.TERRAIN.M.passable && data.TERRAIN.M.swamp === 4, 'swamp terrain data');
  const mapM = []; for (let r = 0; r < 9; r++) mapM.push('S S S S S S S S S S S S');
  const mkM = (heroes, enemies) => ({ id: 4, map: mapM, heroes, enemies, heroBonus: {} });
  const stM = Core.createBattle(mkM([{ key: 'naruto', x: 5, y: 4 }, { key: 'sakura', x: 1, y: 1 }], [{ key: 'sound_ninja', x: 6, y: 4 }, { key: 'orochimaru_grass', x: 7, y: 4 }]), U);
  stM.grid[4][5] = 'M'; stM.grid[4][6] = 'M'; stM.grid[4][7] = 'M';
  const narM = stM.units.find(u => u.key === 'naruto'), snM = stM.units.find(u => u.key === 'sound_ninja'), ogM = stM.units.find(u => u.key === 'orochimaru_grass');
  const hp0 = narM.hp;
  const evM = Core.startOfTurn(stM, narM);
  assert(evM.some(e => e.type === 'swampPoison' && e.amount === 4) && narM.hp === hp0 - 4, 'swamp deals 4 at turn start');
  const snHp0 = snM.hp;
  const evSn = Core.startOfTurn(stM, snM);
  assert(evSn.some(e => e.type === 'swampPoison' && e.amount === 4) && snM.hp === snHp0 - 4, 'enemy also takes swamp damage');
  const ogHp0 = ogM.hp;
  const evOg = Core.startOfTurn(stM, ogM);
  assert(!evOg.some(e => e.type === 'swampPoison') && ogM.hp === ogHp0, 'poisonImmune boss ignores swamp');
  const dmM = Core.makeUnit(U.training_dummy, 'enemy', 5, 4);
  const evDm = Core.startOfTurn(stM, dmM);
  assert(!evDm.some(e => e.type === 'swampPoison') && dmM.hp === dmM.maxHp, 'dummy immune to swamp');
  const stH = Core.createBattle(mkM([{ key: 'sakura', x: 2, y: 4 }, { key: 'naruto', x: 3, y: 4 }], [{ key: 'sound_ninja', x: 8, y: 4 }]), U);
  const skH = stH.units.find(u => u.key === 'sakura'), narH = stH.units.find(u => u.key === 'naruto');
  narH.hp = 40; Core.addStatus(narH, { type: 'poison', value: 7, turns: 3 });
  applySkill(stH, skH, 'sa_heal', 3, 4, []);
  assert(!Core.hasStatus(narH, 'poison') && narH.hp > 40, '掌仙术 heals and cleanses poison');
  // 4) curse mark status: atk +20%, 5 damage per turn, persists, can kill
  const stC = Core.createBattle(mkM([{ key: 'sasuke', x: 2, y: 4 }], [{ key: 'sound_ninja', x: 8, y: 4 }]), U);
  const sasC = stC.units.find(u => u.key === 'sasuke');
  const atk0 = Core.effAtk(sasC);
  Core.addStatus(sasC, { type: 'curseMark', turns: 0, atk: 0.2, dot: 5, source: 'orochimaru_grass' });
  assert(Math.abs(Core.effAtk(sasC) - atk0 * 1.2) < 1e-6, 'curse mark atk +20%');
  const chp0 = sasC.hp;
  const evC = Core.startOfTurn(stC, sasC);
  assert(evC.some(e => e.type === 'curseMark' && e.amount === 5) && sasC.hp === chp0 - 5, 'curse mark ticks 5');
  Core.endUnitTurn(stC, sasC);
  assert(Core.hasStatus(sasC, 'curseMark'), 'curse mark persists through endUnitTurn');
  sasC.hp = 4;
  const evC2 = Core.startOfTurn(stC, sasC);
  assert(evC2.some(e => e.type === 'curseMark') && evC2.some(e => e.type === 'died') && !sasC.alive, 'curse mark can kill');
  // 5) AI plans for new bosses & chapter enemies all work
  for (const key of ['orochimaru_grass', 'gaara_boss', 'temari', 'kankuro', 'zaku', 'dosu', 'kin', 'sound_ninja']) {
    const stA = Core.createBattle(mkM([{ key: 'naruto', x: 4, y: 4 }], [{ key, x: 6, y: 4 }]), U);
    const foe = stA.units.find(u => u.team === 'enemy' && u.key === key);
    const plan = Core.aiPlan(stA, foe);
    assert(plan === null || typeof plan === 'object', key + ' aiPlan ok');
  }
  console.log('ch4/ch5 tests passed');
}

function runCh1StoryTests() {"""
rep("function runCh1StoryTests() {", func)
rep("  try { runVersusTests(); } catch (e) { console.error(e.stack); fail++; }\n  try { runCh1StoryTests(); } catch (e) { console.error(e.stack); fail++; }",
    "  try { runVersusTests(); } catch (e) { console.error(e.stack); fail++; }\n  try { runCh45Tests(); } catch (e) { console.error(e.stack); fail++; }\n  try { runCh1StoryTests(); } catch (e) { console.error(e.stack); fail++; }")
io.open(p, 'w', encoding='utf-8').write(s)
print('tests patch ok')
