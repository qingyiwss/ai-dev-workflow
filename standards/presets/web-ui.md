# web-ui preset · Web Interface Guidelines + Vercel React

> 上游依据：
> - Web Interface Guidelines（104 条，钉 commit SHA 快照）
> - Vercel React Best Practices（70 条性能规则）
> - Vercel Composition Patterns（12 条组件架构规则）
>
> 适用：任何 Web 前端（React / Vue / Svelte / 原生）
> 强制等级遵循 RFC 2119，见 [`generic`](generic.md)

---

## 为什么 UI 需要单独 preset

后端的通用规范（命名、错误、测试）覆盖不到 UI 的三类问题：

| 类别 | 例子 | 后端规范管吗 |
|---|---|---|
| **可访问性** | 图标按钮缺 `aria-label`、键盘不能操作 | ❌ |
| **性能** | 首屏加载太多代码、请求串行 | ❌ |
| **交互一致性** | 焦点环被禁用、缩放被锁 | ❌ |

**这三类在 UI 里有明确标准，且可机器检查。**

---

## 一、可访问性（MUST）

| 规则 | 说明 |
|---|---|
| **MUST** 图标按钮有 `aria-label` | 只有图标的 `<button>` 必须有文字替代 |
| **MUST** 表单控件有 `<label>` 或 `aria-label` | 占位符不算标签 |
| **MUST** 可交互元素有键盘处理 | `<div onClick>` 不算，用 `<button>` |
| **MUST** 图片有 `alt` | 装饰性图片用 `alt=""` |
| **MUST** 装饰性图标有 `aria-hidden="true"` | 避免屏幕阅读器念出无意义内容 |
| **MUST** 异步更新有 `aria-live="polite"` | toast、表单校验提示 |
| **MUST** 标题层级不乱跳 | `<h1>` → `<h2>` → `<h3>`，不能 `<h1>` 直接 `<h4>` |

### 示例

```tsx
// ✅
<button aria-label="关闭对话框" onClick={onClose}>
  <CloseIcon aria-hidden="true" />
</button>

<label htmlFor="email">邮箱</label>
<input id="email" type="email" />

// ❌
<div onClick={onClose}><CloseIcon /></div>
<input placeholder="邮箱" />
```

---

## 二、焦点与键盘（MUST）

| 规则 | 说明 |
|---|---|
| **MUST** 可交互元素有可见焦点 | `focus-visible:ring-*` 或等价 |
| **MUST NOT** 用 `outline: none` 而不提供替代 | 会完全禁用键盘用户的焦点指示 |
| **SHOULD** 用 `:focus-visible` 而非 `:focus` | 避免鼠标点击时出现焦点环 |
| **MUST** 吸顶元素不遮挡被聚焦元素 | `scroll-margin-top` 补偿 |

### 示例

```css
/* ✅ */
button:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}

/* ❌ */
button:focus {
  outline: none;
}
```

---

## 三、交互反模式（MUST NOT）

| 禁止 | 原因 |
|---|---|
| `user-scalable=no` / `maximum-scale=1` | 禁用缩放，违反 WCAG |
| `onPaste` + `preventDefault` | 阻止粘贴，损害用户 |
| `transition: all` | 会动画化所有属性，性能差且不可控 |
| `<div>` / `<span>` 挂 click handler | 无键盘支持、无角色语义 |
| 图片无尺寸声明 | 导致布局抖动（CLS） |
| 大数组 `.map()` 无虚拟化 | 千行列表会卡死 |
| 硬编码日期/数字格式 | 应用 `Intl.DateTimeFormat` / `Intl.NumberFormat` |

---

## 四、性能（SHOULD）

来自 Vercel React Best Practices，按影响排序：

| 优先级 | 规则 |
|---|---|
| **CRITICAL** | 独立异步操作用 `Promise.all`，消除请求瀑布 |
| **CRITICAL** | 直接导入，避免桶文件（`bundle-barrel-imports`） |
| **HIGH** | 重组件用动态导入（`next/dynamic` / `React.lazy`） |
| **HIGH** | 服务端并行取数，不要串行 |
| **MEDIUM** | 条件渲染用三元，不用 `&&`（数字 0 会渲染出来） |
| **MEDIUM** | 派生状态在渲染时算，不用 `useEffect` |
| **MEDIUM** | 不在组件内部定义组件 |
| **LOW** | 提前 return、用 `Set`/`Map` 做查找 |

### 示例

```tsx
// ✅ 并行
const [user, orders] = await Promise.all([fetchUser(id), fetchOrders(id)]);

// ✅ 条件渲染用三元
{count > 0 ? <Badge>{count}</Badge> : null}

// ❌ count 为 0 时会渲染出 "0"
{count && <Badge>{count}</Badge>}
```

---

## 五、组件架构（SHOULD）

来自 Vercel Composition Patterns：

| 规则 | 说明 |
|---|---|
| **SHOULD** 用组合代替布尔 prop | `<Modal isBig isWide hasFooter>` → `<Modal><Header/><Body/></Modal>` |
| **SHOULD** 复杂组件用共享 context | 复合组件模式 |
| **SHOULD** Provider 是唯一知道状态管理方式的地方 | 便于替换实现 |
| **SHOULD** React 19+ 不用 `forwardRef` | `ref` 已是普通 prop |

### 示例

```tsx
// ✅ 组合
<Modal>
  <Modal.Header>确认</Modal.Header>
  <Modal.Body>...</Modal.Body>
</Modal>

// ❌ 布尔 prop 泛滥
<Modal showHeader headerText="确认" size="large" hasFooter={false} />
```

---

## 六、样式

### SHOULD
- 样式优先级明确（如：Tailwind → CSS-in-JS → CSS Modules → Less），项目内统一
- 颜色、间距用设计 token，不硬编码

### MUST NOT
- 用 `!important` 覆盖（除了覆盖第三方库）
- 内联样式做复杂布局（用 class）

---

## 七、可机器检查的条目

| 规则 | 工具 |
|---|---|
| 可访问性 | `eslint-plugin-jsx-a11y` |
| 样式 | `stylelint` |
| 未使用组件 / import | `eslint` |
| 禁 `transition: all` | 自定义正则 |
| 禁 `outline: none` 无替代 | 自定义正则 |
| 禁 `user-scalable=no` | 自定义正则 |

---

## 八、豁免与偏离

```markdown
## 对 web-ui preset 的偏离
- 不用虚拟化列表，理由：本项目列表最多 50 条，无需
- 允许 transition: all，理由：仅用于 2 个属性的简单动画，后续优化
```

---

## 上游来源

- Web Interface Guidelines: <https://github.com/vercel-labs/web-interface-guidelines>
- Vercel React Best Practices: <https://github.com/vercel-labs/agent-skills>
- Vercel Composition Patterns: 同上
- WCAG 2.2: <https://www.w3.org/TR/WCAG22/>
