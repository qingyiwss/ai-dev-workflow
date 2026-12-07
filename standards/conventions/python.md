# Python 默认约定

> 起点参考，不是强制标准。
> 本文件从真实项目代码提炼（6 个模块，一致性较高），可作为新项目起点。

## 模块结构

### 必须
- 每个模块首行 `from __future__ import annotations`
- 模块 docstring 说明职责与设计要点
- 公开 API 列进 `__all__`（如有）

## 类型

### 必须
- 所有函数声明参数与返回类型
- 可选值用 `str | None`（Python 3.10+），不用 `Optional[str]`

### 禁止
- `Any`（除边界处，需注释）
- `# type: ignore` 无说明

## 值对象

### 必须
- 用 `@dataclass(frozen=True, slots=True)`
- **不可变**：字段构造后不得修改，需要变更时返回新实例
- 校验放在 `__post_init__`，**构造即校验**，不延迟到使用时

```python
@dataclass(frozen=True, slots=True)
class TraceId:
    mode: TraceMode
    furnace_no: str

    def __post_init__(self) -> None:
        _require_non_empty("furnace_no", self.furnace_no)
```

## 错误处理

### 必须
- 领域异常命名 `<概念>Error`，继承 `ValueError`（值不合法）或 `TypeError`（类型不对）
- 异常消息说明**哪个字段、为什么不合法**

### 禁止
- 裸 `except:`
- `except Exception: pass`
- 把第三方异常类型（`requests.HTTPError`）泄漏到上层

```python
class TraceIdError(ValueError):
    """TraceId 构造或解析失败。"""
```

## 接口（端口-适配器模式）

### 必须
- 用 `class Xxx(Protocol)` + `@runtime_checkable`
- 抽象方法体用 `...`，不写 `pass` 或 `raise NotImplementedError`
- 每个方法 docstring 说明契约

```python
@runtime_checkable
class DataSource(Protocol):
    @property
    def source(self) -> EvidenceSource:
        """本源对应的证据类型。"""
        ...
```

## 分层

| 层 | 职责 | 禁止依赖 |
|---|---|---|
| `domain/` | 纯业务概念 | 任何外层、任何 IO 库 |
| `ports/` | 抽象接口 | adapters / repository |
| `adapters/` | 实现 ports | 被 domain / ports import |
| `repository/` | 组装、编排 | — |

**依赖方向单向**：`domain ← ports ← adapters`，`repository` 依赖以上三者。

## 测试

| 项 | 规则 |
|---|---|
| 位置 | `tests/unit/`、`tests/acceptance/` |
| 命名 | `test_<模块>.py` |
| 函数 | `test_<行为>_<条件>` |
| 断言 | 断言行为，不断言实现细节 |

### 什么必须测
- 有分支逻辑、边界条件、错误路径
- 修 bug（先写复现测试）
- 外部接口（mock 边界）

## 日志

### 禁止
- `print()`（用 `logging`）
- 记录敏感信息（密码、token、客户名）

## 机器可判的条目

```jsonc
{ "id": "py-future-import", "pattern": "^(?!from __future__)" }
{ "id": "no-bare-except",   "pattern": "except\\s*:" }
{ "id": "no-print",         "pattern": "print\\(" }
```

## 交给 linter 的

- 格式、import 顺序 → ruff / black
- 类型错误 → mypy / pyright
- 未使用变量 → ruff
