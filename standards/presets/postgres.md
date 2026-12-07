# postgres preset · Supabase Postgres Best Practices

> 上游依据：Supabase Postgres Best Practices（31 条规则，含 SQL 正反例与 EXPLAIN 分析）
> 适用：PostgreSQL 12+（Supabase 或其他托管均可）
> 强制等级遵循 RFC 2119，见 [`generic`](generic.md)

---

## 一、命名

### MUST
| 对象 | 规则 | 示例 |
|---|---|---|
| 表名 | 小写 + 下划线，复数 | `order_items` |
| 列名 | 小写 + 下划线 | `created_at` |
| 主键 | `id` | `id` |
| 外键 | `<被引表单数>_id` | `user_id` |
| 索引 | `idx_<表>_<列>` | `idx_orders_user_id` |
| 唯一约束 | `uq_<表>_<列>` | `uq_users_email` |
| 约束 | `ck_<表>_<含义>` | `ck_orders_positive_amount` |
| 布尔列 | `is_` / `has_` 前缀 | `is_active` |
| 时间列 | `_at` 后缀 | `deleted_at` |

### MUST NOT
- 用保留字作标识符（`user`、`order`、`group` 需加引号，改用 `users`、`orders`）
- 大小写混用（PostgreSQL 会折叠成小写，加引号才保留，容易出错）

---

## 二、数据类型

### MUST
- 主键用 `BIGINT` / `BIGSERIAL`（不用 `INT`，避免溢出）
- **金额用 `NUMERIC(p,s)`，禁止 `FLOAT` / `DOUBLE PRECISION`**（精度丢失）
- 时间用 `TIMESTAMPTZ`（带时区），不用 `TIMESTAMP`；统一存 UTC
- 枚举用 `CHECK` 约束或独立枚举表，不用魔法字符串

### SHOULD
- 字符串长度按实际需要定，不用默认 `VARCHAR(255)`
- 结构化数据用 `JSONB`（可索引），不用 `JSON`（每次读取要重新解析）

### 示例

```sql
-- ✅
CREATE TABLE orders (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  status      TEXT NOT NULL CHECK (status IN ('pending','paid','shipped','cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ❌
CREATE TABLE orders (
  id     INT PRIMARY KEY,
  amount FLOAT,           -- 精度丢失
  created_at TIMESTAMP    -- 无时区
);
```

---

## 三、索引

### MUST
- 每个外键列 MUST 有索引（否则级联删除与 JOIN 会全表扫描）
- 高频 `WHERE` / `ORDER BY` 列 MUST 有索引

### SHOULD
- 复合索引遵循**最左前缀**原则（`(user_id, created_at)` 能覆盖只查 `user_id` 的场景）
- 大表建索引用 `CREATE INDEX CONCURRENTLY`（不锁表）

### MUST NOT
- 为低基数列（如 `is_deleted` 只有两个值）单独建索引
- 建重复或高度重叠的索引

### 示例

```sql
-- ✅ 外键索引 + 复合索引
CREATE INDEX CONCURRENTLY idx_orders_user_id ON orders(user_id);
CREATE INDEX CONCURRENTLY idx_orders_user_created ON orders(user_id, created_at DESC);

-- ❌ 低基数
CREATE INDEX idx_orders_deleted ON orders(is_deleted);
```

---

## 四、约束

### MUST
- 每张表 MUST 有主键
- 关键业务字段 MUST `NOT NULL`（能加默认值就加）
- 外键 MUST 声明 `ON DELETE` 行为（`CASCADE` / `RESTRICT` / `SET NULL`）
- 唯一性 MUST 用 `UNIQUE` 约束，不靠应用层保证

### 示例

```sql
-- ✅
email TEXT NOT NULL UNIQUE,
user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE
```

---

## 五、迁移

### MUST
- 迁移文件单向、幂等（可重复执行）
- 破坏性变更拆成多步：加新列 → 回填 → 切读 → 删旧列
- 已发布的迁移文件 MUST NOT 修改（只能新增）

### MUST NOT
- 在迁移里写复杂的数据修复逻辑（单独脚本）
- 一次迁移做多个不相关的变更

---

## 六、查询

### MUST
- 禁止 `SELECT *`（明确列出所需列）
- 禁止字符串拼接 SQL（用参数化查询，防注入）

### SHOULD
- 分页查询加 `LIMIT`
- 复杂查询附 `EXPLAIN ANALYZE` 分析

### MUST NOT
- N+1 查询（用 `JOIN` 或批量 `WHERE IN`）

### 示例

```sql
-- ✅ 参数化 + 明确列 + 限制
SELECT id, name, email FROM users WHERE id = $1 LIMIT 1;

-- ❌ 拼接注入风险 + SELECT *
query = "SELECT * FROM users WHERE name = '" + name + "'";
```

---

## 七、安全（RLS）

### MUST（多租户表）
- 启用行级安全：`ALTER TABLE x ENABLE ROW LEVEL SECURITY;`
- 每条策略命名 `policy_<表>_<动作>`
- RLS 策略 MUST 有对应的验证测试

### 示例

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY policy_orders_select_own ON orders
  FOR SELECT USING (tenant_id = current_setting('app.tenant_id')::BIGINT);
```

---

## 八、可机器检查的条目

| 规则 | 工具 |
|---|---|
| 语法与格式 | `sqlfluff` |
| 禁 `SELECT *` | 自定义正则 |
| 金额字段用 FLOAT | 自定义正则 |
| 缺外键索引 | `EXPLAIN` 扫描 + 人工 |

**推荐工具链**：`sqlfluff`（lint）+ 迁移工具（Flyway / Alembic / Prisma）

---

## 九、豁免与偏离

```markdown
## 对 postgres preset 的偏离
- 主键用 UUID 而非 BIGSERIAL，理由：多实例写入需要全局唯一
- 不禁用 SELECT *，理由：本项目表都很窄（<10 列），可读性优先
```

---

## 上游来源

- Supabase Postgres Best Practices: <https://github.com/supabase/agent-skills>
- PostgreSQL 官方文档: <https://www.postgresql.org/docs/>
- Use The Index Luke: <https://use-the-index-luke.com/>
