// Original modules written for Naruto Tactics on top of the Jeff-FX-forge engine (tools/Jeff-FX-forge, MIT).
// They follow the Forge module contract: { id, name, params, prepare(p, ctx, rng), render(buf, p, state, u, ctx) }.
//   raisen     — lightning lance: charge at the hand, jagged thrust, impact flash, radial discharge, residual arcs (千鸟 / 雷切)
//   spiral_orb — compressed chakra sphere with rotating spiral bands that grows, spins and bursts into spiral shock arcs (螺旋丸)
//   serpent    — a stylized serpent / water-dragon body that surges forward, coils in a sine wave and strikes the target
import * as P from "./Jeff-FX-forge/src/core/params.js";
import { TAU, PI, clamp, lerp, smoothstep, fposmod, applyEase } from "./Jeff-FX-forge/src/core/math.js";
import { star } from "./Jeff-FX-forge/src/core/particles.js";

const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const mini = Math.min, maxi = Math.max, floori = Math.floor;

/* ============================================================================
 * raisen — lightning lance (千鸟 / 雷切)
 * Local frame: origin = casting hand; +x = forward; the target sits at (target, target_y).
 * ========================================================================== */
function bolt(buf, x0, y0, x1, y1, jag, segs, coreR, bright, alpha, seed, seedVal, outerMul = 2.4) {
  // perpendicular direction
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len, py = dx / len;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const env = Math.sin(PI * Math.min(1, t)) * (0.35 + 0.65 * Math.sin(PI * Math.min(1, t * 0.9 + 0.05)));
    const off = (hash(seed + i * 3.17 + seedVal * 0.73) - 0.5) * 2 * jag * (i === 0 || i === segs ? 0 : env);
    pts.push([x0 + dx * t + px * off, y0 + dy * t + py * off]);
  }
  // soft outer pass (mid-tone), then bright core
  if (outerMul > 0) {
    for (let i = 0; i < segs; i++) {
      buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], coreR * outerMul, coreR * outerMul * 0.85, bright * 0.5, bright * 0.58, alpha * 0.92);
    }
  }
  for (let i = 0; i < segs; i++) {
    buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], coreR, coreR * 0.72, bright, bright * 0.95, alpha);
  }
  return pts;
}

function arcPoints(cx, cy, radius, a0, a1, n, squash = 1) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius * squash]);
  }
  return pts;
}

