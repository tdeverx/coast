<!--
  One thing to pick out of many, in `Tiles`. Unlike a `Cell` it has a body of its own, as big as it matters, and the keys walk over it
  while the caret stays in the field: the one they are on is `lit`.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import type { Snippet } from 'svelte';
  import Fade from '../materials/Fade.svelte';
  import Shade from '../materials/Shade.svelte';
  import Soft from '../materials/Soft.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import type { TileContent } from './tile';
  let { tile, lit = false, now = true, onpick, onpoint, end, under }: {
    /** What it says. See `elements/tile.ts`. */
    tile: TileContent;
    /** The one the keys are on. */
    lit?: boolean;
    /** Not one that is leaving, whose name another may have by now. */
    now?: boolean;
    onpick: () => void;
    /** The pointer is on it, to take the keys along. */
    onpoint?: () => void;
    /** A control of its own, at the end. */
    end?: Snippet;
    /** One that needs a line for itself. */
    under?: Snippet;
  } = $props();
  // Pointed at and reached by the keys are one thing here. Only being held down comes from the hand.
  const answer = useAnswer(() => true, () => false), steps = $derived(Math.max(answer.steps, Number(lit) + Number(!!tile.here)));
  const fit = $derived(tile.fit ?? 'line'), big = $derived(fit === 'row' || fit === 'banner'), behind = $derived(tile.shape === 'behind' && tile.art), reads = $derived(behind ? tile.reads : undefined);
  const id = $derived(now ? tile.id : undefined), says = $derived(tile.says ?? [tile.label, tile.line].filter(Boolean).join(', '));
</script>

