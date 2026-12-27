<!-- 5. Everything there is, on one screen. An order moves it, a route or a part of the universe lights up in it. -->
<script lang="ts">
  import { Button, Cell, Cells, Page, Section, Stack, Wall } from '../../coastal';
  import Titled from './Titled.svelte';
  import type { Title, Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const all = $derived(verse.order === 'story' ? verse.u.titles.toSorted((one, other) => one.story - other.story) : verse.u.titles);
  const lit = (title: Title) => (verse.route ? verse.route.list.includes(title) : verse.order !== 'essential' || title.weight === 'essential') && (!verse.strand || title.strand === verse.strand || title.touches.includes(verse.strand)) && (!verse.left || !verse.seen.has(title.id));
  let near = $state.raw<Title>();
  const says = $derived(near ? near.name : `${verse.done(verse.u.titles)} of ${verse.u.titles.length} seen`);
</script>

{#snippet strands()}<Cells><Cell label="All of it" pressed={!verse.strand} onclick={() => (verse.strand = undefined)} />{#each verse.u.strands as { id, name } (id)}<Cell label={name} value={String(verse.u.titles.filter(({ strand }) => strand === id).length)} pressed={verse.strand === id} onclick={() => (verse.strand = id)} />{/each}</Cells>{/snippet}
{#snippet end()}<Stack across><Button size="small" label={verse.u.strands.find(({ id }) => id === verse.strand)?.name ?? 'All of it'} opens="menu" menu={strands} /><Button size="small" label="Not seen" pressed={verse.left} onclick={() => (verse.left = !verse.left)} /></Stack>{/snippet}

<Page><Section title={says} list="whole" {end}><Wall label={verse.u.name} items={all} key={({ id }) => id}>{#snippet children(title)}<Titled {verse} {title} bare aside={near ? near !== title : !lit(title)} onpoint={(is) => { if (is) near = title; else if (near === title) near = undefined; }} />{/snippet}</Wall></Section></Page>
