# -*- coding: utf-8 -*-
"""Re-align dosu_idle / kin_idle using ONE planted foot as the anchor.

- kin  : front/right blue sandal (template box in frame 0 crop: 14,42,24,53)
- dosu : back/left boot sole    (template box in frame 0 crop: 3,37,14,43)
Each frame is matched to the frame-0 foot patch (integer dx/dy) and shifted so the
chosen foot occupies the exact same pixel columns/rows in every frame. The strip's
in-game anchor X is set to the average body center so the character still sits
centered on its tile; Y baseline = bottom of the foot/content.
Other strips are untouched."""
import os, json, math
from PIL import Image, ImageDraw
import numpy as np

ROOT = 'D:/NarutoTactics'
BG = np.array([0, 128, 0])

CHARS = {
    'dosu': {
        'src': 'C:/Users/98036/Downloads/多斯.png',
        'boxes': [(28, 200, 68, 243), (74, 200, 113, 243), (123, 200, 163, 243), (170, 200, 210, 244)],
        'foot_box': (3, 37, 14, 43),
        'foot_label': 'left/back boot sole',
    },
    'kin': {
        'src': 'C:/Users/98036/Downloads/金.png',
        'boxes': [(13, 313, 37, 366), (52, 313, 79, 366), (92, 313, 123, 366),
                  (132, 313, 167, 366), (180, 313, 211, 366), (222, 313, 249, 366)],
        'foot_box': (14, 42, 24, 53),
        'foot_label': 'right/front blue sandal',
    },
}


def key_crop(arr, box):
    x0, y0, x1, y1 = box
    sub = arr[y0:y1, x0:x1]
    m = np.abs(sub - BG).max(axis=2) > 22
    out = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    out[..., :3] = np.where(m[..., None], sub, 0)
    out[..., 3] = np.where(m, 255, 0)
    return Image.fromarray(out, 'RGBA')


def match_template(crops, tbox):
    """Match frame-0 foot patch in every frame; returns [(dx,dy,score)] and template pixels."""
    tx0, ty0, tx1, ty1 = tbox
    tw, th = tx1 - tx0, ty1 - ty0
    t = crops[0][ty0:ty1, tx0:tx1].astype(int)
    tmask = t[..., 3] > 0
    tpix = t[..., :3]
    out = []
    for i, fr in enumerate(crops):
        H, W = fr.shape[:2]
        best = None
        for dy in range(-3, 4):
            for dx in range(-18, 19):
                x0 = tx0 + dx; y0 = ty0 + dy
                if x0 < 0 or y0 < 0 or x0 + tw > W or y0 + th > H:
                    continue
                sub = fr[y0:y0 + th, x0:x0 + tw].astype(int)
                am = sub[..., 3] > 0
                overlap = (am[tmask]).mean()
                if overlap < 0.7:
                    continue
                diff = np.abs(sub[..., :3] - tpix).max(axis=2)
                score = float(diff[tmask].mean() + (am != tmask).sum() * 10.0 / (tmask.sum() + 1))
                if best is None or score < best[0]:
                    best = (score, dx, dy, float(overlap))
        if best is None:
            raise RuntimeError('foot template not found in frame %d' % i)
        out.append((best[1], best[2], round(best[0], 2), round(best[3], 2)))
    return out


