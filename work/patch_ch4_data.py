# -*- coding: utf-8 -*-
"""第四章「正式赛」数据：黑装束皮肤解锁/头像立绘映射、CHAPTERS[4]、CAST、DIALOGUES、ENDING_TEXT。"""
import io

p = 'D:/NarutoTactics/js/data.js'
s = io.open(p, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:80]
    s = s.replace(a, b, 1)


# 1) 黑装束皮肤元信息（立绘头像/解锁说明）
rep("""      black: {
        name: '黑装束', short: '黑装束',
        desc: '深色劲装与护额（动作与原色素材表一一对应）',""",
    """      black: {
        name: '黑装束', short: '黑装束',
        portrait: 'sasuke_black', avatar: 'sasuke_black',
        desc: '深色劲装与护额（动作与原色素材表一一对应；通关第四章后解锁）',""", 'skin portrait')

rep("""        // 黑装束专属奥义图：千鸟替换为黑装束特写；写轮眼·开新增专属特写（仅黑装束使用）""",
    """        // 黑装束专属奥义图：千鸟替换为黑装束特写；写轮眼·开新增专属特写（仅黑装束使用）
        // 皮肤解锁规则：通关第四章（save.cleared 含 4）后可在标题/选人页切换；第四章剧情内全程强制黑装束""", 'skin note')

# 2) CHAPTERS 第四章
rep("""      script: 'ch3_prelims',
    },
  ];""",
    """      script: 'ch3_prelims',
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
  ];""", 'chapter 4')

# 3) CAST
rep("""    yoroi: { name: '赤胴铠', title: '音忍 · 查克拉吸收', portrait: 'sound_ninja', color: '#c59bff', side: 'right' },
  };""",
    """    yoroi: { name: '赤胴铠', title: '音忍 · 查克拉吸收', portrait: 'sound_ninja', color: '#c59bff', side: 'right' },
    sasuke_black: { name: '宇智波佐助', title: '复仇的写轮眼', portrait: 'sasuke_black', color: '#7f9bff', side: 'left' },
    anbu1: { name: '暗部忍者', title: '木叶暗部', portrait: 'anbu1', color: '#9aa8c8', side: 'right' },
    anbu2: { name: '暗部忍者', title: '木叶暗部', portrait: 'anbu2', color: '#9aa8c8', side: 'right' },
  };""", 'cast')

