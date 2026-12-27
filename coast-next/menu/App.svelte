<!-- The library by type, with the menu that says where you are. The sidebar says what is good and bad about it, and has the menus and splits that were not picked. This file only says what goes in which layer. -->
<script lang="ts">
  import { Dock, Edge, Frame, Icon, Pill, Segmented, Side, Stack, Swap, Text, screen } from '../../coastal';
  import Bar from './Bar.svelte';
  import Beside from './Beside.svelte';
  import Library from './Library.svelte';
  import { arts, lays, Menus } from './state.svelte';

  const menus = new Menus();
  let wide = $state(0);
  const alone = $derived(screen.phone && menus.search);
  const flip = () => { menus.options = !menus.options; if (menus.options) menus.hide(); };
  const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') menus.options = false; };
</script>

<!-- The letters and numbers at the foot change what is in the menu, so it stays open for them. -->
<svelte:window onkeydown={keys} onpointerdowncapture={(event) => { menus.held = !!(event.target as Element).closest?.('[aria-label="Artwork"], [aria-label="Layout"]'); }} onclick={() => { menus.held = false; }} />

{#snippet content()}<Swap id={JSON.stringify([menus.id, menus.at.place, menus.at.title, menus.at.find])} what={menus.at}>{#snippet children(at, here)}<Library {menus} at={here ? menus.at : at} {here} />{/snippet}</Swap>{/snippet}
{#snippet bar()}<Dock at="top" whole={alone} leave={wide}>{#snippet beside(room)}<Bar {menus} {room} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={menus.options} />{/snippet}
{#snippet side()}<Side label="About this menu" open={menus.options} onclose={() => (menus.options = false)}><Beside {menus} /></Side>{/snippet}
{#snippet pill()}<Pill label="About this menu" pressed={menus.options} onclick={flip} shown={!alone && !(screen.phone && menus.open)} bind:width={wide}><Icon name={menus.options ? 'close' : 'info'} />{#if !screen.phone}<Text>{menus.options ? 'Close' : 'About'}</Text>{/if}</Pill>{/snippet}
{#snippet toast()}<Dock at="bottom" shown={menus.form === 'mixed' && !menus.options && !alone}><Stack across><Segmented label="Artwork" options={arts.map(({ id }, i) => ({ value: id, label: 'ABC'[i]! }))} bind:value={() => menus.art, (art) => menus.draw({ art })} /><Segmented label="Layout" options={lays.map(({ id }, i) => ({ value: id, label: String(i + 1) }))} bind:value={() => menus.lay, (lay) => menus.draw({ lay })} /></Stack></Dock>{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} {toast} />
