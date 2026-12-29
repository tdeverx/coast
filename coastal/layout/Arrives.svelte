<!--
  What is in it and says `data-arrives` comes slowly, one after the other. It starts a moment after what it stands in,
  so it arrives in its own time and not in that of the side it is in.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  let { waits = false, name, children }: {
    /** What `Side` can glide to by. */
    name?: string;
    /** Only made once it is about to be seen, so the glass of what is far down costs nothing until then. False again makes it at once, for when something is on its way there. */
    waits?: boolean;
    children: Snippet;
  } = $props();
  const { focus } = useMotion(), link = useLink();
  let near = $state(false), there = $state(false);
  const made = $derived(near || !waits);
  $effect(() => { if (!made) return; near = true; let before = false; return link.run(() => { if (before) there = true; before = !before; return !there; }); });
</script>

{#if made}<div class="arrives" data-part={name} {@attach focus(() => there, 'refocus', { rows: true })}>{@render children()}</div>{:else}<div class="room" data-part={name} {@attach (node) => nearScreen(node, (is) => { if (is) near = true; })}></div>{/if}

<style>
  .arrives { opacity: 0; visibility: hidden; }
  /* About as high as what will stand there. */
  .room { height: var(--height-rows); }
</style>
