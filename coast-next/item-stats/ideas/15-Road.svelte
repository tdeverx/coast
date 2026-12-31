<!-- 15. The show as a road, and everyone where they are on it. What is ahead of you stays in the dark, whoever is already there. -->
<script lang="ts">
  import { Pic, Stage, Who, face, range, show, smooth, smoothDown, type Point } from '../lib';
  const eps = show.episodes, on = [{ who: 'You', at: 8 }, { who: 'Mira', at: 11 }, { who: 'Joss', at: 5 }, { who: 'Devi', at: 8 }, { who: 'Ana', at: 2 }];
  const says = (at?: number) => (at === undefined ? { big: 'Devi is with you', line: 'Mira is done, Joss is 3 behind, and Ana just began' } : { big: `Episode ${at + 1}`, line: at > 8 ? 'Still ahead of you' : eps[at]!.name });
</script>

<Stage no={15} name="Where everyone is" count={12} tall {says}>
  {#snippet svg({ w, h, box, phone })}
    {@const p = range(12).map((i): Point => (phone ? [w / 2 + Math.sin(i * 1.15) * w * 0.3, 26 + (i / 11) * (h - 52)] : [box.x + 60 + (i / 11) * (box.w - 120), h / 2 + Math.sin(i * 1.05) * h * 0.3]))}{@const draw = phone ? smoothDown : smooth}
    <path class="thread off comes" d="M{draw(p)}" /><path class="thread comes" d="M{draw(p.slice(0, 9))}" style:--n="0.4" />
  {/snippet}
  {#snippet children({ w, h, box, phone, at })}
    {@const place = (i: number): Point => (phone ? [w / 2 + Math.sin(i * 1.15) * w * 0.3, 26 + (i / 11) * (h - 52)] : [box.x + 60 + (i / 11) * (box.w - 120), h / 2 + Math.sin(i * 1.05) * h * 0.3])}{@const size = phone ? 46 : 104}
    {#each eps as { art }, i (i)}{@const [x, y] = place(i)}<Pic {art} x={x - size / 2} y={y - size / 2} w={size} h={size} corner={999} at={i} n={i / 12} shade={i > 8 ? 0.75 : 0} aside={at !== undefined && at !== i} />{/each}
    {#each on as { who, at: i }, n (who)}{@const [x, y] = place(i)}{@const two = on.slice(0, n).filter((one) => one.at === i).length}<Who who={face(who)} x={phone ? x + (x > w / 2 ? -1 : 1) * (46 + two * 40) : x + two * 48 - (on.filter((one) => one.at === i).length - 1) * 24} y={phone ? y : y + (Math.sin(i * 1.05) > 0 ? -1 : 1) * (size / 2 + 30)} size={phone ? 34 : 44} n={0.6 + n / 8} at={i} z={3} />{/each}
  {/snippet}
</Stage>