export const raisen = {
  id: "raisen",
  name: "雷枪",
  name_en: "Lightning Lance",
  layerDefaults: {},
  params: [
    P.choice("mode", "形态", "Mode", [["chidori", "千鸟（分叉雷枪）", "Chidori"], ["blade", "雷切（锐利雷刃）", "Blade"]], "chidori"),
    P.num("target", "目标距离", "Target", 40, 200, 104, { unit: "px", scale: true }),
    P.num("target_y", "目标高度偏移", "Target Y", -60, 60, 0, { unit: "px", scale: true }),
    P.num("hand_x", "起手偏移 X", "Hand X", -90, 20, -34, { unit: "px", scale: true }),
    P.num("hand_y", "起手偏移 Y", "Hand Y", -50, 50, -4, { unit: "px", scale: true }),
    P.num("radius", "雷枪粗细", "Thickness", 0.8, 6, 2.2, { scale: true }),
    P.num("jag", "电弧抖动", "Jag", 0, 16, 7),
    P.integer("branches", "分叉数", "Branches", 0, 16, 7),
    P.integer("forks", "并行雷枪", "Fork Lances", 0, 3, 0),
    P.num("charge_end", "蓄力结束", "Charge End", 0.08, 0.4, 0.26),
    P.num("hit_time", "命中时刻", "Hit Time", 0.2, 0.65, 0.42),
    P.num("shock", "残留电弧", "Residual Arcs", 0, 1, 0.8),
    P.num("body_h", "目标身高", "Body Height", 10, 70, 44, { unit: "px", scale: true }),
    P.num("body_w", "目标半宽", "Body Half Width", 4, 30, 15, { unit: "px", scale: true }),
    P.num("glow", "发光", "Glow", 0, 1.2, 0.7),
  ],
  prepare(p, ctx, rng) {
    const br = [];
    for (let i = 0; i < 16; i++) br.push({ t: 0.28 + rng.randf() * 0.58, side: rng.randf() < 0.5 ? -1 : 1, ang: 0.45 + rng.randf() * 0.6, len: 0.7 + rng.randf() * 0.9 });
    return { br };
  },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy;
    const hand = [ox + p.hand_x, oy + p.hand_y];
    const tgt = [ox + p.target, oy + p.target_y];
    const fi = floori(u * ctx.frames);
    const isBlade = p.mode === "blade";
    const R = p.radius;
    const ce = p.charge_end, ht = p.hit_time;

    if (u < ce) {
      // ----- charge: crackles around the hand, small dashed halo tightening
      const c = clamp(u / ce, 0, 1);
      const inten = 0.35 + 0.65 * c;
      if (p.glow > 0) buf.glow(hand[0], hand[1], (15 + 13 * c) * ctx.scale, p.glow * 0.55 * inten, 0.6);
      buf.disc(hand[0], hand[1], (R * 1.3 + R * 1.1 * c), 1, 0.75, inten);
      const arcs = isBlade ? 4 : 6;
      for (let a = 0; a < arcs; a++) {
        const ang = hash(a * 3.3 + fi * 0.71 + ctx.seed) * TAU;
        const l0 = (6 + 6 * c) * ctx.scale, l1 = (14 + 16 * c * (0.5 + 0.5 * hash(a + fi * 1.7))) * ctx.scale;
        const ex = hand[0] + Math.cos(ang), ey = hand[1] + Math.sin(ang);
        bolt(buf, hand[0] + Math.cos(ang) * l0, hand[1] + Math.sin(ang) * l0, hand[0] + Math.cos(ang) * l1, hand[1] + Math.sin(ang) * l1, 3.5 * ctx.scale, 3, R * 0.36, 1, inten * 0.95, a * 5.1 + ctx.seed, fi, 1.7);
      }
      // gathering ring arcs
      const rr = (9 + 13 * c) * ctx.scale;
      for (let k = 0; k < 3; k++) {
        const a0 = k * TAU / 3 + fi * 0.35 + c * 1.2;
        const pts = arcPoints(hand[0], hand[1], rr, a0, a0 + 1.05, 5);
        for (let i = 0; i < pts.length - 1; i++) buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], maxi(0.7, R * 0.3), maxi(0.5, R * 0.22), 0.8, 0.75, inten * 0.85);
      }
      return c < 0.15 ? c / 0.15 : 1;
    }

    if (u < ht) {
      // ----- thrust: bolt shoots from hand to target
      const pr = clamp((u - ce) / (ht - ce), 0, 1);
      const e = 1 - Math.pow(1 - pr, 2.2);
      const tip = [lerp(hand[0], tgt[0], e), lerp(hand[1], tgt[1], e)];
      const jag = p.jag * (isBlade ? 0.28 : 1) * ctx.scale * (1 - 0.22 * pr);
      const outer = isBlade ? 1.9 : 2.4;
      // side fork lances (ult)
      for (let f = 0; f < p.forks; f++) {
        const side = (f % 2 === 0 ? 1 : -1) * (10 + 5 * f) * ctx.scale;
        bolt(buf, hand[0] + side * 0.3, hand[1] + side, tip[0] + side, tip[1] + side * 0.6, jag * 1.1, 8, R * 0.72, 0.92, 0.85 * Math.min(1, pr * 1.6), 40 + f * 3.7 + ctx.seed, fi, outer * 0.8);
      }
      // main lance
      const jagFrac = 1 - 0.22 * pr;
      bolt(buf, hand[0], hand[1], tip[0], tip[1], jag, 9, R, 1, 1, ctx.seed + 1.3, fi, outer);
      // branches
      const nb = Math.round(p.branches * (isBlade ? 0.4 : 1));
      for (let b = 0; b < nb; b++) {
        const br = st.br[b];
        if (br.t > pr * 0.97) continue;
        const ax = lerp(hand[0], tgt[0], br.t * pr * 0.97), ay = lerp(hand[1], tgt[1], br.t * pr * 0.97);
        const baseAng = Math.atan2(tgt[1] - hand[1], tgt[0] - hand[0]);
        const a = baseAng + br.side * br.ang * (0.8 + 0.4 * hash(b + fi * 2.1));
        const L = (14 + 22 * br.len * pr) * ctx.scale * (0.8 + 0.4 * hash(b * 1.9 + fi * 0.9));
        const ex = ax + Math.cos(a) * L, ey = ay + Math.sin(a) * L;
        bolt(buf, ax, ay, ex, ey, 4 * ctx.scale, 4, R * 0.42, 0.95, 0.9 * (0.6 + 0.4 * pr), b * 4.3 + ctx.seed, fi, 1.9);
      }
      // tip highlight + speed streaks
      buf.diamond(tip[0], tip[1], R * 2.6, 1, 0.8, 1);
      if (p.glow > 0) buf.glow(tip[0], tip[1], 22 * ctx.scale, p.glow * 0.6, 0.65);
      buf.glow(hand[0], hand[1], 14 * ctx.scale, p.glow * 0.45 * (1 - pr * 0.6), 0.6);
      for (let s = 0; s < 3; s++) {
        const sy = tip[1] + (s - 1) * R * 2.4;
        const sx = tip[0] - (22 + s * 9) * ctx.scale * pr;
        buf.capsule(sx - 16 * ctx.scale, sy, sx, sy, maxi(0.6, R * 0.24), maxi(0.5, R * 0.16), 0.85, 0.7, 0.7 * pr);
      }
      return 1;
    }

    // ----- impact + residual
    const q = clamp((u - ht) / (1 - ht), 0, 1);
    const fadeAll = 1 - smoothstep(0.86, 1, q);
    // collapsing main lance + fading trail
    const boltAlpha = (1 - smoothstep(0.02, 0.26, q));
    if (boltAlpha > 0.01) {
      bolt(buf, hand[0], hand[1], tgt[0], tgt[1], p.jag * (isBlade ? 0.28 : 1) * ctx.scale * (1 + q * 1.4), 10, R * (1 - 0.25 * q), 1, boltAlpha, ctx.seed + 1.3, fi, isBlade ? 1.9 : 2.4);
    }
    // impact flash star + disc
    const fq = q / 0.24;
    if (fq < 1) {
      const k = 1 - fq;
      const rad = (R * 3.2 + 15 * ctx.scale) * Math.sin(Math.min(1, fq * 1.25) * PI * 0.5) + R;
      star(buf, tgt[0], tgt[1], rad, fi * 0.35, 1, k);
      buf.disc(tgt[0], tgt[1], rad * 0.36, 1, 0.9, k);
      if (p.glow > 0) buf.glow(tgt[0], tgt[1], (40 + 26 * ctx.scale) * (0.6 + 0.4 * k), p.glow * 1.0 * k, 0.66);
    }
    // radial discharge bolts
    const rq = smoothstep(0, 0.34, q);
    if (rq < 1) {
      const nR = isBlade ? 5 : 8;
      const ra = (1 - rq);
      for (let r = 0; r < nR; r++) {
        const ang = (r / nR) * TAU + hash(r * 2.7 + ctx.seed) * 0.9 + fi * 0.05;
        const L0 = R * 2.0;
        const L1 = L0 + (16 + 30 * hash(r * 5.3 + fi * 0.31 + ctx.seed)) * ctx.scale * (0.45 + 0.55 * Math.sin(Math.min(1, rq * 2) * PI * 0.5) + 0.15);
        bolt(buf, tgt[0] + Math.cos(ang) * L0, tgt[1] + Math.sin(ang) * L0 * 0.9, tgt[0] + Math.cos(ang) * L1, tgt[1] + Math.sin(ang) * L1 * 0.9, 4 * ctx.scale, 3, R * 0.46, 0.96, ra * 0.95, r * 3.9 + ctx.seed, fi, 1.8);
      }
    }
    // crawling residual arcs on the target body
    if (p.shock > 0 && q > 0.04) {
      const op = p.shock * (1 - smoothstep(0.5, 1, q)) * fadeAll;
      if (op > 0.02) {
        const bw = p.body_w * ctx.scale, bh = p.body_h * ctx.scale;
        const cy = tgt[1] - bh * 0.5 + 2;
        const nA = 4;
        for (let a = 0; a < nA; a++) {
          if (hash(a * 5.7 + fi * 0.37 + ctx.seed) < 0.22 + q * 0.35) continue;
          const t0 = hash(a * 3.1 + fi * 0.53 + ctx.seed) * TAU;
          const span = 0.8 + 0.7 * hash(a * 1.7 + fi * 0.23);
          const rad = 0.9 + 0.14 * hash(a + fi);
          const pts = [];
          for (let i = 0; i <= 5; i++) {
            const th = t0 + (span * i) / 5;
            const jr = rad + (hash(a * 9 + i * 2.3 + fi * 0.61) - 0.5) * 0.24;
            pts.push([tgt[0] + Math.cos(th) * bw * jr, cy + Math.sin(th) * bh * 0.5 * jr]);
          }
          for (let i = 0; i < pts.length - 1; i++) buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], maxi(0.65, R * 0.34), maxi(0.5, R * 0.28), 0.95, 0.9, op * (0.72 + 0.28 * hash(a + fi * 1.3)));
        }
        // stray sparks jumping off the body
        for (let s = 0; s < 3; s++) {
          if (hash(s * 4.1 + fi * 0.77 + ctx.seed) < 0.35) continue;
          const th = hash(s * 2.2 + fi * 0.4 + ctx.seed) * TAU;
          const sx = tgt[0] + Math.cos(th) * bw, sy = cy + Math.sin(th) * bh * 0.5;
          const dx = Math.cos(th) * (6 + 8 * hash(s + fi)), dy = Math.sin(th) * (6 + 8 * hash(s + 1.3 + fi));
          buf.diamond(sx + dx, sy + dy, 1.6 * ctx.scale, 1, 0.85, op);
        }
      }
    }
    return 1;
  },
};

