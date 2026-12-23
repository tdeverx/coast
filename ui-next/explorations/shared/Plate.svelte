<!-- NEW. A glass plate lying on the artwork of the thing it is about. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { liquidGlass } from '../../components/internal/glass.ts';
  import { tall, wide } from './data';
  let { art, shape = 'wide', fade = 'end', label, onclick, children, tint, strength = 1, radius, current }: {
    art?: string; shape?: 'wide' | 'tall'; fade?: 'end' | 'up' | 'none' | 'soft'; label?: string; onclick?: (e: MouseEvent) => void;
    children?: Snippet; tint?: string; strength?: number; radius?: string; current?: boolean;
  } = $props();
</script>

<div class="plate" data-art-host class:pressable={!!onclick} class:current style:--plate-radius={radius} style:--tint={tint}>
  <span class="under" data-fade={fade} aria-hidden="true">
    {#if art}<img data-art src={shape === 'tall' ? tall(art) : wide(art)} alt="" draggable="false" style:opacity={strength} />{/if}
  </span>
  <span class="face" aria-hidden="true" use:liquidGlass={{ variant: 'clear' }}></span>
  {#if onclick}<button class="hit" type="button" aria-label={label} aria-current={current || undefined} {onclick}></button>{/if}
  <div class="on">{@render children?.()}</div>
</div>

<style>
  .plate { position: relative; border-radius: var(--plate-radius, var(--glass-surface-radius)); min-width: 0; height: 100%; }
  .under, .face { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; pointer-events: none; }
  .under { background: var(--tint, transparent); }
  .face { background: var(--coast-glass-fill); backdrop-filter: var(--coast-glass-filter);
    box-shadow: 0 0 0 1px rgb(0 0 0 / .05), inset 0 1px 1px -.5px rgb(255 255 255 / .34), inset 0 -1px 1px -.5px rgb(255 255 255 / .18), inset 0 0 0 .5px rgb(255 255 255 / .07); }
  .face::after { content: ''; position: absolute; inset: 0; background: #fff; opacity: 0; transition: opacity var(--action-feedback); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: scale var(--move); }
  [data-fade='end'] img { inset-inline-start: 34%; width: 66%; mask-image: linear-gradient(to right, transparent, rgb(0 0 0 / .1) 22%, rgb(0 0 0 / .55) 60%, #000 92%); }
  [data-fade='up'] img { mask-image: linear-gradient(to top, rgb(0 0 0 / .06), rgb(0 0 0 / .4) 34%, #000 66%); }
  [data-fade='soft'] img { opacity: .5; }
  .hit { position: absolute; inset: 0; border: 0; padding: 0; background: none; border-radius: inherit; cursor: pointer; }
  .on { position: relative; pointer-events: none; height: 100%; transition: filter var(--control-ink-release-motion); }
  .on :global(:is(button, a, input, [role=slider], .segmented-control)) { pointer-events: auto; }
  @media (hover: hover) { .pressable:has(> .hit:hover) { > .face::after { opacity: .07; } > .under img { scale: 1.05; } } }
  .current > .face::after { opacity: .1; }
  .pressable:has(> .hit:active) { > .face::after { opacity: .13; } > .on { filter: blur(.6px); transition: filter var(--control-ink-press-motion); } }
  @media (prefers-reduced-transparency: reduce) { .face { background: rgb(20 23 30 / .8); backdrop-filter: none; } }
</style>
