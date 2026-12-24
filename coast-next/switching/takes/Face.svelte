<!-- One face in the middle and the others round it, on the dial from the sidebar. Turn it, and the whole screen turns along. -->
<script lang="ts">
  import { Dock, Edge, Faces, Plane, Stack } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import Name from '../Name.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking, high }: { picking: Picking; high: number } = $props();
</script>

<Edge at="bottom" shade stands={high * 0.5} />
<Plane><Dock at="center" wide><Stack gap="gap">
  <Faces whole open people={picking.all} value={picking.hub.me} label="Profiles" bind:front={() => picking.front, picking.look} onopen={() => {}} onpick={picking.pick} />
  <Name {picking} large />
  <Stack center><Answer {picking} /></Stack>
</Stack></Dock></Plane>
