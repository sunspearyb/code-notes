# Fadian Biji · Codex Notes

[中文](README.md) | **English**

**Fadian Biji (法典笔记, "Codex Notes") — a personal code notebook organised by the methods of legal interpretation.**

To read a provision, you first settle what its words mean (literal interpretation), then place it back in the whole code (systematic interpretation), see how it was enacted and amended (historical interpretation), ask what it is meant to achieve (teleological interpretation), compare foreign provisions (comparative interpretation), and finally write down your own judgment. The notebook currently contains five collections: the Constitution of the People's Republic of China (annual texts from 1982 to 2018), the Civil Code, Cyber Law (the Cybersecurity Law, Data Security Law and Personal Information Protection Law), the Legislation Law (2000, 2015 and 2023), and the Criminal Law (13 text snapshots from 1997 to 2023).

Interpretations written in the notebook are scholarly, not legally binding.

### What it does

All five collections share reading, note-taking, search and export features. Amendment comparisons, official English translations and constitutional review materials depend on the data pack.

- **Systematic reading** — read the whole code by chapter and section, divide it into parts yourself, and describe how the parts relate. Nested table of contents; find by article number or by heading.
- **Close reading of provisions** — read article by article; select words to write notes, build a glossary and links between provisions; compare amended texts and track each amendment; read the official English translation alongside; review with flashcards.
- **Linked reading** — link glossary entries to articles, import your own materials, and attach them to articles, chapters or the whole code; comparative reading against foreign constitutions; excerpts from the NPC Standing Committee's filing-review reports and cases that cite constitutional provisions.
- **Constitutional statutes (宪法相关法)** — the 56 statutes classified as constitutional statutes by the Legislative Affairs Commission, linked to the National Laws and Regulations Database; the words in the Constitution that leave a matter to law ("as provided by law") are underlined and clickable.
- **Faquan analysis (法权分析)** — an optional framework, offered as one school of thought rather than the mainstream, for analysing the rights and powers in a provision step by step.
- **My notes** — sort by article or by date; a list of items still to be checked; a review of which interpretation methods your notes use.
- **Study notes** can cover a chapter, a section, or a custom group of provisions. On Android, preview one note and send the text through the system share sheet.
- **Word and PDF layout** can be set in Settings or in the export dialog. Both formats use the same options for fonts, spacing, indents, headings and page layout. PDF uses local substitutes when fonts are unavailable.
- **Feedback** in Settings opens your email app or lets you copy codesnote@163.com. You decide what to include and when to send.
- **Export and sync** — select provisions or chapters for Word, PDF or Markdown reading copies with notes tied to the corresponding legal text. Keep JSON for restore and migration. The desktop folder edition can sync through a cloud folder. Conflicting edits to the same note keep the later version, with the earlier one in its history; deletions also take part in merging.
- **Daily review** — choose a daily target in Settings. Each code and year has its own queue. Compare similar provisions side by side.
- **Local assistant access** — Android, Windows, Mac 1.2.1 and the desktop folder edition support local MCP. Each code starts in Vault mode. You decide whether to share notes and review suggestions before saving them.
- **Links across codes** — in close reading, open “关联” → “建立关联”, choose a code, then find a provision by number or heading and optionally select words or concepts. Available in the native apps, web edition and desktop folder edition. For offline web use, download the other code’s page first. Browsers may block access when opening a single HTML file directly. The old tab in related reading has been removed; existing records remain available.
- **Criminal Law amendments and offence names** — amendment labels open the relevant source item. Official offence-name headings carry a source marker; other headings are drafts.

### Six principles

The software is built on six principles, which matter as much as the methods of interpretation:

| Principle | How the software reflects it |
| --- | --- |
| **Personal** | Headings (条旨), the user guide and interpretation tags can all be rewritten in your own words; earlier versions are kept |
| **Assisted** | The built-in assistant can sort materials and suggest leads; a coding assistant can change the software at your request. The judgment stays yours |
| **Malleable** | The source is plain HTML, CSS and JavaScript, shipped with the software and free to change |
| **Extensible** | The text, structure and code-specific features of each code live in a [data pack](demo/codes/README.md); further laws can be added through the `新法典/` input folder |
| **Decentralised** | No server and no account; notes travel between devices through cloud storage or files |
| **Local** | Notes stay on your own device and can be exported at any time as JSON and Markdown (see [数据格式](demo/数据格式.md)) |

### Choose an edition

