<!-- A card of every kind to set up, one at a time, in the same layout as the docs of the kit. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Edge, Frame, Icon, Pill, Side, Stack, Swap, Text, screen } from '../../coastal';
  import type { Beside } from '../../coastal/studio';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import type { Kind } from './badges';
  import Making from './Making.svelte';
  import Where from './Where.svelte';
  const small = $derived(screen.narrow), rate = new URLSearchParams(location.search).has('fps');
  let kind = $state<Kind>('film'), open = $state(untrack(() => !small)), beside = $state.raw<Beside>();
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) open = false; }} />

{#snippet content()}<Making bind:kind {open} onbeside={(to) => (beside = to)} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}<Side label="Cards" {open} onclose={small ? () => (open = false) : undefined} page={beside} preview={beside?.preview}><Where {kind} /></Side>{/snippet}
{#snippet pill()}<Pill label={open ? 'Close' : 'Options'} upright={open} pressed={open} onclick={() => (open = !open)}><Swap fit id={String(open)} what={{ open }}>{#snippet children({ open })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name="sliders" /><Text>Options</Text></Stack>{/if}{/snippet}</Swap></Pill>{/snippet}

<Frame {content} {blur} {hub} {pill} />
{#if rate}<FrameRate />{/if}
