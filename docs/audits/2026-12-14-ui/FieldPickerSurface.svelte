<script module lang="ts">
  import FieldPicker from '#lib/ui/cards/editor/PreviewSelect.svelte';
  import type {ComponentProps,Snippet} from 'svelte';
  type PickerProps=ComponentProps<typeof FieldPicker>;
  export type FieldPickerConfig=Pick<PickerProps,'label'|'options'|'defaultValue'|'onchange'|'onopen'|'valueEditor'|'presentation'|'disabled'|'topLayer'|'icon'|'hint'> & {
    name?:string; busy?:boolean; emptyLabel?:string;
  };
</script>

<script lang="ts">
  import FieldFrame from './FieldFrame.svelte';
  let {picker,replacedBy,stableFrame=false,value=$bindable('')}: {
    picker:FieldPickerConfig; replacedBy?:Snippet; stableFrame?:boolean; value?:string;
  }=$props();
</script>

{#snippet frame(children:Snippet,resizable=false)}
  <FieldFrame {resizable} {stableFrame}>{@render children()}</FieldFrame>
{/snippet}

{#if picker.name && !replacedBy}
  <input type="hidden" name={picker.name} {value} disabled={picker.disabled}/>
{/if}
<FieldPicker label={picker.label} icon={picker.icon} options={picker.options} defaultValue={picker.defaultValue}
  emptyLabel={picker.emptyLabel} hint={picker.hint} valueEditor={picker.valueEditor} presentation={picker.presentation}
  disabled={picker.disabled} busy={picker.busy} onopen={picker.onopen} onchange={picker.onchange}
  topLayer={picker.topLayer??false} renderSurface={frame} {replacedBy} bind:value/>
