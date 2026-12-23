# -*- coding: utf-8 -*-
"""
NarutoTactics asset preparation.
Reads the user's fan-asset library (read-only) + generated source images,
writes processed game assets into assets/img and assets/sfx.
Run:  python tools/prepare_assets.py
"""
import os, json, shutil, colorsys
from collections import deque
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC1 = r'D:/BaiduNetdiskDownload/鸣佐素材库'
SRC2 = r'D:/BaiduNetdiskDownload/大蛇丸素材'
SRC3 = r'D:/BaiduNetdiskDownload/忍界战旗素材'
GEN = os.path.join(ROOT, 'tools', 'source_gen')
IMG = os.path.join(ROOT, 'assets', 'img')
SFX = os.path.join(ROOT, 'assets', 'sfx')

for d in ['units', 'fx', 'portraits', 'avatars', 'cutins', 'tiles', 'ui']:
    os.makedirs(os.path.join(IMG, d), exist_ok=True)
os.makedirs(SFX, exist_ok=True)


TORSO_CENTER_STRIPS = {'zabuza_idle', 'zabuza_move', 'zabuza_attack', 'zabuza_hurt', 'zabuza_dragon', 'zabuza_clone_cast', 'zabuza_prison', 'zabuza_mist'}


def torso_center_x(frame):
    """躯干中心 x：取暖色像素（皮肤/褐色背心/绑带，R>G 且 R>B+12）x 中位数，自动排除蓝灰色大刀/水花/蓝裤"""
    px = frame.load(); w, h = frame.size; xs = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 40 and r > 90 and r >= g and r > b + 12:
                xs.append(x)
    if not xs:
        return None
    xs.sort(); return xs[len(xs) // 2]


def strip_meta(name, frames, fps, folder, durs=None, anchor=None, ch=None, anchors=None):
    w, h = frames[0].size
    strip = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        strip.paste(fr, (i * w, 0))
    strip.save(os.path.join(IMG, folder, name + '.png'))
    meta = {'w': w, 'h': h, 'n': len(frames), 'fps': round(fps, 2)}
    if durs:
        meta['durs'] = [int(d) for d in durs]
        meta['fps'] = round(1000.0 / (sum(meta['durs']) / len(meta['durs'])), 2)
        meta['durTotal'] = int(sum(meta['durs']))
    if anchor is not None:
        meta['anchor'] = [round(float(anchor[0]), 2), round(float(anchor[1]), 2)]
        meta['ch'] = int(ch)
    if anchors:
        meta['anchors'] = [[round(float(a[0]), 2), round(float(a[1]), 2)] for a in anchors]
    with open(os.path.join(IMG, folder, name + '.json'), 'w') as f:
        json.dump(meta, f)
    print('  strip', folder + '/' + name, meta)


def extract_gif(path, name, folder='fx', key_black=False, scale=1.0, max_dim=None,
                crop_union=True, every=1, pad=2, extra_crop=None, frame_durs=None, fps=None, raw_canvas=False, mirror=False):
    """raw_canvas=True: 直接使用原 GIF 画布大小（不裁切、不缩放），并在 meta 里记录
    内容包围盒的锚点 anchor=[中心x, 脚底y] 与内容高度 ch，供游戏按原对齐方式绘制。
    mirror=True: 把每帧水平镜像（用于原素材默认朝左、而游戏约定素材默认朝右的角色，如大蛇丸）。"""
    im = Image.open(path)
    n = getattr(im, 'n_frames', 1)
    frames = []
    durs = []
    for i in range(n):
        im.seek(i)
        fr = im.convert('RGBA')
        durs.append(im.info.get('duration', 60) or 60)
        if key_black:
            a = np.array(fr)
            rgb = a[..., :3].astype(int)
            mask = rgb.sum(axis=2) < 70
            a[mask, 3] = 0
            fr = Image.fromarray(a)
        if mirror:
            fr = fr.transpose(Image.FLIP_LEFT_RIGHT)
        frames.append(fr)
    gif_fps = 1000.0 / (sum(durs) / len(durs))
    frames = frames[::every]
    anchor = None
    anchors = None
    content_h = None
    if raw_canvas:
        bbox = None
        for fr in frames:
            a = np.array(fr)[..., 3]
            ys, xs = np.where(a > 24)
            if len(xs) == 0:
                continue
            b = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
            if bbox is None:
                bbox = list(b)
            else:
                bbox[0] = min(bbox[0], b[0]); bbox[1] = min(bbox[1], b[1])
                bbox[2] = max(bbox[2], b[2]); bbox[3] = max(bbox[3], b[3])
        if bbox is None:
            bbox = [0, 0, frames[0].width, frames[0].height]
        x0, y0, x1, y1 = bbox
        anchor = ((x0 + x1) / 2.0, y1)
        content_h = y1 - y0
        # 再不斩：斩首大刀会拉偏包围盒中心，改用逐帧躯干中心 x 作为角色中心
        if name in TORSO_CENTER_STRIPS:
            txs = []
            for fr in frames:
                tx = torso_center_x(fr)
                txs.append(tx if tx is not None else anchor[0])
            anchors = [[tx, y1] for tx in txs]
            anchor = (sum(txs) / len(txs), y1)
        # 不裁切、不缩放：原样输出原 GIF 画布大小的帧
    elif crop_union:
        bbox = None
        for fr in frames:
            a = np.array(fr)[..., 3]
            ys, xs = np.where(a > 24)
            if len(xs) == 0:
                continue
            b = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
            if bbox is None:
                bbox = list(b)
            else:
                bbox[0] = min(bbox[0], b[0]); bbox[1] = min(bbox[1], b[1])
                bbox[2] = max(bbox[2], b[2]); bbox[3] = max(bbox[3], b[3])
        if bbox is None:
            bbox = [0, 0, frames[0].width, frames[0].height]
        x0, y0, x1, y1 = bbox
        W, H = frames[0].size
        x0 = max(0, x0 - pad); y0 = max(0, y0 - pad)
        x1 = min(W, x1 + pad); y1 = min(H, y1 + pad)
        frames = [fr.crop((x0, y0, x1, y1)) for fr in frames]
    if not raw_canvas:
        if extra_crop:
            frames = [fr.crop(extra_crop) for fr in frames]
        if max_dim:
            cw, ch = frames[0].size
            s = min(1.0, max_dim / max(cw, ch))
            if s < 1.0:
                nw, nh = max(1, int(cw * s)), max(1, int(ch * s))
                frames = [fr.resize((nw, nh), Image.LANCZOS) for fr in frames]
                scale *= 1  # already applied
            # make sure even
        if scale != 1.0:
            cw, ch = frames[0].size
            frames = [fr.resize((max(1, int(cw * scale)), max(1, int(ch * scale))), Image.LANCZOS) for fr in frames]
    if frame_durs and len(frame_durs) != len(frames):
        print('  WARN frame_durs length', len(frame_durs), '!= frames', len(frames), 'for', name)
        frame_durs = (list(frame_durs) + [frame_durs[-1]] * len(frames))[:len(frames)]
    strip_meta(name, frames, fps or gif_fps, folder, durs=frame_durs, anchor=anchor, ch=content_h, anchors=anchors)


def chroma_cutout(path, seg_ranges, target_h=58, pad=10, sat=1.08, contrast=1.05):
    """Cut characters from a green-screen generated sheet, returns list of RGBA cutouts scaled to target heights."""
    im = Image.open(path).convert('RGB')
    a = np.array(im).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    greenness = g - np.maximum(r, b)
    # soft key: where green dominates strongly -> alpha 0
    mask = (g > r * 1.12) & (g > b * 1.12) & (g > 55) & (greenness > 22)
    fg = (~mask).astype(np.uint8) * 255
    # clean isolated noise / watermark region
    fg[:200, :450] = 0
    # morphological open/close via PIL filters
    m = Image.fromarray(fg, 'L')
    m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    fg = np.array(m) > 128
    H, W = fg.shape
    # despill green edge
    edge = fg & (greenness > 8)
    r2 = a[..., 0].copy(); g2 = a[..., 1].copy(); b2 = a[..., 2].copy()
    lim = np.maximum(r2, b2) * 1.04
    g2 = np.where(edge, np.minimum(g2, lim), g2)
    alpha = np.where(fg, 255, 0).astype(np.uint8)
    out = np.dstack([r2, g2, b2, alpha]).astype(np.uint8)
    cut = Image.fromarray(out, 'RGBA')
    results = []
    for (x0, x1) in seg_ranges:
        sub_fg = fg[:, x0:x1]
        col = sub_fg.sum(axis=0)
        xs = np.where(col > 8)[0]
        if len(xs) == 0:
            results.append(None); continue
        cx0, cx1 = x0 + int(xs.min()), x0 + int(xs.max()) + 1
        row = fg[:, cx0:cx1].sum(axis=1)
        ys = np.where(row > 8)[0]
        if len(ys) == 0:
            results.append(None); continue
        sub = cut.crop((cx0, int(ys.min()), cx1, int(ys.max()) + 1))
        results.append(sub)
    return results


def make_sprite_from_cutout(cut, target_h=57, sat=1.05):
    w, h = cut.size
    nw = max(1, round(w * target_h / h)); nh = target_h
    im = cut.resize((nw, nh), Image.LANCZOS)
    # mild saturation and contrast boost, restore alpha
    rgb = im.convert('RGB')
    rgb = ImageEnhance.Color(rgb).enhance(sat)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.05)
    out = rgb.convert('RGBA'); out.putalpha(im.getchannel('A'))
    # trim transparent edges
    bb = out.getbbox()
    return out.crop(bb) if bb else out


