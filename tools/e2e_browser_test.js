/* 固定回归脚本：无头 Edge 全流程浏览器 E2E（第五章前篇 + 轻松剧情 + 重试本场 + 第六章衔接）
 *
 * 用法：node tools/e2e_browser_test.js [--url <页面URL>] [--shots <截图目录>]
 *   - 默认自动启动本地 http.server 与无头 Edge（端口自动挑选，结束自动清理）；
 *   - --url 可指定单文件：node tools/e2e_browser_test.js --url file:///D:/NarutoTactics/deploy/index.html
 *   - 需要已安装 Microsoft Edge（或设置 EDGE_PATH）与 Python（用于 http.server）
 */
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { connect } = require('./cdp.js');

const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
function argVal(flag, def) { const i = argv.indexOf(flag); return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def; }
const URL_ARG = argVal('--url', '');
const SHOTS_DIR = argVal('--shots', '');
if (SHOTS_DIR) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
function freePort() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}
function killTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(pid, 'SIGKILL');
  } catch (e) {}
}
function findBrowser() {
  const cands = [
    process.env.EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium',
  ].filter(Boolean);
  for (const p of cands) if (fs.existsSync(p)) return p;
  return null;
}

const results = [];
function ok(cond, name, detail) {
  if (!cond) throw new Error('E2E FAIL: ' + name + (detail ? ' :: ' + detail : ''));
  results.push(name);
  console.log('  ✓ ' + name);
}
async function waitFor(c, expr, timeout, label) {
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < timeout) {
    last = await c.evalJs(expr);
    if (last) return last;
    await sleep(120);
  }
  throw new Error('E2E TIMEOUT: ' + (label || expr) + ' (last=' + JSON.stringify(last) + ')');
}
async function shot(c, name) { if (SHOTS_DIR) { await sleep(120); await c.shot(path.join(SHOTS_DIR, name + '.png')); } }
async function skipDialoguesUntil(c, condExpr, timeout, label) {
  const t0 = Date.now();
  let nextSkip = 0;
  while (Date.now() - t0 < timeout) {
    const st = await c.evalJs(`(function(){const b=Game.battle; if(!b) return {done:false}; if(b.dialogue && Date.now()>${0}){ } return {done:(${condExpr}), dialog:!!b.dialogue, label:b.dialogue&&b.dialogue.label};})()`);
    if (st && st.done) return st;
    if (st && st.dialog && Date.now() >= nextSkip) {
      await c.evalJs('(function(){const b=Game.battle; if(b && b.dialogue) b.advanceDialogue(true);})()');
      nextSkip = Date.now() + 180;
    }
    await sleep(90);
  }
  throw new Error('E2E TIMEOUT skipping dialogues: ' + label);
}

