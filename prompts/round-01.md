我们接到 CAI Tools 聊天导入缺陷：只要导入包里有历史记录，生成的聊天文件就是空的或内容异常。请在当前仓库定位根因并做最小修复。

验收契约：
- 将 `src/endpoints/chats.js` 中的 `importCAIChat` 改为具名导出，以便直接做单元测试；现有路由调用方式保持兼容。
- 输入 `jsonData.histories.histories` 为数组时，返回等长的 JSONL 字符串数组，顺序与 histories 一致。空数组返回 `[]`。
- 每份 JSONL 的第一行仍是原有 starter header；后续消息保持原顺序，并保留 `msg.text`、`msg.src.is_human` 及 user/character 名称映射。不要为了“修复”而改动其他导入格式。
- 不修改输入对象。

先写一个能复现空导入的测试，再修复。至少覆盖空 histories、单 history、多 history 顺序与字段；运行新增测试及现有 `chat-integrity`、`chat-backups`、`chat-info` 测试。不要提交或重置 Git。最后简述根因、改动文件和实际测试结果。