def hue_shift(im, deg=160, sat_mul=1.0, val_mul=1.0):
    a = np.array(im).astype(np.float32) / 255.0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h, s, v = np.array(Image.fromarray((a[..., :3] * 255).astype(np.uint8)).convert('HSV')).astype(np.float32).transpose(2, 0, 1)
    # do proper vectorized hsv via colorsys? use PIL HSV roundtrip
    hsv = Image.fromarray((a[..., :3] * 255).astype(np.uint8)).convert('HSV')
    hch, sch, vch = hsv.split()
    hch = hch.point(lambda p: (p + int(deg / 360 * 255)) % 256)
    sch = sch.point(lambda p: min(255, int(p * sat_mul)))
    vch = vch.point(lambda p: min(255, int(p * val_mul)))
    rgb = Image.merge('HSV', (hch, sch, vch)).convert('RGB').convert('RGBA')
    rgb.putalpha(im.getchannel('A'))
    return rgb


# ----------------------------------------------------------------------------
# 1. UNIT SPRITES (library pixel sprites)
# ----------------------------------------------------------------------------
print('== units (library) ==')
units = [
    (SRC1 + '/鸣人/站.gif', 'naruto_idle', dict(pad=1)),
    (SRC1 + '/鸣人/上勾拳.gif', 'naruto_attack', dict(pad=1)),
    (SRC1 + '/佐助/站.gif', 'sasuke_idle', dict(pad=1)),
    (SRC1 + '/佐助/砍2.gif', 'sasuke_attack', dict(pad=1)),
    (SRC1 + '/卡卡西/站.gif', 'kakashi_idle', dict(pad=1)),
    (SRC1 + '/卡卡西/砍3.gif', 'kakashi_attack', dict(pad=1)),
    (SRC1 + '/小樱/跳.gif', 'sakura_idle', dict(pad=1)),
    (SRC1 + '/小樱/治疗.gif', 'sakura_cast', dict(pad=1)),
    (SRC1 + '/宇智波鼬/站立.gif', 'itachi_idle', dict(pad=1)),
    (SRC1 + '/宇智波鼬/砍1.gif', 'itachi_attack', dict(pad=1)),
    (SRC2 + '/初代火影/站姿.gif', 'hashirama_idle', dict(pad=1)),
    (SRC2 + '/二代目/站姿.gif', 'tobirama_idle', dict(pad=1)),
]
for path, name, kw in units:
    try:
        extract_gif(path, name, folder='units', **kw)
    except Exception as e:
        print('  ERR', name, e)

