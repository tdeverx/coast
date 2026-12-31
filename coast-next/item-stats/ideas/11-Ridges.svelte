<!-- 11. A season as a mountain range, as high as each episode was liked. The next season stands behind it, so a good one towers over the others. -->
<script lang="ts">
  import { Cut, Stage, Words, range, show, smooth, type Point } from '../lib';
  const stars = [8.5, 8.7, 8.1, 9.0, 8.9, 8.6, 8.4, 8.0, 7.8, 8.9, 8.7, 9.6], eps = show.episodes;
  const says = (at?: number) => { const i = at ?? 11, one = eps[i]!; return at === undefined ? { big: 'It ends on a high', line: 'Season 2, episode 6 is the best of all 12, at 9.6' } : { big: stars[i]!.toFixed(1), line: `Season ${one.season}, episode ${one.number}: ${one.name}` }; };
</script>

<Stage no={11} name="The ups and downs" count={12} tall {says} needs="Trakt and TMDB have stars for every episode, Coast asks for them of the show only">
  {#snippet svg({ w, h, phone, at })}
    {#each [2, 1] as season (season)}
      {@const from = (season - 1) * 6}{@const foot = season === 2 ? h * 0.74 : h}{@const step = w / 6}{@const high = (n: number) => foot - (((stars[from + n] ?? 7.6) - 7) / 2.6) * h * 0.72}
      {@const line = [[0, high(0) + h * 0.1], ...range(6).map((n): Point => [(n + 0.5) * step, high(n)]), [w, high(5) + h * 0.14]] as Point[]}{@const d = `M${smooth(line)}L${w} ${h}L0 ${h}Z`}
      {#if season === 1}<g style:filter="none"><path {d} fill="var(--canvas)" transform="translate(0 {phone ? -4 : -6})" /></g>{/if}
      {#each range(6) as n (n)}<Cut art={eps[from + n]!.art} {d} x={n * step} y={foot - h * 0.86} w={step + 1} h={h - foot + h * 0.86} at={from + n} n={n / 6 + (2 - season) * 0.2} aside={at !== undefined && at !== from + n} />{/each}
    {/each}
  {/snippet}
  {#snippet children({ box, h })}<span class="wash" style:height="{h}px"></span><Words x={box.x} y={h - 44} text="Season 1" role="title" side="start" n={0.8} z={3} /><Words x={box.x} y={h * 0.74 - 70} text="Season 2" role="title" side="start" n={0.8} z={3} />{/snippet}
</Stage>

<style>
  /* So the seasons can be read on whatever is behind them. */
  .wash { position: absolute; inset: auto auto 0 0; width: 30%; pointer-events: none; opacity: calc(var(--opacity-shade) * var(--out)); background: linear-gradient(to right, var(--canvas), transparent); }
</style>
