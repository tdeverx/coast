<!-- How far along something is, as a line round the control or the picture it stands on. Or how long it is still there, as a tint in it that runs out. -->
<script lang="ts">
  import { useLink } from '../materials/linked.svelte';
  import { leftOf, type Ends } from './note';
  let { done, ends }: {
    /** From 0 to 1. */
    done?: number;
    /** When it goes, and how long that takes in all. The tint is all of it at first and gone by then. */
    ends?: Ends;
  } = $props();
  const link = useLink();
  let rest = $state<HTMLElement>();
  // It moves nothing and the glass is told to pass it over, so it costs no picture of the glass.
  $effect(() => {
    const until = ends, node = rest;
    if (!until || !node) return;
    return link.glide(() => { const left = leftOf(until); node.style.setProperty('--left', `${(left * 100).toFixed(1)}%`); return left > 0 && Number.isFinite(until.at); });
  });
</script>

{#if ends}<span class="left" data-tint data-answer="3" aria-hidden="true" data-lg-ignore bind:this={rest}></span>{:else if done !== undefined}<svg viewBox="0 0 44 44" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(done * 100)}>
  <circle cx="22" cy="22" r="21" />
  <circle class="done" cx="22" cy="22" r="21" pathLength="1" stroke-dasharray={`${done} 1`} transform="rotate(-90 22 22)" />
</svg>{/if}

<style>
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; fill: none; stroke: var(--fill-shade); stroke-width: var(--size-line); }
  .done { stroke: var(--ink); }
  /* As much as a surface holds that is tinted, and round like it. */
  .left { --left: 100%; position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; pointer-events: none; mask-image: conic-gradient(var(--canvas) var(--left), transparent 0); }
</style>
