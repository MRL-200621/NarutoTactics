// Job-local Forge module: crescent wind blade (风刃). Written for the jeff-fx-forge-pixel-fx skill demo.
// Plain JSON param descriptors + native Math only (no imports needed).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const TAU = Math.PI * 2;

export const crescent_blade = {
  id: "crescent_blade", name: "风刃", name_en: "Crescent Wind Blade", layerDefaults: {},
  params: [
    { id: "target", kind: "num", label: "飞行距离", label_en: "Target", default: 104, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 30, max: 200, step: 0.01 },
    { id: "radius", kind: "num", label: "风刃半径", label_en: "Radius", default: 30, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 10, max: 70, step: 0.01 },
    { id: "thickness", kind: "num", label: "刃身厚度", label_en: "Thickness", default: 0.42, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.2, max: 0.62, step: 0.01 },
    { id: "spin", kind: "num", label: "旋转圈数", label_en: "Spin Turns", default: 1.1, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.2, max: 3, step: 0.01 },
    { id: "charge_end", kind: "num", label: "蓄势结束", label_en: "Charge End", default: 0.16, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.05, max: 0.35, step: 0.01 },
    { id: "hit_time", kind: "num", label: "命中时刻", label_en: "Hit Time", default: 0.5, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.3, max: 0.75, step: 0.01 },
    { id: "glow", kind: "num", label: "发光", label_en: "Glow", default: 0.55, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1.2, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy;
    const R = p.radius;
    const ce = p.charge_end, ht = p.hit_time;
    const fi = Math.floor(u * ctx.frames);
    let cx, cy = oy, rot, scale = 1, alpha = 1, flight = -1, ghostK = 0;
    if (u < ce) {
      const c = clamp(u / ce, 0, 1);
      cx = ox;
      rot = -0.9 * (1 - c);
      scale = 0.28 + 0.72 * (1 - Math.pow(1 - c, 2));
      alpha = clamp(c * 1.8, 0, 1);
    } else if (u < ht) {
      const pr = clamp((u - ce) / (ht - ce), 0, 1);
      const e = 1 - Math.pow(1 - pr, 1.9);
      cx = ox + p.target * e;
      rot = pr * TAU * p.spin - 0.2;
      scale = 1 + 0.1 * Math.sin(pr * Math.PI);
      flight = pr;
      ghostK = 1;
    } else {
      const q = clamp((u - ht) / (1 - ht), 0, 1);
      const e = 1 - Math.pow(1 - q, 2);
      cx = ox + p.target * (1 + 0.16 * e);
      rot = (1 + 0.35 * q) * TAU * p.spin - 0.2;
      scale = 1 + 0.35 * e;
      alpha = 1 - smoothstep(0.1, 0.92, q);
      ghostK = 0;
    }
    if (alpha <= 0.01) return 1;

    // Crescent geometry in local space: inside outer circle (radius 1), outside inner circle
    // centred at (-shift, 0) with radius innerR. Thickness at the middle = 1 + shift - innerR.
    const shift = 0.55;
    const innerR = 1 + shift - p.thickness;

    const drawBlade = (bcx, bcy, rr, ang, al, brightMul, outline) => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ext = Math.ceil(rr * 1.12) + 2;
      const x0 = Math.round(bcx - ext), x1 = Math.round(bcx + ext);
      const y0 = Math.round(bcy - ext), y1 = Math.round(bcy + ext);
      for (let py = y0; py <= y1; py++) {
        if (py < 0 || py >= ctx.h) continue;
        for (let px = x0; px <= x1; px++) {
          if (px < 0 || px >= ctx.w) continue;
          const dx = px + 0.5 - bcx, dy = py + 0.5 - bcy;
          const lx = (dx * ca + dy * sa) / rr;
          const ly = (-dx * sa + dy * ca) / rr;
          const d1 = Math.hypot(lx, ly);
          if (d1 > 1) continue;
          const d2 = Math.hypot(lx + shift, ly) / innerR;
          if (d2 < 1) continue;
          const angL = Math.atan2(ly, lx);
          // brightness: bright leading rim, darker inner edge, moving streaks along the arc
          const edgeIn = clamp((d2 - 1) * 3.4, 0, 1);
          let v = 0.48 + 0.40 * Math.pow(d1, 2.2) + 0.17 * edgeIn;
          v += 0.08 * Math.sin(angL * 7 - fi * 1.9 + d1 * 4);
          v += (hash(angL * 11.3 + fi * 0.7 + ly * 3) - 0.5) * 0.08;
          if (outline && d2 - 1 < 0.055) v = 0.1;
          if (d1 > 0.9) v += 0.28;
          v = clamp(v * brightMul, 0.02, 1);
          buf.plot(px, py, v, al);
        }
      }
    };

    if (ghostK > 0 && flight > 0.08) {
      // 2 fading afterimages behind the blade
      for (let g = 2; g >= 1; g--) {
        const back = g * 8.5 * ctx.scale;
        drawBlade(cx - back, cy, R * scale * (1 - g * 0.07), rot - g * 0.22 * p.spin, alpha * (g === 1 ? 0.34 : 0.16), 0.9, false);
      }
    }
    drawBlade(cx, cy, R * scale, rot, alpha, 1, true);
    if (p.glow > 0) buf.glow(cx, cy, R * 1.3 * scale, p.glow * 0.5 * alpha, 0.7);
    return 1;
  },
};

export default { crescent_blade };
