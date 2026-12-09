# 原生宿主：反编译与接口边界

## 方法与可信度

目标是 SHA-256 `a8b71a3a85178907e8616e329f01370de974048638a18e2c28943a9262984245` 的 Windows x64 PE。REA 的 `inspect_pe_resources` 已确认资源结构；REA 前端 AST 分析与导出证据保存在 `rea-evidence.json`。

REA 默认 Ghidra 全程序分析超过 330 秒限制。为避免只凭字符串猜测，补充脚本 `native-anchors.cjs` 从原始 PE 找到相关字符串地址、Rust 字符串切片、候选 RIP 相对引用，再以 PE `.pdata` 的函数边界选择业务函数；`TargetedDecompile.java` 对这些地址执行 Ghidra 12.1.4 定向反编译，不启动目标。

定向结果的完整尝试保存在 `native/targeted-pseudocode/` 和 `native/bounded-pseudocode/`；成功版本集中到 `native/decompiled/`，共 16 个，注释版在 `native/annotated-pseudocode/`。21 个候选中有 5 个 remote 相关函数未完成，索引及成功/失败状态见 `native/decompilation-index.json`。后者仅给只读数据地址补上字符串前缀，Rust 字符串不以 NUL 结尾，**注释可能拼接相邻字面量，实际长度以调用处长度参数为准**。候选引用不一定都是有效业务调用，因此以反编译函数中的实际调用和前端桥接交叉核对。

失败项为 `0x14028aa60`、`0x140431a50`、`0x140436810`、`0x14043aab0`、`0x1404402b0`。未将只含失败说明的文件放入成功结果目录。二次分析使用 `.pdata` 边界约束反汇编和函数体，并设单函数 20 秒预算；第一轮部分已成功输出的函数保留其原始结果。完整全程序分析也曾延长启动时限继续尝试，随后停止，诊断日志保存在 `native/rea-default-analysis.log`。

没有 whole-program autoanalysis 的定向结果包含未知函数名、推断错误的多层指针、未恢复类型、不可返回路径及类型传播警告。文件名是分析别名，不是作者符号；它们可用于定位和理解，不能直接编译成原程序，也不能把反编译器的 `invalidInstructionException` 当作真实发生过的应用崩溃。

## 已定位的核心函数

| 原始虚拟地址 | 文件/功能 | 直接证据 |
| --- | --- | --- |
| `0x14042d8b0` | `timer_watch.c`，读取本地状态并生成比赛事件 | 拼接 `warnings.log`、`playback`、`temp.rec`；匹配开始标记；发送 `aoe:match-started` 和 `aoe:match-pause` |
| `0x1408366e0` | `timer_timestamp_regex.c` | 构造正则 `\[(\d{2}):(\d{2}):(\d{2})\.(\d{3})\]`，用于日志时间戳 |
| `0x1408367d0` | `timer_pause_regex.c` | 构造 `SimulationController::Pause (\d)` 正则 |
| `0x1404f6b90` | `matchup_roster.c`，本局阵容解析候选主函数 | 拼接 Documents / My Games / Age of Empires IV / warnings.log；处理玩家、Steam 名称、profile ID、排队、开局、结算标记 |
| `0x1404fee10` | 悬浮窗口创建 | `src/overlay.rs` 引用关联，另见桥接接口 |
| `0x1403df160` | 快捷键相关 | `src/hotkeys.rs` 引用关联，另见前端动作和默认键 |
| `0x1403e2070` | `sync_write` 命令分发候选 | 明文命令在此函数引用，不能仅凭名称等同整个磁盘实现 |
| `0x1404f4680` | 对局悬浮热点 | 引用 `aoe:matchup-hotspot` |
| `0x1403edd30` | 赛后打开动作 | 引用 `aoe:postgame-open` |

另定位到 `src/remote.rs` 相关的 8 个函数，以及 `aoe:overlay-action` 相关处理函数，具体地址和范围见 `native/anchor-candidates.json` 与导出的 C 文件。这里不把所有包含源码路径字符串的函数都直接命名为原作者模块内的完整实现。

## 游戏开始、暂停和阵容的实现链

1. 宿主拼接 Documents / My Games / Age of Empires IV / warnings.log 路径。`matchup_roster.c` 207、227、247、291 行可见相应调用及切片长度；`OneDrive` 只是邻接字符串，尚未证实专门的 OneDrive 回退分支。
2. `timer_watch.c` 162 行读取 `AOE_MATCH_LOG` 环境变量以覆盖日志路径，缺省构造 `warnings.log`。353–357 行调用 `SetFilePointerEx` 从 `max(size−0x40000,0)` 开始读取，即从日志尾部最多约 256 KiB 处开始。592、626、649 行读取 `AOE_MATCH_FILE` 或构造 `playback/temp.rec` 路径；1164 行有 `Sleep(2000)`，为约两秒的原生监测间隔。此行号指注释版首次定向结果。
3. 开局时间与旧缓存不同时，982–1021 行构造 `startedAt` 后发送 `aoe:match-started`。1045–1102 行比较暂停状态，并构造 `paused`、`at`、`elapsedMs` 后发送 `aoe:match-pause`。这不是仅有事件名的推测。暂停时长的完整累计公式仍需进一步命名和验证。
4. 阵容函数处理 `GAME -- Human Player:`、`GAME -- Current Steam name is [`、`Match Started - [`、`ranking = `、`GAME -- Starting mission:`、`PostGameResultsPage` 等文本；还构造 `local.ini` 并搜索 `last_seen_level_profile_id=`。
5. 返回的 queue/playing/idle 状态和玩家数组由前端规范化；前端每 4 秒轮询，通过公开战绩 API 补充资料。`matchup_roster.c` 2240–2261 行构造并读取 `local.ini`，搜索 `last_seen_level_profile_id=` 作为本机 profile ID 的回退来源；末尾从文件 metadata 的 FILETIME 转 Unix 毫秒生成 logMtime。阶段选择见 1354–1407 行。**inGame 的条件并不排除 queue，不能视为已经开始正式比赛。** 详见 `players-matchup-esports.md`。
6. 流程 Runner 接收 `get_match_state`、`aoe:match-started`、`aoe:match-pause`，更新自己的时钟和自动步进。这条链路不需要假设存在游戏内存注入。

