<!-- 2. A fan that opens a little further every night. All the way round is the longest there ever was. -->
<script lang="ts">
  import Piece from '../Piece.svelte';
  import Said from '../Said.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const many = $derived(streak.times.length), kind = $derived(w > h * 1.5 ? 'wide' : h > w * 1.5 ? 'tall' : 'round');
  const outer = $derived((kind === 'round' ? w / 2 : Math.min(w, h)) - 6), inner = $derived(outer * (kind === 'round' ? 0.46 : 0.5)), long = $derived(outer - inner);
  const x = $derived(kind === 'tall' ? 0 : w / 2), y = $derived(kind === 'wide' ? h : h / 2);
  const all = $derived(kind === 'round' ? 360 : 180), step = $derived(all / streak.best), wide = $derived(Math.max(long * 0.5, ((2 * Math.PI * outer) / 360) * step * 0.9));
  const sweep = $derived(step * many * Math.min(1, grown / many)), start = $derived((kind === 'tall' ? 90 : 0) - sweep / 2);
</script>

{#each streak.times as { tall }, i (i)}{@const on = there(grown, i)}{@const up = lit === i ? lift : 0}
  <Piece {i} art={tall} w={wide} h={long} x={x - wide / 2} y={y - outer - up * 6} from="{wide / 2}px {outer + up * 6}px" turn={start + step * (i + 0.5) * Math.min(1, grown / many)} corner={8} shown={on} back={lit !== undefined && lit !== i ? lift * 0.6 : 0} />
{/each}
<div class="said" data-kind={kind} style:width="{kind === 'tall' ? inner : inner * 1.6}px" style:left="{kind === 'tall' ? 0 : x}px" style:top="{y}px"><Said {streak} {grown} {lit} {lift} small={outer < 120} at={kind === 'tall' ? 'start' : 'middle'} /></div>

<style>
  .said { position: absolute; transform: translate(-50%, -50%); }
  .said[data-kind='tall'] { transform: translate(0, -50%); }
  .said[data-kind='wide'] { transform: translate(-50%, -100%); }
</style>
