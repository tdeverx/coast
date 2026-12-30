<!-- What Coast is, and starting over. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import { version } from '#lib/version.js';
  import { asker } from '../../ask.svelte';
  import { repository } from './credits';
  import Install from './Install.svelte';
  import { over } from './over.svelte';
  let { who, onopen }: { who: string; onopen: (id: string) => void } = $props();
</script>

<Stack>
  <Cells label="Coast" message="Coast sends nothing about you to its makers.">
    <Cell icon="info" label="Coast" value={version} />
    <Install />
    <Cell icon="heart" label="Credits" opens onclick={() => onopen('credits')} />
    <Cell icon="file" label="Source and licence" href={repository} away />
  </Cells>
  <Cells title="Start over">
    {#if over.has(who)}<Cell icon="undo" label="Bring back what you had" line="Only your settings" busy={over.busy} onclick={() => void over.back()} />
    {:else}<Cell icon="retry" label="Everything as it was at first" line="Only your settings" busy={over.busy} onclick={() => (asker.now = { title: 'Set everything back?', message: 'How Coast looks and plays, what joins your collection and how long notes stay go back to how they started. Who sees you, what you use, your accounts and all you watched, rated and kept stay. You can undo this until you leave.', yes: 'Set back', run: () => void over.start(who) })} />{/if}
  </Cells>
</Stack>
