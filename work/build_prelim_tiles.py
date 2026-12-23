# -*- coding: utf-8 -*-
"""中忍考试·预选赛道场 —— 平面俯视两层竞技场地块（64x64）

参考即梦概念图 `assets/img/maps/map_prelim_hall.png`：
  · 下层（一楼）：大面积低饱和石砖比武场 —— 唯一可移动范围（12×9 格）
  · 上层（二楼）：暖木地板观众回廊 —— 纯装饰、不可通行；沿内侧设石挡墙 + 木栏杆 + 投影，
    并在南侧 / 东侧留台阶开口，用高差、遮挡与投影表现两层楼的纵深感
  · 外围：深灰石墙 + 高大冷调窗面 + 深色木梁、暗红酒色帷幕、暗红金纹旗幡、铁栅水渠
  · 配色按概念图压暗、去饱和：灰褐石砖 / 暗胡桃木 / 冷灰蓝窗光 / 深酒红帷幕；
    不使用黄黑警示条等现代元素

用法：py -3 work/build_prelim_tiles.py
"""
import os
import random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img', 'tiles')
TMP = os.path.join(ROOT, '_tmp')
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)

N = 32
UP = 2

# ---- 低饱和暗色调色板（取自概念图） ----
STONE_BASE = (126, 118, 104)
STONE_L = (150, 141, 125)
STONE_D = (96, 89, 78)
STONE_GROUT = (56, 51, 45)
STONE_WEAR = (109, 102, 90)
STONE_STAIN = (82, 77, 68)

WOOD_BASE = (102, 73, 51)
WOOD_L = (128, 94, 65)
WOOD_D = (72, 50, 35)
WOOD_SEAM = (40, 27, 20)
RAIL_L = (150, 114, 82)

WALL_BASE = (62, 63, 66)
WALL_L = (86, 87, 88)
WALL_D = (38, 40, 43)
BEAM = (32, 25, 22)
BEAM_L = (58, 44, 36)
GLASS_TOP = (124, 144, 152)
GLASS_MID = (98, 118, 128)
GLASS_LOW = (68, 88, 98)
GLASS_TREE = (58, 80, 67)
GLASS_TREE_D = (42, 60, 53)
GLASS_HL = (168, 186, 190)

METAL_BASE = (52, 54, 58)
METAL_L = (80, 82, 86)
METAL_D = (28, 30, 34)
METAL_HL = (118, 120, 124)
WINE = (104, 36, 38)
WINE_L = (136, 48, 46)
WINE_D = (64, 21, 25)
GOLD = (152, 124, 70)
GOLD_D = (100, 80, 44)
WATER = (24, 40, 50)
WATER_L = (46, 68, 80)
WATER_FOAM = (84, 106, 116)
GRATE = (18, 22, 28)
GRATE_L = (50, 58, 68)
CONCRETE = (76, 76, 74)
CONCRETE_D = (46, 46, 46)


def save(im, name, previews):
    out = im.convert('RGBA')
    out = out.resize((out.width * UP, out.height * UP), Image.NEAREST)
    out.save(os.path.join(OUT, name + '.png'))
    previews.append((name, out))
    print('tile', name, out.size)


def rgb(color):
    return Image.new('RGB', (N, N), color)


def frame(d, color, width=1):
    for i in range(width):
        d.rectangle([i, i, N - 1 - i, N - 1 - i], outline=color)


