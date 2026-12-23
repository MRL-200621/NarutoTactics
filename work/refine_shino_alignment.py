# -*- coding: utf-8 -*-
"""志乃动作条精修：单脚（蓝色后脚鞋）基准对齐 + 白边帧「向白边内取像素」对齐。

用户 2026-12-21 反馈：
  * 拼接表蓝底段面朝左、绿底段面朝右 —— build_shino_assets.py 已按底色逐帧镜像为统一朝右；
  * skill 1 动作没有对齐，继续以「一只脚底」为基准对齐；
  * skill pose 末帧白色描边素材与前一帧没对齐 —— 白边是发光特效，应取白边内部的身体像素
    （排除近白像素）与前一帧对齐，而不是用白边外框当脚底/包围盒。

做法（在最终动作条 PNG 上逐帧整数平移，meta/anchor/durs 不变，与宁次后脚对齐同理）：
  1. shino_skill1：检测蓝色鞋像素，在底部 16 行取 x 最小的那一簇（后脚），以其 xmin 为基准
     水平平移各帧；垂直基线用非白实体像素底边统一。
  2. shino_cast：white 像素显著偏多的帧（白边帧，帧序 0,1,2,3,2,3 的索引 3/5）用非白实体像素
     底边与相邻非白边帧对齐（整体下移，白边像素一起移动并保留）。

Usage: py -3 work/refine_shino_alignment.py [--preview]
"""
import os, sys, json, shutil
from PIL import Image
import numpy as np

ROOT = 'D:/NarutoTactics'
UNITS = os.path.join(ROOT, 'assets', 'img', 'units')
WORK = os.path.join(ROOT, 'work', 'shino')
PREVIEW = '--preview' in sys.argv


def frames_of(name):
    meta = json.load(open(os.path.join(UNITS, name + '.json'), encoding='utf-8'))
    im = Image.open(os.path.join(UNITS, name + '.png')).convert('RGBA')
    w, h, n = meta['w'], meta['h'], meta['n']
    return meta, im, [np.array(im.crop((i * w, 0, (i + 1) * w, h))) for i in range(n)]


def masks(fr):
    a = fr.astype(int)
    A = a[..., 3] > 0
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    white = A & (R > 205) & (G > 205) & (B > 205)
    solid = A & ~white
    blue = solid & (B > R + 25) & (B > G + 10) & (B > 70)
    return A, white, solid, blue


def single_foot_xmin(fr):
    """底部 16 行内 x 最小的蓝鞋簇起点（一只脚底的水平基准）。"""
    A, white, solid, blue = masks(fr)
    h, w = blue.shape
    bot = blue[max(0, h - 16):h]
    xs = np.where(bot)[1]
    if not len(xs):
        return None
    hist = np.bincount(xs, minlength=w)
    cols = np.where(hist >= 2)[0]
    if not len(cols):
        return None
    # 连续列成簇，取第一簇起点
    start = cols[0]
    for a, b in zip(cols[:-1], cols[1:]):
        if b - a > 3:
            break
        start = start  # 第一簇保持不变
    return int(cols[0])


def solid_bottom(fr):
    A, white, solid, blue = masks(fr)
    ys = np.where(solid)[0]
    return int(ys.max()) if len(ys) else None


def shift(fr, dx, dy):
    out = np.zeros_like(fr)
    h, w = fr.shape[:2]
    sx0, sx1 = max(0, -dx), min(w, w - dx)
    sy0, sy1 = max(0, -dy), min(h, h - dy)
    out[sy0 + dy:sy1 + dy, sx0 + dx:sx1 + dx] = fr[sy0:sy1, sx0:sx1]
    return out


def write_strip(name, frames, meta, before_im):
    w, h, n = meta['w'], meta['h'], meta['n']
    out = Image.new('RGBA', (w * n, h), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        out.paste(Image.fromarray(fr, 'RGBA'), (i * w, 0))
    bak = os.path.join(WORK, name + '_before_align.png')
    if not os.path.exists(bak):
        before_im.save(bak)
    out.save(os.path.join(UNITS, name + '.png'))
    return out


def preview(name, before, after):
    S = 5
    a = before.resize((before.width * S, before.height * S), Image.NEAREST)
    b = after.resize((after.width * S, after.height * S), Image.NEAREST)
    cv = Image.new('RGBA', (max(a.width, b.width), a.height + b.height + 30), (26, 28, 34, 255))
    cv.alpha_composite(a, (0, 0)); cv.alpha_composite(b, (0, a.height + 30))
    p = os.path.join(WORK, name + '_align_compare.png')
    cv.convert('RGB').save(p)
    print('  preview ->', p)


def align_skill1():
    name = 'shino_skill1'
    meta, im, frames = frames_of(name)
    foot = [single_foot_xmin(f) for f in frames]
    bottoms = [solid_bottom(f) for f in frames]
    print(name, 'back-foot xmin =', foot, ' solid bottoms =', bottoms)
    refx, refy = foot[0], max(bottoms)
    shifts = []
    for i, f in enumerate(frames):
        dx = refx - foot[i] if foot[i] is not None else 0
        dy = refy - bottoms[i] if bottoms[i] is not None else 0
        shifts.append((dx, dy))
    print(name, 'shifts =', shifts)
    new = [shift(f, dx, dy) for f, (dx, dy) in zip(frames, shifts)]
    after = write_strip(name, new, meta, im)
    print(name, 'after: foot =', [single_foot_xmin(f) for f in new],
          ' bottoms =', [solid_bottom(f) for f in new])
    if PREVIEW: preview(name, im, after)


def align_cast():
    name = 'shino_cast'
    meta, im, frames = frames_of(name)
    whites = [int(masks(f)[1].sum()) for f in frames]
    bottoms = [solid_bottom(f) for f in frames]
    feet = [single_foot_xmin(f) for f in frames]
    print(name, 'white counts =', whites)
    print(name, 'solid bottoms =', bottoms, ' back-foot xmin =', feet)
    glow = [i for i, w in enumerate(whites) if w > 250]
    print(name, 'glow frames =', glow)
    shifts = [(0, 0)] * len(frames)
    for i in glow:
        # 与前一帧（非白边）比较：取白边内实体像素，水平用后脚、垂直用实体底边
        j = i - 1 if i > 0 else i + 1
        dx = (feet[j] - feet[i]) if feet[i] is not None and feet[j] is not None else 0
        dy = bottoms[j] - bottoms[i]
        shifts[i] = (dx, dy)
    print(name, 'shifts =', shifts)
    new = [shift(f, dx, dy) for f, (dx, dy) in zip(frames, shifts)]
    after = write_strip(name, new, meta, im)
    print(name, 'after: solid bottoms =', [solid_bottom(f) for f in new],
          ' back-foot xmin =', [single_foot_xmin(f) for f in new])
    if PREVIEW: preview(name, im, after)


if __name__ == '__main__':
    os.makedirs(WORK, exist_ok=True)
    align_skill1()
    align_cast()
    print('done')
