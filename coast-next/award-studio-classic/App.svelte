<!-- The award studio of Backstage with made-up titles and no server: the real pieces out of `src/next/awards`, in a frame of their own. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Cell, Cells, Edge, Frame, Icon, Pill, Side, Stack, Swap, Text, screen } from 'coastal';
  import type { Beside } from 'coastal/studio';
  import Award from '../../src/next/awards/Award.svelte';
  import { awards, Lab, type Form } from '../../src/next/awards/lab.svelte';
  import { MadeUp } from './made-up.svelte';

  const lab = new Lab(new MadeUp()), small = $derived(screen.narrow);
  let set = $state(untrack(() => !screen.narrow)), flat = $state(false), beside = $state.raw<Beside>(), whole = $state.raw<Snippet>();
  const read = () => { const at = location.hash.slice(1); if (awards.some(({ id }) => id === at)) lab.form = at as Form; };
  read();
  $effect(() => { history.replaceState(null, '', `#${lab.form}`); });
</script>

<svelte:window onhashchange={read} onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented && !whole) set = false; }} />

{#snippet content()}<Award {lab} {set} open={set} onset={(to) => (set = to)} onbeside={(to) => (beside = to)} onclose={() => (set = false)} onwhole={(to) => (whole = to)} onflat={(to) => (flat = to)} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={set && (small || !flat)} />{/snippet}
{#snippet hub()}
  <Side label="Award studio" open={set} onclose={small ? () => (set = false) : undefined} page={beside} preview={small ? beside?.preview : undefined}>
    <Cells label="Awards"><Cell icon="trophy" label="Award studio" /></Cells>
  </Side>
{/snippet}
{#snippet pill()}
  <Pill shown={!whole} label={set ? 'Close' : 'Options'} upright={set} pressed={set} onclick={() => (set = !set)}>
    <Swap fit id={String(set)} what={{ set }}>{#snippet children({ set })}{#if set}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name="sliders" /><Text>Options</Text></Stack>{/if}{/snippet}</Swap>
  </Pill>
{/snippet}
<Frame {content} {blur} {hub} {pill} stage={whole} />
