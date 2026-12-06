# 样本 01 · 全栈切片（Python / FastAPI + SQL）

> 输入：`<编号>-功能描述.md`。★ = 新增；◇ = 改动。
> 用途：演示「一个功能从数据库到前端」的方法调用结构怎么写。表名与业务是示例，格式是约束。

---

## 1. 数据层

```sql
-- migrations/v1_init.sql + deploy/init/01_schema.sql + deploy/init/upgrade/20261022_02_auth_event.sql
CREATE TABLE auth_event (
  event_id    VARCHAR(64) PRIMARY KEY,          -- ae_<uuid12>
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  username    VARCHAR(128) NOT NULL,            -- 客户端原样输入（strip 后）；失败也要记，才知道谁在被撞
  user_id     VARCHAR(64),                      -- 成功时 admin:<username>；失败 NULL
  tenant_id   VARCHAR(32),                      -- 同上
  role_id     VARCHAR(32),
  result      VARCHAR(16) NOT NULL,             -- success/unknown_user/wrong_password/role_invalid/unconfigured/error
  client_ip   VARCHAR(64),
  user_agent  VARCHAR(256),
  detail      JSONB
);
CREATE INDEX idx_auth_event_time ON auth_event(occurred_at DESC);
CREATE INDEX idx_auth_event_user ON auth_event(username, occurred_at DESC);
CREATE INDEX idx_auth_event_ip ON auth_event(client_ip, occurred_at DESC);
CREATE INDEX idx_auth_event_result ON auth_event(result);
```

表数 N → N+1（`migrations` + `01_schema` + `03_verify` + `verify_db.py` 四处同步）。

## 2. 服务层

```
app/auth_events.py                                              ★
  AUTH_RESULTS: Final = ("success","unknown_user","wrong_password","role_invalid","unconfigured","error")

  @dataclass(frozen=True) AuthEvent
    event_id / occurred_at / username / user_id / tenant_id / role_id /
    result / client_ip / user_agent / detail

  class AuthEventStore(engine)
    record(*, username, result, user_id=None, tenant_id=None, role_id=None,
           client_ip=None, user_agent=None, detail=None) -> None
        INSERT auth_event（异常向上抛，由调用方决定是否吞）

  def build_event(...) -> AuthEvent                     # 纯函数，便于单测
```

`app/main.py`：`app.state.auth_events = AuthEventStore(engine)`（与 auditor 同 layer）。◇

## 3. 路由层

```
app/deps.py
  def get_auth_events(request) -> AuthEventStore        ★
  AuthEventsDep = Annotated[AuthEventStore, Depends(get_auth_events)]    ★

app/routers/auth.py
  def _client_ip(request: Request) -> str | None        ★
      header X-Real-IP 优先（nginx 覆盖式，不可伪造）→ 否则 request.client.host
  def _user_agent(request) -> str | None                ★  截断 256

  POST /auth/login                                      ◇ 每条出口都记一条
      started = time.monotonic()
      try:
          token, principal = auth.login(...)
      except AuthError as exc:
          record(result=_result_of(exc), ...)
          raise ApiError(...)
      except Exception as exc:
          record(result="error", detail={"exc": type(exc).__name__})
          raise
      record(result="success", user_id=..., tenant_id=..., role_id=...)
      return ok(...)

      _result_of(exc):
          message 含"角色配置无效" → role_invalid
          message 含"未配置"       → unconfigured
          username 在账号集中不存在 → unknown_user      # 需要 auth 提供 has_account(username)
          否则 → wrong_password

  GET /auth/events                                      ★
      Depends(require("audit.view"))
      query: username / result / client_ip / since / until / limit(≤500 默认100) / offset

app/auth.py
  AdminAuth.has_account(username) -> bool                ★（供路由区分 unknown_user / wrong_password，
                                                          不泄露给客户端）
```

> `_result_of` 依赖「账号是否存在」这个内部信息——由 `AdminAuth.has_account()` 提供，
> **只写进审计，不回给客户端**。

## 4. 前端

```
src/api/index.ts  authApi
  login / me（不变）
  events(query) -> AuthEventListView                    ★

src/api/types.ts
  AuthEventView / AuthEventListView                     ★

src/views/AuditView.vue                                  ◇
  el-tabs：① 业务审计（现有表格原样搬进 tab）② 登录事件（新表格）
  登录事件列：时间 / 账号 / 结果 tag / IP / UA（超长省略）
```

## 5. 测试

```
admin-api/tests/test_auth_events.py                     ★
  test_success_login_records_event
  test_wrong_password_records_event_without_credentials     # detail 里不得出现 password 字样
  test_unknown_user_and_wrong_password_are_distinguished_in_audit   # 审计区分、响应不区分
  test_role_invalid_recorded
  test_record_failure_does_not_break_login               # store 抛异常 → 登录仍 200
  test_events_query_requires_audit_view                  # 无权限账号 → 40302
  test_events_filters_and_pagination
  test_client_ip_prefers_x_real_ip_and_ignores_xff        # 伪造 XFF 无效
  test_user_agent_truncated
```

## 6. 部署

```
deploy/init/upgrade/20261022_02_auth_event.sql（幂等）
表数断言 N → N+1（03_verify.sql / verify_db.py）
无新环境变量（复用 AUDIT_RETENTION_DAYS 的语义，但本期不做自动清理）
```

## 7. 验收判据

| 判据 | 期望 |
|---|---|
| 管理员登录成功 | `auth_event` 新增 1 行 `result=success`，含 IP |
| 普通账号错密码 | 新增 1 行 `result=wrong_password`，`user_id` 为空，`detail` 无密码 |
| 不存在账号 | `result=unknown_user`，响应仍是「账号或密码错误」 |
| 伪造 `X-Forwarded-For: 1.2.3.4` | 记录的 IP **不是** 1.2.3.4（取 X-Real-IP） |
| 无 `audit.view` 权限账号查 `/auth/events` | `40302` |
| 管理员查 | 200，倒序，可筛选 |
| 审计写库失败（模拟） | 登录仍成功返回 200 |

---

## 这份样本的格式要点（写作时对照）

1. **数据层先行**，DDL 里每个非显然字段都有一句注释解释「为什么这么存」。
2. **服务层只写签名**，一个实现体都没有；异常语义用括号备注。
3. **路由层逐个出口列行为**，`try/except` 的每个分支写清「记什么、返回什么」。
4. **权限与安全写成注释**，例如「只写进审计，不回给客户端」。
5. **测试清单用测试名当规格**，名字本身就是断言。
6. **验收判据是表格**，每行可照着手动复现。
