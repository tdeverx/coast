<!-- 15. The show as one long, calm road that scrolls sideways, and everyone where they are on it. It opens where you are. What is ahead of you stays in the dark, whoever is already there. -->
<script lang="ts">
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { Pic, Stage, Who, face, range, show, type Point } from '../lib';
  const link = useLink(), eps = show.episodes, you = 8, on = [{ who: 'You', at: 8 }, { who: 'Mira', at: 11 }, { who: 'Joss', at: 5 }, { who: 'Devi', at: 8 }, { who: 'Ana', at: 2 }];
  const says = (at?: number) => (at === undefined ? { big: 'Devi is with you', line: 'Mira is done, Joss is 3 behind, and Ana just began' } : { big: `Episode ${at + 1}`, line: at > you ? 'Still ahead of you' : eps[at]!.name });
  /** One slow wave, the same all the way along. Its line is drawn from many points of the wave itself, so it never bends at an episode. */
  const wave = (x: number, step: number, h: number) => h / 2 - Math.sin((x / step) * 0.9) * h * 0.2;
  const line = (from: number, to: number, step: number, h: number, start: number) => `M${range(Math.ceil((to - from) * 24) + 1).map((n) => { const x = Math.min(to, from + n / 24) * step; return `${(start + x).toFixed(1)} ${wave(x, step, h).toFixed(1)}`; }).join('L')}`;
  const open = (to: number) => (node: HTMLElement) => { node.scrollLeft = to; };
</script>

<Stage no={15} name="Where everyone is" count={12} tall {says}>
  {#snippet children({ w, h, box, phone, at })}
    {@const size = phone ? 116 : 176}{@const step = size * 1.5}{@const start = box.x + size / 2}{@const place = (i: number): Point => [start + i * step, wave(i * step, step, h)]}
    <div class="road" onscroll={(event) => link.moved([event.currentTarget])} {@attach open(start + you * step - w * (phone ? 0.5 : 0.62))}>
      <div class="all" style:width="{start + 11 * step + size / 2 + box.x}px">
        <svg aria-hidden="true"><path class="thread off comes" d={line(you, 11, step, h, start)} /><path class="thread comes" d={line(0, you, step, h, start)} /></svg>
        {#each eps as { art }, i (i)}{@const [x, y] = place(i)}<Pic {art} x={x - size / 2} y={y - size / 2} w={size} h={size} corner={999} at={i} n={Math.max(0, i - 5) / 10} shade={i > you ? 0.72 : 0} aside={at !== undefined && at !== i} />{/each}
        {#each on as { who, at: i }, n (who)}{@const [x, y] = place(i)}{@const two = on.slice(0, n).filter((one) => one.at === i).length}{@const turn = 0.72 + two * 1.05}<Who who={face(who)} x={x + Math.cos(turn) * size * 0.5} y={y + Math.sin(turn) * size * 0.5} size={phone ? 44 : 64} n={0.5 + n / 10} at={i} z={3} />{/each}
      </div>
    </div>
  {/snippet}
</Stage>

<style>
  .road { position: absolute; inset: 0; overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: none; touch-action: pan-x pan-y; }
  .all { position: relative; height: 100%; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
