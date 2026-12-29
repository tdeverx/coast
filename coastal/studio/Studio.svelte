<!--
  One thing to look at and set up: it stands in the middle of the room that is left, on a picture, a pattern or the dots of a canvas to every edge, and its options go to the side of the app.
  Where the side covers the page, the thing stands above its options there instead.
  With docs there is a segment on top of its options, and they take turns with the thing in the same place.
  It is what the docs are made with, and not in the kit's own index, so only an app that wants the same has it.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { drew, vouchFor } from '../materials/liquid-glass/vendor/capture/media';
  import type { Lies } from '../materials/roam';
  import { resized } from '../materials/resized';
  import Segmented from '../elements/Segmented.svelte';
  import Title from '../elements/Title.svelte';
  import Stack from '../layout/Stack.svelte';
  import Dots from '../materials/Dots.svelte';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  import type { Beside } from './beside';
  import { startGround, type Ground } from './ground';
  import { paint, type Pattern } from './pattern';
  let { id, title, open, onbeside, onclose, art, ground = startGround, full = false, fill = false, wide = false, width, options, words, docs, reading = $bindable(false), children }: {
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
    /** What it stands on: that picture, or a pattern, the dots of a canvas or nothing in its place. `Background` is how someone picks it. */
    ground?: Ground;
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
    /** What is written about it, as long as it needs to be: one `Stack`. It gets a segment on top of the options, to swap between it and the thing. */
    docs?: Snippet;
    /** The docs are in the place of the thing. */
    reading?: boolean;
    /** The thing itself, and only one. Hears whether it stands above its options. A canvas that moves, like a `Flow`, says where it lies with `moves`, so what it stands on goes along, and draws its dots itself. */
    children: Snippet<[small: boolean, moves: (lies: Lies) => void]>;
  } = $props();
  const { share, follow } = useMotion();
  /** Then the side goes over the page. The thing is only ever in one place, since glass costs for as long as it is there. */
  const narrow = $derived(screen.narrow), has = $derived(!!options || !!docs), away = $derived(narrow && open && has), read = $derived(reading && !!docs);
  let last = $state.raw(untrack(() => options));
  $effect(() => { if (options) last = options; });
  $effect(() => {
    const beside = has ? { id, title, content, preview: narrow && !read ? preview : undefined, gone: onclose } : undefined;
    untrack(() => onbeside(beside));
  });
  $effect(() => () => untrack(() => onbeside(undefined)));
  const scene = useMaterialScene(), painters = new Set<() => void>();
  let lies: Lies | undefined;
  /** At once, so what it stands on is there with the same picture as the thing, under the glass too. */
  const moves = (to: Lies) => { lies = to; for (const draw of painters) draw(); };
  const painted = (pattern: Pattern): Attachment<HTMLCanvasElement> => (node) => {
    const draw = () => { paint(node, pattern, lies); drew(node); };
    // Only marks of its own are on it, so the glass never has to ask whether it may read them.
    vouchFor(node);
    painters.add(draw);
    const stop = resized(draw, node), leave = fill ? scene?.()?.addSource(node, () => {}) : undefined;
    return () => { painters.delete(draw); stop(); leave?.(); };
  };
  const shown = $derived(ground.on === 'art' ? art : undefined), drawn = $derived(ground.on === 'pattern' || (ground.on === 'dots' && !fill) ? ground : undefined);
</script>

