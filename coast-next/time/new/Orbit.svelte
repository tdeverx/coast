<!-- 4. You in the middle, and what you come back to round you. The more often, the nearer. The more time, the larger. A hand turns it. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Avatar, Page, Segmented, Text, screen } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { resized } from '../../../coastal/materials/resized';
  import { friends, long, titles, you } from '../data';
  import { useFoot } from '../foot';
  import Says from './Says.svelte';

  type Body = { id: string; name: string; art: string; near: number; big: number; at: number; line: string; face?: boolean };
  const link = useLink(), most = Math.max(...titles.map(({ hours }) => hours)), often = Math.max(...titles.map(({ times }) => times));
  const sets: Record<string, { bodies: Body[]; rings: string[]; big: string; line: string }> = {};
  const golden = 2.39996;
  const by = [...titles].sort((a, b) => b.times - a.times || b.hours - a.hours).slice(0, screen.phone ? 30 : 46);
  sets.titles = { bodies: by.map(({ id, name, tall, times, hours }, i) => ({ id, name, art: tall, near: (screen.phone ? 0.34 : 0.24) + (screen.phone ? 0.64 : 0.76) * (1 - Math.pow(times / often, 0.55)), big: Math.pow(hours / most, 0.6), at: i * golden, line: `${times} ${times === 1 ? 'time' : 'times'}, ${long(hours * 60)}` })), rings: ['Over and over', 'Now and then', 'Once'], big: by[0]!.name, line: `Nothing pulls you back like it: ${by[0]!.times} times` };
  const sum = (own: typeof titles) => own.reduce((n, { hours }) => n + hours, 0);
  const people = friends.map((friend) => ({ ...friend, own: titles.filter((title) => title.friend === friend.name) })).filter(({ own }) => own.length).sort((a, b) => sum(b.own) - sum(a.own)), first = sum(people[0]!.own);
  sets.friends = { bodies: people.flatMap(({ name, art, own }, i) => { const near = 0.44 + 0.5 * (1 - sum(own) / first), at = i * golden * 1.3; return [{ id: name, name, art, near, big: 0.3 + 0.7 * (sum(own) / first), at, line: `${Math.round(sum(own))} hours together, mostly ${[...own].sort((a, b) => b.hours - a.hours)[0]!.name}`, face: true }, ...own.slice(0, 7).map((title, n) => ({ id: `${name} ${title.id}`, name: title.name, art: title.tall, near: near + 0.05 * Math.sin(n * 2.3) + 0.04, big: 0.02 + 0.1 * (title.hours / most), at: at + 0.32 + n * 0.17, line: `With ${name}, ${long(title.hours * 60)}` }))]; }), rings: ['Every week', 'Now and then', 'Once in a while'], big: people[0]!.name, line: `${Math.round(first)} hours together, more than with anyone` };
  const genres = [...new Set(titles.map(({ genre }) => genre))].map((name) => ({ name, own: titles.filter(({ genre }) => genre === name).sort((a, b) => b.hours - a.hours) })).sort((a, b) => sum(b.own) - sum(a.own)), top = sum(genres[0]!.own);
  sets.genres = { bodies: genres.flatMap(({ name, own }, i) => { const near = 0.44 + 0.5 * (i / genres.length), at = i * golden; return [{ id: name, name, art: own[0]!.wide, near, big: 0.35 + 0.65 * (sum(own) / top), at, line: `${Math.round(sum(own))} hours, mostly ${own[0]!.name}` }, ...own.slice(1, 6).map((title, n) => ({ id: `${name} ${title.id}`, name: title.name, art: title.tall, near: near + 0.04 * Math.sin(n * 2.1), big: 0.03 + 0.1 * (title.hours / most), at: at + 0.4 + n * 0.16, line: `${name}, ${long(title.hours * 60)}` }))]; }), rings: ['Most', 'Some', 'Least'], big: genres[0]!.name, line: `${Math.round(top)} hours, more than anything else` };

  let of = $state('titles'), size = $state.raw({ w: 0, h: 0 }), at = $state<Body>(), nodes = $state<Record<string, HTMLElement>>({});
  const set = $derived(sets[of]!), flat = $derived(screen.phone ? 1.12 : 0.5), wide = $derived(screen.phone ? size.w * 0.47 : Math.min(size.w * 0.46, size.h * 0.86)), middle = $derived({ x: size.w / 2, y: screen.phone ? size.h * 0.54 : size.h * 0.53 }), large = $derived(screen.phone ? 50 : 108);
  let turned = 0, speed = 0, out = 0, pace = 0, held = false, runs = false, stop = () => {};
  function draw() {
    for (const body of set.bodies) {
      const node = nodes[body.id]; if (!node) continue;
      // What is further out goes round slower, as it does up there.
      const a = body.at + turned / Math.pow(body.near, 0.8), r = wide * body.near * out, deep = Math.sin(a), scale = 0.78 + 0.3 * (deep + 1) / 2;
      const d = (screen.phone ? 16 : 22) + body.big * large;
      node.style.width = node.style.height = `${d}px`;
      node.style.transform = `translate(${(middle.x + Math.cos(a) * r - d / 2).toFixed(2)}px, ${(middle.y + deep * r * flat - d / 2).toFixed(2)}px) scale(${scale.toFixed(3)})`;
      node.style.zIndex = String(Math.round((deep + 1) * 50)); node.style.setProperty('--far', ((1 - deep) / 2).toFixed(3));
    }
  }
  function go() {
    if (runs) return;
    if (link.still) { out = 1; return draw(); }
    runs = true;
    stop = link.run((dt) => { const t = Math.min(dt, 0.04); pace += ((1 - out) * 26 - pace * 8.4) * t; out += pace * t; if (!held) { speed *= Math.exp(-1.5 * t); turned += speed * t; } draw(); runs = held || Math.abs(speed) > 0.004 || Math.abs(1 - out) > 0.001 || Math.abs(pace) > 0.002; return runs; });
  }
  $effect(() => { void set; void nodes; if (!size.w) return; untrack(() => { stop(); runs = false; out = link.still ? 1 : 0.12; pace = 0; speed = 1.1; go(); }); });
  $effect(() => { void size; untrack(draw); });
  onDestroy(() => stop());
  let last = { x: 0, y: 0, t: 0 }, moved = 0;
  const down = (event: PointerEvent) => { held = true; moved = 0; speed = 0; last = { x: event.clientX, y: event.clientY, t: event.timeStamp }; go(); };
  const drag = (event: PointerEvent) => { if (!held) return; const front = last.y > middle.y ? -1 : 1, by = (front * (event.clientX - last.x)) / wide, t = Math.max(1, event.timeStamp - last.t) / 1000; moved += Math.abs(event.clientX - last.x); turned += by; speed = speed * 0.6 + (by / t) * 0.4; last = { x: event.clientX, y: event.clientY, t: event.timeStamp }; };
  const up = () => { held = false; };
  const choose = (to: string) => { at = undefined; of = to; };
  const kept: Record<string, (node: HTMLElement) => () => void> = {}; const keep = (id: string) => (kept[id] ??= (node) => { nodes[id] = node; return () => { delete nodes[id]; }; });
  useFoot(foot);
