# -*- coding: utf-8 -*-
"""Import Ino Yamanaka (山中井野) action strips, flower/soul strips and cutin."""
import sys, os, json, shutil
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

from PIL import Image
import numpy as np
from sheet_slice import render_previews
from auto_align import auto_align

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/井野'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [127, 183, 111]  # green sheet background (sampled from 素材图.png)
SHEET = SRC + '/素材图.png'


def save_cutin_image(key, box, scale=3):
    im = Image.open(SHEET).convert('RGBA').crop(box)
    # 去掉绿色底色 → 透明（与其它奥义图一致：透明底立绘）
    ca = np.array(im).astype(np.int32)
    dist = np.abs(ca[..., :3] - np.array(BG)).sum(axis=2)
    ca[..., 3] = np.where(dist <= 36, 0, 255)
    im = Image.fromarray(ca.astype(np.uint8), 'RGBA')
    bb = im.getchannel('A').getbbox()
    if bb: im = im.crop(bb)
    out = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    os.makedirs(os.path.join(OUT_IMG, 'cutins'), exist_ok=True)
    out.save(os.path.join(OUT_IMG, 'cutins', key + '.png'))
    print('  cutin', key, im.size, 'x%d ->' % scale, out.size)


def write_strip(name, img, meta):
    os.makedirs(os.path.join(OUT_IMG, 'units'), exist_ok=True)
    img.save(os.path.join(OUT_IMG, 'units', name + '.png'))
    json.dump(meta, open(os.path.join(OUT_IMG, 'units', name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('  strip', name, meta)


def build_extras():
    full = Image.open(SHEET).convert('RGBA')
    # 花束（others 框内下方手持花束）：投掷物素材（原像素 40×16，不缩放）；去掉绿色底色 → 透明
    hand = full.crop((338, 59, 378, 75))
    ha = np.array(hand).astype(np.int32)
    dist = np.abs(ha[..., :3] - np.array(BG)).sum(axis=2)
    ha[..., 3] = np.where(dist <= 30, 0, 255)
    hand = Image.fromarray(ha.astype(np.uint8), 'RGBA')
    hand = hand.crop(hand.getchannel('A').getbbox())
    w, h = hand.size
    write_strip('ino_flower', hand, {'w': w, 'h': h, 'n': 1, 'fps': 8, 'durs': [100], 'dir': 'units', 'source': 'ino-sheet:others-bouquet'})

    # 灵魂（ino_soul）：以对齐后的 ino_move 单帧为底，调成偏紫色并降低透明度
    mv = Image.open(os.path.join(ROOT, 'work', 'ino', 'aligned', 'ino_move.png')).convert('RGBA')
    mj = json.load(open(os.path.join(ROOT, 'work', 'ino', 'aligned', 'ino_move.json'), encoding='utf-8'))
    frame0 = mv.crop((0, 0, mj['w'], mj['h']))
    arr = np.array(frame0).astype(np.float32)
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    nr = np.clip(lum * 0.55 + 70, 0, 255)
    ng = np.clip(lum * 0.36 + 34, 0, 255)
    nb = np.clip(lum * 0.60 + 124, 0, 255)
    na = np.clip(a * 0.64, 0, 255)
    out = Image.fromarray(np.dstack([nr, ng, nb, na]).astype(np.uint8), 'RGBA')
    write_strip('ino_soul', out, {'w': mj['w'], 'h': mj['h'], 'n': 1, 'fps': 8, 'durs': [100], 'dir': 'units', 'source': 'ino-sheet:move-ghost'})

    # 奥义图：素材图底部（双手结印正面特写），裁切后最近邻 ×3
    save_cutin_image('cutin_ino', (87, 440, 317, 520), 3)


BLOCKS = {
    'idle': ([(107, 60, 131, 112), (139, 61, 163, 112), (171, 62, 195, 112)], [220, 220, 260]),
    'move': ([(105, 309, 156, 349)], [100]),
    'attack': ([(107, 111, 137, 171), (149, 111, 186, 171), (188, 111, 238, 171), (249, 111, 273, 171)],
               [90, 80, 90, 150]),
    'cast': ([(107, 184, 134, 240), (142, 190, 168, 240), (179, 191, 208, 240), (215, 189, 246, 240),
              (258, 190, 287, 239), (294, 188, 325, 239), (335, 189, 364, 238)],
             [70, 70, 70, 80, 80, 90, 140]),
    'hurt': ([(107, 253, 134, 302), (140, 253, 174, 302), (180, 255, 214, 302)], [120, 120, 160]),
    'coma': ([(329, 370, 358, 406), (364, 371, 395, 406), (398, 372, 430, 406)], [260, 260, 300]),
    'faint': ([(108, 361, 140, 403), (148, 371, 185, 403), (194, 386, 239, 403)], [120, 120, 180]),
}


def run_sheet():
    img = Image.open(SHEET).convert('RGB')
    W, H = img.size
    blocks, counts = [], []
    for nm, (frames, durs) in BLOCKS.items():
        blocks.append({
            'name': nm, 'label': None,
            'bands': [[min(f[1] for f in frames), max(f[3] for f in frames)]],
            'frames': [list(f) for f in frames],
            'stats': {'n': len(frames), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
            'durs': durs,
        })
        counts.append(len(frames))
    manifest = {'src': SHEET, 'size': [W, H], 'bg': BG, 'thresh': 30, 'params': {'custom': 'ino'}, 'labels': [], 'art': [],
                'blocks': blocks, 'counts': counts, 'warnings': []}
    work = os.path.join(ROOT, 'work', 'ino')
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, img, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in BLOCKS.items())
    rep = auto_align(SHEET, manifest, align_dir, prefix='ino_', pad=1, facing='left', durations=dur_spec,
                     anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[ino] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'], f['source'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-16s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%s' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m.get('ch')))
    for n in rep.get('notes', []): print('  note:', n)
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), os.path.join(OUT_IMG, 'units', b['fullName'] + ext))
    json.dump(rep, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    run_sheet()
    build_extras()
