<!-- 11. Seasons as posters. The episodes of the one that was pressed come out from under it with their numbers, and the row is already at the next one to see. The poster stays at the edge while you go along them, and a second press puts them back. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { Card, Page, Section, Strip } from '../../coastal';
  import { motions } from '../../coastal/tokens/motion';
  import { springClock, useLink, type Clock } from '../../coastal/materials/linked.svelte';
  import Top from './Top.svelte';
  import { large, mine, placesOf, stateWords, wordsOf, type Inside, type Place } from './data.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const link = useLink(), list = untrack(() => placesOf(inside)), alone = untrack(() => inside.groups.length === 1), start = list[untrack(() => mine.at(inside))]!;
  const groups = untrack(() => inside.groups.map((group, g) => ({ group, g, places: list.filter((one) => one.g === g) })));
  /** Which one is out, which one goes back under its poster, and which episode is wide. */
  let out = $state<number>(), back = $state<number>(), wide = $state<string>();
  const posters = new Map<number, HTMLElement>(), slices = new Map<string, HTMLElement>();
  const keep = <K,>(map: Map<K, HTMLElement>, id: K) => (node: HTMLElement) => { map.set(id, node); return () => map.delete(id); };
  let room = $state<HTMLElement>();
  const row = () => room!.querySelector<HTMLElement>('.row')!;
  const near = (box: DOMRect) => box.right > -innerWidth / 2 && box.left < innerWidth * 1.5; // by hand: a little past what is in sight
  /** The next one to see in a season: halfway in one, or else the first that is not seen. */
  const nextOf = (g: number) => { const all = groups[g]!.places, half = all.find(({ part }) => mine.state(part) === 'half'); return half ?? all.find(({ part }) => mine.state(part) !== 'seen') ?? all[0]!; };

  let stop = () => {}, settle = () => {}, moving = false;
  /** Opens one season, or none, and has everything go to its new place from where it stood. */
  const turn = async (g: number | undefined, still = false) => {
    stop(); settle();
    const scroller = row(), was = out, pressed = g ?? was!, next = g === undefined ? undefined : nextOf(g);
    const stood = new Map([...posters, ...slices].map(([id, node]) => [id, node.getBoundingClientRect()] as const));
    scroller.style.scrollSnapType = 'none';
    back = was; out = g; wide = undefined; await tick();
    const edge = parseFloat(getComputedStyle(scroller).paddingInlineStart), poster = posters.get(pressed)!;
    if (next) { const to = slices.get(next.part.id)!; scroller.scrollLeft += to.getBoundingClientRect().left - edge - parseFloat(getComputedStyle(to).scrollMarginInlineStart); }
    else scroller.scrollLeft += poster.getBoundingClientRect().left - Math.max(edge, stood.get(pressed)!.left);
    clip(); moving = true;
    const go: Goes[] = [], add = (node: HTMLElement, from: number, to: number, wait = 0, behind?: Goes) => { if (Math.abs(from - to) < 1 && Math.abs(from) < 1) return; const clock = springClock(wait >= 0 ? 'carry' : 'push'); clock.to(1, node); const one = { node, from, to, clock, wait: Math.max(0, wait), behind }; go.push(one); place(one); return one; };
    const heads = new Map<number, Goes | undefined>();
    for (const [id, node] of posters) { const now = node.getBoundingClientRect(), before = stood.get(id)!; if (near(now) || near(before)) heads.set(id as number, add(node, before.left - now.left, 0, -1)); }
    const at = new Map([...posters].map(([id, node]) => [id, settled(node, heads.get(id))]));
    /** Under the middle of its poster. */
    const under = (at: DOMRect, box: DOMRect) => at.left + (at.width - box.width) / 2;
    let k = 0;
    if (g !== undefined) for (const { part } of groups[g]!.places) { const node = slices.get(part.id)!, now = node.getBoundingClientRect(); if (near(now)) add(node, under(at.get(g)!, now) - now.left, 0, now.left > at.get(g)!.left && now.left < innerWidth ? k++ * motions.carry.step : 0, heads.get(g)); }
    if (was !== undefined) for (const { part } of groups[was]!.places) { const node = slices.get(part.id)!, now = node.getBoundingClientRect(), before = stood.get(part.id)!; if (near(before) && before.right > stood.get(was)!.right) add(node, before.left - now.left, under(at.get(was)!, before) - now.left, -1); else node.style.visibility = 'hidden'; }
    let opens: ReturnType<typeof setTimeout> | undefined;
    settle = () => { moving = false; clearTimeout(opens); for (const { node } of go) node.style.transform = ''; back = undefined; scroller.style.scrollSnapType = ''; clip(); settle = () => {}; };
    if (still || link.still) { settle(); wide = next?.part.id; return; }
    // The next one opens once the others are on their way.
    if (next) opens = setTimeout(() => { wide = next.part.id; }, motions.carry.step * 8); // by hand: as long as eight of them take to leave
    let time = 0;
    stop = link.run((dt) => {
      time += dt * 1000; let on = false;
      for (const one of go) { if (time < one.wait) on = true; else if (one.clock.step(dt)) on = true; place(one); }
      link.moved([scroller]);
      if (!on) { settle(); wide ??= next?.part.id; }
      return on;
    });
  };
  type Goes = { node: HTMLElement; from: number; to: number; clock: Clock; wait: number; /** The poster it comes from, which is on its way too. */ behind?: Goes };
  const shift = ({ from, to, clock, behind }: Goes): number => from + (to - from) * clock.value + (behind ? shift(behind) * (1 - clock.value) : 0);
  const place = (one: Goes) => { one.node.style.transform = `translateX(${shift(one).toFixed(2)}px)`; };
  /** Where a poster ends up, whatever it is doing now. */
  const settled = (node: HTMLElement, one?: Goes) => { const box = node.getBoundingClientRect(); return new DOMRect(box.x - (one ? shift(one) : 0), box.y, box.width, box.height); };
  /** What has gone past the poster stays under it. */
  const clip = () => { if (out === undefined || moving) return; const of = room?.querySelector<HTMLElement>('.out'), poster = posters.get(out); if (!of || !poster) return; const box = poster.getBoundingClientRect(), past = box.right - of.getBoundingClientRect().left; of.style.clipPath = past > 0 ? `inset(-100px -100vw -100px ${past.toFixed(1)}px)` : ''; }; // by hand: far enough for what lifts
  onMount(() => { const scroller = row(); scroller.addEventListener('scroll', clip, { passive: true }); if (alone) void turn(0, true); return () => { scroller.removeEventListener('scroll', clip); stop(); settle(); }; });

  const into = (place: Place) => { const box = slices.get(place.part.id), scroller = row(); if (!box) return; const at = box.getBoundingClientRect(), from = parseFloat(getComputedStyle(scroller).paddingInlineStart) + parseFloat(getComputedStyle(box).scrollMarginInlineStart); if (at.left < from - 1 || at.right > innerWidth) scroller.scrollLeft += at.left - from; };
  /** The card went on to another one, so the row goes along behind it. */
  const follow = async (place: Place) => { if (place.g !== out) await turn(place.g, true); wide = place.part.id; await tick(); into(place); };
  const face = (place: Place) => slices.get(place.part.id)?.querySelector<HTMLElement>('.picture') ?? undefined;
  const press = (place: Place) => { if (wide !== place.part.id) { wide = place.part.id; return; } up.open({ inside, list, at: place.i, full: true, from: () => face(place), back: face, onturn: follow }); };
  const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && out !== undefined && !up.now && !event.defaultPrevented) void turn(undefined); };
  const says = (g: number) => { const parts = groups[g]!.group.parts, seen = parts.filter((part) => mine.state(part) === 'seen').length; return parts.every((part) => mine.state(part) === 'missing') ? 'Not in your library' : seen === parts.length ? wordsOf(inside).seen.replace(' it', ' all of it') : `${seen} of ${parts.length} ${inside.kind === 'album' ? 'heard' : inside.kind === 'comic' ? 'read' : 'seen'}`; };
  const title = $derived(alone ? large(inside.many) : inside.kind === 'comic' ? 'Stories' : `${large(inside.group)}s`);
