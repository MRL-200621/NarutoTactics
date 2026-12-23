# -*- coding: utf-8 -*-
"""第四章新增立绘 / 头像：黑装束佐助（图一）与两名暗部属下（剧情NPC 立绘）。

- portraits/{key}.png 480×480（沿用项目紫渐变底 + 统一人物占幅 380×420、底边 y=462）
- avatars/{key}.png   160×160（从归一化立绘裁头部）
输出到 assets/img/portraits 与 assets/img/avatars。

用法：py -3 work/build_ch4_portraits.py
"""
import os
import sys
from PIL import Image, ImageDraw

ROOT = 'D:/NarutoTactics'
sys.path.insert(0, os.path.join(ROOT, 'work'))
import build_npc_assets as npc

OUT = os.path.join(ROOT, 'assets', 'img')
INSPECT = os.path.join(ROOT, '_tmp', 'ch4_inspect')
os.makedirs(INSPECT, exist_ok=True)

# key -> (source path, display name, manual head crop box on 480 composite or None)
ITEMS = [
    ('sasuke_black', 'D:/BaiduNetdiskDownload/忍界战旗素材/中忍考试佐助/宇智波佐助[黑装束].png', '宇智波佐助（黑装束）', (118, 42, 362, 286)),
    ('anbu1', 'D:/BaiduNetdiskDownload/忍界战旗素材/剧情NPC/暗部·1 (1).png', '暗部·1', (150, 44, 360, 254)),
    ('anbu2', 'D:/BaiduNetdiskDownload/忍界战旗素材/剧情NPC/暗部·1 (2).png', '暗部·2', (156, 40, 352, 236)),
]


def main():
    sheet = Image.new('RGB', (4 * 260, len(ITEMS) * 280), (20, 20, 30))
    d = ImageDraw.Draw(sheet)
    for i, (key, src, name, manual) in enumerate(ITEMS):
        im = Image.open(src).convert('RGBA')
        t = npc.tight(im)
        w, h = t.size
        k = min(380.0 / w, 420.0 / h)
        nw, nh = max(1, int(round(w * k))), max(1, int(round(h * k)))
        bg, fg, (x, y) = npc.normalize_portrait(t)
        bg.save(os.path.join(OUT, 'portraits', key + '.png'))
        asz, hsz = npc.save_avatar_from_cut(key, t, (x, y, nw, nh), 380, 420, 462, 480, manual)
        print('%-13s src %s tight %s -> fg %s at (%d,%d) avatar crop %s' % (key, im.size, (w, h), fg.size, x, y, asz))
        p = Image.open(os.path.join(OUT, 'portraits', key + '.png')).convert('RGB').resize((240, 240), Image.LANCZOS)
        av = Image.open(os.path.join(OUT, 'avatars', key + '.png')).convert('RGB').resize((110, 110), Image.LANCZOS)
        px, py = (i % 4) * 260 + 5, (i // 4) * 280 + 5
        sheet.paste(p, (px, py))
        sheet.paste(av, (px + 120, py + 120))
        d.text((px + 4, py + 246), key, fill=(255, 235, 160))
    sheet.save(os.path.join(INSPECT, 'ch4_portraits_preview.png'))
    print('preview ->', os.path.join(INSPECT, 'ch4_portraits_preview.png'))


if __name__ == '__main__':
    main()