{#snippet picture(src: string)}<img {@attach unbroken} {src} alt="" />{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions (only hears that a pointer is on it, the keys have their own way) -->
<div class="tile" data-corner data-answer={steps || undefined} data-fit={fit} data-behind={behind ? '' : undefined} data-reads={reads} data-person={tile.person ? '' : undefined} data-art={tile.art && !tile.person && !behind ? '' : undefined} class:bare={tile.bare && !lit} onpointermove={onpoint}>
  {#if behind}<span class="behind">
    {#if reads === 'soft'}<!-- The same picture out of focus, with the sharp one over it, that runs out twice as fast so none of it is left under the name. -->
      <Soft words>{@render picture(behind)}</Soft><Fade edge="left"><Fade edge="left">{@render picture(behind)}</Fade></Fade>
    {:else if reads === 'end'}<Fade edge="left">{@render picture(behind)}</Fade>{:else}{@render picture(behind)}{/if}
    {#if reads === 'dark'}<Shade />{/if}
    {#if !reads || reads === 'soft' || reads === 'dark'}<Shade edge="left" />{/if}{#if fit === 'banner'}<Shade edge="bottom" />{/if}
  </span>{/if}
  {#if tile.href}<a class="hit" data-tint {id} role="option" aria-selected={lit} aria-label={says} href={tile.href} target="_blank" rel="noreferrer" {@attach answer.watch}></a>
  {:else}<button class="hit" data-tint {id} type="button" role="option" aria-selected={lit} aria-current={tile.here ? 'page' : undefined} aria-label={says} onclick={onpick} {@attach answer.watch}></button>{/if}
  <div class="line" data-ends data-ink={inkOf(steps)}>
    {#if reads === 'glass'}<span class="plate" data-body><Surface material="glass" shape="round" size="control" fit><Icon name={tile.icon} /><Text>{tile.label}</Text>{#if tile.line}<Text role="small" quiet>{tile.line}</Text>{/if}</Surface></span><span class="words"></span>
    {:else if reads === 'below'}<!-- The picture is over it, so the name has the line to itself. -->
    {:else if tile.person}<span class="person"><Avatar name={tile.person.name} art={tile.art} status={tile.person.status} /></span>
    {:else if tile.art && !behind}<span class="cover" data-body><Media size="control" shape={tile.shape === 'behind' ? 'poster' : tile.shape} art={tile.art} name="" /></span>
    {:else}<Icon name={tile.icon} />{/if}
    {#if reads !== 'glass'}<span class="words"><Text role={fit === 'banner' ? 'title' : fit === 'tile' ? 'small' : 'body'} lines={1}>{tile.label}</Text>{#if tile.line && big && reads !== 'below'}<Text role="small" quiet lines={1}>{tile.line}</Text>{/if}</span>{/if}
    {#if fit !== 'tile'}
      {#if tile.line && (!big || reads === 'below')}<Text role="small" quiet lines={1}>{tile.line}</Text>{/if}
      {#if tile.covers?.length}<span class="covers" data-body>{#each tile.covers.slice(0, 3).reverse() as art, i (i)}<span class="one"><Media size="control" shape={tile.shape === 'behind' ? 'poster' : tile.shape} {art} name="" /></span>{/each}</span>{/if}
      {#if reads === 'below'}<span class="corner">{@render end?.()}</span>{:else}{@render end?.()}{/if}
      {#if tile.opens}<Icon name="right" />{/if}
    {/if}
  </div>
  {#if under}<div class="under">{@render under()}</div>{/if}
  {#if tile.done}<span class="done"><progress value={tile.done}></progress></span>{/if}
</div>

<style>
  .tile { --side: var(--size-control); --corner: var(--outer-corner, var(--radius)); --in: calc(var(--outer-ink, var(--space-gap)) - var(--space-nest)); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-content: end; height: 100%; min-height: var(--size-control); background: var(--fill-quiet); color: var(--ink); overflow: clip; pointer-events: none; transition: background var(--motion); }
  .bare { background: none; }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; border-radius: inherit; corner-shape: inherit; cursor: pointer; pointer-events: auto; outline-offset: calc(-1 * var(--size-line)); }
  /* A picture stands as far from the side as from the top. Ink stands where the ink above it does. */
  .line { --outer-ink: var(--in); --outer-corner: max(0px, calc(var(--corner) - var(--space-nest))); position: relative; display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); margin-inline: var(--space-nest); }
  .words { flex: 1; min-width: 0; }
  .under { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; margin: 0 var(--space-nest) var(--space-nest); }

  [data-fit='tile'] { --side: var(--height-row); min-height: var(--height-row); align-content: center; }
  [data-fit='tile'][data-person] { min-height: calc(var(--height-row) + var(--space-gap)); }
  [data-fit='tile'] > .line { --outer-ink: 0px; flex-direction: column; justify-content: center; gap: var(--space-tight); min-height: 0; margin: 0; text-align: center; }
  [data-fit='tile'] .words { flex: none; max-width: 100%; }

  [data-fit='row'] { --side: var(--height-row); min-height: var(--height-row); align-content: center; }
  [data-fit='row'] > .line { margin-block: var(--space-nest); }
  /* Its picture stands like that of a `Card` in a line. */
  [data-art] > .line > .words { margin-inline-start: var(--space-tight); }
  .cover { flex: none; --outer-height: calc(var(--height-row) - var(--space-nest)); }
  .person { flex: none; --outer-height: calc(var(--size-control) - var(--space-nest)); }

  [data-fit='banner'] { --side: var(--height-rows); min-height: var(--height-rows); }
  [data-fit='banner'] > .line { margin-block: var(--space-gap); }
  .behind { position: absolute; inset: 0; }
  /* The name has the first half to itself, and the picture is gone before it gets there. */
  [data-reads='end'] > .behind { left: calc(100% * 2 / 5); } /* by hand: where most names end */
  /* As high as a row, with the name on a line of its own under it. */
  [data-reads='below'] { min-height: calc(var(--height-row) + var(--size-control)); align-content: end; }
  [data-reads='below'] > .behind { bottom: var(--size-control); }
  [data-reads='below'] > .line { margin-block: 0; }
  /* In the corner of the picture, like a badge on a `Card`. */
  .corner { position: absolute; bottom: calc(100% + var(--space-nest)); right: 0; }
  .plate { display: flex; pointer-events: none; }
  /* The first one is on top, at the end. Of the others an edge shows. */
  .covers { --outer-height: calc(var(--size-control) - var(--space-nest)); display: flex; flex: none; }
  /* However wide it is, only this much of it takes room, and the next one lies over the rest. */
  .one { width: var(--space-gap); }
  .one:last-child { width: auto; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }

  .done { position: absolute; inset: auto 0 0; height: var(--space-tight); }
  progress { display: block; width: 100%; height: 100%; border: 0; appearance: none; background: var(--fill-quiet); }
  progress::-webkit-progress-bar { background: var(--fill-quiet); }
  progress::-webkit-progress-value { background: var(--ink); }
  progress::-moz-progress-bar { background: var(--ink); }
</style>
