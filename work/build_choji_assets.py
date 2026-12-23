# -*- coding: utf-8 -*-
"""Import Choji Akimichi (秋道丁次) action strips, giant idles/shrink and cutin from 丁次.png."""
import sys, os, json, shutil
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

from PIL import Image
import numpy as np
from sheet_slice import render_previews
from auto_align import auto_align

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/丁次'
SHEET = SRC + '/丁次.png'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [0, 128, 0]
THRESH = 30

FULL = Image.open(SHEET).convert('RGB')
A = np.array(FULL).astype(int)
NON = (np.abs(A - np.array(BG)).sum(axis=2) > THRESH)


def segments(y0, y1, x0, x1, gap=2, min_w=4):
    """Column-run bboxes of non-bg pixels in a source band (left→right)."""
    cols = NON[y0:y1, x0:x1].sum(axis=0)
    runs, s = [], None
    for i, v in enumerate(cols):
        if v > 0 and s is None: s = i
        if v == 0 and s is not None: runs.append([s + x0, i - 1 + x0]); s = None
    if s is not None: runs.append([s + x0, x1 - 1])
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] <= gap: merged[-1][1] = r[1]
        else: merged.append(r)
    out = []
    for xa, xb in merged:
        if xb - xa + 1 < min_w: continue
        sub = NON[y0:y1, xa:xb + 1]
        ys = np.where(sub.any(axis=1))[0]; xs = np.where(sub.any(axis=0))[0]
        out.append((xa + int(xs.min()), y0 + int(ys.min()), xa + int(xs.max()) + 1, y0 + int(ys.max()) + 1))
    return out


def skill1_segments():
    """skill1 行左上角的 'Skill 1' 标注不是动作帧：临时屏蔽该区域再分段。"""
    saved = NON[480:510, 0:70].copy()
    NON[480:510, 0:70] = False
    try:
        return segments(480, 640, 0, 560)
    finally:
        NON[480:510, 0:70] = saved


# name: (frame bbox list, durations)
RAW = {}
RAW['idle'] = (segments(26, 116, 0, 250), [240, 220, 240, 220, 280])
RAW['move'] = (segments(145, 215, 0, 340), [85, 85, 85, 85, 85, 100])
RAW['hurt'] = (segments(260, 335, 0, 160), [140, 260])
RAW['attack'] = (segments(390, 460, 0, 200), [95, 85, 160])
RAW['skill1'] = (skill1_segments(), [70, 65, 75, 80, 85, 100, 140, 210])
RAW['skill2'] = (segments(725, 810, 0, 400), [85, 65, 80, 90, 110, 150])
RAW['skill3'] = (segments(855, 930, 0, 1037), [75, 70, 75, 70, 75, 70, 75, 70, 80, 90, 90, 90,
                                                85, 85, 80, 75, 70, 75, 70, 70, 70, 80])
# AOY1 = 第一行 13 帧（8 普通 + 5 膨胀/巨大） + 第二行前 4 帧（巨大化旋转，素材标注第14帧起）
RAW['aoy1'] = (segments(1015, 1120, 0, 850) + segments(1135, 1235, 0, 325),
               [50] * 8 + [60] * 5 + [55] * 4)
RAW['aoy2'] = (segments(1305, 1395, 0, 400), [60, 60, 60, 60])
RAW['aoy3'] = (segments(1495, 1600, 0, 880), [65] * 8 + [70, 70, 80, 80])

EXPECT = {'idle': 5, 'move': 6, 'hurt': 2, 'attack': 3, 'skill1': 8, 'skill2': 6, 'skill3': 22,
          'aoy1': 17, 'aoy2': 4, 'aoy3': 12}
for nm, (frames, durs) in RAW.items():
    print('%-7s frames=%2d (expect %2d) durs=%d' % (nm, len(frames), EXPECT[nm], len(durs)))
    assert len(frames) == EXPECT[nm], (nm, len(frames), EXPECT[nm])
    assert len(frames) == len(durs), (nm, len(frames), len(durs))


