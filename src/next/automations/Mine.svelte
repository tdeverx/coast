<!-- For whoever asks for things: how they stand, and which of their requests wait and why. Goes in their own settings. Only ever their own. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Stack } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import { levelWord, whyYours, type Level } from './words';
  type Mine = { level: Level; watched: number; of: number; held: { id: string; why: string; title: string; titleId: string }[] };
  let mine = $state.raw<Mine>(), failed = $state(false);
  const load = async () => { failed = false; try { mine = await api<Mine>('automations/standing', undefined, 'GET'); } catch { failed = true; } };
  $effect(() => untrack(() => void load()));
</script>

<Stack>
  {#if mine}
    <Cells title="Waiting">
      {#each mine.held as one (one.id)}<Cell icon="ticket" label={one.title} line={whyYours(one.why)} opens href={`/media/${one.titleId}`} />{:else}<Cell icon="check" label="Nothing waits" />{/each}
    </Cells>
    <Cells title="Your standing" message="Watch what you ask for, and you can ask for more.">
      <Cell icon="userCheck" label={levelWord(mine.level)} value={mine.of ? `${mine.watched} of ${mine.of} watched` : undefined} />
    </Cells>
  {:else if failed}<Cells label="Your requests"><Cell icon="refresh" label="Try again" line="Coast did not answer" onclick={() => void load()} /></Cells>
  {:else}<Cells label="Your requests"><Cell icon="ticket" label="Looking" busy /></Cells>{/if}
</Stack>
