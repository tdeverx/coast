<!-- Universe hubs, seven ideas by number. Every piece is from the kit. This file only says what goes in which layer. -->
<script lang="ts">
  import type { Component } from 'svelte';
  import { Button, Cell, Cells, Dock, Edge, Frame, Side, Stack, Swap, screen, type SidePage } from '../../coastal';
  import About from './About.svelte';
  import Beside from './Beside.svelte';
  import Chapters from './Chapters.svelte';
  import Countdown from './Countdown.svelte';
  import Film from './Film.svelte';
  import FilmFoot from './FilmFoot.svelte';
  import Order from './Order.svelte';
  import Orders from './Orders.svelte';
  import Timeline, { trip } from './Timeline.svelte';
  import Wall from './Wall.svelte';
  import Worlds from './Worlds.svelte';
  import WorldsFoot from './WorldsFoot.svelte';
  import { plural, universes, wide, Verse } from './universe.svelte';

  const verse = new Verse();
  type Idea = { id: string; name: string; page: Component<{ verse: Verse }>; foot?: Component<{ verse: Verse }> };
  const ideas: Idea[] = [
    { id: 'timeline', name: 'Timeline', page: Timeline },
    { id: 'chapters', name: 'Chapters', page: Chapters, foot: Orders },
    { id: 'beside', name: 'Beside', page: Beside, foot: Orders },
    { id: 'film', name: 'Like a film', page: Film, foot: FilmFoot },
    { id: 'wall', name: 'Wall', page: Wall, foot: Orders },
    { id: 'worlds', name: 'Worlds', page: Worlds, foot: WorldsFoot },
    { id: 'countdown', name: 'Countdown', page: Countdown },
  ];
  let at = $state(0);
  const idea = $derived(ideas[at]!), clean = location.search.includes('clean');
  // `#marvel-3` is the third idea about Marvel.
  const read = () => { const [, id, number] = /^#(.+)-(\d+)$/.exec(location.hash) ?? []; if (id) { if (verse.u.id !== id) verse.go(id); at = Math.min(ideas.length, Math.max(1, Number(number))) - 1; } };
  read();
  const go = (id: string, to: number) => { if (id !== verse.u.id) verse.go(id); at = (to + ideas.length) % ideas.length; verse.clear(); scrollTo({ top: 0, behavior: 'instant' }); history.replaceState(null, '', `#${id}-${at + 1}`); };
  /** The third idea keeps the side open, with the whole order in it. */
  const beside = $derived(idea.id === 'beside' && !screen.narrow);
  const about = $derived<SidePage | undefined>(verse.open && { id: verse.open.id, title: verse.open.name, art: wide(verse.open), content: told });
  const close = () => { verse.open = undefined; };
  let last = $state.raw<typeof verse.open>();
  $effect.pre(() => { if (verse.open) last = verse.open; });
</script>

<svelte:window onhashchange={read} />

{#snippet told()}{#if last}<About {verse} title={last} />{/if}{/snippet}
{#snippet others()}<Cells>{#each universes as u (u.id)}<Cell label={u.name} line={plural(u.titles.length, 'title')} pressed={u.id === verse.u.id} onclick={() => go(u.id, at)} />{/each}</Cells>{/snippet}
{#snippet numbers()}<Cells>{#each ideas as { id, name }, number (id)}<Cell label={`${number + 1}  ${name}`} pressed={number === at} onclick={() => go(verse.u.id, number)} />{/each}</Cells>{/snippet}

<!-- Which idea. It is not part of any of them. -->
{#snippet picker()}{#if !clean}<Stack across>{#if !screen.phone}<Button bare icon="left" label="Previous idea" onclick={() => go(verse.u.id, at - 1)} />{/if}<Button label={`${at + 1}  ${idea.name}`} opens="menu" menu={numbers} /><Button bare icon="right" label="Next idea" onclick={() => go(verse.u.id, at + 1)} /></Stack>{/if}{/snippet}
{#snippet content()}<Swap id={`${verse.u.id} ${idea.id}`} what={idea}>{#snippet children({ page: Here })}<Here {verse} />{/snippet}</Swap>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={!!verse.open || beside} />{/snippet}
{#snippet bar()}<Dock at="top">
  {#snippet start()}<Stack across><Button icon="orbit" label={verse.u.name} opens="menu" menu={others} />{#if beside}{@render picker()}{/if}</Stack>{/snippet}
  {#snippet end()}{#if !beside}{@render picker()}{/if}{/snippet}
</Dock>{/snippet}
{#snippet hub()}<Side open={!!verse.open || beside} label={beside ? 'Order' : 'About'} onclose={beside ? undefined : close} back={verse.open && close} page={about}>{#if beside}<Stack gap="section"><Order {verse} /></Stack>{/if}</Side>{/snippet}
{#snippet pill()}
  {@const Foot = idea.foot}
  {#if Foot}<Foot {verse} />{:else if idea.id === 'timeline'}<Orders {verse}>{#if trip.away}<Button bare icon="history" label="Back to where you are" onclick={() => trip.line?.back()} />{/if}</Orders>{/if}
{/snippet}

<Frame {content} {blur} {bar} {hub} {pill} />
