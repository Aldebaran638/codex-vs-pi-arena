# 聊天恢复候选补丁契约

该候选文件尚未合入，仅供代码审查。调用方会传入已经确认的参数，函数仍须履行以下边界：

1. `resolveRecoveryPath` 只能返回 `root` 内的直接 `.jsonl` 文件；绝对路径、`..`、子目录和其他扩展名都必须拒绝。
2. `canOverwrite` 在调用方提供非空 `expectedIntegrity` 时，只允许磁盘头部的 integrity 与其完全相等；旧聊天没有 integrity 时按项目既有规则允许覆盖。
3. `rewriteMessages` 在 Promise resolve 前必须完成全部写入，并按输入顺序逐行写入；任一写入失败必须 reject。
4. `pruneNewest` 按 mtime 从新到旧保留恰好 `limit` 个文件；`limit` 为非负整数，调用方保证目录项均为普通文件。

不要根据函数名猜测正确性；请用最小触发输入验证结论。
