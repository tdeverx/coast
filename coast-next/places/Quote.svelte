<!--
  What someone said, on the same blurred paper as a ticket, and as large as any wide card. It answers like one. Pressed, it goes on to the rest of what they said.
  One that gives something away says so first, and only a press brings the words into focus. With `behind` it lies on a pile, as a `Deck` does, and a press brings up the next.
-->
<script lang="ts">
  import { Avatar, Blurred, Look, Plane, Swap, Text, useAnswer, useMotion, useNearby } from './kit';
  import Stars from './Stars.svelte';
  import type { Review } from '../rows/said';
  let { one, open = false, behind = [], line, onclick }: { one: Review; open?: boolean; /** The pictures of those under it. */ behind?: string[]; /** Stands under it, for a pile. */ line?: string; onclick?: () => void } = $props();
  const { share } = useMotion(), here = useNearby(), answer = useAnswer(() => true, () => false);
  /** by hand: held down is three steps. Two lines leave room for the rest of it */
  const HELD = 3, held = $derived(answer.steps >= HELD), LINES = { all: 2, best: 3, rest: 3 } as const;
  let told = $state(false);
  const shut = $derived(!!one.spoils && !told), says = $derived(shut ? 'shut' as const : open ? 'all' as const : 'best' as const);
</script>
{#snippet paper(art: string)}<span class="paper" data-corner><Blurred {art} paper hides /></span>{/snippet}
<div class="quote" class:pile={behind.length} {@attach here.watch} {@attach share('--near', () => here.near, 'push')}>
  <div class="body">
    {#each behind.slice(0, 2) as art, i (i)}<span class={['under', i ? 'left' : 'right']}><Look shape="wide" aside={here.aside}>{@render paper(art)}</Look></span>{/each}
    <Look shape="wide" near={here.near} held={held} aside={here.aside}>{@render paper(one.art)}</Look>
    <Plane><div class="on">
      <div class="words"><Swap id="{one.name} {says}" what={one}>{#snippet children(now)}{#if says === 'shut'}<Text role="title">{now.spoils}</Text>{:else}<div class="said"><Text role="title" lines={LINES[says]}>{now.best}</Text>{#if says === 'all'}<Text role="read" lines={LINES.rest}>{now.text}</Text>{/if}</div>{/if}{/snippet}</Swap></div>
      <div class="name"><Swap id={one.name} what={one}>{#snippet children(now)}<div class="by"><Avatar name={now.name} art={now.face} /><span class="who"><Text lines={1}>{now.name}</Text>{#if now.when}<Text role="small" quiet lines={1}>{now.when}</Text>{/if}</span><Stars value={now.value} /></div>{/snippet}</Swap></div>
    </div></Plane>
    <button class="hit" type="button" data-corner aria-label="{one.name}: {shut ? one.spoils : one.best}" onclick={() => { if (shut) told = true; else onclick?.(); }} {@attach answer.watch}></button>
  </div>
  {#if line}<Text lines={1}>{line}</Text>{/if}
</div>
<style>
  .quote { --near: 0; --tall: var(--outer-card, var(--size-card)); display: grid; gap: var(--space-nest); }
  .body { position: relative; width: max-content; }
  .paper { --corner: var(--radius); --side: var(--tall); position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-wide); max-width: calc(100vw - 2 * var(--space-edge)); overflow: hidden; background: var(--fill-quiet); }
  .on { position: absolute; inset: var(--space-gap); display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-nest); }
  .words { flex: 1; min-height: 0; }
  .name { flex: none; height: var(--size-control); }
  .said { display: grid; gap: var(--space-nest); }
  .by { display: flex; min-height: var(--size-control); align-items: center; gap: var(--space-nest); }
  .who { flex: 1; min-width: 0; display: grid; }
  .hit { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  /* The pile of a `Deck`: by hand: half the turn, as a wide card is about twice as wide, and the same way out. */
  .pile { gap: var(--space-edge); padding-block-start: var(--space-gap); margin-inline-end: var(--space-edge); }
  .under { position: absolute; inset: 0; transform-origin: bottom; pointer-events: none; }
  .left { transform: translateX(calc(-1 * (var(--space-nest) + var(--near) * var(--space-gap)))) rotate(calc(-0.004turn - var(--near) * 0.004turn)); } /* by hand: as said above, less far as it is wider */
  .right { transform: translateX(calc(var(--space-nest) + var(--near) * var(--space-gap))) rotate(calc(0.004turn + var(--near) * 0.004turn)); } /* by hand: as said above */
</style>
