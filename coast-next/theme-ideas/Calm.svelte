<!-- The theme picker, calm: first only the ready themes, each a small look at itself with its name, and one press takes it. Everything else is a step further in, in the kit's own lines. -->
<script lang="ts">
  import { Cell, Cells, Field, Icon, Picker, Slider, Stack, swatchOf, Text, type Slot } from '../../coastal';
  import { longest } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import { extras, lights, muchOf, pictureFor, plain, said, slots, tintNames, withMuch } from './shared';
  import Tiny from './Tiny.svelte';
  let { themes, path, onopen }: {
    themes: Themes;
    /** Where in it you are: nothing, `adjust`, or `adjust` and one of the materials. */
    path: string[]; onopen: (id: string) => void;
  } = $props();
  const slot = $derived(slots.find(({ id }) => id === path[1])), now = $derived(slot && themes.theme[slot.id]);
  const colours = tintNames.map((value) => ({ value, label: said(value), art: swatchOf(value) }));
  const kinds = $derived(slot ? [{ value: 'glass', label: `${slot.glass} glass` }, { value: 'plain', label: 'Plain' }] : []);
  const tells = (id: Slot) => { const finish = themes.theme[id]; return `${finish.kind === 'glass' ? 'Glass' : 'Plain'}${muchOf(finish) ? `, ${finish.tint}` : ''}`; };
  let copied = $state(false), asks = $state(false), wrong = $state(false), line = $state('');
  const copy = async () => { if (themes.now && await themes.copy(themes.now)) { copied = true; setTimeout(() => (copied = false), 1600); } };
  const take = (words: string) => { wrong = !themes.paste(words); if (!wrong) { asks = false; line = ''; } };
  const paste = async () => { try { if (themes.paste(await navigator.clipboard.readText())) return; } catch { /* asked for by hand below */ } asks = !asks; wrong = false; };
</script>

{#if slot && now}
  <Cells message={slot.line}>
    <Picker label="Material" options={kinds} bind:value={() => now.kind as string, (to) => themes.set(slot.id, { kind: to as typeof now.kind })} />
    <Picker label="Colour" options={colours} bind:value={() => now.tint as string, (to) => themes.set(slot.id, { tint: to as typeof now.tint })} />
    <Cell label="Tint" value={`${muchOf(now)}%`}><Slider value={muchOf(now)} onchange={(to) => themes.set(slot.id, withMuch(now, to))} /></Cell>
    {#if now.kind === 'plain'}<Cell label="Blur" value={`${now.blur}`}><Slider max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot.id, { blur })} /></Cell>{/if}
    {#each lights as part (part)}<Cell label={said(part)} value={`${now[part]}%`}><Slider max={extras.most} value={now[part]} onchange={(to) => themes.set(slot.id, { [part]: to })} /></Cell>{/each}
  </Cells>
{:else if path[0] === 'adjust'}
  <Stack>
    {#if themes.mine && themes.now}{#key themes.now.id}<Cells><Cell label="Name"><Field value={themes.now.name} length={longest} ondone={themes.rename} /></Cell></Cells>{/key}{/if}
    <Cells>{#each slots as { id, label } (id)}<Cell {label} value={tells(id)} opens onclick={() => onopen(id)} />{/each}</Cells>
    <Cells state={wrong ? 'wrong' : undefined} message={wrong ? 'That is not a theme.' : undefined}>
      <Cell icon="plus" label="New theme" onclick={themes.add} />
      <Cell icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy'} disabled={!themes.now} onclick={copy} />
      <Cell icon="download" label="Paste" onclick={paste} />
      {#if asks}<Cell label="Theme"><Field bind:value={line} placeholder="coast-theme:…" onchange={(words) => { if (words.startsWith('coast-theme:') && words.split(':').length >= 5) take(words); }} ondone={take} /></Cell>{/if}
      {#if themes.mine && themes.now}<Cell icon="trash" label="Remove" danger onclick={() => themes.remove(themes.now!)} />{/if}
    </Cells>
  </Stack>
{:else}
  <Stack>
    <div class="themes" role="radiogroup" aria-label="Theme">
      {#each themes.all as one (one.id)}
        {@const on = themes.now?.id === one.id}
        <button type="button" role="radio" aria-checked={on} onclick={() => themes.pick(one)}>
          <span class="look"><Tiny theme={one.theme} art={pictureFor(0).wide} /></span>
          <span class="name"><Text lines={1} quiet={!on}>{one.name}</Text>{#if on}<Icon name="check" size="small" />{/if}</span>
        </button>
      {/each}
    </div>
    <Cells><Cell icon="sliders" label="Customise" opens onclick={() => onopen('adjust')} /></Cells>
  </Stack>
{/if}

<style>
  .themes { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-edge) var(--space-gap); }
  button { display: grid; gap: var(--space-nest); padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; min-width: 0; -webkit-user-select: none; user-select: none; }
  .look { display: block; border-radius: var(--radius); outline: var(--size-line) solid transparent; outline-offset: var(--space-tight); pointer-events: none; }
  [aria-checked='true'] .look { outline-color: var(--ink); }
  button:focus-visible .look { outline-color: var(--accent); }
  .name { display: flex; align-items: center; gap: var(--space-tight); min-width: 0; }
</style>
