# -*- coding: utf-8 -*-
"""我爱罗·沙球形态动作条导入（第四章 正式赛 · 球.png）2026-12-23。

来源：`D:/BaiduNetdiskDownload/忍界战旗素材/我爱罗/球.png`（1326×1064，绿幕 (0,128,0)）。
按左侧标签分为四行动作（列投影自动找出每帧）：
  变身 12 帧（小站立→沙流缠绕→沙球成形）、待机 5 帧（沙球循环）、攻击 11 帧（两行 7+4，沙刺向右）、解除 10 帧（沙球旋散→露出半尾兽化身躯）。
处理：绿幕抠除、原像素不缩放；逐帧以「底部沙座/脚底中心」为锚点对齐（避免攻击帧右侧沙刺把包围盒中心带偏），
拼成统一基准线的横条并写入 anchor/ch 元数据到 assets/img/units。

用法：py -3 work/build_gaara_ball_assets.py
"""
import os
import json
from PIL import Image
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img', 'units')
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/我爱罗/球.png'
WORK = os.path.join(ROOT, 'work', 'gaara_ball')
os.makedirs(OUT, exist_ok=True)
os.makedirs(WORK, exist_ok=True)


def key_green(fr):
    """抠掉绿幕 (0,128,0) 及绿色边缘，返回 RGBA。"""
    a = np.array(fr.convert('RGBA')).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    dom = g - np.maximum(r, b)
    bg = (al < 40) | ((dom > 30) & (g > 70))
    soft = (~bg) & (dom > 8) & (g > 50)
    out = np.zeros_like(a)
    out[..., 0], out[..., 1], out[..., 2] = r, np.minimum(g, np.maximum(r, b)), b
    out[..., 3] = np.where(bg, 0, al)
    # 弱绿边缘：按绿色占比降低不透明度
    na = (al * np.clip(1.0 - dom / 70.0, 0, 1)).astype(int)
    out[..., 3] = np.where(soft, np.minimum(out[..., 3], na), out[..., 3])
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')


def find_runs_1d(arr, minlen=3):
    runs, i, n = [], 0, len(arr)
    while i < n:
        if arr[i]:
            j = i
            while j < n and arr[j]:
                j += 1
            if j - i >= minlen:
                runs.append((i, j))
            i = j
        else:
            i += 1
    return runs


def main():
    sheet = key_green(Image.open(SRC))
    arr = np.array(sheet)
    fg = arr[..., 3] > 40
    # 行带（忽略左侧文字？标签文字在 x<70 且是深色小字，先按整行投影找内容带，再按高度筛选）
    bands = [b for b in find_runs_1d(fg.any(axis=1), 3) if (b[1] - b[0]) > 55]
    assert len(bands) == 5, bands  # 变身(1) 待机(1) 攻击(2 行) 解除(1)
    print('bands:', bands)

    # 根据已知行位置选择带（按纵坐标匹配图片版式）
    def band_at(y):
        return min(bands, key=lambda b: abs((b[0] + b[1]) / 2 - y))

    def frames_in(band, x_min=0):
        y0, y1 = band
        sub = fg[y0:y1, x_min:]
        runs = find_runs_1d(sub.any(axis=0), 3)
        return [(x0 + x_min, y0, x1 + x_min, y1) for x0, x1 in runs if x1 - x0 >= 10]

    # 版式（根据 球.png 实测的 y 带中心）：变身 y40..141、待机 y229..330、攻击 y406..510 + y560..660、解除 y734..834
    tr_band = [b for b in bands if 30 <= b[0] <= 48][0]
    id_band = [b for b in bands if 220 <= b[0] <= 240][0]
    at1 = [b for b in bands if 398 <= b[0] <= 414][0]
    at2 = [b for b in bands if 552 <= b[0] <= 568][0]
    rl_band = [b for b in bands if 725 <= b[0] <= 742][0]
    boxes = {
        'transform': frames_in(tr_band),
        'idle': frames_in(id_band),
        'attack': frames_in(at1) + frames_in(at2),
        'release': frames_in(rl_band),
    }
    for k, v in boxes.items():
        print(k, len(v), [(b[0], b[2] - b[0]) for b in v])
    assert len(boxes['transform']) == 12 and len(boxes['idle']) == 5 and len(boxes['attack']) == 11 and len(boxes['release']) == 10

    DURS = {
        'transform': [80, 80, 80, 90, 90, 100, 100, 110, 110, 120, 120, 130],
        'idle': [140, 140, 140, 140, 160],
        'attack': [60, 60, 70, 70, 80, 80, 80, 70, 70, 70, 80],
        'release': [80, 80, 90, 90, 100, 100, 100, 110, 110, 130],
    }
    PREFIX = 'gaara_ball_'
    report = {}
    for kind, blist in boxes.items():
        crops = []
        for (bx0, by0, bx1, by1) in blist:
            # 在该框内紧裁实际像素
            sub = arr[by0:by1, bx0:bx1]
            m = sub[..., 3] > 40
            ys, xs = np.where(m)
            x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            fr = sheet.crop((bx0 + x0, by0 + y0, bx0 + x1, by0 + y1))
            fa = np.array(fr)
            fm = fa[..., 3] > 40
            h, w = fm.shape
            # 底部 24% 行作为沙座/脚底：取其水平中心为锚点 x，最底行为锚点 y
            r0 = max(0, h - max(4, int(round(h * 0.24))))
            by, bx = np.where(fm[r0:, :])
            cx = (bx.min() + bx.max() + 1) / 2.0 if len(bx) else w / 2.0
            crops.append({'img': fr, 'w': w, 'h': h, 'cx': cx, 'bottom': h})
        left = max(c['cx'] for c in crops)
        right = max(c['w'] - c['cx'] for c in crops)
        top = max(c['h'] for c in crops)
        W, H = int(np.ceil(left + right)), int(np.ceil(top))
        ax, ay = int(round(left)), H
        strip = Image.new('RGBA', (W * len(crops), H), (0, 0, 0, 0))
        for i, c in enumerate(crops):
            px = int(round(ax - c['cx']))
            py = ay - c['h']
            strip.paste(c['img'], (i * W + px, py))
        name = PREFIX + kind
        strip.save(os.path.join(OUT, name + '.png'))
        durs = DURS[kind]
        total = sum(durs)
        ch = {'transform': 88, 'idle': 90, 'attack': 92, 'release': 86}[kind]
        meta = {
            'w': W, 'h': H, 'n': len(crops), 'fps': round(1000.0 / (total / len(crops)), 2),
            'durs': durs, 'durTotal': total, 'dir': 'units', 'anchor': [float(ax), float(ay)], 'ch': ch,
            'source': '我爱罗/球.png（沙球形态 ' + kind + '，已抠除绿幕，底部沙座对齐）',
        }
        json.dump(meta, open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
        report[kind] = {'name': name, 'W': W, 'H': H, 'n': len(crops), 'anchor': [ax, ay], 'total': total, 'cx': [round(c['cx'], 2) for c in crops]}
        print('%-24s %dx%d n=%2d total=%4dms anchor=[%d,%d]' % (name, W, H, len(crops), total, ax, ay))
        # 对齐检查预览
        bg = Image.new('RGBA', strip.size, (32, 36, 52, 255))
        bg.alpha_composite(strip)
        bg.convert('RGB').save(os.path.join(WORK, name + '_preview.png'))
    json.dump(report, open(os.path.join(WORK, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('done ->', OUT)


if __name__ == '__main__':
    main()
