<!-- 5. Everything at once: a line for each season, every part a small picture. What is under the pointer or the finger grows, and everything else makes room. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Text, screen } from '../../coastal';
  import { useLink, useMotion } from '../../coastal/materials/linked.svelte';
  import { createSpring, springSet, springTo, stepSpring } from '../../coastal/materials/liquid-glass/vendor';
  import { springOf } from '../../coastal/tokens/motion';
  import Picture from './Picture.svelte';
  import { count, mine, placesOf, placeWords, stateWords, type Inside, type Place } from './data.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const link = useLink(), { focus } = useMotion(), list = untrack(() => placesOf(inside)), groups = untrack(() => inside.groups), most = Math.max(...groups.map(({ parts }) => parts.length));
  // A few that are long are put on more lines, so the wall is always a wall.
  const lines = untrack(() => { const wrap = screen.phone ? (most > 13 ? 13 : 4) : groups.length < 4 ? 8 : most; return list.reduce<Place[][]>((all, one) => { const last = all.at(-1); if (!last || last[0]!.g !== one.g || last.length >= wrap) all.push([one]); else last.push(one); return all; }, []); });
  let wall = $state<HTMLElement>(), picked = $state<Place>(), inHand = $state(false);
  const col = createSpring(), line = createSpring(), much = createSpring(), feel = springOf('push'), rows: HTMLElement[] = [], cells: HTMLElement[][] = lines.map(() => []); let stop = () => {};
  const bell = (off: number, reach: number) => { const far = Math.abs(off) / reach; return far >= 1 ? 0 : (1 + Math.cos(Math.PI * far)) / 2; };
  const room = lines.length > 10 ? 7 : 2.2, side = screen.phone ? 8 : 10; // by hand: how much larger the one pointed at is than the rest
  const write = () => lines.forEach((parts, r) => {
    const near = bell(r - line.value, lines.length > 10 ? 2.6 : 1.8) * much.value; rows[r]!.style.flexGrow = (1 + near * room).toFixed(4);
    // The names of its season make way in the same step.
    parts.forEach((_, c) => { cells[r]![c]!.style.flexGrow = (1 + bell(c - col.value, 2.4) * near * side).toFixed(4); });
  });
  const run = () => { stop(); stop = link.run((dt) => { const on = [stepSpring(col, dt), stepSpring(line, dt), stepSpring(much, dt)].some(Boolean); write(); return on; }); };
  const point = (place?: Place) => {
    if (place === picked) return; const was = picked; picked = place;
    if (place) { const r = lines.findIndex((one) => one.includes(place)), c = lines[r]!.indexOf(place); if (!was && much.value < 0.05) { springSet(col, c); springSet(line, r); } springTo(col, c, feel); springTo(line, r, feel); }
    springTo(much, place ? 1 : 0, feel); run();
  };
  // By where it would be without growing, so nothing runs away from the pointer.
  const under = (event: PointerEvent) => { const box = wall!.getBoundingClientRect(), r = Math.min(lines.length - 1, Math.max(0, Math.floor(((event.clientY - box.y) / box.height) * lines.length))), line = lines[r]!, longest = Math.max(...lines.map((one) => one.length)), c = Math.floor(((event.clientX - box.x) / box.width) * longest); return line[Math.min(line.length - 1, Math.max(0, c))]; };
  const open = (place: Place) => up.open({ inside, list, at: place.i, from: () => cells[lines.findIndex((one) => one.includes(place))]?.[lines.find((one) => one.includes(place))!.indexOf(place)] });
  const key = (event: KeyboardEvent) => {
    if (event.defaultPrevented || up.now) return; const at = picked ?? list[mine.at(inside)]!, r = lines.findIndex((one) => one.includes(at)), c = lines[r]!.indexOf(at);
    const to = { ArrowRight: list[at.i + 1], ArrowLeft: list[at.i - 1], ArrowDown: lines[r + 1]?.[Math.min(c, lines[r + 1]!.length - 1)], ArrowUp: lines[r - 1]?.[Math.min(c, lines[r - 1]!.length - 1)] }[event.key];
    if (event.key === 'Enter' && picked) open(picked); else if (to) point(to); else return; event.preventDefault();
  };
  onMount(() => { write(); return () => stop(); });
  const seen = $derived(list.filter(({ part }) => mine.state(part) === 'seen').length), gone = $derived(list.filter(({ part }) => mine.state(part) === 'missing').length);
  const longest = Math.max(...lines.map((one) => one.length));
</script>

<svelte:window onkeydown={key} />
<div class="all">
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Enter does the same) -->
  <div class="wall" class:dense={lines.length > 10} bind:this={wall} role="group" aria-label={inside.many} onpointermove={(event) => { if (event.pointerType === 'mouse' || inHand) point(under(event)); }} onpointerdown={(event) => { if (event.pointerType !== 'mouse') { inHand = true; wall!.setPointerCapture(event.pointerId); point(under(event)); } }} onpointerup={() => { inHand = false; }} onpointerleave={(event) => { if (event.pointerType === 'mouse') point(undefined); }} onclick={() => { if (picked && !screen.phone) open(picked); }}>
    {#each lines as parts, r (parts[0]!.part.id)}
      <div class="line" bind:this={rows[r]}>
        {#each parts as place, c (place.part.id)}<span class="cell" class:unseen={['new', 'soon', 'missing'].includes(mine.state(place.part))} class:on={place === picked} bind:this={cells[r]![c]}><Picture {inside} part={place.part} small={!screen.phone || list.length > 40} /></span>{/each}
        {#each { length: longest - parts.length } as _}<span class="cell none"></span>{/each}
      </div>
    {/each}
  </div>
  <div class="foot">
    {#key picked?.part.id}<button type="button" class="says" disabled={!picked} onclick={() => picked && open(picked)} {@attach focus(() => true, 'push')}>
      {#if picked}<Text role="long" lines={1}>{picked.part.name}</Text><Text quiet lines={1}>{placeWords(inside, picked)}, {stateWords(inside, picked.part).toLowerCase()}</Text>
      {:else}<Text role="long" lines={1}>{inside.name}</Text><Text quiet lines={1}>{count(list.length, inside.one, inside.many)}, {seen} {inside.kind === 'album' ? 'heard' : inside.kind === 'comic' ? 'read' : 'seen'}{gone ? `, ${gone} not in your library` : ''}</Text>{/if}
    </button>{/key}
  </div>
</div>

<style>
  .all { display: flex; flex-direction: column; gap: var(--space-gap); height: 100svh; padding: var(--reach-blur) var(--space-edge) var(--space-edge); pointer-events: auto; }
  .wall { --between: var(--space-tight); display: flex; flex: 1; flex-direction: column; gap: var(--between); min-height: 0; touch-action: none; cursor: pointer; }
  .line { display: flex; flex: 1 1 0; gap: var(--between); min-height: 0; }
  .cell { position: relative; flex: 1 1 0; min-width: 0; overflow: hidden; border-radius: var(--space-tight); }
  .cell::after { content: ''; position: absolute; inset: 0; background: var(--canvas); opacity: 0; transition: opacity var(--motion); }
  .unseen::after { opacity: var(--opacity-shade); }
  .on::after { opacity: 0; }
  .none { visibility: hidden; }
  .foot { flex: none; min-height: calc(2lh + var(--space-gap)); }
  .says { display: grid; gap: var(--space-tight); width: 100%; padding: 0; border: 0; background: none; color: inherit; text-align: start; cursor: pointer; opacity: 0; visibility: hidden; }
</style>
