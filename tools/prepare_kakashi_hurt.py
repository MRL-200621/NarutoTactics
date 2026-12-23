# -*- coding: utf-8 -*-
"""从《鸣佐素材库/卡卡西/被打.png、被打2.png》生成卡卡西受击动作条 kakashi_hurt（不缩放像素，仅统一单元格并按脚底对齐）。
运行：python tools/prepare_kakashi_hurt.py"""
import os, json
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = r'D:/BaiduNetdiskDownload/鸣佐素材库/卡卡西'
OUT = os.path.join(ROOT, 'assets', 'img', 'units')
os.makedirs(OUT, exist_ok=True)
NAMES = ['被打.png', '被打2.png']
DURS = [130, 170]
PAD = 2

frames = []
for n in NAMES:
    im = Image.open(os.path.join(SRC, n)).convert('RGBA')
    a = np.array(im)
    op = a[..., 3] > 0
    ys, xs = np.where(op)
    frames.append(im.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)))
    print(n, im.size, 'content', frames[-1].size)

cw = max(f.width for f in frames) + PAD * 2
ch = max(f.height for f in frames) + PAD * 2
ax = cw / 2.0
# 与卡卡西其它动作条一致：脚底落在 anchor[1]，即单元格底部向上 PAD 像素处
root_y = ch - PAD
strip = Image.new('RGBA', (cw * len(frames), ch), (0, 0, 0, 0))
for i, f in enumerate(frames):
    dx = int(round(ax - f.width / 2.0))
    dy = root_y - f.height
    strip.alpha_composite(f, (i * cw + dx, dy))
strip.save(os.path.join(OUT, 'kakashi_hurt.png'))
meta = {'w': cw, 'h': ch, 'n': len(frames), 'fps': round(1000.0 / (sum(DURS) / len(DURS)), 2),
        'durs': DURS, 'dir': 'units', 'anchor': [ax, root_y], 'ch': max(f.height for f in frames)}
json.dump(meta, open(os.path.join(OUT, 'kakashi_hurt.json'), 'w', encoding='utf-8'))
print('kakashi_hurt', cw, 'x', ch, 'n', len(frames), meta)
