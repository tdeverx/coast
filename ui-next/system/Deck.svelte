<!-- NEW. Cards that overlap, so only their tops show. `up`: pull one out and it opens, while the rest slip under the edge.
     `aside`: the chosen one slides out of the deck and what is in it is said somewhere else. -->
<script lang="ts" generics="T extends { id: string; name: string }">
  import type { Snippet } from 'svelte'; import { useMoves } from './feel';
  let { items, open = $bindable(null), mode = 'up', label, head, picture, body }: { items: T[]; open?: string | null; mode?: 'up' | 'aside'; label: string; head: Snippet<[T, boolean]>; picture: Snippet<[T]>; body?: Snippet<[T]> } = $props();
  const moves = useMoves(); let high = $state(600), sum = 0, quiet = 0;
  const n = $derived(items.length), k = $derived(items.findIndex(c => c.id === open)), aside = $derived(mode === 'aside'), tall = $derived(aside ? Math.min(240, high * .34) : Math.max(200, high - 28 - n * 13)), more = $derived(high < 500 ? tall * .3 : tall * .5);
  const peek = $derived(aside ? Math.min(72, (high - tall - more) / Math.max(1, n - 1)) : Math.min(116, (high - 150) / Math.max(1, n - 1)));
  const place = (i: number) => {
    if (aside) return `translate3d(${i === k ? 'calc(-1 * var(--deck-out, 40px))' : '0px'}, ${i * peek + (k >= 0 && i > k ? more : 0)}px, 0)`;
    if (k < 0) return `translate3d(0, ${i * peek}px, 0)`; if (i === k) return 'translate3d(0, 0, 0)';
    const slot = i < k ? i : i - 1; return `translate3d(0, ${high - 20 - (n - 1 - slot) * 13}px, 0) scale(${(.9 + slot * .016).toFixed(3)})`;
  };
  const step = (by: number) => { open = items[Math.max(0, Math.min(n - 1, (k < 0 ? 0 : k) + by))].id; };
  function keys(e: KeyboardEvent) { if (e.key === 'Escape' && !aside && open) { e.stopPropagation(); open = null; } const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (by && (aside || open)) { e.preventDefault(); step(by); (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.head')[Math.max(0, k)]?.focus(); } }
  function wheel(e: WheelEvent) { if (!aside) return; const now = e.timeStamp; if (now - quiet > 200) sum = 0; quiet = now; sum += e.deltaY; if (Math.abs(sum) > 60) { step(Math.sign(sum)); sum = 0; } }
</script>
<div class="deck" class:aside role="group" aria-label={label} bind:clientHeight={high} onkeydown={keys} onwheel={wheel}>
  {#each items as c, i (c.id)}<section class="card" class:out={c.id === open} class:tucked={!aside && k >= 0 && i !== k} aria-label={c.name} style:transform={place(i)} style:height={`${tall}px`} style:z-index={i}>
    <div class="skin" in:moves.arrive|global={{ i, y: 160 }}><div class="art" aria-hidden="true">{@render picture(c)}</div><button class="head" type="button" aria-expanded={aside ? undefined : c.id === open} aria-pressed={aside ? c.id === open : undefined} tabindex={!aside && k >= 0 && i !== k ? -1 : 0} onclick={() => open = !aside && open === c.id ? null : c.id}>{@render head(c, c.id === open)}</button>
      {#if body && c.id === open}<div class="body scroller" in:moves.arrive={{ i: 1 }}>{@render body(c)}</div>{/if}</div></section>{/each}
  {#if !aside && k >= 0}<button class="tuck" type="button" aria-label="Put the card back" onclick={() => open = null}></button>{/if}
</div>
<style>
  .deck { position: relative; height: 100%; } .card { position: absolute; inset: 0 0 auto; transition: transform var(--move), height var(--move); transform-origin: 50% 0; }
  .skin { position: absolute; inset: 0; border-radius: 28px; overflow: hidden; background: #0b0e15; box-shadow: 0 -10px 30px rgb(0 0 0 / .45); transition: translate var(--move); } .skin::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .16), inset 0 1.5px 1px -.5px rgb(255 255 255 / .55); }
  @media (hover: hover) { .card:not(.out, .tucked):has(.head:hover) .skin { translate: 0 -8px; } }
  .art { position: absolute; inset: 0 0 auto; height: min(100%, 420px); mask-image: linear-gradient(#000 25%, transparent); } .card.out .art { mask-image: linear-gradient(#000 12%, rgb(0 0 0 / .4) 60%, transparent); } .deck.aside .art { height: 100%; mask-image: none; }
  .head { position: relative; z-index: 1; width: 100%; height: 72px; display: flex; align-items: center; gap: 12px; padding: 0 20px; border: 0; cursor: pointer; background: linear-gradient(rgb(0 0 0 / .68), rgb(0 0 0 / .3) 50%, transparent); text-align: start; } .aside .head { height: 100%; align-items: flex-start; padding-top: 18px; }
  .head:focus-visible { outline-offset: -6px; border-radius: 26px; } .body { position: relative; height: calc(100% - 72px); box-sizing: border-box; } .tucked { pointer-events: none; } .tuck { position: absolute; inset: auto 0 -24px; height: 120px; z-index: 40; border: 0; background: none; cursor: pointer; }
</style>