{#snippet content(_: boolean, { id }: { id: string })}
  {#if docs}<Stack>
    <Segmented label="What to see" options={[{ value: 'preview', label: 'Preview', icon: 'eye' }, { value: 'docs', label: 'Docs', icon: 'file' }]} bind:value={() => (read ? 'docs' : 'preview'), (to) => (reading = to === 'docs')} />
    <!-- Over the page there is one place for both. Beside it the options stay, since the docs say how it is written with them. -->
    <Swap id={read && narrow ? 'docs' : 'options'} what={{ docs: read && narrow }}>{#snippet children(now)}{#if now.docs}{@render docs()}{:else}{@render (options ?? last)?.(id)}{/if}{/snippet}</Swap>
  </Stack>{:else}{@render (options ?? last)?.(id)}{/if}
{/snippet}
{#snippet behind()}
  <Swap id={drawn?.on} what={drawn}>{#snippet children({ on, pattern })}{#if on === 'dots'}<Dots />{:else}<canvas data-cover="out" aria-hidden="true" {@attach painted(pattern)}></canvas>{/if}{/snippet}</Swap>
  <Swap id={shown} what={shown} by="fade">{#snippet children(art)}<img data-cover="out" src={art} alt="" draggable="false" /><Shade />{/snippet}</Swap>
{/snippet}
{#snippet thing(small: boolean)}<div class="thing" class:wide class:asked={width !== undefined} {@attach follow('--asked', () => width)}>{@render children(small, moves)}</div>{/snippet}
{#snippet preview()}<div class="preview" data-corner>{@render behind()}{#if fill}<div class="all">{@render children(true, moves)}</div>{:else}<div class="middle">{@render thing(true)}</div>{/if}</div>{/snippet}

{#snippet stage()}
<section class:full aria-label={title} {@attach share('--beside', () => open && !narrow)}>
  <div class="behind">{@render behind()}{#if !full}<Shade edge="bottom" solid />{/if}</div>
  {#if fill}<div class="fill">{#if !away}{@render children(false, moves)}{/if}</div>
  {:else}<div class="on"><div class="middle">{#if !away}{@render thing(false)}{/if}</div>{#if words}<div class="words">{@render words()}</div>{/if}</div>{/if}
</section>
{/snippet}
{#snippet written()}<article aria-label={title} {@attach share('--beside', () => open && !narrow)}>{#if docs && !away}<Title name={title} />{@render docs()}{/if}</article>{/snippet}

{#if docs}<Swap id={read ? 'docs' : 'preview'} what={{ read }}>{#snippet children(now)}{#if now.read}{@render written()}{:else}{@render stage()}{/if}{/snippet}</Swap>{:else}{@render stage()}{/if}

<style>
  section { --beside: 0; --high: var(--size-hero); position: relative; min-height: var(--high); pointer-events: auto; }
  .full { --high: 100svh; }
  article { --beside: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--space-section); min-height: 100svh; box-sizing: border-box; padding: var(--reach-blur) calc(var(--space-edge) + var(--beside) * var(--width-side)) var(--reach-blur) var(--space-edge); pointer-events: auto; }
  .behind, .all { position: absolute; inset: 0; overflow: hidden; }
  /* What is drawn and the picture lie on each other, and one shows as the other goes. */
  :is(.behind, .preview) > :global(.swap) { position: absolute; inset: 0; }
  .fill { position: relative; min-height: var(--high); box-sizing: border-box; padding-block: var(--reach-blur); }
  /* Clear of the bar along the top, and of the side for as much of that as is there. */
  .on { position: relative; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--space-section); min-height: var(--high); box-sizing: border-box; padding: var(--reach-blur) calc(var(--space-edge) + var(--beside) * var(--width-side)) var(--space-edge) var(--space-edge); }
  /* In the middle of the screen from top to foot too, when nothing stands along the foot. */
  .full .on:not(:has(.words)) { padding-bottom: var(--reach-blur); }
  .middle { display: grid; grid-template-columns: minmax(0, 1fr); align-items: safe center; justify-items: center; }
  .thing { --asked: 0px; position: relative; max-width: 100%; }
  .wide { width: min(100%, var(--size-panel)); }
  .asked { width: min(100%, var(--asked)); }
  .words { display: grid; gap: var(--space-nest); max-width: var(--width-read); }
  /* Half of what a screen has between its two blurs, so as much is left for the options. */
  .preview { --corner: var(--radius); --side: var(--size-panel); display: grid; position: relative; height: calc((100svh - 2 * var(--reach-blur) - 2 * var(--space-section)) / 2); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  .preview > .middle { position: relative; padding: var(--space-gap); overflow: hidden; }
</style>
