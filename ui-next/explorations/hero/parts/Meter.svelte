<!-- The one line. How much of the thing you have been through, in the thing's own
     divisions. Green while it is happening now, hollow before it exists. -->
<script lang="ts">
  import type { Line } from '../model';
  let { line, thick = 3 }: { line: Line; thick?: number } = $props();
  const total = $derived((line.parts ?? [1]).reduce((a, b) => a + b, 0));
  const pieces = $derived.by(() => { let from = 0; return (line.parts ?? [1]).map(size => { const start = from / total, width = size / total; from += size; return { width, fill: Math.max(0, Math.min(1, ((line.at ?? 0) - start) / width)) }; }); });
</script>
<span class="meter" data-state={line.state} style:height={`${thick}px`} role={line.at ? 'progressbar' : undefined} aria-valuenow={line.at ? Math.round(line.at * 100) : undefined} aria-label={line.text}>
  {#each pieces as piece}<i style:flex-grow={piece.width}><b style:scale={`${piece.fill} 1`}></b></i>{/each}
</span>
<style>
  .meter { display: flex; gap: 3px; width: 100%; --on: #fff; }
  i { flex: 1 1 0; min-width: 0; overflow: hidden; background: rgb(255 255 255 / .26); } b { display: block; height: 100%; background: var(--on); transform-origin: left; transition: scale var(--move), background var(--move); }
  [data-state=live] { --on: var(--live); } [data-state=waiting] { --on: var(--rating); } [data-state=none] i { background: rgb(255 255 255 / .2); }
  [data-state=date] i { background: repeating-linear-gradient(90deg, rgb(255 255 255 / .55) 0 6px, transparent 6px 14px); }
  @media (forced-colors: active) { i { background: GrayText; } b { background: Highlight; } }
</style>
