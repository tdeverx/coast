<!--
  12. Islands. A sea chart of your taste: every genre is an island, cut out of its own title, as large as the time you spent on it.
  Friends stand on the shore of the one they were on most. What you never touched is only a dotted coast. An island that is pressed comes near, with everything that is on it.
-->
<script lang="ts">
  import { Button, Segmented, screen } from '../../../coastal';
  import Pic from '../../../coastal/graphs/Pic.svelte';
  import Who from '../../../coastal/graphs/Who.svelte';
  import Words from '../../../coastal/graphs/Words.svelte';
  import { useAside } from '../../../coastal/graphs/aside.svelte';
  import { aside } from '../../../coastal/graphs/draw';
  import type { On } from '../../../coastal/graphs/forms';
  import { dice, packed, range, type Point } from '../../item-stats/lib/draw';
  import { useGlide } from '../../item-stats/lib/glide.svelte';
  import { useFoot } from '../foot';
  import Notes from '../lib/Notes.svelte';
  import Says from '../lib/Says.svelte';
  import Stand from '../lib/Stand.svelte';
  import { average, friends, items, lasted, most, picture, plays, starred, time, titles } from '../lib/data';

  let how = $state('time'), at = $state<number>(), near = $state<number>(), w = $state(0), h = $state(0);
  const unseen = ['Western', 'War', 'Documentary', 'Jazz', 'Sport'];
  const lands = most(plays, ({ item }) => items[item]!.genre).map(({ key, min }, i) => {
    const all = plays.filter(({ item }) => items[item]!.genre === key), roll = dice(key.length * 977 + i * 31);
    return { name: key, min, all, many: new Set(all.map(({ item }) => item)).size, stars: average(all), art: picture(all)!.art, waves: range(10).map((n) => ({ n: n + 2, a: (0.13 * (0.4 + roll())) / Math.sqrt(n + 1), turn: roll() * Math.PI * 2 })) };
  });
  const dry = unseen.map((name, i) => { const roll = dice(name.length * 313 + i * 77); return { name, waves: range(10).map((n) => ({ n: n + 2, a: (0.13 * (0.4 + roll())) / Math.sqrt(n + 1), turn: roll() * Math.PI * 2 })) }; });
  const all = [...lands, ...dry];
  /** Which island each friend was on the most, for how much of their time that is. */
  const shores = friends.map((who, i) => { const own = plays.filter((one) => one.who === i), sum = time(own); return { who, on: most(own, ({ item }) => items[item]!.genre).map(({ key, min }) => ({ key, much: min / sum / (lands.find(({ name }) => name === key)!.min / time(plays)) })).filter(({ key }) => lands.find(({ name }) => name === key)!.min > time(plays) * 0.04).sort((a, b) => b.much - a.much)[0]!.key }; });

  const much = (i: number) => { const one = lands[i]!; return how === 'time' ? one.min : how === 'titles' ? one.many : one.stars ** 6; };
  /** Where they lie, in the room there is. */
  const places = $derived.by(() => {
    if (!w) return all.map(() => ({ x: 0, y: 0, r: 1 }));
    const phone = screen.phone, top = phone ? 190 : 170, foot = phone ? 150 : 90, room = { w: w - (phone ? 24 : 60), h: h - top - foot };
    const sizes = lands.map((_, i) => 9 + Math.sqrt(much(i) / Math.max(...lands.map((_, i) => much(i)))) * 100), order = sizes.map((r, i) => ({ r, i })).sort((a, b) => b.r - a.r).concat(dry.map((_, i) => ({ r: 15, i: lands.length + i })));
    const put = packed(order.map(({ r }) => r * 1.12), 24, phone ? 1.5 : 0.42), box = put.reduce((b, { x, y, r }) => ({ a: Math.min(b.a, x - r), b: Math.max(b.b, x + r), c: Math.min(b.c, y - r), d: Math.max(b.d, y + r) }), { a: 0, b: 0, c: 0, d: 0 });
    const by = Math.min(room.w / (box.b - box.a), room.h / (box.d - box.c)), done: { x: number; y: number; r: number }[] = [];
    order.forEach(({ i, r }, n) => { done[i] = { x: w / 2 + (put[n]!.x - (box.a + box.b) / 2) * by, y: top + room.h / 2 + (put[n]!.y - (box.c + box.d) / 2) * by, r: r * by }; });
    return done;
  });
  const lie = useGlide(() => places.flatMap(({ x, y, r }) => [x, y, r]));
  const eye = useGlide(() => { if (near === undefined) return [w / 2, h / 2, 1000]; const { x, y, r } = places[near]!; return [x, y, 1000 * Math.min(screen.phone ? w * 0.46 : w * 0.4, (h - 240) * 0.52) / r]; });
  const view = $derived({ x: eye.now[0]!, y: eye.now[1]!, k: eye.now[2]! / 1000 });
  const seen = (i: number) => { const [x, y, r] = lie.now.slice(i * 3, i * 3 + 3) as [number, number, number], down = near === undefined ? 0 : 20; return { x: w / 2 + (x - view.x) * view.k, y: h / 2 + (y - view.y) * view.k + down, r: r * view.k }; };
  const reach = (waves: { n: number; a: number; turn: number }[], a: number) => 0.9 * (1 + waves.reduce((sum, one) => sum + one.a * Math.sin(one.n * a + one.turn), 0));
  const coast = (waves: { n: number; a: number; turn: number }[], { x, y, r }: { x: number; y: number; r: number }, by = 1) => {
    const all = range(60).map((i): Point => { const a = (i / 60) * 2 * Math.PI, far = r * reach(waves, a) * by; return [x + Math.cos(a) * far, y + Math.sin(a) * far]; }), mid = (a: Point, b: Point) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
    return `M${mid(all.at(-1)!, all[0]!)}${all.map((one, i) => `Q${one[0].toFixed(1)} ${one[1].toFixed(1)} ${mid(one, all[(i + 1) % all.length]!)}`).join('')}Z`;
  };
  const drawn = $derived(w ? all.map((one, i) => { const lies = seen(i); return { ...lies, d: coast(one.waves, lies) }; }) : []);

  /** What is on the island that is near, each as large as its time. */
  const on = $derived.by(() => {
    if (near === undefined) return [];
    const top = most(lands[near]!.all, ({ item }) => item).slice(0, 40), put = packed(top.map(({ min }) => 0.16 + Math.sqrt(min / top[0]!.min)), 0.07), far = Math.max(...put.map(({ x, y, r }) => Math.hypot(x, y) + r));
    return top.map((one, i) => ({ ...one, x: (put[i]!.x / far) * 0.94, y: (put[i]!.y / far) * 0.94, r: (put[i]!.r / far) * 0.94 }));
  });
  const says = $derived.by(() => {
    if (near !== undefined) { const one = at === undefined ? undefined : on[at], it = one && items[one.key]!; return it ? { big: it.name, line: `${lasted(one.min)}, and you gave it ${starred(it.stars)}` } : { big: lands[near]!.name, line: `${lasted(lands[near]!.min)} on ${titles(lands[near]!.many)}, ${starred(lands[near]!.stars)} on average` }; }
    if (at === undefined) return { big: `${lands.length} islands`, line: `${lands[0]!.name} is the largest, and ${unseen.length} you have never set foot on` };
    const one = lands[at]; if (!one) return { big: all[at]!.name, line: 'Never set foot on' };
    const there = shores.filter(({ on }) => on === one.name).map(({ who }) => who.name);
    return { big: one.name, line: [`${lasted(one.min)} on ${titles(one.many)}, ${starred(one.stars)} on average`, there.length && `${there.join(' and ')} ${there.length === 1 ? 'likes' : 'like'} it most`].filter(Boolean).join('. ') };
  });
  const press = (to: number | undefined) => { if (near !== undefined) { if (to === undefined) near = undefined; return; } if (to !== undefined && lands[to]) { near = to; at = undefined; } };
  const back = useAside();
  useFoot(foot);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape') near = undefined; }} />
{#snippet foot()}{#if near !== undefined}<Button icon="arrowLeft" label="All islands" onclick={() => { near = undefined; at = undefined; }} />{:else}<Segmented label="How large they are" options={[{ value: 'time', label: 'Time' }, { value: 'titles', label: 'Titles' }, { value: 'stars', label: 'Stars' }]} value={how} onchange={(to) => { how = to; }} />{/if}{/snippet}

{#snippet sea(stage: On)}
  {@const pointed = near ?? at}
  <svg class="shapes" aria-hidden="true">
    <radialGradient id="under-name"><stop class="most" offset="0" /><stop class="most" offset="0.35" /><stop class="none" offset="1" /></radialGradient>
    <!-- Lines of depth round all of them together: each coast drawn with a wide edge, and again a little less wide in the colour of the page, so only the outside of the whole is left. -->
    <g class="comes depth" style:--n="0">{#each [46, 31, 18, 8] as deep, i (deep)}{#each [2, 0] as more (more)}{#each drawn.slice(0, lands.length) as { d }, j (j)}<path {d} class={more ? 'line' : 'water'} style:stroke-width="{(deep + (more ? 1.2 : 0)) * 2}px" style:--far={i} />{/each}{/each}{/each}</g>
    {#each drawn as { x, y, r, d }, i (i)}{@const one = lands[i]}
      {#if one}<g class="comes" {@attach back(() => aside(pointed, i))} class:off={near !== undefined && near !== i} style:--n={i / all.length} data-at={near === undefined ? i : undefined}>
        <clipPath id="land-{i}"><path {d} /></clipPath><g clip-path="url(#land-{i})"><image href={one.art} x={x - r * 1.35} y={y - r * 1.35} width={r * 2.7} height={r * 2.7} preserveAspectRatio="xMidYMid slice" />{#if near === i}<rect class="dim" x={x - r * 1.35} y={y - r * 1.35} width={r * 2.7} height={r * 2.7} />{:else}<ellipse cx={x} cy={y} rx={r * 1.3} ry={r * 0.7} fill="url(#under-name)" />{/if}</g>
        {#if near !== i}{#each range(Math.max(0, Math.round(one.stars) - 1)) as up (up)}<path class="height" d={coast(one.waves, { x: x - r * 0.05 * up, y: y - r * 0.05 * up, r }, 0.8 - up * 0.2)} />{/each}{/if}
      </g>
      {:else}<path class="comes dry" {@attach back(() => aside(pointed, i))} {d} data-at={near === undefined ? i : undefined} style:--n={i / all.length} />{/if}
    {/each}
  </svg>
  {#if near === undefined}
    {#each drawn as { x, y, r }, i (i)}{#if r > (stage.phone ? 26 : 34)}<Words {x} {y} middle text={all[i]!.name} role={r > 90 ? 'hero' : r > 46 ? 'title' : 'small'} n={i / all.length} aside={aside(pointed, i)} />{/if}{/each}
    {#each shores as { who, on }, i (who.name)}{@const land = lands.findIndex(({ name }) => name === on)}{@const spot = drawn[land]!}{@const turn = -0.6 + i * 1.07}{@const far = spot.r * reach(lands[land]!.waves, turn)}{@const size = stage.phone ? 26 : 36}<Who {who} x={spot.x + Math.cos(turn) * far} y={spot.y + Math.sin(turn) * far} {size} at={land} n={0.9} aside={aside(pointed, land)} />{/each}
  {:else}{@const spot = drawn[near]!}
    {#each on as one, i (one.key)}{@const side = one.r * spot.r * 1.62}<Pic art={items[one.key]!.art} x={spot.x + one.x * spot.r - side * 0.38} y={spot.y + one.y * spot.r - side / 2} w={side * 0.76} h={side} at={i} n={i / on.length} corner={Math.min(20, side * 0.1)} aside={aside(at, i)} />{/each}
  {/if}
{/snippet}

<div class="page" bind:clientWidth={w} bind:clientHeight={h}>
  <Says {...says} />
  {#if w}<Stand full label="Your genres as islands" bind:at count={near === undefined ? all.length : on.length} onpick={press}>{#snippet children(stage)}{@render sea(stage)}{/snippet}</Stand>{/if}
  {#if near === undefined}<Notes needs="Needs one thing: which genres a friend likes most, from what they share. The rest is there." widget="As a widget: the whole map, small, or one island." />{/if}
</div>

<style>
  .page { position: relative; pointer-events: auto; height: 100svh; overflow: hidden; }
  .depth { --n: 0; }
  .line, .water { fill: none; stroke-linejoin: round; }
  /* by hand: weaker the further out, and solid, since many of them lie on each other */
  .line { stroke: color-mix(in srgb, var(--ink) calc(12% + 7% * var(--far)), var(--canvas)); }
  .water { stroke: var(--canvas); }
  .height { fill: none; stroke: var(--ink); stroke-width: 1px; opacity: var(--opacity-off); }
  .dry { fill: var(--canvas); stroke: var(--ink); stroke-width: var(--size-line); stroke-dasharray: 0 7; stroke-linecap: round; stroke-opacity: var(--opacity-off); }
  .most { stop-color: var(--fill-shade); }
  .none { stop-color: transparent; }
  .dim { fill: var(--fill-shade); }
  .comes.off { opacity: var(--opacity-shimmer); }
</style>
