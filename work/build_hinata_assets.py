# -*- coding: utf-8 -*-
"""Import Hinata (日向雏田) action strips from IMG_1825.png.

Sheet: 447x385, background (71,103,135). Sprites face LEFT on the sheet, so
auto_align's facing='auto' mirrors them to face right for the game.
Rows: Standard Pose(3) / Attack(4) / Preform Jutsu(7) / Hurt(3)
      / Low Health(3) / Faint(3). The thin white lines at y=158..160 are
      decoration (outside every crop), not part of the sprites.
No scaling: frame crops are used as-is; in-game size is UNIT_DEFS.scale.

IMPORTANT (blue-outfit bug): the sheet's blue-gray background is very close to
Hinata's outfit blue (64,80,120), 1340 px of which would be deleted by
auto_align's per-channel keying at thresh=40. We therefore flood-fill only the
background pixels CONNECTED TO THE FRAME BORDER, then rebuild the composite
sheet on a magenta (255,0,255) backdrop with a tiny thresh so auto_align's
keying cannot eat any character blue.

Portrait & avatar are NOT generated here: they already exist in the story-NPC
library (assets/img/portraits/hinata.png, assets/img/avatars/hinata.png) and
are reused as-is per the user's request.

2026-12-20 UPDATE: the user later supplied the real Move frame (移动.png) and a
hand-aligned 7-frame Preform Jutsu GIF (雏田结印.gif), plus a hand-aligned GIF
for Neji (宁次结印.gif). Those are imported by work/build_hinata_patch_assets.py,
which is now the canonical source for hinata_move / hinata_cast / neji_cast.
Rerunning THIS script must not clobber them, so the copy step below skips the
'move' and 'cast' blocks. The RAW entries stay in place to keep the rebuilt
composite sheet (and its slice previews) identical to the original import.
"""
import sys, os, json, shutil
from collections import deque
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

from PIL import Image
import numpy as np
from sheet_slice import render_previews
from auto_align import auto_align

ROOT = 'D:/NarutoTactics'
SRC = os.path.join(ROOT, 'work', 'hinata', 'src.png')
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [71, 103, 135]
KEY_THRESH = 14         # flood-fill tolerance for the sheet's exact blue-gray background
CHROMA = [255, 0, 255]  # rebuilt composite backdrop (magenta, absent from the sprites)
THRESH = 8              # auto_align keying tolerance against the magenta backdrop
FULL = Image.open(SRC).convert('RGB')


def keyed_frame(box):
    """Remove only background-colored pixels connected to the frame border.

    Hinata's outfit blue (64,80,120) is close to the sheet background
    (71,103,135); a global color-distance key would punch holes in her
    clothes. Flood fill keeps every interior pixel regardless of color.
    """
    a = np.array(FULL.crop(box).convert('RGB')).astype(int)
    bglike = np.abs(a - np.array(BG)).max(axis=2) <= KEY_THRESH
    h, w = bglike.shape
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bglike[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bglike[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bglike[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    rgba = np.dstack([a.astype(np.uint8), np.where(seen, 0, 255).astype(np.uint8)])
    return Image.fromarray(rgba, 'RGBA')

# (x0,y0,x1,y1) per-frame crops; durations in ms.
RAW = {
    # Standard Pose: 3-frame ready stance (柔拳起手)
    'idle': ([(102, 50, 134, 100), (141, 50, 174, 100), (182, 50, 215, 100)],
             [200, 190, 210]),
    # Low Health frames double as a crouched move loop; separate strip so the
    # low-HP idle can be slower.
    'move': ([(106, 286, 136, 334), (144, 286, 174, 334), (184, 286, 215, 334)],
             [90, 90, 100]),
    'hurt': ([(105, 232, 132, 280), (137, 232, 169, 280), (174, 232, 214, 280)],
             [120, 160, 220]),
    # Attack: wind-up, palm thrust with orange after-image, follow-through slide
    'attack': ([(103, 108, 130, 156), (136, 108, 166, 156), (171, 108, 218, 156), (223, 108, 268, 156)],
               [110, 110, 140, 180]),
    # Preform Jutsu: 7-frame hand-seal sequence (used by 掌仙术 and 白眼·开)
    'cast': ([(107, 165, 142, 220), (148, 165, 182, 220), (192, 165, 214, 220),
              (222, 165, 246, 220), (258, 165, 280, 220), (288, 165, 312, 220),
              (319, 165, 341, 220)],
             [90, 90, 90, 100, 100, 100, 140]),
    'low': ([(106, 286, 136, 334), (144, 286, 174, 334), (184, 286, 215, 334)],
            [220, 210, 230]),
    'faint': ([(100, 344, 141, 380), (148, 344, 185, 380), (195, 344, 233, 380)],
              [140, 160, 220]),
}
EXPECT = {'idle': 3, 'move': 3, 'hurt': 3, 'attack': 4, 'cast': 7, 'low': 3, 'faint': 3}
for nm, (frames, durs) in RAW.items():
    assert len(frames) == len(durs), (nm, 'durs', len(frames), len(durs))
    assert len(frames) == EXPECT[nm], (nm, len(frames), EXPECT[nm])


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
    raw = Image.new('RGB', (W, H), tuple(CHROMA))
    work = os.path.join(ROOT, 'work', 'hinata'); os.makedirs(work, exist_ok=True)
    blocks = []
    for nm, (frames, durs) in RAW.items():
        boxes, rh, y = layout[nm]
        mframes = []
        for (bx0, by0, bx1, by1, srcbox) in boxes:
            frame = keyed_frame(srcbox)
            raw.paste(frame.convert('RGB'), (bx0, by0), frame.getchannel('A'))
            mframes.append([bx0, by0, bx1, by1])
        blocks.append({'name': nm, 'label': None,
                       'bands': [[min(f[1] for f in mframes), max(f[3] for f in mframes)]],
                       'frames': mframes,
                       'stats': {'n': len(mframes), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
                       'durs': durs})
    raw_path = os.path.join(work, 'hinata_raw.png')
    raw.save(raw_path)
    manifest = {'src': raw_path, 'size': [W, H], 'bg': CHROMA, 'thresh': THRESH,
                'params': {'custom': 'hinata'}, 'labels': [], 'art': [], 'blocks': blocks,
                'counts': [b['stats']['n'] for b in blocks], 'warnings': []}
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, raw, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in RAW.items())
    rep = auto_align(raw_path, manifest, align_dir, prefix='hinata_', pad=1, facing='auto',
                     durations=dur_spec, anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[hinata] facing verdict=%s conf=%s -> mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-18s %-8s %3dx%-3d n=%2d anchor=%s ch=%s' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], m['anchor'], m.get('ch')))
    for n in rep.get('notes', []): print('  note:', n)
    du = os.path.join(OUT_IMG, 'units'); os.makedirs(du, exist_ok=True)
    for b in rep['blocks']:
        # move/cast now come from the user's hand-aligned assets (build_hinata_patch_assets.py)
        if b['fullName'] in ('hinata_move', 'hinata_cast'):
            print('  skip %-18s (owned by build_hinata_patch_assets.py)' % b['fullName'])
            continue
        for ext in ('.png', '.json'):
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), os.path.join(du, b['fullName'] + ext))
    json.dump(rep, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return align_dir


if __name__ == '__main__':
    run_sheet()
    print('done')
