# -*- coding: utf-8 -*-
"""同步 2026-12-21 沙暴送葬范围削弱文档（去掉最上/最下尖端两格，3/5/3 共 11 格；特效位置不变）。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep_line(lines, prefix, fn):
    for i, l in enumerate(lines):
        if l.startswith(prefix):
            new = fn(l)
            assert new != l, 'no change for ' + prefix[:60]
            lines[i] = new
            return
    raise AssertionError('line not found: ' + prefix[:80])


p = ROOT + 'README.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
rep_line(lines, '  - **奥义「奥义·沙暴送葬」**', lambda l: l
    .replace('中心扩散菱形范围（`diamond:true`，曼哈顿距离 ≤2，上下左右各延伸 2 格、去掉 5×5 四角，共 13 格）',
             '中心扩散菱形范围（`diamond:true`，曼哈顿距离 ≤2，并以 `diamondMaxDy:1` 去掉最上/最下尖端两格：左右各延伸 2 格、上下各延伸 1 格，行宽 3/5/3，共 11 格；**2026-12-21 削弱**，`fx_sand_burial` 特效位置与 size 600 保持不变）'))
rep_line(lines, '| 奥义·沙暴送葬 |', lambda l: l
    .replace('**以目标格为中心扩散的菱形范围（曼哈顿距离 2，共 13 格）** 175% 伤害',
             '**以目标格为中心扩散的菱形范围（曼哈顿距离 2，但去掉最上/最下尖端两格：左右各 2 格、上下各 1 格，行宽 3/5/3 共 11 格，2026-12-21 削弱）** 175% 伤害')
    .replace('沙地残留 1 回合（同菱形 13 格）', '沙地残留 1 回合（同 11 格形状）'))
rep_line(lines, '| `fx_sand_burial` |', lambda l: l.replace('我爱罗 奥义·沙暴送葬（中心扩散菱形 13 格）', '我爱罗 奥义·沙暴送葬（范围 2026-12-21 削弱为 3/5/3 共 11 格；特效位置与 size 600 不变）'))
rep_line(lines, '| `fx_sand_tile` |', lambda l: l.replace('按菱形 13 格逐格铺设并只描菱形外缘', '按沙地形状（现 3/5/3 共 11 格）逐格铺设并只描形状外缘（含裁尖后的上下边）'))
rep_line(lines, '- `tools/test_core.js` 包含：', lambda l: l.replace(
    '奥义沙暴送葬菱形中心扩散（`diamond:true`、曼哈顿半径 2 共 13 格，5×5 四角不命中）伤害与放大特效 size 600、沙地 13 格 1 回合内阻止所有人进入、命中敌人被掩埋并在沙地到期后现身、木桩同样可被掩埋',
    '奥义沙暴送葬菱形中心扩散（`diamond:true`、曼哈顿半径 2，2026-12-21 削弱为 `diamondMaxDy:1`：去掉最上/最下尖端两格，行宽 3/5/3 共 11 格，5×5 四角与上下尖端不命中）伤害与放大特效 size 600（位置不变）、沙地 11 格 1 回合内阻止所有人进入、命中敌人被掩埋并在沙地到期后现身、木桩同样可被掩埋'))
s = '\n'.join(lines).rstrip() + """

---

## 附：2026-12-21 沙暴送葬范围削弱（去掉最上/最下尖端两格，特效位置不变）

- **范围（`js/data.js` `gaara_ult` + `js/core.js`）**：沙暴送葬由原「曼哈顿半径 2 完整菱形 13 格（行宽 1/3/5/3/1）」削弱为 **`diamondMaxDy: 1`**——保留左右各 2 格、上下各 1 格，去掉最上方与最下方尖端两格，行宽变为 **3/5/3 = 11 格**。`Core.resolveSkill` 的 tile 判定与命中列表、`Core.spawnSandZone / inSandShape` 的 1 回合沙地残留、技能描述均已同步（`shadowExpand` 等其他 `diamond:true` 技能不受影响）。
- **特效位置不变**：`battle.js performSandBurial` 的 `fx_sand_burial` 生成点（目标格中心 `tcx/tcy`）、`size:600`、`yOff:4 - 2*TILE` 全部未改动；实测仍为 `x=368, y=348, yOff=-124, size=600`（以目标格 (5,4) 为例）。沙地外缘描边改为按新形状的 4 邻域边界绘制（裁尖后的上下边也描边），「沙暴 1」标签上移到新的顶行。
- **验证**：`node tools/test_core.js` 全过（`runGaaraTests` 更新为 11 格/3-5-3：新增站在原上下尖端 (5,2)/(5,6) 的敌人不被命中/掩埋、不被沙地覆盖的断言，沙地到期仍正确解除掩埋；三章 60 场模拟 60/60、60/60、60/60）；无头 Edge 实测 `_tmp/sand_burial_browser_test.js`：瞄准高亮行宽 `[0,3,5,3,0]` 共 11 格，释放后仅 (5,3)/(5,4)/(5,5) 三个目标受伤并掩埋，尖端 (5,2)/(5,6) 伤害 0，`fx_sand_burial` 生成坐标/大小/yOff 与原版一致。截图 `screenshots/471_gaara_sand_burial_range_preview.png`（11 格瞄准范围）与 `screenshots/470_gaara_sand_burial_trimmed.png`（沙暴特效与 11 格沙地）。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

p = ROOT + 'AGENT_HANDOFF.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
rep_line(lines, '  - **我爱罗**：', lambda l: l.replace(
    '奥义·沙暴送葬（中心扩散菱形13格/曼哈顿半径2，175%，size600 特效上移2格，沙地13格1回合阻挡移动，掩埋+渐变后现身）',
    '奥义·沙暴送葬（2026-12-21 削弱：`diamondMaxDy:1` 去掉最上/最下尖端两格，行宽 3/5/3 共 11 格；左右 2 格/上下 1 格，175%，`fx_sand_burial` 位置与 size 600 不变，沙地 11 格 1 回合阻挡移动，掩埋+渐变后现身）'))
s = '\n'.join(lines).rstrip() + "\n- 2026-12-21 **沙暴送葬削弱（去掉最上/最下尖端两格，特效位置不变）**：用户圈图要求仅保留 3/5/3 范围。`data.js` `gaara_ult` 新增 `diamondMaxDy: 1` 并更新描述「左右各2格、上下各1格、去掉最上/最下尖端两格，共11格」；`core.js` `resolveSkill` 的菱形 AoE 判定加 `Math.abs(a.y-b.y) <= diamondMaxDy`，`spawnSandZone` 记录 `maxDy`，`inSandShape` 同步裁掉上下尖端（`shadowExpand` 等其他菱形技能不受影响）；`battle.js performSandBurial` 的 `fx_sand_burial` 生成点/size 600/`yOff:4-2*TILE` 保持原样，`drawSandZones` 外缘描边改为 4 邻域边界（含裁尖后的上下边），「沙暴 1」标签上移到新顶行。`tools/test_core.js` `runGaaraTests` 改为 11 格 3/5/3，新增 (5,2)/(5,6) 尖端敌人不命中/不掩埋/不被沙地覆盖断言，全部通过（三章 60 场模拟 60/60、60/60、60/60）；无头 Edge `_tmp/sand_burial_browser_test.js` 验证瞄准高亮 `[3,5,3]`、三个目标命中、两个尖端目标 0 伤害、特效 spawn `(368,348,size600,yOff-124)` 不变；截图 470（特效+11 格沙地）/471（11 格瞄准预览）。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
