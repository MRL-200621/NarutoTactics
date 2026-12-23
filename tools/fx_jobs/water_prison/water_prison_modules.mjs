// Job-local Forge module: water prison orb (水牢水球) — a seamless looping sphere of water
// that surrounds a trapped unit. The interior stays mostly transparent so the unit shows through.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const quant = (v) => Math.round(clamp(v, 0, 1) * 7) / 7;

export const water_prison_orb = {
  id: "water_prison_orb", name: "水牢水球", name_en: "Water Prison Orb", layerDefaults: {},
  params: [
    { id: "radius", kind: "num", label: "水球半径", label_en: "Radius", default: 64, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 40, max: 90, step: 0.01 },
    { id: "swirl", kind: "int", label: "内旋水纹", label_en: "Inner Swirls", default: 3, group: "", tip: "", advanced: false, unit: "", scale: false, min: 2, max: 5, step: 1 },
    { id: "bubbles", kind: "int", label: "气泡数", label_en: "Bubbles", default: 10, group: "", tip: "", advanced: false, unit: "", scale: false, min: 3, max: 18, step: 1 },
    { id: "drops", kind: "int", label: "外围水珠", label_en: "Drops", default: 8, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 14, step: 1 },
    { id: "glow", kind: "num", label: "柔光", label_en: "Glow", default: 0.26, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 0.7, step: 0.01 },
  ],
  prepare(p, ctx, rng) {
    const bubbles = [];
    const nb = Math.max(3, Math.round(p.bubbles));
    for (let i = 0; i < nb; i++) {
      bubbles.push({
        ang: rng.randf() * TAU, r0: 0.18 + rng.randf() * 0.52, orbit: (rng.randf() < 0.5 ? -1 : 1),
        bob: 0.03 + rng.randf() * 0.05, ph: rng.randf() * TAU, size: 1.3 + rng.randf() * 1.5,
      });
    }
    const drops = [];
    const nd = Math.max(0, Math.round(p.drops));
    for (let i = 0; i < nd; i++) {
      drops.push({
        ang0: (i / Math.max(1, nd)) * TAU + (rng.randf() - 0.5) * 0.3,
        dir: i % 2 ? 1 : -1, rad: 1.10 + rng.randf() * 0.06,
        ph: rng.randf() * TAU, size: 1.4 + rng.randf() * 1.2,
      });
    }
    return { bubbles, drops };
  },
  render(buf, p, st, u, ctx) {
    const cx = ctx.ox, cy = ctx.oy;
    const R = p.radius;
    const T = u * TAU;           // seamless loop phase
    const W = ctx.w, H = ctx.h;
    const fi = Math.floor(u * ctx.frames);

    // soft ambient glow near the rim only
    if (p.glow > 0.01) buf.glow(cx, cy, R * 1.34, p.glow, 0.56);

    // ---------- 1) outer water shell (ring) ----------
    const ext = Math.ceil(R * 1.12);
    const x0 = Math.max(0, Math.floor(cx - ext)), x1 = Math.min(W - 1, Math.ceil(cx + ext));
    const y0 = Math.max(0, Math.floor(cy - ext)), y1 = Math.min(H - 1, Math.ceil(cy + ext));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = px + 0.5 - cx, dy = py + 0.5 - cy;
        const d = Math.hypot(dx, dy);
        if (d > R * 1.09 || d < R * 0.76) continue;
        const th = Math.atan2(dy, dx);
        const wobIn = 0.035 * Math.sin(3 * th + T) + 0.022 * Math.sin(5 * th - 2 * T + 0.7);
        const wobOut = 0.028 * Math.sin(2 * th - T) + 0.016 * Math.sin(4 * th + T + 1.3);
        const rIn = R * (0.84 + wobIn);
        const rOut = R * (1.0 + wobOut);
        if (d < rIn || d > rOut) continue;
        const nx = dx / R, ny = dy / R;
        // light from top-left
        const lit = clamp(0.5 - 0.42 * (nx * 0.55 + ny * 0.85) + 0.2 * (-nx * 0.35 - ny * 0.6), 0, 1);
        // flowing water bands along the shell
        const band = Math.sin(th * 5 - 2 * T + Math.sin(th * 3 + T) * 1.1);
        const band2 = Math.sin(th * 9 + 3 * T - (d - rIn) * 0.22);
        const grain = (hash(px * 1.31 + py * 2.17 + fi * 7.7) - 0.5) * 0.12;
        let v = 0.26 + lit * 0.44 + band * 0.15 + band2 * 0.08 + grain;
        // rim definition
        const edgeOut = (d - (rOut - 1.6)) / 1.6;
        const edgeIn = ((rIn + 1.4) - d) / 1.4;
        if (edgeOut > 0) {
          // outer rim: bright on lit side, deep blue on shadow side
          v = lit > 0.5 ? 0.86 + 0.1 * (lit - 0.5) : 0.12 + 0.1 * lit;
        } else if (edgeIn > 0) {
          // inner rim: thin cyan lit edge on upper-left, dusky blue lower-right
          v = (nx * 0.55 + ny * 0.85) < -0.1 ? 0.82 : 0.22;
        }
        buf.plot(px, py, quant(v), 1);
      }
    }

    // ---------- 2) specular highlights on the shell (upper-left) ----------
    const hl = (a0, a1, rr, width, val, alpha) => {
      const steps = Math.max(8, Math.ceil((a1 - a0) * rr / 1.2));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, a = a0 + (a1 - a0) * t;
        const fade = 0.5 + 0.5 * Math.sin(t * Math.PI);
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        buf.disc(px, py, width * (0.55 + 0.45 * fade), val, val * 0.9, alpha);
      }
    };
    hl(Math.PI * 1.08, Math.PI * 1.40, R * 0.93, 2.6, 0.98, 1);
    hl(Math.PI * 1.46, Math.PI * 1.56, R * 0.95, 1.6, 0.95, 0.95);
    // bottom-right cool reflection
    hl(Math.PI * 0.12, Math.PI * 0.34, R * 0.955, 1.5, 0.5, 0.85);

    // ---------- 3) inner rotating currents (stay inside the sphere, leave center see-through) ----------
    const arc = (rr, a0, a1, width, val, alpha) => {
      const steps = Math.max(6, Math.ceil(Math.abs(a1 - a0) * rr / 1.3));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, a = a0 + (a1 - a0) * t;
        const fade = Math.sin(t * Math.PI);
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.94;
        buf.disc(px, py, width * (0.4 + 0.6 * fade), val * (0.55 + 0.45 * fade), val * 0.45, alpha * (0.35 + 0.65 * fade));
      }
    };
    const ns = Math.max(2, Math.round(p.swirl));
    for (let k = 0; k < ns; k++) {
      const dir = k % 2 ? 1 : -1;
      const a0 = T * dir + k * (TAU / ns) + 0.35;
      const span = 1.15 + 0.35 * Math.sin(T + k * 1.7);
      const rr = R * (0.66 - 0.11 * k);
      arc(rr, a0, a0 + span, 2.0, k === 0 ? 0.88 : 0.72, k === 0 ? 0.78 : 0.62);
      arc(rr, a0 + Math.PI * 0.92, a0 + Math.PI * 0.92 + span * 0.6, 1.4, 0.58, 0.5);
    }

    // ---------- 4) rising bubbles inside the sphere ----------
    for (let bi = 0; bi < st.bubbles.length; bi++) {
      const b = st.bubbles[bi];
      const ang = b.ang + T * b.orbit;
      const rr = R * (b.r0 + b.bob * Math.sin(T + b.ph));
      const bx = cx + Math.cos(ang) * rr, by = cy + Math.sin(ang) * rr * 0.92 - R * 0.03 * Math.sin(T + b.ph);
      buf.disc(bx, by, b.size, 0.94, 0.66, 0.9);
      buf.plot(Math.round(bx - b.size * 0.4), Math.round(by - b.size * 0.4), 1, 1);
    }

    // ---------- 5) foamy crests along the bottom of the shell ----------
    const foamSpan = Math.PI * 0.62;
    for (let i = 0; i < 46; i++) {
      const t = i / 45, a = Math.PI * 0.5 - foamSpan / 2 + foamSpan * t;
      const crest = Math.sin(a * 14 + T * 2.0) * 0.5 + Math.sin(a * 23 - T * 1.0) * 0.5;
      if (crest < -0.05) continue;
      const rr = R * (1.015 + 0.018 * Math.sin(2 * a - T)) + crest * 2.6;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      buf.disc(px, py, 1.1 + crest * 1.0, 0.92, 0.78, 0.95);
    }

    // ---------- 6) orbiting droplets outside the shell ----------
    for (const dr of st.drops) {
      const ang = dr.ang0 + T * dr.dir;
      const rr = R * (dr.rad + 0.035 * Math.sin(T * 2 + dr.ph));
      const px = cx + Math.cos(ang) * rr, py = cy + Math.sin(ang) * rr;
      const tw = 0.7 + 0.3 * Math.sin(T * 2 + dr.ph);
      buf.diamond(px, py, dr.size * tw, 0.96, 0.74, 0.92);
      const a2 = ang - dr.dir * 0.16;
      buf.plot(Math.round(cx + Math.cos(a2) * rr), Math.round(cy + Math.sin(a2) * rr), 0.72, 1);
    }
    return 1;
  },
};
export default { water_prison_orb };
