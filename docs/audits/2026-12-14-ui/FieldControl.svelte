<script module lang="ts">
  export type FieldTextFormat = 'text' | 'email' | 'password' | 'url' | 'search' | 'number';
  export type FieldType = 'text' | 'date' | 'time' | 'file' | 'range';
  type Common = {
    name?: string; value?: string;
    placeholder?: string; autocomplete?: string; maxLength?:number; inputmode?:'text'|'decimal'; onfocus?:()=>void;
    disabled?: boolean; readonly?: boolean; required?: boolean;
    invalid?: boolean; busy?: boolean; menu?:boolean; valueText?:string;
    min?: number|string; max?: number|string; step?: number; accept?: string;
    onvalue?: (value: string) => void;
    onfiles?: (files: FileList | null) => void;
  };
  export type FieldControl = Common & (
    | {kind:'text'; format?:FieldTextFormat; secure?:boolean; multiline?:boolean}
    | {kind:Exclude<FieldType,'text'>; format?:never; secure?:never; multiline?:never}
  );
</script>

<script lang="ts">
  import FieldRangeValue from './FieldRangeValue.svelte';
  import FieldFileValue from './FieldFileValue.svelte';
  import FieldTemporalValue, { type TemporalKind } from './FieldTemporalValue.svelte';
  import {isTemporal} from './field-temporal.mjs';
  let {control, label, describedBy}: {control: FieldControl; label:string; describedBy?: string} = $props();
  const secure=$derived(control.kind==='text'&&(control.secure??control.format==='password'));
  const inputType=$derived(secure?'password':!control.format||control.format==='password'?'text':control.format);
  const common = $derived({
    name:control.name, disabled:control.disabled || undefined,
    required:control.kind !== 'range' && control.required || undefined,
    'aria-busy':control.busy || undefined,
    'aria-invalid':control.invalid || undefined,
    'aria-describedby':describedBy,
    'data-menu-focus':control.menu||undefined
  });
  function change(event: Event) {
    const target = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    control.onvalue?.(target.value);
  }
</script>

{#if control.kind==='text'&&control.multiline&&!secure&&inputType==='text'}
  <textarea {...common} rows="1" readonly={control.readonly} placeholder={control.placeholder}
    maxlength={control.maxLength} inputmode={control.inputmode} onfocus={control.onfocus} value={control.value ?? ''} oninput={change}></textarea>
{:else if control.kind==='file'}
  <FieldFileValue {control} {label} {describedBy}/>
{:else if isTemporal(control.kind)}
  <FieldTemporalValue {label} kind={control.kind as TemporalKind} name={control.name} value={control.value}
    min={typeof control.min==='string'?control.min:undefined} max={typeof control.max==='string'?control.max:undefined}
    step={control.step} required={control.required} disabled={control.disabled} readonly={control.readonly}
    busy={control.busy} invalid={control.invalid} {describedBy} onvalue={control.onvalue}/>
{:else if control.kind==='range'}
  <FieldRangeValue {label} {describedBy} name={control.name} min={control.min} max={control.max}
    step={control.step} value={control.value} disabled={control.disabled} busy={control.busy}
    invalid={control.invalid} menu={control.menu} valueText={control.valueText} onvalue={control.onvalue}/>
{:else}
  <input {...common} type={inputType} readonly={control.readonly} autocomplete={control.autocomplete}
    placeholder={control.placeholder} min={control.min} max={control.max} step={control.step}
    maxlength={control.maxLength} inputmode={control.inputmode} onfocus={control.onfocus} value={control.value ?? ''} oninput={change}/>
{/if}
