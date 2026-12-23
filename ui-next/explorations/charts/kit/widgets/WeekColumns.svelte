<!-- Seven days, or any short run. Columns are the picture you spent them with, or parts in colour. -->
<script lang="ts">
  import './widget.css';
  let { values, labels = [], big, note, art, parts, colours = [] }: { values: number[]; labels?: string[]; big: string; note?: string; art?: (string | undefined)[]; parts?: number[][]; colours?: string[] } = $props();
  const most = $derived(Math.max(1, ...values)); let at = $state(-1), up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 40); return () => clearTimeout(t); });
</script>
<div class="piece"><div class="in" role="img" aria-label={`${big}. ${values.map((v, i) => `${labels[i] ?? i + 1} ${v}`).join(', ')}`}><div class="words"><span class="big">{big}</span>{#if note}<span class="note">{note}</span>{/if}</div>
  <div class="cols">{#each values as v, i}<span class="col" class:last={i === values.length - 1}><span class="slot"><i style:height={up ? `${Math.max(v ? 10 : 5, v / most * 100)}%` : '5%'} class:nil={!v} style:--i={i} style:background-image={art?.[i] && v ? `url("${art[i]}")` : undefined}>{#if parts}{#each parts[i] as p, k}{#if p}<b style:flex={p} style:background={colours[k]}></b>{/if}{/each}{/if}</i></span>{#if labels[i]}<em>{labels[i]}</em>{/if}</span>{/each}</div></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; gap: 10px; } .cols { flex: 1; min-height: 0; display: flex; gap: clamp(3px, 2.4cqw, 10px); } .col { flex: 1; min-width: 0; display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: 4px; } .slot { display: flex; align-items: flex-end; min-height: 0; }
  i { width: 100%; border-radius: min(7px, 3cqmin + 2px); display: flex; flex-direction: column-reverse; gap: 2px; overflow: hidden; background: rgb(255 255 255 / .82) center/cover; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .14); transition: height var(--move); transition-delay: calc(var(--i) * var(--step)); } i:has(b) { background: none; box-shadow: none; } i b { border-radius: 3px; min-height: 2px; } .nil { background: rgb(255 255 255 / .16); }
  em { font: 650 11px/14px var(--chart-family, var(--font-sans)); color: rgb(255 255 255 / .6); text-align: center; } .last em { color: #fff; }
  @container (max-height: 130px) and (min-width: 200px) { .in { flex-direction: row; gap: 18px; } .words { flex: 0 0 42%; } } @container (max-height: 130px) and (max-width: 199px) { em { display: none; } .in { gap: 6px; } .note { display: none; } }
</style>
