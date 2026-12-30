<!-- Ten ideas by number: 1 to 5 are a stats page, 6 to 9 the calendar, 10 is what an admin sees. The number is top left, the theme top right, and what a page can be set to stands at its foot. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Dock, Frame, Segmented, Stack, Swap, blurs, scheme, screen, theme } from '../../coastal';
  import { presets } from '../../src/next/settings/themes';
  import { provideFoot } from './foot';
  import Covers from './new/Covers.svelte';
  import Tide from './new/Tide.svelte';
  import Hours from './new/Hours.svelte';
  import Orbit from './new/Orbit.svelte';
  import Credits from './new/Credits.svelte';
  import Runs from './new/Runs.svelte';
  import Days from './new/Days.svelte';
  import Zoom from './new/Zoom.svelte';
  import Evenings from './new/Evenings.svelte';
  import House from './new/House.svelte';

  const takes = [Covers, Tide, Hours, Orbit, Credits, Runs, Days, Zoom, Evenings, House];
  const words = () => location.hash.slice(1).split('-');
  const read = () => { const at = Number(words()[0]); return at >= 1 && at <= takes.length ? String(at) : '1'; };
  let at = $state(read()), glass = $state(words().includes('glass')), light = $state(words().includes('light')), stands = $state.raw<{ foot?: Snippet; hub?: Snippet; blur?: Snippet }>({}), room = $state(0);
  const Take = $derived(takes[Number(at) - 1]!);
  provideFoot({ set: (draws) => { stands = draws; } });
  $effect.pre(() => { const { dark, light: day } = presets[glass ? 1 : 0], now = light ? day : dark; scheme.now = light ? 'light' : 'dark'; Object.assign(theme, { primary: now.primary, secondary: now.secondary, controls: now.controls }); });
  blurs.none = true;
  const go = (to: string) => { at = to; scrollTo(0, 0); };
  $effect(() => { history.replaceState(null, '', `#${[at, glass && 'glass', light && 'light'].filter(Boolean).join('-')}`); });
</script>

<svelte:window onhashchange={() => { at = read(); }} />
{#snippet content()}{#key at}<Take />{/key}{/snippet}
{#snippet start()}<Segmented label="Which idea" options={takes.map((_, i) => ({ value: String(i + 1), label: String(i + 1) }))} value={at} onchange={go} />{/snippet}
{#snippet end()}<Stack across gap="nest"><Button bare={screen.phone} icon="layers" label={glass ? 'Glass' : 'Plain'} onclick={() => { glass = !glass; }} /><Button bare icon={light ? 'smile' : 'moon'} label={light ? 'Light' : 'Dark'} onclick={() => { light = !light; }} /></Stack>{/snippet}
{#snippet bar()}<Dock at="top" {start} leave={room} />{#if stands.foot}<Dock at="bottom" wide><div class="foot"><Stack across gap="nest" center>{@render stands.foot()}</Stack></div></Dock>{/if}{/snippet}
{#snippet pill()}<Dock at="top" {end} bind:width={room} />{/snippet}
<Frame {content} {bar} {pill} blur={stands.blur} hub={stands.hub} />

<style>
  /* No wider than the page, so a long choice scrolls in itself. */
  .foot { width: var(--width-page); }
</style>
