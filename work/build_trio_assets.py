# -*- coding: utf-8 -*-
"""Build selected action strips for the Sound trio (Zaku / Dosu / Kin) using the
naruto-tactics-character-workflow machinery (slice previews -> facing -> auto_align -> art)."""
import sys, os, json, shutil

sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-action-slice/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-auto-align/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/sprite-sheet-facing-normalize/scripts')
sys.path.insert(0, r'C:/Users/98036/.agents/skills/naruto-tactics-character-workflow/scripts')

from PIL import Image
from sheet_slice import render_previews
from auto_align import auto_align, parse_durations
from import_character_sheet import process_artworks

ROOT = 'D:/NarutoTactics'
OUT_IMG = os.path.join(ROOT, 'assets', 'img')
BG = [0, 128, 0]

CHARS = {
    'zaku': {
        'name': '萨克·镫', 'src': 'C:/Users/98036/Downloads/萨克.png', 'key': 'zaku',
        'head': (17, 8, 111, 104),
        'blocks': {
            'idle': ([(16, 151, 53, 203), (67, 151, 103, 203), (114, 151, 150, 203), (158, 150, 194, 203)],
                     [220, 220, 260, 260]),
            'move': ([(20, 257, 64, 302), (83, 254, 121, 302), (135, 254, 178, 302), (188, 254, 235, 302),
                      (241, 252, 278, 302), (289, 253, 329, 302)], [80] * 6),
            'attack': ([(19, 483, 53, 536), (65, 485, 112, 536), (124, 485, 176, 536), (188, 486, 225, 536),
                        (241, 483, 277, 536), (295, 487, 332, 536), (344, 493, 399, 536), (405, 490, 442, 536),
                        (454, 491, 490, 536), (500, 486, 537, 536), (554, 482, 586, 536), (594, 490, 641, 536),
                        (651, 487, 692, 536), (702, 488, 747, 536), (765, 490, 812, 536), (823, 486, 860, 536)],
                       [80, 50, 35, 35, 35, 35, 50, 45, 35, 35, 45, 40, 40, 40, 45, 70]),
            'cast': ([(27, 593, 59, 647), (76, 594, 107, 647), (119, 593, 151, 647), (159, 601, 206, 647),
                      (216, 598, 257, 647), (267, 599, 312, 647), (330, 601, 377, 647), (388, 597, 425, 647)],
                     [80, 70, 70, 80, 80, 90, 110, 140]),
            'slam': ([(36, 811, 68, 865), (88, 812, 119, 865), (131, 811, 163, 865), (173, 813, 205, 865),
                      (214, 822, 251, 865), (261, 828, 303, 865), (313, 828, 359, 865), (365, 829, 418, 865),
                      (427, 826, 465, 865), (478, 828, 517, 865), (526, 832, 562, 865), (572, 829, 607, 865),
                      (622, 827, 656, 865), (670, 813, 707, 865)],
                     [80, 70, 70, 70, 70, 80, 80, 90, 90, 100, 110, 130, 150, 160]),
            'guard': ([(394, 158, 426, 208)], [420]),
            'hurt': ([(17, 368, 53, 416), (65, 365, 101, 416), (113, 371, 146, 416)], [110, 110, 140]),
            'faint': ([(157, 400, 209, 416), (215, 383, 255, 416), (268, 400, 320, 416)], [140, 180, 300]),
        },
        'anchor_modes': {'move': 'centroid'},
    },
    'dosu': {
        'name': '托斯·砧', 'src': 'C:/Users/98036/Downloads/多斯.png', 'key': 'dosu',
        'head': (263, 28, 426, 124),
        'blocks': {
            'idle': ([(28, 200, 68, 243), (74, 200, 113, 243), (123, 200, 163, 243), (170, 200, 210, 244)],
                     [220, 220, 260, 260]),
            'move': ([(335, 304, 386, 350), (399, 305, 449, 353), (460, 307, 511, 355), (521, 308, 572, 355),
                      (581, 308, 632, 356)], [80] * 5),
            'attack': ([(20, 942, 67, 985), (97, 939, 180, 985), (194, 942, 291, 988), (309, 943, 418, 989),
                        (13, 1007, 144, 1053), (159, 1007, 242, 1053), (302, 1009, 385, 1055)],
                       [90, 80, 70, 70, 80, 110, 150]),
            'special': ([(12, 769, 95, 815), (104, 769, 193, 817), (193, 769, 245, 817), (256, 770, 334, 816),
                         (339, 771, 401, 818), (409, 774, 465, 819)],
                        [80, 90, 90, 80, 80, 110]),
            'charge': ([(18, 711, 65, 754), (73, 705, 112, 754), (123, 706, 162, 754), (172, 706, 211, 754),
                        (223, 706, 262, 754), (274, 706, 313, 754), (324, 706, 363, 754)],
                       [80, 80, 90, 90, 90, 100, 140]),
            'ult': ([(13, 830, 65, 874), (74, 831, 126, 874), (138, 832, 194, 877), (202, 830, 245, 877),
                     (257, 830, 302, 877), (313, 829, 396, 878), (396, 829, 484, 878), (484, 829, 558, 878),
                     (560, 832, 643, 878), (644, 833, 727, 879)],
                    [70, 70, 70, 70, 80, 70, 70, 80, 100, 160]),
            'hurt': ([(23, 608, 71, 657), (88, 606, 126, 658), (146, 619, 202, 657)], [110, 110, 140]),
            'faint': ([(289, 626, 341, 655), (356, 630, 412, 654), (528, 626, 584, 650)], [140, 220, 320]),
        },
        'anchor_modes': {'move': 'centroid'},
    },
    'kin': {
        'name': '金·槌', 'src': 'C:/Users/98036/Downloads/金.png', 'key': 'kin',
        'head': (36, 105, 168, 246),
        'blocks': {
            'idle': ([(13, 313, 37, 366), (52, 313, 79, 366), (92, 313, 123, 366), (132, 313, 167, 366),
                      (180, 313, 211, 366), (222, 313, 249, 366)], [200, 200, 220, 240, 240, 260]),
            'move': ([(12, 508, 64, 559), (77, 507, 115, 560), (122, 506, 160, 560), (168, 509, 217, 560),
                      (225, 514, 261, 560), (274, 513, 314, 560)], [80] * 6),
            'attack': ([(8, 857, 40, 901), (65, 845, 106, 901), (119, 844, 155, 901), (171, 856, 218, 901),
                        (228, 856, 272, 901), (287, 854, 320, 901), (335, 852, 373, 901), (394, 861, 431, 901),
                        (457, 845, 505, 901), (524, 844, 566, 901), (586, 850, 625, 901)],
                       [70, 50, 50, 45, 45, 45, 45, 50, 50, 50, 70]),
            'cast': ([(26, 1248, 61, 1292), (78, 1246, 126, 1292), (140, 1247, 173, 1292)], [120, 140, 200]),
            'bell': ([(21, 1405, 56, 1449), (73, 1403, 121, 1449), (135, 1404, 168, 1449)], [130, 160, 240]),
            'up': ([(7, 976, 43, 1018), (55, 987, 100, 1018), (113, 954, 156, 1019), (170, 952, 211, 1019),
                    (228, 966, 269, 1019), (281, 985, 320, 1018), (332, 986, 367, 1018), (379, 976, 419, 1018)],
                   [70, 60, 60, 60, 70, 80, 100, 140]),
            'hurt': ([(12, 753, 49, 799), (68, 758, 101, 799), (125, 759, 170, 799)], [110, 110, 140]),
            'faint': ([(125, 759, 170, 799), (190, 773, 246, 797), (255, 775, 307, 790)], [140, 200, 380]),
        },
        'anchor_modes': {'move': 'centroid'},
    },
}


