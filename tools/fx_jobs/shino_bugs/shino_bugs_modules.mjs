// 油女志乃 · 寄坏虫像素特效模块（黑点虫群系）
// 全部用确定性 hash 撒点：1~2px 的深色像素块 + 少量灰白亮点，模拟素材图里「密密麻麻的黑点虫群」。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const TAU = Math.PI * 2;

function bugTone(h, k) {
  // 主体漆黑/深灰，约 14% 的虫点为灰白亮点（逐帧轻微闪烁）
  const flick = 0.82 + 0.18 * Math.sin(k * 2.1 + h * 40);
  if (h < 0.14) return clamp(0.62 + 0.28 * h / 0.14 * flick, 0, 1);
  if (h < 0.45) return 0.28 + 0.18 * (h - 0.14) / 0.31;
  return 0.06 + 0.16 * (h - 0.45) / 0.55;
}

// 虫群四散（虫分身被击散 / 虫龙卷爆炸）——从中心向四周飞散的黑点群
export const bug_scatter = {
  id: "bug_scatter", name: "虫群四散", name_en: "Bug Scatter", layerDefaults: {},
  params: [
    { id: "count", kind: "int", label: "虫点数量", label_en: "Count", default: 190, group: "", tip: "", advanced: false, unit: "只", scale: false, min: 40, max: 420, step: 1 },
    { id: "radius", kind: "num", label: "飞散半径", label_en: "Radius", default: 46, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 16, max: 110, step: 0.01 },
    { id: "squash", kind: "num", label: "纵向压扁", label_en: "Squash", default: 0.82, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.4, max: 1.2, step: 0.01 },
    { id: "lift", kind: "num", label: "上飘", label_en: "Lift", default: 8, group: "", tip: "", advanced: false, unit: "px", scale: true, min: -20, max: 40, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, k = Math.floor(u * ctx.frames);
    const seed = ctx.seed || 0;
    const n = Math.round(p.count);
    for (let j = 0; j < n; j++) {
      const h1 = hash(j * 3.17 + seed * 1.31 + 1.7);
      const h2 = hash(j * 7.31 + seed * 2.03 + 4.1);
      const h3 = hash(j * 11.73 + seed * 0.77 + 9.3);
      const h4 = hash(j * 17.19 + seed * 3.41 + 2.9);
      const h5 = hash(j * 29.07 + seed * 1.93 + 6.5);
      const h6 = hash(j * 41.03 + seed * 2.87 + 8.7);
      const delay = h4 * 0.16;
      const t = clamp((u - delay) / (1 - delay), 0, 1);
      if (t <= 0) continue;
      const ang = h1 * TAU;
      const r0 = (0.10 + 0.24 * h2) * p.radius;
      const r1 = p.radius * (0.52 + 0.60 * h3);
      const e = 1 - Math.pow(1 - t, 2.6);
      const swirl = (h5 - 0.5) * 1.7 * t;
      const a2 = ang + swirl;
      const rr = r0 + (r1 - r0) * e;
      const bx = ox + Math.cos(a2) * rr;
      const by = oy + Math.sin(a2) * rr * p.squash - p.lift * e * (0.4 + 0.6 * h6);
      const alpha = (t < 0.72 ? 1 : clamp((1 - t) / 0.28, 0, 1)) * (0.72 + 0.28 * h3);
      const val = bugTone(h5, k);
      const size = h6 < 0.26 ? 2 : 1;
      // 拖尾：沿飞行反方向留下一颗更暗的残点
      if (t > 0.15 && t < 0.9) {
        const tr = 1 - Math.pow(1 - Math.max(0, t - 0.12), 2.6);
        const tx = ox + Math.cos(a2) * (r0 + (r1 - r0) * tr);
        const ty = oy + Math.sin(a2) * (r0 + (r1 - r0) * tr) * p.squash - p.lift * tr * (0.4 + 0.6 * h6);
        buf.plot(Math.round(tx), Math.round(ty), 0.05 + 0.08 * h4, alpha * 0.45);
      }
      if (size === 2) buf.rect(Math.round(bx), Math.round(by), 2, 2, val, alpha);
      else buf.plot(Math.round(bx), Math.round(by), val, alpha);
    }
    return 1;
  },
};

// 虫龙卷：密密麻麻黑点组成上宽下窄的龙卷漏斗 → 旋转 → 最后四散爆开
export const bug_tornado = {
  id: "bug_tornado", name: "虫龙卷", name_en: "Bug Tornado", layerDefaults: {},
  params: [
    { id: "height", kind: "num", label: "龙卷高度", label_en: "Height", default: 132, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 60, max: 200, step: 0.01 },
    { id: "top_radius", kind: "num", label: "顶部半径", label_en: "Top Radius", default: 44, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 16, max: 90, step: 0.01 },
    { id: "base_radius", kind: "num", label: "底部半径", label_en: "Base Radius", default: 8, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 3, max: 30, step: 0.01 },
    { id: "count", kind: "int", label: "虫点数量", label_en: "Count", default: 330, group: "", tip: "", advanced: false, unit: "只", scale: false, min: 80, max: 700, step: 1 },
    { id: "spin", kind: "num", label: "旋转圈数", label_en: "Spin Turns", default: 2.2, group: "", tip: "", advanced: false, unit: "圈", scale: false, min: 0.5, max: 5, step: 0.01 },
    { id: "burst", kind: "num", label: "爆开距离", label_en: "Burst Distance", default: 62, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 10, max: 130, step: 0.01 },
    { id: "burst_at", kind: "num", label: "爆开时刻", label_en: "Burst At", default: 0.70, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.45, max: 0.9, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, k = Math.floor(u * ctx.frames);
    const seed = ctx.seed || 0;
    const n = Math.round(p.count);
    const H = p.height;
    const t0 = p.burst_at; // 爆开时刻
    const spins = p.spin * TAU;
    for (let j = 0; j < n; j++) {
      const h1 = hash(j * 3.17 + seed * 1.31 + 1.7);
      const h2 = hash(j * 7.31 + seed * 2.03 + 4.1);
      const h3 = hash(j * 11.73 + seed * 0.77 + 9.3);
      const h4 = hash(j * 17.19 + seed * 3.41 + 2.9);
      const h5 = hash(j * 29.07 + seed * 1.93 + 6.5);
      const h6 = hash(j * 41.03 + seed * 2.87 + 8.7);
      // 高度分层：底部密、顶部散（t^0.8 让中下部更密）
      const th = Math.pow(h1, 0.86);
      // 半径随高度增大（漏斗形）
      const radAt = (tt) => (p.base_radius + (p.top_radius - p.base_radius) * Math.pow(tt, 1.55)) * (0.42 + 0.62 * h2);
      // 同一根「虫柱」上的角度：沿高度扭转
      const ang0 = th * spins * 0.55 + h3 * TAU;
      const omega = (0.72 + 0.28 * h4) * spins * 1.15;
      const form = clamp(u / 0.16, 0, 1);
      const grow = 1 - Math.pow(1 - form, 3);
      // 旋转阶段的当前位置
      const sway = Math.sin(u * TAU * 2.6 + th * 2.2) * (2 + 5 * th);
      const rotU = Math.min(u, t0);
      const a = ang0 + rotU * omega;
      let rr = radAt(th) * (0.2 + 0.8 * grow);
      const bend = Math.sin(u * TAU * 1.4 + th * 3.1) * (1.5 + 3.5 * th);
      let x = ox + Math.cos(a) * rr + sway + bend * 0.4;
      let y = oy - th * H * (0.25 + 0.75 * grow) - Math.sin(th * Math.PI) * 6 * (0.4 + 0.6 * grow) + Math.sin(a) * rr * 0.24;
      let val = bugTone(h5, k);
      let alpha = clamp(form * 2.4, 0, 1) * (0.74 + 0.26 * h3);
      let size = h6 < 0.24 ? 2 : 1;
      if (u > t0) {
        // 爆开：从冻结的龙卷位置向四周散开并上升
        const e = clamp((u - t0) / (1 - t0), 0, 1);
        const push = 1 - Math.pow(1 - e, 2.3);
        const ae = ang0 + t0 * omega;
        const re = radAt(th) * (0.2 + 0.8 * 1);
        const ex0 = ox + Math.cos(ae) * re + Math.sin(t0 * TAU * 2.6 + th * 2.2) * (2 + 5 * th);
        const ey0 = oy - th * H;
        const dir = h3 * TAU;
        const d = p.burst * (0.35 + 0.85 * h4) * push;
        x = ex0 + Math.cos(dir) * d * (0.72 + 0.5 * th);
        y = ey0 + Math.sin(dir) * d * 0.62 - 16 * push * (0.4 + 0.6 * h6);
        alpha *= clamp((1 - e) / 0.42, 0, 1);
        if (e > 0.75) alpha *= 0.6;
      }
      if (alpha <= 0.01) continue;
      // 拖影（旋转方向后方 1px，让漏斗有旋转感）
      if (u <= t0 && grow > 0.5) {
        const aPrev = a - 0.10;
        buf.plot(Math.round(ox + Math.cos(aPrev) * rr + sway * 0.9), Math.round(y + 0.5), 0.05 + 0.07 * h4, alpha * 0.55);
      }
      if (size === 2 && alpha > 0.35) buf.rect(Math.round(x), Math.round(y), 2, 2, val, alpha);
      else { buf.plot(Math.round(x), Math.round(y), val, alpha); }
    }
    // 底部贴地的一圈浓黑虫尘
    if (u > 0.05 && u < t0 + 0.14) {
      const ba = clamp((u - 0.05) / 0.1, 0, 1) * clamp((t0 + 0.14 - u) / 0.14, 0, 1);
      const rad = p.base_radius * 1.5 + 8 * clamp(u / t0, 0, 1);
      for (let j = 0; j < 26; j++) {
        const aa = j / 26 * TAU + u * spins * 0.9;
        const hp = hash(j * 5.9 + seed);
        buf.plot(Math.round(ox + Math.cos(aa) * rad * (0.6 + 0.5 * hp)), Math.round(oy + Math.sin(aa) * rad * 0.3), 0.1 + 0.12 * hp, ba * 0.85);
      }
    }
    return 1;
  },
};

export default { bug_scatter, bug_tornado };
