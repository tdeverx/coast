<!-- A list in chapters someone named. Each stands under its name, with how long it takes. -->
<script lang="ts">
  import { Cutout, Empty, Section, Text, Waiting } from 'coastal';
  import { chaptersOf, type ListEntry } from '#lib/list-pages.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import type { Listed, Shelf } from '../library/shelf.svelte';
  import { isWide } from '../pictures';
  import { shownOf } from '../titles';
  import { takes } from './words';
  let { shelf, known }: { shelf: Shelf<ShelfItem, Listed>; known?: Known } = $props();
  /** by hand: how many of a chapter come at once */
  const PART = 20;
  let shown = $state.raw<Record<string, number>>({});
  const parts = $derived(chaptersOf(shelf.all?.list.chapters ?? [], [...(shelf.all?.titles ?? [])].sort((a, b) => a.place! - b.place!) as ListEntry[]).map(({ chapter, entries }) => {
    const id = chapter?.id ?? 'rest', near = entries.slice(0, shown[id] ?? PART).map(({ id }) => id), there = near.flatMap((id) => { const item = shelf.cards.at(id); return item ? [{ id, item }] : []; }), front = there.find(({ item }) => isWide(item)) ?? there[0];
    return { id, name: chapter?.name ?? 'Everything else', alone: !chapter && !shelf.all?.list.chapters.length, entries, near, there, art: front && (shownOf(front.item).wide || shownOf(front.item).tall || undefined) };
  }));
  $effect(() => known?.show(parts.flatMap(({ there }) => there.map(({ item }) => item.id))));
  // What was asked for stays asked for, so more of it, or another order, only asks for what is new.
  $effect(() => { for (const { id, near } of parts) if (seen[id]) shelf.cards.want(near); });
  let seen = $state.raw<Record<string, boolean>>({});
</script>

{#snippet waiting()}<Waiting shape="wide" />{/snippet}
{#snippet nothing()}<Empty caption sky="clear" title="Nothing in it yet" />{/snippet}
{#each parts as { id, name, alone, entries, near, there, art } (id)}
  {#snippet says()}<Cutout large text={name} {art} />{/snippet}
  {#snippet end()}<Text quiet counts>{takes(entries)}</Text>{/snippet}
  <Section title={alone ? 'All of it' : name} says={alone ? undefined : says} {end} steps size="large" instead={!entries.length ? nothing : shelf.cards.has(near) || there.length ? undefined : waiting}
    onnear={() => { seen = { ...seen, [id]: true }; }} onend={near.length < entries.length && shelf.cards.has(near) ? () => { shown = { ...shown, [id]: near.length + PART }; } : undefined}>{#each there as { id, item } (id)}<Title title={shownOf(item)} large {known} />{/each}</Section>
{/each}
