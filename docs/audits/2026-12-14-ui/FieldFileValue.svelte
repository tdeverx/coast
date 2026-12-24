<script lang="ts">
  import {commitFieldPointer} from './field-pointer-exit';
  import StrictButton from './StrictButton.svelte';
  import type { FieldControl } from './FieldControl.svelte';

  let {control, label, describedBy}: {control:FieldControl; label:string; describedBy?:string}=$props();
  let input:HTMLInputElement;
  let fileName=$state('');
  function update(event:Event) {
    const fileInput=event.currentTarget as HTMLInputElement;
    fileName=fileInput.files?.[0]?.name ?? '';
    control.onfiles?.(fileInput.files);
    commitFieldPointer(fileInput);
  }
</script>

<span class="field-file-value">
  {#if fileName}<span class="file-copy" title={fileName}>{fileName}</span>{/if}
  <input class="sr-only" type="file" tabindex="-1" bind:this={input} aria-label={label} name={control.name}
    accept={control.accept} disabled={control.disabled || undefined} required={control.required || undefined}
    aria-invalid={control.invalid || undefined} aria-busy={control.busy || undefined}
    aria-describedby={describedBy} onchange={update}/>
  <span class="file-choose-action">
    <StrictButton actionSize="badge" finish="glass" type="button" disabled={control.disabled}
      title={'Choose file for '+label} contentSpec={{text:'Choose file'}} onclick={()=>input.click()}/>
  </span>
</span>

<style>
  .field-file-value{position:relative;display:flex;align-items:center;justify-content:flex-end;gap:var(--field-row-gap);min-block-size:24px}
  .file-choose-action{display:inline-flex;flex:none}
  .file-copy{min-inline-size:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
</style>
