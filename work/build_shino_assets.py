# -*- coding: utf-8 -*-
"""Import Shino Aburame (油女志乃) action strips + cutin from 志乃.png.

Sheet: 912x1609, STITCHED rows on TWO different backgrounds with OPPOSITE facing:
  blue (0,89,130):  art / Stance / Skill 1 / Skill pose / Injured-Weak-Fainted
                    -> these sprites face LEFT (user confirmed 2026-12-21)
  green (0,128,0):  Attack / run / bug appear / bug sustain / human Appear
                    -> these sprites face RIGHT
Every blue-background frame is mirrored horizontally while rebuilding the magenta
sheet, so ALL strips end up facing right uniformly (auto_align is called with
facing='right', i.e. no further mirroring).
Rows:
  art (cutin) y58..137 | Stance(idle) 3 | Attack 8 | Skill 1(raise hand, bugs burst) 4
  | Skill pose(cast) 4 (frame 4 has white glow outline; frames 3-4 replayed twice for the
    flicker: strip = 0,1,2,3,2,3) | Injured 3 / Weak 3 / Fainted 3 | run 6
  | bug appear 9+6=15 (two bands) | bug sustain 4
  | human Appear 9+9=18 (two bands, bugs gathering into a human clone)
Each frame is rebuilt on a magenta backdrop so auto_align's single-bg keying removes
both original background colours cleanly.
"""
import sys, os, json, shutil
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

from PIL import Image
import numpy as np
from sheet_slice import render_previews
from auto_align import auto_align

ROOT = 'D:/NarutoTactics'
SRC = r'D:/BaiduNetdiskDownload/忍界战旗素材/志乃/志乃.png'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG_BLUE = (0, 89, 130)
BG_GREEN = (0, 128, 0)
CHROMA = (255, 0, 255)
THRESH = 30
FULL = Image.open(SRC).convert('RGB')
A = np.array(FULL).astype(np.int32)
D_BLUE = np.abs(A - np.array(BG_BLUE)).sum(axis=2)
D_GREEN = np.abs(A - np.array(BG_GREEN)).sum(axis=2)
NON = (D_BLUE > 24) & (D_GREEN > 24)

# band y-range and column runs (runs already merged across 1-3px particle gaps)
BANDS = {
    'idle':  ((195, 258), [(14, 38), (54, 78), (94, 118)]),
    'attack': ((305, 368), [(5, 36), (60, 102), (124, 174), (202, 275), (300, 360), (385, 437), (459, 504), (521, 555)]),
    'skill1': ((422, 485), [(14, 51), (67, 124), (140, 195), (211, 272)]),
    'cast':  ((514, 580), [(14, 61), (77, 100), (116, 143), (157, 186)]),
    'iwf':   ((619, 684), [(19, 60), (76, 124), (141, 182), (239, 275), (291, 331), (346, 380), (451, 497), (512, 552), (567, 609)]),
    'run':   ((748, 803), [(10, 56), (77, 114), (133, 181), (211, 253), (280, 323), (342, 390)]),
    'bugA':  ((844, 914), [(13, 43), (58, 97), (112, 155), (180, 231), (255, 313), (341, 401), (435, 497), (537, 602), (641, 714)]),
    'bugB':  ((938, 1058), [(9, 85), (121, 197), (229, 338), (361, 481), (512, 624), (638, 771)]),
    'sus':   ((1168, 1288), [(6, 138), (178, 313), (356, 490), (541, 673)]),
    'humA':  ((1360, 1460), [(9, 39), (54, 93), (108, 151), (176, 227), (251, 309), (337, 397), (431, 493), (533, 598), (637, 710)]),
    'humB':  ((1465, 1580), [(9, 78), (101, 171), (184, 255), (268, 347), (372, 430), (451, 505), (524, 577), (592, 639), (657, 685)]),
}
# bands whose original background is BLUE (facing left -> mirror to right)
BLUE_BANDS = set(['idle', 'skill1', 'cast', 'iwf'])


