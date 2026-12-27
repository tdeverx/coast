<!-- Universe hubs, seven ideas by number, and the tracker of the first one on other things. Every piece is from the kit. This file only says what goes in which layer. -->
<script lang="ts">
  import type { Component } from 'svelte';
  import { Button, Cell, Cells, Dock, Edge, Frame, Side, Stack, Swap, screen, type SidePage } from '../../coastal';
  import About from './About.svelte';
  import Beside from './Beside.svelte';
  import Chapters from './Chapters.svelte';
  import Countdown from './Countdown.svelte';
  import Elsewhere from './Elsewhere.svelte';
  import ElsewhereFoot from './ElsewhereFoot.svelte';
  import Film from './Film.svelte';
  import FilmFoot from './FilmFoot.svelte';
  import Kinds from './Kinds.svelte';
  import Order from './Order.svelte';
  import Orders from './Orders.svelte';
  import Timeline from './Timeline.svelte';
  import TimelineFoot from './TimelineFoot.svelte';
  import Wall from './Wall.svelte';
  import Worlds from './Worlds.svelte';
  import WorldsFoot from './WorldsFoot.svelte';
  import { logoOf, plural, universes, wide, Verse } from './universe.svelte';

  const verse = new Verse();
  type Any = Component<{ verse: Verse }>;
  type Idea = { id: string; name: string; page: Any; foot?: Any };
  const ideas: Idea[] = [
    { id: 'timeline', name: 'Timeline', page: Timeline, foot: TimelineFoot },
    { id: 'chapters', name: 'Chapters', page: Chapters, foot: Orders },
    { id: 'beside', name: 'Beside', page: Beside, foot: Orders },
    { id: 'film', name: 'Like a film', page: Film, foot: FilmFoot },
    { id: 'wall', name: 'Wall', page: Wall, foot: Orders },
    { id: 'worlds', name: 'Worlds', page: Worlds, foot: WorldsFoot },
    { id: 'countdown', name: 'Countdown', page: Countdown },
    { id: 'elsewhere', name: 'Tracker elsewhere', page: Elsewhere, foot: ElsewhereFoot },
  ];
  let at = $state(0);
  const idea = $derived(ideas[at]!), clean = location.search.includes('clean');
  // `#marvel-3` is the third idea about Marvel.
  const read = () => { const [, id, number] = /^#(.+)-(\d+)$/.exec(location.hash) ?? []; if (id) { if (number === '9') { verse.every = true; at = 0; if (verse.u.id !== id) verse.go(id); return; } if (verse.u.id !== id) verse.go(id); at = Math.min(ideas.length, Math.max(1, Number(number))) - 1; } };
  // `#marvel-9` was every line, which is now an option of the first idea.
  read();
  if (location.search.includes('every')) verse.every = true;
  // How much of the universe's own colour the page has. Black for now, the others are to come back to: `?look=soft` opens with some.
  const looks = [{ id: 'plain', name: 'Black' }, { id: 'soft', name: 'Soft colour' }, { id: 'strong', name: 'Strong colour' }] as const;
  let look = $state(looks.find(({ id }) => location.search.includes(`look=${id}`))?.id ?? 'plain');
  const page = $derived(look === 'plain' || idea.id === 'elsewhere' ? undefined : { colour: verse.u.colour, much: look });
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

{#snippet colours()}<Cells>{#each looks as { id, name } (id)}<Cell label={name} pressed={id === look} onclick={() => (look = id)} />{/each}</Cells>{/snippet}

<!-- Which idea. It is not part of any of them. -->
{#snippet picker()}{#if !clean}<Stack across><Button bare icon="sparkle" label="Colour of the page" pressed={look !== 'plain'} opens="menu" menu={colours} />{#if !screen.phone}<Button bare icon="left" label="Previous idea" onclick={() => go(verse.u.id, at - 1)} />{/if}<Button label={screen.phone ? `Idea ${at + 1}` : `${at + 1}  ${idea.name}`} opens="menu" menu={numbers} />{#if !screen.phone}<Button bare icon="right" label="Next idea" onclick={() => go(verse.u.id, at + 1)} />{/if}</Stack>{/if}{/snippet}
{#snippet content()}<Swap id={`${verse.u.id} ${idea.id}`} what={idea}>{#snippet children({ page: Here })}<Here {verse} />{/snippet}</Swap>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={!!verse.open || beside} />{/snippet}
{#snippet bar()}<Dock at="top">
  {#snippet start()}<Stack across>{#if idea.id === 'elsewhere'}<Kinds />{:else}<Button icon="orbit" logo={logoOf(verse.u)} label={verse.u.name} opens="menu" menu={others} />{/if}{#if beside}{@render picker()}{/if}</Stack>{/snippet}
  {#snippet end()}{#if !beside}{@render picker()}{/if}{/snippet}
</Dock>{/snippet}
{#snippet hub()}<Side open={!!verse.open || beside} label={beside ? 'Order' : 'About'} onclose={beside ? undefined : close} back={verse.open && close} page={about}>{#if beside}<Stack gap="section"><Order {verse} /></Stack>{/if}</Side>{/snippet}
{#snippet pill()}
  {@const Foot = idea.foot}
  {#if Foot}<Foot {verse} />{/if}
{/snippet}

<Frame {page} {content} {blur} {bar} {hub} {pill} />
