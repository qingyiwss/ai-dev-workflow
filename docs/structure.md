# 目录结构与文件职责

> 返回 [README](../README.md)

---

## 全景

```
.
├── skills/                         三个 skill 入口
├── templates/                      11 个文档/契约模板
├── standards/                      规范层（v0.3 新增）
├── docs/                           详细文档 + 本项目自身的开发记录
├── workflow.md                     一页流程
├── AGENTS.md.snippet               路由片段（粘贴到项目 AGENTS.md）
├── CONTRIBUTING.md                 贡献指南
├── VERSION / LICENSE
└── .gitattributes                  行尾统一为 LF
```

---

## skills/

三个 skill，各有明确分工。

| 路径 | 职责 | 何时触发 |
|---|---|---|
| `spec-workflow/SKILL.md` | **入口**。冷启动续作检查 + S/M/L/XL 判档 + 确认协议 + 产物规则 | 任何非平凡开发请求 |
| `drift-check/SKILL.md` | **防文档漂移**。实现前列受影响文档，实现后同批更新 | 每次实质性实现前后各一次 |
| `ai-dev-workflow/SKILL.md` | **工序组件**。方法调用结构的四层签名写法 + 真实样本 | L 档跨 ≥3 层时显式引用（禁用自动触发） |

`ai-dev-workflow/references/samples/` 内有两份方法调用结构样本（全栈切片、纯前端切片），可直接作为格式参考。

---

## templates/

11 个模板，分三类。

### 特性层（一个功能三件套）

| 文件 | 写什么 |
|---|---|
| `spec.md` | WHAT / WHY。需求逐条可验证，≤50 行 |
| `plan.md` | HOW。含决策理由，≤80 行 |
| `tasks.md` | 每项一行动作 + 一行可 run 验收 + 依赖 + 状态 |

### 契约层（先答三问，答不清才成表）

| 文件 | 对应必答问题 |
|---|---|
| `field-contract.md` | 数据契约：AI 会自己编哪些值？默认值谁定？校验失败看到什么 |
| `state-machine.md` | 状态转换：有哪些状态？怎么退出？并发时谁赢 |
| `error-path.md` | 异常路径：哪些依赖不可靠？失败时停/重试/降级？哪些不可恢复 |
| `permission-matrix.md` | 权限矩阵（可选，仅多用户/多角色系统） |

> **表格是升级选项，不是门槛**。三问能一句话答完就散文写。
> 实测 30 个真实 spec，三表成表率仅 24% / 12% / 28%。

### 全局/模块层

| 文件 | 用途 |
|---|---|
| `prd.md` | XL 档产品需求 |
| `architecture.md` | XL 档架构与模块边界 |
| `module-spec.md` | XL 档每个模块的规格 |
| `adr.md` | 架构决策记录 |

---

## standards/

v0.3 新增的规范层。完整说明见 [standards.md](standards.md)。

```
standards/
├── README.md                      体系总纲：四层结构 + 填写原则
├── CODING_STANDARDS.md            项目规范模板（复制到项目根使用）
├── PROJECT_AGENTS.template.md     项目指令模板（含分层写法示范）
├── conventions/                   各语言默认约定（起点参考）
│   ├── typescript.md
│   ├── python.md
│   └── sql.md
└── lib/
    ├── check.cjs                  检查器（单文件零 npm 依赖，5 条通用规则 + 3 条可选护栏）
    ├── rules.json                 通用规则集（5 条，零绝对路径）
    └── rules.agent-guard.json.example
                                   可选护栏规则集（禁盲等/禁写盘根/禁危险删除）
```

**注意**：模板命名为 `PROJECT_AGENTS.template.md` 而非 `AGENTS.md` 是刻意的——该目录下的 `AGENTS.md` 会被 agent 当作真实指令文件加载，模板不该被误读。

---

## workflow.md

一页流程，是「人的速查 + AI 的执行路由」。

内容顺序（按执行时序）：

1. 流程总览（S/M/L/XL 各自路径）
2. 文档三形态（决定要不要写文档）
3. 方法调用结构（跨 ≥3 层时产出）
4. 三个必答问题
5. 实现环节（测试判断表 + 「能红」判据）
6. 评审调用契约（双轴 + 降级自检清单）
7. 防漂移
8. 预算与警戒线

---

## docs/

| 路径 | 内容 |
|---|---|
| `docs/specs/000-mvp/` | **本项目用自己开发的记录**（狗粮）。spec / plan / tasks 三件套 |
| `docs/standards.md` | 编码规范体系完整说明 |
| `docs/structure.md` | 本文件 |
| `docs/release.md` | 发版流程：SemVer、版本号位置、变更记录写法、tag 与 Release |

**狗粮的价值**：能验证流程在本项目上是否真的跑得通，也是新用户理解工作流的最佳样本。

---

## AGENTS.md.snippet

6 行路由片段，粘贴到项目或用户级 `AGENTS.md` 即可让 agent 知道有这套工作流。

内容只包含**强制项**：

- 非平凡请求先判档
- L/XL 未经确认禁止实现
- 实现前确认有编码规范
- 前后各跑一次 drift-check
- 提交前跑 check.cjs
- 双轴评审，review.md 缺失视为未完成

细节不在 snippet 里，由 skill 按需加载。
