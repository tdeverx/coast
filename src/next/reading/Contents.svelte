<!-- The chapters of a book as a row of their first pages, from where someone is. Something without chapters shows its pages. -->
<script lang="ts">
  import { Card, Section } from 'coastal';
  import type { Reading } from './reading.svelte';
  let { reading }: { reading: Reading } = $props();
  const named = $derived(reading.chapters.length > 0), at = $derived(reading.part);
  // They are drawn one after the other, the nearest first.
  let art = $state.raw<Record<number, string>>({});
  $effect(() => {
    const stop = new AbortController(), { signal } = stop, here = reading.part, order = reading.parts.map(({ at: page }, i) => ({ page, far: Math.abs(i - here) })).sort((a, b) => a.far - b.far);
    void (async () => {
      for (const { page } of order) {
        if (signal.aborted) return;
        try { const one = await reading.small(page, signal); if (one && art[page] !== one) art = { ...art, [page]: one }; } catch { /* It keeps its name. */ }
        await new Promise((done) => setTimeout(done));
      }
    })();
    return () => stop.abort();
  });
</script>

<Section title={named ? 'Contents' : 'Pages'} at={Math.max(0, at)}>
  {#each reading.parts as { at: page, title }, i (`${page} ${title}`)}
    <Card art={art[page]} icon="book" name={title} caption line={i === at ? 'You are here' : named ? `Page ${page}` : undefined} onclick={() => reading.toPage(page)} />
  {/each}
</Section>
