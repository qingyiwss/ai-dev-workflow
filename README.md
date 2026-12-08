# ai-dev-workflow

> **规模自适应的 AI 开发工作流** —— 从改一行到建一套系统，同一个流程，不同的深度。

**核心是三份 Markdown**：3 个 skill + 一页流程 + 11 个模板，复制即用，不需要任何工具链。
另附一个**可选**的单文件检查器（Node 内置模块，零 npm 依赖），把「提交前检查」变成机器判定。

### 你只需要什么

| 只要… | 复制这些 | 需要 Node |
|---|---|---|
| **流程** | `skills/` + `workflow.md` + `templates/` | ❌ 不需要 |
| **流程 + 编码规范** | 再加 `standards/`（6 个 preset + 配置模板） | ❌ 不需要 |
| **流程 + 提交前自动检查** | 再加 `standards/lib/check.cjs` | ✅ 需要 |

兼容任何支持 `AGENTS.md` / `CLAUDE.md` 生态的编码 agent。

<br />

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.7.0-blue.svg)](VERSION)
[![Skills](https://img.shields.io/badge/skills-3-green.svg)](skills/)
[![Standards](https://img.shields.io/badge/standards-6%20presets%20%2B%205%20rules-orange.svg)](standards/)

<br />

**目录** · [它解决什么](#它解决什么) · [核心机制](#核心机制) · [三十秒上手](#三十秒上手) · [四档判档](#四档判档) · [编码规范体系](#编码规范体系) · [与主流方案的区别](#与主流方案的区别) · [目录结构](#目录结构) · [设计立场](#设计立场) · [已知限制](#已知限制) · [变更记录](#变更记录)

**深入阅读** · [编码规范详解](docs/standards.md) · [目录与文件职责](docs/structure.md)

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
S=~/.claude/skills          # 换成你的 agent 的 skill 目录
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

> **规范写了但没生效？** 这一层解决的就是它。

评审的第 ① 轴是「实现规范」，但原本没有输入——不知道规范从哪来、长什么样。

### 规范是可拔插的（三选一）

| 方式 | 适用 | 我们做什么 |
|---|---|---|
| **A. 用我们的 preset** | 新项目、无既有规范 | 按技术选型推荐 preset，生成 `CODING_STANDARDS.md` |
| **B. 用你自己的规范** | 公司规范 / 团队 wiki / 既有文件 | **只确认位置，不改写一个字** |
| **C. 暂不设技术规范** | 试验项目、一次性脚本 | 只有行为准则，明确告知代价 |

**C 是合法选项** —— 本项目不强制任何规范。

### 6 个 preset，均基于成熟标准

| preset | 上游标准 |
|---|---|
| `generic` | RFC 2119 + Stack Overflow 2026 官方指南（**必选**） |
| `python` | PEP 8 + Google Python Style Guide |
| `typescript` | Airbnb JS/TS Style Guide（148k★） |
| `java` | 阿里巴巴 Java 开发手册（黄山版） |
| `postgres` | Supabase Postgres Best Practices |
| `web-ui` | Web Interface Guidelines + Vercel React |

### 四层加载结构

| 层 | 位置 | 加载时机 |
|---|---|---|
| 全局 | agent 用户级指令文件 | 每轮 |
| 项目 | `<项目>/AGENTS.md` | 每轮 |
| 分层 | `<项目>/src/<模块>/AGENTS.md` | 读写该目录后 |
| 规范 | `<项目>/CODING_STANDARDS.md` | 评审时 + 人读 |

### 检查器（零 npm 依赖）

```bash
node standards/lib/check.cjs --diff --staged           # 代码内容
node standards/lib/check.cjs --require-files --staged  # 必需产物（如 review.md）
```

**4 条默认启用 + 1 条可选**（`commit-message-format` 默认关闭）。另有 3 条 agent 行为护栏放在可选的 `rules.agent-guard.json.example` 里，不随通用集启用。退出码 `0` 无违规 / `1` 有违规。

**完整说明** → [docs/standards.md](docs/standards.md)：三选一机制、preset 组合、项目规范填写原则、检查器全用法、能力边界。

---
## 与主流方案的区别

|  | Spec Kit | Kiro | BMAD | **ai-dev-workflow** |
|---|:---:|:---:|:---:|:---:|
| 流程规模自适应 | ✗ 固定 | ✗ 固定 | 部分 | **✓ S/M/L/XL** |
| 安装形态 | CLI | 独立 IDE | npm/plugin | **复制 Markdown 即用**（检查器可选） |
| 依赖特定工具链 | 指令集绑定 | 强绑定 | 中等 | **无** |
| 处理「文档很全但 AI 做不对」 | 部分 | 部分 | ✗ | **✓ 三问 + 按需成表** |
| 确认机制 | 逐阶段 gate | hunk 级批准 | story 状态机 | **AI 自报 + 逐条反问** |
| 编码规范可执行 | ✗ | ✗ | ✗ | **✓ standards/check.cjs** |
| 适合个人开发者 | 偏重 | 偏重 | 过重 | **✓ S 到 XL 连续覆盖** |

---

## 目录结构

```
├── skills/            spec-workflow（入口）· drift-check（防漂移）· ai-dev-workflow（工序）
├── templates/         11 个模板：spec/plan/tasks + 三张契约表 + prd/architecture/adr
├── standards/    ★    规范层：体系总纲 · 项目模板 · 3 语言约定 · 可执行检查器
├── workflow.md        一页流程：三问 + 双轴评审 + 实现环节
├── AGENTS.md.snippet  6 行，粘贴即用
└── docs/              详细文档 + 本项目自身的开发记录（狗粮）
```

各目录职责与文件清单 → [docs/structure.md](docs/structure.md)

---
## 设计立场

这五条是硬约束，不是风格偏好（详见 [CONTRIBUTING.md](CONTRIBUTING.md)）：

**① 能从代码推导的信息不手写文档**

写了必然漂移。反过来，**AI 必然自己编的必须写**：校验规则、错误文案、状态出口、失败语义。

**② 可验证性优先于流程严谨度**

流程不提高一次正确率，它只是把失败前移到便宜的阶段。每条验收标准都要能**变红**。

**③ 文档越短遵守率越高**

指令诅咒：spec ≤50 行、plan ≤80 行、snippet ≤10 行；skill 正文行数上限见 `workflow.md` 的「预算与警戒线」节（随版本变化，不在此硬编码）。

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

### v0.7.0（2026-12-07）

**确认形式按工具可用性降级。** 工作流原本只规定「要确认」，没规定「用什么形式」。
「逐条问答」四个字，用一段结论代替也算 —— 但那不是确认，是把决定权拿走了。

三层降级：

| 环境 | 做法 |
|---|---|
| ① 有结构化问答工具（如 DSH `ask_user_question`） | 给 2-4 个选项，按钮式 |
| ② 没有 | 回复末尾列编号「待确认清单」，等用户逐条回 |
| ③ **禁止** | 用一段结论代替提问（"我理解你是要 X，那么继续了"） |

**判据统一**：用户能不能逐条驳回。形式可变，效果不可降。

**为什么不写死「必须弹窗」**：这是通用开源项目，Claude Code / Cursor 未必有该工具，
写死会让工作流在那些环境里无法执行。

同步：`workflow.md` 加 4 行（从「实现环节」压缩 8 行腾空间，最终 139 行 ≤150）；
`skills/spec-workflow/SKILL.md` 第 1.5 步同步加一条（47 行 ≤60）。

### v0.6.1（2026-12-07）

**README 停止说假话。** 开头原写「纯 Markdown，零依赖，零 CLI」，实际有 1201 行 JS 和 8 个 CLI 模式。

- README 改为如实描述：**核心是三份 Markdown**（复制即用）+ **可选**的单文件检查器（需 Node）
- 新增「你只需要什么」三层选择表：只要流程 / 加规范 / 加自动检查
- 全仓「零依赖单文件」→「零 npm 依赖」（技术上更准），6 处
- `--help` 按可用性分三档：核心模式 / 进阶模式（需 agent 会话文件）/ 诊断模式
- 退出码 `3`（有跳过项）补进帮助

> 原计划把会话审计拆成独立文件的方案已否决：用户看的是 `--help` 不是源码行数，
> 拆分反而引入 7 个共享函数的 require 耦合。

### v0.6.0（2026-12-07）

**新增「发版」环节。** 工作流原本只管到「提交前门禁」，提交之后是空白——什么时候发版、
版本号怎么改、变更记录写不写，全无定义。

这导致本项目 5 个版本里犯过：变更记录断档 3 次、版本号多处不一致 2 次、文档命令跑不通 1 次。
全部发生在工作流没覆盖的环节。

- **`workflow.md` 新增「发版」节**：发版时机、SemVer 表（含 0.x 特例）、发版前三项检查
- **新建 `docs/release.md`**：SemVer 详解、版本号四个位置、变更记录写法、tag 与 Release 做法、三次踩坑记录
- **`check.cjs` 新增 `--consistency` 模式**：查版本号四处一致、变更记录未落后、记录顺序、文档参数有效性
- **压缩「项目初始化」44 → 16 行**：细节移入 `docs/standards.md`，为本节腾出空间（`workflow.md` 保持 143 行 ≤150）

> 0.x 阶段 MINOR 位承担 MAJOR 职责：0.5 → 0.6 可以是破坏性变更。0.x 的语义就是「不稳定」。

**经 `surgeon-reviewer` 二轮评审，修复 2 个 Blocker + 6 条其他问题**：删除「无跳版」与「命令可跑=机器」两处做不到的承诺（改为如实说明）；review 补漏掉的验收标准 5 条；跳过项退出码从 0 改 3。

### v0.5.1（2026-12-07）

- **规则集分层**：`blind-sleep` / `root-path-write` / `destructive-without-dryrun` 从通用规则集移出，
  放入 `standards/lib/rules.agent-guard.json.example`（可选）。理由见下。
- **盲等检测扩充**：新增 `ping -n N`、`timeout /t N`、裸 `timeout N`；
  `timeout N <命令>` 与 `ping -c N` 明确放行（不是等待）。
- **README 变更记录补齐 v0.5.0**（此前断档）

> **为什么把三条护栏移出通用规则集**
>
> 真正的依据是**机制**，不是受众：这三条消费的是「解析后的 agent 会话日志」（`calls`），
> 永远无法在 `--diff` 模式下运行——而 `--diff` 正是 pre-commit hook 与 CI 实际调用的模式。
> 它们留在通用集里，在最关键的路径上是死规则。
>
> 次要理由：它们防的是「执行者的操作危险」（盲等、写盘根、误删），
> 与「代码写得对不对」是两回事，混在编码规范里会让外部用户困惑。
>
> ⚠️ 注意：不要因此认为「真人不会误删」——`rm -rf` 不带 dry-run 正是人类毁掉共享资源的最常见方式。
> 移出的理由是运行机制不匹配，不是风险不存在。
>
> 需要时一行命令即可启用：
> ```bash
> STANDARDS_LOCAL=./standards/lib/rules.agent-guard.json.example node standards/lib/check.cjs --all
> ```

### v0.5.0（2026-12-07）

- **新增 `requireFile` 规则类型**：检查「改动了 A 目录的文件时，同目录必须有 B 文件」
- **新 CLI 模式 `--require-files`**：`--staged` / `--range` / 显式路径
- **`spec-review-required` 规则**：改 `docs/specs/` 时同目录必须有 `review.md`
- 让「review.md 缺失视为未完成」从文字承诺变成机器判定（此前四个版本靠自觉，从未生效）

### v0.4.3（2026-12-07）

- **补齐 `docs/specs/000-mvp/review.md`**：项目自身缺失的 L 档必要件（迟到四个版本）
- **版本号四处统一**：VERSION / README 徽章 / workflow.md 头 / snippet 首行
- **修复 README 版本历史断档**：v0.4.1 / v0.4.2 未记录
- **`review.md` 改为逐条实测**：所有数字从文件系统测量，不沿用文档里的旧值

### v0.4.2（2026-12-07）

- 清理 `drift-check` 对 `gate_check`（从未存在）的引用
- 移除项目特定遗留：`latest-*.json` 规则、证据 24h 时效
- 新增「与提交门禁的关系」节，明确机械判定与语义对账的分工

### v0.4.1（2026-12-07）

- 修复 preset 命名矛盾（generic 与 typescript 对 camelCase 判断相反）
- 修复文档漂移（变更记录停在 v0.3、硬编码行数、规则数表述）
- 修复检查器可绕过（`backup`/`cache` 被放行、`rm -rf` 不检出、`$env:TEMP` 误拦）
- 规则表拆为运行时护栏 / 代码风格两类

### v0.4（2026-12-07）

- **规范改为可拔插 preset**：`standards/conventions/` → `standards/presets/`，六个包全部基于成熟标准
  - `generic`（RFC 2119 必选）· `python`（PEP 8）· `typescript`（Airbnb）· `java`（阿里 P3C）· `postgres`（Supabase）· `web-ui`（Web Interface Guidelines）
- **规范来源三选一**：用我们的 preset / 用你自己的 / 暂不设（C 是合法选项，需显式记录代价）
- **项目初始化扩为三步**：技术选型 → 选规范来源 → 建 `AGENTS.md`
- **实现环节改 S/M/L/XL 通用**：新增三态规范要求表；提交门禁从 M/L/XL 扩大到所有档位

#### 修复（评测发现）

- **preset 命名矛盾**：`generic` 曾把 `getUserById` 判为错误（混用 camelCase），与 `typescript` 的 MUST 冲突。改为只约束跨语言原则，大小写风格交给语言 preset
- **检查器可绕过**：`destructive-without-dryrun` 的 `safeWords` 曾含 `backup`/`.bak`/`cache`，`rm -rf ./backup` 会被放行。改为路径段匹配 + 移除危险词 + `rm -rf` 不再要求 `-Recurse`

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

**本项目原创部分**：skills / templates / workflow.md / standards 的体系设计与检查器代码，以 MIT 发布，版权归 WEI SONGSHAN。

**第三方内容**：`standards/presets/` 是上游标准的可执行摘录，上游权利归原作者，详见「许可」节的对照表。

---
## 许可

**本项目原创部分**（skills / templates / workflow.md / standards 的体系设计与检查器代码）以 [MIT](LICENSE) 发布，版权归 WEI SONGSHAN。

**standards/presets/ 各文件是上游标准的可执行摘录**，非原创：

| preset | 上游标准 | 上游许可 |
|---|---|---|
| `generic` | RFC 2119、Stack Overflow 博客 | RFC 公开标准 / 博客内容归原作者 |
| `python` | PEP 8、Google Python Style Guide | PSF / Google（CC BY 3.0） |
| `typescript` | Airbnb JavaScript Style Guide | MIT |
| `java` | 阿里巴巴 Java 开发手册 | 阿里（协议见 p3c 仓库） |
| `postgres` | Supabase Postgres Best Practices | MIT |
| `web-ui` | Web Interface Guidelines、Vercel Agent Skills | MIT |

摘录不等于转载：各 preset 只提取可执行要点并重写表述，但**上游标准的原始权利仍归其作者**。若上游许可与本项目 MIT 冲突，以上游为准。

---

<div align="center">
<sub>用本项目自己的流程开发本项目 —— 见 <a href="docs/specs/000-mvp/">docs/specs/000-mvp/</a></sub>
</div>
