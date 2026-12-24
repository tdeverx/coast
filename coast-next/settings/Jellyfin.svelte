<!-- What Jellyfin itself holds someone to, the same for a group, one person and a profile in your home. -->
<script lang="ts">
  import { Stack } from '../../coastal';
  import { jellyfin } from './jellyfin';
  import Lines from './Lines.svelte';
  import type { Values } from './list.svelte';
  let { values, disabled = false }: { values: Values; disabled?: boolean } = $props();
  const columns = [jellyfin.slice(0, 3), jellyfin.slice(3, 5), jellyfin.slice(5)];
</script>

{#each columns as groups, i (i)}<Stack>{#each groups as { id } (id)}<Lines of={id} settings={values} {disabled} />{/each}</Stack>{/each}
