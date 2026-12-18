# VS Code 配置总结与复测清单

2026-12-17 · Windows / MSYS2 UCRT64 / Anaconda / WSL2

这份记录按当天的终端输出和操作反馈整理。个人目录使用环境变量代替，项目路径以英文示例表示。配置片段用于比对，先备份再合并。它们不是本机配置文件的逐字备份。

## 当天完成了什么

| 环节 | 证据与结论 | 剩余验证 |
| --- | --- | --- |
| GCC 和 PATH | 原 PATH 下编译返回 1，隔离后返回 0。移除用户 PATH 中的 Anaconda 常驻目录后，独立构建打印 GCC_BUILD_OK | 没有直接追踪到被加载的具体 DLL |
| 任务系统 | Process 和 Shell 均成功。原工作区的 ld.exe 报错出现在输出路径，采用相对参数后构建恢复 | 多文件 C 和 C++ 需要单独测试 |
| 调试 | 项目目录改为英文 dtsz 后，GDB 18.1 命中 test.c 第 4 行断点 | 中文绝对路径问题已绕开，未证明所有目录均兼容 |
| 编码 | 936 下中文乱码。新 PowerShell 显示 65001，同一 EXE 输出中文正常 | 重启电脑后再抽测 |
| Python / Jupyter | base 下脚本与 Notebook 使用相同解释器，NumPy 2.4.6、Pandas 3.0.3。专用终端配置由用户反馈完成 | 新项目仍要选择对应的解释器和 Kernel |
| PyTorch | 独立 pytorch 环境运行 1024×1024 GPU 矩阵乘法并同步完成，结果在 cuda:0 | AI 项目中的 Notebook 需单独选择并验证 pytorch 内核 |
| Java | Temurin 25.0.5.1 编译和运行正常，中文可读。用户级 JAVA_HOME 已写入，当前终端两个文件检查均为 True | 新进程重新读取 JAVA_HOME 和 Java F5 |
| Git | Git for Windows 2.56.0 可读取 GitHub 公共仓库 HEAD，本地提交成功且工作区干净 | VS Code 源代码管理界面、远程写权限未验证 |
| Ubuntu | WSL2 镜像网络下两次 HTTPS 请求均返回 200。Ubuntu 24.04 中 GCC/G++ 13.3、Make 4.3、GDB 15.1 可启动；OpenMP 运行 4 个线程 | VS Code WSL 窗口与 Linux 调试断点待验 |

C 盘治理已按计划暂停。键盘输入错乱属于独立问题，未查明原因。

## 1. Windows C/C++ 工具链

- GCC 16.2.0、G++ 与 GDB 使用同一套 UCRT64。普通开发终端保留 `C:\msys64\ucrt64\bin`。
- 当天用户 PATH 中有 Anaconda 根目录、Library 下的 mingw-w64/bin、usr/bin、bin 及 Scripts。它们排在 UCRT64 前面，多个目录含同名 DLL。已改为按项目激活 Conda。不要手动删除同名 DLL。
- 只看 `gcc --version` 无法验证 cc1、汇编器和链接器。用一份完整小程序测试。只有 -1 时，向上寻找第一条具体错误。

构建任务改为 process，工作目录和文件名分开传入。仓库中的 templates/c-single/.vscode 给出完整示例。当天 F5 使用 `${defaultBuildTask}`，示例模板改为直接引用唯一任务名，避免选错任务。

```json
{
  "options": { "cwd": "${fileDirname}" },
  "args": ["-Wall", "-Wextra", "-g", "${fileBasename}", "-o", "${fileBasenameNoExtension}.exe"]
}
```

调试配置用 cppdbg、gdb，program 指向构建产物。命中断点后，按 F10 逐行运行，F5 继续，Shift+F5 停止。改动路径后重新编译。对于 main.c 和 list.c 组成的示例项目，使用 `gcc -Wall -Wextra -g main.c list.c -o app.exe`，再将调试目标对应到 app.exe。

## 2. VS Code 设置与中文输出

用户设置控制默认行为，项目的 .vscode/settings.json 可能覆盖同名用户设置。编辑器文件编码与终端代码页分开检查。曾有工作区指定 MSYS2 UCRT64，而用户设置选择了 PowerShell UTF-8。删除工作区的同名默认终端项并新建终端后，代码页为 65001。没有修改系统语言。

以下是当天 PowerShell 5.1 配置的最小复用版本。把自定义终端合并到现有 profiles 对象里，保留已有 PowerShell、CMD 和 Git Bash 等配置，避免重复键。若启动异常，切换回内置 PowerShell。