(async () => {
  const browser = findBrowser();
  if (!browser) throw new Error('未找到 Edge/Chrome，可设置 EDGE_PATH');
  let server = null, edge = null, cdp = null;
  const profileDir = path.join(ROOT, '_tmp', 'e2e_profile_' + process.pid);
  try {
    let url = URL_ARG;
    if (!url) {
      const httpPort = await freePort();
      server = spawn('python', ['-m', 'http.server', String(httpPort), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
      url = `http://127.0.0.1:${httpPort}/index.html`;
      await sleep(800);
    }
    const cdpPort = await freePort();
    fs.rmSync(profileDir, { recursive: true, force: true });
    edge = spawn(browser, [
      '--headless=new', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--no-first-run',
      `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profileDir}`, '--window-size=1320,860', url,
    ], { stdio: 'ignore' });
    // 等 CDP 端口就绪
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        const list = await r.json();
        if (list.some(p => p.type === 'page' && (p.url.includes('127.0.0.1') || p.url.includes('file:')))) { ready = true; break; }
      } catch (e) {}
      await sleep(150);
    }
    if (!ready) throw new Error('无头浏览器未就绪');
    cdp = await connect(cdpPort);
    await waitFor(cdp, "typeof Game!=='undefined' && Game.scene==='title' && Assets.loadedAll === true", 15000, '游戏启动到标题页');

    // ---- 1. 启动 / 资源加载 ----
    const boot = await cdp.evalJs("JSON.stringify({chapters:CHAPTERS.length, failed:Assets.failed.length, loaded:Assets.loaded,total:Assets.total, pack: Object.keys(window.__PACK_ASSETS__||{}).length, err:Game._lastError||null})");
    const B = JSON.parse(boot);
    ok(B.chapters === 6 && B.failed === 0 && B.err === null, '启动：6 章、资源 0 失败（' + B.loaded + '/' + B.total + (B.pack ? '，单文件内嵌 ' + B.pack + ' 项' : '') + '）', boot);
    // 字体加载（单文件为 zpix 子集）+ BGM 播放（单文件为内嵌 MP3 data URI）
    await cdp.evalJs("document.fonts.ready.then(()=>true)");
    const fontOk = await cdp.evalJs("document.fonts.check('16px Zpix')");
    ok(!!fontOk, '字体 Zpix 加载成功（单文件使用子集字体）');
    ok(await cdp.evalJs("typeof StoryScripts!=='undefined' && Object.entries(StoryScripts.EVENT_HANDLERS).every(([ev,m])=>typeof Battle.prototype[m]==='function') && typeof Battle.prototype.initStory==='function' && typeof Battle.prototype.nextStoryEvent==='function'"), '剧情脚本模块：事件注册表全部事件都有对应 Battle 方法');
    const audioInfo = JSON.parse(await cdp.evalJs(`(async function(){ AudioMan.unlock(); AudioMan.playBgm('bgm_menu'); await new Promise(r=>setTimeout(r,650)); const a=AudioMan.bgm; return JSON.stringify({name:AudioMan.bgmName, has:!!a, paused:a?a.paused:null, t:a?a.currentTime:0, src:a?String(a.src).slice(0,24):''}); })()`));
    ok(audioInfo.has && audioInfo.paused === false && audioInfo.t > 0.1, 'BGM 播放正常（' + audioInfo.src + '…，t=' + Number(audioInfo.t).toFixed(2) + 's）', JSON.stringify(audioInfo));
    if (B.pack) {
      const packInfo = JSON.parse(await cdp.evalJs("(function(){const pack=window.__PACK_ASSETS__||{}; const vals=Object.values(pack); return JSON.stringify({webp:vals.filter(v=>v.startsWith('data:image/webp')).length, mp3:vals.filter(v=>v.startsWith('data:audio/mpeg')).length, png:vals.filter(v=>v.startsWith('data:image/png')).length});})()"));
      ok(packInfo.webp > 300 && packInfo.mp3 === 4, '单文件资源瘦身：WebP ' + packInfo.webp + ' 项 / PNG ' + packInfo.png + ' 项 / MP3 ' + packInfo.mp3 + ' 项');
    }

    // ---- 2. 章节选择 / 轻松剧情开关 ----
    await cdp.evalJs("Game.save.unlocked=6; Game.save.cleared=[1,2,3,4]; Game.save.easyStory=false; Game.goSelect()");
    await waitFor(cdp, "Game.scene==='select' && Game.sceneButtons.some(b=>b.action==='toggleEasyStory')", 4000, '章节选择页与轻松剧情开关');
    await cdp.evalJs("Game.handleAction({action:'toggleEasyStory'})");
    ok(await cdp.evalJs("Game.save.easyStory === true"), '轻松剧情开关：点击后 save.easyStory=true');
    const chLabels = await cdp.evalJs("JSON.stringify(Game.sceneButtons.filter(b=>b.action==='chapter').map(b=>b.id))");
    ok(chLabels === '[1,2,3,4,5,6]', '章节选择页显示 6 章卡片（3×2）');
    await shot(cdp, 'e2e_01_select_easy_on');

    // ---- 3. 第五章前篇：开场剧情 → 第一战（志乃加入 / 黑装束 / 轻松剧情生效）----
    await cdp.evalJs("Game.startChapter(CHAPTERS[4], {withStory:true})");
    await waitFor(cdp, "Game.scene==='story' && Game.story && Game.story.lines.length===14", 4000, '前篇章前剧情');
    ok(await cdp.evalJs("Game.story.lines.some(l=>l.who==='sasuke_black')"), '前篇章前剧情：佐助使用黑装束立绘/头像（sasuke_black）');
    for (let i = 0; i < 7; i++) { await cdp.evalJs("Game.storyAdvance(); Game.storyAdvance();"); await sleep(70); }
    await sleep(450);
    ok(await cdp.evalJs("Game.story && Game.story.lines[Game.story.idx] && Game.story.lines[Game.story.idx].bg==='scene_death_forest'"), '前篇章前剧情切至森林场景（bg scene_death_forest，水印已清理）');
    await shot(cdp, 'e2e_01b_story_forest_clean');
    await cdp.evalJs("Game.storySkip()");
    await waitFor(cdp, "Game.scene==='battle' && Game.battle && Game.battle.dialogue && Game.battle.dialogue.label==='森林追击 · 志乃登场'", 6000, '第一战志乃登场对白');
    await skipDialoguesUntil(cdp, "Game.battle.script.stage==='fight1' && !Game.battle.cinema && !Game.battle.dialogue", 4000, '第一战开始');
    const f1 = JSON.parse(await cdp.evalJs(`JSON.stringify((function(){const b=Game.battle, st=b.state.units; const sa=st.find(u=>u.key==='sasuke'), sh=st.find(u=>u.key==='shino'), ka=st.find(u=>u.key==='kankuro'); return {sa:{hp:sa.maxHp,atk:sa.atk,skin:sa.skin,idle:sa.sprite.idle,easy:!!sa._easyStoryApplied}, sh:{hp:sh.maxHp,easy:!!sh._easyStoryApplied}, ka:{hp:ka.maxHp,easy:!!ka._easyStoryApplied}, units:st.map(u=>u.key), err:Game._lastError||null};})())`));
    ok(f1.units.includes('sasuke') && f1.units.includes('shino') && f1.units.includes('kankuro') && f1.units.includes('temari'), '第一战：佐助+志乃 vs 勘九郎+手鞠（开场志乃自动加入）');
    ok(f1.sa.skin === 'black' && f1.sa.idle === 'sasuke_black_idle', '第一战：场上佐助为黑装束皮肤');
    const D_SASUKE_HP = 104, D_NARUTO_HP = 150, D_KANKURO_HP = 108;
    ok(f1.sa.hp === Math.round(D_SASUKE_HP * 1.15) && f1.sa.easy && f1.sh.easy && !f1.ka.easy && f1.ka.hp === D_KANKURO_HP, '轻松剧情模式：我方生命 +15% 生效、敌方不变（佐助 ' + f1.sa.hp + '，勘九郎 ' + f1.ka.hp + '）');
    await shot(cdp, 'e2e_02_fight1_easy');

    // ---- 4. 第一战战败 → 失败面板「重试本场」→ 只重开第一战 ----
    await cdp.evalJs("(function(){const b=Game.battle; for(const u of b.state.units) if(u.team==='ally' && u.alive){u.alive=false;u.hp=0;} b.checkAndFinish(); b.finishBattle();})()");
    await waitFor(cdp, "Game.battle.overlay==='defeat' && Game.battle.ui.overlayButtons.some(x=>x.action==='retryCh3Fight')", 3000, '第一战失败面板出现「重试本场」');
    await shot(cdp, 'e2e_03_fight1_defeat_retry');
    await cdp.evalJs("Game.battle._e2eOldBattle = true");
    await cdp.evalJs("(function(){const b=Game.battle; const r=b.ui.overlayButtons.find(x=>x.action==='retryCh3Fight').rect; b.handleOverlayClick(r.x+r.w/2, r.y+r.h/2, 'left');})()");
    await waitFor(cdp, "(()=>{const b=Game.battle; return b && b.dialogue && b.dialogue.label==='森林追击 · 志乃登场';})()", 5000, '重试第一战：直接进入第一场');
    await skipDialoguesUntil(cdp, "Game.battle.script.stage==='fight1' && !Game.battle.cinema && !Game.battle.dialogue", 4000, '重试第一战开始');
    const retry1 = JSON.parse(await cdp.evalJs("JSON.stringify({stage:Game.battle.script.stage, fresh:!Game.battle._e2eOldBattle, log:Game.battle.log.map(l=>l.text), easy:!!Game.battle.state.units.find(u=>u.key==='sasuke')._easyStoryApplied, err:Game._lastError||null})"));
    ok(retry1.stage === 'fight1' && retry1.fresh && retry1.log.some(t => t.includes('第一战 · 重试')) && retry1.easy, '第一战失败重试：只重开第一场并保留轻松剧情增益', JSON.stringify(retry1));

    // ---- 5. 第一战通关 → 断后/帕克剧情 → 第二战剧情必败 → 第七班集结 → 第三战砂分身 ----
    await cdp.evalJs("(function(){const b=Game.battle; for(const u of b.state.units) if(u.team==='enemy' && !u.isPuppet && u.alive){u.alive=false;u.hp=0;} b.checkAndFinish();})()");
    await waitFor(cdp, "Game.battle.dialogue && Game.battle.dialogue.label==='森林追击 · 断后'", 4000, '第一战通关进入断后对白');
    await skipDialoguesUntil(cdp, "Game.battle.script.stage==='fight2' && !Game.battle.cinema && !Game.battle.dialogue", 12000, '断后/瞬身/帕克 → 第二战');
    await sleep(350);
    ok(await cdp.evalJs("Game.battle.state.units.some(u=>u.key==='gaara_beast' && u.hp===240) && Game.battle.state.units.some(u=>u.key==='sasuke' && u.skin==='black' && u._easyStoryApplied)"), '第二战：半尾兽化我爱罗登场，佐助保持黑装束与轻松剧情增益');
    // 剧情必败：佐助倒下 → 不弹失败，直接进营救对白
    await cdp.evalJs("(function(){const b=Game.battle; const s=b.state.units.find(u=>u.key==='sasuke'&&u.team==='ally'); s.alive=false; s.hp=0; b.checkAndFinish();})()");
    await waitFor(cdp, "Game.battle.dialogue && Game.battle.dialogue.label==='森林追击 · 第七班集结'", 4000, '佐助倒下进入营救对白（不判负）');
    ok(await cdp.evalJs("Game.battle.overlay === null && Game.battle.state.over === null"), '第二战剧情必败：不出现失败结算');
    await skipDialoguesUntil(cdp, "Game.battle.script.stage==='fight3' && Game.battle.script.flags.clonesSpawned && !Game.battle.cinema && !Game.battle.dialogue", 12000, '营救对白 → 第三战+砂分身');
    const f3 = JSON.parse(await cdp.evalJs(`JSON.stringify((function(){const b=Game.battle, us=b.state.units; return {clones:us.filter(u=>u.isSandClone).map(u=>({name:u.name,hp:u.hp,maxHp:u.maxHp,skills:u.skills,alive:u.alive})), allies:us.filter(u=>u.team==='ally').map(u=>({key:u.key,hp:u.maxHp,easy:!!u._easyStoryApplied,skin:u.skin})), obj:b.objective, log:b.log.map(l=>l.text), err:Game._lastError||null};})())`));
    ok(f3.clones.length === 2 && f3.clones.every(c => c.hp === 180 && c.maxHp === 180 && c.skills.join(',') === 'gaara_basic,gaara_shuriken'), '第三战：两个砂分身各 180 血，拥有普攻+砂之手里剑');
    ok(f3.allies.some(a => a.key === 'naruto' && a.hp === Math.round(D_NARUTO_HP * 1.15) && a.easy) && f3.allies.some(a => a.key === 'sasuke' && a.skin === 'black' && a.easy), '第三战：第七班满血集结且轻松剧情 +15% 生效（鸣人 ' + f3.allies.find(a => a.key === 'naruto').hp + '）');
    ok(f3.obj.includes('随本体崩解'), '第三战任务目标说明：砂分身随本体崩解（非通关前置）');
    await shot(cdp, 'e2e_04_fight3_clones_easy');

    // ---- 6. 第三战战败 → 重试本场直接重开最终战（含砂分身）----
    await cdp.evalJs("(function(){const b=Game.battle; for(const u of b.state.units) if(u.team==='ally' && u.alive){u.alive=false;u.hp=0;} b.checkAndFinish(); b.finishBattle();})()");
    await waitFor(cdp, "Game.battle.overlay==='defeat' && Game.battle.ui.overlayButtons.some(x=>x.action==='retryCh3Fight')", 3000, '第三战失败面板出现「重试本场」');
    await cdp.evalJs("(function(){const b=Game.battle; const r=b.ui.overlayButtons.find(x=>x.action==='retryCh3Fight').rect; b.handleOverlayClick(r.x+r.w/2, r.y+r.h/2, 'left');})()");
    await waitFor(cdp, "(()=>{const b=Game.battle; return b && b.script && b.script.stage==='fight3' && b.script.flags.clonesSpawned && !b.cinema && !b.dialogue;})()", 6000, '重试第三战：直接开局最终战并召唤砂分身');
    const retry3 = JSON.parse(await cdp.evalJs("JSON.stringify({stage:Game.battle.script.stage, clones:Game.battle.state.units.filter(u=>u.isSandClone).length, log:Game.battle.log.map(l=>l.text), easy:!!Game.battle.state.units.find(u=>u.key==='naruto')._easyStoryApplied, alive:Game.battle.state.units.filter(u=>u.team==='ally'&&u.alive).map(u=>u.key), err:Game._lastError||null})"));
    ok(retry3.stage === 'fight3' && retry3.clones === 2 && retry3.alive.join(',') === 'naruto,sakura,sasuke' && retry3.easy && retry3.log.some(t => t.includes('最终战 · 重试')), '第三战失败重试：直接重开第七班 vs 我爱罗+2 砂分身');

    // ---- 7. 第三战收尾：两砂分身仍存活时把我爱罗压到 1 血 → 立即触发收尾、残存分身崩解 → 胜利 ----
    await cdp.evalJs("(function(){const g=Game.battle.state.units.find(u=>u.key==='gaara_beast'); g.hp=1;})()");
    await waitFor(cdp, "Game.battle.dialogue && Game.battle.dialogue.label==='森林追击 · 假寐之术'", 3000, '我爱罗 1 血立即进入假寐之术收尾');
    ok(await cdp.evalJs("Game.battle.state.units.filter(u=>u.isSandClone).every(u=>!u.alive) && Game.battle.log.some(l=>l.text.includes('砂分身随之崩解消散'))"), '收尾：未击败的砂分身随本体崩解（不需先清完分身）');
    await shot(cdp, 'e2e_05_finale_clones_dissolve');
    await skipDialoguesUntil(cdp, "Game.battle.overlay==='victory' && Game.battle.state.over==='win'", 12000, '假寐/一拳/揍醒 → 胜利结算');
    ok(await cdp.evalJs("Game.battle.state.over==='win' && !Game._lastError"), '第五章前篇胜利结算');

    // ---- 8. 章后对白 → 第六章后篇屋顶战（轻松剧情同样生效）----
    await cdp.evalJs("Game.onBattleCleared(Game.battle.chapter, Game.battle.state)");
    await waitFor(cdp, "Game.scene==='story' && Game.story && Game.story.lines.some(l=>l.who==='orochimaru')", 3000, '前篇章后对白（大蛇丸「好久不见，猿飞老师」）');
    await cdp.evalJs("Game.storySkip()");
    await waitFor(cdp, "Game.scene==='story' && Game.story && Game.story.lines.length===6", 3000, '自动进入第六章章前剧情');
    await cdp.evalJs("Game.storySkip()");
    await waitFor(cdp, "Game.scene==='battle' && Game.battle && Game.battle.script && Game.battle.script.id==='ch5_rooftop' && !Game.battle.dialogue", 6000, '第六章屋顶战斗');
    const ch6 = JSON.parse(await cdp.evalJs("JSON.stringify((function(){const b=Game.battle, us=b.state.units; const h=us.find(u=>u.key==='hokage'), o=us.find(u=>u.key==='orochimaru'); return {h:{hp:h.maxHp,easy:!!h._easyStoryApplied}, o:{hp:o.maxHp,easy:!!o._easyStoryApplied}, err:Game._lastError||null};})())"));
    ok(ch6.h.hp === Math.round(200 * 1.15) && ch6.h.easy && ch6.o.hp === 235 && !ch6.o.easy && ch6.err === null, '第六章后篇：三代火影享受轻松剧情增益（' + ch6.h.hp + '），大蛇丸不变（' + ch6.o.hp + '）');
    await shot(cdp, 'e2e_06_ch6_rooftop_easy');

    // ---- 8.5 回归：重构后第一至第四章脚本初始化仍可加载 ----
    const bootCh = JSON.parse(await cdp.evalJs("(function(){ const ids=[]; for(const i of [0,1,2,3]){ Game.startBattle(CHAPTERS[i], {skipStory:true}); ids.push(Game.battle && Game.battle.script && Game.battle.script.id); } return JSON.stringify({ids, err:Game._lastError||null}); })()"));
    ok(bootCh.ids.join(',') === 'ch1_ambush,ch2_death_forest,ch3_prelims,ch4_finals' && !bootCh.err, '第一至第四章脚本初始化回归通过（extract 模块后正常挂载）', JSON.stringify(bootCh));

    // ---- 9. 练习模式不受轻松剧情影响 ----
    await cdp.evalJs("Game.startBattle(Game.buildPracticeChapter(['naruto']), {skipStory:true})");
    await waitFor(cdp, "Game.battle && Game.battle.chapter.isPractice && Game.battle.state.units.some(u=>u.key==='naruto')", 4000, '进入练习模式');
    const prac = JSON.parse(await cdp.evalJs("JSON.stringify((function(){const u=Game.battle.state.units.find(u=>u.key==='naruto'); return {hp:u.maxHp, easy:!!u._easyStoryApplied, err:Game._lastError||null};})())"));
    ok(prac.hp === 150 && !prac.easy && prac.err === null, '练习模式不套用轻松剧情增益（鸣人 ' + prac.hp + '）');

    console.log('E2E PASSED (' + results.length + ' checks)');
  } finally {
    try { if (cdp) cdp.close(); } catch (e) {}
    killTree(edge && edge.pid);
    killTree(server && server.pid);
    await sleep(300);
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) {}
  }
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
