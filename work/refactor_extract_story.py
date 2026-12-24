# -*- coding: utf-8 -*-
"""维护性重构：把 battle.js 里的各章剧情脚本抽到 js/story_scripts.js，
并引入统一的「事件名 → 处理方法」注册表（StoryScripts.EVENT_HANDLERS / invoke）。"""
import io

ROOT = 'D:/NarutoTactics/'
bp = ROOT + 'js/battle.js'
sp = ROOT + 'js/story_scripts.js'
lines = io.open(bp, encoding='utf-8').read().splitlines(True)

# 原文件行号（1-indexed）区间，均含首尾：initStory / nextStoryEvent+nextCh* / 全部故事方法和重试辅助
ranges = [(273, 365), (419, 492), (590, 1947)]


def seg(a, b):
    return ''.join(lines[a - 1:b])


init_story = seg(273, 365)
next_events = seg(419, 492)
story_methods = seg(590, 1947)

# 缩进统一为方法对象里的 4 空格（原 class 方法同样 4 空格，直接沿用）
methods_body = init_story + '\n' + next_events + '\n' + story_methods

header = """/* NarutoTactics - chapter story scripts & unified event registry
 *
 * 2026-12-24 维护性重构：从 js/battle.js 抽出全部章节剧情脚本（第一章至第六章）、
 * 章节专用保护/换场/重试逻辑与事件路由表，battle.js 仅保留通用战斗引擎与 runStory 调度。
 * 依赖：Core / AudioMan / DIALOGUES / SKILLS / ASSET_META 等全局；MAP_Y / TILE / C 由 battle.js 注入。
 * 新增章节剧情时：在 install() 的 methods 里加方法，并在 EVENT_HANDLERS 注册「事件名 → 方法名」。
 */
(function (root) {
  'use strict';

  // 事件名 → Battle 方法名（事件名由 next*Event() 返回；需要数字参数的事件见 eventArgs）
  const EVENT_HANDLERS = {
    // 第一章 · 雾中大桥
    kakashiJoin: 'storyKakashiJoin',
    phase2Start: 'storyPhase2',
    phase3Start: 'storyPhase3',
    // 第二章 · 死亡森林
    ch2Fight1Clear: 'storyCh2Fight1Clear',
    ch2Curse: 'storyCh2Curse',
    ch2LeeEnter: 'storyCh2LeeEnter',
    ch2Rescue: 'storyCh2Rescue',
    ch2Victory: 'storyCh2Victory',
    // 第三章 · 预选赛
    ch3Clear1: 'storyCh3Clear',
    ch3Clear2: 'storyCh3Clear',
    ch3Clear3: 'storyCh3Clear',
    ch3ToDuel2: 'storyCh3StartDuel',
    ch3ToDuel3: 'storyCh3StartDuel',
    ch3Finale: 'storyCh3Finale',
    // 第四章 · 正式赛
    ch4Clear1: 'storyCh4Clear',
    ch4Clear2: 'storyCh4Clear',
    ch4Clear3: 'storyCh4Clear',
    ch4ToFight2: 'storyCh4StartFight',
    ch4ToFight3: 'storyCh4StartFight',
    ch4ShikaSurrender: 'storyCh4ShikaSurrender',
    ch4GaaraBall: 'storyCh4GaaraBall',
    ch4BallStrike: 'storyCh4BallStrike',
    ch4ChidoriRelease: 'storyCh4ChidoriRelease',
    // 第五章 · 木叶崩溃 前篇 / 第六章 · 后篇
    ch5aShinoJoin: 'storyCh5aShinoJoin',
    ch5aFight1Clear: 'storyCh5aFight1Clear',
    ch5aSasukeFall: 'storyCh5aSasukeFall',
    ch5aSandClones: 'storyCh5aSandClones',
    ch5aGaaraDown: 'storyCh5aGaaraDown',
    ch5Mid: 'storyCh5Mid',
    ch5Finale: 'storyCh5Finale',
  };

  function eventArgs(ev) {
    let m = /^ch3Clear([123])$/.exec(ev);
    if (m) return [Number(m[1])];
    m = /^ch3ToDuel([23])$/.exec(ev);
    if (m) return [Number(m[1])];
    m = /^ch4Clear([123])$/.exec(ev);
    if (m) return [Number(m[1])];
    m = /^ch4ToFight([23])$/.exec(ev);
    if (m) return [Number(m[1])];
    return [];
  }

  /* 把剧情脚本方法挂到 Battle.prototype，并让闭包内可直接用 MAP_Y / TILE / C */
  function install(Battle, ctx) {
    if (!Battle || !Battle.prototype) throw new Error('StoryScripts.install: Battle missing');
    const MAP_Y = ctx.MAP_Y, TILE = ctx.TILE, C = ctx.C;
    const methods = {
"""

