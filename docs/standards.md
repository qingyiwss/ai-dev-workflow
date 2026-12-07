# 编码规范体系（standards/）

> 解决「规范写了但没生效」的问题。
>
> 返回 [README](../README.md)

---

## 为什么需要这一层

评审是双轴的：**① 实现规范 ② spec 逐条对齐**。

但第 ① 轴原本**没有输入**——工作流说「要审规范」，从没说过规范从哪来、长什么样。

更实际的问题是：很多项目**根本没有规范文件**。规则靠零散的口头约定和记忆传递，AI 读不到，也就无从遵守。

`standards/` 补上这个输入。

---

## 规范来源：三选一

| 方式 | 适用 | 我们做什么 |
|---|---|---|
| **A. 用我们的 preset** | 新项目、无既有规范 | 按技术选型推荐 preset，生成 `CODING_STANDARDS.md` |
| **B. 用你自己的规范** | 公司规范 / 团队 wiki / 既有文件 | **只确认位置，不改写一个字** |
| **C. 暂不设技术规范** | 试验项目、一次性脚本 | 只有 `AGENTS.md` 的行为准则，明确告知代价 |

**C 是合法选项。** 但必须显式记录，不能因为「忘了写」而变成 C。
它的代价是：评审轴一空转，跨模块风格可能随代码增长逐步漂移。

---

## 6 个 preset，均基于成熟标准

规范分三类，来源完全不同：

| 类别 | 占比 | 来源 |
|---|---|---|
| 通用规范 | ~70% | 成熟标准（PEP 8 / Airbnb / 阿里 P3C / RFC 2119） |
| 技术栈默认 | ~20% | 语言/框架社区共识 |
| 项目特有 | ~10% | 只有这个项目知道 |

**preset 解决前两类，第三类永远需要项目自己写。**

| preset | 上游标准 | 适用 |
|---|---|---|
| [`generic`](../standards/presets/generic.md) | RFC 2119 + Stack Overflow 2026 官方指南 | 任何项目（**必选**） |
| [`python`](../standards/presets/python.md) | PEP 8 + Google Python Style Guide | Python 3.10+ |
| [`typescript`](../standards/presets/typescript.md) | Airbnb JS/TS Style Guide | TS 5+ / JS ES2022+ |
| [`java`](../standards/presets/java.md) | 阿里巴巴 Java 开发手册（黄山版） | Java 8+ |
| [`postgres`](../standards/presets/postgres.md) | Supabase Postgres Best Practices | PostgreSQL 12+ |
| [`web-ui`](../standards/presets/web-ui.md) | Web Interface Guidelines + Vercel React | 任何 Web 前端 |

### 组合方式

```
Python 后端 + PostgreSQL    → generic + python + postgres
TypeScript 前端 + Web UI    → generic + typescript + web-ui
Java 后端 + MySQL           → generic + java（阿里手册含 MySQL 章节）
```

### preset 的写法约定

- 强制等级用 **RFC 2119**（MUST / SHOULD / MAY），不用「请」「尽量」
- 每条关键规则配**正反例**
- 标注哪些**可机器检查**（交给 linter，不占人工评审）
- 摘录上游标准可执行的部分（30-50 条），**不整份搬运**

详见 [presets/README.md](../standards/presets/README.md)。

---
## 四层结构

| 层 | 位置 | 内容 | 加载时机 |
|---|---|---|---|
| **全局** | agent 的用户级指令文件（`AGENTS.md` / `CLAUDE.md` 等） | 编码行为准则（简洁、精准改动、目标驱动） | 每轮 |
| **项目** | `<项目>/AGENTS.md` | 项目铁律 3-5 条 | 每轮 |
| **分层** | `<项目>/src/<模块>/AGENTS.md` | 该层特有约束 | 读写该目录后 |
| **规范** | `<项目>/CODING_STANDARDS.md` | 完整规范（详细版） | 评审时 + 人读 |

### 为什么分四层

