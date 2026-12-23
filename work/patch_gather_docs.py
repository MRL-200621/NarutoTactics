# -*- coding: utf-8 -*-
"""同步「待机→凝聚查克拉」+ 凝聚查克拉结印/蓄力动作 + 鸣人结印白边闪烁 文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def patch_line(lines, prefix, fn):
    for i, l in enumerate(lines):
        if l.startswith(prefix):
            new = fn(l)
            assert new != l, 'no change: ' + prefix[:60]
            lines[i] = new
            return
    raise AssertionError('line not found: ' + prefix[:80])


# ============================================================ README.md
p = ROOT + 'README.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
patch_line(lines, '    1. **第一场 · 雾中伏击**', lambda l: l.replace('不能待机/结束回合', '不能凝聚查克拉/结束回合'))
patch_line(lines, '| `W`（或 `Q`） |', lambda l: '| `W`（或 `Q`） | 凝聚查克拉（原「待机」；不释放忍术，额外恢复 12 点查克拉；选择后播放该角色的结印/蓄力动作，没有对应动作则保持待机） |')
patch_line(lines, '**查克拉（2026-12-21 平衡调整）**', lambda l: l
    .replace('「**待机**」不攻击不施术，**额外 +12**（原 +8），成为主要攒蓝手段。',
             '「**凝聚查克拉**」（原「待机」）不攻击不施术，**额外 +12**（原 +8），成为主要攒蓝手段；选择后角色会播放一次结印 / 蓄力动作（没有对应动作条的角色保持正常待机）。'))
patch_line(lines, '> **动作素材（2026-12-20 更新）**', lambda l: l + ' **2026-12-21 追加**：结印动作条扩展为 6 帧「0,1,2,3,2,3」（最后两帧再循环一次，逐帧时长 80/85/90/135/90/135ms，fps 9.76），使带白色描边的第 4 帧出现两次形成白边闪烁；`naruto_cast` 与 `naruto_clone_cast` 同步，独立脚本 `work/update_naruto_cast_flicker.py`，构建器 `duplicate_cast_flicker()`。')
patch_line(lines, '- **行动**：**召唤当回合分身即可行动一次**', lambda l: l.replace('也可以「待机」/「撤销」', '也可以「凝聚查克拉」/「撤销」'))
s = '\n'.join(lines).rstrip() + """

---

## 附：2026-12-21 「待机」更名「凝聚查克拉」+ 结印/蓄力动作 + 鸣人结印白边闪烁

