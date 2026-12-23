# -*- coding: utf-8 -*-
"""Import Kiba & Akamaru (牙&赤丸) action strips, cutin, portrait & avatar from 牙.png.

Sheet: 1316x1108, background (29,82,104). All sprites face right already.
Rows: Stance(6) / Run(6) / Damage(2) / y-Combo(13) / Skill1(5, last 2 = replay loop)
      / Skill1-end(5) / Skill2(5) / Skill3(5) / dog-appear(11).
No scaling: frame crops are used as-is; in-game size is controlled by UNIT_DEFS.scale.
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
SRC = r'D:/BaiduNetdiskDownload/忍界战旗素材/牙&赤丸/牙.png'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [29, 82, 104]
THRESH = 30
FULL = Image.open(SRC).convert('RGB')

# (x0,y0,x1,y1) exact per-frame crops; durations in ms
RAW = {
    'idle': ([(14, 50, 52, 102), (62, 51, 98, 102), (115, 53, 153, 102),
              (168, 55, 206, 102), (220, 53, 258, 102), (272, 51, 308, 102)],
             [200, 180, 190, 180, 200, 230]),
    'move': ([(18, 157, 70, 203), (81, 158, 133, 203), (152, 159, 202, 203),
              (217, 161, 262, 203), (277, 160, 333, 203), (349, 156, 389, 203)],
             [80, 80, 80, 80, 80, 95]),
    'hurt': ([(25, 273, 58, 326), (73, 281, 115, 326)], [140, 260]),
    # y-Combo: 13 frames. First 3 = approach/hold, 4-11 = claw combo, 12-13 = finishing kick.
    'combo': ([(20, 365, 57, 416), (67, 369, 122, 416), (133, 370, 188, 416),
               (199, 366, 236, 417), (249, 367, 291, 416), (302, 371, 355, 417),
               (369, 369, 421, 416), (428, 369, 470, 416), (484, 367, 521, 416),
               (538, 366, 581, 417), (591, 368, 646, 417), (655, 369, 707, 417),
               (714, 371, 764, 417)],
              [90, 70, 70, 70, 70, 70, 70, 70, 70, 70, 70, 110, 160]),
    # Skill1 通牙: wind-up, spin-up, then 2 full-spin frames (last two looped during dash)
    'skill1': ([(10, 505, 58, 555), (67, 505, 122, 555), (153, 505, 213, 555),
                (249, 505, 308, 555), (329, 505, 386, 555)],
               [90, 90, 80, 70, 70]),
    # Skill1 end: landing/recover after the dash
    'skill1end': ([(11, 661, 66, 712), (78, 661, 119, 703), (130, 681, 169, 718),
                   (179, 679, 221, 717), (239, 676, 280, 717)],
                  [70, 80, 80, 80, 120]),
    'skill2': ([(10, 787, 51, 828), (68, 795, 110, 828), (123, 797, 166, 828),
                (189, 795, 231, 828), (244, 797, 287, 828)],
               [90, 90, 90, 90, 130]),
    'skill3': ([(8, 877, 45, 928), (62, 877, 105, 928), (115, 877, 170, 928),
                (179, 877, 231, 928), (238, 877, 288, 928)],
               [80, 80, 80, 80, 130]),
    # dog-appear: smoke burst -> dog leaps/spins -> lands -> transforms into Kiba
    'dogappear': ([(20, 1042, 54, 1073), (61, 1011, 103, 1073), (111, 995, 153, 1072),
                   (163, 993, 210, 1072), (225, 1001, 247, 1023), (258, 1024, 280, 1046),
                   (292, 1050, 316, 1072), (323, 1042, 357, 1073), (362, 1030, 404, 1072),
                   (415, 1030, 462, 1072), (482, 1035, 518, 1072)],
                  [70, 70, 70, 70, 60, 60, 60, 70, 80, 90, 120]),
}
EXPECT = {'idle': 6, 'move': 6, 'hurt': 2, 'combo': 13, 'skill1': 5,
          'skill1end': 5, 'skill2': 5, 'skill3': 5, 'dogappear': 11}
for nm, (frames, durs) in RAW.items():
    assert len(frames) == len(durs), (nm, 'durs', len(frames), len(durs))
    assert len(frames) == EXPECT[nm], (nm, len(frames), EXPECT[nm])


def keyed_rgba(box, thresh=THRESH):
    im = FULL.crop(box).convert('RGBA')
    a = np.array(im).astype(np.int32)
    dist = np.abs(a[..., :3] - np.array(BG)).sum(axis=2)
    a[..., 3] = np.where(dist <= thresh, 0, 255)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def trim_alpha(im):
    a = np.array(im)
    ys, xs = np.where(a[..., 3] > 0)
    return im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def save_cutin(name, box, scale=3):
    im = trim_alpha(keyed_rgba(box))
    out = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    d = os.path.join(OUT_IMG, 'cutins'); os.makedirs(d, exist_ok=True)
    out.save(os.path.join(d, name + '.png'))
    print('  cutin', name, im.size, '->', out.size)


def save_art():
    """Portrait/avatar from the official story-NPC illustration 犬冢牙&赤丸.png,
    using the exact same spec as build_npc_assets.py (480x480 portrait normalized,
    160x160 avatar head-cropped). The supplied 牙.png is the cutin/ultimate art and
    is used only for the cutin (see save_cutin)."""
    import build_npc_assets as B
    key = 'kiba'
    fn = '犬冢牙&赤丸.png'
    cut = B.tight(B.load_cutout(fn))
    w, h = cut.size
    k = min(380.0 / w, 420.0 / h)
    nw, nh = int(round(w * k)), int(round(h * k))
    bg, fg, (x, y) = B.normalize_portrait(cut)
    dp = os.path.join(OUT_IMG, 'portraits'); os.makedirs(dp, exist_ok=True)
    bg.save(os.path.join(dp, key + '.png'))
    B.save_avatar_from_cut(key, cut, (x, y, nw, nh), 380, 420, 462, 480, None)
    print('  portrait/avatar kiba from story-NPC art, fg', fg.size, 'at', (x, y))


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
    raw = Image.new('RGB', (W, H), tuple(BG))
    work = os.path.join(ROOT, 'work', 'kiba'); os.makedirs(work, exist_ok=True)
    blocks = []
    for nm, (frames, durs) in RAW.items():
        boxes, rh, y = layout[nm]
        mframes = []
        for (bx0, by0, bx1, by1, srcbox) in boxes:
            raw.paste(FULL.crop(srcbox), (bx0, by0))
            mframes.append([bx0, by0, bx1, by1])
        blocks.append({'name': nm, 'label': None,
                       'bands': [[min(f[1] for f in mframes), max(f[3] for f in mframes)]],
                       'frames': mframes,
                       'stats': {'n': len(mframes), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
                       'durs': durs})
    raw_path = os.path.join(work, 'kiba_raw.png')
    raw.save(raw_path)
    manifest = {'src': raw_path, 'size': [W, H], 'bg': BG, 'thresh': THRESH,
                'params': {'custom': 'kiba'}, 'labels': [], 'art': [], 'blocks': blocks,
                'counts': [b['stats']['n'] for b in blocks], 'warnings': []}
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, raw, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in RAW.items())
    rep = auto_align(raw_path, manifest, align_dir, prefix='kiba_', pad=1, facing='right',
                     durations=dur_spec, anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[kiba] facing verdict=%s conf=%s -> mirrored=%s' % (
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


if __name__ == '__main__':
    run_sheet()
    save_art()
    save_cutin('cutin_kiba', (770, 45, 1035, 135), 3)
    print('done')
