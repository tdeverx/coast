<!-- A few evenings beside each other, each as high as there is room. What is planned becomes the evening. Where they would be too narrow they lie under each other, as the rows of a side do: the words on plain ground, and the picture coming in from the end. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Heads from '../elements/Heads.svelte';
  import Text from '../elements/Text.svelte';
  import Fade from '../materials/Fade.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import { weekday, type ChartDay } from './data';
  let { days, on, over, ready = false }: {
    days: ChartDay[];
    on?: number;
    /** Something is held over this one. */
    over?: number;
    /** Something is in someone's hand, so every evening offers itself. */
    ready?: boolean;
  } = $props();
  let lying = $state(false);
  // by hand: narrower than 1.6 controls, an evening has no room for its name
  const measure: Attachment<HTMLElement> = (node) => resized(() => { lying = node.clientWidth / days.length < 1.6 * parseFloat(getComputedStyle(node).getPropertyValue('--size-control')); }, node);
</script>

<span class="nights" class:lying style:--many={days.length} {@attach measure}>{#each days as { at, date, when, things } (at)}{@const shown = (when === 'past' ? things : things.filter(({ wait }) => wait)).slice(0, lying ? 1 : 2)}
  <span class="night" class:ready={ready && when !== 'past'} class:over={over === at} class:on={on === at} data-corner data-i={at} data-drop={when === 'past' ? undefined : at}>
    {#each shown as thing, i (thing.id)}<span class="thing">
      <span class="art">{#if lying}<Fade edge="left"><Fade edge="left"><img src={thing.art} alt="" draggable="false" /></Fade></Fade>{:else}<img src={thing.art} alt="" draggable="false" />{#if !i}<Shade edge="top" />{/if}<Shade edge="bottom" />{/if}</span>
      <span class="says"><Text role="small" lines={lying ? 1 : 2}>{thing.name}</Text>{#if thing.line}<Text role="small" quiet lines={1}>{thing.line}</Text>{/if}</span>
      {#if thing.faces && lying}<span class="faces"><Heads small faces={thing.faces.slice(0, 3)} /></span>{/if}
    </span>{/each}
    <span class="date"><Text role="small" quiet>{weekday(date)}</Text><span class="number" class:today={when === 'today'}><Text>{date.getDate()}</Text></span></span>
  </span>
{/each}</span>

<style>
  /* by hand: a week of evenings, until the list says how many */
  .nights { --many: 7; position: absolute; inset: 0; display: grid; grid-template-columns: repeat(var(--many), minmax(0, 1fr)); gap: var(--space-tight); }
  .lying { grid-template: repeat(var(--many), minmax(0, 1fr)) / minmax(0, 1fr); }
  .night { --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--fill-quiet); }
  .thing { position: relative; flex: 1 1 0; min-height: 0; }
  .thing:first-child { border-start-start-radius: inherit; border-start-end-radius: inherit; }
  .art { position: absolute; inset: 0; overflow: clip; }
  .night > .thing:first-child > .art, .night > .thing:nth-last-child(2) > .art { border-radius: inherit; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .date { position: absolute; left: var(--space-nest); top: var(--space-nest); display: grid; justify-items: start; }
  .nights:not(.lying) .date { gap: var(--space-tight); }
  .number { display: grid; place-items: center; min-width: var(--size-icon); height: var(--size-icon); border-radius: var(--radius-round); }
  .today { background: var(--ink); color: var(--canvas); }
  .says { position: absolute; inset: auto var(--space-nest) var(--space-nest); }
  /* Lying down, the day and its number stand beside each other. */
  .lying .date { inset: 0 auto 0 var(--space-nest); grid-template-columns: calc(var(--size-icon) + var(--space-gap)) auto; align-items: center; gap: var(--space-tight); }
  /* The picture begins where the words do, so the day and its number stand clear of it. */
  .lying .art { inset-inline-start: calc(2 * var(--space-nest) + var(--size-control) + var(--space-gap)); }
  .lying .says { inset: 0 var(--space-section) 0 calc(2 * var(--space-nest) + var(--size-control) + var(--space-gap)); display: grid; align-content: center; }
  .lying .faces { position: absolute; inset: 0 var(--space-nest) 0 auto; display: grid; align-content: center; }
  .ready { background: color-mix(in srgb, var(--ink) calc(2 * var(--opacity-quiet)), transparent); }
  .on, .over { outline: var(--size-line) solid var(--ink); }
</style>
