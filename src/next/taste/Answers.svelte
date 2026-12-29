<!-- The four answers, and taking one back, as the lines of a menu. The same everywhere. -->
<script lang="ts">
  import { Cell, Divider } from 'coastal';
  import { answers, taste, type What } from './taste.svelte';
  let { what }: { what: What } = $props();
  const now = $derived(taste.how(what.trait));
</script>

{#each answers as { value, label, icon } (value)}<Cell {icon} {label} pressed={now === value} onclick={() => taste.tell(what, value)} />{/each}
{#if now}<Divider /><Cell icon="undo" label="Say nothing" onclick={() => taste.tell(what)} />{/if}
