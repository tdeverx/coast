<!-- 8. Sentence. The theme is written out, and each part stands on the material it speaks of. Every bright word can be changed: press a word for another, pull a number sideways. -->
<script lang="ts">
  import { Stack, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Dots from '../Dots.svelte';
  import Made from '../Made.svelte';
  import Scrub from '../Scrub.svelte';
  import { extras, muchOf, pictureFor, plain, slots, withMuch } from '../shared';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let colours = $state<Slot>(), names = $state(false);
  const at = $derived(Math.max(0, themes.all.findIndex(({ id }) => id === themes.now?.id)));
  const what: Record<Slot, string> = { primary: 'Badges and buttons on pictures', secondary: 'The sidebar, menus and the player', controls: 'What comes up under your finger' };
  const verb: Record<Slot, string> = { primary: 'are', secondary: 'are', controls: 'is' };
</script>

<Stack>
  <div class="page" data-corner>
    <img src={pictureFor(at).tall} alt="" draggable="false" />
    <p class="lead">This is <button type="button" class="word" aria-expanded={names} onclick={() => (names = !names)}>{themes.now?.name ?? 'your own'}</button>.</p>
    {#if names}<p class="names">{#each themes.all as one (one.id)}<button type="button" class="word" class:quiet={one.id !== themes.now?.id} onclick={() => { themes.pick(one); names = false; }}>{one.name}</button> {/each}</p>{/if}
    {#each slots as { id } (id)}
      {@const now = themes.theme[id]}
      <Made theme={themes.theme} part={id} shape="corner" size="panel" fit={false}>
        <div class="says">
          <p>{what[id]} {verb[id]} <button type="button" class="word" onclick={() => themes.set(id, { kind: now.kind === 'glass' ? 'plain' : 'glass' })}>{now.kind}</button> in <button type="button" class="word" aria-expanded={colours === id} onclick={() => (colours = colours === id ? undefined : id)}>{now.tint}</button>, <Scrub label="Tint" value={muchOf(now)} onchange={(to) => themes.set(id, withMuch(now, to))} /> strong{#if now.kind === 'plain'}, blurred by <Scrub label="Blur" max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(id, { blur })} />{/if}.</p>
          {#if colours === id}<Dots lay="row" size="small" value={now.tint} onpick={(tint) => themes.set(id, { tint })} />{/if}
          <p class="less">Border <Scrub label="Border" max={extras.most} value={now.border} onchange={(border) => themes.set(id, { border })} />, gradient <Scrub label="Gradient" max={extras.most} value={now.gradient} onchange={(gradient) => themes.set(id, { gradient })} />, shadow <Scrub label="Shadow" max={extras.most} value={now.shadow} onchange={(shadow) => themes.set(id, { shadow })} />.</p>
        </div>
      </Made>
    {/each}
  </div>
  <Tools {themes} />
</Stack>

<style>
  .page { position: relative; display: grid; gap: var(--space-nest); padding: var(--space-gap) var(--space-nest) var(--space-nest); --corner: var(--radius); --side: var(--size-panel); overflow: hidden; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  p { position: relative; margin: 0; font: var(--text-title); letter-spacing: var(--tracking-tight); }
  .lead { font: var(--text-hero-long); padding-inline: var(--space-nest); }
  .names { padding-inline: var(--space-nest); padding-block-end: var(--space-nest); }
  .says { display: grid; gap: var(--space-nest); padding: var(--space-gap); width: 100%; box-sizing: border-box; }
  .less { font: var(--text-body); letter-spacing: 0; }
  .word { display: inline; padding: 0; border: 0; background: none; color: inherit; font: inherit; letter-spacing: inherit; cursor: pointer; pointer-events: auto; border-block-end: var(--size-line) dotted currentColor; }
  .word.quiet { border-block-end-color: transparent; }
  .word:focus-visible { outline: var(--size-line) solid var(--accent); outline-offset: var(--size-line); }
</style>
