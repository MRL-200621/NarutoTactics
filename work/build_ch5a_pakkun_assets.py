# -*- coding: utf-8 -*-
"""第五章前篇：帕克立绘/头像导入（用户提供 IMG_1972.png；沿用统一 480×480 渐变底立绘 + 160×160 头像规格）。"""
import os, sys
sys.path.insert(0, 'D:/NarutoTactics/work')
import build_npc_assets as npc
from PIL import Image

ROOT = 'D:/NarutoTactics'
SRC = 'C:/Users/98036/Downloads/IMG_1972.png'
OUT = os.path.join(ROOT, 'assets', 'img')
cut = npc.tight(Image.open(SRC).convert('RGBA'))
bg, fg, (x, y) = npc.normalize_portrait(cut)
bg.save(os.path.join(OUT, 'portraits', 'pakkun.png'))
# 手动头部裁切框（480 合成画布坐标）：包含双耳/护额/面部
asz, hsz = npc.save_avatar_from_cut('pakkun', cut, (x, y, fg.width, fg.height), 380, 420, 462, 480, (95, 30, 395, 330))
print('pakkun portrait 480x480 + avatar', asz, hsz)
fp = os.path.join(OUT, 'portraits', 'pakkun_test.png')
if os.path.exists(fp): os.remove(fp)
fa = os.path.join(OUT, 'avatars', 'pakkun_test.png')
if os.path.exists(fa): os.remove(fa)
