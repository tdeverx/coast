<!-- When what plays goes to sleep. The menu of a button, the same for a film, a song and an audiobook. -->
<script lang="ts">
  import { Cell } from 'coastal';
  import { endsAlone, time } from '../when';
  import { naps } from './naps';
  import type { Sleep } from './sleep.svelte';
  let { sleep }: { sleep: Sleep } = $props();
  const { rest, end } = $derived(sleep), at = $derived(typeof rest === 'object' ? rest : undefined);
</script>

<Cell label="Off" pressed={!rest} onclick={() => sleep.set()} />
{#each naps as { minutes, label } (minutes)}<Cell {label} value={at?.minutes === minutes ? time(at.at) : undefined} pressed={at?.minutes === minutes} onclick={() => sleep.set(minutes)} />{/each}
{#if end}<Cell label={end.label} value={endsAlone((end.at - Date.now()) / 60_000)} pressed={rest === 'end'} onclick={() => sleep.set('end')} />{/if}
