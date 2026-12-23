# -*- coding: utf-8 -*-
"""Import Rock Lee (李洛克) action strips, GIF FX, portraits/avatar/cutins."""
import sys, os, json, shutil
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

from PIL import Image, ImageDraw
import numpy as np
from sheet_slice import render_previews
from auto_align import auto_align

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/小李'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [255, 127, 199]  # hot pink sheet background


def tight(img):
    bb = img.getchannel('A').getbbox()
    return img.crop(bb) if bb else img


def gradient(size, c1, c2):
    bg = Image.new('RGBA', (size, size), c1 + (255,))
    d = ImageDraw.Draw(bg)
    for y in range(size):
        t = y / float(size)
        d.line([(0, y), (size, y)], fill=(int(c1[0] * (1 - t) + c2[0] * t), int(c1[1] * (1 - t) + c2[1] * t), int(c1[2] * (1 - t) + c2[2] * t), 255))
    return bg


def save_portrait(key, art, pixel=False):
    art = tight(art)
    w, h = art.size
    size = 480
    if pixel:
        k = max(1, min(size // w, size // h))
        fg = art.resize((w * k, h * k), Image.NEAREST)
    else:
        k = min((size - 16) / float(w), (size - 16) / float(h))
        fg = art.resize((max(1, int(w * k)), max(1, int(h * k))), Image.LANCZOS)
    bg = gradient(size, (14, 34, 20), (32, 68, 40))
    bg.alpha_composite(fg, ((size - fg.width) // 2, size - fg.height))
    bg.save(os.path.join(OUT_IMG, 'portraits', key + '.png'))
    print('  portrait', key, 'from', art.size, '->', fg.size)


def save_avatar_art(key, head, size_side=160, margin=3):
    head = tight(head)
    side = size_side
    bg = gradient(side, (18, 38, 24), (36, 70, 42))
    w, h = head.size
    box = side - margin * 2
    k = min(box / float(w), box / float(h))
    hg = head.resize((max(1, int(round(w * k))), max(1, int(round(h * k)))), Image.LANCZOS)
    bg.alpha_composite(hg, ((side - hg.width) // 2, side - hg.height - margin // 2))
    bg.save(os.path.join(OUT_IMG, 'avatars', key + '.png'))
    print('  avatar', key, head.size, '->', hg.size)


def save_cutin_image(key, src, scale=3):
    im = tight(Image.open(src).convert('RGBA'))
    out = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    out.save(os.path.join(OUT_IMG, 'cutins', key + '.png'))
    print('  cutin', key, im.size, 'x%d ->' % scale, out.size)


def save_gif_fx(fn, name, anchor, ch):
    im = Image.open(os.path.join(SRC, fn))
    n = getattr(im, 'n_frames', 1)
    frames = []; durs = []
    for i in range(n):
        im.seek(i)
        frames.append(im.convert('RGBA').copy())
        durs.append(int(im.info.get('duration', 30) or 30))
    W, H = frames[0].size
    strip = Image.new('RGBA', (W * n, H), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.paste(f, (i * W, 0))
    strip.save(os.path.join(OUT_IMG, 'fx', name + '.png'))
    avg = sum(durs) / float(len(durs))
    meta = {'w': W, 'h': H, 'n': n, 'fps': round(1000.0 / avg, 2), 'durs': durs, 'dir': 'fx',
            'durTotal': int(sum(durs)), 'source': 'user-gif:lee/' + fn,
            'anchor': [anchor[0], anchor[1]], 'ch': int(ch)}
    json.dump(meta, open(os.path.join(OUT_IMG, 'fx', name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('  fx', name, meta)


BLOCKS = {
    'idle': ([(112, 52, 142, 98), (152, 51, 181, 98), (202, 50, 231, 98)], [220, 220, 240]),
    'move': ([(109, 571, 155, 609), (165, 571, 211, 609), (225, 566, 263, 609), (276, 567, 320, 609),
              (331, 571, 379, 609), (392, 569, 430, 609)], [80, 80, 80, 80, 80, 90]),
    'attack': ([(109, 104, 137, 151), (149, 112, 185, 151), (192, 109, 244, 151), (252, 115, 301, 151)],
               [90, 80, 90, 150]),
    'cast': ([(107, 157, 131, 214), (145, 165, 171, 214), (176, 171, 212, 213), (218, 169, 256, 214),
              (263, 170, 299, 212), (305, 168, 343, 213), (346, 170, 382, 212)],
             [70, 70, 70, 80, 80, 90, 140]),
    'hurt': ([(108, 224, 143, 268), (153, 222, 190, 268)], [120, 160]),
    'skill': ([(116, 331, 160, 367), (172, 325, 218, 366), (225, 312, 272, 366), (281, 338, 317, 366)],
              [70, 80, 110, 170]),
    'skill2a': ([(110, 412, 156, 453), (167, 413, 228, 453), (238, 412, 292, 453), (301, 410, 349, 453)],
                [80, 70, 70, 140]),
    'skill2b': ([(115, 490, 148, 542), (158, 492, 190, 542), (202, 495, 234, 542), (246, 493, 286, 542),
                 (296, 487, 339, 542), (350, 492, 389, 542)], [70, 60, 60, 60, 70, 120]),
}


def fix_white_glow_foot_anchor(align_dir, name):
    """白色描边是八门遁甲的发光特效，不参与脚底判定。
    自动对齐会把描边底部当脚底，导致这些帧人物整体偏高；这里按非白色像素重算脚底并下移补足。"""
    png = os.path.join(align_dir, name + '.png')
    meta = json.load(open(os.path.join(align_dir, name + '.json'), encoding='utf-8'))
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
    shifts = [target - b for b in bottoms]
    if not any(shifts):
        print('  %s foot anchor: already aligned (bottoms=%s)' % (name, bottoms))
        return
    for i, shift in enumerate(shifts):
        if shift <= 0:
            continue
        f = im.crop((i * w, 0, (i + 1) * w, h))
        alpha_bottom = max(y for y in range(h) for x in range(w) if f.getpixel((x, y))[3] > 0)
        assert alpha_bottom + shift < h, 'not enough canvas space to shift %s frame %d' % (name, i)
        adjusted = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        adjusted.paste(f, (0, shift))
        im.paste(adjusted, (i * w, 0))
    im.save(png)
    print('  %s foot anchor: bottoms=%s -> shifts=%s' % (name, bottoms, shifts))


def run_sheet():
    src = SRC + '/小李素材图.png'
    img = Image.open(src).convert('RGB')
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
    manifest = {'src': src, 'size': [W, H], 'bg': BG, 'thresh': 30, 'params': {'custom': 'lee'}, 'labels': [], 'art': [],
                'blocks': blocks, 'counts': counts, 'warnings': []}
    work = os.path.join(ROOT, 'work', 'lee')
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, img, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in BLOCKS.items())
    rep = auto_align(src, manifest, align_dir, prefix='lee_', pad=1, facing='right', durations=dur_spec,
                     anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[lee] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'], f['source'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-16s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%d' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m['ch']))
    for n in rep.get('notes', []): print('  note:', n)
    fix_white_glow_foot_anchor(align_dir, 'lee_cast')
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), os.path.join(OUT_IMG, 'units', b['fullName'] + ext))
    json.dump(rep, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def build_art_and_fx():
    for sub in ('portraits', 'avatars', 'cutins', 'fx'):
        os.makedirs(os.path.join(OUT_IMG, sub), exist_ok=True)
    tachie = Image.open(SRC + '/立绘.png').convert('RGBA')
    save_portrait('lee', tachie, pixel=False)
    save_avatar_art('lee', tachie.crop((175, 10, 335, 175)))
    save_cutin_image('cutin_lee', SRC + '/表莲华奥义图.png', 3)
    save_cutin_image('cutin_lee_rin', SRC + '/里莲华奥义图.png', 3)

    # GIF FX（保持原画布逐帧，不裁切不缩放，带 anchor/ch 供战斗按人物基准摆放）
    save_gif_fx('表莲华瞬移.gif', 'fx_lee_vanish', (46.5, 58), 53)
    save_gif_fx('表莲华上踢.gif', 'fx_lee_kickup', (44.5, 58), 55)
    save_gif_fx('表连华包裹.gif', 'fx_lee_wrap', (32.5, 81), 78)
    save_gif_fx('坠落.gif', 'fx_lee_fall', (19.5, 61), 59)
    save_gif_fx('里莲华瞬移.gif', 'fx_lee_rin_vanish', (50.5, 73), 53)
    save_gif_fx('里莲花演出.gif', 'fx_lee_rin_show', (98, 205), 194)


if __name__ == '__main__':
    run_sheet()
    build_art_and_fx()
