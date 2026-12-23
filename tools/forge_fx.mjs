// Naruto Tactics skill FX generator — built on the Jeff-FX-forge engine (tools/Jeff-FX-forge, MIT).
// Two families of presets:
//   • BUILTIN_RECIPES — built-in presets re-coloured / re-timed / cropped (lightning_lunge for 千鸟/雷切,
//     wind_blade_orb for 螺旋丸/大玉螺旋丸/掌中螺旋丸); restored because these four families looked better this way.
//   • ORIGINAL presets below — authored for this game:
//       - original modules in tools/forge_modules.mjs: spiral_orb (瞳光), serpent (水龙/蛇/万蛇), rockwall (土墙升起/静止/碎裂)
//         (raisen is also available in forge_modules.mjs but is not used by any preset now)
//       - generic Forge building blocks (particles / burst / light / ring) composed with hand-picked palettes and timelines
// Output: assets/img/fx/<name>.png (horizontal strip) + <name>.json (frame size, per-frame durs, source)
// Usage: node tools/forge_fx.mjs [--out dir] [--only name,name]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODULES, get, renderAll } from "./Jeff-FX-forge/src/index.js";
import { makeJob } from "./Jeff-FX-forge/src/core/renderer.js";
import { encodePNG } from "./Jeff-FX-forge/tools/png.mjs";
import { CUSTOM_MODULES } from "./forge_modules.mjs";

const ALL_MODULES = { ...MODULES, ...CUSTOM_MODULES };
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUT = path.resolve(__dirname, "..", "assets", "img", "fx");

/* ============================== palettes (dark → bright) ============================== */
const CHIDORI = ["#050c22", "#0c1f58", "#1646b0", "#2479e8", "#53b4ff", "#9ee4ff", "#d9f8ff", "#ffffff"];
const CHIDORI_AC = ["#0a1a3a", "#143a7c", "#1e64c4", "#3a94f0", "#7cc6ff", "#c4ecff", "#ffffff"];
const RAIKIRI = ["#041018", "#082838", "#0f5068", "#1890ac", "#32cce0", "#80f0f8", "#d0ffff", "#ffffff"];
const RAIKIRI_AC = ["#041a20", "#0a3c48", "#127084", "#22a8bc", "#54dcf0", "#a0f4ff", "#dcffff", "#ffffff"];
const BLUE = ["#03102a", "#08215a", "#0f3c9c", "#1a62d6", "#3a98f4", "#7ccbff", "#c4f0ff", "#ffffff"];
const VIOLET = ["#0c0826", "#1c1652", "#302a94", "#4c48d0", "#7f80ff", "#b4b4ff", "#e4e4ff", "#ffffff"];
const ODAMA_BLUE = ["#060a2a", "#101e62", "#1f3aa8", "#2f60dc", "#4f92f8", "#86c6ff", "#c8ecff", "#ffffff"];
const ODAMA_VIOLET = ["#100a30", "#241a6a", "#4232b0", "#6a58e0", "#9a8cff", "#c8c0ff", "#eae6ff", "#ffffff"];
const FIRE = ["#2a0a08", "#5c140c", "#962410", "#cc3c12", "#f2641c", "#ff9a3c", "#ffd27a", "#fff6d8"];
const SPARK = ["#4a1808", "#8c2c0c", "#d45814", "#ff9228", "#ffcc58", "#fff0a8", "#ffffff"];
const DARKFLAME = ["#050208", "#0e0518", "#1a0a2e", "#2a1048", "#42206e", "#6634a0", "#9a64d8", "#dcbcff"];
const VIOLET_AC = ["#1a0420", "#3c0a4c", "#6a1484", "#a024c0", "#d84cf0", "#f49cff", "#ffe4ff", "#ffffff"];
const WATER = ["#04122e", "#0a2a5c", "#104e96", "#1c7cd0", "#3eaef0", "#86dcff", "#ccf4ff", "#ffffff"];
const ICE = ["#0a1430", "#122a5c", "#1e4c94", "#3a7ed0", "#6cb8f0", "#a8e4ff", "#dcf8ff", "#ffffff"];
const ICE_AC = ["#0f1c3e", "#1a3672", "#2a5aa8", "#4a8adb", "#84c4f4", "#c0ecff", "#e8fcff", "#ffffff"];
const GREEN_DRAGON = ["#08180c", "#12361a", "#1e5c26", "#2e8632", "#4eb042", "#7cd25c", "#b0ea88", "#f0ffd8"];
const POISON = ["#0c1c12", "#1a3a1c", "#2e6426", "#4e9636", "#84c84c", "#c0ea7c", "#e8ffc0", "#ffffff"];
const HEAL = ["#062014", "#0f4a2c", "#1c8048", "#34b868", "#68e08c", "#a8f6bc", "#d8ffe2", "#ffffff"];
const HEAL_AC = ["#0f3020", "#1c5c38", "#2c9058", "#50c87c", "#8eedaa", "#ccffd8", "#ffffff"];
const ROSE = ["#2a0616", "#5c0f32", "#9c2058", "#dc4884", "#ff7cb2", "#ffb8d6", "#ffe4f0", "#ffffff"];
const ROSE_AC = ["#3a0a1c", "#7a1438", "#c0306a", "#f06098", "#ff9cc4", "#ffd0e4", "#fff0f8", "#ffffff"];
const HOLY = ["#2e1a06", "#6a3e0c", "#b07214", "#e2a82e", "#ffd65c", "#ffe9a0", "#fff6d4", "#ffffff"];
const GOLD_AC = ["#3a2008", "#78440e", "#c07e18", "#f0b434", "#ffd866", "#fff0ac", "#fffbe6", "#ffffff"];
const BLOOD = ["#16030a", "#3c0812", "#74101e", "#b61c2c", "#ec4044", "#ff8072", "#ffc0a8", "#ffffff"];
const BLOOD_AC = ["#2a0610", "#5e0c1c", "#a0182c", "#e03444", "#ff6c68", "#ffb09a", "#ffe0d0", "#ffffff"];
const PHANTOM = ["#0c0620", "#1e1044", "#38207a", "#5a38b8", "#8460e8", "#b094ff", "#dccdff", "#ffffff"];
const PHANTOM_AC = ["#1a0a34", "#34186a", "#5832ac", "#8058e8", "#ae8cff", "#e0ccff", "#ffffff"];
const SMOKE_PAL = ["#3a4258", "#6c7894", "#a6b2ca", "#dfe8f6", "#ffffff"];
const DUST = ["#2a190e", "#543420", "#845e3a", "#b68e5c", "#e0c598", "#f4e4c4", "#fff6e4", "#ffffff"];
const EARTH = ["#1a0f08", "#2f1c0e", "#4a2c16", "#6b4020", "#8f5a2c", "#b57a3e", "#d6a05a", "#f2cf8e"];
const EARTH_ACC = ["#2a1a0e", "#4a2e16", "#6b4422", "#8f5c30", "#b47a44", "#d4a060", "#ecc488", "#fff0c8"];

