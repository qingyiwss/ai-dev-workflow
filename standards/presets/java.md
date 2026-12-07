# java preset · 阿里巴巴 Java 开发手册（黄山版）

> 上游依据：阿里巴巴 Java 开发手册（黄山版，2022-02-03 发布，30,857★，配套 10 个 PMD 规则 XML）
> 适用：Java 8+
> 强制等级遵循 RFC 2119，见 [`generic`](generic.md)
> 手册六维度：编程规约 / 异常日志 / 单元测试 / 安全规约 / 工程结构 / MySQL 数据库

---

## 一、命名（[强制] 摘自手册第一章）

### MUST
| 对象 | 规则 | 示例 |
|---|---|---|
| 包名 | 全小写，单数，点分隔 | `com.alibaba.order.service` |
| 类名 | `UpperCamelCase` | `OrderService` |
| 方法 / 变量 | `lowerCamelCase` | `getUserById` |
| 常量 | `UPPER_SNAKE_CASE` | `MAX_RETRY_COUNT` |
| 抽象类 | `Abstract` 或 `Base` 前缀 | `AbstractOrderHandler` |
| 异常类 | `Exception` 后缀 | `OrderNotFoundException` |
| 测试类 | 被测类名 + `Test` | `OrderServiceTest` |
| 布尔类型 | 不用 `is` 前缀（部分框架序列化会出错） | `enabled` 而非 `isEnabled` |

### MUST NOT
- 拼音与英文混用（`getYongHu` ❌）
- 用 `$` 或 `_` 开头命名
- 用魔法值（未定义常量的数字/字符串）

---

## 二、常量与魔法值（[强制]）

### MUST
- 不允许任何魔法值直接出现在代码中
- 常量按功能归类，不要一个类塞所有常量

```java
// ✅
private static final int MAX_RETRY_TIMES = 3;

// ❌
for (int i = 0; i < 3; i++) { ... }
```

---

## 三、OOP 规约（[强制]）

### MUST
- 所有覆写方法 MUST 加 `@Override`
- 接口方法 MUST 用 `@Deprecated` 标注废弃并说明替代方案
- `equals` 与 `hashCode` MUST 同时覆写
- 使用 `Objects.equals` 避免 NPE

### MUST NOT
- 用 `==` 比较包装类型（`Integer` 在 -128~127 之外不相等）
- 在 `finally` 块中 `return`

```java
// ✅
if (Objects.equals(a, b)) { ... }

// ❌ Integer 缓存陷阱
if (a == b) { ... }
```

---

## 四、集合处理（[强制]）

### MUST
- `ConcurrentHashMap` MUST NOT 存 null（会抛 NPE）
- 集合转数组用 `toArray(new T[0])` 或 `toArray(T[]::new)`
- 遍历中删除元素用 `Iterator.remove()` 或 `removeIf()`

### MUST NOT
- 用 `Arrays.asList()` 返回的列表做增删（固定大小）
- 在 `foreach` 循环里对集合增删

```java
// ✅
list.removeIf(item -> item.isExpired());

// ❌ ConcurrentModificationException
for (Item item : list) {
    if (item.isExpired()) list.remove(item);
}
```

---

## 五、并发处理（[强制]）

### MUST
- 线程池 MUST 手动创建，禁止用 `Executors` 的默认实现（`newFixedThreadPool` 队列无界会 OOM）
- 显式指定线程池参数：核心数、最大数、队列、拒绝策略、线程名
- `SimpleDateFormat` 非线程安全，MUST NOT 作为静态共享变量（用 `DateTimeFormatter`）

```java
// ✅
ThreadPoolExecutor executor = new ThreadPoolExecutor(
    4, 8, 60L, TimeUnit.SECONDS,
    new LinkedBlockingQueue<>(1000),
    new ThreadFactoryBuilder().setNameFormat("order-%d").build(),
    new ThreadPoolExecutor.CallerRunsPolicy()
);

// ❌ 队列无界
Executors.newFixedThreadPool(8);
```