def tight_bbox(band, run):
    """Tight bbox (x0,y0,x1,y1) EXCLUSIVE of non-background pixels inside run range."""
    (yb0, yb1) = BANDS[band][0]
    x0, x1 = run
    ys, xs = np.where(NON[yb0:yb1 + 1, x0:x1 + 1])
    return (x0 + int(xs.min()), yb0 + int(ys.min()), x0 + int(xs.max()) + 1, yb0 + int(ys.max()) + 1)


FR = {b: [tight_bbox(b, r) for r in BANDS[b][1]] for b in BANDS}
for b, frs in FR.items():
    print('%-7s %d frames' % (b, len(frs)), frs)

# name: (frame bbox list, durations ms)
RAW = {
    'idle': (FR['idle'], [240, 220, 260]),
    'move': (FR['run'], [80, 80, 80, 80, 80, 95]),
    'attack': (FR['attack'], [70, 60, 70, 130, 80, 70, 80, 110]),
    # Skill pose: hands form a seal; last two frames looped twice for white-glow flicker → 0,1,2,3,2,3
    'cast': ([FR['cast'][0], FR['cast'][1], FR['cast'][2], FR['cast'][3], FR['cast'][2], FR['cast'][3]],
             [160, 170, 140, 100, 140, 100]),
    'hurt': (FR['iwf'][0:3], [110, 110, 220]),
    'low': (FR['iwf'][3:6], [260, 220, 280]),
    'faint': (FR['iwf'][6:9], [150, 170, 320]),
    'skill1': (FR['skill1'], [90, 95, 100, 130]),
    'bugappear': (FR['bugA'] + FR['bugB'], [60, 60, 65, 65, 70, 75, 80, 85, 90, 85, 90, 100, 110, 120, 140]),
    'bugsustain': (FR['sus'], [150, 140, 150, 140]),
    # human Appear: bugs gathering into the clone body (9 + 9 frames)
    'humanappear': (FR['humA'] + FR['humB'],
                    [50, 50, 55, 55, 60, 60, 65, 65, 70, 65, 70, 70, 75, 80, 85, 90, 100, 110]),
}
EXPECT = {'idle': 3, 'move': 6, 'attack': 8, 'cast': 6, 'hurt': 3, 'low': 3, 'faint': 3,
          'skill1': 4, 'bugappear': 15, 'bugsustain': 4, 'humanappear': 18}
for nm, (frames, durs) in RAW.items():
    assert len(frames) == len(durs), (nm, 'durs', len(frames), len(durs))
    assert len(frames) == EXPECT[nm], (nm, len(frames), EXPECT[nm])


def cleaned_crop(box, band):
    """Crop a frame, replace BOTH sheet backgrounds with magenta, and mirror blue-band frames.

    Blue-background rows face LEFT in the source sheet; green rows face RIGHT. Mirroring
    here (before auto_align, which is called with facing='right') yields uniform right-facing
    strips without touching the green rows.
    """
    x0, y0, x1, y1 = box
    arr = np.array(FULL.crop(box).convert('RGB')).astype(np.int32)
    db = np.abs(arr - np.array(BG_BLUE)).sum(axis=2)
    dg = np.abs(arr - np.array(BG_GREEN)).sum(axis=2)
    bg = (db <= 24) | (dg <= 24)
    arr[bg] = CHROMA
    if band in BLUE_BANDS:
        arr = arr[:, ::-1, :].copy()
    return Image.fromarray(arr.astype(np.uint8), 'RGB')


