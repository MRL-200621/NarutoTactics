# -*- coding: utf-8 -*-
"""同步 2026-12-23 第四章玄间瞬身主持/卡卡西待机2 文档。"""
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

## 附：2026-12-23 第四章场间主持演出（玄间瞬身到场 / 卡卡西待机2）

- **新增待机动作条**（`work/build_ch4_npc_anim_assets.py`，透明底 GIF 原画布原像素、原帧时长）：
  - `genma_idle` ← `卡卡西/玄间.gif`（27×72，4 帧×170ms=680ms，anchor `[13.5,72]`，ch 70）——主考官不知火玄间待机。
  - `kakashi_idle2` ← `卡卡西/待机2.gif`（22×61，4 帧×150ms=600ms，anchor `[11,61]`，ch 60）——卡卡西登场待机 2。
  - `assets.js` 注册两条，重跑 `gen_assetmeta.py`（281 条，资源总数 451）。
- **剧情单位**：`data.js UNIT_DEFS` 新增 `genma`（不知火玄间，`isStoryNpc:true`，sprite 全用 `genma_idle`，portrait `genma`，`scale 2.0`）；不进入练习/对战名单。
- **场间主持流程（`battle.js`）**：
  - 新增 `ch4GenmaEnter()`（白烟瞬身到场、落在场地中央附近空格、清掉上一场横幅、`genma_idle` 待机循环、写战况「白烟散去——主考官不知火玄间瞬身来到场地中央」）与 `ch4ShunshinLeave(units)`（白烟 + 音效，把单位从场上移除并写战况）。
  - **第一场 → 第四场之间**（`storyCh4StartFight(2)`）：结算画面点「继续剧情」后，玄间先白烟瞬身到场，播放 `ch4_f1_post` 宣布第一场结果（胜者鸣人）并依次宣布第二场佐助 VS 我爱罗（未到→我爱罗要求延期）、第三场勘九郎弃权、第四场手鞠 VS 鹿丸（鸣人推鹿丸入场）；对话结束、第四场正式开始时玄间白烟瞬身消失，随后鹿丸与手鞠白烟入场。
  - **第四场 → 第二场（延期赛）之间**（`storyCh4ShikaSurrender`）：鹿丸认输触发后先清场，玄间白烟瞬身到场，播放 `ch4_shika_surrender` 宣布第四场结果（手鞠胜）；随后 `ch4_sasuke_absent` 中玄间看表宣布佐助 VS 我爱罗并准备判负；白烟腾起，卡卡西带着黑装束佐助瞬身到场——**卡卡西待机改用 `kakashi_idle2`（待机2.gif）**，`genma_idle` 待机仍在场；播放 `ch4_sasuke_arrive`（玄间问来者姓名、佐助报「宇智波·佐助」、卡卡西与玄间确认延期未判负）；**对话结束、延期赛正式开始时，卡卡西与玄间一同白烟瞬身离场**，随后我爱罗白烟入场、第二场开打。