# custom static strips: duplicate single-frame sakura idle? keep 1 frame; engine bobs.
# sakura attack: use 蹲 gif first frame + heal frame? use 小樱/蹲.gif as attack pose strip
try:
    extract_gif(SRC1 + '/小樱/蹲.gif', 'sakura_attack', folder='units', pad=1)
except Exception as e:
    print('  ERR sakura_attack', e)

# ---- dedicated action animations from the user's 忍界战旗素材 pack (2026-12-16) ----
print('== units (action pack: 忍界战旗素材) ==')
action_units = [
    # (path, name, kwargs)  -- overwrite idle strips with the newer 待机 versions
    (SRC3 + '/鸣人/待机.gif', 'naruto_idle', dict(pad=1)),
    (SRC3 + '/鸣人/移动.gif', 'naruto_move', dict(pad=1)),
    (SRC3 + '/鸣人/普通攻击.gif', 'naruto_basic', dict(pad=1, frame_durs=[50, 60, 50, 110, 50, 60])),
    (SRC3 + '/鸣人/螺旋丸.gif', 'naruto_rasengan', dict(pad=1, frame_durs=[30, 30, 30, 80, 80, 250, 30, 50, 30])),
    (SRC3 + '/鸣人/影分身之术.gif', 'naruto_clone_cast', dict(pad=1, frame_durs=[80, 60, 50, 80, 220])),
    # 鸣人连弹：影分身将敌人踢上高空（3帧）→ 本体瞬移上方追击（7帧）(2026-12-18 追加)
    (SRC3 + '/鸣人/鸣人连弹分身.gif', 'naruto_combo_clone', dict(pad=1, frame_durs=[100, 100, 100])),
    (SRC3 + '/鸣人/鸣人连弹本体追击.gif', 'naruto_combo_pursuit', dict(pad=1, frame_durs=[50, 30, 30, 10, 30, 80, 110])),
    (SRC3 + '/鸣人/受击.gif', 'naruto_hurt', dict(pad=1, frame_durs=[120, 120])),
    (SRC3 + '/佐助/待机.gif', 'sasuke_idle', dict(pad=1)),
    (SRC3 + '/佐助/跑.gif', 'sasuke_move', dict(pad=1, fps=10)),
    (SRC3 + '/佐助/豪火球.gif', 'sasuke_fireball', dict(pad=1, frame_durs=[50, 50, 110, 80, 110])),
    (SRC3 + '/佐助/千鸟.gif', 'sasuke_chidori', dict(pad=1, frame_durs=[110, 150, 70, 90])),
    (SRC3 + '/佐助/受击.gif', 'sasuke_hurt', dict(pad=1, frame_durs=[110, 110, 100])),
    # 狮子连弹：冲刺踢 → 瞬移到敌人头顶翻身踢（2026-12-16 追加）
    (SRC3 + '/佐助/冲刺踢.gif', 'sasuke_dash_kick', dict(pad=1, frame_durs=[30, 30, 50, 30, 50, 50, 30, 30, 100, 80])),
    (SRC3 + '/佐助/翻身踢4.gif', 'sasuke_flip_kick', dict(pad=1, frame_durs=[30, 50, 10, 130, 100, 30])),
    (SRC3 + '/小樱/待机.gif', 'sakura_idle', dict(pad=1)),
    (SRC3 + '/小樱/移动.gif', 'sakura_move', dict(pad=1, fps=10)),
    (SRC3 + '/小樱/普通攻击.gif', 'sakura_basic', dict(pad=1, frame_durs=[120, 80, 60, 90, 160])),
    (SRC3 + '/小樱/冲拳.gif', 'sakura_punch', dict(pad=1, frame_durs=[50, 70, 60, 70, 70, 140])),
    (SRC3 + '/小樱/掌仙术.gif', 'sakura_heal', dict(pad=1, frame_durs=[80, 90, 120, 130])),
    (SRC3 + '/小樱/受击.gif', 'sakura_hurt', dict(pad=1, frame_durs=[300])),
    # Kakashi / Itachi / Orochimaru action animations from the original libraries
    (SRC1 + '/卡卡西/跑.gif', 'kakashi_move', dict(pad=1, fps=10)),
    (SRC1 + '/卡卡西/雷切.gif', 'kakashi_raikiri', dict(pad=1, frame_durs=[70, 70, 80, 80, 130])),
    (SRC1 + '/卡卡西/快速结印.gif', 'kakashi_cast', dict(pad=1, frame_durs=[55, 55, 60, 60, 65, 70, 70, 80, 95])),
    (SRC1 + '/卡卡西/豪火球动作.gif', 'kakashi_fireball', dict(pad=1, frame_durs=[220, 70, 80])),
    (SRC1 + '/宇智波鼬/砍1.gif', 'itachi_attack', dict(pad=1, frame_durs=[70, 70, 80, 80, 90, 100, 110])),
    (SRC1 + '/宇智波鼬/跑.gif', 'itachi_move', dict(pad=1, fps=10)),
    (SRC1 + '/宇智波鼬/豪火球.gif', 'itachi_fireball', dict(pad=1, frame_durs=[40, 40, 50, 50, 60, 60, 70, 70, 80, 80, 90])),
    (SRC1 + '/宇智波鼬/天照.gif', 'itachi_amaterasu', dict(pad=1, fps=8)),
    (SRC1 + '/宇智波鼬/被打.gif', 'itachi_hurt', dict(pad=1, frame_durs=[130, 130])),
    # ---- 2026-12-16 素材包更新：再不斩 / 白 全套动作 + 鼬的新版待机/受击/砍击/豪火球/天照/月读 ----
    # raw_canvas=True：直接使用原 GIF 画布大小逐帧输出（不裁切、不缩放）；meta 里记录 anchor/ch 供游戏对齐
    (SRC3 + '/再不斩/待机.gif', 'zabuza_idle', dict(raw_canvas=True)),
    (SRC3 + '/再不斩/移动.gif', 'zabuza_move', dict(raw_canvas=True, fps=10)),
    (SRC3 + '/再不斩/受击.gif', 'zabuza_hurt', dict(raw_canvas=True, frame_durs=[140, 140, 170])),
    (SRC3 + '/再不斩/普通攻击.gif', 'zabuza_attack', dict(raw_canvas=True, frame_durs=[70, 80, 90, 100, 110, 120, 140])),
    (SRC3 + '/再不斩/水牢之术.gif', 'zabuza_prison', dict(raw_canvas=True, frame_durs=[100, 100, 130, 160])),
    (SRC3 + '/再不斩/水分身.gif', 'zabuza_clone_cast', dict(raw_canvas=True, frame_durs=[90, 100, 120, 140])),
    (SRC3 + '/再不斩/水龙弹.gif', 'zabuza_dragon', dict(raw_canvas=True, frame_durs=[100, 110, 130, 150])),
    (SRC3 + '/再不斩/雾隐之术.gif', 'zabuza_mist', dict(raw_canvas=True, frame_durs=[90, 90, 100, 120, 140])),
    (SRC3 + '/白/待机.gif', 'haku_idle', dict(raw_canvas=True)),
    (SRC3 + '/白/移动.gif', 'haku_move', dict(raw_canvas=True, fps=10)),
    (SRC3 + '/白/受击.gif', 'haku_hurt', dict(raw_canvas=True, frame_durs=[150, 170])),
    (SRC3 + '/白/普通攻击.gif', 'haku_attack', dict(raw_canvas=True, frame_durs=[80, 80, 100, 130])),
    (SRC3 + '/白/忍术.gif', 'haku_cast', dict(raw_canvas=True, frame_durs=[70, 70, 80, 80, 90, 90, 110])),
    (SRC3 + '/鼬/待机.gif', 'itachi_idle', dict(raw_canvas=True, frame_durs=[150, 150, 160, 150, 150])),
    (SRC3 + '/鼬/砍1.gif', 'itachi_attack', dict(raw_canvas=True, frame_durs=[70, 70, 80, 80, 90, 100, 110])),
    (SRC3 + '/鼬/豪火球.gif', 'itachi_fireball', dict(raw_canvas=True, frame_durs=[40, 40, 50, 50, 60, 60, 70, 70, 80, 80, 90])),
    (SRC3 + '/鼬/天照.gif', 'itachi_amaterasu', dict(raw_canvas=True, fps=8)),
    (SRC3 + '/鼬/受击.gif', 'itachi_hurt', dict(raw_canvas=True, frame_durs=[150])),
    (SRC3 + '/鼬/月读.gif', 'itachi_tsukuyomi', dict(raw_canvas=True, frame_durs=[60, 70, 80, 90, 110, 130])),
    # ---- 2026-12-16 晚更新：卡卡西动作素材（忍界战旗素材/卡卡西），同样原画布大小输出 ----
    (SRC3 + '/卡卡西/待机.gif', 'kakashi_idle', dict(raw_canvas=True)),
    (SRC3 + '/卡卡西/移动.gif', 'kakashi_move', dict(raw_canvas=True)),
    (SRC3 + '/卡卡西/普通攻击.gif', 'kakashi_attack', dict(raw_canvas=True, frame_durs=[40, 50, 60, 70, 70, 60, 70])),
    (SRC3 + '/卡卡西/豪火球.gif', 'kakashi_fireball', dict(raw_canvas=True, frame_durs=[160, 120, 130])),
    (SRC3 + '/卡卡西/雷切.gif', 'kakashi_raikiri', dict(raw_canvas=True, frame_durs=[70, 50, 50, 90, 180, 120])),
    # ---- 2026-12-17 素材包更新：大蛇丸 / 音忍 / 雾隐忍者 全套动作（raw_canvas=True：保留原画布，不裁切不缩放） ----
    (SRC3 + '/大蛇丸/待机.gif', 'orochimaru_idle', dict(raw_canvas=True, mirror=True, frame_durs=[170, 170, 170])),
    (SRC3 + '/大蛇丸/移动.gif', 'orochimaru_move', dict(raw_canvas=True, frame_durs=[170])),
    (SRC3 + '/大蛇丸/普通攻击.gif', 'orochimaru_attack', dict(raw_canvas=True, mirror=True, frame_durs=[90, 80, 130, 130])),
    (SRC3 + '/大蛇丸/忍术动作.gif', 'orochimaru_cast', dict(raw_canvas=True, mirror=True, frame_durs=[70, 70, 80, 90, 100, 110, 140])),
    (SRC3 + '/大蛇丸/万蛇罗动作.gif', 'orochimaru_manda', dict(raw_canvas=True, mirror=True, frame_durs=[130, 160, 200])),
    (SRC3 + '/大蛇丸/受击.gif', 'orochimaru_hurt', dict(raw_canvas=True, mirror=True, frame_durs=[110, 110, 140])),
    (SRC3 + '/大蛇丸/万蛇.gif', 'manda_summon', dict(raw_canvas=True)),
    (SRC3 + '/雾之忍者/待机.gif', 'mist_ninja_idle', dict(raw_canvas=True, frame_durs=[150, 150, 150])),
    (SRC3 + '/雾之忍者/移动.gif', 'mist_ninja_move', dict(raw_canvas=True, frame_durs=[120, 140, 170])),
    (SRC3 + '/雾之忍者/普通攻击.gif', 'mist_ninja_attack', dict(raw_canvas=True, frame_durs=[70, 80, 90, 100, 160])),
    (SRC3 + '/雾之忍者/受击.png', 'mist_ninja_hurt', dict(raw_canvas=True)),
    (SRC3 + '/音之忍者/待机.gif', 'sound_ninja_idle', dict(raw_canvas=True, frame_durs=[150, 150, 150, 150])),
    (SRC3 + '/音之忍者/移动.gif', 'sound_ninja_move', dict(raw_canvas=True, frame_durs=[70, 70, 80, 80, 90, 90])),
    (SRC3 + '/音之忍者/普通攻击.gif', 'sound_ninja_attack', dict(raw_canvas=True, frame_durs=[80, 80, 110, 150])),
    (SRC3 + '/音之忍者/被打.png', 'sound_ninja_hurt', dict(raw_canvas=True)),
]
for path, name, kw in action_units:
    try:
        extract_gif(path, name, folder='units', **kw)
    except Exception as e:
        print('  ERR', name, e)

