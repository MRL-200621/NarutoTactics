# -*- coding: utf-8 -*-
"""从 D:/BaiduNetdiskDownload/忍界战旗素材/宁次/宁次.png（修改后的角色动作表）提取宁次动作条 + 立绘 / 头像 / 奥义图。
不缩放角色像素，只做纯色背景抠图 + 逐帧裁切 + 自动对齐：
  - 水平锚点：蓝色凉鞋（脚底接触地面）中点 → 角色色块脚部 → 角色色块重心 → 特效/包围盒中心（回天旋风帧）
  - 垂直锚点：角色像素最低点落在统一地面基线（回天旋风帧用特效底边），特效尘土不抬高人物
  - 素材原画默认朝左，统一逐帧水平翻转朝右（与游戏 facing=1 朝右的约定一致）
  - 元数据写入 anchor [ax, ay]（脚底中心在单元格内的像素坐标）与 ch（内容高度）
运行：python tools/prepare_neji.py
"""
import os, json
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = r'D:/BaiduNetdiskDownload/忍界战旗素材/宁次/宁次.png'
IMG = os.path.join(ROOT, 'assets', 'img')
OUT_UNITS = os.path.join(IMG, 'units')
os.makedirs(OUT_UNITS, exist_ok=True)
BG = np.array([111, 127, 135])

im = Image.open(SRC).convert('RGB')
arr = np.array(im).astype(int)
dist = np.abs(arr - BG).max(axis=2)
mask = dist > 22
H, W = mask.shape

# ---------- 角色色板（用于区分角色本体像素与金色/尘土特效像素） ----------
# 待机行走等无特效行里的颜色都是角色本体配色；连击 / 六十四掌动作里裤子的两种紫色阴影也补进来
idle_sub = arr[50:112, 90:695][mask[50:112, 90:695]]
CHAR_PAL = set(map(tuple, idle_sub.reshape(-1, 3).tolist()))
CHAR_PAL.update([(115, 99, 132), (156, 132, 173)])
CHAR_PAL = np.array(sorted(CHAR_PAL), dtype=int)

def build_char_map():
    flat = arr.reshape(-1, 3)
    uniq, inv = np.unique(flat, axis=0, return_inverse=True)
    is_char = np.zeros(len(uniq), dtype=bool)
    for i, c in enumerate(uniq):
        if np.abs(CHAR_PAL - c).max(axis=1).min() <= 6:
            is_char[i] = True
    return is_char[inv.reshape(-1)].reshape(H, W)

CHAR_MAP = build_char_map() & mask
# 蓝色凉鞋（角色脚部，最可靠的水平锚点）
SANDAL_MAP = (((np.abs(arr - np.array([0, 0, 136])).max(axis=2) <= 18) |
               (np.abs(arr - np.array([32, 72, 240])).max(axis=2) <= 30)) & mask)

# ---------- connected components (8-conn) ----------
seen = np.zeros_like(mask, dtype=bool)
comps = []
for y in range(H):
    xs = np.where(mask[y] & ~seen[y])[0]
    for x in xs:
        if seen[y, x]: continue
        stack = [(int(y), int(x))]; seen[y, x] = True
        x0 = x1 = int(x); y0 = y1 = int(y); area = 0
        while stack:
            cy, cx = stack.pop(); area += 1
            if cx < x0: x0 = cx
            if cx > x1: x1 = cx
            if cy < y0: y0 = cy
            if cy > y1: y1 = cy
            for dy in (-1, 0, 1):
                ny = cy + dy
                if ny < 0 or ny >= H: continue
                for dx in (-1, 0, 1):
                    nx = cx + dx
                    if nx < 0 or nx >= W: continue
                    if mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; stack.append((ny, nx))
        if area >= 12:
            comps.append((int(x0), int(y0), int(x1 + 1), int(y1 + 1), int(area)))

# 只保留动作区的大组件用于列投影（滤掉尘土小颗粒 / 文字）
core = np.zeros_like(mask)
for (x0, y0, x1, y1, area) in comps:
    if area >= 150 and x0 >= 70:
        core[y0:y1, x0:x1] |= mask[y0:y1, x0:x1]

