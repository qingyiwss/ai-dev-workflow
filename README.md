# ai-dev-workflow

> **规模自适应的 AI 开发工作流** —— 从改一行到建一套系统，同一个流程，不同的深度。

纯 Markdown，零依赖，零 CLI。兼容 DeepSeek Harness / Claude Code / Cursor / 任何支持 `AGENTS.md` 生态的编码 agent。

<br />

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.3.0-blue.svg)](VERSION)
[![Skills](https://img.shields.io/badge/skills-3-green.svg)](skills/)
[![Standards](https://img.shields.io/badge/standards-7%20rules-orange.svg)](standards/)

<br />

**目录** · [它解决什么](#它解决什么) · [核心机制](#核心机制) · [三十秒上手](#三十秒上手) · [四档判档](#四档判档) · [编码规范体系](#编码规范体系) · [与主流方案的区别](#与主流方案的区别) · [目录结构](#目录结构) · [设计立场](#设计立场) · [已知限制](#已知限制) · [变更记录](#变更记录)

---

## 它解决什么

直接贴需求让 AI 写码，结局通常是：

> **AI 把你的「没想过」当成「没写」，然后自信地补全。**

它补全的每一个值单独看都合理，合起来却和你的原型对不上——逻辑错误遍布，还都发生在你审不到的地方。

这不是模型能力问题，是**规格可执行性**问题。

---

## 核心机制

针对三个病灶，各下一剂：

| 病灶 | 症状 | 对策 |
|---|---|---|
| **规格空洞** | 文档写不出交互逻辑（状态流转、边界、失败语义） | **三个必答问题**：数据契约 / 状态转换 / 异常路径。答得清就散文写，答不清才升级为表 |
| **流畅性错觉** | 审 spec 时「读得通」就以为对了 | **AI 自报表 + 逐条确认**：只审「AI 替你做了哪些决定」，不审「读起来通不通」 |
| **规格漂移** | 代码改了，文档没跟上 | **drift-check + 文档三形态**：能从代码推导的不手写，能生成的交给 CI |

### 还有第四剂（v0.3 新增）

| 病灶 | 症状 | 对策 |
|---|---|---|
| **规则写了不执行** | AGENTS.md 写了十几条，实测遵守率极低 | **可执行的检查器 + 项目规范层**：把「希望 AI 遵守」换成「提交前拦得住」 |

---

## 三十秒上手

```bash
# 1. 复制 skills 到你的 agent 目录
S=~/.claude/skills          # Claude Code；DSH 用 ~/.dsh/skills
cp -r skills/spec-workflow skills/drift-check skills/ai-dev-workflow $S/

# 2. 把路由片段追加到项目 AGENTS.md
cat AGENTS.md.snippet >> <你的项目>/AGENTS.md
```

然后对 AI 说一句人话：

> 「给报表加个导出 CSV」

工作流会自动判档、输出理由、按档位执行。

**想覆盖判档**：直接说「这个按 L 档走」。

---

## 四档判档

| 档位 | 判定 | 流程 |
|:---:|---|---|
| **S** | 单点修改、不新增接口、≤30 分钟 | 直接实现 → 测试验证 → 完事，**零文档** |
| **M** | 一个明确功能、影响 1 个模块、半天内 | 只读探索 → 对话内计划 → **你确认** → 实现 → 评审 |
| **L** | 新功能/新项目/跨模块/数天以上 | spec 落盘 → **逐条确认** → plan → tasks → 逐任务实现 → 评审（**review.md 为必要件**） |
| **XL** | 长期维护/多模块 >3 | PRD + 架构 + ADR 基座 → **基座逐条确认** → 切模块 → 逐模块走 L 档 |

### 四个真实场景

<table>
<tr><td width="80"><b>S</b></td><td>

**「列表页日期改成相对时间」**

判 S → 直接改 + 跑测试，一轮完事，不产文档。

</td></tr>
<tr><td><b>M</b></td><td>

**「用户接口加导出 CSV，必须分页别一次全捞」**

计划里问一句（全量还是流式）→ 你确认 → TDD 4 个任务 → 评审 → **同批更新既有 spec 的接口清单节**。

</td></tr>
<tr><td><b>L</b></td><td>

**「做一个书签管理工具」**

澄清（单人还是多人？要导入浏览器书签吗？）→ `docs/specs/001-bookmark/spec.md` 落盘 → **AI 自报表逐条问你** → plan（含字段契约、状态转换表）→ tasks → 逐任务实现。

隔天新会话说「继续 001」即可续作。

</td></tr>
<tr><td><b>XL</b></td><td>

**「做一个 CRM，客户/联系人/商机/跟进 + 权限」**

先建 `docs/product/prd.md` + `docs/architecture.md`（模块边界、契约、数据模型语义）→ 基座逐条确认 → 切 4 个模块，**一会话只进一个**。

</td></tr>
</table>

---

## 编码规范体系

> v0.3 新增。解决「规范写了但没生效」的问题。

### 为什么需要

评审是双轴的：**① 实现规范 ② spec 逐条对齐**。

但第 ① 轴原本**没有输入**——工作流说「要审规范」，从没说过规范从哪来、长什么样。

### 四层结构

| 层 | 位置 | 内容 | 加载时机 |
|---|---|---|---|
| **全局** | agent 的用户级指令文件 | 编码行为准则（简洁、精准改动、目标驱动） | 每轮 |
| **项目** | `<项目>/AGENTS.md` | 项目铁律 3-5 条 | 每轮 |
| **分层** | `<项目>/src/<模块>/AGENTS.md` | 该层特有约束 | 读写该目录后 |
| **规范** | `<项目>/CODING_STANDARDS.md` | 完整规范（详细版） | 评审时 + 人读 |

**关键设计**：分层按需加载，避免「规则越多、每条遵守率越低」。

### 快速建立项目规范

```bash
# 1. 复制模板到项目根
cp standards/CODING_STANDARDS.md <你的项目>/

# 2. 按「现有代码」填写，不是发明规则
#    先统计：grep -rn "raise .*Error" src/ | head -20
#    再写：  "领域异常命名 <概念>Error" 现状：3/3 模块遵守

# 3. 可选：装 pre-commit hook
echo 'node standards/lib/check.cjs --diff --staged' > .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

### 可执行的检查器

`standards/lib/check.cjs` —— 零依赖单文件，7 条内置规则：

| 规则 | 检查什么 |
|---|---|
| `blind-sleep` | 等待 ≥10s 且无观测（盲等） |
| `root-path-write` | 文件写到盘根 |
| `destructive-without-dryrun` | 危险删除且无 DryRun |
| `no-explicit-any` | TypeScript 显式 any |
| `no-console-log` | 遗留 console.log |
| `no-commit-debugger` | 调试断点语句 |
| `commit-message-format` | Conventional Commits（默认关） |

**四种用法**：

```bash
node standards/lib/check.cjs --cmd "Start-Sleep -Seconds 60"    # 检查单条命令
node standards/lib/check.cjs --diff --staged                     # 检查暂存区（接 git hook）
node standards/lib/check.cjs --diff --file src/a.ts              # 检查单个文件
node standards/lib/check.cjs --sources                           # 列出规则来源
```

**退出码语义**：`0` 无违规 / `1` 有违规 / `2` 参数或配置错误 —— 可直接接 CI。

### 规则分层，不绑机器

```
standards/lib/rules.json              ← 通用规则（零绝对路径，随仓库分发）
./coding-standards.local.json         ← 项目私有规则（同 id 覆盖通用）
```

---

## 与主流方案的区别

|  | Spec Kit | Kiro | BMAD | **ai-dev-workflow** |
|---|:---:|:---:|:---:|:---:|
| 流程规模自适应 | ✗ 固定 | ✗ 固定 | 部分 | **✓ S/M/L/XL** |
| 安装形态 | CLI | 独立 IDE | npm/plugin | **纯 Markdown，复制即用** |
| 依赖特定工具链 | 指令集绑定 | 强绑定 | 中等 | **无** |
| 处理「文档很全但 AI 做不对」 | 部分 | 部分 | ✗ | **✓ 三问 + 按需成表** |
| 确认机制 | 逐阶段 gate | hunk 级批准 | story 状态机 | **AI 自报 + 逐条反问** |
| 编码规范可执行 | ✗ | ✗ | ✗ | **✓ standards/check.cjs** |
| 适合个人开发者 | 偏重 | 偏重 | 过重 | **✓ S 到 XL 连续覆盖** |

---

## 目录结构

```
.
├── skills/
│   ├── spec-workflow/SKILL.md      # 入口：冷启动续作 + 四档判档 + 确认协议
│   ├── drift-check/SKILL.md        # 防漂移：实现前后各一次
│   └── ai-dev-workflow/            # 工序组件（禁用自动触发）：方法调用结构
│
├── templates/                      # 11 个模板
│   ├── spec.md  plan.md  tasks.md           # 特性层
│   ├── field-contract.md                    # ★ 数据/配置契约
│   ├── state-machine.md                     # ★ 状态转换
│   ├── error-path.md                        # ★ 异常路径
│   ├── permission-matrix.md                 # 可选：多用户系统
│   ├── prd.md  architecture.md  module-spec.md   # 全局/模块层
│   └── adr.md                               # 决策记录
│
├── standards/                      # ★ v0.3 规范层
│   ├── README.md                   #   体系总纲（四层结构）
│   ├── CODING_STANDARDS.md         #   项目规范模板
│   ├── PROJECT_AGENTS.template.md  #   项目指令模板（含分层写法）
│   ├── conventions/                #   语言默认约定
│   │   ├── typescript.md
│   │   ├── python.md
│   │   └── sql.md
│   └── lib/
│       ├── check.cjs               #   检查器（零依赖单文件）
│       └── rules.json              #   规则集
│
├── workflow.md                     # 一页流程：三问 + 双轴评审 + 实现环节
├── AGENTS.md.snippet               # 6 行，粘贴即用
└── docs/specs/000-mvp/             # 本项目用自己开发的记录（狗粮）
```

---

## 设计立场

这五条是硬约束，不是风格偏好（详见 [CONTRIBUTING.md](CONTRIBUTING.md)）：

**① 能从代码推导的信息不手写文档**

写了必然漂移。反过来，**AI 必然自己编的必须写**：校验规则、错误文案、状态出口、失败语义。

**② 可验证性优先于流程严谨度**

流程不提高一次正确率，它只是把失败前移到便宜的阶段。每条验收标准都要能**变红**。

**③ 文档越短遵守率越高**

指令诅咒：spec ≤50 行、plan ≤80 行、skill 正文 ≤100 行、snippet ≤10 行。

> 实测依据：文件越长，模型对**每一条**的遵守率越低。

**④ 审「AI 替你做的决定」，不审「读起来通不通」**

spec 尾部强制 AI 自报表，逐条反问确认。

**⑤ 表格是升级选项，不是门槛**

先答三个必答问题，能一句话答完就散文写。
实测 30 个 spec 三表成表率仅 **24% / 12% / 28%** —— 强制填表没落地。

---

## 已知限制

| 限制 | 说明 |
|---|---|
| **只有中文模板** | 字段名英文、结构可译，但暂无多语言版本 |
| **生成链只给约定** | OpenAPI / ER 图的 CI 刷新只提供配置约定，不自带生成器 |
| **无 CLI 强制力** | gate 靠约定 + 自报表痕迹，长会话中仍可能被跳过——这是有意取舍，换取零安装与跨工具 |
| **判档规则未大规模验证** | 12 个样本自测一致率 ≥11/12 |
| **检查器能力有限** | 正则级判断，不能替代 eslint / tsc（AST 分析、自动修复靠专业工具） |

---

## 变更记录

### v0.3（2026-12-07）

- **新增 `standards/` 规范层**：补齐「实现规范」这条轴的输入
  - 规范体系总纲（四层结构：全局 / 项目 / 分层 / 规范文件）
  - 项目规范模板 + 项目指令模板（含分层写法）
  - 3 种语言的默认约定（TypeScript / Python / SQL）
  - **可执行检查器** `check.cjs`（7 条规则，零依赖）
- **替换空承诺**：`workflow.md` 里的 `gate_check.py` 从未存在，改为可运行的 `standards/lib/check.cjs`
- **补「实现环节」**：原来只有「红绿」两个字，现在有测试判断表 + 「能红」判据
- **SKILL.md 新增 2.2 步**：L 档 plan 之后确认项目有编码规范，没有则从模板生成

### v0.2（2026-12-06）

- **三张可执行表 → 三个必答问题**：强制填表落地率低（24% / 12% / 28%），改为先答问题、答不清才升级为表
- **新增异常路径模板** `templates/error-path.md`
- **review.md 升为必要件**：缺失不得把 spec 置 ✅
- **方法调用结构并入 L 档**：跨 ≥3 层或 ≥5 文件时补 `call-structure.md`
- **分支与提交门禁**：M/L/XL 切 feature/fix/hotfix，一个原子任务一次提交
- **drift-check 强化**：证据 JSON 与代码同 PR

---

## 来源与署名

| 部分 | 来源 |
|---|---|
| `skills/spec-workflow`、`skills/drift-check`、大部分 `templates/`、`workflow.md`、`standards/` | 本项目原创，MIT，版权归 WEI SONGSHAN |
| `skills/ai-dev-workflow/`（工序组件） | 由王教成 Wang Jiaocheng（波动几何）的第三方 skill 裁剪改写，保留原作者署名。其 `references/` 内文章与样本版权归原作者 |
| v0.2 三问化改造、异常路径模板、review.md 硬产物、分支门禁 | 对原创部分的演进，随本项目 MIT 发布 |
| v0.3 `standards/` 规范层、检查器 | 对原创部分的演进，随本项目 MIT 发布 |

---

## 许可

项目原创部分以 [MIT](LICENSE) 发布。

第三方裁剪组件的上游权利归原作者，见上节。

---

<div align="center">
<sub>用本项目自己的流程开发本项目 —— 见 <a href="docs/specs/000-mvp/">docs/specs/000-mvp/</a></sub>
</div>
