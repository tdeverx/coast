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
  const fit = $derived(tile.fit ?? 'line'), big = $derived(fit === 'row' || fit === 'banner'), behind = $derived(tile.shape === 'behind' && tile.art), lays = $derived(fit === 'row' ? tile.lays : undefined);
  const id = $derived(now ? tile.id : undefined), says = $derived(tile.says ?? [tile.label, tile.line].filter(Boolean).join(', '));
</script>

{#snippet picture(src: string)}<img {@attach unbroken} {src} alt="" />{/snippet}
<!-- Twice as fast as one fade, like the artwork of a `Surface`, so none of it is left under the name. -->
{#snippet runs(what: Snippet)}<Fade edge="left"><Fade edge="left">{@render what()}</Fade></Fade>{/snippet}
{#snippet sharp()}{#if behind}{@render picture(behind)}{/if}{/snippet}
{#snippet several()}<span class="covers">{#each tile.covers ?? [] as art, i (i)}<span class="one" data-shape={tile.shape}>{@render picture(art)}</span>{/each}</span>{/snippet}
{#snippet name(role: 'title' | 'body' | 'small')}<Text {role} lines={1}>{tile.label}</Text>{/snippet}
{#snippet beside()}{#if tile.line}<Text role="small" quiet lines={1}>{tile.line}</Text>{/if}{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions (only hears that a pointer is on it, the keys have their own way) -->
<div class="tile" data-corner data-answer={steps || undefined} data-fit={fit} data-behind={behind ? '' : undefined} data-lays={lays} data-person={tile.person ? '' : undefined} data-art={tile.art && !tile.person && !behind ? '' : undefined} class:bare={tile.bare && !lit} onpointermove={onpoint}>
  {#if tile.covers?.length}<span class="behind">{@render runs(several)}</span>
  {:else if behind}<span class="behind">
    {#if tile.reads === 'side'}{@render runs(sharp)}
    {:else}
      {#if tile.reads === 'soft'}<Soft words>{@render sharp()}</Soft>{@render runs(sharp)}{:else}{@render sharp()}{/if}
      <Shade edge="left" />{#if fit === 'banner'}<Shade edge="bottom" />{/if}
    {/if}
  </span>{/if}
  {#if tile.href}<a class="hit" data-tint {id} role="option" aria-selected={lit} aria-label={says} href={tile.href} target="_blank" rel="noreferrer" {@attach answer.watch}></a>
  {:else}<button class="hit" data-tint {id} type="button" role="option" aria-selected={lit} aria-current={tile.here ? 'page' : undefined} aria-label={says} onclick={onpick} {@attach answer.watch}></button>{/if}
  <div class="line" data-ends data-ink={inkOf(steps)}>
    {#if tile.person}<span class="person"><Avatar name={tile.person.name} art={tile.art} status={tile.person.status} /></span>
    {:else if tile.art && !behind}<span class="cover" data-body><Media size="control" shape={tile.shape === 'behind' ? 'poster' : tile.shape} art={tile.art} name="" /></span>
    {:else if lays === 'round'}<span class="round" data-body><Surface shape="circle"><Icon name={tile.icon} /></Surface></span>
    {:else if lays !== 'large' && lays !== 'over'}<Icon name={tile.icon} />{/if}
    {#if lays === 'line'}<span class="words along">{@render name('body')}{@render beside()}</span>
    {:else if lays === 'over'}<span class="words"><span class="along"><Icon name={tile.icon} size="small" />{@render beside()}</span>{@render name('title')}</span>
    {:else}<span class="words">{@render name(fit === 'banner' || lays === 'large' ? 'title' : fit === 'tile' ? 'small' : 'body')}{#if big}{@render beside()}{/if}</span>{/if}
    {#if fit !== 'tile'}
      {#if !big}{@render beside()}{/if}
      {@render end?.()}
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
  /* From the end on, each in its own shape. What does not fit is under the name, where nothing is left of it anyway. */
  .covers { position: absolute; inset: 0; display: flex; flex-direction: row-reverse; overflow: clip; }
  .one { flex: none; height: 100%; aspect-ratio: var(--shape-poster); }
  .one[data-shape='square'] { aspect-ratio: var(--shape-square); }
  .along { display: flex; align-items: center; gap: var(--space-tight); }
  .words.along { gap: var(--space-nest); }
  .round { display: flex; flex: none; pointer-events: none; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }

  .done { position: absolute; inset: auto 0 0; height: var(--space-tight); }
  progress { display: block; width: 100%; height: 100%; border: 0; appearance: none; background: var(--fill-quiet); }
  progress::-webkit-progress-bar { background: var(--fill-quiet); }
  progress::-webkit-progress-value { background: var(--ink); }
  progress::-moz-progress-bar { background: var(--ink); }
</style>
