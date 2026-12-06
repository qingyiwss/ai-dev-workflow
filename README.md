# ai-dev-workflow

> 规模自适应的 AI 开发工作流——从修 bug 到 ERP，一个 skill 包，任何 agent。

纯 Markdown，无 CLI，无依赖。兼容 DeepSeek Harness / Claude Code / 任何支持 `AGENTS.md` 生态的编码 agent。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.2.0-blue.svg)](VERSION)
[![Skills](https://img.shields.io/badge/skills-3-green.svg)](skills/)

---

## 它解决什么

直接贴需求让 AI 写码，结局通常是：**AI 把你的"没想过"当成"没写"，然后自信地补全。**

它补全的每一个值单独看都合理，合起来却和你的原型对不上——逻辑错误遍布，还都发生在你审不到的地方。这不是模型能力问题，是**规格可执行性**问题。

本工作流针对三个机制下手：

| 病灶 | 对策 |
|---|---|
| 文档写不出交互逻辑（状态流转、边界、失败语义） | **三个必答问题**：数据契约 / 状态转换 / 异常路径；答不清的那一条才升级为表，空格子=规格空洞 |
| 审 spec 时读得通就以为对（流畅性错觉） | **AI 自报表 + 逐条确认**：只审"AI 替你做了哪些决定"，不审"读起来通不通" |
| 代码改了文档没跟上（spec drift） | **drift-check + 文档三形态**：能从代码推导的不手写，能生成的交给 CI |

## 与主流方案的区别

| | Spec Kit | Kiro | BMAD | **ai-dev-workflow** |
|---|---|---|---|---|
| 流程规模自适应 | ✗ 固定 | ✗ 固定 | 部分 | **✓ S/M/L/XL 判档** |
| 安装形态 | CLI（`uv tool install`） | 独立 IDE | npm/plugin | **纯 Markdown，复制即用** |
| 依赖特定工具链 | 指令集绑定 | 强绑定 | 中等 | **无** |
| 处理"文档很全但 AI 做不对" | 部分 | 部分 | ✗ | **✓ 三个必答问题 + 按需成表** |
| 确认机制 | 逐阶段 gate | hunk 级批准 | story 状态机 | **AI 自报 + 逐条反问** |
| 适合个人开发者 | 偏重 | 偏重 | 过重 | **✓ 从 S 档到 XL 档连续覆盖** |

## 安装

```bash
S=~/.claude/skills   # DSH 与 Claude Code 共用此目录；WorkBuddy 用 ~/.workbuddy/skills
cp -r skills/spec-workflow skills/drift-check $S/
cp -r templates workflow.md $S/spec-workflow/   # 模板内嵌进入口 skill
# ai-dev-workflow 为工序组件（disable-model-invocation），仅在 L 档方法调用结构时显式引用
cp -r skills/ai-dev-workflow $S/
# 把路由片段追加到项目 AGENTS.md（或用户级 AGENTS.md 全局生效）
cat AGENTS.md.snippet >> <你的项目>/AGENTS.md
```

## 使用

对 AI 说一句人话即可：

> "给报表加个导出 CSV"

工作流自动判档并输出理由：

- **S**（≤30 分钟小改）：直接做，测试过了就完事，零文档
- **M**（半天内单模块）：只读探索 → 计划 → 你确认 → TDD 实现 → 评审
- **L**（新功能/新项目）：spec 落盘 → **逐条确认** → plan →（跨 ≥3 层时补方法调用结构）→ tasks → 逐任务红绿 → 评审（**review.md 为必要件**）
- **XL**（系统级）：PRD + 架构 + ADR 基座 → 切模块 → 逐模块走 L 档

随时可覆盖：**"这个按 L 档走"**。

### 四档实例

- **S**：「列表页日期改成相对时间」→ 判 S，直接改 + 跑测试，一轮完事
- **M**：「用户接口加导出 CSV，必须分页别一次全捞」→ 计划里问一句（全量还是流式）→ 你确认 → TDD 4 任务 → 评审 → **同批更新既有 spec 的接口清单节**
- **L**：「做一个书签管理工具」→ 澄清（单人 or 多人？要导入浏览器书签吗？）→ `docs/specs/001-bookmark/spec.md` 落盘 → AI 自报表逐条问你 → plan（含字段契约/状态转换表）→ tasks → 逐任务红绿；隔天新会话说「继续 001」即可续作
- **XL**：「做一个 CRM，客户/联系人/商机/跟进 + 权限」→ 先建 `docs/product/prd.md` + `docs/architecture.md`（模块边界、契约、数据模型语义）→ 基座逐条确认 → 切 4 个模块，一会话只进一个

## 目录

```
skills/
  spec-workflow/SKILL.md    # 入口：冷启动续作 + 四档判档 + 确认协议
  drift-check/SKILL.md      # 防漂移：实现前后各一次，含证据 JSON 同 PR
  ai-dev-workflow/          # 工序组件（禁用自动触发）：方法调用结构四层签名 + 真实样本
templates/
  spec.md  plan.md  tasks.md              # 特性层
  field-contract.md                       # ★ 数据/配置契约（先答三问，答不清再成表）
  state-machine.md                        # ★ 状态转换（先答三问）
  error-path.md                           # ★ 异常路径（先答三问）
  permission-matrix.md                    # 可选：仅多用户/多角色系统
  prd.md  architecture.md  module-spec.md # 全局/模块层
  adr.md                                  # 决策记录
workflow.md                 # 一页流程 + 三个必答问题 + 双轴评审 + 降级自检清单
AGENTS.md.snippet           # 6 行，粘贴即用
docs/specs/000-mvp/         # 本项目自身用该工作流开发的记录（狗粮）
```

## 设计立场

这四条是硬约束，不是风格偏好（详见 [CONTRIBUTING.md](CONTRIBUTING.md)）：

1. **能从代码推导的信息不手写文档**——写了必然漂移；反过来，**不写 AI 必然自己编的必须写**（校验规则、错误文案、状态出口、失败语义）
2. **可验证性优先于流程严谨度**——流程不提高一次正确率，它只是把失败前移到便宜的阶段；每条验收标准都要能变红
3. **文档越短遵守率越高**——指令诅咒：spec ≤50 行、plan ≤80 行、skill ≤60 行、snippet ≤10 行
4. **审"AI 替你做的决定"，不审"读起来通不通"**——spec 尾部强制 AI 自报表，逐条反问确认
5. **表格是升级选项，不是门槛**——先答三个必答问题，能一句话答完就散文写；实测 30 个 spec 三表成表率仅 24% / 12% / 28%

## 已知限制

- 目前为中文模板（字段名英文、结构可译），无多语言版本
- 生成链（OpenAPI/ER 图 CI 刷新）只提供配置约定，不自带生成器
- 无 CLI 强制力：gate 靠约定 + 自报表痕迹，长会话中仍可能被跳过（这是有意取舍——换取零安装与跨工具）
- 判档规则在 12 个样本上自测一致率 ≥11/12，未做大规模验证

## v0.2 变更（2026-12-06）

- **三张可执行表 → 三个必答问题**：强制填表在真实 spec 中落地率低（成表率 24% / 12% / 28%），改为先答问题、答不清才升级为表；权限矩阵降为可选
- **新增异常路径模板** `templates/error-path.md`：覆盖外部依赖/识别/失败语义
- **review.md 升为必要件**：固定 `docs/specs/<NNN>-<slug>/review.md`，缺失不得把 spec 置 ✅；它是唯一逐格核对三问/三表的环节
- **方法调用结构工序并入 L 档**：跨 ≥3 层或 ≥5 文件时，plan 之后补 `call-structure.md`；`ai-dev-workflow` 降为工序组件（禁用自动触发），样本换成本机真实项目产物
- **分支与提交门禁**：M/L/XL 从 main 切 feature/fix/hotfix，一个原子任务一次提交；`gate_check.py` 四类机器判定 + CI 复核，语义对齐仍人工双轴评审
- **drift-check 强化**：证据 JSON 与代码同 PR；生成物由生成器/CI 刷新

## 来源与署名

- `skills/spec-workflow`、`skills/drift-check`、大部分 `templates/` 与 `workflow.md`：本项目原创，MIT，版权归 WEI SONGSHAN。
- `skills/ai-dev-workflow/`（工序组件）：由王教成 Wang Jiaocheng（波动几何）的第三方 skill 裁剪改写而来，保留原作者署名；作为方法调用结构工序并入 L 档，非本仓库原创。其 `references/` 内文章与样本版权归原作者。
- v0.2 的三问化改造、异常路径模板、review.md 硬产物、分支门禁等增量：对原创部分的演进，随本项目 MIT 发布。

## 许可

项目原创部分以 [MIT](LICENSE) 发布；第三方裁剪组件的上游权利归原作者，见上节。