- **鸣人结印动作白边闪烁**：`naruto_cast` 由原 4 帧扩展为 6 帧，像素帧序 **0,1,2,3,2,3**（最后两帧再循环一次），逐帧时长 `[80,85,90,135,90,135]` ms、`fps 9.76`、`anchor [23,51]`、`ch 50` 保持不变；原第 4 帧（索引 3）自绘白色描边因此出现两次（普通帧 2 → 白边帧 3 → 普通帧 2 → 白边帧 3），形成闪烁。`naruto_clone_cast`（影分身结印）同步为相同 6 帧。脚本：`work/update_naruto_cast_flicker.py`（可重复运行），并已合入 `work/build_naruto_v2_assets.py` 的 `duplicate_cast_flicker()`，重新生成 `js/assetmeta.js`。
- **「待机」更名为「凝聚查克拉」**：行动栏按钮、`W` 快捷键提示、操作说明、战况日志、TIPS 全部改为「凝聚查克拉」；**效果不变**（仍为不攻击不施术、结束行动、额外恢复 12 点查克拉）。按钮宽度调整为 108px（6 技能角色 96px），字号 15，确保五字标签完整显示；`撤销` 按钮宽度相应收窄，技能按钮仍自动分配剩余宽度。
- **凝聚查克拉时的结印/蓄力动作（`battle.js chargeStrip(u)` + `doWait`）**：
  - 优先播放角色专用 `sprite.cast` 动作条（如鸣人 `naruto_cast`、卡卡西 `kakashi_cast`、小樱 `sakura_heal`、多斯 `dosu_charge`、我爱罗 `gaara_cast` / `gaara_beast_cast`、李洛克 `lee_cast` 等，共 20+ 角色）；
  - 若 `sprite.cast` 缺失或与待机相同（如佐助），回退到该角色技能组中第一个带独立动作条的 `anim:'cast'` 技能动作条（佐助 → `sasuke_fireball` 结印）；
  - 仍没有可用结印/蓄力动作条的角色（雾隐/音忍杂兵、赤胴铠、兜、鬼鲛、木桩等）**不播放任何动作，保持正常待机**；
  - 动作播放一次（`loop:false`），`doWait` 等待其时长（限制在 280~1500ms）后再结束行动；不改变查克拉数值与回合流程。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runUserAlignedStripTests` 新增 `naruto_cast` / `naruto_clone_cast` 6 帧几何、时长、fps、PNG 宽度断言与构建器锁定；`runBalanceRulesTests` 新增「凝聚查克拉」按钮文案、`chargeStrip`、帮助面板与 TIPS 断言；三章 60 场模拟 60/60、60/60、60/60）；无头 Edge `_tmp/wait_cast_browser_test.js` 实测：6 帧 strip 像素校验 `frame4==frame2`、`frame5==frame3`、各帧白边像素 `[20,13,15,247,15,247]`；点击「凝聚查克拉」后鸣人播放 `naruto_cast`、查克拉 +12、结束后回到待机；佐助播放 `sasuke_fireball`、小樱播放 `sakura_heal`、雾隐忍者 `chargeStrip=null` 保持待机，无 JS 报错。截图 `screenshots/472_gather_chakra_button.png`（行动栏「凝聚查克拉」按钮）与 `screenshots/473_naruto_gather_cast.png`（凝聚查克拉时鸣人结印、查克拉 +12）。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched')

# ============================================================ AGENT_HANDOFF.md
p = ROOT + 'AGENT_HANDOFF.md'
lines = io.open(p, encoding='utf-8').read().split('\n')
patch_line(lines, '- 最新截图编号：', lambda l: l
    .replace('最新截图编号：`469`', '最新截图编号：`473`')
    .replace("；**2026-12-21 两层竞技场重排**：465 章节卡片（16×12 缩略图）、466 剧情背景、467 两层竞技场战斗地图（一楼 12×9 石砖可移动 + 二楼木看台装饰）、468 移动范围（仅一楼石砖）、469 地图放大细节；`README.md` 约 1143 行。",
             "；**2026-12-21 两层竞技场重排**：465 章节卡片（16×12 缩略图）、466 剧情背景、467 两层竞技场战斗地图（一楼 12×9 石砖可移动 + 二楼木看台装饰）、468 移动范围（仅一楼石砖）、469 地图放大细节；**沙暴送葬 3/5/3 共 11 格**：470 特效+11 格沙地、471 11 格瞄准预览；**凝聚查克拉 / 鸣人白边闪烁**：472 行动栏「凝聚查克拉」按钮、473 鸣人凝聚查克拉结印（+12 查克拉）；`README.md` 约 1172 行。"))
patch_line(lines, '- 2026-12-20 **鸣人替换另一画风全套动作素材**', lambda l: l + ' **2026-12-21 追加**：`naruto_cast` / `naruto_clone_cast` 扩展为 6 帧 `0,1,2,3,2,3`（durs `80,85,90,135,90,135`、fps 9.76、anchor/ch 不变），带白边的最后一帧出现两次形成闪烁；独立脚本 `work/update_naruto_cast_flicker.py`，构建器新增 `duplicate_cast_flicker()`。')
s = '\n'.join(lines).rstrip() + "\n- 2026-12-21 **「待机」更名「凝聚查克拉」+ 结印/蓄力动作 + 鸣人结印白边闪烁**：① 鸣人结印条 `naruto_cast` / `naruto_clone_cast` 从 4 帧扩展为 6 帧 `0,1,2,3,2,3`（最后两帧再循环一次，带白色描边的帧 3 出现两次形成闪烁），`w=46,h=52,n=6,durs=[80,85,90,135,90,135],fps=9.76,anchor[23,51],ch=50`；`work/update_naruto_cast_flicker.py` + `work/build_naruto_v2_assets.py duplicate_cast_flicker()`，已重跑 `tools/gen_assetmeta.py`。② 原「待机」按钮/快捷键 W/操作说明/日志/TIPS 全部更名「凝聚查克拉」，效果不变（+12 查克拉、结束行动）；行动栏 `waitW` 放宽为 108（6 技能 96）、`undoW` 72/62、字号 15，避免五字溢出。③ `battle.js` 新增 `chargeStrip(u)`：凝聚查克拉时优先播放 `u.sprite.cast`（需 meta 存在且不同于 idle）；否则回退到技能组中第一个 `anim:'cast'` 且有独立 strip 的技能动作条（佐助 `cast=idle` → `sasuke_fireball`）；都没有则返回 null 保持正常待机。`doWait` 设 `u.anim={name:cs,t0,loop:false}` 并等待动作时长（280~1500ms，受 `speed` 影响）后 `Core.endUnitTurn`；查克拉/回合逻辑不变。④ 测试：`runUserAlignedStripTests` 新增 6 帧几何/时长/fps/PNG 宽度与构建器断言；`runBalanceRulesTests` 新增「凝聚查克拉」按钮、`chargeStrip`、帮助面板/TIPS 断言；`node --check` 全绿、`node tools/test_core.js` 全过（三章 60 场模拟 60/60、60/60、60/60）。无头 Edge `_tmp/wait_cast_browser_test.js`：白边像素 `[20,13,15,247,15,247]`、frame4==frame2 & frame5==frame3；鸣人播 `naruto_cast` +12 查克拉、佐助回退 `sasuke_fireball`、小樱 `sakura_heal`、雾隐忍者 null 保持待机，无报错；截图 472/473。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
