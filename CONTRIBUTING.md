# 贡献指南

## 设计红线（改之前先读）

本工作流的存在理由是**对抗 AI 实现时的逻辑空洞与文档漂移**。以下约束不是风格偏好，改动前请确认没有破坏它们：

1. **指令预算**：`skills/*/SKILL.md` 正文 ≤60 行；`AGENTS.md.snippet` ≤10 行。规则越多遵守率越低（指令诅咒），加规则前先删规则。
2. **文档三形态**：能从代码推导的信息不手写文档（写了必漂移）。新增模板前先回答"这条信息 AI 会不会自己编"——不会编就不该写进模板。
3. **验收必须可 run**：tasks 的验收标准写成能变红的判断，不写"功能正常"这类描述。
4. **单一真相源**：每个事实只有一个归属文档，其余位置只允许引用。
5. **自包含**：skill 包必须能整体复制到 `~/.claude/skills/` 后独立工作（模板、workflow.md 随包携带）。

## 提交流程

本项目使用它自己的工作流（狗粮）：

- 小改动（S 档）：直接改 + 验证，提交信息说明改了什么、为什么
- 功能/结构调整（M 档以上）：先在 `docs/specs/<NNN>-<slug>/` 落 spec，确认后再实现
- 提交信息格式：`<类型>: <一句话>`，类型用 `feat` / `fix` / `docs` / `refactor`

## 验证改动

```bash
# 行数预算（必须通过）
for f in skills/*/SKILL.md; do echo "$f: $(wc -l < "$f")"; done   # 每个 ≤60
wc -l AGENTS.md.snippet                                          # ≤10

# 安装后自检：复制到技能目录，确认 templates/ 与 workflow.md 随包可用
cp -r skills/spec-workflow skills/drift-check skills/ai-dev-workflow ~/.claude/skills/
ls ~/.claude/skills/spec-workflow/templates/                     # 应列出 11 个模板
```

## 提交 issue / PR

- 报 bug：说明触发场景（什么需求、判了哪一档、期望与实际）
- 提改进：先说明它对应哪条设计红线，以及为什么现有机制不够

## 许可

贡献即同意以 MIT 许可发布。
