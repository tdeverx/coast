<!-- The bar on a page, to try it. This file only says what goes in which layer. -->
<script lang="ts">
  import { Bar as Strip, Dock, Edge, Frame, Icon, Side, Stack, Surface, Text } from '../../coastal';
  import { Bar, provideBar } from './brain/bar.svelte';
  import { iconOf } from './brain/library';
  import Pill from './pieces/Pill.svelte';
  import Veil from './pieces/Veil.svelte';
  import Place from './Place.svelte';

  const bar = new Bar();
  provideBar(bar);
  let hub = $state(false), room = $state(innerWidth);
  // The same width at which the tokens change.
  const phone = $derived(room <= 640);
  function outside(event: PointerEvent) { if (bar.open && event.target instanceof Element && !event.target.closest('[data-bar]')) bar.hide(); }
  // A press inside the bar leaves the caret in the field, so you can go on typing.
  function steady(event: MouseEvent) { if (bar.open && document.activeElement === bar.input && event.target instanceof Element && event.target.closest('[data-bar]') && !event.target.closest('input')) event.preventDefault(); }
  $effect(() => { if (bar.open) hub = false; });
</script>

<svelte:window bind:innerWidth={room} onkeydown={(event) => { bar.shortcut(event); if (event.key === 'Escape') hub = false; }} onpointerdown={outside} onmousedown={steady} />

{#snippet content()}<Place at={bar.at} later={bar.later} />{/snippet}
{#snippet nothing()}{/snippet}
{#snippet corner()}<Surface material="glass" shape="round" nest label="Your hub" pressed={hub} onclick={() => (hub = !hub)}><Surface shape="circle" /><Icon name={hub ? 'close' : 'left'} /></Surface>{/snippet}
{#snippet pill()}<Strip start={nothing} end={corner} shown={!(phone && bar.open)} />{/snippet}
{#snippet search()}<Veil shown={bar.open} /><Dock at="top" wide><Pill /></Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}
{#snippet side()}<Side label="Your hub" open={hub}><Stack gap="nest">{#each { length: 14 }, row (row)}<Surface size="row" />{/each}</Stack></Side>{/snippet}
{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Icon name={iconOf[bar.playing!.medium]} /><Text>{bar.playing!.name}</Text></Surface></Dock>{/snippet}

<Frame {content} bar={search} {blur} hub={side} {pill} player={bar.playing ? player : undefined} />