/* ============================== preset helpers ============================== */
const base = (w, h, frames, ox, oy, main, accent, extra = {}) => Object.assign({
  category: "custom", theme: "custom", canvas_w: w, canvas_h: h, frames, fps: 30, origin_x: ox, origin_y: oy,
  palette_main: main, palette_accent: accent || main, palette_smoke: "smoke",
  outline: "none", dissolve: "translucent", cleanup: false,
}, extra);
const lightL = (radius, strength, tone, o = {}, params = {}) => Object.assign({ module: "light", name: "光", palette_slot: "main", params: Object.assign({ radius, strength, tone, attack: 0 }, params) }, o);
const ringL = (radius, width, o = {}, params = {}) => Object.assign({ module: "ring", name: "冲击环", palette_slot: "main", outline: false, follow_dir: false, params: Object.assign({ radius, width, thin: 0.72, start: 0.14, squash: 0.42, rings: 2, ring_delay: 0.28, easing: "out_expo", rim: 0.92 }, params) }, o);
const burstL = (rays, length, width, o = {}, params = {}) => Object.assign({ module: "burst", name: "星芒", palette_slot: "main", params: Object.assign({ rays, length, width, spread: 360, length_random: 0.4, angle_random: 0.35, alternate: 0.35, inner: 0.1, easing: "out_expo", ray_time: 0.82, detach: 0.72, flash: "star", flash_size: 13, flash_time: 0.36, light: 0.7, light_size: 34 }, params) }, o);
const partL = (name, params, o = {}) => Object.assign({ module: "particles", name, palette_slot: "main", params }, o);

/* ============================== original presets ============================== */

// 千鸟 / 雷切 / 螺旋丸系（fx_chidori, fx_chidori_ult, fx_raikiri, fx_raikiri_ult,
// fx_rasengan, fx_oodama, fx_rasengan_hold）按反馈改回先前的 Jeff-FX-forge 自带预设派生版本，
// 见下方 BUILTIN_RECIPES（lightning_lunge / wind_blade_orb）。

// ---------- 火遁 · 豪火球（纯原创 generic 组合） ----------
const PRESET_FIREBALL = {
  id: "fx_fireball", name: "豪火球", name_en: "Great Fireball",
  globals: base(190, 170, 30, 0.5, 0.52, FIRE, SPARK),
  layers: [
    lightL(54, 1.0, 0.66, { t_start: 0.04, t_end: 0.9 }),
    burstL(11, 38, 5.5, { t_start: 0.04, t_end: 0.75 }, { flash_size: 15, flash_time: 0.3, light: 0.7, light_size: 36 }),
    ringL(56, 4, { t_start: 0.05, t_end: 0.9 }, { start: 0.15, squash: 0.5, thin: 0.75 }),
    partL("烈焰团", { count: 30, shape: "puff", size: 11, size_end: 1.9, emit_shape: "circle", emit_radius: 10, spread: 360, speed: 52, speed_random: 0.6, drag: 1.6, gravity: -38, emit_mode: "stream", emit_time: 0.35, life: 0.7, life_random: 0.25, cool: 0.5, fade_from: 0.45, glow: 0.25, glow_size: 5, bright: 1.0 }, { t_start: 0.05, follow_dir: false }),
    partL("火星", { count: 36, shape: "star", size: 3.2, size_end: 0.4, emit_shape: "circle", emit_radius: 12, spread: 360, speed: 150, speed_random: 0.7, drag: 2.2, gravity: 160, use_floor: true, floor_y: 26, bounce: 0.25, emit_mode: "burst", life: 0.65, life_random: 0.3, cool: 0.4, fade_from: 0.55, flicker: 0.4, flicker_from: 0.3, flicker_rate: 5, glow: 0.35, glow_size: 4 }, { palette_slot: "accent", t_start: 0.05, follow_dir: false, angle_offset: 0 }),
    partL("黑烟", { count: 14, shape: "puff", size: 10, size_end: 1.8, emit_shape: "circle", emit_radius: 14, spread: 360, speed: 34, speed_random: 0.5, drag: 1.8, gravity: -46, emit_mode: "stream", emit_time: 0.4, life: 0.6, life_random: 0.2, cool: 0.2, fade_from: 0.35, bright: 0.8 }, { palette_slot: "smoke", t_start: 0.28, t_end: 0.98, follow_dir: false }),
  ],
};

// ---------- 天照（纯原创：黑紫炎团 + 暗炎环 + 余烬） ----------
const PRESET_AMATERASU = {
  id: "fx_amaterasu", name: "天照", name_en: "Amaterasu",
  globals: base(160, 150, 32, 0.5, 0.6, DARKFLAME, VIOLET_AC, { dissolve: "fade", palette_smoke: "shadow" }),
  layers: [
    lightL(44, 0.72, 0.28, { t_start: 0.05, t_end: 0.9 }, { attack: 0.2 }),
    ringL(50, 3, { t_start: 0.06, t_end: 0.85 }, { start: 0.3, squash: 0.5, rings: 2, ring_delay: 0.3, thin: 0.6, easing: "out_cubic", rim: 0.85 }),
    partL("黑炎", { count: 34, shape: "puff", size: 10, size_end: 2.0, emit_shape: "circle", emit_radius: 20, squash: 0.65, spread: 80, speed: 42, speed_random: 0.6, gravity: -52, drag: 1.1, angle_offset: 270, emit_mode: "stream", emit_time: 0.55, life: 0.75, life_random: 0.25, cool: 0.15, fade_from: 0.5, flicker: 0.5, flicker_from: 0.15, flicker_rate: 5, glow: 0.1, glow_size: 3, bright: 0.3 }, { t_start: 0, t_end: 0.95, follow_dir: false }),
    partL("黑烟", { count: 14, shape: "smoke", size: 12, size_end: 1.6, emit_shape: "circle", emit_radius: 18, squash: 0.65, spread: 75, speed: 30, speed_random: 0.5, gravity: -34, drag: 1.2, angle_offset: 270, emit_mode: "stream", emit_time: 0.42, life: 0.7, life_random: 0.2, cool: 0.2, fade_from: 0.42, bright: 0.24 }, { palette_slot: "smoke", t_start: 0.04, t_end: 0.96, follow_dir: false }),
    partL("紫焰余烬", { count: 28, shape: "star", size: 3, size_end: 0.3, emit_shape: "circle", emit_radius: 26, spread: 120, angle_offset: 270, speed: 84, speed_random: 0.6, gravity: -46, drag: 1.4, emit_mode: "stream", emit_time: 0.45, life: 0.62, life_random: 0.25, cool: 0.3, fade_from: 0.5, flicker: 0.6, flicker_from: 0.2, flicker_rate: 6, glow: 0.5, glow_size: 5 }, { palette_slot: "accent", t_start: 0.04, t_end: 0.97, follow_dir: false }),
  ],
};

