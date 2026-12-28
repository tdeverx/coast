<!-- Any row of any page: For You, Discover, a studio, someone, or the page of one thing. What is in it says how it looks, and which page it is on never does. -->
<script lang="ts">
  import { Button, Card, Cells, Cell, Cutout, Deck, Heads, Mosaic, Rank, Rating, Section, Segmented, Stack, Strip, Text } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { mine } from '../card/yours.svelte';
  import * as pool from '../row-styles/pool';
  import Approved from '../row-styles/Row.svelte';
  import type { Of } from '../see-all/data';
  import { inPart } from '../see-all/data';
  import One from '../see-all/One.svelte';
  import { useCore } from './core.svelte';
  import { idOf } from './library';
  import { going, type Kind } from './media';
  import type { PageId } from './pages';
  import Places from './Places.svelte';
  import type { Card as Held, Line, Slice, Spec } from './rows';
  import Screen from './Screen.svelte';
  import Work from './Work.svelte';
  import { reviewsOf, seen as thingOf, talks } from '../together/data';
  import { social } from '../together/hooks';
  import Thought from '../together/Thought.svelte';
  import Round from '../together/Round.svelte';
  import { useCompany } from '../together/state.svelte';
  let { one }: { one: Spec } = $props();
  const core = useCore();
  const company = useCompany();
  let row = $state<ReturnType<typeof Section>>(), near = $state<number>();
  // svelte-ignore state_referenced_locally
  let opened = $state(one.slices?.find(({ left }) => left)?.id);
  /** The media bar goes to one of them, and that one opens. */
  export function show(at: number) { const slice = one.slices?.[at]; if (slice && !slice.sealed) opened = slice.id; row?.show(at); }
  const go = (page: string, id: string) => core.go({ page: page as PageId, id });
  const press = (deck: { id: string; page?: string }) => (deck.page ? () => go(deck.page!, deck.id) : undefined);
  /** by hand: more lines than this stand in columns beside each other, as even as they go */
  const LONG = 8;
  const columns = (all: Line[]) => { const many = Math.ceil(all.length / LONG), each = Math.ceil(all.length / many); return Array.from({ length: many }, (_, i) => all.slice(i * each, (i + 1) * each)); };
  const part = $derived(core.partNow as 'continue' | 'later' | 'favourites'), watched = $derived(!core.goes);
  const says = $derived(one.mosaic?.pieces[near ?? -1] ?? one.mosaic?.pieces.find(({ id }) => id === one.here));
  const wideOf = (card: Held) => ('work' in card ? card.work.wide ?? card.work.art : pool.wideOf(card.title));
</script>

