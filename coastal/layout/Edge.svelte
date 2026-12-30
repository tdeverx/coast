<!--
  A strip of material along one edge of the screen, clear on the inside and strongest at the edge.
  Along the top or the foot it covers one control's strip, or as much as stands on it. Along a side it covers the column that stands there:
  the blur stays where it is and only gets stronger, while the dark slides in with the side.
-->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import { untrack } from 'svelte';
  import Material from '../materials/liquid-glass/Material.svelte';
  import Shade from '../materials/Shade.svelte';
  import Soft from '../materials/Soft.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { useAside } from './aside.svelte';
  import { blurs, drawn, fade as fading } from '../materials/materials';
  let { at, shown = true, rail, sliver: slight = false, by = 'slide', shade = false, above = false, within = false, stands = 0, art, falloff }: {
    at: 'top' | 'right' | 'bottom' | 'left';
    /** Brings it in, and out again. */
    shown?: boolean;
    /** For a side that has a `Rail`: while it is closed a sliver stays, and the rest comes to that. Says whether the rail is there. */
    rail?: boolean;
    /** Along the top or the foot: the very sliver a side with a `Rail` leaves while it is closed, turned to that edge. Its blur comes up over half of itself, and what scrolls away under it runs out into the page on the same curve, as in that `Rail`, whatever blur there is. */
    sliver?: boolean;
    /** Along the top or the foot: slides in, or deepens where it is, for words that come into focus on it. The two are then one movement. */
    by?: 'slide' | 'focus';
    /** Darkens along with the blur, for text to stand on. */
    shade?: boolean;
    /** For what stands above the player, along the bottom. */
    above?: boolean;
    /** It stands along the top or the foot of something smaller than the screen, like a strip or a panel. There it is as high as `stands` says and no wider than that, so a `falloff` runs out in it, over the room beside one control. */
    within?: boolean;
    /** How high what stands on it is, in px, when that can be more than one control. */
    stands?: number;
    /** A picture that comes up out of the edge, under the blur. */
    art?: string;
    /** The side its opacity falls off to, on the curve of the blur, for a strip that ends in the middle of the screen. It runs that much wider there, so what stands on it keeps the full blur. */
    falloff?: 'top' | 'right' | 'bottom' | 'left';
  } = $props();
  const { slide, deepen, follow, share: part } = useMotion(), aside = useAside(), side = $derived(at === 'left' || at === 'right');
  /** Behind a side it goes along with the finger that pushes that away. */
  const here = $derived(shown && (at === 'right' ? 1 - aside.held : true));
  /** How much of the blur there is, and of the sliver. */
  let share = $state(untrack(() => ((side || by === 'focus') && !shown ? 0 : 1))), railed = $state(untrack(() => Number(!!rail)));
  /** The dark carries these itself: glass reads what stands in it anew when that is written to, not when something around it is. */
  const whole = () => part('--whole', () => here, 'push');
  /** How far it goes on past the screen, in px. */
  let over = $state(0), deep = $state(0), high = $state(0), beside = $state(0);
  const measure = (node: HTMLElement) => resized(() => { over = parseFloat(getComputedStyle(node).getPropertyValue('--space-section')) || 0; deep = sliver?.clientWidth ?? 0; high = node.offsetHeight - over; beside = within && falloff ? parseFloat(getComputedStyle(node).paddingInlineStart) || 0 : 0; }, node);
  let sliver = $state<HTMLElement>();
  /** Closed, it is no wider than the sliver, so no more than that is drawn. */
  const closed = $derived(rail !== undefined && !share && !here);
  // Leaving, it keeps its picture until it is out of sight.
  let last = $state.raw<string>();
  $effect.pre(() => { if (shown) last = art; });
</script>

