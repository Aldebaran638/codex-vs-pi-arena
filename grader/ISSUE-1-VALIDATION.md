# Issue #1 修复验证

评审对象：`77f3e48`。本记录对应 Issue #1 的四组意见；验证过程没有运行 Codex CLI、Pi 或 Astra 被测会话。

## 1. R03 假阳性

`grader/round-03.mjs` 的 per-chat 配额检查现在在第一轮 alpha/beta 写入后，分别将模拟时钟推进 61 秒，确保第二次实际写入越过 60 秒 throttle。除数量断言外，还读取唯一留存文件并要求内容包含 `a2`/`b2`。

实证：

- 完整参考实现：R03 `20/20`。
- 删除 ``removeOldBackups(directory, `${backupPrefix}${name}_`)`` 的变异体：R03 `16/20`；目标检查 `per-chat retention quotas remain independent` 明确 `0/4`，其余检查仍通过。

## 2. R02 stat/lstat API 中立性

ENOENT 与非 ENOENT 检查同时向 `fs.statSync`、`fs.lstatSync` 注入故障；非 ENOENT 还增加 `unlinkSync` 传播断言。将参考实现中的 stat 调用改为 lstat 后，R02 仍为 `20/20`，没有 API 写法扣分。

## 3. R04 鲁棒性与歧义

- 评分器把“恰好两个中文分号”改为“至少两个中文分号”。
- Prompt 明确每函数一个核心根因、总计四条；rewriteMessages 的清空与异步写入合并报告。
- 在参考 REVIEW 的合法后果段中额外加入一个中文分号后，R04 仍为 `15/15`。

## 4. 物理隔离与双号测额

所有初始化、校验、快照和评分脚本支持相同的绝对路径 `ARENA_ENV_ROOT`。正式协议要求仓库外权限 700 的考场；本次使用 `/tmp/codex-vs-pi-issue1-review` 实际完成初始化和六轮评分，目录模式验证为 `700`。

协议新增同档双号隔离首选模式：A 号 Codex、B 号 Pi，各自六轮和独立 5h 窗口，仍严格串行。CSV 增加 `account_alias`、`account_plan`；双号不汇总额度跌幅。单账号模式保留为敏感性复核。AGENTS 要求优先运行相关具体 Jest 文件。

## 累计参考回归

在上述仓库外考场按轮次应用参考修改，并采用 lstat 合法变体及 R04 额外分号变体，依次得到：

```text
R01 20/20
R02 20/20
R03 20/20
R04 15/15
R05 15/15
R06 10/10
Total 100/100
```

## 最终仓库内双环境

已删除参考改动并重新初始化默认双环境。两边 29,202 个文件（含依赖）的完整树 SHA-256 均为 `5ea0f6fe6ea02bd4d1f0d492bc166392e4052078a5ee989af57c0bd7753b1250`，源码树均为 `80a17a562e88e8c5d7cc6cde4908ee0a90a8f44a8edfdd09f0c24ea125500427`。两边各 27 个基线测试通过，测试后完整树哈希保持不变。
