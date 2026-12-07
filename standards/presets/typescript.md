# typescript preset · Airbnb JavaScript/TypeScript Style Guide

> 上游依据：Airbnb JavaScript Style Guide（<https://github.com/airbnb/javascript>，148k★，社区事实标准）+ TypeScript ESLint 推荐规则
> 适用：TypeScript 5+ / JavaScript ES2022+
> 强制等级遵循 RFC 2119，见 [`generic`](generic.md)

---

## 一、命名

### MUST
| 对象 | 规则 | 示例 |
|---|---|---|
| 文件 | `kebab-case` | `user-service.ts` |
| 类 / 组件 / 类型 / 接口 | `PascalCase` | `UserProfile`、`OrderService` |
| 函数 / 变量 | `camelCase` | `getUserById` |
| 常量（模块级、真不变） | `UPPER_SNAKE` | `MAX_RETRY_COUNT` |
| React 组件文件 | `PascalCase` | `UserCard.tsx` |
| Hook | `use` 前缀 | `useAuth` |

### MUST NOT
- 用 `any` 作类型（见下文类型约束）
- 用 `I` 前缀命名接口（`IUser` ❌，直接 `User` ✅）

---

## 二、类型

### MUST
- 所有导出的函数 MUST 声明返回类型
- 对象字面量超过 3 个字段 MUST 定义 interface / type
- 可选值用 `?:` 或 `| undefined`，与外部 API 对接时可用 `| null`

### MUST NOT
- 显式 `any`（边界处必须用则 MUST 注释说明）
- 用 `as` 绕过类型检查（用类型守卫代替）
- `@ts-ignore`（用 `@ts-expect-error` 并说明原因 —— 至少会在类型错误消失时报警）

### 示例

```typescript
// ✅
export interface User {
  id: string;
  name: string;
  email?: string;
}

export function findUser(id: string): User | undefined {
  return users.get(id);
}

function isUser(value: unknown): value is User {
  return typeof (value as User)?.id === 'string';
}

// ❌
export function findUser(id: any): any { ... }
```

---

## 三、模块与导入

### MUST
- 用 ES modules（`import` / `export`），不用 `require`
- 导入顺序：Node 内置 → 第三方 → 本项目绝对路径 → 相对路径，组间空一行

### SHOULD
- 避免 `export default`（不利于重命名与自动导入）；用具名导出
- 避免桶文件（`index.ts` 只做转出），会拖慢构建并影响 tree-shaking

### 示例

```typescript
// ✅
import { readFile } from 'node:fs/promises';

import express from 'express';

import { UserService } from '@/services/user';

import { formatName } from './format';

export { UserService };
export type { User };

// ❌
const express = require('express');
export default class UserService {}
```

---

## 四、异步

### MUST
- `async` 函数里的 `await` MUST 有错误处理（try/catch 或调用方负责）
- 并发的独立操作 MUST 用 `Promise.all`（串行 await 会拖慢）

### MUST NOT
- 不 `await` 的 Promise（会静默失败）
- 在循环里串行 `await` 独立操作

### 示例

```typescript
// ✅
const [user, orders] = await Promise.all([
  fetchUser(id),
  fetchOrders(id),
]);

// ❌ 无谓串行
const user = await fetchUser(id);
const orders = await fetchOrders(id);
```

---

## 五、错误处理

### MUST
- 捕获的 `unknown` MUST 先收窄（`instanceof Error`），不能直接当 `Error` 用
- 对外抛错 MUST 带上下文

### MUST NOT
- `catch (e) {}` 空捕获
- 用 `throw "字符串"`（必须 `throw new Error(...)`）

### 示例

```typescript
// ✅
try {
  await save(order);
} catch (error) {
  if (error instanceof Error) {
    throw new Error(`保存订单 ${order.id} 失败: ${error.message}`);
  }
  throw error;
}

// ❌
catch (e) {}
```

---

## 六、函数与类

### SHOULD
- 纯函数优先；有副作用的地方在函数名或注释里标出
- 参数超过 3 个用对象参数（`fn({ a, b, c })` 而非 `fn(a, b, c)`）

### MUST NOT
- 在函数内定义组件（React 会每次渲染重建，状态丢失）
- 用 `arguments` 对象（用 rest 参数 `...args`）

---

## 七、测试

### MUST
| 项 | 规则 |
|---|---|
| 位置 | 与被测文件同目录，或 `tests/` |
| 文件命名 | `<被测模块>.test.ts` |
| 描述 | `should <行为> when <条件>` |
| 断言 | 断言行为，不断言实现细节 |

### SHOULD
- 用 Vitest（快）或 Jest（生态成熟）
- 组件测试用 Testing Library，测用户可见的行为而非内部 state

---

## 八、可机器检查的条目

| 规则 | 工具 |
|---|---|
| 格式（缩进 / 引号 / 分号） | `prettier` |
| 类型错误 | `tsc --strict` |
| 未使用变量、import 顺序 | `eslint` |
| 禁 `any` | 自定义正则或 `@typescript-eslint/no-explicit-any` |
| 禁 `console.log` | 自定义正则或 `no-console` |

**推荐工具链**：`typescript --strict` + `eslint`（`@typescript-eslint`）+ `prettier` + `vitest`

---

## 九、豁免与偏离

项目可在 `CODING_STANDARDS.md` 里声明偏离，需写理由：

```markdown
## 对 typescript preset 的偏离
- 允许 export default（Next.js pages 目录要求）
- 不用 prettier，理由：团队用 Biome，规则等价
```

---

## 上游来源

- Airbnb JavaScript Style Guide: <https://github.com/airbnb/javascript>
- TypeScript ESLint: <https://typescript-eslint.io/rules/>
- TypeScript strict mode: <https://www.typescriptlang.org/tsconfig#strict>
