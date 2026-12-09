# 玩家、对局、悬浮对阵与赛事功能：静态代码分析

分析对象为 EXE 内提取的前端产物。行号均以 `readable/assets/index-D5ybXYOu.js` 为准；Tauri 桥接另见 `readable/assets/tauri-shim-CNFx8Mpi.js`。未执行目标程序，未读 WebView 用户数据。这里确认的是代码实现及调用关系，不等于所有远程服务已实测可用。

## 页面与入口

| 页面 | 入口函数 | 位置 | 功能 |
| --- | --- | --- | --- |
| `/players` | `FJ` | 71424；路由 90434 | 玩家搜索、直接粘贴 ID/链接、天梯榜、最近访问玩家 |
| `/players/:id` | `wQ` → `mA({profileId})` | 73428 | 他人资料、近期战绩，和“我的”页共用实现 |
| `/me` | `mA` | 72622 | 自动/手动确认本机玩家、资料、近期表现、游戏列表、自定义头像 |
| `/players/:playerId/game/:gameId`、`/me/game/:id` | `O4` | 73846 | 对局基本信息、双方队伍、表现评分、官方统计文件经济数据 |
| `/matchup` | `tX` | 75454 | 对阵查询与悬浮窗拼装：双方等级、天梯分、常用文明、对手情报、本地攻略、备忘 |
| `/esports` | `qX` | 78523 | Liquipedia 赛事目录、搜索、等级和预选赛筛选、当前与即将开始赛事 |
| `/esports/*` | `_ee` | 81056 | 单赛事概览、选手、地图池、赛程/对阵树、小局地图文明、预计算文明统计 |
| `/postgame` | 根路由 | 90502 | 原生赛后窗口；点击详情跳到最近一场个人战绩 |

## 远程访问不是网页直接跨域调用

`GW` / `KW` / `wT` / `ds`（35988–36056）将远程请求统一交给 `window.aoeDesktop.remoteFetch`，桥接转为 Rust 指令 `remote_fetch`。普通 Web 环境回退到同源 `/api/remote?url=...&ttl=...&force=1`。所以直接把静态页面放入浏览器，不能认为所有联网功能都会自行工作：还需要 Tauri 后端或该代理接口。

`Lc` 是进程内 `Map` 缓存，条目含 `{at, ttlMs, value}`；`bT` 读取并检查过期，`yT` 写入，`WW(prefix)` 按前缀清空。文本与解析后的 JSON 分开缓存，文本 key 加 `#text`。另有 React Query 查询缓存。前端缓存 TTL 明确：搜索和玩家资料 10 分钟、战绩 5 分钟、榜单 30 分钟、官方战绩 10 分钟、Liquipedia 底层 6 小时。错误映射 offline / not-found / rate-limited / bad-response / unavailable；429、404、坏数据通常不重试，其余最多额外两次（`Dm`、`Hm`）。Rust 层是否持久化磁盘缓存，需后端反编译补证。

| 服务 | 地址/参数 | 封装函数 |
| --- | --- | --- |
| 玩家搜索 | `https://aoe4world.com/api/v0/players/search?query=...` | `zw`，36079 |
| 玩家资料 | `https://aoe4world.com/api/v0/players/{id}` | `Pw`，36089 |
| 玩家战绩 | `https://aoe4world.com/api/v0/players/{id}/games?limit=20&page=1&leaderboard=...` | `Lm`，36095 |
| 榜单 | `https://aoe4world.com/api/v0/leaderboards/{mode}?page=1&profile_id=...` | `ZW`，36106 |
| 单场 | `https://aoe4world.com/api/v0/games/{gameId}` | `YW`，36118 |
| 官方计数器 | `https://aoe-api.worldsedgelink.com/community/leaderboard/getRecentMatchHistory?title=age4&profile_ids=[{id}]` | `XW`，36188 |
| 官方统计下载目录 | `https://aoe-api.worldsedgelink.com/community/leaderboard/getReplayFiles?title=age4&matchIDs=%5B{id}%5D` | `tG`，36203 |
| 赛事内容 | `https://liquipedia.net/ageofempires/api.php?action=parse&format=json&prop=text%7Csections%7Cwikitext&page=...&redirects=1` | `oG`，36222 |

