<!-- The chapters, as lines beside the book, as a row of their first pages, or as all of those at once. -->
<script lang="ts">
  import { Card, Cell, Cells, Section } from '../../coastal';
  import { book, nameOf, type Reading } from './reading.svelte';
  let { reading, as }: { reading: Reading; as: 'lines' | 'row' | 'wall' } = $props();
  const go = (chapter: number) => { reading.spread = false; reading.go({ chapter, at: 0 }); };
  /** So many to a row of the wall. */
  const row = 17, rows = Array.from({ length: Math.ceil(book.chapters.length / row) }, (_, i) => i * row);
  const line = (chapter: number) => String(reading.chapters[chapter]?.at ?? '');
  // The first pages are drawn a few at a time, from where someone is.
  let art = $state.raw<Record<number, string | undefined>>({});
  $effect(() => {
    if (as === 'lines' || !reading.chapters.length) return;
    const order = book.chapters.map((_, i) => i).sort((a, b) => Math.abs(a - reading.chapter) - Math.abs(b - reading.chapter)), all: Record<number, string | undefined> = {};
    let timer: ReturnType<typeof setTimeout>;
    const some = () => { for (const i of order.splice(0, 3)) all[i] = reading.still(reading.chapters[i]!.at); art = { ...all }; if (order.length) timer = setTimeout(some, 16); };
    some();
    return () => clearTimeout(timer);
  });
</script>

{#snippet page(i: number)}<Card art={art[i]} icon="book" name={nameOf(i)} caption line={i === reading.chapter ? 'You are here' : line(i)} onclick={() => go(i)} />{/snippet}
{#if as === 'lines'}<Cells label="Contents">{#each book.chapters as { id }, i (id)}<Cell label={nameOf(i)} value={line(i)} pressed={i === reading.chapter} onclick={() => go(i)} />{/each}</Cells>
{:else if as === 'row'}<Section title="Contents" at={reading.chapter}>{#each book.chapters as { id }, i (id)}{@render page(i)}{/each}</Section>
{:else}{#each rows as from (from)}{@const some = book.chapters.slice(from, from + row)}<Section title={from ? `Chapters ${from + 1} to ${Math.min(135, from + row)}` : 'Moby-Dick'} at={reading.chapter >= from && reading.chapter < from + row ? reading.chapter - from : 0}>{#each some as { id }, i (id)}{@render page(from + i)}{/each}</Section>{/each}{/if}
