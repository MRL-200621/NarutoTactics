# -*- coding: utf-8 -*-
"""同步 2026-12-23 用户更新的剧情NPC立绘/头像：音忍（托斯·砧、萨克·镫）、我爱罗[尾兽化]、犬冢牙、油女志乃、药师兜。

沿用 work/build_npc_assets.py 的统一规格：portraits 480×480（紫渐变底，人物占幅 ≤380×420、底边 y=462），
avatars 160×160（从归一化立绘裁切头部，人工 HEAD_BOX 微调）。旧图备份到 work/npc_backup_20261223/。
注：`剧情NPC/` 目录中未找到 金·槌 的新立绘文件，故 kin 保持现有素材。

用法：py -3 work/update_npc_portraits_dec23.py
"""
import os
import sys
import shutil
from PIL import Image, ImageDraw

ROOT = 'D:/NarutoTactics'
sys.path.insert(0, os.path.join(ROOT, 'work'))
import build_npc_assets as npc

OUT = os.path.join(ROOT, 'assets', 'img')
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/剧情NPC'
BACKUP = os.path.join(ROOT, 'work', 'npc_backup_20261223')
INSPECT = os.path.join(ROOT, '_tmp', 'npc_update_inspect')

# key, filename, display name, manual head box on the 480 composite
ITEMS = [
    ('zaku', '萨克·镫.png', '萨克·镫', (135, 48, 355, 268)),
    ('dosu', '托斯·砧.png', '托斯·砧', (160, 42, 380, 262)),
    ('shino', '油女志乃.png', '油女志乃', (170, 42, 386, 258)),
    ('gaara_beast', '我爱罗[尾兽化].png', '我爱罗·尾兽化', (120, 46, 340, 266)),
    ('kiba', '犬冢牙.png', '犬冢牙', (140, 48, 360, 268)),
    ('kabuto', '药师兜.png', '药师兜', (150, 78, 340, 268)),
]


def main():
    os.makedirs(BACKUP, exist_ok=True)
    os.makedirs(INSPECT, exist_ok=True)
    sheet = Image.new('RGB', (4 * 260, len(ITEMS) * 270), (20, 20, 30))
    d = ImageDraw.Draw(sheet)
    for i, (key, fn, name, manual) in enumerate(ITEMS):
        for sub in ('portraits', 'avatars'):
            old = os.path.join(OUT, sub, key + '.png')
            bak = os.path.join(BACKUP, sub, key + '.png')
            os.makedirs(os.path.dirname(bak), exist_ok=True)
            if os.path.exists(old) and not os.path.exists(bak):
                shutil.copy2(old, bak)
        cut = npc.load_cutout(fn) if False else npc.load_cutout(os.path.join(SRC, fn))
        t = npc.tight(cut)
        w, h = t.size
        k = min(380.0 / w, 420.0 / h)
        nw, nh = max(1, int(round(w * k))), max(1, int(round(h * k)))
        bg, fg, (x, y) = npc.normalize_portrait(t)
        bg.save(os.path.join(OUT, 'portraits', key + '.png'))
        asz, hsz = npc.save_avatar_from_cut(key, t, (x, y, nw, nh), 380, 420, 462, 480, manual)
        print('%-12s %s tight %s -> fg %s at (%d,%d) avatar crop %s' % (key, fn, (w, h), fg.size, x, y, asz))
        p = Image.open(os.path.join(OUT, 'portraits', key + '.png')).convert('RGB').resize((240, 240), Image.LANCZOS)
        av = Image.open(os.path.join(OUT, 'avatars', key + '.png')).convert('RGB').resize((110, 110), Image.LANCZOS)
        px, py = (i % 4) * 260 + 5, (i // 4) * 270 + 5
        sheet.paste(p, (px, py))
        sheet.paste(av, (px + 120, py + 140))
        d.text((px + 4, py + 240), key, fill=(255, 235, 160))
    sheet.save(os.path.join(INSPECT, 'npc_update_preview.png'))
    print('preview ->', os.path.join(INSPECT, 'npc_update_preview.png'))


if __name__ == '__main__':
    main()
