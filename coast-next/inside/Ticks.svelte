<!-- All parts of one group on a line, a stroke for each: seen ones are there, the rest is faint, the one in front stands up. A press or a drag along it goes there. A concept: a `Scrubber` for things that are counted. -->
<script lang="ts">
  import { mine, type Group, type Inside } from './data.svelte';
  let { inside, group, at, ongo }: { inside: Inside; group: Group; /** In this group. */ at: number; ongo: (p: number) => void } = $props();
  let node = $state<HTMLElement>(), down = false;
  const ask = (event: PointerEvent) => { const { left, width } = node!.getBoundingClientRect(), p = Math.min(group.parts.length - 1, Math.max(0, Math.floor(((event.clientX - left) / width) * group.parts.length))); if (p !== at) ongo(p); };
</script>

<div class="ticks" bind:this={node} data-own-hand role="slider" tabindex="-1" aria-label={`${group.name}, which ${inside.one}`} aria-valuemin={1} aria-valuemax={group.parts.length} aria-valuenow={at + 1}
  onpointerdown={(event) => { down = true; node!.setPointerCapture(event.pointerId); ask(event); }} onpointermove={(event) => { if (down) ask(event); }} onpointerup={() => { down = false; }} onpointercancel={() => { down = false; }}>
  {#each group.parts as part, p (part.id)}<span class:on={p === at} class:seen={mine.state(part) === 'seen'} class:gone={mine.state(part) === 'missing'}></span>{/each}
</div>

<style>
  .ticks { display: flex; align-items: center; height: var(--size-control); max-width: 100%; touch-action: none; cursor: pointer; pointer-events: auto; }
  span { position: relative; flex: 0 1 var(--space-gap); min-width: var(--space-nest); height: 100%; }
  span::before { content: ''; position: absolute; inset: 0; margin: auto; width: var(--size-thread); height: var(--space-nest); border-radius: var(--radius-round); background: var(--ink); opacity: var(--opacity-shimmer); transition: height var(--motion), opacity var(--motion); }
  .seen::before { opacity: var(--opacity-rest); }
  .gone::before { height: var(--size-thread); }
  .on::before { height: var(--space-edge); opacity: 1; }
</style>
