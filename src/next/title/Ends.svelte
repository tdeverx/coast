<!-- When someone is done who starts now: with the next one, its season, all of it. The menu of a button on the bar of its page. -->
<script lang="ts">
  import { Cell } from 'coastal';
  import { long } from '../card/badges';
  import { minute } from '../card/facts.svelte';
  import { endsAlone } from '../when';
  import type { Ending } from './ends';
  let { ends }: { ends: Ending[] } = $props();
</script>

<Cell heading label="If you start now" />
{#each ends as { id, name, line, minutes } (id)}<Cell label={name} line={[line, long(minutes)].filter(Boolean).join(', ')} value={endsAlone(minutes, minute())} />{/each}