## 玩家搜索、身份与个人战绩

`FJ` 默认在排行榜标签。支持 rm_solo、rm_team、qm_1v1、qm_2v2 榜单，代码当前只请求第 1 页。用户名至少 3 字符；ID/HTTP 链接若可提取至少 3 位数字则直接进入资料页。最近玩家写入 `aoe4bo:recentPlayers`，按 ID 去重、最新优先、最多 6 条（`iA/Xb`，71387–71410）。榜单展示头像、国家、ELO、胜率、场次，胜率 >=55% 绿色、<45% 红色。

“我的”身份来源顺序由 `yv`（72578）决定：优先向原生 `matchup_roster` 获取 `selfProfileId` 与同名玩家，再回退 localStorage `aoe4bo:me`。不是登录 Steam，也不是读取用户密码。找不到时允许输入 Steam ID / profile ID / AOE4 World 玩家链接搜索：`mQ` 先匹配精确 steam_id 或 profile_id，否则使用首个搜索结果。资料补全由 `pQ` 保存名字、Steam ID、国家和头像。自选头像支持选择文件和拖拽，`HJ`（71919）中央裁成正方形并缩至 192×192，以 WebP 0.9 或 PNG data URL 保存在 `aoe4bo:me:avatar`，可重置。

`mA` 请求最近 20 场，允许全部/单挑/团队筛选，计算筛选内胜率、平均 KD、平均时长、当前连胜/连败。团队模式单独查看 2v2/3v3/4v4 的排位分；在 profile 的不同字段间回退，必要时从对应最近对局 MMR 回退（`A4/z4`，72607 附近）。他人页面由 `wQ` 共用 `mA`，不会覆盖“我的”身份。

官方 `counters` 是字符串或对象，`QW` 解析为统一结构；缺省非有限数按 0 处理，但所有关键指标都为空时返回 null。AOE4 World 战绩和官方计数器以 `matchId:profileId` 连接（`eG/xT/sA`），没有计数器时仍可显示基本战绩，不能把缺失计数器当成真实性能 0 分。官方最近战绩可覆盖范围有限，旧场次可能拿不到详细计数器。

## 自定义表现评分不是官方分数

`nQ`（72137–72309）采用以下规则计算 0–100 分，所有子指标夹在 [0,1]：

- 交换效率：KD / 2.5，权重 32%；死亡 0 时 KD 直接取击杀数。
- 击杀量：击杀 / 参照最大击杀，权重 26%。队伍超过 2 人时参照本队最大值，否则参照全场最大值。
- 发展：`unitprod + 2*bprod + 3*upg` / 全场最大值，权重 22%。
- APM：`totalcmds / gt * 60` / max(60, 全场 APM)，权重 10%。
- 在场：`1 - inactperiod / gt`，权重 10%。

按四舍五入分数排序，胜方最高 MVP，败方最高 SVP；1v1 不授予这些团队标签。小于 180 秒只给基本结果，不给“躺赢/拖累”标签。三人以上队伍才会产生后两标签：胜队最低非挂机者低于队内中位分的 60% → carried，败队最低非挂机者低于全场均分的 60% → liability；不活跃时间超过 35% 为 idle。迁移时应保留“自定义评分”的含义，不能包装为官方评价或真实实力。

## 单场经济统计：专门解码官方二进制

`O4` 请求单场与官方 counters，并调用 `LQ`（73801 左右）加载经济数据。`qQ`（73751）查询官方 `getReplayFiles`，仅保留 `datatype===1 && size>0`，按文件体积降序尝试。`remote_fetch_binary` 返回 base64，`kQ` 转 Uint8Array 后由浏览器 `DecompressionStream('gzip')` 解压。它解析的是统计摘要，不是把 replay 文件当作源码或直接播放录像。

`AQ/zQ/RQ/MQ`（73520–73735）自建 Relic Chunky 解析器：校验 16 字节魔数、容器版本 4/1、根 `FOLD STLI` 版本 3006、玩家 `STPD` 版本 2034；限制 8 MiB、4096 块、嵌套 8 层、数组最多 10000，检查时间递增、不超过对局时长以及字典必须含食木金石。补丁只允许 `[9737,10056,11308,12182,12260,12303,12388]`，其他补丁明确拒绝。可恢复累计采集/消费、分时资源快照、经济/军事/社会/科技/总分相关样本。官方文件多份时优先选末样本离结束 60 秒内者，否则选覆盖最长者。