def comp_frames(y0, y1, min_area=200, min_x=100):
    cs = [c for c in comps if c[0] >= min_x and c[1] >= y0 - 2 and c[3] <= y1 + 2 and c[4] >= min_area]
    cs.sort(key=lambda c: c[0])
    return [(c[0], c[1], c[2], c[3]) for c in cs]

def colrun_frames(y0, y1, gap=2, x_min=70):
    cols = core[y0:y1, x_min:].sum(axis=0) > 0
    runs = []; x = 0; n = len(cols)
    while x < n:
        if cols[x]:
            s = x; last = x
            while x < n:
                if cols[x]: last = x
                elif x - last > gap: break
                x += 1
            runs.append((s + x_min, last + 1 + x_min))
        else:
            x += 1
    frames = []
    for (xa, xb) in runs:
        sub = mask[y0:y1, xa:xb]
        ys, xs = np.where(sub)
        if len(xs) == 0: continue
        frames.append((xa + int(xs.min()), y0 + int(ys.min()), xa + int(xs.max()) + 1, y0 + int(ys.max()) + 1))
    return frames

# 动作定义：name -> (frames, durs, anchor_mode)
# anchor_mode:
#   'ground'  = 蓝色凉鞋中点 / 角色脚部 / 角色重心；垂直用角色最低点（尘土不抬高人物）
#   'centroid'= 角色色块重心（移动动作：奔跑时双脚前后交替，重心保持稳定才是原地跑）
#   'kaiten'  = 回天：有凉鞋用凉鞋、只露出上半身/被旋风包裹用角色重心、纯旋风帧用旋风上半部轮廓中心；垂直用特效底边
SPEC = [
    ('neji_idle',  comp_frames(50, 112),          [220, 220, 260], 'ground'),
    ('neji_attack', comp_frames(112, 172),        [70, 70, 90, 150], 'ground'),
    ('neji_cast',  comp_frames(172, 230),         [70, 70, 80, 80, 90, 90, 110], 'ground'),
    ('neji_hurt',  comp_frames(230, 292),         [100, 100, 140], 'ground'),
    ('neji_low',   comp_frames(292, 350),         [300, 300, 400], 'ground'),
    ('neji_faint', comp_frames(350, 400),         [120, 180, 400], 'ground'),
    ('neji_move',  comp_frames(400, 470),         [70, 70, 80, 80, 80, 90], 'centroid'),
    ('neji_kaiten', colrun_frames(483, 556, 2) + colrun_frames(571, 643, 2) + colrun_frames(661, 736, 2) + colrun_frames(753, 803, 2),
     [40, 35, 35, 40, 40, 40, 40, 40, 40, 40, 40, 40, 45, 45, 50, 55, 60, 65, 70, 75, 80], 'kaiten'),
    ('neji_combo', colrun_frames(836, 893, 2) + colrun_frames(898, 957, 2),
     [40, 35, 35, 35, 35, 35, 35, 35, 40, 40, 40, 40, 35, 35, 35, 35, 35, 35, 40, 40, 45, 55], 'ground'),
    ('neji_64hit', colrun_frames(989, 1051, 2) + colrun_frames(1057, 1105, 2) + colrun_frames(1110, 1163, 2) + colrun_frames(1170, 1217, 2) + colrun_frames(1223, 1279, 2) + colrun_frames(1283, 1333, 2) + colrun_frames(1342, 1389, 2),
     [30] * 34 + [35] * 10 + [45, 50, 55, 60, 70, 80], 'ground'),
]

