<!--
  A picture to press, as big as what it stands in, for a chart whose marks are things to do. It answers a hand like any picture.
  Whatever is not the one is under the shade, and the chosen one has the ink's line round it, as in every chart.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useAnswer } from '../materials/answer.svelte';
  let { art, label, on = false, back = false, pressed, disabled = false, onclick, children }: {
    art?: string;
    /** What it is and what a press does, for a screen reader. */
    label: string;
    /** It is the chosen one: the ink's line goes round it. */
    on?: boolean;
    /** Another one counts, or it cannot be had: it goes under the shade. */
    back?: boolean;
    /** On or off, for one that switches. */
    pressed?: boolean;
    disabled?: boolean;
    onclick?: () => void;
    /** What lies on the picture: a few words, or what covers a part of it. Nothing that can be pressed. */
    children?: Snippet;
  } = $props();
  const answer = useAnswer(() => !disabled && !!onclick, () => false);
</script>

<button class="shot" class:on class:back type="button" data-corner aria-label={label} aria-pressed={pressed} {disabled} {onclick} {@attach answer.watch}>
  {#if art}<img src={art} alt="" draggable="false" />{/if}{@render children?.()}<span class="tint" data-tint data-answer={answer.steps}></span>
</button>

<style>
  .shot { --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: relative; display: block; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; overflow: clip; cursor: pointer; pointer-events: auto; }
  .shot:disabled { cursor: default; }
  /* Until its picture is there, the shape of one. */
  .shot::before { content: ''; position: absolute; inset: 0; background: var(--fill-quiet); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .tint { position: absolute; inset: 0; pointer-events: none; }
  .shot::after { content: ''; position: absolute; inset: 0; background: transparent; pointer-events: none; transition: background var(--motion); }
  .back::after { background: var(--fill-shade); }
  .on { outline: var(--size-line) solid var(--ink); outline-offset: calc(-1 * var(--size-line)); }
</style>
