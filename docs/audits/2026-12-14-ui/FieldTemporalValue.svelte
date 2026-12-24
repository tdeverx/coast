<script module lang="ts">
  export type TemporalKind = 'date'|'month'|'time';
</script>
<script lang="ts">
  import StrictButton from './StrictButton.svelte';
  import {displayTemporal,formats,readTemporal,temporalError,stepTemporal,temporalSegments} from './field-temporal.mjs';

  let {kind, label, value=$bindable(''), min, max, step, name, required, disabled, readonly, busy, invalid, describedBy,
    onvalue, oncommit, incomplete}: {
      kind:TemporalKind; label?:string; value?:string; min?:string; max?:string; step?:number|string; name?:string;
      required?:boolean; disabled?:boolean; readonly?:boolean; busy?:boolean; invalid?:boolean; describedBy?:string;
      incomplete?:boolean;
      onvalue?:(value:string)=>void; oncommit?:(value:string)=>void;
    }=$props();
  let input=$state<HTMLInputElement>();
  let draft=$state(''), lastValue:string|undefined;
  let activeSegment=$state(''), stepped=false;
  let editing=$state(false), leaveTimer:ReturnType<typeof setTimeout>|undefined;
  function keepEditing(){
    clearTimeout(leaveTimer);
    editing=true;
  }
  function finishEditing(){
    editing=false;
    if(!message&&parsed?.value){draft=displayTemporal(kind,parsed.value);if(stepped)oncommit?.(parsed.value);}
    stepped=false;activeSegment='';
  }
  $effect(()=>()=>clearTimeout(leaveTimer));
  const segment=$derived(activeSegment || temporalSegments(kind,draft)[0]?.name || (kind==='time'?'hour':'day'));
  const canStep=$derived(!!parsed?.value && !disabled && !readonly && !busy);
  function selectSegment(){
    if(!input||!canStep)return;
    const caret=input.selectionStart??0;
    const parts=temporalSegments(kind,draft);
    const part=parts.find(part=>caret<=part.end)??parts.at(-1);
    if(part){activeSegment=part.name;input.setSelectionRange(part.start,part.end);}
  }
  function adjust(direction:number){
    if(!canStep||!parsed?.value||!input)return;
    const next=stepTemporal(kind,parsed.value,segment,direction,{min,max,step});
    if(!next||next===parsed.value)return;
    keepEditing();
    stepped=true;
    draft=displayTemporal(kind,next);lastValue=next;value=next;
    input.value=draft;
    input.setCustomValidity('');
    input.focus({preventScroll:true});
    const part=temporalSegments(kind,draft).find(part=>part.name===segment);
    if(part)input.setSelectionRange(part.start,part.end);
    onvalue?.(next);
  }
  let touchStart:{x:number;y:number}|undefined;
  let lastTouch=-Infinity,lastTouchDirection=0;
  function beginTouch(event:TouchEvent){
    const touch=event.touches[0];
    touchStart=event.touches.length===1&&touch?{x:touch.clientX,y:touch.clientY}:undefined;
  }
  function endTouch(event:TouchEvent){
    const start=touchStart;touchStart=undefined;
    const touch=event.changedTouches[0];
    const direction=(event.target as Element).closest<HTMLElement>('[data-step-direction]')?.dataset.stepDirection;
    if(!direction||!start||!touch||Math.hypot(touch.clientX-start.x,touch.clientY-start.y)>10)return;
    event.preventDefault();
    lastTouch=performance.now();
    lastTouchDirection=Number(direction);
    adjust(lastTouchDirection);
  }
  function stepClick(event:MouseEvent,direction:number){
    if(event.detail===0||lastTouchDirection!==direction||performance.now()-lastTouch>600)adjust(direction);
  }
  function keys(event:KeyboardEvent){
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!canStep)return;
    if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      if(!activeSegment)selectSegment();
      event.preventDefault();
      adjust(event.key==='ArrowUp'?1:-1);
    }else if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      activeSegment='';
    }else if(event.key==='Enter'&&stepped){
      if(!message&&parsed?.value)oncommit?.(parsed.value);
      stepped=false;
    }
  }

  const parsed=$derived(readTemporal(kind,draft));
  const message=$derived(temporalError(kind,parsed,{min,max,step}));
  $effect(()=>{
    const incoming=value??'';
    if(incoming!==lastValue){lastValue=incoming;draft=displayTemporal(kind,incoming);}
  });
  $effect(()=>input?.setCustomValidity(message));
  function edit(event:InputEvent & {currentTarget:HTMLInputElement}) {
    draft=event.currentTarget.value;
    activeSegment='';stepped=false;
    const result=readTemporal(kind,draft);
    const issue=temporalError(kind,result,{min,max,step});
    event.currentTarget.setCustomValidity(issue);
    lastValue=result?.value??'';
    value=lastValue;
    onvalue?.(lastValue);
  }
</script>
<input type="text" data-field-temporal={kind==='month'?'date':kind} bind:this={input} value={draft} placeholder={formats[kind]}
  inputmode="text" autocomplete="off" spellcheck={false} {disabled} {readonly} required={required||incomplete}
  aria-label={label} aria-busy={busy || undefined} aria-invalid={invalid || undefined} aria-describedby={describedBy}
  oninput={edit} onclick={selectSegment} onkeydown={keys} onfocus={keepEditing} onblur={event=>{
    if(event.relatedTarget instanceof Element && event.relatedTarget.closest('[data-temporal-steppers]'))return;
    if(matchMedia('(pointer:coarse)').matches){
      // Safari can blur a text input before dispatching the tap on a badge.
      // Keep the tap target available until the gesture has finished.
      clearTimeout(leaveTimer);
      leaveTimer=setTimeout(finishEditing,350);
    }else finishEditing();
  }} onchange={()=>{if(!message&&parsed)oncommit?.(parsed.value);}}/>
{#if name}<input type="hidden" {name} value={parsed?.value??''} {disabled}/>{/if}

{#if label && canStep}
  <span data-temporal-steppers data-editing={editing||undefined} role="group" aria-label={label+' steps'}
    onfocusout={event=>{if(event.relatedTarget!==input && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)))finishEditing();}}
    ontouchstart={beginTouch} ontouchend={endTouch} ontouchcancel={()=>touchStart=undefined}>
    <span data-step-direction="-1"><StrictButton actionSize="badge" finish="clear" iconShape="circle" type="button"
      contentSpec={{icon:'minus',label:'Decrease '+segment}} onclick={event=>stepClick(event,-1)}/></span>
    <span data-step-direction="1"><StrictButton actionSize="badge" finish="clear" iconShape="circle" type="button"
      contentSpec={{icon:'plus',label:'Increase '+segment}} onclick={event=>stepClick(event,1)}/></span>
  </span>
{/if}
<style>
  [data-temporal-steppers]{display:none;gap:var(--space-inset);flex:none}
  @media(pointer:coarse){
    [data-temporal-steppers][data-editing]{display:inline-flex}
  }
</style>
