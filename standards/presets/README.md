# 规范 preset 体系

> **preset 是可拔插的规范包。** 选型决定用哪个，也可以完全不用、改用你自己的规范。

---

## 为什么需要 preset

规范分两类，来源完全不同：

| 类型 | 占比 | 来源 | 谁来写 |
|---|---|---|---|
| **通用规范** | ~70% | 成熟标准（PEP 8 / Airbnb / 阿里 P3C） | **直接用，不发明** |
| **技术栈默认** | ~20% | 语言社区共识 | preset 提供 |
| **项目特有** | ~10% | 只有这个项目知道 | 项目自己填 |

**preset 解决前两类。** 第三类永远需要项目自己写。

---

## 三种使用方式（项目自己选）

| 方式 | 适用 | 我们做什么 |
|---|---|---|
| **A. 用我们的 preset** | 新项目、无既有规范 | 按选型推荐 preset，生成 `CODING_STANDARDS.md` |
| **B. 用你自己的规范** | 公司已有规范 / 团队 wiki / 既有文件 | **只确认位置，不改写一个字** |
| **C. 暂不设规范** | 试验项目、一次性脚本 | 只有行为准则（AGENTS.md），明确告知代价 |

**C 必须存在**——否则本项目就成了「强制规范」工具，不再通用。

---

## 可用 preset

| preset | 上游标准 | 适用 | 强制词 |
|---|---|---|---|
| `generic` | RFC 2119 | 任何语言 | MUST / SHOULD / MAY |
| `python` | PEP 8 + Google Python Style Guide | Python 3.10+ | 同上 |
| `typescript` | Airbnb JavaScript/TypeScript Style Guide | TS / JS | 同上 |
| `java` | 阿里巴巴 Java 开发手册（黄山版） | Java 8+ | 同上 |
| `postgres` | Supabase Postgres Best Practices | PostgreSQL | 同上 |
| `web-ui` | Web Interface Guidelines + Vercel React | 前端界面 | 同上 |

### 组合使用

一个项目可能同时需要多个：

```
Python 后端 + PostgreSQL   → python + postgres
TypeScript 前端 + Web UI   → typescript + web-ui
Java 后端 + MySQL          → java（阿里手册含 MySQL 章节）
```

---

## preset 的写法约定

### 强制等级用 RFC 2119

| 词 | 含义 | 违反后果 |
|---|---|---|
| **MUST / 必须** | 绝对要求 | 阻断合入 |
| **MUST NOT / 禁止** | 绝对不许 | 阻断合入 |
| **SHOULD / 建议** | 强烈推荐，可豁免但需说明 | 评审记录 |
| **MAY / 可以** | 可选 | 无 |

**不要用「请」「尽量」「注意」**——这些在 AI 眼里等于没写。

### 每条规则要有正反例

```markdown
### 命名 MUST 使用 snake_case

✅ 正确
def get_user_by_id(user_id: str) -> User: ...

❌ 错误
def getUserById(userId: str) -> User: ...
```

**理由**（Stack Overflow 2026 官方建议）：AI 通过示例学习模式比通过规则描述更可靠。

### 标注哪些可机器检查

```markdown
| 规则 | 检查方式 |
|---|---|
| 行宽 ≤88 | ruff E501 |
| 禁 print | 自定义正则 |
| 禁裸 except | 自定义正则 |
```

**能机器判定的交给工具，不占人工评审额度。**

---

## 摘录而非全文复制

preset 是**上游标准的可执行摘录**，不是全文搬运：

```
✅ 摘录 30-50 条可执行的 + 关键约定
✅ 在文件头标注上游来源与版本
❌ 整份 PDF / 几百页文档塞进仓库
```

**理由**：原文太长，AI 读不完；且整份复制有版权问题。

---

## 自定义 preset

项目可以在自己的 `CODING_STANDARDS.md` 里：

1. **追加**：在 preset 基础上加项目特例
2. **覆盖**：明确写「本项不采用 preset 的 X 规则，理由：…」
3. **完全替换**：不用任何 preset，全部写自己的

**三种都合法，没有强制。**

---

## preset 与 CODING_STANDARDS.md 的关系

```
preset（我们提供）          项目规范（项目自己写）
     ↓ 被引用                     ↓
  CODING_STANDARDS.md  =  引用哪些 preset + 项目特例
```

**示例**：

```markdown
# 编码规范：订单服务

## 引用的 preset
- `python`（PEP 8 + Google Python Style）
- `postgres`（Supabase Best Practices）

## 项目特例
- 金额字段 MUST 用 Decimal，禁止 float
- 所有涉及订单状态的写操作 MUST 走状态机，禁止直接 UPDATE status

## 豁免
- 不使用 `python` preset 的「行宽 ≤88」，本项目用 ≤100，理由：团队习惯
```
