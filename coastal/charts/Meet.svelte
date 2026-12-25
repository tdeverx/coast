<!-- Two people, subject by subject, on a picture of each. What lies between them they do not share, so it is dark. -->
<script lang="ts">
  import Avatar from '../elements/Avatar.svelte';
  import type { Face } from '../elements/note';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import type { Share } from './data';
  let { shares, a, b, on }: {
    shares: Share[];
    /** The two of them. */
    a: Face;
    b: Face;
    on?: number;
  } = $props();
  const { follow } = useMotion();
</script>

<span class="meet">{#each shares as share, i (share.name)}<span class="line" class:back={on !== undefined && on !== i} data-i={i} data-corner {@attach follow('--a', () => share.a / 100, 'push', '')} {@attach follow('--b', () => share.b / 100, 'push', '')}>
  <img src={share.art} alt="" draggable="false" /><Shade edge="left" /><span class="between"></span>
  <span class="name"><Text>{share.name}</Text></span>
  <span class="face b"><Avatar name={b.name} art={b.art} size="fill" /></span><span class="face a"><Avatar name={a.name} art={a.art} size="fill" /></span>
</span>{/each}</span>

<style>
  .meet { position: absolute; inset: 0; display: grid; grid-auto-rows: minmax(0, 1fr); gap: var(--space-tight); }
  /* A face never hangs over an end. */
  .line { --a: 0; --b: 0; --face: calc(var(--size-control) - 2 * var(--space-nest)); --room: calc(100% - var(--face) - 2 * var(--space-nest)); --corner: var(--outer-corner, var(--radius)); --side: var(--size-control); position: relative; overflow: clip; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .between { position: absolute; inset-block: 0; left: calc(var(--space-nest) + var(--face) / 2 + min(var(--a), var(--b)) * var(--room)); width: calc((max(var(--a), var(--b)) - min(var(--a), var(--b))) * var(--room)); background: var(--fill-shade); }
  .name { position: absolute; inset: 0 auto 0 var(--space-nest); display: grid; align-content: center; }
  .face { position: absolute; top: calc((100% - var(--face)) / 2); left: calc(var(--space-nest) + var(--b) * var(--room)); width: var(--face); height: var(--face); }
  .a { left: calc(var(--space-nest) + var(--a) * var(--room)); }
  .line::after { content: ''; position: absolute; inset: 0; background: transparent; transition: background var(--motion); }
  .back::after { background: var(--fill-shade); }
</style>
