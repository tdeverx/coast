<!-- One line of a `Verse`. All of the ink while it is said, less of it the further away it is. A press goes there. -->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Text from './Text.svelte';
  let { text, away, onclick }: {
    text: string;
    /** How many lines it is from the one that is said now. */
    away: number;
    /** Go there. */
    onclick?: () => void;
  } = $props();
  const { follow, share } = useMotion(), answer = useAnswer(() => !!onclick, () => false);
  /** by hand: how much of the ink is left one line away, and how fast it gets less from there */
  const ink = $derived(away === 0 ? 1 : Math.max(0.12, 0.5 - 0.09 * (Math.abs(away) - 1)));
</script>

<button class="line" type="button" disabled={!onclick} aria-current={away === 0 || undefined} {onclick} {@attach answer.watch} {@attach follow('--ink-left', () => ink, 'refocus', '')} {@attach share('--near', () => answer.steps > 0, 'carry', { little: true })}><Text role="long">{text}</Text></button>

<style>
  .line { --ink-left: 1; --near: 0; --stays: color-mix(in srgb, var(--canvas) calc(max(var(--ink-left), var(--near) * 0.75) * 100%), transparent); display: block; width: 100%; margin: 0; padding: 0; border: 0; background: none; color: inherit; text-align: start; text-wrap: balance; pointer-events: auto; mask-image: linear-gradient(var(--stays), var(--stays)); } /* by hand: a line pointed at is nearly there */
  .line:enabled { cursor: pointer; }
</style>
