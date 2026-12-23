# -*- coding: utf-8 -*-
"""Extract the sheet's built-in wind / bell effects as game FX strips (green keyed, centered)."""
import os, json
from PIL import Image
import numpy as np

ROOT = 'D:/NarutoTactics'
FXDIR = os.path.join(ROOT, 'assets', 'img', 'fx')
os.makedirs(FXDIR, exist_ok=True)
BG = np.array([0, 128, 0])


def key_crop(arr, box):
    x0, y0, x1, y1 = box
    sub = arr[y0:y1, x0:x1]
    m = np.abs(sub - BG).max(axis=2) > 22
    out = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    out[..., :3] = np.where(m[..., None], sub, 0)
    out[..., 3] = np.where(m, 255, 0)
    return Image.fromarray(out, 'RGBA')


def make_fx(src, name, boxes, durs, canvas_w, canvas_h, anchor='center', source=''):
    arr = np.array(Image.open(src).convert('RGB')).astype(int)
    frames = []
    for b in boxes:
        fr = key_crop(arr, b)
        # tight crop with alpha>0 to avoid extra pad
        bb = fr.getchannel('A').getbbox()
        if bb:
            fr = fr.crop(bb)
        frames.append(fr)
    W = max(canvas_w, max(f.width for f in frames))
    H = max(canvas_h, max(f.height for f in frames))
    strip = Image.new('RGBA', (W * len(frames), H), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        dx = (W - fr.width) // 2
        dy = (H - fr.height) if anchor == 'bottom' else (H - fr.height) // 2
        strip.paste(fr, (i * W + dx, dy))
    strip.save(os.path.join(FXDIR, name + '.png'))
    meta = {
        'w': W, 'h': H, 'n': len(frames),
        'fps': round(1000.0 / (sum(durs) / len(durs)), 2),
        'durs': durs, 'dir': 'fx', 'durTotal': int(sum(durs)), 'source': source,
    }
    with open(os.path.join(FXDIR, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f)
    print(name, meta, 'frames', [(f.width, f.height) for f in frames])


# Zaku: fuoton vortex row -> wind blast
make_fx('C:/Users/98036/Downloads/萨克.png', 'fx_zaku_wind',
        [(29, 698, 34, 703), (56, 687, 71, 709), (82, 681, 114, 720), (133, 673, 187, 724),
         (195, 674, 247, 723), (266, 673, 320, 725), (336, 687, 385, 714), (403, 697, 434, 708),
         (467, 692, 490, 714), (497, 692, 520, 714), (533, 691, 557, 715), (569, 693, 591, 713),
         (634, 694, 652, 712)],
        [45, 55, 55, 65, 75, 85, 75, 55, 55, 55, 55, 60, 80],
        54, 52, 'center', 'user-sheet:zaku/fuoton-vortex')

# Zaku: fuoton2 ground burst row -> ground quake spikes
make_fx('C:/Users/98036/Downloads/萨克.png', 'fx_zaku_quake',
        [(21, 935, 50, 949), (61, 915, 89, 949), (93, 900, 125, 949),
         (133, 885, 165, 949), (173, 885, 199, 949), (235, 885, 258, 948)],
        [55, 50, 50, 60, 90, 150],
        32, 64, 'bottom', 'user-sheet:zaku/fuoton2-ground')

# Kin: bell effects rings (grow row + fade row)
make_fx('C:/Users/98036/Downloads/金.png', 'fx_kin_bell',
        [(24, 1533, 46, 1555), (71, 1528, 103, 1560), (118, 1522, 162, 1566), (173, 1516, 229, 1572),
         (239, 1508, 309, 1578), (320, 1504, 398, 1582), (405, 1502, 485, 1582), (494, 1502, 572, 1580),
         (12, 1618, 92, 1698), (100, 1618, 180, 1698), (204, 1618, 284, 1698),
         (304, 1618, 384, 1698), (405, 1618, 485, 1698)],
        [55, 55, 55, 60, 60, 70, 80, 90, 100, 110, 120, 140, 170],
        84, 84, 'center', 'user-sheet:kin/bell-effects')
