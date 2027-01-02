<!-- Five ideas by number. The number is top left, the theme top right, and what a page can be set to stands at its foot. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Dock, Frame, Segmented, Stack, blurs, scheme, screen, theme } from '../../coastal';
  import { presets } from '../../src/next/settings/themes';
  import { provideFoot } from './foot';
  import City from './ideas/City.svelte';
  import Islands from './ideas/Islands.svelte';
  import Portrait from './ideas/Portrait.svelte';
  import Rings from './ideas/Rings.svelte';
  import Sentence from './ideas/Sentence.svelte';

  const takes = [{ no: '11', name: 'In words', Take: Sentence }, { no: '12', name: 'Islands', Take: Islands }, { no: '13', name: 'Rings', Take: Rings }, { no: '14', name: 'City', Take: City }, { no: '15', name: 'Portrait', Take: Portrait }];
  const words = () => location.hash.slice(1).split('-');
  const read = () => takes.find(({ no }) => no === words()[0])?.no ?? '11';
  let at = $state(read()), glass = $state(words().includes('glass')), light = $state(words().includes('light')), stands = $state.raw<{ foot?: Snippet }>({}), room = $state(0);
  const { Take } = $derived(takes.find(({ no }) => no === at)!);
  provideFoot({ set: (draws) => { stands = draws; } });
  $effect.pre(() => { const { dark, light: day } = presets[glass ? 1 : 0], now = light ? day : dark; scheme.now = light ? 'light' : 'dark'; Object.assign(theme, { primary: now.primary, secondary: now.secondary, controls: now.controls, does: now.does }); });
  blurs.none = true;
  const go = (to: string) => { at = to; scrollTo(0, 0); };
  $effect(() => { history.replaceState(null, '', `#${[at, glass && 'glass', light && 'light'].filter(Boolean).join('-')}`); });
</script>

<svelte:window onhashchange={() => { at = read(); }} />
{#snippet content()}{#key at}<Take />{/key}{/snippet}
{#snippet start()}<Segmented label="Which idea" options={takes.map(({ no, name }) => ({ value: no, label: screen.phone ? no : `${no} ${name}` }))} value={at} onchange={go} />{/snippet}
{#snippet end()}<Stack across gap="nest">{#if !screen.phone}<Button icon="layers" label={glass ? 'Glass' : 'Plain'} onclick={() => { glass = !glass; }} />{/if}<Button bare icon={light ? 'smile' : 'moon'} label={light ? 'Light' : 'Dark'} onclick={() => { light = !light; }} /></Stack>{/snippet}
{#snippet bar()}<Dock at="top" {start} leave={room} />{#if stands.foot}<Dock at="bottom" wide><div class="foot"><Stack across gap="nest" center>{@render stands.foot()}</Stack></div></Dock>{/if}{/snippet}
{#snippet pill()}<Dock at="top" {end} bind:width={room} />{/snippet}
<Frame {content} {bar} {pill} />

<style>
  /* No wider than the page, so a long choice scrolls in itself. */
  .foot { width: var(--width-page); }
</style>
