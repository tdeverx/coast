<!-- 9. What it made, as large as the page, with what it cost standing in the corner of it. -->
<script lang="ts">
  import { Pic, Stage, Words, movie } from '../lib';
  const parts = [{ much: 1405, says: 'It made $1.41 billion', line: 'In cinemas, all over the world' }, { much: 365, says: 'It cost $365 million', line: 'To make, without what it took to sell it' }];
  const says = (at?: number) => (at === undefined ? { big: 'Almost 4 times back', line: 'It cost $365 million and made $1.41 billion' } : { big: parts[at]!.says, line: parts[at]!.line });
</script>

<Stage no={9} name="What it cost and what it made" count={2} tall {says} needs="TMDB knows both, Coast doesn’t ask for them yet">
  {#snippet children({ h, box, at })}
    {@const s = Math.sqrt(parts[1]!.much / parts[0]!.much)}{@const gap = 16}{@const w2 = (box.w - gap) * s}{@const h2 = (h - gap) * s}{@const whole = { x: box.x, y: 0, w: box.w, h }}
    <Pic art={movie.large} {...whole} at={0} shade={at === 0 ? 0 : 0.6} />
    <Pic art={movie.large} x={box.x + gap} y={h - gap - h2} w={w2} h={h2} at={1} n={0.5} corner={20 - 16 + 8} shade={at === 0 ? 0.6 : 0} />
    <Words x={box.x + box.w - gap} y={gap} text="$1.41 billion" role="title" side="end" n={0.5} z={2} />
    <Words x={box.x + 2 * gap} y={h - 2 * gap - 24} text="$365 million" role="title" side="start" n={0.8} z={2} />
  {/snippet}
</Stage>