/* ============================================================================
 * spiral_orb — compressed chakra sphere (螺旋丸)
 * Local frame: orb centre = origin. Grows from a spark, spins with spiral bands, then bursts into spiral shock arcs.
 * ========================================================================== */
function drawSpiralOrb(buf, cx, cy, R, p, phase, alpha, scale) {
  const r2max = R * R;
  const x0 = maxi(floori(cx - R - 1), 0), x1 = mini(Math.ceil(cx + R + 1), buf.w - 1);
  const y0 = maxi(floori(cy - R - 1), 0), y1 = mini(Math.ceil(cy + R + 1), buf.h - 1);
  const bands = p.bands;
  for (let y = y0; y <= y1; y++) {
    const dy = (y + 0.5 - cy) / R, dy2 = dy * dy;
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / R, d2 = dx * dx + dy2;
      if (d2 > 1) continue;
      const d = Math.sqrt(d2);
      const nz = Math.sqrt(Math.max(0, 1 - d2));
      // spherical-ish coordinates: longitudes + latitude twist
      const lon = Math.atan2(dx, nz);           // -pi/2 .. pi/2 across the visible hemisphere
      const lat = Math.atan2(dy, nz);           // -pi/2 .. pi/2
      const swirl = lon * bands + lat * bands * p.twist * 2 + phase;
      const swirl2 = lat * bands * 1.35 - phase * 1.25 + lon * (bands + 1) * 0.8 + 1.2;
      let val = 0.5 + 0.24 * Math.sin(swirl) + 0.16 * Math.sin(swirl2);
      // bright rim + hot core
      const rim = smoothstep(0.7, 1.0, d);
      val = val * (1 - 0.35 * rim) + 0.56 * rim;
      val += Math.exp(-d2 * 5.2) * 0.55;
      // quantize to chunky pixel-art bands
      val = clamp(Math.round(val * 7) / 7, 0, 1);
      buf.plot(x, y, val, alpha);
    }
  }
  // halo + orbiting chakra wisps
  if (p.glow > 0) buf.glow(cx, cy, R * 1.55, p.glow * 0.85 * alpha, 0.64);
  const nw = p.wisps;
  for (let w = 0; w < nw; w++) {
    const a0 = phase * 0.55 + (w / maxi(nw, 1)) * TAU;
    const rad = R * (1.16 + 0.1 * (w % 2));
    const span = 0.9 + 0.25 * (w % 3);
    const pts = arcPoints(cx, cy, rad, a0, a0 + span, 6, 0.92);
    for (let i = 0; i < pts.length - 1; i++) {
      const k = i / (pts.length - 1);
      buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], maxi(0.8, R * (0.085 - 0.04 * k)), maxi(0.6, R * (0.06 - 0.03 * k)), 0.82, 0.7, alpha * 0.9);
    }
  }
}

