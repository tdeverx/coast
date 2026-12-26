<!-- Words in the book, and every place they stand. A press goes there, and they are marked on the page. -->
<script lang="ts">
  import { Cell, Cells, Empty, Field, Scroll, Stack } from '../../coastal';
  import { nameOf, type Reading } from './reading.svelte';
  let { reading, inside = false }: { reading: Reading; inside?: boolean } = $props();
  const some = $derived(reading.results.slice(0, 40)), many = $derived(reading.results.length);
</script>

{#snippet list()}<Cells material={inside ? 'fill' : 'glass'} label="Found">{#each some as one (`${one.chapter} ${one.at}`)}<Cell label={`${one.before}${one.words}${one.after}`} line={nameOf(one.chapter)} pressed={one.chapter === reading.found?.chapter && one.at === reading.found.at} onclick={() => reading.go({ chapter: one.chapter, at: one.at }, one)} />{/each}</Cells>{/snippet}
<Stack>
  <Cells material={inside ? 'fill' : 'glass'}><Cell icon="search" label="Search" value={many ? (many < 200 ? String(many) : '200+') : ''} only><Field kind="search" label="Search in the book" placeholder="Search in the book" value={reading.query} onchange={reading.mark} /></Cell></Cells>
  {#if some.length}{#if inside}<Scroll label="Found">{@render list()}</Scroll>{:else}{@render list()}{/if}{:else if reading.query.trim().length > 1}<Empty title="Nothing found" />{/if}
</Stack>
