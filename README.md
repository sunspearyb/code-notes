# 法典笔记

**中文** | [English](README.en.md)

**法解释的方法，就是法律人的学习方法。**

法典笔记是一本按法解释方法组织的个人法典笔记。读一条条文，先弄清字句的意思（文义解释），再把它放回整部法典中看（体系解释），看它怎样制定和修改（历史解释），想它要实现什么目的（目的解释），参照外国的规定（比较法解释），最后写下自己的判断。现在收录五部法典：宪法（1982—2018 年各年文本）、民法典、网络法典、立法法（2000、2015、2023 年文本）和刑法（1997—2023 年间 13 个年份的文本）。网络法典收录《网络安全法》《数据安全法》《个人信息保护法》。

笔记中的解释是学理解释，不具有法律效力。

## 六个原则

法解释方法决定怎样读条文；软件本身，按六个原则构建，二者同样重要：

| 原则 | 在软件中的体现 |
| --- | --- |
| **个性化** | 条旨、使用说明、解释标签都可以按自己的理解改写，修改前的内容保留 |
| **智能化** | AI助手整理材料、提出线索；AI助手可以按你的要求修改软件。判断由自己作出 |
| **可塑性** | 源代码是普通的 HTML、CSS 和 JavaScript，随软件提供，可以增删、改变功能 |
| **可扩展** | 法典的正文、目录和专属功能放在[数据包](demo/codes/README.md)里，可以从 `新法典/` 文件夹继续加入其他法律 |
| **去中心化** | 不依赖服务器和账号，笔记经网盘或文件在设备之间传递 |
| **本地化** | 笔记存在自己的设备上，随时导出 JSON 和 Markdown，带到其他软件（见[数据格式](demo/数据格式.md)） |

## 功能

五部法典共用阅读、笔记、搜索和导出功能；修正对照、官方英文译本、备案审查等内容按各数据包提供。

- **体系阅读**：按编、章、节读整部法典，可以自己划分部分，写明部分之间的关系。目录分层折叠，可以按条号或条旨查找。
- **法条精读**：逐条阅读，选词写笔记、建立词条和关联；修正对照、历次修正；官方英文译本对照；记忆卡片。
- **关联阅读**：词条与条文关联、新知导入、材料关联，以及：
  - **比较阅读**：输入一个概念或外国宪法条文，或导入外国宪法、论文，与条文、章节或整部宪法建立关联。
  - **备案审查**：全国人大常委会法制工作委员会备案审查工作报告和审查案例中援引宪法条文的段落，按条文排列，可以据此写审查笔记。
