// 井野二技能「心乱身之术」爱心特效：隐式心形曲线 (x^2+y^2-1)^3 - x^2*y^3 <= 0
// 时间线：弹出闪亮 -> 两次心跳膨胀 -> 核心淡出 -> 化作四圈心形层纹向外扩散消失 + 环绕星光/碎光
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const TAU = Math.PI * 2;

// 经典心形曲线：Y 轴向上，顶部中央凹口、底部收尖；返回归一化心形坐标与 f、梯度
const HX = 1.15, HY = 1.13, YC = 0.118;
function heartXY(px, py, ox, oy, sk) {
  const X = ((px + 0.5 - ox) / sk) / HX;
  const Y = ((oy - (py + 0.5)) / sk) / HY - YC;
  const q = X * X + Y * Y - 1;
  const a2 = q * q;
  return { X, Y, q, a2 };
}
function heartF(X, Y, q, a2, y3) {
  // f = q^3 - X^2 * Y^3
  return q * a2 - X * X * y3;
}
function heartDistPx(X, Y, q, a2, y3, f, HXs, HYs) {
  // |f| / |grad f|，梯度按像素尺度换算近似像素距离
  // |f| / |grad f| 得到归一化距离，再乘 X 轴像素尺度换算为像素距离
  const gx = 6 * X * a2 - 2 * X * y3;
  const gy = 6 * Y * a2 - 3 * X * X * Y * Y;
  const g = Math.hypot(gx, gy) + 1e-6;
  return (Math.abs(f) / g) * HXs;
}

