/* 单文件打包：把 index.html / css / 全部 js / 全部图片·音频·字体内嵌为一个「双击即玩」的 HTML
 *
 * 用法：node tools/build_single_html.js [输出路径]
 * 默认输出：dist/火影忍者-忍界战棋.html
 *
 * 原理：
 *   1) 运行时资源映射 window.__PACK_ASSETS__（相对路径 → data URI）内嵌在 HTML 里；
 *      js/assets.js、js/audio.js 里的 resolveAssetUrl 会优先取映射，找不到时仍走原相对路径。
 *   2) CSS 里的 zpix.ttf 字体转为 data URI。
 *   3) 资源清单直接复用 js/assets.js 的 parseManifest()（与游戏实际加载列表完全一致），
 *      音频取 assets/sfx 下全部 wav（BGM + 采样音效）。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_OUT = path.join(ROOT, 'dist', '火影忍者-忍界战棋.html');
const outPath = path.resolve(process.argv[2] || DEFAULT_OUT);

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function dataUri(rel) {
  const abs = path.join(ROOT, rel);
  const ext = path.extname(rel).toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  return 'data:' + mime + ';base64,' + fs.readFileSync(abs).toString('base64');
}

function collectManifestPaths() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'assetmeta.js'), 'utf8'), sandbox, { filename: 'assetmeta.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'assets.js'), 'utf8'), sandbox, { filename: 'assets.js' });
  const list = sandbox.window.Assets.parseManifest();
  const paths = [];
  const seen = new Set();
  for (const [, p] of list) {
    if (!seen.has(p)) { seen.add(p); paths.push(p); }
  }
  // 音频：BGM 与 wav 采样音效（new Audio('assets/sfx/<name>.wav')）
  const sfxDir = path.join(ROOT, 'assets', 'sfx');
  for (const f of fs.readdirSync(sfxDir).sort()) {
    if (!/\.(wav|mp3|ogg)$/i.test(f)) continue;
    const p = 'assets/sfx/' + f;
    if (!seen.has(p)) { seen.add(p); paths.push(p); }
  }
  return paths;
}

function build() {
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
  if (missing.length) throw new Error('缺少资源文件：\n' + missing.join('\n'));

  // 2) CSS 内联 + 字体内嵌
  let css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
  css = css.replace(/url\((['"]?)\.\.\/assets\/fonts\/zpix\.ttf\1\)/g, 'url("' + dataUri('assets/fonts/zpix.ttf') + '")');

  // 3) 脚本按 index.html 中的顺序内联
  const scriptRe = /<script\s+src="([^"]+)"><\/script>/g;
  const scripts = [];
  let m;
  while ((m = scriptRe.exec(html))) scripts.push(m[1]);
  if (!scripts.length) throw new Error('index.html 中未找到脚本引用');
  let jsConcat = '';
  for (const rel of scripts) {
    let code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    // 理论上不存在，但保险起见避免提前闭合 <script>
    code = code.replace(/<\/script/gi, '<\\/script');
    jsConcat += '\n/* ===== ' + rel + ' ===== */\n' + code;
  }

  // 4) 组装单文件（资源 JSON 单独放 application/json，避免巨大的 JS 字面量拖慢解析）
  const packJson = JSON.stringify(assetsMap).replace(/</g, '\\u003c');
  const out = [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>火影忍者 · 忍界战棋</title>',
    '<style>',
    css,
    '</style>',
    '</head>',
    '<body>',
    '<div id="wrap">',
    '  <canvas id="game" width="1280" height="720"></canvas>',
    '</div>',
    '<!-- 单文件打包版：以下为内嵌资源映射（相对路径 → data URI），由 tools/build_single_html.js 生成 -->',
    '<script type="application/json" id="pack-assets">' + packJson + '</script>',
    '<script>(function(){try{window.__PACK_ASSETS__=JSON.parse(document.getElementById("pack-assets").textContent);}catch(e){window.__PACK_ASSETS__=null;console.error("pack assets parse failed",e);}})();</script>',
    '<script>' + jsConcat + '</script>',
    '</body>',
    '</html>',
  ].join('\n');

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, out, 'utf8');
  const sizeMB = (Buffer.byteLength(out, 'utf8') / 1048576).toFixed(2);
  console.log('built:', outPath);
  console.log('assets:', paths.length, '| scripts:', scripts.length, '| size:', sizeMB, 'MB', '| dt:', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

build();
