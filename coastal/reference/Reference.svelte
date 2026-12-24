<!-- Every piece of the kit in every size and state, side by side, and its docs. It is made of the kit and reads itself from it, see read.ts. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Bar, Button, Edge, Frame, Icon, Lazy, Page, Pictures, Pill, Section, Segmented, Shade, Side, Stack, Swap, Text, type SidePage } from '../index';
  import FrameRate from '../tools/FrameRate.svelte';
  import Spaces from '../tools/Spaces.svelte';
  import { titles } from './made-up';
  import Browse from './parts/Browse.svelte';
  import Canvas from './parts/Canvas.svelte';
  import Knobs from './parts/Knobs.svelte';
  import Looks from './parts/Looks.svelte';
  import Piece from './parts/Piece.svelte';
  import Values from './parts/Values.svelte';
  import { Reference, settable, shown, type Panel } from './state.svelte';

  const reference = new Reference();
  let screen = $state(innerWidth), room = $state(0), all = $state<Lazy<(typeof shown)[number]>>();
  /** Where the kit's `Page aside` stops leaving room. Too small for the page and the side next to each other. Then the side goes over the page, and makes way once something is picked. */
  const small = $derived(screen <= 2 * 408);
  untrack(() => { reference.open = !small; });
  const pages: Partial<Record<Panel, SidePage>> = { options: { id: 'options', title: 'Options', content: options }, canvas: { id: 'canvas', title: 'Canvas', content: canvas } };

  const go = async () => {
    const back = reference.at?.id;
    reference.read();
    if (reference.at?.id === back) return;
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

<svelte:window bind:innerWidth={screen} onhashchange={go} onwheel={leave} onpointerdown={leave} onkeydown={(event) => { if (event.key === 'Escape' && small) reference.open = false; }} />

{#snippet options()}{#if reference.at?.knobs}<Knobs {reference} entry={reference.at} />{/if}{/snippet}
{#snippet canvas()}<Canvas {reference} />{/snippet}

{#snippet backdrop()}{#if reference.background}<Pictures all={titles.map(({ id, wide }) => ({ id, art: wide }))} shown={reference.background} /><Shade />{/if}{/snippet}
{#snippet content()}
  <Swap id={reference.at?.id ?? 'all'} what={reference.at ?? 'all'}>{#snippet children(at)}
    <Page aside={reference.open}>
      {#if at === 'all'}
        <Lazy bind:this={all} label="Everything in the kit" gap="section" items={shown} key={({ id }) => id} kind={({ folder }) => folder} onlaid={laid}>{#snippet children(entry)}
          <Section title={entry.name} href="#{entry.id}" list="whole">{#if entry.values}<Values values={entry.values} />{:else}<Stack gap="section"><Looks {entry} /></Stack>{/if}</Section>
        {/snippet}</Lazy>
      {:else}<Piece {reference} entry={at} />{/if}
    </Page>
  {/snippet}</Swap>
{/snippet}
{#snippet bar()}<Bar leave={room} shown={!!reference.at && !(small && reference.open)}>{#snippet start()}<Button icon="left" label="Everything" href="#all" />{/snippet}</Bar>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={reference.open && small} />{/snippet}
{#snippet hub()}
  <Side label="Reference" open={reference.open} page={pages[reference.panel]}>
    {#snippet foot()}<Segmented label="Panel" bind:value={() => reference.panel, (panel) => (reference.panel = panel as Panel)} options={[{ value: 'browse', label: 'Browse' }, { value: 'options', label: 'Options', disabled: !reference.at || !settable(reference.at) }, { value: 'canvas', label: 'Canvas' }]} />{/snippet}
    <Browse {reference} onpick={() => { if (small) reference.open = false; }} />
  </Side>
{/snippet}
{#snippet pill()}
  <Pill label="Reference" pressed={reference.open} onclick={() => (reference.open = !reference.open)} bind:width={room}>
    <Stack across gap="nest"><Text>{reference.at?.name ?? 'Everything'}</Text><Swap fit what={reference.open ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap></Stack>
  </Pill>
{/snippet}

<Frame highlight={reference.highlight || undefined} {backdrop} {content} {bar} {blur} {hub} {pill} />
{#if reference.spaces}<Spaces />{/if}
{#if reference.rate}<FrameRate />{/if}
