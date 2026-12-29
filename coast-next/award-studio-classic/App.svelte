<!-- The awards Coast has today, each in the middle with its options beside it. The awards and what they do are the lab's own, everything round them is the kit. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dock, Edge, Frame, Icon, Pill, Side, Stack, Stage, Swap, Text, screen, type SidePage } from '../../coastal';
  import { Studio, type Beside } from '../../coastal/studio';
  import { FrameRate } from '../../coastal/tools';
  import Canvas from './Canvas.svelte';
  import { awards, Lab, type Form } from './lab.svelte';
  import Stand from './new/Stand.svelte';
  import { cropped } from './pictures';
  import Settings from './Settings.svelte';

  const lab = new Lab(), small = $derived(screen.narrow);
  let open = $state(untrack(() => !small)), panel = $state<'options' | 'canvas' | undefined>('options'), beside = $state.raw<Beside>(), stand = $state<ReturnType<typeof Stand>>();
  const read = () => { const at = location.hash.slice(1); if (awards.some(({ id }) => id === at)) lab.form = at as Form; };
  read();
  const show = (id: string) => { lab.form = id as Form; history.replaceState(null, '', `#${id}`); };
  const page = $derived.by((): SidePage | undefined => (panel === 'canvas' ? { id: 'canvas', title: 'Canvas', content: canvas } : panel === 'options' && beside ? beside : undefined));
  /** Being given an award: it has the whole screen, and then flies to where it stands. */
  let given = $state<'coming' | 'held' | 'leaving'>(), ready = $state(false), again = false;
  function reveal() {
    if (given || !lab.design) return;
    again = open && !small;
    // On a phone it stands in the side, so it has to be on the page first.
    if (open && small) ready = false;
    open = false;
    given = 'coming';
  }
  const stage = (node: HTMLElement) => untrack(() => { if (!stand?.lend(node, cropped(lab.design!.scene), () => (given = 'held'))) given = undefined; return () => stand?.settle(); });
  function away() {
    if (given !== 'held' || !stand?.back(() => (given = undefined))) return;
    given = 'leaving';
    open = again;
  }
  const out = () => { if (panel === 'canvas') panel = 'options'; else if (panel) panel = undefined; else open = false; };
</script>

<svelte:window onhashchange={read} onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) { if (given) away(); else if (open) out(); } }} />

{#snippet options()}<Settings {lab} onreset={() => stand?.reset()} onflip={() => stand?.flip()} onreveal={reveal} onburst={() => stand?.burst()} />{/snippet}
{#snippet canvas()}<Canvas {lab} />{/snippet}
{#snippet content()}
  <Studio full fill id={lab.form} title={lab.award.name} pattern={lab.pattern} {open} onbeside={(next) => (beside = next)} {options}>
    {#snippet children(half)}<Stand bind:this={stand} small={half} open={open && !small} form={lab.form} design={lab.design} inscription={lab.inscription} moving={lab.moving} look={lab.look} onready={() => (ready = true)} onside={(side) => { if (lab.side) lab.sides[lab.form] = side; }} side={lab.side} retry={lab.retry} bind:maps={lab.maps} bind:processing={lab.processing} />{/snippet}
  </Studio>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}
  <Side label="Award studio" {open} onclose={small ? () => (open = false) : undefined} {page} back={panel ? out : undefined} preview={small && panel ? beside?.preview : undefined}>
    <Cells title="Awards">{#each awards as { id, name, icon } (id)}<Cell {icon} label={name} pressed={lab.form === id} onclick={() => { show(id); panel = 'options'; }} />{/each}</Cells>
  </Side>
{/snippet}
{#snippet near(connected: boolean | number)}<Button bare icon="image" label="Canvas" {connected} pressed={panel === 'canvas'} onclick={() => (panel = panel === 'canvas' ? 'options' : 'canvas')} />{/snippet}
{#snippet pill()}
  <Pill shown={!given} label={open ? 'Close' : 'Options'} upright={open} pressed={open} onclick={() => (open = !open)} beside={near}>
    <Swap fit id={String(open)} what={{ open }}>{#snippet children({ open })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name="sliders" /><Text>Options</Text></Stack>{/if}{/snippet}</Swap>
  </Pill>
{/snippet}

{#snippet whole()}
  <Stage open={given !== 'leaving'} label={`${lab.award.name}, drag to turn it`} draw={stage}>
    <Dock at="bottom" shown={given === 'held'}>
      <Stack>
        <Stack gap="tight" center><Text as="h1" role="title">{lab.form === 'coin' ? lab.inscription.achievement : lab.award.name}</Text><Text quiet>{lab.design?.title}</Text></Stack>
        <Button wide label="Put it away" onclick={away} />
      </Stack>
    </Dock>
  </Stage>
{/snippet}

<Frame {content} {blur} {hub} {pill} stage={given && ready ? whole : undefined} />
{#if lab.rate}<FrameRate />{/if}
