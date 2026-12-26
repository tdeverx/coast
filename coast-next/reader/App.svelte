<!-- An e-book as a 3D book, in four takes on where everything stands that you can do with it. A button in the bar picks the take. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Button, Card, Cell, Chat, Dialog, Dock, Edge, Frame, Hands, Options, Page, Section, Stack, Stage, screen, type Held, type Who } from '../../coastal';
  import { FrameRate } from '../../coastal/tools';
  import { Talk } from '../chat/talk.svelte';
  import { from as made } from '../for-you/media';
  import { people } from '../hub/people';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import Choice from './Choice.svelte';
  import Contents from './Contents.svelte';
  import Find from './Find.svelte';
  import Look from './Look.svelte';
  import { book, nameOf, Reading } from './reading.svelte';
  import { ways, type Way } from './ways';

  const asked = new URLSearchParams(location.search), clean = asked.has('clean');
  const reading = new Reading(), hub = new Hub(), hands = new Hands(), titles = made(0);
  const who = (id: string): Who => { const one = people.find((person) => person.id === id)!; return { name: one.name, art: one.face }; };
  const party = $derived(reading.lead !== 'alone'), talk = new Talk(() => ['june', 'rowan', 'sol'].map(who));
  let last: Way = ways[Number(asked.get('way') ?? 1) - 1] ?? ways[0];
  reading.way = last;
  $effect(() => hub.stop);
  $effect(() => { if (party && reading.there) { untrack(() => talk.begin()); return () => { talk.stop(); talk.lines = []; }; } });
  $effect(reading.follow);
  /** Another take is another way to hold the same book, so it is made again where it is. */
  function pick(way: Way) { reading.way = way; reading.spread = false; hands.page = undefined; if (reading.there) reading.again(); }
  const open = ({ currentTarget }: MouseEvent) => { const picture = (currentTarget as HTMLElement).querySelector('img') ?? (currentTarget as HTMLElement); reading.start(() => picture.getBoundingClientRect()); };

  // The pill holds what can be done with the book, as it does with a film.
  $effect(() => { hands.there = reading.open; });
  const inPill = $derived(reading.way.id === 'pill' || reading.way.id === 'pages');
  const held = $derived.by((): Held | undefined => {
    if (!reading.there || !inPill) return;
    const chapter = nameOf(reading.chapter);
    return { hands, host: reading.host, playing: { id: book.id, title: chapter, line: reading.host ? `${reading.host} leads` : book.title, art: book.cover, kind: 'book', at: reading.page, length: reading.total, chapters: reading.chapters, still: reading.still }, onplay: () => {}, onstop: reading.stop, onseek: (to) => reading.toPage(to), onback: () => reading.skip(-1), onskip: () => reading.skip(1),
      pages: [...(reading.host ? [] : [{ id: 'contents', icon: 'list' as const, label: 'Contents', content: row }]), { id: 'find', icon: 'search', label: 'Search', content: finds }, { id: 'look', icon: 'uppercase', label: 'Text', content: looks }] as Held['pages'] };
  });
  // On a full page the contents are not over the pill: all pages step back.
  $effect.pre(() => { if (reading.way.id === 'pages' && hands.page === 'contents') untrack(() => { hands.page = undefined; reading.spread = true; }); });
  // They start at the row someone is in.
  $effect(() => { if (reading.spread) void tick().then(() => { const rows = [...document.querySelectorAll('section')].slice(-8); rows[Math.floor(untrack(() => reading.chapter) / 17)]?.scrollIntoView({ block: 'center' }); }); });
  // Or the sidebar does.
  const inSide = $derived(reading.way.id === 'side' && reading.open);
  let tab = $state<'contents' | 'find' | 'look'>('contents');
  const beside = () => { hub.open = false; hub.beside = { id: 'reading', title: book.title, content: side, gone: () => {} }; };
  $effect(() => { if (inSide && !screen.phone) untrack(beside); else if (!inSide) untrack(() => { if (hub.beside) { hub.beside = undefined; hub.open = false; } }); });
  // Whoever opens the sidebar again while reading finds the book there.
  $effect(() => { if (inSide && hub.open && !hub.place && !hub.beside) untrack(beside); });
  // Or a menu on the book itself.
  const inBook = $derived(reading.way.id === 'inside');
  let dialog = $state<'find' | 'look'>(), kept = $state<'find' | 'look'>('look');
  const ask = (what: 'find' | 'look') => { kept = what; dialog = what; };

  function key(event: KeyboardEvent) {
    if (!reading.open || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const on = event.target as Element;
    if (on.closest('input, textarea, [contenteditable], [role=slider], [role=menu], [role=dialog]')) return;
    if (event.key === 'Escape') { if (hands.page) hands.page = undefined; else if (reading.spread) reading.spread = false; else void reading.stop(); }
    else if (event.key === 'ArrowRight' || event.key === 'PageDown' || (event.key === ' ' && !on.closest('button, a'))) reading.step(1);
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') reading.step(-1);
    else return;
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={key} />

{#snippet content()}<Page>
  <Section title="Carry on reading">
    <Card art={book.cover} name={book.title} onclick={open} />
    {#each titles.slice(0, 9) as one (one.id)}<Card art={one.tall} name={one.name} />{/each}
  </Section>
  <Section title="New to you">{#each titles.slice(3) as one (one.id)}<Card shape="wide" art={one.wide} name={one.name} />{/each}</Section>
</Page>{/snippet}

{#snippet row()}<Contents {reading} as="row" />{/snippet}
{#snippet finds()}<Find {reading} inside />{/snippet}
{#snippet looks()}<Stack><Look {reading} inside /></Stack>{/snippet}
{#snippet side()}<Stack>
  <Stack across><Button bare icon="list" label="Contents" pressed={tab === 'contents'} onclick={() => (tab = 'contents')} /><Button bare icon="search" label="Search" pressed={tab === 'find'} onclick={() => (tab = 'find')} /><Button bare icon="uppercase" label="Text" pressed={tab === 'look'} onclick={() => (tab = 'look')} /></Stack>
  {#if tab === 'contents'}<Contents {reading} as="lines" />{:else if tab === 'find'}<Find {reading} />{:else}<Look {reading} />{/if}
</Stack>{/snippet}
{#snippet wall()}<Page><Contents {reading} as="wall" /></Page>{/snippet}
{#snippet menu()}
  <Cell icon="list" label="Contents" onclick={reading.contents} />
  <Cell icon="search" label="Search" onclick={() => ask('find')} />
  <Cell icon="uppercase" label="Text" onclick={() => ask('look')} />
  <Cell icon="close" label="Close the book" onclick={reading.stop} />
{/snippet}

{#snippet drawn()}<Stage open={reading.open} label={book.title} draw={reading.draw} rests={reading.rests} light={reading.paper !== 'night'} aside={hub.open && !screen.narrow} onaside={reading.aside} onclose={inBook ? undefined : reading.spread ? () => (reading.spread = false) : reading.stop} controls={!(reading.way.id === 'side' && hub.open && screen.narrow)} over={reading.spread ? wall : undefined} />{/snippet}
{#snippet stage()}{#key reading.turn}{#if inBook}<Options label={book.title} {menu} onopen={(is) => (reading.onmenu = is)}>{@render drawn()}</Options>{:else}{@render drawn()}{/if}{/key}{/snippet}

{#snippet bar()}
  <Dialog bind:open={() => !!dialog, (is) => { if (!is) dialog = undefined; }} title={kept === 'find' ? 'Search' : 'Text'}>{#if kept === 'find'}<Find {reading} inside />{:else}<Look {reading} inside />{/if}</Dialog>
  {#if !clean}<Dock at="top" shown={!hub.over && !hub.open}><Choice {reading} onpick={pick} /></Dock>{/if}
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet hubSide()}<HubSide {hub} />{/snippet}
{#snippet pill()}
  <HubPill {hub} shown={!reading.there || hub.open || reading.way.id === 'side'} />
{/snippet}
{#snippet player()}
  {#if inPill}<Chat lines={party ? talk.lines : []} player={held} alone={!party} you={who('morgan')} felt={talk.felt} at={reading.way.id === 'pages' ? 'middle' : 'right'} aside={hub.open} shown={reading.open && reading.opened && !reading.spread} onsend={talk.send} onreact={talk.react} ongone={talk.gone} />
  {:else if party}<Chat lines={talk.lines} you={who('morgan')} felt={talk.felt} at="left" shown={reading.open && !hub.open} onsend={talk.send} onreact={talk.react} ongone={talk.gone} />{/if}
{/snippet}

<Frame {content} stage={reading.there ? stage : undefined} {bar} {blur} hub={hubSide} {pill} {player} />
{#if !clean}<FrameRate />{/if}
