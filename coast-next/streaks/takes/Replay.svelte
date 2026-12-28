<!-- 9. The streak as something that plays: move across it, and it goes through every night. -->
<script lang="ts">
  import { Surface, Swap, Text } from '../../../coastal';
  import type { Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const many = $derived(streak.times.length), at = $derived(lit !== undefined && lift > 0.02 ? lit : many - 1), one = $derived(streak.times[at]!), art = $derived(w > h * 1.2 ? one.wide : one.tall);
</script>

<div class="all" data-corner style:--side="{Math.min(w, h)}px">
  <Swap id={String(at)} what={art} by="fade">{#snippet children(art)}<img class="art" src={art} alt="" draggable="false" style:width="{w}px" style:height="{h}px" />{/snippet}</Swap>
</div>
<div class="foot"><Surface material="glass" shape="round" size="control">
  <div class="line">
    <Text role="title" counts>{lit !== undefined && lift > 0.02 ? lit + 1 : Math.min(many, Math.round(grown))}</Text>
    {#if w > 200}<Text role="small" lines={1}>{streak.name}</Text>{/if}
    <div class="bar">{#each { length: many }, i}<span class="part" class:here={i === at} class:on={i < grown}></span>{/each}</div>
  </div>
</Surface></div>
<div class="hits">{#each { length: many }, i}<span data-time={i}></span>{/each}</div>

<style>
  .all { --corner: var(--radius); position: absolute; inset: 0; overflow: hidden; }
  .art { display: block; object-fit: cover; }
  .foot { position: absolute; left: var(--space-nest); right: var(--space-nest); bottom: var(--space-nest); }
  .line { display: flex; flex: 1; align-items: center; gap: var(--space-nest); min-width: 0; }
  .bar { display: flex; flex: 1; align-items: center; gap: 1px; min-width: 0; height: var(--space-gap); }
  .part { flex: 1; height: var(--space-tight); border-radius: var(--radius-round); background: var(--ink); opacity: 0; }
  .on { opacity: var(--opacity-off); }
  .here { height: 100%; opacity: 1; }
  .hits { position: absolute; inset: 0; display: flex; }
  .hits span { flex: 1; }
</style>
