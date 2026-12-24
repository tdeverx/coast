<!--
  One thing to pick out of many, in `Tiles`. Unlike a `Cell` it has a body of its own, as big as it matters, and the keys walk over it
  while the caret stays in the field: the one they are on is `lit`.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Shade from '../materials/Shade.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Dot from './Dot.svelte';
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
  const fit = $derived(tile.fit ?? 'line'), big = $derived(fit === 'row' || fit === 'banner'), behind = $derived(tile.shape === 'behind' && tile.art);
  const id = $derived(now ? tile.id : undefined), says = $derived(tile.says ?? [tile.label, tile.line].filter(Boolean).join(', '));
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (only hears that a pointer is on it, the keys have their own way) -->
<div class="tile" data-corner data-answer={steps || undefined} data-fit={fit} data-behind={behind ? '' : undefined} data-person={tile.person ? '' : undefined} class:here={tile.here} class:bare={tile.bare && !lit} onpointermove={onpoint}>
  {#if behind}<span class="behind"><img src={behind} alt="" /><Shade edge="left" />{#if fit === 'banner'}<Shade edge="bottom" />{/if}</span>{/if}
  {#if tile.href}<a class="hit" {id} role="option" aria-selected={lit} aria-label={says} href={tile.href} target="_blank" rel="noreferrer" {@attach answer.watch}></a>
  {:else}<button class="hit" {id} type="button" role="option" aria-selected={lit} aria-current={tile.here ? 'page' : undefined} aria-label={says} onclick={onpick} {@attach answer.watch}></button>{/if}
  <div class="line" data-ends data-ink={inkOf(steps)}>
    {#if tile.person}<span class="person" data-body>{#if tile.art}<Media size="control" shape="circle" art={tile.art} name="" />{:else}<Surface shape="circle"><Text role="title">{tile.person.name[0]}</Text></Surface>{/if}<i><Dot tone={tile.person.tone} /></i></span>
    {:else if tile.art && !behind}<span class="cover" data-body><Media size="control" shape={tile.shape === 'behind' ? 'poster' : tile.shape} art={tile.art} name="" /></span>
    {:else}<Icon name={tile.icon} />{/if}
    <span class="words"><Text role={fit === 'banner' ? 'title' : fit === 'tile' ? 'small' : 'body'}>{tile.label}</Text>{#if tile.line && big}<Text role="small" quiet>{tile.line}</Text>{/if}</span>
    {#if fit !== 'tile'}
      {#if tile.line && !big}<Text role="small" quiet>{tile.line}</Text>{/if}
      {@render end?.()}
      {#if tile.opens}<Icon name="right" />{/if}
    {/if}
  </div>
  {#if under}<div class="under">{@render under()}</div>{/if}
  {#if tile.done}<span class="done"><progress value={tile.done}></progress></span>{/if}
</div>

<style>
  .tile { --side: var(--size-control); --corner: var(--outer-corner, var(--radius)); --in: calc(var(--outer-ink, var(--space-gap)) - var(--space-nest)); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-content: end; height: 100%; min-height: var(--size-control); background: var(--fill-quiet); color: var(--ink); overflow: clip; pointer-events: none; transition: background var(--motion); }
  [data-answer='1'] { --steps: 1; }
  [data-answer='2'] { --steps: 2; }
  [data-answer='3'] { --steps: 3; }
  .here { color: var(--accent); }
  .bare { background: none; }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; border-radius: inherit; corner-shape: inherit; background: color-mix(in srgb, var(--ink) calc(var(--steps, 0) * var(--opacity-hover)), transparent); transition: background var(--motion); cursor: pointer; pointer-events: auto; outline-offset: calc(-1 * var(--size-line)); }
  /* A picture stands as far from the side as from the top. Ink stands where the ink above it does. */
  .line { --outer-ink: var(--in); --outer-corner: max(0px, calc(var(--corner) - var(--space-nest))); position: relative; display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); margin-inline: var(--space-nest); }
  .words { flex: 1; min-width: 0; }
  .words > :global(.text) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .under { position: relative; margin: 0 var(--space-nest) var(--space-nest); }

  [data-fit='tile'] { --side: var(--height-row); min-height: var(--height-row); align-content: center; }
  [data-fit='tile'][data-person] { min-height: calc(var(--height-row) + var(--space-gap)); }
  [data-fit='tile'] > .line { --outer-ink: 0px; flex-direction: column; justify-content: center; gap: var(--space-tight); min-height: 0; margin: 0; text-align: center; }
  [data-fit='tile'] .words { flex: none; max-width: 100%; }

  [data-fit='row'] { --side: var(--height-row); min-height: var(--height-row); align-content: center; }
  [data-fit='row'] > .line { margin-block: var(--space-nest); }
  .cover { flex: none; --outer-height: var(--height-row); }
  .person { position: relative; flex: none; --outer-height: calc(var(--size-control) - var(--space-nest)); }
  .person > i { display: grid; position: absolute; inset: auto 0 0 auto; }

  [data-fit='banner'] { --side: calc(2 * var(--height-row)); min-height: calc(2 * var(--height-row)); }
  [data-fit='banner'] > .line { margin-block: var(--space-gap); }
  .behind { position: absolute; inset: 0; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }

  .done { position: absolute; inset: auto 0 0; height: var(--space-tight); }
  progress { display: block; width: 100%; height: 100%; border: 0; appearance: none; background: var(--fill-quiet); }
  progress::-webkit-progress-bar { background: var(--fill-quiet); }
  progress::-webkit-progress-value { background: var(--accent); }
  progress::-moz-progress-bar { background: var(--accent); }
</style>
