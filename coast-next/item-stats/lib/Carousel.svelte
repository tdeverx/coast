<!-- Pictures around a pillar, seen from a little above. The one asked for comes to the front, the short way round. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { useGlide } from './glide.svelte';
  let { all, w, h, phone, at, front = 0 }: { all: (string | undefined)[]; w: number; h: number; phone: boolean; at?: number; front?: number } = $props();
  let turn = $state(untrack(() => front));
  $effect(() => { const to = at ?? front, many = all.length; untrack(() => { let by = (to - turn) % many; if (by > many / 2) by -= many; if (by < -many / 2) by += many; turn += by; }); });
  const now = useGlide(() => [turn]);
  const high = $derived(h * (phone ? 0.72 : 0.66)), wide = $derived(high / 1.52), deep = $derived((wide * 1.12) / 2 / Math.tan(Math.PI / all.length));
</script>

<div class="room" style:perspective="{Math.max(w, h) * 1.5}px">
  <div class="ring" style:left="{w / 2}px" style:top="{h * 0.42}px" style:transform="translateZ({-deep}px) rotateX(-9deg)">
    {#each all as art, i (i)}
      {@const angle = ((i - now.now[0]!) / all.length) * 360}{@const near = (Math.cos((angle / 180) * Math.PI) + 1) / 2}
      <span class="comes" data-at={i} style:--n={(1 - near) * 0.8} style:width="{wide}px" style:height="{high}px" style:margin-left="{-wide / 2}px" style:margin-top="{-high / 2}px" style:transform="rotateY({angle}deg) translateZ({deep}px)">{#if art}<img src={art} alt="" draggable="false" />{/if}<i style:opacity={0.88 * (1 - near * near)}></i></span>
    {/each}
  </div>
</div>

<style>
  .room { position: absolute; inset: 0; overflow: clip; }
  .ring { position: absolute; transform-style: preserve-3d; }
  span { position: absolute; translate: none; border-radius: var(--space-nest); overflow: hidden; background: linear-gradient(var(--fill-quiet), var(--fill-quiet)), var(--canvas); }
  i { position: absolute; inset: 0; background: var(--canvas); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
