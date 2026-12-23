<!-- A small line with its latest point. -->
<script lang="ts">
  import './widget.css';
  let { values, big, note }: { values: number[]; big: string; note?: string } = $props(); let w = $state(100), h = $state(40), up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 40); return () => clearTimeout(t); });
  const lo = $derived(Math.min(0, ...values)), hi = $derived(Math.max(lo + 1, ...values)), pts = $derived(values.map((v, i) => [5 + i / Math.max(1, values.length - 1) * (w - 11), h - 5 - (v - lo) / (hi - lo) * (h - 11)]));
  // Horizontal tangents at every point, so the curve never rises above or dips below the data.
  const line = $derived(pts.map(([x, y], i) => i ? `C${(pts[i - 1][0] + x) / 2} ${pts[i - 1][1]} ${(pts[i - 1][0] + x) / 2} ${y} ${x} ${y}` : `M${x} ${y}`).join(''));
</script>
<div class="piece"><div class="in" role="img" aria-label={`${big}${note ? `, ${note}` : ''}. ${values.join(', ')}`}><div class="words"><span class="big">{big}</span>{#if note}<span class="note">{note}</span>{/if}</div>
  <div class="plot" bind:clientWidth={w} bind:clientHeight={h} class:up><svg width="100%" height="100%"><path class="under" d={`${line}L${pts.at(-1)?.[0]} ${h}L5 ${h}Z`} /><path d={line} /></svg>{#if pts.length}<b style:left={`${pts.at(-1)![0]}px`} style:top={`${pts.at(-1)![1]}px`}></b>{/if}</div></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; gap: 8px; } .plot { position: relative; flex: 1; min-height: 0; min-width: 0; } svg { position: absolute; inset: 0; overflow: visible; fill: none; stroke: #fff; stroke-width: 2.5; stroke-linecap: round; clip-path: inset(-10px 100% -10px 0); transition: clip-path var(--move); } .up svg { clip-path: inset(-10px -10px -10px 0); } .under { fill: rgb(255 255 255 / .1); stroke: none; } b { position: absolute; width: 10px; height: 10px; margin: -5px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px rgb(8 10 15 / .6); scale: 0; transition: scale var(--move); transition-delay: calc(var(--step) * 8); } .up b { scale: 1; }
  @container (max-height: 130px) and (max-width: 199px) { .note { display: none; } } @container (max-height: 130px) and (min-width: 200px) { .in { flex-direction: row; gap: 18px; } .words { flex: 0 0 42%; } }
</style>
