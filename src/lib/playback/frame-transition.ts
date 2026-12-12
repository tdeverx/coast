/** Keep one video inside its responsive card while its artwork changes geometry. */
export function fullscreenCard(node:HTMLElement,initial:boolean) {
  let fullscreen=false,animation:Animation|undefined,frame=0,first=true;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const spacer=document.createElement('div');
  spacer.setAttribute('aria-hidden','true');
  Object.assign(spacer.style,{display:'none',width:'100%',flex:'none'});
  node.before(spacer);
  const read=(surface:HTMLElement)=>{
    const box=surface.getBoundingClientRect();
    return {left:box.left,top:box.top,width:box.width,height:box.height,borderRadius:getComputedStyle(surface).borderRadius};
  };
  type Box=ReturnType<typeof read>;
  let pressed:{box:Box;at:number}|undefined;
  function capture(event:Event){if(event.type==='pointerdown'||event instanceof KeyboardEvent&&['Enter',' '].includes(event.key))pressed={box:read(node),at:performance.now()};}
  const viewport=():Box=>({left:0,top:0,width:window.innerWidth,height:window.innerHeight,borderRadius:'0px'});
  const keyframe=(box:Box)=>({left:`${box.left}px`,top:`${box.top}px`,width:`${box.width}px`,height:`${box.height}px`,borderRadius:box.borderRadius});
  const target=()=>fullscreen?viewport():read(spacer);
  function cancel(){cancelAnimationFrame(frame);frame=0;animation?.cancel();animation=undefined;}
  function clear(){
    for(const property of ['position','inset','left','top','width','height','border-radius','z-index','transform','transition-property'])node.style.removeProperty(property);
    spacer.style.display='none';
  }
  function place(box:Box){Object.assign(node.style,{position:'fixed',inset:'auto',...keyframe(box),zIndex:'2',transform:'none',transitionProperty:'none'});}
  function settle(){cancel();if(fullscreen)place(viewport());else clear();}
  function update(value:boolean){
    if(!first&&value===fullscreen)return;
    const before=!animation&&fullscreen?viewport():!animation&&pressed&&performance.now()-pressed.at<500?pressed.box:read(node);
    pressed=undefined;
    cancel();clear();
    const natural=read(node),surface=getComputedStyle(node),ratio=surface.aspectRatio;
    const fallbackHeight=surface.getPropertyValue('--playback-card-height')?'auto':ratio==='auto'?`${natural.height}px`:'auto';
    Object.assign(spacer.style,{aspectRatio:`var(--playback-card-ratio,${ratio})`,height:`var(--playback-card-height,${fallbackHeight})`,borderRadius:natural.borderRadius,display:'block'});
    fullscreen=value;
    let destination=target();place(destination);
    if(!first&&!reduced.matches){
      const running=node.animate([keyframe(before),keyframe(destination)],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
      animation=running;
      // The anchor follows responsive layout, section motion and scrolling. Update
      // the destination without restarting the animation or moving the video node.
      const follow=()=>{
        if(animation!==running)return;
        const next=target();
        if(Object.keys(next).some(key=>next[key as keyof Box]!==destination[key as keyof Box])){
          destination=next;place(next);
          (running.effect as KeyframeEffect).setKeyframes([keyframe(before),keyframe(next)]);
        }
        frame=requestAnimationFrame(follow);
      };
      frame=requestAnimationFrame(follow);
      running.onfinish=()=>{if(animation===running){animation=undefined;cancelAnimationFrame(frame);frame=0;if(fullscreen)place(viewport());else clear();}};
    }else if(!fullscreen)clear();
    first=false;
  }
  function resize(){if(!animation&&fullscreen)place(viewport());}
  function preference(){if(reduced.matches)settle();}
  window.addEventListener('resize',resize);
  node.addEventListener('pointerdown',capture,true);
  node.addEventListener('keydown',capture,true);
  reduced.addEventListener('change',preference);
  update(initial);
  return {update,destroy(){cancel();clear();spacer.remove();window.removeEventListener('resize',resize);node.removeEventListener('pointerdown',capture,true);node.removeEventListener('keydown',capture,true);reduced.removeEventListener('change',preference);}};
}
