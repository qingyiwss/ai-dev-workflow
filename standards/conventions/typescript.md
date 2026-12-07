# TypeScript / JavaScript 默认约定

> 起点参考，不是强制标准。项目应复制到自己的 `CODING_STANDARDS.md` 并按现状调整。
> 原则：先看项目现有代码怎么写的，再决定要不要改。

## 类型

### 必须
- 所有导出函数声明返回类型
- 可选值用 `?:` 或 `| undefined`，不用 `| null`（除非与外部 API 对接）
- 对象字面量超过 3 个字段时定义 interface

### 禁止
- 显式 `any`（边界处需注释说明）
- 类型断言 `as` 绕过检查（用类型守卫代替）
- `@ts-ignore`（用 `@ts-expect-error` 并说明原因）

## 命名

| 对象 | 规则 | 例 |
|---|---|---|
| 文件 | kebab-case | `user-service.ts` |
| 类 / 类型 / 接口 | PascalCase | `UserProfile` |
| 函数 / 变量 | camelCase | `getUserById` |
| 常量 | UPPER_SNAKE | `MAX_RETRY` |
| 布尔 | `is` / `has` / `can` 前缀 | `isActive` |

## 错误处理

### 必须
- 异步函数用 `try/catch` 或 `.catch()`，不裸 `await`
- 抛错带上下文：`throw new Error(\`加载用户 ${id} 失败: ${e.message}\`)`

### 禁止
- `catch (e) {}` 空捕获
- 把 `unknown` 直接当 `Error` 用（先 `instanceof` 判断）

## 测试

| 项 | 规则 |
|---|---|
| 位置 | 与被测文件同目录，或 `tests/` |
| 命名 | `<被测模块>.test.ts` |
| 描述 | `should <行为> when <条件>` |
| 断言 | 断言行为，不断言实现细节 |

## 机器可判的条目

```jsonc
// 加入 standards/lib/check.cjs 的 rules
{ "id": "no-explicit-any", "pattern": ":\\s*any\\b" }
{ "id": "no-console-log",  "pattern": "console\\.log\\(" }
{ "id": "no-ts-ignore",    "pattern": "@ts-ignore" }
```

## 交给 linter 的

以下不要写进规范文件，用工具强制：

- 缩进、引号、分号 → prettier
- 未使用变量、import 顺序 → eslint
- 类型错误 → tsc --strict
