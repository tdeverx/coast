import {tick} from 'svelte';
type Mode='next'|'progress';
type Options={enabled:()=>boolean;mode:()=>Mode;onchange:(mode:Mode)=>void;ontransition?:(from?:Mode)=>void};
type Motion={node:HTMLElement;from:Keyframe;to:Keyframe;animation?:Animation;restore?:()=>void};
type Scene={from:Mode;to:Mode;direction:number;value:number;motions:Motion[];scrolls:{node:HTMLElement;top:number;left:number}[];tween?:{from:number;to:number};revision:number;ready:Promise<void>};
const duration=500;
function paintedBox(node:HTMLElement){
  const box=node.getBoundingClientRect();
  if(node instanceof HTMLImageElement&&node.naturalWidth&&node.naturalHeight){
    const scale=Math.min(1,box.width/node.naturalWidth,box.height/node.naturalHeight),width=node.naturalWidth*scale,height=node.naturalHeight*scale;
    return {left:box.left+(box.width-width)/2,top:box.top,width,height};
  }
  return box;
}

/** Scrub one reversible overview transition, leaving native shelf/content scrolling intact. */
export function overviewGesture(node:HTMLElement,initial:Options){
  let options=initial,scene:Scene|undefined,wheelTimer:ReturnType<typeof setTimeout>|undefined,lastWheel=0,suppressClickUntil=0,resizeFrame=0;
  let touch:{x:number;y:number;target:EventTarget|null;native?:boolean;value?:number}|undefined;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const blocked=(target:EventTarget|null)=>target instanceof Element&&!!target.closest('input,textarea,select,[contenteditable="true"],[role="menu"],[role="listbox"]');
  function canScroll(target:EventTarget|null,direction:number){
    for(let element=target instanceof Element?target:null;element;element=element.parentElement){
      if(/(auto|scroll)/.test(getComputedStyle(element).overflowY)&&element.scrollHeight>element.clientHeight+1
        &&(direction>0?element.scrollTop+element.clientHeight<element.scrollHeight-1:element.scrollTop>1))return true;
      if(element===node)break;
    }
    return false;
  }
  function current(s:Scene){const progress=s.motions[0]?.animation?.effect?.getComputedTiming().progress;return s.tween&&progress!=null?s.tween.from+(s.tween.to-s.tween.from)*progress:s.value;}
  function scrub(s:Scene){
    if(s.tween){s.value=current(s);s.tween=undefined;s.revision++;}
    for(const motion of s.motions){motion.animation?.cancel();motion.animation=motion.node.animate([motion.from,motion.to],{duration,fill:'both'});motion.animation.pause();motion.animation.currentTime=s.value*duration;}
  }
  function seek(s:Scene,value:number){
    s.value=Math.max(0,Math.min(1,value));
    for(const motion of s.motions)if(motion.animation)motion.animation.currentTime=s.value*duration;
  }
  async function begin(direction:number){
    if(scene){const existing=scene;await existing.ready;if(scene!==existing)return;if(existing.tween)scrub(existing);return existing;}
    const from=options.mode(),to=from==='next'?'progress':'next';
    if((direction>0)!==(from==='next'))return;
    const scrolls=[node,...node.querySelectorAll<HTMLElement>('.continuation-cards,.progress-row,.rail')].map(element=>({node:element,top:element.scrollTop,left:element.scrollLeft}));
    const s:Scene={from,to,direction:from==='next'?1:-1,value:0,motions:[],scrolls,revision:0,ready:Promise.resolve()};scene=s;
    if(node.contains(document.activeElement)&&document.activeElement!==node)node.focus({preventScroll:true});
    // Reduced motion still uses the gesture threshold, but never paints a partial layout.
    if(reduced.matches)return s;
    s.ready=(async()=>{
      // Prepare incoming content in its hidden source layout before capturing it.
      options.ontransition?.(from);await tick();if(scene!==s)return;
      const geometry=[...node.querySelectorAll<HTMLElement>('.continuation-cards > section,.continuation-cards .art,.next-title img,.progress-row')].map(element=>({node:element,box:paintedBox(element),height:getComputedStyle(element).height,top:getComputedStyle(element).top,clip:getComputedStyle(element).clipPath,opacity:getComputedStyle(element).opacity,headingOpacity:getComputedStyle(element).getPropertyValue('--overview-heading-opacity')}));
      const fades=[...node.querySelectorAll<HTMLElement>('.caption-row,.badge-corner,.card-menu:not(.current .card-menu),.countdown,.next-episode .sampled-primary > *,.progress-row .rail > *')].map(element=>({node:element,opacity:getComputedStyle(element).opacity}));
      // A single value fades the live menu and closes its cutout without isolating the video.
      const currentCard=node.querySelector<HTMLElement>('.current');
      const menuOpacity=currentCard&&getComputedStyle(currentCard).getPropertyValue('--overview-menu-opacity');
      const shadows=[...node.querySelectorAll<HTMLElement>('.continuation-cards .art')].map(element=>({node:element,shadow:getComputedStyle(element).boxShadow}));
      node.classList.add('gesture-navigation');options.onchange(to);
      await tick();if(scene!==s)return;
      for(const before of geometry){
        const box=paintedBox(before.node),style=getComputedStyle(before.node);
        if(!box.width||!box.height||!before.box.width||!before.box.height)continue;
        if(before.node.classList.contains('art')){
          if(style.position!=='fixed'&&style.getPropertyValue('--playback-card-height'))s.motions.push({node:before.node,from:{height:before.height},to:{height:style.height}});continue;
        }
        if(before.node.classList.contains('progress-row')){
          s.motions.push({node:before.node,from:{top:before.top,'--overview-heading-opacity':before.headingOpacity},to:{top:style.top,'--overview-heading-opacity':style.getPropertyValue('--overview-heading-opacity')}});continue;
        }
        if(before.node.tagName==='SECTION'){
          const element=before.node,properties=['position','left','top','width','margin','transform','transition-property'];
          const previous=properties.map(property=>({property,value:element.style.getPropertyValue(property),priority:element.style.getPropertyPriority(property)}));
          let spacer:HTMLElement|undefined;
          if(style.position==='relative'){
            spacer=document.createElement('div');spacer.setAttribute('aria-hidden','true');
            Object.assign(spacer.style,{width:`${box.width}px`,height:`${box.height}px`,flex:'none'});element.before(spacer);
          }
          Object.assign(element.style,{position:'fixed',left:`${box.left}px`,top:`${box.top}px`,width:`${box.width}px`,margin:'0',transform:'none',transitionProperty:'none'});
          s.motions.push({node:element,from:{left:`${before.box.left}px`,top:`${before.box.top}px`,width:`${before.box.width}px`},to:{left:`${box.left}px`,top:`${box.top}px`,width:`${box.width}px`},restore(){
            for(const {property,value,priority} of previous)if(value)element.style.setProperty(property,value,priority);else element.style.removeProperty(property);
            spacer?.remove();
          }});
          continue;
        }
        const logo=before.node instanceof HTMLImageElement;
        const origin=logo?'50% 0%':'0 0';
        const transform=logo
          ?`translate(${before.box.left+before.box.width/2-box.left-box.width/2}px,${before.box.top-box.top}px) scale(${before.box.width/box.width})`
          :`translate(${before.box.left-box.left}px,${before.box.top-box.top}px)`;
        s.motions.push({node:before.node,from:{transform,transformOrigin:origin,clipPath:before.clip,opacity:before.opacity},to:{transform:'none',transformOrigin:origin,clipPath:style.clipPath,opacity:style.opacity}});
      }
      for(const before of fades)if(before.node.isConnected)s.motions.push({node:before.node,from:{opacity:before.opacity},to:{opacity:getComputedStyle(before.node).opacity}});
      if(currentCard&&menuOpacity)s.motions.push({
        node:currentCard,from:{'--overview-menu-opacity':menuOpacity},
        to:{'--overview-menu-opacity':getComputedStyle(currentCard).getPropertyValue('--overview-menu-opacity')}
      });
      for(const before of shadows)if(before.node.isConnected)s.motions.push({node:before.node,from:{boxShadow:before.shadow},to:{boxShadow:getComputedStyle(before.node).boxShadow}});
      scrub(s);
    })();
    await s.ready;return scene===s?s:undefined;
  }
  async function finish(s:Scene,commit:boolean){
    if(scene!==s)return;
    const revision=++s.revision;options.onchange(commit?s.to:s.from);await tick();if(scene!==s||revision!==s.revision)return;
    node.classList.add('gesture-restoring');node.classList.remove('gesture-navigation');
    for(const motion of s.motions){motion.animation?.cancel();motion.restore?.();}
    if(!commit)for(const scroll of s.scrolls){scroll.node.scrollTop=scroll.top;scroll.node.scrollLeft=scroll.left;}
    scene=undefined;node.getBoundingClientRect();node.classList.remove('gesture-restoring');options.ontransition?.();
  }
  async function release(destination?:0|1){
    const s=scene;if(!s)return;await s.ready;if(scene!==s)return;
    s.value=current(s);const end=destination??(s.value>=.35?1:0);
    if(reduced.matches||!s.motions.length){await finish(s,!!end);return;}
    const revision=++s.revision;s.tween={from:s.value,to:end};
    // Read every interrupted position before cancelling any animation. Cancelling a
    // parent first would change the computed geometry of its children mid-sample.
    const starts=s.motions.map(motion=>{
      const style=getComputedStyle(motion.node),from:Keyframe={};
      if(motion.from.transform!==undefined){from.transform=style.transform;from.transformOrigin=motion.from.transformOrigin;from.clipPath=style.clipPath;}
      if(motion.from.left!==undefined)from.left=style.left;
      if(motion.from.top!==undefined)from.top=style.top;
      if(motion.from['--overview-heading-opacity']!==undefined)from['--overview-heading-opacity']=style.getPropertyValue('--overview-heading-opacity');
      if(motion.from['--overview-menu-opacity']!==undefined)from['--overview-menu-opacity']=style.getPropertyValue('--overview-menu-opacity');
      if(motion.from.width!==undefined)from.width=style.width;
      if(motion.from.height!==undefined)from.height=style.height;
      if(motion.from.boxShadow!==undefined)from.boxShadow=style.boxShadow;
      if(motion.from.opacity!==undefined)from.opacity=style.opacity;
      return from;
    });
    const settling=s.motions.map((motion,index)=>{
      const from=starts[index];motion.animation?.cancel();
      motion.animation=motion.node.animate([from,end?motion.to:motion.from],{duration:Math.max(160,360*Math.abs(end-s.value)),easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
      return motion.animation.finished;
    });
    await Promise.all(settling).catch(()=>{});if(scene===s&&s.revision===revision)await finish(s,!!end);
  }
  async function wheel(event:WheelEvent){
    if(!options.enabled()||event.defaultPrevented||event.ctrlKey||event.shiftKey||blocked(event.target)||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;
    if(!scene&&canScroll(event.target,event.deltaY)){lastWheel=performance.now();return;}
    event.preventDefault();clearTimeout(wheelTimer);
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?node.clientHeight:1),now=performance.now();
    // Momentum after a settled gesture cannot immediately open the other view.
    if(!scene&&now-lastWheel<180){lastWheel=now;return;}lastWheel=now;
    const s=await begin(delta);if(s)seek(s,s.value+s.direction*delta/200);
    wheelTimer=setTimeout(()=>void release(),140);
  }
  function start(event:TouchEvent){
    touch=undefined;if(!options.enabled()||event.touches.length!==1||blocked(event.target))return;
    touch={x:event.touches[0].clientX,y:event.touches[0].clientY,target:event.target};
    if(scene?.tween)scrub(scene);
  }
  async function move(event:TouchEvent){
    const gesture=touch;if(!gesture||!options.enabled()||event.touches.length!==1){touch=undefined;return;}
    const dx=event.touches[0].clientX-gesture.x,dy=gesture.y-event.touches[0].clientY;
    if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
    gesture.native??=Math.abs(dx)>=Math.abs(dy)||!scene&&canScroll(gesture.target,dy);
    if(gesture.native)return;event.preventDefault();
    const s=await begin(dy);if(!s||touch!==gesture)return;
    gesture.value??=s.value;seek(s,gesture.value+s.direction*dy/Math.max(180,Math.min(320,node.clientHeight*.4)));
    suppressClickUntil=performance.now()+500;
  }
  function end(){touch=undefined;void release();}
  function interrupted(){touch=undefined;void release(0);}
  function click(event:MouseEvent){if(performance.now()<suppressClickUntil){event.preventDefault();event.stopPropagation();}}
  function key(event:KeyboardEvent){
    if(!options.enabled()||event.defaultPrevented||blocked(event.target)||event.altKey||event.ctrlKey||event.metaKey)return;
    const direction=['ArrowDown','PageDown'].includes(event.key)?1:['ArrowUp','PageUp'].includes(event.key)?-1:0;
    if(direction&&!canScroll(event.target,direction)){event.preventDefault();void begin(direction).then(s=>{if(s)void finish(s,direction===s.direction);});}
  }
  function cancel(notify=true){clearTimeout(wheelTimer);if(scene){scene.revision++;for(const motion of scene.motions){motion.animation?.cancel();motion.restore?.();}scene=undefined;}touch=undefined;node.classList.remove('gesture-navigation');if(notify)options.ontransition?.();}
  function resize(){
    node.classList.add('overview-resizing');cancelAnimationFrame(resizeFrame);
    if(scene){const mode=current(scene)>=.35?scene.to:scene.from;cancel(false);options.onchange(mode);options.ontransition?.();}
    // Apply responsive geometry immediately. Mode transitions keep their own
    // animation, but resizing must not start another half-second layout tween.
    resizeFrame=requestAnimationFrame(()=>{resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;node.classList.remove('overview-resizing');});});
  }
  node.addEventListener('wheel',wheel,{passive:false});node.addEventListener('touchstart',start,{passive:true});node.addEventListener('touchmove',move,{passive:false});
  node.addEventListener('touchend',end);node.addEventListener('touchcancel',interrupted);node.addEventListener('click',click,true);node.addEventListener('keydown',key);window.addEventListener('resize',resize);
  return {update(next:Options){options=next;if(!options.enabled())cancel();},destroy(){cancel(false);cancelAnimationFrame(resizeFrame);node.classList.remove('overview-resizing');node.removeEventListener('wheel',wheel);node.removeEventListener('touchstart',start);node.removeEventListener('touchmove',move);node.removeEventListener('touchend',end);node.removeEventListener('touchcancel',interrupted);node.removeEventListener('click',click,true);node.removeEventListener('keydown',key);window.removeEventListener('resize',resize);}};
}
