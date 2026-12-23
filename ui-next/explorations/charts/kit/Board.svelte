<!-- What is coming, on a departures board. Change the list and every letter clatters round to the next one. -->
<script lang="ts" module>
  export type Departure = { when: string; name: string; status: string; colour?: string; warn?: boolean };
</script>
<script lang="ts">
  import type { Snippet } from 'svelte'; import Flap from './Flap.svelte'; import { scrubbing, type Scrub } from './scrub.svelte';
  let { rows, scrub, slots = 6, said, label, mark }: { rows: Departure[]; scrub: Scrub; slots?: number; said: (i: number) => string; label: string; mark?: Snippet<[number]> } = $props();
  let width = $state(700); const slim = $derived(width < 560), room = $derived(slim ? 40 : 44), cols = $derived(slim ? [6, Math.max(9, Math.floor((width - 34 - 10) / 11.8) - 6), 0] : [6, 18, 9]), n = $derived(cols[0] + cols[1] + cols[2]);
  const cw = $derived(Math.min(22, (width - 34 - (slim ? 10 : 28)) / n - 1)), at = $derived(scrub.at);
  const fit = (s: string, k: number, end = false) => [...(end ? s.toUpperCase().slice(0, k).padStart(k) : s.toUpperCase().slice(0, k).padEnd(k))];
  const find = (_x: number, y: number) => { const i = Math.floor(y / room); return i >= 0 && i < rows.length ? i : null; };
</script>
<div class="casing"><div class="plot" bind:clientWidth={width} style={`--cw:${cw}px;--ch:${Math.min(32, cw * (slim ? 2.2 : 1.55))}px;--cf:${cw * (slim ? 1.14 : .94)}px;--room:${room}px`} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={Math.max(1, rows.length)} aria-valuenow={(at ?? 0) + 1} aria-valuetext={rows.length ? said(at ?? 0) : 'Nothing'} {@attach scrubbing({ scrub, count: () => rows.length, find, step: (f, key) => f + (/(Right|Down)$/.test(key) ? 1 : -1) })}>
  {#each Array(slots) as _, r}{@const d = rows[r]}
    <div class="row" class:lit={at === r} class:back={at !== null && at !== r} class:warn={d?.warn} aria-hidden="true"><span class="mark">{#if d && mark}{@render mark(r)}{/if}</span>
      {#each [fit(d?.when ?? '', cols[0]), fit(d?.name ?? '', cols[1]), fit(d?.status ?? '', cols[2], true)] as word, w}{#if word.length}<span class="word" class:status={w === 2}>{#each word as c, i}<Flap char={c} delay={r * 60 + (i + (w ? cols[0] : 0) + (w > 1 ? cols[1] : 0)) * 14} seed={(r * 5 + i * 3 + w) % 11} />{/each}</span>{/if}{/each}
    </div>{/each}
</div></div>
<style>
  .casing { padding: 12px 14px; border-radius: 16px; background: linear-gradient(#1b1e26, #0b0d12 30%); box-shadow: inset 0 1px 0 rgb(255 255 255 / .2), inset 0 0 0 1px rgb(255 255 255 / .07), inset 0 0 0 5px rgb(0 0 0 / .35), 0 20px 44px rgb(0 0 0 / .5); } @media (max-width: 560px) { .casing { padding: 10px 8px; } }
  .row { height: var(--room); display: flex; align-items: center; gap: 10px; transition: opacity .16s; } .row.back { opacity: .42; } .mark { width: 24px; flex: none; display: grid; place-items: center; } .word { display: flex; gap: 1px; } .word:last-child { margin-inline-start: auto; } .lit :global(b) { background: linear-gradient(#454c5e, #333948 49.5%, #000 49.5% 51.5%, #3d4455 51.5%, #2d323f); } .warn .status :global(b) { color: #ffc14d; }
</style>
