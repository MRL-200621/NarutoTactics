/* NarutoTactics - game data: terrain, skills, units, chapters, story. */
(function (root) {
  'use strict';

  // 八门遁甲八门名称（李洛克三技能依次开启前五门，开到第五门「杜门」）
  const GATE_FLOORS = ['开门', '休门', '生门', '伤门', '杜门', '景门', '惊门', '死门'];

  const TERRAIN = {
    G: { name: '草地', cost: 1, def: 0, passable: true, base: 'grass' },
    P: { name: '小径', cost: 1, def: 0, passable: true, base: 'path' },
    F: { name: '森林', cost: 2, def: 0.2, passable: true, base: 'forest' },
    W: { name: '水面', cost: 99, def: 0, passable: false, base: 'water' },
    B: { name: '木桥', cost: 1, def: 0, passable: true, base: 'bridge' },
    R: { name: '岩壁', cost: 99, def: 0, passable: false, base: 'rock' },
    S: { name: '石板', cost: 1, def: 0.1, passable: true, base: 'stone' },
    D: { name: '木地板看台', cost: 99, def: 0, passable: false, base: 'wood' },
    M: { name: '毒沼', cost: 2, def: 0, passable: true, base: 'swamp', swamp: 4 },
  };

  /* ============================ SKILLS ============================ */
  const SKILLS = {
    /* ---------- 漩涡鸣人 ---------- */
    n_basic: {
      name: '忍体术·连打', desc: '近身连击，不消耗查克拉。敌人同时处于鸣人与影分身的普攻范围时，另一方会立即追击（60% 威力，不消耗行动）。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'naruto_basic', anim: 'attack', sound: 'synth_slash', color: '#ffb35c', fx: { proc: 'slash', color: '#ffd9a0', size: 130 },
    },
    n_combo: {
      name: '鸣人连弹', desc: '结印召唤影分身冲到敌人面前将其踢上高空（第1段），随后本体瞬移至敌人上方追击踢落（第2段）：两段伤害合计 175%。',
      cost: 12, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 175,
      hitWeights: [45, 55],
      special: 'narutoCombo', anim: 'attack', sound: 'synth_clone2', color: '#ffb35c',
      fx: { proc: 'slash', color: '#ffd9a0', size: 150, shake: 5 },
    },
    n_clone: {
      name: '影分身之术', desc: '在相邻空格召唤1个影分身（同时只能存在1个）。分身可像鸣人一样移动和普通攻击，但与本体夹住敌人时普攻会互相追击（60% 威力，不消耗行动）；受到任何攻击都会立即消失，召唤当回合即可行动一次。',
      cost: 14, cd: 3, range: [0, 0], target: 'self', type: 'summon',
      anim: 'cast', strip: 'naruto_clone_cast', sound: 'synth_clone2', color: '#ffd166',
      aiPriority: 44, aiRange: 9, fx: { id: 'fx_smoke', size: 130 },
    },
    n_clone_multi: {
      name: '多重影分身之术', desc: '通关第二章后掌握的升级版：在相邻的空格内一次召唤2个影分身（同时最多存在2个）。分身可像鸣人一样移动和普通攻击，与本体或另一个分身夹住敌人时普攻会互相追击（60% 威力，不消耗行动）；受到任何攻击都会立即消失，召唤当回合即可行动一次。',
      cost: 14, cd: 3, range: [0, 0], target: 'self', type: 'summon', summonCount: 2,
      cloneBusy: '多重影分身已站满2个！', summonNoTile: '周围空位不足，无法同时召唤2个影分身',
      anim: 'cast', strip: 'naruto_clone_cast', sound: 'synth_clone2', color: '#ffd166',
      aiPriority: 46, aiRange: 9, fx: { id: 'fx_smoke', size: 180 },
    },
    n_oodama: {
      name: '螺旋丸', desc: '【奥义】凝聚查克拉的螺旋丸：265%伤害并击退目标；目标周围1格的敌人受到50%溅射伤害。',
      cost: 34, cd: 2, range: [1, 1], target: 'enemy', type: 'attack', power: 265, knockback: 1, splash: 0.5,
      isUlt: true, cutin: 'cutin_rasengan', strip: 'naruto_rasengan', anim: 'attack', sound: 'synth_oodama', color: '#4fb7ff',
      fxCaster: { id: 'fx_rasengan_hold', size: 96, yOff: -10 }, fx: { id: 'fx_oodama', size: 300, shake: 15, impactMs: 930 },
    },

    /* ---------- 宇智波佐助 ---------- */
    s_basic: {
      name: '体术·踢击', desc: '近身踢击，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      anim: 'attack', sound: 'synth_slash', color: '#8fa7ff', fx: { proc: 'slash', color: '#cfe0ff', size: 130 },
    },
    s_shishi: {
      name: '体术连段', desc: '瞬身到敌人身前踢飞对手（第1段），再瞬移到其上方追击踢落（第2段）：两段伤害合计 165%，暴击率 +15%，第1段将目标击退 1 格。',
      cost: 10, cd: 1, range: [1, 2], target: 'enemy', type: 'attack', power: 165, critBonus: 15, knockback: 1,
      hitWeights: [55, 45],
      special: 'shishi', anim: 'attack', sound: 'synth_slash', color: '#8fa7ff',
      fx: { proc: 'slash', color: '#cfe0ff', size: 150, shake: 6 },
    },
    /* 第三章起：体术连段升级为「狮子连弹」（新动作表 Skill 三行动作四段连击）；通过第三章后永久生效。
       前置：第一、二章 heroSkills 白名单仍为 s_shishi（体术连段，performShishi 旧演出）；第三章 storyTier>=3
       经 heroSkillSwaps 替换；通关第三章后由 main.js 注入 progressSkillSwaps 永久替换（练习/对战/后续章节）。 */
    s_lion: {
      name: '狮子连弹', desc: '【第三章起】模仿李洛克的体术：瞬移至敌人身前向上击飞（第1段，使目标浮空），随后瞬移至敌人上方追击（第2段），再进行两连击（第3、4段），最后一击将敌人击落地面并使其眩晕 1 回合。四段伤害合计 165%，暴击率 +15%；不依赖忍术与写轮眼，咒印未愈时也能施展。',
      cost: 10, cd: 1, range: [1, 2], target: 'enemy', type: 'attack', power: 165, critBonus: 15,
      hitWeights: [15, 20, 25, 40],
      statusOnHit: { type: 'stun', turns: 1 },
      special: 'lionCombo', anim: 'attack', sound: 'synth_slash', color: '#8fa7ff',
    },
    s_fireball: {
      name: '火遁·豪火球之术', desc: '对3格内目标区域喷吐豪火球：范围1内敌人受到130%伤害并灼烧2回合。',
      cost: 16, cd: 1, range: [2, 3], target: 'tile', type: 'aoe', power: 130, radius: 1,
      statusOnHit: { type: 'burn', value: 6, turns: 2 },
      strip: 'sasuke_fireball', anim: 'cast', sound: 'synth_fire', color: '#ff8a3c',
      fx: { id: 'fx_fireball', size: 260, yOff: -4, impactMs: 60 },
    },
    s_sharingan: {
      name: '写轮眼·开', desc: '看破敌人动作：2回合内攻击+15%、暴击率+35%，反击距离+1。',
      cost: 8, cd: 2, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'atkUp', value: 0.15, turns: 2 }, { type: 'critUp', value: 35, turns: 2 }, { type: 'counterUp', turns: 2 }],
      anim: 'cast', sound: 'synth_lightning', color: '#ff5a5a', fxSelf: { id: 'fx_eye_red', size: 110, yOff: -14, impactMs: 290 },
    },
    s_ult: {
      name: '奥义·千鸟', desc: '【奥义】佐助原地结印后瞬移至敌人身前，以千鸟奔袭贯穿目标：235%伤害，暴击率+30%，无视40%防御。',
      cost: 32, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 235, critBonus: 30, ignoreDef: 0.4,
      isUlt: true, cutin: 'cutin_chidori', special: 'chidoriRush', strip: 'sasuke_chidori_finish', anim: 'attack', sound: 'synth_lightning', color: '#59c8ff',
    },

    /* ---------- 旗木卡卡西 ---------- */
    k_basic: {
      name: '苦无斩', desc: '苦无近身斩击，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      anim: 'attack', sound: 'synth_slash', color: '#cfe0c0', fx: { proc: 'slash', color: '#e8f5d8', size: 130 },
    },
    k_fireball: {
      name: '火遁·豪火球之术', desc: '拷贝来的火遁忍术：喷吐豪火球轰击3格内区域，范围1内敌人受到130%伤害并灼烧2回合。',
      cost: 16, cd: 1, range: [2, 3], target: 'tile', type: 'aoe', power: 130, radius: 1,
      statusOnHit: { type: 'burn', value: 6, turns: 2 },
      strip: 'kakashi_fireball', anim: 'cast', sound: 'synth_fire', color: '#ff8a3c',
      fx: { id: 'fx_fireball', size: 260, yOff: -4, impactMs: 60 },
    },
    k_dragon: {
      name: '水遁·水龙弹', desc: '水龙冲击3格内区域：范围1内敌人受到125%伤害并被击退1格。',
      cost: 18, cd: 2, range: [2, 3], target: 'tile', type: 'aoe', power: 125, radius: 1, knockback: 1,
      strip: 'kakashi_cast', anim: 'cast', sound: 'synth_water', color: '#4fa8ff', fx: { id: 'fx_water_dragon_leap', size: 290, dx: -49, yOff: -46, impactMs: 1089 },
    },
    k_wall: {
      name: '土流壁', desc: '在2格内空地筑起一道土墙（生命 45 · 防御 10）：占据该格，阻挡双方通行；土墙可被任意一方的攻击破坏。',
      cost: 10, cd: 2, range: [1, 2], target: 'wall', type: 'wall',
      wallHp: 45, wallDef: 10, wallName: '土墙', wallSprite: 'fx_wall',
      strip: 'kakashi_cast', anim: 'cast', sound: 'sfx_slam', color: '#d9a45c',
      fx: { id: 'fx_earth_wall', size: 122, dx: 2, yOff: -4, impactMs: 610 },
      wallBreakFx: { id: 'fx_wall_break', size: 168, yOff: -1, dx: 0 },
    },
    k_ult: {
      name: '奥义·雷切', desc: '【奥义】将雷遁凝聚于掌中切断闪电：250%伤害，暴击率+20%，无视50%防御。',
      cost: 34, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 250, critBonus: 20, ignoreDef: 0.5,
      isUlt: true, cutin: 'cutin_raikiri', strip: 'kakashi_raikiri', anim: 'attack', sound: 'synth_lightning', color: '#9fe8ff',
      fx: { id: 'fx_raikiri_ult', size: 330, shake: 16, impactMs: 440 },
    },

    /* ---------- 春野樱 ---------- */
    sa_basic: {
      name: '铁拳', desc: '灌注查克拉的拳头，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'sakura_basic', anim: 'attack', sound: 'synth_slash', color: '#ff9ab8', fx: { proc: 'slash', color: '#ffd0de', size: 130 },
    },
    sa_heal: {
      name: '掌仙术', desc: '为2格内一名队友（或自己）恢复 (30 + 50%攻击) 生命，并解除灼烧与中毒。',
      cost: 12, cd: 1, range: [0, 2], target: 'ally', type: 'heal', heal: 28, healRatio: 0.45, cleanseBurn: true, cleansePoison: true,
      strip: 'sakura_heal', anim: 'cast', sound: 'synth_heal', color: '#6fe08a', fx: { id: 'fx_heal', size: 150, yOff: -4, impactMs: 240 },
    },
    sa_punch: {
      name: '怪力·樱花冲', desc: '怪力一击：175%伤害，暴击率+10%，并将目标击退1格。',
      cost: 12, cd: 1, range: [1, 1], target: 'enemy', type: 'attack', power: 175, knockback: 1, critBonus: 10,
      strip: 'sakura_punch', anim: 'attack', sound: 'sfx_slam', color: '#ff7fa8', fx: { id: 'fx_slam', size: 190, shake: 8, impactMs: 60 },
    },
    sa_baigo: {
      name: '樱的内心', desc: '唤醒内心的另一个自己：3 回合内攻击力 +25%。',
      cost: 18, cd: 3, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'atkUp', value: 0.25, turns: 3 }],
      strip: 'sakura_heal', anim: 'cast', sound: 'synth_buff', color: '#8cf0a8', fxSelf: { id: 'fx_buff', size: 155, yOff: 14, impactMs: 300 },
    },
    sa_ult: {
      name: '双重精神·怪力冲击', desc: '【奥义】倾尽全力的一击：255%伤害，击退并眩晕目标1回合。',
      cost: 32, cd: 2, range: [1, 1], target: 'enemy', type: 'attack', power: 255, knockback: 1,
      statusOnHit: { type: 'stun', turns: 1 }, isUlt: true, cutin: 'cutin_sakura', strip: 'sakura_punch', anim: 'attack',
      sound: 'sfx_slam', color: '#ff8fb5',
      fx: { id: 'fx_slam', size: 260, shake: 16, impactMs: 60 },
      fx2: { id: 'fx_petals', size: 230, delay: 100 },
    },

    /* ---------- 日向宁次（2026-12-17 新增可操作角色） ---------- */
    neji_basic: {
      name: '柔拳·掌击', desc: '白眼流柔拳掌击：近身 100% 伤害。处于白眼状态时普通攻击会追加连击：先掌击 100%，再连击 55%（合计 155%，分 2 段结算，每段独立判定暴击）。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'neji_attack', anim: 'attack', sound: 'synth_slash', color: '#b8c8ff',
      fx: { proc: 'slash', color: '#cfe0ff', size: 130 },
      comboWith: 'byakugan', comboBonus: 0.55, comboPowers: [1, 0.55], comboStrip: 'neji_combo',
    },
    neji_kaiten: {
      name: '回天', desc: '全身释放查克拉高速旋转，对周围一圈（相邻 8 格）内所有敌人造成 130% 伤害。',
      cost: 12, cd: 2, range: [0, 0], target: 'self', type: 'aoe', power: 130, radius: 1,
      strip: 'neji_kaiten', special: 'kaiten', anim: 'cast', sound: 'sfx_slam', color: '#ffe066', impactMs: 330,
    },
    neji_byakugan: {
      name: '白眼', desc: '开启白眼：3 回合内闪避率 +35%、暴击率 +40%，且普通攻击会追加连击（先掌击 100% 再连击 55%，分 2 段结算）。',
      cost: 10, cd: 3, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'byakugan', turns: 3 }, { type: 'dodge', value: 35, turns: 3 }, { type: 'critUp', value: 40, turns: 3 }],
      strip: 'neji_cast', anim: 'cast', sound: 'synth_buff', color: '#c8d4ff',
      fxSelf: { id: 'fx_buff', size: 150, yOff: -8, impactMs: 220 },
      aiPriority: 32, aiRange: 6,
    },
    neji_ult: {
      name: '奥义·八卦六十四掌', desc: '【奥义】宁次摆好架势，脚下展开太极八卦阵，随后瞬移到敌人身前连续攻击（索敌范围以宁次为中心，向上下各延伸 1 格、左右各延伸 2 格）：六段伤害合计 240%（一掌比一掌重，每段独立判定暴击），暴击率 +20%，无视 35% 防御；最终掌封印目标技能 2 回合（被封印者只能移动与普通攻击）。',
      cost: 30, cd: 2, range: [1, 2], rangeMaxDy: 1, target: 'enemy', type: 'attack', power: 240, critBonus: 20, ignoreDef: 0.35,
      hitWeights: [1, 1.5, 2, 2.5, 3, 4],
      statusOnHit: { type: 'seal', turns: 2 },
      isUlt: true, cutin: 'cutin_neji', special: 'neji64', strip: 'neji_cast', hitStrip: 'neji_64hit', anim: 'cast', sound: 'synth_slash', color: '#9fd8ff',
    },

    /* ---------- 通用敌方 ---------- */
    e_slash: {
      name: '斩击', desc: '近身斩击。', cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      anim: 'attack', sound: 'synth_slash', color: '#ffb3a0', fx: { proc: 'slash', color: '#ffd0b8', size: 120 },
    },
    e_kunai: {
      name: '苦无投掷', desc: '投掷苦无，射程2的远程攻击。', cost: 0, cd: 1, range: [2, 2], target: 'enemy', type: 'attack', power: 88,
      anim: 'attack', sound: 'synth_shuriken', color: '#d8d8e0', shot: { proc: 'kunai' }, fx: { proc: 'slash', color: '#ffffff', size: 84 },
    },
    sound_slash: {
      name: '音波斩', desc: '带着刺耳音波的斩击。', cost: 0, cd: 1, range: [1, 1], target: 'enemy', type: 'attack', power: 138,
      anim: 'attack', sound: 'synth_slash', color: '#d59bff', fx: { proc: 'slash', color: '#e3b8ff', size: 160 },
    },
    /* 第三章第一场 · 赤胴铠：抓住敌人后用特制铠甲夺取查克拉（drains 扣目标、stealsChakra 转给自身） */
    yoroi_drain: {
      name: '查克拉吸收·铠', desc: '近身擒住对手，以特制铠甲吸取经络中的查克拉：145% 伤害，夺取目标 12 点查克拉并转化为自身查克拉。',
      cost: 0, cd: 2, range: [1, 1], target: 'enemy', type: 'attack', power: 145, drains: 12, stealsChakra: true,
      anim: 'attack', sound: 'synth_debuff', color: '#c59bff',
      fx: { proc: 'slam', color: '#c9a0ff', size: 140, shake: 5 },
    },

    /* ---------- 白 ---------- */
    haku_needles: {
      name: '冰遁·千本', desc: '射出冰之千本，射程3。', cost: 0, cd: 0, range: [1, 3], target: 'enemy', type: 'attack', power: 96, critBonus: 10,
      anim: 'attack', sound: 'synth_shuriken', color: '#9fe6ff', shot: { proc: 'senbon', fromYOff: -30, yOff: -28 }, fx: { id: 'fx_ice', size: 130, yOff: -30, impactMs: 60 },
    },
    haku_ice: {
      name: '冰遁·千杀水翔', desc: '无数冰刺破土而出、交叉刺向敌人并碎裂四散：对2格内区域的范围1敌人造成115%伤害。', cost: 0, cd: 2, range: [2, 2], target: 'tile', type: 'aoe', power: 115, radius: 1,
      anim: 'cast', sound: 'synth_ice', color: '#9fe6ff', fx: { id: 'fx_ice_spikes', size: 240, dx: -8, yOff: -32, impactMs: 380 },
    },

    /* ---------- 桃地再不斩 ---------- */
    zabuza_slash: {
      name: '断刀·斩首', desc: '挥舞斩首大刀全力斩击：165%伤害。', cost: 0, cd: 1, range: [1, 1], target: 'enemy', type: 'attack', power: 165,
      anim: 'attack', sound: 'synth_slash', color: '#ff6b5c', fx: { proc: 'slash', color: '#ff8a78', size: 210, shake: 8 },
    },
    zabuza_dragon: {
      name: '水遁·水龙弹', desc: '水龙冲击3格内区域：范围1内敌人受到115%伤害。', cost: 0, cd: 2, range: [2, 3], target: 'tile', type: 'aoe', power: 115, radius: 1,
      strip: 'zabuza_dragon', anim: 'cast', sound: 'synth_water', color: '#4fa8ff', fx: { id: 'fx_water_dragon_leap', size: 290, dx: -49, yOff: -46, impactMs: 1089 },
    },
    zabuza_prison: {
      name: '水牢术', desc: '移动到身旁1格敌人的正前方，用圆形水球将其困住：3回合内自身与目标都无法行动（自身保持水牢之术姿势、目标保持受击最后一帧）；维持期间自身受到攻击会自动解除。',
      cost: 0, cd: 2, range: [1, 1], target: 'enemy', type: 'prison', prisonTurns: 3, holdStrip: 'zabuza_prison',
      anim: 'cast', strip: 'zabuza_prison', sound: 'synth_water', color: '#4fc3ff',
      fx: { id: 'fx_water', size: 185, yOff: 4, impactMs: 260 }, prisonFx: 'fx_water_prison',
    },
    zabuza_clone: {
      name: '水分身', desc: '用蓝色水花在身旁召唤1个水分身（同时只能存在1个）：水分身可像本体一样移动、使用普通攻击与水牢术，但受到任何攻击都会化作水花消失。',
      cost: 0, cd: 3, range: [0, 0], target: 'self', type: 'summon', cloneDef: 'zabuza_clone', cloneBusy: '水分身仍在场上！',
      anim: 'cast', strip: 'zabuza_clone_cast', sound: 'synth_water', color: '#5fc8ff',
      aiPriority: 42, aiRange: 8, fx: { id: 'fx_water', size: 155, yOff: 2, impactMs: 80 },
    },
    zabuza_mist: {
      name: '雾隐之术', desc: '隐身于浓雾之中：2回合内闪避率大幅提高（+50%），暴击率+45%。', cost: 0, cd: 4, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'dodge', value: 50, turns: 2 }, { type: 'critUp', value: 45, turns: 2 }],
      aiPriority: 36, aiRange: 6, strip: 'zabuza_mist', anim: 'cast', sound: 'synth_buff', color: '#bcd6e8', fxSelf: { proc: 'mist', color: '#cfe4f0', size: 190 },
    },

    /* ---------- 药师兜 ---------- */
    kabuto_scalpel: {
      name: '查克拉手术刀', desc: '以查克拉手术刀切断经络：150%伤害，无视30%防御。', cost: 0, cd: 1, range: [1, 1], target: 'enemy', type: 'attack', power: 150, ignoreDef: 0.3,
      anim: 'attack', sound: 'synth_slash', color: '#8cf0c8', fx: { proc: 'slash', color: '#b6ffe4', size: 160 },
    },
    kabuto_heal: {
      name: '掌仙术', desc: '治疗一名队友，恢复 (32 + 40%攻击) 生命。', cost: 0, cd: 2, range: [0, 2], target: 'ally', type: 'heal', heal: 32, healRatio: 0.4,
      anim: 'cast', sound: 'synth_heal', color: '#6fe08a', fx: { id: 'fx_heal', size: 125, yOff: -4, impactMs: 240 },
    },
    kabuto_genjutsu: {
      name: '幻术·涅槃精舍术', desc: '幻术羽毛飘落：3格内区域的范围1敌人受到100%伤害。', cost: 0, cd: 3, range: [2, 3], target: 'tile', type: 'aoe', power: 100, radius: 1,
      anim: 'cast', sound: 'synth_genjutsu', color: '#c9b6ff', fx: { id: 'fx_genjutsu', size: 200, yOff: 10, impactMs: 150 },
    },

    /* ---------- 大蛇丸（2026-12-17 新素材/新技能组） ---------- */
    oro_basic: {
      name: '潜影蛇手', desc: '袖中群蛇如手臂般突袭：近身攻击，不消耗查克拉。', cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'orochimaru_attack', anim: 'attack', sound: 'synth_slash', color: '#c9a6ff', fx: { proc: 'slash', color: '#d8b8ff', size: 140 },
    },
    oro_slash: {
      name: '草薙剑·蛇咬', desc: '在敌人面前召唤草薙剑进行斩击：130%伤害。', cost: 0, cd: 1, range: [1, 2], target: 'enemy', type: 'attack', power: 130,
      strip: 'orochimaru_cast', anim: 'cast', sound: 'synth_slash', color: '#b48cff', fx: { id: 'fx_kusanagi', size: 170, yOff: -12, impactMs: 300, faces: 'left' },
    },
    oro_manda: {
      name: '万蛇罗之阵', desc: '趴下从口中吐出群蛇，朝指定方向扇形喷涌：扇形范围内敌人受到70%伤害。', cost: 0, cd: 3, range: [1, 7], target: 'tile', type: 'aoe', power: 70,
      fan: { range: 7, lat: [0, 0, 1, 1, 1, 1, 2] },
      special: 'fan', strip: 'orochimaru_manda', anim: 'cast', sound: 'synth_manda', color: '#8fd06a',
      fx: { id: 'fx_manda_swarm', size: 529, anchor: 'left-center', impactMs: 1050 },
    },
    oro_ult: {
      name: '奥义·通灵术·万蛇', desc: '【奥义】通灵万蛇在指定位置出现撕咬敌人：周围1格（3×3）内敌人受到140%伤害。', cost: 0, cd: 4, range: [1, 4], target: 'tile', type: 'aoe', power: 140, radius: 1,
      isUlt: true, cutin: 'cutin_snake', special: 'manda_bite', strip: 'orochimaru_cast', anim: 'cast', sound: 'synth_manda', color: '#c26bd9',
    },
    /* 草忍伪装·大蛇丸（第四章首领简化技能组） */
    oro_g_snake: {
      name: '潜影蛇手', desc: '袖中群蛇如手臂般突袭：近身110%伤害。', cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 110,
      strip: 'orochimaru_attack', anim: 'attack', sound: 'synth_slash', color: '#c9a6ff', fx: { proc: 'slash', color: '#d8b8ff', size: 140 },
    },
    oro_g_sword: {
      name: '草薙剑·蛇咬', desc: '在敌人面前召唤草薙剑进行斩击：射程1-2，130%伤害。', cost: 0, cd: 1, range: [1, 2], target: 'enemy', type: 'attack', power: 130,
      strip: 'orochimaru_cast', anim: 'cast', sound: 'synth_slash', color: '#b48cff', fx: { id: 'fx_kusanagi', size: 170, yOff: -12, impactMs: 300, faces: 'left' },
    },
    oro_g_summon: {
      name: '通灵·巨蛇', desc: '在3格内指定位置召唤巨蛇撕咬：周围1格（3×3）内敌人受到130%伤害。', cost: 0, cd: 3, range: [1, 3], target: 'tile', type: 'aoe', power: 130, radius: 1,
      strip: 'orochimaru_cast', anim: 'cast', sound: 'synth_manda', color: '#8fd06a',
      fx: { id: 'fx_snake', size: 230, yOff: -8, impactMs: 280 },
    },

    /* ---------- 干柿鬼鲛 ---------- */
    kisame_slash: {
      name: '鲛肌·削查', desc: '鲛肌撕咬：165%伤害，并吸取目标8点查克拉。', cost: 0, cd: 1, range: [1, 1], target: 'enemy', type: 'attack', power: 165, drains: 8,
      anim: 'attack', sound: 'synth_slash', color: '#5fb8ff', fx: { proc: 'slash', color: '#8fd4ff', size: 210, shake: 6 },
    },
    kisame_water: {
      name: '水遁·爆水冲波', desc: '掀起巨大水浪：2格内范围1的敌人受到125%伤害并被击退1格。', cost: 0, cd: 2, range: [2, 2], target: 'tile', type: 'aoe', power: 125, radius: 1, knockback: 1,
      anim: 'cast', sound: 'synth_water', color: '#4fa8ff', fx: { id: 'fx_water', size: 280, impactMs: 60 },
    },

    /* ---------- 宇智波鼬 ---------- */
    itachi_basic: {
      name: '苦无·连刺', desc: '苦无斩击，射程2。', cost: 0, cd: 0, range: [1, 2], target: 'enemy', type: 'attack', power: 100,
      anim: 'attack', sound: 'synth_slash', color: '#ff9a9a', shot: { proc: 'kunai', onlyRanged: true }, fx: { proc: 'slash', color: '#ffd0d0', size: 130 },
    },
    itachi_fireball: {
      name: '火遁·豪火球之术', desc: '豪火球轰击3格内区域：范围1内敌人受到140%伤害并灼烧2回合。', cost: 0, cd: 1, range: [2, 3], target: 'tile', type: 'aoe', power: 140, radius: 1,
      statusOnHit: { type: 'burn', value: 6, turns: 2 },
      strip: 'itachi_fireball', anim: 'cast', sound: 'synth_fire', color: '#ff8a3c', fx: { id: 'fx_fireball', size: 270, yOff: -4, impactMs: 60 },
    },
    itachi_amaterasu: {
      name: '天照', desc: '燃尽万物的黑炎：3格内目标受到190%伤害并灼烧（每回合10点，2回合）。', cost: 0, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 190,
      statusOnHit: { type: 'burn', value: 10, turns: 2 },
      strip: 'itachi_amaterasu', anim: 'cast', sound: 'synth_fire2', color: '#b06aff', fx: { id: 'fx_black_flame', size: 250, yOff: -47, shake: 9, impactMs: 660 },
    },
    itachi_tsukuyomi: {
      name: '月读', desc: '将目标拉入写轮眼的幻术世界：170%伤害并眩晕1回合。', cost: 0, cd: 3, range: [1, 3], target: 'enemy', type: 'attack', power: 170,
      statusOnHit: { type: 'stun', turns: 1 }, cutin: 'cutin_mangekyo', strip: 'itachi_tsukuyomi', anim: 'cast', sound: 'synth_genjutsu', color: '#ff4040',
      fx: { id: 'fx_sharingan', size: 260, yOff: 10, shake: 10, impactMs: 150 },
    },
    itachi_susanoo: {
      name: '须佐能乎', desc: '展开须佐能乎：获得45点护盾，2回合内减伤30%、攻击+20%。', cost: 0, cd: 4, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'shield', value: 45, turns: 3 }, { type: 'defUp', value: 0.3, turns: 2 }, { type: 'atkUp', value: 0.2, turns: 2 }],
      aiPriority: 92, aiRange: 10, anim: 'cast', sound: 'synth_buff', color: '#ffcf5c',
      fxSelf: { proc: 'susanoo', color: '#ffcf5c', size: 230, dur: 820 },
    },

    /* ---------- 音忍三人组（中忍考试篇 · 萨克 / 多斯 / 金） ---------- */
    zaku_basic: {
      name: '体术·掌击', desc: '近身掌击，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'zaku_attack', anim: 'attack', sound: 'synth_hit', color: '#cfe8a0', fx: { proc: 'slash', color: '#e8f4c8', size: 130 },
    },
    zaku_zan: {
      name: '斩空波', desc: '双掌推出风压冲击：120%伤害，并将目标击退1格。射程1-2。',
      cost: 12, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 120, knockback: 1,
      strip: 'zaku_cast', anim: 'cast', sound: 'synth_slash', color: '#cfe8a0',
      fx: { id: 'fx_zaku_wind', size: 200, impactMs: 240 },
    },
    zaku_guard: {
      name: '风遁·风压壁', desc: '凝风护体：获得25点护盾，2回合内防御提升30%。',
      cost: 10, cd: 2, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'shield', value: 25, turns: 2 }, { type: 'defUp', value: 0.3, turns: 2 }],
      strip: 'zaku_guard', anim: 'cast', sound: 'synth_buff', color: '#bfe6a0',
      fxSelf: { id: 'fx_buff', size: 150, yOff: -8, impactMs: 220 },
    },
    zaku_ult: {
      name: '奥义·裂空冲', desc: '【奥义】将风压汇于双掌轰击地面：245%伤害，并将目标击退1格。射程1-2。',
      cost: 32, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 245, knockback: 1,
      isUlt: true, cutin: 'cutin_zaku', strip: 'zaku_slam', anim: 'cast', sound: 'sfx_slam', color: '#cfe8a0',
      fx: { id: 'fx_zaku_quake', size: 96, yOff: -37, impactMs: 520, shake: 9 },
    },
    dosu_basic: {
      name: '体术·音波拳', desc: '近身音波重拳，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'dosu_attack', anim: 'attack', sound: 'synth_hit', color: '#cdb8ff', fx: { proc: 'slash', color: '#d9ccff', size: 130 },
    },
    dosu_kyoumei: {
      name: '响鸣穿', desc: '音波贯穿前方目标：135%伤害，无视30%防御，并使其防御降低25%，持续2回合。射程1-2。',
      cost: 12, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 135, ignoreDef: 0.3,
      statusOnHit: { type: 'defDown', value: 0.25, turns: 2 },
      strip: 'dosu_special', anim: 'attack', sound: 'sfx_slam', color: '#cdb8ff',
      fx: { proc: 'slam', color: '#d8c8ff', size: 150, shake: 5 },
    },
    dosu_resonance: {
      name: '音遁·共鸣', desc: '调整音波共鸣：2回合内攻击+15%、暴击率+20%、闪避率+15%。',
      cost: 10, cd: 3, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'atkUp', value: 0.15, turns: 2 }, { type: 'critUp', value: 20, turns: 2 }, { type: 'dodge', value: 15, turns: 2 }],
      strip: 'dosu_charge', anim: 'cast', sound: 'synth_buff', color: '#b9a6ff',
      fxSelf: { id: 'fx_buff', size: 150, yOff: -8, impactMs: 220 },
    },
    dosu_ult: {
      name: '奥义·响鸣穿·裂空', desc: '【奥义】蓄满音波贯穿目标：245%伤害，暴击率+15%，无视35%防御，并使目标防御降低25%，持续2回合。射程1-2。',
      cost: 32, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 245, critBonus: 15, ignoreDef: 0.35,
      statusOnHit: { type: 'defDown', value: 0.25, turns: 2 },
      isUlt: true, cutin: 'cutin_dosu', strip: 'dosu_ult', anim: 'attack', sound: 'sfx_slam', color: '#cdb8ff',
      fx: { proc: 'slam', color: '#e0d4ff', size: 220, shake: 9, impactMs: 500 },
    },
    kin_basic: {
      name: '铃音击', desc: '挥动铃杖近身敲击，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'kin_attack', anim: 'attack', sound: 'synth_slash', color: '#ffe9a8', fx: { proc: 'slash', color: '#fff0c0', size: 120 },
    },
    kin_senbon: {
      name: '铃音千本', desc: '掷出附带铃音的千本：102%伤害，35%概率使目标眩晕1回合。射程1-3。',
      cost: 12, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 102,
      statusOnHit: { type: 'stun', turns: 1 }, statusChance: 35,
      strip: 'kin_cast', anim: 'attack', sound: 'synth_shuriken', color: '#ffe9a8',
      shot: { proc: 'senbon', fromYOff: -24, yOff: -28 },
      fx: { proc: 'slash', color: '#fff0c0', size: 88, yOff: -24 },
    },
    kin_bell: {
      name: '麻痹铃音', desc: '摇响铃铛释放环形音波：对自身周围1格内所有敌人造成90%伤害，60%概率使其眩晕1回合。',
      cost: 14, cd: 3, range: [0, 0], target: 'self', type: 'aoe', radius: 1, power: 90,
      statusOnHit: { type: 'stun', turns: 1 }, statusChance: 60,
      strip: 'kin_bell', anim: 'cast', sound: 'synth_genjutsu', color: '#ffe9a8',
      fx: { id: 'fx_kin_bell', size: 150, yOff: -10, impactMs: 280 },
    },
    kin_ult: {
      name: '奥义·魔幻铃音', desc: '【奥义】铃音幻术与千本齐发：235%伤害，暴击率+10%，70%概率使目标眩晕1回合。射程1-3。',
      cost: 32, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 235, critBonus: 10,
      statusOnHit: { type: 'stun', turns: 1 }, statusChance: 70,
      isUlt: true, cutin: 'cutin_kin', strip: 'kin_up', anim: 'attack', sound: 'synth_genjutsu', color: '#ffe9a8',
      fx: { id: 'fx_kin_bell', size: 220, yOff: -10, impactMs: 340 },
      fx2: { proc: 'slash', color: '#fff0c0', size: 180, shake: 6 },
    },
    /* ---------- 砂隐：手鞠 / 勘九郎 / 乌鸦傀儡 ---------- */
    temari_basic: {
      name: '铁扇·扇击', desc: '挥动巨扇近身敲击，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'temari_attack', anim: 'attack', sound: 'synth_slash', color: '#bfeee0',
      fx: { proc: 'slash', color: '#e6fff4', size: 130 },
    },
    temari_tornado: {
      name: '风遁·气流乱舞', desc: '向指定方向扇出直线龙卷风：最多前进4格，碰到敌人或到达终点后散开，对落点周围1格内所有敌人造成120%伤害。',
      cost: 12, cd: 2, range: [1, 4], target: 'tile', type: 'aoe', power: 120, radius: 1,
      special: 'tornado', strip: 'temari_skill', anim: 'cast', sound: 'synth_fire2', color: '#9fe8d8',
    },
    temari_gust: {
      name: '风遁·疾风', desc: '挥动扇子卷起疾风：将自身周围1格内所有敌人击退1格，并为范围内队友和自己附加敏捷（2回合内移动+2）。',
      cost: 12, cd: 3, range: [0, 0], target: 'self', type: 'aoe', radius: 1, power: 0, knockback: 1,
      special: 'fanGust', buffs: [{ type: 'moveUp', value: 2, turns: 2 }],
      strip: 'temari_skill', anim: 'cast', sound: 'synth_fire2', color: '#8fe8d0',
      aiPriority: 30, aiRange: 2,
    },
    temari_ult: {
      name: '风遁·大镰鼬', desc: '【奥义】奋力挥扇，动作结束后在4格内指定位置生成3×3超大型龙卷风并直接爆炸散开：范围内敌人立即受到155%伤害；原地留下风系力场3回合，每回合结束时对范围内敌人造成40%伤害。',
      cost: 32, cd: 4, range: [1, 4], target: 'tile', type: 'aoe', radius: 1, power: 155,
      isUlt: true, cutin: 'cutin_temari', createField: true, fieldTurns: 3, fieldPower: 40,
      special: 'temariUlt', strip: 'temari_ult', anim: 'cast', sound: 'sfx_slam', color: '#8fe8d0',
      fx: { id: 'fx_wind_burst', size: 260, yOff: 0, shake: 9 },
    },
    kankuro_basic: {
      name: '千本投掷', desc: '投掷千本攻击远处目标，射程1-3，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 3], target: 'enemy', type: 'attack', power: 95,
      strip: 'kankuro_attack', anim: 'attack', sound: 'synth_shuriken', color: '#d8c8a0',
      shot: { proc: 'senbon', fromYOff: -30, yOff: -28 },
      fx: { proc: 'slash', color: '#f0e0c0', size: 86, yOff: -28 },
    },
    kankuro_kuroari: {
      name: '傀儡术·黑蚁', desc: '召唤傀儡黑蚁在3格内敌人所在处将目标包裹禁锢3回合：禁锢期间目标无法行动、贴图隐藏在黑蚁体内，黑蚁保持最后一帧不动；3回合后自动解除。',
      cost: 16, cd: 4, range: [1, 3], target: 'enemy', type: 'bind', bindTurns: 3,
      special: 'kuroari', cutin: 'cutin_kankuro', strip: 'kankuro_skill', anim: 'cast',
      sound: 'sfx_slam', color: '#e0c8a0',
    },
    karasu_basic: {
      name: '傀儡·爪击', desc: '乌鸦近身挥爪攻击，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'karasu_attack', anim: 'attack', sound: 'synth_slash', color: '#ffb8a8',
      fx: { proc: 'slash', color: '#ffd8c8', size: 130 },
    },
    karasu_needle: {
      name: '毒针', desc: '乌鸦从口中吐出毒针：射程1-3，105%伤害，并使目标中毒（每回合7点伤害，持续3回合）。',
      cost: 0, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 105,
      statusOnHit: { type: 'poison', value: 7, turns: 3 },
      strip: 'karasu_skill', anim: 'attack', sound: 'synth_shuriken', color: '#c084fc',
      shot: { proc: 'senbon', fromYOff: -36, yOff: -28 },
      fx: { proc: 'slash', color: '#c084fc', size: 86, yOff: -28 },
    },
    karasu_ult: {
      name: '奥义·鸦羽乱舞', desc: '【奥义】乌鸦跃向相邻敌人进行4段旋转攻击：合计225%伤害，暴击率+10%，每段独立判定暴击/闪避。',
      cost: 0, cd: 3, range: [1, 1], target: 'enemy', type: 'attack', power: 225, critBonus: 10,
      hitWeights: [22, 26, 26, 26],
      isUlt: true, cutin: 'cutin_karasu', special: 'karasuUlt', strip: 'karasu_ult', anim: 'attack',
      sound: 'synth_slash', color: '#ffb8a8', fx: { proc: 'slash', color: '#ffd8c8', size: 140, shake: 4 },
    },
    /* ---------- 砂隐：我爱罗（常态 / 尾兽化） ---------- */
    gaara_basic: {
      name: '砂之袭', desc: '操纵沙子攻击2格范围内的敌人，不消耗查克拉；攻击时自身不移动。',
      cost: 0, cd: 0, range: [1, 2], target: 'enemy', type: 'attack', power: 100, noLunge: true,
      strip: 'gaara_attack', stripByKey: { gaara_beast: 'gaara_beast_attack' }, anim: 'attack', sound: 'synth_slash', color: '#e8c98a',
      fx: { proc: 'slam', color: '#e8cf9a', size: 108, yOff: -18 },
    },
    gaara_coffin: {
      name: '砂缚柩', desc: '在3格内敌人脚下升起沙子将其包裹禁锢2回合：禁锢期间目标无法行动并每回合受到30%伤害；第3回合沙子升空碾碎目标，造成175%高额伤害。',
      cost: 16, cd: 3, range: [1, 3], target: 'enemy', type: 'sandCoffin', bindTurns: 3, tickPower: 30, crushPower: 175,
      special: 'sandCoffin', strip: 'gaara_cast', stripByKey: { gaara_beast: 'gaara_beast_cast' }, anim: 'cast', sound: 'sfx_slam', color: '#e8c98a',
    },
    gaara_shuriken: {
      name: '砂之手里剑', desc: '结印召唤3枚砂之手里剑依次掷向3格内目标：共3段伤害合计110%，无视20%防御。',
      cost: 12, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 110, ignoreDef: 0.2,
      hitWeights: [33, 33, 34], special: 'gaaraShuriken', strip: 'gaara_cast', stripByKey: { gaara_beast: 'gaara_beast_cast' }, anim: 'cast',
      sound: 'synth_shuriken', color: '#e8c98a', shot: { proc: 'sand_shuriken' },
    },
    gaara_ball_strike: {
      name: '砂棘', desc: '沙球形态的本能反击：沙球表面暴起沙刺，刺向靠近至 1 格范围内的敌人。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 80,
      anim: 'attack', sound: 'synth_slash', color: '#e8c98a',
    },
    gaara_shield: {
      name: '守鹤之盾', desc: '结印在3格内指定位置升起守鹤之盾，占据上下相邻两格：阻挡双方前进与直线攻击，需要先击破才能通过（生命 78）。',
      cost: 16, cd: 3, range: [1, 3], target: 'wall', type: 'wall', special: 'shukakuShield',
      wallHp: 78, wallDef: 14, wallName: '守鹤之盾', wallSprite: 'fx_shukaku_shield_b',
      strip: 'gaara_cast', stripByKey: { gaara_beast: 'gaara_beast_cast' }, anim: 'cast', sound: 'sfx_slam', color: '#e8c98a',
    },
    gaara_ult: {
      name: '奥义·沙暴送葬', desc: '【奥义】结印后在4格内指定位置释放沙暴送葬：以目标格为中心、左右各延伸2格、上下各延伸1格的菱形范围（去掉最上/最下尖端两格，共11格）内敌人受到175%高额伤害；沙子在场地残留1回合，期间所有人无法移动到被沙覆盖的格子；被命中的敌人被砂子覆盖在原地，1回合后沙子渐变消失才重新现身。',
      cost: 32, cd: 4, range: [1, 4], target: 'tile', type: 'aoe', radius: 2, diamond: true, diamondMaxDy: 1, power: 175,
      isUlt: true, cutin: 'cutin_gaara', cutinBeast: 'cutin_gaara_beast', special: 'sandBurial',
      createSandZone: true, sandZoneTurns: 1,
      strip: 'gaara_cast', stripByKey: { gaara_beast: 'gaara_beast_cast' }, anim: 'cast', sound: 'sfx_slam', color: '#e8c98a',
      fx: { id: 'fx_sand_burial', size: 600 },
    },
    /* ---------- 木叶：李洛克（八门遁甲） ---------- */
    lee_basic: {
      name: '体术攻击', desc: '近身一格体术攻击，造成一段100%伤害，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'lee_attack', anim: 'attack', sound: 'synth_slash', color: '#8fe08a',
      fx: { proc: 'slash', color: '#e2ffe0', size: 125 },
    },
    lee_whirlwind: {
      name: '木叶旋风', desc: '瞬移至3格内敌人所在格一脚将其击退1格，造成120%伤害；小李自己留在敌人原先的位置。',
      cost: 12, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 120, knockback: 1,
      special: 'leeWhirlwind', strip: 'lee_skill', anim: 'cast', sound: 'synth_slash', color: '#8fe08a',
      fx: { proc: 'slash', color: '#b8ffb0', size: 150, shake: 4 },
    },
    lee_shippu: {
      name: '动力前奏曲', desc: '瞬移至3格内敌人面前飞踹，随后衔接旋风二段踢：两段伤害合计165%（45%+55%），每段独立判定暴击/闪避。',
      cost: 14, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 165, hitWeights: [45, 55],
      special: 'leeShippu', strip: 'lee_skill2a', strip2: 'lee_skill2b', anim: 'attack', sound: 'synth_slash', color: '#8fe08a',
      fx: { proc: 'slash', color: '#c8ffc0', size: 140, shake: 4 },
    },
    lee_gate: {
      name: '八门遁甲·开', desc: '开启下一门（开门→休门→生门→伤门→杜门，最多5次，开到杜门）。无冷却；每次开启立即受到递增自伤（4/8/12/16/20）并提升伤害（+8%/+10%/+12%/+14%/+28%）；开到杜门时伤害与暴击率大幅提升（累计伤害+72%、暴击+25%），之后每回合持续扣血8点。使用后本回合仍可继续使用其他技能。',
      cost: 0, cd: 0, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'gate', value: 1, turns: 2 }],
      special: 'eightGates', keepTurn: true, gate: true, aiPriority: 22, aiRange: 4,
      strip: 'lee_cast', anim: 'cast', sound: 'synth_buff', color: '#9fe08a',
    },
    lee_ult: {
      name: '奥义·表莲华', desc: '【奥义】瞬移消失后出现在2格内敌人面前将其一脚踢至浮空，再瞬移至空中用绷带包裹敌人并一同坠向地面：两段伤害合计215%（25%+75%）；落地最后一击使敌人眩晕1回合（无法行动，参考春野樱奥义）并被击飞1格，小李自身受到8点反伤。',
      cost: 32, cd: 4, range: [1, 2], target: 'enemy', type: 'attack', power: 215, hitWeights: [25, 75],
      statusOnHit: { type: 'stun', turns: 1 },
      isUlt: true, cutin: 'cutin_lee', special: 'leeTable', strip: 'lee_cast', anim: 'cast', sound: 'sfx_slam', color: '#8fe08a',
    },
    lee_rin: {
      name: '奥义·里莲华', desc: '【奥义】开启杜门后奥义变为里莲华：蓄力后原地瞬移消失，出现在敌人面前将其向上击飞（第1段），随后连续瞬移攻击敌人（第2~5段），最后出现在敌人上方用绷带将敌人拉向自己重重攻击（第6段超高额伤害）；六段伤害合计360%（15/10/10/10/10/45），每段独立判定暴击/闪避。',
      cost: 32, cd: 4, range: [1, 2], target: 'enemy', type: 'attack', power: 360, hitWeights: [15, 10, 10, 10, 10, 45],
      isUlt: true, cutin: 'cutin_lee_rin', special: 'leeRin', strip: 'lee_cast', anim: 'cast', sound: 'sfx_slam', color: '#ffc46a',
    },
    /* ---------- 木叶：山中井野（心转身之术） ---------- */
    ino_basic: {
      name: '体术·掌击', desc: '近身一掌攻击前方一格的敌人，造成100%伤害，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'ino_attack', anim: 'attack', sound: 'synth_slash', color: '#f0c8e0',
      fx: { proc: 'slash', color: '#ffd6ec', size: 125 },
    },
    ino_flower: {
      name: '忍法·供花送葬', desc: '向指定方向抛出一束花：花朵沿直线前进最多4格，碰到敌人或到达尽头时爆炸，对落点周围1格（3×3）内所有敌人造成115%伤害。',
      cost: 12, cd: 2, range: [1, 4], target: 'tile', type: 'aoe', power: 115, radius: 1,
      special: 'flowerStorm', strip: 'ino_attack', anim: 'attack', sound: 'synth_fire2', color: '#ff9ecb',
      fx: { id: 'fx_fireball', size: 230, yOff: -4, impactMs: 60, tint: '#ff8fc4' },
    },
    ino_heart: {
      name: '心乱身之术', desc: '向3格内的一名敌人释放一枚膨胀的爱心：造成110%伤害，并使目标眩晕2回合（无法行动）。',
      cost: 14, cd: 2, range: [1, 3], target: 'enemy', type: 'attack', power: 110,
      statusOnHit: { type: 'stun', turns: 2 },
      strip: 'ino_cast', anim: 'cast', sound: 'synth_genjutsu', color: '#ff9ecb',
      fx: { id: 'fx_ino_heart', size: 168, yOff: -6, impactMs: 700 },
    },
    ino_ult: {
      name: '奥义·心转身之术', desc: '【奥义】向指定方向发射自己的灵魂（最多4格）：命中敌人后获取其控制权4回合，期间可操控该敌人移动与攻击其队友；井野自身陷入昏迷（不可移动、不可攻击，只可主动「解开」或被敌人攻击）。仅可对可操作角色使用，对土墙、守鹤之盾等墙体、勘九郎的傀儡、影分身与木桩无效。',
      cost: 32, cd: 4, range: [1, 4], target: 'tile', type: 'aoe', radius: 0, power: 0, controlTurns: 4,
      isUlt: true, cutin: 'cutin_ino', special: 'heartControl', strip: 'ino_cast', anim: 'cast', sound: 'synth_genjutsu', color: '#c9a0ff',
    },

    /* ---------- 木叶：秋道丁次（倍化之术 · 坦克） ---------- */
    choji_basic: {
      name: '体术·重拳', desc: '近身一记重拳攻击前方一格的敌人，造成100%伤害，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100,
      strip: 'choji_attack', anim: 'attack', sound: 'synth_slash', color: '#f0b46a',
      fx: { proc: 'slash', color: '#ffd8a0', size: 128 },
    },
    choji_giant: {
      name: '倍化之术', desc: '原地膨胀成巨大化（持续3回合）：对周围一圈（相邻8格）敌人造成55%伤害并击退1格。巨大化期间防御力大幅提升（受到伤害-60%）、拥有霸体（免疫击退与眩晕）、不可移动，并像墙体一样阻挡敌人越过丁次攻击其身后队友；行动仅可选择「解除倍化之术」或「跳过行动」，3回合后自动恢复。',
      cost: 14, cd: 3, range: [0, 0], target: 'self', type: 'aoe', power: 55, radius: 1, knockback: 1,
      special: 'chojiGiant', giantTurns: 3, giantDef: 0.6,
      strip: 'choji_skill1', anim: 'cast', sound: 'sfx_slam', color: '#f0b46a',
      fx: { id: 'fx_smoke', size: 230, yOff: 2, impactMs: 420 },
    },
    choji_palm: {
      name: '部分倍化之术·推手', desc: '向指定方向推出巨大化的手掌：对前方2格、左右各1格（2×3）范围内的所有敌人造成95%伤害，并将其向推手方向击退1格。',
      cost: 14, cd: 2, range: [1, 2], target: 'tile', type: 'aoe', power: 95, knockback: 1, palmWidth: 1,
      special: 'giantPalm', strip: 'choji_skill2', anim: 'attack', sound: 'sfx_slam', color: '#f0b46a',
      fx: { id: 'fx_slam', size: 205, yOff: 0, impactMs: 330 },
    },
    choji_pill: {
      name: '三色药丸', desc: '吃下薯片袋中的三色药丸：立即恢复45点生命，并在3回合内攻击力+30%。',
      cost: 12, cd: 3, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'atkUp', value: 0.3, turns: 3, skipTick: true }], healSelf: 45,
      aiPriority: 12, aiHpBelow: 0.8, aiRange: 4,
      special: 'chojiPill', strip: 'choji_skill3', anim: 'cast', sound: 'synth_heal', color: '#ff8a6a',
      fxSelf: { id: 'fx_heal', size: 170, tint: '#ff5a5a', below: true, yOff: 0, impactMs: 560 },
    },
    choji_ult: {
      name: '奥义·肉弹战车', desc: '【奥义】原地膨胀并旋转后化作肉弹战车，向指定方向高速冲撞最多4格：路径上的敌人受到165%伤害并被击退到路径两侧、眩晕1回合。撞到不可击退的目标（土墙、守鹤之盾、霸体目标等）或障碍时会提前停下并结束冲撞；路径上有队友时也会提前停下。',
      cost: 32, cd: 3, range: [1, 4], target: 'tile', type: 'aoe', power: 165, tankRange: 4, knockback: 1,
      statusOnHit: { type: 'stun', turns: 1 },
      isUlt: true, cutin: 'cutin_choji', special: 'chojiTank', strip: 'choji_aoy1', anim: 'cast', sound: 'sfx_slam', color: '#ffb04a',
    },

    /* ---------- 木叶：奈良鹿丸（影子秘术 · 控制） ---------- */
    shikamaru_basic: {
      name: '手里剑', desc: '向同一行/列直线3格内的敌人掷出三枚手里剑，每枚各造成一段伤害（三段合计105%），不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 3], target: 'enemy', type: 'attack', power: 105, line: true, hitWeights: [35, 35, 35],
      special: 'shikamaruShuriken', strip: 'shikamaru_attack', anim: 'attack', sound: 'synth_shuriken', color: '#a8c8a0',
      fx: { proc: 'slash', color: '#dfe8e0', size: 112 },
    },
    shikamaru_kunai: {
      name: '起爆符苦无', desc: '朝4格内指定位置掷出起爆符苦无：若落点或其十字爆炸范围（上下左右各1格）内有敌人则立刻引爆，对十字范围内所有敌人造成125%伤害；若没有敌人，苦无会留在该格，敌人踏入其爆炸范围时自动引爆。',
      cost: 12, cd: 1, range: [1, 4], target: 'tile', type: 'aoe', power: 125, radius: 1, trapPower: 125,
      special: 'shikamaruKunai', strip: 'shikamaru_attack', anim: 'attack', sound: 'synth_kunai', color: '#f0c060',
      fx: { id: 'fx_fireball', size: 230, yOff: -4, impactMs: 60, shake: 7 },
    },
    shikamaru_shadow: {
      name: '影子模仿术', desc: '结印让影子沿指定方向直线延伸3格：命中首个敌人后与其影子相连4回合（每回合消耗4点查克拉）。期间该敌人无法自主行动与攻击，且移动随鹿丸镜像同步：横向连接时鹿丸左右移动敌人反向、上下移动敌人同向；纵向连接时鹿丸上下移动敌人反向、左右移动敌人同向。若敌人对应路径有障碍，鹿丸也无法朝该处移动；连接期间鹿丸可移动、普攻与使用一技能。',
      cost: 16, cd: 3, range: [1, 3], target: 'tile', type: 'aoe', power: 0, shadowTurns: 4, drainPerTurn: 4,
      cutin: 'cutin_shikamaru_shadow', special: 'shadowImitate', strip: 'shikamaru_cast', anim: 'cast', sound: 'synth_genjutsu', color: '#8a9a8c',
    },
    shikamaru_expand: {
      name: '影子扩张术', desc: '将影子从脚下向四周扩张为菱形范围（上下左右各2格，共13格）并渐渐染黑：范围内的敌人全部被影子禁锢无法行动；维持期间鹿丸自身也无法行动并保持结印，持续3回合（每回合消耗6点查克拉），期间可主动「解除影子扩张术」或「跳过行动」。',
      cost: 14, cd: 3, range: [0, 0], target: 'self', type: 'aoe', power: 0, radius: 2, diamond: true, expandTurns: 3, drainPerTurn: 6,
      special: 'shadowExpand', strip: 'shikamaru_cast', anim: 'cast', sound: 'synth_genjutsu', color: '#7a8a8c',
    },
    shikamaru_ult: {
      name: '奥义·影缝之术', desc: '【奥义】仅当鹿丸正与敌人影子相连时可用：从被连接目标脚下的影子中刺出数根黑色尖刺贯穿敌人，将其禁锢3回合并每回合持续扣血（每回合55%伤害）；即使期间影子模仿术连接到期也仍保持连接以维持影缝，影缝结束后解除连接。期间鹿丸不可行动并保持结印，可主动「解除影缝之术」。',
      cost: 32, cd: 3, range: [0, 0], target: 'self', type: 'aoe', power: 0, radius: 0, stitchTurns: 3, stitchPower: 55,
      isUlt: true, cutin: 'cutin_shikamaru', special: 'shadowStitch', strip: 'shikamaru_cast', anim: 'cast', sound: 'sfx_slam', color: '#c8d8c0',
    },

    /* ---------- 犬冢牙 & 赤丸 ---------- */
    kiba_basic: {
      name: '忍法·兽爪连击', desc: '牙挥爪三段连击（三爪分别结算，合计 100% 伤害，出伤时机对应动作条）。敌人同时处于牙与兽人分身的普攻范围时，任一方普攻，另一方立即追击连击（60% 威力，不消耗行动）。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 100, hitWeights: [34, 33, 33],
      strip: 'kiba_combo', anim: 'attack', sound: 'synth_slash', color: '#e0c090', fx: { proc: 'slash', color: '#f2dcae', size: 140 },
    },
    kiba_tonga: {
      name: '忍法·通牙', desc: '牙高速旋转，沿指定方向突进贯穿最多 4 格：旋转身形碾过路径上的所有敌人（每段 145% 伤害），队友不会阻挡突进；到终点停下，若终点有敌人则再往前一格并将其撞开，避免重叠。若敌人同时处于牙与兽人分身的一技能范围，技能变为「忍法·牙通牙」——两人同时突进该敌人（185% 威力）并触发奥义特写。',
      cost: 16, cd: 2, range: [1, 4], target: 'tile', type: 'attack', power: 145, tankRange: 4,
      special: 'kibaTonga', duoName: '忍法·牙通牙', duoPower: 185,
      strip: 'kiba_skill1', animDash: true, sound: 'synth_slash', color: '#f0d79a',
      cutin: 'cutin_kiba', fx: { proc: 'slash', color: '#ffe9b0', size: 160, shake: 4 },
    },
    kiba_form: {
      name: '忍法·四脚之术', desc: '牙四肢着地进入四脚架势，脚下泛起蓝色查克拉：3 回合内移动力 +2（可与疾风等叠加）。',
      cost: 10, cd: 3, range: [0, 0], target: 'self', type: 'selfbuff', power: 0, formTurns: 3,
      special: 'kibaForm', strip: 'kiba_skill2', anim: 'cast', sound: 'synth_buff', color: '#7fd8ff',
      fx: { id: 'fx_buff', size: 110, tint: '#5fd0ff', yOff: 0 },
    },
    kiba_smoke: {
      name: '烟雾弹', desc: '牙向 4 格内指定位置扔出烟雾弹，爆炸后在落点 2 格菱形范围释放浓烟，持续 3 回合：处于烟雾中的敌人防御力降低 30%。手鞠等风遁忍术可将烟雾一口吹散。',
      cost: 12, cd: 3, range: [1, 4], target: 'tile', type: 'special', power: 0, radius: 2, smokeTurns: 3, smokeDefDown: 0.3,
      special: 'kibaSmoke', strip: 'kiba_skill3', anim: 'cast', sound: 'synth_smoke', color: '#b0b0b8',
      fx: { id: 'fx_smoke', size: 180, impactMs: 360 },
    },

    /* ---------- 日向雏田（2026-12-20 新增可操作角色；不善战斗，性能偏弱、仅 3 技能） ---------- */
    hinata_basic: {
      name: '八卦掌·推掌', desc: '向前方施展柔拳推掌：近身单段 90% 伤害。',
      cost: 0, cd: 0, range: [1, 1], target: 'enemy', type: 'attack', power: 90,
      strip: 'hinata_attack', anim: 'attack', sound: 'synth_slash', color: '#d8c8f0',
      fx: { proc: 'slash', color: '#eee0ff', size: 120 },
    },
    hinata_heal: {
      name: '掌仙术', desc: '为 2 格内一名队友（或自己）恢复 (28 + 45%攻击) 生命，并解除灼烧与中毒；开启白眼后能看清脉络，治疗量额外 +12 并追加 15% 攻击。',
      cost: 12, cd: 1, range: [0, 2], target: 'ally', type: 'heal', heal: 28, healRatio: 0.45,
      byakuganHealBonus: 12, byakuganHealRatio: 0.15, cleanseBurn: true, cleansePoison: true,
      strip: 'hinata_cast', anim: 'cast', sound: 'synth_heal', color: '#6fe08a',
      fx: { id: 'fx_heal', size: 150, yOff: -4, impactMs: 240 },
    },
    hinata_byakugan: {
      name: '白眼·开', desc: '原地结印开启白眼：3 回合内闪避率 +35%、暴击率 +40%；期间「掌仙术」因看清脉络而提升治疗效果。',
      cost: 10, cd: 3, range: [0, 0], target: 'self', type: 'buff',
      buffs: [{ type: 'byakugan', turns: 3 }, { type: 'dodge', value: 35, turns: 3 }, { type: 'critUp', value: 40, turns: 3 }],
      strip: 'hinata_cast', anim: 'cast', sound: 'synth_buff', color: '#c8d4ff',
      fxSelf: { id: 'fx_buff', size: 150, yOff: -8, impactMs: 220 },
      aiPriority: 32, aiRange: 6,
    },

    /* ---------- 油女志乃（寄坏虫 · 虫群战术） ---------- */
    shino_basic: {
      name: '秘术·虫咬', desc: '志乃驱使寄坏虫朝指定方向扑咬，覆盖正前方连续 2 格（同行或同列），对范围内所有敌人各造成 82% 伤害；点击相邻或第 2 格指定方向。命中的敌人都被附上「寄坏虫」持续 4 回合：寄生期间每回合开始时被吸取少量查克拉（4 点）。',
      cost: 0, cd: 0, range: [1, 2], target: 'tile', type: 'attack', power: 82, biteRange: 2,
      special: 'shinoBite', strip: 'shino_attack', anim: 'attack', sound: 'synth_slash', color: '#d0c8a0',
      statusOnHit: { type: 'badBug', turns: 4, drain: 4 }, statusOnHitAll: true,
      fx: { proc: 'slash', color: '#d8d8b0', size: 120 },
    },
    shino_clone: {
      name: '秘术·虫分身', desc: '志乃结印（白边闪烁）在相邻空格召唤 1 个虫分身，召唤当回合即可行动。虫分身可像本体一样自由移动与普通攻击；一旦被攻击就化为飞虫散开，并对周围 1 格内所有敌人造成 55% 伤害。虫分身不算真正的同伴。',
      cost: 12, cd: 3, range: [0, 0], target: 'self', type: 'summon', special: 'shinoClone',
      cloneDef: 'shino_clone', summonCount: 1, cloneBusy: '虫分身仍在场上', summonNoTile: '周围没有空位放置虫分身',
      scatterPower: 55, scatterRadius: 1, aiPriority: 26, aiRange: 6,
      strip: 'shino_cast', anim: 'cast', sound: 'synth_clone2', color: '#d8d0a8',
    },
    shino_bugs: {
      name: '秘术·唤虫', desc: '志乃抬手召唤寄坏虫群：在自身相邻的两处位置各召唤一团虫群；若敌人已被「寄坏虫」寄生，则优先直接在其所在格召唤（不足两团时仍从自身相邻补足）。虫群持续 4 回合，每回合结束时向最近敌人自由飘移 1 格且不挤占格子（可与人同格）；同格敌人每回合开始时受到 38% 伤害，并被吸取 4 点查克拉转给志乃。场上最多同时存在 2 团虫群。',
      cost: 14, cd: 3, range: [0, 0], target: 'self', type: 'special', special: 'shinoBugs',
      swarmTurns: 4, swarmMax: 2, swarmPower: 38, swarmDrain: 4, summonNoTile: '周围没有可以汇聚虫群的位置',
      strip: 'shino_skill1', anim: 'cast', sound: 'synth_clone', color: '#d8c890',
    },
    shino_bugbite: {
      name: '秘术·虫噬', desc: '【需寄坏虫】仅当场上存在被「寄坏虫」寄生的敌人时可发动（触发奥义特写）：所有带寄坏虫的敌人被黑色虫群粒子慢慢覆盖全身彻底包裹，本回合与下回合无法行动，并立刻被扣除大量查克拉（上限的 40% + 12，至少 20 点）。',
      cost: 16, cd: 3, range: [0, 0], target: 'self', type: 'special', special: 'shinoBugbite', cutin: 'cutin_shino',
      wrapTurns: 2, drainRatio: 0.4, drainFlat: 12, drainMin: 20,
      strip: 'shino_cast', anim: 'cast', sound: 'synth_genjutsu', color: '#b8b090',
    },
    shino_ult: {
      name: '奥义·秘术·虫龙卷', desc: '【奥义】志乃在 4 格内指定位置卷起由密密麻麻的寄坏虫组成的龙卷：对目标格上的敌人造成 210% 高额伤害；龙卷旋转片刻后爆炸，对目标周围 1 格（3×3）内所有敌人再造成 95% 伤害（共两段）。若场上有虫群，每团虫群所在格也会同时爆发虫龙卷，对周围 1 格内敌人造成 110% 伤害并消耗该虫群。',
      cost: 32, cd: 3, range: [1, 4], target: 'tile', type: 'aoe', power: 210, blastPower: 95, swarmPower: 110, radius: 1, special: 'shinoUlt',
      isUlt: true, cutin: 'cutin_shino_ult', strip: 'shino_cast', anim: 'cast', sound: 'synth_oodama', color: '#b8b498',
    },

    /* ---------- 猿飞日斩 / 三代目火影（第五章 屋顶决战） ---------- */
    hokage_basic: {
      name: '体术·金刚如意棒', desc: '通灵猿魔化作金刚如意棒横扫：射程1-2，造成115%伤害，不消耗查克拉。',
      cost: 0, cd: 0, range: [1, 2], target: 'enemy', type: 'attack', power: 115,
      anim: 'attack', sound: 'synth_slash', color: '#e8c060',
      fx: { proc: 'slash', color: '#ffe3a0', size: 150, shake: 3 },
    },
    hokage_fireball: {
      name: '火遁·豪火球之术', desc: '喷吐豪火球轰击3格内区域：范围1内敌人受到130%伤害并灼烧2回合。',
      cost: 16, cd: 1, range: [2, 3], target: 'tile', type: 'aoe', power: 130, radius: 1,
      statusOnHit: { type: 'burn', value: 6, turns: 2 },
      anim: 'cast', sound: 'synth_fire', color: '#ff8a3c',
      fx: { id: 'fx_fireball', size: 260, yOff: -4, impactMs: 60 },
    },
    hokage_wall: {
      name: '土遁·土流壁', desc: '在2格内空地筑起一道土墙（生命 60 · 防御 12）：占据该格，阻挡双方通行；土墙可被任意一方的攻击破坏。',
      cost: 10, cd: 2, range: [1, 2], target: 'wall', type: 'wall',
      wallHp: 60, wallDef: 12, wallName: '土流壁', wallSprite: 'fx_wall',
      anim: 'cast', sound: 'sfx_slam', color: '#d9a45c',
      fx: { id: 'fx_earth_wall', size: 122, dx: 2, yOff: -4, impactMs: 610 },
      wallBreakFx: { id: 'fx_wall_break', size: 168, yOff: -1, dx: 0 },
    },
    hokage_enma: {
      name: '通灵·猿魔', desc: '召唤猿魔挥动金刚如意棒猛击：射程1-2，造成170%伤害并击退1格，暴击率+10%。',
      cost: 18, cd: 2, range: [1, 2], target: 'enemy', type: 'attack', power: 170, critBonus: 10, knockback: 1,
      anim: 'attack', sound: 'sfx_slam', color: '#e8a04a',
      fx: { id: 'fx_slam', size: 205, yOff: 0, impactMs: 330, shake: 8 },
    },
    hokage_ult: {
      name: '奥义·尸鬼封尽', desc: '【奥义】以自身灵魂为代价结印，召唤死神之手抓向敌人：造成280%伤害，无视50%防御。',
      cost: 40, cd: 4, range: [1, 3], target: 'enemy', type: 'attack', power: 280, ignoreDef: 0.5,
      isUlt: true, special: 'shikiFujin', anim: 'cast', sound: 'synth_genjutsu', color: '#b98cff',
      fx: { id: 'fx_genjutsu', size: 320, shake: 14, impactMs: 420 },
    },
  };

  /* ============================ UNITS ============================ */
  const UNIT_DEFS = {
    naruto: {
      key: 'naruto', name: '漩涡鸣人', title: '木叶的吊车尾', role: '爆发 · 前排',
      hp: 150, atk: 26, def: 11, move: 4, crit: 10, chakra: 48, maxChakra: 100, regen: 12,
      skills: ['n_basic', 'n_clone', 'n_combo', 'n_oodama'],
      sprite: { idle: 'naruto_idle', move: 'naruto_move', hurt: 'naruto_hurt', attack: 'naruto_basic', cast: 'naruto_cast', lowHp: 'naruto_low', faint: 'naruto_faint' },
      scale: 2.0, portrait: 'naruto', color: '#ff9a3c',
      quote: '说到做到，这就是我的忍道！',
    },
    sasuke: {
      key: 'sasuke', name: '宇智波佐助', title: '复仇的写轮眼', role: '雷遁 · 暴击',
      hp: 104, atk: 29, def: 9, move: 4, crit: 20, chakra: 38, maxChakra: 84, regen: 10,
      skills: ['s_basic', 's_shishi', 's_fireball', 's_sharingan', 's_ult'],
      sprite: { idle: 'sasuke_idle', move: 'sasuke_move', hurt: 'sasuke_hurt', attack: 'sasuke_attack', cast: 'sasuke_cast' },
      scale: 2.0, portrait: 'sasuke', color: '#7f9bff',
      quote: '哼，吊车尾的。别拖我后腿。',
    },
    kakashi: {
      key: 'kakashi', name: '旗木卡卡西', title: '拷贝忍者', role: '全能 · 守护',
      hp: 112, atk: 27, def: 12, move: 4, crit: 15, chakra: 40, maxChakra: 88, regen: 11,
      skills: ['k_basic', 'k_fireball', 'k_dragon', 'k_wall', 'k_ult'],
      sprite: { idle: 'kakashi_idle', move: 'kakashi_move', hurt: 'kakashi_hurt', attack: 'kakashi_attack', cast: 'kakashi_cast' },
      scale: 2.0, portrait: 'kakashi', color: '#a8dd82',
      quote: '嘛……总之，先认真起来吧。',
    },
    sakura: {
      key: 'sakura', name: '春野樱', title: '第七班的医疗忍者', role: '医疗 · 怪力',
      hp: 106, atk: 23, def: 10, move: 4, crit: 12, chakra: 42, maxChakra: 92, regen: 12,
      skills: ['sa_basic', 'sa_heal', 'sa_punch', 'sa_baigo', 'sa_ult'],
      sprite: { idle: 'sakura_idle', move: 'sakura_move', hurt: 'sakura_hurt', attack: 'sakura_basic', cast: 'sakura_heal' },
      scale: 2.0, portrait: 'sakura', color: '#ff8fb5',
      quote: '别小看医疗忍者！',
    },

    neji: {
      key: 'neji', name: '日向宁次', title: '日向分家的天才', role: '柔拳 · 控制',
      hp: 108, atk: 27, def: 11, move: 4, crit: 15, chakra: 40, maxChakra: 88, regen: 11,
      skills: ['neji_basic', 'neji_kaiten', 'neji_byakugan', 'neji_ult'],
      sprite: { idle: 'neji_idle', move: 'neji_move', hurt: 'neji_hurt', attack: 'neji_attack', cast: 'neji_cast', lowHp: 'neji_low', faint: 'neji_faint' },
      scale: 2.0, portrait: 'neji', color: '#b8c8ff',
      quote: '命运……是可以靠自己的双手改变的。',
    },

    /* 影分身（由鸣人的「影分身之术」召唤，不是初始单位） */
    clone: {
      key: 'clone', name: '鸣人分身', title: '影分身之术', role: '分身', isClone: true,
      hp: 1, atk: 24, def: 8, move: 4, crit: 10, chakra: 40, maxChakra: 40, regen: 0,
      basic: 'n_basic', skills: ['n_basic'],
      sprite: { idle: 'naruto_idle', move: 'naruto_move', hurt: 'naruto_hurt', attack: 'naruto_basic', cast: 'naruto_cast', lowHp: 'naruto_low', faint: 'naruto_faint' },
      scale: 2.0, portrait: 'naruto', color: '#ffd166',
      quote: '和本体一样能打！……大概。',
    },

    /* 水分身（由再不斩的「水分身」召唤，参考影分身效果；水花特效 + 蓝色水之分身） */
    zabuza_clone: {
      key: 'zabuza_clone', name: '水分身', title: '水分身之术', role: '分身', isClone: true, isWaterClone: true, cloneLabel: '水分身',
      hp: 1, atk: 25, def: 12, move: 4, crit: 8, skills: ['e_slash', 'zabuza_prison'], basic: 'e_slash',
      sprite: { idle: 'zabuza_idle', move: 'zabuza_move', hurt: 'zabuza_hurt', attack: 'zabuza_attack', cast: 'zabuza_clone_cast' },
      scale: 2.0, portrait: 'zabuza', color: '#5fc8ff',
      quote: '水与雾一样，没有固定的形状。',
    },

    /* 剧情用完整水分身（第一章第二场战斗）：与再不斩本体同血量/属性，除「水分身」外继承本体全部技能；
       不会一击被打散（isClone=false，isStoryClone 仅用于演出水花消散），仅在本段剧情使用，不影响普通水分身 */
    zabuza_clone_story: {
      key: 'zabuza_clone_story', name: '水分身', title: '再不斩的水分身', role: '水分身', isWaterClone: true, isStoryClone: true, cloneLabel: '水分身',
      hp: 172, atk: 28, def: 13, move: 4, crit: 8,
      skills: ['e_slash', 'zabuza_slash', 'zabuza_prison', 'zabuza_dragon', 'zabuza_mist'], basic: 'e_slash',
      sprite: { idle: 'zabuza_idle', move: 'zabuza_move', hurt: 'zabuza_hurt', attack: 'zabuza_attack', cast: 'zabuza_dragon' },
      scale: 2.0, portrait: 'zabuza', color: '#5fc8ff',
      quote: '水与雾一样，没有固定的形状。',
    },

    /* 练习模式木桩人偶（生命无限、不会行动也不会反击，不会死亡） */
    training_dummy: {
      key: 'training_dummy', name: '木桩人偶', title: '练习用 · 生命无限', role: '木桩', isDummy: true,
      hp: 99999, atk: 0, def: 8, move: 0, crit: 0, skills: [],
      sprite: { idle: 'training_dummy' }, scale: 2.0, portrait: 'training_dummy', color: '#d8a45c',
      quote: '……（沉默地承受一切忍术的木桩）',
    },

    /* 音忍三人组（中忍考试篇 · 练习模式反派可操作角色） */
    zaku: {
      key: 'zaku', name: '萨克·镫', title: '音忍 · 风压', role: '风遁 · 压制',
      hp: 98, atk: 26, def: 10, move: 4, crit: 12, chakra: 38, maxChakra: 84, regen: 10,
      skills: ['zaku_basic', 'zaku_zan', 'zaku_guard', 'zaku_ult'],
      sprite: { idle: 'zaku_idle', move: 'zaku_move', hurt: 'zaku_hurt', attack: 'zaku_attack', cast: 'zaku_cast', faint: 'zaku_faint' },
      scale: 2.0, portrait: 'zaku', color: '#a8e06a',
      quote: '风压所及，寸步难行！',
    },
    dosu: {
      key: 'dosu', name: '多斯·砧', title: '音忍三人组之首', role: '音遁 · 破甲',
      hp: 108, atk: 27, def: 11, move: 4, crit: 14, chakra: 40, maxChakra: 88, regen: 11,
      skills: ['dosu_basic', 'dosu_kyoumei', 'dosu_resonance', 'dosu_ult'],
      sprite: { idle: 'dosu_idle', move: 'dosu_move', hurt: 'dosu_hurt', attack: 'dosu_attack', cast: 'dosu_charge', faint: 'dosu_faint' },
      scale: 2.0, portrait: 'dosu', color: '#b9a6ff',
      quote: '声音会告诉我，你的一切弱点。',
    },
    kin: {
      key: 'kin', name: '金·槌', title: '音忍 · 铃音幻术', role: '千本 · 控制',
      hp: 94, atk: 24, def: 9, move: 4, crit: 14, chakra: 40, maxChakra: 88, regen: 11,
      skills: ['kin_basic', 'kin_senbon', 'kin_bell', 'kin_ult'],
      sprite: { idle: 'kin_idle', move: 'kin_move', hurt: 'kin_hurt', attack: 'kin_attack', cast: 'kin_cast', faint: 'kin_faint' },
      scale: 2.0, portrait: 'kin', color: '#ffe08a',
      quote: '听到了吗？这是你倒下的铃声。',
    },

    /* 砂隐：手鞠 / 勘九郎 / 乌鸦傀儡（中忍考试篇 · 练习模式可操作） */
    temari: {
      key: 'temari', name: '手鞠', title: '砂隐的镰鼬', role: '风遁 · 范围',
      hp: 104, atk: 27, def: 10, move: 4, crit: 15, chakra: 40, maxChakra: 88, regen: 11,
      skills: ['temari_basic', 'temari_tornado', 'temari_gust', 'temari_ult'],
      sprite: { idle: 'temari_idle', move: 'temari_move', hurt: 'temari_hurt', attack: 'temari_attack', cast: 'temari_skill' },
      scale: 2.0, portrait: 'temari', color: '#8fe8d0',
      quote: '风会替我撕开一切。',
    },
    kankuro: {
      key: 'kankuro', name: '勘九郎', title: '砂隐的傀儡师', role: '傀儡 · 禁锢',
      hp: 108, atk: 25, def: 10, move: 4, crit: 12, chakra: 40, maxChakra: 88, regen: 11,
      skills: ['kankuro_basic', 'kankuro_kuroari'], autoPuppet: 'karasu',
      sprite: { idle: 'kankuro_idle', move: 'kankuro_move', hurt: 'kankuro_hurt', attack: 'kankuro_attack', cast: 'kankuro_skill' },
      scale: 2.0, portrait: 'kankuro', color: '#e0c8a0',
      quote: '好戏才刚开始——黑蚁！',
    },
    karasu: {
      key: 'karasu', name: '傀儡·乌鸦', title: '勘九郎的乌鸦傀儡', role: '傀儡 · 毒针', isPuppet: true, puppetOf: 'kankuro',
      hp: 116, atk: 26, def: 10, move: 4, crit: 12, chakra: 0, maxChakra: 0, regen: 0,
      basic: 'karasu_basic', skills: ['karasu_basic', 'karasu_needle', 'karasu_ult'],
      sprite: { idle: 'karasu_idle', move: 'karasu_move', hurt: 'karasu_idle', attack: 'karasu_attack', cast: 'karasu_skill' },
      scale: 2.0, portrait: 'karasu', color: '#c8a8d8',
      quote: '……（无声的傀儡）',
    },
    /* 砂隐：我爱罗（常态：砂之盾/暴走；尾兽化：守鹤之盾强化/攻击提升/反噬） */
    gaara: {
      key: 'gaara', name: '我爱罗', title: '砂隐的人柱力', role: '砂遁 · 护盾',
      hp: 190, atk: 28, def: 13, move: 4, crit: 10, chakra: 42, maxChakra: 92, regen: 12,
      skills: ['gaara_basic', 'gaara_coffin', 'gaara_shuriken', 'gaara_shield', 'gaara_ult'],
      passive: 'sand_guard',
      sprite: { idle: 'gaara_idle', move: 'gaara_move', hurt: 'gaara_hurt', attack: 'gaara_attack', cast: 'gaara_cast' },
      scale: 2.0, portrait: 'gaara', color: '#e8c98a',
      quote: '砂子，会保护我……也会埋葬你。',
    },
    gaara_beast: {
      key: 'gaara_beast', name: '我爱罗·尾兽化', title: '一尾守鹤之力', role: '砂遁 · 暴走',
      hp: 240, atk: 30, def: 14, move: 4, crit: 12, chakra: 44, maxChakra: 96, regen: 12,
      skills: ['gaara_basic', 'gaara_coffin', 'gaara_shuriken', 'gaara_shield', 'gaara_ult'],
      passive: 'shukaku_guard', atkMul: 1.25,
      sprite: { idle: 'gaara_beast_idle', move: 'gaara_beast_move', hurt: 'gaara_beast_hurt', attack: 'gaara_beast_attack', cast: 'gaara_beast_cast' },
      scale: 2.0, portrait: 'gaara_beast', color: '#d9a05a',
      quote: '守鹤……把力量借给我！',
    },
    /* 第五章 前篇：我爱罗的砂分身（由脚本在最终战开场召唤 2 个；不设 isClone，不会被一击秒杀，可普攻/砂手里剑） */
    gaara_sand_clone: {
      key: 'gaara_sand_clone', name: '砂分身', title: '我爱罗的砂之分身', role: '砂遁 · 分身',
      hp: 180, atk: 26, def: 11, move: 4, crit: 10, chakra: 40, maxChakra: 80, regen: 12,
      skills: ['gaara_basic', 'gaara_shuriken'],
      sprite: { idle: 'gaara_beast_idle', move: 'gaara_beast_move', hurt: 'gaara_beast_hurt', attack: 'gaara_beast_attack', cast: 'gaara_beast_cast' },
      scale: 2.0, portrait: 'gaara', color: '#d9b06a',
      quote: '……砂之分身。',
    },
    /* 木叶：李洛克（体术 · 八门遁甲；移动距离 6 高于其他角色） */
    lee: {
      key: 'lee', name: '李洛克', title: '木叶的苍蓝猛兽', role: '体术 · 八门',
      hp: 108, atk: 28, def: 10, move: 6, crit: 16, chakra: 40, maxChakra: 88, regen: 11,
      critExtraAction: true,
      skills: ['lee_basic', 'lee_whirlwind', 'lee_shippu', 'lee_gate', 'lee_ult'],
      sprite: { idle: 'lee_idle', move: 'lee_move', hurt: 'lee_hurt', attack: 'lee_attack', cast: 'lee_cast' },
      scale: 2.0, portrait: 'lee', color: '#8fe08a',
      quote: '青春！燃烧吧！',
    },
    /* 木叶：山中井野（第十班 · 心转身之术） */
    ino: {
      key: 'ino', name: '山中井野', title: '第十班 · 心转身之术', role: '幻术 · 控制',
      hp: 100, atk: 25, def: 9, move: 4, crit: 13, chakra: 40, maxChakra: 90, regen: 11,
      skills: ['ino_basic', 'ino_flower', 'ino_heart', 'ino_ult'],
      sprite: { idle: 'ino_idle', move: 'ino_move', hurt: 'ino_hurt', attack: 'ino_attack', cast: 'ino_cast', coma: 'ino_coma', faint: 'ino_faint' },
      scale: 2.0, portrait: 'ino', color: '#f0d098',
      quote: '我的心，就交给你了！',
    },
    /* 木叶：秋道丁次（坦克 · 倍化之术；血量 180，移动 3 略低于其他角色） */
    choji: {
      key: 'choji', name: '秋道丁次', title: '第十班 · 倍化之术', role: '体术 · 坦克',
      hp: 180, atk: 25, def: 13, move: 3, crit: 8, chakra: 38, maxChakra: 86, regen: 10,
      skills: ['choji_basic', 'choji_giant', 'choji_palm', 'choji_pill', 'choji_ult'],
      sprite: { idle: 'choji_idle', move: 'choji_move', hurt: 'choji_hurt', attack: 'choji_attack', cast: 'choji_skill1', giant: 'choji_giant', shrink: 'choji_shrink' },
      scale: 2.0, portrait: 'choji', color: '#f0b46a',
      quote: '不管多重的担子，我都扛得住！',
    },
    /* 木叶：奈良鹿丸（影子秘术：影子模仿术 / 影子扩张术 / 影缝之术） */
    shikamaru: {
      key: 'shikamaru', name: '奈良鹿丸', title: '第十班 · 影子秘术', role: '影遁 · 控制',
      hp: 104, atk: 26, def: 10, move: 4, crit: 13, chakra: 38, maxChakra: 88, regen: 11,
      skills: ['shikamaru_basic', 'shikamaru_kunai', 'shikamaru_shadow', 'shikamaru_expand', 'shikamaru_ult'],
      sprite: { idle: 'shikamaru_idle', move: 'shikamaru_move', hurt: 'shikamaru_hurt', attack: 'shikamaru_attack', cast: 'shikamaru_cast' },
      scale: 2.0, portrait: 'shikamaru', color: '#a8c8a0',
      quote: '麻烦死了……那就速战速决吧。',
    },

    /* 犬冢牙：登场时自动召唤赤丸并用变身术化为「兽人分身」（性能与牙完全相同） */
    kiba: {
      key: 'kiba', name: '犬冢牙', title: '第八班 · 犬冢一族', role: '突进 · 协同',
      hp: 112, atk: 27, def: 10, move: 4, crit: 15, chakra: 38, maxChakra: 86, regen: 10,
      skills: ['kiba_basic', 'kiba_tonga', 'kiba_form', 'kiba_smoke'],
      sprite: { idle: 'kiba_idle', move: 'kiba_move', hurt: 'kiba_hurt', attack: 'kiba_combo', cast: 'kiba_skill2' },
      scale: 2.0, portrait: 'kiba', color: '#c8b098', cloneDef: 'kiba_clone', autoSummon: true,
      quote: '赤丸，上吧！我们可是最佳搭档。',
    },
    /* 兽人分身：赤丸变身而成，性能与牙完全一致，可用牙全部技能（登场召唤，非影分身） */
    kiba_clone: {
      key: 'kiba_clone', name: '兽人分身', title: '赤丸 · 变身之术', role: '分身 · 协同', isClone: true, isKibaClone: true, cloneLabel: '兽人分身',
      hp: 112, atk: 27, def: 10, move: 4, crit: 15, chakra: 38, maxChakra: 86, regen: 10,
      skills: ['kiba_basic', 'kiba_tonga', 'kiba_form', 'kiba_smoke'], basic: 'kiba_basic',
      sprite: { idle: 'kiba_idle', move: 'kiba_move', hurt: 'kiba_hurt', attack: 'kiba_combo', cast: 'kiba_skill2' },
      scale: 2.0, portrait: 'kiba', color: '#b8a888',
      quote: '汪！（赤丸变成了牙的样子）',
    },

    /* 日向雏田：不善战斗的柔拳/医疗角色，基础属性与技能数都偏弱 */
    hinata: {
      key: 'hinata', name: '日向雏田', title: '第八班 · 白眼', role: '医疗 · 柔拳',
      hp: 94, atk: 19, def: 8, move: 3, crit: 10, chakra: 42, maxChakra: 92, regen: 12,
      skills: ['hinata_basic', 'hinata_heal', 'hinata_byakugan'],
      sprite: { idle: 'hinata_idle', move: 'hinata_move', hurt: 'hinata_hurt', attack: 'hinata_attack', cast: 'hinata_cast', lowHp: 'hinata_low', faint: 'hinata_faint' },
      scale: 2.0, portrait: 'hinata', color: '#c8b8e0',
      quote: '我……我也会努力的，鸣人君！',
    },

    /* 油女志乃：寄坏虫与虫群战术（普攻寄生 / 虫分身 / 唤虫 / 虫噬 / 虫龙卷） */
    shino: {
      key: 'shino', name: '油女志乃', title: '第八班 · 寄坏虫', role: '控场 · 寄生',
      hp: 108, atk: 25, def: 10, move: 4, crit: 12, chakra: 40, maxChakra: 88, regen: 11,
      skills: ['shino_basic', 'shino_clone', 'shino_bugs', 'shino_bugbite', 'shino_ult'],
      sprite: { idle: 'shino_idle', move: 'shino_move', hurt: 'shino_hurt', attack: 'shino_attack', cast: 'shino_cast', lowHp: 'shino_low', faint: 'shino_faint' },
      scale: 2.0, portrait: 'shino', color: '#a8b8a8',
      quote: '……交给我吧。虫子们，上。',
    },
    /* 虫分身：由寄坏虫聚成的分身，可自由移动与普攻；被攻击即化为飞虫散开并伤害周围敌人（非影分身，一击即散） */
    shino_clone: {
      key: 'shino_clone', name: '虫分身', title: '寄坏虫 · 虫分身', role: '分身 · 诱饵', isClone: true, cloneLabel: '虫分身',
      hp: 1, atk: 25, def: 10, move: 4, crit: 12, chakra: 0, maxChakra: 0, regen: 0,
      skills: ['shino_basic'], basic: 'shino_basic',
      sprite: { idle: 'shino_idle', move: 'shino_move', hurt: 'shino_hurt', attack: 'shino_attack', cast: 'shino_cast', lowHp: 'shino_low', faint: 'shino_faint' },
      scale: 2.0, portrait: 'shino', color: '#a8b8a8',
      quote: '……不过是虫子聚成的分身罢了。',
    },

    /* 第四章 草忍伪装·大蛇丸（简化技能组首领） */
    orochimaru_grass: {
      key: 'orochimaru_grass', name: '大蛇丸', title: '草忍伪装 · 首领', role: '首领', isBoss: true,
      hp: 150, atk: 27, def: 11, move: 4, crit: 12, poisonImmune: true,
      skills: ['oro_g_snake', 'oro_g_sword', 'oro_g_summon'],
      sprite: { idle: 'orochimaru_idle', move: 'orochimaru_move', hurt: 'orochimaru_hurt', attack: 'orochimaru_attack', cast: 'orochimaru_cast' },
      scale: 2.0, portrait: 'orochimaru', color: '#c98aff',
      quote: '呵呵呵……佐助君，你的眼睛，我收下了。',
    },
    /* 第五章 砂隐首领·我爱罗（沿用常态技能组，标记为首领） */
    gaara_boss: {
      key: 'gaara_boss', name: '我爱罗', title: '砂隐的人柱力 · 首领', role: '首领', isBoss: true,
      hp: 190, atk: 28, def: 13, move: 4, crit: 10, chakra: 42, maxChakra: 92, regen: 12,
      skills: ['gaara_basic', 'gaara_coffin', 'gaara_shuriken', 'gaara_shield', 'gaara_ult'],
      passive: 'sand_guard',
      sprite: { idle: 'gaara_idle', move: 'gaara_move', hurt: 'gaara_hurt', attack: 'gaara_attack', cast: 'gaara_cast' },
      scale: 2.0, portrait: 'gaara', color: '#e8c98a',
      quote: '……妈妈告诉我，杀了你们……才能证明我的存在。',
    },

    /* enemies */
    mist_ninja: {
      key: 'mist_ninja', name: '雾隐忍者', title: '雾中之刃', role: '近战',
      hp: 64, atk: 21, def: 9, move: 4, crit: 5, skills: ['e_slash', 'e_kunai', 'sound_slash'],
      sprite: { idle: 'mist_ninja_idle', move: 'mist_ninja_move', hurt: 'mist_ninja_hurt', attack: 'mist_ninja_attack' },
      scale: 2.0, portrait: 'mist_ninja', color: '#7fd0d8', teleport: true,
    },
    sound_ninja: {
      key: 'sound_ninja', name: '音忍', title: '大蛇丸的棋子', role: '近战',
      hp: 76, atk: 23, def: 10, move: 4, crit: 5, skills: ['e_slash', 'e_kunai', 'sound_slash'],
      sprite: { idle: 'sound_ninja_idle', move: 'sound_ninja_move', hurt: 'sound_ninja_hurt', attack: 'sound_ninja_attack' },
      scale: 2.0, portrait: 'sound_ninja', color: '#c59bff',
    },
    /* 第三章第一场对手：复用音忍小兵素材（动作条/立绘/头像），数值略微增强 + 查克拉夺取技能 */
    yoroi: {
      key: 'yoroi', name: '赤胴铠', title: '音忍 · 查克拉吸收', role: '近战 · 吸查',
      hp: 104, atk: 26, def: 12, move: 4, crit: 6, chakra: 26, maxChakra: 60,
      skills: ['e_slash', 'yoroi_drain', 'sound_slash'],
      sprite: { idle: 'sound_ninja_idle', move: 'sound_ninja_move', hurt: 'sound_ninja_hurt', attack: 'sound_ninja_attack' },
      scale: 2.0, portrait: 'sound_ninja', color: '#c59bff',
      quote: '你的查克拉，我收下了。',
    },
    /* 第四章主考官·不知火玄间（剧情登场单位：瞬身到场宣布比赛结果 / 下一场选手，比赛开始前瞬身离场） */
    genma: {
      key: 'genma', name: '不知火玄间', title: '正式赛主考官', role: '主考官', isStoryNpc: true,
      hp: 100, atk: 20, def: 8, move: 3, crit: 5, skills: ['s_basic'],
      sprite: { idle: 'genma_idle', move: 'genma_idle', hurt: 'genma_idle', attack: 'genma_idle', cast: 'genma_idle' },
      scale: 2.0, portrait: 'genma', color: '#a8c8b8',
      quote: '规则很简单：一对一，直到一方倒下或认输。',
    },
    haku: {
      key: 'haku', name: '白', title: '雾中之雪', role: '冰遁 · 远程', isBoss: false,
      hp: 100, atk: 24, def: 10, move: 4, crit: 10, skills: ['haku_needles', 'haku_ice'],
      sprite: { idle: 'haku_idle', move: 'haku_move', hurt: 'haku_hurt', attack: 'haku_attack', cast: 'haku_cast' },
      scale: 2.0, portrait: 'haku', color: '#9fe6ff',
      quote: '这座桥，不会让你们通过。',
    },
    zabuza: {
      key: 'zabuza', name: '桃地再不斩', title: '雾隐的鬼人', role: '首领', isBoss: true,
      hp: 172, atk: 28, def: 13, move: 4, crit: 8,
      skills: ['e_slash', 'zabuza_slash', 'zabuza_prison', 'zabuza_clone', 'zabuza_dragon', 'zabuza_mist'],
      sprite: { idle: 'zabuza_idle', move: 'zabuza_move', hurt: 'zabuza_hurt', attack: 'zabuza_attack', cast: 'zabuza_dragon' },
      scale: 2.0, portrait: 'zabuza', color: '#ff6f61', cloneDef: 'zabuza_clone',
      quote: '雾隐的斩首大刀，正好缺几道缺口。',
    },
    kabuto: {
      key: 'kabuto', name: '药师兜', title: '大蛇丸的右手', role: '医疗 · 幻术', isBoss: false,
      hp: 122, atk: 25, def: 11, move: 3, crit: 5,
      skills: ['kabuto_scalpel', 'e_kunai', 'kabuto_heal', 'kabuto_genjutsu'],
      sprite: { idle: 'kabuto' }, scale: 2.0, portrait: 'kabuto', color: '#b9a6ff',
      quote: '别小看医疗忍者的知识。',
    },
    orochimaru: {
      key: 'orochimaru', name: '大蛇丸', title: '传说中的三忍', role: '首领', isBoss: true,
      hp: 235, atk: 33, def: 15, move: 4, crit: 10,
      skills: ['oro_basic', 'oro_slash', 'oro_manda', 'oro_ult'],
      sprite: { idle: 'orochimaru_idle', move: 'orochimaru_move', hurt: 'orochimaru_hurt', attack: 'orochimaru_attack', cast: 'orochimaru_cast' },
      scale: 2.0, portrait: 'orochimaru', color: '#c98aff',
      quote: '呵呵呵……让我看看你还有几分本事。',
    },
    hokage: {
      key: 'hokage', name: '猿飞日斩', title: '三代目火影', role: '火影 · 教授', isBoss: false,
      hp: 200, atk: 31, def: 14, move: 4, crit: 12, chakra: 44, maxChakra: 96, regen: 12,
      skills: ['hokage_basic', 'hokage_fireball', 'hokage_wall', 'hokage_enma', 'hokage_ult'],
      sprite: { idle: 'hokage_idle', move: 'hokage_idle', hurt: 'hokage_idle', attack: 'hokage_idle', cast: 'hokage_idle' },
      scale: 2.0, portrait: 'hokage', color: '#e8c060',
      quote: '只要我还站在这里，火之意志就不会熄灭。',
    },
    kisame: {
      key: 'kisame', name: '干柿鬼鲛', title: '晓 · 雾隐的怪鱼', role: '重装', isBoss: false,
      hp: 200, atk: 31, def: 17, move: 3, crit: 6,
      skills: ['e_slash', 'kisame_slash', 'kisame_water'],
      sprite: { idle: 'kisame' }, scale: 2.0, portrait: 'kisame', color: '#69b8ff',
      quote: '鲛肌可是很久没吃饱了。',
    },
    itachi: {
      key: 'itachi', name: '宇智波鼬', title: '晓 · 写轮眼', role: '最终首领', isBoss: true,
      hp: 282, atk: 33, def: 17, move: 4, crit: 15,
      skills: ['itachi_basic', 'itachi_fireball', 'itachi_amaterasu', 'itachi_tsukuyomi', 'itachi_susanoo'],
      sprite: { idle: 'itachi_idle', move: 'itachi_move', hurt: 'itachi_hurt', attack: 'itachi_attack', cast: 'itachi_tsukuyomi' },
      scale: 2.0, portrait: 'itachi', color: '#ff5d5d',
      quote: '你还是那么弱，佐助。',
    },
  };

  /* ============================ CHAPTERS ============================ */
  const CHAPTERS = [
    {
      id: 1, numeral: '第一章', name: '雾中大桥', subtitle: '波之国 · 雾隐的伏击', difficulty: 1,
      desc: '护送途中的鸣门大桥上，雾隐忍者设下埋伏。卡卡西假死试探敌情，再不斩与白先后现身，第七班迎来首次生死之战。',
      objective: '完成基础指引，击退雾隐忍者',
      map: [
        'R G G G W W W W G G G R',
        'G G F G W W W W G F G G',
        'G F G G B B B B G G F G',
        'P P P P B B B B P P P G',
        'G F G G B B B B G G F G',
        'G G F G W W W W G F G G',
        'R G G G W W W W G G G R',
        'G G G G W W W W G G F G',
        'R F G G W W W W G G G R',
      ],
      heroes: [
        { key: 'naruto', x: 2, y: 3 }, { key: 'sasuke', x: 1, y: 3 }, { key: 'sakura', x: 0, y: 4 },
      ],
      enemies: [
        { key: 'mist_ninja', x: 5, y: 3, mods: { hp: 36, atk: 5, def: 2 } },
        { key: 'mist_ninja', x: 5, y: 4, mods: { hp: 36, atk: 5, def: 2 } },
      ],
      /* 第一章时期暂时未掌握的技能不开放（后续章节移除该限制即可恢复完整技能组） */
      heroSkills: {
        naruto: ['n_basic', 'n_clone', 'n_combo'],
        sasuke: ['s_basic', 's_shishi', 's_fireball', 's_sharingan'],
      },
      heroBonus: {}, bgm: 'bgm_battle', theme: 'mist', intro: 'ch1_pre', outro: 'ch1_after',
      props: [{ type: 'lantern', x: 3, y: 2 }, { type: 'lantern', x: 8, y: 2 }, { type: 'banner', x: 11, y: 2 }],
      /* 第一章剧情脚本（battle.js 内由 scriptId 'ch1_ambush' 驱动：基础指引 → 卡卡西增援 → 浓雾水牢+水分身 → 白登场 → 决战） */
      script: 'ch1_ambush',
      tutorial: {
        steps: [
          { id: 'select', title: '选择人物', text: '点击任意一名我方忍者（鸣人 / 佐助 / 小樱）', hint: '左键点击场上闪光的我方单位' },
          { id: 'move', title: '移动', text: '点击蓝色格子，移动到敌人附近', hint: '蓝色格子为可移动范围 · 点击自身原地行动' },
          { id: 'attack', title: '攻击', text: '点击下方忍术按钮，再点击高亮显示的敌人发动攻击', hint: '数字键 1-5 也可选择忍术 · 右键取消' },
        ],
      },
    },
    {
      id: 2, numeral: '第二章', name: '死亡森林', subtitle: '中忍考试 · 蛇影潜伏', difficulty: 2,
      desc: '死亡森林（第44演习场）浓雾弥漫：伪装成草忍首领的大蛇丸突然袭击第七班，随后音忍三人众奉命追杀佐助。李洛克与第十班先后驰援，两场生死战接连展开。',
      objective: '第一场：击败伪装草忍的大蛇丸与三名音忍',
      map: [
        'F F G G M M G G F F F G',
        'F G G M M G G G G F G F',
        'G G G G M G G G F G G G',
        'G F G G G G G G G G F G',
        'G F G W W B B W W G F G',
        'G G G G G B B G G G G G',
        'G G F G G G G G M M G G',
        'G G F G G M M G M G G F',
        'F F G G G M G G G G F F',
      ],
      heroes: [
        { key: 'naruto', x: 1, y: 2 }, { key: 'sasuke', x: 1, y: 4 }, { key: 'sakura', x: 1, y: 6 },
      ],
      /* 第一场：草忍首领伪装的大蛇丸 + 3 名音忍杂兵 */
      enemies: [
        { key: 'orochimaru_grass', x: 9, y: 3 },
        { key: 'sound_ninja', x: 10, y: 2, mods: { hp: -18, atk: -6, def: -3 } },
        { key: 'sound_ninja', x: 8, y: 1, mods: { hp: -18, atk: -6, def: -3 } },
        { key: 'sound_ninja', x: 10, y: 5, mods: { hp: -18, atk: -6, def: -3 } },
      ],
      /* 本章全程鸣人/佐助尚未掌握螺旋丸与千鸟，沿用第一章技能组 */
      heroSkills: {
        naruto: ['n_basic', 'n_clone', 'n_combo'],
        sasuke: ['s_basic', 's_shishi', 's_fireball', 's_sharingan'],
      },
      heroBonus: {},
      bgm: 'bgm_battle', theme: 'death_forest', intro: 'ch2_pre', outro: 'ch2_after',
      preBg: 'scene_death_forest', postBg: 'scene_death_forest',
      props: [{ type: 'banner', x: 4, y: 1 }, { type: 'lantern', x: 1, y: 8 }, { type: 'lantern', x: 10, y: 0 }],
      /* 第二章剧情脚本（battle.js 内由 scriptId 'ch2_death_forest' 驱动）：
         第一场草忍袭击 → 结算+咒印剧情+切背景 → 第二场小樱对三人众（李洛克增援）
         → 若败则第十班救场满血重置三人众 → 第三场三人组 → 胜利后鸣人佐助苏醒剧情 */
      script: 'ch2_death_forest',
    },
    {
      id: 3, numeral: '第三章', name: '预选赛', subtitle: '中忍考试 · 塔底的一对一', difficulty: 3,
      desc: '通过死亡森林的忍者在中央高塔集结。由于通关人数远超名额，月光疾风宣布加赛一对一淘汰预选赛：佐助、鹿丸、鸣人相继登场；其后三场不受玩家操控的剧情对决决定最终名额。',
      objective: '第一场：佐助仅以体术击败赤胴铠',
      /* 两层竞技场（16×12，渲染时整体缩放 0.75 适配战斗面板）：
         一楼中央 12×9 石砖比武场（S，唯一可移动范围，x=2..13 / y=2..10，减伤 10%）；
         外围二楼木地板观众回廊（D，木地板看台，不可通行，纯装饰）；
         上方 / 左侧 / 右侧为带高大窗面的深灰石墙建筑（R）与暗红帷幕、暗红旗幡，
         右侧 y=4..9 为装饰铁栅水渠（W），底边 row11 为前景看台 + 栏杆。 */
      map: [
        'R R R R R R R R R R R R R R R R',
        'R D D D D D D D D D D D D D D R',
        'R D S S S S S S S S S S S S D R',
        'R D S S S S S S S S S S S S D R',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D R',
        'D D D D D D D D D D D D D D D D',
      ],
      /* 一对一预选赛：初始只上场第一场的佐助与赤胴铠，后续对阵由 ch3_prelims 脚本清场后重新生成 */
      heroes: [{ key: 'sasuke', x: 6, y: 6 }],
      enemies: [{ key: 'yoroi', x: 9, y: 6 }],
      heroBonus: {},
      /* 第三章起佐助的一技能由「体术连段」升级为「狮子连弹」；本场忌惮咒印，再限制为普攻 + 一技能（纯体术） */
      storyTier: 3,
      heroSkillSwaps: { sasuke: { s_shishi: 's_lion' } },
      /* 鸣人暂时不开放奥义·螺旋丸（剧情上尚未掌握；多重影分身之术由通关奖励/剧情进度注入，白名单需同时保留新旧两个 ID） */
      heroSkills: { sasuke: ['s_basic', 's_lion'], naruto: ['n_basic', 'n_clone', 'n_clone_multi', 'n_combo'] },
      bgm: 'bgm_battle', theme: 'prelim', intro: 'ch3_pre', outro: 'ch3_after',
      preBg: 'scene_prelim_hall', postBg: 'scene_prelim_hall',
      props: [{ type: 'prelim_flag', x: 1, y: 1 }, { type: 'prelim_flag', x: 14, y: 1 }, { type: 'prelim_flag', x: 1, y: 11 }, { type: 'prelim_flag', x: 14, y: 11 }],
      /* 第三章剧情脚本（battle.js 内由 scriptId 'ch3_prelims' 驱动）：
         第一场 佐助 VS 赤胴铠（玩家操佐助，仅体术）→ 结算 → 第二场 鹿丸 VS 金（玩家操鹿丸）→ 结算
         → 第三场 鸣人 VS 牙（玩家操鸣人）→ 结算 → 三场剧情表演战（小樱VS井野 / 宁次VS雏田 / 小李VS我爱罗）→ 通关 */
      script: 'ch3_prelims',
    },
    {
      id: 4, numeral: '第四章', name: '正式赛', subtitle: '中忍考试 · 命运的决赛场', difficulty: 4,
      desc: '中忍考试正式赛开幕，鸣人、鹿丸、佐助相继登场；我爱罗的沙球与木叶崩溃计划让决赛失控。',
      objective: '第一场：操控鸣人击败日向宁次',
      /* 沿用第三章 16×12 两层竞技场地图（同一会场） */
      map: [
        'R R R R R R R R R R R R R R R R',
        'R D D D D D D D D D D D D D D R',
        'R D S S S S S S S S S S S S D R',
        'R D S S S S S S S S S S S S D R',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D W',
        'R D S S S S S S S S S S S S D R',
        'D D D D D D D D D D D D D D D D',
      ],
      /* 第一场：鸣人 VS 宁次（后续场次由 ch4_finals 脚本清场后重新生成） */
      heroes: [{ key: 'naruto', x: 6, y: 6 }],
      enemies: [{ key: 'neji', x: 9, y: 6 }],
      heroBonus: {},
      /* 第四章全程佐助强制使用「黑装束」皮肤（剧情/战斗/对话立绘）；黑装束通关第四章后解锁为可选皮肤 */
      skins: { sasuke: 'black' },
      storyTier: 4,
      heroSkillSwaps: { sasuke: { s_shishi: 's_lion' } },
      /* 鸣人暂时不开放奥义·螺旋丸（剧情上尚未掌握；多重影分身之术由通关奖励/剧情进度注入，白名单需同时保留新旧两个 ID） */
      heroSkills: { naruto: ['n_basic', 'n_clone', 'n_clone_multi', 'n_combo'] },
      bgm: 'bgm_battle', theme: 'prelim', intro: 'ch4_pre', outro: 'ch4_after',
      preBg: 'scene_exam_arena', postBg: 'scene_konoha_crush',
      props: [{ type: 'prelim_flag', x: 1, y: 1 }, { type: 'prelim_flag', x: 14, y: 1 }, { type: 'prelim_flag', x: 1, y: 11 }, { type: 'prelim_flag', x: 14, y: 11 }],
      /* 第四章剧情脚本（battle.js 内由 scriptId 'ch4_finals' 驱动）：
         第一场 鸣人 VS 宁次 → 结算 → 换场剧情（佐助vs我爱罗延期 / 勘九郎弃权 / 鸣人推鹿丸入场）
         → 第四场 鹿丸 VS 手鞠（取得优势后因查克拉不足认输）→ 佐助迟到与卡卡西瞬身登场 → 第二场 佐助 VS 我爱罗
         → 我爱罗半血以下沙球变身（全技能仅1伤害，唯千鸟可破防）→ 千鸟命中 → 解除沙球露出半尾兽化 → 马基催促 / 木叶崩溃开始
         → 手鞠勘九郎白烟入场 → 砂隐三人瞬身消失 → 本章结束 */
      script: 'ch4_finals',
    },
    {
      id: 5, numeral: '第五章', name: '木叶崩溃 · 前篇', subtitle: '砂隐追击 · 森林决战', difficulty: 5,
      desc: '会场大乱，佐助孤身追击带走我爱罗的砂隐三人；志乃、鸣人与小樱相继赶到，森林中的追击战就此展开。',
      objective: '森林追击：佐助与志乃迎战勘九郎、手鞠',
      bossName: '我爱罗·尾兽化',
      /* 森林追击 12×9：G 草地 / F 森林（无水域，便于三场连续战斗与演出走位） */
      map: [
        'F G G G G G G G G G G F',
        'F G G G G F F G G G G F',
        'G G F G G G G G F G G G',
        'G G G G G G G G G G F G',
        'G F G G G G G G G G G G',
        'G G G G G G G G G G G G',
        'G G F G G G G G G F G G',
        'F G G G G F F G G G G F',
        'F G G G G G G G G G G F',
      ],
      /* 第一战：佐助 VS 勘九郎 & 手鞠；志乃在列表内供章节卡展示/模拟，实际战斗开场由 initStory 暂时移出，战斗开始后脚本再加入 */
      heroes: [{ key: 'sasuke', x: 2, y: 5 }, { key: 'shino', x: 4, y: 6 }],
      enemies: [{ key: 'kankuro', x: 8, y: 3 }, { key: 'temari', x: 9, y: 5 }],
      heroBonus: {},
      skins: { sasuke: 'black' },
      storyTier: 5,
      /* 鸣人暂不开放螺旋丸奥义（延续第三/四章剧情限制；多重影分身升级位保留） */
      heroSkills: { naruto: ['n_basic', 'n_clone', 'n_clone_multi', 'n_combo'] },
      bgm: 'bgm_battle', theme: 'death_forest', intro: 'ch5a_pre', outro: 'ch5a_after',
      preBg: 'scene_konoha_crush', postBg: 'scene_rooftop_duel',
      props: [],
      /* 第五章前篇剧情脚本（battle.js 内由 scriptId 'ch5a_forest' 驱动）：
         章前舞台：会场骚乱 → 卡卡西让鸣人/小樱支援 → 森林追上勘九郎手鞠
         第一战 佐助+志乃 VS 勘九郎+手鞠 → 断后/瞬身/帕克对话
         → 第二战 佐助 VS 半尾兽化我爱罗（剧情必败）→ 小樱治疗满血
         → 最终战 鸣人+小樱+佐助 VS 半尾兽化我爱罗+2 砂分身
         → 假寐之术 / 鸣人瞬移一拳揍醒 / 我爱罗被感化 → 章后转屋顶大蛇丸 */
      script: 'ch5a_forest',
    },
    {
      id: 6, numeral: '第六章', name: '木叶崩溃 · 后篇', subtitle: '火之意志 · 屋顶决战', difficulty: 5,
      desc: '屋顶之上，紫色结界将三代目火影与大蛇丸困于其中，师徒二人的最后一战就此展开。',
      objective: '屋顶决战：操控三代目火影迎战大蛇丸',
      /* 屋顶决战 12×9：外圈 R 为紫色结界屏障（不可通行），内侧 S 为火影大楼屋顶瓦面 */
      map: [
        'R R R R R R R R R R R R',
        'R S S S S S S S S S S R',
        'R S S S S S S S S S S R',
        'R S S S S S S S S S S R',
        'R S S S S S S S S S S R',
        'R S S S S S S S S S S R',
        'R S S S S S S S S S S R',
        'R S S S S S S S S S S R',
        'R R R R R R R R R R R R',
      ],
      heroes: [{ key: 'hokage', x: 4, y: 5 }],
      enemies: [{ key: 'orochimaru', x: 7, y: 5 }],
      heroBonus: {},
      bgm: 'bgm_boss', theme: 'rooftop', intro: 'ch5_pre', outro: 'ch5_after',
      preBg: 'scene_rooftop_duel', postBg: 'scene_rooftop_duel',
      props: [],
      /* 第六章（原第五章）剧情脚本（battle.js 内由 scriptId 'ch5_rooftop' 驱动）：
         玩家操控三代目火影在屋顶结界内与大蛇丸单挑；大蛇丸半血触发师徒对话；
         击败（压至 1 血）后进入「尸鬼封尽」收尾演出 → 结界消散 → 章后对话 → 结局 */
      script: 'ch5_rooftop',
    },
  ];

  /* ============================ CAST / CUTINS ============================ */
  const CAST = {
    narrator: { name: '', color: '#e8d9b0', side: 'center' },
    naruto: { name: '漩涡鸣人', title: '木叶的吊车尾', portrait: 'naruto', color: '#ff9a3c', side: 'left' },
    sasuke: { name: '宇智波佐助', title: '复仇的写轮眼', portrait: 'sasuke', color: '#7f9bff', side: 'left' },
    sakura: { name: '春野樱', title: '第七班的医疗忍者', portrait: 'sakura', color: '#ff8fb5', side: 'left' },
    kakashi: { name: '旗木卡卡西', title: '拷贝忍者', portrait: 'kakashi', color: '#a8dd82', side: 'left' },
    neji: { name: '日向宁次', title: '日向分家的天才', portrait: 'neji', color: '#b8c8ff', side: 'left' },
    zabuza: { name: '桃地再不斩', title: '雾隐的鬼人', portrait: 'zabuza', color: '#ff6f61', side: 'right' },
    haku: { name: '白', title: '雾中之雪', portrait: 'haku', color: '#9fe6ff', side: 'right' },
    orochimaru: { name: '大蛇丸', title: '传说中的三忍', portrait: 'orochimaru', color: '#c98aff', side: 'right' },
    kabuto: { name: '药师兜', title: '中忍考试 · 资深考生', portrait: 'kabuto', color: '#b9a6ff', side: 'right' },
    itachi: { name: '宇智波鼬', title: '晓 · 写轮眼', portrait: 'itachi', color: '#ff5d5d', side: 'right' },
    kisame: { name: '干柿鬼鲛', title: '晓 · 雾隐的怪鱼', portrait: 'kisame', color: '#69b8ff', side: 'right' },
    zaku: { name: '萨克·镫', title: '音忍 · 风压', portrait: 'zaku', color: '#a8e06a', side: 'right' },
    dosu: { name: '多斯·砧', title: '音忍三人组之首', portrait: 'dosu', color: '#b9a6ff', side: 'right' },
    kin: { name: '金·槌', title: '音忍 · 铃音幻术', portrait: 'kin', color: '#ffe08a', side: 'right' },
    temari: { name: '手鞠', title: '砂隐的镰鼬', portrait: 'temari', color: '#8fe8d0', side: 'right' },
    kankuro: { name: '勘九郎', title: '砂隐的傀儡师', portrait: 'kankuro', color: '#e0c8a0', side: 'right' },
    gaara: { name: '我爱罗', title: '砂隐的人柱力', portrait: 'gaara', color: '#e8c98a', side: 'right' },
    gaara_beast: { name: '我爱罗·尾兽化', title: '一尾守鹤之力', portrait: 'gaara_beast', color: '#d9a05a', side: 'right' },
    lee: { name: '李洛克', title: '木叶的苍蓝猛兽', portrait: 'lee', color: '#8fe08a', side: 'left' },
    karasu: { name: '傀儡·乌鸦', title: '勘九郎的乌鸦傀儡', portrait: 'karasu', color: '#c8a8d8', side: 'right' },
    hokage: { name: '猿飞日斩', title: '三代目火影', portrait: 'hokage', color: '#e8c060', side: 'left' },
    pakkun: { name: '帕克', title: '旗木卡卡西的忍犬', portrait: 'pakkun', color: '#d8a878', side: 'left' },
    ibiki: { name: '森乃伊比喜', title: '第一场主考官', portrait: 'ibiki', color: '#b8b0d8', side: 'right' },
    anko: { name: '御手洗红豆', title: '死亡森林主考官', portrait: 'anko', color: '#d8a0c0', side: 'right' },
    genma: { name: '不知火玄间', title: '预选赛协考官', portrait: 'genma', color: '#a8c8b8', side: 'right' },
    hayate: { name: '月光疾风', title: '预选赛主考官', portrait: 'hayate', color: '#b8c8d8', side: 'right' },
    guy: { name: '迈特凯', title: '木叶的苍蓝猛兽', portrait: 'guy', color: '#8fe08a', side: 'left' },
    maki: { name: '马基', title: '砂隐上忍', portrait: 'maki', color: '#d8b070', side: 'right' },
    choji: { name: '秋道丁次', title: '第十班 · 倍化之术', portrait: 'choji', color: '#d8a878', side: 'left' },
    tenten: { name: '天天', title: '第三班 · 忍具操控', portrait: 'tenten', color: '#f0b8b0', side: 'left' },
    shikamaru: { name: '奈良鹿丸', title: '第十班 · 影子秘术', portrait: 'shikamaru', color: '#a8c8a0', side: 'left' },
    ino: { name: '山中井野', title: '第十班 · 心转身之术', portrait: 'ino', color: '#f0d098', side: 'left' },
    shino: { name: '油女志乃', title: '第八班 · 寄坏虫', portrait: 'shino', color: '#a8b8a8', side: 'left' },
    kiba: { name: '犬冢牙 & 赤丸', title: '第八班 · 兽人分身', portrait: 'kiba', color: '#c8b098', side: 'left' },
    hinata: { name: '日向雏田', title: '第八班 · 白眼', portrait: 'hinata', color: '#c8b8e0', side: 'left' },
    yoroi: { name: '赤胴铠', title: '音忍 · 查克拉吸收', portrait: 'sound_ninja', color: '#c59bff', side: 'right' },
    sasuke_black: { name: '宇智波佐助', title: '复仇的写轮眼', portrait: 'sasuke_black', color: '#7f9bff', side: 'left' },
    anbu1: { name: '暗部忍者', title: '木叶暗部', portrait: 'anbu1', color: '#9aa8c8', side: 'right' },
    anbu2: { name: '暗部忍者', title: '木叶暗部', portrait: 'anbu2', color: '#9aa8c8', side: 'right' },
  };

  const CUTINS = {
    cutin_rasengan: { name: '螺旋丸', user: '漩涡鸣人', color: '#3fa9ff', theme: '#061c3d' },
    cutin_chidori: { name: '奥义 · 千鸟', user: '宇智波佐助', color: '#59c8ff', theme: '#081428' },
    cutin_chidori_black: { name: '奥义 · 千鸟', user: '宇智波佐助', color: '#59c8ff', theme: '#081428' },
    cutin_sharingan_black: { name: '写轮眼·开', user: '宇智波佐助', color: '#ff5a5a', theme: '#1a0608' },
    cutin_raikiri: { name: '奥义 · 雷切', user: '旗木卡卡西', color: '#9fe8ff', theme: '#0c1a16' },
    cutin_sakura: { name: '奥义 · 双重精神·怪力冲击', user: '春野樱', color: '#ff6fa5', theme: '#320b1d' },
    cutin_mangekyo: { name: '万花筒写轮眼 · 月读', user: '宇智波鼬', color: '#ff4040', theme: '#100309', eye: true },
    cutin_snake: { name: '奥义·通灵术·万蛇', user: '大蛇丸', color: '#c26bd9', theme: '#150a20', wide: true },
    cutin_neji: { name: '奥义·八卦六十四掌', user: '日向宁次', color: '#9fd8ff', theme: '#0a1428' },
    cutin_zaku: { name: '奥义·裂空冲', user: '萨克·镫', color: '#cfe8a0', theme: '#12220e' },
    cutin_dosu: { name: '奥义·响鸣穿·裂空', user: '多斯·砧', color: '#cdb8ff', theme: '#140e26' },
    cutin_kin: { name: '奥义·魔幻铃音', user: '金·槌', color: '#ffe9a8', theme: '#241a08' },
    cutin_temari: { name: '奥义·风遁·大镰鼬', user: '手鞠', color: '#9fe8d8', theme: '#0a1e1a' },
    cutin_kankuro: { name: '傀儡术·黑蚁', user: '勘九郎', color: '#e0c8a0', theme: '#16101e' },
    cutin_karasu: { name: '奥义·鸦羽乱舞', user: '傀儡·乌鸦', color: '#ffb8a8', theme: '#1c0e12' },
    cutin_gaara: { name: '奥义·沙暴送葬', user: '我爱罗', color: '#e8c98a', theme: '#1e1608' },
    cutin_gaara_beast: { name: '奥义·沙暴送葬', user: '我爱罗·尾兽化', color: '#e8b06a', theme: '#261306' },
    cutin_lee: { name: '奥义·表莲华', user: '李洛克', color: '#8fe08a', theme: '#0e2212' },
    cutin_lee_rin: { name: '奥义·里莲华', user: '李洛克', color: '#ffc46a', theme: '#241206' },
    cutin_ino: { name: '奥义 · 心转身之术', user: '山中井野', color: '#c9a0ff', theme: '#160a2a' },
    cutin_choji: { name: '奥义 · 肉弹战车', user: '秋道丁次', color: '#ffb04a', theme: '#2a1508' },
    cutin_shikamaru: { name: '秘术 · 影缝之术', user: '奈良鹿丸', color: '#a8c8a0', theme: '#0c1a10' },
    cutin_shikamaru_shadow: { name: '秘术 · 影子模仿术', user: '奈良鹿丸', color: '#a8c8a0', theme: '#0c1a10' },
    cutin_kiba: { name: '奥义 · 忍法·牙通牙', user: '犬冢牙 & 赤丸', color: '#f0d79a', theme: '#241a08', wide: true },
    cutin_shino: { name: '秘术 · 虫噬', user: '油女志乃', color: '#c8c8a8', theme: '#12140c' },
    cutin_shino_ult: { name: '奥义 · 秘术·虫龙卷', user: '油女志乃', color: '#d8d0a8', theme: '#14120a' },
  };

  /* ============================ STORY ============================ */
  const DIALOGUES = {
    intro: [
      { who: 'narrator', text: '木叶村外，第七班接下了组队以来的第一次护送任务——护送桥梁建设者达兹纳先生返回波之国。' },
      { who: 'naruto', text: '护送任务？包在我身上！说不定路上还能遇到厉害的对手呢！' },
      { who: 'sasuke', text: '哼，吊车尾的。连苦无都握不稳的家伙，别拖后腿就行。' },
      { who: 'sakura', text: '你们两个别吵啦！卡卡西老师说过，这次任务路途遥远，一定要听指挥！' },
      { who: 'kakashi', text: '嘛嘛——总之，雾隐的忍者可能已经盯上了那座桥。第七班，出发。' },
      { who: 'naruto', text: '放心吧！不管来多少敌人，我都会保护好大家的！' },
    ],
    ch1_pre: [
      { who: 'narrator', text: '波之国·鸣门大桥。海面忽然升起浓雾，转眼间吞没了桥面，能见度不足十步。' },
      { who: 'kakashi', text: '……大家停下。雾里有杀气——是雾隐的忍者。' },
      { who: 'narrator', text: '话音未落，两道黑影从雾中疾射而出，苦无直取卡卡西！' },
      { who: 'sakura', text: '卡卡西老师——！！' },
      { who: 'narrator', text: '卡卡西倒在血泊之中，一动不动。两名雾隐忍者缓缓逼近第七班。' },
      { who: 'sasuke', text: '可恶……被埋伏了！别慌，先解决眼前的敌人！' },
      { who: 'naruto', text: '竟敢对卡卡西老师下手……不可原谅！' },
      { who: 'narrator', text: '（基础指引：按照画面提示完成选择人物、移动与攻击，即可继续剧情。）' },
    ],
    ch1_kakashi_reveal: [
      { who: 'narrator', text: '砰——一阵白烟在战场上炸开。本应倒下的卡卡西，竟毫发无伤地出现在众人面前！' },
      { who: 'sakura', text: '卡卡西老师？！你、你不是已经……' },
      { who: 'naruto', text: '太好了！我就知道老师没那么容易死！' },
      { who: 'kakashi', text: '嘛，别大惊小怪的。刚才倒下的只是替身术留下的木桩而已。' },
      { who: 'kakashi', text: '在摸清对手的人数和实力之前，先假装被击倒——这样他们才会放松警惕、露出破绽。' },
      { who: 'sasuke', text: '……原来如此。不愧是卡卡西老师。' },
      { who: 'kakashi', text: '好了，试探到此为止。既然知道对手只是这种程度——第七班，认真上吧！' },
    ],
    ch1_zabuza_enter: [
      { who: 'narrator', text: '最后一名雾隐忍者倒下。可是浓雾非但没有散去，反而越来越浓，整座桥都被吞没。' },
      { who: 'narrator', text: '一个高大的身影踏雾而来，肩上扛着巨大的斩首大刀——雾隐的鬼人，桃地再不斩。' },
      { who: 'zabuza', text: '哼，两个废物，连几个小鬼都收拾不了。……不过，那边的银发忍者倒还有两下子。' },
      { who: 'kakashi', text: '桃地再不斩……雾隐的鬼人。大家别放松，这家伙和刚才的杂兵完全不同。' },
      { who: 'narrator', text: '再不斩瞬间结印，桥下的水流骤然腾起，在卡卡西周身凝成一颗旋转的水球！' },
    ],
    ch1_water_prison: [
      { who: 'kakashi', text: '呜……动不了……这是……水牢术！' },
      { who: 'zabuza', text: '只要我维持这个水牢，你就别想动弹。接下来——水分身！' },
    ],
    ch1_clone_enter: [
      { who: 'narrator', text: '水面翻涌，另一个再不斩从水中走出，握紧斩首大刀，朝第七班逼来。' },
      { who: 'naruto', text: '卡卡西老师被困住了……！' },
      { who: 'sakura', text: '必须先打倒那个水分身，才能救出老师！' },
      { who: 'sasuke', text: '水分身和本体拥有相同的实力，而且没那么容易一击打散。大家小心！' },
      { who: 'narrator', text: '（第二场战斗：击败再不斩的水分身，救出卡卡西！）' },
    ],
    ch1_prison_break: [
      { who: 'narrator', text: '水分身在查克拉的冲击下化作一滩清水。与此同时，困住卡卡西的水球“哗啦”一声崩散！' },
      { who: 'kakashi', text: '呼……得救了。干得漂亮，第七班，看来你们确实成长了。' },
      { who: 'zabuza', text: '哦？居然能打散我的水分身……看来我小看你们了。' },
      { who: 'kakashi', text: '再不斩，你的对手是我。' },
      { who: 'zabuza', text: '哼……有意思。那就让我亲自来会会你们！' },
    ],
    ch1_haku_enter: [
      { who: 'narrator', text: '一阵轻雾在桥的另一端散开，一个戴着面具的身影悄然出现在再不斩身旁。' },
      { who: 'haku', text: '再不斩先生，我来助您一臂之力。' },
      { who: 'zabuza', text: '哼……多管闲事，白。不过，现在确实不是逞强的时候。' },
      { who: 'haku', text: '这座桥……不会让你们通过的。' },
      { who: 'sakura', text: '又来了一个帮手……大家小心！' },
      { who: 'naruto', text: '不管来几个，我们都一起打飞！上吧！' },
      { who: 'kakashi', text: '那就是他的同伴吗……大家注意配合，别分散！' },
      { who: 'narrator', text: '（最终决战：击败桃地再不斩与白！）' },
    ],
    ch1_after: [
      { who: 'narrator', text: '浓雾渐渐散去，再不斩与白倒在桥面上，斩首大刀插在一旁。' },
      { who: 'zabuza', text: '哼……输给一群小鬼。……白，我们走。' },
      { who: 'haku', text: '再不斩先生……您没事就好。' },
      { who: 'naruto', text: '站住！等等——' },
      { who: 'kakashi', text: '嘛，让他们走吧。比起这个，你们三个这次的表现，我都看在眼里。' },
      { who: 'kakashi', text: '面对雾隐的埋伏没有退缩，在绝境中互相掩护，还击败了再不斩的水分身，并与他本人和白正面交锋……你们确实成长了不少。' },
      { who: 'sasuke', text: '哼，这种程度的敌人，还不足以让我们停下脚步。' },
      { who: 'sakura', text: '太好了……我们真的做到了！' },
      { who: 'naruto', text: '嘿嘿，那当然！我可是要成为火影的人！' },
      { who: 'kakashi', text: '……看来，是时候让你们参加中忍考试了。回去以后，我会向火影大人推荐你们。' },
      { who: 'narrator', text: '波之国的战斗落下了帷幕。而在木叶的方向，中忍考试的战鼓即将擂响——' },
      { who: 'narrator', text: '【第一章 完 · 中忍考试篇 待续】' },
    ],
    /* ---------- 第二章 · 中忍考试第一场 笔试（章前引入剧情） ---------- */
    exam_pre: [
      { who: 'narrator', bg: 'scene_written_exam', text: '中忍考试第一场——笔试。考场设在木叶忍者学校的一间教室里，夕阳透过窗棂洒在一张张课桌上。' },
      { who: 'narrator', bg: 'scene_written_exam', text: '应试的忍者们陆续落座。讲台前，脸上带着狰狞伤疤的特别上忍——森乃伊比喜，缓缓扫视全场。' },
      { who: 'ibiki', bg: 'scene_written_exam', text: '规则很简单。不许作弊——被我们发现作弊五次，立刻取消考试资格。' },
      { who: 'ibiki', bg: 'scene_written_exam', text: '不过，答不出来也没关系。真正决定去留的，是最后那道「第十题」。……那么，笔试现在开始。' },
      { who: 'naruto', bg: 'scene_written_exam', text: '嘿嘿，笔试而已！……等等，这都是些什么怪题啊！？' },
      { who: 'sasuke', bg: 'scene_written_exam', text: '哼，这些题根本不是靠学过的知识能答出来的——只能想办法把答案弄到手。' },
      { who: 'sakura', bg: 'scene_written_exam', text: '大家小心！只要偷看的时候别被监考发现，就能从别的考生那里得到答案……！' },
      { who: 'narrator', bg: 'scene_written_exam', text: '（先跟着引导熟悉一下笔试的操作吧，引导阶段不会开始计时。）' },
    ],
    /* ---------- 第二章 · 死亡森林 ---------- */
    ch2_pre: [
      { who: 'narrator', bg: 'scene_death_forest', text: '第一场笔试结束，第二场考试在死亡森林（第44演习场）展开。红豆站在入口处，笑意里藏着一丝冷峻。' },
      { who: 'anko', bg: 'scene_death_forest', text: '欢迎来到死亡森林！规则只有一条——带着天地卷轴，活着到达中央高塔。期限五天，途中有的是想抢卷轴的人。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '卷轴而已，看我的！我可是要成为火影的男人！' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '少大意。这片森林里的杀气，和之前完全不是一个档次。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '大家别分散！佐助君的查克拉……好像有点不稳定。' },
      { who: 'narrator', bg: 'scene_death_forest', text: '话音未落，一个戴着草忍斗笠的身影拦住了去路。那双眼睛，藏着蛇一般的阴冷。' },
      { who: 'orochimaru', bg: 'scene_death_forest', text: '哦？是第七班啊。把卷轴交出来，我可以留你们一条命。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '草忍的家伙也敢打我们的主意？上吧，佐助、小樱！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '（第一场战斗：击败伪装成草忍首领的大蛇丸与三名音忍杂兵！）' },
    ],
    /* 第一场胜利结算后：切换剧情背景，大蛇丸感叹佐助→施咒→离去，鸣人重伤昏迷、佐助高烧昏迷 */
    ch2_curse: [
      { who: 'narrator', bg: 'scene_death_forest', text: '草忍的伪装在查克拉冲击下碎裂，露出了那张苍白而熟悉的面孔。音忍杂兵四散倒地，林间一片死寂。' },
      { who: 'orochimaru', bg: 'scene_death_forest', text: '佐助君……不愧是宇智波一族的天才。那双写轮眼，果然名不虚传。' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '你……到底是什么人？刚才的力量，根本不是什么草忍……' },
      { who: 'orochimaru', bg: 'scene_death_forest', text: '大蛇丸。记住这个名字。你的身体和那双眼睛，我都很中意。' },
      { who: 'narrator', bg: 'scene_death_forest', text: '大蛇丸的身影骤然逼近，指尖划过佐助的脖颈，留下三道勾玉状的黑色印记。' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '唔……这是什么……烧起来了……!!!' },
      { who: 'orochimaru', bg: 'scene_death_forest', text: '这是「咒印」。它会侵蚀你的身体，也会在危急之时赐予你力量。好好享受吧，宇智波的末裔。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '佐助——！！别装作没事的样子！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '大蛇丸化作一阵黑雾散入林中。鸣人因伤势过重昏倒在地，佐助也在咒印的高烧中失去了意识。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '鸣人！佐助君！不要吓我……我、我会照顾好你们的，一定！' },
    ],
    /* 小樱照料两人时，音忍三人众奉命赶来 */
    ch2_trio_approach: [
      { who: 'narrator', bg: 'scene_death_forest', text: '小樱把鸣人和佐助拖到树荫下，正要为他们包扎，草丛里却传来细微的脚步声。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '谁？……别过来！' },
      { who: 'dosu', bg: 'scene_death_forest', text: '找到了，佐助君就在那边。大蛇丸大人有令——把宇智波佐助带回去，碍事的家伙，全部杀掉。' },
      { who: 'zaku', bg: 'scene_death_forest', text: '哼，就剩一个丫头了？那就先拿她开刀。' },
      { who: 'kin', bg: 'scene_death_forest', text: '小樱，把佐助君交出来，我们还能让你活得轻松些哦。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '想都别想！只要我还有一口气，就绝不会把佐助君交给你们！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '（第二场战斗：小樱迎战音忍三人众！）' },
    ],
    /* 第二场开战后：李洛克瞬身进场，脚下扬起像素烟雾 */
    ch2_lee_enter: [
      { who: 'narrator', text: '就在三人众逼近的瞬间，一道身影掠过林梢，伴随着一阵烟尘落在小樱身前。' },
      { who: 'lee', text: '小樱！我来晚了！' },
      { who: 'sakura', text: '李洛克！？你怎么会在这里……' },
      { who: 'lee', text: '鸣人和佐助遇袭的消息，我听说了！第七班有难，我怎么能坐视不管——这正是青春的本能！' },
      { who: 'sakura', text: '可是……他们三个都不是省油的灯。鸣人和佐助君都昏着，我一个人已经快撑不住了。' },
      { who: 'lee', text: '别担心！有我这苍蓝猛兽在，就绝不会让他们碰到你！来吧，让我们用这双拳头，守住我们的青春！' },
      { who: 'narrator', text: '（李洛克加入战斗！与小樱并肩迎战音忍三人众！）' },
    ],
    /* 战败分支：第十班三人组救场，井野与小樱对话 */
    ch2_rescue: [
      { who: 'narrator', bg: 'scene_death_forest', text: '小樱与李洛克双双倒下。三人众狞笑着逼近——就在这时，三道身影从林中同时冲出！' },
      { who: 'shikamaru', bg: 'scene_death_forest', text: '真是麻烦……来晚了。佐助那家伙，还真是能惹事。' },
      { who: 'choji', bg: 'scene_death_forest', text: '小樱！撑住啊！我们这就来帮你！' },
      { who: 'ino', bg: 'scene_death_forest', text: '小樱，醒醒！佐助君的事，我们第十班也有份——我不会让你们伤到他！' },
      { who: 'sakura', bg: 'scene_death_forest', text: '井野……你怎么会……' },
      { who: 'ino', bg: 'scene_death_forest', text: '是鹿丸说"放着不管太麻烦了"，我们才赶来的。剩下的，就交给我们吧！' },
      { who: 'dosu', bg: 'scene_death_forest', text: '又来了三个送死的……那就一并解决！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '（第十班救场！鹿丸、丁次、井野迎战满血的音忍三人众！）' },
    ],
    /* 胜利演出：佐助与鸣人苏醒，与众人对话 */
    ch2_awaken: [
      { who: 'narrator', bg: 'scene_death_forest', text: '音忍三人众重重倒地，林间终于重归寂静。夕阳透过树冠，落在倒下的人们身上。' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '……小樱？鸣人？……我这是……过了多久……' },
      { who: 'naruto', bg: 'scene_death_forest', text: '唔……我睡了多久啊……肚子好饿……啊！佐助你醒了！' },
      { who: 'sakura', bg: 'scene_death_forest', text: '鸣人！佐助君！你们终于醒了……太好了，我真的太好了……' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '……咒印还在发烫。大蛇丸……那家伙，我绝不会放过他。' },
      { who: 'lee', bg: 'scene_death_forest', text: '看到同伴平安无事，这就是青春最棒的结局！' },
      { who: 'shikamaru', bg: 'scene_death_forest', text: '真是麻烦……不过，总算是收场了。' },
      { who: 'ino', bg: 'scene_death_forest', text: '佐助君没事就好……小樱，你也辛苦了。' },
      { who: 'narrator', bg: 'scene_death_forest', text: '众人搀扶起鸣人与佐助，朝着中央高塔的方向继续前进。死亡森林的试炼，暂告一段落。' },
    ],
    ch2_after: [
      { who: 'narrator', bg: 'scene_death_forest', text: '大蛇丸的咒印留在了佐助颈上，也在他心里埋下了一颗不安分的种子。第七班带着伤痛与警惕，走出了死亡森林。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '佐助君，你真的没事吗？那个咒印……' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '别啰嗦。这点伤，还挡不住我。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '哼，不管那家伙打什么主意，我们四个在一起，就没什么好怕的！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '通过了第二场考试的忍者们陆续抵达中央高塔。然而，真正的考验——预选赛，正在塔底的石厅中等待着他们。' },
    ],
    /* ---------- 第三章 · 预选赛（承接第二章尾声，开场为全屏剧情；其余对话在战内演出） ---------- */
    ch3_pre: [
      { who: 'narrator', text: '第五天黄昏，第七班与同期考生们终于穿过死亡森林，抵达中央高塔。天地两卷轴在玄间手中合拢，第二场考试宣告结束。' },
      { who: 'narrator', text: '塔底的圆形石厅里，火把依次亮起。通过的人数，比任何一届都多。' },
      { who: 'genma', text: '辛苦了，各位。天地卷轴都齐了……不过，别急着庆祝。' },
      { who: 'hayate', text: '咳……我是本轮的主考官，月光疾风。有件事必须先说清楚。' },
      { who: 'hayate', text: '这一届通过第二场考试的忍者实在太多，正式考试的名额却有限。因此，接下来要加赛一轮「预选赛」，把人数筛到规定名额。' },
      { who: 'naruto', text: '什么——！？好不容易才从那片鬼森林里爬出来，还要再打一场啊！' },
      { who: 'shikamaru', text: '哎……真是麻烦。我还想着回去睡一觉呢。' },
      { who: 'ino', text: '开什么玩笑！我的头发和衣服都还没整理好呢！' },
      { who: 'choji', text: '连最后一包薯片都吃完了……现在又要打，太过分了吧。' },
      { who: 'kiba', text: '汪！赤丸也说这安排太乱来了。不过既然要打，我可不会输。' },
      { who: 'sakura', text: '鸣人和佐助君的伤才刚好……就不能让他们先休息一下吗？' },
      { who: 'sasuke', text: '……（颈后的咒印又在发烫）哼，无所谓，早点打完早点结束。' },
      { who: 'hinata', text: '鸣人君……请、请一定小心……' },
      { who: 'hayate', text: '安静。规则很简单：一对一，直到一方死亡、认输，或者被考官判定无法继续战斗为止。' },
      { who: 'hayate', text: '没有时间限制，也不设场外。考官判定一方已无法战斗时会立刻中止比赛，不允许趁机下杀手；参赛者以外的所有人，退到观众席。' },
      { who: 'genma', text: '抽签结果已经贴在那边了。第一场，宇智波佐助 对 赤胴铠。' },
      { who: 'kabuto', text: '……请等一下。' },
      { who: 'kabuto', text: '对不起，我的体力已经到极限了。森林里那几天几乎没合过眼，再比下去只会拖累各位……我自愿退出这次预选赛。' },
      { who: 'hayate', text: '……药师兜，确定？弃权就等于放弃正式考试的资格。' },
      { who: 'kabuto', text: '是的。名额应该留给还有余力的人。' },
      { who: 'narrator', text: '兜推了推眼镜，脸上仍是那副温和无害的笑容；心里转的，却是完全不同的念头。' },
      { who: 'kabuto', text: '（心声）……大蛇丸大人要的是情报，不是这场小孩子过家家的名次。木叶的下忍、砂隐的人柱力、还有佐助君颈上的咒印，都已经记在这里了。' },
      { who: 'kabuto', text: '（心声）在这种地方动真格，只会让「药师兜」这个名字被盯上。真正的戏台在后面……现在，该退场了。' },
      { who: 'narrator', text: '兜的身影悄悄消失在通往观众席的走廊。疾风咳了两声，把名单上的一行划掉。' },
      { who: 'kakashi', text: '佐助，别用忍术。你颈上的咒印还没稳住，强行凝聚查克拉会被它反过来吞掉。' },
      { who: 'sasuke', text: '……知道了。只用体术就够了。' },
      { who: 'hayate', text: '那么，预选赛开始。所有人退后——第一场，宇智波佐助 对 赤胴铠！' },
    ],
    /* 第一场胜利后（战内）：咒印险些发作，狮子连弹亮相 */
    ch3_f1_post: [
      { who: 'narrator', text: '赤胴铠的铠甲在最后一记踢落下裂开，整个人砸在石板上，再没能站起。' },
      { who: 'hayate', text: '赤胴铠失去战斗能力——第一场，胜者·宇智波佐助！' },
      { who: 'sasuke', text: '（颈后的三勾玉像烧红的烙铁……）唔……' },
      { who: 'kakashi', text: '佐助，别动。刚才那是咒印要发作的征兆……我先用封印术压回去，短时间内别再动用忍术。' },
      { who: 'yoroi', text: '……查克拉……竟然被一个不用忍术的家伙……' },
      { who: 'naruto', text: '喂——佐助！刚才那记空中连踢叫什么啊！' },
      { who: 'sasuke', text: '狮子连弹。……别吵，吊车尾的。' },
      { who: 'sakura', text: '佐助君……脸色很差，先下去休息吧。' },
      { who: 'shikamaru', text: '接下来轮到我了啊……真是麻烦。' },
    ],
    /* 第二场开场（战内）：鹿丸 VS 金 */
    ch3_f2_pre: [
      { who: 'hayate', text: '第二场，奈良鹿丸 对 金·槌！双方入场。' },
      { who: 'kin', text: '哼，一个连站姿都懒散的家伙。铃音一响，你就动不了了哦。' },
      { who: 'shikamaru', text: '哎……对手是女孩子也就算了，还得动脑子，真是麻烦死了。' },
      { who: 'ino', text: '鹿丸！别在台上睡着啊，第十班的面子都靠你了！' },
      { who: 'choji', text: '鹿丸，加油……赢了请你吃烤肉。' },
      { who: 'shikamaru', text: '……烤肉啊。那就速战速决吧。' },
      { who: 'narrator', text: '（第二场战斗：操控鹿丸，用影子秘术击败金！）' },
    ],
    ch3_f2_post: [
      { who: 'narrator', text: '影子沿石板爬到金的脚下，把她的动作原封不动地锁住；铃杖落地，发出一声闷响。' },
      { who: 'hayate', text: '金·槌认输——第二场，胜者·奈良鹿丸！' },
      { who: 'shikamaru', text: '赢了……不过说真的，我本来是想弃权的。' },
      { who: 'kin', text: '……可恶，连铃音都没来得及摇。' },
      { who: 'naruto', text: '好耶鹿丸！下一场轮到我啦！' },
      { who: 'kiba', text: '鸣人！终于轮到你了——赤丸，让他见识见识我们的牙通牙！' },
      { who: 'hinata', text: '鸣人君……加油……' },
    ],
    /* 第三场开场（战内）：鸣人 VS 牙（赤丸变化为兽人分身，属牙的技能组） */
    ch3_f3_pre: [
      { who: 'hayate', text: '第三场，漩涡鸣人 对 犬冢牙（赤丸）！' },
      { who: 'kiba', text: '哈哈，鸣人！在森林里我就想跟你打一场了。别被赤丸的兽人分身吓到哦。' },
      { who: 'naruto', text: '谁会怕啊！我可是要成为火影的人，怎么可能在这一轮就倒下！' },
      { who: 'kiba', text: '嘴上倒是厉害。四脚之术加牙通牙，一回合就够了。' },
      { who: 'shikamaru', text: '……两个热血笨蛋凑一起，倒是省了我看戏的力气。' },
      { who: 'sakura', text: '鸣人，别大意！牙的速度比你想的快得多。' },
      { who: 'narrator', text: '（第三场战斗：操控鸣人，击败牙与赤丸变化成的兽人分身！）' },
    ],
    ch3_f3_post: [
      { who: 'narrator', text: '烟雾散去，牙与赤丸双双摔在石板上，鸣人喘着粗气却稳稳站着。' },
      { who: 'hayate', text: '犬冢牙失去战斗能力——第三场，胜者·漩涡鸣人！' },
      { who: 'naruto', text: '赢了！嘿嘿，看到没，我可是要成为火影的男人！' },
      { who: 'kiba', text: '……可恶。鸣人，你这家伙比在森林里看起来强多了。下次我不会输。' },
      { who: 'hinata', text: '鸣人君……太好了……' },
      { who: 'hayate', text: '预选赛继续进行。接下来的三场，没有你们插手的余地——都退到观众席去。' },
    ],
    /* 剧情表演战 1：小樱 VS 井野（双双力竭，无人晋级） */
    ch3_ex1_pre: [
      { who: 'hayate', text: '第四场，春野樱 对 山中井野！' },
      { who: 'ino', text: '小樱……从忍者学校起，我们就一直是竞争对手。今天不谈佐助君，只谈我们两个。' },
      { who: 'sakura', text: '井野。我一直都追在你身后，但这一次，我不会再退让了。' },
      { who: 'ino', text: '说得好。心转身之术——来吧！' },
      { who: 'narrator', text: '（剧情演出：这一战不受玩家操控。）' },
    ],
    ch3_ex1_post: [
      { who: 'narrator', text: '两道身影几乎同时撞向对方，又几乎同时倒在石板上，谁都没能再站起来。' },
      { who: 'hayate', text: '双方同时失去战斗能力——平局。此战无人晋级。' },
      { who: 'ino', text: '……平手啊。真是的，跟你打从来都干脆不了。' },
      { who: 'sakura', text: '井野……下次，我一定要分出胜负。' },
      { who: 'kakashi', text: '两个人都拼到力竭，却没有谁输给谁。这结果，倒也很像她们。' },
    ],
    /* 剧情表演战 2：宁次 VS 雏田（宁次压倒性优势晋级） */
    ch3_ex2_pre: [
      { who: 'hayate', text: '第五场，日向宁次 对 日向雏田！' },
      { who: 'neji', text: '雏田小姐……请现在认输吧。分家的人，不该站上这个位置。' },
      { who: 'hinata', text: '宁次哥哥……我、我以前也这么觉得。可是有人教会了我，就算发抖，也要把自己的忍道走完。' },
      { who: 'neji', text: '命运不会因一句话改变。白眼——开。' },
      { who: 'narrator', text: '（剧情演出：这一战不受玩家操控。）' },
    ],
    ch3_ex2_post: [
      { who: 'narrator', text: '八卦掌连点封住雏田周身的穴位，她跪倒在地，连抬起手都做不到；宁次连衣角都没有乱。' },
      { who: 'hayate', text: '日向雏田无法继续战斗——胜者·日向宁次！' },
      { who: 'neji', text: '……你比从前强了。但笼中鸟终究飞不出笼子。' },
      { who: 'hinata', text: '鸣人君……我……已经尽力了……' },
      { who: 'naruto', text: '宁次！你这家伙……什么叫命运啊！正式考试，我来把那套歪理打碎给你看！' },
      { who: 'kakashi', text: '……鸣人，先把这股劲留到那一天。' },
    ],
    /* 剧情表演战 3：小李 VS 我爱罗（杜门重创对手，反噬过大落败） */
    ch3_ex3_pre: [
      { who: 'hayate', text: '第六场，李洛克 对 砂隐·我爱罗！' },
      { who: 'guy', text: '小李！让他们看看，努力是可以超越天才的！' },
      { who: 'lee', text: '凯老师，请看着我！李洛克，现在开始燃烧青春！' },
      { who: 'gaara', text: '……吵死了。砂子会把他埋掉，就像埋掉其他所有人一样。' },
      { who: 'lee', text: '砂之盾？那就用速度打到它来不及挡！八门遁甲——开！' },
      { who: 'narrator', text: '（剧情演出：这一战不受玩家操控。）' },
    ],
    ch3_ex3_post: [
      { who: 'narrator', text: '杜门全开的连击撕开砂之护盾，我爱罗第一次流了血；可当小李想踏出下一步时，肌肉与骨骼已经不再听使唤。' },
      { who: 'gaara', text: '……动不了了？那就轮到我了。砂缚柩。' },
      { who: 'lee', text: '我还……还能站……起来……青春……还没有……' },
      { who: 'guy', text: '够了，小李！你已经证明得够多了——老师，为你骄傲！' },
      { who: 'hayate', text: '李洛克无法继续战斗——胜者·我爱罗！' },
      { who: 'gaara', text: '……疼。原来我也会疼。漩涡鸣人、宇智波佐助……正式考试，我会让你们知道什么叫真正的恐惧。' },
      { who: 'naruto', text: '李——！你这混蛋……太帅了！我绝对不会输！' },
    ],
    ch3_after: [
      { who: 'narrator', text: '预选赛落幕。晋级名单贴回石厅入口，正式考试的对阵也随之确定。' },
      { who: 'sakura', text: '李洛克伤得很重……我先替他做紧急处理。还有，抽签结果出来了！' },
      { who: 'narrator', text: '鸣人对日向宁次，佐助对我爱罗；鹿丸、丁次、井野、天天他们在观众席上各自沉默。' },
      { who: 'kakashi', text: '从现在起还有一个月。我会把能教的，都教给你们。' },
      { who: 'shikamaru', text: '真是麻烦……不过，这回倒是有点想认真了。' },
      { who: 'kabuto', text: '（心声）名单已经送到了。……大蛇丸大人，木叶的舞台，很快就能开演了。' },
      { who: 'narrator', text: '高塔之外，蛇影仍在暗处游动；少年们的下一段征程，正悄然拉开序幕。' },
      { who: 'narrator', text: '【第三章 完 · 中忍考试篇 待续】' },
    ],

    /* ======================= 第四章 · 正式赛 ======================= */
    ch4_pre: [
      { who: 'narrator', bg: 'scene_konoha_street', text: '正式考试前夜，木叶村郊一片寂静。音忍·多斯·砧独自拦住了砂隐的我爱罗。' },
      { who: 'dosu', bg: 'scene_konoha_street', text: '大蛇丸大人……我需要一个证明自己的机会。只要在这里解决掉你，就能证明我比佐助更有价值。' },
      { who: 'gaara', bg: 'scene_konoha_street', text: '……你为什么在这里？妨碍我的话，就杀了你。' },
      { who: 'dosu', bg: 'scene_konoha_street', text: '哼，砂隐的小鬼，口气倒不小——响鸣穿！' },
      { who: 'narrator', bg: 'scene_konoha_street', text: '音波还未传到，脚下的沙地已先一步翻涌起来。' },
      { who: 'gaara', bg: 'scene_konoha_street', text: '砂缚柩。……吵死了。' },
      { who: 'dosu', bg: 'scene_konoha_street', text: '呃啊——！骨头……在……' },
      { who: 'narrator', bg: 'scene_konoha_street', text: '一瞬之间，多斯连惨叫都没能留下，便被沙粒挤碎在原地。我爱罗漠然转身，仿佛只是踩死了一只虫子。' },
      { who: 'narrator', bg: 'scene_hospital_night', text: '与此同时，村内一处偏僻的巷道里，森乃伊比喜带着两名暗部赶到了现场。' },
      { who: 'anbu1', bg: 'scene_hospital_night', text: '伊比喜大人，是月光疾风……已经没气了。' },
      { who: 'anbu2', bg: 'scene_hospital_night', text: '伤口很利落，不像寻常盗匪。附近还有打斗的痕迹，凶手对村内的巡逻路线非常熟悉。' },
      { who: 'ibiki', bg: 'scene_hospital_night', text: '……疾风是预选赛的主考官。木叶内部，有不该动的东西正在动。' },
      { who: 'ibiki', bg: 'scene_hospital_night', text: '把现场封起来，报告火影大人。接下来……只能先盯紧考场了。' },
      { who: 'narrator', text: '一个月后——中忍考试正式赛，在万人瞩目的会场如期开幕。' },
      { who: 'genma', text: '各位久等了。我是本场主考官，不知火玄间。规则很简单：一对一，直到一方倒下或认输。' },
      { who: 'genma', text: '胜者晋级，败者淘汰。第一场——漩涡鸣人 对 日向宁次！' },
      { who: 'neji', text: '鸣人。吊车尾的命运，从出生起就已经注定。今天，我会在这里证明这一点。' },
      { who: 'naruto', text: '命运命运，吵死了！我要用这场胜利，把日向宁次你那套歪理彻底打碎！' },
      { who: 'naruto', text: '放马过来吧，宁次！' },
    ],
    ch4_f1_post: [
      { who: 'genma', text: '第一场，胜者——漩涡鸣人！' },
      { who: 'narrator', text: '会场一片哗然。就在此时，主考官翻开了下一场的对阵表。' },
      { who: 'genma', text: '第二场——宇智波佐助 对 砂隐·我爱罗！' },
      { who: 'narrator', text: '佐助的座位空着，迟迟没有人走上场。' },
      { who: 'genma', text: '宇智波佐助选手尚未到场……按照规则，应判——' },
      { who: 'gaara', text: '……等等。' },
      { who: 'gaara', text: '我要和他打。延期……我允许。' },
      { who: 'genma', text: '……既然我爱罗选手愿意接受延期，本场顺延至之后进行。' },
      { who: 'genma', text: '第三场——勘九郎 对 油女志乃！' },
      { who: 'kankuro', text: '喂喂……和那个玩虫子的家伙打？我可不想把乌鸦的底牌提前露出来。' },
      { who: 'kankuro', text: '我弃权！这一场，算他赢好了。' },
      { who: 'genma', text: '勘九郎选手弃权——油女志乃不战而胜！' },
      { who: 'genma', text: '第四场——手鞠 对 奈良鹿丸！' },
      { who: 'shikamaru', text: '啊……好麻烦。我弃权，我弃权——' },
      { who: 'naruto', text: '喂，鹿丸！好不容易轮到你上场了，别磨磨蹭蹭的，去啊！' },
      { who: 'narrator', text: '鸣人从背后一推，鹿丸踉踉跄跄地被推到了场中央。' },
      { who: 'shikamaru', text: '……真是的。麻烦死了。' },
      { who: 'genma', text: '奈良鹿丸选手已入场——第四场，开始！' },
    ],
    ch4_shika_surrender: [
      { who: 'narrator', text: '影子模仿术牢牢锁住了手鞠，胜负的天平已经彻底倒向鹿丸。' },
      { who: 'temari', text: '怎么会……连风刃的轨迹都被看穿了？' },
      { who: 'shikamaru', text: '……赢了。不过，到此为止了。' },
      { who: 'shikamaru', text: '我的查克拉已经不够维持影子了。继续拖下去，只会输得更难看。' },
      { who: 'shikamaru', text: '我认输。' },
      { who: 'temari', text: '喂！你明明还有机会——' },
      { who: 'shikamaru', text: '这次算你走运。下次再对上，我可不会再输了。' },
    ],
    /* 手鞠与鹿丸对话全部结束后：玄间瞬身到场宣布胜者 */
    ch4_shika_result: [
      { who: 'genma', text: '奈良鹿丸选手认输——胜者，手鞠！' },
      { who: 'narrator', text: '手鞠与鹿丸向彼此微微颔首，随后一同退场。' },
    ],
    ch4_sasuke_absent: [
      { who: 'narrator', text: '第四场结束，考官不知火玄间看了看怀表，眉头微微皱起。' },
      { who: 'genma', text: '接下来的比赛……宇智波佐助 对 砂隐·我爱罗。' },
      { who: 'genma', text: '宇智波佐助选手仍未到场。这是最后一次确认，若再不出现，本场将直接判——' },
      { who: 'narrator', text: '话音未落，会场中央突然腾起一阵白烟。' },
    ],
    ch4_sasuke_arrive: [
      { who: 'genma', text: '终于到了么...报上名来。' },
      { who: 'sasuke_black', text: '宇智波·佐助。' },
      { who: 'kakashi', text: '抱歉抱歉，路上耽搁了一点。……那个，这场比赛，已经被判负了吗？' },
      { who: 'genma', text: '没有。我爱罗选手之前主动要求延期，所以这一场还没有判负。' },
      { who: 'kakashi', text: '那就好。……佐助，去吧。' },
      { who: 'gaara', text: '……宇智波佐助。你终于来了。' },
      { who: 'sasuke_black', text: '……我爱罗。这场比试，我不会再让你逃掉了。' },
      { who: 'genma', text: '宇智波佐助 对 我爱罗——第二场延期赛，开始！' },
    ],
    ch4_ball_enter: [
      { who: 'narrator', text: '砂之护盾在雷光下崩散，我爱罗第一次在众人面前露出慌乱的神色。' },
      { who: 'gaara', text: '……妈妈……沙子在……' },
      { who: 'narrator', text: '下一秒，细沙从地面翻涌而起，将我我爱罗整个人一层层包裹——' },
      { who: 'kankuro', text: '喂……我爱罗那家伙，该不会要用那个吧？' },
      { who: 'temari', text: '在这种地方？……不行，得想办法让他停下来！' },
      { who: 'sasuke_black', text: '……普通的术伤不到那个沙球。' },
      { who: 'sasuke_black', text: '看来，只能拿出这一个月新学的术了——千鸟。' },
    ],
    ch4_after_chidori: [
      { who: 'narrator', text: '蓝白的雷光贯穿沙球，沙壳被硬生生撕开一道焦黑的裂口。' },
      { who: 'guy', text: '卡卡西！你那是什么东西！把那种危险的忍术教给一个孩子，像话吗！' },
      { who: 'kakashi', text: '嘛嘛……你不也一样？把八门遁甲那种更危险的体术，教给了小李。' },
      { who: 'guy', text: '呜……这、这不一样！小李的青春是——' },
      { who: 'lee', text: '凯老师……我下次也一定会用八门遁甲证明自己！' },
      { who: 'naruto', text: '好厉害……那就是佐助的千鸟吗！' },
      { who: 'sakura', text: '佐助君……可是我爱罗的样子好像有点不对劲！' },
      { who: 'kankuro', text: '糟了……我爱罗快压不住了。' },
      { who: 'temari', text: '偏偏在这种时候！再这样下去，会影响到计划的！' },
    ],
    ch4_release_maki: [
      { who: 'narrator', text: '沙球从内部崩塌，碎沙滑落。露出的，是半身已被砂铠覆盖、面目扭曲的我爱罗。' },
      { who: 'maki', text: '我爱罗！够了！不要忘记计划！信号已经发出了！' },
      { who: 'gaara', text: '……妈妈……在叫我的名字……' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '轰——！会场外突然传来剧烈的震动，天空被紫色的结界笼罩。' },
      { who: 'hokage', bg: 'scene_konoha_crush', text: '……大蛇丸！' },
      { who: 'genma', bg: 'scene_konoha_crush', text: '这、这是怎么回事！会场被包围了！' },
      { who: 'kakashi', bg: 'scene_konoha_crush', text: '……大蛇丸！音忍和砂忍终于联手了吗！' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '音忍与砂忍的奇袭同时发动——大蛇丸酝酿已久的阴谋，正式拉开了帷幕。' },
    ],
    ch4_sand_vanish: [
      { who: 'narrator', text: '混乱之中，两团白烟落在沙球旁。手鞠与勘九郎出现在我爱罗身边。' },
      { who: 'temari', text: '我爱罗，别打了，我们得走了。' },
      { who: 'kankuro', text: '喂、喂……别这样盯着我啊！计划已经开始了，再待下去会被木叶的人拖住！' },
      { who: 'gaara', text: '……对不起……对不起……' },
      { who: 'narrator', text: '三人对视一眼，齐声结印。又一阵烟雾散开，砂隐三人已从会场中消失了。' },
    ],
    /* ---------- 第五章 · 木叶崩溃 前篇（森林追击） ---------- */
    ch5a_pre: [
      { who: 'narrator', bg: 'scene_konoha_crush', text: '中忍考试会场四周烟尘四起，音忍与砂隐的袭击让原本的决赛彻底陷入混乱。' },
      { who: 'sakura', bg: 'scene_konoha_crush', text: '佐助君！你的伤还没好，别乱来！' },
      { who: 'sasuke_black', bg: 'scene_konoha_crush', text: '……我爱罗要逃了。那家伙……我必须亲自追上去。' },
      { who: 'naruto', bg: 'scene_konoha_crush', text: '佐助！等等，一个人去太危险了！' },
      { who: 'kakashi', bg: 'scene_konoha_crush', text: '鸣人、小樱，快去支援佐助！这里交给我和其他上忍处理！' },
      { who: 'naruto', bg: 'scene_konoha_crush', text: '明白！佐助，等着我们！' },
      { who: 'sakura', bg: 'scene_konoha_crush', text: '我们也走，鸣人！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '森林深处，佐助终于追上了带着我爱罗撤离的砂隐三人。' },
      { who: 'temari', bg: 'scene_death_forest', text: '这家伙怎么阴魂不散……我爱罗已经撑不住了，不能在这里被他拖住！' },
      { who: 'kankuro', bg: 'scene_death_forest', text: '喂喂，刚才那一下还没让你长记性吗？想追我爱罗，先过我们这一关！' },
      { who: 'sasuke_black', bg: 'scene_death_forest', text: '把「舞之砂」我爱罗交出来。否则，就在这里把你们全部击倒。' },
      { who: 'temari', bg: 'scene_death_forest', text: '哼，口气倒不小……那就在这儿解决你！' },
      { who: 'kankuro', bg: 'scene_death_forest', text: '上吧，手鞠！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '佐助独自迎上勘九郎与手鞠——就在战斗一触即发之际，一道身影悄然掠入林间。' },
    ],
    ch5a_shino: [
      { who: 'sasuke_black', text: '油女志乃……？你怎么会在这里。' },
      { who: 'shino', text: '我从会场一路跟着你过来的。准确地说，更早之前，我就在你身上放了一只雌虫，用来追踪你的位置。' },
      { who: 'sasuke_black', text: '……原来如此。你倒是一点都没变，做事还是这么滴水不漏。' },
      { who: 'shino', text: '我原本的中忍考试对手，就是那边的勘九郎。既然在这里遇上了，就由我来对付他。' },
      { who: 'sasuke_black', text: '哼……那就并肩作战吧。' },
      { who: 'narrator', text: '志乃肩头的寄坏虫嗡嗡盘旋，与佐助并肩挡在砂隐两人面前——战斗正式开始！' },
    ],
    ch5a_after_fight1: [
      { who: 'kankuro', text: '手鞠！带着我爱罗先走！这里我来断后！' },
      { who: 'temari', text: '可是你一个人……！' },
      { who: 'kankuro', text: '别废话，快走！要是让木叶的人追上我爱罗，我们的计划就全完了！' },
      { who: 'shino', text: '佐助，这里交给我。你去追我爱罗吧。' },
      { who: 'sasuke_black', text: '你一个人没关系吗？' },
      { who: 'shino', text: '我原本的中忍考试对手就是他。而且——十分钟之后，我就会去支援你。' },
      { who: 'sasuke_black', text: '十分钟？到那时候，我早就结束战斗了。' },
      { who: 'kankuro', text: '……哼，油女志乃吗？正好，把上次没打完的账，在这里一起算清楚。' },
      { who: 'shino', text: '……正合我意。' },
      { who: 'narrator', text: '佐助与手鞠同时瞬身离开战场，只留下志乃与勘九郎在战场中央对峙。' },
    ],
    ch5a_pakkun: [
      { who: 'narrator', bg: 'scene_death_forest', text: '与此同时，另一边的密林间，鸣人和小樱正朝着佐助的方向拼命追赶。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '帕克！怎么样了？佐助的气味还追得到吗？' },
      { who: 'pakkun', bg: 'scene_death_forest', text: '嗯……佐助的气味还很清晰。不过，空气里还混着另一股味道。' },
      { who: 'pakkun', bg: 'scene_death_forest', text: '那股味道很危险，简直不像是人类。而且，越来越浓了。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '不像是人类……难道是我爱罗！？' },
      { who: 'naruto', bg: 'scene_death_forest', text: '（心声）佐助……！你可千万别出事啊！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '鸣人听到帕克的话，不由得在心里暗自为佐助捏了一把汗。' },
    ],
    ch5a_fight2_pre: [
      { who: 'narrator', text: '林间空地，佐助终于追上了带着我爱罗的手鞠。' },
      { who: 'temari', text: '你果然还是追来了……阴魂不散的小鬼！' },
      { who: 'narrator', text: '靠在树旁的我爱罗缓缓睁开双眼，半张脸已被砂铠覆盖，周身溢出狂乱的查克拉。' },
      { who: 'gaara', text: '……我爱罗……还活着……我还要……证明自己的存在……' },
      { who: 'temari', text: '爱罗，够了！你现在的身体不能再战斗了，先跟姐姐离开这里！' },
      { who: 'gaara', text: '……别碰我。' },
      { who: 'narrator', text: '我爱罗抬手一挥，狂乱的砂浪将手鞠狠狠掀飞，重重撞在林间的树干上。' },
      { who: 'temari', text: '咳啊——！爱罗……！' },
      { who: 'gaara', text: '宇智波佐助……我要在这里，把你彻底碾碎！' },
      { who: 'sasuke_black', text: '……正合我意。' },
    ],
    ch5a_rescue: [
      { who: 'narrator', bg: 'scene_death_forest', text: '就在佐助即将被狂乱的砂砾吞没时，两道身影冲进了林间。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '佐助——！！' },
      { who: 'sakura', bg: 'scene_death_forest', text: '佐助君！撑住，我马上为你治疗！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '小樱跪在佐助身旁，双手泛起绿色的医疗查克拉，掌仙术的光芒缓缓包裹住他的伤口。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '……伤口已经止血了，查克拉也恢复到了满状态。可是我爱罗的查克拉……比之前还要可怕。' },
      { who: 'sasuke_black', bg: 'scene_death_forest', text: '……鸣人，小樱。小心点，这家伙已经完全失去理智了。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '交给我们吧，佐助！这次我们一起上！' },
      { who: 'gaara', bg: 'scene_death_forest', text: '……宇智波佐助……漩涡鸣人……把你们全都……杀掉……' },
      { who: 'narrator', bg: 'scene_death_forest', text: '小樱、鸣人、佐助 VS 我爱罗——第七班，再度集结！' },
    ],
    ch5a_gaara_seal: [
      { who: 'narrator', text: '砂暴暂时平息，我爱罗双手结印，脚下的土地开始剧烈震颤。' },
      { who: 'gaara', text: '「假寐之术」……只要召唤出守鹤本体，你们就……' },
      { who: 'narrator', text: '沙土翻涌，一只巨大的砂之兽爪即将破土而出——' },
      { who: 'naruto', text: '别想得逞！' },
    ],
    ch5a_gaara_wake: [
      { who: 'narrator', text: '鸣人的身影一闪，瞬移到我爱罗身前，一拳狠狠揍在他脸上！' },
      { who: 'naruto', text: '——喂！醒醒吧，我爱罗！' },
      { who: 'gaara', text: '呃……！漩涡鸣人……你为什么……' },
      { who: 'naruto', text: '我啊，以前也是孤零零的一个人！总觉得只有自己最不幸，整天只会发脾气……是同伴把我从那种地方拉了出来！' },
      { who: 'naruto', text: '因为我也曾经像你一样孤独啊！但是，现在我有佐助、有小樱、有卡卡西老师……还有为了守护他们而战的理由！' },
      { who: 'naruto', text: '所以，别再只想着用杀戮证明自己的存在了！你也能找到属于自己的羁绊！' },
      { who: 'narrator', text: '一拳落下，我爱罗眼中的狂乱渐渐褪去，覆盖半脸的砂铠簌簌剥落。' },
      { who: 'gaara', text: '……对不起……对不起……我好像……终于明白了。' },
      { who: 'narrator', text: '守鹤的咆哮渐渐沉寂，林间的风带走了最后一丝狂乱的查克拉。' },
    ],
    ch5a_after: [
      { who: 'narrator', bg: 'scene_death_forest', text: '我爱罗被鸣人一拳揍醒，砂隐的暴走终于停息。勘九郎与手鞠带着我爱罗撤离了森林。' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '与此同时，木叶会场屋顶之上——紫色的结界将师徒二人笼罩其中。' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '大蛇丸望着摘下斗笠的猿飞日斩，嘴角勾起一抹冷笑。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '「好久不见，猿飞老师……」' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '【第五章 完 · 下一章「木叶崩溃 · 后篇」】' },
    ],
    ch4_after: [
      { who: 'narrator', bg: 'scene_konoha_crush', text: '会场陷入一片混战，紫色的结界将三代火影困在屋顶之上。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '宇智波佐助望着砂隐三人消失的方向，写轮眼里映着远处冲天的烟尘。' },
      { who: 'sasuke_black', bg: 'scene_konoha_crush', text: '……大蛇丸……音忍与砂忍的袭击。这一切，都还远没有结束。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '中忍考试正式赛，就这样在战火中被迫中止。少年们的下一场战斗，才刚刚开始。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '【第四章 完 · 下一章「木叶崩溃 · 前篇」】' },
    ],
    /* ---------- 第五章 · 木叶崩溃（屋顶决战） ---------- */
    ch5_pre: [
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '屋顶之上，紫色的结界如巨蛋般笼罩四野，将师徒二人与外界彻底隔绝。' },
      { who: 'hokage', bg: 'scene_rooftop_duel', text: '大蛇丸……你终究还是走上了这条路。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '呵呵呵……多年不见，老师还是这么爱讲大道理。木叶的和平已经让你老态龙钟了，这个村子，该由我来重新定义。' },
      { who: 'hokage', bg: 'scene_rooftop_duel', text: '只要我还站在这里，就不会让你再伤害村子的任何一个人。火之意志，可不是你这种人能折断的。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '那就让我看看——老师，你还能燃烧到几时！' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '结界之内，师徒二人摆开架势。屋顶决战，一触即发。' },
    ],
    ch5_mid: [
      { who: 'orochimaru', text: '咳……不愧是我的老师。不过，你的查克拉还能撑多久？' },
      { who: 'hokage', text: '……足够了。为了木叶，老夫这条命，又算得了什么。' },
      { who: 'hokage', text: '接招吧，大蛇丸！' },
    ],
    ch5_fuujin: [
      { who: 'narrator', text: '大蛇丸的身体终于支撑不住，单膝跪倒在瓦砾之上。' },
      { who: 'orochimaru', text: '咳……老师……你赢了。不过，凭你现在的身体，也撑不了多久了吧……' },
      { who: 'hokage', text: '……不能再让你为所欲为了。老夫会用这最后的查克拉——把你彻底封印！' },
      { who: 'orochimaru', text: '老师！你要做什么——！' },
      { who: 'narrator', text: '猿飞日斩双手结印——「尸鬼封尽」！紫色的咒印在屋顶展开，死神之手从封印中探出。' },
      { who: 'narrator', text: '冰冷的鬼手死死抓住大蛇丸的双臂，将他体内的灵魂一点点拖向黑暗。' },
      { who: 'orochimaru', text: '呃啊啊啊——猿飞老师……！' },
      { who: 'hokage', text: '你的双手……连同你追求的忍术，都一起留在这里吧……！' },
      { who: 'narrator', text: '大蛇丸的双手被彻底封印，秽土转生连同他的野心一起坠入封印的深渊。' },
      { who: 'narrator', text: '紫色的结界渐渐消散。三代目火影耗尽最后一丝查克拉，缓缓跪倒在屋顶。' },
      { who: 'hokage', text: '木叶的……年轻人们。村子今后，就交给你们了……火之意志，决不会熄灭……' },
      { who: 'narrator', text: '猿飞日斩缓缓闭上了眼睛。屋顶的风掠过，带走了最后的余温。' },
    ],
    ch5_after: [
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '紫色的结界化作光点消散，夕阳重新照在木叶的屋瓦上。' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '当卡卡西带着鸣人他们冲破残余的音忍防线赶到屋顶时，只看到三代目火影安详的侧脸。' },
      { who: 'naruto', bg: 'scene_rooftop_duel', text: '三代爷爷——！你醒醒啊！你不是说好要看着我当上火影的吗！' },
      { who: 'sakura', bg: 'scene_rooftop_duel', text: '……鸣人，火影大人的查克拉，已经……' },
      { who: 'kakashi', bg: 'scene_rooftop_duel', text: '……他用最后的生命，封印了大蛇丸的双手，也守住了木叶。' },
      { who: 'kakashi', bg: 'scene_rooftop_duel', text: '大蛇丸已经逃走了，音忍与砂隐的攻势也暂时退去。可村子，还需要我们。' },
      { who: 'naruto', bg: 'scene_rooftop_duel', text: '……我明白了。三代爷爷，我发誓——我一定会成为火影，守护这个村子，守护大家！' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '紫色的结界彻底碎裂。木叶虽然满目疮痍，火之意志却在年轻一代心中继续燃烧。' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '忍界战棋 · 木叶崩溃篇 完。新的篇章，即将开始——' },
    ],
  };

  const ENDING_TEXT = [
    '木叶崩溃篇 · 终。三代目火影猿飞日斩以生命为代价，封印了大蛇丸的双手；木叶虽满目疮痍，火之意志却从未熄灭。',
    '大蛇丸逃入密林，音忍与砂隐的攻势暂退；佐助颈上的咒印与晓的阴影，仍在暗处蠢蠢欲动。',
    '鸣人、樱、鹿丸、宁次、小李……少年们擦干眼泪，接过了前辈手中的火之焰。',
    '火之意志，生生不息。新的战斗，即将开始。',
  ];

  /* ---------------- 角色皮肤（只替换动作贴图，技能与数值不变；键为原动作条名） ----------------
     黑装束：来自 `佐助/佐助黑衣.png`（与原色 `佐助.png` 同模板同动作行），9 条动作与原色一一对应；
     奥义两段融合动画（2026-12-23 补充）`sasuke_black_seal`（千鸟蓄力[黑装束].gif）/ `sasuke_black_chidori_finish`
     （千鸟终结[黑装束].gif）也映射到黑装束；体术连段旧演出（sasuke_dash_kick / sasuke_flip_kick）仍共用原素材。 */
  const UNIT_SKINS = {
    sasuke: {
      default: { name: '原色装束', short: '原色', strips: {} },
      black: {
        name: '黑装束', short: '黑装束',
        portrait: 'sasuke_black', avatar: 'sasuke_black',
        desc: '深色劲装与护额（动作与原色素材表一一对应；通关第四章后解锁）',
        strips: {
          sasuke_idle: 'sasuke_black_idle',
          sasuke_attack: 'sasuke_black_attack',
          sasuke_cast: 'sasuke_black_cast',
          sasuke_hurt: 'sasuke_black_hurt',
          sasuke_move: 'sasuke_black_move',
          sasuke_lion1: 'sasuke_black_lion1',
          sasuke_lion2: 'sasuke_black_lion2',
          sasuke_lion3: 'sasuke_black_lion3',
          sasuke_fireball: 'sasuke_black_fireball',
          sasuke_seal: 'sasuke_black_seal',
          sasuke_chidori_finish: 'sasuke_black_chidori_finish',
        },
        // 黑装束专属奥义图：千鸟替换为黑装束特写；写轮眼·开新增专属特写（仅黑装束使用）
        // 皮肤解锁规则：通关第四章（save.cleared 含 4）后可在标题/选人页切换；第四章剧情内全程强制黑装束
        cutins: {
          cutin_chidori: 'cutin_chidori_black',
          s_sharingan: 'cutin_sharingan_black',
        },
      },
    },
  };

  const TIPS = [
    '按 1-5 快速选择技能，W 凝聚查克拉，Z 撤销移动，空格结束回合，右键或 ESC 取消。',
    '在敌人攻击范围之外出手，可以避免被反击。',
    '森林提供 20% 减伤（移动消耗 2 格）；石板提供 10% 减伤；水面与岩壁不可通行。',
    '水牢术会同时困住施术者与目标；只要攻击施术者，就能打破水牢。',
    '奥义需要消耗大量查克拉，击败敌人或凝聚查克拉可以积攒查克拉。',
    '近身攻击敌人后，若目标存活且相邻，它会以 60% 威力反击；远程忍术不会触发反击。',
    '鸣人的「影分身之术」会在身旁召唤实体分身：能移动、普通攻击（忍体术·连打），但被任何攻击命中都会立刻消失。敌人同时处于鸣人与影分身的普攻范围时，任一方普攻都会触发另一方 60% 威力的追击（不消耗行动、不触发反击）。通关第二章后，该技能升级为「多重影分身之术」：一次在相邻空格召唤 2 个分身（同时最多 2 个），与原分身一样可协同追击。',
    '死亡森林的毒沼（M）移动消耗 2，停留其上的单位每回合开始时受到 4 点毒伤；蛇系首领免疫毒沼。',
    '击败草忍伪装的大蛇丸后，佐助会获得「咒印·怒」：攻击 +20%，但每回合受到 5 点反噬。',
    '李洛克每次暴击都会在本回合额外获得一次行动机会（可再次移动或使用技能）；表莲华终结一击附带眩晕，开至杜门后奥义变为伤害更高的里莲华。日向宁次的奥义·八卦六十四掌会封印目标技能 2 回合（只能移动与普通攻击）。',
    '标题菜单的「对战模式」可自选 1~3 名我方与 1~3 名敌方角色（每方至少 1 人、最多 3 人），进行由电脑操控敌方的对战。',
    '山中井野的「心转身之术」命中后可操控该敌人 4 回合（可移动并攻击其队友），期间井野昏迷、只能选择「心转身之术·解开」；该术无法对土墙、守鹤之盾、傀儡与影分身使用。',
    '秋道丁次的「倍化之术」会巨大化 3 回合：防御大增、霸体（免疫击退/眩晕）、不可移动，且像墙体一样阻挡敌人越过他攻击身后队友；期间只能「解除倍化之术」或「跳过行动」。奥义·肉弹战车会冲撞直线 4 格，把路径上的敌人击退到两侧并眩晕，撞到不可击退目标或障碍会提前停下。',
    '犬冢牙登场时赤丸会用变身术化为「兽人分身」：性能与牙完全相同、可用牙全部技能，两人夹住同一敌人时普攻会互相追击连击。敌人同时处于两人「通牙」范围时技能变为「牙通牙」，两人同时突进并触发奥义特写。「四脚之术」3 回合内移动 +2；「烟雾弹」在落点菱形范围释放浓烟 3 回合，范围内敌人防御 -30%，手鞠等风遁忍术可将其吹散。',
    '奈良鹿丸的「影子模仿术」连接敌人 4 回合：敌人无法行动，鹿丸移动时敌人会镜像同步移动——横向连接左右相反/上下同向，纵向连接上下相反/左右同向；敌人对应路径被挡住时鹿丸也走不了；连接期间可用普攻、起爆符苦无、影子扩张术，并满足奥义·影缝之术的条件。起爆符苦无没炸到人时会留在格子上，敌人走进十字范围才引爆。',
    '日向雏田不善战斗，只有 3 个技能：「八卦掌·推掌」是单段近身攻击；「掌仙术」参考小樱的治疗并解除灼烧/中毒；「白眼·开」原地结印开启白眼 3 回合（闪避 +35%、暴击 +40%），开启后看清脉络，掌仙术的治疗效果也会略微提升。',
    '第三章·预选赛是三场 1 对 1：第一场佐助忌惮咒印只能用普攻与「狮子连弹」（第三章起取代体术连段，通关第三章后永久生效），赤胴铠的「查克拉吸收·铠」会夺走你的查克拉；第二场操控鹿丸对金，第三场操控鸣人对牙与兽人分身。之后还有三场不受操控的剧情表演战。',
    '第四章·正式赛分为多场对决：操控鸣人对宁次、操控鹿丸对手鞠（取得优势后鹿丸会因查克拉不足认输）、操控佐助对我爱罗。我爱罗半血以下会缩成沙球：沙球不可移动、靠近会被沙刺攻击，且所有忍术只能造成 1 点伤害——只有奥义·千鸟能正常破防。第四章全程佐助使用「黑装束」，通关第四章后黑装束皮肤解锁，可在标题与选人界面切换。',
  ];

  const gameData = { GATE_FLOORS, TERRAIN, SKILLS, UNIT_DEFS, UNIT_SKINS, CHAPTERS, CAST, CUTINS, DIALOGUES, ENDING_TEXT, TIPS };
  if (typeof window !== 'undefined') Object.assign(root, gameData);
  if (typeof module === 'object' && module.exports) module.exports = gameData;
  if (typeof globalThis !== 'undefined' && typeof window === 'undefined') Object.assign(globalThis, gameData);
})(typeof self !== 'undefined' ? self : this);
