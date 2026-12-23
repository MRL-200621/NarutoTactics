// Tileable sand-covered ground (64x64 loop): periodic dune waves + ripples + drifting grains
const TAU = Math.PI * 2;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const sand_tile = {
  id: "sand_tile", name: "沙地覆盖", name_en: "Sand Tile", layerDefaults: {},
  params: [
    { id: "contrast", kind: "num", label: "纹理对比", label_en: "Contrast", default: 1, group: "", tip: "", advanced: false, unit: "", scale: false, min: 0.2, max: 2, step: 0.01 },
  ],
  prepare() { return {}; },
  render(buf, p, st, u, ctx) {
    const W = buf.w, H = buf.h;
    const phase = u * TAU;
    const c = p.contrast;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = x / W, ny = y / H;
        // periodic dune bands (seamless across tile edges)
        const d1 = Math.sin(TAU * (nx * 2 + ny * 1) + Math.sin(TAU * ny + phase) * 0.55 + phase * 0.5);
        const d2 = Math.sin(TAU * (nx * 3 - ny * 2) - phase * 0.35 + 1.7);
        const dune = 0.5 + 0.31 * d1 + 0.19 * d2;
        // periodic ripple ridges
        const r = Math.sin(TAU * (nx * 4 + ny * 3) + Math.sin(TAU * (nx - ny) + phase * 0.8) * 0.8 + phase);
        const grain = hash(x * 1.37 + y * 7.13 + Math.floor((u * 8) % 8) * 2.1) - 0.5;
        let val = 0.44 + (dune - 0.5) * 0.42 * c + grain * 0.09;
        if (r > 0.82) val += 0.17 * c;
        else if (r < -0.84) val -= 0.12 * c;
        // subtle corner/edge darkening so each tile reads as a little dune mound without seams
        const ex = Math.min(nx, 1 - nx), ey = Math.min(ny, 1 - ny);
        const edge = Math.min(ex * W, ey * H);
        if (edge < 5) val -= (5 - edge) * 0.016;
        val = Math.max(0.10, Math.min(0.96, val));
        buf.plot(x, y, val, 0.96);
      }
    }
    // drifting bright sand sparkles
    for (let k = 0; k < 9; k++) {
      const px = ((hash(k * 2.1) * W + u * (2 + (k % 3))) % W + W) % W;
      const py = ((hash(k * 4.7 + 3) * H + Math.sin(phase + k * 1.3) * 1.5) % H + H) % H;
      const tw = 0.5 + 0.5 * Math.sin(phase * 2 + k * 2.2);
      buf.disc(Math.round(px), Math.round(py), 1.1, 0.98, 0.86, 0.35 + 0.45 * tw);
    }
    return 0.95;
  },
};
export default { sand_tile };
