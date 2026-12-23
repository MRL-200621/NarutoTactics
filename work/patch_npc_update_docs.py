# -*- coding: utf-8 -*-
"""同步 2026-12-23 剧情NPC立绘/头像更新文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + """

---

## 附：2026-12-23 同步更新剧情NPC立绘与头像

- **来源**：`D:\\BaiduNetdiskDownload\\忍界战旗素材\\剧情NPC\\` 下的新立绘（透明底 PNG，脚本 `work/update_npc_portraits_dec23.py`，沿用 `build_npc_assets.py` 的 480×480 紫渐变底统一规格 + 160×160 头部裁切头像；旧图备份 `work/npc_backup_20261223/`）：
  - 音忍：`萨克·镫.png` → `zaku`、`托斯·砧.png` → `dosu`（新立绘/头像替换旧素材表版；**注：`剧情NPC/` 目录中未找到 金·槌 的新立绘文件，`kin` 暂保持原素材**）。
  - 我爱罗尾兽化：`我爱罗[尾兽化].png`（与 `我爱罗[凭依体].png` 同图）→ `gaara_beast`（立绘与头像替换，练习「砂隐」页与尾兽化对话/战斗 HUD 生效）。
  - 更新立绘：`犬冢牙.png` → `kiba`、`油女志乃.png` → `shino`、`药师兜.png` → `kabuto`（新立绘/头像替换旧图）。
- 所有资源 key 不变（`assets.js` 的 PORTRAITS/AVATARS 已包含这些 key），资源总数保持 451；`runNpcPortraitUpdateTests` 校验 6 个立绘 480×480、头像 160×160、注册与备份存在；无头 Edge 实测 451/451 加载成功 0 失败，练习模式「音忍三人组」「砂隐」「我方忍者」卡片头像均显示为新图。截图 `screenshots/568_npc_update_sound_tab.png`、`569_npc_update_sand_tab.png`、`570_npc_update_heroes_tab.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '- 最新截图编号：`567`', '- 最新截图编号：`570`', 'shot number')
s = rep(s, '`README.md` 约 1386 行。', '；**2026-12-23 剧情NPC立绘/头像更新**：568 练习音忍页（萨克/多斯新头像）、569 砂隐页（我爱罗尾兽化新头像）、570 我方忍者页（牙/志乃新头像）；`README.md` 约 1396 行。', 'readme lines')
s = s.rstrip() + "\n- 2026-12-23 **同步更新剧情NPC立绘/头像**：`work/update_npc_portraits_dec23.py` 从 `剧情NPC/` 读取 6 张新立绘，按统一规格生成 portraits（480×480 紫渐变底、人物 ≤380×420 底边 462）与 avatars（160×160 人工 HEAD_BOX 头部裁切）：`萨克·镫.png`→zaku、`托斯·砧.png`→dosu、`我爱罗[尾兽化].png`→gaara_beast、`犬冢牙.png`→kiba、`油女志乃.png`→shino、`药师兜.png`→kabuto；旧图备份 `work/npc_backup_20261223/{portraits,avatars}/`。key 不变，assets.js 无需改动，资源总数 451。注：`剧情NPC/` 中无 金·槌 新图，kin 保持原素材。验证：`node --check` 全绿；`test_core` 新增 `runNpcPortraitUpdateTests`（6 key 立绘/头像尺寸、assets 注册、旧图备份、更新脚本导入源图）全过；无头 Edge `_tmp/npc_update_browser_test.js`：451/451 0 失败，6 组 portrait/avatar 均 480/160 加载正常，练习音忍/砂隐/我方页截图确认头像已替换（568~570）；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
