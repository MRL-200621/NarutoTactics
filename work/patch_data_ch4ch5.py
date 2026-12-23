# -*- coding: utf-8 -*-
import io
p = 'D:/NarutoTactics/js/data.js'
s = io.open(p, encoding='utf-8').read()

def rep(a, b):
    global s
    assert a in s, 'NOT FOUND: ' + a[:100]
    s = s.replace(a, b, 1)

# unit defs before /* enemies */
rep("    /* enemies */",
"""    /* 第四章 草忍伪装·大蛇丸（简化技能组首领） */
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
      hp: 190, atk: 28, def: 13, move: 4, crit: 10, chakra: 34, maxChakra: 92, regen: 12,
      skills: ['gaara_basic', 'gaara_coffin', 'gaara_shuriken', 'gaara_shield', 'gaara_ult'],
      passive: 'sand_guard',
      sprite: { idle: 'gaara_idle', move: 'gaara_move', hurt: 'gaara_hurt', attack: 'gaara_attack', cast: 'gaara_cast' },
      scale: 2.0, portrait: 'gaara', color: '#e8c98a',
      quote: '……妈妈告诉我，杀了你们……才能证明我的存在。',
    },

    /* enemies */""")

# chapters
old = """      tutorial: {
        steps: [
          { id: 'select', title: '选择人物', text: '点击任意一名我方忍者（鸣人 / 佐助 / 小樱）', hint: '左键点击场上闪光的我方单位' },
          { id: 'move', title: '移动', text: '点击蓝色格子，移动到敌人附近', hint: '蓝色格子为可移动范围 · 点击自身原地行动' },
          { id: 'attack', title: '攻击', text: '点击下方忍术按钮，再点击高亮显示的敌人发动攻击', hint: '数字键 1-5 也可选择忍术 · 右键取消' },
        ],
      },
    },
  ];"""
new = """      tutorial: {
        steps: [
          { id: 'select', title: '选择人物', text: '点击任意一名我方忍者（鸣人 / 佐助 / 小樱）', hint: '左键点击场上闪光的我方单位' },
          { id: 'move', title: '移动', text: '点击蓝色格子，移动到敌人附近', hint: '蓝色格子为可移动范围 · 点击自身原地行动' },
          { id: 'attack', title: '攻击', text: '点击下方忍术按钮，再点击高亮显示的敌人发动攻击', hint: '数字键 1-5 也可选择忍术 · 右键取消' },
        ],
      },
    },
    {
      id: 4, numeral: '第四章', name: '死亡森林', subtitle: '中忍考试 · 蛇影潜伏', difficulty: 2,
      desc: '死亡森林（第44演习场）浓雾弥漫：草忍大蛇丸潜伏其中，音忍三人组伺机截杀。利用森林掩护与毒沼，完成生死第二场。',
      objective: '击败音忍三人组与草忍大蛇丸',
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
      enemies: [
        { key: 'zaku', x: 9, y: 2, mods: { hp: 6, atk: -1 } },
        { key: 'sound_ninja', x: 10, y: 2, mods: { hp: -6, atk: -2, def: -1 } },
        { key: 'dosu', x: 9, y: 4, mods: { hp: 10, atk: 1 } },
        { key: 'orochimaru_grass', x: 8, y: 3 },
        { key: 'kin', x: 10, y: 6, mods: { hp: -4 } },
        { key: 'sound_ninja', x: 9, y: 7, mods: { hp: -6, atk: -2, def: -1 } },
      ],
      heroBonus: { hp: 14, atk: 2, def: 1 },
      bgm: 'bgm_battle', theme: 'death_forest', intro: 'ch4_pre', outro: 'ch4_after',
      preBg: 'scene_written_exam', postBg: 'scene_death_forest',
      props: [{ type: 'banner', x: 4, y: 1 }, { type: 'lantern', x: 1, y: 8 }, { type: 'lantern', x: 10, y: 0 }],
      event: 'ch4_boss_curse',
    },
    {
      id: 5, numeral: '第五章', name: '预选赛', subtitle: '中忍考试 · 砂之暴走', difficulty: 3,
      desc: '中央高塔地下的圆形石厅：淘汰预选赛的最后一战。李洛克与砂隐我爱罗的砂与体术激烈碰撞，正式考试前的生死对决。',
      objective: '击败砂隐三人组与音忍小兵',
      map: [
        'R S S S S S S S S S S R',
        'S S S S S S S S S S S S',
        'S S W S S S S S S W S S',
        'S S S S S S S S S S S S',
        'S S S S S S S S S S S S',
        'S S S S S S S S S S S S',
        'S S W S S S S S S W S S',
        'S S S S S S S S S S S S',
        'R S S S S S S S S S S R',
      ],
      heroes: [
        { key: 'naruto', x: 1, y: 1 }, { key: 'sasuke', x: 1, y: 3 }, { key: 'sakura', x: 1, y: 5 }, { key: 'lee', x: 1, y: 7 },
      ],
      enemies: [
        { key: 'temari', x: 10, y: 1 },
        { key: 'sound_ninja', x: 8, y: 2, mods: { hp: -8, atk: -2 } },
        { key: 'kankuro', x: 10, y: 4 },
        { key: 'sound_ninja', x: 8, y: 6, mods: { hp: -8, atk: -2 } },
        { key: 'gaara_boss', x: 10, y: 7 },
      ],
      heroBonus: { hp: 16, atk: 2, def: 1 },
      bgm: 'bgm_battle', theme: 'prelim', intro: 'ch5_pre', outro: 'ch5_after',
      preBg: 'scene_prelim_hall', postBg: 'scene_prelim_hall',
      props: [{ type: 'lantern', x: 3, y: 0 }, { type: 'lantern', x: 8, y: 0 }, { type: 'lantern', x: 3, y: 8 }, { type: 'lantern', x: 8, y: 8 }],
      event: 'ch5_gaara_down',
    },
  ];"""
