<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Button, Rows, Stack } from '../../index';
  import { notes } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const all = Object.values(notes);
  let many = $state(1);
</script>

<Stack><Rows {...options} label="Going on" notes={all.slice(0, many)} /><Stack across><Button bare icon="plus" label="One more" disabled={many === all.length} onclick={() => (many += 1)} /><Button bare icon="minus" label="One less" disabled={many === 0} onclick={() => (many -= 1)} /></Stack></Stack>
