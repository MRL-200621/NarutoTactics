// 千鸟·手持蓄力（chidori_hold）：掌心凝聚的蓝白雷球，持续向外迸裂的细碎锯齿电弧 + 反向旋转的碎裂电弧环 + 飞散电火花。
// 循环型（globals.loop=true）：核心脉动与电火花走整周期，电弧逐帧闪烁；origin 在掌心（画布中心）。
// 纯 JSON 参数 + 原生 Math，零依赖。

const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const TAU = Math.PI * 2;

// 锯齿电弧：x0,y0 -> x1,y1，外层淡蓝粗描 + 内层亮白细芯；jag 越大折越碎
function jagBolt(buf, x0, y0, x1, y1, jag, segs, coreR, bright, alpha, seed, fi, outerMul) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len, py = dx / len;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const env = Math.sin(Math.PI * t);
    const off = (hash(seed + i * 3.17 + fi * 0.73) - 0.5) * 2 * jag * env;
    pts.push([x0 + dx * t + px * off, y0 + dy * t + py * off]);
  }
  if (outerMul > 0) {
    for (let i = 0; i < segs; i++) {
      buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1],
        coreR * outerMul, coreR * outerMul * 0.75, bright * 0.42, bright * 0.55, alpha);
    }
  }
  for (let i = 0; i < segs; i++) {
    buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1],
      coreR, coreR * 0.55, bright, bright * 0.92, alpha);
  }
  return pts;
}

