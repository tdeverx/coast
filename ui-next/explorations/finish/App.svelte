<script lang="ts">
  import { onDestroy } from 'svelte'; import { makeMoves, setMoves } from '../../system/feel'; import Moment from '../../system/Moment.svelte'; import Faces from '../../system/Faces.svelte'; import Button from '../../components/Button.svelte'; import Thing from './awards/Thing.svelte'; import { boxes } from './awards/make'; import { stillOf, cases } from './cases'; import { people } from '../shared/data'; import { Flow } from './flow.svelte'; import Next from './parts/Next.svelte'; import ClimbSheet from './parts/ClimbSheet.svelte'; import Review from './Review.svelte'; import Still from './Still.svelte'; import { takes } from './takes';
  import { feels } from '../../system/trail.svelte';
  // The demos' own Push, so this moves like the rest of Coast.
  const moves = makeMoves(feels.push); setMoves(() => moves);
  const query = new URLSearchParams(location.search), read = () => { const [a, b] = location.hash.slice(1).split('-'); return { take: Math.max(0, takes.findIndex(t => t.id === a)), id: cases.some(c => c.id === b) ? b : 'season' }; };
  let take = $state(read().take), thing = $state<Thing>(); const flow = new Flow(); flow.id = read().id; if (query.has('own')) flow.shape = 'own'; onDestroy(() => flow.stop());
  const go = (t: number, id: string, end = false) => { take = (t + takes.length) % takes.length; flow.restart(id); location.hash = `${takes[take].id}-${id}`; if (end) setTimeout(() => flow.finish(), 1100); };
  const Take = $derived(takes[take].view), a = $derived(flow.award);
  const held = () => { if (['weekly', 'passport', 'postcard', 'arcade'].includes(a?.form ?? '')) setTimeout(() => thing?.act(), 420); };
  let torn = $state(false); $effect(() => { flow.run; torn = false; });
</script>
<svelte:window onhashchange={() => { const n = read(); if (n.take !== take || n.id !== flow.id) go(n.take, n.id); }} onkeydown={e => { if ((e.target as HTMLElement).closest('input, [role=slider]')) return; if (e.key === ']') go(take + 1, flow.id, true); if (e.key === '[') go(take - 1, flow.id, true); if (e.key === 'Escape' && flow.stage === 'after' && !flow.climb) flow.back(); }} />
{#snippet play()}{#if flow.stage === 'playing'}<div class="cue" out:moves.pop><Button actionSize="regular" contentSpec={{ text: 'Finish it', icon: 'check' }} onclick={() => flow.finish()} /></div>{/if}{/snippet}
{#if query.has('still')}<Still id={query.get('still')!} />{:else}
<div class="finish" style={moves.css}>
  {#key `${take}${flow.run}`}<Take {flow} {play} />{/key}
  {#if flow.stage === 'next'}<Next {flow} />{/if}
  {#if flow.climb}<ClimbSheet {flow} />{/if}
  {#if a}{#key `${take}${flow.run}${flow.shape}`}<Moment open={flow.stage === 'award'} src={new URL(`../shared/art/${flow.c.art}-wide.webp`, import.meta.url).href} label={`${a.name}, new award`} box={boxes[a.still ? 'coin' : stillOf(a)]} metal={a.form === 'coin'} seat={() => document.querySelector('[data-seat]')} onheld={held} onleave={() => flow.after()} onkept={() => flow.kept = true}>
    {#snippet object()}<Thing bind:this={thing} award={a} art={flow.c.art} of={flow.c.kind === 'album' || flow.c.kind === 'book' ? flow.c.name : flow.c.of} live={flow.stage === 'award'} />{/snippet}
    {#snippet words(keep)}<h2 in:moves.arrive={{ i: 5 }}>{a.name}</h2><p in:moves.arrive={{ i: 7 }}>{a.how}</p>{#if a.friends?.length}<div class="also" in:moves.arrive={{ i: 9 }}><Faces list={a.friends.map(f => people[f])} size={28} /><span>{a.friends.length === 1 ? `${people[a.friends[0]].name} has it too` : `${a.friends.length} friends have it too`}</span></div>{/if}
      <div class="ends" in:moves.arrive={{ i: 11 }}><Button actionSize="regular" contentSpec={{ text: 'Show friends', icon: 'share' }} />{#if a.form === 'ticket' && !torn}<Button actionSize="regular" contentSpec={{ text: 'Tear it', icon: 'ticket' }} onclick={() => { torn = true; thing?.act(); }} />{:else}<Button actionSize="regular" contentSpec={{ text: 'Keep it' }} onclick={keep} />{/if}</div>{/snippet}
  </Moment>{/key}{/if}
</div>
{#if !query.has('bare')}<Review {take} {flow} {go} />{/if}{/if}
<style>
  .cue { position: absolute; left: 48px; bottom: 88px; z-index: 6; } h2 { font: 850 clamp(32px, 5vh, 48px)/1.1 var(--font-sans); letter-spacing: -.04em; text-wrap: balance; } p { margin-top: 8px !important; font: 650 16px/24px var(--font-sans); color: var(--quiet-ink); } .also { display: flex; align-items: center; gap: 10px; margin-top: 16px; font: var(--title); } .ends { display: flex; gap: 8px; margin-top: 20px; }
  @media (max-width: 767px) { .cue { left: 16px; bottom: 88px; } }
</style>