```json
{
  "files.encoding": "utf8",
  "terminal.integrated.profiles.windows": {
    "PowerShell UTF-8": {
      "path": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
      "args": [
        "-NoLogo", "-NoExit", "-Command",
        "chcp.com 65001 > $null; [Console]::InputEncoding = [Text.UTF8Encoding]::new($false); [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); $OutputEncoding = [Console]::InputEncoding"
      ]
    }
  },
  "terminal.integrated.defaultProfile.windows": "PowerShell UTF-8"
}
```

输入 `chcp.com` 后应看到 65001。PowerShell 5.1 读取无 BOM 的 UTF-8 配置可显式用 `Get-Content .\.vscode\settings.json -Raw -Encoding UTF8`。终端乱码和 GDB 对中文路径的处理需要分别测试。

## 3. Python、Jupyter 和 GPU

| 用途 | 环境 | 当天版本 |
| --- | --- | --- |
| 日常学习与数据分析 | Anaconda base | Python 3.14.6，pip 26.1.2 |
| PINN / 深度学习 | Conda pytorch | Python 3.14.8，PyTorch 2.14.1+cu126 |

在 Python 项目运行 Python: Select Interpreter。base 解释器通常位于 `%USERPROFILE%\anaconda3\python.exe`，AI 解释器位于 `%USERPROFILE%\anaconda3\envs\pytorch\python.exe`。Notebook 右上角另选 Kernel。在 Anaconda Prompt 中运行以下检查。若更改了安装位置，以 conda info --envs 为准。

```bat
conda info --envs
conda activate base
where python
python -m pip --version
python -c "import sys,numpy,pandas; print(sys.executable,numpy.__version__,pandas.__version__)"
```

本次 Python 测试工作区采用 CMD 类型的 Anaconda Prompt 并调用安装目录里的 Scripts/activate.bat。若该终端固定激活 base，切到 AI 项目时需同步改变目标环境。C 项目中如仍有自动激活，可仅在该工作区设置 `python-envs.terminal.autoActivationType` 为 `off`。不要用 base 中的 pip 给 pytorch 安装依赖。

在 AI 环境的终端先执行 `conda activate pytorch`，或在 Notebook 切换到该内核。运行以下 Python 验证代码。

```python
import sys
import torch

print(sys.executable, torch.__version__, torch.version.cuda)
if torch.cuda.is_available():
    x = torch.rand(1024, 1024, device="cuda")
    y = x @ x
    torch.cuda.synchronize()
    print(y.shape, y.device, torch.cuda.get_device_name(0))
else:
    print("CUDA unavailable")
```

实测设备为 RTX 4060 Laptop。nvidia-smi 显示驱动 610.91 和 CUDA UMD 13.3，torch.version.cuda 为 12.6。当前组合已完成实际计算，无需为对齐两个数字更换驱动。

## 4. Java、Git 与 WSL

Java 的 JDK 根目录为 D:\java，PATH 包含 D:\java\bin。用新的 PowerShell 会话执行以下只读检查。

```powershell
[Environment]::GetEnvironmentVariable('JAVA_HOME', 'User')
$env:JAVA_HOME
where.exe java
where.exe javac
git --version
git ls-remote https://github.com/git/git.git HEAD
```

本地 Git 通过本机代理访问公开仓库。代理关闭后若连接异常，先检查服务状态和 Git 配置来源。不要公开真实的 .gitconfig、登录信息、Cookie 或令牌。公共仓库可读并不证明具备写入权限。

WSL 原先在 NAT 下收到 localhost 警告且 HTTPS 超时。当天在 Windows 用户目录 .wslconfig 合并以下内容后重启了 WSL。该配置影响所有 WSL2 发行版。更改前先备份并保存 Linux 中的工作，执行 wsl --shutdown 会结束所有 WSL 实例。

```ini
[wsl2]
networkingMode=mirrored
autoProxy=true
dnsTunneling=true
```

在 Ubuntu 用以下命令复查，不输出 Cookie。OpenMP 测试应出现编号 0 到 3 的四条输出，顺序不限。

```bash
curl -sS -o /dev/null -w '%{http_code}\n' --max-time 20 https://github.com
cd ~/wsl_env_test && gcc -Wall -Wextra -g -fopenmp main.c -o main && OMP_NUM_THREADS=4 ./main
```

## 5. 下次报错时

1. 保存当前设置副本，记录所在项目、终端类型、运行命令与首条错误。一次只改变一个条件。
2. 用最小程序区分源代码、编译器、任务和调试器。先确认命令行有效，再验证 Ctrl+Shift+B 和 F5。
3. 比较用户与工作区设置。修改终端设置后关闭旧终端，新开会话测试。
4. 换项目后复查解释器、pip、Kernel 和 GPU。仅在确认缺包后安装到对应环境。
5. 重启电脑后抽测 C 断点、中文输出、Python 导入和 WSL 网络。出现回归时只恢复上一次改动的备份。

完整设备备份仍需在本机采集。此处没有导出全部扩展、真实 PATH、凭据或私有项目。