`YQ`（75112）将队伍总采集、总消耗与逐玩家四资源、合计、每分钟采集显示为表；每分钟值以整场 duration/60 为分母。不可把二进制格式支持白名单删除后假定新补丁也兼容。该数据链需要桌面二进制下载桥接，普通浏览器会返回 unsupported。缺文件、下载失败、解析失败均单独提示。

## 对阵拼装与桌面悬浮

`tX` 同时维护 1v1/2v2/3v3/4v4、assemble/pure 展示、模块选择、密度、队伍弹出、自动展开、交互开关等设置。`vG`（36936）保存配置。可选模块明确为 map、rank、record、streak、civs、guides、intel、notes、autoCollapse（34786 起）。对阵卡合并在线玩家资料、双方各最近 50 场、本地流程库及文明备忘。备忘存 `aoe4bo:matchupNotes`，按文明键存储，截断至 60 字符（`Iw/mG/ST`，36703 附近）。推荐流程按己方文明挑本地自建最多 2 篇、预设最多 2 篇；点击预设会复用已有 source 相同条目，或导入后打开。

`ET`（36751）规范化 `matchup_roster` 原生返回：ok、inGame、phase(queue/playing/idle)、map、matchId、selfProfileId、players(profileId/name/civ/slot/team/ranking)、logMtime。前端 4 秒轮询，玩家组合或 matchId 未变则避免重复处理。按人数推定 1v1/2v2/3v3/4v4，按日志当前文明覆盖根据历史推断的文明。团队 `RT`（36818）为每名玩家各取资料和最近 10 场，按 self 的 team 分成两队、slot 排序，每 3 名请求错开 350ms 减少瞬时并发；双方重点卡仍另取最近 50 场。自动弹窗要求检测 inGame，团队还受 teamPopup 开关控制。原生窗口由 open/close_matchup_overlay、set_matchup_interactive、set_matchup_stage、set_matchup_hotspot 管理。设置存 `aoe4bo:matchupOverlay`（36893）。

桌面悬浮本身使用另一套 React 窗口内容（约 36975 起），再次轮询同一 roster 与在线玩家数据。`setMatchupHotspot` 把前端计算的可交互矩形送给原生，配置变化和窗口 resize/scroll 后重算，卸载时清空。前端按钮打开本机路线经 `open_matchup_route` 回主窗，再由 `aoe:matchup-open-route` 导航。这为“穿透底图 + 少量热点可点”的实现提供直接接口证据；Windows 点命中算法、实际置顶实现必须以 Rust 反编译确认。

`Bc` 将 profile 与最近对局归一化；`jT` 计算常用文明占比、对局时长中位数、20 分钟内结束比例等，不能据此推断当前已建建筑或隐藏单位。前端只是利用公开战绩与本机 roster，不存在这里已证实的全地图读取。

## 赛事目录和赛程

赛事目录通过 Liquipedia `action=parse` 取 HTML/sections/wikitext。`PA`（78267）用 DOMParser 从 HTML 表格抽取列表。`qX` 筛选赛事名/地点/冠军/亚军文字、S/A/B/C/其他档位、是否含预选赛；`MA` 解析日期，把进行中、即将开始、往年已结束分组，即将开始仅显示最早 4 项，其余按年份倒序。页面保存来源与 CC BY-SA 3.0 链接。

赛事详情 `TX` 抽信息框、参赛者、地图池；地图池 HTML 取不到时 `QX` 从 wikitext 回退。`JX` 优先解析 `{{Match...}}`/Bracket 模板并提取双方、比分、BO、日期、小局地图和文明；缺少 wikitext 轮次时 `FX` 从 HTML 对阵回退。`Y4/BA/ng/uee` 等绘制轮次与 SVG/布局连线，区分胜者、败者、总决赛；点击选手后侧栏列出相关场次。该逻辑依赖上游模板结构，结构变更可能造成部分赛事解析缺失。

