<!-- The short version of someone, for the sidebar: what you can already see of them, what you can not, and the way to all of it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Cell, Cells, Empty, Profile, Stack, Waiting } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { personKey } from '#lib/social/taste-people.js';
  import { canOf } from '../card/menu/can';
  import Taste from '../taste/TasteButton.svelte';
  import { pagesOf } from '../library/pages.svelte';
  import type { Someone } from './leads.svelte';
  import { creditsOf, inOf, personHref } from './makers';
  let { id, someone, whole = personHref(id) }: { id: number; /** Whoever was pressed. One that leaves goes on showing who it was. */ someone?: Someone; /** Where all of it is. */ whole?: string } = $props();
  /** by hand: as many as fit without scrolling */
  const HERE = 6, AWAY = 4;
  const who = untrack(() => someone), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  const lists = $derived.by(() => { const of = id; return untrack(() => [pagesOf(creditsOf(of, 'here'), revision), pagesOf(creditsOf(of, 'known'), revision)] as const); });
  $effect(() => { const mine = lists; untrack(() => mine.forEach((one) => { if (!one.known) void one.first(); })); return () => mine.forEach((one) => one.stop()); });
  const here = $derived(lists[0].items.slice(0, HERE)), away = $derived(lists[1].items.filter(({ available }) => !available).slice(0, AWAY));
  const read = $derived(lists.every(({ known }) => known)), failed = $derived(lists.every((one) => one.failed));
</script>

{#snippet cells(title: string, all: ShelfItem[])}{#if all.length}<Cells {title}>{#each all as item (item.id)}{@const { name, line, wide, tall, href } = inOf(item)}<Cell art={wide || tall || undefined} label={name} {line} onclick={() => void goto(href)} />{/each}</Cells>{/if}{/snippet}

<Stack>
  <Profile name={who?.name ?? ''} art={who?.art} line={who?.line} href={whole} />
  {#if failed}<Empty icon="warning" title="This didn’t load" line="Coast did not answer. Try again in a moment." />
  {:else if !read}<Waiting as="tiles" />
  {:else}{@render cells('In your library', here)}{@render cells('Not yet', away)}{/if}
  <Cells label="More">{#if id > 0 && who && canOf(page.data).suggest}<Taste what={{ trait: personKey(id), name: who.name }} line />{/if}<Cell icon="friends" label="Everything they made" opens onclick={() => void goto(whole)} /></Cells>
</Stack>