[Release notes](CHANGELOG.md) · [Latest release](https://github.com/sunspearyb/code-notes/releases/latest) · [Installation guide in Chinese](各终端安装说明.md). Back up each code before upgrading. Include any attachments.

Download [Android, Windows and Mac 1.2.1](https://github.com/sunspearyb/code-notes/releases/tag/v1.2.1) for built-in local MCP support. [Release 1.1.0](https://github.com/sunspearyb/code-notes/releases/tag/v1.1.0) includes offline HTML.

| Device | Recommended | File |
|---|---|---|
| Mac | Unzip and move the app into Applications | `fadian-notes-mac-1.2.1.zip` |
| Windows | Native app 1.2.1 (x64) | [Installer](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-windows-setup-1.2.1.exe) · [Portable ZIP](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-windows-portable-1.2.1.zip) |
| Android | Android 7 or later, all five codes included | [Android APK 1.2.1](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-android-1.2.1.apk) · [SHA-256](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-android-1.2.1.apk.sha256) |
| Offline desktop use | Unzip and open the HTML file | `fadian-notes-offline-1.1.0.zip` |
| iPhone, iPad, HarmonyOS 5+ | Mobile web edition | links below |
| Folder sync | Desktop folder edition 1.1.1 | [fadian-notes-source-1.2.1.zip](https://github.com/sunspearyb/code-notes/releases/download/v1.2.1/fadian-notes-source-1.2.1.zip) |

The Mac and Windows apps are one app for all five codes: switch with the ▾ beside the code's name at the top left. Each code keeps its own notes. The apps are not signed with paid certificates, so macOS and Windows ask once before the first launch.

#### Android 1.2.1

Back up each code with its attachments. Install the APK over the old app without uninstalling it. Check a note and open its original file. The update fixes article number matching, restoration of identical files with distinct IDs, the heading for Article 1 of the Criminal Law and screen reader labels for selection.

Open **更多 → AI助手**. Preview the task, share it with an assistant and import its reply, or configure a Chat Completions endpoint. Review the excerpt and edit the suggestion before saving it. Model credentials last for the current book session.

For MCP on the same device, select read-only or collaboration and start the local service. Use Streamable HTTP at `http://127.0.0.1:18765/mcp` with the temporary `Authorization` header shown in the app. Access to notes and materials requires separate consent. The token expires in 30 minutes or sooner if you stop access, switch codes or exit the app. See the [Android guide](各终端安装说明.md#三安卓手机).

#### Changes since 1.1.0

Android, Windows and Mac users can upgrade directly to 1.2.1. Versions 1.1.1 and 1.2.0 were intermediate builds without separate GitHub releases.

- **1.1.1** aligned article-number matching while preserving the scope of each search. It fixed attachment recovery, an incorrect heading for Criminal Law Article 1, accessible labels for selecting paragraphs, duplicate AI suggestions, saving before marking a suggestion accepted, and year and scope filters in MCP queries.
- **1.2.0** added a local service, 11 MCP tools, per-code permissions, hidden-note filtering, model and search integration, and suggestion review to the Mac app.
- **1.2.1** bundles the Windows and Mac runtimes, adds setup for six assistants, supports manual MCP configuration and displays live connections. See the [full change log](CHANGELOG.md).

#### Check MCP on Windows

Back up each code with attachments and close the old app. Run the installer or extract the full ZIP to a permanent folder. Keep `FadianAI` beside `法典笔记.exe`. Both editions use the existing Windows library and need WebView2. Open **AI助手 → 接入 AI 助手**, select a client and click **一键接入**. Restart the client and approve the local connection if prompted. The Windows server is `fadian-windows`. For manual setup, use the path shown by the app and pass `--mcp` over stdio. No separate Python installation or model key is needed to connect an existing assistant.

Check that **检测连接** lists 11 tools and that **已连接** shows the client. In read-only mode, ask it to run `list_codes` and then `read_article` for Article 33 of the 2018 Constitution. Expect four paragraphs. To test saving, use a test library, enable collaboration, submit one suggestion, review it and reopen the library. Codex passed this check on Windows 11. For the other five clients we tested configuration changes only. [Setup guide](各终端安装说明.md).

#### Connect an assistant on Mac 1.2.1

Move the app to Applications before opening it. Open a code, then choose **AI助手 → 接入 AI 助手**. The app bundles its runtime. You can use your existing assistant without installing Python, installing developer tools or entering a model API key in the app.

1. Choose **一键接入** for Codex, Claude Desktop, Cursor, VS Code, WorkBuddy or Antigravity. The app displays the target file before you choose. For other local MCP clients, **复制接入指令** copies setup instructions for an agent that can configure itself. **获取通用配置** supplies JSON, TOML or separate command and argument fields. The client must support local stdio.
2. Quit and reopen the assistant. Approve the connection if asked. **检测连接** checks the local service and its 11 tools. A live session shows the assistant's name and **已连接**.
3. Choose **只读** for read-only access to the current code. Notes and materials require separate permission. **协作** allows suggestions. Review them in **审阅建议** before saving. Cloud assistants may send shared content to their providers.
4. To stop sharing this code, choose **保险箱**. To remove an automatic setup, choose **解除接入** and confirm. Remove manual entries in the client. Restart the client after changes.

#### WorkBuddy desktop 5.13.1 · First connection

1. Select **一键接入** next to WorkBuddy in the Mac app. Open WorkBuddy. If it is already running, quit with ⌘Q and reopen it.
2. In the WorkBuddy sidebar, select **专家·技能·连接器**. Select **连接器** at the top, then **自定义连接器** in the upper right.
3. Find `fadian-mac` in **MCP 服务管理**. If it shows **0 启用** and requests trust, verify that this is the local service you just added and click **信任**. Check that all 11 tools are enabled.
4. Check that WorkBuddy appears under **已连接** in 法典笔记. After this first approval, WorkBuddy reconnects automatically on a full restart. You can test with **只读** while keeping access to notes and materials off.

The [setup guide](各终端安装说明.md) covers `fadian-windows` and `fadian-mac`. Use desktop folder edition 1.1.1 for folder sync. It fixes a save issue in 1.1.0 when closing immediately after review. The desktop folder edition uses `fadian-notes` and requires Python 3.9 or later.

#### Mobile web edition

- [Constitution](https://sunspearyb.github.io/code-notes/) · [Civil Code](https://sunspearyb.github.io/code-notes/civil-code/) · [Cyber-law code](https://sunspearyb.github.io/code-notes/cyber-law/) · [Legislation Law](https://sunspearyb.github.io/code-notes/legislation-law/) · [Criminal Law](https://sunspearyb.github.io/code-notes/criminal-law/)

Open in Safari (iPhone, iPad) or Chrome (Android) and add to the home screen. Works offline after the first full load. Export a JSON backup of each code every week.

#### Read-only preview

[Preview index](https://sunspearyb.github.io/code-notes/preview/): [Constitution](https://sunspearyb.github.io/code-notes/preview/constitution/), [Civil Code](https://sunspearyb.github.io/code-notes/preview/civil-code/), [Cyber Law](https://sunspearyb.github.io/code-notes/preview/cyber-law/), [Legislation Law](https://sunspearyb.github.io/code-notes/preview/legislation-law/), [Criminal Law](https://sunspearyb.github.io/code-notes/preview/criminal-law/). These separate reading pages do not load the notebook application and have no input, upload, import or save controls.

#### Self-hosting

The web deployment ZIP in release 1.1.0 (`fadian-notes-web-1.1.0.zip`) is for website maintainers deploying to their own HTTPS site. It includes HTML, icons, an app manifest and an offline service worker. It is not a mobile installer and ordinary users do not need it. To deploy all five collections, follow the repository's Pages workflow to build each data pack.

### Around the Constitution

- The official English translation reproduced in the app is the one published by the NPC; the Chinese text governs.
- Source, provenance and licensing of the constitutional text, amendments and filing-review documents are set out in [LICENSE-内容.md](LICENSE-内容.md) (Chinese).
- The four methods of interpretation are the ones commonly listed in Chinese legal scholarship; comparative interpretation and 法权分析 are optional, each with its own sources and its own critics. Which to use is the reader's decision.

### Version and testing notes

The offline edition bundles all five codes in one HTML file. The hosted edition needs an initial connection to cache the pages. [Read the release notes in Chinese](CHANGELOG.md).

Back up each code before upgrading. The maintainer builds the Android APK with the original signing key. Export a JSON backup before installing the update over the existing app; do not uninstall, as that removes notes. Update all devices used for syncing: 20261030-r4 and older versions do not understand deletion records and may show deleted notes again.

The 140 draft Criminal Law headings have not been individually approved. Some offence-name sources remain government/database reprints; 36 reconstructed intermediate texts lack an independent comparison. Five unmatched older Legislation Law provisions need manual review. Source records are included in `新法典/`. The application does not check for newer legislation automatically.

We verified automatic connection with Codex and the WorkBuddy 5.13.1 desktop app. After a one-time trust confirmation, WorkBuddy reconnected on a full restart. Both clients read an article and submitted a suggestion that we reviewed and saved in the Mac app. We checked the configuration and MCP transport for the other four clients.

If a custom code lacks the AI sidebar entry, use 关联阅读 → 新知导入 → 配置AI助手. Flashcards may still include annexes and deleted provisions. Switching codes does not jump to the linked article.

### Licence

- Code: [MIT](LICENSE).
- Text written for this project (headings, user guide, and similar): [CC BY 4.0](LICENSE-内容.md).
- Card images and their public-domain attribution: [source note](demo/games/tarot/来源.md).
- The body type is a subset of Noto Serif SC, used under the SIL Open Font License 1.1; see `demo/src/OFL.txt`.

The distributed packages contain no personal notes. A folder you have used does contain your notes (`.fadian-clean-local/`, `法典笔记数据.json`, `法典笔记.md`); do not upload it anywhere public. `.gitignore` already excludes these files.
