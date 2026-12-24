<!-- Four takes on the bar, one page to try them on. This file only says what goes in which layer. -->
<script lang="ts">
  import { Bar as Strip, Dock, Edge, Frame, Icon, Side, Stack, Surface, Text } from '../../coastal';
  import { Bar, provideBar } from './brain/bar.svelte';
  import Pill from './pieces/Pill.svelte';
  import Switch from './pieces/Switch.svelte';
  import Place from './Place.svelte';
  import Chain from './takes/Chain.svelte';
  import Doors from './takes/Doors.svelte';
  import Line from './takes/Line.svelte';
  import Marquee from './takes/Marquee.svelte';

  const bar = new Bar();
  provideBar(bar);
  const names = ['Doors', 'Line', 'Marquee', 'Chain'];
  const asked = names.find((name) => name.toLowerCase() === location.hash.slice(1));
  let take = $state(asked ?? 'Doors'), hub = $state(false), room = $state(innerWidth);
  // The same width at which the tokens change.
  const phone = $derived(room <= 640);
  function choose(name: string) { bar.hide(); bar.steer = undefined; bar.resting = () => []; take = name; history.replaceState(null, '', `#${name.toLowerCase()}`); }
  function outside(event: PointerEvent) { if (bar.open && event.target instanceof Element && !event.target.closest('[data-bar]')) bar.hide(); }
  // A press inside the bar leaves the caret in the field, so you can go on typing.
  function steady(event: MouseEvent) { if (bar.open && document.activeElement === bar.input && event.target instanceof Element && event.target.closest('[data-bar]') && !event.target.closest('input')) event.preventDefault(); }
  $effect(() => { if (bar.open) hub = false; });
</script>

<svelte:window bind:innerWidth={room} onkeydown={(event) => { bar.shortcut(event); if (event.key === 'Escape') hub = false; }} onpointerdown={outside} onmousedown={steady} />

{#snippet content()}<Place at={bar.at} later={bar.later} />{/snippet}
{#snippet stage()}<Marquee />{/snippet}
{#snippet nothing()}{/snippet}
{#snippet corner()}<Surface material="glass" shape="round" nest label="Your hub" pressed={hub} onclick={() => (hub = !hub)}><Surface shape="circle" /><Icon name={hub ? 'close' : 'left'} /></Surface>{/snippet}
{#snippet pill()}<Strip start={nothing} end={corner} shown={!(phone && bar.open)} />{/snippet}
{#snippet strip()}
  {#if take === 'Doors'}<Doors />{:else if take === 'Line'}<Line />{:else if take === 'Chain'}<Chain />{:else}<Dock at="top"><Pill /></Dock>{/if}
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}
{#snippet side()}<Side label="Your hub" open={hub}><Stack gap="nest">{#each { length: 14 }, row (row)}<Surface size="row" />{/each}</Stack></Side>{/snippet}
{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Icon name={bar.playing!.medium} /><Text>{bar.playing!.name}</Text></Surface></Dock>{/snippet}
{#snippet toast()}<Dock at="bottom" above={!!bar.playing}><Switch label="Which take" wide value={take} options={names.map((name) => ({ value: name, label: name }))} onpick={choose} /></Dock>{/snippet}

<Frame {content} stage={take === 'Marquee' && bar.open ? stage : undefined} bar={strip} {blur} hub={side} {pill} player={bar.playing ? player : undefined} {toast} />
