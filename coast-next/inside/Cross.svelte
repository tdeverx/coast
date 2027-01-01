<!-- 2. Every part has the whole screen. Sideways is the next one, up and down the next season, and each season remembers where you were in it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Shade, Text, Title, screen } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import Does from './Does.svelte';
  import Picture from './Picture.svelte';
  import { factsOf, mine, placesOf, placeWords, stateWords, storyOf, type Inside } from './data.svelte';
  import { held, near, useTurn, type Follows } from './turn.svelte';
  let { inside }: { inside: Inside } = $props();
  const list = untrack(() => placesOf(inside)), groups = untrack(() => inside.groups), start = list[untrack(() => mine.at(inside))]!, { focus } = useMotion();
  let wide = $state(innerWidth), high = $state(innerHeight);
  const rows = groups.map((group, g) => useTurn({ count: () => group.parts.length, step: () => wide, start: g === start.g ? start.p : 0 }));
  const down = useTurn({ count: () => groups.length, step: () => high, start: start.g });
  const row = $derived(rows[down.at]!), now = $derived(list.find(({ g, p }) => g === down.at && p === row.at)!), story = $derived(storyOf(inside, now.part));
  const x: Follows = { grab: () => row.grab(), move: (px) => row.move(px), drop: (thrown) => row.drop(thrown), by: (far) => row.by(far) };
  const key = (event: KeyboardEvent) => { const far = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[event.key]; if (!far || event.defaultPrevented) return; event.preventDefault(); if (Math.abs(far) === 1) row.by(far); else down.by(far / 2); };
  const most = Math.max(...groups.map(({ parts }) => parts.length));
  $effect(() => { void wide; void high; untrack(() => { down.again(); rows.forEach((one) => one.again()); }); });
</script>

<svelte:window bind:innerWidth={wide} bind:innerHeight={high} onkeydown={key} />
<div class="all" role="group" aria-label={inside.many} {@attach held({ x, y: groups.length > 1 ? down : undefined })}>
  {#each near(groups, down.at, 1) as { one: group, i: g } (group.name)}
    <div class="row" {@attach down.place(g, (off, node) => { node.style.transform = `translate3d(0, ${(off * 100).toFixed(3)}%, 0)`; })}>
      {#each near(group.parts, rows[g]!.at, 1) as { one: part, i: p } (part.id)}
        <div class="cell" {@attach rows[g]!.place(p, (off, node) => { node.style.transform = `translate3d(${(off * 100).toFixed(3)}%, 0, 0)`; (node.firstElementChild as HTMLElement).style.transform = `translate3d(${(-off * 30).toFixed(3)}%, 0, 0)`; })}><div class="art"><Picture {inside} {part} top={inside.shape !== 'wide'} /></div></div>
      {/each}
    </div>
  {/each}
  <div class="dark"><Shade edge="bottom" words solid /></div>
  {#key now.part.id}<div class="words" {@attach focus(() => true)}>
    <Text as="p">{placeWords(inside, now)}</Text>
    <Title name={now.part.name} as="h2" />
    {#if story}<Text as="p" role="read" lines={screen.phone ? 2 : 3}>{story}</Text>{/if}
    <div class="facts">{#each [stateWords(inside, now.part), ...factsOf(now.part)] as fact}<Text quiet>{fact}</Text>{/each}</div>
    <Does {inside} part={now.part} />
  </div>{/key}
  <div class="map" style:--most={most} role="group" aria-label="Where you are" data-own-hand>
    {#each groups as group, g (group.name)}<div class="line" class:on={g === down.at}>{#each group.parts as part, p (part.id)}<button type="button" tabindex="-1" aria-label="{group.name}, {inside.one} {part.n}" class:on={g === down.at && p === row.at} class:seen={mine.state(part) === 'seen'} onclick={() => { rows[g]!.go(p); down.go(g); }}></button>{/each}</div>{/each}
  </div>
</div>

<style>
  .all { position: relative; height: 100svh; overflow: hidden; touch-action: none; cursor: grab; pointer-events: auto; }
  .row, .cell, .art, .dark { position: absolute; inset: 0; }
  .cell { overflow: hidden; }
  .dark { pointer-events: none; inset-block-start: 30%; } /* by hand: as far as the words reach */
  .words { position: absolute; inset: auto auto var(--space-edge) var(--space-edge); display: grid; gap: var(--space-nest); width: min(var(--width-read), calc(100% - 2 * var(--space-edge))); opacity: 0; visibility: hidden; }
  .facts { display: flex; flex-wrap: wrap; gap: 0 var(--space-gap); }
  .words > :global(:last-child) { margin-block-start: var(--space-nest); }
  .map { position: absolute; right: var(--space-edge); bottom: var(--space-edge); display: grid; }
  .line { display: flex; }
  .map button { position: relative; width: var(--space-nest); height: var(--space-nest); padding: 0; border: 0; background: none; cursor: pointer; }
  .map button::before { content: ''; position: absolute; inset: 0; margin: auto; width: var(--size-thread); height: var(--size-thread); border-radius: var(--radius-round); background: var(--ink); opacity: var(--opacity-shimmer); transition: scale var(--motion), opacity var(--motion); }
  .map .seen::before { opacity: var(--opacity-rest); }
  .map .on.on::before { opacity: 1; }
  .map button.on.on::before { scale: 2.4; } /* by hand: as large as there is room between two */
  @media (max-width: 640px) { .map { top: calc(var(--reach-blur)); bottom: auto; } }
</style>
