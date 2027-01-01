<!-- 4. A season and a part, each on a drum, over the picture of the one in the middle. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Shade, Swap, Text, screen } from '../../coastal';
  import Does from './Does.svelte';
  import Picture from './Picture.svelte';
  import Roll from './Roll.svelte';
  import { factsOf, mine, placesOf, stateWords, storyOf, type Inside } from './data.svelte';
  import { useTurn } from './turn.svelte';
  let { inside }: { inside: Inside } = $props();
  const list = untrack(() => placesOf(inside)), groups = untrack(() => inside.groups), start = list[untrack(() => mine.at(inside))]!, several = groups.length > 1, step = () => 44; // by hand: one line, as `--size-control`
  /** One drum for all parts: the other one turns along when it comes into the next season. */
  const parts = useTurn({ count: () => list.length, step, start: start.i, free: true, onturn: (i) => { const g = list[i]!.g; if (!leads && g !== seasons.to) seasons.go(g); } });
  let leads = false;
  const seasons = useTurn({ count: () => groups.length, step, start: start.g, free: true, onturn: (g) => { if (leads) parts.set(list.findIndex((one) => one.g === g)); } });
  /** Turned by hand, the season leads. */
  const lead = { ...seasons, get at() { return seasons.at; }, get value() { return seasons.value; }, get to() { return seasons.to; }, grab() { leads = true; seasons.grab(); }, go(to: number, speed?: number) { leads = true; seasons.go(to, speed); }, by(far: number) { leads = true; seasons.by(far); }, drop(thrown?: boolean) { seasons.drop(thrown); } };
  const now = $derived(list[parts.at]!), story = $derived(storyOf(inside, now.part));
  const key = (event: KeyboardEvent) => { const far = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 2, ArrowLeft: -2 }[event.key]; if (!far || event.defaultPrevented) return; event.preventDefault(); if (Math.abs(far) === 1) { leads = false; parts.by(far); } else lead.by(far / 2); };
</script>

<svelte:window onkeydown={key} />
<div class="all" class:phone={screen.phone}>
  <div class="art"><Swap what={now} id={now.part.id} by="fade">{#snippet children({ part })}<div class="picture"><Picture {inside} {part} /></div>{/snippet}</Swap><Shade edge="bottom" solid words />{#if !screen.phone}<Shade edge="right" />{/if}</div>
  <div class="words">
    <div class="facts">{#each [stateWords(inside, now.part), ...factsOf(now.part)] as fact}<Text quiet counts>{fact}</Text>{/each}</div>
    {#if !screen.phone}<div class="story"><Text as="p" role="read" lines={3} quiet={!story}>{story ?? (inside.kind === 'show' ? (now.part.story ? 'Its story stays hidden until you have seen it.' : 'Nobody has written down what this one is about yet.') : ' ')}</Text></div>{/if}
    <Does {inside} part={now.part} />
  </div>
  <div class="drums" data-drums>
    <div class="line" data-corner></div>
    {#if several}<Roll label="Which {inside.group}" turn={lead as typeof seasons} lines={groups.map((one) => ({ key: one.name, text: one.name }))} wide={inside.kind === 'comic'} />{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions (only hears which of the two has the hand) -->
    <div class="parts" onpointerdowncapture={() => { leads = false; }} onwheelcapture={() => { leads = false; }}><Roll label="Which {inside.one}" turn={parts} wide lines={list.map(({ part }) => ({ key: part.id, text: part.name, number: part.n, quiet: mine.state(part) === 'missing' }))} /></div>
  </div>
</div>

<style>
  .all { position: relative; height: 100svh; overflow: hidden; pointer-events: auto; }
  .art, .picture { position: absolute; inset: 0; }
  .art > :global(.swap) { position: absolute; inset: 0; }
  .words { position: absolute; inset: auto auto var(--space-edge) var(--space-edge); display: grid; gap: var(--space-nest); width: min(var(--size-panel), calc(100% - 2 * var(--space-edge))); }
  .facts { display: flex; flex-wrap: wrap; gap: 0 var(--space-gap); }
  .story { min-height: 3lh; }
  .drums { position: absolute; right: var(--space-edge); top: 50%; translate: 0 -50%; display: flex; width: min(calc(1.6 * var(--size-panel)), 50%); } /* by hand: room for a season and a long name */
  .parts { display: flex; flex: 2; min-width: 0; }
  .line { --corner: var(--radius); --side: var(--size-control); position: absolute; inset: calc(50% - var(--size-control) / 2) 0 auto; height: var(--size-control); background: var(--fill-quiet); }
  .phone .art { inset-block-end: 45%; } /* by hand: the picture above, the drums where the thumb is */
  .phone .words { bottom: calc(7 * var(--size-control) + var(--space-edge)); }
  .phone .drums { inset: auto var(--space-nest) var(--space-nest); top: auto; translate: none; width: auto; }
</style>
