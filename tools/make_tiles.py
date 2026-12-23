# -*- coding: utf-8 -*-
"""
Procedural 16-bit pixel tiles & props for NarutoTactics.
All art is drawn at logical resolution (1 art px = 2 output px) then nearest-upscaled to 64px tiles.
"""
import os, random, math
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img', 'tiles')
os.makedirs(OUT, exist_ok=True)
FONT = os.path.join(ROOT, 'assets', 'fonts', 'zpix.ttf')

# palette
G_BASE = (74, 138, 62)
G_LIGHT = (95, 162, 78)
G_LIGHTER = (118, 183, 92)
G_DARK = (58, 112, 54)
G_DARKER = (46, 92, 48)
P_BASE = (186, 144, 98)
P_LIGHT = (207, 168, 122)
P_DARK = (158, 118, 78)
P_DARKER = (128, 94, 62)
S_BASE = (132, 143, 162)
S_LIGHT = (168, 178, 194)
S_DARK = (102, 112, 132)
S_DARKER = (78, 86, 106)
S_GRASS = (86, 134, 82)
W_DEEP = (30, 86, 140)
W_BASE = (42, 108, 170)
W_MID = (62, 138, 200)
W_LIGHT = (100, 176, 228)
W_FOAM = (196, 232, 250)
WOOD_BASE = (160, 106, 62)
WOOD_LIGHT = (198, 142, 88)
WOOD_HL = (226, 172, 112)
WOOD_DARK = (120, 76, 44)
WOOD_DARKER = (86, 54, 34)
F_BASE = (52, 104, 54)
F_DARK = (40, 84, 46)
F_LIGHT = (72, 128, 64)
F_LITTER = (110, 84, 54)
ROCK_BASE = (112, 120, 138)
ROCK_LIGHT = (150, 158, 174)
ROCK_HL = (184, 191, 204)
ROCK_DARK = (84, 92, 110)
ROCK_DARKER = (62, 68, 86)
LEAF_D = (34, 86, 58)
LEAF_M = (48, 116, 70)
LEAF_L = (72, 148, 84)
LEAF_HL = (112, 184, 104)
TRUNK_D = (86, 58, 38)
TRUNK_M = (118, 82, 52)
TRUNK_L = (150, 108, 70)
RED = (188, 62, 48)
RED_D = (138, 38, 36)
RED_L = (224, 96, 64)
ROOF = (158, 64, 52)
ROOF_D = (112, 42, 42)
ROOF_L = (200, 100, 72)
WALL = (226, 208, 172)
WALL_D = (190, 168, 132)
INK = (38, 30, 40)


def up(im, k=2):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def rgba(im):
    return im.convert('RGBA')


def noise_pixels(d, w, h, colors, n, rng, avoid=None):
    for _ in range(n):
        x = rng.randrange(w); y = rng.randrange(h)
        d.point((x, y), fill=rng.choice(colors))


def save(im, name):
    im.save(os.path.join(OUT, name + '.png'))


# ---------------------------------------------------------------- grass
def make_grass(seed, flowers=False):
    rng = random.Random(seed)
    im = Image.new('RGB', (32, 32), G_BASE)
    d = ImageDraw.Draw(im)
    # soft patches
    for _ in range(5):
        cx, cy = rng.randrange(32), rng.randrange(32)
        rx, ry = rng.randint(3, 6), rng.randint(2, 4)
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=G_LIGHT if rng.random() < 0.55 else G_DARK)
    # re-noise so patches stay subtle
    px = im.load()
    for y in range(32):
        for x in range(32):
            r = rng.random()
            c = px[x, y]
            if r < 0.16:
                px[x, y] = (min(255, c[0] + 10), min(255, c[1] + 12), min(255, c[2] + 8))
            elif r < 0.30:
                px[x, y] = (max(0, c[0] - 10), max(0, c[1] - 10), max(0, c[2] - 6))
    # grass blades (tufts)
    for _ in range(7):
        x, y = rng.randrange(2, 29), rng.randrange(4, 30)
        d.line((x, y, x, y - 2), fill=G_DARKER)
        d.point((x + 1, y - 1), fill=G_LIGHTER)
        d.point((x - 1, y), fill=G_LIGHTER)
    if flowers:
        for _ in range(4):
            x, y = rng.randrange(3, 29), rng.randrange(3, 29)
            col = rng.choice([(246, 226, 122), (248, 246, 232), (244, 168, 190)])
            d.point((x, y), fill=col); d.point((x + 1, y), fill=col); d.point((x, y + 1), fill=col)
            d.point((x, y - 1), fill=G_DARKER)
    return up(im)


