<!-- What Coast is, and starting over. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../../coastal';
  import { asker } from '../ask.svelte';
  import type { Settings } from '../list.svelte';
  let { settings, onopen }: { settings: Settings; onopen: (id: string) => void } = $props();
</script>

<Stack>
  <Cells label="Coast" message="Coast sends nothing about you to its makers.">
    <Cell icon="info" label="Coast" value="0.1.0" />
    <Cell icon="heart" label="Credits" opens onclick={() => onopen('credits')} />
    <Cell icon="file" label="Source and licence" href="https://github.com/tdeverx/coast" away />
  </Cells>
  <Cells title="Start over"><Cell icon={settings.before ? 'undo' : 'retry'} label={settings.before ? 'Bring back what you had' : 'Everything as it was at first'} line="Only your settings" onclick={() => (settings.before ? settings.over() : (asker.now = { title: 'Set everything back?', message: 'All your settings go back to how they started. What you watched, rated and kept stays. You can undo this until you leave.', yes: 'Set back', run: settings.over }))} /></Cells>
</Stack>
