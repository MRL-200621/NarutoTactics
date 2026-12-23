# -*- coding: utf-8 -*-
"""Import Gaara (normal + tailed beast) action strips + art, and refresh avatars (head crops from 立绘)."""
import sys, os, json, shutil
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
    """Remove border-connected near-black background."""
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


def save_avatar_art(key, head, size_side=160, margin=3):
    """Avatar cropped from a full illustration (smooth LANCZOS downscale, bottom aligned)."""
    head = tight(head)
    side = size_side
    bg = gradient(side, (24, 20, 46), (48, 32, 70))
    w, h = head.size
    box = side - margin * 2
    k = min(box / float(w), box / float(h))
    hg = head.resize((max(1, int(round(w * k))), max(1, int(round(h * k)))), Image.LANCZOS)
    bg.alpha_composite(hg, ((side - hg.width) // 2, side - hg.height - margin // 2))
    bg.save(os.path.join(OUT_IMG, 'avatars', key + '.png'))
    print('  avatar', key, head.size, '->', hg.size)


def save_avatar(key, head):
    """Old pixel-sheet avatar path (kept for karasu)."""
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
    'gaara': {
        'src': SRC + '/我爱罗/我爱罗常态.png',
        'blocks': {
            'idle': ([(19, 52, 46, 108), (54, 52, 80, 108), (94, 53, 120, 109), (129, 53, 155, 109)],
                     [220, 220, 240, 240]),
            'move': ([(20, 161, 66, 208), (82, 161, 125, 208), (138, 160, 182, 208), (194, 159, 240, 208),
                      (254, 160, 297, 208), (309, 157, 354, 208)], [80] * 6),
            'attack': ([(25, 409, 54, 459), (75, 386, 129, 460), (141, 387, 205, 459), (222, 391, 307, 460),
                        (319, 375, 416, 471), (439, 373, 541, 471), (566, 370, 679, 474), (710, 370, 827, 471)],
                       [80, 70, 70, 70, 75, 80, 90, 110]),
            'cast': ([(34, 522, 61, 578), (80, 522, 108, 577), (126, 523, 154, 578)], [90, 110, 160]),
            'hurt': ([(25, 271, 63, 328), (86, 274, 124, 328)], [120, 160]),
        },
        'anchor_modes': {'move': 'centroid'}, 'facing': 'right',
    },
    'gaara_beast': {
        'src': SRC + '/我爱罗/我爱罗尾兽化.png',
        'blocks': {
            'idle': ([(23, 48, 85, 111), (109, 46, 173, 111), (190, 48, 251, 112), (271, 49, 333, 112)],
                     [220, 220, 240, 240]),
            'move': ([(15, 150, 84, 202), (120, 152, 187, 205), (237, 155, 308, 209)], [110, 110, 130]),
            # 原表 Attack 行的独立沙效帧跳过，只取 7 个角色本体/带沙弧帧
            'attack': ([(18, 382, 92, 458), (147, 385, 252, 458), (279, 395, 429, 459), (468, 397, 530, 460),
                        (669, 408, 731, 471), (856, 411, 920, 476), (1037, 410, 1099, 473)],
                       [90, 80, 80, 80, 85, 95, 120]),
            'cast': ([(26, 519, 62, 581)], [600]),
            'hurt': ([(8, 267, 89, 330)], [300]),
        },
        'anchor_modes': {'move': 'centroid'}, 'facing': 'right',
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
    manifest = {'src': src, 'size': [W, H], 'bg': BG, 'thresh': 22, 'params': {'custom': 'gaara'}, 'labels': [], 'art': [],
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
    # ---- Portrait refresh (Neji independent art)
    neji_art = Image.open(SRC + '/宁次/立绘i.png').convert('RGBA')
    save_portrait('neji', neji_art, pixel=False)
    # ---- Avatars: head crops from 立绘 (new policy)
    save_avatar_art('neji', neji_art.crop((120, 25, 330, 275)))
    tem_art = Image.open(SRC + '/手鞠/立绘.png').convert('RGBA')
    save_avatar_art('temari', tem_art.crop((150, 55, 600, 470)))
    kan_art = key_black_flood(Image.open(SRC + '/勘九郎/立绘.png').convert('RGB'))
    save_avatar_art('kankuro', kan_art.crop((350, 0, 710, 370)))
    # ---- Gaara normal
    g_art = Image.open(SRC + '/我爱罗/IMG_1741.png').convert('RGBA')
    save_portrait('gaara', g_art, pixel=False)
    save_avatar_art('gaara', g_art.crop((122, 70, 328, 305)))
    gn = Image.open(SRC + '/我爱罗/我爱罗常态.png').convert('RGB')
    save_cutin('gaara', key_green(gn.crop((419, 4, 679, 164))), 2)  # 520x320
    # ---- Gaara tailed beast (uses sheet cutin art as portrait / avatar / cutin)
    gb = Image.open(SRC + '/我爱罗/我爱罗尾兽化.png').convert('RGB')
    gb_art = key_green(gb.crop((748, 15, 988, 95)))
    save_portrait('gaara_beast', gb_art, pixel=True)
    save_avatar_art('gaara_beast', gb_art.crop((112, 0, 228, 80)))
    save_cutin('gaara_beast', gb_art, 3)  # 720x240
    # preview sheet
    prev = Image.new('RGB', (1700, 560), (24, 22, 40))
    x = 10
    for k in ['temari', 'kankuro', 'neji', 'gaara', 'gaara_beast']:
        for kind, folder, name in [('portrait', 'portraits', k + '.png'), ('avatar', 'avatars', k + '.png'), ('cutin', 'cutins', 'cutin_' + k + '.png')]:
            p = os.path.join(OUT_IMG, folder, name)
            if not os.path.exists(p): continue
            im = Image.open(p).convert('RGBA')
            im.thumbnail((220, 220), Image.LANCZOS)
            prev.paste(im, (x, 10), im)
        x += 330
    os.makedirs(os.path.join(ROOT, '_tmp', 'gaara_inspect'), exist_ok=True)
    prev.save(os.path.join(ROOT, '_tmp', 'gaara_inspect', 'art_preview.png'))


if __name__ == '__main__':
    for k in ['gaara', 'gaara_beast']:
        print('====', k)
        run_sheet(k, CHARS[k])
    build_art()