# ---------------------------------------------------------------- path (dirt)
def make_path(seed, edge_kind='center'):
    rng = random.Random(seed)
    im = Image.new('RGB', (32, 32), P_BASE)
    d = ImageDraw.Draw(im)
    for _ in range(6):
        cx, cy = rng.randrange(32), rng.randrange(32)
        rx, ry = rng.randint(3, 6), rng.randint(2, 4)
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=P_LIGHT if rng.random() < 0.5 else P_DARK)
    px = im.load()
    for y in range(32):
        for x in range(32):
            r = rng.random(); c = px[x, y]
            if r < 0.15:
                px[x, y] = (min(255, c[0] + 12), min(255, c[1] + 10), min(255, c[2] + 6))
            elif r < 0.28:
                px[x, y] = (max(0, c[0] - 14), max(0, c[1] - 12), max(0, c[2] - 8))
    # pebbles
    for _ in range(5):
        x, y = rng.randrange(3, 27), rng.randrange(3, 27)
        w = rng.choice([2, 3])
        d.rectangle((x, y, x + w, y + 1), fill=P_DARKER)
        d.line((x + 1, y, x + w, y), fill=(224, 196, 156))
    # grass fringe on grass edges
    if edge_kind == 'top':
        d.rectangle((0, 0, 31, 2), fill=G_BASE)
        for x in range(0, 32, 3):
            if rng.random() < 0.75:
                d.point((x + rng.randrange(2), 2 + rng.randrange(2)), fill=G_DARK)
    return up(im)


# ---------------------------------------------------------------- stone
def make_stone(seed, moss=False):
    rng = random.Random(seed)
    im = Image.new('RGB', (32, 32), S_BASE)
    d = ImageDraw.Draw(im)
    # 2x2 slabs 16x16
    for by in (0, 16):
        for bx in (0, 16):
            col = rng.choice([S_BASE, (138, 148, 166), (126, 137, 156)])
            d.rectangle((bx + 1, by + 1, bx + 14, by + 14), fill=col)
            d.line((bx + 1, by + 1, bx + 14, by + 1), fill=S_LIGHT)
            d.line((bx + 1, by + 1, bx + 1, by + 14), fill=S_LIGHT)
            d.line((bx + 1, by + 14, bx + 14, by + 14), fill=S_DARK)
            d.line((bx + 14, by + 1, bx + 14, by + 14), fill=S_DARK)
    # grout
    d.line((0, 0, 31, 0), fill=S_DARKER); d.line((0, 16, 31, 16), fill=S_DARKER)
    d.line((0, 0, 0, 31), fill=S_DARKER); d.line((16, 0, 16, 31), fill=S_DARKER)
    # cracks
    for _ in range(3):
        x, y = rng.randrange(2, 28), rng.randrange(2, 28)
        d.line((x, y, x + rng.choice([-3, 3]), y + rng.choice([2, 3, 4])), fill=S_DARKER)
    # speckle
    px = im.load()
    for _ in range(24):
        x, y = rng.randrange(32), rng.randrange(32)
        c = px[x, y]
        px[x, y] = (c[0] + 8, c[1] + 8, c[2] + 8) if rng.random() < 0.5 else (c[0] - 10, c[1] - 10, c[2] - 8)
    if moss:
        for _ in range(4):
            x, y = rng.randrange(2, 28), rng.choice([1, 15, 30])
            d.rectangle((x, y, x + rng.randint(1, 3), y + 1), fill=S_GRASS)
    return up(im)


