<!-- The cards of one letter, one decade or one length. What they have in common is cut out of a picture, as large as one of them, and begins the line. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Cutout from '../elements/Cutout.svelte';
  import Text from '../elements/Text.svelte';
  import { nearScreen } from '../materials/near';
  import { fit } from './fit';
  let { mark, label, says, many, coming, art, onend, children }: {
    /** A letter, a year or a number: at most five signs. Without it they begin the line themselves, like `Rank`s, which have a number each. */
    mark?: string;
    /** For a screen reader, where there is no mark. */
    label?: string;
    /** A word over it, like what the number counts. */
    says?: string;
    /** How many there are, which may be more than are here yet. */
    many: number;
    /** Those that belong here now and are still on their way. Each has its room already, that of a `Card` of this shape with its name and a line under it, so nothing under the group moves when they come. */
    coming?: { many: number; shape: 'poster' | 'wide' | 'square' | 'circle' };
    /** What shows through it. */
    art?: string;
    /** Its end comes near, so the next of them can be asked for. Without it while they are on their way, and it is asked again after. */
    onend?: () => void;
    /** The `Card`s, all of one shape. */
    children: Snippet;
  } = $props();
  // by hand: two signs are as wide as a card, three and up to five need to be lower
  const signs = $derived(mark?.length ?? 0), long = $derived(signs > 3 ? 'very' : signs > 2 ? 'more' : undefined);
  const last = (tell: () => void): Attachment<HTMLElement> => (node) => nearScreen(node, (near) => { if (near) tell(); });
</script>

<section aria-label={mark === undefined ? label : [mark, says].filter(Boolean).join(' ')}>
  <div class="cards" data-cards {@attach fit(mark !== undefined, '.mark')}>
    {#if mark !== undefined}<div class="mark">{#if says}<Text quiet>{says}</Text>{/if}<span class="cut" data-long={long}><Cutout as="number" text={mark} {art} /></span><Text role="small" quiet counts>{many}</Text></div>{/if}
    {@render children()}
    {#if coming}{#each { length: coming.many }, i (i)}<span class="place" data-shape={coming.shape} aria-hidden="true"></span>{/each}{/if}
  </div>
  {#if onend}<i {@attach last(onend)}></i>{/if}
</section>

<style>
  section { min-width: 0; }
  .cards { display: flex; flex-wrap: wrap; gap: var(--space-gap); }
  /* On the foot of the pictures beside it, whatever is said under those. by hand: as wide as a poster */
  .mark { --tall: var(--outer-card, var(--size-card)); display: grid; align-content: end; justify-items: start; gap: var(--space-nest); width: calc(var(--tall) * var(--shape-poster)); height: var(--tall); }
  .place { --tall: var(--outer-card, var(--size-card)); --wide: var(--shape-poster); display: block; padding-block-end: 1lh; font: var(--text-small); }
  .place::before { content: ''; display: block; width: calc(var(--tall) * var(--wide)); height: var(--tall); }
  .place::after { content: ''; display: block; height: 1lh; margin-block-start: var(--space-nest); font: var(--text-body); }
  .place[data-shape='wide'] { --wide: var(--shape-wide); }
  .place:is([data-shape='square'], [data-shape='circle']) { --wide: var(--shape-square); }
  /* Over a card that is as wide as the screen it is only as high as it is. */
  .cards:global([data-over]) .mark { height: auto; }
  .cut { display: block; height: calc(var(--tall) * 0.5); } /* by hand: so that what is written is as wide as the card */
  [data-long='more'] { height: calc(var(--tall) * 0.3); } /* by hand: the same */
  [data-long='very'] { height: calc(var(--tall) * 0.2); } /* by hand: the same */
</style>