| 层 | 理由 |
|---|---|
| 全局 | 跨项目通用，必须每轮生效（如「不要臆测性编码」） |
| 项目 | 这个项目特有（如「禁止修改 `src/services/auto-generated/`」） |
| 分层 | **按需加载**，避免规则过多导致遵守率整体下降 |
| 规范文件 | 给评审和人看的详细版；AI 不自动读，避免占用每轮 token |

### 一个实测依据

规则文件越长，模型对**每一条**的遵守率越低。

所以**不要把全部规范塞进每轮加载的文件**。分层加载让「改 A 模块时才看 A 的规则」成为可能。

---

## 快速建立项目规范

### 步骤 1：复制模板

```bash
cp standards/CODING_STANDARDS.md <你的项目>/
```

### 步骤 2：按「现有代码」填写，不是发明规则

```bash
# 先统计现有惯例
grep -rn "raise .*Error" src/ | head -20
grep -rn "console.log" src/ | wc -l
```

然后写：

```markdown
## 错误处理
- 领域异常命名 `<概念>Error`，继承 `ValueError`

**现状**：现有 3/3 模块遵守。
```

**填写原则**：如果写了规则但现有代码全不遵守 —— 要么改代码，要么删规则。
**不要留着一条永远被违反的规则**，它会稀释其他规则的权威性。

### 步骤 3：装 pre-commit hook（可选）

```bash
echo 'node standards/lib/check.cjs --diff --staged' > .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

---

## 已有项目怎么补规范

**按现状填，不发明规则。**

1. 先补 `AGENTS.md`：从现有代码归纳 3-5 条铁律（已在遵守的那几条）
2. 再补 `CODING_STANDARDS.md`：逐节对照现状填写

**判据**：写了规则但现有代码 0 遵守 → 要么改代码，要么删规则。

> 留一条永远被违反的规则，会稀释其他所有规则的权威性。

## 全新项目怎么起步

不必填完整模板。先写 **10 行最小集**：

- 命名惯例（3 行）
- 错误处理方式（3 行）
- 测试放哪（2 行）
- 禁区（2 行）

够第一屏代码用即可，随代码增长补。

> 反过来做（一次写满 200 行规范）的结局通常是：前 3 条被遵守，其余全部遗忘。

---
## 可执行的检查器

`standards/lib/check.cjs` —— 单文件，零 npm 依赖（只用 Node 内置模块）。

### 内置规则

**通用规则集 5 条**（随仓库分发，任何项目都适用）：

| 规则 | 检查什么 | 默认 | 类别 |
|---|---|---|---|
| `no-explicit-any` | TypeScript 显式 any | 启用 | 代码风格 |
| `no-console-log` | 遗留 console.log | 启用 | 代码风格 |
| `no-commit-debugger` | 调试断点语句 | 启用 | 代码风格 |
| `commit-message-format` | Conventional Commits | **关闭** | 代码风格 |
| `spec-review-required` | 改 `docs/specs/` 时必须有 `review.md` | 启用 | 产物完整性 |

合计 **4 条默认启用 + 1 条可选**。

### 可选规则集：agent 行为护栏

另有三条规则**不在通用集里**，放在 `standards/lib/rules.agent-guard.json.example`：

| 规则 | 检查什么 |
|---|---|
| `blind-sleep` | 等待 ≥10s 且无观测（盲目等待） |
| `root-path-write` | 把文件写到盘根 |
| `destructive-without-dryrun` | 危险删除且无 DryRun |

**为什么单独放**：它们防的是「AI agent 这个执行者的操作危险」，不是「代码写得对不对」。

换成真人开发者，这三条一条都不成立——人不会盲等 15 分钟，也不会把临时文件写到 `C:\` 根目录。

放进「编码规范」会让外部用户困惑：为什么你的规范里有一条「禁止盲等」？

**启用方式**（任选其一）：

```bash
# 临时启用
STANDARDS_LOCAL=./standards/lib/rules.agent-guard.json.example node standards/lib/check.cjs --cmd "Start-Sleep -Seconds 60"

