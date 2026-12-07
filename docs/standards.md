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

## 可执行的检查器

`standards/lib/check.cjs` —— 零依赖单文件。

### 内置 7 条规则

| 规则 | 检查什么 | 默认 |
|---|---|---|
| `blind-sleep` | 等待 ≥10s 且无观测（盲等） | 启用 |
| `root-path-write` | 文件写到盘根 | 启用 |
| `destructive-without-dryrun` | 危险删除且无 DryRun | 启用 |
| `no-explicit-any` | TypeScript 显式 any | 启用 |
| `no-console-log` | 遗留 console.log | 启用 |
| `no-commit-debugger` | 调试断点语句 | 启用 |
| `commit-message-format` | Conventional Commits | 关闭 |

### 四种用法

```bash
# 检查单条命令（执行前自检）
node standards/lib/check.cjs --cmd "Start-Sleep -Seconds 60"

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
STANDARDS_LOCAL=/path/to/my-rules.json node standards/lib/check.cjs --all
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
    ├── check.cjs                  检查器（零依赖单文件）
    └── rules.json                 规则集
```

> `PROJECT_AGENTS.template.md` 不叫 `AGENTS.md` 是刻意的——该目录下的 `AGENTS.md` 会被 agent 当真实指令文件加载，模板不该被误读。
