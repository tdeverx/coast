<!-- 52. The way that is left, seen from where you stand: a gate for the story, one for everything beside it, and one for all there is. Point at a gate to walk to it. -->
<script lang="ts">
  import { Cut, Stage, Walk, Words, game, range, round } from '../lib';
  const gates = [{ at: 30, says: 'The story' }, { at: 42, says: 'With the extras' }, { at: 58, says: 'Everything' }], you = 12, says = (at?: number) => (at === undefined ? { big: '18 hours to the end', line: 'You are 12 hours in. The story takes most people about 30' } : { big: `${gates[at]!.at - you} hours from here`, line: `${gates[at]!.says}, about ${gates[at]!.at} hours in all` });
</script>

<Stage no={52} name="How far it still is" count={3} tall {says}>
  {#snippet children({ w, h, at })}
    <Walk to={at === undefined ? you : gates[at]!.at - 6}>{#snippet children(from)}
      {@const near = (hour: number) => 1 / (1 + (hour - from) / 30)}{@const end = near(66)}{@const wide = Math.min(w * 0.96, h * 2.1)}
      <svg aria-hidden="true">
        {#each range(13).map((i) => i * 5).filter((hour) => hour > from).reverse() as hour (hour)}{@const s = near(hour)}<path class="hair comes" style:--strong={Math.min(1, s)} d={round(w / 2 - (wide / 2) * s, h / 2 - (h / 2) * s, wide * s, h * s, 48 * s)} />{/each}
        <Cut art={game.wide} d={round(w / 2 - (wide / 2) * end, h / 2 - (h / 2) * end, wide * end, h * end, 48 * end)} x={w / 2 - (wide / 2) * end} y={h / 2 - (h / 2) * end} w={wide * end} h={h * end} n={0.6} aside={at !== undefined && at !== 2} />
        {#each gates.map((gate, i) => ({ ...gate, i })).reverse() as { at: hour, i } (i)}
          {@const s = near(hour)}{@const gw = wide * s}{@const gh = h * s}{@const deep = 0.05 * Math.min(gw, gh * 1.4)}
          <Cut art={game.wide} d={round(w / 2 - gw / 2, h / 2 - gh / 2, gw, gh, 48 * s) + round(w / 2 - gw / 2 + deep, h / 2 - gh / 2 + deep, gw - 2 * deep, gh - 2 * deep, Math.max(4, 48 * s - deep))} x={w / 2 - gw / 2} y={h / 2 - gh / 2} w={gw} h={gh} at={i} n={0.5 - i / 6} aside={at !== undefined && at !== i} />
          <path class="hit" data-at={i} d={round(w / 2 - gw / 2, h / 2 - gh / 2, gw, gh)} />
        {/each}
      </svg>
      {#each gates as { at: hour }, i (i)}{@const s = near(hour)}{@const gh = h * s}{@const deep = 0.05 * Math.min(wide * s, gh * 1.4)}<Words x={w / 2} y={h / 2 + gh / 2 - deep - (s > 0.6 ? 36 : 20)} text="{hour}h" role={s > 0.6 ? 'title' : 'small'} at={i} n={0.6} />{/each}
    {/snippet}</Walk>
  {/snippet}
</Stage>

<style>
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
</style>
