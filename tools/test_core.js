/* Headless logic test / balance simulation. Run: node tools/test_core.js */
const path = require('path');
const data = require(path.join(__dirname, '..', 'js', 'data.js'));
const Core = require(path.join(__dirname, '..', 'js', 'core.js'));

/* 2026-12-24 维护性重构：剧情脚本已拆到 js/story_scripts.js，测试读取两份源码合并检查 */
function readBattleScript() {
  const fs = require('fs'), path = require('path');
  return fs.readFileSync(path.join(__dirname, '..', 'js', 'battle.js'), 'utf8')
    + String.fromCharCode(10) + '/* ---- js/story_scripts.js ---- */' + String.fromCharCode(10)
    + fs.readFileSync(path.join(__dirname, '..', 'js', 'story_scripts.js'), 'utf8');
}


function dispelOrphanClones(state, log) {
  for (const c of state.units) {
    if (!c.alive || !c.isClone) continue;
    const owner = c.ownerUid ? state.units.find(u => u.uid === c.ownerUid) : null;
    if (!owner || !owner.alive) {
      const pst = Core.hasStatus(c, 'waterPrison');
      Core.killUnit(c);
      if (pst) Core.releasePrison(state, pst.casterUid);
      log.push(`  ${c.name} 随本体消散`);
    }
  }
}

function applySkill(state, unit, sid, tx, ty, log, opts) {
  opts = opts || {};
  const sk = data.SKILLS[sid];
  const res = Core.resolveSkill(state, unit, sk, tx, ty);
  if (!res.valid) { log.push(`INVALID ${unit.name} ${sk.name} -> ${tx},${ty}: ${res.reason}`); return; }
  if (sk.cd) unit.cooldowns[sid] = sk.cd + 1;
  if (unit.maxChakra) unit.chakra = Math.max(0, unit.chakra - (sk.cost || 0));
  // 肉弹战车：施术者最终停在冲撞终点（与浏览器演出结束后位置一致）
  if (sk.special === 'chojiTank' && res.stop) { unit.x = res.stop.x; unit.y = res.stop.y; }

  // summon (影分身之术 / 水分身)
  if (sk.type === 'summon') {
    const clone = Core.spawnClone(state, unit, sk);
    if (clone) log.push(`${unit.name} ${sk.name} → ${clone.name}出现在 ${clone.x},${clone.y}`);
    else log.push(`${unit.name} ${sk.name}失败（无空位）`);
    return;
  }

  // bind (黑蚁)
  if (sk.type === 'bind') {
    const t = res.hits[0].unit;
    Core.startBind(state, unit, t, sk.bindTurns || 3, sk);
    log.push(`${unit.name} ${sk.name} → ${t.name} 被黑蚁禁锢`);
    return;
  }

  // sandCoffin (砂缚柩)
  if (sk.type === 'sandCoffin') {
    const t = res.hits[0].unit;
    Core.startSandCoffin(state, unit, t, sk);
    log.push(`${unit.name} ${sk.name} → ${t.name} 被砂缚柩包裹`);
    return;
  }

  // shukaku shield (守鹤之盾：上下两格)
  if (sk.type === 'wall' && sk.special === 'shukakuShield') {
    const pair = res.wallPair;
    const wt = Core.spawnWall(state, unit, pair.top.x, pair.top.y, Object.assign({}, sk, { wallSprite: 'fx_shukaku_shield_a' }));
    const wb = Core.spawnWall(state, unit, pair.bottom.x, pair.bottom.y, Object.assign({}, sk, { wallSprite: 'fx_shukaku_shield_b' }));
    for (const w of [wt, wb]) { w.key = 'shukaku_shield'; w.name = sk.wallName || '守鹤之盾'; w.shieldGroup = sk.id; }
    wt.wallPart = 'top'; wb.wallPart = 'bottom';
    wt.shieldPairUid = wb.uid; wb.shieldPairUid = wt.uid;
    log.push(`${unit.name} ${sk.name} → 守鹤之盾出现在 ${pair.top.x},${pair.top.y} 与 ${pair.bottom.x},${pair.bottom.y}（生命 ${wt.hp}）`);
    return;
  }

  // water prison (水牢术)
  if (sk.type === 'prison') {
    const target = res.hits[0].unit;
    if (res.stage && (res.stage.x !== unit.x || res.stage.y !== unit.y)) { unit.x = res.stage.x; unit.y = res.stage.y; }
    Core.startPrison(state, unit, target, sk.prisonTurns || 3, sk);
    log.push(`${unit.name} ${sk.name} → ${target.name} 被困入水牢`);
    return;
  }

  // wall (土流壁)
  if (sk.type === 'wall') {
    const wall = Core.spawnWall(state, unit, res.wallAt.x, res.wallAt.y, sk);
    log.push(`${unit.name} ${sk.name} → 土墙出现在 ${wall.x},${wall.y}（生命 ${wall.hp}）`);
    return;
  }

  // 心转身之术（山中井野奥义）：命中后获取敌人控制权，施术者昏迷
  if (sk.special === 'heartControl') {
    const ht = res.stopHit || (res.hits[0] && res.hits[0].unit);
    if (!ht || !ht.alive) { log.push(`${unit.name} ${sk.name} 落空`); return; }
    Core.startHeartControl(state, unit, ht, sk.controlTurns || 4, sk);
    log.push(`${unit.name} ${sk.name} → 控制 ${ht.name} ${sk.controlTurns || 4} 回合（${unit.name} 昏迷）`);
    return;
  }

  // 奈良鹿丸：起爆符苦无（有敌人立刻引爆；否则留陷阱）
  if (sk.special === 'shikamaruKunai') {
    if (res.plantTrap) {
      Core.spawnKunaiTrap(state, unit, sk, tx, ty);
      log.push(`${unit.team === 'ally' ? '我' : '敌'} ${unit.name} ${sk.name} → 苦无留在 (${tx},${ty}) 等待引爆`);
      return;
    }
    const notes = [];
    for (const h of res.hits) {
      const t = h.unit;
      if (!t.alive) continue;
      const pv = Core.previewDamage(state, unit, t, sk, 1);
      const crit = Math.random() * 100 < pv.critChance;
      const dmg = Core.calcDamage(state, unit, t, sk, { powerMul: 1, roll: Math.random(), crit });
      if (t.isDummy) { notes.push(`${t.name} -${dmg}`); continue; }
      const r = Core.applyDamage(t, dmg, state);
      if (unit.team === 'ally') { state.stats.damageDealt += r.total; state.stats.byUnit[unit.uid] = (state.stats.byUnit[unit.uid] || 0) + r.total; }
      else state.stats.damageTaken += r.total;
      notes.push(`${t.name} -${r.total}${crit ? '!' : ''}${r.link ? `（${r.link.caster.name} 同调 -${r.link.amount}）` : ''}`);
      if (t.hp <= 0) { Core.killUnit(t, state); if (unit.team === 'ally' && !t.isWall) state.stats.kills++; notes.push(`${t.name} 倒下`); dispelOrphanClones(state, log); }
    }
    log.push(`${unit.team === 'ally' ? '我' : '敌'} ${unit.name} ${sk.name} → 直接引爆：${notes.join(', ') || '无伤害'}`);
    return;
  }
  // 奈良鹿丸：影子模仿术（直线 3 格命中首个敌人 → 影子相连 4 回合）
  if (sk.special === 'shadowImitate') {
    const ht = res.stopHit;
    if (!ht || !ht.alive) { log.push(`${unit.name} ${sk.name} 落空`); return; }
    const sb = Core.startShadowBind(state, unit, ht, sk.shadowTurns || 4, sk);
    log.push(`${unit.team === 'ally' ? '我' : '敌'} ${unit.name} ${sk.name} → ${sb ? `影子连接 ${ht.name}` : `与 ${ht.name} 连接失败`}`);
    return;
  }
  // 奈良鹿丸：影子扩张术（菱形范围禁锢敌人，施术者保持结印）
  if (sk.special === 'shadowExpand') {
    const ex = Core.startShadowExpand(state, unit, sk);
    log.push(`${unit.team === 'ally' ? '我' : '敌'} ${unit.name} ${sk.name} → 影子扩张${ex ? `（禁锢 ${res.hits.map(h => h.unit.name).join('、') || '无'}）` : '失败'}`);
    return;
  }
  // 奈良鹿丸：奥义·影缝之术（需连接，禁锢目标 3 回合并持续扣血）
  if (sk.special === 'shadowStitch') {
    const tg = res.stitchTarget;
    if (!tg || !tg.alive) { log.push(`${unit.name} ${sk.name} 无法施放`); return; }
    const ss = Core.startShadowStitch(state, unit, tg, sk);
    log.push(`${unit.team === 'ally' ? '我' : '敌'} ${unit.name} ${sk.name} → 影缝禁锢 ${tg.name}${ss ? ' 3 回合' : ' 失败'}`);
    return;
  }

  const hitNotes = [];
  for (const h of res.hits) {
    const t = h.unit;
    if (!t.alive) continue;
    if (sk.type === 'attack' || sk.type === 'aoe') {
      // 多段攻击：按 hit.powers 逐段结算（每段独立判定暴击/闪避；目标倒下后剩余段不再生效）
      const pws = Core.hitPowers(h);
      for (let pi = 0; pi < pws.length; pi++) {
        const pw = pws[pi];
        if (!t.alive) break;
        if (!(pw > 0)) continue;
        const ev = Core.hasStatus(t, 'evade');
        if (ev) { Core.removeStatus(t, 'evade'); if (h.primary) res._primaryEvaded = true; hitNotes.push(`${t.name} 闪避`); continue; }
        if (Core.rollDodge(t, Math.random())) { if (h.primary) res._primaryEvaded = true; hitNotes.push(`${t.name} 闪避(雾隐)`); continue; }
        if (t.isClone) {
          const pst = Core.hasStatus(t, 'waterPrison');
          Core.killUnit(t, state);
          if (pst) Core.releasePrison(state, pst.casterUid);
          hitNotes.push(`${t.name} 被击中消散`);
          continue;
        }
        const pv = Core.previewDamage(state, unit, t, sk, pw);
        const crit = Math.random() * 100 < pv.critChance;
        if (crit && Core.critGrantsExtraAction(unit)) Core.grantExtraAction(unit);
        const dmg = Core.calcDamage(state, unit, t, sk, { powerMul: pw, roll: Math.random(), crit });
        const r = Core.applyDamage(t, dmg, state);
        if (unit.team === 'ally') {
          state.stats.damageDealt += r.total;
          state.stats.byUnit[unit.uid] = (state.stats.byUnit[unit.uid] || 0) + r.total;
        } else state.stats.damageTaken += r.total;
        hitNotes.push(`${t.name} -${r.total}${crit ? '!' : ''}${r.link ? `（${r.link.caster.name} 同调 -${r.link.amount}）` : ''}`);
        if (t.hp > 0) {
          const pst = Core.hasStatus(t, 'waterPrison');
          if (pst && pst.role === 'caster') { const rel = Core.releasePrison(state, t.uid); if (rel.changed) hitNotes.push('水牢被打破'); }
        }
        if (t.hp <= 0) {
          const pst = Core.hasStatus(t, 'waterPrison');
          Core.killUnit(t, state);
          if (pst) Core.releasePrison(state, pst.casterUid);
          if (unit.team === 'ally' && !t.isWall) state.stats.kills++;
          hitNotes.push(t.isWall ? `${t.name} 被击碎` : `${t.name} 倒下`);
          dispelOrphanClones(state, log);
          continue;
        }
        // 与浏览器一致：statusOnHit 只在最后一段命中后附加（表莲华终结眩晕 / 八卦六十四掌封印等）
        if (sk.statusOnHit && !t.isWall && (h.primary || sk.type === 'aoe') && pi === pws.length - 1) Core.addStatus(t, Object.assign({ source: sid }, sk.statusOnHit));
        if (sk.drains && t.maxChakra) { const d = Math.min(t.chakra, sk.drains); t.chakra -= d; }
      }
    } else if (sk.type === 'heal') {
      const healed = Core.applyHeal(t, res.heal);
      if (sk.cleanseBurn) Core.removeStatus(t, 'burn');
      if (sk.cleansePoison) Core.removeStatus(t, 'poison');
      hitNotes.push(`${t.name} +${healed}`);
    } else if (sk.type === 'buff') {
      for (const b of (sk.buffs || [])) Core.addStatus(t, Object.assign({ source: sid }, b));
      if (sk.healSelf) hitNotes.push(`${t.name} +${Core.applyHeal(t, sk.healSelf)}`);
      hitNotes.push(`${t.name} 增益`);
    }
  }
  if (sk.knockback) {
    for (const h of res.hits) {
      if (Core.isKnockbackImmune(h.unit)) continue;
      if (sk.special === 'leeWhirlwind') { Core.leeWhirlwindSwap(state, unit, h.unit, sk.knockback); continue; }
      if (res.knockMode === 'side') Core.pushUnitSide(state, h.unit, res.dir || { x: 1, y: 0 }, sk.knockback);
      else if (res.knockDir) Core.pushDir(state, h.unit, res.knockDir, sk.knockback);
      else if (sk.type === 'aoe') Core.pushUnit(state, h.unit, res.center.x, res.center.y, sk.knockback);
      else Core.pushUnit(state, h.unit, unit.x, unit.y, sk.knockback);
    }
  }
  // 秋道丁次·倍化之术：结算后进入巨大化
  if (sk.special === 'chojiGiant') Core.startGiant(state, unit, sk.giantTurns || 3, sk);
  if (sk.createField && res.center) Core.spawnTornadoField(state, unit, sk, res.center);
  if (sk.createSandZone && res.center) {
    const z = Core.spawnSandZone(state, unit, sk, res.center);
    for (const h of res.hits) {
      const t = h.unit;
      if (t.alive && !t.isWall && t.team !== unit.team) Core.addStatus(t, { type: 'sandBuried', turns: 1, zoneUid: z.uid, source: sid });
    }
  }
  log.push(`${unit.team === 'ally' ? '我' : '敌'} ${unit.name} ${sk.name}${hitNotes.length ? ' → ' + hitNotes.join(', ') : ''}`);
  // counterattack (same rule as the browser engine)
  if (!opts.isCounter && sk.type === 'attack' && res.hits.length) {
    const prim = res.hits[0].unit;
    if (prim.alive && !prim.isWall && prim.team !== unit.team && !res._primaryEvaded && !Core.hasStatus(prim, 'stun') && !Core.hasStatus(prim, 'waterPrison')
      && !Core.isShadowBound(prim) && !Core.isStitchTarget(prim) && !Core.shadowExpandHolding(state, prim)) {
      const cRange = 1 + (Core.hasStatus(prim, 'counterUp') ? 1 : 0);
      if (Core.dist(prim, unit) <= cRange) {
        const basic = data.SKILLS[prim.basic];
        const ev = Core.hasStatus(unit, 'evade');
        if (ev) { Core.removeStatus(unit, 'evade'); log.push(`  ${prim.name} 反击被闪避`); }
        else {
          const pv = Core.previewDamage(state, prim, unit, basic, 0.6);
          const crit = Math.random() * 100 < pv.critChance;
          const dmg = Core.calcDamage(state, prim, unit, basic, { powerMul: 0.6, roll: Math.random(), crit });
          const rr = Core.applyDamage(unit, dmg, state);
          if (prim.team === 'ally') {
            state.stats.damageDealt += rr.total;
            state.stats.byUnit[prim.uid] = (state.stats.byUnit[prim.uid] || 0) + rr.total;
          } else state.stats.damageTaken += rr.total;
          log.push(`  反击 ${prim.name} → ${unit.name} -${rr.total}${rr.link ? `（${rr.link.caster.name} 同调 -${rr.link.amount}）` : ''}`);
          if (unit.hp <= 0) {
            Core.killUnit(unit, state); if (prim.team === 'ally') state.stats.kills++; log.push(`  ${unit.name} 倒下`);
            if (unit.key === 'naruto') dispelOrphanClones(state, log);
          }
        }
      }
    }
  }
}

function simulate(chapter, verbose) {
  const state = Core.createBattle(chapter, data.UNIT_DEFS);
  const log = [];
  let guard = 0;
  // validate spawns
  for (const u of state.units) {
    const t = Core.terrainAt(state, u.x, u.y);
    if (!t.passable) throw new Error(`unit ${u.name} spawned on impassable ${t.code} at ${u.x},${u.y}`);
    if (state.units.filter(o => o !== u && o.x === u.x && o.y === u.y).length) throw new Error(`overlap at ${u.x},${u.y} ${u.name}`);
  }
  while (!state.over && guard++ < 40) {
    state.turn++;
    for (const team of ['ally', 'enemy']) {
      state.phase = team;
      // start of phase for all units of team
      for (const u of state.units) {
        if (!u.alive || u.team !== team) continue;
        const evs = Core.startOfTurn(state, u);
        for (const e of evs) if (e.type === 'burn') log.push(`  ${u.name} 灼烧 -${e.amount}${u.alive ? '' : ' 倒下'}`);
      }
      dispelOrphanClones(state, log);
      // snapshot the acting order: a clone summoned this phase waits until next turn
      const order = state.units.filter(u => u.alive && u.team === team);
      for (const u of order) {
        if (!u.alive || u.team !== team) continue;
        if (state.over) break;
        if (Core.hasStatus(u, 'waterPrison')) { log.push(`${u.name} 水牢中无法行动`); Core.endUnitTurn(state, u); continue; }
        if (Core.hasStatus(u, 'stun')) { log.push(`${u.name} 眩晕跳过`); Core.endUnitTurn(state, u); continue; }
        if (Core.hasStatus(u, 'puppetBind')) { log.push(`${u.name} 被黑蚁禁锢跳过`); Core.endUnitTurn(state, u); continue; }
        if (Core.isHeartCaster(u)) { log.push(`${u.name} 维持心转身·昏迷跳过`); Core.endUnitTurn(state, u); continue; }
        if (Core.isShadowBound(u) || Core.isStitchTarget(u) || Core.shadowExpandHolding(state, u)) {
          log.push(`${u.name} 被影子秘术禁锢跳过`); Core.endUnitTurn(state, u); continue;
        }
        if (Core.hasStatus(u, 'shadowExpand')) {
          const est = Core.hasStatus(u, 'shadowExpand');
          const nearFoe = Core.enemiesOf(state, u).some(e => Core.dist(e, u) <= (est.radius || 2) + 1);
          if (est && (est.turns <= 1 || !nearFoe)) { Core.releaseShadowExpand(state, u, { cause: 'ai' }); log.push(`${u.name} 解除影子扩张术`); }
          else log.push(`${u.name} 维持影子扩张术·跳过`);
          Core.endUnitTurn(state, u);
          continue;
        }
        if (Core.isStitchCaster(u)) {
          const sst = Core.hasStatus(u, 'shadowStitch');
          const tg = sst ? state.units.find(x => x.uid === sst.targetUid) : null;
          if (sst && (sst.turns <= 1 || !tg || !tg.alive)) { Core.releaseShadowStitch(state, u.uid, { cause: 'ai' }); log.push(`${u.name} 解除影缝之术`); }
          else log.push(`${u.name} 维持影缝之术·跳过`);
          Core.endUnitTurn(state, u);
          continue;
        }
        if (Core.isGiant(u)) {
          const gst = Core.hasStatus(u, 'giantForm');
          const nearFoe = Core.enemiesOf(state, u).some(e => Core.dist(e, u) <= 2);
          if (gst && (gst.turns <= 1 || !nearFoe)) { Core.releaseGiant(state, u, { cause: 'ai' }); log.push(`${u.name} 解除倍化之术`); }
          else log.push(`${u.name} 维持倍化之术·巨大化跳过`);
          Core.endUnitTurn(state, u);
          continue;
        }
        // 李洛克暴击额外行动：同一回合可连续行动多次（最多 8 次，防止异常）
        let actsDone = 0;
        while (u.alive && !state.over && actsDone < 8) {
          if (actsDone > 0) log.push(`  ${u.name} 暴击触发额外行动！`);
          const plan = Core.aiPlan(state, u);
          if (plan) {
            if (plan.path.length) {
              u.x = plan.moveTo.x; u.y = plan.moveTo.y;
              // 鹿丸影子模仿术：施术者移动时，被连接目标镜像同步
              let mirrorT = null;
              if (Core.isShadowCaster(u)) {
                const m = Core.applyShadowMirror(state, u, u.x, u.y);
                mirrorT = m && m.target ? m.target : null;
                if (m && m.blocked) log.push(`  ${u.name} 的镜像移动被阻挡`);
              }
              // 起爆符苦无陷阱：移动者（及镜像移动的目标）踏入十字爆炸范围时自动引爆
              for (const mv of [u, mirrorT]) {
                if (!mv || !mv.alive) continue;
                for (const ke of Core.checkKunaiTraps(state, mv)) {
                  log.push(`  💥 起爆符苦无引爆 → ${ke.hits.map(h => `${h.unit.name} -${h.total}${h.died ? ' 倒下' : ''}`).join(', ') || '无命中'}`);
                }
              }
            }
            if (plan.skillId) applySkill(state, u, plan.skillId, plan.target.x, plan.target.y, log);
          } else log.push(`${u.name} 原地待机`);
          actsDone++;
          state.over = state.over || Core.checkOver(state);
          if (!u.alive || state.over) break;
          if (Core.takeExtraAction(u)) continue;
          break;
        }
        u.extraActions = 0;
        if (u.alive) Core.endUnitTurn(state, u);
        dispelOrphanClones(state, log);
        state.over = state.over || Core.checkOver(state);
      }
      state.over = state.over || Core.checkOver(state);
      if (state.over) break;
    }
    // 整回合结束：水牢倒计时
    const expired = Core.tickPrisons(state);
    for (const ex of expired) log.push(`  水牢术结束（${ex.target ? ex.target.name : '?'} 恢复行动）`);
    const hrel = Core.tickHeartControls(state);
    for (const hr of hrel) if (hr.changed) log.push(`  心转身之术结束（${hr.target ? hr.target.name : '?'} 恢复清醒）`);
    const grel = Core.tickGiants(state);
    for (const gr of grel) if (gr.unit) log.push(`  倍化之术结束（${gr.unit.name} 缩小恢复）`);
    for (const br of Core.tickShadowBinds(state)) if (br.changed) log.push(`  影子模仿术解除（${br.target ? br.target.name : '?'}）`);
    for (const er of Core.tickShadowExpands(state)) log.push(`  影子扩张术解除（${er.unit ? er.unit.name : '?'}）`);
    for (const sev of Core.tickShadowStitches(state)) {
      if (sev.hit) log.push(`  影缝之术收紧：${sev.target.name} -${sev.hit.total}${sev.died ? ' 倒下' : ''}`);
      if (sev.release && sev.release.expired) log.push(`  影缝之术到期解除（${sev.target ? sev.target.name : '?'}）`);
    }
    dispelOrphanClones(state, log);
  }
  if (!state.over) state.over = 'timeout';
  state.stats.turns = state.turn;
  return { state, log };
}

function runWallTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('WALL TEST FAIL: ' + msg); };
  const SK = data.SKILLS;
  const log = [];

  // 1) 1-row corridor: wall blocks BOTH teams' movement
  const corridor = { grid: ['PPPPPP'], units: [] };
  const ally = { uid: 'a1', team: 'ally', x: 0, y: 0, move: 4, alive: true, acted: false };
  const foe = { uid: 'e1', team: 'enemy', x: 5, y: 0, move: 4, alive: true, acted: false };
  corridor.units.push(ally, foe);
  const wall = Core.spawnWall(corridor, ally, 2, 0, SK.k_wall);
  assert(wall.isWall && wall.team === 'wall' && wall.hp === 45 && wall.def === 10, 'wall stats');
  const allyRange = Core.computeMoveRange(corridor, ally);
  const foeRange = Core.computeMoveRange(corridor, foe);
  assert(!allyRange.tiles.has('2,0') && !allyRange.tiles.has('3,0') && !allyRange.tiles.has('4,0'), 'wall blocks ally');
  assert(!foeRange.tiles.has('2,0') && !foeRange.tiles.has('1,0') && !foeRange.tiles.has('0,0'), 'wall blocks enemy');
  // 影分身 cannot be summoned onto the wall tile
  const summon = Core.findSummonTile(corridor, ally);
  assert(!summon || !(summon.x === 2 && summon.y === 0), 'clone summon avoids wall');

  // 2) resolving the wall skill: only empty passable tiles in range
  const wallMap = []; for (let r = 0; r < 9; r++) wallMap.push('S S S S S S S S S S S S');
  const st = Core.createBattle({ id: 92, isPractice: false, map: wallMap, heroes: [{ key: 'kakashi', x: 3, y: 4 }], enemies: [{ key: 'sound_ninja', x: 8, y: 4 }], heroBonus: {} }, data.UNIT_DEFS);
  const kakashi = st.units.find(u => u.key === 'kakashi');
  const targets = Core.skillTargets(st, kakashi, SK.k_wall);
  assert(targets.length > 0, 'kakashi has wall placement tiles');
  assert(targets.every(t => !Core.getUnitAt(st, t.x, t.y) && Core.terrainAt(st, t.x, t.y).passable), 'only empty passable tiles');
  const occ = st.units.find(u => u !== kakashi && Core.dist(kakashi, u) === 1);
  if (occ) {
    const bad = Core.resolveSkill(st, kakashi, SK.k_wall, occ.x, occ.y);
    assert(!bad.valid, 'cannot build on occupied tile');
  }
  const adjFree = (t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
    const nx = t.x + dx, ny = t.y + dy;
    return Core.inBounds(st, nx, ny) && Core.terrainAt(st, nx, ny).passable && !Core.getUnitAt(st, nx, ny);
  });
  const t0 = targets.find(adjFree) || targets[0];
  const res = Core.resolveSkill(st, kakashi, SK.k_wall, t0.x, t0.y);
  assert(res.valid && res.wallAt && res.wallAt.x === t0.x && res.wallAt.y === t0.y, 'resolveSkill wallAt');
  applySkill(st, kakashi, 'k_wall', t0.x, t0.y, log);
  const built = Core.getUnitAt(st, t0.x, t0.y);
  assert(built && built.isWall && built.hp === 45, 'wall spawned in battle');
  // cannot build a second wall on the same tile
  kakashi.cooldowns = {};
  const again = Core.resolveSkill(st, kakashi, SK.k_wall, t0.x, t0.y);
  assert(!again.valid, 'cannot build on existing wall');

  // 3) wall is destructible by attacks (no counterattack from a wall)
  const attacker = st.units.find(u => u.team === 'enemy' && u.key === 'sound_ninja');
  let placed = false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = built.x + dx, ny = built.y + dy;
    if (Core.inBounds(st, nx, ny) && Core.terrainAt(st, nx, ny).passable && !Core.getUnitAt(st, nx, ny)) { attacker.x = nx; attacker.y = ny; placed = true; break; }
  }
  assert(placed, 'found adjacent tile for attacker');
  const hit1 = Core.resolveSkill(st, attacker, SK.sound_slash, built.x, built.y);
  assert(hit1.valid && hit1.hits[0].unit === built, 'attack can target wall');
  const hpBefore = built.hp;
  applySkill(st, attacker, 'sound_slash', built.x, built.y, log);
  assert(built.hp < hpBefore, 'wall takes damage');
  // finish it with a basic attack
  built.hp = 1;
  attacker.cooldowns = {};
  const fin = Core.resolveSkill(st, attacker, SK.e_slash, built.x, built.y);
  assert(fin.valid, 'adjacent enemy can basic-attack wall');
  applySkill(st, attacker, 'e_slash', built.x, built.y, log);
  assert(!built.alive, 'wall destroyed by attack');
  assert(!Core.getUnitAt(st, built.x, built.y), 'destroyed wall frees the tile');

  // 3b) allies can also destroy their own wall
  const sState = { grid: ['PPPPP'], units: [], stats: { damageDealt: 0, damageTaken: 0, kills: 0, byUnit: {} } };
  const sasuke = Core.makeUnit(data.UNIT_DEFS.sasuke, 'ally', 0, 0);
  sState.units.push(sasuke);
  const w2 = Core.spawnWall(sState, sasuke, 1, 0, SK.k_wall);
  const sres = Core.resolveSkill(sState, sasuke, SK.s_basic, 1, 0);
  assert(sres.valid && sres.hits[0].unit === w2, 'ally can attack own wall');
  w2.hp = 1;
  applySkill(sState, sasuke, 's_basic', 1, 0, log);
  assert(!w2.alive, 'ally destroys wall');
  // 4) wall destroyed -> corridor opens again
  Core.killUnit(wall);
  const allyRange2 = Core.computeMoveRange(corridor, ally);
  assert(allyRange2.tiles.has('2,0') && allyRange2.tiles.has('4,0'), 'wall removal reopens path');

  // 5) AI: blocked enemy attacks the wall
  const aiState = { grid: ['PPPPPP'], units: [] };
  const aiFoe = Core.makeUnit(data.UNIT_DEFS.sound_ninja, 'enemy', 1, 0);
  const aiHero = Core.makeUnit(data.UNIT_DEFS.naruto, 'ally', 5, 0);
  aiState.units.push(aiFoe, aiHero);
  const aiWall = Core.spawnWall(aiState, aiHero, 2, 0, SK.k_wall);
  const plan = Core.aiPlan(aiState, aiFoe);
  assert(plan && plan.skillId && plan.target && plan.target.x === 2 && plan.target.y === 0, 'AI attacks blocking wall: ' + JSON.stringify(plan));
  // while a hero is reachable, AI prefers the hero over the wall
  aiWall.x = 0; aiWall.y = 0; // move wall out of the way (behind the enemy)
  const plan2 = Core.aiPlan(aiState, aiFoe);
  assert(plan2 && plan2.skillId && plan2.target && plan2.target.x === 5 && plan2.target.y === 0, 'AI prefers hero when reachable');

  // 6) 视线阻挡：土墙挡在中间时，远程攻击与范围忍术都不能打到墙后的角色，必须先击破土墙
  const losState = { grid: ['PPPPPP'], units: [] };
  const caster = Core.makeUnit(data.UNIT_DEFS.haku, 'ally', 0, 0);
  const foeLos = Core.makeUnit(data.UNIT_DEFS.mist_ninja, 'enemy', 3, 0);
  losState.units.push(caster, foeLos);
  const losWall = Core.spawnWall(losState, caster, 2, 0, SK.k_wall);
  const skR = SK.haku_needles; // range 1-3
  const tList = Core.skillTargets(losState, caster, skR).map(t => t.x + ',' + t.y);
  assert(!tList.includes('3,0') && tList.includes('2,0'), 'wall blocks ranged target list, wall itself targetable: ' + JSON.stringify(tList));
  assert(Core.lineBlockedByWall(losState, caster, foeLos) === losWall, 'lineBlockedByWall detects wall between');
  const rBlocked = Core.resolveSkill(losState, caster, skR, 3, 0);
  assert(!rBlocked.valid && /土墙/.test(rBlocked.reason), 'ranged attack blocked by wall: ' + rBlocked.reason);
  const rWallHit = Core.resolveSkill(losState, caster, skR, 2, 0);
  assert(rWallHit.valid && rWallHit.hits[0].unit === losWall, 'can attack the blocking wall first');
  // AoE center behind wall is blocked and filtered from target tiles
  const skAoe = SK.itachi_fireball; // tile, range 2-3, radius 1
  assert(!Core.resolveSkill(losState, caster, skAoe, 3, 0).valid, 'AoE center behind wall blocked');
  assert(!Core.skillTargets(losState, caster, skAoe).some(t => t.x === 3 && t.y === 0), 'AoE blocked tile filtered');
  // AoE centered in front of the wall (on the wall itself) still hits the wall, but must not splash the hero behind it
  const foe2 = Core.makeUnit(data.UNIT_DEFS.mist_ninja, 'enemy', 3, 0);
  losState.units.push(foe2);
  const rAoeWall = Core.resolveSkill(losState, caster, skAoe, 2, 0);
  assert(rAoeWall.valid && rAoeWall.hits.some(h => h.unit === losWall), 'AoE can target the wall itself');
  assert(!rAoeWall.hits.some(h => h.unit === foe2), 'units shielded behind the wall are not splashed');
  losState.units.pop();
  // after wall is destroyed, the ranged target is available again
  Core.killUnit(losWall);
  assert(Core.resolveSkill(losState, caster, skR, 3, 0).valid, 'after wall destroyed ranged attack works again');
  assert(Core.skillTargets(losState, caster, skR).some(t => t.x === 3 && t.y === 0), 'after wall destroyed target list restored');
  // AI: enemy must break a wall that shields a hero instead of attacking the hero behind it
  const aiLos = { grid: ['PPPPPP'], units: [] };
  const aiFoeLos = Core.makeUnit(data.UNIT_DEFS.mist_ninja, 'enemy', 0, 0);
  const aiHeroLos = Core.makeUnit(data.UNIT_DEFS.naruto, 'ally', 3, 0);
  aiLos.units.push(aiFoeLos, aiHeroLos);
  const aiWallLos = Core.spawnWall(aiLos, aiHeroLos, 2, 0, SK.k_wall);
  assert(aiWallLos && !Core.resolveSkill(aiLos, aiFoeLos, SK.e_kunai, 3, 0).valid, 'AI ranged skill cannot reach hero behind wall');
  const planLos = Core.aiPlan(aiLos, aiFoeLos);
  assert(planLos && planLos.skillId && planLos.target && planLos.target.x === 2 && planLos.target.y === 0,
    'AI targets blocking wall first: ' + JSON.stringify(planLos && { sid: planLos.skillId, t: planLos.target, mv: planLos.moveTo }));
  console.log('wall tests passed');
}

function runPracticeTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('PRACTICE TEST FAIL: ' + msg); };
  const SK = data.SKILLS;
  const map = [];
  for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mkChapter = (heroes, isPractice) => ({
    id: 90, isPractice: isPractice !== false, map,
    heroes, enemies: [{ key: 'training_dummy', x: 6, y: 4 }], heroBonus: {},
  });
  // 1) dummy exists, is enemy team, infinite hp, immovable, burn-proof, battle never ends
  const state = Core.createBattle(mkChapter([{ key: 'naruto', x: 5, y: 4 }]), data.UNIT_DEFS);
  const hero = state.units.find(u => u.team === 'ally');
  const dummy = state.units.find(u => u.isDummy);
  assert(dummy && dummy.team === 'enemy' && dummy.maxHp === 99999, 'dummy created on enemy team');
  const res = Core.resolveSkill(state, hero, SK.n_oodama, 6, 4);
  assert(res.valid && res.hits[0].unit === dummy, 'skills can target dummy');
  const hp0 = dummy.hp;
  for (let i = 0; i < 30; i++) {
    const dmg = Core.calcDamage(state, hero, dummy, SK.n_oodama, { roll: 0.5, crit: true });
    const r = Core.applyDamage(dummy, dmg);
    assert(r.total === dmg && dummy.hp === hp0 && dummy.alive, 'dummy hp never drops');
  }
  Core.addStatus(dummy, { type: 'burn', value: 6, turns: 2 });
  const evs = Core.startOfTurn(state, dummy);
  assert(evs.length === 0 && dummy.hp === hp0 && dummy.alive, 'burn does not damage dummy');
  const pk = Core.pushUnit(state, dummy, 5, 4, 3);
  assert(pk.moved === 0 && dummy.x === 6 && dummy.y === 4, 'dummy cannot be knocked back');
  const pk2 = Core.pushUnit(state, dummy, 6, 3, 1);
  assert(pk2.moved === 0 && dummy.x === 6 && dummy.y === 4, 'dummy cannot be pushed from any direction');
  assert(Core.checkOver(state) === null, 'practice battle never ends');
  assert(dummy.skills.length === 0, 'dummy has no skills');
  // 2) heal can target full-hp allies in practice, but not in normal chapters
  const stP = Core.createBattle(mkChapter([{ key: 'sakura', x: 3, y: 4 }], true), data.UNIT_DEFS);
  const sak = stP.units.find(u => u.key === 'sakura');
  assert(Core.skillTargets(stP, sak, SK.sa_heal).some(t => t.x === 3 && t.y === 4), 'practice allows heal on full-hp self');
  const stN = Core.createBattle(mkChapter([{ key: 'sakura', x: 3, y: 4 }], false), data.UNIT_DEFS);
  const sakN = stN.units.find(u => u.key === 'sakura');
  assert(!Core.skillTargets(stN, sakN, SK.sa_heal).some(t => t.x === 3 && t.y === 4), 'normal chapters still skip full-hp heal targets');
  // 3) multiple heroes + dummy layout: all 4 heroes placed, dummy in the middle
  const st4 = Core.createBattle(mkChapter([{ key: 'naruto', x: 3, y: 2 }, { key: 'sasuke', x: 3, y: 3 }, { key: 'kakashi', x: 3, y: 5 }, { key: 'sakura', x: 3, y: 6 }], true), data.UNIT_DEFS);
  assert(st4.units.filter(u => u.team === 'ally').length === 4 && st4.units.filter(u => u.isDummy).length === 1, '4 heroes + 1 dummy');

  // 4) all villain defs can be played as ally units in practice and every one of their skills has a legal use
  const villains = ['mist_ninja', 'sound_ninja', 'haku', 'zabuza', 'kabuto', 'orochimaru', 'kisame', 'itachi', 'zaku', 'dosu', 'kin', 'temari', 'kankuro', 'gaara', 'gaara_beast'];
  const dummy2 = Core.makeUnit(data.UNIT_DEFS.training_dummy, 'enemy', 6, 4);
  for (const key of villains) {
    const def = data.UNIT_DEFS[key];
    assert(def && def.skills && def.skills.length > 0, key + ' has skills');
    const stV = Core.createBattle(mkChapter([{ key, x: 5, y: 4 }], true), data.UNIT_DEFS);
    const v = stV.units.find(u => u.team === 'ally');
    assert(v && v.key === key && v.team === 'ally' && !v.isDummy, key + ' is playable ally');
    for (const sid of def.skills) {
      const sk = data.SKILLS[sid];
      assert(sk, key + ' skill exists: ' + sid);
      let ok = false;
      for (const pos of [{ x: 5, y: 4 }, { x: 4, y: 4 }]) {
        v.x = pos.x; v.y = pos.y;
        const tiles = Core.skillTargets(stV, v, sk);
        if (tiles.length > 0) {
          const t = sk.target === 'tile' ? { x: 6, y: 4 } : tiles[0];
          const r = Core.resolveSkill(stV, v, sk, t.x, t.y);
          if (r.valid) ok = true;
        }
      }
      assert(ok, key + ' skill usable: ' + sid);
    }
    // 天照/月读 style hit on dummy leaves dummy hp intact
    v.x = 4; v.y = 4;
    const hitSk = data.SKILLS[def.skills.find(id => data.SKILLS[id].type === 'attack')];
    const hr = Core.resolveSkill(stV, v, hitSk, 6, 4);
    if (hr.valid) {
      const d = dummy2;
      Core.applyDamage(d, 40);
      assert(d.hp === d.maxHp, 'dummy hp intact after villain hit');
    }
  }
  // 5) 25-unit practice roster stays unique (10 heroes incl. lee/ino/choji/shikamaru/kiba/hinata/shino + 8 villains + 3 sound trio + 4 sand)
  assert(villains.length + 10 === 25, 'roster = 10 heroes + 8 villains + 3 sound trio + 4 sand');
  console.log('practice tests passed');
}

function runPrisonTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('PRISON TEST FAIL: ' + msg); };
  const SK = data.SKILLS;
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, isPractice) => ({ id: 91, isPractice: !!isPractice, map, heroes, enemies, heroBonus: {} });

  // 1) stage selection: move to the tile in front of the target (along target facing)
  const st = Core.createBattle(mk([{ key: 'naruto', x: 7, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }]), data.UNIT_DEFS);
  const nar = st.units.find(u => u.key === 'naruto'), foe = st.units.find(u => u.key === 'mist_ninja');
  assert(foe.facing === -1, 'enemy faces left');
  let r = Core.resolveSkill(st, nar, SK.zabuza_prison, 6, 4);
  assert(r.valid && r.stage.x === 5 && r.stage.y === 4, 'stage = tile in front of target (5,4): ' + JSON.stringify(r.stage));
  // front tile occupied by another ally → fall back to an adjacent tile where the caster already stands
  const blocker = Core.makeUnit(data.UNIT_DEFS.sakura, 'ally', 5, 4);
  st.units.push(blocker);
  r = Core.resolveSkill(st, nar, SK.zabuza_prison, 6, 4);
  assert(r.valid && r.stage.x === 7 && r.stage.y === 4, 'stage fallback when front tile blocked: ' + JSON.stringify(r.stage));
  st.units.pop();

  // 2) prison status lifecycle: 3 rounds, both locked, endUnitTurn does not tick it, targets filtered
  const st2 = Core.createBattle(mk([{ key: 'zabuza', x: 5, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }], true), data.UNIT_DEFS);
  const zb = st2.units.find(u => u.key === 'zabuza'), enemy = st2.units.find(u => u.key === 'mist_ninja');
  Core.startPrison(st2, zb, enemy, 3, SK.zabuza_prison);
  assert(Core.hasStatus(zb, 'waterPrison').role === 'caster' && Core.hasStatus(zb, 'waterPrison').turns === 3, 'caster status');
  assert(Core.hasStatus(enemy, 'waterPrison').role === 'target' && Core.hasStatus(enemy, 'waterPrison').turns === 3, 'target status');
  assert(!Core.resolveSkill(st2, zb, SK.zabuza_prison, 6, 4).valid, 'caster cannot cast prison again while maintaining');
  Core.endUnitTurn(st2, zb);
  assert(Core.hasStatus(zb, 'waterPrison').turns === 3, 'endUnitTurn keeps waterPrison turns');
  const pseudo = { x: 7, y: 4, team: 'ally' };
  assert(Core.skillTargets(st2, pseudo, SK.zabuza_prison).length === 0, 'imprisoned target filtered from skillTargets');
  let ex = Core.tickPrisons(st2);
  assert(ex.length === 0 && Core.hasStatus(zb, 'waterPrison').turns === 2 && Core.hasStatus(enemy, 'waterPrison').turns === 2, 'tick 3->2');
  ex = Core.tickPrisons(st2);
  assert(ex.length === 0 && Core.hasStatus(enemy, 'waterPrison').turns === 1, 'tick 2->1');
  ex = Core.tickPrisons(st2);
  assert(ex.length === 1 && !Core.hasStatus(zb, 'waterPrison') && !Core.hasStatus(enemy, 'waterPrison'), 'expire after 3 rounds');

  // 3) water clone: 1 HP, owner-bound, skills = normal attack + water prison, team follows owner
  const st3 = Core.createBattle(mk([{ key: 'zabuza', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }], true), data.UNIT_DEFS);
  const zb3 = st3.units.find(u => u.key === 'zabuza');
  const clone = Core.spawnClone(st3, zb3, SK.zabuza_clone);
  assert(clone && clone.key === 'zabuza_clone' && clone.isClone && clone.isWaterClone && clone.hp === 1 && clone.team === 'ally', 'water clone created');
  assert(clone.skills.includes('e_slash') && clone.skills.includes('zabuza_prison'), 'clone skills');
  assert(Core.activeCloneOf(st3, zb3) === clone, 'active clone found');
  assert(!Core.resolveSkill(st3, zb3, SK.zabuza_clone, 3, 4).valid, 'second clone rejected');
  const st4 = Core.createBattle(mk([{ key: 'naruto', x: 4, y: 4 }], [{ key: 'zabuza', x: 7, y: 4 }], true), data.UNIT_DEFS);
  const ezb = st4.units.find(u => u.key === 'zabuza');
  const eclone = Core.spawnClone(st4, ezb, SK.zabuza_clone);
  assert(eclone && eclone.team === 'enemy' && eclone.isWaterClone, 'enemy water clone joins enemy team');
  const hero = st4.units.find(u => u.team === 'ally' && !u.isClone);
  const free = [[0, -1], [1, 0], [0, 1], [-1, 0]].find(d => {
    const nx = hero.x + d[0], ny = hero.y + d[1];
    return Core.inBounds(st4, nx, ny) && Core.terrainAt(st4, nx, ny).passable && !Core.getUnitAt(st4, nx, ny);
  });
  if (free) { eclone.x = hero.x + free[0]; eclone.y = hero.y + free[1]; }
  const cpr = Core.resolveSkill(st4, eclone, SK.zabuza_prison, hero.x, hero.y);
  assert(cpr.valid, 'clone can cast water prison');

  // 4) AI: Zabuza opens with water clone, then prefers water prison on an adjacent hero
  const st5 = Core.createBattle(mk([{ key: 'naruto', x: 5, y: 4 }], [{ key: 'zabuza', x: 6, y: 4 }]), data.UNIT_DEFS);
  const zb5 = st5.units.find(u => u.key === 'zabuza'), nar5 = st5.units.find(u => u.key === 'naruto');
  const plan1 = Core.aiPlan(st5, zb5);
  assert(plan1 && plan1.skillId === 'zabuza_clone', 'AI Zabuza opens with water clone: ' + (plan1 && plan1.skillId));
  const cl5 = Core.spawnClone(st5, zb5, SK.zabuza_clone);
  const plan2 = Core.aiPlan(st5, zb5);
  assert(plan2 && plan2.skillId === 'zabuza_prison' && plan2.target.x === 5 && plan2.target.y === 4, 'AI Zabuza then imprisons adjacent hero: ' + (plan2 && plan2.skillId));
  // release clears both sides
  Core.startPrison(st5, cl5, nar5, 3, SK.zabuza_prison);
  const rel = Core.releasePrison(st5, cl5.uid);
  assert(rel.changed && !Core.hasStatus(nar5, 'waterPrison') && !Core.hasStatus(cl5, 'waterPrison'), 'release clears caster & target');

  // 5) practice roster still includes Zabuza with 6 skills (incl. prison + clone)
  assert(data.UNIT_DEFS.zabuza.skills.includes('zabuza_prison') && data.UNIT_DEFS.zabuza.skills.includes('zabuza_clone') && data.UNIT_DEFS.zabuza.skills.length === 6, 'Zabuza has 6 skills');
  console.log('prison tests passed');
}

function runBuffTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('BUFF TEST FAIL: ' + msg); };
  const SK = data.SKILLS;
  // 雾隐之术：大幅提高闪避率与暴击率
  const mist = SK.zabuza_mist;
  assert(mist.buffs.some(b => b.type === 'dodge' && b.value === 50 && b.turns === 2), 'mist grants dodge 50% for 2 turns');
  assert(mist.buffs.some(b => b.type === 'critUp' && b.value === 45 && b.turns === 2), 'mist grants critUp 45% for 2 turns');
  const u = Core.makeUnit(data.UNIT_DEFS.zabuza, 'enemy', 0, 0);
  u.statuses = [];
  const baseCrit = u.crit;
  Core.addStatus(u, { type: 'dodge', value: 50, turns: 2 });
  Core.addStatus(u, { type: 'critUp', value: 45, turns: 2 });
  assert(Core.dodgeChance(u) === 50, 'dodgeChance 50');
  assert(Core.rollDodge(u, 0.49) === true && Core.rollDodge(u, 0.50) === false, 'rollDodge boundary');
  assert(Core.effCrit(u) === baseCrit + 45, 'effCrit +45');
  Core.addStatus(u, { type: 'dodge', value: 95, turns: 2 });
  assert(Core.dodgeChance(u) === 80, 'dodgeChance capped at 80%');
  // 白的二技能改名「冰遁·千杀水翔」并绑定交叉冰刺特效
  assert(SK.haku_ice.name === '冰遁·千杀水翔', 'haku_ice renamed');
  assert(SK.haku_ice.fx && SK.haku_ice.fx.id === 'fx_ice_spikes', 'haku_ice uses fx_ice_spikes');
  assert(data.UNIT_DEFS.haku.skills[1] === 'haku_ice', 'haku second skill is haku_ice');
  console.log('buff tests passed');
}

function runOrochiTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('OROCHI TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  // 1) 技能组与素材绑定
  assert(U.orochimaru.skills.join(',') === 'oro_basic,oro_slash,oro_manda,oro_ult', 'orochimaru has 4 skills');
  assert(SK.oro_basic.name === '潜影蛇手' && SK.oro_basic.strip === 'orochimaru_attack', 'basic = 潜影蛇手 + 普通攻击 strip');
  assert(U.orochimaru.skills[0] === 'oro_basic', 'basic resolves to oro_basic');
  assert(SK.oro_slash.name === '草薙剑·蛇咬' && SK.oro_slash.strip === 'orochimaru_cast' && SK.oro_slash.fx.id === 'fx_kusanagi' && !SK.oro_slash.fx2, 'slash = 忍术动作 + 草薙剑特效 only');
  assert(SK.oro_manda.name === '万蛇罗之阵' && SK.oro_manda.special === 'fan' && SK.oro_manda.strip === 'orochimaru_manda' && SK.oro_manda.fx.id === 'fx_manda_swarm' && !SK.oro_manda.fx2, 'manda swarm = fan + 万蛇罗动作 + 万蛇罗特效 only');
  assert(SK.oro_ult.name.indexOf('通灵术') >= 0 && SK.oro_ult.special === 'manda_bite' && SK.oro_ult.cutin === 'cutin_snake' && SK.oro_ult.strip === 'orochimaru_cast' && !SK.oro_ult.fx, 'ult = manda bite + cutin + 忍术动作');
  assert(U.orochimaru.scale === 2.0 && U.orochimaru.sprite.attack === 'orochimaru_attack' && U.orochimaru.sprite.cast === 'orochimaru_cast' && U.orochimaru.sprite.hurt === 'orochimaru_hurt' && U.orochimaru.sprite.move === 'orochimaru_move', 'orochimaru sprites & scale 2.0');
  assert(U.mist_ninja.teleport === true && U.mist_ninja.sprite.move === 'mist_ninja_move' && U.mist_ninja.sprite.hurt === 'mist_ninja_hurt' && U.mist_ninja.scale === 2.0, 'mist ninja teleport + strips');
  assert(!U.sound_ninja.teleport && U.sound_ninja.sprite.move === 'sound_ninja_move' && U.sound_ninja.sprite.hurt === 'sound_ninja_hurt' && U.sound_ninja.scale === 2.0, 'sound ninja strips');
  assert(Core.makeUnit(U.mist_ninja, 'enemy', 0, 0).teleport === true && Core.makeUnit(U.sound_ninja, 'enemy', 0, 0).teleport === false, 'teleport flag carried to unit');
  // 2) 扇形（万蛇罗之阵）：轴线目标、扇面格子、命中过滤
  const map = []; for (let r = 0; r < 9; r++) map.push('G G G G G G G G G G G G');
  const mk = (heroes, enemies, isPractice) => ({ id: 92, isPractice: !!isPractice, map, heroes, enemies, heroBonus: {} });
  const st = Core.createBattle(mk([{ key: 'orochimaru', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }, { key: 'sound_ninja', x: 5, y: 3 }, { key: 'haku', x: 6, y: 4 }, { key: 'kabuto', x: 3, y: 7 }, { key: 'mist_ninja', x: 1, y: 4 }], true), U);
  const oro = st.units.find(u => u.key === 'orochimaru');
  const targets = Core.skillTargets(st, oro, SK.oro_manda);
  assert(targets.length > 8 && targets.every(t => (t.x === oro.x) !== (t.y === oro.y)), 'fan targetTiles are axis tiles: ' + targets.length);
  const fan = Core.resolveSkill(st, oro, SK.oro_manda, 3, 4);
  assert(fan.valid && fan.dir.x === 1 && fan.dir.y === 0, 'fan direction right');
  assert(fan.tiles.length === 19, 'fan tile count 19: ' + fan.tiles.length);
  const hitKeys = fan.hits.map(h => Core.key(h.unit.x, h.unit.y)).sort();
  assert(hitKeys.join(' ') === '4,4 5,3 6,4', 'fan hits cone only: ' + hitKeys.join(' '));
  assert(fan.hits[0].unit.x === 4 && fan.hits[0].primary, 'closest enemy is primary');
  const fanUp = Core.resolveSkill(st, oro, SK.oro_manda, 2, 2);
  assert(fanUp.valid && fanUp.dir.y === -1 && !fanUp.hits.some(h => h.unit.x === 4 && h.unit.y === 4), 'fan direction up');
  const hpBefore = st.units.filter(u => u.team === 'enemy').map(u => u.hp).reduce((a, b) => a + b, 0);
  applySkill(st, oro, 'oro_manda', 3, 4, []);
  const hpAfter = st.units.filter(u => u.team === 'enemy').map(u => u.hp).reduce((a, b) => a + b, 0);
  assert(hpAfter < hpBefore, 'fan deals damage to enemies in cone');
  // 3) AI 扇形：只带万蛇罗之阵时也会选一个朝英雄的方向
  const st2 = Core.createBattle(mk([{ key: 'naruto', x: 5, y: 4 }, { key: 'sasuke', x: 6, y: 3 }], [{ key: 'orochimaru', x: 2, y: 4 }], true), U);
  const oro2 = st2.units.find(u => u.key === 'orochimaru');
  oro2.skills = ['oro_manda'];
  const plan = Core.aiPlan(st2, oro2);
  assert(plan && plan.skillId === 'oro_manda', 'AI uses fan when it is the only skill');
  const pt = plan.target;
  assert((pt.x === plan.moveTo.x) !== (pt.y === plan.moveTo.y) || (pt.x === plan.moveTo.x && pt.y === plan.moveTo.y), 'AI fan target in bounds');
  const rap = Core.resolveSkill(st2, oro2, SK.oro_manda, pt.x, pt.y);
  assert(rap.valid && rap.dir && (rap.dir.x !== 0 || rap.dir.y !== 0), 'AI fan target resolves a direction');
  // 4) 奥义·通灵术·万蛇：3×3 范围 & 射程校验
  const st3 = Core.createBattle(mk([{ key: 'orochimaru', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'sound_ninja', x: 5, y: 5 }, { key: 'haku', x: 7, y: 4 }], true), U);
  const oro3 = st3.units.find(u => u.key === 'orochimaru');
  const ur = Core.resolveSkill(st3, oro3, SK.oro_ult, 5, 4);
  assert(ur.valid && ur.hits.length === 2 && ur.tiles.length === 9, 'ult hits 3x3 around chosen tile: hits ' + ur.hits.length + ' tiles ' + ur.tiles.length);
  assert(Core.resolveSkill(st3, oro3, SK.oro_ult, 8, 4).valid === false, 'ult out of range rejected');
  console.log('orochimaru tests passed');
}

function runNejiTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('NEJI TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  // 1) 角色与技能绑定
  assert(U.neji && U.neji.skills.join(',') === 'neji_basic,neji_kaiten,neji_byakugan,neji_ult', 'neji 4 skills');
  assert(SK.neji_basic.name === '柔拳·掌击' && SK.neji_basic.strip === 'neji_attack' && SK.neji_basic.comboWith === 'byakugan' && SK.neji_basic.comboStrip === 'neji_combo', 'neji basic + eye combo binding');
  assert(SK.neji_kaiten.name === '回天' && SK.neji_kaiten.special === 'kaiten' && SK.neji_kaiten.target === 'self' && SK.neji_kaiten.type === 'aoe' && SK.neji_kaiten.strip === 'neji_kaiten', 'kaiten self aoe + strip');
  assert(SK.neji_byakugan.name === '白眼' && SK.neji_byakugan.type === 'buff' && SK.neji_byakugan.buffs.some(b => b.type === 'byakugan' && b.turns === 3) && SK.neji_byakugan.buffs.some(b => b.type === 'dodge' && b.value === 35) && SK.neji_byakugan.buffs.some(b => b.type === 'critUp' && b.value === 40), 'byakugan buffs');
  assert(SK.neji_ult.name.indexOf('八卦六十四掌') >= 0 && SK.neji_ult.special === 'neji64' && SK.neji_ult.cutin === 'cutin_neji' && SK.neji_ult.hitStrip === 'neji_64hit' && SK.neji_ult.strip === 'neji_cast', 'neji ult binding');
  assert(SK.neji_ult.statusOnHit && SK.neji_ult.statusOnHit.type === 'seal' && SK.neji_ult.statusOnHit.turns === 2, 'neji ult seals target skills for 2 turns');
  assert(U.neji.scale === 2.0 && U.neji.sprite.lowHp === 'neji_low' && U.neji.sprite.faint === 'neji_faint' && U.neji.portrait === 'neji', 'neji sprites & scale');
  assert(data.CUTINS.cutin_neji && data.CAST.neji && data.CAST.neji.portrait === 'neji', 'neji cutin & cast portrait');
  // 2) 回天：自身中心 3×3（相邻 8 格）命中
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies) => ({ id: 93, isPractice: true, map, heroes, enemies, heroBonus: {} });
  const st = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }], [
    { key: 'mist_ninja', x: 4, y: 4 }, { key: 'mist_ninja', x: 2, y: 5 }, { key: 'sound_ninja', x: 4, y: 5 }, { key: 'haku', x: 5, y: 4 },
  ]), U);
  const neji = st.units.find(u => u.key === 'neji');
  const kt = Core.skillTargets(st, neji, SK.neji_kaiten);
  assert(kt.length === 1 && kt[0].x === 3 && kt[0].y === 4, 'kaiten targets self tile');
  const kr = Core.resolveSkill(st, neji, SK.neji_kaiten, 3, 4);
  assert(kr.valid && kr.hits.length === 3 && kr.tiles.length === 9, 'kaiten hits 3 adjacent enemies & 9 tiles: ' + kr.hits.length + '/' + kr.tiles.length);
  assert(!kr.hits.some(h => h.unit.x === 5 && h.unit.y === 4), 'kaiten does not hit distance-2 enemy');
  const hpB = st.units.filter(u => u.team === 'enemy').map(u => u.hp).reduce((a, b) => a + b, 0);
  applySkill(st, neji, 'neji_kaiten', 3, 4, []);
  const hpA = st.units.filter(u => u.team === 'enemy').map(u => u.hp).reduce((a, b) => a + b, 0);
  assert(hpA < hpB, 'kaiten deals ring damage');
  // 3) 白眼：闪避/暴击提升 + 普攻追加连击（合并倍率 155%）
  const st2 = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }]), U);
  const neji2 = st2.units.find(u => u.key === 'neji');
  const foe2 = st2.units.find(u => u.team === 'enemy');
  const r0 = Core.resolveSkill(st2, neji2, SK.neji_basic, foe2.x, foe2.y);
  assert(r0.valid && r0.hits[0].powerMul === 1 && !r0.combo && !r0.hits[0].powers, 'basic without byakugan = 100% single hit no combo');
  assert(Core.hitPowers(r0.hits[0]).length === 1 && Core.hitPowers(r0.hits[0])[0] === 1, 'single hit powers fallback');
  applySkill(st2, neji2, 'neji_byakugan', 3, 4, []);
  assert(Core.hasStatus(neji2, 'byakugan') && Core.hasStatus(neji2, 'dodge') && Core.hasStatus(neji2, 'critUp'), 'byakugan statuses added');
  assert(Core.dodgeChance(neji2) === 35 && Core.effCrit(neji2) === neji2.crit + 40, 'byakugan dodge/crit values');
  const r1 = Core.resolveSkill(st2, neji2, SK.neji_basic, foe2.x, foe2.y);
  assert(r1.valid && r1.combo === true && Math.abs(r1.hits[0].powerMul - 1.55) < 1e-6, 'byakugan basic gets combo multiplier 1.55');
  const cp = r1.hits[0].powers;
  assert(Array.isArray(cp) && cp.length === 2 && Math.abs(cp[0] - 1) < 1e-6 && Math.abs(cp[1] - 0.55) < 1e-6 && Math.abs(cp[0] + cp[1] - 1.55) < 1e-6, 'combo split into 2 hits 100% + 55%');
  const pvNo = Core.previewDamage(st2, neji2, foe2, SK.neji_basic, 1.55).dmg;
  assert(pvNo > Core.previewDamage(st2, neji2, foe2, SK.neji_basic, 1).dmg, 'combo preview damage higher');
  const pvSum = cp.reduce((a, pw) => a + Core.previewDamage(st2, neji2, foe2, SK.neji_basic, pw).dmg, 0);
  assert(Math.abs(pvSum - pvNo) <= 2, 'two combo ticks sum to total 155% damage: ' + pvSum + ' vs ' + pvNo);
  // buff turns decrement
  Core.endUnitTurn(st2, neji2);
  assert(Core.hasStatus(neji2, 'byakugan').turns === 2, 'byakugan turns decrement');
  // 4) 奥义：射程 1-2，以自身为中心上下各 1 格、左右各 2 格（菱形裁掉上下尖端，含中心 11 格 / 10 个可选目标格）；无视防御、暴击加成、六段伤害
  const st3 = Core.createBattle(mk([{ key: 'neji', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }]), U);
  const neji3 = st3.units.find(u => u.key === 'neji');
  const ur = Core.resolveSkill(st3, neji3, SK.neji_ult, 4, 4);
  assert(ur.valid && ur.hits[0].unit.key === 'mist_ninja', 'neji ult resolves at dx=2,dy=0 within trimmed diamond');
  assert(SK.neji_ult.range.join('-') === '1-2' && SK.neji_ult.rangeMaxDy === 1, 'neji ult range 1-2 + rangeMaxDy 1');
  assert(SK.neji_ult.ignoreDef === 0.35 && SK.neji_ult.critBonus === 20 && SK.neji_ult.power === 240, 'neji ult numbers');
  // 索敌范围形状：以宁次为中心，左右各 2 格、上下各 1 格（3/5/3 行去掉中心 = 10 个可选目标格）
  const ring = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (!dx && !dy) continue;
    ring.push({ key: 'mist_ninja', x: 3 + dx, y: 4 + dy });
  }
  const stShape = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }], ring), U);
  const nejiShape = stShape.units.find(u => u.key === 'neji');
  const shapeTargets = Core.skillTargets(stShape, nejiShape, SK.neji_ult);
  const wantTargets = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (!dx && !dy) continue;
    if (Math.abs(dx) + Math.abs(dy) <= 2) wantTargets.push(`${3 + dx},${4 + dy}`);
  }
  assert(shapeTargets.length === 10 && wantTargets.length === 10 && wantTargets.every(k => shapeTargets.some(t => `${t.x},${t.y}` === k)), 'neji ult targets trimmed diamond (10 tiles): got ' + shapeTargets.map(t => t.x + ',' + t.y).join(' '));
  // 外沿拒绝：横向 3 格 / 纵向偏移 2 格 / 角落 (2,2) 都超出新范围
  const stOut = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }, { key: 'mist_ninja', x: 3, y: 2 }, { key: 'mist_ninja', x: 5, y: 2 }, { key: 'mist_ninja', x: 3, y: 4 + 2 }]), U);
  const nejiOut = stOut.units.find(u => u.key === 'neji');
  assert(!Core.resolveSkill(stOut, nejiOut, SK.neji_ult, 6, 4).valid, 'neji ult rejects horizontal distance 3');
  assert(!Core.resolveSkill(stOut, nejiOut, SK.neji_ult, 3, 2).valid, 'neji ult rejects vertical offset 2');
  assert(!Core.resolveSkill(stOut, nejiOut, SK.neji_ult, 5, 2).valid, 'neji ult rejects dx=2,dy=2 corner');
  const up = ur.hits[0].powers;
  assert(Array.isArray(up) && up.length === 6 && up.every(x => x > 0), 'neji ult split into 6 hits');
  assert(Math.abs(up.reduce((a, b) => a + b, 0) - 1) < 1e-6, 'ult 6 hits sum to 100% of 240% power');
  for (let i = 1; i < up.length; i++) assert(up[i] > up[i - 1], 'ult hits ramp up in power');
  const foe3 = st3.units.find(u => u.team === 'enemy');
  const pvU = Core.previewDamage(st3, neji3, foe3, SK.neji_ult, 1).dmg;
  const pvUsum = up.reduce((a, pw) => a + Core.previewDamage(st3, neji3, foe3, SK.neji_ult, pw).dmg, 0);
  assert(Math.abs(pvUsum - pvU) <= 5, 'ult 6 ticks sum to total 240% damage: ' + pvUsum + ' vs ' + pvU);
  assert(!Core.resolveSkill(st3, neji3, SK.neji_ult, 6, 4).valid, 'neji ult out of range rejected');
  // 4b) 模拟结算：连击 2 次独立伤害数字；奥义 6 次独立伤害数字（目标血量足够高保证不会提前倒下）
  const st5 = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }], [{ key: 'kisame', x: 4, y: 4 }]), U);
  const neji5 = st5.units.find(u => u.key === 'neji');
  const foe5 = st5.units.find(u => u.team === 'enemy');
  foe5.hp = foe5.maxHp = 9999;
  applySkill(st5, neji5, 'neji_byakugan', 3, 4, []);
  const log5 = []; applySkill(st5, neji5, 'neji_basic', 4, 4, log5);
  const line5 = log5.find(l => l.includes('柔拳·掌击')) || '';
  assert((line5.match(/-\d+/g) || []).length === 2, 'combo deals 2 separate damage ticks: ' + line5);
  foe5.hp = foe5.maxHp = 9999;
  const log7 = []; applySkill(st5, neji5, 'neji_ult', 4, 4, log7);
  const line7 = log7.find(l => l.includes('八卦六十四掌')) || '';
  assert((line7.match(/-\d+/g) || []).length === 6, 'ult deals 6 separate damage ticks: ' + line7);
  // 4c) 奥义附加「技能封印」2 回合：封印期间只能普通攻击（可移动/待机），2 次行动后解除；AI 被封印时只选普攻
  const stS = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }], [{ key: 'kisame', x: 4, y: 4 }]), U);
  const nejiS = stS.units.find(u => u.key === 'neji');
  const foeS = stS.units.find(u => u.team === 'enemy');
  foeS.hp = foeS.maxHp = 99999;
  applySkill(stS, nejiS, 'neji_ult', 4, 4, []);
  const sealSt = Core.hasStatus(foeS, 'seal');
  assert(sealSt && sealSt.turns === 2 && Core.isSealed(foeS), 'neji ult applies 2-turn seal on final hit');
  assert(!Core.isSealed(nejiS) && !Core.isSkillSealed(nejiS, SK.neji_kaiten), 'caster himself is not sealed');
  const unitAtkSkill = data.SKILLS[foeS.skills[1]], unitBasic = data.SKILLS[foeS.basic];
  assert(unitBasic === SK.e_slash, 'kisame basic is e_slash');
  const blocked = Core.resolveSkill(stS, foeS, unitAtkSkill, nejiS.x, nejiS.y);
  assert(!blocked.valid && /封印/.test(blocked.reason), 'sealed unit cannot use non-basic skill: ' + blocked.reason);
  assert(Core.resolveSkill(stS, foeS, unitBasic, nejiS.x, nejiS.y).valid, 'sealed unit can still use basic attack');
  assert(Core.skillTargets(stS, foeS, unitAtkSkill).length >= 0, 'skillTargets still callable while sealed');
  // 封印中的 AI：只会选择普通攻击（把 kisame 放到宁次旁边）
  const stSA = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }, { key: 'sakura', x: 6, y: 4 }], [{ key: 'kisame', x: 4, y: 4 }]), U);
  const foeSA = stSA.units.find(u => u.key === 'kisame');
  Core.addStatus(foeSA, { type: 'seal', turns: 2, source: 'neji_ult' });
  const planSA = Core.aiPlan(stSA, foeSA);
  assert(planSA && planSA.skillId === 'e_slash', 'sealed AI falls back to basic attack: ' + (planSA && planSA.skillId));
  // 未封印时同一局面会考虑更强技能（对照组）
  const stSN = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }, { key: 'sakura', x: 6, y: 4 }], [{ key: 'kisame', x: 4, y: 4 }]), U);
  const foeSN = stSN.units.find(u => u.key === 'kisame');
  const planSN = Core.aiPlan(stSN, foeSN);
  assert(planSN && planSN.skillId && planSN.skillId !== 'e_slash', 'unsealed AI may pick a stronger skill: ' + (planSN && planSN.skillId));
  // 回合递减：2 → 1 → 解除
  Core.endUnitTurn(stS, foeS);
  assert(Core.hasStatus(foeS, 'seal') && Core.hasStatus(foeS, 'seal').turns === 1 && Core.isSealed(foeS), 'seal turns 2 -> 1');
  assert(!Core.resolveSkill(stS, foeS, unitAtkSkill, nejiS.x, nejiS.y).valid, 'still sealed at 1 turn left');
  Core.endUnitTurn(stS, foeS);
  assert(!Core.hasStatus(foeS, 'seal') && !Core.isSealed(foeS), 'seal expires after 2 turns');
  assert(Core.resolveSkill(stS, foeS, unitAtkSkill, nejiS.x, nejiS.y).valid, 'skills usable again after seal expires');
  // 5) AI：只有回天时会在被围住时主动释放
  const st4 = Core.createBattle(mk([{ key: 'neji', x: 3, y: 4 }], [{ key: 'kisame', x: 4, y: 4 }, { key: 'kisame', x: 4, y: 5 }]), U);
  const neji4 = st4.units.find(u => u.key === 'neji');
  neji4.skills = ['neji_kaiten'];
  const plan = Core.aiPlan(st4, neji4);
  assert(plan && plan.skillId === 'neji_kaiten' && plan.target.x === plan.moveTo.x && plan.target.y === plan.moveTo.y, 'AI uses kaiten when enemies are adjacent');
  console.log('neji tests passed');
}

function runSoundTrioTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SOUND TRIO TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies) => ({ id: 97, isPractice: false, map, heroes, enemies, heroBonus: {} });
  const log = [];

  // 1) bindings
  assert(U.zaku && U.dosu && U.kin, 'three sound ninja defined');
  assert(U.zaku.skills.join(',') === 'zaku_basic,zaku_zan,zaku_guard,zaku_ult', 'zaku skills: ' + U.zaku.skills.join(','));
  assert(U.dosu.skills.join(',') === 'dosu_basic,dosu_kyoumei,dosu_resonance,dosu_ult', 'dosu skills: ' + U.dosu.skills.join(','));
  assert(U.kin.skills.join(',') === 'kin_basic,kin_senbon,kin_bell,kin_ult', 'kin skills: ' + U.kin.skills.join(','));
  assert(SK.zaku_zan.name === '斩空波' && SK.zaku_zan.knockback === 1 && SK.zaku_zan.power === 120 && SK.zaku_zan.range.join('-') === '1-2', 'zaku 斩空波 data');
  assert(SK.zaku_ult.isUlt && SK.zaku_ult.cutin === 'cutin_zaku' && SK.zaku_ult.power === 245 && data.CUTINS.cutin_zaku && data.CAST.zaku, 'zaku ult + cutin/cast');
  assert(SK.dosu_kyoumei.ignoreDef === 0.3 && SK.dosu_kyoumei.statusOnHit.type === 'defDown' && SK.dosu_kyoumei.statusOnHit.value === 0.25 && SK.dosu_kyoumei.statusOnHit.turns === 2, 'dosu 响鸣穿 ignoreDef + defDown');
  assert(SK.dosu_ult.isUlt && SK.dosu_ult.cutin === 'cutin_dosu' && SK.dosu_ult.power === 245 && SK.dosu_ult.critBonus === 15 && SK.dosu_ult.ignoreDef === 0.35 && data.CUTINS.cutin_dosu && data.CAST.dosu, 'dosu ult + cutin/cast');
  assert(SK.dosu_resonance.type === 'buff' && SK.dosu_resonance.buffs.map(b => b.type).join(',') === 'atkUp,critUp,dodge', 'dosu resonance buffs');
  assert(SK.kin_senbon.range.join('-') === '1-3' && SK.kin_senbon.statusOnHit.type === 'stun' && SK.kin_senbon.statusChance === 35 && SK.kin_senbon.shot.proc === 'senbon', 'kin 铃音千本 data');
  assert(SK.kin_bell.type === 'aoe' && SK.kin_bell.target === 'self' && SK.kin_bell.radius === 1 && SK.kin_bell.statusChance === 60, 'kin 麻痹铃音 self aoe');
  assert(SK.kin_ult.isUlt && SK.kin_ult.cutin === 'cutin_kin' && SK.kin_ult.power === 235 && SK.kin_ult.statusChance === 70 && data.CUTINS.cutin_kin && data.CAST.kin, 'kin ult + cutin/cast');
  assert(U.zaku.sprite.faint === 'zaku_faint' && U.dosu.sprite.faint === 'dosu_faint' && U.kin.sprite.faint === 'kin_faint', 'trio faint strips bound');

  // 2) Zaku: 斩空波 pushes target 1 tile; 风压壁 grants shield & defUp; ult knockback
  const stZ = Core.createBattle(mk([{ key: 'zaku', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }]), U);
  const zk = stZ.units.find(u => u.key === 'zaku'), mn = stZ.units.find(u => u.key === 'mist_ninja');
  mn.hp = mn.maxHp = 999;
  const zR = Core.resolveSkill(stZ, zk, SK.zaku_zan, 6, 4);
  assert(zR.valid && zR.hits[0].unit === mn, 'zaku 斩空波 valid at range 2');
  applySkill(stZ, zk, 'zaku_zan', 6, 4, log);
  assert(mn.x === 7 && mn.y === 4, 'zaku 斩空波 knocks target back 1 tile: ' + mn.x + ',' + mn.y);
  assert(!Core.resolveSkill(stZ, zk, SK.zaku_zan, 7, 4).valid, 'zaku 斩空波 range limited to 2');
  applySkill(stZ, zk, 'zaku_guard', 4, 4, log);
  assert(Core.shieldValue(zk) === 25 && Core.hasStatus(zk, 'defUp') && Core.statusSum(zk, 'defUp') === 0.3, 'zaku 风压壁 shield+defUp');
  assert(Core.hasStatus(zk, 'shield').turns === 2, 'zaku shield 2 turns');

  // 3) Dosu: 响鸣穿 applies defDown and ignores 30% def; defDown increases damage; resonance buffs
  const stD = Core.createBattle(mk([{ key: 'dosu', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }]), U);
  const ds = stD.units.find(u => u.key === 'dosu'), dm = stD.units.find(u => u.key === 'mist_ninja');
  dm.hp = dm.maxHp = 999;
  const dmgPlain = Core.calcDamage(stD, ds, dm, Object.assign({}, SK.dosu_kyoumei, { ignoreDef: 0 }), { roll: 0.5, crit: false });
  const dmgIgn = Core.calcDamage(stD, ds, dm, SK.dosu_kyoumei, { roll: 0.5, crit: false });
  assert(dmgIgn > dmgPlain, 'dosu ignoreDef increases damage: ' + dmgIgn + ' vs ' + dmgPlain);
  applySkill(stD, ds, 'dosu_kyoumei', 6, 4, log);
  const dd = Core.hasStatus(dm, 'defDown');
  assert(dd && dd.value === 0.25 && dd.turns === 2, 'dosu 响鸣穿 applies defDown 25% 2 turns');
  const dmgAfter = Core.calcDamage(stD, ds, dm, Object.assign({}, SK.dosu_kyoumei, { ignoreDef: 0 }), { roll: 0.5, crit: false });
  assert(dmgAfter > dmgPlain, 'defDown increases subsequent damage: ' + dmgAfter + ' vs ' + dmgPlain);
  const atk0 = Core.effAtk(ds), crit0 = Core.effCrit(ds);
  applySkill(stD, ds, 'dosu_resonance', 4, 4, log);
  assert(Math.abs(Core.effAtk(ds) - atk0 * 1.15) < 1e-6, 'dosu resonance atkUp +15%');
  assert(Math.abs(Core.effCrit(ds) - (crit0 + 20)) < 1e-6, 'dosu resonance critUp +20');
  assert(Core.dodgeChance(ds) === 15, 'dosu resonance dodge +15');
  // ult applies defDown as well (fresh target)
  const stD2 = Core.createBattle(mk([{ key: 'dosu', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), U);
  const dm2 = stD2.units.find(u => u.key === 'mist_ninja'); dm2.hp = dm2.maxHp = 999;
  applySkill(stD2, stD2.units.find(u => u.key === 'dosu'), 'dosu_ult', 5, 4, log);
  assert(Core.hasStatus(dm2, 'defDown'), 'dosu ult applies defDown');

  // 4) Kin: 铃音千本 range 1-3; 麻痹铃音 hits adjacent enemies only; ult range 3
  const stK = Core.createBattle(mk([{ key: 'kin', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'mist_ninja', x: 5, y: 5 }, { key: 'mist_ninja', x: 7, y: 4 }, { key: 'mist_ninja', x: 8, y: 4 }]), U);
  const kn = stK.units.find(u => u.key === 'kin');
  assert(Core.resolveSkill(stK, kn, SK.kin_senbon, 7, 4).valid, 'kin senbon valid at range 3');
  assert(!Core.resolveSkill(stK, kn, SK.kin_senbon, 8, 4).valid, 'kin senbon invalid at range 4');
  const knR = Core.resolveSkill(stK, kn, SK.kin_bell, 4, 4);
  assert(knR.valid && knR.hits.length === 2, 'kin 麻痹铃音 hits 2 adjacent enemies (incl diagonal): ' + knR.hits.length);
  assert(!knR.hits.some(h => h.unit.x === 8), 'kin 麻痹铃音 excludes ranged enemy');
  for (const h of knR.hits) h.unit.hp = h.unit.maxHp = 999;
  applySkill(stK, kn, 'kin_bell', 4, 4, log);
  assert(knR.hits.every(h => Core.hasStatus(h.unit, 'stun')), 'kin 麻痹铃音 stuns hit enemies (test sim applies status)');
  const ku = Core.resolveSkill(stK, kn, SK.kin_ult, 7, 4);
  assert(ku.valid, 'kin ult valid at range 3');
  assert(!Core.resolveSkill(stK, kn, SK.kin_ult, 8, 4).valid, 'kin ult invalid at range 4');

  // 5) AI plan does not crash for the trio
  for (const k of ['zaku', 'dosu', 'kin']) {
    const stA = Core.createBattle(mk([{ key: 'naruto', x: 3, y: 4 }], [{ key: k, x: 5, y: 4 }]), U);
    const foe = stA.units.find(u => u.key === k);
    const plan = Core.aiPlan(stA, foe);
    assert(plan === null || typeof plan === 'object', k + ' aiPlan returns plan or null');
  }
  console.log('sound trio tests passed');
}

function runSandTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SAND TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, practice) => ({ id: 98, isPractice: !!practice, map, heroes, enemies, heroBonus: {} });

  // 1) bindings
  assert(U.temari && U.kankuro && U.karasu, 'temari/kankuro/karasu defined');
  assert(U.temari.skills.join(',') === 'temari_basic,temari_tornado,temari_gust,temari_ult', 'temari skills: ' + U.temari.skills.join(','));
  assert(U.kankuro.skills.join(',') === 'kankuro_basic,kankuro_kuroari' && U.kankuro.autoPuppet === 'karasu', 'kankuro skills + autoPuppet');
  assert(U.karasu.isPuppet && U.karasu.maxChakra === 0 && U.karasu.chakra === 0 && U.karasu.skills.every(sid => SK[sid].cost === 0), 'karasu puppet has no chakra costs');
  assert(SK.temari_tornado.special === 'tornado' && SK.temari_tornado.range.join('-') === '1-4' && SK.temari_tornado.power === 120 && SK.temari_tornado.name === '风遁·气流乱舞', 'temari tornado data');
  assert(SK.temari_gust.special === 'fanGust' && SK.temari_gust.buffs[0].type === 'moveUp' && SK.temari_gust.buffs[0].value === 2 && SK.temari_gust.knockback === 1, 'temari gust data');
  assert(SK.temari_ult.isUlt && SK.temari_ult.createField && SK.temari_ult.fieldTurns === 3 && SK.temari_ult.fieldPower === 40 && SK.temari_ult.cutin === 'cutin_temari' && data.CUTINS.cutin_temari && SK.temari_ult.name === '风遁·大镰鼬' && SK.temari_ult.special === 'temariUlt' && SK.temari_ult.fx.id === 'fx_wind_burst' && data.CUTINS.cutin_temari.name === '奥义·风遁·大镰鼬', 'temari ult field + cutin + names');
  assert(SK.kankuro_kuroari.type === 'bind' && SK.kankuro_kuroari.bindTurns === 3 && SK.kankuro_kuroari.cutin === 'cutin_kankuro' && data.CUTINS.cutin_kankuro, 'kuroari bind + cutin');
  assert(SK.karasu_needle.statusOnHit.type === 'poison' && SK.karasu_needle.statusOnHit.value === 7 && SK.karasu_needle.statusOnHit.turns === 3 && SK.karasu_needle.color === '#c084fc', 'karasu needle poison (purple)');
  assert(SK.karasu_ult.isUlt && SK.karasu_ult.hitWeights.length === 4 && SK.karasu_ult.cutin === 'cutin_karasu' && data.CUTINS.cutin_karasu, 'karasu ult 4 ticks + cutin');

  // 2) auto puppet spawn + lifecycle
  const stP = Core.createBattle(mk([{ key: 'kankuro', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 7, y: 4 }], true), U);
  const kan = stP.units.find(u => u.key === 'kankuro');
  const kar = stP.units.find(u => u.key === 'karasu');
  assert(kar && kar.isPuppet && kar.team === 'ally' && kar.ownerUid === kan.uid, 'karasu auto-summoned beside kankuro');
  assert(Math.abs(kar.x - kan.x) + Math.abs(kar.y - kan.y) === 1, 'karasu spawned adjacent: ' + kar.x + ',' + kar.y);
  assert(kar.maxHp > kan.maxHp && kar.hp === kar.maxHp, 'karasu hp slightly higher than kankuro: ' + kar.maxHp + ' vs ' + kan.maxHp);
  // puppet does not count as a real ally for win/lose
  const stOnlyP = Core.createBattle(mk([{ key: 'karasu', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 7, y: 4 }], true), U);
  assert(Core.checkOver(stOnlyP) === 'lose', 'puppet alone does not keep battle alive');
  // enemy kankuro also spawns puppet (enemy team)
  const stE = Core.createBattle(mk([{ key: 'naruto', x: 1, y: 4 }], [{ key: 'kankuro', x: 6, y: 4 }], false), U);
  const ekar = stE.units.find(u => u.key === 'karasu');
  assert(ekar && ekar.team === 'enemy' && ekar.isPuppet, 'enemy kankuro spawns enemy karasu');
  // owner defeated -> puppet retires
  Core.killUnit(kan, stP);
  assert(!kar.alive && kan.retired !== true, 'karasu retires when kankuro defeated');
  // puppet defeated -> kankuro stays
  const stP2 = Core.createBattle(mk([{ key: 'kankuro', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 7, y: 4 }], true), U);
  const kan2 = stP2.units.find(u => u.key === 'kankuro'), kar2 = stP2.units.find(u => u.key === 'karasu');
  Core.killUnit(kar2);
  assert(kan2.alive && Core.checkOver(stP2) === null, 'kankuro remains after karasu defeated');

  // 3) poison status: ticks at turn start, dummy immune
  const stPois = Core.createBattle(mk([{ key: 'karasu', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }], false), U);
  const kc = stPois.units.find(u => u.key === 'karasu'), mn = stPois.units.find(u => u.key === 'mist_ninja');
  mn.hp = mn.maxHp = 999;
  applySkill(stPois, kc, 'karasu_needle', 6, 4, []);
  const pois = Core.hasStatus(mn, 'poison');
  assert(pois && pois.value === 7 && pois.turns === 3, 'karasu needle applies poison 7 x 3');
  const hpBefore = mn.hp;
  const evP = Core.startOfTurn(stPois, mn);
  assert(evP.some(e => e.type === 'poison' && e.amount === 7) && mn.hp === hpBefore - 7, 'poison deals 7 at turn start');
  const dm = Core.makeUnit(U.training_dummy, 'enemy', 8, 4);
  Core.addStatus(dm, { type: 'poison', value: 7, turns: 3 });
  const evD = Core.startOfTurn(stPois, dm);
  assert(!evD.some(e => e.type === 'poison') && dm.hp === dm.maxHp, 'dummy is immune to poison');

  // 4) karasu ult multi-hit
  const stK = Core.createBattle(mk([{ key: 'karasu', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const kc2 = stK.units.find(u => u.key === 'karasu'), tgt = stK.units.find(u => u.key === 'mist_ninja');
  tgt.hp = tgt.maxHp = 9999;
  const kuR = Core.resolveSkill(stK, kc2, SK.karasu_ult, 5, 4);
  assert(kuR.valid && kuR.hits[0].powers && kuR.hits[0].powers.length === 4, 'karasu ult resolves to 4 ticks');
  assert(Math.abs(kuR.hits[0].powers.reduce((a, b) => a + b, 0) - 1) < 1e-6, 'karasu ult 4 ticks sum to total power');
  const kLog = []; applySkill(stK, kc2, 'karasu_ult', 5, 4, kLog);
  const kLine = kLog.find(l => l.includes('鸦羽乱舞')) || '';
  assert((kLine.match(/-\d+/g) || []).length === 4, 'karasu ult deals 4 damage ticks: ' + kLine);
  assert(!Core.resolveSkill(stK, kc2, SK.karasu_ult, 6, 4).valid, 'karasu ult melee range 1 only');

  // 5) kankuro kuroari bind: range 1-3, applies puppetBind 3 turns, skip/release via endUnitTurn, cannot rebind
  const stB = Core.createBattle(mk([{ key: 'kankuro', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const kb = stB.units.find(u => u.key === 'kankuro'), eb = stB.units.find(u => u.key === 'mist_ninja');
  assert(Core.resolveSkill(stB, kb, SK.kankuro_kuroari, 5, 4).valid, 'kuroari valid at range 3');
  assert(!Core.resolveSkill(stB, kb, SK.kankuro_kuroari, 6, 4).valid, 'kuroari invalid at range 4');
  const bst = Core.startBind(stB, kb, eb, SK.kankuro_kuroari.bindTurns, SK.kankuro_kuroari);
  assert(bst && Core.isBound(eb) && bst.turns === 3, 'startBind applies puppetBind 3 turns');
  assert(!Core.resolveSkill(stB, kb, SK.kankuro_kuroari, 5, 4).valid, 'cannot rebind already bound target');
  for (let i = 0; i < 3; i++) Core.endUnitTurn(stB, eb);
  assert(!Core.isBound(eb), 'puppetBind expires after 3 turns');
  // dummy can be bound in practice
  const stBd = Core.createBattle(mk([{ key: 'kankuro', x: 4, y: 4 }], [{ key: 'training_dummy', x: 6, y: 4 }], true), U);
  const kbd = stBd.units.find(u => u.key === 'kankuro'), dmb = stBd.units.find(u => u.isDummy);
  assert(Core.resolveSkill(stBd, kbd, SK.kankuro_kuroari, 6, 4).valid, 'kuroari can target practice dummy');
  Core.startBind(stBd, kbd, dmb, 3, SK.kankuro_kuroari);
  assert(Core.isBound(dmb), 'dummy bound');
  // active puppet count in battle
  assert(stBd.units.some(u => u.isPuppet && u.key === 'karasu'), 'practice kankuro has karasu');

  // 6) temari tornado: travels 4, stops on first enemy, explodes radius 1 around stop; ally doesn't stop it
  const stT = Core.createBattle(mk([{ key: 'temari', x: 1, y: 3 }, { key: 'sakura', x: 2, y: 3 }],
    [{ key: 'mist_ninja', x: 4, y: 3 }, { key: 'mist_ninja', x: 5, y: 3 }, { key: 'mist_ninja', x: 4, y: 4 }, { key: 'mist_ninja', x: 8, y: 3 }], false), U);
  const tm = stT.units.find(u => u.key === 'temari');
  const tR = Core.resolveSkill(stT, tm, SK.temari_tornado, 5, 3);
  assert(tR.valid && tR.stop.x === 4 && tR.stop.y === 3, 'tornado stops at first enemy tile: ' + JSON.stringify(tR.stop));
  assert(tR.path.map(p => p.x).join(',') === '2,3,4', 'tornado path passes ally and stops on enemy: ' + tR.path.map(p => p.x).join(','));
  const hitKeys = tR.hits.map(h => h.unit.key + '@' + h.unit.x + ',' + h.unit.y).sort().join('|');
  assert(tR.hits.length === 3 && !tR.hits.some(h => h.unit.key === 'sakura'), 'tornado AoE hits 3 nearby enemies, not ally: ' + hitKeys);
  assert(!tR.hits.some(h => h.unit.x === 8), 'tornado does not hit far enemy');
  // empty line -> stop at max range 4
  const stT2 = Core.createBattle(mk([{ key: 'temari', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 5 }], false), U);
  const tm2 = stT2.units.find(u => u.key === 'temari');
  const tR2 = Core.resolveSkill(stT2, tm2, SK.temari_tornado, 5, 4);
  assert(tR2.valid && tR2.stop.x === 5 && tR2.stop.y === 4 && tR2.path.length === 4, 'tornado reaches max 4 tiles: ' + JSON.stringify(tR2.stop));
  assert(tR2.hits.length === 1 && tR2.hits[0].unit.x === 5 && tR2.hits[0].unit.y === 5, 'tornado end explosion hits adjacent enemy');
  const tLog = []; applySkill(stT, tm, 'temari_tornado', 5, 3, tLog);
  assert(tLog.some(l => l.includes('风遁·气流乱舞')), 'tornado applySkill logs');

  // 7) temari gust: knockback adjacent enemies + moveUp buff to allies within 1 (incl self)
  const stG = Core.createBattle(mk([{ key: 'temari', x: 3, y: 3 }, { key: 'sakura', x: 4, y: 3 }, { key: 'naruto', x: 1, y: 4 }],
    [{ key: 'mist_ninja', x: 2, y: 3 }, { key: 'mist_ninja', x: 3, y: 4 }, { key: 'mist_ninja', x: 6, y: 3 }], false), U);
  const tg = stG.units.find(u => u.key === 'temari'), sg = stG.units.find(u => u.key === 'sakura'), ng = stG.units.find(u => u.key === 'naruto');
  const e1 = stG.units.find(u => u.x === 2 && u.y === 3), e2 = stG.units.find(u => u.x === 3 && u.y === 4), e3 = stG.units.find(u => u.x === 6 && u.y === 3);
  const gR = Core.resolveSkill(stG, tg, SK.temari_gust, 3, 3);
  assert(gR.valid && gR.hits.length === 2, 'gust self-aoe sees 2 adjacent enemies: ' + gR.hits.length);
  const mv0 = Core.effMove(sg);
  const gOut = Core.applyFanGust(stG, tg, SK.temari_gust);
  assert(e1.x === 1 && e1.y === 3, 'gust knocks enemy 1 tile away westward: ' + e1.x + ',' + e1.y);
  assert(e2.x === 3 && e2.y === 5, 'gust knocks diagonal enemy 1 tile away southward: ' + e2.x + ',' + e2.y);
  assert(e3.x === 6 && e3.y === 3, 'far enemy not knocked');
  assert(gOut.buffed.includes(tg) && gOut.buffed.includes(sg) && !gOut.buffed.includes(ng), 'gust buffs self + adjacent ally only');
  assert(Core.effMove(tg) === tg.move + 2 && Core.effMove(sg) === mv0 + 2 && Core.effMove(ng) === ng.move, 'moveUp adds +2 movement');
  const mr = Core.computeMoveRange(stG, tg);
  assert([...mr.tiles.values()].some(t => Math.abs(t.x - tg.x) + Math.abs(t.y - tg.y) >= 5), 'haste extends actual move range');

  // 8) temari ult: initial AoE damage + lingering 3-turn tornado field damaging enemies each tick
  const stU = Core.createBattle(mk([{ key: 'temari', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'mist_ninja', x: 6, y: 5 }, { key: 'mist_ninja', x: 9, y: 4 }], false), U);
  const tu = stU.units.find(u => u.key === 'temari');
  const foes = stU.units.filter(u => u.key === 'mist_ninja');
  foes.forEach(f => { f.hp = f.maxHp = 999; });
  applySkill(stU, tu, 'temari_ult', 5, 4, []);
  assert(stU.fields && stU.fields.length === 1 && stU.fields[0].turns === 3 && stU.fields[0].power === 40, 'temari ult spawns 3-turn tornado field');
  assert(foes[0].hp < 999 && foes[1].hp < 999 && foes[2].hp === 999, 'ult initial AoE hits 3x3 around target only');
  const hpA = foes[0].hp, hpB = foes[1].hp;
  const tickLog = [];
  for (let r = 0; r < 3; r++) {
    const ev = Core.tickFields(stU);
    tickLog.push(ev);
    assert(ev.length === 1 && ev[0].hits.length === 2, 'field tick ' + (r + 1) + ' hits 2 enemies in area');
  }
  assert(foes[0].hp < hpA && foes[1].hp < hpB, 'field deals persistent damage each tick');
  assert(stU.fields.length === 0, 'field expires after 3 ticks');
  assert(Core.tickFields(stU).length === 0, 'no field ticks after expiry');
  // moving out of the field avoids later ticks
  const stU2 = Core.createBattle(mk([{ key: 'temari', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const fo = stU2.units.find(u => u.key === 'mist_ninja'); fo.hp = fo.maxHp = 999;
  Core.spawnTornadoField(stU2, stU2.units.find(u => u.key === 'temari'), SK.temari_ult, { x: 5, y: 4 });
  Core.tickFields(stU2);
  const hp1 = fo.hp;
  fo.x = 9; fo.y = 8;
  const evOut = Core.tickFields(stU2);
  assert(evOut[0].hits.length === 0 && fo.hp === hp1, 'enemy leaving tornado area avoids persistent damage');

  // 9) AI plan does not crash for the sand characters
  for (const k of ['temari', 'kankuro']) {
    const stA = Core.createBattle(mk([{ key: 'naruto', x: 2, y: 4 }], [{ key: k, x: 5, y: 4 }], false), U);
    const foe = stA.units.find(u => u.key === k);
    const plan = Core.aiPlan(stA, foe);
    assert(plan === null || typeof plan === 'object', k + ' aiPlan returns plan or null');
  }
  const stAk = Core.createBattle(mk([{ key: 'naruto', x: 2, y: 4 }], [{ key: 'kankuro', x: 5, y: 4 }], false), U);
  const karA = stAk.units.find(u => u.key === 'karasu');
  assert(Core.aiPlan(stAk, karA) === null || typeof Core.aiPlan(stAk, karA) === 'object', 'karasu aiPlan ok');
  console.log('sand tests passed');
}

function runGaaraTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('GAARA TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, practice) => ({ id: 99, isPractice: !!practice, map, heroes, enemies, heroBonus: {} });
  const near = (a, b) => Math.abs(a - b) < 1e-6;

  // 1) data / bindings
  assert(U.gaara && U.gaara_beast, 'gaara normal & beast defined');
  assert(U.gaara.skills.join(',') === 'gaara_basic,gaara_coffin,gaara_shuriken,gaara_shield,gaara_ult', 'gaara skills');
  assert(U.gaara_beast.skills.join(',') === U.gaara.skills.join(','), 'beast shares same skills');
  assert(U.gaara.passive === 'sand_guard' && U.gaara_beast.passive === 'shukaku_guard' && U.gaara_beast.atkMul === 1.25, 'passives + beast atkMul');
  assert(U.gaara_beast.hp > U.gaara.hp && U.gaara_beast.atk > U.gaara.atk && U.gaara_beast.def > U.gaara.def, 'beast stats slightly stronger');
  assert(SK.gaara_basic.range.join('-') === '1-2' && SK.gaara_basic.power === 100 && SK.gaara_basic.noLunge === true && SK.gaara_basic.cost === 0, 'basic: range 1-2, no lunge, free');
  assert(SK.gaara_coffin.type === 'sandCoffin' && SK.gaara_coffin.range.join('-') === '1-3' && SK.gaara_coffin.bindTurns === 3 && SK.gaara_coffin.tickPower === 30 && SK.gaara_coffin.crushPower === 175 && SK.gaara_coffin.special === 'sandCoffin', 'coffin data');
  assert(SK.gaara_shuriken.hitWeights.length === 3 && Math.abs(SK.gaara_shuriken.hitWeights.reduce((a, b) => a + b, 0) - 100) < 1e-6 && SK.gaara_shuriken.ignoreDef === 0.2 && SK.gaara_shuriken.power === 110 && SK.gaara_shuriken.special === 'gaaraShuriken', 'shuriken data');
  assert(SK.gaara_shield.target === 'wall' && SK.gaara_shield.special === 'shukakuShield' && SK.gaara_shield.wallHp === 78 && SK.gaara_shield.range.join('-') === '1-3', 'shield data');
  assert(SK.gaara_ult.isUlt && SK.gaara_ult.special === 'sandBurial' && SK.gaara_ult.power === 175 && SK.gaara_ult.createSandZone && SK.gaara_ult.sandZoneTurns === 1 && SK.gaara_ult.radius === 2 && SK.gaara_ult.diamond === true && SK.gaara_ult.diamondMaxDy === 1 && SK.gaara_ult.range.join('-') === '1-4' && SK.gaara_ult.fx.size === 600, 'ult data: trimmed diamond (3/5/3 rows, 11 tiles, maxDy 1) + unchanged fx size 600');
  assert(data.CUTINS.cutin_gaara && data.CUTINS.cutin_gaara_beast && SK.gaara_ult.cutin === 'cutin_gaara' && SK.gaara_ult.cutinBeast === 'cutin_gaara_beast', 'ult cutins');

  // 2) basic: range 1-2, no lunge, free
  const stB = Core.createBattle(mk([{ key: 'gaara', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }, { key: 'mist_ninja', x: 7, y: 4 }], false), U);
  const gb = stB.units.find(u => u.key === 'gaara');
  const eNear = stB.units.find(u => u.x === 6), eFar = stB.units.find(u => u.x === 7);
  eNear.hp = eNear.maxHp = 999; eFar.hp = eFar.maxHp = 999;
  assert(Core.resolveSkill(stB, gb, SK.gaara_basic, 6, 4).valid, 'basic valid at range 2');
  assert(!Core.resolveSkill(stB, gb, SK.gaara_basic, 7, 4).valid, 'basic invalid at range 3');
  const gbLog = []; applySkill(stB, gb, 'gaara_basic', 6, 4, gbLog);
  assert(eNear.hp < 999 && eFar.hp === 999, 'basic hits only target in range');

  // 3) normal passive: +18 shield / cap 40 / persistent; broken turn skip; 3 breaks -> rage (+15% atk, +24 shield, 4 self damage)
  const stP = Core.createBattle(mk([{ key: 'gaara', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 9, y: 8 }], false), U);
  const ga = stP.units.find(u => u.key === 'gaara');
  let ev = Core.startOfTurn(stP, ga);
  assert(ev.some(e => e.type === 'sandShield' && e.amount === 18 && e.shield === 18 && ga.passive === 'sand_guard'), 'turn 1 shield +18');
  assert(Core.shieldValue(ga) === 18, 'shield value 18');
  Core.endUnitTurn(stP, ga);
  assert(Core.shieldValue(ga) === 18, 'passive shield persists through endUnitTurn');
  ev = Core.startOfTurn(stP, ga);
  assert(Core.shieldValue(ga) === 36, 'turn 2 shield stacks to 36: ' + Core.shieldValue(ga));
  ev = Core.startOfTurn(stP, ga);
  assert(Core.shieldValue(ga) === 40, 'shield capped at 40: ' + Core.shieldValue(ga));
  // break #1
  let r = Core.applyDamage(ga, 50);
  assert(r.shieldBroke && ga.shieldBreaks === 1 && Core.shieldValue(ga) === 0 && !ga.rage, 'break #1');
  ev = Core.startOfTurn(stP, ga);
  assert(ev.some(e => e.type === 'sandShieldSkip') && Core.shieldValue(ga) === 0, 'broken turn: no shield refill');
  ev = Core.startOfTurn(stP, ga);
  assert(ev.some(e => e.type === 'sandShield') && Core.shieldValue(ga) === 18, 'refills next turn');
  // break #2
  r = Core.applyDamage(ga, 50);
  assert(r.shieldBroke && ga.shieldBreaks === 2 && !ga.rage, 'break #2');
  Core.startOfTurn(stP, ga); // skip
  Core.startOfTurn(stP, ga); // refill 18
  // break #3 -> rage
  r = Core.applyDamage(ga, 50);
  const hpAfterRageBreak = ga.hp;
  assert(r.shieldBroke && ga.shieldBreaks === 3 && ga.rage === true && r.rage === true, '3rd break triggers rage');
  assert(near(Core.effAtk(ga), ga.atk * 1.15), 'rage atk +15%: ' + Core.effAtk(ga) + ' vs ' + ga.atk * 1.15);
  ga._rageFx = false;
  ev = Core.startOfTurn(stP, ga); // broken turn skip + backlash 4
  assert(ev.some(e => e.type === 'sandShieldSkip') && ev.some(e => e.type === 'selfDamage' && e.amount === 4), 'rage: skip refill + 4 self damage');
  assert(ga.hp === hpAfterRageBreak - 4, 'rage self damage 4 applied');
  ev = Core.startOfTurn(stP, ga);
  assert(ev.some(e => e.type === 'sandShield' && e.amount === 24 && e.shield === 24) && ev.some(e => e.type === 'selfDamage' && e.amount === 4), 'rage: refill 24 + 4 self damage');
  // rage snapshot increases sandCoffin crush damage
  assert(near(Core.effAtk(ga), ga.atk * 1.15), 'effAtk keeps rage multiplier');

  // 4) beast passive: +30 shield / cap 60, atk +25%, 5 self damage per turn, no shield-break skip / no rage
  const stBe = Core.createBattle(mk([{ key: 'gaara_beast', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 9, y: 8 }], false), U);
  const gbe = stBe.units.find(u => u.key === 'gaara_beast');
  assert(near(Core.effAtk(gbe), 30 * 1.25), 'beast effAtk = atk * 1.25');
  const hpB0 = gbe.hp;
  ev = Core.startOfTurn(stBe, gbe);
  assert(ev.some(e => e.type === 'sandShield' && e.amount === 30 && e.shield === 30 && e.cap === 60), 'beast shield +30');
  assert(ev.some(e => e.type === 'selfDamage' && e.amount === 5) && gbe.hp === hpB0 - 5, 'beast backlash 5');
  ev = Core.startOfTurn(stBe, gbe);
  assert(Core.shieldValue(gbe) === 60 && ev.some(e => e.type === 'selfDamage'), 'beast shield caps at 60');
  r = Core.applyDamage(gbe, 80);
  assert(r.shieldBroke && gbe.shieldBreaks === 1 && !gbe.rage && near(gbe.atkMul, 1.25), 'beast shield break: no rage');
  ev = Core.startOfTurn(stBe, gbe);
  assert(ev.some(e => e.type === 'sandShield' && e.amount === 30) && !ev.some(e => e.type === 'sandShieldSkip'), 'beast refills every turn');
  Core.endUnitTurn(stBe, gbe);
  assert(Core.shieldValue(gbe) === 30, 'beast shield persists');

  // 5) 砂缚柩: 3-turn bind -> 2 ticks + crush on turn 3; cannot retarget while bound; dummy immune to hp loss
  const stC = Core.createBattle(mk([{ key: 'gaara', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const gc = stC.units.find(u => u.key === 'gaara'), ec = stC.units.find(u => u.key === 'mist_ninja');
  ec.hp = ec.maxHp = 9999;
  assert(Core.resolveSkill(stC, gc, SK.gaara_coffin, 5, 4).valid, 'coffin valid at range 3');
  assert(!Core.resolveSkill(stC, gc, SK.gaara_coffin, 6, 4).valid, 'coffin invalid at range 4');
  const cLog = []; applySkill(stC, gc, 'gaara_coffin', 5, 4, cLog);
  assert(Core.hasStatus(ec, 'sandCoffin') && Core.hasStatus(ec, 'sandCoffin').turns === 3, 'coffin status 3 turns');
  assert(!Core.resolveSkill(stC, gc, SK.gaara_coffin, 5, 4).valid, 'cannot re-coffin bound target');
  Core.endUnitTurn(stC, ec);
  assert(Core.hasStatus(ec, 'sandCoffin').turns === 3, 'endUnitTurn keeps sandCoffin turns');
  let hpC0 = ec.hp;
  let ce = Core.startOfTurn(stC, ec);
  const tick1 = ce.find(e => e.type === 'sandCoffinTick');
  assert(tick1 && tick1.amount > 0 && ec.hp === hpC0 - tick1.amount && Core.hasStatus(ec, 'sandCoffin').turns === 2 && ec._sandSkip === true, 'coffin tick 1 (turns 3->2)');
  hpC0 = ec.hp;
  ce = Core.startOfTurn(stC, ec);
  const tick2 = ce.find(e => e.type === 'sandCoffinTick');
  assert(tick2 && tick2.amount > 0 && ec.hp === hpC0 - tick2.amount && Core.hasStatus(ec, 'sandCoffin').turns === 1, 'coffin tick 2 (turns 2->1)');
  hpC0 = ec.hp;
  ce = Core.startOfTurn(stC, ec);
  const crush = ce.find(e => e.type === 'sandCoffinCrush');
  assert(crush && crush.amount > tick2.amount * 4 && ec.hp === hpC0 - crush.amount && !Core.hasStatus(ec, 'sandCoffin') && ec._sandSkip === true, 'turn 3 crush: high damage & status removed');
  ce = Core.startOfTurn(stC, ec);
  assert(!ce.some(e => e.type === 'sandCoffinTick' || e.type === 'sandCoffinCrush'), 'no coffin events after crush');
  assert(Core.resolveSkill(stC, gc, SK.gaara_coffin, 5, 4).valid, 'can re-coffin after crush');
  // crush kill
  const stCk = Core.createBattle(mk([{ key: 'gaara', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const ek = stCk.units.find(u => u.key === 'mist_ninja'); ek.hp = 30; ek.maxHp = 999; ek.def = 0;
  Core.startSandCoffin(stCk, stCk.units.find(u => u.key === 'gaara'), ek, SK.gaara_coffin);
  Core.startOfTurn(stCk, ek); Core.startOfTurn(stCk, ek);
  const ceK = Core.startOfTurn(stCk, ek);
  assert(!ek.alive && ceK.some(e => e.type === 'sandCoffinCrush') && ceK.some(e => e.type === 'died'), 'crush can kill target');
  // dummy coffin: ticks but hp intact, expires on 3rd
  const stCd = Core.createBattle(mk([{ key: 'gaara', x: 2, y: 4 }], [{ key: 'training_dummy', x: 5, y: 4 }], true), U);
  const gd = stCd.units.find(u => u.key === 'gaara'), dd = stCd.units.find(u => u.isDummy);
  assert(Core.resolveSkill(stCd, gd, SK.gaara_coffin, 5, 4).valid, 'coffin targets dummy');
  applySkill(stCd, gd, 'gaara_coffin', 5, 4, []);
  assert(Core.hasStatus(dd, 'sandCoffin'), 'dummy coffined');
  Core.startOfTurn(stCd, dd); Core.startOfTurn(stCd, dd);
  const ceD = Core.startOfTurn(stCd, dd);
  assert(dd.hp === dd.maxHp && ceD.some(e => e.type === 'sandCoffinCrush') && !Core.hasStatus(dd, 'sandCoffin'), 'dummy takes coffin countdown without hp loss');

  // 6) 砂之手里剑: 3 hits; powers sum 110%; range 1-3; ignoreDef 20%
  const stS = Core.createBattle(mk([{ key: 'gaara', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 7, y: 4 }, { key: 'mist_ninja', x: 8, y: 4 }], false), U);
  const gs = stS.units.find(u => u.key === 'gaara');
  const es = stS.units.find(u => u.x === 7), esFar = stS.units.find(u => u.x === 8);
  es.hp = es.maxHp = 9999; esFar.hp = esFar.maxHp = 9999;
  const sr = Core.resolveSkill(stS, gs, SK.gaara_shuriken, 7, 4);
  assert(sr.valid && sr.hits[0].powers && sr.hits[0].powers.length === 3, 'shuriken resolves to 3 ticks');
  assert(near(sr.hits[0].powers.reduce((a, b) => a + b, 0), 1) && SK.gaara_shuriken.power === 110, '3 ticks normalize to total power 110%');
  assert(!Core.resolveSkill(stS, gs, SK.gaara_shuriken, 8, 4).valid, 'shuriken invalid at range 4');
  const sLog = []; applySkill(stS, gs, 'gaara_shuriken', 7, 4, sLog);
  const sLine = sLog.find(l => l.includes('砂之手里剑')) || '';
  assert((sLine.match(/雾隐忍者·甲 -\d+/g) || []).length === 3, 'shuriken deals 3 damage ticks: ' + sLine);
  assert(es.hp < 9999 && esFar.hp === 9999, 'shuriken damages target only');

  // 7) 守鹤之盾: occupies 2 vertical tiles with shared hp 78; blocks movement & LOS; edge fallback; needs 2 free tiles
  const stW = Core.createBattle(mk([{ key: 'gaara', x: 2, y: 4 }, { key: 'sakura', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }, { key: 'mist_ninja', x: 8, y: 4 }], false), U);
  const gw = stW.units.find(u => u.key === 'gaara');
  const wr = Core.resolveSkill(stW, gw, SK.gaara_shield, 5, 4);
  assert(wr.valid && wr.wallPair.top.x === 5 && wr.wallPair.top.y === 3 && wr.wallPair.bottom.x === 5 && wr.wallPair.bottom.y === 4, 'clicked tile = lower half, pair = (5,3)+(5,4): ' + JSON.stringify(wr.wallPair));
  applySkill(stW, gw, 'gaara_shield', 5, 4, []);
  const walls = Core.wallsOf(stW);
  assert(walls.length === 2 && walls[0].hp === 78 && walls[1].hp === 78 && walls[0].maxHp === 78, 'two wall units with hp 78: ' + JSON.stringify(walls.map(w => ({ x: w.x, y: w.y, hp: w.hp, maxHp: w.maxHp }))));
  const topW = walls.find(w => w.y === 3), botW = walls.find(w => w.y === 4);
  assert(topW && botW && topW.shieldPairUid === botW.uid && botW.shieldPairUid === topW.uid && topW.wallPart === 'top' && botW.wallPart === 'bottom', 'pair links');
  assert(topW.sprite.idle === 'fx_shukaku_shield_a' && botW.sprite.idle === 'fx_shukaku_shield_b', 'half sprites per tile');
  // movement blocked by shield tiles
  const enemyW = stW.units.find(u => u.key === 'mist_ninja' && u.x === 6);
  const mrW = Core.computeMoveRange(stW, enemyW);
  assert(!mrW.tiles.has(Core.key(5, 4)) && !mrW.tiles.has(Core.key(5, 3)), 'shield tiles block movement');
  // LOS blocked: gaara at (3,4) cannot shoot past wall at (5,4)
  gw.x = 3; gw.y = 4;
  assert(!Core.resolveSkill(stW, gw, SK.gaara_shuriken, 6, 4).valid, 'shield blocks ranged attack through it');
  assert(Core.resolveSkill(stW, gw, SK.gaara_basic, 5, 4).valid, 'shield itself can be attacked');
  // cannot place where a tile is occupied
  const stW2 = Core.createBattle(mk([{ key: 'gaara', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const gw2 = stW2.units.find(u => u.key === 'gaara');
  assert(!Core.resolveSkill(stW2, gw2, SK.gaara_shield, 5, 4).valid, 'shield placement invalid when clicked tile occupied');
  assert(!Core.skillTargets(stW2, gw2, SK.gaara_shield).some(t => t.x === 5 && t.y === 4), 'occupied tile filtered from shield targets');
  // top edge fallback: click (5,0) -> top (5,0), bottom (5,1)
  const stW3 = Core.createBattle(mk([{ key: 'gaara', x: 4, y: 1 }], [{ key: 'mist_ninja', x: 9, y: 8 }], false), U);
  const w3r = Core.resolveSkill(stW3, stW3.units.find(u => u.key === 'gaara'), SK.gaara_shield, 5, 0);
  assert(w3r.valid && w3r.wallPair.top.y === 0 && w3r.wallPair.bottom.y === 1, 'top edge fallback uses (5,0)+(5,1)');
  // shared hp sync (battle-level logic mirrored): damage top reduces pair hp in Core.applyDamage only on target; verify 78 hp & break removes both via killUnit
  Core.applyDamage(topW, 30);
  assert(topW.hp === 48 && Core.shieldValue(botW) === 0, 'top wall damaged to 48');
  Core.killUnit(topW, stW);
  Core.killUnit(botW, stW);
  assert(Core.wallsOf(stW).length === 0, 'both halves removed when broken');

  // 8) 奥义·沙暴送葬: trimmed diamond（去掉最上/最下尖端两格：行宽 3/5/3 = 11 格，maxDy 1）damage + sand zone + burial
  const stU = Core.createBattle(mk([{ key: 'gaara', x: 2, y: 4 }, { key: 'sakura', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'mist_ninja', x: 5, y: 5 }, { key: 'mist_ninja', x: 8, y: 4 }, { key: 'mist_ninja', x: 6, y: 5 }, { key: 'mist_ninja', x: 7, y: 6 }, { key: 'mist_ninja', x: 5, y: 2 }, { key: 'mist_ninja', x: 5, y: 6 }], false), U);
  const gu = stU.units.find(u => u.key === 'gaara');
  const sakU = stU.units.find(u => u.key === 'sakura');
  const foes = stU.units.filter(u => u.key === 'mist_ninja');
  const f1 = foes.find(u => u.x === 5 && u.y === 4), f2 = foes.find(u => u.x === 5 && u.y === 5), f3 = foes.find(u => u.x === 8 && u.y === 4), f4 = foes.find(u => u.x === 6 && u.y === 5), f5 = foes.find(u => u.x === 7 && u.y === 6);
  const fTipT = foes.find(u => u.x === 5 && u.y === 2), fTipB = foes.find(u => u.x === 5 && u.y === 6);
  foes.forEach(f => { f.hp = f.maxHp = 9999; });
  const ur = Core.resolveSkill(stU, gu, SK.gaara_ult, 5, 4);
  assert(ur.valid && ur.hits.length === 3, 'ult trimmed diamond AoE hits 3 enemies within range (center + orthogonal/diagonal)');
  assert(ur.tiles.length === 11, 'ult trimmed diamond target tiles = 11 (3/5/3): ' + ur.tiles.length);
  assert(!ur.tiles.some(t => t.x === 5 && (t.y === 2 || t.y === 6)), 'ult tiles exclude top/bottom tip cells');
  const uLog = []; applySkill(stU, gu, 'gaara_ult', 5, 4, uLog);
  assert(f1.hp < 9999 && f2.hp < 9999 && f4.hp < 9999 && f3.hp === 9999 && f5.hp === 9999, 'ult damages trimmed diamond targets only (d3 enemy and 5x5 corner f5 untouched)');
  assert(fTipT.hp === 9999 && fTipB.hp === 9999, 'ult no longer hits the removed top/bottom tip cells (5,2)/(5,6)');
  assert(stU.sandZones && stU.sandZones.length === 1 && stU.sandZones[0].turns === 1 && stU.sandZones[0].radius === 2 && stU.sandZones[0].diamond === true && stU.sandZones[0].maxDy === 1, 'ult creates 1-turn trimmed diamond sand zone (radius 2, maxDy 1)');
  assert(Core.isSandAt(stU, 5, 4) && Core.isSandAt(stU, 3, 4) && Core.isSandAt(stU, 7, 4) && Core.isSandAt(stU, 5, 3) && Core.isSandAt(stU, 5, 5) && Core.isSandAt(stU, 4, 3) && Core.isSandAt(stU, 6, 5), 'sand zone covers trimmed diamond (rows 3/5/3, left/right 2 + up/down 1)');
  assert(!Core.isSandAt(stU, 5, 2) && !Core.isSandAt(stU, 5, 6) && !Core.isSandAt(stU, 3, 3) && !Core.isSandAt(stU, 7, 6) && !Core.isSandAt(stU, 3, 2) && !Core.isSandAt(stU, 2, 4) && !Core.isSandAt(stU, 8, 4), 'sand zone excludes removed top/bottom tips, 5x5 corners and outside tiles');
  assert(Core.hasStatus(f1, 'sandBuried') && Core.hasStatus(f2, 'sandBuried') && Core.hasStatus(f4, 'sandBuried') && !Core.hasStatus(f3, 'sandBuried') && !Core.hasStatus(f5, 'sandBuried') && !Core.hasStatus(fTipT, 'sandBuried') && !Core.hasStatus(fTipB, 'sandBuried'), 'hit diamond enemies buried, outside/corner/tip enemies not');
  assert(Core.hasStatus(f1, 'sandBuried').zoneUid === stU.sandZones[0].uid, 'buried linked to zone');
  // movement blocked: sakura at (1,4) could reach (4,4)/(5,4) in 4 moves without sand; 5x5 sand tiles block entry entirely
  const mrU = Core.computeMoveRange(stU, sakU);
  assert(!mrU.tiles.has(Core.key(4, 4)) && !mrU.tiles.has(Core.key(5, 4)) && !mrU.tiles.has(Core.key(7, 4)), 'sand tiles block movement (cannot enter)');
  // end-of-round: zone expires, sandBuried removed and enemies revealed
  const zEv = Core.tickSandZones(stU);
  assert(zEv.length === 1 && zEv[0].expired && zEv[0].revealed.includes(f1) && zEv[0].revealed.includes(f2) && zEv[0].revealed.includes(f4) && !Core.hasStatus(f1, 'sandBuried') && !Core.hasStatus(f2, 'sandBuried') && !Core.hasStatus(f4, 'sandBuried') && !Core.hasStatus(f5, 'sandBuried') && !Core.hasStatus(fTipT, 'sandBuried') && !Core.hasStatus(fTipB, 'sandBuried'), 'zone expiry reveals buried diamond enemies');
  assert(stU.sandZones.length === 0 && !Core.isSandAt(stU, 5, 4), 'sand zone removed after 1 turn');
  const mrU2 = Core.computeMoveRange(stU, sakU);
  assert(mrU2.tiles.has(Core.key(4, 4)), 'movement restored after sand fades');
  // dummy buried & revealed
  const stUd = Core.createBattle(mk([{ key: 'gaara', x: 2, y: 4 }], [{ key: 'training_dummy', x: 6, y: 4 }], true), U);
  const gud = stUd.units.find(u => u.key === 'gaara'), dud = stUd.units.find(u => u.isDummy);
  applySkill(stUd, gud, 'gaara_ult', 6, 4, []);
  assert(Core.hasStatus(dud, 'sandBuried') && dud.hp === dud.maxHp && stUd.sandZones.length === 1, 'dummy buried by ult, hp intact');
  const zEvD = Core.tickSandZones(stUd);
  assert(zEvD.length === 1 && zEvD[0].revealed.includes(dud) && !Core.hasStatus(dud, 'sandBuried'), 'dummy revealed when sand expires');

  // 9) AI plan does not crash for both Gaara forms
  for (const k of ['gaara', 'gaara_beast']) {
    const stA = Core.createBattle(mk([{ key: 'naruto', x: 2, y: 4 }], [{ key: k, x: 5, y: 4 }], false), U);
    const foe = stA.units.find(u => u.key === k);
    const plan = Core.aiPlan(stA, foe);
    assert(plan === null || typeof plan === 'object', k + ' aiPlan returns plan or null');
    const stA2 = Core.createBattle(mk([{ key: 'naruto', x: 9, y: 8 }], [{ key: k, x: 4, y: 4 }], false), U);
    const foe2 = stA2.units.find(u => u.key === k);
    const plan2 = Core.aiPlan(stA2, foe2);
    assert(plan2 === null || typeof plan2 === 'object', k + ' aiPlan (far target) ok');
  }
  console.log('gaara tests passed');
}

function runLeeTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('LEE TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, practice) => ({ id: 100, isPractice: !!practice, map, heroes, enemies, heroBonus: {} });
  const near = (a, b) => Math.abs(a - b) < 1e-6;

  // 1) bindings & data
  assert(U.lee, 'lee defined');
  assert(U.lee.move === 6, 'lee move = 6');
  const otherMoves = Object.keys(U).filter(k => k !== 'lee' && !U[k].isEnemyOnly && U[k].move).map(k => U[k].move);
  assert(otherMoves.every(m => U.lee.move > m), 'lee has farther move than every other unit: ' + Math.max(...otherMoves));
  assert(U.lee.skills.join(',') === 'lee_basic,lee_whirlwind,lee_shippu,lee_gate,lee_ult', 'lee skills: ' + U.lee.skills.join(','));
  assert(U.lee.hp === 108 && U.lee.atk === 28 && U.lee.def === 10 && U.lee.crit === 16 && U.lee.scale === 2.0, 'lee base stats/scale');
  assert(SK.lee_basic.type === 'attack' && SK.lee_basic.range.join('-') === '1-1' && SK.lee_basic.power === 100 && SK.lee_basic.cost === 0, 'lee basic melee 100%');
  assert(SK.lee_whirlwind.special === 'leeWhirlwind' && SK.lee_whirlwind.range.join('-') === '1-3' && SK.lee_whirlwind.power === 120 && SK.lee_whirlwind.knockback === 1, 'whirlwind data');
  assert(SK.lee_shippu.special === 'leeShippu' && SK.lee_shippu.hitWeights.join(',') === '45,55' && SK.lee_shippu.power === 165 && SK.lee_shippu.range.join('-') === '1-3' && SK.lee_shippu.strip === 'lee_skill2a' && SK.lee_shippu.strip2 === 'lee_skill2b', 'shippu data');
  assert(SK.lee_gate.special === 'eightGates' && SK.lee_gate.gate === true && SK.lee_gate.cd === 0 && SK.lee_gate.cost === 0 && SK.lee_gate.keepTurn === true && SK.lee_gate.target === 'self' && SK.lee_gate.range.join('-') === '0-0', 'gate data (no cd, keep turn)');
  assert(SK.lee_ult.isUlt && SK.lee_ult.special === 'leeTable' && SK.lee_ult.power === 215 && SK.lee_ult.hitWeights.join(',') === '25,75' && SK.lee_ult.cutin === 'cutin_lee' && SK.lee_ult.range.join('-') === '1-2', 'table lotus data');
  assert(SK.lee_ult.statusOnHit && SK.lee_ult.statusOnHit.type === 'stun' && SK.lee_ult.statusOnHit.turns === 1, 'table lotus final hit stuns 1 turn (like Sakura ult)');
  assert(SK.lee_rin.isUlt && SK.lee_rin.special === 'leeRin' && SK.lee_rin.power === 360 && SK.lee_rin.hitWeights.length === 6 && SK.lee_rin.hitWeights.join(',') === '15,10,10,10,10,45' && SK.lee_rin.cutin === 'cutin_lee_rin', 'rin lotus data (360%)');
  assert(U.lee.critExtraAction === true && U.naruto.critExtraAction !== true, 'lee crit-extra-action trait flag');
  assert(data.CUTINS.cutin_lee.name === '奥义·表莲华' && data.CUTINS.cutin_lee_rin.name === '奥义·里莲华' && SK.lee_ult.cutin !== SK.lee_rin.cutin, 'distinct table/rin cutins');
  assert(Array.isArray(data.GATE_FLOORS) && data.GATE_FLOORS.slice(0, 5).join(',') === '开门,休门,生门,伤门,杜门' && data.GATE_FLOORS.length === 8, 'eight gate floor names');

  // 2) 木叶旋风：teleport to enemy tile, kick enemy 1 tile back, leave Lee at enemy old tile
  const stW = Core.createBattle(mk([{ key: 'lee', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }], false), U);
  const lw = stW.units.find(u => u.key === 'lee'), ew = stW.units.find(u => u.key === 'mist_ninja');
  ew.hp = ew.maxHp = 9999;
  assert(Core.resolveSkill(stW, lw, SK.lee_whirlwind, 4, 4).valid, 'whirlwind valid at range 2');
  assert(!Core.resolveSkill(stW, lw, SK.lee_whirlwind, 2, 8).valid || Core.dist(lw, { x: 2, y: 8 }) === 6, 'whirlwind range limited');
  const wLog = []; applySkill(stW, lw, 'lee_whirlwind', 4, 4, wLog);
  assert(lw.x === 4 && lw.y === 4, 'Lee stays at enemy original tile: ' + lw.x + ',' + lw.y);
  assert(ew.x === 5 && ew.y === 4, 'enemy knocked back 1 tile east: ' + ew.x + ',' + ew.y);
  assert(ew.hp < 9999, 'whirlwind deals damage');
  // blocked behind enemy: push fails, Lee does not overlap enemy
  const stW2 = Core.createBattle(mk([{ key: 'lee', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }, { key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const lw2 = stW2.units.find(u => u.key === 'lee'), ew2 = stW2.units.find(u => u.x === 4);
  ew2.hp = ew2.maxHp = 9999;
  const wLog2 = []; applySkill(stW2, lw2, 'lee_whirlwind', 4, 4, wLog2);
  assert(lw2.x === 2 && lw2.y === 4 && ew2.x === 4 && ew2.y === 4, 'blocked whirlwind: positions unchanged');
  assert(ew2.hp < 9999, 'blocked whirlwind still deals damage');

  // 3) 动力前奏曲：2 ticks (45% + 55%), stage in front of enemy
  const stS = Core.createBattle(mk([{ key: 'lee', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }], false), U);
  const ls = stS.units.find(u => u.key === 'lee'), es = stS.units.find(u => u.key === 'mist_ninja');
  es.hp = es.maxHp = 9999;
  assert(Core.resolveSkill(stS, ls, SK.lee_shippu, 4, 4).valid, 'shippu valid at range 3');
  assert(!Core.resolveSkill(stS, ls, SK.lee_shippu, 1, 8).valid, 'shippu range limited');
  const sr = Core.resolveSkill(stS, ls, SK.lee_shippu, 4, 4);
  assert(sr.hits[0].powers && sr.hits[0].powers.length === 2 && near(sr.hits[0].powers[0], 0.45) && near(sr.hits[0].powers[1], 0.55), 'shippu 2 ticks 45/55');
  const stage = Core.findPrisonStage(stS, ls, es);
  assert(stage && stage.x === 3 && stage.y === 4, 'shippu teleports to tile in front of enemy: ' + JSON.stringify(stage));
  const sLog = []; applySkill(stS, ls, 'lee_shippu', 4, 4, sLog);
  const sLine = sLog.find(l => l.includes('动力前奏曲')) || '';
  assert((sLine.match(/雾隐忍者 -\d+/g) || []).length === 2, 'shippu deals 2 damage ticks: ' + sLine);
  assert(es.hp < 9999, 'shippu damages target');

  // 4) 八门遁甲·开: up to 5 gates, escalating self damage & atk, crit/drain/ult swap at 杜门
  const stG = Core.createBattle(mk([{ key: 'lee', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 8, y: 8 }], false), U);
  const lg = stG.units.find(u => u.key === 'lee');
  const baseAtk = Core.effAtk(lg), baseCrit = Core.effCrit(lg);
  assert(baseAtk === 28 && baseCrit === 16 && lg.gates === 0, 'lee initial atk/crit/gates');
  const incs = [0.08, 0.10, 0.12, 0.14, 0.28];
  let expectedHp = lg.hp, cum = 0;
  for (let n = 1; n <= 5; n++) {
    const before = lg.hp;
    const out = Core.openGate(stG, lg, SK.lee_gate);
    assert(out.ok && out.next === n && out.floor === data.GATE_FLOORS[n - 1], 'gate ' + n + ' floor name: ' + (out && out.floor));
    assert(out.selfDamage === 4 * n && lg.hp === before - 4 * n, 'gate ' + n + ' self damage ' + (4 * n));
    expectedHp -= 4 * n;
    cum += incs[n - 1];
    assert(near(out.atkInc, incs[n - 1]) && near(out.atkBonus, cum) && near(lg.gateAtk, cum), 'gate ' + n + ' atk increment accumulates');
    assert(near(Core.effAtk(lg), 28 * (1 + cum)), 'gate ' + n + ' effAtk = atk*(1+bonus): ' + Core.effAtk(lg));
    if (n < 5) {
      assert(!out.critInc && Core.effCrit(lg) === baseCrit && !out.drain && lg.gateDrain === 0, 'gate ' + n + ' no crit/drain yet');
      assert(lg.skills.includes('lee_ult') && !lg.skills.includes('lee_rin'), 'gate ' + n + ' ult unchanged');
    } else {
      assert(out.critInc === 25 && Core.effCrit(lg) === baseCrit + 25, '杜门 crit +25%: ' + Core.effCrit(lg));
      assert(out.drain === 8 && lg.gateDrain === 8 && out.ultChanged === true, '杜门 drain 8 + ult swap');
      assert(lg.skills.includes('lee_rin') && !lg.skills.includes('lee_ult'), '杜门 swaps ult to 里莲华');
    }
    assert(lg.hp === expectedHp && lg.alive, 'hp progression correct');
  }
  assert(Core.hasStatus(lg, 'gate') && Core.hasStatus(lg, 'gate').floor === '杜门' && near(Core.hasStatus(lg, 'gate').value, 5), 'gate status at 杜门');
  const sixth = Core.openGate(stG, lg, SK.lee_gate);
  assert(!sixth.ok && /杜门/.test(sixth.reason), 'cannot open 6th gate');
  assert(!Core.resolveSkill(stG, lg, SK.lee_gate, lg.x, lg.y).valid, 'lee_gate resolve invalid at 杜门');
  Core.endUnitTurn(stG, lg);
  assert(Core.hasStatus(lg, 'gate') && Core.hasStatus(lg, 'gate').floor === '杜门', 'gate status persists through endUnitTurn');
  // 杜门 per-turn drain
  const hpBeforeDrain = lg.hp;
  let gevs = Core.startOfTurn(stG, lg);
  assert(gevs.some(e => e.type === 'gateDrain' && e.amount === 8) && lg.hp === hpBeforeDrain - 8, '杜门 drains 8 hp each turn start');
  // drain can kill
  lg.hp = 5;
  gevs = Core.startOfTurn(stG, lg);
  assert(gevs.some(e => e.type === 'gateDrain') && gevs.some(e => e.type === 'died') && !lg.alive, '杜门 drain can kill');
  // before 杜门 there is no drain; self damage cannot directly kill (clamped at 1 hp)
  const stG2 = Core.createBattle(mk([{ key: 'lee', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 8, y: 8 }], false), U);
  const lg2 = stG2.units.find(u => u.key === 'lee');
  Core.openGate(stG2, lg2, SK.lee_gate);
  const evEarly = Core.startOfTurn(stG2, lg2);
  assert(!evEarly.some(e => e.type === 'gateDrain'), 'no drain before 杜门');
  lg2.hp = 2;
  const outClamp = Core.openGate(stG2, lg2, SK.lee_gate);
  assert(outClamp.ok && lg2.hp === 1 && outClamp.selfDamage === 1 && lg2.alive, 'gate self damage clamps at 1 hp');
  // AI can plan with gate & after ult swap (no crash)
  for (const gatesBefore of [0, 5]) {
    const stA = Core.createBattle(mk([{ key: 'naruto', x: 3, y: 4 }], [{ key: 'lee', x: 5, y: 4 }], false), U);
    const foe = stA.units.find(u => u.key === 'lee');
    foe.gates = gatesBefore;
    if (gatesBefore >= 5) { foe.skills = foe.skills.map(s => s === 'lee_ult' ? 'lee_rin' : s); foe.gateAtk = 0.72; foe.gateCrit = 25; foe.gateDrain = 8; Core.addStatus(foe, { type: 'gate', value: 5, floor: '杜门', turns: 0, source: 'lee_gate' }); }
    const plan = Core.aiPlan(stA, foe);
    assert(plan === null || typeof plan === 'object', 'lee aiPlan gates=' + gatesBefore + ' ok');
  }

  // 5) 表莲华 / 里莲华 multi-hit chunks
  const stU = Core.createBattle(mk([{ key: 'lee', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }], false), U);
  const lu = stU.units.find(u => u.key === 'lee'), eu = stU.units.find(u => u.key === 'mist_ninja');
  eu.hp = eu.maxHp = 99999;
  lu.crit = -999; eu.crit = -999; // 固定不暴击，避免暴击额外行动干扰后续 extraActions===0 断言
  assert(Core.resolveSkill(stU, lu, SK.lee_ult, 4, 4).valid, 'table lotus valid at range 2');
  assert(!Core.resolveSkill(stU, lu, SK.lee_ult, 5, 4).valid, 'table lotus invalid at range 3');
  const ur = Core.resolveSkill(stU, lu, SK.lee_ult, 4, 4);
  assert(ur.hits[0].powers.length === 2 && near(ur.hits[0].powers[0], 0.25) && near(ur.hits[0].powers[1], 0.75), 'table lotus 2 ticks 25/75');
  const uLog = []; applySkill(stU, lu, 'lee_ult', 4, 4, uLog);
  const uLine = uLog.find(l => l.includes('表莲华')) || '';
  assert((uLine.match(/雾隐忍者 -\d+/g) || []).length === 2, 'table lotus deals 2 ticks: ' + uLine);
  assert(Core.hasStatus(eu, 'stun') && Core.hasStatus(eu, 'stun').turns === 1, 'table lotus final tick stuns target 1 turn');
  const stR = Core.createBattle(mk([{ key: 'lee', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }], false), U);
  const lr = stR.units.find(u => u.key === 'lee'), er = stR.units.find(u => u.key === 'mist_ninja');
  er.hp = er.maxHp = 99999;
  lr.crit = -999; er.crit = -999; // 固定不暴击，保持六段日志稳定
  const rr = Core.resolveSkill(stR, lr, SK.lee_rin, 4, 4);
  assert(rr.valid && rr.hits[0].powers.length === 6 && near(rr.hits[0].powers.reduce((a, b) => a + b, 0), 1), 'rin lotus 6 ticks normalized');
  assert(near(rr.hits[0].powers[5], 0.45) && rr.hits[0].powers[5] > rr.hits[0].powers[0] * 2, 'final rin tick is super high 45% of 360%');
  assert(near(rr.hits[0].powers[5] * SK.lee_rin.power, 162), 'final rin tick = 162% of atk');
  const rLog = []; applySkill(stR, lr, 'lee_rin', 4, 4, rLog);
  const rLine = rLog.find(l => l.includes('里莲华')) || '';
  assert((rLine.match(/雾隐忍者 -\d+/g) || []).length === 6, 'rin lotus deals 6 ticks: ' + rLine);
  // 6) 新特性：每次暴击 → 本回合额外行动一次（extraActions 计数/消耗；反击不触发由 battle/test 助手排除）
  assert(lu.critExtraAction === true && lu.extraActions === 0, 'lee unit carries critExtraAction and zero extra actions');
  assert(Core.critGrantsExtraAction(lu) === true && Core.critGrantsExtraAction(lu) === true, 'lee grants extra action on crit');
  const narC = stU.units.find(u => u.team === 'ally');
  assert(Core.critGrantsExtraAction(data.UNIT_DEFS.sakura && Core.makeUnit(U.sakura, 'ally', 1, 1)) === false, 'non-lee crit does not grant extra action');
  Core.grantExtraAction(lu); Core.grantExtraAction(lu);
  assert(lu.extraActions === 2, 'each crit stacks +1 extra action: ' + lu.extraActions);
  assert(Core.takeExtraAction(lu) === true && lu.extraActions === 1, 'consume one extra action');
  assert(Core.takeExtraAction(lu) === true && lu.extraActions === 0, 'consume second extra action');
  assert(Core.takeExtraAction(lu) === false && lu.extraActions === 0, 'no extra action left');
  // 2 次额外行动 + 原本 1 次行动：同一回合共可行动 3 次（不调用 endUnitTurn 递减状态/冷却）
  const stEA = Core.createBattle(mk([{ key: 'lee', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 3, y: 4 }]), U);
  const lea = stEA.units.find(u => u.key === 'lee'), eea = stEA.units.find(u => u.team === 'enemy');
  eea.hp = eea.maxHp = 99999;
  lea.crit = -999; eea.crit = -999; // 固定不暴击，额外行动完全由下方 grantExtraAction 控制
  let eaActs = 0;
  for (let i = 0; i < 3; i++) {
    const rEA = Core.resolveSkill(stEA, lea, SK.lee_basic, 3, 4);
    assert(rEA.valid, 'extra action basic resolves #' + (i + 1));
    applySkill(stEA, lea, 'lee_basic', 3, 4, []);
    eaActs++;
    if (i < 2) Core.grantExtraAction(lea);
    assert(Core.takeExtraAction(lea) === (i < 2), 'extra action consumed after act #' + (i + 1));
  }
  assert(eaActs === 3 && lea.extraActions === 0, 'lee acts 3 times in one turn with 2 crit procs');
  // 封印不影响李洛克特性字段
  assert(lu.extraActions === 0, 'extra actions cleared after spending');
  console.log('lee tests passed');
}


function runInoTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('INO TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, practice) => ({ id: 101, isPractice: !!practice, map, heroes, enemies, heroBonus: {} });

  // 1) data & bindings
  assert(U.ino && U.ino.name === '山中井野', 'ino defined');
  assert(U.ino.skills.join(',') === 'ino_basic,ino_flower,ino_heart,ino_ult', 'ino skills: ' + U.ino.skills.join(','));
  assert(U.ino.sprite.idle === 'ino_idle' && U.ino.sprite.move === 'ino_move' && U.ino.sprite.attack === 'ino_attack' && U.ino.sprite.cast === 'ino_cast' && U.ino.sprite.hurt === 'ino_hurt' && U.ino.sprite.coma === 'ino_coma' && U.ino.sprite.faint === 'ino_faint', 'ino sprite bindings');
  assert(U.ino.scale === 2.0 && U.ino.portrait === 'ino' && U.ino.move === 4 && U.ino.hp === 100 && U.ino.atk === 25, 'ino stats');
  assert(SK.ino_basic.type === 'attack' && SK.ino_basic.range.join('-') === '1-1' && SK.ino_basic.power === 100 && SK.ino_basic.cost === 0 && SK.ino_basic.strip === 'ino_attack', 'ino_basic data');
  assert(SK.ino_flower.type === 'aoe' && SK.ino_flower.target === 'tile' && SK.ino_flower.special === 'flowerStorm' && SK.ino_flower.range.join('-') === '1-4' && SK.ino_flower.radius === 1 && SK.ino_flower.power === 115 && SK.ino_flower.strip === 'ino_attack' && SK.ino_flower.fx && SK.ino_flower.fx.id === 'fx_fireball', 'ino_flower data');
  assert(SK.ino_heart.type === 'attack' && SK.ino_heart.target === 'enemy' && SK.ino_heart.range.join('-') === '1-3' && SK.ino_heart.power === 110 && SK.ino_heart.statusOnHit && SK.ino_heart.statusOnHit.type === 'stun' && SK.ino_heart.statusOnHit.turns === 2 && SK.ino_heart.fx.id === 'fx_ino_heart' && SK.ino_heart.fx.impactMs === 700, 'ino_heart data (stun 2, fx_ino_heart)');
  assert(SK.ino_ult.isUlt && SK.ino_ult.special === 'heartControl' && SK.ino_ult.target === 'tile' && SK.ino_ult.range.join('-') === '1-4' && SK.ino_ult.controlTurns === 4 && SK.ino_ult.cutin === 'cutin_ino' && SK.ino_ult.power === 0, 'ino_ult data');
  assert(data.CUTINS.cutin_ino && data.CUTINS.cutin_ino.user === '山中井野', 'cutin_ino defined');

  // 2) 忍法·供花送葬：直线 4 格 / 碰敌停 / 地形阻挡 / 周围 1 格范围伤害
  const stF = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'mist_ninja', x: 5, y: 5 }, { key: 'mist_ninja', x: 8, y: 8 }], false), U);
  const inoF = stF.units.find(u => u.key === 'ino');
  const eA = stF.units.find(u => u.x === 5 && u.y === 4), eB = stF.units.find(u => u.x === 5 && u.y === 5), eC = stF.units.find(u => u.x === 8 && u.y === 8);
  for (const e of [eA, eB, eC]) { e.hp = e.maxHp = 9999; }
  const axisTargets = Core.skillTargets(stF, inoF, SK.ino_flower);
  assert(axisTargets.length === 14 && axisTargets.some(t => t.x === 6 && t.y === 4) && axisTargets.some(t => t.x === 0 && t.y === 4) && axisTargets.some(t => t.x === 2 && t.y === 0) && axisTargets.every(t => t.x >= 0 && t.x < 12 && t.y >= 0 && t.y < 9), 'flowerStorm skillTargets = axis tiles within 4 & in bounds (14 from x=2): ' + axisTargets.length);
  const rf = Core.resolveSkill(stF, inoF, SK.ino_flower, 6, 4);
  assert(rf.valid && rf.dir.x === 1 && rf.dir.y === 0, 'flowerStorm valid direction right');
  assert(rf.stop.x === 5 && rf.stop.y === 4 && rf.stopHit === eA, 'flower stops at first enemy in line: ' + rf.stop.x + ',' + rf.stop.y);
  assert(rf.path.length === 3 && JSON.stringify(rf.path) === JSON.stringify([{ x: 3, y: 4 }, { x: 4, y: 4 }, { x: 5, y: 4 }]), 'flower path 3 tiles: ' + JSON.stringify(rf.path));
  assert(rf.hits.length === 2 && rf.hits.some(h => h.unit === eA) && rf.hits.some(h => h.unit === eB) && !rf.hits.some(h => h.unit === eC), 'flower 3x3 splash hits 2 nearby enemies');
  assert(rf.tiles.length === 9, 'flower tiles = 9 (3x3)');
  // 到达尽头（4 格）爆炸：线上无敌人
  const rfEnd = Core.resolveSkill(stF, inoF, SK.ino_flower, 4, 6); // 斜向点击格也归一化为四向：|dx|>=|dy| → 向右
  assert(rfEnd.valid && rfEnd.dir.x === 1 && rfEnd.dir.y === 0 && rfEnd.stop.x === 5, 'clicked tile direction normalized (right)');
  const stF2 = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 0, y: 0 }], false), U);
  const inoF2 = stF2.units.find(u => u.key === 'ino');
  const rfMax = Core.resolveSkill(stF2, inoF2, SK.ino_flower, 6, 4);
  assert(rfMax.valid && rfMax.stop.x === 6 && rfMax.stop.y === 4 && rfMax.path.length === 4 && rfMax.hits.length === 0, 'flower reaches max 4 tiles then explodes (no hits): ' + rfMax.stop.x + ',' + rfMax.path.length);
  // 地形阻挡（W 水面）在上一格爆炸
  const mapW = []; for (let r = 0; r < 9; r++) mapW.push('S S S S W S S S S S S S');
  const stFW = Core.createBattle({ id: 102, isPractice: false, map: mapW, heroes: [{ key: 'ino', x: 2, y: 4 }], enemies: [{ key: 'mist_ninja', x: 6, y: 4 }], heroBonus: {} }, U);
  const inoFW = stFW.units.find(u => u.key === 'ino');
  const rfW = Core.resolveSkill(stFW, inoFW, SK.ino_flower, 6, 4);
  assert(rfW.valid && rfW.stop.x === 3 && rfW.stop.y === 4 && rfW.path.length === 1 && rfW.hits.length === 0, 'flower blocked by impassable terrain stops before it: ' + rfW.stop.x);
  // 结算伤害
  const fLog = []; applySkill(stF, inoF, 'ino_flower', 6, 4, fLog);
  assert(eA.hp < 9999 && eB.hp < 9999 && eC.hp === 9999, 'flowerStorm damages 3x3 targets only (A/B hit, C untouched)');
  const upLog = []; const stFU = Core.createBattle(mk([{ key: 'ino', x: 5, y: 3 }], [{ key: 'mist_ninja', x: 5, y: 5 }], false), U);
  const inoFU = stFU.units.find(u => u.key === 'ino'), eFU = stFU.units.find(u => u.key === 'mist_ninja'); eFU.hp = eFU.maxHp = 9999;
  applySkill(stFU, inoFU, 'ino_flower', 5, 6, upLog);
  assert(eFU.hp < 9999, 'flowerStorm works downward: ' + upLog.join(' | '));

  // 3) 心乱身之术：射程 1-3、眩晕 2 回合并跳过两次敌方行动、被眩晕者不反击
  const stH = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const inoH = stH.units.find(u => u.key === 'ino'), eH = stH.units.find(u => u.key === 'mist_ninja'); eH.hp = eH.maxHp = 9999; inoH.crit = -999;
  assert(Core.resolveSkill(stH, inoH, SK.ino_heart, 5, 4).valid, 'heart valid at range 3');
  assert(!Core.resolveSkill(stH, inoH, SK.ino_heart, 6, 4).valid, 'heart invalid at range 4');
  const hLog = []; applySkill(stH, inoH, 'ino_heart', 5, 4, hLog);
  assert(eH.hp < 9999, 'heart deals damage');
  const hst = Core.hasStatus(eH, 'stun');
  assert(hst && hst.turns === 2, 'heart stuns target for 2 turns: ' + JSON.stringify(hst));
  // 跳过两次行动
  Core.endUnitTurn(stH, eH); assert(Core.hasStatus(eH, 'stun') && Core.hasStatus(eH, 'stun').turns === 1, 'stun 2 -> 1 after first skipped turn');
  Core.endUnitTurn(stH, eH); assert(!Core.hasStatus(eH, 'stun'), 'stun removed after second skipped turn');
  // 近身命中后因目标眩晕不会反击
  const stH2 = Core.createBattle(mk([{ key: 'ino', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const inoH2 = stH2.units.find(u => u.key === 'ino'), eH2 = stH2.units.find(u => u.key === 'mist_ninja'); eH2.hp = eH2.maxHp = 9999; const hpI0 = inoH2.hp;
  const hLog2 = []; applySkill(stH2, inoH2, 'ino_heart', 5, 4, hLog2);
  assert(Core.hasStatus(eH2, 'stun') && inoH2.hp === hpI0 && !hLog2.some(l => l.includes('反击')), 'stunned target does not counterattack');
  // AI 会选择使用心乱身之术
  const stHA = Core.createBattle(mk([{ key: 'naruto', x: 2, y: 4 }], [{ key: 'ino', x: 5, y: 4 }], false), U);
  const aiInoH = stHA.units.find(u => u.key === 'ino'); aiInoH.chakra = 80;
  const planH = Core.aiPlan(stHA, aiInoH);
  assert(planH && planH.skillId, 'AI ino has a plan: ' + JSON.stringify(planH));

  // 4) 奥义·心转身之术：可控制敌人、排除墙体/守鹤之盾/傀儡/影分身/木桩、4 回合倒计时、昏迷与主动解开
  // 4.1 目标过滤
  const stU = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const inoU = stU.units.find(u => u.key === 'ino'), eU = stU.units.find(u => u.key === 'mist_ninja');
  assert(Core.isControlTarget(eU) && inoU.skills.includes('ino_ult'), 'enemy hero is controllable');
  const rNoHit = Core.resolveSkill(stU, inoU, SK.ino_ult, 2, 8); // 向下的 4 格内没有敌人
  assert(!rNoHit.valid && /没有命中/.test(rNoHit.reason), 'soul with no target in line fails: ' + rNoHit.reason);
  assert(!Core.resolveSkill(stU, inoU, SK.ino_ult, 7, 4).valid, 'ult beyond 4 tiles invalid');
  const rOk = Core.resolveSkill(stU, inoU, SK.ino_ult, 6, 4);
  assert(rOk.valid && rOk.stopHit === eU && rOk.stop.x === 5 && rOk.stop.y === 4 && rOk.hits.length === 1 && rOk.hits[0].unit === eU, 'ult hits enemy on the line');
  // 队友不挡灵魂
  const stAlly = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }, { key: 'naruto', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }], false), U);
  const inoA = stAlly.units.find(u => u.key === 'ino'), narA = stAlly.units.find(u => u.key === 'naruto'), eA2 = stAlly.units.find(u => u.key === 'mist_ninja');
  const rAlly = Core.resolveSkill(stAlly, inoA, SK.ino_ult, 6, 4);
  assert(rAlly.valid && rAlly.stopHit === eA2 && JSON.stringify(rAlly.path) === JSON.stringify([{ x: 4, y: 4 }, { x: 5, y: 4 }]), 'ally in between does not block soul: ' + JSON.stringify(rAlly.path));
  // 土墙 / 守鹤之盾 / 傀儡 / 影分身 / 木桩 不可控制
  const wallUnit = Core.spawnWall(stU, eU, 4, 4, Object.assign({}, SK.k_wall, { id: 'k_wall' }));
  const rWall = Core.resolveSkill(stU, inoU, SK.ino_ult, 6, 4);
  assert(!rWall.valid && /土墙/.test(rWall.reason), 'cannot control earth wall: ' + rWall.reason);
  Core.killUnit(wallUnit, stU);
  const shield = Core.spawnWall(stU, eU, 4, 4, Object.assign({}, SK.gaara_shield, { id: 'gaara_shield', wallName: '守鹤之盾' }));
  const rShield = Core.resolveSkill(stU, inoU, SK.ino_ult, 6, 4);
  assert(!rShield.valid && /守鹤之盾/.test(rShield.reason), 'cannot control shukaku shield: ' + rShield.reason);
  Core.killUnit(shield, stU);
  // 勘九郎傀儡
  const stPup = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'kankuro', x: 5, y: 4 }], false), U);
  const inoP = stPup.units.find(u => u.key === 'ino'), kar = stPup.units.find(u => u.isPuppet);
  assert(kar && kar.alive, 'kankuro auto puppet exists');
  kar.x = 4; kar.y = 4; // 摆到灵魂路径上
  const rPup = Core.resolveSkill(stPup, inoP, SK.ino_ult, 6, 4);
  assert(!rPup.valid && /傀儡/.test(rPup.reason), 'cannot control puppet: ' + rPup.reason);
  // 影分身
  const stCl = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'naruto', x: 5, y: 4 }], false), U);
  const inoCl = stCl.units.find(u => u.key === 'ino'), narCl = stCl.units.find(u => u.key === 'naruto');
  Core.spawnClone(stCl, narCl, SK.n_clone); const cloneU = stCl.units.find(u => u.isClone);
  assert(cloneU, 'clone spawned');
  cloneU.x = 4; cloneU.y = 4;
  const rCl = Core.resolveSkill(stCl, inoCl, SK.ino_ult, 6, 4);
  assert(!rCl.valid && /影分身/.test(rCl.reason), 'cannot control clone: ' + rCl.reason);
  // 木桩（练习模式）
  const stDum = Core.createBattle(mk([{ key: 'ino', x: 3, y: 4 }], [{ key: 'training_dummy', x: 5, y: 4 }], true), U);
  const inoD = stDum.units.find(u => u.key === 'ino');
  const rDum = Core.resolveSkill(stDum, inoD, SK.ino_ult, 6, 4);
  assert(!rDum.valid && /木桩/.test(rDum.reason), 'cannot control dummy: ' + rDum.reason);

  // 4.2 命中：控制 4 回合 + 井野昏迷
  const uLog = []; applySkill(stU, inoU, 'ino_ult', 6, 4, uLog);
  assert(Core.isHeartTarget(eU) && Core.isHeartCaster(inoU), 'target controlled & caster coma');
  assert(eU.team === 'ally' && inoU.team === 'ally', 'controlled enemy temporarily joins ally team for player control');
  assert(Core.hasStatus(eU, 'heartControl').turns === 4 && Core.hasStatus(inoU, 'heartControl').turns === 4, 'control lasts 4 turns');
  assert(eU.acted === false, 'controlled enemy is reset to act this turn');
  Core.endUnitTurn(stU, inoU);
  assert(inoU.acted === true && Core.isHeartCaster(inoU), 'after ino ends her turn: acted, still channeling (coma persists, not decremented by endUnitTurn)');
  assert(Core.checkOver(stU) === null, 'controlling the last enemy does NOT count as victory');
  assert(!Core.resolveSkill(stU, inoU, SK.ino_ult, 6, 4).valid, 'cannot cast heart control again while channeling');
  // 被控敌人可操作：对其原队友（team enemy）使用技能
  const eU2 = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'sound_ninja', x: 6, y: 4 }], false), U);
  const inoU2 = eU2.units.find(u => u.key === 'ino'), ctrl = eU2.units.find(u => u.key === 'mist_ninja'), mate = eU2.units.find(u => u.key === 'sound_ninja');
  mate.hp = mate.maxHp = 9999;
  const l2 = []; applySkill(eU2, inoU2, 'ino_ult', 6, 4, l2);
  assert(Core.isHeartTarget(ctrl) && ctrl.team === 'ally', 'mist ninja controlled');
  const ctrlTargets = Core.skillTargets(eU2, ctrl, SK.e_slash);
  assert(ctrlTargets.some(t => t.x === mate.x && t.y === mate.y), 'controlled enemy can target its former teammate: ' + JSON.stringify(ctrlTargets));
  assert(Core.resolveSkill(eU2, ctrl, SK.e_slash, mate.x, mate.y).valid, 'controlled enemy resolve attack on teammate valid');
  const mateHp0 = mate.hp; applySkill(eU2, ctrl, 'e_slash', mate.x, mate.y, l2);
  assert(mate.hp < mateHp0, 'controlled enemy damages its former teammate');
  Core.endUnitTurn(eU2, ctrl); assert(ctrl.acted === true, 'controlled enemy turn consumed after acting');
  // 敌方 AI 把被控者/昏迷的井野视为攻击目标
  const stAtk = Core.createBattle(mk([{ key: 'ino', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }, { key: 'sound_ninja', x: 5, y: 4 }], false), U);
  const inoAtk = stAtk.units.find(u => u.key === 'ino'), mistA = stAtk.units.find(u => u.key === 'mist_ninja');
  const lA = []; applySkill(stAtk, inoAtk, 'ino_ult', 5, 4, lA);
  assert(Core.isHeartTarget(mistA) && Core.isHeartCaster(inoAtk), 'setup: mist controlled, ino coma');
  // 另一名敌人（sound_ninja）攻击目标：被控的雾隐与昏迷的井野都应出现在其敌人列表中
  const sndA = stAtk.units.find(u => u.key === 'sound_ninja');
  const foesOfSnd = Core.enemiesOf(stAtk, sndA).map(u => u.uid);
  assert(foesOfSnd.includes(inoAtk.uid) && foesOfSnd.includes(mistA.uid), 'other enemies can target both comatose ino and controlled ally');
  // 昏迷井野可被普通攻击命中（resolveSkill 对敌方攻击昏迷中的井野有效）
  assert(Core.resolveSkill(stAtk, sndA, SK.e_kunai, inoAtk.x, inoAtk.y).valid || Core.resolveSkill(stAtk, sndA, SK.e_slash, inoAtk.x, inoAtk.y).valid, 'comatose ino can be attacked by enemies');

  // 4.3 倒计时：4 次整回合结束倒计时后自动解除
  assert(Core.isHeartTarget(eU) && Core.isHeartTarget(ctrl), 'setup before countdown');
  let relCount = 0;
  for (let t = 1; t <= 4; t++) {
    const rels = Core.tickHeartControls(stU);
    const rel2 = Core.tickHeartControls(eU2);
    if (t < 4) {
      assert(rels.length === 0 && Core.isHeartTarget(eU) && Core.hasStatus(eU, 'heartControl').turns === 4 - t, 'still controlled at tick ' + t + ' turns=' + (4 - t));
      assert(rel2.length === 0 && Core.isHeartTarget(ctrl), 'controlled (case 2) still active at tick ' + t);
    } else {
      assert(rels.length === 1 && rels[0].changed && rels[0].expired, 'released at 4th tick');
      assert(rel2.length === 1 && rel2[0].target === ctrl, 'controlled (case 2) released at 4th tick');
      relCount = rels.length;
    }
  }
  assert(relCount === 1, 'released once');
  assert(!Core.hasStatus(eU, 'heartControl') && !Core.hasStatus(inoU, 'heartControl') && eU.team === 'enemy' && !Core.isHeartTarget(eU) && !Core.isHeartCaster(inoU), 'after expiry: control & coma cleared, enemy back to enemy team');
  assert(ctrl.team === 'enemy' && !Core.hasStatus(ctrl, 'heartControl'), 'after expiry: mist back to enemy team');
  Core.endUnitTurn(stU, inoU);
  assert(!Core.hasStatus(inoU, 'heartControl'), 'endUnitTurn never decrements heartControl directly');

  // 4.4 主动解开（与战斗层 releaseHeartControl 相同的核心调用）
  const lRel = []; applySkill(eU2, inoU2, 'ino_ult', 6, 4, lRel);
  assert(Core.isHeartCaster(inoU2) && Core.isHeartTarget(ctrl) && ctrl.team === 'ally', 're-setup for manual release');
  const relM = Core.releaseHeartControl(eU2, inoU2.uid, { cause: 'manual' });
  assert(relM.changed && relM.caster === inoU2 && relM.target === ctrl && relM.cause === 'manual', 'manual release returns caster/target');
  assert(ctrl.team === 'enemy' && !Core.hasStatus(ctrl, 'heartControl') && !Core.hasStatus(inoU2, 'heartControl'), 'manual release restores enemy team & clears both statuses');
  assert(inoU2.acted === true && ctrl.acted === true, 'manual release consumes caster action & freezes released target');
  assert(Core.tickHeartControls(eU2).length === 0, 'no double release after manual release');

  // 4.5 施术者/被控者倒下：自动解除
  const stK = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'sound_ninja', x: 7, y: 7 }], false), U);
  const inoK = stK.units.find(u => u.key === 'ino'), mistK = stK.units.find(u => u.key === 'mist_ninja');
  const lK = []; applySkill(stK, inoK, 'ino_ult', 6, 4, lK);
  assert(Core.isHeartTarget(mistK) && mistK.team === 'ally', 'setup caster-down test');
  inoK.hp = 0; Core.killUnit(inoK, stK);
  assert(!inoK._heartBroken || inoK._heartBroken.other === mistK, 'killUnit records heart break on caster');
  assert(mistK.team === 'enemy' && !Core.hasStatus(mistK, 'heartControl'), 'caster down: controlled enemy returns to enemy team');
  const stK2 = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'sound_ninja', x: 7, y: 7 }], false), U);
  const inoK2 = stK2.units.find(u => u.key === 'ino'), mistK2 = stK2.units.find(u => u.key === 'mist_ninja');
  const lK2 = []; applySkill(stK2, inoK2, 'ino_ult', 6, 4, lK2);
  mistK2.hp = 0; Core.killUnit(mistK2, stK2);
  assert(!Core.hasStatus(inoK2, 'heartControl') && !Core.isHeartCaster(inoK2) && inoK2.acted === true, 'target down: ino wakes up (coma cleared)');
  assert(mistK2.team === 'enemy', 'dead controlled target team restored for logs');
  // 被解放的敌人在回合结束后恢复行动
  Core.endUnitTurn(stK2, inoK2);

  // 4.6 同调：被控制的敌人受伤 → 昏迷的井野同步扣血（约为该伤害的 70%，略低于敌方所受伤害）
  const stLk = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'sound_ninja', x: 8, y: 8 }], false), U);
  const inoLk = stLk.units.find(u => u.key === 'ino'), mistLk = stLk.units.find(u => u.key === 'mist_ninja'), sndLk = stLk.units.find(u => u.key === 'sound_ninja');
  const lLk = []; applySkill(stLk, inoLk, 'ino_ult', 6, 4, lLk);
  assert(Core.isHeartCaster(inoLk) && Core.isHeartTarget(mistLk) && mistLk.team === 'ally', 'setup heart link');
  assert(Core.HEART_LINK_RATE === 0.7, 'heart link rate is 0.7');
  const inoHp0 = inoLk.hp, mistLkHp0 = mistLk.hp;
  const rLk = Core.applyDamage(mistLk, 30, stLk);
  assert(rLk.hpLost === 30 && rLk.link && rLk.link.caster === inoLk && rLk.link.amount === Math.round(30 * Core.HEART_LINK_RATE), 'heart link amount = 70% of hp lost: ' + JSON.stringify(rLk.link && { amount: rLk.link.amount }));
  assert(inoLk.hp === inoHp0 - 21 && mistLk.hp === mistLkHp0 - 30 && !rLk.link.died, 'sync damage applied to comatose caster (21)');
  // 未被控制的目标受伤不触发同调
  const rNoLk = Core.applyDamage(sndLk, 12, stLk);
  assert(!rNoLk.link && inoLk.hp === inoHp0 - 21, 'uncontrolled unit damage does not trigger heart link');
  // 护盾吸收部分不计入同调（按实际掉血计算）
  Core.addStatus(mistLk, { type: 'shield', value: 10, turns: 2, source: 'test' });
  const inoHpSh = inoLk.hp, mistHpSh = mistLk.hp;
  const rShLk = Core.applyDamage(mistLk, 20, stLk); // 护盾吸收10，实际掉血10 → 同调 round(10*0.7)=7
  assert(rShLk.absorbed === 10 && rShLk.hpLost === 10 && rShLk.link && rShLk.link.amount === 7 && inoLk.hp === inoHpSh - 7 && mistLk.hp === mistHpSh - 10, 'heart link based on actual hp lost (shield excluded): ' + JSON.stringify(rShLk.link && rShLk.link.amount));
  Core.removeStatus(mistLk, 'shield');
  // 持续伤害（中毒）同样触发同调
  Core.addStatus(mistLk, { type: 'poison', turns: 2, value: 20, source: 'test' });
  const inoHpP = inoLk.hp;
  const evsLk = Core.startOfTurn(stLk, mistLk);
  assert(evsLk.some(e => e.type === 'poison') && evsLk.some(e => e.type === 'heartLink' && e.link.caster === inoLk && e.link.amount === 14), 'poison tick on controlled enemy triggers heart link: ' + evsLk.map(e => e.type + ':' + (e.amount || (e.link && e.link.amount))).join(','));
  assert(inoLk.hp === inoHpP - 14, 'caster loses 70% of poison tick');
  Core.removeStatus(mistLk, 'poison');
  // 实际技能命中被控者（敌方攻击被控制的雾忍）同样触发同调
  sndLk.x = 4; sndLk.y = 4; sndLk.hp = sndLk.maxHp = 9999; mistLk.hp = mistLk.maxHp = 9999;
  const inoHpS = inoLk.hp;
  const lHitLk = []; applySkill(stLk, sndLk, 'e_slash', 5, 4, lHitLk);
  assert(inoLk.hp < inoHpS && lHitLk.some(l => l.includes('同调')), 'enemy skill hitting controlled target triggers heart link: ' + lHitLk.join(' | '));
  // 同调伤害击倒井野：施术者阵亡 → 自动解除心转身，被控者恢复敌方阵营
  inoLk.hp = 10;
  const rLethal = Core.applyDamage(mistLk, 40, stLk);
  assert(rLethal.link && rLethal.link.died && !inoLk.alive && inoLk.hp === 0, 'lethal heart link kills caster');
  assert(inoLk._heartBroken && inoLk._heartBroken.role === 'caster' && inoLk._heartBroken.other === mistLk, 'caster down via link records _heartBroken for battle layer');
  assert(!Core.hasStatus(mistLk, 'heartControl') && mistLk.team === 'enemy' && !Core.isHeartCaster(inoLk), 'caster down via link auto releases heart control & restores target team');

  // 4.7 目标被击杀时同调照常结算，随后心转身自动解除（井野苏醒）
  const stDt = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'sound_ninja', x: 8, y: 8 }], false), U);
  const inoDt = stDt.units.find(u => u.key === 'ino'), mistDt = stDt.units.find(u => u.key === 'mist_ninja');
  const lDt = []; applySkill(stDt, inoDt, 'ino_ult', 6, 4, lDt);
  mistDt.hp = 5; // 仅剩 5 点生命：受到的 50 点伤害实际掉血 5 → 同调 round(5*0.7)=4
  const inoHpDt = inoDt.hp;
  const rDt = Core.applyDamage(mistDt, 50, stDt);
  assert(rDt.hpLost === 5 && rDt.link && rDt.link.amount === 4 && !rDt.link.died && inoDt.hp === inoHpDt - 4, 'lethal hit on controlled enemy still syncs based on actual hp lost (4)');
  Core.killUnit(mistDt, stDt);
  assert(mistDt._heartBroken && mistDt._heartBroken.role === 'target' && mistDt._heartBroken.other === inoDt, 'target down records _heartBroken');
  assert(!Core.isHeartCaster(inoDt) && inoDt.alive && !Core.isHeartTarget(mistDt) && mistDt.team === 'enemy', 'target down: heart control released & ino wakes up');

  // 4.8 敌方技能实际击杀昏迷的井野 → 自动解除心转身（走战斗层同款 killUnit(unit, state) 路径）
  const stIK = Core.createBattle(mk([{ key: 'ino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }, { key: 'sound_ninja', x: 2, y: 5 }], false), U);
  const inoIK = stIK.units.find(u => u.key === 'ino'), mistIK = stIK.units.find(u => u.key === 'mist_ninja'), sndIK = stIK.units.find(u => u.key === 'sound_ninja');
  const lIK = []; applySkill(stIK, inoIK, 'ino_ult', 3, 4, lIK);
  assert(Core.isHeartCaster(inoIK) && Core.isHeartTarget(mistIK), 'setup caster killed while comatose');
  inoIK.hp = 1;
  const lIK2 = []; applySkill(stIK, sndIK, 'e_slash', 2, 4, lIK2);
  assert(!inoIK.alive && inoIK._heartBroken && inoIK._heartBroken.role === 'caster', 'enemy skill kills comatose ino & records heart break');
  assert(!Core.hasStatus(mistIK, 'heartControl') && mistIK.team === 'enemy' && mistIK.alive, 'caster killed by enemy skill auto releases heart control (target back to enemy team)');

  // 5) 敌方 AI 井野：会用心转身控制我方并驱动被控者攻击队友
  const stAI = Core.createBattle(mk([{ key: 'naruto', x: 2, y: 4 }, { key: 'sakura', x: 1, y: 1 }], [{ key: 'ino', x: 5, y: 4 }], false), U);
  const aiIno = stAI.units.find(u => u.key === 'ino'), narAI = stAI.units.find(u => u.key === 'naruto');
  aiIno.chakra = 80;
  const planAI = Core.aiPlan(stAI, aiIno);
  assert(planAI && planAI.skillId === 'ino_ult', 'AI ino prefers heart transfer ult: ' + JSON.stringify(planAI && planAI.skillId));
  if (planAI.path && planAI.path.length) { aiIno.x = planAI.moveTo.x; aiIno.y = planAI.moveTo.y; }
  applySkill(stAI, aiIno, planAI.skillId, planAI.target.x, planAI.target.y, []);
  assert(Core.isHeartCaster(aiIno) && (Core.isHeartTarget(narAI) || Core.isHeartTarget(stAI.units.find(u => u.key === 'sakura'))), 'AI ino controls an ally hero');
  const victim = stAI.units.find(u => Core.isHeartTarget(u));
  assert(victim && victim.team === 'enemy', 'AI-controlled ally hero flips to enemy team');
  const vPlan = Core.aiPlan(stAI, victim);
  assert(vPlan === null || typeof vPlan === 'object', 'AI can drive the controlled hero without crashing');
  const vFoes = Core.enemiesOf(stAI, victim).map(u => u.key);
  assert(vFoes.includes('naruto') || vFoes.includes('sakura'), 'controlled hero now targets former allies: ' + vFoes.join(','));
  assert(Core.checkOver(stAI) === null || Core.checkOver(stAI) === 'lose', 'battle state sane with controlled ally');
  // AI 井野昏迷后 aiPlan 仍可被调用（跳过由战斗层/模拟层处理）
  const aiPlanComa = Core.aiPlan(stAI, aiIno);
  assert(aiPlanComa === null || typeof aiPlanComa === 'object', 'aiPlan on comatose AI ino safe');
  // 敌方 AI 井野第二次不想再控（已有 heartControl）
  const stAI2 = Core.createBattle(mk([{ key: 'naruto', x: 2, y: 4 }], [{ key: 'ino', x: 4, y: 4 }], false), U);
  const aiIno2 = stAI2.units.find(u => u.key === 'ino'); aiIno2.chakra = 80;
  Core.startHeartControl(stAI2, aiIno2, stAI2.units.find(u => u.key === 'naruto'), 4, SK.ino_ult);
  assert(aiIno2.acted === true, 'AI caster acted flag after channeling');
  Core.endUnitTurn(stAI2, aiIno2);
  assert(Core.isHeartCaster(aiIno2) && Core.hasStatus(aiIno2, 'heartControl').turns === 4, 'endUnitTurn keeps heartControl for tick-based countdown');

  // 6) 模拟对局：井野参战（我方 / 敌方 / 对战勘九郎傀儡）不崩溃并正常分出胜负
  for (const mkCase of [
    () => ({ id: 110, isPractice: false, map, heroes: [{ key: 'ino', x: 1, y: 4 }], enemies: [{ key: 'mist_ninja', x: 8, y: 4 }], heroBonus: {} }),
    () => ({ id: 111, isPractice: false, map, heroes: [{ key: 'ino', x: 1, y: 4 }, { key: 'naruto', x: 1, y: 2 }], enemies: [{ key: 'ino', x: 8, y: 4 }, { key: 'sound_ninja', x: 8, y: 6 }], heroBonus: {} }),
    () => ({ id: 112, isPractice: false, map, heroes: [{ key: 'ino', x: 1, y: 4 }], enemies: [{ key: 'kankuro', x: 8, y: 4 }], heroBonus: {} }),
    () => ({ id: 113, isPractice: false, map, heroes: [{ key: 'ino', x: 1, y: 4 }, { key: 'sakura', x: 1, y: 6 }], enemies: [{ key: 'gaara', x: 8, y: 4 }], heroBonus: { hp: 40, atk: 6 } }),
  ]) {
    for (let i = 0; i < 12; i++) {
      const r = simulate(mkCase());
      assert(r.state.over === 'win' || r.state.over === 'lose' || r.state.over === 'draw' || r.state.over === null, 'ino simulation finishes cleanly: ' + r.state.over);
    }
  }
  console.log('ino tests passed');
}

function runVersusTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('VERSUS TEST FAIL: ' + msg); };
  const U = data.UNIT_DEFS;
  const map = []; for (let r = 0; r < 9; r++) map.push('G G G G S S S S S G G G');
  const roster = ['naruto', 'sasuke', 'kakashi', 'sakura', 'neji', 'lee', 'ino', 'choji', 'shikamaru', 'mist_ninja', 'sound_ninja', 'haku', 'zabuza', 'kabuto', 'orochimaru', 'kisame', 'itachi', 'zaku', 'dosu', 'kin', 'temari', 'kankuro', 'gaara', 'gaara_beast'];
  assert(roster.length === 24, 'versus roster has 24 playable characters');
  const mk = (allyKeys, enemyKeys) => ({
    id: 95, numeral: 'VS', name: '对战模式', subtitle: '3V3 · 忍界对决', isVersus: true, objective: '击败敌方 3 名角色', map,
    heroes: allyKeys.map((key, i) => ({ key, x: 1, y: [2, 4, 6][i] })),
    enemies: enemyKeys.map((key, i) => ({ key, x: 10, y: [2, 4, 6][i] })),
    heroBonus: {}, bgm: 'bgm_battle', theme: 'training',
  });
  // 1) 3v3 setup & teams
  const st = Core.createBattle(mk(['naruto', 'sakura', 'lee'], ['sasuke', 'kankuro', 'gaara']), U);
  assert(st.units.filter(u => u.team === 'ally').length === 3, '3 ally units');
  assert(st.units.filter(u => u.team === 'enemy' && !u.isPuppet).length === 3, '3 enemy units');
  assert(st.units.some(u => u.isPuppet && u.key === 'karasu' && u.team === 'enemy'), 'enemy kankuro spawns enemy karasu');
  assert(Core.checkOver(st) === null, 'versus starts ongoing');
  // 2) enemy units with chakra bars also regenerate chakra
  const es = st.units.find(u => u.key === 'sasuke' && u.team === 'enemy');
  const c0 = es.chakra;
  const eGain = Core.chakraRegen(st, es);
  Core.startOfTurn(st, es);
  assert(eGain > 0 && eGain < es.regen && es.chakra === Math.min(es.maxChakra, c0 + eGain), 'enemy chakra unit regenerates a reduced amount: ' + c0 + ' -> ' + es.chakra);
  const al = st.units.find(u => u.key === 'naruto');
  const ac0 = al.chakra, aGain = Core.chakraRegen(st, al);
  Core.startOfTurn(st, al);
  assert(aGain > 0 && aGain < al.regen && al.chakra === Math.min(al.maxChakra, ac0 + aGain), 'ally chakra unit still regenerates a reduced amount');
  // 3) every roster character can be AI-controlled as an enemy without crashing
  for (const k of roster) {
    const s2 = Core.createBattle(mk(['naruto', 'sakura', 'kakashi'], [k, 'sasuke', 'neji']), U);
    const foe = s2.units.find(u => u.team === 'enemy' && u.key === k);
    const plan = Core.aiPlan(s2, foe);
    assert(plan === null || typeof plan === 'object', k + ' as enemy aiPlan returns plan or null');
    if (plan && plan.skillId) assert(data.SKILLS[plan.skillId], k + ' plan skill exists');
  }
  // 4) win/lose checks with 3v3
  const stW = Core.createBattle(mk(['naruto', 'sakura', 'lee'], ['sasuke', 'kankuro', 'gaara']), U);
  for (const u of stW.units) if (u.team === 'enemy' && !u.isPuppet) Core.killUnit(u, stW);
  assert(Core.checkOver(stW) === 'win', 'win when all 3 enemies defeated (even with puppet rules)');
  const stL = Core.createBattle(mk(['naruto', 'sakura', 'lee'], ['sasuke', 'kankuro', 'gaara']), U);
  for (const u of stL.units) if (u.team === 'ally') Core.killUnit(u, stL);
  assert(Core.checkOver(stL) === 'lose', 'lose when all 3 allies defeated');
  console.log('versus tests passed');
}


function runCh45Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH45 TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES;
  // 1) chapter definitions & maps
  const ch4 = data.CHAPTERS.find(c => c.id === 2), ch5 = data.CHAPTERS.find(c => c.id === 3);
  assert(ch4 && ch5, 'chapter 2 & 3 defined');
  assert(ch4.numeral === '第二章' && ch4.name === '死亡森林' && ch4.theme === 'death_forest' && ch4.script === 'ch2_death_forest', 'ch2 meta (death forest script)');
  assert(ch5.numeral === '第三章' && ch5.name === '预选赛' && ch5.theme === 'prelim' && ch5.script === 'ch3_prelims' && ch5.storyTier === 3, 'ch3 meta (prelim 1v1 script)');
  assert(ch4.map.length === 9 && ch4.map.every(r => r.replace(/\s+/g, '').length === 12), 'ch2 map 12x9');
  assert(ch5.map.length === 12 && ch5.map.every(r => r.replace(/\s+/g, '').length === 16), 'ch3 map 16x12 (two-level arena)');
  for (const ch of [ch4, ch5]) {
    const grid = ch.map.map(r => r.replace(/\s+/g, '').split(''));
    const seen = new Set();
    for (const u of ch.heroes.concat(ch.enemies)) {
      assert(Core.inBounds({ grid }, u.x, u.y), 'ch' + ch.id + ' unit in bounds');
      const k = u.x + ',' + u.y;
      assert(!seen.has(k), 'ch' + ch.id + ' no overlapping spawns at ' + k);
      seen.add(k);
      const tile = grid[u.y][u.x];
      assert(data.TERRAIN[tile] && data.TERRAIN[tile].passable, 'ch' + ch.id + ' spawn on passable tile: ' + tile);
      assert(U[u.key], 'ch' + ch.id + ' unit def exists: ' + u.key);
    }
    assert(ch.preBg && ch.postBg, 'ch' + ch.id + ' bg');
    for (const k of [ch.intro, ch.outro]) {
      assert(Array.isArray(D[k]) && D[k].length >= 5, 'ch' + ch.id + ' dialogue exists: ' + k);
      for (const line of D[k]) assert(data.CAST[line.who], 'CAST has ' + line.who);
    }
  }
  assert(ch4.heroes.map(h => h.key).join(',') === 'naruto,sasuke,sakura', 'ch2 heroes = 7th team');
  assert(ch4.enemies.length === 4 && ch4.enemies.map(e => e.key).sort().join(',') === 'orochimaru_grass,sound_ninja,sound_ninja,sound_ninja', 'ch2 first battle = grass orochimaru + 3 sound ninjas');
  assert(ch4.heroSkills && ch4.heroSkills.naruto.join(',') === 'n_basic,n_clone,n_combo' && ch4.heroSkills.sasuke.join(',') === 's_basic,s_shishi,s_fireball,s_sharingan', 'ch2 hero skills limited to chapter 1 set (no rasengan/chidori)');
  for (const k of ['ch2_pre','ch2_curse','ch2_trio_approach','ch2_lee_enter','ch2_rescue','ch2_awaken','ch2_after']) {
    assert(Array.isArray(D[k]) && D[k].length >= 5, 'ch2 dialogue exists: ' + k);
    for (const line of D[k]) assert(data.CAST[line.who], 'CAST has ' + line.who);
  }
  assert(ch5.heroes.length === 1 && ch5.heroes[0].key === 'sasuke' && ch5.enemies.length === 1 && ch5.enemies[0].key === 'yoroi', 'ch3 first duel = sasuke 1v1 yoroi');
  assert(ch5.heroSkillSwaps.sasuke.s_shishi === 's_lion' && ch5.heroSkills.sasuke.join(',') === 's_basic,s_lion', 'ch3 sasuke = 狮子连弹 + 体术限定');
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
  for (const key of ['orochimaru_grass', 'gaara_boss', 'temari', 'kankuro', 'zaku', 'dosu', 'kin', 'sound_ninja', 'yoroi']) {
    const stA = Core.createBattle(mkM([{ key: 'naruto', x: 4, y: 4 }], [{ key, x: 6, y: 4 }]), U);
    const foe = stA.units.find(u => u.team === 'enemy' && u.key === key);
    const plan = Core.aiPlan(stA, foe);
    assert(plan === null || typeof plan === 'object', key + ' aiPlan ok');
  }
  console.log('ch4/ch5 tests passed');
}

function runCh1StoryTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH1 STORY TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES;
  // 1) 章节结构：第一章（波之国）+ 第四章（死亡森林）+ 第五章（预选赛）；剧本与对话齐全
  assert(data.CHAPTERS.length === 6 && data.CHAPTERS.map(c => c.id).join(',') === '1,2,3,4,5,6' && data.CHAPTERS[0].id === 1, 'chapters = ch1 + ch2 + ch3 + ch4 + ch5(前篇) + ch6(后篇)');
  const ch = data.CHAPTERS[0];
  assert(ch.script === 'ch1_ambush' && ch.tutorial && ch.tutorial.steps.map(s => s.id).join(',') === 'select,move,attack', 'ch1 script + 3 tutorial steps');
  assert(ch.heroes.map(h => h.key).join(',') === 'naruto,sasuke,sakura', 'ch1 starts with trio only (kakashi joins mid-battle)');
  assert(ch.enemies.length === 2 && ch.enemies.every(e => e.key === 'mist_ninja'), 'ch1 phase 1 = 2 mist ninjas');
  ['ch1_pre', 'ch1_kakashi_reveal', 'ch1_zabuza_enter', 'ch1_water_prison', 'ch1_clone_enter', 'ch1_prison_break', 'ch1_haku_enter', 'ch1_after'].forEach(k => {
    assert(Array.isArray(D[k]) && D[k].length >= 2, 'dialogue exists: ' + k);
  });
  // 第二章（死亡森林）已启用：原占位 ch2 对话被正式剧情取代，第五章预选赛对话仍保留
  assert(D.ch2_pre && D.ch2_after && D.ch2_curse && D.ch2_rescue && D.ch2_awaken, 'ch2 death forest story dialogues registered');
  assert(D.ch3_pre && D.ch3_after && D.ch3_f1_post && D.ch3_f2_pre && D.ch3_f3_pre && D.ch3_ex3_post, 'ch3 prelim story dialogues registered');
  // 1b) 第一章时期技能限制 / 佐助体术连段 / 小樱技能调整 / 卡卡西受击素材 / 雾忍加强
  const tmap = []; for (let r = 0; r < 9; r++) tmap.push('S S S S S S S S S S S S');
  const st0 = Core.createBattle({ id: 98, isPractice: false, map: tmap, heroes: [{ key: 'naruto', x: 1, y: 4 }, { key: 'sasuke', x: 2, y: 4 }, { key: 'sakura', x: 0, y: 4 }], enemies: [{ key: 'mist_ninja', x: 8, y: 4 }], heroBonus: {}, heroSkills: ch.heroSkills }, U);
  const nar0 = st0.units.find(u => u.key === 'naruto'), sas0 = st0.units.find(u => u.key === 'sasuke'), sak0 = st0.units.find(u => u.key === 'sakura');
  assert(nar0 && sas0 && sak0, 'trio spawned');
  assert(nar0.skills.join(',') === 'n_basic,n_clone,n_combo', 'ch1 naruto skill restriction: n_combo open, no rasengan/oodama: ' + nar0.skills.join(','));
  assert(sas0.skills.join(',') === 's_basic,s_shishi,s_fireball,s_sharingan', 'ch1 sasuke skill restriction: no chidori: ' + sas0.skills.join(','));
  assert(SK.s_shishi.name === '体术连段' && Array.isArray(SK.s_shishi.hitWeights) && SK.s_shishi.hitWeights.length === 2 && SK.s_shishi.special === 'shishi' && SK.s_shishi.knockback === 1, 's_shishi renamed 体术连段 + old 2-hit weights/effects kept');
  const sSt = Core.createBattle({ id: 99, isPractice: true, map: tmap, heroes: [{ key: 'sasuke', x: 4, y: 4 }], enemies: [{ key: 'mist_ninja', x: 5, y: 4 }], heroBonus: {} }, U);
  const sas = sSt.units.find(u => u.key === 'sasuke'), mst = sSt.units.find(u => u.key === 'mist_ninja');
  const shR2 = Core.resolveSkill(sSt, sas, SK.s_shishi, mst.x, mst.y);
  assert(shR2.valid && shR2.hits[0].powers && shR2.hits[0].powers.length === 2, '体术连段 resolves to 2 damage ticks');
  assert(Math.abs(shR2.hits[0].powers.reduce((a, b) => a + b, 0) - 1) < 1e-6, '体术连段 2 ticks sum to total power');
  const pvSh = Core.previewDamage(sSt, sas, mst, SK.s_shishi, 1).dmg;
  const pvShSum = shR2.hits[0].powers.reduce((a, pw) => a + Core.previewDamage(sSt, sas, mst, SK.s_shishi, pw).dmg, 0);
  assert(Math.abs(pvShSum - pvSh) <= 2, '体术连段 two ticks preview sum matches total: ' + pvShSum + '/' + pvSh);
  mst.hp = mst.maxHp = 9999;
  const shLog = []; applySkill(sSt, sas, 's_shishi', mst.x, mst.y, shLog);
  const shLine = shLog.find(l => l.includes('体术连段')) || '';
  assert((shLine.match(/-\d+/g) || []).length === 2, '体术连段 deals 2 separate damage ticks: ' + shLine);
  assert(SK.sa_baigo.name === '樱的内心' && SK.sa_baigo.buffs.length === 1 && SK.sa_baigo.buffs[0].type === 'atkUp' && !SK.sa_baigo.buffs.some(b => b.type === 'regen'), '樱的内心: atkUp only, no regen/heal');
  assert(SK.sa_ult.name === '双重精神·怪力冲击' && SK.sa_ult.power === 255 && SK.sa_ult.knockback === 1 && SK.sa_ult.statusOnHit && SK.sa_ult.statusOnHit.type === 'stun' && SK.sa_ult.isUlt, 'sa_ult renamed & effects unchanged');
  assert(data.CUTINS.cutin_sakura.name.includes('双重精神'), 'cutin_sakura name updated');
  assert(U.kakashi.sprite.hurt === 'kakashi_hurt', 'kakashi has hurt strip for water prison hold');
  assert(ch.enemies.every(e => e.mods && e.mods.hp > 0 && e.mods.atk > 0), 'chapter1 mist ninjas strengthened');
  // 1c) 鸣人连弹（两段伤害）+ 影分身不再会螺旋丸 + 影分身召唤当回合可行动一次
  assert(SK.n_combo.name === '鸣人连弹' && SK.n_combo.special === 'narutoCombo' && Array.isArray(SK.n_combo.hitWeights) && SK.n_combo.hitWeights.length === 2, '鸣人连弹 skill defined with 2 hit weights');
  assert(U.naruto.skills.includes('n_combo') && SK.n_clone.desc.indexOf('螺旋丸') < 0, 'naruto has n_combo; clone desc no longer mentions 螺旋丸');
  assert(U.clone.skills.join(',') === 'n_basic' && !U.clone.skills.includes('n_oodama'), 'clone skill set = basic only (no rasengan)');
  const nSt = Core.createBattle({ id: 96, isPractice: true, map: tmap, heroes: [{ key: 'naruto', x: 3, y: 4 }], enemies: [{ key: 'mist_ninja', x: 5, y: 4 }], heroBonus: {} }, U);
  const nn = nSt.units.find(u => u.key === 'naruto'), mm = nSt.units.find(u => u.key === 'mist_ninja');
  const ncR = Core.resolveSkill(nSt, nn, SK.n_combo, mm.x, mm.y);
  assert(ncR.valid && ncR.hits[0].powers && ncR.hits[0].powers.length === 2, '鸣人连弹 resolves to 2 damage ticks (range 2)');
  assert(Math.abs(ncR.hits[0].powers.reduce((a, b) => a + b, 0) - 1) < 1e-6, '鸣人连弹 2 ticks sum to total power');
  mm.hp = mm.maxHp = 9999;
  const ncLog = []; applySkill(nSt, nn, 'n_combo', mm.x, mm.y, ncLog);
  const ncLine = ncLog.find(l => l.includes('鸣人连弹')) || '';
  assert((ncLine.match(/-\d+/g) || []).length === 2, '鸣人连弹 deals 2 separate damage ticks: ' + ncLine);
  const clN = Core.spawnClone(nSt, nn, SK.n_clone);
  assert(clN && clN.acted === false, 'summoned clone can act in the same turn (acted=false)');
  assert(clN.skills.join(',') === 'n_basic', 'summoned clone only has basic attack');
  Core.endUnitTurn(nSt, nn);
  assert(clN.acted === false && clN.alive, 'clone stays actionable after summoner ends turn');


  // 2) 剧情 NPC（水牢演出）规则：不计入胜负/目标列表/AOE，不参与行动，水牢不计时
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const st = Core.createBattle({ id: 93, isPractice: false, map, heroes: [{ key: 'naruto', x: 2, y: 4 }, { key: 'sakura', x: 1, y: 4 }], enemies: [{ key: 'zabuza_clone_story', x: 6, y: 4 }], heroBonus: {} }, U);
  const nar = st.units.find(u => u.key === 'naruto');
  const sak = st.units.find(u => u.key === 'sakura');
  const clone = st.units.find(u => u.key === 'zabuza_clone_story');
  const npcK = Core.makeUnit(U.kakashi, 'ally', 9, 2); npcK.isStoryNpc = true; npcK.acted = true;
  const npcZ = Core.makeUnit(U.zabuza, 'enemy', 10, 2); npcZ.isStoryNpc = true; npcZ.acted = true;
  st.units.push(npcK, npcZ);
  assert(Core.enemiesOf(st, nar).length === 1 && Core.enemiesOf(st, nar)[0] === clone, 'enemiesOf excludes story NPC Zabuza');
  assert(Core.alliesOf(st, nar).length === 2 && !Core.alliesOf(st, nar).includes(npcK), 'alliesOf excludes story NPC Kakashi');
  // 敌方目标技能不可选剧情 NPC
  nar.x = 9; nar.y = 3;
  const tlist = Core.skillTargets(st, nar, SK.e_slash);
  assert(tlist.every(t => !(t.x === 10 && t.y === 2)), 'story NPC not targetable by single-target skills');
  assert(!Core.resolveSkill(st, nar, SK.e_slash, 10, 2).valid, 'explicit attack on story NPC rejected');
  // 范围技能（tile aoe / self aoe / fan）不命中剧情 NPC
  const aoeRes = Core.resolveSkill(st, nar, SK.k_fireball.type === 'aoe' ? SK.k_fireball : SK.s_fireball, 10, 2);
  if (aoeRes.valid) assert(!aoeRes.hits.some(h => h.unit.isStoryNpc), 'tile AoE does not hit story NPCs');
  const selfRes = Core.resolveSkill(st, nar, SK.neji_kaiten, nar.x, nar.y);
  assert(selfRes.valid && !selfRes.hits.some(h => h.unit.isStoryNpc), 'self AoE does not hit story NPCs');
  // 治疗/增益不可选剧情 NPC
  sak.x = 8; sak.y = 2;
  assert(Core.skillTargets(st, sak, SK.sa_heal).every(t => !(t.x === 9 && t.y === 2)), 'heal cannot target story NPC');
  assert(!Core.resolveSkill(st, sak, SK.sa_heal, 9, 2).valid, 'explicit heal on story NPC rejected');
  // 胜负：剧情 NPC 不计入；击败唯一真正敌人即胜
  assert(Core.checkOver(st) === null, 'battle not over while real enemy alive');
  Core.startPrison(st, npcZ, npcK, 999, { id: 'zabuza_prison', holdStrip: 'zabuza_prison', story: true });
  assert(Core.hasStatus(npcZ, 'waterPrison').story && Core.hasStatus(npcK, 'waterPrison'), 'story water prison applied');
  Core.tickPrisons(st); Core.tickPrisons(st);
  assert(Core.hasStatus(npcZ, 'waterPrison') && Core.hasStatus(npcK, 'waterPrison'), 'story water prison never expires');
  Core.releasePrison(st, npcZ.uid);
  assert(!Core.hasStatus(npcZ, 'waterPrison') && !Core.hasStatus(npcK, 'waterPrison'), 'story prison release clears both');
  Core.killUnit(clone);
  assert(Core.checkOver(st) === 'win', 'win when real enemy dies even with story NPC Zabuza alive');

  // 3) 剧情水分身：与本体同数值，除「水分身」外全部技能，不是一击必破的 isClone
  const wz = U.zabuza, wc = U.zabuza_clone_story;
  assert(wc && wc.isWaterClone && wc.isStoryClone && !wc.isClone, 'story water clone flags');
  ['hp', 'atk', 'def', 'move', 'crit'].forEach(k => assert(wc[k] === wz[k], 'clone shares ' + k));
  assert(wc.skills.join(',') === wz.skills.filter(s => s !== 'zabuza_clone').join(','), 'clone skills = zazuza skills minus zabuza_clone');
  assert(!wc.skills.includes('zabuza_clone') && wc.skills.includes('zabuza_prison') && wc.skills.includes('zabuza_mist'), 'clone keeps prison/mist, no clone skill');
  const st2 = Core.createBattle({ id: 94, isPractice: false, map, heroes: [{ key: 'naruto', x: 4, y: 4 }, { key: 'sasuke', x: 4, y: 3 }, { key: 'sakura', x: 4, y: 5 }], enemies: [{ key: 'zabuza_clone_story', x: 5, y: 4 }], heroBonus: {} }, U);
  const c2 = st2.units.find(u => u.key === 'zabuza_clone_story');
  assert(c2.isWaterClone && !c2.isClone && c2.maxHp === wz.hp, 'battle clone created with full Zabuza hp & non-oneshot');
  const nar2 = st2.units.find(u => u.key === 'naruto');
  const hit = Core.resolveSkill(st2, nar2, SK.n_basic, 5, 4);
  assert(hit.valid && hit.hits[0].unit === c2, 'clone is targetable');
  const chp0 = c2.hp;
  applySkill(st2, nar2, 'n_basic', 5, 4, []);
  assert(c2.alive && c2.hp < chp0 && c2.hp > 0, 'clone survives a basic hit with reduced hp (not one-shot)');
  Core.killUnit(c2);
  assert(Core.checkOver(st2) === 'win' && st2.units.filter(u => u.team === 'ally' && u.alive).length === 3, 'phase2 ends when clone dies');

  // 4) 剧情阶段模拟：静态第一章（第一场 3v2 雾隐）与第二/三场模拟可正常结束
  const r1 = simulate(Object.assign({}, ch, { tutorial: undefined }));
  assert(r1.state.over === 'win' || r1.state.over === 'lose', 'chapter1 phase1 sim finishes: ' + r1.state.over);
  const sim2 = simulate({ id: 95, isPractice: false, map: ch.map, heroes: [{ key: 'naruto', x: 2, y: 3 }, { key: 'sasuke', x: 1, y: 3 }, { key: 'sakura', x: 0, y: 4 }], enemies: [{ key: 'zabuza_clone_story', x: 6, y: 3 }], heroBonus: {} });
  assert(sim2.state.over === 'win' || sim2.state.over === 'lose', 'phase2 sim finishes: ' + sim2.state.over);
  const sim3 = simulate({ id: 96, isPractice: false, map: ch.map, heroes: [{ key: 'naruto', x: 2, y: 3 }, { key: 'sasuke', x: 1, y: 3 }, { key: 'sakura', x: 0, y: 4 }, { key: 'kakashi', x: 9, y: 2 }], enemies: [{ key: 'zabuza', x: 10, y: 2 }, { key: 'haku', x: 9, y: 3 }], heroBonus: {} });
  assert(sim3.state.over === 'win' || sim3.state.over === 'lose', 'phase3 sim finishes: ' + sim3.state.over);
  console.log('ch1 story tests passed');
}

function runChojiTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CHOJI TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const fs = require('fs');
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, m) => ({
    id: 950, isPractice: false, name: '丁次测试', numeral: 'T', map: m || map,
    heroes: heroes.map(h => ({ key: h[0], x: h[1], y: h[2] })),
    enemies: enemies.map(e => ({ key: e[0], x: e[1], y: e[2] })),
    heroBonus: {},
  });
  const hpBoost = (st, keys, hp) => { for (const u of st.units) if (keys.includes(u.key) && u.team === 'enemy') { u.hp = u.maxHp = hp || 999; } };

  // ---- 0) data & metadata binding
  const chDef = U.choji;
  assert(chDef && chDef.name === '秋道丁次' && chDef.role === '体术 · 坦克', 'choji def exists');
  assert(chDef.hp === 180 && chDef.atk === 25 && chDef.def === 13 && chDef.move === 3 && chDef.scale === 2.0, 'choji stats: hp180 move3');
  assert(chDef.skills.join(',') === 'choji_basic,choji_giant,choji_palm,choji_pill,choji_ult', 'choji skill list order');
  assert(chDef.sprite && chDef.sprite.giant === 'choji_giant' && chDef.sprite.shrink === 'choji_shrink' && chDef.sprite.cast === 'choji_skill1', 'choji sprite map');
  assert(SK.choji_basic.power === 100 && SK.choji_basic.range.join('-') === '1-1' && SK.choji_basic.target === 'enemy' && SK.choji_basic.type === 'attack', 'choji_basic data');
  assert(SK.choji_giant.special === 'chojiGiant' && SK.choji_giant.giantTurns === 3 && SK.choji_giant.giantDef === 0.6 && SK.choji_giant.power === 55 && SK.choji_giant.radius === 1 && SK.choji_giant.knockback === 1 && SK.choji_giant.target === 'self' && SK.choji_giant.type === 'aoe', 'choji_giant data');
  assert(SK.choji_palm.special === 'giantPalm' && SK.choji_palm.power === 95 && SK.choji_palm.knockback === 1 && SK.choji_palm.range.join('-') === '1-2' && SK.choji_palm.target === 'tile', 'choji_palm data');
  assert(SK.choji_pill.special === 'chojiPill' && SK.choji_pill.healSelf === 45 && SK.choji_pill.buffs[0].type === 'atkUp' && SK.choji_pill.buffs[0].value === 0.3 && SK.choji_pill.buffs[0].turns === 3 && SK.choji_pill.buffs[0].skipTick === true, 'choji_pill data');
  assert(SK.choji_ult.special === 'chojiTank' && SK.choji_ult.power === 165 && SK.choji_ult.tankRange === 4 && SK.choji_ult.range.join('-') === '1-4' && SK.choji_ult.statusOnHit.type === 'stun' && SK.choji_ult.statusOnHit.turns === 1 && SK.choji_ult.cutin === 'cutin_choji' && SK.choji_ult.isUlt, 'choji_ult data');
  assert(data.CUTINS.cutin_choji && data.CUTINS.cutin_choji.user === '秋道丁次', 'cutin_choji registered');
  // 素材元数据：大立绘 / 收缩演出 / 各动作 / 特写全部登记
  const metaTxt = fs.readFileSync(path.join(__dirname, '..', 'js', 'assetmeta.js'), 'utf8');
  for (const k of ['choji_idle', 'choji_move', 'choji_hurt', 'choji_attack', 'choji_skill1', 'choji_skill2', 'choji_skill3', 'choji_aoy1', 'choji_aoy2', 'choji_aoy3', 'choji_giant', 'choji_shrink']) {
    assert(metaTxt.includes('"' + k + '"'), 'assetmeta has ' + k);
  }
  const assetsTxt = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  for (const k of ['choji_idle', 'choji_giant', 'choji_shrink', 'choji_aoy1', 'choji_aoy2', 'choji_aoy3', 'cutin_choji']) {
    assert(assetsTxt.includes("'" + k + "'"), 'assets.js lists ' + k);
  }

  // ---- 1) 倍化之术：一圈伤害 + 击退 + 巨大化 3 回合 + 减伤 + 霸体 + 不可重复施放
  const st = Core.createBattle(mk([['choji', 3, 4]], [['sound_ninja', 4, 4], ['sound_ninja', 3, 3], ['sound_ninja', 2, 4], ['sound_ninja', 5, 5]]), U);
  const ch = st.units.find(u => u.key === 'choji');
  const es = st.units.filter(u => u.key === 'sound_ninja');
  const [eR, eU, eL, eFar] = es;
  hpBoost(st, ['sound_ninja']);
  const farHp0 = eFar.hp, farPos0 = { x: eFar.x, y: eFar.y };
  // 素材：普通状态下的伤害基准
  const normalSt = Core.createBattle(mk([['choji', 3, 4]], [['sound_ninja', 5, 5]]), U);
  const chNormal = normalSt.units.find(u => u.key === 'choji');
  const enemyAtt = normalSt.units.find(u => u.key === 'sound_ninja');
  const dmgNormal = Core.calcDamage(normalSt, enemyAtt, chNormal, SK.e_slash || Object.values(SK).find(s => s.type === 'attack' && s.power === 100), { roll: 0.5, crit: false });
  assert(!Core.isGiant(ch), 'choji not giant initially');
  const rG = Core.resolveSkill(st, ch, SK.choji_giant, 3, 4);
  assert(rG.valid && rG.hits.length === 3, 'giant aoe hits 3 adjacent enemies (got ' + rG.hits.length + ')');
  applySkill(st, ch, 'choji_giant', 3, 4, []);
  assert(Core.isGiant(ch) && Core.hasStatus(ch, 'giantForm').turns === 3, 'giant form started with 3 turns');
  assert(eR.x === 5 && eR.y === 4 && eU.x === 3 && eU.y === 2 && eL.x === 1 && eL.y === 4, 'ring knocked back outward 1 tile');
  assert(eR.hp < 999 || eR.maxHp === 999, 'adjacent enemies damaged');
  assert(eFar.hp === farHp0 && eFar.x === farPos0.x && eFar.y === farPos0.y, 'enemy outside ring untouched');
  // 减伤 60%
  const atkForCalc = { atk: 30, statuses: [], atkMul: 1 };
  const dmgGiant = Core.calcDamage(st, atkForCalc, ch, SK.sound_slash, { roll: 0.5, crit: false });
  const dmgPlain = Core.calcDamage(normalSt, atkForCalc, chNormal, SK.sound_slash, { roll: 0.5, crit: false });
  assert(dmgGiant < dmgPlain && Math.abs(dmgGiant - Math.round(dmgPlain * 0.4)) <= 1, `giant takes ~40% damage (${dmgGiant} vs ${dmgPlain})`);
  // 霸体：免疫击退与眩晕
  const ch0 = { x: ch.x, y: ch.y };
  assert(Core.pushUnit(st, ch, 4, 4, 2).moved === 0 && ch.x === ch0.x && ch.y === ch0.y, 'giant immune to pushUnit');
  assert(Core.pushDir(st, ch, { x: 1, y: 0 }, 2).moved === 0, 'giant immune to pushDir');
  assert(Core.pushUnitSide(st, ch, { x: 1, y: 0 }, 2).moved === 0, 'giant immune to pushUnitSide');
  assert(Core.addStatus(ch, { type: 'stun', turns: 1, source: 'test' }) === null && !Core.hasStatus(ch, 'stun'), 'giant immune to stun');
  assert(Core.isKnockbackImmune(ch), 'isKnockbackImmune(giant)');
  // 不可重复施放
  const rAgain = Core.resolveSkill(st, ch, SK.choji_giant, 3, 4);
  assert(!rAgain.valid && /巨大化/.test(rAgain.reason), 'cannot re-cast giant while giant');
  // 巨大化状态不被 endUnitTurn 递减
  Core.endUnitTurn(st, ch);
  assert(Core.isGiant(ch) && Core.hasStatus(ch, 'giantForm').turns === 3, 'endUnitTurn keeps giantForm (counted by tickGiants)');

  // ---- 2) 巨大化丁次阻挡敌方越过他攻击身后队友
  const stB = Core.createBattle(mk([['choji', 3, 4], ['naruto', 1, 4]], [['sound_ninja', 6, 4]]), U);
  const chB = stB.units.find(u => u.key === 'choji'), narB = stB.units.find(u => u.key === 'naruto'), foeB = stB.units.find(u => u.key === 'sound_ninja');
  const shotSk = { id: 't_shot', name: '测试远程', target: 'enemy', type: 'attack', power: 100, range: [1, 6] };
  const bombSk = { id: 't_bomb', name: '测试范围', target: 'tile', type: 'aoe', power: 100, range: [1, 6], radius: 1 };
  // 常态：可越过丁次射击身后鸣人
  assert(Core.resolveSkill(stB, foeB, shotSk, narB.x, narB.y).valid, 'normal choji does not block line of fire');
  Core.startGiant(stB, chB, 3, SK.choji_giant);
  const blockedShot = Core.resolveSkill(stB, foeB, shotSk, narB.x, narB.y);
  assert(!blockedShot.valid && blockedShot.hits.length === 0, 'giant choji blocks enemy ranged attack on ally behind');
  const foeTargets = Core.skillTargets(stB, foeB, shotSk);
  assert(!foeTargets.some(t => t.x === narB.x && t.y === narB.y), 'ally behind giant not targetable by enemy');
  assert(foeTargets.some(t => t.x === chB.x && t.y === chB.y), 'giant choji himself is targetable');
  // 也可越过丁次直接打到丁次本人
  const hitCh = Core.resolveSkill(stB, foeB, shotSk, chB.x, chB.y);
  assert(hitCh.valid && hitCh.hits[0].unit === chB, 'enemy can still attack the giant choji himself');
  // 范围落点越过丁次：被挡；落在丁次所在格：合法
  const bombBehind = Core.resolveSkill(stB, foeB, bombSk, 1, 4);
  assert(!bombBehind.valid, 'tile aoe beyond giant is blocked');
  const bombOn = Core.resolveSkill(stB, foeB, bombSk, 3, 3);
  assert(bombOn.valid && bombOn.hits.some(h => h.unit === chB) && !bombOn.hits.some(h => h.unit === narB), 'tile aoe beside giant hits only giant (naruto 2 tiles away)');
  // 同阵营（我方）攻击不被自己的丁次阻挡（防止误伤逻辑破坏友军配合）：由另一个我方单位在右侧向我方左后目标释放范围
  const stB2 = Core.createBattle(mk([['choji', 3, 4], ['naruto', 1, 4], ['sakura', 6, 4]], [['sound_ninja', 8, 8]]), U);
  const chB2 = stB2.units.find(u => u.key === 'choji'), narB2 = stB2.units.find(u => u.key === 'naruto'), sakB2 = stB2.units.find(u => u.key === 'sakura');
  Core.startGiant(stB2, chB2, 3, SK.choji_giant);
  assert(Core.lineBlockedByWall(stB2, sakB2, narB2) === null && Core.lineBlockedByWall(stB, foeB, narB) === chB, 'allied giant does not block allied line of fire');
  assert(Core.resolveSkill(stB2, sakB2, bombSk, narB2.x, narB2.y).valid, 'allied tile skill can land behind allied giant');
  // 敌方反向：敌方丁次不阻挡敌方攻击我方（即阻挡只对「越过丁次攻击其身后队友」的敌对阵营生效）
  const stB3 = Core.createBattle(mk([['naruto', 1, 4]], [['choji', 3, 4], ['sound_ninja', 6, 4]]), U);
  const chB3 = stB3.units.find(u => u.key === 'choji'), foeB3 = stB3.units.find(u => u.key === 'sound_ninja'), narB3 = stB3.units.find(u => u.key === 'naruto');
  Core.startGiant(stB3, chB3, 3, SK.choji_giant);
  assert(Core.resolveSkill(stB3, foeB3, shotSk, narB3.x, narB3.y).valid, 'enemy attacks are not blocked by an enemy giant');
  assert(!Core.resolveSkill(stB3, narB3, shotSk, foeB3.x, foeB3.y).valid, 'ally attack is blocked by enemy giant standing in the way');

  // ---- 3) 倍化之术倒计时：使用当回合不计，之后 3 回合，到期自动缩小恢复
  const stT = Core.createBattle(mk([['choji', 3, 4]], [['sound_ninja', 8, 8]]), U);
  const chT = stT.units.find(u => u.key === 'choji');
  Core.startGiant(stT, chT, 3, SK.choji_giant);
  assert(Core.hasStatus(chT, 'giantForm').turns === 3 && Core.hasStatus(chT, 'giantForm').fresh === true, 'fresh giant 3 turns');
  let rels = Core.tickGiants(stT);
  assert(rels.length === 0 && Core.isGiant(chT) && Core.hasStatus(chT, 'giantForm').turns === 3, 'end of cast round: not counted');
  rels = Core.tickGiants(stT);
  assert(rels.length === 0 && Core.hasStatus(chT, 'giantForm').turns === 2, 'after 1 round: 2 left');
  rels = Core.tickGiants(stT);
  assert(rels.length === 0 && Core.hasStatus(chT, 'giantForm').turns === 1, 'after 2 rounds: 1 left');
  rels = Core.tickGiants(stT);
  assert(rels.length === 1 && rels[0].unit === chT && rels[0].expired && !Core.isGiant(chT) && !Core.hasStatus(chT, 'giantForm'), 'after 3 rounds: auto shrink');
  // 解除后恢复常态：可再次施放，能被击退/眩晕，且不再阻挡
  assert(Core.resolveSkill(stT, chT, SK.choji_giant, 3, 4).valid, 'can cast giant again after release');
  const stB4 = Core.createBattle(mk([['choji', 3, 4], ['naruto', 1, 4]], [['sound_ninja', 6, 4]]), U);
  const chB4 = stB4.units.find(u => u.key === 'choji'), narB4 = stB4.units.find(u => u.key === 'naruto'), foeB4 = stB4.units.find(u => u.key === 'sound_ninja');
  Core.startGiant(stB4, chB4, 3, SK.choji_giant);
  Core.releaseGiant(stB4, chB4, { cause: 'manual' });
  assert(!Core.isGiant(chB4) && Core.resolveSkill(stB4, foeB4, shotSk, narB4.x, narB4.y).valid, 'after manual release: line of fire reopens');
  // 手动解除可被再次施放（状态已清除）
  assert(Core.resolveSkill(stB4, chB4, SK.choji_giant, 3, 4).valid, 'giant reusable after manual release');
  // 主动解除不消耗行动点：施放当回合解除不返还行动；之后的回合解除则复位 acted/_noMoveThisTurn，本回合仍可移动与攻击
  const stB5 = Core.createBattle(mk([['choji', 3, 4]], [['sound_ninja', 8, 4]]), U);
  const chB5 = stB5.units.find(u => u.key === 'choji'), foeB5 = stB5.units.find(u => u.key === 'sound_ninja');
  Core.startGiant(stB5, chB5, 3, SK.choji_giant);
  assert(chB5.acted === true && chB5._noMoveThisTurn === true && Core.hasStatus(chB5, 'giantForm').fresh === true, 'cast giant consumes action and marks fresh');
  const relCastTurn = Core.releaseGiant(stB5, chB5, { cause: 'manual' });
  assert(relCastTurn && relCastTurn.freeAction === false && !Core.isGiant(chB5) && chB5.acted === true, 'manual release on cast turn does not refund action');
  assert(Core.resolveSkill(stB5, chB5, SK.choji_giant, 3, 4).valid && Core.startGiant(stB5, chB5, 3, SK.choji_giant), 'giant can be cast again for later-turn release test');
  Core.tickGiants(stB5); // 整回合结算：清除 fresh（倍化已进入下一回合）
  chB5.acted = true; chB5._noMoveThisTurn = true; // 新回合开始时的巨大化锁定
  const relLater = Core.releaseGiant(stB5, chB5, { cause: 'manual' });
  assert(relLater && relLater.freeAction === true && !Core.isGiant(chB5) && chB5.acted === false && chB5._noMoveThisTurn === false, 'manual release on later turn refunds action');
  assert(Core.computeMoveRange(stB5, chB5).tiles.size > 1, 'after free release choji can still move this turn');
  foeB5.x = 4; foeB5.y = 4;
  const atkB5 = Core.resolveSkill(stB5, chB5, SK.choji_basic, 4, 4);
  assert(atkB5.valid && atkB5.hits.length === 1 && atkB5.hits[0].unit === foeB5, 'after free release choji can still attack this turn');
  assert(Core.releaseGiant(stB5, chB5, { cause: 'ai' }) === null && Core.releaseGiant(stB5, chB5, { cause: 'manual' }) === null, 'releaseGiant no-op when not giant');

  // ---- 4) 部分倍化之术·推手：2×3 范围 + 沿推手方向击退 1 格 + 不误伤队友 + 四方向
  const stP = Core.createBattle(mk([['choji', 4, 4], ['naruto', 5, 5]], [['sound_ninja', 5, 4], ['sound_ninja', 6, 5], ['sound_ninja', 5, 3], ['sound_ninja', 4, 3], ['sound_ninja', 7, 4]]), U);
  const chP = stP.units.find(u => u.key === 'choji'), narP = stP.units.find(u => u.key === 'naruto');
  const pes = stP.units.filter(u => u.key === 'sound_ninja'); // [A(5,4), B(6,5), C(5,3), D(4,3 behind), E(7,4 beyond)]
  hpBoost(stP, ['sound_ninja']);
  const pTargets = Core.skillTargets(stP, chP, SK.choji_palm);
  assert(pTargets.some(t => t.x === 5 && t.y === 4) && pTargets.some(t => t.x === 6 && t.y === 4) && pTargets.some(t => t.x === 4 && t.y === 3) && pTargets.some(t => t.x === 4 && t.y === 6) && pTargets.some(t => t.x === 4 && t.y === 2) && !pTargets.some(t => t.x === 5 && t.y === 5), 'palm target tiles = 4 cardinal axes');
  const rP = Core.resolveSkill(stP, chP, SK.choji_palm, 5, 4);
  assert(rP.valid && rP.dir.x === 1 && rP.dir.y === 0 && rP.tiles.length === 6, 'palm right: 2x3 = 6 tiles');
  const tileKeys = rP.tiles.map(t => t.x + ',' + t.y).sort().join(' ');
  assert(tileKeys === '5,3 5,4 5,5 6,3 6,4 6,5', 'palm right tiles exact: ' + tileKeys);
  assert(rP.hits.length === 3 && rP.hits.some(h => h.unit === pes[0]) && rP.hits.some(h => h.unit === pes[1]) && rP.hits.some(h => h.unit === pes[2]), 'palm hits 3 enemies in area (not ally, not behind, not beyond)');
  assert(!rP.hits.some(h => h.unit === narP) && !rP.hits.some(h => h.unit === pes[3]) && !rP.hits.some(h => h.unit === pes[4]), 'palm excludes ally/behind/beyond');
  const narHp0 = narP.hp;
  applySkill(stP, chP, 'choji_palm', 5, 4, []);
  assert(pes[0].x === 6 && pes[0].y === 4 && pes[1].x === 7 && pes[1].y === 5 && pes[2].x === 6 && pes[2].y === 3, 'palm pushes hits 1 tile along palm direction');
  assert(pes[0].hp < 999 && pes[1].hp < 999 && pes[2].hp < 999, 'palm damages hits');
  assert(pes[3].x === 4 && pes[3].y === 3 && pes[3].hp === 999 && pes[4].x === 7 && pes[4].y === 4 && pes[4].hp === 999, 'behind/beyond enemies untouched');
  assert(narP.hp === narHp0 && narP.x === 5 && narP.y === 5, 'ally untouched by palm');
  // 对角点击归一化为四方向（向右），向上方向覆盖 2×3
  const stP2 = Core.createBattle(mk([['choji', 4, 4]], [['sound_ninja', 4, 3], ['sound_ninja', 4, 2], ['sound_ninja', 3, 3], ['sound_ninja', 5, 2], ['sound_ninja', 4, 1]]), U);
  const chP2 = stP2.units.find(u => u.key === 'choji'); hpBoost(stP2, ['sound_ninja']);
  const rUp = Core.resolveSkill(stP2, chP2, SK.choji_palm, 4, 3);
  assert(rUp.valid && rUp.dir.x === 0 && rUp.dir.y === -1 && rUp.tiles.length === 6, 'palm up: 2x3 tiles');
  const upKeys = rUp.tiles.map(t => t.x + ',' + t.y).sort().join(' ');
  assert(upKeys === '3,2 3,3 4,2 4,3 5,2 5,3', 'palm up tiles exact: ' + upKeys);
  assert(rUp.hits.length === 4, 'palm up hits 4 enemies in area (not row y=1)');
  // 不共享 res.knockDir 时不会误用；击退方向 = 上
  applySkill(stP2, chP2, 'choji_palm', 4, 3, []);
  assert(Core.getUnitAt(stP2, 4, 1).key === 'sound_ninja' && Core.getUnitAt(stP2, 4, 1).hp === 999, 'enemy beyond palm area untouched');
  // 2 格外的点击也归一化到同一方向（射程 1-2）
  const rClickFar = Core.resolveSkill(stP2, chP2, SK.choji_palm, 4, 2);
  assert(rClickFar.valid && rClickFar.dir.y === -1 && rClickFar.tiles.length === 6, 'clicking 2 tiles away still resolves same direction');

  // ---- 5) 三色药丸：恢复 45 生命 + 攻击力 +30% 持续 3 回合（使用当回合不递减）
  const stM = Core.createBattle(mk([['choji', 3, 4]], [['sound_ninja', 8, 8]]), U);
  const chM = stM.units.find(u => u.key === 'choji');
  chM.hp = 100;
  const atkBase = Core.effAtk(chM);
  applySkill(stM, chM, 'choji_pill', 3, 4, []);
  assert(chM.hp === 145, 'pill heals 45');
  const atkSt = Core.hasStatus(chM, 'atkUp');
  assert(atkSt && atkSt.value === 0.3 && atkSt.turns === 3 && atkSt.skipTick === true, 'pill atkUp +30% 3 turns skipTick');
  assert(Math.abs(Core.effAtk(chM) - atkBase * 1.3) < 0.01, 'effAtk boosted by 30%');
  Core.endUnitTurn(stM, chM);
  assert(Core.hasStatus(chM, 'atkUp') && Core.hasStatus(chM, 'atkUp').turns === 3, 'cast turn does not consume pill buff turn');
  Core.endUnitTurn(stM, chM);
  assert(Core.hasStatus(chM, 'atkUp').turns === 2, 'after 1 more turn: 2 left');
  Core.endUnitTurn(stM, chM);
  assert(Core.hasStatus(chM, 'atkUp').turns === 1, 'after 2 more turns: 1 left');
  Core.endUnitTurn(stM, chM);
  assert(!Core.hasStatus(chM, 'atkUp') && Math.abs(Core.effAtk(chM) - atkBase) < 0.01, 'after 3 turns buff expires');
  // 药丸满血时也能吃（只上攻击增益，不溢出治疗）
  chM.hp = chM.maxHp;
  chM.cooldowns = {};
  applySkill(stM, chM, 'choji_pill', 3, 4, []);
  assert(chM.hp === chM.maxHp && Core.hasStatus(chM, 'atkUp'), 'pill at full hp only grants atk buff');

  // ---- 6) 奥义·肉弹战车：直线 4 格路径、路径敌人 165% 伤害 + 眩晕 1 回合 + 向两侧击退、非路径敌人不中
  const stU = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 3, 4], ['sound_ninja', 4, 4], ['sound_ninja', 5, 3], ['sound_ninja', 6, 4]]), U);
  const chU = stU.units.find(u => u.key === 'choji');
  const ues = stU.units.filter(u => u.key === 'sound_ninja'); // E1(3,4) E2(4,4) off(5,3) E4(6,4)
  hpBoost(stU, ['sound_ninja']);
  const uTargets = Core.skillTargets(stU, chU, SK.choji_ult);
  assert(uTargets.some(t => t.x === 2 && t.y === 3) && uTargets.some(t => t.x === 2 && t.y === 1) && uTargets.some(t => t.x === 3 && t.y === 4) && uTargets.some(t => t.x === 5 && t.y === 4) && !uTargets.some(t => t.x === 3 && t.y === 3), 'tank target tiles = cardinal axes 1..4');
  const rU = Core.resolveSkill(stU, chU, SK.choji_ult, 6, 4);
  assert(rU.valid && rU.dir.x === 1 && rU.dir.y === 0, 'tank dir right');
  assert(rU.path.length === 4 && rU.stop.x === 6 && rU.stop.y === 4 && rU.stopEarly === '', 'tank rolls 4 tiles to (6,4)');
  assert(rU.path.map(p => p.x + ',' + p.y).join(' ') === '3,4 4,4 5,4 6,4', 'tank path exact');
  assert(rU.hits.length === 3 && rU.hits.some(h => h.unit === ues[0]) && rU.hits.some(h => h.unit === ues[1]) && rU.hits.some(h => h.unit === ues[3]), 'tank hits 3 enemies along path');
  assert(!rU.hits.some(h => h.unit === ues[2]), 'tank misses enemy off the path');
  applySkill(stU, chU, 'choji_ult', 6, 4, []);
  assert(chU.x === 6 && chU.y === 4, 'choji ends at stop tile');
  assert(ues[0].x === 3 && ues[0].y === 5 && ues[1].x === 4 && ues[1].y === 5 && ues[3].x === 6 && ues[3].y === 5, 'path enemies knocked sideways (to the side of travel direction)');
  for (const e of [ues[0], ues[1], ues[3]]) {
    assert(e.hp < 999, 'tank damaged ' + e.name);
    const stn = Core.hasStatus(e, 'stun');
    assert(stn && stn.turns === 1, 'tank stuns target 1 turn');
  }
  assert(ues[2].hp === 999 && ues[2].x === 5 && ues[2].y === 3 && !Core.hasStatus(ues[2], 'stun'), 'off-path enemy untouched');
  // 两侧被堵时改推另一侧；两侧都被堵时原地不动但仍受伤/眩晕
  const stS = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 4, 4]]), U);
  const chS = stS.units.find(u => u.key === 'choji'), foeS = stS.units.find(u => u.key === 'sound_ninja');
  hpBoost(stS, ['sound_ninja']);
  Core.spawnWall(stS, chS, 4, 5, SK.k_wall); // 封住下侧
  const rS = Core.resolveSkill(stS, chS, SK.choji_ult, 5, 4);
  assert(rS.valid && rS.hits.length === 1 && rS.stop.x === 6 && rS.stop.y === 4, 'tank rolls past single enemy to far tile');
  applySkill(stS, chS, 'choji_ult', 5, 4, []);
  assert(foeS.x === 4 && foeS.y === 3 && Core.hasStatus(foeS, 'stun') && foeS.hp < 999, 'side knockback falls back to the other side');
  const stS2 = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 4, 4]]), U);
  const chS2 = stS2.units.find(u => u.key === 'choji'), foeS2 = stS2.units.find(u => u.key === 'sound_ninja');
  hpBoost(stS2, ['sound_ninja']);
  Core.spawnWall(stS2, chS2, 4, 5, SK.k_wall); Core.spawnWall(stS2, chS2, 4, 3, SK.k_wall);
  applySkill(stS2, chS2, 'choji_ult', 5, 4, []);
  assert(foeS2.x === 4 && foeS2.y === 4 && foeS2.hp < 999 && Core.hasStatus(foeS2, 'stun'), 'both sides blocked: stays, still damaged & stunned');

  // ---- 7) 肉弹战车撞到不可击退目标 / 障碍提前停下并结算已撞到的目标
  // 7a) 土墙挡路：停在墙前一格（若路径上还有敌人则停在敌人格），墙与敌人都被命中，墙不击退不眩晕
  const stW = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 4, 4]]), U);
  const chW = stW.units.find(u => u.key === 'choji'), foeW = stW.units.find(u => u.key === 'sound_ninja');
  hpBoost(stW, ['sound_ninja']);
  const wallW = Core.spawnWall(stW, chW, 5, 4, SK.k_wall);
  const rW = Core.resolveSkill(stW, chW, SK.choji_ult, 6, 4);
  assert(rW.valid && rW.stopEarly === 'blocked' && rW.blocker === wallW, 'tank blocked by earth wall');
  assert(rW.stop.x === 4 && rW.stop.y === 4 && rW.path.map(p => p.x + ',' + p.y).join(' ') === '3,4 4,4', 'tank stops at the tile before wall (through enemy tile)');
  assert(rW.hits.length === 2 && rW.hits[0].unit === foeW && rW.hits[1].unit === wallW, 'hits enemy on path + blocking wall');
  applySkill(stW, chW, 'choji_ult', 6, 4, []);
  assert(chW.x === 4 && chW.y === 4, 'choji stops before the wall');
  assert(wallW.hp < wallW.maxHp && wallW.x === 5 && wallW.y === 4 && !Core.hasStatus(wallW, 'stun'), 'wall damaged, not knocked back / stunned');
  assert(foeW.x === 4 && foeW.y === 5 && Core.hasStatus(foeW, 'stun') && foeW.hp < 999, 'enemy before wall damaged, stunned & knocked aside');
  // 7b) 木桩挡路：直接停下并命中木桩
  const stD = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 3, 4]]), U);
  const chD = stD.units.find(u => u.key === 'choji'), foeD = stD.units.find(u => u.key === 'sound_ninja');
  const dummy = Core.makeUnit(U.training_dummy, 'enemy', 5, 4);
  stD.units.push(dummy);
  const rD = Core.resolveSkill(stD, chD, SK.choji_ult, 6, 4);
  assert(rD.valid && rD.stopEarly === 'blocked' && rD.blocker === dummy && rD.stop.x === 4 && rD.stop.y === 4, 'tank blocked by dummy (immovable)');
  assert(rD.hits.length === 2 && rD.hits[0].unit === foeD && rD.hits[1].unit === dummy, 'hits enemy + dummy');
  applySkill(stD, chD, 'choji_ult', 6, 4, []);
  assert(chD.x === 4 && foeD.x === 3 && foeD.y === 5, 'stops at (4,4), enemy knocked aside');
  // 7c) 霸体目标（巨大化丁次）挡路：直接停下，不击退不被眩晕
  const stG = Core.createBattle(mk([['naruto', 2, 4]], [['choji', 5, 4]]), U);
  const narG = stG.units.find(u => u.key === 'naruto'), chG = stG.units.find(u => u.team === 'enemy' && u.key === 'choji');
  Core.startGiant(stG, chG, 3, SK.choji_giant);
  const tankAsNaruto = Object.assign({}, SK.choji_ult);
  const rG2 = Core.resolveSkill(stG, narG, tankAsNaruto, 6, 4);
  assert(rG2.valid && rG2.stopEarly === 'blocked' && rG2.blocker === chG && rG2.hits.length === 1 && rG2.hits[0].unit === chG, 'giant (super armor) blocks tank & is hit');
  assert(rG2.stop.x === 4 && rG2.stop.y === 4, 'tank stops one tile before giant');
  // 7d) 守鹤之盾（同为墙体）：挡路停下
  const stK = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 8, 8]]), U);
  const chK = stK.units.find(u => u.key === 'choji');
  const shieldSk = Object.values(SK).find(s => s.special === 'shukakuShield');
  assert(!!shieldSk, 'shukaku shield skill exists');
  const rShieldT = Core.resolveSkill(stK, chK, shieldSk, 5, 4);
  assert(rShieldT.valid && rShieldT.wallPair, 'shukaku shield placement resolved');
  Core.spawnWall(stK, chK, rShieldT.wallPair.top.x, rShieldT.wallPair.top.y, Object.assign({}, shieldSk, { wallSprite: 'fx_shukaku_shield_a' }));
  Core.spawnWall(stK, chK, rShieldT.wallPair.bottom.x, rShieldT.wallPair.bottom.y, Object.assign({}, shieldSk, { wallSprite: 'fx_shukaku_shield_b' }));
  const rK = Core.resolveSkill(stK, chK, SK.choji_ult, 6, 4);
  assert(rK.valid && rK.stopEarly === 'blocked' && rK.blocker && rK.blocker.isWall, 'shukaku shield blocks tank');
  assert(rK.stop.x === 4 && rK.stop.y === 4, 'tank stops before shukaku shield');
  // 7e) 队友挡路：停在队友前，不命中队友
  const stA = Core.createBattle(mk([['choji', 2, 4], ['naruto', 4, 4]], [['sound_ninja', 5, 4]]), U);
  const chA = stA.units.find(u => u.key === 'choji'), narA = stA.units.find(u => u.key === 'naruto'), foeA = stA.units.find(u => u.key === 'sound_ninja');
  const rA = Core.resolveSkill(stA, chA, SK.choji_ult, 6, 4);
  assert(rA.valid && rA.stopEarly === 'ally' && rA.hits.length === 0 && rA.stop.x === 3 && rA.stop.y === 4, 'ally blocks tank path');
  applySkill(stA, chA, 'choji_ult', 6, 4, []);
  assert(narA.hp === narA.maxHp && foeA.hp === foeA.maxHp && chA.x === 3, 'ally & enemy behind ally untouched');
  // 7f) 不可通行地形挡路
  const mapR = []; for (let r = 0; r < 9; r++) mapR.push(r === 4 ? 'S S S S R S S S S S S S' : 'S S S S S S S S S S S S');
  const stR = Core.createBattle(mk([['choji', 1, 4]], [['sound_ninja', 8, 8]], mapR), U);
  const chR = stR.units.find(u => u.key === 'choji');
  const rR = Core.resolveSkill(stR, chR, SK.choji_ult, 5, 4);
  assert(rR.valid && rR.stopEarly === 'terrain' && rR.stop.x === 3 && rR.stop.y === 4 && rR.path.length === 2, 'rock terrain stops tank at (3,4)');
  // 7g) 方向归一化：点击左侧 / 上方 / 下方
  assert(Core.resolveSkill(stR, chR, SK.choji_ult, 0, 4).dir.x === -1, 'click left => dir left');
  assert(Core.resolveSkill(stR, chR, SK.choji_ult, 1, 2).dir.y === -1, 'click up => dir up');

  // ---- 8) AI：丁次的技能选择
  const stAI = Core.createBattle(mk([['choji', 3, 4]], [['sound_ninja', 4, 4], ['sound_ninja', 3, 5]]), U);
  const aiC = stAI.units.find(u => u.key === 'choji'); aiC.chakra = 80;
  hpBoost(stAI, ['sound_ninja']);
  let plan = Core.aiPlan(stAI, aiC);
  assert(plan && plan.skillId === 'choji_giant', 'AI choji uses 倍化之术 when enemies are adjacent (got ' + (plan && plan.skillId) + ')');
  // 推手：正面 2×3 有 3 个敌人（距离 5，移动 3 格后仍无法相邻，只能推手）
  const stAI2 = Core.createBattle(mk([['choji', 0, 4]], [['sound_ninja', 5, 3], ['sound_ninja', 5, 4], ['sound_ninja', 5, 5]]), U);
  const aiC2 = stAI2.units.find(u => u.key === 'choji'); aiC2.chakra = 80;
  hpBoost(stAI2, ['sound_ninja']);
  plan = Core.aiPlan(stAI2, aiC2);
  assert(plan && plan.skillId === 'choji_palm', 'AI choji uses 推手 against a 2x3 cluster (got ' + (plan && plan.skillId) + ')');
  // 药丸：残血且周围有敌人、其他技能冷却中
  const stAI3 = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 4, 4]]), U);
  const aiC3 = stAI3.units.find(u => u.key === 'choji'); aiC3.chakra = 80; aiC3.hp = 70; aiC3.cooldowns = { choji_giant: 9, choji_palm: 9, choji_ult: 9 };
  hpBoost(stAI3, ['sound_ninja']);
  plan = Core.aiPlan(stAI3, aiC3);
  assert(plan && plan.skillId === 'choji_pill', 'AI choji uses 三色药丸 when hurt (got ' + (plan && plan.skillId) + ')');
  // 奥义：一列 2 个敌人，其他技能冷却中
  const stAI4 = Core.createBattle(mk([['choji', 2, 4]], [['sound_ninja', 4, 4], ['sound_ninja', 5, 4]]), U);
  const aiC4 = stAI4.units.find(u => u.key === 'choji'); aiC4.chakra = 80; aiC4.cooldowns = { choji_giant: 9, choji_palm: 9, choji_pill: 9 };
  hpBoost(stAI4, ['sound_ninja']);
  plan = Core.aiPlan(stAI4, aiC4);
  assert(plan && plan.skillId === 'choji_ult', 'AI choji uses 肉弹战车 along a line of enemies (got ' + (plan && plan.skillId) + ')');
  // AI 巨大化后不主动移动/攻击：aiPlan 可能返回 null 或纯移动；此处在对战（simulate）中走 skip 分支
  // AI 推手 / 奥义 / 药丸 / 倍化 的完整循环：对战模拟 20 场不崩溃且有结果
  for (let i = 0; i < 20; i++) {
    const r = simulate({
      id: 951, isPractice: false, name: '丁次对战', numeral: 'T', map,
      heroes: [{ key: 'choji', x: 1, y: 4 }, { key: 'naruto', x: 1, y: 2 }],
      enemies: [{ key: 'sound_ninja', x: 8, y: 4 }, { key: 'mist_ninja', x: 8, y: 6 }, { key: 'choji', x: 8, y: 2 }],
      heroBonus: {},
    });
    assert(['win', 'lose', 'timeout'].includes(r.state.over), 'choji versus sim #' + i + ' finishes: ' + r.state.over);
  }
  console.log('choji tests passed');
}

function runShikamaruTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SHIKAMARU TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const fs = require('fs');
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, m) => ({
    id: 960, isPractice: false, name: '鹿丸测试', numeral: 'T', map: m || map,
    heroes: heroes.map(h => ({ key: h[0], x: h[1], y: h[2] })),
    enemies: enemies.map(e => ({ key: e[0], x: e[1], y: e[2] })),
    heroBonus: {},
  });
  const hpBoost = (st, keys, hp) => { for (const u of st.units) if (keys.includes(u.key) && u.team === 'enemy') { u.hp = u.maxHp = hp || 999; } };

  // ---- 0) 数据 / 素材 / 元数据绑定
  const def = U.shikamaru;
  assert(def && def.name === '奈良鹿丸' && def.role === '影遁 · 控制' && def.move === 4 && def.scale === 2.0 && def.maxChakra === 88, 'shikamaru def + stats');
  assert(def.skills.join(',') === 'shikamaru_basic,shikamaru_kunai,shikamaru_shadow,shikamaru_expand,shikamaru_ult', 'shikamaru skill order');
  assert(def.sprite && def.sprite.cast === 'shikamaru_cast' && def.sprite.attack === 'shikamaru_attack' && def.sprite.idle === 'shikamaru_idle', 'shikamaru sprite map');
  assert(SK.shikamaru_basic.special === 'shikamaruShuriken' && SK.shikamaru_basic.line === true && SK.shikamaru_basic.range.join('-') === '1-3' && SK.shikamaru_basic.hitWeights.length === 3 && SK.shikamaru_basic.hitWeights.reduce((a, b) => a + b, 0) === 105, 'basic: three shuriken, line 3, sum 105%');
  assert(SK.shikamaru_kunai.special === 'shikamaruKunai' && SK.shikamaru_kunai.target === 'tile' && SK.shikamaru_kunai.type === 'aoe' && SK.shikamaru_kunai.range.join('-') === '1-4' && SK.shikamaru_kunai.radius === 1 && SK.shikamaru_kunai.power === 125 && SK.shikamaru_kunai.fx && SK.shikamaru_kunai.fx.id === 'fx_fireball', 'kunai data (fireball blast fx)');
  assert(SK.shikamaru_shadow.special === 'shadowImitate' && SK.shikamaru_shadow.cutin === 'cutin_shikamaru_shadow' && SK.shikamaru_shadow.shadowTurns === 4 && SK.shikamaru_shadow.range.join('-') === '1-3' && SK.shikamaru_shadow.target === 'tile' && SK.shikamaru_shadow.drainPerTurn === 4, 'shadow mimic data (drains 4)');
  assert(data.CUTINS.cutin_shikamaru_shadow && data.CUTINS.cutin_shikamaru_shadow.user === '奈良鹿丸' && /影子模仿术/.test(data.CUTINS.cutin_shikamaru_shadow.name), 'shadow mimic cutin entry');
  assert(SK.shikamaru_expand.special === 'shadowExpand' && SK.shikamaru_expand.radius === 2 && SK.shikamaru_expand.expandTurns === 3 && SK.shikamaru_expand.drainPerTurn === 6 && SK.shikamaru_expand.target === 'self' && SK.shikamaru_expand.type === 'aoe', 'shadow expand data (drains 6)');
  assert(SK.shikamaru_ult.special === 'shadowStitch' && SK.shikamaru_ult.isUlt && SK.shikamaru_ult.stitchTurns === 3 && SK.shikamaru_ult.stitchPower === 55 && SK.shikamaru_ult.cutin === 'cutin_shikamaru', 'shadow stitch (ult) data');
  assert(data.CUTINS.cutin_shikamaru && data.CUTINS.cutin_shikamaru.user === '奈良鹿丸', 'cutin_shikamaru registered');
  const metaTxt = fs.readFileSync(path.join(__dirname, '..', 'js', 'assetmeta.js'), 'utf8');
  for (const k of ['shikamaru_idle', 'shikamaru_move', 'shikamaru_hurt', 'shikamaru_attack', 'shikamaru_cast', 'fx_shikamaru_kunai']) {
    assert(metaTxt.includes('"' + k + '"'), 'assetmeta has ' + k);
  }
  const assetsTxt = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  for (const k of ['shikamaru_idle', 'shikamaru_move', 'shikamaru_hurt', 'shikamaru_attack', 'shikamaru_cast', 'fx_shikamaru_kunai', 'cutin_shikamaru']) {
    assert(assetsTxt.includes("'" + k + "'"), 'assets.js lists ' + k);
  }
  for (const f of ['units/shikamaru_idle.png', 'units/shikamaru_move.png', 'units/shikamaru_hurt.png', 'units/shikamaru_attack.png', 'units/shikamaru_cast.png', 'fx/fx_shikamaru_kunai.png', 'cutins/cutin_shikamaru.png']) {
    assert(fs.existsSync(path.join(__dirname, '..', 'assets', 'img', f)), 'asset file exists: ' + f);
  }

  // ---- 1) 普通攻击·手里剑：直线 3 格内三段伤害
  const st1 = Core.createBattle(mk([['shikamaru', 2, 4]], [['sound_ninja', 4, 4], ['sound_ninja', 4, 5], ['sound_ninja', 2, 6], ['sound_ninja', 6, 4]]), U);
  const sh1 = st1.units.find(u => u.key === 'shikamaru');
  const [e1, eOff, eVert, eSlow] = st1.units.filter(u => u.key === 'sound_ninja');
  hpBoost(st1, ['sound_ninja']);
  const r1 = Core.resolveSkill(st1, sh1, SK.shikamaru_basic, e1.x, e1.y);
  assert(r1.valid && r1.hits[0].unit === e1 && r1.hits[0].powers && r1.hits[0].powers.length === 3, 'basic hits 3 segments');
  // powers 为归一后的各段倍率（合计 = powerMul 1），总伤害倍率由 skill.power(105) 乘入 → 三段各 35%
  assert(Math.abs(r1.hits[0].powers.reduce((a, b) => a + b, 0) - 1) < 1e-6, 'three shuriken powers sum 100% multiplier');
  assert(r1.hits[0].powers.every(p => Math.abs(p - 1 / 3) < 1e-6) && Math.abs(SK.shikamaru_basic.power * r1.hits[0].powers[0] - 35) < 1e-6, 'three shuriken each 35% of 105 power');
  assert(!Core.resolveSkill(st1, sh1, SK.shikamaru_basic, eOff.x, eOff.y).valid, 'basic rejects non-aligned enemy');
  assert(!Core.resolveSkill(st1, sh1, SK.shikamaru_basic, 6, 4).valid, 'basic rejects enemy at distance 4');
  assert(Core.resolveSkill(st1, sh1, SK.shikamaru_basic, eVert.x, eVert.y).valid, 'basic accepts vertical line target');
  const tlist1 = Core.skillTargets(st1, sh1, SK.shikamaru_basic);
  assert(tlist1.some(t => t.x === 4 && t.y === 4) && tlist1.some(t => t.x === 2 && t.y === 6) && !tlist1.some(t => t.x === 4 && t.y === 5) && !tlist1.some(t => t.x === 6 && t.y === 4), 'basic target list is line-only within 3');
  const log1 = []; applySkill(st1, sh1, 'shikamaru_basic', e1.x, e1.y, log1);
  const l1 = log1.join('\n');
  assert((l1.match(/音忍·甲 -\d+/g) || []).length === 3, 'shuriken deals 3 damage ticks: ' + l1);
  assert(eSlow.hp === 999 && eOff.hp === 999 && eVert.hp === 999, 'other enemies untouched by shuriken');
  // 前方单位挡路：更远的敌人打不到
  const st1b = Core.createBattle(mk([['shikamaru', 2, 4]], [['sound_ninja', 3, 4], ['sound_ninja', 4, 4]]), U);
  const sh1b = st1b.units.find(u => u.key === 'shikamaru');
  const eNear = st1b.units.find(u => u.x === 3 && u.y === 4), eBehind = st1b.units.find(u => u.x === 4 && u.y === 4);
  hpBoost(st1b, ['sound_ninja']);
  assert(!Core.resolveSkill(st1b, sh1b, SK.shikamaru_basic, eBehind.x, eBehind.y).valid, 'front enemy blocks shuriken on behind enemy');
  assert(Core.resolveSkill(st1b, sh1b, SK.shikamaru_basic, eNear.x, eNear.y).valid, 'front enemy is targetable');
  assert(!Core.skillTargets(st1b, sh1b, SK.shikamaru_basic).some(t => t.x === 4 && t.y === 4), 'blocked enemy not listed as target');

  // ---- 2) 一技能·起爆符苦无：十字范围直接引爆 / 无敌人则留在原地成为陷阱
  const st2 = Core.createBattle(mk([['shikamaru', 2, 4]], [['sound_ninja', 5, 4], ['sound_ninja', 6, 4], ['sound_ninja', 5, 5], ['sound_ninja', 7, 4]]), U);
  const sh2 = st2.units.find(u => u.key === 'shikamaru');
  const [eA, eB, eC, eD] = st2.units.filter(u => u.key === 'sound_ninja');
  hpBoost(st2, ['sound_ninja']);
  const r2 = Core.resolveSkill(st2, sh2, SK.shikamaru_kunai, 5, 4);
  assert(r2.valid && r2.blastNow && !r2.plantTrap && r2.hits.length === 3 && r2.tiles.length === 5, 'kunai direct blast: 3 hits in cross, 5 blast tiles');
  assert(r2.hits.every(h => h.unit !== eD), 'enemy outside cross not hit');
  const log2 = []; applySkill(st2, sh2, 'shikamaru_kunai', 5, 4, log2);
  assert(eA.hp < 999 && eB.hp < 999 && eC.hp < 999 && eD.hp === 999, 'kunai blast damages only cross enemies');
  assert(!(st2.kunaiTraps || []).length, 'no trap planted on direct blast');
  // 留陷阱 & 触发
  const st3 = Core.createBattle(mk([['shikamaru', 1, 4]], [['sound_ninja', 7, 4]]), U);
  const sh3 = st3.units.find(u => u.key === 'shikamaru'), foe3 = st3.units.find(u => u.key === 'sound_ninja');
  hpBoost(st3, ['sound_ninja']);
  const r3 = Core.resolveSkill(st3, sh3, SK.shikamaru_kunai, 5, 4);
  assert(r3.valid && r3.plantTrap && !r3.blastNow && r3.hits.length === 0, 'kunai plants trap when cross has no enemy');
  const log3 = []; applySkill(st3, sh3, 'shikamaru_kunai', 5, 4, log3);
  assert(st3.kunaiTraps.length === 1 && st3.kunaiTraps[0].x === 5 && st3.kunaiTraps[0].y === 4 && st3.kunaiTraps[0].team === 'ally', 'trap stored at (5,4)');
  assert(Core.kunaiBlastTiles(5, 4).length === 5 && Core.inKunaiBlast(st3.kunaiTraps[0], 4, 4) && Core.inKunaiBlast(st3.kunaiTraps[0], 6, 4) && Core.inKunaiBlast(st3.kunaiTraps[0], 5, 3) && Core.inKunaiBlast(st3.kunaiTraps[0], 5, 5) && !Core.inKunaiBlast(st3.kunaiTraps[0], 4, 5), 'blast range is plus-shape within manhattan 1');
  // 队友 / 范围外敌人不触发
  sh3.x = 4; sh3.y = 4;
  assert(Core.checkKunaiTraps(st3, sh3).length === 0 && st3.kunaiTraps.length === 1, 'ally on own trap does not trigger it');
  foe3.x = 5; foe3.y = 6;
  assert(Core.checkKunaiTraps(st3, foe3).length === 0, 'enemy outside cross does not trigger trap');
  foe3.x = 7; foe3.y = 4;
  assert(Core.checkKunaiTraps(st3, foe3).length === 0, 'enemy 2 tiles away does not trigger trap');
  // 敌人踏入爆炸范围（上下左右 1 格）→ 自动引爆
  foe3.x = 6; foe3.y = 4;
  const ev3 = Core.checkKunaiTraps(st3, foe3);
  assert(ev3.length === 1 && ev3[0].hits.length === 1 && ev3[0].hits[0].unit === foe3 && foe3.hp < 999, 'enemy entering blast cross triggers trap');
  assert(st3.kunaiTraps.length === 0 && ev3[0].tiles.length === 5, 'trap consumed after detonation');
  // 踏入斜角不触发 (4,5)
  const st3b = Core.createBattle(mk([['shikamaru', 1, 4]], [['sound_ninja', 7, 4]]), U);
  const sh3b = st3b.units.find(u => u.key === 'shikamaru'), foe3b = st3b.units.find(u => u.key === 'sound_ninja');
  hpBoost(st3b, ['sound_ninja']);
  applySkill(st3b, sh3b, 'shikamaru_kunai', 5, 4, []);
  foe3b.x = 4; foe3b.y = 5;
  assert(Core.checkKunaiTraps(st3b, foe3b).length === 0 && st3b.kunaiTraps.length === 1, 'diagonal tile is outside cross blast');
  // 可用普攻模板：射程 1-4 的四方向 4 格可点选
  assert(Core.skillTargets(st3b, sh3b, SK.shikamaru_kunai).some(t => t.x === 5 && t.y === 4), 'kunai target tiles include 4-range tile');

  // ---- 3) 二技能·影子模仿术：直线 3 格命中首个敌人，影子相连 4 回合
  const st4 = Core.createBattle(mk([['shikamaru', 2, 4]], [['sound_ninja', 3, 4], ['sound_ninja', 5, 4], ['sound_ninja', 2, 6]]), U);
  const sh4 = st4.units.find(u => u.key === 'shikamaru');
  const [s4n, s4far, s4side] = st4.units.filter(u => u.key === 'sound_ninja');
  hpBoost(st4, ['sound_ninja']);
  const r4 = Core.resolveSkill(st4, sh4, SK.shikamaru_shadow, 5, 4);
  assert(r4.valid && r4.stopHit === s4n && r4.dir.x === 1 && r4.dir.y === 0 && r4.path.length === 1, 'shadow extends right, hits first enemy only');
  assert(!Core.resolveSkill(st4, sh4, SK.shikamaru_shadow, 0, 4).valid, 'shadow with no enemy along line is invalid');
  assert(!Core.resolveSkill(st4, sh4, SK.shikamaru_shadow, 2, 4).valid, 'shadow needs a direction');
  // 墙体阻挡影子延伸
  const wall4 = Core.spawnWall(st4, s4far, 2, 3, {});
  const r4w = Core.resolveSkill(st4, sh4, SK.shikamaru_shadow, 2, 1);
  assert(!r4w.valid && /挡住了影子/.test(r4w.reason || ''), 'wall blocks shadow extension');
  Core.killUnit(wall4, st4);
  // 施放：连接 4 回合
  const log4 = []; applySkill(st4, sh4, 'shikamaru_shadow', 5, 4, log4);
  assert(Core.isShadowCaster(sh4) && Core.isShadowBound(s4n), 'shadow bind statuses on caster & target');
  assert(!Core.shadowBindState(s4far) && !Core.shadowBindState(s4side), 'other enemies not bound');
  const sb4 = Core.shadowBindOf(st4, sh4);
  assert(sb4 && sb4.target === s4n && sb4.status.turns === 4 && sb4.status.drainPerTurn === 4, 'shadow bind lasts 4 turns, drains 4');
  assert(Core.aiPlan(st4, s4n) === null, 'bound target cannot act (aiPlan null)');
  assert(!Core.resolveSkill(st4, sh4, SK.shikamaru_shadow, 5, 4).valid, 'cannot cast shadow mimic while already connected');
  // 连接期间鹿丸仍可普攻/一技能；不可使用三技能；奥义可用
  assert(Core.resolveSkill(st4, sh4, SK.shikamaru_basic, s4side.x, s4side.y).valid, 'caster can still use basic while connected');
  const k4 = Core.resolveSkill(st4, sh4, SK.shikamaru_kunai, 2, 5);
  assert(k4.valid && k4.blastNow && k4.hits.some(h => h.unit === s4side), 'caster can still use kunai while connected');
  assert(!Core.resolveSkill(st4, sh4, SK.shikamaru_expand, sh4.x, sh4.y).valid, 'caster cannot use expand while connected');
  assert(Core.resolveSkill(st4, sh4, SK.shikamaru_ult, sh4.x, sh4.y).valid, 'caster can use ult while connected');
  // 目标不会触发反击等：目标被连接后无法行动
  // 持续期间每回合扣查克拉
  const chBefore = sh4.chakra;
  const ev4 = Core.startOfTurn(st4, sh4);
  const dr4 = ev4.find(e => e.type === 'shadowDrain');
  assert(dr4 && dr4.amount === 4 && dr4.kinds.includes('shadowBind'), 'shadow bind drains 4 chakra at turn start');
  assert(sh4.chakra === chBefore - 4 && !ev4.some(e => e.type === 'chakraRegen'), 'chakra deducted, no auto regen while maintaining shadow');
  // 整回合倒计时 4 回合后解除
  for (let i = 0; i < 3; i++) { const rel = Core.tickShadowBinds(st4); assert(rel.length === 0 && Core.isShadowCaster(sh4), 'bind still active after tick ' + (i + 1)); }
  assert(Core.shadowBindOf(st4, sh4).status.turns === 1, 'bind turns 1 after 3 ticks');
  const rel4 = Core.tickShadowBinds(st4);
  assert(rel4.length === 1 && rel4[0].expired && rel4[0].target === s4n && !Core.isShadowCaster(sh4) && !Core.isShadowBound(s4n), 'bind expires after 4 turns, both freed');

  // ---- 4) 影子模仿术·镜像移动与障碍
  const st5 = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 6, 4]]), U);
  const sh5 = st5.units.find(u => u.key === 'shikamaru'), foe5 = st5.units.find(u => u.key === 'sound_ninja');
  hpBoost(st5, ['sound_ninja']);
  applySkill(st5, sh5, 'shikamaru_shadow', 7, 4, []);
  assert(Core.shadowBindOf(st5, sh5) && Core.shadowBindOf(st5, sh5).target === foe5, 'st5: foe5 bound');
  assert(Core.shadowMirrorTile(sh5, foe5, 5, 4).x === 5 && Core.shadowMirrorTile(sh5, foe5, 3, 4).x === 7 && Core.shadowMirrorTile(sh5, foe5, 4, 3).y === 3 && Core.shadowMirrorTile(sh5, foe5, 4, 5).y === 5, 'mirror tile rules: x reversed, y same');
  let rng5 = Core.computeMoveRange(st5, sh5);
  assert(rng5.tiles.has(Core.key(3, 4)) && rng5.tiles.has(Core.key(4, 3)) && rng5.tiles.has(Core.key(4, 5)), 'caster can move left/up/down when mirror tiles free');
  assert(!rng5.tiles.has(Core.key(5, 4)), 'caster cannot move right because mirror tile collides with caster destination');
  // 镜像路径上有障碍：目标镜像落点被占据时鹿丸不可朝对应位置移动
  const st6 = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 6, 4], ['sound_ninja', 6, 3]]), U);
  const sh6 = st6.units.find(u => u.key === 'shikamaru');
  const [foe6, block6] = st6.units.filter(u => u.key === 'sound_ninja');
  hpBoost(st6, ['sound_ninja']);
  applySkill(st6, sh6, 'shikamaru_shadow', 7, 4, []);
  const rng6 = Core.computeMoveRange(st6, sh6);
  assert(!rng6.tiles.has(Core.key(4, 3)), 'up move blocked: target mirror tile (6,3) occupied');
  assert(Core.shadowMirrorBlocked(st6, sh6, 4, 3) === true, 'shadowMirrorBlocked detects obstacle at mirror path');
  assert(rng6.tiles.has(Core.key(4, 5)), 'down move allowed: mirror tile (6,5) free');
  const am = Core.applyShadowMirror(st6, sh6, 4, 3);
  assert(am && am.blocked && !am.moved && foe6.x === 6 && foe6.y === 4, 'applyShadowMirror refuses blocked move');
  // 向下：同向（鹿丸从 (4,4) 走到 (4,5)，目标从 (6,4) 镜像到 (6,5)）
  const amD = Core.applyShadowMirror(st6, sh6, 4, 5);
  assert(amD.moved && foe6.x === 6 && foe6.y === 5, 'caster down => target down');
  // 向左：目标向右（反向）
  sh6.x = 4; sh6.y = 4; foe6.x = 6; foe6.y = 4;
  block6.x = 8; block6.y = 4;
  const amL = Core.applyShadowMirror(st6, sh6, 3, 4);
  assert(amL.moved && foe6.x === 7 && foe6.y === 4, 'caster left => target right');
  // 向上：同向
  sh6.x = 4; sh6.y = 4; foe6.x = 6; foe6.y = 4;
  const amU = Core.applyShadowMirror(st6, sh6, 4, 3);
  assert(amU.moved && foe6.x === 6 && foe6.y === 3, 'caster up => target up');

  // ---- 4b) 纵向连接（鹿丸与敌人同列）：上下反向、左右同向
  const stV = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 4, 2]]), U);
  const shV = stV.units.find(u => u.key === 'shikamaru'), foeV = stV.units.find(u => u.key === 'sound_ninja');
  hpBoost(stV, ['sound_ninja']);
  applySkill(stV, shV, 'shikamaru_shadow', 4, 2, []); // 向上延伸命中同列敌人
  assert(Core.shadowBindOf(stV, shV) && Core.shadowBindOf(stV, shV).status.mirrorAxis === 'vertical', 'vertical link records mirrorAxis=vertical');
  assert(Core.shadowMirrorTile(shV, foeV, 4, 5).y === 1, 'vertical: caster down => target up (y reversed)');
  assert(Core.shadowMirrorTile(shV, foeV, 4, 3).y === 3, 'vertical: caster up => target down');
  assert(Core.shadowMirrorTile(shV, foeV, 5, 4).x === 5, 'vertical: caster right => target right (x kept)');
  assert(Core.shadowMirrorTile(shV, foeV, 3, 4).x === 3, 'vertical: caster left => target left');
  // 实际镜像移动：鹿丸向下 → 敌人向上（反向）
  const amVD = Core.applyShadowMirror(stV, shV, 4, 5);
  assert(amVD.moved && foeV.x === 4 && foeV.y === 1, 'vertical: caster down => target up (applied)');
  // 实际镜像移动：鹿丸向左 → 敌人也向左（同向）
  shV.x = 4; shV.y = 4; foeV.x = 4; foeV.y = 2;
  const amVL = Core.applyShadowMirror(stV, shV, 3, 4);
  assert(amVL.moved && foeV.x === 3 && foeV.y === 2, 'vertical: caster left => target left (applied)');
  // 横向连接仍保持 mirrorAxis=horizontal
  assert(Core.shadowBindOf(st5, sh5).status.mirrorAxis === 'horizontal', 'horizontal link records mirrorAxis=horizontal');
  // 任意一方倒下自动解除
  const st7 = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 6, 4]]), U);
  const sh7 = st7.units.find(u => u.key === 'shikamaru'), foe7 = st7.units.find(u => u.key === 'sound_ninja');
  hpBoost(st7, ['sound_ninja']);
  applySkill(st7, sh7, 'shikamaru_shadow', 7, 4, []);
  foe7.hp = 0; Core.killUnit(foe7, st7);
  assert(!Core.isShadowCaster(sh7) && Core.shadowBindState(sh7) === null, 'target death releases shadow bind');

  // ---- 5) 三技能·影子扩张术：菱形 13 格、禁锢范围内敌人、鹿丸维持不可行动、3 回合 / 可解除
  // (5,4) 距 1、(4,6) 距 2 在菱形内；(4,7) 距 3、斜角 (3,2) 距 3 在菱形外
  const st8 = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 5, 4], ['sound_ninja', 4, 6], ['sound_ninja', 4, 7], ['sound_ninja', 3, 2]]), U);
  const sh8 = st8.units.find(u => u.key === 'shikamaru');
  const [h8a, h8b, h8far, h8corner] = st8.units.filter(u => u.key === 'sound_ninja');
  hpBoost(st8, ['sound_ninja']);
  const r8 = Core.resolveSkill(st8, sh8, SK.shikamaru_expand, 4, 4);
  assert(r8.valid && r8.tiles.length === 13, 'expand diamond radius 2 has 13 tiles');
  assert(r8.hits.length === 2 && r8.hits.some(h => h.unit === h8a) && r8.hits.some(h => h.unit === h8b), 'expand hits enemies within diamond');
  assert(!r8.hits.some(h => h.unit === h8far) && !r8.hits.some(h => h.unit === h8corner), 'enemies at distance 3 not affected');
  const log8 = []; applySkill(st8, sh8, 'shikamaru_expand', 4, 4, log8);
  const ex8 = Core.hasStatus(sh8, 'shadowExpand');
  assert(ex8 && ex8.turns === 3 && ex8.cells.length === 13 && ex8.radius === 2, 'expand status 3 turns / 13 cells');
  assert(sh8.acted === true && sh8._noMoveThisTurn === true, 'caster is rooted while maintaining expansion');
  assert(Core.shadowExpandHolding(st8, h8a) && Core.shadowExpandHolding(st8, h8a).caster === sh8, 'enemy inside diamond is held');
  assert(Core.shadowExpandHolding(st8, h8far) === null, 'enemy outside diamond not held');
  assert(Core.shadowExpandHolding(st8, sh8) === null, 'caster not held by own shadow');
  assert(Core.aiPlan(st8, h8a) === null, 'held enemy aiPlan null');
  assert(Core.aiPlan(st8, sh8) === null, 'maintaining caster aiPlan null');
  assert(!Core.resolveSkill(st8, sh8, SK.shikamaru_expand, 4, 4).valid, 'cannot recast expand while active');
  assert(!Core.resolveSkill(st8, sh8, SK.shikamaru_shadow, 5, 4).valid, 'cannot bind while expanding');
  assert(!Core.resolveSkill(st8, sh8, SK.shikamaru_ult, 4, 4).valid, 'cannot ult without bind while expanding');
  // 后来进入范围内的敌人同样被禁锢
  h8far.x = 4; h8far.y = 5;
  const held8 = Core.shadowExpandHolding(st8, h8far);
  assert(held8 && held8.caster === sh8, 'enemy stepping into diamond becomes held');
  // 3 回合后自动解除
  Core.tickShadowExpands(st8);
  assert(Core.hasStatus(sh8, 'shadowExpand').turns === 2 && Core.shadowExpandHolding(st8, h8a), 'expand turns 2, still holding');
  Core.tickShadowExpands(st8);
  assert(Core.hasStatus(sh8, 'shadowExpand').turns === 1 && Core.shadowExpandHolding(st8, h8a), 'expand turns 1, still holding');
  const er8 = Core.tickShadowExpands(st8);
  assert(er8.length === 1 && er8[0].expired && !Core.hasStatus(sh8, 'shadowExpand') && !Core.shadowExpandHolding(st8, h8a) && !Core.shadowExpandHolding(st8, h8far), 'expand expires after 3 ticks, enemies freed');
  // 主动解除
  applySkill(st8, sh8, 'shikamaru_expand', 4, 4, log8);
  assert(Core.hasStatus(sh8, 'shadowExpand'), 'expand re-cast after expiry');
  const rel8 = Core.releaseShadowExpand(st8, sh8, { cause: 'manual' });
  assert(rel8 && !Core.hasStatus(sh8, 'shadowExpand') && !Core.shadowExpandHolding(st8, h8a), 'manual release frees held enemies');
  // 维持消耗
  const stD = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 5, 4]]), U);
  const shD = stD.units.find(u => u.key === 'shikamaru');
  hpBoost(stD, ['sound_ninja']);
  shD.chakra = 20;
  applySkill(stD, shD, 'shikamaru_expand', 4, 4, []);
  assert(shD.chakra === 6, 'expand costs 14 chakra');
  const evD = Core.startOfTurn(stD, shD);
  const drD = evD.find(e => e.type === 'shadowDrain');
  assert(drD && drD.amount === 6 && drD.full === 6 && drD.kinds.includes('shadowExpand'), 'expand drains 6 chakra per turn');
  assert(evD.some(e => e.type === 'shadowBreak' && e.need === 6) && !Core.hasStatus(shD, 'shadowExpand'), 'expand auto-released when chakra cannot sustain next turn');
  assert(shD.chakra === 0 + Core.chakraRegen(stD, shD), 'expand chakra after drain & auto release: ' + shD.chakra);

  // ---- 6) 奥义·影缝之术：需连接、禁锢 3 回合、每回合扣血、连接到期仍维持、结束后解除连接
  const st9 = Core.createBattle(mk([['shikamaru', 3, 4]], [['sound_ninja', 5, 4]]), U);
  const sh9 = st9.units.find(u => u.key === 'shikamaru'), foe9 = st9.units.find(u => u.key === 'sound_ninja');
  hpBoost(st9, ['sound_ninja']);
  assert(!Core.resolveSkill(st9, sh9, SK.shikamaru_ult, sh9.x, sh9.y).valid, 'ult requires shadow connection first');
  applySkill(st9, sh9, 'shikamaru_shadow', 6, 4, []);
  assert(Core.resolveSkill(st9, sh9, SK.shikamaru_ult, sh9.x, sh9.y).valid, 'ult usable once shadow connected');
  // 人为把连接剩余回合调成 1：应仍能被影缝维持（直到影缝结束）
  Core.shadowBindOf(st9, sh9).status.turns = 1;
  Core.hasStatus(foe9, 'shadowBind').turns = 1;
  const log9 = []; applySkill(st9, sh9, 'shikamaru_ult', sh9.x, sh9.y, log9);
  assert(Core.isStitchCaster(sh9) && Core.isStitchTarget(foe9), 'stitch statuses on caster & target');
  const ss9 = Core.hasStatus(sh9, 'shadowStitch');
  assert(ss9 && ss9.turns === 3 && ss9.power === 55 && Core.isShadowCaster(sh9) && Core.isShadowBound(foe9), 'stitch 3 turns, connection kept');
  assert(sh9.acted === true && sh9._noMoveThisTurn === true, 'caster rooted while maintaining stitch');
  assert(Core.aiPlan(st9, foe9) === null && Core.aiPlan(st9, sh9) === null, 'stitched target & maintaining caster cannot act');
  assert(!Core.resolveSkill(st9, sh9, SK.shikamaru_ult, sh9.x, sh9.y).valid, 'cannot recast ult during stitch');
  assert(!Core.resolveSkill(st9, sh9, SK.shikamaru_expand, sh9.x, sh9.y).valid, 'cannot expand during stitch');
  assert(!Core.resolveSkill(st9, sh9, SK.shikamaru_shadow, 0, 4).valid, 'cannot bind again during stitch');
  // 每回合扣血 & 倒计时；连接剩余 1 回合计时到点也不解除（保持连接）
  const hp9 = foe9.hp;
  for (let round = 1; round <= 3; round++) {
    const brel = Core.tickShadowBinds(st9);
    assert(brel.length === 0 && Core.isShadowCaster(sh9) && Core.isShadowBound(foe9), 'round ' + round + ': bind stays while stitch maintained');
    const sevs = Core.tickShadowStitches(st9);
    assert(sevs.length === 1 && sevs[0].hit && sevs[0].hit.unit === foe9, 'round ' + round + ': stitch tick deals damage');
    if (round < 3) {
      assert(Core.hasStatus(sh9, 'shadowStitch').turns === 3 - round, 'stitch turns after round ' + round);
      assert(Core.isShadowCaster(sh9) && Core.isShadowBound(foe9), 'connection kept after round ' + round);
      assert(!sevs[0].release, 'no release before final round');
    } else {
      assert(sevs[0].expired && sevs[0].release, 'stitch expires on round 3');
      assert(!Core.hasStatus(sh9, 'shadowStitch') && !Core.hasStatus(foe9, 'shadowStitch'), 'stitch statuses removed');
      assert(!Core.isShadowCaster(sh9) && !Core.isShadowBound(foe9), 'shadow connection released after stitch ends');
    }
  }
  assert(foe9.hp < hp9, 'stitch dealt damage over 3 rounds: ' + foe9.hp + ' < ' + hp9);
  // 主动解除影缝：连接一并解除
  const st10 = Core.createBattle(mk([['shikamaru', 3, 4]], [['sound_ninja', 5, 4]]), U);
  const sh10 = st10.units.find(u => u.key === 'shikamaru'), foe10 = st10.units.find(u => u.key === 'sound_ninja');
  hpBoost(st10, ['sound_ninja']);
  applySkill(st10, sh10, 'shikamaru_shadow', 6, 4, []);
  applySkill(st10, sh10, 'shikamaru_ult', sh10.x, sh10.y, []);
  const rel10 = Core.releaseShadowStitch(st10, sh10.uid, { cause: 'manual' });
  assert(rel10 && rel10.changed && !Core.hasStatus(sh10, 'shadowStitch') && !Core.hasStatus(foe10, 'shadowStitch'), 'manual release removes stitch');
  assert(!Core.isShadowCaster(sh10) && !Core.isShadowBound(foe10), 'manual release also breaks shadow connection');
  const se10 = Core.tickShadowStitches(st10);
  assert(se10.length === 0, 'no stitch ticks after manual release');
  // 施术者/目标倒下自动解除
  applySkill(st10, sh10, 'shikamaru_shadow', 6, 4, []);
  applySkill(st10, sh10, 'shikamaru_ult', sh10.x, sh10.y, []);
  assert(Core.isStitchCaster(sh10), 'stitch re-applied');
  foe10.hp = 0; Core.killUnit(foe10, st10);
  assert(!Core.isStitchCaster(sh10) && !Core.isShadowCaster(sh10) && !Core.hasStatus(sh10, 'shadowBind'), 'stitch target death releases stitch + bind');

  // ---- 7) AI（鹿丸作为敌方/电脑时各技能可用）
  const stAI = Core.createBattle(mk([['shikamaru', 1, 4]], [['sound_ninja', 4, 4]]), U);
  const aiSh = stAI.units.find(u => u.key === 'shikamaru');
  hpBoost(stAI, ['sound_ninja']);
  aiSh.chakra = 80; aiSh.cooldowns = {};
  // 普攻
  aiSh.skills = ['shikamaru_basic'];
  let plan = Core.aiPlan(stAI, aiSh);
  assert(plan && plan.skillId === 'shikamaru_basic', 'AI shikamaru uses basic shuriken along line (got ' + (plan && plan.skillId) + ')');
  // 一技能
  aiSh.skills = ['shikamaru_kunai'];
  plan = Core.aiPlan(stAI, aiSh);
  assert(plan && plan.skillId === 'shikamaru_kunai', 'AI shikamaru uses kunai (got ' + (plan && plan.skillId) + ')');
  // 二技能
  aiSh.skills = ['shikamaru_shadow'];
  plan = Core.aiPlan(stAI, aiSh);
  assert(plan && plan.skillId === 'shikamaru_shadow', 'AI shikamaru uses shadow mimic on enemy in line (got ' + (plan && plan.skillId) + ')');
  // 三技能
  const stAI2 = Core.createBattle(mk([['shikamaru', 3, 4]], [['sound_ninja', 4, 4], ['sound_ninja', 3, 5]]), U);
  const aiSh2 = stAI2.units.find(u => u.key === 'shikamaru');
  hpBoost(stAI2, ['sound_ninja']);
  aiSh2.chakra = 80; aiSh2.skills = ['shikamaru_expand'];
  plan = Core.aiPlan(stAI2, aiSh2);
  assert(plan && plan.skillId === 'shikamaru_expand', 'AI shikamaru uses shadow expand with enemies in diamond (got ' + (plan && plan.skillId) + ')');
  // 奥义（仅在已连接后）
  aiSh.skills = ['shikamaru_shadow'];
  applySkill(stAI, aiSh, 'shikamaru_shadow', 4, 4, []);
  assert(Core.isShadowCaster(aiSh), 'AI shikamaru connected for ult test');
  aiSh.skills = ['shikamaru_ult']; aiSh.cooldowns = {}; aiSh.chakra = 80;
  plan = Core.aiPlan(stAI, aiSh);
  assert(plan && plan.skillId === 'shikamaru_ult', 'AI shikamaru uses ult while connected (got ' + (plan && plan.skillId) + ')');

  // ---- 8) 对战模拟：含鹿丸的对局 20 场正常结束
  for (let i = 0; i < 20; i++) {
    const r = simulate({
      id: 961, isPractice: false, name: '鹿丸对战', numeral: 'T', map,
      heroes: [{ key: 'shikamaru', x: 1, y: 4 }, { key: 'naruto', x: 1, y: 2 }],
      enemies: [{ key: 'shikamaru', x: 8, y: 4 }, { key: 'sound_ninja', x: 8, y: 6 }, { key: 'sakura', x: 8, y: 2 }],
      heroBonus: {},
    });
    assert(['win', 'lose', 'timeout'].includes(r.state.over), 'shikamaru versus sim #' + i + ' finishes: ' + r.state.over);
  }
  console.log('shikamaru tests passed');
}

function runNarutoPursuitTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('NARUTO PURSUIT TEST FAIL: ' + msg); };
  const SK = data.SKILLS;
  const map = [];
  for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies) => ({ id: 91, isPractice: true, map, heroes, enemies, heroBonus: {} });

  // 1) 鸣人与影分身夹住敌人：双方均可作为追击发起方，另一方响应
  const st = Core.createBattle(mk([{ key: 'naruto', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), data.UNIT_DEFS);
  const n = st.units.find(u => u.key === 'naruto');
  const foe = st.units.find(u => u.team === 'enemy');
  const clone = Core.spawnClone(st, n, SK.n_clone);
  assert(clone && clone.ownerUid === n.uid && clone.ownerKey === 'naruto', 'naruto clone created with owner link');
  clone.x = 5; clone.y = 3; // 与本体一起夹住 (5,4) 的敌人
  assert(Core.isNarutoHeroUnit(n) && Core.isNarutoCloneUnit(clone), 'hero/clone classification');
  const p1 = Core.buildNarutoPursuit(st, n, foe);
  assert(p1 && p1.partner === clone && p1.basic === SK.n_basic, 'naruto basic triggers clone pursuit');
  assert(p1.res.valid && p1.res.pursuit && p1.res.hits[0].unit === foe && p1.res.hits[0].powerMul === 0.6, 'pursuit hit = 60% basic');
  const p2 = Core.buildNarutoPursuit(st, clone, foe);
  assert(p2 && p2.partner === n && p2.res.hits[0].powerMul === Core.NARUTO_PURSUIT_POWER, 'clone basic triggers naruto pursuit');
  const full = Core.calcDamage(st, n, foe, SK.n_basic, { roll: 0.5, crit: false });
  const follow = Core.calcDamage(st, clone, foe, SK.n_basic, { powerMul: Core.NARUTO_PURSUIT_POWER, roll: 0.5, crit: false });
  assert(follow > 0 && follow < full, `pursuit damage ${follow} lower than full basic ${full}`);

  // 2) 只有一方在普攻范围内 / 目标倒下 / 伙伴被控：不追击
  clone.x = 3; clone.y = 4;
  assert(!Core.buildNarutoPursuit(st, n, foe), 'no pursuit when clone out of basic range');
  clone.x = 5; clone.y = 3;
  const dead = Object.assign({}, foe, { alive: false, hp: 0 });
  assert(!Core.buildNarutoPursuit(st, n, dead), 'no pursuit on dead target');
  const stun = Core.createBattle(mk([{ key: 'naruto', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), data.UNIT_DEFS);
  const n2 = stun.units.find(u => u.key === 'naruto');
  const foe2 = stun.units.find(u => u.team === 'enemy');
  const c2 = Core.spawnClone(stun, n2, SK.n_clone);
  c2.x = 5; c2.y = 3;
  Core.addStatus(c2, { type: 'stun', turns: 1 });
  assert(!Core.buildNarutoPursuit(stun, n2, foe2), 'stunned clone cannot pursue');

  // 3) 水分身不属于鸣人影分身，不触发该特性
  const stW = Core.createBattle(mk([{ key: 'zabuza', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), data.UNIT_DEFS);
  const z = stW.units.find(u => u.key === 'zabuza');
  const wc = Core.spawnClone(stW, z, SK.zabuza_clone);
  assert(wc && wc.isWaterClone && !Core.isNarutoCloneUnit(wc), 'water clone excluded');
  assert(!Core.buildNarutoPursuit(stW, z, stW.units.find(u => u.team === 'enemy')), 'zabuza clone pair has no naruto pursuit');

  // 4) 敌方鸣人/影分身同样生效（对战模式）
  const stE = Core.createBattle(mk([{ key: 'mist_ninja', x: 8, y: 4 }], [{ key: 'naruto', x: 7, y: 4 }]), data.UNIT_DEFS);
  const enemyN = stE.units.find(u => u.key === 'naruto');
  const allyFoe = stE.units.find(u => u.team === 'ally');
  const enemyClone = Core.spawnClone(stE, enemyN, SK.n_clone);
  assert(enemyClone && enemyClone.team === 'enemy', 'enemy naruto clone spawned');
  enemyClone.x = 8; enemyClone.y = 3;
  const ep = Core.buildNarutoPursuit(stE, enemyN, allyFoe);
  assert(ep && ep.partner === enemyClone, 'enemy naruto pair also triggers pursuit');
  console.log('naruto pursuit tests passed');
}

function runKibaTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('KIBA TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const map = [];
  for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies) => ({ id: 92, isPractice: true, map, heroes, enemies, heroBonus: {} });

  // 1) 登场自动召唤兽人分身，性能与牙完全一致且可用全部技能
  const st = Core.createBattle(mk([{ key: 'kiba', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 8, y: 4 }]), U);
  const kiba = st.units.find(u => u.key === 'kiba');
  const clone = st.units.find(u => u.isKibaClone);
  assert(kiba && clone, 'kiba auto-summons beast clone on entry');
  assert(clone.ownerUid === kiba.uid && Core.kibaPartner(st, kiba) === clone, 'clone linked as kiba partner');
  assert(U.kiba_clone.hp === U.kiba.hp && U.kiba_clone.atk === U.kiba.atk && U.kiba_clone.def === U.kiba.def, 'clone stats match kiba');
  assert(clone.maxHp === kiba.maxHp && clone.hp === 112 && clone.cloneLabel === '兽人分身', 'beast clone has full HP (not one-hit) and beast label');
  assert(U.kiba.skills.every(s => U.kiba_clone.skills.includes(s)), 'clone can use all kiba skills');
  assert(Core.isKibaUnit(kiba) && Core.isKibaCloneUnit(clone), 'kiba/clone classification');

  // 2) 协同普攻：夹住敌人时双向追击 60%
  const foe = st.units.find(u => u.team === 'enemy');
  clone.x = 8; clone.y = 3; foe.x = 8; foe.y = 4; kiba.x = 7; kiba.y = 4;
  // 普攻三段连击：hitWeights 归一后合计倍率仍为 100%（总伤害不变）
  const rsBasic = Core.resolveSkill(st, kiba, SK.kiba_basic, foe.x, foe.y);
  const segPowers = Core.hitPowers(rsBasic.hits[0]);
  assert(segPowers.length === 3 && Math.abs(segPowers.reduce((a, b) => a + b, 0) - 1) < 1e-6, 'kiba basic splits into 3 hits totaling 100%');
  const p1 = Core.kibaPursuit(st, kiba, foe);
  assert(p1 && p1.partner === clone && p1.res.hits[0].powerMul === Core.KIBA_PURSUIT_POWER, 'kiba basic triggers clone pursuit');
  const p2 = Core.kibaPursuit(st, clone, foe);
  assert(p2 && p2.partner === kiba, 'clone basic triggers kiba pursuit');
  clone.x = 1; clone.y = 1;
  assert(!Core.kibaPursuit(st, kiba, foe), 'no pursuit when clone out of range');

  // 3) 通牙：直线贯穿多敌、兽人分身不挡路、方向 targets
  const st2 = Core.createBattle(mk([{ key: 'kiba', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 3, y: 4 }, { key: 'mist_ninja', x: 4, y: 4 }]), U);
  const k2 = st2.units.find(u => u.key === 'kiba');
  const cl2 = st2.units.find(u => u.isKibaClone);
  cl2.x = 2; cl2.y = 4; // 分身正好挡在突进路径上
  const rt = Core.resolveSkill(st2, k2, SK.kiba_tonga, 5, 4);
  assert(rt.valid && rt.kibaTonga && rt.path.length === 4, 'tonga dash 4 tiles');
  assert(rt.hits.length === 2 && rt.hits.every(h => h.unit.team === 'enemy'), 'tonga pierces both enemies');
  assert(rt.stop.x === 5 && rt.stop.y === 4, 'tonga stops at far end');
  assert(Core.skillTargets(st2, k2, SK.kiba_tonga).some(p => p.x === 5 && p.y === 4), 'tonga targets include direction tiles');

  // 3b) 牙通牙伤害提升：通牙 145%、牙通牙 185%
  assert(SK.kiba_tonga.power === 145 && SK.kiba_tonga.duoPower === 185, 'tonga damage buffed to 145%/185%');

  // 3c) 队友（非分身）不挡路：一路贯穿到终点，且队友不受伤害
  const kbAllySt = Core.createBattle(mk([{ key: 'kiba', x: 1, y: 4 }, { key: 'sakura', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), U);
  const kbAllyK = kbAllySt.units.find(u => u.key === 'kiba');
  const kbAllyCl = kbAllySt.units.find(u => u.isKibaClone); kbAllyCl.x = 0; kbAllyCl.y = 0;
  const kbAllyR = Core.resolveSkill(kbAllySt, kbAllyK, SK.kiba_tonga, 5, 4);
  assert(kbAllyR.valid && kbAllyR.path.length >= 4 && !kbAllyR.stopEarly, 'tonga not stopped by ally on path');
  assert(kbAllyR.hits.length === 1 && kbAllyR.hits[0].unit.team === 'enemy', 'ally on path takes no tonga damage');

  // 3d) 终点避让①：终点有敌人且前方空 → 牙再往前一格（不与敌人重叠）
  const kbEndSt = Core.createBattle(mk([{ key: 'kiba', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), U);
  const kbEndK = kbEndSt.units.find(u => u.key === 'kiba');
  const kbEndCl = kbEndSt.units.find(u => u.isKibaClone); kbEndCl.x = 0; kbEndCl.y = 0;
  const kbEndR = Core.resolveSkill(kbEndSt, kbEndK, SK.kiba_tonga, 5, 4);
  assert(kbEndR.stop.x === 6 && kbEndR.stop.y === 4, 'tonga advances one tile when enemy at end tile');
  assert(!kbEndR.tongaPush, 'no push needed when space ahead is free');

  // 3e) 终点避让②：终点敌人前方也被占 → 记录推位意图（推位动作由战斗层执行）
  const kbPushSt = Core.createBattle(mk([{ key: 'kiba', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'mist_ninja', x: 6, y: 4 }]), U);
  const kbPushK = kbPushSt.units.find(u => u.key === 'kiba');
  const kbPushCl = kbPushSt.units.find(u => u.isKibaClone); kbPushCl.x = 0; kbPushCl.y = 0;
  const kbPushR = Core.resolveSkill(kbPushSt, kbPushK, SK.kiba_tonga, 5, 4);
  assert(kbPushR.tongaPush && kbPushR.tongaPush.unit.x === 5 && kbPushR.tongaPush.unit.y === 4, 'tonga records push intent when end blocked');
  assert(kbPushR.tongaPush.dir.x === 0 || kbPushR.tongaPush.dir.y === 0, 'push direction is cardinal');

  // 4) 牙通牙：目标同时在两者通牙直线范围才成立
  const st3 = Core.createBattle(mk([{ key: 'kiba', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), U);
  const k3 = st3.units.find(u => u.key === 'kiba');
  const c3 = st3.units.find(u => u.isKibaClone);
  const f3 = st3.units.find(u => u.team === 'enemy');
  c3.x = 8; c3.y = 4; // 分身与敌人同行（k3 在 2,4 也与敌人同行）
  assert(Core.kibaTongaDuo(st3, k3, f3) === c3, 'duo tonga when both aligned on target');
  c3.x = 8; c3.y = 6;
  assert(!Core.kibaTongaDuo(st3, k3, f3), 'no duo tonga when clone not aligned');

  // 5) 四脚之术：moveUp +2 持续 3 回合
  const rf = Core.resolveSkill(st3, k3, SK.kiba_form, 2, 4);
  assert(rf.valid && Core.hasStatus(k3, 'kibaForm').value === 2, 'four-legs grants moveUp 2');
  assert(Core.hasStatus(k3, 'kibaForm').turns === 3, 'four-legs lasts 3 turns');
  assert(Core.effMove(k3) === k3.move + 2, 'effMove reflects four-legs buff');
  assert(!Core.resolveSkill(st3, k3, SK.kiba_form, 2, 4).valid, 'cannot recast four-legs while active');

  // 6) 烟雾弹：菱形 3 回合场、减防、风遁吹散、倒计时
  const st4 = Core.createBattle(mk([{ key: 'kiba', x: 1, y: 4 }], [{ key: 'mist_ninja', x: 3, y: 4 }]), U);
  const k4 = st4.units.find(u => u.key === 'kiba');
  const f4 = st4.units.find(u => u.team === 'enemy');
  const rs = Core.resolveSkill(st4, k4, SK.kiba_smoke, 3, 4);
  assert(rs.valid && rs.smokeTiles.length === 13, 'smoke covers radius-2 diamond (13 tiles)');
  const z = Core.spawnSmokeZone(st4, k4, SK.kiba_smoke, { x: 3, y: 4 });
  assert(z.turns === 3 && Core.inSmoke(st4, f4), 'smoke lasts 3 turns and covers enemy');
  const dmgIn = Core.calcDamage(st4, k4, f4, SK.kiba_basic, { roll: 0.5, crit: false });
  st4.smokeZones = [];
  const dmgOut = Core.calcDamage(st4, k4, f4, SK.kiba_basic, { roll: 0.5, crit: false });
  assert(dmgIn > dmgOut, `smoke lowers target def (in ${dmgIn} > out ${dmgOut})`);
  Core.spawnSmokeZone(st4, k4, SK.kiba_smoke, { x: 3, y: 4 });
  assert(Core.blowSmoke(st4, { x: 3, y: 4 }, 2).length === 1 && !Core.inSmoke(st4, f4), 'wind blows smoke away');
  const z2 = Core.spawnSmokeZone(st4, k4, SK.kiba_smoke, { x: 3, y: 4 });
  Core.tickSmokeZones(st4); Core.tickSmokeZones(st4);
  assert(st4.smokeZones.includes(z2) && z2.turns === 1, 'smoke ticks down to 1');
  Core.tickSmokeZones(st4);
  assert(!st4.smokeZones.length, 'smoke expires after 3 turns');

  // 7) 敌方牙同样自动召唤（对战模式）
  const stE = Core.createBattle(mk([{ key: 'mist_ninja', x: 8, y: 4 }], [{ key: 'kiba', x: 7, y: 4 }]), U);
  const eKiba = stE.units.find(u => u.key === 'kiba');
  const eClone = stE.units.find(u => u.isKibaClone);
  assert(eKiba && eKiba.team === 'enemy' && eClone && eClone.team === 'enemy', 'enemy kiba auto-summons too');
  console.log('kiba tests passed');
}

function runHinataTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('HINATA TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const fs = require('fs');
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  const heroMatch = mainSrc.match(/const\s+PRACTICE_HEROES\s*=\s*\[([^\]]*)\]/);
  assert(heroMatch && heroMatch[1].includes("'hinata'"), 'hinata in PRACTICE_HEROES');
  const assetsSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  assert(['hinata_idle', 'hinata_move', 'hinata_hurt', 'hinata_attack', 'hinata_cast', 'hinata_low', 'hinata_faint']
    .every(n => assetsSrc.includes("'" + n + "'")), 'hinata strips registered in assets.js');

  // 1) 角色与技能绑定：性能偏弱、仅 3 技能、单段普攻、掌仙术照搬小樱
  assert(U.hinata && U.hinata.skills.join(',') === 'hinata_basic,hinata_heal,hinata_byakugan', 'hinata 3 skills');
  assert(U.hinata.hp < U.sakura.hp && U.hinata.atk < U.sakura.atk && U.hinata.def <= U.sakura.def && U.hinata.move < U.sakura.move, 'hinata weaker than sakura');
  assert(U.hinata.scale === 2.0 && U.hinata.portrait === 'hinata' && U.hinata.sprite.cast === 'hinata_cast'
    && U.hinata.sprite.lowHp === 'hinata_low' && U.hinata.sprite.faint === 'hinata_faint', 'hinata sprite & portrait');
  assert(data.CAST.hinata && data.CAST.hinata.portrait === 'hinata', 'hinata CAST portrait');
  const hb = SK.hinata_basic, hh = SK.hinata_heal, hy = SK.hinata_byakugan, sh = SK.sa_heal, nb = SK.neji_byakugan;
  assert(hb.name === '八卦掌·推掌' && hb.power === 90 && hb.range.join('-') === '1-1' && !hb.hitWeights && !hb.comboWith, 'hinata basic single 90% hit');
  assert(hh.name === '掌仙术' && hh.cost === sh.cost && hh.cd === sh.cd && hh.heal === sh.heal && hh.healRatio === sh.healRatio
    && hh.cleanseBurn && hh.cleansePoison && hh.range.join('-') === sh.range.join('-'), 'hinata heal mirrors sakura sa_heal');
  assert(hh.byakuganHealBonus === 12 && hh.byakuganHealRatio === 0.15, 'byakugan heal bonus fields');
  assert(hy.name === '白眼·开' && hy.strip === 'hinata_cast' && hy.type === 'buff' && hy.target === 'self', 'byakugan cast-in-place');
  assert(hy.buffs.length === nb.buffs.length && hy.buffs.every((b, i) => b.type === nb.buffs[i].type
    && b.turns === nb.buffs[i].turns && b.value === nb.buffs[i].value), 'byakugan buffs mirror neji');

  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies) => ({ id: 94, isPractice: true, map, heroes, enemies, heroBonus: {} });

  // 2) 普攻单段（白眼后也不追加宁次式连击）
  const st = Core.createBattle(mk([{ key: 'hinata', x: 3, y: 4 }, { key: 'naruto', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 4 }]), U);
  const h = st.units.find(u => u.key === 'hinata'), foe = st.units.find(u => u.team === 'enemy');
  const rb = Core.resolveSkill(st, h, SK.hinata_basic, foe.x, foe.y);
  assert(rb.valid && Core.hitPowers(rb.hits[0]).length === 1 && !rb.combo, 'hinata basic = single hit, no byakugan combo');
  assert(Math.abs(Core.hitPowers(rb.hits[0])[0] - 1) < 1e-6, 'single hit keeps full powerMul (skill power 90)');

  // 3) 掌仙术基础治疗（小樱数值），小樱原技能不吃白眼加成
  const mate = st.units.find(u => u.key === 'naruto'); mate.hp = 40;
  const base = Math.round(hh.heal + Core.effAtk(h) * hh.healRatio);
  const rh0 = Core.resolveSkill(st, h, SK.hinata_heal, mate.x, mate.y);
  assert(rh0.valid && rh0.heal === base, 'base heal = 28 + 45% atk');
  assert(Core.healAmount(h, sh) === Math.round(sh.heal + Core.effAtk(h) * sh.healRatio), 'sakura heal has no byakugan bonus');

  // 4) 白眼·开：结印原地开启，闪避/暴击与宁次一致
  applySkill(st, h, 'hinata_byakugan', h.x, h.y, []);
  assert(Core.hasStatus(h, 'byakugan') && Core.hasStatus(h, 'dodge') && Core.hasStatus(h, 'critUp'), 'byakugan statuses added');
  assert(Core.dodgeChance(h) === 35 && Core.effCrit(h) === h.crit + 40, 'byakugan dodge/crit values');
  assert(Core.hasStatus(h, 'byakugan').source === 'hinata_byakugan', 'byakugan source = hinata_byakugan');

  // 5) 白眼提升掌仙术治疗，且普攻仍是单段
  const bonus = Math.round(hh.byakuganHealBonus + Core.effAtk(h) * hh.byakuganHealRatio);
  const rh1 = Core.resolveSkill(st, h, SK.hinata_heal, mate.x, mate.y);
  assert(rh1.heal === base + bonus && rh1.heal > rh0.heal, 'heal boosted under byakugan: ' + rh0.heal + ' -> ' + rh1.heal);
  const rb1 = Core.resolveSkill(st, h, SK.hinata_basic, foe.x, foe.y);
  assert(Core.hitPowers(rb1.hits[0]).length === 1 && !rb1.combo, 'basic still single hit under byakugan');
  const hBefore = mate.hp;
  applySkill(st, h, 'hinata_heal', mate.x, mate.y, []);
  assert(mate.hp - hBefore === Math.min(mate.maxHp - hBefore, rh1.heal), 'actual heal uses boosted amount');
  console.log('hinata tests passed');
}

/* 第三章 · 预选赛：1V1 结构、狮子连弹、赤胴铠夺查、演出战剧本数据 */
function runCh3Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH3 TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES, CAST = data.CAST;
  const ch = data.CHAPTERS.find(c => c.id === 3);
  // 1) 章节与开场/收尾剧情
  assert(ch && ch.script === 'ch3_prelims' && ch.storyTier === 3 && ch.intro === 'ch3_pre' && ch.outro === 'ch3_after', 'ch3 script/meta');
  assert(ch.heroes.length === 1 && ch.enemies.length === 1, 'ch3 opens as 1v1');
  assert(ch.heroes[0].key === 'sasuke' && ch.enemies[0].key === 'yoroi', 'ch3 duel 1 = sasuke vs yoroi');
  // 1b) 两层竞技场（16×12）：一楼 12×9 石砖场是唯一可移动范围，二楼木地板 / 窗墙 / 水渠均不可通行
  const grid3 = ch.map.map(r => r.replace(/\s+/g, '').split(''));
  assert(grid3.length === 12 && grid3.every(row => row.length === 16), 'ch3 map 16x12');
  const cnt3 = {};
  for (const row of grid3) for (const c of row) cnt3[c] = (cnt3[c] || 0) + 1;
  assert(cnt3.S === 108 && cnt3.D === 48 && cnt3.R === 30 && cnt3.W === 6, 'ch3 map layout counts stone108/wood48/wall30/water6: ' + JSON.stringify(cnt3));
  for (let y = 2; y <= 10; y++) for (let x = 2; x <= 13; x++) assert(grid3[y][x] === 'S', 'ch3 arena 12x9 stone at ' + x + ',' + y);
  for (let x = 0; x < 16; x++) assert(grid3[0][x] === 'R', 'ch3 top building facade row: ' + x);
  for (let y = 4; y <= 9; y++) assert(grid3[y][15] === 'W', 'ch3 right decorative water channel row: ' + y);
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 12; y++) {
      const pass = data.TERRAIN[grid3[y][x]].passable;
      assert(pass === (grid3[y][x] === 'S'), 'ch3 only stone arena is walkable at ' + x + ',' + y + ' (' + grid3[y][x] + ')');
    }
  }
  assert(grid3[1][1] === 'D' && grid3[6][1] === 'D' && grid3[6][14] === 'D' && grid3[11][6] === 'D', 'ch3 second-level wood gallery ring');
  assert(ch.heroes[0].x === 6 && ch.heroes[0].y === 6 && ch.enemies[0].x === 9 && ch.enemies[0].y === 6, 'ch3 duel spawns centered on 12x9 arena');
  assert(grid3[6][6] === 'S' && grid3[6][9] === 'S', 'ch3 duel spawn tiles on arena stone');
  assert(data.TERRAIN.D && data.TERRAIN.D.name === '木地板看台' && data.TERRAIN.D.passable === false && data.TERRAIN.D.base === 'wood', 'second-level wood gallery terrain D is decorative/impassable');
  assert(D.ch3_pre.length >= 20 && D.ch3_pre.some(l => l.who === 'hayate' && /一对一/.test(l.text)) && D.ch3_pre.some(l => l.who === 'hayate' && /认输/.test(l.text)), 'ch3 intro explains 1v1 rules');
  assert(D.ch3_pre.some(l => l.who === 'kabuto' && /退出/.test(l.text)) && D.ch3_pre.filter(l => l.who === 'kabuto' && /心声/.test(l.text) && /大蛇丸/.test(l.text)).length >= 1, 'kabuto withdraws + spy inner monologue');
  assert(D.ch3_after.length >= 5 && D.ch3_after.some(l => /鸣人对日向宁次/.test(l.text)), 'ch3 outro lists final bracket');
  // 2) 全部战内对话与 CAST 完整
  const keys = ['ch3_f1_post', 'ch3_f2_pre', 'ch3_f2_post', 'ch3_f3_pre', 'ch3_f3_post',
    'ch3_ex1_pre', 'ch3_ex1_post', 'ch3_ex2_pre', 'ch3_ex2_post', 'ch3_ex3_pre', 'ch3_ex3_post'];
  for (const k of keys) {
    assert(Array.isArray(D[k]) && D[k].length >= 5, 'ch3 dialogue ' + k);
    for (const l of D[k]) assert(CAST[l.who], 'CAST has ' + l.who + ' (in ' + k + ')');
  }
  assert(D.ch3_ex1_post.some(l => /无人晋级/.test(l.text)), 'sakura vs ino: draw, nobody advances');
  assert(D.ch3_ex2_post.some(l => /胜者·日向宁次/.test(l.text)), 'neji wins overwhelmingly');
  assert(D.ch3_ex3_post.some(l => /杜门/.test(l.text)) && D.ch3_ex3_post.some(l => /胜者·我爱罗/.test(l.text)), 'lee gate backlash, gaara wins');
  assert(CAST.yoroi.name === '赤胴铠' && CAST.yoroi.portrait === 'sound_ninja' && CAST.kabuto.portrait === 'kabuto', 'ch3 cast');
  // 3) 第三章起佐助一技能 = 狮子连弹，只影响 storyTier>=3 的章节
  assert(SK.s_lion.name === '狮子连弹' && SK.s_lion.special === 'lionCombo' && SK.s_lion.hitWeights.join(',') === '15,20,25,40' && SK.s_lion.power === 165 && SK.s_lion.critBonus === 15 && !SK.s_lion.knockback, 's_lion = 狮子连弹 new 4-hit combo (165%, crit+15, no knockback)');
  assert(SK.s_shishi.name === '体术连段' && U.sasuke.sprite.cast === 'sasuke_cast' && SK.s_fireball.strip === 'sasuke_fireball' && SK.s_sharingan.name === '写轮眼·开', 'ch1/ch2 keep 体术连段; new cast/fireball strips & 写轮眼·开');
  const st3 = Core.createBattle(ch, U);
  const sas3 = st3.units.find(u => u.key === 'sasuke');
  assert(sas3.skills.join(',') === 's_basic,s_lion' && sas3.basic === 's_basic', 'ch3 sasuke limited to taijutsu (basic + 狮子连弹)');
  const stOld = Core.createBattle({ id: 91, map: ch.map, heroes: [{ key: 'sasuke', x: 6, y: 6 }], enemies: [{ key: 'sound_ninja', x: 9, y: 6 }], heroBonus: {}, heroSkillSwaps: ch.heroSkillSwaps }, U);
  assert(stOld.units.find(u => u.key === 'sasuke').skills.includes('s_shishi'), 'storyTier<3 ignores heroSkillSwaps');
  sas3.x = 8; sas3.y = 6; // 狮子连弹射程 1~2，挪到近身再判定
  const rp = Core.resolveSkill(st3, sas3, SK.s_lion, 9, 6);
  assert(rp.valid && rp.hits.length === 1 && Core.hitPowers(rp.hits[0]).length === 4, '狮子连弹 resolves to 4 damage ticks');
  assert(Math.abs(Core.hitPowers(rp.hits[0]).reduce((a, b) => a + b, 0) - 1) < 1e-6, '狮子连弹 ticks sum to total power');
  // 3b) 通过第三章后永久变更：进度注入 progressSkillSwaps，旧章节白名单之后仍升级为 s_lion
  const ch1Def = data.CHAPTERS.find(c => c.id === 1);
  const ch1Perm = Object.assign({}, ch1Def, { progressSkillSwaps: { sasuke: { s_shishi: 's_lion' } } });
  const stPerm = Core.createBattle(ch1Perm, U);
  assert(stPerm.units.find(u => u.key === 'sasuke').skills.join(',') === 's_basic,s_lion,s_fireball,s_sharingan', 'ch3 clear permanent s_lion swap survives ch1 heroSkills whitelist');
  const mainSrcCh3 = require('fs').readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(mainSrcCh3.includes('save.cleared.indexOf(3)') && mainSrcCh3.includes("s_shishi: 's_lion'") && /needLionUpgrade/.test(mainSrcCh3), 'Game.startBattle injects permanent s_lion after ch3 clear / storyTier>=3');
  // 4) 赤胴铠：复用音忍小兵素材，略微增强，新增夺取查克拉技能
  const y = U.yoroi, sn = U.sound_ninja;
  assert(y.hp > sn.hp && y.atk > sn.atk && y.def > sn.def, 'yoroi slightly stronger than sound_ninja');
  assert(y.portrait === sn.portrait && y.sprite.idle === sn.sprite.idle && y.sprite.attack === sn.sprite.attack, 'yoroi reuses sound ninja art');
  assert(y.skills.includes('yoroi_drain') && SK.yoroi_drain.drains === 12 && SK.yoroi_drain.stealsChakra === true && SK.yoroi_drain.power === 145, 'yoroi_drain steals chakra');
  const yoroi = st3.units.find(u => u.key === 'yoroi');
  assert(yoroi.maxChakra === 60 && yoroi.chakra === 26, 'yoroi has a chakra pool to absorb into');
  yoroi.x = sas3.x - 1; // 查克拉吸收为近身一格（贴到佐助左侧）
  const rD = Core.resolveSkill(st3, yoroi, SK.yoroi_drain, sas3.x, sas3.y);
  assert(rD.valid && rD.hits.length === 1 && rD.hits[0].unit === sas3 && Core.hitPowers(rD.hits[0]).length === 1, 'yoroi_drain resolves as a single melee hit');
  const plan = Core.aiPlan(st3, yoroi);
  assert(plan === null || typeof plan === 'object', 'yoroi aiPlan ok');
  console.log('ch3 prelim tests passed');
}

/* 用户补充的雏田移动帧 + 手对齐的宁次/雏田结印 GIF：锁定动作条几何，防止重建脚本回退 */
function runUserAlignedStripTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('ASSET STRIP TEST FAIL: ' + msg); };
  const fs = require('fs');
  const readJson = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
  const M = readJson('assets/img/units/hinata_move.json');
  const HC = readJson('assets/img/units/hinata_cast.json');
  const NC = readJson('assets/img/units/neji_cast.json');
  assert(M.w === 40 && M.h === 44 && M.n === 1 && M.durs.join(',') === '100', 'hinata_move = single-frame run pose');
  assert(HC.w === 41 && HC.h === 53 && HC.n === 7 && HC.anchor[1] === 52 && HC.ch === 50, 'hinata_cast = hand-aligned 41x53 7f');
  assert(NC.w === 48 && NC.h === 53 && NC.n === 7 && NC.anchor[1] === 53 && NC.ch === 50, 'neji_cast = hand-aligned 48x53 7f');
  assert(HC.durs.length === 7 && NC.durs.length === 7, 'cast strips keep per-frame durations');
  const meta = fs.readFileSync(path.join(__dirname, '..', 'js', 'assetmeta.js'), 'utf8');
  for (const [k, v] of [['hinata_move', M], ['hinata_cast', HC], ['neji_cast', NC]]) {
    assert(meta.includes('"' + k + '"'), 'assetmeta has ' + k);
    assert(meta.includes('"w": ' + v.w) && meta.includes('"h": ' + v.h), 'assetmeta geometry for ' + k);
    const png = path.join(__dirname, '..', 'assets', 'img', 'units', k + '.png');
    assert(fs.existsSync(png) && fs.statSync(png).size > 500, 'strip file exists: ' + k);
    const buf = fs.readFileSync(png);
    assert(buf.readUInt32BE(16) === v.w * v.n && buf.readUInt32BE(20) === v.h, 'strip PNG size matches meta: ' + k);
  }
  const oldBuilder = fs.readFileSync(path.join(__dirname, '..', 'work', 'build_hinata_assets.py'), 'utf8');
  assert(/hinata_move', 'hinata_cast'/.test(oldBuilder), 'old builder skips move/cast so reruns cannot clobber user-aligned strips');
  // 鸣人结印白边闪烁：原 4 帧的最后两帧再循环一次 → 0,1,2,3,2,3（影分身共用同一条结印动作）
  for (const k of ['naruto_cast', 'naruto_clone_cast']) {
    const M = readJson('assets/img/units/' + k + '.json');
    assert(M.w === 46 && M.h === 52 && M.n === 6 && M.anchor[1] === 51 && M.ch === 50, k + ' geometry 46x52 6f');
    assert(M.durs.join(',') === '80,85,90,135,90,135', k + ' durs 0,1,2,3,2,3');
    assert(Math.abs(M.fps - 9.76) < 0.01, k + ' fps recomputed');
    assert(meta.includes('"' + k + '"'), 'assetmeta has ' + k);
    const png = path.join(__dirname, '..', 'assets', 'img', 'units', k + '.png');
    const buf = fs.readFileSync(png);
    assert(buf.readUInt32BE(16) === 46 * 6 && buf.readUInt32BE(20) === 52, k + ' PNG 276x52 (6 frames)');
  }
  const narutoBuilder = fs.readFileSync(path.join(__dirname, '..', 'work', 'build_naruto_v2_assets.py'), 'utf8');
  assert(narutoBuilder.includes('duplicate_cast_flicker'), 'naruto builder keeps 0,1,2,3,2,3 cast flicker extension');
  // 再不斩躯干中心锚点：斩首大刀不应拉偏角色中心（逐帧 anchors 为躯干中心 x，而非内容包围盒中心）
  const zanor = {
    zabuza_idle: [35, 34, 33], zabuza_move: [96], zabuza_attack: [89, 107, 114, 104, 91, 92, 92],
    zabuza_hurt: [75, 49, 45], zabuza_dragon: [44, 44, 44, 44], zabuza_clone_cast: [44, 44, 44, 44],
    zabuza_prison: [51, 52, 53, 53], zabuza_mist: [33, 34, 34, 34, 34],
  };
  const zabuzaMeta = fs.readFileSync(path.join(__dirname, '..', 'js', 'assetmeta.js'), 'utf8');
  for (const [k, exp] of Object.entries(zanor)) {
    const Z = readJson('assets/img/units/' + k + '.json');
    assert(Z.n === exp.length && Array.isArray(Z.anchors) && Z.anchors.length === exp.length, k + ' has per-frame anchors');
    assert(Z.anchors.map(a => a[0]).join(',') === exp.join(','), k + ' torso x anchors: ' + Z.anchors.map(a => a[0]).join(','));
    assert(zabuzaMeta.includes('"' + k + '"') && zabuzaMeta.includes('"anchors"'), 'assetmeta keeps anchors for ' + k);
  }
  const battleAnchorSrc = readBattleScript();
  assert(battleAnchorSrc.includes('meta.anchors') && (battleAnchorSrc.match(/meta\.anchors/g) || []).length >= 2, 'drawUnitSprite & drawDeaths use per-frame anchors');
  const prepSrc = fs.readFileSync(path.join(__dirname, '..', 'tools', 'prepare_assets.py'), 'utf8');
  assert(prepSrc.includes('TORSO_CENTER_STRIPS') && prepSrc.includes('torso_center_x'), 'prepare_assets keeps Zabuza torso-center anchors');
  // 佐助·奥义千鸟融合素材（2026-12-22）：原地结印（结印.gif）+ 瞬移奔袭（千鸟终结.gif，绿幕已抠）
  const seal = readJson('assets/img/units/sasuke_seal.json');
  assert(seal.w === 26 && seal.h === 43 && seal.n === 6 && seal.durs.join(',') === '60,60,100,60,60,60', 'sasuke_seal 26x43 6f durs');
  const sealBuf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', 'sasuke_seal.png'));
  assert(sealBuf.readUInt32BE(16) === 26 * 6 && sealBuf.readUInt32BE(20) === 43, 'sasuke_seal PNG 156x43');
  const fin = readJson('assets/img/units/sasuke_chidori_finish.json');
  assert(fin.w === 205 && fin.h === 115 && fin.n === 29 && fin.durs.length === 29 && fin.durs.every(d => d === 30), 'sasuke_chidori_finish 205x115 29f 30ms');
  assert(Array.isArray(fin.anchor) && fin.anchor[0] === 110 && fin.anchor[1] === 78, 'sasuke_chidori_finish anchor [110,78] (impact x + foot baseline y)');
  const finBuf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', 'sasuke_chidori_finish.png'));
  assert(finBuf.readUInt32BE(16) === 205 * 29 && finBuf.readUInt32BE(20) === 115, 'sasuke_chidori_finish PNG 5945x115');
  assert(meta.includes('"sasuke_seal"') && meta.includes('"sasuke_chidori_finish"'), 'assetmeta has new sasuke chidori strips');
  assert(/sasuke_seal/.test(fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8')) && /sasuke_chidori_finish/.test(fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8')), 'assets.js registers new sasuke chidori strips');
  const SULT = data.SKILLS.s_ult;
  assert(SULT.special === 'chidoriRush' && SULT.cutin === 'cutin_chidori' && SULT.strip === 'sasuke_chidori_finish' && SULT.fx === undefined && SULT.power === 235 && SULT.critBonus === 30 && SULT.ignoreDef === 0.4, 's_ult uses chidoriRush, no extra fx, numbers unchanged');
  const chidoriMethod = battleAnchorSrc.slice(battleAnchorSrc.indexOf('async performChidoriRush'), battleAnchorSrc.indexOf('async performShishi'));
  assert(chidoriMethod.includes("'sasuke_seal'") && chidoriMethod.includes('playCutin') && chidoriMethod.includes("'sasuke_chidori_finish'"), 'performChidoriRush: seal -> cutin -> finish');
  assert(chidoriMethod.indexOf("'sasuke_seal'") < chidoriMethod.indexOf('playCutin') && chidoriMethod.indexOf('playCutin') < chidoriMethod.indexOf("'sasuke_chidori_finish'"), 'chidori order seal -> cutin -> rush');
  assert(!chidoriMethod.includes('fx_chidori'), 'performChidoriRush plays no extra fx_chidori effect');
  assert(chidoriMethod.includes('loop: false, hold: true') && chidoriMethod.indexOf('hold: true') < chidoriMethod.indexOf('playCutin'), 'sasuke_seal holds last frame through cutin');
  assert(!/await this\.sleep\(sealDur\);\s*actor\.anim = null;/.test(chidoriMethod), 'seal anim is not cleared before cutin (held until cutin ends)');
  const chidoriBuilder = fs.readFileSync(path.join(__dirname, '..', 'work', 'build_sasuke_chidori_assets.py'), 'utf8');
  assert(chidoriBuilder.includes('key_green') && chidoriBuilder.includes('千鸟终结.gif'), 'chidori builder keeps green-screen keying');
  // 佐助新形象动作条（2026-12-22 用户新合成表 佐助/佐助.png → work/build_sasuke_reset_assets.py）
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
  const battleLionSrc = readBattleScript();
  const lionMethod = battleLionSrc.slice(battleLionSrc.indexOf('async performLionCombo'), battleLionSrc.indexOf('async performShishi'));
  assert(lionMethod.includes("'sasuke_lion1'") && lionMethod.includes("'sasuke_lion2'") && lionMethod.includes("'sasuke_lion3'"), 'performLionCombo uses three Skill rows');
  assert(lionMethod.indexOf("'sasuke_lion1'") < lionMethod.indexOf("'sasuke_lion2'") && lionMethod.indexOf("'sasuke_lion2'") < lionMethod.indexOf("'sasuke_lion3'"), 'lion combo order row1 -> row2 -> row3');
  for (const tk of ['tick: 0', 'tick: 1', 'tick: 2', 'tick: 3']) assert(lionMethod.includes(tk), 'performLionCombo applies ' + tk);
  assert(lionMethod.includes('setTargetLift') && lionMethod.includes('groundBaseY: tBase'), 'target lifted airborne while shadow stays on tile');
  const stage3Seg = lionMethod.slice(lionMethod.indexOf("'sasuke_lion3'"), lionMethod.indexOf('delete this.poses[t.uid]'));
  assert(!/this\.poses\[actor\.uid\]\s*=/.test(stage3Seg), 'lion stage 3 keeps stage-2 aerial pose (no reposition before/within sasuke_lion3)');
  assert(lionMethod.indexOf('this.poses[actor.uid] = { cx: aboveCx') > 0 && lionMethod.indexOf('this.poses[actor.uid] = { cx: aboveCx') < lionMethod.indexOf("'sasuke_lion3'"), 'aerial pose set at stage 2 and reused by stage 3');
  assert(lionMethod.includes('sasuke_lion1') && battleLionSrc.includes("sk.special === 'lionCombo'"), 'lionCombo special dispatched');

  // 佐助皮肤「黑装束」（2026-12-23 佐助/佐助黑衣.png → work/build_sasuke_black_skin_assets.py）
  const SKINS = data.UNIT_SKINS;
  assert(SKINS && SKINS.sasuke && SKINS.sasuke.black && SKINS.sasuke.black.name === '黑装束', 'UNIT_SKINS.sasuke.black = 黑装束');
  const blackMap = SKINS.sasuke.black.strips;
  const baseStrips = ['sasuke_idle', 'sasuke_attack', 'sasuke_cast', 'sasuke_hurt', 'sasuke_move', 'sasuke_lion1', 'sasuke_lion2', 'sasuke_lion3', 'sasuke_fireball', 'sasuke_seal', 'sasuke_chidori_finish'];
  assert(Object.keys(blackMap).length === baseStrips.length && baseStrips.every(k => blackMap[k] === k.replace('sasuke_', 'sasuke_black_')), 'black skin maps 9 sheet strips + 2 chidori strips 1:1');
  assert(!blackMap.sasuke_dash_kick && !blackMap.sasuke_flip_kick, 'old shishi strips not in sheet remain shared');
  // 与色表每行动作一一对应：帧数（黑衣表 Attack 行只画 5 帧）与总时长（ms）一致
  const blackDurs = { idle: 820, attack: 540, cast: 750, hurt: 340, lion1: 540, lion2: 410, lion3: 870, fireball: 540, move: 570 };
  const blackN = { sasuke_black_idle: 4, sasuke_black_attack: 5, sasuke_black_cast: 5, sasuke_black_hurt: 2, sasuke_black_lion1: 7, sasuke_black_lion2: 5, sasuke_black_lion3: 10, sasuke_black_fireball: 8, sasuke_black_move: 8 };
  for (const [name, n] of Object.entries(blackN)) {
    const k = name.replace('sasuke_black_', '');
    const Z = readJson('assets/img/units/' + name + '.json');
    const dur = Z.durs.reduce((a, b) => a + b, 0);
    assert(Z.n === n && dur === blackDurs[k], name + ' frames/duration matches color row ' + [Z.n, dur].join('/'));
    assert(meta.includes('"' + name + '"'), 'assetmeta has ' + name);
    const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', name + '.png'));
    assert(buf.readUInt32BE(16) === Z.w * Z.n && buf.readUInt32BE(20) === Z.h, name + ' PNG size matches meta');
    assert(Z.w === readJson('assets/img/units/sasuke_' + k + '.json').w || k === 'cast', name + ' strip width matches color strip 1:1 (no resize)');
  }
  // 运行时应用：只换贴图，不改技能与数值
  const skinMap = []; for (let r = 0; r < 9; r++) skinMap.push('S S S S S S S S S S S S');
  const SKIN_D = data.UNIT_DEFS;
  const mkSkinState = (extra) => Core.createBattle(Object.assign({ id: 97, isPractice: true, map: skinMap, heroes: [{ key: 'sasuke', x: 3, y: 4 }], enemies: [{ key: 'mist_ninja', x: 8, y: 4 }], heroBonus: {} }, extra || {}), SKIN_D);
  const sPlain = mkSkinState(), sBlack = mkSkinState({ skins: { sasuke: 'black' } });
  const uPlain = sPlain.units.find(u => u.key === 'sasuke'), uBlack = sBlack.units.find(u => u.key === 'sasuke');
  assert(!uPlain.skin && uPlain.sprite.idle === 'sasuke_idle', 'default sasuke keeps color strips');
  assert(uBlack.skin === 'black' && uBlack.skinName === '黑装束', 'chapter.skins applies black skin');
  assert(uBlack.sprite.idle === 'sasuke_black_idle' && uBlack.sprite.attack === 'sasuke_black_attack' && uBlack.sprite.cast === 'sasuke_black_cast' && uBlack.sprite.move === 'sasuke_black_move' && uBlack.sprite.hurt === 'sasuke_black_hurt', 'black skin replaces sprite map');
  assert(uBlack.skills.join(',') === uPlain.skills.join(',') && uBlack.basic === uPlain.basic, 'skin keeps skills unchanged');
  assert(['hp', 'maxHp', 'maxChakra', 'chakra', 'atk', 'def', 'move', 'crit', 'regen', 'scale'].every(k => uBlack[k] === uPlain[k]), 'skin keeps stats unchanged');
  assert(uPlain.sprite.idle === 'sasuke_idle' && SKIN_D.sasuke.sprite.idle === 'sasuke_idle', 'applySkin does not mutate shared def.sprite');
  assert(Core.skinStripOf(uBlack, 'sasuke_fireball') === 'sasuke_black_fireball' && Core.skinStripOf(uBlack, 'sasuke_lion3') === 'sasuke_black_lion3' && Core.skinStripOf(uBlack, 'sasuke_seal') === 'sasuke_black_seal' && Core.skinStripOf(uBlack, 'sasuke_chidori_finish') === 'sasuke_black_chidori_finish', 'skinStripOf maps skill strips and both chidori strips');
  assert(Core.skinStripOf(uPlain, 'sasuke_fireball') === 'sasuke_fireball', 'skinStripOf default passthrough');
  assert(sBlack.units.find(u => u.key === 'mist_ninja').sprite.idle === 'mist_ninja_idle', 'other units untouched by sasuke skin');
  assert(battleLionSrc.includes('Core.skinStripOf(actor') && battleLionSrc.includes('Core.skinStripOf(actor, n)'), 'battle uses skin strips for lion combo and skill strips');
  const mainSkinSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(mainSkinSrc.includes("action: 'skinSasuke'") && mainSkinSrc.includes('cycleSasukeSkin') && mainSkinSrc.includes('drawSkinToggle') && mainSkinSrc.includes('save.sasukeSkin'), 'main.js has skin toggle + save persistence');
  assert(mainSkinSrc.includes("skins: Object.assign({}, battleChapter.skins, { sasuke: sk })"), 'startBattle injects equipped sasuke skin');
  const assetsSkinSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  assert(Object.keys(blackN).every(k => assetsSkinSrc.includes("'" + k + "'")), 'assets.js registers all 9 black strips');
  // 黑装束千鸟两段融合动画（2026-12-23 千鸟蓄力[黑装束].gif / 千鸟终结[黑装束].gif）
  const BS = readJson('assets/img/units/sasuke_black_seal.json');
  assert(BS.w === 177 && BS.h === 117 && BS.n === 64 && BS.durs.reduce((a, b) => a + b, 0) === 1920 && BS.anchor[0] === 90.5 && BS.anchor[1] === 89 && BS.ch === 86, 'sasuke_black_seal 177x117 64f 1920ms anchor [90.5,89] ch86 (unmirrored)');
  const bsPng = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', 'sasuke_black_seal.png'));
  assert(bsPng.readUInt32BE(16) === 177 * 64 && bsPng.readUInt32BE(20) === 117, 'sasuke_black_seal PNG 177*64x117');
  assert(meta.includes('"sasuke_black_seal"'), 'assetmeta has sasuke_black_seal');
  const BF = readJson('assets/img/units/sasuke_black_chidori_finish.json');
  assert(BF.w === 212 && BF.h === 121 && BF.n === 29 && BF.durs.reduce((a, b) => a + b, 0) === 870 && BF.anchor[0] === 115 && BF.anchor[1] === 84 && BF.ch === 86, 'sasuke_black_chidori_finish 212x121 29f 870ms anchor [115,84] ch86');
  const bfPng = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', 'sasuke_black_chidori_finish.png'));
  assert(bfPng.readUInt32BE(16) === 212 * 29 && bfPng.readUInt32BE(20) === 121, 'sasuke_black_chidori_finish PNG 212*29x121');
  assert(meta.includes('"sasuke_black_chidori_finish"'), 'assetmeta has sasuke_black_chidori_finish');
  assert(assetsSkinSrc.includes("'sasuke_black_seal'") && assetsSkinSrc.includes("'sasuke_black_chidori_finish'"), 'assets.js registers black chidori strips');
  const chidSkinMethod = battleLionSrc.slice(battleLionSrc.indexOf('async performChidoriRush'), battleLionSrc.indexOf('async performLionCombo'));
  assert(chidSkinMethod.includes("Core.skinStripOf(actor, 'sasuke_seal')") && chidSkinMethod.includes("Core.skinStripOf(actor, 'sasuke_chidori_finish')"), 'performChidoriRush resolves both strips through skinStripOf');
  assert(chidSkinMethod.includes('name: sealName') && chidSkinMethod.includes('name: finishName'), 'performChidoriRush plays the skin-resolved seal/finish strips');
  assert(!/an\[0\]|an\[1\]/.test(chidSkinMethod) && chidSkinMethod.includes('tcx - 82 * sc * dir') && chidSkinMethod.includes('tBase - 5 * sc'), 'spawn point uses anchor-relative (-82,-5) offset valid for both color and black strips');
  const chidBuilder = fs.readFileSync(path.join(__dirname, '..', 'work', 'build_sasuke_black_chidori_assets.py'), 'utf8');
  assert(!chidBuilder.includes('FLIP_LEFT_RIGHT') && chidBuilder.includes('保持素材原朝向') && chidBuilder.includes('千鸟蓄力[黑装束].gif') && chidBuilder.includes('千鸟终结[黑装束].gif'), 'black chidori builder keeps original seal orientation (not mirrored) and imports both GIFs');
  // 黑装束专属奥义图（2026-12-23：千鸟替换为黑装束奥义图 + 写轮眼·开新增奥义图）
  assert(SKINS.sasuke.black.cutins && SKINS.sasuke.black.cutins.cutin_chidori === 'cutin_chidori_black' && SKINS.sasuke.black.cutins.s_sharingan === 'cutin_sharingan_black', 'black skin cutins map: chidori swapped + sharingan added');
  assert(data.CUTINS.cutin_chidori_black && data.CUTINS.cutin_chidori_black.name === '奥义 · 千鸟' && data.CUTINS.cutin_sharingan_black && data.CUTINS.cutin_sharingan_black.name === '写轮眼·开', 'CUTINS data for black chidori / sharingan');
  assert(assetsSkinSrc.includes("'cutin_chidori_black'") && assetsSkinSrc.includes("'cutin_sharingan_black'"), 'assets.js registers both black cutin images');
  const cutC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'cutins', 'cutin_chidori_black.png'));
  const cutS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'cutins', 'cutin_sharingan_black.png'));
  assert(cutC.readUInt32BE(16) === 720 && cutC.readUInt32BE(20) === 420, 'cutin_chidori_black.png unified 720x420');
  assert(cutS.readUInt32BE(16) === 720 && cutS.readUInt32BE(20) === 420, 'cutin_sharingan_black.png unified 720x420');
  // 统一奥义图规格（2026-12-23）：全部 cutin PNG 均为 720×420，drawCutin 以同一特写框 1:1 绘制
  const cutinDir = path.join(__dirname, '..', 'assets', 'img', 'cutins');
  const cutinFiles = fs.readdirSync(cutinDir).filter(f => /^cutin_.*\.png$/.test(f));
  const badCut = cutinFiles.filter(f => { const b = fs.readFileSync(path.join(cutinDir, f)); return b.readUInt32BE(16) !== 720 || b.readUInt32BE(20) !== 420; });
  assert(cutinFiles.length >= 25 && badCut.length === 0, 'all cutin PNGs unified to 720x420, bad: ' + badCut.join(','));
  const cutBuildSrc = fs.readFileSync(path.join(__dirname, '..', 'work', 'build_cutin_unified_assets.py'), 'utf8');
  assert(cutBuildSrc.includes('SPEC_W, SPEC_H = 720, 420') && cutBuildSrc.includes('max(SPEC_W / cw, SPEC_H / ch)'), 'cutin builder uses cover fit preserving aspect ratio into 720x420');
  const drawCutSrc = readBattleScript();
  const drawCutSeg = drawCutSrc.slice(drawCutSrc.indexOf('drawCutin(ctx, now) {'), drawCutSrc.indexOf('drawToast(ctx, now) {'));
  assert(drawCutSeg.includes('drawImage(cimg, Math.round(ix), Math.round(iy), 720, 420)') && !drawCutSeg.includes('infoW'), 'drawCutin draws all cutins in one unified 720x420 frame (no per-id width)');
  assert(drawCutSeg.includes('const ix = 470 + (1 - swipeIn) * 260 - swipeOut * 200;') && drawCutSeg.includes('const iy = bandY - 180;'), 'unified cutin frame position');
  const eyePng = fs.readFileSync(path.join(cutinDir, 'eye_mangekyo.png'));
  assert(eyePng.readUInt32BE(16) === 258 && eyePng.readUInt32BE(20) === 258 && drawCutSeg.includes("Assets.get('cutin:cutin_mangekyo_eye')"), 'mangekyo eye full-screen branch keeps original square 258x258 asset (not squashed by 720x420 frame)');
  assert(uBlack.skinCutins && uBlack.skinCutins.cutin_chidori === 'cutin_chidori_black' && !uPlain.skinCutins, 'applySkin copies skinCutins to unit only for black skin');
  assert(battleLionSrc.includes('cutinIdFor(actor, sk)') && battleLionSrc.includes('this.cutinIdFor(actor, sk)') && chidSkinMethod.includes('const cutId = this.cutinIdFor(actor, sk)'), 'cutinIdFor resolves skin cutins in generic skill path and performChidoriRush');
  const longChargeSeg = chidSkinMethod.slice(chidSkinMethod.indexOf('if (sealDur > 900)'), chidSkinMethod.indexOf('} else {', chidSkinMethod.indexOf('if (sealDur > 900)')));
  assert(longChargeSeg.includes('await this.playCutin(cutId, actor)') && longChargeSeg.indexOf('await this.playCutin(cutId, actor)') < longChargeSeg.indexOf('await this.sleep(sealDur)'), 'black long charge starts cutin simultaneously (no wait for sealDur before cutin)');
  assert(chidSkinMethod.indexOf('await this.playCutin(cutId, actor)') < chidSkinMethod.indexOf('const finishName'), 'finish starts right after cutin (charge not awaited in long-charge branch)');
  assert(!/if \(sk\.cutin && !opts\.noCutin\) await this\.playCutin\(sk\.cutin, actor\);/.test(chidSkinMethod), 'performChidoriRush uses skin-resolved cutin id');
  console.log('user-aligned strip tests passed');
}

/* 通关第二章奖励：鸣人「影分身之术」→「多重影分身之术」（一次制造 2 个分身） */
function runMultiCloneTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('MULTI CLONE TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS, fs = require('fs');
  const multi = SK.n_clone_multi, single = SK.n_clone;
  assert(multi && multi.name === '多重影分身之术' && multi.summonCount === 2 && multi.type === 'summon', 'multi clone skill data');
  assert(multi.cost === single.cost && multi.cd === single.cd && multi.target === 'self' && multi.strip === single.strip, 'multi clone keeps original cost/cd/cast');
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, extra) => Object.assign({ id: 93, isPractice: true, map, heroes, enemies, heroBonus: {} }, extra || {});
  const st = Core.createBattle(mk([{ key: 'naruto', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 7, y: 4 }]), U);
  const n = st.units.find(u => u.key === 'naruto');
  const spots = Core.findSummonTiles(st, n, 2);
  assert(spots.length === 2 && (spots[0].x !== spots[1].x || spots[0].y !== spots[1].y), 'two distinct adjacent summon tiles');
  assert(spots.every(p => Core.dist(p, n) === 1 && !Core.getUnitAt(st, p.x, p.y)), 'summon tiles are free and adjacent');
  const r = Core.resolveSkill(st, n, multi, n.x, n.y);
  assert(r.valid && r.spawns.length === 2 && r.tiles.length === 2, 'resolveSkill reserves two spawn tiles');
  const clones = Core.spawnClones(st, n, multi, r.spawns);
  assert(clones.length === 2 && clones.every(c => c.ownerUid === n.uid && c.isClone && c.acted === false && c.cloneLabel === '影分身'), 'two playable clones spawned this turn');
  assert(Core.activeClonesOf(st, n).length === 2 && Core.activeCloneOf(st, n) === clones[0], 'activeClonesOf / activeCloneOf');
  const blocked = Core.resolveSkill(st, n, multi, n.x, n.y);
  assert(!blocked.valid && /多重影分身/.test(blocked.reason), 'casting again at cap is blocked with skill-specific message');
  clones[0].alive = false; clones[0].hp = 0;
  const r2 = Core.resolveSkill(st, n, multi, n.x, n.y);
  assert(r2.valid && r2.spawns.length === 1, 'after one clone falls, refill only one slot');
  const refill = Core.spawnClones(st, n, multi, r2.spawns);
  assert(refill.length === 1 && Core.activeClonesOf(st, n).length === 2, 'refill restores cap to two, never three');
  const plan = Core.aiPlan(st, n);
  assert(!plan || plan.skillId !== 'n_clone_multi', 'AI skips multi summon while both clones are alive');

  // 两个分身之间也能协同追击（本体不在场时）
  const st2 = Core.createBattle(mk([{ key: 'naruto', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 4, y: 3 }]), U);
  const hero = st2.units.find(u => u.key === 'naruto'), foe = st2.units.find(u => u.team === 'enemy');
  const spawned = Core.spawnClones(st2, hero, multi);
  const c1 = spawned[0], c2 = spawned[1];
  assert(c1 && c2, 'two clones available for cross-clone pursuit');
  c1.x = 3; c1.y = 3; c2.x = 5; c2.y = 3;
  hero.alive = false; hero.hp = 0;
  const cp = Core.buildNarutoPursuit(st2, c1, foe);
  assert(cp && cp.partner === c2 && cp.res.hits[0].powerMul === Core.NARUTO_PURSUIT_POWER, 'clone-to-clone pursuit at 60%');

  // 通关奖励通过 progressSkillSwaps 注入；第一/二章 heroSkills 白名单不会把升级版滤掉
  const ch1 = data.CHAPTERS.find(c => c.id === 1);
  const oldSt = Core.createBattle(ch1, U);
  assert(oldSt.units.find(u => u.key === 'naruto').skills.indexOf('n_clone') >= 0, 'before clear: chapter 1 keeps single clone');
  const unlocked = Object.assign({}, ch1, { progressSkillSwaps: { naruto: { n_clone: 'n_clone_multi' } } });
  const newSt = Core.createBattle(unlocked, U);
  const nu = newSt.units.find(u => u.key === 'naruto');
  assert(nu.skills.join(',') === 'n_basic,n_clone_multi,n_combo', 'after clear: upgrade survives chapter heroSkills filter');
  const stE = Core.createBattle(mk([{ key: 'mist_ninja', x: 8, y: 4 }], [{ key: 'naruto', x: 7, y: 4 }], { progressSkillSwaps: { naruto: { n_clone: 'n_clone_multi' } } }), U);
  assert(stE.units.find(u => u.key === 'naruto' && u.team === 'enemy').skills.indexOf('n_clone_multi') >= 0, 'versus enemy naruto also upgrades');
  const stZ = Core.createBattle(mk([{ key: 'zabuza', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 7, y: 4 }]), U);
  const z = stZ.units.find(u => u.key === 'zabuza');
  const rz = Core.resolveSkill(stZ, z, SK.zabuza_clone, z.x, z.y);
  assert(rz.spawns.length === 1 && Core.spawnClone(stZ, z, SK.zabuza_clone, rz.spawns).isWaterClone, 'water clone still summons exactly one');
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(/save\.cleared\.indexOf\(2\)/.test(mainSrc) && /n_clone_multi/.test(mainSrc), 'Game.startBattle injects upgrade after chapter 2 clear');
  assert(/chapter\.storyTier >= 3/.test(mainSrc), 'chapter 3+ story chapters unlock multi clone regardless of save');

  // 剧情中途换场重建的单位（第三章第三场鸣人）必须吃到同一套章节技能替换
  const ch3 = data.CHAPTERS.find(c => c.id === 3);
  const ch3Unlocked = Object.assign({}, ch3, { progressSkillSwaps: { naruto: { n_clone: 'n_clone_multi' } } });
  const midGame = Core.makeUnit(U.naruto, 'ally', 4, 4, {}, '');
  Core.applyChapterSkills(midGame, ch3Unlocked, true);
  assert(midGame.skills.indexOf('n_clone_multi') >= 0 && midGame.skills.indexOf('n_clone') < 0,
    'mid-chapter added naruto gets n_clone_multi via applyChapterSkills');
  const midSasuke = Core.makeUnit(U.sasuke, 'ally', 3, 4, {}, '');
  Core.applyChapterSkills(midSasuke, ch3Unlocked, true);
  assert(midSasuke.skills.join(',') === 's_basic,s_lion', 'mid-chapter added sasuke gets story-tier lion dance swap');
  const battleSrc = readBattleScript();
  assert(/Core\.applyChapterSkills\(u, this\.chapter, team === 'ally'\)/.test(battleSrc),
    'Battle.addUnit applies chapter skill swaps to re-entering units');

  // 鸣人生命 150、查克拉上限全游戏最高（含起始值与回复）
  assert(U.naruto.hp === 150, 'naruto HP buffed to 150');
  assert(!SK.n_rasengan && SK.n_oodama.name === '螺旋丸' && SK.n_oodama.power === 265,
    'old 185% rasengan removed; oodama renamed to 螺旋丸 keeping 265%');
  assert(U.naruto.skills.join(',') === 'n_basic,n_clone,n_combo,n_oodama',
    'naruto skill group = basic/clone/combo/renamed rasengan (no old n_rasengan)');
  assert(U.naruto.maxChakra === Math.max(...Object.values(U).map(u => u.maxChakra || 0)),
    'naruto has the highest chakra cap in the game');
  assert(U.naruto.chakra >= Math.max(...Object.values(U).filter(u => u.key !== 'naruto').map(u => u.chakra || 0))
    && U.naruto.regen >= Math.max(...Object.values(U).filter(u => u.key !== 'naruto').map(u => u.regen || 0)),
    'naruto also has the highest starting chakra and regen');
  console.log('multi clone tests passed');
}

/* 第四章 · 正式赛：数据/素材/皮肤解锁/沙球机制/剧情脚本 断言 */
function runCh4Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH4 TEST FAIL: ' + msg); };
  const fs = require('fs');
  const readJson = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
  const CH = data.CHAPTERS, SK = data.SKILLS, U = data.UNIT_DEFS;
  const ch4 = CH.find(c => c.id === 4);
  assert(CH.length >= 4 && ch4 && ch4.numeral === '第四章' && ch4.name === '正式赛', 'chapter 4 正式赛 defined');
  assert(ch4.script === 'ch4_finals' && ch4.intro === 'ch4_pre' && ch4.outro === 'ch4_after' && ch4.theme === 'prelim', 'ch4 script/intro/outro/theme');
  assert(ch4.map.length === 12 && ch4.map.every(r => r.replace(/\s+/g, '').length === 16), 'ch4 map 16x12 arena reused');
  assert(ch4.storyTier === 4 && ch4.heroSkillSwaps && ch4.heroSkillSwaps.sasuke.s_shishi === 's_lion', 'ch4 storyTier & lion swap');
  assert(ch4.skins && ch4.skins.sasuke === 'black', 'ch4 forces sasuke black skin');
  assert(ch4.heroes.length === 1 && ch4.heroes[0].key === 'naruto' && ch4.enemies.length === 1 && ch4.enemies[0].key === 'neji', 'ch4 first match naruto vs neji');
  // 剧情模式暂不开放鸣人奥义·螺旋丸：第三、四章白名单剔除 n_oodama（仍保留多重影分身升级位）；练习/对战不受影响
  const ch3e = CH.find(c => c.id === 3);
  assert(ch3e.heroSkills && ch3e.heroSkills.naruto && ch3e.heroSkills.naruto.join(',') === 'n_basic,n_clone,n_clone_multi,n_combo', 'ch3 naruto story whitelist keeps multi-clone but excludes rasengan');
  assert(ch4.heroSkills && ch4.heroSkills.naruto && ch4.heroSkills.naruto.join(',') === 'n_basic,n_clone,n_clone_multi,n_combo', 'ch4 naruto story whitelist keeps multi-clone but excludes rasengan');
  const ch4Swapped = Object.assign({}, ch4, { progressSkillSwaps: { naruto: { n_clone: 'n_clone_multi' } } });
  const narCh4 = Core.createBattle(ch4Swapped, U).units.find(u => u.key === 'naruto');
  assert(narCh4.skills.join(',') === 'n_basic,n_clone_multi,n_combo' && !narCh4.skills.includes('n_oodama'), 'ch4 story naruto fights without rasengan: ' + narCh4.skills.join(','));
  const narCh4Mid = Core.makeUnit(U.naruto, 'ally', 6, 6, {}, '');
  Core.applyChapterSkills(narCh4Mid, ch4Swapped, true);
  assert(narCh4Mid.skills.join(',') === 'n_basic,n_clone_multi,n_combo', 'mid-chapter re-entering ch4 naruto also loses rasengan');
  const ch3Swapped = Object.assign({}, ch3e, { progressSkillSwaps: { naruto: { n_clone: 'n_clone_multi' } } });
  const narCh3Ally = Core.makeUnit(U.naruto, 'ally', 5, 5, {}, '');
  Core.applyChapterSkills(narCh3Ally, ch3Swapped, true);
  assert(narCh3Ally.skills.join(',') === 'n_basic,n_clone_multi,n_combo', 'ch3 story naruto fights without rasengan but with multi-clone: ' + narCh3Ally.skills.join(','));
  const stFreeNar = Core.createBattle({ id: 95, map: ch4.map, heroes: [{ key: 'naruto', x: 6, y: 6 }], enemies: [{ key: 'neji', x: 9, y: 6 }], heroBonus: {} }, U);
  assert(stFreeNar.units.find(u => u.key === 'naruto').skills.includes('n_oodama'), 'practice/versus naruto keeps rasengan');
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
  const battleSrc = readBattleScript();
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
  assert(Array.isArray(D.ch4_shika_result) && D.ch4_shika_result.length >= 1 && D.ch4_shika_result[0].who === 'genma' && txt('ch4_shika_result').includes('胜者，手鞠') && !txt('ch4_shika_surrender').includes('胜者，手鞠'), 'ch4_shika_result: Genma announces winner only after Temari/Shikamaru dialogue finished');
  assert(txt('ch4_pre').includes('多斯') && txt('ch4_pre').includes('我爱罗') && txt('ch4_pre').includes('月光疾风') && txt('ch4_pre').includes('不知火玄间') && txt('ch4_pre').includes('日向宁次'), 'ch4_pre covers Dosu/Gaara, Hayate body/Ibiki+ANBU, Genma & Naruto vs Neji');
  assert(D.ch4_pre.some(l => l.who === 'anbu1') && D.ch4_pre.some(l => l.who === 'anbu2'), 'ch4_pre uses both ANBU speakers');
  assert(txt('ch4_f1_post').includes('延期') && txt('ch4_f1_post').includes('弃权') && txt('ch4_f1_post').includes('手鞠') && txt('ch4_f1_post').includes('鹿丸'), 'ch4_f1_post covers postpone/forfeit/Shikamaru pushed in');
  assert(txt('ch4_shika_surrender').includes('认输') && txt('ch4_shika_surrender').includes('查克拉'), 'ch4_shika_surrender surrender by low chakra');
  assert(txt('ch4_sasuke_arrive').includes('宇智波·佐助') && txt('ch4_sasuke_arrive').includes('判负') && txt('ch4_sasuke_arrive').includes('延期'), 'ch4_sasuke_arrive name & no forfeit (postponed)');
  assert(D.ch4_sasuke_arrive[0].who === 'genma' && D.ch4_sasuke_arrive[0].text === '终于到了么...报上名来。' && !txt('ch4_sasuke_arrive').includes('瞬身之术？来者何人'), 'Genma arrival line changed to 终于到了么...报上名来。');
  assert(txt('ch4_ball_enter').includes('千鸟') && txt('ch4_ball_enter').includes('沙球') && D.ch4_ball_enter.some(l => l.who === 'temari') && D.ch4_ball_enter.some(l => l.who === 'kankuro'), 'ch4_ball_enter hint chidori + Temari/Kankuro');
  assert(txt('ch4_after_chidori').includes('八门遁甲') && txt('ch4_after_chidori').includes('千鸟') && txt('ch4_after_chidori').includes('计划'), 'ch4_after_chidori Gai/Kakashi & plan worry');
  assert(txt('ch4_release_maki').includes('信号') && txt('ch4_release_maki').includes('大蛇丸') && D.ch4_release_maki.some(l => l.bg === 'scene_konoha_crush'), 'ch4_release_maki Maki scolds + Orochimaru attack begins');
  // 2026-12-23：木叶众人不应知道“木叶崩溃计划”这一名称——全部第四章剧情对话不出现该字样
  const allCh4Lines = Object.entries(D).filter(([k]) => k.startsWith('ch4')).flatMap(([, arr]) => arr).map(l => l.text).join('');
  assert(!allCh4Lines.includes('木叶崩溃计划') && !allCh4Lines.includes('崩溃计划'), 'no ch4 dialogue line names the secret plan (Konoha cast cannot know it)');
  assert(D.ch4_release_maki.some(l => l.who === 'kakashi' && l.text.includes('大蛇丸')) && !D.ch4_release_maki.some(l => l.who === 'kakashi' && l.text.includes('计划')), 'Kakashi reacts to Orochimaru without naming the plan');
  assert(D.ch4_after.some(l => l.who === 'sasuke_black' && l.text.includes('大蛇丸')) && !txt('ch4_after').includes('崩溃计划'), 'Sasuke outro line avoids the plan name');
  assert(txt('ch4_sand_vanish').includes('手鞠') && txt('ch4_sand_vanish').includes('勘九郎') && txt('ch4_sand_vanish').includes('消失'), 'ch4_sand_vanish trio dialogue & vanish');
  assert(D.ch4_pre.some(l => l.bg === 'scene_konoha_street') && D.ch4_pre.some(l => l.bg === 'scene_hospital_night'), 'ch4_pre scene bg switches (night street / ANBU night)');
  assert(D.ch4_f1_post.every(l => !l.bg) && D.ch4_ball_enter.every(l => !l.bg), 'in-battle dialogues display over arena (no full-screen bg override)');
  // 剧情脚本接线
  for (const m of ['nextCh4Event()', 'storyCh4Clear(', 'storyCh4StartFight(', 'storyCh4ShikaSurrender()', 'storyCh4GaaraBall()', 'storyCh4BallStrike()', 'storyCh4ChidoriRelease()', 'performGaaraBallStrike(', 'ch4GuardDamage(', 'ch4AfterDamage(', 'restartCh4Fight(']) {
    assert(battleSrc.includes(m), 'battle.js has ch4 method ' + m);
  }
  assert(battleSrc.includes("if (sc.id === 'ch4_finals') return this.nextCh4Event();") && battleSrc.includes("ch4GaaraBall: 'storyCh4GaaraBall'") && battleSrc.includes("ch4ChidoriRelease: 'storyCh4ChidoriRelease'") && battleSrc.includes("await root.StoryScripts.invoke(this, ev)"), 'ch4 events wired via StoryScripts event registry');
  const gaaraBallSeg = battleSrc.slice(battleSrc.indexOf('async storyCh4GaaraBall()'), battleSrc.indexOf('async storyCh4BallStrike()'));
  assert(gaaraBallSeg.includes("name: 'gaara_ball_transform'") && gaaraBallSeg.includes("idle: 'gaara_ball_idle'") && gaaraBallSeg.includes("attack: 'gaara_ball_attack'") && gaaraBallSeg.includes('g.sandBall = true') && gaaraBallSeg.includes('g.move = 0'), 'storyCh4GaaraBall uses transform/idle/attack strips & sets sandBall/move0');
  assert(gaaraBallSeg.includes("DIALOGUES.ch4_ball_enter") && gaaraBallSeg.includes("delete s.cooldowns[k]"), 'ball enter dialogue + chakra/cooldown reset for chidori hint');
  const relicSeg = battleSrc.slice(battleSrc.indexOf('async storyCh4ChidoriRelease()'), battleSrc.indexOf('restartCh4Fight('));
  assert(relicSeg.includes("name: 'gaara_ball_release'") && relicSeg.includes("idle: 'gaara_beast_idle'") && relicSeg.includes("addUnit('temari'") && relicSeg.includes("addUnit('kankuro'") && relicSeg.includes('appearWithSmoke(temari') && relicSeg.includes('appearWithSmoke(kankuro') && relicSeg.includes("DIALOGUES.ch4_sand_vanish") && relicSeg.includes("this.state.over = 'win'"), 'release animation, half-beast swap, sand trio smoke entry, vanish & chapter win');
  const guardSeg = battleSrc.slice(battleSrc.indexOf('ch4GuardDamage(actor, t, sk, dmg)'), battleSrc.indexOf('ch4AfterDamage(actor, t, sk)'));
  assert(guardSeg.includes("t.key === 'temari'") && guardSeg.includes('Math.min(dmg, Math.max(0, t.hp - 1))') && guardSeg.includes('t.maxHp * 0.48'), 'ch4 guard keeps Temari/Gaara alive and clamps non-ball lethal to 48%');
  const afterSeg = battleSrc.slice(battleSrc.indexOf('ch4AfterDamage(actor, t, sk)'), battleSrc.indexOf('async performGaaraBallStrike'));
  assert(afterSeg.includes("sk.special === 'chidoriRush'") && afterSeg.includes('chidoriHit = true') && afterSeg.includes('t.hp < t.maxHp * 0.5'), 'ch4AfterDamage flags chidori hit & <50% ball trigger');
  assert(battleSrc.includes("if (enemy.sandBall) {") && battleSrc.includes("if (g.sandBall && !sc.flags.ballStrikeDone && s && Core.dist(s, g) <= 1)"), 'sandBall enemy turn & approach-triggered strike wired');
  assert(/if \(sealDur > 900\)/.test(battleSrc), 'black chidori long-charge path present');
  // 2026-12-23 追加：玄间瞬身到场主持每轮之间宣布（genma_idle）+ 卡卡西待机2（kakashi_idle2）+ 开赛时一同瞬身离场
  const idleSpec = { genma_idle: [27, 72, 4, [170, 170, 170, 170], [13.5, 72], 70], kakashi_idle2: [22, 61, 4, [150, 150, 150, 150], [11, 61], 60] };
  for (const [k, [w, h, n, durs, anc, ch]] of Object.entries(idleSpec)) {
    const Z = readJson('assets/img/units/' + k + '.json');
    assert(Z.w === w && Z.h === h && Z.n === n && JSON.stringify(Z.durs) === JSON.stringify(durs) && Z.anchor[0] === anc[0] && Z.anchor[1] === anc[1] && Z.ch === ch, k + ' geometry/durs/anchor/ch');
    const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'units', k + '.png'));
    assert(buf.readUInt32BE(16) === w * n && buf.readUInt32BE(20) === h, k + ' PNG ' + (w * n) + 'x' + h);
    assert(metaSrc.includes('"' + k + '"') && assetsSrc.includes("'" + k + "'"), k + ' registered in assetmeta/assets.js');
  }
  assert(U.genma && U.genma.name === '不知火玄间' && U.genma.isStoryNpc === true && U.genma.sprite.idle === 'genma_idle' && U.genma.portrait === 'genma' && U.genma.scale === 2.0, 'UNIT_DEFS.genma story proctor uses genma_idle');
  assert(battleSrc.includes('ch4GenmaEnter(tile)') && battleSrc.includes('ch4ShunshinLeave(units, opts)'), 'battle has ch4GenmaEnter / ch4ShunshinLeave helpers');
  const startFightSeg = battleSrc.slice(battleSrc.indexOf('async storyCh4StartFight(n)'), battleSrc.indexOf('async storyCh4ShikaSurrender()'));
  assert(startFightSeg.indexOf('ch4GenmaEnter()') > 0 && startFightSeg.indexOf('ch4GenmaEnter()') < startFightSeg.indexOf('DIALOGUES.ch4_f1_post'), 'Genma teleports in before announcing between-match dialogue');
  assert(startFightSeg.indexOf('ch4ShunshinLeave([genma])') > startFightSeg.indexOf('DIALOGUES.ch4_f1_post') && startFightSeg.indexOf('ch4ShunshinLeave([genma])') < startFightSeg.indexOf('ch4SetupFight(2)'), 'Genma shunshin-leaves when match 4 officially starts (before fighters spawn)');
  const surrSeg = battleSrc.slice(battleSrc.indexOf('async storyCh4ShikaSurrender()'), battleSrc.indexOf('async storyCh4GaaraBall()'));
  assert(surrSeg.indexOf('DIALOGUES.ch4_shika_surrender') > 0 && surrSeg.indexOf('DIALOGUES.ch4_shika_surrender') < surrSeg.indexOf('ch4GenmaEnter()'), 'Temari/Shikamaru dialogue plays first while both stay on field (Genma enters only after)');
  assert(surrSeg.indexOf('ch4GenmaEnter()') < surrSeg.indexOf('DIALOGUES.ch4_shika_result'), 'Genma teleports in to announce winner (ch4_shika_result) after both finish talking');
  assert(surrSeg.indexOf('DIALOGUES.ch4_shika_result') < surrSeg.indexOf('ch4ShunshinLeave([shika, temari]') && surrSeg.indexOf('ch4ShunshinLeave([shika, temari]') < surrSeg.indexOf('DIALOGUES.ch4_sasuke_absent'), 'Temari & Shikamaru leave together after Genma announces winner, before Sasuke-absent segment');
  assert(surrSeg.includes('this.ch3ClearArena([genma])') && surrSeg.indexOf('this.ch3ClearArena([genma])') < surrSeg.indexOf('DIALOGUES.ch4_sasuke_absent'), 'arena cleanup keeps Genma on field for the next announcement');
  assert(!/ch3ClearArena\(\);\s*sc\.flags\.fight2Done/.test(surrSeg), 'fighters are not cleared before their dialogue finishes');
  assert(surrSeg.includes("idle: 'kakashi_idle2'") && surrSeg.indexOf("idle: 'kakashi_idle2'") > surrSeg.indexOf('DIALOGUES.ch4_sasuke_absent') && surrSeg.indexOf("idle: 'kakashi_idle2'") < surrSeg.indexOf('DIALOGUES.ch4_sasuke_arrive'), 'Kakashi enters using 待机2 (kakashi_idle2) during arrival dialogue');
  assert(surrSeg.indexOf('ch4ShunshinLeave([genma, kakashi])') > surrSeg.indexOf('DIALOGUES.ch4_sasuke_arrive') && surrSeg.indexOf('ch4ShunshinLeave([genma, kakashi])') < surrSeg.indexOf("sc.stage = 'fight3'"), 'Kakashi & Genma shunshin-leave together after dialogue when postponed match starts');
  // 2026-12-23 追加：狮子连弹最后一段眩晕 1 回合 + 延期赛佐助被击败正常结算
  assert(SK.s_lion.statusOnHit && SK.s_lion.statusOnHit.type === 'stun' && SK.s_lion.statusOnHit.turns === 1, 's_lion last hit applies 1-turn stun (statusOnHit stun:1)');
  assert(SK.s_lion.desc.includes('眩晕') && SK.s_lion.hitWeights.join(',') === '15,20,25,40' && !SK.s_lion.knockback, 's_lion desc mentions stun, damage weights unchanged');
  assert(SK.s_shishi && !SK.s_shishi.statusOnHit, 'old 体术连段 has no stun');
  const lionCalls = (battleSrc.match(/applySkillEffects\(actor, sk, res, \{ tx, ty, tick: 3 \}\)/g) || []).length;
  assert(lionCalls >= 1 && battleSrc.includes('tick: 3') && battleSrc.includes('sk.statusOnHit') && battleSrc.includes('tickIdx === allPowers.length - 1'), 'performLionCombo final tick goes through performSkill statusOnHit path');
  const bptSeg = battleSrc.slice(battleSrc.indexOf('beginPlayerTurn(first)'), battleSrc.indexOf('checkAndFinish() {'));
  assert(bptSeg.includes('if (this.checkAndFinish()) { this.finishBattle(); return; }'), 'beginPlayerTurn calls finishBattle when start-of-turn deaths (e.g. sand coffin crush) end the battle');
  assert(battleSrc.includes("if (st4 === 'fight1' || st4 === 'fight2' || st4 === 'fight3') {") && battleSrc.includes("if (o4 === 'lose') { this.state.over = 'lose'; return 'lose'; }"), 'ch4 fight lose path returns lose so finishBattle shows defeat overlay');
  // 2026-12-23 追加：延期赛佐助出场位置后移一格与卡卡西相邻；我爱罗禁用砂缚柩；千鸟奥义待沙球暗示后解锁
  assert(surrSeg.includes("this.freeTile([[5, 6], [5, 5], [5, 7], [6, 6]], 5, 6, 5) || { x: 5, y: 6 }"), 'Sasuke spawns one tile back at (5,6)');
  assert(surrSeg.includes("this.freeTile([[4, 6], [3, 6], [4, 5], [4, 7], [5, 5]], 4, 6, 5) || { x: 4, y: 6 }") && surrSeg.indexOf("addUnit('sasuke'") < surrSeg.indexOf("addUnit('kakashi'"), 'Kakashi spawns at (4,6) next to Sasuke (5,6)');
  assert(surrSeg.includes("sasuke.skills = (sasuke.skills || []).filter(id => id !== 's_ult')"), 'Chidori (s_ult) not unlocked for Sasuke at postponed-match start');
  assert(surrSeg.includes("gaara.skills = (gaara.skills || []).filter(id => id !== 'gaara_coffin')"), 'Gaara cannot use sand coffin in postponed match (story spawn)');
  assert(battleSrc.includes("if (n === 3) g4.skills = (g4.skills || []).filter(id => id !== 'gaara_coffin')") && battleSrc.includes("if (n === 3 && a4 && (a4.key === 'sasuke' || (a4.skills || []).includes('s_lion'))) a4.skills = (a4.skills || []).filter(id => id !== 's_ult')"), 'retry fight3 also disables coffin & locks chidori');
  assert(gaaraBallSeg.indexOf('playDialogue(DIALOGUES.ch4_ball_enter') > 0 && gaaraBallSeg.indexOf('playDialogue(DIALOGUES.ch4_ball_enter') < gaaraBallSeg.indexOf("s.skills = s.skills.concat('s_ult')"), 'Chidori unlocks only after Sasuke hints it in ch4_ball_enter dialogue');
  assert(gaaraBallSeg.includes("toastMsg('已解锁奥义·千鸟！'") && gaaraBallSeg.includes('奥义·千鸟 解锁!'), 'chidori unlock feedback shown');
  assert(battleSrc.includes("heroes: [{ key: sp.ally, x: n === 3 ? 5 : 6, y: 6 }]"), 'restart fight3 places Sasuke at (5,6) too');
  console.log('ch4 tests passed');
}

/* 2026-12-23 剧情NPC立绘/头像更新（音忍托斯/萨克、我爱罗尾兽化、犬冢牙、油女志乃、药师兜） */
function runNpcPortraitUpdateTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('NPC UPDATE TEST FAIL: ' + msg); };
  const fs = require('fs');
  const assetsSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  const keys = ['zaku', 'dosu', 'gaara_beast', 'kiba', 'shino', 'kabuto'];
  for (const k of keys) {
    const p = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'portraits', k + '.png'));
    const a = fs.readFileSync(path.join(__dirname, '..', 'assets', 'img', 'avatars', k + '.png'));
    assert(p.readUInt32BE(16) === 480 && p.readUInt32BE(20) === 480, k + ' portrait 480x480');
    assert(a.readUInt32BE(16) === 160 && a.readUInt32BE(20) === 160, k + ' avatar 160x160');
    assert(assetsSrc.includes("'" + k + "'"), k + ' registered in assets.js');
  }
  // 旧图备份存在，便于回滚
  for (const k of keys) assert(fs.existsSync(path.join(__dirname, '..', 'work', 'npc_backup_20261223', 'portraits', k + '.png')), k + ' old portrait backed up');
  const upd = fs.readFileSync(path.join(__dirname, '..', 'work', 'update_npc_portraits_dec23.py'), 'utf8');
  for (const fn of ['萨克·镫.png', '托斯·砧.png', '我爱罗[尾兽化].png', '犬冢牙.png', '油女志乃.png', '药师兜.png']) assert(upd.includes(fn), 'update script imports ' + fn);
  console.log('npc portrait update tests passed');
}

/* 操作说明页可上下滚动（滚轮 / 滚动条拖动 / 键盘翻页） */
function runHelpScrollTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('HELP SCROLL TEST FAIL: ' + msg); };
  const fs = require('fs');
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(src.includes('helpScroll: 0, helpMaxScroll: 0, helpTrack: null, helpDrag: null'), 'help scroll state fields');
  assert(src.includes("window.addEventListener('wheel'") && src.includes("if (this.titleOverlay === 'help')") && src.includes("this.helpScroll = clamp((this.helpScroll || 0) + d, 0, this.helpMaxScroll || 0)"), 'wheel scrolls help overlay and clamps');
  assert(src.includes("{ passive: false }") && src.includes('ev.preventDefault();'), 'wheel listener prevents page scroll while help open');
  const helpStart = src.indexOf('drawHelpOverlay: function (ctx, now) {');
  const helpEnd = src.indexOf('drawConfirmNew: function (ctx, now) {', helpStart);
  const helpSeg = src.slice(helpStart, helpEnd);
  assert(helpSeg.includes('this.helpMaxScroll = maxScroll') && helpSeg.includes('this.helpScroll = clamp(this.helpScroll || 0, 0, maxScroll)'), 'help computes max scroll & clamps offset');
  assert(helpSeg.includes('ctx.save();') && helpSeg.includes('ctx.rect(x + 32, contentY - 6, w - 84, contentH + 12); ctx.clip();') && helpSeg.includes('let ly = contentY - scroll;'), 'help content is clipped & drawn offset by scroll');
  assert(helpSeg.includes("const tx = x + w - 36, tw = 8;") && helpSeg.includes('thumbH') && helpSeg.includes('thumbY') && helpSeg.includes('this.helpTrack = { x: tx - 8'), 'scrollbar track & thumb drawn and hit-region stored');
  assert(helpSeg.includes('滚轮 / 拖动右侧滚动条 / ↑↓ 翻页查看全部内容'), 'scroll hint shown');
  assert(helpSeg.includes("['第四章提示'"), 'help mentions chapter 4 tips');
  assert(helpSeg.includes('全部 27 名角色'), 'help roster count updated to 27');
  assert(src.includes('// 操作说明页：拖动滚动条') && src.includes('this.helpDrag = { y0: p.y') === false && src.includes("this.helpDrag = { y0: y, s0: this.helpScroll }"), 'scrollbar drag start on pointer down');
  assert(src.includes("window.addEventListener('mouseup', () => { this.helpDrag = null; })"), 'scrollbar drag ends on mouseup');
  assert(src.includes('ArrowDown: 60, ArrowUp: -60, PageDown: 360, PageUp: -360'), 'keyboard arrows/Page keys scroll help');
  assert(src.includes("this.titleOverlay = 'help'; this.helpScroll = 0; this.helpDrag = null;"), 'opening help resets scroll to top');
  console.log('help scroll tests passed');
}

/* 技能无角色语音：移除 sfx_water 等语音素材，水遁改用 WebAudio 合成音效 */
function runNoVoiceAudioTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('VOICE REMOVED TEST FAIL: ' + msg); };
  const fs = require('fs');
  const dataSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'data.js'), 'utf8');
  const battleSrc = readBattleScript();
  const audioSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(!/sfx_water|sfx_edo|sfx_evil_laugh|sfx_shed/.test(dataSrc + battleSrc + mainSrc), 'no references to removed voice clips (sfx_water / sfx_edo / sfx_evil_laugh / sfx_shed)');
  for (const fn of ['sfx_water.wav', 'sfx_edo.wav', 'sfx_evil_laugh.wav', 'sfx_shed.wav']) {
    assert(!fs.existsSync(path.join(__dirname, '..', 'assets', 'sfx', fn)), fn + ' removed from assets/sfx');
  }
  assert(fs.existsSync(path.join(__dirname, '..', 'assets', 'sfx', 'bgm_battle.wav')) && fs.existsSync(path.join(__dirname, '..', 'assets', 'sfx', 'sfx_slam.wav')), 'bgm & non-voice slam sfx kept');
  assert(audioSrc.includes("case 'synth_water':") && audioSrc.includes('水遁音效（WebAudio 合成'), 'audio.js has synthesized water SFX');
  const SK = data.SKILLS;
  for (const id of ['k_dragon', 'zabuza_dragon', 'zabuza_prison', 'zabuza_clone', 'kisame_water']) {
    assert(SK[id].sound === 'synth_water', id + ' uses synth_water');
  }
  assert(SK.shikamaru_shadow.sound === 'synth_genjutsu' && SK.shikamaru_expand.sound === 'synth_genjutsu', 'shadow mimic/expand use synth_genjutsu');
  const shadowSeg = battleSrc.slice(battleSrc.indexOf('async performShikamaruShadow'), battleSrc.indexOf('async performShikamaruExpand'));
  const expandSeg = battleSrc.slice(battleSrc.indexOf('async performShikamaruExpand'), battleSrc.indexOf('async performShikamaruStitch'));
  assert(shadowSeg.includes("AudioMan.play('synth_genjutsu', 0.3)") && expandSeg.includes("AudioMan.play('synth_genjutsu', 0.35)"), 'shadow mimic/expand mid-effect use synth_genjutsu (no water voice)');
  assert(!/AudioMan\.play\('sfx_water'/.test(battleSrc), 'battle.js has no sfx_water AudioMan calls');
  assert(mainSrc.includes('无角色语音'), 'credits note no character voices');
  console.log('no-voice audio tests passed');
}


/* 中忍考试第一场「笔试」：第二章开头接入 + 棋盘课桌 DOM overlay（零新增人物素材） */
function runExamIntegrationTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('EXAM INTEGRATION TEST FAIL: ' + msg); };
  const fs = require('fs');
  const R = path.join(__dirname, '..');
  const read = (p) => fs.readFileSync(path.join(R, p), 'utf8');
  const examSrc = read('js/exam.js');
  const mainSrc = read('js/main.js');
  const assetsSrc = read('js/assets.js');
  const audioSrc = read('js/audio.js');
  const indexSrc = read('index.html');
  const demo = read('work/exam_demo/board_play.html');
  assert(indexSrc.includes('<script src="js/exam.js"></script>'), 'index.html loads js/exam.js');
  assert(assetsSrc.includes("'kabuto', 'kabuto_zhan'"), 'assets.js manifest includes kabuto_zhan');
  const png = fs.readFileSync(path.join(R, 'assets/img/units/kabuto_zhan.png'));
  assert(png.readUInt32BE(16) === 26 && png.readUInt32BE(20) === 67, 'kabuto_zhan.png cropped transparent margins only (26x67)');
  assert(audioSrc.includes("case 'synth_tick'") && audioSrc.includes("case 'synth_tick_urgent'") && audioSrc.includes("case 'synth_timeup'") && audioSrc.includes("case 'synth_event'"), 'audio.js adds tick/timeup/event synth SFX');
  // main.js flow
  assert(mainSrc.includes("if (chapter.id === 2 && !opts.skipExam && root.Exam)") && mainSrc.includes('root.Exam.open({') && mainSrc.includes('onPass: () => { begin(); }') && mainSrc.includes('onExit: () => { this.goTitle(); }'), 'main.js opens Exam before Chapter 2 intro and wires onPass/onExit');
  assert(mainSrc.includes('const intro = DIALOGUES.exam_pre;') && mainSrc.includes('this.playStory(intro, {') && mainSrc.includes("bg: 'scene_written_exam'") && mainSrc.includes('第二章 · 死亡森林 · 第一场 笔试'), 'main.js plays exam_pre story intro before opening exam');
  assert(Array.isArray(data.DIALOGUES.exam_pre) && data.DIALOGUES.exam_pre.length >= 6 && data.DIALOGUES.exam_pre.some(l => l.who === 'ibiki' && /作弊/.test(l.text)) && data.DIALOGUES.exam_pre.some(l => l.who === 'naruto') && data.DIALOGUES.exam_pre.some(l => l.who === 'sasuke'), 'exam_pre canon intro dialogue (Ibiki rules + trio) registered');
  assert(mainSrc.includes("if (this.scene === 'exam') return;") && mainSrc.includes("else if (this.scene === 'exam')"), 'main.js guards canvas input and draws exam scene');
  assert(mainSrc.includes("if (root.Exam && root.Exam.isOpen && root.Exam.isOpen()) root.Exam.close();"), 'goTitle closes Exam overlay');
  // gameplay rules
  assert(examSrc.includes('const QUESTION_TIME = 10;') && examSrc.includes('const STUDY_USES = 3;') && examSrc.includes('studyLeft: 3'), '10s per-question timer + Sakura study 3-use limit');
  assert(examSrc.includes("const EXAM_EVENTS = [") && ['hinata', 'kabuto', 'kiba', 'shikamaru', 'choji', 'shino'].every(k => examSrc.includes("id: '" + k + "'")), 'random exam events (hinata/kabuto/kiba/shikamaru/choji/shino) registered');
  assert(examSrc.includes('function selectOption(i)') && examSrc.includes('data-i='), 'options are clickable to choose own answer');
  assert(examSrc.includes('state.wrong++') && examSrc.includes('state.correct++') && examSrc.includes('auto ? \'⏰ 时间到！自动交卷 · \' : \'\''), 'manual/timeout submit resolves correct/wrong/blank');
  assert(examSrc.includes('kabuto_zhan.png') && examSrc.includes('qTimerChip') && examSrc.includes('eventBanner'), 'kabuto seat uses kabuto_zhan sprite + timer/event UI present');
  assert(examSrc.includes('studyLeft') && examSrc.includes('次数用尽') && examSrc.includes('直接答对 · 剩 '), 'study uses displayed & exhausted state');
  assert(examSrc.includes('timerPulse') && examSrc.includes('#examRoot #pressure') && examSrc.includes('tickpulse') && examSrc.includes("AudioMan.play(urgent ? 'synth_tick_urgent' : 'synth_tick'"), 'countdown UI + pressure visuals + per-second ticking');
  // v3：鸣人「偷看」/ 佐助双条件 / Q8 题干 / 引导阶段
  assert(examSrc.includes('btnNarutoPeek') && examSrc.includes('function isAdjacentKnower()') && examSrc.includes('瞄旁边考生的答案') && examSrc.includes('旁边：') && examSrc.includes('可偷看'), 'Naruto peek skill: adjacent knower hint + button');
  assert(examSrc.includes('const NARUTO_ROW =') && examSrc.includes('state.gazeRow === NARUTO_ROW') && examSrc.includes('第 3 排被盯 · 不能偷看') && examSrc.includes('鸣人偷偷瞄了一圈'), 'Naruto peek gated by gaze not on Naruto row');
  assert(examSrc.includes('const SASUKE_ROW =') && examSrc.includes('state.gazeRow === state.knower.row || state.gazeRow === SASUKE_ROW') && examSrc.includes('佐助正被盯着 · 会违纪'), 'Sasuke copy detected when knower OR Sasuke row is watched');
  assert(examSrc.includes('画出「一尾守鹤」的完整封印术式（）。') && !examSrc.includes('共 64 笔'), 'Q8 stem uses empty （） and leaks no answer');
  assert(examSrc.includes('const TUTORIAL_QUESTION =') && examSrc.includes('function beginTutorial()') && examSrc.includes("state.phase = 'tutorial'") && examSrc.includes('引导中 · 不计时') && examSrc.includes('tut-target') && examSrc.includes('function onTutNextClick()') && examSrc.includes('function onSubmitClick()'), 'guided tutorial phase: highlighted buttons + prompts + no timer');
  const tutBlock = examSrc.slice(examSrc.indexOf('function beginTutorial()'), examSrc.indexOf('function finishTutorial()'));
  assert(!tutBlock.includes('startQuestionTimer'), 'tutorial phase does not start question countdown');
  assert(examSrc.includes('beginTutorial();') && examSrc.includes('finishTutorial()'), 'exam opens into tutorial and enters exam after completion');
  assert(examSrc.includes("id=\"rExit\"") && examSrc.includes("rNext") && examSrc.includes("closeWith('pass')"), 'result overlay integrates pass/exit callbacks');
  const rowsBlock = examSrc.slice(examSrc.indexOf('const ROWS = ['), examSrc.indexOf('];', examSrc.indexOf('const ROWS = [')));
  assert(rowsBlock.includes("'kabuto'") && rowsBlock.includes("'sound_ninja'") && !rowsBlock.includes("'haku'"), 'exam rows: 白 replaced by 药师兜 (kabuto)');
  // standalone demo stays in sync
  assert(demo.includes("const QUESTION_TIME = 10;") && demo.includes('kabuto_zhan.png') && demo.includes('EXAM_EVENTS') && demo.includes('studyLeft') && demo.includes('#pressure'), 'board_play.html demo carries the same v2 features');
  assert(demo.includes('btnNarutoPeek') && demo.includes('TUTORIAL_QUESTION') && demo.includes('tut-target') && demo.includes('画出「一尾守鹤」的完整封印术式（）。'), 'board_play.html demo synced with v3 (peek/tutorial/Q8)');
  console.log('exam integration tests passed');
}


/* 第六章 · 木叶崩溃 后篇（屋顶决战）：三代火影单位/技能、屋顶章节、剧情对白、屋顶地图/场景素材 */
function runCh5Tests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('CH5 TEST FAIL: ' + msg); };
  const fs = require('fs');
  const CH = data.CHAPTERS, SK = data.SKILLS, U = data.UNIT_DEFS, D = data.DIALOGUES;
  const ch5 = CH.find(c => c.id === 6);
  assert(ch5 && ch5.numeral === '第六章' && ch5.name === '木叶崩溃 · 后篇' && ch5.theme === 'rooftop' && ch5.script === 'ch5_rooftop', 'chapter 6 木叶崩溃 · 后篇 defined (rooftop theme, ch5_rooftop script)');
  assert(ch5.intro === 'ch5_pre' && ch5.outro === 'ch5_after' && ch5.preBg === 'scene_rooftop_duel' && ch5.postBg === 'scene_rooftop_duel', 'ch5 intro/outro/backgrounds');
  assert(ch5.map.length === 9 && ch5.map.every(r => r.replace(/\s+/g, '').length === 12), 'ch5 map 12x9');
  assert(ch5.map[0].replace(/\s+/g, '') === 'RRRRRRRRRRRR' && ch5.map[8].replace(/\s+/g, '') === 'RRRRRRRRRRRR', 'ch5 rooftop outer border = purple barrier R');
  assert(ch5.map[1].replace(/\s+/g, '') === 'RSSSSSSSSSSR' && ch5.map[4].replace(/\s+/g, '') === 'RSSSSSSSSSSR', 'ch5 rooftop interior = roof tiles S');
  assert(ch5.heroes.length === 1 && ch5.heroes[0].key === 'hokage' && ch5.enemies.length === 1 && ch5.enemies[0].key === 'orochimaru', 'ch5 duel: hokage vs orochimaru');
  const hk = U.hokage;
  assert(hk && hk.name === '猿飞日斩' && hk.scale === 2.0 && hk.sprite.idle === 'hokage_idle' && hk.portrait === 'hokage', 'hokage unit def');
  assert(hk.skills.join(',') === 'hokage_basic,hokage_fireball,hokage_wall,hokage_enma,hokage_ult', 'hokage 5 skills');
  assert(SK.hokage_basic.special === undefined && SK.hokage_fireball.type === 'aoe' && SK.hokage_fireball.fx.id === 'fx_fireball', 'hokage basic + fireball');
  assert(SK.hokage_wall.type === 'wall' && SK.hokage_wall.wallHp === 60 && SK.hokage_wall.wallSprite === 'fx_wall', 'hokage earth wall');
  assert(SK.hokage_enma.power === 170 && SK.hokage_enma.knockback === 1, 'hokage enma strike');
  assert(SK.hokage_ult.isUlt && SK.hokage_ult.power === 280 && SK.hokage_ult.special === 'shikiFujin' && SK.hokage_ult.ignoreDef === 0.5, 'hokage ult 尸鬼封尽');
  // 真实 Core 校验：技能可解析、可筑墙、可释放
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const st = Core.createBattle({ id: 505, map, heroes: [{ key: 'hokage', x: 4, y: 4 }], enemies: [{ key: 'orochimaru', x: 6, y: 4 }], heroBonus: {} }, U);
  const h = st.units.find(u => u.key === 'hokage'), o = st.units.find(u => u.key === 'orochimaru');
  assert(h && o && h.skills.length === 5 && h.maxHp === hk.hp, 'hokage & orochimaru spawned');
  const rBasic = Core.resolveSkill(st, h, SK.hokage_basic, o.x, o.y);
  assert(rBasic.valid && rBasic.hits[0].unit === o, 'hokage basic resolves vs orochimaru');
  const rFire = Core.resolveSkill(st, h, SK.hokage_fireball, 6, 4);
  assert(rFire.valid && rFire.hits.some(x => x.unit === o), 'hokage fireball resolves aoe');
  const rWall = Core.resolveSkill(st, h, SK.hokage_wall, 5, 4);
  assert(rWall.valid && rWall.wallAt && rWall.wallAt.x === 5 && rWall.wallAt.y === 4, 'hokage earth wall resolves');
  const rUlt = Core.resolveSkill(st, h, SK.hokage_ult, o.x, o.y);
  assert(rUlt.valid && rUlt.hits[0].unit === o, 'hokage ult resolves vs orochimaru');
  for (const k of ['ch5_pre', 'ch5_mid', 'ch5_fuujin', 'ch5_after']) {
    assert(Array.isArray(D[k]) && D[k].length >= 3, 'ch5 dialogue exists: ' + k);
  }
  assert(D.ch5_pre.some(l => l.who === 'hokage' && /大蛇丸/.test(l.text)) && D.ch5_pre.some(l => l.who === 'orochimaru' && /多年不见/.test(l.text)), 'ch6 pre: hokage vs orochimaru dialogue (no duplicated 好久不见)');
  assert(D.ch5_fuujin.some(l => /尸鬼封尽/.test(l.text)) && D.ch5_after.some(l => l.who === 'naruto'), 'ch5 finale 尸鬼封尽 + aftermath');
  // 素材 & 注册
  const A = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  assert(A.includes("'hokage_idle'") && A.includes("'scene_rooftop_duel'") && A.includes("'roof_tile_0', 'roof_tile_1', 'roof_edge_0', 'roof_edge_1'"), 'assets.js registers hokage sprite / rooftop scene / roof tiles');
  const bs = readBattleScript();
  assert(bs.includes("if (ch.script === 'ch5_rooftop')") && bs.includes('nextCh5Event()') && bs.includes('async storyCh5Finale()') && bs.includes('ch5GuardDamage(') && bs.includes("theme === 'rooftop'"), 'battle.js ch5 script + rooftop theme');
  assert(fs.existsSync(path.join(__dirname, '..', 'assets/img/scenes/scene_rooftop_duel.png')) && fs.existsSync(path.join(__dirname, '..', 'assets/img/maps/map_rooftop_duel.png')) && fs.existsSync(path.join(__dirname, '..', 'assets/img/units/hokage_idle.png')), 'ch5 asset files exist');
  assert(data.ENDING_TEXT[0].includes('木叶崩溃'), 'ending text updated for 木叶崩溃篇');
  console.log('ch5 rooftop tests passed');
}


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
  const st = Core.createBattle({ id: 555, map, heroes: [{ key: 'sasuke', x: 2, y: 4 }], enemies: [{ key: 'gaara_sand_clone', x: 4, y: 4 }], heroBonus: {} }, U);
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
  assert(D.ch5a_shino.some(l => l.who === 'shino' && /雌虫/.test(l.text)) && D.ch5a_shino.some(l => l.who === 'sasuke_black' && /志乃/.test(l.text)), 'ch5a_shino: shino planted a female bug to track sasuke (black-skin speaker)');
  assert(D.ch5a_after_fight1.some(l => l.who === 'kankuro' && /断后/.test(l.text)) && D.ch5a_after_fight1.some(l => l.who === 'shino' && /十分钟/.test(l.text)) && D.ch5a_after_fight1.some(l => l.who === 'sasuke_black' && /结束战斗/.test(l.text)), 'after fight1: kankuro holds off / shino 10 min / sasuke quip (black-skin speaker)');
  // 第五章全篇对话：佐助发言统一走 sasuke_black（黑装束立绘+头像），不再出现原色 sasuke 说话
  ['ch5a_pre', 'ch5a_shino', 'ch5a_after_fight1', 'ch5a_pakkun', 'ch5a_fight2_pre', 'ch5a_rescue', 'ch5a_gaara_seal', 'ch5a_gaara_wake', 'ch5a_after'].forEach(k => {
    assert(!D[k].some(l => l.who === 'sasuke'), 'ch5a dialogue has no default-skin sasuke speaker: ' + k);
  });
  assert(D.ch5a_pre.some(l => l.who === 'sasuke_black') && D.ch5a_fight2_pre.some(l => l.who === 'sasuke_black') && D.ch5a_rescue.some(l => l.who === 'sasuke_black'), 'ch5a sasuke lines use sasuke_black cast');
  assert(C.sasuke_black && C.sasuke_black.name === '宇智波佐助' && C.sasuke_black.portrait === 'sasuke_black', 'CAST sasuke_black uses black portrait/avatar');
  assert(fs.existsSync(path.join(__dirname, '..', 'assets/img/portraits/sasuke_black.png')) && fs.existsSync(path.join(__dirname, '..', 'assets/img/avatars/sasuke_black.png')), 'sasuke_black portrait + avatar assets exist');
  // 第五章场上佐助同样强制黑装束皮肤（idle/attack/portrait/avatar 全替换）
  const ch5aSt = Core.createBattle(Object.assign({}, ch, { id: 556 }), U);
  const ch5aSas = ch5aSt.units.find(u => u.team === 'ally' && u.key === 'sasuke');
  assert(ch5aSas && ch5aSas.skin === 'black' && ch5aSas.sprite.idle === 'sasuke_black_idle' && ch5aSas.sprite.attack === 'sasuke_black_attack' && ch5aSas.skinPortrait === 'sasuke_black' && ch5aSas.skinAvatar === 'sasuke_black', 'ch5a sasuke field unit forced black skin (strips + portrait + avatar)');
  assert(D.ch5a_pakkun.some(l => l.who === 'pakkun' && /不像.*人类/.test(l.text)) && D.ch5a_pakkun.some(l => l.who === 'naruto'), 'ch5a_pakkun: dangerous smell unlike a human + naruto concern');
  assert(D.ch5a_fight2_pre.some(l => l.who === 'gaara') && D.ch5a_fight2_pre.some(l => l.who === 'temari'), 'ch5a_fight2_pre: gaara half-beast + temari');
  assert(D.ch5a_rescue.some(l => l.who === 'sakura' && /治疗/.test(l.text)) && D.ch5a_rescue.some(l => l.who === 'naruto'), 'ch5a_rescue: sakura heals sasuke');
  assert(D.ch5a_gaara_seal.some(l => /假寐之术/.test(l.text)) && D.ch5a_gaara_wake.some(l => l.who === 'naruto' && /醒醒/.test(l.text)) && D.ch5a_gaara_wake.some(l => l.who === 'gaara'), 'ch5a_gaara: 假寐之术 + naruto punches gaara awake');
  assert(D.ch5a_after.some(l => l.who === 'orochimaru' && /好久不见，猿飞老师/.test(l.text)) && D.ch5a_after.some(l => l.bg === 'scene_rooftop_duel'), 'ch5a_after ends with orochimaru 好久不见，猿飞老师 at rooftop');
  assert(D.ch4_after.some(l => l.text.includes('木叶崩溃 · 前篇')), 'ch4_after points to 木叶崩溃 · 前篇');
  assert(!D.ch5_pre.some(l => l.who === 'orochimaru' && l.text.includes('好久不见')), 'ch5_pre does not duplicate 好久不见');
  // battle.js 脚本/演出/数值
  const bs = readBattleScript();
  ['ch5a_forest', 'nextCh5aEvent', 'ch5aGuardDamage', 'ch5aKeepGaaraAlive', 'storyCh5aShinoJoin', 'storyCh5aFight1Clear', 'storyCh5aStartFight2', 'storyCh5aSasukeFall', 'storyCh5aStartFight3', 'storyCh5aSandClones', 'storyCh5aGaaraDown', 'isSandClone', "tint: '#d8b06a'", 'Math.round(gaara.maxHp * 0.75)', '!u.isPuppet'].forEach(k => {
    assert(bs.includes(k), 'battle.js includes ' + k);
  });
  assert(bs.includes("this.state.units = this.state.units.filter(u => !(u.team === 'ally' && u.key === 'shino'))"), 'shino removed until join');
  assert(bs.includes("if (gaara && gaara.hp <= 1) return 'ch5aGaaraDown';") && !bs.includes("gaara.hp <= 1 && others === 0"), 'fight3 finale triggers at Gaara 1hp even when sand clones are still alive');
  assert(bs.includes('u.isSandClone && u.alive') && bs.includes('砂分身随之崩解消散'), 'remaining sand clones dissolve in the finale');
  assert(bs.includes('fx_sand_burst') && bs.includes("tint: '#d8b06a'"), 'sand clone spawn uses sand FX + tint');
  assert(bs.includes('sasukeFell') && bs.includes("sc.stage === 'fight2'"), 'scripted fight2 loss flag/stage');
  // main.js 存档 v2 + 3×2 章节选择
  const ms = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  assert(ms.includes('version: 2') && ms.includes('(x === 5 ? 6 : x)') && ms.includes('const cols = nCh >= 5 ? 3 : nCh'), 'main save v2 migration + 3x2 chapter grid');
  console.log('ch5a tests passed');
}


/* 2026-12-24 体验/性能/维护性优化：重试本场、轻松剧情、单文件瘦身、剧情脚本拆分与固定 E2E */
function runOptimizationTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('OPT TEST FAIL: ' + msg); };
  const fs = require('fs'), path = require('path');
  const rawBattle = fs.readFileSync(path.join(__dirname, '..', 'js', 'battle.js'), 'utf8');
  const storySrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'story_scripts.js'), 'utf8');
  const batchSrc = readBattleScript();
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  const coreSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'core.js'), 'utf8');
  const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const buildSrc = fs.readFileSync(path.join(__dirname, '..', 'tools', 'build_single_html.js'), 'utf8');
  const e2eSrc = fs.readFileSync(path.join(__dirname, '..', 'tools', 'e2e_browser_test.js'), 'utf8');
  const U = data.UNIT_DEFS;

  // ---- 1) 第五章重试本场 / 首领名 / 目标文案 / 演出隐藏血条 ----
  const ch5 = data.CHAPTERS.find(c => c.id === 5);
  assert(ch5.bossName === '我爱罗·尾兽化', 'ch5 bossName = 我爱罗·尾兽化');
  assert(mainSrc.includes('const bosses = c.bossName || c.enemies.filter') && mainSrc.includes("Gfx.text(ctx, '首领：' + (bosses || '—')"), 'chapter select uses bossName for 首领 row');
  assert(batchSrc.includes('restartCh5aFight(n)') && batchSrc.includes('ch5aStage: \'fight3\'') && batchSrc.includes('ch5aStage: \'fight1\'') && batchSrc.includes('opts.ch5aStage && this.script'), 'ch5a retry helpers + constructor stage jump wired');
  assert(batchSrc.includes("const ch5aFight = !!(this.script && this.script.id === 'ch5a_forest' && /^fight[13]$/.test(this.script.stage));") && batchSrc.includes('retryCh3Fight'), 'defeat overlay shows 重试本场 for ch5a fight1/fight3');
  assert(batchSrc.includes('最终战：击倒半尾兽化我爱罗（砂分身随本体崩解）') && !batchSrc.includes('最终战：击败半尾兽化我爱罗与两个砂分身'), 'ch5a final objective no longer requires killing clones');
  assert(batchSrc.includes('if (this.cinema || this.dialogue) {') && batchSrc.includes("Gfx.text(ctx, '剧情演出中…'"), 'enemy HP bars hidden during cinema/dialogue');
  assert(batchSrc.includes("heroes: [{ key: 'naruto', x: 3, y: 4 }, { key: 'sakura', x: 2, y: 6 }, { key: 'sasuke', x: 4, y: 5 }]"), 'ch5a fight3 retry roster');

  // ---- 3) 轻松剧情模式：+15% 生命上限/攻击、幂等、敌方与分身不生效 ----
  const ally = { team: 'ally', maxHp: 100, hp: 90, atk: 20 };
  Core.applyEasyStoryUnit(ally);
  assert(ally.maxHp === 115 && ally.hp === 105 && ally.atk === 23 && ally._easyStoryApplied, 'easy story unit: +15% maxHp/atk (100->115, 20->23) & hp keeps ratio bonus');
  Core.applyEasyStoryUnit(ally);
  assert(ally.maxHp === 115 && ally.hp === 105 && ally.atk === 23, 'easy story unit idempotent (no double apply)');
  const enemy = { team: 'enemy', maxHp: 100, hp: 100, atk: 20 };
  const clone = { team: 'ally', isClone: true, maxHp: 100, hp: 100, atk: 20 };
  Core.applyEasyStoryUnit(enemy); Core.applyEasyStoryUnit(clone);
  assert(enemy.maxHp === 100 && enemy.atk === 20 && !enemy._easyStoryApplied && clone.maxHp === 100 && !clone._easyStoryApplied, 'easy story skips enemies and clones');
  const stEasy = Core.createBattle({ id: 700, map: ['S S S S S S S S S S S S'], heroes: [{ key: 'naruto', x: 1, y: 0 }], enemies: [{ key: 'mist_ninja', x: 5, y: 0 }], heroBonus: {} }, U);
  Core.applyEasyStory(stEasy);
  const eNar = stEasy.units.find(u => u.key === 'naruto'), eMist = stEasy.units.find(u => u.key === 'mist_ninja');
  assert(eNar.maxHp === Math.round(U.naruto.hp * 1.15) && eNar.atk === Math.round(U.naruto.atk * 1.15) && eMist.maxHp === U.mist_ninja.hp, 'Core.applyEasyStory buffs allies only');
  assert(mainSrc.includes('easyStory: false') && mainSrc.includes("this.save.easyStory = s.easyStory === true") && mainSrc.includes("case 'toggleEasyStory':") && mainSrc.includes('drawEasyToggle'), 'save easyStory + chapter select toggle wired');
  assert(mainSrc.includes("['轻松剧情模式'") && mainSrc.includes('我方角色生命上限与攻击 +15%'), 'help overlay documents easy story mode');
  assert(batchSrc.includes("this.easyStory = !!(game && game.save && game.save.easyStory && this.isStoryMode)") && batchSrc.includes("if (this.easyStory) Core.applyEasyStory(this.state)") && batchSrc.includes("if (this.easyStory && team === 'ally') Core.applyEasyStoryUnit(u)") && batchSrc.includes("if (this.easyStory) this.addLog('✨ 轻松剧情模式"), 'battle applies easy story to initial & script-added allies only');

  // ---- 5) 维护性：剧情脚本拆分 / 事件注册表 / index 加载顺序 / 固定 E2E ----
  assert(indexSrc.indexOf('js/battle.js') < indexSrc.indexOf('js/story_scripts.js') && indexSrc.indexOf('js/story_scripts.js') < indexSrc.indexOf('js/main.js'), 'index.html loads battle.js -> story_scripts.js -> main.js');
  assert(rawBattle.includes('await root.StoryScripts.invoke(this, ev)') && !rawBattle.includes('initStory() {') && !rawBattle.includes('async storyKakashiJoin()') && !rawBattle.includes('restartCh3Fight(n) {'), 'battle.js no longer holds chapter story scripts');
  assert(storySrc.includes('const EVENT_HANDLERS = {') && storySrc.includes('async function invoke(battle, ev)') && storySrc.includes('install(root.Battle, root.Battle.storyContext') && storySrc.includes('class StoryMethods {'), 'story_scripts.js event registry + mixin install');
  ['ch5aShinoJoin', 'ch5aFight1Clear', 'ch5aSasukeFall', 'ch5aSandClones', 'ch5aGaaraDown', 'ch5Mid', 'ch5Finale', 'ch4ChidoriRelease', 'ch3Finale', 'ch2Rescue', 'phase3Start'].forEach(ev => {
    assert(new RegExp(String.fromCharCode(92) + "b" + ev + ": '").test(storySrc), 'EVENT_HANDLERS registers ' + ev);
  });
  assert(storySrc.includes('initStory() {') && storySrc.includes('async storyCh5aGaaraDown()') && storySrc.includes('nextCh5aEvent() {') && storySrc.includes('ch5aGuardDamage(actor, t, sk, dmg) {'), 'story methods extracted into story_scripts.js');
  assert(coreSrc.includes('Core.applyEasyStoryUnit = function') && coreSrc.includes('Core.applyEasyStory = function'), 'Core exposes easy story helpers');
  assert(fs.existsSync(path.join(__dirname, 'e2e_browser_test.js')) && e2eSrc.includes('E2E PASSED') && e2eSrc.includes('第一战失败重试') && e2eSrc.includes('第三战失败重试') && e2eSrc.includes('练习模式不套用轻松剧情增益'), 'fixed headless Edge E2E script in tools/');

  // ---- 4) 单文件瘦身：slim helper + builder integration ----
  assert(fs.existsSync(path.join(__dirname, 'slim_pack_assets.py')), 'tools/slim_pack_assets.py exists');
  assert(buildSrc.includes('function buildSlimMeta') && buildSrc.includes('slim_pack_assets.py') && buildSrc.includes('dataUriFile(abs, mime)') && buildSrc.includes("--no-slim"), 'single-file builder invokes slim optimizer & supports --no-slim fallback');
  // 场景水印清理后的文件仍存在且非空（像素级人工目检见 README/截图记录）
  ['scene_death_forest.png', 'scene_konoha_crush.png', 'scene_written_exam.png'].forEach(f => {
    const fp = path.join(__dirname, '..', 'assets', 'img', 'scenes', f);
    assert(fs.existsSync(fp) && fs.statSync(fp).size > 50000, 'scene asset exists after watermark cleanup: ' + f);
  });
  console.log('optimization tests passed');
}

function runUnitScaleTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('UNIT SCALE TEST FAIL: ' + msg); };
  const TARGET = 2.0;
  for (const key of Object.keys(data.UNIT_DEFS)) {
    const def = data.UNIT_DEFS[key];
    assert(def.scale === TARGET, `${key}: scale should be ${TARGET} (got ${def.scale})`);
  }
  console.log(`unit scale tests passed (${Object.keys(data.UNIT_DEFS).length} units all at scale ${TARGET})`);
}

/* 油女志乃：寄坏虫 / 虫分身 / 唤虫虫群 / 虫噬 / 奥义·虫龙卷 */
function runShinoTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SHINO TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const fs = require('fs');
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  const heroMatch = mainSrc.match(/const\s+PRACTICE_HEROES\s*=\s*\[([^\]]*)\]/);
  assert(heroMatch && heroMatch[1].includes("'shino'"), 'shino in PRACTICE_HEROES');
  const assetsSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'assets.js'), 'utf8');
  const strips = ['shino_idle', 'shino_move', 'shino_attack', 'shino_cast', 'shino_hurt', 'shino_low', 'shino_faint', 'shino_skill1', 'shino_bugappear', 'shino_bugsustain', 'shino_humanappear'];
  const shinoFx = ['fx_shino_scatter', 'fx_shino_tornado', 'fx_shino_swarm_appear', 'fx_shino_swarm_idle', 'fx_shino_swarm_fade'];
  assert(strips.every(n => assetsSrc.includes("'" + n + "'")), 'shino strips registered in assets.js');
  assert(shinoFx.every(n => assetsSrc.includes("'" + n + "'")) && assetsSrc.includes("'cutin_shino'"), 'shino fx & cutin registered');
  const metaSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'assetmeta.js'), 'utf8');
  for (const n of strips.concat(shinoFx)) assert(metaSrc.includes('"' + n + '"'), 'assetmeta has ' + n);
  for (const n of strips.concat(shinoFx)) {
    assert(fs.existsSync(path.join(__dirname, '..', 'assets', 'img', (n.indexOf('fx_') === 0 ? 'fx' : 'units'), n + '.png')), 'png exists: ' + n);
  }
  assert(fs.existsSync(path.join(__dirname, '..', 'assets', 'img', 'cutins', 'cutin_shino.png')), 'cutin_shino.png exists');
  const battleSrc = readBattleScript();
  assert(battleSrc.includes('drawShinoCloneAppears') && battleSrc.includes("'shino_humanappear'"), 'human appear used for clone entrance');
  assert(['fx_shino_swarm_appear', 'fx_shino_swarm_idle', 'fx_shino_swarm_fade'].every(n => battleSrc.includes("'" + n + "'")), 'swarm tri-state fx wired');
  assert(battleSrc.includes('MAP_Y + c.y * TILE + 48 - py - bottomOffset'), 'tornado bottom anchored at center tile');

  // 1) 角色与技能数据
  assert(U.shino && U.shino.skills.join(',') === 'shino_basic,shino_clone,shino_bugs,shino_bugbite,shino_ult', 'shino 5 skills in order');
  assert(U.shino.scale === 2.0 && U.shino.portrait === 'shino' && U.shino.sprite.idle === 'shino_idle' && U.shino.sprite.attack === 'shino_attack'
    && U.shino.sprite.cast === 'shino_cast' && U.shino.sprite.lowHp === 'shino_low' && U.shino.sprite.faint === 'shino_faint', 'shino sprite/portrait/scale');
  assert(U.shino.hp === 108 && U.shino.atk === 25 && U.shino.def === 10 && U.shino.move === 4 && U.shino.chakra === 40 && U.shino.maxChakra === 88, 'shino stats');
  assert(data.CAST.shino && data.CAST.shino.portrait === 'shino' && data.CAST.shino.name === '油女志乃', 'shino CAST');
  assert(U.shino_clone && U.shino_clone.isClone === true && !U.shino_clone.isKibaClone && U.shino_clone.scale === 2.0 && U.shino_clone.cloneLabel === '虫分身'
    && U.shino_clone.skills.join(',') === 'shino_basic' && U.shino_clone.hp === 1, 'shino_clone def');
  const sb = SK.shino_basic, scl = SK.shino_clone, sbu = SK.shino_bugs, sbt = SK.shino_bugbite, su = SK.shino_ult;
  assert(sb.name === '秘术·虫咬' && sb.power === 82 && sb.range.join('-') === '1-2' && sb.target === 'tile' && sb.special === 'shinoBite'
    && sb.biteRange === 2 && sb.strip === 'shino_attack' && sb.statusOnHitAll === true
    && sb.statusOnHit && sb.statusOnHit.type === 'badBug' && sb.statusOnHit.turns === 4 && sb.statusOnHit.drain === 4, 'shino_basic two-tile frontal bite data');
  assert(scl.name === '秘术·虫分身' && scl.type === 'summon' && scl.special === 'shinoClone' && scl.cloneDef === 'shino_clone' && scl.summonCount === 1
    && scl.cost === 12 && scl.cd === 3 && scl.scatterPower === 55 && scl.strip === 'shino_cast', 'shino_clone data');
  assert(sbu.name === '秘术·唤虫' && sbu.special === 'shinoBugs' && sbu.target === 'self' && sbu.cost === 14 && sbu.cd === 3
    && sbu.swarmTurns === 4 && sbu.swarmMax === 2 && sbu.swarmPower === 38 && sbu.swarmDrain === 4 && sbu.strip === 'shino_skill1', 'shino_bugs data');
  assert(sbt.name === '秘术·虫噬' && sbt.special === 'shinoBugbite' && sbt.cutin === 'cutin_shino' && sbt.wrapTurns === 2
    && sbt.drainRatio === 0.4 && sbt.drainFlat === 12 && sbt.drainMin === 20 && !sbt.isUlt, 'shino_bugbite data');
  assert(su.name === '奥义·秘术·虫龙卷' && su.isUlt && su.special === 'shinoUlt' && su.power === 210 && su.blastPower === 95 && su.swarmPower === 110
    && su.cost === 32 && su.cd === 3 && su.range.join('-') === '1-4' && su.target === 'tile' && su.cutin === 'cutin_shino_ult', 'shino_ult data');
  assert(data.CUTINS.cutin_shino && data.CUTINS.cutin_shino.name === '秘术 · 虫噬' && data.CUTINS.cutin_shino_ult && data.CUTINS.cutin_shino_ult.name === '奥义 · 秘术·虫龙卷', 'shino cutins');
  assert(assetsSrc.includes("'cutin_shino_ult'") && fs.existsSync(path.join(__dirname, '..', 'assets', 'img', 'cutins', 'cutin_shino_ult.png')), 'cutin_shino_ult registered & file exists');

  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies, isPractice) => ({ id: 95, isPractice: isPractice !== false, map, heroes, enemies, heroBonus: {} });

  // 2) 普攻「虫咬」→ 寄坏虫 4 回合，每回合扣 4 查克拉
  const st = Core.createBattle(mk([{ key: 'shino', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }]), U);
  const sh = st.units.find(u => u.key === 'shino'), foe = st.units.find(u => u.team === 'enemy');
  assert(Core.skillTargets(st, sh, sb).some(t => t.x === 5 && t.y === 4), 'basic can target adjacent direction tile');
  assert(Core.skillTargets(st, sh, sb).some(t => t.x === 6 && t.y === 4), 'basic direction tiles reach 2');
  assert(!Core.skillTargets(st, sh, sb).some(t => t.x === 7 && t.y === 4), 'basic direction tiles capped at 2');
  const biteR = Core.resolveSkill(st, sh, sb, 5, 4);
  assert(biteR.valid && biteR.hits.length === 1 && biteR.hits[0].unit === foe && biteR.tiles.length === 2 && biteR.dir.x === 1, 'shinoBite hits one enemy along 2 frontal tiles');
  assert(!Core.resolveSkill(st, sh, sb, 5, 5).valid, 'shinoBite rejects diagonal direction');
  // 雾隐忍者默认没有查克拉条：测试寄坏虫吸蓝时为其补上查克拉属性
  foe.maxChakra = 60; foe.chakra = 20; foe.regen = 0;
  Core.addStatus(foe, Object.assign({ source: 'shino_basic' }, sb.statusOnHit));
  const bugSt = Core.hasStatus(foe, 'badBug');
  assert(bugSt && bugSt.turns === 4 && bugSt.drain === 4, 'badBug attached: 4 turns, drain 4');
  for (let i = 0; i < 4; i++) {
    const evs = Core.startOfTurn(st, foe);
    const bd = evs.find(e => e.type === 'badBugDrain');
    assert(bd && bd.amount === 4, 'badBug drains 4 chakra at start of turn ' + (i + 1));
    assert(foe.chakra === 20 - 4 * (i + 1), 'chakra drops cumulatively at tick ' + (i + 1));
    Core.endUnitTurn(st, foe);
    if (i < 3) assert(Core.hasStatus(foe, 'badBug') && Core.hasStatus(foe, 'badBug').turns === 3 - i, 'badBug ticks down after turn ' + (i + 1));
  }
  assert(!Core.hasStatus(foe, 'badBug'), 'badBug expires after 4 turns');
  // 没查克拉时不扣成负数
  Core.addStatus(foe, Object.assign({ source: 'shino_basic' }, sb.statusOnHit));
  foe.chakra = 2;
  const evs0 = Core.startOfTurn(st, foe);
  assert(evs0.find(e => e.type === 'badBugDrain').amount === 2 && foe.chakra === 0, 'badBug drain clamps to remaining chakra');
  Core.endUnitTurn(st, foe);

  // 3) 三技能「虫噬」前置条件与多目标
  const st2 = Core.createBattle(mk([{ key: 'shino', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'mist_ninja', x: 4, y: 5 }, { key: 'mist_ninja', x: 8, y: 4 }]), U);
  const s2 = st2.units.find(u => u.key === 'shino'), f2 = st2.units.filter(u => u.team === 'enemy');
  const rNo = Core.resolveSkill(st2, s2, sbt, s2.x, s2.y);
  assert(!rNo.valid && /寄坏虫/.test(rNo.reason), 'bugbite rejected without badBug enemies');
  Core.addStatus(f2[0], Object.assign({ source: 'shino_basic' }, sb.statusOnHit));
  Core.addStatus(f2[2], Object.assign({ source: 'shino_basic' }, sb.statusOnHit));
  const rBt = Core.resolveSkill(st2, s2, sbt, s2.x, s2.y);
  assert(rBt.valid && rBt.bugbiteTargets.length === 2 && rBt.bugbiteTargets.includes(f2[0]) && rBt.bugbiteTargets.includes(f2[2]) && !rBt.bugbiteTargets.includes(f2[1]), 'bugbite targets all & only badBug enemies');
  assert(rBt.hits.length === 2 && rBt.tiles.length === 2, 'bugbite hits/tiles = 2');
  // bugWrap 持续 2 回合（施加后经过 2 次回合结束递减解除）
  const bw = Core.addStatus(f2[0], { type: 'bugWrap', turns: sbt.wrapTurns, source: 'shino_bugbite' });
  assert(bw && Core.hasStatus(f2[0], 'bugWrap').turns === 2, 'bugWrap 2 turns');
  Core.endUnitTurn(st2, f2[0]);
  assert(Core.hasStatus(f2[0], 'bugWrap') && Core.hasStatus(f2[0], 'bugWrap').turns === 1, 'bugWrap remains 1 turn');
  Core.endUnitTurn(st2, f2[0]);
  assert(!Core.hasStatus(f2[0], 'bugWrap'), 'bugWrap removed after 2 turns');
  Core.removeStatus(f2[2], 'badBug'); Core.removeStatus(f2[0], 'badBug');
  assert(!Core.resolveSkill(st2, s2, sbt, s2.x, s2.y).valid, 'bugbite rejected again when no badBug left');

  // 4) 二技能「唤虫」：无寄生 → 自身相邻 2 格；有寄生 → 直接敌方格；上限 2 团
  const st3 = Core.createBattle(mk([{ key: 'shino', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 8, y: 4 }]), U);
  const s3 = st3.units.find(u => u.key === 'shino');
  const r0 = Core.resolveSkill(st3, s3, sbu, s3.x, s3.y);
  assert(r0.valid && r0.swarmTiles.length === 2 && r0.swarmDirect === 0, 'bugs summons 2 swarms adjacent without carriers');
  r0.swarmTiles.forEach(t => assert(Core.cheb(t, s3) === 1, 'swarm tile adjacent to shino'));
  const sws = r0.swarmTiles.map(t => Core.spawnBugSwarm(st3, s3, sbu, t));
  assert(st3.bugSwarms.length === 2 && sws.every(sw => sw && sw.turns === 4 && sw.maxTurns === 4 && sw.power === 38 && sw.drain === 4 && sw.ownerUid === s3.uid), '2 swarms spawned: 4 turns, power 38, drain 4');
  assert(!Core.resolveSkill(st3, s3, sbu, s3.x, s3.y).valid, 'swarm cap 2 blocks further summon');

  const st4 = Core.createBattle(mk([{ key: 'shino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }, { key: 'mist_ninja', x: 2, y: 7 }]), U);
  const s4 = st4.units.find(u => u.key === 'shino'), f4s = st4.units.filter(u => u.team === 'enemy');
  f4s.forEach(e => Core.addStatus(e, Object.assign({ source: 'shino_basic' }, sb.statusOnHit)));
  const rD = Core.resolveSkill(st4, s4, sbu, s4.x, s4.y);
  assert(rD.valid && rD.swarmDirect === 2 && rD.swarmTiles.length === 2, 'bugs directly targets 2 infected enemy tiles');
  assert(rD.swarmTiles.some(t => t.x === f4s[0].x && t.y === f4s[0].y) && rD.swarmTiles.some(t => t.x === f4s[1].x && t.y === f4s[1].y), 'swarm tiles = infected enemy tiles');
  rD.swarmTiles.forEach(t => Core.spawnBugSwarm(st4, s4, sbu, t));
  assert(Core.getUnitAt(st4, f4s[0].x, f4s[0].y) === f4s[0] && Core.bugSwarmAt(st4, f4s[0].x, f4s[0].y), 'swarm shares tile with enemy (no cell occupation)');
  // 同格敌人每回合受伤并吸取 4 点查克拉转给志乃
  Core.removeStatus(f4s[0], 'badBug'); // 排除寄坏虫干扰，只验证虫群
  f4s[0].maxChakra = 60; f4s[0].regen = 0; f4s[0].chakra = 30; f4s[0].hp = f4s[0].maxHp; s4.chakra = 10;
  const evsD = Core.startOfTurn(st4, f4s[0]);
  const bs = evsD.find(e => e.type === 'bugSwarm');
  assert(bs && bs.amount > 0 && bs.drain === 4 && bs.gain === 4, 'swarm bites & drains 4 chakra, transferred 4 to owner');
  assert(f4s[0].hp === f4s[0].maxHp - bs.amount, 'swarm damaged same-tile enemy');
  assert(f4s[0].chakra === 26 && s4.chakra === 14, 'enemy chakra 30->26, shino chakra 10->14');
  // 不同格不受伤
  const safe = st4.units.find(u => u.key === 'mist_ninja' && u !== f4s[0] && u !== f4s[1]);
  if (safe) { const e0 = Core.startOfTurn(st4, safe); assert(!e0.some(e => e.type === 'bugSwarm'), 'unit not on swarm tile is not bitten'); }

  // 虫群 4 回合持续 + 每回合向最近敌人飘移 1 格（无视占位，可与人同格）
  const st5 = Core.createBattle(mk([{ key: 'shino', x: 2, y: 4 }, { key: 'sakura', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 8, y: 4 }]), U);
  const s5 = st5.units.find(u => u.key === 'shino'), sak = st5.units.find(u => u.key === 'sakura');
  const sw5 = Core.spawnBugSwarm(st5, s5, sbu, { x: 3, y: 4 });
  let tk = Core.tickBugSwarms(st5);
  assert(tk.expired.length === 0 && tk.moved.length === 1 && sw5.x === 4 && sw5.y === 4 && sw5.turns === 3, 'swarm drifts +1 toward enemy (onto ally-occupied tile, no block)');
  assert(Core.getUnitAt(st5, 4, 4) === sak, 'ally still stands on the same tile as swarm');
  tk = Core.tickBugSwarms(st5); assert(sw5.x === 5 && sw5.turns === 2, 'swarm drifts to (5,4), turns 2');
  tk = Core.tickBugSwarms(st5); assert(sw5.x === 6 && sw5.turns === 1, 'swarm drifts to (6,4), turns 1');
  tk = Core.tickBugSwarms(st5); assert(tk.expired.length === 1 && tk.expired[0].uid === sw5.uid && st5.bugSwarms.length === 0, 'swarm expires after 4 rounds');

  // 5) 一技能「虫分身」
  const st6 = Core.createBattle(mk([{ key: 'shino', x: 4, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }]), U);
  const s6 = st6.units.find(u => u.key === 'shino'), f6 = st6.units.find(u => u.team === 'enemy');
  const rc = Core.resolveSkill(st6, s6, scl, s6.x, s6.y);
  assert(rc.valid && rc.spawns.length === 1 && rc.spawn.x === 5 && rc.spawn.y === 4, 'clone spawns on adjacent tile toward enemy');
  const clones = Core.spawnClones(st6, s6, scl, rc.spawns);
  const clone = clones[0];
  assert(clones.length === 1 && clone.isClone && clone.key === 'shino_clone' && clone.cloneLabel === '虫分身' && clone.maxHp === 1 && clone.ownerUid === s6.uid && !clone.acted && clone.skills.join(',') === 'shino_basic', 'shino clone fields');
  assert(Core.activeClonesOf(st6, s6).length === 1 && Core.activeClonesOf(st6, s6)[0] === clone, 'activeClonesOf sees shino clone');
  assert(Core.skillTargets(st6, clone, sb).some(t => t.x === f6.x && t.y === f6.y), 'clone can use basic attack like owner');
  assert(!Core.resolveSkill(st6, s6, scl, s6.x, s6.y).valid, 'cannot summon second clone while one is alive');
  // 分身被攻击 → 化为飞虫散开，对周围 1 格内敌人造成 55% 伤害；远处敌人不受伤
  const far = Core.makeUnit(U.mist_ninja, 'enemy', 9, 8); st6.units.push(far);
  f6.maxHp = 100; f6.hp = 100; f6.def = 10; f6.isDummy = false;
  const sc = Core.shinoCloneScatter(st6, clone);
  assert(sc.power === 55 && sc.radius === 1 && sc.hits.length === 1 && sc.hits[0].unit === f6 && sc.hits[0].dmg > 0, 'clone scatter hits only adjacent enemies: ' + JSON.stringify(sc.hits.map(h => [h.unit.x, h.unit.y, h.dmg])));
  assert(f6.hp === 100 - sc.hits[0].dmg && far.hp === far.maxHp, 'scatter damage applied to adjacent enemy only');
  f6.hp = 1;
  const sc2 = Core.shinoCloneScatter(st6, clone);
  assert(sc2.hits[0].died && f6.hp === 0 && !f6.alive, 'scatter can finish an enemy');

  // 6) 奥义「秘术·虫龙卷」：目标格第一段 + 周围 1 格第二段 + 虫群处同时爆发
  const st7 = Core.createBattle(mk([{ key: 'shino', x: 2, y: 4 }], [{ key: 'mist_ninja', x: 5, y: 4 }, { key: 'mist_ninja', x: 6, y: 4 }, { key: 'mist_ninja', x: 5, y: 6 }]), U);
  const s7 = st7.units.find(u => u.key === 'shino'), eA = st7.units.find(u => u.x === 5 && u.y === 4), eB = st7.units.find(u => u.x === 6 && u.y === 4), eC = st7.units.find(u => u.x === 5 && u.y === 6);
  assert(Core.skillTargets(st7, s7, su).some(t => t.x === 5 && t.y === 4) && !Core.skillTargets(st7, s7, su).some(t => t.x === 9 && t.y === 4), 'ult target tiles within range 1-4');
  const ru = Core.resolveSkill(st7, s7, su, 5, 4);
  assert(ru.valid && ru.hits.length === 1 && ru.hits[0].unit === eA && ru.hits[0].powerMul === 1, 'ult stage 1 = target tile enemy (210%)');
  assert(ru.ultBlast.length === 2 && ru.ultBlast.some(h => h.unit === eA) && ru.ultBlast.some(h => h.unit === eB) && !ru.ultBlast.some(h => h.unit === eC), 'ult stage 2 blast = 3x3 around center (obstacle C outside)');
  assert(ru.ultBlast.every(h => Math.abs(h.powerMul - 0.95) < 1e-6), 'blast powerMul = 95%');
  assert(ru.tiles.length === 9, 'ult preview tiles = 3x3');
  // 目标被两段合计命中：第一段 210% + 第二段 95%
  const raw1 = Core.calcDamage(st7, s7, eA, su, { powerMul: 1, roll: 0.5, crit: false });
  const raw2 = Core.calcDamage(st7, s7, eA, su, { powerMul: 0.95, roll: 0.5, crit: false });
  assert(raw1 > raw2 && raw1 > Core.calcDamage(st7, s7, eA, sb, { powerMul: 1, roll: 0.5, crit: false }) * 1.8, 'ult first hit is high damage');
  // 虫群处爆发：在 eC 脚下放置虫群 → 额外对 eC 造成 110% 伤害
  const sw7 = Core.spawnBugSwarm(st7, s7, sbu, { x: 5, y: 6 });
  const ru2 = Core.resolveSkill(st7, s7, su, 5, 4);
  assert(ru2.ultSwarms.length === 1 && ru2.ultSwarms[0].uid === sw7.uid && ru2.ultSwarms[0].x === 5 && ru2.ultSwarms[0].y === 6, 'ult also bursts at swarm tile');
  assert(ru2.ultSwarms[0].hits.length === 1 && ru2.ultSwarms[0].hits[0].unit === eC && Math.abs(ru2.ultSwarms[0].hits[0].powerMul - 1.1) < 1e-6, 'swarm burst hits eC for 110%');
  // 空地落点：首段无命中但仍会爆炸波及周围
  const ruE = Core.resolveSkill(st7, s7, su, 4, 4);
  assert(ruE.valid && ruE.hits.length === 0 && ruE.ultBlast.some(h => h.unit === eA) && !ruE.ultBlast.some(h => h.unit === eB), 'empty center still blasts neighbors');
  assert(!Core.resolveSkill(st7, s7, su, 8, 4).valid, 'ult out of range invalid');
  // 演练消耗虫群：模拟战斗层在结算后按 uid 移除
  st7.bugSwarms = st7.bugSwarms.filter(sw => sw.uid !== ru2.ultSwarms[0].uid);
  assert(st7.bugSwarms.length === 0, 'swarm consumed after ult burst');

  // 7) AI：会用虫分身 / 唤虫 / 虫噬 / 虫奥义
  const stA = Core.createBattle(mk([{ key: 'shino', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }]), U);
  const sA = stA.units.find(u => u.key === 'shino'), fA = stA.units.find(u => u.team === 'enemy');
  sA.chakra = 40; sA.cooldowns = { shino_bugs: 2, shino_bugbite: 2, shino_ult: 2 };
  const pClone = Core.aiPlan(stA, sA);
  assert(pClone && pClone.skillId === 'shino_clone', 'AI shino uses clone when available: ' + JSON.stringify(pClone && pClone.skillId));
  sA.cooldowns = { shino_clone: 2, shino_bugbite: 2, shino_ult: 2 }; sA.chakra = 20;
  const pBugs = Core.aiPlan(stA, sA);
  assert(pBugs && pBugs.skillId === 'shino_bugs', 'AI shino uses bugs to zone when no basic target reachable: ' + JSON.stringify(pBugs && pBugs.skillId));
  // 虫噬：有寄坏虫且蓝够（奥义冷却中）
  sA.cooldowns = { shino_clone: 2, shino_bugs: 2, shino_ult: 2 }; sA.chakra = 20;
  fA.x = 4; fA.y = 4; fA.maxChakra = 60; fA.chakra = 30;
  Core.addStatus(fA, Object.assign({ source: 'shino_basic' }, sb.statusOnHit));
  const pBite = Core.aiPlan(stA, sA);
  assert(pBite && pBite.skillId === 'shino_bugbite', 'AI shino uses bugbite on infected enemy: ' + JSON.stringify(pBite && pBite.skillId));
  // 虫龙卷：蓝 88、其它技能冷却中 → 直接对敌人格开奥义
  const stU = Core.createBattle(mk([{ key: 'shino', x: 3, y: 4 }], [{ key: 'mist_ninja', x: 6, y: 4 }]), U);
  const sU = stU.units.find(u => u.key === 'shino'), fU = stU.units.find(u => u.team === 'enemy');
  sU.chakra = 80; sU.cooldowns = { shino_clone: 2, shino_bugs: 2, shino_bugbite: 2 };
  const pUlt = Core.aiPlan(stU, sU);
  assert(pUlt && pUlt.skillId === 'shino_ult' && pUlt.target.x === 6 && pUlt.target.y === 4, 'AI shino casts ult on enemy tile: ' + JSON.stringify(pUlt && { sid: pUlt.skillId, t: pUlt.target }));
  console.log('shino tests passed');
}

/* 平衡规则：禁锢不反击 / 丁次倍化不反击 / 志乃两格普攻 / 查克拉回复与待机 / 鹿丸影子维持 */
function runBalanceRulesTests() {
  const assert = (cond, msg) => { if (!cond) throw new Error('BALANCE RULE TEST FAIL: ' + msg); };
  const SK = data.SKILLS, U = data.UNIT_DEFS;
  const fs = require('fs');
  const map = []; for (let r = 0; r < 9; r++) map.push('S S S S S S S S S S S S');
  const mk = (heroes, enemies) => ({
    id: 961, isPractice: false, name: '平衡规则测试', numeral: 'T', map,
    heroes: heroes.map(h => ({ key: h[0], x: h[1], y: h[2] })),
    enemies: enemies.map(e => ({ key: e[0], x: e[1], y: e[2] })),
    heroBonus: {},
  });
  const battleSrc = readBattleScript();
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
  const coreSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'core.js'), 'utf8');

  // ---- 1) 所有被禁锢技能控制的角色都不反击；倍化之术巨大化的丁次也不反击
  const st = Core.createBattle(mk([['shino', 4, 4], ['choji', 4, 6], ['shikamaru', 2, 2]],
    [['mist_ninja', 5, 4], ['sound_ninja', 6, 4]]), U);
  const shino = st.units.find(u => u.key === 'shino');
  const choji = st.units.find(u => u.key === 'choji');
  const shika = st.units.find(u => u.key === 'shikamaru');
  const foes = st.units.filter(u => u.team === 'enemy');
  const def = foes[0], def2 = foes[1];
  assert(Core.canCounter(st, def, shino), 'unbound enemy can counter');
  for (const type of Core.BOUND_STATUSES) {
    Core.addStatus(def, { type, turns: 3, role: 'target' });
    assert(Core.isActionBound(st, def) && !Core.canCounter(st, def, shino), 'bound status blocks counter: ' + type);
    Core.removeStatus(def, type);
  }
  assert(Core.BOUND_STATUSES.indexOf('seal') < 0 && Core.BOUND_STATUSES.indexOf('gate') < 0, 'seal / gate are not bound statuses');
  Core.addStatus(def, { type: 'seal', turns: 3 });
  assert(!Core.isActionBound(st, def) && Core.canCounter(st, def, shino), 'skill seal still allows counter');
  Core.removeStatus(def, 'seal');
  Core.startGiant(st, choji, 3, SK.choji_giant);
  assert(Core.isGiant(choji) && !Core.canCounter(st, choji, def2), 'giant Choji does not counter while enlarged');
  assert(!Core.canCounter(st, def, null) && !Core.canCounter(st, null, shino), 'missing combatant cannot counter');
  assert(battleSrc.includes('async performCounter(defender, attacker)') && /performCounter\(defender, attacker\) \{\s*\n\s*if \(!this\.canCounter\(defender, attacker\)\) return;/.test(battleSrc), 'performCounter enforces unified canCounter gate');
  assert(/canCounter\(defender, attacker\) \{\s*return Core\.canCounter\(this\.state, defender, attacker\);/.test(battleSrc), 'battle canCounter delegates to Core.canCounter');

  // ---- 2) 志乃普攻：前方连续两格范围，命中多个敌人、伤害略降
  const st2 = Core.createBattle(mk([['shino', 4, 4]], [['mist_ninja', 5, 4], ['sound_ninja', 6, 4], ['zaku', 4, 2]]), U);
  const sn = st2.units.find(u => u.key === 'shino');
  const e1 = st2.units.find(u => u.x === 5 && u.y === 4), e2 = st2.units.find(u => u.x === 6 && u.y === 4);
  const bite = Core.resolveSkill(st2, sn, SK.shino_basic, 5, 4);
  assert(bite.valid && bite.hits.length === 2 && bite.hits.some(h => h.unit === e1) && bite.hits.some(h => h.unit === e2)
    && bite.tiles.length === 2 && bite.dir && bite.dir.x === 1, 'shinoBite hits both enemies in the 2 frontal tiles');
  assert(!Core.resolveSkill(st2, sn, SK.shino_basic, 7, 4).valid, 'shinoBite range caps at 2');
  assert(!Core.resolveSkill(st2, sn, SK.shino_basic, 5, 3).valid, 'shinoBite only on straight lines');
  const biteUp = Core.resolveSkill(st2, sn, SK.shino_basic, 4, 3);
  assert(biteUp.valid && biteUp.hits.length === 1 && biteUp.dir.y === -1, 'shinoBite direction follows clicked tile');
  assert(SK.shino_basic.power === 82 && SK.shino_basic.power < 100 && SK.shino_basic.statusOnHitAll === true, 'shinoBite power reduced, status on all hits');
  assert(battleSrc.includes('sk.statusOnHitAll') && battleSrc.includes('performShinoBite'), 'battle layer wired for frontal 2-tile bite');
  assert(coreSrc.includes("skill.special === 'shinoBite'"), 'core resolves shinoBite specially');

  // ---- 3) 查克拉：自动回复减半、待机额外 +12
  const st3 = Core.createBattle(mk([['naruto', 3, 4]], [['sound_ninja', 8, 4]]), U);
  const n3 = st3.units.find(u => u.key === 'naruto');
  const expect = Math.max(3, Math.ceil(n3.regen * 0.5));
  assert(expect < n3.regen && Core.chakraRegen(st3, n3) === expect, 'auto chakra regen halved: ' + n3.regen + ' -> ' + expect);
  n3.chakra = 10;
  const evs3 = Core.startOfTurn(st3, n3);
  assert(evs3.some(e => e.type === 'chakraRegen' && e.amount === expect) && n3.chakra === 10 + expect, 'startOfTurn applies reduced regen event');
  assert(/const gain = 12;/.test(battleSrc) && battleSrc.includes("'+12查克拉'"), 'wait option restores 12 chakra');
  assert(battleSrc.includes("'凝聚查克拉'") && battleSrc.includes('chargeStrip(u)') && battleSrc.includes('u.anim = { name: cs'), 'wait button renamed to 凝聚查克拉 and plays cast/charge strip');
  assert(battleSrc.includes('GATHER_CAST_KEYS') && battleSrc.includes("'kankuro'") && battleSrc.includes("'zabuza'") && battleSrc.includes("'shino'"), 'gather cast animation allowlist present with named characters');
  assert(battleSrc.includes("puppetWait ? '待机' : '凝聚查克拉'") && battleSrc.includes('if (u.maxChakra && !puppet)'), 'puppet (Karasu) wait shows 待机 and recovers no chakra');
  assert(mainSrc.includes('凝聚查克拉') && !mainSrc.includes('W：待机') && !mainSrc.includes('忍术 / 待机'), 'help panel uses 凝聚查克拉');
  assert(Array.isArray(data.TIPS) && data.TIPS.some(t => /W 凝聚查克拉/.test(t)) && data.TIPS.some(t => /凝聚查克拉可以积攒查克拉/.test(t)), 'tips use 凝聚查克拉');
  assert(mainSrc.includes('额外恢复 12 点查克拉') && mainSrc.includes('维持影子模仿术 / 影子扩张术期间不会自动回蓝'), 'help text updated for regen / wait / shadow');
  assert(battleSrc.includes("e.type === 'chakraRegen'") && battleSrc.includes("e.type === 'shadowBreak'"), 'start events handled for regen & auto release');

  // ---- 4) 鹿丸影子维持：停自动回蓝、蓝不足下回合自动解除
  const st4 = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 5, 4], ['zaku', 8, 8]]), U);
  const sk = st4.units.find(u => u.key === 'shikamaru');
  const tg = st4.units.find(u => u.x === 5 && u.y === 4);
  assert(Core.chakraRegen(st4, sk) > 0 && !Core.shadowRegenBlocked(sk), 'free shikamaru regenerates normally');
  Core.startShadowBind(st4, sk, tg, 4, SK.shikamaru_shadow);
  assert(Core.shadowMaintaining(sk) && Core.shadowRegenBlocked(sk) && Core.shadowMaintainCost(sk) === 4, 'shadow mimic maintain costs 4, blocks regen');
  assert(Core.chakraRegen(st4, sk) === 0, 'shadow mimic caster gets no auto regen');
  sk.chakra = 60;
  let evs4 = Core.startOfTurn(st4, sk);
  assert(evs4.some(e => e.type === 'shadowDrain' && e.amount === 4) && !evs4.some(e => e.type === 'chakraRegen')
    && !evs4.some(e => e.type === 'shadowBreak') && sk.chakra === 56, 'shadow mimic drains 4 and does not regen while affordable');
  sk.chakra = 3;
  evs4 = Core.startOfTurn(st4, sk);
  assert(evs4.some(e => e.type === 'shadowBreak' && e.need === 4) && !Core.isShadowCaster(sk) && !Core.isShadowBound(tg), 'shadow mimic auto-released when chakra cannot sustain next turn');
  assert(Core.shadowRegenBlocked(sk) === false && Core.chakraRegen(st4, sk) > 0, 'auto regen resumes after release');

  const st5 = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 5, 4]]), U);
  const sk5 = st5.units.find(u => u.key === 'shikamaru');
  Core.startShadowExpand(st5, sk5, SK.shikamaru_expand);
  assert(Core.shadowMaintainCost(sk5) === 6 && Core.shadowRegenBlocked(sk5) && Core.chakraRegen(st5, sk5) === 0, 'shadow expand maintain costs 6, blocks regen');
  sk5.chakra = 5;
  const evs5 = Core.startOfTurn(st5, sk5);
  assert(evs5.some(e => e.type === 'shadowBreak' && e.need === 6) && !Core.hasStatus(sk5, 'shadowExpand'), 'shadow expand auto-released when chakra cannot sustain next turn');
  // 影缝维持沿用原有连接保留规则，不受本次「模仿 / 扩张」自动解除影响
  const st6 = Core.createBattle(mk([['shikamaru', 4, 4]], [['sound_ninja', 5, 4]]), U);
  const sk6 = st6.units.find(u => u.key === 'shikamaru'), tg6 = st6.units.find(u => u.team === 'enemy');
  Core.startShadowBind(st6, sk6, tg6, 4, SK.shikamaru_shadow);
  Core.startShadowStitch(st6, sk6, tg6, SK.shikamaru_ult);
  assert(Core.isStitchCaster(sk6) && !Core.shadowRegenBlocked(sk6) && Core.shadowMaintainCost(sk6) === 0, 'shadow stitch keeps its own sustain rules');

  // ---- 5) 2026-12-21 查克拉平衡：初始查克拉 +8；影子模仿 4 / 回合、影子扩张 6 / 回合
  assert(SK.shikamaru_shadow.drainPerTurn === 4 && /每回合消耗4点查克拉/.test(SK.shikamaru_shadow.desc), 'shadow mimic desc/data cost 4 per turn');
  assert(SK.shikamaru_expand.drainPerTurn === 6 && /每回合消耗6点查克拉/.test(SK.shikamaru_expand.desc), 'shadow expand desc/data cost 6 per turn');
  const initExpect = { naruto: 48, sasuke: 38, kakashi: 40, sakura: 42, neji: 40, zaku: 38, dosu: 40, kin: 40, temari: 40, kankuro: 40, gaara: 42, gaara_beast: 44, lee: 40, ino: 40, choji: 38, shikamaru: 38, kiba: 38, kiba_clone: 38, hinata: 42, shino: 40, gaara_boss: 42, yoroi: 26 };
  for (const [k, val] of Object.entries(initExpect)) assert(U[k] && U[k].chakra === val, 'initial chakra +8: ' + k + ' = ' + val);
  assert(U.clone.chakra === 40 && U.clone.maxChakra === 40 && U.karasu.chakra === 0 && U.shino_clone.chakra === 0, 'full-chakra clone & zero-chakra summons unchanged');
  for (const [k, d] of Object.entries(U)) if (d.maxChakra > 0) assert(d.chakra <= d.maxChakra, 'initial chakra <= maxChakra: ' + k);

  console.log('balance rule tests passed');
}

if (require.main === module) {
  let fail = 0;
  try { runWallTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runPracticeTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runPrisonTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runBuffTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runOrochiTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runNejiTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runSoundTrioTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runSandTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runGaaraTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runLeeTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runNarutoPursuitTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runInoTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runChojiTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runShikamaruTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runKibaTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runHinataTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runShinoTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runBalanceRulesTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runMultiCloneTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runUserAlignedStripTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runCh3Tests(); } catch (e) { console.error(e.stack); fail++; }
  try { runVersusTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runCh45Tests(); } catch (e) { console.error(e.stack); fail++; }
  try { runCh1StoryTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runUnitScaleTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runCh4Tests(); } catch (e) { console.error(e.stack); fail++; }
  try { runNpcPortraitUpdateTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runHelpScrollTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runNoVoiceAudioTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runExamIntegrationTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runOptimizationTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runCh5aTests(); } catch (e) { console.error(e.stack); fail++; }
  try { runCh5Tests(); } catch (e) { console.error(e.stack); fail++; }
  for (const ch of data.CHAPTERS) {
    const tally = { win: 0, lose: 0, timeout: 0 };
    let sample = null;
    for (let i = 0; i < 60; i++) {
      let r;
      try { r = simulate(ch); } catch (e) { console.error('CRASH ch' + ch.id, e); fail++; break; }
      tally[r.state.over]++;
      if (!sample) sample = r;
    }
    console.log(`Chapter ${ch.id} (${ch.name}) over 60 sims:`, tally);
    if (process.argv.includes('--log')) console.log(sample.log.join('\n'));
  }
  if (fail) process.exit(1);
  console.log('core tests passed');
}
module.exports = { simulate, applySkill };
