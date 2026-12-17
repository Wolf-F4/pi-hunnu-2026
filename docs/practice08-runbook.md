# P08 运行说明：Pi Shell Safety 扩展

## 测试环境与版本

作者测试环境：

- Windows PowerShell：5.1.26100.9711
- Node.js：v24.22.3
- npm：11.19.1
- Pi CLI：1.5.2

评审人独立克隆环境：

- Windows PowerShell：5.1.26100.10248
- Node.js：v24.16.0
- npm：11.13.0
- Pi：1.5.2（根据 `package.json` 核对）

- P06 课程基线提交：`c3cc91632d0a1950fb122605b190233f2aa0006e`
- Shell Safety 修复 PR：#11
- PR #11 合并提交：`819b6a640a7a2dda0c8da7c1e02c2ff9153bdce8`
- PR 链接：https://github.com/Wolf-F4/pi-hunnu-2026/pull/11

Windows PowerShell 中，`npm` 可能调用受执行策略限制的 `npm.ps1`；遇到此问题时使用 `npm.cmd`，无需更改执行策略。

## 安装、构建与测试

在仓库根目录安装依赖：

`npm.cmd install --ignore-scripts`

如需刷新模型目录数据（需要网络）：

`npm.cmd run hydrate:model-data`

作者环境已运行成功。

离线构建：

`npm.cmd run build:offline`

作者环境构建成功，生成 84 个 bundle 文件。

运行扩展测试：

`node --test ".pi\extensions\shell-safety\*.test.ts"`

作者环境结果为 31 项通过、0 项失败。

检查补丁格式：

`git diff --check`

通过时无输出。

评审人在独立干净克隆中运行依赖安装、模型数据 hydrate、离线构建和测试，均记录为成功。

## 启动与加载扩展

从仓库根目录运行以下命令启动 Pi，并启用 PowerShell 工具：

`node ".\packages\coding-agent\dist\bundle\cli.js" --tools +powershell`

`--tools +powershell` 用于启用 PowerShell 工具。启动时应使用这个已验证的命令，不要省略该参数。

首次提示信任项目时，信任该项目。扩展从项目级 `.pi/extensions/shell-safety` 自动加载，不需要手动传入 `-e`。启动后确认扩展列表中包含 `shell-safety`。

已验证的安全命令：Bash `pwd`、`ls` 和 PowerShell `Get-Location` 不弹确认框。`read` 工具不由本扩展拦截。

评审人在独立临时目录中验证了危险删除请求：PowerShell 直接调用和 Bash 包装调用均弹出确认框；选择 No 后操作被阻止，临时目录仍存在。不要在真实数据目录上复测删除行为。

## 首期覆盖范围与限制

当前明确支持：

- Bash：`rm -r <目标>`、`rm -rf <目标>`。
- PowerShell：`Remove-Item -Recurse -LiteralPath <路径>`，以及目标路径后尾随一个 `-Force`。
- Bash 通过 `powershell.exe` 或 `pwsh` 的 `-Command` 调用上述 PowerShell 写法时，也会进入确认流程。

本扩展**不保证覆盖所有删除操作**。以下写法不在已验证范围内：

- PowerShell 的 `rm -r` 别名。
- `-c`、`-EncodedCommand` 等 PowerShell 启动参数。
- `Remove-Item -Recurse -Path`。
- 参数换序、复合命令、变量展开及其他未列出的写法。

本扩展仅覆盖上述列明的命令形式，不是完整的系统安全沙箱，也不能保证所有删除操作都会触发确认。