# ---------------------------------------------------------------- 一楼石砖比武场（可移动）
def stone(v):
    im = rgb(STONE_GROUT)
    d = ImageDraw.Draw(im)
    rnd = random.Random(1710 + v * 37)
    for by in (0, 16):
        for bx in (0, 16):
            c = rnd.choice([STONE_BASE, STONE_BASE, STONE_L, STONE_D, STONE_BASE])
            d.rectangle([bx + 1, by + 1, bx + 15, by + 15], fill=c)
            d.line([(bx + 1, by + 1), (bx + 15, by + 1)], fill=STONE_L)
            d.line([(bx + 1, by + 1), (bx + 1, by + 15)], fill=STONE_L)
            d.line([(bx + 1, by + 15), (bx + 15, by + 15)], fill=STONE_D)
            d.line([(bx + 15, by + 1), (bx + 15, by + 15)], fill=STONE_D)
            # 石板内部的水渍 / 斑驳
            for _ in range(4):
                sx = bx + rnd.randrange(3, 13); sy = by + rnd.randrange(3, 13)
                d.point((sx, sy), fill=rnd.choice([STONE_WEAR, STONE_STAIN, STONE_BASE]))
    # 细裂纹
    if v == 1:
        d.line([(5, 10), (8, 12), (10, 11), (13, 14)], fill=STONE_STAIN)
        d.line([(20, 23), (24, 22), (27, 25)], fill=STONE_WEAR)
    elif v == 2:
        d.line([(18, 4), (21, 7), (20, 10)], fill=STONE_STAIN)
        d.line([(7, 22), (11, 21)], fill=STONE_WEAR)
        d.line([(3, 28), (7, 29), (9, 27)], fill=STONE_STAIN)
    else:
        d.line([(22, 7), (26, 9)], fill=STONE_WEAR)
        d.point((8, 24), fill=STONE_STAIN)
    # 边角磨损
    for _ in range(5 + v):
        x, y = rnd.randrange(1, 31), rnd.randrange(1, 31)
        d.point((x, y), fill=rnd.choice([STONE_WEAR, STONE_D]))
    frame(d, STONE_GROUT)
    return im


# ---------------------------------------------------------------- 二楼观众回廊木地板（装饰）
def wood(v):
    im = rgb(WOOD_SEAM)
    d = ImageDraw.Draw(im)
    rnd = random.Random(1930 + v * 53)
    for by in range(0, N, 8):
        c = rnd.choice([WOOD_BASE, WOOD_BASE, WOOD_L, WOOD_D])
        d.rectangle([0, by + 1, N - 1, by + 7], fill=c)
        d.line([(0, by + 1), (N - 1, by + 1)], fill=WOOD_L)
        for _ in range(3):
            y = by + 2 + rnd.randrange(0, 5)
            x0 = rnd.randrange(0, 18)
            d.line([(x0, y), (min(N - 1, x0 + rnd.randrange(5, 14)), y)],
                   fill=rnd.choice([WOOD_L, WOOD_D, WOOD_D]))
    for by in (0, 8, 16, 24):
        d.line([(0, by), (N - 1, by)], fill=WOOD_SEAM)
        for x in (4, 27):
            d.point((x, by + 4), fill=METAL_D)
    if v:
        d.ellipse([11, 12, 15, 16], outline=WOOD_SEAM)
        d.point((13, 14), fill=WOOD_D)
        d.line([(5, 28), (9, 28)], fill=WOOD_D)
    else:
        d.line([(17, 20), (25, 20)], fill=WOOD_D)
        d.line([(18, 6), (22, 6)], fill=WOOD_SEAM)
    frame(d, WOOD_SEAM)
    return im


