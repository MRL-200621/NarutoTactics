# -*- coding: utf-8 -*-
"""给 tools/build_single_html.js 接入单文件资源瘦身（WebP / MP3 / 字体子集）。"""
import io

p = 'D:/NarutoTactics/tools/build_single_html.js'
s = io.open(p, encoding='utf-8').read()


def rep(a, b, label):
    global s
    assert a in s, 'NOT FOUND: ' + label
    s = s.replace(a, b, 1)


rep("""const fs = require('fs');
const path = require('path');
const vm = require('vm');""",
"""const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');""", 'require')

rep("""function dataUri(rel) {
  const abs = path.join(ROOT, rel);
  const ext = path.extname(rel).toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  return 'data:' + mime + ';base64,' + fs.readFileSync(abs).toString('base64');
}""",
"""function dataUriFile(abs, mime) {
  return 'data:' + mime + ';base64,' + fs.readFileSync(abs).toString('base64');
}

function dataUri(rel) {
  const abs = path.join(ROOT, rel);
  const ext = path.extname(rel).toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  return dataUriFile(abs, mime);
}

/* 资源瘦身（WebP / MP3 / 字体子集）：调用 tools/slim_pack_assets.py，缓存于 _tmp/pack_opt/。
   任何一步失败时自动回退原文件，不影响单文件生成。 */
function buildSlimMeta(paths) {
  if (process.argv.includes('--no-slim')) {
    console.log('[slim] disabled by --no-slim');
    return null;
  }
  const optDir = path.join(ROOT, '_tmp', 'pack_opt');
  fs.mkdirSync(optDir, { recursive: true });
  const requestPath = path.join(optDir, 'request.json');
  const metaPath = path.join(optDir, 'meta.json');
  const req = {
    root: ROOT,
    cacheDir: path.join('_tmp', 'pack_opt', 'cache'),
    images: paths.filter(p => /\\.(png|jpe?g|webp)$/i.test(p)),
    audio: paths.filter(p => /\\.(wav|mp3|ogg)$/i.test(p)),
    font: 'assets/fonts/zpix.ttf',
  };
  fs.writeFileSync(requestPath, JSON.stringify(req), 'utf8');
  for (const py of ['python', 'python3']) {
    const r = spawnSync(py, [path.join(__dirname, 'slim_pack_assets.py'), '--request', requestPath, '--out', metaPath], { cwd: ROOT, encoding: 'utf8' });
    if (r.status === 0 && fs.existsSync(metaPath)) {
      if (r.stdout) process.stdout.write(r.stdout);
      try { return JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) { break; }
    }
    if (r.error && r.error.code === 'ENOENT') continue;
    if (r.stderr) console.error(r.stderr.slice(0, 600));
  }
  console.warn('[slim] optimizer unavailable/failed; falling back to original assets');
  return null;
}""", 'dataUri + slim meta')

old_block = """function build() {
  const t0 = Date.now();
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assetsMap = {};

  // 1) 资源 → data URI
  const paths = collectManifestPaths();
  const missing = [];
  for (const p of paths) {
    if (!fs.existsSync(path.join(ROOT, p))) { missing.push(p); continue; }
    assetsMap[p] = dataUri(p);
  }
  if (missing.length) throw new Error('缺少资源文件：\\n' + missing.join('\\n'));

  // 2) CSS 内联 + 字体内嵌
  let css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
  css = css.replace(/url\\((['"]?)\\.\\.\\/assets\\/fonts\\/zpix\\.ttf\\1\\)/g, 'url("' + dataUri('assets/fonts/zpix.ttf') + '")');"""

new_block = """function build() {
  const t0 = Date.now();
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assetsMap = {};

  // 1) 资源 → data URI（优先走瘦身版：WebP / MP3 / 字体子集）
  const paths = collectManifestPaths();
  const missing = [];
  for (const p of paths) {
    if (!fs.existsSync(path.join(ROOT, p))) missing.push(p);
  }
  if (missing.length) throw new Error('缺少资源文件：\\n' + missing.join('\\n'));
  const slim = buildSlimMeta(paths);
  const slimFiles = (slim && slim.files) || {};
  const usedMimes = {};
  let packedBytes = 0;
  for (const p of paths) {
    const meta = slimFiles[p];
    let abs = path.join(ROOT, p), mime = MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';
    let slimmed = false;
    if (meta && meta.file && fs.existsSync(meta.file)) { abs = meta.file; mime = meta.mime; slimmed = abs !== path.join(ROOT, p); }
    const uri = dataUriFile(abs, mime);
    assetsMap[p] = uri;
    packedBytes += uri.length;
    const tag = mime + (slimmed ? ' [slim]' : '');
    usedMimes[tag] = (usedMimes[tag] || 0) + 1;
  }

  // 2) CSS 内联 + 字体内嵌（字体子集仅在单文件内使用，源 assets/fonts/zpix.ttf 保持原样）
  let css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
  let fontUri;
  if (slim && slim.font && slim.font.file && fs.existsSync(slim.font.file)) fontUri = dataUriFile(slim.font.file, slim.font.mime || 'font/ttf');
  else fontUri = dataUri('assets/fonts/zpix.ttf');
  css = css.replace(/url\\((['"]?)\\.\\.\\/assets\\/fonts\\/zpix\\.ttf\\1\\)/g, 'url("' + fontUri + '")');"""

rep(old_block, new_block, 'build core')

rep("""  console.log('assets:', paths.length, '| scripts:', scripts.length, '| size:', sizeMB, 'MB', '| dt:', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}""",
"""  console.log('assets:', paths.length, '| scripts:', scripts.length, '| size:', sizeMB, 'MB', '| dt:', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  if (slim) console.log('[slim] packed payload (base64 in JSON):', (packedBytes / 1048576).toFixed(2), 'MB | mime:', JSON.stringify(usedMimes));
}""", 'log')

io.open(p, 'w', encoding='utf-8').write(s)
print('build_single_html.js patched')
