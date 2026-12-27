<!-- Everyone in the home on the whole screen, one in the middle and the others round it. Turn it, and the picture behind turns along. Goes on a `Stage`. -->
<script lang="ts">
  import { innerHeight } from 'svelte/reactivity/window';
  import { Dock, Edge, Faces, Plane, Stack } from 'coastal';
  import Answer from './Answer.svelte';
  import Name from './Name.svelte';
  import type { Picking } from './picking.svelte';
  let { picking }: { picking: Picking } = $props();
</script>

<!-- by hand: the shade reaches from the foot to over the face -->
<Edge at="bottom" shade stands={(innerHeight.current ?? 0) * 0.7} />
<Plane><Dock at="center" wide><Stack gap="section">
  <Faces whole open people={picking.faces} value={picking.me} label="Profiles" bind:front={() => picking.front, picking.look} onopen={() => {}} onpick={picking.meet} />
  <Name {picking} />
  <Stack center><Answer {picking} /></Stack>
</Stack></Dock></Plane>
