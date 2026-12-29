<!-- 2: one glass, one panel wide, for all of it. What is on top chooses the page. -->
<script lang="ts">
  import { Segmented, Swap } from '../../coastal';
  import Body from './Body.svelte';
  import type { Demo, Page } from './demo.svelte';
  let { demo, page = $bindable(), bare = false }: { demo: Demo; page: Page; /** What chooses the page stands in the bar. */ bare?: boolean } = $props();
  const options = [{ value: 'queue', label: 'Queue', icon: 'list' as const }, { value: 'subtitles', label: 'Subtitles', icon: 'subtitles' as const }, { value: 'sound', label: 'Sound', icon: 'volume' as const }, { value: 'quality', label: 'Quality', icon: 'hd' as const }];
</script>

<div class="panel">
  {#if !demo.song && !bare}<div class="top"><Segmented label="What to change" bare {options} bind:value={() => page, (to) => (page = to as Page)} /></div>{/if}
  <Swap fit="high" id={demo.song ? 'queue' : page} what={demo.song ? 'queue' : page}>{#snippet children(page)}<Body {demo} {page} />{/snippet}</Swap>
</div>

<style>
  .panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-tight); }
  .top { display: grid; justify-items: center; padding: var(--space-tight); }
</style>
