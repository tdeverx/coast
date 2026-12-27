<!--
  A book, a comic or an album as the thing itself, standing there whole: a book with its pages, a comic as thin as one is, a sleeve with its record coming out.
  It is as high as what it stands in. Pointed at, it turns to whoever looks.
-->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { gone } from './gone';
  let { art, as = 'book', thick = 0.5 }: {
    /** Its cover. */
    art: string;
    as?: 'book' | 'comic' | 'record';
    /** How many pages a `book` has, from 0 to 1. */
    thick?: number;
  } = $props();
  const { share } = useMotion();
  let near = $state(false);
  const put = (node: HTMLElement) => { node.style.setProperty('--thick', String(as === 'comic' ? 0 : thick)); };
</script>

<div class="cover" data-as={as} aria-hidden="true" {@attach put} {@attach (node) => pointed(node, (is) => { near = is; })} {@attach share('--near', () => near, 'push')}>
  {#if as === 'record'}
    <span class="disc"><span class="grooves"></span><span class="label"><img src={art} alt="" draggable="false" onerror={gone} /></span></span>
    <span class="sleeve" data-corner><img src={art} alt="" draggable="false" onerror={gone} /></span>
  {:else}
    <span class="body">
      <span class="side pages"></span>
      <span class="side front"><img src={art} alt="" draggable="false" onerror={gone} /><span class="fold"></span></span>
    </span>
  {/if}
</div>

<style>
  .cover { --near: 0; --thick: 0.5; position: relative; flex: none; height: 100%; aspect-ratio: var(--shape-poster); container-type: size; }
  [data-as='record'] { aspect-ratio: var(--shape-square); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }

  /* by hand: as thick as a real one is beside its height, how far it is turned away, and how near someone stands */
  .cover:not([data-as='record']) { --deep: calc(100cqh * (0.012 + var(--thick) * 0.09)); --away: calc(-0.075turn + var(--near) * 0.05turn); perspective: calc(var(--size-panel) * 4); } /* by hand: as said above */
  .body { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateY(var(--away)); }
  .side { --corner: var(--space-tight); --side: 100cqh; position: absolute; top: 0; height: 100%; overflow: hidden; backface-visibility: hidden; }
  .front { left: 0; width: 100%; transform: translateZ(calc(var(--deep) / 2)); }
  /* The pages lie a little inside the cover, one line for a few of them. */
  .pages { right: calc(var(--deep) / -2 + var(--space-tight) / 2); top: var(--space-tight); height: calc(100% - 2 * var(--space-tight)); width: var(--deep); transform: rotateY(0.25turn); background: repeating-linear-gradient(to right, var(--ink) 0, var(--ink) var(--size-line), color-mix(in srgb, var(--ink) calc(0.7 * 100%), var(--canvas)) var(--size-line), color-mix(in srgb, var(--ink) calc(0.7 * 100%), var(--canvas)) calc(1.5 * var(--size-line))); } /* by hand: paper, and the line between two pages */
  .fold { position: absolute; inset: 0; background: linear-gradient(to right, var(--fill-shade), transparent var(--space-nest), var(--fill-quiet) calc(1.5 * var(--space-nest)), transparent var(--space-edge)); } /* by hand: where the cover bends */

  /* A third of the record is always out of its sleeve, half of it when it is pointed at. by hand: how far that is */
  .sleeve { --corner: var(--space-nest); --side: 100cqh; position: absolute; inset: 0; overflow: hidden; }
  .disc { --out: calc(0.3 + 0.2 * var(--near)); position: absolute; inset: var(--space-nest); border-radius: var(--radius-round); background: var(--canvas); transform: translateX(calc(100cqh * var(--out))) rotate(calc(var(--near) * 0.16turn)); } /* by hand: as said above */
  .grooves { position: absolute; inset: 0; border-radius: var(--radius-round); background: conic-gradient(var(--fill-quiet), transparent, var(--fill-quiet), transparent, var(--fill-quiet)), repeating-radial-gradient(var(--fill-quiet) 0, transparent var(--size-line), var(--fill-quiet) var(--space-tight)); }
  .label { position: absolute; inset: 0; margin: auto; width: calc(100% / 3); height: calc(100% / 3); border-radius: var(--radius-round); overflow: hidden; } /* by hand: the label of a real one */
</style>