def build(key):
    cfg = CHARS[key]
    src = cfg['src']
    img = Image.open(src).convert('RGB')
    W, H = img.size
    hx0, hy0, hx1, hy1 = cfg['head']
    art = [{'x0': hx0, 'y0': hy0, 'x1': hx1, 'y1': hy1, 'area': (hx1 - hx0) * (hy1 - hy0)}]
    blocks = []
    counts = []
    for nm, (frames, durs) in cfg['blocks'].items():
        blocks.append({
            'name': nm, 'label': None,
            'bands': [[min(f[1] for f in frames), max(f[3] for f in frames)]],
            'frames': [list(f) for f in frames],
            'stats': {'n': len(frames), 'median_w': 0, 'median_h': 0, 'max_w': 0, 'max_h': 0},
            'durs': durs,
        })
        counts.append(len(frames))
    manifest = {
        'src': src, 'size': [W, H], 'bg': BG, 'thresh': 22,
        'params': {'custom': 'sound_trio_selected_actions'}, 'labels': [], 'art': art,
        'blocks': blocks, 'counts': counts, 'warnings': [],
    }
    work = os.path.join(ROOT, 'work', key)
    slice_dir = os.path.join(work, 'slice')
    align_dir = os.path.join(work, 'aligned')
    os.makedirs(slice_dir, exist_ok=True)
    os.makedirs(align_dir, exist_ok=True)
    json.dump(manifest, open(os.path.join(slice_dir, 'slice.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    render_previews(manifest, img, slice_dir)
    dur_spec = ';'.join('%s=%s' % (nm, ','.join(str(d) for d in durs)) for nm, (frames, durs) in cfg['blocks'].items())
    rep = auto_align(src, manifest, align_dir, prefix=key + '_', pad=1, facing='auto',
                     durations=dur_spec, anchor_modes=cfg['anchor_modes'])
    f = rep['facing']
    print('[%s] facing verdict=%s conf=%s score=%s -> source=%s mirrored=%s post=%s' % (
        key, f['verdict']['facing'], f['verdict']['confidence'], f['verdict']['score'],
        f['source'], f['mirrored'], (f['post'] or {}).get('facing')))
    for b in rep['blocks']:
        m = b['meta']
        print('  %-16s %-8s %3dx%-3d n=%2d dur=%4dms anchor=%s ch=%d' % (
            b['fullName'], b['mode'], m['w'], m['h'], m['n'], sum(m['durs']), m['anchor'], m['ch']))
    for n in rep.get('notes', []):
        print('  note:', n)
    art_box = '%d,%d,%d,%d' % (hx0, hy0, hx1, hy1)
    art_rep = process_artworks(src, manifest, key, ROOT, work,
                               tachie_box=art_box, cutin_box=art_box, avatar_box=art_box)
    print('  art:', {k: art_rep.get(k) for k in ('portrait', 'avatar', 'cutin')})
    # copy strips + art into game
    for b in rep['blocks']:
        for ext in ('.png', '.json'):
            sf = os.path.join(align_dir, b['fullName'] + ext)
            df = os.path.join(OUT_IMG, 'units', b['fullName'] + ext)
            shutil.copy2(sf, df)
    for k in ('portrait', 'avatar', 'cutin'):
        if art_rep.get(k) and art_rep[k].get('file'):
            sf = os.path.join(ROOT, art_rep[k]['file'])
            df = os.path.join(ROOT, art_rep[k]['file'])
            assert os.path.exists(sf), sf
    summary = {'key': key, 'name': cfg['name'], 'slice': manifest, 'align': rep, 'art': art_rep}
    json.dump(summary, open(os.path.join(work, 'import_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    for k in (sys.argv[1:] or ['zaku', 'dosu', 'kin']):
        print('====', k)
        build(k)
