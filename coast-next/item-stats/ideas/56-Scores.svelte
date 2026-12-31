<!-- 56. The list at the end of a machine in an arcade: everyone's hours, as large as the page. -->
<script lang="ts">
  import { Stage, Who, face } from '../lib';
  const all = [{ who: 'Joss', hours: 64 }, { who: 'Mira', hours: 41 }, { who: 'You', hours: 12 }, { who: 'Theo', hours: 9 }, { who: 'Ana', hours: 3 }], says = (at?: number) => (at === undefined ? { big: 'Third place', line: '29 more hours and you are past Mira' } : { big: `${all[at]!.hours} hours`, line: `${all[at]!.who}, ${['finished it twice', 'finished it', '40% of the story', 'gave up at the bridge', 'only just began'][at]}` });
</script>

<Stage no={56} name="High scores" count={all.length} tall {says}>
  {#snippet children({ h, box, at })}
    {@const high = h / all.length}{@const size = Math.min(high * 1.02, box.w * 0.17)}
    {#each all as { who, hours }, i (who)}
      <span class="line comes" class:off={who !== 'You' && at !== i} class:aside={at !== undefined && at !== i} data-at={i} style:--n={i / 6} style:left="{box.x}px" style:width="{box.w}px" style:top="{i * high}px" style:height="{high}px" style:font-size="{size}px"><b>{i + 1}</b><i></i><b>{who}</b><b class="end">{hours}</b></span>
      <Who who={face(who)} x={box.x + size * 1.1} y={(i + 0.5) * high} size={size * 0.72} at={i} n={i / 6} aside={at !== undefined && at !== i} />
    {/each}
  {/snippet}
</Stage>

<style>
  .line { position: absolute; display: grid; grid-template-columns: 0.74em 0.96em 1fr auto; align-items: center; font: var(--text-hero); line-height: 1; letter-spacing: var(--tracking-tight); font-variant-numeric: tabular-nums; }
  .line:not(.aside).off { --strong: var(--opacity-off); }
  b { font-weight: inherit; }
</style>
