继续上一轮工作区。备份清理还有一组边界缺陷，请只收紧 `src/util.js` 的 `removeOldBackups(directory, prefix, limit = null)` 及其必要测试，保留前几轮改动。

明确契约：
- 候选项仅是 `directory` 下名称以 `prefix` 开头、以 `.jsonl` 结尾的**直接普通文件**。同名前缀的目录、符号链接、其他扩展名都不计入配额，也不删除。
- `limit > 0` 时按 mtime 保留最新 N 个；mtime 相同则视文件名字典序较大者较新。`limit = 0` 删除全部候选项；`limit < 0` 或 `NaN` 表示不限制，不删除。`limit = null` 仍读取原有配置。
- stat 或 unlink 期间文件已不存在（`ENOENT`）是正常竞态，应跳过；其他错误必须继续抛出，不能伪装成功。
- 不改变函数参数列表，不改动无关备份策略。

请用临时目录写边界测试，至少覆盖文件类型过滤、0/负数/NaN、mtime 与同名时间并列、ENOENT 竞态和非 ENOENT 错误。运行新增测试及相关既有测试。不要提交或重置 Git。最后列出你实际验证过的边界。
