---
name: spec-workflow
description: 通用 AI 开发工作流入口。任何非平凡的开发请求（新功能、重构、新项目、bug 修复）先由此 skill 判档 S/M/L/XL，再按对应档位流程执行。与 tdd、diagnosing-bugs、code-review skill 协同，不替代它们。
---

# spec-workflow（入口判档）

## 第 0 步：冷启动检查
进入任何项目目录先做：读 `AGENTS.md` → 扫 `docs/specs/`，发现状态非 ✅ 的 tasks.md → 向用户提议续作该任务；无进行中任务才接受新请求。

## 第 1 步：判档（向用户输出一句理由；用户可显式覆盖）
| 档 | 判定（满足其一） | 流程 |
|---|---|---|
| **S** | 单点修改；不新增接口/数据结构；≤30 分钟；bug 修复 | bug 类走 diagnosing-bugs；直接实现，测试/运行验证即完成，不产文档 |
| **M** | 一个明确功能；影响 1 个模块；半天内 | 只读探索 → 对话内计划 → **用户确认** → 任务清单 → tdd 实现 → code-review |
| **L** | 新项目/新模块/需求模糊/跨模块/数天以上 | 探索+澄清 → `docs/specs/<NNN>-<slug>/spec.md` 落盘 → **逐条确认 gate（硬，未确认禁止实现）** → plan.md → tasks.md → 逐任务实现 → code-review → 更新 spec 状态 |
| **XL** | 长期维护/多人/跨模块 >3（ERP、平台产品） | 先建全局层：`docs/product/prd.md` + `docs/architecture.md` + `docs/adr/` → **基座逐条 gate（硬）** → 切模块，每模块 `docs/modules/<mod>/module-spec.md` → 逐模块走 L 档；一会话只进一模块 |

## 第 1.5 步：spec 落盘后的确认协议（L/XL 档）
- spec 尾部必有 **AI 自报**节：用户原话（照抄项）/ AI 推断（填了用户没说过的格子）/ 未验证假设。
- 确认时**逐条问答**：从 AI 推断与假设清单起，每次 2–4 条反问（"驳回后能否重提，我按能——对吗？"）；用户回答即该条由 AI 决定改回用户决定。照抄项不占问答额度。
- 清单为空（全部来自用户原话）时才允许整份一次性确认。

## 第 2 步：L/XL 档产物规则
- spec.md：只写 WHAT/WHY；需求逐条可验证；正文 ≤50 行，超了拆 sub-spec
- plan.md：只写 HOW；含决策理由；≤80 行；涉及多状态实体必附状态转换表（templates/state-machine.md）；涉及表单/列表页必附字段契约表（templates/field-contract.md）；涉及权限必附权限矩阵（templates/permission-matrix.md）
- tasks.md：每项一行动作 + 一行可 run 验收 + 依赖 + 状态（⬜🔶✅）
- 文档三形态：能从代码推导的不手写（schema/OpenAPI 由生成链维护）；只手写意图、契约、语义、决策
- 每次实现前调 drift-check；实现与受影响文档同批更新

## 升档规则
执行中发现影响面扩大 → 停下告知用户并升档；已写代码保留，按新档补产物，不回滚。

## 评审调用契约
实现完成后调用 code-review skill（双轴：实现规范 + spec 逐条对齐）。若未安装：按 workflow.md 的降级自检清单执行，结论落盘到对应 spec 目录。
