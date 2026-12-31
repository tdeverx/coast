<!-- One theme in `Themes`: three rounds, each really made of one of its materials, over one picture that shows only through them. Far from the screen there is only the picture. -->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { nearScreen } from '../materials/near';
  import type { Finish, Slot, Theme } from '../materials/theme';
  import Themed from '../materials/Themed.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { name, theme, art, on = false, onpick }: {
    name: string;
    theme: Theme;
    /** What shows through the rounds. */
    art: string;
    /** It is the one in use. */
    on?: boolean;
    onpick: () => void;
  } = $props();
  const answer = useAnswer(() => true, () => false);
  let near = $state(false);
  /** A round is one material alone, whichever glass it is drawn with. What comes up under a hand does all that glass does, whatever is off elsewhere. */
  const only = (finish: Finish, slot: Slot): Theme => ({ primary: finish, secondary: finish, controls: finish, does: slot === 'controls' ? undefined : theme.does });
</script>

<!-- They are three and stay three: the secondary on top, the primary and what comes up under a finger below. -->
{#snippet round(slot: Slot)}
  <span class="round" data-slot={slot}>
    <span class="hole"><span class="whole"><Media size="fill" shape="square" {art} name="" /></span><span class="tint" data-tint></span></span>
    {#if near}<Themed theme={only(theme[slot], slot)}><Surface material={slot === 'secondary' ? 'glass' : 'clear'} shape="circle" /></Themed>{/if}
  </span>
{/snippet}

<div class="sample" {@attach (node) => nearScreen(node, (is) => { near = is; })}>
  <div class="rounds" data-answer={answer.steps || undefined}>
    <div class="pieces" aria-hidden="true">{@render round('secondary')}{@render round('primary')}{@render round('controls')}</div>
    <button data-hit type="button" role="radio" aria-checked={on} aria-label={name} onclick={onpick} {@attach answer.watch}></button>
  </div>
  <span class="name" data-ink={inkOf(Math.max(answer.steps, Number(on)))}><Text lines={1}>{name}</Text>{#if on}<Icon name="check" size="small" />{/if}</span>
</div>

<style>
  .sample { display: grid; gap: var(--space-nest); min-width: 0; }
  .rounds { position: relative; aspect-ratio: var(--shape-square); container-type: inline-size; }
  .pieces { position: absolute; inset: 0; pointer-events: none; }
  .pieces :global(*) { pointer-events: none; }
  /* by hand: each round is a little over half the width, so the three overlap in the middle and none touches the edge, where glass that lifts would be cut */
  .round { --wide: 0.52; --outer-height: calc(var(--wide) * 100cqw); position: absolute; left: calc(var(--x) * 100%); top: calc(var(--y) * 100%); width: var(--outer-height); height: var(--outer-height); display: grid; }
  .round > :global(*) { grid-area: 1 / 1; }
  /* by hand: one in the middle on top, two beside each other below, the whole of it in the middle of the square */
  [data-slot='secondary'] { --x: 0.24; --y: 0.05; }
  /* by hand: the same */
  [data-slot='primary'] { --x: 0.04; --y: 0.43; }
  /* by hand: the same */
  [data-slot='controls'] { --x: 0.44; --y: 0.43; }
  .hole { position: relative; overflow: hidden; border-radius: var(--radius-round); }
  /* The whole picture, as large as the square, seen through the round. */
  .whole { position: absolute; left: calc(-100% * var(--x) / var(--wide)); top: calc(-100% * var(--y) / var(--wide)); width: calc(100% / var(--wide)); height: calc(100% / var(--wide)); }
  .tint { position: absolute; inset: 0; }
  .name { display: flex; align-items: center; gap: var(--space-tight); min-width: 0; }
</style>
