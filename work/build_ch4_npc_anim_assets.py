# -*- coding: utf-8 -*-
"""第四章 NPC 待机动作条：玄间（玄间.gif）与卡卡西待机2（待机2.gif）2026-12-23。

来源（D:/BaiduNetdiskDownload/忍界战旗素材/卡卡西/，透明底 GIF，原画布原像素不缩放）：
  - 玄间.gif  27×72 4 帧 170ms/帧 → genma_idle（anchor 底边中点 [13.5,72]，ch 70）
  - 待机2.gif 22×61 4 帧 150ms/帧 → kakashi_idle2（anchor 底边中点 [11,61]，ch 60）
输出到 assets/img/units 并写 json meta（dir units）。

用法：py -3 work/build_ch4_npc_anim_assets.py
"""
import os
import json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img', 'units')
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/卡卡西'
os.makedirs(OUT, exist_ok=True)

ITEMS = [
    ('genma_idle', '玄间.gif', 70, '卡卡西/玄间.gif（第四章主考官不知火玄间待机）'),
    ('kakashi_idle2', '待机2.gif', 60, '卡卡西/待机2.gif（第四章卡卡西登场待机2）'),
]


def main():
    for name, fn, ch, src_desc in ITEMS:
        im = Image.open(os.path.join(SRC, fn))
        frames = []
        for i in range(im.n_frames):
            im.seek(i)
            fr = im.convert('RGBA')
            px = fr.load()
            w, h = fr.size
            for y in range(h):
                for x in range(w):
                    r, g, b, a = px[x, y]
                    if a < 8:
                        px[x, y] = (0, 0, 0, 0)
            frames.append(fr)
        w, h = frames[0].size
        strip = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
        for i, fr in enumerate(frames):
            strip.paste(fr, (i * w, 0))
        strip.save(os.path.join(OUT, name + '.png'))
        durs = []
        for i in range(im.n_frames):
            im.seek(i)
            durs.append(int(im.info.get('duration') or 150))
        total = sum(durs)
        meta = {
            'w': w, 'h': h, 'n': len(frames),
            'fps': round(1000.0 / (total / len(frames)), 2),
            'durs': durs, 'durTotal': total, 'dir': 'units',
            'anchor': [w / 2.0, float(h)], 'ch': ch,
            'source': src_desc,
        }
        json.dump(meta, open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
        print('%-16s %dx%d n=%d durs=%s anchor=%s ch=%d' % (name, w, h, len(frames), durs, meta['anchor'], ch))


if __name__ == '__main__':
    main()
