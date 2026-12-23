// Job-local Forge module: water dragon leap (水龙升腾) — a blue-white water dragon bursts up out of the water,
// spirals once AROUND A VERTICAL AXIS in the air (horizontal coil with perspective: near arc lower/bigger/brighter,
// far arc higher/smaller/dimmer), then dives down and slams into the ground with a crown splash.
// Visual style referenced from the classic pixel 水龙弹 sprite: bold dark-navy outline, white body with
// steel-blue feather/scale strokes, a clean curled horned head with open jaws and short whiskers, and a
// smooth tapering tail (no random spikes along the whole body).
// Plain JSON params, no imports. Origin (ctx.ox, ctx.oy) = ground line, coil centre X.
// Eruption point = ox + rise_x, slam point = ox + slam_x.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = (x) => x - Math.floor(x);
const hash = (n) => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const TAU = Math.PI * 2;
const PI = Math.PI;
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeInOut = (x) => { x = clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };

// Palette ramp (8 colours, dark -> white): tone k sits in the middle of palette bucket k so dithering can't flip it.
const TONE = (k) => (clamp(k, 0, 7) + 0.5) / 8;
const IDX = { OUT: 0, K: 1, D: 2, B: 3, C: 4, L: 5, P: 6, W: 7 };
const T_OUT = TONE(0), T_K = TONE(1), T_D = TONE(2), T_B = TONE(3), T_C = TONE(4), T_L = TONE(5), T_P = TONE(6), T_W = TONE(7);

/* ------------------------------------------------------------------ head pixel grid (built once) */
// Grid space: u = forward (cells), v = up (cells). Cell size in px = head / 17.
const GW = 56, GH = 48, OX = 26, OY = 30;
const HINGE = [4.5, -1.2];
const CAVITY = [[4.8, -0.9], [23.2, 2.2], [23.6, 1.2], [20.6, -8.8], [8.0, -9.8], [0.2, -4.6]];

