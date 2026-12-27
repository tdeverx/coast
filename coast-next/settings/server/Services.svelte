<!-- What the server is connected to, and where facts and pictures come from. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../../coastal';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import type { Running } from '../running.svelte';
  import { connected } from '../services';
  let { running, settings, disabled = false, onopen }: { running: Running; settings: Settings; disabled?: boolean; onopen: (path: string[]) => void } = $props();
</script>

<Cells title="Connected to">{#each connected as one (one.id)}<Cell icon={one.icon} label={one.name} line={one.for} value={running.services[one.id] ? 'Connected' : undefined} opens onclick={() => onopen(['services', one.id])} />{/each}</Cells>
<Stack>
  <Lines of="facts" {settings} {disabled} />
  <Lines of="reach" {settings} {disabled} />
</Stack>
