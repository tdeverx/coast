<!-- What Jellyfin itself holds someone to, the same for a group, one person and a profile in your home. -->
<script lang="ts">
  import { Stack } from '../../coastal';
  import type { Hours as Times } from '../people/hours';
  import Hours from './Hours.svelte';
  import { jellyfin } from './jellyfin';
  import Lines from './Lines.svelte';
  import type { Values } from './list.svelte';
  let { values, hours, instead, disabled = false }: {
    values: Values;
    /** The hours they can play in. */
    hours: Times;
    /** Why those do not count now. */
    instead?: string;
    disabled?: boolean;
  } = $props();
  const columns = [jellyfin.slice(0, 2), jellyfin.slice(2, 4), jellyfin.slice(4)];
</script>

{#each columns as groups, i (i)}<Stack>{#each groups as { id }, at (id)}<Lines of={id} settings={values} {disabled} />{#if !i && !at}<Hours {hours} {instead} {disabled} />{/if}{/each}</Stack>{/each}
