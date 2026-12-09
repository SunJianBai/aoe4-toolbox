# 第三方代码、数据与素材

本仓库包含项目自编代码、从既有工具迁移的代码，以及第三方发行版前端、数据和素材。它们不应被视为采用同一份开放许可证；本仓库不替第三方权利人授予额外许可。

## Age 4 Game Box

`extracted/` 为用户提供的 Age 4 Game Box 安装包中提取的前端发行资源；`readable/` 为部分资源的格式化副本。它们不是恢复出的原始 TSX / Rust 工程。`desktop/prepare_web.py` 及相关补丁在这些发行资源上构建合并版，原始提取目录保持独立。

原始程序 EXE、原生反编译数据库和浏览器用户资料不在仓库中。第三方发行代码及其素材的权利仍归原作者或相应权利人所有。

## 流程与公开数据

- [AOE4 Guides](https://aoe4guides.com/)：玩家流程、流程作者信息及相关内容。
- [AOE4 World](https://aoe4world.com/)：公开玩家资料、排名、战绩等在线查询来源。
- [aoe4world/data](https://github.com/aoe4world/data)：游戏实体数据、图标和相关资料来源。

流程作者、链接等字段保留在原有数据中。外部在线服务遵循各自的使用要求；仓库包含的离线快照不代表网站当前的完整数据。

## 游戏素材、字体与依赖

Age of Empires IV 及其游戏图标、美术等内容归 Microsoft 及相关权利人所有。项目包含发行版使用的 Inter、Cinzel 字体资源，字体权利归各自作者所有。

Python 依赖列于 `desktop/requirements.txt`，其许可分别由对应项目提供；使用或再分发应核实各自的许可条件，包括 Qt / PyQt 与 Qt WebEngine 的要求。

来源链接和署名只用于标明来源，不代替相应的使用或再分发授权。
