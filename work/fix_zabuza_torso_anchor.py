# -*- coding: utf-8 -*-
"""再不斩躯干中心锚点修正。

问题：再不斩的「斩首大刀」在贴图里占很大面积，原 raw_canvas 自动锚点取的是
所有不透明像素包围盒的中心 x，导致大刀把 anchor 拉偏，人物在格子上明显偏离中心。

方案：逐帧检测角色暖色像素（皮肤/褐色背心/绑带等，R > G 且 R > B+12，自动排除
蓝灰色大刀与蓝色裤子/水花），取其 x 中位数作为该帧的「躯干中心」；保留原脚底
anchor y 不变。写入每帧 anchors（逐帧 [x, y]）并把整体 anchor 的 x 更新为各帧
躯干中心的均值，供 battle.js drawUnitSprite / drawDeaths 使用。
"""
import os
import json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNITS = os.path.join(ROOT, 'assets', 'img', 'units')
STRIPS = ['zabuza_idle', 'zabuza_move', 'zabuza_attack', 'zabuza_hurt',
          'zabuza_dragon', 'zabuza_clone_cast', 'zabuza_prison', 'zabuza_mist']


def torso_x(frame):
    px = frame.load()
    w, h = frame.size
    xs = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 40 and r > 90 and r >= g and r > b + 12:
                xs.append(x)
    if not xs:
        return None
    xs.sort()
    return xs[len(xs) // 2]


def main():
    for name in STRIPS:
        jp = os.path.join(UNITS, name + '.json')
        pp = os.path.join(UNITS, name + '.png')
        meta = json.load(open(jp, encoding='utf-8'))
        im = Image.open(pp).convert('RGBA')
        w, h, n = meta['w'], meta['h'], meta['n']
        assert im.width == w * n and im.height == h, (name, im.size, meta)
        old = meta.get('anchor') or [w / 2, h]
        ay = old[1]
        xs = []
        for i in range(n):
            fr = im.crop((i * w, 0, (i + 1) * w, h))
            x = torso_x(fr)
            xs.append(x if x is not None else old[0])
        anchors = [[float(x), float(ay)] for x in xs]
        meta['anchors'] = anchors
        meta['anchor'] = [round(sum(xs) / len(xs), 2), float(ay)]
        with open(jp, 'w', encoding='utf-8') as f:
            json.dump(meta, f, ensure_ascii=False)
        print('%-20s old_x=%s -> torso anchors=%s (strip anchor x=%s)' % (
            name, old[0], [a[0] for a in anchors], meta['anchor'][0]))


if __name__ == '__main__':
    main()
    print('done; run python tools/gen_assetmeta.py next')