export const ino_heart = {
  id: "ino_heart", name: "爱心膨胀与心形层纹", name_en: "Heart Swell & Heart Rings", layerDefaults: {},
  params: [
    { id: "size", kind: "num", label: "爱心半径", label_en: "Size", default: 8, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 4, max: 30, step: 0.01 },
    { id: "swell", kind: "num", label: "心跳膨胀幅度", label_en: "Swell", default: 0.17, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 0.5, step: 0.01 },
    { id: "beats", kind: "num", label: "心跳次数", label_en: "Beats", default: 2, group: "", tip: "", advanced: false, unit: "次", scale: false, min: 1, max: 3, step: 1 },
    { id: "ring_count", kind: "num", label: "层纹圈数", label_en: "Ring Count", default: 4, group: "", tip: "", advanced: false, unit: "圈", scale: false, min: 1, max: 7, step: 1 },
    { id: "ring_gap", kind: "num", label: "层纹间隔", label_en: "Ring Gap", default: 0.095, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.02, max: 0.16, step: 0.005 },
    { id: "ring_speed", kind: "num", label: "层纹扩散", label_en: "Ring Spread", default: 1.0, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.5, max: 1.6, step: 0.01 },
    { id: "glow", kind: "num", label: "外发光", label_en: "Glow", default: 0.38, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy;
    const S = p.size;
    // 时间线
    const POP = 0.15;
    const FADE0 = 0.42, FADE1 = 0.59;
    let k = 1, coreA = 1, flash = 0;
    if (u < POP) {
      const c = clamp(u / POP, 0, 1);
      const e = 1 - Math.pow(1 - c, 3);
      k = 0.26 + 0.80 * e;                 // 0.26 -> 1.06
      coreA = clamp(c * 2.2, 0, 1);
      flash = 1 - c;                        // 弹出瞬间闪亮
    } else {
      k = 1.06 - 0.06 * clamp((u - POP) / 0.14, 0, 1);
      const c = (u - POP) / (FADE1 - POP);  // 0..1 心跳阶段
      let beat = 0;
      beat += Math.exp(-Math.pow((c - 0.30) / 0.070, 2)) * 0.58;
      if (p.beats >= 2) beat += Math.exp(-Math.pow((c - 0.70) / 0.085, 2)) * 0.96;
      k *= 1 + p.swell * beat;
      flash = beat * 0.55;
      if (u > FADE0) coreA = clamp(1 - (u - FADE0) / (FADE1 - FADE0), 0, 1);
      coreA = coreA * coreA * (0.55 + 0.45 * coreA) * 0.94 + coreA * 0.06;
    }
    const sk = S * k;
    const HXs = HX * sk, HYs = HY * sk;

    // ---------- 核心爱心 ----------
    if (coreA > 0.01) {
      const ext = Math.ceil(sk * 1.42) + 2;
      const x0 = Math.round(ox - ext), x1 = Math.round(ox + ext);
      const y0 = Math.round(oy - ext * 1.08), y1 = Math.round(oy + ext * 1.08);
      for (let py = y0; py <= y1; py++) {
        if (py < 0 || py >= ctx.h) continue;
        for (let px = x0; px <= x1; px++) {
          if (px < 0 || px >= ctx.w) continue;
          const h = heartXY(px, py, ox, oy, sk);
          const y3 = h.Y * h.Y * h.Y;
          const f = heartF(h.X, h.Y, h.q, h.a2, y3);
          if (f > 0) continue;
          const dist = heartDistPx(h.X, h.Y, h.q, h.a2, y3, f, HXs, HYs);
          // 内部深度（0 边缘 -> 1 中心）
          const depth = clamp(-f * 1.5, 0, 1);
          let v = 0.585 + 0.15 * depth;
          // 底部略暗，营造体积
          v -= clamp((-h.Y - 0.1) * 0.10, 0, 0.08);
          // 描边高光：靠近边缘的一圈提亮
          if (dist < 1.4) v += 0.14 * (1 - dist / 1.4);
          // 左上两处 + 右侧一处小高光
          const hx1 = h.X + 0.44, hy1 = h.Y - 0.66;
          if (hx1 * hx1 * 0.9 + hy1 * hy1 * 1.5 < 0.030) v += 0.22;
          const hx2 = h.X + 0.16, hy2 = h.Y - 0.84;
          if (hx2 * hx2 + hy2 * hy2 * 1.3 < 0.012) v += 0.18;
          const hx3 = h.X - 0.46, hy3 = h.Y - 0.62;
          if (hx3 * hx3 * 1.1 + hy3 * hy3 * 1.6 < 0.010) v += 0.14;
          v = clamp(v + flash * 0.20, 0.02, 1);
          buf.plot(px, py, v, coreA);
        }
      }
      if (p.glow > 0) buf.glow(ox, oy, sk * 2.5, p.glow * coreA * (0.75 + 0.35 * flash), 0.74);
    }

    // ---------- 心形层纹（一圈圈向外扩散消失） ----------
    const RING_START = 0.405, RING_LIFE = 0.42;
    const maxK = 1.04 + 1.50 * p.ring_speed;
    const nR = Math.round(p.ring_count);
    for (let i = 0; i < nR; i++) {
      const t = (u - (RING_START + i * p.ring_gap)) / RING_LIFE;
      if (t <= 0 || t >= 1) continue;
      const e = 1 - Math.pow(1 - t, 2.6);
      const rk = 1.06 + (maxK - 1.06) * e;
      const hw = 1.45 - 0.60 * t;                    // 环线半厚（px）随扩散变细
      if (hw < 0.75) continue;
      const alpha = Math.min(1, t * 22) * (t < 0.68 ? 1 : Math.pow((1 - t) / 0.32, 1.25)) * 0.98;
      if (alpha <= 0.01) continue;
      const skr = S * rk;
      const HXr = HX * skr, HYr = HY * skr;
      const ext = Math.ceil(skr * 1.42) + Math.ceil(hw) + 2;
      const x0 = Math.round(ox - ext), x1 = Math.round(ox + ext);
      const y0 = Math.round(oy - ext * 1.08), y1 = Math.round(oy + ext * 1.08);
      const baseV = 0.99 - 0.42 * t - (i % 2 ? 0.05 : 0);
      for (let py = y0; py <= y1; py++) {
        if (py < 0 || py >= ctx.h) continue;
        for (let px = x0; px <= x1; px++) {
          if (px < 0 || px >= ctx.w) continue;
          const h = heartXY(px, py, ox, oy, skr);
          const y3 = h.Y * h.Y * h.Y;
          const f = heartF(h.X, h.Y, h.q, h.a2, y3);
          const dist = heartDistPx(h.X, h.Y, h.q, h.a2, y3, f, HXr, HYr);
          if (dist > hw) continue;
          let a = alpha;
          let v = baseV + 0.08 * (1 - dist / hw);   // 层纹中心略亮
          if (dist > hw - 0.8) a *= 0.72;            // 外缘羽化
          buf.plot(px, py, clamp(v, 0.02, 1), clamp(a, 0, 1));
        }
      }
    }
    return 1;
  },
};

export const ino_heart_sparks = {
  id: "ino_heart_sparks", name: "心之碎光", name_en: "Heart Sparkles", layerDefaults: {},
  params: [
    { id: "count", kind: "num", label: "碎光数量", label_en: "Count", default: 11, group: "", tip: "", advanced: false, unit: "颗", scale: false, min: 4, max: 24, step: 1 },
    { id: "speed", kind: "num", label: "飞散距离", label_en: "Fly Distance", default: 44, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 10, max: 120, step: 0.01 },
    { id: "size", kind: "num", label: "碎光尺寸", label_en: "Size", default: 1.2, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0.6, max: 4, step: 0.05 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy;
    const fi = Math.floor(u * ctx.frames);

    // ---------- 4 颗环绕十字星（0.14..0.46 依次闪烁） ----------
    if (u > 0.14 && u < 0.46) {
      const stars = [[-2.35, 15.5, 0.00], [-0.82, 19.0, 0.05], [0.52, 16.0, 0.09], [2.42, 20.0, 0.03]];
      for (let s = 0; s < stars.length; s++) {
        const ang = stars[s][0], rad = stars[s][1], off = stars[s][2];
        const w = (u - (0.14 + off)) / 0.11;
        if (w <= 0 || w >= 1) continue;
        const tw = Math.sin(Math.PI * w);
        const cx = ox + Math.cos(ang) * rad, cy = oy + Math.sin(ang) * rad * 0.96;
        const ix = Math.round(cx), iy = Math.round(cy);
        const arm = 1 + Math.round(1.4 * tw);
        const a = clamp(0.35 + 0.65 * tw, 0, 1);
        const put = (x, y, v, al) => { if (x >= 0 && x < ctx.w && y >= 0 && y < ctx.h) buf.plot(x, y, v, al); };
        put(ix, iy, 1.0, a);
        for (let d = 1; d <= arm; d++) {
          const f = Math.pow(1 - d / (arm + 1), 0.8);
          put(ix + d, iy, 0.86 - 0.1 * d, a * f);
          put(ix - d, iy, 0.86 - 0.1 * d, a * f);
          put(ix, iy + d, 0.86 - 0.1 * d, a * f);
          put(ix, iy - d, 0.86 - 0.1 * d, a * f);
        }
        if (tw > 0.55) { put(ix + 1, iy + 1, 0.62, a * 0.5); put(ix - 1, iy + 1, 0.62, a * 0.5); put(ix + 1, iy - 1, 0.62, a * 0.5); put(ix - 1, iy - 1, 0.62, a * 0.5); }
      }
    }

    // ---------- 起爆后向外飞散的菱形碎光（0.41 起） ----------
    const B0 = 0.41, BL = 0.52;
    const t = (u - B0) / BL;
    if (t > 0 && t < 1) {
      const e = 1 - Math.pow(1 - t, 2.2);
      const n = Math.round(p.count);
      const R0 = p.size * 8 * 1.15;
      for (let j = 0; j < n; j++) {
        const h1 = hash(j * 12.9898 + ctx.seed * 3.7 + 1.3);
        const h2 = hash(j * 78.233 + 7.1 + ctx.seed * 1.9);
        const ang = (j / n) * TAU + (h1 - 0.5) * 0.9;
        const dist = R0 * (0.95 + (p.speed / 30) * (0.45 + 0.55 * h2) * 0.45) * e + 3 * e;
        const cx = ox + Math.cos(ang) * dist;
        const cy = oy + Math.sin(ang) * dist * 0.88 - 2.0 * e;
        const al = Math.pow(1 - t, 1.3) * (0.65 + 0.35 * h2);
        if (al <= 0.02) continue;
        const rr = Math.max(0.6, p.size * (0.55 + 0.65 * (1 - t)));
        const cross = h2 > 0.62;
        const x0 = Math.floor(cx - rr - (cross ? 2 : 0)), x1 = Math.ceil(cx + rr + (cross ? 2 : 0));
        const y0 = Math.floor(cy - rr - (cross ? 2 : 0)), y1 = Math.ceil(cy + rr + (cross ? 2 : 0));
        const v = 0.72 + 0.24 * h2;
        for (let py = y0; py <= y1; py++) {
          if (py < 0 || py >= ctx.h) continue;
          for (let px = x0; px <= x1; px++) {
            if (px < 0 || px >= ctx.w) continue;
            const dx = px + 0.5 - cx, dy = py + 0.5 - cy;
            const d = Math.abs(dx) + Math.abs(dy);
            if (d <= rr) {
              buf.plot(px, py, d < rr * 0.45 ? Math.min(1, v + 0.2) : v, al);
            } else if (cross && (Math.abs(dx) < 0.6 && Math.abs(dy) <= rr + 1.6 || Math.abs(dy) < 0.6 && Math.abs(dx) <= rr + 1.6)) {
              buf.plot(px, py, v - 0.16, al * 0.55);
            }
          }
        }
      }
      // 起爆瞬间中心一闪
      if (t < 0.22) {
        const a = (1 - t / 0.22) * 0.8;
        buf.glow(ox, oy, R0 * (1.1 + 0.9 * e), a * 0.55, 0.72);
      }
    }
    return 1;
  },
};

export default { ino_heart, ino_heart_sparks };
