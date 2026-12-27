<!-- A guest picking a picture: the ones everyone in Coast picks from, laid out as in the settings. It counts at once. Without one from their own device, as nobody knows who they are. -->
<script lang="ts">
  import { Card, Cell, Cells, Empty, Field, Profile, Section, Stack } from '../../coastal';
  import { pictures } from './given';
  let { name, art = $bindable() }: { name: string; art?: string } = $props();
  let words = $state('');
  const all = $derived(words.toLowerCase().split(/\s+/).filter(Boolean)), found = $derived(pictures.filter((one) => all.every((word) => `${one.name} ${one.of}`.toLowerCase().includes(word))));
  const known = $derived(pictures.find((one) => one.art === art)), sets = $derived([...new Set(found.map(({ of }) => of))]);
</script>

<Stack>
  <Profile {name} {art} line={known?.name} />
  <Cells label="Look for one"><Cell icon="search" label="Find"><Field kind="search" placeholder="A name or a title" bind:value={words} /></Cell></Cells>
  {#if !found.length}<Empty icon="search" title="Nobody by that name" />{/if}
</Stack>
{#each sets as of (of)}<Section title={of}>{#each found.filter((one) => one.of === of) as one (one.name)}<Card shape="circle" caption name={one.name} art={one.art} picked={one.art === art || undefined} onclick={() => (art = one.art)} />{/each}</Section>{/each}
