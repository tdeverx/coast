<!-- One letter of the library, one year, or ten places of someone's order, with its cards. They are asked for once it comes near. -->
<script lang="ts" generics="Item extends ShelfItem, All extends Known">
  import { untrack } from 'svelte';
  import { Marked, Rank, screen } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known as Knows } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { shownOf, type Shown } from '../titles';
  import type { Lot } from './sentence';
  import type { Known, Shelf } from './shelf.svelte';
  let { shelf, lot, known, as = (item) => shownOf(item), wide }: { shelf: Shelf<Item, All>; lot: Lot; known?: Knows; /** What a card says, where that is more than what it is. It hears which of the shelf it is too. */ as?: (item: Item, id: string) => Shown; /** All of them wide. */ wide?: boolean } = $props();
  const all = $derived(shelf.near(lot).length);
  const there = $derived(shelf.near(lot).flatMap((id, i) => { const item = shelf.card(id); return item ? [{ id, title: as(item, id), place: lot.places?.[i] }] : []; }));
  $effect(() => { shelf.near(lot); untrack(() => shelf.comes(lot)); });
  $effect(() => known?.show(there.map(({ title }) => title.id)));
</script>

{#if lot.places}<Marked label={`From ${lot.mark}`} many={lot.ids.length} onend={shelf.further(lot)}>{#each there as { id, title, place } (id)}
  <!-- A number as large as its card leaves room for one of them on a phone. -->
  {#if screen.narrow}<Rank as="line" {place}><Title {title} {known} place="side" /></Rank>{:else}<Rank {place} art={title.wide || title.tall || undefined}><Title {title} caption {known} /></Rank>{/if}
{/each}</Marked>
{:else}<Marked mark={lot.mark} says={lot.says} many={lot.ids.length} coming={{ many: all - there.length, shape: wide ? 'wide' : shelf.kind === 'music' ? 'square' : 'poster' }} art={there[0]?.title.wide || undefined} onend={shelf.further(lot)}>{#each there as { id, title } (id)}<Title {title} {wide} caption {known} />{/each}</Marked>{/if}
