<!--
  One row of For You that is about you, the library or what is popular. It is asked for when it comes near, waits as cards,
  and is not there at all when there is too little for it. How each looks is written down with `Section` in the kit.
-->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Cutout, Deck, Empty, Rank, Rating, Section, Swap, Text, Waiting } from 'coastal';
  import type { MediaView } from '#lib/ui/types.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { picturesOf } from '../pictures';
  import { nameOf } from '../titles';
  import type { Asks, Filled, One } from './asks';
  import type { Own } from './spread';
  let { own, asks, known, rated = [] }: {
    own: Own;
    asks: Asks;
    known?: Known;
    /** The ratings someone gave often enough, the highest first. */
    rated?: number[];
  } = $props();

  let filled = $state.raw<Filled | 'none' | 'failed'>(), near = $state(false);
  // svelte-ignore state_referenced_locally (where the row starts)
  let stars = $state(rated[0] ?? 5);
  /** What each rating holds, once it was looked at. */
  let given = $state.raw<Record<string, Filled>>({});
  async function load(which = stars) {
    if (own.row === 'stars' && given[which]) { filled = given[which]; return; }
    filled = undefined;
    try {
      const answer = await asks.fill(own, which);
      if (own.row === 'stars') { if (answer) given = { ...given, [which]: answer }; if (which !== stars) return; }
      filled = answer ?? 'none';
    } catch { if (which === stars) filled = 'failed'; }
  }
  $effect(() => { if (near) void load(stars); });
  const all = $derived(typeof filled === 'object' ? filled : undefined), cards = $derived(all?.cards ?? []);
  $effect(() => known?.show(cards.map(({ title }) => title.id)));

  /** The one pointed at. It stays after the pointer has left, so it can get to the name in the title and press that. */
  let over = $state.raw<One>();
  const point = (one: One) => (is: boolean) => { if (is) over = one; };
  const open = (id: string) => void goto(`/media/${id}`);
  const wideOf = (item: MediaView) => picturesOf(item, true)[0];
  const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const genre = $derived(own.row === 'genre' ? upper(own.genre) : ''), lead = $derived(own.row === 'because' ? over?.seed ?? own.seeds[0]!.item : undefined);
  const shown = $derived(over ?? cards[0]);
  const name = $derived.by(() => {
    switch (own.row) {
      case 'top': return own.kind === 'movie' ? 'Top 10 movies' : 'Top 10 shows';
      case 'left-off': return all?.show ? nameOf(all.show) : 'Where you left off';
      case 'because': return 'Because of what you liked';
      case 'like': return `More like ${nameOf(own.seed.item)}`;
      case 'meets': return all?.meet ? all.meet.map(nameOf).join(' meets ') : 'Between two you know';
      case 'genre': return genre;
      case 'miss': return 'Don’t miss';
      case 'releases': return 'Coming up';
      case 'years': return 'Through the years';
      case 'stars': return `You gave these ${stars} stars`;
      case 'albums': return 'Played a lot lately';
      case 'collections': return 'Collections';
    }
  });
  const says = $derived(own.row === 'left-off' ? (all?.show ? leftSays : undefined) : own.row === 'because' ? becauseSays : own.row === 'like' ? likeSays : own.row === 'meets' ? (all?.meet ? meetSays : undefined) : own.row === 'genre' ? (cards.length ? genreSays : undefined) : own.row === 'stars' ? starsSay : undefined);
  const lines = $derived(own.row === 'top' && own.kind === 'movie');
</script>

{#snippet named(item: MediaView)}<Cutout text={nameOf(item)} art={wideOf(item)} onclick={() => open(item.id)} />{/snippet}
{#snippet leftSays()}{#if all?.show}{@render named(all.show)}{/if}{/snippet}
{#snippet likeSays()}<Text role="title">More like</Text>{#if own.row === 'like'}{@render named(own.seed.item)}{/if}{/snippet}
{#snippet becauseSays()}<Text role="title">Because you liked</Text>{#if lead}<Swap id={lead.id} what={lead} fit>{#snippet children(item)}{@render named(item)}{/snippet}</Swap>{/if}{/snippet}
{#snippet meetSays()}{#if all?.meet}{@render named(all.meet[0])}<Text role="title" quiet>meets</Text>{@render named(all.meet[1])}{/if}{/snippet}
{#snippet genreSays()}{#if shown}<Swap id={shown.title.id} what={shown.title.wide} fit>{#snippet children(art)}<Cutout text={genre} {art} />{/snippet}</Swap>{/if}{/snippet}
{#snippet starsSay()}<Text role="title">You gave these</Text><Rating label="Which rating" bind:value={() => stars, (value) => { if (value) stars = value; }} />{/snippet}

{#snippet waiting()}<Waiting shape={own.row === 'left-off' ? 'wide' : own.row === 'albums' ? 'square' : 'poster'} caption />{/snippet}
{#snippet nothing()}
  {#if filled === 'failed'}<Empty caption sky="overcast" title="This row didn’t load" line="Nothing of yours is lost."><Button material="clear" label="Try again" onclick={() => void load()} /></Empty>
  {:else}<Empty caption sky="clear" title="Nothing with this many stars" />{/if}
{/snippet}
{#snippet one(it: One)}<Title title={it.title} caption still={own.row === 'miss'} {known} onpoint={point(it)} />{/snippet}

{#if filled !== 'none' || own.row === 'stars'}
  <Section title={name} {says} steps onnear={() => (near = true)} at={all?.at ?? 0} shown={own.row === 'stars' ? String(stars) : ''} size={lines || own.row === 'miss' ? 'large' : 'normal'} high={lines ? 4 : 1} foot={!!all?.piles}
    instead={filled === 'failed' ? nothing : !all ? waiting : own.row === 'stars' && !cards.length ? nothing : undefined}>
    {#if all?.piles}
      {#each all.piles as { id, href, ...pile } (id)}<Deck as={own.row === 'albums' ? 'record' : 'pile'} {...pile} onclick={() => void goto(href)} />{/each}
    {:else if lines}
      {#each cards as it, at (it.title.id)}<Rank as={at ? 'line' : 'step'} spans={!at} place={at ? it.place : undefined}><Title title={it.title} large={!at} still={!!at} place={at ? 'side' : undefined} {known} /></Rank>{/each}
    {:else if own.row === 'left-off'}
      {#each cards as it (it.title.id)}<Title guide wide caption title={it.title} {known} />{/each}
    {:else}
      {#each cards as it (it.title.id)}{#if it.place !== undefined}<Rank place={it.place} label={it.label} art={it.title.wide}>{@render one(it)}</Rank>{:else}{@render one(it)}{/if}{/each}
    {/if}
  </Section>
{/if}
