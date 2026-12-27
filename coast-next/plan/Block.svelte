<!-- A movie as a piece of the evening: as high as it is long, made of its picture, with when it starts. A concept. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Shade, Text } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import { clock, spoken, wide } from '../spruce/data';
  import { long } from './plan.svelte';
  let { title, at, children }: { title: Title; /** When it starts, once that is known. */ at?: number; children?: Snippet } = $props();
</script>

<div class="block" style:--long={long(title)} data-corner>
  <img src={wide(title)} alt="" draggable="false" /><span class="shade"><Shade /></span>
  <div class="words"><span class="head"><Text role="long" counts>{at === undefined ? spoken(long(title)) : clock(at)}</Text>{@render children?.()}</span><Text lines={1}>{title.name}</Text></div>
</div>

<style>
  .block { --corner: var(--radius); --side: calc(var(--long) * var(--minute)); position: relative; height: calc(var(--long) * var(--minute)); overflow: hidden; }
  img, .shade { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .words { position: relative; display: flex; flex-direction: column; justify-content: space-between; height: 100%; padding: var(--space-gap); box-sizing: border-box; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-nest); }
</style>
