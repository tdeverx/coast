<!-- 19. How long it keeps you waiting: a season stands there whole, and every week without one is a dot. -->
<script lang="ts">
  import { Pic, Stage, circle, range, show } from '../lib';
  const parts = [{ is: 'season', no: 1, says: '6 episodes', line: '9 June to 14 July 2021' }, { is: 'wait', weeks: 117, says: '117 weeks', line: 'Between season 1 and season 2' }, { is: 'season', no: 2, says: '6 episodes', line: '5 October to 9 November 2023' }, { is: 'wait', weeks: 164, says: '164 weeks', line: 'Since the last episode. It has ended' }];
  const says = (at?: number) => (at === undefined ? { big: '3 years without', line: 'It ran for 12 weeks in all. The rest is waiting' } : { big: parts[at]!.says, line: parts[at]!.line });
</script>

<Stage no={19} name="The wait" count={4} {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const season = box.w * (phone ? 0.2 : 0.16)}{@const room = box.w - 2 * season - 48}{@const step = Math.sqrt((room * h) / 310)}{@const lines = Math.floor(h / step)}
    {#each [1, 3] as i (i)}{@const own = parts[i]!.weeks!}{@const x = i === 1 ? box.x + season + 16 : box.x + 2 * season + 32 + Math.ceil(117 / lines) * step + 16}
      <g data-at={i}><rect class="hit" x={x} y="0" width={Math.ceil(own / lines) * step} height={h} />{#each range(own) as n (n)}<path class="ink comes" style:--strong={at === undefined || at === i ? 'var(--opacity-shade)' : 'var(--opacity-shimmer)'} style:--n={n / own} d={circle(x + (Math.floor(n / lines) + 0.5) * step, ((n % lines) + 0.5) * (h / lines), step * 0.24)} />{/each}</g>
    {/each}
  {/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const season = box.w * (phone ? 0.2 : 0.16)}{@const room = box.w - 2 * season - 48}{@const step = Math.sqrt((room * h) / 310)}{@const lines = Math.floor(h / step)}
    {#each [0, 2] as i (i)}{@const x = i ? box.x + season + 32 + Math.ceil(117 / lines) * step : box.x}<Pic art={show.seasons[i / 2]!.tall} {x} y={0} w={season} {h} at={i} n={i / 3} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
</Stage>
