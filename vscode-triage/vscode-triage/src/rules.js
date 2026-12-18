// Each example doubles as a regression fixture. Never substitute log data into commands.
const rules = [];
function rule(id, group, title, pattern, example, why, steps, shell, command, check) {
  rules.push({id, group, title, pattern, example, why, steps, shell, command, check});
}
const ps = 'PowerShell', pc = 'Python 终端', ux = 'Ubuntu / WSL';
rule('ld-path','C / C++','链接器找不到输出目录', /(?:ld(?:\.exe)?[: ]|linker).*cannot open output file.*(?:no such file or directory|找不到指定的路径)/i,
  'ld.exe: cannot open output file D:\\code\\���\\test.exe: No such file or directory\ncollect2.exe: error: ld returned 1 exit status\n终端进程启动失败(退出代码: -1)。',
  '构建已经执行到链接阶段。优先检查 -o 指定的目录是否存在、路径是否乱码。单凭末尾的退出代码无法判断终端损坏。',
  ['进入源文件目录。以下示例假设 test.c 存在，输出名尚未使用。','先用相对路径测试。若成功，任务的 cwd 设为 ${fileDirname}，输入用 ${fileBasename}，输出用 ${fileBasenameNoExtension}.exe。','若仍失败，在全英文短路径下复制一份测试，检查输出目录是否存在。'],
  ps,'Get-Location\nTest-Path .\\test.c\ngcc -g test.c -o path_probe.exe\nif ($LASTEXITCODE -eq 0) { Get-Item .\\path_probe.exe }','编译退出代码为 0，新的 EXE 出现在预期目录。');
rule('locked','C / C++','链接器没有写入权限',/cannot open output file.*(?:permission denied|access is denied|拒绝访问)/i,
 'ld.exe: cannot open output file test.exe: Permission denied','上一次运行可能尚未结束，也可能是目录没有写入权限。',['停止对应调试会话，关闭自己启动的测试程序。','尝试用未被占用的文件名编译。若仍失败，换到自己可写的项目目录。'],ps,'Get-Process -Name test -ErrorAction SilentlyContinue','停止占用后能重新生成同名程序。');
rule('main','C / C++','链接时缺少程序入口',/undefined reference to .{0,10}(?:winmain|main)\b|unresolved external symbol .{0,6}(?:winmain|main)\b/i,
 "ld.exe: undefined reference to 'WinMain'","可能只编译了实现文件，或者入口和链接选项不匹配。",['确认可执行程序只有一个 main，且包含它的源文件参加链接。','多文件任务要列出相关源文件。单独检查模块时可用 gcc -c，不用生成 EXE。'],ps,'Get-ChildItem -File -Filter *.c | Select-String -Pattern "\\bmain\\s*\\("','构建命令包含入口及其依赖的实现文件，链接完成。');
rule('symbol','C / C++','找不到函数或变量的定义',/undefined reference to|unresolved external symbol/i,
 "ld.exe: undefined reference to 'ListInsert'","链接器缺少对应实现或库。",['检查实现文件和函数签名。头文件中的声明不能代替定义。','例如使用 gcc main.c list.c -o app.exe，按实际文件名调整。C++ 项目用 g++ 链接。'],ps,'Get-ChildItem -File -Include *.c,*.cpp,*.h -Path .\\*','未定义符号错误消失。');
rule('dll','C / C++','检查 GCC 依赖及 PATH 顺序',/0xc0000139|-1073741511|cc1(?:plus)?\.exe.*(?:entry point|入口|dll|failed|error)|(?:dll|动态链接库).*无法定位/i,
 'cc1.exe: Entry point not found (0xC0000139)','同名 DLL 可能来自不同工具链。where.exe 只能列出候选位置，不能证明实际加载了哪一个。',['在未激活 Conda 的窗口中检查路径，再与原终端比较。','若只在特定环境失败，优先隔离项目终端。修改用户 PATH 前备份原值，保留系统目录，不要手删 DLL。'],ps,'where.exe gcc\nwhere.exe libgmp-10.dll\nwhere.exe libmpfr-6.dll\nwhere.exe libwinpthread-1.dll','重开窗口后同一个测试文件能编译、运行，Python 仍能导入包。');