- **阅读和设置** 手机上点“阅读模式”，宽屏电脑可直接调整年份、显示方式和笔记。设置与帮助在宽屏下左选分类、右看内容，窄屏用顶部菜单。外观首项为跟随系统，接下来依次为温暖华政、日光华政、暗夜华政、清透、素白。清透样式按设备能力显示。增删标记默认显示，可在“设置 → 阅读与引用”中关闭。字号示例与普通精读页同步。
- **添加法典** 在“切换法典 → 添加法典”粘贴一个年份的正文，或读入 TXT、MD、DOCX。核对条号与章节后保存。不需要 AI助手。新版请另建，旧版和笔记保留。
- **作业与备份** 导出作业可填姓名、学号和课程，信息仅用于当次文件。迁移前另到“设置 → 书库与备份”导出书库并核对文件。在浏览器和部分系统分享菜单中，须自己确认文件已保存。
- **我的笔记** 支持按法条、章、节和自定部分写笔记，记录解释问题和方法。安卓上可预览单则文字并调起系统分享。
- **导出格式** 在“设置 → 导出格式”中统一调整 Word 和 PDF，也可在导出时展开“调整排版”。正文默认宋体、Times New Roman、小四、首行缩进两字符、单倍行距。标题加粗，A4 页脚居中显示页码。缺少所选字体时 PDF 会使用替代字体。
- **问题反馈** 在“设置 → 问题反馈”中打开邮件应用，或复制官方服务邮箱 codesnote@163.com。邮件由本人发送。
- **导出笔记** 可将若干章、节、法条或自定部分与相应笔记合并为 Word、PDF 或 Markdown。勾选的条文跨列表保留并去重。只勾选章内部分条文时不附整章笔记。隐藏笔记默认不进入选编。
- **导出同步**：导出 JSON 和 Markdown。单部 JSON 和书库备份都包含章节与自定部分草稿，同一位置已有草稿时保留本机内容。电脑完整版可通过网盘文件夹同步。同一则笔记冲突时保留较晚版本，较早版本进入修改记录；删除记录也参与合并。
- **记忆卡片** 在“设置 → 记忆与复习”选择每日条数。按法典和年份分别练习，先复习到期条文，再学习新条文。也可以并排对照易混条文。
- **AI 助手**　安卓、Windows 与 Mac 原生版 1.2.1、PC&Mac 通用版均支持本地 MCP。每部法典分别授权，默认使用保险箱。助手提交的建议须经本人审阅才能收入。详见[接入说明](demo/本地助手接入.md)。
- **跨法典关联**：在法条精读「关联」栏点「建立关联」，选择法典，再按条号或条旨查找条文，可点选字句或概念。应用版、网页版和电脑完整版均支持；新版网页要先完成离线缓存。单文件离线版已内置跨法典数据。分别打开旧式多文件版时，浏览器可能限制读取其他页面。关联阅读中的旧入口已移除，原有记录仍保留。
- **刑法修正标记**：点击条文标题下的“修三 2001”等标记查看对应修正案。带“法定”的条旨附罪名依据；其他条旨是拟定的阅读提示。

## 版本选择与使用

**第一次用、没有电脑基础的同学，请直接看[安装与使用说明](各终端安装说明.md)**，里面每一步都写清楚了。

