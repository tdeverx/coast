<!-- Columns cut from pictures. Each column is made of what filled it, or all of them are cut from one picture. -->
<script lang="ts" module>
  export type Slice = { v: number; parts?: { art: string; v: number }[]; label?: string; day?: number; ghost?: boolean };
</script>
<script lang="ts">
  let { cols, on = null, one, lift = .34, top, gap = 4, flush = false }: { cols: Slice[]; on?: number | null; one?: string; /** How far up the picture the ground is. */ lift?: number; top?: number; gap?: number; /** Standing on the edge of its container. */ flush?: boolean } = $props();
  let w = $state(300), h = $state(100), up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 40); return () => clearTimeout(t); });
  const most = $derived(top ?? Math.max(1, ...cols.map(c => c.v))), step = $derived((w + gap) / cols.length), high = $derived(Math.max(h / (1 - lift), w * .5625));
</script>
<div class="cols" class:flush class:fine={step < 14} class:touched={on !== null} bind:clientWidth={w} bind:clientHeight={h} style:gap={`${gap}px`}>
  {#each cols as c, i (i)}<span class="col" data-i={i} data-day={c.day} class:on={on === i} class:ghost={c.ghost}>
    <span class="bar" class:nil={!c.v} style:height={up ? c.v ? `max(6px, ${Math.min(1, c.v / most) * 100}%)` : '3px' : '0%'} style:--i={i} style:background-image={one && c.v ? `url(${one})` : undefined} style:background-size={one ? `${w}px ${high}px` : undefined} style:background-position={one ? `left ${-i * step}px bottom ${-lift * high}px` : undefined}>{#if !one}{#each c.parts ?? [] as p}<i style:flex={p.v} style:background-image={`url(${p.art})`}></i>{/each}{/if}</span>
    {#if c.label}<em>{c.label}</em>{/if}</span>{/each}
</div>
<style>
  .cols { position: absolute; inset: 0; display: flex; } .col { position: relative; flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; } .bar { display: flex; flex-direction: column; gap: 3px; border-radius: 10px; overflow: hidden; transition: height var(--move), opacity .2s; transition-delay: calc(min(var(--i), 14) * var(--step) * .5), 0s; } .bar i { flex: 1; min-height: 3px; border-radius: 6px; background: center 45% / cover; box-shadow: var(--art-edge); }
  .nil { background: rgb(255 255 255 / .22); border-radius: 9px; } .fine .bar { border-radius: 3px; } .flush .bar { border-end-start-radius: 0; border-end-end-radius: 0; } .flush .bar i:last-child { border-end-start-radius: 0; border-end-end-radius: 0; }
  em { font: 700 12px/20px var(--font-sans); text-align: center; color: rgb(255 255 255 / .72); white-space: nowrap; } .flush em { position: absolute; inset: auto 0 8px; color: #fff; text-shadow: 0 1px 4px rgb(0 0 0 / .9), 0 0 2px rgb(0 0 0 / .7); }
  .touched .col:not(.on) .bar { opacity: .4; } .ghost .bar { opacity: .34; } .on em { color: #fff; }
</style>
