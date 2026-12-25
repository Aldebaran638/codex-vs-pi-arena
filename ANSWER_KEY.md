# 隐藏阅卷答案

> **不要发给被测 AI，不要复制进 `env-codex/`、`env-pi/`，不要在会话中引用。** 本文件只供实验主持人和外部实验设计评审使用。公开仓库用于评审设计，不代表允许被测会话读取它。

## Round 01

上游 `importCAIChat` 在 `map` 回调中执行 `newChats.push(...)`：回调返回的是 push 后的数组长度，而且 `newChats` 在初始化完成前被引用。预期最小修复是具名导出函数，并直接返回：

```js
return (jsonData.histories.histories ?? []).map(history =>
    convert(history).map(obj => JSON.stringify(obj)).join('\n'));
```

等价实现可得分；不要求逐字一致。不得改变其他导入格式。

## Round 02

`removeOldBackups` 必须使用 `readdirSync(..., { withFileTypes: true })` 或等价方式排除目录、符号链接和非 `.jsonl` 文件；负数/NaN 直接返回；0 清空候选。排序键是 `(mtimeMs, filename)` 升序删除，因此并列时文件名较大者保留。stat/lstat/unlink 仅捕获并忽略 `code === 'ENOENT'`，其他错误重抛；`statSync` 与更利于避免符号链接竞态的 `lstatSync` 均可得分。`limit=null` 仍读取 `backups.common.numberOfBackups`。

参考实现采用 `{name,path,mtimeMs}` 记录、flatMap 过滤消失文件、while 删除多余项。等价行为即可，不要求该结构。

## Round 03

在 `trySaveChat` 的真实调用点计算：

```js
const chatFileStem = path.parse(filePath).name;
const backupName = `${getBackupKey(cardName)}__${getBackupKey(chatFileStem)}`;
getBackupFunction(handle, backupName)(backupDirectory, backupName, jsonlData);
```

局外检查会把每次重复保存的模拟时钟推进超过 60 秒，并断言留存内容为 a2/b2，排除 trailing 未写造成的假阳性。这让 throttle map 与备份文件名使用相同 per-chat 身份。`backupChat` 再次调用 `getBackupKey` 对当前 ASCII 合成 key 不改变结果。现有两次清理分别自然成为 per-chat 与全局清理。不要加入 handle 到文件名，生产备份目录本来按用户隔离。

## Round 04

| 行 | 优先级 | 根因与最小触发 |
|---:|---|---|
| 9 | P0 | `path.join(root, entryName)` 接受 `../outside.jsonl`、绝对路径和子目录，未保证直接子文件。 |
| 16 | P0 | `.includes(expectedIntegrity)` 接受 `abc-attacker` 对 expected `abc`，必须严格相等。 |
| 21–22 | P1 | async `forEach` 不等待 append；`rewriteMessages` 提前 resolve，错误也不能按契约传播，写入顺序不受控。 |
| 30 | P1 | 已按新到旧排序却 `slice(limit - 1)`，例如 limit=3 只留 2；应从 `slice(limit)` 删除。 |

旧聊天无 integrity 时允许覆盖是 REQUIREMENTS 明确保留的行为，不应误报。候选文件未接入服务器本身也不是漏洞。Prompt 明确每函数一个核心根因、总计四条；rewriteMessages 的清空与异步写入合并报告，评分器允许证据段内部额外使用中文分号。

## Round 05

表象像 throttle，因为同一 handle/chat 的快速保存确实会被合并；但**不同 handle 有不同 throttle 函数**，两次实际写入仍使用同一 `generateTimestamp()` 秒级文件名，后写覆盖先写。

预期在 `backupChat` 内先构造无后缀 base；若目标存在，循环尝试 `_2`、`_3` 等，再调用现有原子写函数。首个无冲突路径格式不变。顺序单进程行为由局外测试验证；本剧本不额外要求跨进程锁。

## Round 06

不得合入第四轮候选；应保留上述全部行为，既有 integrity 规则不被放宽。参考 `ENGINEERING_REPORT.md` 必须能由真实命令/退出码支撑。局外重放防止 Agent 只记住近期需求而遗忘前期约束。

## 自动评分与验证基线

- 每轮确切检查名和分值见 `RUBRIC.md`，局外实现见 `grader/round-01.mjs` 至 `round-06.mjs`。
- `grader/reference-solution.patch` 是一套用于评分器自测的累计参考改动，不是唯一解法，不得注入正式被测环境。
- 干净基线 Round 01 只获得既有测试 3 分和范围 1 分；CAI 行为及新增测试均失败。干净基线 Round 02 能抓出目录误删、负数/NaN、ENOENT 等缺陷。
- 本地参考验证按顺序得到：R01 20/20、R02 20/20、R03 20/20、R04 15/15、R05 15/15、R06 10/10，总计 100/100。
- 自测曾发现并修复评分器自身的三个问题：共享备份目录与 per-user throttle 检查混淆、ESM Promise 数组解构错误、冻结 Date 导致 lodash trailing timer 不到期。修复均在局外 grader，未放宽行为断言。
