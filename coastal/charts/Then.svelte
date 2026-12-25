<!--
  What someone watched, from lately to long ago, going out of focus as it gets older. Press one further back and it comes
  to the front, into focus, and the others move round behind it.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import Fade from '../materials/Fade.svelte';
  import type { Past } from './data';
  import Shot from './Shot.svelte';
  let { things, at = $bindable(0), onpress }: {
    /** The latest first. */
    things: Past[];
    /** Which one stands in front, counted from 0. */
    at?: number;
    /** The one in front was pressed. */
    onpress?: (at: number) => void;
  } = $props();
  const { follow } = useMotion();
  /** The one in front is all there. What stands behind it runs out over the other half. */
  let wide = $state(0);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { wide = node.clientWidth; }, node);
  const slot = (i: number) => (i - at + things.length) % things.length;
</script>

<span class="then" {@attach measure}>
  <Fade edge="right" blurs late stands={wide / 2}>
    {#each things as thing, i (thing.id)}
      <span class="one" {@attach follow('--slot', () => slot(i), 'push', '')}><Shot art={thing.art} pressed={at === i} label={`${thing.when}: ${thing.name}`} onclick={() => (at === i ? onpress?.(i) : (at = i))} /></span>
    {/each}
  </Fade>
</span>

<style>
  .then { position: absolute; inset: 0; }
  .one { --slot: 0; position: absolute; inset: 0 auto 0 0; display: block; height: 100%; aspect-ratio: var(--shape-wide); translate: calc(var(--slot) * (100% + var(--space-nest))); }
</style>
