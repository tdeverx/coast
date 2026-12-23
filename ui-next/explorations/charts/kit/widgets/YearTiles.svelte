<!-- The last weeks as tiles, as many as fit. The newest is always at the end. -->
<script lang="ts">
  import './widget.css';
  let { values, big, note }: { values: number[]; big: string; note?: string } = $props(); let w = $state(200), h = $state(70); const size = $derived(Math.max(6, Math.min(26, (h - 12) / 7))), cols = $derived(Math.max(1, Math.floor((w + 2) / (size + 2)))), shown = $derived(values.slice(-cols * 7)), most = $derived(Math.max(1, ...values));
  const tone = (v: number) => v ? .28 + .72 * Math.ceil(v / most * 4) / 4 : .1;
</script>
<div class="piece"><div class="in" role="img" aria-label={`${big}${note ? `, ${note}` : ''}`}><div class="tiles" bind:clientWidth={w} bind:clientHeight={h} style:--s={`${size}px`}>{#each shown as v, i}<i style:--o={tone(v)} style:--i={shown.length - i}></i>{/each}</div><div class="words"><span class="big">{big}</span>{#if note}<span class="note">{note}</span>{/if}</div></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; gap: 10px; } .tiles { flex: 1; min-height: 0; min-width: 0; display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, var(--s)); grid-auto-columns: var(--s); gap: 2px; justify-content: end; align-content: start; } i { border-radius: 25%; background: #fff; opacity: var(--o); animation: in var(--move) both; animation-delay: calc(min(var(--i), 60) * var(--step) * .12); } @keyframes in { from { scale: 0; } }
  @container (max-height: 130px) and (max-width: 199px) { .words { display: none; } } @container (max-height: 130px) and (min-width: 200px) { .in { flex-direction: row-reverse; gap: 16px; } .words { flex: 0 0 34%; } }
</style>
