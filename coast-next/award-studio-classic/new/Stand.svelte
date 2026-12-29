<!--
  Concept piece, not in the kit: the lab's own stage, with weight, light and sparkle, over all of the room it is given.
  Beside an open side it is as wide as what is left, so the camera steps back as in the lab. It takes that size at once and then only moves along.
  While the award is given to someone it stands on the kit's `Stage` instead: `lend` moves it there, and `back` returns it. So there is only ever one of it.
-->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { live, type AwardView, type Face, type Look } from '../../../renderers/awards/index.js';
  import AwardStage from '../../../src/routes/(classic)/ui-preview/awards/AwardStage.svelte';
  let { small, open, look, onready, onside, maps = $bindable(), processing = $bindable(), ...rest }: Omit<ComponentProps<typeof AwardStage>, 'extend' | 'onready'> & { /** Above its options, in a part of the screen. */ small: boolean; /** The side stands beside it. */ open: boolean; /** How it is lit. */ look: Look; /** It is there to be seen. */ onready?: () => void; /** Turned over by hand, to this side. */ onside?: (side: Face) => void } = $props();
  let stage = $state<ReturnType<typeof AwardStage>>(), place: HTMLElement, view = $state.raw<AwardView>(), host: HTMLElement | undefined, home: HTMLElement | undefined;
  $effect(() => view?.live?.setLook(look));
  $effect(() => { if (view?.live) view.live.onside = (at) => onside?.(at ? 'back' : 'front'); });
  export const reset = () => stage?.reset();
  export const flip = () => stage?.flip();
  export const burst = () => view?.live?.burst();
  /** Goes to this element, as large as the screen, and is given there, starting with this picture. */
  export function lend(to: HTMLElement, art: HTMLCanvasElement, held: () => void) {
    if (!host || !view?.live) return false;
    home = host.parentElement!;
    // As on its stand: the glass of the side does not have to look at it, which would cost half the frames.
    host.dataset.lgIgnore = '';
    to.append(host);
    host.focus({ preventScroll: true });
    view.live.arrive(art, held);
    return true;
  }
  /** Flies back to where it stands. */
  export const back = (gone: () => void) => view?.live?.leave(() => place.getBoundingClientRect(), gone) ?? false;
  /** It is there, so it goes back into the page. */
  export function settle() {
    if (!host || !home) return;
    home.append(host);
    home = undefined;
    view?.live?.stay();
  }
</script>

<div class:small class:open data-lg-ignore bind:this={place}><AwardStage bind:this={stage} {...rest} extend={live} onready={(now, on) => { view = now; if (now) { host = on; onready?.(); } }} bind:maps bind:processing /></div>

<style>
  div { position: absolute; inset: 0; translate: calc(var(--beside, 0) * var(--width-side) / -2); }
  .open { right: var(--width-side); translate: calc((1 - var(--beside, 0)) * var(--width-side) / 2); }
  .small { translate: none; }
</style>
