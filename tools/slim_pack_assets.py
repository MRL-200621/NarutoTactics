# -*- coding: utf-8 -*-
"""单文件打包资源瘦身器：由 tools/build_single_html.js 调用。

输入 request.json:
  { "images": ["assets/img/...png", ...],
    "audio": ["assets/sfx/....wav", ...],
    "font": "assets/fonts/zpix.ttf",
    "root": "D:/NarutoTactics",
    "cacheDir": "_tmp/pack_opt/cache" }
输出 meta.json:
  { "files": { "<原相对路径>": { "file": "<缓存绝对路径或原路径>", "mime": "image/webp" ... } },
    "font": { ... },
    "stats": { "origBytes": ..., "slimBytes": ... } }

策略：
- 场景/标题背景：WebP quality 82；立绘/头像/特写/奥义图：WebP quality 86；
- 像素动作条/特效/地块：WebP lossless（逐像素无损）；
- 每张图都与原 PNG 比大小，WebP 更大时保留原 PNG；
- 音频：ffmpeg libmp3lame 128k（BGM 与短音效；保留原 WAV 若更小/无 ffmpeg）；
- 字体：按游戏 JS/HTML/CSS 实际用到的字符做子集（+可打印 ASCII 与常用标点），缺少 fontTools 时保留原 TTF。
缓存按「源文件 mtime+size+参数」的 sha1 命名；源文件未变时不重复编码。
"""
import argparse, hashlib, json, os, shutil, subprocess, sys

MIME = {
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
    '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ttf': 'font/ttf',
}


def fkey(path, *parts):
    st = os.stat(path)
    raw = '|'.join([os.path.abspath(path), str(st.st_mtime_ns), str(st.st_size)] + [str(x) for x in parts])
    return hashlib.sha1(raw.encode('utf-8')).hexdigest()[:20]


def load_font_tools():
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
        return subset, TTFont
    except Exception:
        return None, None


def find_ffmpeg():
    exe = shutil.which('ffmpeg')
    if exe:
        return exe
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def opt_image(root, rel, cache_dir):
    from PIL import Image
    src = os.path.join(root, rel)
    p = rel.replace('\\', '/')
    low = p.lower()
    if '/scenes/' in low or low.endswith('bg_title.png') or low.endswith('bg_story.png'):
        mode, kw = 'lossy82', dict(format='WEBP', quality=82, method=6)
    elif '/units/' in low or '/fx/' in low or '/tiles/' in low:
        mode, kw = 'lossless', dict(format='WEBP', lossless=True, method=6)
    else:
        # portraits / avatars / cutins：插画类有损
        mode, kw = 'lossy86', dict(format='WEBP', quality=86, method=6)
    key = fkey(src, mode, 'v2')
    dst = os.path.join(cache_dir, key + '.webp')
    if not os.path.exists(dst):
        try:
            im = Image.open(src)
            # 有损不支持调色板，统一转 RGBA/RGB
            if kw.get('lossless'):
                if im.mode not in ('RGBA', 'RGB', 'LA', 'L'):
                    im = im.convert('RGBA')
            else:
                if im.mode == 'P':
                    im = im.convert('RGBA')
                elif im.mode not in ('RGBA', 'RGB'):
                    im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
            im.save(dst, **kw)
        except Exception as e:
            print('[slim] image fallback', rel, e, file=sys.stderr)
            return {'file': src, 'mime': MIME.get(os.path.splitext(src)[1].lower(), 'application/octet-stream'), 'orig': True}
    if os.path.getsize(dst) < os.path.getsize(src):
        return {'file': dst, 'mime': 'image/webp', 'orig': False}
    try:
        os.remove(dst)
    except Exception:
        pass
    return {'file': src, 'mime': MIME.get(os.path.splitext(src)[1].lower(), 'application/octet-stream'), 'orig': True}


def opt_audio(root, rel, cache_dir, ffmpeg):
    src = os.path.join(root, rel)
    if not ffmpeg:
        return {'file': src, 'mime': 'audio/wav', 'orig': True}
    is_bgm = 'bgm_' in os.path.basename(rel).lower()
    bitrate = '128k' if is_bgm else '112k'
    key = fkey(src, 'mp3', bitrate, 'v1')
    dst = os.path.join(cache_dir, key + '.mp3')
    if not os.path.exists(dst):
        r = subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-i', src, '-vn', '-codec:a', 'libmp3lame', '-b:a', bitrate, dst],
                           capture_output=True, text=True)
        if r.returncode != 0 or not os.path.exists(dst):
            print('[slim] audio fallback', rel, (r.stderr or '')[:160], file=sys.stderr)
            return {'file': src, 'mime': 'audio/wav', 'orig': True}
    if os.path.getsize(dst) < os.path.getsize(src):
        return {'file': dst, 'mime': 'audio/mpeg', 'orig': False}
    try:
        os.remove(dst)
    except Exception:
        pass
    return {'file': src, 'mime': 'audio/wav', 'orig': True}