// ---------- 水花 / 冰花（原创 generic 组合） ----------
const PRESET_WATER = {
  id: "fx_water", name: "水遁·水花", name_en: "Water Burst",
  globals: base(170, 150, 26, 0.5, 0.58, WATER, ICE_AC),
  layers: [
    lightL(46, 0.9, 0.66, { t_start: 0.03, t_end: 0.9 }),
    ringL(54, 4, { t_start: 0.04, t_end: 0.9 }, { start: 0.18, squash: 0.42, thin: 0.75 }),
    burstL(10, 34, 5, { t_start: 0.03, t_end: 0.8 }, { flash: "diamond", flash_size: 13, flash_time: 0.35, light: 0.7, light_size: 30 }),
    partL("水柱", { count: 26, shape: "streak", size: 2.2, size_end: 0.6, emit_shape: "circle", emit_radius: 12, spread: 130, angle_offset: 270, speed: 170, speed_random: 0.6, drag: 2.2, gravity: 300, use_floor: true, floor_y: 28, bounce: 0.2, emit_mode: "burst", life: 0.6, life_random: 0.25, cool: 0.2, fade_from: 0.55, streak_len: 0.7, glow: 0.3, glow_size: 4 }, { t_start: 0.03, follow_dir: false }),
    partL("水滴", { count: 30, shape: "diamond", size: 3.5, size_end: 0.5, emit_shape: "circle", emit_radius: 14, spread: 360, speed: 140, speed_random: 0.7, drag: 2.4, gravity: 260, use_floor: true, floor_y: 28, bounce: 0.3, emit_mode: "burst", life: 0.7, life_random: 0.3, cool: 0.2, fade_from: 0.6 }, { palette_slot: "accent", t_start: 0.04, follow_dir: false }),
    partL("水雾", { count: 12, shape: "puff", size: 9, size_end: 1.8, emit_shape: "circle", emit_radius: 16, spread: 360, speed: 30, speed_random: 0.5, drag: 2, gravity: -12, emit_mode: "stream", emit_time: 0.4, life: 0.6, life_random: 0.2, cool: 0.2, fade_from: 0.35, bright: 0.9 }, { palette_slot: "accent", t_start: 0.1, t_end: 0.95, follow_dir: false }),
  ],
};
const PRESET_ICE = {
  id: "fx_ice", name: "冰遁·冰晶", name_en: "Ice Shards",
  globals: base(170, 150, 28, 0.5, 0.58, ICE, ICE_AC),
  layers: [
    lightL(46, 0.95, 0.7, { t_start: 0.03, t_end: 0.9 }),
    ringL(50, 3, { t_start: 0.04, t_end: 0.9 }, { start: 0.18, squash: 0.42, thin: 0.8, rings: 2, ring_delay: 0.26 }),
    burstL(12, 32, 4.5, { t_start: 0.03, t_end: 0.8 }, { flash: "diamond", flash_size: 13, flash_time: 0.35, light: 0.75, light_size: 30 }),
    partL("冰晶", { count: 28, shape: "shard", size: 4.5, size_end: 0.6, emit_shape: "circle", emit_radius: 10, spread: 360, speed: 165, speed_random: 0.65, drag: 2.3, gravity: 240, use_floor: true, floor_y: 26, bounce: 0.35, emit_mode: "burst", life: 0.78, life_random: 0.3, cool: 0.15, fade_from: 0.55 }, { palette_slot: "accent", t_start: 0.03, follow_dir: false }),
    partL("冰晶闪光", { count: 22, shape: "star", size: 3, size_end: 0.4, emit_shape: "circle", emit_radius: 14, spread: 360, speed: 120, speed_random: 0.6, drag: 2.6, gravity: 120, use_floor: true, floor_y: 26, bounce: 0.3, emit_mode: "burst", life: 0.7, life_random: 0.3, cool: 0.2, fade_from: 0.55, flicker: 0.6, flicker_from: 0.3, flicker_rate: 6, glow: 0.5, glow_size: 5 }, { palette_slot: "main", t_start: 0.04, follow_dir: false }),
    partL("冰雾", { count: 12, shape: "puff", size: 10, size_end: 1.8, emit_shape: "circle", emit_radius: 16, spread: 360, speed: 28, speed_random: 0.5, drag: 2, gravity: -8, emit_mode: "stream", emit_time: 0.45, life: 0.62, life_random: 0.2, cool: 0.2, fade_from: 0.35, bright: 0.95 }, { palette_slot: "accent", t_start: 0.1, t_end: 0.96, follow_dir: false }),
  ],
};

// ---------- 水龙 / 潜影蛇 / 万蛇罗（自定义 serpent 模块） ----------
const PRESET_WATER_DRAGON = {
  id: "fx_water_dragon", name: "水遁·水龙弹", name_en: "Water Dragon",
  globals: base(250, 160, 28, 0.2, 0.56, WATER, ICE_AC),
  layers: [
    { module: "serpent", name: "水龙", palette_slot: "main", params: { target: 98, length: 104, thickness: 8.5, head: 14, amp: 11, freq: 1.15, fin: 0.85, style: "dragon", charge_end: 0.14, hit_time: 0.46, spikes: 0.25, glow: 0.65 } },
    lightL(48, 1.0, 0.68, { t_start: 0.44, t_end: 0.95, offset_x: 98 }),
    burstL(12, 38, 4.5, { t_start: 0.44, t_end: 0.9, offset_x: 98 }, { flash: "diamond", flash_size: 14, flash_time: 0.32, light: 0.7, light_size: 32 }),
    ringL(54, 4, { t_start: 0.45, t_end: 0.95, offset_x: 98, offset_y: 20 }, { start: 0.15, squash: 0.42 }),
    partL("水花", { count: 26, shape: "diamond", size: 3.5, size_end: 0.5, emit_shape: "circle", emit_radius: 10, spread: 120, angle_offset: 265, speed: 150, speed_random: 0.7, drag: 2.2, gravity: 260, use_floor: true, floor_y: 18, bounce: 0.2, emit_mode: "burst", life: 0.65, life_random: 0.3, cool: 0.2, fade_from: 0.6 }, { palette_slot: "accent", t_start: 0.44, offset_x: 98, offset_y: 10, follow_dir: false }),
  ],
};
const PRESET_SNAKE = {
  id: "fx_snake", name: "潜影蛇手", name_en: "Shadow Snake",
  globals: base(250, 150, 24, 0.22, 0.58, GREEN_DRAGON, POISON),
  layers: [
    { module: "serpent", name: "蛇", palette_slot: "main", params: { target: 90, length: 74, thickness: 5.5, head: 10, amp: 8, freq: 1.75, fin: 0.35, style: "snake", charge_end: 0.12, hit_time: 0.44, spikes: 0.75, glow: 0.4 } },
    ringL(44, 3, { t_start: 0.43, t_end: 0.95, offset_x: 90, offset_y: 18 }, { start: 0.15, squash: 0.4, rings: 2, ring_delay: 0.3, rim: 0.85 }),
    partL("毒液飞溅", { count: 22, shape: "disc", size: 3, size_end: 0.5, emit_shape: "circle", emit_radius: 8, spread: 150, angle_offset: 270, speed: 112, speed_random: 0.7, drag: 2.4, gravity: 180, emit_mode: "burst", life: 0.6, life_random: 0.3, cool: 0.2, fade_from: 0.6 }, { palette_slot: "accent", t_start: 0.42, offset_x: 90, offset_y: 4, follow_dir: false }),
    { module: "burst", name: "毒牙闪光", palette_slot: "main", t_start: 0.42, t_end: 0.85, offset_x: 90, params: { rays: 8, length: 24, width: 3.5, spread: 360, flash: "diamond", flash_size: 9, flash_time: 0.3, light: 0.5, light_size: 24, detach: 0.75, ray_time: 0.8 } },
  ],
};
const PRESET_MANDA = {
  id: "fx_manda", name: "万蛇罗之阵", name_en: "Manda",
  globals: base(330, 250, 46, 0.16, 0.52, GREEN_DRAGON, POISON, { palette_smoke: "dust" }),
  layers: [
    { module: "serpent", name: "万蛇", palette_slot: "main", params: { target: 136, length: 180, thickness: 17, head: 27, amp: 22, freq: 0.85, fin: 0.95, style: "dragon", charge_end: 0.16, hit_time: 0.5, spikes: 0.35, glow: 0.75 } },
    lightL(78, 1.1, 0.68, { t_start: 0.48, t_end: 0.95, offset_x: 136 }),
    ringL(88, 6, { t_start: 0.49, t_end: 0.97, offset_x: 136, offset_y: 34 }, { start: 0.12, squash: 0.4, rings: 2, ring_delay: 0.25 }),
    burstL(14, 60, 7, { t_start: 0.49, t_end: 0.93, offset_x: 136 }, { flash_size: 22, flash_time: 0.4, light: 0.9, light_size: 50 }),
    partL("尘土", { count: 26, shape: "puff", size: 12, size_end: 2.0, emit_shape: "ring", emit_radius: 30, squash: 0.45, spread: 360, speed: 70, speed_random: 0.5, drag: 2, gravity: 20, emit_mode: "stream", emit_time: 0.25, life: 0.7, life_random: 0.2, cool: 0.2, fade_from: 0.35, bright: 0.9 }, { palette_slot: "smoke", t_start: 0.49, offset_x: 136, offset_y: 30, follow_dir: false }),
    partL("碎屑", { count: 30, shape: "shard", size: 4, size_end: 0.6, emit_shape: "circle", emit_radius: 16, spread: 360, speed: 190, speed_random: 0.7, drag: 2.1, gravity: 320, use_floor: true, floor_y: 36, bounce: 0.3, emit_mode: "burst", life: 0.75, life_random: 0.3, cool: 0.2, fade_from: 0.6 }, { palette_slot: "accent", t_start: 0.49, offset_x: 136, offset_y: 20, follow_dir: false }),
  ],
};

