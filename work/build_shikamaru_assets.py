# -*- coding: utf-8 -*-
"""Import Nara Shikamaru (奈良鹿丸) action strips, kunai FX and cutin from 鹿丸素材图.png."""
import sys, os, json, shutil
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

from PIL import Image
import numpy as np
from sheet_slice import render_previews
from auto_align import auto_align

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/鹿丸'
SHEET = SRC + '/鹿丸素材图.png'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [0, 128, 0]
THRESH = 30

FULL = Image.open(SHEET).convert('RGB')

# 素材图（996×584 绿幕底 (0,128,0)）逐帧包围盒（精确像素裁切，不缩放；素材朝右）
# 第 1 行 STANCE：待机 8 帧（前两帧相接，按 x=52 处最小列拆开）
RAW = {}
RAW['idle'] = ([(19, 53, 50, 110), (57, 53, 88, 110), (93, 55, 124, 110), (128, 56, 159, 110),
               (163, 56, 194, 109), (198, 55, 229, 109), (233, 54, 264, 109), (268, 52, 299, 109)],
              [200, 180, 190, 180, 200, 190, 190, 220])
# 第 2 行 RUN：移动 6 帧
RAW['move'] = ([(16, 154, 63, 203), (78, 153, 117, 204), (124, 150, 163, 204),
               (171, 154, 217, 204), (227, 153, 263, 204), (274, 152, 311, 205)],
              [80, 80, 80, 80, 80, 95])
# 第 3 行 DAMAGE：受击 2 帧（含 DAMAGE 标注文字，仅裁角色）
RAW['hurt'] = ([(21, 275, 55, 330), (57, 271, 102, 330)], [140, 260])
# 第 4 行 ATTACK1：挥臂/掷出 3 帧（普攻／起爆符苦无复用）
RAW['attack'] = ([(20, 392, 57, 450), (66, 394, 112, 450), (120, 395, 163, 450)], [95, 85, 160])
# 第 5 行 SKILL：结印→前推→合手 5 帧（技能的结印动作条；最后一帧为合手结印维持姿势 skillpose）
RAW['cast'] = ([(16, 515, 47, 575), (60, 515, 94, 575), (107, 516, 140, 575),
               (152, 515, 183, 576), (192, 514, 221, 575)], [95, 105, 100, 170, 140])

EXPECT = {'idle': 8, 'move': 6, 'hurt': 2, 'attack': 3, 'cast': 5}
for nm, (frames, durs) in RAW.items():
    print('%-7s frames=%2d (expect %2d) durs=%d' % (nm, len(frames), EXPECT[nm], len(durs)))
    assert len(frames) == EXPECT[nm], (nm, len(frames), EXPECT[nm])
    assert len(frames) == len(durs), (nm, len(frames), len(durs))


def green_keyed_rgba(box, thresh=40):
    """裁切 box 并按绿幕抠底为 RGBA（仅用于 FX / 奥义特写）。"""
    im = FULL.crop(box).convert('RGBA')
    a = np.array(im).astype(np.int32)
    dist = np.abs(a[..., :3] - np.array(BG)).sum(axis=2)
    a[..., 3] = np.where(dist <= thresh, 0, 255)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def trim_alpha(im):
    a = np.array(im)
    ys, xs = np.where(a[..., 3] > 0)
    return im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def save_cutin_image(key, box, scale=3):
    im = green_keyed_rgba(box)
    out = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    os.makedirs(os.path.join(OUT_IMG, 'cutins'), exist_ok=True)
    out.save(os.path.join(OUT_IMG, 'cutins', key + '.png'))
    print('  cutin', key, im.size, 'x%d ->' % scale, out.size)


def build_fx():
    # others 框内：起爆符（红白纸张）与苦无（黑刃）—— (562,241)-(596,278) 区域整体作为一枚「起爆符苦无」
    box = (560, 239, 599, 281)
    im = trim_alpha(green_keyed_rgba(box))
    os.makedirs(os.path.join(OUT_IMG, 'fx'), exist_ok=True)
    im.save(os.path.join(OUT_IMG, 'fx', 'fx_shikamaru_kunai.png'))
    meta = {'w': im.width, 'h': im.height, 'n': 1, 'fps': 1, 'durs': [300], 'dir': 'fx', 'source': 'shikamaru-sheet:others'}
    json.dump(meta, open(os.path.join(OUT_IMG, 'fx', 'fx_shikamaru_kunai.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('  fx fx_shikamaru_kunai', im.size)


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
    blocks = []
    work = os.path.join(ROOT, 'work', 'shikamaru')
    os.makedirs(work, exist_ok=True)
    for nm, (frames, durs) in RAW.items():
        boxes, rh, y = layout[nm]
        mframes = []
        for (bx0, by0, bx1, by1, srcbox) in boxes:
            raw.paste(FULL.crop(srcbox), (bx0, by0))
            mframes.append([bx0, by0, bx1, by1])
        blocks.append({
            'name': nm, 'label': None, 'bands': [[min(f[1] for f in mframes), max(f[3] for f in mframes)]],
            'frames': mframes,
            'stats': {'n': len(mframes), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
            'durs': durs,
        })
    raw_path = os.path.join(work, 'shikamaru_raw.png')
    raw.save(raw_path)
    manifest = {'src': raw_path, 'size': [W, H], 'bg': BG, 'thresh': THRESH, 'params': {'custom': 'shikamaru'},
                'labels': [], 'art': [], 'blocks': blocks, 'counts': [b['stats']['n'] for b in blocks], 'warnings': []}
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, raw, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in RAW.items())
    rep = auto_align(raw_path, manifest, align_dir, prefix='shikamaru_', pad=1, facing='right', durations=dur_spec,
                     anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[shikamaru] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'], f['source'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-18s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%s' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m.get('ch')))
    for n in rep.get('notes', []): print('  note:', n)
    os.makedirs(os.path.join(OUT_IMG, 'units'), exist_ok=True)
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), os.path.join(OUT_IMG, 'units', b['fullName'] + ext))
    json.dump(rep, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return align_dir


if __name__ == '__main__':
    run_sheet()
    build_fx()
    # 奥义特写：素材图右上角面部特写（164×80 → ×3 = 492×240，透明底）
    save_cutin_image('cutin_shikamaru', (746, 65, 910, 145), 3)
