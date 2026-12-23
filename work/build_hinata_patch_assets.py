# -*- coding: utf-8 -*-
"""Import the user-supplied Hinata move frame and hand-aligned cast GIFs.

Sources (all face LEFT, the game's unit strips face RIGHT):
  D:/BaiduNetdiskDownload/忍界战旗素材/雏田/移动.png          62x59 RGBA, 1 frame
  D:/BaiduNetdiskDownload/忍界战旗素材/雏田/移动_square/移动_0.png  40x44 normalized cell
  D:/BaiduNetdiskDownload/忍界战旗素材/雏田/雏田结印.gif      41x53, 7 frames
  D:/BaiduNetdiskDownload/忍界战旗素材/宁次/宁次结印.gif      48x53, 7 frames

The user aligned the cast frames BY HAND (foot baseline / body center), so this
script deliberately does NOT run auto_align or any per-frame shifting: every
frame is mirrored horizontally as a whole and copied verbatim into the strip.
Verified: mirroring a GIF frame reproduces the corresponding old in-game strip
frame pixel-for-pixel (16~17 color palette, exact RGB match), only the crop /
alignment differs.

Outputs (png + sidecar json next to it):
  assets/img/units/hinata_move.png   40x44  n=1
  assets/img/units/hinata_cast.png   41x53  n=7
  assets/img/units/neji_cast.png     48x53  n=7
Old strips are backed up under work/{hinata,neji}/ before overwriting.

Run `python tools/gen_assetmeta.py` afterwards to refresh js/assetmeta.js.
"""
import os, sys, json, glob, shutil
from PIL import Image, ImageOps
import numpy as np

ROOT = 'D:/NarutoTactics'
SRC_DIR = 'D:/BaiduNetdiskDownload/忍界战旗素材'
UNITS = os.path.join(ROOT, 'assets', 'img', 'units')
MOVE_PNG = os.path.join(SRC_DIR, '雏田', '移动.png')
MOVE_SQ = os.path.join(SRC_DIR, '雏田', '移动_square', '移动_0.png')
HINATA_GIF = os.path.join(SRC_DIR, '雏田', '雏田结印.gif')
NEJI_GIF = os.path.join(SRC_DIR, '宁次', '宁次结印.gif')

# Frame durations are kept from the old strips so skill演出 timing is unchanged.
# (The GIF's own 170ms/frame is only its preview playback speed.)
CASTS = {
    'hinata_cast': (HINATA_GIF, 41, 53, 7, [90, 90, 90, 100, 100, 100, 140], 9.86, [20.5, 52], 50),
    'neji_cast':   (NEJI_GIF,   48, 53, 7, [70, 70, 80, 80, 90, 90, 110], 11.86, [24.0, 53], 50),
}
MOVE_META = {'w': 40, 'h': 44, 'n': 1, 'dir': 'units', 'anchor': [20.0, 43], 'ch': 42,
             'durs': [100], 'fps': 10.0}


def backup(name):
    src = os.path.join(UNITS, name + '.png')
    if not os.path.exists(src): return
    folder = os.path.join(ROOT, 'work', 'hinata' if name.startswith('hinata') else 'neji')
    os.makedirs(folder, exist_ok=True)
    dst = os.path.join(folder, name + '_before_user_align.png')
    if not os.path.exists(dst): shutil.copy2(src, dst)


def write_strip(name, frames, meta):
    w, h, n = meta['w'], meta['h'], meta['n']
    assert len(frames) == n, (name, len(frames), n)
    strip = Image.new('RGBA', (w * n, h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        assert f.size == (w, h), (name, i, f.size)
        strip.paste(f, (i * w, 0))
    backup(name)
    strip.save(os.path.join(UNITS, name + '.png'))
    json.dump(meta, open(os.path.join(UNITS, name + '.json'), 'w', encoding='utf-8'),
              ensure_ascii=False)
    a = np.array(strip)[..., 3]
    print('  %-14s %dx%d n=%d anchor=%s opaque=%d' % (name, w, h, n, meta['anchor'], (a > 0).sum()))


def gif_frames(path):
    """Return fully composited RGBA frames (Pillow applies GIF disposal)."""
    im = Image.open(path)
    out = []
    for i in range(im.n_frames):
        im.seek(i)
        out.append(im.convert('RGBA'))
    return out


def build_move():
    src = Image.open(MOVE_PNG).convert('RGBA')
    a = np.array(src)[..., 3]
    ys, xs = np.where(a > 0)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max(), ys.max()
    content = ImageOps.mirror(src.crop((x0, y0, x1 + 1, y1 + 1)))
    assert content.size == (37, 41), content.size
    cell = Image.new('RGBA', (40, 44), (0, 0, 0, 0))
    cell.alpha_composite(content, (1, 2))
    # the user's normalized square must be the same art (unmirrored)
    sq = Image.open(MOVE_SQ).convert('RGBA')
    assert np.array_equal(np.array(cell), np.array(ImageOps.mirror(sq))), 'square asset mismatch'
    write_strip('hinata_move', [cell], MOVE_META)


def build_casts():
    for name, (path, w, h, n, durs, fps, anchor, ch) in CASTS.items():
        frames = [ImageOps.mirror(f) for f in gif_frames(path)]
        assert len(frames) == n, (name, 'frame count', len(frames), n)
        assert frames[0].size == (w, h), (name, frames[0].size, (w, h))
        meta = {'w': w, 'h': h, 'n': n, 'dir': 'units', 'anchor': anchor, 'ch': ch,
                'durs': durs, 'fps': fps}
        write_strip(name, frames, meta)


if __name__ == '__main__':
    print('[user-aligned assets]')
    build_move()
    build_casts()
    print('done — remember to run tools/gen_assetmeta.py')