// ---------- 治愈 / 百豪 / 土流壁 / 樱花冲击 / 樱花绽放 / 写轮眼 / 幻术 / 红瞳 / 白烟 ----------
const PRESET_HEAL = {
  id: "fx_heal", name: "掌仙术", name_en: "Mystical Palm",
  globals: base(160, 160, 30, 0.5, 0.6, HEAL, HEAL_AC),
  layers: [
    lightL(42, 0.65, 0.62, { t_end: 0.75 }, { attack: 0.35 }),
    ringL(46, 3, { t_start: 0.02, t_end: 0.72 }, { start: 0.65, squash: 0.45, rings: 2, ring_delay: 0.35, thin: 0.7, rim: 0.85 }),
    partL("治愈十字", { count: 22, shape: "plus", size: 5, size_end: 0.5, size_random: 0.35, emit_shape: "box", emit_radius: 30, emit_height: 24, spread: 30, angle_offset: 270, speed: 70, speed_random: 0.4, gravity: -40, drag: 0.8, emit_mode: "stream", emit_time: 0.65, life: 0.6, life_random: 0.2, cool: 0, fade_from: 0.62, flicker: 0.3, flicker_from: 0.4, flicker_rate: 4, glow: 0.5, glow_size: 5 }, { t_start: 0.0, t_end: 0.9, follow_dir: false }),
    partL("星光", { count: 14, shape: "star", size: 3.5, size_end: 0.4, emit_shape: "circle", emit_radius: 22, spread: 60, angle_offset: 270, speed: 90, speed_random: 0.5, gravity: -30, drag: 1.0, emit_mode: "stream", emit_time: 0.6, life: 0.55, life_random: 0.2, cool: 0.1, fade_from: 0.65, glow: 0.5, glow_size: 4 }, { palette_slot: "accent", t_start: 0.08, t_end: 0.95, follow_dir: false }),
  ],
};
const PRESET_BUFF = {
  id: "fx_buff", name: "百豪之术", name_en: "Byakugou Seal",
  globals: base(160, 160, 34, 0.5, 0.6, HEAL, HEAL_AC),
  layers: [
    lightL(38, 0.6, 0.62, { t_start: 0.04, t_end: 0.95 }, { attack: 0.3 }),
    ringL(50, 3.5, { t_start: 0.02, t_end: 0.94 }, { start: 0.28, squash: 0.42, rings: 2, ring_delay: 0.3, thin: 0.7, easing: "out_cubic" }),
    ringL(32, 2.2, { t_start: 0.1, t_end: 0.94 }, { start: 0.35, squash: 0.42, rings: 1, thin: 0.75, segments: 8, gap: 0.3, spin: 0.35, rim: 0.85 }),
    partL("上升流光", { count: 26, shape: "plus", size: 4.5, size_end: 0.5, emit_shape: "box", emit_radius: 30, emit_height: 14, spread: 20, angle_offset: 270, speed: 85, speed_random: 0.4, gravity: -42, drag: 0.8, emit_mode: "stream", emit_time: 0.7, life: 0.62, life_random: 0.2, cool: 0, fade_from: 0.6, flicker: 0.3, flicker_from: 0.4, flicker_rate: 4, glow: 0.45, glow_size: 4 }, { t_start: 0.04, t_end: 0.96, follow_dir: false }),
    partL("灵光点", { count: 18, shape: "star", size: 3, size_end: 0.4, emit_shape: "box", emit_radius: 34, emit_height: 18, spread: 40, angle_offset: 270, speed: 70, speed_random: 0.5, gravity: -34, drag: 1.2, emit_mode: "stream", emit_time: 0.65, life: 0.6, cool: 0.1, fade_from: 0.6, glow: 0.45, glow_size: 4 }, { palette_slot: "accent", t_start: 0.08, t_end: 0.96, follow_dir: false }),
  ],
};
// ---------- 土流壁：可破坏土墙（原创 rockwall 模块：升起 / 静止 / 碎裂三套素材） ----------
const WALL_W = 78, WALL_H = 66;
const WALL_BASE = { w: 168, h: 156, ox: 0.5, oy: 0.74 };
const PRESET_WALL_IDLE = {
  id: "fx_wall", name: "土墙", name_en: "Earth Wall",
  globals: base(WALL_BASE.w, WALL_BASE.h, 1, WALL_BASE.ox, WALL_BASE.oy, EARTH, EARTH_ACC),
  layers: [
    { module: "rockwall", name: "土墙", palette_slot: "main", params: { mode: "idle", wall_w: WALL_W, wall_h: WALL_H, crack: 0 } },
  ],
};
const PRESET_EARTH_WALL = {
  id: "fx_earth_wall", name: "土流壁·筑墙", name_en: "Earth Wall Rise",
  globals: base(WALL_BASE.w, WALL_BASE.h, 28, WALL_BASE.ox, WALL_BASE.oy, EARTH, EARTH_ACC, { palette_smoke: "dust" }),
  layers: [
    lightL(36, 0.5, 0.6, { t_start: 0.02, t_end: 0.62, offset_y: 2 }, { attack: 0.2 }),
    { module: "rockwall", name: "土墙升起", palette_slot: "main", params: { mode: "rise", wall_w: WALL_W, wall_h: WALL_H, build_end: 0.68, crack: 0.9 } },
    ringL(42, 3.5, { t_start: 0.05, t_end: 0.76, offset_y: 3, palette_slot: "smoke" }, { start: 0.16, squash: 0.34, rings: 2, ring_delay: 0.2, thin: 0.75, easing: "out_expo", rim: 0.85 }),
    partL("扬尘", { count: 26, shape: "puff", size: 8, size_end: 1.9, emit_shape: "box", emit_radius: 42, emit_height: 3, spread: 360, speed: 44, speed_random: 0.6, drag: 2.2, gravity: -22, emit_mode: "burst", life: 0.7, life_random: 0.25, cool: 0.25, fade_from: 0.4, bright: 0.9 }, { palette_slot: "smoke", t_start: 0.06, offset_y: 0, follow_dir: false }),
    partL("飞石", { count: 18, shape: "shard", size: 3.4, size_end: 0.5, emit_shape: "box", emit_radius: 36, emit_height: 2, spread: 140, angle_offset: 270, speed: 118, speed_random: 0.7, drag: 2.0, gravity: 320, emit_mode: "burst", life: 0.62, life_random: 0.25, cool: 0.2, fade_from: 0.55 }, { palette_slot: "accent", t_start: 0.1, offset_y: 0, follow_dir: false }),
  ],
};
const PRESET_WALL_BREAK = {
  id: "fx_wall_break", name: "土墙碎裂", name_en: "Earth Wall Break",
  globals: base(WALL_BASE.w, WALL_BASE.h, 24, WALL_BASE.ox, WALL_BASE.oy, EARTH, EARTH_ACC, { palette_smoke: "dust" }),
  layers: [
    { module: "rockwall", name: "墙块崩落", palette_slot: "main", params: { mode: "break", wall_w: WALL_W, wall_h: WALL_H, spread: 62 } },
    lightL(34, 0.5, 0.58, { t_start: 0.0, t_end: 0.34, offset_y: -16 }, { attack: 0.2 }),
    ringL(46, 4.5, { t_start: 0.02, t_end: 0.72, offset_y: 0, palette_slot: "smoke" }, { start: 0.14, squash: 0.4, rings: 2, ring_delay: 0.2, thin: 0.75 }),
    partL("尘烟", { count: 26, shape: "puff", size: 10, size_end: 1.9, emit_shape: "box", emit_radius: 36, emit_height: 30, spread: 360, speed: 52, speed_random: 0.6, drag: 2.2, gravity: -16, emit_mode: "burst", life: 0.75, life_random: 0.25, cool: 0.25, fade_from: 0.4, bright: 0.9 }, { palette_slot: "smoke", t_start: 0.02, offset_y: -18, follow_dir: false }),
    partL("碎石", { count: 26, shape: "shard", size: 3.6, size_end: 0.5, emit_shape: "box", emit_radius: 34, emit_height: 34, spread: 360, speed: 148, speed_random: 0.7, drag: 1.8, gravity: 340, emit_mode: "burst", life: 0.7, life_random: 0.25, cool: 0.2, fade_from: 0.55 }, { palette_slot: "accent", t_start: 0.02, offset_y: -22, follow_dir: false }),
  ],
};
const PRESET_SLAM = {
  id: "fx_slam", name: "怪力冲击", name_en: "Cherry Impact",
  globals: base(170, 150, 24, 0.5, 0.55, ROSE, ROSE_AC),
  layers: [
    lightL(48, 1.0, 0.68, { t_start: 0.04, t_end: 0.9 }),
    burstL(12, 46, 6, { t_start: 0.04, t_end: 0.85 }, { flash_size: 16, flash_time: 0.36, light: 0.8, light_size: 38, ray_time: 0.85 }),
    ringL(62, 5, { t_start: 0.04, t_end: 0.93 }, { start: 0.12, squash: 0.55, rings: 2, ring_delay: 0.25, thin: 0.75 }),
    ringL(42, 3, { t_start: 0.12, t_end: 0.95 }, { start: 0.2, squash: 0.55, rings: 1, thin: 0.8, easing: "out_cubic" }),
    partL("樱瓣飞散", { count: 26, shape: "shard", size: 4, size_end: 0.5, emit_shape: "circle", emit_radius: 12, spread: 360, speed: 170, speed_random: 0.7, drag: 2.4, gravity: 110, emit_mode: "burst", life: 0.7, life_random: 0.25, cool: 0.2, fade_from: 0.5, flicker: 0.25, flicker_from: 0.35, flicker_rate: 3, glow: 0.25, glow_size: 4 }, { palette_slot: "accent", t_start: 0.05, follow_dir: false }),
    partL("光点", { count: 16, shape: "star", size: 3, size_end: 0.4, emit_shape: "circle", emit_radius: 14, spread: 360, speed: 112, speed_random: 0.6, drag: 2.8, gravity: 30, emit_mode: "burst", life: 0.55, cool: 0.3, fade_from: 0.55, glow: 0.4, glow_size: 4 }, { palette_slot: "accent", t_start: 0.06, follow_dir: false }),
  ],
};
const PRESET_PETALS = {
  id: "fx_petals", name: "樱花绽放", name_en: "Sakura Bloom",
  globals: base(190, 190, 32, 0.5, 0.5, ROSE, ROSE_AC),
  layers: [
    lightL(46, 0.8, 0.7, { t_start: 0.05, t_end: 0.9 }, { attack: 0.1 }),
    ringL(70, 3, { t_start: 0.07, t_end: 0.9 }, { start: 0.2, squash: 0.95, rings: 2, ring_delay: 0.25, thin: 0.8, easing: "out_cubic", rim: 0.9 }),
    burstL(10, 30, 4, { t_start: 0.05, t_end: 0.7 }, { flash_size: 12, flash_time: 0.3, light: 0.6, light_size: 28 }),
    partL("樱花瓣", { count: 42, shape: "shard", size: 4.5, size_end: 0.6, emit_shape: "circle", emit_radius: 8, spread: 360, speed: 190, speed_random: 0.7, drag: 2.3, gravity: 55, emit_mode: "burst", life: 0.85, life_random: 0.3, cool: 0.2, fade_from: 0.5, flicker: 0.25, flicker_from: 0.3, flicker_rate: 3, glow: 0.25, glow_size: 4 }, { palette_slot: "main", t_start: 0.06, follow_dir: false }),
    partL("花芯星芒", { count: 24, shape: "star", size: 3.5, size_end: 0.4, emit_shape: "circle", emit_radius: 10, spread: 360, speed: 130, speed_random: 0.6, drag: 2.7, gravity: 20, emit_mode: "burst", life: 0.7, life_random: 0.3, cool: 0.3, fade_from: 0.55, flicker: 0.5, flicker_from: 0.3, flicker_rate: 5, glow: 0.45, glow_size: 4 }, { palette_slot: "accent", t_start: 0.06, follow_dir: false }),
  ],
};
const PRESET_SHARINGAN = {
  id: "fx_sharingan", name: "写轮眼·月读", name_en: "Sharingan Seal",
  globals: base(160, 160, 36, 0.5, 0.52, BLOOD, BLOOD_AC),
  layers: [
    lightL(46, 0.65, 0.62, { t_start: 0.04, t_end: 0.95 }, { attack: 0.2 }),
    ringL(58, 5, { t_start: 0.02, t_end: 0.94 }, { start: 0.35, squash: 0.5, rings: 1, segments: 3, gap: 0.46, spin: 1.2, thin: 0.75, easing: "out_cubic", rim: 0.95 }),
    ringL(44, 3, { t_start: 0.1, t_end: 0.95 }, { start: 0.25, squash: 0.5, rings: 1, segments: 6, gap: 0.35, spin: -0.8, thin: 0.7, easing: "out_cubic", rim: 0.9 }),
    burstL(8, 30, 4, { t_start: 0.06, t_end: 0.8 }, { flash_size: 14, flash_time: 0.35, light: 0.8, light_size: 34 }),
    partL("血色光点", { count: 24, shape: "star", size: 3, size_end: 0.4, emit_shape: "circle", emit_radius: 44, squash: 0.5, spread: 40, angle_offset: 270, speed: 55, speed_random: 0.4, gravity: -25, drag: 1.2, emit_mode: "stream", emit_time: 0.65, life: 0.6, life_random: 0.25, cool: 0.3, fade_from: 0.55, flicker: 0.4, flicker_from: 0.35, flicker_rate: 4, glow: 0.45, glow_size: 4 }, { palette_slot: "accent", t_start: 0.1, t_end: 0.96, follow_dir: false }),
  ],
};
const PRESET_GENJUTSU = {
  id: "fx_genjutsu", name: "幻术·涅槃精舍", name_en: "Genjutsu",
  globals: base(160, 140, 34, 0.5, 0.56, PHANTOM, PHANTOM_AC),
  layers: [
    lightL(42, 0.6, 0.6, { t_start: 0.04, t_end: 0.95 }, { attack: 0.25 }),
    ringL(52, 4, { t_start: 0.02, t_end: 0.93 }, { start: 0.3, squash: 0.45, rings: 1, segments: 4, gap: 0.3, spin: 1.0, thin: 0.7, easing: "out_cubic", rim: 0.9 }),
    ringL(36, 2.5, { t_start: 0.12, t_end: 0.95 }, { start: 0.3, squash: 0.45, rings: 1, segments: 8, gap: 0.4, spin: -1.2, thin: 0.7, easing: "out_cubic", rim: 0.85 }),
    partL("幻术光羽", { count: 26, shape: "diamond", size: 3.5, size_end: 0.5, emit_shape: "box", emit_radius: 34, emit_height: 20, spread: 40, angle_offset: 270, speed: 50, speed_random: 0.5, gravity: 12, drag: 1.5, emit_mode: "stream", emit_time: 0.6, life: 0.72, life_random: 0.25, cool: 0.3, fade_from: 0.55, flicker: 0.4, flicker_from: 0.35, flicker_rate: 4, glow: 0.35, glow_size: 4 }, { palette_slot: "main", t_start: 0.08, t_end: 0.96, follow_dir: false }),
    partL("星点", { count: 16, shape: "star", size: 3, size_end: 0.4, emit_shape: "circle", emit_radius: 30, squash: 0.5, spread: 60, angle_offset: 270, speed: 44, speed_random: 0.5, gravity: -18, drag: 1.3, emit_mode: "stream", emit_time: 0.6, life: 0.62, cool: 0.3, fade_from: 0.55, flicker: 0.5, flicker_from: 0.3, flicker_rate: 5, glow: 0.45, glow_size: 4 }, { palette_slot: "accent", t_start: 0.1, t_end: 0.96, follow_dir: false }),
  ],
};
const PRESET_EYE_RED = {
  id: "fx_eye_red", name: "写轮眼·瞳光", name_en: "Crimson Eye Flare",
  globals: base(140, 120, 20, 0.5, 0.5, BLOOD, BLOOD_AC),
  layers: [
    { module: "spiral_orb", name: "瞳光", palette_slot: "main", params: { mode: "burst", radius: 15, bands: 3, twist: 0.8, spin: 4, wisps: 2, grow_end: 0.2, hold_end: 0.46, burst: 2.4, pulse: 0.04, glow: 0.7 } },
    lightL(40, 0.75, 0.62, { t_start: 0.02, t_end: 0.95 }, { attack: 0.2 }),
    ringL(48, 3, { t_start: 0.42, t_end: 0.95 }, { start: 0.14, squash: 0.8, rings: 2, ring_delay: 0.25 }),
    burstL(8, 22, 3.5, { t_start: 0.44, t_end: 0.9 }, { flash_size: 10, flash_time: 0.3, light: 0.6, light_size: 26 }),
    partL("血光点", { count: 16, shape: "star", size: 2.6, size_end: 0.4, emit_shape: "circle", emit_radius: 10, spread: 360, speed: 110, speed_random: 0.6, drag: 2.6, life: 0.55, cool: 0.3, fade_from: 0.5, flicker: 0.4, flicker_from: 0.3, flicker_rate: 5, glow: 0.4, glow_size: 4 }, { palette_slot: "accent", t_start: 0.44, follow_dir: false }),
  ],
};
const PRESET_SMOKE = {
  id: "fx_smoke", name: "白烟", name_en: "Smoke Puff",
  globals: base(150, 130, 18, 0.5, 0.62, SMOKE_PAL, SMOKE_PAL, { dissolve: "fade" }),
  layers: [
    lightL(30, 0.5, 0.8, { t_end: 0.5 }, { attack: 0.4 }),
    partL("烟团", { count: 16, shape: "puff", size: 11, size_end: 1.7, emit_shape: "circle", emit_radius: 14, spread: 360, speed: 38, speed_random: 0.5, drag: 3.0, gravity: -18, emit_mode: "stream", emit_time: 0.25, life: 0.85, life_random: 0.2, cool: 0.3, fade_from: 0.42, bright: 1.0, dissolve: "fade" }, { follow_dir: false }),
  ],
};

