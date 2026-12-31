<!-- 1. Every year you watched it, as large as the page, cut out of the movie. -->
<script lang="ts">
  import { Stage, many, movie } from '../lib';
  const seen = [{ year: 2015, who: 'With Rowan, on 26 April. You gave it 4', scene: 7 }, { year: 2018, who: 'With Mira and Joss, on 21 April. You gave it 3.5', scene: 4 }, { year: 2021, who: 'On your own, on 9 January', scene: 8 }, { year: 2026, who: 'A party of 4, on 14 November. You gave it 4.5', scene: 11 }];
  const says = (at?: number) => (at === undefined ? { big: many(seen.length, 'time'), line: 'About once every three years, last in November' } : { big: String(seen[at]!.year), line: seen[at]!.who });
</script>

<Stage no={1} name="The years you saw it" count={seen.length} tall {says}>
  {#snippet children({ box, phone, at })}
    {@const across = phone ? 1 : 2}{@const w = box.w / across}{@const h = box.h / (seen.length / across)}{@const size = Math.min(w / 2.32, h / 0.78)}
    <svg class="all" aria-hidden="true">
      {#each seen as { year, scene }, i (year)}
        {@const x = box.x + (i % across) * w}{@const y = Math.floor(i / across) * h}
        <clipPath id="year-{year}"><text {x} y={y + h * 0.5 + size * 0.36} style:font-size="{size}px" textLength={w - 12} lengthAdjust="spacingAndGlyphs">{year}</text></clipPath>
        <g class="comes" class:aside={at !== undefined && at !== i} style:--n={i / 4} data-at={i}><g clip-path="url(#year-{year})"><image href={movie.scenes[scene]!.art} {x} {y} width={w} height={h} preserveAspectRatio="xMidYMid slice" /></g><rect class="hit" {x} {y} width={w} height={h} /></g>
      {/each}
    </svg>
  {/snippet}
</Stage>

<style>
  .all { position: absolute; inset: 0; width: 100%; height: 100%; }
  text { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
</style>
