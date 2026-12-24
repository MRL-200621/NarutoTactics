# -*- coding: utf-8 -*-
"""main.js：6 章存档迁移（旧 id5 屋顶后篇 → 新 id6、前篇 id5；version 2）+ 章节选择 3×2 卡片布局。"""
import io

P = 'D:/NarutoTactics/js/main.js'
s = io.open(P, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:120]
    s = s.replace(a, b, 1)


rep("    save: { unlocked: 1, cleared: [], bgm: true, sfx: true, sasukeSkin: 'default' },",
    "    save: { unlocked: 1, cleared: [], bgm: true, sfx: true, sasukeSkin: 'default', version: 2 },", 'save version')

old_load = """            // 第五章更新后的旧存档迁移：已通关第四章（cleared 含 4）的玩家直接解锁第五章「木叶崩溃」
            if (this.save.cleared.includes(4)) this.save.unlocked = Math.max(this.save.unlocked, Math.min(CHAPTERS.length, 5));
            // 黑装束皮肤：通关第四章（cleared 含 4）后解锁；旧存档/未解锁时强制回到原色
            this.save.sasukeSkin = (s.sasukeSkin === 'black' && this.save.cleared.includes(4)) ? 'black' : 'default';"""
new_load = """            // 存档版本迁移（v2 · 木叶崩溃分前/后篇）：
            // 旧版 id5 = 屋顶决战（现改为 id6「木叶崩溃 · 后篇」）；新版 id5 = 「木叶崩溃 · 前篇」（森林追击）
            const ver = parseInt(s.version, 10) || 0;
            let migrated = false;
            if (ver < 2) {
              if (this.save.cleared.includes(5)) {
                this.save.cleared = this.save.cleared.map(x => (x === 5 ? 6 : x));
                this.save.unlocked = Math.max(this.save.unlocked, Math.min(CHAPTERS.length, 6));
              }
              this.save.version = 2;
              migrated = true;
            }
            // 已通关第四章（cleared 含 4）的玩家直接解锁第五章「木叶崩溃 · 前篇」
            if (this.save.cleared.includes(4)) this.save.unlocked = Math.max(this.save.unlocked, Math.min(CHAPTERS.length, 5));
            // 黑装束皮肤：通关第四章（cleared 含 4）后解锁；旧存档/未解锁时强制回到原色
            this.save.sasukeSkin = (s.sasukeSkin === 'black' && this.save.cleared.includes(4)) ? 'black' : 'default';
            if (migrated) this.persist();"""
rep(old_load, new_load, 'loadSave migration')

