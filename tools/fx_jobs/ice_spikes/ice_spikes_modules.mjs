// Job-local Forge module: ice spikes (交叉冰刺) — several faceted ice spikes burst out of the ground,
// cross each other toward the target, hold with a cold shimmer, then crack and shatter into flying shards.
// Origin (ctx.ox, ctx.oy) = ground line, bottom-centre. Plain JSON params, no imports.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const quant = (v) => Math.round(clamp(v, 0, 1) * 7) / 7;

// tapered blade half-width at normalized position t (0 base .. 1 tip)
function hwProfile(W, t) {
  t = clamp(t, 0, 1);
  if (t < 0.03) return W * 0.72;
  return W * Math.pow(1 - t, 0.80) * (0.72 + 0.22 * Math.sin(Math.min(1, t * 2.8) * Math.PI));
}

export const ice_spikes = {
  id: "ice_spikes", name: "交叉冰刺", name_en: "Ice Spikes", layerDefaults: {},
  params: [
    { id: "width", kind: "num", label: "冰刺宽度", label_en: "Width", default: 11.5, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 7, max: 18, step: 0.1 },
    { id: "spread", kind: "num", label: "展开范围", label_en: "Spread", default: 1.0, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.7, max: 1.3, step: 0.01 },
    { id: "shards", kind: "int", label: "每刺碎片", label_en: "Shards", default: 6, group: "", tip: "", advanced: false, unit: "", scale: false, min: 3, max: 10, step: 1 },
    { id: "glow", kind: "num", label: "冰光强度", label_en: "Glow", default: 1.0, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1.6, step: 0.01 },
  ],
  prepare(p, ctx, rng) {
    const sp = p.spread;
    const shatterBase = 0.555;
    // spike definitions: bx/by base offset (by>0 = in front of ground line), tx/ty tip offset (negative y = up),
    // w width multiplier, start growth time, dur growth duration, layer (0 back, 1 front), small flag, shade
    const defs = [
      // back pair (darker, crossed X behind the target) — asymmetric heights
      { bx: 30 * sp, by: -6, tx: -20 * sp, ty: -72, w: 0.80, start: 0.005, dur: 0.20, layer: 0, small: false, shade: 0.72 },
      { bx: -28 * sp, by: -6, tx: 22 * sp, ty: -120, w: 0.86, start: 0.045, dur: 0.225, layer: 0, small: false, shade: 0.76 },
      // small back accent
      { bx: -14 * sp, by: -4, tx: -8 * sp, ty: -42, w: 0.46, start: 0.005, dur: 0.135, layer: 0, small: true, shade: 0.70 },
      // front main blades: big visible X (left-short × right-tall) + tall centre leaning right
      { bx: -50 * sp, by: 8, tx: 38 * sp, ty: -84, w: 0.98, start: 0.020, dur: 0.20, layer: 1, small: false, shade: 1.0 },
      { bx: 52 * sp, by: 6, tx: -34 * sp, ty: -108, w: 0.98, start: 0.075, dur: 0.215, layer: 1, small: false, shade: 1.0 },
      { bx: -8 * sp, by: 11, tx: 12 * sp, ty: -112, w: 0.92, start: 0.055, dur: 0.21, layer: 1, small: false, shade: 1.0 },
      // small front accents
      { bx: -64 * sp, by: 8, tx: -58 * sp, ty: -26, w: 0.46, start: 0.000, dur: 0.125, layer: 1, small: true, shade: 0.9 },
      { bx: 66 * sp, by: 8, tx: 60 * sp, ty: -24, w: 0.46, start: 0.012, dur: 0.125, layer: 1, small: true, shade: 0.9 },
      { bx: 16 * sp, by: 13, tx: 22 * sp, ty: -36, w: 0.48, start: 0.025, dur: 0.13, layer: 1, small: true, shade: 0.92 },
    ];
    // keep draw order: back layer first, then front; within a layer lower base (in front) last
    defs.sort((a, b) => (a.layer - b.layer) || (a.by - b.by));
    const spikes = [];
    defs.forEach((d, i) => {
      const W = p.width * d.w;
      const L = Math.hypot(d.tx - d.bx, d.ty - d.by);
      const shatterAt = shatterBase + (d.small ? 0 : i * 0.005) + rng.randf() * 0.006;
      const crackAt = d.small ? 0.535 : 0.44 + rng.randf() * 0.03;
      spikes.push(Object.assign({}, d, {
        W, L, idx: i, seed: rng.randf() * 97, phase: rng.randf() * 3.0,
        shatterAt, crackAt,
      }));
    });

    // shatter shards: polar fragments resting along each spike
    const shards = [];
    spikes.forEach((s) => {
      const M = s.small ? 2 : Math.max(3, Math.round(p.shards));
      const bx = s.bx, by = s.by, tx = s.tx, ty = s.ty;
      const ux = (tx - bx) / s.L, uy = (ty - by) / s.L;
      for (let j = 0; j < M; j++) {
        const t0 = 0.12 + (j + 0.15 + rng.randf() * 0.7) / M * 0.80;
        const hw = hwProfile(s.W, t0);
        const off = (rng.randf() * 2 - 1) * hw * 0.62;
        const px0 = bx + ux * s.L * t0 - uy * off;
        const py0 = by + uy * s.L * t0 + ux * off;
        // blast direction: radial from the impact core (0, -64) blended with random + slight upward bias
        let rx = px0 - 0, ry = py0 - (-64);
        const rl = Math.hypot(rx, ry) || 1;
        rx /= rl; ry /= rl;
        const ang = rng.randf() * TAU;
        const speed = (62 + rng.randf() * 78) * 1.2; // px per u-unit
        const vxU = (rx * 0.58 + Math.cos(ang) * 0.75) * speed;
        const vyU = (ry * 0.58 + Math.sin(ang) * 0.75 - 0.28) * speed;
        // elongated ice splinter polygon (sharp shard, longer along local x)
        const r = (s.small ? 2.6 : 3.4) + rng.randf() * (s.small ? 2.0 : 3.4);
        const el = 1.35 + rng.randf() * 0.75;
        const wa = 0.42 + rng.randf() * 0.22;
        const tip = 0.72 + rng.randf() * 0.4;
        const verts = [
          [-r * tip, -r * wa * 0.42],
          [r * el * 0.32, -r * wa * 0.9],
          [r * el, (rng.randf() - 0.6) * r * 0.22],
          [r * el * 0.20, r * wa * 0.95],
          [-r * (0.5 + rng.randf() * 0.25), r * wa * 0.6],
        ];
        const delay = rng.randf() * 0.012 + (s.small ? 0 : 0.004 * s.idx);
        const life = (s.small ? 0.30 : 0.32) + rng.randf() * 0.10;
        shards.push({
          spikeIdx: s.idx, px0, py0, vxU, vyU, verts, r,
          rot0: rng.randf() * TAU, spinU: (rng.randf() * 2 - 1) * (5 + rng.randf() * 6) * 1.2,
          delay, life, startU: s.shatterAt + delay, tone: 0.92 + rng.randf() * 0.08,
          seed: rng.randf() * 53,
        });
      }
    });

    // radial frost cracks on the ground
    const groundRays = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + (rng.randf() - 0.5) * 0.35;
      const len = 0.72 + rng.randf() * 0.32;
      const pts = [];
      const K = 4;
      for (let k = 0; k <= K; k++) {
        const f = (k / K) * len;
        const jit = (k === 0 || k === K) ? 0 : (rng.randf() - 0.5) * 0.16;
        pts.push([Math.cos(a) * 56 * f + Math.cos(a + 1.57) * jit * 30, Math.sin(a) * 15 * f + Math.sin(a + 1.57) * jit * 12]);
      }
      groundRays.push({ pts, delay: rng.randf() * 0.03, w: 0.85 + rng.randf() * 0.25 });
    }

    // small ice chips popping up while spikes erupt
    const chips = [];
    for (let i = 0; i < 14; i++) {
      const bx = (rng.randf() * 2 - 1) * 54 * sp;
      chips.push({
        bx, delay: 0.02 + rng.randf() * 0.16,
        vxU: (rng.randf() * 2 - 1) * 55, vyU: -(105 + rng.randf() * 70),
        life: 0.20 + rng.randf() * 0.12, size: 1.4 + rng.randf() * 1.3, tone: 0.86 + rng.randf() * 0.14,
      });
    }
    // shatter dust puffs
    const dusts = [];
    for (let i = 0; i < 10; i++) {
      const a = rng.randf() * TAU, rr = 12 + rng.randf() * 46;
      dusts.push({
        x: Math.cos(a) * rr * 1.05, y: -58 + Math.sin(a) * rr * 0.62,
        vxU: Math.cos(a) * (22 + rng.randf() * 34), vyU: Math.sin(a) * 16 - 14 - rng.randf() * 14,
        r0: 2.4 + rng.randf() * 1.8, r1: 6 + rng.randf() * 3.5,
        delay: 0.004 + rng.randf() * 0.05, life: 0.22 + rng.randf() * 0.12,
      });
    }
    // sparkles
    const sparkles = [];
    for (let i = 0; i < 14; i++) {
      const a = rng.randf() * TAU, spd = (50 + rng.randf() * 84) * 1.2;
      sparkles.push({
        ox: (rng.randf() * 2 - 1) * 36, oy: -22 - rng.randf() * 86,
        vxU: Math.cos(a) * spd, vyU: Math.sin(a) * spd * 0.8 - 22,
        delay: 0.005 + rng.randf() * 0.10, life: 0.16 + rng.randf() * 0.18,
        size: 1.3 + rng.randf() * 1.3, ph: rng.randf() * TAU,
      });
    }
    return { spikes, shards, groundRays, chips, dusts, sparkles };
  },

  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy;
    const fi = Math.floor(u * ctx.frames);
    const W = ctx.w, H = ctx.h;
    const gl = p.glow;

    // ---------------- ground frost patch & radial cracks ----------------
    const gGrow = clamp(u / 0.15, 0, 1);
    const gFade = u < 0.78 ? 1 : clamp((0.95 - u) / 0.17, 0, 1);
    if (gGrow > 0 && gFade > 0) {
      const rx = 56, ry = 15, gcx = ox, gcy = oy + 2;
      for (let py = Math.floor(gcy - ry); py <= Math.ceil(gcy + ry); py++) {
        for (let px = Math.floor(gcx - rx); px <= Math.ceil(gcx + rx); px++) {
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const dx = px + 0.5 - gcx, dy = (py + 0.5 - gcy) * (rx / ry);
          const nd = Math.hypot(dx, dy) / rx;
          if (nd > 1 || nd > gGrow * 1.02) continue;
          const h = hash(px * 1.73 + py * 2.39 + 5.1);
          const flick = hash(px * 0.7 + py * 1.3 + fi * 0.71);
          if (h < 0.46) continue;
          if (flick < 0.22) continue;
          const v = (0.44 + 0.26 * (1 - nd) + (h - 0.5) * 0.14);
          buf.plot(px, py, quant(v), 0.62 * gFade);
        }
      }
      for (const ray of st.groundRays) {
        const pr = clamp((u - ray.delay) / 0.13, 0, 1);
        if (pr <= 0) continue;
        const pts = ray.pts;
        const total = pts.length - 1;
        const segs = pr >= 1 ? total : Math.floor(pr * total);
        const fr = pr >= 1 ? 1 : pr * total - segs;
        let prev = null;
        for (let k = 0; k <= segs && k <= total; k++) {
          const cur = pts[k];
          const x = Math.round(gcx + cur[0]), y = Math.round(gcy + cur[1]);
          if (prev) buf.linePx(prev.x, prev.y, x, y, quant(0.78 + 0.1 * (k / total)), gFade);
          if (k === segs && segs < total) {
            const nx = pts[k + 1];
            const ex = Math.round(gcx + cur[0] + (nx[0] - cur[0]) * fr), ey = Math.round(gcy + cur[1] + (nx[1] - cur[1]) * fr);
            buf.linePx(x, y, ex, ey, 0.82, gFade);
          }
          prev = { x, y };
        }
      }
    }

    // ---------------- growing chips ----------------
    for (const c of st.chips) {
      const age = u - c.delay;
      if (age < 0 || age > c.life) continue;
      const x = ox + c.bx + c.vxU * age;
      const y = oy - 2 + c.vyU * age + 187 * age * age;
      if (y > oy + 8) continue;
      const a = 1 - smoothstep(c.life * 0.6, c.life, age);
      const s = c.size * (1 - 0.4 * age / c.life);
      buf.diamond(x, y, s, c.tone, 0.6, a);
    }

    // ---------------- impact star & glow (stabbing moment) ----------------
    {
      const pImp = clamp((u - 0.265) / 0.125, 0, 1);
      if (pImp > 0 && pImp < 1) {
        const cx = ox, cy = oy - 74;
        const pulse = Math.pow(Math.sin(pImp * Math.PI), 0.75);
        if (gl > 0) buf.glow(cx, cy, 50, 0.85 * glowCurve(u, 0.265, 0.17) * gl, 0.68);
        const arm = 42 * Math.pow(Math.sin(pImp * Math.PI), 0.6);
        const rays = [[0, -1, 1.0], [0, 1, 0.72], [-1, 0, 0.72], [1, 0, 0.72], [0.7, -0.7, 0.5], [-0.7, -0.7, 0.5], [0.7, 0.7, 0.42], [-0.7, 0.7, 0.42]];
        for (const [dx, dy, klen] of rays) {
          const ex = cx + dx * arm * klen, ey = cy + dy * arm * klen;
          buf.capsule(cx + dx * 4, cy + dy * 4, ex, ey, 1.8 * (0.5 + 0.5 * pulse), 0.5, 1.0, 0.78, (1 - pImp * 0.7));
        }
        buf.diamond(cx, cy, 6.5 * pulse + 1.5, 1.0, 0.85, 1);
      }
    }

    // ---------------- spikes: rise → hold → crack → shatter ----------------
    const tremorAmp = (u > 0.44 && u < 0.60) ? 1.15 * smoothstep(0.44, 0.56, u) : 0;
    for (const s of st.spikes) {
      if (u < s.start) continue;
      const grow = easeOutCubic(clamp((u - s.start) / s.dur, 0, 1));
      // shatter: spike snaps into a tiny shrinking stub for a few frames, then gone
      const after = u - s.shatterAt;
      if (after >= 0) {
        const p2 = after / 0.055;
        if (p2 < 1) {
          const stubGrow = Math.max(0.0001, 0.16 * (1 - p2) * (s.small ? 0.7 : 1));
          drawSpike(buf, s, ox, oy, stubGrow, s.shade * (1 - 0.25 * p2), tremorFor(s, fi) * 0.6);
        }
        continue;
      }
      const tr = tremorAmp ? (hash(fi * 3.17 + s.seed * 13.7) - 0.5) * 2 * tremorAmp : 0;
      drawSpike(buf, s, ox, oy, grow, s.shade, tr);
      // cracks (main spikes only; small ones just get a chip line near the top)
      const cprog = clamp((u - s.crackAt) / 0.085, 0, 1);
      if (cprog > 0) drawCracks(buf, s, ox, oy, cprog, tr, u, fi);
      // tip glints during hold
      if (u > 0.30 && u < 0.455 && !s.small) {
        const glint = hash(fi * 2.9 + s.seed * 7.3);
        if (glint > 0.72) {
          const a = clamp((u - 0.30) / 0.03, 0, 1) * clamp((0.455 - u) / 0.03, 0, 1);
          buf.diamond(ox + s.tx + tr * 0.6, oy + s.ty - 2, 1.6 + glint * 1.4, 1.0, 0.8, a * 0.95);
        }
      }
    }

    // cold glow pulsing while the cracks spread
    {
      const pg = clamp((u - 0.44) / 0.14, 0, 1);
      if (pg > 0 && pg < 1 && gl > 0) buf.glow(ox, oy - 68, 44, 0.38 * Math.sin(pg * Math.PI) * gl, 0.72);
    }

    // ---------------- shatter flash, ring, dust ----------------
    {
      const pSh = clamp((u - 0.555) / 0.22, 0, 1);
      if (u >= 0.555 && pSh < 1) {
        if (gl > 0) buf.glow(ox, oy - 62, 54, 0.82 * glowCurve(u, 0.555, 0.20) * gl, 0.7);
        // expanding rings (two, slightly delayed)
        for (let k = 0; k < 2; k++) {
          const pk = clamp((u - 0.555 - k * 0.035) / 0.27, 0, 1);
          if (pk <= 0 || pk >= 1) continue;
          const rr = 14 + (48 - k * 9) * easeOutCubic(pk);
          const ry = rr * 0.62;
          const a = (1 - pk) * (1 - pk) * 0.95;
          const n = Math.max(16, Math.ceil(rr * 0.9));
          for (let i = 0; i < n; i++) {
            const ang = (i / n) * TAU;
            buf.disc(ox + Math.cos(ang) * rr, oy - 54 + Math.sin(ang) * ry, k === 0 ? 1.5 : 1.0, 0.94, 0.7, a);
          }
        }
      }
      for (const d of st.dusts) {
        const age = u - 0.555 - d.delay;
        if (age < 0 || age > d.life) continue;
        const k = age / d.life;
        const x = ox + d.x + d.vxU * age;
        const y = oy + d.y + d.vyU * age - 6 * age;
        const rr = d.r0 + (d.r1 - d.r0) * easeOutCubic(k);
        const a = 0.36 * Math.pow(1 - k, 1.4) * Math.min(1, age / 0.025);
        buf.puff(x, y, rr, 0.82, a, 1);
      }
    }

    // ---------------- flying shards ----------------
    for (const sh of st.shards) {
      const startU = sh.startU;
      const life = Math.min(sh.life, 0.972 - startU);
      const age = u - startU;
      if (age < 0 || age >= life) continue;
      const x = ox + sh.px0 + sh.vxU * age;
      const y = oy + sh.py0 + sh.vyU * age + 0.5 * 374 * age * age;
      const k = age / life;
      const sc = 1 - 0.22 * smoothstep(0.55, 1, k);
      const alpha = 1 - smoothstep(0.55, 1, k);
      const rot = sh.rot0 + sh.spinU * age;
      const ca = Math.cos(rot), sa = Math.sin(rot);
      const verts = sh.verts;
      // bbox
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      const wx = [], wy = [];
      for (let i = 0; i < verts.length; i++) {
        const vx = (verts[i][0] * ca - verts[i][1] * sa) * sc;
        const vy = (verts[i][0] * sa + verts[i][1] * ca) * sc;
        wx.push(vx); wy.push(vy);
        minx = Math.min(minx, vx); maxx = Math.max(maxx, vx);
        miny = Math.min(miny, vy); maxy = Math.max(maxy, vy);
      }
      const px0 = Math.max(0, Math.floor(x + minx - 1)), px1 = Math.min(W - 1, Math.ceil(x + maxx + 1));
      const py0 = Math.max(0, Math.floor(y + miny - 1)), py1 = Math.min(H - 1, Math.ceil(y + maxy + 1));
      for (let py = py0; py <= py1; py++) {
        for (let px = px0; px <= px1; px++) {
          // even-odd point-in-polygon in world coords
          const tx = px + 0.5 - x, ty = py + 0.5 - y;
          let inside = false;
          for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
            if (((wy[i] > ty) !== (wy[j] > ty)) && (tx < (wx[j] - wx[i]) * (ty - wy[i]) / (wy[j] - wy[i]) + wx[i])) inside = !inside;
          }
          if (!inside) continue;
          // local unrotated x for facet shading
          const lx = (tx * ca + ty * sa) / ((sh.r || 3) * sc);
          let v = lx < -0.16 ? 0.94 : (lx < 0.26 ? 0.74 : 0.52);
          v += (hash(px * 1.9 + py * 2.7 + sh.seed) - 0.5) * 0.1;
          buf.plot(px, py, quant(clamp(v * sh.tone, 0.05, 1)), alpha);
        }
      }
    }

    // ---------------- sparkles ----------------
    for (const spk of st.sparkles) {
      const age = u - 0.555 - spk.delay;
      if (age < 0 || age > spk.life) continue;
      const k = age / spk.life;
      const x = ox + spk.ox + spk.vxU * age;
      const y = oy + spk.oy + spk.vyU * age + 0.5 * 150 * age * age;
      const tw = 0.5 + 0.5 * Math.sin(age * 110 + spk.ph);
      const a = (1 - k) * (0.55 + 0.45 * tw);
      buf.diamond(x, y, spk.size * (1 - 0.35 * k), 0.99, 0.8, a);
    }
    return 1;
  },
};