# ---------------------------------------------------------------- 建筑窗面（冷调、压暗）
def window(v):
    im = rgb(WALL_BASE)
    d = ImageDraw.Draw(im)
    # 檐下深色木梁
    d.rectangle([0, 0, N - 1, 4], fill=BEAM)
    d.rectangle([0, 0, N - 1, 1], fill=METAL_D)
    d.rectangle([0, 4, N - 1, 5], fill=BEAM_L)
    # 下部石墙 / 窗台
    d.rectangle([0, 25, N - 1, 31], fill=WALL_D)
    d.line([(0, 25), (N - 1, 25)], fill=WALL_L)
    d.rectangle([0, 26, N - 1, 29], fill=WALL_BASE)
    d.line([(0, 30), (N - 1, 30)], fill=(30, 32, 35))
    # 两侧石柱
    d.rectangle([0, 5, 2, 25], fill=WALL_L)
    d.line([(1, 5), (1, 25)], fill=(106, 106, 104))
    d.rectangle([3, 5, 4, 25], fill=WALL_D)
    d.rectangle([28, 5, 31, 25], fill=WALL_D)
    d.line([(28, 5), (28, 25)], fill=BEAM)
    # 深色窗框
    d.rectangle([5, 5, 27, 24], fill=BEAM)
    d.rectangle([6, 6, 26, 23], fill=GLASS_MID)
    # 昏暗的天空 / 窗外树影（冷灰蓝）
    for y in range(6, 24):
        t = (y - 6) / 17.0
        if t < 0.30:
            c = GLASS_TOP if (y + v) % 2 == 0 else GLASS_MID
        elif t < 0.58:
            c = GLASS_MID if (y + v) % 2 == 0 else GLASS_LOW
        else:
            c = GLASS_TREE if (y + v) % 2 == 0 else GLASS_TREE_D
        d.line([(6, y), (26, y)], fill=c)
    rnd = random.Random(170 + v)
    # 窗外树冠团块
    for _ in range(8):
        x = rnd.randrange(7, 22); y = rnd.randrange(16, 22)
        w = rnd.randrange(2, 5)
        d.line([(x, y), (min(25, x + w), y)], fill=GLASS_TREE_D if rnd.random() < 0.55 else GLASS_TREE)
    # 窗格
    d.rectangle([15, 6, 16, 23], fill=BEAM)
    d.rectangle([6, 14, 26, 15], fill=BEAM)
    d.line([(15, 6), (15, 23)], fill=BEAM_L)
    # 微弱反光（不再明亮刺眼）
    for i in range(6):
        d.point((8 + i, 8), fill=GLASS_HL if i < 3 else GLASS_TOP)
        d.point((9 + i, 9), fill=GLASS_TOP)
    d.line([(9, 18), (13, 18)], fill=(86, 106, 116))
    # 窗台压顶
    d.rectangle([4, 23, 28, 24], fill=(92, 92, 90))
    d.line([(4, 23), (28, 23)], fill=(120, 120, 116))
    d.line([(5, 24), (27, 24)], fill=BEAM)
    # 窗框内侧阴影
    d.line([(6, 19), (26, 19)], fill=(52, 68, 78)) if v else None
    if v:
        # 玻璃细裂纹
        d.line([(12, 16), (14, 19), (13, 21)], fill=GLASS_TOP)
    return im


# ---------------------------------------------------------------- 建筑立柱（暗色石柱 + 酒红布带，无黄黑条）
def column(v):
    im = rgb(WALL_D)
    d = ImageDraw.Draw(im)
    # 墙面砌块
    d.rectangle([0, 0, N - 1, N - 1], fill=WALL_BASE)
    for y in (7, 14, 21):
        d.line([(0, y), (N - 1, y)], fill=WALL_D)
    for y in (0, 7, 14, 21):
        for x in (5, 25):
            d.point((x, y + 3), fill=WALL_D)
    d.rectangle([0, 0, N - 1, 3], fill=BEAM)
    d.line([(0, 3), (N - 1, 3)], fill=METAL_D)
    d.rectangle([0, 4, N - 1, 5], fill=BEAM_L)
    d.rectangle([0, 26, N - 1, 31], fill=WALL_D)
    # 中央石柱（凹槽 + 明暗）
    d.rectangle([10, 4, 21, 31], fill=WALL_D)
    d.rectangle([11, 5, 20, 30], fill=WALL_BASE)
    d.line([(13, 6), (13, 29)], fill=WALL_L)
    d.line([(16, 6), (16, 29)], fill=WALL_D)
    d.line([(18, 6), (18, 29)], fill=WALL_BASE)
    d.line([(19, 6), (19, 29)], fill=(30, 32, 35))
    # 柱头与柱础
    d.rectangle([8, 4, 23, 6], fill=WALL_L)
    d.line([(8, 4), (23, 4)], fill=(112, 112, 110))
    d.line([(8, 6), (23, 6)], fill=WALL_D)
    d.rectangle([8, 28, 23, 31], fill=METAL_BASE)
    d.line([(8, 28), (23, 28)], fill=METAL_L)
    d.line([(9, 31), (22, 31)], fill=METAL_D)
    # 暗酒红布带（束在柱身上，替代现代警示条）
    for y in range(12, 19):
        for x in range(10, 22):
            c = WINE_L if (x - 10) % 4 == 0 else (WINE if (x - 10) % 4 in (1, 2) else WINE_D)
            d.point((x, y), fill=c)
    d.line([(10, 12), (21, 12)], fill=GOLD_D)
    d.line([(10, 18), (21, 18)], fill=WINE_D)
    # 布带结与垂穗
    d.rectangle([14, 15, 17, 17], fill=GOLD)
    d.point((15, 16), fill=WINE_D)
    d.line([(12, 19), (11, 23)], fill=WINE_D)
    d.line([(19, 19), (20, 23)], fill=WINE_D)
    d.line([(13, 19), (13, 22)], fill=WINE)
    d.line([(18, 19), (18, 22)], fill=WINE)
    frame(d, METAL_D)
    return im