def collect_font_text(root):
    chars = set(chr(i) for i in range(0x20, 0x7f))
    chars.update('，。！？；：、“”‘’（）【】《》「」『』…—·★☆●○◆◇▲▼↑↓←→～')
    files = []
    for sub in ('js',):
        d = os.path.join(root, sub)
        if os.path.isdir(d):
            for f in os.listdir(d):
                if f.lower().endswith('.js'):
                    files.append(os.path.join(d, f))
    for f in ('index.html', os.path.join('css', 'style.css')):
        fp = os.path.join(root, f)
        if os.path.exists(fp):
            files.append(fp)
    for fp in files:
        try:
            chars.update(open(fp, encoding='utf-8').read())
        except Exception:
            pass
    # 去掉控制字符
    return ''.join(sorted(c for c in chars if ord(c) >= 0x20))


def opt_font(root, rel, cache_dir):
    src = os.path.join(root, rel)
    fallback = {'file': src, 'mime': 'font/ttf', 'orig': True}
    subset, TTFont = load_font_tools()
    if not subset:
        return fallback
    text = collect_font_text(root)
    tkey = hashlib.sha1(text.encode('utf-8')).hexdigest()[:16]
    key = fkey(src, 'subset', tkey, 'v2')
    dst = os.path.join(cache_dir, key + '.ttf')
    if not os.path.exists(dst):
        try:
            font = TTFont(src)
            opts = subset.Options()
            try:
                opts.layout_features = ['*']
            except Exception:
                pass
            opts.name_IDs = ['*']
            opts.notdef_outline = True
            opts.recalc_bounds = True
            ss = subset.Subsetter(options=opts)
            ss.populate(text=text)
            ss.subset(font)
            font.save(dst)
        except Exception as e:
            print('[slim] font fallback', e, file=sys.stderr)
            return fallback
    if os.path.exists(dst) and os.path.getsize(dst) < os.path.getsize(src):
        return {'file': dst, 'mime': 'font/ttf', 'orig': False}
    return fallback


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--request', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    req = json.load(open(a.request, encoding='utf-8'))
    root = req['root']
    cache_dir = req['cacheDir']
    if not os.path.isabs(cache_dir):
        cache_dir = os.path.join(root, cache_dir)
    os.makedirs(cache_dir, exist_ok=True)
    ffmpeg = find_ffmpeg()
    files = {}
    stats = {'origBytes': 0, 'slimBytes': 0, 'imgOrig': 0, 'imgSlim': 0, 'audioOrig': 0, 'audioSlim': 0}
    for rel in req.get('images', []):
        src = os.path.join(root, rel)
        if not os.path.exists(src):
            continue
        meta = opt_image(root, rel, cache_dir)
        files[rel] = meta
        o = os.path.getsize(src); s = os.path.getsize(meta['file'])
        stats['origBytes'] += o; stats['slimBytes'] += s
        stats['imgOrig'] += o; stats['imgSlim'] += s
    for rel in req.get('audio', []):
        src = os.path.join(root, rel)
        if not os.path.exists(src):
            continue
        meta = opt_audio(root, rel, cache_dir, ffmpeg)
        files[rel] = meta
        o = os.path.getsize(src); s = os.path.getsize(meta['file'])
        stats['origBytes'] += o; stats['slimBytes'] += s
        stats['audioOrig'] += o; stats['audioSlim'] += s
    font = None
    if req.get('font'):
        fs = os.path.join(root, req['font'])
        if os.path.exists(fs):
            font = opt_font(root, req['font'], cache_dir)
            o = os.path.getsize(fs); s = os.path.getsize(font['file'])
            stats['origBytes'] += o; stats['slimBytes'] += s
            stats['fontOrig'] = o; stats['fontSlim'] = s
    json.dump({'files': files, 'font': font, 'stats': stats}, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)
    print('[slim] images %dK->%dK audio %dK->%dK font %dK->%dK total %dK->%dK' % (
        stats['imgOrig'] // 1024, stats['imgSlim'] // 1024,
        stats['audioOrig'] // 1024, stats['audioSlim'] // 1024,
        stats.get('fontOrig', 0) // 1024, stats.get('fontSlim', 0) // 1024,
        stats['origBytes'] // 1024, stats['slimBytes'] // 1024))


if __name__ == '__main__':
    main()
