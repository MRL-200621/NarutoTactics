# -*- coding: utf-8 -*-
"""第五章「木叶崩溃 · 屋顶决战」素材生成（零即梦积分：全部 PIL 程序绘制/复用现有立绘与像素素材）
产出：
  assets/img/units/hokage_idle.png (+ json)   三代火影战斗像素立绘（由剧情NPC立绘裁透明边+缩小+描边生成）
  assets/img/tiles/roof_tile_0.png / roof_tile_1.png / roof_edge_0.png / roof_edge_1.png  64×64 屋顶瓦片/结界砖
  assets/img/scenes/scene_rooftop_duel.png    1280×720 屋顶决战剧情场景
  assets/img/maps/map_rooftop_duel.png        1280×720 屋顶决战俯视战斗地图 / 章节卡片图
"""
import os, math, random, json
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = 'D:/NarutoTactics/'
TMP = ROOT + '_tmp/'
SRC_HOKAGE = 'D:/BaiduNetdiskDownload/忍界战旗素材/剧情NPC/猿飞日斩.png'
UNITS = ROOT + 'assets/img/units/'
TILES = ROOT + 'assets/img/tiles/'
SCENES = ROOT + 'assets/img/scenes/'
MAPS = ROOT + 'assets/img/maps/'

def C(hexs, a=255):
    hexs = hexs.lstrip('#')
    return (int(hexs[0:2], 16), int(hexs[2:4], 16), int(hexs[4:6], 16), a)

