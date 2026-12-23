// Wind field (looping ground sigil) + wind burst (tornado dissipation explosion)
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const wind_field = {
  id: "wind_field", name: "风系力场", name_en: "Wind Field", layerDefaults: {},
  params: [
    { id: "radius", kind: "num", label: "半径", label_en: "Radius", default: 26, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 10, max: 40, step: 0.01 },
    { id: "spin", kind: "num", label: "每循环旋转", label_en: "Spin", default: 1, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 3, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const cx = ctx.ox, cy = ctx.oy;
    const rx = p.radius, ry = p.radius * 0.5;
    const phase = u * Math.PI * 2 * p.spin;
    const ell = (a, rf) => [cx + Math.cos(a) * rx * rf, cy + Math.sin(a) * ry * rf];
    // two clean rotating wind rings built from arc capsules (with gaps)
    for (let ring = 0; ring < 2; ring++) {
      const rf = ring === 0 ? 1.0 : 0.62;
      const dir = ring === 0 ? 1 : -1;
      const rot = phase * dir * (ring === 0 ? 1 : 1.4) + ring * 0.7;
      for (let arc = 0; arc < 3; arc++) {
        const a0 = rot + arc * Math.PI * 2 / 3;
        const span = ring === 0 ? 1.35 : 0.95;
        let px = 0, py = 0;
        const steps = 10;
        for (let j = 0; j <= steps; j++) {
          const a = a0 + (j / steps) * span;
          const [x, y] = ell(a, rf);
          if (j > 0) {
            const fade = Math.sin((j / steps) * Math.PI) * 0.45 + 0.55;
            buf.capsule(px, py, x, y, ring === 0 ? 1.55 : 1.15, ring === 0 ? 1.35 : 1.0,
              (ring === 0 ? 0.88 : 0.72) * fade, (ring === 0 ? 0.74 : 0.60) * fade, 0.86);
          }
          px = x; py = y;
        }
      }
    }
    // three curved spiral wind arms spiralling inward
    for (let k = 0; k < 3; k++) {
      const baseA = k * Math.PI * 2 / 3 + phase;
      let px = 0, py = 0;
      for (let j = 0; j <= 9; j++) {
        const t = j / 9;
        const a = baseA + t * 1.15;
        const rf = 0.94 - t * 0.70;
        const [x, y] = ell(a, rf);
        if (j > 0) {
          const val = 0.55 + t * 0.35;
          buf.capsule(px, py, x, y, 1.5, 1.05, Math.min(1, val + 0.16), val, 0.82);
        }
        px = x; py = y;
      }
    }
    // center eye + subtle glow
    buf.disc(cx, cy, 2.4, 0.95, 0.75, 0.9);
    buf.disc(cx, cy, 1.3, 1.0, 0.9, 0.95);
    // little wind ticks lifting off the rim
    for (let k = 0; k < 4; k++) {
      const a = phase * 2 + k * Math.PI / 2 + 0.4;
      const [x, y] = ell(a, 1.04);
      buf.capsule(x, y - 1, x + Math.cos(a) * 5, y - 3, 1.0, 0.5, 0.86, 0.6, 0.62);
    }
    buf.glow(cx, cy, rx * 1.05, 0.24, 0.62, 0.52);
    return 0.92;
  },
};

export const wind_burst = {
  id: "wind_burst", name: "风爆", name_en: "Wind Burst", layerDefaults: {},
  params: [
    { id: "radius", kind: "num", label: "爆开半径", label_en: "Radius", default: 66, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 20, max: 140, step: 0.01 },
    { id: "rays", kind: "int", label: "风刃数", label_en: "Rays", default: 16, group: "", tip: "", advanced: false, unit: "", scale: false, min: 4, max: 36, step: 1 },
  ],
  prepare(p, ctx) { return { seed: ctx.seed || 1 }; },
  render(buf, p, st, u, ctx) {
    const cx = ctx.ox, cy = ctx.oy;
    const ease = 1 - Math.pow(1 - u, 2.2);
    const fade = u < 0.14 ? u / 0.14 : Math.pow(1 - u, 0.72);
    const R = p.radius * (0.16 + 0.84 * ease);
    // expanding ground wind rings (2 layers)
    for (let ring = 0; ring < 2; ring++) {
      if (ring === 1 && u < 0.12) continue;
      const rr = R * (1 - ring * 0.34) * (1 + 0.05 * Math.sin(u * 28 + ring * 2));
      const segs = 56;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr * 0.62;
        const val = 0.96 - ring * 0.18;
        buf.disc(x, y, (3.4 - ring * 1.0) * (1 - u * 0.55) + 0.7, val, val * 0.72, fade * 0.95);
      }
    }
    // radial wind streaks flying outward
    for (let k = 0; k < p.rays; k++) {
      const h1 = hash(k * 1.37 + st.seed * 3.1);
      const h2 = hash(k * 2.71 + 17.3 + st.seed);
      const a = (k / p.rays) * Math.PI * 2 + h1 * 0.28 + 0.05;
      const sp = 0.6 + 0.4 * h2;
      const r0 = R * 0.3 * sp;
      const r1 = Math.min(p.radius * 1.16, R * (0.82 + 0.34 * h2));
      if (r1 <= r0 + 2) continue;
      const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.62;
      const x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 * 0.62;
      buf.capsule(x0, y0, x1, y1, 2.4 * (1 - u * 0.5), 0.8, 0.94, 0.58, fade * 0.85);
    }
    // swirling arcs around the burst
    for (let k = 0; k < 3; k++) {
      const baseA = k * Math.PI * 2 / 3 + u * 1.8;
      let px = 0, py = 0;
      for (let j = 0; j < 10; j++) {
        const t = j / 9;
        const a = baseA + t * 0.9;
        const rr = R * (0.42 + 0.5 * t);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr * 0.66;
        if (j > 0) buf.capsule(px, py, x, y, 2.6 * (1 - u * 0.4), 1.6 * (1 - u * 0.4), 0.92, 0.66, fade * 0.8);
        px = x; py = y;
      }
    }
    if (u < 0.45) buf.glow(cx, cy, p.radius * 0.8 * (0.5 + ease), 0.7 * (1 - u / 0.45), 0.72, 0.82);
    return 1;
  },
};
export default { wind_field, wind_burst };
