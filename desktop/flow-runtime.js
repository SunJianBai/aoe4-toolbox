import {r as React} from './index-D5ybXYOu.js';
import {PositionScroller} from './flow-scroll.js';
const h=(...args)=>React.createElement(...args);
const EMPTY=[];

// Narrative order is authoritative. Backwards timestamps remain visible as written,
// but do not create a backwards clock boundary. Missing times inherit their group.
export function buildTimeGroups(steps){
  const groups=[],membership=[];
  for(let i=0;i<steps.length;i++){
    const value=steps[i].timeSeconds;
    const timed=typeof value==='number'&&Number.isFinite(value)&&value>=0;
    let group=groups.at(-1);
    if(!group){group={time:timed?value:0,first:i};groups.push(group)}
    else if(timed&&value>group.time){group={time:value,first:i};groups.push(group)}
    membership.push(groups.length-1);
  }
  return {groups,membership};
}
export function useFlowRuntime({steps=EMPTY,selected,setSelected,elapsed,identity}){
  const model=React.useMemo(()=>buildTimeGroups(steps),[steps]);
  let current=-1;
  for(let i=0;i<model.groups.length&&model.groups[i].time<=elapsed;i++)current=i;
  const [request,setRequest]=React.useState({index:0,serial:0});
  const selectedRef=React.useRef(selected);selectedRef.current=selected;
  const select=React.useCallback(value=>{
    if(!steps.length)return;
    const raw=typeof value==='function'?value(selectedRef.current):value;
    const index=Math.max(0,Math.min(steps.length-1,raw));
    selectedRef.current=index;setSelected(index);
    setRequest(old=>({index,serial:old.serial+1}));
  },[steps.length,setSelected]);
  const returnToTime=React.useCallback(()=>select(model.groups[current]?.first??0),[model,current,select]);
  // Selection and scroll deliberately do not participate in these dependencies.
  // A single boundary change reclaims focus, rather than each 100 ms clock update.
  React.useEffect(()=>{returnToTime()},[identity,current,model]);
  return React.useMemo(()=>({model,current,request,select,returnToTime}),[model,current,request,select,returnToTime]);
}

export function FlowStepList({steps,flow,selected,civ,Card,locked,backgroundOpacity=90,textOpacity=100}){
  const list=React.useRef(null),content=React.useRef(null),track=React.useRef(null),thumb=React.useRef(null);
  const scroller=React.useRef(null),lockRef=React.useRef(locked);lockRef.current=locked;
  const [font,setFont]=React.useState(()=>Math.min(19,Math.max(13,12+window.innerWidth/120)));
  React.useLayoutEffect(()=>{
    const el=list.current;if(!el)return;
    const previous=document.documentElement.style.fontSize;
    let resizeTimer=0;
    const controller=new PositionScroller({viewport:el,content:content.current,track:track.current,thumb:thumb.current,
      isLocked:()=>lockRef.current,onResize:width=>{
        // Width wrapping stays live. Reflowing every paragraph a second time for
        // fractional font changes during each drag frame is unnecessary work.
        clearTimeout(resizeTimer);
        resizeTimer=setTimeout(()=>setFont(Math.round(Math.min(19,Math.max(13,12+width/120))*4)/4),120);
      }});
    scroller.current=controller;
    return()=>{clearTimeout(resizeTimer);controller.destroy();scroller.current=null;document.documentElement.style.fontSize=previous};
  },[]);
  React.useLayoutEffect(()=>{
    document.documentElement.style.fontSize=font+'px';
    scroller.current?.measure(true);
  },[font]);
  React.useLayoutEffect(()=>{scroller.current?.measure(true)},[steps]);
  React.useLayoutEffect(()=>{if(locked)scroller.current?.cancelDrag()},[locked]);
  React.useLayoutEffect(()=>{
    const root=document.documentElement;
    root.style.setProperty('--flow-text-opacity',String(Math.max(0,Math.min(100,textOpacity))/100));
    root.style.setProperty('--flow-background-opacity',String(Math.max(0,Math.min(100,backgroundOpacity))/100));
  },[textOpacity,backgroundOpacity]);
  React.useLayoutEffect(()=>{
    const frame=requestAnimationFrame(()=>scroller.current?.scrollToStep(flow.request.index));
    return()=>cancelAnimationFrame(frame);
  },[flow.request,steps.length]);
  const MemoCard=React.useMemo(()=>React.memo(Card),[Card]);
  const rows=React.useMemo(()=>steps.map((step,index)=>{
      const group=flow.model.membership[index],current=group===flow.current;
      const key=String(step.id??('step-'+index));
      return h('section',{key,'data-step-key':key,'data-step-index':index,'aria-current':selected===index?'step':undefined,
        className:'flow-card '+(selected===index?'is-selected ':'')+(current?'is-current ':group<flow.current?'is-past ':'is-future '),
        onClick:e=>{if(!locked&&!e.target.closest('a,button,input,select,textarea'))flow.select(index)},
        tabIndex:locked?-1:0,onKeyDown:e=>{if(e.target!==e.currentTarget)return;if(!locked&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();flow.select(index)}}},
        h('div',{className:'flow-card-body'},h(MemoCard,{step,civ,targetReached:group<=flow.current,showAdvanceHint:false,className:'flow-rendered-step'})));
    }),[steps,flow.model,flow.current,flow.select,selected,civ,MemoCard,locked]);
  return h('div',{ref:list,className:'flow-step-list',tabIndex:locked?-1:0,role:'region','aria-label':'完整流程步骤'},
    h('div',{ref:content,className:'flow-step-content',id:'flow-all-steps'},...rows),
    h('div',{ref:track,className:'flow-scrollbar',role:'scrollbar',tabIndex:locked?-1:0,
      'aria-controls':'flow-all-steps','aria-label':'流程浏览位置','aria-orientation':'vertical','aria-valuemin':0,'aria-valuemax':0,'aria-valuenow':0},
      h('div',{ref:thumb,className:'flow-scroll-thumb'})));
}
