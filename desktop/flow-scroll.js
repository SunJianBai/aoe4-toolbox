// A position-based viewport deliberately avoids Chromium's scroll-buffer blit.
// Transparent WebEngine windows must repaint the exposed area instead of moving
// old, already alpha-composited pixels. All steps remain in the DOM, in order.
export class PositionScroller {
  constructor({viewport,content,track,thumb,isLocked=()=>false,onResize=()=>{}}){
    Object.assign(this,{viewport,content,track,thumb,isLocked,onResize});
    this.position=0;this.limit=0;this.anchor=null;this.drag=null;this.disposed=false;
    this.listeners=[];
    const listen=(element,name,fn,options)=>{
      element.addEventListener(name,fn,options);
      this.listeners.push(()=>element.removeEventListener(name,fn,options));
    };
    listen(viewport,'wheel',event=>{
      if(this.isLocked()||event.ctrlKey||!Number.isFinite(event.deltaY)||!event.deltaY)return;
      event.preventDefault();event.stopPropagation();
      const line=parseFloat(getComputedStyle(viewport).fontSize)||16;
      const scale=event.deltaMode===1?line*1.6:event.deltaMode===2?viewport.clientHeight:1;
      this.moveTo(this.position+event.deltaY*scale);
    },{passive:false});
    listen(viewport,'keydown',event=>{
      if(this.isLocked()||event.ctrlKey||event.altKey||event.metaKey||event.defaultPrevented)return;
      if(event.target.closest?.('input,textarea,select,button,a,[contenteditable]'))return;
      const page=Math.max(1,viewport.clientHeight*.85);
      const targets={ArrowDown:this.position+40,ArrowUp:this.position-40,
        PageDown:this.position+page,PageUp:this.position-page,Home:0,End:this.limit};
      if(!Object.hasOwn(targets,event.key))return;
      event.preventDefault();event.stopPropagation();this.moveTo(targets[event.key]);
    });
    listen(viewport,'focusin',event=>{
      if(this.isLocked())return;
      const row=event.target.closest?.('.flow-card');if(!row)return;
      const box=row.getBoundingClientRect(),view=viewport.getBoundingClientRect();
      if(box.top<view.top)this.moveTo(this.position+box.top-view.top-6);
      else if(box.bottom>view.bottom)this.moveTo(this.position+box.bottom-view.bottom+6);
    });
    listen(track,'pointerdown',event=>{
      if(this.isLocked()||event.button!==0||event.isPrimary===false||!this.limit)return;
      event.preventDefault();event.stopPropagation();
      const y=event.clientY-track.getBoundingClientRect().top;
      const thumbTop=parseFloat(thumb.style.top)||0;
      const grab=thumb.contains(event.target)?y-thumbTop:this.thumbHeight/2;
      this.drag={id:event.pointerId,grab};
      track.setPointerCapture(event.pointerId);
      this.movePointer(event);
    });
    listen(track,'pointermove',event=>this.movePointer(event));
    listen(track,'pointerup',event=>{if(event.pointerId===this.drag?.id)this.cancelDrag()});
    listen(track,'pointercancel',()=>this.cancelDrag());
    listen(track,'lostpointercapture',()=>{this.drag=null});
    this.observer=new ResizeObserver(()=>{
      if(this.disposed)return;
      this.measure(true);this.onResize(viewport.clientWidth);
    });
    this.observer.observe(viewport);this.observer.observe(content);
    this.measure();this.onResize(viewport.clientWidth);
  }
  remember(){
    const top=this.viewport.getBoundingClientRect().top;
    let row=null;
    for(const candidate of this.content.children){
      if(candidate.getBoundingClientRect().bottom>top+1){row=candidate;break}
    }
    this.anchor=row?{key:row.dataset.stepKey,offset:row.getBoundingClientRect().top-top}:null;
  }
  measure(preserveAnchor=false){
    if(this.disposed)return;
    const saved=preserveAnchor?this.anchor:null;
    this.limit=Math.max(0,this.content.scrollHeight-this.viewport.clientHeight);
    let target=this.position;
    if(saved){
      const row=Array.from(this.content.children).find(row=>row.dataset.stepKey===saved.key);
      if(row)target+=row.getBoundingClientRect().top-this.viewport.getBoundingClientRect().top-saved.offset;
    }
    this.moveTo(target);
  }
  moveTo(value){
    if(this.disposed||!Number.isFinite(value))return;
    this.position=Math.max(0,Math.min(this.limit,value));
    // Layout position, not scrollTop/scrollTo or a GPU transform. This invalidates
    // the old content bounds and repaints the clipped viewport in one frame.
    this.content.style.top=-this.position+'px';
    this.track.hidden=this.limit<=0||this.viewport.clientHeight<=0;
    const height=this.track.clientHeight;
    this.thumbHeight=Math.min(height,Math.max(24,height*this.viewport.clientHeight/Math.max(1,this.content.scrollHeight)));
    this.thumb.style.height=this.thumbHeight+'px';
    this.thumb.style.top=(this.limit?this.position/this.limit*(height-this.thumbHeight):0)+'px';
    this.track.setAttribute('aria-valuemax',String(Math.round(this.limit)));
    this.track.setAttribute('aria-valuenow',String(Math.round(this.position)));
    this.remember();
  }
  scrollToStep(index){
    const row=this.content.children[index];if(!row||this.disposed)return;
    this.measure();
    this.moveTo(this.position+row.getBoundingClientRect().top-this.viewport.getBoundingClientRect().top-6);
  }
  movePointer(event){
    if(!this.drag||event.pointerId!==this.drag.id)return;
    if(this.isLocked()){this.cancelDrag();return}
    event.preventDefault();event.stopPropagation();
    const travel=this.track.clientHeight-this.thumbHeight;
    if(travel>0)this.moveTo((event.clientY-this.track.getBoundingClientRect().top-this.drag.grab)/travel*this.limit);
  }
  cancelDrag(){
    const drag=this.drag;this.drag=null;
    if(drag&&this.track.hasPointerCapture(drag.id))this.track.releasePointerCapture(drag.id);
  }
  destroy(){
    this.disposed=true;this.cancelDrag();this.observer.disconnect();
    for(const remove of this.listeners)remove();
    this.listeners=[];
  }
}
