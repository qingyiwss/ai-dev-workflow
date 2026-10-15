# Plan：ai-dev-workflow MVP 骨架

> 对应 spec：000-mvp | 状态：v1 待确认 | 日期：2026-10-14

## 技术方案（含决策理由）

- **载体：纯 Markdown skill 包 + 模板库，零代码零 CLI**。理由：DSH 与 Claude Code 共用 `~/.claude/skills/` 格式，skill 即分发单元；Spec Kit 式 CLI 管线会把"跨工具"变成"绑自己"，且违反 R6"不依赖命令语法"。
- **skill 只写 2 个**（spec-workflow、drift-check）。理由：R7 指令预算——skill 数量是遵守率的分母；评审不自带实现，按 R4 复用用户已装的 code-review skill（调用契约写进 workflow.md），未装则降级为双轴自检清单。
- **模板 9 张 = 3 类可执行表 + 6 类文档**。理由：用户实证复盘（R11）的逻辑空洞全部产自字段校验、状态流转、权限三类细节，所以这三张表（field-contract / state-machine / permission-matrix）是模板一等公民，与 spec/plan/tasks 平级；全局显示约定并入 architecture.md 模板的专节，不单开模板（防真相源分裂）。
- **目录命名与产物路径**：产物固定 `docs/specs/<NNN>-<slug>/`（特性层）、`docs/product/` + `docs/architecture.md` + `docs/adr/`（全局层）、`docs/modules/<mod>/`（模块层）。理由：与 R3 文档树一致；编号前缀保证可排序、可引用。

## 涉及文件

```
ai-dev-workflow/
├── skills/
│   ├── spec-workflow/SKILL.md   # 新增：入口判档 + 四档流程路由
│   └── drift-check/SKILL.md     # 新增：防漂移检查
├── templates/                   # 全部新增
│   ├── spec.md  plan.md  tasks.md  field-contract.md
│   ├── state-machine.md  permission-matrix.md
│   └── prd.md  architecture.md  module-spec.md  adr.md
├── workflow.md                  # 新增：一页纸流程图（人读 + AI 路由）
├── AGENTS.md.snippet            # 新增：≤10 行粘贴路由
├── README.md / VERSION          # 新增
└── docs/specs/000-mvp/          # 已有：本产品自身 spec（狗粮证据）
```

## 数据变更

无（本项目无数据库；文档树即上述文件树）。

## 风险 + 缓和

- 风险：skill 正文超 60 行预算 → 缓和：模板承载细节，skill 只写路由与规则；写完后逐文件行数验证（验收标准 4）。
- 风险：与用户现有 skill 池（tdd、diagnosing-bugs、code-review）触发词冲突 → 缓和：spec-workflow 描述中显式声明"调用它们"而非"替代"，命名避开。
- 风险：判档规则对个人项目过严 → 缓和：R1 用户覆盖条款保留，snippet 第一行即"可显式指定档位"。
