/* NarutoTactics - pure battle rules (no DOM). Works in browser and Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const Core = {};

  Core.dist = function (a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); };
  Core.cheb = function (a, b) { return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); };
  Core.key = function (x, y) { return x + ',' + y; };
  Core.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  Core.inBounds = function (state, x, y) { return y >= 0 && y < state.grid.length && x >= 0 && x < state.grid[0].length; };
  Core.terrainAt = function (state, x, y) {
    if (!Core.inBounds(state, x, y)) return { code: '?', name: '虚空', cost: 99, def: 0, passable: false, base: 'void' };
    const code = state.grid[y][x];
    const t = TERRAIN[code] || TERRAIN.G;
    return Object.assign({ code }, t);
  };
  Core.getUnitAt = function (state, x, y) {
    for (const u of state.units) if (u.alive && u.x === x && u.y === y) return u;
    return null;
  };
  Core.unitByUid = function (state, uid) { return state.units.find(u => u.uid === uid) || null; };
  // 剧情演出单位（isStoryNpc）不参与战斗：不计入敌我列表、不可被选为目标、不行动、不影响胜负
  Core.enemiesOf = function (state, unit) { return state.units.filter(u => u.alive && u.team !== unit.team && !u.isWall && !u.isStoryNpc); };
  Core.wallsOf = function (state) { return state.units.filter(u => u.alive && u.isWall); };
  Core.alliesOf = function (state, unit) { return state.units.filter(u => u.alive && u.team === unit.team && !u.isStoryNpc); };
  Core.combatants = function (state, team) { return state.units.filter(u => u.alive && !u.isStoryNpc && (!team || u.team === team)); };

  /* ---------------- statuses ---------------- */
  Core.hasStatus = function (unit, type) { return unit.statuses.find(s => s.type === type) || null; };
  Core.statusSum = function (unit, type) {
    let s = 0;
    for (const st of unit.statuses) if (st.type === type) s += (st.value || 0);
    return s;
  };
  Core.addStatus = function (unit, data) {
    // 巨大化（霸体）：免疫眩晕
    if (data.type === 'stun' && unit.statuses && unit.statuses.some(s => s.type === 'giantForm')) return null;
    const st = Object.assign({}, data);
    const idx = unit.statuses.findIndex(s => s.type === st.type);
    if (st.type === 'shield') {
      if (idx >= 0) { unit.statuses[idx].value = Math.max(unit.statuses[idx].value, st.value); unit.statuses[idx].turns = Math.max(unit.statuses[idx].turns, st.turns || 3); unit.statuses[idx].source = st.source; return unit.statuses[idx]; }
      unit.statuses.push(st); return st;
    }
    if (st.type === 'evade') {
      if (idx >= 0) { unit.statuses[idx].turns = Math.max(unit.statuses[idx].turns, st.turns || 2); return unit.statuses[idx]; }
      unit.statuses.push(st); return st;
    }
    if (idx >= 0) { unit.statuses[idx] = Object.assign(unit.statuses[idx], st, { turns: Math.max(unit.statuses[idx].turns || 0, st.turns || 1) }); return unit.statuses[idx]; }
    unit.statuses.push(st); return st;
  };
  Core.removeStatus = function (unit, type) {
    const i = unit.statuses.findIndex(s => s.type === type);
    if (i >= 0) unit.statuses.splice(i, 1);
  };
  Core.effAtk = function (unit) {
    const cm = Core.hasStatus(unit, 'curseMark');
    return unit.atk * (unit.atkMul || 1) * (1 + (unit.gateAtk || 0)) * (1 + Core.statusSum(unit, 'atkUp')) * (1 + (cm ? (cm.atk || 0.2) : 0));
  };
  Core.effCrit = function (unit) { return unit.crit + Core.statusSum(unit, 'critUp') + (unit.gateCrit || 0); };
  Core.shieldValue = function (unit) { const s = Core.hasStatus(unit, 'shield'); return s ? s.value : 0; };
  // 雾隐之术等提供的概率闪避：按百分比累加，上限 80%
  Core.dodgeChance = function (unit) { return Math.max(0, Math.min(80, Core.statusSum(unit, 'dodge'))); };
  Core.rollDodge = function (unit, roll01) { const c = Core.dodgeChance(unit); return c > 0 && roll01 * 100 < c; };
  // 李洛克特性：每次触发暴击，本回合额外获得一次行动机会（extraActions 由 battle / simulate 消耗）
  Core.critGrantsExtraAction = function (unit) { return !!(unit && unit.critExtraAction); };
  Core.grantExtraAction = function (unit) { if (!unit) return 0; unit.extraActions = (unit.extraActions || 0) + 1; return unit.extraActions; };
  Core.takeExtraAction = function (unit) { if (unit && (unit.extraActions || 0) > 0) { unit.extraActions--; return true; } return false; };
  // 技能封印（日向宁次奥义）：被封印者只能使用普通攻击，仍可移动、待机与反击
  Core.isSealed = function (unit) { return !!(unit && unit.statuses && unit.statuses.some(s => s.type === 'seal')); };
  Core.isSkillSealed = function (unit, skill) {
    if (!Core.isSealed(unit) || !skill) return false;
    const SK = (typeof SKILLS !== 'undefined') ? SKILLS : null;
    const basic = (SK && unit.basic) ? SK[unit.basic] : null;
    return !(basic && basic === skill);
  };
  // 山中井野·心转身之术：施术者（role:'caster'，昏迷）与被控制者（role:'target'，阵营临时变为施术者阵营）成对状态
  Core.heartState = function (unit) { return (unit && unit.statuses) ? Core.hasStatus(unit, 'heartControl') : null; };
  Core.isHeartCaster = function (unit) { const st = Core.heartState(unit); return !!(st && st.role === 'caster'); };
  Core.isHeartTarget = function (unit) { const st = Core.heartState(unit); return !!(st && st.role === 'target'); };
  // 仅「可操作角色」可作为心转身之术的目标：排除土墙/守鹤之盾（isWall）、勘九郎傀儡（isPuppet）、影分身（isClone）、木桩与剧情单位
  Core.isControlTarget = function (u) {
    return !!(u && u.alive && !u.isWall && !u.isPuppet && !u.isStoryNpc && !u.isDummy && !u.isClone);
  };
  // 开始心转身控制：目标阵营临时倒向施术者 → 玩家可像操作我方一样操作它、AI 也可驱动它攻击原队友
  Core.startHeartControl = function (state, caster, target, turns, skill) {
    const n = turns || (skill && skill.controlTurns) || 4;
    const base = {
      type: 'heartControl', turns: n, maxTurns: n, casterUid: caster.uid, targetUid: target.uid,
      casterName: caster.name, targetName: target.name, source: (skill && skill.id) || 'ino_ult',
    };
    if (!target._origTeam) target._origTeam = target.team;
    target.team = caster.team;
    target.acted = false; target.extraActions = 0; target._noMoveThisTurn = false;
    target.anim = null; target.hurt = null;
    caster.acted = true; caster.extraActions = 0; caster._noMoveThisTurn = true;
    Core.addStatus(caster, Object.assign({}, base, { role: 'caster' }));
    Core.addStatus(target, Object.assign({}, base, { role: 'target' }));
    return base;
  };
  // 解除心转身控制（主动解开 / 倒计时结束 / 施术者或被控者倒下）：恢复被控者阵营与行动标记
  Core.releaseHeartControl = function (state, casterUid, opts) {
    opts = opts || {};
    const caster = state.units.find(u => u.uid === casterUid) || null;
    let target = null;
    if (caster) {
      const st = Core.hasStatus(caster, 'heartControl');
      if (st) target = state.units.find(u => u.uid === st.targetUid) || null;
    }
    if (!target) {
      target = state.units.find(u => { const s = Core.hasStatus(u, 'heartControl'); return s && s.role === 'target' && s.casterUid === casterUid; }) || null;
    }
    let changed = false;
    for (const u of state.units) {
      const st = Core.hasStatus(u, 'heartControl');
      if (st && st.casterUid === casterUid) { Core.removeStatus(u, 'heartControl'); changed = true; }
    }
    if (target) {
      if (target._origTeam) target.team = target._origTeam;
      target._origTeam = null;
      target.acted = true; target._noMoveThisTurn = false; target.extraActions = 0;
    }
    if (caster) {
      if (caster.alive) { caster.acted = true; caster._noMoveThisTurn = false; }
      caster.extraActions = 0;
    }
    return { caster, target, changed, cause: opts.cause || 'manual', expired: !!opts.expired };
  };
  // 心转身之术·同调：被控制的敌人受到伤害（hpLost 为实际生命损失）时，昏迷中的施术者同步扣血（约为该伤害的 70%，略低于敌方所受伤害）
  Core.HEART_LINK_RATE = 0.7;
  Core.applyHeartLink = function (state, target, hpLost) {
    if (!state || !target || !(hpLost > 0)) return null;
    const st = Core.heartState(target);
    if (!st || st.role !== 'target') return null;
    const caster = state.units.find(u => u.uid === st.casterUid);
    if (!caster || caster === target || !caster.alive) return null;
    const amount = Math.max(1, Math.round(hpLost * Core.HEART_LINK_RATE));
    const before = caster.hp;
    caster.hp = Math.max(0, caster.hp - amount);
    const dealt = before - caster.hp;
    let died = false;
    if (caster.hp <= 0) {
      // 施术者被同调伤害击倒：阵亡自动解除心转身（killUnit 会恢复被控者阵营并记录 _heartBroken）
      Core.killUnit(caster, state);
      died = true;
    }
    return { caster, target, amount: dealt, died };
  };
  // 整回合结束时的倒计时（与水牢类似由回合统一结算）：返回本次到期解除的列表
  Core.tickHeartControls = function (state) {
    const casters = state.units.filter(u => { const st = Core.hasStatus(u, 'heartControl'); return st && st.role === 'caster'; });
    const released = [];
    for (const c of casters) {
      if (!c.alive) continue;
      const st = Core.hasStatus(c, 'heartControl');
      const t = state.units.find(u => u.uid === st.targetUid) || null;
      st.turns = (st.turns || 1) - 1;
      const tst = t ? Core.hasStatus(t, 'heartControl') : null;
      if (st.turns <= 0) released.push(Core.releaseHeartControl(state, c.uid, { expired: true }));
      else if (tst) tst.turns = st.turns;
    }
    return released;
  };

  // 秋道丁次·倍化之术（巨大化）：整回合统一倒计时（Core.tickGiants）
  // 效果：防御力大幅提升（减伤 giantDef，默认 60%）、霸体（免疫眩晕与击退）、视为墙体阻挡敌方越身攻击、自身不可移动且行动仅剩「解除倍化之术 / 跳过行动」
  Core.isGiant = function (unit) { return !!(unit && unit.statuses && Core.hasStatus(unit, 'giantForm')); };
  Core.giantState = function (unit) { return Core.isGiant(unit) ? Core.hasStatus(unit, 'giantForm') : null; };
  Core.startGiant = function (state, unit, turns, skill) {
    if (!unit || !unit.alive) return null;
    if (Core.isGiant(unit)) return null;
    const n = turns || (skill && skill.giantTurns) || 3;
    const st = Core.addStatus(unit, {
      type: 'giantForm', turns: n, maxTurns: n, fresh: true,
      def: (skill && skill.giantDef != null) ? skill.giantDef : 0.6,
      source: (skill && skill.id) || 'choji_giant',
    });
    unit.acted = true; unit._noMoveThisTurn = true;
    return st;
  };
  Core.releaseGiant = function (state, unit, opts) {
    if (!unit || !Core.isGiant(unit)) return null;
    const st = Core.hasStatus(unit, 'giantForm');
    const cause = (opts && opts.cause) || 'manual';
    // 主动解除不消耗行动点：只要不是施放倍化之术的当回合（fresh 已随回合结算清除），解除后本回合仍可移动与攻击
    const freeAction = cause === 'manual' && !!(st && !st.fresh);
    Core.removeStatus(unit, 'giantForm');
    if (freeAction) { unit.acted = false; unit._noMoveThisTurn = false; }
    return { unit, cause, freeAction, expired: !!(opts && (opts.expired || opts.cause === 'expired')) };
  };
  // 整回合结束时的倒计时：使用当回合（fresh）不计数，之后每回合 -1，归零时自动缩小恢复
  Core.tickGiants = function (state) {
    const released = [];
    for (const u of state.units) {
      if (!u.alive) continue;
      const st = Core.hasStatus(u, 'giantForm');
      if (!st) continue;
      if (st.fresh) { st.fresh = false; continue; }
      st.turns = (st.turns || 1) - 1;
      if (st.turns <= 0) released.push(Core.releaseGiant(state, u, { expired: true }));
    }
    return released;
  };
  // 霸体/不可击退（墙体、木桩、巨大化丁次等）
  Core.isKnockbackImmune = function (u) { return !!(u && (u.isWall || u.isDummy || Core.isGiant(u) || (u.statuses && Core.hasStatus(u, 'superArmor')))); };

  /* ---------------- 禁锢类控制 / 反击 / 查克拉回复的统一规则 ---------------- */
  // 被「禁锢技能」控制的单位：无法自主行动，也一律不触发反击。
  // 注意「技能封印 seal」不属于禁锢（封印者仍可移动 / 待机 / 反击）；「八门遁甲 gate」也不是禁锢。
  Core.BOUND_STATUSES = ['stun', 'waterPrison', 'puppetBind', 'sandCoffin', 'sandBuried', 'bugWrap', 'heartControl'];
  Core.isActionBound = function (state, unit) {
    if (!unit || !unit.alive || !unit.statuses) return false;
    for (const type of Core.BOUND_STATUSES) if (Core.hasStatus(unit, type)) return true;
    if (Core.isShadowBound(unit) || Core.isStitchTarget(unit)) return true;
    if (Core.shadowExpandHolding(state, unit)) return true;
    return false;
  };
  // 能否反击：禁锢类控制中的单位、以及「倍化之术」巨大化中的丁次都不会自动反击
  Core.canCounter = function (state, defender, attacker) {
    if (!defender || !defender.alive || !attacker || !attacker.alive) return false;
    if (defender.isWall || defender.isDummy || defender.isStoryNpc) return false;
    if (defender.team === attacker.team) return false;
    if (Core.isActionBound(state, defender)) return false;
    if (Core.isGiant(defender)) return false; // 丁次倍化之术：巨大化期间被攻击不自动反击
    return true;
  };
  // 每回合自动回复的查克拉（现为原 regen 的一半，最低 3 点；让「待机」成为主要攒蓝手段）
  Core.chakraRegen = function (state, unit) {
    if (!unit || !unit.maxChakra || !unit.regen) return 0;
    if (Core.shadowRegenBlocked(unit)) return 0; // 鹿丸维持影子模仿术 / 影子扩张术期间不自动回蓝
    const amount = Math.max(3, Math.ceil(unit.regen * 0.5));
    return Math.max(0, Math.min(amount, unit.maxChakra - unit.chakra));
  };

  /* ---------------- 奈良鹿丸：影子秘术（影子模仿术 / 影子扩张术 / 影缝之术） ---------------- */
  // 影子模仿术：施术者（role:'caster'）与被连接者（role:'target'）成对状态；目标无法自主行动，移动随施术者镜像同步
  Core.shadowBindState = function (unit) { return (unit && unit.statuses) ? Core.hasStatus(unit, 'shadowBind') : null; };
  Core.isShadowCaster = function (unit) { const st = Core.shadowBindState(unit); return !!(st && st.role === 'caster'); };
  Core.isShadowBound = function (unit) { const st = Core.shadowBindState(unit); return !!(st && st.role === 'target'); };
  Core.shadowBindOf = function (state, caster) {
    const st = Core.shadowBindState(caster);
    if (!st || st.role !== 'caster') return null;
    const t = state.units.find(u => u.uid === st.targetUid && u.alive) || null;
    return t ? { status: st, target: t } : null;
  };
  Core.startShadowBind = function (state, caster, target, turns, skill) {
    if (!caster || !target || !caster.alive || !target.alive) return null;
    if (Core.shadowBindState(caster) || Core.shadowBindState(target)) return null;
    const n = turns || (skill && skill.shadowTurns) || 4;
    // 连接方向在施术命中时固定：同行=横向连接（左右反向/上下同向），同列=纵向连接（左右同向/上下反向）
    const hDist = Math.abs(target.x - caster.x), vDist = Math.abs(target.y - caster.y);
    const mirrorAxis = hDist >= vDist ? 'horizontal' : 'vertical';
    const base = {
      type: 'shadowBind', turns: n, maxTurns: n, casterUid: caster.uid, targetUid: target.uid,
      casterName: caster.name, targetName: target.name, drainPerTurn: (skill && skill.drainPerTurn != null) ? skill.drainPerTurn : 4,
      source: (skill && skill.id) || 'shikamaru_shadow', mirrorAxis,
    };
    caster._origTeam = caster._origTeam || target.team;
    Core.addStatus(caster, Object.assign({}, base, { role: 'caster' }));
    Core.addStatus(target, Object.assign({}, base, { role: 'target' }));
    return base;
  };
  // 解除影子连接（主动 / 到期 / 任一方倒下 / 影缝结束）：双方状态一并清除
  Core.releaseShadowBind = function (state, casterUid, opts) {
    opts = opts || {};
    const caster = state.units.find(u => u.uid === casterUid) || null;
    let target = null, changed = false;
    for (const u of state.units) {
      const st = Core.hasStatus(u, 'shadowBind');
      if (st && st.casterUid === casterUid) {
        if (st.role === 'target') target = u;
        Core.removeStatus(u, 'shadowBind');
        changed = true;
      }
    }
    return { caster, target, changed, cause: opts.cause || 'manual', expired: !!opts.expired };
  };
  // 目标镜像移动后的落点，取决于施术时固定的连接方向 mirrorAxis：
  //   横向连接（同行，horizontal）：鹿丸左右移动 → 目标反向、鹿丸上下移动 → 目标同向（x 取反、y 保持）
  //   纵向连接（同列，vertical）：鹿丸上下移动 → 目标反向、鹿丸左右移动 → 目标同向（y 取反、x 保持）
  Core.shadowMirrorTile = function (caster, target, tx, ty) {
    const sb = Core.shadowBindState(caster);
    const vertical = !!(sb && sb.mirrorAxis === 'vertical');
    if (vertical) return { x: target.x + (tx - caster.x), y: target.y - (ty - caster.y) };
    return { x: target.x - (tx - caster.x), y: target.y + (ty - caster.y) };
  };
  Core.shadowTileFree = function (state, target, x, y, ignore) {
    if (!Core.inBounds(state, x, y)) return false;
    if (!Core.terrainAt(state, x, y).passable) return false;
    if (Core.isSandAt(state, x, y)) return false;
    const occ = Core.getUnitAt(state, x, y);
    return !occ || occ === target || (ignore && occ === ignore);
  };
  // 判断鹿丸能否移动到 (tx,ty)：目标镜像路径/落点被阻挡时返回 blocked（战斗层提示「目标处有障碍」）
  Core.shadowMirrorBlocked = function (state, caster, tx, ty) {
    const sb = Core.shadowBindState(caster);
    if (!sb || sb.role !== 'caster') return false;
    const t = state.units.find(u => u.uid === sb.targetUid && u.alive);
    if (!t) return false;
    const m = Core.shadowMirrorTile(caster, t, tx, ty);
    if (m.x === caster.x && m.y === caster.y) return true;
    if (m.x === tx && m.y === ty) return true;
    return !Core.shadowTileFree(state, t, m.x, m.y, caster);
  };
  // 逻辑层直接按步镜像移动被连接目标（测试模拟/无动画时使用；动作条动画由 battle.animateMove 逐格同步）
  Core.applyShadowMirror = function (state, caster, tx, ty) {
    const sb = Core.shadowBindState(caster);
    if (!sb || sb.role !== 'caster') return null;
    const t = state.units.find(u => u.uid === sb.targetUid && u.alive);
    if (!t) return null;
    const m = Core.shadowMirrorTile(caster, t, tx, ty);
    if (m.x === t.x && m.y === t.y) return { target: t, moved: false, blocked: false, to: { x: t.x, y: t.y } };
    if (!Core.shadowTileFree(state, t, m.x, m.y, caster) || (m.x === tx && m.y === ty)) {
      return { target: t, moved: false, blocked: true, to: { x: t.x, y: t.y } };
    }
    const from = { x: t.x, y: t.y };
    if (m.x > t.x) t.facing = 1; else if (m.x < t.x) t.facing = -1;
    t.x = m.x; t.y = m.y; t.anim = null; t.hurt = null;
    return { target: t, moved: true, blocked: false, from, to: { x: m.x, y: m.y } };
  };
  // 整回合结束倒计时：施术者与目标任一不在场/倒下即解除；影缝之术维持期间保持连接（不计时、不解除）
  Core.tickShadowBinds = function (state) {
    const released = [];
    const casters = state.units.filter(u => { const st = Core.hasStatus(u, 'shadowBind'); return st && st.role === 'caster'; });
    for (const c of casters) {
      if (!c.alive) continue;
      const st = Core.hasStatus(c, 'shadowBind');
      if (!st) continue;
      const t = state.units.find(u => u.uid === st.targetUid) || null;
      if (!t || !t.alive) {
        released.push(Core.releaseShadowBind(state, c.uid, { cause: 'targetDown', expired: false }));
        continue;
      }
      if (Core.hasStatus(c, 'shadowStitch') || Core.hasStatus(t, 'shadowStitch')) continue; // 影缝维持：连接保留
      st.turns = (st.turns || 1) - 1;
      const tst = Core.hasStatus(t, 'shadowBind');
      if (st.turns <= 0) {
        released.push(Core.releaseShadowBind(state, c.uid, { expired: true }));
      } else if (tst) tst.turns = st.turns;
    }
    return released;
  };
  // 影子扩张术：黑化菱形区域（半径 2 的曼哈顿菱形，共 13 格）；范围内敌方被禁锢，施术者不可行动并保持结印
  Core.shadowExpandState = function (unit) { return (unit && unit.statuses) ? Core.hasStatus(unit, 'shadowExpand') : null; };
  Core.startShadowExpand = function (state, caster, skill) {
    if (!caster || !caster.alive) return null;
    if (Core.hasStatus(caster, 'shadowExpand')) return null;
    const n = (skill && skill.expandTurns) || 3;
    const rad = (skill && skill.radius) || 2;
    const cells = [];
    for (let y = caster.y - rad; y <= caster.y + rad; y++) {
      for (let x = caster.x - rad; x <= caster.x + rad; x++) {
        if (Math.abs(x - caster.x) + Math.abs(y - caster.y) > rad) continue;
        if (!Core.inBounds(state, x, y)) continue;
        cells.push({ x, y });
      }
    }
    const st = {
      type: 'shadowExpand', turns: n, maxTurns: n, cx: caster.x, cy: caster.y, radius: rad, cells,
      drainPerTurn: (skill && skill.drainPerTurn != null) ? skill.drainPerTurn : 6,
      casterUid: caster.uid, source: (skill && skill.id) || 'shikamaru_expand', t0: null,
    };
    Core.addStatus(caster, st);
    caster.acted = true; caster._noMoveThisTurn = true;
    return Core.hasStatus(caster, 'shadowExpand');
  };
  Core.releaseShadowExpand = function (state, unit, opts) {
    if (!unit || !Core.hasStatus(unit, 'shadowExpand')) return null;
    Core.removeStatus(unit, 'shadowExpand');
    return { unit, cause: (opts && opts.cause) || 'manual', expired: !!(opts && opts.expired) };
  };
  // 站在影子扩张范围内的敌人：返回禁锢他的施术者与扩张状态（同阵营不受影响）
  Core.shadowExpandHolding = function (state, unit) {
    if (!state || !state.units || !unit || !unit.alive || unit.isStoryNpc) return null;
    for (const c of state.units) {
      if (!c.alive || c.team === unit.team) continue;
      const st = Core.hasStatus(c, 'shadowExpand');
      if (!st || !st.cells) continue;
      for (const cell of st.cells) {
        if (cell.x === unit.x && cell.y === unit.y) return { caster: c, status: st };
      }
    }
    return null;
  };
  Core.tickShadowExpands = function (state) {
    const released = [];
    for (const u of state.units) {
      if (!u.alive) continue;
      const st = Core.hasStatus(u, 'shadowExpand');
      if (!st) continue;
      st.turns = (st.turns || 1) - 1;
      if (st.turns <= 0) released.push(Core.releaseShadowExpand(state, u, { expired: true }));
    }
    return released;
  };
  // 影子模仿术 / 影子扩张术「维持中」的判定（影缝维持期间连接另行保留，不在此列）
  Core.shadowMaintaining = function (unit) {
    if (!unit || !unit.alive || !unit.statuses) return false;
    if (Core.isStitchCaster(unit)) return false;
    return !!(Core.isShadowCaster(unit) || Core.hasStatus(unit, 'shadowExpand'));
  };
  // 维持期间不自动恢复查克拉
  Core.shadowRegenBlocked = function (unit) { return Core.shadowMaintaining(unit); };
  // 下一回合影子秘术的维持消耗（用于判断查克拉是否够继续维持）
  Core.shadowMaintainCost = function (unit) {
    if (!Core.shadowMaintaining(unit)) return 0;
    let cost = 0;
    const sb = Core.hasStatus(unit, 'shadowBind');
    if (sb && sb.role === 'caster') cost += sb.drainPerTurn || 4;
    const se = Core.hasStatus(unit, 'shadowExpand');
    if (se) cost += se.drainPerTurn || 6;
    return cost;
  };
  // 查克拉不足以支付下一回合维持消耗时自动解除术式（返回解除结果，供战斗层播报）
  Core.breakShadowForChakra = function (state, unit) {
    if (!Core.shadowMaintaining(unit)) return null;
    const need = Core.shadowMaintainCost(unit);
    if (need <= 0 || unit.chakra >= need) return null;
    const releases = [];
    const se = Core.hasStatus(unit, 'shadowExpand');
    if (se) releases.push(Core.releaseShadowExpand(state, unit, { cause: 'noChakra' }));
    if (Core.isShadowCaster(unit)) releases.push(Core.releaseShadowBind(state, unit.uid, { cause: 'noChakra' }));
    return { unit, need, chakra: unit.chakra, releases };
  };
  // 影缝之术：仅当鹿丸与敌人影子相连时对其施放；目标被黑刺禁锢 3 回合、每回合扣血；施术者保持结印不可行动
  Core.shadowStitchState = function (unit) { return (unit && unit.statuses) ? Core.hasStatus(unit, 'shadowStitch') : null; };
  Core.isStitchCaster = function (unit) { const st = Core.shadowStitchState(unit); return !!(st && st.role === 'caster'); };
  Core.isStitchTarget = function (unit) { const st = Core.shadowStitchState(unit); return !!(st && st.role === 'target'); };
  Core.startShadowStitch = function (state, caster, target, skill) {
    if (!caster || !target || !caster.alive || !target.alive) return null;
    if (Core.hasStatus(caster, 'shadowStitch') || Core.hasStatus(target, 'shadowStitch')) return null;
    const n = (skill && skill.stitchTurns) || 3;
    const base = {
      type: 'shadowStitch', turns: n, maxTurns: n, casterUid: caster.uid, targetUid: target.uid,
      casterName: caster.name,       targetName: target.name, atk: Core.effAtk(caster),
      power: (skill && skill.stitchPower) || 55, drainPerTurn: (skill && skill.drainPerTurn) || 6,
      source: (skill && skill.id) || 'shikamaru_ult',
    };
    Core.addStatus(caster, Object.assign({}, base, { role: 'caster' }));
    Core.addStatus(target, Object.assign({}, base, { role: 'target' }));
    caster.acted = true; caster._noMoveThisTurn = true;
    target.acted = true;
    return base;
  };
  // 解除影缝之术：双方的影缝状态一并移除，同时解除二人的影子连接（影缝结束后解除连接状态）
  Core.releaseShadowStitch = function (state, casterUid, opts) {
    opts = opts || {};
    const caster = state.units.find(u => u.uid === casterUid) || null;
    let target = null;
    const cst = caster ? Core.hasStatus(caster, 'shadowStitch') : null;
    if (cst) target = state.units.find(u => u.uid === cst.targetUid) || null;
    for (const u of state.units) {
      const s = Core.hasStatus(u, 'shadowStitch');
      if (s && s.casterUid === casterUid) {
        if (s.role === 'target') target = u;
        Core.removeStatus(u, 'shadowStitch');
      }
    }
    const bind = Core.releaseShadowBind(state, casterUid, { cause: opts.cause || 'stitchEnd' });
    if (!target && bind.target) target = bind.target;
    return { caster, target, bind, changed: !!(cst || bind.changed), expired: !!opts.expired, cause: opts.cause || 'manual' };
  };
  // 整回合结束时结算影缝：每回合对目标造成伤害并倒计时；3 回合后解除影缝并断开影子连接
  Core.tickShadowStitches = function (state) {
    const events = [];
    const casters = state.units.filter(u => { const st = Core.hasStatus(u, 'shadowStitch'); return st && st.role === 'caster'; });
    for (const c of casters) {
      if (!c.alive) continue;
      const st = Core.hasStatus(c, 'shadowStitch');
      if (!st) continue;
      const t = state.units.find(u => u.uid === st.targetUid) || null;
      if (!t || !t.alive) {
        events.push({ caster: c, target: t, hit: null, expired: false, targetDown: true, release: Core.releaseShadowStitch(state, c.uid, { cause: 'targetDown' }) });
        continue;
      }
      const fakeAtk = { atk: st.atk || 0, statuses: [], atkMul: 1 };
      const fakeSkill = { power: st.power || 55, ignoreDef: 0 };
      let raw = Core.calcDamage(state, fakeAtk, t, fakeSkill, { roll: 0.5, crit: false });
      // 第四章剧情保护：手鞠不会被影缝持续伤害打死（留 1 血等待认输剧情）
      if (state.chapter && state.chapter.id === 4 && t.key === 'temari') raw = Math.min(raw, Math.max(0, t.hp - 1));
      let hit = null, died = false;
      if (t.isDummy) {
        hit = { unit: t, dmg: raw, amount: raw, absorbed: 0, died: false, link: null };
      } else {
        const r = Core.applyDamage(t, raw, state);
        died = t.hp <= 0;
        hit = { unit: t, dmg: raw, amount: r.total, absorbed: r.absorbed, died, link: r.link || null };
        if (died) Core.killUnit(t, state);
      }
      st.turns = (st.turns || 1) - 1;
      const tst = Core.hasStatus(t, 'shadowStitch');
      let release = null;
      if (died || t.hp <= 0) {
        release = Core.releaseShadowStitch(state, c.uid, { cause: 'targetDown' });
      } else if (st.turns <= 0) {
        release = Core.releaseShadowStitch(state, c.uid, { expired: true });
      } else if (tst) tst.turns = st.turns;
      events.push({ caster: c, target: t, hit, expired: !!(release && release.expired), died, targetDown: died, release });
    }
    return events;
  };

  /* ---------------- 奈良鹿丸：起爆符苦无（残留陷阱 state.kunaiTraps） ---------------- */
  let _kunaiCounter = 0;
  // 十字爆炸范围：落点格 + 上下左右各 1 格
  Core.kunaiBlastTiles = function (x, y) {
    return [{ x, y }, { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }];
  };
  Core.inKunaiBlast = function (trap, x, y) { return Math.abs(x - trap.x) + Math.abs(y - trap.y) <= 1; };
  Core.spawnKunaiTrap = function (state, owner, skill, x, y) {
    if (!state.kunaiTraps) state.kunaiTraps = [];
    const tr = {
      uid: 'kunai_' + (++_kunaiCounter), x, y, ownerUid: owner ? owner.uid : null, team: owner ? owner.team : null,
      power: (skill && (skill.trapPower || skill.power)) || 125, atk: owner ? Core.effAtk(owner) : 0,
      srcId: (skill && skill.id) || 'shikamaru_kunai', t0: 0,
    };
    state.kunaiTraps.push(tr);
    return tr;
  };
  // 引爆一枚苦无：对十字范围内所有敌人（施术者阵营的敌方）结算伤害；返回 { trap, hits, burstTiles, died }
  Core.triggerKunaiTrap = function (state, trap) {
    state.kunaiTraps = (state.kunaiTraps || []).filter(t => t !== trap);
    const hits = [];
    const fakeAtk = { atk: trap.atk || 0, statuses: [], atkMul: 1 };
    const fakeSkill = { power: trap.power || 125, ignoreDef: 0 };
    for (const u of state.units) {
      if (!u.alive || u.team === trap.team || u.isStoryNpc) continue;
      if (!Core.inKunaiBlast(trap, u.x, u.y)) continue;
      const raw = Core.calcDamage(state, fakeAtk, u, fakeSkill, { roll: 0.5, crit: false });
      if (u.isDummy) {
        hits.push({ unit: u, dmg: raw, amount: raw, absorbed: 0, died: false, link: null });
        continue;
      }
      const r = Core.applyDamage(u, raw, state);
      let died = false;
      if (u.hp <= 0) { Core.killUnit(u, state); died = true; }
      hits.push({ unit: u, dmg: raw, amount: r.total, absorbed: r.absorbed, died, link: r.link || null });
    }
    return { type: 'kunaiBlast', trap, hits, tiles: Core.kunaiBlastTiles(trap.x, trap.y), died: hits.some(h => h.died) };
  };
  // 单位移动后检测：敌方单位踏入残留苦无的十字爆炸范围即自动引爆（可连锁）
  Core.checkKunaiTraps = function (state, mover) {
    const events = [];
    if (!state.kunaiTraps || !state.kunaiTraps.length || !mover || !mover.alive || mover.isStoryNpc) return events;
    for (const tr of state.kunaiTraps.slice()) {
      if (tr.team === mover.team) continue;
      if (!Core.inKunaiBlast(tr, mover.x, mover.y)) continue;
      events.push(Core.triggerKunaiTrap(state, tr));
    }
    return events;
  };

  /* ---------------- skins ---------------- */
  /* 皮肤只替换动作条贴图（idle/attack/cast/hurt/move 写入 unit.sprite，其余如技能专属条经 skinStrips 映射），
     不触碰技能、数值与立绘。 */
  Core.applySkin = function (unit, skinId) {
    if (!unit || !skinId || skinId === 'default') return unit;
    const table = (typeof UNIT_SKINS !== 'undefined' && UNIT_SKINS) ? UNIT_SKINS[unit.key] : null;
    const sk = table && table[skinId];
    if (!sk || !sk.strips) return unit;
    unit.skin = skinId;
    unit.skinName = sk.name;
    unit.skinStrips = sk.strips;
    unit.skinCutins = sk.cutins || null;
    if (sk.portrait) unit.skinPortrait = sk.portrait;
    if (sk.avatar) unit.skinAvatar = sk.avatar;
    if (unit.sprite) {
      const sp = Object.assign({}, unit.sprite);
      for (const k in sp) if (sk.strips[sp[k]]) sp[k] = sk.strips[sp[k]];
      unit.sprite = sp;
    }
    return unit;
  };
  Core.skinStripOf = function (unit, name) {
    return (unit && unit.skinStrips && unit.skinStrips[name]) || name;
  };

  /* ---------------- 轻松剧情模式（可选增益，仅剧情章节生效）：我方生命上限/攻击 +15% ---------------- */
  Core.applyEasyStoryUnit = function (unit) {
    if (!unit || unit._easyStoryApplied || unit.team !== 'ally' || unit.isClone || unit.isPuppet || unit.isStoryNpc || unit.isDummy) return unit;
    unit._easyStoryApplied = true;
    const hpGain = Math.round(unit.maxHp * 0.15);
    unit.maxHp += hpGain;
    unit.hp += hpGain;
    unit.atk = Math.round(unit.atk * 1.15);
    return unit;
  };
  Core.applyEasyStory = function (state) {
    if (!state || !state.units) return state;
    for (const u of state.units) Core.applyEasyStoryUnit(u);
    return state;
  };

  /* ---------------- unit creation ---------------- */
  let _uidCounter = 0;
  Core.makeUnit = function (def, team, x, y, mods, suffix) {
    const m = mods || {};
    const maxHp = def.hp + (m.hp || 0);
    const u = {
      uid: team + '_' + def.key + '_' + (++_uidCounter),
      key: def.key, team, name: def.name + (suffix || ''), title: def.title || '',
      x, y, homeX: x, homeY: y,
      maxHp, hp: maxHp,
      maxChakra: def.maxChakra || 0, chakra: def.chakra || 0,
      atk: def.atk + (m.atk || 0), def: def.def + (m.def || 0),
      move: def.move + (m.move || 0), crit: def.crit == null ? 5 : def.crit, regen: def.regen || 0,
      basic: def.basic || def.skills[0], skills: def.skills.slice(),
      statuses: [], cooldowns: {}, acted: false, alive: true, isBoss: !!def.isBoss, facing: team === 'ally' ? 1 : -1,
      sprite: def.sprite, scale: def.scale || 2, portrait: def.portrait || def.key,
      aiRole: def.aiRole || 'melee', isClone: !!def.isClone, ownerUid: null, isDummy: !!def.isDummy,
      isWaterClone: !!def.isWaterClone, isKibaClone: !!def.isKibaClone, cloneLabel: def.cloneLabel || '', cloneDef: def.cloneDef || '',
      isStoryClone: !!def.isStoryClone, isStoryNpc: !!def.isStoryNpc,
      isPuppet: !!def.isPuppet, puppetOf: def.puppetOf || null,
      teleport: !!def.teleport,
      passive: def.passive || null, atkMul: def.atkMul || 1, shieldBreaks: 0, rage: false,
      _shieldBrokenSinceTurn: false, _rageFx: false,
      gates: 0, gateAtk: 0, gateCrit: 0, gateDrain: 0, _noMoveThisTurn: false, poisonImmune: !!def.poisonImmune,
      critExtraAction: !!def.critExtraAction, extraActions: 0,
    };
    return u;
  };

  /* 按章节进度修正技能组。开局 createBattle 与剧情中途换场 Battle.addUnit 共用同一套规则：
     1) storyTier>=3 的剧情技能替换（体术连击→狮子连弹等，仅我方）
     2) 章节技能白名单（第一/二章尚未学会的忍术，仅我方）
     3) 通关奖励升级 progressSkillSwaps（敌我双方，在白名单之后应用，避免被早期白名单拦掉） */
  Core.applyChapterSkills = function (unit, chapter, isHero) {
    if (!unit || !chapter) return unit;
    if (isHero) {
      const swaps = (chapter.storyTier >= 3 && chapter.heroSkillSwaps) ? chapter.heroSkillSwaps : {};
      const map = swaps[unit.key];
      if (map) {
        const swapped = unit.skills.map(sid => map[sid] || sid);
        if (swapped.some((sid, j) => sid !== unit.skills[j])) {
          unit.skills = swapped;
          unit.basic = swapped.includes(unit.basic) ? unit.basic : swapped[0];
        }
      }
      if (chapter.heroSkills && Array.isArray(chapter.heroSkills[unit.key])) {
        const allowed = chapter.heroSkills[unit.key];
        const filtered = unit.skills.filter(sid => allowed.includes(sid));
        if (filtered.length) { unit.skills = filtered; unit.basic = filtered[0]; }
      }
    }
    const pm = (chapter.progressSkillSwaps || {})[unit.key];
    if (pm) {
      const upgraded = unit.skills.map(sid => pm[sid] || sid);
      unit.skills = upgraded;
      unit.basic = upgraded.includes(unit.basic) ? unit.basic : upgraded[0];
    }
    return unit;
  };

  Core.createBattle = function (chapter, defs) {
    _uidCounter = 0;
    const grid = chapter.map.map(r => r.replace(/\s+/g, '').split(''));
    const state = {
      chapter, grid, units: [], fields: [], sandZones: [], kunaiTraps: [], smokeZones: [], bugSwarms: [], turn: 0, phase: 'player', over: null, bossDown: false,
      stats: { damageDealt: 0, damageTaken: 0, kills: 0, healed: 0, turns: 0, mvp: null, byUnit: {} },
    };
    const bonus = chapter.heroBonus || {};
    chapter.heroes.forEach((h, i) => {
      const def = defs[h.key];
      const u = Core.makeUnit(def, 'ally', h.x, h.y, bonus, '', i);
      Core.applyChapterSkills(u, chapter, true);
      Core.applySkin(u, h.skin || (chapter.skins && chapter.skins[h.key]));
      state.units.push(u);
    });
    // name duplicates 甲乙丙
    const counts = {};
    chapter.enemies.forEach(e => { counts[e.key] = (counts[e.key] || 0) + 1; });
    const seen = {};
    chapter.enemies.forEach(e => {
      const def = defs[e.key];
      let suffix = '';
      if (counts[e.key] > 1) {
        seen[e.key] = (seen[e.key] || 0) + 1;
        suffix = '·' + '甲乙丙丁'[seen[e.key] - 1];
      }
      const u = Core.makeUnit(def, 'enemy', e.x, e.y, e.mods || {}, suffix);
      Core.applyChapterSkills(u, chapter, false);
      Core.applySkin(u, e.skin || (chapter.skins && chapter.skins[e.key]));
      state.units.push(u);
    });
    // 出场自带傀儡：勘九郎开局自动在身边召唤乌鸦
    for (const u of state.units.slice()) {
      const d = defs[u.key];
      if (d && d.autoPuppet) Core.spawnPuppet(state, u, d.autoPuppet);
    }
    // 登场自动召唤：犬冢牙登场时赤丸用变身术化为兽人分身（性能与牙完全相同）
    for (const u of state.units.slice()) {
      const d = defs[u.key];
      if (d && d.autoSummon && Core.isKibaUnit(u)) Core.spawnKibaClone(state, u);
    }
    return state;
  };

  /* ---------------- movement ---------------- */
  Core.effMove = function (unit) {
    if (unit && unit.sandBall) return 0; // 沙球形态不可移动
    let bonus = unit.statuses ? Core.statusSum(unit, 'moveUp') : 0;
    if (unit.statuses) bonus += Core.statusSum(unit, 'kibaForm'); // 犬冢牙·四脚之术
    return Math.max(0, unit.move + bonus);
  };
  Core.computeMoveRange = function (state, unit) {
    const startKey = Core.key(unit.x, unit.y);
    const info = new Map();
    info.set(startKey, { x: unit.x, y: unit.y, cost: 0, prev: null, unit: Core.getUnitAt(state, unit.x, unit.y) === unit ? unit : null });
    const open = [{ x: unit.x, y: unit.y, cost: 0 }];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (open.length) {
      open.sort((a, b) => a.cost - b.cost);
      const cur = open.shift();
      const curKey = Core.key(cur.x, cur.y);
      if (cur.cost > info.get(curKey).cost) continue;
      for (const d of dirs) {
        const nx = cur.x + d[0], ny = cur.y + d[1];
        if (!Core.inBounds(state, nx, ny)) continue;
        const terr = Core.terrainAt(state, nx, ny);
        if (!terr.passable) continue;
        // 沙暴区域：沙子覆盖的格子无法进入（所有人）
        if (Core.isSandAt(state, nx, ny)) continue;
        const occ = Core.getUnitAt(state, nx, ny);
        if (occ && occ.team !== unit.team) continue; // cannot pass through enemies
        // 奈良鹿丸·影子模仿术：敌人镜像落点被阻挡时，鹿丸也不可朝对应位置移动（目标处有障碍）
        if (Core.isShadowCaster(unit) && Core.shadowMirrorBlocked(state, unit, nx, ny)) continue;
        const nc = cur.cost + terr.cost;
        if (nc > Core.effMove(unit)) continue;
        const nk = Core.key(nx, ny);
        const old = info.get(nk);
        if (!old || nc < old.cost) {
          info.set(nk, { x: nx, y: ny, cost: nc, prev: curKey });
          open.push({ x: nx, y: ny, cost: nc });
        }
      }
    }
    // destinations: empty tiles only (plus own tile, though occupied by self)
    const tiles = new Map();
    for (const [k, v] of info) {
      const occ = Core.getUnitAt(state, v.x, v.y);
      if (!occ || occ === unit) tiles.set(k, v);
    }
    return { info, tiles, startKey };
  };

  Core.pathFromRange = function (range, x, y) {
    const start = range.info.get(range.startKey);
    const target = range.info.get(Core.key(x, y));
    if (!target) return [];
    const path = [];
    let cur = target;
    while (cur && Core.key(cur.x, cur.y) !== range.startKey) {
      path.push({ x: cur.x, y: cur.y });
      cur = range.info.get(cur.prev);
    }
    path.reverse();
    return path;
  };

  /* ---------------- skills ---------------- */
  Core.skillReady = function (unit, skillId) {
    if ((unit.cooldowns[skillId] || 0) > 0) return false;
    return true;
  };
  Core.cdLeft = function (unit, skillId) { return unit.cooldowns[skillId] || 0; };

  // 土流壁视线阻挡：返回挡在 from→to 直线中间的土墙单位（不含起终点格），没有则返回 null
  Core.lineBlockedByWall = function (state, from, to) {
    let cx = from.x, cy = from.y;
    const x1 = to.x, y1 = to.y;
    if (cx === x1 && cy === y1) return null;
    const dx = Math.abs(x1 - cx), dy = Math.abs(y1 - cy);
    const sx = cx < x1 ? 1 : -1, sy = cy < y1 ? 1 : -1;
    let err = dx - dy, guard = 0;
    while (guard++ < 128) {
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; cx += sx; }
      if (e2 < dx) { err += dx; cy += sy; }
      if (cx === x1 && cy === y1) break;
      const u = Core.getUnitAt(state, cx, cy);
      if (u) {
        if (u.isWall) return u;
        // 巨大化的丁次（倍化之术）：视为墙体，阻挡敌方越过他攻击身后的队友（同阵营攻击不阻挡）
        if (Core.isGiant(u) && (!from.team || from.team !== u.team)) return u;
      }
    }
    return null;
  };
  // 四方向归一化（点击格 → 主方向）
  Core.cardinalDir = function (dx, dy) {
    if (Math.abs(dx) >= Math.abs(dy)) return { x: dx > 0 ? 1 : -1, y: 0 };
    return { x: 0, y: dy > 0 ? 1 : -1 };
  };
  // 直线（同行/同列）上 from→(tx,ty) 之间挡路的第一个单位：未对齐返回 undefined，无阻挡返回 null
  Core.firstUnitOnLine = function (state, from, tx, ty) {
    if (from.x !== tx && from.y !== ty) return undefined;
    const sx = Math.sign(tx - from.x), sy = Math.sign(ty - from.y);
    const steps = Math.abs(tx - from.x) + Math.abs(ty - from.y);
    for (let i = 1; i < steps; i++) {
      const u = Core.getUnitAt(state, from.x + sx * i, from.y + sy * i);
      if (u && u.alive && !u.isStoryNpc) return u;
    }
    return null;
  };

  // 扇形范围（大蛇丸「万蛇罗之阵」）：dir 为主方向（4 向），fan.lat[f-1] 为第 f 格的横向半宽
  Core.fanArea = function (unit, dir, fan) {
    const out = [];
    const range = (fan && fan.range) || 7;
    const lat = (fan && fan.lat) || [0, 0, 1, 1, 1, 1, 2];
    const px = -dir.y, py = dir.x;
    for (let f = 1; f <= range; f++) {
      const hw = lat[f - 1] != null ? lat[f - 1] : 0;
      for (let l = -hw; l <= hw; l++) out.push({ x: unit.x + dir.x * f + px * l, y: unit.y + dir.y * f + py * l, f, l });
    }
    return out;
  };

  // 守鹤之盾：点击格优先作为下半格（上半格在其上方），否则作为上半格（下半格在下方）；两格都必须可通行且为空
  Core.shukakuPair = function (state, tile) {
    const ok = (x, y) => Core.inBounds(state, x, y) && Core.terrainAt(state, x, y).passable && !Core.getUnitAt(state, x, y);
    if (ok(tile.x, tile.y - 1) && ok(tile.x, tile.y)) return { top: { x: tile.x, y: tile.y - 1 }, bottom: { x: tile.x, y: tile.y } };
    if (ok(tile.x, tile.y) && ok(tile.x, tile.y + 1)) return { top: { x: tile.x, y: tile.y }, bottom: { x: tile.x, y: tile.y + 1 } };
    return null;
  };

  // 技能射程判定：默认曼哈顿距离 range[0]..range[1]；rangeMaxDy 可额外限制上下方向的最大偏移
  // （如宁次奥义：以自身为中心上下各 1 格、左右各 2 格，共 11 格 / 10 个可选目标格）
  Core.inSkillRange = function (unit, skill, x, y) {
    const rng = skill.range || [0, 0];
    const d = Core.dist(unit, { x, y });
    if (d < rng[0] || d > rng[1]) return false;
    if (skill.rangeMaxDy != null && Math.abs(y - unit.y) > skill.rangeMaxDy) return false;
    return true;
  };

  Core.skillTargets = function (state, unit, skill) {
    const rng = skill.range || [0, 0];
    const out = [];
    if (skill.target === 'self') return [{ x: unit.x, y: unit.y }];
    if (skill.target === 'enemy') {
      for (const t of state.units) {
        if (!t.alive || t.team === unit.team || t.isStoryNpc) continue;
        if (skill.type === 'prison') {
          if (t.isWall || Core.hasStatus(t, 'waterPrison')) continue;
        }
        if (skill.type === 'bind') {
          if (t.isWall || Core.hasStatus(t, 'puppetBind')) continue;
        }
        if (skill.type === 'sandCoffin') {
          if (t.isWall || Core.hasStatus(t, 'sandCoffin')) continue;
        }
        // 土流壁挡在中间时无法直接选中墙后的目标（土墙本身可被攻击）
        if (!t.isWall && Core.lineBlockedByWall(state, unit, t)) continue;
        // 直线攻击（鹿丸·手里剑）：只能攻击同行/同列直线上的敌人，前方有单位挡路则打不到
        if (skill.line) {
          if (unit.x !== t.x && unit.y !== t.y) continue;
          if (Core.firstUnitOnLine(state, unit, t.x, t.y)) continue;
        }
        if (Core.inSkillRange(unit, skill, t.x, t.y)) out.push({ x: t.x, y: t.y });
      }
    } else if (skill.target === 'ally') {
      for (const t of state.units) {
        if (!t.alive || t.team !== unit.team || t.isStoryNpc) continue;
        if (skill.type === 'heal' && t.hp >= t.maxHp && !Core.hasStatus(t, 'burn') && !(state.chapter && state.chapter.isPractice)) continue;
        const d = Core.dist(unit, t);
        if (d >= rng[0] && d <= rng[1]) out.push({ x: t.x, y: t.y });
      }
    } else if (skill.target === 'wall') {
      for (let y = 0; y < state.grid.length; y++) {
        for (let x = 0; x < state.grid[0].length; x++) {
          const d = Core.dist(unit, { x, y });
          if (d < rng[0] || d > rng[1]) continue;
          if (!Core.inBounds(state, x, y)) continue;
          if (!Core.terrainAt(state, x, y).passable) continue;
          if (Core.getUnitAt(state, x, y)) continue;
          if (skill.special === 'shukakuShield' && !Core.shukakuPair(state, { x, y })) continue;
          out.push({ x, y });
        }
      }
    } else if (skill.target === 'tile' && (skill.special === 'tornado' || skill.special === 'flowerStorm' || skill.special === 'heartControl' || skill.special === 'giantPalm' || skill.special === 'chojiTank' || skill.special === 'shadowImitate' || skill.special === 'kibaTonga' || skill.special === 'shinoBite')) {
      // 直线技能（龙卷风 / 花束 / 心转身之术 / 部分倍化·推手 / 肉弹战车 / 通牙）：四个主方向 1..range 的格子都可点击用于指定方向
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let d = rng[0]; d <= rng[1]; d++) {
          const x = unit.x + dx * d, y = unit.y + dy * d;
          if (!Core.inBounds(state, x, y)) break;
          out.push({ x, y });
        }
      }
    } else if (skill.target === 'tile' && skill.fan) {
      // 扇形技能：四个主方向轴线上的格子都可点击（用于指定吐蛇方向）
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let d = rng[0]; d <= rng[1]; d++) {
          const x = unit.x + dx * d, y = unit.y + dy * d;
          if (!Core.inBounds(state, x, y)) break;
          out.push({ x, y });
        }
      }
    } else if (skill.target === 'tile') {
      for (let y = 0; y < state.grid.length; y++) {
        for (let x = 0; x < state.grid[0].length; x++) {
          const d = Core.dist(unit, { x, y });
          if (d >= rng[0] && d <= rng[1]) {
            if (Core.lineBlockedByWall(state, unit, { x, y })) continue;
            out.push({ x, y });
          }
        }
      }
    }
    return out;
  };

  Core.resolveSkill = function (state, unit, skill, tx, ty) {
    const res = { valid: false, hits: [], tiles: [], center: { x: tx, y: ty }, heal: 0, reason: '', swarmTiles: [], bugbiteTargets: [], ultBlast: [], ultSwarms: [] };
    if (Core.isSkillSealed(unit, skill)) { res.reason = '技能被封印，只能使用普通攻击'; return res; }
    const rng = skill.range || [0, 0];
    if (skill.target !== 'self' && (!Core.inSkillRange(unit, skill, tx, ty) || !Core.inBounds(state, tx, ty))) { res.reason = '超出范围'; return res; }
    if (skill.target === 'enemy') {
      const t = Core.getUnitAt(state, tx, ty);
      if (!t || t.team === unit.team || t.isStoryNpc) { res.reason = '需要选择敌方单位'; return res; }
      if (!t.isWall && Core.lineBlockedByWall(state, unit, t)) { res.reason = '被土墙阻挡，需先击破土墙'; return res; }
      if (skill.line) {
        if (unit.x !== t.x && unit.y !== t.y) { res.reason = '手里剑只能攻击同行或同列直线上的敌人'; return res; }
        if (Core.firstUnitOnLine(state, unit, t.x, t.y)) { res.reason = '被前方单位挡住了'; return res; }
      }
      if (skill.type === 'bind') {
        if (t.isWall) { res.reason = '黑蚁无法包裹土墙'; return res; }
        if (Core.hasStatus(t, 'puppetBind')) { res.reason = '目标已被黑蚁禁锢'; return res; }
        res.hits.push({ unit: t, powerMul: 0, primary: true });
        res.tiles.push({ x: tx, y: ty });
        res.valid = true;
        return res;
      }
      if (skill.type === 'prison') {
        if (t.isWall) { res.reason = '水牢无法困住土墙'; return res; }
        if (Core.hasStatus(unit, 'waterPrison')) { res.reason = '正在维持水牢术，无法再次施放'; return res; }
        if (Core.hasStatus(t, 'waterPrison')) { res.reason = '目标已被水牢困住'; return res; }
        res.hits.push({ unit: t, powerMul: 0, primary: true });
        res.stage = Core.findPrisonStage(state, unit, t);
        res.tiles.push({ x: tx, y: ty });
        res.valid = true;
        return res;
      }
      if (skill.type === 'sandCoffin') {
        if (t.isWall) { res.reason = '砂缚柩无法包裹障碍'; return res; }
        if (Core.hasStatus(t, 'sandCoffin')) { res.reason = '目标已被砂缚柩禁锢'; return res; }
        res.hits.push({ unit: t, powerMul: 0, primary: true });
        res.tiles.push({ x: tx, y: ty });
        res.valid = true;
        return res;
      }
      // 白眼状态下的柔拳连击：普通攻击追加连击，分多段结算（comboPowers 为每段倍率，合计 1 + comboBonus）
      let pm = 1;
      let powers = null;
      if (skill.comboWith && Core.hasStatus(unit, skill.comboWith)) {
        pm += (skill.comboBonus || 0.5);
        res.combo = true;
        powers = (Array.isArray(skill.comboPowers) && skill.comboPowers.length ? skill.comboPowers.slice() : [1, skill.comboBonus || 0.5]);
      }
      // 通用多段攻击：hitWeights 为各段权重，按总权重归一后乘以总倍率 pm（如八卦六十四掌六段合计 100% 倍率）
      if (Array.isArray(skill.hitWeights) && skill.hitWeights.length) {
        const tot = skill.hitWeights.reduce((a, b) => a + b, 0) || 1;
        powers = skill.hitWeights.map(w => pm * w / tot);
      }
      const hit = { unit: t, powerMul: pm, primary: true };
      if (powers && powers.length > 1) hit.powers = powers;
      res.hits.push(hit);
      if (skill.splash) {
        for (const u of state.units) {
          if (!u.alive || u.team === unit.team || u === t || u.isStoryNpc) continue;
          if (Core.cheb(u, t) <= 1 && !Core.lineBlockedByWall(state, unit, u)) res.hits.push({ unit: u, powerMul: skill.splash, primary: false });
        }
      }
      res.tiles.push({ x: tx, y: ty });
      res.valid = true;
    } else if (skill.target === 'wall') {
      if (skill.special === 'shukakuShield') {
        const pair = Core.shukakuPair(state, { x: tx, y: ty });
        if (!pair) { res.reason = '这里需要上下相邻的两个空格才能布置守鹤之盾'; return res; }
        res.wallAt = { x: tx, y: ty };
        res.wallPair = pair;
        res.center = { x: tx, y: pair.bottom.y - 0.5 };
        res.tiles.push({ x: pair.top.x, y: pair.top.y }, { x: pair.bottom.x, y: pair.bottom.y });
        res.valid = true;
        return res;
      }
      if (!Core.terrainAt(state, tx, ty).passable) { res.reason = '此处无法筑墙'; return res; }
      const occ = Core.getUnitAt(state, tx, ty);
      if (occ) { res.reason = occ.isWall ? '这里已经有土墙了' : '该格已被占据'; return res; }
      res.wallAt = { x: tx, y: ty };
      res.center = { x: tx, y: ty };
      res.tiles.push({ x: tx, y: ty });
      res.valid = true;
    } else if (skill.target === 'tile' && (skill.special === 'tornado' || skill.special === 'flowerStorm')) {
      // 直线龙卷风 / 忍法·供花送葬：由点击格决定方向，沿直线最多走 range[1] 格；碰到敌人或障碍/到达尽头后散开，对落点周围 radius 格造成范围伤害
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择龙卷风方向'; return res; }
      const dir = Math.abs(dx) >= Math.abs(dy) ? { x: dx > 0 ? 1 : -1, y: 0 } : { x: 0, y: dy > 0 ? 1 : -1 };
      const maxSteps = rng[1];
      let stop = { x: unit.x, y: unit.y };
      const path = [];
      let stopHit = null;
      for (let st = 1; st <= maxSteps; st++) {
        const nx = unit.x + dir.x * st, ny = unit.y + dir.y * st;
        if (!Core.inBounds(state, nx, ny)) break;
        const terr = Core.terrainAt(state, nx, ny);
        if (!terr.passable) break; // 岩壁/水面等不可通行地形：在上一格散开
        const occ = Core.getUnitAt(state, nx, ny);
        if (occ && occ.team !== unit.team && !occ.isStoryNpc) {
          stop = { x: nx, y: ny }; path.push({ x: nx, y: ny }); stopHit = occ; break;
        }
        stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
      }
      const rad = skill.radius || 1;
      res.dir = dir; res.stop = stop; res.path = path; res.center = { x: stop.x, y: stop.y }; res.stopHit = stopHit;
      for (const u of state.units) {
        if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
        if (u === stopHit || Core.cheb(u, stop) <= rad) res.hits.push({ unit: u, powerMul: 1, primary: true });
      }
      for (let y = stop.y - rad; y <= stop.y + rad; y++) for (let x = stop.x - rad; x <= stop.x + rad; x++) {
        if (!Core.inBounds(state, x, y)) continue;
        if (Core.cheb({ x, y }, stop) <= rad) res.tiles.push({ x, y });
      }
      res.valid = true;
    } else if (skill.target === 'tile' && skill.special === 'heartControl') {
      // 奥义·心转身之术：灵魂沿点击方向直线飞出最多 range[1] 格，命中首个敌方「可操作角色」后获取其控制权；
      // 土墙/守鹤之盾等墙体、傀儡、影分身、木桩均不可控制（挡路即失效并给出原因）
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择灵魂飞出的方向'; return res; }
      if (Core.hasStatus(unit, 'heartControl')) { res.reason = '正在维持心转身之术'; return res; }
      const dir = Math.abs(dx) >= Math.abs(dy) ? { x: dx > 0 ? 1 : -1, y: 0 } : { x: 0, y: dy > 0 ? 1 : -1 };
      const maxSteps = rng[1];
      const path = [];
      let stop = { x: unit.x, y: unit.y }, hit = null, blocked = null, fail = '';
      for (let st = 1; st <= maxSteps; st++) {
        const nx = unit.x + dir.x * st, ny = unit.y + dir.y * st;
        if (!Core.inBounds(state, nx, ny)) { fail = '灵魂飞出了战场'; break; }
        const terr = Core.terrainAt(state, nx, ny);
        if (!terr.passable) { fail = `${terr.name}挡住了灵魂`; break; }
        const occ = Core.getUnitAt(state, nx, ny);
        if (occ && occ.alive && !occ.isStoryNpc) {
          if (occ.isWall) {
            stop = { x: nx, y: ny }; path.push({ x: nx, y: ny }); blocked = occ;
            fail = `心转身之术无法对${occ.name}这类墙体使用`; break;
          }
          if (occ.team === unit.team) continue; // 同伴与友方单位不会阻挡灵魂
          stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
          if (occ.isPuppet) { blocked = occ; fail = '心转身之术无法控制勘九郎的傀儡'; }
          else if (occ.isClone) { blocked = occ; fail = `${occ.cloneLabel || '影分身'}不是可操作角色，心转身之术对其无效`; }
          else if (occ.isDummy) { blocked = occ; fail = '木桩人偶没有心智，心转身之术无效'; }
          else hit = occ;
          break;
        }
        stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
      }
      res.dir = dir; res.stop = stop; res.path = path; res.center = { x: stop.x, y: stop.y };
      res.tiles = path.map(p => ({ x: p.x, y: p.y }));
      if (!hit) { res.stopHit = blocked; res.reason = fail || '灵魂没有命中任何敌人'; return res; }
      res.stopHit = hit;
      res.hits.push({ unit: hit, powerMul: 0, primary: true });
      res.valid = true;
    } else if (skill.target === 'tile' && skill.special === 'giantPalm') {
      // 秋道丁次「部分倍化之术·推手」：由点击方向决定主方向，覆盖前方 2 格 × 横向各 1 格（共 2×3 格）的范围伤害，并把命中敌人沿推手方向击退
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择推手的方向'; return res; }
      const dir = Core.cardinalDir(dx, dy);
      const depth = 2;
      const px = -dir.y, py = dir.x;
      const tileSet = new Set();
      for (let f = 1; f <= depth; f++) for (let l = -1; l <= 1; l++) {
        const x = unit.x + dir.x * f + px * l, y = unit.y + dir.y * f + py * l;
        if (!Core.inBounds(state, x, y)) continue;
        const k = Core.key(x, y);
        if (!tileSet.has(k)) { tileSet.add(k); res.tiles.push({ x, y }); }
      }
      res.dir = dir; res.knockDir = dir;
      res.center = { x: unit.x + dir.x, y: unit.y + dir.y };
      for (const u of state.units) {
        if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
        if (tileSet.has(Core.key(u.x, u.y))) res.hits.push({ unit: u, powerMul: 1, primary: true });
      }
      res.valid = true;
    } else if (skill.target === 'tile' && skill.special === 'chojiTank') {
      // 秋道丁次「奥义·肉弹战车」：沿点击方向直线冲撞最多 4 格，碾过路径上的所有敌人并记录命中；
      // 若接触不可击退的目标（土墙 / 守鹤之盾 / 木桩 / 巨大化霸体单位）则提前停下（stopEarly='blocked'），停在障碍前一格；
      // 队友或不可通行地形同样挡停（stopEarly='terrain' / 'ally'）
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择肉弹战车的方向'; return res; }
      const dir = Core.cardinalDir(dx, dy);
      const maxSteps = Math.min(rng[1] || 4, skill.tankRange || 4);
      const path = [];
      let stop = { x: unit.x, y: unit.y };
      let blocker = null, stopEarly = '';
      for (let st = 1; st <= maxSteps; st++) {
        const nx = unit.x + dir.x * st, ny = unit.y + dir.y * st;
        if (!Core.inBounds(state, nx, ny)) { stopEarly = 'edge'; break; }
        const terr = Core.terrainAt(state, nx, ny);
        if (!terr.passable) { stopEarly = 'terrain'; break; }
        const occ = Core.getUnitAt(state, nx, ny);
        if (occ && occ.alive) {
          if (occ.team === unit.team || occ.isStoryNpc) { stopEarly = 'ally'; break; }
          res.hits.push({ unit: occ, powerMul: 1, primary: res.hits.length === 0 });
          if (Core.isKnockbackImmune(occ)) { blocker = occ; stopEarly = 'blocked'; break; }
          // 可击退的敌人：碾过其所在格继续冲撞
          stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
          continue;
        }
        stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
      }
      res.dir = dir; res.path = path; res.stop = stop;
      res.center = { x: stop.x, y: stop.y };
      res.tiles = path.map(p => ({ x: p.x, y: p.y }));
      res.stopEarly = stopEarly; res.blocker = blocker;
      res.knockMode = 'side'; // 被撞到的敌人向冲撞方向两侧击退
      res.valid = true;
    } else if (skill.special === 'kibaTonga') {
      // 犬冢牙「忍法·通牙」：沿点击方向直线突进最多 4 格，旋转身形贯穿路径上的所有敌人（不击退、不停下），队友不挡路，到终点才停。
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择通牙的突进方向'; return res; }
      const dir = Core.cardinalDir(dx, dy);
      const maxSteps = Math.min(rng[1] || 4, skill.tankRange || 4);
      const path = [];
      let stop = { x: unit.x, y: unit.y };
      let stopEarly = '';
      for (let st = 1; st <= maxSteps; st++) {
        const nx = unit.x + dir.x * st, ny = unit.y + dir.y * st;
        if (!Core.inBounds(state, nx, ny)) { stopEarly = 'edge'; break; }
        const terr = Core.terrainAt(state, nx, ny);
        if (!terr.passable) { stopEarly = 'terrain'; break; }
        const occ = Core.getUnitAt(state, nx, ny);
        if (occ && occ.alive) {
          // 队友（含兽人分身）与剧情单位不阻挡、不受伤：一路贯穿而过
          if (occ.team === unit.team || occ.isStoryNpc) { stop = { x: nx, y: ny }; path.push({ x: nx, y: ny }); continue; }
          res.hits.push({ unit: occ, powerMul: 1, primary: res.hits.length === 0 });
          // 通牙贯穿：敌人不被击退也不挡路，继续突进
          stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
          continue;
        }
        stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
      }
      // 终点避让：牙不与存活敌人重叠。① 前方一格可站立则再往前一格；② 否则记录推位意图，由战斗层把敌人推开、牙占其原格；③ 都无法则退回路径最后空格。
      const endOcc = Core.getUnitAt(state, stop.x, stop.y);
      if (endOcc && endOcc.alive && endOcc.team !== unit.team && !endOcc.isStoryNpc && !endOcc.isWall && !endOcc.isDummy) {
        const ax = stop.x + dir.x, ay = stop.y + dir.y;
        const aheadFree = Core.inBounds(state, ax, ay) && Core.terrainAt(state, ax, ay).passable && !Core.getUnitAt(state, ax, ay);
        if (aheadFree) {
          stop = { x: ax, y: ay }; path.push({ x: ax, y: ay });
        } else {
          const pushDir = Core.tongaPushPlan(state, endOcc, dir);
          if (pushDir) res.tongaPush = { unit: endOcc, dir: pushDir };
          else if (path.length > 1) stop = path[path.length - 2];
        }
      }
      res.dir = dir; res.path = path; res.stop = stop;
      res.center = { x: stop.x, y: stop.y };
      res.tiles = path.map(p => ({ x: p.x, y: p.y }));
      res.stopEarly = stopEarly;
      res.kibaTonga = true;
      res.valid = true;
    } else if (skill.special === 'kibaForm') {
      // 犬冢牙「忍法·四脚之术」：自身获得移动力提升，持续 3 回合
      if (Core.hasStatus(unit, 'kibaForm')) { res.reason = '已处于四脚之术状态'; return res; }
      const turns = skill.formTurns || 3;
      Core.addStatus(unit, { type: 'kibaForm', turns, value: 2, source: skill.id || 'kiba_form', persistent: false });
      res.hits.push({ unit, powerMul: 0, primary: true });
      res.tiles.push({ x: unit.x, y: unit.y });
      res.center = { x: unit.x, y: unit.y };
      res.valid = true;
    } else if (skill.special === 'kibaSmoke') {
      // 犬冢牙「烟雾弹」：向指定位置投掷，落点菱形范围释放浓烟
      const dx = tx - unit.x, dy = ty - unit.y;
      if (dx === 0 && dy === 0) { res.reason = '请选择烟雾弹的落点'; return res; }
      const rad = skill.radius || 2;
      const cells = [];
      for (let y = ty - rad; y <= ty + rad; y++) for (let x = tx - rad; x <= tx + rad; x++) {
        if (!Core.inBounds(state, x, y)) continue;
        if (Math.abs(x - tx) + Math.abs(y - ty) <= rad) cells.push({ x, y });
      }
      res.smokeTiles = cells;
      res.tiles = cells.slice();
      res.center = { x: tx, y: ty };
      res.hits.push({ unit, powerMul: 0, primary: true });
      res.valid = true;
    } else if (skill.target === 'tile' && skill.fan) {
      // 扇形技能：由点击的轴线格决定主方向
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择吐蛇方向'; return res; }
      const dir = Math.abs(dx) >= Math.abs(dy) ? { x: dx > 0 ? 1 : -1, y: 0 } : { x: 0, y: dy > 0 ? 1 : -1 };
      const tiles = Core.fanArea(unit, dir, skill.fan).filter(t => Core.inBounds(state, t.x, t.y));
      const set = new Set(tiles.map(t => Core.key(t.x, t.y)));
      res.dir = dir;
      res.fanTiles = tiles;
      res.tiles = tiles.map(t => ({ x: t.x, y: t.y }));
      const hits = [];
      for (const u of state.units) {
        if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
        if (!set.has(Core.key(u.x, u.y))) continue;
        const f = Math.abs(u.x - unit.x) + Math.abs(u.y - unit.y);
        hits.push({ unit: u, powerMul: 1, primary: false, f });
      }
      hits.sort((a, b) => a.f - b.f || (a.unit.isWall ? 1 : 0) - (b.unit.isWall ? 1 : 0));
      if (hits.length) hits[0].primary = true;
      res.hits = hits;
      res.valid = true;
    } else if (skill.target === 'tile' && skill.special === 'shadowImitate') {
      // 奈良鹿丸·影子模仿术：影子从鹿丸脚下沿点击方向直线延伸最多 range[1] 格（3 格），
      // 碰到首个敌人即与其影子相连；岩壁/不可通行地形/墙体阻挡延伸，同伴不阻挡
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择影子延伸的方向'; return res; }
      if (Core.hasStatus(unit, 'shadowBind')) { res.reason = Core.isShadowCaster(unit) ? '影子已与敌人相连' : '影子已被其他忍术禁锢'; return res; }
      if (Core.hasStatus(unit, 'shadowExpand')) { res.reason = '正在维持影子扩张术'; return res; }
      if (Core.hasStatus(unit, 'shadowStitch')) { res.reason = '正在维持影缝之术'; return res; }
      const dir = Core.cardinalDir(dx, dy);
      const maxSteps = rng[1] || 3;
      const path = [];
      let stop = { x: unit.x, y: unit.y }, hit = null, blocker = null;
      for (let st = 1; st <= maxSteps; st++) {
        const nx = unit.x + dir.x * st, ny = unit.y + dir.y * st;
        if (!Core.inBounds(state, nx, ny)) break;
        const terr = Core.terrainAt(state, nx, ny);
        if (!terr.passable) { blocker = { name: terr.name || '障碍' }; break; }
        const occ = Core.getUnitAt(state, nx, ny);
        if (occ && occ.alive && occ.isWall) { blocker = occ; break; }
        if (occ && occ.alive && !occ.isStoryNpc && occ.team !== unit.team) {
          stop = { x: nx, y: ny }; path.push({ x: nx, y: ny }); hit = occ; break;
        }
        stop = { x: nx, y: ny }; path.push({ x: nx, y: ny });
      }
      res.dir = dir; res.stop = stop; res.path = path; res.center = { x: stop.x, y: stop.y };
      res.tiles = path.map(p => ({ x: p.x, y: p.y }));
      if (!hit) {
        res.stopHit = blocker || null;
        res.reason = blocker ? `${blocker.name}挡住了影子的延伸` : '影子没有延伸到敌人脚下';
        return res;
      }
      res.stopHit = hit;
      res.hits.push({ unit: hit, powerMul: 0, primary: true });
      res.valid = true;
    } else if (skill.target === 'tile' && skill.special === 'shikamaruKunai') {
      // 奈良鹿丸·起爆符苦无：朝 4 格内的指定格投掷；落点十字范围（上下左右各 1 格）内有敌人则立刻引爆，
      // 否则苦无留在该格成为陷阱（记录于 state.kunaiTraps），敌人踏入爆炸范围自动引爆
      const center = { x: tx, y: ty };
      for (const u of state.units) {
        if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
        if (Core.inKunaiBlast(center, u.x, u.y)) res.hits.push({ unit: u, powerMul: 1, primary: true });
      }
      const seen = new Set();
      for (const t of Core.kunaiBlastTiles(tx, ty)) {
        if (!Core.inBounds(state, t.x, t.y)) continue;
        const k = Core.key(t.x, t.y);
        if (seen.has(k)) continue;
        seen.add(k); res.tiles.push({ x: t.x, y: t.y });
      }
      res.center = center;
      res.blastNow = res.hits.length > 0;
      res.plantTrap = !res.blastNow;
      res.valid = true;
    } else if (skill.target === 'tile' && skill.special === 'shinoBite') {
      // 油女志乃·秘术·虫咬：由点击格决定「前方」主方向，咬击正前方连续 biteRange 格内的所有敌人
      const dx = tx - unit.x, dy = ty - unit.y;
      if (!dx && !dy) { res.reason = '请选择虫咬的方向'; return res; }
      if (dx && dy) { res.reason = '虫咬只能攻击同行或同列的前方两格'; return res; }
      const dir = Math.abs(dx) >= Math.abs(dy) ? { x: dx > 0 ? 1 : -1, y: 0 } : { x: 0, y: dy > 0 ? 1 : -1 };
      const reach = skill.biteRange || 2;
      res.dir = dir;
      res.center = { x: unit.x + dir.x, y: unit.y + dir.y };
      for (let st = 1; st <= reach; st++) {
        const nx = unit.x + dir.x * st, ny = unit.y + dir.y * st;
        if (!Core.inBounds(state, nx, ny)) break;
        const tile = { x: nx, y: ny };
        res.tiles.push(tile);
        const occ = Core.getUnitAt(state, nx, ny);
        if (occ && occ.team !== unit.team && !occ.isStoryNpc) res.hits.push({ unit: occ, powerMul: 1, primary: res.hits.length === 0 });
        if (!Core.terrainAt(state, nx, ny).passable) break;
      }
      if (!res.hits.length) { res.reason = '前方两格内没有敌人'; return res; }
      res.valid = true;
    } else if (skill.target === 'tile' && skill.special === 'shinoUlt') {
      // 油女志乃「奥义·秘术·虫龙卷」：目标格第一段高额伤害 + 目标周围 1 格（3×3）爆炸第二段；场上每团虫群处同时爆发虫龙卷并消耗虫群
      if (Core.lineBlockedByWall(state, unit, { x: tx, y: ty })) { res.reason = '被土墙阻挡，需先击破土墙'; return res; }
      const center = { x: tx, y: ty };
      res.center = center; res.radius = 1;
      for (const u of state.units) {
        if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
        if (u.x === tx && u.y === ty) res.hits.push({ unit: u, powerMul: 1, primary: true });
        if (Core.cheb(u, center) <= 1) res.ultBlast.push({ unit: u, powerMul: (skill.blastPower || 95) / 100, primary: false });
      }
      for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
        if (Core.inBounds(state, x, y)) res.tiles.push({ x, y });
      }
      for (const sw of (state.bugSwarms || [])) {
        const hits = [];
        for (const u of state.units) {
          if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
          if (Core.cheb(u, { x: sw.x, y: sw.y }) <= 1) hits.push({ unit: u, powerMul: (skill.swarmPower || 110) / 100 });
        }
        res.ultSwarms.push({ uid: sw.uid, x: sw.x, y: sw.y, hits });
      }
      res.valid = true;
    } else if (skill.target === 'tile') {
      if (Core.lineBlockedByWall(state, unit, { x: tx, y: ty })) { res.reason = '被土墙阻挡，需先击破土墙'; return res; }
      const rad = skill.radius || 1;
      // 菱形范围（diamond:true）：以落点为中心按曼哈顿距离扩散（上下左右各 rad 格，角落不含）
      // diamondMaxDy 可裁掉菱形的上下尖端（如沙暴送葬：上下各 1 格、左右各 2 格，共 11 格）
      const maxDy = skill.diamondMaxDy;
      const inAoe = skill.diamond
        ? (a, b) => Core.dist(a, b) <= rad && (maxDy == null || Math.abs(a.y - b.y) <= maxDy)
        : (a, b) => Core.cheb(a, b) <= rad;
      for (const u of state.units) {
        if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
        if (inAoe(u, { x: tx, y: ty }) && !Core.lineBlockedByWall(state, unit, u)) res.hits.push({ unit: u, powerMul: 1, primary: true });
      }
      for (let y = ty - rad; y <= ty + rad; y++) for (let x = tx - rad; x <= tx + rad; x++) {
        if (!Core.inBounds(state, x, y)) continue;
        if (inAoe({ x, y }, { x: tx, y: ty })) res.tiles.push({ x, y });
      }
      res.valid = true;
    } else if (skill.target === 'self' && skill.type === 'aoe') {
      // 以自身为中心的范围攻击（如日向宁次「回天」：周围一圈相邻 8 格）
      // 秋道丁次「倍化之术」：已在巨大化状态时不可重复施放
      if (skill.special === 'chojiGiant' && Core.isGiant(unit)) { res.reason = '已处于倍化之术的巨大化状态'; return res; }
      // 奈良鹿丸「影子扩张术」：以自身为中心菱形（上下左右各 2 格，共 13 格）扩张影子，范围内敌人被禁锢
      if (skill.special === 'shadowExpand') {
        if (Core.hasStatus(unit, 'shadowExpand')) { res.reason = '已处于影子扩张术状态'; return res; }
        if (Core.isShadowCaster(unit)) { res.reason = '正在维持影子模仿术，无法同时扩张影子'; return res; }
        if (Core.isStitchCaster(unit)) { res.reason = '正在维持影缝之术，无法同时扩张影子'; return res; }
        const rad = skill.radius || 2;
        for (const u of state.units) {
          if (!u.alive || u.team === unit.team || u.isStoryNpc || u.isWall) continue;
          if (Core.dist(u, unit) <= rad) res.hits.push({ unit: u, powerMul: 0, primary: true });
        }
        for (let y = unit.y - rad; y <= unit.y + rad; y++) for (let x = unit.x - rad; x <= unit.x + rad; x++) {
          if (!Core.inBounds(state, x, y)) continue;
          if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= rad) res.tiles.push({ x, y });
        }
        res.center = { x: unit.x, y: unit.y };
        res.valid = true;
        return res;
      }
      // 奈良鹿丸「奥义·影缝之术」：仅当与敌人影子相连时可用，以被连接目标为落点
      if (skill.special === 'shadowStitch') {
        if (Core.hasStatus(unit, 'shadowStitch')) { res.reason = '正在维持影缝之术'; return res; }
        if (Core.hasStatus(unit, 'shadowExpand')) { res.reason = '正在维持影子扩张术，无法施放影缝之术'; return res; }
        const sb = Core.shadowBindOf(state, unit);
        if (!sb) { res.reason = '需要先用影子模仿术与敌人建立影子连接'; return res; }
        res.stitchTarget = sb.target;
        res.hits.push({ unit: sb.target, powerMul: 0, primary: true });
        res.tiles.push({ x: sb.target.x, y: sb.target.y });
        res.center = { x: sb.target.x, y: sb.target.y };
        res.valid = true;
        return res;
      }
      const rad = skill.radius || 1;
      for (const u of state.units) {
        if (!u.alive || u.team === unit.team || u.isStoryNpc) continue;
        if (Core.cheb(u, unit) <= rad) res.hits.push({ unit: u, powerMul: 1, primary: true });
      }
      for (let y = unit.y - rad; y <= unit.y + rad; y++) {
        for (let x = unit.x - rad; x <= unit.x + rad; x++) {
          if (!Core.inBounds(state, x, y)) continue;
          if (Core.cheb({ x, y }, unit) <= rad) res.tiles.push({ x, y });
        }
      }
      res.center = { x: unit.x, y: unit.y };
      res.valid = true;
    } else if (skill.target === 'self' && skill.special === 'shinoBugs') {
      // 油女志乃「秘术·唤虫」：优先在带「寄坏虫」的敌人格各召唤 1 团虫群（最多 2 团），不足则从自身相邻格补足
      const max = skill.swarmMax || 2;
      const mine = Core.activeBugSwarms(state, unit);
      if (mine.length >= max) { res.reason = '场上已有两团虫群，暂时无法再召唤'; return res; }
      const carriers = Core.bugbiteTargets(state, unit);
      const chosen = [];
      for (const e of carriers) {
        if (chosen.length >= max) break;
        if (!chosen.some(c => c.x === e.x && c.y === e.y)) chosen.push({ x: e.x, y: e.y });
      }
      if (chosen.length < max) {
        const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1]];
        const cands = [];
        for (let i = 0; i < dirs.length; i++) {
          const nx = unit.x + dirs[i][0], ny = unit.y + dirs[i][1];
          if (!Core.inBounds(state, nx, ny)) continue;
          if (!Core.terrainAt(state, nx, ny).passable) continue;
          if (chosen.some(c => c.x === nx && c.y === ny)) continue;
          const exist = Core.bugSwarmAt(state, nx, ny);
          const occ = Core.getUnitAt(state, nx, ny);
          // 优先空格；其次刷新已有虫群；最后才选择有单位站立的格子（虫群不挤占格子，可同格）
          const pri = exist ? 1 : (occ ? 2 : 0);
          let dist = 99;
          for (const e of Core.enemiesOf(state, unit)) dist = Math.min(dist, Core.dist({ x: nx, y: ny }, e));
          cands.push({ x: nx, y: ny, pri, dist, order: i });
        }
        cands.sort((a, b) => a.pri - b.pri || a.dist - b.dist || a.order - b.order);
        for (const c of cands) { if (chosen.length >= max) break; chosen.push({ x: c.x, y: c.y }); }
      }
      if (!chosen.length) { res.reason = skill.summonNoTile || '周围没有可以汇聚虫群的位置'; return res; }
      const fresh = chosen.filter(t => { const ex = Core.bugSwarmAt(state, t.x, t.y); return !ex || ex.ownerUid !== unit.uid; });
      if (mine.length + fresh.length > max) { res.reason = '场上已有两团虫群，暂时无法再召唤'; return res; }
      res.swarmTiles = chosen;
      res.tiles = chosen.map(t => ({ x: t.x, y: t.y }));
      res.center = { x: unit.x, y: unit.y };
      res.swarmDirect = chosen.filter(t => carriers.some(e => e.x === t.x && e.y === t.y)).length;
      res.hits.push({ unit, powerMul: 0, primary: true });
      res.valid = true;
    } else if (skill.target === 'self' && skill.special === 'shinoBugbite') {
      // 油女志乃「秘术·虫噬」：仅在场上存在带「寄坏虫」的敌人时可发动，作用于所有带寄坏虫的敌人
      const targets = Core.bugbiteTargets(state, unit);
      if (!targets.length) { res.reason = '场上没有敌人被「寄坏虫」寄生，需先用秘术·虫咬命中敌人'; return res; }
      res.bugbiteTargets = targets;
      for (const t of targets) {
        res.hits.push({ unit: t, powerMul: 0, primary: true });
        res.tiles.push({ x: t.x, y: t.y });
      }
      res.center = { x: unit.x, y: unit.y };
      res.valid = true;
    } else if (skill.type === 'heal') {
      const t = Core.getUnitAt(state, tx, ty);
      if (!t || t.team !== unit.team || t.isStoryNpc) { res.reason = '需要选择我方单位'; return res; }
      res.hits.push({ unit: t, powerMul: 1, primary: true });
      res.heal = Core.healAmount(unit, skill);
      res.tiles.push({ x: tx, y: ty });
      res.valid = true;
    } else if (skill.type === 'buff') {
      if (skill.gate && (unit.gates || 0) >= 5) { res.reason = '八门遁甲已开至杜门，无法继续开启'; return res; }
      const t = Core.getUnitAt(state, tx, ty);
      if (!t || t.team !== unit.team || t.isStoryNpc) { res.reason = '需要选择我方单位'; return res; }
      res.hits.push({ unit: t, powerMul: 0, primary: true });
      res.tiles.push({ x: tx, y: ty });
      res.valid = true;
    } else if (skill.type === 'summon') {
      const limit = skill.summonCount || 1;
      const live = Core.activeClonesOf(state, unit).length;
      if (live >= limit) { res.reason = (skill && skill.cloneBusy) || '影分身仍在场上'; return res; }
      const need = limit - live;
      const spots = Core.findSummonTiles(state, unit, need);
      if (!spots.length) { res.reason = (skill && skill.summonNoTile) || '周围没有空位放置影分身'; return res; }
      res.spawns = spots;
      res.spawn = spots[0]; // 单分身/演出目标位：保持旧调用方式
      res.center = { x: spots[0].x, y: spots[0].y };
      res.hits.push({ unit, powerMul: 0, primary: true });
      for (const sp of spots) res.tiles.push({ x: sp.x, y: sp.y });
      res.valid = true;
    } else if (skill.target === 'self') {
      res.hits.push({ unit, powerMul: 0, primary: true });
      res.tiles.push({ x: unit.x, y: unit.y });
      res.valid = true;
    }
    return res;
  };

  /* 多段攻击：返回一次命中 h 的各段伤害倍率（无 powers 时就是单段 [powerMul]） */
  Core.hitPowers = function (h) {
    if (h && Array.isArray(h.powers) && h.powers.length) return h.powers;
    return [h && h.powerMul != null ? h.powerMul : 0];
  };

  /* ---------------- damage math ---------------- */
  Core.calcDamage = function (state, attacker, defender, skill, opts) {
    opts = opts || {};
    // 第四章·我爱罗沙球形态：除奥义·千鸟（special chidoriRush / s_ult）外，所有技能伤害固定为 1
    if (defender && defender.sandBall && !(skill && (skill.special === 'chidoriRush' || skill.id === 's_ult'))) return 1;
    const powerMul = opts.powerMul == null ? 1 : opts.powerMul;
    const atk = Core.effAtk(attacker);
    const base = atk * (skill.power / 100) * powerMul;
    const defFactor = 1 - Math.min(0.8, skill.ignoreDef || 0);
    let defDown = Math.min(0.6, Core.statusSum(defender, 'defDown'));
    // 烟雾弹：处于烟雾场中的单位防御下降（取最大减益，与状态叠加后封顶 0.6）
    const smoke = Core.smokeAt(state, defender.x, defender.y);
    if (smoke) defDown = Math.min(0.6, defDown + (smoke.defDown || 0.3));
    const effDef = Math.max(0, defender.def * (1 - defDown));
    const mit = 100 / (100 + effDef * 1.55 * defFactor);
    const terr = Core.terrainAt(state, defender.x, defender.y).def || 0;
    const defUp = Math.min(0.7, Core.statusSum(defender, 'defUp'));
    // 倍化之术：巨大化期间防御力大幅提升（减伤 def，默认 60%）
    const gst = Core.hasStatus(defender, 'giantForm');
    const giantDef = gst ? Math.min(0.8, gst.def != null ? gst.def : 0.6) : 0;
    let dmg = base * mit * (1 - terr) * (1 - defUp) * (1 - giantDef);
    const roll = opts.roll != null ? opts.roll : 0.5;
    dmg *= (0.92 + roll * 0.16);
    if (opts.crit) dmg *= 1.6;
    return Math.max(1, Math.round(dmg));
  };

  Core.previewDamage = function (state, attacker, defender, skill, powerMul) {
    const pm = powerMul == null ? 1 : powerMul;
    // 沙球形态（非千鸟）：伤害固定 1，预测面板同步显示 1（无浮动/暴击）
    if (defender && defender.sandBall && !(skill && (skill.special === 'chidoriRush' || skill.id === 's_ult'))) {
      return { dmg: 1, min: 1, max: 1, crit: 1, critChance: 0 };
    }
    const base = Core.calcDamage(state, attacker, defender, skill, { powerMul: pm, roll: 0.5, crit: false });
    const critDmg = Core.calcDamage(state, attacker, defender, skill, { powerMul: pm, roll: 0.5, crit: true });
    const critChance = Core.clamp(Core.effCrit(attacker) + (skill.critBonus || 0), 0, 100);
    return { dmg: base, min: Math.max(1, Math.floor(base * 0.92)), max: Math.ceil(base * 1.08), crit: critDmg, critChance };
  };

  Core.applyDamage = function (target, amount, state) {
    // 练习木桩：生命无限，承受伤害但生命值不会减少
    if (target.isDummy) return { dealt: amount, absorbed: 0, total: amount };
    let rem = amount, absorbed = 0, shieldBroke = false;
    const sh = Core.hasStatus(target, 'shield');
    if (sh) {
      absorbed = Math.min(sh.value, rem);
      sh.value -= absorbed; rem -= absorbed;
      if (sh.value <= 0) {
        Core.removeStatus(target, 'shield');
        shieldBroke = true;
        // 我爱罗被动：记录护盾破碎次数（常态累计 3 次进入暴走）
        if (target.passive === 'sand_guard' || target.passive === 'shukaku_guard') {
          target.shieldBreaks = (target.shieldBreaks || 0) + 1;
          target._shieldBrokenSinceTurn = true;
          if (target.passive === 'sand_guard' && !target.rage && target.shieldBreaks >= 3) {
            target.rage = true;
            target.atkMul = (target.atkMul || 1) * 1.15;
            target._rageFx = true;
          }
        }
      }
    }
    const hpBefore = target.hp;
    target.hp = Math.max(0, target.hp - rem);
    const hpLost = hpBefore - target.hp;
    // 心转身之术·同调：被控制的敌人实际掉血时，昏迷中的施术者同步扣血（略低于该伤害）
    const link = (state && hpLost > 0) ? Core.applyHeartLink(state, target, hpLost) : null;
    return { dealt: rem, absorbed, total: absorbed + rem, hpLost, link, shieldBroke, shieldBreaks: target.shieldBreaks || 0, rage: !!target._rageFx };
  };
  Core.applyHeal = function (target, amount) {
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    return target.hp - before;
  };
  // 治疗量计算：开启白眼后能看清脉络，掌仙术等技能按 byakuganHealBonus / byakuganHealRatio 略微提升
  Core.healAmount = function (unit, skill) {
    let amount = Math.round((skill.heal || 0) + Core.effAtk(unit) * (skill.healRatio || 0.4));
    if ((skill.byakuganHealBonus || skill.byakuganHealRatio) && Core.hasStatus(unit, 'byakugan')) {
      amount += Math.round((skill.byakuganHealBonus || 0) + Core.effAtk(unit) * (skill.byakuganHealRatio || 0));
    }
    return amount;
  };
  Core.killUnit = function (unit, state) {
    // 心转身之术：施术者或被控者倒下时自动解除，另一方恢复阵营/苏醒（记录 _heartBroken 供战斗层播报）
    unit._heartBroken = null;
    if (state && unit.statuses) {
      const hst = Core.hasStatus(unit, 'heartControl');
      if (hst) {
        const rel = Core.releaseHeartControl(state, hst.casterUid, { cause: 'down' });
        const other = rel.caster === unit ? rel.target : rel.caster;
        unit._heartBroken = { role: hst.role, other: other || null };
      }
    }
    // 鹿丸影子秘术：任一方倒下时自动解除影子模仿术/影缝之术/影子扩张术
    if (state && unit.statuses && unit.statuses.length) {
      const sb = Core.hasStatus(unit, 'shadowBind');
      const ss = Core.hasStatus(unit, 'shadowStitch');
      const se = Core.hasStatus(unit, 'shadowExpand');
      if (sb || ss || se) {
        unit._shadowBroken = { bind: !!sb, stitch: !!ss, expand: !!se };
        if (ss) Core.releaseShadowStitch(state, ss.casterUid, { cause: 'down' });
        if (se) Core.releaseShadowExpand(state, unit, { cause: 'down' });
        const cuids = new Set();
        for (const u of state.units) {
          const st = Core.hasStatus(u, 'shadowBind');
          if (st && (st.casterUid === unit.uid || st.targetUid === unit.uid)) cuids.add(st.casterUid);
        }
        for (const cid of cuids) Core.releaseShadowBind(state, cid, { cause: 'down' });
      }
    }
    unit.alive = false; unit.hp = 0; unit.statuses = []; unit.cooldowns = {};
    // 本体倒下时，其傀儡随之退场
    if (state) {
      for (const p of state.units) {
        if (p.alive && p.isPuppet && p.ownerUid === unit.uid) {
          p.alive = false; p.hp = 0; p.statuses = []; p.cooldowns = {}; p.retired = true;
        }
      }
    }
  };

  Core.pushUnit = function (state, target, fromX, fromY, distance) {
    // 霸体（巨大化的丁次）/ 墙体 / 木桩不可被击退
    if (!target.alive || !distance || Core.isKnockbackImmune(target)) return { moved: 0, to: { x: target.x, y: target.y } };
    let dx = target.x - fromX, dy = target.y - fromY;
    if (dx === 0 && dy === 0) return { moved: 0, to: { x: target.x, y: target.y } };
    let dir;
    if (Math.abs(dx) >= Math.abs(dy)) dir = [Math.sign(dx) || 1, 0];
    else dir = [0, Math.sign(dy) || 1];
    let moved = 0;
    for (let i = 0; i < distance; i++) {
      const nx = target.x + dir[0], ny = target.y + dir[1];
      if (!Core.inBounds(state, nx, ny)) break;
      if (!Core.terrainAt(state, nx, ny).passable) break;
      if (Core.getUnitAt(state, nx, ny)) break;
      target.x = nx; target.y = ny; moved++;
    }
    return { moved, to: { x: target.x, y: target.y } };
  };

  // 沿指定方向击退（推手：沿推手方向把命中敌人推开）
  Core.pushDir = function (state, target, dir, distance) {
    const zero = { moved: 0, to: { x: target.x, y: target.y } };
    if (!target || !target.alive || !distance || !dir || (!dir.x && !dir.y)) return zero;
    if (Core.isKnockbackImmune(target)) return zero;
    let moved = 0;
    for (let i = 0; i < distance; i++) {
      const nx = target.x + dir.x, ny = target.y + dir.y;
      if (!Core.inBounds(state, nx, ny)) break;
      if (!Core.terrainAt(state, nx, ny).passable) break;
      if (Core.getUnitAt(state, nx, ny)) break;
      target.x = nx; target.y = ny; moved++;
    }
    return { moved, to: { x: target.x, y: target.y } };
  };
  // 牙通牙终点避让：纯判断能否把挡在终点的敌人推离（返回可推方向，不修改坐标，供 resolveSkill 预判安全调用）
  Core.tongaPushPlan = function (state, target, dir) {
    if (!target || !target.alive || Core.isKnockbackImmune(target)) return null;
    const cands = [
      { x: -(dir.y || 0), y: (dir.x || 0) },
      { x: (dir.y || 0), y: -(dir.x || 0) },
      { x: -(dir.x || 0), y: -(dir.y || 0) },
    ];
    for (const d of cands) {
      const nx = target.x + d.x, ny = target.y + d.y;
      if (!Core.inBounds(state, nx, ny)) continue;
      if (!Core.terrainAt(state, nx, ny).passable) continue;
      if (Core.getUnitAt(state, nx, ny)) continue;
      return d;
    }
    return null;
  };
  // 向垂直于 dir 的两侧击退（肉弹战车：路径上的敌人被撞向冲撞方向的左侧或右侧；两侧皆被挡则不动）
  Core.pushUnitSide = function (state, target, dir, distance) {
    const zero = { moved: 0, to: { x: target.x, y: target.y }, side: 0 };
    if (!target || !target.alive || !distance || !dir || (!dir.x && !dir.y)) return zero;
    if (Core.isKnockbackImmune(target)) return zero;
    const px = -(dir.y || 0), py = (dir.x || 0);
    const a = Core.pushDir(state, target, { x: px, y: py }, distance);
    if (a.moved > 0) return { moved: a.moved, to: a.to, side: 1 };
    const b = Core.pushDir(state, target, { x: -px, y: -py }, distance);
    if (b.moved > 0) return { moved: b.moved, to: b.to, side: -1 };
    return zero;
  };

  /* ---------------- 砂缚柩 (sandCoffin) ---------------- */
  Core.startSandCoffin = function (state, caster, target, skill) {
    const turns = (skill && skill.bindTurns) || 3;
    const st = {
      type: 'sandCoffin', turns, maxTurns: turns,
      casterUid: caster ? caster.uid : null, casterName: caster ? caster.name : '',
      atk: caster ? Core.effAtk(caster) : 0,
      tickPower: (skill && skill.tickPower) || 30, crushPower: (skill && skill.crushPower) || 175,
      source: (skill && skill.id) || 'gaara_coffin', t0: null,
    };
    Core.addStatus(target, st);
    return Core.hasStatus(target, 'sandCoffin');
  };
  Core.isSandCoffin = function (unit) { return !!(unit && Core.hasStatus(unit, 'sandCoffin')); };
  // 砂缚柩回合结算：turns 3/2 时造成挤压伤害并倒计时；turns 1 时升空碾碎（高伤害）并解除
  Core.tickSandCoffin = function (state, unit) {
    const events = [];
    const st = Core.hasStatus(unit, 'sandCoffin');
    if (!st) return events;
    unit._sandSkip = true; // 本回合无法行动（含第 3 回合碾碎）
    const isCrush = (st.turns || 1) <= 1;
    const power = isCrush ? (st.crushPower || 175) : (st.tickPower || 30);
    const fakeAtk = { atk: st.atk || 0, statuses: [], atkMul: 1 };
    const fakeSkill = { power, ignoreDef: 0 };
    const dmg = Core.calcDamage(state, fakeAtk, unit, fakeSkill, { roll: 0.5, crit: false });
    const r = Core.applyDamage(unit, dmg, state);
    if (isCrush) {
      Core.removeStatus(unit, 'sandCoffin');
    } else {
      st.turns = (st.turns || 1) - 1;
    }
    const dead = unit.hp <= 0 && !unit.isDummy;
    events.push({ type: isCrush ? 'sandCoffinCrush' : 'sandCoffinTick', unit, amount: r.total, absorbed: r.absorbed, raw: dmg, died: dead, shieldBroke: r.shieldBroke, rage: r.rage });
    if (r.link) events.push({ type: 'heartLink', unit, link: r.link });
    if (unit._rageFx) events.push({ type: 'rage', unit });
    if (dead) {
      Core.killUnit(unit, state);
      events.push({ type: 'died', unit });
    }
    return events;
  };

  /* ---------------- 沙暴送葬：沙地残留 (state.sandZones) ---------------- */
  let _sandCounter = 0;
  Core.spawnSandZone = function (state, owner, skill, center) {
    const z = {
      uid: 'sand_' + (++_sandCounter), x: center.x, y: center.y, radius: (skill && skill.radius) || 1,
      diamond: !!(skill && skill.diamond),
      maxDy: (skill && skill.diamondMaxDy != null) ? skill.diamondMaxDy : null,
      turns: (skill && skill.sandZoneTurns) || 1, maxTurns: (skill && skill.sandZoneTurns) || 1,
      ownerUid: owner ? owner.uid : null, team: owner ? owner.team : null, source: (skill && skill.id) || 'gaara_ult',
    };
    if (!state.sandZones) state.sandZones = [];
    state.sandZones.push(z);
    return z;
  };
  Core.inSandShape = function (z, x, y) {
    if (!z) return false;
    if (z.diamond) {
      if (Core.dist({ x, y }, z) > (z.radius || 1)) return false;
      if (z.maxDy != null && Math.abs(y - z.y) > z.maxDy) return false;
      return true;
    }
    return Core.cheb({ x, y }, z) <= (z.radius || 1);
  };
  Core.isSandAt = function (state, x, y) {
    if (!state.sandZones || !state.sandZones.length) return null;
    for (const z of state.sandZones) {
      if (Core.inSandShape(z, x, y)) return z;
    }
    return null;
  };
  // 回合结束时沙地倒计时；归零时移除沙地并解除被该沙地掩埋单位的 sandBuried（由战斗层做渐变消失后再让他现身）
  Core.tickSandZones = function (state) {
    const events = [];
    if (!state.sandZones || !state.sandZones.length) return events;
    for (const z of state.sandZones.slice()) {
      z.turns = (z.turns || 1) - 1;
      if (z.turns <= 0) {
        const revealed = [];
        for (const u of state.units) {
          const st = Core.hasStatus(u, 'sandBuried');
          if (st && st.zoneUid === z.uid) { Core.removeStatus(u, 'sandBuried'); revealed.push(u); }
        }
        events.push({ zone: z, expired: true, revealed });
      }
    }
    state.sandZones = state.sandZones.filter(z => z.turns > 0);
    return events;
  };

  /* ---------------- 李洛克：八门遁甲 ---------------- */
  Core.GATE_ATK_INC = [0.08, 0.10, 0.12, 0.14, 0.28];
  Core.openGate = function (state, unit, skill) {
    const cur = unit.gates || 0;
    if (cur >= 5) return { ok: false, reason: '八门遁甲已开至杜门，无法继续开启' };
    const next = cur + 1;
    const floors = (typeof GATE_FLOORS !== 'undefined' && GATE_FLOORS) ? GATE_FLOORS : ['开门', '休门', '生门', '伤门', '杜门', '景门', '惊门', '死门'];
    const floor = floors[next - 1];
    const selfRaw = 4 * next;
    const atkInc = Core.GATE_ATK_INC[next - 1];
    const hpBefore = unit.hp;
    // 开门的自伤不会让小李直接倒下（至少保留 1 点生命）；杜门的每回合持续扣血才可能致死
    unit.hp = Math.max(1, unit.hp - selfRaw);
    const selfDamage = hpBefore - unit.hp;
    unit.gates = next;
    unit.gateAtk = Math.round(((unit.gateAtk || 0) + atkInc) * 1e6) / 1e6;
    let critInc = 0, drain = 0;
    if (next >= 5) {
      critInc = 25; unit.gateCrit = 25;
      drain = 8; unit.gateDrain = 8;
    }
    let ultChanged = false;
    const ui = unit.skills.indexOf('lee_ult');
    if (next >= 5 && ui >= 0) { unit.skills[ui] = 'lee_rin'; ultChanged = true; }
    const st = Core.hasStatus(unit, 'gate');
    if (st) { st.value = next; st.floor = floor; }
    else Core.addStatus(unit, { type: 'gate', value: next, floor: floor, turns: 0, source: (skill && skill.id) || 'lee_gate' });
    return { ok: true, next, floor, selfDamage, selfRaw, atkInc, atkBonus: unit.gateAtk, critInc, critBonus: unit.gateCrit, drain, ultChanged };
  };

  // 木叶旋风：把目标从小李原位置方向击退 distance 格；成功后小李占据目标原先的格子
  Core.leeWhirlwindSwap = function (state, actor, target, distance) {
    const old = { x: target.x, y: target.y };
    if (!target.alive) {
      actor.x = old.x; actor.y = old.y;
      return { moved: 0, to: { x: old.x, y: old.y }, swapped: true, dead: true, old: old };
    }
    const pk = Core.pushUnit(state, target, actor.x, actor.y, distance || 1);
    if (pk.moved > 0) {
      actor.x = old.x; actor.y = old.y;
      return { moved: pk.moved, to: pk.to, swapped: true, dead: false, old: old };
    }
    return { moved: 0, to: pk.to, swapped: false, dead: false, old: old };
  };

  /* ---------------- turn upkeep ---------------- */
  Core.startOfTurn = function (state, unit) {
    const events = [];
    if (!unit.alive) return events;
    if (unit.sandBall) return events; // 第四章·沙球形态：免疫持续伤害/状态与回合护盾（仅千鸟可破防）
    // 心转身之术·同调：被控制的敌人因灼烧/中毒/反噬等持续伤害掉血时，昏迷中的施术者同步扣血
    const linkEvent = (lost) => {
      if (!(lost > 0)) return;
      const lk = Core.applyHeartLink(state, unit, lost);
      if (lk) events.push({ type: 'heartLink', unit, link: lk });
    };
    const burn = Core.hasStatus(unit, 'burn');
    if (burn && !unit.isDummy) {
      const dmg = Math.min(unit.hp, burn.value || 0);
      unit.hp -= dmg;
      events.push({ type: 'burn', unit, amount: dmg });
      linkEvent(dmg);
      if (unit.hp <= 0) { Core.killUnit(unit, state); events.push({ type: 'died', unit }); return events; }
    }
    const poison = Core.hasStatus(unit, 'poison');
    if (poison && !unit.isDummy && unit.alive) {
      const dmg = Math.min(unit.hp, poison.value || 0);
      unit.hp -= dmg;
      events.push({ type: 'poison', unit, amount: dmg });
      linkEvent(dmg);
      if (unit.hp <= 0) { Core.killUnit(unit, state); events.push({ type: 'died', unit }); return events; }
    }
    // 咒印·怒（第四章大蛇丸事件）：每回合受到 5 点反噬
    const curse = Core.hasStatus(unit, 'curseMark');
    if (curse && !unit.isDummy && unit.alive) {
      const dmg = Math.min(unit.hp, curse.dot || 5);
      unit.hp -= dmg;
      events.push({ type: 'curseMark', unit, amount: dmg });
      linkEvent(dmg);
      if (unit.hp <= 0) { Core.killUnit(unit, state); events.push({ type: 'died', unit }); return events; }
    }
    // 死亡森林·毒沼：回合开始受到 4 点毒伤（毒免单位与木桩除外）
    const terrHere = Core.terrainAt(state, unit.x, unit.y);
    if (terrHere.code === 'M' && !unit.isDummy && !unit.poisonImmune && unit.alive) {
      const dmg = Math.min(unit.hp, terrHere.swamp || 4);
      unit.hp -= dmg;
      events.push({ type: 'swampPoison', unit, amount: dmg });
      linkEvent(dmg);
      if (unit.hp <= 0) { Core.killUnit(unit, state); events.push({ type: 'died', unit }); return events; }
    }
    // 砂缚柩：每回合挤压，第三回合升空碾碎
    if (unit.alive && Core.hasStatus(unit, 'sandCoffin')) {
      const cevs = Core.tickSandCoffin(state, unit);
      for (const ev of cevs) events.push(ev);
      if (unit.hp <= 0 && !unit.isDummy) return events;
    }
    const regen = Core.hasStatus(unit, 'regen');
    if (regen && unit.hp < unit.maxHp) {
      const healed = Core.applyHeal(unit, regen.value || 0);
      if (healed > 0) events.push({ type: 'regen', unit, amount: healed });
    }
    // 李洛克·杜门：每回合持续扣血
    if (unit.alive && (unit.gates || 0) >= 5 && unit.gateDrain > 0 && !unit.isDummy) {
      const dmg = Math.min(unit.hp, unit.gateDrain);
      unit.hp -= dmg;
      events.push({ type: 'gateDrain', unit, amount: dmg });
      linkEvent(dmg);
      if (unit.hp <= 0) { Core.killUnit(unit, state); events.push({ type: 'died', unit }); return events; }
    }
    // 我爱罗被动：砂之盾（常态）/ 守鹤之盾（尾兽化）
    if (unit.alive && (unit.passive === 'sand_guard' || unit.passive === 'shukaku_guard')) {
      const isBeast = unit.passive === 'shukaku_guard';
      if (!isBeast && unit._shieldBrokenSinceTurn) {
        unit._shieldBrokenSinceTurn = false;
        events.push({ type: 'sandShieldSkip', unit });
      } else {
        const gain = isBeast ? 30 : (unit.rage ? 24 : 18);
        const cap = isBeast ? 60 : 40;
        const cur = Core.shieldValue(unit);
        const nv = Math.min(cap, cur + gain);
        const added = nv - cur;
        if (added > 0) {
          let sst = Core.hasStatus(unit, 'shield');
          if (sst) { sst.value = nv; sst.persistent = true; sst.source = unit.passive; }
          else { sst = Core.addStatus(unit, { type: 'shield', value: nv, turns: 99, persistent: true, source: unit.passive }); sst.persistent = true; }
          events.push({ type: 'sandShield', unit, amount: added, shield: nv, cap });
        }
        if (!isBeast) unit._shieldBrokenSinceTurn = false;
      }
      const backlash = isBeast ? 5 : (unit.rage ? 4 : 0);
      if (backlash > 0 && unit.hp > 0) {
        const dmg = Math.min(unit.hp, backlash);
        unit.hp -= dmg;
        events.push({ type: 'selfDamage', unit, amount: dmg, rage: !!unit.rage });
        linkEvent(dmg);
        if (unit.hp <= 0) { Core.killUnit(unit, state); events.push({ type: 'died', unit }); return events; }
      }
    }
    // 奈良鹿丸·影子秘术维持消耗：每回合开始时扣取查克拉（影子模仿术 / 影子扩张术 / 影缝之术）
    if (unit.alive && unit.maxChakra) {
      let drain = 0; const kinds = [];
      const sb = Core.hasStatus(unit, 'shadowBind');
      if (sb && sb.role === 'caster') { drain += sb.drainPerTurn || 4; kinds.push('shadowBind'); }
      const se = Core.hasStatus(unit, 'shadowExpand');
      if (se) { drain += se.drainPerTurn || 6; kinds.push('shadowExpand'); }
      const ss = Core.hasStatus(unit, 'shadowStitch');
      if (ss && ss.role === 'caster') { drain += ss.drainPerTurn || 6; kinds.push('shadowStitch'); }
      if (drain > 0) {
        const paid = Math.min(unit.chakra, drain);
        unit.chakra -= paid;
        events.push({ type: 'shadowDrain', unit, amount: paid, full: drain, kinds });
      }
      // 查克拉不足以维持下一回合的影子模仿术 / 影子扩张术 → 立即自动解除术式
      const broke = Core.breakShadowForChakra(state, unit);
      if (broke) events.push({ type: 'shadowBreak', unit, need: broke.need, chakra: broke.chakra, releases: broke.releases });
    }
    // 查克拉回复：双方拥有查克拉条的单位都会回复少量（对战模式中电脑操控的角色同样适用）；
    // 鹿丸维持影子模仿术 / 影子扩张术期间不自动回蓝，想攒蓝需靠「待机」等途径。
    const chakraGain = Core.chakraRegen(state, unit);
    if (chakraGain > 0) {
      unit.chakra = Math.min(unit.maxChakra, unit.chakra + chakraGain);
      events.push({ type: 'chakraRegen', unit, amount: chakraGain });
    }
    // 油女志乃·虫群：同格敌人被啃咬并吸取查克拉（转给虫群主人）
    if (unit.alive && !unit.isStoryNpc) {
      const sw = Core.bugSwarmAt(state, unit.x, unit.y);
      if (sw && unit.team !== sw.team) {
        const owner = sw.ownerUid ? Core.unitByUid(state, sw.ownerUid) : null;
        const raw = Core.calcDamage(state,
          { atk: sw.atk || 25, atkMul: 1, gateAtk: 0, statuses: [], key: 'bugswarm', team: sw.team },
          unit, { power: sw.power || 38 }, { roll: 0.5, crit: false });
        let dmg = raw, drain = 0, gain = 0;
        if (!unit.isDummy) {
          dmg = Math.min(unit.hp, raw);
          unit.hp -= dmg;
          linkEvent(dmg);
        }
        if (unit.maxChakra && unit.chakra > 0) {
          drain = Math.min(unit.chakra, sw.drain || 4);
          unit.chakra -= drain;
          if (owner && owner.alive && owner.maxChakra && owner.team === sw.team) {
            gain = Math.min(drain, Math.max(0, owner.maxChakra - owner.chakra));
            owner.chakra += gain;
          }
        }
        events.push({ type: 'bugSwarm', unit, swarm: sw, amount: dmg, drain, gain, owner });
        if (unit.hp <= 0) { Core.killUnit(unit, state); events.push({ type: 'died', unit }); return events; }
      }
    }
    // 寄坏虫：寄生期间每回合开始被吸取少量查克拉
    if (unit.alive) {
      const bug = Core.hasStatus(unit, 'badBug');
      if (bug) {
        let d = 0;
        if (unit.maxChakra && unit.chakra > 0) { d = Math.min(unit.chakra, bug.drain || 4); unit.chakra -= d; }
        events.push({ type: 'badBugDrain', unit, amount: d, turns: bug.turns });
      }
    }
    return events;
  };

  Core.endUnitTurn = function (state, unit) {
    if (!unit) return;
    unit.acted = true;
    for (const st of unit.statuses) {
      if (st.skipTick) { st.skipTick = false; continue; } // 刚获得的增益本回合不递减（如三色药丸：持续之后 3 个回合）
      if (st.type === 'waterPrison') continue; // 水牢按整回合统一倒计时（Core.tickPrisons）
      if (st.type === 'sandCoffin' || st.type === 'sandBuried') continue; // 砂缚柩/沙暴掩埋由回合结算与沙地倒计时统一处理
      if (st.type === 'shield' && st.persistent) continue; // 我爱罗被动护盾不随回合衰减
      if (st.type === 'gate') continue; // 八门遁甲状态常驻
      if (st.type === 'curseMark') continue; // 咒印持续到章节结束
      if (st.type === 'heartControl') continue; // 心转身之术按整回合统一倒计时（Core.tickHeartControls）
      if (st.type === 'giantForm') continue; // 倍化之术按整回合统一倒计时（Core.tickGiants）
      if (st.type === 'shadowBind' || st.type === 'shadowExpand' || st.type === 'shadowStitch') continue; // 鹿丸影子秘术按整回合统一倒计时
      st.turns = (st.turns || 1) - 1;
    }
    unit.statuses = unit.statuses.filter(st => (st.type === 'waterPrison' || st.type === 'sandCoffin' || st.type === 'sandBuried' || st.type === 'gate' || st.type === 'curseMark' || st.type === 'heartControl' || st.type === 'giantForm' || st.type === 'shadowBind' || st.type === 'shadowExpand' || st.type === 'shadowStitch' || (st.type === 'shield' && st.persistent)) ? true : (st.turns || 0) > 0);
    unit._noMoveThisTurn = false;
    for (const k of Object.keys(unit.cooldowns)) {
      if (unit.cooldowns[k] > 0) unit.cooldowns[k]--;
      if (unit.cooldowns[k] <= 0) delete unit.cooldowns[k];
    }
  };

  Core.checkOver = function (state) {
    // 影分身不算真正的同伴：仅剩分身时同样判负；剧情演出单位（isStoryNpc）不计入双方人数
    // 心转身之术：被控者（isHeartTarget）始终计入敌方、不计入我方，避免控制最后一名敌人时提前判胜
    const allies = state.units.filter(u => u.team === 'ally' && u.alive && !u.isClone && !u.isPuppet && !u.isStoryNpc && !Core.isHeartTarget(u)).length;
    const enemies = state.units.filter(u => u.alive && !u.isPuppet && !u.isStoryNpc && (u.team === 'enemy' || Core.isHeartTarget(u))).length;
    if (enemies === 0) return 'win';
    if (allies === 0) return 'lose';
    return null;
  };

  /* ---------------- puppet helpers (乌鸦/黑蚁) ---------------- */
  Core.puppetsOf = function (state, owner) {
    return state.units.filter(p => p.alive && p.isPuppet && p.ownerUid === owner.uid);
  };
  Core.findFreeTileNear = function (state, unit) {
    const ok = (x, y) => Core.inBounds(state, x, y) && Core.terrainAt(state, x, y).passable && !Core.getUnitAt(state, x, y);
    for (let r = 1; r <= 4; r++) {
      const cands = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = unit.x + dx, y = unit.y + dy;
        if (ok(x, y)) cands.push({ x, y, d: Math.abs(dx) + Math.abs(dy) });
      }
      cands.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
      if (cands.length) return { x: cands[0].x, y: cands[0].y };
    }
    return null;
  };
  Core.spawnPuppet = function (state, owner, puppetKey) {
    const def = UNIT_DEFS[puppetKey];
    if (!def) return null;
    if (state.units.some(p => p.alive && p.isPuppet && p.ownerUid === owner.uid && p.key === puppetKey)) {
      return state.units.find(p => p.alive && p.isPuppet && p.ownerUid === owner.uid && p.key === puppetKey);
    }
    const tile = Core.findFreeTileNear(state, owner);
    if (!tile) return null;
    const u = Core.makeUnit(def, owner.team, tile.x, tile.y, {}, '');
    u.ownerUid = owner.uid; u.ownerKey = owner.key; u.acted = false; u.isPuppet = true;
    u.facing = owner.facing || (owner.team === 'ally' ? 1 : -1);
    state.units.push(u);
    return u;
  };
  Core.retirePuppet = function (state, puppet) {
    if (!puppet || !puppet.alive) return false;
    puppet.alive = false; puppet.hp = 0; puppet.statuses = []; puppet.cooldowns = {}; puppet.retired = true;
    return true;
  };

  /* ---------------- 黑蚁禁锢 (puppetBind) ---------------- */
  Core.startBind = function (state, caster, target, turns, skill) {
    const n = turns || 3;
    const st = { type: 'puppetBind', turns: n, maxTurns: n, source: (skill && skill.id) || 'kankuro_kuroari',
      casterUid: caster ? caster.uid : null, casterName: caster ? caster.name : '', animT0: null };
    Core.addStatus(target, st);
    return Core.hasStatus(target, 'puppetBind');
  };
  Core.isBound = function (unit) { return !!(unit && Core.hasStatus(unit, 'puppetBind')); };

  /* ---------------- 风遁·疾风（手鞠二技能）：击退周围敌人 + 给周围队友（含自己）敏捷 ---------------- */
  Core.applyFanGust = function (state, actor, skill) {
    const rad = skill.radius || 1;
    const knocked = [], buffed = [];
    for (const u of state.units) {
      if (!u.alive || u.isStoryNpc) continue;
      if (u.team === actor.team) {
        if (Core.cheb(u, actor) <= rad) {
          for (const b of (skill.buffs || [])) Core.addStatus(u, Object.assign({ source: skill.id || 'temari_gust' }, b));
          buffed.push(u);
        }
      } else {
        if (u.isWall) continue;
        if (Core.cheb(u, actor) > rad) continue;
        const pk = Core.pushUnit(state, u, actor.x, actor.y, skill.knockback || 1);
        if (pk.moved > 0) knocked.push({ unit: u, moved: pk.moved });
      }
    }
    return { knocked, buffed };
  };

  /* ---------------- 巨型龙卷风残留场 (state.fields) ---------------- */
  let _fieldCounter = 0;
  Core.spawnTornadoField = function (state, owner, skill, center) {
    const f = {
      uid: 'field_' + (++_fieldCounter), type: 'tornado', kind: 'tornado',
      x: center.x, y: center.y, radius: skill.radius || 1,
      turns: skill.fieldTurns || 3, maxTurns: skill.fieldTurns || 3,
      power: skill.fieldPower || 40, atk: Core.effAtk(owner),
      ownerUid: owner.uid, team: owner.team, source: skill.id || 'temari_ult',
    };
    if (!state.fields) state.fields = [];
    state.fields.push(f);
    return f;
  };
  // 回合结束时结算残留风场：对范围内敌人造成伤害并倒计时；返回事件
  Core.tickFields = function (state) {
    const events = [];
    if (!state.fields || !state.fields.length) return events;
    for (const f of state.fields.slice()) {
      const hits = [];
      if (f.turns > 0) {
        const rad = f.radius || 1;
        for (const u of state.units) {
          if (!u.alive || u.team === f.team || u.isStoryNpc) continue;
          if (Core.cheb(u, f) > rad) continue;
          const fakeAtk = { atk: f.atk, statuses: [] };
          const fakeSkill = { power: f.power, ignoreDef: 0 };
          let dmg = 0, absorbed = 0, total = 0, died = false, link = null;
          if (u.isDummy) {
            dmg = Core.calcDamage(state, fakeAtk, u, fakeSkill, { roll: 0.5, crit: false });
            total = dmg;
          } else {
            dmg = Core.calcDamage(state, fakeAtk, u, fakeSkill, { roll: 0.5, crit: false });
            const r = Core.applyDamage(u, dmg, state);
            absorbed = r.absorbed; total = r.total; link = r.link || null;
            if (u.hp <= 0) {
              const pst = Core.hasStatus(u, 'waterPrison');
              Core.killUnit(u, state);
              if (pst) Core.releasePrison(state, pst.casterUid);
              died = true;
            }
          }
          hits.push({ unit: u, dmg, absorbed, total, died, link });
        }
        f.turns--;
      }
      const expired = f.turns <= 0;
      events.push({ field: f, hits, expired });
    }
    state.fields = state.fields.filter(f => f.turns > 0);
    return events;
  };

  /* ---------------- clone helpers ---------------- */
  Core.activeClonesOf = function (state, unit) {
    return (state && unit) ? state.units.filter(u => u.alive && u.isClone && u.ownerUid === unit.uid) : [];
  };
  Core.activeCloneOf = function (state, unit) {
    return Core.activeClonesOf(state, unit)[0] || null;
  };
  // 按「离最近敌人由近到远」排序相邻空格；同分保持原方向顺序（下、右、左、上）
  Core.findSummonTiles = function (state, unit, count) {
    const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1]];
    const enemies = state.units.filter(u => u.alive && u.team !== unit.team && !u.isWall && !u.isStoryNpc);
    const cands = [];
    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      const nx = unit.x + d[0], ny = unit.y + d[1];
      if (!Core.inBounds(state, nx, ny)) continue;
      if (!Core.terrainAt(state, nx, ny).passable) continue;
      if (Core.getUnitAt(state, nx, ny)) continue;
      let dist = 999;
      for (const e of enemies) dist = Math.min(dist, Core.dist({ x: nx, y: ny }, e));
      cands.push({ x: nx, y: ny, dist, order: i });
    }
    cands.sort((a, b) => a.dist - b.dist || a.order - b.order);
    return cands.slice(0, Math.max(1, count || 1)).map(p => ({ x: p.x, y: p.y }));
  };
  Core.findSummonTile = function (state, unit) {
    return Core.findSummonTiles(state, unit, 1)[0] || null;
  };
  // 一次召唤多个分身（多重影分身）；已有分身时只补足到 skill.summonCount 的上限。
  // 传入 tiles 时直接用 resolveSkill 预订的落点，避免第二个分身踩到第一个的格子。
  Core.spawnClones = function (state, actor, skill, tiles) {
    const defKey = (skill && skill.cloneDef) || actor.cloneDef || 'clone';
    const def = UNIT_DEFS[defKey] || UNIT_DEFS.clone;
    if (!def) return [];
    const limit = (skill && skill.summonCount) || 1;
    const need = limit - Core.activeClonesOf(state, actor).length;
    if (need <= 0) return [];
    const spots = (tiles && tiles.length ? tiles : Core.findSummonTiles(state, actor, need)).slice(0, need);
    const created = [];
    for (const tile of spots) {
      if (Core.getUnitAt(state, tile.x, tile.y)) continue;
      const c = Core.makeUnit(def, actor.team, tile.x, tile.y, {}, '');
      c.ownerUid = actor.uid;
      c.ownerKey = actor.key;
      c.acted = false; // 召唤当回合即可行动一次（不再默认本回合已行动）
      c.facing = actor.facing || 1;
      c.isClone = true;
      c.cloneLabel = def.cloneLabel || '影分身';
      c.isWaterClone = !!def.isWaterClone;
      state.units.push(c);
      created.push(c);
    }
    return created;
  };
  // 单数接口：无论技能上限是多少，每次只补 1 个（旧的调用方与测试沿用此语义）
  Core.spawnClone = function (state, actor, skill, tiles) {
    const one = skill ? Object.assign({}, skill, { summonCount: 1 }) : skill;
    return Core.spawnClones(state, actor, one, tiles)[0] || null;
  };

  /* ---------------- 鸣人 & 影分身协同普攻 ----------------
   * 敌人同时处于鸣人与鸣人影分身的普攻范围时，任一方发动普攻，另一方立即追击。
   * 追击不消耗行动、不触发反击、不会再次递归触发追击；威力为普攻的 60%。
   */
  Core.NARUTO_PURSUIT_POWER = 0.6;
  Core.isNarutoHeroUnit = function (u) {
    return !!(u && u.alive && u.key === 'naruto' && !u.isClone && !u.isStoryNpc && !u.isDummy && !u.isPuppet);
  };
  Core.isNarutoCloneUnit = function (u) {
    return !!(u && u.alive && u.isClone && !u.isWaterClone && (u.key === 'clone' || u.ownerKey === 'naruto') && !u.isStoryNpc && !u.isDummy);
  };
  Core.narutoPursuitPartner = function (state, actor, target) {
    if (!state || !actor || !target || !target.alive) return null;
    let partner = null;
    if (Core.isNarutoHeroUnit(actor)) {
      partner = state.units.find(u => Core.isNarutoCloneUnit(u) && u.ownerUid === actor.uid);
    } else if (Core.isNarutoCloneUnit(actor)) {
      partner = state.units.find(u => Core.isNarutoHeroUnit(u) && u.uid === actor.ownerUid);
      if (!partner) partner = state.units.find(u => Core.isNarutoHeroUnit(u) && u.team === actor.team);
      // 多重影分身：本体不在场（或无法行动）时，另一个影分身也可协同追击
      if (!partner) partner = state.units.find(u => Core.isNarutoCloneUnit(u) && u !== actor && u.ownerUid === actor.ownerUid);
    } else return null;
    if (!partner || partner === actor || !partner.alive) return null;
    if (Core.hasStatus(partner, 'stun') || Core.hasStatus(partner, 'waterPrison')) return null;
    if (Core.isShadowBound(partner) || Core.isStitchTarget(partner) || Core.shadowExpandHolding(state, partner)) return null;
    return partner;
  };
  Core.buildNarutoPursuit = function (state, actor, target) {
    const partner = Core.narutoPursuitPartner(state, actor, target);
    if (!partner) return null;
    const basic = SKILLS[partner.basic] || SKILLS.n_basic;
    const check = Core.resolveSkill(state, partner, basic, target.x, target.y);
    if (!check.valid || !check.hits.length || check.hits[0].unit !== target) return null;
    return {
      partner, basic,
      res: {
        valid: true, pursuit: true,
        hits: [{ unit: target, powerMul: Core.NARUTO_PURSUIT_POWER, primary: true }],
        tiles: [{ x: target.x, y: target.y }],
        center: { x: target.x, y: target.y },
      },
    };
  };

  /* ---------------- 犬冢牙 & 赤丸：兽人分身 / 协同 / 通牙 / 烟雾弹 ---------------- */
  Core.isKibaUnit = function (u) {
    return !!(u && u.alive && u.key === 'kiba' && !u.isClone && !u.isStoryNpc && !u.isDummy);
  };
  Core.isKibaCloneUnit = function (u) {
    return !!(u && u.alive && (u.isKibaClone || (u.isClone && u.key === 'kiba_clone')) && !u.isStoryNpc && !u.isDummy);
  };
  // 牙与其兽人分身互为协同伙伴（双方均需存活、未被控制）
  Core.kibaPartner = function (state, actor) {
    if (!state || !actor) return null;
    let partner = null;
    if (Core.isKibaUnit(actor)) {
      partner = state.units.find(u => Core.isKibaCloneUnit(u) && u.ownerUid === actor.uid);
      if (!partner) partner = state.units.find(u => Core.isKibaCloneUnit(u) && u.team === actor.team);
    } else if (Core.isKibaCloneUnit(actor)) {
      partner = state.units.find(u => Core.isKibaUnit(u) && u.uid === actor.ownerUid);
      if (!partner) partner = state.units.find(u => Core.isKibaUnit(u) && u.team === actor.team);
    }
    if (!partner || partner === actor || !partner.alive) return null;
    if (Core.hasStatus(partner, 'stun') || Core.hasStatus(partner, 'waterPrison')) return null;
    if (Core.isShadowBound(partner) || Core.isStitchTarget(partner) || Core.shadowExpandHolding(state, partner)) return null;
    if (Core.isHeartTarget(partner)) return null;
    return partner;
  };
  // 登场召唤兽人分身（赤丸变身）。性能与牙完全一致，仅挂载 ownerUid / 分身标记。
  Core.spawnKibaClone = function (state, actor) {
    if (!actor || !Core.isKibaUnit(actor)) return null;
    if (Core.kibaPartner(state, actor)) return null;
    const defKey = actor.cloneDef || 'kiba_clone';
    const def = UNIT_DEFS[defKey] || UNIT_DEFS.kiba_clone;
    const tile = Core.findSummonTile(state, actor);
    if (!tile || !def) return null;
    const c = Core.makeUnit(def, actor.team, tile.x, tile.y, {}, '');
    c.ownerUid = actor.uid;
    c.ownerKey = actor.key;
    c.facing = actor.facing || 1;
    c.acted = false;
    c.isClone = true;
    c.isKibaClone = true;
    c.cloneLabel = def.cloneLabel || '兽人分身';
    state.units.push(c);
    return c;
  };
  // 普攻协同追击：敌人同时处于牙与分身普攻范围时，另一方立即追击（复用鸣人追击的 60% 威力）
  Core.KIBA_PURSUIT_POWER = 0.6;
  Core.kibaPursuit = function (state, actor, target) {
    if (!Core.isKibaUnit(actor) && !Core.isKibaCloneUnit(actor)) return null;
    const partner = Core.kibaPartner(state, actor);
    if (!partner || !target || !target.alive) return null;
    const basic = SKILLS[partner.basic] || SKILLS.kiba_basic;
    const check = Core.resolveSkill(state, partner, basic, target.x, target.y);
    if (!check.valid || !check.hits.length || check.hits[0].unit !== target) return null;
    return {
      partner, basic,
      res: {
        valid: true, pursuit: true,
        hits: [{ unit: target, powerMul: Core.KIBA_PURSUIT_POWER, primary: true }],
        tiles: [{ x: target.x, y: target.y }],
        center: { x: target.x, y: target.y },
      },
    };
  };
  // 牙通牙判定：目标是否同时处于牙与分身的通牙（方向突进）范围
  Core.kibaTongaDuo = function (state, actor, target) {
    if (!target || !target.alive) return null;
    const partner = Core.kibaPartner(state, actor);
    if (!partner) return null;
    const rng = (SKILLS.kiba_tonga && SKILLS.kiba_tonga.range) || [1, 4];
    const inRange = (u) => {
      const dx = Math.abs(target.x - u.x), dy = Math.abs(target.y - u.y);
      if (dx !== 0 && dy !== 0) return false; // 通牙为直线突进
      const d = dx + dy;
      return d >= rng[0] && d <= rng[1] && !Core.lineBlockedByWall(state, u, target);
    };
    if (!inRange(actor) || !inRange(partner)) return null;
    return partner;
  };

  /* ---------------- 油女志乃：寄坏虫 / 虫群（state.bugSwarms） ---------------- */
  // 身上带「寄坏虫」的敌方单位（三技能「虫噬」与二技能「唤虫」的判定目标）
  Core.bugbiteTargets = function (state, unit) {
    if (!state || !unit) return [];
    return state.units.filter(u => u.alive && u.team !== unit.team && !u.isStoryNpc && !u.isWall && Core.hasStatus(u, 'badBug'));
  };
  // 指定施术者名下的虫群
  Core.activeBugSwarms = function (state, unit) {
    if (!state || !unit || !state.bugSwarms) return [];
    return state.bugSwarms.filter(s => s.ownerUid === unit.uid);
  };
  Core.bugSwarmAt = function (state, x, y) {
    if (!state || !state.bugSwarms) return null;
    return state.bugSwarms.find(s => s.x === x && s.y === y) || null;
  };
  let _bugSwarmCounter = 0;
  // 在指定格汇聚一团虫群（不占格：允许与任何单位同格；该格已有虫群时刷新持续回合与归属）
  Core.spawnBugSwarm = function (state, owner, skill, tile) {
    if (!state || !owner || !tile) return null;
    if (!state.bugSwarms) state.bugSwarms = [];
    const turns = (skill && skill.swarmTurns) || 4;
    const power = (skill && skill.swarmPower) || 38;
    const drain = (skill && skill.swarmDrain) || 4;
    const atk = Core.effAtk(owner);
    const src = (skill && skill.id) || 'shino_bugs';
    const exist = state.bugSwarms.find(s => s.x === tile.x && s.y === tile.y);
    if (exist) {
      exist.ownerUid = owner.uid; exist.team = owner.team; exist.turns = turns; exist.maxTurns = turns;
      exist.atk = atk; exist.power = power; exist.drain = drain; exist.source = src;
      return exist;
    }
    const sw = {
      uid: 'bugswarm_' + (++_bugSwarmCounter), type: 'bugSwarm', x: tile.x, y: tile.y,
      turns, maxTurns: turns, ownerUid: owner.uid, team: owner.team, atk, power, drain, source: src, appearT0: 0,
    };
    state.bugSwarms.push(sw);
    return sw;
  };
  // 回合结束结算：持续时间 -1，到期移除；剩余虫群向最近敌人自由飘移 1 格（无视单位占位，可同格；避开其它虫群）
  Core.tickBugSwarms = function (state) {
    const out = { expired: [], moved: [] };
    if (!state || !state.bugSwarms || !state.bugSwarms.length) return out;
    for (const sw of state.bugSwarms) sw.turns = (sw.turns || 0) - 1;
    out.expired = state.bugSwarms.filter(sw => sw.turns <= 0);
    if (out.expired.length) {
      const ids = new Set(out.expired.map(sw => sw.uid));
      state.bugSwarms = state.bugSwarms.filter(sw => !ids.has(sw.uid));
    }
    for (const sw of state.bugSwarms) {
      const foes = state.units.filter(u => u.alive && u.team !== sw.team && !u.isStoryNpc && !u.isWall);
      if (!foes.length) continue;
      let target = null, best = 999;
      for (const e of foes) { const d = Core.dist(sw, e); if (d < best) { best = d; target = e; } }
      if (!target || best === 0) continue;
      let step = null, bestD = best;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const nx = sw.x + dx, ny = sw.y + dy;
        if (!Core.inBounds(state, nx, ny)) continue;
        if (!Core.terrainAt(state, nx, ny).passable) continue;
        if (state.bugSwarms.some(o => o !== sw && o.x === nx && o.y === ny)) continue;
        const d = Math.abs(nx - target.x) + Math.abs(ny - target.y);
        if (d < bestD) { bestD = d; step = { x: nx, y: ny }; }
      }
      if (step) {
        const from = { x: sw.x, y: sw.y };
        sw.x = step.x; sw.y = step.y;
        out.moved.push({ swarm: sw, from, to: { x: sw.x, y: sw.y } });
      }
    }
    return out;
  };
  // 虫分身被击散：对周围 1 格内所有敌人造成 55% 伤害（由战斗层在 onUnitDeath 调用）
  Core.shinoCloneScatter = function (state, clone) {
    const sk = (typeof SKILLS !== 'undefined' && SKILLS.shino_clone) || {};
    const power = sk.scatterPower || 55;
    const rad = sk.scatterRadius || 1;
    const hits = [];
    for (const e of state.units) {
      if (!e.alive || e.team === clone.team || e.isStoryNpc || e.isWall) continue;
      if (Core.cheb(e, clone) > rad) continue;
      const raw = Core.calcDamage(state, clone, e, { power }, { roll: Math.random(), crit: false });
      const r = Core.applyDamage(e, raw, state);
      const died = e.hp <= 0;
      hits.push({ unit: e, dmg: r.total, died });
      if (died) Core.killUnit(e, state);
    }
    return { hits, power, radius: rad };
  };

  /* ---------------- 烟雾弹场（state.smokeZones）：范围内敌人防御下降，风遁可吹散 ---------------- */
  let _smokeCounter = 0;
  Core.smokeAt = function (state, x, y) {
    if (!state.smokeZones) return null;
    return state.smokeZones.find(z => Math.abs(z.x - x) + Math.abs(z.y - y) <= z.radius) || null;
  };
  Core.inSmoke = function (state, unit) {
    return !!(unit && Core.smokeAt(state, unit.x, unit.y));
  };
  Core.spawnSmokeZone = function (state, owner, skill, center) {
    const z = {
      uid: 'smoke_' + (++_smokeCounter), type: 'smoke',
      x: center.x, y: center.y, radius: skill.radius || 2,
      turns: skill.smokeTurns || 3, maxTurns: skill.smokeTurns || 3,
      defDown: skill.smokeDefDown || 0.3,
      ownerUid: owner.uid, team: owner.team, source: skill.id || 'kiba_smoke',
    };
    if (!state.smokeZones) state.smokeZones = [];
    state.smokeZones.push(z);
    return z;
  };
  // 风遁吹散：清除与 origin 距离 radius 内的烟雾场，返回被吹散的场
  Core.blowSmoke = function (state, origin, radius) {
    if (!state.smokeZones || !state.smokeZones.length) return [];
    const rad = radius == null ? 2 : radius;
    const cleared = state.smokeZones.filter(z => Core.dist(z, origin) <= rad);
    if (cleared.length) {
      const ids = new Set(cleared.map(z => z.uid));
      state.smokeZones = state.smokeZones.filter(z => !ids.has(z.uid));
    }
    return cleared;
  };
  // 回合结束倒计时（在 battle 回合结算调用）
  Core.tickSmokeZones = function (state) {
    if (!state.smokeZones || !state.smokeZones.length) return [];
    const expired = [];
    for (const z of state.smokeZones) {
      z.turns--;
      if (z.turns <= 0) expired.push(z);
    }
    if (expired.length) {
      const ids = new Set(expired.map(z => z.uid));
      state.smokeZones = state.smokeZones.filter(z => !ids.has(z.uid));
    }
    return expired;
  };

  /* ---------------- wall helpers (土流壁) ---------------- */
  Core.spawnWall = function (state, actor, x, y, skill) {
    const sk = skill || {};
    const hp = sk.wallHp || 45, def = sk.wallDef || 10;
    const w = {
      uid: 'wall_' + (++_uidCounter),
      key: 'earth_wall', team: 'wall', name: sk.wallName || '土墙', title: '土流壁 · 可破坏障碍',
      x, y, homeX: x, homeY: y,
      maxHp: hp, hp: hp, maxChakra: 0, chakra: 0,
      atk: 0, def: def, move: 0, crit: 0, regen: 0,
      basic: null, skills: [],
      statuses: [], cooldowns: {}, acted: true, alive: true, isBoss: false, facing: 1,
      sprite: { idle: sk.wallSprite || 'fx_wall' }, scale: 1, portrait: 'earth_wall',
      aiRole: 'wall', isClone: false, ownerUid: null, isWall: true,
      ownerTeam: actor ? actor.team : null, sourceId: sk.id || null,
      breakFx: sk.wallBreakFx ? Object.assign({}, sk.wallBreakFx) : null,
    };
    state.units.push(w);
    return w;
  };

  /* ---------------- water prison helpers (水牢术) ---------------- */
  Core.hasPrison = function (unit) { return unit ? Core.hasStatus(unit, 'waterPrison') : null; };
  // 施术者移动到敌人“正前方”一格：优先沿目标朝向的那一格，被占用/不可通行时取离施术者最近的相邻空格
  Core.findPrisonStage = function (state, caster, target) {
    const ok = (x, y) => {
      if (!Core.inBounds(state, x, y)) return false;
      if (!Core.terrainAt(state, x, y).passable) return false;
      const occ = Core.getUnitAt(state, x, y);
      return !occ || occ === caster;
    };
    const fx = target.x + (target.facing || -1), fy = target.y;
    if (ok(fx, fy)) return { x: fx, y: fy };
    let best = null;
    for (const d of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = target.x + d[0], ny = target.y + d[1];
      if (!ok(nx, ny)) continue;
      const dist = Math.abs(nx - caster.x) + Math.abs(ny - caster.y);
      if (!best || dist < best.dist) best = { x: nx, y: ny, dist };
    }
    return best ? { x: best.x, y: best.y } : { x: caster.x, y: caster.y };
  };
  Core.startPrison = function (state, caster, target, turns, skill) {
    const n = turns || 3;
    const base = {
      type: 'waterPrison', turns: n, maxTurns: n, casterUid: caster.uid, targetUid: target.uid,
      source: (skill && skill.id) || 'zabuza_prison', holdStrip: (skill && skill.holdStrip) || 'zabuza_prison',
      casterName: caster.name, targetName: target.name,
      story: !!(skill && skill.story),   // 剧情演出水牢：永不计时（Core.tickPrisons 跳过）
    };
    Core.addStatus(caster, Object.assign({ role: 'caster' }, base));
    Core.addStatus(target, Object.assign({ role: 'target' }, base));
    return base;
  };
  // 解除某个施术者维持的水牢（双方状态一起清除）；返回 { caster, target, changed }
  Core.releasePrison = function (state, casterUid) {
    const caster = state.units.find(u => u.uid === casterUid) || null;
    let target = null;
    if (caster) {
      const st = Core.hasStatus(caster, 'waterPrison');
      if (st) target = state.units.find(u => u.uid === st.targetUid) || null;
    }
    // 若施术者已倒下（状态被清空），从目标身上的状态反查目标
    if (!target) {
      const t = state.units.find(u => { const s = Core.hasStatus(u, 'waterPrison'); return s && s.casterUid === casterUid && s.role === 'target'; });
      if (t) target = t;
    }
    let changed = false;
    for (const u of state.units) {
      const st = Core.hasStatus(u, 'waterPrison');
      if (st && st.casterUid === casterUid) { Core.removeStatus(u, 'waterPrison'); changed = true; }
    }
    return { caster, target, changed };
  };
  // 整回合结束时统一倒计时；倒计时归零的水牢被移除并返回 [{ caster, target }]
  Core.tickPrisons = function (state) {
    const casters = state.units.filter(u => { const st = Core.hasStatus(u, 'waterPrison'); return st && st.role === 'caster' && !st.story; });
    const expired = [];
    for (const c of casters) {
      const st = Core.hasStatus(c, 'waterPrison');
      const t = state.units.find(u => u.uid === st.targetUid) || null;
      st.turns = (st.turns || 1) - 1;
      const tst = t ? Core.hasStatus(t, 'waterPrison') : null;
      if (st.turns <= 0) {
        Core.removeStatus(c, 'waterPrison');
        if (t) Core.removeStatus(t, 'waterPrison');
        expired.push({ caster: c, target: t });
      } else if (tst) tst.turns = st.turns;
    }
    return expired;
  };

  /* ---------------- AI ---------------- */
  function shieldOf(u) { return Core.shieldValue(u); }

  function scoreHit(state, unit, skill, target, powerMul) {
    if (target.isWall) {
      // 土墙只是低优先级目标：没有更好的攻击对象或土墙挡路时才会去拆
      const pv = Core.previewDamage(state, unit, target, skill, powerMul);
      const sc = Math.min(target.hp, pv.dmg) * 0.35 + 2;
      return pv.dmg >= target.hp ? sc + 4 : sc;
    }
    if (target.isClone && !target.isKibaClone) return 46; // 一击就能打掉的影分身/水分身：AI 顺手清理；兽人分身有正常血量，按下方常规评分
    if (Core.hasStatus(target, 'evade')) return 6; // forces an evade at least
    const pv = Core.previewDamage(state, unit, target, skill, powerMul);
    const expected = pv.dmg * (1 + pv.critChance / 100 * 0.6);
    const hpPool = target.hp + shieldOf(target);
    const effective = Math.min(hpPool + 8, expected);
    let w = 1;
    if (target.key === 'sakura') w += 0.18;
    if (target.hp / target.maxHp < 0.4) w += 0.15;
    if (target.key === 'naruto') w -= 0.05;
    let score = effective * w;
    if (expected >= hpPool) score += 42; // finishing blow bonus
    return score;
  }

  Core.aiPlan = function (state, unit) {
    if (unit && unit.sandBall) return null; // 沙球形态由第四章脚本单独处理（原地沙棘反击）
    // 鹿丸影子秘术：被影子连接/影子扩张禁锢/影缝禁锢者无法自主行动；正在维持扩张或影缝的施术者本回合也不行动
    if (Core.isShadowBound(unit) || Core.isStitchTarget(unit) || Core.shadowExpandHolding(state, unit)) return null;
    if (Core.isStitchCaster(unit) || Core.hasStatus(unit, 'shadowExpand')) return null;
    const range = Core.computeMoveRange(state, unit);
    const enemies = Core.enemiesOf(state, unit);
    const walls = Core.wallsOf(state);
    if (!enemies.length && !walls.length) return null;
    const saved = { x: unit.x, y: unit.y };
    let best = null;
    const consider = (score, tile, sid, target) => {
      if (!best || score > best.score) best = { score, tile: { x: tile.x, y: tile.y }, sid, target };
    };

    for (const tile of range.tiles.values()) {
      unit.x = tile.x; unit.y = tile.y;
      const terr = Core.terrainAt(state, tile.x, tile.y);
      const posBonus = (terr.def || 0) * 30;
      for (const sid of unit.skills) {
        const sk = SKILLS[sid];
        if (!sk || !Core.skillReady(unit, sid)) continue;
        if (Core.isSkillSealed(unit, sk)) continue; // 技能封印：AI 只能使用普通攻击
        if (unit.maxChakra && unit.chakra < (sk.cost || 0)) continue;
        if (sk.target === 'self') {
          if (sk.type === 'aoe') {
            if (sk.special === 'fanGust') {
              // 手鞠·疾风：附近有敌人则击退，并为周围队友（含自己）加敏捷
              let nearE = 0, nearA = 0;
              for (const e of enemies) if (!e.isWall && Core.cheb(e, tile) <= (sk.radius || 1)) nearE++;
              for (const a of state.units) if (a.alive && a.team === unit.team && !a.isStoryNpc && Core.cheb(a, tile) <= (sk.radius || 1)) nearA++;
              if (nearE > 0 || nearA >= 1) consider(12 + nearE * 14 + nearA * 3 + posBonus, tile, sid, { x: tile.x, y: tile.y });
              continue;
            }
            if (sk.special === 'chojiGiant') {
              // 秋道丁次·倍化之术：仅未巨大化时、且周围一圈有敌人时施放（膨胀击退 + 进入巨大化）
              if (Core.isGiant(unit)) continue;
              const rGi = Core.resolveSkill(state, unit, sk, tile.x, tile.y);
              if (rGi.valid) {
                let nGi = 0, scGi = 0;
                for (const h of rGi.hits) if (h.unit.team !== unit.team && !h.unit.isWall) { nGi++; scGi += scoreHit(state, unit, sk, h.unit, h.powerMul) + 8; }
                if (nGi > 0) consider(24 + scGi + (unit.hp / unit.maxHp < 0.55 ? 10 : 0) + posBonus, tile, sid, { x: tile.x, y: tile.y });
              }
              continue;
            }
            // 奈良鹿丸·影子扩张术：未处于连接/维持状态且菱形范围内有敌人时施放（禁锢范围内全部敌人 3 回合）
            if (sk.special === 'shadowExpand') {
              if (Core.hasStatus(unit, 'shadowExpand') || Core.isShadowCaster(unit) || Core.isStitchCaster(unit)) continue;
              const rEx = Core.resolveSkill(state, unit, sk, tile.x, tile.y);
              if (rEx.valid && rEx.hits.length) {
                let scEx = 0, nEx = 0;
                for (const h of rEx.hits) {
                  if (h.unit.team !== unit.team && !h.unit.isWall) {
                    nEx++; scEx += 16 + Math.min(1, (h.unit.atk || 10) / 30) * 10 + (h.unit.hp / h.unit.maxHp) * 6;
                  }
                }
                if (nEx > 0) consider(26 + scEx + posBonus, tile, sid, { x: tile.x, y: tile.y });
              }
              continue;
            }
            // 奈良鹿丸·奥义·影缝之术：仅当与敌人影子相连时可用，禁锢并持续扣血 3 回合
            if (sk.special === 'shadowStitch') {
              if (Core.isStitchCaster(unit) || Core.hasStatus(unit, 'shadowExpand')) continue;
              const rSt = Core.resolveSkill(state, unit, sk, tile.x, tile.y);
              if (rSt.valid && rSt.stitchTarget) {
                const tg = rSt.stitchTarget;
                const hitSc = scoreHit(state, unit, { power: sk.stitchPower || 55 }, tg, 1);
                consider(34 + hitSc * 2 + Math.min(1, (tg.atk || 10) / 30) * 8 + (tg.hp / tg.maxHp) * 8 + posBonus, tile, sid, { x: tile.x, y: tile.y });
              }
              continue;
            }
            // 自身周围范围技能（回天）：按能打到的敌人总收益评分
            const rSelf = Core.resolveSkill(state, unit, sk, tile.x, tile.y);
            if (rSelf.valid) {
              let scS = 0, hitE = 0, hitA = 0;
              for (const h of rSelf.hits) {
                if (h.unit.team !== unit.team) { scS += scoreHit(state, unit, sk, h.unit, h.powerMul); if (!h.unit.isWall) hitE++; }
                else hitA++;
              }
              if (hitE > 0) consider(scS - hitA * 40 + posBonus, tile, sid, { x: tile.x, y: tile.y });
            }
            continue;
          }
          // 油女志乃·秘术·唤虫：未达虫群上限时，优先直接铺到带寄坏虫的敌人脚下，否则铺在靠近敌人的相邻格
          if (sk.special === 'shinoBugs') {
            if (Core.activeBugSwarms(state, unit).length >= (sk.swarmMax || 2)) continue;
            const rB = Core.resolveSkill(state, unit, sk, tile.x, tile.y);
            if (!rB.valid || !rB.swarmTiles || !rB.swarmTiles.length) continue;
            let sc = 0;
            for (const t of rB.swarmTiles) {
              const e0 = Core.getUnitAt(state, t.x, t.y);
              if (e0 && e0.team !== unit.team && !e0.isWall && !e0.isStoryNpc) sc += 18 + (Core.hasStatus(e0, 'badBug') ? 8 : 0);
              else {
                let dmin = 99;
                for (const e2 of enemies) dmin = Math.min(dmin, Core.dist(t, e2));
                sc += Math.max(0, 14 - dmin * 2);
              }
            }
            if (Core.bugbiteTargets(state, unit).length) sc += 8;
            if (sc > 10) consider(sc + posBonus, tile, sid, { x: tile.x, y: tile.y });
            continue;
          }
          // 油女志乃·秘术·虫噬：有寄坏虫寄生的敌人时立刻触发（跳过已被虫噬包裹的目标）
          if (sk.special === 'shinoBugbite') {
            const rBt = Core.resolveSkill(state, unit, sk, tile.x, tile.y);
            if (rBt.valid && rBt.bugbiteTargets && rBt.bugbiteTargets.length) {
              let sc = 0;
              for (const e of rBt.bugbiteTargets) {
                if (Core.hasStatus(e, 'bugWrap')) continue;
                const dr = Math.min(e.chakra || 0, Math.max(sk.drainMin || 20, Math.round((e.maxChakra || 0) * (sk.drainRatio || 0.4)) + (sk.drainFlat || 12)));
                sc += 26 + dr * 0.5 + (e.hp / e.maxHp) * 8 + (e.isBoss ? 8 : 0);
              }
              if (sc > 0) consider(sc + posBonus, tile, sid, { x: tile.x, y: tile.y });
            }
            continue;
          }
          if (!sk.aiPriority) continue;
          // 秋道丁次·三色药丸：未被同源增益覆盖且附近有敌人时：残血优先，满血时次优（增攻 3 回合）
          if (sk.special === 'chojiPill') {
            if (unit.statuses.some(st => st.source === sid)) continue;
            if (!enemies.some(e => Core.dist(e, tile) <= (sk.aiRange || 4))) continue;
            const miss = 1 - unit.hp / unit.maxHp;
            consider(18 + miss * 46 + posBonus, tile, sid, { x: tile.x, y: tile.y });
            continue;
          }
          if (sk.type === 'summon' && Core.activeClonesOf(state, unit).length >= (sk.summonCount || 1)) continue;
          if (sk.gate) { if ((unit.gates || 0) >= 5) continue; }
          else if (unit.statuses.some(st => st.source === sid)) continue;
          if (sk.aiHpBelow && unit.hp / unit.maxHp > sk.aiHpBelow) continue;
          const near = enemies.some(e => Core.dist(e, tile) <= (sk.aiRange || 6));
          if (near) consider(sk.aiPriority + posBonus + (sk.aiHpBelow ? (1 - unit.hp / unit.maxHp) * 25 : 0), tile, sid, { x: tile.x, y: tile.y });
        } else if (sk.type === 'heal') {
          let bestHeal = null;
          for (const ally of state.units) {
            if (!ally.alive || ally.team !== unit.team || ally.isStoryNpc) continue;
            const d = Core.dist(tile, ally);
            if (d < sk.range[0] || d > sk.range[1]) continue;
            const burning = Core.hasStatus(ally, 'burn') ? 10 : 0;
            const missing = (ally.maxHp - ally.hp) + burning;
            if (ally === unit && missing < 25) continue;
            const healed = Math.min(missing, Core.healAmount(unit, sk));
            let sc = healed * (ally.isBoss ? 1.35 : 1.0);
            if (missing < 20) continue;
            if (!bestHeal || sc > bestHeal.score) bestHeal = { score: sc + 6, target: { x: ally.x, y: ally.y } };
          }
          if (bestHeal) consider(bestHeal.score + posBonus, tile, sid, bestHeal.target);
        } else if (sk.type === 'buff' && sk.target === 'ally') {
          // AI doesn't currently own ally buff skills
        } else if (sk.type === 'attack') {
          // 油女志乃·秘术·虫咬：按四个方向试算前方两格的命中数，优先覆盖多个敌人 / 可寄生目标
          if (sk.special === 'shinoBite') {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const cx = tile.x + dx, cy = tile.y + dy;
              if (!Core.inBounds(state, cx, cy)) continue;
              const rB = Core.resolveSkill(state, unit, sk, cx, cy);
              if (!rB.valid) continue;
              let sc = 0, n = 0;
              for (const h of rB.hits) {
                if (h.unit.team === unit.team || h.unit.isStoryNpc) continue;
                sc += scoreHit(state, unit, sk, h.unit, h.powerMul);
                if (!Core.hasStatus(h.unit, 'badBug') && !h.unit.isWall) sc += 6; // 附上寄坏虫的额外收益
                n++;
              }
              if (n > 0) consider(sc + (n > 1 ? 5 : 0) + posBonus, tile, sid, { x: cx, y: cy });
            }
            continue;
          }
          for (const e of enemies) {
            if (!Core.inSkillRange(tile, sk, e.x, e.y)) continue;
            // 直线攻击（鹿丸·手里剑）：只能打同行/同列且前方无单位挡路的敌人
            if (sk.line) {
              if (tile.x !== e.x && tile.y !== e.y) continue;
              if (Core.firstUnitOnLine(state, tile, e.x, e.y)) continue;
            }
            // 犬冢牙·通牙：按 cardinalDir 沿主方向直线突进，斜向目标会被判成横向并完全打空。
            // AI 必须只锁定同行/同列、且 resolveSkill 确实能命中的目标，否则演出层会因 hits 为空抛错卡死回合。
            if (sk.special === 'kibaTonga') {
              if (tile.x !== e.x && tile.y !== e.y) continue;
              const rTonga = Core.resolveSkill(state, unit, sk, e.x, e.y);
              if (!rTonga.valid || !rTonga.hits.some(h => h.unit === e)) continue;
            }
            // 土流壁挡在中间：无法攻击墙后的目标
            if (Core.lineBlockedByWall(state, tile, e)) continue;
            let sc = scoreHit(state, unit, sk, e, 1);
            if (sk.knockback) sc += 3;
            consider(sc + posBonus, tile, sid, { x: e.x, y: e.y });
          }
          // 可破坏土墙：没有更好的目标，或土墙挡路时会出手拆墙（挡住身后英雄时优先拆墙）
          if (!sk.line) for (const w of walls) {
            if (!Core.inSkillRange(tile, sk, w.x, w.y)) continue;
            let sc = scoreHit(state, unit, sk, w, 1);
            if (enemies.some(e => Core.lineBlockedByWall(state, tile, e) === w)) sc += 10;
            consider(sc + posBonus, tile, sid, { x: w.x, y: w.y });
          }
        } else if (sk.type === 'bind') {
          // 黑蚁：禁锢高威胁英雄 3 回合
          for (const e of enemies) {
            if (e.isWall || e.isDummy) continue;
            const d = Core.dist(tile, e);
            if (d < sk.range[0] || d > sk.range[1]) continue;
            if (Core.hasStatus(e, 'puppetBind')) continue;
            let sc = 34 + Math.min(1, e.atk / 30) * 5 + (e.hp / e.maxHp) * 4;
            if (e.key === 'sakura' || e.key === 'naruto') sc += 4;
            consider(sc + posBonus, tile, sid, { x: e.x, y: e.y });
          }
        } else if (sk.type === 'sandCoffin') {
          // 砂缚柩：高威胁目标优先，附带持续伤害与碾碎
          for (const e of enemies) {
            if (e.isWall || e.isDummy) continue;
            const d = Core.dist(tile, e);
            if (d < sk.range[0] || d > sk.range[1]) continue;
            if (Core.hasStatus(e, 'sandCoffin')) continue;
            if (Core.lineBlockedByWall(state, tile, e)) continue;
            let sc = 40 + Math.min(1, e.atk / 30) * 6 + (e.hp / e.maxHp) * 6 + (e.hp / e.maxHp > 0.5 ? 4 : 0);
            if (e.key === 'sakura' || e.key === 'naruto') sc += 4;
            consider(sc + posBonus, tile, sid, { x: e.x, y: e.y });
          }
        } else if (sk.type === 'prison') {
          // 水牢术：困住相邻的高威胁英雄（分身只有 1 点生命，困住它收益低）
          for (const e of enemies) {
            if (e.isWall || e.isDummy) continue;
            const d = Core.dist(tile, e);
            if (d < sk.range[0] || d > sk.range[1]) continue;
            if (Core.hasStatus(e, 'waterPrison')) continue;
            let sc = 30 + Math.min(1, e.atk / 30) * 5 + (e.hp / e.maxHp) * 4;
            if (e.isClone && !e.isKibaClone) sc -= 24; // 兽人分身有正常血量，困住它收益不低，不按一击即破的分身降权
            else if (e.key === 'sakura') sc += 4; // 医疗忍者被困住收益更高
            consider(sc + posBonus, tile, sid, { x: e.x, y: e.y });
          }
        } else if (sk.type === 'aoe' && sk.special === 'giantPalm') {
          // 部分倍化·推手：四个方向试算 2×3 范围，按命中敌人收益 + 击退收益评分
          for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let far = -1;
            for (let q = sk.range[1]; q >= sk.range[0]; q--) {
              if (Core.inBounds(state, tile.x + dir[0] * q, tile.y + dir[1] * q)) { far = q; break; }
            }
            if (far < sk.range[0]) continue;
            const ptx = tile.x + dir[0] * far, pty = tile.y + dir[1] * far;
            const r = Core.resolveSkill(state, unit, sk, ptx, pty);
            if (!r.valid) continue;
            let sc = 0, enemiesHit = 0;
            for (const h of r.hits) {
              if (h.unit.team !== unit.team) { sc += scoreHit(state, unit, sk, h.unit, h.powerMul) + 4; enemiesHit++; }
            }
            if (enemiesHit > 0) consider(sc + posBonus, tile, sid, { x: ptx, y: pty });
          }
        } else if (sk.type === 'aoe' && sk.special === 'chojiTank') {
          // 奥义·肉弹战车：四个方向试算冲撞路径，命中越多越优先；能撞到不可击退目标也算稳定收益
          for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let far = -1;
            for (let q = sk.range[1]; q >= sk.range[0]; q--) {
              if (Core.inBounds(state, tile.x + dir[0] * q, tile.y + dir[1] * q)) { far = q; break; }
            }
            if (far < sk.range[0]) continue;
            const ttx = tile.x + dir[0] * far, tty = tile.y + dir[1] * far;
            const r = Core.resolveSkill(state, unit, sk, ttx, tty);
            if (!r.valid || !r.hits.length) continue;
            let sc = 0, enemiesHit = 0;
            for (const h of r.hits) {
              if (h.unit.team !== unit.team) { sc += scoreHit(state, unit, sk, h.unit, h.powerMul) + 5; enemiesHit++; }
            }
            // 路径经过的格数越多（冲撞距离越远）略微加分
            if (enemiesHit > 0) consider(sc + Math.min(10, (r.path || []).length) * 1.5 + posBonus, tile, sid, { x: ttx, y: tty });
          }
        } else if (sk.type === 'aoe' && sk.special === 'heartControl') {
          // 心转身之术：沿四方向试算，优先控制高威胁的可操作敌人（已有控制时不再施放）
          if (Core.hasStatus(unit, 'heartControl')) continue;
          for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let far = -1;
            for (let q = sk.range[1]; q >= sk.range[0]; q--) {
              if (Core.inBounds(state, tile.x + dir[0] * q, tile.y + dir[1] * q)) { far = q; break; }
            }
            if (far < sk.range[0]) continue;
            const ttx = tile.x + dir[0] * far, tty = tile.y + dir[1] * far;
            const r = Core.resolveSkill(state, unit, sk, ttx, tty);
            if (!r.valid || !r.stopHit || r.stopHit.team === unit.team) continue;
            const e = r.stopHit;
            let sc = 30 + Math.min(1, e.atk / 30) * 8 + (e.hp / e.maxHp) * 6;
            if (e.key === 'sakura' || e.key === 'naruto') sc += 4;
            consider(sc + posBonus, tile, sid, { x: ttx, y: tty });
          }
        } else if (sk.type === 'aoe' && sk.fan) {
          // 扇形技能：四个方向分别试算，选择能覆盖最多/最高威胁英雄的方向
          for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let rr = -1;
            for (let q = sk.range[1]; q >= sk.range[0]; q--) {
              if (Core.inBounds(state, tile.x + dir[0] * q, tile.y + dir[1] * q)) { rr = q; break; }
            }
            if (rr < sk.range[0]) continue;
            const txF = tile.x + dir[0] * rr, tyF = tile.y + dir[1] * rr;
            const r = Core.resolveSkill(state, unit, sk, txF, tyF);
            if (!r.valid) continue;
            let sc = 0, alliesHit = 0, enemiesHit = 0;
            for (const h of r.hits) {
              if (h.unit.team !== unit.team) { sc += scoreHit(state, unit, sk, h.unit, h.powerMul); if (!h.unit.isWall) enemiesHit++; }
              else alliesHit++;
            }
            if (enemiesHit > 0) consider(sc - alliesHit * 40 + posBonus, tile, sid, { x: txF, y: tyF });
          }
        } else if (sk.type === 'aoe' && sk.special === 'shadowImitate') {
          // 奈良鹿丸·影子模仿术：沿四方向试算，命中首个敌人后与其影子相连 4 回合（目标无法行动且移动镜像同步）
          if (Core.hasStatus(unit, 'shadowBind') || Core.hasStatus(unit, 'shadowExpand') || Core.hasStatus(unit, 'shadowStitch')) continue;
          for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let far = -1;
            for (let q = sk.range[1]; q >= sk.range[0]; q--) {
              if (Core.inBounds(state, tile.x + dir[0] * q, tile.y + dir[1] * q)) { far = q; break; }
            }
            if (far < sk.range[0]) continue;
            const ttx = tile.x + dir[0] * far, tty = tile.y + dir[1] * far;
            const r = Core.resolveSkill(state, unit, sk, ttx, tty);
            if (!r.valid || !r.stopHit || r.stopHit.team === unit.team) continue;
            const e = r.stopHit;
            if (Core.hasStatus(e, 'shadowBind')) continue;
            let sc = 26 + Math.min(1, (e.atk || 10) / 30) * 10 + (e.hp / e.maxHp) * 8;
            if (e.isDummy) sc -= 24; else if (e.isBoss) sc += 8;
            consider(sc + posBonus, tile, sid, { x: ttx, y: tty });
          }
        } else if (sk.type === 'aoe' && sk.special === 'shinoUlt') {
          // 油女志乃·奥义·秘术·虫龙卷：以敌人所在格、敌人相邻格与虫群所在格为候选落点，综合首段 + 爆炸 + 虫群爆发评分
          const centers = new Set();
          for (const e of enemies) {
            for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const cx = e.x + ox, cy = e.y + oy;
              if (Core.inBounds(state, cx, cy)) centers.add(Core.key(cx, cy));
            }
          }
          for (const sw of (state.bugSwarms || [])) centers.add(Core.key(sw.x, sw.y));
          for (const ck of centers) {
            const parts = ck.split(','), cx = +parts[0], cy = +parts[1];
            const d = Core.dist(tile, { x: cx, y: cy });
            if (d < sk.range[0] || d > sk.range[1]) continue;
            const r = Core.resolveSkill(state, unit, sk, cx, cy);
            if (!r.valid) continue;
            let sc = 0, hitsN = 0;
            for (const h of r.hits) {
              if (h.unit.team !== unit.team && !h.unit.isStoryNpc) { sc += scoreHit(state, unit, sk, h.unit, h.powerMul); hitsN++; }
            }
            for (const h of (r.ultBlast || [])) {
              const scb = scoreHit(state, unit, sk, h.unit, h.powerMul);
              sc += r.hits.includes(h) || (r.hits[0] && r.hits[0].unit === h.unit) ? Math.min(scb, 26) * 0.55 : scb * 0.85;
              hitsN++;
            }
            for (const us of (r.ultSwarms || [])) {
              for (const h of us.hits) sc += Math.min(scoreHit(state, unit, sk, h.unit, h.powerMul), 24) * 0.55;
            }
            if (hitsN > 0) consider(sc + posBonus + 6, tile, sid, { x: cx, y: cy });
          }
        } else if (sk.type === 'aoe') {
          const rad = sk.radius || 1;
          const centers = new Set();
          for (const e of enemies) {
            for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
              const cx = e.x + dx, cy = e.y + dy;
              if (!Core.inBounds(state, cx, cy)) continue;
              const d = Core.dist(tile, { x: cx, y: cy });
              if (d >= sk.range[0] && d <= sk.range[1] && !Core.lineBlockedByWall(state, tile, { x: cx, y: cy })) centers.add(Core.key(cx, cy));
            }
          }
          // 也可以直接轰击挡路的土墙（土墙会作为目标结算，被溅射的墙后英雄也会计算命中）
          for (const w of walls) {
            const d = Core.dist(tile, w);
            if (d >= sk.range[0] && d <= sk.range[1] && !Core.lineBlockedByWall(state, tile, w)) centers.add(Core.key(w.x, w.y));
          }
          for (const ck of centers) {
            const parts = ck.split(','), cx = +parts[0], cy = +parts[1];
            const r = Core.resolveSkill(state, unit, sk, cx, cy);
            let sc = 0, alliesHit = 0, enemiesHit = 0;
            for (const h of r.hits) {
              if (h.unit.team !== unit.team) { sc += scoreHit(state, unit, sk, h.unit, h.powerMul); enemiesHit++; }
              else alliesHit++;
            }
            if (enemiesHit > 0) consider(sc - alliesHit * 40 + posBonus, tile, sid, { x: cx, y: cy });
          }
        }
      }
    }
    unit.x = saved.x; unit.y = saved.y;

    const finalize = (b) => {
      if (b.tile.x === unit.x && b.tile.y === unit.y) {
        // no movement: still verify path empty
      }
      const path = Core.pathFromRange(range, b.tile.x, b.tile.y);
      return { moveTo: b.tile, path, skillId: b.sid, target: b.target, score: b.score };
    };

    if (best && best.score > 8) return finalize(best);

    // No attack possible: advance toward nearest enemy (prefer forest/stone, avoid clumping handled by occupancy)
    let bestMove = null;
    for (const tile of range.tiles.values()) {
      let dmin = Infinity;
      for (const e of enemies) {
        // use manhattan; slight preference to low hp heroes
        const dd = Core.dist(tile, e) - (1 - e.hp / e.maxHp) * 0.8;
        if (dd < dmin) dmin = dd;
      }
      const terr = Core.terrainAt(state, tile.x, tile.y).def || 0;
      const sc = -dmin * 10 + terr * 14 + (tile.cost < (Core.effMove(unit) || 1) ? 0.5 : 0);
      if (!bestMove || sc > bestMove.score) bestMove = { score: sc, tile };
    }
    if (bestMove && (bestMove.tile.x !== unit.x || bestMove.tile.y !== unit.y)) {
      return { moveTo: { x: bestMove.tile.x, y: bestMove.tile.y }, path: Core.pathFromRange(range, bestMove.tile.x, bestMove.tile.y), skillId: null, target: null, score: 0 };
    }
    return null;
  };

  return Core;
});
