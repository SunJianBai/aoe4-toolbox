# 帝国时代 4 工具箱

Windows 上的非官方《帝国时代 IV》工具。当前版本使用 React / CSS 页面与 Python / Qt WebEngine 桌面宿主，将流程库、战绩查询和实用工具整合在同一个窗口中。

本仓库沿用 `aoe4-readyroom` 的地址和提交历史；当前 `main` 已迁移为新版工程。旧版原生 Qt 界面及其代码仍可在 Git 历史中查看。

## 功能

- 自动训练村民：简单模式、自定义按键序列、文明训练时间预设、全局启停和独立状态悬浮窗；切换页面后可继续运行。
- 快捷键练习：文明选择、离线建筑图标、时代分组、学习与训练模式、错题练习和练习记录。
- 流程库：451 篇内置流程的中英文数据、本地流程编辑、导入导出、搜索与文明筛选。
- 流程跟练：置顶悬浮窗、连续步骤列表、按时间定位、上一步／下一步、背景与文本分别调整透明度。
- 我的战绩：玩家查询、排名、近期对局及对局详情。
- 对局信息查询：读取本地游戏日志，结合公开数据展示对阵信息与可配置的置顶卡片。
- 实用资料：文明百科、科技树、图鉴、单位比较、计算器、出兵助手及赛事页面。

在线查询功能需要网络；内置流程、游戏资料和练习图片随源码提供。原盒子的语音开黑大厅与应用自动更新入口已移除。

## 从源码运行

需要 Windows 和 Python 3.12。首次使用：

1. 下载或克隆本仓库。
2. 双击 `desktop\setup-desktop.bat`，安装依赖并生成前端文件。
3. 双击根目录的 `启动合并版.bat`。

也可以在仓库根目录执行：

```powershell
python -m venv desktop/.venv
desktop/.venv/Scripts/python.exe -m pip install -r desktop/requirements.txt
desktop/.venv/Scripts/python.exe desktop/prepare_web.py
desktop/.venv/Scripts/python.exe desktop/main.py
```

前端发行文件和素材已包含在 `extracted/`，不需要额外的 Node.js 或 npm 构建。`desktop/web/` 是生成目录，不纳入版本管理。

仅查看页面、禁止注册全局快捷键和发送训练按键时，可运行：

```powershell
desktop/.venv/Scripts/python.exe desktop/main.py --safe-preview
```

当前这次更新只同步源码，没有生成新版 EXE。[Releases](https://github.com/SunJianBai/aoe4-readyroom/releases) 中此前的 EXE 属于旧版，不对应本次新版工程。

## 配置与开发状态

本地设置、个人流程、浏览器资料和缓存保存在 `desktop/data/`，不会上传到仓库。原来安装的旧工具与新工程分开维护；首次启动可读取旧工具的训练设置，之后分别保存。

新版处于开发阶段。流程悬浮窗在部分透明渲染与交互场景下仍有重影反馈，尚未确认彻底修复；游戏日志适配、在线服务可用性和游戏内输入兼容性也需按实际环境验证。本次源码迁移不代表完成这些问题的验收。

自动训练默认步骤间隔为 150 ms，可自行调整；Windows 权限、游戏运行权限和输入间隔会影响游戏接收。使用前请确认游戏及对战平台规则。

## 工程目录

| 路径 | 内容 |
| --- | --- |
| `desktop/` | Python 桌面宿主、可读的 React 扩展页面、桥接与补丁脚本 |
| `desktop/legacy/` | 新版继续使用的按键引擎、训练配置、练习规则和图标；不含旧版界面 |
| `desktop/tests/` | 代码检查与安全预览探针，不属于正常启动流程 |
| `extracted/` | 复建页面需要的原始前端发行资源、图片与离线数据 |
| `readable/` | 格式化的发行版代码，其中流程页供补丁脚本使用 |
| `scripts/` | 前端预览和资源分析辅助脚本；分析脚本不参与正常启动 |
| `reports/` | 功能分析和既往排查记录，包含历史结论与验证限制 |

实现细节与维护说明见 [desktop/README.md](desktop/README.md)。分析记录中的原始 EXE、原生分析数据库、测试截图和浏览器用户资料不包含在仓库中，也不是运行依赖。

## 来源

界面基础与内置资料来自用户提供的 Age 4 Game Box 发行版；React / CSS 为恢复的发行代码，原始 Rust 源码没有恢复，桌面宿主由本项目重新实现。

- 流程来源：[AOE4 Guides](https://aoe4guides.com/)，保留数据中的作者及来源信息。
- 玩家战绩与公开统计：[AOE4 World](https://aoe4world.com/)。
- 游戏资料与图标：[aoe4world/data](https://github.com/aoe4world/data)。

游戏、第三方代码、流程正文、图标和字体的权利归各自权利人所有。来源说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。本项目与 Microsoft、AOE4 Guides、AOE4 World 及原盒子作者无官方关联。
