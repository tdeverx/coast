<!-- Any row of any page. What is in it says how it stands, and which page it is on never does. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Card, Cell, Cells, Deck, Empty, Guide, Hero, Mosaic, Rank, Rows, Section, Stack, Text, Waiting, screen } from 'coastal';
  import { profilePath } from '#lib/profile/url.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Title from '../card/Title.svelte';
  import { clock } from '../when';
  import { type One } from '../for-you/cards';
  import Places from '../for-you/Places.svelte';
  import ListOf from '../library/ListOf.svelte';
  import Mix from '../mix/Feature.svelte';
  import Progress from '../progress/Progress.svelte';
  import Episodes from '../title/Episodes.svelte';
  import Stats from '../stats/Stats.svelte';
  import Pictures from '../title/Pictures.svelte';
  import { heroOf, shownOf } from '../titles';
  import About from './About.svelte';
  import type { Is, Spec } from './sheet';
  import Top from './Top.svelte';
  import Visits from './Visits.svelte';
  import Together from '../together/Together.svelte';
  let { one, known, onnear, onfilled }: {
    one: Spec;
    known: Known;
    /** It is about to be on the screen, or is through, so what stands under it may be asked for. */
    onnear?: () => void;
    /** Hears whether a row that asks for itself turned out to have something. */
    onfilled?: (filled: boolean) => void;
  } = $props();
  let row = $state<Section>(), parts = $state<Episodes>(), close = $state(false), looked = $state<number>();
  /** Brings one of them into view, or all of it to the top. */
  export function show(at?: number) {
    if (at === undefined) return row?.bring();
    const which = one.as === 'episodes' && one.all !== 'failed' ? one.all?.[at]?.item.id : undefined;
    if (which) parts?.show(which); else row?.show(at);
  }
  const near = () => { close = true; onnear?.(); };
  // As one plain word: what is known of them changes the row too, and that must not ask for it all over again.
  const ids = $derived((one.as === 'cards' ? one.cards.map(({ title }) => title.id) : one.as === 'best' ? one.titles.map(it => it.id) : one.as === 'guide' ? [...one.on.keys()] : one.as === 'together' && one.piece.as === 'events' ? one.piece.items.map(({ title }) => title.id) : []).join());
  $effect(() => (close && ids ? known.show(ids.split(',')) : undefined));
  const wide = $derived(one.as === 'list' && /^(?:later )?music/.test(one.list.id));
  const open = (to: string) => void goto(to);
  const revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
</script>