rule('gdb','调试','GDB 找不到要启动的程序',/error creating process.*(?:error 2|找不到指定的文件)|program .*does not exist|launch: program .*not found/i,
 'Error creating process D:/code/鍔ㄦ€�/test.exe (error 2): 系统找不到指定的文件。\nNo frame selected.',
 'EXE 可能未生成、程序路径与构建产物不一致，或者 GDB 无法解析目录名。',['确认 EXE 路径和更新时间。把 launch.json 的 program 与编译命令的 -o 逐项对照。','目录出现乱码时，用英文路径重新加 -g 编译。只调试自己信任的程序。'],ps,'Get-Item .\\test.exe\ngdb -batch -ex "break main" -ex "run" .\\test.exe','出现 hit Breakpoint 并停在对应源码行。');
rule('task-label','调试','F5 找不到预构建任务',/could not find the task|cannot find task|找不到任务|未找到任务/i,
 "Could not find the task 'build C'","调试配置引用的任务没有在当前工作区解析到。",['以打开文件夹方式进入项目，打开 .vscode/tasks.json。','让 launch.json 中 preLaunchTask 与 label 完全一致，或设置唯一默认构建任务并用 ${defaultBuildTask}。'],null,null,'Ctrl+Shift+B 和 F5 构建同一个程序。');
rule('prelaunch','调试','调试前的构建任务失败',/preLaunchTask.*(?:terminated|failed|exit code|失败|错误)/i,
 "The preLaunchTask 'build' terminated with exit code 1.",'调试尚未开始。该提示可能只是构建失败的结果。',['回到源文件，按 Ctrl+Shift+B。','复制完整编译命令和最早的 error 行进行诊断，避免运行旧的 EXE。'],null,null,'独立构建成功，再按 F5。');
rule('header','C / C++','编译器找不到头文件',/fatal error: .{1,200}: no such file or directory|cannot open source file|无法打开源文件/i,
 'fatal error: list.h: No such file or directory','编译器的包含目录与编辑器智能提示可能不同。',['先区分终端编译失败和仅编辑器标红。检查文件名、大小写和相对路径。','编译器用 -I 指定头文件目录。若编译正常，仅检查 C/C++ 扩展的 compilerPath 和 includePath。'],null,null,'实际编译通过，编辑器能跳转到声明。');
rule('compile','C / C++','先处理第一条源码错误',/\.(?:c|cc|cpp|h|hpp):\d+(?::\d+)?:\s*(?:fatal )?error:/i,
 "test.c:7:2: error: expected ';' before 'return'",'编译器已经指出源文件和行号，后续错误可能由同一处语法问题引发。',['在终端按住 Ctrl 点击文件位置。','先看报错行及上一行的分号、括号、类型和变量声明，修改一处后重编译。'],null,null,'第一条错误消失，再判断后续报错。');
rule('terminal','终端','任务退出，需要上游日志',/terminal process.*(?:failed to launch|exit code: -1)|终端进程启动失败|退出代码[:：]\s*-1\b/i,
 '终端进程启动失败(退出代码: -1)。','仅有 -1 无法确定原因。普通终端与构建任务可能使用不同的启动参数。',['查看终端顶部是否有编译器或链接器的具体错误。','若没有，在新终端测试 cmd，再检查任务的工作目录和 automationProfile.windows。'],ps,'cmd.exe /d /c echo PROCESS_OK\nGet-Location','终端能执行命令，构建任务的完整输出可见。');
rule('utf8','终端','中文输出与控制台编码不一致',/涓枃|浣犲ソ|娴嬭瘯|鐢熸垚|锛屼|(?:active code page|活动代码页)[:：]\s*936\b/i,
 '活动代码页: 936\nEnglish: Hello World!\n涓枃娴嬭瘯','代码页 936 本身有效。仅在程序输出 UTF-8 字节且中文乱码时，尝试切换。',['在 Windows PowerShell 终端内临时切换，再运行同一程序。','若恢复正常，检查工作区是否覆盖用户默认终端。读取 UTF-8 配置请用 Get-Content -Encoding UTF8。'],ps,'chcp.com 65001\n[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)\n[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)\n$OutputEncoding = [Console]::InputEncoding','同一程序的中文可读。关闭本次终端即可撤销临时设置。');
