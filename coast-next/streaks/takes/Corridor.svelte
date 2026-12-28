<!-- 7. Tonight stands in front, and all the nights before it stand behind, off into the dark. -->
<script lang="ts">
  import Piece from '../Piece.svelte';
  import Said from '../Said.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const many = $derived(streak.times.length), lying = $derived(w > h * 1.5), tall = $derived(h > w * 1.5), small = $derived(Math.max(w, h) < 200);
  const high = $derived(tall ? w * 1.5 : lying ? h : small ? h * 0.78 : h * 0.74), wide = $derived((high * 2) / 3);
  const front = $derived({ x: w - wide, y: h - high }), end = $derived(tall ? { x: w * 0.94, y: 0 } : { x: 0, y: 0 });
</script>

{#each streak.times as { tall: art }, i (i)}{@const k = many - 1 - i}{@const s = 1 / (1 + k * (tall ? 0.16 : 0.2))}{@const on = there(grown, i)}{@const up = lit === i ? lift : 0}
  <Piece {i} {art} w={wide * s} h={high * s} x={end.x + (front.x - end.x) * s} y={end.y + (front.y - end.y) * s - up * 12 * s + (1 - on) * 24} corner={20 * s} shown={on} back={Math.max(0, Math.min(0.85, (1 - s) * 0.95) * (1 - up))} />
{/each}
<div class="said" class:top={tall}><Said {streak} {grown} {lit} {lift} /></div>

<style>
  .said { position: absolute; left: 0; bottom: 0; max-width: 50%; }
  .top { bottom: auto; top: 0; }
</style>
