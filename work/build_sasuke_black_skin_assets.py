# -*- coding: utf-8 -*-
"""佐助皮肤「黑装束」：从用户动作表 `佐助/佐助黑衣.png` 导入与原色佐助一一对应的动作条。

动作表与 `佐助/佐助.png` 同模板（703×704，粉底 [255,127,199]），切片来自
`sheet_slice.py`（work/sasuke_black/slice/slice.json）。动作块映射与原色 `work/build_sasuke_reset_assets.py`
完全一致，输出前缀 `sasuke_black_`，写入 assets/img/units：
  idle(4) / attack(5：黑衣表 Attack 行只画了 5 帧，缺原色第 6 帧收势；总时长保持 540ms 由末帧停留补齐) /
  cast(5) / hurt(2) / lion1(7) / lion2(5) / lion3(10) / fireball(8) / move(8)
其中 move 用重心锚点，其余用地面锚点；朝向 auto 判定。
不覆盖原色 `sasuke_*` 动作条；奥义（sasuke_seal / sasuke_chidori_finish）与体术连段
（sasuke_dash_kick / sasuke_flip_kick）不在动作表内，皮肤下共用原素材。

用法：py -3 work/build_sasuke_black_skin_assets.py
"""
import os
import sys
import json

sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')

ROOT = 'D:/NarutoTactics'
SRC = 'D:/BaiduNetdiskDownload/忍界战旗素材/佐助/佐助黑衣.png'
OUT_UNITS = os.path.join(ROOT, 'assets', 'img', 'units')
WORK = os.path.join(ROOT, 'work', 'sasuke_black')
SLICE_JSON = os.path.join(WORK, 'slice', 'slice.json')
BG = [255, 127, 199]
PREFIX = 'sasuke_black_'

# 动作块：(slice action 名, 帧下标列表, 逐帧时长 ms) —— 与原色 9 条一一对应
BLOCKS = {
    'idle': ('action_0', list(range(0, 4)), [200, 200, 220, 200]),
    'attack': ('action_1', list(range(0, 5)), [80, 70, 70, 130, 190]),
    'cast': ('action_2', list(range(0, 5)), [110, 140, 140, 160, 200]),
    'hurt': ('action_3', list(range(0, 2)), [140, 200]),
    'lion1': ('action_4', list(range(0, 7)), [70, 50, 90, 70, 70, 110, 80]),
    'lion2': ('action_4', list(range(7, 12)), [60, 80, 90, 80, 100]),
    'lion3': ('action_4', list(range(12, 22)), [60, 100, 80, 70, 80, 70, 90, 90, 90, 140]),
    'fireball': ('action_5', list(range(0,8)), [35, 40, 45, 50, 80, 90, 90, 110]),
    'move': ('action_5', list(range(8, 16)), [70, 70, 70, 70, 70, 70, 70, 80]),
}
# 与原色动作条的帧数对照（attack 黑衣表为 5 帧，其余必须一致）
COLOR_COUNTS = {'idle': 4, 'attack': 6, 'cast': 5, 'hurt': 2, 'lion1': 7, 'lion2': 5, 'lion3': 10, 'fireball': 8, 'move': 8}
# 与原色动作条的总时长对照（ms）
COLOR_DURS = {'idle': 820, 'attack': 540, 'cast': 750, 'hurt': 340, 'lion1': 540, 'lion2': 410, 'lion3': 870, 'fireball': 540, 'move': 570}


def build_manifest():
    sm = json.load(open(SLICE_JSON, encoding='utf-8'))
    blocks_by_name = {b['name']: b for b in sm['blocks']}
    blocks, counts = [], []
    for name, (src_blk, idxs, durs) in BLOCKS.items():
        fr = blocks_by_name[src_blk]['frames']
        assert len(idxs) == COLOR_COUNTS[name] or (name == 'attack' and len(idxs) == 5), (name, len(idxs))
        assert max(idxs) < len(fr), (name, 'slice has', len(fr), 'frames')
        frames = [[int(round(float(v))) for v in fr[i]] for i in idxs]
        assert len(frames) == len(durs), name
        assert sum(durs) == COLOR_DURS[name], (name, sum(durs))
        blocks.append({
            'name': name, 'label': None,
            'bands': [[min(f[1] for f in frames), max(f[3] for f in frames)]],
            'frames': frames, 'durs': durs,
            'stats': {'n': len(frames), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
        })
        counts.append(len(frames))
    return {
        'src': SRC, 'size': list(sm['size']), 'bg': BG, 'thresh': 30,
        'params': {'custom': 'sasuke_black_skin'}, 'labels': [], 'art': [],
        'blocks': blocks, 'counts': counts, 'warnings': [],
    }


def main():
    from auto_align import auto_align
    align_dir = os.path.join(WORK, 'aligned')
    os.makedirs(align_dir, exist_ok=True)
    manifest = build_manifest()
    json.dump(manifest, open(os.path.join(WORK, 'slice', 'manifest_sasuke_black.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    dur_spec = ';'.join('%s=%s' % (n, ','.join(str(d) for d in BLOCKS[n][2])) for n in BLOCKS)
    rep = auto_align(SRC, manifest, align_dir, prefix=PREFIX, pad=1, facing='auto', durations=dur_spec,
                     anchor_modes={'move': 'centroid'})
    f = rep['facing']
    print('[sasuke_black] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s' % (
        f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'], f['source'], f['mirrored']))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-24s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%d' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m['ch']))
    for n in rep.get('notes', []):
        print('  note:', n)
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            src = os.path.join(align_dir, b['fullName'] + ext)
            dst = os.path.join(OUT_UNITS, b['fullName'] + ext)
            with open(src, 'rb') as fi, open(dst, 'wb') as fo:
                fo.write(fi.read())
    json.dump(rep, open(os.path.join(WORK, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('copied', len(rep['blocks']), 'strips ->', OUT_UNITS)


if __name__ == '__main__':
    main()
