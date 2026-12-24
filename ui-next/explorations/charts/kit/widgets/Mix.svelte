<!-- One whole, split. A bar of blocks with its own key beside it. -->
<script lang="ts">
  import './widget.css';
  let { parts, format = v => `${v}` }: { parts: { name: string; value: number; colour: string }[]; format?: (v: number) => string } = $props(); const all = $derived(Math.max(1, parts.reduce((a, p) => a + p.value, 0))), shown = $derived(parts.filter(p => p.value).toSorted((a, b) => b.value - a.value)); let up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 40); return () => clearTimeout(t); });
</script>
<div class="piece"><div class="in" role="img" aria-label={shown.map(p => `${p.name} ${Math.round(p.value / all * 100)}%`).join(', ')}><div class="bar">{#each parts.filter(p => p.value) as p}<i style:flex-grow={up ? p.value : 1} style:background={p.colour}></i>{/each}</div><ul>{#each shown as p}<li><b style:background={p.colour}></b><span>{p.name}</span><em>{format(p.value)}</em></li>{/each}</ul></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; gap: 10px; } .bar { display: flex; gap: 3px; flex: 0 0 clamp(20px, 18cqh, 44px); } i { flex: 1 1 0; min-width: 4px; border-radius: 7px; transition: flex-grow var(--move); } ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; align-content: space-evenly; flex: 1; min-height: 0; overflow: hidden; } li { width: 100%; height: 20px; display: flex; align-items: center; gap: 8px; font: 650 12px/20px var(--chart-family, var(--font-sans)); } b { width: 8px; height: 8px; border-radius: 3px; flex: none; } span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } em { font-style: normal; color: rgb(255 255 255 / .68); }
  @container (max-height: 130px) and (max-width: 199px) { em { display: none; } li:nth-child(n + 3) { display: none; } } @container (max-height: 130px) and (min-width: 200px) { ul { column-gap: 14px; } li { width: calc(50% - 7px); } li:nth-child(n + 5) { display: none; } }
</style>
