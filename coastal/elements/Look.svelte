<!--
  How a picture answers and says that it is picked, whatever its shape. Pointed at, a sheet of glass eases in over it while the others beside it step back, and one in black and white shows its colours. Held down, the glass gets stronger. Picked, it frosts over and holds a tick.
  A `Card` stands its picture in one. So does anything smaller, so a face in a list and a poster on a page are one family.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useColours } from '../materials/colours.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import Icon from './Icon.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import Title from './Title.svelte';
  let { shape = 'poster', small = false, large = false, across = false, beside = false, near = false, held = false, picked, aside = false, inside = false, name, logo, line, raised = false, clears = false, hushed, onroom, onclear, children }: {
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** It stands in a line. There it only steps back, and the line itself answers: the rim of the glass would be most of the picture. */
    small?: boolean;
    /** As large as a panel. The name in its foot is a title there, and the line under it always stays. */
    large?: boolean;
    /** As wide as what it stands in. */
    across?: boolean;
    /** A panel of messages stands beside the name in the foot. */
    beside?: boolean;
    /** Pointed at, or reached by keyboard. */
    near?: boolean;
    held?: boolean;
    /** Whether it is one of those picked. Leave it out while nothing is being picked. */
    picked?: boolean;
    /** Another one beside it is pointed at, so this one steps back. */
    aside?: boolean;
    /** Its name stands in the foot of the picture, over any glass. The line under it comes up when it is pointed at. */
    inside?: boolean;
    name?: string;
    /** Its name as a picture, for a large one. */
    logo?: string;
    line?: string;
    /** What is in the foot of a large one stands above a button there. */
    raised?: boolean;
    /** Something comes up in its middle once it is pointed at, so the letter, name or icon that stands there without a picture makes way. */
    clears?: boolean;
    /** What is in the foot steps aside, with its dark. Leave it out for one that never does. */
    hushed?: boolean;
    /** How much of a large one is free above what is in its foot, in px. */
    onroom?: (px: number) => void;
    /** The glass over it has gone, the last of it too. */
    onclear?: () => void;
    /** The picture: a `Media`. */
    children: Snippet;
  } = $props();
  const { share, focus, fade } = useMotion(), colours = useColours(() => near && !small);
  const quiets = $derived(hushed !== undefined);
  /** The glass is made while there is nothing to see of it yet, and then it comes. */
  const wants = $derived(!small && (near || !!picked));
  let made = $state(false), here = $state(false), much = $state(0), frosts = $state(0), gives = $state(0);
  /** Seen at nothing once, so there is something to come from. Set at the same time as it is made, all of it would be there at once. */
  let ready = false;
  $effect(() => { if (!wants) here = false; else if (ready) here = true; else made = true; });
  const still = () => untrack(() => { ready = here = wants; made = wants; if (!wants) onclear?.(); });
  const measure: Attachment<HTMLElement> = (node) => resized(() => onroom?.(node.offsetTop), node);
  const round = $derived(shape === 'circle'), corner = $derived(round ? undefined : '');
</script>

