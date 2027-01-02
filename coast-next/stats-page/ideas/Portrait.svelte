<!--
  15. Portrait. Your own profile picture, made of everything you put on in a year: one piece for every time, each used once, where its colour fits best.
  The same pieces fly into other orders. At the start of a year there are only a few, so you come into view as the year goes on.
-->
<script lang="ts">
  import { Segmented, scheme, screen } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { dice, range } from '../../item-stats/lib/draw';
  import { useFoot } from '../foot';
  import Notes from '../lib/Notes.svelte';
  import Says from '../lib/Says.svelte';
  import { colours, fit, loaded } from '../lib/canvas';
  import { face, items, months, days, plays, sheet } from '../lib/data';

  let how = $state('face'), at = $state<number>(), w = $state(0), h = $state(0), node = $state<HTMLCanvasElement>(), art = $state.raw<HTMLImageElement>(), fits = $state.raw<{ spot: number; rgb: [number, number, number] }[]>();
  const link = useLink(), all = plays.filter(({ year }) => year === 2026), side = Math.ceil(Math.sqrt(all.length));
  /** Which piece goes where: the spots take turns in no order, and the middle, where the face is, comes first. */
  $effect(() => { void Promise.all([loaded(sheet.art), loaded(face)]).then(([pieces, own]) => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = side; const c = canvas.getContext('2d', { willReadFrequently: true })!; c.imageSmoothingQuality = 'high'; c.drawImage(own, 0, 0, side, side);
    const px = c.getImageData(0, 0, side, side).data, roll = dice(5), free = new Set(all.keys()), done: { spot: number; rgb: [number, number, number] }[] = [];
    const spots = range(all.length).map((i) => ({ i, far: Math.hypot((i % side) - side / 2, Math.floor(i / side) - side / 2) + roll() * side * 0.5 })).sort((a, b) => a.far - b.far);
    for (const { i } of spots) { const rgb = [px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!] as [number, number, number]; let best = -1, least = Infinity; for (const n of free) { const own = items[all[n]!.item]!.rgb, far = (own[0] - rgb[0]) ** 2 * 0.3 + (own[1] - rgb[1]) ** 2 * 0.6 + (own[2] - rgb[2]) ** 2 * 0.2; if (far < least) { least = far; best = n; } } free.delete(best); done[best] = { spot: i, rgb }; }
    art = pieces; fits = done;
  }); });
  const hue = ([r, g, b]: [number, number, number]) => { const top = Math.max(r, g, b), low = Math.min(r, g, b), d = top - low; if (d < 22) return 7 + (top + low) / 1020; return ((top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4) + 0.5) % 6; };
  const byHue = all.map((_, i) => i).sort((a, b) => hue(items[all[a]!.item]!.rgb) - hue(items[all[b]!.item]!.rgb)), huePlace: number[] = []; byHue.forEach((i, n) => { huePlace[i] = n; });
  const box = $derived(screen.phone ? { x: 16, y: 190, w: w - 32, h: h - 340 } : { x: 24, y: 192, w: w - 48, h: h - 192 - 84 });
  /** Where every piece lies, and how large: x, y, size, and how much it takes on the colour of its place. */
  const lie = $derived.by(() => {
    if (!fits || !w) return [];
    if (how === 'face') { const phone = screen.phone, size = Math.min(box.w, phone ? box.h : h - 116) / side, x = phone ? w / 2 - (size * side) / 2 : Math.max((w - size * side) / 2 + w * 0.1, w * 0.3), y = phone ? box.y : 24; return fits.map(({ spot }) => [x + (spot % side) * size, y + Math.floor(spot / side) * size, size, 1]); }
    if (how === 'colours') { const size = Math.sqrt((box.w * box.h) / all.length) * 0.985, down = Math.max(1, Math.floor(box.h / size)), own = box.w / Math.ceil(all.length / down); return all.map((_, i) => [box.x + Math.floor(huePlace[i]! / down) * own, box.y + (huePlace[i]! % down) * own, own, 0]); }
    // A month is a row and a day a place in it, with everything of that day in it.
    const across = box.w / 31, down = box.h / 12, key = (i: number) => all[i]!.month * 31 + all[i]!.date - 1, had = new Map<number, number>(), many = new Map<number, number>();
    all.forEach((_, i) => many.set(key(i), (many.get(key(i)) ?? 0) + 1));
    return all.map((_, i) => { const day = key(i), n = had.get(day) ?? 0, sum = many.get(day)!; had.set(day, n + 1); const cols = Math.ceil(Math.sqrt((sum * across) / down)), own = Math.min((across - 3) / cols, (down - 3) / Math.ceil(sum / cols)); return [box.x + (day % 31) * across + (n % cols) * own, box.y + Math.floor(day / 31) * down + Math.floor(n / cols) * own, own, 0]; });
  });
  /** Each on its way from where it was, a little after the one before. */
  let now: number[][] = [], stop = () => {}, tick = $state(0);
  $effect(() => {
    const to = lie; if (!to.length) return;
    stop(); const from = now.length ? now.map((one) => [...one]) : to.map(([x, y, s]) => [x! + s! / 2, y! + s! / 2, 0, 1]); let t = 0;
    if (link.still) { now = to; tick++; return; }
    stop = link.run((dt) => { t += dt / 1.1; now = to.map((one, i) => { const own = Math.min(1, Math.max(0, t * 1.5 - ((i * 7919) % to.length) / to.length * 0.5)), e = own < 0.5 ? 4 * own ** 3 : 1 - (2 - 2 * own) ** 3 / 2; return one.map((n, j) => from[i]![j]! + (n - from[i]![j]!) * e); }); tick++; return t < 1; }, { places: false });
  });
  $effect(() => () => stop());
  $effect(() => {
    void tick; if (!node || !art || !fits || !w || !now.length) return;
    const ink = fit(node, w, h), { ink: text } = colours(node), day = scheme.now === 'light', { size, across } = sheet;
    now.forEach(([x, y, s, much], i) => {
      if (s! < 0.5) return; const { item } = all[i]!; ink.drawImage(art!, (item % across) * size, Math.floor(item / across) * size, size, size, x!, y!, s! - 0.6, s! - 0.6);
      if (much! > 0.02) { const { rgb } = fits![i]!; ink.globalAlpha = much! * (day ? 0.56 : 0.52); ink.fillStyle = `rgb(${rgb.join(' ')})`; ink.fillRect(x!, y!, s! - 0.6, s! - 0.6); ink.globalAlpha = 1; }
    });
    if (at !== undefined) { const [x, y, s] = now[at]! as [number, number, number], big = Math.max(s * 4, screen.phone ? 72 : 96), { item } = all[at]!, px = Math.min(w - big - 8, Math.max(8, x + s / 2 - big / 2)), py = Math.min(h - big - 8, Math.max(8, y + s / 2 - big / 2)), one = near; ink.save(); ink.beginPath(); ink.roundRect(px, py, big, big, 8); ink.clip(); if (one) { const k = Math.max(big / one.width, big / one.height); ink.drawImage(one, px + (big - one.width * k) / 2, py + (big - one.height * k) * 0.3, one.width * k, one.height * k); } else ink.drawImage(art, (item % across) * size, Math.floor(item / across) * size, size, size, px, py, big, big); ink.restore(); ink.strokeStyle = text; ink.lineWidth = 2; ink.beginPath(); ink.roundRect(px, py, big, big, 8); ink.stroke(); }
  });
  let near = $state.raw<HTMLImageElement>();
  $effect(() => { near = undefined; if (at === undefined) return; let here = true; void loaded(items[all[at]!.item]!.art).then((one) => { if (here) near = one; }); return () => { here = false; }; });
  const find = (event: PointerEvent) => { const own = node!.getBoundingClientRect(), x = event.clientX - own.x, y = event.clientY - own.y, i = now.findIndex(([px, py, s]) => x >= px! && x < px! + s! && y >= py! && y < py! + s!); return i < 0 ? undefined : i; };
  const keys = (event: KeyboardEvent) => { const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (event.key === 'Escape') at = undefined; if (!by) return; event.preventDefault(); at = at === undefined ? 0 : (at + by + all.length) % all.length; };
  const says = $derived.by(() => { if (at !== undefined) { const { item, day, date, month } = all[at]!; return { big: items[item]!.name, line: `${days[day]}, ${date} ${months[month]}` }; } return { big: 'You in 2026', line: `${all.length.toLocaleString('en')} times you put something on` }; });
  useFoot(foot);
</script>

{#snippet foot()}<Segmented label="How they lie" options={[{ value: 'face', label: 'You' }, { value: 'colours', label: 'By colour' }, { value: 'days', label: 'By day' }]} value={how} onchange={(to) => { how = to; at = undefined; }} />{/snippet}

<div class="page" bind:clientWidth={w} bind:clientHeight={h}>
  <Says {...says} narrow={how === 'face'} />
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys go through its pieces, and what they are is said above) -->
  <canvas bind:this={node} tabindex="0" aria-label="Your profile picture, made of {all.length} covers" onpointermove={(event) => { if (event.pointerType !== 'touch') at = find(event); }} onpointerdown={(event) => { at = find(event); }} onpointerleave={(event) => { if (event.pointerType !== 'touch') at = undefined; }} onkeydown={keys}></canvas>
  <Notes needs="Needs the main colour of every cover, worked out once. Your picture never leaves Coast. Someone without one gets their letter." widget="As a widget: you, so far this year." />
</div>

<style>
  .page { position: relative; pointer-events: auto; height: 100svh; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; outline-offset: calc(-1 * var(--size-line)); }
  canvas:focus-visible { outline: var(--size-line) solid var(--ink); }
</style>