def frame_anchor(fx0, fy0, fx1, fy1, mode):
    """返回 (ax, ay, tag)：ax 为水平根锚点（原图坐标 float），ay 为脚底基线（原图坐标 float）。"""
    cm = CHAR_MAP[fy0:fy1, fx0:fx1]
    ys, xs = np.where(cm)
    charN = len(xs)
    sm = SANDAL_MAP[fy0:fy1, fx0:fx1]
    sys_, sxs = np.where(sm)
    sandalN = len(sxs)
    bbox_mid = (fx0 + fx1) / 2.0
    bbox_bottom = float(fy1)

    if mode == 'kaiten':
        if sandalN >= 20:
            return fx0 + (sxs.min() + sxs.max() + 1) / 2.0, bbox_bottom, 'sandal'
        if charN >= 250:
            return fx0 + float(xs.mean()), bbox_bottom, 'charC'
        # 纯旋风帧：取上半部轮廓中点（穹顶中心即宁次的旋转轴）
        oys, oxs = np.where(mask[fy0:fy1, fx0:fx1])
        if len(oxs):
            ymin = oys.min(); hh = oys.max() - ymin + 1
            sel = oys <= ymin + int(hh * 0.5)
            return fx0 + (oxs[sel].min() + oxs[sel].max() + 1) / 2.0, bbox_bottom, 'dome'
        return bbox_mid, bbox_bottom, 'bbox'

    if mode == 'centroid':
        if charN >= 100:
            return fx0 + float(xs.mean()), bbox_bottom, 'charC'
        if sandalN >= 14:
            return fx0 + (sxs.min() + sxs.max() + 1) / 2.0, bbox_bottom, 'sandal'
        return bbox_mid, bbox_bottom, 'bbox'

    # 'ground'：脚底水平锚点；垂直基线取角色像素最低点（尘土/特效延伸到脚下时不抬高人物）
    ay = (fy0 + ys.max() + 1) if charN >= 60 else bbox_bottom
    if sandalN >= 14:
        return fx0 + (sxs.min() + sxs.max() + 1) / 2.0, float(ay), 'sandal'
    if charN >= 100:
        ymax = ys.max()
        sel = ys >= max(0, ymax - 11)
        return fx0 + (xs[sel].min() + xs[sel].max() + 1) / 2.0, float(ay), 'feet'
    return bbox_mid, float(ay), 'bbox'

def make_strip(name, frames, durs, mode, pad=2, mirror=True):
    if not frames:
        print('NO FRAMES', name); return
    if len(durs) != len(frames):
        print('WARN durs', name, len(durs), '!=', len(frames))
        durs = (durs + [durs[-1]] * len(frames))[:len(frames)]
    info = []
    maxL = maxR = maxUp = maxDown = 0.0
    maxH = 0
    for (fx0, fy0, fx1, fy1) in frames:
        ax, ay, tag = frame_anchor(fx0, fy0, fx1, fy1, mode)
        L = ax - fx0; R = fx1 - ax; U = ay - fy0; D = fy1 - ay
        maxL = max(maxL, L); maxR = max(maxR, R); maxUp = max(maxUp, U); maxDown = max(maxDown, D)
        maxH = max(maxH, fy1 - fy0)
        info.append((fx0, fy0, fx1, fy1, ax, ay, tag))
    ext = int(np.ceil(max(maxL, maxR)))
    up = int(np.ceil(maxUp)); down = int(np.ceil(maxDown))
    cw = ext * 2 + pad * 2
    ch = up + down + pad * 2
    ax_c = cw / 2.0
    root_y = pad + up  # 地面基线（anchor y）
    strip = Image.new('RGBA', (cw * len(frames), ch), (0, 0, 0, 0))
    for i, (fx0, fy0, fx1, fy1, ax, ay, tag) in enumerate(info):
        sub = im.crop((fx0, fy0, fx1, fy1)).convert('RGBA')
        a = np.array(sub)
        fm = mask[fy0:fy1, fx0:fx1]
        a[..., 3] = np.where(fm, 255, 0)
        sub2 = Image.fromarray(a)
        dx = int(round(ax_c - (ax - fx0)))
        dy = int(round(root_y - (ay - fy0)))
        strip.alpha_composite(sub2, (i * cw + dx, dy))
    # 原素材默认朝左：逐帧水平翻转（绕单元格中心 = 锚点），不改变帧顺序与锚点
    if mirror:
        out = Image.new('RGBA', strip.size, (0, 0, 0, 0))
        for i in range(len(frames)):
            cell = strip.crop((i * cw, 0, (i + 1) * cw, ch)).transpose(Image.FLIP_LEFT_RIGHT)
            out.paste(cell, (i * cw, 0))
        strip = out
    strip.save(os.path.join(OUT_UNITS, name + '.png'))
    meta = {'w': cw, 'h': ch, 'n': len(frames), 'fps': round(1000.0 / (sum(durs) / len(durs)), 2),
            'durs': [int(d) for d in durs], 'dir': 'units', 'anchor': [ax_c, root_y], 'ch': int(maxH)}
    json.dump(meta, open(os.path.join(OUT_UNITS, name + '.json'), 'w'))
    print('strip', name, f'{cw}x{ch}', 'n', len(frames), 'dur', sum(durs), 'rootY', root_y,
          'anchorTags', ''.join(sorted(set(x[6][0] for x in info))))
    print('   roots', [round(x[4] - x[0], 1) for x in info][:30])