footer = """    };
    Object.assign(Battle.prototype, methods);
  }

  /* runStory 的唯一下一步入口：找不到事件或方法时抛出明确错误（由 runStory 捕获写入 _lastError） */
  async function invoke(battle, ev) {
    const name = EVENT_HANDLERS[ev];
    if (!name) throw new Error('未知剧情事件: ' + ev);
    const fn = battle && battle[name];
    if (typeof fn !== 'function') throw new Error('剧情事件处理函数缺失: ' + ev + ' -> ' + name);
    return fn.apply(battle, eventArgs(ev));
  }

  root.StoryScripts = { EVENT_HANDLERS, eventArgs, install, invoke };
})(window);
"""

io.open(sp, 'w', encoding='utf-8').write(header + methods_body + footer)

# 从 battle.js 删除已迁出的行（从后往前删，避免行号变化）
keep_ranges = [(1, 272), (366, 418), (493, 589), (1948, len(lines))]
new_lines = []
for a, b in keep_ranges:
    new_lines.extend(lines[a - 1:b])
new_src = ''.join(new_lines)

# runStory 改为统一事件注册表调度
old_chain_start = new_src.index("        while (guard++ < 12) {")
old_chain_end = new_src.index("      } catch (err) {", old_chain_start)
new_chain = """        while (guard++ < 16) {
          const ev = this.nextStoryEvent();
          if (!ev) break;
          if (!root.StoryScripts) throw new Error('剧情脚本模块 js/story_scripts.js 未加载');
          await root.StoryScripts.invoke(this, ev);
        }
"""
new_src = new_src[:old_chain_start] + new_chain + new_src[old_chain_end:]

# 暴露常量给 story_scripts.js 安装
old_tail = "  root.Battle = Battle;\n})(window);"
new_tail = "  root.Battle = Battle;\n  // 供 js/story_scripts.js 安装剧情脚本时注入闭包常量（MAP_Y / TILE / C）\n  Battle.storyContext = { MAP_Y, TILE, C };\n})(window);"
assert old_tail in new_src
new_src = new_src.replace(old_tail, new_tail, 1)

io.open(bp, 'w', encoding='utf-8').write(new_src)

# index.html 加载 story_scripts.js（battle.js 之后、main.js 之前）
ip = ROOT + 'index.html'
html = io.open(ip, encoding='utf-8').read()
old_tag = '  <script src="js/battle.js"></script>\n  <script src="js/main.js"></script>'
new_tag = '  <script src="js/battle.js"></script>\n  <script src="js/story_scripts.js"></script>\n  <script src="js/main.js"></script>'
assert old_tag in html
html = html.replace(old_tag, new_tag, 1)
old_tail2 = '<script src="js/battle.js"></script>\r\n<script src="js/main.js"></script>'
if old_tag not in html and old_tail2 in html:
    html = html.replace(old_tail2, '<script src="js/battle.js"></script>\r\n<script src="js/story_scripts.js"></script>\r\n<script src="js/main.js"></script>', 1)
io.open(ip, 'w', encoding='utf-8').write(html)
print('extracted story methods; battle.js lines:', len(new_src.splitlines()), 'story_scripts.js lines:', len(io.open(sp, encoding='utf-8').read().splitlines()))
