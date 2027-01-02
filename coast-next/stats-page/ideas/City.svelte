<!--
  14. City. Everything you ever put on is a house in a city at night, as high as the time you spent in it, with a light on for every time you were there.
  Turned by hand. What the districts are can change, and then the whole city moves.
-->
<script lang="ts">
  import { Segmented, scheme, screen } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { moves } from '../../../coastal/tokens/hands';
  import { clamp, dice, packed } from '../../item-stats/lib/draw';
  import { useGlide } from '../../item-stats/lib/glide.svelte';
  import { useFoot } from '../foot';
  import Notes from '../lib/Notes.svelte';
  import Says from '../lib/Says.svelte';
  import { colours, fit, loaded, sharp } from '../lib/canvas';
  import { items, kinds, lasted, plays, starred, titles } from '../lib/data';

  let how = $state('kind'), at = $state<number>(), w = $state(0), h = $state(0), node = $state<HTMLCanvasElement>(), turn = $state(0.5), ready = $state.raw<Map<string, HTMLImageElement>>();
  const link = useLink();
  const sums = items.map(() => ({ min: 0, many: 0 }));
  for (const { item, min } of plays) { sums[item]!.min += min; sums[item]!.many++; }
  const houses = sums.flatMap((one, item) => (one.many ? [{ item, ...one }] : [])).sort((a, b) => b.min - a.min), top = houses[0]!.min;
  /** A house with more time in it is higher, and a little wider. */
  const size = houses.map(({ min }) => { const n = Math.sqrt(min / top); return { side: 0.95 + 0.95 * n, high: 0.5 + 9.5 * n }; });
  const groups: Record<string, (item: number) => string> = { kind: (i) => kinds.find(({ value }) => value === items[i]!.kind)!.label, genre: (i) => items[i]!.genre, stars: (i) => starred(items[i]!.stars) };
  const plan = (by: (item: number) => string) => {
    const names = [...new Set(houses.map(({ item }) => by(item)))], all = names.map((name) => { const own = houses.flatMap(({ item }, i) => (by(item) === name ? [i] : [])), put = packed(own.map((i) => size[i]!.side * 0.7), 0.12); return { name, own, put, r: Math.max(...put.map(({ x, y, r }) => Math.hypot(x, y) + r)) }; }).sort((a, b) => b.r - a.r);
    const lie = packed(all.map(({ r }) => r), 1.1), far = lie.reduce((b, { x, y, r }) => ({ a: Math.min(b.a, x - r), b: Math.max(b.b, x + r), c: Math.min(b.c, y - r), d: Math.max(b.d, y + r) }), { a: 0, b: 0, c: 0, d: 0 }), mx = (far.a + far.b) / 2, my = (far.c + far.d) / 2, spots: number[] = [];
    all.forEach(({ own, put }, g) => own.forEach((i, n) => { spots[i * 2] = lie[g]!.x - mx + put[n]!.x; spots[i * 2 + 1] = lie[g]!.y - my + put[n]!.y; }));
    return { spots, reach: Math.max(...all.map(({ r }, g) => Math.hypot(lie[g]!.x - mx, lie[g]!.y - my) + r)), areas: all.map(({ name, own, r }, g) => ({ name, many: own.length, min: own.reduce((sum, i) => sum + houses[i]!.min, 0), x: lie[g]!.x - mx, y: lie[g]!.y - my, r })) };
  };
  const plans = Object.fromEntries(Object.entries(groups).map(([name, by]) => [name, plan(by)])), now = $derived(plans[how]!);
  const spots = useGlide(() => now.spots.map((n) => n * 100)), reach = useGlide(() => [now.reach * 100]);
  let up = $state(0);
  $effect(() => { void Promise.all(houses.map(async ({ item }) => [items[item]!.art, await loaded(items[item]!.art)] as const)).then((all) => { ready = new Map(all); }); });
  $effect(() => { if (!ready) return; let t = 0; return link.run((dt) => { t = link.still ? 1 : Math.min(1, t + dt / 1.1); up = 1 - (1 - t) ** 3; return t < 1; }, { places: false }); });

  /** A wall of each: its own picture, dark, and light behind as many windows as there were times. */
  const walls = $derived.by(() => {
    if (!ready || !node) return [];
    const { canvas, ink } = colours(node), day = scheme.now === 'light';
    return houses.map(({ item, many }, i) => {
      const { side, high } = size[i]!, by = 30, W = Math.round(side * by), H = Math.round(high * by), art = ready!.get(items[item]!.art)!, roll = dice(item * 71 + 5), cols = Math.max(2, Math.round(side * 3)), rows = Math.max(1, Math.round(high * 2.6)), all = cols * rows, lit = new Set<number>();
      // One side after the other, so the two walls share the picture and its lights between them.
      const wanted = Math.min(all * 2, many); while (lit.size < wanted) lit.add(Math.floor(roll() * all * 2));
      return [0, 1].map((wall) => {
        const own = document.createElement('canvas'); own.width = W; own.height = H; const c = own.getContext('2d')!, scale = Math.max((W * 2) / art.width, H / art.height), x = W - (art.width * scale) / 2 - wall * W, y = (H - art.height * scale) * 0.3, paint = () => c.drawImage(art, x, y, art.width * scale, art.height * scale);
        paint(); c.globalAlpha = day ? 0.5 : 0.62; c.fillStyle = canvas; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
        c.save(); c.beginPath(); const gw = W / cols, gh = H / rows;
        for (let n = 0; n < all; n++) if (lit.has(n + wall * all)) c.rect((n % cols) * gw + gw * 0.16, Math.floor(n / cols) * gh + gh * 0.18, gw * 0.68, gh * 0.64);
        c.clip(); paint(); c.globalAlpha = 0.28; c.fillStyle = day ? canvas : ink; c.fillRect(0, 0, W, H); c.restore();
        if (wall) { c.globalAlpha = day ? 0.1 : 0.3; c.fillStyle = day ? ink : '#000'; c.fillRect(0, 0, W, H); }
        return own;
      });
    });
  });
  let drawn: { i: number; all: [number, number][] }[] = [];
  const draw = () => {
    if (!node || !w || !walls.length) return;
    const ink = fit(node, w, h), { canvas, ink: text } = colours(node), day = scheme.now === 'light', phone = screen.phone, far = reach.now[0]! / 100, s = Math.min((w - (phone ? 10 : 80)) / 2 / far, (h * (phone ? 0.5 : 0.74)) / far), cx = w / 2, cy = h * (phone ? 0.58 : 0.57), cos = Math.cos(turn), sin = Math.sin(turn), flat = 0.5, by = sharp();
    const ground = (x: number, y: number): [number, number] => [cx + (x * cos - y * sin) * s, cy + (x * sin + y * cos) * s * flat];
    // The districts are there once their houses are.
    const settled = 1 - clamp(now.spots.reduce((most, n, i) => Math.max(most, Math.abs(n * 100 - spots.now[i]!)), 0) / 300);
    ink.lineWidth = 1; drawn = [];
    for (const { name, x, y, r } of now.areas) {
      const [gx, gy] = ground(x, y); ink.globalAlpha = 0.16 * settled; ink.strokeStyle = text; ink.beginPath(); ink.ellipse(gx, gy, (r + 0.35) * s, (r + 0.35) * s * flat, 0, 0, Math.PI * 2); ink.stroke();
    }
    ink.globalAlpha = 1;
    const order = houses.map((_, i) => { const x = spots.now[i * 2]! / 100, y = spots.now[i * 2 + 1]! / 100; return { i, x, y, deep: x * sin + y * cos }; }).sort((a, b) => a.deep - b.deep);
    for (const { i, x, y } of order) {
      const { side, high } = size[i]!, half = side / 2, tall = high * s * 0.8 * clamp(up * 1.6 - (i / houses.length) * 0.6), corner = ([[-half, -half], [half, -half], [half, half], [-half, half]] as const).map(([a, b]) => ground(x + a, y + b)), aside = at !== undefined && at !== i;
      // The two walls that face this way, left and right of the corner that is nearest.
      const near = corner.reduce((best, one, n) => (one[1] > corner[best]![1] ? n : best), 0), a = corner[(near + 1) % 4]!, b = corner[near]!, c = corner[(near + 3) % 4]!, [left, right] = a[0] < c[0] ? [a, c] : [c, a];
      const wall = (from: [number, number], to: [number, number], pic: HTMLCanvasElement) => { if (Math.abs(to[0] - from[0]) < 0.3) return; ink.setTransform(((to[0] - from[0]) / pic.width) * by, ((to[1] - from[1]) / pic.width) * by, 0, (tall / pic.height) * by, from[0] * by, (from[1] - tall) * by); ink.drawImage(pic, 0, 0); };
      wall(left, b, walls[i]![0]!); wall(b, right, walls[i]![1]!); ink.setTransform(by, 0, 0, by, 0, 0);
      const roof = corner.map(([x, y]): [number, number] => [x, y - tall]), path = (all: [number, number][]) => { ink.beginPath(); all.forEach(([x, y], n) => (n ? ink.lineTo(x, y) : ink.moveTo(x, y))); ink.closePath(); };
      const [r, g, u] = items[houses[i]!.item]!.rgb; path(roof); ink.fillStyle = day ? `rgb(${[r, g, u].map((n) => Math.round(n * 0.55 + 115)).join(' ')})` : `rgb(${[r, g, u].map((n) => Math.round(n * 0.62)).join(' ')})`; ink.fill();
      const whole: [number, number][] = [left, b, right, [right[0], right[1] - tall], roof[(near + 2) % 4]!, [left[0], left[1] - tall]];
      if (aside) { path(whole); ink.globalAlpha = 0.6; ink.fillStyle = canvas; ink.fill(); ink.globalAlpha = 1; }
      drawn.push({ i, all: whole });
    }
    // Their names come last, or the houses in front would stand on them.
    for (const { name, x, y, r } of now.areas) { const [gx, gy] = ground(x, y);
      if (r * s > 24) { const px = clamp(r * s * 0.3, 12, phone ? 18 : 30); ink.globalAlpha = up * settled; ink.fillStyle = text; ink.strokeStyle = canvas; ink.lineJoin = 'round'; ink.lineWidth = px * 0.28; ink.font = `800 ${px}px Inter`; ink.textAlign = 'center'; const low = gy + (r + 0.35) * s * flat + px * 0.95; ink.strokeText(name, gx, low); ink.fillText(name, gx, low); }
    }
    ink.globalAlpha = 1;
    const one = at === undefined ? undefined : drawn.find(({ i }) => i === at);
    if (one) { ink.beginPath(); one.all.forEach(([x, y], n) => (n ? ink.lineTo(x, y) : ink.moveTo(x, y))); ink.closePath(); ink.strokeStyle = text; ink.lineWidth = 2; ink.lineJoin = 'round'; ink.stroke(); }
  };
  $effect(draw);
  /** The one in front under a point. */
  const find = (event: PointerEvent) => { const box = node!.getBoundingClientRect(), x = event.clientX - box.x, y = event.clientY - box.y; return drawn.findLast(({ all }) => { let is = false; for (let i = 0, j = all.length - 1; i < all.length; j = i++) { const [ax, ay] = all[i]!, [bx, by] = all[j]!; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) is = !is; } return is; })?.i; };
  let from = 0, was = 0, held = $state(false), dragged = $state(false), pace = 0, last = 0, stop = () => {};
  const down = (event: PointerEvent) => { stop(); held = true; dragged = false; from = event.clientX; was = turn; pace = 0; node!.setPointerCapture(event.pointerId); };
  const move = (event: PointerEvent) => { if (!held) { if (event.pointerType !== 'touch') at = find(event); return; } if (!dragged && Math.abs(event.clientX - from) < moves.drags) return; dragged = true; at = undefined; const next = was - (event.clientX - from) / (w * 0.32), t = performance.now(); pace = (next - turn) / Math.max(0.008, (t - last) / 1000); last = t; turn = next; };
  const drop = (event: PointerEvent) => { held = false; if (!dragged) { at = find(event); return; } if (link.still || performance.now() - last > 80) return; stop = link.run((dt) => { turn += pace * dt; pace *= Math.exp(-dt * 3); return Math.abs(pace) > 0.02; }, { places: false }); };
  const keys = (event: KeyboardEvent) => { const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (event.key === 'Escape') at = undefined; if (!by) return; event.preventDefault(); at = at === undefined ? 0 : (at + by + houses.length) % houses.length; };
  $effect(() => () => stop());
  const says = $derived.by(() => { if (at !== undefined) { const { item, min, many } = houses[at]!; return { big: items[item]!.name, line: `${lasted(min)}, ${many === 1 ? 'one light on' : `${many.toLocaleString('en')} lights on`}, ${starred(items[item]!.stars)}` }; } return { big: titles(houses.length), line: 'Each as high as the time you spent in it, with a light for every time. Drag to turn it' }; });
  useFoot(foot);
</script>

{#snippet foot()}<Segmented label="What the districts are" options={[{ value: 'kind', label: 'By kind' }, { value: 'genre', label: 'By genre' }, { value: 'stars', label: 'By stars' }]} value={how} onchange={(to) => { how = to; at = undefined; }} />{/snippet}

<div class="page" bind:clientWidth={w} bind:clientHeight={h}>
  <Says {...says} />
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys go through its houses, and what they are is said above) -->
  <canvas bind:this={node} class:held={held && dragged} tabindex="0" aria-label="Every title as a house, {titles(houses.length)}" onpointerdown={down} onpointermove={move} onpointerup={drop} onpointercancel={() => { held = false; }} onpointerleave={(event) => { if (event.pointerType !== 'touch' && !held) at = undefined; }} onkeydown={keys}></canvas>
  <Notes needs="Needs nothing new, and the only one that can show Steam’s games in full, since it needs no days." widget="As a widget: one district, or this month as a small town." />
</div>

<style>
  .page { position: relative; pointer-events: auto; height: 100svh; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: pan-y; outline-offset: calc(-1 * var(--size-line)); }
  canvas:focus-visible { outline: var(--size-line) solid var(--ink); }
  .held { cursor: grabbing; }
</style>
