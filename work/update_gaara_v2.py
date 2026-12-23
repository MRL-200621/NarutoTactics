# -*- coding: utf-8 -*-
"""2026-12-18 Gaara sync v2: import user-adjusted GIFs/PNG (normal attack, beast attack, beast idle, beast cast)."""
import os, json
from PIL import Image
import numpy as np

SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/我爱罗'
OUT = 'D:/NarutoTactics/assets/img/units'
os.makedirs(OUT, exist_ok=True)


def load_frames(path):
    im = Image.open(path)
    n = getattr(im, 'n_frames', 1)
    frames = []
    for i in range(n):
        im.seek(i)
        frames.append(im.convert('RGBA').copy())
    return frames


def save_strip(name, frames, durs, anchor, ch):
    W = max(f.width for f in frames)
    H = max(f.height for f in frames)
    strip = Image.new('RGBA', (W * len(frames), H), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        # raw canvas: keep frame canvas size (all frames same size), paste at top-left
        strip.paste(f, (i * W, 0))
    strip.save(os.path.join(OUT, name + '.png'))
    avg = sum(durs) / len(durs)
    meta = {
        'w': W, 'h': H, 'n': len(frames), 'fps': round(1000.0 / avg, 2), 'dir': 'units',
        'durs': [int(d) for d in durs], 'anchor': [round(anchor[0], 1), round(anchor[1], 1)], 'ch': int(ch),
    }
    json.dump(meta, open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print(name, meta)


# 1) 常态普攻.gif -> gaara_attack (211x114, 8 帧；角色脚底基线 y=98/99，身体中心 x≈74)
fr = load_frames(SRC + '/常态普攻.gif')
save_strip('gaara_attack', fr, [80, 70, 70, 70, 75, 80, 90, 110], (74, 99), 51)

# 2) 尾兽化普攻.gif -> gaara_beast_attack (189x225, 7 帧；脚底 y=204/205，角色中心 x≈33)
fr = load_frames(SRC + '/尾兽化普攻.gif')
save_strip('gaara_beast_attack', fr, [90, 80, 80, 80, 85, 95, 120], (33, 205), 63)

# 3) 尾兽化站姿.gif -> gaara_beast_idle (122x118, 4 帧；角色 x16..79 中心≈48，底 y=115/116)
fr = load_frames(SRC + '/尾兽化站姿.gif')
save_strip('gaara_beast_idle', fr, [220, 220, 240, 240], (48, 116), 63)

# 4) 尾兽化结印.png -> gaara_beast_cast (53x73, 1 帧；内容 x4..40 中心 22，底 71)
im = Image.open(SRC + '/尾兽化结印.png').convert('RGBA')
save_strip('gaara_beast_cast', [im], [600], (22, 71), 62)
print('gaara v2 strips updated')
