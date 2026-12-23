# -*- coding: utf-8 -*-
"""Import Temari / Kankuro / Karasu action strips + artworks using the character workflow machinery."""
import sys, os, json, shutil, math
from collections import deque

sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

from PIL import Image, ImageDraw
import numpy as np
from sheet_slice import render_previews
from auto_align import auto_align

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [0, 128, 0]


def key_green(img):
    """Green-screen keyed RGBA from an RGB/RGBA PIL image."""
    arr = np.array(img.convert('RGB')).astype(int)
    m = np.abs(arr - np.array(BG)).max(axis=2) > 22
    out = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    out[..., :3] = np.where(m[..., None], arr, 0)
    out[..., 3] = np.where(m, 255, 0)
    return Image.fromarray(out, 'RGBA')


def tight(img):
    bb = img.getchannel('A').getbbox()
    return img.crop(bb) if bb else img


def key_black_flood(img, th=4):
    """Remove border-connected near-black background (Kankuro tachie)."""
    arr = np.array(img.convert('RGB')).astype(int)
    bg = arr.max(axis=2) <= th
    H, W = bg.shape
    seen = np.zeros_like(bg); dq = deque()
    for x in range(W):
        for y in (0, H - 1):
            if bg[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if bg[y, x] and not seen[y, x]:
                seen[y, x] = True; dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and bg[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; dq.append((ny, nx))
    rgba = np.dstack([arr, np.where(seen, 0, 255)]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')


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
    bg = gradient(size, (20, 16, 40), (52, 34, 78))
    bg.alpha_composite(fg, ((size - fg.width) // 2, size - fg.height))
    bg.save(os.path.join(OUT_IMG, 'portraits', key + '.png'))
    print('  portrait', key, 'from', art.size, '->', fg.size)


def save_avatar(key, head):
    head = tight(head)
    side = 160
    bg = gradient(side, (24, 20, 46), (48, 32, 70))
    w, h = head.size
    k2 = 2 if max(w, h) * 2 <= side - 10 else 1
    hg = head.resize((w * k2, h * k2), Image.NEAREST)
    if hg.width > side - 8 or hg.height > side - 8:
        r = min((side - 8) / float(hg.width), (side - 8) / float(hg.height))
        hg = hg.resize((max(1, int(hg.width * r)), max(1, int(hg.height * r))), Image.NEAREST)
    bg.alpha_composite(hg, ((side - hg.width) // 2, side - hg.height))
    bg.save(os.path.join(OUT_IMG, 'avatars', key + '.png'))
    print('  avatar', key, head.size, '->', hg.size)


def save_cutin(key, art, scale):
    art = tight(art)
    out = art.resize((art.width * scale, art.height * scale), Image.NEAREST)
    out.save(os.path.join(OUT_IMG, 'cutins', 'cutin_' + key + '.png'))
    print('  cutin', key, art.size, 'x%d ->' % scale, out.size)


CHARS = {
    'temari': {
        'src': SRC + '/手鞠/手鞠.png',
        'blocks': {
            'idle': ([(24, 161, 62, 221), (82, 163, 123, 221), (139, 165, 185, 221), (197, 168, 246, 221), (260, 165, 306, 221), (320, 163, 361, 221)],
                     [220, 220, 240, 240, 260, 260]),
            'move': ([(29, 280, 71, 332), (84, 276, 128, 332), (141, 278, 184, 332), (199, 281, 244, 332), (256, 280, 300, 332), (312, 279, 355, 332)],
                     [80] * 6),
            'attack': ([(25, 425, 67, 475), (85, 419, 131, 475), (155, 401, 209, 475), (230, 394, 298, 476), (314, 414, 383, 476),
                        (397, 417, 458, 477), (480, 388, 516, 476), (541, 405, 586, 476), (604, 418, 652, 476), (672, 418, 710, 476), (729, 412, 762, 476)],
                       [80, 70, 60, 60, 60, 70, 70, 70, 70, 80, 80]),
            'skill': ([(20, 538, 72, 594), (91, 538, 143, 594), (160, 538, 220, 596), (240, 532, 305, 594), (330, 532, 394, 594),
                       (418, 534, 469, 594), (484, 538, 569, 594), (588, 542, 638, 594), (653, 544, 719, 594), (733, 544, 781, 594),
                       (797, 541, 846, 594), (858, 538, 905, 594), (917, 531, 959, 594), (978, 538, 1021, 594)],
                      [80, 75, 75, 70, 70, 75, 80, 80, 80, 80, 90, 100, 110, 130]),
            'ult': ([(27, 651, 65, 709), (88, 653, 140, 709), (159, 646, 209, 709), (227, 648, 278, 709), (294, 652, 346, 709),
                     (362, 651, 417, 709), (433, 652, 485, 709), (498, 651, 553, 709), (568, 652, 620, 709),
                     (22, 779, 74, 835), (93, 779, 145, 835), (160, 779, 212, 835), (227, 779, 279, 835), (295, 773, 360, 835),
                     (374, 773, 438, 835), (453, 775, 504, 835), (520, 779, 605, 835), (622, 783, 674, 835), (692, 785, 758, 835),
                     (773, 785, 839, 835), (854, 785, 902, 835), (915, 782, 964, 835), (975, 779, 1022, 835),
                     (19, 852, 61, 915), (83, 859, 126, 915)],
                    [90, 70, 55, 55, 55, 55, 60, 60, 60, 50, 50, 45, 45, 45, 45, 50, 50, 50, 55, 60, 65, 75, 85, 100, 140]),
            'hurt': ([(38, 992, 81, 1044), (93, 992, 139, 1044)], [120, 160]),
        },
        'anchor_modes': {'move': 'centroid'}, 'facing': 'right',
    },
    'kankuro': {
        'src': SRC + '/勘九郎/勘九郎.png',
        'blocks': {
            'idle': ([(27, 165, 66, 223), (81, 165, 119, 223), (130, 165, 170, 223), (183, 165, 227, 223),
                      (240, 163, 284, 223), (297, 164, 344, 223), (354, 164, 399, 223), (413, 164, 450, 223)],
                     [170, 170, 180, 180, 190, 190, 210, 230]),
            'move': ([(27, 282, 76, 329), (89, 283, 130, 330), (151, 282, 194, 330), (211, 280, 262, 326), (278, 280, 321, 329), (338, 280, 380, 329)],
                     [80] * 6),
            'attack': ([(15, 390, 51, 441), (70, 393, 111, 441), (123, 387, 180, 441), (192, 388, 235, 441)], [90, 100, 110, 150]),
            'skill': ([(22, 534, 70, 591), (84, 543, 135, 591), (152, 543, 195, 591), (207, 540, 243, 591)], [100, 110, 120, 180]),
            'hurt': ([(24, 46, 69, 102), (86, 48, 124, 102)], [120, 160]),
            'kuroari': ([(32, 694, 72, 717), (90, 638, 162, 720), (187, 625, 240, 719), (263, 618, 330, 719), (340, 610, 434, 719),
                         (455, 605, 563, 719), (580, 637, 623, 719), (650, 635, 767, 719), (788, 634, 905, 719),
                         (17, 752, 124, 841), (140, 751, 247, 841), (255, 750, 352, 841), (372, 750, 465, 841),
                         (479, 751, 581, 841), (597, 751, 706, 841), (724, 751, 827, 841), (845, 751, 940, 841),
                         (17, 868, 119, 958), (131, 868, 240, 958), (254, 868, 356, 958), (373, 868, 470, 958),
                         (486, 868, 589, 959), (615, 868, 723, 958), (742, 867, 835, 958),
                         (16, 982, 121, 1053), (143, 1002, 244, 1072), (269, 998, 374, 1068), (393, 1004, 496, 1074),
                         (515, 1004, 620, 1074), (637, 1004, 737, 1074), (753, 1004, 866, 1074), (883, 1004, 990, 1075)],
                        [45] * 30 + [70, 90]),
        },
        'anchor_modes': {'move': 'centroid', 'kuroari': 'ground'}, 'facing': 'right',
    },
    'karasu': {
        'src': SRC + '/勘九郎/乌鸦.png',
        'blocks': {
            'idle': ([(25, 161, 71, 222), (82, 162, 127, 222), (138, 163, 184, 222), (194, 161, 239, 222), (251, 160, 296, 222), (306, 159, 352, 222)],
                     [230, 230, 240, 240, 250, 260]),
            'move': ([(28, 273, 86, 329), (97, 276, 155, 329), (170, 276, 230, 329), (246, 272, 303, 329), (320, 276, 380, 329)],
                     [80] * 5),
            'attack': ([(14, 380, 71, 440), (94, 380, 170, 439), (185, 383, 251, 443), (273, 382, 348, 441)], [90, 90, 110, 160]),
            'skill': ([(34, 538, 77, 597), (88, 535, 131, 597), (148, 529, 188, 597), (203, 531, 239, 597),
                       (257, 531, 287, 597), (302, 533, 338, 597), (353, 531, 384, 597), (407, 531, 437, 597)],
                      [80, 80, 80, 90, 90, 100, 110, 140]),
            'ult': ([(32, 697, 103, 763), (121, 698, 189, 764), (212, 704, 276, 754), (296, 691, 338, 747),
                     (372, 686, 433, 746), (449, 686, 511, 746), (536, 687, 599, 747), (614, 686, 675, 746),
                     (691, 686, 753, 746), (778, 687, 841, 747), (868, 688, 929, 748), (945, 688, 1007, 748)],
                    [80, 70, 70, 60, 50, 45, 45, 45, 50, 60, 70, 90]),
            # no damage frames on sheet: use idle strip as hurt fallback
        },
        'anchor_modes': {'move': 'centroid'},
    },
}


def run_sheet(key, cfg):
    src = cfg['src']
    img = Image.open(src).convert('RGB')
    W, H = img.size
    blocks, counts = [], []
    for nm, (frames, durs) in cfg['blocks'].items():
        blocks.append({
            'name': nm, 'label': None,
            'bands': [[min(f[1] for f in frames), max(f[3] for f in frames)]],
            'frames': [list(f) for f in frames],
            'stats': {'n': len(frames), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
            'durs': durs,
        })
        counts.append(len(frames))
    manifest = {'src': src, 'size': [W, H], 'bg': BG, 'thresh': 22, 'params': {'custom': 'sand_trio'}, 'labels': [], 'art': [],
                'blocks': blocks, 'counts': counts, 'warnings': []}
    work = os.path.join(ROOT, 'work', key)
    slice_dir = os.path.join(work, 'slice'); align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True); os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, img, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in cfg['blocks'].items())
    rep = auto_align(src, manifest, align_dir, prefix=key + '_', pad=1, facing=cfg.get('facing', 'auto'), durations=dur_spec, anchor_modes=cfg['anchor_modes'])
    f = rep['facing']
    print('[%s] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s post=%s' % (
        key, f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'], f['source'], f['mirrored'], (f['post'] or {}).get('facing')))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-20s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%d' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m['ch']))
    for n in rep.get('notes', []): print('  note:', n)
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), os.path.join(OUT_IMG, 'units', b['fullName'] + ext))
    json.dump(rep, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return rep


def build_art():
    os.makedirs(os.path.join(OUT_IMG, 'portraits'), exist_ok=True)
    os.makedirs(os.path.join(OUT_IMG, 'avatars'), exist_ok=True)
    os.makedirs(os.path.join(OUT_IMG, 'cutins'), exist_ok=True)
    # ---- Temari
    tem = Image.open(SRC + '/手鞠/手鞠.png').convert('RGB')
    save_portrait('temari', Image.open(SRC + '/手鞠/立绘.png').convert('RGBA'), pixel=False)
    save_avatar('temari', key_green(tem.crop((95, 6, 221, 107))))
    save_cutin('temari', key_green(tem.crop((304, 15, 494, 95))), 3)  # 570x240
    # ---- Kankuro
    kan = Image.open(SRC + '/勘九郎/勘九郎.png').convert('RGB')
    save_portrait('kankuro', key_black_flood(Image.open(SRC + '/勘九郎/立绘.png').convert('RGB')), pixel=False)
    save_avatar('kankuro', key_green(kan.crop((190, 15, 307, 95))))
    save_cutin('kankuro', key_green(kan.crop((371, 13, 627, 93))), 2)  # 512x160
    # ---- Karasu
    kar = Image.open(SRC + '/勘九郎/乌鸦.png').convert('RGB')
    face = key_green(kar.crop((85, 14, 250, 94)))
    save_cutin('karasu', face, 3)  # 495x240
    save_portrait('karasu', key_green(kar.crop((112, 14, 240, 94))), pixel=True)
    save_avatar('karasu', key_green(kar.crop((112, 14, 235, 94))))
    # preview sheet
    prev = Image.new('RGB', (1400, 660), (24, 22, 40))
    x = 10
    for k in ['temari', 'kankuro', 'karasu']:
        for kind, folder, name in [('portrait', 'portraits', k + '.png'), ('avatar', 'avatars', k + '.png'), ('cutin', 'cutins', 'cutin_' + k + '.png')]:
            im = Image.open(os.path.join(OUT_IMG, folder, name)).convert('RGBA')
            im.thumbnail((260, 260), Image.NEAREST)
            prev.paste(im, (x, 10), im)
        x += 330
    prev.save(os.path.join(ROOT, '_tmp', 'sand_inspect', 'art_preview.png'))


if __name__ == '__main__':
    for k in ['temari', 'kankuro', 'karasu']:
        print('====', k)
        run_sheet(k, CHARS[k])
    build_art()