function tremorFor(s, fi) {
  return (hash(fi * 3.17 + s.seed * 13.7) - 0.5) * 2;
}

function glowCurve(u, at, dur) {
  const t = (u - at) / dur;
  if (t <= 0 || t >= 1) return 0;
  return Math.pow(Math.sin(t * Math.PI), 0.8);
}

// rasterize one faceted ice blade from base toward tip with growth factor (0..1)
function drawSpike(buf, sp, ox, oy, grow, shade, tremor) {
  if (grow <= 0.002) return;
  const bx = ox + sp.bx + tremor, by = oy + sp.by;
  const tx = ox + sp.tx + tremor * 0.6, ty = oy + sp.ty;
  const fullL = sp.L;
  if (fullL < 2) return;
  const ux = (tx - bx) / fullL, uy = (ty - by) / fullL;
  const L = fullL * grow;
  const tipX = bx + ux * L, tipY = by + uy * L;
  const Wd = sp.W;
  const pad = Wd + 3;
  const x0 = Math.max(0, Math.floor(Math.min(bx, tipX) - pad));
  const x1 = Math.min(buf.ctx ? buf.ctx.w - 1 : 4095, Math.ceil(Math.max(bx, tipX) + pad));
  const y0 = Math.max(0, Math.floor(Math.min(by, tipY) - pad));
  const y1 = Math.min(buf.ctx ? buf.ctx.h - 1 : 4095, Math.ceil(Math.max(by, tipY) + pad));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px + 0.5 - bx, dy = py + 0.5 - by;
      const along = dx * ux + dy * uy;
      if (along < -2 || along > L) continue;
      const perp = -dx * uy + dy * ux;
      const t = clamp(along / L, 0, 1);
      const hw = hwProfile(Wd, t);
      const ad = Math.abs(perp);
      if (ad > hw) continue;
      const q = perp / Math.max(hw, 0.001);
      let v;
      const ow = Math.min(1.25, hw * 0.32);
      if (ad > hw - ow) {
        // dark silhouette rim: slightly lighter on the lit (left) edge
        v = q < 0 ? 0.17 : 0.06;
      } else {
        if (q < -0.34) v = 0.86 + (-q - 0.34) * 0.16;
        else if (q < 0.26) v = 0.64 - (q + 0.34) * 0.10;
        else v = 0.46 - (q - 0.26) * 0.30;
        if (Math.abs(q + 0.34) < 0.075) v = 0.98;       // bright ridge line
        if (q > 0.215 && q < 0.30) v = 0.30;             // facet seam
        v += 0.13 * Math.pow(t, 3);                      // fresh ice tip
        // frost striation plates
        const band = along * 0.095 + sp.phase;
        const bf = frac(band);
        if (bf < 0.11) v -= 0.11;
        else if (bf > 0.90) v += 0.05;
        v += (hash(px * 1.37 + py * 2.11 + sp.seed) - 0.5) * 0.05;
      }
      v *= shade;
      buf.plot(px, py, quant(clamp(v, 0.04, 1)), 1);
    }
  }
}

