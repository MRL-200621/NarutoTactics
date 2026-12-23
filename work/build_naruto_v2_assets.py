# -*- coding: utf-8 -*-
"""Build Naruto's alternate-style action strips from the supplied sheet and GIFs.

Sources:
  C:/Users/98036/Downloads/IMG_1815.png
  D:/BaiduNetdiskDownload/忍界战旗素材/鸣人/{螺旋丸.gif,鸣人连弹分身.gif,鸣人连弹本体追击.gif}

Outputs are copied directly into assets/img/units and js/assetmeta.js is regenerated.
"""
import json
import os
import shutil
import sys

ROOT = 'D:/NarutoTactics'
WORK = os.path.join(ROOT, 'work', 'naruto_v2')
SHEET = r'C:/Users/98036/Downloads/IMG_1815.png'
GIF_DIR = r'D:/BaiduNetdiskDownload/忍界战旗素材/鸣人'
SHEET_BG = [183, 231, 255]
GIF_BG = [255, 0, 255]

sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-facing-normalize/scripts')

from PIL import Image
from auto_align import auto_align

SHEET_BLOCKS = {
    'idle': ([(102, 51, 137, 95), (143, 52, 179, 95), (183, 53, 219, 95)], [220, 220, 260]),
    'attack': ([(103, 105, 140, 145), (151, 106, 195, 145), (205, 108, 247, 145), (251, 110, 293, 145)], [70, 70, 90, 150]),
    'cast': ([(102, 150, 144, 200), (149, 155, 179, 200), (183, 156, 215, 200), (219, 153, 253, 200)], [80, 85, 90, 135]),
    'hurt': ([(102, 212, 136, 250), (140, 210, 168, 250), (174, 207, 207, 250)], [110, 110, 140]),
    'low': ([(102, 261, 138, 299), (142, 260, 177, 299), (183, 263, 220, 299)], [300, 300, 400]),
    'faint': ([(102, 312, 148, 350), (155, 321, 200, 350), (210, 333, 258, 350)], [120, 180, 400]),
    'move': ([(102, 374, 144, 416), (147, 371, 189, 416), (193, 370, 230, 416), (236, 373, 284, 416)], [90, 90, 90, 90]),
}

SHEET_TARGETS = {
    'idle': 'naruto_idle',
    'attack': 'naruto_basic',
    'cast': 'naruto_cast',
    'hurt': 'naruto_hurt',
    'low': 'naruto_low',
    'faint': 'naruto_faint',
    'move': 'naruto_move',
}

GIF_TARGETS = {
    '螺旋丸': 'naruto_rasengan',
    '鸣人连弹分身': 'naruto_combo_clone',
    '鸣人连弹本体追击': 'naruto_combo_pursuit',
}