rep(old, new)

# CAST additions
rep("    karasu: { name: '傀儡·乌鸦', title: '勘九郎的乌鸦傀儡', portrait: 'karasu', color: '#c8a8d8', side: 'right' },\n  };",
"""    karasu: { name: '傀儡·乌鸦', title: '勘九郎的乌鸦傀儡', portrait: 'karasu', color: '#c8a8d8', side: 'right' },
    hokage: { name: '猿飞日斩', title: '三代目火影', portrait: 'hokage', color: '#e8c060', side: 'left' },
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
  };""")

# DIALOGUES
anchor = """      { who: 'narrator', text: '波之国的战斗落下了帷幕。而在木叶的方向，中忍考试的战鼓即将擂响——' },
      { who: 'narrator', text: '【第一章 完 · 中忍考试篇 待续】' },
    ],
  };"""
newd = """      { who: 'narrator', text: '波之国的战斗落下了帷幕。而在木叶的方向，中忍考试的战鼓即将擂响——' },
      { who: 'narrator', text: '【第一章 完 · 中忍考试篇 待续】' },
    ],
    /* ---------- 第四章 · 死亡森林 ---------- */
    ch4_pre: [
      { who: 'narrator', bg: 'scene_konoha_street', text: '木叶村，忍者学校。一年一度的中忍考试即将开始，来自各国的新人忍者齐聚于此。' },
      { who: 'hokage', bg: 'scene_written_exam', text: '中忍考试……年轻忍者们展现火之意志的时刻到了。去吧，让我看看你们成长的模样。' },
      { who: 'naruto', bg: 'scene_written_exam', text: '佐助、小樱！这次中忍考试，我一定要让所有人都认可我，成为超越火影的忍者！' },
      { who: 'sasuke', bg: 'scene_written_exam', text: '哼……吊车尾的，别在笔试就被淘汰了。' },
      { who: 'sakura', bg: 'scene_written_exam', text: '你们两个别吵了！听说第一场考试是森乃伊比喜老师主考，题目非常难……' },
      { who: 'ibiki', bg: 'scene_written_exam', text: '第十题……现在放弃的人可以离开。但选择留下的人，就要有作为忍者的觉悟。' },
      { who: 'kakashi', bg: 'scene_written_exam', text: '嘛，总之，推荐你们参加中忍考试是我的判断。记住——团队合作，比什么都重要。' },
      { who: 'narrator', bg: 'scene_death_forest', text: '第一场笔试结束。第二场考试在死亡森林（第44演习场）展开——五天内，带着天地卷轴抵达中央高塔。' },
      { who: 'anko', bg: 'scene_death_forest', text: '欢迎来到死亡森林！规则只有一条——带着卷轴活着到达中央高塔。那么……开始吧！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '浓雾深处，一个披着草忍斗笠的身影悄然逼近第七班……' },
    ],
    ch4_after: [
      { who: 'narrator', bg: 'scene_death_forest', text: '蛇影退去，音忍三人组倒在林间。佐助捂着颈上的三勾玉咒印，勉强站了起来。' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '大蛇丸……那家伙，到底想在我身上留下什么……' },
      { who: 'sakura', bg: 'scene_death_forest', text: '佐助君！你的脖子……！鸣人，我们得赶紧去塔里找医疗忍者！' },
      { who: 'naruto', bg: 'scene_death_forest', text: '可恶……那家伙对大蛇丸来说，到底是什么目的！不过，我们三个人都活下来了，卷轴也还在！' },
      { who: 'kabuto', bg: 'scene_death_forest', text: '呵呵……不愧是第七班。我的情报里，大蛇丸会盯上佐助君，看来是真的。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '兜学长？你一直在跟着我们吗！啊不管了，总之先去中央高塔！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '死亡森林的试炼结束，但更大的考验——预选赛，正在塔底等待着他们。' },
    ],
    /* ---------- 第五章 · 预选赛 ---------- */
    ch5_pre: [
      { who: 'narrator', bg: 'scene_prelim_hall', text: '中央高塔地下的圆形石厅。由于通过第二场的队伍过多，第三场正式考试前，将进行一场淘汰预选赛。' },
      { who: 'genma', bg: 'scene_prelim_hall', text: '月光，身体没事吧？今天的预选赛就由你来主持。' },
      { who: 'hayate', bg: 'scene_prelim_hall', text: '咳……没问题。那么，预选赛现在开始。规则很简单——一对一，认输或倒下即败。接下来是第七班与砂隐的团队淘汰战！' },
      { who: 'shikamaru', bg: 'scene_prelim_hall', text: '哎……真是麻烦，通过第二场的人居然这么多。' },
      { who: 'ino', bg: 'scene_prelim_hall', text: '佐助君加油！我可是会一直看着你的哦！' },
      { who: 'choji', bg: 'scene_prelim_hall', text: '我、我还没吃够薯片呢……不过也会好好给大家加油的。' },
      { who: 'kiba', bg: 'scene_prelim_hall', text: '鸣人那家伙，可别在这里就输掉啊！赤丸，对吧？' },
      { who: 'hinata', bg: 'scene_prelim_hall', text: '鸣人君……请、请一定要加油……' },
      { who: 'shino', bg: 'scene_prelim_hall', text: '……这场预选赛，会是很好的观察机会。' },
      { who: 'tenten', bg: 'scene_prelim_hall', text: '李洛克，让我看看你修行的成果吧！' },
      { who: 'anko', bg: 'scene_prelim_hall', text: '小鬼们倒是很有精神嘛。月光，开始吧。' },
      { who: 'sasuke', bg: 'scene_prelim_hall', text: '……（喘着粗气）咒印还在隐隐作痛，必须速战速决。' },
      { who: 'naruto', bg: 'scene_prelim_hall', text: '佐助那家伙，被大蛇丸的咒印弄得查克拉紊乱了……可恶，我们也不能输！' },
      { who: 'lee', bg: 'scene_prelim_hall', text: '青春就是燃烧！李洛克，参上！无论对手是谁，我都会用这双拳头证明努力可以超越天才！' },
      { who: 'gaara', bg: 'scene_prelim_hall', text: '……妈妈告诉我，杀了你们……才能证明我的存在。来吧，让我看看你们的实力。' },
      { who: 'guy', bg: 'scene_prelim_hall', text: '小李！记住，真正的胜利，是守护自己重要的人！去吧！' },
      { who: 'narrator', bg: 'scene_prelim_hall', text: '预选赛的最后一战，李洛克对砂隐的我爱罗——砂与体术的激烈碰撞，即将开始。' },
    ],
    ch5_after: [
      { who: 'narrator', bg: 'scene_prelim_hall', text: '砂尘落定。李洛克倒在碎裂的地面上，却仍倔强地想要站起。' },
      { who: 'lee', bg: 'scene_prelim_hall', text: '我还……还能战斗！只要还能站起来，我的青春就没有结束！' },
      { who: 'guy', bg: 'scene_prelim_hall', text: '够了，小李！你已经充分证明了自己……老师，我为你骄傲。' },
      { who: 'naruto', bg: 'scene_prelim_hall', text: '李！你这家伙……太帅了。我也不会输的，正式考试的时候，我一定会让所有人刮目相看！' },
      { who: 'gaara', bg: 'scene_prelim_hall', text: '……有趣。漩涡鸣人、宇智波佐助。正式考试，我会让你们知道什么是真正的恐惧。' },
      { who: 'sakura', bg: 'scene_prelim_hall', text: '李洛克他伤得很重……我来先帮他做紧急处理。还有，决赛的抽签结果出来了！' },
      { who: 'narrator', bg: 'scene_prelim_hall', text: '正式考试的对手已经确定——鸣人对日向宁次，佐助对我爱罗。而会场之外，阴谋的种子已经发芽。' },
    ],
  };"""
rep(anchor, newd)

old_end = """  const ENDING_TEXT = [
    '波之国·鸣门大桥的战斗落下了帷幕。',
    '第七班第一次并肩作战，在生死之间守住了同伴与忍道。',
    '不久之后，木叶村将迎来新一届中忍考试——',
    '少年们的下一段征程，正悄然拉开序幕。',
  ];"""
new_end = """  const ENDING_TEXT = [
    '波之国·鸣门大桥的战斗落下了帷幕，中忍考试篇也一路走到预选赛的终场。',
    '死亡森林的浓雾与蛇影、塔底石厅的砂之暴走，都见证了少年们的成长与觉悟。',
    '正式考试的对手已经确定——鸣人对日向宁次，佐助对我爱罗。',
    '而会场之外，阴谋的种子已经发芽；少年们的下一段征程，正悄然拉开序幕。',
  ];"""
rep(old_end, new_end)

io.open(p, 'w', encoding='utf-8').write(s)
print('data patch2 ok')
