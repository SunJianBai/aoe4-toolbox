import {r as React} from './index-D5ybXYOu.js';
const h=(...args)=>React.createElement(...args);
let numberType, inputType;
function setRef(ref,value){if(typeof ref==='function')ref(value);else if(ref)ref.current=value}

// Resolve forwardRef only during rendering, after the recovered main bundle has
// initialized its React export. Eager forwardRef here would create an import-cycle TDZ.
function numberInputType(){
  if(!numberType)numberType=React.forwardRef(function NumberInput(props,forwardedRef){
    const {className='',style,disabled,readOnly,hidden,onStep,...rest}=props;
    const input=React.useRef(null);
    const bind=React.useCallback(node=>{input.current=node;setRef(forwardedRef,node)},[forwardedRef]);
    const step=direction=>{
      const node=input.current;if(!node||node.disabled||node.readOnly)return;
      node.focus({preventScroll:true});
      try{direction>0?node.stepUp():node.stepDown()}
      catch{
        const raw=Number(node.value||node.min||0),increment=Number(node.step)||1;
        const min=node.min===''?-Infinity:Number(node.min),max=node.max===''?Infinity:Number(node.max);
        const value=Math.max(min,Math.min(max,Number((raw+direction*increment).toFixed(10))));
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(node,String(value));
      }
      // Native stepping intentionally bypasses the React value tracker; the
      // bubbling input event then reaches the existing controlled onChange.
      node.dispatchEvent(new Event('input',{bubbles:true}));
      onStep?.(node.value);
    };
    const label=props['aria-label']||props.name||'数值';
    return h('div',{className:'box-number '+className,style,hidden,'data-disabled':disabled||undefined},
      h('input',{...rest,type:'number',className:'box-number-input '+className,ref:bind,disabled,readOnly,hidden,style:{...style,width:'100%',height:'100%'}}),
      h('div',{className:'box-number-buttons','aria-hidden':readOnly||undefined},
        h('button',{type:'button',tabIndex:disabled||readOnly?-1:0,disabled:disabled||readOnly,'aria-label':label+'：增加',title:'增加',onMouseDown:e=>e.preventDefault(),onClick:()=>step(1)},h('svg',{viewBox:'0 0 12 8',width:10,height:7,fill:'none','aria-hidden':true},h('path',{d:'M2 6 6 2 10 6',stroke:'currentColor',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round'}))),
        h('button',{type:'button',tabIndex:disabled||readOnly?-1:0,disabled:disabled||readOnly,'aria-label':label+'：减少',title:'减少',onMouseDown:e=>e.preventDefault(),onClick:()=>step(-1)},h('svg',{viewBox:'0 0 12 8',width:10,height:7,fill:'none','aria-hidden':true},h('path',{d:'M2 2 6 6 10 2',stroke:'currentColor',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round'})))));
  });
  return numberType;
}
export function getFormInput(){
  if(!inputType)inputType=React.forwardRef(function FormInput(props,ref){return props.type==='number'?h(numberInputType(),{...props,ref}):h('input',{...props,ref})});
  return inputType;
}
// New settings components can use this plain function; refs, when needed, are
// explicit inputRef props rather than an eager top-level React wrapper.
export function StyledNumberInput({inputRef,...props}){return h(numberInputType(),{...props,ref:inputRef})}

if(typeof window!=='undefined'&&!window.__boxFormEnhancements){
  window.__boxFormEnhancements=true;
  window.addEventListener('wheel',event=>{
    const field=event.target instanceof Element?event.target.closest('input[type="number"]'):null;
    if(!field)return;
    // Blur before browser default wheel handling to prevent native increments,
    // without cancelling the page's normal scrolling. Skip the older bubble handler.
    const focused=document.activeElement===field;
    if(focused)field.blur();
    event.stopImmediatePropagation();
    if(focused)requestAnimationFrame(()=>{if(field.isConnected&&document.activeElement===document.body)field.focus({preventScroll:true})});
  },{capture:true,passive:true});
}
