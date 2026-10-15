# Tasks：ai-dev-workflow MVP 骨架

> 对应 spec/plan：000-mvp | 本表同时是本工作流 tasks 格式的示例（含状态与 blocked-by）

| ID | 任务 | 验收标准（可 run 的判断） | 依赖 | 状态 |
|---|---|---|---|---|
| T1 | `skills/spec-workflow/SKILL.md` | 正文 ≤60 行；含四档判定表 + 升档规则 + 冷启动检查（扫 `docs/specs/` 提议续作） | — | ✅ |
| T2 | `skills/drift-check/SKILL.md` | 正文 ≤40 行；实现前列受影响文档 / 实现后同批更新 + 报告偏差 | — | ✅ |
| T3 | 三张可执行表模板（field-contract / state-machine / permission-matrix） | 每张含表头 + 1 个填好的示例行 + 填写规则 ≤15 行 | — | ✅ |
| T4 | 六张文档模板（spec / plan / tasks / prd / architecture / module-spec / adr） | 字段与 spec.md R3 表一致；含详细度警戒线注释 | T3 | ✅ |
| T5 | `workflow.md` | ≤80 行；一页覆盖：判档 → 四档流程 → gate → 评审调用契约（含 code-review 未装时的降级清单） | T1,T2 | ✅ |
| T6 | `AGENTS.md.snippet` + `README.md` + `VERSION` | snippet ≤10 行；README 含安装（复制到 ~/.claude/skills）+ 三档示例各一个 | T5 | ✅ |
| T7 | 本 spec 未决事项清零（R3 补三张表引用） | spec.md 未决区无空白项；状态改"已实现" | T1–T6 | ✅ |

