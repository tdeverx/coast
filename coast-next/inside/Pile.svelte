<!-- 3. What is left as a pile, one at a time. Thrown to the right it is seen, to the left it goes to the back. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Blurred, Button, Shade, Stack, Swap, Text, screen } from '../../coastal';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { createSpring, springSet, springTo, stepSpring } from '../../coastal/materials/liquid-glass/vendor';
  import { handSpeed } from '../../coastal/materials/hand';
  import { springOf } from '../../coastal/tokens/motion';
  import Face from './Face.svelte';
  import { count, mine, placesOf, wordsOf, type Inside, type Place, type State } from './data.svelte';
  import { held, type Follows } from './turn.svelte';
  let { inside }: { inside: Inside } = $props();
  const link = useLink(), words = untrack(() => wordsOf(inside)), all = untrack(() => placesOf(inside));
  let pile = $state.raw(all.filter(({ part }) => !['seen', 'soon', 'missing'].includes(mine.state(part)))), before = $state.raw<{ pile: Place[]; id: string; state: State; side: number }[]>([]);
  let wide = $state(innerWidth), high = $state(innerHeight);
  const size = $derived(screen.phone ? { w: wide - 48, h: Math.min(high - 230, inside.shape === 'wide' ? ((wide - 48) * 9) / 16 + 290 : 600) } : { w: Math.min(560, wide - 200), h: Math.min(high - 220, 560) }), top = $derived(pile[0]);
  const far = createSpring(), hand = handSpeed(), nodes = new Map<number, HTMLElement>(); let stop = () => {}, from = 0, busy = false, seen = $state<HTMLElement>(), later = $state<HTMLElement>();

  const write = () => {
    const x = far.value, share = Math.min(1, Math.abs(x) / (size.w * 0.5));
    for (const [i, node] of nodes) { const deep = i === 0 ? 0 : i - share; node.style.transform = i === 0 ? `translate(${x.toFixed(2)}px, ${(Math.abs(x) * 0.05).toFixed(2)}px) rotate(${((x / size.w) * 10).toFixed(3)}deg)` : `translateY(${(deep * 18).toFixed(2)}px) scale(${(1 - deep * 0.06).toFixed(4)})`; node.style.opacity = i > 2 ? String(share) : '1'; } // by hand: how a pile of cards lies
    if (seen) seen.style.opacity = String(Math.max(0, x > 0 ? share : 0)); if (later) later.style.opacity = String(Math.max(0, x < 0 ? share : 0));
  };
  const place = (i: number) => (node: HTMLElement) => { nodes.set(i, node); write(); return () => { if (nodes.get(i) === node) nodes.delete(i); }; };
  const settle = (to: number, speed = 0, done?: () => void) => { stop(); springTo(far, to, springOf(to ? 'push' : 'carry', 'px'), speed); stop = link.run((dt) => { let on = stepSpring(far, dt); if (to && Math.abs(far.value) > wide * 0.5 + size.w * 0.6) on = false; write(); if (!on) done?.(); return on; }); };
  const take = (side: 1 | -1, speed = 0) => {
    if (!top || busy) return; busy = true; const one = top;
    settle(side * (wide * 0.5 + size.w * 0.8), speed || side * 900, () => { // by hand: as fast as a light throw
      before = [...before, { pile, id: one.part.id, state: mine.state(one.part), side }];
      if (side > 0) mine.states[one.part.id] = 'seen';
      pile = side > 0 ? pile.slice(1) : [...pile.slice(1), one]; springSet(far, 0); busy = false; queueMicrotask(write);
    });
  };
  const undo = () => { const last = before.at(-1); if (!last || busy) return; before = before.slice(0, -1); mine.states[last.id] = last.state; pile = last.pile; springSet(far, last.side * (wide * 0.5 + size.w * 0.6)); settle(0); };
  const x: Follows = { grab() { stop(); from = far.value; hand.letGo(); }, move(px) { if (busy) return; springSet(far, from + px); hand.at(from + px); write(); link.run(() => { write(); return false; }); }, drop(thrown) { if (busy) return; const speed = thrown ? hand.letGo() ?? 0 : 0, aim = far.value + speed * 0.15; if (Math.abs(aim) > size.w * 0.3) take(aim > 0 ? 1 : -1, speed); else settle(0, speed); }, by(way) { take(way > 0 ? 1 : -1); } };
  const key = (event: KeyboardEvent) => { if (event.defaultPrevented) return; if (event.key === 'ArrowRight') take(1); else if (event.key === 'ArrowLeft') take(-1); else if (event.key === 'z' || event.key === 'Backspace') undo(); };
  const art = $derived(top?.part.art ?? inside.back);
</script>

<svelte:window bind:innerWidth={wide} bind:innerHeight={high} onkeydown={key} />
<div class="all" style:--wide="{size.w}px" style:--high="{size.h}px">
  <div class="ground"><Swap what={art} by="fade">{#snippet children(art)}<div class="colours"><Blurred {art} /></div>{/snippet}</Swap><Shade /></div>
  {#if top}
    <div class="pile" role="group" aria-label="What is left" {@attach held({ x, wheel: false })}>
      {#each pile.slice(0, 4) as one, i (one.part.id)}<div class="card" style:z-index={4 - i} {@attach place(i)}><Face {inside} place={one} near={i === 0} onseen={() => { mine.states[one.part.id] = 'half'; take(1); }} />{#if i === 0}<span class="says right" bind:this={seen}><Shade /><Text role="title">{words.seen}</Text></span><span class="says" bind:this={later}><Shade /><Text role="title">Not now</Text></span>{/if}</div>{/each}
    </div>
  {:else}<div class="done"><Text role="long" as="h2">All caught up</Text><Text quiet>{count(all.length, inside.one, inside.many)} of {inside.name}</Text></div>{/if}
  <div class="foot"><Stack across gap={screen.phone ? 'nest' : 'gap'}>
    <Button bare icon="undo" label="Put it back" disabled={!before.length} onclick={undo} />
    {#if top}<Button icon="replay" label="Not now" onclick={() => take(-1)} /><Button icon="check" label={words.seen} onclick={() => take(1)} />{/if}
    <Text quiet counts>{pile.length} left</Text>
  </Stack></div>
</div>

<style>
  .all { position: relative; height: 100svh; overflow: hidden; display: grid; place-items: center; pointer-events: auto; }
  .ground, .colours { position: absolute; inset: 0; overflow: hidden; }
  .ground > :global(.swap) { position: absolute; inset: 0; }
  .pile { position: relative; width: var(--wide); height: var(--high); touch-action: none; cursor: grab; }
  .card { position: absolute; inset: 0; transform-origin: 50% 100%; will-change: transform; }
  .says { --corner: var(--radius); position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; border-radius: var(--radius); opacity: 0; pointer-events: none; }
  .says > :global(:last-child) { position: relative; }
  .done { position: relative; display: grid; gap: var(--space-nest); justify-items: center; }
  .foot { position: absolute; bottom: var(--space-edge); }
</style>
