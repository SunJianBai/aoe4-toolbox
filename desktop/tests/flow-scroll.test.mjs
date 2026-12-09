// Logic/DOM-contract tests only. These do not launch Qt or verify raster output.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../flow-scroll.js',import.meta.url),'utf8');
const {PositionScroller}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
globalThis.ResizeObserver=class{
  constructor(callback){this.callback=callback;this.active=true}
  observe(){} disconnect(){this.active=false}
};
globalThis.getComputedStyle=()=>({fontSize:'16px'});

class Element{
  constructor(){this.style={};this.children=[];this.dataset={};this.attributes={};this.listeners=new Map();this.capture=new Set();this.clientWidth=480;this.clientHeight=300;this.scrollHeight=0}
  addEventListener(name,fn){this.listeners.set(name,fn)}
  removeEventListener(name){this.listeners.delete(name)}
  setAttribute(name,value){this.attributes[name]=value}
  setPointerCapture(id){this.capture.add(id)}
  hasPointerCapture(id){return this.capture.has(id)}
  releasePointerCapture(id){this.capture.delete(id)}
  contains(node){return node===this||this.children.includes(node)}
  closest(){return null}
  getBoundingClientRect(){return {top:0,bottom:this.clientHeight,height:this.clientHeight}}
  fire(name,fields={}){
    const event={target:this,prevented:false,stopped:false,
      preventDefault(){this.prevented=true},stopPropagation(){this.stopped=true},...fields};
    this.listeners.get(name)?.(event);return event;
  }
}
function fixture(count=13){
  const viewport=new Element(),content=new Element(),track=new Element(),thumb=new Element();
  track.clientHeight=292;track.children=[thumb];let locked=false;
  for(let i=0;i<count;i++){
    const row=new Element();row.dataset.stepKey=String(i);row.layoutTop=6+i*100;
    row.getBoundingClientRect=()=>({top:row.layoutTop+(parseFloat(content.style.top)||0),bottom:row.layoutTop+(parseFloat(content.style.top)||0)+94});
    content.children.push(row);
  }
  content.scrollHeight=count*100+18;
  const controller=new PositionScroller({viewport,content,track,thumb,isLocked:()=>locked});
  return {viewport,content,track,thumb,controller,lock:()=>{locked=true;controller.cancelDrag()}};
}
test('wheel moves content position without native scrolling or deleting steps',()=>{
  const f=fixture();
  const event=f.viewport.fire('wheel',{deltaY:120,deltaMode:0});
  assert.equal(f.controller.position,120);assert.equal(f.content.style.top,'-120px');
  assert.equal(f.content.children.length,13);assert.equal(event.prevented,true);
  assert.equal(Object.hasOwn(f.viewport,'scrollTop'),false);
  assert.equal(f.track.attributes['aria-valuenow'],'120');f.controller.destroy();
});
test('pixel, line, page deltas are bounded; Ctrl-wheel is not consumed',()=>{
  const f=fixture();f.viewport.fire('wheel',{deltaY:2,deltaMode:1});
  assert.equal(f.controller.position,51.2);
  f.viewport.fire('wheel',{deltaY:1,deltaMode:2});assert.equal(f.controller.position,351.2);
  f.viewport.fire('wheel',{deltaY:1e9});assert.equal(f.controller.position,f.controller.limit);
  f.viewport.fire('wheel',{deltaY:-1e9});assert.equal(f.controller.position,0);
  assert.equal(f.viewport.fire('wheel',{deltaY:20,ctrlKey:true}).prevented,false);
  f.controller.moveTo(NaN);assert.equal(f.controller.position,0);f.controller.destroy();
});
test('step navigation aligns top and clamps final steps to the bottom',()=>{
  const f=fixture();f.controller.scrollToStep(5);assert.equal(f.controller.position,500);
  assert.equal(f.content.children[5].getBoundingClientRect().top,6);
  f.controller.scrollToStep(12);assert.equal(f.controller.position,1018);
  f.controller.scrollToStep(-1);assert.equal(f.controller.position,1018);
  f.controller.scrollToStep(0);assert.equal(f.controller.position,0);f.controller.destroy();
});
test('font/content resize keeps the first visible row and its offset',()=>{
  const f=fixture();f.controller.moveTo(450);
  const saved={...f.controller.anchor};assert.equal(saved.key,'4');
  for(const row of f.content.children)row.layoutTop+=80;
  f.content.scrollHeight+=80;f.controller.measure(true);
  assert.equal(f.controller.position,530);assert.deepEqual(f.controller.anchor,saved);
  f.viewport.clientHeight=5000;f.controller.measure(true);
  assert.equal(f.controller.position,0);assert.equal(f.track.hidden,true);f.controller.destroy();
});
test('locking rejects browsing and cancels any captured drag',()=>{
  const f=fixture();f.track.fire('pointerdown',{button:0,pointerId:7,clientY:30,target:f.thumb});
  assert.equal(f.track.hasPointerCapture(7),true);f.lock();
  assert.equal(f.track.hasPointerCapture(7),false);const position=f.controller.position;
  f.viewport.fire('wheel',{deltaY:120});f.viewport.fire('keydown',{key:'End'});
  f.track.fire('pointermove',{pointerId:7,clientY:200});
  assert.equal(f.controller.position,position);f.controller.destroy();
});
test('thumb drag reaches both bounds, keyboard scrolls, and cleanup removes listeners',()=>{
  const f=fixture();f.track.fire('pointerdown',{button:0,pointerId:3,clientY:0,target:f.thumb});
  f.track.fire('pointermove',{pointerId:3,clientY:9000});assert.equal(f.controller.position,1018);
  f.track.fire('pointermove',{pointerId:3,clientY:-50});assert.equal(f.controller.position,0);
  f.track.fire('pointerup',{pointerId:3});assert.equal(f.controller.drag,null);
  f.viewport.fire('keydown',{key:'PageDown'});assert.equal(f.controller.position,255);
  f.viewport.fire('keydown',{key:'End'});assert.equal(f.controller.position,1018);
  f.viewport.fire('keydown',{key:'Home'});assert.equal(f.controller.position,0);
  f.controller.destroy();assert.equal(f.viewport.listeners.size,0);assert.equal(f.track.listeners.size,0);
  assert.equal(f.controller.observer.active,false);
});
test('short/empty content has no movable scrollbar; growing content enables it',()=>{
  const f=fixture(0);assert.equal(f.controller.limit,0);assert.equal(f.track.hidden,true);
  f.viewport.fire('wheel',{deltaY:40});assert.equal(f.controller.position,0);
  f.content.scrollHeight=1000;f.controller.measure(true);assert.equal(f.track.hidden,false);
  f.controller.moveTo(700);assert.equal(f.controller.position,700);f.controller.destroy();
});
