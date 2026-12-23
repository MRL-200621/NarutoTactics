# -*- coding: utf-8 -*-
"""佐助皮肤「黑装束」·奥义「千鸟」两段融合动画导入（2026-12-23 用户补充素材）。

来源（D:/BaiduNetdiskDownload/忍界战旗素材/佐助/，均为绿幕 (0,153,0) 背景，原像素不缩放、保留 GIF 原画布）：
  - `千鸟蓄力[黑装束].gif`  177×117 64 帧 30ms（1920ms）→ `sasuke_black_seal`
      * 2026-12-23 修正：素材本身朝向与游戏一致，不再水平镜像（此前镜像导致蓄力动作左右反向）；
      * 人物站位于源画布 x=78..103、脚底 y=89，脚底中心 x = 90.5 → anchor [90.5, 89]；
      * 人物高 43px（原像素，游戏 scale 2.0）→ ch=86。
  - `千鸟终结[黑装束].gif`  212×121 29 帧 30ms（870ms）→ `sasuke_black_chidori_finish`
      * 与原色 `千鸟终结.gif`（205×115）内容完全一致、整体平移 (+5, +6)：末帧轮廓对齐 IoU=1.0；
      * 原色 anchor [110,78] 同步平移 → anchor [115, 84]（x=闪电冲击点，y=脚底基线）；
      * 帧 0 躯干相对冲击点偏移与原色一致（-82, -5），battle.js 以 anchor 相对偏移反推落点。

不覆盖原色 `sasuke_seal` / `sasuke_chidori_finish`。

用法：py -3 work/build_sasuke_black_chidori_assets.py
"""
import os
import json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img', 'units')
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/佐助'
os.makedirs(OUT, exist_ok=True)


def read_gif(path):
    im = Image.open(path)
    frames, durs = [], []
    for i in range(im.n_frames):
        im.seek(i)
        durs.append(int(im.info.get('duration') or 30))
        frames.append(im.convert('RGBA'))
    return frames, durs


def key_green(fr):
    """抠除绿幕背景并去除边缘绿溢色 -> RGBA 透明底帧。"""
    out = fr.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 40:
                px[x, y] = (0, 0, 0, 0)
                continue
            dom = g - max(r, b)
            if dom > 8 and g > 50:
                if dom > 35 or max(r, b) < 70:
                    px[x, y] = (0, 0, 0, 0)
                else:
                    na = int(a * max(0.0, 1.0 - dom / 70.0))
                    px[x, y] = (r, min(g, max(r, b)), b, na)
    return out


def count_green(frames):
    remain = 0
    for fr in frames:
        for r, g, b, a in fr.getdata():
            if a > 20 and g > max(r, b) + 12 and g > 60:
                remain += 1
    return remain


def save_strip(name, frames, durs, meta_extra=None):
    w, h = frames[0].size
    strip = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        assert fr.size == (w, h)
        strip.paste(fr, (i * w, 0))
    strip.save(os.path.join(OUT, name + '.png'))
    total = sum(durs)
    meta = {
        'w': w, 'h': h, 'n': len(frames),
        'fps': round(1000.0 / (total / len(frames)), 2),
        'durs': durs, 'durTotal': total, 'dir': 'units',
    }
    if meta_extra:
        meta.update(meta_extra)
    with open(os.path.join(OUT, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False)
    print('%-26s %dx%d n=%d total=%dms fps=%s %s' % (
        name, w, h, len(frames), total, meta['fps'], meta_extra or {}))
    return meta


def main():
    # 1) 千鸟蓄力[黑装束].gif -> sasuke_black_seal（绿幕抠除；不镜像，保持素材原朝向）
    raw, sdurs = read_gif(os.path.join(SRC, '千鸟蓄力[黑装束].gif'))
    assert len(raw) == 64 and raw[0].size == (177, 117), (len(raw), raw[0].size)
    keyed = [key_green(fr) for fr in raw]
    remain = count_green(keyed)
    assert remain == 0, 'seal green keying left %d green-dominant pixels' % remain
    save_strip('sasuke_black_seal', keyed, sdurs, {
        'source': '佐助/千鸟蓄力[黑装束].gif（已抠除绿幕背景，保持素材原朝向）',
        'anchor': [90.5, 89.0],   # 源画布人物脚底中心（x=90.5, y=89 脚底基线）
        'ch': 86,                 # 人物主体高度 43px × scale 2（信息/HUD 用）
    })

    # 2) 千鸟终结[黑装束].gif -> sasuke_black_chidori_finish（绿幕抠除）
    raw, fdurs = read_gif(os.path.join(SRC, '千鸟终结[黑装束].gif'))
    assert len(raw) == 29 and raw[0].size == (212, 121), (len(raw), raw[0].size)
    keyed = [key_green(fr) for fr in raw]
    remain = count_green(keyed)
    assert remain == 0, 'finish green keying left %d green-dominant pixels' % remain
    # 与原色动作条校验几何平移关系：末帧轮廓与原色平移 (+5,+6) 后完全重合
    old = Image.open(os.path.join(OUT, 'sasuke_chidori_finish.png')).convert('RGBA')
    ow, oh = 205, 115
    old_last = old.crop((28 * ow, 0, 29 * ow, oh))
    a = old_last.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    bimg = keyed[-1].getchannel('A').point(lambda v: 255 if v > 40 else 0)
    import numpy as _np
    am = _np.array(a) > 0
    bm = _np.array(bimg) > 0
    shifted = _np.zeros_like(am)
    ys, xs = _np.where(bm)
    nx, ny = xs - 5, ys - 6
    ok = (nx >= 0) & (nx < ow) & (ny >= 0) & (ny < oh)
    shifted[ny[ok], nx[ok]] = True
    iou = (shifted & am).sum() / max(1, (shifted | am).sum())
    assert iou > 0.999, 'black finish silhouette is not the color finish shifted by (+5,+6): IoU=%s' % iou
    print('  finish silhouette vs color (+5,+6 shift) IoU=%.4f' % iou)
    save_strip('sasuke_black_chidori_finish', keyed, fdurs, {
        'source': '佐助/千鸟终结[黑装束].gif（已抠除绿幕背景）',
        'anchor': [115.0, 84.0],  # 原色 anchor [110,78] + 整体平移 (5,6)
        'ch': 86,
    })
    print('done ->', OUT, '; run python tools/gen_assetmeta.py next')


if __name__ == '__main__':
    main()
