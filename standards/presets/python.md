# python preset · PEP 8 + Google Python Style Guide

> 上游依据：PEP 8（<https://peps.python.org/pep-0008/>）+ Google Python Style Guide（<https://google.github.io/styleguide/pyguide.html>）
> 适用：Python 3.10+
> 强制等级遵循 RFC 2119，见 [`generic`](generic.md)

---

## 一、命名

### MUST
| 对象 | 规则 | 示例 |
|---|---|---|
| 模块 / 包 | `snake_case`，短，全小写 | `order_service.py` |
| 函数 / 变量 | `snake_case` | `get_user_by_id` |
| 类 / 异常 | `PascalCase` | `OrderRepository` |
| 常量 | `UPPER_SNAKE` | `MAX_RETRY_COUNT` |
| 私有 | 单下划线前缀 | `_internal_helper` |
| 非公开模块级 | 双下划线前缀（避免导出） | `__version__` |

### MUST NOT
- 用 `l`、`O`、`I` 作单字符变量名（易与 `1`、`0` 混淆）
- 用 Python 关键字或内置名作变量（`list`、`dict`、`type`、`id`）

### 示例

```python
# ✅
MAX_RETRY_COUNT = 3

class OrderNotFoundError(ValueError):
    pass

def _normalize_phone(raw: str) -> str:
    ...

# ❌
MaxRetry = 3
def GetData(l): ...
```

---

## 二、类型标注

### MUST
- 所有公开函数的参数与返回值 MUST 有类型标注
- 可选值用 `X | None`（Python 3.10+），不用 `Optional[X]`
- 容器的元素类型 MUST 标出（`list[str]` 而非 `list`）

### SHOULD
- 每个模块首行 `from __future__ import annotations`（延迟求值，避免循环导入）

### MUST NOT
- 用 `Any` 绕过类型检查（边界处必须用则 MUST 注释说明原因）
- 用 `# type: ignore` 而不说明原因

### 示例

```python
# ✅
from __future__ import annotations

def find_orders(user_id: str, limit: int = 20) -> list[Order]:
    ...

def maybe_get(key: str) -> str | None:
    ...

# ❌
def find_orders(user_id, limit=20):
    ...
```

---

## 三、值对象与数据类

### SHOULD
- 不可变值对象用 `@dataclass(frozen=True, slots=True)`
- 只存数据、无行为的用 `NamedTuple` 或 `dataclass`

### MUST
- 值对象构造时 MUST 校验（在 `__post_init__` 里），不允许产出非法状态

### 示例

```python
# ✅
from dataclasses import dataclass

@dataclass(frozen=True, slots=True)
class TraceId:
    furnace_no: str
    box_no: str | None = None

    def __post_init__(self) -> None:
        if not self.furnace_no:
            raise ValueError("furnace_no 不能为空")
```

---

## 四、异常

### MUST
- 领域异常命名 `<概念>Error`，继承 `ValueError`（值不合法）或 `RuntimeError`（运行时失败）
- 异常消息 MUST 说明哪个字段、为什么不合法

### MUST NOT
- 裸 `except:`（会吞 `KeyboardInterrupt` 和 `SystemExit`）
- `except Exception: pass`
- 用异常做控制流（正常路径不用异常）

### 示例

```python
# ✅
class OrderNotFoundError(ValueError):
    """订单不存在。"""

try:
    rate = float(raw_rate)
except ValueError as exc:
    raise ValueError(f"rate 必须是数字，收到 {raw_rate!r}") from exc

# ❌
try:
    ...
except:
    pass
```

---

## 五、导入

### MUST
- 导入分三组，组间空一行：标准库 / 第三方 / 本项目
- 禁止通配导入 `from x import *`

### SHOULD
- 绝对导入优先于相对导入（`from mypkg.models import User` 而非 `from .models import User`）
- 长导入用括号换行

### 示例

```python
# ✅
import json
from dataclasses import dataclass

import httpx

from myapp.domain import Order


# ❌
from order_service import *
import os, sys, json
```

---

## 六、日志

### MUST
- 用 `logging` 模块，禁止 `print()`（除非是 CLI 的正式输出）
- 记录异常时用 `logger.exception()`（自动带 traceback）

### MUST NOT
- 在日志里记录密码、token、身份证、完整银行卡号
- 用 f-string 拼日志消息（用 `logger.info("user %s logged in", user_id)`，便于聚合）

---

## 七、测试

### MUST
| 项 | 规则 |
|---|---|
| 位置 | `tests/` 目录，与被测模块结构对应 |
| 文件命名 | `test_<被测模块>.py` |
| 函数命名 | `test_<行为>_<条件>` |
| 断言 | 断言行为，不断言实现细节 |

### SHOULD
- 用 `pytest`，不用 `unittest`（除非项目已有 unittest）
- fixture 复用测试数据，不要每个测试重复构造

### 示例

```python
# ✅ tests/test_order_service.py
def test_rejects_negative_amount():
    with pytest.raises(ValueError, match="amount"):
        create_order(amount=-1)

# ❌
def test_1():
    assert True
```

---

## 八、可机器检查的条目

| 规则 | 工具 / 方式 |
|---|---|
| 行宽 ≤88 | `ruff` E501 或 `black` |
| 未使用变量 | `ruff` F841 |
| 导入顺序 | `ruff` I001（isort） |
| 禁 `print()` | 自定义正则 |
| 禁裸 `except:` | 自定义正则 |
| 类型检查 | `mypy` 或 `pyright` |

**推荐工具链**：`ruff`（lint + format）+ `mypy`（类型）+ `pytest`（测试）

---

## 九、豁免与偏离

项目可在自己的 `CODING_STANDARDS.md` 里声明：

```markdown
## 对 python preset 的偏离
- 行宽用 100 而非 88，理由：团队既有代码库统一 100，改造成本高于收益
- 不用 mypy，理由：项目刚起步，类型覆盖率低，后续补
```

**偏离需要写理由，但不需要批准。**

---

## 上游来源

- PEP 8: <https://peps.python.org/pep-0008/>
- Google Python Style Guide: <https://google.github.io/styleguide/pyguide.html>
- Ruff: <https://docs.astral.sh/ruff/>
