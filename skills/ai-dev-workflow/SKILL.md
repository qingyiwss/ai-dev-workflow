---
name: ai-dev-workflow
author: 王教成 Wang Jiaocheng (波动几何)
description: 【工序组件，非入口】为 spec-workflow 的 L/XL 档提供「方法调用结构」工序——把已确认的 spec/plan 展开成写代码前的方法签名蓝图。不自动触发，由 spec-workflow 在 plan 之后按需引用。
disable-model-invocation: true
---

# 方法调用结构工序

**不是入口，是工序。** 入口判定、判档、gate、drift-check 归 `spec-workflow`；本 skill 只负责把已确认的 plan 展开成写代码前的方法签名蓝图。

位置：`spec.md → plan.md → [本工序] → tasks.md → 实现`。跨 ≥3 层或 ≥5 个文件、或从零建模块时必做；S 档与单文件改动跳过。理由：plan.md 只写 HOW，不铺签名；签名先铺开，返工率显著低于直接生成。

## 三道工序

1. **功能描述** —— 需求点 → 功能点 → 执行点。L 档已由 spec.md 承担，仅当需要给外部客户一份非工程格式说明时才单独做。
2. **方法调用结构** —— 四层签名：数据层 DDL → 服务层签名 → 路由层逐个出口行为 → 前端 API/类型/页面状态。
3. **实现** —— 按结构逐节点生成，不重新设计。

## 输出契约

- 节点标 `★ 新增` / `◇ 改动`；数据层写真实 DDL 并注释字段语义，表数变化写明需同步的位置。
- 服务层只写签名与异常语义，不写实现体；路由层逐出口写清「记什么、返回什么」。
- 必有「测试清单」与「验收判据」两节，判据能照着跑；前端失败边界单列一节。

## 边界

- 不做架构决策（属 plan.md）；方法体内超 3 行逻辑即越界。
- 样本只学格式不抄业务；技术栈以 plan.md 为准，不以样本为准。

## references

| 文件 | 用途 |
|---|---|
| `references/samples/01-fullstack-slice.md` | 全栈切片：数据→服务→路由→前端→测试→部署→验收（Python/FastAPI + SQL） |
| `references/samples/02-frontend-slice.md` | 前端切片：调用链→分层→页面状态→失败边界→文件清单（Vue3 + TS） |
| `references/人工智能编程之复杂功能描述样本（待办任务）.md` | 复杂功能描述格式样本 |
| `references/从灵感到实现：一个标准化、可复现的AI辅助编程工作流.md` | 方法论背景（原文五步，此处简化为三步） |
| `references/legacy/` | Android/Kotlin 旧样本，仅作跨栈对照，**不要照搬** |
