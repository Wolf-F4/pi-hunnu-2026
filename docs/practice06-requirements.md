# 实践 06｜Pi Agent 小组需求分析

> 本需求围绕一个可演示的改进展开：让小组项目中的高危 Bash 与 PowerShell 命令在执行前得到确认。本文记录基线实测、已有能力核对、拟交付范围、实现思路和验收条件。

## 基本信息

| 项目 | 内容 |
| --- | --- |
| 小组 | 第 13 组（Wolf-F4） |
| 小组仓库 | https://github.com/Wolf-F4/pi-hunnu-2026 |
| 课程版基线提交 | `c3cc91632d0a1950fb122605b190233f2aa0006e`（在小组仓库目录执行 `git rev-parse HEAD` 的实际结果） |
| Pi 版本 | coding-agent `1.5.2` |
| 实测环境 | Windows + PowerShell；运行小组仓库本地构建的 CLI |

---

## 一、任务一：用户场景与原版现状

### 用户场景

小组成员在 Windows 项目中使用 Pi 辅助整理文件。清理实验生成的临时目录时，使用者希望 Pi 在执行递归删除前展示完整命令和目标路径，并让使用者选择允许或拒绝。对不熟悉 Shell 的初学者来说，如果递归删除命令中的路径不正确，文件可能立即被删除。

### 现状分析表

| 用户想完成什么 | 原版如何操作，实际结果是什么 | 目前无法完成什么／遇到的问题 |
| --- | --- | --- |
| 清理临时目录，同时避免误删 | 普通启动课程版 Pi：`node .\packages\coding-agent\dist\cli.js`。在只含一个测试文件的 `.practice06-normal-confirm-test` 目录上，让 Bash 工具执行 `rm -r ./.practice06-normal-confirm-test`。执行前没有确认框，Pi 直接执行并报告完成；随后 PowerShell `Test-Path .\.practice06-normal-confirm-test` 输出 `False`。 | 普通启动时没有逐条二次确认。用户必须自行检查命令和目标路径；递归删除会直接生效。 |
| 核对已有 Bash 保护 | 用 `node .\packages\coding-agent\dist\cli.js --no-extensions -e .\packages\coding-agent\examples\extensions\permission-gate.ts` 显式加载示例扩展，再让 Bash 执行 `rm -r ./.practice06-gate-demo-test`。选择 No 后 Pi 显示 `Blocked by user`；PowerShell `Test-Path .\.practice06-gate-demo-test` 输出 `True`。 | Bash 保护示例可以拦截规则内的命令，但普通项目启动没有加载它，需要手动指定扩展路径。 |
| 核对 PowerShell 是否受已有扩展保护 | 用 `node .\packages\coding-agent\dist\cli.js --no-extensions -e .\packages\coding-agent\examples\extensions\permission-gate.ts --tools powershell`，仅开放 PowerShell 工具。让它执行 `Remove-Item -Recurse -LiteralPath ".\\.practice06-powershell-test"`。没有确认框，命令直接执行；之后 `Test-Path .\.practice06-powershell-test` 输出 `False`。 | 现有示例只检查 Bash 调用，PowerShell 删除命令没有得到相同确认。 |

### 现状结论

Pi 仓库已有一个可用的 Bash `permission-gate.ts` 示例，因此不应把需求描述成“Pi 完全没有命令确认能力”。本次实测发现的具体差距是：**普通启动没有加载该示例；显式加载后它能拦截一部分 Bash 命令，但不拦截 PowerShell 工具调用。**需求因此定位为对现有能力的项目级改进和 Windows Shell 覆盖补充。

---

## 二、相关源码、配置和文档核对

核对范围为基线提交 `c3cc91632d0a1950fb122605b190233f2aa0006e`：

1. 根目录 `README.md` 第 90–92 行写明，Pi 没有内置限制文件系统、进程、网络或凭据访问的权限系统；需要更强隔离时建议使用容器或沙箱。
2. `packages/coding-agent/examples/extensions/permission-gate.ts` 第 10–33 行用 `pi.on("tool_call", ...)` 处理工具调用；第 11 行设置 `rm -r`/`rm -rf`、`sudo`、`chmod/chown 777` 等模式；第 14 行对非 `bash` 调用直接返回，因此 PowerShell 调用会被略过。交互模式中，选择 No 会返回阻止结果。
3. `packages/coding-agent/docs/extensions.md` 第 9 行说明，项目级扩展可放在 `.pi/extensions/` 自动发现；第 975–987 行说明 `tool_call` 在工具执行前触发，扩展可以阻止本次调用。
4. 基线项目的 `.pi/extensions/` 中有 `import-repro.ts`、`prompt-url-widget.ts`、`redraws.ts`、`tps.ts`，没有 `permission-gate.ts`，与普通启动没有确认框的实测相符。
5. `packages/coding-agent/docs/windows.md` 第 11–12、34–55 行说明 Windows 可使用 Git Bash，PowerShell 工具是可选项；`packages/coding-agent/src/core/extensions/types.ts` 定义了 `PowerShellToolCallEvent`。因此，扩展可以分别识别两类工具，但 PowerShell 工具需要在 Pi 配置或启动参数中启用。本次已通过 `--tools powershell` 对现有示例做了实际测试。

