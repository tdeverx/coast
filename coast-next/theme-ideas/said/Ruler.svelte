<!-- 5. Ruler. The size is measured: a ruler slides under a needle, and the line on the picture grows and shrinks with it. The fonts are three large letters, the colours one ribbon, and what stands behind is shown as it is. -->
<script lang="ts">
  import { Stack, Text, Words } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import { behinds, fonts, lookOf, put, spoken, wording } from '../said';
  import { colourOf, pictures, said, tintNames } from '../shared';
  import Still from '../Still.svelte';
  import Tape from '../Tape.svelte';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
  // by hand: a mark for every five percent, twelve px apart.
  const by = 5, marks = (wording.most - wording.least) / by + 1;
</script>

<Stack>
  <Still {look} art={pictures[10]!.wide} words={spoken[0]!} />
  <div class="ruler">
    <span class="needle"></span>
    <Tape label="Size" many={marks} gap={12} value={Math.round((look.size - wording.least) / by)} says={(at) => `${wording.least + at * by}%`} onchange={(at) => put(settings, { size: wording.least + at * by })}>
      {#snippet item(at: number)}<span class="mark" class:long={(wording.least + at * by) % 25 === 0}>{#if (wording.least + at * by) % 25 === 0}<Text role="small" counts>{wording.least + at * by}</Text>{/if}</span>{/snippet}
    </Tape>
  </div>
  <div class="faces">
    {#each fonts as { value, label, proposed } (value)}<button type="button" aria-pressed={look.face === value} onclick={() => put(settings, { face: value })}><Words face={value} size={200}>Ag</Words><Text role="small" quiet={look.face !== value}>{label}</Text>{#if proposed}<Text role="small" quiet>Proposed</Text>{/if}</button>{/each}
  </div>
  <div class="ribbon" role="radiogroup" aria-label="Colour">{#each tintNames as tint (tint)}<button type="button" role="radio" aria-checked={look.tint === tint} aria-label={said(tint)} style:--colour={colourOf(tint)} onclick={() => put(settings, { tint })}></button>{/each}</div>
  <div class="behinds">
    {#each behinds as { value, label } (value)}<button type="button" aria-pressed={look.on === value} onclick={() => put(settings, { on: value })}><Still look={{ ...look, on: value, size: 100 }} art={pictures[10]!.wide} words="Aa" shape="square" at="middle" /><Text role="small" quiet={look.on !== value} lines={1}>{label.replace(' material', '')}</Text></button>{/each}
  </div>
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .ruler { position: relative; height: var(--height-row); background: var(--fill-quiet); border-radius: var(--space-nest); }
  .needle { position: absolute; z-index: 1; left: 50%; inset-block: 0; width: var(--size-line); margin-inline-start: calc(var(--size-line) / -2); background: var(--danger); pointer-events: none; }
  .mark { display: grid; justify-items: center; align-content: end; width: var(--size-line); height: var(--size-icon-small); background: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); translate: 0 calc(var(--size-icon) * -1); }
  .mark.long { height: var(--size-icon); background: var(--ink); translate: 0 calc(var(--size-icon-small) * -1); }
  .mark :global(span) { position: absolute; top: calc(100% + var(--space-tight)); }
  button { display: grid; justify-items: center; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; min-width: 0; }
  .faces { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-nest); align-items: start; }
  .faces button[aria-pressed='false'] :global(.words) { opacity: var(--opacity-off); }
  .ribbon { display: grid; grid-template-columns: repeat(11, 1fr); height: var(--size-control); border-radius: var(--space-nest); overflow: hidden; box-shadow: inset 0 0 0 var(--size-line) var(--fill-quiet); }
  .ribbon button { background: var(--colour); border-radius: 0; }
  .ribbon button[aria-checked='true'] { box-shadow: inset 0 0 0 var(--size-line) var(--canvas), inset 0 0 0 calc(2 * var(--size-line)) var(--ink); }
  .behinds { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--space-nest); }
  .behinds button[aria-pressed='true'] :global(.still) { outline: var(--size-line) solid var(--ink); outline-offset: calc(-1 * var(--size-line)); }
</style>