</script>

<svelte:window onpointermove={drag} onpointerup={up} onpointercancel={up} />
{#snippet foot()}<Segmented label="What goes round you" options={[{ value: 'titles', label: 'Titles' }, { value: 'friends', label: 'Friends' }, { value: 'genres', label: 'Genres' }]} value={of} onchange={choose} />{/snippet}
{#snippet all()}
  <!-- svelte-ignore a11y_no_static_element_interactions (everything in it can be reached by itself) -->
  <div class="orbit" class:some={!!at} onpointerdown={down} {@attach (node) => resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node)}>
    <Says big={at?.name ?? set.big} line={at?.line ?? set.line} />
    <svg aria-hidden="true">{#each [0.34, 0.66, 0.97] as r, i (r)}<ellipse cx={middle.x} cy={middle.y} rx={wide * r} ry={wide * r * flat} />{/each}</svg>
    {#each set.rings as ring, i (ring)}<span class="ring" style:left="{middle.x}px" style:top="{middle.y + wide * [0.34, 0.66, 0.97][i]! * flat}px"><Text role="small" quiet>{ring}</Text></span>{/each}
    <span class="you" style:left="{middle.x}px" style:top="{middle.y}px"><Avatar name={you.name} art={you.art} size="fill" /></span>
    {#each set.bodies as body (`${of} ${body.id}`)}<button type="button" aria-label={`${body.name}, ${body.line}`} class:at={at === body} {@attach keep(body.id)} onpointerenter={({ pointerType }) => { if (pointerType !== 'touch' && !held) at = body; }} onpointerleave={({ pointerType }) => { if (pointerType !== 'touch') at = undefined; }} onclick={() => { if (moved < 5) at = body; }} onfocus={({ currentTarget }) => { if (currentTarget.matches(':focus-visible')) at = body; }}><img src={body.art} alt="" draggable="false" /><i></i>{#if of === 'genres' && genres.some(({ name }) => name === body.id)}<span class="name"><Text>{body.name}</Text></span>{/if}</button>{/each}
  </div>
{/snippet}
<Page hero={all} />

<style>
  .orbit { position: relative; height: 100svh; overflow: hidden; touch-action: pan-y; cursor: grab; user-select: none; }
  .orbit:active { cursor: grabbing; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  ellipse { fill: none; stroke: var(--fill-quiet); stroke-width: var(--size-line); }
  .ring { position: absolute; z-index: 0; translate: -50% -50%; padding-inline: var(--space-nest); background: var(--canvas); white-space: nowrap; pointer-events: none; }
  .you { position: absolute; z-index: 50; translate: -50% -50%; width: calc(1.5 * var(--size-control)); height: calc(1.5 * var(--size-control)); }
  button { --far: 0; position: absolute; top: 0; left: 0; padding: 0; border: 0; border-radius: var(--radius-round); background: var(--fill-quiet); color: inherit; cursor: pointer; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--radius-round); }
  i { position: absolute; inset: 0; border-radius: var(--radius-round); background: color-mix(in srgb, var(--canvas) calc(var(--far) * var(--opacity-shade)), transparent); }
  .some button:not(.at) i { background: var(--fill-shade); }
  .at i { background: none; }
  .name { position: absolute; inset: 100% auto auto 50%; translate: -50% var(--space-tight); white-space: nowrap; }
</style>
