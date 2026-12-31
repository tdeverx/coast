<!--
  A place in a row, for the one `Card` in it: which number it is, and how the row shows that.
  It is only what stands round the card. The card stays the same card. A large number is cut out of a picture, a small one is a badge on the card itself.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useColours } from '../materials/colours.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Cutout from './Cutout.svelte';
  import Heads from './Heads.svelte';
  import Link from './Link.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { place, as = 'window', art, label, href, size = 1, faces = [], spans = false, children }: {
    /** Which one it is, a day of the month, or a decade. Without it the card only takes its size or its room from here. */
    place?: number | string;
    /** `window`: a number nearly as large as the card, with a picture showing through it. `step`: the card is as large as its `size`. `tuck`: each card lies over the one before. `votes`: whoever chose it stands on top. `line`: the number before a card that is a line. `joined`: whoever is in this one and in the next stands between the two. */
    as?: 'window' | 'step' | 'tuck' | 'votes' | 'line' | 'joined';
    /** What shows through the number. */
    art?: string;
    /** A few words over a `window`, like which month, or under who is `joined`. Over a `window` they make room for themselves when they are wider than the number. */
    label?: string;
    /** Where the words over a `window` lead, when what begins there has a page of its own. */
    href?: string;
    /** How large the card is, where 1 is as large as any in this row. For `step` and `votes`. */
    size?: number;
    /** Who chose it. */
    faces?: Face[];
    /** As high as all the lines of a row that has several. */
    spans?: boolean;
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { follow, share } = useMotion(), here = useNearby(undefined, true), colours = useColours(() => here.near);
</script>

<div class="rank" data-as={as} data-spans={spans ? '' : undefined} {@attach here.watch} {@attach colours} {@attach as === 'tuck' && share('--near', () => here.near, 'push')} {@attach (as === 'step' || as === 'votes') && follow('--much', () => size, 'push', '')}>
  {#if as === 'window' && place !== undefined}<span class="number">{#if label}<span class="over">{#if href}<Link bare {label} {href} />{:else}<Text>{label}</Text>{/if}</span>{/if}<span class="cut"><Cutout as="number" text={String(place)} {art} aside={here.aside} /></span></span>{/if}
  {#if as === 'line' && place !== undefined}<span class="first"><Text role="title" counts>{place}</Text></span>{/if}
  {#if as === 'votes' && faces.length}<span class="votes"><Heads {faces} upright /></span>{/if}
  <div class="card">{@render children()}</div>
  {#if as === 'joined' && faces.length}<div class="between"><span class="thread"></span><Heads {faces} />{#if label}<span class="who"><Text role="small" lines={2}>{label}</Text></span>{/if}</div>{/if}
</div>

<style>
  .rank { --tall: var(--outer-card, var(--size-card)); --much: 1; --near: 0; position: relative; }
  .card { min-width: 0; }
  [data-spans] { grid-row: 1 / -1; align-self: center; }

  /* The number stands behind its card, on the foot of its picture, whatever is said under that. by hand: as high as leaves the card the taller of the two */
  [data-as='window'] { display: flex; align-items: start; }
  .number { display: grid; align-content: end; height: var(--tall); gap: var(--space-nest); justify-items: start; }
  /* Words wider than the number make room for themselves, so the card never covers them. The number stays behind the card. */
  .over { margin-inline-end: calc(var(--space-gap) + var(--space-nest)); white-space: nowrap; }
  .cut { display: block; justify-self: end; height: calc(var(--tall) * 0.72); } /* by hand: as said above */
  /* A card without a picture is as thin as any, so here the page stands under it, or the number would shine through. */
  [data-as='window'] > .number + .card { --outer-under: var(--canvas); position: relative; margin-inline-start: calc(-1 * var(--space-gap)); }

  [data-as='step'] > .card, [data-as='votes'] > .card { --outer-card: calc(var(--tall) * var(--much)); }

  /* What is after it moves out of the way of the one pointed at, so that one never moves under the hand. by hand: under half of each is covered */
  [data-as='tuck'] { margin-inline-end: calc((1 - var(--near)) * -0.3 * var(--tall)); }
  [data-as='tuck']:last-child { margin-inline-end: 0; }

  [data-as='votes'] { display: grid; justify-items: center; gap: var(--space-nest); }

  /* A thread runs from one card to the next, through whoever joins them. It takes the place of the gap after it. */
  [data-as='joined'] { display: flex; margin-inline-end: calc(-1 * var(--space-gap)); }
  .between { position: relative; display: grid; align-content: center; justify-items: center; height: var(--tall); width: var(--width-least); }
  .thread { position: absolute; inset: calc((100% - var(--size-thread)) / 2) 0 auto; height: var(--size-thread); background: linear-gradient(to right, var(--ink), var(--fill-ahead) calc(100% * 0.25), var(--fill-ahead) calc(100% * 0.75), var(--ink)); } /* by hand: brightest where it leaves a card */
  .who { position: absolute; top: calc((100% + var(--size-control)) / 2 + var(--space-nest)); inset-inline: var(--space-tight); text-align: center; }
  [data-as='line'] { display: flex; align-items: center; gap: var(--space-nest); width: min(var(--size-panel), var(--width-page)); }
  [data-as='line'] > .card { flex: 1; }
  .first { flex: none; min-width: var(--size-icon-large); text-align: end; }
</style>