def make_manifest(src, bg, blocks):
    """blocks: {name: (frames, durations)}"""
    manifest_blocks = []
    durs = []
    for name, (frames, durations) in blocks.items():
        manifest_blocks.append({
            'name': name,
            'label': None,
            'bands': [[min(f[1] for f in frames), max(f[3] for f in frames)]],
            'frames': [list(f) for f in frames],
            'stats': {'n': len(frames), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
            'durs': list(durations),
        })
        durs.append('%s=%s' % (name, ','.join(str(d) for d in durations)))
    return {
        'src': src,
        'size': list(Image.open(src).size),
        'bg': bg,
        'thresh': 22 if bg == SHEET_BG else 10,
        'params': {'custom': 'naruto_v2'},
        'labels': [],
        'art': [],
        'blocks': manifest_blocks,
        'counts': [len(v[0]) for v in blocks.values()],
        'warnings': [],
    }, ';'.join(durs)


def run_align(name, src, out_dir, blocks, anchor_modes, bg=SHEET_BG):
    manifest, dur_spec = make_manifest(src, bg, blocks)
    os.makedirs(out_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(out_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    rep = auto_align(src, manifest, out_dir, prefix='', pad=1, facing='auto',
                     durations=dur_spec, anchor_modes=anchor_modes)
    facing = rep['facing']
    print('[%s] facing=%s conf=%s mirrored=%s post=%s' % (
        name, facing['verdict']['facing'], facing['verdict']['confidence'],
        facing['mirrored'], (facing['post'] or {}).get('facing')))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-16s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m.get('anchor')))
    for note in rep.get('notes', []):
        print('  note:', note)
    return rep


def copy_strip(src_dir, name, target):
    for ext in ('.png', '.json'):
        sf = os.path.join(src_dir, name + ext)
        df = os.path.join(ROOT, 'assets', 'img', 'units', target + ext)
        assert os.path.exists(sf), sf
        shutil.copy2(sf, df)
    print('  copy %-20s -> %s' % (name, target))


def fix_cast_foot_anchor(out_dir):
    """结印最后一帧的白色描边是发光特效，不参与脚底判定。
    自动对齐会把描边底部当成脚底，导致该帧人物整体偏高；这里按非白色像素重算脚底并下移补足。"""
    png = os.path.join(out_dir, 'cast.png')
    meta = json.load(open(os.path.join(out_dir, 'cast.json'), encoding='utf-8'))
    w, h, n = meta['w'], meta['h'], meta['n']
    im = Image.open(png).convert('RGBA')
    bottoms = []
    for i in range(n):
        f = im.crop((i * w, 0, (i + 1) * w, h))
        px = f.load()
        ys = [y for y in range(h) for x in range(w)
              if px[x, y][3] > 0 and min(px[x, y][:3]) < 200]
        bottoms.append(max(ys))
    target = max(bottoms)
    shift = target - bottoms[-1]
    if shift <= 0:
        print('  cast foot anchor: already aligned (bottoms=%s)' % bottoms)
        return
    assert bottoms[-1] + shift < h, 'not enough canvas space to shift cast glow frame'
    last = im.crop(((n - 1) * w, 0, n * w, h))
    adjusted = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    adjusted.paste(last, (0, shift))
    im.paste(adjusted, ((n - 1) * w, 0))
    im.save(png)
    print('  cast foot anchor: bottoms=%s -> shifted last frame down %dpx' % (bottoms, shift))


def duplicate_cast_flicker(out_dir):
    """结印最后两帧循环播放两次：0,1,2,3,2,3，让自绘白边帧出现两次形成闪烁。
    必须在 fix_cast_foot_anchor 之后调用，保证重复帧继承修正后的脚底对齐。"""
    png = os.path.join(out_dir, 'cast.png')
    meta_p = os.path.join(out_dir, 'cast.json')
    meta = json.load(open(meta_p, encoding='utf-8'))
    w, h, n = meta['w'], meta['h'], meta['n']
    if n == 6:
        return
    assert n == 4, 'cast strip expected 4 frames before flicker extension, got %d' % n
    im = Image.open(png).convert('RGBA')
    out = Image.new('RGBA', (w * 6, h), (0, 0, 0, 0))
    for i in range(4):
        out.paste(im.crop((i * w, 0, (i + 1) * w, h)), (i * w, 0))
    for j, src in enumerate((2, 3)):
        out.paste(im.crop((src * w, 0, (src + 1) * w, h)), ((4 + j) * w, 0))
    out.save(png)
    durs = list(meta['durs']) + list(meta['durs'][-2:])
    meta['n'] = 6
    meta['durs'] = durs
    meta['fps'] = round(1000 * 6 / sum(durs), 2)
    json.dump(meta, open(meta_p, 'w', encoding='utf-8'), ensure_ascii=False)
    print('  cast flicker: 4 -> 6 frames (0,1,2,3,2,3), durs=%s fps=%s' % (durs, meta['fps']))


def build_sheet():
    out_dir = os.path.join(WORK, 'sheet')
    blocks = {k: ([list(f) for f in v[0]], v[1]) for k, v in SHEET_BLOCKS.items()}
    rep = run_align('sheet', SHEET, out_dir, blocks,
                    {'move': 'centroid', 'attack': 'ground', 'cast': 'ground', 'hurt': 'ground',
                     'low': 'ground', 'faint': 'ground', 'idle': 'ground'})
    fix_cast_foot_anchor(out_dir)
    duplicate_cast_flicker(out_dir)
    for name, target in SHEET_TARGETS.items():
        copy_strip(out_dir, name, target)
    # clone cast uses the same hand-seal animation
    copy_strip(out_dir, 'cast', 'naruto_clone_cast')
    return rep


def build_gif(label, target):
    src_gif = os.path.join(GIF_DIR, label + '.gif')
    im = Image.open(src_gif)
    frames = []
    durations = []
    for i in range(im.n_frames):
        im.seek(i)
        durations.append(int(im.info.get('duration') or 80))
        rgba = im.convert('RGBA')
        canvas = Image.new('RGBA', rgba.size, tuple(GIF_BG) + (255,))
        canvas.alpha_composite(rgba)
        frames.append(canvas.convert('RGB'))
    w, h = frames[0].size
    sheet = Image.new('RGB', (w * len(frames), h), tuple(GIF_BG))
    for i, f in enumerate(frames):
        sheet.paste(f, (i * w, 0))
    sheet_path = os.path.join(WORK, 'gif', label + '_sheet.png')
    os.makedirs(os.path.dirname(sheet_path), exist_ok=True)
    sheet.save(sheet_path)
    boxes = [(i * w, 0, (i + 1) * w, h) for i in range(len(frames))]
    out_dir = os.path.join(WORK, 'gif', label)
    rep = run_align(label, sheet_path, out_dir, {target: (boxes, durations)},
                    {target: 'ground'}, bg=GIF_BG)
    copy_strip(out_dir, target, target)
    return rep


if __name__ == '__main__':
    build_sheet()
    for label, target in GIF_TARGETS.items():
        build_gif(label, target)
    print('\nDone. Regenerate js/assetmeta.js next.')
