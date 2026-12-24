/* NarutoTactics - asset manifest & loader (works from file:// as well as http://) */
(function (root) {
  'use strict';

  const UNITS = ['naruto_idle', 'naruto_move', 'naruto_hurt', 'naruto_basic', 'naruto_rasengan', 'naruto_clone_cast', 'naruto_cast', 'naruto_low', 'naruto_faint', 'naruto_combo_clone', 'naruto_combo_pursuit', 'naruto_attack',
    'sasuke_idle', 'sasuke_move', 'sasuke_hurt', 'sasuke_attack', 'sasuke_cast', 'sasuke_lion1', 'sasuke_lion2', 'sasuke_lion3', 'sasuke_chidori', 'sasuke_seal', 'sasuke_chidori_finish', 'sasuke_fireball', 'sasuke_dash_kick', 'sasuke_flip_kick',
    // 佐助皮肤「黑装束」：与原色动作表一一对应的 9 条动作（2026-12-23 work/build_sasuke_black_skin_assets.py）
    'sasuke_black_idle', 'sasuke_black_move', 'sasuke_black_hurt', 'sasuke_black_attack', 'sasuke_black_cast', 'sasuke_black_lion1', 'sasuke_black_lion2', 'sasuke_black_lion3', 'sasuke_black_fireball',
    // 佐助皮肤「黑装束」·奥义千鸟两段融合动画（2026-12-23 work/build_sasuke_black_chidori_assets.py）
    'sasuke_black_seal', 'sasuke_black_chidori_finish',
    'kakashi_idle', 'kakashi_move', 'kakashi_hurt', 'kakashi_attack', 'kakashi_cast', 'kakashi_raikiri', 'kakashi_fireball',
    'sakura_idle', 'sakura_move', 'sakura_hurt', 'sakura_basic', 'sakura_punch', 'sakura_heal', 'sakura_attack', 'sakura_cast',
    'neji_idle', 'neji_move', 'neji_attack', 'neji_cast', 'neji_hurt', 'neji_low', 'neji_faint', 'neji_kaiten', 'neji_combo', 'neji_64hit',
    'itachi_idle', 'itachi_move', 'itachi_hurt', 'itachi_attack', 'itachi_fireball', 'itachi_amaterasu',
    'orochimaru_idle', 'orochimaru_move', 'orochimaru_hurt', 'orochimaru_attack', 'orochimaru_cast', 'orochimaru_manda', 'manda_summon',
    'itachi_tsukuyomi',
    'zabuza', 'zabuza_idle', 'zabuza_move', 'zabuza_hurt', 'zabuza_attack', 'zabuza_prison', 'zabuza_clone_cast', 'zabuza_dragon', 'zabuza_mist',
    'haku', 'haku_idle', 'haku_move', 'haku_hurt', 'haku_attack', 'haku_cast',
    'kisame', 'kabuto', 'kabuto_zhan', 'sound_ninja_idle', 'sound_ninja_move', 'sound_ninja_attack', 'sound_ninja_hurt',
    'mist_ninja_idle', 'mist_ninja_move', 'mist_ninja_attack', 'mist_ninja_hurt', 'hashirama_idle', 'tobirama_idle', 'training_dummy',
    'zaku_idle', 'zaku_move', 'zaku_attack', 'zaku_cast', 'zaku_slam', 'zaku_guard', 'zaku_hurt', 'zaku_faint',
    'dosu_idle', 'dosu_move', 'dosu_attack', 'dosu_special', 'dosu_charge', 'dosu_ult', 'dosu_hurt', 'dosu_faint',
    'kin_idle', 'kin_move', 'kin_attack', 'kin_cast', 'kin_bell', 'kin_up', 'kin_hurt', 'kin_faint',
    'temari_idle', 'temari_move', 'temari_attack', 'temari_skill', 'temari_ult', 'temari_hurt',
    'kankuro_idle', 'kankuro_move', 'kankuro_attack', 'kankuro_skill', 'kankuro_hurt', 'kankuro_kuroari',
    'karasu_idle', 'karasu_move', 'karasu_attack', 'karasu_skill', 'karasu_ult',
    'gaara_idle', 'gaara_move', 'gaara_attack', 'gaara_cast', 'gaara_hurt',
    'gaara_beast_idle', 'gaara_beast_move', 'gaara_beast_attack', 'gaara_beast_cast', 'gaara_beast_hurt',
    // 我爱罗·沙球形态（第四章 正式赛 球.png：变身/待机/攻击/解除）
    'gaara_ball_transform', 'gaara_ball_idle', 'gaara_ball_attack', 'gaara_ball_release',
    // 第四章 NPC 待机：主考官不知火玄间（玄间.gif）、卡卡西登场待机（待机2.gif）
    'genma_idle', 'kakashi_idle2', 'hokage_idle',
    'lee_idle', 'lee_move', 'lee_attack', 'lee_cast', 'lee_hurt', 'lee_skill', 'lee_skill2a', 'lee_skill2b',
    'ino_idle', 'ino_move', 'ino_attack', 'ino_cast', 'ino_hurt', 'ino_coma', 'ino_faint', 'ino_flower', 'ino_soul',
    'choji_idle', 'choji_move', 'choji_hurt', 'choji_attack', 'choji_skill1', 'choji_giant', 'choji_shrink',
    'choji_skill2', 'choji_skill3', 'choji_aoy1', 'choji_aoy2', 'choji_aoy3',
    'shikamaru_idle', 'shikamaru_move', 'shikamaru_hurt', 'shikamaru_attack', 'shikamaru_cast',
    'kiba_idle', 'kiba_move', 'kiba_hurt', 'kiba_combo', 'kiba_skill1', 'kiba_skill1end', 'kiba_skill2', 'kiba_skill3', 'kiba_dogappear',
    'hinata_idle', 'hinata_move', 'hinata_hurt', 'hinata_attack', 'hinata_cast', 'hinata_low', 'hinata_faint',
    'shino_idle', 'shino_move', 'shino_attack', 'shino_cast', 'shino_hurt', 'shino_low', 'shino_faint', 'shino_skill1', 'shino_bugappear', 'shino_bugsustain', 'shino_humanappear'];
  const FX = ['fx_amaterasu', 'fx_black_flame', 'fx_buff', 'fx_chidori', 'fx_chidori_ult', 'fx_earth_wall', 'fx_eye_red', 'fx_fireball',
    'fx_genjutsu', 'fx_heal', 'fx_ice', 'fx_ice_spikes', 'fx_kusanagi', 'fx_manda', 'fx_manda_swarm', 'fx_neji_bagua', 'fx_oodama', 'fx_petals', 'fx_raikiri', 'fx_raikiri_ult',
    'fx_rasengan', 'fx_rasengan_hold', 'fx_sharingan', 'fx_slam', 'fx_smoke', 'fx_snake', 'fx_water', 'fx_water_dragon', 'fx_water_dragon_leap',
    'fx_water_prison', 'fx_wall', 'fx_wall_break', 'fx_zaku_wind', 'fx_zaku_quake', 'fx_kin_bell', 'fx_tornado', 'fx_wind_field', 'fx_wind_burst',
    'fx_sand_coffin', 'fx_sand_crush', 'fx_sand_burst', 'fx_sand_shield', 'fx_shukaku_shield_a', 'fx_shukaku_shield_b', 'fx_sand_burial', 'fx_sand_tile',
    'fx_lee_vanish', 'fx_lee_kickup', 'fx_lee_wrap', 'fx_lee_fall', 'fx_lee_rin_vanish', 'fx_lee_rin_show', 'fx_ino_heart',
    'fx_shikamaru_kunai', 'fx_shino_scatter', 'fx_shino_tornado', 'fx_shino_swarm_appear', 'fx_shino_swarm_idle', 'fx_shino_swarm_fade'];
  const PORTRAITS = ['naruto', 'sasuke', 'sasuke_black', 'kakashi', 'sakura', 'neji', 'itachi', 'orochimaru', 'zabuza', 'haku', 'kisame',
    'kabuto', 'sound_ninja', 'mist_ninja', 'hashirama', 'zaku', 'dosu', 'kin', 'temari', 'kankuro', 'karasu', 'gaara', 'gaara_beast', 'lee',
    'hokage', 'ibiki', 'anko', 'genma', 'hayate', 'guy', 'maki', 'choji', 'tenten', 'shikamaru', 'ino', 'shino', 'kiba', 'hinata', 'anbu1', 'anbu2', 'pakkun'];
  const AVATARS = ['naruto', 'sasuke', 'sasuke_black', 'kakashi', 'sakura', 'zabuza', 'haku', 'orochimaru', 'kabuto', 'mist_ninja', 'sound_ninja', 'neji', 'zaku', 'dosu', 'kin', 'temari', 'kankuro', 'karasu', 'gaara', 'gaara_beast', 'lee',
    'hokage', 'ibiki', 'anko', 'genma', 'hayate', 'guy', 'maki', 'choji', 'tenten', 'shikamaru', 'ino', 'shino', 'kiba', 'hinata', 'anbu1', 'anbu2', 'pakkun'];
  const CUTINS = ['cutin_rasengan', 'cutin_chidori', 'cutin_raikiri', 'cutin_sakura', 'cutin_mangekyo', 'cutin_snake', 'cutin_neji', 'cutin_zaku', 'cutin_dosu', 'cutin_kin', 'cutin_temari', 'cutin_kankuro', 'cutin_karasu', 'cutin_gaara', 'cutin_gaara_beast', 'cutin_lee', 'cutin_lee_rin', 'cutin_ino', 'cutin_choji', 'cutin_shikamaru', 'cutin_kiba', 'cutin_shino', 'cutin_shino_ult', 'cutin_chidori_black', 'cutin_sharingan_black'];
  const TILES = ['grass_0', 'grass_1', 'grass_2', 'path_0', 'path_1', 'path_2', 'stone_0', 'stone_1',
    'water_0', 'water_1', 'water_edge_0', 'water_edge_1', 'water_edge_2', 'water_edge_3', 'bridge', 'bridge_rail',
    'forest_0', 'forest_1', 'rock_0', 'rock_1', 'prop_tree_0', 'prop_tree_1', 'prop_bush', 'prop_torii',
    'prop_lantern', 'prop_house', 'prop_banner', 'prop_statue', 'cursor_arrow', 'swamp_0',
    'prelim_stone_0', 'prelim_stone_1', 'prelim_stone_2',
    'prelim_wood_0', 'prelim_wood_1',
    'prelim_window_0', 'prelim_window_1', 'prelim_column_0', 'prelim_column_1',
    'prelim_pillar_0', 'prelim_pillar_1', 'prelim_water_0', 'prelim_water_1',
    'prelim_lip_top', 'prelim_lip_bottom', 'prelim_lip_left', 'prelim_lip_right',
    'prelim_shadow_top', 'prelim_shadow_bottom', 'prelim_shadow_left', 'prelim_shadow_right',
    'prelim_stairs_top', 'prelim_stairs_left',
    'prelim_edge_h', 'prelim_banner', 'prop_prelim_flag',
    'roof_tile_0', 'roof_tile_1', 'roof_edge_0', 'roof_edge_1'];
  const SCENES = ['scene_death_forest', 'scene_prelim_hall', 'scene_written_exam', 'scene_exam_arena', 'scene_konoha_street', 'scene_konoha_crush', 'scene_hospital_night', 'scene_training_ground', 'scene_rooftop_duel'];

  /* 单文件打包版兼容：window.__PACK_ASSETS__ 提供「相对路径 → data URI」映射时优先使用内嵌资源，否则照常走相对路径 */
  const resolveAssetUrl = function (p) {
    const pack = root.__PACK_ASSETS__;
    return (pack && pack[p]) || p;
  };

  const Assets = {
    img: {}, total: 0, loaded: 0, failed: [],
    loadedAll: false,

    parseManifest: function () {
      const list = [];
      FX.forEach(k => list.push(['fx:' + k, 'assets/img/fx/' + k + '.png']));
      UNITS.forEach(k => list.push(['unit:' + k, 'assets/img/units/' + k + '.png']));
      // also include any meta strip not in the lists above (defensive)
      Object.keys(ASSET_META).forEach(k => {
        const m = ASSET_META[k];
        const key = (m.dir === 'fx' ? 'fx:' : 'unit:') + k;
        if (!list.find(x => x[0] === key)) list.push([key, 'assets/img/' + m.dir + '/' + k + '.png']);
      });
      PORTRAITS.forEach(k => list.push(['portrait:' + k, 'assets/img/portraits/' + k + '.png']));
      AVATARS.forEach(k => list.push(['avatar:' + k, 'assets/img/avatars/' + k + '.png']));
      CUTINS.forEach(k => list.push(['cutin:' + k, 'assets/img/cutins/' + k + '.png']));
      // 奈良鹿丸·影子模仿术复用「秘术」特写图（仅数据条目名称不同）
      list.push(['cutin:cutin_shikamaru_shadow', 'assets/img/cutins/cutin_shikamaru.png']);
      // 万字写轮眼（月读）全屏旋转特写使用原始 1:1 素材（不参与 720×420 斜带特写统一规格）
      list.push(['cutin:cutin_mangekyo_eye', 'assets/img/cutins/eye_mangekyo.png']);
      TILES.forEach(k => list.push(['tile:' + k, 'assets/img/tiles/' + k + '.png']));
      SCENES.forEach(k => list.push(['scene:' + k, 'assets/img/scenes/' + k + '.png']));
      list.push(['bg_title', 'assets/img/bg_title.png']);
      list.push(['bg_story', 'assets/img/bg_story.png']);
      return list;
    },

    load: function (onProgress) {
      const self = this;
      const list = this.parseManifest();
      this.total = list.length;
      return new Promise(resolve => {
        if (!list.length) { self.loadedAll = true; resolve(); return; }
        list.forEach(item => {
          const [key, src] = item;
          const im = new Image();
          im.onload = () => { self.img[key] = im; self.loaded++; if (onProgress) onProgress(self.loaded, self.total); if (self.loaded >= self.total) { self.loadedAll = true; resolve(); } };
          im.onerror = () => { self.failed.push(src); self.loaded++; if (onProgress) onProgress(self.loaded, self.total); if (self.loaded >= self.total) { self.loadedAll = true; resolve(); } };
          im.src = resolveAssetUrl(src);
        });
      });
    },

    get: function (key) { return this.img[key] || null; },
    resolveUrl: resolveAssetUrl,
    has: function (key) { return !!this.img[key]; },
    stripMeta: function (name) {
      const m = ASSET_META[name];
      return m || { w: 32, h: 32, n: 1, fps: 1, dir: 'units' };
    },
  };

  root.Assets = Assets;
})(window);
