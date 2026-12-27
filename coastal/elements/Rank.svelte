<!--
  A place in a row, for the one `Card` in it: which number it is, and how the row shows that.
  It is only what stands round the card. The card stays the same card. A large number is cut out of a picture, a small one is a badge on the card itself.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Cutout from './Cutout.svelte';
  import Heads from './Heads.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { place, as = 'window', art, label, size = 1, faces = [], spans = false, children }: {
    /** Which one it is, a day of the month, or a decade. Without it the card only takes its size or its room from here. */
    place?: number | string;
    /** `window`: a number nearly as large as the card, with a picture showing through it. `step`: the card is as large as its `size`. `tuck`: each card lies over the one before. `votes`: whoever chose it stands on top. `line`: the number before a card that is a line. */
    as?: 'window' | 'step' | 'tuck' | 'votes' | 'line';
    /** What shows through the number. */
    art?: string;
    /** A few words over a `window`, like which month. */
    label?: string;
    /** How large the card is, where 1 is as large as any in this row. Only for `step`. */
    size?: number;
    /** Who chose it. */
    faces?: Face[];
    /** As high as all the lines of a row that has several. */
    spans?: boolean;
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { follow, share } = useMotion(), here = useNearby(undefined, true);
</script>

<div class="rank" data-as={as} data-spans={spans ? '' : undefined} {@attach here.watch} {@attach as === 'tuck' && share('--near', () => here.near, 'push')} {@attach as === 'step' && follow('--much', () => size, 'push', '')}>
  {#if as === 'window' && place !== undefined}<span class="number">{#if label}<Text>{label}</Text>{/if}<span class="cut"><Cutout as="number" text={String(place)} {art} aside={here.aside} /></span></span>{/if}
  {#if as === 'line' && place !== undefined}<span class="first"><Text role="title" counts>{place}</Text></span>{/if}
  {#if as === 'votes' && faces.length}<span class="votes"><Heads {faces} upright /></span>{/if}
  <div class="card">{@render children()}</div>
</div>

<style>
  .rank { --tall: var(--outer-card, var(--size-card)); --much: 1; --near: 0; position: relative; }
  .card { min-width: 0; }
  [data-spans] { grid-row: 1 / -1; align-self: center; }

  /* The number stands behind its card, on the foot of its picture, whatever is said under that. by hand: as high as leaves the card the taller of the two */
  [data-as='window'] { display: flex; align-items: start; }
  .number { display: grid; align-content: end; height: var(--tall); gap: var(--space-nest); justify-items: start; }
  .cut { display: block; height: calc(var(--tall) * 0.72); } /* by hand: as said above */
  [data-as='window'] > .number + .card { position: relative; margin-inline-start: calc(-1 * var(--space-gap)); }

  [data-as='step'] > .card { --outer-card: calc(var(--tall) * var(--much)); }

  /* What is after it moves out of the way of the one pointed at, so that one never moves under the hand. by hand: under half of each is covered */
  [data-as='tuck'] { margin-inline-end: calc((1 - var(--near)) * -0.3 * var(--tall)); }
  [data-as='tuck']:last-child { margin-inline-end: 0; }

  [data-as='votes'] { display: grid; justify-items: center; gap: var(--space-nest); }

  [data-as='line'] { display: flex; align-items: center; gap: var(--space-nest); width: min(var(--size-panel), calc(100vw - 2 * var(--space-edge))); }
  [data-as='line'] > .card { flex: 1; }
  .first { flex: none; min-width: var(--size-icon-large); text-align: end; }
</style>
