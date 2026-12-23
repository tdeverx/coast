<script lang="ts">
  import Field from './Field.svelte';
  import FieldItemRenderer from './FieldItemRenderer.svelte';
  import FieldTemporalValue from './FieldTemporalValue.svelte';
  import {combineTemporal,splitTemporal,readTemporal,temporalError} from './field-temporal.mjs';

  let {label, hint, value=$bindable(''), min, max, step, name, required, disabled, readonly, oncommit}: {
    label:string; hint?:string; value?:string; min?:string; max?:string; step?:number|string; name?:string;
    required?:boolean; disabled?:boolean; readonly?:boolean; oncommit?:(value:string)=>void;
  }=$props();
  let date=$state(''), time=$state(''), latest:string|undefined;
  const [minDate,minTime]=$derived(splitTemporal(min));
  const [maxDate,maxTime]=$derived(splitTemporal(max));
  $effect(()=>{
    const incoming=value??'';
    if(incoming!==latest){latest=incoming;const [day,clock]=splitTemporal(incoming);date=day??'';time=clock??'';}
  });
  function edit(part:'date'|'time',next:string){
    if(part==='date') date=next;
    else time=next;
    latest=combineTemporal(date,time);
    value=latest;
  }
  function commit(){
    if(!date||!time)return;
    if(temporalError('date',readTemporal('date',date),{min:minDate,max:maxDate}))return;
    if(temporalError('time',readTemporal('time',time),{min:date===minDate?minTime:undefined,max:date===maxDate?maxTime:undefined,step}))return;
    oncommit?.(combineTemporal(date,time));
  }
  function clear(){
    edit('date','');
    edit('time','');
    oncommit?.('');
  }
</script>

<div role="group" aria-label={label}>
  <Field>
    <FieldItemRenderer label="Date" icon="calendar" temporal validation={hint?{state:'info',message:hint}:undefined}>
      {#snippet children(describedBy)}
      <FieldTemporalValue {describedBy} label="Date" kind="date" value={date} min={minDate} max={maxDate}
        {required} {disabled} {readonly} incomplete={!!time} onvalue={next=>edit('date',next)}
        oncommit={next=>{if(!next&&!required)clear();else commit();}}/>
      {/snippet}
    </FieldItemRenderer>
    <FieldItemRenderer label="Time" icon="clock" temporal>
      <FieldTemporalValue label="Time" kind="time" value={time} min={date===minDate?minTime:undefined} max={date===maxDate?maxTime:undefined}
        {step} {required} {disabled} {readonly} incomplete={!!date} onvalue={next=>edit('time',next)}
        oncommit={next=>{if(!next&&!required)clear();else commit();}}/>
    </FieldItemRenderer>
  </Field>
</div>
{#if name}<input type="hidden" {name} value={combineTemporal(date,time)} {disabled}/>{/if}
