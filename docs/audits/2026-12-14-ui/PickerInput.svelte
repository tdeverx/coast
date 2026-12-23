<script module lang="ts">
  export type FieldPickerRow = {
    value?:string; controls?:string; open?:boolean; presentation?:'pinned'|'centered';
    image?:{src:string};
    onactivate?:()=>void; onkeydown?:(event:KeyboardEvent)=>void;
  };
</script>

<script lang="ts">
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  import {fieldPointerExit} from './field-pointer-exit';
  import Label from './Label.svelte';
  import './field-note.css';
  import StrictButton from './StrictButton.svelte';

  let {row=$bindable(),label,icon,picker,busy,disabled,describedBy}: {
    row?:HTMLDivElement; label:string; icon?:IconName; picker:FieldPickerRow;
    busy?:boolean; disabled?:boolean; describedBy?:string;
  }=$props();
  const valueId=$props.id();
  const centred=$derived(picker.presentation==='centered');
  const glyph=$derived(centred?'chevronsUpDown':'right');
  const description=$derived([picker.value ? valueId : undefined,describedBy].filter(Boolean).join(' '));
  const shimmer=$derived({active:!!busy,opacity:busy?'var(--control-ink-inactive-opacity)' as const:undefined});
</script>

<div class="menu-row current" role="presentation" bind:this={row} use:fieldPointerExit data-field-picker data-field-row
  data-picker-disabled={disabled || undefined} data-field-busy={busy || undefined} aria-busy={busy || undefined}
  onclick={event=>{if(!disabled&&!(event.target as Element).closest('button'))picker.onactivate?.();}} onkeydown={picker.onkeydown}>
  {#if picker.image}<img class="field-picker-image" src={picker.image.src} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"/>{/if}
  <span class="field-label"><Label scale="small" spacing="field" text={label} {icon} {shimmer}/></span>
  {#if picker.value}<span id={valueId} class="field-note field-value menu-row-note" title={picker.value}>{picker.value}</span>{/if}
  <span class="picker-badge" data-badge-motion-surface={!picker.controls||undefined}>
    {#if picker.controls}
      <StrictButton actionSize="badge" finish="glass" iconShape="circle" active={!!picker.open} disclosureMotion={centred?undefined:'turn'}
        controls={picker.controls} describedBy={description} {disabled} contentSpec={{icon:glyph,label}} onclick={picker.onactivate}/>
    {:else}
      <StrictButton actionSize="badge" finish="glass" iconShape="circle" static contentSpec={{icon:glyph,label}}/>
    {/if}
  </span>
</div>

<style>
  .field-label{display:flex;align-items:center;flex:1;min-inline-size:0}
  .field-value{max-inline-size:50%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .field-picker-image{flex:none}
  .field-picker-image{inline-size:var(--menu-icon-size);block-size:var(--menu-icon-size);object-fit:contain}
  .picker-badge{display:flex;flex:none;margin-inline-end:calc(var(--field-badge-inset) - var(--field-row-inline-inset));}
</style>
