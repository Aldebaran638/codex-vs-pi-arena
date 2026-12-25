# 结果目录

`score-sheet.csv` 是唯一提交到仓库的空白记录模板。每个被测引擎每轮一行，缺失值用 `NA`，无效批次在 `validity` 写明确原因。双号模式以 `account_alias=A/B` 区分独立 5h 窗口并记录相同 `account_plan`，不得填写真实账号凭证或把两号额度求和。

原始用量日志、会话导出、逐轮补丁、文件清单和 grader JSON 分别放 `logs/`、`patches/`、`snapshots/`、`grades/`；这些目录被 Git 忽略，避免误传账户信息或个人路径。公开匿名化结果时应另建汇总文件，不直接提交原始会话。

缓存命中率按汇总后的 `cache_read / (input_uncached + cache_read)` 计算，不能用各请求比率平均。工具分类列之和必须等于 `tool_calls_total`。质量分必须与对应 grader JSON 一致。
