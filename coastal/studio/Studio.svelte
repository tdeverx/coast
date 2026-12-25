<!--
  One thing to look at and set up: it stands in the middle of the room that is left, on a picture or a pattern to every edge, and its options go to the side of the app.
  Where the side covers the page, the thing stands above its options there instead.
  It is what the docs are made with, and not in the kit's own index, so only an app that wants the same has it.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  import type { Beside } from './beside';
  import { paint, type Pattern } from './pattern';
  let { id, title, open, onbeside, onclose, art, pattern, full = false, fill = false, wide = false, width, options, words, children }: {
    /** Which thing it is. */
    id: string;
    /** Names its options in the side. */
    title: string;
    /** The side is open, so the thing makes room for it. */
    open: boolean;
    /** Hears what goes in the side, and `undefined` once there is nothing to set. */
    onbeside: (beside: Beside | undefined) => void;
    /** Someone is done with it. */
    onclose?: () => void;
    /** A picture behind it. */
    art?: string;
    /** In place of a picture: marks on a colour, so it shows how glass bends and blurs. */
    pattern?: Pattern;
    /** As high as the screen, for when nothing comes under it. Without this the page goes on below, and it lets on that there is more. */
    full?: boolean;
    /** The thing takes all of it, from edge to edge and under the side too, like a canvas. It says itself what stands where, and the page scrolls when it is higher than the screen. */
    fill?: boolean;
    /** The thing is a line, and gets the width of one. */
    wide?: boolean;
    /** This many px wide instead, or as wide as there is room. */
    width?: number;
    /** What it can be set to: `Cells`, in groups. Hears for which `id`, since those of the one before are in sight until they have gone. */
    options?: Snippet<[id: string]>;
    /** What there is to say about it, along the foot. */
    words?: Snippet;
    /** The thing itself. Hears whether it stands above its options. */
    children: Snippet<[small: boolean]>;
  } = $props();
  const { share, follow } = useMotion();
  /** Then the side goes over the page. The thing is only ever in one place, since glass costs for as long as it is there. */
  const narrow = $derived(screen.narrow), away = $derived(narrow && open && !!options);
  let last = $state.raw(untrack(() => options));
  $effect(() => { if (options) last = options; });
  $effect(() => {
    const beside = options && { id, title, content, preview: narrow ? preview : undefined, gone: onclose };
    untrack(() => onbeside(beside));
  });
  $effect(() => () => untrack(() => onbeside(undefined)));
  const painted: Attachment<HTMLCanvasElement> = (node) => { const now = pattern; if (now) return resized(() => paint(node, now), node); };
</script>

{#snippet content(_: boolean, { id }: { id: string })}{@render (options ?? last)?.(id)}{/snippet}
{#snippet behind()}
  {#if pattern && !art}<canvas aria-hidden="true" {@attach painted}></canvas>{/if}
  <Swap id={art} what={art} by="fade">{#snippet children(art)}<img src={art} alt="" draggable="false" /><Shade />{/snippet}</Swap>
{/snippet}
{#snippet thing(small: boolean)}<div class="thing" class:wide class:asked={width !== undefined} {@attach follow('--asked', () => width)}>{@render children(small)}</div>{/snippet}
{#snippet preview()}<div class="preview" data-corner>{@render behind()}{#if fill}<div class="all">{@render children(true)}</div>{:else}<div class="middle">{@render thing(true)}</div>{/if}</div>{/snippet}

<section class:full aria-label={title} {@attach share('--beside', () => open && !narrow)}>
  <div class="behind">{@render behind()}{#if !full}<Shade edge="bottom" solid />{/if}</div>
  {#if fill}<div class="fill">{#if !away}{@render children(false)}{/if}</div>
  {:else}<div class="on"><div class="middle">{#if !away}{@render thing(false)}{/if}</div>{#if words}<div class="words">{@render words()}</div>{/if}</div>{/if}
</section>

<style>
  section { --beside: 0; --high: var(--size-hero); position: relative; min-height: var(--high); pointer-events: auto; }
  .full { --high: 100svh; }
  .behind, .all { position: absolute; inset: 0; overflow: hidden; }
  .fill { position: relative; min-height: var(--high); box-sizing: border-box; padding-block: var(--reach-blur); }
  img, canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* Clear of the bar along the top, and of the side for as much of that as is there. */
  .on { position: relative; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--space-section); min-height: var(--high); box-sizing: border-box; padding: var(--reach-blur) calc(var(--space-edge) + var(--beside) * var(--width-side)) var(--space-edge) var(--space-edge); }
  /* In the middle of the screen from top to foot too, when nothing stands along the foot. */
  .full .on:not(:has(.words)) { padding-bottom: var(--reach-blur); }
  .middle { display: grid; grid-template-columns: minmax(0, 1fr); align-items: safe center; justify-items: center; }
  .thing { --asked: 0px; position: relative; max-width: 100%; }
  .wide { width: min(100%, var(--size-panel)); }
  .asked { width: min(100%, var(--asked)); }
  .words { display: grid; gap: var(--space-nest); max-width: calc(var(--size-panel) * 1.75); }
  /* Half of what a screen has between its two blurs, so as much is left for the options. */
  .preview { --corner: var(--radius); --side: var(--size-panel); display: grid; position: relative; height: calc((100svh - 2 * var(--reach-blur) - 2 * var(--space-section)) / 2); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  .preview > .middle { position: relative; padding: var(--space-gap); overflow: hidden; }
</style>