# ---------------------------------------------------------------- 二楼回廊石柱（透明覆盖层）
def pillar(v):
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # 柱脚投影
    d.ellipse([7, 9, 26, 27], fill=(8, 8, 12, 105))
    # 石柱脚座（俯视方座）
    d.rectangle([8, 8, 23, 23], fill=WALL_BASE)
    d.line([(8, 8), (23, 8)], fill=WALL_L)
    d.line([(8, 8), (8, 23)], fill=WALL_L)
    d.line([(8, 23), (23, 23)], fill=WALL_D)
    d.line([(23, 8), (23, 23)], fill=WALL_D)
    # 柱身俯视圆截面
    d.ellipse([10, 10, 21, 21], fill=WALL_D, outline=BEAM)
    d.ellipse([12, 12, 19, 19], fill=WALL_BASE, outline=WALL_L)
    d.arc([12, 12, 19, 19], start=195, end=300, fill=(116, 116, 114), width=2)
    # 暗红束带
    d.arc([10, 10, 21, 21], start=20, end=160, fill=WINE, width=2)
    d.point((15, 14), fill=GOLD_D)
    if v:
        d.line([(6, 25), (9, 25)], fill=WALL_D)
    return im


# ---------------------------------------------------------------- 右侧装饰铁栅水渠（不可通行）
def water(v):
    im = rgb(WATER)
    d = ImageDraw.Draw(im)
    rnd = random.Random(2200 + v * 41)
    for i in range(7):
        y = 2 + i * 4 + v
        x = 4 + ((i * 7 + v * 5) % 18)
        d.line([(x, y), (min(27, x + 5 + (i % 3)), y)], fill=WATER_L)
    for _ in range(5):
        d.point((rnd.randrange(5, 27), rnd.randrange(2, 30)), fill=WATER_FOAM)
    # 左侧混凝土渠沿
    d.rectangle([0, 0, 2, N - 1], fill=CONCRETE)
    d.line([(0, 0), (0, N - 1)], fill=(104, 104, 100))
    d.line([(1, 0), (1, N - 1)], fill=CONCRETE)
    d.line([(2, 0), (2, N - 1)], fill=CONCRETE_D)
    d.line([(3, 0), (3, N - 1)], fill=GRATE)
    # 右侧金属渠壁
    d.rectangle([29, 0, 31, N - 1], fill=GRATE)
    d.line([(29, 0), (29, N - 1)], fill=GRATE_L)
    # 铁栅
    for x in (7, 13, 19, 25):
        d.line([(x, 0), (x, N - 1)], fill=GRATE)
        d.line([(x + 1, 0), (x + 1, N - 1)], fill=(40, 48, 58) if v else (36, 42, 52))
    for y in (0, 15, 31):
        d.line([(3, y), (28, y)], fill=GRATE)
        ny = y + 1 if y < 31 else 31
        d.line([(3, ny), (28, ny)], fill=GRATE_L)
    for y in (4, 12, 20, 28):
        d.point((4, y), fill=METAL_HL)
        d.point((11, y), fill=METAL_HL)
        d.point((23, y), fill=METAL_HL)
    return im


