<!--
  A strip of material along one edge of the screen, clear on the inside and strongest at the edge.
  Along the top or the foot it covers one control's strip, or as much as stands on it. Along a side it covers the column that stands there.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import Material from '../materials/liquid-glass/Material.svelte';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { useAside } from './aside.svelte';
  import { drawn, fade as fading } from '../materials/materials';
  let { at, shown = true, rail, by = 'slide', shade = false, above = false, stands = 0, art, falloff }: {
    at: 'top' | 'right' | 'bottom' | 'left';
    /** Brings it in, and out again. */
    shown?: boolean;
    /** For a side that has a `Rail`: while it is closed a sliver stays, and that widens into the whole. Says whether the rail is there. */
    rail?: boolean;
    /** Slides with a side that slides, or deepens where it is, for words that come into focus on it. The two are then one movement. */
    by?: 'slide' | 'focus';
    /** Darkens along with the blur, for text to stand on. */
    shade?: boolean;
    /** For what stands above the player, along the bottom. */
    above?: boolean;
    /** How high what stands on it is, in px, when that can be more than one control. */
    stands?: number;
    /** A picture that comes up out of the edge, under the blur. */
    art?: string;
    /** The side its opacity falls off to, on the curve of the blur, for a strip that ends in the middle of the screen. It runs that much wider there, so what stands on it keeps the full blur. */
    falloff?: 'top' | 'right' | 'bottom' | 'left';
  } = $props();
  const { slide, deepen, follow, share: part } = useMotion(), aside = useAside();
  /** Behind a side it goes along with the finger that pushes that away. */
  const here = $derived(shown && (at === 'right' ? 1 - aside.held : true));
  /** All of it, or only the sliver. */
  const whole = $derived(rail === undefined ? true : here);
  let share = $state(untrack(() => (by === 'focus' && !shown ? 0 : 1)));
  // Leaving, it keeps its picture until it is out of sight.
  let last = $state.raw<string>();
  $effect.pre(() => { if (shown) last = art; });
</script>

<div class="edge" class:above data-at={at} data-by={by} data-falloff={falloff} data-lg-live={rail === undefined ? undefined : ''} aria-hidden="true" {@attach by === 'focus' ? deepen(() => shown, (now) => (share = now)) : slide(() => rail || here, 'push')} {@attach part('--whole', () => whole)} {@attach follow('--stands', () => stands)}>
  <!-- Under the blur, so the glass softens it like anything else it sees. -->
  <div class="art" style:mask-image={fading(at, 'var(--canvas)')}><Swap id={last} what={last} by="fade">{#snippet children(picture)}<img src={picture} alt="" />{/snippet}</Swap></div>
  <Material class="coastal-edge" options={drawn('blur', at, falloff, undefined, share)}>
    {#if shade}<div class="dark"><Shade edge={at} /></div>{#if at === 'left' || at === 'right'}<div class="dark throughout"><Shade /></div>{/if}{/if}
  </Material>
</div>

<style>
  .edge { --stands: 0px; --here: 1; --whole: 1; --wide: calc(var(--reach-blur) + var(--whole) * (var(--reach-side) - var(--reach-blur)) + var(--space-section)); --most: calc(var(--reach-blur) + var(--stands)); position: absolute; inset: 0; pointer-events: none; visibility: hidden; }
  /* It goes on past the screen as far as everything else that a blur has to see there, so it never ends in sight, also when the spring lands. */
  [data-at='top'] { inset-block: calc(-1 * var(--space-section)) auto; height: calc(var(--most) + var(--space-section)); translate: 0 -100%; }
  [data-at='bottom'] { inset-block: auto calc(-1 * var(--space-section)); height: calc(var(--most) + var(--space-section)); translate: 0 100%; }
  .above[data-at='bottom'] { height: calc(var(--most) + var(--height-row) + var(--space-gap) + var(--space-section)); }
  [data-at='right'] { inset-inline: auto calc(-1 * var(--space-section)); width: var(--wide); translate: 100%; }
  [data-at='left'] { inset-inline: calc(-1 * var(--space-section)) auto; width: calc(var(--reach-side) + var(--space-section)); translate: -100%; }
  [data-falloff='left'] { left: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='right'] { right: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='top'] { top: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='bottom'] { bottom: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  /* Away, there is none of it: its picture is in sight by itself, so hiding what it stands in does not hide it. */
  .edge[data-by='focus'] { --here: 0; translate: none; }
  .art, .dark { position: absolute; inset: 0; opacity: var(--here); }
  /* On a phone the column is the whole screen, so there are words where the shade has only just begun: there it is dark all over, and wider than that not at all. */
  .throughout { width: clamp(0px, (var(--reach-side) - 100vw) * 1000, 100%); }
  /* Only as far as the screen goes, so it stands in sight as a whole. */
  [data-at='bottom'] > .art { bottom: var(--space-section); }
  [data-at='top'] > .art { top: var(--space-section); }
  /* It shows through the dark, so words can be read on any picture. */
  img { opacity: var(--opacity-shade); display: block; width: 100%; height: 100%; object-fit: cover; }
  .edge > :global(.coastal-edge) { width: 100%; height: 100%; }
</style>
