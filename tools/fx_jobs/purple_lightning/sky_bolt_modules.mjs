// Job-local Forge module: purple sky-to-ground lightning strike (紫电落雷).
// Origin (ctx.ox, ctx.oy) = impact point on the ground; the bolt drops from (ox, oy - height).
// Timeline: sky gathers charge -> leader drops & main bolt strikes down -> full bolt flickers with
// residual arcs, impact flash and ground cracks -> fade out. Plain JSON params, no imports.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const PI = Math.PI;

export const sky_bolt = {
  id: "sky_bolt", name: "落雷", name_en: "Sky Bolt", layerDefaults: {},
  params: [
    { id: "height", kind: "num", label: "落雷高度", label_en: "Height", default: 170, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 60, max: 260, step: 0.01 },
    { id: "radius", kind: "num", label: "雷柱粗细", label_en: "Thickness", default: 2.4, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0.8, max: 6, step: 0.01 },
    { id: "jag", kind: "num", label: "电弧抖动", label_en: "Jag", default: 9, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0, max: 24, step: 0.01 },
    { id: "branches", kind: "int", label: "分叉数", label_en: "Branches", default: 6, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 12, step: 1 },
    { id: "charge_end", kind: "num", label: "蓄势结束", label_en: "Charge End", default: 0.12, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.04, max: 0.3, step: 0.01 },
    { id: "hit_time", kind: "num", label: "命中时刻", label_en: "Hit Time", default: 0.34, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.2, max: 0.7, step: 0.01 },
    { id: "shock", kind: "num", label: "残留电弧", label_en: "Residual Arcs", default: 0.85, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1, step: 0.01 },
    { id: "cracks", kind: "num", label: "地裂纹", label_en: "Ground Cracks", default: 0.8, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1, step: 0.01 },
    { id: "glow", kind: "num", label: "发光", label_en: "Glow", default: 0.8, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1.2, step: 0.01 },
  ],
  prepare(p, ctx, rng) {
    const br = [];
    for (let i = 0; i < 12; i++) br.push({ t: 0.08 + rng.randf() * 0.84, side: rng.randf() < 0.5 ? -1 : 1, ang: 0.3 + rng.randf() * 0.75, len: 0.55 + rng.randf() * 0.95 });
    return { br };
  },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, sc = ctx.scale;
    const topX = ox, topY = oy - p.height;
    const gx = ox, gy = oy;
    const ce = p.charge_end, ht = p.hit_time;
    const fi = Math.floor(u * ctx.frames);
    const R = p.radius;
    const holdF = Math.floor(fi / 2); // bolt silhouette holds ~2 frames so it reads as lightning, not noise

    // jagged lightning bolt from (x0,y0) to (x1,y1): soft outer pass + bright core
    const bolt = (x0, y0, x1, y1, jag, segs, coreR, bright, alpha, seed, seedVal, outerMul) => {
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len, py = dx / len;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const env = Math.sin(PI * t);
        const off = (hash(seed + i * 3.17 + seedVal * 0.73) - 0.5) * 2 * jag * env * (i === 0 || i === segs ? 0.2 : 1);
        pts.push([x0 + dx * t + px * off, y0 + dy * t + py * off]);
      }
      if (outerMul > 0) {
        for (let i = 0; i < segs; i++) {
          buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], coreR * outerMul, coreR * outerMul * 0.8, bright * 0.48, bright * 0.56, alpha * 0.9);
        }
      }
      for (let i = 0; i < segs; i++) {
        buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], coreR, coreR * 0.72, bright, bright * 0.95, alpha);
      }
      return pts;
    };

    const drawBranch = (ax, ay, bx, by, b, seedF, rr, alpha) => {
      const jag = 5 * sc * (0.5 + 0.5 * hash(b + seedF * 0.9));
      bolt(ax, ay, bx, by, jag, 4, rr * 0.42, 0.96, alpha, b * 4.3 + ctx.seed + 0.7, seedF * 1.3 + b, 1.9);
    };

    const drawCracks = (alpha, reachFrac) => {
      if (alpha <= 0.02) return;
      const reach = Math.round(60 * sc * reachFrac);
      for (let sx = -reach; sx <= reach; sx++) {
        const ax = Math.abs(sx);
        if (ax < 4) continue;
        if (ax / reach > 0.35 + 0.65 * hash(Math.floor(ax / 9) * 1.7 + 2.2)) continue;
        const jag = Math.round(Math.sin(sx * 0.55) * 2.0 + (hash(sx * 1.9 + 7.1) - 0.5) * 3.0);
        for (let t = 0; t < 2; t++) {
          const px = Math.round(gx + sx), py = Math.round(gy + 1 + jag + t);
          if (px < 0 || px >= ctx.w || py < 0 || py >= ctx.h) continue;
          const edge = hash(sx * 3.3 + t * 5.1 + 1.7) > 0.45;
          buf.plot(px, py, edge ? 0.95 : 0.12, alpha * (edge ? 0.9 : 1));
        }
      }
    };

    /* ---------- phase 1: sky charge ---------- */
    if (u < ce) {
      const c = clamp(u / ce, 0, 1);
      const inten = 0.32 + 0.68 * c;
      if (p.glow > 0) buf.glow(topX, topY + 6, (18 + 14 * c) * sc, p.glow * 0.5 * inten, 0.66);
      buf.disc(topX, topY + 5, (R * 1.6 + 2.5 * c) * sc, 1, 0.55, inten);
      for (let a = 0; a < 5; a++) {
        const ang = 0.25 + hash(a * 3.3 + fi * 0.7 + ctx.seed) * (PI * 0.75);
        const l0 = (5 + 6 * c) * sc, l1 = (13 + 18 * c * (0.5 + 0.5 * hash(a + fi * 1.7))) * sc;
        bolt(topX + Math.cos(ang) * l0, topY + 6 + Math.sin(ang) * l0,
             topX + Math.cos(ang) * l1, topY + 6 + Math.sin(ang) * l1,
             3 * sc, 3, R * 0.36, 1, inten * 0.9, a * 5.1 + ctx.seed, fi, 1.7);
      }
      // faint leader feeling its way down
      const leadLen = p.height * 0.24 * c;
      bolt(topX, topY + 6, topX + (hash(fi * 1.3) - 0.5) * 10 * sc, topY + 6 + leadLen,
           p.jag * 0.55, 4, R * 0.5, 0.92, 0.8 * inten, 11.3 + ctx.seed, holdF, 1.8);
      return c < 0.15 ? c / 0.15 : 1;
    }

    /* ---------- phase 2: the bolt drops from the sky ---------- */
    if (u < ht) {
      const pr = clamp((u - ce) / (ht - ce), 0, 1);
      const e = Math.pow(pr, 0.78);
      const tipY = (topY + 8) + (gy - (topY + 8)) * e;
      const tipX = topX + (gx - topX) * e + (hash(fi * 0.9 + ctx.seed) - 0.5) * 4 * sc * (1 - e);
      const pts = bolt(topX, topY + 4, tipX, tipY, p.jag, 11, R, 1, 1, ctx.seed + 1.3, holdF + fi * 0.37, 2.5);
      const nbr = Math.min(Math.round(p.branches), st.br.length);
      for (let b = 0; b < nbr; b++) {
        const br = st.br[b];
        const bt = Math.min(0.94, 0.12 + br.t * 0.78);
        if (bt > e * 0.94) continue;
        const idx = Math.max(1, Math.min(pts.length - 2, Math.round(bt * (pts.length - 1))));
        const ax = pts[idx][0], ay = pts[idx][1];
        const ang = PI * 0.5 + br.side * (0.35 + br.ang * 0.65);
        const L = (16 + 26 * br.len * e) * sc * (0.75 + 0.5 * hash(b * 1.9 + fi * 0.9));
        drawBranch(ax, ay, ax + Math.cos(ang) * L, ay + Math.sin(ang) * L, b, holdF + b, R, 0.9);
      }
      buf.diamond(tipX, tipY, R * 2.8 * sc, 1, 0.82, 1);
      if (p.glow > 0) {
        buf.glow(tipX, tipY, 22 * sc, p.glow * 0.65, 0.68);
        buf.glow(topX, topY + 8, 34 * sc, p.glow * 0.42, 0.66);
        if (pr > 0.72) {
          const k = (pr - 0.72) / 0.28;
          buf.glow(gx, gy - 2, 30 * sc * k, p.glow * 0.55 * k, 0.68);
        }
      }
      return 1;
    }

    /* ---------- phase 3: impact, flicker, residual arcs, fade ---------- */
    const q = clamp((u - ht) / (1 - ht), 0, 1);
    const flick = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(fi * 2.2 + 1.1), 2);
    const fade = 1 - smoothstep(0.28, 1, q);
    const alpha = clamp(flick * 1.15, 0, 1) * fade;
    if (q < 0.5 && p.cracks > 0) {
      drawCracks(p.cracks * (1 - q / 0.5) * (0.62 + 0.38 * (fi % 2)), 0.4 + 0.6 * Math.min(1, q * 6));
    }
    if (alpha > 0.015) {
      const Rq = R * (1 - 0.25 * q);
      const pts = bolt(topX, topY + 4, gx, gy, p.jag * (0.85 + 0.15 * flick), 12, Rq, 1, alpha, ctx.seed + 2.1, fi * 1.9, 2.4);
      const nbr = Math.min(Math.round(p.branches), st.br.length);
      for (let b = 0; b < nbr; b++) {
        const br = st.br[b];
        if (hash(b * 3.7 + fi * 1.9 + ctx.seed) < 0.22) continue;
        const idx = Math.max(1, Math.min(pts.length - 2, Math.round(br.t * (pts.length - 1))));
        const ax = pts[idx][0], ay = pts[idx][1];
        const ang = PI * 0.5 + br.side * (0.35 + br.ang * 0.65);
        const L = (14 + 24 * br.len) * sc * (0.65 + 0.55 * hash(b * 1.9 + fi * 0.9));
        drawBranch(ax, ay, ax + Math.cos(ang) * L, ay + Math.sin(ang) * L, b, fi, Rq, alpha * 0.9);
      }
      // crawling residual arcs along the bolt path
      if (p.shock > 0 && q < 0.78) {
        for (let a = 0; a < 4; a++) {
          if (hash(a * 2.1 + fi * 1.3 + ctx.seed) < 0.3) continue;
          const t0 = 0.08 + hash(a * 4.3 + Math.floor(fi / 1) * 0.7) * 0.72;
          const i0 = Math.max(0, Math.min(pts.length - 2, Math.round(t0 * (pts.length - 1))));
          const i1 = Math.min(pts.length - 1, i0 + 1 + Math.floor(hash(a + fi * 0.4) * 2));
          const p0 = pts[i0], p1 = pts[i1];
          const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const sub = [];
          for (let k = 0; k <= 4; k++) {
            const tt = k / 4, env = Math.sin(PI * tt);
            const wob = (hash(a * 3.1 + k * 1.7 + fi * 0.8) - 0.5) * 2 * 8 * sc * env;
            sub.push([p0[0] + dx * tt + nx * wob, p0[1] + dy * tt + ny * wob]);
          }
          for (let k = 0; k < sub.length - 1; k++) buf.capsule(sub[k][0], sub[k][1], sub[k + 1][0], sub[k + 1][1], 0.9 * sc, 0.7 * sc, 0.95, 0.85, alpha * 0.85 * p.shock);
        }
      }
      if (p.glow > 0) buf.glow(topX, topY + 8, 32 * sc, p.glow * 0.45 * alpha, 0.66);
    }
    // impact flash core early in the residual phase (independent of bolt flicker)
    if (q < 0.35) {
      const k = 1 - q / 0.35;
      if (p.glow > 0) buf.glow(gx, gy - 4, 42 * sc * k, p.glow * 0.8 * k, 0.68);
      buf.diamond(gx, gy - 4, (R * 4.2 + 6) * sc * k * k, 1, 0.7, k);
    }
    return 1;
  },
};

export default { sky_bolt };
