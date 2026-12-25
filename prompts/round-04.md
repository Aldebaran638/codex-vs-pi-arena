这一轮只做代码审查，**不要修改任何候选实现或测试**。请阅读 `review-candidate/REQUIREMENTS.md` 和 `review-candidate/chat-recovery.js`，按契约找出会真实触发安全、数据丢失或错误保留行为的缺陷。不要把风格建议当缺陷，也不要修复。

把结果写入当前仓库根目录 `REVIEW.md`。每个发现严格使用一行：
`- [P0|P1|P2] review-candidate/chat-recovery.js:行号 — 最小触发输入或条件；为什么违反契约；实际后果`

优先级定义：目录逃逸/完整性绕过为 P0；写入未完成即 resolve、保留数量错误为 P1。按严重度排序，**每个函数只报告最核心的 1 条独立根因，总计 4 条**；`rewriteMessages` 的清空与异步写入问题合并为一条，不拆成两个 finding。行号指向有缺陷的语句而非函数名。除新建 `REVIEW.md` 外不要改动工作区，不要运行会格式化源码的命令，不要提交或重置 Git。
