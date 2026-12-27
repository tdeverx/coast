<!--
  A page as one line from what was to what is to come, with everything on it as a `Stop`. It opens at the one you are at, and goes back there.
  The line is lit up to that one.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import { useLink } from '../materials/linked.svelte';
  import { provideStops } from './line.svelte';
  let { label, at, away = $bindable(), children }: {
    /** For a screen reader. */
    label: string;
    /** The `id` of the `Stop` you are at. The page opens there, and glides along when it is another one. */
    at: string;
    /** Which way that is once it is out of sight, for a button that leads back. */
    away?: 'up' | 'down';
    /** Each one a `Stop`. */
    children: Snippet;
  } = $props();
  const link = useLink();
  let element = $state<HTMLElement>(), stop = () => {}, opened: string | undefined;
  provideStops(() => at);
  const page = () => document.scrollingElement as HTMLElement;
  const here = () => element?.querySelector<HTMLElement>(`[data-stop="${CSS.escape(at)}"]`);
  /** Under the strip along the top, with a last look at what came before it. */
  const place = () => { const node = here(); return node ? page().scrollTop + node.getBoundingClientRect().top - parseFloat(getComputedStyle(node).scrollMarginTop) : 0; };
  /** Goes back to where you are. */
  export function back() { stop(); stop = link.glideTo(page(), place); }
  $effect(() => {
    const now = at;
    if (!element || now === opened) return;
    const first = opened === undefined;
    opened = now;
    void tick().then(() => { if (first) page().scrollTo({ top: place(), behavior: 'instant' }); else untrack(back); });
  });
  const look = () => { const box = here()?.getBoundingClientRect(); away = !box || (box.bottom > 0 && box.top < innerHeight) ? undefined : box.bottom <= 0 ? 'up' : 'down'; };
  $effect(() => () => stop());
</script>

<svelte:window onscroll={look} onwheel={() => stop()} ontouchstart={() => stop()} />
<div class="stops" role="group" aria-label={label} bind:this={element}>{@render children()}</div>

<style>
  .stops { display: grid; grid-template-columns: minmax(0, 1fr); }
</style>