/* ============================== recipes (preset + crop / trim) ============================== */
const TARGET_CROP = (ox, oy, w, h, target, offX, hw, hh) => {
  const cx = Math.round(ox * w + target + (offX || 0)), cy = Math.round(oy * h);
  return [Math.max(0, cx - hw), Math.max(0, cy - hh), Math.min(w, cx + hw), Math.min(h, cy + hh)];
};

export const RECIPES = [
  { name: "fx_fireball", preset: PRESET_FIREBALL, pad: 6, trimEmpty: true },
  { name: "fx_amaterasu", preset: PRESET_AMATERASU, pad: 6, trimEmpty: true },
  { name: "fx_water", preset: PRESET_WATER, pad: 6, trimEmpty: true },
  { name: "fx_ice", preset: PRESET_ICE, pad: 6, trimEmpty: true },
  { name: "fx_water_dragon", preset: PRESET_WATER_DRAGON, cropRect: TARGET_CROP(0.2, 0.56, 250, 160, 98, 0, 90, 64), minPixels: 5 },
  { name: "fx_snake", preset: PRESET_SNAKE, cropRect: TARGET_CROP(0.22, 0.58, 250, 150, 90, 0, 82, 58), minPixels: 5 },
  { name: "fx_manda", preset: PRESET_MANDA, cropRect: TARGET_CROP(0.16, 0.52, 330, 250, 136, 0, 132, 100), minPixels: 5 },
  { name: "fx_heal", preset: PRESET_HEAL, pad: 6, trimEmpty: true },
  { name: "fx_buff", preset: PRESET_BUFF, pad: 5, trimEmpty: true },
  { name: "fx_earth_wall", preset: PRESET_EARTH_WALL, pad: 3 },
  { name: "fx_wall", preset: PRESET_WALL_IDLE, pad: 2, singleFrame: true },
  { name: "fx_wall_break", preset: PRESET_WALL_BREAK, pad: 3 },
  { name: "fx_slam", preset: PRESET_SLAM, pad: 6, trimEmpty: true },
  { name: "fx_petals", preset: PRESET_PETALS, pad: 6, trimEmpty: true },
  { name: "fx_sharingan", preset: PRESET_SHARINGAN, pad: 5, trimEmpty: true },
  { name: "fx_genjutsu", preset: PRESET_GENJUTSU, pad: 5, trimEmpty: true },
  { name: "fx_eye_red", preset: PRESET_EYE_RED, pad: 5, trimEmpty: true },
  { name: "fx_smoke", preset: PRESET_SMOKE, pad: 6, trimEmpty: true },
];

