/* NarutoTactics - pixel UI drawing helpers */
(function (root) {
  'use strict';

  const C = {
    ink: '#0a0c16', bg: '#0d1122', panel: '#151a30', panel2: '#1e2542', panel3: '#283255',
    line: '#3a466e', lineLight: '#5a6a9c',
    gold: '#ffc857', goldDark: '#a06a24', goldLight: '#ffe9a8',
    text: '#f4eedc', muted: '#9aa6c4', dim: '#6b7696',
    ally: '#4fc3ff', enemy: '#ff5d5d', green: '#6fe08a', red: '#ff6b6b', blue: '#5aa9ff',
    orange: '#ff9a3c', purple: '#b97cff', pink: '#ff8fb5', cyan: '#7fe0ff', white: '#ffffff',
  };

  const Gfx = {
    C,
    FONT: "'Zpix', 'Microsoft YaHei', 'SimHei', monospace",

    hexA: function (hex, a) {
      if (!hex) return 'rgba(0,0,0,' + a + ')';
      if (hex[0] !== '#') return hex;
      let h = hex.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    },

    font: function (size, weight) {
      // Zpix is a bitmap-style font: 12/24/36/48 are its native sizes
      return (weight || 'normal') + ' ' + size + 'px ' + this.FONT;
    },

    /* text with optional pixel shadow / outline. align: left|center|right; baseline: top|middle|bottom|alphabetic */
    text: function (ctx, str, x, y, opts) {
      opts = opts || {};
      const size = opts.size || 16;
      const color = opts.color || C.text;
      const align = opts.align || 'left';
      const baseline = opts.baseline || 'top';
      ctx.save();
      ctx.font = this.font(size, opts.weight);
      ctx.textAlign = align;
      ctx.textBaseline = baseline;
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      const lh = opts.lh || Math.round(size * 1.38);
      const lines = Array.isArray(str) ? str : String(str).split('\n');
      for (let i = 0; i < lines.length; i++) {
        const ly = y + i * lh;
        if (opts.stroke) {
          ctx.lineWidth = opts.strokeWidth || 2;
          ctx.strokeStyle = opts.stroke;
          ctx.lineJoin = 'round';
          ctx.strokeText(lines[i], x, ly);
        }
        if (opts.shadow !== false) {
          ctx.fillStyle = opts.shadow || 'rgba(6,8,18,0.85)';
          const off = opts.shadowOff == null ? Math.max(2, Math.round(size / 9)) : opts.shadowOff;
          ctx.fillText(lines[i], x + off, ly + off);
        }
        ctx.fillStyle = color;
        ctx.fillText(lines[i], x, ly);
      }
      ctx.restore();
      return lines.length * lh;
    },

    /* wrap CJK/mixed text to a pixel width, returns array of lines */
    wrap: function (ctx, str, maxWidth, size) {
      ctx.save();
      ctx.font = this.font(size || 16);
      const out = [];
      String(str).split('\n').forEach(par => {
        let line = '';
        for (const ch of par) {
          if (ctx.measureText(line + ch).width > maxWidth && line.length) {
            out.push(line); line = ch;
          } else line += ch;
        }
        out.push(line);
      });
      ctx.restore();
      return out;
    },

    measure: function (ctx, str, size) {
      ctx.save(); ctx.font = this.font(size || 16);
      const w = ctx.measureText(String(str)).width; ctx.restore(); return w;
    },

    rect: function (ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },

    /* cut-corner (pixel octagon) path */
    octPath: function (ctx, x, y, w, h, cut) {
      cut = Math.min(cut == null ? 6 : cut, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + cut, y); ctx.lineTo(x + w - cut, y); ctx.lineTo(x + w, y + cut);
      ctx.lineTo(x + w, y + h - cut); ctx.lineTo(x + w - cut, y + h); ctx.lineTo(x + cut, y + h);
      ctx.lineTo(x, y + h - cut); ctx.lineTo(x, y + cut); ctx.closePath();
    },

    /* pixel panel with cut corners, double border, drop shadow */
    panel: function (ctx, x, y, w, h, opts) {
      opts = opts || {};
      const accent = opts.border || C.gold;
      const fill = opts.fill || C.panel;
      const cut = opts.cut == null ? 6 : opts.cut;
      if (opts.shadow !== false) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        this.octPath(ctx, x + 4, y + 4, w, h, cut); ctx.fill();
      }
      ctx.fillStyle = opts.outer || '#0a0d1a';
      this.octPath(ctx, x, y, w, h, cut); ctx.fill();
      ctx.fillStyle = accent;
      this.octPath(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(0, cut - 1)); ctx.fill();
      ctx.fillStyle = opts.inner || '#0e1224';
      this.octPath(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(0, cut - 2)); ctx.fill();
      ctx.fillStyle = fill;
      this.octPath(ctx, x + 5, y + 5, w - 10, h - 10, Math.max(0, cut - 3)); ctx.fill();
      if (opts.highlight !== false) {
        ctx.fillStyle = 'rgba(255,255,255,0.055)';
        ctx.fillRect(x + cut + 2, y + 6, w - cut * 2 - 4, 2);
      }
      if (opts.topLine) {
        ctx.fillStyle = opts.topLineColor || accent;
        ctx.fillRect(x + cut + 2, y + 2, w - cut * 2 - 4, 2);
      }
    },

    /* button: returns true when disabled */
    button: function (ctx, r, label, opts) {
      opts = opts || {};
      const hover = opts.hover, active = opts.active, disabled = opts.disabled;
      const base = opts.color || C.gold;
      const sub = opts.sub;
      const cut = opts.cut == null ? 5 : opts.cut;
      const x = r.x, y = r.y + (opts.pressed ? 2 : 0), w = r.w, h = r.h;
      ctx.save();
      if (disabled) ctx.globalAlpha = 0.45;
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      this.octPath(ctx, x, r.y + 4, w, h, cut); ctx.fill();
      // outer
      ctx.fillStyle = active ? '#fff6d8' : (hover ? '#fff0c0' : '#080b16');
      this.octPath(ctx, x, y, w, h, cut); ctx.fill();
      // border
      ctx.fillStyle = active ? base : (hover ? base : this.darken(base, 0.55));
      this.octPath(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(0, cut - 1)); ctx.fill();
      // fill
      const f1 = active ? this.lighten(base, 0.12) : (hover ? this.lighten(base, 0.22) : this.darken(base, 0.62));
      ctx.fillStyle = opts.fill || f1;
      this.octPath(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(0, cut - 2)); ctx.fill();
      // top gloss
      ctx.fillStyle = 'rgba(255,255,255,' + (hover || active ? 0.22 : 0.10) + ')';
      ctx.fillRect(x + cut + 2, y + 5, w - cut * 2 - 4, 2);
      if (opts.glow) {
        ctx.fillStyle = this.hexA(base, 0.35);
        ctx.fillRect(x - 2, y + h, w + 4, 3);
      }
      if (label) {
        const ly = sub ? y + h / 2 - 10 : y + h / 2 + 1;
        this.text(ctx, label, x + w / 2, ly, {
          size: opts.size || 24, color: disabled ? '#a7adc2' : (opts.textColor || (active ? '#1c1206' : (hover ? '#1c1206' : '#fff8e6'))),
          align: 'center', baseline: 'middle', shadow: !(hover || active) && !opts.noShadow ? 'rgba(0,0,0,0.8)' : false,
        });
        if (sub) this.text(ctx, sub, x + w / 2, y + h / 2 + 12, { size: 12, color: active || hover ? '#3a2608' : '#d8d2c2', align: 'center', baseline: 'middle', shadow: false });
      }
      ctx.restore();
      return !!disabled;
    },

    darken: function (hex, f) {
      const n = parseInt(hex.slice(1), 16);
      const r = Math.round(((n >> 16) & 255) * (1 - f)), g = Math.round(((n >> 8) & 255) * (1 - f)), b = Math.round((n & 255) * (1 - f));
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    },
    lighten: function (hex, f) {
      const n = parseInt(hex.slice(1), 16);
      const r = Math.min(255, Math.round(((n >> 16) & 255) + 255 * f)), g = Math.min(255, Math.round(((n >> 8) & 255) + 255 * f)), b = Math.min(255, Math.round((n & 255) + 255 * f));
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    },

    hit: function (r, x, y) { return x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h; },

    /* bar with pixel border */
    bar: function (ctx, x, y, w, h, pct, color, opts) {
      opts = opts || {};
      pct = Math.max(0, Math.min(1, pct));
      ctx.fillStyle = opts.bg || '#0a0d18'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = opts.border || '#3a466e'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = opts.track || '#1b2338'; ctx.fillRect(x, y, w, h);
      const fw = Math.round(w * pct);
      if (fw > 0) {
        ctx.fillStyle = color; ctx.fillRect(x, y, fw, h);
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, y, fw, Math.max(1, Math.floor(h / 3)));
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, y + h - Math.max(1, Math.floor(h / 3)), fw, Math.max(1, Math.floor(h / 3)));
      }
      if (opts.marker != null) {
        const mx = x + Math.round(w * Math.max(0, Math.min(1, opts.marker)));
        ctx.fillStyle = opts.markerColor || '#ffffff'; ctx.fillRect(mx - 1, y - 3, 2, h + 6);
      }
    },

    /* small chip/tag */
    chip: function (ctx, text, x, y, opts) {
      opts = opts || {};
      const size = opts.size || 12;
      const padX = opts.padX == null ? 6 : opts.padX;
      const h = opts.h || (size + 8);
      const w = opts.w || (Math.ceil(this.measure(ctx, text, size)) + padX * 2);
      ctx.save();
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      ctx.fillStyle = opts.bg || this.hexA(opts.color || C.gold, 0.22);
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = opts.color || C.gold;
      ctx.fillRect(x, y, 2, h);
      ctx.fillRect(x, y + h - 1, w, 1);
      this.text(ctx, text, x + padX + 1, y + h / 2 + 1, { size, color: opts.textColor || opts.color || C.text, baseline: 'middle', shadow: false });
      ctx.restore();
      return w;
    },

    brackets: function (ctx, x, y, w, h, color, len, lw) {
      len = len || 10; lw = lw || 3;
      ctx.fillStyle = color;
      // 4 corners
      ctx.fillRect(x, y, len, lw); ctx.fillRect(x, y, lw, len);
      ctx.fillRect(x + w - len, y, len, lw); ctx.fillRect(x + w - lw, y, lw, len);
      ctx.fillRect(x, y + h - lw, len, lw); ctx.fillRect(x, y + h - len, lw, len);
      ctx.fillRect(x + w - len, y + h - lw, len, lw); ctx.fillRect(x + w - lw, y + h - len, lw, len);
    },

    /* draw a frame from a horizontal strip image, fit into (x,y,w,h) box, centered horizontally */
    drawFrameBox: function (ctx, img, meta, frame, x, y, w, h, opts) {
      if (!img) return;
      opts = opts || {};
      const f = Math.max(0, Math.min(meta.n - 1, frame | 0));
      const sx = f * meta.w;
      ctx.save();
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      ctx.imageSmoothingEnabled = !!opts.smooth;
      if (opts.blend) ctx.globalCompositeOperation = opts.blend;
      if (opts.flip) {
        ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.translate(-(x + w / 2), 0);
      }
      ctx.drawImage(img, sx, 0, meta.w, meta.h, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      ctx.restore();
    },

    /* draw strip frame with bottom-center anchor at (cx, baseY), scaled by sc (nearest-neighbour) */
    drawSprite: function (ctx, name, frameFloat, cx, baseY, sc, opts) {
      opts = opts || {};
      const meta = ASSET_META[name];
      const img = Assets.get((meta && meta.dir === 'fx' ? 'fx:' : 'unit:') + name);
      if (!meta || !img) return { w: 40 * sc, h: 50 * sc };
      const f = meta.n > 1 ? (Math.floor(frameFloat) % meta.n + meta.n) % meta.n : 0;
      const w = Math.round(meta.w * sc), h = Math.round(meta.h * sc);
      const dx = Math.round(cx - w / 2), dy = Math.round(baseY - h) + (opts.offY || 0);
      ctx.save();
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      ctx.imageSmoothingEnabled = false;
      if (opts.flip) {
        ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0);
      }
      if (opts.silhouette) {
        // not used currently
      }
      ctx.drawImage(img, f * meta.w, 0, meta.w, meta.h, dx, dy, w, h);
      ctx.restore();
      return { w, h, dx, dy };
    },

    /* cover-fit image inside rect (like CSS object-fit: cover), focusY 0..1 */
    cover: function (ctx, img, x, y, w, h, focusX, focusY) {
      if (!img) return;
      const iw = img.width, ih = img.height;
      const s = Math.max(w / iw, h / ih);
      const sw = w / s, sh = h / s;
      const sx = (iw - sw) * (focusX == null ? 0.5 : focusX);
      const sy = (ih - sh) * (focusY == null ? 0.3 : focusY);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
      ctx.restore();
    },

    /* drifting pixel leaves / embers for ambience */
    leaves: function (ctx, t, x, y, w, h, colors, count, opts) {
      opts = opts || {};
      const seedBase = opts.seed || 7;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const r = (n) => { const s = Math.sin((i + 1) * 12.9898 + seedBase) * 43758.5453; return s - Math.floor(s); };
        const sp = (opts.speed || 1) * (14 + r(2) * 26);
        const px = x + ((r(3) * w + t * sp * 1.4 * (opts.drift == null ? 1 : opts.drift) + Math.sin(t * 0.7 + i) * 16) % w + w) % w;
        const py = y + ((r(4) * h + t * sp) % h);
        const s = 2 + Math.floor(r(5) * 3);
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = (opts.alpha || 0.7) * (0.55 + 0.45 * Math.sin(t * 2 + i));
        if (opts.pixel) {
          ctx.fillRect(Math.round(px), Math.round(py), s, s);
        } else {
          // tiny leaf: 2 blocks
          ctx.fillRect(Math.round(px), Math.round(py), s + 2, s);
          ctx.fillRect(Math.round(px + 1), Math.round(py) - 1, s, s + 2);
        }
      }
      ctx.restore();
    },

    /* soft vignette */
    vignette: function (ctx, x, y, w, h, strength) {
      const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.35, x + w / 2, y + h / 2, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,' + (strength == null ? 0.5 : strength) + ')');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    },

    /* decorative Japanese-style corner ornament for title panels */
    ornament: function (ctx, x, y, size, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, size, 2); ctx.fillRect(x, y, 2, size);
      ctx.fillRect(x + 4, y + 4, size - 8, 2); ctx.fillRect(x + 4, y + 4, 2, size - 8);
    },
  };

  root.Gfx = Gfx;
})(window);
