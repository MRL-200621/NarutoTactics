# -*- coding: utf-8 -*-
"""同步 2026-12-23 操作说明页滚动化文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + """

---

## 附：2026-12-23 操作说明页改为可上下滚动

- 问题：操作说明内容多于面板高度，后半部分（操作与皮肤等）被底部按钮遮挡/超出背景框。
- 方案（`js/main.js drawHelpOverlay`）：
  - 标题分隔线下方至底部按钮上方划为固定高度的**裁剪滚动内容区**（`ctx.save(); rect(...); clip()`），各段说明按 `helpScroll` 偏移绘制，并计算 `helpMaxScroll` 自动夹取滚动范围；超出时在上下边缘加渐隐遮罩提示还有内容。
  - **滚动方式**：鼠标滚轮（`wheel` 事件，阻止页面滚动，`deltaMode` 行模式按 40px 换算）、右侧滚动条（点击轨道跳转、按住滑块拖动，`mouseup` 结束）、键盘 `↑/↓/PageUp/PageDown/Home/End`；底部显示滚动提示与百分比进度（如「滚轮 / 拖动右侧滚动条 / ↑↓ 翻页查看全部内容 · 44%」）。
  - 「我知道了」按钮固定在最底部不受滚动影响；每次打开操作说明重置到顶部。
  - 文案顺带更新：练习/对战名册数量改为 27 名，状态列表补充寄坏虫/虫噬包裹，并新增「第四章提示」（正式赛流程、千鸟解锁时机、沙球机制）。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（新增 `runHelpScrollTests`：滚动状态字段、wheel 监听与 clamp、裁剪区域/偏移绘制/滚动条 thumb、键盘翻页、打开重置、提示与 27 名/第四章提示文案等源码断言；四章 60 场模拟通过）；无头 Edge `_tmp/help_scroll_browser_test.js`：451/451 资源 0 失败；打开操作说明 `helpMaxScroll=339`，滚轮 +150 到 150（44%），连滚到底 339（100%），PageUp 回 0、Home 回 0，点击滚动条轨道底部跳至 339 并可拖动回 0、mouseup 结束拖动，「我知道了」正常关闭；无 JS 报错。截图 `screenshots/571_help_scroll_top.png`（顶部，底部渐隐 + 滚动条）、`572_help_scroll_mid.png`（中段 44%）、`573_help_scroll_bottom.png`（滚动到底，完整显示全部说明与「我知道了」按钮）。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '- 最新截图编号：`570`', '- 最新截图编号：`573`', 'shot number')
s = rep(s, '`README.md` 约 1398 行。', '；**2026-12-23 操作说明可滚动**：571 顶部、572 中段 44%、573 滚动到底；`README.md` 约 1405 行。', 'readme lines')
s = s.rstrip() + "\n- 2026-12-23 **操作说明页改为可上下滚动**：`main.js` 增加 `helpScroll/helpMaxScroll/helpTrack/helpDrag` 状态；`drawHelpOverlay` 将内容区裁剪为固定视窗（contentY=y+78, contentH=h-100-78），按 `helpScroll` 偏移绘制并计算 `helpMaxScroll` 夹取，超界时上下加渐隐遮罩、右侧画滚动条轨道/滑块（存 hit 区 `helpTrack`）、底部显示提示与百分比；`bindEvents` 增加 `wheel`（preventDefault + deltaMode 换算）、`mouseup` 结束拖动、`mousemove` 拖动滑块、`keydown` 支持 ↑↓/PageUp/PageDown/Home/End；`onDown` 支持点击轨道跳转+开始拖动滑块；打开帮助时重置滚动。文案更新：27 名角色、补充寄坏虫/虫噬包裹、新增「第四章提示」。验证：node --check 全绿；test_core 新增 `runHelpScrollTests` 全过（四章 60 场模拟）；无头 Edge `_tmp/help_scroll_browser_test.js`：451/451 0 失败，max=339，滚轮/键盘/轨道点击/拖动/关闭均正常；截图 571~573；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
