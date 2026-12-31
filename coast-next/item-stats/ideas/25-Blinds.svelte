<!-- 25. The hours you play it, as blinds: wide open when it is nearly always on, and shut when it never is. -->
<script lang="ts">
  import { Pic, Stage, Words, album, clock, range } from '../lib';
  const much = [34, 22, 9, 3, 0, 0, 2, 8, 12, 7, 6, 8, 10, 9, 8, 11, 16, 24, 30, 38, 52, 74, 92, 61], says = (at?: number) => (at === undefined ? { big: 'Around ten at night', line: '4 in 10 plays fall between nine and midnight' } : { big: much[at] ? `${Math.round((much[at]! / 536) * 100) || 'Under 1'}%` : 'Never', line: `Between ${clock(at)} and ${clock(at + 1)}` });
</script>

<Stage no={25} name="When it is on" count={24} {says}>
  {#snippet children({ h, box, phone, at })}
    {@const step = box.w / 24}{@const high = h - 28}
    {#each range(24) as i (i)}{@const hour = (i + 6) % 24}{@const w = Math.max(phone ? 1 : 2, (step - (phone ? 1 : 3)) * Math.pow(much[hour]! / 92, 0.75))}
      <span class="hit" data-at={hour} style:left="{box.x + i * step}px" style:width="{step}px" style:height="{h}px"></span>
      <Pic art={album.art} x={box.x + (i + 0.5) * step - w / 2} y={0} {w} h={high} of={{ x: box.x, y: 0, w: box.w, h: high }} at={hour} n={i / 24} corner={8} aside={at !== undefined && at !== hour} />
      {#if i % (phone ? 6 : 3) === 0}<Words x={box.x + (i + 0.5) * step} y={h - 18} text={clock(hour)} quiet n={i / 24} side={i ? 'middle' : 'start'} />{/if}
    {/each}
  {/snippet}
</Stage>

<style>
  .hit { position: absolute; top: 0; }
</style>
