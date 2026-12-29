<!-- Every piece of the kit, and its docs. It is made of the kit and reads itself from it, see read.ts. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Dock, Button, Edge, Frame, Hero, Icon, Lazy, Page, Pill, Search, Section, Side, Stack, Swap, Text, Tiles, screen, type SidePage } from '../index';
  import FrameRate from '../tools/FrameRate.svelte';
  import Spaces from '../tools/Spaces.svelte';
  import { Finding, pieces } from './finding.svelte';
  import { sun } from './made-up';
  import Canvas from './parts/Canvas.svelte';
  import Folders from './parts/Folders.svelte';
  import One from './parts/One.svelte';
  import Piece from './parts/Piece.svelte';
  import Shelf from './parts/Shelf.svelte';
  import Values from './parts/Values.svelte';
  import { entries, Reference, shown, type Panel } from './state.svelte';

  const reference = new Reference();
  let room = $state(0), all = $state<Lazy<(typeof shown)[number]>>();
  /** Then the side goes over the page, and closes with a press beside it. */
  const small = $derived(screen.narrow);
  const finding = new Finding(() => reference.at?.id, (id) => { location.hash = id; });
  untrack(() => { reference.open = !small && reference.panel === 'options'; });
  // On a phone the open search takes the whole width, and there is one thing open at a time.
  const alone = $derived(screen.phone && finding.open);
  $effect(() => { if (finding.open && small) reference.open = false; });
  /** What a button of the frame brings, in the place of the list. */
  const page = $derived.by((): SidePage | undefined => {
    const pages: Partial<Record<Panel, SidePage>> = { options: reference.beside, canvas: { id: 'canvas', title: 'Canvas', content: canvas } };
    return reference.panel && pages[reference.panel];
  });
  const deeper = $derived.by((): SidePage | undefined => (reference.folder ? { id: reference.folder, title: reference.folder, content: shelf } : undefined));
  const about = `${pieces(entries.length)}, made of itself.`;

  const go = async () => {
    const back = reference.at?.id;
    reference.read();
    if (reference.at?.id === back) return;
    // Beside the page there is room for its options. Over it they wait until someone asks.
    reference.open = !small && (reference.open || reference.panel === 'options');
    await tick();
    if (reference.at) scrollTo({ top: 0, behavior: 'instant' });
  };
  /** Back among all of them, it stands where it was left. What is above it is still being measured, so it asks until that holds, or until someone scrolls. */
  const laid = () => {
    const there = reference.last && all?.place(reference.last);
    if (!there) return;
    const top = Math.max(0, there.top - innerHeight / 4);
    if (Math.abs(scrollY - top) < 2) reference.last = undefined; else scrollTo({ top, behavior: 'instant' });
  };
  const leave = () => { reference.last = undefined; };
</script>

<svelte:window onhashchange={go} onwheel={leave} onpointerdown={leave} onkeydown={(event) => { finding.shortcut(event); if (event.key === 'Escape' && !event.defaultPrevented && reference.open) reference.out(); }} />

{#snippet canvas()}<Canvas {reference} />{/snippet}
{#snippet shelf(_: boolean, { id }: SidePage)}<Shelf {reference} folder={id} />{/snippet}

{#snippet content()}
  <Swap id={reference.at?.id ?? 'all'} what={reference.at ?? 'all'}>{#snippet children(at)}
    {#if at === 'all'}
      {#snippet hero()}<Hero titles={[{ id: 'coastal', name: 'Coastal', art: sun.wide, story: about }]} covered={finding.open}>{#snippet actions()}<Button material="clear" icon="search" label="Find a piece" onclick={finding.show} /><Button material="none" icon="layers" label="Browse" onclick={() => { reference.panel = undefined; reference.open = true; }} />{/snippet}</Hero>{/snippet}
      <Page {hero} aside={reference.open}>
        <Lazy bind:this={all} label="Everything in the kit" gap="section" items={shown} key={({ id }) => id} kind={({ folder }) => folder} onlaid={laid}>{#snippet children(entry)}
          <Section title={entry.name} href="#{entry.id}" list="whole">{#if entry.values}<Values values={entry.values} />{:else}<One {entry} />{/if}</Section>
        {/snippet}</Lazy>
      </Page>
    {:else}<Piece {reference} entry={at} {small} />{/if}
  {/snippet}</Swap>
{/snippet}
{#snippet bar()}
  <Dock at="top" whole={alone} leave={room} shown={!(small && reference.open)}>{#snippet start()}<Swap fit id={reference.at && 'back'} what={reference.at}>{#snippet children()}<Button bare icon="left" label="Back to everything" onclick={() => { location.hash = 'all'; }} />{/snippet}</Swap>{/snippet}{#snippet beside(room)}
    <Search open={finding.open} label="Find a piece" about="Pages of the reference" {room} query={finding.query} hint="Search" path={finding.folder ? [{ id: finding.folder, name: finding.folder }] : []}
      list={finding.list} view={`${finding.query ? 'found' : 'open'} ${finding.folder ?? ''}`} active={finding.current?.id} bind:input={finding.input} bind:element={finding.element}
      onopen={finding.show} onclose={finding.hide} ontype={finding.type} onback={finding.back} onkeydown={finding.keydown}>
      {#snippet children(list, now)}<Tiles tiles={list} {now} lit={finding.cursor} empty="Nothing called that" onpick={finding.pick} onpoint={(at) => (finding.cursor = at)} />{/snippet}
    </Search>
  {/snippet}</Dock>
{/snippet}
{#snippet blur()}<!-- Dots go on under the side, as on any canvas. --><Edge at="right" shade shown={reference.open && !(reference.at?.knobs && !reference.reading && reference.ground.on === 'dots')} />{/snippet}
{#snippet hub()}
  <Side label="Reference" open={reference.open} onclose={small ? () => (reference.open = false) : undefined} {page} {deeper} back={reference.folder || reference.panel === 'options' ? reference.out : undefined} preview={reference.panel === 'options' && !reference.folder ? reference.beside?.preview : undefined}>
    <Folders {reference} />
  </Side>
{/snippet}
{#snippet beside(connected: boolean | number)}<Button bare icon="image" label="Canvas" {connected} pressed={reference.panel === 'canvas'} onclick={reference.canvas} />{/snippet}
{#snippet pill()}
  <Pill label={reference.open ? 'Close' : reference.beside ? 'Options' : 'Browse'} shown={!alone} upright={reference.open} pressed={reference.open} onclick={reference.flip} bind:width={room} {beside}>
    <Swap fit id={String(reference.open)} what={{ open: reference.open, options: !!reference.beside }}>{#snippet children({ open, options })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name={options ? 'sliders' : 'layers'} /><Text>{options ? 'Options' : 'Browse'}</Text></Stack>{/if}{/snippet}</Swap>
  </Pill>
{/snippet}

<Frame highlight={reference.highlight || undefined} {content} {bar} {blur} {hub} {pill} />
{#if reference.spaces}<Spaces />{/if}
{#if reference.rate}<FrameRate />{/if}
