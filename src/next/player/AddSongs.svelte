<!-- Songs from your own saved queue for the end of the one that plays, as the lines of a menu, a page at a time. -->
<script lang="ts">
  import { Cell, Divider } from 'coastal';
  import { api } from '#lib/ui/client.js';
  let { has, onadd }: { /** The songs that are in it already. */ has: readonly string[]; onadd: (song: { id: string; title: string; availability: string }) => void } = $props();
  type Saved = { items: { id: string; title: string; availability: string }[]; page: number; pages: number };
  let saved = $state.raw<Saved>(), at = $state(1), failed = $state(false), tries = $state(0);
  $effect(() => {
    void tries;
    const gone = new AbortController();
    saved = undefined; failed = false;
    void api<Saved>(`music/queue/picker?page=${at}`, undefined, 'GET', { signal: gone.signal }).then((found) => { if (!gone.signal.aborted) saved = found; }, () => { if (!gone.signal.aborted) failed = true; });
    return () => gone.abort();
  });
  const songs = $derived(saved?.items.filter(({ id }) => !has.includes(id)) ?? []);
</script>

{#if failed}<Cell icon="retry" label="Try again" line="Your songs didn’t load" keeps onclick={() => (tries += 1)} />
{:else if !saved}<Cell label="Looking for your songs" busy disabled onclick={() => {}} />
{:else}
  {#each songs as song (song.id)}{@const { title, availability } = song}<Cell label={title} line={availability === 'available' ? undefined : 'Not here to play'} disabled={availability !== 'available'} keeps onclick={() => onadd(song)} />{:else}<Cell label="Nothing more to add" disabled onclick={() => {}} />{/each}
  {#if saved.pages > 1}
    <Divider />
    <Cell icon="left" label="Earlier" keeps disabled={at <= 1} onclick={() => (at -= 1)} />
    <Cell icon="right" label="More" keeps disabled={at >= saved.pages} onclick={() => (at += 1)} />
  {/if}
{/if}