# 2026-12-17 大蛇丸技能特效（原样像素，不缩放；万蛇罗特效 112 帧按每 2 帧抽样为 56 帧×60ms，
# 保持 3.36s 播放时长，同时横条宽度 29624px < 浏览器 canvas 32767px 上限）
new_fx_strips = [
    (SRC3 + '/大蛇丸/草薙剑特效.gif', 'fx_kusanagi', dict(raw_canvas=True, frame_durs=[90, 80, 90, 100, 120, 120])),
    (SRC3 + '/大蛇丸/万蛇罗特效.gif', 'fx_manda_swarm', dict(raw_canvas=True, every=2, frame_durs=[60] * 56)),
]
for path, name, kw in new_fx_strips:
    try:
        extract_gif(path, name, folder='fx', **kw)
    except Exception as e:
        print('  ERR', name, e)

# ----------------------------------------------------------------------------
# 2. GENERATED ENEMY SPRITES
# ----------------------------------------------------------------------------
print('== units (generated enemy sheets) ==')
cutsA = chroma_cutout(os.path.join(GEN, 'enemiesA.png'), [(0, 705), (705, 1215), (1215, 2048)])
cutsB = chroma_cutout(os.path.join(GEN, 'enemiesB.png'), [(0, 770), (770, 1330), (1330, 2048)])
gen_units = [
    ('zabuza', cutsA[0], 60), ('haku', cutsA[1], 56), ('kisame', cutsA[2], 62),
    ('kabuto', cutsB[1], 56),
]
cutouts_full = {}
for name, cut, th in gen_units:
    if cut is None:
        print('  MISSING', name); continue
    sp = make_sprite_from_cutout(cut, th)
    sp.save(os.path.join(IMG, 'units', name + '.png'))
    meta = {'w': sp.width, 'h': sp.height, 'n': 1, 'fps': 1, 'static': True}
    json.dump(meta, open(os.path.join(IMG, 'units', name + '.json'), 'w'))
    # store full-res cutout for portraits
    cutouts_full[name] = cut
    print('  sprite', name, sp.size)