export const spiral_orb = {
  id: "spiral_orb",
  name: "螺旋丸",
  name_en: "Spiral Orb",
  layerDefaults: {},
  params: [
    P.choice("mode", "模式", "Mode", [["burst", "凝聚→旋转→炸开", "Burst"], ["hold", "掌中持续旋转（循环）", "Hold (loop)"]], "burst"),
    P.num("radius", "光球半径", "Orb Radius", 4, 80, 20, { unit: "px", scale: true }),
    P.integer("bands", "螺旋纹数", "Bands", 2, 7, 3),
    P.num("twist", "扭转", "Twist", 0, 1.5, 0.7),
    P.integer("spin", "旋转圈数", "Spin Turns", 1, 14, 5),
    P.integer("wisps", "外圈气旋", "Wisps", 0, 6, 3),
    P.num("grow_end", "凝聚用时", "Grow End", 0.06, 0.5, 0.26),
    P.num("hold_end", "炸开时刻", "Burst At", 0.3, 0.85, 0.66),
    P.num("burst", "炸开倍数", "Burst Scale", 1.3, 4.0, 2.5),
    P.num("pulse", "脉动幅度", "Pulse", 0, 0.16, 0.05),
    P.num("glow", "发光", "Glow", 0, 1.2, 0.6),
  ],
  prepare(p, ctx, rng) { return {}; },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, R = p.radius, sc = ctx.scale;
    const hold = p.mode === "hold";
    if (hold) {
      const phase = u * TAU * p.spin;
      drawSpiralOrb(buf, ox, oy, R, p, phase, 1, sc);
      return 1;
    }
    const ge = p.grow_end, he = p.hold_end;
    const phase = u * TAU * p.spin;
    if (u < ge) {
      // forming: spark -> orb
      const c = clamp(u / ge, 0, 1);
      const e = 1 - Math.pow(1 - c, 3);
      const rr = R * (0.12 + 0.88 * e);
      drawSpiralOrb(buf, ox, oy, rr, p, phase, Math.min(1, c * 2.4), sc);
      // converging shell sparks (handled mostly by particles layer)
      return c < 0.12 ? c / 0.12 : 1;
    }
    if (u < he) {
      const c = (u - ge) / (he - ge);
      const rr = R * (1 + p.pulse * Math.sin(c * TAU * 2) * (0.4 + 0.6 * c));
      drawSpiralOrb(buf, ox, oy, rr, p, phase, 1, sc);
      return 1;
    }
    // ----- burst
    const q = clamp((u - he) / (1 - he), 0, 1);
    const e = 1 - Math.pow(1 - q, 2.2);
    const fade = 1 - smoothstep(0.8, 1, q);
    // shrinking bright core + flash
    const coreA = 1 - smoothstep(0.0, 0.5, q);
    if (coreA > 0.01) {
      const rr = R * (1 - 0.55 * q);
      drawSpiralOrb(buf, ox, oy, rr, p, phase, coreA, sc);
      const fa = 1 - smoothstep(0, 0.32, q);
      if (fa > 0.01) {
        buf.disc(ox, oy, R * 1.05 * (0.5 + 0.5 * fa), 1, 0.92, fa);
        star(buf, ox, oy, R * (1.6 + 0.8 * e), q * 1.2, 1, fa);
        if (p.glow > 0) buf.glow(ox, oy, R * (2.4 + p.burst * 0.35), p.glow * 1.15 * fa, 0.68);
      }
    }
    // expanding spiral shock arcs (3 arms + inner echoes)
    const Rb = R * (1.05 + (p.burst - 1.05) * e);
    const arms = 3;
    const armA = (1 - smoothstep(0.45, 1, q)) * fade;
    for (let a = 0; a < arms; a++) {
      const base = a * TAU / arms + 0.35 + q * 1.9;
      const span = 2.35 - q * 0.7;
      for (let ring = 0; ring < 2; ring++) {
        const rad = Rb * (ring === 0 ? 1 : 0.7);
        const w0 = maxi(0.8, R * 0.14 * (1 - 0.6 * q) * (ring === 0 ? 1 : 0.75));
        const pts = arcPoints(ox, oy, rad, base + ring * 0.7, base + ring * 0.7 + span, 12);
        for (let i = 0; i < pts.length - 1; i++) {
          const t = i / (pts.length - 1);
          const taper = Math.sin(PI * (0.12 + 0.88 * t));
          buf.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w0 * (0.55 + 0.45 * taper), w0 * (0.5 + 0.4 * taper), 0.9 - ring * 0.18, 0.82 - ring * 0.15, armA * (ring === 0 ? 1 : 0.62));
        }
      }
    }
    // radial sparks around the burst ring
    const spA = (1 - smoothstep(0.25, 0.9, q)) * fade;
    if (spA > 0.01) {
      for (let s = 0; s < 10; s++) {
        const ang = (s / 10) * TAU + 0.3 + q * 0.6;
        const r0 = Rb * (0.9 + 0.05 * (s % 2)), r1 = Rb * (1.02 + 0.12 * ((s * 7) % 3) / 2 + q * 0.12);
        buf.capsule(ox + Math.cos(ang) * r0, oy + Math.sin(ang) * r0 * 0.94, ox + Math.cos(ang) * r1, oy + Math.sin(ang) * r1 * 0.94, maxi(0.7, R * 0.06), 0.5, 0.95, 0.75, spA);
      }
    }
    return 1;
  },
};

/* ============================================================================
 * serpent — water dragon / snake surge (水龙弹 / 潜影蛇手 / 万蛇罗)
 * Local frame: origin = tail start; +x = forward; target sits at (target, 0). Rotate with layer direction / follow_dir.
 * ========================================================================== */
function l2w(ox, oy, ca, sa, lx, ly) { return [ox + lx * ca - ly * sa, oy + lx * sa + ly * ca]; }

