<!-- What people said, as the subtitles of a still. While someone is there it goes on by itself, and a press goes on at once. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Avatar, Text } from './kit';
  import Stars from './Stars.svelte';
  import type { Review } from '../rows/said';
  let { all, stills }: { all: Review[]; stills: string[] } = $props();
  let at = $state(0), timer: ReturnType<typeof setTimeout> | undefined;
  const next = () => { at = (at + 1) % all.length; };
  const runs = () => { clearTimeout(timer); timer = setTimeout(() => { next(); runs(); }, 1400 + all[at]!.best.length * 45); };
  onDestroy(() => clearTimeout(timer));
</script>
<button class="still" aria-label="The next one" onpointerenter={runs} onpointerleave={() => clearTimeout(timer)} onclick={() => { next(); if (timer) runs(); }}>
  {#each stills as art, i (art)}<img class:on={i === at % stills.length} src={art} alt="" draggable="false" />{/each}
  <span class="dark"></span>
  {#each all as one, i (i)}<span class="says" class:on={i === at} aria-hidden={i !== at}><span class="by"><Avatar name={one.name} art={one.face} /><Text>{one.name}</Text><Stars value={one.value} /></span><span class="line">{one.best}</span></span>{/each}
</button>
<style>
  .still { position: relative; display: block; width: 100vw; margin-inline: calc(-1 * var(--space-edge)); height: clamp(320px, 38vw, 600px); padding: 0; border: 0; background: var(--canvas); color: var(--ink); overflow: hidden; cursor: pointer; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; scale: 1.06; transition: opacity 700ms ease, scale 6s ease-out; }
  img.on { opacity: 1; scale: 1; }
  .dark { position: absolute; inset: 0; background: linear-gradient(to top, rgb(0 0 0 / .75), transparent 55%), linear-gradient(to bottom, #000, transparent 18%), linear-gradient(to top, #000, transparent 14%); }
  .says { position: absolute; inset-inline: var(--space-edge) max(var(--space-edge), var(--end, 0px)); bottom: calc(1.5 * var(--space-section)); display: grid; justify-items: center; gap: var(--space-nest); text-align: center; opacity: 0; filter: blur(6px); transition: opacity var(--motion), filter var(--motion); }
  .says.on { opacity: 1; filter: none; transition-delay: 160ms; }
  .by { display: flex; align-items: center; gap: var(--space-nest); }
  .line { font: var(--text-hero-long); letter-spacing: var(--tracking-tight); max-width: var(--width-wide); text-shadow: 0 1px 2px #000, 0 0 12px rgb(0 0 0 / .8); text-wrap: balance; }
</style>
