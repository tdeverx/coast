<!-- Suggesting something to a club, from what you kept for later. -->
<script lang="ts">
  import { Cell, Cells, Empty, Stack } from '../../coastal';
  import { savedFor, type Club } from './club.svelte';
  let { club }: { club: Club } = $props();
  const has = (id: string) => club.offers.some(({ title }) => title.id === id);
</script>

<Stack><Cells title="From what you saved" message="Your vote goes with it. Search finds anything else.">{#each savedFor(club) as one (one.id)}<Cell art={one.tall} label={one.name} line={one.by ?? (one.year ? String(one.year) : undefined)} value={has(one.id) ? 'In the vote' : undefined} disabled={has(one.id)} onclick={() => club.offer(one)} />{/each}</Cells></Stack>
