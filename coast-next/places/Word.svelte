<!-- One word as large as how many said it. The one that is on is a window onto the artwork, and the others step back as cards do. By hand: a `Text` has one size for each role, and here the size is what it says. -->
<script lang="ts">
  import { pointed, put, useAnswer, useMotion } from './kit';
  let { word, much, art, on, onpoint }: { word: string; much: number; art: string; on: boolean; onpoint: () => void } = $props();
  const { share } = useMotion(), answer = useAnswer(() => true, () => false);
</script>
<button class="word" type="button" onclick={onpoint} onfocus={onpoint} {@attach put({ '--much': much })} {@attach (node) => { node.style.backgroundImage = `url('${art}')`; }} {@attach share('--on', () => on, 'refocus')} {@attach answer.watch} {@attach (node) => pointed(node, (is) => { if (is) onpoint(); })}>{word}</button>
<style>
  /* by hand: from a title to twice a hero, since here the size is what it says. Weight and tracking are the hero's */
  .word { --much: 1; --on: 0; padding: 0; border: 0; font: var(--text-hero); font-size: calc(var(--space-edge) + var(--much) * var(--size-card) * 0.36); letter-spacing: var(--tracking-tight); color: color-mix(in srgb, color-mix(in srgb, var(--ink) 40%, var(--canvas)) calc((1 - var(--on)) * 100% + var(--on) * 22%), transparent); background: center / cover no-repeat; background-clip: text; -webkit-background-clip: text; cursor: pointer; } /* by hand: back by the shade, and with as much light over the picture as a `Cutout` has */
</style>