# 4) DIALOGUES 第四章
rep("""      { who: 'narrator', text: '【第三章 完 · 中忍考试篇 待续】' },
    ],
  };""",
    """      { who: 'narrator', text: '【第三章 完 · 中忍考试篇 待续】' },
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
      { who: 'narrator', bg: 'scene_exam_arena', text: '一个月后——中忍考试正式赛，在万人瞩目的会场如期开幕。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '各位久等了。我是本场主考官，不知火玄间。规则很简单：一对一，直到一方倒下或认输。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '胜者晋级，败者淘汰。第一场——漩涡鸣人 对 日向宁次！' },
      { who: 'neji', bg: 'scene_exam_arena', text: '鸣人。吊车尾的命运，从出生起就已经注定。今天，我会在这里证明这一点。' },
      { who: 'naruto', bg: 'scene_exam_arena', text: '命运命运，吵死了！我要用这场胜利，把日向宁次你那套歪理彻底打碎！' },
      { who: 'naruto', bg: 'scene_exam_arena', text: '放马过来吧，宁次！' },
    ],
    ch4_f1_post: [
      { who: 'genma', bg: 'scene_exam_arena', text: '第一场，胜者——漩涡鸣人！' },
      { who: 'narrator', bg: 'scene_exam_arena', text: '会场一片哗然。就在此时，主考官翻开了下一场的对阵表。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '第二场——宇智波佐助 对 砂隐·我爱罗！' },
      { who: 'narrator', bg: 'scene_exam_arena', text: '佐助的座位空着，迟迟没有人走上场。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '宇智波佐助选手尚未到场……按照规则，应判——' },
      { who: 'gaara', bg: 'scene_exam_arena', text: '……等等。' },
      { who: 'gaara', bg: 'scene_exam_arena', text: '我要和他打。延期……我允许。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '……既然我爱罗选手愿意接受延期，本场顺延至之后进行。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '第三场——勘九郎 对 油女志乃！' },
      { who: 'kankuro', bg: 'scene_exam_arena', text: '喂喂……和那个玩虫子的家伙打？我可不想把乌鸦的底牌提前露出来。' },
      { who: 'kankuro', bg: 'scene_exam_arena', text: '我弃权！这一场，算他赢好了。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '勘九郎选手弃权——油女志乃不战而胜！' },
      { who: 'genma', bg: 'scene_exam_arena', text: '第四场——手鞠 对 奈良鹿丸！' },
      { who: 'shikamaru', bg: 'scene_exam_arena', text: '啊……好麻烦。我弃权，我弃权——' },
      { who: 'naruto', bg: 'scene_exam_arena', text: '喂，鹿丸！好不容易轮到你上场了，别磨磨蹭蹭的，去啊！' },
      { who: 'narrator', bg: 'scene_exam_arena', text: '鸣人从背后一推，鹿丸踉踉跄跄地被推到了场中央。' },
      { who: 'shikamaru', bg: 'scene_exam_arena', text: '……真是的。麻烦死了。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '奈良鹿丸选手已入场——第四场，开始！' },
    ],
    ch4_shika_surrender: [
      { who: 'narrator', bg: 'scene_exam_arena', text: '影子模仿术牢牢锁住了手鞠，胜负的天平已经彻底倒向鹿丸。' },
      { who: 'temari', bg: 'scene_exam_arena', text: '怎么会……连风刃的轨迹都被看穿了？' },
      { who: 'shikamaru', bg: 'scene_exam_arena', text: '……赢了。不过，到此为止了。' },
      { who: 'shikamaru', bg: 'scene_exam_arena', text: '我的查克拉已经不够维持影子了。继续拖下去，只会输得更难看。' },
      { who: 'shikamaru', bg: 'scene_exam_arena', text: '我认输。' },
      { who: 'temari', bg: 'scene_exam_arena', text: '喂！你明明还有机会——' },
      { who: 'shikamaru', bg: 'scene_exam_arena', text: '这次算你走运。下次再对上，我可不会再输了。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '奈良鹿丸选手认输——胜者，手鞠！' },
    ],
    ch4_sasuke_absent: [
      { who: 'narrator', bg: 'scene_exam_arena', text: '第四场结束，考官不知火玄间看了看怀表，眉头微微皱起。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '接下来的比赛……宇智波佐助 对 砂隐·我爱罗。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '宇智波佐助选手仍未到场。这是最后一次确认，若再不出现，本场将直接判——' },
      { who: 'narrator', bg: 'scene_exam_arena', text: '话音未落，会场中央突然腾起一阵白烟。' },
    ],
    ch4_sasuke_arrive: [
      { who: 'genma', bg: 'scene_exam_arena', text: '……瞬身之术？来者何人！' },
      { who: 'sasuke_black', bg: 'scene_exam_arena', text: '宇智波·佐助。' },
      { who: 'kakashi', bg: 'scene_exam_arena', text: '抱歉抱歉，路上耽搁了一点。……那个，这场比赛，已经被判负了吗？' },
      { who: 'genma', bg: 'scene_exam_arena', text: '没有。我爱罗选手之前主动要求延期，所以这一场还没有判负。' },
      { who: 'kakashi', bg: 'scene_exam_arena', text: '那就好。……佐助，去吧。' },
      { who: 'gaara', bg: 'scene_exam_arena', text: '……宇智波佐助。你终于来了。' },
      { who: 'sasuke_black', bg: 'scene_exam_arena', text: '……我爱罗。这场比试，我不会再让你逃掉了。' },
      { who: 'genma', bg: 'scene_exam_arena', text: '宇智波佐助 对 我爱罗——第二场延期赛，开始！' },
    ],
    ch4_ball_enter: [
      { who: 'narrator', bg: 'scene_exam_arena', text: '砂之护盾在雷光下崩散，我爱罗第一次在众人面前露出慌乱的神色。' },
      { who: 'gaara', bg: 'scene_exam_arena', text: '……妈妈……沙子在……' },
      { who: 'narrator', bg: 'scene_exam_arena', text: '下一秒，细沙从地面翻涌而起，将我我爱罗整个人一层层包裹——' },
      { who: 'kankuro', bg: 'scene_exam_arena', text: '喂……我爱罗那家伙，该不会要用那个吧？' },
      { who: 'temari', bg: 'scene_exam_arena', text: '在这种地方？……不行，得想办法让他停下来！' },
      { who: 'sasuke_black', bg: 'scene_exam_arena', text: '……普通的术伤不到那个沙球。' },
      { who: 'sasuke_black', bg: 'scene_exam_arena', text: '看来，只能拿出这一个月新学的术了——千鸟。' },
    ],
    ch4_after_chidori: [
      { who: 'narrator', bg: 'scene_exam_arena', text: '蓝白的雷光贯穿沙球，沙壳被硬生生撕开一道焦黑的裂口。' },
      { who: 'guy', bg: 'scene_exam_arena', text: '卡卡西！你那是什么东西！把那种危险的忍术教给一个孩子，像话吗！' },
      { who: 'kakashi', bg: 'scene_exam_arena', text: '嘛嘛……你不也一样？把八门遁甲那种更危险的体术，教给了小李。' },
      { who: 'guy', bg: 'scene_exam_arena', text: '呜……这、这不一样！小李的青春是——' },
      { who: 'lee', bg: 'scene_exam_arena', text: '凯老师……我下次也一定会用八门遁甲证明自己！' },
      { who: 'naruto', bg: 'scene_exam_arena', text: '好厉害……那就是佐助的千鸟吗！' },
      { who: 'sakura', bg: 'scene_exam_arena', text: '佐助君……可是我爱罗的样子好像有点不对劲！' },
      { who: 'kankuro', bg: 'scene_exam_arena', text: '糟了……我爱罗快压不住了。' },
      { who: 'temari', bg: 'scene_exam_arena', text: '偏偏在这种时候！再这样下去，会影响到计划的！' },
    ],
    ch4_release_maki: [
      { who: 'narrator', bg: 'scene_exam_arena', text: '沙球从内部崩塌，碎沙滑落。露出的，是半身已被砂铠覆盖、面目扭曲的我爱罗。' },
      { who: 'maki', bg: 'scene_exam_arena', text: '我爱罗！够了！不要忘记计划！信号已经发出了！' },
      { who: 'gaara', bg: 'scene_exam_arena', text: '……妈妈……在叫我的名字……' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '轰——！会场外突然传来剧烈的震动，天空被紫色的结界笼罩。' },
      { who: 'hokage', bg: 'scene_konoha_crush', text: '……大蛇丸！' },
      { who: 'genma', bg: 'scene_konoha_crush', text: '这、这是怎么回事！会场被包围了！' },
      { who: 'kakashi', bg: 'scene_konoha_crush', text: '……木叶崩溃计划吗！' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '音忍与砂忍的奇袭同时发动——大蛇丸谋划的木叶崩溃计划，正式拉开了帷幕。' },
    ],
    ch4_sand_vanish: [
      { who: 'narrator', bg: 'scene_exam_arena', text: '混乱之中，两团白烟落在沙球旁。手鞠与勘九郎出现在我爱罗身边。' },
      { who: 'temari', bg: 'scene_exam_arena', text: '我爱罗，别打了，我们得走了。' },
      { who: 'kankuro', bg: 'scene_exam_arena', text: '喂、喂……别这样盯着我啊！计划已经开始了，再待下去会被木叶的人拖住！' },
      { who: 'gaara', bg: 'scene_exam_arena', text: '……对不起……对不起……' },
      { who: 'narrator', bg: 'scene_exam_arena', text: '三人对视一眼，齐声结印。又一阵烟雾散开，砂隐三人已从会场中消失了。' },
    ],
    ch4_after: [
      { who: 'narrator', bg: 'scene_konoha_crush', text: '会场陷入一片混战，紫色的结界将三代火影困在屋顶之上。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '宇智波佐助望着砂隐三人消失的方向，写轮眼里映着远处冲天的烟尘。' },
      { who: 'sasuke_black', bg: 'scene_konoha_crush', text: '……木叶崩溃计划。大蛇丸……这一切，都还远没有结束。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '中忍考试正式赛，就这样在战火中被迫中止。少年们的下一场战斗，才刚刚开始。' },
      { who: 'narrator', bg: 'scene_konoha_crush', text: '【第四章 完 · 木叶崩溃篇 待续】' },
    ],
  };""", 'dialogues')

