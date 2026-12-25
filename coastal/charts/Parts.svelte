<!-- All of something as one bar, cut into its parts. Each is as long as its share, and made of a picture of what it mostly was. -->
<script lang="ts">
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import type { Part } from './data';
  let { parts, on }: {
    /** In their order. One without a value takes no room. */
    parts: Part[];
    /** The chosen part. The others step back. */
    on?: number;
  } = $props();
  const { follow } = useMotion();
  const all = $derived(parts.reduce((sum, { value }) => sum + value, 0) || 1);
</script>

<span class="parts">{#each parts as part, i (part.name)}{#if part.value}
  <span class="part" class:back={on !== undefined && on !== i} class:on={on === i} data-corner data-i={i} {@attach follow('--of', () => part.value / all, 'push', '')}>
    <img src={part.art} alt="" draggable="false" /><Shade edge="bottom" />
    <!-- Only where its name has room. by hand: a part under an eighth has no room for its name -->
    {#if part.value / all > 0.12}<span class="name"><Text role="small" lines={1}>{part.name}</Text></span>{/if}
  </span>
{/if}{/each}</span>

<style>
  .parts { position: absolute; inset: 0; display: flex; gap: var(--space-tight); }
  /* by hand: a share of one as a per cent, since flex grows by whole numbers */
  .part { --of: 0; --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: relative; flex: calc(var(--of) * 100) 1 0; min-width: var(--space-gap); overflow: clip; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .name { position: absolute; inset: auto var(--space-nest) var(--space-nest); }
  .part::after { content: ''; position: absolute; inset: 0; background: transparent; transition: background var(--motion); }
  .back::after { background: var(--fill-shade); }
  .on { outline: var(--size-line) solid var(--ink); }
</style>
