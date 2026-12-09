import {r as React} from './index-D5ybXYOu.js';
const h=(...args)=>React.createElement(...args);
const rpc=(name,args={})=>window.boxNative.invoke(name,args);
const actions=[
  ['trainingToggle','自动训练村民 · 启动 / 停止'],
  ['prev','上一步'],['next','下一步'],['toggle','播放 / 暂停计时'],
  ['reset','计时归零'],['interactive','解锁 / 上锁悬浮窗'],
  ['visibility','显示 / 隐藏悬浮窗'],['mode','回到当前时间步骤'],
  ['opacity','切换不透明度'],['closeOverlay','关闭悬浮窗'],
];
const names=Object.fromEntries(actions);
const codeNames={
  ControlLeft:'CTRL',ControlRight:'CTRL',AltLeft:'ALT',AltRight:'ALT',
  ShiftLeft:'SHIFT',ShiftRight:'SHIFT',MetaLeft:'WIN',MetaRight:'WIN',
  Space:'SPACE',Escape:'ESC',ArrowUp:'UP',ArrowDown:'DOWN',ArrowLeft:'LEFT',ArrowRight:'RIGHT',
  Backquote:'BACKQUOTE',Minus:'MINUS',Equal:'EQUALS',BracketLeft:'BRACKETLEFT',BracketRight:'BRACKETRIGHT',
  Backslash:'BACKSLASH',Semicolon:'SEMICOLON',Quote:'QUOTE',Comma:'COMMA',Period:'PERIOD',Slash:'SLASH',
  NumpadAdd:'ADD',NumpadSubtract:'SUBTRACT',NumpadMultiply:'MULTIPLY',NumpadDivide:'DIVIDE',NumpadDecimal:'DECIMAL',NumpadEnter:'ENTER',
  ContextMenu:'MENU',AudioVolumeMute:'VOLUMEMUTE',AudioVolumeDown:'VOLUMEDOWN',AudioVolumeUp:'VOLUMEUP',
  MediaTrackNext:'MEDIANEXT',MediaTrackPrevious:'MEDIAPREV',MediaStop:'MEDIASTOP',MediaPlayPause:'MEDIAPLAYPAUSE',
};
function token(e){
  if(codeNames[e.code])return codeNames[e.code];
  if(/^Key[A-Z]$/.test(e.code))return e.code.slice(3);
  if(/^Digit[0-9]$/.test(e.code))return e.code.slice(5);
  if(/^Numpad[0-9]$/.test(e.code))return e.code.toUpperCase();
  if(/^(F([1-9]|1[0-9]|2[0-4])|Tab|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|NumLock|ScrollLock|PrintScreen|Pause)$/.test(e.code))return e.code.toUpperCase();
  const vk=e.keyCode;
  return Number.isInteger(vk)&&vk>0&&vk<255?'VK_'+vk.toString(16).padStart(2,'0').toUpperCase():null;
}
export function GlobalHotkeysPanel(){
  const [keys,setKeys]=React.useState({}),[record,setRecord]=React.useState(null),[error,setError]=React.useState(''),[saved,setSaved]=React.useState(false),[busy,setBusy]=React.useState(false),[preview,setPreview]=React.useState('');
  const held=React.useRef([]),invalid=React.useRef(false),saving=React.useRef(false),alive=React.useRef(true);
  React.useEffect(()=>{
    alive.current=true;
    rpc('get_hotkeys').then(s=>{if(alive.current)setKeys(s.hotkeys)}).catch(e=>setError(e.message));
    const off=window.boxNative.subscribe('aoe:hotkeys-changed',setKeys);
    return()=>{alive.current=false;off();rpc('hotkeys_recording',{active:false}).catch(()=>{})};
  },[]);
  const cancel=()=>{setRecord(null);setPreview('');rpc('hotkeys_recording',{active:false}).catch(()=>{})};
  const start=async action=>{
    if(busy)return;
    if(record===action){cancel();return}
    setError('');setSaved(false);setBusy(true);
    try{await rpc('hotkeys_recording',{active:true});if(alive.current){held.current=[];invalid.current=false;saving.current=false;setPreview('');setRecord(action)}}
    catch(e){setError(e.message)}finally{setBusy(false)}
  };
  React.useEffect(()=>{
    if(!record)return;
    const down=e=>{
      e.preventDefault();e.stopImmediatePropagation();if(e.repeat||saving.current)return;
      const key=token(e);
      if(!key){invalid.current=true;setError('未识别此按键，请取消后重试');return}
      const chord=[...new Set([...held.current,key])];
      if(chord.length>5){invalid.current=true;setError('最多同时设置 5 个按键');return}
      held.current=chord;setPreview(chord.join('+'));
    };
    const up=async e=>{
      e.preventDefault();e.stopImmediatePropagation();
      if(saving.current||invalid.current)return;
      if(!held.current.length){const key=token(e);if(!key)return;held.current=[key]}
      saving.current=true;setBusy(true);
      try{
        const result=await rpc('set_hotkey',{action:record,accelerator:held.current.join('+'),recording:true});
        if(!alive.current)return;
        if(!result.ok){setError(result.error==='conflict'?`此按键已用于“${names[result.owner]||result.owner}”`:result.error||'保存失败');held.current=[];setPreview('');saving.current=false;return}
        setKeys(result.hotkeys);setSaved(true);setError('');cancel();
      }catch(err){setError(err.message);held.current=[];setPreview('');saving.current=false}
      finally{if(alive.current)setBusy(false)}
    };
    window.addEventListener('keydown',down,true);window.addEventListener('keyup',up,true);
    return()=>{window.removeEventListener('keydown',down,true);window.removeEventListener('keyup',up,true)};
  },[record]);
  const reset=async()=>{cancel();setBusy(true);setError('');try{const s=await rpc('reset_hotkeys');setKeys(s.hotkeys);setSaved(true)}catch(e){setError(e.message)}finally{setBusy(false)}};
  return h('div',{className:'box-global-hotkeys'},
    h('div',{className:'box-shortcut-list'},...actions.map(([action,label],index)=>h('button',{type:'button',key:action,disabled:busy,onClick:()=>start(action),'aria-pressed':record===action,className:'box-shortcut-row '+(record===action?'is-recording ':'')+(index===1?'box-shortcut-divider':'')},h('span',null,label),h('kbd',null,record===action?(preview||'按下按键，松开保存…'):(keys[action]||'…'))))),
    error&&h('p',{role:'alert',className:'box-shortcut-error'},error),
    h('div',{className:'box-shortcut-actions'},h('button',{type:'button',className:'box-button',disabled:busy,onClick:reset},'恢复默认'),record&&h('button',{type:'button',className:'box-button',disabled:busy,onClick:cancel},'取消录制'),saved&&h('span',{role:'status'},'已保存')));
}
