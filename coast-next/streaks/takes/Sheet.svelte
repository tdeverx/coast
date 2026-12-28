<!-- 10. Every night of the longest there ever was has a place. Tonight's is under the glass. -->
<script lang="ts">
  import { Surface, Text } from '../../../coastal';
  import Piece from '../Piece.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const GAP = 4, many = $derived(streak.times.length);
  const across = $derived(Math.max(1, Math.round(Math.sqrt((streak.best * w) / h)))), down = $derived(Math.ceil(streak.best / across)), wide = $derived((w - (across - 1) * GAP) / across), high = $derived((h - (down - 1) * GAP) / down);
  const at = $derived(lit !== undefined && lift > 0.02 ? lit : many - 1), lens = 60;
  const middle = (i: number, size: number, all: number) => Math.min(all - lens - 4, Math.max(4, i * (size + GAP) + size / 2 - lens / 2));
</script>

<div class="all" data-corner style:--side="{Math.min(w, h)}px">
  {#each { length: across * down }, i}
    <Piece {i} art={streak.times[i]?.[wide > high ? 'wide' : 'tall']} w={wide} h={high} x={(i % across) * (wide + GAP)} y={Math.floor(i / across) * (high + GAP)} corner={4} shown={i < many ? there(grown, i) : 1} />
  {/each}
</div>
<div class="lens" style:width="{lens}px" style:height="{lens}px" style:transform="translate({middle(at % across, wide, w)}px, {middle(Math.floor(at / across), high, h)}px)">
  <Surface material="glass" shape="circle" size="row"><div class="in"><Text role="long" counts>{lit !== undefined && lift > 0.02 ? lit + 1 : Math.min(many, Math.round(grown))}</Text></div></Surface>
</div>

<style>
  .all { --corner: var(--radius); position: absolute; inset: 0; overflow: hidden; }
  .lens { position: absolute; top: 0; left: 0; pointer-events: none; }
  .in { display: grid; place-items: center; }
</style>