# ----------------------------------------------------------------------------
# 3. FX STRIPS
# ----------------------------------------------------------------------------
print('== fx ==')
# NOTE (2026-12-16): skill VFX are no longer extracted from the old libraries.
# They are generated with the vendored Jeff-FX-forge tool:  node tools/forge_fx.mjs
fx = []
for path, name, kw in fx:
    try:
        if path.lower().endswith('.png'):
            im = Image.open(path).convert('RGBA')
            w, h = im.size
            s = min(1.0, kw.get('max_dim', 9999) / max(w, h))
            if s < 1.0:
                im = im.resize((int(w * s), int(h * s)), Image.LANCZOS)
            strip_meta(name, [im], 1, 'fx')
        else:
            extract_gif(path, name, folder='fx', **kw)
    except Exception as e:
        print('  ERR', name, e)

# ----------------------------------------------------------------------------
# 4. CUT-INS
# ----------------------------------------------------------------------------
print('== cutins ==')
def load_rgba(p):
    return Image.open(p).convert('RGBA')

cutin_specs = [
    (SRC1 + '/佐助/奥义特写/螺旋丸.png', 'cutin_rasengan', None),
    (SRC1 + '/佐助/奥义特写/千鸟.png', 'cutin_chidori', None),
    (SRC1 + '/卡卡西/奥义图/雷切.png', 'cutin_raikiri', None),
    (SRC3 + '/大蛇丸/奥义特写.png', 'cutin_snake', None),
    (SRC1 + '/宇智波鼬/万花筒.png', 'cutin_mangekyo', None),
]
for p, name, _ in cutin_specs:
    im = load_rgba(p)
    W = 640
    if im.width > W:
        im = im.resize((W, int(im.height * W / im.width)), Image.LANCZOS)
    im.save(os.path.join(IMG, 'cutins', name + '.png'))
    print('  cutin', name, im.size)