</script>

<svelte:window onkeydown={key} onresize={clip} />
<div class="room" bind:this={room} style:--poster="calc(var(--size-card) * {inside.kind === 'album' ? 1 : 2 / 3})">
  <Top {inside} />
  <Page>
    <Section {title} at={start.g}>
      {#each groups as { group, g, places } (g)}{@const gone = group.parts.every((part) => mine.state(part) === 'missing')}
        <div class="season" class:is={g === out}>
          <div class="poster" data-grey={gone ? '' : undefined} {@attach keep(posters, g)}><Card name={alone ? inside.name : group.name} art={group.art ?? inside.tall ?? inside.back} shape={inside.kind === 'album' ? 'square' : 'poster'} caption line={says(g)} onclick={() => void turn(g === out ? undefined : g)} /></div>
          {#if g === out || g === back}<div class="parts" class:out={g === out} class:back={g !== out} inert={g !== out}>
            {#each places as place (place.part.id)}{@const { part } = place}{@const open = wide === part.id}
              <div class="slice" {@attach keep(slices, part.id)} data-grey={mine.state(part) === 'missing' ? '' : undefined}>
                <Strip name={part.name} line="{large(inside.one)} {part.n}, {stateWords(inside, part).toLowerCase()}" short={String(part.n)} art={part.art ?? inside.back} {open} sealed={mine.sealed(inside, part)}>
                  {#snippet children(picture)}<Card name="{inside.one} {part.n}, {part.name}" shape="wide" slim={!open} {picture} corners={{ 'bottom-right': ['watched'] }} badges={mine.state(part) === 'seen' ? [{ id: 'watched', icon: 'check', label: wordsOf(inside).seen, bare: true, large: true }] : []} onpoint={(is) => { if (is && !mine.sealed(inside, part) && back === undefined) wide = part.id; }} onclick={() => press(place)} />{/snippet}
                </Strip>
              </div>
            {/each}
          </div>{/if}
        </div>
      {/each}
    </Section>
  </Page>
</div>

<style>
  .season, .parts { display: flex; gap: var(--space-gap); }
  .season { position: relative; }
  .season.is { scroll-snap-align: none; }
  .poster { position: relative; z-index: 2; flex: none; }
  /* It stays at the edge as the head of its own, until the next one comes. */
  .is .poster { position: sticky; left: 0; }
  .slice { flex: none; scroll-snap-align: start; scroll-margin-inline-start: calc(var(--poster) + var(--space-gap)); }
  /* On its way back it takes no room any more. */
  .back { position: absolute; left: calc(var(--poster) + var(--space-gap)); pointer-events: none; }
  /* by hand: on a phone only its end stays in sight, or there is no room for an episode */
  @media (max-width: 640px) {
    .is .poster { left: calc(var(--size-control) - var(--poster) - var(--space-edge)); }
    .parts { --width-page: calc(100vw - 2 * var(--space-edge) - var(--size-control) - var(--height-row)); } /* by hand: so the number of the one after it is in sight too */
    .slice { scroll-margin-inline-start: calc(var(--size-control) + var(--space-gap) - var(--space-edge)); }
  }
</style>
