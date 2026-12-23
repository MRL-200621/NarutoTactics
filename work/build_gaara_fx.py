# -*- coding: utf-8 -*-
"""Extract Gaara sand FX strips from the user's sheet + ult GIF (green-screen keyed), copy Forge sand tile."""
import os, json, shutil
from PIL import Image
import numpy as np

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/我爱罗'
FXDIR = os.path.join(ROOT, 'assets', 'img', 'fx')
os.makedirs(FXDIR, exist_ok=True)
BG = np.array([0, 128, 0])


def key_crop(arr, box):
    x0, y0, x1, y1 = box
    sub = arr[y0:y1, x0:x1]
    m = np.abs(sub - BG).max(axis=2) > 22
    out = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    out[..., :3] = np.where(m[..., None], sub, 0)
    out[..., 3] = np.where(m, 255, 0)
    im = Image.fromarray(out, 'RGBA')
    bb = im.getchannel('A').getbbox()
    return im.crop(bb) if bb else im


def make_fx_from_crops(crops, name, durs, align='bottom', pad=2, source=''):
    """crops: list of RGBA PIL crops. Canvas = max width/height+pad; centered horizontally; bottom or center vertically."""
    W = max(c.width for c in crops) + pad * 2
    H = max(c.height for c in crops) + pad * 2
    strip = Image.new('RGBA', (W * len(crops), H), (0, 0, 0, 0))
    for i, c in enumerate(crops):
        dx = (W - c.width) // 2
        dy = (H - c.height) if align == 'bottom' else (H - c.height) // 2
        strip.paste(c, (i * W + dx, dy))
    strip.save(os.path.join(FXDIR, name + '.png'))
    meta = {
        'w': W, 'h': H, 'n': len(crops), 'fps': round(1000.0 / (sum(durs) / len(durs)), 2),
        'durs': [int(d) for d in durs], 'dir': 'fx', 'durTotal': int(sum(durs)), 'source': source,
    }
    json.dump(meta, open(os.path.join(FXDIR, name + '.json'), 'w', encoding='utf-8'))
    print(name, meta, 'frame sizes', [(c.width, c.height) for c in crops])


arr = np.array(Image.open(SRC + '/我爱罗常态.png').convert('RGB')).astype(int)

# 1) 砂缚柩：Skill Effect 升起的沙柱/沙球（10 帧）
coffin_boxes = [(17, 696, 67, 715), (69, 706, 120, 717), (134, 689, 232, 718), (249, 664, 341, 719), (357, 654, 449, 718),
                (465, 634, 550, 718), (562, 631, 648, 718), (662, 632, 744, 718), (768, 631, 846, 718), (871, 635, 946, 719)]
make_fx_from_crops([key_crop(arr, b) for b in coffin_boxes], 'fx_sand_coffin',
                   [60, 60, 70, 70, 80, 80, 90, 100, 110, 130], 'bottom', 2, 'user-sheet:gaara/skill-effect')

# 2) 砂缚柩第三回合：Skill Effect 2（3 帧沙球升起 + 6 帧碎裂/沙爆）
crush_boxes = [(19, 852, 91, 955), (110, 833, 181, 955), (198, 832, 272, 954),
               (21, 1021, 91, 1104), (121, 1014, 220, 1124), (256, 1002, 383, 1137),
               (406, 981, 563, 1156), (594, 975, 716, 1155), (738, 975, 803, 1156)]
make_fx_from_crops([key_crop(arr, b) for b in crush_boxes], 'fx_sand_crush',
                   [110, 110, 120, 50, 50, 60, 75, 95, 120], 'bottom', 3, 'user-sheet:gaara/skill-effect2')

# 3) 沙爆（Skill Effect 2 碎裂段，供守鹤之盾破碎等使用）
burst_boxes = [(121, 1014, 220, 1124), (256, 1002, 383, 1137), (406, 981, 563, 1156),
               (594, 975, 716, 1155), (738, 975, 803, 1156)]
make_fx_from_crops([key_crop(arr, b) for b in burst_boxes], 'fx_sand_burst',
                   [50, 55, 65, 85, 110], 'bottom', 3, 'user-sheet:gaara/skill-effect2-burst')