# ---------------------------------------------------------------- water
def make_water(seed):
    rng = random.Random(seed)
    im = Image.new('RGB', (32, 32), W_BASE)
    d = ImageDraw.Draw(im)
    # horizontal bands
    for y in range(0, 32, 4):
        col = rng.choice([W_DEEP, W_BASE, W_MID, W_BASE, W_DEEP])
        d.rectangle((0, y, 31, y + 3), fill=col)
    # wavelets
    for _ in range(9):
        x = rng.randrange(0, 30); y = rng.randrange(1, 30)
        l = rng.choice([3, 4, 5, 6])
        d.line((x, y, min(31, x + l), y), fill=W_LIGHT)
        if rng.random() < 0.5:
            d.line((x + 1, y - 1, min(31, x + l - 1), y - 1), fill=W_FOAM)
        if rng.random() < 0.5:
            d.line((x + 1, y + 1, min(31, x + l - 1), y + 1), fill=W_DEEP)
    return up(im)


def make_water_edge(side):
    """32x32 edge overlay: dark bank + foam along one side. side: 0 top,1 right,2 bottom,3 left"""
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rng = random.Random(side + 7)
    # draw in top orientation then rotate
    d.rectangle((0, 0, 31, 2), fill=(24, 58, 92, 255))
    d.rectangle((0, 3, 31, 4), fill=(56, 128, 190, 255))
    for x in range(0, 32, 2):
        if rng.random() < 0.8:
            d.point((x + rng.randrange(2), 1 + rng.randrange(2)), fill=(150, 206, 240, 255))
    im = im.rotate(-90 * side)
    return up(im)


# ---------------------------------------------------------------- bridge
def make_bridge():
    im = Image.new('RGB', (32, 32), WOOD_BASE)
    d = ImageDraw.Draw(im)
    # planks: 4 planks of 8px, vertical (bridge runs left-right)
    for i in range(4):
        x0 = i * 8
        base = [WOOD_BASE, (168, 114, 68), (154, 100, 58), (174, 120, 74)][i]
        d.rectangle((x0, 0, x0 + 7, 31), fill=base)
        d.line((x0, 0, x0, 31), fill=WOOD_DARK)       # seam
        d.line((x0 + 1, 0, x0 + 1, 31), fill=WOOD_LIGHT)
        # wood grain
        d.line((x0 + 3, 4, x0 + 3, 11), fill=WOOD_DARK)
        d.line((x0 + 5, 16, x0 + 5, 24), fill=WOOD_DARK)
        d.line((x0 + 4, 9, x0 + 4, 13), fill=WOOD_HL)
    # top & bottom rails / beam
    d.rectangle((0, 0, 31, 3), fill=WOOD_DARK)
    d.line((0, 0, 31, 0), fill=WOOD_DARKER)
    d.line((0, 4, 31, 4), fill=WOOD_LIGHT)
    d.rectangle((0, 28, 31, 31), fill=WOOD_DARK)
    d.line((0, 28, 31, 28), fill=WOOD_LIGHT)
    d.line((0, 31, 31, 31), fill=WOOD_DARKER)
    # nails
    for x in (4, 12, 20, 28):
        d.point((x, 6), fill=WOOD_DARKER); d.point((x, 25), fill=WOOD_DARKER)
    return up(im)


