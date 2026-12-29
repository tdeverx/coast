<!-- Every episode of a show side by side in one row. A season begins with its number, and the next one to come with its day, unless it begins a season: then the day is in the words over that number. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Rank, Section, Strip, Text, Waiting, waits } from 'coastal';
  import Title from '../card/Title.svelte';
  import { shownOf } from '../titles';
  import type { Before, One } from './seasons';
  let { all, from, chosen, opened = $bindable(), onlook, onchoose, onnear }: {
    all: One[] | 'failed' | undefined;
    /** The one the row begins at. */
    from: number;
    /** What stands at the top of the page. */
    chosen?: string;
    /** The one that is wide. */
    opened?: string;
    /** Someone points at one or opens it. */
    onlook: (id: string) => void;
    onchoose: (id: string) => void;
    onnear?: () => void;
  } = $props();
  const list = $derived(Array.isArray(all) ? all : []);
  let row = $state<Section>(), later: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(later));
  const widen = (id: string) => { opened = id; onlook(id); };
  /** Brings one into view. It is still growing on its way there, so it is looked at again once it has its size. */
  export function show(id: string) {
    const at = list.findIndex(({ item }) => item.id === id);
    if (at < 0) return;
    // One nobody has seen only opens when it is pressed itself.
    if (!list[at]!.sealed) opened = id;
    row?.show(at);
    clearTimeout(later);
    later = setTimeout(() => untrack(() => row?.show(at)), waits.settles);
  }
  const press = (one: One) => { widen(one.item.id); clearTimeout(later); later = setTimeout(() => { const at = list.findIndex(({ item }) => item.id === one.item.id); if (opened === one.item.id && at >= 0) row?.show(at); }, waits.settles); };
</script>

{#snippet waiting()}{#if all === 'failed'}<Text>These episodes can’t be reached.</Text>{:else if all}<Text>No episodes yet.</Text>{:else}<Waiting shape="wide" caption />{/if}{/snippet}
{#snippet slice(one: One)}
  {@const shown = shownOf(one.item)}{@const id = one.item.id}{@const wide = opened === id}
  <Strip name={shown.name} line={one.line} short={one.short} art={shown.wides} open={wide} sealed={one.sealed}>
    {#snippet children(picture)}<Title guide wide slim={!wide} {picture} here={wide && chosen === id} title={shown} onpoint={(is) => { if (is && !one.sealed) widen(id); }} onopen={() => { if (wide) onchoose(id); else press(one); }} />{/snippet}
  </Strip>
{/snippet}
{#snippet marked(one: One, before: Before | undefined)}{#if before}<Rank {...before}>{@render slice(one)}</Rank>{:else}{@render slice(one)}{/if}{/snippet}

<Section title="Episodes" bind:this={row} at={from} {onnear} instead={list.length ? undefined : waiting}>
  {#each list as one (one.item.id)}{@render marked(one, one.season ?? one.day)}{/each}
</Section>