export const serpent = {
  id: "serpent",
  name: "蛇/水龙",
  name_en: "Serpent Surge",
  layerDefaults: {},
  params: [
    P.num("target", "目标距离", "Target", 30, 180, 76, { unit: "px", scale: true }),
    P.num("length", "身长", "Body Length", 20, 260, 86, { unit: "px", scale: true }),
    P.num("thickness", "身体粗细", "Thickness", 2, 30, 6.5, { unit: "px", scale: true }),
    P.num("head", "头部大小", "Head Size", 3, 44, 10.5, { unit: "px", scale: true }),
    P.num("amp", "摆动幅度", "Amplitude", 0, 48, 9, { unit: "px", scale: true }),
    P.num("freq", "摆动频率", "Frequency", 0.2, 4, 1.35),
    P.num("fin", "背鳍", "Dorsal Fins", 0, 1, 0.65),
    P.choice("style", "造型", "Style", [["dragon", "水龙（长须/背鳍/大颚）", "Dragon"], ["snake", "毒蛇（尖牙/细身）", "Snake"]], "dragon"),
    P.num("charge_end", "蓄势结束", "Charge End", 0.04, 0.4, 0.16),
    P.num("hit_time", "命中时刻", "Hit Time", 0.25, 0.8, 0.46),
    P.num("spikes", "骨刺强度", "Spikes", 0, 1, 0.5),
    P.num("glow", "发光", "Glow", 0, 1.2, 0.55),
  ],
  prepare(p, ctx, rng) {
    const fins = [];
    for (let i = 0; i < 14; i++) fins.push(0.55 + rng.randf() * 0.7);
    return { fins };
  },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, ca = ctx.cos_a, sa = ctx.sin_a, sc = ctx.scale;
    const T = p.target, L = p.length, TH = p.thickness, HD = p.head;
    const ce = p.charge_end, ht = p.hit_time;
    const dragon = p.style === "dragon";
    let headX, vis, alpha, open = 0;
    if (u < ce) {
      const c = clamp(u / ce, 0, 1);
      headX = 0;
      vis = L * (0.22 + 0.2 * c);
      alpha = clamp(c * 1.8, 0, 1);
      open = 0.15 * c;
      // gathering water / venom swirl at the mouth
      if (p.glow > 0) buf.glow(...l2w(ox, oy, ca, sa, 2 * sc, 0), (HD * 1.5) * sc, p.glow * 0.55 * c, 0.62);
    } else if (u < ht) {
      const pr = clamp((u - ce) / (ht - ce), 0, 1);
      const e = 1 - Math.pow(1 - pr, 2.0);
      headX = T * e;
      vis = L * (0.42 + 0.58 * Math.min(1, pr * 1.8));
      alpha = 1;
      open = 0.4 + 0.6 * pr; // jaw opens as it approaches
      if (p.glow > 0) buf.glow(...l2w(ox, oy, ca, sa, headX * sc, 0), (HD * 1.4) * sc, p.glow * 0.4, 0.62);
    } else {
      const q = clamp((u - ht) / (1 - ht), 0, 1);
      const e = 1 - Math.pow(1 - q, 2.2);
      headX = T + (HD * 0.9 + 6 * sc) * e;
      vis = L * (1 - 0.25 * q);
      alpha = 1 - smoothstep(0.28, 1, q);
      open = 1;
    }
    if (alpha <= 0.01) return 1;

    // ----- body geometry
    const N = 24;
    const phase0 = u * 11 + 0.7;
    const segs = [];
    const visLen = vis;
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1); // 0 tail -> 1 head
      const lx = (headX - (1 - s) * visLen);
      const env = Math.pow(Math.sin(PI * clamp(s * 0.9 + 0.06, 0, 1)), 0.75);
      const ly = p.amp * env * Math.sin((lx / maxi(L, 1)) * p.freq * TAU + phase0) ;
      const thick = TH * (0.16 + 0.84 * Math.pow(s, 0.78));
      segs.push({ s, lx, ly, r: thick });
    }
    const headSeg = segs[N - 1];
    const headY = headSeg.ly;

    // ----- dorsal fins (drawn first, behind the body)
    if (p.fin > 0.01) {
      for (let i = 4; i < N - 1; i += 3) {
        const g = segs[i], fs = st.fins[i % 14];
        const r = g.r;
        const fh = r * (0.75 + p.fin * 1.25) * fs * (dragon ? 1 : 0.7);
        const [ax, ay] = l2w(ox, oy, ca, sa, (g.lx - r * 0.9) * sc, (g.ly - r * 0.4) * sc);
        const [bx, by] = l2w(ox, oy, ca, sa, (g.lx + r * 0.8) * sc, (g.ly - r * 0.4) * sc);
        const [cx2, cy2] = l2w(ox, oy, ca, sa, (g.lx - r * 0.7) * sc, (g.ly - r - fh) * sc);
        buf.polygon([[ax, ay], [bx, by], [cx2, cy2]], 0.78, alpha * 0.95);
      }
    }
    // ----- body discs from tail to head
    for (let i = 0; i < N; i++) {
      const g = segs[i];
      const [wx, wy] = l2w(ox, oy, ca, sa, g.lx * sc, g.ly * sc);
      const r = maxi(0.9, g.r * sc);
      // base body (mid tone) + top highlight + belly shade
      buf.disc(wx, wy, r, 0.62, 0.46, alpha);
      const [hx, hy] = l2w(ox, oy, ca, sa, (g.lx - g.r * 0.25) * sc, (g.ly - g.r * 0.34) * sc);
      buf.disc(hx, hy, r * 0.52, 0.96, 0.74, alpha);
      const [bx, by] = l2w(ox, oy, ca, sa, (g.lx + g.r * 0.2) * sc, (g.ly + g.r * 0.42) * sc);
      buf.disc(bx, by, r * 0.5, 0.3, 0.22, alpha * 0.9);
      // belly scale ticks
      if (i % 3 === 0 && i > 1) {
        const [tx, ty] = l2w(ox, oy, ca, sa, (g.lx - g.r * 0.1) * sc, (g.ly + g.r * 0.2) * sc);
        buf.disc(tx, ty, maxi(0.6, r * 0.2), 0.16, 0.12, alpha);
      }
      // back ridge spikes (snake / spikes)
      if (p.spikes > 0.05 && i % 2 === 0 && i >= 3) {
        const r2 = g.r;
        const sh = r2 * (0.5 + p.spikes * 0.8);
        const [ax, ay] = l2w(ox, oy, ca, sa, (g.lx - r2 * 0.5) * sc, (g.ly - r2 * 0.5) * sc);
        const [bx, by] = l2w(ox, oy, ca, sa, (g.lx + r2 * 0.4) * sc, (g.ly - r2 * 0.5) * sc);
        const [cx2, cy2] = l2w(ox, oy, ca, sa, (g.lx - r2 * 0.3) * sc, (g.ly - r2 - sh) * sc);
        buf.polygon([[ax, ay], [bx, by], [cx2, cy2]], 0.9, alpha);
      }
    }

    // ----- head
    const [hx, hy] = l2w(ox, oy, ca, sa, headX * sc, headY * sc);
    const H = HD * sc;
    // horns / crest (behind head)
    if (dragon) {
      const [h1x, h1y] = l2w(ox, oy, ca, sa, (headX - H * 0.35) * sc, (headY - H * 0.7) * sc);
      const [h2x, h2y] = l2w(ox, oy, ca, sa, (headX - H * 1.75) * sc, (headY - H * 1.55) * sc);
      const [h3x, h3y] = l2w(ox, oy, ca, sa, (headX + H * 0.15) * sc, (headY - H * 1.15) * sc);
      buf.polygon([[h1x, h1y], [h2x, h2y], [h3x, h3y]], 0.92, alpha);
      const [k1x, k1y] = l2w(ox, oy, ca, sa, (headX - H * 0.55) * sc, (headY - H * 0.25) * sc);
      const [k2x, k2y] = l2w(ox, oy, ca, sa, (headX - H * 1.9) * sc, (headY - H * 0.75) * sc);
      const [k3x, k3y] = l2w(ox, oy, ca, sa, (headX - H * 0.5) * sc, (headY - H * 0.72) * sc);
      buf.polygon([[k1x, k1y], [k2x, k2y], [k3x, k3y]], 0.8, alpha);
    }
    // upper skull (slightly elongated forward)
    buf.ellipse(hx + ca * H * 0.28, hy + sa * H * 0.28, H * 1.22, H * 0.94, 0.86, 0.6, alpha);
    // upper snout
    const [s1x, s1y] = l2w(ox, oy, ca, sa, (headX + H * 0.35) * sc, (headY - H * 0.62) * sc);
    const [s2x, s2y] = l2w(ox, oy, ca, sa, (headX + H * 2.0) * sc, (headY - H * 0.22) * sc);
    const [s3x, s3y] = l2w(ox, oy, ca, sa, (headX + H * 1.92) * sc, (headY + H * 0.04) * sc);
    const [s4x, s4y] = l2w(ox, oy, ca, sa, (headX + H * 0.3) * sc, (headY + H * 0.22) * sc);
    buf.polygon([[s1x, s1y], [s2x, s2y], [s3x, s3y], [s4x, s4y]], 0.94, alpha);
    // lower jaw (hinged open)
    const jaw = H * (0.18 + 0.36 * open);
    const [j1x, j1y] = l2w(ox, oy, ca, sa, (headX + H * 0.25) * sc, (headY + H * 0.34) * sc);
    const [j2x, j2y] = l2w(ox, oy, ca, sa, (headX + H * 1.72) * sc, (headY + H * 0.34 + jaw * 0.5) * sc);
    const [j3x, j3y] = l2w(ox, oy, ca, sa, (headX + H * 1.48) * sc, (headY + H * 0.42 + jaw) * sc);
    const [j4x, j4y] = l2w(ox, oy, ca, sa, (headX + H * 0.3) * sc, (headY + H * 0.78) * sc);
    buf.polygon([[j1x, j1y], [j2x, j2y], [j3x, j3y], [j4x, j4y]], 0.62, alpha);
    // mouth interior (dark) when open
    if (open > 0.25) {
      const [m1x, m1y] = l2w(ox, oy, ca, sa, (headX + H * 0.7) * sc, (headY + H * 0.05) * sc);
      const [m2x, m2y] = l2w(ox, oy, ca, sa, (headX + H * 1.55) * sc, (headY + H * 0.08) * sc);
      const [m3x, m3y] = l2w(ox, oy, ca, sa, (headX + H * 1.35) * sc, (headY + H * 0.48 + jaw * 0.55) * sc);
      const [m4x, m4y] = l2w(ox, oy, ca, sa, (headX + H * 0.6) * sc, (headY + H * 0.5) * sc);
      buf.polygon([[m1x, m1y], [m2x, m2y], [m3x, m3y], [m4x, m4y]], 0.12, alpha);
    }
    // fangs
    if (open > 0.3) {
      for (const f of dragon ? [0.55, 0.92] : [0.62, 0.95]) {
        const [f1x, f1y] = l2w(ox, oy, ca, sa, (headX + H * f) * sc, (headY - H * 0.02) * sc);
        const [f2x, f2y] = l2w(ox, oy, ca, sa, (headX + H * (f + 0.2)) * sc, (headY - H * 0.1) * sc);
        const [f3x, f3y] = l2w(ox, oy, ca, sa, (headX + H * (f + 0.12)) * sc, (headY + H * (dragon ? 0.38 : 0.46)) * sc);
        buf.polygon([[f1x, f1y], [f2x, f2y], [f3x, f3y]], 1.0, alpha);
      }
    }
    // eye + brow
    const [ex, ey] = l2w(ox, oy, ca, sa, (headX + H * 0.42) * sc, (headY - H * 0.44) * sc);
    buf.disc(ex, ey, maxi(1.2, H * 0.2), 1.0, 1.0, alpha);
    buf.disc(ex + ca * H * 0.05, ey + sa * H * 0.05, maxi(0.7, H * 0.09), 0.08, 0.08, alpha);
    // whiskers / barbels (dragon)
    if (dragon) {
      for (const [dyS, curl] of [[-0.12, -0.9], [0.2, 0.7]]) {
        let [px, py] = l2w(ox, oy, ca, sa, (headX + H * 1.82) * sc, (headY + H * dyS) * sc);
        const pts = [[px, py]];
        for (let k = 1; k <= 5; k++) {
          const lx = headX + H * (1.82 - k * 0.36) * sc, ly = headY + H * (dyS + curl * k * 0.24 + Math.sin(k * 1.9 + phase0) * 0.12) * sc;
          pts.push(l2w(ox, oy, ca, sa, lx, ly));
        }
        for (let k = 0; k < pts.length - 1; k++) buf.capsule(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], maxi(0.7, H * 0.11 - k * 0.08), maxi(0.55, H * 0.09 - k * 0.07), 0.9, 0.75, alpha * 0.95);
      }
    }
    return 1;
  },
};

