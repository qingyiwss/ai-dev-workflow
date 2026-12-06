# ai-dev-workflow 一页流程（适配版 v0.1 · WorkBuddy 用户级）

> 本文件是 AI 的执行路由 + 人的速查。详细规则见 skills/ 与 templates/。
> 相对原版改动：砍掉「权限矩阵」独立模板（单用户/工具类项目用不上），将「三张可执行表」替换为更通用的三表；安装路径改为 `~/.workbuddy/skills`。
> v0.2（2026-12-06）：`ai-dev-workflow` 降为工序组件（`disable-model-invocation`），其「方法调用结构」并入 L 档 plan 之后；样本换成本机真实项目产物，Android/Kotlin 旧样本归档至 legacy。

## 流程总览

```
请求 → [判档 spec-workflow]
  S  → 直接实现 → 测试/运行验证 → 完成（不产文档）
  M  → 只读探索 → 计划(对话) → ✋确认 gate → 任务 → 实现 → ✋评审 gate
  L  → 探索澄清 → spec.md 落盘(含 AI 自报表) → ✋逐条确认 gate(硬：先审推断与假设)
        → plan.md → [方法调用结构：跨≥3层或≥5文件时，写法见 ai-dev-workflow] → tasks.md
        → 逐任务(切分支→drift-check→实现→红绿→提交级门禁) → ✋评审 gate(产物 review.md，缺失即未完成) → spec 状态更新
  XL → prd + architecture + adr 落盘 → ✋基座逐条 gate(硬) → 切 module-spec
        → 逐模块走 L 档；一会话一模块；生成链常驻
分支与门禁（M/L/XL）：从 main 切 feature|fix|hotfix/<spec_id>-<slug>；一个原子任务一次提交；
  提交前跑 gate_check.py（spec_map / test_run / generated / lint 四类机器判定）；CI 独立复核。
  语义对齐仍人工双轴评审。详见 dev-expert/references/branch-and-pr.md。
执行中发现影响扩大 → 升档，告知用户，已写代码保留补产物。
确认协议：审"AI 哪里替你做了决定"（自报逐条问答），不审"读起来通不通"（流畅性错觉）；自报清单为空才走整份确认。
```

## 文档三形态（决定"要不要写"）
① 代码即真相：schema/类型/测试——不手写文档 ② CI 生成物：OpenAPI/ER 图——禁手改 ③ 手写：意图/契约/语义/决策——低频
判据：**能从代码推导的不手写；不写 AI 必然自己编的（校验规则/控件/格式/权限范围/状态出口/失败语义）必须手写。**

## 三个必答问题（表格是升级选项，不是门槛）
涉及数据模型/配置/IO、多状态实体、外部依赖时，**先答对应模板顶部的 3 个问题**，答得出就散文写；答不清的那一条升级为表。
实测口径：30 个真实 spec 里三表成表率 24% / 12% / 28%——强制填表没落地，问题式提问比表格更容易被执行。

- **数据契约**（字段/配置/IO）：AI 会自己编哪些值？取值与默认值谁定？校验失败看到什么 —— `templates/field-contract.md`
- **状态转换**（多状态实体）：有哪些状态？每个状态怎么退出？并发时谁赢 —— `templates/state-machine.md`
- **异常路径**（外部依赖/识别/失败语义）：哪些依赖不可靠？失败时停/重试/降级？哪些不可恢复 —— `templates/error-path.md`
- 权限矩阵：仅多用户/多角色系统需要（可选），单用户工具类项目省略。

## 评审调用契约
双轴评审：① 实现规范 ② spec 逐条对齐。**产物固定为 `docs/specs/<NNN>-<slug>/review.md`，缺失视为未完成**——它是唯一会读三问/三表的环节，跳过它契约就没人验收（实测 30 个 spec 仅 5 个有 review）。
未安装专用 code-review skill 时降级自检清单（结论落盘 review.md）：
- [ ] spec 每条需求 → 指出实现与测试位置
- [ ] 三问答案或三表逐格与实现对账（缺格=未收敛）
- [ ] 错误路径：每个外部调用/识别步骤失败语义已定义
- [ ] 状态机：每个状态有出口，每个动作对所有状态已定义
- [ ] drift-check 判定三条无一出现

## 防漂移（drift-check skill）
实现前列受影响文档 → 实现后同批更新 → 偏差必须报告。schema/接口变更与代码同 PR。

## 预算与警戒线
skill 正文 ≤60 行；spec ≤50 行、plan ≤80 行（超了拆 sub-spec）；snippet ≤10 行。
