<!-- 1. Every night lies on the one before, seen from the side. -->
<script lang="ts">
  import Piece from '../Piece.svelte';
  import Said from '../Said.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const many = $derived(streak.times.length), lying = $derived(w > h * 1.5), tall = $derived(h > w * 1.5), small = $derived(!lying && h < 200);
  const high = $derived(tall ? h - 96 : h), wide = $derived(tall ? w * 0.9 : small ? w * 0.46 : w * 0.56);
  const step = $derived(Math.min(44, high / many)), thick = $derived(step - Math.min(4, Math.max(1, step * 0.2)));
  /** by hand: nobody lays a pile down straight, and each time it is the same pile */
  const askew = (i: number) => Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 4.1) * 0.5;
</script>

{#each streak.times as { wide: art }, i (i)}{@const on = there(grown, i)}{@const up = lit === i ? lift : 0}
  <Piece {i} {art} w={wide * (0.86 + 0.1 * askew(i + 9))} h={thick} x={w - wide + askew(i) * wide * 0.06 - up * 12} y={h - (i + 1) * step - (1 - on) * 40} turn={0} corner={Math.min(8, thick / 3)} shown={on} back={lit !== undefined && lit !== i ? lift * 0.6 : 0} />
{/each}
<div class="said"><Said {streak} {grown} {lit} {lift} /></div>

<style>.said { position: absolute; top: 0; left: 0; max-width: 100%; }</style>