<span class="look" class:small class:round class:clears class:across data-lg-capture-edge>
  <!-- Only on what uses it, not on the whole of it: the glass and the words in it would be worked out again with every step. -->
  <span class="face" {@attach colours} {@attach clears && share('--near', () => near, 'carry', { little: true })}>
    {@render children()}
    <!-- On the dark itself, not on the whole picture: all others on a page step back at once, and each step would have everything in them worked out again. -->
    <span class="over dim" data-corner={corner} {@attach share('--held', () => held, 'carry', { little: true })} {@attach share('--aside', () => aside || picked === false, 'refocus', { little: true })}></span>
    {#if inside && !small}<span class="over" class:quiets data-corner={corner} {@attach quiets && fade(() => !hushed, 'refocus')}><Shade edge="bottom" words /></span>{/if}
  </span>
  {#if made}
    <span class="over sheet" {@attach share('--frosts', () => !!picked, 'refocus', { little: true, hear: (now) => { frosts = now; } })} {@attach share('--gives', () => held, 'carry', { little: true, hear: (now) => { gives = now; } })} {@attach share('--here', () => here, 'refocus', { little: true, hear: (now) => { much = now; }, gone: still })}><Surface material="clear" {frosts} {gives} lit shape={round ? 'round' : 'corner'} size="panel" {much}><span class="high"></span></Surface></span>
  {/if}
  {#if inside && !small}
    {#snippet foot()}<span class="foot" class:large class:beside class:raised class:quiets {@attach quiets && focus(() => !hushed)} {@attach large && onroom ? measure : undefined}>{#if large}<Title name={name ?? ''} {logo} as="h3" />{:else}<Text lines={1}>{name}</Text>{/if}{#if line && large}<Text quiet lines={1}>{line}</Text>{:else if line}<span class="more" {@attach share('--near', () => near, 'carry', { little: true })}><Text role="small" quiet lines={1}>{line}</Text></span>{/if}</span>{/snippet}
    <!-- What glows round a logo ends where the picture does. -->
    <Plane>{#if large}<span class="over" data-corner={corner}>{@render foot()}</span>{:else}{@render foot()}{/if}</Plane>
  {/if}
  {#if !small}<span class="over tick" {@attach focus(() => !!picked, 'refocus')}><Icon name="check" size="large" /></span>{/if}
</span>

<style>
  .look { --corner: var(--outer-corner, var(--radius)); --side: var(--outer-card, var(--size-card)); position: relative; display: block; width: max-content; flex: none; }
  .look { --tall: var(--side); }
  .across { width: 100%; }
  .small { --side: var(--outer-height, var(--size-control)); }
  .face, .more { --near: 0; }
  .face { position: relative; display: block; }
  .clears :global(.media > :not(img)) { --stays: color-mix(in srgb, var(--canvas) calc((1 - var(--near)) * 100%), transparent); mask-image: linear-gradient(var(--stays), var(--stays)); }
  .over { position: absolute; inset: 0; pointer-events: none; overflow: clip; }
  .round .over { border-radius: var(--radius-round); }
  .dim { --held: 0; --aside: 0; background: color-mix(in srgb, var(--canvas) var(--dark), transparent); --dark: max(var(--aside) * var(--opacity-shade), var(--held) * var(--opacity-shade) / 5, 0%); } /* by hand: held down, the glass over it answers, so only a touch of it */
  .small .dim { --dark: max(var(--aside) * var(--opacity-shade), var(--held) * var(--opacity-shade) / 2, 0%); } /* half the shade */

  .sheet { overflow: visible; }
  .sheet .high { display: block; height: calc(var(--tall) - 2 * var(--space-gap)); }
  .sheet :global(.coastal-surface) { pointer-events: none; }

  .foot { position: absolute; inset: auto var(--space-gap) var(--space-gap); pointer-events: none; }
  .quiets { opacity: 0; visibility: hidden; }
  .foot.large { display: grid; gap: var(--space-gap); }
  .foot.beside { right: calc(var(--size-panel) + 2 * var(--space-gap)); }
  .foot.raised { bottom: calc(var(--size-control) + 2 * var(--space-gap)); }
  .round .foot { inset-inline: calc(100% / 5); text-align: center; } /* by hand: where a circle is still wide enough for words */
  /* It comes up out of nothing: what is not there yet runs out softly, and is not cut off. by hand: the soft stretch is as long as the line is high */
  .more { display: block; height: calc(var(--near) * var(--space-gap)); }
  .more > :global(*) { mask-image: linear-gradient(var(--canvas) calc((2 * var(--near) - 1) * var(--space-gap)), transparent calc(2 * var(--near) * var(--space-gap))); }

  .tick { display: grid; place-items: center; opacity: 0; visibility: hidden; }
</style>
