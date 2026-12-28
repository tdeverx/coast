<!-- The chapters of an audiobook on the page of its book. A press begins there, and the one that is on is held or goes on. -->
<script lang="ts">
  import { Cell, Cells, Section, clock } from 'coastal';
  import type { AudiobookAnswer } from '#lib/audiobooks/model.js';
  import { plays } from '../plays.svelte';
  import { partsOf } from './words';
  let { book, can }: { book: AudiobookAnswer; /** This person may play. */ can: boolean } = $props();
  const ears = $derived(plays.ears), on = $derived(ears?.book?.id === book.id ? ears.chapter : undefined);
</script>

{#if book.chapters.length > 1}
  <Section title="To listen to" list>
    <Cells label="Chapters">
      {#each partsOf(book) as { title, at, seconds }, i (at)}<Cell number={i + 1} label={title} value={clock(seconds)} plays={i === on ? ears?.heard(book.id) : undefined} disabled={!can} onclick={() => (i === on ? ears?.flip() : plays.listen(book, at))} />{/each}
    </Cells>
  </Section>
{/if}
