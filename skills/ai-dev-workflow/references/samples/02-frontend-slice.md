# 样本 02 · 前端切片（Vue3 + TypeScript + Element Plus）

- 技术栈：Vue3 + TypeScript + Element Plus（前端）/ FastAPI + SQLAlchemy Core（后端，**本批不改**）
- 约定：前端只调已有接口；后端零改动，若发现接口不够用，**先改方案再动后端**

> 用途：演示「纯前端功能」的方法调用结构怎么写。重点是调用链总览、页面状态表、失败边界表。

## 一、调用链总览

```
AssignmentsView.vue
 ├─ 初始化  loadForms()  → formsApi.list()            GET  /api/v1/forms
 │           loadPeople() → usersApi.list()            GET  /api/v1/users
 │           loadAssignments(form_id) × N 并发          GET  /api/v1/form-assignments?form_id=
 ├─ 选中表  selectForm(form_id) → 复用已加载的 assignment 快照（不重复请求）
 ├─ 编辑    addFiller / removeFiller / setFrequency
 │         addReviewer / removeReviewer
 │         addSubstitute / removeSubstitute / setExpiry
 ├─ 保存    save() → assignmentsApi.replace(form_id, body)   PUT /api/v1/form-assignments/{form_id}
 │            └─ 成功后：刷新该表快照 + 重算左侧状态标记 + ElMessage 提示审计
 └─ 体检    healthOf(snapshot) → { level: 'ok'|'warn'|'empty', text }
```

## 二、客户端分层

### 2.1 API 层（`src/api/index.ts`）

```ts
export interface FillerItem { user_id: string; frequency: 'daily' | 'on_demand' }
export interface SubstituteItem { user_id: string; expires_at?: string | null }
export interface AssignmentBody {
  fillers: FillerItem[]
  reviewers: string[]
  substitutes: SubstituteItem[]
}

export const assignmentsApi = {
  /** 单表归属（含已撤销记录，前端按 active 过滤展示） */
  get: (formId: string) =>
    request<AssignmentView>({ method: 'get', url: '/api/v1/form-assignments', params: { form_id: formId } }),
  /** 全量替换（名单即事实） */
  replace: (formId: string, body: AssignmentBody) =>
    request<{ form_id: string; assignments: AssignmentItemView[] }>({
      method: 'put',
      url: `/api/v1/form-assignments/${encodeURIComponent(formId)}`,
      data: body,
    }),
  /** 我的清单（管理员也可能有分配，页面顶部给个入口） */
  mine: () => request<MineView>({ method: 'get', url: '/api/v1/form-assignments/mine' }),
}
```

### 2.2 类型（`src/api/types.ts`）

```ts
export interface AssignmentItemView {
  form_id: string; user_id: string; user_name: string
  relation: 'filler' | 'reviewer' | 'substitute'
  frequency: 'daily' | 'on_demand'
  granted_by: string | null; expires_at: string | null; active: boolean
}
export interface AssignmentView {
  form_id: string
  items: AssignmentItemView[]
  fillers: AssignmentItemView[]
  reviewers: AssignmentItemView[]
  substitutes: AssignmentItemView[]
  warnings: string[]          // 后端已算好，前端直接展示
}
```

### 2.3 页面状态（`AssignmentsView.vue`）

| 状态 | 类型 | 用途 |
|---|---|---|
| `forms` | `FormView[]` | 左侧清单（含工序分组键） |
| `people` | `UserView[]` | 选人下拉 |
| `snapshots` | `Record<string, AssignmentView>` | 每张表的归属快照，避免反复请求 |
| `selected` | `string` | 当前编辑的 form_id |
| `draft` | `AssignmentBody` | 当前编辑中的名单（保存前的本地副本） |
| `dirty` | `boolean` | 有未保存改动时拦截切换表 |

## 三、服务端（已存在，本批不动）

| 方法 | 路径 | 权限 | 已有 |
|---|---|---|---|
| GET | `/api/v1/form-assignments?form_id=` | `user.manage` | P-xx |
| PUT | `/api/v1/form-assignments/{form_id}` | `user.manage` | P-xx |
| GET | `/api/v1/form-assignments/mine` | `connector.read` | P-xx |
| GET | `/api/v1/forms` | `connector.manage` | P-yy |
| GET | `/api/v1/users` | `user.manage` | P-yy |

**权限注意**：页面要同时调 `user.manage`（分配）与 `connector.manage`（表单清单）。持有 `user.manage` 但不持 `connector.manage` 的账号进不了页面 → 菜单按 `user.manage` 显示，表单清单接口失败时降级为只显示已配置表的 form_id。

## 四、状态判定（纯函数，可单测）

```ts
healthOf(view: AssignmentView | undefined): { level: 'ok' | 'warn' | 'empty'; text: string }
// 无快照 / 无填报人        → empty「无人填报」
// 有填报人 且 审核员 < 2   → warn「仅 N 人审核」
// 其余                     → ok「已配置」
```

## 五、失败与边界

| 场景 | 处理 |
|---|---|
| 单表归属请求失败 | 该表标灰「加载失败」，点击可重试；不阻塞其他表 |
| 用户列表为空 | 选人下拉禁用，提示「无在册用户，先到用户页审核」 |
| 保存时后端 40001（用户不存在） | 原样展示后端 `message`（已含具体 user_id） |
| 切换表时有未保存改动 | `ElMessageBox.confirm` 拦截 |
| 保存后审核员只剩 1 人 | 保存成功但弹出黄色告警，文案说明超时后果 |

## 六、文件清单

| 文件 | 动作 |
|---|---|
| `admin-web/src/api/index.ts` | 加 `assignmentsApi` |
| `admin-web/src/api/types.ts` | 加 4 个接口类型 |
| `admin-web/src/views/AssignmentsView.vue` | 新建 |
| `admin-web/src/router.ts` | 加一条路由（permission: `user.manage`） |

---

## 这份样本的格式要点（写作时对照）

1. **调用链总览放最前面**，用树形图，一个功能从挂载到保存的路径一眼看完。
2. **后端已存在时明确写「本批不动」**，并列表说明已有接口与权限，防止 AI 顺手改后端。
3. **权限冲突写进注释**，不只是列表——「谁能进页面、进不去怎么降级」是真实踩过的坑。
4. **页面状态用表格**，每个 ref 一行，写清用途；`draft` / `dirty` 这类草稿状态不能省。
5. **纯函数单独拎出来**，标明可单测，附带判定分支。
6. **失败与边界是必填节**，每行一个场景一个处理方式，不许写「异常时提示用户」这种废话。
7. **文件清单收尾**，动作只有新建/修改两种，方便对照 diff。
