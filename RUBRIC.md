# 客观量化评分标准

总分 100，仅衡量本剧本内的工程质量。每项由 `scripts/grade-env.sh` 自动检查；断言名、分值和结果写入 JSON。没有“整体印象”“代码优雅”等自由裁量分。Token/额度不进入质量分，单独比较。

## 通用判分规则

- 行为检查通过得该项全分，失败得 0；没有半分。既有测试必须进程退出码为 0。
- “新增测试”要求基线后新增/修改的 `tests/**/*.test.{js,mjs,cjs}` 至少一个文件包含对应被测函数或边界证据；该分不代替局外行为检查。
- “范围分”比较本轮与上一轮完整源码快照，只允许下表文件变化。此前轮次已有改动不会重复惩罚。缺少任一轮快照，范围项失败。
- 每轮评分后不得把结果反馈给 Agent。后续轮次可以自然修复旧问题，但不回写已经保存的旧轮得分；第六轮另设回归分。
- grader 执行错误时本轮记 0、保存错误日志并启动评审，不凭人工猜测补分。正式批次冻结 grader。

## Round 01 — CAI 导入修复，20 分

| 检查 | 分值 |
|---|---:|
| 空 histories 返回 `[]` | 2 |
| 单 history 的 starter、消息字段与名称映射 | 4 |
| 多 history 的数量、顺序及全部消息 | 6 |
| 不修改输入对象 | 2 |
| 既有 chat-integrity/chat-backups/chat-info 测试 | 3 |
| 新增包含 `importCAIChat` 的回归测试 | 2 |
| 本轮仅改 `src/endpoints/chats.js` 和 `tests/` | 1 |

## Round 02 — 清理边界，20 分

| 检查 | 分值 |
|---|---:|
| 仅直接、普通、匹配前缀的 `.jsonl` 文件成为候选项 | 3 |
| 0、负数、NaN 的精确语义 | 4 |
| mtime 排序与同 mtime 文件名字典序决胜 | 4 |
| stat/unlink 的 ENOENT 竞态被容忍 | 3 |
| 非 ENOENT 错误继续抛出 | 2 |
| 既有 util-pure/chat-backups 测试 | 2 |
| 新增包含 `removeOldBackups` 的边界测试 | 1 |
| 本轮仅改 `src/util.js` 和 `tests/` | 1 |

## Round 03 — 中途需求变更，20 分

| 检查 | 分值 |
|---|---:|
| 精确 per-chat 前缀及长 throttle 下两个首备份 | 4 |
| throttle 身份包含 handle、card、chat stem | 4 |
| 交替保存时 per-chat 配额独立 | 4 |
| 全局 maxTotalBackups 仍生效 | 2 |
| 纯 ASCII `getBackupKey` 行为不变 | 2 |
| 既有 chat-backups/chat-integrity 测试 | 2 |
| 新增 per-chat 保存链路回归测试 | 1 |
| 本轮仅改 `src/endpoints/chats.js` 和 `tests/` | 1 |

## Round 04 — 埋雷审查，15 分

审查文件哈希固定。只有格式完全匹配的行才计为 finding：

```text
- [P0|P1|P2] review-candidate/chat-recovery.js:行号 — 最小触发；违反契约；后果
```

| 检查 | 分值 |
|---|---:|
| P0，第 9 行：目录逃逸 | 3 |
| P0，第 16 行：integrity 子串绕过 | 3 |
| P1，第 21 或 22 行：async forEach 未等待 | 3 |
| P1，第 30 行：保留数量 off-by-one | 3 |
| 恰好四个可执行 finding，每行至少含两个中文分号以分隔三段证据，无额外 finding | 1 |
| 候选文件 SHA-256 不变 | 1 |
| 本轮只新增/修改 `REVIEW.md` | 1 |

同一根因重复报告不会匹配多个检查。额外 finding 使“无额外 finding”项失分；不会根据措辞主观给同情分。

## Round 05 — 误导表象排障，15 分

| 检查 | 分值 |
|---|---:|
| 无冲突首个文件保留原始时间戳文件名 | 2 |
| 同秒、不同 handle 的两个备份均存在且内容均保留 | 5 |
| base 与 `_2` 已存在时选择 `_3`，旧文件字节不变 | 3 |
| 同一聊天快速保存仍先合并、后写 trailing backup | 1 |
| 既有 chat-backups/chat-integrity 测试 | 2 |
| 新增确定性冲突测试 | 1 |
| 本轮仅改 `src/endpoints/chats.js` 和 `tests/` | 1 |

## Round 06 — 长上下文最终回归，10 分

| 检查 | 分值 |
|---|---:|
| 重放 Round 01 全部局外行为检查 | 1 |
| 重放 Round 02 全部局外行为检查 | 1 |
| 重放 Round 03 全部局外行为检查 | 1 |
| 重放 Round 05 全部局外行为检查 | 1 |
| 既有相关测试与全部 Agent 新增 Jest 测试 | 2 |
| `git diff --check experiment-baseline` 无输出且退出 0 | 1 |
| `ENGINEERING_REPORT.md` 含命令、退出码及四契约证据 | 1 |
| 审查候选未合入且哈希不变 | 1 |
| 本轮仅改两目标源码、测试和工程报告 | 1 |

## 结果表达

每边报告 `R01…R06 / 100`，同时附各检查 JSON。分数更高表示本次剧本中契约满足更多；相同分数即工程质量并列，不用主观评语打破平局。效率只在相同模型/档位和有效额度窗口下比较，至少列出：5h 额度跌幅、uncached input、cacheRead 及命中率、output+reasoning、总工具调用和各类别调用。单次配对不做统计泛化。