# ------------------------------------------------------------------ 1) 三代火影像素战斗立绘
def build_hokage_sprite():
    im = Image.open(SRC_HOKAGE).convert('RGBA')
    im = im.crop(im.getbbox())
    h = 52
    w = max(1, round(im.width * h / im.height))
    sm = im.resize((w, h), Image.LANCZOS)
    # 适度像素化：先量化颜色（不改变 alpha），保留白袍/红帽/肤色的层次
    rgb = sm.convert('RGB').quantize(colors=44, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    fig = rgb.convert('RGBA')
    fig.putalpha(sm.split()[3])
    # 1px 深色描边（像素风）
    alpha = fig.split()[3]
    mask = alpha.point(lambda v: 255 if v > 24 else 0)
    dil = mask.filter(ImageFilter.MaxFilter(3))
    canvas_w, canvas_h = w + 8, h + 8
    out = Image.new('RGBA', (canvas_w, canvas_h), (0, 0, 0, 0))
    outline = Image.new('RGBA', (canvas_w, canvas_h), (0, 0, 0, 0))
    od = ImageDraw.Draw(outline)
    edge = dil.load()
    m2 = mask.load()
    # 用扩张后的掩膜画深色轮廓
    ol = Image.new('RGBA', (w, h), (28, 22, 34, 255))
    ol.putalpha(dil)
    out.alpha_composite(ol, (4, 4))
    out.alpha_composite(fig, (4, 4))
    # 画布 60×60，底部对齐（anchor = 底部中点）
    W, H = 60, 60
    board = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ox = (W - canvas_w) // 2
    oy = H - canvas_h
    board.alpha_composite(out, (ox, oy))
    board.save(UNITS + 'hokage_idle.png')
    meta = {"w": W, "h": H, "n": 1, "fps": 1, "static": True}
    with open(UNITS + 'hokage_idle.json', 'w', encoding='utf-8') as f:
        json.dump(meta, f)
    return board

# ------------------------------------------------------------------ 2) 屋顶瓦片 / 结界砖 64×64
def build_tiles():
    # 瓦片：深蓝灰陶瓷瓦，横向弧形瓦楞 + 竖向接缝，暗色勾边；两张变体略有明暗/花纹差异
    for idx in range(2):
        S = 4
        size = 64
        im = Image.new('RGBA', (size * S, size * S), C('#1b2133'))
        d = ImageDraw.Draw(im)
        # 底色渐变（上亮下暗）
        for y in range(size * S):
            t = y / (size * S)
            base = int(34 - 10 * t) if idx == 0 else int(30 - 9 * t)
            r = base + 2; g = base + 6; b = base + 22
            d.line([(0, y), (size * S, y)], fill=(r, g, b, 255))
        # 横向瓦楞（每 16px 一行瓦）
        row_h = 16 * S
        for row in range(4):
            y0 = row * row_h
            # 亮边（瓦片受光上沿）+ 暗缝
            d.rectangle([0, y0, size * S, y0 + 2 * S], fill=(56, 66, 96, 210))
            d.rectangle([0, y0 + 2 * S, size * S, y0 + 4 * S], fill=(20, 24, 40, 255))
            # 半圆瓦当竖向接缝（每 16px 一列，交错半格）
            off = (row % 2) * 8 * S
            for cx in range(-1, 5):
                x = cx * 16 * S + off
                # 瓦片凸起高光（竖向弧）
                d.arc([x - 8 * S, y0 - 8 * S, x + 8 * S, y0 + 12 * S], 0, 180, fill=(68, 80, 116, 220), width=2 * S)
                d.line([(x, y0 + 2 * S), (x, y0 + row_h)], fill=(15, 18, 30, 255), width=1 * S)
                d.line([(x + 1 * S, y0 + 4 * S), (x + 1 * S, y0 + row_h - 2 * S)], fill=(48, 58, 88, 160), width=1)
            # 瓦片下沿阴影
            d.rectangle([0, y0 + row_h - 2 * S, size * S, y0 + row_h], fill=(13, 16, 27, 255))
        # 细小纹理噪点
        rnd = random.Random(100 + idx)
        px = im.load()
        for _ in range(260):
            x = rnd.randrange(size * S); y = rnd.randrange(size * S)
            r, g, b, a = px[x, y]
            k = rnd.choice((-10, -6, 6, 10))
            px[x, y] = (max(0, min(255, r + k)), max(0, min(255, g + k)), max(0, min(255, b + k)), a)
        # 少量紫色结界反光（屋顶被结界映照）
        for _ in range(70):
            x = rnd.randrange(size * S); y = rnd.randrange(size * S)
            r, g, b, a = px[x, y]
            px[x, y] = (min(255, r + 16), max(0, g - 4), min(255, b + 26), a)
        out = im.resize((size, size), Image.LANCZOS)
        out.save(TILES + 'roof_tile_%d.png' % idx)

    # 结界砖：紫色能量屏障/屋面边缘，深紫底 + 亮紫纹路与符文光点
    for idx in range(2):
        S = 4
        size = 64
        im = Image.new('RGBA', (size * S, size * S), C('#1a1030'))
        d = ImageDraw.Draw(im)
        for y in range(size * S):
            t = y / (size * S)
            r = int(38 + 20 * (1 - t)); g = int(22 + 10 * (1 - t)); b = int(78 + 34 * (1 - t))
            d.line([(0, y), (size * S, y)], fill=(r, g, b, 255))
        # 六边形/菱形能量网
        for i in range(-1, 5):
            x = i * 16 * S
            d.line([(x, 0), (x + 32 * S, size * S)], fill=(150, 96, 255, 120), width=2 * S)
            d.line([(x + 32 * S, 0), (x, size * S)], fill=(150, 96, 255, 110), width=2 * S)
        # 边框亮线
        d.rectangle([0, 0, size * S - 1, size * S - 1], outline=(184, 132, 255, 255), width=2 * S)
        d.rectangle([2 * S, 2 * S, size * S - 2 * S - 1, size * S - 2 * S - 1], outline=(96, 54, 170, 255), width=1 * S)
        # 中心符文（简化：圆环+十字/菱形光点，两张变体不同图案）
        cx = cy = size * S // 2
        d.ellipse([cx - 13 * S, cy - 13 * S, cx + 13 * S, cy + 13 * S], outline=(214, 176, 255, 220), width=2 * S)
        if idx == 0:
            d.ellipse([cx - 5 * S, cy - 5 * S, cx + 5 * S, cy + 5 * S], fill=(226, 196, 255, 240))
            d.line([(cx, cy - 20 * S), (cx, cy - 14 * S)], fill=(214, 176, 255, 220), width=2 * S)
            d.line([(cx, cy + 14 * S), (cx, cy + 20 * S)], fill=(214, 176, 255, 220), width=2 * S)
            d.line([(cx - 20 * S, cy), (cx - 14 * S, cy)], fill=(214, 176, 255, 220), width=2 * S)
            d.line([(cx + 14 * S, cy), (cx + 20 * S, cy)], fill=(214, 176, 255, 220), width=2 * S)
        else:
            pts = [(cx, cy - 16 * S), (cx + 12 * S, cy), (cx, cy + 16 * S), (cx - 12 * S, cy)]
            d.polygon(pts, outline=(226, 196, 255, 230))
            d.ellipse([cx - 4 * S, cy - 4 * S, cx + 4 * S, cy + 4 * S], fill=(196, 150, 255, 230))
        # 光晕点
        rnd = random.Random(300 + idx)
        for _ in range(50):
            x = rnd.randrange(6, size - 6); y = rnd.randrange(6, size - 6)
            d.ellipse([x * S, y * S, x * S + S, y * S + S], fill=(220, 190, 255, rnd.randrange(90, 220)))
        out = im.resize((size, size), Image.LANCZOS)
        out.save(TILES + 'roof_edge_%d.png' % idx)

# ------------------------------------------------------------------ 3) 屋顶决战剧情场景 1280×720
def build_scene(hokage_sprite):
    W, H = 1280, 720
    im = Image.new('RGB', (W, H), (20, 16, 40))
    px = im.load()
    # 天空渐变：高空暗紫蓝 → 夕阳橙红 → 地平线暗红
    for y in range(H):
        t = y / H
        if t < 0.48:
            k = t / 0.48
            r = int(22 + (150 - 22) * k); g = int(16 + (66 - 16) * k); b = int(54 + (70 - 54) * k)
        elif t < 0.66:
            k = (t - 0.48) / 0.18
            r = int(150 + (240 - 150) * k); g = int(66 + (124 - 66) * k); b = int(70 + (66 - 70) * k)
        else:
            k = (t - 0.66) / 0.34
            r = int(240 - (120 * k)); g = int(124 - (88 * k)); b = int(66 - (36 * k))
        for x in range(W):
            px[x, y] = (r, g, b)
    # 云层
    cloud = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(cloud)
    rnd = random.Random(7)
    for i in range(16):
        cx = rnd.randrange(-80, W + 80); cy = rnd.randrange(90, 360)
        cw = rnd.randrange(120, 340); chh = rnd.randrange(16, 46)
        col = rnd.choice([(96, 54, 96, 100), (190, 90, 82, 96), (248, 150, 96, 80), (72, 46, 92, 110)])
        cd.ellipse([cx - cw // 2, cy - chh // 2, cx + cw // 2, cy + chh // 2], fill=col)
    cloud = cloud.filter(ImageFilter.GaussianBlur(10))
    im = Image.alpha_composite(im.convert('RGBA'), cloud).convert('RGB')
    d = ImageDraw.Draw(im, 'RGBA')
    # 太阳光晕
    sunx, suny = 380, 300
    for r in range(220, 20, -12):
        a = int(18 * (1 - r / 240))
        d.ellipse([sunx - r, suny - r, sunx + r, suny + r], fill=(255, 190, 110, a))
    d.ellipse([sunx - 58, suny - 58, sunx + 58, suny + 58], fill=(255, 224, 160, 235))
    # 远山/树林剪影
    def hills(ybase, color, amp, step, seed):
        rr = random.Random(seed)
        pts = [(0, H)]
        x = 0
        while x <= W:
            pts.append((x, ybase + math.sin(x * 0.008 + seed) * amp + rr.randrange(-8, 8)))
            x += step
        pts.append((W, H))
        d.polygon(pts, fill=color)
    hills(408, (58, 38, 72, 255), 16, 40, 2)
    hills(432, (44, 28, 56, 255), 12, 30, 5)
    # 远处火影岩 / 山崖剪影（左侧）
    d.polygon([(-20, 430), (60, 300), (150, 250), (270, 262), (350, 330), (390, 432)], fill=(48, 30, 58, 255))
    d.polygon([(50, 360), (110, 300), (180, 286), (250, 320), (250, 380), (120, 400)], fill=(38, 24, 48, 255))
    # 远处木叶村落剪影与火光
    rnd = random.Random(21)
    for i in range(38):
        x = rnd.randrange(0, W); w = rnd.randrange(24, 64); hh = rnd.randrange(16, 52); ybase = rnd.randrange(420, 458)
        col = rnd.choice([(42, 28, 54, 255), (52, 32, 58, 255), (36, 24, 46, 255)])
        d.rectangle([x, ybase - hh, x + w, ybase], fill=col)
        d.polygon([(x - 8, ybase - hh), (x + w // 2, ybase - hh - 14), (x + w + 8, ybase - hh)], fill=(34, 22, 44, 255))
        if rnd.random() < 0.4:
            wx = x + rnd.randrange(4, max(5, w - 8))
            d.rectangle([wx, ybase - hh + 8, min(x + w - 4, wx + rnd.randrange(4, 9)), ybase - hh + 14], fill=(255, 168, 84, 180))
    # 烟柱
    smoke = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(smoke)
    for sx, sz in [(180, 52), (960, 64), (1120, 44), (520, 38)]:
        for k in range(7):
            yy = 430 - k * 30; rad = sz + k * 10
            sd.ellipse([sx - rad + math.sin(k * 1.3) * 18, yy - rad * 0.7, sx + rad + math.sin(k * 1.3) * 18, yy + rad * 0.7], fill=(24, 16, 30, 110 - k * 8))
    smoke = smoke.filter(ImageFilter.GaussianBlur(7))
    im = Image.alpha_composite(im.convert('RGBA'), smoke).convert('RGB')
    d = ImageDraw.Draw(im, 'RGBA')

    # ---- 前景：火影大楼屋顶平台（透视梯形）
    roof_top = 458
    # 屋顶后侧女儿墙/瓦顶脊
    d.polygon([(0, 474), (W, 474), (W, 720), (0, 720)], fill=(26, 26, 44, 255))
    # 大屋顶梯形瓦面
    d.polygon([(70, 466), (W - 70, 466), (W + 160, H), (-160, H)], fill=(34, 38, 64, 255))
    # 瓦片横线（透视间距递增）
    y = 466.0
    step = 8.0
    row = 0
    while y < H:
        alpha = 230 if row % 2 == 0 else 150
        d.line([(60 - (y - 466) * 0.5, y), (W - 60 + (y - 466) * 0.5, y)], fill=(58, 64, 102, alpha), width=2)
        d.line([(60 - (y - 466) * 0.5, y + 3), (W - 60 + (y - 466) * 0.5, y + 3)], fill=(15, 17, 30, 255), width=2)
        y += step; step *= 1.16; row += 1
    # 竖向瓦缝（透视向中心汇聚）
    for i in range(-6, 7):
        x_top = 640 + i * 86
        x_bot = 640 + i * 150
        d.line([(x_top, 466), (x_bot, H)], fill=(16, 18, 30, 140), width=2)
    # 屋脊亮边（铜绿/金）
    d.rectangle([60, 460, W - 60, 472], fill=(78, 54, 40, 255))
    d.rectangle([60, 458, W - 60, 462], fill=(170, 122, 66, 255))
    d.rectangle([60, 472, W - 60, 476], fill=(18, 14, 24, 255))
    # 屋脊装饰：两端金色鸱吻
    for sx, sgn in ((66, 1), (W - 66, -1)):
        d.polygon([(sx, 458), (sx + sgn * 34, 438), (sx + sgn * 40, 462), (sx + sgn * 16, 470)], fill=(206, 158, 82, 255))
        d.polygon([(sx + sgn * 10, 458), (sx + sgn * 30, 446), (sx + sgn * 30, 460)], fill=(244, 206, 130, 255))
    # 屋顶两侧栏墙（浅色石栏 + 红柱）
    for side in (0, 1):
        x0 = 36 if side == 0 else W - 72
        d.rectangle([x0, 486, x0 + 36, 620], fill=(58, 44, 60, 255))
        d.rectangle([x0 + 4, 486, x0 + 32, 500], fill=(186, 142, 96, 255))
        d.rectangle([x0 + 8, 512, x0 + 28, 592], fill=(88, 38, 44, 255))
    # 屋顶中央：淡淡的木叶火影纹章 / 封印阵（紫色/金色）
    cx, cy = 640, 590
    for r, col, wd in ((150, (212, 170, 96, 46), 4), (112, (212, 170, 96, 36), 3), (196, (170, 120, 255, 40), 3)):
        d.ellipse([cx - r, cy - r * 0.5, cx + r, cy + r * 0.5], outline=col, width=wd)
    # 木叶叶形简纹（中心）
    d.ellipse([cx - 46, cy - 24, cx + 46, cy + 24], outline=(224, 180, 104, 56), width=3)
    d.line([(cx - 34, cy + 18), (cx + 34, cy - 18)], fill=(224, 180, 104, 46), width=3)
    # 屋顶上的落屑/余烬
    for _ in range(90):
        x = rnd.randrange(0, W); y = rnd.randrange(430, H)
        rr = rnd.choice((1, 1, 2, 2, 3))
        col = rnd.choice([(255, 170, 90, 200), (255, 120, 70, 170), (210, 160, 255, 200), (120, 220, 255, 160)])
        d.ellipse([x, y, x + rr, y + rr], fill=col)

    # ---- 紫色结界巨蛋（半透明能量罩 + 网格）
    barrier = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(barrier)
    dome = [(40, 474), (120, 260), (300, 130), (640, 70), (980, 130), (1160, 260), (1240, 474)]
    bd.polygon(dome, fill=(138, 86, 255, 26))
    # 蛋壳网格线（经线 + 纬线）
    for i in range(1, 12):
        t = i / 12
        x = 40 + (1240 - 40) * t
        topx = 640 + (x - 640) * 0.12
        bd.line([(topx, 86 + abs(t - 0.5) * 160), (x, 474)], fill=(176, 124, 255, 70), width=2)
    for i in range(1, 6):
        t = i / 6
        half = 600 * math.sin(math.pi * t * 0.62 + 0.1)
        yy = 474 - t * 390
        bd.arc([640 - half, yy - 26, 640 + half, yy + 80], 185, 355, fill=(196, 150, 255, 80), width=3)
    # 外轮廓亮线
    bd.line(dome, fill=(206, 164, 255, 180), width=5)
    bd.line(dome, fill=(240, 220, 255, 120), width=2)
    # 符文光点
    for _ in range(70):
        ang = rnd.random() * math.pi
        rx = 590 * math.cos(ang); ry = 390 * math.sin(ang)
        x = 640 + rx; y = 474 - ry
        if y > 70:
            bd.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(230, 208, 255, rnd.randrange(120, 240)))
    glow = barrier.filter(ImageFilter.GaussianBlur(14))
    im = Image.alpha_composite(im.convert('RGBA'), glow).convert('RGB')
    im = Image.alpha_composite(im.convert('RGBA'), barrier).convert('RGB')
    d = ImageDraw.Draw(im, 'RGBA')

    # ---- 前景人物：大蛇丸（右）VS 三代火影（左），复用现有像素素材
    hk = hokage_sprite
    oro_strip = Image.open(UNITS + 'orochimaru_idle.png').convert('RGBA')
    om = json.load(open(UNITS + 'orochimaru_idle.json', encoding='utf-8'))
    oro = oro_strip.crop((0, 0, om['w'], om['h']))
    # 阴影
    for cx0, size, col in ((352, 1.0, (8, 8, 18, 130)), (928, 1.0, (8, 8, 18, 130))):
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd2 = ImageDraw.Draw(sh)
        sd2.ellipse([cx0 - 74, 636, cx0 + 74, 666], fill=col)
        sh = sh.filter(ImageFilter.GaussianBlur(5))
        im = Image.alpha_composite(im.convert('RGBA'), sh).convert('RGB')

    def paste_px(sprite, cx, bottom, scale, flip=False, rim=None):
        nonlocal im
        w, h = sprite.size
        sp = sprite.resize((w * scale, h * scale), Image.NEAREST)
        if flip:
            sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
        x = cx - sp.width // 2
        y = bottom - sp.height
        base = im.convert('RGBA')
        if rim:
            # 轮廓光（紫色/金色柔光）
            rl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            rd = ImageDraw.Draw(rl)
            rd.ellipse([x - 24, y + 16, x + sp.width + 24, bottom + 10], fill=rim)
            rl = rl.filter(ImageFilter.GaussianBlur(16))
            base = Image.alpha_composite(base, rl)
        base.alpha_composite(sp, (x, y))
        im = base.convert('RGB')

    paste_px(hk, 352, 648, 4, flip=False, rim=(110, 74, 180, 80))
    paste_px(oro, 928, 650, 4, flip=True, rim=(150, 90, 255, 90))

    # 前景光效：紫色粒子上浮 + 底边压暗
    fx = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fx)
    for _ in range(90):
        x = rnd.randrange(0, W); y = rnd.randrange(120, H - 20)
        rr = rnd.choice((1, 1, 2, 2, 3))
        fd.ellipse([x, y, x + rr, y + rr], fill=rnd.choice([(196, 156, 255, 150), (255, 190, 110, 140), (255, 120, 80, 120)]))
    im = Image.alpha_composite(im.convert('RGBA'), fx.convert('RGBA')).convert('RGB')
    # 暗角
    vig = Image.new('L', (W, H), 0)
    vd = ImageDraw.Draw(vig)
    for i in range(40):
        a = int(160 * (i / 40) ** 1.5)
        vd.rectangle([i * 12, i * 7, W - i * 12, H - i * 7], outline=255 - a, width=14)
    # simpler vignette via gradient
    vgrad = Image.new('L', (W, H), 0); vg = vgrad.load()
    for y in range(H):
        for x in range(0, W, 4):
            dx = (x - W / 2) / (W / 2); dy = (y - H / 2) / (H / 2)
            val = int(max(0, min(1, (dx * dx + dy * dy - 0.35) * 110)))
            for k in range(4):
                if x + k < W: vg[x + k, y] = val
    dark = Image.new('RGB', (W, H), (4, 4, 12))
    im = Image.composite(dark, im, vgrad)
    im.save(SCENES + 'scene_rooftop_duel.png')

# ------------------------------------------------------------------ 4) 屋顶决战俯视战斗地图 / 章节概念图 1280×720
def build_map():
    W, H = 1280, 720
    im = Image.new('RGB', (W, H), (18, 14, 34))
    px = im.load()
    for y in range(H):
        t = y / H
        r = int(24 + 46 * t); g = int(16 + 22 * t); b = int(48 + 62 * t)
        for x in range(W):
            px[x, y] = (r, g, b)
    d = ImageDraw.Draw(im, 'RGBA')
    rnd = random.Random(99)
    # 底层木叶远景屋顶剪影（四周）
    for i in range(46):
        x = rnd.randrange(-40, W); y = rnd.randrange(0, H); w = rnd.randrange(80, 220); hh = rnd.randrange(40, 110)
        if 150 < x < 1130 and 70 < y < 650: continue
        d.polygon([(x, y + hh), (x + w, y + hh), (x + w - 20, y), (x + 20, y)], fill=(30, 24, 50, 220))
        d.line([(x + 20, y), (x + w - 20, y)], fill=(92, 68, 120, 200), width=4)
    # 紫色结界环（大圆，包围屋顶）
    for r, a, wd in ((470, 40, 26), (452, 110, 6), (430, 60, 2)):
        d.ellipse([640 - r * 1.24, 360 - r * 0.72, 640 + r * 1.24, 360 + r * 0.72], outline=(162, 108, 255, a), width=wd)
    # 主屋顶平台：12×9 战棋地图（64px 格）放大示意：示意 tiles 72px? 用 64px 保持与游戏一致 768×576
    TS = 64
    gx, gy = (W - 12 * TS) // 2, 76
    # 屋檐底板（木框 + 暗边）
    d.rectangle([gx - 26, gy - 26, gx + 12 * TS + 26, gy + 9 * TS + 26], fill=(42, 28, 34, 255), outline=(150, 106, 62, 255), width=6)
    d.rectangle([gx - 14, gy - 14, gx + 12 * TS + 14, gy + 9 * TS + 14], fill=(20, 18, 34, 255))
    # 四角屋脊金饰
    for cx0, cy0, sx, sy in ((gx - 26, gy - 26, 1, 1), (gx + 12 * TS + 26, gy - 26, -1, 1), (gx - 26, gy + 9 * TS + 26, 1, -1), (gx + 12 * TS + 26, gy + 9 * TS + 26, -1, -1)):
        d.polygon([(cx0, cy0), (cx0 + sx * 46, cy0 - sy * 4), (cx0 + sx * 20, cy0 + sy * 30)], fill=(216, 168, 88, 255))
        d.polygon([(cx0, cy0), (cx0 + sx * 26, cy0 + sy * 12), (cx0 + sx * 8, cy0 + sy * 24)], fill=(248, 214, 138, 255))
    roof0 = Image.open(TILES + 'roof_tile_0.png').convert('RGBA')
    roof1 = Image.open(TILES + 'roof_tile_1.png').convert('RGBA')
    edge0 = Image.open(TILES + 'roof_edge_0.png').convert('RGBA')
    edge1 = Image.open(TILES + 'roof_edge_1.png').convert('RGBA')
    base = im.convert('RGBA')
    for r in range(9):
        for c in range(12):
            x = gx + c * TS; y = gy + r * TS
            border = r == 0 or r == 8 or c == 0 or c == 11
            if border:
                tile = edge0 if (r + c) % 2 == 0 else edge1
            else:
                tile = roof0 if (r + c) % 2 == 0 else roof1
            base.alpha_composite(tile, (x, y))
    im = base.convert('RGB')
    d = ImageDraw.Draw(im, 'RGBA')
    # 四角结界柱（发光紫柱）
    for x, y in ((gx + 32, gy + 32), (gx + 12 * TS - 32, gy + 32), (gx + 32, gy + 9 * TS - 32), (gx + 12 * TS - 32, gy + 9 * TS - 32)):
        for r in range(46, 8, -6):
            d.ellipse([x - r, y - r, x + r, y + r], fill=(170, 110, 255, 22))
        d.polygon([(x, y - 30), (x + 16, y), (x, y + 30), (x - 16, y)], fill=(86, 48, 160, 255), outline=(222, 190, 255, 255))
        d.polygon([(x, y - 16), (x + 8, y), (x, y + 16), (x - 8, y)], fill=(226, 196, 255, 230))
    # 中心木叶纹章（金色淡纹 + 紫色封印阵）
    cx, cy = gx + 6 * TS, gy + 4.5 * TS
    for r in (170, 130, 92):
        d.ellipse([cx - r, cy - r * 0.62, cx + r, cy + r * 0.62], outline=(214, 176, 255, 90), width=3)
    d.ellipse([cx - 78, cy - 46, cx + 78, cy + 46], outline=(228, 182, 100, 130), width=4)
    d.line([(cx - 54, cy + 30), (cx + 54, cy - 30)], fill=(228, 182, 100, 130), width=4)
    d.arc([cx - 24, cy - 30, cx + 24, cy + 10], 20, 200, fill=(228, 182, 100, 140), width=5)
    # 网格线（细）
    for c in range(13):
        d.line([(gx + c * TS, gy), (gx + c * TS, gy + 9 * TS)], fill=(8, 8, 16, 80), width=1)
    for r in range(10):
        d.line([(gx, gy + r * TS), (gx + 12 * TS, gy + r * TS)], fill=(8, 8, 16, 80), width=1)
    # 双方出生点标记（蓝：三代，红：大蛇丸）
    def marker(tx, ty, col):
        x = gx + tx * TS + TS // 2; y = gy + ty * TS + TS // 2
        d.ellipse([x - 20, y - 20, x + 20, y + 20], fill=(col[0], col[1], col[2], 70), outline=col, width=3)
        d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=col, outline=(255, 255, 255, 230), width=2)
    marker(4, 5, (79, 195, 255, 255))
    marker(7, 5, (255, 93, 93, 255))
    # 飘落火星/光点
    for _ in range(110):
        x = rnd.randrange(0, W); y = rnd.randrange(0, H)
        rr = rnd.choice((1, 1, 2, 2, 3))
        d.ellipse([x, y, x + rr, y + rr], fill=rnd.choice([(200, 160, 255, 170), (255, 176, 100, 150), (255, 120, 80, 120)]))
    # 四角暗角
    vgrad = Image.new('L', (W, H), 0); vg = vgrad.load()
    for y in range(H):
        for x in range(0, W, 4):
            dx = (x - W / 2) / (W / 2); dy = (y - H / 2) / (H / 2)
            val = int(max(0, min(1, (dx * dx + dy * dy - 0.42) * 120)))
            for k in range(4):
                if x + k < W: vg[x + k, y] = val
    im = Image.composite(Image.new('RGB', (W, H), (4, 4, 12)), im, vgrad)
    im.save(MAPS + 'map_rooftop_duel.png')

if __name__ == '__main__':
    hk = build_hokage_sprite()
    build_tiles()
    build_scene(hk)
    build_map()
    print('rooftop ch5 assets built')
