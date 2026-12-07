# SQL / 数据库默认约定

> 起点参考。适用于 PostgreSQL / MySQL；差异处标注。
> 原则：先看项目现有 schema 怎么建的，再决定要不要改。

## 命名

| 对象 | 规则 | 例 |
|---|---|---|
| 表名 | 小写 + 下划线，复数 | `order_items` |
| 列名 | 小写 + 下划线 | `created_at` |
| 主键 | `id` | `id` |
| 外键 | `<被引表单数>_id` | `user_id` |
| 索引 | `idx_<表>_<列>` | `idx_orders_user_id` |
| 唯一约束 | `uq_<表>_<列>` | `uq_users_email` |
| 布尔 | `is_` / `has_` 前缀 | `is_active` |
| 时间 | `_at` 后缀 | `deleted_at` |

## 数据类型

### 必须
- 主键用 `BIGINT` / `BIGSERIAL`（不用 `INT`，避免溢出）
- 金额用 `DECIMAL(p,s)`，**不用 `FLOAT`/`DOUBLE`**（精度丢失）
- 时间用带时区的类型（`TIMESTAMPTZ` / `DATETIME` + 统一 UTC 存储）
- 枚举用 `CHECK` 约束或独立枚举表，不用魔法字符串

### 禁止
- 用 `VARCHAR(255)` 作为默认字符串长度（按实际需要定）
- 用 `TEXT` 存结构化数据（用 `JSONB` / `JSON`）

## 索引

### 必须
- 每个外键列建索引
- 高频查询的 `WHERE` / `ORDER BY` 列建索引
- 复合索引遵循**最左前缀**原则

### 禁止
- 为低基数列（如 `is_deleted`）单独建索引
- 无谓的重复索引

## 约束

### 必须
- 每张表有主键
- 关键业务字段加 `NOT NULL` + 默认值
- 外键加 `ON DELETE` 行为声明（`CASCADE` / `RESTRICT` / `SET NULL`）

### 禁止
- 依赖应用层保证唯一性（用 `UNIQUE` 约束）

## 迁移

### 必须
- 迁移文件单向、可重复执行（幂等）
- 破坏性变更（删列、改类型）拆成两步：先加新列 → 回填 → 删旧列
- 大表加索引用并发建索引（PG：`CREATE INDEX CONCURRENTLY`）

### 禁止
- 在迁移里做数据修复逻辑（单独脚本）
- 修改已发布的迁移文件

## 查询

### 禁止
- `SELECT *`（明确列出需要的列）
- N+1 查询（用 JOIN 或批量查询）
- 无 `LIMIT` 的全表扫描

### 必须
- 参数化查询，禁止字符串拼接 SQL
- 复杂查询附 `EXPLAIN` 分析

## 权限（PostgreSQL RLS）

### 必须
- 多租户表启用行级安全（`ENABLE ROW LEVEL SECURITY`）
- 策略命名 `policy_<表>_<动作>`
- RLS 策略必须有对应测试

## 机器可判的条目

```jsonc
{ "id": "no-select-star",   "pattern": "SELECT\\s+\\*" }
{ "id": "no-float-money",   "pattern": "(amount|price|total)[^,]*FLOAT" }
{ "id": "sql-string-concat", "pattern": "\\+\\s*['\\\"]\\s*(SELECT|INSERT|UPDATE)", "scope": "diff" }
```

## 交给工具的

- 语法与格式 → sqlfluff / pgFormatter
- 执行计划 → EXPLAIN ANALYZE
- schema 差异 → migration 工具（Flyway / Alembic / Prisma）
