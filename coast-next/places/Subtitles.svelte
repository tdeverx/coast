<!-- What people said, as the subtitles of a still as wide as the page. While someone is there it goes on by itself, and a press goes on at once. By hand: the still fades alone, under words that swap as words do. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Avatar, Plane, Shade, Swap, Text, pointed, useAnswer } from './kit';
  import Stars from './Stars.svelte';
  import type { Review } from '../rows/said';
  let { all, stills }: { all: Review[]; stills: string[] } = $props();
  const answer = useAnswer(() => true, () => false);
  let at = $state(0), here = false, timer: ReturnType<typeof setTimeout> | undefined;
  const now = $derived(all[at]!), still = $derived(stills[at % stills.length]!);
  /** by hand: as long as it takes to read it, as subtitles do. */
  const runs = () => { clearTimeout(timer); if (here) timer = setTimeout(() => { at = (at + 1) % all.length; runs(); }, 1400 + all[at]!.best.length * 45); };
  const watch = (node: HTMLElement) => pointed(node, (is) => { here = is; runs(); });
  onDestroy(() => clearTimeout(timer));
</script>
<div class="still" {@attach watch}>
  <div class="picture"><Swap id={still} what={still} by="fade">{#snippet children(art)}<span class="full"><img src={art} alt="" draggable="false" /></span>{/snippet}</Swap></div>
  <Shade edge="bottom" /><span class="top"><Shade edge="top" solid /></span><span class="foot"><Shade edge="bottom" solid /></span>
  <Plane><div class="says"><Swap id={String(at)} what={now}>{#snippet children(one)}<div class="one"><div class="by"><Avatar name={one.name} art={one.face} /><Text>{one.name}</Text><Stars value={one.value} /></div><Text role="long" lines={2}>{one.best}</Text></div>{/snippet}</Swap></div></Plane>
  <button class="hit" type="button" aria-label="What the next one said" onclick={() => { at = (at + 1) % all.length; runs(); }} {@attach answer.watch}></button>
</div>
<style>
  .still { --high: calc(2 * var(--size-card)); /* by hand: as high as every place that is as wide as the page */ position: relative; width: 100vw; margin-inline: calc(-1 * var(--space-edge)); height: var(--high); overflow: hidden; }
  .picture { position: absolute; inset: 0; }
  .full { display: block; width: 100vw; height: var(--high); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .top, .foot { position: absolute; inset-inline: 0; height: calc(var(--size-card) / 2); }
  .top { top: 0; } .foot { bottom: 0; height: var(--space-section); }
  .says { position: absolute; inset: auto max(var(--space-edge), var(--end, 0px)) var(--space-section) var(--space-edge); display: grid; justify-items: center; }
  .one { display: grid; width: fit-content; margin-inline: auto; justify-items: center; gap: var(--space-nest); text-align: center; max-width: var(--width-wide); }
  .by { display: flex; align-items: center; gap: var(--space-nest); }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; }
</style>
