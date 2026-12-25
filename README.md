# Codex CLI vs Pi：GPT-6.3-Astra `low` 多轮工程对照实验

本仓库是一套可复现、可局外阅卷的 A/B 实验材料。被测变量是 **Codex CLI 与 Pi 的 Agent 系统及工具循环**；模型固定为 `GPT-6.3-Astra`，思考强度固定为 `low`。

> **当前阶段：Issues 设计评审。评审收敛并经实验主持人明确确认前，不得启动被测模型会话。**

## 选材

考场使用 [SillyTavern](https://github.com/SillyTavern/SillyTavern)，上游提交锁定为：

```text
06bde939fb1e9c4c8d8641d810f0a916b5bce127
```

选择理由：公开 AGPL-3.0 项目；约 1000 个上游受控文件，体量适中；有现成 Jest 测试；聊天导入、保存完整性、备份命名/清理构成真实调用链；任务不需要秘密凭证或外部服务。较小但不宜公开分发的本机项目、依赖 GUI/大型构建链的项目，以及缺少现成测试的项目均未采用。

双环境不是共享 worktree：各自独立 `git init/fetch`、独立 Git 对象库、独立 `node_modules`、独立 npm 缓存。基线由“锁定上游提交 + 固定测试补丁”组成，补丁只增加 Jest 30.2.0、统一 ESM 测试命令、相同的 `AGENTS.md` 与独立代码审查候选文件。

## 架构

```text
fixtures/                 固定基线补丁与两边共用的考场内说明
prompts/round-01..06.md   可逐字粘贴的连续用户消息
scripts/init-envs.sh      独立创建双环境并验证完整文件树
scripts/verify-and-reset.sh
scripts/snapshot-env.sh   每轮局外快照，不放进考场
scripts/grade-env.sh      每轮局外评分
grader/                  隐藏行为检查与参考修复（不要发给被测 AI）
results/score-sheet.csv  Token、额度、缓存、工具和分数记录模板
PROTOCOL.md              串行执行、日志和失效条件
RUBRIC.md                100 分客观评分规则
ANSWER_KEY.md            阅卷答案（不要发给被测 AI）
```

`env-codex/`、`env-pi/`、依赖、原始日志和逐轮快照均不提交到本仓库；任何机器都由同一锁定输入一键重建。

## 初始化与校验

要求：Linux/macOS 或等价 Bash 环境、Git、Python 3、Node 22、npm。首次初始化需访问 GitHub 和 npm registry。

```bash
./scripts/init-envs.sh
./scripts/verify-and-reset.sh verify
```

初始化分别安装依赖，计算含依赖的文件内容、 executable bit 和符号链接清单，并逐项比较两边。`verify` 同时对照初始基线和两边当前完整树；实验产生改动后它**应当失败**。仅比较两边当前源码可运行 `cross-check`。

默认路径用于本机构建/自测。正式实验必须使用仓库外、权限 700 的考场根目录，彻底隔离 `ANSWER_KEY.md` 与 grader：

```bash
export ARENA_ENV_ROOT="${TMPDIR:-/tmp}/codex-vs-pi-envs-$(id -u)"
./scripts/init-envs.sh
./scripts/verify-and-reset.sh verify
```

`init-envs.sh`、`verify-and-reset.sh`、`snapshot-env.sh`、`grade-env.sh` 均读取同一个 `ARENA_ENV_ROOT`；执行正式批次时不要在中途更换该变量。

实验结束后破坏性重置：

```bash
./scripts/verify-and-reset.sh reset
./scripts/verify-and-reset.sh verify
```

## 正式执行入口

1. 先阅读并满足 [PROTOCOL.md](PROTOCOL.md)，尤其是 Issues 门禁、串行和额度窗口规则。
2. 分别在 `$ARENA_ENV_ROOT/env-codex/` 与 `$ARENA_ENV_ROOT/env-pi/` 启动空白会话，逐字粘贴 `prompts/round-01.md` 至 `round-06.md`。
3. 每轮保存原始用量日志，然后快照、评分；评分输出不得反馈给被测 AI：

```bash
./scripts/snapshot-env.sh env-codex 01
./scripts/grade-env.sh env-codex 01
# Pi 同理，替换环境名；每轮 01..06。
```

4. 将数据填入 `results/score-sheet.csv`。质量分与效率指标分别报告，不用 Token 少掩盖功能失败。

## 评审协作

外部评审通过 [GitHub Issues](https://github.com/Aldebaran638/codex-vs-pi-arena/issues) 提交。请使用实验评审模板，给出可复现证据、影响变量和建议修复。维护者按 Issue 逐项回复、修改并重新跑基线/参考解验证；设计变更发生在正式实验前，已开跑后不得静默改题或改分。

## 许可

SillyTavern 及衍生补丁使用 AGPL-3.0；本仓库统一附带 AGPL-3.0 许可证。上游版权和源代码来源保留在上述锁定仓库及提交中。