rule('python-alias','Python','终端命中了 Microsoft Store 别名',/python was not found.*microsoft store|disable this shortcut from settings/i,
 'Python was not found; run without arguments to install from the Microsoft Store.','命令行的 python 入口和编辑器选中的解释器可能不同。',['在 Anaconda Prompt 激活目标环境。用 Python: Select Interpreter 选其 python.exe，然后新建终端。','比较终端、脚本、Notebook 的 sys.executable。不要为修正别名把所有 Conda 目录塞进全局 PATH。'],ps,'where.exe python\nGet-Command python -All','在项目终端执行 python 能启动目标环境。');
rule('kernel','Python','Notebook 内核缺失或不可用',/no module named ['"]?ipykernel|requires (?:the )?ipykernel|kernel.*(?:failed to start|died|not found)|内核.*(?:无法启动|启动失败)/i,
 "Running cells requires ipykernel package.",'当前内核可能指向已移除的解释器，或缺少 ipykernel。',['右上角选择内核，选目标环境。在该环境的终端检查下面两项。','仅在确认缺失时安装 ipykernel，再重启内核；不要在其他环境反复安装。'],pc,'python -c "import sys; print(sys.executable)"\npython -m pip show ipykernel','新单元格能运行且 sys.executable 与目标路径一致。');
rule('module','Python','当前解释器找不到模块',/ModuleNotFoundError|No module named/i,
 "ModuleNotFoundError: No module named 'numpy'",'先检查运行代码的解释器。另一环境安装成功不会让当前环境自动获得这个包。',['在报错脚本或单元格内用 import sys 和 print(sys.executable) 读取实际路径。','对比下方输出。先选对解释器和内核，仍然缺包再核对安装名称。'],pc,'python -c "import sys; print(sys.executable)"\npython -m pip --version','在原本报错的脚本或单元格中重新 import 成功。');
rule('conda','Python','当前终端无法调用 Conda',/conda.{0,90}(?:not recognized|无法识别|不是内部|command not found)|无法将.{0,8}conda.{0,10}识别/i,
 "conda : The term 'conda' is not recognized",'普通终端找不到 conda 可以是隔离环境后的正常情况。',['从开始菜单打开 Anaconda Prompt，检查已安装的环境。','使用 conda activate 加真实环境名，在 VS Code 选相同解释器。'], 'Anaconda Prompt','conda info --envs\nwhere python','目标环境标有星号且第一条 Python 路径正确。');
rule('cuda','Python','PyTorch 没有可用的 CUDA 设备',/torch not compiled with cuda|(?:gpu available|cuda available|cuda\.is_available\(\))\s*[:=]?\s*false|found no nvidia driver/i,
 'GPU available: False','可能选中了 CPU 构建、其他解释器，或驱动未就绪。',['先确认处在预期的 AI 环境，再检查驱动和 torch 构建。','若 torch.version.cuda 为 None，核对安装来源。无需仅因驱动显示的 CUDA 版本不同就重装。'],pc,'nvidia-smi\npython -c "import sys,torch; print(sys.executable,torch.__version__,torch.version.cuda,torch.cuda.is_available())"','is_available() 为 True，且小矩阵乘法结果位于 cuda:0。');
rule('oom','Python','GPU 可用显存不足',/cuda out of memory|torch\.OutOfMemoryError/i,
 'torch.OutOfMemoryError: CUDA out of memory','分配显存失败，不能据此判断驱动损坏。',['保存当前训练状态，查看进程占用。关闭自己闲置的 Notebook 内核。','降低 batch size 后重试，检查是否长期保留计算图。'],pc,'nvidia-smi','相同训练步骤可以重复完成，显存占用稳定。');
rule('wsl-proxy','WSL','WSL 的 localhost 代理没有同步',/localhost.*(?:未镜像|不支持 localhost|not mirrored|not mirror)|wsl.*nat.*localhost/i,
 'wsl: 检测到 localhost 代理配置，但未镜像到 WSL。NAT 模式下的 WSL 不支持 localhost 代理。','NAT 模式下 Ubuntu 的 127.0.0.1 通常指向自身。只在需要使用 Windows 本地代理时调整。',['先测试 HTTPS。支持镜像模式的 Windows 11 可备份并合并用户 .wslconfig 的 [wsl2] 设置 networkingMode=mirrored 和 autoProxy=true。','保存所有 WSL 工作后再在 Windows 运行 wsl --shutdown，然后重新进入 Ubuntu。若网络变差，恢复原配置后再重启 WSL。'],ux,'curl -sS -o /dev/null -w "%{http_code}\\n" --max-time 15 https://github.com','重启后警告消失且 HTTPS 测试成功。');
rule('linux-gcc','WSL','Linux 环境中缺少编译命令',/(?:command ['"]?(?:gcc|g\+\+|make|gdb)['"]? not found|(?:gcc|g\+\+|make|gdb): command not found)/i,
 "Command 'gcc' not found, but can be installed with:",'Windows 中的编译工具与 WSL 内的 Linux 工具链独立。',['检查当前发行版及工具位置。','Ubuntu 中确认需要后运行 sudo apt update 和 sudo apt install build-essential gdb，核对安装清单。'],ux,'cat /etc/os-release\ncommand -v gcc g++ make gdb','gcc --version 成功且能实际编译测试程序。');
rule('git-user','Git','Git 缺少提交身份',/author identity unknown|unable to auto-detect email address/i,
 'Author identity unknown','本地提交需要作者名称和邮箱。',['确认当前仓库和要公开的署名。','仅需本项目时，分别用 git config --local user.name 和 user.email 设置自己的名称和邮箱。'], 'Git 终端','git config --get user.name\ngit config --get user.email','提交前确认署名和邮箱，避免公开不想披露的地址。');
rule('network','Git / 网络','网络请求超时或连接被拒绝',/curl: \((?:7|28)\)|failed to connect to|could not resolve host|connection timed out/i,
 'curl: (28) Operation timed out after 15002 milliseconds','先确认失败的是域名解析、代理还是目标服务。',['分别检查 Windows 与 WSL 请求是否成功。核对本地代理服务和端口。','以下命令只读访问公开仓库，不能验证推送权限。不要关闭 TLS 校验。'],'Git 终端','git ls-remote https://github.com/git/git.git HEAD','返回提交哈希及 HEAD。');
rule('java','Java','检查 JDK 与 Java 运行时路径',/JAVA_HOME.*(?:incorrect|not defined|invalid|not set)|javac.*(?:not recognized|不是内部)|UnsupportedClassVersionError/i,
 'JAVA_HOME is not defined correctly','编译和运行可能使用不同版本，或工具要求指定 JDK 根目录。',['核对 java、javac 路径与版本。JAVA_HOME 若设置，应指向包含 bin 的根目录。','在 Java: Configure Java Runtime 核对项目 JDK，并重新编译。'],ps,'where.exe java\nwhere.exe javac\njava -version\njavac -version\n$env:JAVA_HOME','编译和运行使用兼容的 JDK。');
rule('gcc-missing','C / C++','Windows 终端找不到 GCC',/gcc(?:\.exe)?.{0,55}(?:not recognized|不是内部)|无法将.{0,8}gcc.{0,12}识别/i,
 "gcc : The term 'gcc' is not recognized",'当前 shell 找不到指定的编译器。',['先确认文件是否存在，再检查 PATH。','如果使用 UCRT64，确保项目的任务 command 指向 ucrt64 下的 gcc.exe。'],ps,'where.exe gcc\nTest-Path C:\\msys64\\ucrt64\\bin\\gcc.exe','新终端可编译并运行最小 C 程序。');
rule('json','配置','设置文件可能存在语法问题',/duplicate object key|expected comma|expected property name|重复的对象键|应为逗号/i,
 'settings.json: Duplicate object key','常见情况是粘贴了第二个根对象、相邻字段漏逗号或重复定义终端。',['切换到「配置检查」并粘贴完整文件。','同一层级只保留一个同名键，合并已有终端列表，保存前先备份。'],null,null,'编辑器问题面板没有 JSON 语法错误。');
