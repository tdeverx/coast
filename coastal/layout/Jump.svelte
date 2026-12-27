<!-- A button at one end of the line of a bar, a jump back or on. It has no room until someone is at the line, and then the line makes some. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { shown, children }: {
    shown: boolean;
    /** A bare `Button` without glass. */
    children: Snippet;
  } = $props();
  const { share, focus } = useMotion();
</script>

<div class="jump" inert={!shown} {@attach share('--near', () => shown, 'push')}><div class="in" {@attach focus(() => shown, 'push')}>{@render children()}</div></div>

<style>
  /* Nothing at rest, so the line has their room. As high as the pill, so a pointer gets there from the line whichever way it goes. */
  .jump { --near: 0; flex: none; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; align-self: stretch; width: calc(max(0, var(--near)) * var(--size-control)); margin-block: calc(-1 * var(--space-nest)); pointer-events: auto; }
  .in { opacity: 0; visibility: hidden; }
</style>