/* ============================== render pipeline ============================== */
function hasPixelsInRect(px, w, h, rect, threshold) {
  const x0 = Math.max(0, rect[0]), y0 = Math.max(0, rect[1]), x1 = Math.min(w, rect[2]), y1 = Math.min(h, rect[3]);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (px[(y * w + x) * 4 + 3] > 8) { n++; if (n >= threshold) return true; }
  return false;
}
function bboxOf(frames, idxs, w, h, alphaMin = 6) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (const i of idxs) {
    const px = frames[i];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > alphaMin) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return [0, 0, w, h];
  return [x0, y0, x1 + 1, y1 + 1];
}
function cropFrame(px, w, h, [x0, y0, x1, y1]) {
  const cw = x1 - x0, ch = y1 - y0, out = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const sy = y + y0; if (sy < 0 || sy >= h) continue;
    for (let x = 0; x < cw; x++) {
      const sx = x + x0; if (sx < 0 || sx >= w) continue;
      const si = (sy * w + sx) * 4, di = (y * cw + x) * 4;
      out[di] = px[si]; out[di + 1] = px[si + 1]; out[di + 2] = px[si + 2]; out[di + 3] = px[si + 3];
    }
  }
  return out;
}

function renderRecipe(r, outDir) {
  const preset = Object.assign({}, r.preset, { id: r.name });
  const job = makeJob(preset, ALL_MODULES);
  const w = job.w, h = job.h, fps = job.fps;
  const frames = [];
  for (let f = 0; f < job.frameCount; f++) frames.push(job.frame(f).pixels);
  const ms = Array.from(job.durations, d => Math.round(1000 * d / fps));
  let idxs = frames.map((_, i) => i);
  let rect = r.cropRect ? r.cropRect.slice() : (() => {
    const [x0, y0, x1, y1] = bboxOf(frames, idxs, w, h);
    const p = r.pad == null ? 4 : r.pad;
    return [Math.max(0, x0 - p), Math.max(0, y0 - p), Math.min(w, x1 + p), Math.min(h, y1 + p)];
  })();
  if (r.trimEmpty) {
    const ok = (i) => {
      if (r.cropRect) return hasPixelsInRect(frames[i], w, h, rect, r.minPixels || 4);
      const px = frames[i]; let n = 0;
      for (let k = 3; k < px.length; k += 4) if (px[k] > 8) n++;
      return n >= (r.minPixels || 3);
    };
    while (idxs.length && !ok(idxs[0])) idxs.shift();
    while (idxs.length && !ok(idxs[idxs.length - 1])) idxs.pop();
  } else if (r.cropRect && r.minPixels) {
    while (idxs.length && !hasPixelsInRect(frames[idxs[0]], w, h, rect, r.minPixels)) idxs.shift();
    while (idxs.length && !hasPixelsInRect(frames[idxs[idxs.length - 1]], w, h, rect, r.minPixels)) idxs.pop();
  }
  if (!idxs.length) throw new Error("no frames after trim: " + r.name);
  if (r.singleFrame) idxs = [idxs[0]];
  const cw = rect[2] - rect[0], ch = rect[3] - rect[1], n = idxs.length;
  const W = cw * n, sheet = new Uint8ClampedArray(W * ch * 4), durs = [];
  for (let k = 0; k < n; k++) {
    const fr = cropFrame(frames[idxs[k]], w, h, rect);
    for (let y = 0; y < ch; y++) sheet.set(fr.subarray(y * cw * 4, (y + 1) * cw * 4), (y * W + k * cw) * 4);
    durs.push(r.singleFrame ? 1000 : ms[idxs[k]]);
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, r.name + ".png"), encodePNG(W, ch, sheet));
  const total = durs.reduce((a, b) => a + b, 0);
  const meta = { w: cw, h: ch, n, fps: Math.round(1000 / (total / n) * 100) / 100, durs, dir: "fx", source: "custom-preset:" + r.name, durTotal: total };
  fs.writeFileSync(path.join(outDir, r.name + ".json"), JSON.stringify(meta));
  return { name: r.name, w: cw, h: ch, n, totalMs: total, rect, firstIdx: idxs[0], lastIdx: idxs[idxs.length - 1], startOrigMs: idxs[0] * Math.round(1000 / fps) };
}

