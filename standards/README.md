# 编码规范体系（standards/）

> 解决「规范写了但没生效」的问题。
> **本目录是可拔插的**：用我们的 preset、用你自己的规范、或暂不设规范 —— 三种都合法。

---

## 为什么需要这一层

评审是双轴的：**① 实现规范 ② spec 逐条对齐**。

但第 ① 轴原本**没有输入**——工作流说「要审规范」，从没说过规范从哪来、长什么样。

更实际的问题是：很多项目根本没有规范文件。规则靠零散的口头约定传递，AI 读不到，也就无从遵守。

---

## 规范分三类，来源完全不同

| 类别 | 占比 | 来源 | 谁来写 |
|---|---|---|---|
| **通用规范** | ~70% | 成熟标准（PEP 8 / Airbnb / 阿里 P3C / RFC 2119） | **直接用，不发明** |
| **技术栈默认** | ~20% | 语言/框架社区共识 | preset 提供 |
| **项目特有** | ~10% | 只有这个项目知道 | 项目自己填 |

**preset 解决前两类，第三类永远需要项目自己写。**

---

## 四层结构

| 层 | 位置 | 内容 | 加载时机 |
|---|---|---|---|
| **全局** | agent 的用户级指令文件（`AGENTS.md` / `CLAUDE.md` 等） | 编码行为准则（简洁、精准改动、目标驱动） | 每轮 |
| **项目** | `<项目>/AGENTS.md` | 项目铁律 3-5 条 | 每轮 |
| **分层** | `<项目>/src/<模块>/AGENTS.md` | 该层特有约束 | 读写该目录后 |
| **规范** | `<项目>/CODING_STANDARDS.md` | 引用哪些 preset + 项目特例 | 评审时 + 人读 |

**分层按需加载**，避免「规则越多、每条遵守率越低」。

---

## 三种使用方式（项目自己选）

### A. 用我们的 preset（推荐新项目）

```markdown
<!-- CODING_STANDARDS.md -->
presets:
  - generic      # 必选，语言无关的强制等级约定
  - python       # 按语言选
  - postgres     # 按数据库选
```

### B. 用你自己的规范

公司已有规范、团队 wiki、既有文件 —— **我们只确认位置，不改写一个字**。

```markdown
本项目规范见：<路径 / 链接>
```

### C. 暂不设技术规范

只有 `AGENTS.md` 的行为准则。**必须显式记录代价**：

> 评审轴一空转，只剩「会不会出事」的爆炸半径评审；跨模块风格可能随增长漂移。

**C 是合法选项** —— 否则本项目就成了「强制规范」工具，不再通用。

---

## 可用 preset

| preset | 上游标准 | 适用 |
|---|---|---|
| [`generic`](presets/generic.md) | RFC 2119 + Stack Overflow 2026 官方指南 | **任何项目（必选）** |
| [`python`](presets/python.md) | PEP 8 + Google Python Style Guide | Python 3.10+ |
| [`typescript`](presets/typescript.md) | Airbnb JS/TS Style Guide | TS 5+ / JS ES2022+ |
| [`java`](presets/java.md) | 阿里巴巴 Java 开发手册（黄山版） | Java 8+ |
| [`postgres`](presets/postgres.md) | Supabase Postgres Best Practices | PostgreSQL 12+ |
| [`web-ui`](presets/web-ui.md) | Web Interface Guidelines + Vercel React | 任何 Web 前端 |

详见 [presets/README.md](presets/README.md)：组合方式、写法约定、自定义方法。

---

## 强制等级用 RFC 2119

| 词 | 含义 | 违反后果 |
|---|---|---|
| **MUST / 必须** | 绝对要求 | 阻断合入 |
| **MUST NOT / 禁止** | 绝对不许 | 阻断合入 |
| **SHOULD / 建议** | 强烈推荐 | 可豁免，需记理由 |
| **MAY / 可以** | 完全可选 | 无 |

**不要用「请」「尽量」「注意」** —— 这些在 AI 眼里等于没写。

---

## 可执行的检查器

`standards/lib/check.cjs` —— 单文件零 npm 依赖，5 条通用规则 + 3 条可选护栏。

```bash
node standards/lib/check.cjs --cmd "Start-Sleep -Seconds 60"    # 检查单条命令
node standards/lib/check.cjs --diff --staged                     # 检查暂存区（接 git hook）
node standards/lib/check.cjs --diff --file src/a.ts              # 检查单个文件
node standards/lib/check.cjs --sources                           # 列出规则来源
```

**退出码**：`0` 无违规 / `1` 有违规 / `2` 参数错误 —— 可直接接 CI。

**能力边界**：正则级判断，不能替代 eslint / tsc（AST 分析、自动修复靠专业工具）。

---

## 规则分层，不绑机器

```
standards/lib/rules.json              ← 通用规则（零绝对路径，随仓库分发）
./coding-standards.local.json         ← 项目私有规则（同 id 覆盖通用）
```

---

## 目录内容

```
standards/
├── README.md                      本文件：体系总纲
├── CODING_STANDARDS.md            项目规范模板（选 preset + 填特例）
├── PROJECT_AGENTS.template.md     项目指令模板（含分层写法）
├── presets/                       可拔插的规范包
│   ├── README.md                  preset 怎么选、怎么写、怎么自定义
│   ├── generic.md                 RFC 2119 通用约定（必选）
│   ├── python.md
│   ├── typescript.md
│   ├── java.md
│   ├── postgres.md
│   └── web-ui.md
└── lib/
    ├── check.cjs                  检查器（单文件，零 npm 依赖）
    ├── rules.json                 通用规则集（5 条，随仓库分发）
    └── rules.agent-guard.json.example
                                   可选护栏规则集（3 条，需手动启用）
```

> `PROJECT_AGENTS.template.md` 不叫 `AGENTS.md` 是刻意的 —— 该目录下的 `AGENTS.md` 会被 agent 当真实指令文件加载，模板不该被误读。
