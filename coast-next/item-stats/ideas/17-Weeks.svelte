<!-- 17. The weeks you spent with it, wound up: once round is one week, so what is a habit stands in line. -->
<script lang="ts">
  import { Pic, Stage, Words, range, show, type Point } from '../lib';
  const eps = show.episodes, days = [3, 10, 17, 19, 24, 26, 31, 38, 40, 45, 52, 54], names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const says = (at?: number) => (at === undefined ? { big: 'Your Thursday show', line: '8 of 12 episodes on a Thursday, for 8 weeks' } : { big: names[days[at]! % 7]!, line: `Week ${Math.floor(days[at]! / 7) + 1}, ${eps[at]!.name}` });
</script>

<Stage no={17} name="Your day for it" count={12} tall {says}>
  {#snippet svg({ w, h, box, phone })}
    {@const rx = phone ? box.w / 2 - 24 : Math.min(box.w / 2 - 60, h * 0.95)}{@const ry = h / 2 - 28}{@const spot = (day: number): Point => { const a = ((day % 7) / 7) * 2 * Math.PI - Math.PI / 2, r = 0.16 + 0.84 * (day / 56); return [w / 2 + Math.cos(a) * rx * r, h / 2 + Math.sin(a) * ry * r]; }}
    <path class="hair comes" d="M{range(56 * 6 + 1).map((n) => spot(n / 6).map((v) => v.toFixed(1)).join(' ')).join('L')}" />
  {/snippet}
  {#snippet children({ w, h, box, phone, at })}
    {@const rx = phone ? box.w / 2 - 24 : Math.min(box.w / 2 - 60, h * 0.95)}{@const ry = h / 2 - 28}
    {#each days as day, i (day)}{@const a = ((day % 7) / 7) * 2 * Math.PI - Math.PI / 2}{@const r = 0.16 + 0.84 * (day / 56)}{@const size = (phone ? 30 : 48) + r * (phone ? 26 : 56)}<Pic art={eps[i]!.art} x={w / 2 + Math.cos(a) * rx * r - size / 2} y={h / 2 + Math.sin(a) * ry * r - size / 2} w={size} h={size} corner={999} at={i} n={i / 12} z={i + 1} aside={at !== undefined && at !== i} />{/each}
    {#each names as name, i (name)}{@const a = (i / 7) * 2 * Math.PI - Math.PI / 2}{#if i !== 3 && i !== 5}<Words x={w / 2 + Math.cos(a) * (rx + (phone ? 0 : 30))} y={h / 2 + Math.sin(a) * (ry + 16) - 8} text={phone ? name.slice(0, 3) : name} quiet n={0.8} />{/if}{/each}
  {/snippet}
</Stage>
