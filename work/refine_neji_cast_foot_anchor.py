# -*- coding: utf-8 -*-
"""[SUPERSEDED 2026-12-20] Re-align neji_cast with the LEFT (back) foot.

The user later supplied a hand-aligned 宁次结印.gif; work/build_hinata_patch_assets.py
is now the canonical source for neji_cast (48x53, 7 frames). Do NOT rerun this
script on the imported strip: it assumes the old 48x54 geometry and would shift
frames 0/1 a second time.

Original description follows.
---
Re-align the Neji hand-seal/cast strip (neji_cast) with the LEFT (back) foot.

Blue-sandal detection shows:
  frame 0 (lean-back start): left-foot xmin = 8  -> 3px right of reference
  frame 1 (transition)      : left-foot xmin = 6  -> 1px right of reference
  frames 2..6               : left-foot xmin = 5  (reference)

Frames 3/5 carry a 1px white glow outline on their left edge on purpose; those
frames are left untouched. All frames already share the same foot-bottom
baseline (y=51), so only a horizontal shift is needed. Shifting frames 0/1 so
the back sandal lands on the reference column also lines up the body centers
(frame0 26->23, frame1 24->23, ref 23), removing the visible left/right jitter.

Geometry (w=48, h=54, n=7, anchor=[24,52], ch=50, durs/fps) is unchanged, so the
sidecar JSON needs no edit.

Usage:
  python refine_neji_cast_foot_anchor.py            # preview only
  python refine_neji_cast_foot_anchor.py --apply    # write aligned png in place
"""
import os, sys
from PIL import Image
import numpy as np

ROOT = 'D:/NarutoTactics'
SRC = os.path.join(ROOT, 'assets', 'img', 'units', 'neji_cast.png')
TMP = 'C:/Users/98036/WorkBuddy/2026-12-19-00-10-22/_tmp/shika'
N = 7


def left_foot_xmin(fr):
    a = np.array(fr).astype(int)
    R, G, B, A = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    blue = (B > 110) & (R < 70) & (G < 100) & (A > 0)
    ys, xs = np.where(blue)
    mid = (xs.min() + xs.max()) / 2
    return int(xs[xs <= mid].min())


def shift_h(fr, dx):
    a = np.array(fr)
    h, cw = a.shape[:2]
    out = np.zeros_like(a)
    sx0, sx1 = max(0, -dx), min(cw, cw - dx)
    dx0, dx1 = sx0 + dx, sx1 + dx
    out[:, dx0:dx1] = a[:, sx0:sx1]
    return Image.fromarray(out, 'RGBA')


def main():
    apply = '--apply' in sys.argv
    im = Image.open(SRC).convert('RGBA')
    w, h = im.size
    cw = w // N
    frames = [im.crop((i * cw, 0, (i + 1) * cw, h)) for i in range(N)]

    xs = [left_foot_xmin(f) for f in frames]
    print('left-foot xmin per frame:', xs)
    ref = xs[2]
    shifts = [(ref - x) if i in (0, 1) else 0 for i, x in enumerate(xs)]
    print('horizontal shifts:', shifts)

    new = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for i, (fr, dx) in enumerate(zip(frames, shifts)):
        new.paste(shift_h(fr, dx), (i * cw, 0))

    if apply:
        bak = os.path.join(ROOT, 'work', 'neji', 'neji_cast_before_foot_align.png')
        os.makedirs(os.path.dirname(bak), exist_ok=True)
        im.save(bak)
        new.save(SRC)
        print('applied; backup ->', bak)

    S = 8
    prev = Image.new('RGBA', (w * N * S, h * S * 2), (30, 26, 46, 255))
    prev.alpha_composite(im.resize((w * N * S, h * S), Image.NEAREST), (0, 0))
    prev.alpha_composite(new.resize((w * N * S, h * S), Image.NEAREST), (0, h * S))
    os.makedirs(TMP, exist_ok=True)
    p = os.path.join(TMP, 'neji_cast_align_compare.png')
    prev.convert('RGB').save(p)
    print('preview ->', p)


if __name__ == '__main__':
    main()