赛事刷新分两层：底层 Liquipedia TTL 6 小时，页面 `EA/jX`（78073–78124）以 30 分钟为 staleTime，每 30 分钟可见时强制刷新；重新回到可见时若上次强制刷新超 30 分钟也刷新。上次强制刷新时间写 localStorage `aoe4bo:esports:refreshed:{page}`。手动刷新设置 force 跳过底层缓存。

文明赛事统计不是现场抓取全部选手战绩。`bee`（80994）直接读内置 `/aoe4/tournaments/stats/{赛事路径规整slug}.json`，没有则隐藏。`hee/pee` 展示小局数、文明数、参赛人数、至少 4 场才参与评级的文明，并按 50% 先验收缩后的胜率作排序、选取率/修正胜率散点图。S/A/B/C 阈值为 62/55/48%；`shrunkWinRate` 是内置 JSON 已算好的字段，当前读取函数没有重算先验公式。页内文字明确为 AOE4 World 对局加 Liquipedia 名单预计算，不能声称是全赛事即时精确统计。部分内置文件自身是零场次，例如 `rising-empires-weeklies-186-the-warchief-club.json` 为 games=0、civs=[]，意味着内置目录存在并不保证有有效统计。

## 全局快捷键、更新与比赛事件

`tauri-shim` 用一层 `aoeDesktop` 兼容接口把前端接到 38 个不同的字面量原生指令；对象同时设置 `isElectron:true` 和 `isTauri:true`，这是旧接口兼容，并不能据此说程序基于 Electron。实际存在 Tauri internals 才安装桥接。

默认全局快捷键 `DS/m0`（22301）：Shift+F1 上一步，F2 下一步，F3 启停，F4 重置，F5 交互，F6 显隐，F7 模式，F8 透明度，F9 关闭悬浮。前端录制要求 Ctrl/Alt/Shift/Meta 至少一修饰键，主键允许字母、数字、F1–F12 和 Space/Home/End/PageUp/PageDown/Insert/Delete。保存调用 set_hotkey，处理 conflict/invalid/unavailable；原生广播 `aoe:hotkeys-changed` 更新显示，reset_hotkeys 恢复默认。此处“启停”是流程计时/悬浮导航，不能直接等同自动按键生产村民。

比赛同步桥接：get_match_state 返回 startedAt/paused/pausedAt/elapsedMs；`Pae`（22180）优先用原生 elapsedMs，缺省才用当前时间减 startedAt。监听 `aoe:match-started`、`aoe:match-pause` 用于流程跟随；timer_trace 是诊断消息通道。

更新桥接：check_for_update → download_update → install_update(file)，并监听 `aoe:update-progress`。前端 qS/Yq/Jq/Qq（22212–22243）捕获异常并返回 null；真正最新版本清单 URL、下载校验、安装方式需要原生实现证据，不能只凭按钮认为具备签名校验。

赛后小窗 `uae`（90285）只是一条“本局已结束”的提示卡，提供“查看本局详情”和关闭按钮，30 秒后自动关闭；提示数据同步约需 1 分钟。点击调用原生 `postgame_open_detail`。主窗 `mae/pae`（90343）监听 `aoe:postgame-open`，识别我的 profile，清空 `aoe4world:games` 缓存，请求最近 5 场，选 started_at 距当前不超过 30 分钟的一场打开，否则回 `/me`。这是时间窗口匹配，不保证能永远精确锁定刚结束那场。

## 尚需原生反编译确认

1. `matchup_roster` 从哪些文件解析阵容，何时识别排队/开局/结束，日志路径和格式兼容。
2. timer 如何扣掉暂停时间、如何识别切出游戏；前端只证明事件和字段存在。
3. global-shortcut 实际注册、冲突回滚、持久化热键文件、卸载清理。
4. overlay 的 Win32 窗口样式、热点命中、点击穿透、位置尺寸保存。
5. remote_fetch 的域名范围、HTTP 超时、缓存目录、二进制下载限制。
6. 更新包来源、完整性/签名验证、启动安装程序的行为。

以上六项不能靠接口名称或字符串恢复完整 Rust 原始源码，需与 REA 原生函数伪代码交叉核对。