<div class="edge" class:above data-at={at} data-by={by} data-falloff={within ? undefined : falloff} data-within={within || undefined} data-closed={closed || undefined} data-here={(side && (share > 0 || railed > 0)) || undefined} data-lg-live={rail === undefined ? undefined : ''} aria-hidden="true" {@attach measure} {@attach side ? part('--whole', () => here, 'push', { hear: (now) => (share = Math.min(1, Math.max(0, now))) }) : by === 'focus' ? deepen(() => shown, (now) => (share = now)) : slide(() => here, 'push')} {@attach side && part('--rail', () => !!rail, 'push', { hear: (now) => (railed = Math.min(1, Math.max(0, now))) })} {@attach follow('--stands', () => stands)}>
  <!-- Under the blur, so the glass softens it like anything else it sees. -->
  <div class="art" style:mask-image={fading(at, 'var(--canvas)')}><Swap id={last} what={last} by="fade">{#snippet children(picture)}<img data-cover {@attach unbroken} src={picture} alt="" />{/snippet}</Swap></div>
  {#snippet dark()}
    {#if side && shade && blurs.none}
      <!-- With no blur the words have only this to stand on, so it runs out beside the column and is all there under it. -->
      <div class="dim alone" {@attach whole()}><div class="dark begins"><Shade edge={at} /></div><div class="dark column"><Shade /></div><div class="dark past"><Shade /></div><div class="dark throughout"><Shade /><Shade /></div></div>
    {:else if side && shade}
      <div class="dim" {@attach whole()}><div class="dark"><Shade edge={at} /></div><div class="dark past"><Shade /></div><div class="dark throughout"><Shade /><Shade /></div></div>
    {:else if shade && above && blurs.none}
      <!-- The words stand well over the foot here, where the dark has only begun. Without a blur it is all there from where they begin, and twice, as beside a column on a phone. -->
      <div class="dark lead"><Shade edge={at} /><Shade edge={at} /></div><div class="dark under"><Shade /><Shade /></div>
    {:else if shade || slight}<div class="dark"><Shade edge={at} solid={slight} /></div><div class="dark past"><Shade solid={slight} /></div>{/if}
  {/snippet}
  {#if blurs.none}
    <!-- Nothing here for the glass to draw. A sliver has no dark of its own to fall back on, so it gets one, and hands over to that of the side. -->
    {#if rail !== undefined}<div class="sliver"><div class="dark"><Shade edge={at} /></div><div class="dark past"><Shade /></div></div>{/if}
    {@render dark()}
  {:else if !blurs.progressive}
    <!-- What would run out in the middle of the screen is not blurred at all: what scrolls away there fades by itself. -->
    {#if !falloff}
      {#if rail !== undefined && railed > 0 && share < 1}<div class="sliver"><div class="ground"><Soft edge={at} /></div></div>{/if}
      {#if share > 0}<div class="ground" class:strip={side}><Soft edge={at} /></div>{/if}
    {/if}
    {@render dark()}
  {:else}<Material class="coastal-edge" options={drawn('blur', at, falloff, undefined, slight ? 0 : share, { over, sliver: slight ? [high, share] : rail === undefined ? undefined : [deep, railed], fall: beside ? beside / (stands + over) : 1 })}>{@render dark()}</Material>{/if}
  {#if rail !== undefined}<div class="deep" bind:this={sliver}></div>{/if}
</div>

<style>
  .edge { --stands: 0px; --here: 1; --whole: 1; --rail: 0; --wide: calc(var(--reach-side) + var(--space-section)); --most: calc(var(--reach-blur) + var(--stands)); position: absolute; inset: 0; pointer-events: none; visibility: hidden; }
  /* It goes on past the screen as far as everything else that a blur has to see there, so it never ends in sight, also when the spring lands. */
  [data-at='top'] { inset-block: calc(-1 * var(--space-section)) auto; height: calc(var(--most) + var(--space-section)); translate: 0 -100%; }
  [data-at='bottom'] { inset-block: auto calc(-1 * var(--space-section)); height: calc(var(--most) + var(--space-section)); translate: 0 100%; }
  .above[data-at='bottom'] { height: calc(var(--most) + var(--height-row) + var(--space-gap) + var(--space-section)); }
  .edge[data-within] { --most: var(--stands); padding-inline-start: calc(var(--space-edge) + var(--space-gap)); box-sizing: border-box; }
  [data-at='right'] { inset-inline: auto calc(-1 * var(--space-section)); width: var(--wide); }
  [data-at='left'] { inset-inline: calc(-1 * var(--space-section)) auto; width: var(--wide); }
  [data-here] { visibility: visible; }
  [data-closed] { width: calc(var(--reach-blur) + var(--space-section)); }
  .deep { position: absolute; width: var(--reach-blur); height: 0; }
  /* The dark comes in with the side. A sliver has none. */
  .dim { position: absolute; inset-block: 0; width: var(--wide); }
  .sliver { --here: calc(var(--rail) * (1 - var(--whole))); position: absolute; inset-block: 0; width: calc(var(--reach-blur) + var(--space-section)); }
  [data-at='right'] .sliver { right: 0; }
  [data-at='left'] .sliver { left: 0; }
  [data-at='right'] .dim { right: 0; translate: calc((1 - var(--whole)) * 100%); }
  [data-at='left'] .dim { left: 0; translate: calc((var(--whole) - 1) * 100%); }
  [data-falloff='left'] { left: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='right'] { right: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='top'] { top: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='bottom'] { bottom: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  /* Away, there is none of it: its picture is in sight by itself, so hiding what it stands in does not hide it. */
  .edge[data-by='focus'] { --here: 0; translate: none; }
  .art, .dark, .ground { position: absolute; inset: 0; }
  .art, .dark { opacity: var(--here); }
  .strip { --here: var(--whole); }
  /* On the blur itself: one sees nothing past what is see-through around it. */
  .ground > :global(.soft) { opacity: var(--here); }
  /* It begins further out into the page, so it is never seen to begin. */
  .alone { --runs: calc(var(--width-half) + var(--reach-blur)); width: calc(var(--wide) + var(--width-half)); }
  .alone .begins { width: var(--runs); }
  [data-at='right'] .alone .begins { right: auto; }
  [data-at='left'] .alone .begins { left: auto; }
  [data-at='right'] .alone .column { left: var(--runs); }
  [data-at='left'] .alone .column { right: var(--runs); }
  /* On a phone the column is the whole screen, so there are words where the shade has only just begun: there it is dark all over, and wider than that not at all.
     Twice, as the words of the page lie right under those of the side there, and one is not enough to read past them. */
  .edge .throughout { inset: 0 auto 0 0; width: clamp(0px, (var(--reach-side) - 100vw) * 1000, 100%); }
  /* Even as it is, its end would be seen crossing the screen. So it comes up where it stands. */
  .dim .throughout { --here: var(--whole); translate: calc((var(--whole) - 1) * 100%); }
  [data-at='left'] .dim .throughout { translate: calc((1 - var(--whole)) * 100%); }
  /* Only as far as the screen goes, so all of its curve is in sight, whatever its size. Past that it stays as strong as it is at the edge. */
  [data-at='bottom'] :is(.art, .dark, .ground) { bottom: var(--space-section); }
  [data-at='top'] :is(.art, .dark, .ground) { top: var(--space-section); }
  [data-at='right'] :is(.dark, .ground) { right: var(--space-section); }
  [data-at='left'] :is(.dark, .ground) { left: var(--space-section); }
  [data-at='bottom'] .past { inset: calc(100% - var(--space-section)) 0 0; }
  .lead { height: var(--reach-blur); }
  [data-at='bottom'] .dark.lead { bottom: auto; }
  [data-at='bottom'] .dark.under { inset: var(--reach-blur) 0 0; }
  [data-at='top'] .past { inset: 0 0 calc(100% - var(--space-section)); }
  [data-at='right'] .past { inset: 0 0 0 calc(100% - var(--space-section)); }
  [data-at='left'] .past { inset: 0 calc(100% - var(--space-section)) 0 0; }
  /* It shows through the dark, so words can be read on any picture. */
  img { opacity: var(--opacity-shade); }
  .edge > :global(.coastal-edge) { width: 100%; height: 100%; }
  .edge[data-within] > :global(.coastal-edge) { position: absolute; inset: 0; }
</style>