def make_bridge_rail():
    """64x40 logical 32x20 railing overlay for top edge of bridge."""
    im = Image.new('RGBA', (32, 18), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # posts & rope rail
    d.rectangle((0, 2, 31, 4), fill=WOOD_DARK)
    d.line((0, 2, 31, 2), fill=WOOD_LIGHT)
    d.line((2, 8, 29, 8), fill=(214, 190, 140))  # rope
    for x in (4, 15, 26):
        d.rectangle((x, 0, x + 2, 12), fill=WOOD_DARK)
        d.line((x, 0, x, 11), fill=WOOD_LIGHT)
        d.point((x, 0), fill=WOOD_HL); d.point((x + 2, 0), fill=WOOD_HL)
        d.rectangle((x, 0, x + 2, 1), fill=RED)
        d.point((x + 1, 1), fill=RED_L)
    return up(im)


# ---------------------------------------------------------------- forest floor
def make_forest_floor(seed):
    rng = random.Random(seed)
    im = Image.new('RGB', (32, 32), F_BASE)
    d = ImageDraw.Draw(im)
    for _ in range(7):
        cx, cy = rng.randrange(32), rng.randrange(32)
        rx, ry = rng.randint(3, 6), rng.randint(2, 4)
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=rng.choice([F_DARK, F_LIGHT]))
    # leaf litter and roots
    for _ in range(10):
        x, y = rng.randrange(2, 28), rng.randrange(2, 28)
        d.point((x, y), fill=F_LITTER); d.point((x + 1, y), fill=F_LITTER)
        d.point((x, y + 1), fill=F_DARK)
    for _ in range(5):
        x, y = rng.randrange(2, 28), rng.randrange(4, 29)
        d.line((x, y, x, y - 2), fill=(30, 66, 40))
        d.point((x + 1, y - 1), fill=(90, 146, 72))
    return up(im)


# ---------------------------------------------------------------- rock / cliff tile
def make_rock(seed, variant=0):
    rng = random.Random(seed)
    im = Image.new('RGB', (32, 32), ROCK_DARK)
    d = ImageDraw.Draw(im)
    # big chunky rocks
    d.polygon([(0, 12), (3, 4), (10, 1), (16, 6), (15, 16), (8, 21), (1, 18)], fill=ROCK_BASE)
    d.polygon([(16, 6), (22, 2), (30, 5), (31, 14), (25, 18), (15, 16)], fill=(104, 112, 130))
    d.polygon([(2, 18), (8, 21), (15, 16), (25, 18), (29, 24), (22, 30), (10, 31), (3, 27)], fill=(94, 102, 122))
    # highlight facets
    d.line((3, 4, 10, 1), fill=ROCK_HL); d.line((10, 1, 16, 6), fill=ROCK_LIGHT)
    d.line((17, 6, 22, 2), fill=ROCK_LIGHT); d.line((22,2,30,5), fill=ROCK_LIGHT)
    d.line((4, 19, 8, 21), fill=ROCK_LIGHT); d.line((16, 17, 24, 18), fill=ROCK_LIGHT)
    # cracks / dark gaps
    d.line((15, 6, 15, 16), fill=ROCK_DARKER); d.line((15, 16, 22, 19), fill=ROCK_DARKER)
    d.line((8, 21, 9, 30), fill=ROCK_DARKER); d.line((1, 18, 8, 21), fill=ROCK_DARKER)
    # moss
    for _ in range(4):
        x, y = rng.randrange(2, 28), rng.randrange(2, 8)
        d.rectangle((x, y, x + 2, y + 1), fill=(74, 112, 72))
    px = im.load()
    for _ in range(20):
        x, y = rng.randrange(32), rng.randrange(32); c = px[x, y]
        px[x, y] = (c[0] + 8, c[1] + 8, c[2] + 8) if rng.random() < 0.5 else (max(0, c[0] - 8), max(0, c[1] - 8), max(0, c[2] - 8))
    return up(im)


