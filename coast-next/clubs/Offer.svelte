<!-- Suggesting something to a club, from what you kept for later, with why. That stands under it until someone else wants it too. -->
<script lang="ts">
  import { Cell, Cells, Field, Stack } from '../../coastal';
  import { savedFor, type Club } from './club.svelte';
  let { club }: { club: Club } = $props();
  let why = $state('');
  const has = (id: string) => club.offers.some(({ title }) => title.id === id);
</script>

<Stack>
  <Cells title="Why this one"><Cell icon="pencil" label="In a few words"><Field bind:value={why} placeholder="Optional" /></Cell></Cells>
  <Cells title="From what you saved" message="Search finds anything else.">{#each savedFor(club) as one (one.id)}<Cell art={one.tall} label={one.name} line={one.by ?? (one.year ? String(one.year) : undefined)} value={has(one.id) ? 'Suggested' : undefined} disabled={has(one.id)} onclick={() => { club.offer(one, why.trim()); why = ''; }} />{/each}</Cells>
</Stack>
