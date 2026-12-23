# -*- coding: utf-8 -*-
"""第三章预选赛：药师兜立绘 / 头像。

来源：D:/BaiduNetdiskDownload/忍界战旗素材/剧情NPC/药师兜.png（新增的剧情 NPC 立绘，360x480 RGBA 已带透明通道）
处理沿用 work/build_npc_assets.py 的归一化方案：
  * 紧裁切 → 缩放进 480x480 画布中央 380x420 区间（底边 y=462、水平居中、统一紫色渐变底）
  * 头像从归一化立绘的头部裁切，再缩放进 160x160 同款渐变底
覆盖旧的 chibi 风 portraits/kabuto.png，并新增 avatars/kabuto.png（对话头像）。
"""
import os, sys

from PIL import Image, ImageDraw

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/剧情NPC/药师兜.png'
OUT = os.path.join(ROOT, 'assets', 'img')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_npc_assets import gradient, tight, normalize_portrait  # noqa: E402

# 归一化 480 画布上的人工头部裁切框 (x0,y0,x1,y1)：额头上方留白 ~ 到下巴下方
HEAD_BOX = (173, 60, 307, 194)


def main():
    im = Image.open(SRC).convert('RGBA')
    cut = tight(im)
    bg, fg, (x, y) = normalize_portrait(cut)
    os.makedirs(os.path.join(OUT, 'portraits'), exist_ok=True)
    os.makedirs(os.path.join(OUT, 'avatars'), exist_ok=True)
    bg.save(os.path.join(OUT, 'portraits', 'kabuto.png'))

    head = bg.crop(HEAD_BOX)
    side = 160
    abg = gradient(side, (24, 20, 46), (48, 32, 70))
    margin = 3
    bw = side - margin * 2
    r = min(bw / float(head.width), bw / float(head.height))
    hg = head.resize((max(1, int(round(head.width * r))), max(1, int(round(head.height * r)))), Image.LANCZOS)
    abg.alpha_composite(hg, ((side - hg.width) // 2, (side - hg.height) // 2))
    abg.save(os.path.join(OUT, 'avatars', 'kabuto.png'))

    # 对照预览：新立绘 / 新头像 / 战场用的旧 chibi 精灵（后者保留，不参与对话）
    sheet = Image.new('RGB', (640, 260), (20, 20, 30))
    d = ImageDraw.Draw(sheet)
    p = bg.convert('RGB'); p.thumbnail((230, 230), Image.LANCZOS)
    sheet.paste(p, (8, 8))
    a = abg.convert('RGB'); a.thumbnail((160, 160), Image.LANCZOS)
    sheet.paste(a, (250, 8))
    unit = Image.open(os.path.join(OUT, 'units', 'kabuto.png')).convert('RGB')
    unit.thumbnail((230, 230), Image.LANCZOS)
    sheet.paste(unit, (420, 8))
    d.text((10, 240), 'portraits/kabuto.png', fill=(255, 255, 180))
    d.text((252, 240), 'avatars/kabuto.png', fill=(255, 255, 180))
    d.text((422, 240), 'units/kabuto.png (unchanged)', fill=(255, 255, 180))
    os.makedirs(os.path.join(ROOT, '_tmp', 'npc_inspect'), exist_ok=True)
    sheet.save(os.path.join(ROOT, '_tmp', 'npc_inspect', 'kabuto_preview.png'))
    print('cutout', cut.size, 'foreground', fg.size, 'at', (x, y), 'head', head.size)


if __name__ == '__main__':
    main()