// glowing zigzag cracks spreading from the tip down the blade
function drawCracks(buf, sp, ox, oy, prog, tremor, u, fi) {
  const bx = ox + sp.bx + tremor, by = oy + sp.by;
  const tx = ox + sp.tx + tremor * 0.6, ty = oy + sp.ty;
  const L = sp.L;
  const ux = (tx - bx) / L, uy = (ty - by) / L;
  const K = 7;
  const pts = [];
  for (let k = 0; k <= K; k++) {
    const t = 0.92 - (k / K) * 0.78;
    const hw = hwProfile(sp.W, t) * 0.52;
    const off = (k === 0 ? 0 : (k % 2 ? 1 : -1) * (0.34 + 0.42 * hash(sp.seed + k * 3.7))) * hw;
    pts.push({ x: bx + ux * L * t - uy * off, y: by + uy * L * t + ux * off });
  }
  const segs = prog >= 1 ? K : Math.floor(prog * K);
  const fr = prog >= 1 ? 1 : prog * K - segs;
  const nearBreak = u > sp.shatterAt - 0.035;
  const line = (x0, y0, x1, y1, v) => {
    const rx0 = Math.round(x0), ry0 = Math.round(y0), rx1 = Math.round(x1), ry1 = Math.round(y1);
    // dark cleft (1-2 px) so the crack reads on bright ice facets
    buf.linePx(rx0, ry0, rx1, ry1, 0.03, 1);
    buf.linePx(rx0 + 1, ry0, rx1 + 1, ry1, 0.06, 1);
    if (nearBreak) buf.linePx(rx0 + 1, ry0 + 1, rx1 + 1, ry1 + 1, 0.06, 1);
    // glowing white-cyan edge alongside the cleft
    buf.linePx(rx0 - 1, ry0, rx1 - 1, ry1, v, 1);
    buf.linePx(rx0 - 1, ry0 - 1, rx1 - 1, ry1 - 1, 0.86, 0.9);
    if (nearBreak) { buf.linePx(rx0 - 2, ry0, rx1 - 2, ry1, 0.9, 0.95); buf.linePx(rx0, ry0 - 1, rx1, ry1 - 1, 0.92, 0.9); }
  };
  for (let k = 0; k < segs; k++) line(pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y, 1);
  if (segs < K && fr > 0.05) {
    const a = pts[segs], b = pts[segs + 1];
    line(a.x, a.y, a.x + (b.x - a.x) * fr, a.y + (b.y - a.y) * fr, 1);
  }
  // tiny side branch near the middle
  if (prog > 0.45) {
    const m = pts[3], m2 = pts[4];
    const bx2 = m.x + (m2.x - m.x) * 0.5, by2 = m.y + (m2.y - m.y) * 0.5;
    const blen = (Math.min(1, (prog - 0.45) / 0.3)) * sp.W * 0.42;
    buf.linePx(Math.round(bx2), Math.round(by2), Math.round(bx2 - uy * blen * (sp.idx % 2 ? 1 : -1)), Math.round(by2 + ux * blen * (sp.idx % 2 ? 1 : -1)), 0.92, 0.95);
  }
}

export default { ice_spikes };
