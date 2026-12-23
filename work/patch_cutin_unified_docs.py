# -*- coding: utf-8 -*-
"""同步 2026-12-23 统一奥义图特写规格文档。"""
import io

ROOT = 'D:/NarutoTactics/'


def rep(s, a, b, label):
    assert a in s, 'NOT FOUND: ' + label
    return s.replace(a, b, 1)


# ---------------- README ----------------
p = ROOT + 'README.md'
s = io.open(p, encoding='utf-8').read()
s = s.rstrip() + """

---

## 附：2026-12-23 统一奥义图特写规格（720×420）

- **背景**：此前 `drawCutin` 按 id 单独指定显示宽度（infoW 360~760），宽幅/小图奥义图（如黑装束千鸟 276×83 亚缩为 700×210）在斜带特写框里明显偏小，而原色千鸟 680×435 铺满特写框，各奥义图规格不统一。
- **统一规格**：全部 `assets/img/cutins/cutin_*.png` 统一预处理为 **720×420 RGBA**（`work/build_cutin_unified_assets.py`）：
  1. 裁掉透明外边距（alpha>16 的 bbox）；
  2. 按「cover」方式等比缩放（`scale = max(720/w, 420/h)`，**不改变宽高比**）直至完全覆盖 720×420；
  3. 以焦点（默认为内容中心，`FOCUS` 表可按图微调，如黑装束千鸟 0.42/0.50、樱 0.50/0.36、金 0.50/0.40、赤胴铠 0.50/0.35）对齐画布中心并裁出 720×420；
  4. 像素风素材用 NEAREST 放大，原本走平滑的 `cutin_sakura` / `cutin_raikiri` 用 LANCZOS（平滑效果烘焙进图内，运行时统一 1:1 不缩放）。
  - 共 25 张全部转换；原始文件备份在 `work/cutins_original/`，转换参数记录 `work/cutin_unified_manifest.json`，预览拼图 `work/cutins_unified_contact.png`。
  - 注：`cutin_mangekyo`（鼬·月读）在游戏里走 `info.eye` 全屏旋转写轮眼分支，不使用斜带特写框；为保持其圆形不被 720×420 拉扁，保留原始 258×258 为 `assets/img/cutins/eye_mangekyo.png`（资源键 `cutin:cutin_mangekyo_eye`），仅眼分支使用；统一规格的 `cutin_mangekyo.png`（720×420）仍保留给斜带路径。
- **渲染统一**：`battle.js drawCutin` 移除 `infoW` 单图宽度表与按 id 切换平滑的逻辑，所有奥义图统一在固定特写框 1:1 绘制：`ix = 470 + (1-swipeIn)*260 - swipeOut*200`、`iy = bandY - 180`、`drawImage(cimg, ix, iy, 720, 420)`（由斜带 clip 裁边）；特写框宽度 720、高度 420，与斜带高度匹配，黑装束千鸟、原色千鸟与其他奥义图现在占据相同大小区域。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（全部 25 张 cutin PNG 均为 720×420、构建脚本 cover 等比断言、`drawCutin` 统一框断言、`eye_mangekyo.png` 258×258 与眼分支资产断言；三章 60 场模拟通过）；无头 Edge：439/439 资源 0 失败，逐一在游戏内渲染全部 25 张奥义图截图（`_tmp/cutin_shots/`，拼图 `work/cutins_unified_ingame.png`）确认均铺满特写框且主体完整；黑装束千鸟/写轮眼、原色千鸟与月读全屏眼特写回归正常。截图 `screenshots/510_black_chidori_cutin_unified.png`、`511_black_sharingan_cutin_unified.png`、`512_chidori_color_cutin_unified.png`、`513_mangekyo_eye_cutin.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

# ---------------- AGENT_HANDOFF ----------------
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '资源加载总数：**438 / 438**', '资源加载总数：**439 / 439**', 'resource total')
s = rep(s, '（含 2026-12-23 黑装束专属奥义图', '（含 2026-12-23 月读全屏眼特写原始方图 `eye_mangekyo.png`；黑装束专属奥义图', 'resource detail')
s = rep(s, '- 最新截图编号：`509`', '- 最新截图编号：`513`', 'shot number')
s = rep(s, '`README.md` 约 1273 行。', '；**2026-12-23 奥义图统一规格 720×420**：510 黑装束千鸟特写（铺满）、511 黑装束写轮眼特写、512 原色千鸟特写、513 月读全屏写轮眼（原方图眼分支）；`README.md` 约 1296 行。', 'readme lines')
s = rep(s, '（当前 438/438）', '（当前 439/439）', 'line321 total')
s = s.rstrip() + "\n- 2026-12-23 **统一全部奥义图特写规格（720×420）**：问题——`drawCutin` 按 id 用 infoW 单图宽度，黑装束千鸟（276×83→700×210）比原色千鸟（205×131→680×435）小很多。方案：`work/build_cutin_unified_assets.py` 把全部 25 张 `assets/img/cutins/cutin_*.png` 预处理为统一 **720×420 RGBA**——裁透明外边距（alpha>16 bbox）→ cover 等比缩放 `max(720/w,420/h)`（不变形）→ 焦点对齐居中裁切（FOCUS 表微调黑装束千鸟 0.42,0.50 / 樱 0.50,0.36 / 金 0.50,0.40 / 赤胴铠 0.50,0.35）→ NEAREST 放大（仅 sakura/raikiri 用 LANCZOS 烘焙平滑）；原始图备份 `work/cutins_original/`，参数 `work/cutin_unified_manifest.json`，预览 `work/cutins_unified_contact.png`。月读 eye 全屏分支单独保留原 258×258 方图 `assets/img/cutins/eye_mangekyo.png`（资源 key `cutin:cutin_mangekyo_eye`，`drawCutin` eye 分支优先取它）避免被 720×420 拉扁；资源 438→439。`battle.js drawCutin` 移除 infoW 表与按 id 平滑判断，统一固定框 `ix=470+(1-swipeIn)*260-swipeOut*200`、`iy=bandY-180`、`drawImage(cimg,ix,iy,720,420)`、`imageSmoothingEnabled=false`。验证：`node --check` 全绿；`test_core` 全过（25 张 cutin 均 720×420、cover 公式、drawCutin 统一框断言、eye_mangekyo 258×258 与 eye 分支资产；三章 60 场模拟通过）；无头 Edge：439/439 0 失败，`_tmp/cutin_unified_browser_test.js` 逐一渲染 25 张（`_tmp/cutin_shots/`，拼图 `work/cutins_unified_ingame.png`）全部铺满特写框且主体完整；`_tmp/cutin_unified_shots.js` 重拍 510 黑装束千鸟特写（与原色 512 同尺寸铺满）、511 黑装束写轮眼、513 月读全屏眼特写正常；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
