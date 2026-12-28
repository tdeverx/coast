<!-- A list or a genre among the others: its name cut out of one of its pictures, how many are in it, and how it begins. -->
<script lang="ts" generics="Item extends ShelfItem">
  import { goto } from '$app/navigation';
  import { Cutout, Empty, Section, Text, Waiting } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import type { Cards } from '../library/cards.svelte';
  import { isWide } from '../pictures';
  import { shownOf } from '../titles';
  let { name, href, line, ids, after = [], cards, turn = 0, known }: {
    name: string; href: string; line: string;
    /** What of it stands here, and what the rows after it will need. */
    ids: string[]; after?: string[];
    cards: Cards<Item>;
    /** Which of its wide pictures shows through the name, so that rows with the same titles in them differ. */
    turn?: number;
    known?: Known;
  } = $props();
  const there = $derived(ids.flatMap((id) => { const item = cards.at(id); return item ? [{ id, item }] : []; })), wide = $derived(there.filter(({ item }) => isWide(item)));
  const art = $derived.by(() => { const one = (wide[turn % Math.max(1, wide.length)] ?? there[0])?.item, shown = one && shownOf(one); return shown?.wide || shown?.tall || undefined; });
  const open = (event: MouseEvent) => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); void goto(href); };
  $effect(() => known?.show(there.map(({ item }) => item.id)));
</script>

{#snippet says()}<Cutout large text={name} {art} {href} onclick={open} />{/snippet}
{#snippet end()}<Text quiet>{line}</Text>{/snippet}
{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet nothing()}<Empty caption sky="clear" title="Nothing in it yet" />{/snippet}

<Section title={name} {says} {end} steps instead={!ids.length ? nothing : cards.has(ids) ? undefined : waiting} onnear={() => cards.want(ids, after)}>{#each there as { id, item } (id)}<Title title={shownOf(item)} {known} />{/each}</Section>
