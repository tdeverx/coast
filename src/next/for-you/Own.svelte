<!--
  One row of For You that is about you, the library or what is popular. It waits as cards until it has something,
  and is not there at all when there is too little for it. How each looks is written down with `Section` in the kit.
-->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { canOf } from '../card/menu/can';
  import { Button, Card, Cutout, Deck, Empty, Guide, Heads, Hero, Rank, Rating, Section, Stack, Stub, Swap, Text, Waiting, World } from 'coastal';
  import { makerHref } from '#lib/media/makers.js';
  import { getProviderGenre } from '#lib/recommendations/row-catalog.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { picturesOf } from '../pictures';
  import { nameOf, shownOf, type Shown } from '../titles';
  import { long } from '../card/badges';
  import { and, doingsOf, minuteOf, untilOf, type One } from './cards';
  import type { DynamicMedium } from '#lib/recommendations/model.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { explains, suggests, taste } from '../taste/taste.svelte';
  import { aboutOf, makes, type Kind } from './spread';
  import type { Line } from './visit.svelte';
  import { clock } from '../when';
  import { written } from 'coastal/plain';
  let { line, known, keeps, onretry }: {
    line: Line;
    /** Whether one shows, once someone wants to see only some of them. */
    keeps?: (title: Shown) => boolean;
    known?: Known;
    /** What did not load is asked for again. */
    onretry: () => void;
  } = $props();
  const own = $derived(line.own), ends = $derived(line.ends), chooses = $derived(line.chooses), choice = $derived(line.choice), filled = $derived(line.filled);
  const all = $derived(line.all), cards = $derived((all?.cards ?? []).filter(({ title }) => (!keeps || keeps(title)) && !(suggests.has(own.row) && taste.hidden(title.thing?.workId ?? title.id)))), at = $derived(keeps ? 0 : all?.at ?? 0);
  $effect(() => known?.show(cards.map(({ title }) => title.id)));

  /** The one pointed at. It stays after the pointer has left, so it can get to the name in the title and press that. Where there is nothing to press, the title goes back. */
  let over = $state.raw<One>();
  const point = (one: One) => (is: boolean) => { if (is) over = one; else if (own.row === 'loved' && over === one) over = undefined; };
  const open = (id: string) => void goto(`/media/${id}`);
  const wideOf = (item: ShelfItem) => picturesOf(item, true)[0];
  const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const kinds: Record<Kind, string> = { movie: 'movies', show: 'shows', album: 'albums', book: 'books', comic: 'comics', game: 'games' };
  const media: Record<DynamicMedium, string> = { screen: 'movies and shows', music: 'music', reading: 'books and comics', game: 'games' };
  const now = (kind: Kind) => (kind === 'book' || kind === 'comic' ? 'to read now' : 'to play now');
  /** What is out there, by what the catalogue calls it. */
  const foundOf = (kind: Kind, variant: string, genre?: string) => {
    const of = genre ? `${(getProviderGenre(genre)?.label ?? genre).toLowerCase()} ${kinds[kind]}` : kinds[kind];
    return variant.endsWith('upcoming') ? `${upper(of)} coming soon` : variant.endsWith('rated') ? `Top rated ${of}` : variant.endsWith('popular') ? `Popular ${of}` : variant === 'library' ? `${upper(of)} ${now(kind)}` : `Discover ${of}`;
  };
  const genre = $derived(own.row === 'genre' ? [upper(own.genre.replace(/\s*\(.*\)$/, '')), own.kind && kinds[own.kind], own.here && now(own.kind ?? 'movie')].filter(Boolean).join(' ') : own.row === 'by' ? own.name : '');
  const shown = $derived(over ?? cards[0]);
  /** The same row in other words, for one they said they like. */
  const alike = $derived(own.row === 'because' ? 'Because you liked' : 'More like');
  /** by hand: as many faces as fit a title */
  const FACES = 5;
  const everyone = $derived([...new Map(cards.flatMap(({ faces = [] }) => faces).map((face) => [face.name, face])).values()]);
  const name = $derived.by(() => {
    switch (own.row) {
      case 'top': return own.kind === 'movie' ? 'Top 10 movies' : 'Top 10 shows';
      case 'because': case 'like': return `${alike} ${nameOf(own.seed.item)}`;
      case 'meets': return all?.meet ? all.meet.map(nameOf).join(' meets ') : 'Between two you know';
      case 'genre': return genre;
      case 'by': return `From ${own.name}`;
      case 'here': return `${upper(kinds[own.kind])} ${now(own.kind)}`;
      case 'found': return foundOf(own.kind, own.variant, own.genre);
      case 'mixed': return `${getProviderGenre(own.genre)?.label ?? own.genre} to ${doingsOf(cards).join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
      case 'newest': return `The newest ${kinds[own.kind]}`;
      case 'out': return own.section === 'recent' ? `Just out: ${media[own.medium]}` : `Popular right now: ${media[own.medium]}`;
      case 'friendly': return `${upper(media[own.medium])} your friends are into`;
      case 'miss': return 'Don’t miss';
      case 'releases': return 'Coming up';
      case 'before': return all?.next ? `Before ${nameOf(all.next)}` : 'Before the next one';
      case 'years': return 'Through the years';
      case 'stars': return `You gave these ${choice} stars`;
      case 'in-time': return `Over by ${clock(Number(choice))}`;
      case 'tonight': return 'On tonight';
      case 'networks': return 'Networks';
      case 'studios': return 'Studios';
      case 'worlds': return 'Worlds';
      case 'nights': return 'Nights with friends';
      case 'loved': return 'Friends love these';
      case 'music': return own.of === 'repeat' ? 'On repeat this week' : own.of === 'artists' ? 'Who you play' : 'One song only';
      case 'albums': return 'Played a lot lately';
      case 'collection': case 'collections': return 'Collections';
    }
  });
  /** Only movies and shows have a page for each genre, and only words that lead somewhere are cut out. A profile that only gets what its home allows has neither. */
  const leads = $derived(canOf(page.data).all && (own.row !== 'genre' || !own.kind || own.kind === 'movie' || own.kind === 'show'));
  const says = $derived(own.row === 'loved' ? (cards.length ? lovedSays : undefined) : own.row === 'like' || own.row === 'because' ? likeSays : own.row === 'before' ? (all?.next ? beforeSays : undefined) : own.row === 'meets' ? (all?.meet ? meetSays : undefined) : own.row === 'genre' || own.row === 'by' ? (cards.length && leads ? genreSays : undefined) : own.row === 'stars' ? starsSay : own.row === 'in-time' ? timeSays : undefined);
  /** People stand in circles. */
  const circles = $derived(own.row === 'music' && own.of === 'artists');
  const later = () => line.choose(ends.all[(ends.all.indexOf(Number(choice)) + 1) % ends.all.length]!);
</script>

{#snippet named(item: ShelfItem)}<Cutout text={nameOf(item)} art={wideOf(item)} onclick={() => void goto(shownOf(item).href)} />{/snippet}
{#snippet lovedSays()}<Swap id={over?.title.id ?? ''} what={over?.faces ? { faces: over.faces, says: `${and(over.faces.map(({ name }) => name))} loved this` } : { faces: everyone, says: name }} fit>{#snippet children({ faces, says })}<Stack across gap="nest"><Heads faces={faces.slice(0, FACES)} /><Text role="title">{says}</Text></Stack>{/snippet}</Swap>{/snippet}
{#snippet likeSays()}<Text role="title">{alike}</Text>{#if own.row === 'like' || own.row === 'because'}{@render named(own.seed.item)}{/if}{/snippet}
{#snippet beforeSays()}<Text role="title">Before</Text>{#if all?.next}{@render named(all.next)}{/if}{/snippet}
{#snippet beforeEnd()}{#if all?.on}{@const when = untilOf(all.on)}{@const first = all.ready ? 'You’re ready' : all.minutes ? `${long(all.minutes)} to go` : ''}<Text quiet>{first ? `${first}, ${when.charAt(0).toLowerCase()}${when.slice(1)}` : when}</Text>{/if}{/snippet}
{#snippet meetSays()}{#if all?.meet}{@render named(all.meet[0])}<Text role="title" quiet>meets</Text>{@render named(all.meet[1])}{/if}{/snippet}
{#snippet genreSays()}{#if own.row === 'by'}<Text role="title">From</Text>{/if}{#if shown}<Swap id={shown.title.id} what={shown.title.wide} fit>{#snippet children(art)}<Cutout text={genre} {art} onclick={() => void goto(own.row === 'by' ? makerHref(`${own.of}s`, own.name) : `/genres/${encodeURIComponent(own.row === 'genre' ? own.genre : genre)}`)} />{/snippet}</Swap>{/if}{/snippet}
{#snippet starsSay()}<Text role="title">You gave these</Text><Rating label="Which rating" bind:value={() => Number(choice), (value) => { if (value) line.choose(value); }} />{/snippet}
{#snippet timeSays()}<Text role="title">Over by</Text><Button icon="clock" label={clock(Number(choice))} onclick={later} />{/snippet}

{#snippet waiting()}<Waiting shape={makes(own) ? 'wall' : own.row === 'tonight' ? 'wide' : aboutOf(own).includes('album') ? 'square' : 'poster'} caption />{/snippet}
{#snippet nothing()}
  {#if filled === 'failed'}<Empty caption sky="fog" title="This row didn’t load" line="Nothing of yours is lost."><Button material="clear" label="Try again" onclick={onretry} /></Empty>
  {:else}<Empty caption sky="clear" title={own.row === 'in-time' ? 'Nothing is over by then' : 'Nothing with this many stars'} />{/if}
{/snippet}
{#snippet one(it: One)}<Title title={it.title} caption still={own.row === 'miss' || line.large} large={line.large} why={explains.has(own.row)} {known} onpoint={point(it)} />{/snippet}

{#snippet inside()}<Section title="In this collection" at={all?.at ?? 0}>{#each cards as it (it.title.id)}{@render one(it)}{/each}</Section>{/snippet}

{#if own.row === 'collection' && filled !== 'none' && filled !== 'failed'}
  <Hero place="across" titles={[all?.over ?? { id: 'waits', name: 'A collection', loading: true }]} onopen={all?.over && (({ id }) => open(id))} row={all?.over && inside}>
    {#snippet actions({ id })}<Button material="clear" icon="info" label="Learn more" onclick={() => open(id)} />{/snippet}
  </Hero>
{:else if filled !== 'none' && !(suggests.has(own.row) && !chooses && all?.cards.length && !cards.length)}
  <Section title={name} {says} {at} shown={String(choice)} end={all?.next ? beforeEnd : undefined} size={own.row === 'miss' || own.row === 'worlds' || line.large ? 'large' : 'normal'} foot={!!all?.piles && !circles}
    instead={filled === 'failed' ? nothing : !all ? waiting : chooses && choice && !cards.length ? nothing : undefined}>
    {#if all?.piles && makes(own)}
      {#each all.piles as { id, href, ...wall } (id)}<World as="wall" {...wall} onclick={() => void goto(href)} />{/each}
    {:else if all?.channels}
      <Guide channels={all.channels} start={all.start ?? 0} now={minuteOf(new Date()) >= (all.start ?? 0) ? minuteOf(new Date()) : undefined} says={clock} onopen={(href) => void goto(href)}>{#snippet children(slot, picture)}{@const it = cards.find(({ title }) => title.id === slot.id)}{#if it}<Title title={it.title} wide still {picture} {known} />{/if}{/snippet}</Guide>
    {:else if own.row === 'worlds' && all?.piles}
      {#each all.piles as { id, href, ...world } (id)}<World {...world} onclick={() => void goto(href)} />{/each}
    {:else if own.row === 'nights'}
      {#each cards as { key, title, day = '', hour, faces } (key)}<Stub {day} line={hour} {faces} art={title.wide} onclick={() => void goto(title.href)}><Title {title} wide caption="inside" still {known} /></Stub>{/each}
    {:else if circles && all?.piles}
      {#each all.piles as { id, name, arts, href } (id)}<Card shape="circle" caption icon="user" {name} art={arts} {href} />{/each}
    {:else if all?.piles}
      {#each all.piles as { id, href, ...pile } (id)}<Deck as={own.row === 'albums' || own.row === 'music' ? 'record' : 'pile'} {...pile} onclick={() => void goto(href)} />{/each}
    {:else if own.row === 'before' && all?.next && all.on}
      {@const next = shownOf(all.next)}
      {#each cards as it (it.title.id)}{#if it.title.kind === 'episode'}<Title guide wide caption title={it.title} {known} />{:else}{@render one(it)}{/if}{/each}
      <Rank place={all.on.getDate()} label={written(all.on, { month: 'long' })} art={next.wide}><Title title={{ ...next, line: all.next.kind === 'show' ? 'New season' : 'Comes out' }} caption {known} /></Rank>
    {:else}
      {#each cards as it (it.title.id)}{#if it.place !== undefined}<Rank place={it.place} label={it.label} art={it.title.wide}>{@render one(it)}</Rank>{:else}{@render one(it)}{/if}{/each}
    {/if}
  </Section>
{/if}