def run_sheet():
    gap_x, gap_y, pad = 10, 16, 12
    rows, W = [], pad
    layout = {}
    for nm, (frames, durs) in RAW.items():
        x = pad; y = pad + sum(rh + gap_y for rh in rows)
        boxes = []
        for (x0, y0, x1, y1) in frames:
            boxes.append((x, y, x + (x1 - x0), y + (y1 - y0), (x0, y0, x1, y1)))
            x += (x1 - x0) + gap_x
        rh = max(b[3] - b[1] for b in boxes)
        W = max(W, x - gap_x + pad)
        rows.append(rh)
        layout[nm] = (boxes, rh, y)
    H = pad + sum(r + gap_y for r in rows) + pad
    raw = Image.new('RGB', (W, H), CHROMA)
    work = os.path.join(ROOT, 'work', 'shino')
    os.makedirs(work, exist_ok=True)
    blocks = []
    for nm, (frames, durs) in RAW.items():
        boxes, rh, y = layout[nm]
        mframes = []
        # source band for each frame of this strip (cast replays frames 2/3; others map 1:1)
        def src_band(idx):
            if nm == 'cast': return 'cast'
            if nm == 'hurt': return 'iwf'
            if nm == 'low': return 'iwf'
            if nm == 'faint': return 'iwf'
            if nm == 'move': return 'run'
            if nm == 'attack': return 'attack'
            if nm == 'skill1': return 'skill1'
            if nm == 'idle': return 'idle'
            if nm == 'bugappear': return 'bugA' if idx < len(FR['bugA']) else 'bugB'
            if nm == 'bugsustain': return 'sus'
            if nm == 'humanappear': return 'humA' if idx < len(FR['humA']) else 'humB'
            return 'idle'
        for i, (bx0, by0, bx1, by1, srcbox) in enumerate(boxes):
            raw.paste(cleaned_crop(srcbox, src_band(i)), (bx0, by0))
            mframes.append([bx0, by0, bx1, by1])
        blocks.append({'name': nm, 'label': None,
                       'bands': [[min(f[1] for f in mframes), max(f[3] for f in mframes)]],
                       'frames': mframes,
                       'stats': {'n': len(mframes), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
                       'durs': durs})
    raw_path = os.path.join(work, 'shino_raw.png')
    raw.save(raw_path)
    manifest = {'src': raw_path, 'size': [W, H], 'bg': list(CHROMA), 'thresh': THRESH,
                'params': {'custom': 'shino'}, 'labels': [], 'art': [], 'blocks': blocks,
                'counts': [b['stats']['n'] for b in blocks], 'warnings': []}
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, raw, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in RAW.items())
    rep = auto_align(raw_path, manifest, align_dir, prefix='shino_', pad=1, facing='right',
                     durations=dur_spec, anchor_modes={'move': 'ground', 'bugappear': 'centroid',
                                                       'bugsustain': 'centroid', 'humanappear': 'centroid'})
    f = rep['facing']
    print('[shino] facing verdict=%s conf=%s -> mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-18s %-8s %3dx%-3d n=%2d anchor=%s ch=%s' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], m['anchor'], m.get('ch')))
    for n in rep.get('notes', []): print('  note:', n)
    du = os.path.join(OUT_IMG, 'units'); os.makedirs(du, exist_ok=True)
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), os.path.join(du, b['fullName'] + ext))
    json.dump(rep, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return align_dir


def save_cutin(name, box, scale=3):
    arr = np.array(FULL.crop(box).convert('RGB')).astype(np.int32)
    db = np.abs(arr - np.array(BG_BLUE)).sum(axis=2)
    dg = np.abs(arr - np.array(BG_GREEN)).sum(axis=2)
    rgba = np.dstack([arr.astype(np.uint8), np.where((db <= 30) | (dg <= 30), 0, 255).astype(np.uint8)])
    im = Image.fromarray(rgba, 'RGBA')
    ys, xs = np.where(rgba[..., 3] > 0)
    im = im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    d = os.path.join(OUT_IMG, 'cutins'); os.makedirs(d, exist_ok=True)
    out = Image.new('RGBA', (im.width * scale, im.height * scale), (0, 0, 0, 0))
    big = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    out.paste(big, (0, 0))
    out.save(os.path.join(d, name + '.png'))
    print('  cutin', name, im.size, '->', out.size)


if __name__ == '__main__':
    run_sheet()
    save_cutin('cutin_shino', (170, 48, 432, 146), 3)
    print('done')
