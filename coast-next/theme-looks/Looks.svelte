<!-- Five looks for the theme picker. The names on top switch between them, and what can be done is the same in each. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Segmented, Shade, Swap, screen } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import { shared, wideOf } from './arts';
  import Beads from './Beads.svelte';
  import Posters from './Posters.svelte';
  import Strips from './Strips.svelte';
  import Slabs from './Slabs.svelte';
  import Views from './Views.svelte';
  let { themes, aside = false, onwords, onclose }: { themes: Themes; /** The side is open beside it. */ aside?: boolean; onwords: () => void; onclose?: () => void } = $props();
  const looks = { slabs: Slabs, posters: Posters, views: Views, strips: Strips, beads: Beads };
  let look = $state<keyof typeof looks>('slabs'), tunes = $state(false), pastes = $state(false), words = $state(''), copied: string | undefined = $state();
  const Now = $derived(looks[look]), art = $derived(look === 'slabs' ? shared : look === 'posters' || look === 'beads' ? wideOf(themes.now?.id ?? 'own') : undefined);
  const wrong = $derived(!!words.trim()), did = $derived(!!themes.now && copied === themes.now.id);
  const put = (next: string) => { words = next; if (themes.paste(next)) { words = ''; pastes = false; } };
  const add = () => { themes.add(); tunes = true; };
</script>

<div class="page" class:aside={aside && !screen.narrow} class:railed={!screen.phone}>
  <div class="behind" class:soft={look === 'posters'}><Swap id={art} what={art} by="fade">{#snippet children(art)}<img src={art} alt="" draggable="false" />{/snippet}</Swap>{#if look === 'beads' && tunes}<Shade />{/if}</div>
  <div class="head">
    <Segmented label="Look" options={Object.keys(looks).map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))} bind:value={() => look as string, (to) => { look = to as typeof look; }} />
    <div class="does">
      <Button icon="sliders" label="Adjust" pressed={tunes} onclick={() => (tunes = !tunes)} />
      <Button bare icon={did ? 'check' : 'copy'} label={did ? 'Copied' : 'Copy this theme'} onclick={async () => { const { now } = themes; if (now && await themes.copy(now)) copied = now.id; }} />
      <Button bare icon="link" label="Paste a theme" pressed={pastes} onclick={() => (pastes = !pastes)} />
      <Button bare icon="subtitles" label="Subtitles" onclick={onwords} />
      {#if onclose}<Button bare icon="close" label="Back to the page" onclick={onclose} />{/if}
    </div>
  </div>
  {#if pastes}<div class="paste"><Cells label="Paste a theme" state={wrong ? 'wrong' : undefined} message={wrong ? 'That isn’t a theme from Coast.' : undefined}><Cell icon="link" label="Paste one"><Field placeholder="coast-theme" bind:value={() => words, put} /></Cell></Cells></div>{/if}
  {#key look}<Now {themes} {tunes} onadd={add} />{/key}
</div>

<style>
  .page { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--space-edge); min-height: 100svh; box-sizing: border-box; padding: var(--reach-blur) var(--space-edge); pointer-events: auto; }
  .railed { padding-inline-end: calc(2 * var(--space-edge) + var(--size-control)); }
  .aside { padding-inline-end: calc(var(--width-side) + var(--space-edge)); }
  .behind { position: absolute; inset: 0; overflow: clip; }
  .behind img { position: sticky; top: 0; display: block; width: 100%; height: 100svh; object-fit: cover; }
  .soft img { filter: blur(48px); opacity: var(--opacity-shade); scale: 1.1; }
  .head, .does { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-gap); }
  .head, .paste, .page > :global(:not(.behind)) { position: relative; }
  .paste { width: min(100%, var(--size-panel)); }
</style>