---

## 六、异常日志（[强制]）

### MUST
- 异常 MUST 捕获具体类型，不要 `catch (Exception e)`
- 捕获后 MUST 处理（记录 / 转换 / 重抛），不能吞掉
- 日志 MUST 用 SLF4J（`logger.info("user {} login", userId)`），不用字符串拼接
- 记录异常 MUST 用 `logger.error("msg", e)` 保留堆栈

### MUST NOT
- `e.printStackTrace()`（生产环境无输出）
- 用 `System.out` / `System.err` 做日志
- 在 finally 里吞异常

```java
// ✅
try {
    save(order);
} catch (DataAccessException e) {
    logger.error("保存订单 {} 失败", order.getId(), e);
    throw new OrderSaveException("订单保存失败", e);
}

// ❌
try { save(order); } catch (Exception e) { e.printStackTrace(); }
```

---

## 七、单元测试（[强制]）

### MUST
- 单测 MUST 遵守 AIR 原则：**A**utomatic（自动）/ **I**ndependent（独立）/ **R**epeatable（可重复）
- 测试方法 MUST 用 `@Test`，不用 `main()` 做测试
- 断言 MUST 用 `assertThat`（AssertJ）或 JUnit 5 的 `assertAll`

### SHOULD
- 测试类命名 `<被测类>Test`
- 测试方法命名 `test_<方法>_<场景>_<期望>`

```java
// ✅
@Test
void test_createOrder_negativeAmount_throws() {
    assertThatThrownBy(() -> service.create(-1))
        .isInstanceOf(IllegalArgumentException.class);
}
```

---

## 八、安全规约（[强制]）

### MUST
- 用户输入的参数 MUST 做有效性校验（防 SQL 注入、XSS、越权）
- SQL MUST 用预编译（`PreparedStatement`），禁止字符串拼接
- 敏感数据（密码、身份证、银行卡）MUST NOT 落日志，展示时脱敏

---

## 九、MySQL 数据库（[强制] 摘自手册第五章）

### MUST
| 规则 | 说明 |
|---|---|
| 表名 / 字段名 | 小写 + 下划线 |
| 主键 | `id`，类型 `bigint unsigned`，自增或雪花 |
| 必备三字段 | `id` / `gmt_create` / `gmt_modified` |
| 金额 | `decimal`，禁止 `float` / `double` |
| 索引命名 | `idx_<字段>` / `uk_<字段>` |
| 字符集 | `utf8mb4`（支持 emoji） |

### MUST NOT
- 使用 `select *`
- 超过三个表 join
- 使用 `TEXT` / `BLOB` 存业务主数据

---

## 十、可机器检查的条目

**阿里 P3C 提供 10 个 PMD 规则 XML**，可直接配进 PMD/IDE 插件：

| 规则文件 | 覆盖 |
|---|---|
| `ali-comment.xml` | 注释规范 |
| `ali-concurrent.xml` | 并发 |
| `ali-constant.xml` | 常量 |
| `ali-exception.xml` | 异常 |
| `ali-flowcontrol.xml` | 流程控制 |
| `ali-naming.xml` | 命名 |
| `ali-oop.xml` | 面向对象 |
| `ali-orm.xml` | ORM |
| `ali-other.xml` | 其他 |
| `ali-set.xml` | 集合 |

**推荐工具**：阿里 P3C IDEA 插件 / PMD + 上述规则集 + `spotless`（格式）

---

## 十一、豁免与偏离

```markdown
## 对 java preset 的偏离
- 允许用 Select *，理由：内部报表服务，字段少且稳定
- 主键改用 UUID，理由：分库分表后需全局唯一
```

---

## 上游来源

- 阿里巴巴 Java 开发手册（黄山版）: <https://github.com/alibaba/p3c>
- P3C PMD 规则实现: <https://github.com/alibaba/p3c/tree/master/p3c-pmd>
- P3C 在线手册: <https://alibaba.github.io/p3c/>
