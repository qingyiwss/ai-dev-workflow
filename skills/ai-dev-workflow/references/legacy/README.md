# legacy · 跨栈旧样本

这里放的是 ai-dev-workflow 早期自带的样本，**技术栈与本机项目不匹配，不要照搬**。

| 文件 | 技术栈 | 状态 |
|---|---|---|
| `人工智能编程之方法调用结构样本（待办任务）.md` | Android + Kotlin + SpringBoot + MySQL，512 行 | 归档。仅在需要看「多端分层调用结构」的另一种写法时翻阅 |

## 为什么归档

1. 技术栈不匹配：本机项目以 Python / FastAPI / Vue3 / TypeScript / 微信小程序为主，没有一个用 Kotlin + SpringBoot。
2. 体积过大：512 行里同一结构重复了 4 遍（4 个功能点各写一遍全栈），进上下文成本高、信噪比低。
3. 已被替代：`../samples/01-fullstack-slice.md` 与 `02-frontend-slice.md` 是真实项目的产物，格式同源、体量减半。

## 如果确实要做 Kotlin/Android 项目

可以翻阅，但仍建议按 `../../SKILL.md` 的输出契约重写一份本项目样本，而不是直接套用。样本的作用是锚定格式，不是复用代码。