# 4) 守鹤之盾生成动画（Skill2 Effect 8 帧）
shield_boxes = [(5, 1297, 80, 1317), (93, 1284, 179, 1319), (197, 1254, 300, 1328), (319, 1238, 419, 1331),
                (442, 1229, 546, 1334), (569, 1228, 669, 1330), (694, 1225, 799, 1328), (817, 1225, 961, 1333)]
make_fx_from_crops([key_crop(arr, b) for b in shield_boxes], 'fx_sand_shield',
                   [70, 70, 70, 70, 70, 80, 90, 100], 'bottom', 2, 'user-sheet:gaara/skill2-effect')

# 5) 守鹤之盾成品（v2：整体 2x 最近邻放大 → 两人高 242px，仍只占上下两格）
#    原 final big frame 162x121；2x → 324x242；上/下半仍以 64px 原缝（缩放后 128px）拼合，
#    锚点：上半 image 底边在 anchor 下 7px（anchor_y=121），下半 image 顶边在 anchor 上 57px（anchor_y=57），
#    使拼缝落在上格基线 +7px 处（截图中无缝拼成完整守鹤沙像）。
full = key_crop(arr, (804, 1355, 966, 1476))
print('shield full size', full.size)
full2 = full.resize((full.width * 2, full.height * 2), Image.NEAREST)
W2, H2 = full2.size
split2 = 128  # top height after 2x
top = full2.crop((0, 0, W2, split2))
bot = full2.crop((0, split2, W2, H2))
for nm, im, h, anchor_y in [('fx_shukaku_shield_a', top, split2, split2 - 7), ('fx_shukaku_shield_b', bot, H2 - split2, 57)]:
    im.save(os.path.join(FXDIR, nm + '.png'))
    meta = {'w': W2, 'h': h, 'n': 1, 'fps': 1, 'dir': 'fx', 'anchor': [round(W2 / 2.0, 1), anchor_y], 'ch': int(h),
            'source': 'user-sheet:gaara/skill2-effect-final (2x NEAREST, two-character tall)'}
    json.dump(meta, open(os.path.join(FXDIR, nm + '.json'), 'w', encoding='utf-8'))
    print(nm, meta, im.size)

# 6) 奥义 沙暴送葬 特效（用户单独 GIF，20 帧 50ms）
gif = Image.open(SRC + '/奥义特效.gif')
frames = []
gif_durs = []
for i in range(gif.n_frames):
    gif.seek(i)
    fr = gif.convert('RGBA')
    frames.append(fr)
    gif_durs.append(gif.info.get('duration', 50) or 50)
# union bbox with alpha>10
bbox = None
for fr in frames:
    a = np.array(fr)[..., 3]
    ys, xs = np.where(a > 10)
    if len(xs) == 0:
        continue
    b = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
    if bbox is None:
        bbox = b
    else:
        bbox = [min(bbox[0], b[0]), min(bbox[1], b[1]), max(bbox[2], b[2]), max(bbox[3], b[3])]
pad = 3
W0, H0 = frames[0].size
bx0 = max(0, bbox[0] - pad); by0 = max(0, bbox[1] - pad)
bx1 = min(W0, bbox[2] + pad); by1 = min(H0, bbox[3] + pad)
frames = [fr.crop((bx0, by0, bx1, by1)) for fr in frames]
make_fx_from_crops(frames, 'fx_sand_burial', gif_durs, 'bottom', 0, 'user-gif:gaara/奥义特效.gif (cropped union 76..443)')
# note make_fx_from_crops does tight? no, frames already same size; paste centered fine (same size)

# 7) Forge sand tile
shutil.copy2(os.path.join(ROOT, 'tools', 'fx_jobs', 'sand_tile', 'out', 'fx_sand_tile.png'), os.path.join(FXDIR, 'fx_sand_tile.png'))
shutil.copy2(os.path.join(ROOT, 'tools', 'fx_jobs', 'sand_tile', 'out', 'fx_sand_tile.json'), os.path.join(FXDIR, 'fx_sand_tile.json'))
print('fx_sand_tile copied')
