<!--
  Lets what is in it run out towards one edge, on the same curve as the blur. For a picture that ends in the middle of the screen.
  One inside the other runs out towards two edges. With `blurs` it goes out of focus on the way, and what is behind it stays sharp.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { sigmas, tables, way } from './content-blur';
  import { across as from, fade, late as runsOut, type Edge } from './materials';
  import { useMotion } from './linked.svelte';
  import { resized } from './resized';
  import { runOut } from './run-out';
  import { useTheme } from './theme';
  let { edge: to, late = false, blurs = false, stands, past = false, much = 1, lets = false, flows = false, children }: {
    /** Where nothing is left of it. Towards a corner it runs out along the whole diagonal, and then it is neither `late` nor does it blur. */
    edge: 'top' | 'right' | 'bottom' | 'left' | 'top left' | 'top right' | 'bottom left' | 'bottom right';
    /** All of it is there up to the last stretch, as long as a blur reaches. For what moves out of sight there. */
    late?: boolean;
    /** The progressive blur, on what is in it and never on what is behind it. It costs something with every picture something in it changes, so only while something stands there. */
    blurs?: boolean;
    /** For `late`: how long that stretch is, in px, when it is not as long as a blur reaches. */
    stands?: number;
    /** For `late`: what it is in goes on past the screen, like a `Plane` that is `past`. The stretch ends at the edge of the screen. */
    past?: boolean;
    /** How much is taken away, while it comes and goes. At 0 it does nothing. */
    much?: number;
    /** Lets a little of what is behind it through even where it is strongest, as much as text at rest does. Not for `late`. */
    lets?: boolean;
    /** As high as what is in it, where it would fill what it stands in. */
    flows?: boolean;
    children: Snippet;
  } = $props();
  const edge = $derived(to as Edge);
  const id = $props.id(), { follow } = useMotion();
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
  // A mask on all of it would keep a plain body in it from blurring what is behind it, and so would a filter. Then each part runs out by itself.
  const made = useTheme(), parted = $derived(late && Object.values(made()).some(({ kind, blur }) => kind === 'plain' && blur > 0));
  let whole = $state<HTMLElement>(), reach = $state<HTMLElement>();
  $effect(() => { if (parted && much > 0 && whole && reach) return runOut(whole, reach, edge, () => much); });
  const on = $derived(blurs && !parted && stretch.width > 0 && stretch.height > 0);
</script>

<div class="fade" class:late class:past class:flows bind:this={whole} style:mask-image={much <= 0 || parted ? undefined : late ? runsOut(edge, much) : fade(from(to), 'var(--canvas)', Math.min(1, much), lets ? '--opacity-rest' : undefined)} style:filter={on ? `url(#${id})` : undefined} {@attach stands !== undefined && follow('--last', () => stands, 'carry')}>
  {@render children()}
  {#if blurs || late}<div class="reach" data-reach bind:this={reach} {@attach blurs && !parted && measure}></div>{/if}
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
  .fade { --from: 0px; --last: var(--reach-blur); position: absolute; inset: 0; pointer-events: none; }
  svg { position: absolute; }
  .reach { position: absolute; top: var(--from); width: 0; height: var(--last); visibility: hidden; }
  .past { --from: var(--space-section); }
  .flows { position: relative; inset: auto; display: grid; grid-template-rows: minmax(0, 1fr); min-height: 0; pointer-events: inherit; }
</style>
