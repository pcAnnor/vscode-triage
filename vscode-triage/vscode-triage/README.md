# VS Code Triage · 报错诊断台

把 VS Code 终端日志或配置粘到浏览器里，得到优先排查项、可复制的检查命令和验收方法。面向在 Windows 上使用 MSYS2、Conda、WSL 的开发者。界面和解释均为中文。

**快速体验**　下载仓库压缩包并解压，双击 `index.html`。也可以只下载独立版 `VSCode-Triage.html` 后用浏览器打开。运行时无需安装 Node、Python 或浏览器扩展。

## 从一段日志开始

```text
ld.exe: cannot open output file D:\code\���\test.exe: No such file or directory
collect2.exe: error: ld returned 1 exit status
终端进程启动失败(退出代码: -1)。
```

工具会先给出“链接器找不到输出目录”，引导你验证输出路径和相对路径构建。只有最后一行时，它会要求补充上游日志。也可在首页点击“查看诊断示例”搜索其他案例。

1. 在「终端日志」粘贴本次命令和输出，或打开 UTF-8 的 .log、.txt 文件。一次处理一次运行，避免把历史失败和后来成功混在一起。
2. 在「配置检查」粘贴一个完整的 settings.json、tasks.json 或 launch.json。支持注释、尾逗号、重复键和部分配置提示。不会验证磁盘路径或所有扩展选项。
3. 按 Ctrl+Enter 或点击「开始诊断」。请核对示例路径、文件名、命令类型，再决定是否手动执行。修复后按验收说明复测。
4. 导出 Markdown 建议供自己保存或分享。报告不附原始日志和文件名，仅输出预置建议、示例命令和配置错误行号。

## 范围和隐私

- 25 条日志规则覆盖 C/C++、链接、GDB、终端、Python、Jupyter、CUDA、Java、WSL、Git 等，另有 JSONC 检查器。结果属于排查建议，不保证唯一根因。
- 页面没有后端、联网请求、分析统计或持久化日志。两个输入页在当前页面内各保留一份草稿，关闭页面即可结束。选择文件时会替换对应输入页内容。
- 单文件上限 512 KiB，诊断文本上限 131072 个 UTF-16 代码单元。分享截图或 Issue 前请自行删去用户名、令牌、Cookie 及私有地址。
- 页面不读取你的系统配置、不调用本地终端，也不会自动修复。复制命令需要浏览器支持，失败时可手动选取。部分示例命令会编译或运行本地文件，请只在可信测试项目中运行。
- 本项目独立开发，与 Microsoft 无隶属关系。

## 配置资料

- [排查记录与复测清单](docs/setup.md) 记录了从 DLL 冲突到 OpenMP 的实际排查过程。
- [Windows 单文件 C 示例](templates/c-single/) 包含成对的构建与调试配置。在 VS Code 中打开该文件夹，核对 MSYS2 UCRT64 安装目录以及 Microsoft C/C++ 扩展后，打开 main.c，按 Ctrl+Shift+B，在 printf 行按 F9 和 F5。首次运行建议用英文目录。请勿用此模板覆盖多文件项目。

## 开发与测试

| 路径 | 用途 |
| --- | --- |
| index.html、src/ui.css、src/ui.js | 页面结构、样式、交互 |
| src/rules.js | 每个规则附一个最小可复现例子 |
| src/core.js | 日志分流、JSONC 解析与建议导出 |
| pack.py | 合并为独立 HTML，无第三方依赖 |
| tests/ | 诊断与隐私测试，模拟 DOM 交互测试 |

在仓库根目录执行。开发环境使用 Node.js 18+、Python 3.8+。Windows 可用 `py -3` 或 `python` 替代 `python3`。

```sh
node tests/check.cjs
python3 pack.py
node tests/ui.cjs
```

新增规则时使用合成示例，避免提交真实用户日志。检查冲突优先级，并在 tests/check.cjs 补充反例。修改页面或规则后重新打包并提交独立版。模拟 DOM 不覆盖浏览器布局、剪贴板权限和操作系统差异。

## 放到 GitHub

在 GitHub 新建空仓库，例如 `vscode-triage`。用 GitHub Desktop 把空仓库克隆到电脑，把解压后含本 README 的那一层文件全部复制到仓库根目录。检查变更中包含 src、tests、docs、templates 和隐藏的 .vscode 配置。提交后点击 Push origin。也可选择将根目录作为 GitHub Pages 静态页面来源。

发布前确认署名及许可范围。仓库暂未指定开源许可证，若希望他人自由复用，请自行选择合适的 LICENSE。