# Sakura cutin from generated portrait
sak = Image.open(os.path.join(GEN, 'sakura.png')).convert('RGB')
sak_crop = sak.crop((150, 155, 1950, 1955))  # 1800x1800, skips AI label
sak_crop.resize((600, 600), Image.LANCZOS).save(os.path.join(IMG, 'cutins', 'cutin_sakura.png'))
print('  cutin cutin_sakura', (600, 600))

# ----------------------------------------------------------------------------
# 5. PORTRAITS
# ----------------------------------------------------------------------------
print('== portraits ==')
# Naruto / Sasuke official-style art
Image.open(SRC1 + '/鸣人/鸣人立绘.png').convert('RGBA').save(os.path.join(IMG, 'portraits', 'naruto.png'))
Image.open(SRC1 + '/佐助/佐助立绘.png').convert('RGBA').save(os.path.join(IMG, 'portraits', 'sasuke.png'))
# Kakashi crop from cover
kak = Image.open(SRC1 + '/卡卡西/奥义图/视频封面.png').convert('RGBA').crop((360, 0, 827, 612))
kak.save(os.path.join(IMG, 'portraits', 'kakashi.png'))
# Sakura: 2026-12-16 素材包更新为新的立绘头像（若缺失则回退旧版生成图）
_sakura_art = SRC3 + '/小樱/立绘.png'
if os.path.exists(_sakura_art):
    _sa = Image.open(_sakura_art).convert('RGBA')
    _bb = _sa.getbbox()
    if _bb:
        _sa = _sa.crop(_bb)
    # 480x480 方图：前景完整保留，背景使用同一立绘的模糊铺底
    _bg = _sa.resize((480, 480), Image.LANCZOS).filter(ImageFilter.GaussianBlur(10))
    _bg = ImageEnhance.Brightness(_bg).enhance(0.5).convert('RGBA')
    _sc = min(480 / _sa.width, 480 / _sa.height)
    _fg = _sa.resize((max(1, int(_sa.width * _sc)), max(1, int(_sa.height * _sc))), Image.LANCZOS)
    _bg.alpha_composite(_fg, ((480 - _fg.width) // 2, 480 - _fg.height))
    _bg.save(os.path.join(IMG, 'portraits', 'sakura.png'))
    print('  portrait sakura (new art)', _bg.size)
else:
    sak_crop.resize((480, 480), Image.LANCZOS).save(os.path.join(IMG, 'portraits', 'sakura.png'))


def art_portrait(src, outname, size=480):
    """方图头像：立绘完整保留，背景用同图模糊铺底（用于素材包的 立绘.png）"""
    im = Image.open(src).convert('RGBA')
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    bg = im.resize((size, size), Image.LANCZOS).filter(ImageFilter.GaussianBlur(10))
    bg = ImageEnhance.Brightness(bg).enhance(0.5).convert('RGBA')
    sc = min(size / im.width, size / im.height)
    fg = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.LANCZOS)
    bg.alpha_composite(fg, ((size - fg.width) // 2, size - fg.height))
    bg.save(os.path.join(IMG, 'portraits', outname + '.png'))
    print('  portrait', outname, '(new art)', bg.size)

def sprite_portrait(sp, bg1=(30, 26, 46), bg2=(70, 36, 44), zoom=1.0, top_bias=0.45, size=320):
    """Compose a portrait from a sprite on a moody gradient background with glow."""
    bg = Image.new('RGBA', (size, size), (0, 0, 0, 255))
    px = bg.load()
    for y in range(size):
        for x in range(size):
            t = (x * 0.35 + y * 0.65) / size
            px[x, y] = (int(bg1[0] * (1 - t) + bg2[0] * t), int(bg1[1] * (1 - t) + bg2[1] * t),
                       int(bg1[2] * (1 - t) + bg2[2] * t), 255)
    d = ImageDraw.Draw(bg)
    # diagonal rays / dots pattern
    for i in range(0, size, 16):
        d.line([(i, 0), (i - size, size)], fill=(255, 255, 255, 10), width=2)
    w, h = sp.size
    # crop to upper 78% for bust
    bust = sp.crop((0, 0, w, max(1, int(h * 0.82))))
    scale = (size * 0.86 / bust.height) * zoom
    nw, nh = max(1, int(bust.width * scale)), max(1, int(bust.height * scale))
    bust = bust.resize((nw, nh), Image.LANCZOS)
    # if wider than box, crop center
    if nw > size * 1.02:
        cx = nw // 2
        bust = bust.crop((cx - int(size * 0.51), 0, cx + int(size * 0.51), nh))
        nw = bust.width
    ox = (size - bust.width) // 2
    oy = int(size * top_bias) - int(nh * 0.25)
    oy = max(-10, min(size - nh + 10, oy))
    # glow behind
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((ox + nw * 0.1, oy + nh * 0.15, ox + nw * 0.9, oy + nh * 0.85), fill=(255, 200, 120, 40))
    glow = glow.filter(ImageFilter.GaussianBlur(18))
    bg.alpha_composite(glow)
    bg.alpha_composite(bust, (ox, oy))
    # vignette
    vg = Image.new('L', (size, size), 0)
    vd = ImageDraw.Draw(vg)
    vd.ellipse((-size * 0.25, -size * 0.25, size * 1.25, size * 1.25), fill=255)
    vg = vg.filter(ImageFilter.GaussianBlur(40))
    black = Image.new('RGBA', (size, size), (8, 8, 20, 255))
    bg = Image.composite(bg, black, vg)
    return bg

for name, cut in cutouts_full.items():
    outname = 'orochimaru' if name == 'orochimaru_gen' else name
    sp = make_sprite_from_cutout(cut, 210)
    p = sprite_portrait(sp, bg1=(22, 12, 34), bg2=(64, 28, 74))
    p.save(os.path.join(IMG, 'portraits', outname + '.png'))
    print('  portrait', outname, p.size)
# 2026-12-16 素材包更新：鸣人/佐助/卡卡西/小樱/再不斩/白 使用 忍界战旗素材 的立绘（480×480 方图，用于剧情对话）
for outname, sub in [('naruto', '鸣人'), ('sasuke', '佐助'), ('kakashi', '卡卡西'), ('sakura', '小樱'), ('zabuza', '再不斩'), ('haku', '白')]:
    src = SRC3 + '/' + sub + '/立绘.png'
    if os.path.exists(src):
        art_portrait(src, outname)
    else:
        print('  MISSING portrait', sub)
# 头像素材（用于信息面板 106×106、练习选人卡片等头像位）：优先 头像_square/头像_0.png，其次 头像.png / 头像.gif 首帧；原样输出不缩放
for outname, sub in [('naruto', '鸣人'), ('sasuke', '佐助'), ('kakashi', '卡卡西'), ('sakura', '小樱'), ('zabuza', '再不斩'), ('haku', '白')]:
    cands = [SRC3 + '/' + sub + '/头像_square/头像_0.png', SRC3 + '/' + sub + '/头像.png', SRC3 + '/' + sub + '/头像.gif']
    done = False
    for p in cands:
        if os.path.exists(p):
            im = Image.open(p); im.seek(0); im = im.convert('RGBA')
            im.save(os.path.join(IMG, 'avatars', outname + '.png'))
            print('  avatar', outname, im.size, os.path.basename(p))
            done = True
            break
    if not done:
        print('  MISSING avatar', sub)
# 大蛇丸 2026-12-17：像素立绘 立绘.gif（108×157）→ NEAREST 整数倍放大到 480 方图（保持像素锐利）
def pixel_portrait(src, outname, size=480, bg1=(24, 14, 36), bg2=(58, 28, 70)):
    im = Image.open(src); im.seek(0); im = im.convert('RGBA')
    bb = im.getbbox()
    if bb: im = im.crop(bb)
    k = max(1, min(size // im.width, size // im.height))
    fg = im.resize((im.width * k, im.height * k), Image.NEAREST)
    out = Image.new('RGBA', (size, size), bg1 + (255,))
    d = ImageDraw.Draw(out)
    for y in range(size):
        t = y / size
        d.line([(0, y), (size, y)], fill=(int(bg1[0] * (1 - t) + bg2[0] * t), int(bg1[1] * (1 - t) + bg2[1] * t), int(bg1[2] * (1 - t) + bg2[2] * t), 255))
    out.alpha_composite(fg, ((size - fg.width) // 2, size - fg.height))
    out.save(os.path.join(IMG, 'portraits', outname + '.png'))
    print('  portrait', outname, '(pixel art x%d)' % k, out.size)

_oro_tachie = SRC3 + '/大蛇丸/立绘.gif'
if os.path.exists(_oro_tachie):
    pixel_portrait(_oro_tachie, 'orochimaru')
# 大蛇丸 头像.gif（148×104）→ 头像文件（透明底铺深紫底，原样像素不缩放）
_oro_av = SRC3 + '/大蛇丸/头像.gif'
if os.path.exists(_oro_av):
    _im = Image.open(_oro_av); _im.seek(0); _im = _im.convert('RGBA')
    _bg = Image.new('RGBA', _im.size, (27, 20, 48, 255))
    _bg.alpha_composite(_im)
    _bg.save(os.path.join(IMG, 'avatars', 'orochimaru.png'))
    print('  avatar orochimaru', _im.size)

# 音忍 / 雾隐忍者：没有独立立绘头像 → 直接用新版待机动画首帧作为头像/立绘（角色素材本身不缩放）
def _idle_frame0(strip):
    m = json.load(open(os.path.join(IMG, 'units', strip + '.json')))
    im = Image.open(os.path.join(IMG, 'units', strip + '.png')).convert('RGBA')
    f = im.crop((0, 0, m['w'], m['h']))
    bb = f.getbbox()
    return f.crop(bb) if bb else f

for nm, bg1, bg2 in [('sound_ninja', (26, 20, 42), (66, 34, 58)), ('mist_ninja', (22, 28, 46), (58, 34, 50))]:
    spr = _idle_frame0(nm + '_idle')
    big = spr.resize((spr.width * 2, spr.height * 2), Image.NEAREST)
    # 头像 128x128：深色底 + 2x 最近邻待机首帧
    av = Image.new('RGBA', (128, 128), bg1 + (255,))
    av.alpha_composite(big, ((128 - big.width) // 2, max(4, 128 - big.height - 4)))
    av.save(os.path.join(IMG, 'avatars', nm + '.png'))
    # 立绘：沿用氛围底板 + 待机首帧
    up = spr.resize((spr.width * 5, spr.height * 5), Image.NEAREST)
    sprite_portrait(up, bg1=bg1, bg2=bg2).save(os.path.join(IMG, 'portraits', nm + '.png'))
    print('  ninja avatar/portrait', nm, spr.size)

# Itachi portrait: sharingan backdrop + sprite
it_sp = Image.open(os.path.join(IMG, 'units', 'itachi_idle.png')).convert('RGBA')
iw, ih = it_sp.size
_im = json.load(open(os.path.join(IMG, 'units', 'itachi_idle.json')))
f0 = it_sp.crop((0, 0, _im['w'], _im['h']))
it_big = f0.resize((f0.width * 5, f0.height * 5), Image.NEAREST)
# build dark red backdrop with 万花筒 sharingan
bg = Image.new('RGBA', (320, 320), (20, 8, 14, 255))
mg = Image.open(SRC1 + '/宇智波鼬/万花筒.png').convert('RGBA').resize((300, 300), Image.LANCZOS)
mg = ImageEnhance.Brightness(mg).enhance(0.85)
bg.alpha_composite(mg, (10, 10))
# dark gradient bottom
grad = Image.new('RGBA', (320, 320), (0, 0, 0, 0))
gp = grad.load()
for y in range(320):
    al = int(200 * max(0.0, (y - 90) / 230))
    for x in range(320):
        gp[x, y] = (12, 4, 10, al)
bg.alpha_composite(grad)
ox = (320 - it_big.width) // 2
oy = 320 - it_big.height + 6
bg.alpha_composite(it_big, (ox, oy))
bg.save(os.path.join(IMG, 'portraits', 'itachi.png'))
print('  portrait itachi', bg.size)

# Hashirama portrait from sprite (if ever needed)
hs = Image.open(os.path.join(IMG, 'units', 'hashirama_idle.png')).convert('RGBA')
if True:
    hw, hh = hs.size
    hf = hs.crop((0, 0, hw // 4, hh))
    hb = hf.resize((hf.width * 6, hf.height * 6), Image.LANCZOS)
    sprite_portrait(hb, bg1=(20, 26, 40), bg2=(60, 44, 30)).save(os.path.join(IMG, 'portraits', 'hashirama.png'))
    print('  portrait hashirama')

# ----------------------------------------------------------------------------
# 6. TITLE BACKGROUND
# ----------------------------------------------------------------------------
print('== backgrounds ==')
t = Image.open(os.path.join(GEN, 'title.png')).convert('RGB')
t.resize((1280, 720), Image.LANCZOS).save(os.path.join(IMG, 'bg_title.png'), quality=95)
# blurred dark version for menus / story backdrop
tb = t.resize((1280, 720), Image.LANCZOS).filter(ImageFilter.GaussianBlur(3))
tb = ImageEnhance.Brightness(tb).enhance(0.55)
tb.save(os.path.join(IMG, 'bg_story.png'))
print('  bg_title / bg_story')

# ----------------------------------------------------------------------------
# 7. AUDIO
# ----------------------------------------------------------------------------
print('== audio ==')
V = SRC1 + '/语言/羁绊鸣佐语音分享/'
# 2026-12-16 用户反馈角色语音未分类且错乱 → 先移除所有角色语音（原「语言/羁绊鸣佐语音分享」里的技能喊话、胜负语音等）；
# 只保留 BGM 与「大蛇丸素材/音效」里的技能音效；技能音效改由 js/audio.js 的 WebAudio synth_* 合成。
audio = {
    'bgm_menu.wav': V + 'mz_10th_bgm_nrt_loop.wav',
    'bgm_battle.wav': V + 'mz_10th_bgm_ssk_loop.wav',
    'bgm_boss.wav': V + 'mz_10th_jb_bgm_aoyi_1002.wav',
    'sfx_water.wav': SRC2 + '/音效/水遁.wav',
    'sfx_slam.wav': SRC2 + '/音效/摔砸.wav',
    'sfx_shed.wav': SRC2 + '/音效/蜕皮.wav',
    'sfx_edo.wav': SRC2 + '/音效/秽土转生.wav',
    'sfx_evil_laugh.wav': SRC2 + '/音效/邪笑.wav',
}
for dst, src in audio.items():
    try:
        shutil.copyfile(src, os.path.join(SFX, dst))
        print('  audio', dst, os.path.getsize(os.path.join(SFX, dst)) // 1024, 'KB')
    except Exception as e:
        print('  ERR audio', dst, e)

print('DONE')
