# -*- coding: utf-8 -*-
"""木叶崩溃分篇：新增第五章「木叶崩溃·前篇」（森林追击）与对白/砂分身/帕克，原屋顶篇改为第六章「木叶崩溃·后篇」。"""
import io

P = 'D:/NarutoTactics/js/data.js'
s = io.open(P, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:120]
    s = s.replace(a, b, 1)


# ---------------- UNIT_DEFS: gaara_sand_clone ----------------
rep("""    /* 木叶：李洛克（体术 · 八门遁甲；移动距离 6 高于其他角色） */""",
"""    /* 第五章 前篇：我爱罗的砂分身（由脚本在最终战开场召唤 2 个；不设 isClone，不会被一击秒杀，可普攻/砂手里剑） */
    gaara_sand_clone: {
      key: 'gaara_sand_clone', name: '砂分身', title: '我爱罗的砂之分身', role: '砂遁 · 分身',
      hp: 180, atk: 26, def: 11, move: 4, crit: 10, chakra: 40, maxChakra: 80, regen: 12,
      skills: ['gaara_basic', 'gaara_shuriken'],
      sprite: { idle: 'gaara_beast_idle', move: 'gaara_beast_move', hurt: 'gaara_beast_hurt', attack: 'gaara_beast_attack', cast: 'gaara_beast_cast' },
      scale: 2.0, portrait: 'gaara', color: '#d9b06a',
      quote: '……砂之分身。',
    },
    /* 木叶：李洛克（体术 · 八门遁甲；移动距离 6 高于其他角色） */""", 'gaara_sand_clone')

# ---------------- CHAPTERS: new id5 前篇 + old id5 -> id6 后篇 ----------------
new_ch5a = """    {
      id: 5, numeral: '第五章', name: '木叶崩溃 · 前篇', subtitle: '砂隐追击 · 森林决战', difficulty: 5,
      desc: '会场大乱，佐助孤身追击带走我爱罗的砂隐三人；志乃、鸣人与小樱相继赶到，森林中的追击战就此展开。',
      objective: '森林追击：佐助与志乃迎战勘九郎、手鞠',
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
      /* 第一战：佐助 VS 勘九郎 & 手鞠；战斗开始后志乃自动加入（脚本 ch5a_forest） */
      heroes: [{ key: 'sasuke', x: 2, y: 5 }],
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
      objective: '屋顶决战：操控三代目火影迎战大蛇丸',"""
rep("""    {
      id: 5, numeral: '第五章', name: '木叶崩溃', subtitle: '火之意志 · 屋顶决战', difficulty: 5,
      desc: '紫色结界封住屋顶，三代目火影与大蛇丸师徒对峙，木叶崩溃计划全面发动。',
      objective: '屋顶决战：操控三代目火影迎战大蛇丸',""", new_ch5a, 'chapter ids')
rep("""      /* 第五章剧情脚本（battle.js 内由 scriptId 'ch5_rooftop' 驱动）：""",
    """      /* 第六章（原第五章）剧情脚本（battle.js 内由 scriptId 'ch5_rooftop' 驱动）：""", 'comment ch6')

# ---------------- CAST: pakkun ----------------
rep("""    hokage: { name: '猿飞日斩', title: '三代目火影', portrait: 'hokage', color: '#e8c060', side: 'left' },""",
"""    hokage: { name: '猿飞日斩', title: '三代目火影', portrait: 'hokage', color: '#e8c060', side: 'left' },
    pakkun: { name: '帕克', title: '旗木卡卡西的忍犬', portrait: 'pakkun', color: '#d8a878', side: 'left' },""", 'CAST pakkun')