# ---------------------------------------------------------------- props (logical sizes)
def draw_circle_cluster(d, cx, cy, r, palette, seed):
    rng = random.Random(seed)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=INK)
    d.ellipse((cx - r + 1, cy - r + 1, cx + r - 1, cy + r - 1), fill=palette[0])
    # shade bottom-right
    d.pieslice((cx - r + 2, cy - r + 2, cx + r - 2, cy + r - 2), 20, 150, fill=palette[1])
    # inner highlight blobs
    for _ in range(4):
        bx = cx + rng.randint(-r // 2, r // 3); by = cy + rng.randint(-r // 2, r // 3)
        br = rng.randint(1, max(1, r // 3))
        d.ellipse((bx - br, by - br, bx + br, by + br), fill=palette[2] if rng.random() < 0.6 else palette[1])
    # top-left highlight
    d.arc((cx - r + 2, cy - r + 2, cx + r - 2, cy + r - 2), 190, 280, fill=palette[3])
    d.point((cx - r // 2, cy - r // 2), fill=palette[3])


def make_tree(variant=0):
    """logical 42x50 -> 84x100 px; ground anchor = bottom center."""
    W, H = 44, 52
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rng = random.Random(40 + variant)
    gx = 22
    # trunk
    d.polygon([(gx - 4, 51), (gx - 3, 34), (gx + 3, 34), (gx + 4, 51)], fill=INK)
    d.polygon([(gx - 3, 50), (gx - 2, 35), (gx + 2, 35), (gx + 3, 50)], fill=TRUNK_M)
    d.line((gx - 1, 36, gx - 2, 50), fill=TRUNK_D)
    d.line((gx + 1, 37, gx + 1, 48), fill=TRUNK_L)
    # roots
    d.line((gx - 3, 50, gx - 7, 52), fill=INK); d.line((gx + 3, 50, gx + 7, 52), fill=INK)
    d.line((gx - 3, 49, gx - 6, 51), fill=TRUNK_M); d.line((gx + 3, 49, gx + 6, 51), fill=TRUNK_M)
    pal = [LEAF_M, LEAF_D, LEAF_L, LEAF_HL]
    if variant == 0:
        draw_circle_cluster(d, 22, 22, 15, pal, 1)
        draw_circle_cluster(d, 12, 28, 9, pal, 2)
        draw_circle_cluster(d, 32, 28, 9, pal, 3)
        draw_circle_cluster(d, 18, 13, 9, pal, 4)
        draw_circle_cluster(d, 28, 14, 8, pal, 5)
    else:
        # pine-ish layered tree
        draw_circle_cluster(d, 22, 18, 13, pal, 11)
        draw_circle_cluster(d, 22, 28, 15, pal, 12)
        draw_circle_cluster(d, 13, 33, 8, pal, 13)
        draw_circle_cluster(d, 31, 33, 8, pal, 14)
        draw_circle_cluster(d, 22, 9, 7, pal, 15)
    # tiny highlights
    for _ in range(10):
        x = rng.randint(8, 36); y = rng.randint(4, 34)
        if im.getpixel((x, y))[3] > 0 and im.getpixel((x, y))[1] > 100:
            d.point((x, y), fill=(150, 210, 120, 255))
    return up(im)


def make_bush():
    W, H = 24, 16
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pal = [LEAF_M, LEAF_D, LEAF_L, LEAF_HL]
    draw_circle_cluster(d, 8, 8, 6, pal, 21)
    draw_circle_cluster(d, 16, 8, 6, pal, 22)
    draw_circle_cluster(d, 12, 5, 5, pal, 23)
    return up(im)


def make_torii():
    """logical 44x48 -> 88x96"""
    W, H = 44, 48
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # pillars
    for x in (9, 31):
        d.rectangle((x - 2, 10, x + 3, 47), fill=INK)
        d.rectangle((x - 1, 11, x + 2, 47), fill=RED)
        d.line((x - 1, 11, x - 1, 47), fill=RED_L)
        d.line((x + 2, 11, x + 2, 47), fill=RED_D)
        d.rectangle((x - 2, 8, x + 3, 11), fill=INK)
        d.rectangle((x - 2, 41, x + 3, 44), fill=INK)
        d.rectangle((x - 1, 42, x + 2, 43), fill=(52, 40, 38))
    # top lintel (kasagi) curved ends
    d.polygon([(1, 5), (4, 2), (40, 2), (43, 5), (43, 8), (1, 8)], fill=INK)
    d.polygon([(2, 5), (5, 3), (39, 3), (42, 5), (42, 7), (2, 7)], fill=RED_D)
    d.line((5, 4, 39, 4), fill=RED_L)
    # second beam (nuki)
    d.rectangle((3, 14, 41, 17), fill=INK)
    d.rectangle((4, 15, 40, 16), fill=RED)
    # center tablet
    d.rectangle((18, 9, 26, 16), fill=INK)
    d.rectangle((19, 10, 25, 15), fill=(242, 222, 170))
    try:
        f = ImageFont.truetype(FONT, 7)
        d.text((20, 8), '忍', font=f, fill=INK)
    except Exception:
        pass
    return up(im)


def make_lantern():
    """logical 16x26 -> 32x52 stone lantern."""
    W, H = 16, 26
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle((5, 22, 10, 25), fill=INK); d.rectangle((6, 22, 9, 24), fill=ROCK_BASE)
    d.rectangle((6, 15, 9, 22), fill=INK); d.rectangle((7, 15, 8, 21), fill=ROCK_LIGHT)
    d.rectangle((4, 13, 11, 15), fill=INK); d.rectangle((5, 13, 10, 14), fill=ROCK_BASE)
    d.rectangle((3, 8, 12, 13), fill=INK)
    d.rectangle((4, 9, 11, 12), fill=(246, 214, 120)); d.rectangle((6, 10, 9, 11), fill=(255, 244, 190))
    d.rectangle((4, 9, 4, 12), fill=ROCK_LIGHT); d.rectangle((11, 9, 11, 12), fill=ROCK_DARK)
    # roof
    d.polygon([(1, 8), (4, 4), (11, 4), (14, 8)], fill=INK)
    d.polygon([(2, 7), (5, 5), (10, 5), (13, 7)], fill=ROOF)
    d.line((5, 5, 10, 5), fill=ROOF_L)
    d.rectangle((7, 2, 8, 4), fill=INK)
    return up(im)


def make_house():
    """logical 58x46 -> 116x92"""
    W, H = 58, 46
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # walls
    d.rectangle((8, 22, 49, 45), fill=INK)
    d.rectangle((9, 23, 48, 44), fill=WALL)
    d.rectangle((9, 36, 48, 44), fill=WALL_D)
    # timber frame
    for x in (9, 20, 37, 48):
        d.line((x, 23, x, 44), fill=(104, 72, 52))
    # door
    d.rectangle((25, 29, 33, 44), fill=INK)
    d.rectangle((26, 30, 32, 44), fill=(120, 78, 50))
    d.line((29, 30, 29, 44), fill=(86, 54, 34))
    # windows (shoji glowing)
    for x0 in (12, 39):
        d.rectangle((x0, 27, x0 + 6, 33), fill=INK)
        d.rectangle((x0 + 1, 28, x0 + 5, 32), fill=(250, 224, 150))
        d.line((x0 + 3, 28, x0 + 3, 32), fill=(120, 84, 54))
        d.line((x0 + 1, 30, x0 + 5, 30), fill=(120, 84, 54))
    # roof (hipped, with overhang)
    d.polygon([(2, 24), (10, 10), (24, 5), (34, 5), (48, 10), (56, 24)], fill=INK)
    d.polygon([(5, 21), (12, 11), (25, 7), (33, 7), (46, 11), (53, 21)], fill=ROOF)
    # roof tiles stripes
    for x in range(8, 52, 4):
        d.line((x, 20, 29, 7), fill=ROOF_D)
    d.line((14, 12, 44, 12), fill=ROOF_L)
    d.line((8, 21, 50, 21), fill=ROOF_L)
    # ridge ornament
    d.rectangle((24, 4, 34, 6), fill=INK); d.rectangle((25, 4, 33, 5), fill=ROOF_D)
    return up(im)


def make_banner():
    """logical 14x30 -> 28x60 red war banner with 忍"""
    W, H = 14, 32
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle((6, 0, 7, 31), fill=INK); d.line((6, 1, 6, 30), fill=(160, 118, 82))
    d.rectangle((1, 3, 12, 24), fill=INK)
    d.rectangle((2, 4, 11, 23), fill=RED)
    d.line((2, 4, 2, 23), fill=RED_L)
    d.line((11, 4, 11, 23), fill=RED_D)
    d.polygon([(2, 24), (5, 22), (8, 26), (11, 22), (11, 24), (8, 28), (5, 24), (2, 26)], fill=RED_D)
    try:
        f = ImageFont.truetype(FONT, 12)
        d.text((3, 6), '忍', font=f, fill=(250, 236, 200))
    except Exception:
        pass
    return up(im)


def make_statue():
    """logical 30x50 guardian statue -> 60x100"""
    W, H = 30, 50
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # pedestal
    d.rectangle((3, 40, 26, 49), fill=INK); d.rectangle((4, 41, 25, 48), fill=ROCK_DARK)
    d.rectangle((6, 38, 23, 41), fill=INK); d.rectangle((7, 38, 22, 40), fill=ROCK_BASE)
    # robed body
    d.polygon([(8, 39), (9, 22), (13, 16), (17, 16), (21, 22), (22, 39)], fill=INK)
    d.polygon([(9, 38), (10, 23), (14, 18), (16, 18), (20, 23), (21, 38)], fill=ROCK_BASE)
    d.line((11, 24, 11, 37), fill=ROCK_LIGHT); d.line((19, 24, 19, 37), fill=ROCK_DARK)
    # arms folded
    d.line((11, 26, 19, 29), fill=ROCK_DARK); d.line((19, 26, 11, 29), fill=ROCK_DARK)
    # head
    d.ellipse((10, 9, 20, 19), fill=INK); d.ellipse((11, 10, 19, 18), fill=ROCK_BASE)
    d.arc((12, 11, 18, 17), 200, 320, fill=ROCK_LIGHT)
    # crown / headband
    d.rectangle((10, 8, 20, 10), fill=INK); d.rectangle((11, 8, 19, 9), fill=ROCK_LIGHT)
    # eyes
    d.point((13, 14), fill=INK); d.point((17, 14), fill=INK)
    # moss
    d.line((10, 23, 13, 22), fill=(74, 112, 72)); d.line((18, 36, 21, 36), fill=(74, 112, 72))
    return up(im)


def make_arrow():
    """logical 16x10 -> 32x20 cursor arrow"""
    im = Image.new('RGBA', (17, 13), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(1, 1), (15, 6), (9, 7), (11, 11), (8, 12), (6, 8), (1, 11)], fill=(255, 222, 90, 255), outline=(60, 30, 20, 255))
    d.line((2, 2, 13, 6), fill=(255, 250, 210, 255))
    return up(im)


# ---------------------------------------------------------------- build
def build():
    for i, seed in enumerate([11, 12, 13]):
        save(make_grass(seed, flowers=(i == 2)), f'grass_{i}')
    for i, seed in enumerate([21, 22, 23]):
        save(make_path(seed), f'path_{i}')
    for i, seed in enumerate([31, 32]):
        save(make_stone(seed, moss=(i == 1)), f'stone_{i}')
    for i, seed in enumerate([41, 42]):
        save(make_water(seed), f'water_{i}')
    for s in range(4):
        save(make_water_edge(s), f'water_edge_{s}')
    save(make_bridge(), 'bridge')
    save(make_bridge_rail(), 'bridge_rail')
    for i, seed in enumerate([51, 52]):
        save(make_forest_floor(seed), f'forest_{i}')
    for i, seed in enumerate([61, 62]):
        save(make_rock(seed, i), f'rock_{i}')
    save(make_tree(0), 'prop_tree_0')
    save(make_tree(1), 'prop_tree_1')
    save(make_bush(), 'prop_bush')
    save(make_torii(), 'prop_torii')
    save(make_lantern(), 'prop_lantern')
    save(make_house(), 'prop_house')
    save(make_banner(), 'prop_banner')
    save(make_statue(), 'prop_statue')
    save(make_arrow(), 'cursor_arrow')
    print('tiles done')


if __name__ == '__main__':
    build()