# 5) ENDING_TEXT
rep("""  const ENDING_TEXT = [
    '波之国·鸣门大桥的战斗落下了帷幕，中忍考试篇也一路走到预选赛的终场。',
    '死亡森林的浓雾与蛇影、中央高塔塔底的一对一与三场青春对决，都见证了少年们的成长与觉悟。',
    '正式考试的对手已经确定——鸣人对日向宁次，佐助对我爱罗。',
    '而会场之外，阴谋的种子已经发芽；少年们的下一段征程，正悄然拉开序幕。',
  ];""",
    """  const ENDING_TEXT = [
    '中忍考试正式赛在战火中被迫中止。砂隐三人消失于烟尘，我爱罗那半尾兽化的身躯与最后一声“对不起”，仍留在佐助眼中。',
    '大蛇丸的木叶崩溃计划正式发动，紫色结界笼罩屋顶，三代火影独自面对昔日的弟子。',
    '鸣人、鹿丸、佐助……少年们在各自的战场上，第一次直面忍界的残酷。',
    '木叶的下一场战斗，才刚刚开始。',
  ];""", 'ending')

# 6) TIPS：黑装束解锁 / 第四章提示
rep("""    '第三章·预选赛是三场 1 对 1：第一场佐助忌惮咒印只能用普攻与「狮子连弹」（第三章起取代体术连段，通关第三章后永久生效），赤胴铠的「查克拉吸收·铠」会夺走你的查克拉；第二场操控鹿丸对金，第三场操控鸣人对牙与兽人分身。之后还有三场不受操控的剧情表演战。',""",
    """    '第三章·预选赛是三场 1 对 1：第一场佐助忌惮咒印只能用普攻与「狮子连弹」（第三章起取代体术连段，通关第三章后永久生效），赤胴铠的「查克拉吸收·铠」会夺走你的查克拉；第二场操控鹿丸对金，第三场操控鸣人对牙与兽人分身。之后还有三场不受操控的剧情表演战。',
    '第四章·正式赛分为多场对决：操控鸣人对宁次、操控鹿丸对手鞠（取得优势后鹿丸会因查克拉不足认输）、操控佐助对我爱罗。我爱罗半血以下会缩成沙球：沙球不可移动、靠近会被沙刺攻击，且所有忍术只能造成 1 点伤害——只有奥义·千鸟能正常破防。第四章全程佐助使用「黑装束」，通关第四章后黑装束皮肤解锁，可在标题与选人界面切换。',""", 'tips')

io.open(p, 'w', encoding='utf-8').write(s)
print('data.js patched')
