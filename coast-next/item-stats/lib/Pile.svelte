<!-- Round things that fall, hit each other and come to rest. They stop working once nothing moves, and the pointer pushes them. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { circle, dice, range, type Rect } from './draw';
  let { art, h, box, sizes, up, at }: { art: string; h: number; box: Rect; sizes: number[]; /** How many still hang on top. */ up: number; at?: number } = $props();
  type One = { x: number; y: number; vx: number; vy: number; r: number; turn: number };
  const link = useLink(), any = dice(9);
  let all = $state.raw<One[]>(untrack(() => sizes.map((r, i) => ({ r, x: box.x + r + any() * (box.w - 2 * r), y: -r - i * 90, vx: (any() - 0.5) * 60, vy: 0, turn: (any() - 0.5) * 60 })))), stop = () => {}, hand: { x: number; y: number } | undefined;
  /** One short step for everything: weight, walls, and pushing apart whatever overlaps. */
  const step = (now: One[], dt: number) => {
    for (const one of now) { one.vy += 2200 * dt; one.vx *= 0.995; one.x += one.vx * dt; one.y += one.vy * dt; one.turn += (one.vx * dt / one.r) * 57; }
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) { const a = now[i]!, b = now[j]!, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.r + b.r + 3 - d; if (over <= 0) continue; const nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, sa = mb / (ma + mb), sb = 1 - sa; a.x -= nx * over * sa; a.y -= ny * over * sa; b.x += nx * over * sb; b.y += ny * over * sb; const hit = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (hit < 0) { const by = hit * (hit < -120 ? 1.25 : 1); a.vx += by * nx * sa; a.vy += by * ny * sa; b.vx -= by * nx * sb; b.vy -= by * ny * sb; } }
      if (hand) for (const one of now) { const dx = one.x - hand.x, dy = one.y - hand.y, d = Math.hypot(dx, dy) || 1, over = one.r + 26 - d; if (over > 0 && d > one.r * 0.75) { one.x += (dx / d) * over; one.vx += (dx / d) * over * 6; one.vy += (dy / d) * over * 6; } }
      for (const one of now) { if (one.x < box.x + one.r) { one.x = box.x + one.r; one.vx = Math.abs(one.vx) * 0.3; } if (one.x > box.x + box.w - one.r) { one.x = box.x + box.w - one.r; one.vx = -Math.abs(one.vx) * 0.3; } if (one.y > h - one.r) { one.y = h - one.r; if (one.vy > 0) one.vy = one.vy > 120 ? -one.vy * 0.25 : 0; one.vx *= 0.94; } }
    }
  };
  const go = () => { stop(); let calm = 0, spent = 0; stop = link.run((dt) => { if (!dt) return true; const many = Math.max(1, Math.ceil(Math.min(dt, 0.12) / 0.012)), t = Math.min(dt, 0.12) / many, next = all.map((one) => ({ ...one })); for (let i = 0; i < many; i++) step(next, t); const most = Math.max(...next.map((one, i) => Math.hypot(one.x - all[i]!.x, one.y - all[i]!.y))) / (t * many); all = next; spent += dt; calm = most < 14 ? calm + dt : 0; return calm < 0.4 && spent < 12; }, { places: false }); };
  onMount(() => {
    if (link.still) { const next = all.map((one) => ({ ...one })); for (let i = 0; i < 900; i++) step(next, 0.012); all = next; } else go();
    return () => stop();
  });
  const push = (event: PointerEvent) => { if (link.still) return; const { left, top } = (event.currentTarget as Element).getBoundingClientRect(), was = hand; hand = { x: event.clientX - left, y: event.clientY - top }; if (!was || Math.hypot(was.x - hand.x, was.y - hand.y) > 2) go(); };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (pushing the pile says nothing that its parts do not say) -->
<div class="room" onpointermove={push} onpointerleave={() => (hand = undefined)}>
  <svg aria-hidden="true"><path class="ahead comes" d={range(up).map((i) => circle(box.x + ((i + 0.5) / up) * box.w, 18 + Math.sin(i * 1.9) * 8, Math.min(16, (box.w / up) * 0.3))).join('')} /></svg>
  {#each all as { x, y, r, turn }, i (i)}<span class:aside={at !== undefined && at !== i} data-at={i} style:width="{2 * r}px" style:height="{2 * r}px" style:transform="translate({x - r}px, {y - r}px) rotate({turn}deg)"><img src={art} alt="" draggable="false" style:left="{-((i * 37) % 100) / 100 * 2.2 * r}px" style:top="{-((i * 53) % 100) / 100 * 0.6 * r}px" style:height="{2.7 * r}px" style:width="{4.3 * r}px" /></span>{/each}
</div>

<style>
  .room { position: absolute; inset: 0; overflow: clip; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  span { position: absolute; left: 0; top: 0; border-radius: 50%; overflow: hidden; background: var(--fill-quiet); opacity: var(--strong, 1); }
  img { position: absolute; max-width: none; object-fit: cover; }
</style>
