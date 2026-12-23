/* Minimal Chrome DevTools Protocol client for automated browser checks (Node 24 built-in WebSocket) */
const fs = require('fs');

async function connect(port) {
  port = port || 9223;
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find(p => p.type === 'page' && p.url.includes('NarutoTactics')) || list.find(p => p.type === 'page' && (p.url.includes('127.0.0.1') || p.url.includes('file://'))) || list.find(p => p.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method) events.push(m);
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (method, params = {}) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) return { error: r.result.exceptionDetails.exception ? r.result.exceptionDetails.exception.description : JSON.stringify(r.result.exceptionDetails) };
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async (file) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
  };
  const mouseMove = async (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const mouseClick = async (x, y, button = 'left') => {
    await mouseMove(x, y);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'left' ? 1 : 2, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1 });
  };
  const key = async (key, code, keyCode) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: code || key, windowsVirtualKeyCode: keyCode || 0 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: code || key, windowsVirtualKeyCode: keyCode || 0 });
  };
  const toClient = async (lx, ly) => {
    const r = await evalJs("(function(){const c=document.getElementById('game').getBoundingClientRect(); return {x:c.left,y:c.top,w:c.width,h:c.height};})()");
    return { x: r.x + lx / 1280 * r.w, y: r.y + ly / 720 * r.h };
  };
  const lclick = async (lx, ly, button = 'left') => { const p = await toClient(lx, ly); await mouseClick(p.x, p.y, button); };
  const lmove = async (lx, ly) => { const p = await toClient(lx, ly); await mouseMove(p.x, p.y); };
  const nav = async (url, waitMs = 2200) => {
    await send('Page.navigate', { url });
    await wait(waitMs);
  };
  return { send, evalJs, wait, shot, mouseMove, mouseClick, key, nav, lclick, lmove, events, close: () => ws.close() };
}

module.exports = { connect };

if (require.main === module) {
  (async () => {
    const [cmd, ...args] = process.argv.slice(2);
    const c = await connect();
    if (cmd === 'eval') console.log(JSON.stringify(await c.evalJs(args.join(' '))));
    else if (cmd === 'shot') await c.shot(args[0]);
    else if (cmd === 'click') await c.mouseClick(+args[0], +args[1], 'left');
    else if (cmd === 'rclick') await c.mouseClick(+args[0], +args[1], 'right');
    else if (cmd === 'move') await c.mouseMove(+args[0], +args[1]);
    else if (cmd === 'key') await c.key(args[0], args[1], +args[2] || 0);
    else if (cmd === 'nav') await c.nav(args[0], +args[1] || 2200);
    else if (cmd === 'lclick') await c.lclick(+args[0], +args[1], 'left');
    else if (cmd === 'lrclick') await c.lclick(+args[0], +args[1], 'right');
    else if (cmd === 'lmove') await c.lmove(+args[0], +args[1]);
    c.close();
  })().catch(e => { console.error(e); process.exit(1); });
}
