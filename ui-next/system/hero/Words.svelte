<!-- Path, title, facts and story: always these four, always in this order. An empty one leaves no gap. -->
<script lang="ts">
  import type { Hero } from './hero';
  import Title from './Title.svelte';
  import { useMoves } from '../feel';
  let { hero, sizes, logoHeight, centre = false, story = true }: { hero: Hero; sizes?: number[]; logoHeight?: number; centre?: boolean; story?: boolean } = $props();
  const moves = useMoves();
</script>
<div class="words" class:centre>
  {#if hero.path?.length}<p class="path" in:moves.arrive|global={{ i: 0 }}>{#each hero.path as step}<a href="#path" onclick={e => e.preventDefault()}>{step}</a>{/each}</p>{/if}
  <div in:moves.arrive|global={{ i: 1 }}><Title {hero} {sizes} {logoHeight} {centre} /></div>
  {#if hero.facts?.length}<p class="facts" in:moves.arrive|global={{ i: 2 }}>{#each hero.facts as fact}<span>{fact}</span>{/each}</p>{/if}
  {#if story && hero.story}<p class="story" in:moves.arrive|global={{ i: 3 }}>{hero.story}</p>{/if}
</div>
<style>
  .words { display: grid; gap: 14px; min-width: 0; width: 100%; max-width: var(--copy); } .words > * { min-width: 0; }
  .path, .facts { display: flex; flex-wrap: wrap; column-gap: 16px; height: 20px; overflow: hidden; font: 650 14px/20px var(--font-sans); color: var(--soft-ink); }
  .path { flex-wrap: nowrap; column-gap: 0; } .path a { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 0 1 auto; border-radius: 4px; } .path a:hover { color: #fff; }
  .path a + a { flex-shrink: 0; } .path a + a::before { content: ''; display: inline-block; width: 5px; height: 5px; margin: 0 9px 2px 7px; border: solid currentColor; border-width: 1.75px 1.75px 0 0; rotate: 45deg; opacity: .55; }
  .facts span { white-space: nowrap; }
  .story { color: var(--soft-ink); font: 500 14px/1.6 var(--font-sans); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; text-wrap: pretty; }
  .centre { justify-items: center; text-align: center; } .centre .facts, .centre .path { justify-content: center; } .centre > div { width: 100%; } .centre .path { max-width: 100%; }
  @media (max-width: 767px) { .words { gap: 8px; } .facts { column-gap: 12px; } }
</style>