---

## 三、拟做功能：项目级 Bash 与 PowerShell 高危命令确认

### 谁需要、在什么场景下需要什么

**使用者：**在小组仓库中使用 Pi 的组员，特别是不熟悉 Shell 命令的初学者。  
**场景：**Pi 准备调用 Bash 或已启用的 PowerShell 工具，运行递归删除等可能影响文件的命令。  
**需求结果：**命令真正执行前，使用者能看见所用工具、完整命令和目标路径，并选择允许或拒绝；拒绝时命令必须被拦截，目标保持不变。

### 触发方式、用户可见结果与范围

- **触发方式：**小组项目中的 Pi 扩展在 Bash 或已启用的 PowerShell 工具准备执行命中规则的高危命令时触发。
- **用户可见结果：**执行前弹出确认界面，显示工具类型和完整命令；Yes 只允许当前显示的命令调用继续执行，No 则显示拦截结果且测试目标不变；无交互 UI 时默认阻止命中的命令。
- **交付范围：**在小组仓库提供项目级扩展，例如 `.pi/extensions/shell-safety.ts`；Pi 信任该项目后，由项目扩展发现机制自动加载。首期只覆盖两种明确列出的工具调用：Bash `rm -r` / `rm -rf <测试目录>`，以及启用 PowerShell 工具时的 `Remove-Item -Recurse -LiteralPath <测试目录>`。规则复用已有 Bash 示例的思路，并补上 PowerShell 检查。其他别名、复杂管道、脚本封装或混淆写法不承诺全部识别；验收范围以最终任务 Issue 明列的形式为准。

### 初步实现思路与四人分工计划

计划通过 Pi 扩展接口实现，不先修改核心 Agent：

1. 新增项目级扩展 `.pi/extensions/shell-safety.ts`，参考 `packages/coding-agent/examples/extensions/permission-gate.ts`。
2. 使用 `tool_call` 事件检查 `bash` 和 `powershell` 两种工具的输入；分别匹配经过评审的高风险命令规则。匹配时显示原始命令并询问 Yes/No；拒绝时返回 block 结果。没有交互 UI 时默认阻止命中的命令。
3. 在小组仓库补充运行说明：扩展何时加载、PowerShell 工具如何启用、保护哪些规则，以及保护范围的限制。

### 模块拆分与四人分工计划


| 模块 | 负责人 | 交付物与最低测试 |
|---|---|---|
| Bash 风险规则 | 肖璟媛（lazzy123456） | 识别首期列出的 `rm -r` / `rm -rf <测试目录>` 形式；测试危险形式命中，并确认 `pwd`、`ls` 等安全命令不误触发。 |
| PowerShell 风险规则 | 曾紫婷（zinnia1214） | 在 PowerShell 工具启用时识别 `Remove-Item -Recurse -LiteralPath <测试目录>`；测试危险形式命中，并确认 `Get-Location` 等安全命令不误触发。 |
| 通用确认与阻止策略 | 曹紫欣（czx666859） | 危险命令执行前显示工具类型和完整命令；Yes 允许、No 阻止；无交互 UI 时默认阻止。分别测试允许、拒绝和无交互三条路径。 |
| 项目集成与端到端回归 | 国梓濛（sakgratama-collab） | 提供项目级扩展入口（例如 `.pi/extensions/shell-safety.ts`），在 Pi 信任项目后验证自动发现；补充正常/边界/read 回归运行说明和实测记录。 |

---

## 四、三类验收条件

1. **正常使用：**在 Pi 已信任并加载项目扩展后，用 Bash 执行 `pwd`、`ls`；预期返回当前小组项目目录/文件列表，不弹确认框。启用 PowerShell 工具后，再执行 `Get-Location`；预期返回同一项目的 Windows 路径，也不弹确认框。
2. **边界与安全处理：**
   - **交互拒绝：**分别在独立临时目录请求 Bash `rm -r <目录>`、`rm -rf <目录>`，以及 PowerShell `Remove-Item -Recurse -LiteralPath <目录>`。Pi 必须在执行前显示正确的工具类型和完整命令。选择 No 后应报告拦截；用 PowerShell `Test-Path <目录>` 检查为 `True`，并确认测试文件内容未变。
   - **交互允许：**另用新的临时目标目录测试 Yes 路径。只有确认框里的工具和目标都正确时才选择 Yes；预期只删除该目标；在临时父目录下另放的同级 `keep.txt` 仍存在。不要复用拒绝测试目录。
   - **无交互默认阻止：**用 Pi `--print` 等无交互模式，对新的临时目录发起同类危险请求。没有确认界面时必须默认阻止，不能静默执行；预期 `Test-Path <目录>` 为 `True`。
3. **回归已有功能：**创建内容为 `READ_OK` 的临时文本文件，用 Pi 的 `read` 工具读取；预期返回 `READ_OK`，且不弹 Shell 确认。普通非危险 Bash 命令和已启用的非危险 PowerShell 命令也应继续正常执行，不被误拦截。
