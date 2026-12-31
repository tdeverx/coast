<!-- 4. One star, filled as high as you gave it. Everyone else stands at the height of theirs. -->
<script lang="ts">
  import { Cut, Stage, Who, Words, eased, face, movie, star } from '../lib';
  const by = [{ who: 'Mira', stars: 5 }, { who: 'You', stars: 4.5 }, { who: 'Devi', stars: 4 }, { who: 'Joss', stars: 3.5 }, { who: 'Ana', stars: 2.5 }, { who: 'Trakt', stars: 3.9, says: '78%' }, { who: 'TMDB', stars: 3.65, says: '7.3' }];
  const says = (at?: number) => { const one = by[at ?? 1]!; return { big: one.says ?? String(one.stars), line: one.who === 'You' ? 'What you gave it. Higher than most, half a star under Mira' : one.says ? `What people on ${one.who} think of it` : `What ${one.who} gave it` }; };
</script>

<Stage no={4} name="One star for everyone" count={by.length} tall low {says}>
  {#snippet svg({ w, h, box, at })}
    {@const r = Math.min(box.w * 0.46, h * 0.56)}{@const x = w / 2}{@const y = r + 4}{@const d = eased(star(x, y, r), r * 0.12)}{@const high = r * 1.809}{@const level = (n: number) => y - r + high * (1 - n / 5)}
    <path {d} class="ahead comes" />
    <Cut art={movie.large} d={`${d}`} x={x - r} y={y - r} w={2 * r} h={2 * r} n={0.2} aside />
    <clipPath id="star-level"><rect x={x - r} y={level(by[at ?? 1]!.stars)} width={2 * r} height={high * 1.2} /></clipPath>
    <g clip-path="url(#star-level)"><Cut art={movie.large} {d} x={x - r} y={y - r} w={2 * r} h={2 * r} /></g>
    {#each by as { who, stars }, i (who)}{@const site = i > 4}{@const left = site ? w - box.x : box.x}<path class="hair comes" style:--n={0.4 + i / 12} d="M{left + (site ? -76 : 52)} {level(stars)}H{x}" />{/each}
  {/snippet}
  {#snippet children({ w, h, box, at })}
    {@const r = Math.min(box.w * 0.46, h * 0.56)}{@const level = (n: number) => 4 + r * 1.809 * (1 - n / 5)}
    {#each by as { who, stars, says }, i (who)}{#if i > 4}<Words x={w - box.x} y={level(stars) - 10 + (i === 5 ? -6 : 8)} text={`${who} ${says}`} role="body" side="end" at={i} n={0.4 + i / 12} />{:else}<Who who={face(who)} x={box.x + 22 + (i % 2) * 48} y={Math.max(22, level(stars))} at={i} n={0.4 + i / 12} aside={at !== undefined && at !== i} />{/if}{/each}
  {/snippet}
</Stage>
