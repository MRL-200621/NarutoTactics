# -*- coding: utf-8 -*-
"""Process Dreamina-generated Chunin Exam scene / map / UI images into game-ready assets.
Source: tools/source_gen/chunin_exam/*.png (original 2K/3K outputs kept untouched as archive)
Outputs:
  assets/img/scenes/*.png  1280x720 story / chapter backgrounds
  assets/img/maps/*.png    1280x720 battle-map overview / chapter card art
  assets/img/ui/chunin_banner.png (1680x720), ui/scroll_panel.png (1024x768), ui/chunin_emblem.png (512x512 transparent, trimmed)
Run: python tools/prepare_scenes.py
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'source_gen', 'chunin_exam')
IMG = os.path.join(ROOT, 'assets', 'img')
for d in ['scenes', 'maps', 'ui']:
    os.makedirs(os.path.join(IMG, d), exist_ok=True)

def out_scene(name):
    src = os.path.join(SRC, name + '.png')
    if not os.path.exists(src):
        print('MISSING', name); return
    im = Image.open(src).convert('RGB')
    im.resize((1280, 720), Image.LANCZOS).save(os.path.join(IMG, 'scenes', name + '.png'), optimize=True)
    print('scene', name, (1280, 720))

def out_map(name):
    src = os.path.join(SRC, name + '.png')
    if not os.path.exists(src):
        print('MISSING', name); return
    im = Image.open(src).convert('RGB')
    im.resize((1280, 720), Image.LANCZOS).save(os.path.join(IMG, 'maps', name + '.png'), optimize=True)
    print('map', name, (1280, 720))

for n in ['scene_exam_arena', 'scene_death_forest', 'scene_written_exam', 'scene_prelim_hall',
          'scene_konoha_street', 'scene_konoha_crush', 'scene_hospital_night', 'scene_training_ground']:
    out_scene(n)
for n in ['map_death_forest', 'map_prelim_hall', 'map_exam_arena', 'map_konoha_street']:
    out_map(n)

# UI assets
b = Image.open(os.path.join(SRC, 'ui_chunin_banner.png')).convert('RGB')
b.resize((1680, 720), Image.LANCZOS).save(os.path.join(IMG, 'ui', 'chunin_banner.png'), optimize=True)
print('ui chunin_banner', (1680, 720))
s = Image.open(os.path.join(SRC, 'ui_scroll_panel.png')).convert('RGB')
s.resize((1024, 768), Image.LANCZOS).save(os.path.join(IMG, 'ui', 'scroll_panel.png'), optimize=True)
print('ui scroll_panel', (1024, 768))
e = Image.open(os.path.join(SRC, 'ui_chunin_emblem.png')).convert('RGBA')
bb = e.getchannel('A').getbbox()
# 去掉透明边与角落水印，保留徽章主体并留少量透明边距
if bb:
    e = e.crop(bb)
pad = 16
canvas = Image.new('RGBA', (e.width + pad * 2, e.height + pad * 2), (0, 0, 0, 0))
canvas.alpha_composite(e, (pad, pad))
e = canvas
side = max(e.size)
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
sq.alpha_composite(e, ((side - e.width) // 2, (side - e.height) // 2))
sq.resize((512, 512), Image.LANCZOS).save(os.path.join(IMG, 'ui', 'chunin_emblem.png'))
print('ui chunin_emblem', (512, 512), 'src bbox', bb)