以上说明的是已定位函数和前端联动。没有据此声称整个程序绝不使用其他机制，也没有声称读取游戏所有实时单位或资源。

## 原生接口契约

`readable/assets/tauri-shim-CNFx8Mpi.js` 共出现 41 处桥接调用，去重后 38 个命令：

| 类别 | 命令 |
| --- | --- |
| 主窗口 | `close_current_window`、`window_minimize`、`window_toggle_maximize`、`window_state`、`start_drag` |
| 流程悬浮 | `open_overlay`、`set_overlay_height`、`set_overlay_size`、`set_interactive`、`set_hotspot`、`set_hotspot_rect`、`get_overlay_state` |
| 比赛状态 | `get_match_state`、`timer_trace`、`matchup_roster` |
| 对局悬浮 | `open_matchup_overlay`、`close_matchup_overlay`、`set_matchup_interactive`、`set_matchup_stage`、`set_matchup_hotspot`、`open_matchup_route` |
| 赛后 | `close_postgame`、`postgame_open_detail` |
| 文件/外链 | `export_file`、`open_external`、`open_url_window`、`sync_write`、`sync_delete`、`sync_scan` |
| 快捷键 | `get_hotkeys`、`set_hotkey`、`reset_hotkeys` |
| 更新 | `check_for_update`、`download_update`、`install_update` |
| 网络 | `remote_fetch`、`remote_fetch_binary` |
| 兼容设置 | `legacy_settings` |

每个调用的参数表达式及代码行号保存在 `code-index.json`。这张表是实际前端调用边界，不等于已经完整恢复每个 Rust 命令内部的全部错误分支。

### 窗口与热点

流程窗有普通穿透与局部热点模式：JS 计算可点击矩形，把开关和矩形送给 Rust；窗口尺寸由 `set_overlay_size(width,height,fromLeft,fromTop)` 调整。对局悬浮窗另有 stage、hotspot 和 route 控制，不能把两种悬浮窗当成同一套参数。

Win32 导入包含 SetWindowLongPtrW、SetWindowPos、GetForegroundWindow、RegisterHotKey、UnregisterHotKey 等；这些只是可用 API 的静态证据。具体窗口 style 位、命中测试分支以及前台限制，需要对应函数调用确认，不应仅凭导入名称作断言。

### 热键

包内默认值字符串包含 Shift+F1 到 Shift+F9，前端动作包括 prev/next/toggle/reset/mode/interactive/opacity/visibility/closeOverlay。Rust 依赖 `tauri-plugin-global-shortcut 2.4.1`，存在注册失败日志及 `hotkeys.json` 持久化线索。默认动作和快捷键显示详见前端报告；操作系统冲突处理仍需各分支核验。

### 网络与更新

原生 remote 模块明文含缓存字段 `base64`、`fetchedAt`、`cached`，二进制和普通响应的分流提示 `binary host: use remote_fetch_binary`，以及 `response too large`。默认更新端点为 `https://age4gamebox-1312685218.cos.ap-shanghai.myqcloud.com/tauri/latest.json`，存在 `AOE_UPDATE_URL` 覆盖线索、下载进度事件、update.zip 和安装状态字符串。

前端已明确有缓存/代理/更新调用；完整主机白名单、响应体限制、缓存 TTL 对强刷的处理、更新文件校验和实际安装动作不能仅靠这些字符串证明。此部分应以导出的 remote 伪代码进一步追踪为准，迁移时需要独立实现并验证。

## 仍未闭合的原生细节

- 文件截断/轮换、进程重启、已暂停状态的恢复细节；两秒监测循环和尾部读取已在上述函数确认。
- 不同安装平台和 OneDrive 文档目录的兼容顺序。
- `session_data.txt` 的具体消费者及相对于 warnings.log 的优先级。
- 全部 Hotspot 的 Win32 命中路径、拖动钳制和多屏 DPI 边界。
- JSON 同步的真实落盘目录、原子写入、删除和文件冲突处理完整性。
- 远程获取重定向/白名单/大小限制、缓存删除与更新校验的全部分支。

因此，本轮完成了全部前端页面能力的静态梳理和关键原生函数提取，未完成原生后端所有函数的逐条语义还原。迁移评估应保留这一区别。
