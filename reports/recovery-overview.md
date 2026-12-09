# Age 4 Game Box 逆向分析归档

本文为历史提取记录，当前运行与安装说明见[项目首页](../README.md)。文中提到的原始 EXE、原生分析数据库和机器相关证据没有上传；它们不是合并版运行依赖。

## 可运行合并版

现在可以双击 [启动合并版.bat](../启动合并版.bat) 打开独立合并版。在原盒子页面基础上，加入自动训练村民与快捷键练习，入口位于“实用工具”。运行方式、已接入能力和仍需游戏验证的边界见 [desktop/README.md](../desktop/README.md)。以下为原逆向分析记录。

分析对象：`D:\Games\AOE4\Age 4 Game Box (Tauri Beta)\age4gamebox-tauri.exe`。

本目录用于独立提取、阅读和分析。未修改 `D:\Games\AOE4\AOEvillager`，也未读取目标的 WebView 用户资料、登录信息或缓存。报告中的行号均指格式化后发行版代码，并非作者原始源码行号。

## 文件入口

| 路径 | 内容 |
| --- | --- |
| [extracted/](../extracted/) | 从 EXE 内嵌资源表提取、解压后的原始发行版文件 |
| [readable/assets/](../readable/assets/) | 8 份 JS 和整份 CSS 的格式化副本；保留构建时的短变量名 |
| [asset-manifest.json](../asset-manifest.json) | 每个资源在 EXE 中的位置、长度、编码和提取结果 SHA-256 |
| [code-index.json](../code-index.json) | 2,125 个函数声明、路由、41 个桥接调用位置、存储操作和 404 个 PE 导入 |
| [native/](../native/) | 原始 EXE 分析副本、原生字符串、REA 分析结果及伪代码 |
| [native/decompiled/](../native/decompiled/) | 16 个成功导出的原生业务候选函数伪代码；失败项另见索引 |
| [rea-evidence.json](../rea-evidence.json) | REA 的 PE 资源检查及 JavaScript 静态分析证据包 |
| [reports/功能总览.md](功能总览.md) | 全部页面与能力、可迁移范围及证据边界 |
| [reports/build-orders-and-design.md](build-orders-and-design.md) | 流程库、编辑器、悬浮窗、存储、导入导出、页面样式 |
| [reports/calculators-and-codex.md](calculators-and-codex.md) | 百科、单位比较、克制推荐、经济及伤害计算器 |
| [reports/players-matchup-esports.md](players-matchup-esports.md) | 玩家、战绩、对局详情、赛事、公开接口与桌面桥接 |
| [reports/native-backend.md](native-backend.md) | Rust 关键函数伪代码、游戏日志依据、桥接契约及原生分析限制 |
| [scripts/extract-assets.cjs](../scripts/extract-assets.cjs) | 可复核的资源提取脚本，不执行目标程序、不覆盖提取文件 |

## 已恢复的代码与数据

已提取 4,446 个文件，解压后共 54,989,668 字节：8 JS、1 CSS、978 JSON、1 HTML、3,444 张 PNG/WebP/JPG，以及 12 个字体文件、2 个文本文件。978 份 JSON 均可解析。

内置流程索引为 451 篇，每篇包含中英文版本。百科快照自报 25 文明、1,110 单位、728 建筑、1,915 科技、348 能力。这是安装包数据，不代表实时服务当前内容。

目标 EXE SHA-256：`a8b71a3a85178907e8616e329f01370de974048638a18e2c28943a9262984245`。

React 前端实现和 CSS 已恢复为可阅读的发行代码；未发现 source map，无法恢复原始 TSX 文件树、注释、完整变量名、构建配置。Rust 后端编译成机器码，其反编译结果只能称为伪代码，不能称为原始 Rust 源码。目录内没有伪造作者源码。

## 查看页面

装有 Node.js 时运行 [预览前端.bat](../预览前端.bat)，再访问 `http://127.0.0.1:58434`。此方式展示提取的网页前端，Tauri 的全局快捷键、原生悬浮窗、日志检测、磁盘同步等功能需要原始桌面宿主；外部在线服务也受网络影响。此预览入口不是重构出的完整桌面工程。

## 证据与限制

REA 成功完成 PE 资源检查和前端静态扫描：8 个 JS 均解析成功，访问 480,118 个 AST 节点；主包的深层语义图及部分第三方库因资源预算不完整，因此报告以实际代码追踪补足，不宣称所有分支运行验证。

REA 的原生默认全程序分析超时已记录在 `native/rea-timer-search.json`。另用同一 Ghidra 12.1.4 引擎对 PE 异常表界定的 21 个业务候选函数做定向反编译，16 个成功导出，5 个未完成。可读结果集中在 `native/decompiled/`，字符串前缀注释版在 `native/annotated-pseudocode/`；选择规则及每次尝试见 `native/decompilation-index.json`。这是补充 Ghidra 产物，不冒充 REA 返回的 Evidence；反编译质量和原生覆盖缺口见原生报告。
