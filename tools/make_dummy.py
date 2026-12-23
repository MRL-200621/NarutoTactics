# -*- coding: utf-8 -*-
"""Draw the practice-mode training dummy sprite (40x56, 1 static frame).
Run: python tools/make_dummy.py
Outputs assets/img/units/training_dummy.png + .json (metadata read by gen_assetmeta.py)."""
import os, json, math
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img', 'units')
os.makedirs(OUT, exist_ok=True)

W, H = 40, 56
img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
px = img.load()

OUTLINE = (30, 20, 14, 255)
# wood ramp dark -> bright
WOOD = [(66, 40, 24, 255), (96, 62, 34, 255), (128, 84, 46, 255), (164, 112, 62, 255), (200, 148, 88, 255), (232, 186, 122, 255)]
STRAW_D = (150, 110, 40, 255)
STRAW = (208, 164, 66, 255)
STRAW_L = (240, 208, 112, 255)
ROPE_D = (146, 118, 74, 255)
ROPE = (196, 168, 112, 255)
ROPE_L = (234, 212, 160, 255)
RED = (196, 52, 42, 255)
RED_D = (138, 32, 28, 255)
CREAM = (244, 230, 198, 255)
CREAM_D = (204, 184, 146, 255)
IRON = (92, 98, 112, 255)
IRON_L = (132, 140, 156, 255)


def setpx(x, y, c):
    if 0 <= x < W and 0 <= y < H:
        px[x, y] = c


def wood_ramp(l):
    i = max(0, min(len(WOOD) - 1, int(l * len(WOOD))))
    return WOOD[i]


# ---------------- base beam + diagonal braces ----------------
for y in range(51, 56):
    t = (y - 51) / 4.0
    for x in range(4, 36):
        # cut corners for a rounded pixel beam
        if (x + y) < 54 or (x + y) > 96:
            continue
        if y >= 54 and (x < 6 or x > 33):
            continue
        l = 0.78 - t * 0.55
        if t < 0.12:
            l = 0.9
        setpx(x, y, wood_ramp(l))
for x in range(4, 36):
    if px[x, 51][3] == 0:
        continue
    setpx(x, 51, (232, 186, 122, 255) if 6 <= x <= 33 else WOOD[3])
# iron brackets on the base
for bx in (8, 29):
    for y in range(51, 56):
        for x in range(bx, bx + 3):
            if px[x, y][3] == 0:
                continue
            if y == 51:
                setpx(x, y, IRON_L)
            elif y >= 54:
                setpx(x, y, (62, 66, 78, 255))
            else:
                setpx(x, y, IRON)
