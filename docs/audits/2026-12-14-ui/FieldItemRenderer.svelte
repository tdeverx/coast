<script module lang="ts">
  import Label from './Label.svelte';
  import FieldToggle from '#lib/ui/components/Toggle.svelte';
  import type { Snippet } from 'svelte';
  import FieldControl, { type FieldControl as NativeFieldControl } from './FieldControl.svelte';
  import '#lib/settings/settings-surface.css';
  import './field-note.css';
  import {fieldPointerExit} from './field-pointer-exit';
  import {supportsValidation} from './field-feedback-policy.mjs';
  import type { IconName } from '#lib/ui/components/Icon.svelte';
  import FieldFeedback, {type FieldValidation} from './FieldFeedback.svelte';
  export type {FieldValidation, Requirement} from './FieldFeedback.svelte';
  export type FieldCaptionShimmer = { active: boolean; opacity?: 'var(--control-ink-inactive-opacity)' };
  export type FieldItemRendererProps = {
    label: string; temporal?:boolean; icon?: IconName; note?: string;
    control?: NativeFieldControl; children?: Snippet<[string?]>; validation?: FieldValidation | null;
    hideLabel?: boolean; disabled?: boolean; busy?: boolean;
    toggle?: boolean; checked?: boolean; row?: boolean; name?: string; submitValue?: string; describedBy?: string;
    onreset?: () => void; onchange?: (checked:boolean)=>void;
  };
</script>

<script lang="ts">
  const localHelpId = $props.id();
  let { label, temporal, icon, toggle, checked = $bindable(false), row = true, name, submitValue, describedBy, onreset,
    note, control, onchange, disabled, busy, children,
    validation: requestedValidation, hideLabel = false
  }: FieldItemRendererProps = $props();
  const validation=$derived(supportsValidation(toggle?'toggle':control?.kind)?requestedValidation:undefined);
  const nativeControl=$derived(control ? {...control,
    disabled:disabled||control.disabled, invalid:control.invalid||validation?.state==='invalid'
  }:undefined);
  const helpId = $derived(validation ? [describedBy,localHelpId].filter(Boolean).join(' ') : describedBy);
  // Older engines need the same one-line minimum and content-driven growth.
  function growText(row:HTMLElement) {
    if(CSS.supports('field-sizing:content'))return;
    let width=-1;
    function fit(){
      const editor=row.querySelector('textarea');
      if(!editor)return;
      editor.style.blockSize='0px';
      editor.style.blockSize=editor.scrollHeight+'px';
    }
    const observer=new ResizeObserver(entries=>{
      const inline=entries[0]?.contentRect.width;
      if(inline!==width){width=inline??-1;fit();}
    });
    const changes=new MutationObserver(fit);
    observer.observe(row);
    changes.observe(row,{childList:true});
    row.addEventListener('input',fit);
    fit();
    return {destroy(){observer.disconnect();changes.disconnect();row.removeEventListener('input',fit);}};
  }
  const groupedInput=$derived(temporal || control?.kind==='date' || control?.kind==='time' || control?.kind==='file');
  const fieldBusy = $derived(!!(busy || control?.busy || validation?.state === 'pending'));
  // Mount and prepare the same sweep while idle; Busy must not start decoding it.
  const captionShimmer:FieldCaptionShimmer = $derived({
    active:fieldBusy, opacity:fieldBusy ? 'var(--control-ink-inactive-opacity)' : undefined
  });
</script>

