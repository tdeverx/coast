<script lang="ts">
  import { makeMoves, setMoves } from '../shared/feel'; import { wide } from '../shared/data'; import { explorations } from './explorations'; import Review from './Review.svelte'; import type { Amount } from './coast/media';
  const moves = makeMoves({ response: .4, bounce: .16, travel: 14, step: 22, page: 'push' }); setMoves(() => moves);
  const query = new URLSearchParams(location.search), bare = query.has('bare');
  const read = () => Math.max(0, explorations.findIndex(e => e.id === location.hash.slice(1)));
  let at = $state(read()), amount = $state<Amount>((query.get('amount') as Amount) ?? 'normal'); const e = $derived(explorations[at]);
  const go = (i: number) => { location.hash = explorations[(i + explorations.length) % explorations.length].id; };
</script>
<svelte:window onhashchange={() => at = read()} onkeydown={e => { if (e.key === ']') go(at + 1); if (e.key === '[') go(at - 1); }} />
<main class="scroller" style={moves.css}>
  {#key e.art}<img class="sky" src={wide(e.art)} alt="" />{/key}
  {#key `${e.id}${amount}`}<div class="stage" style:--w={`${e.width ?? 780}px`}><e.view {amount} /></div>{/key}
</main>
{#if !bare}<Review {at} {go} bind:amount />{/if}
<style>
  main { position: relative; height: 100dvh; overflow: hidden auto; } .sky { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: cover; mask-image: linear-gradient(#000, rgb(0 0 0 / .35)); animation: in .5s both; } @keyframes in { from { opacity: 0; } }
  .stage { position: relative; min-height: 100%; display: grid; align-content: center; max-width: var(--w); margin-inline: auto; padding: 32px 16px 96px; }
  @media (max-width: 560px) { .stage { padding: 12px 8px 88px; align-content: start; } }
</style>
