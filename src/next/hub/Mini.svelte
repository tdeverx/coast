<!-- The settings page in the sidebar. For now only what the new interface itself keeps: the rest of the settings follow. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch } from 'coastal';
  import type { Hub } from './hub.svelte';
  let { hub }: { hub: Hub } = $props();
</script>

<Stack>
  <Cells title="Sidebar">
    <Cell icon="friends" label="Mini sidebar" line="Friends along the side"><Switch label="Mini sidebar" bind:on={() => hub.rail, (on) => (hub.rail = on)} /></Cell>
  </Cells>
  <Cells title="Appearance">
    <Cell icon="layers" label="Cards" opens onclick={() => (hub.at = ['cards', 'film'])} />
  </Cells>
  <Cells label="More"><Cell icon="left" label="Classic Coast" href="/classic" /></Cells>
</Stack>