# ---------------------------------------------------------------- 酒红帷幕（窗上方透明覆盖层）
def banner():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 1, N - 1, 2], fill=METAL_D)
    d.line([(1, 1), (N - 2, 1)], fill=METAL_L)
    d.point((1, 1), fill=GOLD_D); d.point((N - 2, 1), fill=GOLD_D)
    for x in range(2, 30):
        seg = ((x - 2) // 4) % 3
        c = WINE_L if seg == 0 else (WINE if seg == 1 else WINE_D)
        db = 17 + (2 if ((x - 2) % 8) in (3, 4) else 0) + (1 if ((x - 2) % 16) in (7, 8) else 0)
        d.line([(x, 3), (x, db)], fill=c)
    d.line([(2, 3), (29, 3)], fill=WINE_D)
    for x in range(2, 30):
        db = 17 + (2 if ((x - 2) % 8) in (3, 4) else 0) + (1 if ((x - 2) % 16) in (7, 8) else 0)
        d.point((x, db + 1), fill=(36, 12, 18, 170))
    # 暗金家纹菱形
    d.polygon([(16, 8), (19, 11), (16, 14), (13, 11)], fill=GOLD_D)
    d.polygon([(16, 9), (18, 11), (16, 13), (14, 11)], fill=GOLD)
    d.polygon([(16, 10), (17, 11), (16, 12), (15, 11)], fill=WINE_D)
    return im


# ---------------------------------------------------------------- 两层高差：看台内侧石挡墙 + 木栏杆（透明覆盖层）
def make_lip(side):
    """strip: u 沿边 0..31；d 0=靠比武场（内侧低处）→13=靠看台木地板（外侧高处）"""
    W = 14
    strip = Image.new('RGBA', (N, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(strip)
    # d=0..8 挡墙立面（暗色石砌）
    for x in range(N):
        for y in range(0, 9):
            blk = (x // 8 + y // 4) % 3
            c = (46, 48, 52) if blk == 0 else ((54, 56, 60) if blk == 1 else (38, 40, 44))
            if y == 0:
                c = (82, 84, 86)       # 墙顶压沿高光
            elif y == 1:
                c = (62, 64, 68)
            elif y == 8:
                c = (26, 28, 32)       # 墙脚深入阴影
            d.point((x, y), fill=c + (255,))
    # 石缝
    for x in (7, 15, 23, 31):
        for y in range(1, 8):
            d.point((x, y), fill=(24, 26, 30, 255))
    for x in range(N):
        d.point((x, 5), fill=(24, 26, 30, 255))
    # d=9 栏下阴影缝
    for x in range(N):
        d.point((x, 9), fill=(14, 12, 12, 235))
    # d=10..11 木栏杆横梁（略提亮，让二楼边缘在压暗氛围里仍能读出来）
    for x in range(N):
        d.point((x, 10), fill=RAIL_L + (255,))
        d.point((x, 11), fill=WOOD_BASE + (255,))
        d.point((x, 12), fill=WOOD_D + (255,))
        d.point((x, 13), fill=(10, 8, 8, 110))
    # 栏杆立柱（每 8px 一根，跨越横梁并压在挡墙顶上）
    for px in (2, 10, 18, 26):
        for dy in range(-3, 4):
            yy = 10 + dy
            if 0 <= yy < W:
                c = WOOD_SEAM if dy > 0 else (WOOD_L if dy < 2 else RAIL_L)
                for xx in range(px, px + 3):
                    if 0 <= xx < N:
                        d.point((xx, yy), fill=c + (255,))
        for xx in range(px, px + 3):
            d.point((xx, 10), fill=RAIL_L + (255,))
            d.point((xx, 12), fill=(28, 20, 16, 255))
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for u in range(N):
        for dep in range(W):
            px = strip.getpixel((u, dep))
            if px[3] == 0:
                continue
            if side == 'top':          # 画在顶侧看台格（row1）底边：内侧朝向下方
                p = (u, N - 1 - dep)
            elif side == 'bottom':     # 画在底侧看台格（row11）顶边：内侧朝向上方
                p = (u, dep)
            elif side == 'left':       # 画在左侧看台格（col1）右边：内侧朝向右侧
                p = (N - 1 - dep, u)
            else:                      # right：画在右侧看台格（col14）左边：内侧朝向左侧
                p = (dep, u)
            out.putpixel(p, px)
    return out


# ---------------------------------------------------------------- 两层高差：看台投到石砖场上的阴影（透明覆盖层）
def make_shadow(side):
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    D = 13
    for u in range(N):
        for d in range(D):
            t = 1.0 - d / float(D)
            if side == 'top':
                a = int(150 * (t ** 1.45)); p = (u, d)
            elif side == 'bottom':
                a = int(120 * (t ** 1.45)); p = (u, N - 1 - d)
            elif side == 'left':
                a = int(135 * (t ** 1.45)); p = (d, u)
            else:
                a = int(112 * (t ** 1.45)); p = (N - 1 - d, u)
            if a > 0:
                out.putpixel(p, (8, 9, 14, a))
    return out


# ---------------------------------------------------------------- 看台通往比武场的石阶（透明覆盖层）
def stairs_top():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # 台阶从 y=0（一楼石砖场，窄）向下展开到 y=22（二楼看台，宽）
    steps = 7
    for i in range(steps):
        y0 = int(i * 3.1)
        y1 = int((i + 1) * 3.1) - 1
        half = 8 + i * 0.85
        x0 = int(16 - half); x1 = int(16 + half)
        tread = STONE_L if i % 2 == 0 else STONE_BASE
        d.rectangle([x0, y0, x1, y1], fill=tread + (255,))
        d.line([(x0, y0), (x1, y0)], fill=(166, 156, 140, 255))
        d.line([(x0, y1), (x1, y1)], fill=STONE_GROUT + (255,))
        d.line([(x0 + 2, (y0 + y1) // 2), (x1 - 2, (y0 + y1) // 2)], fill=STONE_WEAR + (255,))
    # 两侧石质梯帮
    d.polygon([(5, 0), (8, 0), (1, 22), (0, 22)], fill=STONE_D + (255,))
    d.line([(5, 0), (0, 22)], fill=STONE_WEAR + (255,))
    d.polygon([(27, 0), (24, 0), (31, 22), (32, 22)], fill=STONE_D + (255,))
    d.line([(27, 0), (31, 22)], fill=STONE_WEAR + (255,))
    # 下方看台木地板上的阴影
    d.rectangle([0, 22, N - 1, 25], fill=(8, 8, 12, 95))
    # 两侧暗木扶手
    d.line([(5, 1), (1, 21)], fill=WOOD_D + (255,), width=2)
    d.line([(27, 1), (31, 21)], fill=WOOD_D + (255,), width=2)
    return im


# ---------------------------------------------------------------- 下沿前景栏杆（透明覆盖层）
def edge_h():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # 占 y=19..31 的前景深色木栏
    d.rectangle([0, 19, N - 1, 22], fill=WOOD_BASE + (255,))
    d.line([(0, 19), (N - 1, 19)], fill=WOOD_L + (255,))
    d.line([(0, 22), (N - 1, 22)], fill=WOOD_SEAM + (255,))
    d.rectangle([0, 24, N - 1, 26], fill=WOOD_D + (255,))
    d.line([(0, 24), (N - 1, 24)], fill=WOOD_BASE + (255,))
    d.rectangle([0, 28, N - 1, 31], fill=(18, 16, 18, 255))
    d.line([(0, 28), (N - 1, 28)], fill=METAL_D + (255,))
    for px in (2, 10, 18, 26):
        d.rectangle([px, 18, px + 2, 31], fill=WOOD_SEAM + (255,))
        d.line([(px, 18), (px, 30)], fill=WOOD_D + (255,))
        d.rectangle([px, 18, px + 2, 19], fill=WOOD_L + (255,))
    # 栏杆后的投影
    d.rectangle([0, 16, N - 1, 18], fill=(8, 8, 12, 70))
    return im


# ---------------------------------------------------------------- 暗红旗幡（装饰 prop）
def prop_flag():
    W, H = 32, 54
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # 石座 + 竖杆
    d.rectangle([10, 49, 21, 53], fill=WALL_D + (255,))
    d.line([(10, 49), (21, 49)], fill=WALL_L + (255,))
    d.rectangle([14, 5, 16, 49], fill=WOOD_SEAM + (255,))
    d.line([(14, 5), (14, 48)], fill=WOOD_D + (255,))
    d.line([(15, 5), (15, 48)], fill=WOOD_BASE + (255,))
    # 杆顶
    d.rectangle([13, 4, 17, 6], fill=GOLD_D + (255,))
    d.polygon([(15, 0), (18, 4), (15, 5), (12, 4)], fill=GOLD + (255,))
    # 横杆
    d.rectangle([4, 6, 27, 7], fill=WOOD_D + (255,))
    d.line([(5, 6), (26, 6)], fill=WOOD_BASE + (255,))
    # 垂挂的暗红旗面（两条燕尾）
    for x in range(5, 27):
        fold = ((x - 5) // 3) % 3
        c = WINE_L if fold == 0 else (WINE if fold == 1 else WINE_D)
        for y in range(8, 39):
            if x in (5, 26) and y < 9:
                continue
            # 底部燕尾缺口
            notch = abs(x - 15.5) * 0.45
            if y > 38 - notch + (3 if x in range(13, 19) else 0):
                continue
            d.point((x, y), fill=c + (255,))
    # 旗面纹样：暗金圆环 + 菱形
    d.ellipse([11, 14, 21, 24], outline=GOLD_D + (255,))
    d.polygon([(16, 16), (19, 19), (16, 22), (13, 19)], fill=GOLD + (255,))
    d.polygon([(16, 17), (18, 19), (16, 21), (14, 19)], fill=WINE_D + (255,))
    # 旗底阴影
    d.line([(6, 8), (26, 8)], fill=(30, 10, 14, 220))
    return im


# ---------------------------------------------------------------- 预览拼图
def build_preview(previews):
    cols = 7
    rows = (len(previews) + cols - 1) // cols
    cw, chh, pad, lh = 64, 64, 10, 18
    sheet = Image.new('RGB', (cols * (cw + pad) + pad, rows * (chh + lh + pad) + pad), (16, 18, 24))
    d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(previews):
        cx = pad + (i % cols) * (cw + pad)
        cy = pad + (i // cols) * (chh + lh + pad)
        for yy in range(0, chh, 8):
            for xx in range(0, cw, 8):
                c = (44, 48, 58) if ((xx // 8 + yy // 8) % 2 == 0) else (32, 35, 44)
                d.rectangle([cx + xx, cy + yy, cx + xx + 7, cy + yy + 7], fill=c)
        sheet.paste(im, (cx, cy), im)
        d.text((cx, cy + chh + 2), name.replace('prelim_', ''), fill=(206, 206, 214))
    p = os.path.join(TMP, 'prelim_tiles_preview.png')
    sheet.save(p)
    print('preview ->', p)


if __name__ == '__main__':
    previews = []
    for i in (0, 1, 2):
        save(stone(i), 'prelim_stone_%d' % i, previews)
    for i in (0, 1):
        save(wood(i), 'prelim_wood_%d' % i, previews)
    for i in (0, 1):
        save(window(i), 'prelim_window_%d' % i, previews)
    for i in (0, 1):
        save(column(i), 'prelim_column_%d' % i, previews)
    for i in (0, 1):
        save(pillar(i), 'prelim_pillar_%d' % i, previews)
    for i in (0, 1):
        save(water(i), 'prelim_water_%d' % i, previews)
    for side in ('top', 'bottom', 'left', 'right'):
        save(make_lip(side), 'prelim_lip_' + side, previews)
    for side in ('top', 'bottom', 'left', 'right'):
        save(make_shadow(side), 'prelim_shadow_' + side, previews)
    st = stairs_top()
    save(st, 'prelim_stairs_top', previews)
    save(st.transpose(Image.TRANSPOSE), 'prelim_stairs_left', previews)
    save(edge_h(), 'prelim_edge_h', previews)
    save(banner(), 'prelim_banner', previews)
    save(prop_flag(), 'prop_prelim_flag', previews)
    build_preview(previews)
    print('done ->', OUT)
