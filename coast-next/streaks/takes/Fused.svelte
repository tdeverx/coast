<!-- 4. Nights that follow each other flow into one, like drops of glass. What is still ahead is loose. -->
<script lang="ts">
  import Said from '../Said.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const id = $props.id(), GAP = 6;
  /** The number stands where the first of them would. */
  const block = 2, under = 2;
  /** As large as they can be, with a place for every one of the longest there ever was. */
  const across = $derived.by(() => { const some = w > h * 1.5 ? [6, 8] : h > w * 1.5 ? [3, 4] : w < 200 ? [4] : [4, 5, 6]; return some.find((many) => many * Math.round((many * h) / w) - block * under >= streak.best) ?? some.at(-1)!; });
  const pitch = $derived((w + GAP) / across), down = $derived(Math.round((h + GAP) / pitch)), r = $derived((pitch - GAP) / 2);
  /** From the foot up, there and back, and past the number at its side. */
  const places = $derived.by(() => {
    const all: { x: number; y: number }[] = [];
    for (let row = down - 1; row >= 0; row--) {
      const start = row < under ? block : 0, right = (under - row) % 2 === 0;
      const line = Array.from({ length: across - start }, (_, n) => ({ x: (start + n) * pitch + r, y: row * pitch + r }));
      all.push(...(right ? line : line.reverse()));
    }
    return all;
  });
  const shown = $derived(Math.min(streak.times.length, places.length)), first = $derived(streak.times.length - shown);
  /** Half of what joins two drops, towards `dx`, `dy`. by hand: it lets go of the drop at 40 degrees and is nearly half as thick in the middle */
  const neck = (x: number, y: number, dx: number, dy: number) => {
    const a = (40 * Math.PI) / 180, thin = r * 0.42, far = pitch / 2 + 0.4, c = (r - thin * Math.sin(a)) / Math.cos(a);
    const at = (along: number, side: number) => `${x + dx * along - dy * side} ${y + dy * along + dx * side}`;
    return `M${at(0, 0)}L${at(r * Math.cos(a), r * Math.sin(a))}Q${at(c, thin)} ${at(far, thin)}L${at(far, -thin)}Q${at(c, -thin)} ${at(r * Math.cos(a), -r * Math.sin(a))}Z`;
  };
  const shape = (n: number) => {
    const { x, y } = places[n]!, near = [n && places[n - 1], n < shown - 1 && grown > first + n + 1 && places[n + 1]];
    return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z` + near.map((other) => (other ? neck(x, y, Math.sign(other.x - x), Math.sign(other.y - y)) : '')).join('');
  };
</script>

<svg width={w} height={h}>
  {#each places as { x, y }, n (n)}{#if n >= shown && first + n < streak.best}<circle class="ahead" cx={x} cy={y} r={r * 0.3} />{/if}{/each}
  {#each { length: shown }, n}{@const i = first + n}{@const { x, y } = places[n]!}
    <clipPath id="{id}-{n}"><path d={shape(n)} clip-rule="nonzero" /></clipPath>
    <g clip-path="url(#{id}-{n})" data-time={i} opacity={there(grown, i)}>
      <image href={streak.times[i]!.wide} x={x - pitch / 2 - 1} y={y - pitch / 2 - 1} width={pitch + 2} height={pitch + 2} preserveAspectRatio="xMidYMid slice" />
      <rect class="back" x={x - pitch / 2 - 1} y={y - pitch / 2 - 1} width={pitch + 2} height={pitch + 2} opacity={lit !== undefined && lit !== i ? lift * 0.6 : 0} />
    </g>
  {/each}
</svg>
<div class="said" style:max-width="{block * pitch - GAP}px" style:height="{under * pitch - GAP}px"><Said {streak} {grown} {lit} {lift} /></div>

<style>
  svg { position: absolute; inset: 0; }
  .ahead { fill: var(--fill-ahead); }
  .back { fill: var(--canvas); }
  .said { position: absolute; top: 0; left: 0; display: grid; align-content: center; }
</style>