def refine(key):
    cfg = CHARS[key]
    arr = np.array(Image.open(cfg['src']).convert('RGB')).astype(int)
    crops = [np.array(key_crop(arr, box)) for box in cfg['boxes']]
    matches = match_template(crops, cfg['foot_box'])
    print(key, 'foot template matches (dx, dy, score, overlap):', matches)

    # shift each frame by (-dx, -dy) so the chosen foot patch lands on the frame-0 foot location
    frames = []
    for rgba, (dx, dy, score, overlap) in zip(crops, matches):
        a = rgba
        alpha = a[..., 3] > 0
        ys, xs = np.where(alpha)
        fx0, fy0, fx1, fy1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
        sx, sy = -dx, -dy
        frames.append({
            'rgba': Image.fromarray(rgba, 'RGBA'),
            'x0': fx0 + sx, 'y0': fy0 + sy, 'x1': fx1 + sx, 'y1': fy1 + sy,
            'sx': sx, 'sy': sy,
        })

    minx = min(f['x0'] for f in frames); maxx = max(f['x1'] for f in frames)
    miny = min(f['y0'] for f in frames); maxy = max(f['y1'] for f in frames)
    pad = 2
    cw = (maxx - minx) + pad * 2
    ch = (maxy - miny) + pad * 2
    centers = [((f['x0'] + f['x1']) / 2.0 - minx + pad) for f in frames]
    anchor_x = round(sum(centers) / len(centers), 1)
    anchor_y = ch - pad  # bottom baseline (lowest foot/content row bottom edge)
    max_h = max(f['y1'] - f['y0'] for f in frames)

    cells = []
    for f in frames:
        cell = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        crop = f['rgba'].crop((f['x0'] - f['sx'], f['y0'] - f['sy'], f['x1'] - f['sx'], f['y1'] - f['sy']))
        cell.alpha_composite(crop, (f['x0'] - minx + pad, f['y0'] - miny + pad))
        cells.append(cell)

    old = json.load(open(os.path.join(ROOT, 'assets', 'img', 'units', key + '_idle.json'), encoding='utf-8'))
    durs = old.get('durs') or [220, 220, 260, 260]
    strip = Image.new('RGBA', (cw * len(cells), ch), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        strip.paste(c, (i * cw, 0))
    meta = {
        'w': cw, 'h': ch, 'n': len(cells), 'fps': round(1000.0 / (sum(durs) / len(durs)), 2),
        'dir': 'units', 'anchor': [anchor_x, anchor_y], 'ch': int(max_h),
        'durs': [int(d) for d in durs], 'durTotal': int(sum(durs)),
        'align': 'foot-anchor(%s): per-frame shifts=%s' % (cfg['foot_label'], [[f['sx'], f['sy']] for f in frames]),
    }
    for d in [os.path.join(ROOT, 'assets', 'img', 'units'), os.path.join(ROOT, 'work', key, 'aligned')]:
        os.makedirs(d, exist_ok=True)
        strip.save(os.path.join(d, key + '_idle.png'))
        json.dump(meta, open(os.path.join(d, key + '_idle.json'), 'w', encoding='utf-8'))
    print(key, 'NEW META', meta)

    # previews
    os.makedirs(os.path.join(ROOT, '_tmp', 'idle_align'), exist_ok=True)
    S = 4
    prev = Image.new('RGBA', (cw * len(cells) * S, ch * S), (30, 26, 46, 255))
    prev.alpha_composite(strip.resize((strip.width * S, strip.height * S), Image.NEAREST))
    dr = ImageDraw.Draw(prev)
    for i in range(len(cells)):
        dr.line([((i * cw + anchor_x) * S, 0), ((i * cw + anchor_x) * S, ch * S)], fill=(255, 60, 60, 255), width=2)
    prev.convert('RGB').save(os.path.join(ROOT, '_tmp', 'idle_align', key + '_idle_foot_fixed.png'))
    # stacked overlay of all frames' feet (ghost overlay) to verify planted foot is identical
    fh = min(ch, 16)
    ghost = Image.new('RGBA', (cw * 8, fh * 8), (30, 26, 46, 255))
    for c in cells:
        crop = c.crop((0, ch - fh, cw, ch)).resize((cw * 8, fh * 8), Image.NEAREST)
        ghost.alpha_composite(crop)
    ghost.convert('RGB').save(os.path.join(ROOT, '_tmp', 'idle_align', key + '_idle_feet_overlay.png'))
    foot_prev = Image.new('RGBA', (cw * len(cells) * 8, fh * 8), (30, 26, 46, 255))
    for i, c in enumerate(cells):
        crop = c.crop((0, ch - fh, cw, ch)).resize((cw * 8, fh * 8), Image.NEAREST)
        foot_prev.alpha_composite(crop, (i * cw * 8, 0))
    foot_prev.convert('RGB').save(os.path.join(ROOT, '_tmp', 'idle_align', key + '_idle_feet_fixed.png'))


if __name__ == '__main__':
    for k in ['dosu', 'kin']:
        refine(k)
