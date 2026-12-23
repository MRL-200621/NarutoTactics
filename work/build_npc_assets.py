# -*- coding: utf-8 -*-
"""Build story NPC portraits (480x480, normalized character size/range) + head-cropped avatars (160x160).
Also removes opaque/white/gray backgrounds from supplied 剧情NPC 立绘 (flood fill from border)."""
import os, sys
from collections import deque
from PIL import Image, ImageDraw
import numpy as np

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/剧情NPC'
OUT = os.path.join(ROOT, 'assets', 'img')
os.makedirs(os.path.join(OUT, 'portraits'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'avatars'), exist_ok=True)
os.makedirs(os.path.join(ROOT, '_tmp', 'npc_inspect'), exist_ok=True)

# key, filename, display name
NPCS = [
    ('hokage', '猿飞日斩.png', '猿飞日斩'),
    ('ibiki', '森乃伊比喜.png', '森乃伊比喜'),
    ('anko', '御手洗红豆.png', '御手洗红豆'),
    ('genma', '不知火玄间.png', '不知火玄间'),
    ('hayate', '月光疾风.jpg', '月光疾风'),
    ('guy', '迈特凯.png', '迈特凯'),
    ('maki', '马基.png', '马基'),
    ('choji', '丁次.webp', '秋道丁次'),
    ('tenten', '天天.jpg', '天天'),
    ('shikamaru', '奈良鹿丸.png', '奈良鹿丸'),
    ('ino', '山中井野.png', '山中井野'),
    ('shino', '油女志乃.png', '油女志乃'),
    ('kiba', '犬冢牙&赤丸.png', '犬冢牙 & 赤丸'),
    ('hinata', '雏田.webp', '日向雏田'),
]

# Manual head crop boxes on the normalized 360x420-ish portrait canvas (x0,y0,x1,y1) for avatars;
# auto-filled fallbacks are used when not listed.
HEAD_BOX = {
    # filled after inspection if needed
}


def gradient(size, c1, c2):
    bg = Image.new('RGBA', (size, size), c1 + (255,))
    d = ImageDraw.Draw(bg)
    for y in range(size):
        t = y / float(size)
        d.line([(0, y), (size, y)], fill=(int(c1[0] * (1 - t) + c2[0] * t), int(c1[1] * (1 - t) + c2[1] * t), int(c1[2] * (1 - t) + c2[2] * t), 255))
    return bg


