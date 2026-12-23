# -*- coding: utf-8 -*-
"""佐助·奥义「千鸟」人物与特效融合版素材导入（2026-12-22 用户手动融合）。

来源（用户提供的素材目录）：
  - `D:/BaiduNetdiskDownload/忍界战旗素材/佐助/结印.gif`       → `sasuke_seal`（6 帧，26×43，透明底）
  - `D:/BaiduNetdiskDownload/忍界战旗素材/佐助/千鸟终结.gif`   → `sasuke_chidori_finish`（29 帧，205×115，绿幕需抠除）

千鸟终结.gif 的绿幕背景为 (0,153,0) 及其抗锯齿过渡色；这里按「绿色主导」阈值
（G 明显高于 max(R,B)）逐像素抠除，并对少量半透明边缘像素去绿溢色。
两段都保留原始 GIF 画布尺寸（不裁切不缩放），脚底/冲击点对齐信息写入 JSON meta：
  - sasuke_seal：无 anchor（默认画布底边中点为脚底，与 sasuke_idle 画布对齐一致）；
  - sasuke_chidori_finish：anchor = [110, 78]（x 为闪电冲击点，y 为佐助脚底基线，源像素坐标），
    battle.js 把该点对齐到敌人格中心，GIF 自带的冲刺位移会从敌人身前约 2.6 格处冲入命中。

用法：py -3 work/build_sasuke_chidori_assets.py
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
                px[x, y] = (r, g, b, 0)
                continue
            dom = g - max(r, b)
            if dom > 8 and g > 50:
                if dom > 35 or max(r, b) < 70:
                    # 纯绿幕 / 强绿过渡：移除
                    px[x, y] = (0, 0, 0, 0)
                else:
                    # 弱绿过渡：按绿色占比降低不透明度并去绿溢色
                    na = int(a * max(0.0, 1.0 - dom / 70.0))
                    px[x, y] = (r, min(g, max(r, b)), b, na)
    return out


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
    print('%-22s %dx%d n=%d total=%dms fps=%s %s' % (
        name, w, h, len(frames), total, meta['fps'], meta_extra or ''))
    return meta


def main():
    # 1) 结印.gif -> sasuke_seal（洋红透明底，直接用 RGBA；原始 26×43 画布）
    seal, sdurs = read_gif(os.path.join(SRC, '结印.gif'))
    # 清理全透明像素残留的洋红 RGB，避免缩放/合成时出现色边
    for fr in seal:
        px = fr.load()
        for y in range(fr.height):
            for x in range(fr.width):
                r, g, b, a = px[x, y]
                if a < 8:
                    px[x, y] = (0, 0, 0, 0)
    save_strip('sasuke_seal', seal, sdurs, {'source': '佐助/结印.gif'})

    # 2) 千鸟终结.gif -> sasuke_chidori_finish（绿幕抠图，原始 205×115 画布，29 帧）
    raw, fdurs = read_gif(os.path.join(SRC, '千鸟终结.gif'))
    keyed = [key_green(fr) for fr in raw]
    # 去绿效果自检：统计仍为绿色主导的像素
    remain = 0
    for fr in keyed:
        for r, g, b, a in fr.getdata():
            if a > 20 and g > max(r, b) + 12 and g > 60:
                remain += 1
    assert remain == 0, 'green keying left %d green-dominant pixels' % remain
    save_strip('sasuke_chidori_finish', keyed, fdurs, {
        'source': '佐助/千鸟终结.gif（已抠除绿幕背景）',
        'anchor': [110.0, 78.0],   # x=闪电冲击点（敌人格中心）；y=佐助脚底基线（源像素 y=78，降低高度使脚落在格子上）
        'ch': 86,                  # 角色主体高度（信息/HUD 用）
    })
    print('done ->', OUT, '; run python tools/gen_assetmeta.py next')


if __name__ == '__main__':
    main()