def save_cutin_image(key, box, scale=3):
    im = FULL.crop(box).convert('RGBA')
    ca = np.array(im).astype(np.int32)
    dist = np.abs(ca[..., :3] - np.array(BG)).sum(axis=2)
    ca[..., 3] = np.where(dist <= 40, 0, 255)
    im = Image.fromarray(ca.astype(np.uint8), 'RGBA')
    out = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    os.makedirs(os.path.join(OUT_IMG, 'cutins'), exist_ok=True)
    out.save(os.path.join(OUT_IMG, 'cutins', key + '.png'))
    print('  cutin', key, im.size, 'x%d ->' % scale, out.size)


def build_extras(aligned_dir):
    # 巨大化待机：直接取 skill1 的最后一格（与 skill1 同格宽/锚点，切换无跳动）
    m = json.load(open(os.path.join(aligned_dir, 'choji_skill1.json'), encoding='utf-8'))
    strip = Image.open(os.path.join(aligned_dir, 'choji_skill1.png')).convert('RGBA')
    w, h, n = m['w'], m['h'], m['n']
    last = strip.crop((w * (n - 1), 0, w * n, h))
    last.save(os.path.join(OUT_IMG, 'units', 'choji_giant.png'))
    json.dump({'w': w, 'h': h, 'n': 1, 'dir': 'units', 'anchor': m['anchor'], 'ch': m['ch'],
               'durs': [300], 'fps': 3.33, 'source': 'choji-sheet:skill1-last'},
              open(os.path.join(OUT_IMG, 'units', 'choji_giant.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('  strip choji_giant', w, h, 'anchor', m['anchor'], 'ch', m['ch'])

    # 解除倍化：将 skill1 的 8 格倒序拼接（巨大 → 缩回普通），用于主动解除/到期恢复的收缩演出
    rev = Image.new('RGBA', (w * n, h), (0, 0, 0, 0))
    for i in range(n):
        cell = strip.crop((w * (n - 1 - i), 0, w * (n - i), h))
        rev.paste(cell, (w * i, 0))
    rev.save(os.path.join(OUT_IMG, 'units', 'choji_shrink.png'))
    json.dump({'w': w, 'h': h, 'n': n, 'dir': 'units', 'anchor': m['anchor'], 'ch': m['ch'],
               'durs': [60, 65, 75, 80, 85, 90, 110, 150], 'fps': 9.2, 'source': 'choji-sheet:skill1-reversed'},
              open(os.path.join(OUT_IMG, 'units', 'choji_shrink.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('  strip choji_shrink', w, h, 'n', n)

    # 奥义特写：素材图顶部的大表情（218×80 → ×3 = 654×240，透明底）
    save_cutin_image('cutin_choji', (392, 30, 610, 110), 3)


def run_sheet():
    # 把所有动作帧按行拼成一张干净的 raw 合成表，再交给 auto_align 统一抠底/镜像判定/脚底锚点/单元格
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
    work = os.path.join(ROOT, 'work', 'choji')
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
    raw_path = os.path.join(work, 'choji_raw.png')
    raw.save(raw_path)
    manifest = {'src': raw_path, 'size': [W, H], 'bg': BG, 'thresh': THRESH, 'params': {'custom': 'choji'},
                'labels': [], 'art': [], 'blocks': blocks, 'counts': [b['stats']['n'] for b in blocks], 'warnings': []}
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, raw, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in RAW.items())
    rep = auto_align(raw_path, manifest, align_dir, prefix='choji_', pad=1, facing='right', durations=dur_spec,
                     anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[choji] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'], f['source'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-16s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%s' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m.get('ch')))
    for n in rep.get('notes', []): print('  note:', n)
    os.makedirs(os.path.join(OUT_IMG, 'units'), exist_ok=True)
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), os.path.join(OUT_IMG, 'units', b['fullName'] + ext))
    json.dump(rep, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return align_dir


if __name__ == '__main__':
    ad = run_sheet()
    build_extras(ad)