/* ============================================================================
 * rockwall — destructible earthen rampart (土流壁): rise from the ground / idle / crumble.
 * Local frame: origin (ctx.ox, ctx.oy) = ground line, bottom-centre of the wall; up = -y.
 * ========================================================================== */
function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export const rockwall = {
  id: "rockwall",
  name: "土墙",
  name_en: "Earth Wall",
  layerDefaults: {},
  params: [
    P.choice("mode", "模式", "Mode", [["rise", "破土升起", "Rise"], ["idle", "静止土墙", "Idle"], ["break", "崩塌碎裂", "Break"]], "rise"),
    P.num("wall_w", "土墙宽", "Wall Width", 40, 130, 78, { unit: "px", scale: true }),
    P.num("wall_h", "土墙高", "Wall Height", 30, 110, 66, { unit: "px", scale: true }),
    P.num("build_end", "筑成时刻", "Built At", 0.25, 0.95, 0.68),
    P.num("spread", "崩塌飞散", "Break Spread", 10, 140, 62, { unit: "px", scale: true }),
    P.num("crack", "地裂纹", "Ground Cracks", 0, 1, 0.8),
  ],
  prepare(p, ctx, rng) {
    const W = Math.round(p.wall_w), H = Math.round(p.wall_h);
    const rows = 4, gap = 1;
    const rowHs = [Math.round(H * 0.25), Math.round(H * 0.27), Math.round(H * 0.26), Math.round(H * 0.22)];
    const jointSets = [
      [0, 0.27, 0.52, 0.78, 1],
      [0, 0.21, 0.48, 0.74, 1],
      [0, 0.25, 0.53, 0.77, 1],
      [0, 0.22, 0.47, 0.76, 1],
    ];
    const topExtra = [1, 8, 3, 9];
    const blocks = [];
    let n = 0;
    const makeChips = (bw, bh, seed) => {
      const chips = [];
      const tl = 1 + Math.floor(hash(seed * 1.7) * 3);
      const tr = 1 + Math.floor(hash(seed * 2.3 + 5) * 2);
      chips.push({ x: 0, y: 0, w: tl, h: 1 + Math.floor(hash(seed + 2.1) * 2) });
      chips.push({ x: bw - tr, y: 0, w: tr, h: 1 + Math.floor(hash(seed + 4.4) * 2) });
      if (hash(seed * 3.1 + 1.2) > 0.55) chips.push({ x: bw - 3, y: bh - 2, w: 3, h: 2 });
      if (hash(seed * 4.3 + 2.2) > 0.6) chips.push({ x: 0, y: bh - 1, w: 2, h: 1 });
      return chips;
    };
    const makeCracks = (bw, bh, seed) => {
      const set = new Set();
      const num = hash(seed * 2.9 + 0.7) > 0.35 ? 1 + Math.floor(hash(seed * 5.3) * 2) : 0;
      for (let k = 0; k < num; k++) {
        let cx = 3 + Math.floor(hash(seed + k * 7.1 + 1.3) * (bw - 6));
        let cy = 1;
        const len = Math.min(bh - 3, 4 + Math.floor(hash(seed + k * 3.7 + 9) * (bh * 0.55)));
        for (let i = 0; i < len; i++) {
          if (cx >= 1 && cx < bw - 1 && cy >= 1 && cy < bh - 1) set.add(cx + "," + cy);
          if (hash(seed + i * 1.9 + k * 5) > 0.6) { const nx = cx + (hash(seed + i * 2.7) > 0.5 ? 1 : -1); if (nx >= 1 && nx < bw - 1) set.add(nx + "," + cy); }
          cy++; cx += hash(seed + i * 3.1 + k * 2.2) > 0.5 ? 1 : -1; cx = Math.max(1, Math.min(bw - 2, cx));
        }
      }
      return set;
    };
    let yCur = 0;
    for (let r = 0; r < rows; r++) {
      const rh = rowHs[r];
      let yb, yt;
      if (r === 0) { yb = 0; yt = -rh; }
      else { yb = yCur - gap; yt = yb - rh; }
      yCur = yt;
      const base = r === 0 ? 4 : 0;
      const js = jointSets[r];
      const bnds = js.map(f => Math.round(-W / 2 - base + f * (W + base * 2)));
      for (let c = 0; c < 4; c++) {
        const bx = bnds[c];
        const bx1 = c < 3 ? bnds[c + 1] - gap : bnds[c + 1];
        const bw = bx1 - bx;
        const extra = r === rows - 1 ? topExtra[c] : 0;
        const seed = 31.7 + (++n) * 7.37 + r * 3.1 + c * 1.9;
        const by = yt - extra;
        const bh = yb - by;
        blocks.push({ r, c, x: bx, y: by, w: bw, h: bh, seed, tone: (hash(seed) - 0.5) * 0.16, chips: makeChips(bw, bh, seed), crackSet: makeCracks(bw, bh, seed) });
      }
    }
    // rubble stones at the base flanks
    const rub = [
      { x: -Math.round(W / 2) - 11, y: -6, w: 10, h: 7 },
      { x: Math.round(W / 2) + 3, y: -5, w: 9, h: 6 },
      { x: -Math.round(W / 2) + 2, y: -2, w: 11, h: 4 },
    ];
    rub.forEach((o, i) => {
      const seed = 91.3 + i * 11.7;
      const b = Object.assign({ r: -1, c: i, seed, tone: 0.04 + i * 0.03, isRubble: true }, o);
      b.chips = [{ x: 0, y: 0, w: 2, h: 2 }, { x: o.w - 2, y: 0, w: 2, h: 2 }, { x: 0, y: o.h - 1, w: 1, h: 1 }, { x: o.w - 1, y: o.h - 2, w: 1, h: 2 }];
      b.crackSet = new Set();
      blocks.push(b);
    });
    return { blocks, W, H, rows };
  },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy; // ground line, bottom-centre
    const mode = p.mode;
    const W = st.W, H = st.H;
    const fi = Math.floor(u * ctx.frames);
    const groundY = Math.round(oy);
    const blocks = st.blocks;

    const paintBlock = (b, dx, dy, alpha, clipY) => {
      const bx = Math.round(ox + b.x + dx), by = Math.round(oy + b.y + dy);
      // dark silhouette outline (1px, expanded) — also forms the mortar seams
      for (let yy = by - 1; yy <= by + b.h; yy++) {
        if (yy > clipY) continue;
        for (let xx = bx - 1; xx <= bx + b.w; xx++) {
          if (xx >= 0 && xx < ctx.w && yy >= 0 && yy < ctx.h) buf.plot(xx, yy, 0.025, alpha * 0.95);
        }
      }
      // shaded face pixels
      for (let ly = 0; ly < b.h; ly++) {
        const yy = by + ly;
        if (yy < 0 || yy >= ctx.h || yy > clipY) continue;
        for (let lx = 0; lx < b.w; lx++) {
          const xx = bx + lx;
          if (xx < 0 || xx >= ctx.w) continue;
          let chip = false;
          for (let k = 0; k < b.chips.length; k++) {
            const c = b.chips[k];
            if (lx >= c.x && lx < c.x + c.w && ly >= c.y && ly < c.y + c.h) { chip = true; break; }
          }
          if (chip) continue;
          let v = 0.44 + b.tone + (hash(b.seed + lx * 0.71 + ly * 1.37) - 0.5) * 0.14;
          v += Math.sin((ly + b.seed) * 0.7) * 0.025;
          if (ly === 0) v += 0.36; else if (ly === 1) v += 0.16; else if (ly === 2) v += 0.05;
          if (lx === 0) v += 0.12; else if (lx === 1) v += 0.03;
          if (lx === b.w - 1) v -= 0.22; else if (lx === b.w - 2) v -= 0.06;
          if (ly === b.h - 1) v -= 0.3; else if (ly === b.h - 2) v -= 0.12;
          if (b.crackSet.has(lx + "," + ly)) v = 0.05;
          buf.plot(xx, yy, clamp(v, 0.02, 1), alpha);
        }
      }
    };
    const drawGroundCracks = (alpha, reachFrac) => {
      if (alpha <= 0.02) return;
      const reach = Math.round((W / 2 + 15) * reachFrac);
      for (let sx = -reach; sx <= reach; sx++) {
        const ax = Math.abs(sx);
        if (ax < Math.round(W / 2) - 6) continue; // hidden under the wall footprint
        const jag = Math.round(Math.sin(sx * 0.42 + (fi % 3) * 0.4) * 1.5 + (hash(sx * 1.9 + 7.1) - 0.5) * 2.2);
        for (let t = 0; t < 2; t++) {
          const px = Math.round(ox + sx), py = Math.round(oy + 2 + jag + t);
          if (px < 0 || px >= ctx.w || py < 0 || py >= ctx.h) continue;
          const edge = hash(sx * 3.3 + t * 5.1 + 1.7) > 0.5;
          buf.plot(px, py, edge ? 0.9 : 0.05, alpha * (edge ? 0.85 : 1));
        }
      }
    };

    if (mode === "idle") {
      for (const b of blocks) paintBlock(b, 0, 0, 1, ctx.h);
      return 1;
    }

    if (mode === "rise") {
      const be = p.build_end;
      const t = clamp(u / be, 0, 1);
      for (const b of blocks) {
        const delay = b.isRubble ? 0 : (b.r / st.rows) * 0.18 + (b.c / 4) * 0.04;
        const c = clamp((t - delay) / 0.46, 0, 1);
        if (c <= 0) continue;
        const e = easeOutBack(c);
        const dy = Math.round((1 - e) * (H + 40));
        const dx = Math.round((hash(b.seed * 1.3 + 4.4) - 0.5) * (1 - c) * 10);
        paintBlock(b, dx, dy, 1, groundY);
      }
      if (p.crack > 0) {
        const cp = clamp(u / (be * 0.5), 0, 1);
        const fade = u < be ? 1 : clamp(1 - (u - be) / 0.16, 0, 1);
        drawGroundCracks(fade * p.crack, 1 - Math.pow(1 - cp, 2.2));
      }
      return 1;
    }

    // break: chunks are flung outward, fall under gravity and fade with the dust
    const durSec = ctx.frames / 30;
    for (const b of blocks) {
      const t0 = hash(b.seed * 2.1 + 3.3) * 0.06;
      const ub = clamp((u - t0) / (1 - t0), 0, 1);
      const t = ub * durSec;
      const relX = (b.x + b.w / 2) / (W * 0.5 + 8);
      const vx = (relX * 1.15 + (hash(b.seed * 3.7 + 1.1) - 0.5) * 0.5) * p.spread * 2.1;
      const vy = -(16 + hash(b.seed * 4.9 + 2.2) * 44) * (0.7 + 0.5 * Math.abs(relX));
      const g = 300;
      const dx = vx * t;
      const dy = vy * t + 0.5 * g * t * t;
      const alpha = 1 - smoothstep(0.62, 0.98, ub);
      if (alpha <= 0.02) continue;
      paintBlock(b, dx, dy, alpha, ctx.h);
    }
    if (p.crack > 0 && u < 0.3) drawGroundCracks((1 - u / 0.3) * p.crack, 1);
    return 1;
  },
};

export const CUSTOM_MODULES = { raisen, spiral_orb, serpent, rockwall };
