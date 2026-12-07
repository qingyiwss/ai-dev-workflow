# generic preset · 语言无关的通用约定

> 上游依据：RFC 2119（强制等级词汇）+ Stack Overflow《Building shared coding guidelines for AI》（2026-03）
> 适用：任何语言、任何项目。**这是所有 preset 的基石。**

---

## 一、强制等级（RFC 2119）

规范文档中出现的这些词，含义是确定的：

| 词 | 含义 | 违反后果 |
|---|---|---|
| **MUST / 必须** | 绝对要求 | 阻断合入，必须改 |
| **MUST NOT / 禁止** | 绝对不许 | 阻断合入，必须改 |
| **SHOULD / 建议** | 强烈推荐 | 可豁免，但评审必须记录理由 |
| **SHOULD NOT / 不建议** | 强烈不推荐 | 同上 |
| **MAY / 可以** | 完全可选 | 无 |

**禁止使用模糊词**：「请」「尽量」「注意」「最好」——这些在 AI 眼里等于没写。

---

## 二、代码提交

### MUST
- 一个原子任务一次提交（一个提交只做一件事，能独立回滚）
- 提交信息说明**为什么改**，不只是改了什么

### SHOULD
- 提交信息用 `type(scope): 描述` 格式（Conventional Commits）
  - `type`：feat / fix / docs / style / refactor / perf / test / build / ci / chore
- 一次提交不超过 400 行改动（超过说明拆得不够细）

---

## 三、命名

### MUST
- 同一个概念在不同文件用**同一个词**（不要 user / account / member 混用）
- 缩写 MUST 是团队公认的（`id`、`url`、`http` 可以；`mgr`、`btn` 不行）

### SHOULD
- 名字长度与作用域成正比（局部变量可以短，公开 API 必须完整）
- 布尔值用 `is` / `has` / `can` / `should` 前缀

### 示例

本节只约束**跨语言原则**，不规定大小写风格（那是语言 preset 的事）。

```
✅ calculate_order_total(items)     名字能读出「算什么」
❌ calc(x, y, z)                    名字需要猜，参数无含义

✅ fetch_user(user_id)              缩写 user_id 是公认的
❌ fetch_usr(uid)                   usr / uid 非公认缩写
```

> **大小写风格由语言 preset 决定**：`python` 用 `snake_case`，`typescript` 用 `camelCase`，
> `java` 用 `lowerCamelCase`。本 preset 不与之冲突。

---

## 四、错误处理

### MUST
- 抛错时说明**哪个输入、为什么不合法**
- 区分「可恢复」与「不可恢复」错误，不要都抛同一个异常类型
- 错误信息包含足够定位问题的上下文（ID、参数值、期望值）

### MUST NOT
- 捕获异常后静默忽略（空的 catch / except 块）
- 捕获宽泛的异常类型后不区分处理（捕获所有异常后直接返回空值）

### 示例（伪代码，语言无关）

```
✅ 抛出 "order_id 必须是正整数，收到 -1"
❌ 抛出 "invalid input"

✅ 捕获 DataAccessError → 记录并转换为 OrderSaveError
❌ 捕获所有异常 → 静默忽略
❌ 捕获所有异常 → 直接返回 null
```

> 具体语法见语言 preset：`python` 用 `raise ValueError(...)` / `except`，
> `typescript` 用 `throw new Error(...)` / `catch`，`java` 用 `throw new IllegalArgumentException(...)`。

---

## 五、测试

### MUST
- 有分支逻辑的代码 MUST 有测试
- 修 bug MUST 先写能复现的测试
- 测试 MUST 断言**行为**，不断言实现细节（改内部结构不该让测试红）

### SHOULD
- 测试名描述「在什么条件下做什么」（`test_rejects_negative_amount` 而非 `test_1`）
- 一个测试只验证一件事

### MAY NOT TEST（明确不要求）
- 纯配置、类型定义、常量
- 纯 UI 布局（用端到端测试代替）
- 框架生成的代码

---

## 六、注释与文档

### MUST
- 公开 API MUST 有文档注释（函数做什么、参数含义、抛什么错）
- 复杂逻辑 MUST 解释**为什么这样做**，不是重复代码在做什么

### MUST NOT
- 注释掉的代码（用版本控制保留，不要留在源码里）
- 过时的注释（改了代码没改注释，比没注释更糟）

### 示例

```
✅ # SAML 的 NotBefore 允许 5 分钟时钟偏差，IdP 与 SP 之间常见
❌ # 检查时间戳
```

---

## 七、依赖管理

### MUST
- 锁定版本（lockfile 必须提交）
- 新增依赖 MUST 说明理由（为什么不用现有方案）

### SHOULD
- 生产依赖与开发依赖分开
- 定期检查安全公告

---

## 八、可机器检查的条目

> 以下规则同时进入 `standards/lib/check.cjs`，提交前自动检查。

| 规则 | 检查方式 |
|---|---|
| 禁遗留调试语句（`debugger` / `pdb.set_trace`） | 正则 |
| 提交信息格式 | 正则（可选开启） |
| 危险删除无 DryRun | 命令模式 |

**能机器判定的交给工具，不占人工评审额度。**

---

## 九、这份 preset 的边界

**它管什么**：跨语言通用的工程习惯——提交、命名、错误、测试、注释、依赖。

**它不管什么**：

| 不管 | 由谁管 |
|---|---|
| 具体语言的语法风格 | 语言 preset（python / typescript / java） |
| 数据库 schema 设计 | postgres preset |
| UI 可访问性 | web-ui preset |
| 项目特有的分层约束 | 项目自己的 `AGENTS.md` / `CODING_STANDARDS.md` |

---

## 上游来源

- RFC 2119: <https://www.rfc-editor.org/rfc/rfc2119.html>
- Stack Overflow Blog, "Building shared coding guidelines for AI (and people too)", 2026-03-26
- Conventional Commits: <https://www.conventionalcommits.org/>
