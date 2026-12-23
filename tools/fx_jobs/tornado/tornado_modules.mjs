// Tornado funnel: looping rotating helical wind ribbons + inner swirl + ground dust
export const tornado = {
  id: "tornado", name: "龙卷风", name_en: "Tornado", layerDefaults: {},
  params: [
    { id: "height", kind: "num", label: "高度", label_en: "Height", default: 132, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 40, max: 220, step: 0.01 },
    { id: "top_radius", kind: "num", label: "顶部半径", label_en: "Top Radius", default: 34, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 8, max: 90, step: 0.01 },
    { id: "base_radius", kind: "num", label: "底部半径", label_en: "Base Radius", default: 6, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 2, max: 30, step: 0.01 },
    { id: "strands", kind: "int", label: "螺旋股数", label_en: "Strands", default: 5, group: "", tip: "", advanced: false, unit: "", scale: false, min: 2, max: 10, step: 1 },
    { id: "turns", kind: "num", label: "螺旋圈数", label_en: "Turns", default: 1.5, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.4, max: 4, step: 0.01 },
    { id: "spin", kind: "num", label: "每循环旋转", label_en: "Spin per loop", default: 1, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 4, step: 0.01 },
    { id: "thickness", kind: "num", label: "线条粗细", label_en: "Thickness", default: 2.1, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0.8, max: 8, step: 0.01 },
    { id: "wobble", kind: "num", label: "摆动", label_en: "Wobble", default: 4, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0, max: 20, step: 0.01 },
    { id: "dust", kind: "num", label: "底部尘土", label_en: "Dust", default: 1, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 2, step: 0.01 },
  ],
  prepare(p, ctx, rng) { return { seed: ctx.seed || 1 }; },
  render(buf, p, st, u, ctx) {
    const H = p.height, topR = p.top_radius, baseR = p.base_radius;
    const ox = ctx.ox, oy = ctx.oy;
    const phase = u * Math.PI * 2 * p.spin;
    // soft inner wind column
    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const y = oy - t * H;
      const rad = (baseR + (topR - baseR) * Math.pow(t, 1.12)) * 0.58;
      const wob = Math.sin(t * 5.4 + phase * 0.6) * p.wobble * (0.15 + t);
      buf.disc(ox + wob, y, rad, 0.38 + 0.16 * t, 0.28, 0.5);
    }
    // helical ribbons (front bright / back dim)
    const steps = Math.ceil(H / 1.6);
    for (let s = 0; s < p.strands; s++) {
      const off = s * Math.PI * 2 / p.strands + 0.4;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = oy - t * H;
        const rad = baseR + (topR - baseR) * Math.pow(t, 1.12) + Math.sin(t * 9.0 + s * 2.1 + phase) * 1.8 * t;
        const wob = Math.sin(t * 5.4 + phase * 0.6) * p.wobble * (0.15 + t);
        const ang = off + t * Math.PI * 2 * p.turns + phase + Math.sin(t * 6.0 + s * 1.7) * 0.3;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const front = Math.max(0, Math.min(1, sa * 0.9 + 0.15));
        // back side breaks into dashed wisps so the funnel reads as wind, not a solid cage
        if (front < 0.2 && ((i + s * 5) % 4 !== 0)) continue;
        const grain = Math.sin(i * 1.9 + s * 3.7 + phase * 2.3) * 0.5 + 0.5;
        const val = 0.50 + 0.38 * front + 0.14 * grain;
        const x = ox + wob + ca * rad;
        const rr = p.thickness * (0.56 + 0.62 * front) * (0.85 + 0.25 * Math.sin(i * 0.8 + s * 2.2 + phase));
        const al = 0.42 + 0.58 * front;
        buf.disc(x, y, Math.max(0.8, rr), Math.min(1, val), Math.min(1, val) * 0.78, al);
        // stray wind ticks on the front side
        if (front > 0.55 && (i + s * 3) % 6 === 0) {
          buf.capsule(x, y, x + Math.sign(ca || 1) * (4 + 6 * front), y - 1, 1.2, 0.6, 0.94, 0.72, 0.82);
        }
      }
    }
    // top rim swirl
    for (let k = 0; k < 10; k++) {
      const a = phase * 1.6 + k * 0.63;
      const rr = topR * (0.82 + 0.22 * Math.sin(k * 1.3 + phase));
      const x = ox + Math.cos(a) * rr;
      const y = oy - H + Math.sin(a) * 3 + Math.sin(k * 2.1) * 2;
      buf.disc(x, y, 1.6 + (k % 2) * 0.7, 0.92, 0.72, 0.82);
    }
    // ground dust ring
    if (p.dust > 0) {
      for (let k = 0; k < 16; k++) {
        const a = phase * 2 + k * 0.79;
        const r = 11 + (k % 4) * 3;
        const x = ox + Math.cos(a) * r * 1.9;
        const y = oy - 1 - Math.abs(Math.sin(a * 1.7)) * 3 - (k % 3) * 0.6;
        buf.puff(x, y, 2.0 + (k % 3) * 0.7, 0.52, 0.55 * Math.min(1.4, p.dust), 0.45);
      }
      buf.glow(ox, oy - 4, topR * 1.25, 0.26 * p.dust, 0.55, 0.5);
    }
    buf.glow(ox, oy - H * 0.48, topR * 1.25, 0.24, 0.58, 1.15);
    return 1;
  },
};
export default { tornado };