[查看更新说明](CHANGELOG.md) · [下载正式版](https://github.com/sunspearyb/code-notes/releases/latest)。在 Assets 中选择适合的文件。升级前请先在旧版逐部导出 JSON，有附件时选择含附件的备份。

[安卓、Windows 与 Mac 原生版 1.2.1](https://github.com/sunspearyb/code-notes/releases/tag/v1.2.1) 均可直接接入本地 AI 助手。[单文件离线版 1.1.0](https://github.com/sunspearyb/code-notes/releases/tag/v1.1.0) 仍可下载。

| 设备 | 推荐 | 文件 |
|---|---|---|
| 苹果电脑 | Mac 版，解压后将应用移入“应用程序” | `fadian-notes-mac-1.2.1.zip` |
| Windows 电脑 | Windows 原生版 1.2.1，免安装包需完整解压 | [Windows 安装版](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-windows-setup-1.2.1.exe) · [免安装 ZIP](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-windows-portable-1.2.1.zip) |
| 安卓手机 | Android 7 及以上，内含五部法典 | [安卓 APK 1.2.1](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-android-1.2.1.apk) · [SHA-256](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-android-1.2.1.apk.sha256) |
| 苹果手机、iPad、鸿蒙 5 以上的华为手机 | 手机网页版 | 下方网址 |
| 电脑，无需安装，首次即可断网 | 单文件离线版，解压后打开 HTML | `fadian-notes-offline-1.1.0.zip` |
| 网盘文件夹同步 | PC&Mac 通用版 1.1.1，解压后运行启动文件 | [fadian-notes-source-1.2.1.zip](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-source-1.2.1.zip) |

安卓、Mac 和 Windows 原生版均内含五部法典，点左上角法典名称旁的 ▾ 切换，各法典的笔记分开保存。以前单独安装过民法典版、网络法典版的，见安装说明第五节。安卓版沿用 1.0.0 的签名。先在旧应用中逐部导出 JSON 备份，再直接覆盖安装。卸载会删除本机笔记。

### 从 1.1.0 升级后有哪些变化

Windows 与 Mac 原生版 1.2.1 包含两个中间版本的改动。1.1.1 和 1.2.0 没有单独发布到 GitHub，可直接升级。

| 版本 | 主要变化 |
|---|---|
| 1.1.1 | 统一目录和顶栏的搜索规则，保留各自范围。修复附件恢复、刑法第一条条旨误标、分段选择、AI 建议重复、审阅保存和 MCP 查询范围问题。 |
| 1.2.0 | Mac 原生版加入本机服务、11 个 MCP 工具、分书授权、模型接口、自动检索和建议审阅，补强隐藏笔记保护。 |
| 1.2.1 | Windows 与 Mac 原生版内置运行环境，支持六款助手一键配置、通用配置、检测连接和查看在线助手。安卓版同步修复四项问题，增加任务分享、模型接口、MCP 和审阅保存。 |

[逐项更新及旧版注意事项](CHANGELOG.md) · [Windows 接入与核验](各终端安装说明.md)

### 在安卓手机上使用 AI 助手

先在旧版逐部导出含附件的 JSON，直接覆盖安装新版，保留旧应用。打开条文后点「更多 → AI助手」。预览后可通过系统分享给已有助手，再导入回复。也可填写模型接口直接分析。建议须经本人核对和保存。

同一台手机上的 MCP 客户端须支持 Streamable HTTP 和 Bearer 授权。选「只读」或「协作」后点「开启本机 MCP」，复制地址和临时请求头。笔记读取需另行授权。详见[安卓安装与验证](各终端安装说明.md#三安卓手机)。

### 在 Windows 或 Mac 原生版 1.2.1 接入 AI 助手

安装版与免安装版沿用同一 Windows 账户的原书库。免安装版改为 ZIP，请完整解压到固定目录，保留 `法典笔记.exe` 旁的 `FadianAI` 文件夹。Windows 使用 `fadian-windows`，Mac 使用 `fadian-mac`。移动应用前请先解除接入，移好后重新配置。

Mac 用户先把「法典笔记」移入「应用程序」。在电脑上打开一部法典，点「AI助手 → 接入 AI 助手」。应用自带运行环境，无需安装 Python 或命令行开发工具。使用已有助手的账号和额度，无需在法典笔记里另填 API Key。

- 在检测到的助手旁点「一键接入」。支持 Codex、Claude Desktop、Cursor、VS Code、WorkBuddy 和 Antigravity 的常用配置。
- 其他支持本地 MCP（stdio）的助手，可点「复制接入指令」并粘贴给助手。如果需要手动添加，点「获取通用配置」复制命令和参数，或选用 JSON、TOML。
- 完全退出并重开助手，按提示授权。WorkBuddy 用户请按下方步骤确认首次连接。

#### Mac 上的 WorkBuddy 桌面端首次接入（5.13.1）

Windows 用户在 WorkBuddy 中核对 `fadian-windows`，如有首次信任提示，确认路径指向自己的法典笔记后再授权。以下菜单名称以 Mac 版为准。

1. 在法典笔记点 WorkBuddy 旁的「一键接入」后，打开 WorkBuddy。若已在运行，先按 ⌘Q 完全退出再打开。
2. 在 WorkBuddy 左侧点「专家·技能·连接器」，选顶部的「连接器」，再点右上角「自定义连接器」。
3. 在「MCP 服务管理」找到 `fadian-mac`。若显示「0 启用」并提示首次连接需要确认信任，核对这是刚添加的法典笔记服务，点它旁边的「信任」。启用后应显示 11/11 个工具已启用。
4. 回到法典笔记，确认「已连接」一栏出现 WorkBuddy。首次确认后，按 ⌘Q 完全退出并重开 WorkBuddy，即可验证它会自动连接。

#### 核对连接与权限

先选「只读」，保持「允许读取我的笔记、关联和材料」未勾选。打开宪法，让助手用对应服务（Windows 为 `fadian-windows`，Mac 为 `fadian-mac`）读取 2018 年宪法第三十三条，应显示四款。

「检测连接」会检查本机服务和 11 个工具。只有助手实际保持连接时才显示「已连接」。笔记和材料另行授权。需要助手提交建议时选「协作」，在「AI助手 → 审阅建议」中核对后决定是否收入。使用云端模型时，交给助手的内容可能发送至模型服务商。详见[安装、排错和解除接入](各终端安装说明.md)。

### 单文件离线版

将“法典笔记-单文件离线版”HTML 文件复制到电脑的固定目录，用正常浏览器窗口打开。可以通过 U 盘传递。五部法典、历史文本、目录、字体和程序随文件提供。首次启动、切换法典、跨法典关联、记笔记、备份和导出作业都不需要外网。查看外部出处需要联网。单文件版不提供远程模型或自动联网更新。

笔记保存在当前浏览器的本机存储中，原 HTML 文件本身不会写入笔记。浏览器若限制本地文件存储，应改用应用版。更换浏览器、文件位置或版本前，先从原入口导出 JSON 或整本书库，在新入口导入并核实。不要在无痕窗口里保存长期资料。

重新生成离线版时，在已构建的纯净版根目录运行 `python3 维护工具/制作单文件离线版.py --source . --output 研读离线版.html`，然后执行 `node 维护工具/test-offline.cjs 研读离线版.html`。目标文件请用新名字。

### 手机网页版

五部法典各有一个网址，在 Safari（苹果）或 Chrome（安卓）中打开，添加到主屏幕：

- [宪法](https://sunspearyb.github.io/code-notes/)
- [民法典](https://sunspearyb.github.io/code-notes/civil-code/)
- [网络法典](https://sunspearyb.github.io/code-notes/cyber-law/)
- [立法法](https://sunspearyb.github.io/code-notes/legislation-law/)
- [刑法](https://sunspearyb.github.io/code-notes/criminal-law/)

首次通过网址访问仍需联网。新版网页部署后，支持离线缓存的浏览器会一次准备所有内置法典。请等缓存完成提示，再断网重开验证。旧网址的内容取决于已部署的版本。不要使用无痕模式；清理网站数据前先导出备份。每周分别导出五部法典的 JSON，存到自己的网盘。

### 只读预览

只想查看条文时，可打开[只读预览目录](https://sunspearyb.github.io/code-notes/preview/)：[宪法](https://sunspearyb.github.io/code-notes/preview/constitution/)、[民法典](https://sunspearyb.github.io/code-notes/preview/civil-code/)、[网络法典](https://sunspearyb.github.io/code-notes/preview/cyber-law/)、[立法法](https://sunspearyb.github.io/code-notes/preview/legislation-law/)、[刑法](https://sunspearyb.github.io/code-notes/preview/criminal-law/)。预览页面仅供阅读，不加载笔记程序，不提供输入、上传、导入或保存功能，与正式手机版分开。

### 自行部署

网页部署包（1.1.0 发布页中的 `fadian-notes-web-1.1.0.zip`）供网站维护者上传到自己的 HTTPS 网站，包含网页、图标、应用清单和离线缓存脚本。普通用户不需要下载此包，它不是手机安装包。部署五部法典可参照仓库的 Pages 工作流，从源码分别生成。

## PC&Mac 通用版

需要网盘文件夹同步时，可下载 [PC&Mac 通用版 1.1.1](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-source-1.2.1.zip)。完整解压后，Windows 双击「打开法典笔记.bat」。这个版本使用 `fadian-notes`，与原生版分开保存书库。1.1.0 通用版在审阅后立即关闭可能漏存笔记，请先备份再换用 1.1.1。

### 打开

- **不装任何软件**：用 Chrome 或 Edge 打开 `demo/法典笔记.html`。可以阅读和写笔记；在“导出同步”中选择本文件夹，笔记会自动写入文件夹中的 `法典笔记数据.json` 和 `法典笔记.md`。
- **完整功能**：需要 Python 3.9 或以上版本。
  - Mac：双击「打开法典笔记.command」。第一次运行时，系统如果提示安装“命令行开发者工具”，按提示安装即可，它包含 Python 3。
  - Windows：先从 [python.org](https://www.python.org/downloads/) 安装 Python，安装时勾选“Add python.exe to PATH”；再双击「打开法典笔记.bat」。
  - 浏览器会打开 `http://127.0.0.1:8766/`。使用期间保持启动窗口打开，关闭窗口即停止。这个网址只在本机使用。

Mac 第一次双击 .command 文件时，系统可能提示无法打开：打开“系统设置 → 隐私与安全性”，在页面下方点“仍要打开”。

### 确认智能体接入

在支持本地 MCP 的助手中添加 `fadian-notes`，指向本文件夹的 `demo/mcp_server.py`。打开宪法，选「只读」，保持笔记和材料读取关闭。请助手先调用 `list_codes`，核对 `constitution` 显示 `open: true`，再用 `read_article` 读取 2018 年宪法第三十三条，应返回四款。确认「协作」和审阅保存的步骤见[安装说明第六节](各终端安装说明.md)。Mac 原生版使用另一项服务 `fadian-mac`。

### 在几台电脑之间同步

把整个法典笔记文件夹放进 Dropbox、百度网盘或阿里云盘的同步文件夹。用启动文件打开时，笔记保存在文件夹中的 `.fadian-clean-local/`，并写出 `法典笔记数据.json` 和 `法典笔记.md`；网盘把它们同步到另一台电脑。

- **不要在两台电脑上同时打开。** 在一台上写完、关闭，等网盘同步好，再到另一台打开。
- 两台电脑都改过同一则笔记或材料关联时，较晚版本作为正文，较早版本进入修改记录。设备时钟会影响先后判断。
- 请把参与同步的设备都更新。20261030-r4 及更早版本不认识新的删除记录，已删笔记可能在旧设备上再出现。

升级到新版本：解压新版本，把旧文件夹中的 `.fadian-clean-local` 及带法典后缀的同类文件夹、`法典笔记数据*.json` 复制到新文件夹，再用新文件夹替换旧文件夹。也可以先导出 JSON，在新版本中导入。

### 资料与AI助手

在「关联阅读 → 新知导入」上传资料，选择关联范围，自己写关联理由，或请AI助手先提建议。在「AI助手」中可以接入经授权、能运行本机命令的AI助手，也可以填写自己的模型接口和密钥；密钥只保存在本次运行的内存中，不写入文件。

TXT、Markdown、DOCX 可以直接提取文字。PDF 需要可选组件 pypdf：`python3 -m pip install -r requirements-optional.txt`（Windows 把 `python3` 换为 `py -3`）。扫描件需要另行识别文字。

## 修改和扩展

- 请AI助手修改：先让它读 [AGENTS.md](AGENTS.md)。
- 自己修改：界面在 `demo/src/`，法典数据在 `demo/codes/`。改完运行 `python3 demo/build.py` 生成页面，`node demo/test-clean.cjs` 等测试检查。
- 加入其他法典：将官方文本放进 `新法典/<简称>/`，按[先看这里](新法典/先看这里.txt)和[给助手的说明](新法典/给助手的说明.md)操作。格式见[数据包说明](demo/codes/README.md)。
- 提建议、报告错误、指出条文勘误：在 [Issues](../../issues) 中选择对应的模板。参与修改见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 本版说明

安卓、Windows 和 Mac 原生版为 1.2.1。纯净源码包内的通用版显示 1.1.1。单文件离线安装包仍为 1.1.0。手机网页版首次打开需联网，请等页面完整缓存。版本记录见[更新说明](CHANGELOG.md)。

刑法的 140 条拟定条旨尚未逐条审定；部分罪名依据仍为政府网站或法规库转载，36 处中间年份文本缺少独立文本对照。立法法有 5 条旧条文被自动判为删去或并入，跨年对应待人工复核。来源与核对记录见 `新法典/刑法及历次修正案/` 和 `新法典/立法法/`。页面不会自动核验法律的最新状态。

在 Windows 11 上通过 Codex 验证了一键配置、11 个工具、读取条文、提交建议、审阅保存和重开核对。其余五款助手已验证配置写入和移除，尚未逐一用 Windows 客户端连接。

Mac 版的 Codex 和 WorkBuddy 5.13.1 桌面端均已验证自动连接、读取条文、提交建议和审阅保存。其他四款助手已检查配置和 MCP 通信，尚未逐一用客户端实测。

自建法典的侧栏如未显示「AI助手」，可从「关联阅读 → 新知导入 → 配置AI助手」进入。记忆卡片仍可能抽到附件和已删条文，跨法典切换后需自行查找目标条文。

### 从源码构建安卓测试版

使用[安卓 1.2.1 对应源码](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-android-source-1.2.1.zip)。GitHub 自动生成的标签源码保留首次发布时的内容。准备 `pdfjs-dist@5.6.205`，将 `FADIAN_ANDROID_PDFJS` 指向该包目录，或放在项目的 `node_modules/pdfjs-dist` 中。构建时会核验文件摘要。

在 Mac 上依次运行 `python3 demo/build.py` 和 `python3 维护工具/制作安卓测试版.py`。自测包使用独立包名和签名，正式签名由发布者保管。检查五部法典时，可从完整 APK 解压 `assets`，安装 Playwright 和 Chromium 后运行 `node 维护工具/test-android.cjs assets`。覆盖安装和系统分享需另在设备上测试。

### 从源码构建 Windows 版

使用 [Windows 源码包](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-windows-source-1.2.1.zip) 或对应的主分支源码。GitHub 自动生成的 v1.2.1 源码保留原标签快照。准备 Rust、cargo-xwin、x86_64-pc-windows-msvc 目标和 NSIS。将 `FADIAN_WINDOWS_PYTHON` 指向 [CPython 3.13.12 官方 x64 嵌入包](https://www.python.org/downloads/release/python-31312/)，校验值见 `维护工具/windows_runtime.py`。将 `FADIAN_WINDOWS_PDF_DEPS` 指向含 pypdf、typing_extensions 和各自许可的目录。运行 `python3 demo/build.py` 后运行 `python3 维护工具/制作各终端版本.py --source . --only windows --tag 1.2.1`。解压免安装包后，可在 Windows 上用内置解释器运行 `维护工具/test-windows-service.py`，参数为 `法典笔记.exe` 所在目录。

### 从源码构建 Mac 版

维护者需要 macOS、Rust 的两个 Mac 编译目标和 uv。先运行 `python3 维护工具/mac_runtime.py` 准备两个架构的 CPython 3.12.13 和许可文本。要随包提供 PDF 提取，请把 `FADIAN_MAC_PDF_DEPS` 指向已安装 pypdf 和 typing_extensions、含许可文件的目录。在纯净版根目录生成页面后，运行 `python3 维护工具/制作各终端版本.py --only mac --source . --tag 1.2.1`。运行环境来自 [python-build-standalone](https://github.com/astral-sh/python-build-standalone/releases/tag/20260718)，构建脚本会核对解释器校验值。安装包使用者可跳过本节。

## 来源与许可

- 程序代码按 [MIT 许可](LICENSE) 发布。
- 条旨、使用说明等文字按 [CC BY 4.0](LICENSE-内容.md) 发布。
- 宪法条文、修正案、官方英文译本、修正案草案说明和备案审查文件，来源和许可说明见 [LICENSE-内容.md](LICENSE-内容.md)。
- 牌面图片的来源及公有领域标注见 [牌面来源](demo/games/tarot/来源.md)。
- 正文宋体是思源宋体（Noto Serif SC）子集，依 SIL Open Font License 1.1 使用，见 `demo/src/OFL.txt`。

分发包不含任何个人笔记。使用过的文件夹包含你的笔记（`.fadian-clean-local/`、`法典笔记数据.json`、`法典笔记.md`），不要上传到公开的地方；`.gitignore` 已排除这些文件。
