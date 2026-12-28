<!-- A button at one end of the line of a bar, a jump back or on. It has no room until someone is at the line, and then the line makes some. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { shown, off = false, round = false, gone, children }: {
    shown: boolean;
    /** Something lies over it for now: it keeps its room and cannot be pressed. */
    off?: boolean;
    /** Its button is one of glass, which is seen as far as its edge. */
    round?: boolean;
    /** Hears when it is all the way in again. */
    gone?: () => void;
    /** A bare `Button`, without glass unless it is `round`. */
    children: Snippet;
  } = $props();
  const { share, focus } = useMotion();
</script>

<div class="jump" class:round inert={!shown || off} {@attach share('--near', () => shown, 'push', { gone })}><div class="in" {@attach focus(() => shown && !(off && !round), 'push')}>{@render children()}</div></div>

<style>
  /* Nothing at rest, so the line has their room. As high as the pill, so a pointer gets there from the line whichever way it goes. */
  /* The bar says how far apart things are: `--sign` is what a button of only a sign still needs beside it for that. */
  .jump { --near: 0; --side: var(--sign, 0px); flex: none; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-self: stretch; width: calc(max(0, var(--near)) * var(--size-control)); margin-block: calc(-1 * var(--space-nest)); margin-inline: calc(max(0, var(--near)) * var(--side)); pointer-events: auto; }
  .round { --side: calc(var(--between, var(--space-gap)) / 2); }
  .in { opacity: 0; visibility: hidden; }
</style>
