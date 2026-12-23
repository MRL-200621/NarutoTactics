# -*- coding: utf-8 -*-
"""重置佐助形象：从用户新动作表 `佐助/佐助.png` 导入全套动作条。

动作表为粉底 [255,127,199] 合成表（与小李式模板一致），包含：
  Standard Pose(4) / Attack(6) / Preform Jutsu(5) / Hurt(2) /
  Skill 三行（第一行 7 帧：瞬移上挑击飞；第二行 5 帧：上方追击；第三行 10 帧：两连击+击落）/
  Skill2(8 帧，豪火球) / move(8 帧)。
切片结果来自 `sheet_slice.py`（work/sasuke_reset/slice/slice.json），此处按行重组为 9 个动作块，
使用 auto_align 统一朝向/脚底或重心对齐，输出 `sasuke_*` 动作条到 assets/img/units。

保留不动：`sasuke_seal`、`sasuke_chidori_finish`、`sasuke_dash_kick`、`sasuke_flip_kick`、
`cutin_chidori`、立绘/头像（奥义演出与「体术连段」旧演出仍使用这些素材）。

用法：py -3 work/build_sasuke_reset_assets.py
"""
import os
import sys
import json
import shutil

sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/佐助/佐助.png'
OUT_UNITS = os.path.join(ROOT, 'assets', 'img', 'units')
WORK = os.path.join(ROOT, 'work', 'sasuke_reset')
SLICE_JSON = os.path.join(WORK, 'slice', 'slice.json')
BG = [255, 127, 199]

# 动作块：(slice action 名, 帧下标列表, 逐帧时长 ms)
BLOCKS = {
    'idle': ('action_0', list(range(0, 4)), [200, 200, 220, 200]),
    'attack': ('action_1', list(range(0, 6)), [80, 70, 70, 130, 70, 120]),
    'cast': ('action_2', list(range(0, 5)), [110, 140, 140, 160, 200]),
    'hurt': ('action_3', list(range(0, 2)), [140, 200]),
    'lion1': ('action_4', list(range(0, 7)), [70, 50, 90, 70, 70, 110, 80]),
    'lion2': ('action_4', list(range(7, 12)), [60, 80, 90, 80, 100]),
    'lion3': ('action_4', list(range(12, 22)), [60, 100, 80, 70, 80, 70, 90, 90, 90, 140]),
    'fireball': ('action_5', list(range(0, 8)), [35, 40, 45, 50, 80, 90, 90, 110]),
    'move': ('action_5', list(range(8, 16)), [70, 70, 70, 70, 70, 70, 70, 80]),
}


def build_manifest():
    sm = json.load(open(SLICE_JSON, encoding='utf-8'))
    blocks_by_name = {b['name']: b for b in sm['blocks']}
    blocks, counts = [], []
    for name, (src_blk, idxs, durs) in BLOCKS.items():
        fr = blocks_by_name[src_blk]['frames']
        frames = [[int(round(float(v))) for v in fr[i]] for i in idxs]
        assert len(frames) == len(durs), name
        blocks.append({
            'name': name, 'label': None,
            'bands': [[min(f[1] for f in frames), max(f[3] for f in frames)]],
            'frames': frames, 'durs': durs,
            'stats': {'n': len(frames), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
        })
        counts.append(len(frames))
    return {
        'src': SRC, 'size': list(sm['size']), 'bg': BG, 'thresh': 30,
        'params': {'custom': 'sasuke_reset'}, 'labels': [], 'art': [],
        'blocks': blocks, 'counts': counts, 'warnings': [],
    }


def main():
    from auto_align import auto_align
    align_dir = os.path.join(WORK, 'aligned')
    os.makedirs(align_dir, exist_ok=True)
    manifest = build_manifest()
    json.dump(manifest, open(os.path.join(WORK, 'slice', 'manifest_sasuke.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    dur_spec = ';'.join('%s=%s' % (n, ','.join(str(d) for d in BLOCKS[n][2])) for n in BLOCKS)
    rep = auto_align(SRC, manifest, align_dir, prefix='sasuke_', pad=1, facing='auto', durations=dur_spec,
                     anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[sasuke] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'], f['source'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-18s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%d' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m['ch']))
    for n in rep.get('notes', []):
        print('  note:', n)
    # 备份旧动作条（仅首次）
    backup = os.path.join(WORK, 'backup_old')
    os.makedirs(backup, exist_ok=True)
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            old = os.path.join(OUT_UNITS, b['fullName'] + ext)
            bak = os.path.join(backup, b['fullName'] + ext)
            if os.path.exists(old) and not os.path.exists(bak):
                shutil.copy2(old, bak)
            shutil.copy2(os.path.join(align_dir, b['fullName'] + ext), old)
    json.dump(rep, open(os.path.join(WORK, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('copied', len(rep['blocks']), 'strips ->', OUT_UNITS)


if __name__ == '__main__':
    main()
