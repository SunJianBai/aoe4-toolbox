"""Bounded patches against the immutable recovered frontend snapshot."""
from pathlib import Path

def once(s,old,new=''):
    if s.count(old)!=1:raise RuntimeError('Overlay patch anchor changed: '+old[:90])
    return s.replace(old,new,1)

def region(s,start,end,new=''):
    a=s.index(start);b=s.index(end,a);return s[:a]+new+s[b:]

def patch_main(js):
    js='import{OverlaySettingsPanel,OverlaySettingsButton}from"./overlay-settings.js";\n'+js
    js=once(js,'children:[i.jsx("header",{ref:x,','children:[i.jsx(BoxOverlayDialogs,{}),i.jsx("header",{ref:x,')
    js=once(js,'v==="mine"?i.jsxs(i.Fragment,','i.jsx(OverlaySettingsButton,{}),v==="mine"?i.jsxs(i.Fragment,')
    old='i.jsx("button",{type:"button",disabled:!ae,title:ae?void 0:t.overlayNotOpen,onClick:()=>{Ma()},className:"rounded border border-border px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted disabled:opacity-50 focus-ring",children:ce?t.lockOverlay:t.moveOverlay})'
    new='i.jsxs("label",{className:"box-matchup-lock",children:[i.jsx("input",{type:"checkbox",checked:!ce,onChange:()=>{Ma()}}),"锁定穿透"]})'
    js=once(js,old,new)
    # Call the supported Qt bridge directly; no delayed Tauri dynamic import during a mouse press.
    a=js.index('function SG(');b=js.index('if(p==="edge")',a)
    segment=js[a:b]
    start=segment.index('he=Q=>{');segment=segment[:start]+'he=Q=>{if(a.interactive&&Q.button===0&&!Q.target?.closest("button,a,input,select,textarea"))window.aoeDesktop?.startWindowDrag?.()};'
    js=js[:a]+segment+js[b:]
    js=js.replace('ce&&window.aoeDesktop?.setMatchupInteractive?.(!0)','window.aoeDesktop?.setMatchupInteractive?.(ce)').replace('ce&&fe.setMatchupInteractive?.(!0)','fe.setMatchupInteractive?.(ce)')
    # Open directly; the former launcher selected a visible slice length.
    js=region(js,'function s3(','function TB(','''function s3(id){SB(id)}
function SB(id){if(MS(id))return;const route=`/build/${id}/run`;window.open(route,jB,kB)||window.open(route,"_blank","noopener")}
function CB(){return null}
''')
    js=js.replace('自动 / 手动推进','回到当前时间步骤').replace('自动/手动推进','回到当前时间步骤').replace('Auto / manual advance','Return to current time step')
    js+='''\nfunction BoxOverlayDialogs(){const[kind,setKind]=f.useState(null);f.useEffect(()=>{const fn=e=>setKind(e.detail?.kind||"flow");window.addEventListener("box:open-overlay-settings",fn);return()=>window.removeEventListener("box:open-overlay-settings",fn)},[]);return i.jsx(gr,{open:!!kind,onOpenChange:v=>{if(!v)setKind(null)},children:i.jsxs(Oi,{className:"box-overlay-dialog sm:max-w-xl",children:[i.jsxs(eo,{children:[i.jsx($i,{className:"font-display",children:kind==="training"?"训练状态悬浮窗设置":"流程悬浮窗设置"}),i.jsx(mr,{children:"修改自动保存。"})]}),kind&&i.jsx(OverlaySettingsPanel,{kind},kind)]})})}\n'''
    return js

