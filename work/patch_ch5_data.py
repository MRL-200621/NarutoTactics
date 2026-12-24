# -*- coding: utf-8 -*-
"""第五章「木叶崩溃 · 屋顶决战」数据：三代火影单位/技能、屋顶章节、剧情对白、结局文案。"""
import io

P = 'D:/NarutoTactics/js/data.js'
s = io.open(P, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:100]
    s = s.replace(a, b, 1)


skills = '''    /* ---------- 猿飞日斩 / 三代目火影（第五章 屋顶决战） ---------- */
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

  /* ============================ UNITS ============================ */'''

rep('''  };

  /* ============================ UNITS ============================ */''', '\n' + skills, 'skills insert')

unit = '''    orochimaru: {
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
    kisame: {'''
rep('''    orochimaru: {
      key: 'orochimaru', name: '大蛇丸', title: '传说中的三忍', role: '首领', isBoss: true,
      hp: 235, atk: 33, def: 15, move: 4, crit: 10,
      skills: ['oro_basic', 'oro_slash', 'oro_manda', 'oro_ult'],
      sprite: { idle: 'orochimaru_idle', move: 'orochimaru_move', hurt: 'orochimaru_hurt', attack: 'orochimaru_attack', cast: 'orochimaru_cast' },
      scale: 2.0, portrait: 'orochimaru', color: '#c98aff',
      quote: '呵呵呵……让我看看你还有几分本事。',
    },
    kisame: {''', unit, 'hokage unit')

chapter5 = '''      script: 'ch4_finals',
    },
    {
      id: 5, numeral: '第五章', name: '木叶崩溃', subtitle: '火之意志 · 屋顶决战', difficulty: 5,
      desc: '中忍考试会场上方，紫色结界将三代目火影与昔日弟子大蛇丸困在屋顶。木叶崩溃计划全面发动，师徒二人的最后一战就此展开。',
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
      /* 第五章剧情脚本（battle.js 内由 scriptId 'ch5_rooftop' 驱动）：
         玩家操控三代目火影在屋顶结界内与大蛇丸单挑；大蛇丸半血触发师徒对话；
         击败（压至 1 血）后进入「尸鬼封尽」收尾演出 → 结界消散 → 章后对话 → 结局 */
      script: 'ch5_rooftop',
    },
  ];'''
rep("      script: 'ch4_finals',\n    },\n  ];", chapter5, 'chapter 5')

dialogues = '''    ch4_after: [
      { who: 'narrator', bg: 'scene_konoha_crush', text: '会场陷入一片混战，紫色的结界将三代火影困在屋顶之上。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '宇智波佐助望着砂隐三人消失的方向，写轮眼里映着远处冲天的烟尘。' },
      { who: 'sasuke_black', bg: 'scene_konoha_crush', text: '……大蛇丸……音忍与砂忍的袭击。这一切，都还远没有结束。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '中忍考试正式赛，就这样在战火中被迫中止。少年们的下一场战斗，才刚刚开始。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '【第四章 完 · 下一章「木叶崩溃」】' },
    ],
    /* ---------- 第五章 · 木叶崩溃（屋顶决战） ---------- */
    ch5_pre: [
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '会场屋顶。紫色的结界如巨蛋般笼罩四野，将屋顶与外界彻底隔绝。' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '猿飞日斩摘下火影斗笠，望着对面那张熟悉而陌生的脸。' },
      { who: 'hokage', bg: 'scene_rooftop_duel', text: '大蛇丸……你终究还是走上了这条路。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '呵呵呵……猿飞老师，好久不见。木叶的和平已经让你老态龙钟了，这个村子，该由我来重新定义。' },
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
  ];'''
i0 = s.index('    ch4_after: [')
i1 = s.index('  ];', s.index('  const ENDING_TEXT = [', i0)) + 4
s = s[:i0] + dialogues + s[i1:]

io.open(P, 'w', encoding='utf-8').write(s)
print('data.js patched for Ch5; chars:', len(s))
