<!-- The four answers, and taking one back, as the lines of a menu. The same everywhere. -->
<script lang="ts">
  import { Cell, Divider } from '../../coastal';
  import { answers, type Taste } from './taste.svelte';
  import type { Trait } from './weigh';
  let { taste, trait }: { taste: Taste; trait: Trait } = $props();
  const now = $derived(taste.person.said[trait]);
</script>

{#each answers as { value, label, icon } (value)}<Cell {icon} {label} pressed={now === value} onclick={() => taste.tell(trait, value)} />{/each}
{#if now}<Divider /><Cell icon="undo" label="Say nothing" onclick={() => taste.tell(trait)} />{/if}