{#snippet inputRow()}
  <svelte:element this={groupedInput ? 'div' : 'label'} role={groupedInput ? 'group' : undefined} aria-label={groupedInput ? label : undefined} class="menu-row" use:growText use:fieldPointerExit={control?.kind==='file' || control?.kind==='range'} data-field data-field-row data-field-busy={fieldBusy || undefined} aria-busy={!control && fieldBusy || undefined} data-field-caption={icon || !hideLabel ? '' : undefined}>
    {#if hideLabel}
      <span class="sr-only">{label}</span>
      {#if icon}<span class="field-caption" aria-hidden="true"><Label scale="small" spacing="field" shimmer={captionShimmer} icon={icon}/></span>{/if}
    {:else}
      <span class="field-caption" data-field-caption-text><Label scale="small" spacing="field" text={label} shimmer={captionShimmer} icon={icon}/></span>
    {/if}
    {#if nativeControl}<FieldControl control={{...nativeControl,busy:fieldBusy}} {label} describedBy={helpId}/>
    {:else}{@render children?.(helpId)}{/if}
    {#if note}<span class="field-note menu-row-note" aria-hidden="true">{note}</span>{/if}
  </svelte:element>
{/snippet}

{#snippet controlRow(content:Snippet)}
  <div class="field-status" class:has-status={!!validation}>
    {@render content()}
    {#if validation}<FieldFeedback label={label+' validation'} {validation}/>{/if}
  </div>
{/snippet}

{#snippet toggleRow()}
  <FieldToggle {row} {label} {icon} {name} {submitValue} busy={fieldBusy} {captionShimmer} describedBy={helpId} {disabled} bind:checked
    {onreset} {onchange}>{@render children?.()}</FieldToggle>
{/snippet}

{@render controlRow(toggle ? toggleRow : inputRow)}
{#if validation}<span id={localHelpId} class="sr-only">{validation.message}</span>{/if}

<style>
  /* The item owns its grid. A Field surface just wraps the grid. */
  :global(.after) {
    --field-item-height:round(up,var(--control-height),1px);
    --field-item-radius:max(0px,calc(var(--glass-surface-radius) - var(--space-text) - var(--space-hairline)));
    --field-row-inline-inset:var(--space-row);
    --field-row-gap:var(--space-action);
    --field-row-stack-gap:var(--space-inset);
    --field-track-height:var(--action-badge);
    --field-badge-inset:max(0px,(var(--field-item-height) - var(--field-track-height)) / 2);
    --field-value-end-breathing:var(--space-inset);
  }
  :global(.after .menu-row[data-field-row]) {
    box-sizing:border-box;
    inline-size:100%;min-inline-size:0;max-inline-size:100%;
    block-size:var(--field-item-height);min-block-size:var(--field-item-height);
    padding-block:0;padding-inline:var(--field-row-inline-inset);
    border-radius:var(--field-item-radius);gap:var(--field-row-gap);align-items:center;
  }
  .field-caption{display:inline-flex;align-items:center;flex:none;min-inline-size:0}
  .field-caption[data-field-caption-text]{flex:0 1 46%;max-inline-size:52%;overflow-wrap:anywhere}
  :global(.after .menu-row[data-field] > :is(input,textarea,select,.field-file-value)){
    flex:1 1 45%;min-inline-size:0;max-inline-size:100%;padding:0;
    border:0;background-color:transparent;text-align:end;font:inherit;
  }
  :global(.after .menu-row[data-field] > :is(input,textarea)[readonly]){cursor:text}
  /* Keep native edit semantics without duplicate browser chrome shifting the value. */
  :global(.after .menu-row[data-field] > input:is([type=number],[type=search])){
    appearance:textfield;
  }
  :global(.after .menu-row[data-field] > input[type=number]::-webkit-inner-spin-button){
    -webkit-appearance:none;margin:0;
  }
  :global(.after .menu-row[data-field] > input[type=search]::-webkit-search-decoration){
    display:none;-webkit-appearance:none;margin:0;inline-size:0;
  }
  :global(.after .menu-row[data-field] > input[type=search]::-webkit-search-cancel-button){
    display:none;-webkit-appearance:none;margin:0;inline-size:0;
  }
  :global(.after .menu-row[data-field] > input[type=search]::-webkit-search-results-button){
    display:none;-webkit-appearance:none;margin:0;inline-size:0;
  }
  :global(.after .menu-row[data-field] > input[type=search]::-webkit-search-results-decoration){
    display:none;-webkit-appearance:none;margin:0;inline-size:0;
  }
  :global(.after .menu-row[data-field] > input[type=file]){overflow:hidden;text-overflow:ellipsis}
  :global(.after .menu-row[data-field] > input[type=file]::file-selector-button){
    margin-inline-end:var(--field-row-gap);padding:var(--field-row-stack-gap) var(--field-row-gap);
    border:0;border-radius:var(--menu-row-radius);font:inherit;color:inherit;background:var(--control-hover-fill);cursor:pointer;
  }
  :global(.after .menu-row[data-field] > input[type=file]:hover::file-selector-button){background:var(--control-pressed-fill)}
  :global(.after .menu-row[data-field]:has(> textarea)){
    block-size:auto;padding-block:calc((var(--field-item-height) - var(--leading-menu)) / 2);
  }
  :global(.after .menu-row[data-field] > textarea){
    field-sizing:content;resize:none;display:block;min-block-size:var(--leading-menu);
    line-height:var(--leading-menu);overflow-wrap:anywhere;
  }
  .field-status { position: relative; }
  .field-status:not(.has-status) > :global(.menu-row[data-field] > :is(input:not([type=range],[type=file],[type=hidden]),textarea,select):nth-last-child(1 of :not(input[type=hidden],[data-temporal-steppers]))){
    padding-inline-end:var(--field-value-end-breathing);
  }
  .field-status:not(.has-status) > :global(.menu-row[data-field] > :is(.field-file-value,[data-field-range]):last-child){
    /* Badge-height controls use the same optical inset on all three edges. */
    margin-inline-end:calc(var(--field-badge-inset) - var(--field-row-inline-inset));
  }
  .field-status:not(.has-status) > :global(.menu-row[data-field] > .menu-row-note:last-child){
    margin-inline-end:var(--field-value-end-breathing);
  }
  .field-status.has-status {
    --field-status-width:var(--action-small-width);
    /* Align the icon, not the edge of its larger hit area. The surface's
       frame can absorb the remainder without clipping the target. */
    --field-status-padding:calc((var(--field-status-width) - var(--icon-inline)) / 2);
    --field-status-inset:max(calc(-1 * var(--menu-frame-inset, 0px)),calc(var(--field-row-inline-inset) - var(--field-status-padding)));
    --field-status-gap:var(--space-text);
    --field-status-reserve:calc(var(--field-status-width) + var(--field-status-inset) + var(--field-status-gap) - var(--field-row-inline-inset));
  }
  .field-status.has-status > :global(.menu-row > :nth-last-child(1 of :not(input[type=hidden],[data-temporal-steppers]))){
    margin-inline-end:var(--field-status-reserve);
  }
  @media(pointer:coarse){
    .field-status.has-status > :global(.menu-row[data-field]:has(> [data-temporal-steppers][data-editing]:last-child) > input[data-field-temporal]){
      margin-inline-end:0;
    }
    .field-status.has-status > :global(.menu-row[data-field] > [data-temporal-steppers][data-editing]:last-child){
      margin-inline-end:var(--field-status-reserve);
    }
  }
  .field-status > :global(.field-status-control) {
    position: absolute;
    inset-block: 0;
    inline-size: var(--field-status-width);
    inset-inline-end: var(--field-status-inset);
  }
</style>
