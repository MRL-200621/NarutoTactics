// 油女志乃 · 小型寄坏虫群三态像素特效（出现 / 待机 / 消散）
// 沿用 tools/fx_jobs/shino_bugs/shino_bugs_modules.mjs 的黑点质感：1~2px 深色像素块 + 少量灰白亮点，
// 但整体尺寸收小到略大于一个人物所占格子（canvas 96x84，虫团约 52x43），用于「秘术·唤虫」的常驻虫群。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const TAU = Math.PI * 2;

function bugTone(h, k) {
  const flick = 0.82 + 0.18 * Math.sin(k * 2.1 + h * 40);
  if (h < 0.14) return clamp(0.62 + 0.28 * h / 0.14 * flick, 0, 1);
  if (h < 0.45) return 0.28 + 0.18 * (h - 0.14) / 0.31;
  return 0.06 + 0.16 * (h - 0.45) / 0.55;
}

// 一团椭圆虫云：appear=外围虫点聚拢渐显，idle=原地缓慢蠕动（无缝循环），fade=向外飞散上飘渐隐
export const bug_swarm = {
  id: "bug_swarm", name: "寄坏虫群", name_en: "Bug Swarm", layerDefaults: {},
  params: [
    { id: "mode", kind: "enum", label: "形态", label_en: "Mode", default: "idle",
      options: [["appear", "出现", "Appear"], ["idle", "待机", "Idle"], ["fade", "消散", "Fade"]],
      group: "", tip: "", advanced: false, unit: "", scale: false },
    { id: "count", kind: "int", label: "虫点数量", label_en: "Count", default: 240, group: "", tip: "", advanced: false, unit: "只", scale: false, min: 40, max: 500, step: 1 },
    { id: "radius", kind: "num", label: "虫团半径", label_en: "Radius", default: 26, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 8, max: 60, step: 0.01 },
    { id: "squash", kind: "num", label: "纵向压扁", label_en: "Squash", default: 0.82, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.4, max: 1.2, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, k = Math.floor(u * ctx.frames);
    const seed = ctx.seed || 0;
    const n = Math.round(p.count), R = p.radius, sq = p.squash, mode = p.mode;
    for (let j = 0; j < n; j++) {
      const h1 = hash(j * 3.17 + seed * 1.31 + 1.7);
      const h2 = hash(j * 7.31 + seed * 2.03 + 4.1);
      const h3 = hash(j * 11.73 + seed * 0.77 + 9.3);
      const h4 = hash(j * 17.19 + seed * 3.41 + 2.9);
      const h5 = hash(j * 29.07 + seed * 1.93 + 6.5);
      const h6 = hash(j * 41.03 + seed * 2.87 + 8.7);
      const ang = h1 * TAU;
      const rr = Math.sqrt(h2) * R;
      const tx = ox + Math.cos(ang) * rr;
      const ty = oy + Math.sin(ang) * rr * sq;
      const phase = h3 * TAU;
      // 缓慢蠕动：整数圈相位保证 idle 循环首尾无缝
      let x = tx + Math.sin(u * TAU * 2 + phase) * 1.5;
      let y = ty + Math.cos(u * TAU * 3 + phase * 1.7) * 1.2;
      let alpha = 0.72 + 0.28 * h4;
      if (mode === "appear") {
        const t = clamp((u - 0.02) / 0.86, 0, 1);
        const e = 1 - Math.pow(1 - t, 2.4);
        const a2 = h5 * TAU;
        const r0 = R * (1.4 + 0.8 * h6);
        const sx = ox + Math.cos(a2) * r0;
        const sy = oy + Math.sin(a2) * r0 * sq - 6 * (1 - t);
        x = sx + (x - sx) * e;
        y = sy + (y - sy) * e;
        alpha *= clamp(t * 3.2, 0, 1);
      } else if (mode === "fade") {
        const t = clamp((u - 0.02) / 0.92, 0, 1);
        const e = Math.pow(t, 1.6);
        const a2 = h5 * TAU;
        x += Math.cos(a2) * R * 1.9 * e;
        y += Math.sin(a2) * R * 1.4 * e - 10 * e;
        alpha *= clamp(1 - t * 1.15, 0, 1);
      }
      if (alpha <= 0.02) continue;
      const val = bugTone(h5, k);
      const size = h6 < 0.26 ? 2 : 1;
      if (size === 2 && alpha > 0.35) buf.rect(Math.round(x), Math.round(y), 2, 2, val, alpha);
      else buf.plot(Math.round(x), Math.round(y), val, alpha);
    }
    return 1;
  },
};

export default { bug_swarm };