# Replace drawSelect function
i0 = s.index('    drawSelect: function (ctx, now, t) {')
i1 = s.index('    /* ================================================================ RENDER: STORY */', i0)
new_select = r'''    drawSelect: function (ctx, now, t) {
      this.sceneButtons = [];
      const bg = Assets.get('bg_story');
      if (bg) Gfx.cover(ctx, bg, 0, 0, W, H, 0.5, 0.4);
      ctx.fillStyle = 'rgba(6,8,18,0.72)'; ctx.fillRect(0, 0, W, H);
      Gfx.leaves(ctx, t, 0, 0, W, H, ['#ff9a4c', '#ffcf6a', '#c9503a'], 14, { seed: 11, alpha: 0.45, speed: 0.5 });
      Gfx.text(ctx, '章 节 选 择', 52, 34, { size: 36, color: C.gold, stroke: '#0a0c16', strokeWidth: 5 });
      Gfx.text(ctx, '选择要出击的章节 · 已通关的章节可重复挑战', 54, 84, { size: 16, color: C.muted });
      const back = { x: 1082, y: 40, w: 158, h: 46 };
      Gfx.button(ctx, back, '返回标题', { color: '#9fb2d8', hover: Gfx.hit(back, this.mouse.x, this.mouse.y), size: 16 });
      this.sceneButtons.push({ rect: back, action: 'backTitle' });
      this.drawSkinToggle(ctx, { x: 844, y: 40, w: 228, h: 46 });
      // 6 章起采用 3×2 网格卡片（每张 381×264），4 章以内仍单行 372 宽
      const nCh = CHAPTERS.length;
      const cols = nCh >= 5 ? 3 : nCh;
      const rows = Math.ceil(nCh / cols);
      const gapX = cols >= 3 ? 18 : 34;
      const gapY = 14;
      const cw = cols >= 3 ? Math.floor((W - 112 - gapX * (cols - 1)) / cols) : 372;
      const ch = rows >= 2 ? 264 : 520;
      const totalH = rows * ch + Math.max(0, rows - 1) * gapY;
      const baseY = rows >= 2 ? Math.round(130 + (560 - totalH) / 2) : 136;
      for (let i = 0; i < nCh; i++) {
        const c = CHAPTERS[i];
        const r = Math.floor(i / cols), col = i % cols;
        const rowCount = (r === rows - 1 && nCh % cols) ? (nCh % cols) : cols;
        const rowW = rowCount * cw + Math.max(0, rowCount - 1) * gapX;
        const rowX = Math.round((W - rowW) / 2);
        const cx = rowX + col * (cw + gapX);
        const cy = baseY + r * (ch + gapY);
        const unlocked = i < this.save.unlocked;
        const cleared = this.save.cleared.includes(c.id);
        const hov = unlocked && this.mouse.x >= cx && this.mouse.x <= cx + cw && this.mouse.y >= cy && this.mouse.y <= cy + ch;
        const oy = hov ? -4 : 0;
        Gfx.panel(ctx, cx, cy + oy, cw, ch, { border: unlocked ? (hov ? '#ffe08a' : C.goldDark) : '#3a4468', fill: unlocked ? '#161c34' : '#111524', cut: 10 });
        const numW = Gfx.chip(ctx, c.numeral, cx + 16, cy + 12 + oy, { color: unlocked ? C.gold : C.dim, size: 12 });
        if (unlocked && cleared) Gfx.chip(ctx, '★ 已通关', cx + 16 + numW + 5, cy + 12 + oy, { color: C.green, size: 10, h: 19 });
        let stars = '';
        for (let st = 0; st < 3; st++) stars += st < c.difficulty ? '★' : '☆';
        Gfx.text(ctx, stars, cx + cw - 16, cy + 13 + oy, { size: 14, color: unlocked ? '#ffb347' : C.dim, align: 'right' });
        Gfx.text(ctx, c.name, cx + 16, cy + 38 + oy, { size: 26, color: unlocked ? C.text : '#7a84a0', stroke: 'rgba(0,0,0,0.6)', strokeWidth: 3 });
        Gfx.text(ctx, c.subtitle, cx + 16, cy + 73 + oy, { size: 12, color: unlocked ? C.goldLight : C.dim, shadow: false });
        if (!unlocked) {
          ctx.fillStyle = 'rgba(8,10,22,0.975)';
          Gfx.octPath(ctx, cx + 7, cy + 7 + oy, cw - 14, ch - 14, 8); ctx.fill();
          Gfx.chip(ctx, c.numeral, cx + 16, cy + 12 + oy, { color: C.dim, size: 12 });
          Gfx.text(ctx, c.name, cx + 16, cy + 40 + oy, { size: 26, color: '#5f6a88', stroke: 'rgba(0,0,0,0.6)', strokeWidth: 3 });
          const lx = cx + cw / 2, ly = cy + 112 + oy;
          ctx.save();
          ctx.strokeStyle = '#7a86a6'; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(lx, ly, 18, Math.PI, 0); ctx.stroke();
          Gfx.rect(ctx, lx - 28, ly - 3, 56, 44, '#070a14');
          Gfx.rect(ctx, lx - 25, ly, 50, 38, '#7a86a6');
          Gfx.rect(ctx, lx - 25, ly, 50, 5, '#a9b4cc');
          Gfx.rect(ctx, lx - 4, ly + 12, 8, 15, '#1a2136');
          Gfx.rect(ctx, lx - 7, ly + 17, 14, 6, '#1a2136');
          ctx.restore();
          Gfx.text(ctx, '未 解 锁', lx, ly + 64, { size: 20, color: '#c8c2b0', align: 'center' });
          Gfx.text(ctx, '通关上一章后解锁', lx, ly + 92, { size: 12, color: C.muted, align: 'center', shadow: false });
          continue;
        }
        // 缩略图（12×7 格）+ 简介
        const ms = 9, mmW = 12 * ms, mmH = 7 * ms;
        Gfx.rect(ctx, cx + 13, cy + 96 + oy, mmW + 6, mmH + 6, '#060812');
        Gfx.rect(ctx, cx + 14, cy + 97 + oy, mmW + 4, mmH + 4, C.goldDark);
        this.drawMiniMap(ctx, c, cx + 16, cy + 99 + oy, ms, 7);
        const descX = cx + 146;
        const descW = cw - 162;
        Gfx.text(ctx, Gfx.wrap(ctx, c.desc, descW, 12).slice(0, 4), descX, cy + 96 + oy, { size: 12, color: '#dcd6c6', shadow: false, lh: 17 });
        const bosses = c.enemies.filter(e => UNIT_DEFS[e.key] && UNIT_DEFS[e.key].isBoss).map(e => UNIT_DEFS[e.key].name).join(' / ');
        Gfx.text(ctx, '首领：' + (bosses || '—'), cx + 16, cy + 172 + oy, { size: 11, color: '#ff9a8a', shadow: false });
        let hx = cx + 16;
        for (const h of c.heroes) {
          const def = UNIT_DEFS[h.key];
          const chipW = Gfx.measure(ctx, def.name, 11) + 18;
          if (hx + chipW > cx + cw - 12) break;
          hx += Gfx.chip(ctx, def.name, hx, cy + 188 + oy, { color: def.color, size: 11 }) + 4;
        }
        const by = cy + ch - 46 + oy;
        const r2 = { x: cx + 14, y: by, w: cw - 28, h: 36 };
        Gfx.button(ctx, r2, cleared ? '再次挑战' : '开始战斗', { color: cleared ? C.gold : C.orange, hover: hov, size: 18, glow: hov });
        this.sceneButtons.push({ rect: { x: cx, y: cy, w: cw, h: ch }, action: 'chapter', id: c.id });
      }
      Gfx.text(ctx, '提示：蓝色方块为我方初始位置，红色方块为敌人位置。', 640, 702, { size: 11, color: C.muted, align: 'center' });
    },

'''
s = s[:i0] + new_select + s[i1:]
io.open(P, 'w', encoding='utf-8').write(s)
print('main.js ch5a patched; chars:', len(s))