- **验证**：`node --check` 全绿；`node tools/test_core.js` 全过（`runCh4Tests` 新增：两条待机条几何/时长/anchor/PNG/assetmeta/assets 注册、`UNIT_DEFS.genma`、`ch4GenmaEnter/ch4ShunshinLeave` 存在、玄间到场先于主持对话且开赛前离场、卡卡西 `kakashi_idle2` 替换时机、`ch4ShunshinLeave([genma, kakashi])` 位于对话结束后与 `stage='fight3'` 之前；四章 60 场模拟通过）；无头 Edge `_tmp/ch4_genma_kakashi_test.js`：451/451 资源 0 失败；第一场后玄间（`genma_idle`）在场主持、第四场开赛时已离场；鹿丸认输后玄间清场瞬身到场主持；卡卡西与佐助白烟到场时 `kakashi.sprite.idle='kakashi_idle2'` 且玄间在场；对话结束进入 `fight3` 时场上仅剩黑装束佐助与入场中的我爱罗，玄间与卡卡西均已瞬身离开；无 JS 报错。截图 `screenshots/554_ch4_genma_f1_post.png`、`555_ch4_genma_surrender_announce.png`、`556_ch4_kakashi_idle2_genma.png`、`557_ch4_fight3_start_after_leave.png`。
"""
io.open(p, 'w', encoding='utf-8').write(s)
print('README patched', len(s.split('\n')))

# ---------------- AGENT_HANDOFF ----------------
p = ROOT + 'AGENT_HANDOFF.md'
s = io.open(p, encoding='utf-8').read()
s = rep(s, '资源加载总数：**449 / 449**', '资源加载总数：**451 / 451**', 'resource total')
s = rep(s, '（含 2026-12-23 第四章素材：', '（含 2026-12-23 第四章待机条 `genma_idle`（玄间.gif）/ `kakashi_idle2`（待机2.gif）；第四章素材：', 'resource detail')
s = rep(s, '- 最新截图编号：`553`', '- 最新截图编号：`557`', 'shot number')
s = rep(s, '`README.md` 约 1340 行。', '；**2026-12-23 场间玄间瞬身主持 / 卡卡西待机2**：554 第一场后玄间瞬身到场主持、555 鹿丸认输后玄间清场到场宣布、556 卡卡西待机2+玄间同场（对话中）、557 延期赛开打卡卡西与玄间一同瞬身离场；`README.md` 约 1356 行。', 'readme lines')
s = rep(s, '（当前 449/449）', '（当前 451/451）', 'line321 total')
s = s.rstrip() + "\n- 2026-12-23 **第四章场间主持：玄间瞬身到场/离场 + 卡卡西待机2**：① `work/build_ch4_npc_anim_assets.py` 从 `卡卡西/玄间.gif`（27×72 4f 170ms）→ `genma_idle`（anchor [13.5,72] ch70），`卡卡西/待机2.gif`（22×61 4f 150ms）→ `kakashi_idle2`（anchor [11,61] ch60）；assets.js 注册、gen_assetmeta 279→281、资源 449→451；`data.js UNIT_DEFS` 新增剧情单位 `genma`（isStoryNpc，全条 genma_idle，portrait genma，scale 2.0）。② `battle.js` 新增 `ch4GenmaEnter()`（清 banner、白烟瞬身到场空闲格、(genma_idle) 待机循环、战况日志）与 `ch4ShunshinLeave(units)`（白烟+音效并从场上移除）。`storyCh4StartFight(2)`：stageClear 继续后玄间瞬身到场 → `ch4_f1_post` 宣布第一场结果与下一场/弃权/第四场 → 玄间瞬身消失 → `ch4SetupFight(2)` 鹿丸/手鞠入场。`storyCh4ShikaSurrender`：先 ch3ClearArena → 玄间瞬身到场 → `ch4_shika_surrender` → `ch4_sasuke_absent` → 卡卡西（sprite idle 改 `kakashi_idle2`）+ 黑装束佐助白烟到场 → `ch4_sasuke_arrive` → 对话结束、开赛前 `ch4ShunshinLeave([genma, kakashi])` 两人一同瞬身离场 → 我爱罗入场 → stage fight3。③ 验证：`node --check` 全绿；`test_core` 全过（runCh4Tests 追加两条待机条几何/时长/anchor/PNG/meta/assets、UNIT_DEFS.genma、ch4GenmaEnter/ch4ShunshinLeave 时机断言；四章 60 场模拟）；无头 Edge `_tmp/ch4_genma_kakashi_test.js`：451/451 0 失败；两处场间玄间在场主持并开赛前离开、卡卡西登场状态 idle=kakashi_idle2、延期赛开赛时玄间与卡卡西均已离场仅剩佐助/我爱罗、无报错；截图 554~557；测试后已关闭 8123/9223。\n"
io.open(p, 'w', encoding='utf-8').write(s)
print('AGENT_HANDOFF patched')
