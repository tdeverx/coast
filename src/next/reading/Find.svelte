<!-- Words in the book, and every place they stand. A press goes there, and they are marked on the page. -->
<script lang="ts">
  import { Cell, Cells, Empty, Field, Scroll, Stack } from 'coastal';
  import type { Reading } from './reading.svelte';
  let { reading }: { reading: Reading } = $props();
  const some = $derived(reading.results.slice(0, 40)), many = $derived(reading.results.length);
</script>

<Stack>
  <Cells material="fill"><Cell icon="search" label="Search" value={many ? (many < 200 ? String(many) : '200+') : ''} only><Field first kind="search" label="Search in the book" placeholder="Search in the book" value={reading.query} onchange={reading.search} /></Cell></Cells>
  {#if some.length}
    <Scroll label="Found"><Cells material="fill" label="Found">
      {#each some as one (`${one.chapter} ${one.at}`)}<Cell label={`${one.before}${one.words}${one.after}`} line={one.title || undefined} pressed={one.chapter === reading.found?.chapter && one.at === reading.found.at} onclick={() => reading.show(one)} />{/each}
    </Cells></Scroll>
  {:else if reading.query.trim().length > 1}<Empty title="Nothing found" />{/if}
</Stack>
