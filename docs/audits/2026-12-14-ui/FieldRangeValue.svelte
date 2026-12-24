<script lang="ts">
  import {commitFieldPointer} from './field-pointer-exit';
  import {liquidGlass} from '#lib/ui/materials/glass.js';

  let {name,label,describedBy,value, min=0,max=100,step=1,disabled,busy,invalid,valueText,menu,onvalue}: {
    name?:string;label?:string;describedBy?:string;value?:string|number;min?:string|number;max?:string|number;
    step?:string|number;disabled?:boolean;busy?:boolean;invalid?:boolean;valueText?:string;menu?:boolean;
    onvalue?:(value:string)=>void;
  }=$props();
  let native=$state<HTMLInputElement>();
  let paintedFill=$state<HTMLSpanElement>();
  let percent=$state(50);
  function sync(input:HTMLInputElement){
    const low=Number(input.min),high=Number(input.max);
    percent=high>low?Math.min(100,Math.max(0,100*(input.valueAsNumber-low)/(high-low))):0;
  }
  let seekMotion=$state(false), over=$state(false);
  let drag:{id:number; x:number;y:number;value:number;initial:string;span:number;low:number;high:number;moved:boolean}|undefined;
  function beginDrag(event:PointerEvent){
    if(disabled||!native||!event.isPrimary||event.button!==0)return;
    event.preventDefault();
    const input=native;
    const low=Number(input.min),high=Number(input.max);
    const width=input.getBoundingClientRect().width;
    if(width<=0||high<=low)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,value:input.valueAsNumber,initial:input.value,low,high,moved:false,
      span:(high-low)/width*(getComputedStyle(input).direction==='rtl'?-1:1)};
    input.focus({preventScroll:true});
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  function moveDrag(event:PointerEvent){
    if(disabled||!native||drag?.id!==event.pointerId)return;
    if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4)return;
    const input=native;
    // If a drag interrupts click travel, pick up the currently painted edge.
    if(!drag.moved&&seekMotion&&paintedFill){
      const width=input.getBoundingClientRect().width;
      const painted=parseFloat(getComputedStyle(paintedFill).inlineSize);
      if(width>0&&Number.isFinite(painted))drag.value=drag.low+(drag.high-drag.low)*Math.min(1,Math.max(0,painted/width));
    }
    drag.moved=true;
    seekMotion=false;
    const value=Math.min(drag.high,Math.max(drag.low,drag.value+(event.clientX-drag.x)*drag.span));
    const previous=input.value;
    input.valueAsNumber=value;
    if(input.value!==previous){sync(input);onvalue?.(input.value);}
  }
  function finishDrag(event:PointerEvent){
    if(drag?.id!==event.pointerId)return;
    const start=drag;drag=undefined;
    if(disabled||!native)return;
    if(start.moved){
      if(native.value!==start.initial)commitFieldPointer(native,true);
      return;
    }
    if(Math.hypot(event.clientX-start.x,event.clientY-start.y)>=4)return;
    const rect=native.getBoundingClientRect();
    if(rect.width<=0||event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)return;
    let fraction=(event.clientX-rect.left)/rect.width;
    if(start.span<0)fraction=1-fraction;
    const previous=native.value;
    seekMotion=true;
    native.valueAsNumber=start.low+(start.high-start.low)*fraction;
    if(native.value!==previous){sync(native);onvalue?.(native.value);commitFieldPointer(native,true);}
  }
  function cancelDrag(event:PointerEvent){
    if(drag?.id===event.pointerId)drag=undefined;
  }
  $effect(()=>{
    // The native control owns clamping and step snapping, including external updates.
    value;min;max;step;
    if(native)sync(native);
  });
</script>

<span class="field-range" data-field-range data-range-over={over&&!disabled&&!busy||undefined} data-range-seeking={seekMotion||undefined} data-range-dimmed={disabled||busy||undefined} style:--range-progress={percent+'%'}>
  <span class="range-track glass" data-badge-motion-surface data-badge-glass aria-hidden="true" use:liquidGlass={{variant:'clear',renderer:'css'}}>
    <span class="range-fill" bind:this={paintedFill}></span>
  </span>
  <input bind:this={native} type="range" {name} {min} {max} {step} {value} {disabled}
    aria-label={label} aria-describedby={describedBy} aria-busy={busy||undefined} aria-invalid={invalid||undefined}
    data-menu-focus={menu||undefined} aria-valuetext={valueText} oninput={event=>{seekMotion=false;sync(event.currentTarget);onvalue?.(event.currentTarget.value);}}/>
  <span class="range-drag-target" data-range-drag-target role="presentation" aria-hidden="true"
    onpointerenter={event=>{over=event.pointerType!=='touch';}} onpointerleave={()=>over=false}
    onpointerdown={beginDrag} onpointermove={moveDrag} onpointerup={finishDrag}
    onpointercancel={cancelDrag} onlostpointercapture={cancelDrag} onclick={event=>event.preventDefault()}></span>
</span>

<style>
  .field-range{
    --range-native-thumb:1px;
    display:block;position:relative;flex:1 1 45%;min-inline-size:0;
    block-size:var(--field-item-height);isolation:isolate;
  }
  .range-track{
    position:absolute;inset-inline:0;inset-block-start:50%;translate:0 -50%;
    block-size:var(--field-track-height);border-radius:100px;overflow:hidden;pointer-events:none;
  }
  .range-fill{
    position:absolute;inset-block:0;inset-inline-start:0;
    inline-size:var(--range-progress);mix-blend-mode:overlay;
    background:color-mix(in srgb,var(--white) 60%,transparent);
  }
  @media(prefers-reduced-motion:no-preference){
    .range-fill{transition:background-color var(--action-feedback)}
    .field-range[data-range-seeking] .range-fill{
      transition:background-color var(--action-feedback),inline-size 260ms cubic-bezier(.22,.68,.32,1)
    }
  }
  .field-range[data-range-over] .range-fill{background:color-mix(in srgb,var(--white) 80%,transparent)}
  input{
    appearance:none;position:absolute;inset:0;inline-size:100%;block-size:100%;box-sizing:border-box;
    margin:0;padding:0;border:0;background:transparent;opacity:0;pointer-events:none;
  }
  .range-drag-target{
    position:absolute;inset-inline:0;inset-block-start:50%;translate:0 -50%;
    block-size:var(--field-track-height);cursor:ew-resize;touch-action:pan-y;
  }
  @media(pointer:coarse){.range-drag-target{block-size:100%}}
  .field-range:has(input:disabled) .range-drag-target{cursor:default}
  input::-webkit-slider-runnable-track{block-size:100%;border:0;background:transparent}
  input::-webkit-slider-thumb{appearance:none;inline-size:var(--range-native-thumb);block-size:100%;border:0;background:transparent}
  input::-moz-range-track{block-size:100%;border:0;background:transparent}
  input::-moz-range-thumb{inline-size:var(--range-native-thumb);block-size:100%;border:0;background:transparent}
  .field-range[data-range-dimmed] .range-track{opacity:var(--control-disabled-opacity)}
  @media(forced-colors:active){
    .range-track{display:none}
    input{appearance:auto;opacity:1}
    input::-webkit-slider-thumb{appearance:auto}
  }
</style>
