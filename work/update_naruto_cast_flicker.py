# -*- coding: utf-8 -*-
"""鸣人结印动作白边闪烁：把原 4 帧结印条的最后两帧再追加一遍 → 0,1,2,3,2,3。

用户要求「鸣人的结印动作最后两帧循环播放两次，实现白边闪烁的效果」：
原第 4 帧（索引 3）带白色描边发光；扩展为 6 帧后播放顺序为 0,1,2,3,2,3，
带白边的帧 3 出现两次，中间隔一帧普通帧 2，形成闪烁。影子分身结印使用同一动作条，
一并同步。可重复运行（已扩展则跳过）。
"""
import os
import json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNITS = os.path.join(ROOT, 'assets', 'img', 'units')
TARGETS = ['naruto_cast', 'naruto_clone_cast']


def extend(name, base_png, base_meta):
    png_p = os.path.join(UNITS, name + '.png')
    json_p = os.path.join(UNITS, name + '.json')
    meta = json.load(open(json_p, encoding='utf-8'))
    w, h, n = meta['w'], meta['h'], meta['n']
    assert w == base_meta['w'] and h == base_meta['h'] and n == base_meta['n'], (name, 'geometry mismatch')
    if n == 6:
        # 已扩展：校验确实是 0,1,2,3,2,3
        im = Image.open(png_p).convert('RGBA')
        assert im.width == w * 6 and im.height == h
        f = lambda i: im.crop((i * w, 0, (i + 1) * w, h)).tobytes()
        assert f(4) == f(2) and f(5) == f(3), name + ': frames 4/5 not duplicates of 2/3'
        print(name, 'already 6 frames (0,1,2,3,2,3), skip')
        return
    assert n == 4, (name, 'expected 4-frame source, got', n)
    src = Image.open(base_png).convert('RGBA')
    assert src.width == w * 4 and src.height == h
    out = Image.new('RGBA', (w * 6, h), (0, 0, 0, 0))
    for i in range(4):
        out.paste(src.crop((i * w, 0, (i + 1) * w, h)), (i * w, 0))
    # 最后两帧再循环一次：0,1,2,3,2,3
    for j, s in enumerate((2, 3)):
        out.paste(src.crop((s * w, 0, (s + 1) * w, h)), ((4 + j) * w, 0))
    out.save(png_p)
    durs = list(meta['durs']) + list(meta['durs'][-2:])
    meta['n'] = 6
    meta['durs'] = durs
    meta['fps'] = round(1000 * 6 / sum(durs), 2)
    with open(json_p, 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False)
    print(name, 'extended -> 6 frames, durs', durs, 'fps', meta['fps'])


if __name__ == '__main__':
    src_meta = json.load(open(os.path.join(UNITS, 'naruto_cast.json'), encoding='utf-8'))
    src_im = Image.open(os.path.join(UNITS, 'naruto_cast.png')).convert('RGBA')
    w, h = src_meta['w'], src_meta['h']
    if src_meta['n'] == 6:
        # 已扩展过：取前 4 帧作为基准，仍校验 clone 的 4→6 扩展
        base_im = src_im.crop((0, 0, w * 4, h))
        base_meta = dict(src_meta, n=4, durs=src_meta['durs'][:4])
    else:
        base_im = src_im
        base_meta = src_meta
    tmp_png = os.path.join(ROOT, '_tmp', '_naruto_cast_base4.png')
    os.makedirs(os.path.dirname(tmp_png), exist_ok=True)
    base_im.save(tmp_png)
    for t in TARGETS:
        extend(t, tmp_png, base_meta)
    print('done; run python tools/gen_assetmeta.py next')