# 或复制到项目私有配置
cp standards/lib/rules.agent-guard.json.example coding-standards.local.json
```

启用后其行为：

| 形式 | 判定 |
|---|---|
| `Start-Sleep -Seconds 15` | 拦截 |
| `sleep 20` | 拦截 |
| `ping -n 10 127.0.0.1` | 拦截（Windows ping 次数常被用作等待） |
| `timeout /t 20` | 拦截 |
| `timeout 20`（单独出现） | 拦截 |
| `timeout 30 curl ...` | **放行**（Linux timeout 命令，限时执行非等待） |
| `ping -c 10 host` | **放行**（Linux 计数，正常探测） |
| `Wait-FileCount` 等 | **放行**（可观测轮询工具） |

### 四种用法

```bash
# 检查单条命令（执行前自检）
node standards/lib/check.cjs --cmd "..."      # 命令类检查（需启用 agent-guard 规则集）

# 检查暂存区（接 git hook / CI）
node standards/lib/check.cjs --diff --staged

# 检查单个文件
node standards/lib/check.cjs --diff --file src/a.ts

# 列出规则来源与启用状态
node standards/lib/check.cjs --sources
```

### 退出码语义

| 退出码 | 含义 |
|---|---|
| `0` | 无违规 / 断言通过 |
| `1` | 有违规 / 断言失败 |
| `2` | 参数或配置错误 |

**可直接接 CI**：`node check.cjs --diff --staged || exit 1`

### 高级模式

```bash
# 扫历史会话（诊断用，需 agent 支持会话导出）
node standards/lib/check.cjs --all

# 诊断：某会话加载了哪些指令文件
node standards/lib/check.cjs --injections <会话路径>

# 断言：某规则文件必须出现过（回归测试）
node standards/lib/check.cjs --injections <路径> --expect "domain/AGENTS.md"
```

---

## 规则分层，不绑机器

```
standards/lib/rules.json              ← 通用规则（零绝对路径，随仓库分发）
./coding-standards.local.json         ← 项目私有规则（同 id 覆盖通用）
```

**设计原则**：

| 原则 | 说明 |
|---|---|
| 通用规则零绝对路径 | 换机器、换项目、跨平台都能用 |
| 私有规则外置 | 本机路径、私有工具链写在 local.json，不入库 |
| 同 id 覆盖 | 项目可以只改一条规则，不必复制整份 |

环境变量覆盖：

```bash
STANDARDS_LOCAL=/path/to/my-rules.json node standards/lib/check.cjs --cmd "Start-Sleep -Seconds 60"
```

---

## 能力边界

**检查器是正则级判断，不能替代专业工具**：

| 能力 | check.cjs | eslint / tsc |
|---|:---:|:---:|
| 简单模式匹配 | ✅ | ✅ |
| AST 分析（未使用变量、类型） | ❌ | ✅ |
| 自动修复 | ❌ | ✅（部分） |
| 插件生态 | ❌ | ✅ |

**定位**：轻量兜底，覆盖「一眼能看出」的问题。**项目该装 linter 还是得装**。

---

## 与工作流的衔接点

| 工作流环节 | 用到什么 |
|---|---|
| L 档 plan 之后 | 确认项目有 `CODING_STANDARDS.md`（没有则从模板生成） |
| 逐任务实现时 | 遵守已自动加载的 `AGENTS.md`（全局 / 项目 / 分层） |
| 提交前 | `node standards/lib/check.cjs --diff --staged` |
| 评审轴一 | 对照 `CODING_STANDARDS.md`，只审机器判不了的部分 |

---

## 目录内容

```
standards/
├── README.md                      体系总纲（四层结构、填写原则）
├── CODING_STANDARDS.md            项目规范模板（复制到项目根）
├── PROJECT_AGENTS.template.md     项目指令模板（含分层写法）
├── conventions/                   各语言默认约定（起点参考）
│   ├── typescript.md
│   ├── python.md
│   └── sql.md
└── lib/
    ├── check.cjs                  检查器（单文件，零 npm 依赖）
    └── rules.json                 规则集
```

> `PROJECT_AGENTS.template.md` 不叫 `AGENTS.md` 是刻意的——该目录下的 `AGENTS.md` 会被 agent 当真实指令文件加载，模板不该被误读。
