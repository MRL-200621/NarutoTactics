# -*- coding: utf-8 -*-
"""操作说明页改为可上下滚动（滚轮 / 滚动条拖动 / 键盘翻页）。"""
import io

p = 'D:/NarutoTactics/js/main.js'
s = io.open(p, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label + ' :: ' + a[:90]
    s = s.replace(a, b, 1)


# 1) state fields
rep("    titleOverlay: null,",
    "    titleOverlay: null,\n    helpScroll: 0, helpMaxScroll: 0, helpTrack: null, helpDrag: null,", 'state fields')

# 2) bindEvents: mousemove drag, mouseup, wheel, keydown scroll
rep("""      window.addEventListener('mousemove', (ev) => {
        const p = toLogical(ev);
        this.mouse.x = p.x; this.mouse.y = p.y;
        if (this.scene === 'battle' && this.battle) this.battle.onMove(p.x, p.y);""",
"""      window.addEventListener('mousemove', (ev) => {
        const p = toLogical(ev);
        this.mouse.x = p.x; this.mouse.y = p.y;
        // 操作说明页：拖动滚动条
        if (this.helpDrag && this.titleOverlay === 'help' && this.helpTrack) {
          const t = this.helpTrack;
          const k = (this.helpMaxScroll || 0) / Math.max(1, t.h - t.thumbH);
          this.helpScroll = clamp(this.helpDrag.s0 + (p.y - this.helpDrag.y0) * k, 0, this.helpMaxScroll || 0);
          cv.style.cursor = 'grabbing';
          return;
        }
        if (this.scene === 'battle' && this.battle) this.battle.onMove(p.x, p.y);""", 'mousemove drag')

rep("""      window.addEventListener('contextmenu', (ev) => ev.preventDefault());""",
"""      window.addEventListener('mouseup', () => { this.helpDrag = null; });
      window.addEventListener('wheel', (ev) => {
        if (this.titleOverlay === 'help') {
          ev.preventDefault();
          const d = ev.deltaMode === 1 ? ev.deltaY * 40 : ev.deltaY;
          this.helpScroll = clamp((this.helpScroll || 0) + d, 0, this.helpMaxScroll || 0);
        }
      }, { passive: false });
      window.addEventListener('contextmenu', (ev) => ev.preventDefault());""", 'wheel/mouseup')

rep("""      window.addEventListener('keydown', (ev) => {
        AudioMan.unlock();
        if (this.scene === 'battle' && this.battle) { this.battle.onKey(ev.key, ev.code, ev); return; }""",
"""      window.addEventListener('keydown', (ev) => {
        AudioMan.unlock();
        // 操作说明页：方向键 / 翻页键滚动
        if (this.titleOverlay === 'help') {
          const step = { ArrowDown: 60, ArrowUp: -60, PageDown: 360, PageUp: -360, Home: -1e9, End: 1e9 }[ev.key];
          if (step != null) {
            ev.preventDefault();
            this.helpScroll = clamp((this.helpScroll || 0) + step, 0, this.helpMaxScroll || 0);
            return;
          }
        }
        if (this.scene === 'battle' && this.battle) { this.battle.onKey(ev.key, ev.code, ev); return; }""", 'keydown scroll')

# 3) onDown scrollbar click/drag before scene buttons
rep("""      // scene buttons first
      for (const b of this.sceneButtons) {
        if (!b.disabled && Gfx.hit(b.rect, x, y)) {""",
"""      // 操作说明页：滚动条（点击轨道跳转 + 拖动滑块）
      if (this.titleOverlay === 'help' && button === 0 && this.helpTrack) {
        const t = this.helpTrack;
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
          const inThumb = y >= t.thumbY && y <= t.thumbY + t.thumbH;
          if (!inThumb) {
            const k = clamp((y - t.y - t.thumbH / 2) / Math.max(1, t.h - t.thumbH), 0, 1);
            this.helpScroll = k * (this.helpMaxScroll || 0);
          }
          this.helpDrag = { y0: y, s0: this.helpScroll };
          return;
        }
      }
      // scene buttons first
      for (const b of this.sceneButtons) {
        if (!b.disabled && Gfx.hit(b.rect, x, y)) {""", 'onDown scrollbar')

# 4) reset scroll on opening help
rep("""        case 'help':
          this.titleOverlay = 'help'; return;""",
"""        case 'help':
          this.titleOverlay = 'help'; this.helpScroll = 0; this.helpDrag = null; return;""", 'open help reset')

# 5) rewrite drawHelpOverlay
old_start = "    drawHelpOverlay: function (ctx, now) {"
old_end = "    drawConfirmNew: function (ctx, now) {"
i0 = s.index(old_start)
i1 = s.index(old_end, i0)
new_fn = """    drawHelpOverlay: function (ctx, now) {
      ctx.fillStyle = 'rgba(4,6,14,0.82)'; ctx.fillRect(0, 0, W, H);
      const x = 66, y = 20, w = 1148, h = 680;
      Gfx.panel(ctx, x, y, w, h, { border: C.gold, fill: C.panel, cut: 12 });
      Gfx.text(ctx, '操 作 说 明', 640, y + 16, { size: 36, color: C.gold, align: 'center' });
      Gfx.rect(ctx, x + 60, y + 64, w - 120, 1, C.line);
      const secs = [
        ['胜利条件', '击败关卡内所有敌人。我方全员倒下则任务失败。'],
        ['回合流程', '我方回合：每名忍者依次「移动 → 行动（忍术 / 凝聚查克拉）」；全部行动后点「结束回合」，进入敌方回合。'],
        ['移动与地形', '蓝色格子为可移动范围。森林：移动消耗2格、受到伤害-20%；石板：受到伤害-10%；水面与岩壁不可通行。'],
        ['忍术与查克拉', '忍术消耗查克拉；每回合开始只自动恢复少量（原恢复量减半），使用后进入冷却。想多攒查克拉就用「凝聚查克拉」：不攻击、不释放忍术，额外恢复 12 点查克拉；选择后角色会执行结印 / 蓄力动作（没有对应动作的角色保持待机）。鹿丸维持影子模仿术 / 影子扩张术期间不会自动回蓝（维持消耗：影子模仿术 4 点/回合、影子扩张术 6 点/回合）。'],
        ['奥义', '每位忍者都有一招奥义，消耗大量查克拉，释放时有专属切入演出，威力与效果极强。'],
        ['反击', '近身攻击敌人后，若目标存活且在你相邻格，它会以 60% 威力反击。射程≥2的忍术、击退、眩晕或闪避可以避免反击。'],
        ['状态与分身', '攻击↑ / 防御↑ / 护盾 / 闪避 / 闪避率↑ / 暴击↑ / 反击强化 / 灼烧 / 眩晕 / 技能封印 / 持续恢复 / 水牢 / 寄坏虫 / 虫噬包裹。技能封印期间只能移动与普通攻击；李洛克每次暴击都会在本回合额外获得一次行动机会（可再次移动或使用技能）。鸣人的影分身与再不斩的水分身可移动、攻击，被任何攻击命中即消失；通关第二章后鸣人的影分身升级为多重影分身，一次召唤 2 个（同时最多 2 个）；水牢术会同时困住双方 3 回合，施术者受到攻击即解除；雾隐之术可大幅提高闪避率与暴击率。'],
        ['练习模式', '标题选择「练习模式」可自选角色进入练习场：四个分组里的全部 27 名角色（含宁次、李洛克、鼬、大蛇丸、再不斩、鬼鲛、白、兜、音忍三人组、手鞠/勘九郎、我爱罗常态/尾兽化与音忍/雾隐忍者）都能亲自操作；场地中央的木桩人偶生命无限、不会行动也不会反击；查克拉无限、冷却清零，结束回合直接进入下一回合，暂停菜单可更换角色。'],
        ['对战模式', '标题选择「对战模式」：从全部 27 名角色中自选我方角色与敌方角色进行对战，每方至少 1 人、最多 3 人（1V1、2V2、3V3 及混编均可），敌方由电脑 AI 操控；双方正常消耗查克拉与冷却，击败敌方全部角色获胜。'],
        ['操作与皮肤', '左键：选择 / 移动 / 确认   右键或 ESC：取消 / 暂停   1-5：选择忍术   W：凝聚查克拉   Z：撤销移动   空格：结束回合。标题 / 选人页右上角「佐助皮肤」按钮可切换「原色装束 / 黑装束」：黑装束只替换动作贴图，技能与数值不变（通关第四章后解锁；第四章剧情内全程强制黑装束）。'],
        ['第四章提示', '正式赛第一场操控鸣人对宁次；第四场操控鹿丸对手鞠，把她打到半血以下会触发鹿丸查克拉不足认输的剧情；延期赛操控黑装束佐助对我爱罗——佐助的奥义·千鸟要等沙球剧情暗示后才会解锁；我爱罗半血以下会缩成沙球：不可移动、靠近会被沙棘攻击、所有忍术只能造成 1 点伤害，只有千鸟能正常破防。'],
      ];
      // 可滚动内容区（分隔线下方 ~ 底部按钮上方）
      const contentY = y + 78, contentH = h - 86 - 78;
      const contentW = w - 110;
      const wrapped = secs.map(([h2, body]) => ({ h2, lines: Gfx.wrap(ctx, body, contentW, 16) }));
      let totalH = 0;
      for (const sc of wrapped) totalH += 22 + sc.lines.length * 21 + 10;
      const maxScroll = Math.max(0, totalH - contentH + 6);
      this.helpMaxScroll = maxScroll;
      this.helpScroll = clamp(this.helpScroll || 0, 0, maxScroll);
      const scroll = this.helpScroll;
      // 裁剪并绘制滚动内容
      ctx.save();
      ctx.beginPath(); ctx.rect(x + 32, contentY - 6, w - 84, contentH + 12); ctx.clip();
      let ly = contentY - scroll;
      for (const sc of wrapped) {
        Gfx.rect(ctx, x + 46, ly + 3, 4, 16, C.gold);
        Gfx.text(ctx, sc.h2, x + 58, ly, { size: 16, color: C.goldLight });
        Gfx.text(ctx, sc.lines, x + 58, ly + 22, { size: 16, color: '#e2dccc', shadow: false, lh: 21 });
        ly += 22 + sc.lines.length * 21 + 10;
      }
      ctx.restore();
      // 上下渐隐遮罩 + 滚动条
      if (maxScroll > 0) {
        if (scroll > 1) {
          const gt = ctx.createLinearGradient(0, contentY - 6, 0, contentY + 22);
          gt.addColorStop(0, 'rgba(17,23,46,0.95)'); gt.addColorStop(1, 'rgba(17,23,46,0)');
          ctx.fillStyle = gt; ctx.fillRect(x + 34, contentY - 6, w - 88, 28);
        }
        if (scroll < maxScroll - 1) {
          const gb = ctx.createLinearGradient(0, contentY + contentH - 22, 0, contentY + contentH + 6);
          gb.addColorStop(0, 'rgba(17,23,46,0)'); gb.addColorStop(1, 'rgba(17,23,46,0.95)');
          ctx.fillStyle = gb; ctx.fillRect(x + 34, contentY + contentH - 22, w - 88, 28);
        }
        const tx = x + w - 36, tw = 8;
        Gfx.rect(ctx, tx - 2, contentY - 2, tw + 4, contentH + 4, 'rgba(6,8,18,0.9)');
        Gfx.rect(ctx, tx, contentY, tw, contentH, '#1c2440');
        const thumbH = Math.max(44, Math.round(contentH * contentH / Math.max(1, totalH)));
        const thumbY = contentY + Math.round((contentH - thumbH) * (scroll / maxScroll));
        const hov = this.helpDrag || Gfx.hit({ x: tx - 7, y: contentY, w: tw + 14, h: contentH }, this.mouse.x, this.mouse.y);
        Gfx.rect(ctx, tx, thumbY, tw, thumbH, hov ? '#ffe08a' : C.gold);
        Gfx.rect(ctx, tx + 2, thumbY + 2, 2, thumbH - 4, 'rgba(255,255,255,0.35)');
        this.helpTrack = { x: tx - 8, y: contentY, w: tw + 16, h: contentH, thumbY, thumbH };
        if (scroll > 1) Gfx.text(ctx, '▲', tx + tw / 2, contentY - 22, { size: 12, color: C.gold, align: 'center', shadow: false });
        if (scroll < maxScroll - 1) Gfx.text(ctx, '▼', tx + tw / 2, contentY + contentH + 6, { size: 12, color: C.gold, align: 'center', shadow: false });
        const tip = `滚轮 / 拖动右侧滚动条 / ↑↓ 翻页查看全部内容 · ${Math.round(scroll / maxScroll * 100)}%`;
        Gfx.text(ctx, tip, 640, y + h - 82, { size: 12, color: C.muted, align: 'center', shadow: false });
      } else {
        this.helpTrack = null;
      }
      const r = { x: 640 - 110, y: y + h - 58, w: 220, h: 44 };
      Gfx.button(ctx, r, '我知道了', { color: C.gold, hover: Gfx.hit(r, this.mouse.x, this.mouse.y), size: 24 });
      this.sceneButtons.push({ rect: r, action: 'closeOverlay' });
    },

"""
s = s[:i0] + new_fn + s[i1:]
io.open(p, 'w', encoding='utf-8').write(s)
print('main.js help scroll patched')