/* ============================== built-in-derived presets (reverted per feedback) ============================== */
// Same recipes as the earlier Jeff-FX-forge version: built-in presets re-coloured / re-timed / cropped.
function bFrameTimes(durs, fps) {
  const ms = durs.map(d => Math.round(1000 * d / fps));
  const starts = []; let t = 0;
  for (const m of ms) { starts.push(t); t += m; }
  return { ms, starts };
}
function bHasPixelsInRect(px, w, rect, threshold) {
  const [x0, y0, x1, y1] = rect; let n = 0;
  for (let y = Math.max(0, y0); y < Math.min(9999, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
      if (px[(y * w + x) * 4 + 3] > 8) { n++; if (n >= threshold) return true; }
    }
  }
  return false;
}
function bBboxOf(frames, idxs, w, h, alphaMin = 6) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (const i of idxs) {
    const px = frames[i];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > alphaMin) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return [0, 0, w, h];
  return [x0, y0, x1 + 1, y1 + 1];
}
function bCropFrame(px, w, h, rect) {
  const [x0, y0, x1, y1] = rect; const cw = x1 - x0, ch = y1 - y0;
  const out = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const sy = y + y0; if (sy < 0 || sy >= h) continue;
    for (let x = 0; x < cw; x++) {
      const sx = x + x0; if (sx < 0 || sx >= w) continue;
      const si = (sy * w + sx) * 4, di = (y * cw + x) * 4;
      out[di] = px[si]; out[di + 1] = px[si + 1]; out[di + 2] = px[si + 2]; out[di + 3] = px[si + 3];
    }
  }
  return out;
}

