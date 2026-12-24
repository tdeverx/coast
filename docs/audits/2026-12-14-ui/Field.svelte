<script module lang="ts">
  import type {Snippet} from 'svelte';
  import type {FieldPickerConfig} from './FieldPickerSurface.svelte';
  export type {FieldPickerConfig} from './FieldPickerSurface.svelte';
  export type FieldProps =
    | {children:Snippet; picker?:never; value?:never}
    | {children?:never; picker:FieldPickerConfig; value?:string};
</script>

<script lang="ts">
  import FieldFrame from './FieldFrame.svelte';
  import FieldPickerSurface from './FieldPickerSurface.svelte';
  let {children,picker,value=$bindable('')}:FieldProps=$props();
</script>

{#if picker}
  <FieldPickerSurface {picker} bind:value/>
{:else if children}
  <FieldFrame>{@render children()}</FieldFrame>
{/if}
