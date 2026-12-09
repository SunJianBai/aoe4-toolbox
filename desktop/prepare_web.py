"""Build a separate runnable frontend from immutable extracted artifacts."""
import json
import re
import shutil
from pathlib import Path

ROOT=Path(__file__).resolve().parent
WEB=ROOT/'web'
source=ROOT.parent/'extracted'
WEB.mkdir(exist_ok=True)
# Files are copied, not linked; the recovered evidence stays immutable.
shutil.copytree(source,WEB,dirs_exist_ok=True)
# Reuse the user's original toolbox artwork; keep extracted evidence unchanged.
shutil.copy2(ROOT/'legacy/assets/aoevillager.png',WEB/'toolbox-icon.png')
for name in ('desktop-bridge.js','toolbox-addons.js','toolbox-addons.css','global-hotkeys.js','overlay-settings.js','form-controls.js','form-controls.css','flow-runtime.js','flow-scroll.js','flow-overlay.css'):
    shutil.copy2(ROOT/name,WEB/(name if name=='desktop-bridge.js' else 'assets/'+name))
practice=ROOT/'legacy/assets/practice'
shutil.copytree(practice,WEB/'practice',dirs_exist_ok=True)
from legacy.aoevillager.practice_catalog import HIDDEN_COMMON
catalog=json.loads((practice/'catalog.json').read_text(encoding='utf-8'))
catalog['available']={c['id']:[b for b in catalog['buildings'] if b['civ']==c['id'] or (b['civ'] is None and b['id'] not in HIDDEN_COMMON.get(c['id'],()))] for c in catalog['civilizations']}
(WEB/'practice/catalog.json').write_text(json.dumps(catalog,ensure_ascii=False),encoding='utf-8')
html=(source/'index.html').read_text(encoding='utf-8')
html=html.replace('/favicon.png','/toolbox-icon.png?v=1')
html=html.replace('<script type="module"', '<script src="qrc:///qtwebchannel/qwebchannel.js"></script>\n    <script src="/desktop-bridge.js"></script>\n    <link rel="stylesheet" href="/assets/toolbox-addons.css">\n    <script type="module"',1)
html=html.replace('</head>','<link rel="stylesheet" href="/assets/form-controls.css">\n<link rel="stylesheet" href="/assets/flow-overlay.css">\n</head>')
(WEB/'index.html').write_text(html,encoding='utf-8')
main=WEB/'assets/index-D5ybXYOu.js'
js=(source/'assets/index-D5ybXYOu.js').read_text(encoding='utf-8')
js=js.replace('/brand-mark.png','/toolbox-icon.png?v=1').replace('/favicon.png','/toolbox-icon.png?v=1')
old='i.jsx($t,{path:"/tools",element:i.jsx(See,{})})'
new=old+',i.jsx($t,{path:"/training",element:i.jsx(TrainingTool,{})}),i.jsx($t,{path:"/practice",element:i.jsx(PracticeTool,{})})'
if old not in js:raise RuntimeError('原始路由结构已变化，请更新适配脚本')
js=js.replace(old,new,1)
js=js.replace('element:i.jsx(See,{})','element:i.jsx(EnhancedTools,{children:i.jsx(See,{})})',1)
old='{to:"/codex",label:e.nav.codex}'
if old not in js:raise RuntimeError('原始导航结构已变化')
js=js.replace(old,'{to:"/training",label:"自动训练村民"},{to:"/practice",label:"快捷键练习"},'+old,1)
js=js.replace('["/codex","/calc","/counter","/players","/esports","/tools"]','["/training","/practice","/codex","/calc","/counter","/players","/esports","/tools"]')
js=js.replace('帝国时代4游戏盒子','帝国时代 4 工具箱')

def replace_once(text, before, after=''):
    if text.count(before)!=1:
        raise RuntimeError('发行版结构发生变化，无法应用页面补丁：'+before[:80])
    return text.replace(before, after, 1)

def replace_region(text, begin, end, replacement=''):
    start=text.index(begin)
    stop=text.index(end,start)
    return text[:start]+replacement+text[stop:]

# Remove the voice entry/dialog and the entire app-updater UI, timers and bridge wrappers.
# Immutable extracted/readable evidence is deliberately retained, not rewritten.
js=replace_once(js,',i.jsx("button",{type:"button",onClick:()=>p(!0),"data-testid":"nav-kook-lobby",className:"titlebar-link",children:e.nav.kookLobby})')
js=replace_once(js,',i.jsx(LS,{open:u,onOpenChange:p,url:DF,strings:e.kookLobby,testId:"kook-lobby-dialog"})')
ff_start=js.index('function FF(')
ff_end=js.index('var BF=',ff_start)
ff=replace_once(js[ff_start:ff_end],'[u,p]=f.useState(!1),')
js=js[:ff_start]+ff+js[ff_end:]
js=replace_once(js,',DF="https://www.kookapp.cn/app/channels/4532853126363865/6418835825801701"')
js=replace_once(js,',i.jsx(hL,{})')
js=replace_region(js,'async function qS(','function LS(')
js=replace_region(js,'function gL(','function fL(')
js=replace_region(js,'function FS(','function nL(')
panel='function iL(){return i.jsxs(i.Fragment,{children:[i.jsxs(eo,{children:[i.jsx($i,{className:"font-display",children:"全局快捷键"}),i.jsx(mr,{children:"点击一项后按键，支持单键或组合键。"})]}),i.jsx(GlobalHotkeysPanel,{})]})}'
js=replace_region(js,'function iL(','function rL(',panel)
js='import{GlobalHotkeysPanel}from"./global-hotkeys.js";\nimport{TrainingTool,PracticeTool,EnhancedTools}from"./toolbox-addons.js";\n'+js
from patch_overlays import patch_main, patch_runner
from patch_form_controls import patch_inputs
js=patch_main(js)
main.write_text(patch_inputs(js),encoding='utf-8')
(WEB/'assets/BuildOrderRunner-CxoKvADd.js').write_text(patch_inputs(patch_runner(ROOT.parent/'readable/assets/BuildOrderRunner-CxoKvADd.js')),encoding='utf-8')
# Lazy editor/other recovered chunks use the same semantic input factory too.
for chunk in (WEB/'assets').glob('*.js'):
    if chunk.name in ('index-D5ybXYOu.js','BuildOrderRunner-CxoKvADd.js') or not (source/'assets'/chunk.name).exists():continue
    chunk.write_text(patch_inputs(chunk.read_text(encoding='utf-8')),encoding='utf-8')
shim=WEB/'assets/tauri-shim-CNFx8Mpi.js'
shim.write_text(replace_once(shim.read_text(encoding='utf-8'),'checkForUpdate:()=>t("check_for_update"),downloadUpdate:()=>t("download_update"),installUpdate:e=>t("install_update",{file:String(e)}),onUpdateProgress:e=>n("aoe:update-progress",e),'),encoding='utf-8')
print('Frontend prepared: original routes + training + practice')
