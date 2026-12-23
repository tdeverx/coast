<!-- The review page: Coast's header and a shelf are stand-ins, the hero between them is the proposal. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import Label from '../../components/Label.svelte'; import Segment from '../../components/SegmentedControl.svelte';
  import { liquidGlass } from '../../components/internal/glass.ts';
  import { makeMoves, setMoves } from '../shared/feel'; import Face from '../shared/Face.svelte'; import { people } from '../shared/data';
  import { directions } from './directions'; import { heroes } from './cases';
  import Cover from '../../system/hero/Cover.svelte'; import Docked from '../../system/hero/Docked.svelte'; import { takeOff } from '../../system/hero/flight';
  const query = new URLSearchParams(location.search), bare = query.has('bare');
  const read = () => { const [d, c] = location.hash.slice(1).split('-'); return { d: Math.max(0, directions.findIndex(x => x.id === d)), c: Math.max(0, heroes.findIndex(x => x.id === c)) }; };
  let at = $state(read()), width = $state(innerWidth), past = $state(false), sheet: HTMLElement;
  const direction = $derived(directions[at.d]), hero = $derived(heroes[at.c]), phone = $derived(width < 768);
  const moves = $derived(makeMoves(direction.feel)); setMoves(() => moves);
  $effect(() => { document.documentElement.style.cssText = moves.css; });
  const go = (d: number, c: number) => { d = (d + directions.length) % directions.length; c = (c + heroes.length) % heroes.length; at = { d, c }; history.replaceState(null, '', `#${directions[d].id}-${heroes[c].id}`); };
  function pick(c: number, card: HTMLElement) {
    if (c === at.c) return sheet.scrollTo({ top: 0, behavior: 'smooth' });
    takeOff(heroes[c].cover && card.querySelector('.cover')); sheet.scrollTop = 0; go(at.d, c); }
  // The small bar takes over only once the hero's own actions have gone.
  function scrolled() { const last = sheet.querySelector('.hero .actions') ?? sheet.querySelector('.hero'); past = !!last && last.getBoundingClientRect().bottom < 64; }
  const groups = ['Media', 'People', 'Planned', 'Hard cases'] as const;
</script>
<svelte:window bind:innerWidth={width} onhashchange={() => at = read()} onkeydown={e => { if ((e.target as HTMLElement).closest('input, .segmented-control, [data-carousel]')) return; if (e.key === 'ArrowRight') go(at.d, at.c + 1); if (e.key === 'ArrowLeft') go(at.d, at.c - 1); }} />
<main class="sheet scroller" bind:this={sheet} onscroll={scrolled}>
  <header class="top"><Label icon="coast" text="Coast" scale="large" /><Face person={people.morgan} size={36} /></header>
  {#key direction.id}<direction.view {hero} {phone} />{/key}
  <div class="shelves">
    {#each groups as group}<section class="shelf"><h2>{group}</h2><div class="scroller row">
      {#each heroes as entry, i (entry.id)}{#if entry.group === group}<button type="button" aria-current={i === at.c || undefined} onclick={e => pick(i, e.currentTarget)}>
        <span class="art">{#if entry.cover}<Cover cover={entry.cover} />{:else if entry.art}<Cover cover={{ src: entry.art, shape: 'poster' }} />{:else}<i>{entry.title}</i>{/if}</span><span class="two"><strong>{entry.case}</strong><span>{entry.title}</span></span></button>{/if}{/each}
    </div></section>{/each}
  </div>
</main>
<Docked {hero} show={past} />
{#if !bare}<div class="review"><i use:liquidGlass={{ variant: 'clear' }}></i>
  {#if directions.length > 1}<Segment label="Direction" options={directions.map(d => ({ value: d.id, label: d.name }))} value={direction.id} onchange={v => go(directions.findIndex(d => d.id === v), at.c)} />{/if}
  <span class="case"><Button actionSize="small" finish="clear" iconShape="circle" contentSpec={{ icon: 'left', label: 'Previous case' }} onclick={() => go(at.d, at.c - 1)} /><b>{hero.case}</b><Button actionSize="small" finish="clear" iconShape="circle" contentSpec={{ icon: 'right', label: 'Next case' }} onclick={() => go(at.d, at.c + 1)} /></span></div>{/if}
<style>
  .sheet { position: fixed; inset: 0; background: #000; }
  .top { position: absolute; inset: 20px var(--page) auto; z-index: 4; display: flex; align-items: center; justify-content: space-between; }
  .shelves { display: grid; gap: 28px; padding: 12px 0 120px; } .shelf { --edge: 150px; display: grid; gap: 14px; } h2 { font: var(--page-title); padding-inline: var(--page); }
  .row { display: flex; flex-wrap: nowrap; align-items: flex-end; gap: 16px; padding: 4px var(--page) 8px; }
  .row button { flex: none; display: grid; gap: 10px; padding: 0; border: 0; background: none; text-align: start; cursor: pointer; max-width: 200px; } .art { display: block; transition: scale var(--move); transform-origin: bottom; } .row button:hover .art { scale: 1.03; } .row button[aria-current] .art { opacity: .45; }
  .art i { display: grid; place-items: center; width: 122px; height: 184px; padding: 12px; border-radius: 20px; background: #14171e; font: 650 12px/16px var(--font-sans); color: var(--quiet-ink); text-align: center; }
  .review { position: fixed; z-index: 90; left: 50%; bottom: 16px; translate: -50% 0; display: flex; align-items: center; gap: 8px; padding: 6px; border-radius: 28px; max-width: calc(100vw - 24px); } .review > i { position: absolute; inset: 0; border-radius: inherit; background: rgb(12 14 20 / .74); backdrop-filter: blur(16px); } .review > :global(:not(i)) { position: relative; }
  .case { display: flex; align-items: center; gap: 2px; } .case b { font: 750 12px/1 var(--font-sans); min-width: 128px; text-align: center; white-space: nowrap; }
  @media (max-width: 767px) { .shelf { --edge: 120px; } .review { flex-direction: column; border-radius: 26px; } .art i { width: 98px; height: 147px; } }
</style>
