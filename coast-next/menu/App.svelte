<!-- Nine ways to split the library and five kinds of menu, to try on one page. The foot picks the split, the sidebar says the rest. This file only says what goes in which layer. -->
<script lang="ts">
  import { Dock, Edge, Frame, Icon, Pill, Segmented, Side, Stack, Swap, Text, screen } from '../../coastal';
  import Bar from './Bar.svelte';
  import Beside from './Beside.svelte';
  import Library from './Library.svelte';
  import { splits } from './splits';
  import { Menus } from './state.svelte';

  const menus = new Menus();
  let wide = $state(0);
  const alone = $derived(screen.phone && menus.search);
  const flip = () => { menus.options = !menus.options; if (menus.options) menus.hide(); };
  const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') menus.options = false; };
</script>

<svelte:window onkeydown={keys} />

{#snippet content()}<Swap id={JSON.stringify([menus.id, menus.at.place, menus.at.title, menus.at.find])} what={menus.at}>{#snippet children(at, here)}<Library {menus} at={here ? menus.at : at} {here} />{/snippet}</Swap>{/snippet}
{#snippet bar()}<Dock at="top" whole={alone} leave={wide}>{#snippet beside(room)}<Bar {menus} {room} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={menus.options} />{/snippet}
{#snippet side()}<Side label="About this split" open={menus.options} onclose={() => (menus.options = false)}><Beside {menus} /></Side>{/snippet}
{#snippet pill()}<Pill label="About this split" pressed={menus.options} onclick={flip} shown={!alone} bind:width={wide}><Icon name={menus.options ? 'close' : 'info'} /><Text>{menus.options ? 'Close' : 'About'}</Text></Pill>{/snippet}
{#snippet toast()}<Dock at="bottom" wide={!screen.phone} shown={!menus.options && !alone}><Stack><Segmented label="How the library is split" options={splits.map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => menus.id, (id) => menus.take(id)} /></Stack></Dock>{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} {toast} />