export const chidoriHold = {
  id: "chidori_hold",
  name: "千鸟·手持蓄力",
  name_en: "Chidori Hold Charge",
  layerDefaults: {},
  params: [
    { id: "core", kind: "num", label: "雷球半径", label_en: "Core Radius", default: 6, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 3, max: 20, step: 0.1 },
    { id: "reach", kind: "num", label: "电弧伸展", label_en: "Arc Reach", default: 38, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 10, max: 52, step: 0.1 },
    { id: "arcs", kind: "int", label: "主电弧数", label_en: "Main Arcs", default: 15, group: "", tip: "", advanced: false, unit: "", scale: false, min: 4, max: 28, step: 1 },
    { id: "branches", kind: "int", label: "分叉数", label_en: "Branches", default: 16, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 32, step: 1 },
    { id: "jag", kind: "num", label: "抖动", label_en: "Jag", default: 5.5, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0, max: 12, step: 0.1 },
    { id: "swirl", kind: "int", label: "环绕电弧", label_en: "Swirl Arcs", default: 3, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 6, step: 1 },
    { id: "sparks", kind: "int", label: "电火花", label_en: "Sparks", default: 26, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 40, step: 1 },
    { id: "pulse", kind: "num", label: "脉动幅度", label_en: "Pulse", default: 0.12, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 0.3, step: 0.01 },
    { id: "glow", kind: "num", label: "发光", label_en: "Glow", default: 0.85, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1.5, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const cx = ctx.ox, cy = ctx.oy;
    const fi = Math.floor(u * ctx.frames);
    const seed = ctx.seed || 1;
    const pulse = 1 + p.pulse * Math.sin(u * TAU * 2) + 0.06 * (hash(fi * 1.37 + seed) - 0.5);
    const R = p.core * pulse;
    const reach = p.reach * (0.94 + 0.06 * Math.sin(u * TAU * 2 + 1.1));

    // 1) 柔光晕（比旧版更收缩，把画面让给细碎电弧）
    if (p.glow > 0) {
      buf.glow(cx, cy, reach * 0.92, p.glow * 0.4, 0.58);
      buf.glow(cx, cy, R * 2.4, p.glow * 0.46, 0.7);
    }

    // 2) 主电弧：更细、更长、折更碎；每帧方向/长度/是否"爆闪"都重新随机
    const halos = [];
    for (let a = 0; a < p.arcs; a++) {
      const ang = a * TAU / p.arcs + (hash(a * 3.13 + fi * 0.77 + seed) - 0.5) * 0.9;
      const hot = hash(a * 8.71 + fi * 2.63 + seed) > 0.72; // 爆闪长弧
      const lenK = hot ? 0.92 + 0.16 * hash(a * 1.7 + fi * 0.4 + seed) : 0.24 + 0.68 * Math.pow(hash(a * 5.31 + fi * 1.93 + seed), 0.8);
      const L = R * 0.7 + (reach - R * 0.7) * lenK;
      const x0 = cx + Math.cos(ang) * R * 0.5, y0 = cy + Math.sin(ang) * R * 0.5;
      const x1 = cx + Math.cos(ang) * L, y1 = cy + Math.sin(ang) * L;
      const cr = Math.max(0.55, p.core * (hot ? 0.13 : 0.1));
      jagBolt(buf, x0, y0, x1, y1, p.jag * (hot ? 1.15 : 1), hot ? 7 : 6, cr, 1, 1,
        a * 4.7 + seed, fi, 1.9);
      halos.push({ x0, y0, x1, y1, ang, cr, seed: a * 7.3 + seed });
    }

    // 3) 分叉：把 p.branches 条分叉分配到各主弧上；每条分叉还可能再长一条小细枝
    for (let b = 0; b < p.branches; b++) {
      const h0 = halos[Math.floor(hash(b * 3.77 + seed + fi * 0.31) * halos.length) % halos.length];
      if (!h0) continue;
      const t = 0.26 + 0.5 * hash(b * 2.7 + fi * 3.1 + seed);
      const bx = h0.x0 + (h0.x1 - h0.x0) * t, by = h0.y0 + (h0.y1 - h0.y0) * t;
      const side = hash(b * 9.1 + fi * 1.3 + seed) < 0.5 ? -1 : 1;
      const ba = h0.ang + side * (0.35 + 0.55 * hash(b * 4.1 + fi * 5.5 + seed));
      const parentLen = Math.hypot(h0.x1 - h0.x0, h0.y1 - h0.y0);
      const bl = Math.max(4, parentLen * (0.28 + 0.36 * hash(b * 6.1 + fi * 0.7 + seed)));
      const ex = bx + Math.cos(ba) * bl, ey = by + Math.sin(ba) * bl;
      jagBolt(buf, bx, by, ex, ey, p.jag * 0.85, 4, Math.max(0.42, h0.cr * 0.72), 0.92, 1,
        b * 11.3 + fi * 4.1 + seed, fi, 1.8);
      // 细枝
      if (hash(b * 5.9 + fi * 6.3 + seed) > 0.5) {
        const t2 = 0.35 + 0.35 * hash(b * 8.3 + fi * 2.2 + seed);
        const tx = bx + (ex - bx) * t2, ty = by + (ey - by) * t2;
        const ta = ba + (hash(b * 3.1 + fi * 7.7 + seed) < 0.5 ? -1 : 1) * (0.45 + 0.4 * hash(b + fi * 1.9 + seed));
        const tl = bl * (0.32 + 0.3 * hash(b * 12.7 + fi * 0.9 + seed));
        jagBolt(buf, tx, ty, tx + Math.cos(ta) * tl, ty + Math.sin(ta) * tl, p.jag * 0.6, 3,
          Math.max(0.36, h0.cr * 0.5), 0.86, 1, b * 17.9 + fi * 3.3 + seed, fi, 1.6);
      }
    }

    // 4) 环绕雷球的反向旋转碎裂电弧环（更细、更贴近雷球）
    for (let k = 0; k < p.swirl; k++) {
      const dir = k % 2 === 0 ? 1 : -1;
      const rr = R * (1.5 + 0.42 * k) * (1 + 0.05 * Math.sin(u * TAU * 2 + k));
      const a0 = k * TAU / Math.max(1, p.swirl) + dir * u * TAU + 0.3 * hash(k * 3.7 + fi * 0.9 + seed);
      const span = 0.7 + 0.4 * hash(k * 2.1 + fi * 1.1 + seed);
      const n = 7;
      let px0 = cx + Math.cos(a0) * rr, py0 = cy + Math.sin(a0) * rr;
      for (let i = 1; i <= n; i++) {
        const ang = a0 + dir * span * (i / n);
        const rr2 = rr + (hash(k * 5.3 + i * 2.7 + fi * 0.8 + seed) - 0.5) * p.jag * 0.95;
        const px1 = cx + Math.cos(ang) * rr2, py1 = cy + Math.sin(ang) * rr2;
        buf.capsule(px0, py0, px1, py1, Math.max(0.6, p.core * 0.09) * 1.8, Math.max(0.55, p.core * 0.08) * 1.6, 0.5, 0.6, 1);
        buf.capsule(px0, py0, px1, py1, Math.max(0.48, p.core * 0.08), Math.max(0.4, p.core * 0.065), 0.94, 0.88, 1);
        px0 = px1; py0 = py1;
      }
    }

    // 5) 外飞电火花（更多、更细碎，每颗一个完整循环，首尾无缝）
    for (let s = 0; s < p.sparks; s++) {
      const ph = hash(s * 4.37 + seed);
      const life = frac(u + ph);
      if (life > 0.93) continue;
      const ang = s * 2.399963 + 0.55 * Math.sin(u * TAU + ph * TAU) + (hash(s * 2.1 + seed) - 0.5) * 0.6;
      const sp = 0.7 + 0.5 * hash(s * 7.1 + seed);
      const r = R * 1.1 + (reach * 1.06) * life * sp;
      const sx = cx + Math.cos(ang) * r, sy = cy + Math.sin(ang) * r;
      const al = 1 - life / 0.93;
      if (al > 0.4 && hash(s * 5.3 + seed) > 0.4) {
        const tx = cx + Math.cos(ang) * (r - 2.2), ty = cy + Math.sin(ang) * (r - 2.2);
        buf.capsule(tx, ty, sx, sy, 0.62, 0.5, 0.7 * al + 0.24, 1, 1);
      } else {
        buf.disc(sx, sy, 0.8, 1, 1, 1);
      }
    }

    // 6) 雷球本体：缩小后的电晕 -> 蓝白球体 -> 白热核心 -> 表面细碎跳弧
    buf.disc(cx, cy, R * 1.42, 0.66, 0.54, 1);
    buf.disc(cx, cy, R * 1.1, 0.88, 0.7, 1);
    buf.disc(cx, cy, R * 0.72, 0.97, 0.86, 1);
    const cr = R * (0.34 + 0.07 * Math.sin(u * TAU * 3 + fi * 0.9));
    buf.disc(cx, cy, Math.max(1, cr), 1, 1, 1);
    for (let j = 0; j < 6; j++) {
      const a = hash(j * 3.7 + fi * 1.9 + seed) * TAU;
      const x0 = cx + Math.cos(a) * R * 0.85, y0 = cy + Math.sin(a) * R * 0.85;
      const a2 = a + Math.PI + (hash(j * 5.3 + fi * 0.7 + seed) - 0.5) * 1.4;
      const x1 = cx + Math.cos(a2) * R * 0.85, y1 = cy + Math.sin(a2) * R * 0.85;
      jagBolt(buf, x0, y0, x1, y1, p.jag * 0.36, 3, 0.56, 0.62, 1, j * 2.3 + fi * 3.7 + seed, fi, 0);
    }

    // 7) 十字星芒（随脉动呼吸）
    const gl = 0.6 + 0.4 * Math.sin(u * TAU * 2 + 0.7);
    const glR = R * (1.9 + 0.7 * gl);
    for (let d = 0; d < 4; d++) {
      const a = d * Math.PI / 2;
      buf.capsule(cx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.55,
        cx + Math.cos(a) * glR, cy + Math.sin(a) * glR, 0.72, 0.42, 1, 0.82, 1);
    }
    return 1;
  },
};

export default { chidori_hold: chidoriHold };