# ---------------- DIALOGUES ----------------
rep("""    ch4_after: [""", """    /* ---------- 第五章 · 木叶崩溃 前篇（森林追击） ---------- */
    ch5a_pre: [
      { who: 'narrator', bg: 'scene_konoha_crush', text: '中忍考试会场四周烟尘四起，音忍与砂隐的袭击让原本的决赛彻底陷入混乱。' },
      { who: 'sakura', bg: 'scene_konoha_crush', text: '佐助君！你的伤还没好，别乱来！' },
      { who: 'sasuke', bg: 'scene_konoha_crush', text: '……我爱罗要逃了。那家伙……我必须亲自追上去。' },
      { who: 'naruto', bg: 'scene_konoha_crush', text: '佐助！等等，一个人去太危险了！' },
      { who: 'kakashi', bg: 'scene_konoha_crush', text: '鸣人、小樱，快去支援佐助！这里交给我和其他上忍处理！' },
      { who: 'naruto', bg: 'scene_konoha_crush', text: '明白！佐助，等着我们！' },
      { who: 'sakura', bg: 'scene_konoha_crush', text: '我们也走，鸣人！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '森林深处，佐助终于追上了带着我爱罗撤离的砂隐三人。' },
      { who: 'temari', bg: 'scene_death_forest', text: '这家伙怎么阴魂不散……我爱罗已经撑不住了，不能在这里被他拖住！' },
      { who: 'kankuro', bg: 'scene_death_forest', text: '喂喂，刚才那一下还没让你长记性吗？想追我爱罗，先过我们这一关！' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '把「舞之砂」我爱罗交出来。否则，就在这里把你们全部击倒。' },
      { who: 'temari', bg: 'scene_death_forest', text: '哼，口气倒不小……那就在这儿解决你！' },
      { who: 'kankuro', bg: 'scene_death_forest', text: '上吧，手鞠！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '佐助独自迎上勘九郎与手鞠——就在战斗一触即发之际，一道身影悄然掠入林间。' },
    ],
    ch5a_shino: [
      { who: 'sasuke', text: '油女志乃……？你怎么会在这里。' },
      { who: 'shino', text: '我从会场一路跟着你过来的。准确地说，更早之前，我就在你身上放了一只雌虫，用来追踪你的位置。' },
      { who: 'sasuke', text: '……原来如此。你倒是一点都没变，做事还是这么滴水不漏。' },
      { who: 'shino', text: '我原本的中忍考试对手，就是那边的勘九郎。既然在这里遇上了，就由我来对付他。' },
      { who: 'sasuke', text: '哼……那就并肩作战吧。' },
      { who: 'narrator', text: '志乃肩头的寄坏虫嗡嗡盘旋，与佐助并肩挡在砂隐两人面前——战斗正式开始！' },
    ],
    ch5a_after_fight1: [
      { who: 'kankuro', text: '手鞠！带着我爱罗先走！这里我来断后！' },
      { who: 'temari', text: '可是你一个人……！' },
      { who: 'kankuro', text: '别废话，快走！要是让木叶的人追上我爱罗，我们的计划就全完了！' },
      { who: 'shino', text: '佐助，这里交给我。你去追我爱罗吧。' },
      { who: 'sasuke', text: '你一个人没关系吗？' },
      { who: 'shino', text: '我原本的中忍考试对手就是他。而且——十分钟之后，我就会去支援你。' },
      { who: 'sasuke', text: '十分钟？到那时候，我早就结束战斗了。' },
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
      { who: 'sasuke', text: '……正合我意。' },
    ],
    ch5a_rescue: [
      { who: 'narrator', bg: 'scene_death_forest', text: '就在佐助即将被狂乱的砂砾吞没时，两道身影冲进了林间。' },
      { who: 'naruto', bg: 'scene_death_forest', text: '佐助——！！' },
      { who: 'sakura', bg: 'scene_death_forest', text: '佐助君！撑住，我马上为你治疗！' },
      { who: 'narrator', bg: 'scene_death_forest', text: '小樱跪在佐助身旁，双手泛起绿色的医疗查克拉，掌仙术的光芒缓缓包裹住他的伤口。' },
      { who: 'sakura', bg: 'scene_death_forest', text: '……伤口已经止血了，查克拉也恢复到了满状态。可是我爱罗的查克拉……比之前还要可怕。' },
      { who: 'sasuke', bg: 'scene_death_forest', text: '……鸣人，小樱。小心点，这家伙已经完全失去理智了。' },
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
    ch4_after: [""", 'ch5a dialogues')

# ch4_after 末句
rep("""      { who: 'narrator', bg: 'scene_konoha_crush', text: '【第四章 完 · 下一章「木叶崩溃」】' },""",
    """      { who: 'narrator', bg: 'scene_konoha_crush', text: '【第四章 完 · 下一章「木叶崩溃 · 前篇」】' },""", 'ch4_after line')

# 后篇 ch5_pre 与原结尾衔接（避免重复「好久不见，猿飞老师」）
rep("""    ch5_pre: [
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '会场屋顶。紫色的结界如巨蛋般笼罩四野，将屋顶与外界彻底隔绝。' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '猿飞日斩摘下火影斗笠，望着对面那张熟悉而陌生的脸。' },
      { who: 'hokage', bg: 'scene_rooftop_duel', text: '大蛇丸……你终究还是走上了这条路。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '呵呵呵……猿飞老师，好久不见。木叶的和平已经让你老态龙钟了，这个村子，该由我来重新定义。' },
      { who: 'hokage', bg: 'scene_rooftop_duel', text: '只要我还站在这里，就不会让你再伤害村子的任何一个人。火之意志，可不是你这种人能折断的。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '那就让我看看——老师，你还能燃烧到几时！' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '结界之内，师徒二人摆开架势。屋顶决战，一触即发。' },
    ],""",
"""    ch5_pre: [
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '屋顶之上，紫色的结界如巨蛋般笼罩四野，将师徒二人与外界彻底隔绝。' },
      { who: 'hokage', bg: 'scene_rooftop_duel', text: '大蛇丸……你终究还是走上了这条路。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '呵呵呵……多年不见，老师还是这么爱讲大道理。木叶的和平已经让你老态龙钟了，这个村子，该由我来重新定义。' },
      { who: 'hokage', bg: 'scene_rooftop_duel', text: '只要我还站在这里，就不会让你再伤害村子的任何一个人。火之意志，可不是你这种人能折断的。' },
      { who: 'orochimaru', bg: 'scene_rooftop_duel', text: '那就让我看看——老师，你还能燃烧到几时！' },
      { who: 'narrator', bg: 'scene_rooftop_duel', text: '结界之内，师徒二人摆开架势。屋顶决战，一触即发。' },
    ],""", 'ch5_pre dedupe')

io.open(P, 'w', encoding='utf-8').write(s)
print('data.js ch5a patched; chars:', len(s))