for name, frames, durs, mode in SPEC:
    make_strip(name, frames, durs, mode)

# ---------- 立绘 / 头像 / 奥义图 ----------
out_src_archive = os.path.join(ROOT, 'tools', 'source_gen', 'neji')
os.makedirs(out_src_archive, exist_ok=True)

def cut_art(x0, y0, x1, y1):
    fm = mask[y0:y1, x0:x1]
    ys, xs = np.where(fm)
    bx0, by0, bx1, by1 = x0 + int(xs.min()), y0 + int(ys.min()), x0 + int(xs.max()) + 1, y0 + int(ys.max()) + 1
    sub = np.array(im.crop((bx0, by0, bx1, by1)).convert('RGBA'))
    sub[..., 3] = np.where(mask[by0:by1, bx0:bx1], 255, 0)
    return Image.fromarray(sub)

tachie = cut_art(500, 195, 696, 400)
tachie.save(os.path.join(out_src_archive, 'neji_tachie.png'))
cutin = cut_art(360, 0, 560, 160)
cutin.save(os.path.join(out_src_archive, 'neji_cutin.png'))
print('tachie', tachie.size, 'cutin', cutin.size)

# 立绘 480×480：像素风立绘 NEAREST 整数倍放大 + 深紫/藏青渐变底（与现有像素立绘风格一致）
def pixel_portrait(src_im, outname, size=480, bg1=(20, 16, 40), bg2=(52, 34, 78)):
    im2 = src_im
    k = max(1, min(size // im2.width, size // im2.height))
    fg = im2.resize((im2.width * k, im2.height * k), Image.NEAREST)
    bg = Image.new('RGBA', (size, size), bg1 + (255,))
    d = ImageDraw.Draw(bg)
    for y in range(size):
        t = y / size
        d.line([(0, y), (size, y)], fill=(int(bg1[0] * (1 - t) + bg2[0] * t), int(bg1[1] * (1 - t) + bg2[1] * t), int(bg1[2] * (1 - t) + bg2[2] * t), 255))
    bg.alpha_composite(fg, ((size - fg.width) // 2, size - fg.height))
    bg.save(os.path.join(IMG, 'portraits', outname + '.png'))
    print('portrait', outname, bg.size, 'x', k)

pixel_portrait(tachie, 'neji')

# 头像 160×160：取立绘头部区域（左上脸部），铺深蓝紫底并 NEAREST 2x 放大
head = tachie.crop((10, 0, 140, 130))
bb = head.getchannel('A').getbbox()
if bb: head = head.crop(bb)
side = 160
av_bg = Image.new('RGBA', (side, side), (24, 20, 46, 255))
d = ImageDraw.Draw(av_bg)
for y in range(side):
    t = y / side
    d.line([(0, y), (side, y)], fill=(int(24 * (1 - t) + 48 * t), int(20 * (1 - t) + 32 * t), int(46 * (1 - t) + 70 * t), 255))
k = 2
hg = head.resize((head.width * k, head.height * k), Image.NEAREST)
if hg.width > side or hg.height > side:
    r = min((side - 8) / hg.width, (side - 8) / hg.height)
    hg = hg.resize((int(hg.width * r), int(hg.height * r)), Image.NEAREST)
av_bg.alpha_composite(hg, ((side - hg.width) // 2, side - hg.height))
av_bg.save(os.path.join(IMG, 'avatars', 'neji.png'))
av_bg.resize((148, 148), Image.NEAREST).save(os.path.join(out_src_archive, 'neji_avatar_preview.png'))
print('avatar neji', av_bg.size, 'head', head.size)

# 奥义图 cutin_neji.png：原像素 NEAREST 3x 放大（453×240 -> 显示宽 500 左右）
c3 = cutin.resize((cutin.width * 3, cutin.height * 3), Image.NEAREST)
c3.save(os.path.join(IMG, 'cutins', 'cutin_neji.png'))
print('cutin_neji', c3.size)
