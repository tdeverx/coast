<!--
  Lets what is in it run out towards one edge, on the same curve as the blur. For a picture that ends in the middle of the screen.
  One inside the other runs out towards two edges. With `blurs` it goes out of focus on the way, and what is behind it stays sharp.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { sigmas, tables, way } from './content-blur';
  import { fade, type Edge } from './materials';
  import { resized } from './resized';
  let { edge, late = false, blurs = false, children }: {
    /** Where nothing is left of it. */
    edge: 'top' | 'right' | 'bottom' | 'left';
    /** All of it is there up to the last stretch, as long as a blur reaches, or `long`: one control more. For what moves out of sight there. */
    late?: boolean | 'long';
    /** The progressive blur, on what is in it and never on what is behind it. It costs something with every picture something in it changes, so only while something stands there. */
    blurs?: boolean;
    children: Snippet;
  } = $props();
  const id = $props.id(), back: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  /** How big it is, and the stretch it runs out over. */
  let size = $state({ wide: 0, high: 0, last: 0 });
  const across = $derived(edge === 'left' || edge === 'right');
  const measure: Attachment<HTMLElement> = (node) => {
    const box = node.parentElement!;
    return resized(() => { size = { wide: box.offsetWidth, high: box.offsetHeight, last: node.offsetHeight }; }, node, box);
  };
  const stretch = $derived.by(() => {
    const { wide, high } = size, last = Math.min(late ? size.last : Infinity, across ? wide : high);
    return { x: edge === 'right' ? wide - last : 0, y: edge === 'bottom' ? high - last : 0, width: across ? last : wide, height: across ? high : last };
  });
  const on = $derived(blurs && stretch.width > 0 && stretch.height > 0);
</script>

<div class="fade" class:late={!!late} class:long={late === 'long'} data-edge={edge} style:mask-image={fade(back[edge], 'var(--canvas)') + (late ? ', linear-gradient(var(--canvas), var(--canvas))' : '')} style:filter={on ? `url(#${id})` : undefined}>
  {@render children()}
  {#if blurs || late}<div class="reach" data-reach {@attach measure}></div>{/if}
</div>
{#if on}
  <svg width="0" height="0" aria-hidden="true" data-lg-ignore>
    <filter {id} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width={size.wide} height={size.high} color-interpolation-filters="sRGB">
      <feImage href={way(edge)} {...stretch} preserveAspectRatio="none" result="way" />
      {#each tables as table, i (i)}
        <feComponentTransfer in="way" {...stretch} result="much{i}"><feFuncA type="table" tableValues={table} /></feComponentTransfer>
        {#if i}
          <feGaussianBlur in="SourceGraphic" stdDeviation={sigmas[i - 1]} {...stretch} result="soft{i}" />
          <feComposite in="soft{i}" in2="much{i}" operator="in" {...stretch} result="part{i}" />
          <feComposite in="sum{i - 1}" in2="part{i}" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="sum{i}" />
        {:else}
          <feComposite in="SourceGraphic" in2="much0" operator="out" result="sum0" />
        {/if}
      {/each}
    </filter>
  </svg>
{/if}

<style>
  .fade { --last: var(--reach-blur); position: absolute; inset: 0; pointer-events: none; }
  .long { --last: calc(var(--reach-blur) + var(--size-control)); }
  svg { position: absolute; }
  .reach { position: absolute; top: 0; width: 0; height: var(--last); visibility: hidden; }
  .late { mask-repeat: no-repeat; }
  .late:is([data-edge='top'], [data-edge='bottom']) { mask-size: 100% var(--last), 100% calc(100% - var(--last)); }
  .late:is([data-edge='left'], [data-edge='right']) { mask-size: var(--last) 100%, calc(100% - var(--last)) 100%; }
  .late[data-edge='top'] { mask-position: top, bottom; }
  .late[data-edge='bottom'] { mask-position: bottom, top; }
  .late[data-edge='left'] { mask-position: left, right; }
  .late[data-edge='right'] { mask-position: right, left; }
</style>
