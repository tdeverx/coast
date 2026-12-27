<!--
  A book on a shelf: its back until it is `open`, and then it turns and shows its cover. As thick as it is long.
  It answers like a `Card`, and the rest of its row steps back.
-->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { useNearby } from './nearby.svelte';
  import Text from './Text.svelte';
  let { name, line, art, thick = 0.5, high = 1, open = false, onclick, onpoint }: {
    name: string;
    line?: string;
    /** Its cover, a tall picture. */
    art: string;
    /** From 0 to 1. */
    thick?: number;
    /** Where 1 is as high as any card. */
    high?: number;
    open?: boolean;
    onclick?: () => void;
    /** The pointer or the keyboard comes to it, or leaves. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const { share, focus } = useMotion(), answer = useAnswer(() => true, () => false), here = useNearby(() => onpoint);
  const put = (node: HTMLElement) => { node.style.setProperty('--thick', String(thick)); node.style.setProperty('--much', String(high)); };
</script>

<div class="book" {@attach put} {@attach here.watch} {@attach share('--open', () => open, 'push')} {@attach share('--aside', () => here.aside, 'refocus')} {@attach share('--held', () => answer.steps > 2, 'carry')}>
  <div class="body">
    <span class="face cover" data-corner><img src={art} alt="" draggable="false" /><span class="fold"></span><span class="dim"></span></span>
    <span class="face back" data-corner><img src={art} alt="" draggable="false" /><span class="round"></span><span class="title"><Text lines={1}>{name}</Text></span><span class="dim"></span></span>
    <button class="hit" type="button" data-corner aria-label={[name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  <div class="words" {@attach focus(() => open, 'push')}><Text as="p" lines={1}>{name}</Text>{#if line}<Text as="p" role="small" quiet lines={1}>{line}</Text>{/if}</div>
</div>

<style>
  /* Books stand closer to each other than cards do. */
  .book:not(:last-child) { margin-inline-end: calc(-1 * var(--space-nest)); }
  .book { --open: 0; --aside: 0; --held: 0; --thick: 0.5; --much: 1; --tall: calc(var(--outer-card, var(--size-card)) * var(--much)); --deep: calc(var(--size-icon-large) + var(--thick) * var(--size-icon-large)); --wide: calc(var(--tall) * 2 / 3); display: grid; gap: var(--space-nest); } /* by hand: a poster, as in tokens.css */
  /* by hand: turned as far as it is, its back is a third as wide */
  .body { position: relative; height: var(--tall); width: calc(var(--deep) * (1 - 0.65 * var(--open)) + var(--wide) * var(--open)); perspective: calc(5 * var(--tall)); perspective-origin: center; }
  .face { --corner: var(--space-tight); --side: var(--deep); position: absolute; top: 0; height: 100%; overflow: hidden; backface-visibility: hidden; }
  /* Both hang on the same edge, and turn round it together. */
  .back { right: calc(var(--wide) * var(--open)); width: var(--deep); transform-origin: right; transform: rotateY(calc(var(--open) * -0.19turn)); } /* by hand: as said above */
  .cover { right: calc(var(--wide) * (var(--open) - 1)); width: var(--wide); transform-origin: left; transform: rotateY(calc(0.25turn - var(--open) * 0.23turn)); } /* by hand: never quite flat, so it stays a book */
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .round, .fold, .dim, .title { position: absolute; inset: 0; }
  /* A back is round, so it is dark on both sides. */
  .round { background: linear-gradient(to right, var(--fill-shade), transparent calc(100% * 0.35), transparent calc(100% * 0.65), var(--fill-shade)), color-mix(in srgb, var(--canvas) calc(100% * 0.3), transparent); } /* by hand: how round, and dark enough for its name */
  .fold { background: linear-gradient(to right, var(--fill-shade), transparent var(--space-nest)); }
  .dim { background: color-mix(in srgb, var(--canvas) calc(max(var(--aside) * 0.6, var(--held) * 0.3) * 100%), transparent); } /* by hand: the shade, as in Look */
  .title { display: flex; align-items: center; justify-content: center; margin-block: var(--space-gap); writing-mode: vertical-rl; }
  .hit { --corner: var(--space-tight); --side: var(--deep); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .words { width: 0; min-width: 100%; opacity: 0; visibility: hidden; }
</style>
