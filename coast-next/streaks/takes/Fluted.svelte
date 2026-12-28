<!-- 8. Tonight's picture behind ribbed glass. Every night one more rib is clear, and at the longest there ever was all of it is. -->
<script lang="ts">
  import { Shade } from '../../../coastal';
  import Said from '../Said.svelte';
  import type { Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const many = $derived(streak.times.length), ribs = $derived(Math.min(streak.best, Math.floor(w / 10))), wide = $derived(w / ribs), clear = $derived((ribs * Math.min(many, grown)) / streak.best);
  const art = $derived(streak.times[lit !== undefined && lift > 0.1 ? lit : many - 1]![w > h * 1.2 ? 'wide' : 'tall']);
  /** by hand: a rib shows four times its own width */
  const PULL = 4;
</script>

<div class="all" data-corner style:--side="{Math.min(w, h)}px">
  <img data-cover="out" src={art} alt="" draggable="false" />
  {#each { length: ribs }, n}{@const left = 1 - Math.min(1, Math.max(0, clear - n))}{#if left > 0}
    <div class="rib" style:left="{n * wide}px" style:width="{wide + 0.5}px" style:opacity={left}>
      <img src={art} alt="" draggable="false" style:width="{w / PULL}px" style:left="{wide / 2 - ((n + 0.5) * wide) / PULL}px" />
    </div>{/if}
  {/each}
  <Shade edge="bottom" />
  {#each { length: many }, i}<span class="hit" data-time={i} style:left="{(i / streak.best) * 100}%" style:width="{100 / streak.best}%"></span>{/each}
</div>
<div class="said"><Said {streak} {grown} {lit} {lift} /></div>

<style>
  .all { --corner: var(--radius); position: absolute; inset: 0; overflow: hidden; background: var(--fill-quiet); }
  .rib { position: absolute; top: 0; bottom: 0; overflow: hidden; }
  .rib img { position: absolute; top: 0; height: 100%; object-fit: cover; }
  /* by hand: light on one side of a rib, its shadow on the other */
  .rib::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--ink) 30%, transparent), transparent 35%, transparent 60%, color-mix(in srgb, var(--canvas) 55%, transparent)); }
  .hit { position: absolute; top: 0; bottom: 0; }
  .said { position: absolute; left: var(--space-gap); right: var(--space-gap); bottom: var(--space-gap); }
</style>
