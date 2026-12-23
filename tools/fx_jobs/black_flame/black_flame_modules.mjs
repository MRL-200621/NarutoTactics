// Job-local Forge module: ebon flame (黑炎) — black flames creep up from the ground, then burst apart.
// Two stacked layers use this module: mode "rim" (violet outer flame / burst edge) is drawn first,
// mode "core" (near-black core, slightly inset) is drawn on top, leaving a glowing violet rim around black fire.
// Origin (ctx.ox, ctx.oy) = ground line, bottom-centre. Plain JSON params, no imports.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const TAU = Math.PI * 2;
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

export const ebon_flame = {
  id: "ebon_flame", name: "黑炎", name_en: "Ebon Flame", layerDefaults: {},
  params: [
    { id: "mode", kind: "enum", label: "层", label_en: "Layer Mode", default: "rim", group: "", tip: "", advanced: false, unit: "", scale: false, options: [["rim", "紫焰外缘", "Violet Rim"], ["core", "黑炎内核", "Black Core"]] },
    { id: "spread", kind: "num", label: "蔓延宽度", label_en: "Spread", default: 42, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 14, max: 80, step: 0.01 },
    { id: "height", kind: "num", label: "火焰高度", label_en: "Height", default: 92, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 30, max: 160, step: 0.01 },
    { id: "tongues", kind: "int", label: "火舌数", label_en: "Tongues", default: 8, group: "", tip: "", advanced: false, unit: "", scale: false, min: 3, max: 16, step: 1 },
    { id: "sway", kind: "num", label: "摇曳幅度", label_en: "Sway", default: 8.5, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0, max: 24, step: 0.01 },
    { id: "grow_end", kind: "num", label: "蔓延完成", label_en: "Grow End", default: 0.55, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.25, max: 0.75, step: 0.01 },
    { id: "burst_at", kind: "num", label: "炸裂时刻", label_en: "Burst At", default: 0.68, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.4, max: 0.85, step: 0.01 },
    { id: "burst_radius", kind: "num", label: "炸裂半径", label_en: "Burst Radius", default: 64, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 24, max: 120, step: 0.01 },
    { id: "burst_rays", kind: "int", label: "炸裂炎刺", label_en: "Burst Rays", default: 11, group: "", tip: "", advanced: false, unit: "", scale: false, min: 6, max: 24, step: 1 },
  ],
  prepare(p, ctx, rng) {
    const n = Math.max(3, Math.round(p.tongues));
    const tongues = [];
    for (let i = 0; i < n; i++) {
      const f = (i / (n - 1)) * 2 - 1;
      const r1 = rng.randf(), r2 = rng.randf(), r3 = rng.randf(), r4 = rng.randf();
      const r5 = rng.randf(), r6 = rng.randf(), r7 = rng.randf(), r8 = rng.randf();
      // irregular spacing, wide variety of sizes; outer tongues are shorter and start later
      const baseX = (f + (r1 - 0.5) * 0.24) * p.spread * 0.8;
      const centerBoost = 1 - Math.abs(f) * 0.3;
      const maxH = p.height * (0.4 + 0.62 * centerBoost) * (0.5 + 0.8 * r2);
      const halfW = p.spread * (0.13 + 0.16 * r3) * (1 - Math.abs(f) * 0.1);
      const start = Math.abs(f) * 0.15 + r4 * 0.06;
      tongues.push({
        baseX, maxH, halfW, start,
        ph1: r5 * TAU, ph2: r6 * TAU, ph3: r7 * TAU, ph4: r8 * TAU,
        lean: (rng.randf() - 0.5) * 28 * (0.45 + Math.abs(f) * 0.7),
        freqW: 4.4 + rng.randf() * 3.8,
        speedW: 20 + rng.randf() * 18,
        wAmp: 0.2 + rng.randf() * 0.22,
        sway: 0.62 + rng.randf() * 0.85,
        phH: rng.randf() * TAU,
        spH: 20 + rng.randf() * 16,
      });
    }
    tongues.sort((a, b) => b.maxH - a.maxH);
    // detached rising flame wisps (small flickering droplets that break off the fire)
    const wisps = [];
    for (let i = 0; i < 10; i++) {
      wisps.push({
        off: rng.randf(), dx: (rng.randf() - 0.5) * p.spread * 2.0,
        sp: 1.0 + rng.randf() * 1.1, ph: rng.randf() * TAU,
        size: 0.45 + rng.randf() * 0.8, delay: rng.randf() * 0.3,
      });
    }
    return { tongues, wisps };
  },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, sc = ctx.scale;
    const rim = p.mode === "rim";
    const fi = Math.floor(u * ctx.frames);
    const holdF = Math.floor(fi / 2);
    const ge = p.grow_end, ba = p.burst_at;

    // tiny teardrop lobe used for rising wisps; same silhouette in rim & core layers
    const drawLobe = (cx, cy, hh, ang, alpha, seed) => {
      const k = rim ? 1.0 : 0.76;
      const hw = Math.max(0.7, hh * 0.36) * k;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ext = Math.ceil(hh * 1.2 + 3);
      const x0 = Math.max(0, Math.floor(cx - ext)), x1 = Math.min(ctx.w - 1, Math.ceil(cx + ext));
      const y0 = Math.max(0, Math.floor(cy - ext)), y1 = Math.min(ctx.h - 1, Math.ceil(cy + ext));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const dx = px + 0.5 - cx, dy = py + 0.5 - cy;
          // local ly: 0 at bottom .. hh at tip (tip points along rotated "up")
          const lx = dx * ca - dy * sa;
          const ly = dx * sa + dy * ca;
          if (ly < 0 || ly > hh) continue;
          const t = ly / hh;
          const wt = Math.max(0.55, hw * Math.pow(1 - t, 0.5) * (0.62 + 0.46 * Math.sin(Math.min(1, t * 1.4) * Math.PI)));
          const ad = Math.abs(lx);
          if (ad > wt) continue;
          if (rim) {
            const v = clamp(0.62 + 0.3 * t + 0.08 * hash(px * 0.37 + py * 0.6 + seed), 0.02, 1);
            buf.plot(px, py, v, alpha);
          } else {
            let v = 0.03 + 0.09 * Math.pow(ad / wt, 4) + 0.1 * smoothstep(0.7, 1, t);
            buf.plot(px, py, clamp(v, 0.008, 1), alpha);
          }
        }
      }
    };

    /* ---------- phase 1: black flames creep up from the ground ---------- */
    if (u < ba) {
      const tongues = st.tongues;
      for (let i = 0; i < tongues.length; i++) {
        const tg = tongues[i];
        const grow = easeOutCubic(clamp((u - tg.start) / Math.max(0.05, ge - tg.start * 0.82), 0, 1));
        if (grow <= 0.02) continue;
        // lively height: each flame flickers upward/downward out of phase
        const flickH = 1 + 0.19 * Math.sin(u * tg.spH + tg.phH) + 0.1 * Math.sin(u * tg.spH * 2.1 + tg.ph2) + 0.05 * Math.sin(u * 47 + tg.ph4);
        const hi = tg.maxH * grow * Math.max(0.5, flickH) * (rim ? 1.045 : 0.95);
        if (hi < 2) continue;
        const widthK = rim ? 1.0 : 0.82;
        const maxHalf = Math.max(1.2, tg.halfW * widthK * (0.55 + 0.45 * grow));
        const swayAmp = p.sway * tg.sway;
        const ext = maxHalf * 1.5 + swayAmp * 2.6 + Math.abs(tg.lean) + 8;
        const bx0 = Math.max(0, Math.floor(ox + tg.baseX - ext));
        const bx1 = Math.min(ctx.w - 1, Math.ceil(ox + tg.baseX + ext));
        const py0 = Math.max(0, Math.floor(oy - hi));
        const py1 = Math.min(ctx.h - 1, Math.ceil(oy));
        for (let py = py0; py <= py1; py++) {
          const t = (oy - py) / hi;
          if (t < 0 || t > 1) continue;
          // licking, curling centreline: lean + travelling S-waves that speed up toward the tip
          const wave = Math.sin(t * 2.2 + tg.ph1 + u * 20) * Math.pow(t, 1.15)
                     + Math.sin(t * 4.8 + tg.ph2 - u * 29) * 0.52 * Math.pow(t, 0.85)
                     + Math.sin(t * 8.8 + tg.ph3 + u * 15) * 0.24 * t
                     + Math.sin(t * 14.2 + tg.ph4 - u * 26) * 0.13 * Math.pow(t, 1.5);
          const jitter = (hash(py * 0.73 + holdF * 1.37 + i * 3.7) - 0.5) * 1.9 * t;
          const sway = tg.lean * Math.pow(t, 1.45) + swayAmp * wave + jitter;
          // teardrop body with upward-travelling bulges (swell & pinch)
          const baseShape = Math.pow(1 - t, 0.46) * (0.62 + 0.46 * Math.sin(Math.min(1, t * 1.45) * Math.PI));
          const bulge = 1 + tg.wAmp * Math.sin(t * tg.freqW - u * tg.speedW + tg.ph3) * (0.3 + 0.7 * t)
                      + tg.wAmp * 0.45 * Math.sin(t * tg.freqW * 1.9 + u * tg.speedW * 1.3 + tg.ph1) * t;
          const wt = Math.max(0.6, maxHalf * baseShape * bulge);
          const cxp = ox + tg.baseX + sway;
          const lx = Math.max(bx0, Math.floor(cxp - wt)), rx = Math.min(bx1, Math.ceil(cxp + wt));
          for (let px = lx; px <= rx; px++) {
            const ad = Math.abs(px - cxp);
            if (ad > wt) continue;
            if (rim) {
              const tip = smoothstep(0.45, 1, t);
              const fl = hash(px * 0.37 + py * 0.61 + holdF * 0.83 + i * 2.3);
              let v = 0.58 + 0.3 * tip + 0.1 * fl;
              if (ad > wt - 1) v += 0.08;
              buf.plot(px, py, clamp(v, 0.02, 1), 1);
            } else {
              const ratio = ad / wt;
              const tip = smoothstep(0.65, 1, t);
              let v = 0.03 + 0.085 * Math.pow(ratio, 4) + 0.12 * tip;
              v += (hash(px * 0.41 + py * 0.53 + holdF * 0.61 + i * 1.7) - 0.5) * 0.04;
              buf.plot(px, py, clamp(v, 0.008, 1), 1);
            }
          }
        }
      }

      // detached wisps and sparks breaking off the flame tips and flying upward
      if (u > 0.22) {
        for (let i = 0; i < st.wisps.length; i++) {
          const w = st.wisps[i];
          const wk = frac(u * 1.35 * w.sp + w.off);
          if (wk < 0.02 || wk > 0.94) continue;
          const appear = smoothstep(0.02, 0.12, wk) * (1 - smoothstep(0.58, 0.94, wk));
          if (appear <= 0.03) continue;
          const wy = oy - p.height * (0.48 + 0.72 * wk) + 4;
          const wxc = ox + w.dx * 0.9 + Math.sin(wk * 9 + w.ph + u * 13) * 8 * sc + (1 - wk) * (w.dx * 0.3);
          const hh = (5.5 + 9.5 * w.size) * sc * (0.5 + 0.6 * Math.sin(Math.min(1, wk * 1.25) * Math.PI));
          const ang = Math.sin(wk * 7 + w.ph + u * 6) * 0.7;
          drawLobe(wxc, wy, hh, ang, clamp(appear * 1.2, 0, 1), i * 3.1 + holdF * 0.7);
        }
      }
      return 1;
    }

    /* ---------- phase 2: the black flame bursts apart ---------- */
    const q = clamp((u - ba) / (1 - ba), 0, 1);
    const cx = ox, cy = oy - p.height * 0.42;
    const R = p.burst_radius * (0.28 + 0.72 * (1 - Math.pow(1 - q, 2.2)));
    const fade = 1 - smoothstep(0.45, 1, q);
    if (fade <= 0.01) return 1;

    // central blast core
    if (rim) buf.disc(cx, cy, R * 0.36, 0.95, 0.72, fade);
    else buf.disc(cx, cy, R * 0.29, 0.05, 0.03, fade);

    const rays = Math.max(1, Math.round(p.burst_rays));
    const spike = (i, ang, lenK, thickK, v0, v1, alpha) => {
      const outer = rim ? 1.0 : 0.84;
      const r0 = R * 0.16;
      const r1 = r0 + R * lenK * outer;
      const bend = (hash(i * 2.17 + ctx.seed * 0.9) - 0.5) * 1.1 * (rim ? 1 : 0.95);
      const cs = Math.cos(ang), sy = Math.sin(ang), sn = sy * (sy > 0 ? 0.64 : 0.94);
      const p0 = [cx + cs * r0, cy + sn * r0];
      const pm = [cx + cs * (r0 + (r1 - r0) * 0.55) + Math.cos(ang + 1.57) * (r1 - r0) * 0.18 * bend,
                  cy + sn * (r0 + (r1 - r0) * 0.55) + Math.sin(ang + 1.57) * (r1 - r0) * 0.16 * bend];
      const p2 = [cx + cs * r1 + Math.cos(ang + 1.57) * (r1 - r0) * 0.3 * bend,
                  cy + sn * r1 + Math.sin(ang + 1.57) * (r1 - r0) * 0.26 * bend];
      const th = (3.0 + 2.4 * hash(i * 2.9 + ctx.seed)) * thickK * (1 - 0.3 * q);
      const tt = th * (rim ? 1.12 : 0.82);
      if (rim) {
        buf.capsule(p0[0], p0[1], pm[0], pm[1], tt, tt * 0.68, v0, v1 * 0.92, alpha);
        buf.capsule(pm[0], pm[1], p2[0], p2[1], tt * 0.64, 0.55, v1 * 0.95, v1 * 0.8, alpha);
      } else {
        buf.capsule(p0[0], p0[1], pm[0], pm[1], tt, tt * 0.66, v0, v1 * 0.9, alpha);
        buf.capsule(pm[0], pm[1], p2[0], p2[1], tt * 0.6, 0.5, v1 * 0.9, v1 * 0.8, alpha);
      }
    };
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * TAU + (hash(i * 3.3 + ctx.seed) - 0.5) * 0.38;
      const hold = hash(i * 1.7 + holdF * 0.31 + ctx.seed * 0.7);
      const lenK = 0.62 + 0.6 * hold;
      if (rim) spike(i, ang, lenK, 1.0, 0.9, 0.78, fade);
      else spike(i, ang, lenK, 0.95, 0.04, 0.03, fade);
    }
    for (let i = 0; i < rays; i++) {
      const ang = ((i + 0.5) / rays) * TAU + (hash(i * 5.1 + ctx.seed) - 0.5) * 0.5;
      const lenK = 0.3 + 0.32 * hash(i * 1.3 + holdF * 0.2 + ctx.seed);
      if (rim) spike(i + 31, ang, lenK, 0.72, 0.84, 0.72, fade * 0.92);
      else spike(i + 31, ang, lenK, 0.68, 0.04, 0.03, fade * 0.95);
    }
    return 1;
  },
};

export default { ebon_flame };