def patch_runner(source):
    s=Path(source).read_text(encoding='utf8')
    s='import{useRunnerSettings}from"./overlay-settings.js";\nimport{useFlowRuntime,FlowStepList}from"./flow-runtime.js";\n'+s
    s=once(s,'function Vt() {','function Vt() {\n  const box=useRunnerSettings();')
    s=once(s,'[q] = n.useState(Bt),','q = 0,')
    s=once(s,'    q = 0,\n    { fontSize: N } = qe(),\n    [E, k] = n.useState(() => je(window.innerWidth));','    q = 0;')
    # The list's width-only observer owns bounded typography, never native geometry.
    a=s.index('  (n.useEffect(() => {',s.index('function Vt()'))
    b=s.index('  const b = n.useRef',a)
    s=s[:a]+s[b:]
    s=once(s,'      const e = (t) => {\n        switch (t.code) {','      const e = (t) => {\n        if(t.target?.closest?.("button,a,input,select,textarea,[contenteditable]"))return;\n        switch (t.code) {')
    s=once(s,'O = n.useRef(!b.current),','O = n.useRef(false),')
    # Native geometry is authoritative: no restore/ResizeObserver loop back into the window.
    a=s.index('    n.useEffect(() => {\n      if (!s) return;\n      const e = b.current;')
    b=s.index('    a === void 0)',a)
    s=s[:a]+s[b:]
    s=once(s,'  Je();','  n.useEffect(()=>{D(!box.locked);Ie(!!box.collapsed)},[box.locked,box.collapsed]);\n  Je();')
    s=once(s,'toggleMode: _,','toggleMode: legacyToggleMode,')
    s=once(s,'    re = n.useRef(v);','''    re = n.useRef(v);
  const flow=useFlowRuntime({steps:a?.steps,selected:l,setSelected:g,elapsed:Y,identity:c});
  const _=flow.returnToTime;''')
    # Replace the old monotonic-from-selected-index advance effect entirely.
    a=s.index('    n.useEffect(() => {\n      if (!a || !j || !v) return;')
    b=s.index('    n.useEffect(() => {\n      if (!a) return;',a)
    s=s[:a]+s[b:]
    s=s.replace('g((o) => Math.min(a.steps.length - 1, o + 1))','flow.select((o) => o + 1)')
    s=s.replace('g((o) => Math.max(0, o - 1))','flow.select((o) => o - 1)')
    s=s.replace('g((t) => Math.max(0, t - 1))','flow.select((t) => t - 1)')
    s=s.replace('g((t) => Math.min(a.steps.length - 1, t + 1))','flow.select((t) => t + 1)')
    s=s.replace('(L(), g(0))','(L(), flow.select(0))')
    s=s.replace('(t.preventDefault(), L(), g(0))','(t.preventDefault(), L(), flow.select(0))')
    s=once(s,'}, [a, T, L, _]),','}, [a, T, L, _, flow.select]),')
    s=once(s,'}, [a, T, L, _, te]),','}, [a, T, L, _, te, flow.select]),')
    s=once(s,'const We = a.steps.slice(l, l + q),','const We = a.steps,')
    s=once(s,'me = () => g((e) => Math.min(w - 1, e + 1)),','me = () => flow.select((e) => e + 1),')
    s=once(s,'pe = () => g((e) => Math.max(0, e - 1)),','pe = () => flow.select((e) => e - 1),')
    a=s.index('    $e = (e) => (t) => {');b=s.index('    Be = !h',a)
    s=s[:a]+'''    $e = edge => event => {if(!s||!d)return;event.preventDefault();event.stopPropagation();window.boxNative.invoke('overlay_begin_resize',{edge})},
    Ye = ()=>{}, ge = ()=>{},
'''+s[b:]
    s=once(s,'? { opacity: H / 100 }','? { opacity: 1 }')
    s=once(s,'"relative flex flex-col text-foreground",','"flow-shell relative flex flex-col text-foreground",')
    s=s.replace('j && v && Le','v && Le')
    s=once(s,'"aria-label": j\n                          ? i.runner.manualMode\n                          : i.runner.autoAdvance,','"aria-label": "回到当前时间步骤",')
    s=once(s,'children: j ? i.runner.manualMode : i.runner.autoAdvance,','children: "回到当前时间步骤",')
    # All four settings controls now live in the library modal. Keep playback controls below.
    a=s.index('              r.jsxs("div", {\n                className: "flex items-center justify-end gap-1",')
    b=s.index('          Be &&',a)
    s=s[:a]+'''            ],
          }),
'''+s[b:]
    a=s.index('          r.jsx("div", {\n            onClick: X ? me : void 0,')
    b=s.index('          r.jsx("div", {\n            className: "absolute bottom-0',a)
    s=s[:a]+'''          r.jsx(FlowStepList,{steps:We,flow,selected:l,civ:ne,Card:yt,locked:box.locked,backgroundOpacity:box.backgroundOpacity,textOpacity:box.textOpacity}),
'''+s[b:]
    s=once(s,'className: "absolute bottom-0 left-0 h-0.5 w-full bg-muted",','className: "flow-list-progress",')
    return s