{#snippet beside()}{#if one.adds}<Button icon="plus" label={one.adds} onclick={() => {}} />{:else}<Text quiet>{one.end}</Text>{/if}{/snippet}
{#snippet named()}{#if one.list}<Cutout large text={one.name} art={wideOf(one.cards!.find((it) => 'title' in it && it.title.wide) ?? one.cards![0]!)} onclick={() => core.library({ from: `list:${one.name}` })} />{:else}{#if one.faces}<Heads faces={one.faces} />{/if}{#if one.before}<Text role="title">{one.before}</Text>{/if}{#if one.to && one.art}<Cutout text={one.to.page === 'title' ? pool.one(one.to.about).name : one.name} art={one.art} onclick={() => go(one.to!.page, one.to!.about)} />{:else}<Text role="title">{one.name}</Text>{/if}{/if}{/snippet}
{#snippet card(it: Held)}{#if 'work' in it}<Work work={it.seen === undefined ? it.work : { ...it.work, done: it.seen }} here={one.here === it.work.id} onopen={one.onpick && (() => one.onpick!(it.work.id))} />{:else}<Screen title={it.title} line={it.line} seen={it.seen} large={one.as === 'large'} caption={one.as !== 'large'} />{/if}{/snippet}
{#snippet slice(it: Slice)}{@const wide = opened === it.id}
  <Strip name={it.name} line={it.line} short={it.short} art={it.art} open={wide} sealed={it.sealed}>
    {#snippet children(picture)}<Title kind="episode" guide wide here={wide && one.here === it.id} more={{ slim: !wide, picture, onpoint: (is) => { if (is && !it.sealed) opened = it.id; } }} title={{ id: it.id, name: it.name, wide: it.art, tall: it.art, facts: it.seen ? { watched: true } : it.left ? { left: it.left } : {} }} onopen={() => { if (wide) one.onpick?.(it.id); else opened = it.id; }} />{/snippet}
  </Strip>{/snippet}
{#snippet segments()}<Segmented label="Progress" options={core.parts} bind:value={() => core.partNow, (to) => { core.part = to as typeof core.part; }} />{/snippet}

{#if one.as === 'approved'}<Approved of={one.row!.of as 'cards'} look={one.row!.look} on={one.row!.on} />
{:else if one.as === 'places'}<Places />
{:else if one.as === 'talk'}{@const talk = talks.find(({ key }) => key === one.talk)}{#if talk}<Round {talk} bare />{/if}
{:else if one.as === 'reviews'}{@const title = pool.screen.find(({ id }) => id === one.talk)}{#if title}{@const thing = thingOf(title)}<Section title={one.name} steps>{#snippet end()}<Button icon="star" label={company.stars(thing) ? 'Your review' : 'Review'} onclick={() => social.review(thing)} />{/snippet}{#each [...company.reviewed.filter(({ id, stars }) => id === thing.id && stars), ...reviewsOf(thing)] as it (it.key)}<Thought one={it} on="thing" />{/each}</Section>{/if}
{:else if one.as === 'progress'}<Section title={one.name} href={`#library-${idOf({ part: core.kindNow, from: core.partNow })}`} end={segments} shown={core.partNow}>{#if watched}{#each inPart(core.partNow, (core.kindNow || 'all') as Of).slice(0, 12) as it (it.title.id)}<One one={it} />{/each}{:else}{#each going[core.kindNow as Exclude<Kind, 'album'>][part] as work (work.id)}<Work {work} />{/each}{/if}</Section>
{:else if one.as === 'lines'}
  <Section title={one.name} href={one.href} list>
    {#if one.story}<Text as="p" role="read">{one.story}</Text>{/if}
    {#if one.rates}{@const id = one.rates}<Cells label="Your stars"><Cell icon="star" label="You"><Rating value={mine.of(id).rating ?? 0} onchange={(rating) => mine.set(id, { rating: rating || undefined })} /></Cell></Cells>{/if}
    {#each columns(one.lines!) as lines, i (i)}<Cells label={one.name}>{#each lines as line, i (i)}<Cell {...line} />{/each}</Cells>{/each}
  </Section>
{:else if one.as === 'mosaic'}{@const { art, pieces, says: rest } = one.mosaic!}
  <Section title={one.name} href={one.href} alone={!!rest} list="whole"><Stack>
    <Mosaic {art} {pieces} bind:at={near} onpick={(at) => one.onpick?.(pieces[at]!.id)} />
    {#if rest}<Stack center gap="tight"><Text role="title">{says?.name ?? one.name}</Text><Text quiet>{says ? `${says.done ? 'You have it' : 'Not yet'}. ${says.line}` : rest}</Text></Stack>{/if}
  </Stack></Section>
{:else}
  <Section bind:this={row} title={one.name} href={one.href} at={one.at} says={one.before || one.to || one.faces || one.list ? named : undefined} end={one.end || one.adds ? beside : undefined} size={one.as === 'large' ? 'large' : 'normal'} high={one.as === 'ranked' ? 4 : 1} foot={one.as === 'decks' || one.as === 'records'} steps>
    {#if one.as === 'slices'}{#each one.slices! as it (it.id)}{#if it.season}<Rank {...it.season}>{@render slice(it)}</Rank>{:else}{@render slice(it)}{/if}{/each}
    {:else if one.as === 'clips'}{#each one.clips! as { id, name, art } (id)}<Card shape="wide" caption {name} {art} badges={one.here === id ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }] : []} corners={{ 'top-right': ['here'] }} action={{ icon: 'play', label: `Play ${name}`, onclick: () => one.onpick?.(id) }} onclick={() => one.onpick?.(id)} />{/each}
    {:else if one.as === 'people'}{#each one.decks! as deck (deck.id)}<Card shape="circle" caption name={deck.name} line={deck.line} art={deck.arts[0]} onclick={press(deck)} />{/each}
    {:else if one.as === 'ranked'}{#each one.decks! as deck, i (deck.id)}<Rank as="line" place={i + 1}><Card place="side" shape="square" caption name={deck.name} line={deck.line} art={deck.arts[0]} onclick={() => one.onpick?.(deck.id)} /></Rank>{/each}
    {:else if one.decks}{#each one.decks as deck (deck.id)}<Deck as={one.as === 'records' ? 'record' : 'pile'} name={deck.name} line={deck.line} arts={deck.arts.filter((art) => art !== undefined)} onclick={press(deck)} />{/each}
    {:else}{#each one.cards! as it, i (`${'work' in it ? it.work.id : it.title.id} ${i}`)}{#if it.place === undefined}{@render card(it)}{:else}<Rank place={it.place} label={it.when} art={wideOf(it)}>{@render card(it)}</Rank>{/if}{/each}{/if}
  </Section>
{/if}