{#snippet waiting()}<Waiting caption shape={wide ? 'square' : 'poster'} />{/snippet}
{#snippet card(it: One, row: Is<'cards'>)}<Title title={it.title} {known} wide={it.wide} whole={it.whole} large={row.large} caption={row.caption} still={row.still} why={row.why} guide={row.guide} here={!!row.here && row.here === it.title.id} onpoint={row.onlook && ((is) => { if (is) row.onlook!(it.title.id); })} onopen={row.onpick && (() => row.onpick!(it.title.id))} />{/snippet}

{#if one.as === 'cards'}
  <Section title={one.name} href={one.href} bind:this={row} at={one.at} size={one.large ? 'large' : 'normal'} instead={one.cards.length ? undefined : waiting} onnear={near}>
    {#each one.cards as it, i (it.key ?? `${it.title.id} ${i}`)}{#if it.place === undefined}{@render card(it, one)}{:else}<Rank place={it.place} label={it.label} art={it.title.wide || it.title.tall}>{@render card(it, one)}</Rank>{/if}{/each}
  </Section>
{:else if one.as === 'episodes'}{@const { onopened } = one}
  <Episodes bind:this={parts} all={one.all} from={one.at} bind:opened={() => one.opened, onopened} onlook={one.onlook} page={one.page} onnear={near} />
{:else if one.as === 'best'}
  <Section title={one.name} size="large" high={4} onnear={near}>
    <Rank as="step" spans><Title title={one.titles[0]!} large {known} /></Rank>
    {#each one.titles.slice(1) as title, i (title.id)}
      <Rank as="line" place={i + 2}><Title {title} place="side" {known} /></Rank>
    {/each}
  </Section>
{:else if one.as === 'people'}
  <Section title={one.name} href={one.href} onnear={near}>{#each one.people as { id, name, line, art, href, onclick } (id)}<Card shape="circle" caption icon="user" {name} {line} {art} {href} {onclick} />{/each}</Section>
{:else if one.as === 'pictures'}<Pictures {one} onnear={near} />
{:else if one.as === 'decks' || one.as === 'records'}{@const as = one.as === 'records' ? 'record' : 'pile'}
  {@const { add, none } = one}
  {#snippet makes()}<Button {...add!} />{/snippet}
  {#snippet empty()}<Empty caption sky="clear" title={none!.title} line={none!.line} />{/snippet}
  <Section title={one.name} href={one.href} bind:this={row} foot end={add && makes} instead={none && !one.decks.length ? empty : undefined} onnear={near}>{#each one.decks as { id, href, ...deck } (id)}<Deck {as} {...deck} onclick={() => open(href)} />{/each}</Section>
{:else if one.as === 'ranked'}
  <Section title={one.name} href={one.href} high={4} onnear={near}>{#each one.songs as { id, ...song }, i (id)}<Rank as="line" place={i + 1}><Card place="side" shape="square" caption icon="music" {...song} /></Rank>{/each}</Section>
{:else if one.as === 'lines'}
  <Section title={one.name} href={one.href} list onnear={near}>{#each one.groups as { label, title, lines } (label)}{#if one.loose}{#each lines as line, i (i)}<Cell {...line} />{/each}{:else if lines.length}<Cells {title} label={title ? undefined : label}>{#each lines as line, i (i)}<Cell {...line} />{/each}</Cells>{/if}{/each}</Section>
{:else if one.as === 'together'}<Together piece={one.piece} {known} onnear={near} />
{:else if one.as === 'about'}<About {one} onnear={near} />
{:else if one.as === 'stats'}<Stats drawings={one.drawings} onnear={near} />
{:else if one.as === 'friends'}{@const { art } = one}
  <Section title="Friends" list onnear={near}>{#each one.friends as { id, says, face } (id)}<Rows label={says} notes={[{ id, title: says, faces: [face], art, open: () => open(profilePath(id)) }]} />{/each}</Section>
{:else if one.as === 'mosaic'}{@const { pieces, art, says, here, onpick } = one}{@const now = pieces[looked ?? -1] ?? pieces.find(({ id }) => id === here)}
  <Section title={one.name} href={one.href} list="whole" onnear={near}><Stack>
    {#if art}<Mosaic {art} {pieces} bind:at={looked} onpick={(at) => onpick(pieces[at]!.id)} />{:else if one.href}<Cell icon="trophy" label="All of them" href={one.href} />{/if}
    {#if says}<Stack center gap="tight"><Text role="title">{now?.name ?? says.name}</Text><Text quiet>{now ? [now.done ? 'You have it' : 'Not yet', now.line].filter(Boolean).join('. ') : says.line}</Text></Stack>{/if}
  </Stack></Section>
{:else if one.as === 'guide'}{@const { on } = one}
  <Section title={one.name} onnear={near}><Guide channels={one.days} start={one.start} says={clock}>{#snippet children(slot, picture)}{@const item = on.get(slot.id)}{#if item}<Title title={shownOf(item, true)} wide still {picture} {known} />{/if}{/snippet}</Guide></Section>
{:else if one.as === 'across'}{@const { item, over, acts } = one}
  {#if item}
    {@const learn = { icon: 'info' as const, label: 'Learn more', onclick: () => open(`/media/${item.id}`) }}
    <!-- A small screen has no room for both. There the picture itself opens it. -->
    <Hero place="across" titles={[{ ...heroOf(item, {}, canOf(page.data).all), path: over }]} onopen={learn.onclick}>{#snippet actions()}<Top acts={{ title: shownOf(item), main: acts ?? [learn], more: acts && !screen.narrow ? [learn] : [] }} />{/snippet}</Hero>
  {/if}
{:else if one.as === 'mix'}<Mix onnear={near} />
{:else if one.as === 'list'}{@const { list, shown, mark, onfilled: hears, waits } = one}
  {#snippet marked(drawn: import('svelte').Snippet, item: import('#lib/ui/shelves/types.js').ShelfItem, before: import('#lib/ui/shelves/types.js').ShelfItem | undefined)}{@const now = mark!(item)}{#if now && (!before || mark!(before) !== now)}<Rank place={now} art={shownOf(item).wide || shownOf(item).tall}>{@render drawn()}</Rank>{:else}{@render drawn()}{/if}{/snippet}
  <ListOf {list} {known} quiet={!waits} as={shown} one={mark && marked} onnear={near} onfilled={(is, items) => { onfilled?.(is); if (is) hears?.(items); }} />
{:else if one.as === 'progress'}{@const { filter, onfilled: hears } = one}
  <Progress who={page.data.user?.id ?? ''} username={one.username} {known} {revision} {filter} onnear={near} onfilled={(is) => { onfilled?.(is); hears?.(is); }} />
{:else if one.as === 'places'}<Places onnear={near} {onfilled} />
{:else if one.as === 'visit'}<Visits visit={one.visit} fixed={one.fixed} {known} onover={near} />{/if}
