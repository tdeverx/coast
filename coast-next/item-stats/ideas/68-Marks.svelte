<!-- 68. Every issue on one pile, seen from the side, and everyone's bookmark sticking out of it. -->
<script lang="ts">
  import { Cut, Pic, Stage, Who, face, issues, range } from '../lib';
  const pages = 22, on = [{ who: 'Ana', in: 1, at: 0.6 }, { who: 'You', in: 3, at: 0.4 }, { who: 'Joss', in: 6, at: 0.2 }, { who: 'Mira', in: 10, at: 0.8 }], you = 3.4;
  const says = (at?: number) => (at === undefined ? { big: 'Mira is 7 ahead', line: 'You are in issue 4. Joss is three further, Ana two behind' } : { big: `Issue ${at + 1}`, line: on.find((one) => one.in === at)?.who.replace('You', 'You are here') ?? (at < you ? 'You read it' : 'Still ahead of you') });
</script>

<Stage no={68} name="Everyone’s bookmark" count={12} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const size = phone ? 40 : 64}{@const top = size + 28}{@const each = phone ? 3.6 : 1}{@const step = box.w / (12 * (pages / each))}{@const one = box.w / 12}
    {#each issues as { art }, i (i)}
      {@const x = box.x + i * one}{@const lines = range(Math.floor(pages / each)).map((n) => `M${x + n * step} ${n ? top + 8 : top}h${step * 0.6}V${h}h${-step * 0.6}Z`)}{@const read = lines.filter((_, n) => i + n / lines.length < you)}{@const rest = lines.filter((_, n) => i + n / lines.length >= you)}
      {#if read.length}<Cut {art} d={read.join('')} x={x - (h - top) / 6} y={top} w={(h - top) / 1.5} h={h - top} at={i} n={i / 12} aside={at !== undefined && at !== i} />{/if}
      {#if rest.length}<g style:opacity="0.34"><Cut {art} d={rest.join('')} x={x - (h - top) / 6} y={top} w={(h - top) / 1.5} h={h - top} at={i} n={i / 12} aside={at !== undefined && at !== i} /></g>{/if}
    {/each}
    {#each on as { who, in: i, at: far }, n (who)}<path class="thread comes" style:--n={0.6 + n / 8} d="M{box.x + (i + far) * one} {size / 2}V{h * 0.62}" />{/each}
  {/snippet}
  {#snippet children({ h, box, phone })}
    {@const size = phone ? 40 : 64}{@const one = box.w / 12}
    {#each issues as _, i (i)}<Pic x={box.x + i * one} y={0} w={one} {h} at={i} corner={0} n={3} />{/each}
    {#each on as { who, in: i, at: far }, n (who)}<Who who={face(who)} x={box.x + (i + far) * one} y={size / 2} {size} at={i} n={0.7 + n / 8} z={2} />{/each}
  {/snippet}
</Stage>
