<!-- Every episode of a show side by side in one row. The first press opens one up, the next brings its page up on a card, with the ones before and after beside it. A season begins with its number, and the next one to come with its day, unless it begins a season: then the day is in the words over that number. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Rank, Section, Sheets, Strip, Text, Waiting, waits } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import Title from '../card/Title.svelte';
  import type { Fill } from '../page/sheet';
  import Sheet from '../page/Sheet.svelte';
  import { shownOf } from '../titles';
  import { useCarded } from '../whole.svelte';
  import type { Before, One } from './seasons';
  let { all, from, opened = $bindable(), onlook, page: fillOf, onnear }: {
    all: One[] | 'failed' | undefined;
    /** The one the row begins at. */
    from: number;
    /** The one that is wide. */
    opened?: string;
    /** Someone points at one or opens it. */
    onlook: (id: string) => void;
    /** What the page of one has, for the card. Without it a press goes there. */
    page?: (id: string) => Fill;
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

  // The page of an episode on a card. Its address is there as if someone had gone, so it can be sent on, and the way back of the browser puts it away.
  const asked = $derived(fillOf ? page.state.episodeCard : undefined), href = (id: string) => `/media/${id}`;
  /** The one that is up, which stays until it is back in the row. */
  let up = $state<string>(), name = $state('');
  const open = $derived(!!asked), at = $derived(list.findIndex(({ item }) => item.id === up));
  $effect.pre(() => { if (asked && list.some(({ item }) => item.id === asked)) untrack(() => { up ??= asked; }); });
  const stays = (replace = false) => goto(href(up!), { shallow: true, replace, reset: false, state: { ...page.state, episodeCard: up! } });
  const enter = (id: string) => { up = id; void stays(); };
  const turn = (to: number) => { const one = list[to]; if (!one || one.item.id === up) return; up = one.item.id; widen(up); show(up); void stays(true); };
  useCarded(() => (at >= 0 ? cards : undefined));
  // The tab says what is on the card, and the name of the show again after.
  $effect(() => { if (!open) return; const before = document.title; return () => { document.title = before; name = ''; }; });
  $effect(() => { if (open && name) document.title = `${name} · Coast`; });
</script>

{#snippet waiting()}{#if all === 'failed'}<Trouble what="The episodes" caption />{:else if all}<Text>No episodes yet.</Text>{:else}<Waiting shape="wide" caption />{/if}{/snippet}
{#snippet slice(one: One)}
  {@const shown = shownOf(one.item)}{@const id = one.item.id}{@const wide = opened === id}
  <Strip name={shown.name} line={one.line} short={one.short} art={shown.thumbs} open={wide} sealed={one.sealed}>
    {#snippet children(picture)}<Title guide wide slim={!wide} {picture} title={shown} onpoint={(is) => { if (is && !one.sealed) widen(id); }} onopen={wide ? undefined : () => press(one)} onenter={fillOf && (() => enter(id))} />{/snippet}
  </Strip>
{/snippet}
{#snippet marked(one: One, before: Before | undefined)}{#if before}<Rank {...before}>{@render slice(one)}</Rank>{:else}{@render slice(one)}{/if}{/snippet}

<Section title="Episodes" bind:this={row} at={from} {onnear} instead={list.length ? undefined : waiting}>
  {#each list as one (one.item.id)}{@render marked(one, one.season ?? one.day)}{/each}
</Section>

{#snippet cards(covered: boolean)}
  <Sheets {covered} label="Episodes" count={list.length} bind:at={() => at, turn} {open} from={() => row?.stands(at)?.querySelector('[data-strip]') ?? undefined} onclose={() => history.back()} ongone={() => { up = undefined; }}>
    {#snippet children(i, front)}{@const one = list[i]}{#if one && fillOf}{#key one.item.id}<Sheet card fill={fillOf(one.item.id)} at={href(one.item.id)} {front} sealed={one.sealed ? `Episode ${one.item.episodeNumber ?? i + 1}` : undefined} onname={(now) => { name = now; }} />{/key}{/if}{/snippet}
  </Sheets>
{/snippet}
