# -*- coding: utf-8 -*-
"""去除 assets/img/scenes/scene_*.png 左上角烘焙的「AI 生成」水印（2026-12-24）。

原图已烘焙水印；本脚本以 `--src` 指向带水印的原始场景目录（默认 _tmp/scenes_backup），
把修复后的 1280×720 PNG 写入 `assets/img/scenes/`。两种修复：
- 纯天空/大面积渐变场景：OpenCV Telea inpaint（矩形 x4..152, y4..82）；
- 纹理丰富场景：用右侧相邻区域（dx=176 / dx=320）做羽化克隆覆盖。
依赖：Pillow、opencv-python-headless、numpy。
"""
import argparse, os, shutil
import cv2
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(ROOT, 'assets', 'img', 'scenes')
BOX = (4, 4, 152, 82)  # x0, y0, x1, y1
INPAINT = ['scene_exam_arena.png', 'scene_hospital_night.png', 'scene_konoha_street.png', 'scene_training_ground.png', 'scene_written_exam.png']
DONOR_RIGHT = {'scene_death_forest.png': 176, 'scene_prelim_hall.png': 176, 'scene_konoha_crush.png': 320}


def inpaint(src, dst):
    im = cv2.imread(src)
    mask = np.zeros(im.shape[:2], np.uint8)
    mask[BOX[1]:BOX[3], BOX[0]:BOX[2]] = 255
    cv2.imwrite(dst, cv2.inpaint(im, mask, 4, cv2.INPAINT_TELEA))


def donor(src, dst, dx):
    arr = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    H, W, _ = arr.shape
    m = np.zeros((H, W), np.float32)
    m[BOX[1]:BOX[3], BOX[0]:BOX[2]] = 1.0
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
    shifted = np.roll(arr, shift=(0, -dx), axis=(0, 1))
    out = arr * (1 - m[..., None]) + shifted * m[..., None]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(dst)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=os.path.join(ROOT, '_tmp', 'scenes_backup'))
    a = ap.parse_args()
    for name in INPAINT:
        inpaint(os.path.join(a.src, name), os.path.join(DST, name))
    for name, dx in DONOR_RIGHT.items():
        donor(os.path.join(a.src, name), os.path.join(DST, name), dx)
    print('cleaned scene watermarks ->', DST)


if __name__ == '__main__':
    main()