def flood_remove_light_bg(im, minv=190, chroma=28):
    """Remove border-connected light neutral background (white / light gray JPEG) of an opaque image."""
    rgb = np.array(im.convert('RGB'))
    r, g, b = rgb[..., 0].astype(int), rgb[..., 1].astype(int), rgb[..., 2].astype(int)
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    cand = (mn >= minv) & ((mx - mn) <= chroma)
    H, W = cand.shape
    bg = np.zeros((H, W), dtype=bool)
    dq = deque()
    for x in range(W):
        for y in (0, H - 1):
            if cand[y, x] and not bg[y, x]:
                bg[y, x] = True; dq.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if cand[y, x] and not bg[y, x]:
                bg[y, x] = True; dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and cand[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True; dq.append((ny, nx))
    out = np.zeros((H, W, 4), dtype=np.uint8)
    out[..., :3] = np.where(bg[..., None], 0, rgb)
    out[..., 3] = np.where(bg, 0, 255)
    return Image.fromarray(out, 'RGBA')


def load_cutout(fn):
    im = Image.open(os.path.join(SRC, fn))
    rgba = im.convert('RGBA')
    a = np.array(rgba)[..., 3]
    if a.min() == 0:
        # already has transparency
        return rgba
    return flood_remove_light_bg(im)


def tight(img):
    bb = img.getchannel('A').getbbox()
    return img.crop(bb) if bb else img


def normalize_portrait(cut, box_w=380, box_h=420, canvas=480, bottom=462):
    cut = tight(cut)
    w, h = cut.size
    k = min(box_w / float(w), box_h / float(h))
    fg = cut.resize((max(1, int(round(w * k))), max(1, int(round(h * k)))), Image.LANCZOS)
    bg = gradient(canvas, (18, 16, 40), (52, 34, 78))
    x = (canvas - fg.width) // 2
    y = bottom - fg.height
    bg.alpha_composite(fg, (x, y))
    return bg, fg, (x, y)


def save_avatar(key, portrait, fg_rect, manual=None):
    # portrait is 480 canvas with fg already pasted at fg_rect=(x,y)
    fx, fy = fg_rect
    if manual:
        box = manual
    else:
        # auto: head near top center of foreground; width ~ 58% of fg width or 240 max
        w, h = portrait.size
        # find content bbox inside portrait (avoid bg)
        side = 250
        cx = fx + 0  # placeholder
        bbox = None
        # use known fg rect not stored width; just crop from top of content
        # compute alpha? portrait is opaque; use fg area approximated from caller via fg_rect + size
    raise NotImplementedError


def save_avatar_from_cut(key, cut, fg_rect, box_w, box_h, bottom, canvas=480, manual=None):
    """Build avatar from the normalized placement: crop a square head region from the 480 composite."""
    cut = tight(cut)
    w, h = cut.size
    k = min(box_w / float(w), box_h / float(h))
    nw, nh = max(1, int(round(w * k))), max(1, int(round(h * k)))
    fg = cut.resize((nw, nh), Image.LANCZOS)
    bg = gradient(canvas, (18, 16, 40), (52, 34, 78))
    x = (canvas - nw) // 2
    y = bottom - nh
    bg.alpha_composite(fg, (x, y))
    if manual:
        x0, y0, x1, y1 = manual
    else:
        # auto: take top ~50% of character height, horizontal center around foreground center
        hh = int(round(min(nh * 0.50, nw * 0.95)))
        hh = max(120, min(hh, 230))
        x0 = x + (nw - hh) // 2
        y0 = y + 4
        x1, y1 = x0 + hh, y0 + hh
    head = bg.crop((x0, y0, x1, y1))
    side = 160
    abg = gradient(side, (18, 38, 24), (36, 70, 42))
    # match neutral gradient? use same purple-ish as other story avatars for consistency
    abg = gradient(side, (24, 20, 46), (48, 32, 70))
    margin = 3
    bw = side - margin * 2
    r = min(bw / float(head.width), bw / float(head.height))
    hg = head.resize((max(1, int(round(head.width * r))), max(1, int(round(head.height * r)))), Image.LANCZOS)
    abg.alpha_composite(hg, ((side - hg.width) // 2, (side - hg.height) // 2))
    abg.save(os.path.join(OUT, 'avatars', key + '.png'))
    return head.size, hg.size


def make_preview():
    cols = 4; cw = 250; ch = 270
    rows = (len(NPCS) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * cw, rows * ch), (20, 20, 30))
    d = ImageDraw.Draw(sheet)
    for i, (key, fn, name) in enumerate(NPCS):
        p = Image.open(os.path.join(OUT, 'portraits', key + '.png')).convert('RGB')
        p.thumbnail((230, 230), Image.LANCZOS)
        a = Image.open(os.path.join(OUT, 'avatars', key + '.png')).convert('RGB')
        a.thumbnail((80, 80), Image.LANCZOS)
        x = (i % cols) * cw + 5; y = (i // cols) * ch + 5
        sheet.paste(p, (x, y))
        sheet.paste(a, (x + 150, y + 150))
        d.text((x + 2, y + 238), key + ' / ' + fn.encode('ascii', 'replace').decode(), fill=(255, 255, 180))
    sheet.save(os.path.join(ROOT, '_tmp', 'npc_inspect', 'npc_preview.png'))


if __name__ == '__main__':
    for key, fn, name in NPCS:
        cut = load_cutout(fn)
        t = tight(cut)
        print(key, fn, 'cutout', t.size, '->', end=' ')
        cut_t = t
        w, h = cut_t.size
        k = min(380.0 / w, 420.0 / h)
        nw, nh = max(1, int(round(w * k))), max(1, int(round(h * k)))
        bg, fg, (x, y) = normalize_portrait(cut_t)
        bg.save(os.path.join(OUT, 'portraits', key + '.png'))
        asz, hsz = save_avatar_from_cut(key, cut_t, (x, y, nw, nh), 380, 420, 462, 480, HEAD_BOX.get(key))
        print('portrait', fg.size, 'at', (x, y), 'avatar', asz)
    make_preview()
    print('done')
