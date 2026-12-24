<!-- A shared goal as one strip of film. Everyone adds frames to the same strip, so there is nobody to lose to. -->
<script lang="ts" module>
  export type FrameOf = { id: string; art: string; look?: string; by: string; face: string };
</script>
<script lang="ts">
  import { scrubbing, type Scrub } from './scrub.svelte'; import { useMoves } from '../../../system/feel';
  let { frames, total, scrub, only = null, said, label }: { frames: FrameOf[]; total: number; scrub: Scrub; only?: string | null; said: (i: number) => string; label: string } = $props();
  const moves = useMoves(); let width = $state(700); const per = $derived(width < 480 ? 4 : total > 24 ? 10 : 6), w = $derived(width / per), h = $derived(w * .72 + 30), at = $derived(scrub.at), rows = $derived(Math.ceil(total / per));
  const find = (x: number, y: number) => { const i = Math.floor(y / (h + 8)) * per + Math.min(per - 1, Math.max(0, Math.floor(x / w))); return i >= 0 && i < total ? i : null; };
</script>
<div class="plot" bind:clientWidth={width} style={`--w:${w}px;--h:${h}px`} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={total} aria-valuenow={(at ?? 0) + 1} aria-valuetext={said(at ?? 0)} {@attach scrubbing({ scrub, count: () => total, find, step: (f, k) => f + (k === 'ArrowDown' ? per : k === 'ArrowUp' ? -per : k === 'ArrowRight' ? 1 : -1) })}>
  {#each Array(rows) as _, r}<div class="film" style:width={`${Math.min(per, total - r * per) * w}px`}>{#each Array(Math.min(per, total - r * per)) as _, c}{@const i = r * per + c}{@const f = frames[i]}
    <span class="frame" class:back={(at !== null && at !== i) || (only !== null && f?.by !== only)} class:lit={at === i}>{#if f}<img src={f.art} alt="" draggable="false" style:filter={f.look} in:moves.pop={{ from: .7 }} style:animation-delay={`calc(${i} * var(--step))`} /><img class="face" src={f.face} alt="" draggable="false" />{:else}<b>{i + 1}</b>{/if}</span>{/each}</div>{/each}
</div>
<style>
  .plot { display: grid; gap: 8px; } .film { position: relative; display: flex; height: var(--h); padding-block: 15px; border-radius: 6px; background: #1a1716; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .1), 0 8px 20px rgb(0 0 0 / .4); --holes: repeating-linear-gradient(90deg, transparent 0 5px, rgb(255 255 255 / .28) 5px 12px, transparent 12px 17px); } .film::before, .film::after { content: ''; position: absolute; inset-inline: 2px; height: 6px; background: var(--holes); border-radius: 2px; } .film::before { top: 4.500px; } .film::after { bottom: 4.500px; }
  .frame { position: relative; flex: none; width: calc(var(--w) - 4px); margin-inline: 2px; border-radius: 4px; background: rgb(255 214 170 / .055); display: grid; place-items: center; transition: opacity .16s; } .back { opacity: .28; } .lit { outline: 2px solid #fff; outline-offset: 1px; z-index: 1; } b { font: 750 18px/1 var(--chart-family); color: rgb(255 255 255 / .34); } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: 4px; } .face { inset: auto 6px 6px auto; width: 24px; height: 24px; border-radius: 50%; box-shadow: 0 0 0 2px #15171d; }
</style>
