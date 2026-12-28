<!-- 5. Tonight as a moon. It is full on the night it is the longest there ever was. -->
<script lang="ts">
  import Said from '../Said.svelte';
  import { there, type Take } from '../streak';
  let { streak, w, h, grown, lit, lift }: Take = $props();
  const id = $props.id(), many = $derived(streak.times.length), lying = $derived(w > h * 1.5), tall = $derived(h > w * 1.5), small = $derived(Math.max(w, h) < 200);
  const R = $derived((Math.min(w, h) / 2) * (small ? 0.84 : lying || tall ? 1 : 0.72));
  /** Each earlier night is smaller and further round, until they are too small to see. */
  const moons = $derived.by(() => {
    const all = [{ i: many - 1, x: w - R, y: h - R, r: R }];
    if (small) return all;
    if (!lying && !tall) {
      // Round the large one, against the clock.
      let r = R * 0.3, turn = -Math.PI / 2 + 0.12;
      for (let i = many - 2; i >= 0 && r > 5; i--) {
        const far = R + 8 + r, x = w - R + Math.cos(turn) * far, y = h - R + Math.sin(turn) * far;
        if (x - r < 0 || y + r > h) break;
        all.push({ i, x, y, r });
        turn -= (r * 1.88 + 8) / far; r *= 0.88;
      }
      return all;
    }
    let x = w - R, y = h - R, r = R, turn = lying ? Math.PI + 0.36 : -Math.PI / 2 + 0.42;
    for (let i = many - 2; i >= 0 && r > 5; i--) {
      const next = r * (r === R ? 0.32 : 0.86), far = r + next + 8;
      x += Math.cos(turn) * far; y += Math.sin(turn) * far; r = next; turn = lying ? Math.PI + 0.03 : -Math.PI / 2 + 0.02;
      if (x - r < 0 || y - r < 0) break;
      all.push({ i, x, y, r });
    }
    return all;
  });
  /** The part that is lit, at this share of a full one. */
  const phase = (x: number, y: number, r: number, full: number) => `M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}A${Math.abs(1 - 2 * full) * r} ${r} 0 0 ${full > 0.5 ? 1 : 0} ${x} ${y - r}Z`;
</script>

<svg width={w} height={h}>
  <radialGradient id="{id}-ball" cx="0.6" cy="0.4" r="0.62"><stop class="clear" offset="0.6" /><stop class="dark" offset="1" /></radialGradient>
  {#each moons as { i, x, y, r } (i)}{@const now = i === many - 1}{@const full = ((now ? Math.min(many, grown) : i + 1) / streak.best)}{@const box = { x: x - r, y: y - r, width: 2 * r, height: 2 * r, preserveAspectRatio: 'xMidYMid slice' }}
    <clipPath id="{id}-{i}"><circle cx={x} cy={y} {r} /></clipPath>
    <filter id="{id}-soft-{i}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={r * 0.045} /></filter>
    <mask id="{id}-lit-{i}" maskUnits="userSpaceOnUse" x={x - 2 * r} y={y - 2 * r} width={4 * r} height={4 * r}><path class="light" d={phase(x, y, r * 1.02, full)} filter="url(#{id}-soft-{i})" /></mask>
    <g clip-path="url(#{id}-{i})" data-time={i} opacity={now ? 1 : there(grown, i)}>
      <circle class="night" cx={x} cy={y} {r} /><image class="unlit" href={streak.times[i]!.wide} {...box} />
      <g mask="url(#{id}-lit-{i})"><image href={streak.times[i]!.wide} {...box} /></g>
      <circle cx={x} cy={y} {r} fill="url(#{id}-ball)" />
      <circle class="shade" cx={x} cy={y} {r} opacity={lit !== undefined && lit !== i ? lift * 0.6 : 0} />
    </g>
  {/each}
</svg>
<div class="said" class:foot={lying}><Said {streak} {grown} {lit} {lift} /></div>

<style>
  svg { position: absolute; inset: 0; overflow: visible; }
  .night { fill: var(--fill-ahead); }
  .unlit { opacity: var(--opacity-shimmer); }
  .light { fill: var(--ink); }
  .shade { fill: var(--canvas); }
  .clear { stop-color: var(--canvas); stop-opacity: 0; }
  .dark { stop-color: var(--canvas); stop-opacity: var(--opacity-shade); }
  .said { position: absolute; top: 0; left: 0; max-width: 100%; }
  .foot { top: auto; bottom: 0; }
</style>