const LIGHTNING_LAYERS = (params) => ({ 0: { enabled: false }, 1: { params } });
const BUILTIN_RECIPES = [
  {
    name: "fx_chidori", base: "lightning_lunge", seed: 21,
    globals: { palette_main: CHIDORI, palette_accent: "water" },
    layers: LIGHTNING_LAYERS({ power: 1.25, bundle: 12, tails: 6, shock: 0.8, glow: 0.85, glow_tone: 0.58 }),
    time: [0.9, 2.15], cropRect: [120, 6, 300, 112], trimEmptyCropped: true, minPixels: 5,
  },
  {
    name: "fx_chidori_ult", base: "lightning_lunge", seed: 33,
    globals: { palette_main: CHIDORI, palette_accent: "water" },
    layers: LIGHTNING_LAYERS({ power: 1.55, bundle: 16, tails: 8, shock: 1.0, glow: 0.95, glow_tone: 0.6 }),
    time: [0.85, 2.3], cropRect: [120, 4, 300, 112], trimEmptyCropped: true, minPixels: 6,
  },
  {
    name: "fx_raikiri", base: "lightning_lunge", seed: 12,
    globals: { palette_main: RAIKIRI, palette_accent: "water" },
    layers: LIGHTNING_LAYERS({ power: 1.35, bundle: 13, tails: 7, shock: 0.7, glow: 0.9, glow_tone: 0.55 }),
    time: [0.9, 2.1], cropRect: [120, 6, 300, 112], trimEmptyCropped: true, minPixels: 5,
  },
  {
    name: "fx_raikiri_ult", base: "lightning_lunge", seed: 44,
    globals: { palette_main: RAIKIRI, palette_accent: "water" },
    layers: LIGHTNING_LAYERS({ power: 1.6, bundle: 17, tails: 8, shock: 0.95, glow: 1.0, glow_tone: 0.56 }),
    time: [0.85, 2.3], cropRect: [120, 4, 300, 112], trimEmptyCropped: true, minPixels: 6,
  },
  {
    name: "fx_rasengan", base: "wind_blade_orb", seed: 31,
    globals: { frames: 32, fps: 30, hold_frame: 0, origin_x: 0.5, origin_y: 0.5, palette_main: BLUE, palette_accent: BLUE },
    layers: {
      0: { params: { radius: 30, start: 0.3, strength: 0.75, tone: 0.62, attack: 0.45 } },
      1: { params: { count: 48, speed: 42, emit_time: 0.7, life: 0.2 } },
      2: { params: { count: 36, speed: 56, emit_time: 0.72, life: 0.24 } },
      3: { params: { mode: "strike", radius: 19, disc: 38, tilt: 0.42, axis: 0.45, orb_spin: 20, disc_spin: 4, travel: 0, grow_end: 0.3, grow_ease: "quick", push_start: 0.66, push_end: 0.72, burst: 2.35, flecks: 32, arcs: 0.9, haze: 0.38, glow: 0.8, glow_tone: 0.62 } },
      4: { offset_x: 0, params: { radius: 54, start: 0.25, strength: 0.8, tone: 0.65 } },
      5: { offset_x: 0, params: { radius: 62, width: 4, thin: 0.7, start: 0.1, squash: 0.45, rings: 2, ring_delay: 0.3, easing: "out_expo", rim: 0.9 }, t_start: 0.72, t_end: 0.99 },
      6: { offset_x: 0, params: { count: 34, speed: 190, drag: 2.6, life: 0.5, cool: 0.4 }, t_start: 0.72 },
    },
    trimEmpty: true, pad: 5,
  },
  {
    name: "fx_oodama", base: "wind_blade_orb", seed: 57,
    globals: { frames: 40, fps: 30, hold_frame: 0, origin_x: 0.5, origin_y: 0.5, palette_main: ODAMA_BLUE, palette_accent: ODAMA_VIOLET },
    layers: {
      0: { params: { radius: 40, start: 0.28, strength: 0.85, tone: 0.64, attack: 0.45 } },
      1: { params: { count: 64, speed: 48, emit_time: 0.72, life: 0.22 } },
      2: { params: { count: 52, speed: 64, emit_time: 0.74, life: 0.26 } },
      3: { params: { mode: "strike", radius: 28, disc: 56, tilt: 0.42, axis: 0.45, orb_spin: 26, disc_spin: 5, travel: 0, grow_end: 0.32, grow_ease: "build", pulses: 3, push_start: 0.68, push_end: 0.74, burst: 2.5, flecks: 44, arcs: 1.0, haze: 0.42, glow: 0.9, glow_tone: 0.64 } },
      4: { offset_x: 0, params: { radius: 74, start: 0.25, strength: 0.9, tone: 0.68 } },
      5: { offset_x: 0, params: { radius: 88, width: 5, thin: 0.7, start: 0.1, squash: 0.45, rings: 3, ring_delay: 0.28, easing: "out_expo", rim: 0.95 }, t_start: 0.74, t_end: 0.99 },
      6: { offset_x: 0, params: { count: 48, speed: 230, drag: 2.4, life: 0.55, cool: 0.4 }, t_start: 0.74 },
    },
    trimEmpty: true, pad: 6,
  },
  {
    name: "fx_rasengan_hold", base: "wind_blade_orb", seed: 31,
    globals: { canvas_w: 112, canvas_h: 112, frames: 18, fps: 30, hold_frame: 0, loop: true, origin_x: 0.5, origin_y: 0.5, palette_main: BLUE, palette_accent: BLUE },
    layers: {
      0: { enabled: false }, 1: { enabled: false }, 2: { enabled: false },
      3: { params: { mode: "hold", radius: 16, disc: 24, tilt: 0.55, axis: 0.4, orb_spin: 4, disc_spin: 1, flecks: 18, arcs: 0.85, haze: 0.3, glow: 0.85, glow_tone: 0.62 } },
      4: { enabled: false }, 5: { enabled: false }, 6: { enabled: false },
    },
    cropRect: [8, 8, 104, 104],
  },
];

function renderBuiltinRecipe(r, outDir) {
  const preset = get(r.base);
  const overrides = { globals: Object.assign({}, r.globals || {}), layers: r.layers || {} };
  if (r.seed != null) overrides.globals.seed = r.seed;
  const res = renderAll(preset, overrides);
  const { frames, w, h, fps, durations } = res;
  const { ms, starts } = bFrameTimes(durations, fps);
  let idxs = frames.map((_, i) => i);
  if (r.time) idxs = idxs.filter(i => starts[i] >= r.time[0] * 1000 - 1 && starts[i] <= r.time[1] * 1000 + 1);
  let rect = r.cropRect ? r.cropRect.slice() : (() => {
    const [x0, y0, x1, y1] = bBboxOf(frames, idxs, w, h);
    const p = r.pad == null ? 4 : r.pad;
    return [Math.max(0, x0 - p), Math.max(0, y0 - p), Math.min(w, x1 + p), Math.min(h, y1 + p)];
  })();
  const trimCheck = (i) => {
    const px = frames[i];
    if (r.trimEmptyCropped) return bHasPixelsInRect(px, w, rect, r.minPixels || 4);
    let n = 0; for (let k = 3; k < px.length; k += 4) if (px[k] > 8) n++;
    return n >= (r.minPixels || 3);
  };
  if (r.trimEmpty || r.trimEmptyCropped) {
    while (idxs.length && !trimCheck(idxs[0])) idxs.shift();
    while (idxs.length && !trimCheck(idxs[idxs.length - 1])) idxs.pop();
  }
  if (!idxs.length) throw new Error("no frames after trim: " + r.name);
  const cw = rect[2] - rect[0], ch = rect[3] - rect[1], n = idxs.length;
  const W = cw * n, sheet = new Uint8ClampedArray(W * ch * 4), durs = [];
  for (let k = 0; k < n; k++) {
    const fr = bCropFrame(frames[idxs[k]], w, h, rect);
    for (let y = 0; y < ch; y++) sheet.set(fr.subarray(y * cw * 4, (y + 1) * cw * 4), (y * W + k * cw) * 4);
    durs.push(ms[idxs[k]]);
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, r.name + ".png"), encodePNG(W, ch, sheet));
  const total = durs.reduce((a, b) => a + b, 0);
  const meta = { w: cw, h: ch, n, fps: Math.round(1000 / (total / n) * 100) / 100, durs, dir: "fx", source: "jeff-fx-forge:" + preset.id, durTotal: total };
  fs.writeFileSync(path.join(outDir, r.name + ".json"), JSON.stringify(meta));
  return { name: r.name, w: cw, h: ch, n, totalMs: total, rect, firstIdx: idxs[0], lastIdx: idxs[idxs.length - 1], startOrigMs: starts[idxs[0]], endOrigMs: starts[idxs[idxs.length - 1]] + ms[idxs[idxs.length - 1]] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const oi = args.indexOf("--out");
  const outDir = oi >= 0 ? args[oi + 1] : DEFAULT_OUT;
  const onlyIdx = args.indexOf("--only");
  const only = onlyIdx >= 0 ? args[onlyIdx + 1].split(",") : null;
  const summaries = [];
  const jobs = [
    ...BUILTIN_RECIPES.map(r => ({ r, fn: renderBuiltinRecipe })),
    ...RECIPES.map(r => ({ r, fn: renderRecipe })),
  ];
  for (const { r, fn } of jobs) {
    if (only && !only.includes(r.name)) continue;
    try {
      const info = fn(r, outDir);
      summaries.push(info);
      console.log(JSON.stringify(info));
    } catch (e) { console.error("FAIL", r.name, e.stack || e.message); process.exitCode = 1; }
  }
  if (!only) {
    summaries.sort((a, b) => a.name.localeCompare(b.name));
    fs.writeFileSync(path.join(__dirname, "forge_fx_manifest.json"), JSON.stringify(summaries, null, 1));
  }
}