function inPoly(u, v, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (((yi > v) !== (yj > v)) && (u < ((xj - xi) * (v - yi)) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function buildHead() {
  const up = new Float32Array(GW * GH), jw = new Float32Array(GW * GH);
  const upOut = new Uint8Array(GW * GH), jwOut = new Uint8Array(GW * GH);
  const fill = (g, fn) => {
    for (let r = 0; r < GH; r++) {
      for (let c = 0; c < GW; c++) {
        const u = c + 0.5 - OX, v = OY - r - 0.5;
        const val = fn(u, v);
        if (val != null) g[r * GW + c] = val;
      }
    }
  };
  const clip = (g, fn) => {
    for (let r = 0; r < GH; r++) {
      for (let c = 0; c < GW; c++) {
        const i = r * GW + c;
        if (g[i] <= 0) continue;
        const u = c + 0.5 - OX, v = OY - r - 0.5;
        const val = fn(u, v);
        if (val != null) g[i] = val;
      }
    }
  };
  const poly = (g, pts, val, clipped) => (clipped ? clip : fill)(g, (u, v) => (inPoly(u, v, pts) ? val : null));
  const ell = (g, cx, cy, rx, ry, val, clipped) => (clipped ? clip : fill)(g, (u, v) => (((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1 ? val : null));
  const ellRot = (g, cx, cy, rx, ry, ang, val, clipped) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    return (clipped ? clip : fill)(g, (u, v) => {
      const dx = u - cx, dy = v - cy;
      const a = (dx * ca + dy * sa) / rx, b = (-dx * sa + dy * ca) / ry;
      return a * a + b * b <= 1 ? val : null;
    });
  };
  const triUp = (g, x, yBase, halfW, len, val) => poly(g, [[x - halfW, yBase], [x + halfW, yBase], [x + 0.1, yBase + len]], val);
  const triDn = (g, x, yBase, halfW, len, val) => poly(g, [[x - halfW, yBase], [x + halfW, yBase], [x + 0.1, yBase - len]], val);
  // Tapered curved stroke (shading line / brow / lip) along a quadratic bezier.
  const curve = (g, P0, P1, P2, r0, r1, valFn, clipped) => {
    const N = 26;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c2 = t * t;
      pts.push({ u: a * P0[0] + b * P1[0] + c2 * P2[0], v: a * P0[1] + b * P1[1] + c2 * P2[1], r: r0 + (r1 - r0) * t, t });
    }
    let umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
    for (const p of pts) { umin = Math.min(umin, p.u - p.r); umax = Math.max(umax, p.u + p.r); vmin = Math.min(vmin, p.v - p.r); vmax = Math.max(vmax, p.v + p.r); }
    for (let r = 0; r < GH; r++) {
      for (let c = 0; c < GW; c++) {
        const i = r * GW + c;
        if (clipped && g[i] <= 0) continue;
        const u = c + 0.5 - OX, v = OY - r - 0.5;
        if (u < umin || u > umax || v < vmin || v > vmax) continue;
        let best = null;
        for (const p of pts) {
          const d = Math.hypot(u - p.u, v - p.v);
          if (d <= p.r && (!best || d / p.r < best.q)) best = { q: d / p.r, t: p.t };
        }
        if (best) g[i] = valFn(best.t, best.q);
      }
    }
  };
  // Auto outline: dilate filled cells outward by `rings` 8-neighbour rings.
  const outline = (g, out, rings, skip) => {
    const mark = new Uint8Array(GW * GH);
    for (let k = 0; k < rings; k++) {
      const fresh = new Uint8Array(GW * GH);
      for (let r = 0; r < GH; r++) {
        for (let c = 0; c < GW; c++) {
          const i = r * GW + c;
          if (g[i] > 0 || mark[i]) continue;
          let near = false;
          for (let dr = -1; dr <= 1 && !near; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              const rr = r + dr, cc = c + dc;
              if (rr < 0 || rr >= GH || cc < 0 || cc >= GW) continue;
              const j = rr * GW + cc;
              if (g[j] > 0 || mark[j]) { near = true; break; }
            }
          }
          if (near) fresh[i] = 1;
        }
      }
      for (let i = 0; i < mark.length; i++) if (fresh[i]) mark[i] = 1;
    }
    for (let r = 0; r < GH; r++) {
      for (let c = 0; c < GW; c++) {
        const i = r * GW + c;
        if (!mark[i]) continue;
        if (skip) {
          const u = c + 0.5 - OX, v = OY - r - 0.5;
          if (skip(u, v)) continue;
        }
        out[i] = 1;
      }
    }
  };

  /* ---------------- upper head: crest spikes, skull+snout silhouette, face, fangs ---------------- */
  // Crest: curved swept-back horns + flame-like mane spikes (broad bases tapering to sharp white tips).
  const crestTone = (t) => (t < 0.16 ? T_L : t < 0.45 ? T_P : T_W);
  curve(up, [6.5, 8.8], [-1.0, 13.5], [-8.5, 20.5], 3.0, 0.35, crestTone, false);     // main horn
  curve(up, [2.5, 10.0], [-5.0, 13.2], [-13.5, 17.0], 2.6, 0.32, crestTone, false);   // second horn
  curve(up, [-3.0, 10.0], [-9.0, 12.6], [-17.5, 13.8], 2.3, 0.3, crestTone, false);   // third horn
  curve(up, [-8.0, 6.5], [-14.0, 8.6], [-21.5, 8.0], 2.8, 0.33, crestTone, false);    // mane (upper)
  curve(up, [-9.5, 1.5], [-15.0, 2.0], [-21.5, -0.5], 2.7, 0.33, crestTone, false);   // mane (mid)
  curve(up, [-6.5, -3.6], [-11.0, -5.2], [-16.5, -8.2], 2.4, 0.32, crestTone, false); // mane (low)
  curve(up, [-2.4, -6.4], [-6.0, -7.6], [-9.6, -10.4], 1.8, 0.3, crestTone, false);   // cheek fin

  // One smooth cranium + snout silhouette with an upturned nose hook.
  poly(up, [[7.0, 9.2], [11.0, 8.6], [15.0, 7.2], [19.0, 5.9], [22.0, 5.4], [23.6, 6.0], [24.5, 5.2], [24.3, 4.0], [23.2, 3.2], [20.0, 2.4], [16.0, 1.6], [12.0, 0.8], [8.0, 0.0], [5.0, -1.8], [2.0, -3.2], [-2.0, -4.8], [-6.0, -4.2], [-9.0, -1.0], [-10.0, 3.0], [-8.0, 7.0], [-3.0, 9.5], [2.0, 10.0]], T_P, false);

  // White highlights (crown, brow, top of snout) — clipped inside the silhouette.
  ell(up, -1.2, 5.2, 6.4, 3.4, T_W, true);
  ell(up, 8.4, 6.9, 5.0, 2.0, T_W, true);
  poly(up, [[3.0, 9.2], [8.5, 8.0], [13.0, 6.4], [17.5, 5.3], [21.0, 4.9], [23.0, 5.3], [23.2, 4.6], [19.5, 4.2], [14.5, 4.8], [9.5, 5.8], [4.5, 6.8], [1.5, 7.4]], T_W, true);

  // Blue underside shading along the upper lip / palate edge.
  poly(up, [[7.0, -0.2], [12.0, 0.7], [16.5, 1.5], [20.4, 2.5], [23.0, 3.6], [22.4, 4.2], [18.6, 3.4], [13.6, 2.4], [9.0, 1.5], [5.8, 0.7]], T_L, true);
  poly(up, [[8.6, 0.5], [12.6, 1.2], [16.6, 1.9], [20.0, 2.8], [22.0, 3.7], [21.5, 4.0], [18.2, 3.2], [14.0, 2.4], [10.0, 1.6], [7.4, 0.9]], T_C, true);
  curve(up, [8.0, 0.1], [14.0, 1.2], [21.6, 3.0], 0.6, 0.35, () => T_B, true);

  // Cheek / neck feather fan sweeping back behind the eye (chunky strokes, clipped inside the skull).
  curve(up, [6.0, 3.4], [1.5, 1.2], [-3.6, -1.0], 1.6, 0.5, (t, q) => (q < 0.52 ? T_B : T_C), true);
  curve(up, [3.0, 6.2], [-1.5, 4.6], [-6.2, 2.6], 1.3, 0.45, (t, q) => (q < 0.45 ? T_C : T_L), true);
  curve(up, [5.6, 0.4], [1.2, -1.8], [-3.2, -3.8], 1.4, 0.45, (t, q) => (q < 0.5 ? T_B : T_C), true);
  curve(up, [-1.0, -0.2], [-4.6, -1.8], [-7.6, -3.6], 1.2, 0.45, () => T_C, true);
  curve(up, [10.0, 2.4], [14.0, 1.9], [18.6, 2.0], 0.85, 0.4, () => T_L, true);  // cheek streak toward snout base

  // Eye: dark rim, cyan iris, dark slit pupil, white glint (slanted downward toward the snout).
  ellRot(up, 10.8, 5.1, 3.2, 2.05, -0.18, T_OUT, true);
  ellRot(up, 10.2, 4.9, 2.0, 1.1, -0.18, T_C, true);
  ellRot(up, 11.5, 4.95, 0.75, 1.15, -0.28, T_OUT, true);
  ell(up, 9.2, 5.85, 1.05, 0.9, T_W, true);
  // Nostril + curled nose crease.
  ellRot(up, 21.2, 4.8, 0.75, 0.5, -0.2, T_OUT, true);
  curve(up, [19.5, 6.5], [23.0, 6.4], [24.2, 4.9], 0.4, 0.3, () => T_OUT, true);
  // Upper lip line.
  curve(up, [7.0, 0.0], [14.0, 1.2], [22.0, 3.0], 0.55, 0.45, () => T_OUT, true);
  // Upper fangs pointing down (bold front fang + shorter fang).
  triDn(up, 19.2, 3.6, 2.0, 7.6, T_W);
  triDn(up, 13.6, 2.6, 1.3, 4.6, T_W);

  /* ---------------- lower jaw (built closed under the upper jaw, rotated open at render time) ---------------- */
  poly(jw, [[5.0, -0.8], [12.0, 0.5], [19.0, 1.9], [22.4, 1.7], [23.4, 0.6], [22.2, -1.2], [16.0, -2.6], [9.0, -4.4], [3.0, -5.4], [-2.5, -5.2], [-6.2, -4.0], [-5.6, -2.4], [-2.6, -1.4]], T_P, false);
  poly(jw, [[5.0, -0.2], [12.0, 1.0], [18.8, 2.2], [22.0, 2.0], [21.6, 0.8], [15.0, -0.6], [8.0, -2.4], [4.0, -3.0]], T_W, true);
  poly(jw, [[2.0, -3.4], [8.0, -2.8], [14.5, -1.5], [20.6, -0.2], [21.6, -0.9], [15.0, -2.3], [7.0, -4.0], [1.0, -4.9]], T_C, true);
  poly(jw, [[2.8, -4.2], [8.5, -3.6], [15.0, -2.3], [20.2, -1.1], [20.6, -1.5], [15.6, -2.7], [8.5, -4.1], [3.0, -4.7]], T_B, true);
  // Small chin barbel swept back.
  curve(jw, [-2.0, -4.2], [-4.8, -5.0], [-8.0, -5.8], 1.8, 0.5, crestTone, false);
  // Lower fangs pointing up (rise into the mouth cavity once the jaw drops).
  triUp(jw, 16.8, -0.2, 1.45, 3.1, T_W);
  triUp(jw, 11.2, -0.5, 1.05, 2.1, T_W);

  // Single-ring outline (≈1.5px) for a clean hand-drawn contour.
  // The neck attachment zone on the back of the skull is left open so the head blends into the body.
  const neckSkip = (u, v) => u > -8.0 && u < -2.6 && v > -3.4 && v < 3.0;
  outline(up, upOut, 1, neckSkip);
  outline(jw, jwOut, 1, null);
  return { up, jw, upOut, jwOut };
}

let HEAD = null;

function sampleHead(gu, gv, jawAng) {
  if (!HEAD) HEAD = buildHead();
  const { up, jw, upOut, jwOut } = HEAD;
  // Upper head on top.
  let c = Math.floor(gu + OX), r = Math.floor(OY - gv);
  if (c >= 0 && c < GW && r >= 0 && r < GH) {
    const i = r * GW + c;
    if (upOut[i]) return T_OUT;
    if (up[i] > 0) return up[i];
  }
  // Lower jaw (inverse-rotate around the hinge).
  const ca = Math.cos(jawAng), sa = Math.sin(jawAng);
  const dx = gu - HINGE[0], dy = gv - HINGE[1];
  const ju = HINGE[0] + ca * dx - sa * dy, jv = HINGE[1] + sa * dx + ca * dy;
  c = Math.floor(ju + OX); r = Math.floor(OY - jv);
  if (c >= 0 && c < GW && r >= 0 && r < GH) {
    const i = r * GW + c;
    if (jwOut[i]) return T_OUT;
    if (jw[i] > 0) return jw[i];
  }
  // Dark mouth interior between the jaws.
  if (inPoly(gu, gv, CAVITY)) return T_K;
  return 0;
}

/* ------------------------------------------------------------------ module */
export const water_dragon_rise = {
  id: "water_dragon_rise", name: "水龙升腾", name_en: "Water Dragon Leap", layerDefaults: {},
  params: [
    { id: "rise_x", kind: "num", label: "破水点 X", label_en: "Rise X", default: -78, group: "", tip: "", advanced: false, unit: "px", scale: true, min: -140, max: -10, step: 0.01 },
    { id: "slam_x", kind: "num", label: "砸落点 X", label_en: "Slam X", default: 52, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 10, max: 110, step: 0.01 },
    { id: "coil_y", kind: "num", label: "盘旋中心高度", label_en: "Coil Height", default: 64, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 36, max: 110, step: 0.01 },
    { id: "coil_r", kind: "num", label: "盘旋半径", label_en: "Coil Radius", default: 40, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 20, max: 60, step: 0.01 },
    { id: "coil_k", kind: "num", label: "透视压扁比", label_en: "Perspective Ratio", default: 0.42, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.18, max: 0.7, step: 0.01 },
    { id: "coil_climb", kind: "num", label: "盘旋上升量", label_en: "Coil Climb", default: 40, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0, max: 80, step: 0.01 },
    { id: "length", kind: "num", label: "龙身长度", label_en: "Body Length", default: 142, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 40, max: 260, step: 0.01 },
    { id: "thickness", kind: "num", label: "龙身粗细", label_en: "Body Thickness", default: 12, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 3, max: 20, step: 0.01 },
    { id: "head", kind: "num", label: "龙头大小", label_en: "Head Size", default: 24, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 8, max: 40, step: 0.01 },
    { id: "undulate", kind: "num", label: "扭动幅度", label_en: "Undulate", default: 4, group: "", tip: "", advanced: false, unit: "px", scale: true, min: 0, max: 16, step: 0.01 },
    { id: "fin", kind: "num", label: "背鳍", label_en: "Dorsal Fins", default: 0.85, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1, step: 0.01 },
    { id: "glow", kind: "num", label: "微光", label_en: "Glow", default: 0.45, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1.2, step: 0.01 },
    { id: "loop_start", kind: "num", label: "开始盘旋", label_en: "Loop Start", default: 0.24, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.16, max: 0.42, step: 0.01 },
    { id: "loop_end", kind: "num", label: "盘旋结束", label_en: "Loop End", default: 0.59, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.44, max: 0.72, step: 0.01 },
    { id: "slam_time", kind: "num", label: "砸地时刻", label_en: "Slam At", default: 0.75, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.52, max: 0.88, step: 0.01 },
    { id: "splash", kind: "num", label: "水花强度", label_en: "Splash", default: 1.25, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0, max: 1.5, step: 0.01 },
  ],
  prepare(p, ctx, rng) {
    const R = p.coil_r, cy = p.coil_y, k = p.coil_k;
    // Horizontal coil viewed in perspective. q: 0..1 around one full turn around the vertical axis.
    const coilPos = (q) => {
      const a = PI + q * TAU;
      const z = Math.sin(a); // +1 near / front (lower, bigger, brighter) | -1 far / back (higher, smaller, dimmer)
      return { x: R * Math.cos(a), y: -(cy + p.coil_climb * q) + R * k * z, z };
    };
    const entry = coilPos(0); // (-R, -cy)
    const pts = [];
    const add = (x, y, z) => {
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) > 0.06) pts.push({ x, y, z: z || 0 });
    };
    const bez = (P0, P1, P2, P3, n) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t;
        add(
          u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0],
          u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1],
          P0[2] || 0
        );
      }
    };
    // 1) leap out of the water diagonally (45° up-right) and curve up to the coil entry (vertical tangent)
    bez([p.rise_x, 0, 0], [p.rise_x + 26, -cy * 0.36, 0], [entry.x, entry.y + 26, 0], [entry.x, entry.y, 0], 30);
    const loopStartIdx = pts.length - 1;
    // 2) one full horizontal circle around the vertical axis
    const nCoil = 76;
    for (let i = 1; i <= nCoil; i++) {
      const c = coilPos(i / nCoil);
      add(c.x, c.y, c.z);
    }
    const loopEndIdx = pts.length - 1;
    const exitP = pts[loopEndIdx];
    // 3) exit upward, arc over and dive steeply onto the slam point
    bez([exitP.x, exitP.y, 0], [exitP.x, exitP.y - 22, 0], [p.slam_x * 0.82, -(cy * 0.72), 0], [p.slam_x, 0, 0], 38);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const L = cum[cum.length - 1];
    const tLoopStart = cum[loopStartIdx] / L, tLoopEnd = cum[loopEndIdx] / L;
    const tLen = Math.min(0.76, Math.max(0.1, p.length / Math.max(1, L)));

    // crown splash jets (slam)
    const jets = [];
    const nj = 15;
    for (let i = 0; i < nj; i++) {
      const f = nj === 1 ? 0 : (i / (nj - 1)) * 2 - 1;
      jets.push({
        ang: f * 1.12 + (rng.randf() - 0.5) * 0.26,
        v: (130 + rng.randf() * 150) * ctx.scale,
        r: (2.0 + rng.randf() * 2.6) * ctx.scale,
        delay: Math.abs(f) * 0.03 + rng.randf() * 0.03,
        dx: (rng.randf() - 0.5) * 14 * ctx.scale,
      });
    }
    // eruption jets (leaping out of the water)
    const ej = [];
    for (let i = 0; i < 10; i++) {
      const f = (i / 9) * 2 - 1;
      ej.push({
        ang: f * 0.85 + (rng.randf() - 0.5) * 0.25,
        v: (95 + rng.randf() * 105) * ctx.scale,
        r: (1.5 + rng.randf() * 1.8) * ctx.scale,
        delay: rng.randf() * 0.03,
        dx: (rng.randf() - 0.5) * 10 * ctx.scale,
      });
    }
    if (!HEAD) HEAD = buildHead();
    return { pts, cum, L, tLoopStart, tLoopEnd, tLen, jets, ej };
  },
  render(buf, p, st, u, ctx) {
    const ox = ctx.ox, oy = ctx.oy, sc = ctx.scale;
    const W = ctx.w, H = ctx.h;
    const durSec = ctx.frames / 30;
    const clipY = Math.min(H - 1, Math.round(oy) + 2);
    const fi = Math.floor(u * ctx.frames);
    const holdF = Math.floor(fi / 2);

    // ---- clipped pixel primitives (nothing below the ground line) ----
    const pxDisc = (cx, cy, r, vc, ve, al) => {
      if (r <= 0 || al <= 0.005) return;
      const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(clipY, Math.ceil(cy + r));
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d > r) continue;
          buf.plot(x, y, clamp(vc + (ve - vc) * (d / r), 0.01, 1), al);
        }
      }
    };
    const pxCapsule = (ax, ay, bx, by, r0, r1, v0, v1, al) => {
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.ceil(len / Math.max(0.6, Math.min(r0, r1) * 0.65)));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const v = v0 + (v1 - v0) * t;
        pxDisc(ax + (bx - ax) * t, ay + (by - ay) * t, r0 + (r1 - r0) * t, v, v * 0.8, al);
      }
    };

    // ---- dorsal / "up" normal used by body, crest and head ----
    const upNormal = (tx, ty) => {
      if (ty < -0.65) return [ty, -tx];
      let nx = -ty, ny = tx;
      if (ny > 0) { nx = -nx; ny = -ny; }
      return [nx, ny];
    };

    // ---- ballistic water jets (eruption & slam crown) ----
    const drawJets = (baseX, jets, tau, G, alphaMul) => {
      if (tau <= 0) return;
      for (let j = 0; j < jets.length; j++) {
        const jt = jets[j];
        const tt = tau - jt.delay;
        if (tt <= 0 || tt > 0.66) continue;
        const sinA = Math.sin(jt.ang), cosA = Math.cos(jt.ang);
        const x = baseX + sinA * jt.v * 0.58 * tt + jt.dx;
        const y = oy - cosA * jt.v * tt + 0.5 * G * tt * tt;
        if (y > oy + 2) continue;
        const tp = Math.max(0, tt - 0.065);
        const xp = baseX + sinA * jt.v * 0.58 * tp + jt.dx;
        const yp = oy - cosA * jt.v * tp + 0.5 * G * tp * tp;
        const fade = clamp(alphaMul, 0, 1.5) * (1 - smoothstep(0.42, 0.62, tt));
        if (fade <= 0.02) continue;
        const rr = jt.r * (1 - 0.22 * Math.min(1, tt * 2));
        pxCapsule(xp, yp, x, y, rr * 0.78 + 0.7 * sc, rr + 0.7 * sc, 0.055, 0.05, fade);
        pxCapsule(xp, yp, x, y, rr * 0.78, rr, 0.6, 0.8, fade);
        pxDisc(x, y, rr * 1.22 + 0.4 * sc, 1.0, 0.72, fade);
      }
    };

    // ---- arc-length sampler over the precomputed polyline (screen-local coords, ground y=0) ----
    const sampleAt = (t) => {
      const pts = st.pts, cum = st.cum, n = pts.length;
      if (t <= 1) {
        if (t <= 0) {
          const a = pts[0], b = pts[1];
          const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          return { x: a.x, y: a.y, tx: (b.x - a.x) / L, ty: (b.y - a.y) / L, z: a.z };
        }
        const target = t * st.L;
        let lo = 0, hi = n - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= target) lo = mid; else hi = mid; }
        const a = pts[lo], b = pts[hi];
        const segL = cum[hi] - cum[lo] || 1;
        const f = (target - cum[lo]) / segL;
        const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx: (b.x - a.x) / L, ty: (b.y - a.y) / L, z: a.z + (b.z - a.z) * f };
      }
      const a = pts[n - 2], b = pts[n - 1];
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const tx = (b.x - a.x) / L, ty = (b.y - a.y) / L;
      const d = (t - 1) * st.L;
      return { x: b.x + tx * d, y: b.y + ty * d, tx, ty, z: 0 };
    };

    // ---- timeline: head progress along the path ----
    const lStart = p.loop_start, lEnd = p.loop_end, slam = p.slam_time;
    const tLS = st.tLoopStart, tLE = st.tLoopEnd;
    let hp = -1, openAmt = 0, showHead = false;
    if (u < 0.025) hp = -1;
    else if (u < lStart) {
      const pr = (u - 0.025) / (lStart - 0.025);
      hp = 0.02 + (tLS - 0.02) * easeOutCubic(pr);
      openAmt = 0.25 + 0.45 * pr;
      showHead = true;
    } else if (u < lEnd) {
      const pr = (u - lStart) / (lEnd - lStart);
      hp = tLS + (tLE - tLS) * easeInOut(pr);
      openAmt = 0.7 + 0.28 * Math.sin(pr * PI);
      showHead = true;
    } else if (u < slam) {
      const pr = (u - lEnd) / (slam - lEnd);
      hp = tLE + (1 - tLE) * Math.pow(pr, 1.7);
      openAmt = 0.95 - 0.3 * pr;
      showHead = true;
    } else {
      const q = (u - slam) / Math.max(0.001, 1 - slam);
      hp = 1.0 + Math.max(0.05, st.tLen * 1.15) * easeOutCubic(clamp(q * 2.2, 0, 1));
      openAmt = 0;
      showHead = false;
    }

    // ---- eruption splash where the dragon leaps out ----
    if (u < 0.3) drawJets(ox + p.rise_x, st.ej, u * durSec, 340 * sc, 1.0);

    // ---- dragon body (tail -> head), per-pixel pixel-art rasterisation into a local layer ----
    if (hp > 0) {
      const tailT = hp - st.tLen;
      const t0 = Math.max(0, tailT), t1 = Math.min(hp, 1.02);
      if (t1 > t0 + 0.004) {
        const N = 92;
        const segs = [];
        let sPx = 0, prevSeg = null;
        for (let i = 0; i < N; i++) {
          const t = t0 + (t1 - t0) * (i / (N - 1));
          const sm = sampleAt(t);
          const [nx, ny] = upNormal(sm.tx, sm.ty);
          const sb = clamp((hp - t) / st.tLen, 0, 1); // 0 = head, 1 = tail
          const env = Math.pow(Math.sin(PI * clamp(sb, 0, 1)), 0.85);
          const wave = Math.sin(sb * TAU * 1.1 + u * 22 + 0.8) * p.undulate * env * 0.7;
          const px = ox + sm.x + nx * wave, py = oy + sm.y + ny * wave;
          const z = sm.z || 0;
          const depth = 1 + 0.15 * z; // perspective size: near bigger, far smaller
          let rp;
          if (sb < 0.45) rp = 1.0 - 0.16 * (sb / 0.45);
          else rp = 0.84 * (1 - 0.78 * Math.pow((sb - 0.45) / 0.55, 1.15)) + 0.015;
          const rad = Math.max(0.9, p.thickness * depth * rp * (1 + 0.03 * Math.sin(sb * 24 - u * 20)));
          if (prevSeg) sPx += Math.hypot(px - prevSeg.px, py - prevSeg.py);
          const s = { px, py, nx, ny, tx: sm.tx, ty: sm.ty, rad, z, sb, sPx };
          segs.push(s);
          prevSeg = s;
        }

        // soft cyan halo like the classic sprite
        if (p.glow > 0) {
          for (let i = 5; i < segs.length; i += 7) {
            const s = segs[i];
            buf.glow(s.px, s.py, s.rad * 2.6, p.glow * 0.11 * (1 + 0.14 * s.z), 0.8, 1);
          }
        }

        const bVal = new Float32Array(W * H);
        const bFlag = new Uint8Array(W * H); // 0 empty | 1 spike | 2 body outline | 3 body fill | 4 head
        const stamp = (x, y, val, flag, mode) => {
          if (x < 0 || x >= W || y < 0 || y > clipY) return;
          const i = y * W + x;
          // mode 0 = overwrite always (body fill / head); 1 = only on empty or spike (body outline); 2 = only on empty (spike)
          if (mode === 0 || (mode === 1 && bFlag[i] < 2) || (mode === 2 && bFlag[i] === 0)) { bVal[i] = val; bFlag[i] = flag; }
        };

        // ---- body shading: white belly + pale cyan flanks + blue feather-scale strokes on the back ----
        const shadeIdx = (across, sPx2, sb, z) => {
          let idx = 7;
          if (across > 0.38) idx = 6;
          if (across > 0.74) idx = 5;
          if (across < -0.80) idx = 6;
          // main feather strokes (curved chevrons sweeping back across the dorsal half)
          const wob = 0.16 * Math.sin(sPx2 * 0.085 + u * 5.5);
          const period = 11.5 - 3.5 * smoothstep(0.55, 1.0, sb);
          const ph = frac(sPx2 / period - across * 1.0 + wob);
          if (across > -0.06 && ph < 0.46) {
            const core = 1 - Math.abs(ph - 0.23) / 0.23;
            const border = smoothstep(0.0, 0.22, across + 0.06) * (1 - smoothstep(0.86, 1.0, across));
            const st2 = core * border;
            if (st2 > 0.5) idx = Math.min(idx, 3);
            else if (st2 > 0.16) idx = Math.min(idx, 4);
          }
          // thinner secondary feather strokes
          if (across > 0.14 && across < 0.92) {
            const ph2 = frac(sPx2 / 5.6 - across * 0.5 + 0.37);
            if (ph2 < 0.24 && hash(sb * 37.3 + 1.7) > 0.2) idx = Math.min(idx, 4);
          }
          // sparse deep-blue accents near the dorsal edge
          if (across > 0.52 && frac(sPx2 / 13.0 + 0.3) < 0.17 && hash(sb * 91.7 + 3.3) > 0.5) idx = Math.min(idx, 2);
          // belly crease lines (faint cyan arcs)
          if (across < -0.2 && across > -0.82) {
            const ph3 = frac(sPx2 / 8.6 + across * 0.25 + 0.15);
            if (ph3 < 0.16 && hash(sb * 23.1 + holdF * 0.31) > 0.25) idx = Math.min(idx, 5);
          }
          // tail fades toward icy pale blue
          if (sb > 0.7) {
            const k2 = smoothstep(0.7, 1.0, sb);
            idx = Math.max(5, Math.min(idx, Math.round(7 - k2 * 2.2)));
          }
          // far side of the coil is a touch dimmer
          if (z < -0.15) idx = Math.max(3, idx - Math.round((-z - 0.15) * 1.7));
          return TONE(idx);
        };

        // ---- dorsal crest: a few mane spikes on the neck just behind the head ----
        const stampTri = (a, b, tip, outW, flag) => {
          const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], tip[0]) - outW - 1));
          const maxX = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], tip[0]) + outW + 1));
          const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], tip[1]) - outW - 1));
          const maxY = Math.min(clipY, Math.ceil(Math.max(a[1], b[1], tip[1]) + outW + 1));
          const bm = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          const ax = [tip[0] - bm[0], tip[1] - bm[1]];
          const al2 = Math.hypot(ax[0], ax[1]) || 1;
          const segDist = (px, py, p0, p1) => {
            const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
            const l2 = dx * dx + dy * dy || 1;
            const tt = clamp(((px - p0[0]) * dx + (py - p0[1]) * dy) / l2, 0, 1);
            return { d: Math.hypot(px - p0[0] - dx * tt, py - p0[1] - dy * tt), tt };
          };
          for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
              const px = x + 0.5, py = y + 0.5;
              const ins = inPoly(px, py, [a, b, tip]);
              if (!ins) {
                let md = 1e9;
                for (const [p0, p1] of [[a, b], [b, tip], [tip, a]]) md = Math.min(md, segDist(px, py, p0, p1).d);
                if (md <= outW) stamp(x, y, T_OUT, flag, 2);
                continue;
              }
              const h = clamp(((px - bm[0]) * ax[0] + (py - bm[1]) * ax[1]) / (al2 * al2), 0, 1);
              stamp(x, y, TONE(h < 0.24 ? 5 : h < 0.55 ? 6 : 7), flag, 2);
            }
          }
        };
        if (p.fin > 0) {
          const maneSpec = [[0.055, 1.15, 0.85], [0.115, 0.95, 0.7], [0.18, 0.75, 0.58]];
          for (const [sbT, lenK, widK] of maneSpec) {
            let bi = -1, bd = 1e9;
            for (let i = 0; i < segs.length; i++) { const dd = Math.abs(segs[i].sb - sbT); if (dd < bd) { bd = dd; bi = i; } }
            if (bi < 0) continue;
            const s = segs[bi];
            const fh = (s.rad * lenK + 2.2 * sc) * p.fin;
            const b0 = [s.px + s.nx * s.rad * 0.42 - s.tx * s.rad * widK, s.py + s.ny * s.rad * 0.42 - s.ty * s.rad * widK];
            const b1 = [s.px + s.nx * s.rad * 0.42 + s.tx * s.rad * widK * 0.45, s.py + s.ny * s.rad * 0.42 + s.ty * s.rad * widK * 0.45];
            const tip = [s.px + s.nx * (s.rad + fh) - s.tx * (fh * 0.9 + s.rad * 0.25), s.py + s.ny * (s.rad + fh) - s.ty * (fh * 0.9 + s.rad * 0.25)];
            stampTri(b0, b1, tip, 1.1 * sc, 1);
          }
        }

        // ---- stamp the body tube (tail -> head): dark outline ring + shaded fill ----
        const outW = 1.45 * sc;
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          const R = s.rad + outW;
          const x0 = Math.max(0, Math.floor(s.px - R)), x1 = Math.min(W - 1, Math.ceil(s.px + R));
          const y0 = Math.max(0, Math.floor(s.py - R)), y1 = Math.min(clipY, Math.ceil(s.py + R));
          const rad2 = s.rad * s.rad, R2 = R * R;
          for (let y = y0; y <= y1; y++) {
            const dy = y + 0.5 - s.py;
            for (let x = x0; x <= x1; x++) {
              const dx = x + 0.5 - s.px;
              const d2 = dx * dx + dy * dy;
              if (d2 > R2) continue;
              if (d2 <= rad2) {
                const across = (dx * s.nx + dy * s.ny) / s.rad;
                stamp(x, y, shadeIdx(clamp(across, -1, 1), s.sPx, s.sb, s.z), 3, 0);
              } else {
                stamp(x, y, T_OUT, 2, 1);
              }
            }
          }
        }

        // ---- dragon head (pixel-grid stamp rotated onto the tangent) ----
        if (showHead && hp <= 0.995) {
          const hsm = sampleAt(hp);
          let tx = hsm.tx, ty = hsm.ty;
          // when climbing steeply, pitch the head toward the up-right turning direction so the snout leads the motion
          const climbAmt = clamp((-ty - 0.55) / 0.45, 0, 1);
          if (climbAmt > 0) {
            const w = climbAmt * 0.75;
            const bx = tx * (1 - w) + 0.7 * w, by = ty * (1 - w) - 0.7 * w;
            const bl = Math.hypot(bx, by) || 1;
            tx = bx / bl; ty = by / bl;
          }
          const [nx, ny] = upNormal(tx, ty);
          const hx = ox + hsm.x, hy = oy + hsm.y;
          const hs = p.head;
          const cell = hs / 17;
          const jawAng = 0.05 + 0.40 * openAmt;
          const ext = Math.ceil(hs * 3.1) + 4;
          const hx0 = Math.max(0, Math.floor(hx - ext)), hx1 = Math.min(W - 1, Math.ceil(hx + ext));
          const hy0 = Math.max(0, Math.floor(hy - ext)), hy1 = Math.min(clipY, Math.ceil(hy + ext));
          for (let y = hy0; y <= hy1; y++) {
            const dy = y + 0.5 - hy;
            for (let x = hx0; x <= hx1; x++) {
              const dx = x + 0.5 - hx;
              const lx = dx * tx + dy * ty;
              const ly = dx * nx + dy * ny;
              const gu = lx / cell, gv = ly / cell;
              if (gu < -OX - 3 || gu > GW - OX + 3 || gv < -(GH - OY) - 3 || gv > OY + 3) continue;
              const val = sampleHead(gu, gv, jawAng);
              if (val > 0) { bVal[y * W + x] = val; bFlag[y * W + x] = 4; }
            }
          }
          // short whiskers from the snout (two segments, wiggling)
          const P = (lu, lv) => [hx + (lu * tx + lv * nx) * cell, hy + (lu * ty + lv * ny) * cell];
          const stampCapsule = (a, b, r0, r1, val, mode, flag) => {
            const rm = Math.max(r0, r1);
            const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - rm - 1)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + rm + 1));
            const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - rm - 1)), y1 = Math.min(clipY, Math.ceil(Math.max(a[1], b[1]) + rm + 1));
            const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
            for (let y = y0; y <= y1; y++) {
              for (let x = x0; x <= x1; x++) {
                const px = x + 0.5 - a[0], py = y + 0.5 - a[1];
                const tt = clamp((px * dx + py * dy) / l2, 0, 1);
                const rr = r0 + (r1 - r0) * tt;
                if (Math.hypot(px - dx * tt, py - dy * tt) <= rr) stamp(x, y, val, flag, mode);
              }
            }
          };
          const wig = Math.sin(u * 26) * 0.28;
          let pv = [20.6, -0.9];
          const wpts = [P(22.2, -1.35 + wig * 0.6), P(23.4, -2.35 + wig), P(23.0, -3.5 + wig * 1.5)];
          const wv = [T_P, T_W, T_C];
          const wr = [0.95, 0.7, 0.45];
          for (let k2 = 0; k2 < wpts.length; k2++) {
            const cw = wpts[k2];
            const pp = [hx + (pv[0] * tx + pv[1] * nx) * cell, hy + (pv[0] * ty + pv[1] * ny) * cell];
            stampCapsule(pp, cw, (wr[k2] + 0.9) * cell * 0.5, (wr[k2] + 0.9) * cell * 0.42, T_OUT, 2, 4);
            stampCapsule(pp, cw, wr[k2] * cell * 0.5, wr[k2] * cell * 0.4, wv[k2], 0, 4);
            pv = [22.2 + k2 * 0.6, -1.35 - k2 * 1.0 + wig * (k2 + 1)];
          }
        }

        // ---- flush the rasterised dragon layer to the Forge buffer ----
        for (let y = 0; y <= clipY; y++) {
          const row = y * W;
          for (let x = 0; x < W; x++) {
            const i = row + x;
            if (bVal[i] > 0) buf.plot(x, y, bVal[i], 1);
          }
        }
      }
    }

    // ---- crown splash where the dragon slams into the ground ----
    if (u >= slam && p.splash > 0) {
      const tau = (u - slam) * durSec;
      if (tau < 0.62) drawJets(ox + p.slam_x, st.jets, tau, 430 * sc, Math.min(1.35, p.splash));
    }
    return 1;
  },
};

export default { water_dragon_rise };