# braces
for i in range(9):
    setpx(15 - i, 50 - (i // 3), WOOD[2])
    setpx(24 + i, 50 - (i // 3), WOOD[1])
    setpx(15 - i, 51 - (i // 3), WOOD[1])
    setpx(24 + i, 51 - (i // 3), WOOD[0])

# ---------------- vertical post (x 17..22, y 16..50) ----------------
for y in range(16, 51):
    for x in range(17, 23):
        t = (x - 17) / 5.0  # 0 left .. 1 right
        l = 0.86 - t * 0.62
        if x == 17:
            l = 0.95
        if x == 22:
            l = 0.30
        setpx(x, y, wood_ramp(l))
# wood grain knots
for ky in (30, 38, 45):
    setpx(19, ky, WOOD[1]); setpx(20, ky + 1, WOOD[1]); setpx(19, ky + 2, WOOD[2])

# ---------------- head ball (wooden, shaded from top-left) ----------------
hcx, hcy, hrx, hry = 19.5, 8.0, 8.2, 8.0
for y in range(0, 17):
    for x in range(11, 29):
        dx = (x - hcx) / hrx
        dy = (y - hcy) / hry
        d = dx * dx + dy * dy
        if d <= 1.0:
            light = 0.62 - dx * 0.34 - dy * 0.42
            if d > 0.72:
                light -= 0.12
            setpx(x, y, wood_ramp(max(0.02, min(0.99, light))))
# specular glint
for (gx, gy) in ((16, 3), (17, 2), (16, 4)):
    setpx(gx, gy, WOOD[5])
# painted red band on the forehead of the ball
for x in range(14, 26):
    dx = (x - hcx) / hrx
    if abs(dx) < 0.92:
        yy = 6.0 + abs(dx) * 1.2
        y0 = int(round(yy))
        col = RED if dx < 0.25 else RED_D
        for k in (0, 1):
            if px[x, y0 + k][3] != 0:
                setpx(x, y0 + k, col)

# ---------------- crossbar arms (x 2..37, y 21..26) ----------------
for y in range(21, 27):
    t = (y - 21) / 5.0
    l = 0.84 - t * 0.58
    if y == 21:
        l = 0.92
    if y == 26:
        l = 0.28
    for x in range(2, 38):
        # rounded end caps
        if x == 2 and (y == 21 or y == 26):
            continue
        if x == 37 and (y == 21 or y == 26):
            continue
        if x == 2 and y in (22, 25):
            l2 = l * 0.82
        else:
            l2 = l
        # subtle horizontal wood grain variation
        g = 0.04 * math.sin(x * 0.9 + y * 1.7)
        setpx(x, y, wood_ramp(max(0.02, min(0.98, l2 + g))))
# arm-tip straw wraps (left & right)
for (x0, x1) in ((5, 8), (31, 34)):
    for y in range(20, 28):
        for x in range(x0, x1 + 1):
            if 21 <= y <= 26 and 2 <= x <= 37:
                continue
            setpx(x, y, STRAW if (x + y) % 2 == 0 else STRAW_D)
    for x in range(x0, x1 + 1):
        if x == x0:
            col = ROPE_L
        elif x == x1:
            col = ROPE_D
        else:
            col = ROPE if (x % 2 == 0) else ROPE_D
        for y in range(21, 27):
            setpx(x, y, col)
        setpx(x, 20, STRAW_L if x % 2 == 0 else STRAW)
        setpx(x, 27, STRAW_D)

# ---------------- neck rope wrap ----------------
for x in range(14, 26):
    for y in range(14, 18):
        if px[x, y][3] == 0:
            continue
        if y == 14:
            col = ROPE_L
        elif y == 17:
            col = ROPE_D
        else:
            col = ROPE if (y == 15 if x % 2 == 0 else y == 16) else ROPE_D
        if (y == 15 and x % 2 == 0) or (y == 16 and x % 2 == 1):
            col = ROPE_L
        setpx(x, y, col)
# knot hanging on the right of the neck
for (kx, ky, kc) in ((25, 15, ROPE), (26, 16, ROPE_L), (26, 17, ROPE), (26, 18, ROPE_D), (27, 17, ROPE), (27, 18, ROPE_D)):
    setpx(kx, ky, kc)

# ---------------- target board (x 10..29, y 28..45) ----------------
bx0, bx1, by0, by1 = 10, 29, 28, 45
for y in range(by0, by1 + 1):
    for x in range(bx0, bx1 + 1):
        # cut corners (2px)
        cxd = min(x - bx0, bx1 - x)
        cyd = min(y - by0, by1 - y)
        if cxd + cyd < 2:
            continue
        # wooden frame 2px
        edge = min(cxd, cyd)
        if edge < 2:
            l = 0.72 - (y - by0) / float(by1 - by0) * 0.35
            if edge == 0:
                l -= 0.18
            if x <= bx0 + 2 and y <= by0 + 3:
                l = 0.85
            if y > by1 - 2:
                l = 0.26
            if x > bx1 - 2:
                l = 0.32
            setpx(x, y, wood_ramp(max(0.02, min(0.98, l))))
        else:
            # painted face with bullseye
            tcx, tcy = 19.5, 36.5
            dx = x - tcx
            dy = y - tcy
            d = math.hypot(dx, dy)
            if d <= 2.1:
                col = RED_D if (dx * 0.7 + dy * 0.7) > 1.0 else RED
            elif d <= 3.9:
                col = CREAM_D if (dx * 0.7 + dy * 0.7) > 1.8 else CREAM
            elif d <= 5.5:
                col = RED_D if (dx * 0.7 + dy * 0.7) > 1.6 else RED
            else:
                col = CREAM_D if (dx * 0.6 + dy * 0.8) > 2.6 else CREAM
            setpx(x, y, col)
# small nails in the board corners
for (nx, ny) in ((12, 30), (27, 30), (12, 43), (27, 43)):
    setpx(nx, ny, IRON_L); setpx(nx + (0 if nx < 20 else 0), ny + 1, IRON)

# ---------------- straw skirt (y 45..52) ----------------
for y in range(45, 53):
    for x in range(8, 32):
        half = 2.5 + (y - 45) * 1.18
        dx = abs(x - 19.5)
        if dx > half:
            continue
        # jagged fringe bottom
        strand = (x * 7 + 3) % 5
        limit = 50 + (strand % 2)
        if y > limit:
            continue
        if y == 50 and (strand == 0):
            continue
        if strand == 0:
            col = STRAW_D
        elif strand == 1:
            col = STRAW_L
        elif strand == 2:
            col = STRAW
        elif strand == 3:
            col = STRAW_L if dx < half * 0.6 else STRAW
        else:
            col = STRAW_D if dx > half * 0.7 else STRAW
        # bottom tips darker
        if y == limit:
            col = STRAW_D
        setpx(x, y, col)
# rope belt over the top of the straw skirt
for x in range(12, 28):
    for y in (44, 45):
        if px[x, y][3] == 0 and y == 44:
            continue
        if y == 44:
            col = ROPE_L if x % 2 == 0 else ROPE
        else:
            col = ROPE_D if x % 3 == 0 else ROPE
        setpx(x, y, col)
# hanging rope tail
for (kx, ky, kc) in ((26, 45, ROPE), (27, 46, ROPE_L), (27, 47, ROPE), (28, 47, ROPE_D), (27, 48, ROPE_D)):
    setpx(kx, ky, kc)

# ---------------- auto 1px outline ----------------
opaque = [[px[x, y][3] > 0 for x in range(W)] for y in range(H)]
for y in range(H):
    for x in range(W):
        if opaque[y][x]:
            continue
        near = False
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and opaque[ny][nx]:
                near = True
                break
        if near:
            px[x, y] = OUTLINE

png_path = os.path.join(OUT, 'training_dummy.png')
img.save(png_path)
with open(os.path.join(OUT, 'training_dummy.json'), 'w', encoding='utf-8') as f:
    json.dump({"w": W, "h": H, "n": 1, "fps": 1, "static": True}, f)
if '--preview' in os.sys.argv:
    img.resize((W * 8, H * 8), Image.NEAREST).save(os.path.join(os.path.dirname(OUT), 'training_dummy_preview_x8.png'))
print('saved', png_path)
