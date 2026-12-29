<!-- Movies someone kept for later and that are here to play, for the end of the queue, as the lines of a menu. -->
<script lang="ts">
  import { Cell, Divider } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { Pages } from '../library/pages.svelte';
  import { shownOf } from '../titles';
  let { has, onadd }: { /** The ones that are in it already. */ has: readonly string[]; onadd: (one: ShelfItem) => void } = $props();
  const pages = new Pages({ id: 'queue', name: 'Kept for later', path: (page) => `lists/content?${new URLSearchParams({ view: 'watchlist', kind: 'movie', page: String(page) })}` });
  $effect(() => { void pages.first(); return pages.stop; });
  const some = $derived(pages.items.map((item) => ({ item, shown: shownOf(item) })).filter(({ item, shown }) => !shown.away && !has.includes(item.id)));
</script>

{#each some as { item, shown } (item.id)}<Cell art={shown.talls[0]} label={shown.name} line={shown.line} keeps onclick={() => onadd(item)} />{/each}
{#if pages.failed}<Cell icon="retry" label="Try again" line="What you kept didn’t load" keeps onclick={() => void (pages.known ? pages.again() : pages.first())} />
{:else if pages.busy || !pages.known}<Cell label="Looking at what you kept" busy disabled onclick={() => {}} />
{:else}
  {#if !some.length && !pages.left}<Cell label="Nothing more to add" line="Movies you keep for later stand here" disabled onclick={() => {}} />{/if}
  {#if pages.left}{#if some.length}<Divider />{/if}<Cell icon="right" label="More" keeps onclick={pages.more} />{/if}
{/if}
