<!-- A tug of war between two people: a few things by name, each cut out of a picture of its own and pulled over to whoever likes it more. In the middle it is theirs together. -->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { screen } from '../tokens/screen';
  import Avatar from './Avatar.svelte';
  import Cutout from './Cutout.svelte';
  import type { Face } from './note';
  let { left, right, all, label, near = $bindable(), onpick }: {
    /** Who pulls to the left. */
    left: Face;
    /** And who to the right. */
    right: Face;
    /** From top to bottom. `lean` is how far it is pulled: -1 is all the way to the left, 1 all the way to the right, and 0 is the middle. */
    all: { id: string; name: string; lean: number; art?: string }[];
    /** For a screen reader. */
    label: string;
    /** The one that is pointed at. The others step back. */
    near?: string;
    /** Opens what one of them names. */
    onpick: (id: string) => void;
  } = $props();
  const { follow } = useMotion();
  /** They begin in the middle and are pulled from there. */
  let pulled = $state(false);
  $effect(() => { const wait = setTimeout(() => { pulled = true; }); return () => clearTimeout(wait); });
  const at = (lean: number) => (pulled ? (Math.max(-1, Math.min(1, lean)) + 1) / 2 : 0.5);
</script>

<div class="tug">
  <div class="ends"><Avatar {...left} /><Avatar {...right} /></div>
  <div class="all" role="group" aria-label={label}>
    {#each all as { id, name, lean, art } (id)}
      <div class="one" {@attach follow('--at', () => at(lean), 'carry', '')} {@attach (node) => pointed(node, (is) => { if (is) near = id; else if (near === id) near = undefined; })}><Cutout large={!screen.phone} text={name} {art} aside={near !== undefined && near !== id} onclick={() => onpick(id)} /></div>
    {/each}
  </div>
</div>

<style>
  .tug, .all { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .all { gap: var(--space-nest); }
  .ends { display: flex; justify-content: space-between; }
  /* Its own place in what is left of the line: all the way over, it ends where the page does. */
  .one { --at: 0.5; position: relative; width: max-content; max-width: 100%; left: calc(var(--at) * 100%); translate: calc(var(--at) * -100%); }
</style>
