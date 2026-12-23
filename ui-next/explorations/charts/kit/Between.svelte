<!-- Two people on the same line. The gap between their faces is the answer. -->
<script lang="ts" module>
  export type Line = { id: string; name: string; a: number; b: number };
</script>
<script lang="ts">
  import { scrubbing, type Scrub } from './scrub.svelte'; import { clamp } from './scale';
  let { lines, faceA, faceB, ends, scrub, label, say }: { lines: Line[]; faceA: string; faceB: string; ends: [string, string]; scrub: Scrub; label: string; say: (l: Line) => string } = $props();
  const row = 48, at = $derived(scrub.at), ranked = $derived(lines.map((l, i) => i)); let ready = $state(false);
  $effect(() => { const t = setTimeout(() => ready = true, 80); return () => clearTimeout(t); });
</script>
<div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" style:height={`${lines.length * row}px`} role="slider" tabindex="0" aria-orientation="vertical" aria-label={label} aria-valuemin="1" aria-valuemax={lines.length} aria-valuenow={(at ?? 0) + 1} aria-valuetext={at === null ? 'Nothing chosen' : say(lines[at])} {@attach scrubbing({ scrub, count: () => lines.length, find: (_x, y) => clamp(Math.floor(y / row), 0, lines.length - 1), step: (f, k) => f + (/(Down|Right)$/.test(k) ? 1 : -1) })}>
    <span class="glass" class:show={at !== null} style:transform={`translateY(${(at ?? 0) * row + 4}px)`}></span>
    {#each lines as l, i (l.id)}{@const a = ready ? l.a : 50}{@const b = ready ? l.b : 50}
      <div class="line" class:back={at !== null && at !== i} style:transform={`translateY(${ranked[i] * row}px)`}><b>{l.name}</b>
        <span class="track"><i style:left={`${Math.min(a, b)}%`} style:width={`${Math.abs(a - b)}%`}></i><img src={faceB} alt="" draggable="false" style:left={`${b}%`} /><img src={faceA} alt="" draggable="false" style:left={`${a}%`} /></span></div>{/each}
  </div>
  <div class="ends quiet"><span></span><div><span>{ends[0]}</span><span>{ends[1]}</span></div></div>
</div>
<style>
  .glass { position: absolute; inset: 0 -10px auto; height: 40px; border-radius: 99px; background: rgb(255 255 255 / .1); box-shadow: var(--chart-glass-edge); opacity: 0; transition: transform var(--move), opacity .16s; } .show { opacity: 1; }
  .line { position: absolute; inset: 0 0 auto; height: 48px; display: grid; grid-template-columns: 124px minmax(0, 1fr); gap: 16px; align-items: center; transition: transform var(--move), opacity .16s; padding-inline-end: 16px; } b { font: var(--chart-label); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .track { position: relative; height: 6px; margin-inline: 14px; border-radius: 9px; background: var(--chart-empty); } i { position: absolute; inset-block: 0; border-radius: 9px; background: var(--chart-mark); transition: left var(--move), width var(--move); } img { position: absolute; top: 50%; width: 28px; height: 28px; border-radius: 50%; translate: -50% -50%; box-shadow: 0 0 0 2px #12141b, 0 0 0 2.5px rgb(255 255 255 / .3); transition: left var(--move); }
  @container (max-width: 420px) { .line, .ends { grid-template-columns: 108px minmax(0, 1fr) !important; gap: 4px !important; padding-inline-end: 4px !important; } }
  .ends { display: grid; grid-template-columns: 124px minmax(0, 1fr); gap: 16px; padding-inline-end: 16px; margin-top: 8px; } .ends div { display: flex; justify-content: space-between; }
</style>
