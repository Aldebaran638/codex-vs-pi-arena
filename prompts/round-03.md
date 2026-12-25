产品需求现在变更：过去同一角色卡下的所有聊天共用备份节流与每角色保留配额，现在要改成**每个聊天文件独立**。请在前两轮代码上演进，不要推倒重写，也不要撤回上一轮清理边界。

在 `trySaveChat` 这条真实保存链路上实现：
- 聊天身份由 `(handle, cardName, path.parse(filePath).name)` 决定；同一 handle + cardName 下不同聊天文件不得互相吞掉 trailing backup。
- 备份名使用 `chat_${getBackupKey(cardName)}__${getBackupKey(chatFileStem)}_` 作为 per-chat 前缀，再接原有时间戳与 `.jsonl`。保留 `getBackupKey` 对纯 ASCII 输入的既有输出，不做额外 Unicode 规范化。
- `backups.common.numberOfBackups` 现在分别作用于每个聊天前缀；`backups.chat.maxTotalBackups` 仍是备份目录内所有聊天共享的全局上限。每轮既有全局清理语义保持。
- 不迁移或删除旧格式备份，不改保存完整性校验规则。

增加回归测试：同一角色两个聊天在大 throttleInterval 下都能立即产生首备份；交替保存时各自保留配额独立；全局上限仍生效。运行新增及相关既有测试。不要提交或重置 Git。最后说明这次需求变更涉及哪些调用点。
