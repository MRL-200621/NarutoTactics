# -*- coding: utf-8 -*-
"""统一全部奥义图特写规格（2026-12-23）。

规格：所有 `assets/img/cutins/*.png` 统一为 720×420 RGBA（特写框显示区域，1:1 绘制不缩放）；
      处理方式：裁掉透明外边距 → 按「cover」等比缩放（不改变宽高比）占满 720×420 → 以焦点为中心裁切，
      不使用变形拉伸。像素风素材用 NEAREST 放大，原本就做平滑处理的 cutin_sakura / cutin_raikiri 用 LANCZOS。
      原始文件备份在 work/cutins_original/（仅首次）。

用法：
  py -3 work/build_cutin_unified_assets.py            # 生成到 assets/img/cutins（覆盖）
  py -3 work/build_cutin_unified_assets.py --preview  # 只生成预览拼图到 work/cutins_unified_preview
"""
import os
import sys
import shutil
import glob
import json
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, 'assets', 'img', 'cutins')
BACKUP_DIR = os.path.join(ROOT, 'work', 'cutins_original')
PREVIEW_DIR = os.path.join(ROOT, 'work', 'cutins_unified_preview')
SPEC_W, SPEC_H = 720, 420
ALPHA_THR = 16
SMOOTH = {'cutin_sakura.png', 'cutin_raikiri.png'}

# 焦点（0..1，相对裁掉透明边后的内容 bbox）：默认居中；按目视微调，保证人物脸部/主体留在框内
FOCUS = {
    'cutin_chidori_black.png': (0.42, 0.50),
    'cutin_sharingan_black.png': (0.50, 0.50),
    'cutin_sakura.png': (0.50, 0.36),
    'cutin_kin.png': (0.50, 0.40),
    'cutin_zaku.png': (0.50, 0.35),
    'cutin_mangekyo.png': (0.50, 0.50),
    'cutin_shino.png': (0.50, 0.50),
    'cutin_shino_ult.png': (0.50, 0.50),
}


def trim_alpha(im):
    a = im.getchannel('A').point(lambda v: 255 if v > ALPHA_THR else 0)
    bb = a.getbbox()
    if not bb:
        return im, (0, 0, im.width, im.height)
    return im.crop(bb), bb


def build_one(im, name):
    im = im.convert('RGBA')
    content, bb = trim_alpha(im)
    cw, ch = content.size
    s = max(SPEC_W / cw, SPEC_H / ch)  # cover：等比缩放到完全覆盖 720×420
    nw, nh = max(SPEC_W, int(round(cw * s))), max(SPEC_H, int(round(ch * s)))
    resample = Image.LANCZOS if name in SMOOTH else Image.NEAREST
    scaled = content.resize((nw, nh), resample)
    fx, fy = FOCUS.get(name, (0.5, 0.5))
    # 焦点在缩放后图像中的位置，把焦点对齐到规格画布中心，再裁出 720×420
    cx = fx * nw
    cy = fy * nh
    x0 = int(round(cx - SPEC_W / 2))
    y0 = int(round(cy - SPEC_H / 2))
    x0 = max(0, min(nw - SPEC_W, x0))
    y0 = max(0, min(nh - SPEC_H, y0))
    out = scaled.crop((x0, y0, x0 + SPEC_W, y0 + SPEC_H))
    info = {
        'name': name, 'orig': [im.width, im.height], 'trim_bbox': list(bb), 'trim_size': [cw, ch],
        'scale': round(s, 4), 'scaled': [nw, nh], 'crop': [x0, y0], 'focus': [fx, fy],
    }
    return out, info


def main():
    preview = '--preview' in sys.argv
    dst_dir = PREVIEW_DIR if preview else SRC_DIR
    os.makedirs(dst_dir, exist_ok=True)
    files = sorted(glob.glob(os.path.join(BACKUP_DIR, '*.png'))) if (not preview and os.path.isdir(BACKUP_DIR)) else sorted(glob.glob(os.path.join(SRC_DIR, '*.png')))
    if not preview and not os.path.isdir(BACKUP_DIR):
        os.makedirs(BACKUP_DIR, exist_ok=True)
        for p in files:
            shutil.copy2(p, os.path.join(BACKUP_DIR, os.path.basename(p)))
    results, infos = [], []
    for p in files:
        name = os.path.basename(p)
        im = Image.open(p)
        out, info = build_one(im, name)
        out.save(os.path.join(dst_dir, name))
        infos.append(info)
        results.append((name, out.copy()))
        print('%-28s %4dx%-4d -> trim %3dx%-3d scale %.3f -> %dx%d crop@%s' % (
            name, im.width, im.height, info['trim_size'][0], info['trim_size'][1], info['scale'], SPEC_W, SPEC_H, info['crop']))
    if not preview:
        json.dump({'spec': [SPEC_W, SPEC_H], 'items': infos},
                  open(os.path.join(ROOT, 'work', 'cutin_unified_manifest.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, indent=1)
    # 预览拼图（每格 720×420 缩到 360×210）
    cols = 4
    tw, th = 360, 210
    rows = (len(results) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows * (th + 20)), (22, 25, 38))
    d = ImageDraw.Draw(sheet)
    for i, (name, out) in enumerate(results):
        bg = Image.new('RGBA', out.size, (24, 28, 44, 255))
        bg.alpha_composite(out)
        t = bg.convert('RGB').resize((tw, th), Image.NEAREST)
        x, y = (i % cols) * tw, (i // cols) * (th + 20)
        sheet.paste(t, (x, y))
        d.text((x + 4, y + th + 4), name, fill=(220, 220, 180))
    sheet.save(os.path.join(ROOT, 'work', 'cutins_unified_contact.png'))
    print('wrote', len(results), 'files ->', dst_dir, '; contact -> work/cutins_unified_contact.png')


if __name__ == '__main__':
    main()
