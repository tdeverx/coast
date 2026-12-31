<!-- 20. All the time you gave it, as large as the page, made of everything you saw. -->
<script lang="ts">
  import { Stage, range, show } from '../lib';
  const eps = show.episodes, says = () => ({ big: 'More than a night', line: '9 hours and 47 minutes with Loki, 3 of them for the second time' });
</script>

<Stage no={20} name="All of it together" tall {says}>
  {#snippet svg({ h, box, phone })}
    {@const lines = phone ? ['9h', '47m'] : ['9h 47m']}{@const high = h / lines.length}{@const tile = phone ? 44 : 74}
    <defs><pattern id="hours" width={tile * 4} height={tile * 0.62 * 3} patternUnits="userSpaceOnUse">{#each range(12) as i (i)}<image href={eps[(i * 5) % 12]!.art} x={(i % 4) * tile} y={Math.floor(i / 4) * tile * 0.62} width={tile - 2} height={tile * 0.62 - 2} preserveAspectRatio="xMidYMid slice" />{/each}</pattern></defs>
    {#each lines as line, i (line)}{@const size = Math.min(high / 0.76, box.w / (line.length * 0.6))}<text class="comes" x={box.x} y={high * i + high / 2 + size * 0.36} style:font-size="{size}px" textLength={box.w} lengthAdjust="spacingAndGlyphs" fill="url(#hours)" style:--n={i * 0.3}>{line}</text>{/each}
  {/snippet}
</Stage>

<style>
  text { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
</style>
