<!-- 70. The game as a mountain: as long as it takes, with everyone as far up as they got. -->
<script lang="ts">
  import { Cut, Stage, Who, Words, face, game, smooth, type Point } from '../lib';
  const whole = 62, gates = [{ at: 30, says: 'The story' }, { at: 42, says: 'Extras' }, { at: 58, says: 'Everything' }], on = [{ who: 'Ana', hours: 3, says: 'Only just began' }, { who: 'You', hours: 12, says: '18 hours to the end of the story' }, { who: 'Mira', hours: 41, says: 'Done with the story, and most of the rest' }, { who: 'Joss', hours: 58, says: 'Has all of it' }];
  const says = (at?: number) => (at === undefined ? { big: 'Mira is past the end', line: 'You are 12 hours up. The story ends at about 30' } : { big: `${on[at]!.who}, ${on[at]!.hours} hours`, line: on[at]!.says });
  /** How high it is after so many hours: it climbs to each of the three, with a dip after. */
  const ridge: Point[] = [[0, 0.06], [8, 0.24], [14, 0.2], [30, 0.62], [35, 0.52], [42, 0.8], [47, 0.7], [58, 1], [62, 0.86]];
  const high = (hour: number) => { const i = Math.max(1, ridge.findIndex(([x]) => x >= hour)), [ax, ay] = ridge[i - 1]!, [bx, by] = ridge[i]!, t = (hour - ax) / (bx - ax); let u = t; for (let n = 0; n < 6; n++) { const x = 1.5 * u * (1 - u) * (1 - u) + 1.5 * u * u * (1 - u) + u ** 3, d = 1.5 * (1 - u) ** 2 + 3 * u * u - 0; u -= (x - t) / Math.max(0.4, d); } return ay + (by - ay) * (3 * u * u - 2 * u ** 3); };
</script>

<Stage no={70} name="How far everyone got" count={on.length} tall {says}>
  {#snippet svg({ w, h, phone, at })}
    {@const foot = h - 28}{@const top = phone ? 64 : 96}{@const x = (hour: number) => (hour / whole) * w}{@const y = (share: number) => foot - share * (foot - top)}{@const all = ridge.map(([hour, share]): Point => [x(hour), y(share)])}{@const wide = Math.max(foot, w * 0.56)}{@const far = x(on[at ?? 1]!.hours)}
    <g style:opacity="0.42"><Cut art={game.wide} d="M{smooth(all)}V{foot}H0Z" x={0} y={foot - wide} {w} h={wide} /></g>
    <clipPath id="ridge-far"><rect x="0" y="0" width={far} height={h} /></clipPath><g clip-path="url(#ridge-far)"><Cut art={game.wide} d="M{smooth(all)}V{foot}H0Z" x={0} y={foot - wide} {w} h={wide} n={0.3} /></g>
    {#each gates as { at: hour }, i (hour)}<path class="hair comes" style:--n={0.5 + i / 8} d="M{x(hour)} {y(high(hour))}V{foot}" />{/each}
  {/snippet}
  {#snippet children({ w, h, box, phone, at })}
    {@const foot = h - 28}{@const top = phone ? 64 : 96}{@const size = phone ? 40 : 64}{@const x = (hour: number) => (hour / whole) * w}
    {#each gates as { at: hour, says: name }, i (hour)}<Words x={Math.min(x(hour), w - box.x - (phone ? 26 : 34))} y={h - 20} text={phone ? `${hour}h` : `${name}, ${hour}h`} quiet n={0.5 + i / 8} />{/each}
    {#each on as { who, hours }, i (who)}<Who who={face(who)} x={Math.max(box.x + size / 2, Math.min(w - box.x - size / 2, x(hours)))} y={foot - high(hours) * (foot - top) - size / 2 + 4} {size} at={i} n={0.6 + i / 8} z={2} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
</Stage>
