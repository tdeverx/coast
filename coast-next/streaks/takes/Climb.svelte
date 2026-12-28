<!-- 3. Each night stands a little higher than the last. -->
<script lang="ts">
  import Piece from '../Piece.svelte';
  import Said from '../Said.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const GAP = 4, LEAST = 10;
  const fits = $derived(Math.min(streak.times.length, Math.floor((w + GAP) / (LEAST + GAP)))), first = $derived(streak.times.length - fits), wide = $derived((w - (fits - 1) * GAP) / fits);
  /** by hand: slow at first, so there is room for the number */
  const highOf = (i: number) => { const part = (i + 1) / fits; return h * (0.12 + 0.88 * part ** 2.1); };
</script>

{#each { length: fits }, n}{@const i = first + n}{@const on = there(grown, i)}{@const up = lit === i ? lift : 0}{@const high = Math.min(h, highOf(n) * on + up * 12)}
  <Piece {i} art={streak.times[i]!.wide} w={wide} h={Math.max(high, 1)} x={n * (wide + GAP)} y={h - high} corner={Math.min(20, wide / 2)} shown={on} back={lit !== undefined && lit !== i ? lift * 0.6 : 0} />
{/each}
<div class="said"><Said {streak} {grown} {lit} {lift} /></div>

<style>.said { position: absolute; top: 0; left: 0; max-width: 70%; }</style>
